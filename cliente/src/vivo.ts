/**
 * «Circuito vivo»: capa SOLO visual del circuito del Taller (pulsos de corriente en los cables, halo del LED, humo, chispas).
 * Usa únicamente el brillo del veredicto ya devuelto (sprites.nivelCarga); nunca la solución. Sin Phaser: se prueba en test/vivo.test.ts.
 */
/** false = sin capa visual (cables y LED como antes). Único interruptor. */
export const CIRCUITO_VIVO = true;

export type Pt = [number, number];
/** Cables del circuito de una carga (coordenadas del panel, ver `dibujarCables`): de + a la carga y de la carga a −. */
export const RUTA_POS: Pt[] = [[50, 50], [50, 34], [310, 34], [310, 44]];
export const RUTA_NEG: Pt[] = [[310, 108], [310, 118], [50, 118], [50, 102]];

/** Punto a la fracción `f` (0-1) del recorrido de la polilínea `r`. */
export function enRuta(r: Pt[], f: number): Pt {
  const lens = r.slice(1).map((p, i) => Math.hypot(p[0] - r[i]![0], p[1] - r[i]![1])), total = lens.reduce((a, b) => a + b, 0);
  let d = (((f % 1) + 1) % 1) * total;
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i]!) { const a = r[i]!, b = r[i + 1]!, t = lens[i]! ? d / lens[i]! : 0; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
    d -= lens[i]!;
  }
  return r[r.length - 1]!;
}

/** Corriente visible según el brillo de la carga (nivelCarga: 0 apagada, 1 poco, 2 correcto, 3 demasiado, 4 quemada): velocidad (vueltas/s), opacidad y nº de pulsos por cable. */
export const flujo = (nivel: number) => nivel === 1 ? { v: 0.25, a: 0.45, n: 3 } : nivel === 2 ? { v: 0.6, a: 1, n: 5 } : nivel === 3 ? { v: 1.2, a: 1, n: 7 } : { v: 0, a: 0, n: 0 };
