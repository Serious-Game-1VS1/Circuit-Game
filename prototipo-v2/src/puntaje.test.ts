import { describe, expect, it } from "vitest";
import { crearRegistro, type Evento } from "./evaluacion";
import { FASES, cumple, puedeContinuarSinLograr, nuevoSeguimiento } from "./retos";
import { htmlConsigna } from "./ui/consigna";
import { solveSerie } from "./engine";
import {
  conceptosARepasar, maxFase, nivel, puntajeFase, puntajePorConcepto, puntosEvento, puntosPrueba, ultimosPorReto,
} from "./puntaje";

const ev = (o: Partial<Evento> = {}): Evento => ({ fase: 1, reto: "1.1", concepto: "polaridad", prediccion: "x", correcta: true, intentos: 1, ms: 1, pistasUsadas: 0, ...o });

describe("puntos por reto y pregunta", () => {
  it("intentos al probar: 2 / 1 / 0", () => {
    expect([1, 2, 3, 4, 9].map(puntosPrueba)).toEqual([2, 1, 1, 0, 0]);
  });
  it("reto: predicción 3 + intentos", () => {
    expect(puntosEvento(ev())).toBe(5);
    expect(puntosEvento(ev({ intentos: 2 }))).toBe(4);
    expect(puntosEvento(ev({ intentos: 5 }))).toBe(3);
    expect(puntosEvento(ev({ correcta: false }))).toBe(2);
    expect(puntosEvento(ev({ correcta: false, intentos: 6 }))).toBe(0);
  });
  it("trivia: 2 si acierta, 0 si falla", () => {
    expect(puntosEvento(ev({ reto: "1.T1" }))).toBe(2);
    expect(puntosEvento(ev({ reto: "3.T2", correcta: false }))).toBe(0);
  });
  it("las pistas (fichas vistas) y el tiempo no cambian los puntos", () => {
    expect(puntosEvento(ev({ pistasUsadas: 7, ms: 999999 }))).toBe(5);
  });
});

describe("niveles de dominio", () => {
  it("umbrales: logrado ≥ 80 %, en proceso ≥ 50 %, no logrado por debajo", () => {
    expect(nivel(4, 5)).toBe("logrado");
    expect(nivel(3, 5)).toBe("en-proceso");
    expect(nivel(5, 10)).toBe("en-proceso");
    expect(nivel(2, 5)).toBe("no-logrado");
    expect(nivel(0, 0)).toBeNull();
  });
  it("por concepto suma retos y trivia del mismo concepto", () => {
    const pc = Object.fromEntries(puntajePorConcepto([
      ev(), ev({ reto: "1.T1", correcta: false }),
      ev({ reto: "1.3", concepto: "corriente-led", intentos: 2 }),
    ]).map((c) => [c.concepto, c]));
    expect(pc.polaridad).toMatchObject({ puntos: 5, max: 7, respuestas: 2, nivel: "en-proceso" });
    expect(pc["corriente-led"]).toMatchObject({ puntos: 4, max: 5, nivel: "logrado" });
    expect(pc["lectura-bandas"]).toMatchObject({ respuestas: 0, nivel: null });
  });
  it("si un reto se repite cuenta el último registro", () => {
    const eventos = [ev({ correcta: false }), ev({ correcta: true })];
    expect(ultimosPorReto(eventos)).toHaveLength(1);
    expect(puntajeFase(eventos, { retos: [{ id: "1.1" }], trivia: [] }).puntos).toBe(5);
  });
});

describe("puntaje de fase", () => {
  it("máximo: 5 por reto y 2 por pregunta", () => {
    expect(FASES.map(maxFase)).toEqual([19, 19, 19]);
  });
  it("fase completa a la perfección = máximo; el desglose usa solo los conceptos de la fase", () => {
    const f = FASES[2]!;
    const eventos = [...f.retos, ...f.trivia].map((x) => ev({ fase: 3, reto: x.id, concepto: x.concepto }));
    const r = puntajeFase([ev(), ...eventos], f); // el evento de la fase 1 no cuenta
    expect(r.puntos).toBe(19);
    expect(r.porConcepto.map((c) => c.concepto).sort()).toEqual(["calculo-resistencia", "lectura-bandas", "potencia-resistencia"]);
    expect(r.porConcepto.every((c) => c.nivel === "logrado")).toBe(true);
  });
  it("conceptos a repasar: no logrados primero y luego en proceso, del más flojo al menos flojo, máximo 3", () => {
    const eventos = [
      ev({ correcta: false, intentos: 5 }), // polaridad 0/5
      ev({ reto: "1.2", concepto: "tension-directa", correcta: false }), // 2/5
      ev({ reto: "1.3", concepto: "corriente-led" }), // 5/5
      ev({ reto: "2.1", concepto: "voltaje-seguro", correcta: false, intentos: 3 }), // 1/5
      ev({ reto: "2.2", concepto: "potencia-resistencia", correcta: false, intentos: 2 }), // 1/5
    ];
    const pc = puntajePorConcepto(eventos);
    expect(conceptosARepasar(pc)).toEqual(["polaridad", "voltaje-seguro", "potencia-resistencia"]);
    expect(conceptosARepasar(pc, 4)).toContain("tension-directa");
    expect(conceptosARepasar(puntajePorConcepto([ev()]))).toEqual([]);
  });
  it("un concepto «en proceso» (3 de 5) también se repasa, después de los «no logrados»", () => {
    const pc = puntajePorConcepto([
      ev({ intentos: 5 }), // polaridad 3/5: en proceso
      ev({ reto: "1.3", concepto: "corriente-led", correcta: false }), // 2/5: no logrado
      ev({ reto: "1.2", concepto: "tension-directa", intentos: 2 }), // 4/5: logrado
    ]);
    expect(conceptosARepasar(pc)).toEqual(["corriente-led", "polaridad"]);
  });
  it("el cierre dice «Ningún concepto…» solo si todos están logrados", () => {
    const f = FASES[0]!;
    const cierre = (eventos: Evento[]) => {
      const pf = puntajeFase(eventos, f);
      return htmlConsigna({ tipo: "fin", fase: f, siguiente: null, puedeSeguir: false, puntos: pf, repasar: conceptosARepasar(pf.porConcepto) });
    };
    const perfecto = [...f.retos, ...f.trivia].map((x) => ev({ reto: x.id, concepto: x.concepto }));
    expect(cierre(perfecto)).toContain("Ningún concepto queda por repasar");
    const enProceso = perfecto.map((e) => (e.reto === "1.1" ? { ...e, intentos: 5 } : e)); // polaridad: 3 + 2 de 7 = en proceso
    const html = cierre(enProceso);
    expect(html).toContain("En proceso");
    expect(html).toContain("Conviene repasar");
    expect(html).not.toContain("Ningún concepto");
  });
  it("sigue leyendo registros guardados antes de existir el puntaje (mismo formato)", () => {
    const a = new Map<string, string>();
    const alm = { getItem: (k: string) => a.get(k) ?? null, setItem: (k: string, v: string) => void a.set(k, v), removeItem: (k: string) => void a.delete(k) };
    crearRegistro(alm).registrar(ev({ reto: "2.3", concepto: "voltaje-seguro", intentos: 2 }));
    expect(puntajeFase(crearRegistro(alm).eventos(), FASES[1]!).puntos).toBe(4);
  });
});

describe("objetivo de los retos de pintar", () => {
  const r33 = FASES[2]!.retos[2]!;
  const res = (ohmios: number) => solveSerie({ vFuente: 12, ledVf: 1.9, ledInvertido: false, ledDañado: false, ohmios });
  it("3.3: 820 Ω y 1 kΩ cumplen; 560 y 680 dejan el LED bien pero pasan de 1/8 W; 470 Ω deja el LED en exceso", () => {
    expect([820, 1000].map((r) => cumple(r33, res(r)))).toEqual([true, true]);
    expect(res(560).estado).toBe("correcto");
    expect([560, 680, 470, 2200].map((r) => cumple(r33, res(r)))).toEqual([false, false, false, false]);
  });
  it("3.2: no hay límite de potencia, solo el brillo", () => {
    const r32 = FASES[2]!.retos[1]!;
    const r = (o: number) => solveSerie({ vFuente: 9, ledVf: 2.1, ledInvertido: false, ledDañado: false, ohmios: o });
    expect([390, 470, 560, 680].map((o) => cumple(r32, r(o)))).toEqual([true, true, true, true]);
    expect([330, 820].map((o) => cumple(r32, r(o)))).toEqual([false, false]);
  });
});

describe("continuar sin lograr la prueba", () => {
  const [r23, r32, r33] = [FASES[1]!.retos[2]!, FASES[2]!.retos[1]!, FASES[2]!.retos[2]!];
  const sg = (intentos: number, verificado = false) => ({ ...nuevoSeguimiento(), intentos, verificado });
  it("el botón aparece solo en retos con «Verificar», desde el 3.er intento y sin haber cumplido", () => {
    expect([r23, r32, r33].every((r) => r.verificar)).toBe(true);
    expect([0, 1, 2, 3, 4].map((n) => puedeContinuarSinLograr(r23, sg(n)))).toEqual([false, false, false, true, true]);
    expect(puedeContinuarSinLograr(r23, sg(5, true))).toBe(false);
    expect(puedeContinuarSinLograr(FASES[2]!.retos[0]!, sg(9))).toBe(false); // 3.1 no tiene «Verificar»
    expect(puedeContinuarSinLograr(FASES[0]!.retos[0]!, sg(9))).toBe(false);
  });
  it("puntúa 0 de prueba y conserva la predicción; no cuenta como «a la primera»", () => {
    expect(puntosEvento(ev({ intentos: 3, rendido: true }))).toBe(3);
    expect(puntosEvento(ev({ intentos: 3 }))).toBe(4);
    expect(puntosEvento(ev({ intentos: 1, rendido: true }))).toBe(3);
    expect(puntosEvento(ev({ correcta: false, intentos: 3, rendido: true }))).toBe(0);
  });
  it("el cierre de fase lo refleja en el concepto (menos puntos)", () => {
    const f = FASES[1]!;
    const base = (rendido: boolean) => [ev({ fase: 2, reto: "2.3", concepto: "voltaje-seguro", intentos: 3, rendido })];
    expect(puntajeFase(base(false), f).puntos).toBe(4);
    expect(puntajeFase(base(true), f).puntos).toBe(3);
    expect(puntajeFase(base(true), f).porConcepto[0]!.nivel).toBe("en-proceso");
  });
  it("los registros guardados sin el campo siguen valiendo y el campo se conserva al guardar", () => {
    const a = new Map<string, string>();
    const alm = { getItem: (k: string) => a.get(k) ?? null, setItem: (k: string, v: string) => void a.set(k, v), removeItem: (k: string) => void a.delete(k) };
    crearRegistro(alm).registrar(ev({ reto: "2.3", concepto: "voltaje-seguro", intentos: 3, rendido: true }));
    expect(crearRegistro(alm).eventos()[0]!.rendido).toBe(true);
    a.set("lab.evaluacion.v1", JSON.stringify([ev({ reto: "2.3", concepto: "voltaje-seguro" })]));
    expect(crearRegistro(alm).eventos()[0]!.rendido).toBeUndefined();
  });
  it("la explicación avisa que no se logró y la vista de prueba incluye el botón oculto", () => {
    const vista = (rendido: boolean) => htmlConsigna({ tipo: "explicar", reto: r23, prediccion: 0, hayMas: true, rendido });
    expect(vista(true)).toContain("No se logró el objetivo");
    expect(vista(false)).not.toContain("No se logró");
    expect(htmlConsigna({ tipo: "probar", reto: r23, prediccion: 0 })).toContain("Ver explicación y continuar");
    expect(htmlConsigna({ tipo: "probar", reto: FASES[0]!.retos[0]!, prediccion: 0 })).not.toContain("Ver explicación y continuar");
  });
});
