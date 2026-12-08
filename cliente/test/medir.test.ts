/** Pod 2 «Mide y marca»: nombres de puntos, jugada y lecturas de la vista. */
import { describe, expect, it } from "vitest";
import { medirCadena, type EjMedir } from "../../spike/src/engine/ejercicios/medir";
import { firmada, jugadaDe, jugadaValida, lectura, letra, pilaFuera, poner, puntoMedida } from "../src/retos/medir";

const e: EjMedir = { tipo: "medir", nivel: 1, v: 9, cadena: ["pila", "sw", "r220", "led", "cable"], falla: "interruptor" };

describe("medir (vista)", () => {
  it("continuidad se mide con la pila desconectada; voltios con la pila puesta", () => {
    expect(pilaFuera("continuidad")).toBe(true);
    expect(pilaFuera("tension")).toBe(false);
  });
  it("los puntos y la jugada tienen la forma que entiende el árbitro", () => {
    expect(puntoMedida(0, 1)).toBe("0~1");
    expect(letra(2)).toBe("C");
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) if (a !== b) expect(medirCadena(e, puntoMedida(a, b), "tension")).not.toBeNull();
    expect(jugadaDe("sw")).toBe("x:sw");
    expect(jugadaValida("sw") && jugadaValida("cable")).toBe(true);
  });
  it("poner: roja, negra y, con las dos puestas, empieza de nuevo", () => {
    const a = poner({ roja: null, negra: null }, 1);
    expect(a).toEqual({ roja: 1, negra: null, medir: false });
    expect(poner(a, 1).medir).toBe(false);
    const b = poner(a, 3);
    expect(b).toEqual({ roja: 1, negra: 3, medir: true });
    expect(poner(b, 2)).toEqual({ roja: 2, negra: null, medir: false });
    expect(poner({ roja: 1, negra: 3 }, 0, "negra")).toEqual({ roja: 1, negra: 0, medir: true });
  });
  it("lecturas con signo y textos que enseñan", () => {
    expect(firmada(-9)).toBe("−9,0 V");
    expect(firmada(0)).toBe("0,0 V");
    expect(lectura("tension", 0, 1, 9, 9, false).texto).toMatch(/Voltaje completo/);
    expect(lectura("tension", 1, 2, 9, 0, false).texto).toMatch(/^0 V/);
    expect(lectura("tension", 1, 0, 9, -9, false).texto).toMatch(/cambia las puntas/);
    expect(lectura("continuidad", 0, 1, 9, 0, false).cifra).toBe("OL");
    expect(lectura("continuidad", 0, 1, 9, 0, true).cifra).toBe("PASA");
  });
});
