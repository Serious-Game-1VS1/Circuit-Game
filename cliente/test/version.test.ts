import { describe, expect, it } from "vitest";
import { debeRecargar } from "../src/version";

const memoria = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe("recarga por versión nueva", () => {
  it("recarga solo si el sitio publicó otra versión", () => {
    expect(debeRecargar("aaa", "bbb", memoria())).toBe(true);
    expect(debeRecargar("aaa", "aaa", memoria())).toBe(false);
    expect(debeRecargar("local", "bbb", memoria())).toBe(false);
    expect(debeRecargar("aaa", undefined, memoria())).toBe(false);
  });
  it("no entra en bucle si la recarga trae otra vez la vieja; reintenta pasado un minuto", () => {
    const m = memoria();
    expect(debeRecargar("aaa", "bbb", m, 1_000)).toBe(true);
    expect(debeRecargar("aaa", "bbb", m, 30_000)).toBe(false);
    expect(debeRecargar("aaa", "bbb", m, 70_000)).toBe(true);
    expect(debeRecargar("aaa", "bbb", { getItem: () => { throw new Error("bloqueado"); }, setItem: () => {} })).toBe(false);
  });
});
