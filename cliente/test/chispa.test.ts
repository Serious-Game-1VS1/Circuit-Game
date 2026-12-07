import { describe, expect, it, vi } from "vitest";
vi.mock("phaser", () => ({ Scene: class {} })); // lógica pura: el motor no corre en Node
import { CELDAS, mensajesMenu, pixeles, type Expresion } from "../src/chispa";
import { CONSEJOS } from "../src/vista";

describe("chispa: mensajes del menú", () => {
  const nuevo = { xp: 0, partidas: 0, tutoriales: [] as string[] };
  it("novato: solo el consejo del día (el saludo ya lo da la bienvenida)", () => {
    const m = mensajesMenu(nuevo, 10, 3);
    expect(m[0]!.texto).toBe(CONSEJOS[3]);
  });
  it("el consejo rota por día (también con día negativo) y con tutoriales hay felicitación", () => {
    expect(mensajesMenu({ ...nuevo, xp: 5 }, 10, CONSEJOS.length + 1)[0]!.texto).toBe(CONSEJOS[1]);
    expect(mensajesMenu({ ...nuevo, xp: 5 }, 10, -1)[0]!.texto).toBe(CONSEJOS[CONSEJOS.length - 1]);
    const m = mensajesMenu({ ...nuevo, xp: 5, tutoriales: ["a", "b"] }, 10, 0);
    expect(m.at(-1)).toEqual({ texto: "¡Bien! Ya llevas 2 de 10 lecciones.", expr: "feliz" });
    expect(mensajesMenu({ ...nuevo, xp: 5, tutoriales: Array(10).fill("x") }, 10, 0).at(-1)!.texto).toMatch(/Ruta Protoboard/);
  });
});

describe("chispa: dibujo", () => {
  it("cada expresión cabe en la cuadrícula y el parpadeo cambia los ojos", () => {
    for (const e of ["normal", "feliz", "preocupada", "senalando"] as Expresion[])
      for (const [x, y, w, h] of pixeles(e)) { expect(x).toBeGreaterThanOrEqual(0); expect(y).toBeGreaterThanOrEqual(0); expect(x + w).toBeLessThanOrEqual(CELDAS); expect(y + h).toBeLessThanOrEqual(CELDAS); }
    expect(pixeles("normal", true)).not.toEqual(pixeles("normal"));
    expect(pixeles("senalando")).not.toEqual(pixeles("normal"));
  });
});

import { duracionNotif } from "../src/chispa";
describe("duracionNotif", () => {
  it("entre 4 y 6 s según la longitud", () => {
    expect(duracionNotif("Hola")).toBe(4000);
    expect(duracionNotif("x".repeat(60))).toBe(5200);
    expect(duracionNotif("x".repeat(200))).toBe(6000);
  });
});
