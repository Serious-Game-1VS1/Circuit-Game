import { describe, expect, it } from "vitest";
import { rama, unir } from "../../spike/src/engine/placa3";
import { opcionDe, porPredecir, textoPrediccion } from "../src/prediccion";

const nada = new Set<string>();
const m = (r: string) => rama([r, "L:rojo:1"], 0);

describe("predicción antes de ver el circuito", () => {
  it("pregunta al cerrarse el lazo y no repite el mismo circuito", () => {
    const p = porPredecir(m("R:220:1"), 5, nada, nada)!;
    expect(p.id).toBe("L:rojo:1");
    expect(opcionDe(p.amps)).toBe(1);
    expect(porPredecir(m("R:220:1"), 5, nada, new Set(p.claves))).toBeNull();
    expect(opcionDe(porPredecir(m("R:1500:1"), 5, nada, new Set(p.claves))!.amps)).toBe(0); // otra resistencia: nueva prueba
  });
  it("lazo abierto, LED al revés o ya quemado: nada que predecir", () => {
    expect(porPredecir({ ...m("R:220:1"), cables: [] }, 5, nada, nada)).toBeNull();
    expect(porPredecir(rama(["R:220:1", "L:rojo:1"], 0, ["L:rojo:1"]), 5, nada, nada)).toBeNull();
    expect(porPredecir(m("R:220:1"), 5, new Set(["L:rojo:1"]), nada)).toBeNull();
  });
  it("al añadir otra rama pregunta por el LED nuevo; sin resistencia es «demasiado»", () => {
    const uno = porPredecir(m("R:220:1"), 5, nada, nada)!;
    const dos = unir(m("R:220:1"), rama(["R:1500:1", "L:verde:1"], 1));
    expect(porPredecir(dos, 5, nada, new Set(uno.claves))!.id).toBe("L:verde:1");
    expect(opcionDe(porPredecir(rama(["L:rojo:1"], 0), 9, nada, nada)!.amps)).toBe(2);
  });
  it("solo la primera predicción dice puntos", () => {
    expect(textoPrediccion(true, true, 0.014)).toContain("+20");
    expect(textoPrediccion(true, false, 0.014)).not.toContain("+20");
    expect(textoPrediccion(false, true, 0.025)).toContain("25");
  });
});
