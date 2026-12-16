import { describe, expect, it } from "vitest";
import { ENTRADA, FILAS_NAVE, NAVE_REF, ZONAS, esHoyo, zonaTipo } from "../../spike/src/engine/placa3";
import { ALTO3, CANAL, TODOS, coordHoyo, filaY, hoyoCerca, hoyosPara, piezaEn3, porQueNoCabe, pruebaNave, ranuraPieza, ruta, sobrePuente, VACIO } from "../src/placaNave";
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

describe("placa sin botón CHECK (14-dic)", () => {
  const y = (f: number) => (filaY(f) + filaY(f + 1)) / 2, x = coordHoyo("0,2").x;
  it("el rechazo dice por qué no cabe y dónde sí", () => {
    expect(porQueNoCabe(VACIO, "C:cap:1", x, y(0), 3)).toBe("El capacitor va en la zona EMERGENCIA.");
    expect(porQueNoCabe(VACIO, "F:foco:1", x, y(5), 1)).toMatch(/^Esa zona se abre en otro nivel\. El foco va en la zona LUCES\.$/);
    expect(porQueNoCabe(VACIO, "F:foco:1", CANAL, y(0), 1)).toMatch(/centro/);
    expect(porQueNoCabe(VACIO, "F:foco:1", 10, y(0), 1)).toMatch(/barras/);
    const lleno = { piezas: [0, 1, 2, 3, 4].map((c) => ({ id: `R:${c}:1`, f: 0, c, g: false })), cables: [] };
    expect(ranuraPieza(lleno, "F:foco:1", x, y(0), 1)).toBeNull();
    expect(porQueNoCabe(lleno, "F:foco:1", x, y(0), 1)).toMatch(/^Ese hueco está ocupado/);
    expect(porQueNoCabe(VACIO, "R:220:1", x, y(3), 2)).toMatch(/entrada de la zona/); // fila 3: tira de entrada de EMERGENCIA
  });
  it("los agujeros marcados son justo donde el motor deja poner la pieza", () => {
    const hs = hoyosPara(VACIO, "F:foco:1", 1);
    expect([...hs].every((h) => Number(h.split(",")[0]) <= 2)).toBe(true); // solo LUCES
    expect(hs.size).toBe(30);
    expect(hoyosPara(VACIO, "C:cap:1", 1).size).toBe(0); // su zona aún no abre
  });
  it("la prueba empieza sola si el paso ya funciona; si fallaría, solo al encender; a medias, solo se explica", () => {
    expect(pruebaNave(true, "listo")).toBe("sola");
    expect(pruebaNave(true, "serie")).toBe("pedir");
    expect(pruebaNave(true, "fuga", false)).toBe("falta"); // paso del diodo sin diodo: falta una pieza
    expect(pruebaNave(true, "pataSuelta")).toBe("falta");
    expect(pruebaNave(false, "listo")).toBe("falta"); // paso sin prueba
  });
});

describe("tocar el puente que late (Novato, 14-dic)", () => {
  it("el toque sobre el puente o sus agujeros cuenta; una columna al lado, no", () => {
    const k = ENTRADA[1].puente, [a, b] = k.map(coordHoyo);
    expect(sobrePuente(k, a!.x, (a!.y + b!.y) / 2)).toBe(true);
    expect(sobrePuente(k, b!.x + 4, b!.y + 6)).toBe(true);
    expect(sobrePuente(k, a!.x + 40, a!.y)).toBe(false);
    expect(sobrePuente(ENTRADA[2].puente, a!.x, a!.y)).toBe(false);
  });
});

describe("placa táctil (auditoría 15-dic)", () => {
  const m = { piezas: [{ id: "F:foco:1", f: 0, c: 1, g: false }, { id: "S:int:1", f: 0, c: 2, g: false }], cables: [] };
  const x = (c: number) => coordHoyo(`0,${c}`).x, cy = (filaY(0) + filaY(1)) / 2;
  it("la pieza puesta se acierta con el dedo: zona de ≥ 44 px en pantalla (49 de tablero), también sobre sus patas", () => {
    expect(piezaEn3(m, x(1), cy)?.id).toBe("F:foco:1");
    expect(piezaEn3(m, x(1), filaY(0) - 8)?.id).toBe("F:foco:1"); // 12 px sobre el centro y más: antes nacía un cable
    expect(piezaEn3(m, x(1) - 24, filaY(1) + 8)?.id).toBe("F:foco:1");
    expect(piezaEn3(m, x(1), filaY(1) + 20)).toBeNull(); // la fila de abajo ya es otra cosa
  });
  it("la zona de la pieza mide 54 × 53 de tablero: ≥ 44 px en pantalla hasta la escala 0,84 (boceto táctil 16-dic)", () => {
    const solo = { piezas: [m.piezas[0]!], cables: [] };
    expect(54 * 0.84).toBeGreaterThanOrEqual(44);
    expect(piezaEn3(solo, x(1) + 27, cy)?.id).toBe("F:foco:1");
    expect(piezaEn3(solo, x(1) - 27, cy)?.id).toBe("F:foco:1");
    expect(piezaEn3(solo, x(1), filaY(0) - 10)?.id).toBe("F:foco:1");
    expect(piezaEn3(solo, x(1), filaY(1) + 10)?.id).toBe("F:foco:1");
  });
  it("entre dos piezas vecinas gana la más cercana, y no se cruza el canal", () => {
    expect(piezaEn3(m, x(1) + 12, cy)?.id).toBe("F:foco:1");
    expect(piezaEn3(m, x(2) - 12, cy)?.id).toBe("S:int:1");
    expect(piezaEn3({ piezas: [{ id: "F:foco:1", f: 0, c: 4, g: false }], cables: [] }, CANAL + 1, cy)).toBeNull();
  });
});
