/** Partida de una mecánica (protocolo 5): sorteo de 3 niveles, gramática de las jugadas, lo secreto no viaja y el árbitro la juega entera. */
import { describe, expect, it } from "vitest";
import { Arbiter } from "../src/arbiter/arbiter";
import { candidatos, evaluarEjercicio, MECANICAS, visto, type Ejercicio, type Mecanica } from "../src/engine/ejercicios";
import { generarPartida } from "../src/engine/sorteoEjercicios";
import { PROTOCOL_VERSION, type ServerMsg } from "../src/protocol";

describe("sorteo", () => {
  it("cada mecánica: 3 pods con niveles 0, 1, 2, resolubles con un candidato y deterministas", () => {
    for (const m of MECANICAS) for (let s = 1; s <= (m === "placa" ? 20 : 200); s++) {
      const pods = generarPartida(s, m);
      expect(pods.map((p) => [p.numero, p.zonas[0]!.circuito])).toEqual([[1, m], [2, m], [3, m]]);
      const niveles = pods.map((p) => p.zonas[0]!.ej!.nivel);
      expect(m === "compuerta" ? [...niveles].sort() : niveles).toEqual([0, 1, 2]); // compuerta Novato: AND y OR en orden sorteado
      for (const { zonas: [z] } of pods) {
        expect(evaluarEjercicio(z!.ej!, `${z!.solucion}#7`), `${m}/${s}`).toBe("correcto");
        expect(candidatos(visto(z!.ej!))).toContain(z!.solucion);
      }
      expect(generarPartida(s, m)).toEqual(pods);
    }
  });
  it("compuerta Novato: cada jugador sortea AND/OR (juegan las mismas, a veces coinciden); CABINA siempre al final", () => {
    const orden = (s: number, rival: boolean) => generarPartida(s, "compuerta", "aprendiz", rival).map((p) => p.zonas[0]!.ej!.nivel).join("");
    const vistos = new Set<string>();
    for (let s = 1; s <= 200; s++) vistos.add(`${orden(s, false)}-${orden(s, true)}`);
    expect([...vistos].sort()).toEqual(["012-012", "012-102", "102-012", "102-102"]);
    for (let s = 1; s <= 20; s++) {
      const a = new Arbiter(() => {}, { semilla: s, mecanica: "compuerta", ejercicios: true });
      expect([a.pods, a.podsB].map((ps) => ps.map((p) => p.zonas[0]!.ej!.nivel).join(""))).toEqual([orden(s, false), orden(s, true)]);
    }
  });
  it("la placa no deja viajar la solución ni las trampas; los niveles son los de la nave (Luces, Apagón, Arranque + tormenta)", () => {
    const pods = generarPartida(3, "placa");
    expect(pods.map((p) => (p.zonas[0]!.ej as { plantilla: string }).plantilla)).toEqual(["nave1", "nave2", "nave3"]);
    expect(generarPartida(99, "placa")).toEqual(pods); // fija: igual para los dos rivales y cualquier semilla
    expect(JSON.stringify(pods.map((p) => visto(p.zonas[0]!.ej!)))).not.toMatch(/solucion|trampas/);
  });
});

describe("gramática", () => {
  const ej = (tipo: Mecanica, nivel: number) => ({ tipo, nivel }) as Ejercicio;
  it("compuerta: cables «X-Y» con bornes del nivel, máx. 12", () => {
    expect(evaluarEjercicio(ej("compuerta", 0), "c:P-A1,A2-B1,B2-N")).toBe("correcto");
    expect(evaluarEjercicio(ej("compuerta", 0), "c:")).toBe("mal");
    for (const p of ["c:P-C1", "c:P-P", "c:P-A1-B1", "x:P-A1", `c:${Array(13).fill("P-A1").join()}`]) expect(evaluarEjercicio(ej("compuerta", 0), p), p).toBeNull();
    expect(evaluarEjercicio(ej("compuerta", 2), "c:P-C1")).toBe("mal");
  });
  it("reparacion: R1 siempre; C solo en el nivel 1; Q y R2 solo en el 2", () => {
    expect(evaluarEjercicio(ej("reparacion", 0), "r:R1=220")).toBe("correcto");
    expect(evaluarEjercicio(ej("reparacion", 1), "r:R1=330")).toBe("mal"); // sin capacitor: hueco vacío
    expect(evaluarEjercicio(ej("reparacion", 2), "r:R1=330;Q=EBC;R2=1000")).toBe("mal");
    for (const p of ["r:", "r:C=+", "r:R1=330;C=+", "r:R1=330;R1=220", "r:R1=x"]) expect(evaluarEjercicio(ej("reparacion", 0), p), p).toBeNull();
    for (const p of ["r:R1=330;Q=CCE", "r:R1=330;C=+"]) expect(evaluarEjercicio(ej("reparacion", 2), p), p).toBeNull();
  });
  it("voltaje: v: en el nivel 0, p: en el 1, k: en el 2", () => {
    expect(["v:6", "v:6.1", "v:9"].map((p) => evaluarEjercicio(ej("voltaje", 0), p))).toEqual(["correcto", "correcto", "se quema"]);
    expect(["p:0+++", "p:++-+"].map((p) => evaluarEjercicio(ej("voltaje", 1), p))).toEqual(["correcto", "mal"]);
    for (const [n, p] of [[0, "v:31"], [0, "p:++++"], [1, "p:+++"], [1, "p:+++x"], [2, "k:1001"], [2, "v:3"]] as const) expect(evaluarEjercicio(ej("voltaje", n), p), p).toBeNull();
  });
  it("placa: montaje de placa3 y cerrados tras «!» (solo interruptores de la gaveta)", () => {
    const e = generarPartida(5, "placa")[1]!.zonas[0]!.ej!, sol = generarPartida(5, "placa")[1]!.zonas[0]!.solucion;
    const montaje = sol.split("!")[0]!;
    expect(evaluarEjercicio(e, montaje)).not.toBeNull();
    expect(evaluarEjercicio(e, `${montaje}!`)).not.toBeNull();
    for (const p of [`${montaje}!R:470:1`, `${montaje}!S:int:9`, "basura!S:int:1"]) expect(evaluarEjercicio(e, p), p).toBeNull();
  });
});

describe("en el árbitro", () => {
  function sala(mecanica: Mecanica, practica = true) {
    let t = 1000;
    const msgs: ServerMsg[] = [];
    const a = new Arbiter((p, m) => { if (p === "a") msgs.push(m); }, { semilla: 11, mecanica, ejercicios: true, practica, countdownMs: 0, now: () => t });
    a.handle("a", { t: "hello", alias: "Ana", version: PROTOCOL_VERSION }); a.handle("a", { t: "ready" }); t += 100; a.tick();
    let seq = 0;
    const manda = (m: Record<string, unknown>) => { t += 20_000; a.handle("a", { seq: ++seq, t0: t, ...m }); return msgs.at(-1)!; };
    return { a, msgs, manda };
  }
  it("una práctica completa de cada mecánica: 3 niveles, Snapshot con la mecánica y sin que viaje la solución", () => {
    for (const m of MECANICAS) {
      const { a, msgs, manda } = sala(m);
      expect(msgs.find((x) => x.t === "start")).toMatchObject({ mecanica: m, total: 3, pod: { nivel: 1 } });
      for (let i = 0; i < 3; i++) {
        const z = a.pods[i]!.zonas[0]!;
        expect(manda({ t: "test", zone: z.zona, pieza: `${z.solucion}#1` })).toMatchObject({ t: "result", veredicto: "correcto", pod: { nivel: i + 1 } });
        manda({ t: "despachar" });
      }
      expect(msgs.at(-1)).toMatchObject({ t: "end", reason: "3 pods despachados" });
      expect(JSON.stringify(msgs)).not.toMatch(/solucion|trampas/);
    }
  });
  it("jugada mal formada: «pieza no válida»; el multímetro de un ejercicio no se mide en el árbitro", () => {
    const { a, manda } = sala("compuerta");
    const z = a.pods[0]!.zonas[0]!;
    expect(manda({ t: "test", zone: z.zona, pieza: "c:P-Z9" })).toMatchObject({ t: "reject", reason: "pieza no válida" });
    expect(manda({ t: "medir", zone: z.zona, pieza: "ninguna", modo: "tension", punto: "a~b" })).toMatchObject({ t: "reject", reason: "medida no válida" });
  });
  it("error ya visto en pantalla («x:» / «x!»): cuenta como fallo (y quemada con «!») sin respuesta ni enfriamiento", () => {
    const { a, msgs, manda } = sala("reparacion");
    const z = a.pods[0]!.zonas[0]!, antes = msgs.length;
    manda({ t: "test", zone: z.zona, pieza: "x:brillante#1" });
    manda({ t: "test", zone: z.zona, pieza: "x!quemado#2" });
    expect(msgs.length).toBe(antes); // el cliente ya lo mostró: el árbitro no contesta
    expect(manda({ t: "test", zone: z.zona, pieza: `${z.solucion}#3` })).toMatchObject({ t: "result", veredicto: "correcto" }); // sin espera
    const log = (a as unknown as { seats: { penalties: { attemptsLog: { pieces: string[]; passed: boolean; burned: boolean }[] } }[] }).seats[0]!.penalties.attemptsLog; // la práctica no hace CSV
    expect(log.map((x) => [x.pieces[0], x.passed, x.burned])).toEqual([["reparacion=x:brillante", false, false], ["reparacion=x!quemado", false, true], [`reparacion=${z.solucion}#3`, true, false]]);
    expect(manda({ t: "test", zone: z.zona, pieza: "x:mal!formado" })).toMatchObject({ t: "reject" }); // fuera de la forma: no se anota
  });
  it("en 1 vs 1 los dos juegan los mismos pods", () => {
    const a = new Arbiter(() => {}, { semilla: 4, mecanica: "voltaje", ejercicios: true });
    expect(a.podsB).toBe(a.pods);
  });
  it("hello sin versión o con una anterior a la 5: «cliente antiguo»", () => {
    for (const hello of [{ t: "hello", alias: "Ana" }, { t: "hello", alias: "Ana", version: 4 }]) {
      const msgs: ServerMsg[] = [];
      new Arbiter((_, m) => msgs.push(m), { semilla: 1, ejercicios: true }).handle("a", hello as never);
      expect(msgs[0]).toMatchObject({ t: "full", reason: expect.stringContaining("antiguo") });
    }
  });
});
