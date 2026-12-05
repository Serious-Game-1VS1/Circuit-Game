import { describe, expect, it } from "vitest";
import { medirBanco, type Banco } from "../src/retos/empuje";

const base: Banco = { v: 9, puente: true, quemada: false, fusible: false, modo: "mA", roja: "A", negra: "B", r: 470 };

describe("empuje: banco", () => {
  it("amperímetro sobre la luz: la luz se queda sin corriente, pero la fuente la sigue entregando", () => {
    const m = medirBanco(base);
    expect(m.i).toBe(0);
    expect(m.salida).toBeCloseTo((9 / 470) * 1000);
  });
});
