/** Ruta de la nave en práctica (sin tutorial): una sola nave, pequeña, que avanza un punto por falla reparada y solo se acerca al empezar cada una. Sin Phaser (test/ruta.test.ts). */
export const RUTA = { puntos: 5, y: 86, lineaY: 72, escala: 0.5, anchoNave: 192 } as const;
export const puntoRuta = (num: number) => (num - 1) % RUTA.puntos; // en la práctica sin fin la ruta se repite cada 5
export const xPunto = (k: number) => 100 + 40 * k;
/** x de la nave pequeña (esquina) para quedar centrada bajo el punto de la falla `num`. */
export const xNaveRuta = (num: number) => xPunto(puntoRuta(num)) - RUTA.anchoNave / 2;
/** Las dos líneas del aviso al llegar: qué falla es y en qué zonas de la nave está. `total` 0 = sin fin. */
export function textoFalla(num: number, total: number, zonas: readonly string[]): [string, string] {
  const donde = zonas.length > 2 ? `El problema está en ${zonas.length} zonas` : `El problema está en: ${zonas.join(" y ")}`;
  return [`FALLA ${num}${total > 0 && Number.isFinite(total) ? ` DE ${total}` : ""}`, donde];
}
