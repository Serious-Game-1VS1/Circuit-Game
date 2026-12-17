import { createHmac } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as nodo from "../src/docente/enviar.js";
import { cuerpoSupabaseP, payloadDe } from "../src/docente/payload.js";
import type { Partida } from "../src/docente/types.js";

/**
 * Constructor puro del payload (payload.ts): lo usan el árbitro (enviar.ts) y el navegador (solitario).
 * La instantánea de __snapshots__ se grabó con el enviar.ts ANTERIOR a la extracción: si cambia, se rompió la paridad.
 */
const CSV = "﻿jugador;intento;zona;piezas;resultado;tiempo_ms;quemada;pod;tiempo_pod_ms;nivel;zona_nombre;pieza_correcta;familia\r\n"
  + "A;1;0;r220;fallo;1500.4;si;1;;1;radar;r330;compuerta\r\n"
  + "A;2;0;r330;ok;4000;no;1;;1;radar;r330;compuerta\r\n"
  + "A;;;;despacho;5000;no;1;5000;1;;;\r\n"
  + "B;1;0;\"r1|r2\";ok;2000;no;1;;1;cabina;r1|r2;placa\r\n"
  + "B;2;1;x;fallo;2500;no;1;;1;sótano;y;placa\r\n"
  + "B;3;1;x;fallo;2600;no;1;;1;turbina;y;inventada\r\n";
const partida = (): Partida => ({
  id: "20261214T163010-K7Q2ZD", sala: "K7Q2ZD", sesion: "DEMO2026", nivel: 1, mecanica: "compuerta", semilla: 7, demo: false,
  inicio: "2026-12-14T16:30:10.000Z", fin: "2026-12-14T16:35:10.000Z", fase: "fin", ganador: "A", motivo: "abandono",
  jugadores: [
    { estacion: "A", alias: "ana", alumnoId: "demo-01", despachados: 3, quemadas: 1, repasar: [], podMs: [5000.6, 6000, 7000], enojados: [2] },
    { estacion: "B", alias: "beto", despachados: 1, quemadas: 0, repasar: [], podMs: [9000] },
  ],
});
const CONFIGS = [
  { modo: "completo" }, { modo: "agregado" }, { modo: "completo", formato: "supabase-p" }, { modo: "agregado", formato: "supabase-p" },
  { modo: "completo", formato: "supabase-p", v2: true },
] as const;

describe("payload.ts: constructor puro del paquete docente", () => {
  it.each(CONFIGS)("paridad con el constructor anterior: %o", (cfg) => {
    const x = payloadDe(partida(), CSV, cfg);
    expect(x).toMatchSnapshot("payload");
    expect(cuerpoSupabaseP(x)).toMatchSnapshot("cuerpo supabase-p");
    expect(cuerpoSupabaseP(x, true)).toMatchSnapshot("sin intentos");
  });

  it("agregado: ni alias ni alumnoId en el payload, ni alumno_id en el cuerpo", () => {
    const x = payloadDe(partida(), CSV, { modo: "agregado", formato: "supabase-p" });
    expect(JSON.stringify(x)).not.toMatch(/"alias"|alumnoId|beto|demo-01|pieza_correcta/);
    const { p } = cuerpoSupabaseP(x);
    expect(p.jugadores.map((j) => [j.alias, j.alumno_id])).toEqual([["A", null], ["B", null]]);
    expect(p.intentos!.every((i) => i.alumno_id === null)).toBe(true);
  });

  it("enviar.ts (Node) da lo mismo que el puro; el seudónimo HMAC lo pone quien llama", () => {
    const cfg = { modo: "agregado", sal: "s1", formato: "supabase-p" } as const;
    const anonimo = (alias: string) => createHmac("sha256", "s1").update(alias).digest("hex").slice(0, 16);
    expect(nodo.payloadDe(partida(), CSV, cfg)).toEqual(payloadDe(partida(), CSV, cfg, anonimo));
    expect(nodo.payloadDe(partida(), CSV, cfg).partida.jugadores[0]!.anonimo).toBe(anonimo("ana"));
    expect(payloadDe(partida(), CSV, cfg).partida.jugadores[0]).not.toHaveProperty("anonimo");
    const completo = payloadDe(partida(), CSV, { modo: "completo", formato: "supabase-p" });
    expect(nodo.cuerpoSupabaseP(completo)).toEqual(cuerpoSupabaseP(completo));
  });

  it("es puro: sin imports de Node ni process (corre en el navegador)", () => {
    const fuente = readFileSync(new URL("../src/docente/payload.ts", import.meta.url), "utf8");
    expect(fuente).not.toMatch(/node:|\bprocess\b|almacen/);
  });
});
