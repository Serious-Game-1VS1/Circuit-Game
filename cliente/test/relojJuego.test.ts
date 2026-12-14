import { afterEach, describe, expect, it, vi } from "vitest";
import { ahoraJuego, juegoPausado, pasoCuadro, pausarJuego } from "../src/relojJuego";
import { preferenciasSolo } from "../src/perfil";

afterEach(() => { pausarJuego(false); vi.useRealTimers(); });

describe("reloj de la partida", () => {
  it("se detiene mientras la guía está abierta y sigue desde donde quedó", () => {
    vi.useFakeTimers(); vi.setSystemTime(1000);
    const a = ahoraJuego();
    vi.setSystemTime(2000); pausarJuego(true);
    const congelado = ahoraJuego();
    vi.setSystemTime(9000);
    expect(juegoPausado()).toBe(true);
    expect(ahoraJuego()).toBe(congelado);
    pausarJuego(false);
    expect(ahoraJuego()).toBe(congelado); // sin salto al reanudar
    vi.setSystemTime(9500);
    expect(ahoraJuego() - a).toBe(1500); // 1000 antes de pausar + 500 después; los 7000 de pausa no cuentan
  });
  it("paso del cuadro: tiempo real hasta 1 s (móvil lento); un hueco mayor cuenta 1 s; el primero o hacia atrás no cuenta", () => {
    expect(pasoCuadro(1000, 1016)).toBe(16);
    expect(pasoCuadro(1000, 1400)).toBe(400); // a ~2,5 fps el reloj no se retrasa (antes se cortaba a 100)
    expect(pasoCuadro(1000, 2000)).toBe(1000);
    expect(pasoCuadro(1000, 31000)).toBe(1000); // pestaña en segundo plano: sin salto, pero el reloj no se congela
    expect(pasoCuadro(0, 5_000_000)).toBe(0); // primer cuadro
    expect(pasoCuadro(2000, 1000)).toBe(0);
  });
});

describe("preferencias de Jugar solo", () => {
  const alm = (o: Record<string, string>) => ({ getItem: (k: string) => o[k] ?? null });
  it("perfil nuevo: compuerta y bot Fácil", () => {
    expect(preferenciasSolo(alm({}))).toEqual({ dif: "facil", mec: "compuerta" });
    expect(preferenciasSolo(null)).toEqual({ dif: "facil", mec: "compuerta" });
  });
  it("respeta lo guardado; un pod desconocido (o el nivel viejo) vuelve a compuerta", () => {
    expect(preferenciasSolo(alm({ "circuitsync.dificultad": "dificil", "circuitsync.mecanica": "placa" }))).toEqual({ dif: "dificil", mec: "placa" });
    expect(preferenciasSolo(alm({ "circuitsync.mecanica": "freno", "circuitsync.nivelbot": "mixto" })).mec).toBe("compuerta");
  });
});
