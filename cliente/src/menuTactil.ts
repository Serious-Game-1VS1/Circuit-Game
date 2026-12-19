/**
 * Menú táctil de JUGAR (boceto C aprobado, propuestas/BOCETO-TACTIL-MENU.html): geometría de cada panel y lógica pura
 * de listas. Todo objetivo táctil mide ≥ 60 px de diseño y 6 px de aire: 60 × 0,738 = 44 px reales en el peor caso medido
 * (375×553 con zona segura 47/34 → 472 px útiles; propuestas/REVISION-SOLITARIO-A.md).
 */
import { NOMBRE_MECANICA } from "./modos";
import type { SalaInfo } from "../../spike/src/transport/transport";

/** Zona táctil mínima de diseño: FIT escala k = alto/640 y con 553 px de alto (iPhone SE con barra de Safari) k = 0,864: 52 × 0,864 ≥ 44 px reales. */
export const TOQUE = 52;
export const zonaToque = (h: number) => Math.max(h, TOQUE);
/** Menú compacto (inicio y APRENDER): cuando FIT escala por debajo de esto, 52 de diseño ya no dan 44 px reales y los botones pasan a 60. */
export const K_COMPACTO = 0.85;
export const esCompacto = (k: number) => k > 0 && k < K_COMPACTO; // k = 0: lienzo aún sin medir

export const X0 = 32, ANCHO = 296, ALTO_MIN = 60, SEP_MIN = 6, BAJO = 632, PAG = 4;

export type Franja = { readonly y: number; readonly h: number };
const f = (y: number, h: number): Franja => ({ y, h });
export const centroY = (r: Franja) => r.y + r.h / 2;

export const ALIAS = f(54, 60); // fijo arriba en todos los paneles de JUGAR (campo HTML)
export const VOLVER = f(566, 60); // siempre abajo, al alcance del pulgar

/** Franjas táctiles de cada panel (sin ALIAS ni VOLVER). Las listas de 4 salas y de opciones son tuplas. */
export const GEOM = {
  modos: { solo: f(120, 60), multi: f(186, 60), cancelar: f(252, 60) },
  multi: { rapida: f(120, 84), sala: f(210, 76), codigo: f(292, 76), crear: f(374, 76), clase: f(456, 60) },
  salas: { filtro: f(120, 60), filas: [f(186, 64), f(256, 64), f(326, 64), f(396, 64)] as const, pagina: f(466, 60) },
  codigo: { sala: f(144, 60), entrar: f(210, 60) }, // el paso «CÓDIGO DE CLASE» (inicio.ts) reutiliza estas dos franjas en su propio panel
  crear: { pod0: f(144, 60), pod1: f(210, 60), modo: f(302, 60), crear: f(368, 60) },
  // SOLITARIO en una pantalla (boceto A): mosaico 2×2 de mecánicas, fila de modos (2 a 4), fila de rival (3) y PRACTICAR + JUGAR
  solo: { mec0: f(136, 65), mec1: f(207, 65), modos: f(296, 60), rival: f(420, 60), jugar: f(488, 64) },
};
/**
 * Botón «⋯» del menú (junto al altavoz, que está en x 310) y su mini panel con PRIVACIDAD e INTRO. El mini panel va justo bajo la placa del
 * título (que acaba en y 123): ahí no tapa ni el título ni el altavoz. `fondo` es el marco; `filas`, las dos franjas táctiles (≥ 60, 6 de aire).
 */
export const MAS = { x: 256, y: 26 };
export const MINI = { x: 176, w: 164, fondo: f(126, 142), filas: [f(134, 60), f(200, 60)] as const };

/** Altura de los campos HTML de código (el alias mide ALIAS.h). */
export const ALTO_CODIGO = 60;
/** Ancho de cada celda en las filas de dos, de las flechas del filtro y de los lados de la paginación. */
export const CELDA = (ANCHO - SEP_MIN) / 2, FLECHA = 60, LADO = 100;

/** Ancho de cada una de `n` celdas iguales en una fila (chips de modo, rival) y centro x de la celda `i`. */
export const anchoDe = (n: number) => (ANCHO - SEP_MIN * (n - 1)) / n;
export const centroX = (i: number, n: number) => X0 + i * (anchoDe(n) + SEP_MIN) + anchoDe(n) / 2;

/** Página `pagina` de `l` (rodea: más allá de la última vuelve a la primera, antes de la primera va a la última). */
export function paginar<T>(l: readonly T[], pagina: number, por = PAG) {
  const total = Math.max(1, Math.ceil(l.length / por)), p = ((pagina % total) + total) % total;
  return { items: l.slice(p * por, p * por + por), pagina: p, total };
}
/** Índice siguiente (d = 1) o anterior (d = -1) de una lista circular de `n`. */
export const girar = (i: number, d: 1 | -1, n: number) => (i + d + n) % n;
/** Título y subtítulo de la tarjeta de una sala: «K7M2QX» / «PLACA EXPERTO · 1/2». */
export const tarjetaSala = (s: SalaInfo) => ({ titulo: s.codigo, sub: `${NOMBRE_MECANICA[s.mecanica]}${s.modo === "experto" ? " EXPERTO" : ""} · ${s.jugadores}/${s.max}` });
