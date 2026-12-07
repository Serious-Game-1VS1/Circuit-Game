/**
 * Piezas en pixel art dibujadas por código (sin PNG): motor, interruptor, LED quemado, fusibles del nivel 2 y batería de 3,7 V.
 * Lógica pura, sin Phaser (prueba en test/pixeles.test.ts): cada dibujo es una lista de píxeles 0xRRGGBB (-1 = transparente).
 * `texturasCodigo` (arte.ts) las convierte en texturas con el mismo nombre. Misma familia que el kit: 14×14, contorno #140f1f, rampas de 4 tonos.
 */
export interface Dibujo { w: number; h: number; px: number[] }

const O = 0x140f1f, HOLLIN = 0x2a2630;
const METAL = [0x3b3f58, 0x626a88, 0x9aa4c0, 0xdbe2f0], ROJO = [0x5a0f1e, 0xa81e30, 0xe8363c, 0xff8a7a], HUMO = [0x24222e, 0x45434f, 0x6e6c78, 0xa09eaa];
const AMARILLO = [0x6a440a, 0xc4881a, 0xf6c63a, 0xfff3a0], COBRE = [0x5c2412, 0xa9441a, 0xea7a2c, 0xffbd73], FUEGO = 0xe0601e, VIDRIO = [0x173a6b, 0x2f72c4, 0x7cc8ff, 0xe8fbff];
const TURQUESA = [0x0d4650, 0x1c8a8c, 0x3fcbb8, 0xb4f7e2];

/** Todos los colores que usa este módulo (paleta cerrada del kit); la prueba comprueba que ningún dibujo se sale de ella. */
export const PALETA_CODIGO: readonly number[] = [O, HOLLIN, FUEGO, ...METAL, ...ROJO, ...HUMO, ...AMARILLO, ...COBRE, ...VIDRIO, ...TURQUESA, 0xffffff, 0xe8363c, 0x9ab8ff];

const vacio = (w: number, h: number): Dibujo => ({ w, h, px: new Array<number>(w * h).fill(-1) });
const poner = (d: Dibujo, x: number, y: number, c: number) => { if (x >= 0 && y >= 0 && x < d.w && y < d.h) d.px[y * d.w + x] = c; };
const rect = (d: Dibujo, x: number, y: number, w: number, h: number, c: number) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) poner(d, x + i, y + j, c); };
/** Filas de texto + paleta por letra ('.' = transparente). */
function filas(rows: string[], pal: Record<string, number>): Dibujo {
  const d = vacio(rows[0]!.length, rows.length);
  rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch !== ".") poner(d, x, y, pal[ch]!); }));
  return d;
}
/** Contorno de 1 px (#140f1f) en todo vecino vacío de un píxel pintado (8 vecinos). */
function contorno(d: Dibujo): Dibujo {
  const s = { ...d, px: [...d.px] };
  for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) {
    if (d.px[y * d.w + x] !== -1) continue;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const a = x + i, b = y + j; if (a >= 0 && b >= 0 && a < d.w && b < d.h && d.px[b * d.w + a] !== -1) s.px[y * d.w + x] = O; }
  }
  return s;
}

export type EstadoMotor = "apagado" | "tenue" | "encendido" | "brillante" | "quemado";
const M = ["X...X", "XX.XX", "X.X.X", "X...X", "X...X"]; // la «M» de 5×5
/**
 * Motor: disco de 11 px con una «M» y el eje a la derecha (símbolo de motor). Apagado = carcasa clara con la M oscura;
 * tenue / encendido / brillante = carcasa oscura con la M amarilla cada vez más viva y rayitas de giro junto al eje;
 * quemado = carcasa negra con la M rota, una grieta que aún brilla y humo encima.
 */
export function motor(estado: EstadoMotor): Dibujo {
  const d = vacio(14, 14), q = estado === "quemado";
  const cuerpo = q ? [HUMO[2]!, HUMO[1]!, HOLLIN] : estado === "apagado" ? [METAL[3]!, METAL[2]!, METAL[1]!] : [METAL[2]!, METAL[1]!, METAL[0]!];
  const letra = { apagado: O, tenue: AMARILLO[1]!, encendido: AMARILLO[2]!, brillante: AMARILLO[3]!, quemado: HUMO[2]! }[estado];
  for (let y = 2; y <= 12; y++) for (let x = 0; x <= 10; x++) {
    const dx = x - 5, dy = y - 7;
    if (dx * dx + dy * dy > 30.25) continue;
    const borde = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => (dx + a!) ** 2 + (dy + b!) ** 2 > 30.25);
    const t = dx + dy;
    poner(d, x, y, borde ? O : t < -3 ? cuerpo[0]! : t > 3 ? cuerpo[2]! : cuerpo[1]!);
  }
  M.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === "X" && !(q && i === 1 && j === 1)) poner(d, 3 + i, 5 + j, letra); }));
  rect(d, 11, 6, 2, 1, O); rect(d, 11, 8, 2, 1, O); poner(d, 13, 7, O); rect(d, 11, 7, 2, 1, q ? HUMO[2]! : METAL[3]!); // eje
  if (q) { poner(d, 4, 6, FUEGO); poner(d, 5, 7, FUEGO); for (const [x, y, c] of [[2, 1, 1], [3, 1, 2], [5, 1, 2], [7, 1, 1], [3, 0, 3], [4, 0, 2], [6, 0, 3], [9, 0, 2]] as const) poner(d, x, y, HUMO[c]!); } // nube de humo sobre la carcasa
  const marcas = { apagado: 0, tenue: 0, encendido: 2, brillante: 4, quemado: 0 }[estado];
  for (let i = 0; i < marcas; i++) poner(d, i < 2 ? 12 : 13, [4, 10, 3, 11][i]!, AMARILLO[3]!);
  return d;
}

/**
 * Interruptor de cuchilla: base, dos postes y una palanca roja con mango claro. Cerrado = la palanca apoya en los dos postes
 * (pasa corriente); abierto = la palanca está levantada y se ve el hueco en el poste derecho.
 */
export function interruptor(abierto: boolean): Dibujo {
  const d = vacio(14, 14);
  rect(d, 1, 12, 12, 1, METAL[1]!); rect(d, 2, 9, 2, 2, METAL[3]!); rect(d, 10, 9, 2, 2, METAL[3]!);
  if (!abierto) { rect(d, 3, 6, 8, 1, ROJO[2]!); rect(d, 3, 7, 8, 1, ROJO[1]!); rect(d, 9, 2, 2, 3, METAL[3]!); }
  else {
    [[3, 8], [4, 8], [4, 7], [5, 7], [5, 6], [6, 6], [6, 5], [7, 5], [7, 4], [8, 4], [8, 3], [9, 3]].forEach(([x, y], i) => poner(d, x!, y!, i % 2 ? ROJO[1]! : ROJO[2]!));
    rect(d, 10, 2, 2, 2, METAL[3]!);
  }
  return contorno(d);
}

/** LED quemado: cúpula ennegrecida con una grieta que aún brilla, cuerpo rojo oscuro (no gris: no se confunde con uno apagado) y un píxel de humo. */
export function ledQuemado(): Dibujo {
  return filas([
    ".......h......",
    ".....OOOO.....",
    "....OkkOkO....",
    "...OkrOekkO...",
    "...OrOekkrO...",
    "..OrrOkkkkrO..",
    "...OrrrrkkO...",
    "...OrrrrrkO...",
    "...OqrrrrrO...",
    "..OmmmmmmmmO..",
    "...OOmOOmOO...",
    "....OmOOmO....",
    "....OmOOmO....",
    "....OmO.O.....",
  ], { O, k: HOLLIN, r: ROJO[0]!, q: ROJO[1]!, e: FUEGO, m: METAL[2]!, h: HUMO[3]! });
}

/** Resistencia quemada (18×14, como las del kit): cuerpo ennegrecido sin bandas legibles, grieta encendida y humo encima. */
export function resistenciaQuemada(): Dibujo {
  return filas([
    "......h.....g.....",
    "....g...h.........",
    "..........h.......",
    "..OOOOOOOOOOOOOO..",
    ".OkkkkkkkekkkkkkO.",
    ".OkqkkkkekkkkqkkO.",
    "OOkkkkkeekkkkkkkOO",
    "mkkkkkkeOkkkkkkkkm",
    "nnkkkkkOekkkkkkknn",
    "OOkkkkOkkkkkkkkkOO",
    ".OkqkkkkkkkkqkkkO.",
    "..OOOOOOOOOOOOOO..",
    "..................",
    "..................",
  ], { O, k: HOLLIN, q: ROJO[0]!, e: FUEGO, m: METAL[2]!, n: METAL[1]!, h: HUMO[3]!, g: HUMO[2]! });
}

/** Cable cortado (18×14): dos tramos con el cobre a la vista, una chispa en el hueco y hollín. */
export function cableRoto(): Dibujo {
  return filas([
    "..................",
    ".......h....g.....",
    "......g..h........",
    "........a.........",
    ".......aea........",
    "OOOOOO..a...OOOOOO",
    "mmmmmmc.....cmmmmm",
    "nnnnnnc.k...cnnnnn",
    "OOOOOO..kk..OOOOOO",
    "..................",
    "..................",
    "..................",
    "..................",
    "..................",
  ], { O, m: METAL[2]!, n: METAL[1]!, c: COBRE[2]!, k: HOLLIN, a: AMARILLO[3]!, e: FUEGO, h: HUMO[3]!, g: HUMO[2]! });
}

/**
 * Fusible de vidrio del nivel 2: cápsula con tapas metálicas y un hilo cuyo grosor dice cuánto aguanta (1, 3 o 5 px).
 * Fundido: vidrio ahumado y el hilo cortado en el medio (el hilo fino se funde con el consumo normal).
 */
export function fusibleN2(grosor: 1 | 3 | 5, fundido = false): Dibujo {
  const d = vacio(14, 14), vidrio = fundido ? [HUMO[0]!, HUMO[1]!, HUMO[2]!] : [VIDRIO[1]!, VIDRIO[2]!, VIDRIO[3]!];
  rect(d, 3, 3, 8, 1, vidrio[2]!); rect(d, 3, 4, 8, 5, vidrio[1]!); rect(d, 3, 9, 8, 1, vidrio[0]!);
  rect(d, 1, 3, 1, 7, METAL[3]!); rect(d, 2, 3, 1, 7, METAL[1]!); rect(d, 11, 3, 1, 7, METAL[1]!); rect(d, 12, 3, 1, 7, METAL[3]!); // tapas (claro fuera, sombra junto al vidrio)
  const tonos = [COBRE[3]!, COBRE[2]!, COBRE[2]!, COBRE[2]!, COBRE[1]!], y0 = 6 - (grosor - 1) / 2;
  for (let j = 0; j < grosor; j++) rect(d, 3, y0 + j, 8, 1, grosor === 1 ? COBRE[2]! : tonos[grosor === 3 ? [0, 2, 4][j]! : j]!);
  if (fundido) { rect(d, 5, 4, 4, 5, vidrio[1]!); for (let j = 0; j < grosor; j++) { poner(d, 5, y0 + j, HOLLIN); poner(d, 8, y0 + j, HOLLIN); } }
  return contorno(d);
}

/** Baterías de 22×32 como las del kit (4,5 / 9 / 12 / 18 V). Solo la de 3,7 V se dibuja aquí: celda de litio, rampa turquesa y «3.7V». */
export function bateria37(): Dibujo {
  const d = filas([
    ".....aaaa....aaaa.....",
    "....abbbba..abbbba....",
    "....acddca..aceeca....",
    "..aaaffffaaaaffffaaa..",
    ".agggggggggggggggggga.",
    ".agggggggggggggggggga.",
    ".agggggggggggggggggga.",
    ".agggggggggggggggggga.",
    ".ahhhhhhhhhhhhhhhhhha.",
    ".ahhhhhhhhhhhhhhhhhha.",
    ".ahhhhhhhhhhhhhhhhhha.",
    ".ahhhhhhhhhhhhhhhhhha.",
    ".ahaaaaaaaaaaaaaaaaha.",
    ".ahaaaaaaaaaaaaaaaaha.",
    ".ahaaaaaaaaaaaaaaaaha.",
    ".ahaaaaaaaaaaaaaaaaha.",
    ".ahaaaaaaaaaaaaaaaaha.",
    ".ajaaaaaaaaaaaaaaaaja.",
    ".ajaaaaaaaaaaaaaaaaja.",
    ".ajaaaaaaaaaaaaaaaaja.",
    ".ajaaaaaaaaaaaaaaaaja.",
    ".ajaaaaaaaaaaaaaaaaja.",
    ".ajaaaaaaaaaaaaaaaaja.",
    ".ajjjjjjjjjjjjjjjjjja.",
    ".ajjjjjjjjjjjjjjjjjja.",
    ".akkkkkkkkkkkkkkkkkka.",
    ".akkkkkkkkkkkkkkkkkka.",
    ".akkkkkkkkkkkkkkkkkka.",
    ".akkkkkkkkkkkkkkkkkka.",
    ".akkkkkkkkkkkkkkkkkka.",
    "..aaaaaaaaaaaaaaaaaa..",
    "......................",
  ], { a: O, b: METAL[3]!, c: METAL[2]!, d: ROJO[2]!, e: 0x9ab8ff, f: METAL[1]!, g: TURQUESA[3]!, h: TURQUESA[2]!, j: TURQUESA[1]!, k: TURQUESA[0]! });
  // Rótulo «3.7V» (glifos de 3×5 como el de las otras baterías) sobre el fondo oscuro, filas 15-19.
  const G: Record<string, string[]> = { "3": ["XXX", "..X", ".XX", "..X", "XXX"], ".": [".", ".", ".", ".", "X"], "7": ["XXX", "..X", ".X.", ".X.", ".X."], V: ["X.X", "X.X", "X.X", "X.X", ".X."] };
  let x = 4;
  for (const ch of "3.7V") { G[ch]!.forEach((r, j) => [...r].forEach((p, i) => { if (p === "X") poner(d, x + i, 15 + j, 0xffffff); })); x += G[ch]![0]!.length + 1; }
  return d;
}

/** Dibujos con su nombre de sprite (lo que `texturasCodigo` registra como textura; claves distintas de las del kit PNG). */
/** Vida de la Práctica (3 vidas = 3 quemadas): corazón rojo en 14×14, como el kit; `gastado` = gris. */
const corazon = (gastado: boolean) => {
  const [a, b, c] = gastado ? [HUMO[1]!, HUMO[2]!, HUMO[3]!] : [ROJO[1]!, ROJO[2]!, ROJO[3]!];
  return contorno(filas(["..............", "..............", "...cc....cc...", "..cbbb..bbbb..", "..bbbbbbbbbb..", "..bbbbbbbbbb..", "..abbbbbbbba..", "...abbbbbba...",
    "....abbbba....", ".....abba.....", "......aa......", "..............", "..............", ".............."], { a, b, c }));
};

export const PIEZAS_CODIGO: Record<string, () => Dibujo> = {
  corazon: () => corazon(false), corazon_vacio: () => corazon(true),
  motor_apagado: () => motor("apagado"), motor_tenue: () => motor("tenue"), motor_encendido: () => motor("encendido"), motor_brillante: () => motor("brillante"), motor_quemado: () => motor("quemado"),
  interruptor_palanca_cerrado: () => interruptor(false), interruptor_palanca_abierto: () => interruptor(true),
  led_quemado: ledQuemado, resistencia_quemada: resistenciaQuemada, cable_roto: cableRoto,
  fusible2_fino: () => fusibleN2(1), fusible2_medio: () => fusibleN2(3), fusible2_grueso: () => fusibleN2(5),
  fusible2_fino_fundido: () => fusibleN2(1, true), fusible2_medio_fundido: () => fusibleN2(3, true), fusible2_grueso_fundido: () => fusibleN2(5, true),
  bateria_3_7v: bateria37,
};
