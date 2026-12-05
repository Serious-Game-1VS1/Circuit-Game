/** Los esquemas de «Lo que aprendiste» son circuitos cerrados y la corriente cruza diodos y LED del ánodo al cátodo. */
import { describe, expect, it } from "vitest";
import { esquemaCerrado } from "../src/piezasReales";

describe("esquema de la tarjeta", () => {
  it.each(["serie", "paralelo", "diodo", "interruptor"])("%s: de + a − pasando a favor por cada pieza", (d) => {
    const { hilos, piezas } = esquemaCerrado(d), pasos = new Map<string, string[]>();
    const une = (a: string, b: string) => pasos.set(a, [...(pasos.get(a) ?? []), b]);
    for (const [a, b, c, e] of hilos) { une(`${a},${b}`, `${c},${e}`); une(`${c},${e}`, `${a},${b}`); }
    const [, ...resto] = piezas;
    for (const [s, x, y] of resto) { une(`${x - 30},${y}`, `${x + 30},${y}`); if (s !== "led" && s !== "diodo") une(`${x + 30},${y}`, `${x - 30},${y}`); }
    const alcanza = (desde: string) => { const vistos = new Set([desde]); for (const p of vistos) for (const q of pasos.get(p) ?? []) vistos.add(q); return vistos; };
    const [, px, py] = piezas[0]!, mas = `${px - 30},${py}`, menos = `${px + 30},${py}`; // en el símbolo de la pila el + sale por la izquierda
    for (const [s, x, y] of resto) {
      expect(alcanza(mas).has(`${x - 30},${y}`), `${s} entra desde +`).toBe(true);
      expect(alcanza(`${x + 30},${y}`).has(menos), `${s} sale hacia −`).toBe(true);
    }
  });
});
