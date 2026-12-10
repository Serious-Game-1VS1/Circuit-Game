/** Placa Técnico en la pantalla: el CHECK (revisarExperto sin la regla del fusible menor) juzga lo mismo que el árbitro, y la 3.ª pista da la cuenta sin regalar la pieza. */
import { describe, expect, it } from "vitest";
import { cuentaPlacaTecnico, evaluarEjercicio, type EjPlaca } from "../../spike/src/engine/ejercicios";
import { revisarExperto } from "../../spike/src/engine/experto";
import { codificar, conFijos, decodificar, FILAS_NAVE, nominal, tipoDe, valorDe, ZONAS_NAVE, type PlantillaNave } from "../../spike/src/engine/placa3";
import { generarPartida } from "../../spike/src/engine/sorteoEjercicios";

const pods = generarPartida(11, "placa", "tecnico").map((p) => ({ ej: p.zonas[0]!.ej as EjPlaca, sol: p.zonas[0]!.solucion.split("!")[0]! }));
/** Lo que hace la pantalla: arma con los cables fijos de su zona, revisa el nivel (y la tormenta) y manda `<codificar(m)>!<interruptores>`. */
function pantalla(e: EjPlaca, montaje: string) {
  const p = e.plantilla as PlantillaNave, m = conFijos(decodificar(montaje, e.opciones, FILAS_NAVE)!, ZONAS_NAVE[p]);
  const ok = !revisarExperto(p, m, e.volts, []).falla && (!e.incidentes.includes("tormenta") || !revisarExperto("tormenta", m, e.volts, []).falla);
  return { ok, jugada: `${codificar(m)}!${m.piezas.filter((x) => tipoDe(x.id) === "S").map((x) => x.id).join(",")}` };
}

describe("CHECK de la pantalla = juicio del árbitro", () => {
  it("con la solución y con cada R y fusible de la gaveta", () => {
    for (const { ej, sol } of pods) {
      const r = /R:\d+:1/.exec(sol)?.[0], u = /U:[\d.]+:1/.exec(sol)?.[0];
      const montajes = [sol, ...(r ? ej.opciones.filter((o) => tipoDe(o) === "R").map((o) => sol.replace(r, o)) : []), ...(u ? ej.opciones.filter((o) => tipoDe(o) === "U").map((o) => sol.replace(u, o)) : [])];
      for (const mt of montajes) { const x = pantalla(ej, mt); expect(evaluarEjercicio(ej, x.jugada) === "correcto", `${ej.nivel} ${mt}`).toBe(x.ok); }
      expect(pantalla(ej, sol).ok).toBe(true);
    }
  });
});

describe("3.ª pista: la cuenta con las cifras de la partida", () => {
  it("usa la pila, el LED y el motor de la partida; no nombra la R ni el fusible que van, y la potencia solo sale con la R", () => {
    const [n0, n1, n2] = pods, v = n1!.ej.volts;
    const t = pods.map(({ ej }) => cuentaPlacaTecnico(ej.plantilla as PlantillaNave, ej.volts, ej.opciones));
    expect(t[0]).toContain(`pila da ${v} V`);
    expect(t[1]).toContain(`${String((v - 2.7).toFixed(1)).replace(".", ",")} V ÷ 0,015 A`);
    expect(t[2]).toContain(`${nominal(n2!.ej.opciones.find((o) => tipoDe(o) === "M")!)!.a.toFixed(2).replace(".", ",")} A`);
    expect(t[1]).not.toContain(`${valorDe(/R:\d+:1/.exec(n1!.sol)![0])} Ω`);
    expect(t[2]).not.toContain(`${valorDe(/U:[\d.]+:1/.exec(n2!.sol)![0]).replace(".", ",")} A`);
    expect(t.map((x) => /P = /.test(x))).toEqual([false, true, false]);
    expect(cuentaPlacaTecnico("tormenta", v, n0!.ej.opciones)).toMatch(/^La cuenta: el motor/);
  });
});
