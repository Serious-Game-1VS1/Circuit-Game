/** Voltaje TÉCNICO (boceto BOCETO-VOLTAJE-TECNICO.html, su test.mjs): cada semilla tiene solución, el error falla y todo es reproducible en un laboratorio real. */
import { describe, expect, it } from "vitest";
import { bancoTecnico, candidatosVoltajeTecnico, cargasDe, enBandaT, evaluarVoltajeTecnico, FUSIBLE, P_R, parBueno, parejasValidas, R_AMP, sePasaT, sortearPartidaVoltajeTecnico, sortearVoltajeTecnico, vDiv, type HuecoT } from "../src/engine/ejercicios/voltajeTecnico.js";
import { mulberry32 } from "../src/engine/generador.js";

const N = 1500;
const partida = (s: number) => sortearPartidaVoltajeTecnico(mulberry32(s));

describe("voltaje Técnico: sorteo sobre muchas semillas", () => {
  it(`${N} semillas: N0, N1 y N2 tienen solución, la trampa falla y nada pasa de 1/4 W`, () => {
    for (let s = 1; s <= N; s++) {
      const S = partida(s), [c1, c2, c3] = cargasDe(S);
      expect(partida(s)).toEqual(S);
      // N0: hay un paso de 0,1 V de la perilla que da la banda sin fundir; medir mA en serie no funde el fusible
      const vsets = [...Array(121).keys()].map((k) => k / 10).filter((v) => { const r = bancoTecnico(0, S, { vset: v, puente: true }); return enBandaT(c1!, r.vL) && !sePasaT(c1!, r); });
      expect(vsets.length, `N0 ${s}`).toBeGreaterThan(0);
      const rA = bancoTecnico(0, S, { vset: vsets[vsets.length >> 1]!, puente: false }, { a: "p", b: "x", G: 1 / R_AMP, e: 0 });
      expect(Math.abs(rA.iMe) < FUSIBLE && Math.abs(rA.iMe - c1!.inom) / c1!.inom < 0.05, `N0 corriente ${s}`).toBe(true);
      // N1: con la gastada no llega; cambiándola sí; la gastada solo se delata con carga
      const slots = (nueva: boolean): HuecoT[] => [0, 1, 2, 3].map((k) => (S.n2.pilas.includes(k) ? { t: "pila", s: 1, nueva: nueva && k === S.n2.gk } : { t: "falsa" }));
      const rg = bancoTecnico(1, S, { slots: slots(false), puente: true });
      expect(rg.vL < c2!.banda[0], `N1 la gastada no falla ${s}`).toBe(true);
      const rb = bancoTecnico(1, S, { slots: slots(true), puente: true });
      expect(enBandaT(c2!, rb.vL) && !sePasaT(c2!, rb), `N1 nuevas ${s}`).toBe(true);
      const n = ["p", "c1", "c2", "c3", "g"], k = S.n2.gk, vPila = (r: { V: Record<string, number> }, j: number) => r.V[n[j]!]! - r.V[n[j + 1]!]!;
      const otra = S.n2.pilas.find((j) => j !== k)!;
      expect(vPila(bancoTecnico(1, S, { slots: slots(false), puente: false }), k) >= 1.29 && vPila(rg, k) < vPila(rg, otra) - 0.4, `N1 gastada ${s}`).toBe(true);
      // N2: la solución vale con tolerancias, la trampa cae; ningún par de la gaveta quema nada ni pasa de 1/4 W
      expect(parBueno(S, ...S.sol) && 3 / S.sol[1] >= 0.5 * c3!.inom, `N2 sol ${s}`).toBe(true);
      expect(vDiv(S, ...S.trampa, 9.45) < c3!.banda[0], `N2 trampa ${s}`).toBe(true);
      const opc = [null, ...S.n3.gaveta];
      for (const a of opc) for (const b of opc) {
        const r = bancoTecnico(2, S, { rr: [a, b], puente: true, vbat: 9.45 });
        expect(Math.max(0, ...r.resP) < P_R && !sePasaT(c3!, r), `N2 potencia ${s} ${a} ${b}`).toBe(true);
      }
    }
  });

  it("2000 semillas: la gaveta del divisor deja 1 o 2 parejas que aprueban (no se aprueba probando al azar)", () => {
    for (let s = 1; s <= 2000; s++) {
      const S = partida(s), e = sortearVoltajeTecnico(mulberry32(s), 2), g = S.n3.gaveta;
      const ok = g.flatMap((a, i) => g.filter((_, j) => j !== i).map((b) => evaluarVoltajeTecnico(e, `d:${a},${b}`))).filter((v) => v === "correcto").length;
      expect(ok, `${s}`).toBe(parejasValidas(S));
      expect(ok >= 1 && ok <= 2, `${s}: ${ok}`).toBe(true);
    }
  });

  it("el árbitro juzga con física: los candidatos traen una buena y alguna mala en cada nivel", () => {
    for (let s = 1; s <= 300; s++) for (let nivel = 0; nivel < 3; nivel++) {
      const e = sortearVoltajeTecnico(mulberry32(s), nivel), v = candidatosVoltajeTecnico(e).map((p) => evaluarVoltajeTecnico(e, p));
      expect(v, `${s}/${nivel}`).toContain("correcto");
      expect(v.some((x) => x !== "correcto"), `${s}/${nivel}`).toBe(true);
      expect(v).not.toContain(null);
    }
  });

  it("jugadas: forma y piezas que de verdad hay", () => {
    const S = partida(7), e = (nivel: number) => sortearVoltajeTecnico(mulberry32(7), nivel);
    const e1 = e(1), hueco = [0, 1, 2, 3].find((k) => !e1.n2.pilas.includes(k));
    expect(evaluarVoltajeTecnico(e(0), "v:99")).toBeNull();
    expect(evaluarVoltajeTecnico(e(0), "k:5")).toBeNull();
    if (hueco !== undefined) expect(evaluarVoltajeTecnico(e1, `g:${[0, 1, 2, 3].map((k) => (k === hueco ? "o" : "0")).join("")}`)).toBeNull(); // «o» donde no había pila
    expect(evaluarVoltajeTecnico(e1, "g:+-+0")).toBe("mal");
    const fuera = [100, 47000].find((r) => !S.n3.gaveta.includes(r))!;
    expect(evaluarVoltajeTecnico(e(2), `d:${fuera},${S.n3.gaveta[0]}`)).toBeNull(); // no está en la gaveta
    expect(evaluarVoltajeTecnico(e(2), `d:${S.sol[0]},${S.sol[1]}`)).toBe("correcto");
    expect(evaluarVoltajeTecnico(e(2), `d:${S.trampa[0]},${S.trampa[1]}`)).toBe("poco");
  });
});
