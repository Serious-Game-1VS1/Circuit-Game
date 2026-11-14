import { describe, expect, it } from "vitest";
import { generar } from "../../spike/src/engine/generador";
import { actual, adelantar, avanzar, basicoVisto, esFin, esUltimo, iniciar, manoDe, marcarBasicoVisto, MECANICAS, mecanica, MIN_PASO_MS, ofrecerBasico, permite, saltar, siguiente, textoPaso, type EstadoTut } from "../src/tutorial";

const base: EstadoTut = { modo: null, medido: false, quemado: false, reparada: false, despachados: 0, pruebas: 0, medidas: 0 };
const e = (x: Partial<EstadoTut>): EstadoTut => ({ ...base, ...x });
const zonaDe = (id: string) => { const m = mecanica(id)!; return generar(m.semilla, m.nivel, false, !!m.diagnostico, true)[m.pod]!.zonas; }; // Diagnóstico apagado salvo su tutorial: los demás pods no cambian

/** Qué fija la semilla de cada mecánica: familia, solución y opciones que usan los textos. */
const SEMILLAS: Record<string, { circuito: string; volts?: number; r1?: number; solucion: string; opciones: string[] }> = {
  // Primeros pasos: el mismo pod que «multimetro» (LED de una zona a 9 V; 1000 Ω frena de más y 470 Ω es la buena).
  basico: { circuito: "led", volts: 9, solucion: "470", opciones: ["220", "470", "1000"] },
  resistencia: { circuito: "led", volts: 9, solucion: "470", opciones: ["100", "470", "1000"] },
  multimetro: { circuito: "led", volts: 9, solucion: "470", opciones: ["220", "470", "1000"] },
  fusible: { circuito: "fusible", solucion: "1", opciones: ["0.5", "1", "3"] },
  // Cadena a 9 V: cable, LED, resistencia, cable; la muerta es la resistencia (hueco 3), que se cambia por el repuesto de 470 Ω.
  cadena: { circuito: "cadena", volts: 9, solucion: "3:r470", opciones: ["cable", "led", "ledInv", "r470"] },
  // Diagnóstico a 4,5 V: LED, 220 Ω y cable; la averiada es la resistencia (pieza 2, cortada).
  diagnostico: { circuito: "diagnostico", volts: 4.5, solucion: "marcar:2", opciones: ["marcar:1", "marcar:2", "marcar:3"] },
  placa: { circuito: "luces", solucion: "paralelo", opciones: ["paralelo", "puente", "serie"] },
  turbina: { circuito: "interruptor", solucion: "serie", opciones: ["paralelo", "serie"] },
  combinar: { circuito: "combinar", volts: 9, solucion: "serie", opciones: ["paralelo", "serie", "una"] },
  divisor: { circuito: "divisor", r1: 220, solucion: "220", opciones: ["1000", "220", "470"] },
  protegido: { circuito: "protegido", volts: 6, solucion: "220", opciones: ["100", "1000", "220"] },
  colores: { circuito: "led", volts: 9, solucion: "470", opciones: ["100", "1000", "470"] },
  fusibles: { circuito: "fusible3", volts: 12, solucion: "5x20T:2", opciones: ["car:7.5", "5x20F:2", "5x20T:2"] },
  // Placa experta: interruptor + resistencia + LED a 5 V; sobran el diodo, el capacitor y la de 1,5 kΩ.
  placaExperta: { circuito: "placa3", volts: 5, solucion: "S:int:1@0,0;R:220:1@1,1;L:rojo:1@2,2|+0>0,4;3,4>-6", opciones: ["R:1500:1", "L:rojo:1", "R:220:1", "D:1N4007:1", "C:100uF:1", "S:int:1"] },
};

/** Un estado por paso (menos el último): el que confirma ese paso, con los contadores como los lleva el Taller. */
const ESTADOS: Record<string, EstadoTut[]> = {
  basico: [base, e({ elegida: "1000" }), e({ elegida: "1000", aguja: "poco" }), e({ elegida: "470" }), e({ elegida: "470", reparada: true }), e({ elegida: "470", reparada: true }), e({ despachados: 1 })],
  resistencia: [e({ elegida: "1000" }), e({ elegida: "1000", aguja: "poco" }), e({ elegida: "100" }), e({ elegida: "100", quemado: true }), e({ elegida: "470" }), e({ elegida: "470", reparada: true }), e({ despachados: 1 })],
  multimetro: [e({ elegida: "1000" }), e({ modo: "tension" }), e({ modo: "tension", medido: true }), e({ modo: "continuidad" }), e({ modo: "continuidad", medidas: 1 }), e({ elegida: "470" }), e({ elegida: "470", reparada: true }), e({ despachados: 1 })],
  fusible: [e({ elegida: "3" }), e({ modo: "tension" }), e({ modo: "tension", medido: true }), e({ elegida: "3", quemado: true }), e({ elegida: "1" }), e({ elegida: "1", reparada: true }), e({ despachados: 1 })],
  cadena: [e({ modo: "continuidad" }), e({ modo: "continuidad", medidas: 1 }), e({ modo: "continuidad", medidas: 2, localizada: true }), e({ elegida: "3:r470" }), e({ elegida: "3:r470", reparada: true }), e({ despachados: 1 })],
  diagnostico: [base, e({ modo: "continuidad" }), e({ modo: "continuidad", medidas: 2, localizada: true }), e({ elegida: "marcar:2" }), e({ elegida: "marcar:2", reparada: true })],
  placa: [e({ falta: "cablear" }), e({ falta: null }), e({ modo: "tension" }), e({ modo: "tension", medido: true }), e({ falta: null, reparada: true }), e({ despachados: 1 })],
  turbina: [e({ falta: "cablear" }), e({ falta: "cablear", cables: 1 }), e({ falta: "cablear", cables: 2 }), e({ falta: null, cables: 3 }), e({ falta: null, vivo: true }), e({ falta: null, reparada: true }), e({ despachados: 1 })],
  combinar: [e({ elegida: "una" }), e({ elegida: "una", quemado: true }), e({ modo: "continuidad" }), e({ modo: "continuidad", medidas: 1 }), e({ elegida: "paralelo" }), e({ elegida: "serie" }), e({ elegida: "serie", reparada: true }), e({ despachados: 1 })],
  divisor: [e({ elegida: "470" }), e({ elegida: "470", modo: "tension" }), e({ elegida: "470", modo: "tension", medido: true }), e({ elegida: "220" }), e({ elegida: "220", reparada: true }), e({ despachados: 1 })],
  protegido: [e({ elegida: "100" }), e({ elegida: "100", quemado: true }), e({ modo: "tension" }), e({ modo: "tension", medido: true }), e({ elegida: "220" }), e({ elegida: "220", reparada: true }), e({ despachados: 1 })],
  colores: [e({ elegida: "1000" }), e({ elegida: "1000", aguja: "poco" }), e({ elegida: "100" }), e({ elegida: "100", quemado: true }), e({ elegida: "470" }), e({ elegida: "470", reparada: true }), e({ despachados: 1 })],
  placaExperta: [e({ piezas: ["S:int:1"] }), e({ piezas: ["S:int:1", "R:220:1", "L:rojo:1"] }), e({ piezas: ["S:int:1", "R:220:1", "L:rojo:1"], cables: 2 }), e({ modo: "tension" }), e({ modo: "tension", medido: true }), e({ reparada: true }), e({ despachados: 1 })],
  fusibles: [e({ elegida: "car:7.5" }), e({ elegida: "car:7.5", quemado: true }), e({ elegida: "5x20F:2" }), e({ elegida: "5x20F:2", aguja: "poco" }), e({ elegida: "5x20T:2" }), e({ elegida: "5x20T:2", reparada: true }), e({ despachados: 1 })],
};

describe("mini-tutoriales por mecánica", () => {
  it("son 14 (Primeros pasos + 10 + 3 de nivel 3), en orden, con ids únicos y datos válidos", () => {
    expect(MECANICAS.map((m) => m.id)).toEqual(["basico", "resistencia", "multimetro", "fusible", "cadena", "diagnostico", "placa", "turbina", "combinar", "divisor", "protegido", "colores", "fusibles", "placaExperta"]);
    expect(new Set(MECANICAS.map((m) => m.id)).size).toBe(14);
    for (const m of MECANICAS) {
      expect(m.nombre.length, m.id).toBeLessThanOrEqual(m.id === "basico" ? 14 : 12); // «Primeros pasos» (decisión del usuario)
      expect(m.ensena, m.id).not.toBe("");
      expect([1, 2, 3]).toContain(m.nivel);
      expect(m.pod, m.id).toBeGreaterThanOrEqual(0);
      expect(m.pod, m.id).toBeLessThanOrEqual(4);
    }
    expect(mecanica("nada")).toBeUndefined();
  });

  it("cada tutorial tiene 4-9 pasos (basico 11), textos <= 70 caracteres y solo el último es fin", () => {
    for (const m of MECANICAS) {
      expect(m.pasos.length, m.id).toBeGreaterThanOrEqual(4);
      expect(m.pasos.length, m.id).toBeLessThanOrEqual(m.id === "basico" ? 11 : 9);
      m.pasos.forEach((p, k) => {
        expect(p.texto.length, `${m.id} ${p.titulo}`).toBeLessThanOrEqual(70);
        expect(!!p.fin, `${m.id} ${k}`).toBe(k === m.pasos.length - 1);
      });
    }
  });

  it("siguiente() encadena los 13 y el último no tiene siguiente", () => {
    const orden: string[] = [];
    for (let id: string | null = MECANICAS[0]!.id; id; id = siguiente(id)) orden.push(id);
    expect(orden).toEqual(MECANICAS.map((m) => m.id));
    expect(siguiente("basico")).toBe("resistencia");
    expect(siguiente("protegido")).toBe("colores");
    expect(siguiente("fusibles")).toBe("placaExperta");
    expect(siguiente("placaExperta")).toBeNull();
    expect(siguiente("nada")).toBeNull();
  });

  describe.each(MECANICAS.map((m) => m.id))("%s", (id) => {
    it("la semilla da un pod con UNA zona de la familia, con la solución y las opciones del texto", () => {
      const m = mecanica(id)!, z = zonaDe(id), esp = SEMILLAS[id]!;
      expect(z).toHaveLength(1);
      expect(m.circuito).toBe(esp.circuito);
      expect(z[0]).toMatchObject({ circuito: esp.circuito, solucion: esp.solucion, ...(esp.volts && { volts: esp.volts }), ...(esp.r1 && { r1: esp.r1 }) });
      expect([...z[0]!.opciones].sort()).toEqual([...esp.opciones].sort());
    });

    it("recorre los pasos con estados sintéticos hasta el final (un paso por llamada)", () => {
      const estados = ESTADOS[id]!;
      let t = iniciar(id);
      expect(t.id).toBe(id);
      expect(estados).toHaveLength(t.pasos.length - 1);
      estados.forEach((s, k) => {
        const ya = t.desde + (actual(t).dura ?? MIN_PASO_MS); // los pasos de «mirar» esperan su `dura`
        expect(avanzar(t, s, ya).i, `${id} paso ${k + 1} ${actual(t).titulo}`).toBe(k + 1);
        t = avanzar(t, s, ya);
      });
      expect(esUltimo(t) && esFin(t)).toBe(true);
      expect(textoPaso(t)).toBe(`${mecanica(id)!.nombre.toUpperCase()} ${t.pasos.length}/${t.pasos.length} ¡Listo!`);
      expect(avanzar(t, e({ despachados: 5 }))).toBe(t); // el último solo se deja con sus botones
    });

    it("cubre el multímetro: la luz y al menos una lectura (o el paso del multímetro)", () => {
      expect(mecanica(id)!.pasos.some((p) => ["multimetro", "tension", "pieza", "carga", "check"].includes(p.objetivo)), id).toBe(true);
    });

    it("arrastrar y probar casi a la vez: el pod ya reparado lleva a CHECK y, despachado, al cierre", () => {
      const sol = SEMILLAS[id]!.solucion, rep = e({ elegida: sol, reparada: true, falta: null });
      let t = iniciar(id), ms = 0;
      const ultima = "check"; // todas las mecánicas cierran con CHECK
      for (let n = 0; n < 20 && actual(t).pide !== ultima && !esFin(t); n++) t = avanzar(t, rep, (ms += 1500));
      expect(actual(t).pide, `${id} no llegó a CHECK`).toBe(ultima);
      expect(permite(iniciar(id), ultima, e({ elegida: sol, falta: null })), `${id} deja CHECK desde el paso 1`).not.toBeNull(); // colocada pero sin validar
      for (let n = 0; n < 10 && !esFin(t); n++) t = avanzar(t, e({ despachados: 1, reparada: true }), (ms += 1500));
      expect(esFin(t), `${id} sin cierre`).toBe(true);
    });

    it("no avanza con el estado inicial vacío", () => {
      const t = iniciar(id);
      expect(avanzar(t, base)).toBe(t);
    });
  });

  it("iniciar con un id desconocido falla", () => {
    expect(() => iniciar("nada")).toThrow();
  });
});

describe("mecánica del tutorial", () => {
  it("avanza solo con la acción pedida (otra resistencia no vale)", () => {
    const t = iniciar("resistencia");
    expect(avanzar(t, e({ elegida: "470" })).i).toBe(0);
    expect(avanzar(t, e({ elegida: "1000" })).i).toBe(1);
  });

  it("probar → quemado: cada número se muestra ≥1,4 s y en orden, aunque la condición ya se cumpla", () => {
    const est = (ms: number): Partial<EstadoTut> => ms < 7000 ? { elegida: "100", aguja: "poco" } : { elegida: "100", quemado: true, aguja: "demasiado" };
    let t = avanzar(avanzar(iniciar("resistencia"), e({ elegida: "1000" }), 2000), e({ aguja: "poco" }), 4000); // paso 3 («Frena poco») desde t=4000
    const vistos: { n: number; desde: number; hasta: number }[] = [];
    for (let ms = 4000; ms < 12000; ms += 16) {
      const antes = t.i;
      t = avanzar(t, e(est(ms)), ms);
      if (t.i !== antes) { vistos.at(-1)!.hasta = ms; vistos.push({ n: t.i + 1, desde: ms, hasta: Infinity }); }
      else if (!vistos.length) vistos.push({ n: t.i + 1, desde: 4000, hasta: Infinity });
    }
    expect(vistos.map((v) => v.n)).toEqual([3, 4, 5]);
    vistos.slice(0, -1).forEach((v) => expect(v.hasta - v.desde).toBeGreaterThanOrEqual(1400));
    expect(vistos[1]!.desde).toBeGreaterThanOrEqual(5400);
  });

  it("solo deja arrastrar la pieza del paso; CHECK solo en sus pasos", () => {
    const t = iniciar("fusible");
    expect(permite(t, { arrastrar: "3" })).toBeNull();
    expect(permite(t, { arrastrar: "1" })).toBe(t.pasos[0]!.texto); // el aviso repite la frase accionable del paso
    expect(permite(t, "check")).not.toBeNull();
    const t2 = { ...t, i: t.pasos.findIndex((p) => typeof p.pide === "object" && p.pide.arrastrar === "1") };
    expect(permite(t2, { arrastrar: "1" })).toBeNull();
    expect(permite(t2, { arrastrar: "3" })).not.toBeNull();
  });

  it("resistencia: arrastrar solo la pieza del paso; CHECK solo en su paso", () => {
    const t = iniciar("resistencia");
    expect(permite(t, { arrastrar: "1000" })).toBeNull();
    expect(permite(t, { arrastrar: "470" })).toBe(t.pasos[0]!.texto);
    expect(permite(t, "check")).not.toBeNull();
    const ck = { ...t, i: t.pasos.findIndex((p) => p.pide === "check") };
    expect(permite(ck, "check")).toBeNull();
    expect(permite({ ...ck, i: ck.i - 1 }, "check", e({ reparada: true }))).toBeNull(); // jugador rápido: ya en verde, pulsa CHECK antes de 1,4 s
    expect(permite({ ...ck, i: ck.i - 1 }, "check", base)).not.toBeNull();
  });

  it("en «Valida» se puede volver a poner la pieza del paso anterior (si la devolvió a la gaveta no queda atascado)", () => {
    const t = { ...iniciar("resistencia"), i: 1 };
    expect(permite(t, { arrastrar: "1000" })).toBeNull();
    expect(permite(t, { arrastrar: "470" })).not.toBeNull();
  });

  it("CHECK solo termina con el pod despachado; reparada no basta para saltar su paso", () => {
    const t = { ...iniciar("resistencia"), i: iniciar("resistencia").pasos.findIndex((p) => p.titulo === "Check"), desde: 0 };
    expect(avanzar(t, e({ reparada: true }), 5000)).toBe(t);
    expect(avanzar(t, e({ despachados: 1 }), 5000).i).toBe(t.i + 1);
  });

  it("jugador rápido: con el paso cumplido acepta la acción del siguiente (<1,4 s), pero no la de dos pasos más allá", () => {
    const t = { ...iniciar("resistencia"), i: 1, desde: 0 }; // «Valida» (ámbar); el siguiente pide arrastrar 100 Ω
    const ambar = e({ elegida: "1000", aguja: "poco" });
    expect(permite(t, { arrastrar: "100" }, ambar)).toBeNull();
    expect(permite(t, { arrastrar: "100" }, base)).not.toBeNull();
    expect(permite(t, { arrastrar: "470" }, ambar)).not.toBeNull(); // dos pasos más allá, no
    expect(avanzar(t, ambar, 100)).toBe(t);
  });

  it("saltar lo desactiva, libera todo y no pierde el paso", () => {
    const t = saltar(avanzar(iniciar("resistencia"), e({ elegida: "1000" })));
    expect(t.activo).toBe(false);
    expect(actual(t).titulo).toBe("Valida");
    expect(permite(t, { arrastrar: "470" })).toBeNull();
    expect(permite(null, "check")).toBeNull();
  });

  it("el último paso deja usar CHECK y todo lo demás", () => {
    const t = { ...iniciar("placa"), i: mecanica("placa")!.pasos.length - 1 };
    expect(permite(t, "check")).toBeNull();
    expect(permite(t, { arrastrar: "x" })).toBeNull();
  });

  it("colocar NO valida: elegir la pieza no avanza el paso «Valida»; solo CHECK (el veredicto) lo hace", () => {
    for (const m of MECANICAS) m.pasos.forEach((p, k) => {
      if (p.titulo !== "Valida") return;
      expect(p.pide, m.id).toBe("check");
      const previo = m.pasos[k - 1]!;
      expect(previo.pide === undefined || typeof previo.pide === "object", `${m.id} antes de validar se coloca o se mide`).toBe(true);
    });
    const i = iniciar("combinar").pasos.findIndex((p) => p.titulo === "Valida");
    const t = { ...iniciar("combinar"), i, desde: 0 };
    expect(avanzar(t, e({ elegida: "una" }), 5000)).toBe(t); // solo colocada: sin veredicto
    expect(avanzar(t, e({ elegida: "una", quemado: true }), 5000).i).toBe(i + 1);
  });

  it("con la pieza ya colocada el tutorial deja medir y pulsar CHECK en el paso siguiente (flujo del tutor)", () => {
    const t = iniciar("multimetro");
    expect(permite(t, { arrastrar: "1000" })).toBeNull();
    const idx = t.pasos.findIndex((p) => p.titulo === "Valida");
    expect(t.pasos.slice(1, idx).some((p) => p.objetivo === "tension" || p.objetivo === "pieza")).toBe(true); // mide antes de validar
  });

  it("la continuidad exige medir DESPUÉS de elegir el modo (una lectura vieja no vale)", () => {
    const i = iniciar("cadena").pasos.findIndex((p) => p.titulo === "Mide una");
    const s = e({ modo: "continuidad", medidas: 1 });
    const t = avanzar({ ...iniciar("cadena"), i: i - 1, desde: 0 }, s, 5000);
    expect(avanzar(t, s, 9000)).toBe(t);
    expect(avanzar(t, { ...s, medidas: 2 }, 9000).i).toBe(i + 1);
  });
});

describe("Primeros pasos (basico)", () => {
  const m = mecanica("basico")!;
  it("va primero; como mucho 8 pasos y frases de Chispa <= 8 palabras y <= 40 caracteres", () => {
    expect(MECANICAS[0]!.id).toBe("basico");
    expect(m.pasos.length).toBeLessThanOrEqual(8);
    for (const p of m.pasos) {
      expect(p.texto.trim().split(/\s+/).length, p.texto).toBeLessThanOrEqual(8);
      expect(p.texto.length, p.texto).toBeLessThanOrEqual(40);
    }
  });

  it("orden: mirar, arrastrar 1000, CHECK (ámbar), cambiar a 470, CHECK (verde), multímetro, despacho solo, fin", () => {
    expect(m.pasos.map((p) => p.objetivo)).toEqual(["circuito", "gaveta", "check", "gaveta", "check", "multimetro", "contador", "contador"]);
    expect(m.pasos.map((p) => p.pide)).toEqual([undefined, { arrastrar: "1000" }, "check", { arrastrar: "470" }, "check", undefined, "check", undefined]);
    expect(m.pasos.map(manoDe)).toEqual([null, "arrastrar", "tocar", "arrastrar", "tocar", null, null, null]);
    expect(m.pasos.some((p) => /continuidad/i.test(p.texto)), "sin desvío a continuidad").toBe(false);
  });

  it("tras el ámbar el paso siguiente pide CAMBIAR la pieza y luego CHECK otra vez hasta el verde", () => {
    let t = { ...iniciar("basico"), i: 2, desde: 0 };
    expect(avanzar(t, e({ elegida: "1000" }), 5000)).toBe(t); // colocada sin veredicto: no avanza
    t = avanzar(t, e({ elegida: "1000", aguja: "poco" }), 5000);
    expect(actual(t).pide).toEqual({ arrastrar: "470" });
    expect(permite(t, { arrastrar: "470" }, e({ elegida: "1000", aguja: "poco", pruebas: 1 }))).toBeNull();
    t = avanzar(t, e({ elegida: "470" }), 9000);
    expect(actual(t).pide).toBe("check");
    expect(avanzar(t, e({ elegida: "470" }), 13000)).toBe(t); // el verde lo da CHECK, no colocar
    expect(actual(avanzar(t, e({ elegida: "470", reparada: true }), 13000)).objetivo).toBe("multimetro");
  });

  it("los pasos de «mirar» esperan su `dura`; un toque (adelantar) los pasa ya", () => {
    const t = iniciar("basico");
    expect(avanzar(t, base, 3999)).toBe(t);
    expect(avanzar(t, base, 4000).i).toBe(1);
    expect(avanzar(adelantar(t), base, 10).i).toBe(1);
    const mover = { ...t, i: 1 };
    expect(adelantar(mover)).toBe(mover); // un paso con acción pedida no se adelanta
    expect(adelantar(saltar(t))).toEqual(saltar(t));
  });

  it("iniciar con `desde` = ahora: el primer avanzar no salta el paso 1", () => {
    const s = e({});
    expect(avanzar(iniciar("basico", 1000), s, 1000 + 100).i).toBe(0);
    expect(avanzar(iniciar("basico", 1000), s, 1000 + 4000).i).toBe(1);
  });

  it("se ofrece una vez por alias (aunque se salte), nunca en línea ni sin disco", () => {
    const d = new Map<string, string>(), alm = { getItem: (k: string) => d.get(k) ?? null, setItem: (k: string, v: string) => void d.set(k, v) };
    expect(ofrecerBasico("Ana", alm, true)).toBe(false);
    expect(basicoVisto("Ana", alm)).toBe(false);
    expect(ofrecerBasico("Ana", alm)).toBe(true);
    expect(ofrecerBasico("Ana", alm)).toBe(true); // ofrecer no marca: si practicar falla se vuelve a ofrecer
    marcarBasicoVisto("Ana", alm);
    expect(ofrecerBasico(" ana ", alm)).toBe(false);
    expect(basicoVisto("ANA", alm)).toBe(true);
    expect(ofrecerBasico("Beto", alm)).toBe(true);
    marcarBasicoVisto("Caro", alm);
    expect(ofrecerBasico("Caro", alm)).toBe(false);
    expect(ofrecerBasico("Ana", null)).toBe(false);
    expect(ofrecerBasico("Ana", { getItem: () => { throw new Error("bloqueado"); }, setItem: () => {} })).toBe(false);
  });

  it("tras un CHECK sin verde se puede volver a colocar piezas (no queda clavado en «Valida»)", () => {
    const t = iniciar("fusibles");
    const v = { ...t, i: t.pasos.findIndex((p) => p.pide === "check") };
    expect(permite(v, { arrastrar: "5x20F:2" })).not.toBeNull(); // antes de probar: solo CHECK
    expect(permite(v, { arrastrar: "5x20F:2" }, e({ pruebas: 1 }))).toBeNull(); // probó y quedó ámbar: corrige
    expect(permite(v, { arrastrar: "zzz" }, e({ pruebas: 1, reparada: true }))).not.toBeNull();
  });
});
