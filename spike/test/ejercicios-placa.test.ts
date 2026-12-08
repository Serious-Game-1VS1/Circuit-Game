/** Mecánica «placa» (la nave): 3 niveles sobre el mismo circuito, base para seguir si se saltó un nivel, interruptor e incidentes en el juez. */
import { describe, expect, it } from "vitest";
import { candidatos, evaluarEjercicio, visto, type EjPlaca } from "../src/engine/ejercicios";
import { baseNivel, PLANTILLA_NIVEL } from "../src/engine/ejercicios/placa";
import { generarPartida } from "../src/engine/sorteoEjercicios";
import { codificar, conFijos, ENTRADA, evaluarNave, NAVE_LUCES, naveEmergencia, naveMotor, revisarNave, unir, ZONAS_NAVE } from "../src/engine/placa3";

const pods = generarPartida(1, "placa"), ejs = pods.map((p) => p.zonas[0]!.ej as EjPlaca);
const cerrado = (m: Parameters<typeof codificar>[0]) => `${codificar(m)}!S:int:1`;

describe("placa: partida de la nave", () => {
  it("3 niveles (Luces, Apagón, Arranque con la tormenta de cierre) a 9 V; el nivel crece sobre el anterior", () => {
    expect(ejs.map((e) => [e.plantilla, e.incidentes])).toEqual([["nave1", ["foco"]], ["nave2", ["apagon"]], ["nave3", ["corto", "tormenta"]]]);
    expect(pods.map((p) => p.zonas[0]!.volts)).toEqual([9, 9, 9]);
    for (let n = 1; n < 3; n++) expect(ejs[n]!.opciones).toEqual(expect.arrayContaining(ejs[n - 1]!.opciones)); // las piezas del nivel anterior siguen en la gaveta
  });
  it("cada nivel trae `base`: el anterior resuelto con los cables fijos del nivel; vale como punto de partida si se saltó el anterior", () => {
    expect(ejs[0]!.base).toBe("|");
    for (const n of [1, 2]) {
      const e = ejs[n]!;
      expect(e.base).toBe(codificar(baseNivel(n)));
      expect(revisarNave(PLANTILLA_NIVEL[n - 1]!, baseNivel(n), 9).falla).toBeNull(); // la base es una nave válida del nivel anterior
      expect(evaluarEjercicio(e, `${e.base}!S:int:1`)).toBe("mal"); // y aún falta lo del nivel
      expect(visto(e)).toHaveProperty("base", e.base);
    }
  });
  it("el juez mira el interruptor: abierto (sin «!S:int:1») la cabina queda a oscuras", () => {
    for (const p of pods) {
      const { ej, solucion } = p.zonas[0]!, montaje = solucion.split("!")[0]!;
      expect(evaluarEjercicio(ej!, solucion)).toBe("correcto");
      expect(evaluarEjercicio(ej!, montaje)).toBe("mal");
      expect(evaluarEjercicio(ej!, `${montaje}!`)).toBe("mal");
    }
  });
  it("los cables fijos de la entrada los pone el motor: la jugada sin ellos se juzga igual", () => {
    const sin = unir(NAVE_LUCES, naveEmergencia()); // trae el cable de entrada; el puente lo ocupa el diodo
    const m = { ...sin, cables: sin.cables.filter((k) => k.join() !== ENTRADA[1].cable.join()) };
    expect(evaluarEjercicio(ejs[1]!, cerrado(m))).toBe("correcto");
    expect(conFijos(m, ZONAS_NAVE.nave2).cables).toHaveLength(sin.cables.length);
  });
  it("incidentes: sin diodo falla el apagón; en el nivel 3 hay que aguantar también la tormenta", () => {
    expect(evaluarEjercicio(ejs[1]!, cerrado(unir(NAVE_LUCES, naveEmergencia({ diodo: false }))))).toBe("mal");
    expect(evaluarEjercicio(ejs[1]!, cerrado(unir(NAVE_LUCES, naveEmergencia({ r: 100 }))))).toBe("se quema");
    expect(evaluarEjercicio(ejs[2]!, cerrado(unir(NAVE_LUCES, naveEmergencia(), naveMotor(false))))).toBe("mal"); // sin fusible
    // pasa el corto del motor pero no la tormenta (sin diodo, el apagón lo apaga)
    const sinDiodo = conFijos(unir(NAVE_LUCES, naveEmergencia({ diodo: false }), naveMotor()), 3);
    expect(evaluarNave("nave3", sinDiodo, 9)).toBe("correcto");
    expect(evaluarEjercicio(ejs[2]!, cerrado(sinDiodo))).toBe("mal");
  });
  it("el bot (solo con lo visible) resuelve cada nivel y tiene una jugada que falla", () => {
    for (const e of ejs) {
      const js = candidatos(visto(e)), v = js.map((p) => evaluarEjercicio(visto(e) as EjPlaca, p));
      expect(v).toContain("correcto");
      expect(v.some((x) => x !== "correcto")).toBe(true);
    }
  });
  it("jugadas mal formadas: filas fuera de la placa de la nave, interruptores ajenos", () => {
    for (const p of ["M:motor:1@10,2|!S:int:1", "|11,0>-0", "|0,0>+22", "F:foco:1@0,0|!F:foco:1", "F:foco:1@0,0|!S:int:1,S:int:1"]) expect(evaluarEjercicio(ejs[2]!, p), p).toBeNull();
  });
});
