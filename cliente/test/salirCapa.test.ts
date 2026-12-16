import { describe, expect, it } from "vitest";
import { salirCapa } from "../src/retos/salirCapa";

describe("capa SALIR", () => {
  it("SEGUIR JUGANDO va primero y vale igual en práctica y contra rival", () => {
    for (const [prac, linea] of [[true, false], [false, true], [false, false]] as const) {
      const c = salirCapa(prac, linea, false);
      expect(c.botones.indexOf("SEGUIR JUGANDO")).toBeLessThan(c.botones.indexOf(">SALIR<"));
      expect(c.botones).toContain('id="hudAbandonar"');
    }
    expect(salirCapa(true, false, false).titulo).toContain("PRÁCTICA");
    expect(salirCapa(false, true, false).cuerpo).toContain("rival gana");
  });
  it("avisa de que la paciencia no se detiene solo si hay reloj", () => {
    expect(salirCapa(false, true, true).cuerpo).toContain("paciencia");
    expect(salirCapa(false, true, false).cuerpo).not.toContain("paciencia");
  });
});
