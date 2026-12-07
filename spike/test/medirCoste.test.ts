import { describe, expect, it } from "vitest";
import { Arbiter, costeMedir, ESCALA_COSTE_MEDIR, MEDIR_COMPETITIVO_MS, MEDIR_MS } from "../src/arbiter/arbiter";
import { generarOleada } from "../src/engine/generador";
import type { ServerMsg } from "../src/protocol";
import { PROTOCOL_VERSION } from "../src/protocol";

/** Pods de la prueba: uno con 2+ zonas (para el reinicio al cambiar de zona; solo salen al final de la partida) y uno de 1 zona. */
const SEM = 7;
/** El nivel 1 ya no es siempre LED: se arman a mano un pod de LED y uno de 2 zonas (dos LED de zonas distintas). */
const LEDS2 = Array.from({ length: 40 }, (_, i) => generarOleada(SEM + i, 1, 1).zonas[0]!).filter((z) => z.circuito === "led");
const SEGUNDA = LEDS2.find((z) => z.zona !== LEDS2[0]!.zona)!;
const PODS = [{ numero: 1, zonas: [LEDS2[0]!, SEGUNDA] }, { numero: 2, zonas: [LEDS2[0]!] }];

/** Coste de medir: 1 s en todos los modos (práctica, tutorial, 1v1 y contra el bot) y rechaza medir antes de tiempo. */
function partida(medirMs?: number, practica = false) {
  let t = 0;
  const out: ServerMsg[] = [];
  const arb = new Arbiter((to, m) => { if (to === "p1") out.push(m); }, { now: () => t, semilla: SEM, practica, pods: PODS, ...(medirMs && { medirMs }) });
  arb.handle("p1", { t: "hello", alias: "ana", version: PROTOCOL_VERSION });
  if (!practica) { arb.handle("p2", { t: "hello", alias: "beto", version: PROTOCOL_VERSION }); arb.handle("p1", { t: "ready" }); arb.handle("p2", { t: "ready" }); t += 3000; arb.tick(); }
  const z = PODS[0]!.zonas[0]!;
  let seq = 0;
  const z2 = PODS[0]!.zonas[1];
  const medirDe = (peer: string, zz = z) => { arb.handle(peer, { t: "medir", seq: ++seq, t0: 0, zone: zz.zona, pieza: zz.opciones[0], modo: "tension", punto: "pieza" }); return out.at(-1)!; };
  const medir = () => medirDe("p1");
  return { medir, medirDe, z, z2, out, avanzar: (ms: number) => { t += ms; }, arb };
}

describe("coste de medir", () => {
  it("1000 ms en todos los modos: práctica y competitivo", () => {
    expect(MEDIR_MS).toBe(1000);
    expect(MEDIR_COMPETITIVO_MS).toBe(1000);
    expect(partida(undefined, true).arb.medirMs).toBe(1000);
    expect(partida(MEDIR_COMPETITIVO_MS).arb.medirMs).toBe(1000);
    expect(partida(MEDIR_COMPETITIVO_MS).medir()).toMatchObject({ t: "medida", medirMs: 1000 });
    expect(partida(undefined, true).medir()).toMatchObject({ t: "medida", medirMs: 1000 });
  });
  it("rechaza medir otra vez antes de que pase el coste y acepta después", () => {
    const p = partida(MEDIR_COMPETITIVO_MS);
    expect(p.medir().t).toBe("medida");
    p.avanzar(500);
    expect(p.medir()).toMatchObject({ t: "reject", reason: "el multímetro sigue midiendo" });
    p.avanzar(500);
    expect(p.medir().t).toBe("medida");
  });
  it("tolera 250 ms de red y reloj: a 750 ms ya acepta, a 700 ms no", () => {
    const p = partida(MEDIR_COMPETITIVO_MS);
    p.medir(); p.avanzar(700);
    expect(p.medir()).toMatchObject({ t: "reject" });
    p.avanzar(50); // 750 >= 1000 - 250
    expect(p.medir()).toMatchObject({ t: "medida", medirMs: 1000 });
  });
});

describe("sin escala de medir por zona", () => {
  const costes = (p: ReturnType<typeof partida>, n: number) => Array.from({ length: n }, () => { const m = p.medir() as { medirMs: number }; p.avanzar(7000); return m.medirMs; });
  it("la escala es neutra y el coste no crece en la misma zona", () => {
    expect(ESCALA_COSTE_MEDIR).toEqual([1, 1, 1]);
    expect([0, 1, 2, 3, 9].map((n) => costeMedir(1000, n))).toEqual([1000, 1000, 1000, 1000, 1000]);
    expect(costes(partida(MEDIR_COMPETITIVO_MS), 4)).toEqual([1000, 1000, 1000, 1000]);
    expect(costes(partida(undefined, true), 3)).toEqual([1000, 1000, 1000]);
  });
  it("Medida no trae proxMs en ningún modo y el coste es igual para p1 y p2", () => {
    const p = partida(MEDIR_COMPETITIVO_MS);
    expect(p.medir()).not.toHaveProperty("proxMs");
    p.avanzar(7000);
    expect(p.medirDe("p2")).toMatchObject({ medirMs: 1000 });
    expect(partida(undefined, true).medir()).not.toHaveProperty("proxMs");
  });
  it("tras reconectar el snapshot no trae medirBase ni proxMedir", () => {
    let t = 0;
    const out: ServerMsg[] = [];
    const arb = new Arbiter((to, m) => { if (to === "p1b") out.push(m); }, { now: () => t, semilla: SEM, pods: PODS, medirMs: MEDIR_COMPETITIVO_MS });
    arb.handle("p1", { t: "hello", alias: "ana", version: PROTOCOL_VERSION }); arb.handle("p2", { t: "hello", alias: "beto", version: PROTOCOL_VERSION }); arb.handle("p1", { t: "ready" }); arb.handle("p2", { t: "ready" }); t += 3000; arb.tick();
    const z = PODS[0]!.zonas[0]!;
    arb.handle("p1", { t: "medir", seq: 1, t0: 0, zone: z.zona, pieza: z.opciones[0], modo: "tension", punto: "pieza" });
    t += 1000;
    arb.handle("p1", { t: "medir", seq: 2, t0: 0, zone: z.zona, pieza: z.opciones[0], modo: "tension", punto: "pieza" });
    arb.leave("p1"); t += 1000;
    arb.handle("p1b", { t: "hello", alias: "ana", version: PROTOCOL_VERSION });
    const start = out.find((m) => m.t === "start");
    expect(start).toBeDefined();
    expect(start).not.toHaveProperty("medirBase");
    expect(start).not.toHaveProperty("proxMedir");
  });
});
