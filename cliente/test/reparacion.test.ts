/** Mecánica «reparacion»: la jugada que se manda y el aviso que sale con lo puesto (la física es la del motor). */
import { describe, expect, it } from "vitest";
import { corrientesReparacion, evaluarReparacion } from "../../spike/src/engine/ejercicios";
import { decir, DIAG, diagnostico, franjaMal, jugada, PASOS_BASE, type Piezas } from "../src/retos/reparacion";
import { nuevoPintor, pistaPintor } from "../src/retos/pintor";
import { reenchufa } from "../src/retos/usb";

const R = (ohm: number) => ({ ohm, b: [] });
const ev = (nivel: number, p: Piezas) => evaluarReparacion({ tipo: "reparacion", nivel }, jugada(nivel, p));

describe("jugada", () => {
  it("cada nivel manda solo sus huecos y el árbitro la lee", () => {
    expect(jugada(0, { R1: R(330) })).toBe("r:R1=330");
    expect(jugada(1, { R1: R(330), C: { ok: false } })).toBe("r:R1=330;C=-");
    expect(jugada(2, { R1: R(330), Q: { ok: true }, R2: R(4700) })).toBe("r:R1=330;Q=CBE;R2=4700");
    expect(jugada(2, { R1: R(330), Q: { ok: true } })).toBe("r:R1=330"); // sin R2 no hay base
    expect(ev(0, { R1: R(47_000_000_000) })).toBe("mal"); // una R enorme se recorta y sigue siendo válida
  });
  it("lo que el cliente da por bueno el árbitro también", () => {
    expect(ev(0, { R1: R(220) })).toBe("correcto");
    expect(ev(1, { R1: R(1000), C: { ok: true } })).toBe("correcto");
    expect(ev(2, { R1: R(330), Q: { ok: true }, R2: R(4700) })).toBe("correcto");
    expect(ev(2, { R1: R(330), Q: { ok: true }, R2: R(47) })).toBe("se quema");
  });
});

describe("diagnostico", () => {
  const i = (nivel: number, p: Piezas) => corrientesReparacion(nivel, { r1: p.R1?.ohm, q: p.Q ? (p.Q.ok ? "CBE" : "EBC") : undefined, r2: p.R2?.ohm }).iLed;
  const d = (nivel: number, p: Piezas) => diagnostico(nivel, p, i(nivel, p));
  it("niveles 1 y 2: falta, se calienta, brilla poco o nada", () => {
    expect(d(0, {})).toBe("sinR");
    expect(d(0, { R1: R(100) })).toBe("brillante");
    expect(d(0, { R1: R(1000) })).toBe("tenue");
    expect(d(0, { R1: R(220) })).toBeNull();
    expect(d(1, { R1: R(1000) })).toBeNull(); // 3 mA vale en el nivel 2
  });
  it("nivel 3: transistor, base y patas", () => {
    expect(d(2, { R1: R(330) })).toBe("sinQ");
    expect(d(2, { R1: R(330), Q: { ok: true } })).toBe("sinBase");
    expect(d(2, { R1: R(330), Q: { ok: true }, R2: R(470) })).toBe("baseMucha");
    expect(d(2, { R1: R(330), Q: { ok: false }, R2: R(4700) })).toBe("qReves");
    expect(d(2, { R1: R(330), Q: { ok: true }, R2: R(47000) })).toBe("tenueBase");
    expect(d(2, { R1: R(220), Q: { ok: true }, R2: R(4700) })).toBeNull();
  });
});

describe("aviso al fallar", () => {
  it("dice qué franja mirar según las cifras de lo puesto, sin dar el valor bueno", () => {
    expect(franjaMal(2000, 200)).toContain("sobran ceros");
    expect(franjaMal(20, 200)).toContain("faltan ceros");
    expect(franjaMal(100, 200)).toContain("franjas 1 y 2");
    expect(franjaMal(2000, 200, false)).not.toContain("Pusiste");
    expect(decir("tenue", { R1: R(2200) })).toMatch(/Demasiados ohmios.*Pusiste 2,2 kΩ: sobran ceros/);
    expect(decir("sinQ", { R1: R(220) })).not.toContain("franja");
    for (const k of ["brillante", "tenue", "apagado", "baseMucha"] as const) expect(decir(k, { R1: R(150), R2: R(150) })).not.toMatch(/200 Ω|rojo, negro, marrón/);
  });
});

describe("la cuenta sin restar el LED (5 V ÷ 15 mA ≈ 333 Ω) no vale", () => {
  const i = (nivel: number, p: Piezas) => corrientesReparacion(nivel, { r1: p.R1?.ohm, q: p.Q ? (p.Q.ok ? "CBE" : "EBC") : undefined, r2: p.R2?.ohm }).iLed;
  const d = (nivel: number, p: Piezas) => diagnostico(nivel, p, i(nivel, p));
  const q = { Q: { ok: true }, R2: R(4700) };
  it("niveles 1 y 3: 330-400 Ω avisan que faltó restar; 150-270 Ω valen; más de 400, brilla poco", () => {
    for (const o of [330, 333, 390]) { expect(d(0, { R1: R(o) })).toBe("sinRestar"); expect(d(2, { R1: R(o), ...q })).toBe("sinRestar"); }
    for (const o of [150, 180, 200, 220, 270]) { expect(d(0, { R1: R(o) })).toBeNull(); expect(d(2, { R1: R(o), ...q })).toBeNull(); }
    expect(d(0, { R1: R(470) })).toBe("tenue");
    expect(DIAG.sinRestar).toMatch(/restar los 2 V del LED/);
    expect(DIAG.sinRestar).not.toMatch(/200|rojo/);
  });
  it("nivel 2 (apagado lento) sigue aceptando hasta 1 kΩ", () => expect(d(1, { R1: R(333) })).toBeNull());
});

describe("arreglos de la prueba final (14-dic)", () => {
  it("transistor al revés: el aviso cuadra con lo que se mide (pasa una corriente como la de la base, no cero)", () => {
    const c = corrientesReparacion(2, { r1: 220, q: "EBC", r2: 2200 });
    expect(c.iLed).toBeCloseTo(c.ib, 6);
    expect(c.iLed).toBeGreaterThan(0.001);
    expect(DIAG.qReves).not.toMatch(/no deja pasar/);
    expect(DIAG.qReves).toMatch(/corriente tan pequeña como la de la base/);
  });
  it("el pintor de la base, sin franjas heredadas de la otra resistencia, empieza por el paso 1", () => expect(pistaPintor(nuevoPintor(), PASOS_BASE).texto).toMatch(/^1\. /));
  it("tocar el enchufe puesto lo saca; arrastrarlo y soltarlo en el puerto lo deja puesto", () => {
    expect(reenchufa(true, true, false)).toBe(false);
    expect(reenchufa(true, true, true)).toBe(true);
    expect(reenchufa(true, false, false)).toBe(true);
    expect(reenchufa(false, false, true)).toBe(false);
  });
  it("sin «Pusiste…», el aviso de la franja empieza con mayúscula", () => {
    for (const p of [2000, 20, 100]) expect(franjaMal(p, 200, false)).toMatch(/^ [A-Z]/);
    expect(franjaMal(100, 200)).toMatch(/^ Pusiste 100 Ω: los ceros/);
  });
});
