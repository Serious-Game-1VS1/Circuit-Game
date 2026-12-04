import { describe, expect, it } from "vitest";
import { RUTA, textoFalla, xNaveRuta, xPunto } from "../src/ruta";

describe("ruta de la nave en práctica", () => {
  it("avanza un punto por falla, sin salirse de la pantalla, y se repite cada 5", () => {
    const xs = [1, 2, 3, 4, 5].map(xNaveRuta);
    expect(xs).toEqual([...xs].sort((a, b) => a - b));
    expect(xs[0]).toBeGreaterThanOrEqual(0);
    expect(xs[4]! + RUTA.anchoNave).toBeLessThanOrEqual(360);
    expect(xNaveRuta(6)).toBe(xNaveRuta(1));
    expect(xPunto(0)).toBeLessThan(xPunto(4));
  });
  it("dice la falla y dónde está", () => {
    expect(textoFalla(2, 5, ["cabina"])).toEqual(["FALLA 2 DE 5", "El problema está en: cabina"]);
    expect(textoFalla(7, 0, ["radar", "turbina"])).toEqual(["FALLA 7", "El problema está en: radar y turbina"]);
    expect(textoFalla(5, 5, ["radar", "cabina", "turbina"])[1]).toBe("El problema está en 3 zonas");
  });
});
