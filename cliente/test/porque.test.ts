import { describe, expect, it } from "vitest";
import { porQue, porqueQuemado, solucion, textoCorriente } from "../src/porque";
import type { ZonaView } from "../../spike/src/protocol";
import { dañoLive, decodificar } from "../../spike/src/engine/placa3";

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

describe("porqueQuemado: aviso del LED que se quema en la placa", () => {
  it("junto a un límite la lectura lleva decimal", () => {
    expect([0.0303, 0.0203, 0.0099, 0.03, 0.0151].map(textoCorriente)).toEqual(["30,3 mA", "20,3 mA", "9,9 mA", "30 mA", "15 mA"]);
  });

  it("dos líneas cortas con la corriente real y la Ley de Ohm", () => {
    const t = porqueQuemado(9, 14, true).split("\n");
    expect(t).toEqual(["¡Puff! Pasa muchísima corriente. Se quema sobre 30 mA.", "I = (pila − LED) / R: falta una R."]);
    expect(porqueQuemado(9, 0.07, false)).toBe("¡Puff! Pasan 70 mA. Se quema sobre 30 mA.\nI = (pila − LED) / R: sube la R.");
  });
});

describe("el aviso lleva los mA que calcula el motor", () => {
  it("LED con 100 Ω a 9 V: pasan ~70 mA", () => {
    const m = decodificar("R:100:1@0,0;L:rojo:1@1,1|+0>0,4;2,4>-0", ["R:100:1", "L:rojo:1"])!, [q] = dañoLive(m, 9);
    expect(q!.id).toBe("L:rojo:1");
    expect(porqueQuemado(9, q!.amps, false)).toMatch(/Pasan 7\d mA/);
  });
});
