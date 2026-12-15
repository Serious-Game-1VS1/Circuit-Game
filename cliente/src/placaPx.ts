/**
 * Pixel-art de la mecánica «placa» con el estilo del banco de voltaje (bancoPx.ts, boceto BOCETO-DIVISOR-ENTORNO.html): protoboard con
 * agujeros hundidos y piezas con borde oscuro, luz a la izquierda y sombra a la derecha. Aquí solo se dibuja en un lienzo 2D (sin Phaser);
 * el tablero (tableroNave.ts) lo guarda en texturas, una por placa y por pieza. La geometría (agujeros, zonas) sigue en placaNave.ts.
 */
import { PALETA } from "./paleta";
import { lienzo } from "./retos/bancoPx";
import { ALTO3, ALTO_FILAS, ANCHO3, CANAL, GEO, HOYO, PASO, RIEL_MAS, RIEL_MENOS, TODOS, Y0, bordesZona, colX, coordHoyo, filaY } from "./placaNave";
import { FILAS_NAVE as FILAS, ZONAS } from "../../spike/src/engine/placa3";

/** Mezcla de dos colores (t = 0: a; 1: b). */
export const mezcla = (a: number, b: number, t: number) => [16, 8, 0].reduce((o, d) => o | (Math.round(((a >> d) & 255) * (1 - t) + ((b >> d) & 255) * t) << d), 0);
const css = (c: number) => `#${c.toString(16).padStart(6, "0")}`;
const BORDE = "#0b0d16", METAL = "#c0c7d1", METAL2 = "#8a93a6";

/** Borde de la placa alrededor de su área (0, 0)–(ANCHO3, ALTO3): la textura mide eso de más por cada lado. */
export const MARGEN = 4;
/** Protoboard entera (cuerpo, barras + y −, canal con el color de cada zona, tiras de 5 y agujeros). `colorZona`: un color por zona. */
export function protoboardPx(ctx: CanvasRenderingContext2D, colorZona: readonly number[]) {
  const { R } = lienzo(ctx), libre = GEO.libre, W = ANCHO3, H = ALTO3;
  ctx.translate(MARGEN, MARGEN);
  R(-4, -4, W + 8, H + 8, "#14182b"); R(-2, -2, W + 4, H + 4, "#6f6a5c"); R(0, 0, W, H, "#e9e4d6");
  R(0, 0, W, 2, "#fbf8ef"); R(0, 0, 2, H, "#fbf8ef"); R(0, H - 2, W, 2, "#c9c2b0"); R(W - 2, 0, 2, H, "#c9c2b0");
  for (const [x, color] of [[RIEL_MAS, PALETA.coral], [RIEL_MENOS, PALETA.azul]] as const) { // barras: fondo teñido y su raya de color hacia dentro
    R(x - 11, Y0, 22, ALTO_FILAS, css(mezcla(color, 0xf4f0e4, 0.72))); R(x - 11, Y0, 22, 2, css(mezcla(color, 0xc9c2b0, 0.6)));
    R(x + (x < CANAL ? 10 : -12), Y0, 2, ALTO_FILAS, css(color));
  }
  R(CANAL - 7, 4, 14, H - 8, "#b3ab97"); R(CANAL - 5, 4, 10, H - 8, "#8f8873"); R(CANAL - 5, 4, 2, H - 8, "#6f6a5c"); // canal hundido
  for (let f = 0; f < FILAS; f++) {
    const y = filaY(f);
    for (const [x0, x1] of [[colX(0), colX(4)], [colX(5), colX(9)]] as const) { // tira de 5 unida por su pletina
      R(x0 - 13, y - 12, x1 - x0 + 26, 24, "#dcd5c3"); R(x0 - 13, y - 12, x1 - x0 + 26, 2, "#c4bca8"); R(x0 - 13, y + 10, x1 - x0 + 26, 2, "#f6f2e7");
      R(x0, y - 1, x1 - x0, 2, "#bdb5a0");
    }
    if (f && (libre || ZONAS.every((z) => z.f0 !== f))) R(28, y - PASO / 2 - 1, W - 56, 2, "#d3ccba");
  }
  if (!libre) ZONAS.forEach((_, i) => { // raya del color de la zona entre una y otra, y su color en el canal (el nombre va encima)
    const [y0, y1] = bordesZona(i), c = colorZona[i]!;
    R(CANAL - 5, y0 + 1, 10, y1 - y0 - 2, css(c)); R(CANAL - 5, y0 + 1, 2, y1 - y0 - 2, css(mezcla(c, 0xffffff, 0.4))); R(CANAL + 3, y0 + 1, 2, y1 - y0 - 2, css(mezcla(c, 0x14182b, 0.3)));
    if (i) R(0, y0 - 4, W, 3, css(c));
  });
  for (const h of TODOS) { // agujero hundido: sombra arriba y a la izquierda, filo claro abajo y a la derecha
    const { x, y } = coordHoyo(h), a = x - HOYO / 2, b = y - HOYO / 2;
    R(a, b, HOYO, HOYO, "#4a463d"); R(a, b, HOYO, 2, "#2b2822"); R(a, b, 2, HOYO, "#2b2822"); R(a + 1, b + HOYO, HOYO, 1, "#fbf8ef"); R(a + HOYO, b + 1, 1, HOYO, "#fbf8ef");
  }
}

/** Lienzo de una pieza: 16 × 23 celdas de 2 px; las patas caen en (16, 23 ± PASO/2). */
export const PIEZA_W = 32, PIEZA_H = 46;
/**
 * Pieza vertical (ánodo o pata + arriba; girada, el tablero la voltea). `colores`: las bandas de la resistencia o el color del LED.
 * Foco y fusible siguen con sus sprites del kit.
 */
export function piezaPx(ctx: CanvasRenderingContext2D, tipo: string, valor: string, estado: "normal" | "encendido" | "quemado", cerrado: boolean, colores: readonly number[]) {
  ctx.scale(2, 2);
  const { R } = lienzo(ctx), mal = estado === "quemado", on = estado === "encendido";
  /** Cuerpo con borde, luz arriba y a la izquierda y sombra abajo y a la derecha. */
  const caja = (x: number, y: number, w: number, h: number, f: string, hi: string, sh: string) => { R(x, y, w, h, BORDE); R(x + 1, y + 1, w - 2, h - 2, f); R(x + 1, y + 1, 1, h - 2, hi); R(x + w - 2, y + 1, 1, h - 2, sh); };
  R(7, 2, 2, 19, METAL2); R(7, 2, 1, 19, METAL); // patas
  if (tipo === "R") {
    R(5, 5, 6, 13, BORDE); R(4, 6, 8, 11, BORDE);
    R(5, 6, 6, 11, mal ? "#4a3b33" : "#d8b890"); R(5, 6, 1, 11, mal ? "#5e4d43" : "#f0d8b4"); R(10, 6, 1, 11, mal ? "#2f2622" : "#b08e66");
    colores.forEach((c, i) => R(5, [6, 9, 12, 15][i] ?? 15, 6, 2, css(mal ? mezcla(c, 0x14110f, 0.6) : c))); // la 1.ª banda, arriba
    if (mal) { R(6, 8, 2, 1, "#14110f"); R(8, 11, 2, 1, "#14110f"); R(6, 14, 1, 1, "#14110f"); }
  } else if (tipo === "D") {
    caja(4, 6, 8, 12, "#2b2f40", "#5a6080", "#1a1d2b");
    R(5, 8, 6, 2, "#d8dee9"); R(6, 10, 4, 1, "#d8dee9"); R(7, 11, 2, 1, "#d8dee9"); // flecha hacia el cátodo
    R(5, 13, 6, 2, "#e0a43c"); // franja del cátodo
  } else if (tipo === "L") {
    const c = colores[0] ?? PALETA.coral, f = css(mal ? 0x3a3438 : on ? c : mezcla(c, 0x14182b, 0.38));
    R(6, 3, 4, 1, BORDE); R(4, 4, 8, 1, BORDE); R(3, 5, 10, 7, BORDE);
    R(6, 4, 4, 1, f); R(4, 5, 8, 7, f);
    R(11, 6, 1, 6, css(mal ? 0x2a2528 : mezcla(c, 0x14182b, on ? 0.25 : 0.55)));
    if (!mal) { R(5, 6, 1, 3, on ? "#ffffff" : css(mezcla(c, 0xffffff, 0.45))); if (on) R(6, 5, 2, 1, "#ffffff"); }
    R(2, 12, 12, 3, BORDE); R(3, 12, 10, 1, "#d8dee9"); R(3, 13, 10, 1, METAL2); // aro de la base
  } else if (tipo === "S" && valor === "int") { // palanca: arriba y verde = encendido; abajo y roja = apagado
    caja(3, 5, 10, 13, "#4b5563", "#7b8794", "#374151"); R(4, 6, 8, 1, "#7b8794");
    R(6, 7, 4, 9, "#05070f");
    if (cerrado) { R(6, 7, 4, 4, "#4ec96f"); R(6, 7, 4, 1, "#b6f2c4"); R(6, 10, 4, 1, "#2f8f52"); }
    else { R(6, 12, 4, 4, "#d23b2f"); R(6, 12, 4, 1, "#ff8a7a"); R(6, 15, 4, 1, "#8a2d27"); }
  } else if (tipo === "S") {
    caja(3, 6, 10, 10, "#2b2f40", "#5a6080", "#1a1d2b"); R(6, 9, 4, 4, css(PALETA.coral)); R(6, 9, 4, 1, "#ff8a7a");
  } else if (tipo === "M") {
    caja(3, 4, 10, 15, mal ? "#4a4648" : "#9aa9bf", mal ? "#5e5a5c" : "#d8dee9", mal ? "#2f2c2e" : "#6b7890");
    R(4, 5, 8, 2, "#4b5563"); R(4, 16, 8, 2, "#4b5563"); R(5, 8, 6, 7, "#14182b");
    R(6, 9, 4, 5, mal ? "#6f6a6c" : on ? "#ffd23f" : "#c0c7d1"); R(7, 10, 2, 3, "#14182b"); // rotor (se lee igual tumbado en la gaveta)
    if (on) for (const [x, y] of [[1, 7], [1, 13], [14, 10], [14, 16]] as const) R(x, y, 1, 2, "#ffd23f"); // rayas de giro
  } else { // capacitor electrolítico: franja clara con «−» en la pata de abajo
    caja(3, 3, 10, 17, "#2f5fd0", "#6f9cf0", "#2a55a8"); R(4, 4, 8, 2, "#9ab0e8");
    R(4, 15, 8, 3, "#d8dee9"); R(5, 16, 2, 1, "#2a55a8"); R(9, 16, 2, 1, "#2a55a8");
  }
}
