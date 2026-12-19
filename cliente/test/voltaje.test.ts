import { describe, expect, it } from "vitest";
import { evaluarVoltaje, FUSIBLE } from "../../spike/src/engine/ejercicios";
import { aguja, avisaReves, diagnostico, divisor, estCarga, girar, jugadaVoltaje, medicion, medido, nuevoEstado, snapSonda, sostenido, verifica, zonaApagada, type Estado } from "../src/retos/voltaje";
import { decidir } from "../src/retos/accidentes";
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
  it("mA junto al puente: menos de un décimo de la corriente y lo explica; sin puente mide la corriente del foco", () => {
    const E = en(6);
    Object.assign(E, { modo: "A", sonda: { r: "P1", k: "P2" }, puente: true });
    const r = medicion(E);
    expect(r.lect!).toBeGreaterThan(0.5); expect(r.lect!).toBeLessThan(0.1 * r.iL * 1000);
    expect(diagnostico(E, r)).toBe("aPuente");
    E.puente = false;
    const m = medicion(E); expect(Math.abs(m.lect! - m.iL * 1000)).toBeLessThan(0.3);
    expect(diagnostico(E, m)).not.toBe("aPuente");
  });
});

/** Deja el banco quieto `seg` segundos, como el alumno que se queda pensando, y devuelve lo que se contó. */
function espera(E: Estado, cambio: Partial<Estado> = {}, enGesto = false, seg = 10) {
  Object.assign(E, cambio, { toco: true });
  const cuenta: string[] = [];
  for (let k = 0; k < seg * 16; k++) { const r = medicion(E); verifica(E, r); const m = sostenido(E, r, 1 / 16, enGesto); if (m) cuenta.push(m); }
  return cuenta;
}
const CARGA = { modo: "V", sonda: { r: "F1", k: "F2" }, puente: true } as const, SERIE = { modo: "A", sonda: { r: "P1", k: "P2" }, puente: false } as const;
/** A medio pasar de voltaje a corriente (dial sin girar o puente sin quitar): se tarda unos segundos, no más. */
const paso = (E: Estado, cambio: Partial<Estado>) => espera(E, cambio, false, 4);
const ajusta = (E: Estado, t: number) => girar(E, t - E.traw);

describe("diagnósticos erróneos que cuentan como fallo", () => {
  it("jugar bien los 3 niveles, con pausas y medidas de comprobación, no cuenta nada", () => {
    const n1 = nuevoEstado(0);
    expect(espera(n1, CARGA)).toEqual([]); // fuente sin tocar: 0 V
    girar(n1, 5.4 / 12);
    expect(espera(n1)).toEqual([]); // casi: afinando
    expect(espera(n1, { sonda: { r: "S+", k: "S-" } })).toEqual([]); // comprueba la fuente
    girar(n1, 0.6 / 12);
    expect(espera(n1, CARGA)).toEqual([]);
    expect(espera(n1, { puente: false })).toEqual([]);
    expect(paso(n1, { sonda: { r: "P1", k: "P2" } })).toEqual([]);
    expect(espera(n1, SERIE)).toEqual([]);
    expect(medido(n1)).toBe(true);
    // corriente primero: al volver a poner el puente el multímetro sigue en mA, y luego en DCV con el hueco abierto
    const i = nuevoEstado(0); girar(i, 0.5);
    expect(paso(i, { ...SERIE, puente: true })).toEqual([]);
    for (const c of [SERIE, { puente: true }, { puente: false, modo: "V" } as const, CARGA]) expect(espera(i, c)).toEqual([]);

    const n2 = nuevoEstado(1);
    for (const slots of [["+", null, null, null], ["+", "+", null, null], ["+", "+", "0", null], ["+", "+", "0", "+"]] as const) expect(espera(n2, { ...CARGA, slots: [...slots] })).toEqual([]);
    expect(espera(n2, { sonda: { r: "C1", k: "S+" } })).toEqual([]); // pila por pila, aunque marque negativo
    expect(espera(n2, CARGA)).toEqual([]);
    expect(espera(n2, SERIE)).toEqual([]);
    expect(medido(n2)).toBe(true);

    for (const [a, b] of [["men", "mas"], ["mas", "men"]] as const) {
      const n3 = nuevoEstado(2);
      Object.assign(n3, CARGA);
      expect(espera(n3, { cab: { A: null, W: "sal", B: b } })).toEqual([]); // a medio cablear
      expect(espera(n3, { cab: { A: a, W: "sal", B: b }, puente: false, sonda: { r: "P1", k: "F2" } })).toEqual([]); // salida sin el módulo
      ajusta(n3, a === "men" ? 0.33 : 0.67);
      expect(espera(n3)).toEqual([]);
      expect(espera(n3, CARGA)).toEqual([]); // conecta el módulo y ve caer el voltaje
      for (let k = 0; k <= 100 && n3.fV === null; k++) { ajusta(n3, a === "men" ? k / 100 : 1 - k / 100); verifica(n3, medicion(n3)); }
      expect(n3.fV).not.toBeNull();
      expect(espera(n3)).toEqual([]);
      expect(espera(n3, SERIE)).toEqual([]);
      expect(medido(n3)).toBe(true);
    }
  });
  it("cuenta una vez, tras unos segundos quieto, el voltaje, las pilas, el divisor y las puntas mal puestas", () => {
    const n1 = nuevoEstado(0); girar(n1, 4 / 12);
    expect(espera(n1, CARGA, true)).toEqual([]); // girando o arrastrando no cuenta
    expect(espera(n1)).toEqual(["vBajo"]);
    girar(n1, 0.2 / 12); expect(espera(n1)).toEqual([]);
    girar(n1, 3 / 12); expect(espera(n1)).toEqual(["vAlto"]);
    expect(espera(n1, { sonda: { r: "F2", k: "F1" } })).toEqual(["negativo"]);
    expect(espera(n1, { ...SERIE, modo: "V" })).toEqual(["vSerie"]);
    expect(espera(n1, { ...SERIE, puente: true })).toEqual(["aPuente"]);

    expect(espera(nuevoEstado(1), { ...CARGA, slots: ["+", "+", "0", "0"] })).toEqual(["pilas"]);

    const n3 = nuevoEstado(2);
    expect(espera(n3, { ...CARGA, cab: { A: "men", W: "mas", B: "sal" } })).not.toEqual([]);
    const v = nuevoEstado(2);
    Object.assign(v, CARGA, { cab: { A: "men", W: "sal", B: "mas" } });
    ajusta(v, 0.3);
    expect(espera(v)).toEqual(["vBajo"]);
  });
  it("pararse unos segundos a mirar mientras se ajusta la perilla no cuenta", () => {
    const n1 = nuevoEstado(0); girar(n1, 4 / 12);
    expect(espera(n1, CARGA, false, 4)).toEqual([]);
    girar(n1, 6 / 12); expect(espera(n1, {}, false, 4)).toEqual([]);
  });
});

describe("puntas soltadas sobre la carga", () => {
  it("enganchan en la pata más cercana del foco o del módulo, y en la otra si esa está ocupada", () => {
    for (const niv of [0, 1, 2]) {
      expect(snapSonda(niv, 205, 40, null)).toBe("F1"); // sobre el cristal, lado izquierdo
      expect(snapSonda(niv, 240, 70, null)).toBe("M-");
      expect(snapSonda(niv, 222, 55, "F1")).toBe("M-");
      expect(snapSonda(niv, 250, 30, "M-")).toBe("F1");
    }
    expect(snapSonda(0, 300, 30, null)).toBeNull(); // lejos de todo: vuelve a su sitio
  });
});

describe("enunciado fijo", () => {
  it("usa la META y, si el reto no la trae, el sub del cartel de nivel", () => {
    expect(enunciado({ meta: "meta", sub: "sub" })).toBe("meta");
    expect(enunciado({ sub: "sub" })).toBe("sub");
  });
});

describe("voltaje Novato: ayudas y comedia", () => {
  it("nivel 1: se apaga lo que no toca, sin delatar el valor antes de medirlo", () => {
    const E = nuevoEstado(0);
    expect(zonaApagada(E)).toBe("medidor"); // primero la perilla
    girar(E, 0.5);
    expect(zonaApagada(E)).toBeNull(); // 6 V sin medir: nada cambia
    Object.assign(E, { modo: "V", sonda: { r: "F1", k: "F2" } });
    verifica(E, medicion(E));
    expect(zonaApagada(E)).toBe("fuente"); // voltaje medido: falta la corriente
    E.fusOk = false;
    expect(zonaApagada(E)).toBeNull();
    expect(zonaApagada(nuevoEstado(1))).toBeNull();
  });
  it("la prueba del pod celebra y se entrecierra; el Técnico queda como estaba", () => {
    expect(decidir("prueba", "listo", null, false)).toBe("celebra");
    expect(decidir("prueba", "vBajo", null, false)).toBe("tenue");
    expect(decidir("prueba", "fundido", null, false)).toBe("sobrecarga");
    expect(decidir("voltaje", "listo", null, false)).toBeNull();
  });
});

describe("pilas al revés y puntas al revés (prueba 18-dic)", () => {
  const banco = (slots: Estado["slots"], sonda: Estado["sonda"] = { r: "F1", k: "M-" }) => Object.assign(nuevoEstado(1), { slots, sonda, modo: "V" });
  const dx = (E: Estado) => diagnostico(E, medicion(E));
  it("con las puntas bien y lectura negativa por las pilas, habla de las pilas; sin pilas al revés, de las puntas", () => {
    const E = banco(["-", "-", "+", "0"]);
    expect(medicion(E).lect!).toBeLessThan(-1);
    expect(dx(E)).toBe("reves");
    expect(dx(banco(["+", "+", "+", "0"], { r: "M-", k: "F1" }))).toBe("negativo");
  });
  it("corregir las pilas una a una no vuelve a avisar ni aprueba; girar otra al revés, sí avisa", () => {
    const E = banco(["-", "-", "+", "0"]), avisa = () => avisaReves(E, E.slots.join(""), E.slots.filter((s) => s === "-").length);
    expect(avisa()).toBe(true);
    E.slots = ["+", "-", "+", "0"];
    expect(avisa()).toBe(false);
    expect(verifica(E, medicion(E))).toBeNull();
    E.slots = ["+", "-", "-", "0"];
    expect(avisa()).toBe(true);
  });
});
