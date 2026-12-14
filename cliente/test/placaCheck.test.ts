import { describe, expect, it } from "vitest";
import { adelantarCheck } from "../src/retos/dibujo";

describe("CHECK correcto de la placa con poco tiempo", () => {
  const r = { cuadros: Array(40) }; // ~40 cuadros: hasta 14 s + 1,3 s de cierre
  it("se manda ya si el nivel acaba antes que la animación (más 3 s de red)", () => {
    expect(adelantarCheck(5_000, [r])).toBe(true);
    expect(adelantarCheck(40 * 350 + 1300 + 2_999, [r])).toBe(true);
    expect(adelantarCheck(5_000, [{ cuadros: [] }, r, null])).toBe(true);
  });
  it("con tiempo de sobra o sin cuenta atrás, como siempre: al acabar la animación", () => {
    expect(adelantarCheck(60_000, [r])).toBe(false);
    expect(adelantarCheck(Infinity, [r, r])).toBe(false);
  });
});
