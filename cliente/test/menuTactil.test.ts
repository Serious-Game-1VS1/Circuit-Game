import { describe, expect, it } from "vitest";
import { ALIAS, ALTO_MIN, TOQUE, zonaToque, ANCHO, BAJO, CELDA, FLECHA, GEOM, girar, LADO, MAS, MINI, paginar, SEP_MIN, SIN_ALIAS, tarjetaSala, VOLVER, type Franja } from "../src/menuTactil";

const franjas = (p: unknown): Franja[] => Object.values(p as Record<string, Franja | readonly Franja[]>).flat();

describe("menú táctil: geometría", () => {
  for (const [nombre, panel] of Object.entries(GEOM)) {
    it(`${nombre}: objetivos ≥ ${ALTO_MIN} px, ≥ ${SEP_MIN} px de aire, dentro del lienzo`, () => {
      const todas = [...franjas(panel), VOLVER, ...(SIN_ALIAS.includes(nombre) || nombre === "modos" ? [] : [ALIAS])].filter((x) => !(nombre === "modos" && x === VOLVER)).sort((a, b) => a.y - b.y);
      for (const x of todas) expect(x.h).toBeGreaterThanOrEqual(ALTO_MIN);
      for (let i = 1; i < todas.length; i++) expect(todas[i]!.y - (todas[i - 1]!.y + todas[i - 1]!.h)).toBeGreaterThanOrEqual(SEP_MIN);
      expect(Math.max(...todas.map((x) => x.y + x.h))).toBeLessThanOrEqual(BAJO);
    });
  }
  it("el alias de los paneles de JUGAR cabe sobre la primera franja (modos incluido)", () => {
    expect(GEOM.modos.solo.y - (ALIAS.y + ALIAS.h)).toBeGreaterThanOrEqual(SEP_MIN);
  });
  it("las celdas y flechas horizontales miden ≥ 50 px", () => {
    expect(Math.min(CELDA, FLECHA, LADO, ANCHO - 2 * (FLECHA + SEP_MIN))).toBeGreaterThanOrEqual(ALTO_MIN);
  });
});

describe("menú táctil: listas", () => {
  it("paginar rodea hacia los dos lados y nunca queda vacía", () => {
    const l = [1, 2, 3, 4, 5, 6];
    expect(paginar(l, 0)).toEqual({ items: [1, 2, 3, 4], pagina: 0, total: 2 });
    expect(paginar(l, 1).items).toEqual([5, 6]);
    expect(paginar(l, 2).pagina).toBe(0); // MÁS en la última vuelve a la primera
    expect(paginar(l, -1).pagina).toBe(1); // ANTES en la primera va a la última
    expect(paginar([], 3)).toEqual({ items: [], pagina: 0, total: 1 });
  });
  it("girar es circular", () => {
    expect(girar(0, -1, 6)).toBe(5);
    expect(girar(5, 1, 6)).toBe(0);
  });
  it("la tarjeta de sala separa código y pod", () => {
    expect(tarjetaSala({ codigo: "K7M2QX", mecanica: "placa", modo: "experto", jugadores: 1, max: 2, estado: "esperando" })).toEqual({ titulo: "K7M2QX", sub: "PLACA EXPERTO · 1/2" });
    expect(tarjetaSala({ codigo: "T4ZP9B", mecanica: "compuerta", jugadores: 0, max: 2, estado: "esperando" }).sub).toBe("COMPUERTA · 0/2");
  });
});

describe("zona táctil mínima", () => {
  it("con 553 px de alto (k = 0,864) toda zona mide ≥ 44 px reales y no encoge las grandes", () => {
    expect(TOQUE * (553 / 640)).toBeGreaterThanOrEqual(44);
    expect(zonaToque(44)).toBe(TOQUE);
    expect(zonaToque(56)).toBe(56);
  });
});

describe("botón ⋯ y mini panel (PRIVACIDAD / INTRO)", () => {
  const [a, b] = MINI.filas, zona = (x: number, y: number, l: number) => ({ x0: x - l / 2, x1: x + l / 2, y0: y - l / 2, y1: y + l / 2 });
  it("filas ≥ 52 px, ≥ 6 px entre ellas, dentro del marco y del lienzo 360×640", () => {
    expect(a.h).toBeGreaterThanOrEqual(TOQUE); expect(b.h).toBeGreaterThanOrEqual(TOQUE);
    expect(b.y - (a.y + a.h)).toBeGreaterThanOrEqual(SEP_MIN);
    expect(a.y).toBeGreaterThanOrEqual(MINI.fondo.y); expect(b.y + b.h).toBeLessThanOrEqual(MINI.fondo.y + MINI.fondo.h);
    expect(MINI.x - 8).toBeGreaterThanOrEqual(0); expect(MINI.x + MINI.w + 8).toBeLessThanOrEqual(360); expect(MINI.fondo.y + MINI.fondo.h).toBeLessThanOrEqual(BAJO);
  });
  it("no tapa la placa del título (acaba en y 123) y la zona del ⋯ (≥ 52) no pisa la del altavoz (x 310, y 26)", () => {
    expect(MINI.fondo.y).toBeGreaterThanOrEqual(123);
    const mas = zona(MAS.x, MAS.y, zonaToque(44)), alt = zona(310, 26, zonaToque(44));
    expect(mas.x1).toBeLessThanOrEqual(alt.x0); expect(mas.x0).toBeGreaterThanOrEqual(0); expect(mas.y0).toBeGreaterThanOrEqual(0);
  });
});
