/**
 * Geometría de la placa de la nave (mecánica «placa», boceto v2 del 8-dic), sin Phaser: 11 filas de 33 px en tres zonas separadas 5 px,
 * rieles de 22 agujeros. La placa clásica de la Ruta (4 filas de 58 px) sigue en placa3.ts; de ahí se toma lo que no depende de las filas.
 * shortcut: geometría duplicada de placa3.ts (no parametrizada por filas) para no tocar la Ruta; unificar si se retira la placa clásica.
 */
import { FILAS_NAVE as FILAS, COLUMNAS, MITAD, ZONAS, nodoDe, patas, puedeCable, puedePoner, reservado, tipoDe as tipo, zonaFila, zonaHoyo, zonaTipo, type Hoyo, type Montaje3, type Puesta } from "../../spike/src/engine/placa3";
import type { TipoPista } from "../../spike/src/engine/guiaNave";
import { ANCHO3, CANAL, RIEL_MAS, RIEL_MENOS, VACIO, colX, ocupados, type P2 } from "./placa3";

export { ANCHO3, AYUDA_CABLES, CANAL, COLOR_LED, GAVETAS, RIEL_MAS, RIEL_MENOS, VACIO, X0, colX, colorCable3, enGaveta, girar3, nombrePieza, ocupados, poner3, quitar3, quitarCable3, tirasUnidas, type Gaveta, type P2 } from "./placa3";
export { polar, tipoDe, valorDe } from "../../spike/src/engine/placa3";
export type { Hoyo, Montaje3, Puesta };

const RIEL = 2 * FILAS;
export const PASO = 33, GAP = 5, Y0 = 8, ALTO_FILAS = PASO * FILAS + GAP * (ZONAS.length - 1), ALTO3 = 2 * Y0 + ALTO_FILAS;
/** Lado del agujero dibujado. */
export const HOYO = 10;

/** Placa Experto: sin zonas, las 11 filas parejas a todo el alto. La pone el tablero al pintar (hay un solo tablero de la nave a la vez). */
export const GEO = { libre: false };
export const filaY = (f: number) => (GEO.libre ? Y0 + (ALTO_FILAS / FILAS) * (f + 0.5) : Y0 + PASO * f + PASO / 2 + GAP * Math.max(0, zonaFila(f)));
/** Fila cuyo centro está más cerca de y. */
export const filaDe = (y: number) => Array.from({ length: FILAS }, (_, f) => f).sort((a, b) => Math.abs(filaY(a) - y) - Math.abs(filaY(b) - y))[0]!;
/** Borde de arriba y de abajo de una zona (sin el hueco que la separa de la siguiente). */
export const bordesZona = (z: number): [number, number] => [filaY(ZONAS[z]!.f0) - PASO / 2, filaY(ZONAS[z]!.f1 - 1) + PASO / 2];
/** Centro de un agujero. Riel: dos agujeros por fila (k par arriba, impar abajo). */
export function coordHoyo(h: Hoyo): P2 {
  if (h[0] === "+" || h[0] === "-") { const k = Number(h.slice(1)); return { x: h[0] === "+" ? RIEL_MAS : RIEL_MENOS, y: filaY(Math.floor(k / 2)) + (k % 2 ? 8 : -8) }; }
  const [f, c] = h.split(",").map(Number) as [number, number];
  return { x: colX(c), y: filaY(f) };
}
export const TODOS: Hoyo[] = [
  ...Array.from({ length: FILAS }, (_, f) => Array.from({ length: COLUMNAS }, (_, c) => `${f},${c}`)).flat(),
  ...["+", "-"].flatMap((r) => Array.from({ length: RIEL }, (_, k) => `${r}${k}`)),
];

/** Tira (o riel) bajo (x, y): sus agujeros. null fuera de la placa. */
export function tiraEn(x: number, y: number): Hoyo[] | null {
  if (y < Y0 - 6 || y > Y0 + ALTO_FILAS + 6 || x < -8 || x > ANCHO3 + 8) return null;
  const f = filaDe(y);
  if (x < 28) return Array.from({ length: RIEL }, (_, k) => `+${k}`);
  if (x > ANCHO3 - 28) return Array.from({ length: RIEL }, (_, k) => `-${k}`);
  if (Math.abs(x - CANAL) < 6) return null; // el canal no conecta
  const c0 = x < CANAL ? 0 : MITAD;
  return Array.from({ length: MITAD }, (_, i) => `${f},${c0 + i}`);
}
const cerca = (hs: Hoyo[], x: number, y: number) => [...hs].sort((a, b) => Math.hypot(coordHoyo(a).x - x, coordHoyo(a).y - y) - Math.hypot(coordHoyo(b).x - x, coordHoyo(b).y - y));
/** Agujero libre (y permitido por `ok`) más cercano de la tira bajo (x, y) (para la punta de un cable); null si no hay tira o está llena. */
export function hoyoLibre(m: Montaje3, x: number, y: number, ok: (h: Hoyo) => boolean = () => true): Hoyo | null {
  const t = tiraEn(x, y), us = ocupados(m);
  return t ? cerca(t.filter((h) => !us.has(h) && ok(h)), x, y)[0] ?? null : null;
}
/** Agujero más cercano (libre u ocupado) de la tira bajo (x, y): para medir. */
export const hoyoCerca = (x: number, y: number): Hoyo | null => { const t = tiraEn(x, y); return t ? cerca(t, x, y)[0]! : null; };

/** Fila de arriba del par de filas más cercano a y (con zonas: las dos de la zona bajo y). */
function parFilas(y: number, zonas?: number): number | undefined {
  const z = zonaFila(filaDe(y));
  const fs = Array.from({ length: FILAS - 1 }, (_, f) => f).filter((f) => zonas === undefined || (zonaFila(f) === z && zonaFila(f + 1) === z));
  return fs.sort((a, b) => Math.abs((filaY(a) + filaY(a + 1)) / 2 - y) - Math.abs((filaY(b) + filaY(b + 1)) / 2 - y))[0];
}
export const EL_NOMBRE: Record<string, string> = { R: "La resistencia", L: "El LED", D: "El diodo", S: "El interruptor", F: "El foco", M: "El motor", U: "El fusible", C: "El capacitor" };
/** Por qué la pieza `id` no cabe soltada en (x, y) y dónde sí: se dice ahí mismo, junto al dedo (14-dic: «no sabes por qué no te deja»). */
export function porQueNoCabe(m: Montaje3, id: string, x: number, y: number, zonas?: number): string {
  const z = zonaTipo(id), aqui = zonaFila(filaDe(y));
  if (zonas !== undefined && aqui !== z) return aqui >= zonas ? `Esa zona se abre en otro nivel. ${EL_NOMBRE[tipo(id)]} va en la zona ${ZONAS[z]!.nombre}.` : `${EL_NOMBRE[tipo(id)]} va en la zona ${ZONAS[z]!.nombre}.`;
  if (x < 26 || x > ANCHO3 - 26) return "En las barras + y − solo van cables. La pieza va en los agujeros con anillo verde.";
  if (Math.abs(x - CANAL) < 12) return "En la línea del centro no hay agujeros: suéltala a un lado, en los de anillo verde.";
  const f = parFilas(y, zonas), c0 = x < CANAL ? 0 : MITAD, cols = Array.from({ length: MITAD }, (_, i) => c0 + i);
  if (f !== undefined && zonas !== undefined && cols.every((c) => reservado(`${f},${c}`) || reservado(`${f + 1},${c}`))) return "Esos agujeros grises son la entrada de la zona: ahí no van piezas. Usa los de anillo verde.";
  return "Ese hueco está ocupado: la pieza necesita dos agujeros libres, uno encima del otro. Usa los de anillo verde.";
}
/** Por qué una punta de cable no entra en la tira bajo (x, y) y qué hacer (15-dic: «no queda un agujero libre» no decía qué hacer). */
export function porQueNoCable(m: Montaje3, x: number, y: number, zonas?: number): string {
  const t = tiraEn(x, y) ?? [], us = ocupados(m), aqui = t.filter((h) => Math.abs(coordHoyo(h).y - y) < PASO); // en la barra, los agujeros a la altura del dedo
  const entrada = zonas !== undefined && aqui.length > 0 && aqui.every(reservado);
  if (entrada) return t[0]![0] === "+" ? "Aquí la barra + no se usa: el + de esta zona entra por su cable fijo. Toma el + de la fila roja que sigue a la entrada."
    : "Esa fila es la entrada de la zona: ya la ocupa su cable fijo. Toma el + de la fila roja que sigue a la entrada.";
  return t.every((h) => us.has(h)) ? "Esa fila está llena: sus 5 agujeros ya tienen algo. Suelta el cable en otra fila unida a ella o en una barra, o mueve una de sus piezas."
    : "Ahí no entra este cable: suelta la punta en un agujero con anillo verde.";
}
/** Otro foco que comparte UNA sola fila con el foco `id` (quedan uno tras otro, en serie, sin que el jugador lo note); null si no hay. */
export function focoEnSerie(m: Montaje3, id: string): string | null {
  const p = m.piezas.find((q) => q.id === id);
  if (!p || tipo(id) !== "F") return null;
  const mias = patas(p).map(nodoDe);
  return m.piezas.find((q) => q.id !== id && tipo(q.id) === "F" && patas(q).map(nodoDe).filter((n) => mias.includes(n)).length === 1)?.id ?? null;
}
/** Zonas de lo que hay que ver: piezas (las quemadas, las de la PISTA), cables y tiras marcados. Una barra entera (+ o −) pasa por las tres. */
export function zonasDe(m: Montaje3, mk: { piezas: readonly string[]; cables: readonly number[]; tiras: readonly string[] }): number[] {
  return [...new Set([
    ...mk.piezas.flatMap((id) => m.piezas.filter((p) => p.id === id).map((p) => zonaFila(p.f))),
    ...mk.cables.flatMap((i) => (m.cables[i] ?? []).map(zonaHoyo)),
    ...mk.tiras.flatMap((n) => (n === "+" || n === "-" ? ZONAS.map((_, z) => z) : [zonaFila(Number(n.slice(0, -1)))])),
  ])];
}
/**
 * Lupa de pantallas bajas (BOCETO-BORNES-PLACA-Q2, problema 2, opción B): zona que se ve ampliada, o null = la placa entera.
 * `foco`: la zona que se venía viendo (al empezar, la del nivel); `ver`: zonas de lo que hay que ver (`zonasDe`). Si cae en una sola zona,
 * la lupa va ahí (y se queda); en varias, la placa entera.
 */
export const zonaLupa = (foco: number | null, ver: readonly number[]): number | null => (ver.length === 0 ? foco : ver.length === 1 ? ver[0]! : null);
/** Hoyos donde cabe la pieza `id` (sus dos patas): los que se marcan con anillo verde al elegirla o arrastrarla. */
export function hoyosPara(m: Montaje3, id: string, zonas?: number): Set<Hoyo> {
  const out = new Set<Hoyo>();
  for (let f = 0; f < FILAS - 1; f++) for (let c = 0; c < COLUMNAS; c++) if (puedePoner(m, id, f, c, zonas)) out.add(`${f},${c}`).add(`${f + 1},${c}`);
  return out;
}
/** Pistas de un circuito completo y con energía cuya prueba fallaría (lo que antes se veía al pulsar CHECK). */
const PRUEBA_FALLA: readonly TipoPista[] = ["serie", "fuga", "apagonCorto", "fusibleTodo", "fusibleLejos"];
/**
 * Novato sin botón CHECK (14-dic): qué hace la placa con la prueba del paso, según la pista del motor para ese montaje.
 * "sola": lo del paso ya funciona, la prueba empieza sin pedirla. "pedir": el circuito está completo pero la prueba fallaría: solo al
 * encender el interruptor (cuenta como el CHECK fallido de antes). "falta": aún se está armando; encender solo explica qué falta.
 * `completo`: están las piezas del paso (en el paso del diodo, el diodo).
 */
export const pruebaNave = (check: boolean, pista: TipoPista, completo = true): "sola" | "pedir" | "falta" =>
  !check ? "falta" : pista === "listo" ? "sola" : completo && PRUEBA_FALLA.includes(pista) ? "pedir" : "falta";

/** Ranura (fila y columna de la pata de arriba) para una pieza cuyo centro se suelta en (x, y): el par de filas más cercano (de una misma
 * zona) y la columna libre más cercana de esa mitad. Solo en la zona de la pieza; si el dedo está en otra, null. Sin `zonas` (Experto): cualquier par de filas. */
export function ranuraPieza(m: Montaje3, id: string, x: number, y: number, zonas?: number): { f: number; c: number } | null {
  if (y < Y0 - 10 || y > Y0 + ALTO_FILAS + 10 || x < 26 || x > ANCHO3 - 26 || Math.abs(x - CANAL) < 6) return null;
  const z = zonaFila(filaDe(y));
  if (zonas !== undefined && z !== zonaTipo(id)) return null;
  const f = parFilas(y, zonas);
  if (f === undefined) return null;
  const c0 = x < CANAL ? 0 : MITAD;
  const libres = Array.from({ length: MITAD }, (_, i) => c0 + i).filter((c) => puedePoner(m, id, f, c, zonas));
  return libres.sort((a, b) => Math.abs(colX(a) - x) - Math.abs(colX(b) - x)).map((c) => ({ f, c }))[0] ?? null;
}
/** Cable nuevo; null si une un agujero consigo mismo, alguno está ocupado o no se permite ahí. */
export const ponerCable3 = (m: Montaje3, a: Hoyo, b: Hoyo, zonas?: number): Montaje3 | null => (puedeCable(m, a, b, zonas) ? { ...m, cables: [...m.cables, [a, b]] } : null);

/** Pieza bajo (x, y), con zona de toque de 54 × 53 de placa (≥ 44 px en pantalla a escala 0,84; el cuerpo dibujado mide 25 × 19 y fallarlo tendía un cable, 15-dic):
 * de sus patas, 10 px más arriba y abajo, y 27 a cada lado. Entre dos columnas vecinas gana la pieza más cercana. */
export const piezaEn3 = (m: Montaje3, x: number, y: number): Puesta | null =>
  m.piezas.filter((p) => Math.abs(x - colX(p.c)) <= 27 && x < CANAL === colX(p.c) < CANAL && y >= filaY(p.f) - 10 && y <= filaY(p.f + 1) + 10)
    .sort((a, b) => Math.abs(x - colX(a.c)) - Math.abs(x - colX(b.c)) || Math.abs(y - (filaY(a.f) + filaY(a.f + 1)) / 2) - Math.abs(y - (filaY(b.f) + filaY(b.f + 1)) / 2))[0] ?? null;
/** Pieza bajo (x, y) o junto a sus patas. */
export const piezaJunto = piezaEn3;

/** Pata de pieza en la tira de `h` (la más cercana a ese agujero): ahí se ve enganchado el cable. null en rieles o tiras sin piezas. */
export function pataEn(m: Montaje3, h: Hoyo): Hoyo | null {
  if (h[0] === "+" || h[0] === "-") return null;
  const x = coordHoyo(h).x;
  return m.piezas.flatMap(patas).filter((q) => nodoDe(q) === nodoDe(h)).sort((a, b) => Math.abs(coordHoyo(a).x - x) - Math.abs(coordHoyo(b).x - x))[0] ?? null;
}
/** Donde se DIBUJA la punta de un cable: en la pata de la pieza de su tira, si la hay (eléctricamente es el mismo punto). */
export const puntaVista = (m: Montaje3, h: Hoyo): P2 => coordHoyo(pataEn(m, h) ?? h);
/** Pieza bajo (x, y) → agujero libre de la tira de su pata de ese lado (arriba o abajo): para tender un cable desde o hasta un componente. */
export function hoyoDePieza(m: Montaje3, x: number, y: number, ok?: (h: Hoyo) => boolean): Hoyo | null {
  const p = piezaJunto(m, x, y);
  if (!p) return null;
  const c = coordHoyo(`${y < (filaY(p.f) + filaY(p.f + 1)) / 2 ? p.f : p.f + 1},${p.c}`);
  return hoyoLibre(m, c.x, c.y, ok);
}
/**
 * Ruta del cable `i`: sale de la pata (o del agujero) hacia el hueco entre filas, cruza por el canal central o entre dos columnas y entra al
 * destino. Así no pasa por encima de agujeros ni piezas ajenas (parecían conectados). `i` separa unos px los cables que comparten tramo.
 */
export function ruta(a: Hoyo, b: Hoyo, m: Montaje3 = VACIO, i = 0): P2[] {
  const sep = [0, 5, -5, 9, -9][i % 5]!;
  const extremo = (h: Hoyo, otro: Hoyo) => {
    const p = puntaVista(m, h);
    if (h[0] === "+" || h[0] === "-") return { p, s: { x: p.x + (h[0] === "+" ? 12 : -12), y: p.y }, riel: true };
    const pata = pataEn(m, h), pieza = pata ? m.piezas.find((q) => patas(q).includes(pata)) : undefined;
    // con pieza: sale por el lado contrario a su cuerpo; sin pieza: hacia donde está el destino
    const dir = pata && pieza ? (Number(pata.split(",")[0]) === pieza.f ? -1 : 1) : coordHoyo(otro).y >= p.y ? 1 : -1;
    return { p, s: { x: p.x, y: Math.max(Y0 - 4, Math.min(Y0 + ALTO_FILAS + 4, p.y + (dir * PASO) / 2 + sep * 0.5)) }, riel: false };
  };
  const A = extremo(a, b), B = extremo(b, a);
  const x = A.riel ? A.s.x : B.riel ? B.s.x : (A.p.x < CANAL) !== (B.p.x < CANAL) ? CANAL + sep * 0.4 : A.s.x + (B.s.x >= A.s.x ? 13 : -13) + sep * 0.4;
  return [A.p, A.s, { x, y: A.s.y }, { x, y: B.s.y }, B.s, B.p];
}
const distSeg = (o: P2, p: P2, q: P2) => {
  const l2 = (q.x - p.x) ** 2 + (q.y - p.y) ** 2, t = l2 ? Math.max(0, Math.min(1, ((o.x - p.x) * (q.x - p.x) + (o.y - p.y) * (q.y - p.y)) / l2)) : 0;
  return Math.hypot(o.x - (p.x + t * (q.x - p.x)), o.y - (p.y + t * (q.y - p.y)));
};
/** Cable bajo (x, y) (a ≤ 14 px de su ruta y lejos de sus puntas); -1 si no hay. */
export function cableEn3(m: Montaje3, x: number, y: number): number {
  let mejor = -1, dMin = 14;
  m.cables.forEach(([a, b], i) => {
    const r = ruta(a, b, m, i), A = r[0]!, B = r.at(-1)!;
    if (Math.hypot(A.x - x, A.y - y) < 10 || Math.hypot(B.x - x, B.y - y) < 10) return;
    const d = Math.min(...r.slice(0, -1).map((p, k) => distSeg({ x, y }, p, r[k + 1]!)));
    if (d < dMin) { dMin = d; mejor = i; }
  });
  return mejor;
}
/** ¿(x, y) cae sobre el puente que el paso pide cambiar (el rectángulo que late)? */
export function sobrePuente(k: readonly [Hoyo, Hoyo], x: number, y: number) {
  const [a, b] = k.map(coordHoyo) as [P2, P2];
  return Math.abs(x - a.x) <= 16 && y >= Math.min(a.y, b.y) - 14 && y <= Math.max(a.y, b.y) + 14;
}
