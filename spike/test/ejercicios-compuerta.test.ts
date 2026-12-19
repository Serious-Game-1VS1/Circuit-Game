import { describe, expect, it } from "vitest";
import { analizarCompuerta, candidatosCompuerta, casosCompuerta, cerradosCompuerta, debeAbrir, evaluarEjercicio, fallaCompuerta, leerCompuerta } from "../src/engine/ejercicios";

const ej = (nivel: number) => ({ tipo: "compuerta", nivel }) as const;
const ev = (nivel: number, j: string) => evaluarEjercicio(ej(nivel), j);

describe("compuerta: física real (unión de nodos, 2^k casos)", () => {
  it("la solución de cada nivel vale y el bot la tiene", () => {
    for (const n of [0, 1, 2]) expect(ev(n, candidatosCompuerta(ej(n))[0]! + "#3")).toBe("correcto");
  });
  it("otros cableados equivalentes también valen (no es comparación de texto)", () => {
    expect(ev(0, "c:B2-N,A2-B1,P-A1")).toBe("correcto"); // orden y sentido distintos
    expect(ev(0, "c:P-B1,B2-A1,A2-N")).toBe("correcto"); // B antes que A
    expect(ev(1, "c:P-A1,A1-B1,A2-B2,B2-N")).toBe("correcto");
    expect(ev(2, "c:P-C1,C2-A1,C2-B1,A2-N,B2-N")).toBe("correcto"); // C primero
  });
  it("serie en vez de paralelo (y viceversa) es «mal»", () => {
    expect(ev(1, "c:P-A1,A2-B1,B2-N")).toBe("mal");
    expect(ev(0, "c:P-A1,P-B1,A2-N,B2-N")).toBe("mal");
    expect(ev(2, "c:P-A1,P-B1,A2-N,B2-N")).toBe("mal"); // abre sin C
    expect(ev(0, "c:P-N")).toBe("mal");
    expect(ev(0, "c:")).toBe("mal");
  });
  it("CABINA = (A o B) y no C, con C normalmente cerrado: conduce sin pulsar", () => {
    const sol: [string, string][] = [["P", "A1"], ["P", "B1"], ["A2", "C1"], ["B2", "C1"], ["C2", "N"]];
    expect(fallaCompuerta(2, sol)).toBeNull();
    expect(debeAbrir(2, [true, false, false])).toBe(true);
    expect(debeAbrir(2, [true, false, true])).toBe(false);
    expect(cerradosCompuerta(2, [false, false, false])).toEqual(["C"]);
    expect(fallaCompuerta(2, [["P", "A1"], ["P", "B1"], ["A2", "N"], ["B2", "N"]])).toEqual({ req: [true, false, true], luz: true }); // sin C: pulsarlo no corta
  });
  it("puente que salta un pulsador: abre con uno solo", () => {
    expect(fallaCompuerta(0, [["P", "A1"], ["A2", "B1"], ["B2", "N"], ["A1", "A2"]])).toEqual({ req: [false, true], luz: true });
  });
  it("2^k casos y el camino orientado de + a la resistencia", () => {
    expect(casosCompuerta(0)).toHaveLength(4);
    expect(casosCompuerta(2)).toHaveLength(8);
    const a = analizarCompuerta([["A2", "P"], ["N", "A1"]], ["A"]);
    expect(a.luz).toBe(true);
    expect(a.camino.get("c0")).toEqual(["P", "A2"]);
    expect(a.camino.get("sA")).toEqual(["A2", "A1"]);
    expect(analizarCompuerta([["A2", "P"], ["N", "A1"]], []).luz).toBe(false);
  });
  it("forma: bornes del nivel, sin bucles, máx. 12", () => {
    expect(leerCompuerta(ej(0), "c:P-C1")).toBeNull();
    expect(leerCompuerta(ej(2), "c:P-C1")).toEqual([["P", "C1"]]);
    expect(ev(0, `c:${Array(12).fill("P-A1").join()}`)).toBe("mal");
    expect(ev(0, `c:${Array(13).fill("P-A1").join()}`)).toBeNull();
  });
});
