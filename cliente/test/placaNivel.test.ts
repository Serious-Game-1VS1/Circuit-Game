import { describe, expect, it, vi } from "vitest";
vi.mock("phaser", () => ({ Scene: class {} })); // lógica pura: el motor no corre en Node
import { TableroNave } from "../src/tableroNave";
import { MAS_NOVATO, META_NOVATO, porQue, seQuito } from "../src/retos/placa";
import { elegirPista } from "../src/retos/marco";

describe("placa: lo de un nivel no pasa al siguiente (prueba 15-dic)", () => {
  const tablero = () => ({ quemadas: new Set(["L:rojo:1"]), cerrados: new Set(["S:int:1"]), elegida: "R:220:1", sel: "L:rojo:1" });
  it("el LED quemado del nivel perdido por tiempo no llega quemado al siguiente; tampoco los interruptores", () => {
    const t = tablero();
    TableroNave.prototype.nuevoNivel.call(t as unknown as TableroNave, false);
    expect([t.quemadas.size, t.cerrados.size, t.elegida, t.sel]).toEqual([0, 0, null, null]);
  });
  it("con la placa aprobada (sigue) los interruptores quedan como estaban, lo quemado no", () => {
    const t = tablero();
    TableroNave.prototype.nuevoNivel.call(t as unknown as TableroNave, true);
    expect([t.quemadas.size, [...t.cerrados]]).toEqual([0, ["S:int:1"]]);
  });
});

describe("placa: textos", () => {
  it("LED quemado con la resistencia puesta en paralelo: no dice que falta la resistencia", () => {
    expect(porQue("L:rojo:1", 5, true).causa).toMatch(/no está en su camino/);
    expect(porQue("L:rojo:1", 5).causa).toMatch(/Le falta una resistencia/);
    expect(porQue("L:rojo:1", 0.05, true).causa).toMatch(/frene más/); // R en serie pero chica
  });
  it("Técnico: tras el diagnóstico el taller pide pista(2) y luego pista(3); pista(1) nunca (por eso la idea con dibujo va en n ≤ 2)", () => {
    const pedidas: number[] = [], pista = (n: number) => (pedidas.push(n), n <= 2 ? "idea" : "cuenta");
    let r = { momento: "", k: 0, texto: "" };
    const textos = [1, 2, 3, 4].map(() => (r = elegirPista(r, "Los focos van en serie.", pista)).texto);
    expect(textos).toEqual(["Los focos van en serie.", "idea", "cuenta", "Los focos van en serie."]);
    expect(pedidas).not.toContain(1);
  });
});

describe("placa: tira de arriba (boceto táctil 16-dic)", () => {
  const m0 = { piezas: [{ id: "L:rojo:1", f: 3, c: 6, g: false }], cables: [["3,6", "+4"] as [string, string]] };
  it("DESHACER se ofrece solo tras quitar una pieza o un cable, no al poner, mover ni girar", () => {
    expect(seQuito(m0, { ...m0, piezas: [] })).toBe(true);
    expect(seQuito(m0, { ...m0, cables: [] })).toBe(true);
    expect(seQuito(m0, { piezas: [...m0.piezas, { id: "R:220:1", f: 5, c: 6, g: false }], cables: [...m0.cables, ["3,7", "-2"]] })).toBe(false);
    expect(seQuito(m0, { ...m0, piezas: [{ ...m0.piezas[0]!, c: 7 }] })).toBe(false);
    expect(seQuito(m0, { ...m0, piezas: [{ ...m0.piezas[0]!, g: true }] })).toBe(false);
  });
  it("el enunciado de Novato 2 cabe en 2 renglones y su «?» en 3 renglones de 11 px (≤ 120 caracteres)", () => {
    expect(META_NOVATO.nave2!.length).toBeLessThanOrEqual(74);
    expect(MAS_NOVATO.nave2!.length).toBeLessThanOrEqual(120);
  });
});
