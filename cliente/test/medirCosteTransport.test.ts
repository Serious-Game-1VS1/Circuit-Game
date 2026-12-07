import { afterEach, describe, expect, it, vi } from "vitest";
import { PROTOCOL_VERSION, type PodView, type ServerMsg } from "../../spike/src/protocol";
import { ContraBotTransport } from "../src/contraBot";
import { PracticaTransport } from "../src/practica";

afterEach(() => vi.useRealTimers());

/** Conecta al jugador a un transporte real con reloj simulado, despacha los pods hasta el pod 2 «medir» (el único que mide el árbitro) y devuelve cómo medir en ella. */
async function arrancar(tr: ContraBotTransport | PracticaTransport, avanzar: (ms: number) => void) {
  const log: ServerMsg[] = [];
  let pod: PodView | undefined, seq = 0;
  tr.onMessage = (raw) => { const m = raw as ServerMsg; log.push(m); if (m.t === "start" || m.t === "despachado" || m.t === "result") pod = m.pod; };
  await tr.join();
  tr.send({ t: "hello", alias: "ana", version: PROTOCOL_VERSION });
  if (tr instanceof PracticaTransport) tr.send({ t: "ready" });
  for (let i = 0; i < 100 && !pod; i++) { avanzar(100); await Promise.resolve(); }
  while (pod!.zonas[0]!.circuito !== "medir") {
    const n = pod!.numero, z = pod!.zonas[0]!;
    tr.send({ t: "test", seq: ++seq, t0: 0, zone: z.zona, pieza: tr.arbiter.pods[n - 1]!.zonas[0]!.solucion });
    tr.send({ t: "despachar", seq: ++seq, t0: 0 });
    avanzar(100); await Promise.resolve();
    expect(pod!.numero).toBe(n + 1);
  }
  const medir = async () => { const z = pod!.zonas[0]!; tr.send({ t: "medir", seq: ++seq, t0: 0, zone: z.zona, pieza: "ninguna", modo: "tension", punto: "0~2" }); await Promise.resolve(); return log.at(-1)!; };
  return { medir };
}

async function cobra(a: Awaited<ReturnType<typeof arrancar>>, pasar: (ms: number) => Promise<void>) {
  const m1 = await a.medir();
  expect(m1).toMatchObject({ t: "medida", medirMs: 1000 });
  expect(m1).not.toHaveProperty("proxMs");
  await pasar(300);
  expect(await a.medir()).toMatchObject({ t: "reject", reason: "el multímetro sigue midiendo" });
  await pasar(800);
  expect(await a.medir()).toMatchObject({ t: "medida", medirMs: 1000 });
}

describe("Jugar solo cobra el tiempo de medir (ContraBotTransport real)", () => {
  it("1000 ms, sin proxMs, y rechaza medir antes de tiempo", async () => {
    let t = 1_000;
    const tr = new ContraBotTransport(3, 7, "facil", { now: () => t, limitMs: 1e9 });
    await cobra(await arrancar(tr, (ms) => { t += ms; tr.tick(); }), async (ms) => { t += ms; tr.tick(); await Promise.resolve(); });
    await tr.close();
  });
});

describe("Práctica (PracticaTransport real) cobra 1000 ms fijo", () => {
  it("medirMs 1000, sin proxMs, y rechaza antes de 1 s", async () => {
    vi.useFakeTimers();
    const tr = new PracticaTransport(3, 5);
    await cobra(await arrancar(tr, (ms) => { vi.advanceTimersByTime(ms); }), async (ms) => { vi.advanceTimersByTime(ms); await Promise.resolve(); });
    await tr.close();
  });
});
