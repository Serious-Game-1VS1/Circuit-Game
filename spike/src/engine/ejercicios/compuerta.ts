/**
 * Mecánica «compuerta» (boceto propuestas/BOCETO-COMPUERTA.html): cables entre bornes para que la puerta abra según la regla de pulsadores.
 * Nivel 0 ESCLUSA (A y B), 1 ALARMA (A o B), 2 CABINA ((A o B) y no C, con C normalmente cerrado).
 * `nivel` es la compuerta, no el número de pod: la partida sortea por jugador cuál de las dos primeras va antes (sorteoEjercicios.ts).
 * Jugada `c:P-A1,A2-B1,B2-N`: cables «X-Y» separados por coma, bornes P, N, A1, A2, B1, B2 (y C1, C2 solo en el nivel 2), máx. 12 cables.
 * Física: cables y pulsadores cerrados forman un grafo; la puerta abre si P (+5 V) llega a N (la R de 220 Ω siempre está: nunca hay corto).
 */
import type { Rnd, Veredicto } from "./comun.js";

export type Borne = "P" | "N" | "A1" | "A2" | "B1" | "B2" | "C1" | "C2";
export interface EjCompuerta { tipo: "compuerta"; nivel: number }
export type JugadaCompuerta = [Borne, Borne][];

export const MAX_CABLES = 12;
/** Datos de cada nivel del boceto: pulsadores (`nc`: los normalmente cerrados), regla de apertura (sobre lo PULSADO) y textos. */
export const NIV_COMPUERTA = [
  { nom: "ESCLUSA", sub: "La puerta da al espacio.", p: "AB", nc: "", regla: ([a, b]: boolean[]) => !!(a && b), fondo: "espacio",
    logro: "En serie hacen falta los dos pulsadores: si sueltas uno, el camino se corta.", aprende: "Aprendiste: en serie = Y. Hacen falta todos.",
    meta: "La puerta abre solo con A y B a la vez.",
    pistas: ["Debe abrir solo si A y B están pulsados a la vez.", "¿Abre con uno solo? Entonces la corriente tiene otro camino.", "Al soltar cualquiera de los dos, el camino debe cortarse."] },
  { nom: "ALARMA", sub: "Hay humo: la salida debe abrir con cualquiera.", p: "AB", nc: "", regla: ([a, b]: boolean[]) => !!(a || b), fondo: "capsula",
    logro: "En paralelo basta un pulsador: cada uno cierra su propio camino.", aprende: "Aprendiste: en paralelo = O. Basta uno.",
    meta: "Humo: la salida abre con A, con B o con los dos.",
    pistas: ["Aquí basta un pulsador para abrir.", "¿Hacen falta los dos? Entonces la corriente los cruza seguidos.", "A cada pulsador le hace falta un camino que no dependa del otro."] },
  { nom: "CABINA", sub: "Un piloto (A o B) abre. C, si se pulsa, bloquea.", p: "ABC", nc: "C", regla: ([a, b, c]: boolean[]) => !!((a || b) && !c), fondo: "cabina",
    logro: "A y B en paralelo, y ese conjunto en serie con C, que es NC: (A o B) y no C.", aprende: "Aprendiste: NC (normalmente cerrado) deja pasar hasta que lo pulsas; así hace de NO.",
    meta: "La cabina abre con un piloto (A o B) si C está suelto.",
    pistas: ["Abre con un piloto (A o B) y C suelto. C es NC: suelto deja pasar; pulsado, corta.", "¿Abre con C pulsado? Entonces hay un camino que no cruza C.", "¿Hacen falta A y B a la vez? Un solo piloto debería bastar."] },
] as const;
const niv = (nivel: number) => NIV_COMPUERTA[Math.max(0, Math.min(2, nivel))]!;
/** Pulsadores del nivel (A, B y, en el 2, C). */
export const pulsadores = (nivel: number): string => niv(nivel).p;
const bornes = (nivel: number): Borne[] => ["P", "N", ...[...pulsadores(nivel)].flatMap((p) => [`${p}1`, `${p}2`] as Borne[])];
/** Letras de los contactos cerrados con los pulsadores `req` pulsados (orden de `p`): un NA cierra al pulsarlo; un NC (en `nc`), al soltarlo. */
export const contactosCerrados = (p: string, nc: string, req: readonly boolean[]): string[] => [...p].filter((k, j) => (nc.includes(k) ? !req[j] : req[j]));
export const cerradosCompuerta = (nivel: number, req: readonly boolean[]) => contactosCerrados(niv(nivel).p, niv(nivel).nc, req);
/** ¿Debe abrir con estos pulsadores pulsados (en el orden de `pulsadores`)? */
export const debeAbrir = (nivel: number, req: boolean[]) => niv(nivel).regla(req);
/** Los 2^k casos de pulsadores del nivel (bit i = pulsador i). */
export const casosCompuerta = (nivel: number): boolean[][] => {
  const n = pulsadores(nivel).length;
  return Array.from({ length: 1 << n }, (_, m) => Array.from({ length: n }, (_, i) => !!((m >> i) & 1)));
};

/**
 * Circuito con los pulsadores `cerrados` (letras): `viva` = nodos unidos a P, `luz` = P llega a N, `camino` = tramos por los que corre
 * la corriente, orientados de + hacia la resistencia (id «c<i>» de cable o «s<k>» de pulsador → [desde, hasta]); este último solo dibuja.
 * `desde`/`hasta` cambian la fuente y la carga (Técnico: P→K de la bobina, P12→MOT del motor; el contacto del relé es el cerrado «R»).
 */
export function analizarCompuerta(cables: readonly (readonly [string, string])[], cerrados: Iterable<string>, desde = "P", hasta = "N") {
  const e = cables.map(([a, b], i) => ({ id: "c" + i, a, b }));
  for (const k of cerrados) e.push({ id: "s" + k, a: k + "1", b: k + "2" });
  const viva = new Set([desde]);
  for (let c = true; c;) { c = false; for (const x of e) if (viva.has(x.a) !== viva.has(x.b)) { viva.add(x.a); viva.add(x.b); c = true; } }
  const camino = new Map<string, [string, string]>();
  if (viva.has(hasta)) {
    const dfs = (u: string, vis: Set<string>, pila: [string, string, string][]) => {
      if (u === hasta) { for (const [id, f, t] of pila) if (!camino.has(id)) camino.set(id, [f, t]); return; }
      for (const x of e) {
        const v = x.a === u ? x.b : x.b === u ? x.a : null;
        if (v && !vis.has(v)) { vis.add(v); pila.push([x.id, u, v]); dfs(v, vis, pila); pila.pop(); vis.delete(v); }
      }
    };
    dfs(desde, new Set([desde]), []);
  }
  return { camino, viva, luz: viva.has(hasta) };
}

/** Primer caso (en el orden de `casosCompuerta`) en que la puerta no hace lo que pide la regla; null si cumple todos. */
export function fallaCompuerta(nivel: number, cables: readonly (readonly [string, string])[]): { req: boolean[]; luz: boolean } | null {
  for (const req of casosCompuerta(nivel)) {
    const luz = analizarCompuerta(cables, cerradosCompuerta(nivel, req)).luz;
    if (luz !== debeAbrir(nivel, req)) return { req, luz };
  }
  return null;
}

export const jugadaCompuerta = (cables: readonly (readonly [string, string])[]) => `c:${cables.map(([a, b]) => `${a}-${b}`).join(",")}`;

/** Jugada → cables; null si no tiene la forma (borne de otro nivel, cable de un borne a sí mismo, más de 12). `c:` = sin cables. */
export function leerCompuerta(e: EjCompuerta, p: string): JugadaCompuerta | null {
  return leerCables(p, bornes(e.nivel)) as JugadaCompuerta | null;
}
/** `c:X-Y,…` con bornes de `validos` → cables; null si no tiene la forma (también lo usa el Técnico). */
export function leerCables(p: string, validos: readonly string[]): [string, string][] | null {
  if (!p.startsWith("c:")) return null;
  const cuerpo = p.slice(2);
  if (!cuerpo) return [];
  const out: [string, string][] = [];
  for (const c of cuerpo.split(",")) {
    const [a, b, ...resto] = c.split("-");
    if (resto.length || !validos.includes(a!) || !validos.includes(b!) || a === b) return null;
    out.push([a!, b!]);
  }
  return out.length <= MAX_CABLES ? out : null;
}

/** Largo máximo del sufijo de telemetría (más largo: se descarta entero; la jugada sigue valiendo). */
export const MAX_TELEMETRIA = 64;
/**
 * Telemetría para el docente al final de la jugada Novato: `c:<cables>|caso=<bits A,B[,C]>|tipo=<mas|menos>|asomos=<N>[#n]`.
 * Devuelve la jugada sin los `|…` (el veredicto sale SOLO de los cables) y los campos válidos en orden fijo; claves desconocidas,
 * repetidas o valores inválidos se ignoran sin rechazar nada. Sin `|` devuelve la jugada tal cual.
 */
export function telemetriaCompuerta(nivel: number, jugada: string): { jugada: string; campos: string[] } {
  const seq = /#\d{1,6}$/.exec(jugada)?.[0] ?? "";
  const cuerpo = jugada.slice(0, jugada.length - seq.length);
  const i = cuerpo.indexOf("|");
  if (i < 0) return { jugada, campos: [] };
  const sufijo = cuerpo.slice(i + 1);
  const validos: Record<string, RegExp> = { caso: new RegExp(`^[01]{${pulsadores(nivel).length}}$`), tipo: /^(mas|menos)$/, asomos: /^\d{1,4}$/ };
  const vistos = new Map<string, string>();
  if (sufijo.length <= MAX_TELEMETRIA) for (const kv of sufijo.split("|")) {
    const k = kv.slice(0, kv.indexOf("=")), v = kv.slice(kv.indexOf("=") + 1);
    // hasOwn: «constructor=…» no llega al prototipo
    if (kv.includes("=") && Object.hasOwn(validos, k) && validos[k]!.test(v) && !vistos.has(k)) vistos.set(k, k === "asomos" ? String(Number(v)) : v);
  }
  return { jugada: cuerpo.slice(0, i) + seq, campos: ["caso", "tipo", "asomos"].filter((k) => vistos.has(k)).map((k) => `${k}=${vistos.get(k)}`) };
}

export function evaluarCompuerta(e: EjCompuerta, jugada: string): Veredicto | null {
  const c = leerCompuerta(e, jugada);
  if (!c) return null;
  return fallaCompuerta(e.nivel, c) ? "mal" : "correcto";
}

const SOLUCION = ["c:P-A1,A2-B1,B2-N", "c:P-A1,P-B1,A2-N,B2-N", "c:P-A1,P-B1,A2-C1,B2-C1,C2-N"];

export function candidatosCompuerta(e: EjCompuerta): string[] {
  return [SOLUCION[e.nivel] ?? SOLUCION[0]!,"c:P-N", "c:"];
}

export function sortearCompuerta(_rnd: Rnd, nivel: number): EjCompuerta {
  return { tipo: "compuerta", nivel: Math.max(0, Math.min(2, Math.trunc(nivel))) };
}
