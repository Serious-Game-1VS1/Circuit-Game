import { describe, expect, it } from "vitest";
import { evaluarVoltaje, leerVoltaje } from "../../spike/src/engine/ejercicios";
import { calentar, corriente, gira, jugadaVoltaje, textoVeredicto, zonaAmp } from "../src/retos/voltaje";

const ej = { tipo: "voltaje", nivel: 1, vmax: 12, led: "rojo" } as const;
describe("pod 3 voltaje (lógica pura)", () => {
  it("corriente: (V-2)/R, sin R abierto, R=0 es un cable", () => {
    expect(corriente(7, 500)).toBeCloseTo(10);
    expect(corriente(1.5, 500)).toBe(0);
    expect(corriente(7, null)).toBe(0);
    expect(corriente(7, 0)).toBeGreaterThan(30);
  });
  it("zonas del amperímetro", () => {
    expect([0, 9.9, 10, 20, 20.1, 30, 30.1].map(zonaAmp)).toEqual(["apagado", "apagado", "justa", "justa", "pasa", "pasa", "peligro"]);
  });
  it("la perilla gira de 0,5 en 0,5 y se queda en 0..12", () => {
    expect(gira(0, -3, 12)).toBe(0);
    expect(gira(11.5, 5, 12)).toBe(12);
    expect(gira(3, 0.76, 12)).toBe(4);
  });
  it("el LED se quema tras mantener I>30 y el calor vuelve a 0 al bajar", () => {
    let c = 0; c = calentar(c, 31, 0.3); c = calentar(c, 31, 0.3);
    expect(c).toBeCloseTo(0.6);
    expect(calentar(c, 30, 0.1)).toBe(0);
  });
  it("la jugada cumple el contrato del árbitro", () => {
    expect(leerVoltaje(jugadaVoltaje(7.5, 470))).toEqual({ v: 7.5, ohm: 470 });
    expect(evaluarVoltaje(ej, jugadaVoltaje(7.5, 470))).toBe("correcto");
  });
  it("el texto del veredicto enseña la protección a 12 V sin dar la R", () => {
    const j = jugadaVoltaje(4, 150); // 13 mA bien, pero a 12 V pasarían 66 mA
    expect(evaluarVoltaje(ej, j)).toBe("mal");
    const t = textoVeredicto("mal", j, 12);
    expect(t).toContain("67 mA");
    expect(t).not.toMatch(/\b3[3-9]\d Ω/);
    expect(textoVeredicto("correcto", jugadaVoltaje(7.5, 470), 12)).toContain("protege");
  });
});
