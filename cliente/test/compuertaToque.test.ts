/** Auditoría táctil de la compuerta (15-dic): qué gana bajo el dedo (borne, cable o pulsador) y los botones con castigo. */
import { describe, expect, it, vi } from "vitest";
import { bornesCompuertaMaestro, bornesCompuertaTecnico } from "../../spike/src/engine/ejercicios";
import { alSoltar, ARMA_MS, ARMADO, probarEnDos, CEN, EJE_PUL, PERP_PUL, POS, pulsadorEn, queToca, queTocaEn } from "../src/retos/compuerta";
import { LUGAR_M, rutaMae } from "../src/retos/compuertaMaestro";
import { LUGAR, rutaTec } from "../src/retos/compuertaTecnico";

const bez = (q: number[][], t: number): number[] => (q.length === 1 ? q[0]! : bez(q.slice(1).map((p, i) => [q[i]![0]! + (p[0]! - q[i]![0]!) * t, q[i]![1]! + (p[1]! - q[i]![1]!) * t]), t));
const mitad = (q: number[][]) => { const p = Array.from({ length: 201 }, (_, i) => bez(q, i / 200)), l = [0];
  for (let i = 1; i < p.length; i++) l.push(l[i - 1]! + Math.hypot(p[i]![0]! - p[i - 1]![0]!, p[i]![1]! - p[i - 1]![1]!));
  return p[l.findIndex((x) => x >= l.at(-1)! / 2)]!; };

describe("Novato: junto a un borne con cable gana el borne (F1)", () => {
  const cs: [string, string][] = [["P", "A1"], ["A2", "B1"], ["B2", "N"]];
  it("a 5, 8 y 11 unidades (hasta ~11 px a 360×640, ~1 px por unidad) en 24 direcciones nunca quita el cable", () => {
    for (const b of ["P", "A1", "A2", "B1", "B2", "N"]) for (const r of [5, 8, 11]) for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12, q = queToca(cs, "AB", POS[b]![0] + r * Math.cos(a), POS[b]![1] + r * Math.sin(a));
      expect(q && "borne" in q, `${b} r${r} dir${i}`).toBe(true);
    }
  });
  it("el centro de cada cable sigue quitándolo", () => {
    cs.forEach(([a, b], i) => { const [x, y] = mitad([POS[a]!, ...ruta(a, b), POS[b]!]); expect(queToca(cs, "AB", x!, y!)).toEqual({ cable: i }); });
  });
});
import { ruta as rutaN } from "../src/retos/compuerta";
const ruta = (a: string, b: string) => rutaN(a, b, "AB");

describe("pulsador bajo el dedo (F3)", () => {
  it("Novato: cada pulsador responde a ±26 hacia sus bornes y ±30 a lo ancho; más allá es del borne", () => {
    const ks = ["A", "B", "C"], [ax, ay] = CEN.A!, [cx, cy] = CEN.C!, p = (x: number, y: number) => pulsadorEn(CEN, ks, x, y, EJE_PUL, PERP_PUL);
    for (const dx of [-26, -13, 0, 13, 26]) expect(p(ax + dx, ay)).toBe("A");
    expect(p(ax, ay + PERP_PUL)).toBe("A");
    expect(p(ax + EJE_PUL + 2, ay)).toBeNull();
    expect(p(cx, cy + EJE_PUL)).toBe("C"); // vertical: sus bornes están arriba y abajo
    expect(p(cx, cy + EJE_PUL + 2)).toBeNull();
    expect(p(POS.A1![0], POS.A1![1])).toBeNull();
  });
  it("Novato (≥ 44 px a 360×640, ~1 px por unidad): ninguna zona táctil se solapa con otra", () => {
    const bs = Object.entries(POS), cajaA = (k: string) => { const [x, y, v] = CEN[k]!; return [x - (v ? PERP_PUL : EJE_PUL), y - (v ? EJE_PUL : PERP_PUL), x + (v ? PERP_PUL : EJE_PUL), y + (v ? EJE_PUL : PERP_PUL)]; };
    for (const [a, [ax, ay]] of bs) for (const [b, [bx, by]] of bs) if (a < b) expect(Math.hypot(ax - bx, ay - by), `${a}-${b}`).toBeGreaterThanOrEqual(52); // dos círculos de r 26
    for (const [b, [x, y]] of bs) {
      for (const k of Object.keys(CEN)) { const [x0, y0, x1, y1] = cajaA(k); expect(Math.hypot(x - Math.min(Math.max(x, x0!), x1!), y - Math.min(Math.max(y, y0!), y1!)), `${b} con ${k}`).toBeGreaterThanOrEqual(26); } // el círculo del borne no entra en la caja del pulsador
      expect(y, b).toBeGreaterThanOrEqual(146 + 22); expect(y, b).toBeLessThanOrEqual(336 - 22); expect(x, b).toBeLessThanOrEqual(336 - 22); expect(x, b).toBeGreaterThanOrEqual(22); // zona de 44 px dentro de la placa (viewBox 0 146 336 190)
    }
  });
  it("Técnico y Maestro: ningún borne cae dentro de la caja de un pulsador", () => {
    for (const U of [...LUGAR, ...LUGAR_M]) for (const [b, [x, y]] of Object.entries(U.pos)) expect(pulsadorEn(U.cen, Object.keys(U.cen), x, y, 26, 30), b).toBeNull();
  });
});

describe("Técnico y Maestro: todo cable tiene un tramo ancho donde tocarlo lo quita, también los cortos (F2)", () => {
  const MIN = 16;
  const prueba = (bornes: readonly string[], pos: Record<string, readonly number[]>, r: (a: string, b: string) => number[][], rB = 16) => {
    const malos: string[] = [];
    for (const a of bornes) for (const b of bornes) {
      if (a >= b) continue;
      // tramo del cable (unidades de la escena) donde un toque sobre él lo quita: antes, ~4 px en los cortos
      const pts = [[...pos[a]!], ...r(a, b), [...pos[b]!]], p = Array.from({ length: 201 }, (_, i) => bez(pts, i / 200));
      let largo = 0;
      for (let i = 1; i < p.length; i++) { const q = queTocaEn(bornes, pos, [pts], p[i]![0]!, p[i]![1]!, rB, 24); if (q && "cable" in q) largo += Math.hypot(p[i]![0]! - p[i - 1]![0]!, p[i]![1]! - p[i - 1]![1]!); }
      if (largo < MIN) malos.push(`${a}-${b} ${largo.toFixed(0)}`);
    }
    return malos;
  };
  it("Técnico", () => { for (const n of [0, 1, 2]) expect(prueba(bornesCompuertaTecnico(n), LUGAR[n]!.pos, (a, b) => rutaTec(n, a, b)), `nivel ${n}`).toEqual([]); }, 60_000);
  it("Maestro", () => { for (const n of [0, 1, 2]) expect(prueba(bornesCompuertaMaestro(n), LUGAR_M[n]!.pos, (a, b) => rutaMae(n, a, b)), `nivel ${n}`).toEqual([]); }, 60_000);
  // regla A (BORNE_PX): a 320×460 el borne llega a 22 px / 0,774 = 28,4 unidades; los cables cortos siguen teniendo dónde quitarlos
  it("con el borne de 44 px (rB 28,4)", () => { for (const n of [0, 1, 2]) {
    expect(prueba(bornesCompuertaTecnico(n), LUGAR[n]!.pos, (a, b) => rutaTec(n, a, b), 28.4), `Técnico ${n}`).toEqual([]);
    expect(prueba(bornesCompuertaMaestro(n), LUGAR_M[n]!.pos, (a, b) => rutaMae(n, a, b), 28.4), `Maestro ${n}`).toEqual([]); } }, 120_000);
  it("a 10 unidades (9 px) de un borne con cable gana el borne", () => {
    const pos = LUGAR[0]!.pos, pts = [[...pos.P!], ...rutaTec(0, "P", "A1"), [...pos.A1!]];
    for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12; expect(queTocaEn(["P", "A1"], pos, [pts], pos.A1![0] + 10 * Math.cos(a), pos.A1![1] + 10 * Math.sin(a), 16, 24)).toEqual({ borne: "A1" }); }
  });
});

describe("alSoltar: botones con castigo (F5)", () => {
  const boton = () => ({ onpointerdown: null, onpointerup: null, onclick: null, disabled: false, getBoundingClientRect: () => ({ left: 0, right: 100, top: 0, bottom: 48 }) }) as unknown as HTMLButtonElement;
  const ev = (o: object) => o as never;
  it("responde una vez al soltar dentro (también el segundo dedo), no al deslizar fuera, ni desactivado, ni con el click del ratón", () => {
    let n = 0; const b = boton(); alSoltar(b, () => n++);
    b.onpointerdown!(ev({ button: 0, pointerId: 7 })); b.onpointerup!(ev({ pointerId: 7, clientX: 50, clientY: 20 })); b.onclick!(ev({ detail: 1 }));
    expect(n).toBe(1);
    b.onpointerdown!(ev({ button: 0, pointerId: 8 })); b.onpointerup!(ev({ pointerId: 8, clientX: 50, clientY: 80 })); // deslizó fuera
    b.onpointerup!(ev({ pointerId: 9, clientX: 50, clientY: 20 })); // un dedo que bajó en otro sitio
    b.disabled = true; b.onpointerdown!(ev({ button: 0, pointerId: 3 })); b.onpointerup!(ev({ pointerId: 3, clientX: 50, clientY: 20 }));
    expect(n).toBe(1);
    b.disabled = false; b.onclick!(ev({ detail: 0 })); // teclado
    expect(n).toBe(2);
  });
});

describe("probarEnDos: PROBAR en dos toques (boceto BOCETO-BORNES-PLACA-Q2, 3 B)", () => {
  it("el 1.er toque solo arma; el 2.º en 2 s lanza; pasado el tiempo se desarma sin lanzar", () => {
    vi.useFakeTimers();
    let t = 0, n = 0; const cls = new Set<string>();
    const b = { onpointerdown: null, onpointerup: null, onclick: null, disabled: false, textContent: "PROBAR", classList: { toggle: (c: string, on: boolean) => (on ? cls.add(c) : cls.delete(c), on) },
      getBoundingClientRect: () => ({ left: 0, right: 100, top: 0, bottom: 48 }) } as unknown as HTMLButtonElement;
    const armado = probarEnDos(b, () => n++, () => t), toca = () => b.onclick!({ detail: 0 } as never);
    toca(); expect([n, armado(), b.textContent, cls.has("arma")]).toEqual([0, true, ARMADO, true]);
    t = 1500; toca(); expect([n, armado(), b.textContent, cls.has("arma")]).toEqual([1, false, "PROBAR", false]);
    toca(); t = 1500 + ARMA_MS; vi.advanceTimersByTime(ARMA_MS); expect([n, armado(), b.textContent, cls.has("arma")]).toEqual([1, false, "PROBAR", false]);
    toca(); expect(n).toBe(1); // tras desarmarse vuelve a pedir dos toques
    vi.useRealTimers();
  });
});
