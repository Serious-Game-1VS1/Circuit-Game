import { describe, expect, it } from "vitest";
import { evaluarEjercicio, type EjArmar } from "../../spike/src/engine/ejercicios";
import { aPartes, diagnostico, faltan, jugada, lee, tableroVacio, type Casilla, type Tablero } from "../src/retos/protoboard";

const ej = (nivel: number): EjArmar => ({ tipo: "armar", nivel, ramas: nivel === 2 ? 2 : 1, ...(nivel === 1 ? { ledAlReves: true } : {}) });
const R = (ohm: number): Casilla => ({ p: "r", ohm, bandas: [] }), LED = (inv = false): Casilla => ({ p: "l", inv }), SW = (cerrado: boolean): Casilla => ({ p: "s", cerrado });
const tab = (nivel: number, ...ramas: Casilla[][]): Tablero => { const t = tableroVacio(nivel); ramas.forEach((r, b) => r.forEach((c, k) => { t[b]![k] = c; })); return t; };
const veredicto = (nivel: number, t: Tablero, usb = true) => evaluarEjercicio(ej(nivel), `${jugada(t, usb)}#1`);

describe("protoboard del pod 4: jugada y partes", () => {
  it("el tablero vacío tiene la forma del nivel y faltan todas las piezas", () => {
    expect(tableroVacio(0).flat()).toHaveLength(2);
    expect(tableroVacio(1).flat()).toHaveLength(3);
    expect(tableroVacio(2).map((r) => r.length)).toEqual([2, 2]);
    expect(faltan(tableroVacio(1))).toBe(3);
  });
  it("la jugada lleva ':u' solo con el USB conectado y usa la gramática del contrato", () => {
    const t = tab(0, [R(220), LED()]);
    expect(jugada(t, true)).toBe("m:r,+,1,220;l,1,-:u");
    expect(jugada(t, false)).toBe("m:r,+,1,220;l,1,-");
  });
  it("el LED al revés cambia sus patas y una R de 0 Ω viaja como cable", () => {
    expect(jugada(tab(0, [R(0), LED(true)]), true)).toBe("m:w,+,1;l,-,1:u");
  });
  it("las ramas usan columnas distintas", () => {
    const n = aPartes(tab(2, [R(220), LED()], [R(270), LED()])).map((p) => p.a.n);
    expect(n).toEqual(["+", 1, "+", 5]);
  });
});

describe("pod 4: la jugada enviada la juzga el árbitro", () => {
  it("nivel 0: R pintada + LED + USB es correcto; sin USB o sin R, no", () => {
    expect(veredicto(0, tab(0, [R(220), LED()]))).toBe("correcto");
    expect(veredicto(0, tab(0, [R(220), LED()]), false)).toBe("mal");
    expect(veredicto(0, tab(0, [{}, LED()]))).toBe("mal");
  });
  it("nivel 0: R muy chica quema el LED y una R enorme casi no lo enciende", () => {
    expect(veredicto(0, tab(0, [R(10), LED()]))).toBe("se quema");
    expect(veredicto(0, tab(0, [R(0), LED()]))).toBe("se quema");
    expect(veredicto(0, tab(0, [R(47000), LED()]))).toBe("mal");
  });
  it("nivel 1: el LED que llega al revés no enciende hasta girarlo, y el interruptor debe mandar", () => {
    expect(veredicto(1, tab(1, [SW(true), R(220), LED(true)]))).toBe("mal");
    expect(veredicto(1, tab(1, [SW(true), R(220), LED(false)]))).toBe("correcto");
    expect(veredicto(1, tab(1, [SW(false), R(220), LED()]))).toBe("mal");
    expect(veredicto(1, tab(1, [{ p: "w" }, R(220), LED()]))).toBe("mal"); // interruptor saltado con un cable
  });
  it("nivel 2: dos ramas, cada LED con su R", () => {
    expect(veredicto(2, tab(2, [R(220), LED()], [R(270), LED()]))).toBe("correcto");
    expect(veredicto(2, tab(2, [R(220), LED()], [{ p: "w" }, LED()]))).toBe("se quema");
    expect(veredicto(2, tab(2, [R(220), LED()], [{}, {}]))).toBe("mal");
  });
  it("cables en todas las casillas hacen un cortocircuito", () => {
    expect(veredicto(0, tab(0, [{ p: "w" }, { p: "w" }]))).toBe("corto");
  });
});

describe("pod 4: lectura local (sim del cliente)", () => {
  it("con USB hay corriente por el LED; sin USB, ninguna", () => {
    const t = tab(0, [R(220), LED()]);
    expect(lee(t, true).luces[0]!.mA).toBeCloseTo(13.6, 1);
    expect(lee(t, false).luces[0]!.mA).toBe(0);
  });
  it("detecta quema y corto", () => {
    expect(lee(tab(0, [R(10), LED()]), true).luces[0]!.lectura.estado).toBe("quema");
    expect(lee(tab(0, [{ p: "w" }, { p: "w" }]), true).corto).toBe(true);
  });
  it("un LED quemado se ve y se lee como quemado", () => {
    const t = tab(0, [R(220), { p: "l", quemada: true }]);
    expect(lee(t, true).luces[0]!.lectura.estado).toBe("quemada");
    expect(diagnostico(t, true, 0)).toMatch(/quemado/);
  });
  it("el diagnóstico no da el valor de la resistencia", () => {
    for (const t of [tab(0, [R(47000), LED()]), tab(0, [R(10), LED()]), tab(0, [{}, LED()])]) expect(diagnostico(t, true, 0)).not.toMatch(/\b(200|220|150|ohm)/i);
    expect(diagnostico(tab(0, [R(220), LED()]), false, 0)).toMatch(/USB/);
  });
});
