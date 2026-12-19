import { afterEach, describe, expect, it, vi } from "vitest";
import { motivoBahia } from "../src/retos/accidentes";
import { porQue, tituloFallo } from "../src/retos/compuertaAviso";
import { primeraVez } from "../src/retos/resultado";

describe("tarjeta de fallo y ayudas comunes", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("el título dice qué pasó con los pulsadores del caso", () => {
    expect(tituloFallo(0, [true, false], true)).toBe("Abrió con solo A");
    expect(tituloFallo(0, [true, true], false)).toBe("No abrió con A y B");
    expect(tituloFallo(1, [false, false], true)).toBe("Abrió sin pulsar nada");
  });
  it("el porqué no dice qué cable poner ni nombra serie o paralelo", () => {
    for (const req of [[true, false], [true, true]]) for (const luz of [true, false]) expect(porQue(0, req, luz)).not.toMatch(/serie|paralelo|A1|A2|B1|B2|une /i);
  });
  it("la mano se enseña una sola vez por dispositivo", () => {
    const m = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v) });
    expect(primeraVez("x")).toBe(true);
    expect(primeraVez("x")).toBe(false);
  });
  it("Técnico y Maestro: qué comedia toca en la bahía", () => {
    expect(motivoBahia(true, true, true, [true, true])).toBe("susto");
    expect(motivoBahia(false, false, true, [true, true])).toBe("choca");
    expect(motivoBahia(false, true, false, [true, false])).toBe("susto");
    expect(motivoBahia(false, true, true, [false, true])).toBe("vacioB");
    expect(motivoBahia(false, true, true, [true, false])).toBe("vacioA");
  });
});
