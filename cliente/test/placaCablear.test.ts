import { describe, expect, it } from "vitest";
import { conFijos } from "../../spike/src/engine/placa3";
import { coordHoyo, focoEnSerie, porQueNoCable, VACIO, type Montaje3 } from "../src/placaNave";

const en = (m: Montaje3, h: string, z = 2) => { const { x, y } = coordHoyo(h); return porQueNoCable(m, x, y, z); };

describe("placa: cablear como novato (prueba 15-dic)", () => {
  it("dos focos que comparten una sola fila quedan en serie: se detecta; en las mismas dos filas, no", () => {
    const serie: Montaje3 = { piezas: [{ id: "F:foco:1", f: 0, c: 6, g: false }, { id: "F:foco:2", f: 1, c: 8, g: false }], cables: [] };
    expect(focoEnSerie(serie, "F:foco:2")).toBe("F:foco:1");
    const par: Montaje3 = { ...serie, piezas: [serie.piezas[0]!, { id: "F:foco:2", f: 0, c: 8, g: false }] };
    expect(focoEnSerie(par, "F:foco:2")).toBeNull();
  });
  it("soltar el cable en la entrada de EMERGENCIA o en su barra + dice qué hacer, no «no queda un agujero libre»", () => {
    const m = conFijos(VACIO, 2);
    expect(en(m, "3,2")).toMatch(/entrada.*fila roja/);
    expect(en(m, "+8")).toMatch(/barra \+ no se usa.*fila roja/);
  });
  it("una fila llena dice que está llena y qué hacer", () => {
    const m: Montaje3 = { piezas: [0, 1, 2, 3, 4].map((c) => ({ id: `R:100:${c}`, f: 5, c, g: false })), cables: [] };
    expect(en(m, "5,2")).toMatch(/llena.*otra fila unida a ella o en una barra/);
  });
});
