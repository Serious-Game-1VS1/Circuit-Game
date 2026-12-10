/**
 * Mecánica «voltaje», modo TÉCNICO (boceto propuestas/BOCETO-VOLTAJE-TECNICO.html; contrato handoff/tecnico-contrato.md).
 * N0 FOCO CON FICHA: la ficha da W y mA; V = P/I y se ajusta la fuente. N1 PILA GASTADA: en vacío marca casi 1,5 V, con carga cae; hay que cambiarla.
 * N2 DIVISOR CON RESISTENCIAS: R1 y R2 fijas (E12) de una gaveta de 5; el módulo LED en paralelo con R2 hace bajar la salida.
 * Cifras sorteadas por partida con `rnd` (llega igual en los 3 niveles): se sortea la partida entera y se toma el nivel. Todo lo que lleve
 * `EjVoltajeTecnico` viaja al cliente (que simula el multímetro con `bancoTecnico`); la solución del divisor NO viaja (solo la gaveta).
 * Jugadas (sin «#n»):
 *   N0 `v:<V>`  voltaje de la fuente, hasta 2 decimales (la perilla da pasos de 0,1 V).
 *   N1 `g:<4 huecos>` de izquierda a derecha: «o» pila que ya estaba, «x» esa misma al revés, «+» pila nueva, «-» nueva al revés, «0» pila puente.
 *      El árbitro sabe cuál de las que estaban es la gastada: el cliente no lo dice.
 *   N2 `d:<R1>,<R2>` en Ω, ambas de la gaveta (R1 entre + y la salida, R2 entre la salida y −).
 */
import type { Rnd, Veredicto } from "./comun.js";
import { corr, FUSIBLE, R_9V, R_AA, R_AMP, R_BANCO, R_FALSA, R_PUENTE, R_VOLT, resolver, type Elem, type Tensiones } from "./voltaje.js";

export { FUSIBLE, R_AMP, R_VOLT };
export const R_LED = 15, P_R = 0.25;

/** Hueco del portapilas: pila (original o nueva, `s` = 1 derecha / −1 al revés) o pila puente. */
export type HuecoT = { t: "pila"; s: 1 | -1; nueva?: boolean } | { t: "falsa" } | null;

export interface EjVoltajeTecnico {
  tipo: "voltaje"; modo: "tecnico"; nivel: number;
  /** Batería que muestra el HUD del pod. */
  volts: number;
  /** N0: foco miniatura [V, mA]; la ficha solo enseña W y mA. */
  n1: { foco: [number, number] };
  /** N1: 3 o 4 pilas AA en `pilas` (huecos 0-3), la gastada en `gk` con su fem `e` y su resistencia interna `r`; foco para n pilas. */
  n2: { n: number; foco: [number, number]; pilas: number[]; gk: number; gast: { e: number; r: number } };
  /** N2: módulo de 3 V (LED rojo + `rs` Ω) y la gaveta de 5 resistencias E12. */
  n3: { rs: number; gaveta: number[] };
}

/** Cuenta atrás de cada nivel (ms) en 1v1 y contra el bot (la práctica no tiene). El árbitro la escala si la partida acorta el pod (`?podMs=`).
 *  N0 igual que Novato (calcular V = P/I cabe en el tiempo de girar y medir); N1 y N2 +30 s: medir pila por pila con carga y probar pares de la gaveta. */
export const LIMITE_VOLTAJE_TECNICO_MS: readonly [number, number, number] = [135_000, 165_000, 165_000];
/** Cuánto más lento juega el bot este nivel que el Novato (multiplica su espera). */
export const BOT_VOLTAJE_TECNICO = 1.3;

// Piezas reales y baratas. Focos miniatura E10 (V, mA), todos por debajo del fusible de 400 mA y de los 12 V de la fuente.
const FOCOS1: [number, number][] = [[2.5, 300], [3.5, 200], [3.8, 300], [6, 100], [6, 150], [12, 100]];
const FOCOS2: Record<number, [number, number]> = { 3: [4.5, 300], 4: [6, 300] }; // 3 o 4 pilas AA
// Resistencias E12 de 1/4 W, ±5 % (banda dorada). Desde 390 Ω: ni con los 9 V enteros pasan de 9,45²/390 = 0,23 W.
export const E12 = [390, 470, 560, 680, 820, 1000, 1200, 1500, 1800, 2200, 2700, 3300, 3900, 4700, 5600, 6800, 8200, 10000];
const MODULOS = [100, 150, 180, 220]; // módulo de 3 V: LED rojo (2 V) con su R en serie (+15 Ω del propio LED)
const BANDA3: [number, number] = [2.7, 3.3];

export interface CargaT { tipo: "foco" | "led"; nombre: string; vnom: number; inom: number; R: number; vf: number; banda: [number, number] }
/** Las tres cargas de la partida. */
export function cargasDe(e: Pick<EjVoltajeTecnico, "n1" | "n2" | "n3">): CargaT[] {
  const [v1, i1] = e.n1.foco, [v2, i2] = e.n2.foco, rs = e.n3.rs;
  return [
    { tipo: "foco", nombre: "foco", vnom: v1, inom: i1 / 1000, R: v1 / (i1 / 1000), vf: 0, banda: [v1 * 0.95, v1 * 1.05] },
    { tipo: "foco", nombre: "foco", vnom: v2, inom: i2 / 1000, R: v2 / (i2 / 1000), vf: 0, banda: [v2 - 0.3, v2 + 0.3] },
    { tipo: "led", nombre: "módulo", vnom: 3, inom: 1 / (rs + R_LED), R: rs + R_LED, vf: 2, banda: BANDA3 },
  ];
}

/** Cómo está montado el banco. `rr`: [R1, R2] en Ω o null; `vbat`: la batería de 9 V real (±5 %). */
export interface MontajeT { vset?: number; slots?: HuecoT[]; rr?: (number | null)[]; puente: boolean; quemada?: boolean; vbat?: number }
export interface ResultadoT { V: Tensiones; vL: number; iL: number; iMe: number; resP: number[] }
type ElemR = Elem & { res?: boolean };

/** Resuelve el banco del nivel `niv`; `me` = el multímetro entre dos nudos. */
export function bancoTecnico(niv: number, e: Pick<EjVoltajeTecnico, "n1" | "n2" | "n3">, M: MontajeT, me?: Elem | null): ResultadoT {
  const el: ElemR[] = [], c = cargasDe(e)[niv]!;
  if (niv === 0) el.push({ a: "p", b: "g", G: 1 / R_BANCO, e: M.vset ?? 0 });
  if (niv === 1) {
    const n = ["p", "c1", "c2", "c3", "g"];
    (M.slots ?? []).forEach((s, k) => { // + de cada pila a la izquierda; la gastada es la que estaba en `gk`
      if (!s) return;
      const g = s.t === "pila" && !s.nueva && k === e.n2.gk ? e.n2.gast : null;
      el.push({ a: n[k]!, b: n[k + 1]!, G: 1 / (s.t === "falsa" ? R_FALSA : g ? g.r : R_AA), e: s.t === "falsa" ? 0 : (g ? g.e : 1.5) * s.s });
    });
  }
  if (niv === 2) {
    el.push({ a: "b9", b: "g", G: 1 / R_9V, e: M.vbat ?? 9 });
    const [r1, r2] = M.rr ?? [];
    if (r1) el.push({ a: "b9", b: "p", G: 1 / r1, e: 0, res: true });
    if (r2) el.push({ a: "p", b: "g", G: 1 / r2, e: 0, res: true });
  }
  if (M.puente) el.push({ a: "p", b: "x", G: 1 / R_PUENTE, e: 0 });
  let ce: Elem | null = M.quemada ? null : { a: "x", b: "g", G: 1 / c.R, e: c.vf };
  if (ce) el.push(ce);
  if (me) el.push(me);
  let V = resolver(el);
  if (ce && ce.e && corr(V, ce) < 0) { el.splice(el.indexOf(ce), 1); ce = null; V = resolver(el); } // LED por debajo de 2 V: no conduce
  return { V, vL: V.x ?? 0, iL: ce ? corr(V, ce) : 0, iMe: me ? corr(V, me) : 0, resP: el.filter((x) => x.res).map((x) => corr(V, x) ** 2 / x.G) };
}
/** La cifra de la pantalla del multímetro (2 decimales) dentro de lo que pide la ficha. */
export const enBandaT = (c: CargaT, v: number) => { const x = Math.round(v * 100) / 100; return x >= c.banda[0] - 1e-9 && x <= c.banda[1] + 1e-9; };
/** La carga se pasa: foco a más de 1,25 veces su voltaje, LED a más de 30 mA. */
export const sePasaT = (c: CargaT, r: ResultadoT) => (c.tipo === "foco" ? r.vL / c.vnom > 1.25 : r.iL > 0.03);

type Partida = Pick<EjVoltajeTecnico, "n1" | "n2" | "n3">;
/** Voltaje del módulo con R1 y R2. */
export const vDiv = (S: Partida, r1: number, r2: number, vbat = 9) => bancoTecnico(2, S, { rr: [r1, r2], puente: true, vbat }).vL;
/** Par que vale aunque la batería esté a ±5 % y las resistencias a ±5 % (lo que pasa en un laboratorio real). */
export function parBueno(S: Partida, r1: number, r2: number) {
  const c = cargasDe(S)[2]!;
  for (const vb of [8.55, 9, 9.45]) for (const a of [0.95, 1.05]) for (const b of [0.95, 1.05]) if (!enBandaT(c, vDiv(S, r1 * a, r2 * b, vb))) return false;
  return true;
}
/** Par trampa: sin el módulo daría 3 V, pero con él puesto el voltaje cae (aun con la batería alta). */
export const parTrampa = (S: Partida, r1: number, r2: number) => { const sin = 9 * r2 / (r1 + r2 + R_9V); return sin >= 2.8 && sin <= 3.2 && vDiv(S, r1, r2, 9.45) < 2.5; };

/** La partida entera (como `sortear` del boceto); `sol` y `trampa` solo para el test (no viajan). */
export function sortearPartidaVoltajeTecnico(r: Rnd): Partida & { sol: [number, number]; trampa: [number, number] } {
  const elige = <T>(xs: readonly T[]) => xs[Math.floor(r() * xs.length)]!;
  const baraja = <T>(xs: T[]) => { for (let k = xs.length - 1; k > 0; k--) { const j = Math.floor(r() * (k + 1)); [xs[k], xs[j]] = [xs[j]!, xs[k]!]; } return xs; };
  const n = elige([3, 4]), pos = baraja([0, 1, 2, 3]).slice(0, n).sort(), gk = elige(pos);
  const S = {
    n1: { foco: elige(FOCOS1) },
    n2: { n, foco: FOCOS2[n]!, pilas: pos, gk, gast: { e: elige([1.3, 1.35, 1.4]), r: elige([3, 4, 5]) } }, // gastada: en vacío casi 1,5 V, dentro varios ohmios
    n3: { rs: elige(MODULOS), gaveta: [] as number[] },
  };
  const inom = cargasDe(S)[2]!.inom, pares = E12.flatMap((a) => E12.map((b) => [a, b] as [number, number]));
  const buenos = pares.filter(([a, b]) => 3 / b >= 0.5 * inom && parBueno(S, a, b)), trampas = pares.filter(([a, b]) => parTrampa(S, a, b)); // divisor de verdad: por R2 pasa al menos la mitad de la corriente del módulo
  let sol = buenos[0]!, tr = trampas[0]!;
  for (let k = 0; k < 200; k++) { // gaveta con como mucho 2 parejas que aprueban: si no, se aprueba probando parejas al azar
    sol = elige(buenos); tr = elige(trampas);
    const otro = elige(E12.filter((x) => !sol.includes(x) && !tr.includes(x)));
    S.n3.gaveta = baraja([...sol, ...tr, otro]);
    if (parejasValidas(S) <= 2) break;
  }
  return { ...S, sol, trampa: tr };
}
/** Cuántas de las 20 parejas ordenadas (cajón R1, cajón R2) de la gaveta aprueba el árbitro. */
export function parejasValidas(S: Partida): number {
  const c = cargasDe(S)[2]!, g = S.n3.gaveta;
  return g.reduce((n, a, i) => n + g.filter((b, j) => j !== i && enBandaT(c, vDiv(S, a, b))).length, 0);
}

export function sortearVoltajeTecnico(rnd: Rnd, nivel: number): EjVoltajeTecnico {
  const n = Math.max(0, Math.min(2, Math.trunc(nivel))), { n1, n2, n3 } = sortearPartidaVoltajeTecnico(rnd);
  return { tipo: "voltaje", modo: "tecnico", nivel: n, volts: [n1.foco[0], n2.foco[0], 9][n]!, n1, n2, n3 };
}

// ------------------------------------------------------------------ jugadas
const FORMAS = [/^v:(\d{1,2}(?:\.\d{1,2})?)$/, /^g:([ox+\-0]{4})$/, /^d:(\d{3,5}),(\d{3,5})$/];
/** El hueco que describe un carácter de la jugada N1. */
const huecoDe = (ch: string): HuecoT => (ch === "0" ? { t: "falsa" } : { t: "pila", s: ch === "o" || ch === "+" ? 1 : -1, nueva: ch === "+" || ch === "-" });
/** Jugada N1 desde el portapilas del cliente; null si queda un hueco vacío. */
export const jugadaPilas = (slots: HuecoT[]) => (slots.includes(null) ? null : "g:" + slots.map((s) => (s!.t === "falsa" ? "0" : s!.nueva ? (s!.s > 0 ? "+" : "-") : s!.s > 0 ? "o" : "x")).join(""));

/** El montaje que describe la jugada, o null si no tiene la forma (o pide piezas que no hay). */
export function montajeTecnico(e: EjVoltajeTecnico, p: string): MontajeT | null {
  const m = FORMAS[e.nivel]?.exec(p);
  if (!m) return null;
  if (e.nivel === 0) { const v = Number(m[1]); return v <= 30 ? { vset: v, puente: true } : null; }
  if (e.nivel === 1) {
    const s = [...m[1]!];
    if (s.some((ch, k) => (ch === "o" || ch === "x") && !e.n2.pilas.includes(k))) return null; // ahí no había pila
    return { slots: s.map(huecoDe), puente: true };
  }
  const rr = [Number(m[1]), Number(m[2])], resto = [...e.n3.gaveta];
  for (const r of rr) { const i = resto.indexOf(r); if (i < 0) return null; resto.splice(i, 1); } // las dos tienen que salir de la gaveta
  return { rr, puente: true };
}

/** null si la jugada no tiene la forma (dato de red, sin «#n»). */
export function evaluarVoltajeTecnico(e: EjVoltajeTecnico, p: string): Veredicto | null {
  const M = montajeTecnico(e, p);
  if (!M) return null;
  if (M.slots?.some((s) => s?.t === "pila" && s.s < 0)) return "mal"; // una pila al revés resta en vez de sumar
  const c = cargasDe(e)[e.nivel]!, r = bancoTecnico(e.nivel, e, M);
  return enBandaT(c, r.vL) ? "correcto" : sePasaT(c, r) ? "se quema" : r.vL > c.banda[1] ? "demasiado" : "poco";
}

/** Jugadas que el bot prueba solo con lo que se ve; incluyen una que aprueba y alguna que falla. */
export function candidatosVoltajeTecnico(e: EjVoltajeTecnico): string[] {
  if (e.nivel === 0) { // V = P/I redondeado a la perilla, y la fuente al tope (o en la mitad si el foco es de 12 V)
    const v = Math.round(e.n1.foco[0] * 10) / 10;
    return [`v:${v}`, `v:${v >= 12 ? 6 : 12}`];
  }
  if (e.nivel === 1) {
    const con = (f: (k: number) => string) => "g:" + [0, 1, 2, 3].map((k) => (e.n2.pilas.includes(k) ? f(k) : "0")).join("");
    return [con((k) => (k === e.n2.gk ? "+" : "o")), con(() => "o"), con((k) => (k === e.n2.gk ? "-" : "o"))];
  }
  const g = e.n3.gaveta, pares = g.flatMap((a, i) => g.filter((_, j) => j !== i).map((b) => `d:${a},${b}`));
  return [...new Set(pares)];
}
