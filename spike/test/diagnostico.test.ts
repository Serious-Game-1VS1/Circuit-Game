import { createHash } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { Arbiter } from "../src/arbiter/arbiter";
import { DIAGNOSTICO_POR_DEFECTO, diagnosticoPorDefecto, esDiag, generar, generarOleada, mulberry32, podsRival, sortearDiagnostico, validarPartida, type Pod, type ZonaPod } from "../src/engine/generador";
import { PRESUPUESTO_MEDIDAS, averiasPosibles, minMedidas, pruebasDiag, sintoma, type ZonaDiag } from "../src/engine/diagnostico";
import { medir } from "../src/engine/medir";
import type { ServerMsg } from "../src/protocol";
import { PROTOCOL_VERSION } from "../src/protocol";

const huella = (x: unknown) => createHash("sha256").update(JSON.stringify(x)).digest("hex").slice(0, 16);
/** Huellas de `generar` + `podsRival` y de 12 oleadas tomadas ANTES de añadir Diagnóstico (11-nov-2026): con el interruptor apagado no deben cambiar. */
const ANTES: Record<string, string> = {
  // 13-nov: las huellas de nivel 1, 2 y mixto se recalcularon al cambiar el fusible por la perilla en el sorteo (el nivel 3 no cambió).
  // 26-nov: todas recalculadas al pasar luces e interruptor a la Placa libre y sumar el gabinete 3 (Protección) al nivel 3.
  "1/1": "5912a89b5afbade0", "1/42": "98c79db9182faa54", "1/777": "19f4a074809b81f1", "1/20261112": "600500a528c211d4", "1/4294967295": "a6d600d35018e006", "2/1": "e1e16cbfdd76139d", "2/42": "72db9e4371810894", "2/777": "bb42e735349708c3", "2/20261112": "3de10841a751a5a4", "2/4294967295": "834969b0e62959f0", "3/1": "fbb8cd2b0c43d427", "3/42": "3a428697285898e6", "3/777": "7d85e901ec7b50a1", "3/20261112": "68717f48e5dd663e", "3/4294967295": "dfed2a25d49b3803", "mixto/1": "6a8b087073a0c994", "mixto/42": "4a0295555f8016c1", "mixto/777": "e8f412adda332294", "mixto/20261112": "5edff9d13f71aba0", "mixto/4294967295": "693cf1c7fdda85e8", "oleadas1/3": "345875332ae415ea", "oleadas1/99": "1f868c66c8249f6d", "oleadas2/3": "456567c0a7f75a7f", "oleadas2/99": "54e702889b8d3803",
};
const PERFILES = [1, 2, 3, "mixto"] as const;

afterEach(() => { delete process.env.CIRCUITSYNC_DIAGNOSTICO; delete process.env.CIRCUITSYNC_SIN_DIAGNOSTICO; });

describe("Diagnóstico: interruptor y sorteo", () => {
  it("apagado (por defecto y con false) da EXACTAMENTE los pods de antes", () => {
    for (const k of Object.keys(ANTES)) {
      const [p, s] = k.split("/"), sem = Number(s);
      if (p!.startsWith("oleadas")) {
        const n = Number(p!.slice(7)) as 1 | 2;
        expect(huella(Array.from({ length: 12 }, (_, i) => generarOleada(sem, n, i + 1, false))), k).toBe(ANTES[k]);
        expect(huella(Array.from({ length: 12 }, (_, i) => generarOleada(sem, n, i + 1))), k).toBe(ANTES[k]);
      } else {
        const perfil = p === "mixto" ? "mixto" : (Number(p) as 1 | 2 | 3), a = generar(sem, perfil, false, false);
        expect(huella([a, podsRival(a, sem, perfil)]), k).toBe(ANTES[k]);
        expect(huella([generar(sem, perfil), podsRival(generar(sem, perfil), sem, perfil)]), k).toBe(ANTES[k]);
      }
    }
  });

  it("variables de entorno: CIRCUITSYNC_DIAGNOSTICO=1 la enciende y CIRCUITSYNC_SIN_DIAGNOSTICO=1 la apaga siempre", () => {
    expect(diagnosticoPorDefecto()).toBe(DIAGNOSTICO_POR_DEFECTO);
    process.env.CIRCUITSYNC_DIAGNOSTICO = "1";
    expect(diagnosticoPorDefecto()).toBe(true);
    expect(new Arbiter(() => {}, { semilla: 5, nivel: 2 }).pods.flatMap((p) => p.zonas).filter(esDiag)).toHaveLength(1);
    process.env.CIRCUITSYNC_SIN_DIAGNOSTICO = "1";
    expect(diagnosticoPorDefecto()).toBe(false);
    expect(new Arbiter(() => {}, { semilla: 5, nivel: 2, diagnostico: true }).diagnostico).toBe(true); // el argumento manda
  });

  it("encendido: una sola zona Diagnóstico en el pod 4 o 5; pods 1-3 intactos; el rival la tiene en el mismo pod con iguales piezas y avería", () => {
    for (const perfil of PERFILES) for (let s = 0; s < 150; s++) {
      const off = generar(s, perfil, false, false), on = generar(s, perfil, false, true);
      expect(validarPartida(on, perfil, false, true), `${perfil}/${s}`).toBeNull();
      expect(JSON.stringify(on.slice(0, 3))).toBe(JSON.stringify(off.slice(0, 3)));
      const i = on.findIndex((p) => p.zonas.some(esDiag)), za = on[i]!.zonas.find(esDiag)!;
      expect(i).toBeGreaterThanOrEqual(3);
      const b = podsRival(on, s, perfil), zb = b.flatMap((q) => q.zonas).find(esDiag)!; // casi siempre en el mismo pod (validar-sorteos lo cuenta)
      expect(validarPartida(b, perfil, false, true)).toBeNull();
      expect([zb.cadena!.length, zb.averia]).toEqual([za.cadena!.length, za.averia]);
      expect(JSON.stringify(generar(s, perfil, false, true))).toBe(JSON.stringify(on)); // determinista: misma semilla, mismos pods
    }
  });

  it("lecturas = ley de Ohm y la pieza se deduce con ≤ 3 medidas frente a todas las averías con el mismo síntoma", () => {
    const lee = (h: ZonaDiag, p: { modo: "tension" | "continuidad"; punto: string }) => JSON.stringify(medir({ circuito: "diagnostico", ...h }, "ninguna", p.modo, p.punto));
    for (let s = 0; s < 300; s++) {
      const z = sortearDiagnostico(mulberry32(s), 1) as ZonaPod & ZonaDiag;
      const hs = averiasPosibles(z).filter((h) => sintoma(h) === sintoma(z));
      expect(new Set(hs.map((h) => h.muerta)).size).toBeGreaterThan(1); // hay que medir
      expect(minMedidas(hs, pruebasDiag(z.cadena.length), lee, PRESUPUESTO_MEDIDAS)).toBeLessThanOrEqual(PRESUPUESTO_MEDIDAS);
      if (z.averia !== "abierto") {
        const I = (z.volts - 2) / (z.cadena.reduce((a, p, j) => a + (j + 1 === z.muerta ? (z.averia === "corto" ? 0 : z.real!) : p.startsWith("r") ? Number(p.slice(1)) : 0), 0) + 0.5);
        z.cadena.forEach((p, j) => {
          const v = (medir(z, "ninguna", "tension", `t${j + 1}`) as { voltios: number }).voltios;
          const R = j + 1 === z.muerta ? (z.averia === "corto" ? 0 : z.real!) : p.startsWith("r") ? Number(p.slice(1)) : 0;
          expect(v).toBeCloseTo(p === "led" && j + 1 !== z.muerta ? 2 : I * R, 1);
        });
      } else {
        expect(medir(z, "ninguna", "tension", `t${z.muerta}`)).toMatchObject({ tension: "toda", voltios: z.volts });
        expect(medir(z, "ninguna", "continuidad", `t${z.muerta}`)).toMatchObject({ pasa: false });
      }
      if (z.averia === "corto") expect(medir(z, "ninguna", "continuidad", `t${z.muerta}`)).toMatchObject({ pasa: true, ohmios: 0 });
    }
  });
});

/** Partida de un pod con una sola zona Diagnóstico (práctica o duelo). */
function partida(practica: boolean, semilla = 3) {
  const z = sortearDiagnostico(mulberry32(semilla), 1);
  const pods: Pod[] = [{ numero: 1, zonas: [z] }];
  let t = 0, seq = 0;
  const out: ServerMsg[] = [];
  const arb = new Arbiter((to, m) => { if (to === "p1") out.push(m); }, { now: () => t, practica, pods, semilla });
  arb.handle("p1", { t: "hello", alias: "ana", version: PROTOCOL_VERSION });
  if (!practica) { arb.handle("p2", { t: "hello", alias: "beto", version: PROTOCOL_VERSION }); arb.handle("p1", { t: "ready" }); arb.handle("p2", { t: "ready" }); t += 3000; arb.tick(); }
  const marcar = (k: number, extra = {}) => { arb.handle("p1", { t: "test", seq: ++seq, t0: 0, zone: z.zona, pieza: `marcar:${k}`, ...extra }); return out.at(-1)!; };
  const medirEn = (k: number, modo = "tension") => { arb.handle("p1", { t: "medir", seq: ++seq, t0: 0, zone: z.zona, pieza: "ninguna", modo, punto: `t${k}` }); return out.at(-1)!; };
  return { z, arb, out, marcar, medirEn, avanzar: (ms: number) => { t += ms; } };
}

describe("Diagnóstico en el árbitro", () => {
  it("marcar una sana: «mal» con enfriamiento 2 s y luego 4 s, sin quemar; marcar la averiada repara y revela la avería", () => {
    const p = partida(true), sanas = p.z.cadena!.map((_, i) => i + 1).filter((k) => k !== p.z.muerta);
    expect(p.marcar(sanas[0]!)).toMatchObject({ t: "result", veredicto: "mal", waitMs: 2000 });
    expect(p.marcar(sanas[1]!)).toMatchObject({ t: "reject", reason: "enfriamiento" });
    p.avanzar(2000);
    expect(p.marcar(sanas[1]!)).toMatchObject({ t: "result", veredicto: "mal", waitMs: 4000 });
    p.avanzar(4000);
    const r = p.marcar(p.z.muerta!) as Extract<ServerMsg, { t: "result" }>;
    expect(r).toMatchObject({ veredicto: "correcto", waitMs: 0 });
    expect(r.pod.zonas[0]).toMatchObject({ reparada: true, averia: p.z.averia });
    expect(p.marcar(p.z.muerta!)).toMatchObject({ t: "reject", reason: "zona no válida" });
    expect(p.arb.toCsv().split("\r\n").filter(Boolean)).toHaveLength(1); // práctica: sin intentos en el CSV
  });

  it("la solución no viaja: ni `muerta`, `real` ni `solucion` en ningún mensaje, y `averia` solo tras repararla", () => {
    const p = partida(false);
    const start = p.out.find((m) => m.t === "start") as Extract<ServerMsg, { t: "start" }>;
    const zv = start.pod.zonas[0]!;
    expect(zv).toMatchObject({ circuito: "diagnostico", cadena: p.z.cadena, opciones: p.z.opciones, enunciado: p.z.enunciado, medidasRestantes: PRESUPUESTO_MEDIDAS, reparada: false });
    expect(zv.averia).toBeUndefined();
    for (let k = 1; k <= 3; k++) { p.medirEn(k, k % 2 ? "tension" : "continuidad"); p.avanzar(1000); }
    const todo = JSON.stringify(p.out);
    for (const clave of ['"muerta"', '"real"', '"solucion"', '"trampas"', '"semilla"']) expect(todo).not.toContain(clave);
  });

  it("medir: «ninguna» en tensión y continuidad, 1 s por medida, 3 por zona y luego «sin medidas»; la Medida no nombra la pieza", () => {
    const p = partida(false);
    const m1 = p.medirEn(1);
    expect(m1).toMatchObject({ t: "medida", modo: "tension", punto: "t1", medirMs: 1000, restantes: 2 });
    expect(Object.keys(m1).every((k) => ["t", "seq", "t0", "zona", "modo", "punto", "medirMs", "restantes", "tension", "fraccion", "voltios", "dial", "pasa", "ohmios"].includes(k))).toBe(true);
    expect(p.medirEn(2)).toMatchObject({ t: "reject", reason: "el multímetro sigue midiendo" });
    p.avanzar(1000);
    expect(p.medirEn(2, "continuidad")).toMatchObject({ t: "medida", restantes: 1 });
    p.avanzar(1000);
    expect(p.medirEn(3)).toMatchObject({ t: "medida", restantes: 0 });
    p.avanzar(1000);
    expect(p.medirEn(1)).toMatchObject({ t: "reject", reason: "sin medidas" });
    expect(p.medirEn(9)).toMatchObject({ t: "reject" });
  });

  it("CSV y «Qué repasar» registran la familia diagnostico; un campo extra en el mensaje no rompe nada", () => {
    const p = partida(false), mala = p.z.muerta === 1 ? 2 : 1;
    expect(p.marcar(mala, { extra: "campo aditivo", ohms: 5 })).toMatchObject({ t: "result", veredicto: "mal" });
    p.avanzar(2000);
    p.marcar(p.z.muerta!, { otro: [1, 2] });
    p.arb.handle("p1", { t: "despachar", seq: 99, t0: 0, sobra: true });
    const csv = p.arb.toCsv();
    expect(csv).toContain(`diagnostico=marcar:${mala};fallo`);
    expect(csv).toContain(`diagnostico=marcar:${p.z.muerta};ok`);
    expect(csv).toContain(`;marcar:${p.z.muerta};diagnostico\r\n`); // pieza_correcta (solo en el CSV del servidor)
    const end = p.out.find((m) => m.t === "end") as Extract<ServerMsg, { t: "end" }>;
    expect(end.carrera?.A?.repasar).toMatchObject([{ zona: p.z.nombre, circuito: "diagnostico", fallos: 1, quemadas: 0 }]); // `pods` (aditivo) no se compara
  });

  it("reconexión: la zona conserva medidas gastadas y reparación", () => {
    const p = partida(false);
    p.medirEn(1); p.avanzar(1000);
    const snap = (m: ServerMsg[]) => m.filter((x) => x.t === "start").at(-1) as Extract<ServerMsg, { t: "start" }>;
    expect(snap(p.out).pod.zonas[0]!.medidasRestantes).toBe(PRESUPUESTO_MEDIDAS); // el de inicio
    p.arb.leave("p1");
    p.arb.handle("p1", { t: "hello", alias: "ana", version: PROTOCOL_VERSION });
    expect(snap(p.out).pod.zonas[0]).toMatchObject({ medidasRestantes: PRESUPUESTO_MEDIDAS - 1, reparada: false });
    p.marcar(p.z.muerta!);
    p.arb.leave("p1");
    p.arb.handle("p1", { t: "hello", alias: "ana", version: PROTOCOL_VERSION });
    expect(snap(p.out).pod.zonas[0]).toMatchObject({ reparada: true, averia: p.z.averia });
  });
});
