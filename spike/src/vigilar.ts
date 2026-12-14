import { mkdirSync, writeFileSync } from "node:fs";
import { RAZON_ABANDONO, RAZON_SALA_OCIOSA, type Arbiter } from "./arbiter/arbiter.js";
import { borrarVivo, guardarPartida, guardarVivo } from "./docente/almacen.js";
import { encolarPartida } from "./docente/enviar.js";
import { partidaDe, vivoDe } from "./docente/registro.js";

/** Tras el fin la sala sigue abierta este tiempo para reenviar el resultado a quien vuelva; no depende de la ventana de reconexión (5 min), que ocuparía una de las salas. */
export const CIERRE_TRAS_FIN_MS = 30_000;
const VIVO_MS = 5000;

/** Escribe para el panel docente sin tumbar el juego si el disco falla. */
export const docente = (que: string, f: () => void) => { try { f(); } catch (e) { console.error(`docente: no se pudo ${que}: ${(e as Error).message}`); } };

/** Guarda una partida terminada: CSV en bench-out/ y, si no es práctica, JSON+CSV para el panel docente y el envío al API. */
function guardar(code: string, arbiter: Arbiter, inicio: number): void {
  // El CSV conserva su formato; mecánica y semilla van en el nombre para poder reproducir la partida (cada revancha trae semilla nueva).
  const file = `bench-out/intentos-${code}${arbiter.demo ? "-demo" : ""}-${arbiter.mecanica}-semilla${arbiter.semilla}.csv`;
  let csv = "";
  docente("guardar el CSV", () => { csv = arbiter.toCsv(); mkdirSync("bench-out", { recursive: true }); writeFileSync(file, csv); }); // un fallo de disco no debe tumbar el proceso ni dejar la sala sin liberar
  if (!arbiter.practica && csv) docente("guardar la partida", () => {
    const p = partidaDe(arbiter, code, inicio || Date.now(), Date.now());
    guardarPartida(p, csv);
    docente("encolar el envío al API", () => encolarPartida(p, csv)); // apagado sin DOCENTE_API_URL; envía en segundo plano
  });
}

export interface Deps { guardar: typeof guardar; vivo: (code: string, a: Arbiter, ahora: number) => void; borrarVivo: (code: string) => void; ahora: () => number }
const DEPS: Deps = {
  guardar,
  vivo: (code, a, ahora) => { if (!a.practica) docente("guardar el vivo", () => guardarVivo(vivoDe(a, code, ahora))); },
  borrarVivo: (code) => docente("borrar el vivo", () => borrarVivo(code)),
  ahora: Date.now,
};

/**
 * Vigila la fase; al terminar cada partida la guarda y, pasada la pausa (para que salga el mensaje final y se pueda reconectar), llama a `fin`.
 * Revancha: si el árbitro abrió una ventana (`revanchaHasta`), la sala espera hasta su final; si la partida vuelve a empezar, se sigue vigilando
 * (otra partida, otro registro) y no se cierra.
 */
export function vigilar(code: string, arbiter: Arbiter, fin: () => void, deps: Deps = DEPS): () => void {
  let last = arbiter.phase;
  let inicio = 0, vivoAt = 0, cierreAt = 0;
  const vivo = () => { vivoAt = deps.ahora(); deps.vivo(code, arbiter, vivoAt); };
  const timer = setInterval(() => {
    const ahora = deps.ahora();
    if (arbiter.phase !== last) {
      last = arbiter.phase;
      console.log(`[${code}] fase: ${last}`);
      vivo();
      if (last === "cuenta" || last === "jugando") cierreAt = 0; // revancha aceptada: la sala sigue
      if (last === "jugando") inicio = ahora;
      if (last === "fin" || last === "anulada") {
        if (arbiter.outcome?.reason === RAZON_SALA_OCIOSA) { // sala ociosa: sin partida que registrar, solo se libera
          console.log(`[${code}] sala inactiva liberada`);
          cierreAt = ahora + 1000;
        } else {
          deps.guardar(code, arbiter, inicio);
          const o = arbiter.outcome; // sin alias ni semilla en el log (S-11b)
          console.log(`[${code}] resultado: ${o ? `${o.phase}, ganador ${o.winner ?? "ninguno"}, motivo: ${o.reason}` : "sin resultado"} · CSV guardado${arbiter.revanchaHasta ? " · revancha abierta" : ""}`);
          // Abandono (o anulada): el rival ya recibió el resultado; la sala se libera enseguida. Fin normal: pausa de reconexión o la ventana de revancha.
          cierreAt = arbiter.phase === "fin" && o?.reason !== RAZON_ABANDONO ? ahora + Math.max(CIERRE_TRAS_FIN_MS, arbiter.revanchaHasta - ahora) : ahora + 1000;
        }
      }
    } else if (last === "jugando" && ahora - vivoAt >= VIVO_MS) vivo();
    if (cierreAt && ahora >= cierreAt) {
      clearInterval(timer);
      deps.borrarVivo(code);
      fin();
    }
  }, 200);
  return () => clearInterval(timer);
}
