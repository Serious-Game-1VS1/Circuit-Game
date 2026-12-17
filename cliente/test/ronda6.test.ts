// @ts-ignore el proyecto no trae @types/node (como en paleta.test.ts)
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { leccion, pista } from "../src/lab";
import { rama } from "../../spike/src/engine/placa3";
import { aislar, cierraAlTocar } from "../src/retos/dibujo";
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
  it("tocar un cartel, también el que se va solo, lo cierra y no pasa a lo de debajo (17-dic: elegía el cable o volteaba la pila)", () => {
    const c = { hidden: false, onclick: null as null | (() => void), style: { pointerEvents: "none" } };
    let avisos = 0;
    cierraAlTocar(c); // «NIVEL 2 DE 3»: sin `alCerrar`
    expect(c.style.pointerEvents).toBe("auto"); // el toque es del cartel: no llega al tablero ni a la escena
    c.onclick!();
    expect(c.hidden).toBe(true);
    c.hidden = false;
    cierraAlTocar(c, () => avisos++); // el fijo avisa al taller (nivel superado: despacha ya)
    c.onclick!();
    expect([c.hidden, avisos]).toEqual([true, 1]);
    // y la hoja de estilos no lo deshace: ningún cartel vuelve a dejar pasar el toque
    const css: string = readFileSync(new URL("../src/retos/retos.css", import.meta.url), "utf8");
    expect(css).toMatch(/\.retos \.cartel\{[^}]*pointer-events:auto/);
    expect(css).not.toMatch(/\.cartel[^{}]*\{[^}]*pointer-events:none/);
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
