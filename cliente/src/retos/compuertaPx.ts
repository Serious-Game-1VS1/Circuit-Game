/**
 * Pixel-art de la compuerta Novato con el estilo del banco de voltaje (bancoPx.ts): borde oscuro, luz arriba y a la izquierda, sombra abajo
 * y a la derecha. 1 píxel de arte = 2 unidades de la escena (la placa: viewBox 0 146 336 190). Aquí solo se dibuja: cada dibujo sale como PNG
 * (data URL) para un <image> del SVG, y los cables como cuadrados en un <path>. Bornes, zonas táctiles y reglas siguen en compuerta.ts.
 */
import { RAMPAS } from "../paleta";
import { lienzo, type Lienzo } from "./bancoPx";

const MEM = new Map<string, string>();
/** PNG de un dibujo de w×h píxeles de arte (en caché por `clave`); "" si no hay canvas (pruebas sin DOM). */
export function sprite(clave: string, w: number, h: number, pinta: (g: Lienzo) => void): string {
  let u = MEM.get(clave);
  if (u === undefined) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const ctx = c.getContext("2d");
    if (ctx) pinta(lienzo(ctx));
    MEM.set(clave, (u = ctx ? c.toDataURL() : ""));
  }
  return u;
}
const TINTA = "#05070f", { placa: P, casco: C, led: L, ui: U } = RAMPAS;

/** Tonos de una placa con relieve: borde, cara, 2 luces (arriba), 2 sombras (abajo) y tramado. Clara = protoboard; oscura = la de Técnico y Maestro. */
export const PLACA_CLARA = ["#14182b", P.luz, P.brillo, "#fbf8ef", P.medio, P.penumbra, "#ddd5c2"], PLACA_OSCURA = [TINTA, "#141a33", C.medio, C.penumbra, C.sombra, TINTA, C.penumbra];
/** Placa con relieve (boceto M1): bisel de 2 px con la luz arriba y a la izquierda, y tramado suave en el tercio inferior. Mismas medidas que la `caja` plana. */
export function relieve(g: Lienzo, x: number, y: number, w: number, h: number, [borde, cara, l1, l2, s1, s2, trama]: readonly string[]) {
  const { R } = g;
  R(x, y, w, h, borde!); R(x + 1, y + 1, w - 2, h - 2, cara!);
  for (let j = y + Math.round(h * 0.62); j < y + h - 3; j++) for (let i = x + 2; i < x + w - 2; i++) if ((i + 2 * j) % 5 === 0) R(i, j, 1, 1, trama!);
  R(x + 1, y + 1, w - 2, 1, l1!); R(x + 1, y + 2, w - 2, 1, l2!); R(x + 1, y + 1, 1, h - 2, l2!);
  R(x + 1, y + h - 3, w - 2, 1, s1!); R(x + 1, y + h - 2, w - 2, 1, s2!); R(x + w - 2, y + 1, 1, h - 2, s1!);
}
/** Agujero hundido de 2×2: oscuro arriba y un labio claro debajo. */
export const hoyoPx = (g: Lienzo, x: number, y: number, fondo = "#3a352c", arriba = "#1e1b16", labio: string = P.brillo) => { g.R(x, y, 2, 2, fondo); g.R(x, y, 2, 1, arriba); g.R(x, y + 2, 2, 1, labio); };

/** Fondo fijo de la placa (Novato recortado a viewBox 0 146 336 190: sin sala): protoboard, power bank de 5 V y el cuerpo de cada pulsador (`cen`: centros en unidades).
 *  Se dibuja con las coordenadas de arte de la escena entera (1 px = 2 unidades) y el lienzo sube 73 px: la imagen empieza en y = 146. */
export const fondoPx = (cen: readonly (readonly number[])[]) => sprite(`placa${cen.length}`, 168, 95, (g) => {
  const { R } = g;
  g.ctx.translate(0, -73);
  // protoboard: canal y agujeros hundidos
  relieve(g, 0, 73, 168, 95, PLACA_CLARA);
  R(84, 77, 4, 82, P.medio); R(84, 77, 1, 82, P.penumbra);
  for (let x = 36; x <= 146; x += 5) if (x < 83 || x > 88) for (let y = 80; y <= 156; y += 5) hoyoPx(g, x, y);
  for (const [x, y] of [[5, 77], [163, 77], [5, 163], [163, 163]]) { g.disc(x!, y!, 3, "#6f6a5c"); g.disc(x!, y!, 2, "#c0c7d1"); R(x! - 1, y!, 3, 1, "#4a463d"); }
  R(34, 76, 80, 1, L.medio); R(34, 81, 80, 1, "#3a6fd1"); g.txt("+", 29, 74, L.medio); g.txt("-", 29, 79, "#3a6fd1"); // líneas de alimentación
  g.txt("220Ω", 117, 74, "#14182b", 2);
  // power bank (13 px más abajo que en la escena entera, para que su + quede bajo el borne P): + arriba y − abajo, 4 LED (los encendidos son del SVG), «5V» y la boca USB
  const o = 13;
  g.sombra(5, 79 + o, 24, 63);
  g.caja(13, 75 + o, 8, 5, L.medio, L.luz, L.penumbra); g.caja(13, 139 + o, 8, 5, "#2f62c9", "#6f9cf0", "#234a99");
  g.caja(5, 79 + o, 24, 63, "#e4e9f4", "#ffffff", "#aab3c8");
  R(8, 82 + o, 18, 10, L.medio); R(8, 82 + o, 18, 1, L.luz); R(14, 86 + o, 6, 2, "#fff"); R(16, 84 + o, 2, 6, "#fff");
  R(8, 94 + o, 18, 6, "#1d2440"); for (let i = 0; i < 4; i++) R(9 + 4 * i, 95 + o, 3, 4, "#14391f");
  R(8, 102 + o, 18, 14, "#14182b"); R(8, 102 + o, 18, 1, TINTA); g.txt("5V", 10, 104 + o, U.luz, 2);
  g.caja(8, 119 + o, 18, 9, "#3b4260", "#5a6390", "#252a40"); R(10, 121 + o, 14, 5, TINTA); R(11, 123 + o, 12, 1, "#d9c27a");
  R(8, 130 + o, 18, 9, "#2f62c9"); R(8, 130 + o, 18, 1, "#6f9cf0"); R(14, 134 + o, 6, 2, "#fff");
  for (const [cx, cy] of cen) { // pulsador: caja negra con sus 4 patas
    const x = cx! / 2, y = cy! / 2;
    g.sombra(x - 12, y - 12, 24, 24); g.caja(x - 12, y - 12, 24, 24, "#2a2f45", C.luz, "#1a1d2b");
    for (const [a, b] of [[-10, -10], [8, -10], [-10, 8], [8, 8]]) R(x + a!, y + b!, 2, 2, "#c0c7d1");
  }
});
/** Tapa redonda del pulsador (17×17) con su letra. */
export const tapaPx = (letra: string, color: string) => sprite("tapa" + letra, 17, 17, (g) => {
  g.disc(8, 8, 8, TINTA); g.disc(8, 8, 7, color); g.disc(8, 8, 7, "rgba(5,7,15,.35)"); g.disc(7, 7, 6, color);
  g.R(4, 3, 3, 1, "#ffffffaa"); g.R(3, 4, 1, 3, "#ffffffaa"); g.txt(letra, 5, 3, "#14182b", 2);
});
/** Borne (13×13): clavija metálica; amarilla si está elegido; el + de la pila lleva un aro rojo. */
export const bornePx = (elegido: boolean, mas: boolean) => sprite(`borne${elegido}${mas}`, 13, 13, (g) => {
  if (mas) { g.disc(6, 6, 6, TINTA); g.disc(6, 6, 5, L.luz); }
  g.disc(6, 6, 4, TINTA); g.disc(6, 6, 3, elegido ? U.luz : "#d8dbe6"); g.R(4, 4, 2, 1, "#fff"); g.R(5, 5, 3, 3, TINTA);
});
/**
 * Resplandor del LED que ilumina la placa (boceto M2), centrado en (x, y) y de radio 2·`p` unidades: núcleo liso y dos anillos tramados (el de
 * fuera, `palido`: la mancha de luz sobre la placa). Son 2 fotogramas con el tramado cambiado que el CSS turna (.hf0/.hf1 en retos.css): sin JS por cuadro.
 */
export const haloPx = (x: number, y: number, p: number, color: string = L.luz, palido: string = L.brillo) => [0, 1].map((f) => `<image class="hf${f}" href="${sprite(`halo${p}${color}${palido}${f}`, 2 * p + 1, 2 * p + 1, (g) => {
  for (let b = -p; b <= p; b++) for (let a = -p; a <= p; a++) {
    const d = Math.hypot(a, b) / p, par = (a + b + f) & 1;
    if (d <= 0.5) g.R(p + a, p + b, 1, 1, color); else if (d <= 0.72 ? !par : d <= 1 && par) g.R(p + a, p + b, 1, 1, d <= 0.72 ? color : palido);
  }
})}" x="${x - 2 * p - 1}" y="${y - 2 * p - 1}" width="${4 * p + 2}" height="${4 * p + 2}"/>`).join("");

// ------------------------------------------------------------------ cables: cuadrados en la rejilla de 2 unidades
/** Puntos de un trazo ajustados a la rejilla (pares) y sin repetir seguidos. */
export function rejilla(muestras: Iterable<readonly number[]>): number[][] {
  const o: number[][] = [];
  for (const [x, y] of muestras) { const a = Math.round(x! / 2) * 2, b = Math.round(y! / 2) * 2, u = o.at(-1); if (!u || u[0] !== a || u[1] !== b) o.push([a, b]); }
  return o;
}
/** `d` de un <path>: un cuadrado de lado `l` por punto, corrido `c` desde su centro; `cual` elige los puntos. */
export const cuadros = (pts: readonly number[][], c: number, l: number, cual: (i: number) => boolean = () => true) =>
  pts.map(([x, y], i) => (cual(i) ? `M${x! + c} ${y! + c}h${l}v${l}h${-l}z` : "")).join("");
/** Trazo de puntos amarillos (la guía al arrastrar y el primer cable sugerido). */
export const guiaPx = (pts: readonly number[][]) => cuadros(pts, -2, 4, (i) => i % 6 < 3);
/**
 * Cable como en bancoPx: borde oscuro, alma de color y un brillo. `est`: "corre" = rayas de corriente que avanzan de un extremo al otro
 * (4 fases que se turnan por CSS), "tension" = puntos naranjas (hay voltaje, pero no pasa corriente). `brilla`: contorno que late.
 */
export function cablePx(pts: readonly number[][], color: string, est: string, brilla = false): string {
  const p = (cl: string, d: string, mas = "") => `<path class="${cl}" d="${d}"${mas}/>`;
  return (brilla ? p("cpx late", cuadros(pts, -6, 12)) : "") + p("cpx", cuadros(pts, -4, 8), ` fill="#0b0d16"`) + p("cpx", cuadros(pts, -2, 4), ` fill="${color}"`) + p("cpx", cuadros(pts, -2, 2), ` fill="#fff" opacity=".45"`)
    + (est === "corre" ? [0, 1, 2, 3].map((f) => p(`cpx fase f${f}`, cuadros(pts, -2, 4, (i) => Math.floor((i % 24) / 6) === f))).join("")
      : est === "tension" ? p("cpx", cuadros(pts, -2, 4, (i) => i % 8 === 4), ` fill="#ff9b3d"`) : "");
}
