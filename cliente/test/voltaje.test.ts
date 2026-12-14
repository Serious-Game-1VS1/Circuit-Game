import { describe, expect, it } from "vitest";
import { evaluarVoltaje, FUSIBLE } from "../../spike/src/engine/ejercicios";
import { aguja, diagnostico, divisor, estCarga, girar, jugadaVoltaje, medicion, medido, nuevoEstado, verifica, type Estado } from "../src/retos/voltaje";
import { enunciado } from "../src/retos/marco";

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

describe("voltaje Novato N1: pista por tramos de V/V_nominal, aguja y mA junto al puente", () => {
  const en = (v: number) => { const E = nuevoEstado(0); girar(E, v / 12); return E; };
  const tramo = (v: number) => { const E = en(v); return diagnostico(E, medicion(E)); };
  it("la pista sigue a V/V_nominal (foco de 6 V): muy bajo, casi, bien, alto; nunca «brilla poco» con el foco encendido", () => {
    expect(tramo(3)).toBe("vBajo");
    expect(tramo(5.4)).toBe("vCasi");
    expect(tramo(6)).toBe("vBien");
    expect(tramo(6.4)).toBe("vAlto");
    for (let v = 0.1; v <= 12; v += 0.1) { const E = en(v), r = medicion(E); if (estCarga(E, r) === "encendido") expect(diagnostico(E, r), `${v}`).not.toMatch(/vBajo|tenue/); }
    const E = en(6); midoTodo(E); E.modo = "off";
    expect(diagnostico(E, medicion(E))).toBeNull(); // medido y bien: nada que decir
  });
  it("la aguja de la perilla marca el voltaje de la fuente: 0 V al empezar y el valor tras girar", () => {
    const E = nuevoEstado(0);
    expect(aguja(E)).toBe(-135); // la marca del 0
    girar(E, 6 / 12); expect(aguja(E)).toBeCloseTo(0); // 6 V arriba
    girar(E, 0.1 / 12); expect(E.vset).toBeCloseTo(6.1); expect(aguja(E)).toBeCloseTo(-135 + 6.1 / 12 * 270);
  });
  it("mA junto al puente: ~1,5 mA y lo explica; sin puente mide la corriente del foco", () => {
    const E = en(6);
    Object.assign(E, { modo: "A", sonda: { r: "P1", k: "P2" }, puente: true });
    const r = medicion(E);
    expect(r.lect!).toBeGreaterThan(0.5); expect(r.lect!).toBeLessThan(5);
    expect(diagnostico(E, r)).toBe("aPuente");
    E.puente = false;
    const m = medicion(E); expect(Math.abs(m.lect! - m.iL * 1000)).toBeLessThan(0.3);
    expect(diagnostico(E, m)).not.toBe("aPuente");
  });
});

describe("enunciado fijo", () => {
  it("usa la META y, si el reto no la trae, el sub del cartel de nivel", () => {
    expect(enunciado({ meta: "meta", sub: "sub" })).toBe("meta");
    expect(enunciado({ sub: "sub" })).toBe("sub");
  });
});
