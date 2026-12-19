import { afterEach, describe, expect, it } from "vitest";
import { cerradosCompuerta, debeAbrir, evaluarEjercicio, fallaCompuerta, jugadaCompuerta } from "../../spike/src/engine/ejercicios";
import { duracionReloj, fijarModoReloj, reiniciarAccesibilidad, relojDeAprender } from "../src/accesibilidad";
import { analizarCompuerta, NIV_COMPUERTA } from "../../spike/src/engine/ejercicios";
import { candidatosCompuerta } from "../../spike/src/engine/ejercicios/compuerta";
import { pistaNovato } from "../src/retos/compuertaAviso";
import { avisoDeMas, pistaCables, borneCerca, CABLES_NIVEL, faltaCompuerta, cableable, Ciclo, LEYENDA, quien, colaPrueba, completo, conectar, diagnostico, HOLD_MS, LLEGADA_MS, ASOMA_MS, PAUSA_MS, textoCaso, estadoBotones, tocarBorne, TOPE_CABLES } from "../src/retos/compuerta";

describe("compuerta (lógica pura de la pantalla)", () => {
  it("la cola tiene los 2^k casos; con 8, los 4 primeros (A suelto) mezclan abre y no abre", () => {
    expect(colaPrueba(0)).toHaveLength(4);
    for (let s = 0; s < 30; s++) {
      const c = colaPrueba(2);
      expect(new Set(c.map(String)).size).toBe(8);
      expect(c.slice(0, 4).every((r) => !r[0])).toBe(true);
      expect(new Set(c.slice(0, 4).map((r) => debeAbrir(2, r))).size).toBe(2);
    }
  });
  it("lo que la pantalla prueba y lo que el árbitro juzga coinciden", () => {
    const serie: [string, string][] = [["P", "A1"], ["A2", "B1"], ["B2", "N"]];
    expect(evaluarEjercicio({ tipo: "compuerta", nivel: 0 }, jugadaCompuerta(serie) + "#1")).toBe("correcto");
    expect(fallaCompuerta(1, serie)).not.toBeNull();
    expect(evaluarEjercicio({ tipo: "compuerta", nivel: 1 }, jugadaCompuerta(serie))).toBe("mal");
  });
  it("cables: sin repetir, sin bucles, como mucho 8", () => {
    const c: [string, string][] = [];
    expect(conectar(c, "P", "A1")).toBe(true);
    expect(conectar(c, "A1", "P")).toBe(false);
    expect(conectar(c, "N", "N")).toBe(false);
    for (const b of ["A2", "B1", "B2", "N", "C1", "C2"]) conectar(c, "P", b);
    conectar(c, "A1", "N");
    expect(c).toHaveLength(TOPE_CABLES);
    expect(conectar(c, "A1", "B1")).toBe(false);
  });
  it("estado del botón y diagnóstico de los 3 niveles (sin dar el cableado)", () => {
    expect(textoCaso(0, [true, true])).toBe("PULSA A Y B → ABIERTA");
    expect(textoCaso(0, [true, false])).toBe("PULSA A → CERRADA");
    expect(textoCaso(1, [false, false])).toBe("SUELTA TODO → CERRADA");
    expect(textoCaso(2, [true, false, false])).toBe("PULSA A → ABIERTA");
    expect(textoCaso(2, [true, false, true])).toBe("PULSA A Y C → CERRADA"); // C es NC: pulsado, corta
    // ESCLUSA
    expect(diagnostico(0, [true, false], true, true)).toBe("Con solo A pulsado, se abrió y no debía. La corriente esquivó el suelto (regla A Y B): sobra el camino que no pasa por B.");
    expect(diagnostico(0, [false, false], true, true)).toMatch(/no pasa por A ni por B\.$/);
    expect(diagnostico(0, [true, true], false, true)).toBe("Con A y B pulsados, no abrió y debía abrir. Así debe pasar corriente y se corta: falta un camino que pase por A y por B.");
    // ALARMA: con los dos pulsados basta uno (antes decía «pase solo por A y B»)
    expect(diagnostico(1, [true, true], false, true)).toBe("Con A y B pulsados, no abrió y debía abrir. Así debe pasar corriente y se corta: falta un camino por A o por B.");
    expect(diagnostico(1, [false, true], false, true)).toMatch(/^Con solo B pulsado, .*que pase por B\.$/);
    expect(diagnostico(1, [false, false], true, true)).toMatch(/^Sin pulsar nada, se abrió .*no pasa por A ni por B\.$/);
    // CABINA: culpa a C si abrió con C pulsado, y a los pilotos si abrió sin pulsar nada
    expect(diagnostico(2, [true, false, true], true, true)).toMatch(/La corriente rodeó C \(pulsado, debe cortar\): sobra el camino que no pasa por C\.$/);
    expect(diagnostico(2, [true, true, true], true, true)).toMatch(/no pasa por C\.$/);
    expect(diagnostico(2, [false, false, false], true, true)).toMatch(/no pasa por A ni por B\.$/);
    expect(diagnostico(2, [true, true, false], false, true)).toMatch(/falta un camino por C y por A o por B\.$/);
    expect(diagnostico(2, [false, true, false], false, true)).toMatch(/^Con solo B pulsado, .*que pase por B y por C\.$/);
    for (let n = 0; n < 3; n++) for (const r of colaPrueba(n)) for (const l of [true, false]) for (const rep of [false, true]) expect(diagnostico(n, r, l, rep)).not.toMatch(/[AB][12]|cable/); // nunca dice dónde cablear
  });
  it("diagnóstico escalonado: la 1.ª vez dice qué pasó, por qué y qué mirar; el camino que sobra o falta, si el mismo caso vuelve a fallar", () => {
    expect(diagnostico(0, [true, false], true)).toBe("Con solo A pulsado, se abrió y no debía. La corriente esquivó el suelto (regla A Y B). Sigue la corriente: ¿por dónde se cuela?");
    expect(diagnostico(2, [true, true, true], false)).toBe("Con A, B y C pulsados, no abrió y debía abrir. Así debe pasar corriente y se corta. Sigue la corriente: ¿dónde se corta?");
    for (let n = 0; n < 3; n++) for (const r of colaPrueba(n)) for (const l of [true, false]) expect(diagnostico(n, r, l)).not.toMatch(/falta un camino|sobra el camino|no pasa por/);
  });
  it("pistas para quien no sabe electrónica: qué pasa, por qué (serie = los dos, paralelo = basta uno) y qué hacer; cortas para el globo", () => {
    expect(diagnostico(0, [true, false], true)).toMatch(/La corriente esquivó el suelto \(regla A Y B\)/);
    expect(diagnostico(1, [true, false], false)).toMatch(/Con uno debe bastar \(A O B\)/);
    expect(pistaCables(0, [])).toBe("+ y la resistencia no tienen cable. La regla pide A Y B a la vez: ¿un solo camino o dos?");
    expect(pistaCables(1, [["P", "A1"], ["A2", "N"]])).toBe("Con tan pocos cables no se cumple la regla. Con un solo pulsador (A o B) ya debe abrir: ¿comparten camino?");
    expect(pistaCables(2, [["P", "A1"], ["P", "B1"], ["C2", "N"]])).toBe("Desde + llegas hasta A y B y desde la resistencia, hasta C. Abre un piloto (A o B) con C (NC) suelto: ¿quién comparte camino?");
    expect(pistaCables(2, SOL[2]!)).toBeNull();
    // 3 líneas del globo de pista a 360 px (medido en pantalla: hasta ~135 caracteres)
    for (let n = 0; n < 3; n++) for (const r of colaPrueba(n)) for (const l of [true, false]) for (const rep of [false, true]) { const d = diagnostico(n, r, l, rep); expect(d.length, d).toBeLessThanOrEqual(135); }
    for (let n = 0; n < 3; n++) { expect(pistaCables(n, [])!).not.toMatch(/[ABC][12]/); expect(pistaCables(n, [])!.length).toBeLessThanOrEqual(135); } // nunca dice qué bornes unir
  });
  it("la 2.ª pista dice la regla que tocó (Y u O) y qué comprobar, sin nombrar la solución", () => {
    expect(pistaNovato(0, 2)).toMatch(/^La regla es A Y B\..*¿se cuela alguna vez\?$/);
    expect(pistaNovato(1, 2)).toMatch(/^La regla es A O B\..*¿llega las dos veces\?$/);
    for (const n of [0, 1, 2]) for (const k of [1, 2, 3]) { const t = pistaNovato(n, k); expect(t).not.toMatch(/serie|paralelo|[ABC][12]/i); expect(t.length).toBeLessThanOrEqual(135); }
    expect(pistaNovato(2, 2)).toBe(NIV_COMPUERTA[2].pistas[1]); // CABINA no cambia
  });
  it("el caso avisa «(suelta …)» si pide soltar un pulsador que sigue pulsado; cabe en el botón", () => {
    expect(textoCaso(2, [false, true, true], [true, true, false])).toBe("PULSA B Y C (suelta A) → CERRADA");
    expect(textoCaso(2, [true, false, false], [true, true, true])).toBe("PULSA A (suelta B y C) → ABIERTA");
    expect(textoCaso(2, [false, true, true], [false, true, false])).toBe("PULSA B Y C → CERRADA"); // falta pulsar, nada que soltar
    expect(textoCaso(1, [false, false], [true, true])).toBe("SUELTA TODO → CERRADA");
    let peor = 0;
    for (let n = 0; n < 3; n++) for (const r of colaPrueba(n)) peor = Math.max(peor, `8/8 · ${textoCaso(n, r, r.map(() => true))}`.length);
    expect(peor).toBeLessThanOrEqual(38); // «8/8 · PULSA A (suelta B y C) → CERRADA»: 3 líneas de 14 px en el botón a 390 px
  });
  it("el caso dice qué botón ya está pulsado y que otro toque lo suelta (prueba del 15-dic)", () => {
    expect(estadoBotones(0, [false, true], [true, false])).toBe("A sigue pulsado: tócalo y se suelta.");
    expect(estadoBotones(2, [true, false, false], [true, true, true])).toBe("B y C siguen pulsados: tócalos y se sueltan.");
    expect(estadoBotones(0, [true, true], [false, true])).toBe("B ya está pulsado: no lo toques.");
    expect(estadoBotones(0, [true, true], [true, true])).toBeNull(); // ya está como pide el caso
    expect(estadoBotones(0, [true, false], [false, false])).toBeNull(); // nada pulsado: basta la orden
    for (let n = 0; n < 3; n++) for (const r of colaPrueba(n)) for (const q of colaPrueba(n)) expect((estadoBotones(n, r, q) ?? "").length).toBeLessThanOrEqual(50);
  });
  it("tocar y tocar: varios cables al mismo borne, nunca un borne consigo mismo", () => {
    // P→A1, P→B1 y A2→N, B2→N solo con toques (nivel ALARMA)
    const cables: [string, string][] = [];
    let sel: string | null = null;
    for (const b of ["P", "A1", "P", "B1", "A2", "N", "B2", "N"]) { const r = tocarBorne(sel, b); sel = r.sel; if (r.une) conectar(cables, ...r.une); }
    expect(cables).toEqual([["P", "A1"], ["P", "B1"], ["A2", "N"], ["B2", "N"]]);
    expect(sel).toBeNull();
    expect(tocarBorne("P", "P")).toEqual({ sel: null }); // el segundo toque en el mismo borne lo suelta, sin cable
    expect(tocarBorne(null, "P")).toEqual({ sel: "P" });
  });
  it("el toque cerca de un borne es del borne (aunque pase un cable); lejos, de nadie", () => {
    const pos = { P: [34, 144], A1: [92, 186], C1: [252, 178] }, bs = ["P", "A1"];
    expect(borneCerca(bs, pos, 34 + 25, 144)).toBe("P"); // donde antes el trazo de un cable P-… se lo llevaba
    expect(borneCerca(bs, pos, 70, 166)).toBe("A1"); // entre dos bornes, el más cercano
    expect(borneCerca(bs, pos, 34 + 31, 144)).toBeNull();
    expect(borneCerca(bs, pos, 252, 178)).toBeNull(); // C1 no está en este nivel
    expect(borneCerca(["P", "C1"], pos, 70, 166)).toBeNull(); // sobre el cable P-C1 junto a A1: es el tramo del cable (se quita), no A1
  });
});

// ------------------------------------------------------------------ ciclo del intento (reloj, llegada, casos a mano, envío)
const SOL: [string, string][][] = [[["P", "A1"], ["A2", "B1"], ["B2", "N"]], [["P", "A1"], ["P", "B1"], ["A2", "N"], ["B2", "N"]], [["P", "A1"], ["P", "B1"], ["A2", "C1"], ["B2", "C1"], ["C2", "N"]]];
function montar(nivel: number, cables: [string, string][], dur: () => number | null = () => duracionReloj(nivel)) {
  const ks = [...NIV_COMPUERTA[nivel]!.p], enviados: string[] = [];
  const c = new Ciclo(nivel, { luz: (req) => analizarCompuerta(cables, cerradosCompuerta(nivel, req)).luz, cables: () => cables.length, enviar: () => enviados.push(cables.map((x) => x.join("-")).join(",")) }, dur);
  /** Avanza ms en pasos de 100 con los pulsadores de `p` (o, si no se da, justo los que pide el caso). */
  const pasa = (ms: number, p?: boolean[]) => { const ev = []; for (let t = 0; t < ms; t += 100) ev.push(...c.avanza(100, p ?? c.sit?.req ?? ks.map(() => false))); return ev; };
  return { c, enviados, pasa, ks };
}
describe("compuerta: qué falta en un circuito incompleto", () => {
  it("no exige el pulsador en paralelo: dice qué lados hay que unir, en los 3 niveles", () => {
    // CABINA: + a A y C a la resistencia; B (en paralelo con A) no hace falta; dice hasta dónde llega cada lado, sin decir qué unir
    expect(faltaCompuerta(2, [["P", "A1"], ["C2", "N"]])).toBe("Desde + llegas hasta A y desde la resistencia, hasta C.");
    expect(faltaCompuerta(0, [["P", "A1"], ["B2", "N"]])).toMatch(/hasta A y desde la resistencia, hasta B\.$/);
    for (const n of [0, 1, 2]) expect(faltaCompuerta(n, [["P", "A1"], ["B2", "N"]])).not.toMatch(/un[ei]/i); // no sugiere qué unir: en ALARMA y CABINA, A con B en serie estaría mal
    expect(faltaCompuerta(1, [["P", "A1"], ["P", "B1"], ["A2", "B2"]])).toBe("La resistencia no tiene cable.");
    expect(faltaCompuerta(2, [])).toBe("+ y la resistencia no tienen cable.");
    for (const n of [0, 1, 2]) expect(faltaCompuerta(n, [["P", "A1"], ["A2", "N"]].slice(0, 1) as [string, string][])).not.toMatch(/[ABC][^.]* no tienen? cable/);
  });
});describe("compuerta: ciclo del intento", () => {
  afterEach(() => reiniciarAccesibilidad());
  it("reloj: normal 11/14/20 s (ESCLUSA/ALARMA/CABINA); en la práctica de APRENDER, «más» el doble y «sin» no hay reloj", () => {
    expect([0, 1, 2].map((n) => new Ciclo(n, { luz: () => false, enviar: () => {} }, () => duracionReloj(n)).restante)).toEqual([11000, 14000, 20000]);
    relojDeAprender(true);
    fijarModoReloj("mas");
    expect([0, 1, 2].map((n) => duracionReloj(n))).toEqual([22000, 28000, 40000]);
    fijarModoReloj("sin");
    const { c, pasa } = montar(0, SOL[0]!);
    expect(c.conReloj).toBe(false);
    pasa(60000);
    expect(c.modo).toBe("cablear"); // sin reloj nunca llegan solos
  });
  it("a su hora con menos cables que la solución solo se asoman, aunque una rama ya cierre (ALARMA y CABINA)", () => {
    expect(CABLES_NIVEL).toEqual([0, 1, 2].map((n) => candidatosCompuerta({ nivel: n } as never)[0]!.split(",").length));
    for (const [n, medio] of [[1, [["P", "A1"], ["A2", "N"]]], [2, [["P", "A1"], ["A2", "C1"], ["C2", "N"]]]] as [number, [string, string][]][]) {
      const { c, pasa, enviados } = montar(n, medio);
      expect(completo(n, medio)).toBe(true); // la rama de A ya abre la puerta
      expect(pasa(duracionReloj(n)!).at(-1)).toEqual({ t: "asoma", antes: false });
      pasa(ASOMA_MS);
      expect([c.modo, c.restante, enviados.length]).toEqual(["cablear", duracionReloj(n), 0]); // sin prueba ni árbitro; el reloj vuelve a empezar
    }
    const { pasa } = montar(1, SOL[1]!.slice(0, 3).concat([["A2", "B2"]])); // con todos los cables (aunque mal) se prueba como siempre
    expect(pasa(duracionReloj(1)!).at(-1)).toEqual({ t: "llegan", antes: false });
  });
  it("cablear no para el reloj: sigue corriendo y los astronautas llegan a los 11 s aunque se esté cableando", () => {
    const { c, pasa } = montar(0, SOL[0]!);
    const ev = pasa(4000);
    expect(c.restante).toBe(7000);
    expect(ev.map((e) => e.t)).toEqual(["seg", "seg", "seg", "seg"]);
    expect(pasa(7000).at(-1)).toEqual({ t: "llegan", antes: false });
  });
  it("un corto que abre sin pulsar nada se explica siempre con «sin pulsar nada», sea cual sea el orden de la prueba", () => {
    for (let i = 0; i < 20; i++) {
      const { c, pasa } = montar(0, [["P", "A1"], ["A2", "B1"], ["B2", "N"], ["B2", "A1"]]);
      c.ya();
      expect(c.sit?.req).toEqual([false, false]); // el primer caso que se pide ya es «sin pulsar nada»
      for (let k = 0; k < 10 && c.modo !== "fallo"; k++) pasa(1000);
      expect(c.fallo).toEqual({ req: [false, false], luz: true });
    }
  });
  it("cuenta los asomos del nivel y los fallos de cada caso", () => {
    const cables: [string, string][] = [["P", "A1"]], { c, pasa } = montar(0, cables);
    c.ya(); pasa(ASOMA_MS); c.ya(); pasa(ASOMA_MS);
    expect(c.asomos).toBe(2);
    cables.push(["A2", "N"]); // abre solo con A: falla el 1.er caso que pida B
    c.ya();
    for (let i = 0; i < 8 && c.modo !== "fallo"; i++) { pasa(HOLD_MS); if (c.modo === "pausa") c.salta(); }
    expect(c.modo).toBe("fallo");
    expect(c.veces[c.fallo!.req.map(Number).join("")]).toBe(1);
  });
  it("llegada con el circuito INCOMPLETO: no es un intento (no manda, no hay fallo) y el reloj vuelve a empezar con los cables", () => {
    const cables: [string, string][] = [["P", "A1"]], { c, enviados, pasa } = montar(0, cables);
    expect(completo(0, cables)).toBe(false);
    const ev = pasa(11000);
    expect(ev.at(-1)).toEqual({ t: "asoma", antes: false });
    expect(c.modo).toBe("asoma");
    expect(pasa(ASOMA_MS).at(-1)).toEqual({ t: "vuelve" });
    expect(c.modo).toBe("cablear");
    expect(c.restante).toBe(11000);
    expect(enviados).toEqual([]);
    expect(c.fallo).toBeNull();
    expect(cables).toEqual([["P", "A1"]]);
  });
  it("mientras se asoman se puede cablear (el cartel dice «sigue cableando»); en la prueba, no", () => {
    expect((["cablear", "asoma", "llegada", "probar", "pausa", "fallo", "hecho"] as const).filter(cableable)).toEqual(["cablear", "asoma"]);
  });
  it("un cable puesto durante el vistazo se queda y el reloj vuelve a correr entero (asomos no cambia)", () => {
    const cables: [string, string][] = [["P", "A1"]], { c, pasa } = montar(0, cables);
    pasa(11000);
    expect(c.modo).toBe("asoma");
    cables.push(["A2", "B1"]); // lo que hace la vista al poner un cable
    expect(pasa(ASOMA_MS).at(-1)).toEqual({ t: "vuelve" });
    expect([c.modo, c.restante, c.asomos, cables.length]).toEqual(["cablear", 11000, 1, 2]);
    pasa(500);
    expect(c.restante).toBe(10500);
  });
  it("la leyenda de la tira explica la salida en ≤ 50 caracteres", () => {
    expect(LEYENDA.length).toBeLessThanOrEqual(50);
    expect(LEYENDA).toMatch(/1 pulsado.*0 suelto.*salida.*1 abierta.*0 cerrada/);
  });
  it("¡YA ESTÁ! con el circuito completo: llegan ya y el 1.er caso empieza sin la espera de llegada; nunca con la prueba empezada", () => {
    const { c, pasa, enviados } = montar(0, SOL[0]!);
    pasa(3000);
    expect(c.ya()).toEqual([{ t: "llegan", antes: true }, { t: "caso" }]);
    expect(c.modo).toBe("probar");
    expect(c.sit).not.toBeNull();
    expect(c.ya()).toEqual([]);
    expect(enviados).toEqual([]); // nada se manda al llamar: solo al fallar un caso o ganar
  });
  it("¡YA ESTÁ! con el circuito incompleto: no es un intento (se asoman, nada se manda, el reloj vuelve a empezar)", () => {
    const cables: [string, string][] = [["P", "A1"]], { c, pasa, enviados } = montar(0, cables);
    pasa(4000);
    expect(c.ya()).toEqual([{ t: "asoma", antes: true }]);
    expect(pasa(ASOMA_MS).at(-1)).toEqual({ t: "vuelve" });
    expect([c.modo, c.restante, c.fallo, enviados, cables]).toEqual(["cablear", 11000, null, [], [["P", "A1"]]]);
  });
  it("CORTAR Y CABLEAR: solo probando; vuelve a cablear con reloj nuevo; manda la jugada (fallo de verdad) solo si el circuito falla algún caso; una sola vez", () => {
    // circuito mal: en paralelo donde va en serie (ESCLUSA); con A sola abre de más
    const mal = montar(0, [["P", "A1"], ["P", "B1"], ["A2", "N"], ["B2", "N"]]);
    expect(mal.c.corta()).toBeNull(); // cableando no hay prueba que cortar
    mal.pasa(11000 + LLEGADA_MS); // llegan solos y empieza el 1.er caso
    expect(mal.c.modo).toBe("probar");
    mal.pasa(300); // a medio caso
    expect(mal.c.corta()).toBe(true);
    expect([mal.c.modo, mal.c.restante, mal.c.sit, mal.enviados.length, mal.c.fallo?.req, mal.c.veces["01"]]).toEqual(["cablear", 11000, null, 1, [false, true], 1]);
    expect(mal.c.corta()).toBeNull(); // un segundo toque no cuenta otro fallo
    expect(mal.enviados.length).toBe(1);
    // circuito correcto: no se manda nada (la vista lo anota como fallo visto «x:cortar»)
    const bien = montar(0, SOL[0]!);
    bien.pasa(11000 + LLEGADA_MS);
    expect(bien.c.corta()).toBe(false);
    expect([bien.c.modo, bien.enviados, bien.c.fallo]).toEqual(["cablear", [], null]);
  });
  it("sin reloj: solo el botón llama a los astronautas (no llegan solos); con el circuito sin cerrar solo se asoman", () => {
    const sin = montar(0, [["P", "A1"]], () => null);
    sin.pasa(60000);
    expect(sin.c.modo).toBe("cablear");
    expect(sin.c.ya()).toEqual([{ t: "asoma", antes: true }]);
    expect(sin.enviados).toEqual([]);
    const ok = montar(0, SOL[0]!, () => null);
    expect(ok.c.ya().map((e) => e.t)).toEqual(["llegan", "caso"]);
  });
  it("el reloj a 0 sigue llamando solo (con la espera de llegada, que el botón puede saltar)", () => {
    const { c, pasa } = montar(1, SOL[1]!);
    expect(pasa(duracionReloj(1)!).at(-1)).toEqual({ t: "llegan", antes: false });
    expect(c.modo).toBe("llegada");
    expect(c.salta()).toEqual([{ t: "caso" }]);
    expect(c.modo).toBe("probar");
    expect(c.salta()).toEqual([]); // en un caso no se salta nada: hay que pulsarlo
  });
  it("saltar la pausa del ✓ no cambia el resultado: mismas marcas, mismo envío", () => {
    for (const cables of [SOL[2]!, [["P", "N"]] as [string, string][]]) {
      const runs = [false, true].map((saltar) => {
        let enviados = 0;
        const c = new Ciclo(2, { luz: (req) => analizarCompuerta(cables, cerradosCompuerta(2, req)).luz, enviar: () => { enviados++; } }, () => 11000, () => 0.3);
        c.ya();
        for (let i = 0; i < 20 && c.modo === "probar"; i++) {
          for (let t = 0; t < HOLD_MS; t += 100) c.avanza(100, c.sit!.req);
          if ((c.modo as string) === "pausa") { if (saltar) c.salta(); else for (let t = 0; t < PAUSA_MS; t += 100) c.avanza(100, [false, false, false]); }
        }
        return [c.modo, c.marcas, c.fallo, enviados];
      });
      expect(runs[1]).toEqual(runs[0]);
    }
  });
  it("4 y 8 casos a mano: nada se pulsa solo; la jugada se manda UNA vez al acertarlos todos", () => {
    for (const n of [0, 1, 2]) {
      const { c, enviados, pasa, ks } = montar(n, SOL[n]!);
      pasa(duracionReloj(n)!); pasa(LLEGADA_MS);
      expect(c.modo).toBe("probar");
      expect(c.total).toBe(1 << ks.length);
      pasa(20000, ks.map(() => false).map((_, i) => !c.sit!.req[i])); // con los pulsadores al revés del caso no avanza nunca
      expect(c.hechas).toBe(0);
      for (let i = 0; i < c.total; i++) { pasa(HOLD_MS); pasa(PAUSA_MS); }
      expect(c.modo).toBe("hecho");
      expect(c.hechas).toBe(1 << ks.length);
      expect(enviados).toHaveLength(1);
      pasa(5000);
      expect(enviados).toHaveLength(1);
    }
  });
  it("un fallo se manda una vez; VOLVER A CABLEAR conserva los cables y reinicia el reloj; nada se manda mientras se cablea", () => {
    const cables: [string, string][] = [["P", "N"], ["P", "A1"], ["A2", "B1"]], { c, enviados, pasa } = montar(0, cables); // 3 cables: los de ESCLUSA
    pasa(11000); pasa(LLEGADA_MS);
    expect(c.modo).not.toBe("asoma"); // con los 3 cables de ESCLUSA se prueba
    while (c.modo !== "fallo") { pasa(HOLD_MS); if (c.modo === "pausa") pasa(PAUSA_MS); }
    expect(enviados).toEqual(["P-N,P-A1,A2-B1"]);
    expect(c.fallo!.luz).toBe(true);
    pasa(30000);
    expect(enviados).toHaveLength(1);
    expect(Object.values(c.marcas)).toContain("mal");
    expect(c.volver()).toBe(true);
    expect(c.modo).toBe("cablear");
    expect(c.marcas).toEqual({}); // las fichas pierden su ✓/✗
    expect(c.fallo).not.toBeNull(); // el diagnóstico de PISTA lo sigue usando
    expect(c.restante).toBe(11000);
    expect(cables).toEqual([["P", "N"], ["P", "A1"], ["A2", "B1"]]);
    pasa(9000);
    expect(enviados).toHaveLength(1);
  });
});

// ------------------------------------------------------------------ aviso «abre de más» y vocabulario
describe("compuerta: aviso y vocabulario", () => {
  const luz = (cables: [string, string][], n: number, req: boolean[]) => analizarCompuerta(cables, cerradosCompuerta(n, req)).luz;
  const casos = (n: number) => colaPrueba(n);
  it("un circuito correcto nunca dispara el aviso (los 2^k estados de los 3 niveles)", () => {
    for (const n of [0, 1, 2]) for (const r of casos(n)) expect(avisoDeMas(n, r, luz(SOL[n]!, n, r))).toBeNull();
  });
  it("cableado equivocado: en CABINA abre con solo A → «abre de más», sin dar el cableado", () => {
    const mal: [string, string][] = [["P", "A1"], ["B1", "A2"], ["A2", "C1"], ["C2", "B2"], ["C1", "N"]];
    expect(avisoDeMas(2, [true, false, true], luz(mal, 2, [true, false, true]))).toBe("¡Ojo, abre de más! Con solo A y C pulsados, la puerta se abre y no debía. La corriente rodeó C (pulsado, debe cortar).");
    expect(avisoDeMas(2, [true, false, false], false)).toBe("¡Ojo, no abre! Con solo A pulsado, la puerta sigue cerrada y debía abrir. Un piloto (A O B) debe bastar y este no puede.");
    for (const n of [0, 1, 2]) for (const r of casos(n)) for (const l of [true, false]) expect(avisoDeMas(n, r, l) ?? "").not.toMatch(/[ABC][12]|cable/);
  });
  it("el aviso no es un intento: Ciclo no manda nada ni marca fallo mientras se pulsa otra combinación", () => {
    const mal: [string, string][] = [["P", "A1"], ["A1", "N"], ["A2", "C1"], ["C2", "N"], ["P", "B1"], ["B2", "C1"]]; // conduce siempre
    const { c, enviados, pasa } = montar(2, mal, () => null);
    c.ya(); // ¡YA ESTÁ!: el 1.er caso empieza ya
    const otro = c.sit!.req.map((x) => !x);
    expect(avisoDeMas(2, otro, true) ?? avisoDeMas(2, c.sit!.req, true)).not.toBeNull();
    pasa(5000, otro);
    expect(enviados).toEqual([]);
    expect(c.fallo).toBeNull();
    expect(c.modo).toBe("probar");
  });
  it("vocabulario: pulsador pulsado/suelto, puerta abierta/cerrada; nunca al revés", () => {
    const textos: string[] = [];
    for (const n of [0, 1, 2]) for (const r of casos(n)) {
      textos.push(textoCaso(n, r), quien(n, r), quien(n, r, false));
      for (const l of [true, false]) textos.push(diagnostico(n, r, l), avisoDeMas(n, r, l) ?? "");
    }
    for (const t of textos) {
      expect(t).not.toMatch(/\b(abierto|cerrado)s?\b/i); // el pulsador no está abierto/cerrado
      expect(t).not.toMatch(/\b(pulsada|suelta)s?\b/); // la puerta no está pulsada/suelta («SUELTA TODO» es la orden al jugador)
      expect(t).not.toMatch(/\bFIJA\b/);
    }
  });
});
