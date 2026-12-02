// Dibuja sprites (matrices de texto) en <canvas> a escala entera y sin suavizado.
import { PALETA } from "./paleta";
import type { Sprite } from "./sprites";

export interface Capa {
  sprite: Sprite;
  x: number; // posición en píxeles de sprite (no de pantalla)
  y: number;
}

export const anchoSprite = (s: Sprite) => s[0]?.length ?? 0;

function pintar(ctx: CanvasRenderingContext2D, s: Sprite, x0: number, y0: number, escala: number) {
  s.forEach((fila, y) => {
    for (let x = 0; x < fila.length; x++) {
      const hex = PALETA[fila[x]!];
      if (!hex) continue; // "." = transparente
      ctx.fillStyle = hex;
      ctx.fillRect((x0 + x) * escala, (y0 + y) * escala, escala, escala);
    }
  });
}

/** Canvas nuevo con las capas compuestas en orden (la última queda encima). */
export function componer(capas: readonly Capa[], ancho: number, alto: number, escala: number): HTMLCanvasElement {
  if (!Number.isInteger(escala) || escala < 1) throw new Error("La escala debe ser un entero >= 1");
  const c = document.createElement("canvas");
  c.width = ancho * escala;
  c.height = alto * escala;
  c.style.imageRendering = "pixelated";
  const ctx = c.getContext("2d")!;
  for (const capa of capas) pintar(ctx, capa.sprite, capa.x, capa.y, escala);
  return c;
}

/** Atajo: un solo sprite a escala x4, x6, x8... */
export function dibujarSprite(sprite: Sprite, escala: number): HTMLCanvasElement {
  return componer([{ sprite, x: 0, y: 0 }], anchoSprite(sprite), sprite.length, escala);
}
