import { describe, expect, it } from "vitest";
import { FUSIBLE } from "../../spike/src/engine/ejercicios";
import { errorMedido, gestoBanco, girar, medicion, medido, nuevoEstado, verifica, type Estado } from "../src/retos/voltaje";

/** Hace el gesto que enseña la mano; al ajustar, el alumno elige el voltaje (la mano no lo dice). */
function hazlo(E: Estado) {
  const g = gestoBanco(E)!;
  if (g.t === "girar") girar(E, 0.2);
  else if (g.t === "ajustar") girar(E, (6.2 - E.vraw) / 12);
  else if (g.t === "dial") E.modo = g.m;
  else if (g.t === "puente") E.puente = !E.puente;
  else if (g.t === "punta") E.sonda[g.c] = g.a;
  E.toco = true;
  const r = medicion(E);
  expect(Math.abs(r.iExtra), "no funde el fusible").toBeLessThanOrEqual(FUSIBLE);
  expect(errorMedido(E, r) ?? "", "no cuenta un fallo").not.toMatch(/negativo|vSerie|aPuente/);
  verifica(E, r);
  return g.t;
}
const sigue = (E: Estado) => { const pasos: string[] = []; while (!medido(E) && pasos.length < 20) pasos.push(hazlo(E)); return pasos; };

describe("la mano de voltaje (Novato, nivel 1)", () => {
  it("siguiéndola se completa: perilla, voltaje y corriente", () => {
    const E = nuevoEstado(0);
    expect(sigue(E)).toEqual(["girar", "dial", "punta", "punta", "ajustar", "puente", "dial", "punta", "punta"]);
    expect(medido(E)).toBe(true);
    expect(gestoBanco(E)).toBeNull();
  });
  it("si mide primero la corriente o mueve la perilla después, también termina", () => {
    const E = nuevoEstado(0);
    girar(E, 0.5); E.puente = false; E.modo = "A"; E.sonda = { r: "P1", k: "P2" }; verifica(E, medicion(E));
    sigue(E);
    expect(medido(E)).toBe(true);
    girar(E, 0.1);
    sigue(E);
    expect(medido(E)).toBe(true);
  });
  it("con una punta en el + y otra en el −, primero la saca del + y no manda el dial a mA", () => {
    const E = nuevoEstado(0);
    girar(E, 0.5); E.fV = "v6"; E.puente = false; E.sonda = { r: "P1", k: "M-" };
    expect(gestoBanco(E)).toEqual({ t: "punta", c: "r", a: "F1" });
  });
});
