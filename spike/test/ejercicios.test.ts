/** Ejercicios de la partida: sorteo, juez, medidas de la linterna y que lo secreto no viaje. */
import { describe, expect, it } from "vitest";
import { Arbiter } from "../src/arbiter/arbiter";
import { candidatos, evaluarEjercicio, medirLinterna, mA, VERDE_MIN, visto, zonaLuz, type Ejercicio } from "../src/engine/ejercicios";
import { mulberry32 } from "../src/engine/generador";
import { generarEjercicios, RUTA_EJERCICIOS, sorteaEjercicio } from "../src/engine/sorteoEjercicios";
import type { ServerMsg } from "../src/protocol";

const NIVELES = [1, 2, 3, "mixto"] as const;
const linterna = (falla: "fusible" | "resistencia" | "valor" | "luz" | "al_reves" | "cable"): Ejercicio => ({ tipo: "linterna", v: 9, r: 470, falla, repuestos: [470, 4700, 47] });

describe("sorteo", () => {
  it("2000 partidas: 5 pods en la ruta del nivel, todas resolubles y deterministas", () => {
    for (const nivel of NIVELES) for (let s = 1; s <= 500; s++) {
      const pods = generarEjercicios(s, nivel);
      expect(pods.map((p) => p.zonas[0]!.circuito)).toEqual(RUTA_EJERCICIOS[nivel].map(([t]) => t));
      for (const rival of [false, true]) for (const p of generarEjercicios(s, nivel, rival)) {
        const z = p.zonas[0]!;
        expect(evaluarEjercicio(z.ej!, z.solucion), `${nivel}/${s}/${z.circuito}`).toBe("correcto");
        // la fuente nunca pide un voltaje que haga sufrir al LED
        if (z.ej!.tipo === "empuje" && z.ej!.v) expect(mA(z.ej!.v, z.ej!.r), `${z.ej!.v} V / ${z.ej!.r}`).toBeLessThanOrEqual(20);
        // lo visible basta para tener al menos una jugada buena entre los candidatos (la linterna, tras medir)
        expect(candidatos(visto(z.ej!)).some((j) => evaluarEjercicio(z.ej!, j) === "correcto"), `${nivel}/${s}/${z.circuito}`).toBe(true);
      }
      expect(generarEjercicios(s, nivel)).toEqual(pods);
    }
  });
  it("linterna: la pila y la resistencia sorteadas dejan la luz en verde", () => {
    for (let s = 1; s <= 500; s++) {
      const e = sorteaEjercicio(mulberry32(s), "linterna", 0) as Extract<Ejercicio, { tipo: "linterna" }>;
      expect(zonaLuz(mA(e.v, e.r)), `${e.v} V / ${e.r}`).toBe("justa");
    }
  });
  it("pinta y aguanta: ninguna posición fija de las tres aprueba la ronda", () => {
    for (const nivel of [0, 1, 2]) for (let s = 1; s <= 1000; s++) {
      const e = sorteaEjercicio(mulberry32(s), "freno", nivel) as Extract<Ejercicio, { tipo: "freno" }>;
      for (let m = 1; m < 8; m++) {
        const zs = e.olas.map((v) => zonaLuz(mA(v, e.pedido.reduce((a, r, k) => a + ((m >> k) & 1 ? r : 0), 0))));
        if (zs.includes("quema")) continue;
        const pct = Math.round((100 * zs.filter((z) => z === "justa").length) / zs.length);
        expect(evaluarEjercicio(e, `ok:${e.pedido.join()}:${pct}`), `${nivel}/${s}/${m}`).toBe("poco");
      }
    }
  });
  it("pinta y aguanta: ningún plan memorizado por ola aprueba más de una de cada cuatro rondas", () => {
    for (const nivel of [0, 1, 2]) {
      // verde[sorteo][ola][posición]: 1 en verde, 0 fuera, -1 quema
      const verde = Array.from({ length: 1000 }, (_, s) => {
        const e = sorteaEjercicio(mulberry32(s + 1), "freno", nivel) as Extract<Ejercicio, { tipo: "freno" }>;
        return e.olas.map((v) => [1, 2, 3, 4, 5, 6, 7].map((m) => {
          const z = zonaLuz(mA(v, Math.max(20, e.pedido.reduce((a, r, k) => a + ((m >> k) & 1 ? r : 0), 0))));
          return z === "quema" ? -1 : z === "justa" ? 1 : 0;
        }));
      });
      const n = verde[0]!.length;
      let mejor = 0;
      for (let c = 0; c < 7 ** n; c++) {
        const plan = Array.from({ length: n }, (_, k) => Math.floor(c / 7 ** k) % 7);
        let pasan = 0;
        for (const olas of verde) {
          let g = 0, k = 0;
          for (; k < n && olas[k]![plan[k]!]! >= 0; k++) g += olas[k]![plan[k]!]!;
          if (k === n && Math.round((100 * g) / n) >= VERDE_MIN) pasan++;
        }
        mejor = Math.max(mejor, pasan);
      }
      expect(mejor / verde.length, `nivel ${nivel}`).toBeLessThanOrEqual(0.25);
    }
  }, 60_000);
});

describe("juez", () => {
  it("voltaje y fusible", () => {
    const mira: Ejercicio = { tipo: "empuje", nivel: 0, r: 470, v: 9 };
    expect([evaluarEjercicio(mira, "v:9#3"), evaluarEjercicio(mira, "v:8"), evaluarEjercicio(mira, "v:20"), evaluarEjercicio(mira, "corto")]).toEqual(["correcto", "mal", "se quema", "corto"]);
    const rango: Ejercicio = { tipo: "empuje", nivel: 1, r: 330, min: 12, max: 15 };
    expect([evaluarEjercicio(rango, "v:6.5"), evaluarEjercicio(rango, "v:5"), evaluarEjercicio(rango, "v:8")]).toEqual(["correcto", "poco", "demasiado"]);
    const fus: Ejercicio = { tipo: "empuje", nivel: 2, r: 470, v: 9 }; // 14,9 mA → 25 mA
    expect([evaluarEjercicio(fus, "f:25"), evaluarEjercicio(fus, "f:16"), evaluarEjercicio(fus, "f:100")]).toEqual(["correcto", "poco", "demasiado"]);
    expect(Math.round(mA(9, 470) * 10)).toBe(149);
    const doble: Ejercicio = { tipo: "empuje", nivel: 2, r: 560, v: 9 }; // 12,5 mA: 16 y 25 caben entre 1,25 y 2 veces
    expect(["f:8", "f:16", "f:25", "f:32"].map((j) => evaluarEjercicio(doble, j))).toEqual(["poco", "correcto", "correcto", "demasiado"]);
  });
  it("aguantar pide pintar bien y el tiempo mínimo en verde", () => {
    const e: Ejercicio = { tipo: "freno", nivel: 0, pedido: [100, 220, 470], olas: [4.5, 9], dur: 7, aviso: true };
    expect([evaluarEjercicio(e, `ok:100,220,470:${VERDE_MIN}`), evaluarEjercicio(e, `ok:100,220,470:${VERDE_MIN - 1}`), evaluarEjercicio(e, "ok:100,220,47:90"), evaluarEjercicio(e, "quemada#2")]).toEqual(["correcto", "poco", "mal", "se quema"]);
  });
  it("reparar pide la resistencia buena y el interruptor", () => {
    const e: Ejercicio = { tipo: "reparar", nivel: 1, v: 9 };
    expect([evaluarEjercicio(e, "p:470:s"), evaluarEjercicio(e, "p:470"), evaluarEjercicio(e, "p:47"), evaluarEjercicio(e, "p:4700"), evaluarEjercicio(e, "int")]).toEqual(["correcto", "mal", "se quema", "poco", "se quema"]);
  });
  it("linterna: cada falla se arregla con su cambio y se localiza midiendo", () => {
    const buena = { fusible: "x:fusible", resistencia: "x:r470", valor: "x:r470", luz: "x:luz", al_reves: "x:giro", cable: "x:cable" } as const;
    for (const [falla, cambio] of Object.entries(buena)) {
      const e = linterna(falla as keyof typeof buena);
      expect(evaluarEjercicio(e, cambio), falla).toBe("correcto");
      expect(evaluarEjercicio(e, "x:r4700"), falla).toBe("mal");
    }
    expect(evaluarEjercicio(linterna("valor"), "x:r47")).toBe("se quema"); // 149 mA
    expect(evaluarEjercicio(linterna("luz"), "x:r47")).toBe("mal"); // con la luz rota no pasa corriente
    expect(medirLinterna(linterna("cable") as Extract<Ejercicio, { tipo: "linterna" }>, "3~4")).toBe(9);
    expect(medirLinterna(linterna("cable") as Extract<Ejercicio, { tipo: "linterna" }>, "0~0")).toBeNull();
  });
  it("armar «dos luces»: cada una con su resistencia; compartir una no vale", () => {
    const e: Ejercicio = { tipo: "armar", nivel: 2, ofrece: [330, 470] };
    expect(evaluarEjercicio(e, "m:r,+,0,470;l,0,1;w,1,-;r,+,2,470;l,2,3;w,3,-")).toBe("correcto");
    expect(evaluarEjercicio(e, "m:r,+,0,470;l,0,1;w,1,-;l,2,-;r,+,2,330")).toBe("correcto");
    expect(evaluarEjercicio(e, "m:r,+,0,470;l,0,1;l,0,2;w,1,-;w,2,-")).toBe("mal"); // una sola, antes de las dos
    expect(evaluarEjercicio(e, "m:l,+,0;l,+,0;r,0,-,330")).toBe("mal"); // una sola, después de las dos
    expect(evaluarEjercicio(e, "m:r,+,0,470;r,+,0,470;l,0,-;l,0,-")).toBe("mal"); // dos juntas siguen siendo compartidas
  });

  it("armar: acepta el montaje del plano, rechaza el corto y las jugadas con piezas que no se ofrecen", () => {
    const e: Ejercicio = { tipo: "armar", nivel: 3, ofrece: [100, 220, 330, 470], plano: [220, 330] };
    expect(evaluarEjercicio(e, "m:s,+,0,0;r,0,1,330;r,1,2,220;l,2,3;w,3,-")).toBe("correcto");
    expect(evaluarEjercicio(e, "m:s,+,0,0;r,0,1,330;r,1,2,470;l,2,3;w,3,-")).toBe("mal");
    expect(evaluarEjercicio(e, "m:w,+,-")).toBe("corto");
    expect(evaluarEjercicio(e, "m:w,+,0;l,0,1;w,1,-")).toBe("se quema");
    for (const mala of ["m:r,+,0,47;l,0,-", "m:l,+,0;l,0,-", "m:r,+,9,220", "m:" + "w,0,1;".repeat(20), "v:9", "m:s,+,0"]) expect(evaluarEjercicio(e, mala), mala).toBeNull();
  });
});

describe("en el árbitro", () => {
  function sala(nivel: 1 | 2 | 3, semilla: number) {
    let t = 1000;
    const msgs: ServerMsg[] = [];
    const a = new Arbiter((p, m) => { if (p === "a") msgs.push(m); }, { semilla, nivel, ejercicios: true, practica: true, countdownMs: 0, now: () => t });
    a.handle("a", { t: "hello", alias: "Ana" }); a.handle("a", { t: "ready" }); t += 100; a.tick();
    let seq = 0;
    const manda = (m: Record<string, unknown>) => { t += 20_000; a.handle("a", { seq: ++seq, t0: t, ...m }); return msgs.at(-1)!; };
    return { a, msgs, manda };
  }
  it("una práctica completa de cada nivel, sin que viajen la solución ni la falla", () => {
    for (const nivel of [1, 2, 3] as const) {
      const { a, msgs, manda } = sala(nivel, 11);
      for (let i = 0; i < 5; i++) {
        const z = a.pods[i]!.zonas[0]!;
        expect(manda({ t: "test", zone: z.zona, pieza: z.solucion })).toMatchObject({ t: "result", veredicto: "correcto" });
        manda({ t: "despachar" });
      }
      expect(msgs.some((m) => m.t === "end")).toBe(true);
      expect(JSON.stringify(msgs)).not.toMatch(/solucion|"falla"/);
    }
  });
  it("linterna: tres medidas, un cambio errado deja una más y la pieza buena repara", () => {
    const { a, manda } = sala(3, 5);
    for (let i = 0; i < 2; i++) { const z = a.pods[i]!.zonas[0]!; manda({ t: "test", zone: z.zona, pieza: z.solucion }); manda({ t: "despachar" }); }
    const z = a.pods[2]!.zonas[0]!, medir = () => manda({ t: "medir", zone: z.zona, pieza: "ninguna", modo: "tension", punto: "0~4" });
    expect(z.circuito).toBe("linterna");
    for (const quedan of [2, 1, 0]) expect(medir()).toMatchObject({ t: "medida", restantes: quedan });
    expect(medir()).toMatchObject({ t: "reject", reason: "sin medidas" });
    const mala = ["x:fusible", "x:cable"].find((p) => evaluarEjercicio(z.ej!, p) !== "correcto")!;
    expect(manda({ t: "test", zone: z.zona, pieza: mala })).toMatchObject({ t: "result", veredicto: "mal" });
    expect(medir()).toMatchObject({ t: "medida", restantes: 0 });
    expect(manda({ t: "test", zone: z.zona, pieza: "x:r999" })).toMatchObject({ t: "reject", reason: "pieza no válida" });
    expect(manda({ t: "test", zone: z.zona, pieza: z.solucion })).toMatchObject({ t: "result", veredicto: "correcto" });
  });
});
