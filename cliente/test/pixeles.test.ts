import { describe, expect, it } from "vitest";
import { PALETA_CODIGO, PIEZAS_CODIGO, bateria37, fusibleN2, interruptor, ledQuemado, motor, type Dibujo } from "../src/pixeles";
import { sprite } from "../src/sprites";

const colores = (d: Dibujo) => new Set(d.px.filter((c) => c >= 0));
const llenos = (d: Dibujo) => d.px.filter((c) => c >= 0).length;
const igual = (a: Dibujo, b: Dibujo) => a.px.every((c, i) => c === b.px[i]);

describe("piezas dibujadas por código", () => {
  it("tamaño del kit (14×14; batería 22×32), contorno #140f1f y solo colores de la paleta cerrada", () => {
    for (const [nombre, dibujar] of Object.entries(PIEZAS_CODIGO)) {
      const d = dibujar();
      expect([d.w, d.h], nombre).toEqual(nombre.startsWith("bateria") ? [22, 32] : ["resistencia_quemada", "cable_roto"].includes(nombre) ? [18, 14] : [14, 14]); // como las resistencias del kit
      expect(d.px).toHaveLength(d.w * d.h);
      expect(colores(d).has(0x140f1f), nombre).toBe(true);
      for (const c of colores(d)) expect(PALETA_CODIGO, `${nombre} #${c.toString(16)}`).toContain(c);
      expect(sprite(nombre), nombre).toMatchObject({ ancho: d.w, alto: d.h, origen: { x: 0.5, y: 0.5 } }); // las pide sprites.ts como cualquier otra
    }
  });

  it("motor: cinco estados distintos, la «M» visible y el quemado con humo y sin colores claros de carcasa", () => {
    const est = (["apagado", "tenue", "encendido", "brillante", "quemado"] as const).map(motor);
    est.forEach((a, i) => est.forEach((b, j) => { if (i < j) expect(igual(a, b), `${i} vs ${j}`).toBe(false); }));
    expect(colores(est[0]!).has(0x140f1f)).toBe(true);
    expect(colores(est[2]!).has(0xf6c63a)).toBe(true); // M amarilla encendida
    expect(llenos(est[3]!)).toBeGreaterThan(llenos(est[2]!)); // brillante: más rayitas de giro
    expect(colores(est[4]!).has(0xdbe2f0)).toBe(false); // sin los claros de la carcasa metálica
    expect(est[4]!.px.slice(0, 14).some((c) => c >= 0)).toBe(true); // humo en la fila superior
  });

  it("interruptor: abierto y cerrado se distinguen (la palanca cambia de lugar)", () => {
    const [c, a] = [interruptor(false), interruptor(true)];
    expect(igual(c, a)).toBe(false);
    const filaRoja = (d: Dibujo) => d.px.map((p, i) => (p === 0xe8363c ? Math.floor(i / d.w) : -1)).filter((f) => f >= 0);
    expect(Math.min(...filaRoja(a))).toBeLessThan(Math.min(...filaRoja(c))); // levantada
  });

  it("LED quemado: fondo rojo oscuro, sin gris de LED apagado y con un píxel de humo", () => {
    const d = ledQuemado();
    expect(colores(d).has(0x5a0f1e)).toBe(true);
    expect(d.px.filter((c) => c === 0xa09eaa)).toHaveLength(1); // un píxel de humo
    expect(d.px.filter((c) => c === 0x6e6c78 || c === 0x45434f)).toHaveLength(0); // ni cuerpo gris
  });

  it("fusibles del nivel 2: más amperios = hilo más grueso; fundido = hilo cortado y vidrio ahumado", () => {
    const cobre = (d: Dibujo) => d.px.filter((c) => [0xffbd73, 0xea7a2c, 0xa9441a].includes(c)).length;
    const [f, m, g] = [fusibleN2(1), fusibleN2(3), fusibleN2(5)];
    expect(cobre(f)).toBeLessThan(cobre(m)); expect(cobre(m)).toBeLessThan(cobre(g));
    for (const n of [1, 3, 5] as const) {
      expect(cobre(fusibleN2(n, true))).toBeLessThan(cobre(fusibleN2(n)));
      expect(colores(fusibleN2(n, true)).has(0x7cc8ff)).toBe(false); // ya no es vidrio claro
    }
  });

  it("batería de 3,7 V: rótulo blanco «3.7V» sobre el fondo oscuro, en las filas del rótulo de las otras", () => {
    const d = bateria37(), blanco = d.px.map((c, i) => (c === 0xffffff ? i : -1)).filter((i) => i >= 0);
    expect(blanco.length).toBeGreaterThan(20);
    for (const i of blanco) { const f = Math.floor(i / d.w); expect(f).toBeGreaterThanOrEqual(15); expect(f).toBeLessThanOrEqual(19); }
  });
});
