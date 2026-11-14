import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { ArbiterOptions } from "../src/arbiter/arbiter.js";
import { Bot } from "../src/sim/bot.js";
import { LocalTransport, startLocalRelay } from "../src/transport/local.js";
import { createRoom, hostRoom } from "../src/transport/room.js";
import { vigilar } from "../src/vigilar.js";
import { mockSupabase } from "./registrar-partida-mock.js";

/**
 * De punta a punta, todo real menos Supabase: relé local + árbitro + vigilar (guarda y encola) + envío en segundo plano,
 * con dos jugadores simulados, contra el emulador estricto de registrar_partida (registrar-partida-mock.ts).
 * Cada caso exige que el PRIMER POST sea 204 (sin degradar a «sin intentos») y revisa las filas que quedarían en la base.
 */
let mock: Awaited<ReturnType<typeof mockSupabase>>, relay: Awaited<ReturnType<typeof startLocalRelay>>;
let dir: string;
const cwd = process.cwd();
const ENV = ["DOCENTE_API_URL", "DOCENTE_API_APIKEY", "DOCENTE_API_FORMATO", "DOCENTE_API_MODO", "DOCENTE_SAL", "DOCENTE_DATA", "DOCENTE_API_V2"];
const dormir = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

beforeAll(async () => {
  dir = mkdtempSync(join(tmpdir(), "envio-e2e-"));
  process.chdir(dir); // vigilar escribe bench-out/ en el directorio actual
  mock = await mockSupabase();
  relay = await startLocalRelay(0);
  Object.assign(process.env, { DOCENTE_API_URL: mock.url, DOCENTE_API_APIKEY: "clave-local-ficticia", DOCENTE_API_FORMATO: "supabase-p", DOCENTE_API_MODO: "agregado", DOCENTE_SAL: "sal-local", DOCENTE_DATA: join(dir, "docente") });
});
afterAll(async () => {
  // Resumen de lo que quedaría en la base (lo pide la verificación manual: npx vitest run test/envio-e2e.test.ts).
  const { partidas, partida_jugadores: pj, intentos } = mock.bd;
  console.log(["RESUMEN e2e (filas que generaría registrar_partida):",
    ...partidas.map((p) => `  partida ${String(p.id)} nivel=${String(p.nivel)} demo=${String(p.demo)} fase=${String(p.fase)} ganador=${String(p.ganador)} motivo="${String(p.motivo)}"`
      + ` | jugadores: ${pj.filter((j) => j.partida_id === p.id).map((j) => `${String(j.estacion)} desp=${String(j.despachados)} quem=${String(j.quemadas)} abandono=${String(j.abandono)} enojados=${String(j.enojados)}`).join(" ; ")}`
      + ` | intentos: ${intentos.filter((i) => i.partida_id === p.id).length} (${[...new Set(intentos.filter((i) => i.partida_id === p.id).map((i) => i.familia))].join(",")})`),
    `  POST: ${mock.posts.length} (${mock.posts.filter((x) => x.estado === 204).length} con 204) · partidas ${partidas.length} · partida_jugadores ${pj.length} · intentos ${intentos.length}`].join("\n"));
  for (const k of ENV) delete process.env[k];
  await relay.close(); await mock.close();
  process.chdir(cwd);
  rmSync(dir, { recursive: true, force: true });
});

/** Juega un duelo real y espera a que la partida llegue al mock. Devuelve sus filas. */
async function duelo(opts: ArbiterOptions, guion: (a: Bot, b: Bot) => Promise<void>) {
  const mk = () => new LocalTransport(`ws://localhost:${relay.port}`);
  const arbT = mk(), code = await createRoom(arbT);
  const host = hostRoom(arbT, { countdownMs: 300, ...opts });
  const parar = vigilar(code, host.arbiter, () => {});
  const a = new Bot(mk()), b = new Bot(mk());
  const antes = mock.posts.length;
  try {
    await a.enter(code, "Zulema"); await b.enter(code, "Wilfrido");
    a.ready(); b.ready();
    await Promise.all([a, b].map((x) => x.until((m) => m.t === "start")));
    await guion(a, b);
    for (let i = 0; i < 100 && mock.posts.length === antes; i++) await dormir(100); // vigilar sondea cada 200 ms y el envío va en segundo plano
  } finally {
    parar(); host.stop();
    await Promise.allSettled([a.t.close(), b.t.close(), arbT.close()]);
  }
  const posts = mock.posts.slice(antes);
  expect(posts.map((x) => [x.estado, x.errores])).toEqual([[204, []]]); // un solo POST, aceptado con sus intentos
  const id = posts[0]!.id;
  expect(id).toContain(code);
  return {
    partida: mock.bd.partidas.find((p) => p.id === id)!,
    jugadores: mock.bd.partida_jugadores.filter((j) => j.partida_id === id).sort((x, y) => String(x.estacion).localeCompare(String(y.estacion))),
    intentos: mock.bd.intentos.filter((i) => i.partida_id === id),
  };
}
const fin = (...bots: Bot[]) => Promise.all(bots.map((x) => x.until((m) => m.t === "end", 0, 60_000)));
/** Un intento equivocado en la primera zona del pod actual. */
async function fallar(x: Bot) {
  const z = x.pod!.zonas.find((q) => !q.reparada)!;
  const seq = x.test(z.zona, Bot.answer(await x.conocer(z), (v) => v !== "correcto"));
  await x.until((m) => (m.t === "result" || m.t === "reject") && m.seq === seq);
}

describe("e2e: árbitro real → envío → registrar_partida emulada", () => {
  it("demo de cableado (mixto, 5 pods, perilla en el pod 3): partida completa con ganador, demo=true", async () => {
    const r = await duelo({ demo: "cableado", nivel: "mixto", semilla: 7, limitMs: 300_000 }, async (a, b) => {
      await fallar(b);
      await a.playUntil(5);
      await fin(a, b);
    });
    expect(r.partida).toMatchObject({ nivel: "mixto", demo: true, fase: "fin", ganador: "A", motivo: "5 pods despachados", sesion_codigo: null });
    expect(r.jugadores).toMatchObject([{ estacion: "A", despachados: 5, abandono: false, alumno_id: null, enojados: 0 }, { estacion: "B", despachados: 0, abandono: false }]);
    for (const j of r.jugadores) expect(j.alias).toMatch(/^[0-9a-f]{16}$/); // modo agregado: nunca el alias real
    expect((r.jugadores[0]!.pod_ms as number[])).toHaveLength(5);
    expect(r.intentos.filter((i) => i.familia === "perilla" && i.pod === 3 && i.zona_nombre === "reactor" && i.resultado === "ok")).toHaveLength(1);
    expect(r.intentos.some((i) => i.estacion === "B" && i.resultado === "fallo")).toBe(true);
    expect(r.intentos.every((i) => i.pieza_correcta === "" && i.alumno_id === null)).toBe(true); // la solución y el alumno no salen
    expect(JSON.stringify(mock.posts.at(-1)!.cuerpo)).not.toMatch(/Zulema|Wilfrido|semilla/);
  }, 60_000);

  it("nivel mixto sin demo: intentos de diagnóstico, demo=false", async () => {
    const r = await duelo({ nivel: "mixto", semilla: 11, diagnostico: true, podLimitMs: 0 }, async (a, b) => { await a.playUntil(5); await fin(a, b); });
    expect(r.partida).toMatchObject({ nivel: "mixto", demo: false, fase: "fin", ganador: "A" });
    expect(r.intentos.filter((i) => i.familia === "diagnostico" && i.resultado === "ok")).toHaveLength(1);
    expect(r.intentos.map((i) => i.n)).toEqual(r.intentos.map((_, k) => k + 1)); // solo juega A: n correlativo
  }, 90_000);

  it("empate por tiempo: ganador null", async () => {
    const r = await duelo({ nivel: 1, limitMs: 500, podLimitMs: 0 }, async (a, b) => { await fin(a, b); });
    expect(r.partida).toMatchObject({ nivel: "1", fase: "fin", ganador: null, motivo: "tiempo" });
    expect(r.jugadores.map((j) => [j.despachados, j.pod_ms, j.abandono])).toEqual([[0, [], false], [0, [], false]]);
    expect(r.intentos).toEqual([]);
  }, 30_000);

  it("abandono: gana el rival y solo quien se fue queda marcado", async () => {
    const r = await duelo({ nivel: 2 }, async (a, b) => { await a.playUntil(1); b.t.send({ t: "abandonar" }); await fin(a); });
    expect(r.partida).toMatchObject({ nivel: "2", fase: "fin", ganador: "A", motivo: "abandono" });
    expect(r.jugadores.map((j) => j.abandono)).toEqual([false, true]);
  }, 30_000);

  it("partida anulada (ambos sin conexión): fase anulada, ganador null, con los intentos jugados", async () => {
    const r = await duelo({ nivel: 3, reconnectMs: 300 }, async (a, b) => { await fallar(a); await Promise.all([a.t.close(), b.t.close()]); });
    expect(r.partida).toMatchObject({ nivel: "3", fase: "anulada", ganador: null });
    expect(r.jugadores).toHaveLength(2);
    expect(r.intentos).toHaveLength(1);
  }, 30_000);

  it("pods que se agotan (enojados): se registran; con DOCENTE_API_V2=1 viaja la cuenta de enojados", async () => {
    process.env.DOCENTE_API_V2 = "1";
    try {
      const r = await duelo({ demo: "cableado", nivel: "mixto", semilla: 7, podLimitMs: 250 }, async (a, b) => { await fallar(a); await fin(a, b); });
      expect(r.partida).toMatchObject({ demo: true, fase: "fin", ganador: null, motivo: "5 pods despachados" }); // todos perdidos: nadie gana por llegar primero
      expect(r.jugadores.map((j) => [j.despachados, j.enojados, (j.pod_ms as number[]).length])).toEqual([[5, 5, 5], [4, 4, 4]]); // A agota su 5.º pod primero y ahí termina la partida
      expect(Array.isArray(r.jugadores[0]!.repasar)).toBe(true);
      expect(r.intentos).toHaveLength(1);
    } finally { delete process.env.DOCENTE_API_V2; }
  }, 30_000);

  it("sin DOCENTE_API_V2 el cuerpo no lleva `enojados`; la cola queda vacía tras los envíos", () => {
    const sinV2 = mock.posts.slice(0, -1).flatMap((x) => (x.cuerpo as { p: { jugadores: object[] } }).p.jugadores);
    expect(sinV2.length).toBeGreaterThan(0);
    expect(sinV2.every((j) => !("enojados" in j))).toBe(true);
    expect(readdirSync(join(dir, "docente", "envios"))).toEqual([]);
  });
});
