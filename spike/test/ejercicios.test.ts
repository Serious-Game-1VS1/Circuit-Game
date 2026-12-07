/** Ejercicios de la partida (protocolo 4): sorteo en orden fijo, juez de cada pod y que lo secreto no viaje. */
import { describe, expect, it } from "vitest";
import { Arbiter } from "../src/arbiter/arbiter";
import { candidatos, evaluarEjercicio, medirCadena, visto, type Ejercicio } from "../src/engine/ejercicios";
import { generarEjercicios, RUTA_EJERCICIOS } from "../src/engine/sorteoEjercicios";
import { PROTOCOL_VERSION, type ServerMsg } from "../src/protocol";

const NIVELES = [1, 2, 3, "mixto"] as const;
const ORDEN = ["reparar", "medir", "voltaje", "armar", "freno"];

describe("sorteo", () => {
  it("2000 partidas: 5 pods en orden pedagógico, resolubles, deterministas y con el rival distinto", () => {
    let rivalDistinto = 0;
    for (const nivel of NIVELES) for (let s = 1; s <= 500; s++) {
      const pods = generarEjercicios(s, nivel);
      expect(pods.map((p) => p.zonas[0]!.circuito)).toEqual(ORDEN);
      expect(RUTA_EJERCICIOS[nivel].map(([t]) => t)).toEqual(ORDEN);
      for (const rival of [false, true]) for (const p of generarEjercicios(s, nivel, rival)) {
        const z = p.zonas[0]!;
        expect(evaluarEjercicio(z.ej!, z.solucion), `${nivel}/${s}/${z.circuito}`).toBe("correcto");
        expect(candidatos(visto(z.ej!)).some((j) => evaluarEjercicio(z.ej!, j) === "correcto"), `${nivel}/${s}/${z.circuito}`).toBe(true);
      }
      expect(generarEjercicios(s, nivel)).toEqual(pods);
      // misma dificultad que el rival (mismo nivel por pod), otros valores
      const riv = generarEjercicios(s, nivel, true);
      expect(riv.map((p) => (p.zonas[0]!.ej as { nivel: number }).nivel)).toEqual(pods.map((p) => (p.zonas[0]!.ej as { nivel: number }).nivel));
      if (JSON.stringify(riv) !== JSON.stringify(pods)) rivalDistinto++;
    }
    expect(rivalDistinto).toBeGreaterThan(1000);
  });
  it("los niveles 1-3 usan un nivel de dificultad por pod y el mixto sube", () => {
    expect(RUTA_EJERCICIOS["1"].map(([, n]) => n)).toEqual([0, 0, 0, 0, 0]);
    expect(RUTA_EJERCICIOS["3"].map(([, n]) => n)).toEqual([2, 2, 2, 2, 2]);
    const m = RUTA_EJERCICIOS.mixto.map(([, n]) => n);
    expect([...m].sort()).toEqual(m);
  });
});

describe("juez", () => {
  it("medir: la falla secreta se acierta y la otra no", () => {
    const e: Ejercicio = { tipo: "medir", nivel: 1, v: 5, cadena: ["pila", "sw", "r220", "led", "cable"], falla: "interruptor" };
    expect([evaluarEjercicio(e, "x:sw#2"), evaluarEjercicio(e, "x:cable"), evaluarEjercicio(e, "x:r220")]).toEqual(["correcto", "mal", null]);
    expect(medirCadena(e, "0~1", "continuidad")).not.toBeNull();
    expect(medirCadena(e, "0", "tension")).toBeNull();
  });
  it("voltaje: poca, justa y se quema", () => {
    const e: Ejercicio = { tipo: "voltaje", nivel: 0, vmax: 12, led: "rojo" };
    expect(evaluarEjercicio(e, "v:7.5:p:470")).toBe("correcto");
    expect(evaluarEjercicio(e, "v:3:p:470")).toBe("poco");
    expect(evaluarEjercicio(e, "v:12:p:100")).toBe("se quema");
    expect(evaluarEjercicio(e, "v:99:p:1")).toBeNull();
  });
  it("reparar pide resistencia buena, USB y el interruptor", () => {
    const e: Ejercicio = { tipo: "reparar", nivel: 0, v: 5, dado: 220 };
    expect([evaluarEjercicio(e, "p:220:us"), evaluarEjercicio(e, "p:220:u"), evaluarEjercicio(e, "p:0:us"), evaluarEjercicio(e, "basura")]).toEqual(["correcto", "mal", "mal", null]);
  });
  it("armar: acepta un montaje bueno, rechaza el corto y las jugadas mal formadas", () => {
    const e: Ejercicio = { tipo: "armar", nivel: 0, ramas: 1 };
    expect(evaluarEjercicio(e, "m:r,+,0,220;l,0,1;w,1,-:u")).toBe("correcto");
    expect(evaluarEjercicio(e, "m:r,+,0,220;l,0,1;w,1,-")).toBe("mal"); // sin marcar USB
    expect(evaluarEjercicio(e, "m:w,+,-:u")).toBe("corto");
    for (const mala of ["v:9", "m:" + "w,0,1;".repeat(20)]) expect(evaluarEjercicio(e, mala), mala).toBeNull();
  });
  it("freno: pinta lo pedido y deja la luz justa en la ola", () => {
    const e: Ejercicio = { tipo: "freno", nivel: 0, pedido: [100, 220, 470], olas: [4.5, 9, 12], dur: 7, aviso: true };
    const buenas = candidatos(e).slice(0, 3);
    expect(buenas.map((j) => evaluarEjercicio(e, j))).toEqual(["correcto", "correcto", "correcto"]);
    expect(evaluarEjercicio(e, "w:0:1:100,220,47")).toBe("mal");
    expect(evaluarEjercicio(e, "w:9:1:100,220,470")).toBeNull();
  });
});

describe("en el árbitro", () => {
  function sala(nivel: 1 | 2 | 3, semilla: number) {
    let t = 1000;
    const msgs: ServerMsg[] = [];
    const a = new Arbiter((p, m) => { if (p === "a") msgs.push(m); }, { semilla, nivel, ejercicios: true, practica: true, countdownMs: 0, now: () => t });
    a.handle("a", { t: "hello", alias: "Ana", version: PROTOCOL_VERSION }); a.handle("a", { t: "ready" }); t += 100; a.tick();
    let seq = 0;
    const manda = (m: Record<string, unknown>) => { t += 20_000; a.handle("a", { seq: ++seq, t0: t, ...m }); return msgs.at(-1)!; };
    return { a, msgs, manda };
  }
  it("una práctica completa de cada nivel, sin que viajen la solución ni la falla", () => {
    for (const nivel of [1, 2, 3] as const) {
      const { a, msgs, manda } = sala(nivel, 11);
      for (let i = 0; i < 5; i++) {
        const z = a.pods[i]!.zonas[0]!;
        // el pod 5 pide las 3 olas; el resto, una jugada
        const jugadas = z.ej!.tipo === "freno" ? candidatos(visto(z.ej!)).slice(0, 3) : [z.solucion];
        for (const pieza of jugadas) expect(manda({ t: "test", zone: z.zona, pieza })).toMatchObject({ t: "result", veredicto: "correcto" });
        manda({ t: "despachar" });
      }
      expect(msgs.some((m) => m.t === "end")).toBe(true);
      expect(JSON.stringify(msgs)).not.toMatch(/solucion|"falla"/);
    }
  });
  it("hello sin versión o con una vieja: «cliente antiguo»", () => {
    for (const hello of [{ t: "hello", alias: "Ana" }, { t: "hello", alias: "Ana", version: 3 }]) {
      const msgs: ServerMsg[] = [];
      new Arbiter((_, m) => msgs.push(m), { semilla: 1, nivel: 1, ejercicios: true }).handle("a", hello as never);
      expect(msgs[0]).toMatchObject({ t: "full", reason: expect.stringContaining("antiguo") });
    }
  });
});
