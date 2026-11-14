import { describe, expect, it } from "vitest";
import { enRuta, flujo, RUTA_POS } from "../src/vivo";

describe("circuito vivo", () => {
  it("enRuta recorre la polilínea de punta a punta y da la vuelta", () => {
    expect(enRuta(RUTA_POS, 0)).toEqual([50, 50]);
    expect(enRuta(RUTA_POS, 0.999)[0]).toBeCloseTo(310, 0);
    expect(enRuta(RUTA_POS, 1.25)).toEqual(enRuta(RUTA_POS, 0.25));
  });
  it("la corriente crece con el brillo y se corta apagada o quemada", () => {
    expect(flujo(1).v).toBeLessThan(flujo(2).v);
    expect(flujo(2).v).toBeLessThan(flujo(3).v);
    expect([flujo(0).n, flujo(4).n]).toEqual([0, 0]);
  });
});
