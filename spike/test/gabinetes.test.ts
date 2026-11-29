import { describe, expect, it } from "vitest";
import { candidatosPlaca3, codificar, evaluarPlaca3, GABINETES, sortearProblema, validarProblema } from "../src/engine/placa3.js";
import { mulberry32 } from "../src/engine/generador.js";

describe("Placa libre: gabinetes", () => {
  it.each(GABINETES)("%s: la referencia pasa, las trampas no, y el bot encuentra un montaje que pasa", (g) => {
    for (let s = 1; s <= 20; s++) {
      const p = sortearProblema(mulberry32(s), g), z = { ...p, plantilla: g };
      expect(validarProblema(z), `${g} ${s}`).toBeNull();
      expect(p.trampas.length).toBeGreaterThanOrEqual(3);
      expect(candidatosPlaca3(g, p.opciones).some((m) => evaluarPlaca3(z, codificar(m)) === "correcto"), `${g} ${s}`).toBe(true);
    }
  });
});
