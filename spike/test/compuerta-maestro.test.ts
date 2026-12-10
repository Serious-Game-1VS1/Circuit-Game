/** Compuerta MAESTRO (compuertaMaestro.ts): soluciones, averías sorteadas, topes, enclavamiento con memoria, formas inválidas, bot y la multa de 15 s del árbitro. */
import { describe, expect, it } from "vitest";
import { Arbiter } from "../src/arbiter/arbiter.js";
import { AVERIAS, candidatos, cambiosMaestro, corridaMaestro, evaluarEjercicio, informeAveria, LIMITE_COMPUERTA_MAESTRO_MS, MULTA_PROBAR_MS, sortearCompuertaMaestro, visto, type EjCompuertaMaestro } from "../src/engine/ejercicios/index.js";
import { generarPartida } from "../src/engine/sorteoEjercicios.js";
import { mulberry32 } from "../src/engine/generador.js";
import { PROTOCOL_VERSION, type PodView, type ServerMsg } from "../src/protocol.js";

const ej = (nivel: number, averia?: number): EjCompuertaMaestro => ({ tipo: "compuerta", modo: "maestro", nivel, ...(averia !== undefined && { averia }) });
const ev = (e: EjCompuertaMaestro, p: string) => evaluarEjercicio(e, p);
const SOL = ["m:P-A1,P-B1,A2-B2,A2-C1,C1-D1,C2-N,D2-N", "m:P-A1,P-B1,A2-E1,B2-E1,E2-N;nc:E", "m:P-S1,S2-M1,M2-K,S2-R1,R2-K,P12-Q1,Q2-MOT"];

describe("Maestro: soluciones", () => {
  it("la solución aprueba en los 3 niveles y en las 3 averías", () => {
    expect(ev(ej(0), SOL[0]!)).toBe("correcto");
    for (let a = 0; a < AVERIAS.length; a++) expect(ev(ej(1, a), SOL[1]!), `avería ${a}`).toBe("correcto");
    expect(ev(ej(2), SOL[2]!)).toBe("correcto");
    expect(ev(ej(0), `${SOL[0]}#7`)).toBe("correcto"); // «#n» lo quita evaluarEjercicio
  });
  it("varias semillas: 3 niveles Maestro, la solución entre los candidatos, deterministas, y salen las 3 averías", () => {
    const vistas = new Set<number>();
    for (let s = 1; s <= 200; s++) {
      const pods = generarPartida(s, "compuerta", "maestro");
      expect(pods.map((p) => [p.zonas[0]!.ej!.nivel, (p.zonas[0]!.ej as EjCompuertaMaestro).modo])).toEqual([[0, "maestro"], [1, "maestro"], [2, "maestro"]]);
      for (const { zonas: [z] } of pods) { expect(ev(z!.ej as EjCompuertaMaestro, z!.solucion)).toBe("correcto"); expect(candidatos(visto(z!.ej!))).toContain(z!.solucion); }
      vistas.add((pods[1]!.zonas[0]!.ej as EjCompuertaMaestro).averia!);
      expect(generarPartida(s, "compuerta", "maestro")).toEqual(pods);
    }
    expect([...vistas].sort()).toEqual([0, 1, 2]);
  });
});

describe("Maestro: averías", () => {
  it("cada avería falla al empezar, en filas distintas, y se arregla con ≤3 cambios", () => {
    const informes = AVERIAS.map((_, a) => informeAveria({ averia: a }).map(Number).join(""));
    expect(informes).toEqual(["11100010", "11010000", "01100110"]); // ✓=1, filas 000…111 (A bit alto)
    expect(new Set(informes).size).toBe(3);
    AVERIAS.forEach((a, i) => {
      expect(ev(ej(1, i), `m:${a.cables.map((c) => c.join("-")).join(",")};nc:${a.nc}`)).toBe("mal");
      expect(cambiosMaestro(ej(1, i), [["P", "A1"], ["P", "B1"], ["A2", "E1"], ["B2", "E1"], ["E2", "N"]], "E")).toBeLessThanOrEqual(3);
    });
    expect([0, 1, 2].map((a) => cambiosMaestro(ej(1, a), [["P", "A1"], ["P", "B1"], ["A2", "E1"], ["B2", "E1"], ["E2", "N"]], "E"))).toEqual([3, 2, 3]);
  });
  it("cumplir la tabla no basta: recablear todo se pasa de cambios; arreglar solo el cable sigue fallando", () => {
    expect(ev(ej(1, 0), "m:P-E1,E2-A1,E2-B1,A2-N,B2-N;nc:E")).toBe("mal");
    expect(corridaMaestro(1, [["P", "E1"], ["E2", "A1"], ["E2", "B1"], ["A2", "N"], ["B2", "N"]], "E").at(-1)!.ok).toBe(true);
    expect(ev(ej(1, 0), "m:P-A1,P-B1,A2-E1,B2-E1,E2-N;nc:")).toBe("mal");
    expect(ev(ej(1, 2), "m:P-A1,P-B1,A2-E1,B2-E1,E2-N;nc:AE")).toBe("mal"); // A sigue NC
  });
});

describe("Maestro: tope de cables (N1)", () => {
  it("8 cables que cumplen la rejilla dan «mal»; dos caminos sueltos fallan sin el puente", () => {
    const ocho = "m:P-A1,P-B1,A2-C1,A2-D1,B2-C1,B2-D1,C2-N,D2-N";
    expect(corridaMaestro(0, ocho.slice(2).split(",").map((c) => c.split("-") as [string, string])).at(-1)!.ok).toBe(true);
    expect(ev(ej(0), ocho)).toBe("mal");
    const sueltos = corridaMaestro(0, [["P", "A1"], ["P", "B1"], ["A2", "C1"], ["B2", "D1"], ["C2", "N"], ["D2", "N"]]).at(-1)!;
    expect([sueltos.ok, sueltos.req]).toEqual([false, [false, true, true, false]]); // la primera sin puente: B+C (0110); luego A+D
  });
});

describe("Maestro: enclavamiento", () => {
  const sol: [string, string][] = SOL[2]!.slice(2).split(",").map((c) => c.split("-") as [string, string]);
  it("el relé se mantiene al soltar MARCHA y PARO lo corta (memoria entre pasos)", () => {
    expect(corridaMaestro(2, sol).map((f) => [f.bob, f.abre])).toEqual([[false, false], [true, true], [true, true], [false, false], [false, false], [false, false]]);
  });
  it("errores del boceto: R también salta el PARO; sin R se para al soltar; pulsador en el motor se quema", () => {
    const r = corridaMaestro(2, [["P", "S1"], ["S2", "M1"], ["M2", "K"], ["P", "R1"], ["R2", "K"], ["P12", "Q1"], ["Q2", "MOT"]]).at(-1)!;
    expect([r.i, r.ok, r.abre]).toEqual([3, false, true]);
    const sinR = corridaMaestro(2, [["P", "S1"], ["S2", "M1"], ["M2", "K"], ["P12", "Q1"], ["Q2", "MOT"]]).at(-1)!;
    expect([sinR.i, sinR.abre]).toEqual([2, false]);
    expect(ev(ej(2), "m:P12-M1,M2-MOT")).toBe("se quema");
    expect(ev(ej(2), "m:P-P12")).toBe("se quema");
  });
});

describe("Maestro: formas inválidas → null", () => {
  it.each([[1, "c:P-A1"], [1, ""], [1, "m"], [1, "m:P-X9"], [1, "m:P-P"], [0, "m:P-A1;nc:E"], [1, "m:P-A1,P-B1;nc:EE"], [1, "m:P-A1;nc:Z"], [1, "m:P-A1;nc:e"],
    [1, "m:P-A1;nc:E;nc:A"], [1, "m:P-A1;xx:E"], [0, "m:P-D1;nc:"], [1, "m:" + Array(13).fill("P-A1").join(",")]] as const)("nivel %i: %s", (n, p) => {
    expect(ev(ej(n), p)).toBeNull();
  });
  it("el sufijo nc: solo en la avería; en N3 los bornes del relé, sin N", () => {
    expect(ev(ej(2), "m:P-N")).toBeNull();
    expect(ev(ej(1), "m:;nc:")).toBe("mal");
  });
});

describe("Maestro: bot y tiempos", () => {
  it("candidatos: alguno aprueba y alguno falla en cada nivel", () => {
    for (const e of [ej(0), ...AVERIAS.map((_, a) => ej(1, a)), ej(2)]) {
      const v = candidatos(e).map((p) => ev(e, p));
      expect(v).toContain("correcto");
      expect(v.some((x) => x !== "correcto")).toBe(true);
      expect(v).not.toContain(null);
    }
  });
  it("sorteo: la avería solo en N1 y en rango", () => {
    for (let s = 0; s < 50; s++) { const e = sortearCompuertaMaestro(mulberry32(s), 1); expect(e.averia).toBeGreaterThanOrEqual(0); expect(e.averia).toBeLessThan(3); }
    expect(sortearCompuertaMaestro(mulberry32(1), 0)).toEqual(ej(0));
  });
});

describe("Maestro: multa de 15 s en el árbitro", () => {
  const partida = (practica = false) => {
    const out: Record<string, ServerMsg[]> = { p1: [], p2: [] };
    const arb = new Arbiter((peer, m) => out[peer]!.push(m), { now: () => 0, ejercicios: true, mecanica: "compuerta", modo: "maestro", semilla: 5, countdownMs: 0, practica });
    arb.handle("p1", { t: "hello", alias: "ana", version: PROTOCOL_VERSION });
    if (!practica) arb.handle("p2", { t: "hello", alias: "beto", version: PROTOCOL_VERSION });
    arb.handle("p1", { t: "ready" }); if (!practica) arb.handle("p2", { t: "ready" }); arb.tick();
    return { arb, out };
  };
  it("1v1/bot: el start trae modo y 210 s; un PROBAR fallido resta 15 s; el acierto no", () => {
    const { out, arb } = partida();
    const st = out.p1!.find((x) => x.t === "start") as { modo: string; podLimiteMs: number; pod: PodView };
    expect([st.modo, st.podLimiteMs, arb.modo]).toEqual(["maestro", LIMITE_COMPUERTA_MAESTRO_MS[0], "maestro"]);
    const z = st.pod.zonas[0]!.zona;
    arb.handle("p1", { t: "test", seq: 1, t0: 0, zone: z, pieza: "m:#1" });
    expect(out.p1!.slice(-2)).toMatchObject([{ t: "result", veredicto: "mal" }, { t: "pista-cobrada", multaMs: MULTA_PROBAR_MS, podRestanteMs: LIMITE_COMPUERTA_MAESTRO_MS[0] - MULTA_PROBAR_MS }]);
    const n = out.p1!.length;
    arb.handle("p1", { t: "test", seq: 2, t0: 0, zone: z, pieza: `${SOL[0]}#2` });
    expect(out.p1!.length).toBe(n + 1); // espera del fallo: un reject, sin multa
    expect(out.p1!.at(-1)!.t).not.toBe("pista-cobrada");
  });
  it("práctica: sin cuenta atrás no resta; solo cuenta el fallo", () => {
    const { out, arb } = partida(true);
    const st = out.p1!.find((x) => x.t === "start") as { pod: PodView };
    arb.handle("p1", { t: "test", seq: 1, t0: 0, zone: st.pod.zonas[0]!.zona, pieza: "m:#1" });
    expect(out.p1!.at(-1)).toMatchObject({ t: "result", veredicto: "mal" });
    expect(out.p1!.some((x) => x.t === "pista-cobrada")).toBe(false);
  });
});
