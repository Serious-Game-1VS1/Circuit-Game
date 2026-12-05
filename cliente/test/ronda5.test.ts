// Arreglos de la ronda 5 de pruebas con agentes (5-dic).
import fuente from "../public/arte/ui/fuente_pixel.xml?raw";
import { describe, expect, it } from "vitest";
import { leccion } from "../src/lab";
import { textoGavetaVacia } from "../src/placa3";
import { PINTURA_INICIAL, textoPintada } from "../src/pintada";
import { unidades } from "../src/vista";
import { idPintada } from "../../spike/src/engine/pintada";
import { rama } from "../../spike/src/engine/placa3";

describe("ronda 5", () => {
  it("las unidades llevan su minúscula y la fuente trae esos glifos", () => {
    expect(unidades("15 mA, 2,2 kΩ, ×1k, escala 2k")).toBe("15 \uE000A, 2,2 \uE001Ω, ×1\uE001, escala 2\uE001");
    expect(unidades("MIDE AMPERIOS EN LA CAMA, 5 kilos")).toBe("MIDE AMPERIOS EN LA CAMA, 5 kilos");
    for (const id of [0xe000, 0xe001]) expect(fuente).toContain(`<char id="${id}"`);
  });
  it("en el paso de calcular la hoja no da ni los mA ni el veredicto", () => {
    expect(leccion("resistencia")!.tareas.map((t) => !!t.calcula)).toEqual([false, false, true]);
    const m = rama([idPintada(470), "L:rojo:1"], 0);
    expect(textoPintada(9, m, PINTURA_INICIAL, false).l2).toMatch(/mA: bien/);
    expect(textoPintada(9, m, PINTURA_INICIAL, false, true).l2).toBe("Pulsa COMPROBAR para ver los mA.");
  });
  it("la gaveta vacía distingue piezas ya puestas de gaveta sin piezas", () => {
    expect(textoGavetaVacia(["R:470:1"], "R")).toMatch(/ya están en la placa/);
    expect(textoGavetaVacia(["R:470:1"], "C")).toMatch(/no hay piezas/);
  });
});
