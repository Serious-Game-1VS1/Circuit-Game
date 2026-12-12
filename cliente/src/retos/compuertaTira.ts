/**
 * Carrusel de la tira de la compuerta Novato: páginas de 4 fichas en el orden de la tabla de verdad (A es el bit alto).
 * Con 4 casos, una sola página; en CABINA, página 1 = A suelto, página 2 = A pulsado. Lógica pura (test/compuertaTira.test.ts).
 */
export const POR_PAGINA = 4;
/** Posición del caso en la tira: binario con el primer pulsador como bit alto ([A,B,C] = [1,0,1] → 5). */
export const indiceCaso = (req: readonly boolean[]) => req.reduce((n, x) => n * 2 + (x ? 1 : 0), 0);
export const paginas = (casos: number) => Math.max(1, Math.ceil(casos / POR_PAGINA));
export const paginaDeCaso = (indice: number) => Math.floor(indice / POR_PAGINA);
/** Índices de la tira que caben en la página p. */
export const casosDePagina = (casos: number, p: number) => Array.from({ length: Math.max(0, Math.min(POR_PAGINA, casos - p * POR_PAGINA)) }, (_, i) => p * POR_PAGINA + i);
/** Página a la vista: la del caso en juego (también el fallido, que sigue en juego); la última al ganar; al cablear, la que eligió el jugador (`elegida`, 1.ª por defecto). */
export function paginaVisible(casos: number, modo: string, req: readonly boolean[] | null | undefined, elegida = 0): number {
  if (modo === "hecho") return paginas(casos) - 1;
  return req && (modo === "probar" || modo === "pausa" || modo === "fallo") ? paginaDeCaso(indiceCaso(req)) : Math.min(Math.max(0, elegida), paginas(casos) - 1);
}
/** «Casos 5 a 8 de 8». */
export const textoPagina = (casos: number, p: number) => { const c = casosDePagina(casos, p); return `Casos ${c[0]! + 1} a ${c.at(-1)! + 1} de ${casos}`; };
