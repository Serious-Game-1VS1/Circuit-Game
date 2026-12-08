/**
 * Pod 1 «reparar»: módulo USB 5 V con interruptor, LED y R (nivel 2 suma capacitor y colores).
 * Jugada `p:<ohm|0>:<flags>[:c<µF>]`; flags `u` USB conectado, `s` interruptor cerrado, `i` LED invertido, `k` capacitor invertido.
 */
import { ETIQUETA_LUZ, mA, sinSeq, zonaLuz, type Rnd, type Veredicto } from "./comun.js";

/** nivel 0: trae `dado`; 1: hay que calcular R; 2: suma capacitor (`cap`) y colores. Nada es secreto. */
export interface EjReparar { tipo: "reparar"; nivel: number; v: number; dado?: number; cap?: boolean }
export interface JugadaReparar { ohm: number; u: boolean; s: boolean; i: boolean; k: boolean; uf?: number }

export const reparaBien = (e: { v: number; dado?: number }, ohm: number) => (e.dado ? ohm === e.dado : zonaLuz(mA(e.v, Math.max(ohm, 20))) === "justa");

const FORMA = /^p:(\d{1,6}):([usik]{0,4})(?::c(\d{1,5}))?$/;
export function leerReparar(p: string): JugadaReparar | null {
  const m = FORMA.exec(sinSeq(p));
  if (!m) return null;
  const f = m[2]!;
  return { ohm: Number(m[1]), u: f.includes("u"), s: f.includes("s"), i: f.includes("i"), k: f.includes("k"), ...(m[3] !== undefined && { uf: Number(m[3]) }) };
}

export function evaluarReparar(e: EjReparar, jugada: string): Veredicto | null {
  const j = leerReparar(jugada);
  if (!j) return null;
  // sin USB, sin cerrar, LED o capacitor al revés o sin R puesta: no pasa corriente útil
  if (!j.u || !j.s || j.i || j.k || j.ohm === 0) return "mal";
  const z = zonaLuz(mA(e.v, j.ohm));
  // con valor dado se pide pintar ESE valor: otro seguro no vale (los inseguros conservan su veredicto físico)
  return z === "justa" && !reparaBien(e, j.ohm) ? "mal" : ETIQUETA_LUZ[z];
}

const OHMS = [0, 47, 100, 150, 180, 220, 270, 330, 470, 1000];
export function candidatosReparar(e: EjReparar): string[] {
  const c = e.cap ? ":c100" : "";
  // R que deja unos 15 mA, por si la fuente no es de 5 V
  const buena = e.dado ?? (e.v > 2 ? Math.round(((e.v - 2) / 15) * 1000) : 220);
  const ohms = [...new Set([...OHMS, buena])];
  const malos = ["s", "u", "usi", ...(e.cap ? ["usk"] : [])];
  return [...ohms.map((o) => `p:${o}:us${c}`), ...malos.map((f) => `p:${buena}:${f}${c}`)];
}

export function sortearReparar(rnd: Rnd, nivel: number): EjReparar {
  const n = Math.max(0, Math.min(2, Math.trunc(nivel)));
  // evita 150 y 300 Ω: caen justo en el borde de la zona
  const dado = [180, 220, 270][Math.floor(rnd() * 3)]!;
  return { tipo: "reparar", nivel: n, v: 5, ...(n === 0 && { dado }), ...(n === 2 && { cap: true }) };
}
