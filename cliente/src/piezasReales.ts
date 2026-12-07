/**
 * Componentes con aspecto de banco real (pedido del docente, 3-dic), en pixel art dibujado por código sobre un Graphics:
 * LED de 5 mm (pata larga, lado plano, electrodo interior), resistencia de 4 bandas, pila de 9 V con sus bornes, y símbolos de esquema.
 */
import type * as Phaser from "phaser";
import { colorDe } from "./colores";
import { PALETA } from "./paleta";
import type { ColorLed } from "../../spike/src/engine/circuit";

type G = Phaser.GameObjects.Graphics;
export const TINTE: Record<ColorLed, number> = { rojo: 0xe0433c, amarillo: 0xf2c230, verde: 0x3fbf6a, azul: 0x3f7fe0, blanco: 0xdfe6f0 };
const METAL = 0xb9c2d0, METAL_OSC = 0x6f7a8c, BORDE = 0x140f1f;
const caja = (g: G, x: number, y: number, w: number, h: number, color: number, alfa = 1) => g.fillStyle(color, alfa).fillRect(Math.round(x), Math.round(y), w, h);

export interface OpcionesLed { brillo?: number; quemado?: boolean; /** Ánodo a la derecha (lado plano a la izquierda). */ anodoDerecha?: boolean; /** Patas recortadas iguales. */ cortadas?: boolean; k?: number }
/** LED de 5 mm centrado en x; `y` = base del encapsulado (de ahí salen las patas). Devuelve las x de ánodo y cátodo. */
export function ledReal(g: G, x: number, y: number, color: ColorLed, o: OpcionesLed = {}): { anodo: number; catodo: number } {
  const k = o.k ?? 4, s = o.anodoDerecha ? 1 : -1, c = o.quemado ? 0x3a3138 : TINTE[color], brillo = o.quemado ? 0 : Math.min(1, o.brillo ?? 0);
  const anodo = x + s * 4 * k, catodo = x - s * 4 * k;
  if (brillo > 0) for (const [r, a] of [[19, 0.1], [14, 0.16], [10, 0.24]] as const) g.fillStyle(TINTE[color], a * brillo).fillCircle(x, y - 9 * k, r * k);
  const largoA = o.cortadas ? 9 : 22, largoC = o.cortadas ? 9 : 16;
  for (const [px, l] of [[anodo, largoA], [catodo, largoC]] as const) { caja(g, px - k / 2 - 1, y, k + 2, l * k, BORDE); caja(g, px - k / 2, y, k, l * k - 1, METAL); caja(g, px - k / 2, y, k / 2, l * k - 1, 0xe4e9f2); }
  // Cúpula escalonada: filas de arriba (angostas) a la base.
  [4, 6, 7, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8, 8].forEach((m, i) => { const fy = y - (16 - i) * k; caja(g, x - m * k - 1, fy, 2 * m * k + 2, k, BORDE); caja(g, x - m * k, fy, 2 * m * k, k, c, 0.78 + 0.22 * brillo); });
  // Reborde de la base: redondo por el ánodo, PLANO (cortado) por el cátodo.
  const izq = s > 0 ? -9 : -10, der = s > 0 ? 10 : 9; // el lado del ánodo sobresale 1 px más
  caja(g, x + izq * k - 1, y - 2 * k - 1, (der - izq) * k + 2, 2 * k + 2, BORDE); caja(g, x + izq * k, y - 2 * k, (der - izq) * k, 2 * k, c);
  const plano = x - s * 9 * k; caja(g, plano - 2, y - 2 * k - 1, 4, 2 * k + 2, 0xffffff, 0.9);
  // Por dentro: electrodo grande = cátodo, pequeño = ánodo.
  caja(g, catodo - 3 * k, y - 9 * k, 5 * k, 2 * k, METAL_OSC); caja(g, catodo - k / 2, y - 9 * k, k, 7 * k, METAL_OSC);
  caja(g, anodo - k, y - 8 * k, 2 * k, k, METAL_OSC); caja(g, anodo - k / 2, y - 8 * k, k, 6 * k, METAL_OSC);
  if (brillo > 0) caja(g, x - 2 * k, y - 11 * k, 4 * k, 3 * k, 0xffffff, 0.8 * brillo);
  if (!o.quemado) caja(g, x - 6 * k, y - 13 * k, k, 6 * k, 0xffffff, 0.55); // reflejo del plástico
  return { anodo, catodo };
}

/** Resistencia axial: cuerpo beige con extremos abultados, 4 bandas (4.ª plata) y patas. Centrada en (x, y); mide 40k × 12k. */
export function resistenciaReal(g: G, x: number, y: number, nombres: readonly string[], k = 3) {
  caja(g, x - 20 * k, y - k / 2 - 1, 40 * k, k + 2, BORDE); caja(g, x - 20 * k, y - k / 2, 40 * k, k, METAL);
  const tramo = (dx: number, w: number, h: number) => { caja(g, x + dx * k - 1, y - h * k - 1, w * k + 2, 2 * h * k + 2, BORDE); caja(g, x + dx * k, y - h * k, w * k, 2 * h * k, 0xd9b98a); caja(g, x + dx * k, y - h * k, w * k, k, 0xf0dcb8); caja(g, x + dx * k, y + (h - 1) * k, w * k, k, 0xa88a60); };
  tramo(-12, 6, 6); tramo(-6, 12, 5); tramo(6, 6, 6);
  nombres.forEach((n, i) => { const dx = [-10, -5, 0, 8][i]!, h = i === 0 || i === 3 ? 6 : 5; caja(g, x + dx * k, y - h * k, 2 * k, 2 * h * k, colorDe(n).hex); });
}

/** Pila de 9 V de frente, con los dos bornes de broche: + pequeño (macho) y − grande (hembra). Centrada en (x, y); 40×58 px a k = 1. */
export function pilaReal(g: G, x: number, y: number, k = 1) {
  const r = (dx: number, dy: number, w: number, h: number, c: number) => caja(g, x + dx * k, y + dy * k, w * k, h * k, c);
  r(-21, -23, 42, 54, BORDE); r(-20, -22, 40, 52, 0x2b3350); r(-20, -22, 40, 14, 0xd99a2b); r(-20, -22, 6, 52, 0x3d4870);
  r(-15, -31, 10, 9, BORDE); r(-14, -30, 8, 8, METAL); // + (broche pequeño)
  r(3, -32, 15, 10, BORDE); r(4, -31, 13, 9, METAL_OSC); r(7, -31, 7, 4, BORDE); // − (corona grande)
  r(-12, -18, 4, 10, PALETA.marfil); r(-15, -15, 10, 4, PALETA.marfil); r(6, -15, 10, 4, PALETA.marfil);
}

/** Símbolos de esquema, centrados en (x, y), de 60 px de ancho. */
export type Simbolo = "pila" | "resistencia" | "led" | "diodo" | "interruptor" | "pulsador";
export function simbolo(g: G, x: number, y: number, cual: Simbolo, color: number = PALETA.marfil) {
  g.lineStyle(3, color, 1);
  const l = (a: number, b: number, c: number, d: number) => g.lineBetween(x + a, y + b, x + c, y + d);
  if (cual === "pila") { l(-30, 0, -6, 0); l(-6, -18, -6, 18); g.lineStyle(6, color, 1); l(6, -9, 6, 9); g.lineStyle(3, color, 1); l(6, 0, 30, 0); l(-20, -14, -12, -14); l(-16, -18, -16, -10); }
  else if (cual === "resistencia") { l(-30, 0, -20, 0); g.strokeRect(x - 20, y - 9, 40, 18); l(20, 0, 30, 0); }
  else if (cual === "interruptor" || cual === "pulsador") {
    l(-30, 0, -14, 0); l(14, 0, 30, 0); g.fillStyle(color).fillCircle(x - 14, y, 4).fillCircle(x + 14, y, 4);
    if (cual === "interruptor") l(-14, 0, 12, -15); else { l(-16, -10, 16, -10); l(0, -10, 0, -22); l(-7, -22, 7, -22); }
  }
  else { l(-30, 0, -10, 0); g.strokeTriangle(x - 10, y - 12, x - 10, y + 12, x + 10, y); l(10, -12, 10, 12); l(10, 0, 30, 0); if (cual === "led") for (const d of [-4, 8]) { l(d, -16, d + 9, -26); l(d + 9, -26, d + 3, -25); l(d + 9, -26, d + 8, -20); } }
}

/** Esquema en circuito cerrado para las tarjetas «Lo que aprendiste»: pila abajo (+ a la izquierda) y piezas arriba, así el diodo y el LED quedan a favor de la corriente. Alturas relativas al centro. */
export function esquemaCerrado(d: string) {
  const par = d === "paralelo", filas = par ? [-34, 6] : [-20], base = par ? 42 : 34, centros = par ? [130, 230] : [90, 180, 270];
  const fila: Simbolo[] = par ? ["resistencia", "led"] : d === "serie" ? ["resistencia", "led", "led"] : d === "diodo" ? ["resistencia", "diodo", "led"] : ["interruptor", "resistencia", "led"];
  const hilos: [number, number, number, number][] = [[40, base, 150, base], [210, base, 320, base]], piezas: [Simbolo, number, number][] = [["pila", 180, base]];
  filas.forEach((f, i) => {
    const abajo = filas[i + 1] ?? base;
    hilos.push([40, f, 40, abajo], [320, f, 320, abajo]);
    let desde = 40;
    fila.forEach((s, k) => { const c = centros[k]!; hilos.push([desde, f, c - 30, f]); piezas.push([s, c, f]); desde = c + 30; });
    hilos.push([desde, f, 320, f]);
  });
  const nudos = filas.slice(1).flatMap((f): [number, number][] => [[40, f], [320, f]]);
  return { hilos, piezas, nudos };
}
