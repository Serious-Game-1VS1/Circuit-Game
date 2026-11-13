import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { MEDIR_COMPETITIVO_MS, RAZON_ABANDONO, RAZON_SALA_OCIOSA, type Arbiter } from "./arbiter/arbiter.js";
import { borrarVivo, guardarPartida, guardarVivo } from "./docente/almacen.js";
import { partidaDe, vivoDe } from "./docente/registro.js";
import { encolarPartida, iniciarEnvio } from "./docente/enviar.js";
import { iniciarRetencion } from "./docente/retencion.js";
import type { Demo, Perfil } from "./engine/generador.js";
import { hostRoom, createRoom, pausaReapertura } from "./transport/room.js";
import { LocalTransport, startLocalRelay } from "./transport/local.js";
import { PhotonTransport } from "./transport/photon.js";
import type { Transport } from "./transport/transport.js";

/** Tras el fin la sala sigue abierta este tiempo para reenviar el resultado a quien vuelva; no depende de la ventana de reconexión (5 min), que ocuparía una de las salas. */
const CIERRE_TRAS_FIN_MS = 30_000;

/**
 * npm run serve: relé local en ws://localhost:8787 + árbitro con una sala (una por proceso).
 * npm run serve:photon: árbitro en Photon Cloud (WSS:443). Siempre deja una sala libre abierta: cuando
 * una se llena, abre otra con un código nuevo; así caben varios duelos a la vez (hasta MAX_SALAS).
 * El cliente (cliente/, npm run dev) entra con el código. Al terminar cada partida guarda su CSV en bench-out/.
 *
 * En Photon mantiene una sala libre POR NIVEL (1, 2, mixto y 3; MAX_SALAS las limita en total, la del nivel por defecto se abre primero).
 * Opciones (también por variable de entorno): --nivel 1|2|3|mixto (NIVEL, por defecto mixto; en el relé local es el nivel de la sala y en Photon
 * solo el nivel que se abre primero, pues se ofrecen todos los niveles. mixto: pods 1-3 de nivel 1 (LED, LED, Cabina) y
 * pods 4-5 de nivel 2 con cables, interruptor, fusible, LED invertido o circuito abierto, para la demo de 5 min) y --semilla N (SEMILLA,
 * entero 0..2^32-1, por defecto aleatoria). Ej.: npm run serve -- --nivel 2 --semilla 42.
 * --demo (o DEMO=1): modo demo de cableado (Cabina y Turbina: arrastrar piezas a la placa y unirlas con cables).
 * --demo radar (o DEMO=radar): el demo anterior (5 pods solo con Radar: LED + resistencia).
 * --limite-min N (o LIMITE_MIN=N): duración de la partida en minutos, de 1 a 30 (por defecto 12, el reglamento). Solo para
 * demos: `npm run serve:demo5` la deja en 5. No cambia nada más (reloj del cliente y desempate siguen al árbitro).
 * Para el panel docente (spike/DOCENTE-CONTRATO.md) también escribe, en DOCENTE_DATA, el JSON de cada partida y el
 * estado vivo de la sala (al cambiar de fase y cada 5 s jugando). Si falla la escritura solo avisa: el juego sigue.
 * La semilla se imprime en consola y va en el nombre del CSV (nunca se envía a los clientes); con
 * --semilla en Photon todas las salas usan la misma.
 */
const photon = process.argv.includes("--photon");
const opcion = (flag: string, env: string) => {
  const i = process.argv.indexOf(flag);
  return i >= 0 ? process.argv[i + 1] : process.env[env];
};
const nivelTxt = opcion("--nivel", "NIVEL") ?? "mixto";
if (nivelTxt !== "1" && nivelTxt !== "2" && nivelTxt !== "3" && nivelTxt !== "mixto") throw new Error(`--nivel debe ser 1, 2, 3 o mixto (llegó "${nivelTxt}")`);
const nivel: Perfil = nivelTxt === "mixto" ? "mixto" : nivelTxt === "3" ? 3 : nivelTxt === "2" ? 2 : 1;
const semillaTxt = opcion("--semilla", "SEMILLA");
const semilla = semillaTxt === undefined ? undefined : Number(semillaTxt);
if (semilla !== undefined && !(/^\d+$/.test(semillaTxt!) && semilla < 2 ** 32)) throw new Error(`--semilla debe ser un entero de 0 a 2^32-1 (llegó "${semillaTxt}")`);
const limiteTxt = opcion("--limite-min", "LIMITE_MIN");
const limiteMin = limiteTxt === undefined ? undefined : Number(limiteTxt);
if (limiteMin !== undefined && !(/^\d+$/.test(limiteTxt!) && limiteMin >= 1 && limiteMin <= 30)) throw new Error(`--limite-min debe ser un número de 1 a 30 (llegó "${limiteTxt}")`);
const limitMs = limiteMin === undefined ? undefined : limiteMin * 60_000;
// --demo (o DEMO=1) = demo de cableado; --demo radar (o DEMO=radar) = el demo anterior, solo Radar.
const demoTxt = process.argv.includes("--demo") ? (opcion("--demo", "DEMO") === "radar" ? "radar" : "1") : process.env.DEMO;
const demo: Demo = demoTxt === "radar" ? "radar" : demoTxt === "1" ? "cableado" : false;
// Cada sala Photon usa 3 CCU (árbitro + 2 jugadores); el plan gratuito admite 20 CCU.
const MAX_SALAS = Number(process.env.MAX_SALAS) || 6;
const VIVO_MS = 5000;

iniciarRetencion(); // S-11: purga a los 12 meses al arrancar y cada 24 h
iniciarEnvio(); // reenvía al API docente lo pendiente y barre cada minuto (apagado sin DOCENTE_API_URL)

/** Escribe para el panel docente sin tumbar el juego si el disco falla. */
const docente = (que: string, f: () => void) => { try { f(); } catch (e) { console.error(`docente: no se pudo ${que}: ${(e as Error).message}`); } };

/** Vigila la fase; al terminar guarda el CSV y llama a `fin` (con pausa para que salga el mensaje final y se pueda reconectar). */
function vigilar(code: string, arbiter: Arbiter, fin: () => void): () => void {
  let last = arbiter.phase;
  let inicio = 0, vivoAt = 0;
  const vivo = () => { vivoAt = Date.now(); if (!arbiter.practica) docente("guardar el vivo", () => guardarVivo(vivoDe(arbiter, code, vivoAt))); };
  const timer = setInterval(() => {
    if (arbiter.phase === last) {
      if (last === "jugando" && Date.now() - vivoAt >= VIVO_MS) vivo();
      return;
    }
    last = arbiter.phase;
    if (last === "jugando") inicio = Date.now();
    console.log(`[${code}] fase: ${last}`);
    vivo();
    if (last === "fin" || last === "anulada") {
      clearInterval(timer);
      if (arbiter.outcome?.reason === RAZON_SALA_OCIOSA) { // sala ociosa: sin partida que registrar, solo se libera
        console.log(`[${code}] sala inactiva liberada`);
        setTimeout(() => { docente("borrar el vivo", () => borrarVivo(code)); fin(); }, 1000);
        return;
      }
      // El CSV conserva su formato; nivel y semilla van en el nombre para poder reproducir la partida.
      const file = `bench-out/intentos-${code}${arbiter.demo ? "-demo" : ""}-nivel${arbiter.nivel}-semilla${arbiter.semilla}.csv`;
      let csv = "";
      docente("guardar el CSV", () => { csv = arbiter.toCsv(); mkdirSync("bench-out", { recursive: true }); writeFileSync(file, csv); }); // un fallo de disco no debe tumbar el proceso ni dejar la sala sin liberar
      if (!arbiter.practica && csv) docente("guardar la partida", () => { const p = partidaDe(arbiter, code, inicio || Date.now(), Date.now()); guardarPartida(p, csv); encolarPartida(p, csv); });
      const o = arbiter.outcome; // sin alias ni semilla en el log (S-11b)
      console.log(`[${code}] resultado: ${o ? `${o.phase}, ganador ${o.winner ?? "ninguno"}, motivo: ${o.reason}` : "sin resultado"} · CSV guardado`);
      // Tras el fin la sala sigue abierta la ventana de reconexión: quien recargue recibe el mismo resultado.
      // Abandono: el rival ya recibió el resultado; la sala se libera enseguida en vez de esperar la ventana de reconexión.
      setTimeout(() => { docente("borrar el vivo", () => borrarVivo(code)); fin(); }, arbiter.phase === "fin" && o?.reason !== RAZON_ABANDONO ? CIERRE_TRAS_FIN_MS : 1000);
    }
  }, 200);
  return () => clearInterval(timer);
}

/** Reabre la sala con el mismo código (relé local): el relé tarda un instante en soltar el código al cerrar el anfitrión. */
async function crearConCodigo(t: Transport, code: string) {
  for (let i = 0; ; i++) {
    try { await t.create(code); return code; } catch (e) {
      if (i >= 10) throw e;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
}

async function abrir(t: Transport, alTerminar: () => void, codigo?: string, alCaer?: () => void, nivelSala: Perfil = nivel) {
  let code: string;
  try { code = codigo ? await crearConCodigo(t, codigo) : await createRoom(t); } catch (e) {
    try { await t.close(); } catch { /* no tapar el error original */ }
    throw e;
  }
  let parar = () => {};
  const room = hostRoom(t, { nivel: nivelSala, semilla, demo, limitMs, medirMs: MEDIR_COMPETITIVO_MS }, () => {
    parar();
    console.error(`[${code}] se perdió la conexión del árbitro: sala cerrada`);
    docente("borrar el vivo", () => borrarVivo(code));
    alCaer?.();
  });
  parar = vigilar(code, room.arbiter, () => { room.stop(); void t.close().then(alTerminar); });
  console.log(`[${code}] nivel: ${room.arbiter.nivel}${demo === "radar" ? " · MODO DEMO (solo Radar)" : demo ? " · MODO DEMO (cableado: Cabina y Turbina)" : ""}${limiteMin === undefined ? "" : ` · duración: ${limiteMin} min`}`);
  return { code, arbiter: room.arbiter };
}

if (photon) {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const appId = process.env.PHOTON_APP_ID?.trim();
  const region = process.env.PHOTON_REGION?.trim() || "us";
  if (!appId) throw new Error("Falta PHOTON_APP_ID en spike/.env");
  const salas = new Map<string, { arbiter: Arbiter; nivel: Perfil }>();
  const NIVELES: Perfil[] = [nivel, ...([1, 2, "mixto", 3] as Perfil[]).filter((n) => n !== nivel)]; // el nivel por defecto va primero si falta cupo
  let abriendo = false;
  let fallos = 0, noAntesDe = 0; // tras un fallo la reapertura espera (2 s, 4 s… tope 30 s) en vez de insistir cada segundo
  const asegurarSalaLibre = async () => {
    if (abriendo || salas.size >= MAX_SALAS || Date.now() < noAntesDe) return;
    const falta = NIVELES.find((n) => ![...salas.values()].some((s) => s.nivel === n && s.arbiter.phase === "esperando")); // una sala libre por nivel
    if (falta === undefined) return;
    abriendo = true;
    try {
      const quitar = () => { salas.delete(code); };
      const { code, arbiter } = await abrir(new PhotonTransport(appId, region), quitar, undefined, quitar, falta); // si Photon la cae, se quita y el ciclo de 1 s abre otra
      fallos = 0;
      salas.set(code, { arbiter, nivel: falta });
      console.log(`Photon (${region}) · sala nueva (nivel ${falta}), código: ${code} · salas abiertas: ${salas.size}`);
    } catch (e) {
      noAntesDe = Date.now() + pausaReapertura(++fallos);
      console.error(`No se pudo abrir sala en Photon: ${(e as Error).message} · reintento en ${pausaReapertura(fallos) / 1000} s`);
    } finally {
      abriendo = false;
    }
  };
  await asegurarSalaLibre();
  setInterval(() => void asegurarSalaLibre(), 1000);
} else {
  const PORT = Number(process.env.PORT) || 8787;
  await startLocalRelay(PORT);
  // "Volver a jugar": al terminar la partida se reabre la sala con el mismo código, sin reiniciar el relé.
  const sala = async (codigo?: string): Promise<string> => {
    const { code } = await abrir(new LocalTransport(`ws://localhost:${PORT}`), () => void sala(code).catch(() => process.exit(1)), codigo);
    return code;
  };
  const code = await sala();
  console.log(`Relé en ws://localhost:${PORT} · código de sala: ${code}`);
}
