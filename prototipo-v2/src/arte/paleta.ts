// Paleta pixel-art del laboratorio: 28 colores, una letra por color (clave de sprite).
// Fondo oscuro neutro; los acentos (bandas, LED) son los únicos colores saturados.

export type Grupo = "contorno" | "metal" | "plastico" | "banda" | "led" | "placa" | "fondo" | "efecto";

export interface Color {
  clave: string;
  nombre: string;
  hex: string;
  grupo: Grupo;
}

export const COLORES: readonly Color[] = [
  { clave: "k", nombre: "contorno", hex: "#080b10", grupo: "contorno" },
  { clave: "m", nombre: "metal oscuro", hex: "#555b66", grupo: "metal" },
  { clave: "M", nombre: "metal medio", hex: "#929aa6", grupo: "metal" },
  { clave: "h", nombre: "metal brillo", hex: "#dfe4ea", grupo: "metal" },
  { clave: "b", nombre: "carbón base", hex: "#d3b27e", grupo: "plastico" },
  { clave: "B", nombre: "carbón luz", hex: "#ebd2a2", grupo: "plastico" },
  { clave: "d", nombre: "carbón sombra", hex: "#a07f52", grupo: "plastico" },
  // Código de colores de bandas (12). Negro azulado y claro frente al contorno «k»; gris cálido y oscuro frente al plateado frío y claro.
  { clave: "n", nombre: "negro", hex: "#2e3a55", grupo: "banda" },
  { clave: "q", nombre: "marrón", hex: "#7a4a26", grupo: "banda" },
  { clave: "r", nombre: "rojo", hex: "#d23b30", grupo: "banda" },
  { clave: "o", nombre: "naranja", hex: "#ec8a2b", grupo: "banda" },
  { clave: "y", nombre: "amarillo", hex: "#f0cd30", grupo: "banda" },
  { clave: "g", nombre: "verde", hex: "#3fae5a", grupo: "banda" },
  { clave: "u", nombre: "azul", hex: "#3274cc", grupo: "banda" },
  { clave: "v", nombre: "violeta", hex: "#8753bd", grupo: "banda" },
  { clave: "e", nombre: "gris", hex: "#7a746d", grupo: "banda" },
  { clave: "w", nombre: "blanco", hex: "#f4f2ea", grupo: "banda" },
  { clave: "D", nombre: "dorado", hex: "#c9a22e", grupo: "banda" },
  { clave: "S", nombre: "plateado", hex: "#cfd5de", grupo: "banda" },
  // LED apagado (el encendido reutiliza rojo, verde, amarillo, azul y blanco de las bandas)
  { clave: "R", nombre: "LED rojo apagado", hex: "#5f1f1c", grupo: "led" },
  { clave: "G", nombre: "LED verde apagado", hex: "#1f4b2c", grupo: "led" },
  { clave: "Y", nombre: "LED amarillo apagado", hex: "#5e5018", grupo: "led" },
  { clave: "U", nombre: "LED azul apagado", hex: "#1d3b68", grupo: "led" },
  // Placa, fondo y cristal
  { clave: "f", nombre: "placa crema", hex: "#e5e0cf", grupo: "placa" },
  { clave: "F", nombre: "placa sombra", hex: "#bfb9a4", grupo: "placa" },
  { clave: "x", nombre: "fondo de laboratorio", hex: "#10151b", grupo: "fondo" },
  { clave: "p", nombre: "panel", hex: "#1d252f", grupo: "fondo" },
];

export const PALETA: Readonly<Record<string, string>> = Object.fromEntries(COLORES.map((c) => [c.clave, c.hex]));

export const NOMBRES_BANDA = [
  "negro", "marron", "rojo", "naranja", "amarillo", "verde", "azul", "violeta", "gris", "blanco", "dorado", "plateado",
] as const;
export type NombreBanda = (typeof NOMBRES_BANDA)[number];

export const BANDA: Readonly<Record<NombreBanda, string>> = {
  negro: "n", marron: "q", rojo: "r", naranja: "o", amarillo: "y", verde: "g",
  azul: "u", violeta: "v", gris: "e", blanco: "w", dorado: "D", plateado: "S",
};

export const NOMBRES_LED = ["rojo", "verde", "amarillo", "azul", "blanco"] as const;
export type NombreLed = (typeof NOMBRES_LED)[number];

/** encendido = color vivo; apagado = tono oscuro del mismo matiz; borde = sombra del domo. */
export const LED_COLOR: Readonly<Record<NombreLed, { encendido: string; apagado: string; bordeOn: string; bordeOff: string; brilloOff: string }>> = {
  rojo: { encendido: "r", apagado: "R", bordeOn: "R", bordeOff: "n", brilloOff: "M" },
  verde: { encendido: "g", apagado: "G", bordeOn: "G", bordeOff: "n", brilloOff: "M" },
  amarillo: { encendido: "y", apagado: "Y", bordeOn: "Y", bordeOff: "n", brilloOff: "M" },
  azul: { encendido: "u", apagado: "U", bordeOn: "U", bordeOff: "n", brilloOff: "M" },
  blanco: { encendido: "w", apagado: "e", bordeOn: "S", bordeOff: "m", brilloOff: "S" },
};
