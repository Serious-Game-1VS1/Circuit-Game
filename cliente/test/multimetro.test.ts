import { describe, expect, it } from "vitest";
import type { Medida } from "../../spike/src/protocol";
import { T, anguloTension, AYUDA_USO, ayudaPrimerasVeces, VECES_AYUDA, leerMedida, luzValidacion, lecturaLista, MEDIR_MS, textoMedida, textoModo } from "../src/multimetro";

const tension = (fraccion: number, t: Medida["tension"]): Medida => ({ t: "medida", seq: 3, t0: 0, zona: 1, modo: "tension", punto: "carga1", tension: t, fraccion });

describe("multímetro del Taller", () => {
  it("la lectura solo aparece tras ~1 s y con la respuesta de esa medición", () => {
    const m = { seq: 3, desde: 1000, punto: "carga1" };
    expect(lecturaLista(m, tension(0.5, "parte"), 1000 + MEDIR_MS - 1)).toBeNull();
    expect(lecturaLista(m, undefined, 5000)).toBeNull();
    expect(lecturaLista(m, tension(0.5, "parte"), 1000 + MEDIR_MS / 2, MEDIR_MS / 2)).not.toBeNull(); // Multímetro rápido
    expect(lecturaLista(m, { ...tension(0.5, "parte"), seq: 2 }, 5000)).toBeNull();
    expect(lecturaLista(m, tension(0.5, "parte"), 1000 + MEDIR_MS)).toMatchObject({ fraccion: 0.5 });
  });

  it("aguja y textos de tensión y continuidad", () => {
    expect([0, 0.5, 1, 2].map(anguloTension)).toEqual([-60, 0, 60, 60]);
    expect(textoMedida(tension(1, "toda"))).toMatch(/camino está cortado/);
    expect(textoMedida({ ...tension(0, "nada"), modo: "continuidad", pasa: false })).toMatch(/^No pasa/);
    expect(textoMedida(tension(1, "toda"), "invertido")).toMatch(/revisa su sentido/); // LED invertido: pista de polaridad, no «cortado»
    expect(textoMedida(tension(1, "toda"), "abierto")).toMatch(/camino está cortado/);
    expect(textoMedida(tension(1, "toda"), "divisor")).toMatch(/nodo medio/);
    expect(textoMedida(tension(1, "toda"), "divisor")).not.toMatch(/9 V|casi toda/); // en el medio con R2 = R1 queda la mitad: no se revela la solución
    expect(textoMedida(tension(1, "toda"), "protegido")).toMatch(/diodo, el LED y la resistencia/);
    expect(textoMedida(tension(1, "toda"), "divisor")).not.toMatch(/cortado/);
    expect(textoMedida(tension(1, "toda"), "protegido")).not.toMatch(/cortado/);
    expect(textoModo("continuidad")).toMatch(/^Batería desconectada/);
  });

  it("continuidad = sin tensión y con la pieza quitada: textos del hueco y sin color (no hay dial)", () => {
    expect(T.quitaPieza).toBe("Quita la pieza para medir continuidad.");
    expect(textoModo("continuidad", "led")).toMatch(/Toca el hueco. Si hay una pieza, se quita sola/);
    expect(textoModo("continuidad", "cadena")).not.toMatch(/Quita la pieza/);
    const hueco: Medida = { t: "medida", seq: 1, t0: 0, zona: 1, modo: "continuidad", punto: "pieza", pasa: false };
    expect(textoMedida(hueco, "led")).toMatch(/Hueco vacío/);
    expect(leerMedida(hueco, { circuito: "led", volts: 9 })).toMatchObject({ cifra: "No pasa" });
  });

  it("Reactor: el multímetro no promete amperios y la lectura del fusible se explica", () => {
    const cont = (pasa: boolean): Medida => ({ t: "medida", seq: 1, t0: 0, zona: 1, modo: "continuidad", punto: "pieza", pasa });
    expect(textoModo("tension", "fusible")).toMatch(/se fundió/);
    expect(textoMedida(cont(true), "fusible")).toMatch(/no dice cuánto aguanta/);
    expect(textoMedida({ ...cont(true), punto: "carga1" }, "fusible")).toMatch(/^Pasa: la corriente/);
  });
});

describe("luz de validación", () => {
  it("apagado sin veredicto; verde correcto; ámbar poco/demasiado; rojo si se quema", () => {
    expect(luzValidacion(undefined)).toBeNull();
    expect(luzValidacion({ aguja: null, quemado: false })).toBeNull();
    expect(luzValidacion({ aguja: null, quemado: false, cortocircuito: true })).toBe("rojo"); // un corto es rojo, no apagado
    expect(luzValidacion({ aguja: "correcto", quemado: false })).toBe("verde");
    expect(luzValidacion({ aguja: "poco", quemado: false })).toBe("ambar");
    expect(luzValidacion({ aguja: "demasiado", quemado: false })).toBe("rojo");
    expect(luzValidacion({ aguja: "demasiado", quemado: true })).toBe("rojo");
  });
});

describe("lectura con cifra y estado", () => {
  const tv = (voltios: number, t: Medida["tension"], dial?: Medida["dial"]): Medida => ({ ...tension(voltios / 9, t), voltios, ...(dial && { dial }) });
  const o = { circuito: "led", volts: 9 };
  it("cifra con unidad y estado «más / menos / igual que antes» frente a la lectura previa", () => {
    expect(leerMedida(tv(6.3, "parte", "correcto"), o)).toMatchObject({ cifra: "6,3 V", voltios: 6.3 });
    expect(leerMedida(tv(6.3, "parte"), { ...o, previa: 2 }).estado).toMatch(/^Más que antes \(antes 2 V\)/);
    expect(leerMedida(tv(1.5, "parte"), { ...o, previa: 2 }).estado).toMatch(/^Menos que antes/);
    expect(leerMedida(tv(2.01, "parte"), { ...o, previa: 2 }).estado).toMatch(/^Igual que antes/);
  });
  it("sin voltios exactos usa la fracción de la batería", () => {
    expect(leerMedida(tension(0.5, "parte"), { circuito: "led", volts: 4.5 }).cifra).toBe("2,3 V");
  });
  it("continuidad: cerrado (con Ω si es una resistencia) o abierto", () => {
    const c = (pasa: boolean, ohmios?: number): Medida => ({ t: "medida", seq: 1, t0: 0, zona: 1, modo: "continuidad", punto: "pieza", pasa, ohmios });
    expect(leerMedida(c(true, 470), o)).toMatchObject({ cifra: "Deja pasar 470 Ω" });
    expect(leerMedida(c(false), o)).toMatchObject({ cifra: "No pasa" });
  });
  it("sin pieza propia puesta, medir no dice si es correcta: lo mismo con cualquier zona del dial", () => {
    for (const circuito of ["led", "cabina", "invertido", "abierto", "combinar", "divisor", "protegido", "cadena", "luces", "interruptor", "fusible"]) {
      const sin = leerMedida(tv(5, "parte"), { ...o, circuito });
      for (const dial of ["correcto", "poco", "demasiado"] as const) expect(leerMedida(tv(5, "parte", dial), { ...o, circuito }), `${circuito} ${dial}`).toEqual(sin);
      expect(sin.estado, circuito).not.toMatch(/correcto|brilla|se quema|poca luz/i);
    }
  });
});

describe("ayuda de uso del multímetro", () => {
  const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
  it("se ofrece solo las primeras VECES_AYUDA veces por perfil (sin distinguir mayúsculas) y no con otro alias", () => {
    const a = mem();
    const veces = Array.from({ length: VECES_AYUDA + 2 }, () => ayudaPrimerasVeces("Ana", a));
    expect(veces).toEqual([true, true, true, false, false]);
    expect(ayudaPrimerasVeces(" ana ", a)).toBe(false);
    expect(ayudaPrimerasVeces("Beto", a)).toBe(true);
  });
  it("sin almacenamiento o si falla, no se repite", () => {
    expect(ayudaPrimerasVeces("Ana", null)).toBe(false);
    expect(ayudaPrimerasVeces("Ana", { getItem: () => { throw new Error("bloqueado"); }, setItem: () => {} })).toBe(false);
  });
  it("explica los modos y que medir no es fallo, y no revela el contenido del pod", () => {
    const t = AYUDA_USO.chispa;
    expect(t).toMatch(/TENSIÓN/); expect(t).toMatch(/CONTINUIDAD/); expect(t).toMatch(/no es fallo/);
    expect(t).not.toMatch(/\d+ ?Ω|fusible|resistencia de/i);
  });
});

describe("aguja con color sobre la pieza puesta", () => {
  const m = (dial: "correcto" | "poco" | "demasiado"): Medida => ({ t: "medida", seq: 1, t0: 0, zona: 1, modo: "tension", punto: "pieza", tension: "parte", voltios: 2.5, fraccion: 0.5, dial });
  const j = { circuito: "led", volts: 4.5, juzga: true };
  it("la misma tensión se ve distinta según la pieza y el texto dice qué hacer", () => {
    expect(leerMedida(m("correcto"), j)).toMatchObject({ cifra: "2,5 V", luz: "verde", estado: "Aguja en VERDE: está bien. Pulsa CHECK." });
    expect(leerMedida(m("poco"), j)).toMatchObject({ luz: "ambar", estado: "Aguja en AMARILLO: llega poca energía. Prueba otra resistencia." });
    expect(leerMedida(m("demasiado"), { ...j, circuito: "luces" })).toMatchObject({ luz: "rojo", estado: "Aguja en ROJO: llega demasiada energía. Revisa los cables." });
  });
});
