/**
 * Pod 2 «medir»: cadena en serie con una falla secreta (interruptor abierto o cable roto) que se halla con el multímetro.
 * Puntos «a~b» (roja ~ negra). Tensión da voltios (null = OL); continuidad da `pasa`. Presupuesto: PRESUPUESTO_MEDIDAS (engine/diagnostico.ts).
 * Jugada `x:sw` | `x:cable`.
 *
 * Lazo: pila(+) → cadena[1] → … → cadena[N-1] → pila(−). Nodos «0»..«N-1»: el nodo m-1 es la pata + de cadena[m] y el m su pata −;
 * el 0 es el + de la pila y el N-1 su −. También vale «<rótulo>.a» (lado +) y «<rótulo>.b» (lado −), p. ej. «sw.a~sw.b».
 */
import { V_USB } from "../fisica.js";
import { sinSeq, type Rnd, type Veredicto } from "./comun.js";

export type PiezaCadena = "pila" | "sw" | "r220" | "led" | "cable";
export type FallaMedir = "interruptor" | "cable";
/** `cadena`: rótulos desde el +. `falla` no viaja. */
export interface EjMedir { tipo: "medir"; nivel: number; v: number; cadena: PiezaCadena[]; falla: FallaMedir }
export type EjMedirVisto = Omit<EjMedir, "falla">;
export type ModoEjercicio = "tension" | "continuidad";
export type LecturaMedir = { voltios: number | null } | { pasa: boolean };

const PIEZA_FALLA: Record<FallaMedir, PiezaCadena> = { interruptor: "sw", cable: "cable" };

function nodo(cadena: PiezaCadena[], p: string): number | null {
  const n = cadena.length;
  if (/^\d{1,2}$/.test(p)) return Number(p) < n ? Number(p) : null;
  const m = /^(pila|sw|r220|led|cable)\.([ab])$/.exec(p);
  const k = m ? cadena.indexOf(m[1] as PiezaCadena) : -1;
  if (!m || k < 0) return null;
  return k === 0 ? (m[2] === "a" ? 0 : n - 1) : m[2] === "a" ? k - 1 : k;
}

/** Lee el multímetro entre dos nodos; null si el punto no existe. */
export function medirCadena(e: EjMedir, punto: string, modo: ModoEjercicio): LecturaMedir | null {
  const par = punto.split("~");
  if (par.length !== 2) return null;
  const a = nodo(e.cadena, par[0]!), b = nodo(e.cadena, par[1]!);
  const f = e.cadena.indexOf(PIEZA_FALLA[e.falla]);
  if (a === null || b === null || f < 1) return null;
  if (modo === "tension") {
    // sin corriente (el lazo está abierto en f) nada cae en R ni LED: antes de la falla todo está a la tensión de la pila, después a 0
    const pot = (k: number) => (k < f ? e.v : 0);
    return { voltios: pot(a) - pot(b) + 0 };
  }
  // continuidad (sin pila): el zumbador solo suena con muy poca R, así que R y LED tampoco «pasan»
  const [i, j] = a < b ? [a, b] : [b, a];
  return { pasa: e.cadena.slice(i + 1, j + 1).every((p, d) => p !== "r220" && p !== "led" && i + 1 + d !== f) };
}

export function leerMedir(p: string): FallaMedir | null {
  const q = sinSeq(p);
  return q === "x:sw" ? "interruptor" : q === "x:cable" ? "cable" : null;
}
export function evaluarMedir(e: EjMedir, jugada: string): Veredicto | null {
  const f = leerMedir(jugada);
  return f === null ? null : f === e.falla ? "correcto" : "mal";
}
export function candidatosMedir(e: EjMedirVisto): string[] {
  return (["x:sw", "x:cable"] as const).filter((j) => e.cadena.includes(PIEZA_FALLA[leerMedir(j)!]));
}

export function sortearMedir(rnd: Rnd, nivel: number): EjMedir {
  const n = Math.max(0, Math.min(2, Math.trunc(nivel)));
  const v = [4.5, V_USB, 6][Math.floor(rnd() * 3)]!; // con 220 Ω el LED queda en zona justa
  let medio: PiezaCadena[] = n === 0 ? ["sw", "r220", "led"] : ["sw", "r220", "led", "cable"];
  if (n === 2) medio = medio.map((p) => [rnd(), p] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
  const falla: FallaMedir = n === 0 || rnd() < 0.5 ? "interruptor" : "cable";
  return { tipo: "medir", nivel: n, v, cadena: ["pila", ...medio], falla };
}
