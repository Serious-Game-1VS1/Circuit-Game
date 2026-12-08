import { describe, expect, it } from "vitest";
import { candidatosVoltaje, circuito, evaluarVoltaje, montajeBase, resolver } from "../src/engine/ejercicios/voltaje.js";

const ev = (nivel: number, p: string) => evaluarVoltaje({ tipo: "voltaje", nivel }, p);

describe("voltaje: física real (nudos y cargas)", () => {
  it("resolver: divisor de dos resistencias iguales da la mitad", () => {
    const V = resolver([{ a: "p", b: "g", G: 1e6, e: 10 }, { a: "p", b: "m", G: 1 / 100, e: 0 }, { a: "m", b: "g", G: 1 / 100, e: 0 }]);
    expect(V.m).toBeCloseTo(5, 3);
  });
  it("nivel 1 fuente: el foco recibe casi lo que marca la perilla; banda 5,75–6,25", () => {
    const m = montajeBase(0); m.vset = 6;
    expect(circuito(m).vL).toBeCloseTo(5.99, 2);
    expect(["v:5.7", "v:5.8", "v:6", "v:6.25", "v:6.4", "v:7", "v:9"].map((p) => ev(0, p))).toEqual(["poco", "correcto", "correcto", "correcto", "demasiado", "demasiado", "se quema"]);
  });
  it("nivel 2 pilas: 3 pilas y la puente; 4 pilas funden el foco; pila al revés es mal", () => {
    expect(["p:+++0", "p:0+++", "p:++00", "p:++++", "p:+-++", "p:0000"].map((p) => ev(1, p))).toEqual(["correcto", "correcto", "poco", "se quema", "mal", "poco"]);
  });
  it("nivel 3 divisor: solo una franja del cursor da 3 V con el módulo puesto; al tope el módulo se quema", () => {
    const ok = Array.from({ length: 101 }, (_, k) => k * 10).filter((k) => ev(2, `k:${k}`) === "correcto");
    expect(ok.length).toBeGreaterThan(1);
    expect(ok.length).toBeLessThan(12);
    expect(ev(2, "k:0")).toBe("poco");
    expect(ev(2, "k:1000")).toBe("se quema");
  });
  it("los candidatos incluyen una solución correcta y una que no", () => {
    for (const n of [0, 1, 2]) expect(candidatosVoltaje({ tipo: "voltaje", nivel: n }).map((p) => ev(n, p) === "correcto")).toEqual([true, false]);
  });
});
