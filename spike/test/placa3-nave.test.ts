import { describe, expect, it } from "vitest";
import {
  AGUANTE_S, ANTES_S, CAP_ID, ENTRADA, FILAS_NAVE, NAVE, NAVE_LUCES, NAVE_REF, OPCIONES_NAVE, codificar, evaluarPlaca3, fotoNave,
  conFijos, decodificar, naveEmergencia, naveMotor, problemaNave, quemanNave, revisarNave, unir, validarProblema, type Montaje3,
} from "../src/engine/placa3";

const L = "L:rojo:1", F1 = "F:foco:1", F2 = "F:foco:2";
const mA = (x: number | undefined) => Math.abs(x ?? 0) * 1000;
/** Segundos que el LED sigue visible (≥ 2 mA) tras el corte. */
const vidaLed = (m: Montaje3) => revisarNave("nave2", m, 9).cuadros.filter((c) => c.e.sinPila && mA(c.piezas[L]) >= 2).length / 10;

describe("nave: problemas fijos", () => {
  it("la jugada viaja con filas de dos cifras (11 filas) y rechaza ceros a la izquierda", () => {
    const j = codificar(NAVE_REF.tormenta);
    expect(j).toMatch(/@9,2/);
    expect(decodificar(j, OPCIONES_NAVE.tormenta, FILAS_NAVE)).toEqual(NAVE_REF.tormenta);
    expect(decodificar("M:motor:1@09,2|", OPCIONES_NAVE.tormenta, FILAS_NAVE)).toBeNull();
    expect(decodificar("M:motor:1@10,2|", OPCIONES_NAVE.tormenta, FILAS_NAVE)).toBeNull(); // la pata de abajo saldría de la placa
    expect(decodificar("|10,4>-21", OPCIONES_NAVE.tormenta, FILAS_NAVE)).not.toBeNull();
    expect(decodificar("|11,4>-21", OPCIONES_NAVE.tormenta, FILAS_NAVE)).toBeNull();
    expect(decodificar(j, OPCIONES_NAVE.tormenta)).toBeNull(); // la placa clásica (Ruta) sigue con 4 filas
  });
  it("cada nivel: la referencia cumple con ±5 % y ninguna trampa cumple", () => {
    for (const p of NAVE) expect(validarProblema(problemaNave(p)), p).toBeNull();
  });
  it("el árbitro juzga la jugada con el incidente", () => {
    const z = (p: (typeof NAVE)[number]) => ({ volts: 9, plantilla: p, opciones: OPCIONES_NAVE[p] });
    expect(evaluarPlaca3(z("nave1"), codificar(NAVE_REF.nave1))).toBe("correcto");
    expect(evaluarPlaca3(z("nave2"), codificar(unir(NAVE_LUCES, naveEmergencia({ diodo: false }))))).toBe("mal");
    expect(evaluarPlaca3(z("nave2"), codificar(unir(NAVE_LUCES, naveEmergencia({ r: 100 }))))).toBe("se quema");
    expect(evaluarPlaca3(z("nave3"), codificar(unir(NAVE_LUCES, naveEmergencia(), naveMotor(false))))).toBe("mal");
  });
});

describe("nave 1: se funde un foco", () => {
  it("en paralelo la cabina sigue encendida", () => {
    const r = revisarNave("nave1", NAVE_REF.nave1, 9);
    expect(r.falla).toBeNull();
    const fin = r.cuadros.at(-1)!;
    expect(fin.e.fundido).toBe(F1);
    expect(mA(fin.piezas[F2])).toBeGreaterThan(95); // 9 V / 90 Ω
  });
  it("en serie la cabina queda a oscuras", () => {
    const serie: Montaje3 = { piezas: [{ id: "S:int:1", f: 0, c: 1, g: false }, { id: F1, f: 1, c: 2, g: false }, { id: F2, f: 2, c: 3, g: false }], cables: [["+0", "0,0"], ["3,4", "-4"]] };
    const r = revisarNave("nave1", serie, 9);
    expect(mA(r.cuadros[0]!.piezas[F1])).toBeCloseTo(9 / 181 * 1000, -0.5); // encienden a media luz
    expect(r.falla).toBe("serie");
    expect(mA(r.cuadros.at(-1)!.piezas[F2])).toBe(0);
  });
  it("sin interruptor que los apague", () => {
    expect(revisarNave("nave1", { piezas: NAVE_LUCES.piezas.filter((p) => p.id !== "S:int:1"), cables: [["+0", "1,0"], ["2,4", "-4"]] }, 9).falla).toBe("interruptor");
  });
});

describe("nave 2: apagón", () => {
  it("con diodo y capacitor el LED aguanta unos 4 s (470 Ω × 4700 µF = 2,2 s)", () => {
    const r = revisarNave("nave2", NAVE_REF.nave2, 9);
    expect(r.falla).toBeNull();
    expect(mA(r.cuadros[0]!.piezas[L])).toBeCloseTo((9 - 0.7 - 2) / 470 * 1000, -0.3); // ~13 mA tras el diodo
    const vida = vidaLed(NAVE_REF.nave2);
    expect(vida).toBeGreaterThanOrEqual(AGUANTE_S);
    expect(vida).toBeLessThan(5);
  });
  it("sin capacitor el LED se apaga al instante", () => {
    const m = unir(NAVE_LUCES, naveEmergencia({ cap: false }));
    expect(revisarNave("nave2", m, 9).falla).toBe("sinCapacitor");
    expect(vidaLed(m)).toBe(0);
  });
  it("sin diodo los focos vacían el capacitor: se ve la corriente ir hacia ellos", () => {
    const m = unir(NAVE_LUCES, naveEmergencia({ diodo: false })), r = revisarNave("nave2", m, 9);
    expect(r.falla).toBe("fuga");
    const tras = r.cuadros.find((c) => c.e.sinPila)!;
    expect(mA(tras.piezas[F1]) + mA(tras.piezas[F2])).toBeGreaterThan(10);
    expect(mA(tras.piezas[CAP_ID])).toBeGreaterThan(10); // sale del capacitor
    expect(vidaLed(m)).toBeLessThan(0.5);
  });
  it("diodo al revés: el LED no enciende", () => expect(revisarNave("nave2", unir(NAVE_LUCES, naveEmergencia({ diodo: "reves" })), 9).falla).toBe("led"));
  it("capacitor al revés: se daña", () => expect(revisarNave("nave2", unir(NAVE_LUCES, naveEmergencia({ cap: "reves" })), 9).falla).toBe("capReves"));
  it("100 Ω: el LED se quema", () => expect(revisarNave("nave2", unir(NAVE_LUCES, naveEmergencia({ r: 100 })), 9).falla).toBe("ledQuema"));
});

describe("nave 3: el motor hace corto", () => {
  it("fusible en el camino del motor: se funde solo él y lo demás sigue", () => {
    const r = revisarNave("nave3", NAVE_REF.nave3, 9), fin = r.cuadros.at(-1)!;
    expect(r.falla).toBeNull();
    expect(fin.e.fusibles).toEqual(["U:0.5:1"]);
    expect(mA(fin.piezas[F1])).toBeGreaterThan(90);
    expect(mA(fin.piezas[L])).toBeGreaterThan(10);
    const todo = fotoNave(NAVE_REF.nave3, 9);
    expect(Object.values(todo.cables).length).toBeGreaterThan(0);
    expect(mA(todo.piezas["U:0.5:1"])).toBeLessThan(500); // en marcha normal el fusible aguanta
  });
  it("sin fusible: corto de la pila", () => {
    const r = revisarNave("nave3", unir(NAVE_LUCES, naveEmergencia(), naveMotor(false)), 9);
    expect(r.falla).toBe("sinFusible");
    expect(r.cuadros.at(-1)!.corto).toBe(true);
  });
  it("el fusible en lugar del puente: el estudiante solo cambia un cable por la pieza", () => {
    const sin = conFijos(unir(NAVE_LUCES, naveEmergencia(), naveMotor(false)), 3), con = conFijos({ ...sin, piezas: [...sin.piezas, { id: "U:0.5:1", f: ENTRADA[2].f, c: ENTRADA[2].c, g: false }] }, 3);
    expect(sin.cables.some((k) => k.join() === ENTRADA[2].puente.join())).toBe(true);
    expect(con.cables.length).toBe(sin.cables.length - 1);
    expect(revisarNave("nave3", con, 9).falla).toBeNull();
  });
});

describe("tormenta", () => {
  it("la placa de referencia aguanta los tres incidentes", () => {
    const r = revisarNave("tormenta", NAVE_REF.tormenta, 9);
    expect(r.falla).toBeNull();
    expect(r.cuadros.some((c) => c.e.sinPila)).toBe(true);
    expect(r.cuadros.at(-1)!.e.motorCorto).toBe(true);
    expect(r.cuadros[0]!.t).toBe(0);
    expect(r.cuadros.find((c) => c.e.fundido)!.t).toBeCloseTo(ANTES_S);
  });
  it("sin diodo: el LED se apaga en el apagón", () => {
    expect(revisarNave("tormenta", unir(NAVE_LUCES, naveEmergencia({ diodo: false }), naveMotor()), 9).apagadas).toEqual([L]);
  });
});

describe("nave: lo que se quema en vivo (como en el laboratorio)", () => {
  const con = (extra: Montaje3["piezas"], cables: [string, string][], zonas: number, base: Montaje3 = NAVE_LUCES) =>
    conFijos({ piezas: [...base.piezas, ...extra], cables: [...base.cables, ...cables] }, zonas);
  it("las referencias no queman nada", () => { for (const p of NAVE) expect(quemanNave(NAVE_REF[p], 9), p).toEqual([]); });
  it("LED directo a la pila o con 100 Ω: se quema", () => {
    expect(quemanNave(con([{ id: L, f: 4, c: 2, g: false }], [["5,4", "-10"]], 2), 9).map((q) => q.id)).toEqual([L]);
    const q = quemanNave(conFijos(unir(NAVE_LUCES, naveEmergencia({ diodo: false, cap: false, r: 100 })), 2), 9);
    expect(q.map((x) => x.id)).toEqual([L]);
    expect(q[0]!.amps).toBeCloseTo(0.069, 2); // (9 − 2) V / 100,5 Ω
  });
  it("con el interruptor abierto no pasa corriente: no se quema", () => {
    const m = con([{ id: L, f: 1, c: 4, g: false }], [], 1); // en paralelo con los focos, tras el interruptor y sin resistencia
    expect(quemanNave(m, 9, ["S:int:1"])).toEqual([]);
    expect(quemanNave(m, 9).map((q) => q.id)).toEqual([L]);
  });
  it("fusible en paralelo con el motor (corto): se funde y el motor sigue", () => {
    const base = unir(NAVE_LUCES, naveEmergencia());
    expect(quemanNave(con([{ id: "M:motor:1", f: 9, c: 2, g: false }, { id: "U:0.5:1", f: 9, c: 3, g: false }], [["10,4", "-21"]], 3, base), 9).map((q) => q.id)).toEqual(["U:0.5:1"]);
  });
  it("resistencia de 100 Ω directa del + al −: se quema (0,8 W, aguanta 1/4)", () => {
    expect(quemanNave(con([{ id: "R:100:1", f: 4, c: 2, g: false }], [["5,4", "-10"]], 2), 9).map((q) => q.id)).toEqual(["R:100:1"]);
  });
});
