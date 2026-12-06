import { describe, expect, it } from "vitest";
import { decodificar } from "../../spike/src/engine/placa3";
import { idPintada, PINTABLE } from "../../spike/src/engine/pintada";
import { bandasDe } from "../src/colores";
import { enGaveta, renombrar3 } from "../src/placa3";
import { etiquetaColor, ohmiosDePintura, pinturaDe, PINTURA_INICIAL, pintarBanda, textoPintada } from "../src/pintada";
import { aPixel } from "../src/vista";

const ops = ["L:rojo:1", "R:470:1", PINTABLE];
const placa = (ohms: number) => decodificar(`${idPintada(ohms)}@0,0;L:rojo:1@1,1|+0>0,4;2,4>-0`, ops)!;
const abierta = decodificar(`${idPintada(470)}@0,0;L:rojo:1@1,1|`, ops)!;

describe("pintura: las 3 bandas y la tabla", () => {
  it("la inicial es 1 kΩ y pintar cambia solo la banda elegida", () => {
    expect(ohmiosDePintura(PINTURA_INICIAL)).toBe(1000);
    const p = pintarBanda(PINTURA_INICIAL, 0, "amarillo");
    expect(p).toEqual(["amarillo", "negro", "rojo"]);
    expect(PINTURA_INICIAL).toEqual(["marrón", "negro", "rojo"]); // no se modifica
    expect(ohmiosDePintura(pintarBanda(pintarBanda(pintarBanda(PINTURA_INICIAL, 0, "amarillo"), 1, "violeta"), 2, "marrón"))).toBe(470);
  });
  it("un color que no sirve en la banda no pinta (1.ª cifra negra, multiplicador ≥ amarillo)", () => {
    expect(pintarBanda(PINTURA_INICIAL, 0, "negro")).toBe(PINTURA_INICIAL);
    expect(pintarBanda(PINTURA_INICIAL, 2, "amarillo")).toBe(PINTURA_INICIAL);
    expect(pintarBanda(PINTURA_INICIAL, 2, "naranja")).toEqual(["marrón", "negro", "naranja"]);
  });
  it("la tabla dice cifra o multiplicador según la banda y «-» donde no se usa", () => {
    expect([etiquetaColor(0, "verde"), etiquetaColor(1, "negro"), etiquetaColor(2, "rojo"), etiquetaColor(2, "naranja")]).toEqual(["5", "0", "×100", "×1k"]);
    expect([etiquetaColor(0, "negro"), etiquetaColor(2, "verde")]).toEqual(["-", "-"]);
  });
  it("la pieza pintada se dibuja con sus 3 bandas y la 4.ª plata; sale de la gaveta cuando ya está puesta", () => {
    expect(bandasDe("R:470:9")).toEqual(["amarillo", "violeta", "marrón", "plata"]);
    expect(bandasDe("R:470:1")).toEqual(["amarillo", "violeta", "marrón", "plata"]); // las del catálogo también: serie E12
    expect(pinturaDe(2200)).toEqual(["rojo", "rojo", "rojo"]);
    expect(enGaveta(ops, { piezas: [], cables: [] }, "R")).toEqual(["R:470:1", PINTABLE]);
    expect(enGaveta(ops, placa(470), "R")).toEqual(["R:470:1"]);
    expect(renombrar3(placa(470), "R:470:9", "R:220:9").piezas[0]).toMatchObject({ id: "R:220:9", f: 0, c: 0 });
  });
});

describe("pintura: el texto de 2 líneas que ve el alumno", () => {
  it("sin colocar o con el lazo abierto, el valor sigue oculto hasta pedirlo", () => {
    const t = textoPintada(9, { piezas: [], cables: [] }, PINTURA_INICIAL, false);
    expect(t.visible).toBe(false);
    expect(t.l1 + t.l2).not.toMatch(/1 kΩ|1000/);
    expect(textoPintada(9, abierta, pinturaDe(470), false).visible).toBe(false);
    const pedido = textoPintada(9, abierta, pinturaDe(470), true);
    expect(pedido).toMatchObject({ visible: true, l1: "Resistencia de 470 Ω" });
    expect(pedido.l2).toMatch(/Cierra el circuito/);
  });
  it("al cerrar el lazo sale el valor y la cuenta con la corriente: 470 Ω a 9 V = 15 mA, bien", () => {
    const t = textoPintada(9, placa(470), pinturaDe(470), false);
    expect(t).toEqual({ visible: true, l1: "Pila 9 V - LED 2 V: 7 V en la resistencia", l2: "7 V / 470 Ω da 0,015 A, 15 mA: bien", l3: "Potencia 0,10 W: la R aguanta 1/4 W" });
    expect(textoPintada(9, placa(100), pinturaDe(100), false).l3).toBe("Potencia 0,49 W: más de 1/4 W, se calienta"); // 100 Ω a 9 V con LED: 7 V × 70 mA
  });
  it("valor bajo: la cuenta cuenta lo que pasó (100 Ω a 9 V = 70 mA, se quema); valor alto: tenue", () => {
    expect(textoPintada(9, placa(100), pinturaDe(100), false).l2).toBe("7 V / 100 Ω da 0,070 A, 70 mA: se quema");
    expect(textoPintada(9, placa(4700), pinturaDe(4700), false).l2).toBe("7 V / 4700 Ω da 0,001 A, 1 mA: tenue");
    expect(textoPintada(9, placa(270), pinturaDe(270), false).l2).toMatch(/forzado$/);
  });
  it("valor no comercial: avisa en una línea con el vecino E12, y el circuito funciona con el valor exacto", () => {
    const t = textoPintada(9, placa(500), pinturaDe(500), false);
    expect(t.l1).toBe("Valor no comercial, el más cercano es 470 Ω");
    expect(t.l2).toBe("7 V / 500 Ω da 0,014 A, 14 mA: bien");
  });
  it("lo que se dibuja se lee bien con aPixel (sin «es» de más ni signos que la fuente no trae)", () => {
    for (const ohms of [470, 500, 100]) {
      const t = textoPintada(9, placa(ohms), pinturaDe(ohms), false);
      for (const l of [t.l1, t.l2, t.l3 ?? ""]) { expect(aPixel(l)).toBe(l); expect(l.length).toBeLessThanOrEqual(43); expect(l).not.toMatch(/[=−→±]/); }
    }
  });
  it("con más piezas que la R y el LED no se inventa la fórmula: dice cuánto pasa por la resistencia", () => {
    const m = decodificar(`${idPintada(470)}@0,0;L:rojo:1@1,1;R:470:1@0,5|+0>0,4;2,4>-0;+1>0,9;1,9>-1`, ops)!; // R pintada con LED + otra rama en paralelo
    expect(textoPintada(9, m, pinturaDe(470), false).l2).toMatch(/A, 15 mA|pasan 15 mA/);
  });
});
