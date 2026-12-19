import { describe, expect, it } from "vitest";
import { NAVE_REF, zonaFila } from "../../spike/src/engine/placa3";
import { zonaLupa, zonasDe } from "../src/placaNave";

describe("lupa de pantallas bajas (BOCETO-BORNES-PLACA-Q2, problema 2, B)", () => {
  const m = NAVE_REF.nave3;
  it("las piezas, cables y tiras marcados dicen su zona; una barra entera, las tres", () => {
    for (const p of m.piezas) expect(zonasDe(m, { piezas: [p.id], cables: [], tiras: [] })).toEqual([zonaFila(p.f)]);
    m.cables.forEach((k, i) => expect(zonasDe(m, { piezas: [], cables: [i], tiras: [] }).length).toBe(1)); // un cable no cruza zonas
    expect(zonasDe(m, { piezas: [], cables: [], tiras: ["9D"] })).toEqual([2]);
    expect(zonasDe(m, { piezas: [], cables: [], tiras: ["+"] })).toEqual([0, 1, 2]);
    expect(zonasDe(m, { piezas: ["no-esta"], cables: [99], tiras: [] })).toEqual([]);
  });
  it("sin nada que ver sigue la zona de antes; con una sola zona va allí; con varias, la placa entera", () => {
    expect(zonaLupa(1, [])).toBe(1);
    expect(zonaLupa(2, [0])).toBe(0);
    expect(zonaLupa(0, [0, 2])).toBeNull();
    expect(zonaLupa(null, [])).toBeNull();
  });
});
