import { describe, expect, it } from "vitest";
import { inicial, type Pantalla } from "../src/pantalla";
import { firmaEnd, aplicarPartida, cargarPerfil, guardarPerfil, INSIGNIAS, mecanicaElegida, naveDeCarrera, naveRival, NOMBRE_MECANICA, perfilNuevo, registrarTotal, progresoRango, rangoDe, registrarTiempo, resultadoDe, UMBRALES_MEDALLA, type Resultado } from "../src/perfil";

const res = (o: Partial<Resultado> = {}): Resultado => ({ puntos: 0, pods: 0, total: 5, quemadas: 0, limpios: 0, gano: false, nivel: 1, ...o });
const ids = (r: ReturnType<typeof aplicarPartida>) => r.eventos.insignias.map((i) => i.id);

describe("aplicarPartida", () => {
  it("suma XP y estadísticas", () => {
    const { perfil, eventos } = aplicarPartida(perfilNuevo("ana"), res({ puntos: 220, pods: 2, limpios: 1, gano: true }));
    expect(perfil).toMatchObject({ xp: 220, partidas: 1, ganadas: 1, pods: 2, limpios: 1 });
    expect(eventos).toMatchObject({ xp: 220, rango: null });
  });
  it("avisa del rango nuevo solo al cruzarlo", () => {
    const a = aplicarPartida(perfilNuevo("ana"), res({ puntos: 300 }));
    expect(a.eventos.rango).toBe("Técnico");
    expect(aplicarPartida(a.perfil, res({ puntos: 10 })).eventos.rango).toBeNull();
  });
  it("partida sin pods: suma la partida, sin insignias de pods", () => {
    const a = aplicarPartida(perfilNuevo("ana"), res());
    expect(a.perfil.partidas).toBe(1);
    expect(ids(a)).toEqual([]);
  });
  it("las insignias salen una sola vez", () => {
    const a = aplicarPartida(perfilNuevo("ana"), res({ puntos: 100, pods: 1 }));
    expect(ids(a)).toEqual(["primer-pod", "sin-quemadas"]);
    expect(ids(aplicarPartida(a.perfil, res({ puntos: 100, pods: 1 })))).toEqual([]);
    expect(ids(aplicarPartida(perfilNuevo("ana"), res({ puntos: 100, pods: 1, mecanica: "compuerta" })))).toEqual(["primer-pod"]); // en la compuerta no hay nada que quemar
  });
  it("racha limpia, ganador y constante", () => {
    expect(ids(aplicarPartida(perfilNuevo("a"), res({ pods: 3, limpios: 3, quemadas: 1, gano: true })))).toEqual(["primer-pod", "racha-limpia", "ganador"]);
    let p = perfilNuevo("a");
    for (let i = 0; i < 4; i++) p = aplicarPartida(p, res()).perfil;
    expect(ids(aplicarPartida(p, res()))).toEqual(["constante"]);
  });
  it("despachar los pods del nivel 1 abre el nivel 2, con insignia y aviso una sola vez", () => {
    const a = aplicarPartida(perfilNuevo("a"), res({ pods: 5 }));
    expect(a.perfil.nivelDesbloqueado).toBe(2);
    expect(ids(a)).toContain("nivel-2");
    expect(a.eventos.nivel2).toBe(true);
    const b = aplicarPartida(a.perfil, res({ pods: 5 }));
    expect(ids(b)).not.toContain("nivel-2");
    expect(b.eventos.nivel2).toBe(false);
  });
  it("no abre el nivel 2: partida incompleta, Oleadas o partida de nivel 2", () => {
    for (const r of [res({ pods: 4 }), res({ pods: 9, total: Infinity }), res({ pods: 5, nivel: 2 })]) expect(aplicarPartida(perfilNuevo("a"), r).perfil.nivelDesbloqueado).toBe(1);
  });
  it("el desbloqueo se guarda y se carga", () => {
    guardarPerfil(aplicarPartida(perfilNuevo("desb"), res({ pods: 5 })).perfil, null);
    expect(cargarPerfil("desb", null).nivelDesbloqueado).toBe(2);
  });
  it("selector de pod: el guardado si es una mecánica; si no, compuerta", () => {
    expect(mecanicaElegida({ getItem: () => "voltaje" })).toBe("voltaje");
    expect([null, "mixto", "freno"].map((v) => mecanicaElegida({ getItem: () => v }))).toEqual(["compuerta", "compuerta", "compuerta"]);
    expect(mecanicaElegida({ getItem: () => { throw new Error("sin disco"); } })).toBe("compuerta");
    expect(Object.values(NOMBRE_MECANICA)).toEqual(["COMPUERTA", "REPARACIÓN", "VOLTAJE", "PLACA"]);
  });
  it("mejor tiempo total por mecánica: cada pod lleva su marca", () => {
    const a = registrarTotal(perfilNuevo("a"), "voltaje", 90_000);
    expect(a.previo).toBeUndefined();
    const b = registrarTotal(a.perfil, "voltaje", 80_000), c = registrarTotal(b.perfil, "placa", 120_000);
    expect(b.previo).toBe(90_000);
    expect(c.perfil.totales).toEqual({ voltaje: 80_000, placa: 120_000 });
    expect(registrarTotal(c.perfil, "voltaje", 99_000).perfil.totales.voltaje).toBe(80_000);
  });
});

describe("rangos y catálogo", () => {
  it("rango y progreso al siguiente", () => {
    expect(rangoDe(299).nombre).toBe("Novato");
    expect(progresoRango(100)).toEqual({ actual: "Novato", siguiente: "Técnico", n: 100, m: 300 });
    expect(progresoRango(800)).toEqual({ actual: "Experto", siguiente: "Maestro", n: 0, m: 700 });
    expect(progresoRango(9999)).toEqual({ actual: "Maestro", siguiente: null, n: 0, m: 0 });
  });
  it("el catálogo no repite ids", () => {
    expect(new Set(INSIGNIAS.map((i) => i.id)).size).toBe(INSIGNIAS.length);
  });
});

describe("resultadoDe", () => {
  const end = { t: "end" as const, phase: "fin" as const, winner: "A" as const, reason: "tiempo", score: { A: { alias: "a", despachados: 2, quemadas: 1 } }, carrera: { A: { pod: 1, llamas: 1, podMs: [], repasar: [] } } };
  const taller: Pantalla = { ...inicial(), fase: "taller", station: "A", nivel: 1 };
  it("duelo: puntos, limpios y victoria; no repite al pasar de carrera a podio", () => {
    const carrera: Pantalla = { ...taller, fase: "carrera", end };
    expect(resultadoDe(taller, carrera)).toMatchObject({ puntos: 210, pods: 2, quemadas: 1, limpios: 1, gano: true });
    expect(resultadoDe(carrera, { ...carrera, fase: "podio" })).toBeNull();
  });
  it("práctica: limpios 0 y sin ganar", () => {
    const r = resultadoDe({ ...taller, practica: true }, { ...inicial(), end: { ...end, carrera: undefined, winner: null } });
    expect(r).toMatchObject({ puntos: 190, limpios: 0, gano: false });
  });
  it("práctica con winner A del árbitro: no suma ganadas ni da «Ganador»", () => {
    const r = resultadoDe({ ...taller, practica: true }, { ...inicial(), end: { ...end, carrera: undefined, winner: "A" } })!;
    expect(r.gano).toBe(false);
    const a = aplicarPartida(perfilNuevo("a"), r);
    expect(a.perfil.ganadas).toBe(0);
    expect(ids(a)).not.toContain("ganador");
  });
  it("duelo ganado por abandono del rival: sin «Ganador»", () => {
    const r = resultadoDe(taller, { ...taller, fase: "carrera", end: { ...end, reason: "abandono" } })!;
    expect(r.gano).toBe(false);
    expect(ids(aplicarPartida(perfilNuevo("a"), r))).not.toContain("ganador");
  });
  it("End reenviado tras recargar: la misma firma se reconoce y se guarda", () => {
    const f = firmaEnd(end, "ABC123");
    expect(f).toBe(firmaEnd({ ...end }, "ABC123"));
    expect(f).not.toBe(firmaEnd(end, "XYZ789"));
    const a = aplicarPartida(perfilNuevo("a"), res({ puntos: 50 }), f);
    expect(a.perfil.ultimoEnd).toBe(f);
    guardarPerfil(a.perfil, null);
    expect(cargarPerfil("a", null).ultimoEnd).toBe(f); // quien llama (main.ts) no aplica si coincide
  });
  it("partida anulada no cuenta", () => {
    expect(resultadoDe(taller, { ...taller, fase: "fin", end: { ...end, phase: "anulada" } })).toBeNull();
  });
});

describe("almacenamiento", () => {
  const roto = { getItem: () => { throw new Error("no"); }, setItem: () => { throw new Error("no"); } };
  it("si falla no lanza y el perfil se queda en memoria", () => {
    const p = { ...perfilNuevo("Zoe"), xp: 50 };
    expect(() => guardarPerfil(p, roto)).not.toThrow();
    expect(cargarPerfil("zoe", roto).xp).toBe(50); // clave por alias en minúsculas
    expect(() => cargarPerfil("x", null)).not.toThrow();
  });
  it("si el disco falla (cuota), lo último guardado en memoria gana al disco viejo", () => {
    const viejo = { getItem: () => JSON.stringify({ xp: 10 }), setItem: () => { throw new Error("cuota"); } };
    guardarPerfil({ ...perfilNuevo("Lu"), xp: 90 }, viejo);
    expect(cargarPerfil("lu", viejo).xp).toBe(90);
  });
  it("datos corruptos dan un perfil nuevo", () => {
    expect(cargarPerfil("mal", { getItem: () => "{no json", setItem: () => {} })).toEqual(perfilNuevo("mal"));
  });
});

describe("récord personal por pod", () => {
  it("la primera vez solo registra la marca, sin medalla", () => {
    const r = registrarTiempo(perfilNuevo("a"), 1, 2, 40_000);
    expect(r.medalla).toBeNull();
    expect(r.perfil.records).toEqual({ "1-2": 40_000 });
  });
  it("oro al igualar o mejorar la marca (y la actualiza), plata y bronce según los umbrales, nada si se pasa", () => {
    const base = registrarTiempo(perfilNuevo("a"), 1, 2, 40_000).perfil;
    const mejor = registrarTiempo(base, 1, 2, 30_000);
    expect(mejor.medalla).toBe("oro");
    expect(mejor.perfil.records["1-2"]).toBe(30_000);
    expect(registrarTiempo(base, 1, 2, 40_000).medalla).toBe("oro");
    expect(registrarTiempo(base, 1, 2, 40_000 * UMBRALES_MEDALLA.plata).medalla).toBe("plata");
    expect(registrarTiempo(base, 1, 2, 40_000 * UMBRALES_MEDALLA.bronce).medalla).toBe("bronce");
    const peor = registrarTiempo(base, 1, 2, 80_000);
    expect(peor.medalla).toBeNull();
    expect(peor.perfil.records["1-2"]).toBe(40_000); // la marca no empeora
  });
  it("cada nivel y número de pod tiene su marca; se guarda y se lee del almacén; datos raros se ignoran", () => {
    const p = registrarTiempo(registrarTiempo(perfilNuevo("rec"), 1, 1, 10_000).perfil, 2, 1, 20_000).perfil;
    expect(p.records).toEqual({ "1-1": 10_000, "2-1": 20_000 });
    guardarPerfil(p, null);
    expect(cargarPerfil("rec", null).records).toEqual(p.records);
    expect(cargarPerfil("x", { getItem: () => JSON.stringify({ records: { "1-1": -3, "1-2": "a", "1-3": 5 } }), setItem: () => {} }).records).toEqual({ "1-3": 5 });
  });
});


describe("bienvenida del menú", () => {
  it("primer uso, con partidas y con nivel 2", async () => {
    const { bienvenida, perfilNuevo } = await import("../src/perfil");
    expect(bienvenida(perfilNuevo("ana"))).toBe("Bienvenido al taller.");
    const p = { ...perfilNuevo("ana"), partidas: 2, xp: 180 };
    expect(bienvenida(p)).toBe("Hola, ana. Te faltan 120 XP para Técnico.");
  });
});

describe("nave del rival", () => {
  it("sale del alias: estable y entre 1 y 5", () => {
    for (const a of ["Bot", "Ana", "x", "Rival 2"]) { const n = naveRival(a, 0); expect(n).toBe(naveRival(` ${a.toUpperCase()} `, 0)); expect(n).toBeGreaterThanOrEqual(1); expect(n).toBeLessThanOrEqual(5); }
  });
  it("nunca es la misma que la tuya (bot o persona)", () => {
    for (const mia of [1, 2, 3, 4, 5]) {
      expect(naveRival(undefined, mia, true)).not.toBe(mia);
      for (const a of ["Bot", "Ana", "x", "Rival 2", "Lucía", "zz"]) { const n = naveRival(a, mia); expect(n).not.toBe(mia); expect(n).toBeGreaterThanOrEqual(1); expect(n).toBeLessThanOrEqual(5); }
    }
  });
  it("la carrera muestra la nave con la que corriste, aunque al acabar se desbloquee otra", () => {
    guardarPerfil(perfilNuevo("corre"), null);
    expect(naveDeCarrera("corre", true)).toBe(1);
    guardarPerfil({ ...perfilNuevo("corre"), xp: 999_999 }, null); // la partida subió de rango: se abre una nave mejor
    expect(naveDeCarrera("corre")).toBe(1);
    expect(naveDeCarrera("corre", true)).toBeGreaterThan(1); // la siguiente partida ya sale con la nueva
  });
});
