import { describe, expect, it } from "vitest";
import { jugadaCompuerta } from "../../spike/src/engine/ejercicios";
import { sinDatos, sufijoCompuerta } from "../src/retos/compuertaDatos";
import { veredictoAlDia } from "../src/retos/compuerta";

describe("compuerta: datos al docente en la jugada", () => {
  it("al fallar un caso: caso (A,B,C), tipo y asomos (también 0)", () => {
    expect(sufijoCompuerta({ req: [true, false, true], luz: true }, 0)).toBe("|caso=101|tipo=mas|asomos=0");
    expect(sufijoCompuerta({ req: [false, true], luz: false }, 3)).toBe("|caso=01|tipo=menos|asomos=3");
  });
  it("al ganar: solo asomos, y solo si hubo", () => {
    expect(sufijoCompuerta(null, 0)).toBe("");
    expect(sufijoCompuerta(null, 2)).toBe("|asomos=2");
  });
  it("va tras los cables; el veredicto se compara sin los datos", () => {
    const cables: [string, string][] = [["P", "A1"], ["A2", "N"]], j = jugadaCompuerta(cables) + sufijoCompuerta({ req: [true, false], luz: true }, 1);
    expect(j).toBe("c:P-A1,A2-N|caso=10|tipo=mas|asomos=1");
    expect(sinDatos(j)).toBe("c:P-A1,A2-N");
    expect(veredictoAlDia(j, cables)).toBe(true);
    expect(veredictoAlDia(j, [["P", "A1"]])).toBe(false);
  });
});
