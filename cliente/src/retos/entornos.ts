/**
 * Entornos de nave del modo Novato (boceto 3 aprobado el 18-dic): esclusa (Compuerta), sala de energía (Voltaje) y hangar (Reparación).
 * Adorno detrás de la bahía, desde su borde de arriba hasta la mesa: sin toques, puntos ni relojes; la mesa no cambia de sitio ni de tamaño.
 * El ancho son 195 unidades de arte; todo se ancla al suelo (la mesa) y se encoge si falta alto. La placa tiene el suyo en maquinas.ts.
 */
import "./entornos.css";
import { ESTADOS, fotograma, type EstadoAstro } from "./astronautas";
import { halo, lienzo, type Lienzo } from "./bancoPx";
import { quieto } from "./dibujo";

/** 0: trabajando · 1: fallo · 2: acierto. */
export type Momento = 0 | 1 | 2;
/** La comedia se ve sola antes de la tarjeta (o hasta el primer toque). */
export const COMEDIA_MS = quieto ? 1000 : 1500;

/** Corre `f` al acabar la comedia, o antes con un toque (baja y sube: soltar el gesto que causó el fallo no la salta). Devuelve cómo anularlo. */
export function trasComedia(f: () => void): () => void {
  let bajo = false, hecho = false;
  const baja = () => { bajo = true; }, sube = () => { if (bajo) ya(); };
  const anula = () => { hecho = true; clearTimeout(tmo); document.removeEventListener("pointerdown", baja, true); document.removeEventListener("pointerup", sube, true); };
  const ya = () => { if (!hecho) { anula(); f(); } };
  const tmo = setTimeout(ya, COMEDIA_MS);
  document.addEventListener("pointerdown", baja, true); document.addEventListener("pointerup", sube, true);
  return anula;
}

const W = 195, AZ = "#6cc8ff", RO = "#e78bd0", VE = "#6fd39a", N = "#05070f", COLOR: Record<string, string> = { A: AZ, B: RO, C: VE };
/** `H`: alto en unidades; `techo`: hasta dónde bajan los rótulos de la pantalla (lo que esté más arriba queda tapado); `ancho`: hasta dónde llegan
 *  hacia la derecha; `t`: ahora, en ms. */
export interface Marco { H: number; techo: number; ancho: number; t: number }

/** Monta el lienzo dentro del reto (se va con él) y devuelve cómo redibujarlo; `suelo()` = dónde empieza a verse la mesa (px de pantalla). */
export function entorno(seccion: HTMLElement, suelo: () => number) {
  const cv = document.createElement("canvas");
  cv.className = "entorno"; cv.setAttribute("aria-hidden", "true");
  seccion.append(cv);
  let visto = "";
  return <D>(escena: (g: Lienzo, e: Marco, d: D) => void, d: D) => {
    const retos = cv.closest<HTMLElement>(".retos"), bahia = retos?.querySelector<HTMLElement>(":scope>.bahia"), base = cv.offsetParent;
    if (!retos || !bahia || !base) return; // oculto (la pantalla de pintar)
    const o = base.getBoundingClientRect(), b = bahia.getBoundingClientRect(), mesa = suelo(), w = b.width, h = Math.round(mesa - b.top);
    if (!w || h < 20) return;
    let tope = 0, der = 0;
    for (const el of retos.querySelectorAll<HTMLElement>(".objetivo,.llegada,.cartelf")) { const r = el.getBoundingClientRect(); if (r.height && r.bottom <= mesa + 2) { tope = Math.max(tope, r.bottom - b.top); der = Math.max(der, r.right - b.left); } }
    const t = performance.now(), k = w / W, x = Math.round(b.left - o.left), y = Math.round(b.top - o.top);
    const clave = `${Math.floor(t / 100)}|${x},${y},${w},${h},${Math.round(tope)},${Math.round(der)}|${JSON.stringify(d)}`;
    if (clave === visto) return;
    visto = clave;
    const cw = Math.round(w * 2), ch = h * 2;
    if (cv.width !== cw || cv.height !== ch) { cv.width = cw; cv.height = ch; }
    Object.assign(cv.style, { left: `${x}px`, top: `${y}px`, width: `${w}px`, height: `${h}px` });
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(2 * k, 0, 0, 2 * k, 0, 0); ctx.imageSmoothingEnabled = false;
    escena(lienzo(ctx), { H: Math.ceil(h / k), techo: Math.ceil(tope / k) + 1, ancho: Math.ceil(der / k), t }, d);
  };
}

// ------------------------------------------------------------------ piezas comunes
/** `s`: tamaño (1 = 15 unidades); `cx` y `pies` = centro abajo. */
function astro(g: Lienzo, color: string, est: EstadoAstro, t: number, cx: number, pies: number, s: number, o: { flip?: boolean; rot?: number; letra?: string } = {}) {
  const e = ESTADOS[est], n = Math.floor(t * e.fps / 1000), i = quieto ? e.rm : e.once ? Math.min(n, e.fr.length - 1) : n % e.fr.length, w = 15 * s, c = g.ctx;
  c.save(); c.translate(cx, pies - w / 2); if (o.rot) c.rotate((o.rot * Math.PI) / 180); if (o.flip) c.scale(-1, 1); g.img(fotograma(color, est, i), -w / 2, -w / 2, w, w); c.restore();
  if (o.letra) { g.R(cx - 4, pies - w - 9, 9, 9, N); g.R(cx - 3, pies - w - 8, 7, 7, color); g.txt(o.letra, cx - 1, pies - w - 7, N); }
}
/** Encoge lo que viene hacia el suelo si no cabe en `alto`; hay que hacer restore() después. */
function encoge(g: Lienzo, F: number, techo: number, alto: number) {
  const z = Math.max(0.4, Math.min(1, (F - techo) / alto)), c = g.ctx;
  c.save(); c.translate(W / 2, F); c.scale(z, z); c.translate(-W / 2, -F);
}
function bocadillo(g: Lienzo, s: string, cx: number, y: number, c: string) {
  const x = g.ctx;
  x.font = "8px 'Pixelify Sans', monospace"; x.textAlign = "center"; x.textBaseline = "middle";
  const w = Math.ceil(x.measureText(s).width) + 8, izq = Math.round(Math.max(2, Math.min(W - w - 2, cx - w / 2)));
  g.R(izq - 1, y - 1, w + 2, 13, c); g.R(izq, y, w, 11, "#0d1122");
  x.fillStyle = "#fff"; x.fillText(s, izq + w / 2, y + 6);
}
function espacio(g: Lienzo, x: number, y: number, w: number, h: number, planeta = true) {
  const c = g.ctx; c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
  g.R(x, y, w, h, "#03040a");
  let s = 7 + Math.round(w); const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < (w * h) / 90; i++) { const sx = x + r() * w, sy = y + r() * h; g.R(sx, sy, 1, 1, r() > 0.75 ? "#ffffff" : "#7d86b8"); if (r() > 0.93) { g.R(sx - 1, sy, 3, 1, "#cfe0ff"); g.R(sx, sy - 1, 1, 3, "#cfe0ff"); } }
  if (planeta) { const px = Math.round(x + w * 0.78), py = Math.round(y + h * 0.8), pr = Math.max(7, Math.round(w * 0.2)); g.disc(px, py, pr, "#2a55a8"); g.disc(px - 2, py - 2, pr - 3, "#3a74d0"); g.disc(Math.round(px - pr * 0.3), Math.round(py - pr * 0.2), Math.round(pr * 0.35), "#4ec96f"); }
  c.restore();
}
const humo = (g: Lienzo, x: number, y: number, n = 4) => [[0, 0, 4], [4, -5, 5], [0, -11, 4], [5, -16, 3], [2, -22, 2]].slice(0, n).forEach(([dx, dy, r]) => { g.disc(x + dx!, y + dy!, r! + 1, "#2b2737"); g.disc(x + dx!, y + dy!, r!, "#8a8498"); });
const chispa = (g: Lienzo, x: number, y: number, k = 1) => { for (const [a, b] of [[0, -6], [5, -4], [6, 1], [3, 5], [-4, 5], [-6, 0], [-4, -5]]) { g.R(x + a! * k, y + b! * k, 2, 2, "#ffd23f"); g.R(x + (a! / 2) * k, y + (b! / 2) * k, 1, 1, "#fff6c9"); } g.R(x - 1, y - 1, 3, 3, "#ffffff"); };
const rayo = (g: Lienzo, pts: [number, number][]) => { for (let i = 1; i < pts.length; i++) { const l = g.lin(pts[i - 1]!, pts[i]!); for (const [x, y] of l) g.R(x - 1, y - 1, 3, 3, "#2a55a8"); for (const [x, y] of l) g.R(x, y, 1, 1, "#fff6c9"); } };
const franjas = (g: Lienzo, x: number, y: number, w: number, h: number) => { g.R(x, y, w, h, "#1a1d2b"); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((i + j) % 10 < 5) g.R(x + i, y + j, 1, 1, "#e6b04b"); };
const lampara = (g: Lienzo, x: number, y: number, c: string) => { halo(g, x, y, 13, c, 0, 0); g.disc(x, y, 5, N); g.disc(x, y, 4, c); g.R(x - 2, y - 2, 2, 2, "#ffffffaa"); };
const cartel = (g: Lienzo, s: string, cx: number, y: number, c: string, k = 1) => { const w = g.ancho(s, k) + 6, x = Math.round(cx - w / 2); g.R(x - 1, y - 1, w + 2, 5 * k + 8, N); g.R(x, y, w, 5 * k + 6, "#1d2440"); g.txt(s, x + 4, y + 3, c, k); };
/** Dibuja `f` escalado `z` veces alrededor de (x, y): así crece una pieza sin moverse de su apoyo. */
function crece(g: Lienzo, x: number, y: number, z: number, f: () => void) { const c = g.ctx; c.save(); c.translate(x, y); c.scale(z, z); c.translate(-x, -y); f(); c.restore(); }
const foco01 = (n: number) => Math.max(0, Math.min(1, n));
const mezcla = (a: number, b: number, p: number) => Math.round(a + (b - a) * p);

/** Easter egg: 1 de cada 10 aperturas correctas hay visita en el cuarto cálido; se sortea al abrir y no cambia hasta que la puerta cierra. */
let visita: boolean | null = null;
export function hayVisita(sala: boolean, azar = Math.random): boolean {
  visita = sala ? (visita ?? azar() < 0.1) : null;
  return visita === true;
}
/** Bicho-espantapájaros en dos maderos en cruz, con su llama. (0, 0) = bajo el aro; `pie` = hasta dónde baja el poste. */
function bicho(g: Lienzo, pie: number, t: number) {
  const MADERA = "#a8743a", SOMBRA = "#7a5026";
  g.R(-2, -9, 4, pie + 9, N); g.R(-1, -9, 2, pie + 9, MADERA); g.R(0, -9, 1, pie + 9, SOMBRA);
  g.R(-13, -11, 26, 4, N); g.R(-12, -10, 24, 2, MADERA); g.R(-12, -9, 24, 1, SOMBRA);
  g.R(-4, -5, 8, 5, N); g.R(-3, -4, 6, 3, "#4ec96f"); g.R(-1, -3, 2, 1, N); // aro
  const filas = [6, 10, 12, 14, 16, 16, 16, 16, 14]; // caparazón, de arriba abajo
  g.R(-4, -22, 8, 1, N); filas.forEach((w, i) => g.R(-w / 2 - 1, -21 + i, w + 2, 1, N));
  filas.forEach((w, i) => g.R(-w / 2, -21 + i, w, 1, i < 7 ? RO : "#a8528f"));
  g.R(-5, -19, 2, 1, "#ffd0ee"); g.R(-6, -18, 1, 3, "#ffd0ee");
  [2, 2, 4, 4, 4, 4, 4, 2, 2].forEach((w, i) => g.R(-w / 2, -21 + i, w, 1, VE)); // la hoja del lomo
  g.R(0, -20, 1, 8, "#2f8a5c"); g.R(-2, -17, 2, 1, "#2f8a5c"); g.R(1, -15, 1, 1, "#2f8a5c");
  g.R(-5, -13, 10, 6, N); g.R(-4, -12, 8, 4, "#ffd0a0"); for (const x of [-3, 1]) g.R(x, -11, 2, 2, N); // carita
  const v = quieto ? 0 : Math.floor(t / 160) % 2; // la llama
  const fuego = [[15 + v, 1], [14 + v, 2], [13 + v, 3], [13, 5], [12, 6], [12, 6], [13, 4]]; // [x, ancho], de arriba abajo
  fuego.forEach(([x, w], i) => g.R(x! - 1, -19 + i, w! + 2, 1, N)); g.R(15 + v, -20, 1, 1, N); g.R(13, -12, 4, 1, N);
  fuego.forEach(([x, w], i) => g.R(x!, -19 + i, w!, 1, "#e8a25a"));
  g.R(14, -16, 3, 3, "#ffd23f"); g.R(15, -15, 1, 2, "#fff6c9");
}

// ------------------------------------------------------------------ 1. ESCLUSA: casco blanco-azulado, una sola puerta
export interface DatosEsclusa {
  m: Momento; nombre: string; ks: string; pose: EstadoAstro[];
  /** Lo que se ve en la puerta: cerrada, el cuarto de al lado o el espacio. */
  abre: "no" | "sala" | "vacio";
  /** Quiénes salen despedidos (fallo con la puerta abierta). */
  sale: boolean[];
  humo: boolean;
  /** Marcas de tiempo (ms; 0 = no está pasando): fallo, paso al otro cuarto y entrada caminando. */
  fallo: number; cruza: number; llega: number;
}
export function esclusa(g: Lienzo, { H, techo, t }: Marco, d: DatosEsclusa) {
  const F = H - 12, A = F - techo, m = d.m, choca = m === 1 && d.abre !== "vacio";
  g.R(0, 0, W, H, "#56618a");
  for (let x = -6; x < W; x += 34) for (let y = F - 38; y > -38; y -= 38) { g.caja(x, y, 33, 37, "#66739c", "#8794bb", "#48537a", "#343d5c"); for (const [a, b] of [[2, 2], [30, 2], [2, 34], [30, 34]]) g.R(x + a!, y + b!, 1, 1, "#b9c4e0"); }
  for (const s of [0, 1]) for (let y = 0; y < F; y++) { const x = Math.round(16 * (1 - Math.sin((y / F) * Math.PI)) + 4); g.R(s ? W - x - 9 : x, y, 9, 1, "#2f3654"); g.R(s ? W - x - 7 : x + 2, y, 3, 1, "#98a5cc"); }
  const k = A >= 64 ? 2 : 1, sh = 5 * k + 8, dh = Math.max(16, Math.min(104, A - sh - 4)), y = F - dh, dw = Math.round(Math.max(56, Math.min(92, dh * 1.3))), x = Math.round((W - dw) / 2);
  // ojo de buey (afuera es el espacio), trajes y panel: solo si caben bajo los rótulos
  if (A >= 90) { const oy = F - 72; g.disc(27, oy, 17, N); g.disc(27, oy, 16, "#c0c7d1"); g.disc(27, oy, 13, N); const c = g.ctx; c.save(); c.beginPath(); c.arc(27, oy, 12, 0, 7); c.clip(); espacio(g, 14, oy - 13, 26, 26, false); g.disc(32, oy + 5, 5, "#c8553f"); g.R(26, oy + 4, 13, 1, "#f0d08a"); c.restore(); }
  if (A >= 47) for (const tx of [15, 28]) { g.caja(tx, F - 40, 10, 34, "#e8a25a", "#ffd0a0", "#a8682a"); g.caja(tx + 2, F - 45, 6, 6, "#c0c7d1", "#fff", "#8a93b8"); g.R(tx + 2, F - 30, 6, 5, "#1d2440"); g.txt("O2", tx + 1, F - 20, "#1d2440"); }
  const n = d.ks.length, ph = 14 * n + 2, py = Math.max(techo + 2, F - 66);
  if (py + ph < F - 4) { g.caja(163, py, 24, ph, "#2a2f45", "#4a5580", "#1a1d2b"); [...d.ks].forEach((l, i) => { const luz = d.pose[i] === "press" || m === 2; g.disc(175, py + 8 + i * 14, 5, N); g.disc(175, py + 8 + i * 14, 4, luz ? COLOR[l]! : "#3b4260"); g.txt(l, 174, py + 6 + i * 14, N); }); }
  const s = Math.max(1, Math.min(2, dh / 36)) * (n > 2 ? 0.85 : 1), visto = hayVisita(d.abre === "sala"); // `s`: tamaño de la tripulación
  // marco octogonal de la puerta
  const c = g.ctx, corte = Math.min(23, Math.round(dh * 0.25));
  const oct = (px: number, oy: number, w: number, h: number, q: number, col: string) => { c.fillStyle = col; c.beginPath(); c.moveTo(px + q, oy); c.lineTo(px + w - q, oy); c.lineTo(px + w, oy + q); c.lineTo(px + w, oy + h); c.lineTo(px, oy + h); c.lineTo(px, oy + q); c.fill(); };
  oct(x - 7, y - 7, dw + 14, dh + 7, corte + 3, N); oct(x - 6, y - 6, dw + 12, dh + 6, corte + 2, "#c9d2ea"); oct(x - 2, y - 2, dw + 4, dh + 2, corte, N);
  c.save(); c.beginPath(); c.moveTo(x + corte, y); c.lineTo(x + dw - corte, y); c.lineTo(x + dw, y + corte); c.lineTo(x + dw, F); c.lineTo(x, F); c.lineTo(x, y + corte); c.clip();
  if (d.abre === "no") {
    const media = dw / 2;
    for (const s of [0, 1]) { const hx = x + s * media; g.caja(hx, y, media, dh, "#8a93b8", "#c9d2ea", "#626a88"); if (dh >= 40) { const r = Math.min(9, Math.round(dh * 0.11)), cy = y + Math.round(dh * 0.36); g.disc(Math.round(hx + media / 2), cy, r + 2, N); g.disc(Math.round(hx + media / 2), cy, r, "#10264a"); for (let j = cy + r + 8; j < F - 6; j += 9) g.R(hx + 7, j, media - 14, 3, "#626a88"); } }
    franjas(g, Math.round(x + media - 5), y, 10, dh); g.R(x + media - 1, y, 2, dh, N);
  } else if (d.abre === "vacio") {
    espacio(g, x, y, dw, dh); for (const s of [0, 1]) { const hx = s ? x + dw - 8 : x; g.caja(hx, y, 8, dh, "#8a93b8", "#c9d2ea", "#626a88"); franjas(g, s ? hx : hx + 4, y, 4, dh); }
    if (d.nombre === "ESCLUSA") g.caja(x + 16, Math.round(y + dh * 0.3), 9, 9, "#a8743a", "#c9955a", "#7a5026");
  } else { // el cuarto de al lado, cálido
    g.R(x, y, dw, dh, "#6b4a34");
    const bx = x + 18, by = y + Math.round(dh * 0.16), bw = dw - 36, bh = Math.round(dh * 0.6);
    const cara = (col: string, ...p: number[]) => { c.fillStyle = col; c.beginPath(); c.moveTo(p[0]!, p[1]!); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i]!, p[i + 1]!); c.fill(); };
    cara("#4a3224", x, y, bx, by, bx + bw, by, x + dw, y); cara("#a87b4a", x, F, bx, by + bh, bx + bw, by + bh, x + dw, F);
    g.R(bx, by, bw, bh, "#ffdca0"); g.R(bx + 4, by + 3, bw - 8, 3, "#fff6c9");
    if (bh >= 36) { g.caja(bx + 4, by + 12, 18, 14, "#2a55a8", "#6f9cf0", "#1a3a78"); espacio(g, bx + 6, by + 14, 14, 10, false); g.caja(bx + bw - 14, by + bh - 12, 9, 12, "#a8743a", "#c9955a", "#7a5026"); for (const [a, b] of [[-3, -16], [3, -19], [0, -22], [5, -14]]) g.disc(bx + bw - 10 + a!, by + bh + b! + 2, 4, "#4ec96f"); }
    if (visto) { // encima de las letras de quienes pasan; en puertas bajas, a un lado. Ellos se pintan después: nunca los tapa
      const alto = F - 21 - 10.5 * s - y, centro = alto >= 14, z = centro ? Math.min(1, alto / 22) : 0.75;
      const cx = centro ? W / 2 : W / 2 - 19, base = centro ? F - 19 - 10.5 * s : y + 3 + 22 * z;
      c.save(); c.translate(cx, base); c.scale(z, z); bicho(g, (F - base) / z, t); c.restore();
    }
  }
  c.restore();
  const tono = m === 2 || d.abre === "sala" ? "#79e2a0" : m === 1 ? "#ff7a66" : "#ffd23f";
  cartel(g, d.abre === "sala" ? "SALA" : m === 1 ? (choca ? "CERRADA" : "PELIGRO") : d.nombre, W / 2, y - sh - 1, tono, k);
  const lc = m === 2 || d.abre === "sala" ? "#4ec96f" : m === 1 ? "#ff5a4e" : "#ffb000";
  for (const lx of [x - 6, x + dw + 6]) lampara(g, lx, Math.max(techo + 6, y - 10), lc);
  franjas(g, 0, F, W, 5); g.R(0, F + 5, W, H - F - 5, "#2f3654"); for (let i = 3; i < W; i += 8) g.R(i, F + 7, 4, H - F - 8, "#1d2238");
  if (m === 1) g.R(0, 0, W, H, "rgba(255,60,50,.14)");
  // la tripulación: A a la izquierda de la puerta, B (y C) a la derecha
  const casa = n > 2 ? [46, 140, 168] : [50, 145];
  [...d.ks].forEach((l, i) => {
    const col = COLOR[l]!, hx = casa[i]!, pies = F + 4, izq = hx < W / 2, mitad = Math.round(W / 2);
    if (m === 1 && d.abre === "vacio") {
      if (d.sale[i]) { // sale despedido: hacia la puerta y se aleja girando
        const p = quieto ? 0.35 : foco01((t - d.fallo - 250) / 1100), q = foco01(p * 2), z = s * (1 - 0.7 * foco01((p - 0.3) / 0.7));
        astro(g, col, p > 0 ? "out" : "scared", t, mezcla(hx, mitad + (izq ? -8 : 12), q), mezcla(pies, y + Math.round(dh * 0.65) - 6 * p, q), z, { rot: quieto ? -40 : p * -600, letra: l });
      } else { // se agarra a la baranda
        const h = Math.round(11 * s);
        g.R(hx - 14, pies - h - 1, 28, 3, N); g.R(hx - 14, pies - h, 28, 1, "#ffd23f"); for (const px of [hx - 12, hx + 10]) g.R(px, pies - h + 2, 2, h - 2, "#c0c7d1");
        astro(g, col, "scared", t, hx, pies - Math.round(4 * s), s, { rot: izq ? 45 : -45, letra: l });
      }
      return;
    }
    if (d.cruza) { // pasan por la puerta, uno detrás de otro
      const p = quieto ? 1 : foco01((t - d.cruza - i * 200) / 800), fin = mitad + (i - (n - 1) / 2) * 17;
      astro(g, col, p < 1 ? (p > 0 ? "walk" : "celebrate") : "celebrate", t, mezcla(hx, fin, p), mezcla(pies, F - 10, p), s * (1 - 0.3 * p), { letra: l, flip: !izq && p < 1 });
      return;
    }
    const p = d.llega && !quieto ? foco01((t - d.llega) / 900) : 1, desde = izq ? -20 : W + 20;
    const temblor = choca && !quieto ? (Math.floor(t / 90) % 2) * 3 - 1 : 0;
    astro(g, col, p < 1 ? "walk" : d.pose[i]!, t, mezcla(desde, hx, p) + temblor, pies, s, { letra: l, flip: p < 1 ? !izq : !izq && d.pose[i] === "press" });
  });
  if (d.humo) for (const [hx, hy] of [[52, F - 2], [120, F - 6], [176, F]]) humo(g, hx!, hy! - (quieto ? 0 : Math.floor(t / 250) % 3), 3);
  if (m === 1) bocadillo(g, d.abre === "vacio" ? "¡Aaaaa!" : "¡No abre!", 40, Math.max(techo + 2, y - 2), "#ff7a66");
  if (d.cruza) bocadillo(g, "¡Pasaron!", 160, Math.max(techo + 2, y + 2), "#79c28d");
}

// ------------------------------------------------------------------ 2. SALA DE ENERGÍA: morado oscuro, reactor y bancos de celdas
export interface DatosEnergia {
  m: Momento;
  /** Fallo sin chispazo (falta voltaje o las puntas mal puestas): se va la luz, sin electrocutarse. */
  suave: boolean;
  valor: string; foco: string;
}
export function energia(g: Lienzo, { H, techo, t }: Marco, d: DatosEnergia) {
  // duelo en pantalla baja: con la franja baja cede suelo, para que el medidor no quede tras el objetivo
  const F = H - (H < 62 ? 6 : 12), m = d.m, zas = m === 1 && !d.suave, luz = m === 2 ? "#6cd0ff" : zas ? "#ff5a4e" : "#2f8ad9";
  g.R(0, 0, W, H, "#241a3d");
  for (let x = 0; x < W; x += 13) { g.R(x, 0, 12, F, "#2c2049"); g.R(x, 0, 1, F, "#3a2b60"); }
  for (let y = F - 30; y > 0; y -= 40) g.R(0, y, W, 2, "#1a1230");
  g.R(0, F, W, H - F, "#2c2049");
  encoge(g, F, techo, 84);
  // pantalla alta: la mesa con sus dos y el medidor crecen (`z`), el reactor y las celdas suben a repisas (también más grandes) y la pared de arriba lleva conductos y avisos
  const libre = F - techo, alta = libre >= 130, z = alta ? Math.max(1, Math.min(1.4, libre / 150)) : 1, B = alta ? F - Math.round(50 * z) : F;
  const s = alta ? Math.max(1, Math.min(1.3, (B - techo - 24) / 74)) : 1, X = (x: number) => 98 + (x - 98) * z, Y = (y: number) => F + (y - F) * z;
  const tubo = alta ? techo + 3 : F - 96;
  g.R(-W, tubo, 3 * W, 7, N); g.R(-W, tubo + 1, 3 * W, 5, "#7a5ab0"); g.R(-W, tubo + 2, 3 * W, 1, "#b99ae8"); for (let x = 12; x < W; x += 30) g.R(x, tubo - 1, 5, 9, "#4a3570");
  if (alta) paredEnergia(g, tubo, B, s, Math.round(F - 84 * z));
  const rh = 68, ry = B - rh;
  crece(g, 4, B, s, () => {
    halo(g, 22, ry + rh / 2, zas ? 34 : 28, luz, 0, 0);
    g.caja(6, ry - 6, 32, 8, "#626a88", "#c0c7d1", "#3b4260"); g.caja(6, B - 9, 32, 9, "#626a88", "#c0c7d1", "#3b4260");
    g.R(10, ry + 2, 24, rh - 11, N); g.R(11, ry + 2, 22, rh - 11, m === 2 ? "#1a4a8a" : "#14284a"); g.R(17, ry + 2, 10, rh - 11, luz); g.R(20, ry + 2, 4, rh - 11, zas ? "#ffd0c0" : "#e0fbff");
    for (let y = ry + 10; y < B - 12; y += 14) { g.R(8, y, 28, 3, N); g.R(8, y + 1, 28, 1, "#c0c7d1"); }
  });
  if (!alta) cartel(g, "ENERGÍA", 142, F - 72, "#c8a8ff");
  crece(g, 192, B, s, () => { for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const x = 162 + i * 16, y = B - 25 - j * 25; g.caja(x + 3, y - 3, 7, 4, "#c0c7d1", "#fff", "#8a93b8"); g.caja(x, y, 14, 24, "#3b4260", "#6a7298", "#252a40"); g.R(x + 3, y + 5, 8, 14, N); const n = m === 2 ? 3 : m === 1 ? 1 : 2; for (let q = 0; q < n; q++) g.R(x + 4, y + 15 - q * 4, 6, 3, m === 1 ? "#ff5a4e" : "#6fd39a"); } });
  const cable = (a: [number, number], b: [number, number], c1: [number, number], c2: [number, number], col: [string, string]) => g.cable(g.cub(a, c1, c2, b), col);
  const NARANJA: [string, string] = ["#ff8c2e", "#ffc28a"];
  if (alta) { cable([Math.round(4 + 18 * s), B + 4], [Math.round(X(74)), Math.round(Y(F + 3))], [Math.round(4 + 18 * s), F], [30, F + 6], NARANJA); cable([Math.round(X(124)), Math.round(Y(F + 3))], [Math.round(192 - 15 * s), B + 4], [168, F + 6], [Math.round(192 - 15 * s), F], NARANJA); }
  g.ctx.save(); g.ctx.translate(98, F); g.ctx.scale(z, z); g.ctx.translate(-98, -F); // desde aquí, el banco de pruebas
  const mx = 98, my = F - 66;
  g.caja(mx - 24, my - 18, 48, 30, "#e9e4d6", "#fffaf0", "#a89f88", N);
  for (let a = 200; a <= 340; a += 14) { const r = (a * Math.PI) / 180; g.R(mx + Math.cos(r) * 19, my + 8 + Math.sin(r) * 19, 2, 2, a > 305 ? "#e0705f" : a > 260 && a < 290 ? "#3f9a6a" : "#5c4f3e"); }
  const ang = ((zas ? 338 : m === 2 ? 274 : 232) * Math.PI) / 180;
  for (const [px, py] of g.lin([mx, my + 8], [Math.round(mx + Math.cos(ang) * 16), Math.round(my + 8 + Math.sin(ang) * 16)])) g.R(px, py, 2, 2, "#c8323c");
  g.disc(mx, my + 8, 3, N); g.txt("V", mx - 1, my - 4, N);
  // banco de pruebas: la batería (con el valor de la perilla) y el foco como está en la mesa
  const by = F - 20, py = by - 34;
  g.caja(70, by, 56, 6, "#a8743a", "#c9955a", "#7a5026"); for (const x of [74, 118]) g.caja(x, by + 5, 5, 16, "#626a88", "#8a93b8", "#3b4260");
  g.img("arte/herramientas/bateria_12v.png", 82, by - 40, 28, 40);
  g.R(86, by - 23, 20, 11, "#14182b"); g.txt(d.valor, Math.round(96 - g.ancho(d.valor) / 2) + 1, by - 20, "#fff6c0");
  if (m === 2) halo(g, 118, by - 14, 17, "#ffd23f", 0, 0);
  g.caja(112, by - 5, 13, 5, "#c9c5b8", "#eeebe2", "#9a968a"); g.img(`arte/piezas/foco/foco_${d.foco}.png`, 108, by - 25, 21, 21);
  if (!alta) { cable([36, F - 5], [74, F + 3], [50, F - 5], [55, F + 4], NARANJA); cable([124, F + 3], [162, F - 6], [145, F + 4], [148, F - 6], NARANJA); }
  g.R(-W, F + 6, 3 * W, H - F, "#150f28"); g.R(-W, F + 6, 3 * W, 1, "#7a5ab0");
  if (!zas) { cable([63, F - 14], [86, py + 2], [74, F - 34], [80, py - 8], ["#d23b2f", "#ff8a7a"]); cable([134, F - 14], [101, py + 2], [142, py - 2], [112, py - 18], ["#2b2f40", "#8a93b8"]); }
  if (m === 0) { astro(g, AZ, "press", t, 55, F + 3, 1.75); astro(g, RO, "press", t + 250, 142, F + 3, 1.75, { flip: true }); }
  if (m === 1 && !zas) { g.R(-W, F - 3 * H, 3 * W, 4 * H, "rgba(2,3,10,.5)"); astro(g, AZ, "asombro", t, 52, F + 3, 1.75); astro(g, RO, "asombro", t + 250, 145, F + 3, 1.75); }
  if (zas) {
    g.R(-W, F - 3 * H, 3 * W, 4 * H, "rgba(255,60,50,.13)");
    if (quieto || Math.floor(t / 120) % 3) { rayo(g, [[92, py + 4], [80, py - 6], [76, F - 30], [62, F - 24]]); rayo(g, [[96, py + 4], [110, py - 8], [118, F - 36], [136, F - 22]]); }
    chispa(g, 94, py, 2); humo(g, 116, by - 26);
    astro(g, AZ, "electro", t, 52, F, 2); astro(g, RO, "electro", t + 400, 145, F - 3, 2);
    for (const [a, b] of [[64, by + 8], [70, F - 2], [126, by + 12]]) g.R(a!, b!, 2, 2, "#ffd23f");
  }
  if (m === 2) { astro(g, AZ, "celebrate", t, 52, F + 3, 1.75); astro(g, RO, "celebrate", t + 300, 145, F + 3, 1.75); }
  g.ctx.restore(); g.ctx.restore();
  if (m === 1) bocadillo(g, zas ? "¡Chispazo!" : "¿Y la luz?", X(62), Math.max(techo + 2, Math.round(Y(F - 74))), "#ff7a66");
  if (m === 2) bocadillo(g, "¡Encendido!", X(150), Math.max(techo + 2, Math.round(Y(F - 60))), "#79c28d");
}
/** Solo adorno, apagado para no competir con la mesa: bajantes del conducto a las repisas, rótulo, aviso de alta tensión y dos manómetros.
 *  `tubo`: alto del conducto; `B`: repisas; `s`: tamaño de reactor y celdas; `tope`: borde de arriba del medidor grande. */
function paredEnergia(g: Lienzo, tubo: number, B: number, s: number, tope: number) {
  const cima = B - Math.round(74 * s);
  for (const x of [Math.round(4 + 18 * s), Math.round(192 - 15 * s)]) { g.R(x - 3, tubo + 6, 7, cima - tubo - 2, N); g.R(x - 2, tubo + 6, 5, cima - tubo - 2, "#5c4390"); g.R(x - 1, tubo + 6, 1, cima - tubo - 2, "#8d70c4"); for (let y = tubo + 12; y < cima - 6; y += 16) g.R(x - 4, y, 9, 3, "#4a3570"); }
  for (const [x, w] of [[2, Math.round(36 * s) + 4], [190 - Math.round(30 * s) - 2, Math.round(30 * s) + 5]] as [number, number][]) { g.R(x, B, w, 4, N); g.R(x, B + 1, w, 2, "#626a88"); for (const px of [x + 3, x + w - 5]) for (let i = 0; i < 8; i++) g.R(px + (px < 98 ? i : -i), B + 4 + i, 2, 1, "#4a3570"); }
  const banda = tope - tubo - 12; // hueco entre el conducto y el medidor
  if (banda < 15) return;
  const y0 = tubo + 10 + Math.max(0, Math.round((banda - 46) / 2));
  cartel(g, "ENERGÍA", 98, y0 + 1, "#a890d8");
  if (banda >= 46) { // triángulo de peligro con rayo y su rótulo
    const y = y0 + 18;
    for (let i = 0; i < 17; i++) { g.R(98 - i / 2 - 2, y + i, i + 4, 1, N); if (i > 1 && i < 16) g.R(98 - i / 2, y + i, i, 1, "#b08a3a"); }
    for (const [a, b] of [[0, 6], [-1, 7], [-2, 8], [-3, 9], [-2, 10], [-1, 10], [0, 10], [-1, 11], [-2, 12], [-3, 13]]) g.R(98 + a!, y + b!, 2, 1, N);
    g.txt("ALTA TENSIÓN", Math.round(98 - g.ancho("ALTA TENSIÓN") / 2), y + 21, "#b08a3a");
  }
  if (banda >= 30) for (const [x, a] of [[60, 225], [136, 300]] as [number, number][]) { // manómetros
    const y = y0 + 16, r = (a * Math.PI) / 180;
    g.disc(x, y, 9, N); g.disc(x, y, 8, "#626a88"); g.disc(x, y, 6, "#b9b4a8");
    for (const [px, py] of g.lin([x, y], [Math.round(x + Math.cos(r) * 5), Math.round(y + Math.sin(r) * 5)])) g.R(px, py, 1, 1, "#8a2f22");
    g.R(x - 1, tubo + 7, 3, y - tubo - 15, "#4a3570");
  }
}

// ------------------------------------------------------------------ 3. HANGAR: la nave del cliente en un elevador y sus luces
export interface DatosHangar {
  m: Momento;
  /** Fallo sin reventón (brilla poco o no enciende): solo se va la luz. */
  suave: boolean;
  nave: string;
}
export function hangar(g: Lienzo, { H, techo, ancho, t }: Marco, d: DatosHangar) {
  // duelo en pantalla baja: queda una franja de ~45 px; se quita casi todo el suelo y la nave encoge más para verse entera
  const corta = H < 40, F = H - (corta ? 2 : 10), m = d.m, roto = m === 1 && !d.suave;
  g.R(0, 0, W, H, "#2e3b3f");
  for (let x = 0; x < W; x += 39) g.caja(x, -2, 38, F + 2, "#354549", "#4b5f63", "#26343a", "#1c282c");
  g.R(0, F, W, H - F, "#1f2a2e");
  // en pantalla baja el rótulo tapaba la nave: si es angosto, el hangar usa todo el alto a su derecha
  const alLado = F - techo < 40 && ancho < W * 0.6, medio = alLado ? (ancho + W) / 2 : W / 2;
  if (alLado) { const z = Math.max(corta ? 0.28 : 0.36, Math.min(1, F / 80, (W - ancho) / 160)), c = g.ctx; c.save(); c.translate(medio, F); c.scale(z, z); c.translate(-W / 2, -F); } else encoge(g, F, techo, 80);
  const px = 22, pw = 151, py = F - Math.max(92, Math.min(150, F - techo - 34)); // con la escena alta (pintor abierto) crece el ventanal, no la pared
  g.R(px - 5, py - 5, pw + 10, F - py + 5, N); g.R(px - 4, py - 4, pw + 8, F - py + 4, "#8a93b8"); espacio(g, px, py, pw, F - py - 14, false);
  g.disc(px + 22, py + 30, 6, "#c0c7d1"); g.disc(px + 20, py + 28, 2, "#8a93b8");
  franjas(g, px, F - 14, pw, 4); g.R(px, F - 10, pw, 10, "#3f5257");
  // pantalla alta: en la pared que queda sobre las vigas, el muelle y dos focos de trabajo (adorno)
  if (F - techo >= 135 && py - techo >= 26) {
    const y = Math.max(techo + 1, Math.round((techo + py - 8) / 2) - 6);
    cartel(g, "MUELLE 3", W / 2, y, "#8fb8b4");
    for (const x of [34, 160]) { g.R(x, techo, 1, y - techo + 3, "#626a88"); for (let i = 0; i < 6; i++) { g.R(x - 3 - i, y + 3 + i, 7 + 2 * i, 1, N); g.R(x - 2 - i, y + 3 + i, 5 + 2 * i, 1, "#8a7440"); } g.R(x - 4, y + 9, 9, 2, "#ffe9a8"); }
  }
  // vigas y grúa
  g.R(-W, py - 14, 3 * W, 3, "#8a93b8"); g.R(-W, py - 5, 3 * W, 2, "#626a88"); for (let x = 0; x < W; x += 12) for (let i = 0; i < 7; i++) { g.R(x + i, py - 12 + i, 1, 1, "#8a93b8"); g.R(x + 12 - i, py - 12 + i, 1, 1, "#8a93b8"); }
  g.caja(150, py - 4, 12, 8, "#e6b04b", "#f0d08a", "#a86a00"); g.R(155, py + 4, 2, 14, "#c0c7d1"); g.R(152, py + 18, 8, 2, "#e6b04b"); g.R(152, py + 20, 2, 4, "#e6b04b");
  // carro de herramientas
  g.caja(3, F - 22, 22, 18, "#c8553f", "#ff8a7a", "#8a2f22"); for (let j = 0; j < 3; j++) g.R(7, F - 18 + j * 5, 14, 1, "#f2ebdd"); for (const x of [6, 19]) g.disc(x, F - 2, 2, N); g.R(8, F - 27, 2, 5, "#c0c7d1"); g.R(14, F - 25, 8, 3, "#ffd23f");
  // elevador y nave
  const k = 1.25, nw = 96 * k, nh = 46 * k, nx = 33, ny = Math.round(F - 18 - nh);
  g.R(62, F - 20, 6, 20, "#c0c7d1"); g.R(112, F - 20, 6, 20, "#c0c7d1"); for (let i = 0; i < 44; i++) { g.R(68 + i, F - 18 + (i * 14) / 44, 2, 2, "#626a88"); g.R(68 + i, F - 4 - (i * 14) / 44, 2, 2, "#626a88"); }
  g.caja(48, F - 24, 96, 6, "#e6b04b", "#f0d08a", "#a86a00"); g.caja(54, F - 3, 82, 4, "#626a88", "#8a93b8", "#3b4260");
  g.img(d.nave, nx, ny, nw, nh);
  type P = [number, number];
  const faro: P = [nx + nw - 5, Math.round(ny + nh * 0.62)], baliza: P = [Math.round(nx + nw * 0.62), ny + 6], cola: P = [nx + 3, Math.round(ny + nh * 0.52)];
  const luces = (on: boolean) => { for (const [[a, b], c] of [[faro, "#fff6c0"], [baliza, "#ff5a4e"], [cola, "#ffb000"]] as [P, string][]) { if (on) halo(g, a, b, 9, c, 0, 0); g.disc(a, b, 4, N); g.disc(a, b, 3, on ? c : "#3b4260"); if (!on) g.R(a - 1, b - 1, 1, 1, "#8a93b8"); } };
  const haz = ([x, y]: P, x2: number, a: number, col: string) => { const c = g.ctx; c.fillStyle = col; c.beginPath(); c.moveTo(x, y - 2); c.lineTo(x2, y - a); c.lineTo(x2, y + a); c.lineTo(x, y + 2); c.fill(); };
  const panel = () => { g.caja(nx + 82, F - 27, 20, 9, "#1d2440", "#4a5580", N); for (const [i, c] of ["#d23b2f", "#ffd23f", "#4ec96f"].entries()) g.cable(g.cub([nx + 85 + i * 6, F - 25], [nx + 86 + i * 6, F - 16], [faro[0] - 10 + i * 3, F - 20], [faro[0] - 4 + i, faro[1] + 3]), [c, "#fff8"]); };
  if (m === 0) {
    luces(false); panel();
    haz([36, F - 15], faro[0] - 6, 12, "rgba(255,240,180,.20)");
    astro(g, RO, "press", t, 30, F + 2, 1.75); g.caja(36, F - 17, 7, 4, "#c0c7d1", "#fff", "#626a88");
    for (const x of [157, 176]) g.R(x, F - 24, 2, 26, "#c0c7d1"); for (let y = F - 22; y < F; y += 6) g.R(157, y, 21, 2, "#8a93b8");
    astro(g, AZ, "press", t + 300, 167, F - 22, 1.75, { flip: true }); g.R(150, F - 35, 8, 2, "#c0c7d1"); g.R(148, F - 37, 3, 6, "#c0c7d1");
  }
  if (m === 1) {
    panel(); luces(false);
    g.R(-W, F - 3 * H, 3 * W, 4 * H, `rgba(2,3,10,${roto ? 0.8 : 0.6})`);
    if (roto) { lampara(g, 12, F - 60, "#ff5a4e"); chispa(g, faro[0], faro[1], quieto || Math.floor(t / 150) % 2 ? 2 : 1); humo(g, faro[0] + 4, faro[1] - 8, 5); }
    astro(g, RO, roto ? "tiznado" : "asombro", t, 30, F + 2, 1.75); astro(g, AZ, "asombro", t + 250, 166, F + 2, 1.75);
  }
  if (m === 2) {
    haz(faro, W, 18, "rgba(255,246,192,.45)"); haz(cola, 0, 9, "rgba(255,176,0,.30)"); haz(baliza, baliza[0] + 30, 16, "rgba(255,90,78,.14)");
    luces(true);
    for (const [a, b] of [[faro[0] + 4, faro[1] - 14], [nx + 40, ny - 4], [nx + 8, ny + 6]]) { g.R(a! - 3, b!, 7, 1, "#fff6c0"); g.R(a!, b! - 3, 1, 7, "#fff6c0"); }
    astro(g, RO, "celebrate", t, 28, F + 2, 1.75); astro(g, AZ, "celebrate", t + 300, 168, F + 2, 1.75);
  }
  for (let x = 6; x < W; x += 24) g.R(x, F + 4, 14, 2, m === 1 ? "#4a3a18" : "#e6b04b");
  g.ctx.restore();
  if (m === 1) bocadillo(g, roto ? "¿Quién apagó la luz?" : "Qué poca luz…", medio, corta ? 1 : Math.max(techo + 2, F - 72), "#ff7a66");
  if (m === 2) bocadillo(g, "¡Lista para volar!", alLado ? medio : 140, corta ? 1 : Math.max(techo + 2, F - 74), "#79c28d");
}
