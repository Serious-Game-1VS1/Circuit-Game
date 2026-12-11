/** Fontanería del modo Técnico (voltaje, reparacion, compuerta y placa; handoff/tecnico-contrato.md): sorteo, árbitro, límite por nivel, pistas y bot. No mira el contenido de cada mecánica. */
import { describe, expect, it } from "vitest";
import { Arbiter, POD_LIMIT_MS } from "../src/arbiter/arbiter.js";
import { candidatos, esTecnico, evaluarEjercicio, LIMITE_COMPUERTA_TECNICO_MS, LIMITE_PLACA_TECNICO_MS, LIMITE_REPARACION_TECNICO_MS, LIMITE_VOLTAJE_TECNICO_MS, modoPartida, visto } from "../src/engine/ejercicios/index.js";
import { generarPartida } from "../src/engine/sorteoEjercicios.js";
import { PROTOCOL_VERSION, type PodView, type ServerMsg } from "../src/protocol.js";
import { Bot } from "../src/sim/bot.js";

const TEC = [["voltaje", LIMITE_VOLTAJE_TECNICO_MS], ["reparacion", LIMITE_REPARACION_TECNICO_MS], ["compuerta", LIMITE_COMPUERTA_TECNICO_MS]] as const;
/** En el árbitro también la placa Técnico (su sorteo y su juicio: test/placa-tecnico.test.ts). */
const TEC_ARB = [...TEC, ["placa", LIMITE_PLACA_TECNICO_MS]] as const;

describe("Técnico: sorteo", () => {
  it("voltaje, reparacion y compuerta: 3 niveles Técnico, resolubles con un candidato, deterministas por semilla", () => {
    for (const [m] of TEC) for (let s = 1; s <= 50; s++) {
      const pods = generarPartida(s, m, "tecnico");
      expect(pods.map((p) => [p.zonas[0]!.circuito, p.zonas[0]!.ej!.nivel, esTecnico(p.zonas[0]!.ej!)])).toEqual([[m, 0, true], [m, 1, true], [m, 2, true]]);
      for (const { zonas: [z] } of pods) {
        expect(evaluarEjercicio(z!.ej!, `${z!.solucion}#3`), `${m}/${s}`).toBe("correcto");
        expect(candidatos(visto(z!.ej!))).toContain(z!.solucion);
      }
      expect(generarPartida(s, m, "tecnico")).toEqual(pods);
    }
  });
  it("Novato no cambia y un modo que no existe en la mecánica es Novato", () => {
    for (const m of ["voltaje", "reparacion", "compuerta"] as const) expect(generarPartida(4, m).some((p) => esTecnico(p.zonas[0]!.ej!))).toBe(false);
    expect(generarPartida(4, "placa").some((p) => "modo" in p.zonas[0]!.ej! && p.zonas[0]!.ej!.modo)).toBe(false);
    expect(generarPartida(4, "placa", "tecnico").map((p) => esTecnico(p.zonas[0]!.ej!))).toEqual([false, false, false]); // la placa Técnico es EjPlaca: esPlacaTecnico
    expect([modoPartida("placa", "tecnico"), modoPartida("voltaje", "experto"), modoPartida("voltaje", "tecnico"), modoPartida("reparacion", 7), modoPartida("compuerta", "tecnico")]).toEqual(["tecnico", "aprendiz", "tecnico", "aprendiz", "tecnico"]);
  });
});

describe("Técnico: la partida en el árbitro", () => {
  const partida = (mecanica: "voltaje" | "reparacion" | "compuerta" | "placa", modo?: "tecnico", podLimitMs?: number) => {
    const out: Record<string, ServerMsg[]> = { p1: [], p2: [] };
    const arb = new Arbiter((peer, m) => out[peer]!.push(m), { now: () => 0, ejercicios: true, mecanica, modo, semilla: 5, countdownMs: 0, ...(podLimitMs && { podLimitMs }) });
    arb.handle("p1", { t: "hello", alias: "ana", version: PROTOCOL_VERSION });
    arb.handle("p2", { t: "hello", alias: "beto", version: PROTOCOL_VERSION });
    arb.handle("p1", { t: "ready" }); arb.handle("p2", { t: "ready" }); arb.tick();
    return { arb, out };
  };

  it("los dos rivales juegan el mismo sorteo; el start lleva modo y el límite del módulo (escalado si se acorta el pod)", () => {
    for (const [m, lim] of TEC_ARB) {
      const { arb, out } = partida(m, "tecnico");
      expect([arb.modo, arb.pods === arb.podsB]).toEqual(["tecnico", true]);
      expect(out.p1!.find((x) => x.t === "start")).toMatchObject({ modo: "tecnico", podLimiteMs: lim[0] });
      expect(partida(m, "tecnico", POD_LIMIT_MS / 2).out.p1!.find((x) => x.t === "start")).toMatchObject({ podLimiteMs: Math.round(lim[0] / 2) });
      expect(partida(m).out.p1!.find((x) => x.t === "start")).not.toHaveProperty("modo"); // Novato sin cambios
    }
  });

  it("pistas como en Novato: el árbitro no cobra (el coste es solo del Experto)", () => {
    const { arb, out } = partida("voltaje", "tecnico");
    arb.handle("p1", { t: "pista", seq: 1, t0: 0 });
    expect(out.p1!.at(-1)).toMatchObject({ t: "reject", reason: "pista no válida" });
  });

  it("el bot resuelve los 3 niveles solo con lo que ve y gana", () => {
    for (const [m] of TEC_ARB) {
      const { arb, out } = partida(m, "tecnico");
      let seq = 0;
      for (let n = 0; n < 3; n++) {
        const ult = [...out.p1!].reverse().find((x) => x.t === "start" || x.t === "despachado" || x.t === "result") as { pod: PodView };
        const z = ult.pod.zonas[0]!;
        arb.handle("p1", { t: "test", seq: ++seq, t0: 0, zone: z.zona, pieza: `${Bot.answer(z)}#${seq}` });
        expect(out.p1!.at(-1), `${m} nivel ${n}`).toMatchObject({ t: "result", veredicto: "correcto" });
        arb.handle("p1", { t: "despachar", seq: ++seq, t0: 0 });
      }
      expect(arb.outcome).toMatchObject({ phase: "fin", winner: "A" });
    }
  });
});

describe("Maestro de compuerta: fontanería", () => {
  it("existe en compuerta y placa; en las otras mecánicas es Novato y Técnico no cambia", () => {
    expect([modoPartida("compuerta", "maestro"), modoPartida("voltaje", "maestro"), modoPartida("placa", "maestro"), modoPartida("reparacion", "maestro")]).toEqual(["maestro", "aprendiz", "maestro", "aprendiz"]);
    expect(generarPartida(4, "voltaje", "maestro")).toEqual(generarPartida(4, "voltaje"));
    expect(generarPartida(4, "compuerta", "maestro").map((p) => esTecnico(p.zonas[0]!.ej!))).toEqual([false, false, false]);
    expect(generarPartida(4, "compuerta", "tecnico").map((p) => esTecnico(p.zonas[0]!.ej!))).toEqual([true, true, true]);
  });
  it("el bot resuelve los 3 niveles solo con lo que ve y gana; el start lleva modo maestro", () => {
    const out: Record<string, ServerMsg[]> = { p1: [], p2: [] };
    const arb = new Arbiter((peer, m) => out[peer]!.push(m), { now: () => 0, ejercicios: true, mecanica: "compuerta", modo: "maestro", semilla: 9, countdownMs: 0 });
    arb.handle("p1", { t: "hello", alias: "ana", version: PROTOCOL_VERSION });
    arb.handle("p2", { t: "hello", alias: "beto", version: PROTOCOL_VERSION });
    arb.handle("p1", { t: "ready" }); arb.handle("p2", { t: "ready" }); arb.tick();
    expect(out.p1!.find((x) => x.t === "start")).toMatchObject({ modo: "maestro" });
    let seq = 0;
    for (let n = 0; n < 3; n++) {
      const ult = [...out.p1!].reverse().find((x) => x.t === "start" || x.t === "despachado" || x.t === "result") as { pod: PodView };
      const z = ult.pod.zonas[0]!;
      arb.handle("p1", { t: "test", seq: ++seq, t0: 0, zone: z.zona, pieza: `${Bot.answer(z)}#${seq}` });
      expect(out.p1!.at(-1), `nivel ${n}`).toMatchObject({ t: "result", veredicto: "correcto" });
      arb.handle("p1", { t: "despachar", seq: ++seq, t0: 0 });
    }
    expect(arb.outcome).toMatchObject({ phase: "fin", winner: "A" });
  });
});

describe("Maestro de placa: fontanería", () => {
  it("la placa Técnico sigue siendo Técnico; el bot resuelve los 3 niveles solo con lo que ve y gana; el start lleva modo maestro y 210 s", { timeout: 120_000 }, () => {
    expect(generarPartida(4, "placa", "tecnico").map((p) => p.zonas[0]!.ej!)).toMatchObject([{ modo: "tecnico" }, { modo: "tecnico" }, { modo: "tecnico" }]);
    expect(generarPartida(4, "placa", "maestro").map((p) => p.zonas[0]!.ej!)).toMatchObject([{ modo: "maestro" }, { modo: "maestro" }, { modo: "maestro" }]);
    const out: Record<string, ServerMsg[]> = { p1: [], p2: [] };
    const arb = new Arbiter((peer, m) => out[peer]!.push(m), { now: () => 0, ejercicios: true, mecanica: "placa", modo: "maestro", semilla: 9, countdownMs: 0 });
    arb.handle("p1", { t: "hello", alias: "ana", version: PROTOCOL_VERSION });
    arb.handle("p2", { t: "hello", alias: "beto", version: PROTOCOL_VERSION });
    arb.handle("p1", { t: "ready" }); arb.handle("p2", { t: "ready" }); arb.tick();
    expect(out.p1!.find((x) => x.t === "start")).toMatchObject({ modo: "maestro", podLimiteMs: 210_000 });
    let seq = 0;
    for (let n = 0; n < 3; n++) {
      const ult = [...out.p1!].reverse().find((x) => x.t === "start" || x.t === "despachado" || x.t === "result") as { pod: PodView };
      const z = ult.pod.zonas[0]!;
      expect(JSON.stringify(z.reto)).not.toMatch(/secreto|buenas|solucion/);
      arb.handle("p1", { t: "test", seq: ++seq, t0: 0, zone: z.zona, pieza: `${Bot.answer(z)}#${seq}` });
      expect(out.p1!.at(-1), `nivel ${n}`).toMatchObject({ t: "result", veredicto: "correcto" });
      arb.handle("p1", { t: "despachar", seq: ++seq, t0: 0 });
    }
    expect(arb.outcome).toMatchObject({ phase: "fin", winner: "A" });
  });
});
