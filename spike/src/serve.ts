import { existsSync } from "node:fs";
import { MEDIR_COMPETITIVO_MS, type Arbiter } from "./arbiter/arbiter.js";
import { borrarVivo } from "./docente/almacen.js";
import { iniciarEnvio } from "./docente/enviar.js";
import { iniciarRetencion } from "./docente/retencion.js";
import { docente, vigilar } from "./vigilar.js";
import { esMecanica, MECANICAS, type Mecanica, type ModoPlaca } from "./engine/ejercicios/index.js";
import { hostRoom, createRoom, pausaReapertura } from "./transport/room.js";
import { LocalTransport, startLocalRelay } from "./transport/local.js";
import { PhotonTransport } from "./transport/photon.js";
import type { SalaPublica, Transport } from "./transport/transport.js";

/**
 * npm run serve: relé local en ws://localhost:8787 + árbitro con una sala (una por proceso).
 * npm run serve:photon: árbitro en Photon Cloud (WSS:443). Siempre deja una sala libre abierta: cuando
 * una se llena, abre otra con un código nuevo; así caben varios duelos a la vez (hasta MAX_SALAS).
 * El cliente (cliente/, npm run dev) entra con el código. Al terminar cada partida guarda su CSV en bench-out/.
 *
 * En Photon mantiene una sala libre POR MECÁNICA (compuerta, reparacion, voltaje, placa) y una más de placa Experto (protocolo 6): 5 libres; MAX_SALAS
 * las limita en total (libres + en juego), la de por defecto se abre primero y la Experta la última.
 * Opciones (también por variable de entorno): --mecanica compuerta|reparacion|voltaje|placa (MECANICA, por defecto compuerta; en el relé local es la de
 * la sala principal y en Photon solo la que se abre primero. La partida es ese pod con sus 3 niveles, ver engine/sorteoEjercicios.ts)
 * y --semilla N (SEMILLA,
 * entero 0..2^32-1, por defecto aleatoria). Ej.: npm run serve -- --mecanica voltaje --semilla 42.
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
const mecanicaTxt = opcion("--mecanica", "MECANICA") ?? "compuerta";
if (!esMecanica(mecanicaTxt)) throw new Error(`--mecanica debe ser ${MECANICAS.join(", ")} (llegó "${mecanicaTxt}")`);
const mecanica: Mecanica = mecanicaTxt;
const semillaTxt = opcion("--semilla", "SEMILLA");
const semilla = semillaTxt === undefined ? undefined : Number(semillaTxt);
if (semilla !== undefined && !(/^\d+$/.test(semillaTxt!) && semilla < 2 ** 32)) throw new Error(`--semilla debe ser un entero de 0 a 2^32-1 (llegó "${semillaTxt}")`);
const limiteTxt = opcion("--limite-min", "LIMITE_MIN");
const limiteMin = limiteTxt === undefined ? undefined : Number(limiteTxt);
if (limiteMin !== undefined && !(/^\d+$/.test(limiteTxt!) && limiteMin >= 1 && limiteMin <= 30)) throw new Error(`--limite-min debe ser un número de 1 a 30 (llegó "${limiteTxt}")`);
const limitMs = limiteMin === undefined ? undefined : limiteMin * 60_000;
// Cada sala Photon usa 3 CCU (árbitro + 2 jugadores); el plan gratuito admite 20 CCU.
const MAX_SALAS = Number(process.env.MAX_SALAS) || 6;
// La revancha sigue apagada por defecto.
const revanchaTxt = process.env.CIRCUITSYNC_REVANCHA_S?.trim();
const revanchaS = revanchaTxt ? Number(revanchaTxt) : 0;
if (revanchaTxt && !(/^\d+$/.test(revanchaTxt) && (revanchaS === 0 || (revanchaS >= 10 && revanchaS <= 300)))) throw new Error(`CIRCUITSYNC_REVANCHA_S debe ser 0 o de 10 a 300 segundos (llegó "${revanchaTxt}")`);
const revanchaMs = revanchaS * 1000;

iniciarRetencion(); // S-11: purga a los 12 meses al arrancar y cada 24 h
iniciarEnvio(); // reenvía al API docente lo pendiente y barre cada minuto (apagado sin DOCENTE_API_URL)

/** Reabre la sala con el mismo código (relé local): el relé tarda un instante en soltar el código al cerrar el anfitrión. */
async function crearConCodigo(t: Transport, code: string, info: SalaPublica) {
  for (let i = 0; ; i++) {
    try { await t.create(code, info); return code; } catch (e) {
      if (i >= 10) throw e;
      await new Promise((r) => setTimeout(r, 100));
    }
  }
}

async function abrir(t: Transport, alTerminar: () => void, codigo?: string, alCaer?: () => void, mecanicaSala: Mecanica = mecanica, modo: ModoPlaca = "aprendiz") {
  let code: string;
  const experto = mecanicaSala === "placa" && modo === "experto";
  const info: SalaPublica = { mecanica: mecanicaSala, ...(experto && { modo: "experto" }), jugadores: 0, estado: "esperando" }; // el lobby la lista con su pod desde que nace
  try { code = codigo ? await crearConCodigo(t, codigo, info) : await createRoom(t, info); } catch (e) {
    try { await t.close(); } catch { /* no tapar el error original */ }
    throw e;
  }
  let parar = () => {};
  const room = hostRoom(t, { mecanica: mecanicaSala, modo, semilla, limitMs, medirMs: MEDIR_COMPETITIVO_MS, revanchaMs, ejercicios: true }, () => {
    parar();
    console.error(`[${code}] se perdió la conexión del árbitro: sala cerrada`);
    docente("borrar el vivo", () => borrarVivo(code));
    alCaer?.();
  });
  parar = vigilar(code, room.arbiter, () => { room.stop(); void t.close().then(alTerminar); });
  console.log(`[${code}] pod: ${room.arbiter.mecanica}${experto ? " experto" : ""}${limiteMin === undefined ? "" : ` · duración: ${limiteMin} min`} · protoboard${revanchaMs ? ` · revancha ${revanchaS} s` : ""}`);
  return { code, arbiter: room.arbiter };
}

if (photon) {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const appId = process.env.PHOTON_APP_ID?.trim();
  const region = process.env.PHOTON_REGION?.trim() || "us";
  if (!appId) throw new Error("Falta PHOTON_APP_ID en spike/.env");
  type Tipo = { mecanica: Mecanica; modo: ModoPlaca };
  const salas = new Map<string, Tipo & { arbiter: Arbiter }>();
  // la de por defecto va primero si falta cupo; la placa Experto, la última
  const ORDEN: Tipo[] = [...[mecanica, ...MECANICAS.filter((m) => m !== mecanica)].map((m) => ({ mecanica: m, modo: "aprendiz" as const })), { mecanica: "placa", modo: "experto" }];
  let abriendo = false;
  let fallos = 0, noAntesDe = 0; // tras un fallo la reapertura espera (2 s, 4 s… tope 30 s) en vez de insistir cada segundo
  const asegurarSalaLibre = async () => {
    if (abriendo || salas.size >= MAX_SALAS || Date.now() < noAntesDe) return;
    const falta = ORDEN.find((m) => ![...salas.values()].some((s) => s.mecanica === m.mecanica && s.modo === m.modo && s.arbiter.phase === "esperando")); // una sala libre por mecánica y modo
    if (falta === undefined) return;
    abriendo = true;
    try {
      const quitar = () => { salas.delete(code); };
      const { code, arbiter } = await abrir(new PhotonTransport(appId, region), quitar, undefined, quitar, falta.mecanica, falta.modo); // si Photon la cae, se quita y el ciclo de 1 s abre otra
      fallos = 0;
      salas.set(code, { arbiter, ...falta });
      console.log(`Photon (${region}) · sala nueva (${falta.mecanica}${falta.modo === "experto" ? " experto" : ""}), código: ${code} · salas abiertas: ${salas.size}`);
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
  let extra = 0; // salas pedidas por clientes (además de la principal)
  await startLocalRelay(PORT, async (pedida, modo) => {
    const n: Mecanica = esMecanica(pedida) ? pedida : mecanica;
    if (extra >= MAX_SALAS) throw new Error("Hay demasiadas salas abiertas. Entra a una de la lista.");
    extra++;
    let libre = false; const quitar = () => { if (!libre) { libre = true; extra--; } }; // al terminar la partida o caer el árbitro la sala se cierra (sin reabrir)
    try { return (await abrir(new LocalTransport(`ws://localhost:${PORT}`), quitar, undefined, quitar, n, modo === "experto" ? "experto" : "aprendiz")).code; } catch (e) { extra--; throw e; }
  });
  // "Volver a jugar": al terminar la partida se reabre la sala con el mismo código, sin reiniciar el relé.
  const sala = async (codigo?: string): Promise<string> => {
    const { code } = await abrir(new LocalTransport(`ws://localhost:${PORT}`), () => void sala(code).catch(() => process.exit(1)), codigo);
    return code;
  };
  const code = await sala();
  console.log(`Relé en ws://localhost:${PORT} · código de sala: ${code}`);
}
