/** Compuerta TÉCNICO (boceto propuestas/BOCETO-COMPUERTA-TECNICO.html): tabla de verdad, paro NC y relé. */
import { describe, expect, it } from "vitest";
import { mulberry32 } from "../src/engine/generador.js";
import { NIV_COMPUERTA_TECNICO, candidatosCompuertaTecnico, cerradosTecnico, circuitoTecnico, evaluarCompuertaTecnico, filaQueFalla, filaTabla, sortearCompuertaTecnico, type EjCompuertaTecnico } from "../src/engine/ejercicios/compuertaTecnico.js";
import { evaluarCompuerta } from "../src/engine/ejercicios/compuerta.js";

const e = (nivel: number): EjCompuertaTecnico => sortearCompuertaTecnico(mulberry32(1), nivel);
const ev = (n: number, p: string) => evaluarCompuertaTecnico(e(n), p);

describe("compuerta Técnico: tabla y contactos", () => {
  it("las filas van con A como bit alto y el NC conduce suelto", () => {
    expect([0, 1, 4, 7].map(filaTabla)).toEqual([[false, false, false], [false, false, true], [true, false, false], [true, true, true]]);
    expect(cerradosTecnico(1, [true, false, false])).toEqual(["A", "E"]);
    expect(cerradosTecnico(1, [false, false, true])).toEqual([]);
    expect(cerradosTecnico(0, [true, false, true])).toEqual(["A", "C"]);
  });
  it("sorteo fijo y acotado", () => {
    expect([e(-3).nivel, e(1.7).nivel, e(9).nivel]).toEqual([0, 1, 2]);
    expect(e(0)).toEqual({ tipo: "compuerta", modo: "tecnico", nivel: 0 });
  });
});

describe("N1 · TABLA DE VERDAD: (A y B) o C", () => {
  it("la solución del boceto aprueba; la de Novato, todo en paralelo o nada, no", () => {
    expect(ev(0, "c:P-A1,A2-B1,B2-N,P-C1,C2-N")).toBe("correcto");
    expect(ev(0, "c:C2-N,P-C1,B2-N,A2-B1,P-A1")).toBe("correcto"); // el orden no importa
    expect(ev(0, "c:P-A1,A2-B1,B2-C1,C2-N")).toBe("mal");
    expect(filaQueFalla(0, [["P", "A1"], ["A2", "N"], ["P", "B1"], ["B2", "N"], ["P", "C1"], ["C2", "N"]])).toMatchObject({ i: 2, abre: true }); // solo B abre
    expect(ev(0, "c:")).toBe("mal");
    expect(filaQueFalla(0, [])).toMatchObject({ i: 1, abre: false }); // C sola debe abrir
  });
});

describe("N2 · PARO DE EMERGENCIA: (A o B) y no E", () => {
  it("E en serie aprueba; en paralelo abre sin pulsar nada", () => {
    expect(ev(1, "c:P-A1,P-B1,A2-E1,B2-E1,E2-N")).toBe("correcto");
    expect(ev(1, "c:P-A1,P-B1,A2-N,B2-N,P-E1,E2-N")).toBe("mal");
    expect(filaQueFalla(1, [["P", "A1"], ["P", "B1"], ["A2", "N"], ["B2", "N"], ["P", "E1"], ["E2", "N"]])).toMatchObject({ i: 0, abre: true });
    expect(filaQueFalla(1, [["P", "A1"], ["P", "B1"], ["A2", "N"], ["B2", "N"]])).toMatchObject({ i: 3, abre: true }); // sin E: el paro no corta
    expect(ev(1, "c:P-E1,E2-N")).toBe("mal");
  });
});

describe("N3 · RELÉ: A y (B o C)", () => {
  const SOL = "c:P-A1,A2-B1,A2-C1,B2-K,C2-K,P12-R1,R2-MOT";
  it("los pulsadores mueven la bobina y el contacto el motor", () => {
    expect(ev(2, SOL)).toBe("correcto");
    const c = [["P", "A1"], ["A2", "B1"], ["A2", "C1"], ["B2", "K"], ["C2", "K"], ["P12", "R1"], ["R2", "MOT"]] as [string, string][];
    expect(circuitoTecnico(2, c, ["A", "B"])).toMatchObject({ bob: true, abre: true, quema: null });
    expect(circuitoTecnico(2, c, ["A"])).toMatchObject({ bob: false, abre: false });
  });
  it("se quema: pulsador en el camino del motor, 12 V en la bobina o las dos fuentes unidas", () => {
    expect(ev(2, "c:P12-A1,A2-B1,A2-C1,B2-MOT,C2-MOT")).toBe("se quema");
    expect(filaQueFalla(2, [["P12", "A1"], ["A2", "MOT"]])).toMatchObject({ i: 4, quema: { que: "pulsador", k: "A" } });
    expect(ev(2, "c:P12-K")).toBe("se quema");
    expect(filaQueFalla(2, [["P12", "K"]])!.quema).toEqual({ que: "bobina" });
    expect(filaQueFalla(2, [["P", "P12"]])!.quema).toEqual({ que: "fuentes" });
    // el contacto del relé une 5 V y 12 V cuando la bobina se activa
    expect(filaQueFalla(2, [["P", "A1"], ["A2", "B1"], ["A2", "C1"], ["B2", "K"], ["C2", "K"], ["P12", "R1"], ["P", "R2"], ["R2", "MOT"]])).toMatchObject({ i: 5, quema: { que: "fuentes" } });
  });
  it("errores sin quemar: sin el circuito de 12 V, o el motor directo a 12 V", () => {
    expect(ev(2, "c:P-A1,A2-B1,A2-C1,B2-K,C2-K")).toBe("mal");
    expect(filaQueFalla(2, [["P12", "MOT"]])).toMatchObject({ i: 0, abre: true, bob: false, quema: null });
    // un relé que se alimenta por su propio contacto no arranca solo
    expect(circuitoTecnico(2, [["P", "R1"], ["R2", "K"]], []).bob).toBe(false);
  });
});

describe("forma de la jugada", () => {
  it("null si no tiene la forma o usa bornes de otro nivel", () => {
    for (const p of ["", "x:P-N", "c:P-P", "c:P-A1-B1", "c:P-Z9", "c:P-", "c:" + Array(13).fill("P-A1").join(",")]) expect(ev(0, p), p).toBeNull();
    expect(ev(0, "c:P-E1")).toBeNull(); // E solo en el nivel 2
    expect(ev(1, "c:P-C1")).toBeNull();
    expect(ev(2, "c:P-N")).toBeNull(); // en el relé no hay N
    expect(ev(0, "c:P-K")).toBeNull();
    expect(ev(2, "c:P-A1,A2-K")).toBe("mal");
  });
});

describe("candidatos del bot", () => {
  it("el primero aprueba y alguno falla, en los 3 niveles", () => {
    for (let n = 0; n < 3; n++) {
      const v = candidatosCompuertaTecnico(e(n)).map((p) => ev(n, p));
      expect(v[0], `nivel ${n}`).toBe("correcto");
      expect(v.slice(1).every((x) => x === "mal" || x === "se quema"), `nivel ${n}`).toBe(true);
    }
    expect(candidatosCompuertaTecnico(e(2)).map((p) => ev(2, p))).toContain("se quema");
  });
  it("Novato sigue igual", () => {
    expect(evaluarCompuerta({ tipo: "compuerta", nivel: 2 }, "c:P-A1,P-B1,A2-C1,B2-C1,C2-N")).toBe("correcto");
    expect(evaluarCompuerta({ tipo: "compuerta", nivel: 0 }, "c:P-E1")).toBeNull();
  });
});

describe("pistas", () => {
  it("no dan cables ni bornes; la 2.ª de la tabla dice qué camino sobra sin preguntar", () => {
    for (const L of NIV_COMPUERTA_TECNICO) for (const t of L.pistas) expect(t).not.toMatch(/\b(A|B|C|E)[12]\b|P12|MOT|c:/);
    const p2 = NIV_COMPUERTA_TECNICO[0].pistas[1];
    expect(p2).not.toMatch(/\?/);
    expect(p2).toMatch(/A sola no abre y B sola tampoco/);
  });
});
