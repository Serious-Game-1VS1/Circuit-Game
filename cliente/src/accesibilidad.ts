/** Accesibilidad: el reloj de la compuerta (normal, más tiempo o sin reloj). Se guarda en localStorage; si falla, en memoria. */
export type ModoReloj = "normal" | "mas" | "sin";

const CLAVE = "circuitsync-reloj", MODOS: ModoReloj[] = ["normal", "mas", "sin"], BASE = [11000, 11000, 11000];
let memoria: ModoReloj | undefined;
const oyentes = new Set<() => void>();

export function modoReloj(): ModoReloj {
  let v: string | null | undefined = memoria;
  try { v = localStorage.getItem(CLAVE) ?? memoria; } catch { /* modo privado o file://: queda la memoria */ }
  return MODOS.includes(v as ModoReloj) ? (v as ModoReloj) : "normal";
}

export function fijarModoReloj(m: ModoReloj): void {
  memoria = m;
  try { localStorage.setItem(CLAVE, m); } catch { /* idem */ }
  for (const cb of [...oyentes]) try { cb(); } catch { /* un oyente roto no tumba a los demás */ }
}

export function siguienteModoReloj(): ModoReloj {
  const m = MODOS[(MODOS.indexOf(modoReloj()) + 1) % MODOS.length]!;
  fijarModoReloj(m);
  return m;
}

let enAprender = false;
/** Solo la práctica lanzada desde APRENDER usa el modo guardado; JUGAR (bot, 1 vs 1 y su práctica) va siempre a 11 s, por justicia. */
export function relojDeAprender(v: boolean): void { enAprender = v; }

/** Milisegundos hasta que llegan los astronautas en el nivel (0-2); null = sin reloj. Fuera de APRENDER, siempre el normal. */
export function duracionReloj(nivel: number): number | null {
  const m = enAprender ? modoReloj() : "normal";
  if (m === "sin") return null;
  const ms = BASE[Math.min(2, Math.max(0, Math.floor(nivel) || 0))]!;
  return m === "mas" ? ms * 2 : ms;
}

export function alCambiarReloj(cb: () => void): () => void {
  oyentes.add(cb);
  return () => { oyentes.delete(cb); };
}

/** Las opciones del ajuste de APRENDER (ajusteReloj.ts), en orden. */
export const OPCIONES_RELOJ: readonly (readonly [ModoReloj, string])[] = [
  ["normal", "Normal (11 s)"], ["mas", "Más tiempo (22 s)"], ["sin", "Sin reloj: yo llamo a los astronautas"],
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
  memoria = undefined; oyentes.clear(); enAprender = false;
}
