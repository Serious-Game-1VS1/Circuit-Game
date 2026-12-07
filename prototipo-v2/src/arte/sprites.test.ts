import { describe, expect, it } from "vitest";
import { COLORES, PALETA } from "./paleta";
import { COLUMNAS_BANDA, FILAS_BANDA, ICONOS_ZONA, resistencia, SPRITES, type Bandas4 } from "./sprites";

describe("paleta", () => {
  it("tiene como máximo 28 colores, con claves de un carácter únicas", () => {
    expect(COLORES.length).toBeLessThanOrEqual(28);
    expect(new Set(COLORES.map((c) => c.clave)).size).toBe(COLORES.length);
    expect(COLORES.every((c) => c.clave.length === 1 && /^#[0-9a-f]{6}$/.test(c.hex))).toBe(true);
  });
});

describe("sprites", () => {
  it("cada sprite es rectangular y solo usa claves de la paleta o '.'", () => {
    for (const [nombre, s] of Object.entries(SPRITES)) {
      const ancho = s[0]!.length;
      s.forEach((fila, y) => {
        expect(fila.length, `${nombre} fila ${y}`).toBe(ancho);
        for (const ch of fila) expect(ch === "." || ch in PALETA, `${nombre}: '${ch}'`).toBe(true);
      });
    }
  });

  it("los iconos de zona del pod miden 11x6", () => {
    for (const z of Object.values(ICONOS_ZONA))
      for (const filas of Object.values(z)) {
        expect(filas.length).toBe(6);
        expect(filas.every((f) => f.length === 11)).toBe(true);
      }
  });

  it("cambiar las bandas de la resistencia solo cambia píxeles de banda", () => {
    const a = resistencia(["marron", "negro", "rojo", "dorado"] as Bandas4);
    const b = resistencia(["verde", "azul", "naranja", "plateado"] as Bandas4);
    let cambios = 0;
    a.forEach((fila, y) =>
      [...fila].forEach((c, x) => {
        if (c === b[y]![x]) return;
        cambios++;
        const enBanda = y >= FILAS_BANDA[0] && y <= FILAS_BANDA[1] && COLUMNAS_BANDA.some(([x0, x1]) => x >= x0 && x <= x1);
        expect(enBanda, `píxel ${x},${y} fuera de banda`).toBe(true);
      }),
    );
    expect(cambios).toBeGreaterThan(0);
  });
});

const hexRgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
const dist = (a: string, b: string) => Math.hypot(...hexRgb(a).map((v, i) => v - hexRgb(b)[i]!) as [number, number, number]);

describe("pulido del arte", () => {
  it("las 12 bandas se distinguen entre sí; negro y gris no se confunden con el contorno ni con el plateado", () => {
    const hex = (n: string) => COLORES.find((c) => c.nombre === n)!.hex;
    const nombres = ["negro", "marrón", "rojo", "naranja", "amarillo", "verde", "azul", "violeta", "gris", "blanco", "dorado", "plateado"];
    for (const a of nombres) for (const b of nombres) if (a < b) expect(dist(hex(a), hex(b)), `${a}/${b}`).toBeGreaterThan(40);
    expect(dist(hex("negro"), hex("contorno"))).toBeGreaterThan(80);
    expect(dist(hex("gris"), hex("plateado"))).toBeGreaterThan(120);
  });

  it("el LED encendido no lleva óvalo blanco: solo brillo puntual, halo y pocos rayos", () => {
    for (const c of ["rojo", "verde", "amarillo", "azul"] as const) {
      const blancos = SPRITES[`led-${c}-encendido`]!.join("").split("w").length - 1;
      expect(blancos, c).toBeLessThanOrEqual(6);
      expect(SPRITES[`led-${c}-encendido`]!.join("")).not.toEqual(SPRITES[`led-${c}-apagado`]!.join(""));
    }
    expect(SPRITES["led-rojo-tenue"]!.join("")).not.toEqual(SPRITES["led-rojo-apagado"]!.join(""));
  });

  it("la resistencia admite bandas sin pintar y quemada, y sigue siendo 48x16", () => {
    const sin = resistencia(["marron", null, null, "plateado"]);
    const quemada = resistencia(["marron", "negro", "rojo", "dorado"], true);
    for (const s of [sin, quemada]) { expect(s.length).toBe(16); expect(s.every((f) => f.length === 48)).toBe(true); }
    expect(sin.join("")).not.toEqual(resistencia(["marron", "negro", "rojo", "plateado"]).join(""));
    expect(quemada.join("")).not.toEqual(resistencia(["marron", "negro", "rojo", "dorado"]).join(""));
  });

  it("la pila de 9 V sin rótulo difiere de la rotulada", () => {
    expect(SPRITES["pila-9V-sin-rotulo"]!.join("")).not.toEqual(SPRITES["pila-9V"]!.join(""));
  });
});
