/** Placa TÉCNICO (boceto propuestas/BOCETO-PLACA-TECNICO.html): zonas y cables fijos del Novato, valores del sorteo Experto con un solo fusible válido. */
import { describe, expect, it } from "vitest";
import { candidatos, esPlacaTecnico, evaluarEjercicio, LIMITE_PLACA_TECNICO_MS, limiteTecnicoMs, factorBotTecnico, BOT_PLACA_TECNICO, TIPOS_NIVEL_TECNICO, visto, type EjPlaca } from "../src/engine/ejercicios/index.js";
import { corrienteFusible, FUSIBLES, revisarExperto } from "../src/engine/experto.js";
import { generarPartida } from "../src/engine/sorteoEjercicios.js";
import { conFijos, decodificar, FILAS_NAVE, nominal, problemaNave, tipoDe, valorDe, ZONAS_NAVE } from "../src/engine/placa3.js";

const SEMILLAS = [1, 2, 3, 7, 11, 42];
const partida = (s: number) => generarPartida(s, "placa", "tecnico").map((p) => ({ ej: p.zonas[0]!.ej as EjPlaca, sol: p.zonas[0]!.solucion }));
const de = (e: EjPlaca, t: string) => e.opciones.filter((o) => tipoDe(o) === t);
/** Montaje del Novato (ids fijos de la nave) con las piezas del sorteo; `r`/`u`: la R y el fusible que se ponen. */
const aTec = (s: string, e: EjPlaca, r: string, u = "U:9:9") => { const [f1, f2] = de(e, "F").sort(); return s.replace("F:foco:1", f1!).replace("F:foco:2", f2!).replace("M:motor:1", de(e, "M")[0] ?? "").replace("R:470:1", r).replace("R:100:1", r).replace("U:0.5:1", u); };
const jugar = (e: EjPlaca, montaje: string) => evaluarEjercicio(e, `${montaje}!${de(e, "S").join(",")}`);
const sinCerrados = (sol: string) => sol.split("!")[0]!;

describe("placa Técnico: sorteo", () => {
  it("3 niveles con las zonas del Novato, la misma pila y gavetas que crecen; la solución aprueba y la base del nivel siguiente se arma", () => {
    for (const s of SEMILLAS) {
      const ps = partida(s);
      expect(ps.map(({ ej }) => [ej.nivel, ej.modo, ej.plantilla, ej.incidentes])).toEqual([[0, "tecnico", "nave1", ["foco"]], [1, "tecnico", "nave2", ["apagon"]], [2, "tecnico", "nave3", ["corto", "tormenta"]]]);
      expect(new Set(ps.map(({ ej }) => ej.volts)).size).toBe(1);
      ps.forEach(({ ej, sol }, n) => {
        expect(evaluarEjercicio(ej, `${sol}#2`), `semilla ${s} nivel ${n}`).toBe("correcto");
        expect([...new Set(ej.opciones.map(tipoDe))].sort().join("")).toBe([...TIPOS_NIVEL_TECNICO[n]!].sort().join(""));
        expect(decodificar(ej.base, ej.opciones, FILAS_NAVE)).not.toBeNull();
        if (n) expect(ps[n - 1]!.ej.opciones.every((o) => ej.opciones.includes(o))).toBe(true); // nada desaparece entre niveles
      });
      expect(de(ps[1]!.ej, "R").length).toBeGreaterThanOrEqual(3); // piezas de más
      expect(generarPartida(s, "placa", "tecnico")).toEqual(generarPartida(s, "placa", "tecnico"));
    }
  });

  it("de los 3 fusibles solo uno aguanta al motor y protege: los otros dos se funden con la nave normal", () => {
    for (const s of SEMILLAS) {
      const { ej, sol } = partida(s)[2]!, Us = de(ej, "U"), uSol = /U:[\d.]+:1/.exec(sol)![0];
      expect(Us).toHaveLength(3);
      const v = Us.map((u) => jugar(ej, sinCerrados(sol).replace(uSol, u)));
      expect(v.filter((x) => x === "correcto"), `semilla ${s}: ${Us} → ${v}`).toHaveLength(1);
      const m = decodificar(sinCerrados(sol), ej.opciones, FILAS_NAVE)!, i = corrienteFusible(m, ej.volts, uSol);
      for (const u of Us) expect(Number(valorDe(u)) >= i, `${u} con ${i} A`).toBe(u === uSol);
      expect(i).toBeGreaterThanOrEqual(nominal(de(ej, "M")[0]!)!.a * 0.9);
    }
  });
});

describe("placa Técnico: fallos típicos", () => {
  const ps = partida(3), [n0, n1, n2] = ps.map((x) => x.ej) as [EjPlaca, EjPlaca, EjPlaca];
  const rSol = (k: number) => /R:\d+:1/.exec(ps[k]!.sol)![0], uSol = /U:[\d.]+:1/.exec(ps[2]!.sol)![0];

  it("nivel 1: focos en serie o sin interruptor no aprueban; en paralelo sí", () => {
    const [serie, sinInt] = problemaNave("nave1").trampas;
    expect(jugar(n0, aTec(serie!, n0, ""))).not.toBe("correcto");
    expect(jugar(n0, aTec(sinInt!, n0, ""))).not.toBe("correcto");
    expect(jugar(n0, aTec(problemaNave("nave1").solucion, n0, ""))).toBe("correcto");
  });

  it("nivel 2: R chica o grande, sin diodo, sin capacitor o capacitor al revés no aprueban", () => {
    const Rs = de(n1, "R").map((r) => [Number(valorDe(r)), jugar(n1, sinCerrados(ps[1]!.sol).replace(rSol(1), r))] as const);
    const buena = Number(valorDe(rSol(1)));
    expect(Rs.filter(([r]) => r < buena).some(([, v]) => v !== "correcto")).toBe(true); // chica: mucha corriente o se quema
    expect(Rs.filter(([r]) => r > buena).some(([, v]) => v !== "correcto")).toBe(true); // grande: poca luz
    const [sinCap, sinDiodo, diodoReves, capReves] = problemaNave("nave2").trampas;
    for (const t of [sinCap, sinDiodo, diodoReves, capReves]) expect(jugar(n1, aTec(t!, n1, rSol(1)))).not.toBe("correcto");
  });

  it("nivel 3: sin fusible o con uno chico no aprueba; uno más grande que aguanta sí (no hay regla del fusible menor, a diferencia del Experto)", () => {
    expect(jugar(n2, aTec(problemaNave("nave3").trampas[0]!, n2, rSol(2)))).not.toBe("correcto");
    const chico = de(n2, "U").find((u) => u !== uSol)!;
    expect(jugar(n2, sinCerrados(ps[2]!.sol).replace(uSol, chico))).not.toBe("correcto");
    const g = `U:${FUSIBLES.find((f) => f > Number(valorDe(uSol)) && !n2.opciones.includes(`U:${f}:1`))}:1`; // uno más grande que no está en la gaveta
    const grande: EjPlaca = { ...n2, opciones: [...n2.opciones, g] }, m = sinCerrados(ps[2]!.sol).replace(uSol, g);
    expect(g).not.toBe("U:undefined:1");
    expect(jugar(grande, m)).toBe("correcto");
    expect(revisarExperto("nave3", decodificar(m, grande.opciones, FILAS_NAVE)!, n2.volts, grande.opciones).falla).toBe("fusibleGrande");
  });

  it("los cables fijos los pone el motor (como en Novato) y el interruptor abierto no aprueba", () => {
    const m = decodificar(sinCerrados(ps[1]!.sol), n1.opciones, FILAS_NAVE)!;
    expect(conFijos(m, ZONAS_NAVE.nave2)).toBe(m); // la solución ya los trae
    expect(evaluarEjercicio(n1, sinCerrados(ps[1]!.sol))).toBe("mal");
  });

  it("null con jugadas que no tienen la forma (dato de red)", () => {
    for (const p of ["basura", "F:9_0.1:7@0,1|!", `${sinCerrados(ps[0]!.sol)}!F:x:1`, `${sinCerrados(ps[0]!.sol)}!S:int:1,S:int:1`, `${sinCerrados(ps[0]!.sol).replace(/F:[\d._]+:1/, "M:motor:1")}`]) {
      expect(evaluarEjercicio(n0, p), p).toBeNull();
    }
    expect(evaluarEjercicio(n0, `${sinCerrados(ps[2]!.sol)}!S:int:1`)).toBeNull(); // piezas de otro nivel: no están en su gaveta
  });
});

describe("placa Técnico: bot, límite y fontanería", () => {
  it("candidatos: parten de lo que se ve, incluyen la solución y alguno que falla", () => {
    for (const { ej, sol } of partida(7)) {
      const c = candidatos(visto(ej)), v = c.map((p) => evaluarEjercicio(ej, p));
      expect(c).toContain(sol);
      expect(v).not.toContain(null);
      expect(v.some((x) => x !== "correcto")).toBe(true);
    }
  });
  it("límite de 180 s por nivel y bot 1,3; los otros modos de placa no cambian", () => {
    const { ej } = partida(1)[1]!, nov = generarPartida(1, "placa")[0]!.zonas[0]!.ej!, exp = generarPartida(1, "placa", "experto")[0]!.zonas[0]!.ej!;
    expect([esPlacaTecnico(visto(ej)), limiteTecnicoMs(visto(ej)), factorBotTecnico(visto(ej))]).toEqual([true, LIMITE_PLACA_TECNICO_MS[1], BOT_PLACA_TECNICO]);
    expect(LIMITE_PLACA_TECNICO_MS).toEqual([180_000, 180_000, 180_000]);
    for (const e of [nov, exp]) expect([esPlacaTecnico(visto(e)), limiteTecnicoMs(visto(e)), factorBotTecnico(visto(e))]).toEqual([false, null, 1]);
  });
});
