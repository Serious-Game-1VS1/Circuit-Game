/**
 * Efectos visuales de los poderes (sobre la nave del jugador) y de las desventajas (sobre la nave de quien la sufre y sobre el marcador del rival).
 * Solo capa visual: todo se dibuja con bloques en UN Graphics que el Taller reutiliza y repinta ~10 veces por segundo (`t` = ms; con
 * prefers-reduced-motion el Taller pasa t = 0 y repinta solo al cambiar el estado). Sin assets ni partículas del motor.
 */
import { PALETA, CSS } from "./paleta";
import type * as Phaser from "phaser";
import type { TipoSabotaje } from "../../spike/src/protocol";
import type { Activas, Mejora } from "./mejoras";

type G = Phaser.GameObjects.Graphics;
export interface Elipse { cx: number; cy: number; rx: number; ry: number }
const VERDE = PALETA.salvia, CIAN = PALETA.cian, HIELO = 0xbfe9ff, ORO = PALETA.ambar, MORADO = 0xb06cff, ACERO = PALETA.niebla, BLANCO = PALETA.marfil;
/** Color del aura de cada poder (el icono del HUD conserva COLOR_MEJORA). */
export const COLOR_AURA: Record<Mejora, number> = { escudo: VERDE, multimetro: CIAN, enfriamiento: HIELO, doble: ORO };

/** Azar barato y estable por (semilla, i): los rayos y cristales no bailan en cada repintado, solo al cambiar la semilla. */
const azar = (n: number, i: number) => { const x = Math.sin(n * 127.1 + i * 311.7) * 43758.5453; return x - Math.floor(x); };
const punto = (e: Elipse, a: number, k = 1): [number, number] => [e.cx + Math.cos(a) * e.rx * k, e.cy + Math.sin(a) * e.ry * k];
const bloque = (g: G, x: number, y: number, s: number, c: number, alfa = 1) => g.fillStyle(c, alfa).fillRect(Math.round(x - s / 2), Math.round(y - s / 2), s, s);

/** Anillo de bloques (pixel art) sobre la elipse; `giro` lo hace correr. */
function anillo(g: G, e: Elipse, c: number, n: number, s: number, alfa: number, giro = 0, k = 1) {
  for (let i = 0; i < n; i++) { const [x, y] = punto(e, giro + (i / n) * Math.PI * 2, k); bloque(g, x, y, s, c, i % 2 ? alfa : alfa * 0.55); }
}

/** Rayo en zigzag de `largo` px desde (x, y) hacia el ángulo `a`. */
export function rayo(g: G, x: number, y: number, a: number, largo: number, c: number, semilla = 0, grosor = 2) {
  const dx = Math.cos(a), dy = Math.sin(a), pasos = 4;
  g.lineStyle(grosor, c, 1).beginPath().moveTo(x, y);
  for (let i = 1; i <= pasos; i++) { const d = (i / pasos) * largo, lado = (i % 2 ? 1 : -1) * (3 + azar(semilla, i) * 3) * (i < pasos ? 1 : 0); g.lineTo(x + dx * d - dy * lado, y + dy * d + dx * lado); }
  g.strokePath();
}

/** Copo/cristal de escarcha de radio `r`. */
function copo(g: G, x: number, y: number, r: number, c: number, alfa = 1) {
  g.fillStyle(c, alfa).fillRect(Math.round(x - r), Math.round(y - 1), r * 2, 2).fillRect(Math.round(x - 1), Math.round(y - r), 2, r * 2);
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) g.fillRect(Math.round(x + sx * r * 0.6 - 1), Math.round(y + sy * r * 0.6 - 1), 2, 2);
}

/** Destello de 4 puntas. */
function destello(g: G, x: number, y: number, r: number, c: number, alfa = 1) {
  g.fillStyle(c, alfa).fillRect(x - r, y - 1, r * 2, 2).fillRect(x - 1, y - r, 2, r * 2);
}

/** Cadena de eslabones entre dos puntos. */
function cadena(g: G, x1: number, y1: number, x2: number, y2: number, c = ACERO) {
  const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 9));
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x1 + ((x2 - x1) * i) / n), y = Math.round(y1 + ((y2 - y1) * i) / n);
    if (i % 2) g.fillStyle(c, 1).fillRect(x - 4, y - 1, 8, 3);
    else g.lineStyle(2, c, 1).strokeRect(x - 3, y - 4, 6, 8);
  }
}

/** Nubecitas de humo morado. */
function humoMorado(g: G, x: number, y: number, w: number, h: number, t: number, n: number) {
  for (let i = 0; i < n; i++) {
    const r = 5 + azar(7, i) * (h / 2 - 3), px = x + azar(3, i) * w + Math.sin(t / 700 + i) * 4, py = y + azar(5, i) * h - (((t / 60) + i * 9) % 10);
    g.fillStyle(i % 2 ? MORADO : 0x7a3fd0, 0.45).fillCircle(px, py, r);
  }
}

/** Glifo pequeño (≈ 10 px) de un poder o de una desventaja, centrado en (x, y): para el marcador del rival. */
export function glifo(g: G, id: Mejora | TipoSabotaje, x: number, y: number, deSabotaje = false) {
  if (deSabotaje) {
    if (id === "enfriamiento") return void cadena(g, x - 6, y, x + 6, y); // enfriamiento largo: encadenado
    if (id === "humo") { g.fillStyle(MORADO, 0.95).fillCircle(x - 3, y + 1, 4).fillCircle(x + 3, y, 5).fillCircle(x, y - 3, 4); return; }
    g.fillStyle(MORADO, 1).fillRect(x - 3, y - 5, 6, 2).fillRect(x + 1, y - 3, 2, 3).fillRect(x - 1, y, 2, 2).fillRect(x - 1, y + 4, 2, 2); // sin pista: «?»
    return;
  }
  if (id === "escudo") { g.lineStyle(2, VERDE, 1).strokeCircle(x, y, 5); g.fillStyle(VERDE, 0.35).fillCircle(x, y, 4); }
  else if (id === "multimetro") rayo(g, x + 2, y - 6, Math.PI / 2 + 0.3, 12, CIAN, 1);
  else if (id === "enfriamiento") copo(g, x, y, 5, HIELO);
  else { g.fillStyle(ORO, 1).fillRect(x - 5, y - 1, 10, 2).fillRect(x - 1, y - 5, 2, 10); }
}

/**
 * Efectos sobre la nave propia: uno por poder activo (se suman sin taparse) y la desventaja que sufres.
 * Escudo = burbuja verde con brillo; Multímetro rápido = aura y rayos cian; Enfriamiento corto = aura hielo con escarcha; Doble puntos = halo dorado.
 * Desventaja: enfriamiento largo = escarcha pesada y cadenas; sin pista = humo morado con «?» (el humo ya tiene su propia nube).
 */
export function pintarNave(g: G, e: Elipse, a: Activas, sab: TipoSabotaje | undefined, t: number) {
  g.clear();
  const pulso = 0.5 + 0.5 * Math.sin(t / 380), giro = t / 2600;
  if (a.doble) { // halo dorado por fuera
    anillo(g, e, ORO, 36, 4, 0.55 + 0.35 * pulso, -giro, 1.2);
    for (let i = 0; i < 4; i++) { const [x, y] = punto(e, giro * 2 + (i * Math.PI) / 2, 1.2); destello(g, Math.round(x), Math.round(y), 5, BLANCO, 0.9); }
  }
  if (a.enfriamiento) { // aura azul hielo y escarcha en el borde
    g.fillStyle(HIELO, 0.08 + 0.04 * pulso).fillEllipse(e.cx, e.cy, e.rx * 2.1, e.ry * 2.1);
    anillo(g, e, HIELO, 30, 3, 0.75, giro * 0.5, 1.06);
    for (let i = 0; i < 7; i++) { const [x, y] = punto(e, 0.4 + (i / 7) * Math.PI * 2, 0.98); copo(g, x, y, 4 + (i % 2) * 2, i % 2 ? BLANCO : HIELO, 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(t / 300 + i * 1.7))); }
  }
  if (a.multimetro) { // aura eléctrica: anillo tenue y 4 rayos que saltan a otro sitio cada 220 ms
    anillo(g, e, CIAN, 34, 3, 0.65 + 0.3 * pulso, -giro, 1.04);
    const n = Math.floor(t / 220);
    for (let i = 0; i < 5; i++) { const ang = azar(n, i) * Math.PI * 2, [x, y] = punto(e, ang, 0.9); rayo(g, x, y, ang + (azar(n, i + 9) - 0.5), 20 + azar(n, i + 4) * 12, i % 2 ? BLANCO : CIAN, n + i); }
  }
  if (a.escudo) { // burbuja de energía: relleno tenue, doble borde que late y brillo arriba a la izquierda
    g.fillStyle(VERDE, 0.18 + 0.06 * pulso).fillEllipse(e.cx, e.cy, e.rx * 2.24, e.ry * 2.24);
    g.lineStyle(3, VERDE, 0.65 + 0.35 * pulso).strokeEllipse(e.cx, e.cy, e.rx * 2.24, e.ry * 2.24);
    anillo(g, e, 0xc9ffd6, 44, 3, 0.9, giro, 1.12);
    for (let i = 0; i < 6; i++) { const [x, y] = punto(e, Math.PI * 1.08 + i * 0.07, 0.93); bloque(g, x, y, i === 0 || i === 5 ? 2 : 4, BLANCO, 0.85); } // brillo
    const [bx, by] = punto(e, giro * 3, 1.12); destello(g, Math.round(bx), Math.round(by), 6, BLANCO, 0.95);
  }
  if (sab === "enfriamiento") { // escarcha pesada y cadenas
    g.fillStyle(0x3d6fb0, 0.28).fillEllipse(e.cx, e.cy, e.rx * 2, e.ry * 2);
    for (let i = 0; i < 9; i++) { const [x, y] = punto(e, (i / 9) * Math.PI * 2, 0.55 + azar(1, i) * 0.4); copo(g, x, y, 5, 0xdff3ff, 0.9); }
    cadena(g, e.cx - e.rx, e.cy - e.ry * 0.7, e.cx + e.rx, e.cy + e.ry * 0.7);
    cadena(g, e.cx - e.rx, e.cy + e.ry * 0.7, e.cx + e.rx, e.cy - e.ry * 0.7);
  } else if (sab === "sin-pista") {
    humoMorado(g, e.cx - e.rx, e.cy - e.ry, e.rx * 2, e.ry * 2, t, 9);
  }
}

/** Rayo y marco cian sobre el multímetro (Multímetro rápido) y destello junto al reloj del pod (Enfriamiento corto). */
export function pintarHerramientas(g: G, a: Activas, multi: { x: number; y: number; w: number; h: number } | null, reloj: { x: number; y: number }, t: number) {
  const pulso = 0.5 + 0.5 * Math.sin(t / 300);
  if (a.multimetro && multi) {
    g.lineStyle(2, CIAN, 0.45 + 0.5 * pulso).strokeRect(multi.x - multi.w / 2, multi.y - multi.h / 2, multi.w, multi.h);
    const n = Math.floor(t / 260), x = multi.x + multi.w / 2 - 14, y = multi.y - multi.h / 2 - 8;
    rayo(g, x, y, Math.PI / 2 + 0.25, 22, PALETA.ambarClaro, n, 3); rayo(g, x, y, Math.PI / 2 + 0.25, 22, BLANCO, n, 1);
  }
  if (a.enfriamiento) { destello(g, reloj.x, reloj.y, 4 + Math.round(3 * pulso), BLANCO, 0.6 + 0.4 * pulso); copo(g, reloj.x + 12, reloj.y + 9, 3, HIELO, 0.9); }
}

/**
 * Marcador del rival (rectángulo del HUD): su poder activo (marco del color del aura y glifo) y la desventaja que le aplicaste
 * (cadenas / humo morado / «?» sobre el marcador, que late).
 */
export function pintarRival(g: G, r: { x: number; y: number; w: number; h: number }, mejora: Mejora | undefined, sab: TipoSabotaje | undefined, t: number) {
  g.clear();
  const pulso = 0.5 + 0.5 * Math.sin(t / 250), gx = r.x + r.w - 8, gy = r.y + r.h - 8;
  if (mejora) {
    g.lineStyle(2, COLOR_AURA[mejora], 0.6 + 0.4 * pulso).strokeRect(r.x, r.y, r.w, r.h);
    glifo(g, mejora, sab ? gx - 18 : gx, gy);
  }
  if (!sab) return;
  g.fillStyle(sab === "enfriamiento" ? 0x3d6fb0 : MORADO, 0.2 + 0.15 * pulso).fillRect(r.x, r.y, r.w, r.h);
  if (sab === "enfriamiento") { cadena(g, r.x, r.y + 2, r.x + r.w, r.y + 2); cadena(g, r.x, r.y + r.h - 2, r.x + r.w - 20, r.y + r.h - 2); copo(g, r.x + 4, r.y + r.h / 2, 4, 0xdff3ff); }
  else humoMorado(g, r.x, r.y + 4, r.w - 20, r.h - 8, t, sab === "humo" ? 7 : 3);
  glifo(g, sab, gx, gy, true);
}
