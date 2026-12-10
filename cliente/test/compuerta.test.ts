import { describe, expect, it } from "vitest";
import { debeAbrir, evaluarEjercicio, fallaCompuerta, jugadaCompuerta } from "../../spike/src/engine/ejercicios";
import { borneCerca, colaPrueba, conectar, diagnostico, textoProbar, tocarBorne, TOPE_CABLES } from "../src/retos/compuerta";

describe("compuerta (lógica pura de la pantalla)", () => {
  it("la cola tiene los 2^k casos; con 8, los 4 a mano mezclan abre y no abre", () => {
    expect(colaPrueba(0)).toHaveLength(4);
    for (let s = 0; s < 30; s++) {
      const c = colaPrueba(2);
      expect(new Set(c.map(String)).size).toBe(8);
      expect(new Set(c.slice(0, 4).map((r) => debeAbrir(2, r))).size).toBe(2);
    }
  });
  it("lo que la pantalla prueba y lo que el árbitro juzga coinciden", () => {
    const serie: [string, string][] = [["P", "A1"], ["A2", "B1"], ["B2", "N"]];
    expect(evaluarEjercicio({ tipo: "compuerta", nivel: 0 }, jugadaCompuerta(serie) + "#1")).toBe("correcto");
    expect(fallaCompuerta(1, serie)).not.toBeNull();
    expect(evaluarEjercicio({ tipo: "compuerta", nivel: 1 }, jugadaCompuerta(serie))).toBe("mal");
  });
  it("cables: sin repetir, sin bucles, como mucho 8", () => {
    const c: [string, string][] = [];
    expect(conectar(c, "P", "A1")).toBe(true);
    expect(conectar(c, "A1", "P")).toBe(false);
    expect(conectar(c, "N", "N")).toBe(false);
    for (const b of ["A2", "B1", "B2", "N", "C1", "C2"]) conectar(c, "P", b);
    conectar(c, "A1", "N");
    expect(c).toHaveLength(TOPE_CABLES);
    expect(conectar(c, "A1", "B1")).toBe(false);
  });
  it("texto de PROBAR y diagnóstico del boceto", () => {
    const p = (s: string) => (k: string) => s.includes(k);
    expect(textoProbar(["A", "B"], [false, false], p(""))).toBe("SUELTA TODO");
    expect(textoProbar(["A", "B"], [true, true], p("A"))).toBe("FIJA A Y B");
    expect(textoProbar(["A", "B", "C"], [true, false, true], p("ABC"))).toBe("SUELTA B");
    expect(diagnostico(0, [true, false], true)).toBe("Con A pulsado, la compuerta se abrió: la corriente llegó a la resistencia sin pasar por B.");
    expect(diagnostico(1, [false, false], false)).toMatch(/^Sin pulsar nada, la compuerta no abrió/);
  });
  it("tocar y tocar: varios cables al mismo borne, nunca un borne consigo mismo", () => {
    // P→A1, P→B1 y A2→N, B2→N solo con toques (nivel ALARMA)
    const cables: [string, string][] = [];
    let sel: string | null = null;
    for (const b of ["P", "A1", "P", "B1", "A2", "N", "B2", "N"]) { const r = tocarBorne(sel, b); sel = r.sel; if (r.une) conectar(cables, ...r.une); }
    expect(cables).toEqual([["P", "A1"], ["P", "B1"], ["A2", "N"], ["B2", "N"]]);
    expect(sel).toBeNull();
    expect(tocarBorne("P", "P")).toEqual({ sel: null }); // el segundo toque en el mismo borne lo suelta, sin cable
    expect(tocarBorne(null, "P")).toEqual({ sel: "P" });
  });
  it("el toque cerca de un borne es del borne (aunque pase un cable); lejos, de nadie", () => {
    const pos = { P: [34, 144], A1: [92, 186], C1: [252, 178] }, bs = ["P", "A1"];
    expect(borneCerca(bs, pos, 34 + 25, 144)).toBe("P"); // donde antes el trazo de un cable P-… se lo llevaba
    expect(borneCerca(bs, pos, 70, 166)).toBe("A1"); // entre dos bornes, el más cercano
    expect(borneCerca(bs, pos, 34 + 31, 144)).toBeNull();
    expect(borneCerca(bs, pos, 252, 178)).toBeNull(); // C1 no está en este nivel
    expect(borneCerca(["P", "C1"], pos, 70, 166)).toBeNull(); // sobre el cable P-C1 junto a A1: es el tramo del cable (se quita), no A1
  });
});
