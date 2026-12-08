import { describe, expect, it } from "vitest";
import { mulberry32 } from "../src/engine/generador";
import { candidatosReparar, evaluarReparar, leerReparar, sortearReparar, type EjReparar } from "../src/engine/ejercicios/reparar";

const e: EjReparar = { tipo: "reparar", nivel: 1, v: 5 };
describe("reparar", () => {
  it("física: I=(V-2)/R, justa 10..20 mA, quema sobre 30 mA", () => {
    expect(evaluarReparar(e, "p:220:us#1")).toBe("correcto"); // 13,6 mA
    expect(evaluarReparar(e, "p:100:us")).toBe("demasiado"); // 30 mA justo: aún no quema
    expect(evaluarReparar(e, "p:99:us")).toBe("se quema");
    expect(evaluarReparar(e, "p:1000:us")).toBe("poco"); // 3 mA
    expect(evaluarReparar(e, "p:150:us")).toBe("correcto"); // 20 mA
  });
  it("mal: sin USB, sin cerrar, LED o capacitor al revés, sin R", () => {
    for (const j of ["p:220:s", "p:220:u", "p:220:usi", "p:220:usk", "p:0:us"]) expect(evaluarReparar(e, j), j).toBe("mal");
  });
  it("parseo: basura da null y capacitor opcional", () => {
    for (const j of ["", "x", "p:", "p:abc:us", "p:-5:us", "p:220:z", "p:220:us:c", "p:220:us:cx", "p:1234567:us", "p:220:usiku"]) expect(leerReparar(j), j).toBeNull();
    expect(evaluarReparar(e, "basura")).toBeNull();
    expect(leerReparar("p:220:usk:c100#4")).toEqual({ ohm: 220, u: true, s: true, i: false, k: true, uf: 100 });
  });
  it("2000 sorteos por nivel: resolubles, deterministas, con dado/cap según nivel", () => {
    for (const nivel of [0, 1, 2]) for (let s = 1; s <= 2000; s++) {
      const x = sortearReparar(mulberry32(s), nivel);
      expect(sortearReparar(mulberry32(s), nivel)).toEqual(x);
      expect(!!x.dado).toBe(nivel === 0);
      expect(!!x.cap).toBe(nivel === 2);
      if (x.dado) expect(evaluarReparar(x, `p:${x.dado}:us`)).toBe("correcto");
      expect(candidatosReparar(x).some((j) => evaluarReparar(x, j) === "correcto")).toBe(true);
    }
  });
  it("valor dado: exige ese valor; los inseguros conservan su veredicto", () => {
    const d: EjReparar = { tipo: "reparar", nivel: 0, v: 5, dado: 270 };
    expect(evaluarReparar(d, "p:220:us")).toBe("mal");
    expect(evaluarReparar(d, "p:270:us")).toBe("correcto");
    expect(evaluarReparar(d, "p:47:us")).toBe("se quema");
  });
});
