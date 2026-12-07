import { describe, expect, it } from "vitest";
import { PALETA, explicaColor, leerBandas, valorDeBandas, type ColorBanda } from "./colores";
import { E12, I_MAX_CORRECTO, I_MIN_CORRECTO, LED_VF, bandas, e12Cercano, e12Entre, esE12, rangoR, solveSerie } from "./engine";

describe("bandas de color → ohmios", () => {
  it("lee cifra, cifra y multiplicador", () => {
    expect(valorDeBandas("amarillo", "violeta", "marrón")).toBe(470);
    expect(valorDeBandas("marrón", "negro", "rojo")).toBe(1000);
    expect(valorDeBandas("rojo", "rojo", "negro")).toBe(22); // ×10⁰
    expect(valorDeBandas("verde", "azul", "naranja")).toBe(56000); // ×10³
    expect(valorDeBandas("marrón", "negro", "dorado")).toBe(1); // ×0,1
    expect(valorDeBandas("amarillo", "violeta", "dorado")).toBe(4.7);
  });
  it("rechaza colores que no valen en esa banda", () => {
    expect(valorDeBandas("negro", "rojo", "rojo")).toBeNull(); // la 1.ª cifra no puede ser 0
    expect(valorDeBandas("dorado", "rojo", "rojo")).toBeNull();
    expect(valorDeBandas("rojo", "plateado", "rojo")).toBeNull();
    expect(valorDeBandas("rojo", "rojo", "violeta")).toBe(220_000_000); // existe en la tabla, no en la paleta
  });
  it("lectura completa con tolerancia", () => {
    expect(leerBandas(["marrón", "negro", "rojo", "dorado"])).toEqual({ ohmios: 1000, tolerancia: 5 });
    expect(leerBandas(["rojo", "rojo", "marrón", "plateado"])).toEqual({ ohmios: 220, tolerancia: 10 });
    expect(leerBandas(["rojo", "rojo", "marrón", "negro"])).toBeNull();
    expect(leerBandas(["rojo", "rojo"])).toBeNull();
  });
  it("ida y vuelta: todos los E12 de 47 Ω a 10 kΩ se pintan y se leen igual", () => {
    for (const r of E12) {
      const b = bandas(r) as ColorBanda[];
      expect(valorDeBandas(b[0]!, b[1]!, b[2]!), `${r}`).toBe(r);
    }
  });
  it("la paleta solo ofrece colores válidos en cada posición", () => {
    expect(PALETA[0]).not.toContain("negro");
    expect(PALETA[0]).toHaveLength(9);
    expect(PALETA[1]).toHaveLength(10);
    expect(PALETA[2]).toEqual(["negro", "marrón", "rojo", "naranja", "amarillo", "verde", "dorado", "plateado"]);
    for (const c1 of PALETA[0]!) for (const c2 of PALETA[1]!) for (const m of PALETA[2]!) expect(valorDeBandas(c1, c2, m)).not.toBeNull();
  });
  it("explica un color en una línea", () => {
    expect(explicaColor("rojo")).toBe("Rojo: como cifra vale 2; como multiplicador, ×10² (×100); como tolerancia, ±2 %.");
    expect(explicaColor("dorado")).toContain("no se usa como cifra");
    expect(explicaColor("dorado")).toContain("±5 %");
    expect(explicaColor("plateado")).toContain("×10⁻² (×0,01)");
  });
});

describe("serie E12", () => {
  it("reconoce los valores comerciales y el más cercano", () => {
    for (const r of E12) { expect(esE12(r), `${r}`).toBe(true); expect(e12Cercano(r)).toBe(r); }
    expect(esE12(22)).toBe(true);
    expect(esE12(500)).toBe(false);
    expect(e12Cercano(500)).toBe(470);
    expect(e12Cercano(520)).toBe(560);
    expect(e12Cercano(4.9)).toBe(4.7);
    expect(e12Cercano(9500)).toBe(10000);
  });
  it("valores E12 dentro de un intervalo", () => {
    expect(e12Entre(345, 690)).toEqual([390, 470, 560, 680]);
    expect(e12Entre(390, 390)).toEqual([390]);
  });
});

describe("rango válido de R", () => {
  it("9 V y LED verde: 345 Ω a 690 Ω", () => {
    const r = rangoR(9, LED_VF.verde)!;
    expect(r.min).toBeCloseTo(345, 6);
    expect(r.max).toBeCloseTo(690, 6);
  });
  it("los límites dan exactamente 20 mA y 10 mA", () => {
    const r = rangoR(5, LED_VF.rojo)!;
    expect(solveSerie({ vFuente: 5, ledVf: LED_VF.rojo, ledInvertido: false, ledDañado: false, ohmios: r.min }).corriente).toBeCloseTo(I_MAX_CORRECTO, 9);
    expect(solveSerie({ vFuente: 5, ledVf: LED_VF.rojo, ledInvertido: false, ledDañado: false, ohmios: r.max }).corriente).toBeCloseTo(I_MIN_CORRECTO, 9);
  });
  it("12 V, LED rojo y resistencia de 1/8 W: la potencia sube el mínimo a 816 Ω y deja 820 Ω y 1 kΩ", () => {
    const sin = rangoR(12, LED_VF.rojo)!;
    expect(sin.min).toBeCloseTo(505, 6);
    const con = rangoR(12, LED_VF.rojo, 0.125)!;
    expect(con.min).toBeCloseTo(10.1 ** 2 / 0.125, 6);
    expect(e12Entre(con.min, con.max)).toEqual([820, 1000]);
    expect(e12Entre(sin.min, sin.max)).toEqual([560, 680, 820, 1000]);
  });
  it("con 1/4 W el límite de potencia nunca actúa (P ≤ 20 mA · (V−Vf))", () => {
    for (const vf of Object.values(LED_VF)) expect(rangoR(12, vf, 0.25)!.min).toBeCloseTo(rangoR(12, vf)!.min, 6);
  });
  it("sin solución si la fuente no supera Vf o la potencia es imposible", () => {
    expect(rangoR(3, LED_VF.azul)).toBeNull();
    expect(rangoR(12, LED_VF.rojo, 0.05)).toBeNull();
  });
});
