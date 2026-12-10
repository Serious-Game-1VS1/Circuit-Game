/** Reparación Técnico: la jugada que manda la pantalla la lee el árbitro igual, y el aviso del N3 mientras se pulsa. */
import { describe, expect, it } from "vitest";
import { CAPS_TEC, estLedTec, evaluarReparacionTecnico, iLedDe, okTau, sortearReparacionTecnico, tauDe, veces, type EjReparacionTecnico } from "../../spike/src/engine/ejercicios";
import { mulberry32 } from "../../spike/src/engine/generador";
import { DIAG, diagN3, jugada, pistaTec } from "../src/retos/reparacionTecnico";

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
