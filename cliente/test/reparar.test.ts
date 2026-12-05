/** «Repara la luz»: lo que se dibuja y lo que conduce tienen que coincidir. */
import { describe, expect, it } from "vitest";
import { circuito } from "../src/retos/reparar";

describe("reparar", () => {
  it("el interruptor en «?» no conduce abierto y, cerrado, quema la luz", () => {
    const s = { cable: true, r1: "s" as const, r2: null, cerrado: false, ohm: 220 };
    expect(circuito(s, 9)).toBe("apagada");
    expect(circuito({ ...s, cerrado: true }, 9)).toBe("quemada");
  });
});
