import { describe, expect, it } from "vitest";
import { leccion, pista } from "../src/lab";
import { rama } from "../../spike/src/engine/placa3";
import { aislar } from "../src/retos/dibujo";
import { guardarRegistro, ultimoAliasTest } from "../src/testAprendizaje";

describe("ronda 6", () => {
  it("las capas HTML no dejan pasar pulsaciones de ratón ni de tacto a Phaser, que escucha en window", () => {
    const capa = new EventTarget(), cortados: string[] = [];
    aislar(capa);
    for (const t of ["mousedown", "touchstart", "mouseup", "touchend"]) {
      const e = new Event(t); e.stopPropagation = () => void cortados.push(t); capa.dispatchEvent(e);
    }
    expect(cortados).toEqual(["mousedown", "touchstart"]); // las sueltas sí llegan: sin puntero pegado
  });
  it("lección 3: la primera pista da la fórmula, dice qué falla y deja el valor para después", () => {
    const l = leccion("resistencia")!, hechas = new Set([0, 1]), m = rama(["R:2200:9", "L:rojo:1"], 0);
    expect(pista(l, hechas, l.inicial, 1)).toMatch(/0,015 A/);
    expect(pista(l, hechas, l.inicial, 1)).not.toMatch(/470/);
    expect(pista(l, hechas, m, 1)).toMatch(/poca corriente.*menor.*0,015 A/);
    expect(pista(l, hechas, m, 2)).not.toMatch(/470/);
    expect(pista(l, hechas, m, 3)).toMatch(/470/);
  });
  it("el test recuerda su alias tras recargar", () => {
    const d = new Map<string, string>(), disco = { getItem: (k: string) => d.get(k) ?? null, setItem: (k: string, v: string) => void d.set(k, v) };
    expect(ultimoAliasTest(disco)).toBe("");
    guardarRegistro({ alias: "Lince", perfil: [], pre: [], fechaPre: "2026-12-05", partidasPre: 0 }, disco);
    expect(ultimoAliasTest(disco)).toBe("Lince");
  });
});
