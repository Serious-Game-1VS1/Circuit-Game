/**
 * Cableado en la protoboard de la mecánica de la resistencia (circuitos «led» y «cabina»), sin Phaser (test/protoboard.test.ts).
 * Coordenadas del panel del Taller. Recorrido: batería + → riel + → puente → resistencia → puente → LED(s) → riel − → batería −.
 * Con 2 LED van en PARALELO (así los calcula spike/src/engine/pods.ts): ánodos a un mismo nodo y cátodos a otro.
 */
export type Pt = [number, number];
export const enProtoboard = (c: string) => c === "led" || c === "cabina";
/** Huecos donde entran las patas de la resistencia (misma fila, al centro de la placa). */
export const PB = { y: 84, izq: 140, der: 220 } as const;

export interface Tramo { color: "mas" | "puente" | "salida" | "menos" | "pata"; puntos: Pt[] }

/** Puente curvo (Bézier cúbica) de `a` a `b`. */
function curva(a: Pt, c1: Pt, c2: Pt, b: Pt, n = 12): Pt[] {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t, en = (k: 0 | 1) => u ** 3 * a[k] + 3 * u * u * t * c1[k] + 3 * u * t * t * c2[k] + t ** 3 * b[k];
    return [Math.round(en(0)), Math.round(en(1))];
  });
}

/** Tramos en orden de la corriente; `cargas` = 1 LED o 2 LED en paralelo (los LED van donde los pinta el Taller: x 310). */
export function cablesPB(cargas: number): Tramo[] {
  const entrada: Tramo[] = [
    { color: "mas", puntos: [[41, 64], [41, 30], [116, 30]] }, // los extremos quedan tras la batería: llegan también a la genérica (más baja)
    { color: "puente", puntos: curva([116, 30], [116, 62], [PB.izq, 54], [PB.izq, PB.y]) },
  ];
  const vuelta = (x: number, y: number): Tramo => ({ color: "menos", puntos: [[x, y], [x, 160], [76, 160], [76, 36], [59, 36], [59, 64]] });
  if (cargas === 2) return [...entrada,
    { color: "salida", puntos: curva([PB.der, PB.y], [256, 62], [284, 66], [296, 78]) }, // como el de 1 LED: patas cortas a cada lado
    { color: "salida", puntos: [[296, 78], [296, 126]] }, // nodo de los ánodos
    { color: "pata", puntos: [[296, 78], [305, 70]] },
    { color: "pata", puntos: [[296, 126], [305, 118]] },
    { color: "pata", puntos: [[316, 70], [326, 78]] },
    { color: "pata", puntos: [[316, 118], [326, 126]] },
    vuelta(326, 78), // el puente − baja por los dos cátodos
  ];
  return [...entrada,
    { color: "salida", puntos: curva([PB.der, PB.y], [262, 62], [290, 80], [292, 108]) },
    { color: "pata", puntos: [[292, 108], [302, 100]] },
    { color: "pata", puntos: [[318, 100], [332, 108]] },
    vuelta(332, 108),
  ];
}

/** Averías (cadena y diagnóstico): fila de las piezas en la protoboard; cada una mete sus patas en x ± 24. */
export const FILA_CADENA = 76;
/** Batería + → riel + → puente → piezas en fila (un puente corto entre cada una) → riel − → batería −. `xs`: centros de las piezas. */
export function cablesCadena(xs: readonly number[]): Tramo[] {
  const y = FILA_CADENA, a = xs[0]! - 24, b = xs.at(-1)! + 24;
  return [
    { color: "mas", puntos: [[41, 64], [41, 30], [a - 4, 30]] },
    { color: "puente", puntos: curva([a - 4, 30], [a - 4, 52], [a, 56], [a, y]) },
    ...xs.slice(1).map((x, i): Tramo => ({ color: "puente", puntos: curva([xs[i]! + 24, y], [xs[i]! + 28, y - 14], [x - 28, y - 14], [x - 24, y]) })),
    { color: "menos", puntos: [[b, y], [b, 160], [76, 160], [76, 36], [59, 36], [59, 64]] },
  ];
}

/** Averías en dos ramas: del riel + baja un puente a cada rama (arriba `ya`, abajo `yb`); las dos vuelven por el riel − a la batería. */
export function cablesRamas(arriba: readonly number[], abajo: readonly number[], ya: number, yb: number): Tramo[] {
  const fila = (xs: readonly number[], y: number) => xs.slice(1).map((x, i): Tramo => ({ color: "puente", puntos: curva([xs[i]! + 24, y], [xs[i]! + 28, y - 12], [x - 28, y - 12], [x - 24, y]) }));
  const a0 = arriba[0]! - 24, b0 = abajo[0]! - 24, aN = arriba.at(-1)! + 24, bN = abajo.at(-1)! + 24;
  return [
    { color: "mas", puntos: [[41, 64], [41, 30], [a0 + 2, 30]] },
    { color: "puente", puntos: curva([a0 + 2, 30], [a0 + 2, 40], [a0, 42], [a0, ya]) },
    { color: "puente", puntos: curva([88, 30], [86, 70], [b0 - 6, yb - 20], [b0, yb]) }, // a la rama de abajo, por fuera de la de arriba
    ...fila(arriba, ya), ...fila(abajo, yb),
    { color: "menos", puntos: [[aN, ya], [aN + 14, ya + 10], [aN + 14, 160]] },
    { color: "menos", puntos: [[bN, yb], [bN, 160], [76, 160], [76, 36], [59, 36], [59, 64]] },
  ];
}

/** Recorridos para los pulsos de corriente: [lado +, lado −]. */
export function rutasPB(cargas: number): [Pt[], Pt[]] {
  const t = cablesPB(cargas);
  return [t.slice(0, 3).flatMap((x) => x.puntos), t.at(-1)!.puntos];
}
