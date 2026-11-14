import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

/**
 * Emulador local de la función real de Supabase `registrar_partida(p jsonb)` (PostgREST: POST /rest/v1/rpc/registrar_partida, 204 si va bien).
 * Reproduce lo confirmado de la base real: una sola transacción (o entra todo o nada), `on conflict (id) do nothing` + return si la partida ya existía,
 * NOT NULL, enteros, CHECKs y la FK de intentos.familia a las 15 familias. Cualquier violación responde 400, como Supabase.
 * Supuestos (no confirmados, más estrictos que la base): un jugador por estación y `n` único por (partida, estación).
 * Las claves de migracion-v2.sql (`enojados`, `repasar`) se validan solo si vienen.
 */
export const FAMILIAS_BD = ["led", "cabina", "luces", "interruptor", "fusible", "perilla", "invertido", "abierto", "cadena", "combinar", "divisor", "protegido", "fusible3", "placa3", "diagnostico"];
const ZONAS = ["radar", "cabina", "turbina", "reactor"];
type Fila = Record<string, unknown>;
export interface Bd { partidas: Fila[]; partida_jugadores: Fila[]; intentos: Fila[]; sesiones: Set<string> }

const int4 = (v: unknown) => typeof v === "number" && Number.isInteger(v) && Math.abs(v) < 2 ** 31;
const texto = (v: unknown) => typeof v === "string";
const fecha = (v: unknown) => texto(v) && !Number.isNaN(Date.parse(v as string));

/** Aplica la función sobre `bd`. Devuelve las violaciones ([] = aceptada; no inserta nada si hay alguna). */
export function registrarPartida(bd: Bd, cuerpo: unknown): string[] {
  const err: string[] = [];
  const p = (cuerpo as { p?: Fila } | null)?.p;
  const pa = p?.partida as Fila | undefined;
  if (!pa || typeof pa !== "object") return ["falta p.partida"];
  if (!texto(pa.id) || !pa.id) err.push("partidas.id nulo");
  if (!texto(pa.sala)) err.push("partidas.sala");
  if (!["1", "2", "3", "mixto"].includes(pa.nivel as string)) err.push(`partidas.nivel CHECK (${String(pa.nivel)})`);
  if (typeof pa.demo !== "boolean") err.push("partidas.demo no es boolean");
  if (!fecha(pa.inicio) || !fecha(pa.fin)) err.push("partidas.inicio/fin no es timestamptz");
  if (!["fin", "anulada"].includes(pa.fase as string)) err.push(`partidas.fase CHECK (${String(pa.fase)})`);
  if (pa.ganador != null && !["A", "B"].includes(pa.ganador as string)) err.push(`partidas.ganador CHECK (${String(pa.ganador)})`);
  if (pa.sesion_codigo != null && !texto(pa.sesion_codigo)) err.push("partidas.sesion_codigo");
  if (pa.motivo != null && !texto(pa.motivo)) err.push("partidas.motivo");
  if (bd.partidas.some((x) => x.id === pa.id)) return err; // ya existía: return sin tocar nada (reenvío idempotente)

  const jugadores = (p!.jugadores ?? []) as Fila[], intentos = (p!.intentos ?? []) as Fila[];
  if (!Array.isArray(jugadores) || !Array.isArray(intentos)) return [...err, "jugadores/intentos no es array"];
  jugadores.forEach((j, k) => {
    const e = (m: string) => err.push(`jugador ${k}: ${m}`);
    if (!["A", "B"].includes(j.estacion as string)) e("estacion CHECK");
    if (jugadores.findIndex((o) => o.estacion === j.estacion) !== k) e("estacion repetida");
    if (!texto(j.alias)) e("alias nulo");
    if (j.alumno_id != null && !texto(j.alumno_id)) e("alumno_id");
    if (!int4(j.despachados) || !int4(j.quemadas)) e("despachados/quemadas no entero");
    if (!Array.isArray(j.pod_ms) || !(j.pod_ms as unknown[]).every(int4)) e("pod_ms no es int[]");
    if (j.abandono != null && typeof j.abandono !== "boolean") e("abandono no es boolean");
    if (j.enojados != null && !(int4(j.enojados) && (j.enojados as number) >= 0 && (j.enojados as number) < 32768)) e("enojados no es smallint");
    if (j.repasar != null && !Array.isArray(j.repasar)) e("repasar no es array");
  });
  const vistos = new Set<string>();
  intentos.forEach((i, k) => {
    const e = (m: string) => err.push(`intento ${k}: ${m}`);
    for (const c of ["n", "pod", "nivel_pod", "zona", "t_ms"]) if (!int4(i[c])) e(`${c} no entero o nulo`);
    for (const c of ["zona_nombre", "familia", "pieza_elegida", "pieza_correcta", "resultado"]) if (!texto(i[c])) e(`${c} nulo`);
    if (typeof i.quemada !== "boolean") e("quemada no es boolean");
    if (!["A", "B"].includes(i.estacion as string)) e("estacion CHECK");
    if (!["ok", "fallo"].includes(i.resultado as string)) e("resultado CHECK");
    if (!ZONAS.includes(i.zona_nombre as string)) e("zona_nombre CHECK");
    if (!FAMILIAS_BD.includes(i.familia as string)) e(`familia FK (${String(i.familia)})`);
    if (i.alumno_id != null && !texto(i.alumno_id)) e("alumno_id");
    if (i.medidas_previas != null && !int4(i.medidas_previas)) e("medidas_previas");
    const clave = `${String(i.estacion)}/${String(i.n)}`;
    if (vistos.has(clave)) e("n repetido"); vistos.add(clave);
  });
  if (err.length) return err;

  bd.partidas.push({ id: pa.id, sala: pa.sala, sesion_codigo: bd.sesiones.has(pa.sesion_codigo as string) ? pa.sesion_codigo : null, nivel: pa.nivel, demo: pa.demo,
    inicio: pa.inicio, fin: pa.fin, fase: pa.fase, ganador: pa.ganador ?? null, motivo: pa.motivo ?? null });
  for (const j of jugadores) bd.partida_jugadores.push({ partida_id: pa.id, estacion: j.estacion, alias: j.alias, alumno_id: j.alumno_id ?? null, despachados: j.despachados,
    quemadas: j.quemadas, pod_ms: j.pod_ms, abandono: j.abandono ?? false, enojados: j.enojados ?? 0, repasar: j.repasar ?? null });
  for (const i of intentos) bd.intentos.push({ partida_id: pa.id, ...Object.fromEntries(["estacion", "alumno_id", "n", "pod", "nivel_pod", "zona", "zona_nombre", "familia", "pieza_elegida",
    "pieza_correcta", "resultado", "quemada", "t_ms", "medidas_previas"].map((c) => [c, i[c] ?? null])) });
  return [];
}

/** Servidor HTTP con la función emulada. `posts` guarda cada POST con su estado y sus violaciones. */
export async function mockSupabase() {
  const bd: Bd = { partidas: [], partida_jugadores: [], intentos: [], sesiones: new Set() };
  const posts: { id: string; estado: number; errores: string[]; cuerpo: unknown }[] = [];
  const server = createServer((req, res) => {
    let txt = "";
    req.on("data", (c) => (txt += c));
    req.on("end", () => {
      let cuerpo: unknown = null, errores: string[];
      try { cuerpo = JSON.parse(txt); errores = req.method === "POST" && req.headers.apikey ? registrarPartida(bd, cuerpo) : ["sin apikey o método distinto de POST"]; } catch { errores = ["JSON inválido"]; }
      const estado = errores.length ? 400 : 204;
      posts.push({ id: String((cuerpo as { p?: { partida?: { id?: unknown } } } | null)?.p?.partida?.id), estado, errores, cuerpo });
      res.writeHead(estado, estado === 400 ? { "content-type": "application/json" } : {}).end(estado === 400 ? JSON.stringify({ code: "23514", message: errores[0] }) : undefined);
    });
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  return { bd, posts, url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/rest/v1/rpc/registrar_partida`, close: () => new Promise<void>((ok) => server.close(() => ok())) };
}
