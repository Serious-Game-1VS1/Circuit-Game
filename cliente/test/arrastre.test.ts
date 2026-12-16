import { describe, expect, it } from "vitest";
import { alzado, dentro, esArrastre, generosa, UMBRAL } from "../src/arrastre";

describe("arrastrar y soltar (lógica pura)", () => {
  it("un toque corto no es arrastre; moverse UMBRAL px sí", () => {
    expect(esArrastre(100, 100, 100 + UMBRAL - 1, 100)).toBe(false);
    expect(esArrastre(100, 100, 100 + UMBRAL, 100)).toBe(true);
    expect(esArrastre(0, 0, 9, 9)).toBe(true); // diagonal: √162 ≈ 12,7 px
  });

  it("soltar dentro o fuera de la ranura (rectángulo centrado)", () => {
    const r = { x: 180, y: 34, w: 140, h: 96 };
    expect(dentro(r, 180, 34)).toBe(true);
    expect(dentro(r, 250, 82)).toBe(true); // borde
    expect(dentro(r, 251, 34)).toBe(false);
    expect(dentro(r, 180, 168)).toBe(false); // de vuelta en la gaveta (GY 168, bajo el circuito)
    expect(dentro(generosa(r), 180, 138)).toBe(false); // el área generosa acaba antes del borde superior de la gaveta
  });

  it("el área de acierto es generosa: 1,5x la ranura y al menos 70 px, con el mismo centro", () => {
    const g = generosa({ x: 180, y: 34, w: 140, h: 96 });
    expect(g).toEqual({ x: 180, y: 34, w: 210, h: 144 });
    expect(generosa({ x: 0, y: 0, w: 20, h: 20 })).toMatchObject({ w: 70, h: 70 });
    expect(dentro(generosa({ x: 180, y: 34, w: 108, h: 44 }), 180 + 80, 34 + 33)).toBe(true); // borde del hueco: acierta
  });

  it("el umbral deja pasar el deslizamiento normal de un dedo (8 px en pantalla = 10 de lienzo) sin volverse arrastre", () => {
    expect(esArrastre(0, 0, 10, 0)).toBe(false);
    expect(UMBRAL).toBeLessThanOrEqual(14);
  });

  it("táctil: la vista previa sube sobre el dedo poco a poco, hasta el tope", () => {
    expect(alzado(0, 48)).toBe(0);
    expect(alzado(12, 48)).toBe(12);
    expect(alzado(300, 48)).toBe(48);
    expect(alzado(300, 0)).toBe(0); // ratón: sin alza
  });
});
