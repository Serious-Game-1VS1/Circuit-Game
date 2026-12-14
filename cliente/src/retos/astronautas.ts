/**
 * Astronautas chibi de la compuerta Novato (estilo B de propuestas/BOCETO-ASTRONAUTAS.html, portado del boceto v3): cuadrícula 15×15,
 * contorno #140f1f, cabeza del color de la letra, visor oscuro con cara luminosa y antena. Cada fotograma se pinta en un canvas y se usa
 * como data URI en un <image> de la escena SVG (3 unidades por píxel). Con movimiento reducido cada estado queda en un fotograma fijo (`rm`).
 */
import { ANTENA, CARAS, COLORES_ACC, EFECTOS, ESTADOS_ACC, type Antena } from "./posesAccidente";
const N = 15;
type Px = [number, number, number];
type Pose = { o?: number; lg?: keyof typeof LEG; aL?: keyof typeof ARMS; aR?: keyof typeof ARMS; f?: keyof typeof FB; fx?: string | readonly string[]; lift?: number; shx?: number };
export type EstadoAstro = "idle" | "walk" | "press" | "scared" | "out" | "float" | "fall" | "celebrate" | keyof typeof ESTADOS_ACC;

const rgb = (h: string): Px => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const mezcla = (h: string, t: number, a: number) => "#" + rgb(h).map((c) => Math.round(c + (t - c) * a).toString(16).padStart(2, "0")).join("");
const PALS = new Map<string, Record<string, Px>>();
function paleta(c: string) {
  if (!PALS.has(c)) {
    const raw: Record<string, string> = { o: "#140f1f", k: "#140f1f", W: "#ffffff", w: "#e8e8f0", s: "#c8ccdc", d: "#8a93b8", D: "#626a88", L: mezcla(c, 255, 0.45), l: c, m: mezcla(c, 0, 0.4),
      n: "#10264a", N: "#2d5a9c", y: "#ffcf5c", Y: "#fff6c0", a: "#6cc8ff", e: "#ff7a66", g: "#6fd39a", q: "#ff9fb0", ...COLORES_ACC };
    PALS.set(c, Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, rgb(v)])));
  }
  return PALS.get(c)!;
}
const R = (g: string[][], x: number, y: number, w: number, h: number, c: string) => { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (i >= 0 && i < N && j >= 0 && j < N) g[j]![i] = c; };
const P = (g: string[][], x: number, y: number, c: string) => R(g, x, y, 1, 1, c);
function contorno(g: string[][]) {
  const h = g.map((r) => r.slice());
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++)
    if (g[y]![x] === "." && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const v = g[y + dy!]?.[x + dx!]; return v && v !== "."; })) h[y]![x] = "o";
  return h;
}
// caras 9×5 sobre el visor oscuro (W = luz de la cara)
const FB = {
  idle: [".........", ".WW...WW.", ".WW...WW.", "..W...W..", "...WWW..."],
  blink: [".........", ".........", ".WW...WW.", "..W...W..", "...WWW..."],
  press: [".........", ".WW...WW.", ".........", "..WWWWW..", "...WWW..."],
  scared: [".WWW.WWW.", ".WkW.WkW.", ".WWW.WWW.", ".........", "..W.W.W.."],
  out: [".W.....W.", "..W...W..", ".W.....W.", "..WWWWW..", "...WWW..."],
  float: [".........", ".WW...WW.", ".WW...WW.", "...WWW...", "..W...W.."],
  celebrate: [".........", "..W...W..", ".W.W.W.W.", "q.WWWWW.q", "...WWW..."],
  falling: [".WWW.WWW.", ".WkW.WkW.", ".WWW.WWW.", "...WWW...", "...WWW..."],
  ...CARAS, // accidentes de la bahía (posesAccidente.ts)
};
const LEG = {
  stand: [[4, 13], [5, 13], [6, 13], [8, 13], [9, 13], [10, 13]],
  liftL: [[4, 12], [5, 12], [6, 12], [8, 13], [9, 13], [10, 13]],
  liftR: [[8, 12], [9, 12], [10, 12], [4, 13], [5, 13], [6, 13]],
  spread: [[3, 13], [4, 13], [5, 13], [9, 13], [10, 13], [11, 13]],
  dangle: [[5, 13], [6, 13], [9, 13], [10, 13]],
  tuck: [[5, 13], [6, 13], [7, 13], [8, 13], [9, 13]],
  air: [[4, 12], [5, 12], [6, 12], [8, 12], [9, 12], [10, 12]],
};
const brazos = (o: Record<string, string>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v.split(";").map((t) => { const [x, y, c] = t.split(","); return [+x!, +y!, c!] as const; })]));
const ARMS = brazos({ down: "0,0,S;0,1,G", short: "0,0,G", upA: "0,0,S;-1,0,S;-2,-1,G;-3,-1,G;-2,-2,G;-3,-2,G", upB: "0,0,S;-1,0,S;-2,-1,S;-3,-2,G;-3,-3,G;-3,-4,G",
  point: "0,0,S;-1,0,S;-2,0,S;-3,0,G;-3,-1,G", press2: "0,0,S;-1,0,S;-2,0,S;-3,1,G;-3,0,G", flail1: "0,0,S;-1,-1,S;-2,-1,S;-3,-2,G;-3,-1,G", flail2: "0,0,S;-1,0,S;-2,1,S;-3,1,G;-3,2,G" }) as Record<"down" | "short" | "upA" | "upB" | "point" | "press2" | "flail1" | "flail2", (readonly [number, number, string])[]>;
const CM: Record<string, string> = { S: "s", G: "l" }, SX = 4, SY = 10;
function dibuja(g: string[][], p: Required<Pick<Pose, "o" | "lg" | "aL" | "aR" | "f">>) {
  const h = p.o;
  R(g, 3, 10, 9, 3, "d"); R(g, 5, 10, 5, 3, "w"); R(g, 9, 10, 1, 3, "s"); P(g, 5, 10, "W"); P(g, 5, 11, "W"); R(g, 5, 12, 5, 1, "l"); P(g, 7, 12, "L");
  R(g, 6, 11, 3, 1, "k"); P(g, 7, 11, "L");
  for (const [x, y] of LEG[p.lg]) P(g, x!, y!, "m");
  P(g, 6, 1 + h, "y"); P(g, 7, 1 + h, "Y"); P(g, 8, 1 + h, "y"); // antena
  R(g, 4, 2 + h, 7, 1, "l"); R(g, 3, 3 + h, 9, 1, "l"); R(g, 2, 4 + h, 11, 5, "l"); R(g, 3, 9 + h, 9, 1, "m");
  P(g, 5, 2 + h, "L"); P(g, 6, 2 + h, "L"); P(g, 4, 3 + h, "L"); P(g, 2, 4 + h, "L"); P(g, 2, 5 + h, "L"); P(g, 3, 3 + h, "L");
  R(g, 12, 4 + h, 1, 5, "m"); P(g, 10, 9 + h, "m"); P(g, 11, 9 + h, "m"); P(g, 10, 2 + h, "m"); P(g, 11, 3 + h, "m");
  R(g, 4, 4 + h, 7, 1, "n"); R(g, 3, 5 + h, 9, 3, "n"); R(g, 4, 8 + h, 7, 1, "n"); P(g, 4, 4 + h, "N"); P(g, 3, 5 + h, "N"); // visor
  FB[p.f].forEach((r, j) => [...r].forEach((ch, i) => { if (ch !== ".") P(g, 3 + i, 4 + h + j, ch); }));
  for (const [dx, dy, c] of ARMS[p.aL]) P(g, SX + dx, SY + dy, CM[c]!);
  for (const [dx, dy, c] of ARMS[p.aR]) P(g, 14 - SX - dx, SY + dy, CM[c]!);
}
function efectos(g: string[][], p: Pose, ant?: Antena) {
  const put = (l: readonly (readonly [number, number, string])[]) => l.forEach(([x, y, c]) => P(g, x, y, c)), gy = SY + (p.aR === "press2" ? 1 : 0);
  const fx: Record<string, [number, number, string][]> = {
    sweat0: [[14, 2, "a"], [14, 3, "a"]], sweat1: [[14, 3, "a"], [14, 4, "a"], [14, 5, "a"]],
    spark0: [[14, gy - 1, "y"], [14, gy + 1, "y"]], spark1: [[14, gy, "Y"], [13, gy - 1, "y"]],
    stars0: [[1, 1, "Y"], [0, 2, "Y"], [1, 2, "W"], [2, 2, "Y"], [1, 3, "Y"], [13, 5, "Y"]], stars1: [[13, 1, "Y"], [12, 2, "Y"], [13, 2, "W"], [14, 2, "Y"], [13, 3, "Y"], [1, 5, "Y"]],
    stars2: [[1, 2, "Y"], [13, 2, "Y"], [0, 5, "y"], [14, 4, "y"]],
  };
  const ex = EFECTOS(p.o ?? 0);
  for (const n of [p.fx ?? []].flat()) put(fx[n] ?? ex[n] ?? []);
  if (ant) put(ANTENA[ant](1 + (p.o ?? 0)));
}
/** Estados: fps, rm = fotograma con movimiento reducido, once = se reproduce una vez (el reemplazo cae y se queda de pie). */
export const ESTADOS: Record<EstadoAstro, { fps: number; rm: number; once?: boolean; fr: readonly Pose[] }> = {
  idle: { fps: 3, rm: 0, fr: [{ o: 0 }, { o: 1 }, { o: 1 }, { o: 0, f: "blink" }] },
  walk: { fps: 6, rm: 1, fr: [{ o: 0, lg: "liftL", aL: "short", aR: "down" }, { o: 1, lg: "stand" }, { o: 0, lg: "liftR", aL: "down", aR: "short" }, { o: 1, lg: "stand" }] },
  press: { fps: 4, rm: 0, fr: [{ aR: "point", f: "press" }, { aR: "press2", f: "press", fx: "spark0" }, { aR: "press2", f: "press", fx: "spark1" }, { aR: "point", f: "press" }] },
  scared: { fps: 7, rm: 0, fr: [{ aL: "upA", aR: "upA", f: "scared", fx: "sweat0", shx: 0 }, { o: 1, aL: "upB", aR: "upB", f: "scared", fx: "sweat1", shx: 1 }] },
  out: { fps: 8, rm: 0, fr: [{ lg: "tuck", aL: "flail1", aR: "flail2", f: "out" }, { lg: "tuck", aL: "flail2", aR: "flail1", f: "out" }] },
  float: { fps: 3, rm: 0, fr: [{ lg: "dangle", aR: "upA", f: "float", lift: 0 }, { lg: "tuck", aR: "upB", f: "float", lift: 1 }, { lg: "dangle", aR: "upA", f: "float", lift: 2 }, { lg: "tuck", aR: "upB", f: "float", lift: 1 }] },
  fall: { fps: 5, rm: 4, once: true, fr: [{ lg: "spread", aL: "upA", aR: "upB", f: "falling" }, { lg: "spread", aL: "upB", aR: "upA", f: "falling" }, { lg: "spread", aL: "upA", aR: "upB", f: "falling" }, { o: 1, lg: "stand" }, { o: 0, lg: "stand" }] },
  celebrate: { fps: 4, rm: 1, fr: [{ o: 1, f: "celebrate" }, { lg: "air", aL: "upA", aR: "upA", f: "celebrate", fx: "stars0", lift: 2 }, { lg: "air", aL: "upB", aR: "upB", f: "celebrate", fx: "stars1", lift: 3 }, { lg: "air", aL: "upA", aR: "upA", f: "celebrate", fx: "stars2", lift: 2 }, { o: 1, f: "celebrate" }] },
  ...ESTADOS_ACC,
};
const cache = new Map<string, string>();
/** Data URI del fotograma `i` del estado, con la cabeza del color `c` (un canvas por fotograma, en caché). */
export function fotograma(c: string, estado: EstadoAstro, i: number, ant?: Antena): string {
  const clave = c + estado + i + (ant ?? "");
  if (!cache.has(clave)) {
    const pose = ESTADOS[estado].fr[i]!, g = Array.from({ length: N }, () => Array<string>(N).fill("."));
    dibuja(g, { o: 0, lg: "stand", aL: "down", aR: "down", f: "idle", ...pose });
    const og = contorno(g); efectos(og, pose, ant);
    const cv = document.createElement("canvas"); cv.width = cv.height = N;
    const ctx = cv.getContext("2d"); if (!ctx) return "";
    const img = ctx.createImageData(N, N), pal = paleta(c);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const v = pal[og[y]![x]!]; if (!v) continue; img.data.set([...v, 255], (y * N + x) * 4); }
    ctx.putImageData(img, 0, 0); cache.set(clave, cv.toDataURL());
  }
  return cache.get(clave)!;
}
