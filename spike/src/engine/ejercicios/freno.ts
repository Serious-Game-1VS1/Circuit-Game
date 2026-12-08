/**
 * Pod 5 «freno» (rótulo «Pinta y aguanta»): pintar las tres de `pedido` y dejar la luz justa en cada ola.
 * Jugada por ola `w:<k>:<mask 1..7>:<r1>,<r2>,<r3>` (k = 0..2, índice en `olas`; mask = qué resistencias van en serie con el LED, bit 0 = r1).
 * El árbitro lleva `olasOk` por zona y repara al completar todas (`hayMas` mientras).
 */
import { corrienteLed } from "../fisica.js";
import { ETIQUETA_LUZ, zonaLuz, type Rnd, type Veredicto } from "./comun.js";

export interface EjFreno { tipo: "freno"; nivel: number; pedido: number[]; olas: number[]; dur: number; aviso: boolean }
export interface JugadaFreno { ola: number; mask: number; rs: [number, number, number] }

const OLAS = [4.5, 9, 12];
const SERIE = [180, 220, 270, 330, 390, 470, 560, 680]; // valores comerciales que se pueden pintar con la tabla de colores
const DUR = [14, 11, 9];
/** Máximo de combinaciones buenas por ola según el nivel: menos maneras = más difícil (nivel 1: 296 tríos de 512; nivel 2: 132). */
const MANERAS = [7, 4, 3];

export function leerFreno(p: string): JugadaFreno | null {
  const m = /^w:([0-2]):([1-7]):(\d{1,6}),(\d{1,6}),(\d{1,6})$/.exec(p.replace(/#\d{1,6}$/, ""));
  return m ? { ola: Number(m[1]), mask: Number(m[2]), rs: [Number(m[3]), Number(m[4]), Number(m[5])] } : null;
}

/** Luz que deja una combinación: las resistencias del mask se suman en serie. */
const zona = (pedido: readonly number[], mask: number, v: number) =>
  zonaLuz(corrienteLed(v, pedido.reduce((s, r, k) => s + (mask & (1 << k) ? r : 0), 0)));
const justas = (pedido: readonly number[], v: number) => [1, 2, 3, 4, 5, 6, 7].filter((m) => zona(pedido, m, v) === "justa");

/** Veredicto de UNA ola (la `k` de la jugada). */
export function evaluarFreno(e: EjFreno, jugada: string): Veredicto | null {
  const j = leerFreno(jugada);
  if (!j || j.ola >= e.olas.length) return null;
  if (e.pedido.some((r, k) => r !== j.rs[k])) return "mal"; // pintó otra cosa
  return ETIQUETA_LUZ[zona(e.pedido, j.mask, e.olas[j.ola]!)];
}

const jug = (e: EjFreno, ola: number, mask: number, rs = e.pedido) => `w:${ola}:${mask}:${rs.join()}`;

/** Primero la jugada buena de cada ola; siguen pintar otra cosa y una combinación que no sirve. */
export function candidatosFreno(e: EjFreno): string[] {
  const buenas = e.olas.map((v, k) => jug(e, k, justas(e.pedido, v)[0] ?? 1));
  const mala = [1, 2, 3, 4, 5, 6, 7].find((m) => zona(e.pedido, m, e.olas[0]!) !== "justa") ?? 1;
  return [...buenas, jug(e, 0, justas(e.pedido, e.olas[0]!)[0] ?? 1, [e.pedido[0]! * 10, e.pedido[1]!, e.pedido[2]!]), jug(e, 0, mala)];
}

export function sortearFreno(rnd: Rnd, nivel: number): EjFreno {
  const base = { tipo: "freno" as const, nivel, olas: [...OLAS], dur: DUR[nivel] ?? DUR[2]!, aviso: nivel < 2 };
  const pick = () => SERIE[Math.floor(rnd() * SERIE.length)]!;
  for (let t = 0; t < 300; t++) {
    const pedido = [pick(), pick(), pick()], ms = OLAS.map((v) => justas(pedido, v));
    // nivel 0: basta que cada ola tenga solución; luego, que no toda ola se resuelva igual y ninguna tenga más de MANERAS[nivel] (con 2 no sale ningún trío)
    if (ms.every((x) => x.length && x.length <= (MANERAS[nivel] ?? 3)) && (nivel === 0 || new Set(ms.map((x) => x[0])).size > 1)) return { ...base, pedido };
  }
  return { ...base, pedido: [180, 330, 220] }; // resoluble: 180 | 330+220 | 330+220
}
