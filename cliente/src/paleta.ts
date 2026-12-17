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

/** Rampas por material (boceto «Ligera» L5, 17-dic): 5 tonos con cambio de matiz. En CSS: `--placa-luz`, `--led-sombra`… (retos.css). */
export const RAMPAS = {
  placa: { sombra: "#5c4f3e", penumbra: "#a89f88", medio: "#c9c2b0", luz: "#e9e4d6", brillo: "#fffaf0" },
  casco: { sombra: "#0b0e1c", penumbra: "#1b2140", medio: "#2f3970", luz: "#4a5580", brillo: "#9aa6c8" },
  led: { sombra: "#3a0a20", penumbra: "#8a1f2a", medio: "#d8342b", luz: "#ff7a5b", brillo: "#ffe0b8" },
  ui: { sombra: "#4a2a10", penumbra: "#a86a00", medio: "#ffb000", luz: "#ffd23f", brillo: "#fff3b0" },
  pantalla: { sombra: "#0a1a3a", penumbra: "#1a4a8a", medio: "#2f8ad9", luz: "#6cd0ff", brillo: "#e0fbff" },
} as const;

/** Tipografía pixel del DOM y de los textos sueltos de Phaser (index.html la carga con @font-face). */
export const FUENTE_PIXEL = '"Pixelify Sans", "Courier New", monospace';
