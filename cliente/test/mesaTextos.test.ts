import { describe, expect, it } from "vitest";
import { generarProto } from "../../spike/src/engine/proto";
import { decodificar, ENUNCIADOS, medirPlaca3, type Plantilla } from "../../spike/src/engine/placa3";
import { pistaMesa, textoExito, textoLectura, textoObjetivo, porPintar } from "../src/mesaTextos";
import { VACIO } from "../src/placa3";

// Como la ve el cliente: el árbitro manda el enunciado de la plantilla.
const pods = generarProto(9, 1).map((p) => ({ ...p.zonas[0]!, enunciado: ENUNCIADOS[p.zonas[0]!.plantilla as Plantilla] }));
const armar = pods.find((z) => !z.inicial && !z.esquema)!, plano = pods.find((z) => z.esquema)!, reparar = pods.find((z) => z.inicial && !z.ajustable && !porPintar(z))!;

describe("textos de la partida en protoboard", () => {
  it("el objetivo es el enunciado", () => expect(textoObjetivo(armar)).toBe(`${armar.enunciado}.`));
  it("pintar y elegir pila tienen su propio objetivo y pista", () => {
    const pintar = pods.find((z) => porPintar(z))!, pila = pods.find((z) => z.ajustable)!;
    expect(textoObjetivo(pintar)).toContain("Pinta");
    expect(pistaMesa(pintar, decodificar(pintar.inicial!, pintar.opciones)!, 1)).toContain("de la gaveta");
    expect(textoObjetivo(pila)).toContain("pila");
    expect(pistaMesa(pila, decodificar(pila.inicial!, pila.opciones)!, 2)).toContain("0,015");
  });

  it("con plano: el objetivo lo señala, la primera pista enseña sus símbolos y la segunda qué falta", () => {
    expect(textoObjetivo(plano)).toContain("plano");
    for (const s of [/resistencia/, /LED/, /interruptor|pulsador/]) expect(pistaMesa(plano, VACIO, 1)).toMatch(s);
    expect(pistaMesa(plano, VACIO, 2)).toContain("Falta en la placa");
    expect(pistaMesa(plano, decodificar(plano.solucion, plano.opciones)!, 2)).toContain("Ya coincide");
  });
  it("al reparar, la primera pista enseña a buscar y la segunda dice qué pasa", () => {
    const m = decodificar(reparar.inicial!, reparar.opciones)!;
    expect(pistaMesa(reparar, m, 1)).toContain("multímetro");
    expect(pistaMesa(reparar, m, 2)).not.toBe(pistaMesa(reparar, m, 1));
    expect(pistaMesa(reparar, m, 2)).not.toContain("CHECK");
  });
  it("armando, la pista mira lo que hay en la placa", () => expect(pistaMesa(armar, VACIO, 1).length).toBeGreaterThan(10));
  it("al acertar dice la corriente real de cada LED", () => {
    expect(textoExito(decodificar(armar.solucion, armar.opciones)!, armar.volts)).toMatch(/\d+(,\d)? mA/);
    expect(textoExito(VACIO, 9)).toBe("¡Funciona!");
  });
  it("la lectura del multímetro se lee como en el aparato", () => {
    expect(textoLectura({ modo: "continuidad", pasa: false })).toContain("no pita");
    expect(textoLectura({ modo: "tension", voltios: 5.02, dial: "correcto" })).toBe("VOLTÍMETRO: 5,02 V."); // la zona del dial es de la corriente, no del voltaje
    expect(textoLectura({ modo: "tension", voltios: -6.99 })).toMatch(/^VOLTÍMETRO: -6,99 V\. Sale negativo/);
    expect(textoLectura({ modo: "ohmios", ohmios: null })).toMatch(/OL quiere decir que no hay camino/);
    expect(textoLectura({ modo: "corriente", amperios: 0.0149, dial: "correcto" })).toBe("AMPERÍMETRO: 14,9 mA. En su punto.");
    expect(textoLectura({ modo: "ohmios", ohmios: 470 })).toBe("ÓHMETRO: 470 Ω.");
    expect(textoLectura({ modo: "ohmios", ohmios: null })).toContain("OL");
    expect(textoLectura({ modo: "corriente", aviso: "Mide en el hueco." })).toBe("Mide en el hueco.");
    const l = medirPlaca3({ ...armar, plantilla: undefined }, armar.solucion, "tension", "+0~-0")!;
    expect("voltios" in l && textoLectura({ modo: "tension", voltios: l.voltios })).toMatch(new RegExp(`(${armar.volts},0[0-9]|${armar.volts - 1},9[0-9]) V`));
  });
});
