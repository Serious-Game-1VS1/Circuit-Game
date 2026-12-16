import { describe, expect, it } from "vitest";
import { sortearVoltajeTecnico } from "../../spike/src/engine/ejercicios";
import { mulberry32 } from "../../spike/src/engine/generador";
import { gestoPila, toqueDial, toqueGaveta, toquePunta } from "../src/retos/voltaje";
import * as VT from "../src/retos/voltajeTecnico";

describe("voltaje, prueba 15-dic: puntas sobre el portapilas, dial y pila al revés", () => {
  it("la punta apoyada bajo una pila se coge aunque el dedo caiga un poco encima; el cuerpo de la pila sigue siendo de la pila", () => {
    const tec = { x: 166, y: 74, ang: 0 }; // Técnico, contacto C1; pilas hasta y 56
    expect(toquePunta(tec, 30, { x: 166, y: 63 }, 17)).toBeLessThan(26); // antes: sacaba la pila
    expect(toquePunta(tec, 30, { x: 170, y: 45 }, 17)).toBe(Infinity);
    const nov = { x: 183, y: 243, ang: -27 }; // Novato, contacto C1; pilas hasta y 232
    expect(toquePunta(nov, 44, { x: 175, y: 236 }, 12)).toBeLessThan(30); // antes: Infinity (detrás del metal)
    expect(toquePunta(nov, 44, { x: 183, y: 222 }, 12)).toBe(Infinity);
  });
  it("el dial cambia solo tocando la rueda o un rótulo, no el lateral del multímetro", () => {
    const ROT = { V: [24, 209], off: [53, 198], A: [83, 209] } as Record<"V" | "off" | "A", [number, number]>, C = [53, 226] as const;
    expect(toqueDial({ x: 92, y: 240 }, ROT, C, 20)).toBeNull();
    expect(toqueDial({ x: 12, y: 250 }, ROT, C, 20)).toBeNull();
    expect(toqueDial({ x: 84, y: 211 }, ROT, C, 20)).toBe("A");
    expect(toqueDial({ x: 53, y: 226 }, ROT, C, 20)).toBe("off");
    expect(toqueDial({ x: 40, y: 224 }, ROT, C, 20)).toBe("V");
  });
  it("Técnico N2: con una pila girada, el «−» del multímetro se explica por la pila, no por las puntas", () => {
    const e = sortearVoltajeTecnico(mulberry32(3), 1), E = VT.nuevoEstado(e), k = e.n2.pilas[0]!;
    E.slots[k] = { t: "pila", s: -1 }; E.toco = true;
    Object.assign(E, { modo: "V", sonda: { r: ["S+", "C1", "C2", "C3"][k], k: ["C1", "C2", "C3", "S-"][k] } });
    const r = VT.medicion(e, E);
    expect(r.lect!).toBeLessThan(-1.5);
    expect(VT.diagnostico(e, E, r)).toBe("reves");
  });
  it("auditoría táctil: en la gaveta un toque con el pulgar rodando cuenta como toque; un arrastre hasta el banco, no", () => {
    expect(toqueGaveta(10, 598, 552)).toBe(true); // el caso del informe: 10 px de recorrido
    expect(toqueGaveta(40, 600, 552)).toBe(true); // arrastre largo que acaba sobre la gaveta
    expect(toqueGaveta(200, 400, 552)).toBe(false);
  });
  it("auditoría táctil: la pila se gira con un toque (aunque tiemble) y se saca con cualquier arrastre, sin zona muda", () => {
    expect(gestoPila(3, false)).toBe("gira");
    expect(gestoPila(14, false)).toBe("gira"); // arrastre corto dentro de su lugar
    expect(gestoPila(14, true)).toBe("saca");
    expect(gestoPila(30, false)).toBe("saca");
  });
  it("auditoría táctil: cada rótulo del dial acepta el dedo a 22 (44 px), sin tragarse el lateral", () => {
    const ROT = { V: [33, 252], off: [62, 238], A: [95, 252] } as Record<"V" | "off" | "A", [number, number]>, C = [64, 264] as const; // Novato
    expect(toqueDial({ x: 14, y: 246 }, ROT, C, 24)).toBe("V");
    expect(toqueDial({ x: 110, y: 290 }, ROT, C, 24)).toBeNull();
  });
});
