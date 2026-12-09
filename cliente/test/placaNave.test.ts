import { describe, expect, it } from "vitest";
import { FILAS_NAVE, NAVE_REF, ZONAS, esHoyo, zonaTipo } from "../../spike/src/engine/placa3";
import { ALTO3, TODOS, coordHoyo, filaY, hoyoCerca, ranuraPieza, ruta, VACIO } from "../src/placaNave";
import { ALTO3 as ALTO_RUTA } from "../src/placa3";

describe("geometría de la placa de la nave (11 filas)", () => {
  it("cada agujero es válido en el motor y se recupera tocando su centro", () => {
    expect(TODOS).toHaveLength(FILAS_NAVE * 10 + 4 * FILAS_NAVE);
    for (const h of TODOS) { expect(esHoyo(h, FILAS_NAVE)).toBe(true); const { x, y } = coordHoyo(h); expect(hoyoCerca(x, y)).toBe(h); expect(y).toBeLessThan(ALTO3); }
  });
  it("una pieza solo cae en su zona, donde el motor la deja", () => {
    const y = (f: number) => (filaY(f) + filaY(f + 1)) / 2;
    for (const p of NAVE_REF.nave3.piezas) {
      const z = ZONAS[zonaTipo(p.id)]!;
      expect(ranuraPieza(VACIO, p.id, 250, y(z.f0), 3)?.f).toBe(z.f0);
      for (const otra of ZONAS) if (otra !== z) expect(ranuraPieza(VACIO, p.id, 250, y(otra.f0), 3)).toBeNull();
      expect(ranuraPieza(VACIO, p.id, 250, y(z.f0), zonaTipo(p.id))).toBeNull(); // zona todavía cerrada
    }
  });
  it("Experto (sin zonas): cualquier pieza cae en cualquier par de filas, también entre dos zonas", () => {
    const y = (f: number) => (filaY(f) + filaY(f + 1)) / 2;
    for (const p of NAVE_REF.nave3.piezas) for (const f of [0, 2, 5, 7, 9]) expect(ranuraPieza(VACIO, p.id, 250, y(f))?.f).toBe(f);
  });
  it("los cables de la referencia tienen ruta dentro de la placa y la placa clásica no cambia", () => {
    NAVE_REF.nave3.cables.forEach(([a, b], i) => { for (const q of ruta(a, b, NAVE_REF.nave3, i)) { expect(q.y).toBeGreaterThanOrEqual(0); expect(q.y).toBeLessThanOrEqual(ALTO3); } });
    expect(ALTO_RUTA).toBe(248);
  });
});
