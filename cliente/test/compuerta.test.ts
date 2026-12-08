import { describe, expect, it } from "vitest";
import { debeAbrir, evaluarEjercicio, fallaCompuerta, jugadaCompuerta } from "../../spike/src/engine/ejercicios";
import { colaPrueba, conectar, diagnostico, textoProbar, TOPE_CABLES } from "../src/retos/compuerta";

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
});
