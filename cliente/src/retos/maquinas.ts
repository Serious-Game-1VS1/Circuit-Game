/**
 * Entorno de la Placa Novato: SALA DE MÁQUINAS con turbina y pistones (boceto 3 aprobado el 18-dic). Adorno en la bahía: sin toques, puntos
 * ni relojes. 1 unidad de arte = 2 px; en la bahía baja (pantallas cortas) la misma escena se ve más pequeña y más ancha.
 */
import { ESTADOS, fotograma, type EstadoAstro } from "./astronautas";
import { halo, lienzo, type Lienzo } from "./bancoPx";
import { quieto } from "./dibujo";

/** 0: trabajando (motor parado, focos apagados) · 1: fallo (chispazo, fuego, uno electrocutado y otro corriendo) · 2: acierto. */
export type Momento = 0 | 1 | 2;

const AZ = "#6cc8ff", RO = "#e78bd0", N = "#05070f", FOCO = "arte/piezas/foco/foco_";
/** Cuánto crecen turbina, pistones, tripulación y focos cuando sobra alto (1 en pantallas bajas); más no cabe a lo ancho. */
const crecido = (H: number) => 1 + Math.max(0, Math.min(0.35, (H - 70) / 100));
/** Alto mínimo de la escena en unidades (la turbina entera más el suelo). */
const ALTO_MIN = 52;

function astro(g: Lienzo, color: string, est: EstadoAstro, n: number, cx: number, pies: number, s: number, o: { flip?: boolean; rot?: number } = {}) {
  const e = ESTADOS[est], i = quieto ? e.rm : Math.floor(n * e.fps / 8) % e.fr.length, c = g.ctx, w = 15 * s;
  c.save(); c.translate(cx, pies - w / 2); if (o.rot) c.rotate((o.rot * Math.PI) / 180); if (o.flip) c.scale(-1, 1); g.img(fotograma(color, est, i), -w / 2, -w / 2, w, w); c.restore();
}
const humo = (g: Lienzo, x: number, y: number, k: number) => [[0, 0, 4], [4, -5, 5], [0, -11, 4], [5, -16, 3]].slice(0, k).forEach(([dx, dy, r]) => { g.disc(x + dx!, y + dy!, r! + 1, "#2b2737"); g.disc(x + dx!, y + dy!, r!, "#8a8498"); });
const chispa = (g: Lienzo, x: number, y: number) => { for (const [a, b] of [[0, -4], [4, -3], [4, 1], [2, 4], [-3, 4], [-4, 0], [-3, -4]]) { g.R(x + a!, y + b!, 2, 2, "#ffd23f"); g.R(x + a! / 2, y + b! / 2, 1, 1, "#fff6c9"); } g.R(x - 1, y - 1, 3, 3, "#ffffff"); };
const rayo = (g: Lienzo, pts: [number, number][]) => { for (let i = 1; i < pts.length; i++) { const l = g.lin(pts[i - 1]!, pts[i]!); for (const [x, y] of l) g.R(x - 1, y - 1, 3, 3, "#2a55a8"); for (const [x, y] of l) g.R(x, y, 1, 1, "#fff6c9"); } };

/** `n`: fotograma (8 por segundo); `dx`: corre la turbina y los pistones a la derecha del rótulo; `c`: centro de la tripulación. */
function escena(g: Lienzo, W: number, H: number, m: Momento, n: number, dx: number, c: number) {
  const F = H - 6, on = m === 2, z = crecido(H), x0 = g.ctx;
  const crece = (x: number, y: number) => { x0.save(); x0.translate(x, y); x0.scale(z, z); x0.translate(-x, -y); };
  g.R(0, 0, W, H, "#3a241d");
  for (let x = 0; x < W; x += 28) { g.caja(x, 0, 27, F, "#4a2e22", "#6b4430", "#331d15", "#241410"); for (const [a, b] of [[2, 2], [24, 2], [2, F - 3], [24, F - 3]]) g.R(x + a!, b!, 1, 1, "#c98a55"); }
  for (const y of [3, 11]) { g.R(0, y, W, 5, N); g.R(0, y + 1, W, 3, "#c4763a"); g.R(0, y + 1, W, 1, "#f0b070"); for (let x = y * 3; x < W; x += 34) g.R(x, y - 1, 4, 7, "#8a4a20"); }
  if (z > 1) pared(g, 19, Math.round(F - 46 * z) - 4);
  // turbina
  crece(dx, F);
  const tx = dx + 24, ty = F - 23, giro = on ? 0.4 + n * 0.3 : 0;
  g.disc(tx, ty, 23, N); g.disc(tx, ty, 22, "#c4763a"); g.disc(tx, ty, 18, "#8a4a20"); g.disc(tx, ty, 16, on ? "#10264a" : "#1a100c");
  if (on) halo(g, tx, ty, 25, "#6cd0ff", n & 1, 0);
  for (let p = 0; p < 6; p++) { const a = (p * Math.PI) / 3 + giro; for (let r = 4; r < 15; r++) { const b = a + r * (on ? 0.09 : 0.02); g.R(tx + Math.cos(b) * r, ty + Math.sin(b) * r, 3, 3, on ? "#6cd0ff" : m === 1 ? "#626a88" : "#9aa2b8"); } }
  g.disc(tx, ty, 5, N); g.disc(tx, ty, 4, on ? "#e0fbff" : "#c0c7d1");
  // pistones
  for (let i = 0; i < 3; i++) { const x = dx + 52 + i * 13, sube = on ? [0, 8, 3][(i + (n >> 1)) % 3]! : 4; g.R(x + 3, F - 28 - sube, 4, 12 + sube, "#c0c7d1"); g.caja(x, F - 33 - sube, 10, 6, "#9aa2b8", "#e4e9f4", "#626a88"); g.caja(x - 1, F - 17, 12, 17, "#8a4a20", "#c4763a", "#5c2f12"); }
  x0.restore();
  // los dos focos, colgados (con la sala alta bajan, para no dejar la pared vacía)
  const d = Math.max(0, Math.round((H - 70) / 2));
  for (const [i, x] of [W - 35 - Math.round(40 * (z - 1)), W - 12 - Math.round(8 * (z - 1))].entries()) {
    g.R(x, 16, 1, 13 + d, "#c0c7d1");
    crece(x, 28 + d);
    if (on) halo(g, x, 37 + d, 15, "#ffd23f", n & 1, 0);
    g.caja(x - 5, 28 + d, 11, 4, "#626a88", "#c0c7d1", "#3b4260");
    g.img(`${FOCO}${on ? "brillante" : m === 1 && !i ? "fundido" : "apagado"}.png`, x - 10, 30 + d, 21, 21);
    x0.restore();
  }
  // pasarela
  g.R(0, F, W, H - F, "#1a100c"); g.R(0, F, W, 1, "#c98a55"); for (let x = 2; x < W; x += 7) g.R(x, F + 2, 4, H - F - 2, "#5c3a28");
  if (m === 1) g.R(0, 0, W, H, "rgba(255,60,50,.14)");
  if (m === 1) { // el incendio va sobre las máquinas, del mismo tamaño que ellas
    crece(dx, F);
    for (const [i, [x, h]] of [[dx + 18, 9], [dx + 24, 13], [dx + 30, 8], [dx + 66, 7]].entries()) {
      const alto = h! + ((n + i) & 1) * 2;
      for (let j = 0; j < alto; j++) { const w = Math.max(1, Math.round((alto - j) / 2)); g.R(x! - w / 2, F - j - 1, w, 1, j > alto / 2 ? "#ffd23f" : "#ff7a2e"); }
    }
    humo(g, dx + 34, F - 26 - (n % 3), 4); humo(g, dx + 80, F - 34 - (n % 3), 3);
    x0.restore();
  }
  if (m === 2) { crece(dx, F); humo(g, dx + 72, F - 40 - (n % 4), 2); x0.restore(); }
  crece(c, F); // la tripulación
  if (m === 0) {
    g.cable(g.cub([c - 34, F - 6], [c - 26, F + 2], [c - 18, F - 2], [c - 14, F - 12]), ["#d23b2f", "#ff8a7a"]);
    if (n % 6 < 2) chispa(g, c - 14, F - 13);
    astro(g, AZ, "press", n, c - 7, F + 2, 1.5, { flip: true }); astro(g, RO, "idle", n, c + 12, F + 2, 1.5);
  } else if (m === 1) {
    if (n & 1) rayo(g, [[c - 38, F - 28], [c - 26, F - 16], [c - 30, F - 14], [c - 14, F - 12]]);
    astro(g, AZ, "electro", n, c - 18, F + 1, 1.6);
    // el otro corre de un lado a otro, despavorido
    const paso = quieto ? 4 : n % 12, ida = paso < 6, x = c + 10 + (ida ? paso : 12 - paso) * 2;
    astro(g, RO, "out", n, x, F, 1.6, { rot: ida ? 18 : -18, flip: !ida });
    for (const [a, b, l] of [[-18, -18, 8], [-21, -12, 11], [-16, -6, 7]]) g.R(ida ? x + a! : x - a! - l!, F + b!, l!, 1, "#f2ebdd");
  } else {
    astro(g, AZ, "celebrate", n, c - 14, F + 2, 1.5); astro(g, RO, "celebrate", n + 2, c + 10, F + 2, 1.5);
  }
  x0.restore();
}

/** Solo adorno, apagado para no competir con la placa: tubería con dos válvulas, engranajes y una rejilla entre `y0` y `y1`. */
function pared(g: Lienzo, y0: number, y1: number) {
  const h = y1 - y0;
  if (h < 16) return;
  g.R(0, y0 + 2, 210, 5, N); g.R(0, y0 + 3, 210, 3, "#8a4a20"); g.R(0, y0 + 3, 210, 1, "#c4763a");
  for (const x of [70, 148]) { g.R(x, y0 + 6, 3, 4, "#5c2f12"); g.disc(x + 1, y0 + 12, 5, N); g.disc(x + 1, y0 + 12, 4, "#8a2f22"); g.disc(x + 1, y0 + 12, 2, "#4a2e22"); g.R(x - 3, y0 + 12, 9, 1, "#8a2f22"); g.R(x + 1, y0 + 8, 1, 9, "#8a2f22"); }
  if (h < 26) return;
  const cy = Math.round((y0 + y1) / 2) + 5, r = Math.min(13, Math.floor((y1 - y0 - 12) / 2));
  for (const [x, y, k, giro] of [[24, cy, r, 0], [24 + Math.round(r * 1.75), cy + 3, Math.round(r * 0.7), 0.4]] as const) { // engranajes
    for (let i = 0; i < 8; i++) { const a = (i * Math.PI) / 4 + giro; g.R(x + Math.cos(a) * (k + 1) - 2, y + Math.sin(a) * (k + 1) - 2, 4, 4, "#7a4a2c"); }
    g.disc(x, y, k, "#7a4a2c"); g.disc(x, y, Math.round(k * 0.65), "#5c3a28"); g.disc(x, y, 3, "#241410");
  }
  const gh = Math.min(24, y1 - y0 - 16), gy = cy - Math.round(gh / 2); // rejilla
  g.caja(90, gy, 42, gh, "#5c3a28", "#8a5a38", "#3b2418"); for (let y = gy + 3; y < gy + gh - 2; y += 4) g.R(94, y, 34, 2, "#1a100c");
  for (const [a, b] of [[2, 2], [38, 2], [2, gh - 3], [38, gh - 3]]) g.R(90 + a!, gy + b!, 2, 2, "#c98a55");
}

export interface Sala {
  momento(m: Momento): void;
  /** Cada cuadro del juego: redibuja como mucho 8 veces por segundo. */
  pinta(): void;
}

/** Monta la escena en la bahía (sustituye a la del nivel anterior). */
export function salaMaquinas(bahia: HTMLElement): Sala {
  bahia.querySelector(".maquinas")?.remove();
  const caja = document.createElement("div");
  caja.className = "maquinas"; caja.setAttribute("aria-hidden", "true");
  caja.innerHTML = "<canvas></canvas><em hidden>¡Corran!</em>";
  bahia.prepend(caja);
  const cv = caja.querySelector("canvas")!, grito = caja.querySelector("em")!;
  // img() no pinta hasta que el sprite carga: se piden todos al montar para que nada parpadee al cambiar de momento
  const previo = cv.getContext("2d"), sprites = [...["apagado", "brillante", "fundido"].map((f) => `${FOCO}${f}.png`),
    ...[AZ, RO].flatMap((c) => (["press", "idle", "electro", "out", "celebrate"] as const).flatMap((e) => ESTADOS[e].fr.map((_, i) => fotograma(c, e, i))))];
  if (previo) for (const s of sprites) lienzo(previo).img(s, -99, -99, 1, 1);
  let estado: Momento = 0, desde = performance.now(), visto = "";
  return {
    momento(m) { if (m !== estado) { estado = m; desde = performance.now(); } },
    pinta() {
      const ahora = performance.now(), clave = `${estado}|${Math.floor(ahora / 125)}`;
      if (clave === visto) return;
      const w = caja.clientWidth, h = caja.clientHeight;
      if (!w || !h) return;
      visto = clave;
      const r = bahia.querySelector<HTMLElement>(".objetivo"), rot = r ? r.offsetLeft + r.offsetWidth : 0;
      // en la bahía baja la turbina llegaría al rótulo: se corre a su derecha y la escena se achica hasta que la tripulación no tape los focos
      const tapa = !!r && h - ALTO_MIN * Math.min(2, h / ALTO_MIN) < r.offsetTop + r.offsetHeight;
      const u = Math.min(2, h / ALTO_MIN, tapa ? (w - rot) / 195 : 2), W = Math.ceil(w / u), H = Math.round(h / u), dx = tapa ? Math.ceil(rot / u) + 3 : 0;
      if (cv.width !== W * 2 || cv.height !== H * 2) { cv.width = W * 2; cv.height = H * 2; cv.style.width = `${W * u}px`; cv.style.height = `${H * u}px`; }
      const ctx = cv.getContext("2d");
      if (!ctx) return;
      ctx.setTransform(2, 0, 0, 2, 0, 0); ctx.imageSmoothingEnabled = false;
      // con las máquinas crecidas la tripulación se corre a la derecha, sin salirse al correr
      const z = crecido(H), c = z === 1 ? Math.round((dx + 88 + W - 46) / 2) + 4 : Math.round(Math.min((dx + 92 * z + W) / 2, W - 34 * z));
      escena(lienzo(ctx), W, H, estado, quieto ? 0 : Math.floor((ahora - desde) / 125), dx, c);
      grito.hidden = estado !== 1;
      grito.style.left = `${Math.min(w - 70, (c + (u < 2 ? 40 : -6)) * u)}px`;
    },
  };
}
