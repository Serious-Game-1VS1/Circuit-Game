import { describe, expect, it } from "vitest";
import { cablesPB, enProtoboard, PB, rutasPB } from "../src/protoboard";

describe("protoboard de la resistencia", () => {
  it.each([1, 2])("con %i LED, el recorrido sale de la batería, pasa por las patas de la resistencia y vuelve", (n) => {
    const t = cablesPB(n);
    expect(t[0]!.puntos[0]).toEqual([41, 64]); // borne +
    expect(t.at(-1)!.puntos.at(-1)).toEqual([59, 64]); // borne −
    expect(t[1]!.puntos[0]).toEqual(t[0]!.puntos.at(-1)); // el puente sale del riel
    expect(t[1]!.puntos.at(-1)).toEqual([PB.izq, PB.y]);
    expect(t[2]!.puntos[0]).toEqual([PB.der, PB.y]);
    for (const [x, y] of t.flatMap((x) => x.puntos)) { // todo dentro de la placa
      expect(x).toBeGreaterThanOrEqual(8); expect(x).toBeLessThanOrEqual(352);
      expect(y).toBeGreaterThanOrEqual(20); expect(y).toBeLessThanOrEqual(170);
    }
    expect(rutasPB(n)[0].at(-1)).toEqual(t[2]!.puntos.at(-1));
  });
  it("los 2 LED van en paralelo: cada uno entre el mismo nodo de ánodos y el mismo de cátodos", () => {
    const patas = cablesPB(2).filter((x) => x.color === "pata").map((x) => [x.puntos[0]!, x.puntos.at(-1)!]);
    const anodos = patas.slice(0, 2).map(([nodo]) => nodo![0]), catodos = patas.slice(2).map(([, nodo]) => nodo![0]);
    expect([anodos, catodos]).toEqual([[296, 296], [326, 326]]);
    expect(cablesPB(2).at(-1)!.puntos.slice(0, 2)).toEqual([[326, 78], [326, 160]]); // el puente − recoge ambos cátodos (y 78 y 126)
  });
  it("solo la mecánica de la resistencia usa este cableado", () => {
    expect(["led", "cabina", "protegido", "fusible", "cadena"].map(enProtoboard)).toEqual([true, true, false, false, false]);
  });
});
