/**
 * Datos para el docente que viajan con la jugada de la compuerta Novato (formato acordado con el árbitro, que los lee):
 * `c:<cables>|caso=<bits>|tipo=<mas|menos>|asomos=<N>`, antes del `#n` que pone taller.ts.
 * caso = 1/0 por pulsador (A, B, C) del caso que falló; tipo = mas (abrió y no debía) o menos (no abrió y debía);
 * asomos = veces que el circuito quedó incompleto en el nivel. Al ganar solo va `asomos`, y solo si es > 0.
 */
export function sufijoCompuerta(fallo: { req: readonly boolean[]; luz: boolean } | null, asomos: number): string {
  const caso = fallo ? `|caso=${fallo.req.map(Number).join("")}|tipo=${fallo.luz ? "mas" : "menos"}` : "";
  return caso + (fallo || asomos > 0 ? `|asomos=${asomos}` : "");
}
/** La jugada sin los datos del docente (lo que se compara con los cables de ahora). */
export const sinDatos = (jugada: string) => jugada.split("|")[0]!;
