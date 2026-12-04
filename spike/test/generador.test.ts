import { describe, expect, it } from "vitest";
import { encadena, fam, generar, generarOleada, mulberry32, podsRival, oleadaDe, presupuesto, sinCadena, validarPartida, validarPodOleada, validarZona, type Pod } from "../src/engine/generador.js";
import { evaluar, jugadas } from "../src/engine/pods.js";
import type { Nivel } from "../src/protocol.js";

const NIVELES: Nivel[] = [1, 2];

describe("generador de pods (RF-06)", () => {
  it("mulberry32 es determinista y distinto por semilla", () => {
    const a = mulberry32(42), b = mulberry32(42), c = mulberry32(43);
    const xs = [a(), a(), a()];
    expect([b(), b(), b()]).toEqual(xs);
    expect(c()).not.toBe(xs[0]);
    expect(xs.every((x) => x >= 0 && x < 1)).toBe(true);
  });

  it.each(NIVELES)("nivel %i: la misma semilla regenera los mismos pods; otra semilla, otros", (nivel) => {
    expect(generar(123, nivel)).toEqual(generar(123, nivel));
    const distintas = new Set(Array.from({ length: 20 }, (_, s) => JSON.stringify(generar(s, nivel))));
    expect(distintas.size).toBeGreaterThan(15);
  });

  it.each(NIVELES)("nivel %i: 500 sorteos válidos (10 000 a mano con npm run validar:sorteos; el CI no lo corre)", (nivel) => {
    for (let s = 0; s < 500; s++) expect(validarPartida(generar(s, nivel), nivel)).toBeNull();
  });

  it("estructura: 5 pods, los 3 primeros con una zona; cada zona con exactamente una opción correcta", () => {
    const pods = generar(7, 2);
    expect(pods.map((p) => p.numero)).toEqual([1, 2, 3, 4, 5]);
    expect(pods.slice(0, 3).every((p) => p.zonas.length === 1)).toBe(true);
    for (const z of pods.flatMap((p) => p.zonas)) {
      if (z.circuito === "perilla" || z.circuito === "placa3") { expect(validarZona(z)).toBeNull(); continue; } // la perilla acepta cualquier paso del verde; la placa, cualquier montaje que cumpla
      expect(jugadas(z).filter((o) => evaluar(z, o) === "correcto")).toEqual([z.solucion]);
    }
  });

  it("cada zona de resistencia ofrece 3 de las 4 y el voltaje fija la correcta (Figura 8)", () => {
    const zonas = Array.from({ length: 200 }, (_, s) => generar(s, 1)).flat().flatMap((p) => p.zonas).filter((z) => z.circuito === "led");
    expect(zonas.every((z) => z.opciones.length === 3)).toBe(true);
    const porVolts = new Map(zonas.map((z) => [z.volts, z.solucion]));
    expect(Object.fromEntries(porVolts)).toEqual({ 3.7: "100", 4.5: "220", 9: "470", 15: "1000" });
    // la correcta no está siempre en la misma posición
    expect(new Set(zonas.map((z) => z.opciones.indexOf(z.solucion))).size).toBe(3);
  });

  it("la resistencia correcta se reparte parecido entre las 4 (Radar, niveles 1 y 2)", () => {
    for (const nivel of [1, 2] as const) {
      const n: Record<string, number> = {};
      for (let s = 0; s < 400; s++) for (const p of generar(s, nivel)) for (const z of p.zonas) if (z.circuito === "led") n[z.solucion] = (n[z.solucion] ?? 0) + 1;
      expect(Object.keys(n).sort()).toEqual(["100", "1000", "220", "470"]);
      const v = Object.values(n); expect(Math.min(...v)).toBeGreaterThan(Math.max(...v) * 0.6);
    }
  });

  it("nivel 2 cubre focos en paralelo, interruptor y perilla (el fusible queda como variante fuera del sorteo)", () => {
    const zonas = Array.from({ length: 50 }, (_, s) => generar(s, 2)).flat().flatMap((p) => p.zonas);
    const de = (c: string) => zonas.find((z) => fam(z) === c)!;
    for (const c of ["luces", "interruptor"]) { expect(de(c).circuito).toBe("placa3"); expect(validarZona(de(c))).toBeNull(); } // Placa libre: gabinetes 1 y 2 (test/gabinetes.test.ts)
    expect(Object.fromEntries(["0.5", "1", "3"].map((o) => [o, evaluar({ circuito: "fusible", volts: 9 }, o)]))).toEqual({ "0.5": "poco", "1": "correcto", "3": "se quema" });
    // perilla: más resistencia = menos corriente; a 0 Ω se quema, hay zona verde y al tope de resistencia la luz es poca o justa
    const p = de("perilla"), e = (o: string) => evaluar(p, o);
    expect([e("0"), e(p.solucion), e("20")]).toEqual(["se quema", "correcto", expect.stringMatching(/poco|correcto/)]);
    const orden = ["se quema", "demasiado", "correcto", "poco"], rank = p.opciones.map((o) => orden.indexOf(e(o)));
    expect(rank).toEqual([...rank].sort((a, b) => a - b));
  });

  it("presupuesto: igual para ambos jugadores porque reciben la misma secuencia; pods 1 a 3 acotados", () => {
    for (const nivel of NIVELES) {
      const pods = generar(99, nivel);
      expect(pods.slice(0, 3).every((p) => presupuesto(p) <= 2)).toBe(true);
    }
  });

  it.each([1, 2, "mixto"] as const)("justicia, perfil %s: 1000 semillas, presupuesto por pod acotado (≤2 en pods 1-3, ≤7 en 4-5) y regenerado igual para el otro jugador", (perfil) => {
    for (let s = 0; s < 1000; s++) {
      const a = generar(s, perfil), b = generar(s, perfil);
      expect(a.map(presupuesto)).toEqual(b.map(presupuesto));
      a.forEach((p, i) => expect(presupuesto(p)).toBeLessThanOrEqual(i < 3 ? 2 : 7));
    }
  });

  it("el validador rechaza soluciones falsas, opciones triviales y falta de cobertura", () => {
    const pods = generar(5, 1);
    const copia = (): Pod[] => structuredClone(pods);
    const z = pods[0]!.zonas[0]!;

    const malaSolucion = copia();
    malaSolucion[0]!.zonas[0]!.solucion = z.opciones.find((o) => o !== z.solucion)!;
    expect(validarPartida(malaSolucion, 1)).toMatch(/solución no única/);

    expect(validarZona({ ...z, opciones: [z.solucion] })).toMatch(/insuficientes/);
    expect(validarZona({ ...z, opciones: [z.solucion, "47"] })).toMatch(/catálogo/);
    // cabina de nivel 1 a 3,7 V: ninguna resistencia deja los dos LED en verde
    expect(validarZona({ zona: 1, nombre: "cabina", circuito: "cabina", volts: 3.7, opciones: ["100", "220", "470"], solucion: "100" })).not.toBeNull();

    const sinCobertura = copia().map((p) => ({ ...p, zonas: p.zonas.filter((x) => x.circuito !== "cabina") }));
    expect(validarPartida(sinCobertura, 1)).not.toBeNull();
  });
});

describe("generador en modo demo (solo Radar)", () => {
  it("10 000 sorteos demo son válidos y deterministas: 5 pods, solo Radar, LED, 4,5 o 9 V, 4 resistencias", () => {
    const semillas = mulberry32(7);
    for (let i = 0; i < 10_000; i++) {
      const s = Math.floor(semillas() * 2 ** 32);
      const pods = generar(s, 1, "radar");
      expect(validarPartida(pods, 1, "radar")).toBeNull();
      if (i < 50) expect(generar(s, 1, "radar")).toEqual(pods);
    }
  });

  it("las fuentes varían y la solución es la del motor (4,5 V → 220 Ω, 9 V → 470 Ω)", () => {
    const zonas = Array.from({ length: 200 }, (_, s) => generar(s, 1, "radar")).flat().map((p) => p.zonas[0]!);
    expect(new Set(zonas.map((z) => z.volts))).toEqual(new Set([4.5, 9]));
    for (const z of zonas) expect(z.solucion).toBe(z.volts === 9 ? "470" : "220");
  });

  it("validarPartida en demo rechaza un pod con otra zona", () => {
    const pods = generar(1, 1, "radar");
    pods[2]!.zonas[0] = { ...pods[2]!.zonas[0]!, zona: 1, nombre: "cabina" };
    expect(validarPartida(pods, 1, "radar")).toMatch(/demo, pod 3/);
  });
});

describe("generador en modo demo de cableado (Radar, Cabina/Turbina y perilla)", () => {
  it("10 000 sorteos válidos y deterministas: pod 1 Radar LED, pod 3 perilla, pods 2/4/5 Cabina y Turbina (4-5 con una o dos zonas)", () => {
    const semillas = mulberry32(11);
    const tamanos = new Set<number>();
    for (let i = 0; i < 10_000; i++) {
      const s = Math.floor(semillas() * 2 ** 32);
      const pods = generar(s, 1, "cableado");
      expect(validarPartida(pods, 1, "cableado")).toBeNull();
      if (i < 50) expect(generar(s, 1, "cableado")).toEqual(pods);
      expect(pods.slice(0, 3).every((p) => p.zonas.length === 1)).toBe(true);
      expect([pods[0]!.zonas[0]!.circuito, pods[2]!.zonas[0]!.circuito]).toEqual(["led", "perilla"]);
      pods.slice(3).forEach((p) => tamanos.add(p.zonas.length));
    }
    expect(tamanos).toEqual(new Set([1, 2]));
  });

  it("veredictos del motor: Cabina pide paralelo, Turbina pide serie; la gaveta ofrece todos los montajes", () => {
    const zonas = Array.from({ length: 30 }, (_, s) => generar(s, 1, "cableado")).flat().flatMap((p) => p.zonas).filter((z) => z.circuito === "luces" || z.circuito === "interruptor");
    for (const z of zonas) {
      expect(z.solucion).toBe(z.circuito === "luces" ? "paralelo" : "serie");
      expect(z.opciones.length).toBe(z.circuito === "luces" ? 3 : 2);
    }
  });

  it("validarPartida en demo de cableado rechaza el Radar y un pod pequeño con dos zonas", () => {
    const radar = generar(1, 1, "cableado");
    radar[1]!.zonas[0] = generar(1, 1, "radar")[0]!.zonas[0]!;
    expect(validarPartida(radar, 1, "cableado")).toMatch(/demo, pod 2/);
    const doble = generar(2, 1, "cableado");
    const otra = doble.flatMap((p) => p.zonas).find((z) => z.zona !== doble[0]!.zonas[0]!.zona && z.zona !== 3)!;
    doble[0]!.zonas.push(otra);
    expect(validarPartida(doble, 1, "cableado")).toMatch(/2 zonas/);
  });
});

// En spike/test/generador.test.ts
describe("generador en modo demo de cableado (Radar, Cabina/Turbina y perilla)", () => {
  it("10 000 sorteos válidos y deterministas: pod 1 Radar LED, pod 3 perilla, pods 2/4/5 Cabina y Turbina (4-5 con una o dos zonas)", () => {
     // ...
  }, 15000); 
});

describe("falla encadenada (solo Oleadas)", () => {
  const h = (x: string) => { let a = 5381; for (const c of x) a = (Math.imul(a, 33) ^ c.charCodeAt(0)) >>> 0; return a; };
  // Huellas (resistencias: 15 V y reparto de la correcta, ver VOLTS_SORTEO; nivel 1 recalculado al sortear 3 mecánicas distintas (led, cabina, cadena, fusible) en los pods 1-3 y luces/interruptor en los 4-5; nivel 2 actualizado al añadir LED invertido, circuito abierto, combinar, divisor y protegido y, en el bloque 5, al cambiar invertido/abierto por la cadena y, en la ronda del 30-oct, al fijar la gaveta de la cadena con todos los tipos); tomadas antes de añadir la encadenada: el duelo, la práctica normal y las zonas de Oleadas no deben cambiar.
  // 26-nov: recalculadas al pasar luces e interruptor a la Placa libre (gabinetes de placa3).
  const HUELLAS: [Nivel, number, number, number][] = [
    [1,  1,  62205480,  1091483873], [1,  7,  1795840007,  2791647187], [1,  42,  2360268951,  4045585650], [1,  20261019,  2756220169,  3427845968],
    [2,  1,  996253649,  3072681314], [2,  7,  4164373158,  542017761], [2,  42,  4133634129,  2808190302], [2,  20261019,  1420501925,  3566499638],
  ];
  it.each(HUELLAS)("nivel %i, semilla %i: mismos pods que antes (partida y zonas de las 18 primeras oleadas)", (nivel, s, partida, oleada) => {
    expect(h(JSON.stringify(generar(s, nivel)))).toBe(partida);
    const zonas = Array.from({ length: 18 }, (_, i) => { const p = generarOleada(s, nivel, i + 1); return { numero: p.numero, zonas: p.zonas }; });
    expect(h(JSON.stringify(zonas))).toBe(oleada);
  });

  it("rampa: ninguna en las oleadas 1 y 2; un pod de cada 3 desde la 3 y uno de cada 2 desde la 5", () => {
    for (let s = 0; s < 200; s++) {
      for (let n = 1; n <= 6; n++) expect(encadena(s, n)).toBe(false);
      for (const g of [7, 10]) expect([0, 1, 2].filter((i) => encadena(s, g + i))).toHaveLength(1);
      for (let g = 13; g < 31; g += 2) expect([0, 1].filter((i) => encadena(s, g + i))).toHaveLength(1);
    }
    expect(oleadaDe(7)).toBe(3);
    expect(oleadaDe(13)).toBe(5);
  });

  it.each(NIVELES)("nivel %i: 300 sorteos de 18 pods válidos; la segunda falla se resuelve con otra pieza y es determinista", (nivel) => {
    let vistas = 0;
    for (let s = 0; s < 300; s++) {
      for (let n = 1; n <= 18; n++) {
        const p = generarOleada(s, nivel, n);
        expect(validarPodOleada(p, nivel)).toBeNull();
        expect(JSON.stringify(generarOleada(s, nivel, n))).toBe(JSON.stringify(p));
        if (!encadena(s, n)) expect(p.encadenada).toBeUndefined();
        if (p.encadenada) {
          vistas++;
          const b = p.zonas.find((z) => z.zona === p.encadenada!.zona)!;
          expect(p.encadenada.opciones.map((o) => evaluar(p.encadenada!, o)).filter((v) => v === "correcto")).toHaveLength(1);
          expect(evaluar(p.encadenada, b.solucion)).not.toBe("correcto"); // repetir la pieza de la primera no sirve
        }
      }
    }
    // nivel 1: solo led/cabina se encadenan y ya están solo en los pods 1-3 (sin encadenada hasta la oleada 3, pods 7+), así que no sale ninguna
    if (nivel === 1) expect(vistas).toBe(0); else expect(vistas).toBeGreaterThan(300);
  });
});

describe("pods del segundo jugador (podsRival)", () => {
  it("misma cantidad de zonas y presupuesto por pod, partida válida y determinista", () => {
    for (const perfil of ["mixto", 1, 2, 3] as const) {
      for (let s = 0; s < 40; s++) {
        const a = generar(s, perfil), b = podsRival(a, s, perfil);
        expect(validarPartida(b, perfil), `${perfil} ${s}`).toBeNull();
        expect(podsRival(a, s, perfil)).toEqual(b);
        a.forEach((p, i) => {
          expect(b[i]!.zonas.length).toBe(p.zonas.length);
          expect(presupuesto(b[i]!)).toBe(presupuesto(p));
        });
      }
    }
  });

  it("pods 1-3 conservan zona y familia (otros valores) salvo en el nivel 3; los pods 4-5 suelen cambiar de mecánica", () => {
    const clave = (pod: Pod) => pod.zonas.map((z) => `${z.zona}${z.circuito}`).join();
    let distintos = 0, total = 0;
    for (const perfil of ["mixto", 1, 2, 3] as const) {
      for (let s = 0; s < 40; s++) {
        const a = generar(s, perfil), b = podsRival(a, s, perfil);
        a.forEach((p, i) => {
          if (i < 3 && perfil !== 3) { expect(clave(b[i]!)).toBe(clave(p)); return; }
          if (perfil !== 1 && (i >= 3 || perfil === 3)) { total++; if (clave(p) !== clave(b[i]!)) distintos++; }
          if (i < 3) expect(b[i]!.zonas).toHaveLength(1);
        });
      }
    }
    expect(distintos / total).toBeGreaterThan(0.6);
  });

  it("en el nivel 1 cambia la solución o la batería (zonas de led y cabina; cadena y fusible tienen pocas soluciones posibles)", () => {
    let iguales = 0, total = 0;
    for (let s = 0; s < 100; s++) {
      const a = generar(s, 1), b = podsRival(a, s, 1);
      a.forEach((p, i) => p.zonas.forEach((z, k) => { if (z.circuito !== "led" && z.circuito !== "cabina") return; total++; if (b[i]!.zonas[k]!.solucion === z.solucion && b[i]!.zonas[k]!.volts === z.volts) iguales++; }));
    }
    expect(iguales / total).toBeLessThan(0.15);
  });
});

describe("sin «averigua la pieza dañada»", () => {
  it("cambia solo las zonas cadena por LED válidas y deja el resto igual", () => {
    let cambiadas = 0;
    for (let semilla = 1; semilla <= 40; semilla++) for (const nivel of [1, 2] as const) for (const pod of generar(semilla, nivel)) {
      const sin = sinCadena(pod, semilla);
      expect(sin.zonas.some((z) => z.circuito === "cadena")).toBe(false);
      pod.zonas.forEach((z, k) => {
        if (z.circuito !== "cadena") return expect(sin.zonas[k]).toBe(z);
        cambiadas++;
        expect([sin.zonas[k]!.circuito, sin.zonas[k]!.zona]).toEqual(["led", z.zona]);
        expect(validarZona(sin.zonas[k]!)).toBeNull();
      });
    }
    expect(cambiadas).toBeGreaterThan(0);
  });
});
