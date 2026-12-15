/**
 * Mecánica «voltaje» (boceto propuestas/BOCETO-VOLTAJE.html): dar a la carga el voltaje que pide. La exigencia de medir es del cliente
 * (cliente/src/retos/voltaje.ts, que usa este mismo resolvedor para su multímetro); el árbitro recalcula la carga con la jugada.
 * Nivel 0 FUENTE DE BANCO: `v:<V>` (0 a 30 V, hasta 2 decimales; foco de 6 V, vale 5,75–6,25).
 * Nivel 1 PILAS EN SERIE: `p:<4 huecos>`, cada uno «+» pila bien, «-» pila al revés, «0» pila puente (4,5 V sin pila al revés).
 * Nivel 2 DIVISOR: `k:<0..1000>` milésimas de la pista entre el cursor y el − de la batería (extremos a + y −, cursor a la salida);
 * módulo de 3 V con la carga puesta, vale 2,85–3,15 V.
 */
import type { Rnd, Veredicto } from "./comun.js";

export interface EjVoltaje { tipo: "voltaje"; nivel: number }
export type JugadaVoltaje = { v: number } | { pilas: string } | { k: number };

const FORMAS = [/^v:(\d{1,2}(?:\.\d{1,2})?)$/, /^p:([+\-0]{4})$/, /^k:(\d{1,4})$/];

export function leerVoltaje(e: EjVoltaje, p: string): JugadaVoltaje | null {
  const m = FORMAS[e.nivel]?.exec(p);
  if (!m) return null;
  if (e.nivel === 1) return { pilas: m[1]! };
  const n = Number(m[1]);
  return e.nivel === 0 ? (n <= 30 ? { v: n } : null) : n <= 1000 ? { k: n } : null;
}

// ------------------------------------------------------------------ análisis nodal (cada pieza = conductancia G con fem e; corriente a→b = G·(Va − Vb − e))
// Cifras de laboratorio: pila AA 1,5 V y ~0,15 Ω dentro; batería 9 V ~1,5 Ω; fuente de banco ~0,05 Ω; multímetro 10 MΩ en V y 0,1 Ω en mA, fusible de 400 mA.
// R_AMP solo lo usa el cliente (el árbitro juzga sin multímetro). Con 1 Ω el foco de 8 Ω (2,5 V · 300 mA) perdía un 11 % al medir en serie; el amperímetro del aula se toma casi ideal.
export const R_AA = 0.15, R_FALSA = 0.005, R_9V = 1.5, R_BANCO = 0.05, R_PUENTE = 0.01, R_CABLE = 0.01, R_AMP = 0.1, R_VOLT = 1e7, FUSIBLE = 0.4, POT = 1000, P_POT = 0.5, R_CURSOR = 1;
export interface Elem { a: string; b: string; G: number; e: number; pot?: boolean }
export type Tensiones = Record<string, number>;

/** Tensión de cada nudo («g» = 0 V). */
export function resolver(el: Elem[]): Tensiones {
  const ns = [...new Set(el.flatMap((e) => [e.a, e.b]))].filter((n) => n !== "g"), ix = new Map(ns.map((n, i) => [n, i])), N = ns.length;
  const M = ns.map((_, i) => { const f = Array<number>(N + 1).fill(0); f[i] = 1e-9; return f; }); // 1e-9 S a tierra: los nudos sueltos quedan en 0 V (como en SPICE)
  for (const e of el) {
    const a = ix.get(e.a) ?? -1, b = ix.get(e.b) ?? -1, J = e.G * e.e;
    if (a >= 0) { M[a]![a]! += e.G; M[a]![N]! += J; }
    if (b >= 0) { M[b]![b]! += e.G; M[b]![N]! -= J; }
    if (a >= 0 && b >= 0) { M[a]![b]! -= e.G; M[b]![a]! -= e.G; }
  }
  for (let c = 0; c < N; c++) {
    let p = c; for (let r = c + 1; r < N; r++) if (Math.abs(M[r]![c]!) > Math.abs(M[p]![c]!)) p = r;
    [M[c], M[p]] = [M[p]!, M[c]!];
    for (let r = 0; r < N; r++) if (r !== c && M[r]![c]) { const f = M[r]![c]! / M[c]![c]!; for (let k = c; k <= N; k++) M[r]![k]! -= f * M[c]![k]!; }
  }
  const V: Tensiones = { g: 0 };
  ns.forEach((n, i) => (V[n] = M[i]![N]! / M[i]![i]!));
  return V;
}
export const corr = (V: Tensiones, e: Elem) => e.G * ((V[e.a] ?? 0) - (V[e.b] ?? 0) - e.e);

export interface Carga { tipo: "foco" | "led"; nombre: string; vnom: number; R: number; vf: number; tag: [string, string]; mar: string; banda: [number, number] }
export const CARGAS: readonly Carga[] = [
  { tipo: "foco", nombre: "foco", vnom: 6, R: 40, vf: 0, tag: ["6 V", "≈150 mA"], mar: "±0,25", banda: [5.75, 6.25] }, // foco 6 V 0,15 A: filamento caliente ≈ 40 Ω
  { tipo: "foco", nombre: "foco", vnom: 4.5, R: 15, vf: 0, tag: ["4,5 V", "≈300 mA"], mar: "±0,3", banda: [4.2, 4.8] }, // foco 4,5 V 0,3 A: ≈ 15 Ω
  { tipo: "led", nombre: "módulo", vnom: 3, R: 115, vf: 2, tag: ["3 V", "≈9 mA"], mar: "±0,15", banda: [2.85, 3.15] }, // módulo LED rojo (2 V) + 100 Ω (+15 Ω del LED)
];

export type Hueco = "+" | "-" | "0" | null;
export type Destino = "men" | "sal" | "mas";
/** Cómo está montado el banco. `t`: fracción de la pista entre la pata A y el cursor; `cab`: a dónde va el cable de cada pata. */
export interface Montaje { nivel: number; vset: number; slots: Hueco[]; t: number; cab: Record<"A" | "W" | "B", Destino | null>; potQ: boolean; puente: boolean; quemada: boolean }
export const DEST: Record<Destino, string> = { men: "g", sal: "p", mas: "b9" };
export const montajeBase = (nivel: number): Montaje => ({ nivel, vset: 0, slots: [null, null, null, null], t: 0.2, cab: { A: null, W: null, B: null }, potQ: false, puente: true, quemada: false });

export interface Resultado { V: Tensiones; vL: number; iL: number; iExtra: number; potP: number[] }
/** Resuelve el banco tal como está; `extra` = el multímetro entre dos nudos. */
export function circuito(m: Montaje, extra?: Elem | null): Resultado {
  const el: Elem[] = [], c = CARGAS[m.nivel]!;
  if (m.nivel === 0) el.push({ a: "p", b: "g", G: 1 / R_BANCO, e: m.vset });
  if (m.nivel === 1) { const n = ["p", "c1", "c2", "c3", "g"]; m.slots.forEach((s, k) => { if (s) el.push({ a: n[k]!, b: n[k + 1]!, G: 1 / (s === "0" ? R_FALSA : R_AA), e: s === "0" ? 0 : s === "+" ? 1.5 : -1.5 }); }); } // + de cada pila a la izquierda
  if (m.nivel === 2) {
    el.push({ a: "b9", b: "g", G: 1 / R_9V, e: 9 });
    if (!m.potQ) el.push({ a: "A", b: "W", G: 1 / (POT * m.t + R_CURSOR), e: 0, pot: true }, { a: "W", b: "B", G: 1 / (POT * (1 - m.t) + R_CURSOR), e: 0, pot: true });
    for (const [k, v] of Object.entries(m.cab)) if (v) el.push({ a: k, b: DEST[v], G: 1 / R_CABLE, e: 0 });
  }
  if (m.puente) el.push({ a: "p", b: "x", G: 1 / R_PUENTE, e: 0 });
  let ce: Elem | null = m.quemada ? null : { a: "x", b: "g", G: 1 / c.R, e: c.vf };
  if (ce) el.push(ce);
  if (extra) el.push(extra);
  let V = resolver(el);
  if (ce && ce.e && corr(V, ce) < 0) { el.splice(el.indexOf(ce), 1); ce = null; V = resolver(el); } // LED por debajo de 2 V: no conduce
  return { V, vL: V.x ?? 0, iL: ce ? corr(V, ce) : 0, iExtra: extra ? corr(V, extra) : 0, potP: el.filter((e) => e.pot).map((e) => corr(V, e) ** 2 / e.G) };
}
/** La carga se pasa: foco a más de 1,25 veces su voltaje, LED a más de 30 mA (el cliente la quema si dura). */
export const sePasa = (nivel: number, r: Resultado) => { const c = CARGAS[nivel]!; return c.tipo === "foco" ? r.vL / c.vnom > 1.25 : r.iL > 0.03; };
/** La cifra de la pantalla del multímetro (2 decimales) dentro de lo que pide la carga. */
export const enBanda = (nivel: number, v: number) => { const b = CARGAS[nivel]!.banda, x = Math.round(v * 100) / 100; return x >= b[0] && x <= b[1]; };

/** El montaje que describe una jugada (puente puesto, divisor bien cableado). */
export function montajeDe(e: EjVoltaje, j: JugadaVoltaje): Montaje {
  const m = montajeBase(e.nivel);
  if ("v" in j) m.vset = j.v;
  else if ("pilas" in j) m.slots = [...j.pilas] as Hueco[];
  else { m.t = j.k / 1000; m.cab = { A: "men", W: "sal", B: "mas" }; }
  return m;
}

export function evaluarVoltaje(e: EjVoltaje, jugada: string): Veredicto | null {
  const j = leerVoltaje(e, jugada);
  if (!j) return null;
  if ("pilas" in j && j.pilas.includes("-")) return "mal"; // una pila al revés resta en vez de sumar
  const r = circuito(montajeDe(e, j));
  return enBanda(e.nivel, r.vL) ? "correcto" : sePasa(e.nivel, r) ? "se quema" : r.vL > CARGAS[e.nivel]!.banda[1] ? "demasiado" : "poco";
}

export function candidatosVoltaje(e: EjVoltaje): string[] {
  return [["v:6", "p:+++0", "k:570"][e.nivel]!, ["v:12", "p:++-+", "k:1000"][e.nivel]!];
}

export function sortearVoltaje(_rnd: Rnd, nivel: number): EjVoltaje {
  return { tipo: "voltaje", nivel: Math.max(0, Math.min(2, Math.trunc(nivel))) };
}
