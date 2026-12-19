/** Mecánica «reparacion»: la física del boceto juzga la jugada (corriente del LED, capacitor y base del transistor). */
import { describe, expect, it } from "vitest";
import { corrientesReparacion, evaluarReparacion } from "../src/engine/ejercicios/reparacion";

const ev = (nivel: number, j: string) => evaluarReparacion({ tipo: "reparacion", nivel }, j);

describe("reparacion", () => {
  it("nivel 1: 120-300 Ω encienden bien; menos se calienta o se quema; más brilla poco", () => {
    for (const r of [120, 220, 300]) expect(ev(0, `r:R1=${r}`), String(r)).toBe("correcto");
    for (const r of [330, 470, 560]) expect(ev(0, `r:R1=${r}`), String(r)).toBe("mal"); // la pantalla las rechaza
    expect(ev(0, "r:R1=100")).toBe("mal"); // 30 mA: brilla de más
    expect(ev(0, "r:R1=47")).toBe("se quema");
    expect(ev(0, "r:R1=1000")).toBe("mal");
  });
  it("nivel 2: capacitor bien puesto y 2,9-25 mA (hasta 1 kΩ)", () => {
    expect(ev(1, "r:R1=1000;C=+")).toBe("correcto");
    expect(ev(1, "r:R1=330;C=-")).toBe("mal");
    expect(ev(1, "r:R1=330")).toBe("mal");
    expect(ev(1, "r:R1=2200;C=+")).toBe("mal");
    expect(ev(1, "r:R1=22;C=+")).toBe("se quema");
  });
  it("nivel 3: transistor CBE y base de 1k a 22k; base con pocos ohmios se quema", () => {
    expect(ev(2, "r:R1=220;Q=CBE;R2=4700")).toBe("correcto");
    for (const n of [0, 2]) { // niveles 0 y 2: hasta 300 Ω, como en la pantalla
      const cola = n === 2 ? ";Q=CBE;R2=4700" : "";
      expect(ev(n, "r:R1=300" + cola)).toBe("correcto");
      expect(ev(n, "r:R1=330" + cola)).toBe("mal");
    }
    expect(ev(2, "r:R1=220;Q=CBE;R2=22000")).toBe("correcto");
    expect(ev(2, "r:R1=220;Q=CBE;R2=470")).toBe("mal"); // gasta de más en la base
    expect(ev(2, "r:R1=220;Q=CBE;R2=47")).toBe("se quema");
    expect(ev(2, "r:R1=220;Q=EBC;R2=4700")).toBe("mal");
    expect(ev(2, "r:R1=220;Q=BCE;R2=4700")).toBe("mal");
    expect(ev(2, "r:R1=220")).toBe("mal");
    expect(ev(2, "r:R1=10;Q=CBE;R2=4700")).toBe("se quema");
  });
  it("el LED queda limitado por R1 con el transistor saturado", () => {
    expect(corrientesReparacion(2, { r1: 330, q: "CBE", r2: 1000 }).iLed).toBeCloseTo(2.8 / 330);
  });
});
