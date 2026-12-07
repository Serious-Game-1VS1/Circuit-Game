import { describe, expect, it } from "vitest";
import { mulberry32 } from "../src/engine/generador";
import { candidatosMedir, evaluarMedir, leerMedir, medirCadena, sortearMedir, type EjMedir } from "../src/engine/ejercicios/medir";

const base: EjMedir = { tipo: "medir", nivel: 1, v: 5, cadena: ["pila", "sw", "r220", "led", "cable"], falla: "interruptor" };
const cable: EjMedir = { ...base, falla: "cable" };
const tension = (x: EjMedir, p: string) => medirCadena(x, p, "tension");
describe("medir", () => {
  it("interruptor abierto: todo el voltaje entre sus patas, nada en R ni LED", () => {
    expect(tension(base, "sw.a~sw.b")).toEqual({ voltios: 5 });
    expect(tension(base, "sw.b~sw.a")).toEqual({ voltios: -5 });
    expect(tension(base, "r220.a~r220.b")).toEqual({ voltios: 0 });
    expect(tension(base, "led.a~led.b")).toEqual({ voltios: 0 });
    expect(tension(base, "0~4")).toEqual({ voltios: 5 }); // bornes de la pila
    expect(tension(base, "pila.a~pila.b")).toEqual({ voltios: 5 });
  });
  it("cable roto: la tensión cae entre sus extremos y la continuidad da OL", () => {
    expect(tension(cable, "cable.a~cable.b")).toEqual({ voltios: 5 });
    expect(tension(cable, "sw.a~sw.b")).toEqual({ voltios: 0 });
    expect(medirCadena(cable, "cable.a~cable.b", "continuidad")).toEqual({ pasa: false });
  });
  it("continuidad: el interruptor abierto no pasa, el cable sano sí, R y LED no suenan", () => {
    expect(medirCadena(base, "sw.a~sw.b", "continuidad")).toEqual({ pasa: false });
    expect(medirCadena(base, "cable.a~cable.b", "continuidad")).toEqual({ pasa: true });
    expect(medirCadena(base, "r220.a~r220.b", "continuidad")).toEqual({ pasa: false });
    expect(medirCadena(base, "1~1", "continuidad")).toEqual({ pasa: true });
  });
  it("puntos inválidos dan null", () => {
    for (const p of ["", "1", "1~2~3", "9~1", "x~y", "foo.a~sw.b", "sw.c~sw.a", "-1~2"]) expect(tension(base, p), p).toBeNull();
  });
  it("jugada: parseo y veredicto", () => {
    expect(leerMedir("x:sw#3")).toBe("interruptor");
    for (const j of ["", "x:", "x:led", "sw", "x:sw ", "x:cable:1"]) expect(leerMedir(j), j).toBeNull();
    expect(evaluarMedir(base, "x:sw")).toBe("correcto");
    expect(evaluarMedir(base, "x:cable")).toBe("mal");
    expect(evaluarMedir(base, "basura")).toBeNull();
  });
  it("2000 sorteos por nivel: resolubles, deterministas, la falla existe en la cadena", () => {
    for (const nivel of [0, 1, 2]) for (let s = 1; s <= 2000; s++) {
      const x = sortearMedir(mulberry32(s), nivel);
      expect(sortearMedir(mulberry32(s), nivel)).toEqual(x);
      expect(x.cadena[0]).toBe("pila");
      expect(x.cadena.includes(x.falla === "cable" ? "cable" : "sw")).toBe(true);
      expect(new Set(x.cadena).size).toBe(x.cadena.length);
      const { falla: _, ...visto } = x;
      expect(candidatosMedir(visto).some((j) => evaluarMedir(x, j) === "correcto")).toBe(true);
    }
  });
});
