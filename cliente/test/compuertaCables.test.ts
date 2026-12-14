import { describe, expect, it } from "vitest";
import { NIV_COMPUERTA } from "../../spike/src/engine/ejercicios";
import { POS, queToca, ruta } from "../src/retos/compuerta";

const bez = (q: number[][], t: number): number[] => (q.length === 1 ? q[0]! : bez(q.slice(1).map((p, i) => [q[i]![0]! + (p[0]! - q[i]![0]!) * t, q[i]![1]! + (p[1]! - q[i]![1]!) * t]), t));
/** Punto a mitad de longitud (el centro que se ve; t = 0,5 no lo es en las curvas que se pasan del borne y vuelven). */
const mitad = (q: number[][]) => { const p = Array.from({ length: 201 }, (_, i) => bez(q, i / 200)), l = [0];
  for (let i = 1; i < p.length; i++) l.push(l[i - 1]! + Math.hypot(p[i]![0]! - p[i - 1]![0]!, p[i]![1]! - p[i - 1]![1]!));
  return p[l.findIndex((x) => x >= l.at(-1)! / 2)]!; };
describe("cables de la compuerta Novato", () => {
  it("ningún cable pasa por encima de un borne que no es suyo (en CABINA parecía conectado a C)", () => {
    const malos: string[] = [];
    for (const { p: ps } of NIV_COMPUERTA) {
      const bs = ["P", "N", ...[...ps].flatMap((k) => [k + "1", k + "2"])];
      for (const a of bs) for (const b of bs) {
        if (a >= b) continue;
        const pts = [POS[a]!, ...ruta(a, b, ps), POS[b]!];
        for (let t = 0.05; t < 0.96; t += 0.05) { const [x, y] = bez(pts, t);
          for (const o of bs) if (o !== a && o !== b && Math.hypot(x! - POS[o]![0], y! - POS[o]![1]) <= 10) malos.push(`${ps} ${a}-${b} pasa por ${o}`); }
      }
    }
    expect(malos).toEqual([]);
  }, 20_000); // calcula todas las rutas posibles (~2 s solo, más de 5 s con la suite entera)
  it("tocar el centro de cada cable de una CABINA cableada quita ese cable (no el último dibujado), y cerca de un borne gana el borne", () => {
    const montajes: [string, string][][] = [
      [["P", "A1"], ["P", "B1"], ["A2", "C1"], ["B2", "C1"], ["C2", "N"]],
      [["P", "C1"], ["C2", "A1"], ["C2", "B1"], ["A2", "N"], ["B2", "N"]],
      [["P", "A1"], ["P", "B1"], ["A2", "C1"], ["B2", "C1"], ["C2", "N"], ["A2", "B2"], ["A1", "B1"]],
    ];
    for (const cs of montajes) cs.forEach(([a, b], i) => {
      const [x, y] = mitad([POS[a]!, ...ruta(a, b, "ABC"), POS[b]!]);
      expect(queToca(cs, "ABC", x!, y!), `${a}-${b}`).toEqual({ cable: i });
    });
    const [px, py] = POS["C1"]!;
    expect(queToca(montajes[0]!, "ABC", px + 6, py + 6)).toEqual({ borne: "C1" });
    expect(queToca([], "ABC", 170, 320)).toBeNull();
  });
});