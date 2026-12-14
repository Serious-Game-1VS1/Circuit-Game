/**
 * Lo común a las mecánicas de la partida (protocolo 5): física mínima del LED, zonas de luz y forma de la jugada.
 * Una jugada es un texto corto con «#n» al final (solo distingue envíos repetidos); todo parseo devuelve null si no encaja.
 */
import type { Label } from "../circuit.js";

export type Veredicto = Label | "corto" | "mal";
export type Rnd = () => number;
export type ColorLed = "rojo" | "amarillo" | "verde" | "azul" | "blanco";

/** LED: se queda con unos 2 V. */
export const mA = (v: number, r: number) => (Math.max(0, v - 2) / r) * 1000;
export const zonaLuz = (i: number) => (i < 10 ? "poca" : i <= 20 ? "justa" : i <= 30 ? "mucha" : "quema");
export const ETIQUETA_LUZ: Record<ReturnType<typeof zonaLuz>, Label> = { poca: "poco", justa: "correcto", mucha: "demasiado", quema: "se quema" };
/** Quita el «#n» final de la jugada. */
export const sinSeq = (jugada: string) => jugada.replace(/#\d{1,6}$/, "");
