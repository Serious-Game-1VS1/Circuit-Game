/** Mecánica «reparacion»: la jugada que se manda y el aviso que sale con lo puesto (la física es la del motor). */
import { describe, expect, it } from "vitest";
import { corrientesReparacion, evaluarReparacion } from "../../spike/src/engine/ejercicios";
import { diagnostico, jugada, type Piezas } from "../src/retos/reparacion";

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
    expect(d(0, { R1: R(330) })).toBeNull();
    expect(d(1, { R1: R(1000) })).toBeNull(); // 3 mA vale en el nivel 2
  });
  it("nivel 3: transistor, base y patas", () => {
    expect(d(2, { R1: R(330) })).toBe("sinQ");
    expect(d(2, { R1: R(330), Q: { ok: true } })).toBe("sinBase");
    expect(d(2, { R1: R(330), Q: { ok: true }, R2: R(470) })).toBe("baseMucha");
    expect(d(2, { R1: R(330), Q: { ok: false }, R2: R(4700) })).toBe("qReves");
    expect(d(2, { R1: R(330), Q: { ok: true }, R2: R(47000) })).toBe("tenueBase");
    expect(d(2, { R1: R(330), Q: { ok: true }, R2: R(4700) })).toBeNull();
  });
});
