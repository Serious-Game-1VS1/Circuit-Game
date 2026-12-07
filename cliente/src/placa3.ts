/**
 * Placa experta (nivel 3, familia «placa3»), sin Phaser (se prueba en test/placa3.test.ts). Geometría de la protoboard de 4 filas
 * (tiras de 5 agujeros a cada lado del canal y rieles + y −, ver spike/src/engine/placa3.ts), gavetas por tipo de pieza y edición
 * del montaje (poner, mover, girar y quitar piezas; tender y quitar cables). El cliente no decide si está bien: manda el montaje.
 *
 * Coordenadas locales del tablero (346 × 248, ocupa casi todo el ancho del panel de 360): tiras de 128 × 58 px, agujeros cada 26 px.
 */
import { PALETA, CSS } from "./paleta";
import { ledLabel } from "../../spike/src/engine/circuit";
import { esPintada, PINTABLE } from "../../spike/src/engine/pintada";
import { COLUMNAS, FILAS, MITAD, RIEL, esHoyo, nodoDe, patas, polar, tipoDe, valorDe, type Hoyo, type Montaje3, type Puesta } from "../../spike/src/engine/placa3";

export { codificar } from "../../spike/src/engine/placa3";
export type { Hoyo, Montaje3, Puesta } from "../../spike/src/engine/placa3";

/** X0: margen izquierdo del tablero en el panel (antes 30; con 346 de ancho queda centrado). DX: paso entre agujeros. */
export const ANCHO3 = 346, ALTO3 = 248, PASO = 58, Y0 = 8, X0 = 7, DX = 26;
export const RIEL_MAS = 13, RIEL_MENOS = ANCHO3 - 13, CANAL = ANCHO3 / 2;
export const VACIO: Montaje3 = { piezas: [], cables: [] };

export const filaY = (f: number) => Y0 + PASO * f + PASO / 2;
export const colX = (c: number) => (c < MITAD ? 40 + DX * c : CANAL + 29 + DX * (c - MITAD));
export interface P2 { x: number; y: number }
/** Centro de un agujero. Riel: dos agujeros por fila (k par arriba, impar abajo). */
export function coordHoyo(h: Hoyo): P2 {
  if (h[0] === "+" || h[0] === "-") { const k = Number(h.slice(1)); return { x: h[0] === "+" ? RIEL_MAS : RIEL_MENOS, y: filaY(Math.floor(k / 2)) + (k % 2 ? 14 : -14) }; }
  const [f, c] = h.split(",").map(Number) as [number, number];
  return { x: colX(c), y: filaY(f) };
}
export const TODOS: Hoyo[] = [
  ...Array.from({ length: FILAS }, (_, f) => Array.from({ length: COLUMNAS }, (_, c) => `${f},${c}`)).flat(),
  ...["+", "-"].flatMap((r) => Array.from({ length: RIEL }, (_, k) => `${r}${k}`)),
];

/** La pila al revés es, eléctricamente, lo mismo que cambiar de barra los cables (el motor toma un voltaje negativo por corto). */
/** Con la pila al revés, la barra + es la - y al contrario; los demás agujeros no cambian. */
export const hoyoAlReves = (h: Hoyo): Hoyo => (h[0] === "+" ? `-${h.slice(1)}` : h[0] === "-" ? `+${h.slice(1)}` : h) as Hoyo;
export const pilaAlReves = (m: Montaje3): Montaje3 => ({ ...m, cables: m.cables.map((c) => c.map(hoyoAlReves) as [Hoyo, Hoyo]) });

export const ocupados = (m: Montaje3) => new Set([...m.piezas.flatMap(patas), ...m.cables.flat()]);

/** Tira (o riel) bajo (x, y): sus agujeros. null fuera de la placa. */
export function tiraEn(x: number, y: number): Hoyo[] | null {
  if (y < Y0 - 6 || y > Y0 + PASO * FILAS + 6 || x < -8 || x > ANCHO3 + 8) return null;
  const f = Math.max(0, Math.min(FILAS - 1, Math.floor((y - Y0) / PASO)));
  if (x < 28) return Array.from({ length: RIEL }, (_, k) => `+${k}`);
  if (x > ANCHO3 - 28) return Array.from({ length: RIEL }, (_, k) => `-${k}`);
  if (Math.abs(x - CANAL) < 6) return null; // el canal no conecta
  const c0 = x < CANAL ? 0 : MITAD;
  return Array.from({ length: MITAD }, (_, i) => `${f},${c0 + i}`);
}
const cerca = (hs: Hoyo[], x: number, y: number) => [...hs].sort((a, b) => Math.hypot(coordHoyo(a).x - x, coordHoyo(a).y - y) - Math.hypot(coordHoyo(b).x - x, coordHoyo(b).y - y));
/** Agujero libre más cercano de la tira bajo (x, y) (para la punta de un cable); null si no hay tira o está llena. */
export function hoyoLibre(m: Montaje3, x: number, y: number): Hoyo | null {
  const t = tiraEn(x, y), us = ocupados(m);
  return t ? cerca(t.filter((h) => !us.has(h)), x, y)[0] ?? null : null;
}
/** Agujero más cercano (libre u ocupado) de la tira bajo (x, y): para medir. */
export const hoyoCerca = (x: number, y: number): Hoyo | null => { const t = tiraEn(x, y); return t ? cerca(t, x, y)[0]! : null; };
/** Nodo de un agujero, para decir «misma tira». */
export const mismaTira = (a: Hoyo, b: Hoyo) => nodoDe(a) === nodoDe(b);

/** Ranura (fila y columna de la pata de arriba) para una pieza cuyo centro se suelta en (x, y): la columna libre más cercana de esa mitad. */
export function ranuraPieza(m: Montaje3, id: string, x: number, y: number): { f: number; c: number } | null {
  if (y < Y0 - 10 || y > Y0 + PASO * FILAS + 10 || x < 26 || x > ANCHO3 - 26 || Math.abs(x - CANAL) < 6) return null;
  const f = Math.max(0, Math.min(FILAS - 2, Math.round((y - Y0) / PASO - 1)));
  const us = ocupados({ ...m, piezas: m.piezas.filter((p) => p.id !== id) }), c0 = x < CANAL ? 0 : MITAD;
  const libres = Array.from({ length: MITAD }, (_, i) => c0 + i).filter((c) => !us.has(`${f},${c}`) && !us.has(`${f + 1},${c}`));
  return libres.sort((a, b) => Math.abs(colX(a) - x) - Math.abs(colX(b) - x)).map((c) => ({ f, c }))[0] ?? null;
}
/** Pone (o mueve) la pieza en la ranura; conserva su giro si ya estaba. */
export const poner3 = (m: Montaje3, id: string, r: { f: number; c: number }): Montaje3 => {
  const g = m.piezas.find((p) => p.id === id)?.g ?? false;
  return { ...m, piezas: [...m.piezas.filter((p) => p.id !== id), { id, ...r, g }] };
};
/** Cambia el id de una pieza puesta sin moverla (la resistencia pintada cambia de valor al repintarla). */
export const renombrar3 = (m: Montaje3, id: string, nuevo: string): Montaje3 => ({ ...m, piezas: m.piezas.map((p) => (p.id === id ? { ...p, id: nuevo } : p)) });
export const quitar3 = (m: Montaje3, id: string): Montaje3 => ({ ...m, piezas: m.piezas.filter((p) => p.id !== id) });
export const girar3 = (m: Montaje3, id: string): Montaje3 => ({ ...m, piezas: m.piezas.map((p) => (p.id === id ? { ...p, g: !p.g } : p)) });
/** Cable nuevo; null si une un agujero consigo mismo o alguno está ocupado. */
export function ponerCable3(m: Montaje3, a: Hoyo, b: Hoyo): Montaje3 | null {
  const us = ocupados(m);
  return a === b || !esHoyo(a) || !esHoyo(b) || us.has(a) || us.has(b) ? null : { ...m, cables: [...m.cables, [a, b]] };
}
export const quitarCable3 = (m: Montaje3, i: number): Montaje3 => ({ ...m, cables: m.cables.filter((_, k) => k !== i) });

/** Pieza cuyo cuerpo (entre sus dos patas) está bajo (x, y). */
export const piezaEn3 = (m: Montaje3, x: number, y: number): Puesta | null =>
  m.piezas.find((p) => Math.abs(x - colX(p.c)) <= 14 && y >= filaY(p.f) + 6 && y <= filaY(p.f + 1) - 6) ?? null;

/** Pata de pieza en la tira de `h` (la más cercana a ese agujero): ahí se ve enganchado el cable (27-nov). null en rieles o tiras sin piezas. */
export function pataEn(m: Montaje3, h: Hoyo): Hoyo | null {
  if (h[0] === "+" || h[0] === "-") return null;
  const x = coordHoyo(h).x;
  return m.piezas.flatMap(patas).filter((q) => mismaTira(q, h)).sort((a, b) => Math.abs(coordHoyo(a).x - x) - Math.abs(coordHoyo(b).x - x))[0] ?? null;
}
/** Donde se DIBUJA la punta de un cable: en la pata de la pieza de su tira, si la hay (eléctricamente es el mismo punto). */
export const puntaVista = (m: Montaje3, h: Hoyo): P2 => coordHoyo(pataEn(m, h) ?? h);
/** Tiras unidas por cables: al + («mas»), al − («menos») u otras unidas entre sí («otra»). Así se ve qué está conectado con qué. */
export function tirasUnidas(m: Montaje3): Map<string, "mas" | "menos" | "otra"> {
  const padre = new Map<string, string>();
  const raiz = (n: string): string => { const q = padre.get(n); return !q || q === n ? n : raiz(q); };
  for (const [a, b] of m.cables) { const x = raiz(nodoDe(a)), y = raiz(nodoDe(b)); if (x !== y) padre.set(x, y); }
  const mas = raiz("+"), menos = raiz("-"), out = new Map<string, "mas" | "menos" | "otra">();
  for (const n of new Set(m.cables.flatMap(([a, b]) => [nodoDe(a), nodoDe(b)]))) out.set(n, raiz(n) === mas ? "mas" : raiz(n) === menos ? "menos" : "otra");
  return out;
}
/** Pieza bajo (x, y) → agujero libre de la tira de su pata de ese lado (arriba o abajo): para tender un cable desde o hasta un componente. */
export function hoyoDePieza(m: Montaje3, x: number, y: number): Hoyo | null {
  const p = piezaEn3(m, x, y) ?? m.piezas.find((q) => Math.abs(x - colX(q.c)) <= 14 && y >= filaY(q.f) - 10 && y <= filaY(q.f + 1) + 10);
  if (!p) return null;
  const pata = `${y < (filaY(p.f) + filaY(p.f + 1)) / 2 ? p.f : p.f + 1},${p.c}`, c = coordHoyo(pata);
  return hoyoLibre(m, c.x, c.y);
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
    return { p, s: { x: p.x, y: Math.max(Y0 - 4, Math.min(Y0 + PASO * FILAS + 4, p.y + (dir * PASO) / 2 + sep * 0.8)) }, riel: false };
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
/** Color del cable: rojo si toca el +, azul si toca el −, verde entre tiras. */
export const colorCable3 = ([a, b]: [Hoyo, Hoyo]) => (a[0] === "+" || b[0] === "+" ? PALETA.coral : a[0] === "-" || b[0] === "-" ? PALETA.azul : 0x4cc764);

/** Colores de zona del LED (< 10, 10-20, 20-30 y > 30 mA): los comparten la barra de corriente y los puntos. */
export const COLOR_ZONA = [0x9aa3a8, 0x4cc764, PALETA.ambar, PALETA.coral] as const;
/** Puntos de corriente: `paso` = px que avanzan cada 60 ms, más cuantos más mA (tope 6: con 8 de los 16 px entre puntos ya no se ve el sentido).
 * El color de zona solo va en la rama de un LED (misma corriente que él); en el resto, cian neutro: un motor a 200 mA no es peligro. */
export function puntoCorriente(amps: number, leds: readonly number[]): { paso: number; color: number } {
  const i = Math.abs(amps), zona = ["poco", "correcto", "demasiado", "se quema"].indexOf(ledLabel(i));
  const enLed = leds.some((l) => Math.abs(Math.abs(l) - i) <= 0.01 * i);
  return { paso: Math.min(6, Math.max(0.6, (i * 1000) / 6)), color: enLed ? COLOR_ZONA[zona]! : PALETA.cian };
}

/** Gavetas (pestañas): cada pieza va a la de su tipo; «Medir» muestra el multímetro. */
export type Gaveta = "R" | "LD" | "S" | "C" | "cable" | "medir";
export const GAVETAS: { id: Gaveta; titulo: string }[] = [
  { id: "R", titulo: "Resis." }, { id: "LD", titulo: "Diodos" }, { id: "S", titulo: "Inter." },
  { id: "C", titulo: "Otros" }, { id: "cable", titulo: "Cables" }, { id: "medir", titulo: "Medir" },
];
export const gavetaDe = (id: string): Gaveta => { const t = tipoDe(id); return t === "R" ? "R" : t === "L" || t === "D" ? "LD" : t === "S" ? "S" : "C"; };
/** Piezas de una gaveta que siguen en ella (las puestas en la placa no). */
export const enGaveta = (opciones: readonly string[], m: Montaje3, g: Gaveta) => opciones.filter((o) => gavetaDe(o) === g && !m.piezas.some((p) => (o === PINTABLE ? esPintada(p.id) : p.id === o))).sort(); // la sin pintar sale de la gaveta cuando ya hay una pintada en la placa // siempre en el mismo orden (foco y motor cambiaban de sitio)
export const AYUDA_CABLES = "Arrastra: une piezas o barras.";
export const textoGavetaVacia = (opciones: readonly string[], g: Gaveta) =>
  opciones.some((o) => gavetaDe(o) === g) ? "Estas piezas ya están en la placa. Para quitar una, tócala." : "En esta gaveta no hay piezas para este circuito.";

/** Nombre de la pieza (sin el valor de las resistencias: en nivel 3 se leen por sus bandas). */
export function nombrePieza(id: string): string {
  const v = valorDe(id);
  switch (tipoDe(id)) {
    case "R": return "Resistencia";
    case "L": return `LED ${v}`;
    case "D": return "Diodo";
    case "S": return v === "pul" ? "Pulsador" : "Interruptor";
    case "C": return "Capacitor";
    case "F": return "Foco";
    case "M": return "Motor";
    case "U": return `Fusible ${v.replace(".", ",")} A`;
  }
}
export const COLOR_LED: Record<string, number> = { rojo: PALETA.coral, verde: 0x3cdc5a, amarillo: PALETA.ambar };
export { polar, tipoDe, valorDe };

/** Qué falta para poder validar (null = se puede pulsar CHECK). */
export const faltaPlaca3 = (m: Montaje3): string | null =>
  !m.piezas.length ? "Abre una gaveta y arrastra piezas." : null;
