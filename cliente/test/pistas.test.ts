import { describe, expect, it } from "vitest";
import { alTocar, AYUDA_PRUEBA, diagnostico as diagNovato, pistaCables } from "../src/retos/compuerta";
import { avisoDeMas, IDEA } from "../src/retos/compuertaAviso";
import { NIV_COMPUERTA } from "../../spike/src/engine/ejercicios/compuerta";
import { HABILIDAD } from "../src/podio";
import { diagnosticoMaestro, lugarFila, textoTope } from "../src/retos/compuertaMaestro";
import { diagnosticoTecnico } from "../src/retos/compuertaTecnico";
import { AVERIAS, NIV_COMPUERTA_MAESTRO } from "../../spike/src/engine/ejercicios/compuertaMaestro";
import { NIV_COMPUERTA_TECNICO } from "../../spike/src/engine/ejercicios/compuertaTecnico";
import { elegirPista, esperaLogro, RONDA0 } from "../src/retos/marco";
import { nuevoPintor, pintaColor, pistaPintor } from "../src/retos/pintor";
import { DIAG, pasoReparacion } from "../src/retos/reparacion";
import { cortado, DIAG as DIAG_V, diagnostico, medicion, nuevoEstado, pasoMedir, pistaPuntas, rota } from "../src/retos/voltaje";
import * as VT from "../src/retos/voltajeTecnico";
import { sortearVoltajeTecnico } from "../../spike/src/engine/ejercicios";
import { mulberry32 } from "../../spike/src/engine/generador";

const NIVEL = ["general", "concreta", "más concreta"];
const pista = (n: number) => NIVEL[Math.min(n, 3) - 1]!;

describe("una pista por toque, según el momento", () => {
  it("estado distinto → pista distinta (la del momento nuevo)", () => {
    const a = elegirPista(RONDA0, "Falta un cable hasta la resistencia.", pista);
    const b = elegirPista(a, "Pusiste 33 Ω: faltan ceros (franja 3).", pista);
    expect(a.texto).toBe("Falta un cable hasta la resistencia.");
    expect(b.texto).toBe("Pusiste 33 Ω: faltan ceros (franja 3).");
  });
  it("mismo estado → otra más concreta (no la general) y luego rota", () => {
    let r = elegirPista(RONDA0, "Falta la resistencia.", pista);
    const vistas = [r.texto];
    for (let i = 0; i < 3; i++) vistas.push((r = elegirPista(r, "Falta la resistencia.", pista)).texto);
    expect(vistas).toEqual(["Falta la resistencia.", "concreta", "más concreta", "Falta la resistencia."]);
  });
  it("sin diagnóstico: las del nivel, una por toque", () => {
    const a = elegirPista(RONDA0, "", pista), b = elegirPista(a, "", pista);
    expect([a.texto, b.texto]).toEqual(["general", "concreta"]);
  });
});

describe("momento de la reparación", () => {
  it("cambia con lo puesto: falta pieza, aviso, probar", () => {
    const falta = pasoReparacion({ falta: "R", ultimo: null, usb: false, pulsar: false });
    const probar = pasoReparacion({ ultimo: null, usb: false, pulsar: false });
    const mal = pasoReparacion({ ultimo: DIAG.tenue, usb: true, pulsar: false });
    expect(new Set([falta, probar, mal]).size).toBe(3);
    expect(falta).toMatch(/resistencia/);
    expect(probar).toMatch(/USB/);
    expect(pasoReparacion({ ultimo: null, usb: true, pulsar: true })).toMatch(/pulsado/);
    expect(pasoReparacion({ ultimo: null, usb: true, pulsar: false })).toBeNull();
  });
});

describe("pista del pintor", () => {
  const PASOS = ["1. resta", "2. a amperios", "3. divide", "4. a colores"];
  it("sin pintar da la cuenta paso a paso; con una franja, primero los colores", () => {
    const e = nuevoPintor();
    const a = pistaPintor(e, PASOS), b = pistaPintor(e, PASOS, a);
    expect([a.texto, b.texto]).toEqual(["1. resta", "2. a amperios"]);
    pintaColor(e, 2);
    expect(pistaPintor(e, PASOS, b).texto).toBe("4. a colores");
  });
});

describe("pista de voltaje sin regalar la respuesta", () => {
  it("con el valor en la ficha no lo confirma: pide medir", () => {
    expect(DIAG_V.vBien).not.toMatch(/ya está/i);
    expect(pasoMedir(false, false, "foco")).toMatch(/DCV/);
    expect(pasoMedir(true, false, "foco")).toMatch(/mA/);
    expect(new Set([pasoMedir(false, false, "foco"), pasoMedir(true, false, "foco"), pasoMedir(true, true, "foco")]).size).toBe(3);
  });
  it("multímetro en OFF con las puntas puestas, o una sola punta: lo dice; bien puesto, nada", () => {
    expect(pistaPuntas("off", "F1", "F2")).toMatch(/OFF/);
    expect(pistaPuntas("V", "F1", null)).toMatch(/otra/);
    expect(pistaPuntas("V", "F1", "F2")).toBeNull();
    expect(pistaPuntas("off", null, null)).toBeNull();
  });
});

describe("con una pieza quemada, la pista habla de eso", () => {
  it("Novato: módulo quemado con el montaje a medias o las puntas al revés → fundido, nunca un diagnóstico anterior", () => {
    const E = nuevoEstado(2); // divisor: dos patas puestas («dosPatas» o «tenue» antes de quemarse)
    E.cab = { A: "men", W: "sal", B: null }; E.modo = "V"; E.sonda = { r: "F2", k: "F1" }; E.quemada = true;
    expect(diagnostico(E, medicion(E))).toBe("fundido");
    expect(rota(E)).toBe("fundido");
    expect((DIAG_V.fundido as (n: number) => string)(2)).toMatch(/más voltaje.*Baja el voltaje.*nuevo/);
    for (const niv of [0, 1]) { const F = nuevoEstado(niv); F.quemada = true; F.puente = false; F.modo = "V"; F.sonda = { r: "P1", k: "P2" }; expect(diagnostico(F, medicion(F)), `nivel ${niv}`).toBe("fundido"); }
  });
  it("Novato: potenciómetro y fusible quemados van primero", () => {
    const E = nuevoEstado(2); E.potQ = true; E.quemada = true;
    expect(diagnostico(E, medicion(E))).toBe("potQ");
    E.fusOk = false;
    expect(rota(E)).toBe("fusible"); // aunque el dial ya no esté en mA
    expect(rota(nuevoEstado(2))).toBeNull();
  });
  it("Técnico: foco o módulo quemado va antes que las puntas o lo que falte por armar", () => {
    for (const niv of [0, 1, 2]) {
      const e = sortearVoltajeTecnico(mulberry32(3), niv), E = VT.nuevoEstado(e);
      E.quemada = true; E.puente = false; E.modo = "V"; E.sonda = { r: "P1", k: "P2" };
      if (niv === 2) E.rr = [0, null];
      expect(VT.diagnostico(e, E, VT.medicion(e, E)), `nivel ${niv}`).toBe("fundido");
    }
  });
  it("la energía se da por cortada al reponer la pieza o al bajar a lo que pide", () => {
    expect(cortado(true, 9, 6)).toBe(false);
    expect(cortado(true, 6, 6)).toBe(true);
    expect(cortado(false, 9, 6)).toBe(true);
  });
});

describe("pista de cables en la compuerta", () => {
  it("dice qué falta sin dar el número de cables de la solución; cambia al poner uno", () => {
    const a = pistaCables(0, []), b = pistaCables(0, [["P", "A1"]]);
    for (const n of [0, 1, 2]) expect(pistaCables(n, [])).not.toMatch(/\d/);
    expect(a).not.toBe(b);
  });
});

describe("Compuerta Técnico y Maestro: el aviso PISTA cabe sin scroll a 360×640", () => {
  const MAX = 110; // unas 3 líneas del aviso a 360 px
  const combos = (n: number) => Array.from({ length: 1 << n }, (_, m) => Array.from({ length: n }, (_, j) => !!(m >> j & 1)));
  const fallos = (p: string) => combos(p.length).flatMap((req) => [false, true].flatMap((abre) => [false, true].flatMap((bob) =>
    [null, { que: "fuentes" }, { que: "bobina" }, ...[...p].map((k) => ({ que: "pulsador", k }))].map((quema) => ({ i: 7, req, abre, bob, quema: quema as never, ok: false })))));
  const largos = (l: string[]) => l.filter((t) => t.length > MAX);
  it("pistas de los niveles y averías", () => {
    expect(largos([...NIV_COMPUERTA_TECNICO, ...NIV_COMPUERTA_MAESTRO, ...AVERIAS].flatMap((n) => [...n.pistas]))).toEqual([]);
  });
  it("todos los diagnósticos posibles", () => {
    const t = [0, 1, 2].flatMap((n) => fallos(NIV_COMPUERTA_TECNICO[n]!.p).map((f) => diagnosticoTecnico(n, f)));
    const m = [0, 1, 2].flatMap((n) => { const p = NIV_COMPUERTA_MAESTRO[n]!.p; return combos(p.length).flatMap((s) => { const nc = [...p].filter((_, j) => s[j]).join(""); return fallos(p).map((f) => diagnosticoMaestro(n, f, nc)); }); });
    const tope = (["cables", "cambios"] as const).flatMap((que) => textoTope({ que, n: 99, max: 99 }));
    expect(t.length + m.length).toBeGreaterThan(1000);
    expect(largos([...new Set([...t, ...m, ...tope])])).toEqual([]);
    // prueba del 15-dic: ni la cadena del enclavamiento ni «E es NC» cuando E es justo la avería; «falta un camino» sin mezclarlo con «corte»
    expect(m.filter((x) => /→|E es NC|junto a MARCHA|antes que todo/.test(x))).toEqual([]);
    expect([...t, ...m].filter((x) => /Busca el corte/.test(x))).toEqual([]);
  });
});

describe("arreglos de la prueba final del 14-dic en la compuerta", () => {
  it("la primera pista de Novato orienta con una pregunta y no nombra la solución", () => {
    for (const n of [0, 1, 2]) { expect(IDEA[n]).toMatch(/¿.*\?$/); expect(pistaCables(n, [])).not.toMatch(/serie|paralelo/i); }
  });
  it("el resumen de la habilidad no cita la regla de un solo modo", () => {
    expect(HABILIDAD.compuerta).not.toMatch(/\(A o B\) y C/);
  });
  it("Maestro: el fallo nombra la casilla con los rótulos de la rejilla; las tablas con filas y la secuencia siguen numeradas", () => {
    expect(lugarFila(0, 6)).toBe("AB 01 · CD 10");
    expect(lugarFila(0, 15)).toBe("AB 11 · CD 11");
    expect(lugarFila(1, 6)).toBe("FILA 7");
    expect(lugarFila(2, 2)).toBe("PASO 3");
  });
  it("los botones de mano cambian al tocar (dos dedos a la vez) y el click solo cuenta desde el teclado", () => {
    const b = {} as Pick<HTMLElement, "onpointerdown" | "onclick">; let n = 0;
    alTocar(b, () => n++);
    b.onpointerdown!.call(null as never, { button: 0 } as PointerEvent); // dedo 1
    b.onclick!.call(null as never, { detail: 1 } as PointerEvent); // el click que sigue a ese toque no repite
    expect(n).toBe(1);
    b.onclick!.call(null as never, { detail: 0 } as PointerEvent); // Enter o Espacio
    expect(n).toBe(2);
  });
});

describe("arreglos de la prueba del 15-dic en la compuerta", () => {
  const combos = (n: number) => Array.from({ length: 1 << n }, (_, m) => Array.from({ length: n }, (_, j) => !!(m >> j & 1)));
  it("Novato: el fallo dice qué hizo la corriente y la regla (Y/O), nunca «serie», «paralelo» ni cuántos cables", () => {
    for (const n of [0, 1, 2]) for (const r of combos(n + 2 > 3 ? 3 : n < 2 ? 2 : 3)) for (const l of [false, true]) {
      for (const t of [diagNovato(n, r, l), diagNovato(n, r, l, true), avisoDeMas(n, r, l) ?? ""]) expect(t, t).not.toMatch(/serie|paralelo|\d cables|[ABC][12]/i);
    }
    expect(diagNovato(0, [true, false], true)).toMatch(/esquivó el suelto.*A Y B/);
    expect(diagNovato(1, [true, false], false)).toMatch(/A O B/);
  });
  it("«Basta uno» ya no queda suelto: la idea del nivel 2 dice de qué", () => {
    expect(IDEA[1]).toMatch(/un solo pulsador \(A o B\)/);
  });
  it("escalada: 3 pistas distintas por nivel y ninguna nombra bornes ni la cadena de cables", () => {
    for (const N of [...NIV_COMPUERTA, ...NIV_COMPUERTA_TECNICO, ...NIV_COMPUERTA_MAESTRO, ...AVERIAS]) {
      expect(new Set(N.pistas).size).toBe(3);
      for (const t of N.pistas) expect(t, t).not.toMatch(/\b[A-EMSKRQ][12]\b|→|uno mueve el motor|otro camino además de MARCHA/);
    }
  });
});

describe("prueba de aprendizaje del 15-dic en la compuerta", () => {
  const TODOS = [...NIV_COMPUERTA, ...NIV_COMPUERTA_TECNICO, ...NIV_COMPUERTA_MAESTRO];
  it("cada nivel cierra con lo aprendido (nota: el cartel queda hasta tocarlo o el tiempo de leerlo) y cabe en el cartel", () => {
    for (const N of TODOS) { expect(N.aprende.length, N.nom).toBeGreaterThan(20); expect(N.logro.length + N.aprende.length, N.nom).toBeLessThanOrEqual(260); }
    expect(esperaLogro({ texto: "x".repeat(80), nota: "y".repeat(60) }, 2600)).toBeGreaterThanOrEqual(7000);
  });
  it("NC y NA con todas las letras en el paro del Técnico (ficha, aviso, pista y cierre) y su relación con el NO lógico al cerrar", () => {
    const P = NIV_COMPUERTA_TECNICO[1];
    for (const t of [P.sub, P.meta, P.pistas[0], P.aprende]) expect(t).toMatch(/normalmente cerrado/);
    expect(P.sub).toMatch(/normalmente abiertos \(NA\)/);
    expect(P.aprende).toMatch(/normalmente abierto.*NO lógico/);
  });
  it("relé y enclavamiento se explican solo al cerrar: ni el enunciado ni las pistas lo dicen", () => {
    expect(NIV_COMPUERTA_TECNICO[2].aprende).toMatch(/poca corriente.*contacto del circuito grande/);
    const E = NIV_COMPUERTA_MAESTRO[2];
    expect(E.aprende).toMatch(/contacto del relé en paralelo con MARCHA/);
    for (const t of [E.sub, E.meta, ...E.pistas]) expect(t).not.toMatch(/paralelo/);
  });
  it("Novato dice cómo se prueba; la avería, qué mirar sin nombrar la pieza; el tope de 7 cables, por qué", () => {
    expect(AYUDA_PRUEBA).toMatch(/lo pulsa o lo suelta/);
    expect(AYUDA_PRUEBA.length).toBeLessThanOrEqual(90);
    expect(NIV_COMPUERTA_MAESTRO[1].meta).toMatch(/fila ✗.*candados.*corriente/);
    expect(NIV_COMPUERTA_MAESTRO[1].meta).not.toMatch(/\b[ABE]\b|cable/);
    for (const t of [NIV_COMPUERTA_MAESTRO[0].sub, NIV_COMPUERTA_MAESTRO[0].meta]) expect(t).toMatch(/7 cables.*más simple/);
    for (const t of [NIV_COMPUERTA_MAESTRO[0].sub, NIV_COMPUERTA_MAESTRO[0].aprende]) expect(t).toMatch(/A,B.*fila.*C,D.*columna.*SÍ = abre|fila = A,B; columna = C,D; SÍ = abre/); // cómo se lee la rejilla, en la ficha y al cerrar
  });
});
