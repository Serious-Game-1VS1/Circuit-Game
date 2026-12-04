/**
 * Resistencia «pintable» (nivel 3, placa experta): el alumno pinta las 3 bandas con la tabla de colores y el valor que resulta es el del circuito.
 * Biblioteca pura (árbitro y cliente). En la jugada viaja como una pieza más, «R:<ohmios>:9» (el 9 la distingue de las del catálogo, que son 1 y 2);
 * en la gaveta es el comodín `PINTABLE`. El árbitro acepta cualquier valor que se pueda pintar con 4 bandas (2 cifras × 1, 10, 100 o 1 k) y solo una.
 * La 4.ª banda va fija en plateado (±10 %, serie E12). Ver INVESTIGACION-REALISMO-Y-ONBOARDING.md.
 */

/** Comodín de la gaveta: «una resistencia sin pintar». Nunca viaja en una jugada. */
export const PINTABLE = "R:?:9";
/** Orden = cifra (negro 0 … blanco 9). */
export const COLORES_CIFRA = ["negro", "marrón", "rojo", "naranja", "amarillo", "verde", "azul", "violeta", "gris", "blanco"] as const;
/** Multiplicadores que se pintan: negro ×1, marrón ×10, rojo ×100, naranja ×1 k (el rango de la serie del juego, 10 Ω a 99 kΩ). */
export const COLORES_MULT = COLORES_CIFRA.slice(0, 4);
export const TOLERANCIA_PINTADA = 10;

const colorEn = (n: string) => COLORES_CIFRA.indexOf(n as (typeof COLORES_CIFRA)[number]);
/** Color permitido en la banda `pos` (0 = 1.ª cifra sin el negro, 1 = 2.ª cifra, 2 = multiplicador). */
export const colorSirve = (pos: number, n: string) => { const i = colorEn(n); return i >= 0 && (pos === 0 ? i >= 1 : pos === 1 ? true : i < COLORES_MULT.length); };

/** Ohmios de «cifra, cifra, multiplicador»; null si algún color no sirve en su banda. */
export function ohmiosPintados(b: readonly string[]): number | null {
  const [a, c, m] = b;
  return b.length < 3 || !colorSirve(0, a!) || !colorSirve(1, c!) || !colorSirve(2, m!) ? null : (colorEn(a!) * 10 + colorEn(c!)) * 10 ** colorEn(m!);
}
/** Los 3 colores que pintan `ohms`; null si no se puede pintar (no entero, otra magnitud o más de 2 cifras significativas). */
export function coloresPintados(ohms: number): [string, string, string] | null {
  for (let m = 0; m < COLORES_MULT.length; m++) {
    const dos = ohms / 10 ** m;
    if (Number.isInteger(dos) && dos >= 10 && dos <= 99) return [COLORES_CIFRA[Math.floor(dos / 10)]!, COLORES_CIFRA[dos % 10]!, COLORES_MULT[m]!];
  }
  return null;
}
export const valorPintable = (ohms: number) => coloresPintados(ohms) !== null;

/** «R:470:9»: pieza pintada con un valor que se puede pintar (forma canónica, sin ceros a la izquierda). */
export const esPintada = (id: string) => { const m = /^R:([1-9]\d{1,4}):9$/.exec(id); return !!m && valorPintable(Number(m[1])); };
export const idPintada = (ohms: number) => `R:${ohms}:9`;
export const ohmiosDePintada = (id: string) => Number(id.split(":")[1]);

/** Serie E12 (tolerancia 10 %) en el rango pintable, de 10 Ω a 100 kΩ. */
const BASE_E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];
export const E12: readonly number[] = [...[1, 10, 100, 1000].flatMap((m) => BASE_E12.map((b) => b * m)), 100000];
/** Valor E12 más próximo, en escala logarítmica (así se espacia la serie). */
export const e12Cercano = (r: number): number => E12.reduce((a, c) => (Math.abs(Math.log(r / c)) < Math.abs(Math.log(r / a)) ? c : a));
export const esE12 = (r: number) => E12.includes(r);
