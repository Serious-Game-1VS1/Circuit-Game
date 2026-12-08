import { afterEach, describe, expect, it, vi } from "vitest";
import { Arbiter, MEJORAS_DUELO, REVANCHA_PAUSA_MS, SABOTAJE_LIMPIOS_DUELO, type ArbiterOptions } from "../src/arbiter/arbiter.js";
import { partidaDe } from "../src/docente/registro.js";
import { generarOleada } from "../src/engine/generador.js";
import { evaluar, jugadas } from "../src/engine/pods.js";
import type { PodView, ServerMsg } from "../src/protocol.js";
import { eventoAceptable } from "../src/transport/photon.js";
import { hostRoom } from "../src/transport/room.js";
import type { SalaPublica, Transport } from "../src/transport/transport.js";
import { vigilar } from "../src/vigilar.js";
import { PROTOCOL_VERSION } from "../src/protocol";

/** Pod de 1 zona de LED con alguna opción que falle sin quemar (mismo criterio que sabotaje.test.ts). */
function podLed(semilla: number, numero: number) {
  for (let k = 0; ; k++) { const p = generarOleada(semilla + k, 1, 1 + (numero % 3)); const z = p.zonas[0]!; if (z.circuito === "led" && z.opciones.some((o) => ["poco", "demasiado"].includes(evaluar(z, o)))) return { ...p, numero }; }
}

function partida(opts: ArbiterOptions = {}, pods = 12) {
  let t = 0;
  const out: { to: string; m: ServerMsg }[] = [];
  const arb = new Arbiter((to, m) => out.push({ to, m }), { now: () => t, semilla: 7, pods: Array.from({ length: pods }, (_, i) => podLed(7, i + 1)), ...opts });
  const sent = (to: string) => out.filter((o) => o.to === to).map((o) => o.m);
  const all = <K extends ServerMsg["t"]>(to: string, k: K) => sent(to).filter((m) => m.t === k) as Extract<ServerMsg, { t: K }>[];
  const last = <K extends ServerMsg["t"]>(to: string, k: K) => all(to, k).at(-1);
  const pod = (peer: string): PodView => sent(peer).flatMap((m) => (m.t === "start" || m.t === "result" || m.t === "despachado" ? [m.pod] : [])).at(-1)!;
  let seq = 0;
  const probar = (peer: string, mal: boolean) => {
    for (const z of pod(peer).zonas) {
      if (z.reparada) continue;
      const op = jugadas(z).find((p) => (mal ? ["poco", "demasiado"].includes(evaluar(z, p)) : evaluar(z, p) === "correcto"))!;
      arb.handle(peer, { t: "test", seq: ++seq, t0: 0, zone: z.zona, pieza: op });
    }
  };
  const limpio = (peer: string) => { for (let i = 0; i < 3; i++) probar(peer, false); arb.handle(peer, { t: "despachar", seq: ++seq, t0: 0 }); return last(peer, "despachado")!; };
  const sucio = (peer: string) => { probar(peer, true); t += 10_000; return limpio(peer); };
  const jugar = () => {
    arb.handle("p1", { t: "hello", alias: "ana", version: PROTOCOL_VERSION }); arb.handle("p2", { t: "hello", alias: "beto", version: PROTOCOL_VERSION });
    arb.handle("p1", { t: "ready" }); arb.handle("p2", { t: "ready" });
    t += 3000; arb.tick();
  };
  return { arb, out, sent, all, last, pod, probar, limpio, sucio, jugar, avanza: (ms: number) => { t += ms; arb.tick(); } };
}

describe("mejoras en duelo: apagadas por defecto (regresión)", () => {
  it("sin el interruptor no hay ofertas, `elegir-mejora` se ignora sin respuesta y el sabotaje sigue a 3 pods", () => {
    const g = partida();
    g.jugar();
    expect(g.last("p1", "start")).not.toHaveProperty("sabotajeLimpios");
    g.limpio("p1"); g.limpio("p2"); g.limpio("p1"); g.limpio("p2");
    const antes = g.out.length;
    g.arb.handle("p1", { t: "elegir-mejora", id: "escudo", seq: 9 });
    expect(g.out.length).toBe(antes);
    expect(g.all("p1", "mejora-oferta")).toHaveLength(0);
    expect(g.limpio("p1").enviado).toBeDefined(); // 3.er limpio
  });
});

describe("mejoras en duelo: oferta, validación y efectos", () => {
  const on = () => { const g = partida({ mejorasDuelo: true }); g.jugar(); return g; };

  it("al 2.º pod limpio el árbitro ofrece 2 mejoras distintas del catálogo; el start anuncia el cupo de limpios", () => {
    const g = on();
    expect(g.last("p1", "start")).toMatchObject({ sabotajeLimpios: SABOTAJE_LIMPIOS_DUELO });
    g.limpio("p1");
    expect(g.all("p1", "mejora-oferta")).toHaveLength(0); // con 1 limpio aún no
    g.limpio("p1");
    const o = g.last("p1", "mejora-oferta")!;
    expect(o.opciones).toHaveLength(2);
    expect(new Set(o.opciones).size).toBe(2);
    for (const m of o.opciones) expect(MEJORAS_DUELO).toContain(m);
    expect(g.all("p2", "mejora-oferta")).toHaveLength(0); // la oferta es solo del que despachó
  });

  it("rechaza elegir sin oferta, una no ofrecida, ids hostiles y la doble elección", () => {
    const g = on();
    g.arb.handle("p1", { t: "elegir-mejora", id: "escudo", seq: 1 });
    expect(g.last("p1", "reject")).toMatchObject({ seq: 1, reason: "mejora no válida" });
    g.limpio("p1"); g.limpio("p1");
    const [a] = g.last("p1", "mejora-oferta")!.opciones;
    const fuera = MEJORAS_DUELO.find((m) => !g.last("p1", "mejora-oferta")!.opciones.includes(m))!;
    for (const id of [fuera, "doble", "__proto__", 3, null, {}, ["escudo"]]) {
      g.arb.handle("p1", { t: "elegir-mejora", id, seq: 2 });
      expect(g.last("p1", "reject")).toMatchObject({ seq: 2, reason: "mejora no válida" });
    }
    expect(g.all("p1", "mejora-activa")).toHaveLength(0);
    g.arb.handle("p1", { t: "elegir-mejora", id: a, seq: 3 });
    expect(g.last("p1", "mejora-activa")).toEqual({ t: "mejora-activa", id: a });
    g.arb.handle("p1", { t: "elegir-mejora", id: a, seq: 4 });
    expect(g.last("p1", "reject")).toMatchObject({ seq: 4, detalle: "No hay ninguna mejora para elegir ahora." });
  });

  it("un pod con fallos no da oferta, ni siquiera yendo por detrás del rival (ya no hay remontada: solo el ciclo de limpios)", () => {
    const g = on();
    g.sucio("p1");
    expect(g.all("p1", "mejora-oferta")).toHaveLength(0);
    g.limpio("p1"); g.limpio("p1"); // A va 3-0
    g.sucio("p2"); // B despacha con fallos y va por detrás
    expect(g.all("p2", "mejora-oferta")).toHaveLength(0);
  });

  it("Enfriamiento corto reduce a la mitad la espera de un fallo durante ese pod y caduca al despachar", () => {
    const g = on();
    let id: string | undefined;
    // Las ofertas salen de la semilla: se despacha limpio hasta que salga «enfriamiento».
    for (let i = 0; i < 8 && !id; i++) { g.limpio("p1"); g.limpio("p2"); if (g.last("p1", "mejora-oferta")?.opciones.includes("enfriamiento")) id = "enfriamiento"; }
    expect(id).toBe("enfriamiento");
    g.arb.handle("p1", { t: "elegir-mejora", id });
    g.avanza(25_000); // sin el bono de racha ni sabotajes de por medio
    g.probar("p1", true);
    const r = g.last("p1", "result")!;
    expect(r.veredicto).not.toBe("correcto");
    const base = 2000 / 2; // 2 s del primer fallo, a la mitad
    expect(r.waitMs).toBeLessThanOrEqual(base);
    g.avanza(10_000);
    g.limpio("p1");
    expect(g.last("p1", "mejora-activa")).toEqual({ t: "mejora-activa", id: null });
  });

  it("Multímetro rápido: el árbitro cobra la mitad del tiempo de medir", () => {
    const g = on();
    let ok = false;
    for (let i = 0; i < 8 && !ok; i++) { g.limpio("p1"); g.limpio("p2"); ok = !!g.last("p1", "mejora-oferta")?.opciones.includes("multimetro"); }
    expect(ok).toBe(true);
    g.arb.handle("p1", { t: "elegir-mejora", id: "multimetro" });
    const z = g.pod("p1").zonas[0]!;
    g.arb.handle("p1", { t: "medir", seq: 50, t0: 0, zone: z.zona, pieza: z.opciones[0], modo: "tension", punto: "pieza" });
    expect(g.last("p1", "medida")).toMatchObject({ seq: 50, medirMs: 500 });
  });

  it("al reconectar, el start trae la oferta pendiente", () => {
    const g = on();
    g.limpio("p1"); g.limpio("p1");
    const o = g.last("p1", "mejora-oferta")!.opciones;
    g.arb.leave("p1");
    g.arb.handle("p9", { t: "hello", alias: "ana", version: PROTOCOL_VERSION });
    expect(g.last("p9", "start")).toMatchObject({ oferta: o });
  });

  it("sabotajes a los 2 pods limpios, con el tope de 3 recibidos por partida", () => {
    const g = on();
    expect(g.limpio("p1").enviado).toBeUndefined();
    g.limpio("p2");
    expect(g.limpio("p1").enviado).toBeDefined();
    for (let i = 0; i < 9; i++) { g.avanza(21_000); g.limpio("p2"); g.limpio("p1"); }
    expect(g.all("p2", "sabotaje").length).toBe(3);
    expect(g.all("p1", "sabotaje").length).toBeLessThanOrEqual(3);
  });
});

describe("revancha en la misma sala", () => {
  const LIM = 60_000;
  /** Partida real (pods del generador, semilla fija) que termina por tiempo. */
  const terminada = (opts: ArbiterOptions = {}) => {
    const g = partida({ pods: undefined, limitMs: LIM, revanchaMs: 60_000, ...opts });
    g.jugar();
    g.avanza(LIM);
    expect(g.arb.phase).toBe("fin");
    return g;
  };

  it("apagada por defecto: sin revancha-estado y `revancha` se ignora", () => {
    const g = terminada({ revanchaMs: undefined });
    g.arb.handle("p1", { t: "revancha" }); g.arb.handle("p2", { t: "revancha" });
    g.avanza(5000);
    expect(g.all("p1", "revancha-estado")).toHaveLength(0);
    expect(g.arb.phase).toBe("fin");
    expect(g.arb.revanchaHasta).toBe(0);
  });

  it("ambos aceptan: misma sala, mismas estaciones, semilla y pods nuevos, marcador a cero y reloj completo", () => {
    const g = terminada();
    expect(g.last("p1", "revancha-estado")).toEqual({ t: "revancha-estado", aceptan: [], restanteMs: 60_000 });
    const semilla = g.arb.semilla, pods = JSON.stringify(g.arb.pods);
    g.arb.handle("p1", { t: "revancha" });
    expect(g.last("p2", "revancha-estado")).toMatchObject({ aceptan: ["A"] });
    g.arb.handle("p1", { t: "revancha", si: false });
    expect(g.last("p2", "revancha-estado")).toMatchObject({ aceptan: [] });
    g.arb.handle("p1", { t: "revancha", si: true }); g.arb.handle("p2", { t: "revancha" });
    expect(g.arb.phase).toBe("fin"); // pausa mínima tras el End
    g.avanza(REVANCHA_PAUSA_MS);
    expect(g.arb.phase).toBe("cuenta");
    expect(g.arb.ronda).toBe(1);
    expect(g.arb.semilla).not.toBe(semilla);
    expect(JSON.stringify(g.arb.pods)).not.toBe(pods);
    expect(g.arb.outcome).toBeUndefined();
    expect(g.last("p1", "countdown")).toEqual({ t: "countdown", n: 3 });
    g.avanza(3000);
    expect(g.arb.phase).toBe("jugando");
    expect(g.last("p1", "start")).toMatchObject({ despachados: 0, restanteMs: LIM });
    expect(g.last("p2", "welcome")).toMatchObject({ station: "B" });
    g.avanza(LIM);
    expect(g.arb.phase).toBe("fin"); // el límite de tiempo vale en cada ronda
    expect(g.arb.outcome!.score).toMatchObject({ A: { despachados: 0 }, B: { despachados: 0 } });
  });

  it("solo uno acepta: la ventana se agota, se avisa con restanteMs 0 y ya no se puede aceptar", () => {
    const g = terminada();
    g.arb.handle("p1", { t: "revancha" });
    g.avanza(60_000);
    expect(g.last("p1", "revancha-estado")).toEqual({ t: "revancha-estado", aceptan: [], restanteMs: 0 });
    expect(g.arb.revanchaHasta).toBe(0);
    g.arb.handle("p1", { t: "revancha" }); g.arb.handle("p2", { t: "revancha" });
    g.avanza(5000);
    expect(g.arb.phase).toBe("fin");
  });

  it("si uno se va, el otro lo ve sin conexión; si vuelve a tiempo con su alias, puede aceptar", () => {
    const g = terminada();
    g.arb.handle("p2", { t: "revancha" });
    g.arb.leave("p2");
    expect(g.last("p1", "rival")).toMatchObject({ alias: "beto", estado: "sin-conexion" });
    g.arb.handle("p1", { t: "revancha" });
    g.avanza(REVANCHA_PAUSA_MS);
    expect(g.arb.phase).toBe("fin"); // falta B (se fue: su aceptación se borró)
    g.arb.handle("p3", { t: "hello", alias: "beto", version: PROTOCOL_VERSION });
    expect(g.last("p3", "welcome")).toMatchObject({ station: "B" });
    expect(g.last("p3", "end")).toBeDefined();
    expect(g.last("p3", "revancha-estado")).toMatchObject({ aceptan: ["A"] });
    g.arb.handle("p3", { t: "revancha" });
    expect(g.arb.phase).toBe("cuenta");
    g.avanza(3000);
    expect(g.last("p3", "start")).toBeDefined();
  });

  it("abandono: sin revancha", () => {
    const g = partida({ revanchaMs: 60_000 });
    g.jugar();
    g.arb.handle("p1", { t: "abandonar" });
    expect(g.arb.phase).toBe("fin");
    expect(g.arb.revanchaHasta).toBe(0);
    expect(g.all("p2", "revancha-estado")).toHaveLength(0);
  });

  it("mensajes hostiles o desconocidos en todas las fases no rompen nada (fuzz breve)", () => {
    const g = partida({ revanchaMs: 60_000, mejorasDuelo: true, pods: undefined, limitMs: LIM });
    const basura: unknown[] = [null, 1, "x", [], {}, { t: 5 }, { t: "revancha", si: "si" }, { t: "revancha", si: 0 }, { t: "elegir-mejora" }, { t: "elegir-mejora", id: { toString: () => "escudo" } },
      { t: "mejora-oferta", opciones: ["escudo"] }, { t: "revancha-estado", aceptan: ["A", "B"] }, { t: "start" }, { t: "__proto__" }, { t: "despachar", seq: "a" }];
    const lanzar = () => { for (const m of basura) for (const p of ["p1", "p2", "intruso"]) g.arb.handle(p, m); };
    lanzar(); g.jugar(); lanzar();
    expect(g.arb.phase).toBe("jugando");
    g.avanza(LIM); lanzar(); g.avanza(1000);
    expect(g.arb.phase).toBe("fin"); // `si` no booleano no cuenta como aceptar
    expect(g.all("p1", "mejora-activa")).toHaveLength(0);
  });
});

describe("serve: vigilar guarda cada partida y mantiene la sala durante la revancha", () => {
  afterEach(() => { vi.useRealTimers(); });

  it("dos partidas en la misma sala: dos registros con id distinto y un solo cierre al agotarse la ventana", () => {
    vi.useFakeTimers({ now: Date.UTC(2026, 10, 14, 10) });
    const arb = new Arbiter(() => {}, { now: Date.now, semilla: 7, limitMs: 60_000, revanchaMs: 60_000 });
    const ids: string[] = [];
    const fin = vi.fn();
    vigilar("ABC234", arb, fin, { guardar: (code, a, inicio) => ids.push(partidaDe(a, code, inicio, Date.now()).id), vivo: () => {}, borrarVivo: () => {}, ahora: Date.now });
    const paso = (ms: number) => { for (let i = 0; i < ms / 100; i++) { vi.advanceTimersByTime(100); arb.tick(); } };
    arb.handle("p1", { t: "hello", alias: "ana", version: PROTOCOL_VERSION }); arb.handle("p2", { t: "hello", alias: "beto", version: PROTOCOL_VERSION });
    arb.handle("p1", { t: "ready" }); arb.handle("p2", { t: "ready" });
    paso(3000 + 60_000 + 400);
    expect(ids).toHaveLength(1);
    arb.handle("p1", { t: "revancha" }); arb.handle("p2", { t: "revancha" });
    paso(1000 + 3000 + 60_000 + 400);
    expect(ids).toHaveLength(2);
    expect(new Set(ids).size).toBe(2);
    expect(ids[1]).toMatch(/-r1$/);
    paso(59_000);
    expect(fin).not.toHaveBeenCalled(); // la ventana de 60 s sigue abierta
    paso(1400);
    expect(fin).toHaveBeenCalledTimes(1);
  });

  it("sin revancha la sala se cierra a los 30 s del fin, como antes", () => {
    vi.useFakeTimers({ now: 0 });
    const arb = new Arbiter(() => {}, { now: Date.now, semilla: 7, limitMs: 60_000 });
    const fin = vi.fn(), guardar = vi.fn();
    vigilar("ABC234", arb, fin, { guardar, vivo: () => {}, borrarVivo: () => {}, ahora: Date.now });
    arb.handle("p1", { t: "hello", alias: "ana", version: PROTOCOL_VERSION }); arb.handle("p2", { t: "hello", alias: "beto", version: PROTOCOL_VERSION });
    arb.handle("p1", { t: "ready" }); arb.handle("p2", { t: "ready" });
    for (let i = 0; i < 640; i++) { vi.advanceTimersByTime(100); arb.tick(); }
    expect(guardar).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(29_000);
    expect(fin).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(fin).toHaveBeenCalledTimes(1);
  });

  it("durante la ventana de revancha la sala se publica como «jugando» (no ocupa el hueco de sala libre)", () => {
    vi.useFakeTimers({ now: 0 });
    const publicadas: SalaPublica[] = [];
    const t: Transport = { create: async () => {}, join: async () => {}, close: async () => {}, send: () => {}, onMessage: () => {}, publicar: (i) => publicadas.push(i) > 0 };
    const room = hostRoom(t, { now: Date.now, limitMs: 60_000, revanchaMs: 60_000 });
    t.onMessage({ t: "hello", alias: "ana", version: PROTOCOL_VERSION }, "1"); t.onMessage({ t: "hello", alias: "beto", version: PROTOCOL_VERSION }, "2");
    t.onMessage({ t: "ready" }, "1"); t.onMessage({ t: "ready" }, "2");
    vi.advanceTimersByTime(3000 + 60_000 + 200);
    expect(room.arbiter.phase).toBe("fin");
    expect(publicadas.at(-1)).toMatchObject({ jugadores: 2, estado: "jugando" });
    room.stop();
  });

  it("eventoAceptable: el anfitrión acepta a todos; un cliente, solo al anfitrión", () => {
    expect(eventoAceptable(1, 1, 2)).toBe(true);
    expect(eventoAceptable(2, 1, 1)).toBe(true);
    expect(eventoAceptable(2, 1, 3)).toBe(false);
  });
});
