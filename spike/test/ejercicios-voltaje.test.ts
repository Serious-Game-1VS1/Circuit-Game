import { describe, expect, it } from "vitest";
import { mulberry32 } from "../src/engine/generador";
import { candidatosVoltaje, evaluarVoltaje, leerVoltaje, sortearVoltaje, type EjVoltaje } from "../src/engine/ejercicios/voltaje";

const e: EjVoltaje = { tipo: "voltaje", nivel: 1, vmax: 12, led: "rojo" };
describe("voltaje", () => {
  it("correcto: 10..20 mA y aguanta 12 V", () => {
    expect(evaluarVoltaje(e, "v:7.5:p:470#2")).toBe("correcto"); // 11,7 mA; a 12 V 21 mA
    expect(evaluarVoltaje(e, "v:12:p:1000")).toBe("correcto"); // 10 mA
  });
  it("quema, poco, demasiado, mal", () => {
    expect(evaluarVoltaje(e, "v:12:p:220")).toBe("se quema"); // 45 mA
    expect(evaluarVoltaje(e, "v:2:p:470")).toBe("poco"); // 0 mA
    expect(evaluarVoltaje(e, "v:12:p:470")).toBe("demasiado"); // 21 mA
    expect(evaluarVoltaje(e, "v:5:p:0")).toBe("mal");
    expect(evaluarVoltaje(e, "v:5:p:220")).toBe("mal"); // 13,6 mA, pero a 12 V se quemaría (45 mA)
    expect(evaluarVoltaje(e, "v:6:p:220")).toBe("mal"); // 18 mA
    expect(evaluarVoltaje(e, "v:8:p:220")).toBe("demasiado"); // 27 mA
  });
  it("parseo: basura, paso y rango", () => {
    for (const j of ["", "v:7.5", "v:7.5:p:", "v:7.25:p:470", "v:13:p:470", "v:99:p:1", "v:-1:p:470", "v:7.5:p:-3", "p:470", "v:7.5:p:47x"]) expect(leerVoltaje(j), j).toBeNull();
    expect(evaluarVoltaje(e, "nada")).toBeNull();
    expect(leerVoltaje("v:0:p:470")).toEqual({ v: 0, ohm: 470 });
  });
  it("2000 sorteos por nivel: resolubles y deterministas", () => {
    for (const nivel of [0, 1, 2]) for (let s = 1; s <= 2000; s++) {
      const x = sortearVoltaje(mulberry32(s), nivel);
      expect(sortearVoltaje(mulberry32(s), nivel)).toEqual(x);
      expect(x.vmax).toBe(12);
      expect(candidatosVoltaje(x).some((j) => evaluarVoltaje(x, j) === "correcto")).toBe(true);
    }
  });
});
