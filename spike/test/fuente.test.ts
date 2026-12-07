import { describe, expect, it } from "vitest";
import { Arbiter } from "../src/arbiter/arbiter";
import { LED_VF_COLOR, solve, type ColorLed } from "../src/engine/circuit";
import { VOLTS_FUENTE, generar, generarOleada, podsRival, validarPartida, validarZona, type Pod } from "../src/engine/generador";
import { medir } from "../src/engine/medir";
import { PIEZAS, evaluar } from "../src/engine/pods";
import { PROTOCOL_VERSION } from "../src/protocol";

const verdes = (led: ColorLed) => PIEZAS.perilla.filter((p) => evaluar({ circuito: "perilla", volts: VOLTS_FUENTE, led }, p) === "correcto").map(Number);
const fuentes = (pods: Pod[]) => pods.flatMap((p) => p.zonas.filter((z) => z.led).map((z) => ({ pod: p.numero, z })));
const sinLed = (pods: Pod[]) => pods.map((p) => ({ ...p, zonas: p.zonas.map((z) => (z.circuito === "perilla" ? z.zona : z)) }));

describe("voltaje de cada color de LED", () => {
  it.each(Object.entries(LED_VF_COLOR))("%s cae %s V", (color, vf) => {
    const r = solve([{ kind: "battery", a: 1, b: 0, volts: 9 }, { kind: "resistor", a: 1, b: 2, ohms: 470 }, { kind: "led", a: 2, b: 0, color: color as ColorLed }]);
    expect(r.short).toBe(false);
    if (!r.short) expect(r.parts[2]!.amps * 1000).toBeCloseTo(((9 - vf) / 470.5) * 1000, 2);
  });
});

describe("perilla de voltaje (fuente variable)", () => {
  it("el azul pide más voltios que el rojo, y con la fuente al máximo cualquiera se quema", () => {
    expect(Math.min(...verdes("azul"))).toBeGreaterThan(Math.max(...verdes("rojo")));
    for (const led of ["rojo", "azul", "verde"] as const) {
      expect(verdes(led).length).toBeGreaterThanOrEqual(2);
      expect(evaluar({ circuito: "perilla", volts: VOLTS_FUENTE, led }, "20")).toBe("se quema");
      expect(evaluar({ circuito: "perilla", volts: VOLTS_FUENTE, led }, "0")).toBe("poco");
    }
  });

  it("el multímetro lee los voltios que da la fuente", () => {
    const l = medir({ circuito: "perilla", volts: VOLTS_FUENTE, led: "rojo" }, "10", "tension", "carga1");
    expect(l && "voltios" in l && l.voltios).toBeCloseTo(2, 1);
  });

  it("sorteo: apagado no cambia nada; encendido solo cambia zonas perilla, todas válidas; el rival, mismo pod y otro color", () => {
    let conFuentes = 0, parejas = 0;
    for (let s = 1; s <= 300; s++) {
      const base = generar(s, 2, false, false, undefined, false), con = generar(s, 2, false, false, undefined, true);
      expect(fuentes(base)).toEqual([]);
      expect(sinLed(con)).toEqual(sinLed(base));
      expect(validarPartida(con, 2, false, false)).toBeNull();
      const rival = podsRival(con, s, 2, true);
      for (const { z } of [...fuentes(con), ...fuentes(rival)]) expect(validarZona(z)).toBeNull();
      conFuentes += fuentes(con).length;
      for (const a of fuentes(con)) for (const b of fuentes(rival)) if (a.pod === b.pod) { parejas++; expect(b.z.led).not.toBe(a.z.led); }
    }
    expect(conFuentes).toBeGreaterThan(20);
    expect(parejas).toBeGreaterThan(10);
    expect([...Array(40).keys()].some((s) => fuentes([generarOleada(s, 2, 1, false, true)]).length)).toBe(true);
  });

  it("el árbitro manda el color en la zona solo con la opción encendida", () => {
    const semilla = [...Array(200).keys()].find((s) => fuentes(generar(s, 2, false, false, undefined, true)).some((f) => f.pod === 1))!;
    for (const fuente of [true, false]) {
      let zona: { led?: string; volts: number } | undefined;
      const a = new Arbiter((_p, m) => { if (m.t === "start") zona = m.pod?.zonas[0]; }, { semilla, nivel: 2, practica: true, diagnostico: false, fuente });
      a.handle("yo", { t: "hello", alias: "A", version: PROTOCOL_VERSION });
      expect(Boolean(zona?.led)).toBe(fuente);
    }
  });
});
