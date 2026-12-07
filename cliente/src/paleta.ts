/**
 * Paleta base de la interfaz (20-nov, crítica del diseñador: «colores base», «nada B/N», «menos saturación»).
 * 7 colores con nombre + 2 de apoyo. Sin #fff ni #000 puros en UI ni fuentes: el blanco es `marfil` y el negro `noche`.
 * Leyenda: coral = falla · salvia = bien · ámbar = precaución / pista · cian = tú / información · niebla = texto secundario.
 * El pixel art del kit (sprites, pixeles.ts) conserva sus propios colores.
 */
const BASE = {
  noche: 0x151a2c, // fondos y texto oscuro (azul noche)
  marfil: 0xf2ebdd, // blanco cálido: texto principal
  ambar: 0xe6b04b, // precaución, pistas, acento
  cian: 0x7cc4d8, // tú, información
  coral: 0xe0705f, // falla, peligro (el único rojo)
  salvia: 0x79c28d, // correcto, reparado
  niebla: 0x9aa9bf, // texto y marcos secundarios
  // Apoyo
  pizarra: 0x2b3350, // paneles y contornos finos
  rival: 0xdb7fba, // el rival (siempre magenta suave)
  azul: 0x5c7fd0, // cable negativo
  ambarClaro: 0xf0d08a, // brillo del ámbar
};
/** Cada color como `number` (no como literal): se puede pasar donde se espera «un color». */
export const PALETA: Record<keyof typeof BASE, number> = BASE;

/** Misma paleta como cadenas CSS (Text de Phaser, DOM). */
export const CSS = Object.fromEntries(Object.entries(BASE).map(([k, v]) => [k, `#${v.toString(16).padStart(6, "0")}`])) as Record<keyof typeof BASE, string>;
