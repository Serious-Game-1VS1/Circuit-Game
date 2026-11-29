import { describe, expect, it } from "vitest";
import { porQue, solucion } from "../src/porque";
import type { ZonaView } from "../../spike/src/protocol";

const zona = (circuito: ZonaView["circuito"], volts: number, opciones: string[], extra: Partial<ZonaView> = {}): ZonaView => ({ zona: 1, nombre: "radar", circuito, volts, opciones, reparada: false, ...extra });

describe("porqué al acertar y solución al perder", () => {
  it("la resistencia se explica con su cuenta", () => {
    expect(porQue(zona("led", 9, ["1000", "100", "470"]), "470")).toMatch(/^Amarillo-violeta-marrón es 470 Ω\. \(9 - 2\) V \/ 470 Ω = 14,9 mA/);
  });
  it("la solución es la opción que el motor da por correcta, con su porqué", () => {
    expect(solucion(zona("led", 9, ["1000", "100", "470"]))).toMatch(/^Servía la de amarillo-violeta-marrón\. Amarillo-violeta-marrón es 470 Ω/);
    expect(solucion(zona("divisor", 9, ["100", "220", "470", "1000"], { fija: "R1 470 Ω" }))).toMatch(/^Servía la de amarillo-violeta-marrón\..*Con R2 de 470 Ω salen 4,5 V/);
  });
  it("sin opción que calcular, da el método", () => {
    expect(solucion(zona("cadena", 9, ["led"], { cadena: ["led", "r220"] }))).toMatch(/CONTINUIDAD/);
    expect(solucion(zona("fusible3", 12, [], { fija: "Motor 1,8 A" }))).toBe("Hacía falta un fusible que aguante 1,8 A y sea lento (T).");
  });
  it("nunca usa «;», que la fuente del juego no tiene", () => {
    for (const c of ["luces", "interruptor", "invertido", "abierto", "perilla", "diagnostico", "placa3"] as const) expect(porQue(zona(c as ZonaView["circuito"], 9, []), undefined) + solucion(zona(c as ZonaView["circuito"], 9, []))).not.toContain(";");
  });
});
