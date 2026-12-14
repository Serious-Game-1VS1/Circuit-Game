/** Accesibilidad: el reloj de la compuerta (normal, más tiempo o sin reloj). Se guarda en localStorage; si falla, en memoria. */
export type ModoReloj = "normal" | "mas" | "sin";

const CLAVE = "circuitsync-reloj", MODOS: ModoReloj[] = ["normal", "mas", "sin"];
/** Reloj normal de cada nivel (ESCLUSA 3 cables, ALARMA 4, CABINA 5: a ~2 s por cable en un teléfono, 11 s no alcanzaban en CABINA). */
export const RELOJ_NIVEL_MS = [11000, 14000, 20000] as const;
let memoria: ModoReloj | undefined;

export function modoReloj(): ModoReloj {
  let v: string | null | undefined = memoria;
  try { v = localStorage.getItem(CLAVE) ?? memoria; } catch { /* modo privado o file://: queda la memoria */ }
  return MODOS.includes(v as ModoReloj) ? (v as ModoReloj) : "normal";
}

export function fijarModoReloj(m: ModoReloj): void {
  memoria = m;
  try { localStorage.setItem(CLAVE, m); } catch { /* idem */ }
}

let enAprender = false;
/** Solo la práctica lanzada desde APRENDER usa el modo guardado; JUGAR (bot, 1 vs 1 y su práctica) va siempre al normal, por justicia. */
export function relojDeAprender(v: boolean): void { enAprender = v; }

/** Milisegundos hasta que llegan los astronautas en ese nivel (acotado a 0-2); «más» es el doble; null = sin reloj. Fuera de APRENDER, siempre el normal. */
export function duracionReloj(nivel: number): number | null {
  const m = enAprender ? modoReloj() : "normal";
  if (m === "sin") return null;
  const base = RELOJ_NIVEL_MS[Math.max(0, Math.min(2, Math.trunc(nivel) || 0))]!;
  return m === "mas" ? base * 2 : base;
}
const segundos = (k: number) => RELOJ_NIVEL_MS.map((ms) => (ms * k) / 1000).join(", ").replace(/, (\d+)$/, " y $1") + " s";

/** Las opciones del ajuste de APRENDER (ajusteReloj.ts), en orden. */
export const OPCIONES_RELOJ: readonly (readonly [ModoReloj, string])[] = [
  ["normal", `Normal (${segundos(1)})`], ["mas", `Más tiempo (${segundos(2)})`], ["sin", "Sin reloj: yo llamo a los astronautas"],
];

/** Texto hablado de los segundos que quedan, con el singular bien dicho (aria-valuetext de la nave). */
export const quedanSegundos = (s: number) => s === 1 ? "queda 1 segundo" : `quedan unos ${s} segundos`;

/** Valor elegido en el panel → modo guardado; un valor que no es un modo no cambia nada. Devuelve el modo vigente. */
export function elegirReloj(v: string): ModoReloj {
  if (MODOS.includes(v as ModoReloj)) fijarModoReloj(v as ModoReloj);
  return modoReloj();
}

/** Solo para pruebas. */
export function reiniciarAccesibilidad(): void {
  memoria = undefined; enAprender = false;
}
