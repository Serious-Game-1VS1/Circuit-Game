import { describe, expect, it } from "vitest";
import { Arbiter, PISTA_MS, PLACA_EXTRA_EXPERTO, POD_LIMIT_MS } from "../src/arbiter/arbiter.js";
import { candidatos, evaluarEjercicio, visto, type EjPlaca } from "../src/engine/ejercicios/index.js";
import { porQueFallo, referencia, revisarExperto, sortearExperto, textoQuemada, pistaExperto, type IdsExperto } from "../src/engine/experto.js";
import { mulberry32 } from "../src/engine/generador.js";
import { FILAS_NAVE, decodificar, fotoNave, quemanNave, tipoDe, valorDe } from "../src/engine/placa3.js";
import { generarPartida } from "../src/engine/sorteoEjercicios.js";
import { PROTOCOL_VERSION, type PodView, type ServerMsg } from "../src/protocol.js";
import { Bot } from "../src/sim/bot.js";

const SEMILLAS = Number(process.env.SEMILLAS ?? 200);

describe("placa Experto: el sorteo", () => {
  it(`${SEMILLAS} semillas: siempre hay solución, la regla del fusible y las R que sobran fallan`, () => {
    const vistos = new Set<string>();
    for (let s = 1; s <= SEMILLAS; s++) {
      const x = sortearExperto(mulberry32(s)), V = x.volts, ops = x.opciones;
      const F = ops.filter((o) => tipoDe(o) === "F"), M = ops.find((o) => tipoDe(o) === "M")!;
      const Rs = ops.filter((o) => tipoDe(o) === "R").map((o) => Number(valorDe(o))), Us = ops.filter((o) => tipoDe(o) === "U").map((o) => Number(valorDe(o)));
      vistos.add(`${V}|${F[0]}|${M}`);
      expect(x.rOk.length, `semilla ${s}`).toBeGreaterThan(0);
      expect(x.uOk.length, `semilla ${s}`).toBeGreaterThan(0);
      const ids = (r: number, u: number): IdsExperto => ({ f1: F[0]!, f2: F[1]!, m: M, r, u: `U:${u}:1` });
      const uMin = Math.min(...x.uOk), rBuena = x.rOk[0]!;
      expect(x.ids.u, `semilla ${s}`).toBe(`U:${uMin}:1`);
      for (const p of ["nave1", "nave2", "nave3", "tormenta"] as const) expect(revisarExperto(p, referencia(p, x.ids), V, ops).falla, `semilla ${s} ${p}`).toBeNull();
      for (const r of Rs) {
        const f = revisarExperto("tormenta", referencia("tormenta", ids(r, uMin)), V, ops).falla;
        if (x.rOk.includes(r)) expect(f, `semilla ${s} R ${r}`).toBeNull(); else expect(["ledQuema", "ledMucho", "ledPoco", "capSuelto", "tormenta"], `semilla ${s} R ${r}`).toContain(f);
      }
      // regla del fusible: solo el menor de los ofrecidos que no se funde; uno mayor no aprueba («fusibleGrande», con su frase); uno menor se funde
      for (const u of Us) {
        const m = referencia("nave3", ids(rBuena, u)), r = revisarExperto("nave3", m, V, ops);
        if (u === uMin) expect(r.falla, `semilla ${s} U ${u}`).toBeNull();
        else if (u > uMin) { expect(r.falla, `semilla ${s} U ${u}`).toBe("fusibleGrande"); const t = porQueFallo(m, V, r, ops); expect(t).toMatch(/más grande de lo necesario: por él pasan .* y aguanta mucho más/); expect(t).not.toContain(`${String(uMin).replace(".", ",")} A`); } // no regala el correcto
        else expect(r.falla, `semilla ${s} U ${u}`).toBe("fusibleNormal");
      }
      expect(Us.some((u) => u < uMin), `semilla ${s}: sobra un fusible que se funde`).toBe(true);
      expect(Rs.some((r) => !x.rOk.includes(r) && r < rBuena), `semilla ${s}: falta una R pequeña`).toBe(true);
    }
    expect(vistos.size).toBeGreaterThan(10); // los valores cambian de verdad
  }, 600_000);
});

describe("placa Experto: la partida", () => {
  const pods = generarPartida(7, "placa", "experto"), ej = (i: number) => pods[i]!.zonas[0]!.ej as EjPlaca;

  it("3 niveles con la misma pila y piezas, la referencia aprueba y la base es el nivel anterior sin cables fijos", () => {
    expect(pods.map((p) => ej(p.numero - 1).modo)).toEqual(["experto", "experto", "experto"]);
    expect(new Set(pods.map((_, i) => ej(i).opciones.join())).size).toBe(1);
    expect(ej(0).base).toBe("|");
    for (let i = 0; i < 3; i++) {
      expect(evaluarEjercicio(ej(i), pods[i]!.zonas[0]!.solucion)).toBe("correcto");
      if (i) expect(evaluarEjercicio({ ...ej(i), nivel: i - 1, incidentes: ej(i - 1).incidentes, plantilla: ej(i - 1).plantilla }, `${ej(i).base}!S:int:1`)).toBe("correcto");
    }
    expect(decodificar(ej(2).base, ej(2).opciones, FILAS_NAVE)!.piezas.some((p) => "MU".includes(tipoDe(p.id)))).toBe(false); // la base no regala el motor ni el fusible
    expect(JSON.stringify(visto(ej(2)))).not.toContain("solucion");
  });

  it("el bot encuentra la solución solo con lo que ve, y Aprendiz no cambia", () => {
    for (let i = 0; i < 3; i++) expect(candidatos(visto(ej(i))).some((p) => evaluarEjercicio(ej(i), p) === "correcto")).toBe(true);
    const a = generarPartida(7, "placa"), b = generarPartida(7, "placa", "aprendiz");
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect((a[0]!.zonas[0]!.ej as EjPlaca).modo).toBeUndefined();
  });

  it("textos: pieza que se quema en vivo y pista con el fusible grande", () => {
    const x = sortearExperto(mulberry32(3)), V = x.volts;
    const led = { piezas: [{ id: "L:rojo:1", f: 0, c: 0, g: false }], cables: [["+0", "0,1"], ["1,1", "-2"]] as [string, string][] };
    const q = quemanNave(led, V)[0]!;
    expect(q.id).toBe("L:rojo:1");
    expect(textoQuemada(led, V, q)).toMatch(/LED se quemó.*aguanta 30 mA/); // el mismo límite que la ficha y que quemanNave
    expect(textoQuemada(led, V, { id: q.id, amps: 20 })).toMatch(/Le pasaban más de 1 A y aguanta 30 mA/); // LED directo a la pila: no «20000 mA»
    const grande = x.opciones.filter((o) => tipoDe(o) === "U").sort((a, b) => Number(valorDe(b)) - Number(valorDe(a)))[0]!;
    if (grande !== x.ids.u) {
      const m = referencia("nave3", { ...x.ids, u: grande });
      expect(pistaExperto("nave3", m, V, [], x.opciones).texto).toMatch(/fusible/);
    }
    expect(pistaExperto("nave3", referencia("nave3", x.ids), V, [], x.opciones).texto).toMatch(/Ya funciona/);
    expect(fotoNave(referencia("tormenta", x.ids), V).corto).toBe(false);
  });
});

describe("placa Experto: el árbitro", () => {
  const partida = (modo?: "experto", mecanica: "placa" | "voltaje" = "placa") => {
    let t = 0;
    const out: Record<string, ServerMsg[]> = { p1: [], p2: [] };
    const arb = new Arbiter((peer, m) => out[peer]!.push(m), { now: () => t, ejercicios: true, mecanica, modo, semilla: 5, countdownMs: 0 });
    arb.handle("p1", { t: "hello", alias: "ana", version: PROTOCOL_VERSION });
    arb.handle("p2", { t: "hello", alias: "beto", version: PROTOCOL_VERSION });
    arb.handle("p1", { t: "ready" }); arb.handle("p2", { t: "ready" }); arb.tick();
    return { arb, out, avanza: (ms: number) => { t += ms; arb.tick(); } };
  };

  it("ambos rivales reciben el mismo sorteo, con modo en el start y límite de 210 s por nivel", () => {
    const { arb, out } = partida("experto");
    expect(arb.modo).toBe("experto");
    expect(arb.pods).toBe(arb.podsB);
    const st = out.p1!.find((m) => m.t === "start");
    expect(st).toMatchObject({ modo: "experto", podLimiteMs: Math.round(POD_LIMIT_MS * (1 + PLACA_EXTRA_EXPERTO)) });
    expect(Math.round(POD_LIMIT_MS * (1 + PLACA_EXTRA_EXPERTO))).toBe(210_000);
    expect(partida("experto", "voltaje").arb.modo).toBe("aprendiz"); // Experto solo existe en la placa
  });

  it("el bot juega Experto: resuelve los 3 niveles solo con lo que ve y gana", () => {
    const { arb, out } = partida("experto");
    let seq = 0;
    for (let n = 0; n < 3; n++) {
      const ult = [...out.p1!].reverse().find((m) => m.t === "start" || m.t === "despachado" || m.t === "result") as { pod: PodView };
      const z = ult.pod.zonas[0]!;
      arb.handle("p1", { t: "test", seq: ++seq, t0: 0, zone: z.zona, pieza: `${Bot.answer(z)}#${seq}` });
      expect(out.p1!.at(-1)).toMatchObject({ t: "result", veredicto: "correcto" });
      arb.handle("p1", { t: "despachar", seq: ++seq, t0: 0 });
    }
    expect(arb.outcome).toMatchObject({ phase: "fin", winner: "A" });
  });

  it("una pista cuesta 30 s de la cuenta atrás; con menos de 30 s no se da; en Aprendiz se rechaza", () => {
    const { out, arb, avanza } = partida("experto");
    arb.handle("p1", { t: "pista", seq: 1, t0: 0 });
    expect(out.p1!.at(-1)).toMatchObject({ t: "pista-cobrada", seq: 1, multaMs: PISTA_MS, podRestanteMs: 210_000 - PISTA_MS });
    avanza(150_000);
    arb.handle("p1", { t: "pista", seq: 2, t0: 0 });
    expect(out.p1!.at(-1)).toMatchObject({ t: "reject", seq: 2, reason: "sin tiempo" });
    avanza(30_000); // 180 s + 30 s de pista = 210 s: el nivel se va por tiempo y el siguiente sigue con su base
    expect(out.p1!.find((m) => m.t === "despachado")).toMatchObject({ enojado: true, despachados: 1 });
    expect(out.p2!.some((m) => m.t === "despachado")).toBe(false); // al rival no le cuesta nada
    const ap = partida();
    ap.arb.handle("p1", { t: "pista", seq: 1, t0: 0 });
    expect(ap.out.p1!.at(-1)).toMatchObject({ t: "reject", reason: "pista no válida" });
  });
});
