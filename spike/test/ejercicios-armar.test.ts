import { describe, expect, it } from "vitest";
import { candidatosArmar, evaluarArmar, evalua, leerArmar, sortearArmar, textoPartes, type Parte } from "../src/engine/ejercicios/armar.js";

const rng = (s: number) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const p = (t: Parte["t"], a: Parte["a"]["n"], b: Parte["a"]["n"], x: Partial<Parte> = {}): Parte => ({ t, a: { n: a }, b: { n: b }, ...x });

describe("armar (pod 4)", () => {
  for (const nivel of [0, 1, 2]) {
    it(`nivel ${nivel}: 2000 sorteos resolubles y deterministas`, () => {
      for (let s = 0; s < 2000; s++) {
        const e = sortearArmar(rng(s), nivel);
        expect(e).toEqual(sortearArmar(rng(s), nivel));
        expect(e.ramas).toBe(nivel === 2 ? 2 : 1);
        expect(evaluarArmar(e, candidatosArmar(e)[0]!)).toBe("correcto");
        expect(candidatosArmar(e).slice(1).map((j) => evaluarArmar(e, j))).not.toContain("correcto");
      }
    });
  }
  it("nivel 1 pide el primer LED al revés", () => expect(sortearArmar(rng(1), 1).ledAlReves).toBe(true));
  it("basura da null", () => {
    const e = sortearArmar(rng(1), 0);
    for (const j of ["", "x", "m:", "m:q,1,2", "m:l,9,1", "m:r,+,0", "m:r,+,0,0", "m:w,+,0,5", "m:s,+,0,2", "m:l,0,1;l,0,1:u", "m:w,+,-:x", "m:" + "w,+,0;".repeat(13)])
      expect(evaluarArmar(e, j), j).toBeNull();
  });
  it("física a 5 V: sin USB mal, corto, sin R se quema, R libre débil", () => {
    const e = sortearArmar(rng(1), 0), bien = textoPartes([p("r", "+", 0, { o: 220 }), p("l", 0, 1), p("w", 1, "-")]);
    expect(evaluarArmar(e, bien + ":u#3")).toBe("correcto");
    expect(evaluarArmar(e, bien)).toBe("mal");
    expect(evaluarArmar(e, "m:w,+,-:u")).toBe("corto");
    expect(evaluarArmar(e, "m:l,+,0;w,0,-:u")).toBe("se quema"); // 5 V sin resistencia: 150 mA
    expect(evaluarArmar(e, textoPartes([p("r", "+", 0, { o: 4700 }), p("l", 0, 1), p("w", 1, "-")]) + ":u")).toBe("mal"); // débil
    expect(evalua([p("r", "+", 0, { o: 220 }), p("l", 0, 1), p("w", 1, "-")]).estado).toBe("encendida"); // 5 V por defecto (470 Ω da 6,4 mA: débil)
    expect(evalua([p("r", "+", 0, { o: 100 }), p("l", 0, 1), p("w", 1, "-")], undefined, 9).estado).toBe("quema");
  });
  it("ramas 2: cada rama su R; compartir R o faltar una es mal", () => {
    const e = sortearArmar(rng(1), 2);
    expect(evaluarArmar(e, "m:r,+,0,220;l,0,2;w,2,-;r,+,3,270;l,3,4;w,4,-:u")).toBe("correcto");
    expect(evaluarArmar(e, "m:r,+,0,220;l,0,1;l,0,2;w,1,-;w,2,-:u")).toBe("mal");
    expect(evaluarArmar(e, "m:r,+,0,220;l,0,2;w,2,-;l,+,4;w,4,-:u")).toBe("se quema");
  });
  it("nivel 1: interruptor abierto no cumple", () => {
    const e = sortearArmar(rng(1), 1);
    expect(evaluarArmar(e, "m:r,+,0,220;l,0,1;s,1,-,0:u")).toBe("mal");
    expect(leerArmar(e, "m:r,+,0,220;l,0,1;s,1,-,1:u")?.usb).toBe(true);
  });
});

describe("armar: zona de luz 10-20 mA (zonaLuz)", () => {
  const una = (ohm: number) => evalua([p("r", "+", 0, { o: ohm }), p("l", 0, 1), p("w", 1, "-")]).estado;
  it("7 mA es débil, 13,6 mA encendida, 25 mA brilla de más y 33 mA quema", () => {
    expect([430, 220, 120, 90].map(una)).toEqual(["debil", "encendida", "fuerte", "quema"]);
    expect(evaluarArmar(sortearArmar(rng(1), 0), "m:r,+,0,120;l,0,1;w,1,-:u")).toBe("mal");
    expect(evaluarArmar(sortearArmar(rng(1), 0), "m:r,+,0,330;l,0,1;w,1,-:u")).toBe("mal");
  });
});
