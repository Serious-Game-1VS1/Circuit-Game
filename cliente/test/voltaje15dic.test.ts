import { describe, expect, it } from "vitest";
import { xEtiqueta } from "../src/podio";
import { DIAG, diagnostico, FUNDIDO_FUS, HUECO, medicion, nuevoEstado, pasoMedir, reponer, textoPuente } from "../src/retos/voltaje";
import * as VT from "../src/retos/voltajeTecnico";
import { sortearVoltajeTecnico } from "../../spike/src/engine/ejercicios";
import { mulberry32 } from "../../spike/src/engine/generador";

describe("prueba 15-dic de voltaje", () => {
  it("fusible: con las puntas puestas se rechaza; sin ellas queda puesto (y el cartel se quita en la vista)", () => {
    const E = nuevoEstado(0); E.fusOk = false; E.sonda = { r: "P1", k: null };
    expect(reponer(E, "fus")).toEqual(["CAMBIAR FUSIBLE", "Saca primero las puntas.", "puntas"]);
    E.sonda = { r: null, k: null };
    expect(reponer(E, "fus")).toBeNull();
    expect(E.fusOk).toBe(true);
    expect(reponer(E, "fus")?.[0]).toBe("NO HACE FALTA");
  });
  it("foco nuevo con la perilla alta: no se pone ni cuenta fallo, y explica por qué; con la perilla baja, sí", () => {
    const E = nuevoEstado(0); E.vraw = E.vset = 12; E.quemada = true;
    const no = reponer(E, "foco");
    expect(no?.[1]).toMatch(/también se fundiría/);
    expect(no?.[2]).toBeUndefined();
    expect(E.quemada).toBe(true);
    E.vraw = E.vset = 6;
    expect(reponer(E, "foco")).toBeNull();
    expect(E.quemada).toBe(false);
    const P = nuevoEstado(1); P.slots = ["+", "+", "+", "+"]; P.quemada = true; // 6 V a un foco de 4,5 V
    expect(reponer(P, "foco")?.[0]).toBe("VOLTAJE AÚN ALTO");
    expect(medicion(P).vL).toBeGreaterThan(0); // sigue el circuito de siempre
  });
  it("las pistas orientan sin decir qué tocar, y la de V = P/I no usa una corriente que pueda salir en el sorteo", () => {
    expect(DIAG.reves).not.toMatch(/tócala|girarla/i);
    expect(DIAG.vSerie).not.toMatch(/gira el dial|a mA/i);
    expect(DIAG.aPuente).not.toMatch(/Quítalo/);
    for (const mA of [100, 150, 200, 300]) expect(VT.NIV[0]!.pistas.join(" ")).not.toContain(`${mA} mA`);
  });
  it("prueba de aprendizaje: con un hueco en el portapilas la pista explica la lectura (−3,00 V) en vez de «puntas al revés»", () => {
    const E = nuevoEstado(1); E.slots = [null, "+", "+", "0"]; E.modo = "V"; E.sonda = { r: "P1", k: "C1" };
    const m = medicion(E);
    expect(m.lect!).toBeLessThan(-2.9);
    expect(diagnostico(E, m)).toBe("hueco");
    expect(HUECO).toMatch(/abierto.*otras pilas/);
    const e = sortearVoltajeTecnico(mulberry32(3), 1), T = VT.nuevoEstado(e); T.slots[0] = null; T.modo = "V"; T.sonda = { r: "P1", k: "C1" };
    expect(VT.diagnostico(e, T, VT.medicion(e, T))).toBe("hueco");
  });
  it("prueba de aprendizaje: fusible, foco fundido, puente, divisor y P = V·I se explican sin dar el resultado", () => {
    expect(FUNDIDO_FUS).toMatch(/demasiada corriente.*proteger/);
    expect(DIAG.fusible).toMatch(/multímetro/);
    expect((DIAG.fundido as (n: number) => string)(0)).toMatch(/brilló de más, se calentó y se fundió/);
    expect(textoPuente("foco")).toMatch(/tocándolo/);
    expect(pasoMedir(true, false, "foco")).toMatch(/toca el puente/);
    for (const t of [...VT.NIV[2]!.pistas, ...VT.NIV[0]!.pistas]) expect(t.length, t).toBeLessThanOrEqual(120);
    expect(VT.NIV[2]!.pistas[0]).toMatch(/Más ohmios en R2, más voltaje/);
    expect(VT.NIV[0]!.pistas[1]).toMatch(/P = V · I/);
    expect(VT.NIV[1]!.pistas[0]).toMatch(/consume corriente/);
  });
  it("carrera: la etiqueta no se sale por la izquierda mientras la nave entra; lejos del borde va centrada sobre la nave", () => {
    expect(-110 + xEtiqueta(-110, 120) - 60).toBeGreaterThanOrEqual(0);
    expect(40 + xEtiqueta(40, 120) - 60).toBeGreaterThanOrEqual(0);
    expect(xEtiqueta(128, 120)).toBe(0);
  });
});
