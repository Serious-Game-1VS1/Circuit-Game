import { describe, expect, it } from "vitest";
import { ANG_MAX, ANG_MIN, angDe, giro, limitar, miliamperios, pasoDe, sostener, zonaDe, type Sostener } from "../src/perilla";

describe("perilla del potenciómetro", () => {
  it("el ángulo y el paso son inversos y se limitan al recorrido", () => {
    for (let p = 0; p <= 20; p++) expect(pasoDe(angDe(p))).toBe(p);
    expect([pasoDe(ANG_MIN), pasoDe(ANG_MAX), limitar(500), limitar(-500)]).toEqual([0, 20, ANG_MAX, ANG_MIN]);
  });
  it("giro: el camino corto, también al cruzar los 180°", () => {
    expect([giro(10, 40), giro(40, 10), giro(170, -170), giro(-170, 170)]).toEqual([30, -30, 20, -20]);
  });
  it("más resistencia = menos corriente; poco → verde → rojo → quema al bajar la resistencia", () => {
    for (const v of [6, 9, 12]) {
      const mA = Array.from({ length: 21 }, (_, p) => miliamperios(v, p));
      expect(mA).toEqual([...mA].sort((a, b) => b - a));
      const zonas = Array.from({ length: 21 }, (_, p) => zonaDe(v, p)), orden = ["se quema", "demasiado", "correcto", "poco"];
      expect(zonas[0]).toBe("se quema");
      expect(zonas.includes("correcto")).toBe(true);
      expect(zonas.map((z) => orden.indexOf(z))).toEqual([...zonas.map((z) => orden.indexOf(z))].sort((a, b) => a - b));
    }
  });
  it("verde sostenido ~1 s cierra; salir del verde reinicia; la quema cierra a los 0,4 s", () => {
    let s: Sostener | null = null;
    s = sostener(s, "correcto", 0).estado;
    expect(sostener(s, "correcto", 900).cerrar).toBe(false);
    expect(sostener(s, "correcto", 1000).cerrar).toBe(true);
    s = sostener(s, "demasiado", 950).estado; // sale del verde
    expect(sostener(s, "correcto", 1200).cerrar).toBe(false);
    expect(sostener(null, "se quema", 0).cerrar).toBe(false);
    expect(sostener({ zona: "se quema", desde: 0 }, "se quema", 400).cerrar).toBe(true);
    expect(sostener(null, "poco", 0).cerrar).toBe(false);
  });
});
