import { describe, expect, it } from "vitest";
import { generar, type Perfil } from "../../spike/src/engine/generador";
import { generarPartida } from "../../spike/src/engine/sorteoEjercicios";
import { evaluar } from "../../spike/src/engine/pods";
import { PROTOCOL_VERSION, type End, type PodView, type ServerMsg, type ZonaView } from "../../spike/src/protocol";
import { MECANICAS, visto, type Mecanica } from "../../spike/src/engine/ejercicios";
import { ContraBotTransport, COMPLEJIDAD, jugadasBot, veredicto, type DificultadBot } from "../src/contraBot";
import { ENUNCIADOS, type Plantilla } from "../../spike/src/engine/placa3";

/** Jugada buena leída del árbitro (solo pruebas). */
const solucionDe = (tr: ContraBotTransport, pod: PodView, z: ZonaView) => tr.arbiter.pods[pod.numero - 1]!.zonas.find((x) => x.zona === z.zona)!.solucion;

/** Jugador perfecto (acierta siempre) que actúa cada `cadaMs` en un reloj virtual; devuelve el log y el desenlace. */
async function partida(dif: DificultadBot, semilla: number, cadaMs = 2500, mecanica: Mecanica = "compuerta") {
  let t = 1_000;
  const tr = new ContraBotTransport(mecanica, semilla, dif, { now: () => t });
  const log: ServerMsg[] = [];
  let pod: PodView | undefined, proximo = Infinity, seq = 0, espera = 0;
  tr.onMessage = (raw) => {
    const m = raw as ServerMsg;
    log.push(m);
    if (m.t === "start") { pod = m.pod; proximo = t + cadaMs; }
    if (m.t === "result" || m.t === "despachado") { pod = m.pod; proximo = t + cadaMs + (m.t === "result" ? m.waitMs : 0); }
  };
  await tr.join();
  tr.send({ t: "hello", alias: "ana", version: PROTOCOL_VERSION });
  for (let i = 0; i < 20_000 && !log.some((m) => m.t === "end"); i++) {
    t += 100;
    tr.tick();
    if (t >= proximo && pod) {
      proximo = Infinity;
      const z = pod.zonas.find((x) => !x.reparada);
      const base = { seq: ++seq, t0: t };
      tr.send(z ? { t: "test", ...base, zone: z.zona, pieza: z.cadena || z.circuito === "placa3" || z.reto ? solucionDe(tr, pod, z) : z.opciones.find((p) => evaluar(z, p) === "correcto") } : { t: "despachar", ...base });
    }
    await Promise.resolve();
    espera = i;
  }
  await tr.close();
  return { tr, log, end: log.find((m) => m.t === "end") as End | undefined, ticks: espera };
}

/** El jugador no hace nada: ¿cuánto tarda el bot en completar los 3 niveles (reloj virtual, sin límite de partida)? */
async function soloBot(dif: DificultadBot, semilla: number, mecanica: Mecanica = "compuerta") {
  let t = 1_000;
  const tr = new ContraBotTransport(mecanica, semilla, dif, { now: () => t, limitMs: 1e9 });
  let fin: End | undefined;
  tr.onMessage = (raw) => { const m = raw as ServerMsg; if (m.t === "end") fin = m; };
  await tr.join();
  tr.send({ t: "hello", alias: "ana", version: PROTOCOL_VERSION });
  const t0 = t;
  for (let i = 0; i < 40_000 && !fin; i++) { t += 100; tr.tick(); await Promise.resolve(); }
  await tr.close();
  return { pods: fin?.score.B?.despachados ?? 0, porPod: (t - t0) / 3 / 1000, total: (t - t0) / 1000, quemadas: fin?.score.B?.quemadas ?? 0, circuitos: tr.arbiter.podsB.flatMap((p) => p.zonas.map((z) => z.circuito)) };
}

describe("ContraBotTransport", () => {
  it("duelo completo hasta el podio: A es el jugador, B el bot, con rival, reloj y carrera", async () => {
    const { log, end } = await partida("normal", 5);
    expect(log.find((m) => m.t === "welcome")).toMatchObject({ station: "A", alias: "ana" });
    const start = log.find((m) => m.t === "start");
    expect(start).toMatchObject({ total: 3, mecanica: "compuerta", rival: { alias: "Bot" } });
    expect(start && start.t === "start" && start.restanteMs).toBeGreaterThan(0);
    expect(log.some((m) => m.t === "rival")).toBe(true);
    expect(end?.winner).toBe("A");
    expect(end?.score.A?.despachados).toBe(3);
    expect(end?.carrera?.A && end.carrera.B).toBeTruthy();
  });

  it("el bot Fácil pierde contra un jugador perfecto; el Difícil le exige", async () => {
    // Un jugador perfecto a 8 s por acción (armar un nivel lleva su rato) gana siempre; lo que cambia es cuántos niveles alcanza el bot mientras tanto.
    const pods = { facil: 0, normal: 0, dificil: 0 };
    for (const s of [1, 2, 3, 4, 5, 6]) {
      for (const dif of ["facil", "normal", "dificil"] as const) {
        const p = await partida(dif, s, 8000);
        expect(p.end?.winner, `${dif} semilla ${s}`).toBe("A");
        pods[dif] += p.end?.score.B?.despachados ?? 0;
      }
    }
    expect(pods.facil).toBeLessThanOrEqual(pods.normal);
    expect(pods.normal).toBeLessThanOrEqual(pods.dificil);
    expect(pods.dificil / 6).toBeGreaterThanOrEqual(1); // Difícil exige: al menos un pod antes de que el perfecto termine
  });

  it("ritmo por dificultad: ningún perfil se estanca y el tiempo medio por pod cae en su rango", async () => {
    const rango = { facil: [85, 125], normal: [25, 45], dificil: [15, 30] } as const; // 8-dic: el Suave va mucho más lento (un principiante termina antes que él)
    for (const dif of ["facil", "normal", "dificil"] as const) {
      let suma = 0;
      for (let s = 1; s <= 10; s++) {
        const r = await soloBot(dif, s);
        expect(r.pods, `${dif} semilla ${s}`).toBe(3);
        suma += r.porPod;
      }
      expect(suma / 10).toBeGreaterThanOrEqual(rango[dif][0]);
      expect(suma / 10).toBeLessThanOrEqual(rango[dif][1]);
    }
  }, 60_000);

  it("Normal es intermedio: un jugador perfecto lo gana casi siempre, pero acaba más cerca que con el Fácil", async () => {
    let f = 0, n = 0;
    for (const s of [1, 2, 3, 4, 5, 6]) {
      f += (await soloBot("facil", s)).porPod;
      n += (await soloBot("normal", s)).porPod;
    }
    expect(n).toBeLessThan(f);
  }, 60_000);

  it("es determinista por semilla", async () => {
    const a = await partida("normal", 9), b = await partida("normal", 9);
    expect(JSON.stringify(a.log)).toBe(JSON.stringify(b.log));
  });

  it("el bot nunca ve la solución: solo recibe PodView sin ese campo", async () => {
    const { tr, log } = await partida("normal", 3);
    expect(JSON.stringify(log)).not.toContain("solucion");
    expect(JSON.stringify((tr as unknown as { pod: unknown }).pod)).not.toContain("solucion"); // lo que guarda el bot
    expect(tr.arbiter.pods[0]!.zonas[0]).toHaveProperty("solucion"); // existe en el árbitro, no en el pod que llega al bot
  });

  it("decide como un jugador: el veredicto con lo que ve el jugador (circuito, volts, fija) coincide con la solución del árbitro en todas las familias", () => {
    const vistas = new Set<string>();
    for (const nivel of [1, 2, 3, "mixto"] as Perfil[]) {
      for (let s = 1; s <= 60; s++) {
        for (const pod of generar(s, nivel, false, true)) for (const z of pod.zonas) { // con Diagnóstico (como en Jugar solo)
          const vista = { zona: z.zona, nombre: z.nombre, circuito: z.circuito, volts: z.volts, opciones: z.opciones, reparada: false, ...(z.r1 && { fija: `R1 ${z.r1} Ω` }), ...(z.consumo && { fija: `${z.arranque ? "Motor" : "Consumo"} ${String(z.consumo).replace(".", ",")} A` }), ...(z.cadena && { cadena: z.cadena }), ...(z.plantilla && { enunciado: ENUNCIADOS[z.plantilla as Plantilla] }) };
          if (z.circuito === "placa3") { // placa experta: varias soluciones valen; el bot halla al menos una con lo visible y la referencia también vale
            expect(jugadasBot(vista).some((j) => veredicto(vista, j) === "correcto"), `${nivel}/${s}/placa3`).toBe(true);
            expect(veredicto(vista, z.solucion)).toBe("correcto");
            vistas.add(z.circuito);
            continue;
          }
          if (z.circuito === "perilla") { // la perilla acepta cualquier paso del verde: el bot halla uno con lo visible y la referencia también vale
            expect(jugadasBot(vista).some((j) => veredicto(vista, j) === "correcto"), `${nivel}/${s}/perilla`).toBe(true);
            expect(veredicto(vista, z.solucion)).toBe("correcto");
            vistas.add(z.circuito);
            continue;
          }
          // Cadena: el bot primero localiza el hueco muerto midiendo continuidad (aquí se le da); luego evalúa «hueco:repuesto».
          const jugadas = z.cadena && (z.circuito as string) !== "diagnostico" ? vista.opciones.map((o) => `${z.muerta}:${o}`) : vista.opciones; // Diagnóstico: «marcar:k», con la pieza que localizó midiendo
          expect(jugadas.filter((o) => veredicto(vista, o, z.muerta) === "correcto"), `${nivel}/${s}/${z.circuito}`).toEqual([z.solucion]);
          vistas.add(z.circuito);
        }
      }
    }
    expect([...vistas].sort()).toEqual(Object.keys(COMPLEJIDAD).filter((c) => !["invertido", "abierto", "fusible", "luces", "interruptor", ...MECANICAS].includes(c)).sort()); // los ejercicios de la partida se prueban en spike/test/ejercicios.test.ts; // luces e interruptor ya son gabinetes de la placa (placa3); las familias que se sortean (invertido/abierto ya no; el fusible es variante fuera del sorteo; fusible3 es del nivel 3)
  }, 30_000); // 240 partidas sorteadas: ronda los 5 s

  it("con cada mecánica el bot halla la jugada correcta solo con lo que ve (el ejercicio visto)", () => {
    for (const m of MECANICAS) for (let s = 1; s <= 5; s++) for (const pod of generarPartida(s, m)) {
      const z = pod.zonas[0]!, vista = { zona: z.zona, nombre: z.nombre, circuito: z.circuito, volts: z.volts, opciones: [], reparada: false, reto: visto(z.ej!) } as ZonaView;
      expect(jugadasBot(vista).some((j) => veredicto(vista, j) === "correcto"), `${m}/${s}/${pod.numero}`).toBe(true);
    }
  });

  it("el bot completa los 3 niveles en menos de 12 min con cada mecánica y dificultad (peor caso, 12 semillas)", async () => {
    let max = 0;
    for (const m of MECANICAS) {
      for (const dif of ["facil", "normal", "dificil"] as const) {
        for (let s = 1; s <= 12; s++) { const r = await soloBot(dif, s, m); expect(r.pods).toBe(3); max = Math.max(max, r.total); }
      }
    }
    expect(max, `peor caso ${Math.round(max)} s`).toBeLessThan(12 * 60);
    console.log(`bot peor caso: ${Math.round(max)} s`);
  }, 240_000);

  it("completa los 3 niveles de cada mecánica con cada perfil, en tiempo razonable, sin atascarse", async () => {
    const tope = { facil: 125, normal: 45, dificil: 35 } as const; // s/pod (nivel) medios
    const vistas = new Set<string>();
    for (const m of MECANICAS) {
      for (const dif of ["facil", "normal", "dificil"] as const) {
        let suma = 0;
        for (let s = 1; s <= 8; s++) {
          const r = await soloBot(dif, s, m);
          expect(r.pods, `${m} ${dif} semilla ${s}`).toBe(3);
          suma += r.porPod;
          r.circuitos.forEach((c) => vistas.add(c));
        }
        expect(suma / 8, `${m} ${dif}`).toBeLessThanOrEqual(tope[dif]);
      }
    }
    expect([...vistas].sort()).toEqual([...MECANICAS].sort());
  }, 120_000);

  it("fácil se equivoca más que difícil y es determinista por semilla", async () => {
    let f = 0, d = 0;
    for (const m of MECANICAS) for (let s = 1; s <= 12; s++) { f += (await soloBot("facil", s, m)).quemadas; d += (await soloBot("dificil", s, m)).quemadas; }
    expect(f).toBeGreaterThanOrEqual(d);
    expect(JSON.stringify(await soloBot("normal", 4, "placa"))).toBe(JSON.stringify(await soloBot("normal", 4, "placa")));
  }, 60_000);
});
