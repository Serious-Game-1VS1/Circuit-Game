import { describe, expect, it } from "vitest";
import { evaluarVoltajeTecnico, sortearVoltajeTecnico, type EjVoltajeTecnico } from "../../spike/src/engine/ejercicios";
import { mulberry32 } from "../../spike/src/engine/generador";
import { diagnostico, girar, jugadaTecnico, medicion, medido, nuevoEstado, verifica, type Estado } from "../src/retos/voltajeTecnico";

const ej = (nivel: number, s = 3): EjVoltajeTecnico => sortearVoltajeTecnico(mulberry32(s), nivel);
/** Mide voltaje en la carga (F1–F2, en paralelo) y corriente con el multímetro en lugar del puente (P1–P2). */
function midoTodo(e: EjVoltajeTecnico, E: Estado) {
  Object.assign(E, { modo: "V", sonda: { r: "F1", k: "F2" }, puente: true });
  const v = verifica(e, E, medicion(e, E));
  Object.assign(E, { modo: "A", sonda: { r: "P1", k: "P2" }, puente: false });
  const i = verifica(e, E, medicion(e, E));
  E.puente = true;
  return [v, i];
}

describe("voltaje Técnico en el cliente: hay que medir y la jugada la juzga el motor", () => {
  it("nivel 1: V = P/I en la fuente, medidos voltaje y corriente → correcto", () => {
    for (let s = 1; s <= 30; s++) {
      const e = ej(0, s), E = nuevoEstado(e);
      girar(E, e.n1.foco[0] / 12);
      expect(midoTodo(e, E), `${s}`).toEqual(["V", "A"]);
      expect(medido(e, E)).toBe(true);
      expect(evaluarVoltajeTecnico(e, jugadaTecnico(e, E)!)).toBe("correcto");
    }
  });
  it("nivel 2: con la gastada no se marca; cambiándola por una nueva sí, y el árbitro lo aprueba", () => {
    const e = ej(1), E = nuevoEstado(e);
    expect(midoTodo(e, E)[0]).toBeNull();
    expect(evaluarVoltajeTecnico(e, jugadaTecnico(e, E)!)).toBe("poco");
    E.slots[e.n2.gk] = null; E.toco = true;
    expect(diagnostico(e, E, medicion(e, E))).toBe("hueco");
    expect(jugadaTecnico(e, E)).toBeNull();
    E.slots[e.n2.gk] = { t: "pila", s: 1, nueva: true };
    expect(midoTodo(e, E)).toEqual(["V", "A"]);
    expect(evaluarVoltajeTecnico(e, jugadaTecnico(e, E)!)).toBe("correcto");
    E.slots[e.n2.gk] = { t: "pila", s: -1, nueva: true };
    expect(diagnostico(e, E, medicion(e, E))).toBe("reves");
    expect(evaluarVoltajeTecnico(e, jugadaTecnico(e, E)!)).toBe("mal");
  });
  it("nivel 3: cada par de la gaveta da lo mismo en el cliente y en el árbitro", () => {
    const e = ej(2), E = nuevoEstado(e);
    for (let a = 0; a < 5; a++) for (let b = 0; b < 5; b++) if (a !== b) {
      Object.assign(E, { rr: [a, b], fV: null, fI: null });
      const ok = midoTodo(e, E).every(Boolean);
      expect(ok, `${a},${b}`).toBe(evaluarVoltajeTecnico(e, jugadaTecnico(e, E)!) === "correcto");
    }
    E.rr = [0, null]; E.toco = true;
    expect(diagnostico(e, E, medicion(e, E))).toBe("faltaR");
  });
});
