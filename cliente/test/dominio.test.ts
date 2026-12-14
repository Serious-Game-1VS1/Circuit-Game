import { describe, expect, it } from "vitest";
import type { PodView, ServerMsg } from "../../spike/src/protocol";
import { anotarPista, anotarTanteo, cambios, claveDe, claves, habilidad, nombreDe, registrar, resumen, unir, type Dominio } from "../src/dominio";
import { inicial } from "../src/pantalla";
import { aplicarPartida, cargarPerfil, guardarPerfil, INSIGNIAS, naveElegida, navesDesbloqueadas, perfilNuevo, resultadoDe, type Resultado } from "../src/perfil";
import { lineasRepaso } from "../src/podio";

const res = (o: Partial<Resultado> = {}): Resultado => ({ puntos: 0, pods: 0, total: 5, quemadas: 0, limpios: 0, gano: false, nivel: 1, ...o });
const c = (aciertos: number, fallos: number) => ({ aciertos, fallos });
const pod: PodView = { numero: 1, zonas: [
  { zona: 0, nombre: "radar", circuito: "led", volts: 9, opciones: [], reparada: false },
  { zona: 1, nombre: "cabina", circuito: "luces", volts: 9, opciones: [], reparada: false }] };
const start = (despachados = 0) => ({ t: "start", despachados } as unknown as ServerMsg);
const fallo = (zona: number) => ({ t: "result", zona, veredicto: "poco" } as unknown as ServerMsg);
const despachado = { t: "despachado" } as unknown as ServerMsg;

describe("evidencia por concepto", () => {
  it("registrar un fallo no borra las pistas, y unir las suma", () => {
    let d = anotarPista({}, "led");
    d = registrar(d, fallo(0), pod);
    expect(d.led).toEqual({ aciertos: 0, fallos: 1, pistas: 1 });
    expect(unir(d, d).led).toEqual({ aciertos: 0, fallos: 2, pistas: 2 });
    expect(cambios({ led: c(3, 0) }, { led: { ...c(3, 0), pistas: 1 } })).toEqual([]);
  });
  it("resumen: repasar primero; completado con pista o fallo es logrado (lo dice el detalle); pod sin tiempo se repasa; sin intentos no es fila", () => {
    const d: Dominio = { led: c(0, 0), luces: c(2, 0), interruptor: { ...c(1, 0), pistas: 1 }, divisor: c(1, 2) };
    const r = resumen(d, ["abierto"]);
    expect(r.filas.map((f) => f.estado)).toEqual(["repasar", "repasar", "logrado", "logrado"]);
    expect(r.filas[0]!.detalle).toBe("1 reparada, 2 fallos");
    expect(r.filas[1]!.detalle).toBe("0 reparadas, 0 fallos, sin tiempo");
    expect(r.filas[3]!.detalle).toBe("1 reparada, 0 fallos, 1 pista");
    expect(resumen({ compuerta: c(3, 0) }).filas[0]!.detalle).toBe("3 niveles superados, 0 fallos");
  });
  it("el perfil guarda las pistas e ignora los datos viejos de predicción", () => {
    const disco = new Map<string, string>(), alm = { getItem: (k: string) => disco.get(k) ?? null, setItem: (k: string, v: string) => void disco.set(k, v) };
    guardarPerfil({ ...perfilNuevo("evi"), dominio: { led: { ...c(1, 0), pred: 1, pistas: 2 } as never } }, alm);
    expect(cargarPerfil("evi", alm).dominio.led).toEqual({ aciertos: 1, fallos: 0, pistas: 2 });
  });
});

describe("habilidad", () => {
  it("mínimo 3 intentos para puntuar", () => {
    expect(habilidad(c(2, 0))).toMatchObject({ puntuada: false, estrellas: 0 });
    expect(habilidad(undefined).intentos).toBe(0);
    expect(habilidad(c(3, 0))).toMatchObject({ puntuada: true, estrellas: 2 });
  });
  it("estrellas en los umbrales: 60 %, 80 % y 95 % con ≥ 5 intentos", () => {
    expect(habilidad(c(1, 2)).estrellas).toBe(0); // 33 %
    expect(habilidad(c(3, 2)).estrellas).toBe(1); // 60 %
    expect(habilidad(c(4, 1)).estrellas).toBe(2); // 80 %
    expect(habilidad(c(19, 1)).estrellas).toBe(3); // 95 %
  });
  it("3 estrellas pide 5 intentos aunque sea 100 %", () => {
    expect(habilidad(c(4, 0)).estrellas).toBe(2);
    expect(habilidad(c(5, 0)).estrellas).toBe(3);
  });
});

describe("registrar (conteo de la partida)", () => {
  it("fallos por veredicto y aciertos por pod despachado; led y cabina comparten concepto", () => {
    let d: Dominio = {};
    d = registrar(d, fallo(0), pod);
    d = registrar(d, { t: "result", zona: 0, veredicto: "correcto" } as unknown as ServerMsg, pod);
    d = registrar(d, despachado, pod);
    expect(d).toEqual({ led: c(1, 1), luces: c(1, 0) });
  });
  it("un start de partida nueva reinicia; el de reconexión no", () => {
    expect(registrar({ led: c(1, 1) }, start(0), pod)).toEqual({});
    expect(registrar({ led: c(1, 1) }, start(2), pod)).toEqual({ led: c(1, 1) });
  });
  it("tutorial/práctica a medias no cuentan: sin End, resultadoDe es null (nada se aplica)", () => {
    const a = { ...inicial(), fase: "taller" as const, station: "A" as const, practica: true };
    expect(resultadoDe(a, { ...a, despachados: 3 })).toBeNull();
  });
});

describe("aplicarPartida con dominio", () => {
  it("acumula por concepto y avisa de los que cambiaron, con flecha al subir", () => {
    const a = aplicarPartida(perfilNuevo("a"), res({ dominio: { luces: c(3, 0) } }));
    expect(a.perfil.dominio.luces).toEqual(c(3, 0));
    expect(a.eventos.habilidades).toEqual([{ clave: "luces", nombre: "Luces en paralelo (un camino cada una)", estrellas: 2, antes: 0 }]);
    const b = aplicarPartida(a.perfil, res({ dominio: { luces: c(1, 0) } }));
    expect(b.perfil.dominio.luces).toEqual(c(4, 0));
    expect(cambios({}, { led: c(1, 0) })).toEqual([]); // sin 3 intentos no se anuncia
  });
  it("sin dominio en el resultado no cambia habilidades", () => {
    expect(aplicarPartida(perfilNuevo("a"), res()).eventos.habilidades).toEqual([]);
  });
  it("«Dominio» sale con 3 estrellas y una sola vez", () => {
    const a = aplicarPartida(perfilNuevo("a"), res({ dominio: { fusible: c(5, 0) } }));
    expect(a.eventos.insignias.map((i) => i.id)).toContain("dominio");
    expect(aplicarPartida(a.perfil, res({ dominio: { fusible: c(1, 0) } })).eventos.insignias.map((i) => i.id)).not.toContain("dominio");
    expect(INSIGNIAS).toHaveLength(7);
  });
  it("el dominio sobrevive a guardar y cargar", () => {
    const a = aplicarPartida(perfilNuevo("dom"), res({ dominio: { led: c(2, 1) } }));
    guardarPerfil(a.perfil, null);
    expect(cargarPerfil("dom", null).dominio).toEqual({ led: c(2, 1) });
    expect(cargarPerfil("x", { getItem: () => JSON.stringify({ dominio: { led: { aciertos: "mal" } } }), setItem: () => {} }).dominio).toEqual({ led: c(0, 0) });
  });
});

describe("naves", () => {
  const con = (xp: number, insignias: string[] = []) => ({ ...perfilNuevo("a"), xp, insignias });
  it("una por rango", () => {
    expect(navesDesbloqueadas(con(0))).toEqual([1]);
    expect(navesDesbloqueadas(con(300))).toEqual([1, 2]);
    expect(navesDesbloqueadas(con(800))).toEqual([1, 2, 3]);
    expect(navesDesbloqueadas(con(1500))).toEqual([1, 2, 3, 4]);
  });
  it("la 5 con las 6 insignias; con 5 no", () => {
    const todas = INSIGNIAS.map((i) => i.id);
    expect(navesDesbloqueadas(con(0, todas))).toEqual([1, 5]);
    expect(naveElegida(con(0, todas))).toBe(5);
    expect(navesDesbloqueadas(con(1500, todas.slice(1)))).toEqual([1, 2, 3, 4]);
  });
  it("usa la elegida si está abierta; una bloqueada no vale; sin elegir, la mejor", () => {
    expect(naveElegida(con(800))).toBe(3);
    expect(naveElegida({ ...con(800), nave: 1 })).toBe(1);
    expect(naveElegida({ ...con(300), nave: 4 })).toBe(2);
    guardarPerfil({ ...con(800), nave: 2 }, null);
    expect(cargarPerfil("a", null).nave).toBe(2);
  });
  it("avisa de la nave nueva al subir de rango", () => {
    expect(aplicarPartida(perfilNuevo("a"), res({ puntos: 300 })).eventos.naves).toEqual(["Burbuja"]);
    expect(aplicarPartida(perfilNuevo("a"), res({ puntos: 10 })).eventos.naves).toEqual([]);
  });
});

describe("falla encadenada", () => {
  it("acertar la primera suma un acierto de su concepto; la segunda cuenta al despachar y sus fallos, como cualquier zona", () => {
    let d: Dominio = {};
    d = registrar(d, { t: "result", zona: 0, veredicto: "correcto", hayMas: true } as unknown as ServerMsg, pod);
    expect(d).toEqual({ led: c(1, 0) });
    d = registrar(d, fallo(0), pod); // fallo en la segunda
    d = registrar(d, despachado, { numero: 1, zonas: [pod.zonas[0]!] }); // la segunda, ya reparada
    expect(d).toEqual({ led: c(2, 1) });
  });
});

describe("tanteo", () => {
  it("cuenta como fallo del concepto y baja el porcentaje", () => {
    expect(anotarTanteo({ led: { aciertos: 3, fallos: 0 } }, "cabina").led).toEqual({ aciertos: 3, fallos: 1 });
  });
});

describe("protocolo 5: mecánicas y datos viejos", () => {
  it("voltaje suma en la clave vieja (empuje) y placa en la de placa3: los perfiles guardados siguen leyéndose sin migrar", () => {
    expect(claveDe("voltaje")).toBe("empuje");
    expect(claveDe("placa")).toBe("placa3");
    expect([claveDe("compuerta"), claveDe("reparacion")]).toEqual(["compuerta", "reparacion"]);
    expect(nombreDe("linterna")).toBeTruthy(); // familias del protocolo 4 ya borradas siguen con nombre
    expect(claves).not.toContain("voltaje");
    expect(lineasRepaso([{ circuito: "voltaje", pods: [3] }, { circuito: "compuerta", pods: [2] }], [{ circuito: "reparacion", pod: 1 }, { circuito: "placa", pod: 2 }])).not.toMatch(/undefined/);
  });
});
