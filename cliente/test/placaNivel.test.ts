import { describe, expect, it, vi } from "vitest";
vi.mock("phaser", () => ({ Scene: class {} })); // lógica pura: el motor no corre en Node
import { TableroNave } from "../src/tableroNave";
import { dichoIncidente, gestoMano, META_NOVATO, PASO_NOVATO, pistaNovato, porQue, seQuito, sitioMano } from "../src/retos/placa";
import { cumple } from "../../spike/src/engine/guiaNave";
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
  it("la tormenta que se repite con la nave aprobada no se lee como un fallo", () => {
    expect(dichoIncidente({}, { sinPila: true }, "pasos")).toBe("¡Se cortó la energía!");
    expect(dichoIncidente({}, { sinPila: true }, "aprobada")).toBe("Tormenta: apagón. Tu nave aguanta.");
    expect(dichoIncidente({ sinPila: true }, {}, "aprobada")).toBe("Tormenta: vuelve la energía.");
    expect(dichoIncidente({ sinPila: true }, { sinPila: true }, "aprobada")).toBeNull();
  });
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
  it("el enunciado de Novato cabe en 2 renglones (≤ 74 caracteres)", () => {
    for (const t of Object.values(META_NOVATO)) expect(t.length).toBeLessThanOrEqual(74);
  });
});

describe("placa Novato: la pista no regala la respuesta", () => {
  const PIEZAS = /resistencia|capacitor|diodo|puente|DIODOS|OTROS|serie|paralelo/i;
  const x = { tipo: "falta" as const, hecho: "Falta un diodo.", texto: "Falta el diodo: arrástralo encima del puente.", marca: { piezas: ["C:1"], cables: [2], tiras: ["3I"] }, idea: "diodo" as const };
  it("antes de dos fallos pregunta, sin señalar ni dibujar; después nombra y señala", () => {
    const antes = pistaNovato(x, "nave1", 0, false);
    expect(antes.texto).toMatch(/^¿/);
    expect([antes.idea, antes.marca.piezas, antes.marca.cables]).toEqual([null, [], []]);
    expect(pistaNovato({ ...x, tipo: "serie" }, "nave1", 2, false).texto).toBe("Si un foco se funde, ¿por dónde pasa la corriente del otro?");
    expect(pistaNovato(x, "nave1", 0, true)).toEqual({ texto: x.texto, marca: x.marca, idea: "diodo" });
  });
  it("apagón: ni con dos fallos dice qué poner ni dónde", () => {
    for (const k of [0, 1, 2]) for (const insiste of [false, true]) {
      const r = pistaNovato(x, "nave2", k, insiste);
      expect(r.texto).not.toMatch(PIEZAS);
      expect([r.idea, r.marca.cables, r.marca.tiras]).toEqual([null, [], []]);
    }
    for (const t of [META_NOVATO.nave2!, ...PASO_NOVATO.nave2!]) expect(t).not.toMatch(PIEZAS);
  });
});

describe("placa Novato nivel 1: la mano", () => {
  const x = { armado: false, cableo: false, abierto: false, apagado: false, que: "falta" as const };
  it("un gesto cada vez: poner, cable, nada mientras cablea y probar cuando solo falta el interruptor", () => {
    expect(gestoMano(x)).toBe("poner");
    expect(gestoMano({ ...x, abierto: true })).toBe("poner"); // el interruptor recién puesto entra apagado
    expect(gestoMano({ ...x, armado: true, abierto: true })).toBe("cable");
    expect(gestoMano({ ...x, armado: true, cableo: true, abierto: true })).toBeNull(); // el resto del cableado es suyo
    expect(gestoMano({ ...x, armado: true, cableo: true, abierto: true, apagado: true })).toBe("probar");
    expect(gestoMano({ ...x, armado: true, cableo: true, abierto: true, que: "sola" })).toBe("probar");
    expect(gestoMano({ ...x, armado: true, cableo: true, que: "pedir" })).toBe("probar"); // encendido antes de tiempo: apagar y encender
  });
  it("los sitios que señala no dejan los focos en paralelo y el nivel se completa desde ellos", () => {
    let m = { piezas: [] as { id: string; f: number; c: number; g: boolean }[], cables: [] as [string, string][] };
    for (const id of ["F:1:1", "F:1:2", "S:int:1"]) m = { ...m, piezas: [...m.piezas, { id, ...sitioMano(m, id)!, g: false }] };
    expect(m.piezas.map((q) => [q.f, q.c])).toEqual([[1, 7], [1, 2], [0, 6]]);
    expect(cumple("nave1", 0, m, 9, [])).toBe(true);
    // el cable de la mano (+ → pata libre del interruptor) y el resto, que pone el jugador
    m = { ...m, cables: [["+0", "0,5"], ["1,5", "1,0"], ["2,5", "-0"], ["2,0", "-1"]] };
    expect(cumple("nave1", 2, m, 9, [])).toBe(true);
  });
});
