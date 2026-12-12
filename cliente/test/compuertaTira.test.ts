import { describe, expect, it } from "vitest";
import { colaPrueba } from "../src/retos/compuerta";
import { casosDePagina, indiceCaso, paginaDeCaso, paginas, paginaVisible, textoPagina } from "../src/retos/compuertaTira";

describe("tira de la compuerta en carrusel de 4", () => {
  it("4 casos = 1 página; 8 casos = 2 páginas (A suelto, luego A pulsado)", () => {
    expect(paginas(4)).toBe(1);
    expect(paginas(8)).toBe(2);
    expect(casosDePagina(4, 0)).toEqual([0, 1, 2, 3]);
    expect(casosDePagina(8, 1)).toEqual([4, 5, 6, 7]);
    expect(indiceCaso([true, false, true])).toBe(5);
    expect(paginaDeCaso(indiceCaso([false, true, true]))).toBe(0);
    expect(paginaDeCaso(indiceCaso([true, false, false]))).toBe(1);
    expect(textoPagina(8, 1)).toBe("Casos 5 a 8 de 8");
  });
  it("página a la vista: la del caso en juego o fallido; la última al ganar; la 1.ª al cablear", () => {
    const a = [true, false, false];
    for (const m of ["probar", "pausa", "fallo"]) expect(paginaVisible(8, m, a)).toBe(1);
    expect(paginaVisible(8, "cablear", a)).toBe(0);
    expect(paginaVisible(8, "llegada", null)).toBe(0);
    expect(paginaVisible(8, "hecho", null)).toBe(1);
    expect(paginaVisible(4, "hecho", null)).toBe(0);
  });
  it("al cablear se ve la página que eligió el jugador; en la prueba manda el caso", () => {
    expect(paginaVisible(8, "cablear", null, 1)).toBe(1);
    expect(paginaVisible(8, "asoma", null, 1)).toBe(1);
    expect(paginaVisible(4, "cablear", null, 1)).toBe(0); // con una sola página no hay otra
    expect(paginaVisible(8, "probar", [false, false, true], 1)).toBe(0);
  });
  it("la prueba completa cada página antes de pasar a la siguiente, sin repetir casos", () => {
    for (let s = 0; s < 30; s++) for (const n of [0, 1, 2]) {
      const c = colaPrueba(n), pags = c.map((r) => paginaDeCaso(indiceCaso(r)));
      expect(new Set(c.map(String)).size).toBe(c.length);
      expect(pags).toEqual([...pags].sort());
    }
  });
});
