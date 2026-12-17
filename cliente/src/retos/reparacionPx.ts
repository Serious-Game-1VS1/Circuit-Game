/**
 * Pixel-art del tablero de «reparacion» (Novato y Técnico) con el estilo de bancoPx.ts y compuertaPx.ts: borde oscuro, luz arriba y a la
 * izquierda. 1 píxel de arte = 2 unidades de la escena (viewBox 336×300 → 168×150). Aquí solo se dibuja (cada pieza, un PNG en caché para
 * un <image>; los cables, cuadrados); huecos, zonas táctiles y reglas siguen en reparacion.ts y reparacionTecnico.ts, con sus medidas.
 */
import { RAMPAS } from "../paleta";
import { cablePx, cuadros, haloPx, hoyoPx, PLACA_CLARA, relieve, sprite, tapaPx } from "./compuertaPx";
import { COLORES, type Bandas } from "./dibujo";

type P2 = readonly [number, number];
const TINTA = "#05070f", BORDE = "#0b0d16";
/** Rótulos sobre la protoboard clara. */
export const TXT = "#14182b";
const img = (href: string, x: number, y: number, w: number, h: number, mas = "") => `<image href="${href}" x="${x}" y="${y}" width="${w}" height="${h}"${mas}/>`;

/** Fondo fijo: pared de la sala con la mesa de la PC y la protoboard (bandas de + y −, agujeros hundidos). */
export const fondoSvg = () => img(sprite("repFondo", 168, 150, (g) => {
  const { R } = g;
  R(0, 0, 168, 48, TINTA); R(1, 1, 166, 46, RAMPAS.casco.penumbra);
  for (let i = 0; i < 7; i++) { const x = 1 + 24 * i; g.caja(x, 3, 22, 36, "#232b52", RAMPAS.casco.medio, "#171c38", "#12162c"); for (const [a, b] of [[2, 2], [19, 2], [2, 33], [19, 33]]) R(x + a!, 3 + b!, 1, 1, RAMPAS.casco.luz); }
  R(1, 41, 166, 6, "#2d3866"); R(1, 41, 166, 1, RAMPAS.casco.luz); R(1, 46, 166, 1, "#1d2547");
  relieve(g, 0, 48, 168, 102, PLACA_CLARA); // boceto M1: bisel, tramado y agujeros hundidos (suaves: encima van rótulos y piezas)
  R(13, 74, 152, 9, "#f1d5cf"); R(13, 74, 152, 1, "#e0645a"); R(13, 141, 152, 7, "#d3dcef"); R(13, 141, 152, 1, "#5a7ad8"); // líneas de + y −: banda y su raya de serigrafía
  for (let x = 21; x < 165; x += 6) for (let y = 89; y < 138; y += 6) hoyoPx(g, x, y, RAMPAS.placa.penumbra, "#6f6a5c");
  for (const [x, y] of [[163, 53], [5, 53]]) { g.disc(x!, y!, 2, "#6f6a5c"); g.disc(x!, y!, 1, "#c0c7d1"); }
}), 0, 0, 336, 300);

/** Resistencia tumbada (46×22) centrada en (x, y): 1.ª franja a la izquierda, tolerancia dorada a la derecha; sin pintar, franjas en blanco con filo. */
export const resisSvg = (x: number, y: number, b: Bandas) => `<g transform="translate(${x} ${y})">${img(sprite("repR" + b.join(), 23, 11, (g) => {
  const { R } = g;
  for (const [c, d] of [["#6d5433", 0], ["#d9b77f", 1]] as const) { R(2 + d, d, 19 - 2 * d, 11 - 2 * d, c); R(1 + d, 1 + d, 21 - 2 * d, 9 - 2 * d, c); R(d, 2 + d, 23 - 2 * d, 7 - 2 * d, c); }
  R(3, 1, 17, 1, "#f3ddb2"); R(3, 9, 17, 1, "#b08a58");
  b.forEach((c, k) => {
    const bx = 4 + 4 * k;
    if (c === null) { R(bx, 1, 3, 9, "#fbf1dc"); R(bx, 1, 3, 1, "#5a4322"); R(bx, 9, 3, 1, "#5a4322"); }
    else { R(bx, 1, 3, 9, COLORES[c]![1]); R(bx, 1, 1, 9, "#ffffff33"); }
  });
  R(18, 1, 2, 9, "#d4a017"); R(18, 1, 1, 9, "#ffe27a");
}), -23, -11, 46, 22)}</g>`;

/** Electrolítico de pie (24×44) centrado en (x, y): la franja clara con «−» marca la pata negativa (abajo si `ok`); `carga` 0-1 llena su barra; `malo` = hinchado. */
export function capSvg(x: number, y: number, ok: boolean, carga = 0, malo = false) {
  const h = Math.round(13 * Math.min(1, Math.max(0, carga)));
  return `<g transform="translate(${x} ${y})">${img(sprite(`repC${ok}${h}${malo}`, 14, 22, (g) => {
    const { R } = g;
    if (malo) R(0, 6, 14, 10, "#0d1e45");
    g.caja(1, 0, 12, 22, malo ? "#3a3f55" : "#2f62c9", malo ? "#4a5070" : "#6f9cf0", malo ? "#2a2e40" : "#234a99", "#0d1e45");
    if (malo) R(1, 7, 12, 8, "#3a3f55");
    R(2, ok ? 16 : 1, 10, 5, "#c9d4ea"); R(4, ok ? 18 : 3, 6, 2, "#0d1e45");
    g.txt("+", 4, ok ? 2 : 10, "#c9d4ea", 2);
    if (h) R(10, (ok ? 15 : 21) - h, 2, h, "#ffe27a");
  }), -14, -22, 28, 44)}</g>`;
}

/** Transistor TO-92 de lado con sus patas en `c` y 18 y 36 más abajo: bien puesto, la cara plana (clara) mira a las patas y se lee C, B, E. */
export function transSvg(c: P2, ok: boolean, malo = false) {
  const f = malo ? "#2a2a2a" : "#1d1f27";
  return img(sprite(`repQ${ok}${malo}`, 21, 26, (g) => {
    const { R } = g;
    for (const r of [4, 13, 22]) { R(0, r - 1, 7, 3, BORDE); R(0, r, 7, 1, "#c0c7d1"); }
    if (ok) { R(5, 0, 8, 26, TINTA); R(5, 1, 10, 24, TINTA); R(5, 3, 11, 20, TINTA); R(6, 1, 6, 24, f); R(6, 2, 8, 22, f); R(6, 4, 9, 18, f); R(6, 1, 2, 24, "#8a93b8"); }
    else { R(8, 0, 8, 26, TINTA); R(6, 1, 10, 24, TINTA); R(5, 3, 11, 20, TINTA); R(9, 1, 6, 24, f); R(7, 2, 8, 22, f); R(6, 4, 9, 18, f); R(13, 1, 2, 24, "#8a93b8"); }
    [...(ok ? "CBE" : "EBC")].forEach((t, i) => g.txt(t, 9, 2 + 9 * i, malo ? "#8a8d96" : "#d8dbe6"));
  }), c[0], c[1] - 8, 42, 52);
}

/** Resplandor de radio `r` (unidades) centrado en (x, y): el del LED que ilumina la placa (haloPx: anillos tramados en 2 fotogramas), con su opacidad. */
export const haloSvg = (x: number, y: number, r: number, color: string, op: number) => (op > 0.01 ? `<g opacity="${op.toFixed(2)}">${haloPx(x, y, Math.round(r / 2), color, color)}</g>` : "");
/** Rayos del LED que deslumbra, alrededor de (x, y). */
export const rayosSvg = (x: number, y: number) => `<path d="${[[-34, -4, 8, 4], [26, -4, 8, 4], [-2, -34, 4, 8], [-24, -26, 4, 4], [-28, -30, 4, 4], [20, -26, 4, 4], [24, -30, 4, 4]].map(([a, b, w, h]) => `M${x + a!} ${y + b!}h${w}v${h}h${-w!}z`).join("")}" fill="${RAMPAS.ui.luz}" stroke="${BORDE}" stroke-width="2" paint-order="stroke"/>`;
/** Ondas de calor que suben desde cada punto. */
export const calorSvg = (...p: P2[]) => `<path class="calor" d="${p.map(([x, y]) => [[0, -2], [2, -4], [2, -6], [0, -8], [0, -10]].map(([a, b]) => `M${x + a!} ${y + b!}h2v2h-2z`).join("")).join("")}"/>`;
/** Pata o alambre de una pieza (trazo recto): metal con borde. */
export const pataSvg = (d: string) => `<path d="${d}" fill="none" stroke="${BORDE}" stroke-width="6"/><path d="${d}" fill="none" stroke="#c0c7d1" stroke-width="2"/>`;
/** Pulsador: caja con 4 patas y su tapa amarilla (la tapa va en `.tapa`: se hunde al pulsar). */
export const pulSvg = (cx: number, cy: number) => img(sprite("repPul", 23, 23, (g) => { g.caja(0, 0, 23, 23, "#2a2f45", RAMPAS.casco.luz, "#1a1d2b"); for (const [a, b] of [[2, 2], [19, 2], [2, 19], [19, 19]]) g.R(a!, b!, 2, 2, "#c0c7d1"); g.disc(11, 11, 9, TINTA); }), cx - 23, cy - 23, 46, 46)
  + `<g class="tapa">${img(tapaPx("", RAMPAS.ui.luz), cx - 17, cy - 17, 34, 34)}</g>`;
/** Papel de una ficha (alto 30) con sombra dura. */
export const papelSvg = (w: number, borde = TINTA) => `<rect x="2" y="2" width="${w}" height="30" fill="#0006"/><rect width="${w}" height="30" fill="#f3efe2" stroke="${borde}" stroke-width="${borde === TINTA ? 2 : 3}"/>`;

const TRAMOS = new Map<string, string>();
/**
 * Cable recto (trazo «M H V» con medidas pares) como los de cablePx. `corre`: rayas de corriente que avanzan en el sentido del trazo
 * (`inv`: al revés), de lado `grosor` (2 = poca corriente). En caché: la placa se repinta en cada cuadro de la descarga.
 */
export function tramoPx(d: string, color: string, corre: boolean, grosor = 4, inv = false): string {
  const k = [d, color, corre, grosor, inv].join();
  let s = TRAMOS.get(k);
  if (s === undefined) {
    const pts: number[][] = []; let x = 0, y = 0;
    for (const [, c, n] of d.matchAll(/([MHV])([\d ]+)/g)) {
      const v = n!.trim().split(" ").map(Number), nx = c === "V" ? x : v[0]!, ny = c === "H" ? y : v[c === "V" ? 0 : 1]!;
      if (c === "M") pts.push([nx, ny]);
      else for (let i = 2, L = Math.abs(nx - x) + Math.abs(ny - y); i <= L; i += 2) pts.push([x + Math.sign(nx - x) * i, y + Math.sign(ny - y) * i]);
      x = nx; y = ny;
    }
    if (inv) pts.reverse();
    TRAMOS.set(k, (s = cablePx(pts, color, "") + (corre ? [0, 1, 2, 3].map((f) => `<path class="cpx fase f${f}" d="${cuadros(pts, -grosor / 2, grosor, (i) => Math.floor((i % 24) / 6) === f)}"/>`).join("") : "")));
  }
  return s;
}

const PNGS = new Map<string, string>();
/**
 * Un PNG del kit para un <image> que se rehace en cada cuadro (el LED en la descarga del capacitor): la 1.ª vez va su ruta y, ya cargado,
 * su data URL, que pinta en el mismo cuadro (con la ruta, el LED desaparecía mientras se apagaba).
 */
export function pngFijo(src: string): string {
  if (!PNGS.has(src)) {
    PNGS.set(src, src);
    const im = new Image();
    im.onload = () => { const c = document.createElement("canvas"); c.width = im.naturalWidth; c.height = im.naturalHeight; c.getContext("2d")?.drawImage(im, 0, 0); PNGS.set(src, c.toDataURL()); };
    im.src = src;
  }
  return PNGS.get(src)!;
}
