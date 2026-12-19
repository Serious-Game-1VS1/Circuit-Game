/**
 * Mecánica «reparacion» (boceto propuestas/BOCETO-REPARACION.html; sustituye a «reparar»): USB de 5 V, LED y las piezas de los huecos.
 * Nivel 0 ENCIENDE EL LED (R1), 1 QUE SE APAGUE DESPACIO (R1 y capacitor), 2 LED CON PULSADOR (R1, transistor Q y R2 de base).
 * Jugada `r:R1=<ohm>[;C=<+|->][;Q=<orden>;R2=<ohm>]`: C «+» = lado − hacia el riel − (bien), «-» = al revés; Q = orden de patas
 * de arriba abajo, permutación de C, B y E (p. ej. «CBE»). C solo en el nivel 1; Q y R2 solo en el 2 (pueden faltar: hueco vacío).
 * La física (`calcula()` del boceto) vive aquí y la pantalla (cliente/src/retos/reparacion.ts) la importa: el árbitro recalcula lo mismo.
 */
import type { Rnd, Veredicto } from "./comun.js";

export interface EjReparacion { tipo: "reparacion"; nivel: number }
export interface JugadaReparacion { r1: number; c?: "+" | "-"; q?: string; r2?: number }

/** Cifras de laboratorio: USB 5 V, LED rojo 2 V, BC547 (β 100; al revés ~1), 2200 µF; base 1k-22k (0,2-4,3 mA). */
export const REP = { V: 5, VLED: 2, VBE: 0.7, VCESAT: 0.2, BETA: 100, BETA_REVES: 1, C_UF: 2200, RB_MIN: 1000, RB_MAX: 22000, R1_MAX: 300, QUEMA: 0.05 } as const;
export type EstadoLedRep = "quemado" | "brillante" | "encendido" | "tenue" | "apagado";
/** Estado del LED por su corriente (A). 5-25 mA: bien; 25-50 mA: brilla de más y se calienta; > 50 mA: se quema. */
export const estLedRep = (i: number): EstadoLedRep => i > REP.QUEMA ? "quemado" : i > 0.025 ? "brillante" : i >= 0.005 ? "encendido" : i >= 0.0005 ? "tenue" : "apagado";
/** Nivel 1: de unos 120 Ω a 1 kΩ (con 1 kΩ, 3 mA, el apagado lento también se ve). */
export const okN2 = (i: number) => i >= 0.0029 && i <= 0.025;
/** Corriente de la base con su resistencia (A); > 50 mA quema la unión base-emisor. */
export const iBaseRep = (rb: number) => (REP.V - REP.VBE) / Math.max(rb, 1e-3);

/** Corrientes (A) con el USB enchufado y, en el nivel 2, el pulsador apretado. Huecos vacíos: `undefined`. */
export function corrientesReparacion(nivel: number, j: Partial<JugadaReparacion>): { iLed: number; ib: number } {
  if (j.r1 === undefined) return { iLed: 0, ib: 0 };
  if (nivel < 2) return { iLed: (REP.V - REP.VLED) / Math.max(j.r1, 1e-3), ib: 0 };
  if (j.r2 === undefined || (j.q !== "CBE" && j.q !== "EBC")) return { iLed: 0, ib: 0 }; // sin B en medio, la base no recibe nada
  const ib = iBaseRep(j.r2);
  return { iLed: Math.min((j.q === "CBE" ? REP.BETA : REP.BETA_REVES) * ib, (REP.V - REP.VLED - REP.VCESAT) / Math.max(j.r1, 1e-3)), ib };
}

const OHM = /^\d{1,7}$/, ORDEN = /^(?=.*C)(?=.*B)(?=.*E)[CBE]{3}$/;

export function leerReparacion(e: EjReparacion, p: string): JugadaReparacion | null {
  if (!p.startsWith("r:")) return null;
  const j: Partial<JugadaReparacion> = {};
  for (const par of p.slice(2).split(";")) {
    const [k, v, ...resto] = par.split("=");
    if (resto.length || v === undefined) return null;
    if (k === "R1" && j.r1 === undefined && OHM.test(v)) j.r1 = Number(v);
    else if (k === "C" && e.nivel === 1 && !j.c && (v === "+" || v === "-")) j.c = v;
    else if (k === "Q" && e.nivel === 2 && !j.q && ORDEN.test(v)) j.q = v;
    else if (k === "R2" && e.nivel === 2 && j.r2 === undefined && OHM.test(v)) j.r2 = Number(v);
    else return null;
  }
  return j.r1 === undefined ? null : (j as JugadaReparacion);
}

/** «se quema» si el LED o la base pasan de 50 mA; si no, «correcto» solo con lo que pide el nivel. */
export function evaluarReparacion(e: EjReparacion, jugada: string): Veredicto | null {
  const j = leerReparacion(e, jugada);
  if (!j) return null;
  const { iLed, ib } = corrientesReparacion(e.nivel, j);
  if (iLed > REP.QUEMA || ib > REP.QUEMA) return "se quema";
  // niveles 0 y 2: además, R1 ≤ 300 Ω (con más no llega a los ~15 mA del LED; 330 Ω es la cuenta sin restar sus 2 V). La pantalla usa este mismo tope.
  const luz = estLedRep(iLed) === "encendido" && j.r1 <= REP.R1_MAX;
  const bien = e.nivel === 0 ? luz
    : e.nivel === 1 ? j.c === "+" && okN2(iLed)
    : j.q === "CBE" && j.r2! >= REP.RB_MIN && j.r2! <= REP.RB_MAX && luz;
  return bien ? "correcto" : "mal";
}

const SOLUCION = ["r:R1=220", "r:R1=330;C=+", "r:R1=220;Q=CBE;R2=4700"];

export function candidatosReparacion(e: EjReparacion): string[] {
  return [SOLUCION[e.nivel]!, "r:R1=0", "r:R1=10000"];
}

export function sortearReparacion(_rnd: Rnd, nivel: number): EjReparacion {
  return { tipo: "reparacion", nivel: Math.max(0, Math.min(2, Math.trunc(nivel))) };
}
