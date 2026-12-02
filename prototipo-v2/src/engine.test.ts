import { describe, expect, it } from "vitest";
import {
  bandas, E12, LED_VF, primeroEnFallar, solveSerie, voltajeDanoLed, voltajeDanoR, voltajeMaximoSeguro, voltajeMinimoCorrecto,
  type EntradaSerie,
} from "./engine";

const base: EntradaSerie = { vFuente: 9, ledVf: LED_VF.rojo, ledInvertido: false, ohmios: 220, ledDañado: false };

describe("solveSerie", () => {
  it("9 V + 220 Ω + LED rojo (Vf 2,0 V): 31,8 mA y LED dañado", () => {
    const r = solveSerie({ ...base, ledVf: 2.0 });
    expect(r.corriente * 1000).toBeCloseTo(31.8, 1);
    expect(r.estado).toBe("danado");
    expect(r.potenciaR).toBeCloseTo(0.2227, 3);
  });

  it("con el Vf del rojo de la tabla (1,9 V) da 32,3 mA y también daña", () => {
    const r = solveSerie(base);
    expect(r.corriente * 1000).toBeCloseTo(32.3, 1);
    expect(r.estado).toBe("danado");
  });

  it("5 V + 330 Ω + LED verde: 8,8 mA, brillo bajo", () => {
    const r = solveSerie({ ...base, vFuente: 5, ohmios: 330, ledVf: LED_VF.verde });
    expect(r.corriente * 1000).toBeCloseTo(8.8, 1);
    expect(r.estado).toBe("bajo");
  });

  it("LED invertido: 0 A", () => {
    const r = solveSerie({ ...base, ledInvertido: true });
    expect(r.corriente).toBe(0);
    expect(r.estado).toBe("sin-corriente");
    expect(r.causa).toBe("inverso");
  });

  it("fuente menor que Vf: 0 A", () => {
    const r = solveSerie({ ...base, vFuente: 3, ledVf: LED_VF.azul });
    expect(r.corriente).toBe(0);
    expect(r.causa).toBe("bajo-vf");
  });

  it("LED dañado no conduce", () => {
    const r = solveSerie({ ...base, ledDañado: true });
    expect(r.corriente).toBe(0);
    expect(r.estado).toBe("danado");
  });

  it("brillo correcto entre 10 y 20 mA y excesivo entre 20 y 30 mA", () => {
    expect(solveSerie({ ...base, ohmios: 470 }).estado).toBe("correcto"); // 15,1 mA
    expect(solveSerie({ ...base, ohmios: 270 }).estado).toBe("excesivo"); // 26,3 mA
  });
});

describe("resistencia sobrecalentada", () => {
  const cc: EntradaSerie = { ...base, ohmios: 47, vFuente: 12, ledPuenteado: true };

  it("LED puenteado, 47 Ω y 12 V: P = V²/R = 3,06 W, sobrecalentada; el LED no recibe corriente", () => {
    const r = solveSerie(cc);
    expect(r.potenciaR).toBeCloseTo(3.064, 3);
    expect(r.estadoR).toBe("sobrecalentada");
    expect(r.corrienteLed).toBe(0);
    expect(r.causa).toBe("puente");
  });

  it("umbrales: normal hasta 0,25 W, caliente de 0,25 a 0,5 W, sobrecalentada por encima de 0,5 W", () => {
    expect(solveSerie({ ...cc, vFuente: 3 }).estadoR).toBe("normal"); // 0,19 W
    expect(solveSerie({ ...cc, vFuente: 4 }).estadoR).toBe("caliente"); // 0,34 W
    expect(solveSerie({ ...cc, vFuente: 5 }).estadoR).toBe("sobrecalentada"); // 0,53 W
  });

  it("con el LED en el circuito, 330 Ω y 11 V: resistencia en aviso y LED excesivo", () => {
    const r = solveSerie({ ...base, ohmios: 330, vFuente: 11 });
    expect(r.estadoR).toBe("caliente");
    expect(r.estado).toBe("excesivo");
  });

  it("resistencia quemada: circuito abierto, toda la tensión cae en ella", () => {
    const r = solveSerie({ ...base, resDañada: true });
    expect(r.corriente).toBe(0);
    expect(r.causa).toBe("r-danada");
    expect(r.vR).toBe(9);
    expect(r.estado).toBe("sin-corriente");
  });
});

describe("tensiones límite", () => {
  it("220 Ω y LED rojo: correcto de 4,1 a 6,3 V, dañado a 8,5 V", () => {
    expect(voltajeMinimoCorrecto(220, 1.9)).toBeCloseTo(4.1, 6);
    expect(voltajeMaximoSeguro(220, 1.9)).toBeCloseTo(6.3, 6);
    expect(voltajeDanoLed(220, 1.9)).toBeCloseTo(8.5, 6);
    expect(solveSerie({ ...base, ohmios: 220, vFuente: 6 }).estado).toBe("correcto");
    expect(solveSerie({ ...base, ohmios: 220, vFuente: 6.5 }).estado).toBe("excesivo");
  });

  it("47 Ω: el LED llega a 30 mA antes (3,31 V) que la resistencia a 0,5 W (6,75 V)", () => {
    expect(voltajeDanoLed(47, 1.9)).toBeCloseTo(3.31, 2);
    expect(voltajeDanoR(47, 1.9)).toBeCloseTo(6.75, 2);
    expect(primeroEnFallar(47, 1.9)).toBe("led");
  });

  it("en el rango de 12 V, con el LED en el circuito, el LED siempre falla antes", () => {
    for (const r of E12) for (const vf of Object.values(LED_VF)) {
      if (voltajeDanoR(r, vf) <= 12) expect(primeroEnFallar(r, vf)).toBe("led");
    }
  });
});

describe("bandas", () => {
  it("códigos de color de la serie E12", () => {
    expect(bandas(47)).toEqual(["amarillo", "violeta", "negro", "plateado"]);
    expect(bandas(220)).toEqual(["rojo", "rojo", "marrón", "plateado"]);
    expect(bandas(1000)).toEqual(["marrón", "negro", "rojo", "plateado"]);
    expect(bandas(10000)).toEqual(["marrón", "negro", "naranja", "plateado"]);
  });
  it("hay al menos 12 valores", () => expect(E12.length).toBeGreaterThanOrEqual(12));
});
