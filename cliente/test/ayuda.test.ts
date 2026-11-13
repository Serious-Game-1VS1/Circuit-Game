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
    expect(pistaHerramienta("fusible")).toMatchObject({ obj: "circuito", texto: "Compara el consumo con el fusible." });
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
