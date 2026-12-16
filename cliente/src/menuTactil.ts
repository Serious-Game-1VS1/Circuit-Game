/**
 * Menú táctil de JUGAR (boceto C aprobado, propuestas/BOCETO-TACTIL-MENU.html): geometría de cada panel y lógica pura
 * de listas. Todo objetivo táctil mide ≥ 50 px de diseño (≈ 44 px reales con la barra del navegador) y 6 px de aire.
 */
import { NOMBRE_MECANICA } from "./modos";
import type { SalaInfo } from "../../spike/src/transport/transport";

/** Zona táctil mínima de diseño: FIT escala k = alto/640 y con 553 px de alto (iPhone SE con barra de Safari) k = 0,864: 52 × 0,864 ≥ 44 px reales. */
export const TOQUE = 52;
export const zonaToque = (h: number) => Math.max(h, TOQUE);

export const X0 = 32, ANCHO = 296, ALTO_MIN = 50, SEP_MIN = 6, BAJO = 632, PAG = 4;

export type Franja = { readonly y: number; readonly h: number };
const f = (y: number, h: number): Franja => ({ y, h });
export const centroY = (r: Franja) => r.y + r.h / 2;

export const ALIAS = f(54, 50); // fijo arriba en todos los paneles de JUGAR (campo HTML)
export const VOLVER = f(572, 50); // siempre abajo, al alcance del pulgar

/** Franjas táctiles de cada panel (sin ALIAS ni VOLVER). Las listas de 4 salas y de opciones son tuplas. */
export const GEOM = {
  modos: { solo: f(116, 60), multi: f(188, 60), cancelar: f(260, 50) },
  multi: { rapida: f(116, 84), sala: f(212, 76), codigo: f(300, 76), crear: f(388, 76) },
  salas: { filtro: f(112, 50), filas: [f(170, 64), f(242, 64), f(314, 64), f(386, 64)] as const, pagina: f(458, 50) },
  codigo: { sala: f(134, 56), entrar: f(200, 56) }, // el paso «CÓDIGO DE CLASE» (inicio.ts) reutiliza estas dos franjas en su propio panel
  crear: { pod0: f(134, 56), pod1: f(198, 56), modo: f(288, 50), crear: f(350, 56) },
  solo: { pod: f(114, 80), modo: f(202, 80), rival: f(290, 80), jugar: f(380, 72), practicar: f(462, 50) },
  hojaPod: { filas: [f(60, 84), f(152, 84), f(244, 84), f(336, 84)] as const },
  hojaModo: { filas: [f(60, 84), f(152, 84), f(244, 84), f(336, 84)] as const },
  hojaRival: { filas: [f(60, 64), f(132, 64), f(204, 64)] as const },
};
/**
 * Botón «⋯» del menú (junto al altavoz, que está en x 310) y su mini panel con PRIVACIDAD e INTRO. El mini panel va justo bajo la placa del
 * título (que acaba en y 123): ahí no tapa ni el título ni el altavoz. `fondo` es el marco; `filas`, las dos franjas táctiles (≥ 52, 6 de aire).
 */
export const MAS = { x: 256, y: 26 };
export const MINI = { x: 176, w: 164, fondo: f(126, 126), filas: [f(134, TOQUE), f(192, TOQUE)] as const };

/** Paneles que no muestran el alias arriba (las hojas de opciones). */
export const SIN_ALIAS: readonly string[] = ["hojaPod", "hojaModo", "hojaRival"];
/** Altura de los campos HTML de código (el alias mide ALIAS.h). */
export const ALTO_CODIGO = 56;
/** Ancho de cada celda en las filas de dos, de las flechas del filtro y de los lados de la paginación. */
export const CELDA = (ANCHO - SEP_MIN) / 2, FLECHA = 50, LADO = 100;

/** Página `pagina` de `l` (rodea: más allá de la última vuelve a la primera, antes de la primera va a la última). */
export function paginar<T>(l: readonly T[], pagina: number, por = PAG) {
  const total = Math.max(1, Math.ceil(l.length / por)), p = ((pagina % total) + total) % total;
  return { items: l.slice(p * por, p * por + por), pagina: p, total };
}
/** Índice siguiente (d = 1) o anterior (d = -1) de una lista circular de `n`. */
export const girar = (i: number, d: 1 | -1, n: number) => (i + d + n) % n;
/** Título y subtítulo de la tarjeta de una sala: «K7M2QX» / «PLACA EXPERTO · 1/2». */
export const tarjetaSala = (s: SalaInfo) => ({ titulo: s.codigo, sub: `${NOMBRE_MECANICA[s.mecanica]}${s.modo === "experto" ? " EXPERTO" : ""} · ${s.jugadores}/${s.max}` });
