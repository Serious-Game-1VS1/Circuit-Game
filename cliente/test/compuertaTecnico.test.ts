/** Compuerta Técnico: la jugada de la pantalla la juzga el árbitro igual, la explicación de la fila que falla no regala el cableado y el tope de cables. */
import { describe, expect, it } from "vitest";
import { bornesCompuertaTecnico, evaluarCompuertaTecnico, filaQueFalla, jugadaCompuerta, sortearCompuertaTecnico } from "../../spike/src/engine/ejercicios";
import { mulberry32 } from "../../spike/src/engine/generador";
import { cajasTec, conectarTec, diagnosticoTecnico, LUGAR, rutaTec, TOPE_CABLES_TEC } from "../src/retos/compuertaTecnico";

type C = [string, string][];
const e = (n: number) => sortearCompuertaTecnico(mulberry32(3), n);
const diag = (n: number, c: C) => diagnosticoTecnico(n, filaQueFalla(n, c)!);

describe("jugada", () => {
  it("los cables que cumplen la tabla en pantalla los aprueba el árbitro", () => {
    const sol: C[] = [[["P", "A1"], ["A2", "B1"], ["B2", "N"], ["P", "C1"], ["C2", "N"]], [["P", "A1"], ["P", "B1"], ["A2", "E1"], ["B2", "E1"], ["E2", "N"]],
      [["P", "A1"], ["A2", "B1"], ["A2", "C1"], ["B2", "K"], ["C2", "K"], ["P12", "R1"], ["R2", "MOT"]]];
    sol.forEach((c, n) => { expect(filaQueFalla(n, c)).toBeNull(); expect(evaluarCompuertaTecnico(e(n), jugadaCompuerta(c))).toBe("correcto"); });
  });
});

describe("explicación de la primera fila que falla", () => {
  it("dice qué camino sobra o falta, sin nombrar bornes ni cables", () => {
    const textos = [
      diag(0, []), diag(0, [["P", "A1"], ["A2", "N"], ["P", "B1"], ["B2", "N"], ["P", "C1"], ["C2", "N"]]),
      diag(1, [["P", "A1"], ["P", "B1"], ["A2", "N"], ["B2", "N"], ["P", "E1"], ["E2", "N"]]),
      diag(2, [["P", "A1"], ["A2", "B1"], ["A2", "C1"], ["B2", "K"], ["C2", "K"]]), diag(2, [["P12", "MOT"]]), diag(2, [["P12", "A1"], ["A2", "MOT"]]),
    ];
    expect(textos[0]).toBe("Con C pulsado, la puerta no abrió y la tabla dice SÍ: falta un camino hasta la resistencia que pase solo por C.");
    expect(textos[1]).toBe("Con B pulsado, la puerta abrió y la tabla dice NO: la corriente llegó a la resistencia sin pasar por A ni C.");
    expect(textos[2]).toMatch(/sin pasar por A ni B\. Ojo: E es NC/);
    expect(diag(1, [["P", "A1"], ["P", "B1"], ["A2", "N"], ["B2", "N"]])).toMatch(/^Con B y E pulsados, .*no pasa por E/);
    expect(textos[3]).toMatch(/la bobina se activó, pero el motor no giró/);
    expect(textos[4]).toMatch(/^Sin pulsar nada, el motor giró sin que el relé se activara/);
    expect(textos[5]).toMatch(/el pulsador A se quemó/);
    for (const t of textos) expect(t).not.toMatch(/\b(A|B|C|E)[12]\b|P12|MOT|c:/);
  });
  it("las dos quemaduras sin pulsador", () => {
    expect(diag(2, [["P12", "K"]])).toMatch(/bobina K le llegaron 12 V/);
    expect(diag(2, [["P", "P12"]])).toMatch(/5 V con el de 12 V/);
  });
});

describe("cables", () => {
  it("sin repetidos, sin bucles y con tope", () => {
    const c: C = [];
    expect([conectarTec(c, "P", "A1"), conectarTec(c, "A1", "P"), conectarTec(c, "P", "P")]).toEqual([true, false, false]);
    for (let i = 0; i < 20; i++) conectarTec(c, "P", `X${i}`);
    expect(c.length).toBe(TOPE_CABLES_TEC);
  });
});

describe("ruta de los cables", () => {
  const bez = (q: number[][], t: number): number[] => (q.length > 1 ? bez(q.slice(1).map((p, i) => [q[i]![0]! + (p[0]! - q[i]![0]!) * t, q[i]![1]! + (p[1]! - q[i]![1]!) * t]), t) : q[0]!);
  /** Cajas (pulsadores, piezas, rótulos y otros bornes) que pisa el cable a–b. */
  const pisa = (n: number, a: string, b: string) => {
    const q = [LUGAR[n]!.pos[a]!, ...rutaTec(n, a, b), LUGAR[n]!.pos[b]!] as number[][];
    return cajasTec(n, a, b).filter(([x0, y0, x1, y1]) => Array.from({ length: 38 }, (_, k) => bez(q, 0.025 * (k + 1))).some(([x, y]) => x! > x0! && x! < x1! && y! > y0! && y! < y1!));
  };
  it("en la tabla y en el paro, ningún cable tapa un borne, un pulsador ni un rótulo (NA, NC, la pila, el LED)", () => {
    for (const n of [0, 1]) { const bs = bornesCompuertaTecnico(n);
      for (const a of bs) for (const b of bs) if (a < b) expect(pisa(n, a, b), `N${n} ${a}-${b}`).toEqual([]); }
  }, 60_000);
  it("en el relé, los cables de la solución esquivan bornes, rótulos (K, R1, R2, 400 mA) y cajas", () => {
    for (const [a, b] of [["P", "A1"], ["A2", "B1"], ["A2", "C1"], ["B2", "K"], ["C2", "K"], ["P12", "R1"], ["R2", "MOT"]] as const) expect(pisa(2, a, b), `${a}-${b}`).toEqual([]);
  }, 60_000);
});
