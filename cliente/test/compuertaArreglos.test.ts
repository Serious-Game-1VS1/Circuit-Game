import { describe, expect, it } from "vitest";
import { jugadaCompuerta } from "../../spike/src/engine/ejercicios";
import { CLASES_VOLVER, etiquetaCandado, quien, veredictoAlDia } from "../src/retos/compuerta";
import { quien as quienAviso } from "../src/retos/compuertaAviso";

describe("compuerta Novato: arreglos de la revisión", () => {
  it("el candado dice Pulsar cuando está suelto y Soltar cuando está pulsado", () => {
    expect(etiquetaCandado("A", false)).toBe("Pulsar A");
    expect(etiquetaCandado("C", true)).toBe("Soltar C");
  });
  it("un veredicto de una jugada anterior no cuenta para los cables de ahora", () => {
    const viejos: [string, string][] = [["P", "A1"]], ahora: [string, string][] = [["P", "A1"], ["A2", "N"]];
    expect(veredictoAlDia(jugadaCompuerta(viejos), ahora)).toBe(false);
    expect(veredictoAlDia(jugadaCompuerta(ahora), ahora)).toBe(true);
  });
  it("VOLVER A CABLEAR quita también la entrada de la cuadrilla", () => {
    expect(CLASES_VOLVER).toContain("entran");
  });
  it("quien vive en compuertaAviso y compuerta lo reexporta (sin importación circular)", () => {
    expect(quien).toBe(quienAviso);
  });
});
