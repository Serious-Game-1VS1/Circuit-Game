import { describe, expect, it } from "vitest";
import FAMILIAS from "../src/engine/familias.json";
import { COBERTURA, fam, familias, generar, nivelDePod, presupuesto, validarFamilias, validarPartida } from "../src/engine/generador.js";
import { medir } from "../src/engine/medir.js";
import { evaluar, jugadas } from "../src/engine/pods.js";
import { Arbiter } from "../src/arbiter/arbiter.js";
import type { ServerMsg } from "../src/protocol.js";
import { PROTOCOL_VERSION } from "../src/protocol";

const inv = { circuito: "invertido", volts: 9 } as const;
const abi = { circuito: "abierto", volts: 9 } as const;

describe("LED invertido y circuito abierto (siguen en el motor; desde el bloque 5 ya no se sortean: los sustituye la cadena)", () => {
  it("solo una pieza es correcta; la otra no enciende el LED", () => {
    expect([evaluar(inv, "directa"), evaluar(inv, "inversa")]).toEqual(["correcto", "poco"]);
    expect([evaluar(abi, "empalmar"), evaluar(abi, "dejar")]).toEqual(["correcto", "poco"]);
  });

  it("el multímetro los diagnostica", () => {
    // LED al revés: no conduce y queda toda la batería sobre él; derecho, solo cae su tensión directa.
    // (La continuidad de un LED depende de la polaridad de las puntas, así que no sirve para distinguirlos.)
    expect(medir(inv, "inversa", "tension", "carga1")).toMatchObject({ tension: "toda" });
    expect(medir(inv, "directa", "tension", "carga1")).toMatchObject({ tension: "parte" });
    // Circuito abierto: el hueco no conduce y tiene toda la tensión; empalmado, conduce y no tiene tensión.
    expect(medir(abi, "ninguna", "continuidad", "pieza")).toEqual({ pasa: false }); // cable roto de fábrica: no pasa (sin dial)
    expect(medir(abi, "dejar", "tension", "pieza")).toMatchObject({ tension: "toda" });
    expect(medir(inv, "ninguna", "continuidad", "carga1")).toEqual({ pasa: false }); // LED girado de fábrica
    expect(medir(abi, "empalmar", "tension", "pieza")).toMatchObject({ tension: "nada" });
  });

  it("las familias vienen de familias.json y el generador las sortea en los pods 4 y 5 (la cadena reemplaza a invertido/abierto)", () => {
    expect(familias(0, 2, true)).toEqual(["led", "cadena", "combinar"]);
    expect(familias(0, 2, false)).toEqual(["led"]);
    expect(COBERTURA[2]).toEqual(expect.arrayContaining(["cadena"]));
    expect(COBERTURA[2]).not.toContain("invertido");
    const vistas = new Set<string>();
    for (let s = 0; s < 200; s++) {
      const pods = generar(s, 2);
      pods.slice(0, 3).forEach((p) => p.zonas.forEach((z) => expect(["invertido", "abierto", "cadena"]).not.toContain(z.circuito)));
      pods.slice(3).forEach((p) => p.zonas.forEach((z) => vistas.add(fam(z))));
    }
    expect([...vistas]).toEqual(expect.arrayContaining(["led", "cadena", "interruptor"])); // «interruptor» = gabinete 2 de la Placa libre
    expect([...vistas]).not.toContain("invertido");
    expect([...vistas]).not.toContain("abierto");
  });
});

describe("perfil mixto (duelo por defecto): 3 mecánicas distintas en los pods 1-3 (nivel 1) y dos pods de nivel 2", () => {
  it("pods 1-3 de nivel 1 (3 mecánicas distintas entre led, cabina, cadena y perilla); pods 4-5 con al menos 3 familias de nivel 2 distintas", () => {
    const vistas = new Set<string>();
    for (let s = 0; s < 500; s++) {
      const pods = generar(s, "mixto");
      expect(validarPartida(pods, "mixto")).toBeNull();
      expect(generar(s, "mixto")).toEqual(pods); // determinista: ambos jugadores reciben los mismos
      const m1 = pods.slice(0, 3).map((p) => p.zonas.map((z) => z.circuito));
      expect(m1.every((c) => c.length === 1 && ["led", "cabina", "cadena", "perilla"].includes(c[0]!))).toBe(true);
      expect(new Set(m1.flat()).size).toBe(3);
      pods.slice(0, 3).forEach((p) => p.zonas.forEach((z) => expect(familias(z.zona, 1, false)).toContain(z.circuito)));
      pods.slice(3).forEach((p) => p.zonas.forEach((z) => expect(familias(z.zona, 2, true)).toContain(fam(z))));
      const n2 = new Set(pods.slice(3).flatMap((p) => p.zonas.map((z) => fam(z))).filter((c) => ["luces", "interruptor", "perilla", "cadena", "combinar", "divisor", "protegido"].includes(c)));
      expect(n2.size).toBeGreaterThanOrEqual(3);
      n2.forEach((c) => vistas.add(c));
      expect(pods.slice(3).every((p) => presupuesto(p) <= 7)).toBe(true);
    }
    expect([...vistas].sort()).toEqual(["cadena", "combinar", "divisor", "interruptor", "luces", "perilla", "protegido"]);
  });

  it("validarPartida rechaza un mixto sin rampa; los niveles 1 y 2 no cambian", () => {
    expect(validarPartida(generar(3, 1), "mixto")).toMatch(/familia/);
    expect([0, 2, 3, 4].map((i) => nivelDePod("mixto", i))).toEqual([1, 1, 2, 2]);
    expect([0, 4].map((i) => nivelDePod(2, i))).toEqual([2, 2]);
  });
});

describe("validación de familias.json", () => {
  const base = JSON.parse(JSON.stringify(FAMILIAS));
  it("el archivo vigente es válido", () => expect(() => validarFamilias(base)).not.toThrow());
  it("rechaza una familia desconocida con un mensaje claro", () => {
    const d = JSON.parse(JSON.stringify(base));
    d.zonas["1"].sinCables[0] = ["plasma"];
    expect(() => validarFamilias(d)).toThrow(/familia desconocida "plasma"/);
  });
  it("rechaza una familia sin dificultad", () => {
    const d = JSON.parse(JSON.stringify(base));
    delete d.dificultad.led;
    expect(() => validarFamilias(d)).toThrow(/falta dificultad de "led"/);
  });
});

describe("nivel 2 de punta a punta en el árbitro: Probar y Despachar de cada falla", () => {
  // Cada familia: veredicto de cada pieza ofrecida (fusible 3 A y paralelo/puente con el interruptor penalizan como quemada).
  const ESPERADO: Record<string, Record<string, string>> = {
    // luces e interruptor son ahora gabinetes de la Placa libre (circuito placa3): test/gabinetes.test.ts
    perilla: {}, // 21 pasos: el veredicto de cada uno lo da `evaluar` con la batería de la zona (ver más abajo)
  };

  for (const [circuito, porPieza] of Object.entries(ESPERADO)) {
    it(`${circuito}: cada pieza da su veredicto y solo la correcta repara y deja despachar`, () => {
      const semilla = Array.from({ length: 200 }, (_, s) => s).find((s) => generar(s, 2).some((p) => p.zonas.some((z) => z.circuito === circuito)))!;
      let t = 0;
      const out: ServerMsg[] = [];
      const arb = new Arbiter((to, m) => { if (to === "p1") out.push(m); }, { now: () => t, semilla, nivel: 2 });
      arb.handle("p1", { t: "hello", alias: "ana", version: PROTOCOL_VERSION });
      arb.handle("p2", { t: "hello", alias: "beto", version: PROTOCOL_VERSION });
      arb.handle("p1", { t: "ready" });
      arb.handle("p2", { t: "ready" });
      t += 3000;
      arb.tick();
      const pod = () => out.flatMap((m) => (m.t === "start" || m.t === "result" || m.t === "despachado" ? [m.pod] : [])).at(-1)!;
      const ultimo = (k: string) => out.filter((m) => m.t === k).at(-1) as Extract<ServerMsg, { t: "result" }> & { reason: string };
      let seq = 0;
      const probar = (zona: number, pieza: string) => { arb.handle("p1", { t: "test", seq: ++seq, t0: 0, zone: zona, pieza }); return ultimo("result"); };
      // La cadena no se resuelve con lo visible (hay que medir): se repara con la zona del árbitro (test/cadena.test.ts prueba el camino del jugador).
      const reparar = () => { for (const z of pod().zonas) if (!z.reparada) { const zs = arb.pods[pod().numero - 1]!.zonas.find((x) => x.zona === z.zona)!; probar(z.zona, jugadas(zs).find((p) => evaluar(zs, p) === "correcto")!); } arb.handle("p1", { t: "despachar", seq: ++seq, t0: 0 }); };
      // Avanza con juego perfecto hasta el pod que trae la falla.
      while (!pod().zonas.some((z) => z.circuito === circuito)) reparar();
      const z = pod().zonas.find((x) => x.circuito === circuito)!;
      const zp = arb.pods[pod().numero - 1]!.zonas.find((x) => x.zona === z.zona)!;
      if (circuito === "perilla") for (const o of z.opciones) porPieza[o] = evaluar(zp, o);
      expect([...z.opciones].sort()).toEqual(Object.keys(porPieza).sort());
      for (const pieza of z.opciones.filter((p) => porPieza[p] !== "correcto")) {
        const r = probar(z.zona, pieza);
        expect(r.veredicto).toBe(porPieza[pieza]);
        expect(r.pod.zonas.find((x) => x.zona === z.zona)!.reparada).toBe(false);
        if (r.veredicto === "se quema" || r.veredicto === "corto") { expect(r.waitMs).toBe(4000); } else expect(r.waitMs).toBeGreaterThan(0);
        t += 10_000; // pasa el bloqueo
      }
      // Despachar sin reparar la zona se rechaza; con la pieza correcta, repara y despacha.
      arb.handle("p1", { t: "despachar", seq: ++seq, t0: 0 });
      expect(ultimo("reject")).toMatchObject({ reason: "faltan zonas por reparar" });
      const ok = probar(z.zona, jugadas(z).find((p) => evaluar(z, p) === "correcto")!);
      expect(ok.veredicto).toBe("correcto");
      expect(ok.pod.zonas.find((x) => x.zona === z.zona)!.reparada).toBe(true);
      const antes = out.filter((m) => m.t === "despachado").length;
      reparar();
      expect(out.filter((m) => m.t === "despachado").length + (arb.outcome ? 1 : 0)).toBeGreaterThan(antes);
    });
  }
});
