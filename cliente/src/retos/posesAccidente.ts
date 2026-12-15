/**
 * Poses nuevas de los astronautas para los accidentes de la bahía (propuestas/BOCETO-ACCIDENTES-ASTRONAUTAS.html):
 * tiznado con humo, deslumbrado, entrecierra los ojos y a oscuras, más la antena como LED (reparación).
 * Solo datos, en la misma cuadrícula 15×15 y con las mismas letras de paleta que astronautas.ts, que los mezcla con los suyos.
 */
type Px = readonly [number, number, string];

/** Colores que se suman a la paleta: b = ámbar tenue, K = hollín. */
export const COLORES_ACC = { b: "#7a5a22", K: "#3a3448" } as const;

/** Caras 9×5 sobre el visor (W = luz de la cara). */
export const CARAS = {
  squint: [".........", ".........", "WWW...WWW", ".........", "..WWWWW.."],
  lentes: [".........", "WWWWWWWWW", ".WWW.WWW.", ".........", "...WWW..."],
  hollin: [".........", ".WW...WW.", ".WW...WW.", ".........", "..W.W.W.."],
  oscuro: [".........", ".........", ".W.....W.", ".........", "........."],
  oscuroB: [".........", ".........", ".........", ".........", "........."],
  // sobrecarga de voltaje (propuestas/BOCETO-DIVISOR-ASTRONAUTAS.html): caricatura, sin sangre
  zap: ["W.W...W.W", ".W.....W.", "W.W...W.W", ".........", ".WkWkWkW."], // ojos en X y dientes apretados
  tostado: [".........", "WWW...WWW", "W.W...W.W", "WWW...WWW", "..W.W.W.."], // ojos de mareo
  asombro: ["WWW...WWW", "WkW...WkW", "WWW...WWW", "...WWW...", "...WkW..."], // ojazos (siguen arriba con «ojazos») y boca abierta
} as const;

const rect = (x: number, y: number, w: number, h: number, c: string): Px[] => Array.from({ length: w * h }, (_, i) => [x + (i % w), y + Math.floor(i / w), c] as const);
const CRANEO = ["..WWWWW..", ".WWWWWWW.", ".WooWooW.", ".WooWooW.", ".WWWoWWW.", "..WWWWW..", "..WoWoW.."];
/** Efectos (píxeles sueltos); `h` = cuánto bajó la cabeza en el fotograma (Pose.o). */
export const EFECTOS = (h: number): Record<string, readonly Px[]> => ({
  tizne: [[5, 2 + h, "K"], [9, 3 + h, "K"], [11, 6 + h, "K"], [2, 7 + h, "K"], [10, 9 + h, "K"], [4, 9 + h, "K"], [3, 4 + h, "K"]],
  humo0: [[1, 1, "s"], [2, 0, "d"], [2, 1, "s"], [12, 0, "s"], [13, 1, "d"], [13, 0, "s"]],
  humo1: [[0, 0, "d"], [1, 0, "s"], [12, 1, "s"], [11, 0, "d"], [14, 0, "s"]],
  // rayitos en zigzag a los lados (pocos píxeles: no es un destello) y ojos que se salen del casco
  rayo0: [[0, 3, "y"], [1, 4, "Y"], [0, 5, "y"], [1, 6, "Y"], [14, 7, "y"], [13, 8, "Y"], [14, 9, "y"]],
  rayo1: [[14, 3, "y"], [13, 4, "Y"], [14, 5, "y"], [13, 6, "Y"], [0, 7, "y"], [1, 8, "Y"], [0, 9, "y"]],
  ojazos: [3, 9].flatMap((x) => [...rect(x, 1 + h, 3, 1, "o"), ...rect(x, 2 + h, 3, 2, "W"), ...rect(x - 1, 2 + h, 1, 2, "o"), ...rect(x + 3, 2 + h, 1, 2, "o")]),
  // radiografía de dibujo animado: casco y pecho a oscuras con la calavera y las costillas en blanco
  huesos: [...rect(4, 2 + h, 7, 1, "o"), ...rect(3, 3 + h, 9, 7, "o"), ...rect(2, 4 + h, 11, 5, "o"), ...rect(5, 10, 5, 3, "o"),
    ...CRANEO.flatMap((r, j) => [...r].flatMap((c, i): Px[] => (c === "W" ? [[3 + i, 2 + h + j, "W"]] : []))), ...rect(5, 10, 5, 1, "W"), [7, 11, "W"], ...rect(5, 12, 5, 1, "W")],
});

/** La antena como LED (reparación): apagada, tenue, de más o reventada. `ay` = fila de la antena. */
export const ANTENA = {
  off: (ay: number): Px[] => [[6, ay, "D"], [7, ay, "D"], [8, ay, "D"]],
  dim: (ay: number): Px[] => [[6, ay, "b"], [7, ay, "y"], [8, ay, "b"]],
  hot: (ay: number): Px[] => [[6, ay, "Y"], [7, ay, "W"], [8, ay, "Y"], [5, ay - 1, "Y"], [9, ay - 1, "Y"], [7, ay - 1, "W"], [4, ay, "y"], [10, ay, "y"]],
  pop: (ay: number): Px[] => [[6, ay, "K"], [7, ay, "D"], [8, ay, "K"], [6, ay - 1, "s"], [8, Math.max(0, ay - 1), "d"]],
};
export type Antena = keyof typeof ANTENA;

/** Estados nuevos (mismo formato que ESTADOS de astronautas.ts). fps bajos: nada parpadea rápido. */
export const ESTADOS_ACC = {
  tiznado: { fps: 2, rm: 2, fr: [{ f: "hollin", fx: ["tizne", "humo0"] }, { o: 1, f: "hollin", fx: ["tizne", "humo1"] }, { f: "hollin", fx: ["tizne"] }, { o: 1, f: "blink", fx: ["tizne"] }] },
  deslumbra: { fps: 3, rm: 0, fr: [{ aR: "upB", aL: "upA", f: "lentes", fx: "sweat0" }, { o: 1, aR: "upB", aL: "upA", f: "lentes", fx: "sweat1" }] },
  entrecierra: { fps: 2, rm: 1, fr: [{ f: "squint" }, { f: "squint", shx: 1, aR: "point" }, { f: "squint", shx: 1, aR: "point" }, { f: "squint" }] },
  abanica: { fps: 3, rm: 0, fr: [{ aR: "upA", f: "scared", fx: "humo0" }, { aR: "upB", f: "scared", fx: "humo1" }] }, // espanta el humo de la perilla
  oscuro: { fps: 1.5, rm: 0, fr: [{ f: "oscuro" }, { f: "oscuro" }, { f: "oscuroB" }, { o: 1, f: "oscuro" }] },
  // sobrecarga: 2,5 cambios por segundo; el esqueleto es el 3.er fotograma (se ve un instante)
  electro: { fps: 2.5, rm: 0, fr: [{ lg: "spread", aL: "upB", aR: "upA", f: "zap", fx: "rayo0" }, { o: 1, lg: "spread", aL: "upA", aR: "upB", f: "zap", fx: "rayo1", shx: 1 },
    { lg: "spread", aL: "upB", aR: "upA", f: "zap", fx: ["huesos", "rayo0"] }, { o: 1, lg: "spread", aL: "upA", aR: "upB", f: "zap", fx: "rayo1", shx: 1 }] },
  tostado: { fps: 2, rm: 0, fr: [{ lg: "tuck", f: "tostado", fx: ["tizne", "humo0"] }, { lg: "tuck", f: "tostado", fx: ["tizne", "humo1"] }] },
  asombro: { fps: 2, rm: 0, fr: [{ aL: "upA", aR: "upA", f: "asombro", fx: ["ojazos", "sweat0"] }, { o: 1, aL: "upB", aR: "upB", f: "asombro", fx: ["ojazos", "sweat1"], lift: 1 }] },
} as const;
export type EstadoAcc = keyof typeof ESTADOS_ACC;
