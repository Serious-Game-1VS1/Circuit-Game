/** Código de colores de resistencias de 4 bandas (cifra, cifra, multiplicador, tolerancia). Lógica pura, sin DOM. */

import { BANDA, PALETA as PALETA_ARTE } from "./arte/paleta";

export type ColorBanda =
  | "negro" | "marrón" | "rojo" | "naranja" | "amarillo" | "verde" | "azul" | "violeta" | "gris" | "blanco" | "dorado" | "plateado";

export interface InfoColor {
  nombre: ColorBanda;
  hex: string;
  /** Cifra que representa en las dos primeras bandas; null si no se usa como cifra. */
  digito: number | null;
  /** Exponente n del multiplicador ×10ⁿ; null si no se usa como multiplicador. */
  exp: number | null;
  /** Tolerancia en %, si se usa en la cuarta banda. */
  tol: number | null;
}

/** Mismo color que el sprite de la resistencia: sale de la paleta pixel-art. */
const hexBanda = (n: string) => PALETA_ARTE[BANDA[n.replace("ó", "o") as keyof typeof BANDA]]!;

export const TABLA_COLORES: readonly InfoColor[] = [
  { nombre: "negro", hex: hexBanda("negro"), digito: 0, exp: 0, tol: null },
  { nombre: "marrón", hex: hexBanda("marrón"), digito: 1, exp: 1, tol: 1 },
  { nombre: "rojo", hex: hexBanda("rojo"), digito: 2, exp: 2, tol: 2 },
  { nombre: "naranja", hex: hexBanda("naranja"), digito: 3, exp: 3, tol: null },
  { nombre: "amarillo", hex: hexBanda("amarillo"), digito: 4, exp: 4, tol: null },
  { nombre: "verde", hex: hexBanda("verde"), digito: 5, exp: 5, tol: null },
  { nombre: "azul", hex: hexBanda("azul"), digito: 6, exp: 6, tol: null },
  { nombre: "violeta", hex: hexBanda("violeta"), digito: 7, exp: 7, tol: null },
  { nombre: "gris", hex: hexBanda("gris"), digito: 8, exp: 8, tol: null },
  { nombre: "blanco", hex: hexBanda("blanco"), digito: 9, exp: 9, tol: null },
  { nombre: "dorado", hex: hexBanda("dorado"), digito: null, exp: -1, tol: 5 },
  { nombre: "plateado", hex: hexBanda("plateado"), digito: null, exp: -2, tol: 10 },
];

export const infoColor = (c: ColorBanda): InfoColor => TABLA_COLORES.find((x) => x.nombre === c)!;
export const HEX_COLOR: Record<string, string> = Object.fromEntries(TABLA_COLORES.map((c) => [c.nombre, c.hex]));

/** Colores ofrecidos para pintar cada banda: 1.ª cifra (1–9), 2.ª cifra (0–9) y multiplicador (×1 a ×10⁵, ×0,1, ×0,01). */
export const PALETA: readonly (readonly ColorBanda[])[] = [
  TABLA_COLORES.filter((c) => c.digito !== null && c.digito >= 1).map((c) => c.nombre),
  TABLA_COLORES.filter((c) => c.digito !== null).map((c) => c.nombre),
  TABLA_COLORES.filter((c) => c.exp !== null && c.exp <= 5).map((c) => c.nombre),
];

/** Ohmios que resultan de pintar cifra, cifra y multiplicador; null si el color no sirve en esa banda. */
export function valorDeBandas(c1: ColorBanda, c2: ColorBanda, m: ColorBanda): number | null {
  const d1 = infoColor(c1).digito, d2 = infoColor(c2).digito, e = infoColor(m).exp;
  if (d1 === null || d1 === 0 || d2 === null || e === null) return null;
  const dos = d1 * 10 + d2;
  return e >= 0 ? dos * 10 ** e : dos / 10 ** -e;
}

/** Lectura completa de 4 bandas: valor en ohmios y tolerancia (%). */
export function leerBandas(b: readonly ColorBanda[]): { ohmios: number; tolerancia: number } | null {
  const [c1, c2, m, t] = b;
  if (!c1 || !c2 || !m || !t) return null;
  const ohmios = valorDeBandas(c1, c2, m), tolerancia = infoColor(t).tol;
  return ohmios === null || tolerancia === null ? null : { ohmios, tolerancia };
}

const cap = (t: string) => t[0]!.toUpperCase() + t.slice(1);
/** Exponente en superíndice: 2 → ², −1 → ⁻¹. */
export const sup = (n: number) => (n < 0 ? "⁻" : "") + [...String(Math.abs(n))].map((d) => "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(d)]).join("");
/** Multiplicador escrito como en la tabla: ×10² (×100). */
export const textoMult = (n: number) => `×10${sup(n)} (×${n >= 0 ? 10 ** n : n === -1 ? "0,1" : "0,01"})`;

/** Una línea que explica qué significa un color en cada posición. */
export function explicaColor(c: ColorBanda): string {
  const i = infoColor(c);
  const partes = [
    i.digito !== null ? `como cifra vale ${i.digito}` : "no se usa como cifra",
    i.exp !== null ? `como multiplicador, ${textoMult(i.exp)}` : "",
    i.tol !== null ? `como tolerancia, ±${i.tol} %` : "no se usa como tolerancia",
  ].filter(Boolean);
  return `${cap(c)}: ${partes.join("; ")}.`;
}
