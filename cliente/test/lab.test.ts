import { describe, expect, it } from "vitest";
import { hoyoAlReves, pilaAlReves } from "../src/placa3";
import { codificar, corrientes3, dañoLive, decodificar, medirPlaca3, rama, unir, validarProblema, type Montaje3 } from "../../spike/src/engine/placa3";
import { actual, anotar, avanzar, cargarInforme, cumple, guardarInforme, leccion, LECCIONES, miliamperios, pista, ramaMedida, textoInforme, textoSuma, textoVeredicto, totales, type Hecho, type Informe, type Leccion } from "../src/lab";

const ROJO = "L:rojo:1", ROJO2 = "L:rojo:2", VERDE = "L:verde:1", D = "D:1N4007:1", SW = "S:int:1", R = (v: number, n = 1) => `R:${v}:${n}`;
const REF: Record<string, Montaje3> = {
  protoboard: rama([R(470), ROJO], 0), polaridad: rama([R(470), ROJO], 0), resistencia: rama(["R:470:9", ROJO], 0), voltaje: rama([R(470), ROJO], 0),
  corriente: rama([R(470), ROJO], 0), ohmios: rama([R(470), ROJO], 0),
  pila: { ...rama([R(680), ROJO], 0), v: 12 },
  falla: rama([R(470), ROJO], 0), interruptor: rama([SW, R(470), ROJO], 0), serie: rama([R(330), ROJO, ROJO2], 0),
  paralelo: unir(rama([R(470), ROJO], 0), rama([R(470, 2), VERDE], 1)), plano: unir(rama([SW, R(470), ROJO], 0), rama([R(470, 2), VERDE], 1)), reto: rama([R(470), D, ROJO], 0),
};
const medida = (l: Leccion, m: Montaje3, modo: "tension" | "continuidad" | "corriente" | "ohmios", punto: string): Hecho => ({ t: "medida", m, modo, punto, lectura: medirPlaca3(l, codificar(m), modo, punto)! });
const comprobar = (l: Leccion, m: Montaje3): Hecho => ({ t: "comprobar", m, veredicto: cumple(l, m) ? "correcto" : "mal" });
const sin = (m: Montaje3, id: string): Montaje3 => ({ ...m, piezas: m.piezas.filter((p) => p.id !== id) });
/** Recorre los hechos en orden y devuelve cuántas tareas quedan cumplidas. */
const jugar = (l: Leccion, hechos: Hecho[]) => hechos.reduce((s, h) => avanzar(l, s, h), new Set<number>());

describe("Ruta Protoboard", () => {
  it("cada lección tiene una solución real con sus piezas y su montaje inicial aún no la cumple (salvo la de medir)", () => {
    expect(LECCIONES.map((l) => l.id)).toEqual(Object.keys(REF));
    for (const l of LECCIONES) {
      expect(validarProblema({ ...l, solucion: codificar(REF[l.id]!) }), l.id).toBeNull();
      expect(decodificar(codificar(l.inicial), l.opciones), l.id).not.toBeNull();
      expect(cumple(l, l.inicial), l.id).toBe(["voltaje", "corriente", "pila"].includes(l.id)); // aquí se parte de un circuito que funciona
    }
  });

  it("protoboard: la fila une, el canal separa y el circuito se comprueba", () => {
    const l = leccion("protoboard")!, v = l.inicial, ok = REF.protoboard!;
    expect(jugar(l, [medida(l, v, "continuidad", "0,0~1,0")]).size).toBe(0);
    expect([...jugar(l, [medida(l, v, "continuidad", "0,0~0,3"), medida(l, v, "continuidad", "0,2~0,7"), comprobar(l, ok)])]).toEqual([0, 1, 2]);
  });

  it("polaridad: al revés el LED se queda con los 9 V; girado enciende", () => {
    const l = leccion("polaridad")!, m = l.inicial;
    expect(miliamperios(l, m, ROJO)).toBeLessThan(0.1);
    expect(jugar(l, [medida(l, m, "tension", "1,1~2,1"), comprobar(l, REF.polaridad!)]).size).toBe(2);
  });

  it("pila: a 4,5 V alumbra poco, a 12 V va forzado y hay que cambiar la resistencia", () => {
    const l = leccion("pila")!, con = (v: number, r = 470) => ({ ...rama([R(r), ROJO], 0), v });
    expect(miliamperios(l, con(4.5), ROJO)).toBeLessThan(10);
    expect(miliamperios(l, con(12), ROJO)).toBeGreaterThan(20);
    expect(cumple(l, con(12))).toBe(false);
    expect(jugar(l, [{ t: "montaje", antes: l.inicial, m: con(4.5) }, medida(l, con(12), "tension", "0,0~1,0"), comprobar(l, con(9))]).size).toBe(2);
    expect(jugar(l, [{ t: "montaje", antes: l.inicial, m: con(4.5) }, medida(l, con(12), "tension", "0,0~1,0"), comprobar(l, con(12, 680))]).size).toBe(3);
    // cambiar la resistencia antes de medir no deja la lección atascada
    expect(jugar(l, [{ t: "montaje", antes: l.inicial, m: con(4.5) }, medida(l, con(12, 680), "tension", "0,0~1,0"), comprobar(l, con(12, 680))]).size).toBe(3);
  });

  it("amperímetro: con una resistencia muy pequeña puesta no dice que falta", () => {
    const l = leccion("resistencia")!, m = rama(["R:33:9", ROJO], 0), mas = m.cables.find((c) => c.some((h) => h.startsWith("+")))!;
    const r = medirPlaca3(l, codificar({ ...m, cables: m.cables.filter((c) => c !== mas) }), "corriente", mas.join("~"));
    expect(r).toMatchObject({ aviso: expect.stringMatching(/o es muy pequeña/) });
  });

  it("resistencia: pintada de 100 quema de verdad, de 2200 alumbra poco y de 470 cumple", () => {
    const l = leccion("resistencia")!, con = (r: number) => rama([`R:${r}:9`, ROJO], 0);
    expect(dañoLive(con(100), 9).map((x) => x.id)).toEqual([ROJO]);
    expect(miliamperios(l, con(2200), ROJO)).toBeCloseTo(3.2, 0);
    expect(miliamperios(l, con(470), ROJO)).toBeCloseTo(14.9, 0);
    expect(jugar(l, [{ t: "quemado" }, { t: "montaje", antes: l.inicial, m: con(2200) }, comprobar(l, con(470))]).size).toBe(3);
  });

  it("voltaje: 7 V en la R, 2 V en el LED y 9 V en la pila; medir otra cosa no cuenta", () => {
    const l = leccion("voltaje")!, m = l.inicial;
    expect(jugar(l, [medida(l, m, "tension", "+3~0,0")]).size).toBe(0);
    expect(jugar(l, [medida(l, m, "tension", "0,0~1,0"), medida(l, m, "tension", "1,1~2,1"), medida(l, m, "tension", "+3~-3")]).size).toBe(3);
  });

  it("corriente: en paralelo avisa; abriendo el camino se leen los mA", () => {
    const l = leccion("corriente")!, m = l.inicial, abierto: Montaje3 = { ...m, cables: m.cables.slice(1) };
    expect(jugar(l, [medida(l, m, "corriente", "+3~-3")]).size).toBe(0);
    expect([...jugar(l, [medida(l, m, "corriente", "0,0~1,0"), { t: "montaje", antes: m, m: abierto }, medida(l, abierto, "corriente", "+0~0,4"), comprobar(l, m)])]).toEqual([0, 1, 2, 3]);
  });

  it("ohmios: solo apagado; 470, la suma en serie y OL en el LED", () => {
    const l = leccion("ohmios")!, m = l.inicial, apagado: Montaje3 = { ...m, cables: m.cables.slice(1) };
    expect(jugar(l, [medida(l, m, "ohmios", "0,0~1,0")]).size).toBe(0);
    expect(jugar(l, [{ t: "montaje", antes: m, m: apagado }, medida(l, apagado, "ohmios", "0,0~1,0"), medida(l, apagado, "ohmios", "0,0~2,1"), medida(l, apagado, "ohmios", "2,2~3,2")]).size).toBe(4);
    // con la pila puesta: 2,2 V en la de 470 y 4,8 V en la de 1000, y cada una pide su medida
    const antes = [{ t: "montaje", antes: m, m: apagado } as Hecho, medida(l, apagado, "ohmios", "0,0~1,0"), medida(l, apagado, "ohmios", "0,0~2,1"), medida(l, apagado, "ohmios", "2,2~3,2")];
    expect(medida(l, m, "tension", "0,0~1,0")).toMatchObject({ lectura: { voltios: 2.24 } });
    expect(medida(l, m, "tension", "1,1~2,1")).toMatchObject({ lectura: { voltios: 4.76 } });
    expect(jugar(l, [...antes, medida(l, m, "tension", "0,0~1,0")]).size).toBe(5);
    expect(jugar(l, [...antes, medida(l, m, "tension", "1,1~2,1"), medida(l, m, "tension", "0,0~1,0")]).size).toBe(6);
  });

  it("falla: la continuidad delata el corte y arreglarlo cumple", () => {
    const l = leccion("falla")!;
    const m = l.inicial, apagado: Montaje3 = { ...m, cables: m.cables.slice(1) };
    expect(jugar(l, [medida(l, m, "continuidad", "2,3~-6")]).size).toBe(0); // con la pila puesta solo avisa
    expect(jugar(l, [{ t: "montaje", antes: m, m: apagado }, medida(l, apagado, "continuidad", "2,3~-6"), comprobar(l, REF.falla!)]).size).toBe(3);
  });

  it("interruptor: abierto, la tensión de la pila queda entre sus patas", () => {
    const l = leccion("interruptor")!, m = REF.interruptor!, abierto = sin(m, SW);
    const v: Hecho = { ...(medida(l, abierto, "tension", "0,0~1,0") as Extract<Hecho, { t: "medida" }>), m };
    expect(jugar(l, [comprobar(l, m), { t: "interruptor", m, abierto: true }, v]).size).toBe(3);
  });

  it("serie y paralelo: quitar un LED apaga o no al otro", () => {
    const s = leccion("serie")!, p = leccion("paralelo")!, sm = sin(REF.serie!, ROJO2), pm = sin(REF.paralelo!, VERDE);
    expect(miliamperios(s, sm, ROJO)).toBeLessThan(0.1);
    expect(miliamperios(p, pm, ROJO)).toBeGreaterThan(10);
    expect(jugar(s, [comprobar(s, REF.serie!), { t: "montaje", antes: REF.serie!, m: sm }]).size).toBe(2);
    expect(jugar(p, [comprobar(p, REF.paralelo!), { t: "montaje", antes: REF.paralelo!, m: pm }]).size).toBe(2);
  });

  it("plano: solo vale el dibujado, el veredicto dice qué difiere y abrir el interruptor apaga solo el rojo", () => {
    const l = leccion("plano")!, m = REF.plano!, sinSw = unir(rama([R(470), ROJO], 0), rama([R(470, 2), VERDE], 1));
    expect(cumple(l, sinSw)).toBe(false);
    expect(textoVeredicto(l, sinSw, "mal")).toMatch(/Falta en la placa: interruptor/);
    expect(pista(l, new Set(), sinSw, 2)).toMatch(/Falta en la placa: interruptor/);
    expect(miliamperios(l, sin(m, SW), ROJO)).toBeLessThan(0.1);
    expect(miliamperios(l, sin(m, SW), VERDE)).toBeGreaterThan(10);
    expect(jugar(l, [comprobar(l, m), { t: "interruptor", m, abierto: true }]).size).toBe(2);
  });

  it("reto: el diodo cae unos 0,7 V; sin diodo no cumple", () => {
    const l = leccion("reto")!, m = REF.reto!;
    expect(cumple(l, rama([R(470), ROJO], 0))).toBe(false);
    expect(jugar(l, [comprobar(l, m), medida(l, m, "tension", "1,1~2,1")]).size).toBe(2); // sin voltear la pila no se aprueba
    expect(jugar(l, [comprobar(l, m), { t: "voltear", m, invertida: true }, medida(l, m, "tension", "1,1~2,1")]).size).toBe(3);
    expect(jugar(l, [{ t: "voltear", m: rama([R(470), ROJO], 0), invertida: true }]).size).toBe(0);
    // al revés el diodo corta: sin corto, sin corriente y sin quemar nada
    const r = corrientes3(pilaAlReves(m), 9);
    expect(r.corto).toBe(false);
    expect(Object.keys(r.piezas).length).toBe(3);
    expect(Object.values(r.piezas).every((a) => Math.abs(a) < 1e-5)).toBe(true);
    expect(dañoLive(pilaAlReves(m), 9)).toEqual([]);
  });

  it("voltímetro con signo: puntas cambiadas marcan negativo y el paso se cumple igual", () => {
    const l = leccion("voltaje")!, m = l.inicial;
    expect((medirPlaca3(l, codificar(m), "tension", "0,0~1,0") as { voltios: number }).voltios).toBeCloseTo(6.99, 1);
    expect((medirPlaca3(l, codificar(m), "tension", "1,0~0,0") as { voltios: number }).voltios).toBeCloseTo(-6.99, 1);
    expect(jugar(l, [medida(l, m, "tension", "1,0~0,0")]).has(0)).toBe(true);
    expect((medirPlaca3(l, codificar(m), "tension", "-3~+3") as { voltios: number }).voltios).toBeCloseTo(-9, 1);
  });

  it("reto: con la pila al revés el voltímetro marca -9 V entre las barras y ese paso se cumple", () => {
    const l = leccion("reto")!, m = REF.reto!, punto = "+3~-3";
    const lectura = medirPlaca3(l, codificar(pilaAlReves(m)), "tension", punto.split("~").map((h) => hoyoAlReves(h as never)).join("~"))!;
    expect((lectura as { voltios: number }).voltios).toBeCloseTo(-9, 1);
    const h: Hecho = { t: "medida", m, modo: "tension", punto, lectura };
    expect(jugar(l, [comprobar(l, m), { t: "voltear", m, invertida: true }, h]).has(2)).toBe(true);
    expect(jugar(l, [comprobar(l, m), { t: "voltear", m, invertida: true }, medida(l, m, "tension", punto)]).has(2)).toBe(false); // al derecho marca +9
  });

  it("paralelo: medir las dos ramas con el amperímetro cumple el paso y la suma se explica", () => {
    const l = leccion("paralelo")!, m = REF.paralelo!, abierta = { ...m, cables: m.cables.slice(1) };
    const punto = `${m.cables[0]![0]}~${m.cables[0]![1]}`, amp = (medirPlaca3(l, codificar(abierta), "corriente", punto) as { amperios: number }).amperios;
    expect(ramaMedida(l, abierta, punto, amp)).toBe(ROJO);
    expect(ramaMedida(l, abierta, punto, 0.05)).toBeNull();
    expect(textoSuma([14.9, 14.4])).toMatch(/^14,9 \+ 14,4 da 29,3 mA\./);
    const h = (ramas: number): Hecho => ({ ...medida(l, abierta, "corriente", punto) as Extract<Hecho, { t: "medida" }>, ramas });
    expect(jugar(l, [comprobar(l, m), h(1)]).has(1)).toBe(false);
    expect(jugar(l, [comprobar(l, m), h(2)]).has(1)).toBe(true);
  });

  it("amperímetro como cable: puentear la resistencia quema el LED; en el hueco pasan 14,9 mA", () => {
    const l = leccion("corriente")!, m = l.inicial;
    expect(dañoLive({ ...m, cables: [...m.cables, ["0,1", "1,0"]] }, 9).map((x) => x.id)).toEqual([ROJO]);
    expect(miliamperios(l, { ...m, cables: [...m.cables.slice(1), ["+0", "0,4"]] }, ROJO)).toBeCloseTo(14.9, 1);
  });

  it("corriente: quitar el cable con el LED quemado también cuenta", () => {
    const l = leccion("corriente")!, q = sin(l.inicial, ROJO);
    expect(avanzar(l, new Set([0]), { t: "montaje", antes: q, m: { ...q, cables: q.cables.slice(1) } }).has(1)).toBe(true);
  });

  it("polaridad: girar antes de medir no obliga a reiniciar", () => {
    const l = leccion("polaridad")!, girado = REF.polaridad!;
    expect(jugar(l, [medida(l, girado, "tension", "1,1~2,1"), comprobar(l, girado)]).size).toBe(2);
  });

  it("pistas escalonadas: la primera no dicta la solución", () => {
    const p = leccion("polaridad")!, r = leccion("resistencia")!;
    expect(pista(p, new Set([0]), p.inicial, 1)).not.toMatch(/Girar/);
    expect(pista(p, new Set([0]), p.inicial, 9)).toMatch(/Girar/);
    expect(pista(r, new Set(), r.inicial, 2)).not.toMatch(/marrón-negro-marrón/);
    expect(pista(r, new Set(), r.inicial, 3)).toMatch(/marrón-negro-marrón/);
    expect(r.tareas[0]!.texto + r.tareas[1]!.texto).not.toMatch(/marrón|rojo-rojo/);
  });

  it("COMPROBAR antes de su paso no cumple nada ni felicita", () => {
    for (const id of ["pila", "corriente"]) { const l = leccion(id)!; expect(jugar(l, [comprobar(l, l.inicial)]).size, id).toBe(0); }
    const l = leccion("pila")!;
    expect(textoVeredicto(l, l.inicial, "correcto", true)).toBe("El circuito funciona, pero falta el paso de arriba.");
  });

  it("pistas y veredictos hablan del montaje y sin palabras de otro botón", () => {
    for (const l of LECCIONES) for (const veces of [1, 2]) expect(pista(l, new Set(), l.inicial, veces)).not.toMatch(/CHECK/);
    const l = leccion("resistencia")!;
    expect(textoVeredicto(l, rama(["R:2200:9", ROJO], 0), "poco")).toMatch(/3,2 mA/);
    expect(actual(l, new Set([0, 2]))).toBe(1);
    expect(textoVeredicto(l, rama(["R:480:9", ROJO], 0), "correcto")).toMatch(/480 Ω no es un valor comercial; usa 470 Ω/);
    expect(textoVeredicto(l, rama(["R:470:9", ROJO], 0), "correcto")).not.toMatch(/comercial/);
  });

  it("evidencia: se guarda por alias y repetir una lección terminada no la cambia", () => {
    const m = new Map<string, string>(), d = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    let inf: Informe = anotar({}, "serie", (r) => { r.medidas = 2; r.hecha = true; r.quemados = 1; });
    inf = anotar(inf, "serie", (r) => { r.quemados = 9; });
    guardarInforme("Ana", inf, d);
    expect(cargarInforme(" ana ", d)).toEqual(inf);
    expect(totales(inf)).toMatchObject({ hechas: 1, medidas: 2, quemados: 1 });
    expect(textoInforme("Ana", inf)).toContain("En serie | 0 | 2 | 1 | 0 | 0 | 0");
    const con = anotar(anotar({}, "serie", (r) => { r.cortos = 1; r.fusibles = 2; }), "voltaje", (r) => { r.fusibles = 1; });
    expect(totales(con)).toMatchObject({ cortos: 1, fusibles: 3 });
    expect(textoInforme("Ana", con)).toContain("cortos: 1 · fusibles fundidos: 3");
    expect(totales({ serie: { comprobaciones: 0, quemados: 0, medidas: 0, pistas: 0, hecha: true } })).toMatchObject({ cortos: 0, fusibles: 0 }); // informe viejo, sin esos campos
  });
});
