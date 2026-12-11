/** Placa MAESTRO (placaMaestro.ts; boceto propuestas/BOCETO-PLACA-MAESTRO.html): averías, avería oculta, encargo con ficha, «no tocar lo bueno», medidas cobradas, bot. */
import { describe, expect, it } from "vitest";
import { Arbiter, PISTA_MS } from "../src/arbiter/arbiter.js";
import {
  autonomia, BOT_PLACA_MAESTRO, candidatos, evaluarEjercicio, factorBotTecnico, fallaFicha, ipila, LIMITE_PLACA_MAESTRO_MS, limiteTecnicoMs, MEDIDA_EXTRA_MS, MEDIDAS_MAESTRO,
  MODOS_MOTOR, OCULTA, pistaMaestro, revisarMaestro, visto, type EjPlaca,
} from "../src/engine/ejercicios/index.js";
import { generarPartida } from "../src/engine/sorteoEjercicios.js";
import { CAP_F, capF, codificar, decodificar, ENTRADA, FILAS_NAVE, fotoNave, tipoDe, valorDe, type Montaje3 } from "../src/engine/placa3.js";
import { PROTOCOL_VERSION, type PodView, type ServerMsg } from "../src/protocol.js";

const SEMILLAS = Array.from({ length: 64 }, (_, i) => i * 37 + 1);
const cache = new Map<number, { ej: EjPlaca; sol: string }[]>();
const partida = (s: number) => cache.get(s) ?? cache.set(s, generarPartida(s, "placa", "maestro").map((p) => ({ ej: p.zonas[0]!.ej as EjPlaca, sol: p.zonas[0]!.solucion }))).get(s)!;
const mont = (e: EjPlaca, c: string) => decodificar(c.split("!")[0]!, e.opciones, FILAS_NAVE)!;
const jugar = (e: EjPlaca, m: Montaje3) => evaluarEjercicio(e, `${codificar(m)}!S:int:1`);
const conId = (m: Montaje3, t: string, id: string): Montaje3 => ({ ...m, piezas: m.piezas.map((p) => (tipoDe(p.id) === t ? { ...p, id } : p)) });
const V = [0.95, 1, 1.05];

describe("placa Maestro: motor (capF e ipila)", () => {
  it("la capacidad sale del id sin cambiar la de siempre; la pila dice su corriente", () => {
    expect([capF("C:4700uF:1"), capF(), capF("C:raro:1")]).toEqual([CAP_F, CAP_F, CAP_F]);
    expect(capF("C:10000uF:1")).toBe(0.01);
    const { ej, sol } = partida(1)[0]!, m = mont(ej, sol), f = fotoNave(m, ej.volts);
    expect(f.ipila).toBeGreaterThan(0.2);
    expect(fotoNave(m, ej.volts, { sinPila: true }).ipila).toBe(0);
  });
  it("modo, límites y bot", () => {
    expect(MODOS_MOTOR.placa).toContain("maestro");
    expect(LIMITE_PLACA_MAESTRO_MS).toEqual([210_000, 240_000, 240_000]);
    const ps = partida(1);
    expect(ps.map(({ ej }) => [limiteTecnicoMs(visto(ej)), factorBotTecnico(visto(ej))])).toEqual(LIMITE_PLACA_MAESTRO_MS.map((l) => [l, BOT_PLACA_MAESTRO]));
  });
});

describe("placa Maestro: sorteo (64 semillas)", () => {
  it("3 niveles; la nave como llega falla, la solución aprueba; lo secreto no viaja; el bot tiene una jugada que aprueba y otras que fallan", { timeout: 600_000 }, () => {
    for (const s of SEMILLAS) {
      const ps = partida(s);
      expect(ps.map(({ ej }) => [ej.nivel, ej.modo, ej.plantilla, ej.incidentes, ej.medidas, ej.averias, !!ej.ficha, !!ej.secreto])).toEqual([
        [0, "maestro", "tormenta", ["tormenta"], MEDIDAS_MAESTRO[0], 2, false, true], [1, "maestro", "tormenta", ["tormenta"], MEDIDAS_MAESTRO[1], 2, false, true], [2, "maestro", "tormenta", ["tormenta"], MEDIDAS_MAESTRO[2], 0, true, false]]);
      expect(new Set(ps.map(({ ej }) => ej.volts)).size).toBe(1);
      ps.forEach(({ ej, sol }, n) => {
        const msg = `semilla ${s} nivel ${n}`;
        expect(evaluarEjercicio(ej, `${sol}#3`), msg).toBe("correcto");
        expect(evaluarEjercicio(ej, `${ej.base}!S:int:1`), msg).not.toBe("correcto");
        const vis = visto(ej) as EjPlaca;
        expect("secreto" in vis || "solucion" in vis, msg).toBe(false);
        const v = candidatos(vis).map((c) => evaluarEjercicio(ej, c));
        expect(v, msg).toContain("correcto");
        expect(v.some((x) => x !== "correcto"), msg).toBe(true);
        expect(candidatos(vis), msg).toContain(sol);
      });
      // N1: las dos averías se ven con la nave normal; N2: una es oculta
      expect(ps[1]!.ej.secreto!.averias[0], `semilla ${s}`).toMatch(/fusibleGrande|diodoPuenteado/);
      expect(ps[0]!.ej.secreto!.averias.some((a) => a === "fusibleGrande" || a === "diodoPuenteado")).toBe(false);
    }
    for (const s of SEMILLAS.slice(0, 6)) expect(generarPartida(s, "placa", "maestro")).toEqual(generarPartida(s, "placa", "maestro"));
  });
});

describe("placa Maestro: juicio", () => {
  const ps = partida(SEMILLAS[3]!);
  it("N1-N2: tocar una pieza buena no aprueba aunque la nave funcione (piezaBuena)", () => {
    for (const { ej, sol } of ps.slice(0, 2)) {
      const m = mont(ej, sol), girado: Montaje3 = { ...m, piezas: m.piezas.map((p) => (tipoDe(p.id) === "S" ? { ...p, g: !p.g } : p)) };
      expect(revisarMaestro(visto(ej) as EjPlaca, girado).falla).toBeNull(); // sin el secreto (el bot, la pantalla) la nave funciona
      expect(revisarMaestro(ej, girado).falla).toBe("piezaBuena");
      expect(jugar(ej, girado)).toBe("mal");
      expect(revisarMaestro(ej, m).falla).toBeNull();
    }
  });
  it("N2: arreglar solo la avería visible no aprueba: la oculta falla en la tormenta o por el fusible", () => {
    for (const s of SEMILLAS.slice(0, 16)) {
      const { ej, sol } = partida(s)[1]!, m = mont(ej, sol), oculta = ej.secreto!.averias[0];
      const soloOculta: Montaje3 = oculta === "fusibleGrande"
        ? conId(m, "U", ej.opciones.filter((o) => tipoDe(o) === "U").sort((a, b) => Number(valorDe(b)) - Number(valorDe(a)))[0]!)
        : { piezas: m.piezas.filter((p) => tipoDe(p.id) !== "D"), cables: [...m.cables, [...ENTRADA[1].puente] as [string, string]] };
      expect(fotoNave(soloOculta, ej.volts).corto, `semilla ${s}`).toBe(false);
      expect(revisarMaestro(ej, soloOculta).falla, `semilla ${s} ${oculta}`).toMatch(oculta === "fusibleGrande" ? /^fusibleGrande$/ : OCULTA);
    }
  });
  it("N3: la ficha (pila, apagón con capacitores ±20 % y pila ±5 %, un solo capacitor, fusible del motor nuevo)", () => {
    for (const s of SEMILLAS.slice(0, 16)) {
      const { ej, sol } = partida(s)[2]!, f = ej.ficha!, v = ej.volts, m = mont(ej, sol), base = mont(ej, ej.base), msg = `semilla ${s}`;
      expect(revisarMaestro(ej, base).falla, msg).toBe("pila");
      expect(ipila(m, v)).toBeLessThanOrEqual(f.imax);
      for (const k of V) {
        expect(fallaFicha(m, v * k, f), msg).toBeNull();
        expect(fallaFicha(conId(m, "C", "C:8000uF:1"), v * k, f), `${msg}: 10000 µF −20 %`).toBeNull();
        expect(fallaFicha(conId(m, "C", "C:5640uF:1"), v * k, f), `${msg}: 4700 µF +20 %`).toBe("aguante");
      }
      expect(revisarMaestro(ej, conId(m, "C", "C:4700uF:1")).falla, msg).toBe("aguante");
      const dos: Montaje3 = { ...m, piezas: [...m.piezas, { id: "C:2200uF:1", f: 10, c: 9, g: false }] };
      expect(fallaFicha(dos, v, f)).toBe("dosCap");
      // motor chico con el fusible de antes (el del motor grande): la regla del fusible menor
      const uViejo = mont(ej, ej.base).piezas.find((p) => tipoDe(p.id) === "U")!.id;
      expect(revisarMaestro(ej, conId(m, "U", uViejo)).falla, msg).toBe("fusibleGrande");
      // con más pila el LED dura más (el sorteo lo usa para mirar solo los extremos)
      const a = V.map((k) => autonomia(m, v * k));
      expect(a[0]! <= a[1]! && a[1]! <= a[2]!, `${msg}: ${a}`).toBe(true);
    }
  });
  it("formas inválidas → null; interruptor abierto → mal", () => {
    const { ej, sol } = ps[0]!;
    for (const p of ["basura", "|!S:otro:1", `${sol},S:int:1`, "R:999:1@0,0"]) expect(evaluarEjercicio(ej, p), p).toBeNull();
    expect(evaluarEjercicio(ej, sol.split("!")[0]!)).toBe("mal");
  });
  it("pistas: 3 por nivel, sin nombrar la pieza averiada; el N3 da las cuentas", () => {
    const [n1, , n3] = ps.map((x) => x.ej) as [EjPlaca, EjPlaca, EjPlaca];
    const p1 = [1, 2, 3].map((k) => pistaMaestro(visto(n1) as EjPlaca, mont(n1, n1.base), k, "ledPoco"));
    expect(p1[0]).toMatch(/EMERGENCIA/);
    for (const t of p1) expect(t).not.toMatch(/(diodo|capacitor|resistencia|cable) (está|al revés|averiad)/i);
    expect(pistaMaestro(visto(n3) as EjPlaca, mont(n3, n3.base), 2, null)).toMatch(/R × C/);
  });
});

describe("placa Maestro: el árbitro cobra las medidas de más y las pistas", () => {
  const partidaArb = (practica = false) => {
    const out: Record<string, ServerMsg[]> = { p1: [], p2: [] };
    const arb = new Arbiter((peer, m) => out[peer]!.push(m), { now: () => 0, ejercicios: true, mecanica: "placa", modo: "maestro", semilla: 5, countdownMs: 0, practica });
    arb.handle("p1", { t: "hello", alias: "ana", version: PROTOCOL_VERSION });
    if (!practica) arb.handle("p2", { t: "hello", alias: "beto", version: PROTOCOL_VERSION });
    arb.handle("p1", { t: "ready" }); if (!practica) arb.handle("p2", { t: "ready" }); arb.tick();
    return { arb, out };
  };
  it("1v1/bot: medida de más 10 s, pista 30 s; el CHECK fallido no multa (eso es del Maestro de compuerta)", { timeout: 60_000 }, () => {
    const { out, arb } = partidaArb();
    const st = out.p1!.find((x) => x.t === "start") as { modo: string; podLimiteMs: number; pod: PodView };
    expect([st.modo, st.podLimiteMs, arb.modo]).toEqual(["maestro", LIMITE_PLACA_MAESTRO_MS[0], "maestro"]);
    arb.handle("p1", { t: "pista", seq: 1, t0: 0, medida: true });
    expect(out.p1!.at(-1)).toMatchObject({ t: "pista-cobrada", multaMs: MEDIDA_EXTRA_MS, podRestanteMs: LIMITE_PLACA_MAESTRO_MS[0] - MEDIDA_EXTRA_MS });
    arb.handle("p1", { t: "pista", seq: 2, t0: 0 });
    expect(out.p1!.at(-1)).toMatchObject({ t: "pista-cobrada", multaMs: PISTA_MS, podRestanteMs: LIMITE_PLACA_MAESTRO_MS[0] - MEDIDA_EXTRA_MS - PISTA_MS });
    arb.handle("p1", { t: "test", seq: 3, t0: 0, zone: st.pod.zonas[0]!.zona, pieza: "|!S:int:1#3" });
    expect(out.p1!.at(-1)).toMatchObject({ t: "result", veredicto: "mal" });
  });
  it("la medida de más solo existe en la placa Maestro: en Experto se cobra como pista", () => {
    const out: ServerMsg[] = [];
    const arb = new Arbiter((_p, m) => out.push(m), { now: () => 0, ejercicios: true, mecanica: "placa", modo: "experto", semilla: 5, countdownMs: 0, practica: true });
    arb.handle("p1", { t: "hello", alias: "ana", version: PROTOCOL_VERSION }); arb.handle("p1", { t: "ready" }); arb.tick();
    arb.handle("p1", { t: "pista", seq: 1, t0: 0, medida: true });
    expect(out.at(-1)).toMatchObject({ t: "pista-cobrada", multaMs: PISTA_MS });
  });
});
