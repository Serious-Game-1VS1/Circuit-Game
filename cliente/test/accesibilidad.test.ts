import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { duracionReloj, elegirReloj, fijarModoReloj, OPCIONES_RELOJ, modoReloj, quedanSegundos, reiniciarAccesibilidad, relojDeAprender } from "../src/accesibilidad";

let m: Map<string, string>;
beforeEach(() => {
  m = new Map();
  vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) });
  reiniciarAccesibilidad();
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("modo del reloj", () => {
  it("por defecto normal", () => {
    expect(modoReloj()).toBe("normal");
  });

  it("duraciones por nivel y modo en la práctica de APRENDER; el nivel se acota a 0-2", () => {
    relojDeAprender(true);
    expect([0, 1, 2].map(duracionReloj)).toEqual([11000, 14000, 20000]); // ESCLUSA, ALARMA, CABINA
    expect([duracionReloj(-3), duracionReloj(9)]).toEqual([11000, 20000]);
    fijarModoReloj("mas");
    expect([0, 1, 2].map(duracionReloj)).toEqual([22000, 28000, 40000]); // el doble del normal de cada nivel
    fijarModoReloj("sin");
    expect(duracionReloj(1)).toBeNull();
  });

  it("en JUGAR (fuera de APRENDER) siempre el normal de cada nivel, con cualquier modo guardado, sin borrarlo", () => {
    for (const modo of ["normal", "mas", "sin"] as const) {
      fijarModoReloj(modo);
      relojDeAprender(false);
      expect([0, 1, 2].map(duracionReloj)).toEqual([11000, 14000, 20000]);
      expect(modoReloj()).toBe(modo);
    }
    relojDeAprender(true);
    expect(duracionReloj(0)).toBeNull(); // el «sin» guardado vuelve a valer en APRENDER
    reiniciarAccesibilidad();
    expect(duracionReloj(0)).toBe(11000); // por defecto, fuera de APRENDER
  });

  it("persiste en localStorage con la clave circuitsync-reloj", () => {
    fijarModoReloj("sin");
    expect(m.get("circuitsync-reloj")).toBe("sin");
    reiniciarAccesibilidad();
    expect(modoReloj()).toBe("sin");
  });

  it("un valor inválido guardado vale normal", () => {
    m.set("circuitsync-reloj", "rapido");
    expect(modoReloj()).toBe("normal");
    expect(duracionReloj(0)).toBe(11000);
  });

  it("si localStorage lanza, sigue en memoria", () => {
    vi.stubGlobal("localStorage", { getItem: () => { throw new Error("privado"); }, setItem: () => { throw new Error("privado"); } });
    expect(modoReloj()).toBe("normal");
    fijarModoReloj("mas");
    expect(modoReloj()).toBe("mas");
  });

  it("el panel de APRENDER guarda la opción elegida e ignora valores que no son modos", () => {
    relojDeAprender(true);
    expect(OPCIONES_RELOJ.map(([v]) => v)).toEqual(["normal", "mas", "sin"]);
    expect(elegirReloj("mas")).toBe("mas");
    expect(m.get("circuitsync-reloj")).toBe("mas");
    expect(elegirReloj("rapido")).toBe("mas");
    expect(elegirReloj("sin")).toBe("sin");
    expect(duracionReloj(0)).toBeNull();
    expect(elegirReloj("normal")).toBe("normal");
  });

  it("los textos de las opciones dicen la duración real", () => {
    relojDeAprender(true);
    for (const [v, texto] of OPCIONES_RELOJ) {
      elegirReloj(v);
      const ms = [0, 1, 2].map(duracionReloj);
      expect(texto).toContain(ms[0] === null ? "Sin reloj" : `(${ms[0]! / 1000}, ${ms[1]! / 1000} y ${ms[2]! / 1000} s)`);
    }
  });
});

describe("quedanSegundos (aria-valuetext de la nave)", () => {
  it("singular con 1 s y plural en el resto", () => {
    expect([1, 2, 11].map(quedanSegundos)).toEqual(["queda 1 segundo", "quedan unos 2 segundos", "quedan unos 11 segundos"]);
  });
});
