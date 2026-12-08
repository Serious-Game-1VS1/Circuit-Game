/** Pod 1 «reparar»: la jugada que manda PROBAR y la física en vivo (LED, capacitor). */
import { describe, expect, it } from "vitest";
import { evaluarReparar, leerReparar } from "../../spike/src/engine/ejercicios";
import { nuevoCapacitor, T_HINCHA } from "../../spike/src/engine/fisica";
import { avanza, causaMal, type Estado, invertidoAlInsertar, jugada, nuevoEstado, T_QUEMA, textoVeredicto } from "../src/retos/reparar";

const listo = (ohm: number | null = 150): Estado => ({ ...nuevoEstado(), usb: true, sw: "cerrado", ohm });

describe("jugada", () => {
  it("sin nada puesto: ohm 0 y sin flags", () => expect(jugada(nuevoEstado())).toBe("p:0:"));
  it("flags en orden u s i k y capacitor al final", () => {
    const e = { ...listo(220), ledInv: true, cap: nuevoCapacitor(470, true) };
    expect(jugada(e)).toBe("p:220:usik:c470");
  });
  it("el árbitro la lee igual", () => {
    const e = { ...listo(180), cap: nuevoCapacitor(1000, false) };
    expect(leerReparar(jugada(e))).toMatchObject({ ohm: 180, u: true, s: true, i: false, k: false, uf: 1000 });
  });
  it("una R pintada enorme se recorta para que la jugada siga válida", () => {
    expect(leerReparar(jugada(listo(47_000_000_000)))).not.toBeNull();
  });
  it("buena es «correcto» y cada error es «mal»", () => {
    expect(evaluarReparar({ tipo: "reparar", nivel: 1, v: 5 }, jugada(listo(180)))).toBe("correcto");
    expect(evaluarReparar({ tipo: "reparar", nivel: 1, v: 5 }, jugada({ ...listo(180), usb: false }))).toBe("mal");
    expect(evaluarReparar({ tipo: "reparar", nivel: 1, v: 5 }, jugada({ ...listo(180), sw: "abierto" }))).toBe("mal");
    expect(evaluarReparar({ tipo: "reparar", nivel: 2, v: 5, cap: true }, jugada({ ...listo(180), cap: nuevoCapacitor(470, true) }))).toBe("mal");
  });
});

describe("capacitor al insertar", () => {
  it("el primero siempre va al revés, aunque el azar diga que no", () => expect(invertidoAlInsertar(0, () => 0.99)).toBe(true));
  it("los demás siguen el azar", () => { expect(invertidoAlInsertar(1, () => 0.2)).toBe(true); expect(invertidoAlInsertar(2, () => 0.8)).toBe(false); });
});

describe("avanza", () => {
  it("R de 150 Ω: unos 20 mA y no se quema", () => {
    const e = listo(150), r = avanza(e, 1);
    expect(r.mA).toBeCloseTo(20, 5); expect(r.evento).toBeUndefined(); expect(e.ledQuemado).toBe(false);
  });
  it("R chica: pasados T_QUEMA s el LED se quema y se corta el USB", () => {
    const e = listo(47);
    expect(avanza(e, T_QUEMA * 0.9).evento).toBeUndefined();
    expect(avanza(e, T_QUEMA * 0.5).evento).toBe("led");
    expect(e).toMatchObject({ ledQuemado: true, usb: false });
  });
  it("sin R, con el interruptor abierto, sin USB o con el LED al revés no pasa corriente", () => {
    expect(avanza({ ...listo(), ohm: null }, 1).mA).toBe(0);
    expect(avanza({ ...listo(), sw: "abierto" }, 1).mA).toBe(0);
    expect(avanza({ ...listo(), usb: false }, 1).mA).toBe(0);
    expect(avanza({ ...listo(), ledInv: true }, 1).mA).toBe(0);
  });
  it("capacitor al revés energizado se hincha tras T_HINCHA s", () => {
    const e = { ...listo(), cap: nuevoCapacitor(470, true) };
    expect(avanza(e, T_HINCHA * 0.9).evento).toBeUndefined();
    expect(avanza(e, T_HINCHA * 0.3).evento).toBe("cap");
    expect(e.cap!.hinchado).toBe(true);
  });
  it("al abrir el interruptor el capacitor sostiene la luz y se descarga", () => {
    const e = { ...listo(220), cap: nuevoCapacitor(1000, false) };
    for (let k = 0; k < 20; k++) avanza(e, 0.1);
    expect(e.cap!.vc).toBeGreaterThan(4.9);
    e.sw = "abierto";
    const a = avanza(e, 0.1).mA, v1 = e.cap!.vc;
    expect(a).toBeGreaterThan(1);
    for (let k = 0; k < 30; k++) avanza(e, 0.1);
    expect(avanza(e, 0.1).mA).toBeLessThan(a);
    expect(e.cap!.vc).toBeLessThan(v1);
  });
});

describe("textos", () => {
  it("«mal» dice qué falta sin dar el valor de R", () => {
    expect(causaMal("p:180:")).toMatch(/USB/);
    expect(causaMal("p:180:u")).toMatch(/interruptor/);
    expect(causaMal("p:0:us")).toMatch(/resistencia/);
    expect(causaMal("p:180:usi")).toMatch(/LED/);
    expect(causaMal("p:180:usk:c470")).toMatch(/capacitor/);
  });
  it("el veredicto de corriente no nombra ohmios", () => {
    for (const v of ["poco", "demasiado", "se quema", "correcto"] as const) expect(textoVeredicto(v, "p:100:us")).not.toMatch(/\d+ ?Ω/);
  });
  it("valor dado: otra R segura es «mal» y lo dice sin dar el valor", () => {
    const e = { tipo: "reparar" as const, nivel: 0, v: 5, dado: 270 };
    expect(evaluarReparar(e, "p:220:us")).toBe("mal");
    expect(evaluarReparar(e, "p:270:us")).toBe("correcto");
    expect(textoVeredicto("mal", "p:220:us")).toBe("Esa no es la resistencia que pide la placa.");
  });
});
