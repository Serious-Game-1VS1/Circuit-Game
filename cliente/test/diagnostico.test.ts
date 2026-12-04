import { describe, expect, it, vi } from "vitest";
vi.mock("phaser", () => ({ Scene: class {} })); // lógica pura: el motor no corre en Node
import type { Circuito } from "../../spike/src/protocol";
import { esDiagnostico, piezaMarcada, RETO, TEXTO_AVERIA, textoOpcion, vistaDeVeredicto } from "../src/vista";
import { ayudaTras } from "../src/ayuda";
import { avisoEnviado } from "../src/sabotaje";
import { repasar } from "../src/dominio";
import { tarjetasRecompensa } from "../src/podio";
import { mecanica } from "../src/tutorial";
import { DIAGNOSTICO_CLIENTE } from "../src/config";
import { PracticaTransport } from "../src/practica";
import { ContraBotTransport } from "../src/contraBot";
import { Net } from "../src/net";
import type { Transport } from "../../spike/src/transport/transport";

const DIAG = "diagnostico" as Circuito; // llega con el tipo viejo (ver Familia)

describe("Diagnóstico en el cliente", () => {
  it("textos: reto, marca, fallo sin quemar y la avería tras acertar", () => {
    expect(esDiagnostico(DIAG)).toBe(true);
    expect(piezaMarcada("marcar:3")).toBe(3);
    expect(piezaMarcada("3:r470")).toBe(0);
    expect(textoOpcion("marcar:2", DIAG)).toBe("Pieza 2");
    expect(RETO.diagnostico).toBeTruthy();
    expect(vistaDeVeredicto("mal", DIAG)).toMatchObject({ quemado: false, cortocircuito: false, mensaje: "Esa pieza está sana. Prueba con otra." });
    expect(TEXTO_AVERIA).toEqual({ abierto: "Estaba cortada.", corto: "En corto: no frenaba nada.", valor: "Tenía otro valor." });
  });

  it("ayuda por niveles: pista general a 2 fallos y el multímetro a 4, sin decir la pieza", () => {
    const v = vistaDeVeredicto("mal", DIAG), modo = { enLinea: false, tutorial: false };
    expect(ayudaTras(2, DIAG, "poco", modo)).toEqual({ nivel: 2, texto: "Pista: mide en cada tramo." });
    expect(ayudaTras(4, DIAG, "poco", modo)).toMatchObject({ nivel: 4, obj: "tension" });
    expect(JSON.stringify(ayudaTras(4, DIAG, "poco", modo))).not.toMatch(/marcar:\d|pieza \d/i);
    expect(v.aguja).toBe("poco");
  });

  it("mini-tutorial: ≤ 6 pasos de ≤ 8 palabras y el único tutorial con Diagnóstico encendido", () => {
    const m = mecanica("diagnostico")!;
    expect(m.pasos.length).toBeLessThanOrEqual(6);
    for (const p of m.pasos) expect(p.texto.split(/\s+/).length, p.texto).toBeLessThanOrEqual(8);
    expect(m.diagnostico).toBe(true);
    expect(mecanica("cadena")!.diagnostico).toBeUndefined();
    const t = new PracticaTransport(m.nivel, m.semilla, false, m.pod, true);
    expect(t.arbiter.pods[0]!.zonas.map((z) => z.circuito as string)).toEqual(["diagnostico"]);
  });

  it("apagada: Práctica y Jugar solo no sortean ni Diagnóstico ni pieza muerta", () => {
    expect(DIAGNOSTICO_CLIENTE).toBe(false);
    for (let s = 1; s <= 30; s++) for (const nivel of [1, 2] as const) for (const t of [new PracticaTransport(nivel, s), new ContraBotTransport(nivel, s)])
      for (const pods of [t.arbiter.pods, t.arbiter.podsB]) expect(pods.flatMap((p) => p.zonas.map((z) => z.circuito as string)).filter((c) => c === "cadena" || c === "diagnostico")).toEqual([]);
  });

  it("encendido en Práctica y Jugar solo con DIAGNOSTICO_CLIENTE; Jugar solo con mejoras del árbitro", () => {
    expect(new PracticaTransport(1, 5).arbiter.diagnostico).toBe(DIAGNOSTICO_CLIENTE);
    const bot = new ContraBotTransport(1, 5);
    expect(bot.arbiter.diagnostico).toBe(DIAGNOSTICO_CLIENTE);
    expect(bot.arbiter.mejorasDuelo).toBe(true);
    expect(new ContraBotTransport(1, 5, "normal", { diagnostico: false }).arbiter.diagnostico).toBe(false);
  });
});

describe("Práctica sin fin y Jugar solo", () => {
  it("«Qué repasar» de la práctica: conceptos con fallos, de más a menos", () => {
    expect(repasar({ led: { aciertos: 3, fallos: 1 }, fusible: { aciertos: 0, fallos: 4 }, luces: { aciertos: 2, fallos: 0 } })).toEqual(["Elegir el fusible", "Frenar la corriente del LED"]);
    const ev = { xp: 10, insignias: [], rango: null, habilidades: [], naves: [], oleada: { pods: 7, racha: 3, record: 9, nuevo: false, repasar: [] } };
    expect(tarjetasRecompensa(ev).map((t) => t.titulo)).toEqual(["Pods reparados: 7", "Qué repasar"]);
  });

  it("aviso del sabotaje contra el bot: qué pierde (≤ 8 palabras)", () => {
    for (const t of ["humo", "enfriamiento", "sin-pista"] as const) expect(avisoEnviado(t, "el BOT").split(" ").length).toBeLessThanOrEqual(8);
    expect(avisoEnviado("sin-pista", "el BOT")).toBe("Sabotaje enviado: el BOT se queda sin PISTA.");
    expect(avisoEnviado("humo")).toBe("¡Sabotaje enviado: humo!"); // sin quien, el texto de siempre
  });

  it("OTRA VEZ repite la misma partida en solitario (modo, nivel, dificultad, alias) y en línea no hay a qué volver", async () => {
    const duelo: Transport = { onMessage: () => {}, create: async () => {}, join: async () => {}, send: () => {}, close: async () => {} };
    const net = new Net(duelo);
    await net.jugarSolo("ana", 2, "dificil");
    expect(net.ultima).toEqual({ alias: "ana", nivel: 2, dificultad: "dificil" });
    await net.otraVez();
    expect(net.botDificultad).toBe("dificil");
    await net.practicar("ana", 3, false, true);
    expect(net.ultima).toEqual({ alias: "ana", nivel: 3, oleadas: true });
    await net.salir();
    await net.practicar("ana", 1, true, false, "diagnostico");
    expect(net.ultima).toBeNull(); // tras un tutorial no hay «otra vez»
    await net.salir();
  });

  it("mejoras del árbitro en Jugar solo: la oferta queda para el Taller y la elección viaja como elegir-mejora", () => {
    const enviados: unknown[] = [];
    const duelo: Transport = { onMessage: () => {}, create: async () => {}, join: async () => {}, send: (m) => enviados.push(m), close: async () => {} };
    const net = new Net(duelo);
    net.onMessage({ t: "mejora-oferta", opciones: ["escudo", "multimetro"] });
    expect(net.ofertaDuelo).toEqual(["escudo", "multimetro"]);
    net.elegirMejoraDuelo("multimetro");
    expect(net.ofertaDuelo).toBeNull();
    expect(enviados.at(-1)).toMatchObject({ t: "elegir-mejora", id: "multimetro" });
    net.onMessage({ t: "mejora-activa", id: "multimetro" });
    expect(net.mejoras.multimetro).toBe(true);
    net.onMessage({ t: "mejora-activa", id: null });
    expect(net.mejoras.multimetro).toBe(false);
  });
});
