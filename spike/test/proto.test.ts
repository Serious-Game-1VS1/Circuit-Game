import { describe, expect, it } from "vitest";
import { Arbiter } from "../src/arbiter/arbiter";
import { validarZona } from "../src/engine/generador";
import { calca, candidatosPlaca3, codificar, dañoLive, decodificar, difEsquema, evaluarPlaca3, ENUNCIADOS, medirPlaca3, montajeDe, PILAS, rama, unir, type Montaje3, type Plantilla } from "../src/engine/placa3";
import { PINTABLE } from "../src/engine/pintada";
import { generarProto, PARES_PILA, PARES_PINTAR, PLANOS, RUTAS } from "../src/engine/proto";
import { PROTOCOL_VERSION, type ServerMsg } from "../src/protocol";

const NIVELES = [1, 2, 3, "mixto"] as const;

describe("partidas en protoboard", () => {
  it("5 pods de una zona, todos montajes reales y válidos, con exactamente un pod averiado", () => {
    for (let s = 1; s <= 60; s++) for (const n of NIVELES) {
      const pods = generarProto(s, n);
      expect(pods.map((p) => p.zonas.length)).toEqual([1, 1, 1, 1, 1]);
      for (const p of pods) { expect(p.zonas[0]!.circuito).toBe("placa3"); expect(validarZona(p.zonas[0]!), `${s}/${n}/${p.numero}`).toBeNull(); }
      const rotos = pods.filter((p) => p.zonas[0]!.inicial && !p.zonas[0]!.ajustable && !p.zonas[0]!.opciones.includes(PINTABLE));
      expect(rotos.map((p) => p.numero)).toEqual([RUTAS[String(n) as "1"].indexOf("reparar") + 1]);
    }
  });

  it("la avería no cumple ni quema al abrirla, y la solución sí cumple", () => {
    for (let s = 1; s <= 120; s++) for (const p of generarProto(s, 1)) {
      const z = p.zonas[0]!;
      if (!z.inicial || z.ajustable || z.opciones.includes(PINTABLE)) continue;
      const m = decodificar(z.inicial, z.opciones)!;
      expect(m).not.toBeNull();
      expect(evaluarPlaca3(z, z.inicial)).not.toBe("correcto");
      expect(dañoLive(m, z.volts)).toEqual([]);
      expect(evaluarPlaca3(z, z.solucion)).toBe("correcto");
    }
  });

  it("voltaje: con la resistencia dada solo una pila sirve y el multímetro lee la elegida", () => {
    for (const [r, buena] of PARES_PILA) {
      const z = { volts: 3, ajustable: true, plantilla: "led", opciones: [`R:${r}:1`, "L:rojo:1"] };
      const con = (v: number) => `R:${r}:1@0,1;L:rojo:1@1,2|+0>0,4;2,4>-4|${v}`;
      expect(PILAS.filter((v) => evaluarPlaca3(z, con(v)) === "correcto")).toEqual([buena]);
      expect(medirPlaca3(z, con(12), "tension", "+3~-3")).toMatchObject({ voltios: expect.closeTo(12, 0) });
      expect(medirPlaca3({ ...z, ajustable: false }, con(12), "tension", "+3~-3")).toMatchObject({ voltios: expect.closeTo(3, 0) }); // sin fuente ajustable, elegir pila no hace nada
    }
    const opciones = ["L:rojo:1"];
    expect(decodificar("L:rojo:1@1,1||9", opciones)?.v).toBe(9);
    for (const mala of ["L:rojo:1@1,1||7", "L:rojo:1@1,1||", "L:rojo:1@1,1||9|9"]) expect(decodificar(mala, opciones), mala).toBeNull();
    const z = generarProto(5, 1).map((p) => p.zonas[0]!).find((x) => x.ajustable)!;
    expect(evaluarPlaca3(z, z.inicial!)).toBe("poco");
    expect(evaluarPlaca3(z, z.solucion)).toBe("correcto");
  });

  it("pintar: no hay resistencias hechas; vale el valor calculado y no sirven uno chico ni uno enorme", () => {
    const opciones = [PINTABLE, "L:rojo:1"], con = (r: number) => `R:${r}:9@0,0;L:rojo:1@1,1|+0>0,4;2,4>-4`;
    for (const [volts, r] of PARES_PINTAR) {
      const z = { volts, plantilla: "led", opciones };
      expect(evaluarPlaca3(z, con(r))).toBe("correcto");
      expect(evaluarPlaca3(z, con(2200))).toBe("poco");
      expect(evaluarPlaca3(z, con(47))).not.toBe("correcto");
    }
    const z = generarProto(5, 1).map((p) => p.zonas[0]!).find((x) => x.opciones.includes(PINTABLE))!;
    expect(evaluarPlaca3(z, z.inicial!)).not.toBe("correcto");
    expect(evaluarPlaca3(z, z.solucion)).toBe("correcto");
  });

  it("plano: cada nivel trae uno, la referencia lo cumple y ninguna trampa", () => {
    for (let s = 1; s <= 40; s++) for (const n of NIVELES) {
      const z = generarProto(s, n)[RUTAS[String(n) as "1"].indexOf("esquema")]!.zonas[0]!;
      expect(z.plantilla).toBe(PLANOS[String(n) as "1"]);
      expect(evaluarPlaca3(z, z.solucion)).toBe("correcto");
      expect(evaluarPlaca3(z, codificar(montajeDe(z.esquema!)))).toBe("correcto");
      for (const t of z.trampas!) expect(evaluarPlaca3(z, t)).not.toBe("correcto");
    }
  });

  it("plano: vale reordenar en serie; no vale otro circuito que también encienda, y dice qué difiere", () => {
    const SW = "S:int:1", R = "R:470:1", R2 = "R:470:2", ROJO = "L:rojo:1", ROJO2 = "L:rojo:2", VERDE = "L:verde:1";
    const serie = "S:int R:470 L:rojo", z = { volts: 9, plantilla: "led", esquema: serie, opciones: [SW, R, ROJO] };
    expect(evaluarPlaca3(z, codificar(rama([SW, R, ROJO], 0)))).toBe("correcto");
    expect(calca(rama([ROJO, R, SW], 1), serie, 9)).toBe(true);
    expect(evaluarPlaca3(z, codificar(rama([R, ROJO], 0)))).toBe("mal"); // enciende, pero no es el plano
    expect(difEsquema(rama([R, ROJO], 0), serie, 9)).toMatch(/Falta en la placa: interruptor/);
    expect(difEsquema(rama([SW, R, ROJO], 0, [ROJO]), serie, 9)).toMatch(/al revés/);
    expect(difEsquema(rama([SW, R, ROJO], 0), "R:470 L:rojo", 9)).toMatch(/Sobra en la placa: interruptor/);
    expect(difEsquema(rama([SW, R, ROJO], 0), serie, 9)).toBeNull();
    const dos = "R:470 L:rojo/R:470 L:rojo";
    expect(calca(montajeDe(dos), dos, 9)).toBe(true);
    expect(difEsquema(rama([[R, R2], [ROJO, ROJO2]], 0), dos, 9)).toMatch(/2 caminos/); // mismas piezas y corrientes, otras uniones
    const solo = "S:int R:470 L:rojo/R:470 L:verde";
    const alReves = { piezas: [...rama([R, ROJO], 0).piezas, ...rama([SW, R2, VERDE], 1).piezas], cables: [...rama([R, ROJO], 0).cables, ...rama([SW, R2, VERDE], 1).cables] };
    expect(calca(montajeDe(solo), solo, 9)).toBe(true);
    expect(calca(alReves, solo, 9)).toBe(false); // el interruptor en la otra rama
  });

  it("el rival recibe los mismos retos en el mismo orden", () => {
    for (let s = 1; s <= 40; s++) for (const n of NIVELES) {
      const de = (r: boolean) => generarProto(s, n, r).map((p) => `${p.zonas[0]!.plantilla}${p.zonas[0]!.inicial ? "!" : ""}`);
      expect(de(true)).toEqual(de(false));
    }
    expect(generarProto(7, 1, true)).not.toEqual(generarProto(7, 1));
  });

  it("el bot sabe resolver cualquier pod con lo que ve", () => {
    for (let s = 1; s <= 40; s++) for (const n of NIVELES) for (const p of generarProto(s, n)) {
      const z = p.zonas[0]!;
      expect(candidatosPlaca3(z.plantilla as Plantilla, z.opciones, z.ajustable ? z.inicial : undefined).some((m) => evaluarPlaca3(z, codificar(m)) === "correcto"), `${s}/${n}/${z.plantilla}`).toBe(true);
    }
  });

  it("el árbitro manda el montaje averiado y no reparte sabotajes", () => {
    const recibidos: ServerMsg[] = [];
    let t = 0;
    const a = new Arbiter((p, m) => { if (p === "a") recibidos.push(m); }, { semilla: 3, nivel: 2, proto: true, mejorasDuelo: true, countdownMs: 0, now: () => t });
    for (const [p, alias] of [["a", "Ana"], ["b", "Beto"]] as const) { a.handle(p, { t: "hello", alias, version: PROTOCOL_VERSION }); a.handle(p, { t: "ready" }); }
    t += 100; a.tick();
    const start = recibidos.find((m) => m.t === "start") as Extract<ServerMsg, { t: "start" }>;
    expect(start.pod.zonas[0]).toMatchObject({ circuito: "placa3", enunciado: expect.any(String), inicial: expect.any(String) });
    expect(Object.values(ENUNCIADOS)).toContain(start.pod.zonas[0]!.enunciado);
    const pods = generarProto(3, 2);
    for (const [i, p] of pods.entries()) {
      t += 20000;
      a.handle("a", { t: "test", seq: i * 2 + 1, t0: t, zone: p.zonas[0]!.zona, pieza: p.zonas[0]!.solucion });
      t += 2000;
      a.handle("a", { t: "despachar", seq: i * 2 + 2, t0: t });
    }
    expect(recibidos.filter((m) => m.t === "result" && m.veredicto === "correcto")).toHaveLength(5);
    expect(recibidos.some((m) => m.t === "sabotaje" || m.t === "mejora-oferta")).toBe(false);
    expect(recibidos.some((m) => m.t === "end")).toBe(true);
  });
});

describe("multímetro: corriente y ohmios", () => {
  const z = { opciones: ["R:470:1", "L:rojo:1", "S:int:1"], volts: 9 };
  const m = montajeDe("S:int R:470 L:rojo");
  const cerrado: Montaje3 = { ...m, piezas: m.piezas.map((p) => (p.id.startsWith("S:") ? { ...p, g: true } : p)) };
  const barraMas = cerrado.cables.find((c) => c.some((h) => h.startsWith("+")))!;
  const sinPila: Montaje3 = { ...cerrado, cables: cerrado.cables.filter((c) => c !== barraMas) };
  const med = (x: Montaje3, modo: "corriente" | "ohmios", a: string, b: string) => medirPlaca3(z, codificar(x), modo, `${a}~${b}`) as { amperios?: number; ohmios?: number | null; aviso?: string };
  const pines = (clase: string) => { const p = cerrado.piezas.find((x) => x.id.startsWith(clase))!; return [`${p.f},${p.c}`, `${p.f + 1},${p.c}`]; };
  const r = pines("R:"), led = pines("L:");

  it("la corriente se mide en el hueco que deja un cable quitado", () => {
    const abierta = med(sinPila, "corriente", barraMas[0], barraMas[1]);
    expect(abierta.amperios).toBeCloseTo(7 / 470, 2);
  });
  it("en el hueco de un LED sin resistencia avisa en vez de marcar miles de mA", () => {
    const solo = montajeDe("L:rojo"), mas = solo.cables.find((c) => c.some((h) => h.startsWith("+")))!;
    const l = med({ ...solo, cables: solo.cables.filter((c) => c !== mas) }, "corriente", mas[0], mas[1]);
    expect(l.amperios).toBeUndefined();
    expect(l.aviso).toMatch(/200 mA/);
  });
  it("en paralelo o sobre la pila explica el error en vez de dar una cifra", () => {
    expect(med(cerrado, "corriente", r[0]!, r[1]!).aviso).toMatch(/quema/);
    expect(med(cerrado, "corriente", led[0]!, led[1]!).aviso).toMatch(/paralelo/);
    expect(med(cerrado, "corriente", "+3", "-3").aviso).toMatch(/Corto/);
    expect(med(cerrado, "corriente", barraMas[0], barraMas[1]).aviso).toMatch(/mismo punto/);
  });
  it("los ohmios se miden apagado: valor de la R, OL a través del LED y aviso con corriente", () => {
    expect(med(cerrado, "ohmios", r[0]!, r[1]!).aviso).toMatch(/Apaga/);
    expect(med(sinPila, "ohmios", r[0]!, r[1]!).ohmios).toBe(470);
    expect(med(sinPila, "ohmios", led[0]!, led[1]!).ohmios).toBeNull();
    expect(med(sinPila, "ohmios", "+3", "-3").aviso).toMatch(/Apaga/); // la pila sigue en las barras
  });
});
