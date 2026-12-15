/**
 * Pixel-art de la compuerta Novato con el estilo del banco de voltaje (bancoPx.ts): borde oscuro, luz arriba y a la izquierda, sombra abajo
 * y a la derecha. 1 píxel de arte = 2 unidades de la escena (viewBox 336×336 → 168×168). Aquí solo se dibuja: cada dibujo sale como PNG
 * (data URL) para un <image> del SVG, y los cables como cuadrados en un <path>. Bornes, zonas táctiles y reglas siguen en compuerta.ts.
 */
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
const TINTA = "#05070f";

/** Fondo fijo: sala con la puerta (hueco según `fondo`), protoboard, power bank de 5 V y el cuerpo de cada pulsador (`cen`: centros en unidades). */
export const fondoPx = (fondo: string, cen: readonly (readonly number[])[]) => sprite(`fondo${fondo}${cen.length}`, 168, 168, (g) => {
  const { R } = g;
  // sala: paneles con remaches y suelo
  R(0, 0, 168, 62, TINTA); R(1, 1, 166, 60, "#1b2140");
  for (let i = 0; i < 7; i++) { const x = 1 + 24 * i; g.caja(x, 3, 22, 49, "#232b52", "#2f3970", "#171c38", "#12162c"); for (const [a, b] of [[2, 2], [19, 2], [2, 46], [19, 46]]) R(x + a!, 3 + b!, 1, 1, "#4a5580"); }
  R(1, 56, 166, 5, "#2d3866"); R(1, 56, 166, 1, "#4a5580"); R(1, 60, 166, 1, "#1d2547");
  // marco de la puerta y lo que se ve al abrir
  g.caja(66, 5, 48, 51, "#4a5580", "#8a93b8", "#2d3866"); R(69, 8, 42, 48, TINTA);
  if (fondo === "espacio") R(70, 9, 40, 47, "#03040a");
  else if (fondo === "capsula") { // cápsula de escape: flecha de salida
    R(70, 9, 40, 47, "#163826"); R(73, 30, 34, 20, "#24583b"); R(73, 30, 34, 1, "#2f7a50");
    R(80, 21, 15, 2, "#6fd39a"); for (let i = 1; i < 5; i++) { R(95 - i, 21 - i, 2, 1, "#6fd39a"); R(95 - i, 22 + i, 2, 1, "#6fd39a"); }
  } else { // cabina: pantalla y consola
    R(70, 9, 40, 47, "#10264a"); g.caja(74, 15, 32, 13, "#2f6bd6", "#6f9cf0", "#2a55a8");
    [4, 3, 2, 1, 2, 3, 2, 1, 0, 1, 2, 3, 4, 3, 2, 1, 0, 1, 2, 3, 2, 1, 2, 3, 2, 1, 2, 2].forEach((v, i) => R(76 + i, 18 + v, 1, 2, "#bfe0ff"));
    R(76, 36, 28, 5, "#1d3a6a"); R(76, 36, 28, 1, "#2f5596"); R(79, 38, 2, 1, "#6fd39a"); R(84, 38, 2, 1, "#ffcf3d"); R(89, 38, 2, 1, "#ff5a4e");
  }
  g.disc(150, 43, 8, "#03040a"); // cielo del ojo de buey (su aro va encima: aroPx)
  // protoboard: líneas + y −, canal y agujeros hundidos
  g.caja(0, 65, 168, 103, "#e9e4d6", "#fbf8ef", "#c9c2b0", "#14182b");
  R(34, 68, 80, 1, "#d8433a"); R(34, 73, 80, 1, "#3a6fd1"); g.txt("+", 29, 66, "#d8433a"); g.txt("-", 29, 71, "#3a6fd1");
  R(84, 77, 4, 82, "#cfc8b6"); R(84, 77, 1, 82, "#b3ab97");
  const hoyo = (x: number, y: number) => { R(x, y, 2, 2, "#4a463d"); R(x, y, 1, 1, "#2b2822"); };
  for (let x = 36; x <= 146; x += 5) { if (x <= 110) hoyo(x, 70); if (x < 83 || x > 88) for (let y = 80; y <= 156; y += 5) hoyo(x, y); }
  for (const [x, y] of [[5, 70], [163, 69], [5, 163], [163, 163]]) { g.disc(x!, y!, 3, "#6f6a5c"); g.disc(x!, y!, 2, "#c0c7d1"); R(x! - 1, y!, 3, 1, "#4a463d"); }
  g.txt("220Ω", 117, 66, "#14182b", 2);
  // power bank: + arriba y − abajo, 4 LED (los encendidos son del SVG), «5V» y la boca USB
  g.sombra(5, 79, 24, 63);
  g.caja(13, 75, 8, 5, "#d8342b", "#ff8a7a", "#8a2d27"); g.caja(13, 139, 8, 5, "#2f62c9", "#6f9cf0", "#234a99");
  g.caja(5, 79, 24, 63, "#e4e9f4", "#ffffff", "#aab3c8");
  R(8, 82, 18, 10, "#d8342b"); R(8, 82, 18, 1, "#ff8a7a"); R(14, 86, 6, 2, "#fff"); R(16, 84, 2, 6, "#fff");
  R(8, 94, 18, 6, "#1d2440"); for (let i = 0; i < 4; i++) R(9 + 4 * i, 95, 3, 4, "#14391f");
  R(8, 102, 18, 14, "#14182b"); R(8, 102, 18, 1, TINTA); g.txt("5V", 10, 104, "#ffcf5c", 2);
  g.caja(8, 119, 18, 9, "#3b4260", "#5a6390", "#252a40"); R(10, 121, 14, 5, TINTA); R(11, 123, 12, 1, "#d9c27a");
  R(8, 130, 18, 9, "#2f62c9"); R(8, 130, 18, 1, "#6f9cf0"); R(14, 134, 6, 2, "#fff");
  for (const [cx, cy] of cen) { // pulsador: caja negra con sus 4 patas
    const x = cx! / 2, y = cy! / 2;
    g.sombra(x - 12, y - 12, 24, 24); g.caja(x - 12, y - 12, 24, 24, "#2a2f45", "#4a5580", "#1a1d2b");
    for (const [a, b] of [[-10, -10], [8, -10], [-10, 8], [8, 8]]) R(x + a!, y + b!, 2, 2, "#c0c7d1");
  }
});
/** Aro del ojo de buey (21×21), hueco por dentro: tapa el borde del recorte redondo. */
export const aroPx = () => sprite("aro", 21, 21, (g) => {
  g.disc(10, 10, 10, TINTA); g.disc(10, 10, 9, "#4a5580"); g.R(6, 2, 6, 1, "#8a93b8"); g.R(2, 7, 1, 4, "#8a93b8"); g.disc(10, 10, 7, TINTA);
  g.ctx.globalCompositeOperation = "destination-out"; g.disc(10, 10, 6, "#000"); g.ctx.globalCompositeOperation = "source-over";
});
/** Hoja de la puerta (20×47) con la franja de aviso en el canto que cierra. */
export const hojaPx = (izq: boolean) => sprite("hoja" + izq, 20, 47, (g) => {
  g.caja(0, 0, 20, 47, "#8a93b8", "#c0c7d8", "#5a6390");
  const p = izq ? 3 : 8; g.R(p, 8, 9, 31, "#7c86ad"); g.R(p, 8, 9, 1, "#5a6390"); g.R(p, 38, 9, 1, "#c0c7d8");
  for (let y = 1; y < 46; y += 4) g.R(izq ? 15 : 2, y, 3, Math.min(4, 46 - y), (y >> 2) % 2 ? "#14182b" : "#ffcf5c");
});
/** Tapa redonda del pulsador (17×17) con su letra. */
export const tapaPx = (letra: string, color: string) => sprite("tapa" + letra, 17, 17, (g) => {
  g.disc(8, 8, 8, TINTA); g.disc(8, 8, 7, color); g.disc(8, 8, 7, "rgba(5,7,15,.35)"); g.disc(7, 7, 6, color);
  g.R(4, 3, 3, 1, "#ffffffaa"); g.R(3, 4, 1, 3, "#ffffffaa"); g.txt(letra, 5, 3, "#14182b", 2);
});
/** Borne (13×13): clavija metálica; amarilla si está elegido; el + de la pila lleva un aro rojo. */
export const bornePx = (elegido: boolean, mas: boolean) => sprite(`borne${elegido}${mas}`, 13, 13, (g) => {
  if (mas) { g.disc(6, 6, 6, TINTA); g.disc(6, 6, 5, "#ff5a4e"); }
  g.disc(6, 6, 4, TINTA); g.disc(6, 6, 3, elegido ? "#ffcf3d" : "#d8dbe6"); g.R(4, 4, 2, 1, "#fff"); g.R(5, 5, 3, 3, TINTA);
});
/** Resplandor del LED encendido (21×21). */
export const haloPx = () => sprite("halo", 21, 21, (g) => { g.disc(10, 10, 10, "rgba(255,90,78,.2)"); g.disc(10, 10, 7, "rgba(255,90,78,.3)"); });
/** Caja de carga de la esclusa (9×9). */
export const cajaPx = () => sprite("caja", 9, 9, (g) => { g.caja(0, 0, 9, 9, "#a8743a", "#c9955a", "#7a5026"); for (let i = 2; i < 7; i++) { g.R(i, i, 1, 1, "#6b4520"); g.R(8 - i, i, 1, 1, "#6b4520"); } });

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
