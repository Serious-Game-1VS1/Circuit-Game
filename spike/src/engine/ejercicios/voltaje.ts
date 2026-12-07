/**
 * Pod 3 «voltaje»: fuente de 0 a `vmax` (12 V, paso 0,5) y una R para el LED. Jugada `v:<voltios>:p:<ohm>`.
 * «correcto»: 10 ≤ I(V) ≤ 20 mA y I(12 V) ≤ 30 mA. El sorteo garantiza solución.
 */
import { corrienteLed, seQuema } from "../fisica.js";
import { ETIQUETA_LUZ, sinSeq, zonaLuz, type ColorLed, type Rnd, type Veredicto } from "./comun.js";

export interface EjVoltaje { tipo: "voltaje"; nivel: number; vmax: number; led: ColorLed }
export interface JugadaVoltaje { v: number; ohm: number }

const FORMA = /^v:(\d{1,2}(?:\.5)?):p:(\d{1,6})$/;
export function leerVoltaje(p: string): JugadaVoltaje | null {
  const m = FORMA.exec(sinSeq(p));
  if (!m) return null;
  const v = Number(m[1]);
  return v <= 12 ? { v, ohm: Number(m[2]) } : null;
}

export function evaluarVoltaje(e: EjVoltaje, jugada: string): Veredicto | null {
  const j = leerVoltaje(jugada);
  if (!j || j.v > e.vmax) return null;
  if (j.ohm === 0) return "mal"; // sin R puesta
  const i = corrienteLed(j.v, j.ohm);
  if (seQuema(i)) return "se quema";
  const z = zonaLuz(i);
  // justa a este voltaje pero el LED no aguantaría subir la fuente al máximo
  if (z === "justa" && seQuema(corrienteLed(e.vmax, j.ohm))) return "mal";
  return ETIQUETA_LUZ[z];
}

const OHMS = [47, 100, 150, 220, 330, 390, 470, 560, 680, 820, 1000];
export function candidatosVoltaje(e: EjVoltaje): string[] {
  const out: string[] = [];
  for (let v = 0; v <= e.vmax; v += 0.5) for (const o of OHMS) out.push(`v:${v}:p:${o}`);
  return out;
}

const COLORES: ColorLed[] = ["rojo", "amarillo", "verde", "azul", "blanco"];
export function sortearVoltaje(rnd: Rnd, nivel: number): EjVoltaje {
  const n = Math.max(0, Math.min(2, Math.trunc(nivel)));
  const led = COLORES[Math.floor(rnd() * COLORES.length)]!;
  return { tipo: "voltaje", nivel: n, vmax: 12, led: n === 0 ? "rojo" : led }; // con R=470 Ω y 7,5 V siempre hay solución
}
