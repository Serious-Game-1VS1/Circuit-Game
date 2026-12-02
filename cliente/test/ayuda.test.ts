import { pasosAveria, pistasDe, siguientePaso } from "../src/ayuda";
import { comoSeHace } from "../src/tutorial";
import { describe, expect, it } from "vitest";
import type { Circuito } from "../../spike/src/protocol";
import { anotar, ayudaTras, pistaGeneral, pistaHerramienta, SIN_RACHA, tipoFallo, type Fallo, type Racha } from "../src/ayuda";
import { vistaDeVeredicto } from "../src/vista";

const SOLO = { enLinea: false, tutorial: false };
const CIRCUITOS: Circuito[] = ["led", "cabina", "luces", "interruptor", "fusible", "invertido", "abierto", "combinar", "divisor", "protegido", "cadena", "fusible3", "placa3"];
const FALLOS: Fallo[] = ["poco", "demasiado", "quema", "corto", "polaridad", "noPasa", "mal"];
const fallar = (r: Racha, clave: string, veces: number) => { for (let i = 0; i < veces; i++) r = anotar(r, clave, true); return r; };

describe("ayuda por niveles", () => {
  it("cuenta fallos seguidos en la misma zona y el acierto la reinicia", () => {
    expect(fallar(SIN_RACHA, "1-0", 3).n).toBe(3);
    expect(anotar(fallar(SIN_RACHA, "1-0", 3), "1-0", false)).toEqual(SIN_RACHA);
  });
  it("fallar en otra zona o en otro pod empieza de 1", () => {
    expect(anotar(fallar(SIN_RACHA, "1-0", 3), "1-1", true)).toEqual({ clave: "1-1", n: 1 });
    expect(anotar(fallar(SIN_RACHA, "1-0", 3), "2-0", true)).toEqual({ clave: "2-0", n: 1 });
  });
  it("pista general en el 2.º, herramienta en el 4.º y nada más (una vez por nivel)", () => {
    const tras = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => ayudaTras(n, "led", "poco", SOLO)?.nivel ?? null);
    expect(tras).toEqual([null, 2, null, 4, null, null, null, null]);
  });
  it("no aparece en el duelo en línea ni en los tutoriales", () => {
    for (const n of [2, 4]) {
      expect(ayudaTras(n, "led", "poco", { enLinea: true, tutorial: false })).toBeNull();
      expect(ayudaTras(n, "led", "poco", { enLinea: false, tutorial: true })).toBeNull();
    }
  });
  it("el tipo de error sale del veredicto", () => {
    expect(tipoFallo("led", vistaDeVeredicto("correcto", "led"))).toBeNull();
    expect(tipoFallo("led", vistaDeVeredicto("poco", "led"))).toBe("poco");
    expect(tipoFallo("led", vistaDeVeredicto("se quema", "led"))).toBe("quema");
    expect(tipoFallo("luces", vistaDeVeredicto("corto", "luces"))).toBe("corto");
    expect(tipoFallo("invertido", vistaDeVeredicto("poco", "invertido"))).toBe("polaridad");
    expect(tipoFallo("cadena", vistaDeVeredicto("poco", "cadena"))).toBe("noPasa");
    expect(tipoFallo("placa3", vistaDeVeredicto("mal", "placa3"))).toBe("mal");
  });
  it("la herramienta: continuidad en cadena/corte, tensión en LED, el rótulo en fusibles", () => {
    expect(pistaHerramienta("cadena")).toMatchObject({ obj: "tension", cont: true });
    expect(pistaHerramienta("led")).toMatchObject({ obj: "tension", cont: false });
    expect(pistaHerramienta("fusible")).toMatchObject({ obj: "circuito", texto: "Siguiente paso: compara el consumo con el fusible." });
  });
  it("ningún texto regala la pieza ni el valor y la pista general cabe en 8 palabras", () => {
    const prohibido = /\d|Ω|serie|paralelo|puente|empalm|gir|dejar|una sola|frena (poco|algo|medio|mucho)|fino|grueso|lento|rápido/i;
    for (const c of CIRCUITOS) {
      const textos = [...FALLOS.map((f) => pistaGeneral(c, f)), pistaHerramienta(c).texto];
      for (const t of textos) expect(t, `${c}: ${t}`).not.toMatch(prohibido);
      for (const f of FALLOS) expect(pistaGeneral(c, f).split(/\s+/).length).toBeLessThanOrEqual(8);
    }
  });
});

describe("pistas a pedido (botón PISTA)", () => {
  const familias = ["led", "cabina", "protegido", "divisor", "combinar", "fusible", "perilla", "luces", "interruptor", "abierto", "invertido", "cadena", "diagnostico", "fusible3", "placa3"] as const;
  const fallos = [null, "poco", "demasiado", "quema", "corto", "polaridad", "noPasa", "mal"] as const;
  it("siempre hay al menos una y ninguna dice la pieza ni un valor en Ω o A", () => {
    for (const c of familias) for (const f of fallos) for (const nivel of [1, 2, 3]) {
      const lista = pistasDe(c, comoSeHace(c, nivel), f);
      expect(lista.length, c).toBeGreaterThan(0);
      for (const frase of lista) expect(frase, c).not.toMatch(/\d+ ?(Ω|k|A\b)/);
    }
  });
  it("con la pieza ya puesta no pide ponerla ni arrastrarla", () => {
    for (const c of familias) for (const nivel of [1, 2, 3]) {
      const lista = pistasDe(c, comoSeHace(c, nivel), null, true);
      expect(lista.length, c).toBeGreaterThan(0);
      for (const frase of lista) expect(frase, c).not.toMatch(/^pon |arrastra/i);
    }
  });
  it("con un fallo, la primera habla de ese error y orienta en las resistencias", () => {
    expect(pistasDe("led", comoSeHace("led", 1), "poco")[0]).toBe("Pista: poca corriente. Prueba con menos Ω.");
    expect(pistasDe("led", comoSeHace("led", 1), "quema")[0]).toBe("Pista: mucha corriente. Prueba con más Ω.");
    expect(pistasDe("led", comoSeHace("led", 1), null)[0]).toMatch(/^Para elegir/); // método para decidir, nunca el valor
    expect(pistasDe("perilla", comoSeHace("perilla", 1), null)).toEqual(comoSeHace("perilla", 1));
  });
});

describe("pista de averías según las medidas que quedan", () => {
  const base = { continuidad: true, medidas: 1, hallada: false, puesta: false };
  it("dice cuántas quedan y, sin ninguna, manda a marcar", () => {
    expect(pasosAveria("diagnostico", { ...base, quedan: 2 })).toMatch(/^Te quedan 2 medidas/);
    expect(pasosAveria("diagnostico", { ...base, quedan: 0 })).toMatch(/^Ya no quedan medidas.*MARCAR/);
    expect(pasosAveria("cadena", base)).not.toMatch(/medidas/);
  });
});

describe("siguiente paso según la jugada", () => {
  const base = { fallo: null, volts: 9, nivel: 1 };
  it("sin pieza, arrastrar; puesta y sin validar, CHECK", () => {
    expect(siguientePaso("led", base)).toMatchObject({ obj: "gaveta" });
    expect(siguientePaso("led", { ...base, puesta: "220" })).toMatchObject({ obj: "check" });
  });
  it("tras fallar habla de la pieza probada y da la dirección, sin el valor correcto", () => {
    const t = siguientePaso("led", { ...base, puesta: "220", probada: "220", fallo: "demasiado" }).texto;
    expect(t).toMatch(/Probaste 220 Ω y brilla de más.*MÁS de 220 Ω/);
    expect(siguientePaso("led", { ...base, ocultar: true, puesta: "220", probada: "220", fallo: "demasiado" }).texto).toMatch(/^La de rojo-rojo-marrón brilla de más/);
    expect(t).not.toMatch(/470/);
    expect(siguientePaso("led", { ...base, nivel: 3, puesta: "220", probada: "220", fallo: "poco" }).texto).not.toMatch(/\d/);
    expect(siguientePaso("divisor", { ...base, r1: 470, puesta: "220", probada: "220", fallo: "poco" }).texto).toMatch(/salen 2,9 V.*más grande/);
  });
  it("averías: dice qué piezas faltan por medir", () => {
    expect(pasosAveria("cadena", { continuidad: true, medidas: 2, hallada: false, puesta: false, faltan: [2, 4], total: 4 })).toMatch(/^Te faltan por medir las piezas 2 y 4,/);
  });
});

describe("averías: no mandar a CHECK ni a MARCAR cuando no toca", () => {
  const base = { continuidad: true, medidas: 3, hallada: true, puesta: false };
  it("repuesto fallido pide otro; con una sana marcada, avisa antes de MARCAR", () => {
    expect(pasosAveria("cadena", { ...base, fallida: true })).toMatch(/no sirvió/);
    expect(pasosAveria("diagnostico", { ...base, marcada: "otra" })).toMatch(/^La pieza que tienes marcada midió bien/);
    expect(pasosAveria("diagnostico", { ...base, marcada: "rara" })).toMatch(/Siguiente paso: pulsa MARCAR/);
    expect(pasosAveria("diagnostico", { ...base, marcada: "sinMedir" })).toMatch(/^La pieza que tienes marcada no la mediste/);
  });
});
