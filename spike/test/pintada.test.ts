import { describe, expect, it } from "vitest";
import { Arbiter } from "../src/arbiter/arbiter";
import { generar, mulberry32, type Pod } from "../src/engine/generador";
import { evaluar, piezaValida } from "../src/engine/pods";
import { candidatosPlaca3, codificar, decodificar, evaluarMontaje, evaluarPlaca3, objetivoDe, rama, sortearProblema, validarProblema, PLANTILLAS_N3 } from "../src/engine/placa3";
import { coloresPintados, e12Cercano, esE12, esPintada, idPintada, ohmiosPintados, PINTABLE, valorPintable } from "../src/engine/pintada";
import type { ServerMsg } from "../src/protocol";
import { PROTOCOL_VERSION } from "../src/protocol";

const ops = ["L:rojo:1", "R:470:1", PINTABLE];
const jugada = (ohms: number) => codificar(rama([idPintada(ohms), "L:rojo:1"], 0));

describe("pintada: colores y ohmios", () => {
  it("lee los multiplicadores válidos (×1, ×10, ×100, ×1 k)", () => {
    expect(ohmiosPintados(["amarillo", "violeta", "marrón"])).toBe(470);
    expect(ohmiosPintados(["marrón", "negro", "negro"])).toBe(10);
    expect(ohmiosPintados(["rojo", "rojo", "rojo"])).toBe(2200);
    expect(ohmiosPintados(["blanco", "blanco", "naranja"])).toBe(99000);
  });
  it("rechaza lo que no se puede pintar: 1.ª banda negra, multiplicador fuera de la serie o colores que no son cifras", () => {
    expect(ohmiosPintados(["negro", "rojo", "negro"])).toBeNull();
    expect(ohmiosPintados(["rojo", "rojo", "amarillo"])).toBeNull();
    expect(ohmiosPintados(["rojo", "oro", "negro"])).toBeNull();
    expect(ohmiosPintados(["rojo", "rojo"])).toBeNull();
  });
  it("ida y vuelta: los 360 valores pintables dan sus colores y vuelven al mismo valor", () => {
    let n = 0;
    for (let m = 0; m < 4; m++) for (let dos = 10; dos <= 99; dos++) { const o = dos * 10 ** m; n++; expect(ohmiosPintados(coloresPintados(o)!), String(o)).toBe(o); }
    expect(n).toBe(360);
    for (const malo of [0, 5, 9, 101, 1001, 500.5, 100000, NaN, -470]) expect(valorPintable(malo), String(malo)).toBe(false);
  });
  it("valor no comercial: el vecino E12 se busca en escala logarítmica; los E12 son comerciales", () => {
    expect(esE12(470)).toBe(true);
    expect(esE12(500)).toBe(false);
    expect(e12Cercano(500)).toBe(470);
    expect(e12Cercano(130)).toBe(120);
    expect(e12Cercano(1200)).toBe(1200);
    expect(e12Cercano(99000)).toBe(100000);
    expect(e12Cercano(10)).toBe(10);
  });
  it("esPintada exige la forma canónica y un valor pintable", () => {
    for (const bien of ["R:470:9", "R:10:9", "R:99000:9"]) expect(esPintada(bien), bien).toBe(true);
    for (const mal of ["R:470:1", "R:?:9", "R:0470:9", "R:500.5:9", "R:5:9", "R:1234:9", "R:abc:9", "R:470:9x"]) expect(esPintada(mal), mal).toBe(false);
  });
});

describe("pintada: el montaje con el valor pintado se valida con el motor de siempre", () => {
  it("decodificar acepta UNA pintada si la gaveta trae el comodín; sin él, o con dos, no", () => {
    expect(decodificar(jugada(470), ops)).not.toBeNull();
    expect(decodificar(jugada(470), ["L:rojo:1", "R:470:1"])).toBeNull();
    expect(decodificar("R:470:9@0,0;R:220:9@1,1|", ops)).toBeNull();
    expect(decodificar(`${PINTABLE}@0,0|`, ops)).toBeNull(); // el comodín no viaja
    expect(decodificar(jugada(500), ops)).not.toBeNull(); // no comercial pero pintable: vale
    for (const malo of [5, 101, 1234, 100000]) expect(decodificar(`R:${malo}:9@0,0;L:rojo:1@1,1|`, ops), String(malo)).toBeNull();
    expect(piezaValida({ circuito: "placa3", opciones: ops }, jugada(470))).toBe(true);
    expect(piezaValida({ circuito: "placa3", opciones: ["L:rojo:1", "R:470:1"] }, jugada(470))).toBe(false);
  });
  it("LED a 9 V: 470 Ω queda correcto, 100 Ω quema, 4,7 kΩ queda tenue (poco) y 270 Ω lo fuerza", () => {
    const o = objetivoDe("led", ops);
    const v = (ohms: number) => evaluarMontaje(decodificar(jugada(ohms), ops)!, 9, o);
    expect(v(470)).toBe("correcto");
    expect(v(500)).toBe("correcto"); // no comercial, pero la corriente es buena (14 mA)
    expect(v(100)).toBe("se quema");
    expect(v(4700)).toBe("poco");
    expect(v(270)).toBe("demasiado");
    expect(evaluarPlaca3({ volts: 9, plantilla: "led", opciones: ops }, jugada(470))).toBe("correcto");
    expect(evaluar({ circuito: "placa3", volts: 9, plantilla: "led", opciones: ops } as never, jugada(100))).toBe("se quema");
  });
  it("el comodín no rompe el sorteo ni al bot: el problema sigue válido y no se prueba ninguna jugada con él", () => {
    for (const p of PLANTILLAS_N3) for (let s = 1; s <= 40; s++) {
      const q = sortearProblema(mulberry32(s), p), con = [...q.opciones, PINTABLE];
      expect(validarProblema({ ...q, opciones: con }), `${p} ${s}`).toBeNull();
      expect(candidatosPlaca3(p, con).map(codificar)).toEqual(candidatosPlaca3(p, q.opciones).map(codificar));
    }
  });
});

describe("pintada en el árbitro", () => {
  const prob = sortearProblema(mulberry32(7), "led");
  const pods: Pod[] = [{ numero: 1, zonas: [{ zona: 1, nombre: "cabina", circuito: "placa3", ...prob }] }];
  const nueva = (pintable: boolean) => {
    const out: ServerMsg[] = [];
    const arb = new Arbiter((_to, m) => out.push(m), { now: () => 0, semilla: 1, practica: true, pods, nivel: 3, pintable });
    arb.handle("p", { t: "hello", alias: "ana", version: PROTOCOL_VERSION });
    return { arb, out };
  };
  const led = prob.opciones.find((o) => o.startsWith("L:"))!, con = [...prob.opciones, PINTABLE];
  const mia = (ohms: number) => codificar(rama([idPintada(ohms), led], 0));
  const con9 = (ohms: number) => evaluarMontaje(decodificar(mia(ohms), con)!, prob.volts, objetivoDe("led", prob.opciones));
  it("apagado (por defecto) la gaveta no cambia y la pieza pintada se rechaza", () => {
    const { arb, out } = nueva(false), start = out.find((m) => m.t === "start") as Extract<ServerMsg, { t: "start" }>;
    expect(start.pod.zonas[0]!.opciones).toEqual(prob.opciones);
    arb.handle("p", { t: "test", seq: 1, t0: 0, zone: 1, pieza: mia(470) });
    expect(out.at(-1)).toMatchObject({ t: "reject", reason: "pieza no válida" });
  });
  it("encendido la gaveta suma la sin pintar y cada valor pintado se juzga por la corriente real", () => {
    const { arb, out } = nueva(true), start = out.find((m) => m.t === "start") as Extract<ServerMsg, { t: "start" }>;
    expect(start.pod.zonas[0]!.opciones).toEqual(con);
    expect(JSON.stringify(start)).not.toContain(prob.solucion);
    arb.handle("p", { t: "test", seq: 1, t0: 0, zone: 1, pieza: mia(10) }); // 10 Ω: el LED se quema
    expect(out.at(-1)).toMatchObject({ t: "result", veredicto: "se quema" });
    arb.handle("p", { t: "test", seq: 2, t0: 0, zone: 1, pieza: "R:5:9@0,0;L:rojo:1@1,1|" });
    expect(out.at(-1)).toMatchObject({ t: "reject", reason: "pieza no válida" });
  });
  it("un valor pintado que deja el LED bien repara la zona", () => {
    const { arb, out } = nueva(true), bien = [100, 120, 150, 180, 220, 270, 330, 390, 470, 560, 680, 820, 1000, 1500, 2200, 4700].find((o) => con9(o) === "correcto")!;
    arb.handle("p", { t: "test", seq: 1, t0: 0, zone: 1, pieza: mia(bien) });
    expect(out.at(-1)).toMatchObject({ t: "result", veredicto: "correcto" });
  });
  it("no toca los pods generados (las huellas de los sorteos siguen)", () => {
    expect(JSON.stringify(generar(32, 3))).not.toContain("R:?:9");
  });
});
