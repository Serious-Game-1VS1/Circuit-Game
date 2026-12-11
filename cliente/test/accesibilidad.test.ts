import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { alCambiarReloj, duracionReloj, elegirReloj, fijarModoReloj, OPCIONES_RELOJ, modoReloj, quedanSegundos, reiniciarAccesibilidad, relojDeAprender, siguienteModoReloj } from "../src/accesibilidad";

let m: Map<string, string>;
beforeEach(() => {
  m = new Map();
  vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) });
  reiniciarAccesibilidad();
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("modo del reloj", () => {
  it("por defecto normal y cicla normal → mas → sin → normal", () => {
    expect(modoReloj()).toBe("normal");
    expect([siguienteModoReloj(), siguienteModoReloj(), siguienteModoReloj()]).toEqual(["mas", "sin", "normal"]);
  });

  it("duraciones por nivel y modo en la práctica de APRENDER; el nivel se acota a 0-2", () => {
    relojDeAprender(true);
    expect([0, 1, 2].map(duracionReloj)).toEqual([11000, 11000, 11000]);
    expect([duracionReloj(-3), duracionReloj(9)]).toEqual([11000, 11000]);
    fijarModoReloj("mas");
    expect([0, 1, 2].map(duracionReloj)).toEqual([22000, 22000, 22000]);
    fijarModoReloj("sin");
    expect(duracionReloj(1)).toBeNull();
  });

  it("en JUGAR (fuera de APRENDER) siempre 11 s, con cualquier modo guardado, sin borrarlo", () => {
    for (const modo of ["normal", "mas", "sin"] as const) {
      fijarModoReloj(modo);
      relojDeAprender(false);
      expect([0, 1, 2].map(duracionReloj)).toEqual([11000, 11000, 11000]);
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
    expect(siguienteModoReloj()).toBe("mas");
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
      const ms = duracionReloj(0);
      expect(texto).toContain(ms === null ? "Sin reloj" : `(${ms / 1000} s)`);
    }
  });

  it("avisa a los suscriptores, uno roto no corta a los demás, y se cancela", () => {
    const a = vi.fn(), b = vi.fn();
    alCambiarReloj(() => { throw new Error("roto"); });
    const quitar = alCambiarReloj(a); alCambiarReloj(b);
    siguienteModoReloj();
    expect([a.mock.calls.length, b.mock.calls.length]).toEqual([1, 1]);
    quitar();
    fijarModoReloj("normal");
    expect([a.mock.calls.length, b.mock.calls.length]).toEqual([1, 2]);
  });
});

describe("quedanSegundos (aria-valuetext de la nave)", () => {
  it("singular con 1 s y plural en el resto", () => {
    expect([1, 2, 11].map(quedanSegundos)).toEqual(["queda 1 segundo", "quedan unos 2 segundos", "quedan unos 11 segundos"]);
  });
});
