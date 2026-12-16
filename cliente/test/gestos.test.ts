import { describe, expect, it } from "vitest";
import { alSoltarPieza, aTiro, esToque, QUITA_PX, TOQUE_PX } from "../src/retos/gestos";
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
  it("tocar el enchufe puesto con 12 px de deriva lo saca; sin enchufar, 16 px ya es arrastre", () => {
    expect(12 > umbralArrastre(true)).toBe(false);
    expect(reenchufa(true, true, 12 > umbralArrastre(true))).toBe(false);
    expect(umbralArrastre(false)).toBe(TOQUE_PX);
  });
});
