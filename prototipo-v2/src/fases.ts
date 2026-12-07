/** Puerta entre fases y estado de completado. Lógica pura. */

export type Modo = "secuencial" | "libre";
export type EstadoFase = "bloqueada" | "disponible" | "actual" | "completada" | "proximamente";

export interface FaseLogica {
  retos: readonly { id: string }[];
  trivia: readonly { id: string }[];
  proximamente?: boolean;
}

/** Ids de todo lo que hay que responder en la fase, en orden: retos y luego trivia. */
export const itemsDeFase = (f: FaseLogica): string[] => [...f.retos, ...f.trivia].map((x) => x.id);

export const faseCompleta = (f: FaseLogica, hechos: ReadonlySet<string>): boolean =>
  !f.proximamente && itemsDeFase(f).every((id) => hechos.has(id));

/** Índice del primer reto o pregunta sin responder, o -1 si la fase está completa. */
export const primerPendiente = (f: FaseLogica, hechos: ReadonlySet<string>): number =>
  itemsDeFase(f).findIndex((id) => !hechos.has(id));

/** Una fase «próximamente» nunca se abre; en modo libre se abre cualquier otra; en secuencial, la primera o la siguiente a una completada. */
export function puedeAbrir(i: number, fases: readonly FaseLogica[], modo: Modo, hechos: ReadonlySet<string>): boolean {
  const f = fases[i];
  if (!f || f.proximamente) return false;
  return modo === "libre" || i === 0 || faseCompleta(fases[i - 1]!, hechos);
}

export function estadoFase(i: number, actual: number, fases: readonly FaseLogica[], modo: Modo, hechos: ReadonlySet<string>): EstadoFase {
  const f = fases[i]!;
  if (f.proximamente) return "proximamente";
  if (i === actual) return "actual";
  if (faseCompleta(f, hechos)) return "completada";
  return puedeAbrir(i, fases, modo, hechos) ? "disponible" : "bloqueada";
}
