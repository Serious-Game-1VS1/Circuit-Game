import { describe, expect, it } from "vitest";
import { casosCompuerta, cerradosCompuerta, debeAbrir, NIV_COMPUERTA } from "../../spike/src/engine/ejercicios";
import { avisoCompuerta } from "../src/retos/compuertaAviso";
import { Ciclo, diagnostico } from "../src/retos/compuerta";
import { analizarCompuerta } from "../../spike/src/engine/ejercicios";

type C = [string, string][];
const SOL: C[] = [
  [["P", "A1"], ["A2", "B1"], ["B2", "N"]],
  [["P", "A1"], ["P", "B1"], ["A2", "N"], ["B2", "N"]],
  [["P", "A1"], ["P", "B1"], ["A2", "C1"], ["B2", "C1"], ["C2", "N"]],
];
/** Caso real: C queda en derivación y la puerta abre aunque C (NC) esté pulsado. */
const REAL: C = [["P", "A1"], ["B1", "A2"], ["A2", "C1"], ["C2", "B2"], ["C1", "N"]];
const letras = (n: number, req: boolean[]) => [...NIV_COMPUERTA[n]!.p].filter((_, i) => req[i]);

describe("aviso «abre de más / no abre» (compuertaAviso)", () => {
  it("un circuito correcto nunca lo muestra: soluciones de los 3 niveles × los 2^k estados", () => {
    for (const n of [0, 1, 2]) for (const r of casosCompuerta(n)) for (const caso of casosCompuerta(n)) expect(avisoCompuerta(n, SOL[n]!, letras(n, r), caso)).toBeNull();
  });
  it("caso real de CABINA: con solo A pulsado avisa que abre de más, sin decir qué cable poner", () => {
    const t = avisoCompuerta(2, REAL, ["A", "C"], [true, false, true]);
    expect(t).toBe("¡Ojo, abre de más! Con solo A y C pulsados, la puerta se abre y no debía. La corriente rodeó C (pulsado, debe cortar).");
    expect(t).not.toMatch(/[ABC][12]|cable/);
  });
  it("si falta un camino, avisa que no abre", () => {
    expect(avisoCompuerta(1, SOL[0]!, ["A"], [true, false])).toBe("¡Ojo, no abre! Con solo A pulsado, la puerta sigue cerrada y debía abrir. Con uno debe bastar (A O B) y este solo no puede.");
  });
  it("avisa justo cuando la puerta no cumple la regla, y coincide con el diagnóstico de fallo", () => {
    const circuitos: C[] = [...SOL, REAL, [["P", "N"]], [], [["P", "A1"], ["A2", "N"]]];
    for (const n of [0, 1, 2]) for (const cab of circuitos) for (const r of casosCompuerta(n)) {
      const luz = analizarCompuerta(cab, cerradosCompuerta(n, r)).luz, a = avisoCompuerta(n, cab, letras(n, r), r);
      expect(a === null).toBe(luz === debeAbrir(n, r));
      if (a) expect(a.includes("abre de más")).toBe(diagnostico(n, r, luz).includes("se abrió y no debía"));
    }
  });
  it("solo habla del caso en curso: con otros pulsadores (pasos intermedios u otros casos) calla", () => {
    // caso en curso «solo B pulsado» (cerrada); al pasar por «B y C» la puerta no abre y la regla lo pide, pero no se avisa
    expect(avisoCompuerta(2, REAL, ["B", "C"], [false, true, false])).toBeNull();
    expect(avisoCompuerta(2, REAL, ["A"], [false, false, false])).toBeNull(); // caso «nada pulsado», A aún apretado
    expect(avisoCompuerta(2, REAL, ["A"], null)).toBeNull(); // sin caso en curso
    const circuitos: C[] = [REAL, [["P", "N"]], [], [["P", "A1"], ["A2", "N"]]];
    for (const n of [0, 1, 2]) for (const cab of circuitos) for (const caso of casosCompuerta(n)) for (const r of casosCompuerta(n))
      if (r.some((x, i) => x !== caso[i])) expect(avisoCompuerta(n, cab, letras(n, r), caso)).toBeNull();
  });
  it("no es un intento: mantener una combinación que avisa no manda jugada ni marca fallo", () => {
    let enviados = 0;
    const c = new Ciclo(2, { luz: (req) => analizarCompuerta(REAL, cerradosCompuerta(2, req)).luz, enviar: () => { enviados++; } }, () => null, () => 0.5);
    c.ya(); // ¡YA ESTÁ!: el 1.er caso empieza ya
    const otro = c.sit!.req.map((x) => !x);
    for (let i = 0; i < 50; i++) c.avanza(100, otro);
    expect([enviados, c.fallo, c.modo]).toEqual([0, null, "probar"]);
  });
});
