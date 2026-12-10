/** Reparación Técnico: el sorteo sobre muchas semillas (como sorteos.test.mjs del boceto) y el juez con física. */
import { describe, expect, it } from "vitest";
import { CAPS_TEC, candidatosReparacionTecnico, corrFoco, estFoco, estLedTec, evaluarReparacionTecnico, iBaseTec, iLedDe, okTau, sortearReparacionTecnico, tauDe, TEC, veces, type EjReparacionTecnico } from "../src/engine/ejercicios/reparacionTecnico.js";
import { mulberry32 } from "../src/engine/generador.js";

const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];
const comercial = (R: number) => { const k = Math.floor(Math.log10(R) + 1e-9) - 1, m = R / 10 ** k; return Number.isInteger(m) && E12.includes(m); };
const sortea = (s: number, n = 0) => sortearReparacionTecnico(mulberry32(s), n);

describe("sorteo de la partida", () => {
  it("5000 semillas: reproducible, una sola buena por gaveta, errores variados y siempre con solución", () => {
    for (let s = 1; s <= 5000; s++) {
      const S = sortea(s), m = `semilla ${s}`;
      expect(sortea(s, 2), m).toEqual({ ...S, nivel: 2 }); // el mismo rnd da la misma partida en cualquier nivel
      expect(new Set(S.n1).size, m).toBe(6); S.n1.forEach((R) => expect(comercial(R), m).toBe(true));
      const est1 = S.n1.map((R) => estLedTec(iLedDe(S.vf, R), S.iled));
      expect(est1.filter((e) => e === "encendido").length, m).toBe(1);
      expect(["quemado", "brillante", "tenue"].every((e) => est1.includes(e as never)), m).toBe(true);
      expect(comercial(S.r2) && estLedTec(iLedDe(S.vf, S.r2), S.iled) === "encendido", m).toBe(true);
      expect(CAPS_TEC.filter((c) => okTau(tauDe(S.r2, c))).length, m).toBe(1);
      expect(new Set(S.n3).size, m).toBe(6); S.n3.forEach((R) => expect(comercial(R), m).toBe(true));
      const buenas3 = S.n3.filter((R) => veces(R, S.ifoco) >= 2 && veces(R, S.ifoco) <= 3);
      expect(buenas3.length, m).toBe(1);
      expect(S.n3.some((R) => iBaseTec(R) > TEC.QUEMA) && S.n3.includes(22000), m).toBe(true);
      const f = corrFoco(buenas3[0]!, true, S.ifoco);
      expect(estFoco(f.ic, S.ifoco) === "encendido" && f.ic < 0.1, m).toBe(true); // Ic < 100 mA del BC547
      expect(typeof S.cRev === "boolean" && typeof S.qRev === "boolean", m).toBe(true);
      for (let n = 0; n < 3; n++) { // el bot encuentra la buena y alguna que falla
        const e: EjReparacionTecnico = { ...S, nivel: n }, v = candidatosReparacionTecnico(e).map((c) => evaluarReparacionTecnico(e, c));
        expect(v.filter((x) => x === "correcto").length, `${m} N${n}`).toBe(1);
        expect(v.some((x) => x !== "correcto" && x !== null), `${m} N${n}`).toBe(true);
      }
    }
  });
});

describe("correcciones de las pruebas del 9-dic", () => {
  it("la 1.ª pieza polar entra bien o al revés según el sorteo (las dos cosas pasan) y el bot solo prueba la girada si entra al revés", () => {
    const sem = Array.from({ length: 2000 }, (_, i) => sortea(i + 1)), cR = sem.filter((S) => S.cRev).length, qR = sem.filter((S) => S.qRev).length;
    expect(cR > 600 && cR < 1400 && qR > 600 && qR < 1400).toBe(true);
    for (const S of sem.slice(0, 50)) {
      expect(candidatosReparacionTecnico({ ...S, nivel: 1 }).some((c) => c.endsWith("-"))).toBe(S.cRev);
      expect(candidatosReparacionTecnico({ ...S, nivel: 2 }).some((c) => c.includes("EBC"))).toBe(S.qRev);
    }
  });
  it("ventana del LED de 0,6 a 1,1 veces su ficha: 13 mA en un LED de 20 mA luce bien", () => {
    expect(estLedTec(0.0133, 0.02)).toBe("encendido");
    expect(estLedTec(0.011, 0.02)).toBe("tenue");
    expect(estLedTec(0.022, 0.02)).toBe("encendido");
    expect(estLedTec(0.023, 0.02)).toBe("brillante");
  });
  it("2000 semillas: de las 6 resistencias del cajón solo una enciende bien el LED", () => {
    for (let s = 1; s <= 2000; s++) { const S = sortea(s); expect(S.n1.filter((R) => estLedTec(iLedDe(S.vf, R), S.iled) === "encendido").length, `semilla ${s}`).toBe(1); }
  });
});

describe("juez", () => {
  const S = sortea(7), e = (n: number): EjReparacionTecnico => ({ ...S, nivel: n });
  it("N0: estado del LED por su ficha; piezas fuera de la gaveta o forma rara son null", () => {
    for (const R of S.n1) {
      const s = estLedTec(iLedDe(S.vf, R), S.iled);
      expect(evaluarReparacionTecnico(e(0), `r:R1=${R}`)).toBe(s === "encendido" ? "correcto" : s === "quemado" ? "se quema" : s === "brillante" ? "demasiado" : "poco");
    }
    expect(evaluarReparacionTecnico(e(0), "r:R1=1")).toBeNull();
    expect(evaluarReparacionTecnico(e(0), "r:R1=330;C=+")).toBeNull();
    expect(evaluarReparacionTecnico(e(1), `r:R1=${S.n1[0]}`)).toBeNull();
  });
  it("N1: τ de 0,5 a 1 s con el capacitor bien puesto; al revés, mal; otra R, null", () => {
    for (const c of CAPS_TEC) { const t = tauDe(S.r2, c); expect(evaluarReparacionTecnico(e(1), `r:R1=${S.r2};C=${c}+`)).toBe(okTau(t) ? "correcto" : t < 0.5 ? "poco" : "demasiado"); }
    const buena = CAPS_TEC.find((c) => okTau(tauDe(S.r2, c)))!;
    expect(evaluarReparacionTecnico(e(1), `r:R1=${S.r2};C=${buena}-`)).toBe("mal");
    expect(evaluarReparacionTecnico(e(1), `r:R1=${S.r2 + 1};C=${buena}+`)).toBeNull();
    expect(evaluarReparacionTecnico(e(1), `r:R1=${S.r2};C=330+`)).toBeNull();
  });
  it("N2: base que quema, transistor al revés y saturación de 2 a 3 veces", () => {
    const buena = S.n3.find((R) => veces(R, S.ifoco) >= 2 && veces(R, S.ifoco) <= 3)!, quema = S.n3.find((R) => iBaseTec(R) > TEC.QUEMA)!;
    expect(evaluarReparacionTecnico(e(2), `r:Q=CBE;RB=${buena}`)).toBe("correcto");
    expect(evaluarReparacionTecnico(e(2), `r:Q=EBC;RB=${buena}`)).toBe("mal");
    expect(evaluarReparacionTecnico(e(2), `r:Q=CBE;RB=${quema}`)).toBe("se quema");
    expect(evaluarReparacionTecnico(e(2), "r:Q=CBE;RB=22000")).toBe("poco");
    expect(evaluarReparacionTecnico(e(2), "r:Q=BCE;RB=22000")).toBeNull();
  });
});
