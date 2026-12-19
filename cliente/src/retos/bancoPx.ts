/**
 * Pixel-art del banco de voltaje (boceto propuestas/BOCETO-DIVISOR-ENTORNO.html, variante A «En la mano»): rejilla de 168×150 que el lienzo
 * amplía ×2 sin suavizar. Aquí solo se dibuja; lo que se toca y lo que cuenta vive en voltaje.ts (sus medidas son el doble de estas).
 */
import { RAMPAS } from "../paleta";
export const W = 168, H = 150;
const UI = RAMPAS.ui, LED = RAMPAS.led, PLACA = RAMPAS.placa;
export type Pt = readonly [number, number];
type Par = readonly [string, string]; // color del cable y su brillo
export const ROJO: Par = ["#d23b2f", "#ff8a7a"], NEGRO: Par = ["#2b2f40", "#5a6080"], NARANJA: Par = ["#ff8c2e", "#ffc28a"];
/** Patas del potenciómetro: altura de la pata y colores de su cable. */
export const PATA = { B: [40, "#c07cff", "#e2b8ff"], W: [62, UI.luz, "#fff2b0"], A: [84, "#4ec96f", "#b6f2c4"] } as const;

const FONT: Record<string, string> = {
  A: "010101111101101", B: "110101110101110", C: "011100100100011", D: "110101101101110", E: "111100110100111", F: "111100110100100",
  G: "011100101101011", H: "101101111101101", I: "111010010010111", J: "001001001101010", K: "101101110101101", L: "100100100100111",
  M: "101111111101101", N: "110101101101101", O: "010101101101010", P: "110101110100100", Q: "010101101110011", R: "110101110101101",
  S: "011100010001110", T: "111010010010010", U: "101101101101111", V: "101101101101010", W: "101101111111101", X: "101101010101101",
  Y: "101101010010010", Z: "111001010100111",
  0: "111101101101111", 1: "010110010010111", 2: "111001111100111", 3: "111001111001111", 4: "101101111001001", 5: "111100111001111",
  6: "111100111101111", 7: "111001001001001", 8: "111101111101111", 9: "111101111001111",
  m: "000000110111101", ",": "000000000010100", ".": "000000000000010", ":": "000010000010000", "+": "000010111010000", "-": "000000111000000",
  "−": "000000111000000", "?": "111001011000010", ">": "100010001010100", "±": "010111010000111", "Ω": "010101101010101",
};
const RAD = Math.PI / 180, IMG: Record<string, HTMLImageElement> = {};

export function lienzo(ctx: CanvasRenderingContext2D) {
  const R = (x: number, y: number, w: number, h: number, c: string) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), w, h); };
  const disc = (cx: number, cy: number, r: number, c: string) => { for (let dy = -r; dy <= r; dy++) { const m = Math.floor(Math.sqrt(r * r + r * 0.8 - dy * dy)); R(cx - m, cy + dy, 2 * m + 1, 1, c); } };
  const paso = (ch: string, k: number, gap: number) => (ch === "," || ch === "." ? 2 * k : ch === "≈" ? 6 * k : (3 + gap) * k);
  /** Letra de 3×5 (las minúsculas salen en mayúscula, salvo la «m» de mA); devuelve dónde acaba. */
  const txt = (s: string, x: number, y: number, c: string, k = 1, gap = 1) => {
    let cx = x;
    for (const ch0 of s) {
      const n = ch0.normalize("NFD"), ch = n[0]!, gl = FONT[ch] ?? FONT[ch.toUpperCase()];
      if (ch === "≈") for (const [i, j] of [[1, 1], [0, 2], [2, 2], [4, 2], [3, 3]]) R(cx + i! * k, y + j! * k, k, k, c); // «aprox.»: una virgulilla de 5 de ancho
      if (gl) for (let i = 0; i < 15; i++) if (gl[i] === "1") R(cx + (i % 3) * k, y + Math.floor(i / 3) * k, k, k, c);
      if (n.length > 1) R(cx + 2 * k, y - 2 * k, k, k, c); // tilde
      cx += paso(ch, k, gap);
    }
    return cx;
  };
  const ancho = (s: string, k = 1, gap = 1) => [...s].reduce((a, ch) => a + paso(ch.normalize("NFD")[0]!, k, gap), 0);
  const cub = (p0: Pt, p1: Pt, p2: Pt, p3: Pt) => {
    const d = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(8, Math.round(2 * (d(p0, p1) + d(p1, p2) + d(p2, p3)))), o: Pt[] = [];
    for (let i = 0; i <= n; i++) { const t = i / n, u = 1 - t; o.push([Math.round(u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0]), Math.round(u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1])]); }
    return o;
  };
  const lin = (a: Pt, b: Pt) => cub(a, a, b, b);
  /** Cable: borde oscuro, alma de 2 px y un brillo de 1 px; con `fase` ≥ 0 corren por él las rayas de la corriente. */
  const cable = (pts: readonly Pt[], c: Par, fase = -1) => {
    for (const [x, y] of pts) R(x - 1, y - 1, 4, 4, "#0b0d16");
    for (const [x, y] of pts) R(x, y, 2, 2, c[0]);
    for (const [x, y] of pts) R(x, y, 1, 1, c[1]);
    if (fase >= 0) pts.forEach(([x, y], i) => { if ((((i - fase) % 24) + 24) % 24 < 6) R(x, y, 2, 2, "#fff6c9"); });
  };
  /** Clavija en un agujero (`p`: esquina del agujero de 2×2). */
  const clavija = (p: Pt, c: string) => { const x = p[0] + 1, y = p[1] + 1; R(x - 2, y - 2, 5, 5, "#0b0d16"); R(x - 1, y - 1, 3, 3, c); R(x - 1, y - 1, 1, 1, "#ffffff88"); R(x, y, 1, 1, "#c0c7d1"); };
  const sombra = (x: number, y: number, w: number, h: number) => R(x + 2, y + 2, w, h, "rgba(43,22,8,.45)");
  const caja = (x: number, y: number, w: number, h: number, f: string, hi: string, sh: string, b = "#05070f") => { R(x, y, w, h, b); R(x + 1, y + 1, w - 2, h - 2, f); R(x + 1, y + 1, w - 2, 1, hi); R(x + 1, y + 1, 1, h - 2, hi); R(x + 1, y + h - 2, w - 2, 1, sh); R(x + w - 2, y + 1, 1, h - 2, sh); };
  const blob = (pts: readonly Pt[], r: number, f: string, b: string) => { for (const [x, y] of pts) disc(x, y, r + 1, b); for (const [x, y] of pts) disc(x, y, r, f); };
  /** Sprite PNG del juego; no sale hasta que carga (el banco se repinta solo). */
  const img = (src: string, x: number, y: number, w: number, h: number, alfa = 1) => {
    const im = (IMG[src] ??= Object.assign(new Image(), { src }));
    if (im.complete && im.naturalWidth) { ctx.globalAlpha = alfa; ctx.drawImage(im, x, y, w, h); ctx.globalAlpha = 1; }
  };
  return { ctx, R, disc, txt, ancho, cub, lin, cable, clavija, sombra, caja, blob, img };
}
export type Lienzo = ReturnType<typeof lienzo>;

/** Halo pixel-art (boceto gráfico 17-dic, M2): anillo tramado (tablero de 1 px) entre los radios `r` − 3 y `r`; `f` alterna la trama y así late. Nada por encima de `yMin` (la pizarra). */
export function halo(g: Lienzo, cx: number, cy: number, r: number, c: string, f: number, yMin = 17) {
  const r2 = r * r, q2 = (r - 3) * (r - 3);
  g.ctx.fillStyle = c;
  for (let j = Math.max(-r, yMin - cy); j <= r; j++) for (let i = -r; i <= r; i++) { const d = i * i + j * j; if (d <= r2 && d > q2 && ((i + j + f) & 1)) g.ctx.fillRect(cx + i, cy + j, 1, 1); }
}
/** Trama 50 % (tablero de 1 px) en un rectángulo. */
export function trama(g: Lienzo, x: number, y: number, w: number, h: number, c: string, f = 0) {
  g.ctx.fillStyle = c;
  for (let j = 0; j < h; j++) for (let i = (j + f) & 1; i < w; i += 2) g.ctx.fillRect(x + i, y + j, 1, 1);
}
/** Chispas del quemado (M8): 24 como mucho, en un arreglo fijo (sin basura por fotograma): x, y, vx, vy, vida. Saltan en arco, blancas y al final ámbar. */
const N_CHISPAS = 24, CH = new Float32Array(N_CHISPAS * 5);
export function chispazo(x: number, y: number) {
  for (let i = 0, o = 0; i < N_CHISPAS; i++, o += 5) { CH[o] = x; CH[o + 1] = y; CH[o + 2] = Math.cos(i * 0.6) * (0.5 + (i % 3) * 0.5); CH[o + 3] = -1.2 - (i % 3) * 0.6; CH[o + 4] = 7 + (i % 6); }
}
/** Avanza un fotograma las chispas vivas y las pinta. */
export function chispas(g: Lienzo) {
  for (let o = 0; o < CH.length; o += 5) {
    if (CH[o + 4]! <= 0) continue;
    const v = --CH[o + 4]!, k = v > 4 ? 2 : 1;
    CH[o]! += CH[o + 2]!; CH[o + 1]! += CH[o + 3]!; CH[o + 3]! += 0.28;
    g.R(CH[o]!, CH[o + 1]!, k, k, v > 3 ? UI.brillo : UI.medio);
  }
}

// ------------------------------------------------------------------ fondo: pizarra, mesa y protoboard (22 columnas en 50,28)
const FILA = { "+": 33, a: 41, b: 45, c: 49, d: 53, e: 57, f: 65, g: 69, h: 73, i: 77, j: 81, "-": 88 } as const;
/** Esquina (2×2) del agujero de la columna `i` y la fila `f`. Las columnas a–e y f–j están unidas por dentro; + y − son las líneas. */
export const hoyo = (i: number, f: keyof typeof FILA): Pt => [54 + 4 * i, FILA[f]];

export function fondo(g: Lienzo, l1: string, l2: string) {
  let s = 7; const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let y = 16, k = 0; y < H; y += 13, k++) { // tablones de madera vistos desde arriba
    g.R(0, y, W, 13, k % 2 ? "#9a6334" : "#8e5a2f"); g.R(0, y, W, 1, "#5e3a1e"); g.R(0, y + 1, W, 1, k % 2 ? "#b07440" : "#a56b3a");
    for (let i = 0; i < 14; i++) { const x = (rnd() * W) | 0, yy = y + 3 + ((rnd() * 8) | 0), l = 6 + ((rnd() * 18) | 0); g.R(x, yy, l, 1, rnd() < 0.6 ? "#7a4b27" : "#b47a45"); }
    g.disc((rnd() * W) | 0, y + 6, 1, "#6a3f20");
  }
  g.R(0, 0, W, 16, "#6b4426"); g.R(1, 1, W - 2, 14, "#24453a"); g.R(1, 1, W - 2, 1, "#2f5a4b"); // pizarra con lo que enseña el nivel
  g.txt(l1, 3, 2, "#f2ecdd"); g.txt(l2, 3, 9, UI.luz);
  const x0 = 50, y0 = 28, w = 96, h = 66;
  g.sombra(x0, y0, w, h); g.caja(x0, y0, w, h, PLACA.luz, "#fbf8ef", PLACA.medio, "#6f6a5c");
  g.R(x0 + 3, y0 + 2, w - 6, 1, "#d8433a"); g.R(x0 + 3, y0 + 63, w - 6, 1, "#3a6fd1");
  g.R(x0 + 2, y0 + 32, w - 4, 3, "#cfc8b6"); g.R(x0 + 2, y0 + 32, w - 4, 1, "#b3ab97");
  for (let i = 0; i < 22; i++) for (const f of Object.keys(FILA) as (keyof typeof FILA)[]) { const [x, y] = hoyo(i, f); g.R(x, y, 2, 2, "#4a463d"); g.R(x, y, 1, 1, "#2b2822"); }
  g.txt("+", x0 - 4, y0 + 3, "#d8433a"); g.txt("-", x0 - 4, y0 + 58, "#3a6fd1");
}

// ------------------------------------------------------------------ piezas
function perilla(g: Lienzo, cx: number, cy: number, r: number, ang: number, div: number) { // mando marrón con raya amarilla hasta las marcas
  for (let k = 0; k <= div; k++) { const a = (-135 + (k * 270) / div) * RAD; g.R(cx + Math.round((r + 3) * Math.sin(a)), cy - Math.round((r + 3) * Math.cos(a)), 1, 1, "#cfe8ff"); }
  g.disc(cx + 1, cy + 2, r, "rgba(20,10,4,.5)"); g.disc(cx, cy, r, "#111"); g.disc(cx, cy, r - 1, "#6b4a2b"); g.disc(cx, cy, r - 3, "#8b6238"); g.disc(cx - 2, cy - 2, Math.max(1, r - 8), "#a37444");
  const a = ang * RAD; for (let s = 1; s < r + 2; s++) g.R(cx + Math.round(s * Math.sin(a)), cy - Math.round(s * Math.cos(a)), 2, 2, UI.luz);
  g.R(cx, cy, 2, 2, "#4a3118");
}
/** Cable de un borne de la izquierda (x 50, altura `y`) a un agujero. */
export const cablePata = (g: Lienzo, y: number, d: Pt, c: Par, fase = -1) => g.cable(g.cub([50, y], [58, y], [d[0], d[1] + (d[1] < y ? 8 : -8)], d), c, fase);
const borne = (g: Lienzo, y: number, c: string) => { g.R(44, y - 1, 6, 3, "#05070f"); g.R(44, y, 6, 1, "#c0c7d1"); g.clavija([49, y - 1], c); };

/** Potenciómetro grande apoyado en la mesa: `giro` mueve la perilla y `t` parte la pista en sus dos tramos. */
export function pot(g: Lienzo, giro: number, t: number, quemado: boolean) {
  g.sombra(4, 30, 40, 62); g.caja(4, 30, 40, 62, quemado ? "#26324f" : "#3a6fd1", quemado ? "#3a4a70" : "#6f9cf0", quemado ? "#1a2338" : "#2a55a8");
  g.txt("POT", 7, 33, "#e8eefc"); g.txt("1KΩ", 29, 33, "#e8eefc");
  perilla(g, 23, 57, 13, -135 + giro * 270, 10);
  if (!quemado) {
    const px = 8 + Math.round(30 * t), b = `${Math.round(1000 * (1 - t))}Ω`;
    g.R(7, 78, 34, 5, "#05070f"); g.R(8, 79, px - 8, 3, PATA.A[1]); g.R(px, 79, 40 - px, 3, PATA.B[1]); g.R(px, 77, 2, 7, PATA.W[1]);
    g.txt(`${Math.round(1000 * t)}Ω`, 7, 85, PATA.A[2]); g.txt(b, 42 - g.ancho(b), 85, PATA.B[2]);
  }
  for (const k of ["B", "W", "A"] as const) borne(g, PATA[k][0], PATA[k][1]);
}
/** Fuente de banco sin pantalla: la aguja (grados) sale del mismo voltaje del circuito. */
export function fuente(g: Lienzo, ang: number) {
  g.sombra(2, 26, 44, 66); g.caja(2, 26, 44, 66, "#4b5563", "#7b8794", "#374151");
  g.txt("FUENTE DC", 5, 29, UI.luz); g.txt("0 A 12 V", 7, 85, "#cfe8ff");
  for (const v of [0, 3, 6, 9, 12]) { const a = (-135 + (v / 12) * 270) * RAD, s = String(v); g.txt(s, Math.round(23 + 20 * Math.sin(a) - (g.ancho(s) - 1) / 2), Math.round(57 - 20 * Math.cos(a) - 2), "#cfe8ff"); }
  perilla(g, 23, 57, 13, ang, 12);
  g.txt("+", 40, 36, "#ff8a8a"); g.txt("-", 40, 78, "#cfe8ff");
  borne(g, 40, ROJO[0]); borne(g, 84, "#111");
}
/** Portapilas de 4 AA tumbado en la mesa (lugares de 25 de ancho desde x 66); el + de la fila queda a la izquierda. */
export function portapilas(g: Lienzo, slots: readonly (string | null)[]) {
  g.sombra(66, 98, 100, 22); g.caja(66, 98, 100, 22, "#1d1f27", "#343846", "#111319");
  slots.forEach((s, k) => {
    const x = 66 + 25 * k;
    g.R(x + 1, 100, 23, 18, "#2a2f45"); g.R(x + 1, 104, 1, 10, "#c0c7d1"); // contacto plano (+) a la izquierda
    for (let j = 0; j < 5; j++) g.R(x + 22 + (j % 2), 104 + 2 * j, 1, 2, "#c0c7d1"); // resorte (−) a la derecha
    if (s === "0") { g.caja(x + 3, 102, 19, 14, "#cfcbc0", "#eeebe2", "#b6b2a4"); g.txt("0V", x + 9, 107, "#3a3f55"); }
    else if (s) {
      const izq = s === "+";
      g.R(izq ? x + 2 : x + 21, 106, 2, 6, "#c0c7d1"); g.caja(x + 4, 102, 17, 14, "#2c8a3a", "#63d470", "#22702f", "#14301c");
      g.R(izq ? x + 5 : x + 15, 103, 5, 12, "#d9f2a8"); g.txt("+", izq ? x + 6 : x + 16, 107, "#14301c"); g.txt("1,5", izq ? x + 11 : x + 5, 107, "#fff");
    }
  });
  [67, 91, 116, 141, 164].forEach((x, k) => { g.R(x - 1, 119, 4, 5, "#05070f"); g.R(x, 120, 2, 3, k === 0 ? ROJO[0] : "#c0c7d1"); }); // lengüetas donde se apoyan las puntas
}
export function bateria(g: Lienzo) { // 9 V de pie, bornes arriba
  const x = 146, y = 38;
  g.sombra(x, y, 20, 34); g.caja(x, y, 20, 34, "#1f2433", "#3a4160", "#151926");
  g.R(x + 1, y + 12, 18, 12, "#ffb02e"); g.R(x + 1, y + 12, 18, 1, "#ffd27a"); g.txt("9V", x + 6, y + 15, "#151a2c");
  g.R(x + 1, y + 1, 18, 4, "#8a93a6"); g.R(x + 1, y + 1, 18, 1, "#c0c7d1");
  g.R(x + 3, y - 3, 5, 4, "#05070f"); g.R(x + 4, y - 2, 3, 2, "#c0c7d1"); g.R(x + 12, y - 3, 6, 4, "#05070f"); g.R(x + 13, y - 2, 4, 2, "#9aa9bf");
  g.txt("+", x + 4, y + 6, "#ff8a8a"); g.txt("-", x + 13, y + 6, "#cfe8ff");
}
/** Cables fijos del nivel y el negro de la carga a la línea −. */
export function cableado(g: Lienzo, niv: number, fase: number) {
  const fijo = (pts: readonly Pt[], c: Par, ...cl: Pt[]) => { g.cable(pts, c, fase); for (const p of cl) g.clavija(p, c[0]); };
  const salto = (a: Pt, b: Pt) => fijo(g.cub(a, [a[0] - 6, a[1] + 1], [b[0] - 6, b[1] - 1], b), ROJO, a, b);
  if (niv === 0) { // fuente + → columna del puente; fuente − → línea −
    const a = hoyo(3, "a"), b = hoyo(1, "-");
    cablePata(g, 40, a, ROJO, fase); g.clavija(a, ROJO[0]); cablePata(g, 84, b, NEGRO, fase); g.clavija(b, NEGRO[0]);
  }
  if (niv === 1) { // + del portapilas → columna del puente (por debajo y un salto sobre la ranura); − → línea −
    const j = hoyo(3, "j"), n = hoyo(21, "-");
    fijo(g.lin([67, 97], j), ROJO, j); salto(hoyo(3, "d"), hoyo(3, "f"));
    fijo(g.cub([164, 97], [164, 90], [146, 97], n), NEGRO, n);
  }
  if (niv === 2) { // batería a las dos líneas
    const m = hoyo(21, "+"), n = hoyo(21, "-");
    fijo(g.cub([151, 35], [150, 26], [m[0] + 2, m[1] - 10], m), ROJO, m);
    fijo(g.cub([161, 35], [168, 28], [168, 96], [n[0] + 1, n[1]]), NEGRO, n);
  }
  const n1 = hoyo(16, "e"), n2 = hoyo(16, "-");
  fijo(g.lin(n1, n2), NEGRO, n1, n2);
}
const etiqueta = (g: Lienzo, s: string, c: string) => { const w = g.ancho(s) - 1, x = Math.round(85 - w / 2); g.R(x - 2, 63, w + 4, 7, "#fbf8ef"); g.txt(s, x, 64, c); };
/** Puente naranja entre la columna de la fuente y la de la carga; quitado, deja el hueco para medir la corriente en serie. */
export function puente(g: Lienzo, puesto: boolean, fase: number, t: number) {
  const a = hoyo(3, "e"), b = hoyo(12, "e");
  if (puesto) { g.cable(g.cub(a, [a[0] + 8, a[1] - 7], [b[0] - 8, b[1] - 7], b), NARANJA, fase); g.clavija(a, NARANJA[0]); g.clavija(b, NARANJA[0]); return etiqueta(g, "PUENTE", "#151a2c"); }
  const x = 62, y = 53, w = 46, h = 9, d = Math.floor(t / 120), p = (i: number, px: number, py: number) => { if ((((i + d) % 6) + 6) % 6 < 3) g.R(px, py, 1, 1, "#ff5a4e"); };
  for (let i = 0; i < w; i++) { p(i, x + i, y); p(-i, x + i, y + h - 1); }
  for (let i = 0; i < h; i++) { p(-i, x, y + i); p(i, x + w - 1, y + i); }
  for (const q of [a, b]) { g.R(q[0] - 1, q[1] - 1, 4, 4, "#ff5a4e"); g.R(q[0], q[1], 2, 2, "#2b2822"); }
  etiqueta(g, "ABIERTO", "#d8433a");
}
/** Agujero al que puede ir una pata del potenciómetro. */
export const destino = (g: Lienzo, p: Pt) => { g.R(p[0] - 2, p[1] - 2, 6, 6, "#151a2c"); g.R(p[0] - 1, p[1] - 1, 4, 4, UI.luz); g.R(p[0], p[1], 2, 2, "#2b2822"); };
/** Módulo LED de pie en las columnas 12 (+) y 16 (−). */
export function modulo(g: Lienzo, e: string, f = 0) {
  const x = 96, y = 17, p1 = hoyo(12, "a"), p2 = hoyo(16, "a"), luz = e === "encendido" || e === "brillante";
  g.R(p1[0], y + 22, 2, p1[1] - y - 21, "#c0c7d1"); g.R(p2[0], y + 22, 2, p2[1] - y - 21, "#c0c7d1");
  g.caja(x, y, 28, 23, "#1f6b3a", "#2f8f52", "#164d2a", "#0d3a1e");
  g.R(x + 4, y + 15, 6, 3, "#20242c"); g.R(x + 5, y + 16, 4, 1, "#c8a46a"); // resistencia SMD
  if (e === "brillante") halo(g, x + 14, y + 7, 15, LED.brillo, f >> 1); // late más deprisa: avisa que se pasa
  if (luz) { halo(g, x + 14, y + 7, 11, LED.luz, f >> 2); halo(g, x + 14, y + 7, 7, LED.brillo, (f >> 2) + 1); }
  else if (e === "tenue") halo(g, x + 14, y + 7, 7, LED.medio, 0);
  g.R(p1[0] - 2, y + 18, 5, 3, "#1f6b3a"); g.R(p2[0] - 2, y + 17, 5, 3, "#1f6b3a"); // tras el halo y sobre un hueco del color de la tarjeta: el anillo tapaba las marcas (17-dic)
  g.txt("+", p1[0] - 1, y + 16, "#e8f5e0"); g.txt("-", p2[0] - 1, y + 16, "#e8f5e0");
  g.disc(x + 14, y + 7, 4, "#05070f"); g.disc(x + 14, y + 7, 3, e === "quemado" ? "#2f2a2a" : e === "brillante" ? "#ff8a7a" : luz ? "#ff5a4e" : e === "tenue" ? "#c4413a" : "#8a2d27");
  if (e !== "quemado") g.R(x + 13, y + 5, 2, 1, luz ? "#ffd0c8" : "#c45a52");
  g.R(x + 11, y + 11, 7, 2, "#c0c7d1");
}
/** Foco en su portalámparas, en las mismas columnas; `brillo` relativo al nominal; `f`: fotograma (el halo late). */
export function foco(g: Lienzo, e: string, brillo: number, f = 0) {
  const p1 = hoyo(12, "a"), p2 = hoyo(16, "a");
  g.R(p1[0], 38, 2, p1[1] - 37, "#c0c7d1"); g.R(p2[0], 38, 2, p2[1] - 37, "#c0c7d1");
  if (brillo > 0) { // halo de anillos tramados que crece con el voltaje y late en 2 fotogramas; va detrás del foco y de sus patas
    const r = Math.round(9 + 8 * Math.min(brillo, 1.3)), mucho = e === "brillante", p = mucho ? f >> 1 : f >> 2;
    if (brillo > 0.5) trama(g, 111 - r, 17, 2 * r + 1, 11, "rgba(255,211,107,.22)", p); // la luz tiñe lo que tiene cerca
    if (mucho) halo(g, 111, 26, r + 4, UI.medio, p + 1);
    halo(g, 111, 26, r, UI.luz, p);
    if (brillo > 0.5) halo(g, 111, 26, r - 4, UI.brillo, p + 1);
  }
  g.caja(102, 35, 20, 5, "#c9c5b8", "#eeebe2", "#9a968a");
  g.img(`arte/piezas/foco/foco_${e}.png`, 100.5, 15, 21, 21);
}
/** Ficha de la carga: lo que pide y las casillas que se marcan al medirlo. */
export function ficha(g: Lienzo, x: number, y: number, l1: string, l2: string, okV: boolean, okI: boolean) {
  g.sombra(x, y, 48, 26); g.caja(x, y, 48, 26, "#f3efe2", "#ffffff", "#d8d0bc", "#151a2c");
  g.txt("PIDE", x + 3, y + 3, "#151a2c"); g.txt(l1, x + 3, y + 10, "#151a2c"); g.txt(l2, x + 3, y + 18, "#151a2c");
  for (const [yy, ok] of [[y + 9, okV], [y + 17, okI]] as const) { g.R(x + 38, yy, 7, 7, "#151a2c"); g.R(x + 39, yy + 1, 5, 5, ok ? "#4ec96f" : "#fff"); if (ok) { g.R(x + 40, yy + 3, 1, 1, "#fff"); g.R(x + 41, yy + 4, 1, 1, "#fff"); g.R(x + 42, yy + 2, 1, 2, "#fff"); } }
}
const PIEL = "#f1c27d", PIEL2 = "#d9a066", PIELB = "#7a4a26";
/** Multímetro amarillo en la mano (palma detrás, dedos delante): pantalla, selector DCV · OFF · mA y los dos bornes abajo. */
export function multimetro(g: Lienzo, lect: string, unidad: string, modo: "off" | "V" | "A") {
  const x = 6, y = 94, w = 50, h = 56, on = modo !== "off", cx = 32, cy = y + 38; // 2 px más ancho que en el boceto: caben «150,3 mA»
  g.blob(g.lin([3, 140], [4, 110]), 4, PIEL2, PIELB);
  g.sombra(x, y, w, h); g.caja(x, y, w, h, "#e6b04b", "#f6cf7d", "#b5852f");
  g.R(x + 3, y + 3, w - 6, h - 5, "#05070f"); g.R(x + 4, y + 4, w - 8, h - 7, "#2b3350"); g.R(x + 4, y + 4, w - 8, 1, "#3c4670");
  g.R(x + 3, y + 6, w - 6, 14, "#05070f"); g.R(x + 4, y + 7, w - 8, 12, on ? "#9bc27a" : "#6f8a5a"); g.R(x + 4, y + 7, w - 8, 1, on ? "#c4e3a0" : "#7f9a6a"); // LCD verde: encendida se ve encendida
  if (on) { g.R(x + 4, y + 8, 1, 11, "#c4e3a0"); g.R(x + 4, y + 18, w - 8, 1, "#7fa862"); }
  if (on) { // cifras grandes si caben con su unidad en la pantalla; si no (lecturas largas en negativo), pequeñas
    const wu = g.ancho(unidad) - 1, k = g.ancho(lect, 2, 0.5) + wu <= 41 ? 2 : 1, fin = x + w - 5 - wu;
    g.txt(unidad, fin, y + 14, "#151a2c"); g.txt(lect, fin - g.ancho(lect, k, k === 2 ? 0.5 : 1), y + (k === 2 ? 9 : 14), "#151a2c", k, k === 2 ? 0.5 : 1);
  }
  const lab = (s: string, xx: number, yy: number, m: string) => g.txt(s, xx, yy, modo === m ? UI.luz : "#c9d0e6");
  lab("DCV", cx - 21, cy - 8, "V"); lab("OFF", cx - 6, cy - 15, "off"); lab("mA", cx + 12, cy - 8, "A");
  g.disc(cx, cy, 9, "#8a90b0"); g.disc(cx, cy, 8, "#151a2c");
  const a = { V: -50, off: 0, A: 50 }[modo] * RAD; for (let s = -2; s < 8; s++) g.R(cx + Math.round(s * Math.sin(a)) - 1, cy - Math.round(s * Math.cos(a)) - 1, 3, 3, "#f2ebdd");
  for (const [jx, c] of [[18, "#111"], [46, "#d23b2f"]] as const) { g.disc(jx, 146, 3, "#9aa9bf"); g.disc(jx, 146, 2, c); g.R(jx, 146, 1, 1, "#000"); }
  for (const yy of [101, 109, 117, 125]) g.blob(g.lin([61, yy], [56, yy + 1]), 3, PIEL, PIELB);
  for (const yy of [101, 109, 117, 125]) g.R(59, yy - 1, 2, 1, "#ffe0b2");
  g.blob(g.lin([4, 143], [11, 134]), 3, PIEL, PIELB); g.R(9, 133, 2, 1, "#ffe0b2"); // pulgar algo más corto que en el boceto: tapaba «DCV»
  g.R(0, 143, 10, 7, "#2b3a6b"); g.R(0, 142, 11, 2, "#3d5191");
}
/** Punta del multímetro (metal, guarda y mango) o, con `cable`, su cable al borne; `ang` en grados, 0 = mango hacia abajo. */
export function punta(g: Lienzo, tip: Pt, ang: number, roja: boolean, cable: boolean) {
  const ux = -Math.sin(ang * RAD), uy = Math.cos(ang * RAD), P = (s: number): Pt => [Math.round(tip[0] + ux * s), Math.round(tip[1] + uy * s)];
  const color = roja ? "#d23b2f" : "#2b2f40", an = (s: number) => (s < 6 ? 1 : s < 8 ? 4 : 3), e = P(22), jx = roja ? 46 : 18;
  if (cable) return g.cable(g.cub(e, [e[0] - 16, e[1] + 8], [jx + 23, 151], [jx, 148]), roja ? ["#c0392b", "#ff7a6a"] : NEGRO);
  for (let s = 0; s <= 22; s += 0.5) { const [x, y] = P(s), w = an(s); g.R(x - Math.floor(w / 2) - 1, y - Math.floor(w / 2) - 1, w + 2, w + 2, "#0b0d16"); }
  for (let s = 0; s <= 22; s += 0.5) { const [x, y] = P(s), w = an(s); g.R(x - Math.floor(w / 2), y - Math.floor(w / 2), w, w, s < 6 ? "#eef2f8" : s < 8 ? "#9aa9bf" : color); }
  for (let s = 9; s <= 21; s++) { const [x, y] = P(s); g.R(x - 1, y - 1, 1, 1, roja ? "#ff7a6a" : "#5a6080"); }
}
/** Humo negro (sprites del juego) sobre el punto dado; con `f` (fotograma) sube. */
export const humo = (g: Lienzo, x: number, y: number, f = -1) => {
  if (f < 0) { for (let k = 0; k < 3; k++) g.img(`arte/fallos/humo_negro_${k}.png`, x - 7 + 4 * k, y - 7 - 4 * k, 12, 12, 0.85); return; } // quieto (movimiento reducido)
  for (let k = 0; k < 3; k++) { const p = (f + 4 * k) % 12; g.img(`arte/fallos/humo_negro_${p >> 2}.png`, x - 7 + 3 * k + (p & 1), y - 5 - p * 1.5, 12, 12, 0.9 - p * 0.05); } // tres volutas que suben y se deshacen
};
