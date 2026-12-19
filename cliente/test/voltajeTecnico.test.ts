import { describe, expect, it } from "vitest";
import { cargasDe, evaluarVoltajeTecnico, sortearVoltajeTecnico, type EjVoltajeTecnico } from "../../spike/src/engine/ejercicios";
import { mulberry32 } from "../../spike/src/engine/generador";
import { aguja, danos, diagnostico, estCarga, girar, jugadaTecnico, medicion, medido, nuevoEstado, verifica, type Estado } from "../src/retos/voltajeTecnico";
import { avisaReves } from "../src/retos/voltaje";

const ej = (nivel: number, s = 3): EjVoltajeTecnico => sortearVoltajeTecnico(mulberry32(s), nivel);
/** Mide voltaje en la carga (F1–F2, en paralelo) y corriente con el multímetro en lugar del puente (P1–P2). */
function midoTodo(e: EjVoltajeTecnico, E: Estado) {
  Object.assign(E, { modo: "V", sonda: { r: "F1", k: "F2" }, puente: true });
  const v = verifica(e, E, medicion(e, E));
  Object.assign(E, { modo: "A", sonda: { r: "P1", k: "P2" }, puente: false });
  const i = verifica(e, E, medicion(e, E));
  E.puente = true;
  return [v, i];
}

describe("voltaje Técnico en el cliente: hay que medir y la jugada la juzga el motor", () => {
  it("nivel 1: V = P/I en la fuente, medidos voltaje y corriente → correcto", () => {
    for (let s = 1; s <= 30; s++) {
      const e = ej(0, s), E = nuevoEstado(e);
      girar(E, e.n1.foco[0] / 12);
      expect(midoTodo(e, E), `${s}`).toEqual(["V", "A"]);
      expect(medido(e, E)).toBe(true);
      expect(evaluarVoltajeTecnico(e, jugadaTecnico(e, E)!)).toBe("correcto");
    }
  });
  it("nivel 1: los mA marcados son los de la ficha (±5 %), y con el foco fuera de su voltaje la corriente no se marca", () => {
    for (let s = 1; s <= 30; s++) {
      const e = ej(0, s), E = nuevoEstado(e), inom = e.n1.foco[1];
      girar(E, e.n1.foco[0] / 12); midoTodo(e, E);
      expect(Math.abs(E.lecI - inom) / inom, `${s}: ${E.lecI} mA de ${inom}`).toBeLessThan(0.05);
      const B = nuevoEstado(e); girar(B, 0.8 * e.n1.foco[0] / 12);
      expect(midoTodo(e, B), `${s}`).toEqual([null, null]);
    }
  });
  it("nivel 2: con la gastada no se marca; cambiándola por una nueva sí, y el árbitro lo aprueba", () => {
    const e = ej(1), E = nuevoEstado(e);
    expect(midoTodo(e, E)[0]).toBeNull();
    expect(evaluarVoltajeTecnico(e, jugadaTecnico(e, E)!)).toBe("poco");
    E.slots[e.n2.gk] = null; E.toco = true;
    expect(diagnostico(e, E, medicion(e, E))).toBe("hueco");
    expect(jugadaTecnico(e, E)).toBeNull();
    E.slots[e.n2.gk] = { t: "pila", s: 1, nueva: true };
    expect(midoTodo(e, E)).toEqual(["V", "A"]);
    expect(evaluarVoltajeTecnico(e, jugadaTecnico(e, E)!)).toBe("correcto");
    E.slots[e.n2.gk] = { t: "pila", s: -1, nueva: true };
    expect(diagnostico(e, E, medicion(e, E))).toBe("reves");
    expect(evaluarVoltajeTecnico(e, jugadaTecnico(e, E)!)).toBe("mal");
  });
  it("nivel 1: girar rápido por encima del límite no funde el foco; quedarse 0,5 s sí", () => {
    const e = ej(0), E = nuevoEstado(e), cuadro = () => danos(e, E, medicion(e, E), 0.06);
    for (let k = 0; k < 120; k++) { girar(E, 0.1 / 12); expect(cuadro(), `${E.vset} V`).toBeNull(); } // 0 → 12 V
    for (let k = 0; k < 90; k++) { girar(E, -0.1 / 12); expect(cuadro()).toBeNull(); } // y de vuelta
    girar(E, 1);
    const r = [...Array(12)].map(cuadro);
    expect(r.slice(0, 8)).toEqual(Array(8).fill(null)); // 0,48 s a 12 V: aún no
    expect(r).toContain("fundido");
  });
  it("nivel 1: en mA, mover las puntas una por vez no funde el fusible; dejarlas en paralelo sí", () => {
    const e = ej(0), E = nuevoEstado(e), cuadro = () => danos(e, E, medicion(e, E), 0.06);
    girar(E, e.n1.foco[0] / 12);
    Object.assign(E, { modo: "A", sonda: { r: "P1", k: "F2" } }); // roja ya en P1, negra aún en F2: el amperímetro en paralelo con la fuente
    for (let k = 0; k < 15; k++) expect(cuadro()).toBeNull(); // 0,9 s: tiempo de llevar la negra
    E.sonda.k = "P2"; E.puente = false;
    for (let k = 0; k < 40; k++) expect(cuadro()).toBeNull();
    expect(E.fusOk).toBe(true);
    E.sonda = { r: "F1", k: "F2" }; E.puente = true; // mA sobre el foco y ahí se queda
    expect([...Array(30)].map(cuadro)).toContain("fusible");
    expect(E.fusOk).toBe(false);
  });
  it("nivel 3: cada par de la gaveta da lo mismo en el cliente y en el árbitro", () => {
    const e = ej(2), E = nuevoEstado(e);
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) if (a !== b) {
      Object.assign(E, { rr: [a, b], fV: null, fI: null });
      const ok = midoTodo(e, E).every(Boolean);
      expect(ok, `${a},${b}`).toBe(evaluarVoltajeTecnico(e, jugadaTecnico(e, E)!) === "correcto");
    }
    E.rr = [0, null]; E.toco = true;
    expect(diagnostico(e, E, medicion(e, E))).toBe("faltaR");
  });
});

describe("voltaje Técnico N1: pista por tramos de V/V_nominal, aguja y mA junto al puente", () => {
  const en = (e: EjVoltajeTecnico, v: number) => { const E = nuevoEstado(e); girar(E, v / 12); return E; };
  it("la pista sigue a V/V_nominal: muy bajo, casi, bien, alto; nunca «brilla poco» con el foco encendido", () => {
    for (let s = 1; s <= 30; s++) {
      const e = ej(0, s), vn = e.n1.foco[0], tramo = (v: number) => { const E = en(e, v); return diagnostico(e, E, medicion(e, E)); };
      expect(tramo(vn * 0.5), `${s}`).toBe("vBajo");
      expect(tramo(vn * 0.9), `${s}`).toBe("vCasi");
      expect(tramo(vn), `${s}`).toBe("vBien");
      if (vn * 1.2 <= 12) expect(tramo(vn * 1.2), `${s}`).toBe("vAlto"); // la fuente llega a 12 V
      for (let v = 0.1; v <= 12; v += 0.1) { const E = en(e, v), r = medicion(e, E); if (estCarga(e, E, r) === "encendido") expect(diagnostico(e, E, r), `${s} ${v}`).not.toMatch(/vBajo|tenue/); }
      const E = en(e, vn); midoTodo(e, E); E.modo = "off";
      expect(diagnostico(e, E, medicion(e, E))).toBeNull(); // medido y bien: nada que decir
    }
  });
  it("la aguja de la perilla marca el voltaje de la fuente: 0 V al empezar, tras − / + y tras poner un foco nuevo", () => {
    const e = ej(0), E = nuevoEstado(e);
    expect(aguja(E)).toBe(-135); // la marca del 0
    girar(E, 6 / 12); expect(aguja(E)).toBeCloseTo(0); // 6 V arriba
    girar(E, 0.1 / 12); expect(E.vset).toBeCloseTo(6.1); expect(aguja(E)).toBeCloseTo(-135 + 6.1 / 12 * 270);
    E.vraw = E.vset = 0; expect(aguja(E)).toBe(-135); // lo que hace «Foco nuevo»
  });
  it("mA junto al puente: menos de un décimo de la corriente, lo explica y no funde el fusible; sin puente mide la corriente del foco", () => {
    const e = ej(0), E = en(e, e.n1.foco[0]), cuadro = () => danos(e, E, medicion(e, E), 0.06);
    Object.assign(E, { modo: "A", sonda: { r: "P1", k: "P2" }, puente: true });
    const r = medicion(e, E);
    expect(r.lect!).toBeGreaterThan(0.5); expect(r.lect!).toBeLessThan(0.1 * r.iL * 1000);
    expect(diagnostico(e, E, r)).toBe("aPuente");
    for (let k = 0; k < 60; k++) expect(cuadro()).toBeNull();
    E.puente = false;
    { const m = medicion(e, E); expect(Math.abs(m.lect! - m.iL * 1000)).toBeLessThan(0.3); expect(m.iL).toBeGreaterThan(cargasDe(e)[0]!.inom * 0.85); }
    expect(diagnostico(e, E, medicion(e, E))).not.toBe("aPuente");
  });
});

describe("«MIDE POCO» mientras se corrigen las pilas (prueba 18-dic)", () => {
  it("corregir una a una no repite el aviso; girar otra al revés, sí", () => {
    const E = nuevoEstado(ej(1));
    const gira = (k: number) => { const s = E.slots[k]; if (s?.t === "pila") s.s = s.s > 0 ? -1 : 1; };
    const avisa = () => avisaReves(E, JSON.stringify(E.slots), E.slots.filter((s) => s?.t === "pila" && s.s < 0).length);
    const [a, b] = E.slots.flatMap((s, k) => (s?.t === "pila" ? [k] : []));
    gira(a!); gira(b!); expect(avisa()).toBe(true);
    gira(a!); expect(avisa()).toBe(false);
    gira(a!); expect(avisa()).toBe(true);
  });
});
