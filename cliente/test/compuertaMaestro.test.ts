/** Compuerta Maestro: la jugada de la pantalla la juzga el árbitro igual, explicaciones sin regalar el cableado, topes y ruta de los cables. */
import { describe, expect, it } from "vitest";
import { AVERIAS, corridaMaestro, evaluarCompuertaMaestro, jugadaMaestro, topeMaestro, type EjCompuertaMaestro } from "../../spike/src/engine/ejercicios";
import { cajasMae, diagnosticoMaestro, LUGAR_M, ncTexto, rutaMae, textoTope } from "../src/retos/compuertaMaestro";

type C = [string, string][];
const ej = (nivel: number, averia?: number): EjCompuertaMaestro => ({ tipo: "compuerta", modo: "maestro", nivel, ...(averia !== undefined && { averia }) });
const diag = (n: number, c: C, nc = n === 2 ? "S" : "") => diagnosticoMaestro(n, corridaMaestro(n, c, nc).at(-1)!, nc);
const SOL: C[] = [[["P", "A1"], ["P", "B1"], ["A2", "B2"], ["A2", "C1"], ["C1", "D1"], ["C2", "N"], ["D2", "N"]], [["P", "A1"], ["P", "B1"], ["A2", "E1"], ["B2", "E1"], ["E2", "N"]],
  [["P", "S1"], ["S2", "M1"], ["M2", "K"], ["S2", "R1"], ["R2", "K"], ["P12", "Q1"], ["Q2", "MOT"]]];

describe("jugada", () => {
  it("lo que la pantalla da por bueno lo aprueba el árbitro (N2: con ;nc: en el orden A, B, E)", () => {
    expect(evaluarCompuertaMaestro(ej(0), jugadaMaestro(SOL[0]!))).toBe("correcto");
    for (let a = 0; a < 3; a++) expect(evaluarCompuertaMaestro(ej(1, a), jugadaMaestro(SOL[1]!, ncTexto(new Set(["E"]))))).toBe("correcto");
    expect(evaluarCompuertaMaestro(ej(2), jugadaMaestro(SOL[2]!))).toBe("correcto");
    expect(ncTexto(new Set(["E", "A"]))).toBe("AE");
    expect(jugadaMaestro([["P", "A1"]], "")).toBe("m:P-A1;nc:");
  });
  it("tope: la tabla sale bien pero se pasa; el texto lo dice sin dar el cableado", () => {
    const ocho: C = [["P", "A1"], ["P", "B1"], ["A2", "C1"], ["A2", "D1"], ["B2", "C1"], ["B2", "D1"], ["C2", "N"], ["D2", "N"]];
    expect(topeMaestro(ej(0), ocho, "")).toEqual({ que: "cables", n: 8, max: 7 });
    expect(textoTope({ que: "cables", n: 8, max: 7 })[0]).toBe("CUMPLE, PERO CON 8 CABLES");
    const todo: C = [["P", "E1"], ["E2", "A1"], ["E2", "B1"], ["A2", "N"], ["B2", "N"]];
    expect(topeMaestro(ej(1, 0), todo, "E")!.que).toBe("cambios");
    expect(textoTope(topeMaestro(ej(1, 0), todo, "E")!)[1]).toMatch(/no rehace todo/);
    expect(topeMaestro(ej(1, 0), SOL[1]!, "E")).toBeNull();
  });
});

describe("explicación de la primera fila o paso que falla", () => {
  it("dice qué camino sobra o falta, sin nombrar bornes ni cables", () => {
    const av = AVERIAS.map((a, i) => diagnosticoMaestro(1, corridaMaestro(1, a.cables as unknown as C, a.nc).at(-1)!, a.nc) + i);
    const textos = [diag(0, []), diag(0, [["P", "A1"], ["P", "B1"], ["A2", "C1"], ["B2", "D1"], ["C2", "N"], ["D2", "N"]]), ...av,
      diag(2, [["P", "S1"], ["S2", "M1"], ["M2", "K"], ["P", "R1"], ["R2", "K"], ["P12", "Q1"], ["Q2", "MOT"]]), diag(2, [["P", "S1"], ["S2", "M1"], ["M2", "K"], ["P12", "Q1"], ["Q2", "MOT"]]),
      diag(2, [["P12", "MOT"]]), diag(2, [["P12", "M1"], ["M2", "MOT"]]), diag(2, [["P", "S1"], ["S2", "M1"], ["M2", "K"]])];
    expect(textos[0]).toMatch(/^Con B y D pulsados, la puerta no abrió y la tabla dice SÍ: falta un camino/);
    expect(textos[1]).toMatch(/^Con B y C pulsados, la puerta no abrió/);
    expect(textos[2]).toMatch(/^Con B y E pulsados, la puerta abrió .*o E no corta al pulsarlo/); // avería 0
    expect(textos[3]).toMatch(/^Con B pulsado, la puerta no abrió .*E está suelto/); // avería 1
    expect(textos[4]).toMatch(/^Sin pulsar nada, la puerta abrió .*Ojo: A era NA/); // avería 2
    expect(textos[5]).toMatch(/^Paso 4 \(PARO pulsado\): el motor siguió/);
    expect(textos[6]).toMatch(/^Paso 3 \(soltaste MARCHA\): el motor se paró/);
    expect(textos[7]).toMatch(/^Paso 1: el motor giró sin el relé/);
    expect(textos[8]).toMatch(/el pulsador M se quemó/);
    expect(textos[9]).toMatch(/^Paso 2: el relé se activó, pero el motor no giró/);
    for (const t of textos) expect(t).not.toMatch(/\b(A|B|C|D|E|M|S|R|Q)[12]\b|P12|MOT|m:/);
  });
});

describe("ruta de los cables", () => {
  const bez = (q: number[][], t: number): number[] => (q.length > 1 ? bez(q.slice(1).map((p, i) => [q[i]![0]! + (p[0]! - q[i]![0]!) * t, q[i]![1]! + (p[1]! - q[i]![1]!) * t]), t) : q[0]!);
  const pisa = (n: number, a: string, b: string) => {
    const q = [LUGAR_M[n]!.pos[a]!, ...rutaMae(n, a, b), LUGAR_M[n]!.pos[b]!] as number[][];
    return cajasMae(n, a, b).filter(([x0, y0, x1, y1]) => Array.from({ length: 38 }, (_, k) => bez(q, 0.025 * (k + 1))).some(([x, y]) => x! > x0! && x! < x1! && y! > y0! && y! < y1!));
  };
  it("los cables de las soluciones y de las averías esquivan bornes, pulsadores, cajas y rótulos", () => {
    const todos = [...SOL.map((c, n) => [n, c] as const), ...AVERIAS.map((a) => [1, a.cables as unknown as C] as const)];
    for (const [n, c] of todos) for (const [a, b] of c) expect(pisa(n, a, b), `N${n + 1} ${a}-${b}`).toEqual([]);
  }, 60_000);
});
