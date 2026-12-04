import { describe, expect, it } from "vitest";
import { generar } from "../../spike/src/engine/generador";
import { actual, adelantar, avanzar, basicoVisto, esFin, esUltimo, GRUPOS, iniciar, manoDe, marcarBasicoVisto, MECANICAS, mecanica, MIN_PASO_MS, ofrecerBasico, parteSiguiente, permite, pistaReto, revela, textoGuia, saltar, siguiente, textoPaso, type EstadoTut } from "../src/tutorial";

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
  // Placa libre (gabinetes 1 y 2): la solución es el montaje de referencia; vale cualquiera que cumpla.
  // Dos ramas (Averías, etapa 2), nivel 3 a 9 V: arriba 470 Ω + LED; abajo 220 Ω, LED (abierto) y 220 Ω.
  ramas: { circuito: "diagnostico", volts: 9, solucion: "marcar:4", opciones: ["marcar:1", "marcar:2", "marcar:3", "marcar:4", "marcar:5"] },
  placa: { circuito: "placa3", volts: 9, solucion: "F:foco:1@0,0;F:foco:2@0,5|+0>0,4;1,4>-2;+1>0,9;1,9>-3", opciones: ["F:foco:2", "R:470:1", "F:foco:1"] },
  turbina: { circuito: "placa3", volts: 9, solucion: "S:int:1@0,0;M:motor:1@1,1;R:560:1@0,5;L:rojo:1@1,6|+0>0,4;2,4>-4;+1>0,9;2,9>-5", opciones: ["M:motor:1", "L:rojo:1", "F:foco:1", "R:100:1", "S:int:1", "R:560:1"] },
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
  basico: [base, e({ elegida: "470" }), e({ modo: "tension" }), e({ modo: "tension", medido: true }), e({ elegida: "470", reparada: true }), e({ despachados: 1 })],
  resistencia: [e({ elegida: "470" }), e({ modo: "tension" }), e({ modo: "tension", medido: true }), e({ elegida: "470", reparada: true }), e({ despachados: 1 })],
  multimetro: [e({ modo: "continuidad" }), e({ modo: "continuidad", medidas: 1 }), e({ elegida: "470" }), e({ modo: "tension" }), e({ modo: "tension", medido: true }), e({ elegida: "470", reparada: true }), e({ despachados: 1 })],
  fusible: [e({ elegida: "1" }), e({ modo: "tension" }), e({ modo: "tension", medido: true }), e({ elegida: "1", reparada: true }), e({ despachados: 1 })],
  cadena: [e({ modo: "continuidad" }), e({ modo: "continuidad", medidas: 1 }), e({ modo: "continuidad", medidas: 2, localizada: true }), e({ elegida: "3:r470" }), e({ elegida: "3:r470", reparada: true }), e({ despachados: 1 })],
  diagnostico: [base, e({ modo: "continuidad" }), e({ modo: "continuidad", medidas: 2, localizada: true }), e({ elegida: "marcar:2" }), e({ elegida: "marcar:2", reparada: true })],
  ramas: [base, e({ modo: "continuidad" }), e({ modo: "continuidad", medidas: 2, localizada: true }), e({ elegida: "marcar:4" }), e({ elegida: "marcar:4", reparada: true })],
  placa: [e({ piezas: ["F:foco:1", "F:foco:2"] }), e({ piezas: ["F:foco:1", "F:foco:2"], cables: 4, completo: true }), e({ reparada: true }), e({ despachados: 1 })],
  turbina: [e({ piezas: ["S:int:1", "M:motor:1"] }), e({ piezas: ["S:int:1", "M:motor:1", "R:560:1", "L:rojo:1"] }), e({ piezas: ["S:int:1", "M:motor:1", "R:560:1", "L:rojo:1"], cables: 4, completo: true }), e({ reparada: true }), e({ despachados: 1 })],
  combinar: [e({ modo: "continuidad" }), e({ modo: "continuidad", medidas: 1 }), e({ elegida: "serie" }), e({ elegida: "serie", reparada: true }), e({ despachados: 1 })],
  divisor: [e({ elegida: "220" }), e({ elegida: "220", modo: "tension" }), e({ elegida: "220", modo: "tension", medido: true }), e({ elegida: "220", reparada: true }), e({ despachados: 1 })],
  protegido: [e({ elegida: "220" }), e({ modo: "tension" }), e({ modo: "tension", medido: true }), e({ elegida: "220", reparada: true }), e({ despachados: 1 })],
  colores: [e({ elegida: "470" }), e({ modo: "tension" }), e({ modo: "tension", medido: true }), e({ elegida: "470", reparada: true }), e({ despachados: 1 })],
  placaExperta: [e({ piezas: ["S:int:1"] }), e({ piezas: ["S:int:1", "R:220:1", "L:rojo:1"] }), e({ piezas: ["S:int:1", "R:220:1", "L:rojo:1"], cables: 2, completo: true }), e({ modo: "tension" }), e({ modo: "tension", medido: true }), e({ reparada: true }), e({ despachados: 1 })],
  fusibles: [e({ elegida: "5x20T:2" }), e({ elegida: "5x20T:2", reparada: true }), e({ despachados: 1 })],
};

describe("mini-tutoriales por mecánica", () => {
  it("son 15 partes en 5 tutoriales ofrecidos («Averías» apagado), en el orden de los grupos, con ids únicos y datos válidos", () => {
    expect(GRUPOS.map((g) => g.nombre)).toEqual(["Primeros pasos", "Fusibles", "Placa", "Combinar", "Colores"]);
    expect(siguiente("fusibles")).toBe("placa"); // salta la pieza muerta
    expect(MECANICAS.map((m) => m.id)).toEqual(["basico", "resistencia", "multimetro", "fusible", "fusibles", "cadena", "diagnostico", "ramas", "placa", "turbina", "placaExperta", "combinar", "divisor", "protegido", "colores"]);
    expect(new Set(MECANICAS.map((m) => m.id)).size).toBe(15);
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

  it("siguiente() encadena las 12 partes ofrecidas y el último no tiene siguiente; parteSiguiente() no sale del grupo", () => {
    const orden: string[] = [];
    for (let id: string | null = MECANICAS[0]!.id; id; id = siguiente(id)) orden.push(id);
    expect(orden).toEqual(GRUPOS.flatMap((g) => g.partes));
    expect(siguiente("basico")).toBe("resistencia");
    expect(siguiente("protegido")).toBe("colores");
    expect(siguiente("ramas")).toBe("placa"); // «Averías» ya no se ofrece, pero desde una de sus partes se vuelve a lo ofrecido
    expect(siguiente("colores")).toBeNull();
    expect(parteSiguiente("multimetro")).toBeNull();
    expect(parteSiguiente("turbina")).toBe("placaExperta");
    expect(parteSiguiente("nada")).toBeNull();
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
      if (iniciar(id).pasos[1]!.pide !== ultima) expect(permite(iniciar(id), ultima, e({ elegida: sol, falta: null })), `${id} deja CHECK desde el paso 1`).not.toBeNull(); // colocada pero sin validar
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
    expect(avanzar(t, e({ elegida: "1000" })).i).toBe(0);
    expect(avanzar(t, e({ elegida: "470" })).i).toBe(1);
  });

  it("ningún tutorial pide una pieza equivocada: cada pieza pedida es la solución del pod, sin repetir ni «cambiar»", () => {
    for (const m of MECANICAS) {
      const pides = m.pasos.flatMap((p) => (typeof p.pide === "object" ? [p.pide.arrastrar] : [])), sol = SEMILLAS[m.id]!.solucion;
      expect(new Set(pides).size, m.id).toBe(pides.length);
      if (m.id !== "placa" && m.id !== "turbina" && m.id !== "placaExperta" && m.id !== "diagnostico") for (const x of pides) expect(sol === x || sol.endsWith(`:${x}`), `${m.id} pide ${x}`).toBe(true);
      for (const p of m.pasos) expect(p.texto, `${m.id} ${p.titulo}`).not.toMatch(/cambia a|ámbar|poca luz|se quema el LED/i);
    }
  });

  it("cada número se muestra ≥1,4 s y en orden, aunque la condición ya se cumpla", () => {
    let t = iniciar("resistencia");
    t = avanzar(t, e({ elegida: "470" }), 100);
    expect(t.i).toBe(0); // el paso 1 aún no lleva 1,4 s visible
    t = avanzar(t, e({ elegida: "470" }), 1400);
    expect(t.i).toBe(1);
    expect(avanzar(t, e({ modo: "tension" }), 1400 + 1399)).toBe(t); // el paso 2 tampoco
    expect(avanzar(t, e({ modo: "tension" }), 1400 + 1400).i).toBe(2);
  });

  it("en un reto deja probar cualquier pieza, pero el paso solo se cumple con la buena; CHECK solo en sus pasos", () => {
    const t = iniciar("fusible");
    expect(permite(t, { arrastrar: "1" })).toBeNull();
    expect(permite(t, { arrastrar: "3" })).toBeNull(); // colocar es gratis
    expect(avanzar(t, e({ elegida: "3" }), 1400).i).toBe(0);
    expect(avanzar(t, e({ elegida: "1" }), 1400).i).toBe(1);
    expect(permite(t, "check")).not.toBeNull();
  });

  it("resistencia: probar cualquier pieza en el reto; CHECK solo en su paso", () => {
    const t = iniciar("resistencia");
    expect(permite(t, { arrastrar: "470" })).toBeNull();
    expect(permite(t, { arrastrar: "1000" })).toBeNull();
    expect(permite(t, "check")).not.toBeNull();
    const ck = { ...t, i: t.pasos.findIndex((p) => p.pide === "check") };
    expect(permite(ck, "check")).toBeNull();
    expect(permite({ ...ck, i: ck.i - 1 }, "check", e({ reparada: true }))).toBeNull(); // jugador rápido: ya en verde, pulsa CHECK antes de 1,4 s
    expect(permite({ ...ck, i: ck.i - 1 }, "check", base)).not.toBeNull();
  });

  it("en «Valida» se puede volver a poner la pieza del paso anterior (si la devolvió a la gaveta no queda atascado)", () => {
    const t = { ...iniciar("fusibles"), i: 1 };
    expect(permite(t, { arrastrar: "5x20T:2" })).toBeNull();
    expect(permite(t, { arrastrar: "car:7.5" })).not.toBeNull();
  });

  it("CHECK solo termina con el pod despachado; reparada no basta para saltar su paso", () => {
    const t = { ...iniciar("resistencia"), i: iniciar("resistencia").pasos.findIndex((p) => p.titulo === "Check"), desde: 0 };
    expect(avanzar(t, e({ reparada: true }), 5000)).toBe(t);
    expect(avanzar(t, e({ despachados: 1 }), 5000).i).toBe(t.i + 1);
  });

  it("jugador rápido: con el paso cumplido acepta la acción del siguiente (<1,4 s)", () => {
    const t = { ...iniciar("fusibles"), desde: 0 }; // arrastrar T2; el siguiente es «Valida»
    const puesta = e({ elegida: "5x20T:2" });
    expect(permite(t, "check", puesta)).toBeNull();
    expect(permite(t, "check", base)).not.toBeNull();
    expect(avanzar(t, puesta, 100)).toBe(t);
  });

  it("saltar lo desactiva, libera todo y no pierde el paso", () => {
    const t = saltar(avanzar(iniciar("resistencia"), e({ elegida: "470" })));
    expect(t.activo).toBe(false);
    expect(actual(t).titulo).toBe("Tensión");
    expect(permite(t, { arrastrar: "1000" })).toBeNull();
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
    expect(avanzar(t, e({ elegida: "serie" }), 5000)).toBe(t); // solo colocada: sin veredicto
    expect(avanzar(t, e({ elegida: "serie", reparada: true }), 5000).i).toBe(i + 1);
  });

  it("con la pieza ya colocada el tutorial deja medir y pulsar CHECK en el paso siguiente (flujo del tutor)", () => {
    const t = iniciar("multimetro");
    expect(permite({ ...t, i: 2 }, { arrastrar: "470" })).toBeNull();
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

  it("orden: mirar, arrastrar 470 (la correcta), tensión, medir la pieza, CHECK (verde), despacho solo, fin", () => {
    expect(m.pasos.map((p) => p.objetivo)).toEqual(["circuito", "gaveta", "tension", "pieza", "check", "contador", "contador"]);
    expect(m.pasos.map((p) => p.pide)).toEqual([undefined, { arrastrar: "470" }, undefined, undefined, "check", "check", undefined]);
    expect(m.pasos.map(manoDe)).toEqual([null, "arrastrar", "tocar", "tocar", "tocar", null, null]);
    expect(m.pasos.some((p) => /continuidad/i.test(p.texto)), "sin desvío a continuidad").toBe(false);
  });

  it("colocada la 470 se mide con TENSIÓN y solo CHECK da el verde (colocar no valida)", () => {
    let t = { ...iniciar("basico"), i: 1, desde: 0 };
    t = avanzar(t, e({ elegida: "470" }), 5000);
    expect(actual(t).objetivo).toBe("tension");
    t = avanzar(avanzar(t, e({ elegida: "470", modo: "tension" }), 9000), e({ elegida: "470", modo: "tension", medido: true }), 13000);
    expect(actual(t).pide).toBe("check");
    expect(avanzar(t, e({ elegida: "470", modo: "tension", medido: true }), 17000)).toBe(t); // el verde lo da CHECK
    expect(actual(avanzar(t, e({ elegida: "470", reparada: true }), 17000)).objetivo).toBe("contador");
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

describe("retos: la respuesta no se dice de entrada", () => {
  const pasos = MECANICAS.flatMap((m) => m.pasos.map((p) => ({ id: m.id, p }))).filter(({ p }) => typeof p.pide === "object");
  it("todo paso que pide una pieza es un reto, con frases de 70 letras como máximo", () => {
    expect(pasos.length).toBeGreaterThanOrEqual(10);
    for (const { id, p } of pasos) { expect(p.ayuda, id).toBeTruthy(); expect(p.ayuda!.length, id).toBeLessThanOrEqual(70); }
  });
  it("ni el texto ni la ayuda nombran la pieza (tribunal: no regalar la respuesta)", () => {
    for (const { id, p } of pasos) {
      const pieza = (p.pide as { arrastrar: string }).arrastrar;
      if (id === "colores") continue; // ahí el valor es el enunciado: se busca leyendo bandas
      const nombres = pieza === "serie" ? [/en serie/i] : pieza === "1" ? [/\b1 A\b/] : pieza.startsWith("5x20") ? [/\bT2\b/] : [new RegExp(`\\b${pieza.replace(/^r/, "")} ?Ω`)];
      for (const re of nombres) { expect(p.texto, id).not.toMatch(re); expect(p.ayuda!, id).not.toMatch(re); }
    }
  });
  it("deja probar cualquier pieza, orienta al fallar y al segundo intento explica cómo hallarla", () => {
    const t = iniciar("resistencia"), p = t.pasos[0]!;
    expect(permite(t, { arrastrar: "1000" })).toBeNull();
    expect(permite(t, "check")).not.toBeNull();
    expect(pistaReto(p, "470", "led", 1)).toBeNull();
    expect(pistaReto(p, "1000", "led", 1)).toBe("Frena de más: prueba menos Ω.");
    expect(pistaReto(p, "220", "led", 1)).toBe("Frena poco: prueba más Ω.");
    expect(pistaReto(p, "220", "led", 2)).toBe(p.ayuda);
    expect([revela(p, 0), revela(p, 1), revela(p, 2)]).toEqual([false, false, false]);
    expect([textoGuia(p, 1), textoGuia(p, 2)]).toEqual([p.texto, p.ayuda]);
  });
});

describe("frases guía: primer paso «Empecemos…», los siguientes «Siguiente paso: …»", () => {
  it("cada tutorial abre con «Empecemos» y no repite la fórmula del paso siguiente", () => {
    for (const m of MECANICAS) {
      expect(m.pasos[0]!.texto, m.id).toMatch(/^Empecemos/);
      for (const p of m.pasos.slice(1)) expect(p.texto, m.id).not.toMatch(/^Empecemos|El siguiente paso es/);
    }
  });
});
