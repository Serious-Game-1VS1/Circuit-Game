/** Reparación Técnico: la jugada que manda la pantalla la lee el árbitro igual, y el aviso del N3 mientras se pulsa. */
import { describe, expect, it } from "vitest";
import { CAPS_TEC, estLedTec, evaluarReparacionTecnico, iLedDe, okTau, sortearReparacionTecnico, tauDe, veces, type EjReparacionTecnico } from "../../spike/src/engine/ejercicios";
import { mulberry32 } from "../../spike/src/engine/generador";
import { DIAG, diagN3, jugada, NIV, pistaTec, tauVigente } from "../src/retos/reparacionTecnico";
import { firmaAviso } from "../src/retos/reparacion";
import { corrFoco } from "../../spike/src/engine/ejercicios";

const S = sortearReparacionTecnico(mulberry32(11), 0), e = (n: number): EjReparacionTecnico => ({ ...S, nivel: n });
const R = (ohm: number) => ({ ohm, b: [] });

describe("jugada", () => {
  it("lo que la pantalla da por bueno el árbitro también", () => {
    const b1 = S.n1.find((r) => estLedTec(iLedDe(S.vf, r), S.iled) === "encendido")!;
    expect(evaluarReparacionTecnico(e(0), jugada(0, { R1: R(b1) }))).toBe("correcto");
    const c = CAPS_TEC.find((x) => okTau(tauDe(S.r2, x)))!;
    expect(jugada(1, { R1: R(S.r2), C: { uf: c, ok: true } })).toBe(`r:R1=${S.r2};C=${c}+`);
    expect(evaluarReparacionTecnico(e(1), jugada(1, { R1: R(S.r2), C: { uf: c, ok: true } }))).toBe("correcto");
    expect(evaluarReparacionTecnico(e(1), jugada(1, { R1: R(S.r2), C: { uf: c, ok: false } }))).toBe("mal");
    const b3 = S.n3.find((r) => veces(r, S.ifoco) >= 2 && veces(r, S.ifoco) <= 3)!;
    expect(jugada(2, { Q: { ok: true }, R2: R(b3) })).toBe(`r:Q=CBE;RB=${b3}`);
    expect(evaluarReparacionTecnico(e(2), jugada(2, { Q: { ok: true }, R2: R(b3) }))).toBe("correcto");
  });
});

describe("diagN3", () => {
  it("falta pieza, transistor al revés y cuánta corriente recibe la base", () => {
    const S2 = e(2), b3 = S.n3.find((r) => veces(r, S.ifoco) >= 2 && veces(r, S.ifoco) <= 3)!;
    expect(diagN3(S2, {})).toBe("sinQ");
    expect(diagN3(S2, { Q: { ok: true } })).toBe("sinBase");
    expect(diagN3(S2, { Q: { ok: false }, R2: R(b3) })).toBe("qReves");
    expect(diagN3(S2, { Q: { ok: true }, R2: R(22000) })).toBe("falta");
    expect(diagN3(S2, { Q: { ok: true }, R2: R(b3) })).toBeNull();
    expect(diagN3(S2, { Q: { ok: true }, R2: R(Math.round(b3 / 3)) })).toBe("mucha");
  });
});

describe("pistas y avisos", () => {
  it("la pista 2 del LED usa la corriente de su ficha", () => {
    for (const iled of [0.01, 0.015, 0.02]) expect(pistaTec({ ...S, nivel: 0, iled }, 2)).toContain(`${Math.round(iled * 1000)} mA = ${String(iled).replace(".", ",")} A`);
    expect(pistaTec({ ...S, nivel: 0, iled: 0.02 }, 2)).not.toContain("15 mA");
    expect(pistaTec(e(1), 1)).toContain("τ");
  });
  it("el capacitor al revés avisa de la polaridad sin decir hacia dónde va", () => {
    for (const k of ["capMal", "capReves"] as const) expect(DIAG[k]).toMatch(/^Polaridad invertida/);
  });
});

describe("arreglos de la prueba final (14-dic)", () => {
  it("N2: se pide un valor de τ, no un tiempo de apagado (a τ la corriente va por el 37 % y el LED sigue encendido)", () => {
    expect(NIV[1]!.sub).toMatch(/τ = R·C valga de 0,5 a 1 s/);
    expect(NIV[1]!.sub).not.toMatch(/debe tardar/);
    expect(pistaTec(e(1), 1)).toMatch(/37 %/);
    for (const k of ["rapido", "lento"] as const) expect(DIAG[k]).not.toMatch(/apag/i);
    const i0 = iLedDe(S.vf, S.r2); // tras τ segundos queda i0/e: más de 0,5 mA, el LED aún se ve
    expect(i0 * Math.exp(-1)).toBeGreaterThan(0.0005);
    expect(Math.exp(-1)).toBeCloseTo(0.37, 2);
  });
  it("transistor al revés: el aviso cuadra con la medida (pasa lo de la base, no cero)", () => {
    const c = corrFoco(1000, false, S.ifoco);
    expect(c.ic).toBeCloseTo(c.ib, 6);
    expect(DIAG.qReves).not.toMatch(/no deja pasar/);
  });
});

describe("prueba de aprendizaje del 15-dic (estudiante sin conocimientos)", () => {
  it("tras la pista 3 avisa que no hay más; los avisos de ohmios dicen la regla", () => {
    for (const n of [0, 1, 2]) { expect(pistaTec(e(n), 4)).toMatch(/Ya no hay más pistas/); expect(pistaTec(e(n), 3)).not.toMatch(/Ya no hay/); }
    for (const t of [DIAG.quemado, DIAG.tenue]) expect(t).toMatch(/más ohmios = menos corriente/i);
    expect(NIV[1]!.pistas[2]).toMatch(/ficha de la resistencia/); // el valor de la R fija del N2 está a la vista
  });
});

describe("arreglos de la prueba del 15-dic", () => {
  it("el reloj τ solo se ve con el capacitor que se midió", () => {
    const v = { tau: 1.55, uf: 4700 };
    expect(tauVigente(v, { uf: 4700, ok: true })).toBe(1.55);
    expect(tauVigente(v, undefined)).toBeNull(); // lo sacó
    expect(tauVigente(v, { uf: 2200, ok: true })).toBeNull(); // puso otro
    expect(tauVigente(v, { uf: 4700, ok: false })).toBeNull(); // lo giró
    expect(tauVigente(null, { uf: 4700, ok: true })).toBeNull();
  });
  it("sin capacitor, el aviso no habla de polaridad", () => expect(DIAG.golpe).not.toMatch(/«−»|riel|polaridad/i));
  it("la ficha del transistor no tapa el foco, su cable ni el humo", () => {
    const L = NIV[2]!, [x, y] = L.tagQ!, [fx] = L.foco!, [qx, qy] = L.huecos[0]!.c!;
    expect(x + 52).toBeLessThanOrEqual(fx - 12); // a la izquierda del foco y del cable que baja de él
    expect(x + 52 <= qx + 6 || y >= qy + 10).toBe(true); // el humo sale desde (qx + 6, qy − 20…+10)
  });
});

describe("PISTA repite el aviso mientras siga lo que comentó (prueba 18-dic)", () => {
  it("capacitor enfriado: mismo aviso; transistor nuevo tras quemarse: la base sigue mal", () => {
    const p = { R1: R(330), C: { uf: 1000, ok: false, malo: true } }, antes = firmaAviso(undefined, p);
    p.C.malo = false;
    expect(firmaAviso(undefined, p)).toBe(antes);
    const q: { Q?: { ok: boolean }; R2: ReturnType<typeof R> } = { Q: { ok: true }, R2: R(39) }, base = firmaAviso("R2", q);
    delete q.Q; q.Q = { ok: false };
    expect(firmaAviso("R2", q)).toBe(base);
  });
});
