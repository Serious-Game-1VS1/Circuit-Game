import { describe, expect, it } from "vitest";
import { evaluarVoltaje, FUSIBLE } from "../../spike/src/engine/ejercicios";
import { diagnostico, divisor, girar, jugadaVoltaje, medicion, medido, nuevoEstado, verifica, type Estado } from "../src/retos/voltaje";

/** Mide voltaje en la carga (F1–F2, en paralelo) y corriente con el multímetro en lugar del puente (P1–P2). */
function midoTodo(E: Estado) {
  Object.assign(E, { modo: "V", sonda: { r: "F1", k: "F2" }, puente: true });
  const v = verifica(E, medicion(E));
  Object.assign(E, { modo: "A", sonda: { r: "P1", k: "P2" }, puente: false });
  const i = verifica(E, medicion(E));
  E.puente = true;
  return [v, i];
}
const juzga = (E: Estado) => evaluarVoltaje({ tipo: "voltaje", nivel: E.nivel }, jugadaVoltaje(E)!);

describe("voltaje en el cliente: hay que medir y la jugada la juzga el motor", () => {
  it("nivel 1: fuente en 6 V, medidos voltaje y corriente → v:6 correcto", () => {
    const E = nuevoEstado(0);
    girar(E, 0.5);
    expect(E.vset).toBe(6);
    expect(medido(E)).toBe(false);
    expect(midoTodo(E)).toEqual(["V", "A"]);
    expect(medido(E)).toBe(true);
    expect(E.lecI).toBeGreaterThan(140);
    expect(jugadaVoltaje(E)).toBe("v:6");
    expect(juzga(E)).toBe("correcto");
  });
  it("girar la perilla después de medir obliga a medir otra vez", () => {
    const E = nuevoEstado(0);
    girar(E, 0.5); midoTodo(E);
    girar(E, 0.01);
    expect(medido(E)).toBe(false);
  });
  it("fuera de la banda no se marca el voltaje", () => {
    const E = nuevoEstado(0);
    girar(E, 0.45); // 5,4 V
    expect(midoTodo(E)[0]).toBeNull();
    expect(juzga(E)).toBe("poco");
  });
  it("mA en paralelo con la fuente funde el fusible", () => {
    const E = nuevoEstado(0);
    girar(E, 0.5);
    Object.assign(E, { modo: "A", sonda: { r: "S+", k: "S-" } });
    expect(Math.abs(medicion(E).iExtra)).toBeGreaterThan(FUSIBLE);
  });
  it("nivel 2: pila al revés se diagnostica y el motor dice mal; tres pilas y la puente valen", () => {
    const E = nuevoEstado(1);
    E.slots = ["+", "-", "+", "+"]; E.toco = true;
    expect(diagnostico(E, medicion(E))).toBe("reves");
    expect(juzga(E)).toBe("mal");
    E.slots = ["+", "+", "0", "+"];
    expect(midoTodo(E)).toEqual(["V", "A"]);
    expect(juzga(E)).toBe("correcto");
    E.slots[0] = null;
    expect(jugadaVoltaje(E)).toBeNull();
  });
  it("nivel 3: solo un divisor bien cableado da jugada; ajustado y medido, el motor lo da por bueno (en cualquier sentido)", () => {
    const E = nuevoEstado(2);
    E.cab = { A: "men", W: "sal", B: null };
    expect(divisor(E)).toBe(false);
    expect(jugadaVoltaje(E)).toBeNull();
    for (const cab of [{ A: "men", W: "sal", B: "mas" }, { A: "mas", W: "sal", B: "men" }] as const) {
      E.cab = { ...cab }; E.fV = E.fI = null;
      let ok: string | undefined;
      for (let k = 0; k <= 100 && !ok; k++) { E.t = E.traw = k / 100; if (midoTodo(E).every(Boolean)) ok = jugadaVoltaje(E)!; }
      expect(ok).toMatch(/^k:\d+$/);
      expect(juzga(E)).toBe("correcto");
    }
  });
});
