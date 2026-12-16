import { createHmac } from "node:crypto";
import { readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { RAZON_ABANDONO } from "../arbiter/arbiter.js";
import { dirDatos, escribirJsonAtomico, leerJson } from "./almacen.js";
import type { Intento, Partida } from "./types.js";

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
export const ESQUEMA = "circuitsync.partida";
export const VERSION = 1;

export type Modo = "completo" | "agregado";
export type Formato = "directo" | "supabase-rpc" | "supabase-p";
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

export type IntentoEnviado = Omit<Intento, "pieza_correcta">;
export interface JugadorEnviado {
  estacion: "A" | "B"; alias?: string; anonimo?: string; alumnoId?: string;
  despachados: number; quemadas: number; repasar: Partida["jugadores"][number]["repasar"]; podMs: number[];
  /** Solo con DOCENTE_API_V2=1: números de los pods perdidos por cuenta atrás ([] si ninguno). */
  enojados?: number[];
}
export interface Payload {
  schema: typeof ESQUEMA; version: typeof VERSION; modo: Modo;
  partida: Omit<Partida, "semilla" | "jugadores"> & { jugadores: JugadorEnviado[] };
  intentos?: IntentoEnviado[];
}

/** Parte el CSV del árbitro (BOM, `;`, comillas dobles de csvField) en filas de campos. */
export function leerCsv(csv: string): string[][] {
  const filas: string[][] = [];
  let fila: string[] = [], campo = "", comillas = false;
  const texto = csv.charCodeAt(0) === 0xfeff ? csv.slice(1) : csv;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]!;
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; } else if (c === '"') comillas = false; else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ";") { fila.push(campo); campo = ""; }
    else if (c === "\n") { fila.push(campo.replace(/\r$/, "")); filas.push(fila); fila = []; campo = ""; }
    else campo += c;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  return filas;
}

const NUMERICAS = new Set(["tiempo_ms", "pod", "nivel"]);
function intentosDe(csv: string): IntentoEnviado[] {
  const [cab, ...filas] = leerCsv(csv);
  if (!cab) return [];
  return filas.map((f) => Object.fromEntries(cab.flatMap((k, i) =>
    k === "pieza_correcta" ? [] : [[k, NUMERICAS.has(k) ? Number(f[i]) : (f[i] ?? "")]])) as unknown as IntentoEnviado);
}

/** Construye el payload desde la Partida y el CSV que ya se guardan. Lista blanca de campos: lo nuevo en Partida no sale solo. */
export function payloadDe(p: Partida, csv: string, cfg: Pick<ConfigEnvio, "modo" | "sal" | "v2"> & { formato?: Formato }): Payload {
  const completo = cfg.modo === "completo";
  return {
    schema: ESQUEMA, version: VERSION, modo: cfg.modo,
    partida: {
      id: p.id, sala: p.sala, sesion: p.sesion ?? null, nivel: p.nivel, ...(p.mecanica ? { mecanica: p.mecanica } : {}), ...(p.modo ? { modo: p.modo } : {}), demo: p.demo, inicio: p.inicio, fin: p.fin,
      fase: p.fase, ganador: p.ganador, motivo: p.motivo,
      jugadores: p.jugadores.map((j) => ({
        estacion: j.estacion,
        ...(completo ? { alias: j.alias, ...(j.alumnoId ? { alumnoId: j.alumnoId } : {}) }
          : cfg.sal ? { anonimo: createHmac("sha256", cfg.sal).update(j.alias).digest("hex").slice(0, 16) } : {}),
        despachados: j.despachados, quemadas: j.quemadas, repasar: j.repasar, podMs: j.podMs,
        ...(cfg.v2 ? { enojados: j.enojados ?? [] } : {}),
      })),
    },
    // supabase-p también en agregado: los intentos no llevan alias (solo estación A/B) y cuerpoSupabaseP pone alumno_id null.
    ...(completo || cfg.formato === "supabase-p" ? { intentos: intentosDe(csv) } : {}),
  };
}

/**
 * Cuerpo para la función ya existente del compañero, public.registrar_partida(p jsonb): { p: { partida, jugadores, intentos } }.
 * Su tabla pide alias NOT NULL (en modo agregado va el seudónimo o la estación).
 * intentos (restricciones reales de Supabase): estacion A|B, resultado ok|fallo, zona_nombre radar|cabina|turbina|reactor,
 * familia = FK a familias(familia). Un solo intento inválido tumba TODA la partida (400), así que se OMITEN los que no encajan.
 * pieza_correcta NOT NULL pero la solución no sale del árbitro: va ''. alumno_id: el del jugador de esa estación solo en modo completo; null en agregado. medidas_previas va null.
 */
const ZONAS_VALIDAS = ["radar", "cabina", "turbina", "reactor"];
// shortcut: lista provisional (familias previas a perilla/diagnóstico según familias.json); reemplazar por el contenido real de la tabla `familias`
// (o fijar DOCENTE_FAMILIAS=a,b,c). Si falta una, esos intentos se omiten (la partida sí se registra); un CHECK/FK desconocido más aún tumba el POST con intentos
// y enviarUno reintenta sin ellos.
export const FAMILIAS_VALIDAS = ["led", "cabina", "luces", "interruptor", "fusible", "perilla", "invertido", "abierto", "cadena", "combinar", "divisor", "protegido", "fusible3", "placa3", "diagnostico",
  // protocolo 5: el árbitro manda circuito = mecánica como familia
  "compuerta", "reparacion", "voltaje", "placa"];
const entero = (v: unknown) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);

export function intentosSupabase(x: Payload, familias = process.env.DOCENTE_FAMILIAS?.split(",").map((s) => s.trim()).filter(Boolean) ?? FAMILIAS_VALIDAS) {
  return (x.intentos ?? []).filter((i) => (i.resultado === "ok" || i.resultado === "fallo") && (i.jugador === "A" || i.jugador === "B")
    && ZONAS_VALIDAS.includes(i.zona_nombre) && familias.includes(i.familia ?? "")).map((i) => ({
    estacion: i.jugador, alumno_id: x.modo === "completo" ? x.partida.jugadores.find((j) => j.estacion === i.jugador)?.alumnoId ?? null : null, n: entero(i.intento), pod: entero(i.pod), nivel_pod: entero(i.nivel), zona: entero(i.zona),
    zona_nombre: i.zona_nombre, familia: i.familia as string, pieza_elegida: i.piezas ?? "", pieza_correcta: "", resultado: i.resultado,
    quemada: i.quemada === "si", t_ms: entero(i.tiempo_ms), medidas_previas: null,
  }));
}

/**
 * Los CHECK reales (fase fin|anulada, ganador A|B|null, nivel 1|2|3|mixto, estación A|B) y los enteros (pod_ms es int[]) se fuerzan aquí:
 * un valor fuera de rango (payload viejo en la cola, reloj con decimales) tumbaría la partida entera con un 400.
 */
export function cuerpoSupabaseP(x: Payload, sinIntentos = false) {
  const { partida: p } = x;
  const ganador = p.ganador === "A" || p.ganador === "B" ? p.ganador : null;
  return { p: {
    partida: { id: p.id, sala: p.sala, sesion_codigo: p.sesion ?? null, nivel: ["1", "2", "3"].includes(String(p.nivel)) ? String(p.nivel) : "mixto", ...(p.mecanica ? { mecanica: p.mecanica } : {}), ...(p.modo ? { modo: p.modo } : {}), demo: p.demo !== false, // mecanica y modo: claves extra (la función actual las ignora)
      inicio: p.inicio, fin: p.fin, fase: p.fase === "anulada" ? "anulada" : "fin", ganador, motivo: p.motivo ?? "" },
    jugadores: p.jugadores.filter((j) => j.estacion === "A" || j.estacion === "B").map((j) => ({ estacion: j.estacion, alias: j.alias ?? j.anonimo ?? j.estacion, alumno_id: x.modo === "completo" ? j.alumnoId ?? null : null,
      despachados: entero(j.despachados), quemadas: entero(j.quemadas), pod_ms: (j.podMs ?? []).map(entero), abandono: p.motivo === RAZON_ABANDONO && ganador !== null && ganador !== j.estacion,
      repasar: j.repasar ?? [], // clave extra: la función actual la ignora; la de migracion-v2.sql la guarda
      ...(j.enojados ? { enojados: j.enojados.length } : {}) })), // solo viene con DOCENTE_API_V2=1 (payloadDe)
    ...(sinIntentos ? {} : { intentos: intentosSupabase(x) }),
  } };
}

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
