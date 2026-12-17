import { createHmac } from "node:crypto";
import { readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { dirDatos, escribirJsonAtomico, leerJson } from "./almacen.js";
import * as puro from "./payload.js";
import type { Formato, Modo, Payload } from "./payload.js";
export { ESQUEMA, VERSION, FAMILIAS_VALIDAS, leerCsv } from "./payload.js";
export type { Formato, IntentoEnviado, JugadorEnviado, Modo, Payload } from "./payload.js";
import type { Partida } from "./types.js";

/**
 * Envío de cada partida terminada al API docente (Supabase del compañero; endpoint y formato por confirmar).
 * Lo llama el árbitro (serve.ts) justo después de guardarPartida. Sin DOCENTE_API_URL está APAGADO: no escribe ni envía nada.
 *
 * Formato PROPUESTO (versión 1), un POST JSON por partida a DOCENTE_API_URL:
 *   { schema: "circuitsync.partida", version: 1, modo: "completo"|"agregado",
 *     partida: { id, sala, sesion, nivel, mecanica?, demo, inicio, fin, fase, ganador, motivo, jugadores[] },
 *     intentos: [...] }                       // solo en modo completo
 * - jugadores[]: { estacion, alias?, anonimo?, alumnoId?, despachados, quemadas, repasar[], podMs[] }.
 *   completo: alias (y alumnoId si existe). agregado: ni alias ni alumnoId; `anonimo` = HMAC-SHA256(DOCENTE_SAL, alias) si hay sal.
 * - intentos[]: las filas del CSV con sus columnas (jugador = estación A/B) MENOS `pieza_correcta`.
 * - Nunca van: semilla, pieza_correcta/solución, IP, correo ni contraseñas.
 * Idempotencia: `partida.id` es la clave; va también en la cabecera Idempotency-Key. El API debe hacer upsert; 409 cuenta como ya recibido.
 * DOCENTE_API_FORMATO=supabase-rpc: el cuerpo va como { payload: <lo anterior> } (argumento de la RPC registrar_partida,
 * ver docente-supabase/esquema.sql) y DOCENTE_API_APIKEY va en la cabecera `apikey`.
 */

export interface ConfigEnvio { url: string; token?: string; apikey?: string; formato?: Formato; modo: Modo; sal?: string; timeoutMs: number; colaMax: number; /** DOCENTE_API_V2=1: añade las claves de migracion-v2.sql (enojados). Apagado por defecto. */ v2?: boolean }

/** null = envío apagado. Se lee en cada llamada (las pruebas cambian el entorno). */
export function configEnvio(env: NodeJS.ProcessEnv = process.env): ConfigEnvio | null {
  const url = env.DOCENTE_API_URL?.trim();
  if (!url) return null;
  return {
    url, token: env.DOCENTE_API_TOKEN?.trim() || undefined, apikey: env.DOCENTE_API_APIKEY?.trim() || undefined,
    formato: ["supabase-rpc", "supabase-p"].includes(env.DOCENTE_API_FORMATO?.trim() ?? "") ? env.DOCENTE_API_FORMATO!.trim() as Formato : "directo",
    modo: env.DOCENTE_API_MODO?.trim() === "completo" ? "completo" : "agregado", // por defecto agregado: ver README
    sal: env.DOCENTE_SAL?.trim() || undefined,
    timeoutMs: 5000, colaMax: Number(env.DOCENTE_API_COLA_MAX) || 500, v2: env.DOCENTE_API_V2?.trim() === "1",
  };
}


// El constructor es puro (payload.ts, compartido con el navegador); aquí se le añade lo que sale del entorno de Node.
const familiasEnv = () => process.env.DOCENTE_FAMILIAS?.split(",").map((s) => s.trim()).filter(Boolean) ?? puro.FAMILIAS_VALIDAS;
/** Construye el payload desde la Partida y el CSV que ya se guardan; en agregado con DOCENTE_SAL añade el seudónimo HMAC. */
export const payloadDe = (p: Partida, csv: string, cfg: Pick<ConfigEnvio, "modo" | "sal" | "v2"> & { formato?: Formato }): Payload =>
  puro.payloadDe(p, csv, cfg, cfg.sal ? (alias) => createHmac("sha256", cfg.sal!).update(alias).digest("hex").slice(0, 16) : undefined);
export const intentosSupabase = (x: Payload, familias = familiasEnv()) => puro.intentosSupabase(x, familias);
export const cuerpoSupabaseP = (x: Payload, sinIntentos = false) => puro.cuerpoSupabaseP(x, sinIntentos, familiasEnv());

// --- Cola persistente: DOCENTE_DATA/envios/<id>.json, uno por partida (escritura atómica de almacen.ts) ---
interface Pendiente { payload: Payload; intentos: number; proximo: number }
/** Espera tras el fallo n (1..): 1 s, 5 s, 30 s, 2 min; tras MAX_RAPIDOS fallos, cada hora (no se pierde: sigue en la cola hasta la retención). */
const RETROCESO_MS = [1000, 5000, 30_000, 120_000];
const MAX_RAPIDOS = 5;
const esperaTras = (n: number) => (n >= MAX_RAPIDOS ? 3_600_000 : RETROCESO_MS[Math.min(n, RETROCESO_MS.length) - 1]!);

const dirCola = (dir = dirDatos()) => join(dir, "envios");
const archivos = (dir?: string) => { try { return readdirSync(dirCola(dir)).filter((f) => f.endsWith(".json")).sort(); } catch { return []; } };
const ruta = (id: string) => join(dirCola(), `${id}.json`);

/** Encola la partida (si el envío está encendido) y pide un envío en segundo plano. Nunca lanza hacia el juego si se envuelve con docente(). */
export function encolarPartida(p: Partida, csv: string, cfg = configEnvio(), enviarYa = true): void {
  if (!cfg || !/^[\w-]+$/.test(p.id)) return;
  const cola = archivos();
  for (const f of cola.slice(0, Math.max(0, cola.length - cfg.colaMax + 1))) { // los ids empiezan por la fecha: orden = antigüedad
    rmSync(join(dirCola(), f), { force: true });
    console.error(`envío: cola llena (${cfg.colaMax}), se descarta ${f.replace(/\.json$/, "")}`);
  }
  escribirJsonAtomico(ruta(p.id), { payload: payloadDe(p, csv, cfg), intentos: 0, proximo: 0 } satisfies Pendiente);
  if (enviarYa) programar(0);
}

type Resultado = "ok" | "descartar" | "reintentar" | "config";
async function enviarUno(payload: Payload, cfg: ConfigEnvio): Promise<[Resultado, string]> {
  const rpc = cfg.formato === "supabase-rpc";
  try {
    const post = (sinIntentos: boolean) => fetch(cfg.url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json", "Idempotency-Key": payload.partida.id,
        ...(cfg.apikey ? { apikey: cfg.apikey } : {}), ...(cfg.token ? { Authorization: `Bearer ${cfg.token}` } : {}),
      },
      body: JSON.stringify(cfg.formato === "supabase-p" ? cuerpoSupabaseP(payload, sinIntentos) : rpc ? { payload } : payload),
      signal: AbortSignal.timeout(cfg.timeoutMs),
    });
    let r = await post(false);
    // Red de seguridad: un intento que viole una restricción tumba toda la transacción; se reenvía sin intentos para que al menos quede la partida.
    if ((r.status === 400 || r.status === 409) && cfg.formato === "supabase-p" && intentosSupabase(payload).length) {
      await r.body?.cancel();
      console.error(`envío ${payload.partida.id}: HTTP ${r.status} con intentos, se reintenta sin intentos (degradado)`);
      r = await post(true);
    }
    // El cuerpo nunca se registra (podría repetir datos); en la RPC solo se mira si dice "duplicada".
    const dup = rpc && r.ok ? (await r.text()).includes('"duplicada"') : (await r.body?.cancel(), false);
    if (r.ok || r.status === 409) return ["ok", dup ? `${r.status}, duplicada` : String(r.status)];
    // 404 = URL mal escrita o PostgREST no encuentra la función (p. ej. tras cambiarla): es configuración, la partida no se tira.
    if (r.status === 401 || r.status === 403 || r.status === 404) return ["config", `HTTP ${r.status}`];
    if (r.status >= 400 && r.status < 500 && r.status !== 408 && r.status !== 429) return ["descartar", `HTTP ${r.status}`];
    return ["reintentar", `HTTP ${r.status}`];
  } catch (e) {
    // Solo el tipo de error: el mensaje de fetch puede incluir la URL.
    const err = e as Error & { cause?: { code?: string } };
    return ["reintentar", err.name === "TimeoutError" ? "tiempo límite" : err.cause?.code ?? err.name];
  }
}

export interface Balance { enviados: number; descartados: number; pendientes: number; proximo: number | null }

/** Envía los pendientes cuyo turno llegó (`ahora`). Devuelve el balance y cuándo toca el siguiente. No lanza. */
export async function enviarPendientes(cfg = configEnvio(), ahora = Date.now()): Promise<Balance> {
  const b: Balance = { enviados: 0, descartados: 0, pendientes: 0, proximo: null };
  if (!cfg) return b;
  for (const f of archivos()) {
    const id = f.replace(/\.json$/, "");
    try {
      const pend = leerJson<Pendiente | null>(ruta(id), null);
      if (!pend?.payload) { rmSync(ruta(id), { force: true }); console.error(`envío ${id}: pendiente ilegible, descartado`); b.descartados++; continue; }
      if (pend.proximo > ahora) { b.pendientes++; b.proximo = Math.min(b.proximo ?? Infinity, pend.proximo); continue; }
      const [res, motivo] = await enviarUno(pend.payload, cfg);
      if (res === "ok") { rmSync(ruta(id), { force: true }); console.log(`envío ${id}: enviado (${motivo})`); b.enviados++; continue; }
      if (res === "config") { // clave o permisos mal: no se reintenta ni se borra (sigue en la cola para tras arreglarlo y reiniciar)
        errorConfig = motivo;
        console.error(`envío: ${motivo}, error de configuración (DOCENTE_API_URL, DOCENTE_API_APIKEY/TOKEN o permisos de la RPC); envío detenido hasta reiniciar el árbitro`);
        b.pendientes = archivos().length; break;
      }
      if (res === "descartar") { rmSync(ruta(id), { force: true }); console.error(`envío ${id}: rechazado (${motivo}), descartado sin reintentar`); b.descartados++; continue; }
      const n = pend.intentos + 1, proximo = ahora + esperaTras(n);
      escribirJsonAtomico(ruta(id), { ...pend, intentos: n, proximo } satisfies Pendiente);
      console.error(`envío ${id}: falló (${motivo}), intento ${n}; reintento en ${Math.round(esperaTras(n) / 1000)} s`);
      b.pendientes++; b.proximo = Math.min(b.proximo ?? Infinity, proximo);
    } catch (e) { console.error(`envío ${id}: error local: ${(e as Error).name}`); }
  }
  return b;
}

/** Borra de la cola las partidas con más de `meses` meses; la llama purgarVencidos (retencion.ts). Devuelve cuántas. */
export function purgarCola(dir: string, ahora: Date, meses: number): number {
  const corte = new Date(ahora); corte.setMonth(corte.getMonth() - meses);
  let n = 0;
  for (const f of archivos(dir)) {
    const inicio = leerJson<Pendiente | null>(join(dirCola(dir), f), null)?.payload?.partida?.inicio;
    if (typeof inicio === "string" && new Date(inicio) < corte) { rmSync(join(dirCola(dir), f), { force: true }); n++; }
  }
  return n;
}

// --- Segundo plano: un solo envío a la vez; reintentos con setTimeout y barrido cada minuto ---
let corriendo = false, otraVez = false, temporizador: NodeJS.Timeout | undefined;
/** Último 401/403: el barrido en segundo plano se detiene (una sola línea de log) hasta reiniciar el proceso. */
let errorConfig: string | null = null;
function programar(ms: number) {
  clearTimeout(temporizador);
  temporizador = setTimeout(() => void correr(), ms);
  temporizador.unref();
}
async function correr() {
  if (errorConfig) return;
  if (corriendo) { otraVez = true; return; }
  corriendo = true;
  try {
    const b = await enviarPendientes();
    if (b.proximo !== null && b.proximo - Date.now() < 60_000) programar(Math.max(0, b.proximo - Date.now()));
  } catch (e) { console.error(`envío: falló el barrido: ${(e as Error).name}`); }
  finally {
    corriendo = false;
    if (otraVez) { otraVez = false; programar(0); }
  }
}

/** Al arrancar: reenvía lo pendiente y luego barre cada minuto. Sin DOCENTE_API_URL no hace nada. */
export function iniciarEnvio(): void {
  const cfg = configEnvio();
  if (!cfg) { console.log("envío al API docente: apagado (sin DOCENTE_API_URL)"); return; }
  console.log(`envío al API docente: encendido · formato ${cfg.formato} · modo ${cfg.modo}${cfg.modo === "agregado" && !cfg.sal ? " (sin DOCENTE_SAL: sin id anónimo)" : ""}${cfg.v2 ? " · v2 (enojados)" : ""}`);
  programar(0);
  setInterval(() => void correr(), 60_000).unref();
}
