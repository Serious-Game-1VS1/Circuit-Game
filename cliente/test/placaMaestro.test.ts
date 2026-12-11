/** Placa Maestro en la pantalla: el CHECK (revisarExperto con la tormenta y, en N3, la ficha) juzga lo mismo que el árbitro, salvo «no tocar lo bueno», que solo sabe el árbitro. */
import { describe, expect, it } from "vitest";
import { cambios, evaluarEjercicio, fallaFicha, pistaMaestro, porQueMaestro, textoFicha, visto, type EjPlaca, type EjPlacaVisto } from "../../spike/src/engine/ejercicios";
import { revisarExperto } from "../../spike/src/engine/experto";
import { codificar, decodificar, FILAS_NAVE, tipoDe, type Montaje3 } from "../../spike/src/engine/placa3";
import { generarPartida } from "../../spike/src/engine/sorteoEjercicios";

const pods = generarPartida(11, "placa", "maestro").map((p) => ({ ej: p.zonas[0]!.ej as EjPlaca, sol: p.zonas[0]!.solucion.split("!")[0]! }));
const mont = (e: EjPlacaVisto, s: string) => decodificar(s, e.opciones, FILAS_NAVE)!;
/** Lo que hace la pantalla con lo que ve (sin el secreto): la tormenta, la ficha y, si pasa, manda `<codificar(m)>!<interruptores>`. */
function pantalla(e: EjPlacaVisto, m: Montaje3) {
  const ok = !revisarExperto("tormenta", m, e.volts, e.opciones).falla && !(e.ficha && fallaFicha(m, e.volts, e.ficha));
  return { ok, jugada: `${codificar(m)}!${m.piezas.filter((x) => tipoDe(x.id) === "S").map((x) => x.id).join(",")}` };
}

describe("placa Maestro: pantalla y árbitro", () => {
  it("lo secreto no viaja; la nave como llega falla en los dos; la solución aprueba en los dos", () => {
    for (const { ej, sol } of pods) {
      const vis = visto(ej) as EjPlacaVisto;
      expect(JSON.stringify(vis)).not.toMatch(/secreto|buenas|solucion/);
      const base = pantalla(vis, mont(vis, ej.base)), bien = pantalla(vis, mont(vis, sol));
      expect([base.ok, evaluarEjercicio(ej, base.jugada) === "correcto"]).toEqual([false, false]);
      expect([bien.ok, evaluarEjercicio(ej, bien.jugada)]).toEqual([true, "correcto"]);
    }
  });
  it("N1-N2: tocar lo bueno pasa el CHECK de la pantalla, pero el árbitro no aprueba; la pantalla lo dice sin decir qué", () => {
    for (const { ej, sol } of pods.slice(0, 2)) {
      const m = mont(ej, sol), girado = { ...m, piezas: m.piezas.map((p) => (tipoDe(p.id) === "S" ? { ...p, g: !p.g } : p)) }, x = pantalla(visto(ej) as EjPlacaVisto, girado);
      expect([x.ok, evaluarEjercicio(ej, x.jugada)]).toEqual([true, "mal"]);
    }
    expect(porQueMaestro("piezaBuena")).toMatch(/cambiaste algo que estaba bien/);
    expect(porQueMaestro("piezaBuena")).not.toMatch(/interruptor|diodo|capacitor|resistencia|fusible/);
  });
  it("N1: arreglar las 2 averías son 2 cambios; N3: con el capacitor de siempre no cumple el apagón", () => {
    const [n1, , n3] = pods;
    expect(cambios(mont(n1!.ej, n1!.sol), mont(n1!.ej, n1!.ej.base))).toBe(2);
    const c4700: Montaje3 = (() => { const m = mont(n3!.ej, n3!.sol); return { ...m, piezas: m.piezas.map((p) => (tipoDe(p.id) === "C" ? { ...p, id: "C:4700uF:1" } : p)) }; })();
    expect(fallaFicha(c4700, n3!.ej.volts, n3!.ej.ficha!)).toBe("aguante");
    expect(pantalla(visto(n3!.ej) as EjPlacaVisto, c4700).ok).toBe(false);
  });
  it("la META del encargo y las 3 pistas: dónde medir, qué leer, protecciones; en N3 las cuentas", () => {
    const [n1, , n3] = pods.map((x) => visto(x.ej) as EjPlacaVisto);
    expect(textoFicha(n3!.ficha!)).toMatch(/^La pila da como máximo \d+(,\d+)? A\. En el apagón, el LED debe seguir visible \d+ s\. El fusible, el menor que aguante\.$/);
    const p1 = [1, 2, 3].map((k) => pistaMaestro(n1!, mont(n1!, n1!.base), k, "focos"));
    expect(p1[0]).toMatch(/zona de LUCES/);
    expect(p1[1]).toContain(`pila de ${n1!.volts} V`);
    expect(p1[2]).toMatch(/protección/);
    const p3 = [1, 2, 3].map((k) => pistaMaestro(n3!, mont(n3!, n3!.base), k, null));
    expect(p3[0]).toContain(`${String(n3!.ficha!.imax).replace(".", ",")} A`);
    expect(p3[1]).toMatch(/2 veces R × C/);
    expect(p3[2]).toMatch(/motor nuevo/);
  });
});
