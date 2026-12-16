import { mkdtempSync, readdirSync, readFileSync, rmSync, existsSync } from "node:fs";
import { execFile } from "node:child_process";
import { createServer, type IncomingMessage, type Server } from "node:http";
import { promisify } from "node:util";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { escribirJsonAtomico } from "../src/docente/almacen.js";
import { configEnvio, cuerpoSupabaseP, FAMILIAS_VALIDAS, encolarPartida, enviarPendientes, leerCsv, payloadDe, type ConfigEnvio } from "../src/docente/enviar.js";
import { purgarVencidos } from "../src/docente/retencion.js";
import type { Partida } from "../src/docente/types.js";

const TOKEN = "tok-secreto-de-prueba-123";
const APIKEY = "clave-publicable-ficticia-456";
const RPC = "/rest/v1/rpc/registrar_partida";
const CSV = "﻿jugador;intento;zona;piezas;resultado;tiempo_ms;quemada;pod;tiempo_pod_ms;nivel;zona_nombre;pieza_correcta;familia\r\n" +
  "A;1;0;\"r=220;led\";fallo;1500;si;1;;1;radar;R330;led\r\nA;;;;despacho;9000;no;1;9000;1;;;\r\n";
const partida = (id = "20261101T100000-ABC234", inicio = "2026-11-01T10:00:00.000Z"): Partida => ({
  id, sala: "ABC234", sesion: "ABC234", nivel: 1, semilla: 424242, demo: false, inicio, fin: inicio, fase: "fin", ganador: "A", motivo: "tiempo",
  jugadores: [{ estacion: "A", alias: "Alfa", alumnoId: "al-1", despachados: 1, quemadas: 1, repasar: [{ zona: "radar", circuito: "led", fallos: 1, quemadas: 1 }], podMs: [9000] }],
});

/** API simulado: guarda por Idempotency-Key (upsert) y responde con la cola de estados programada. */
let server: Server, url: string, estados: (number | "colgar")[], recibidas: { headers: IncomingMessage["headers"]; body: unknown }[], guardadas: Map<string, unknown>;
let dir: string, logs: string[];
beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), "enviar-")); process.env.DOCENTE_DATA = dir;
  estados = []; recibidas = []; guardadas = new Map(); logs = [];
  for (const m of ["log", "error", "warn"] as const) vi.spyOn(console, m).mockImplementation((...a: unknown[]) => { logs.push(a.join(" ")); });
  server = createServer((req, res) => {
    let txt = "";
    req.on("data", (c) => (txt += c));
    req.on("end", () => {
      const st = estados.shift() ?? 200;
      if (st === "colgar") return; // simula timeout: nunca responde
      const body = JSON.parse(txt) as { schema: string; partida: { id: string } };
      recibidas.push({ headers: req.headers, body });
      if (req.url?.endsWith(RPC) && st === 200) { // imita la RPC registrar_partida de esquema.sql
        const p = (body as unknown as { payload?: { schema?: string; partida: { id: string } } }).payload;
        if (req.headers.apikey !== APIKEY || p?.schema !== "circuitsync.partida") { res.writeHead(401).end(); return; }
        const dup = guardadas.has(p.partida.id);
        guardadas.set(p.partida.id, p);
        res.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ estado: dup ? "duplicada" : "ok", id: p.partida.id }));
        return;
      }
      if (st === 200 || st === 201) {
        if (req.headers.authorization !== `Bearer ${TOKEN}` || body.schema !== "circuitsync.partida") { res.writeHead(401).end(); return; }
        guardadas.set(String(req.headers["idempotency-key"]), body); // upsert: reenviar no duplica
      }
      res.writeHead(st, { "Content-Type": "application/json" }).end(JSON.stringify({ eco: "Alfa" }));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/partidas`;
});
afterEach(async () => {
  vi.restoreAllMocks();
  for (const k of ["DOCENTE_DATA", "DOCENTE_API_URL", "DOCENTE_API_TOKEN", "DOCENTE_API_APIKEY", "DOCENTE_API_FORMATO", "DOCENTE_API_MODO", "DOCENTE_SAL"]) delete process.env[k];
  server.closeAllConnections();
  await new Promise((r) => server.close(r));
  rmSync(dir, { recursive: true, force: true });
});

const cfg = (extra: Partial<ConfigEnvio> = {}): ConfigEnvio => ({ url, token: TOKEN, modo: "completo", timeoutMs: 1000, colaMax: 500, ...extra });
const cola = () => (existsSync(join(dir, "envios")) ? readdirSync(join(dir, "envios")) : []);

describe("envío al API docente", () => {
  it("sin DOCENTE_API_URL está apagado: no escribe cola ni envía", async () => {
    expect(configEnvio({})).toBeNull();
    encolarPartida(partida(), CSV);
    expect(await enviarPendientes()).toMatchObject({ enviados: 0, pendientes: 0 });
    expect(existsSync(join(dir, "envios"))).toBe(false);
    expect(recibidas).toHaveLength(0);
  });

  it("modo por defecto agregado; completo solo si se pide", () => {
    expect(configEnvio({ DOCENTE_API_URL: url })?.modo).toBe("agregado");
    expect(configEnvio({ DOCENTE_API_URL: url, DOCENTE_API_MODO: "completo" })?.modo).toBe("completo");
  });

  it("envía con Bearer, esquema e Idempotency-Key; reenviar no duplica", async () => {
    encolarPartida(partida(), CSV, cfg(), false);
    expect(await enviarPendientes(cfg())).toMatchObject({ enviados: 1, pendientes: 0 });
    encolarPartida(partida(), CSV, cfg(), false);
    await enviarPendientes(cfg());
    expect(recibidas).toHaveLength(2);
    expect(guardadas.size).toBe(1);
    const r = recibidas[0]!;
    expect(r.headers["idempotency-key"]).toBe("20261101T100000-ABC234");
    expect(r.body).toMatchObject({ schema: "circuitsync.partida", version: 1, modo: "completo", partida: { id: "20261101T100000-ABC234", jugadores: [{ alias: "Alfa" }] } });
    expect((r.body as { intentos: unknown[] }).intentos).toEqual([
      { jugador: "A", intento: "1", zona: "0", piezas: "r=220;led", resultado: "fallo", tiempo_ms: 1500, quemada: "si", pod: 1, tiempo_pod_ms: "", nivel: 1, zona_nombre: "radar", familia: "led" },
      { jugador: "A", intento: "", zona: "", piezas: "", resultado: "despacho", tiempo_ms: 9000, quemada: "no", pod: 1, tiempo_pod_ms: "9000", nivel: 1, zona_nombre: "", familia: "" },
    ]);
    expect(cola()).toEqual([]);
  });

  it("tras 500 reintenta con retroceso y luego lo envía; 429 y timeout también se reintentan", async () => {
    estados = [500, 429, "colgar"];
    encolarPartida(partida(), CSV, cfg(), false);
    const t = 1_000_000;
    expect(await enviarPendientes(cfg(), t)).toMatchObject({ enviados: 0, pendientes: 1, proximo: t + 1000 });
    expect(await enviarPendientes(cfg(), t + 500)).toMatchObject({ pendientes: 1 }); // aún no toca
    expect(recibidas).toHaveLength(1);
    expect(await enviarPendientes(cfg(), t + 1000)).toMatchObject({ pendientes: 1, proximo: t + 1000 + 5000 }); // 429
    expect(await enviarPendientes(cfg({ timeoutMs: 200 }), t + 6000)).toMatchObject({ pendientes: 1 }); // timeout
    expect(logs.some((l) => l.includes("tiempo límite"))).toBe(true);
    expect(await enviarPendientes(cfg(), t + 10_000_000)).toMatchObject({ enviados: 1, pendientes: 0 });
    expect(guardadas.size).toBe(1);
  });

  it("la cola persiste en disco: tras un 'reinicio' se reenvía", async () => {
    server.closeAllConnections();
    await new Promise<void>((r) => server.close(() => r())); // API caído
    encolarPartida(partida(), CSV, cfg(), false);
    expect(await enviarPendientes(cfg())).toMatchObject({ pendientes: 1 });
    const enDisco = JSON.parse(readFileSync(join(dir, "envios", "20261101T100000-ABC234.json"), "utf8")) as { intentos: number };
    expect(enDisco.intentos).toBe(1);
    // "reinicio": proceso nuevo = solo queda el disco; el API vuelve
    server.listen(Number(new URL(url).port), "127.0.0.1");
    await new Promise((r) => server.once("listening", r));
    expect(await enviarPendientes(cfg(), Date.now() + 2000)).toMatchObject({ enviados: 1, pendientes: 0 });
    expect(cola()).toEqual([]);
  });

  it("4xx (400) se descarta sin reintentar y registra el motivo", async () => {
    estados = [400];
    encolarPartida(partida(), CSV, cfg(), false);
    expect(await enviarPendientes(cfg())).toMatchObject({ descartados: 1, pendientes: 0 });
    expect(cola()).toEqual([]);
    expect(logs.some((l) => l.includes("HTTP 400") && l.includes("descartado"))).toBe(true);
    expect(logs.join("\n")).not.toContain("Alfa"); // el cuerpo de la respuesta no se registra
  });

  it("límite de cola: descarta la más antigua", () => {
    for (let i = 1; i <= 4; i++) encolarPartida(partida(`20261101T10000${i}-ABC234`), CSV, cfg({ colaMax: 3 }), false);
    expect(cola()).toEqual(["20261101T100002-ABC234.json", "20261101T100003-ABC234.json", "20261101T100004-ABC234.json"]);
  });

  it("el token nunca aparece en logs ni en la cola", async () => {
    estados = [500, 400];
    encolarPartida(partida(), CSV, cfg(), false);
    await enviarPendientes(cfg());
    expect(readFileSync(join(dir, "envios", cola()[0]!), "utf8")).not.toContain(TOKEN);
    await enviarPendientes(cfg(), Date.now() + 2000);
    expect(logs.length).toBeGreaterThan(0);
    expect(logs.join("\n")).not.toContain(TOKEN);
  });

  it("el payload no lleva campos prohibidos (recorrido profundo) ni la solución", () => {
    const prohibidas = /^(solucion|semilla|seed|pieza_correcta|ip|correo|email|password|clave|contrasena|token)$/i;
    const claves = (v: unknown): string[] => (Array.isArray(v) ? v.flatMap(claves)
      : v && typeof v === "object" ? Object.entries(v).flatMap(([k, x]) => [k, ...claves(x)]) : []);
    for (const modo of ["completo", "agregado"] as const) {
      const p = payloadDe(partida(), CSV, { modo, sal: "sal" });
      expect(claves(p).filter((k) => prohibidas.test(k))).toEqual([]);
      expect(JSON.stringify(p)).not.toContain("R330"); // pieza_correcta del CSV
      expect(JSON.stringify(p)).not.toContain("424242"); // semilla
    }
  });

  it("modo agregado: sin alias ni alumnoId ni intentos; id anónimo solo con sal", () => {
    const con = payloadDe(partida(), CSV, { modo: "agregado", sal: "s1" });
    const j = con.partida.jugadores[0]!;
    expect(j.alias).toBeUndefined();
    expect(j.alumnoId).toBeUndefined();
    expect(j.anonimo).toMatch(/^[0-9a-f]{16}$/);
    expect(payloadDe(partida(), CSV, { modo: "agregado", sal: "s1" }).partida.jugadores[0]!.anonimo).toBe(j.anonimo); // estable
    expect(payloadDe(partida(), CSV, { modo: "agregado", sal: "s2" }).partida.jugadores[0]!.anonimo).not.toBe(j.anonimo);
    expect(con.intentos).toBeUndefined();
    expect(JSON.stringify(con)).not.toContain("Alfa");
    expect(payloadDe(partida(), CSV, { modo: "agregado" }).partida.jugadores[0]).not.toHaveProperty("anonimo");
  });

  it("la retención de 12 meses también purga la cola", () => {
    escribirJsonAtomico(join(dir, "envios", "vieja.json"), { payload: payloadDe(partida("vieja", "2025-01-01T00:00:00.000Z"), CSV, { modo: "completo" }), intentos: 0, proximo: 0 });
    encolarPartida(partida(), CSV, cfg(), false);
    expect(purgarVencidos(dir, new Date("2026-11-11T00:00:00Z"), 12)).toBe(1);
    expect(cola()).toEqual(["20261101T100000-ABC234.json"]);
  });

  describe("formato supabase-rpc", () => {
    const rpcCfg = (extra: Partial<ConfigEnvio> = {}) => cfg({ url: url.replace("/partidas", RPC), formato: "supabase-rpc", apikey: APIKEY, token: APIKEY, ...extra });

    it("se lee del entorno; por defecto directo", () => {
      expect(configEnvio({ DOCENTE_API_URL: url })).toMatchObject({ formato: "directo", apikey: undefined });
      expect(configEnvio({ DOCENTE_API_URL: url, DOCENTE_API_FORMATO: "supabase-rpc", DOCENTE_API_APIKEY: APIKEY }))
        .toMatchObject({ formato: "supabase-rpc", apikey: APIKEY });
    });

    it("cuerpo envuelto en { payload }, cabeceras apikey y Authorization; reenviar = duplicada y cuenta como entregado", async () => {
      encolarPartida(partida(), CSV, rpcCfg(), false);
      expect(await enviarPendientes(rpcCfg())).toMatchObject({ enviados: 1, pendientes: 0 });
      encolarPartida(partida(), CSV, rpcCfg(), false);
      expect(await enviarPendientes(rpcCfg())).toMatchObject({ enviados: 1, pendientes: 0 });
      const r = recibidas[0]!;
      expect(r.headers.apikey).toBe(APIKEY);
      expect(r.headers.authorization).toBe(`Bearer ${APIKEY}`);
      expect(r.body).toMatchObject({ payload: { schema: "circuitsync.partida", version: 1, partida: { id: "20261101T100000-ABC234" } } });
      expect(Object.keys(r.body as object)).toEqual(["payload"]);
      expect(guardadas.size).toBe(1);
      expect(logs.some((l) => l.includes("duplicada"))).toBe(true);
      expect(cola()).toEqual([]);
    });

    it("401 = error de configuración: una línea de log, sin reintento ni borrado; claves fuera de logs y cola", async () => {
      encolarPartida(partida("20261101T100001-ABC234"), CSV, rpcCfg(), false);
      encolarPartida(partida("20261101T100002-ABC234"), CSV, rpcCfg(), false);
      const mala = rpcCfg({ apikey: "otra-clave-ficticia-789" });
      expect(await enviarPendientes(mala)).toMatchObject({ enviados: 0, descartados: 0, pendientes: 2 });
      expect(recibidas).toHaveLength(1); // se detiene en la primera
      expect(logs.filter((l) => l.includes("HTTP 401"))).toHaveLength(1);
      expect(logs.join("\n")).not.toMatch(/clave-ficticia|ficticia-456/);
      const enDisco = cola().map((f) => readFileSync(join(dir, "envios", f), "utf8")).join("");
      expect(enDisco).not.toContain(APIKEY);
      expect(enDisco).not.toContain("otra-clave");
      expect(cola()).toHaveLength(2);
      // arreglada la clave (y reiniciado), se entregan las dos
      expect(await enviarPendientes(rpcCfg())).toMatchObject({ enviados: 2, pendientes: 0 });
    });

    it("probar.mjs envía una partida demo y no imprime la clave", async () => {
      const { stdout, stderr } = await promisify(execFile)(process.execPath, [fileURLToPath(new URL("../docente-supabase/probar.mjs", import.meta.url))], {
        env: { ...process.env, DOCENTE_API_URL: url.replace("/partidas", RPC), DOCENTE_API_APIKEY: APIKEY },
      });
      expect(stdout).toContain("HTTP 200");
      expect(stdout + stderr).not.toContain(APIKEY);
      const p = [...guardadas.values()][0] as { partida: { demo: unknown } };
      expect(p.partida.demo).toBe(true);
    });
  });

  it("leerCsv respeta comillas dobles escapadas", () => {
    expect(leerCsv('a;"b ""c"";d"\r\n')).toEqual([["a", 'b "c";d']]);
  });
});

describe("formato supabase-p (función del compañero registrar_partida(p))", () => {
  const H = "\uFEFFjugador;intento;zona;piezas;resultado;tiempo_ms;quemada;pod;tiempo_pod_ms;nivel;zona_nombre;pieza_correcta;familia\r\n";
  const CSV_VARIOS = H + [
    "A;1;0;\"r=220;led\";fallo;1500;si;1;;1;radar;R330;led",
    "A;2;0;R330;ok;3000;no;1;;1;radar;R330;led",
    "A;;;;despacho;3000;no;1;3000;1;;;",
    "A;3;3;perilla=5;fallo;4000;no;2;;2;reactor;perilla=7;perilla", // perilla: catálogo cargado en Supabase
    "A;4;1;cab;ok;5000;no;2;;2;cabina;x;diagnostico", // diagnóstico: también
    "B;1;2;R1;fallo;2000;no;1;;1;turbina;R2;luces",
    "B;2;9;R1;fallo;2500;no;1;;1;raro;R2;luces", // zona_nombre inválido
    "B;;;;despacho;6000;no;1;6000;1;;;",
  ].join("\r\n") + "\r\n";
  const dosJug = (extra: Partial<Partida> = {}): Partida => { const b = partida(); return { ...b, ...extra, jugadores: [b.jugadores[0]!, { ...b.jugadores[0]!, estacion: "B" as const, alias: "Beta" }] }; };

  /** Emula la función real: NOT NULL, tipos y los CHECK/FK confirmados. Devuelve las violaciones. */
  function validar(body: ReturnType<typeof cuerpoSupabaseP>): string[] {
    const err: string[] = [], { partida: pa, jugadores, intentos } = body.p as { partida: Record<string, unknown>; jugadores: Record<string, unknown>[]; intentos?: Record<string, unknown>[] };
    if (!["1", "2", "3", "mixto"].includes(pa.nivel as string)) err.push(`nivel ${String(pa.nivel)}`);
    if (!["fin", "anulada"].includes(pa.fase as string)) err.push(`fase ${String(pa.fase)}`);
    if (!["A", "B", null].includes(pa.ganador as string | null)) err.push(`ganador ${String(pa.ganador)}`);
    for (const j of jugadores) {
      if (!["A", "B"].includes(j.estacion as string)) err.push("jugador.estacion");
      if (typeof j.alias !== "string") err.push("jugador.alias");
      if (!Array.isArray(j.pod_ms) || !(j.pod_ms as unknown[]).every(Number.isInteger)) err.push("pod_ms");
    }
    const tipos: Record<string, "string" | "number" | "boolean"> = { estacion: "string", n: "number", pod: "number", nivel_pod: "number", zona: "number", zona_nombre: "string",
      familia: "string", pieza_elegida: "string", pieza_correcta: "string", resultado: "string", quemada: "boolean", t_ms: "number" };
    (intentos ?? []).forEach((i, k) => {
      for (const [c, t] of Object.entries(tipos)) {
        if (i[c] === null || i[c] === undefined) err.push(`intento ${k}: ${c} nulo`);
        else if (typeof i[c] !== t || (t === "number" && !Number.isInteger(i[c]))) err.push(`intento ${k}: ${c} tipo`);
      }
      for (const c of ["alumno_id", "medidas_previas"]) if (i[c] != null && typeof i[c] !== (c === "alumno_id" ? "string" : "number")) err.push(`intento ${k}: ${c} tipo`);
      if (!["A", "B"].includes(i.estacion as string)) err.push(`intento ${k}: estacion`);
      if (!["ok", "fallo"].includes(i.resultado as string)) err.push(`intento ${k}: resultado`);
      if (!["radar", "cabina", "turbina", "reactor"].includes(i.zona_nombre as string)) err.push(`intento ${k}: zona_nombre`);
      if (!FAMILIAS_VALIDAS.includes(i.familia as string)) err.push(`intento ${k}: familia FK`);
    });
    return err;
  }

  it("alumno_id (jugadores e intentos) solo en modo completo; sesion ausente va sesion_codigo null", () => {
    const sinClase = { ...partida(), sesion: undefined } as Partida;
    const c = cuerpoSupabaseP(payloadDe(sinClase, CSV, { modo: "completo", formato: "supabase-p" })).p, ci = c.intentos ?? [];
    expect(validar({ p: c })).toEqual([]);
    expect(c.partida.sesion_codigo).toBeNull();
    expect(c.jugadores[0]!.alumno_id).toBe("al-1");
    expect(ci.length).toBeGreaterThan(0);
    expect(ci.every((i) => i.alumno_id === "al-1")).toBe(true);
    const g = cuerpoSupabaseP(payloadDe(partida(), CSV, { modo: "agregado", sal: "s", formato: "supabase-p" })).p, gi = g.intentos ?? [];
    expect(g.jugadores[0]!.alumno_id).toBeNull();
    expect(gi.length).toBeGreaterThan(0);
    expect(gi.every((i) => i.alumno_id === null)).toBe(true);
    expect(JSON.stringify(g)).not.toContain("al-1");
  });

  it("manda { p: { partida, jugadores, intentos } } válido, sin alias en intentos ni solución", () => {
    const x = payloadDe(dosJug(), CSV_VARIOS, { modo: "agregado", sal: "s", formato: "supabase-p" });
    const body = cuerpoSupabaseP(x), { p } = body;
    expect(p.partida).toMatchObject({ id: "20261101T100000-ABC234", demo: expect.any(Boolean), nivel: expect.any(String) });
    for (const j of p.jugadores) { expect(j.alias).toBeTruthy(); expect(j.alumno_id).toBeNull(); }
    expect(validar(body)).toEqual([]);
    // Encajan: radar led (fallo, ok), reactor perilla, cabina diagnóstico y turbina luces; zona rara y despachos se omiten.
    expect(p.intentos).toEqual([
      { estacion: "A", alumno_id: null, n: 1, pod: 1, nivel_pod: 1, zona: 0, zona_nombre: "radar", familia: "led", pieza_elegida: "r=220;led", pieza_correcta: "", resultado: "fallo", quemada: true, t_ms: 1500, medidas_previas: null },
      expect.objectContaining({ estacion: "A", n: 2, resultado: "ok", quemada: false, pieza_elegida: "R330" }),
      expect.objectContaining({ estacion: "A", zona_nombre: "reactor", familia: "perilla" }),
      expect.objectContaining({ estacion: "A", zona_nombre: "cabina", familia: "diagnostico" }),
      expect.objectContaining({ estacion: "B", zona_nombre: "turbina", familia: "luces" }),
    ]);
    expect(JSON.stringify(p)).not.toMatch(/semilla|Alfa|Beta|al-1|R2|perilla=7/);
  });

  it("las 4 mecánicas del protocolo 5 son familias válidas (el árbitro manda circuito = mecánica)", () => {
    for (const m of ["compuerta", "reparacion", "voltaje", "placa"]) expect(FAMILIAS_VALIDAS).toContain(m);
  });

  it("modo completo no filtra por alias en intentos y una partida sin intentos válidos sigue siendo válida", () => {
    const body = cuerpoSupabaseP(payloadDe(partida(), H, { modo: "completo", formato: "supabase-p" }));
    expect(body.p.intentos).toEqual([]);
    expect(validar(body)).toEqual([]);
    expect(cuerpoSupabaseP(payloadDe(partida(), CSV_VARIOS, { modo: "agregado", formato: "supabase-p" }), true).p).not.toHaveProperty("intentos");
  });

  it("CSV viejo sin columna familia: no se envía ningún intento (no tumba la partida)", () => {
    const viejo = "\uFEFFjugador;intento;zona;piezas;resultado;tiempo_ms;quemada;pod;tiempo_pod_ms;nivel;zona_nombre;pieza_correcta\r\nA;1;0;R1;fallo;100;no;1;;1;radar;R2\r\n";
    expect(cuerpoSupabaseP(payloadDe(partida(), viejo, { modo: "agregado", formato: "supabase-p" })).p.intentos).toEqual([]);
  });

  it("marca abandono solo en quien se fue (el rival gana por abandono)", () => {
    const { p } = cuerpoSupabaseP(payloadDe(dosJug({ motivo: "abandono" }), CSV, { modo: "agregado", formato: "supabase-p" }));
    expect(p.jugadores.map((j) => j.abandono)).toEqual([false, true]);
  });

  it("red de seguridad: 400 con intentos reintenta una vez sin intentos y registra la degradación", async () => {
    process.env.DOCENTE_API_URL = url; process.env.DOCENTE_API_FORMATO = "supabase-p";
    estados.push(400, 204);
    encolarPartida(dosJug(), CSV_VARIOS, configEnvio(), false);
    const b = await enviarPendientes(configEnvio());
    expect(b.enviados).toBe(1);
    expect(recibidas).toHaveLength(2);
    expect((recibidas[0]!.body as { p: Record<string, unknown> }).p.intentos).toHaveLength(5);
    expect(recibidas[1]!.body).not.toHaveProperty("p.intentos");
    expect(logs.join("\n")).toMatch(/degradado/);
    expect(cola()).toEqual([]);
  });

  it("404 (URL o función no encontrada) es configuración: la partida se queda en la cola, no se descarta", async () => {
    process.env.DOCENTE_API_URL = url; process.env.DOCENTE_API_FORMATO = "supabase-p";
    estados.push(404);
    encolarPartida(dosJug(), CSV_VARIOS, configEnvio(), false);
    const b = await enviarPendientes(configEnvio());
    expect([b.enviados, b.descartados, b.pendientes]).toEqual([0, 0, 1]);
    expect(cola()).toHaveLength(1);
    expect(logs.join("\n")).toMatch(/HTTP 404, error de configuración/);
  });

  it("valores fuera de rango se fuerzan a los CHECK reales (ganador, fase, nivel, pod_ms entero)", () => {
    const rara = { ...dosJug(), ganador: "C", fase: "jugando", nivel: 9, sesion: undefined } as unknown as Partida;
    rara.jugadores[0]!.podMs = [1200.7];
    const body = cuerpoSupabaseP(payloadDe(rara, CSV_VARIOS, { modo: "agregado", formato: "supabase-p" }));
    expect(body.p.partida).toMatchObject({ ganador: null, fase: "fin", nivel: "mixto", sesion_codigo: null });
    expect(body.p.jugadores[0]!.pod_ms).toEqual([1201]);
    expect(validar(body)).toEqual([]);
  });

  it("DOCENTE_API_V2: apagado no manda `enojados`; con =1 manda la cuenta de pods perdidos", () => {
    const p = dosJug(); p.jugadores[0]!.enojados = [2, 5];
    expect(configEnvio({ DOCENTE_API_URL: url })?.v2).toBe(false);
    expect(configEnvio({ DOCENTE_API_URL: url, DOCENTE_API_V2: "1" })?.v2).toBe(true);
    const sin = cuerpoSupabaseP(payloadDe(p, CSV, { modo: "agregado", formato: "supabase-p" }));
    expect(sin.p.jugadores.some((j) => "enojados" in j)).toBe(false);
    const con = cuerpoSupabaseP(payloadDe(p, CSV, { modo: "agregado", formato: "supabase-p", v2: true }));
    expect(con.p.jugadores.map((j) => j.enojados)).toEqual([2, 0]);
    expect(con.p.jugadores[0]!.repasar).toEqual(p.jugadores[0]!.repasar);
  });

  it("si el 400 persiste sin intentos se descarta; 401 no se reintenta sin intentos", async () => {
    process.env.DOCENTE_API_URL = url; process.env.DOCENTE_API_FORMATO = "supabase-p";
    estados.push(400, 400);
    encolarPartida(dosJug(), CSV_VARIOS, configEnvio(), false);
    expect((await enviarPendientes(configEnvio())).descartados).toBe(1);
    estados.length = 0; recibidas.length = 0; estados.push(401);
    encolarPartida(dosJug(), CSV_VARIOS, configEnvio(), false);
    await enviarPendientes(configEnvio());
    expect(recibidas).toHaveLength(1);
  });
});
