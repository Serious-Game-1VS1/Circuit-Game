import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Transport } from "../../spike/src/transport/transport";
import { Arbiter } from "../../spike/src/arbiter/arbiter";
import { guardarMiClase, miClase, salirDeClase, type MiClase } from "../src/clase";
import { jugadasBot, veredicto, type ContraBotTransport } from "../src/contraBot";
import { vaciarCola, type PaqueteSolo } from "../src/envioSolo";
import { Net } from "../src/net";
import { CLAVE_SUPABASE, URL_SUPABASE } from "../src/supabase";

/** Solitario contra el bot → docente. Todo con `fetch` y `localStorage` simulados: nada sale a la red. */
const CLAVE = "circuitsync.envioSolo";
const ANA: MiClase = { codigo: "DEMO2026", alumnoId: "demo-01", nombre: "Ana P." };
const sinRed: Transport = { onMessage: () => {}, create: async () => {}, join: async () => {}, send: () => {}, close: async () => {} };
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status });

let disco: Map<string, string>;
let fetchFalso: ReturnType<typeof vi.fn<(url: string, init: RequestInit) => Promise<Response>>>;
const cola = () => JSON.parse(disco.get(CLAVE) ?? "[]") as PaqueteSolo[];
const enviado = (i = 0) => (JSON.parse(fetchFalso.mock.calls[i]![1].body as string) as PaqueteSolo).p;

beforeEach(() => {
  disco = new Map();
  vi.stubGlobal("localStorage", { getItem: (k: string) => disco.get(k) ?? null, setItem: (k: string, v: string) => void disco.set(k, v), removeItem: (k: string) => void disco.delete(k) });
  fetchFalso = vi.fn(async () => json({ ok: true }));
  vi.stubGlobal("fetch", fetchFalso);
  vi.useFakeTimers();
  salirDeClase();
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const handle = Arbiter.prototype.handle; // el original, antes de cualquier espía
/** Una partida entera contra el bot (el alumno prueba una pieza y luego no hace nada: el bot termina o se acaba el tiempo). */
async function jugar(clase: MiClase | null) {
  if (clase) guardarMiClase(clase);
  const hellos: Record<string, unknown>[] = [];
  Arbiter.prototype.handle = handle; // segunda partida de la misma prueba: sin espía sobre espía
  vi.spyOn(Arbiter.prototype, "handle").mockImplementation(function (this: Arbiter, peer: string, m: unknown) {
    if ((m as { t?: string })?.t === "hello") hellos.push({ peer, ...(m as object) });
    return handle.call(this, peer, m);
  });
  const net = new Net(sinRed);
  await net.jugarSolo("pepa", "compuerta", "facil");
  const bot = (net as unknown as { transport: ContraBotTransport }).transport;
  await vi.advanceTimersByTimeAsync(5000);
  expect(net.estado.fase).toBe("taller");
  const z = net.estado.pod!.zonas[0]!;
  expect(z.reto?.tipo).toBe("compuerta");
  net.probar(z.zona, `${jugadasBot(z).find((j) => veredicto(z, j) !== "correcto")!}#1`); // un fallo del alumno
  for (let i = 0; i < 60 && !net.estado.end; i++) await vi.advanceTimersByTimeAsync(30_000);
  expect(net.estado.end).toBeTruthy();
  await vaciarCola(); // espera al envío que disparó el End
  return { net, bot, hello: hellos.find((h) => h.peer === "yo")! };
}

describe("solitario contra el bot → docente", () => {
  it("con clase: el hello lleva la clase y el alumno; al terminar hace un POST con solo el asiento A y la cola queda vacía", async () => {
    const { net, bot, hello } = await jugar(ANA);
    expect(hello).toMatchObject({ sesion: "DEMO2026", alumnoId: "demo-01" });
    expect(fetchFalso).toHaveBeenCalledTimes(1);
    const [url, init] = fetchFalso.mock.calls[0]!;
    expect(url === `${URL_SUPABASE}/rest/v1/rpc/registrar_partida_solo`).toBe(true);
    expect(init.method).toBe("POST");
    const h = init.headers as Record<string, string>; // en booleano: un fallo no imprime la clave
    expect([h.apikey === CLAVE_SUPABASE, h.Authorization === `Bearer ${CLAVE_SUPABASE}`]).toEqual([true, true]);
    const p = enviado();
    expect(p.partida).toMatchObject({ sesion_codigo: "DEMO2026", origen: "bot", demo: false, fase: "fin", mecanica: "compuerta", nivel: "1" });
    expect(p.partida.sala).toMatch(/^SOLO-[A-Z2-9]{6}$/);
    expect(p.partida.sala.length).toBeLessThanOrEqual(16);
    expect(p.partida.id).toMatch(/^\d{8}T\d{6}-[A-Z2-9]{6}$/);
    expect(p.partida.id.endsWith(p.partida.sala.slice(5))).toBe(true);
    expect(p.jugadores).toHaveLength(1);
    expect(p.jugadores[0]).toMatchObject({ estacion: "A", alias: "Ana P.", alumno_id: "demo-01", abandono: false });
    // el bot jugó (tiene filas en el CSV del árbitro) pero no sale: ni su asiento, ni sus intentos, ni su alias
    expect(bot.arbiter.toCsv()).toMatch(/^B;/m);
    expect(p.intentos).toMatchObject([{ estacion: "A", n: 1, pod: 1, resultado: "fallo", familia: "compuerta", zona_nombre: "radar" }]);
    expect(p.jugadores[0]!.enojados).toBeGreaterThan(0); // pods perdidos por tiempo
    expect(p.intentos!.every((i) => i.estacion === "A" && i.alumno_id === "demo-01" && i.pieza_correcta === "")).toBe(true);
    expect(JSON.stringify(p)).not.toMatch(/"estacion":"B"|Bot|semilla|pepa/);
    expect(cola()).toEqual([]);
    expect(net.estado.end).toBeTruthy(); // el final de la partida sigue ahí
  });

  it("duplicado: también sale de la cola", async () => {
    fetchFalso.mockImplementation(async () => json({ ok: true, duplicado: true }));
    await jugar(ANA);
    expect(fetchFalso).toHaveBeenCalledTimes(1);
    expect(cola()).toEqual([]);
  });

  it("sin clase: no hay fetch ni cola, y el hello no lleva clase", async () => {
    const { hello } = await jugar(null);
    expect(hello).not.toHaveProperty("sesion");
    expect(fetchFalso).not.toHaveBeenCalled();
    expect(disco.has(CLAVE)).toBe(false);
  });

  it("alias libre (no está en la lista): alumno_id null", async () => {
    const { hello } = await jugar({ codigo: "DEMO2026", nombre: "Zorro" });
    expect(hello).toMatchObject({ sesion: "DEMO2026" });
    expect(hello).not.toHaveProperty("alumnoId");
    expect(enviado().jugadores).toMatchObject([{ estacion: "A", alias: "Zorro", alumno_id: null }]);
    expect(enviado().intentos!.every((i) => i.alumno_id === null)).toBe(true);
  });

  it("alumnoId de más de 16 caracteres o con símbolos: entra como alias libre, sin romper la partida", async () => {
    for (const alumnoId of ["a".repeat(17), "ana pérez"]) {
      guardarMiClase({ ...ANA, alumnoId });
      expect(miClase()).toEqual({ codigo: "DEMO2026", nombre: "Ana P." });
      expect(JSON.parse(disco.get("circuitsync.claseDocente")!)).not.toHaveProperty("alumnoId");
    }
    guardarMiClase({ ...ANA, alumnoId: "a".repeat(16) });
    expect(miClase()!.alumnoId).toBe("a".repeat(16));
    const { hello } = await jugar({ ...ANA, alumnoId: "x".repeat(40) });
    expect(hello).not.toHaveProperty("alumnoId");
    expect(enviado().jugadores[0]).toMatchObject({ alias: "Ana P.", alumno_id: null });
  });

  it("404 (la función aún no existe) y red caída: a la cola; se reintenta al arrancar y al terminar otra partida", async () => {
    fetchFalso.mockImplementation(async () => json({ message: "no existe la función" }, 404));
    await jugar(ANA);
    expect(cola()).toHaveLength(1);
    const id = cola()[0]!.p.partida.id;
    fetchFalso.mockRejectedValue(new TypeError("Failed to fetch"));
    await vaciarCola(); // como al arrancar, sin red
    expect(cola().map((x) => x.p.partida.id)).toEqual([id]);
    await jugar(ANA); // otra partida, sigue sin red: se detiene en la primera y quedan las dos
    expect(cola()).toHaveLength(2);
    fetchFalso.mockClear();
    fetchFalso.mockImplementation(async () => json({ ok: true }));
    await vaciarCola();
    expect(fetchFalso).toHaveBeenCalledTimes(2);
    expect(enviado(0).partida.id).toBe(id); // la más vieja primero
    expect(cola()).toEqual([]);
  });

  it("sin respuesta en 4 s: corta y queda en la cola", async () => {
    fetchFalso.mockImplementation((_u, init) => new Promise((_, no) => init.signal!.addEventListener("abort", () => no(new DOMException("abort", "AbortError")))));
    disco.set(CLAVE, JSON.stringify([{ p: { partida: { id: "20261214T163010-AAAAAA" } } }]));
    const fin = vaciarCola();
    await vi.advanceTimersByTimeAsync(4100);
    await fin;
    expect(cola()).toHaveLength(1);
  });

  it("{ ok: false } o un 4xx que no es 404: se descarta con un aviso sin datos del alumno", async () => {
    const aviso = vi.spyOn(console, "warn").mockImplementation(() => {});
    fetchFalso.mockImplementation(async () => json({ ok: false, error: "clase_cerrada" }));
    await jugar(ANA);
    expect(cola()).toEqual([]);
    fetchFalso.mockImplementation(async () => json({ message: "Ana P. demo-01" }, 400));
    await jugar(ANA);
    expect(cola()).toEqual([]);
    expect(aviso.mock.calls.map((c) => c.join(" "))).toEqual(["envío solitario: rechazado (clase_cerrada), descartado", "envío solitario: rechazado (HTTP 400), descartado"]);
  });

  it("la cola guarda como mucho 20: se van las más viejas", async () => {
    fetchFalso.mockImplementation(async () => json({}, 404));
    disco.set(CLAVE, JSON.stringify(Array.from({ length: 20 }, (_, i) => ({ p: { partida: { id: `vieja-${i}` } } }))));
    await jugar(ANA);
    expect(cola()).toHaveLength(20);
    expect(cola()[0]!.p.partida.id).toBe("vieja-1");
    expect(cola()[19]!.p.partida.sala).toMatch(/^SOLO-/);
  });

  it("salir antes del final: no se envía nada (limitación conocida)", async () => {
    guardarMiClase(ANA);
    const net = new Net(sinRed);
    await net.jugarSolo("pepa", "compuerta", "facil");
    await vi.advanceTimersByTimeAsync(5000);
    await net.abandonar();
    await vi.advanceTimersByTimeAsync(600_000);
    expect(fetchFalso).not.toHaveBeenCalled();
    expect(disco.has(CLAVE)).toBe(false);
  });
});
