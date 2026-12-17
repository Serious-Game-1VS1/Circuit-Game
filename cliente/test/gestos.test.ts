import { describe, expect, it } from "vitest";
import { alSoltarPieza, aTiro, esBajo, esToque, masCerca, QUITA_PX, TOQUE_PX, zonaToque } from "../src/retos/gestos";
import { reenchufa, umbralArrastre } from "../src/retos/usb";

describe("gestos táctiles de Reparación", () => {
  it("un toque con la deriva normal de un dedo (hasta 15 px) sigue siendo un toque", () => {
    for (const d of [0, 6, 8, 12, 15]) expect(esToque(d, 0)).toBe(true);
    expect(esToque(TOQUE_PX, 0)).toBe(false);
    expect(esToque(12, 12)).toBe(false);
  });
  it("pieza puesta: toque = actuar, arrastre largo = quitar, arrastre corto = ni gira ni se quita", () => {
    expect(alSoltarPieza(false, 5, 5)).toBe("toca");
    expect(alSoltarPieza(true, 30, 0)).toBe("nada");
    expect(alSoltarPieza(true, QUITA_PX + 1, 0)).toBe("quita");
  });
  it("el hueco acepta la pieza con margen", () => {
    expect(aTiro({ x: 95, y: 80 }, [100, 100, 100, 44])).toBe(true);
    expect(aTiro({ x: 50, y: 80 }, [100, 100, 100, 44])).toBe(false);
  });
  it("pantalla baja: se pliega con menos de 620 px útiles (375×553 con zona segura 47/34 = 472); a 375×667 no", () => {
    expect([472, 500, 568, 619].every(esBajo)).toBe(true);
    expect([620, 667, 800].some(esBajo)).toBe(false);
  });
  it("la zona de toque crece hasta 48 px reales sin moverse de su centro; con escala de sobra no cambia", () => {
    expect(zonaToque([120, 202, 100, 44], 0.8)).toEqual([120, 194, 100, 60]); // 60 unidades × 0,8 = 48 px
    expect(zonaToque([72, 180, 48, 88], 0.8)).toEqual([66, 180, 60, 88]);
    expect(zonaToque([120, 202, 100, 44], 1.2)).toEqual([120, 202, 100, 44]);
    expect(zonaToque([120, 202, 100, 44], 1.045, 64, 64)).toEqual([120, 192, 100, 64]); // Novato a 375×667: su mínimo de 64 unidades, como antes
  });
  it("si dos zonas se pisan gana la del centro más cercano al dedo; fuera de todas, ninguna", () => {
    const z = [[150, 170, 100, 60], [162, 222, 100, 60]] as const; // las dos resistencias del nivel 3, ampliadas: comparten de y 222 a 230
    expect(masCerca({ x: 200, y: 224 }, z)).toBe(0);
    expect(masCerca({ x: 200, y: 229 }, z)).toBe(1);
    expect(masCerca({ x: 10, y: 10 }, z)).toBe(-1);
  });
  it("tocar el enchufe puesto con 12 px de deriva lo saca; sin enchufar, 16 px ya es arrastre", () => {
    expect(12 > umbralArrastre(true)).toBe(false);
    expect(reenchufa(true, true, 12 > umbralArrastre(true))).toBe(false);
    expect(umbralArrastre(false)).toBe(TOQUE_PX);
  });
});
