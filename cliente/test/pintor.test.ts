import { describe, expect, it } from "vitest";
import { completa, elegirFranja, nuevoPintor, ohmPintado, pintaColor } from "../src/retos/pintor";
import { encaja, radioTactil, rutaCable, ZONA_PX } from "../src/retos/usb";

describe("pintor de resistencias (lógica pura)", () => {
  it("pinta de franja en franja y devuelve los ohmios", () => {
    const e = nuevoPintor();
    expect(ohmPintado(e)).toBeNull();
    pintaColor(e, 1); pintaColor(e, 5); expect(completa(e)).toBe(false);
    pintaColor(e, 1); // marrón·verde·marrón = 150 Ω
    expect(ohmPintado(e)).toBe(150);
  });
  it("tocar una franja la elige y repintarla cambia el valor", () => {
    const e = nuevoPintor();
    [2, 2, 1].forEach((n) => pintaColor(e, n)); // 220
    elegirFranja(e, 2); pintaColor(e, 2); // 2200
    expect(ohmPintado(e)).toBe(2200);
    elegirFranja(e, 9); pintaColor(e, 10);
    expect(e.sel).toBe(0); // 9 y 10 se ignoran
  });
});
describe("USB (geometría)", () => {
  it("el enchufe encaja solo cerca del puerto", () => {
    expect(encaja({ x: 100, y: 100 }, { x: 120, y: 110 })).toBe(true);
    expect(encaja({ x: 100, y: 100 }, { x: 180, y: 110 })).toBe(false);
  });
  it("zona táctil de 44 px en pantalla y cable que sale de la PC", () => {
    expect(radioTactil(0.5) * 2 * 0.5).toBeGreaterThanOrEqual(ZONA_PX);
    expect(rutaCable({ x: 10, y: 20 }, 100, 200)).toMatch(/^M10,20 C70,30 100,108 100,178$/);
  });
});
