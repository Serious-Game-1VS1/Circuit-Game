/** Reloj de la partida: igual que Date.now() pero se detiene mientras la guía «NUEVO» está abierta (solo en solitario; en duelo nunca se pausa). */
let desfase = 0, desde = 0;
export const ahoraJuego = (): number => Date.now() - desfase - (desde ? Date.now() - desde : 0);
export function pausarJuego(v: boolean): void {
  const t = Date.now();
  if (v && !desde) desde = t;
  else if (!v && desde) { desfase += t - desde; desde = 0; }
}
export const juegoPausado = (): boolean => desde > 0;
/** ms de partida entre dos cuadros (tiempo real aunque el móvil vaya a pocos fps). Un hueco de más de 1 s (pestaña en segundo plano,
 *  escena parada) cuenta solo 1 s: ni salto de golpe ni reloj congelado (con 0, las pausas de 3-4 s del cable y del borne no acababan nunca
 *  si los cuadros llegaban a menos de 1 por segundo). El primer cuadro (`antes` = 0) no cuenta. */
export const pasoCuadro = (antes: number, ahora: number): number => (antes > 0 && ahora > antes ? Math.min(ahora - antes, 1000) : 0);
