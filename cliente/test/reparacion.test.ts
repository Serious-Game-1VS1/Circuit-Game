/** Mecánica «reparacion»: la jugada que se manda y el aviso que sale con lo puesto (la física es la del motor). */
import { describe, expect, it } from "vitest";
import { corrientesReparacion, evaluarReparacion } from "../../spike/src/engine/ejercicios";
import { decir, DIAG, diagnostico, FALLO, firmaAviso, franjaMal, jugada, NIV, pasoReparacion, PASOS_BASE, PASOS_LED, PATAS_Q, PORQUE_R, sinCarga, type Piezas } from "../src/retos/reparacion";
import { esperaLogro, topPista } from "../src/retos/marco";
import { nuevoPintor, pistaPintor, SIN_MAS } from "../src/retos/pintor";
import { elegirPista, RONDA0 } from "../src/retos/marco";
import { reenchufa } from "../src/retos/usb";
import { CEROS } from "../src/retos/dibujo";

const R = (ohm: number) => ({ ohm, b: [] });
const ev = (nivel: number, p: Piezas) => evaluarReparacion({ tipo: "reparacion", nivel }, jugada(nivel, p));

describe("jugada", () => {
  it("cada nivel manda solo sus huecos y el árbitro la lee", () => {
    expect(jugada(0, { R1: R(330) })).toBe("r:R1=330");
    expect(jugada(1, { R1: R(330), C: { ok: false } })).toBe("r:R1=330;C=-");
    expect(jugada(2, { R1: R(330), Q: { ok: true }, R2: R(4700) })).toBe("r:R1=330;Q=CBE;R2=4700");
    expect(jugada(2, { R1: R(330), Q: { ok: true } })).toBe("r:R1=330"); // sin R2 no hay base
    expect(ev(0, { R1: R(47_000_000_000) })).toBe("mal"); // una R enorme se recorta y sigue siendo válida
  });
  it("lo que el cliente da por bueno el árbitro también", () => {
    expect(ev(0, { R1: R(220) })).toBe("correcto");
    expect(ev(1, { R1: R(1000), C: { ok: true } })).toBe("correcto");
    expect(ev(2, { R1: R(220), Q: { ok: true }, R2: R(4700) })).toBe("correcto");
    expect(ev(2, { R1: R(330), Q: { ok: true }, R2: R(47) })).toBe("se quema");
  });
  it("una sola regla: el árbitro (y el bot) aprueba justo los ohmios que la pantalla no rechaza", () => {
    for (const nivel of [0, 1, 2]) {
      for (let ohm = 60; ohm <= 1500; ohm++) {
        const p: Piezas = { R1: R(ohm), ...(nivel === 1 && { C: { ok: true } }), ...(nivel === 2 && { Q: { ok: true }, R2: R(4700) }) };
        const pantalla = diagnostico(nivel, p, corrientesReparacion(nivel, { r1: ohm, q: "CBE", r2: 4700 }).iLed) === null;
        expect(ev(nivel, p) === "correcto", `nivel ${nivel}, ${ohm} Ω`).toBe(pantalla);
      }
    }
  });
});

describe("tarjeta de fallo", () => {
  it("cada aviso tiene la suya y no dice hacia dónde mover los ohmios", () => {
    expect(Object.keys(FALLO).sort()).toEqual(Object.keys(DIAG).sort());
    for (const [, porque] of Object.values(FALLO)) expect(porque("9")).not.toMatch(/(más|menos) ohmios|Ω|franja 3/i);
  });
});

describe("diagnostico", () => {
  const i = (nivel: number, p: Piezas) => corrientesReparacion(nivel, { r1: p.R1?.ohm, q: p.Q ? (p.Q.ok ? "CBE" : "EBC") : undefined, r2: p.R2?.ohm }).iLed;
  const d = (nivel: number, p: Piezas) => diagnostico(nivel, p, i(nivel, p));
  it("niveles 1 y 2: falta, se calienta, brilla poco o nada", () => {
    expect(d(0, {})).toBe("sinR");
    expect(d(0, { R1: R(100) })).toBe("brillante");
    expect(d(0, { R1: R(1000) })).toBe("tenue");
    expect(d(0, { R1: R(220) })).toBeNull();
    expect(d(1, { R1: R(1000) })).toBeNull(); // 3 mA vale en el nivel 2
  });
  it("nivel 3: transistor, base y patas", () => {
    expect(d(2, { R1: R(330) })).toBe("sinQ");
    expect(d(2, { R1: R(330), Q: { ok: true } })).toBe("sinBase");
    expect(d(2, { R1: R(330), Q: { ok: true }, R2: R(470) })).toBe("baseMucha");
    expect(d(2, { R1: R(330), Q: { ok: false }, R2: R(4700) })).toBe("qReves");
    expect(d(2, { R1: R(330), Q: { ok: true }, R2: R(47000) })).toBe("tenueBase");
    expect(d(2, { R1: R(220), Q: { ok: true }, R2: R(4700) })).toBeNull();
  });
});

describe("aviso al fallar", () => {
  it("dice qué franja mirar según las cifras de lo puesto, sin dar el valor bueno", () => {
    expect(franjaMal(2000, 200)).toContain("sobran ceros");
    expect(franjaMal(20, 200)).toContain("faltan ceros");
    expect(franjaMal(100, 200)).toContain("franjas 1 y 2");
    expect(franjaMal(2000, 200, false)).not.toContain("Pusiste");
    expect(decir("tenue", { R1: R(2200) })).toMatch(/Demasiados ohmios.*Pusiste 2,2 kΩ: sobran ceros/);
    expect(decir("sinQ", { R1: R(220) })).not.toContain("franja");
    for (const k of ["brillante", "tenue", "apagado", "baseMucha"] as const) expect(decir(k, { R1: R(150), R2: R(150) })).not.toMatch(/200 Ω|rojo, negro, marrón/);
  });
});

describe("la cuenta sin restar el LED (5 V ÷ 15 mA ≈ 333 Ω) no vale", () => {
  const i = (nivel: number, p: Piezas) => corrientesReparacion(nivel, { r1: p.R1?.ohm, q: p.Q ? (p.Q.ok ? "CBE" : "EBC") : undefined, r2: p.R2?.ohm }).iLed;
  const d = (nivel: number, p: Piezas) => diagnostico(nivel, p, i(nivel, p));
  const q = { Q: { ok: true }, R2: R(4700) };
  it("niveles 1 y 3: 330-400 Ω avisan que faltó restar; 150-270 Ω valen; más de 400, brilla poco", () => {
    for (const o of [330, 333, 390]) { expect(d(0, { R1: R(o) })).toBe("sinRestar"); expect(d(2, { R1: R(o), ...q })).toBe("sinRestar"); }
    for (const o of [150, 180, 200, 220, 270]) { expect(d(0, { R1: R(o) })).toBeNull(); expect(d(2, { R1: R(o), ...q })).toBeNull(); }
    expect(d(0, { R1: R(470) })).toBe("tenue");
    expect(DIAG.sinRestar).toMatch(/restar los 2 V del LED/);
    expect(DIAG.sinRestar).not.toMatch(/200|rojo/);
  });
  it("nivel 2 (apagado lento) sigue aceptando hasta 1 kΩ", () => expect(d(1, { R1: R(333) })).toBeNull());
});

describe("arreglos de la prueba final (14-dic)", () => {
  it("transistor al revés: el aviso cuadra con lo que se mide (pasa una corriente como la de la base, no cero)", () => {
    const c = corrientesReparacion(2, { r1: 220, q: "EBC", r2: 2200 });
    expect(c.iLed).toBeCloseTo(c.ib, 6);
    expect(c.iLed).toBeGreaterThan(0.001);
    expect(DIAG.qReves).not.toMatch(/no deja pasar/);
    expect(DIAG.qReves).toMatch(/corriente tan pequeña como la de la base/);
  });
  it("el pintor de la base, sin franjas heredadas de la otra resistencia, empieza por el paso 1", () => expect(pistaPintor(nuevoPintor(), PASOS_BASE).texto).toMatch(/^1\. /));
  it("tocar el enchufe puesto lo saca; arrastrarlo y soltarlo en el puerto lo deja puesto", () => {
    expect(reenchufa(true, true, false)).toBe(false);
    expect(reenchufa(true, true, true)).toBe(true);
    expect(reenchufa(true, false, false)).toBe(true);
    expect(reenchufa(false, false, true)).toBe(false);
  });
  it("sin «Pusiste…», el aviso de la franja empieza con mayúscula", () => {
    for (const p of [2000, 20, 100]) expect(franjaMal(p, 200, false)).toMatch(/^ [A-Z]/);
    expect(franjaMal(100, 200)).toMatch(/^ Pusiste 100 Ω: los ceros/);
  });
});

describe("prueba de aprendizaje del 15-dic (estudiante sin conocimientos)", () => {
  it("«se quemó», «brilla poco» y el cierre dicen la regla: más ohmios = menos corriente", () => {
    for (const t of [DIAG.quemado, DIAG.tenue, PORQUE_R]) expect(t).toMatch(/[Mm]ás ohmios = menos corriente/);
    expect(DIAG.quemado).toMatch(/demasiada corriente.*se quemó/);
    expect(PORQUE_R).toMatch(/pocos ohmios.*se quema.*muchos, brilla poco/);
    expect(PATAS_Q("LED")).toMatch(/B \(base\) controla.*C \(colector\).*E \(emisor\)/);
  });
  it("la base trae sus datos en el enunciado del pintor (0,7 V y 1 a 2 mA), sin pedir pista", () => expect(NIV[2]!.huecos.find((h) => h.id === "R2")!.txt).toMatch(/5 V.*0,7 V.*1 a 2 mA/));
  it("las pistas del pintor no hacen la cuenta ni dan el resultado (200 Ω; 3 V; 0,015 A; 4,3 V)", () => {
    for (const t of [...PASOS_LED.slice(0, 3), ...PASOS_BASE.slice(0, 3)]) expect(t).not.toMatch(/200|0,015|= 3 V|5 V − 2 V|4,3|0,00[12]\b/);
  });
  it("tras la última pista avisa que no hay más y solo entonces vuelve a la primera (pintor y nivel)", () => {
    let r = pistaPintor(nuevoPintor(), PASOS_LED); const vistas = [r.texto];
    for (let i = 0; i < 4; i++) vistas.push((r = pistaPintor(nuevoPintor(), PASOS_LED, r)).texto);
    expect(vistas).toEqual([PASOS_LED[0], PASOS_LED[1], PASOS_LED[2], SIN_MAS, PASOS_LED[0]]);
    const nivel = (n: number) => NIV[0]!.pistas[n - 1] ?? SIN_MAS; // como Vista.pista
    let m = elegirPista(RONDA0, "Falta una resistencia.", nivel); const del = [m.texto];
    for (let i = 0; i < 4; i++) del.push((m = elegirPista(m, "Falta una resistencia.", nivel)).texto);
    expect(del).toEqual(["Falta una resistencia.", NIV[0]!.pistas[1], NIV[0]!.pistas[2], SIN_MAS, "Falta una resistencia."]);
  });
});

describe("arreglos de la prueba del 15-dic", () => {
  it("nivel 2 sin capacitor: el aviso no habla de polaridad ni nombra la pieza", () => {
    expect(sinCarga()).toBe("sinCap");
    expect(sinCarga({ ok: false })).toBe("golpe");
    expect(DIAG.sinCap).not.toMatch(/«−»|riel|polaridad|capacitor/i);
    expect(DIAG.sinCap).toMatch(/hueco que parpadea/);
    for (const t of ["R", "C", "Q"] as const) expect(pasoReparacion({ falta: t, ultimo: null, usb: false, pulsar: false })).not.toMatch(/tócal/); // «un capacitor… tócala»
  });
  it("el logro con nota se va solo tras el tiempo de leerlo (máx. 10 s); sin nota, como siempre", () => {
    expect(esperaLogro({ texto: "x".repeat(60) }, 2600)).toBe(2600);
    const corta = esperaLogro({ texto: "x".repeat(40), nota: "y".repeat(40) }, 2600), larga = esperaLogro({ texto: "x".repeat(200), nota: "y".repeat(200) }, 2600);
    expect(corta).toBeGreaterThan(2600);
    expect(larga).toBe(10000);
    expect(Number.isFinite(larga)).toBe(true);
  });
  it("el globo de pista no se corta: bajo el enunciado si cabe; si no, arriba del todo; bahía baja (placa), fuera", () => {
    expect(topPista(47, 118, 64)).toBe(47); // 3 líneas a 360×640
    expect(topPista(47, 118, 81)).toBe(2); // 4 líneas: antes se cortaba la última
    expect(topPista(64, 118, 98)).toBe(2); // enunciado de 3 líneas
    expect(topPista(30, 52, 47)).toBeNull();
  });
});

describe("prueba de aprendizaje del 15-dic, 2.ª pasada", () => {
  it("«ceros» y «×» se unen en un rótulo sin error: marrón ×10 es UN cero", () => expect(CEROS).toMatch(/ceros: marrón ×10 = 1 cero, rojo ×100 = 2$/));
  it("transistor al revés que enciende: dice qué pasa (casi no amplifica; corriente como la de la base), sin el valor", () => {
    expect(DIAG.qRevesLuz).toMatch(/casi no amplifica.*corriente parecida a la de la base/);
    expect(PATAS_Q("foco")).toMatch(/Al revés casi no amplifica/);
    expect(DIAG.qRevesLuz + PATAS_Q("LED")).not.toMatch(/\d{3,} ?Ω/);
  });
  it("las unidades se definen donde primero salen: ohmio (enunciado), mA y µF (pistas)", () => {
    expect(NIV[0]!.pistas[0]).toMatch(/frena la corriente y sus ohmios \(Ω\) dicen cuánto/);
    expect(NIV[0]!.pistas[0]).toMatch(/mA = milésimas de amperio/);
    expect(NIV[1]!.pistas[1]).toMatch(/µF.*tamaño/);
    expect(PASOS_LED[1]).toMatch(/mA \(milésimas de amperio\)/); // las del pintor son las que se ven siempre (la 1.ª del nivel se salta si hay diagnóstico)
    expect(PASOS_LED[2]).toMatch(/Ohmios \(Ω\).*cuánto frena/);
  });
});

describe("PISTA repite el aviso mientras siga lo que comentó", () => {
  it("el capacitor al enfriarse no cuenta como cambio; girarlo, sí", () => {
    const p: Piezas = { R1: R(330), C: { ok: false, malo: true } }, antes = firmaAviso(undefined, p);
    p.C!.malo = false;
    expect(firmaAviso(undefined, p)).toBe(antes);
    p.C!.ok = true;
    expect(firmaAviso(undefined, p)).not.toBe(antes);
  });
  it("transistor quemado: con uno nuevo la causa sigue en la resistencia de la base; al repintarla, no", () => {
    const p: Piezas = { R1: R(220), Q: { ok: true }, R2: R(47) }, antes = firmaAviso("R2", p);
    delete p.Q; p.Q = { ok: false };
    expect(firmaAviso("R2", p)).toBe(antes);
    p.R2 = R(3000);
    expect(firmaAviso("R2", p)).not.toBe(antes);
  });
});
