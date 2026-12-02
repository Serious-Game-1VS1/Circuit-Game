// Sprites pixel-art: matrices de texto. Cada carácter es una clave de PALETA; "." es transparente.
// Reglas: luz desde arriba-izquierda, contorno "k" de 1 px (lo añade contornear()), pocos colores por sprite.
import { BANDA, LED_COLOR, type NombreBanda, type NombreLed } from "./paleta";

export type Sprite = readonly string[];
type Mat = string[][];

// ---------- utilidades de construcción (devuelven siempre string[]) ----------
const lienzo = (w: number, h: number): Mat => Array.from({ length: h }, () => Array<string>(w).fill("."));
const ver = (m: Mat, x: number, y: number): string => m[y]?.[x] ?? ".";
function px(m: Mat, x: number, y: number, c: string) {
  const f = m[y];
  if (f && x >= 0 && x < f.length) f[x] = c;
}
function rect(m: Mat, x: number, y: number, w: number, h: number, c: string) {
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(m, x + i, y + j, c);
}
function elipse(m: Mat, cx: number, cy: number, rx: number, ry: number, c: string) {
  for (let y = 0; y < m.length; y++)
    for (let x = 0; x < (m[0]?.length ?? 0); x++)
      if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1) px(m, x, y, c);
}
/** Añade 1 px de contorno "k" en las celdas transparentes vecinas (4 direcciones) de algo pintado. */
function contornear(m: Mat): Mat {
  const o = m.map((f) => [...f]);
  for (let y = 0; y < m.length; y++)
    for (let x = 0; x < (m[0]?.length ?? 0); x++) {
      if (ver(m, x, y) !== ".") continue;
      if (ver(m, x - 1, y) !== "." || ver(m, x + 1, y) !== "." || ver(m, x, y - 1) !== "." || ver(m, x, y + 1) !== ".") px(o, x, y, "k");
    }
  return o;
}
const texto = (m: Mat): string[] => m.map((f) => f.join(""));
/** Pega filas de texto en m ("." no pinta). */
function pegar(m: Mat, x: number, y: number, filas: readonly string[]) {
  filas.forEach((fila, j) => [...fila].forEach((c, i) => c !== "." && px(m, x + i, y + j, c)));
}
function reemplazar(m: Mat, tabla: Readonly<Record<string, string>>) {
  for (const f of m) for (let i = 0; i < f.length; i++) f[i] = tabla[f[i]!] ?? f[i]!;
}

// Fuente mínima 3x5 para rotular píxeles (+, −, A, V, 1, 5, 9, punto)
const GLIFOS: Readonly<Record<string, readonly string[]>> = {
  "+": ["...", ".#.", "###", ".#.", "..."],
  "-": ["...", "...", "###", "...", "..."],
  V: ["#.#", "#.#", "#.#", "#.#", ".#."],
  "9": ["###", "#.#", "###", "..#", "###"],
  "1": [".#.", "##.", ".#.", ".#.", "###"],
  "5": ["###", "#..", "###", "..#", "###"],
  ".": [".", ".", ".", ".", "#"],
};
/** Escribe una cadena con GLIFOS; devuelve el ancho usado. */
function rotular(m: Mat, x: number, y: number, cadena: string, c: string, escala = 1): number {
  let cx = x;
  for (const ch of cadena) {
    const g = GLIFOS[ch];
    if (!g) continue;
    g.forEach((fila, j) => [...fila].forEach((p, i) => p === "#" && rect(m, cx + i * escala, y + j * escala, escala, escala, c)));
    cx += (g[0]!.length + 1) * escala;
  }
  return cx - x - escala;
}

// ---------- resistencia de carbón, 48x16 ----------
export const COLUMNAS_BANDA: readonly (readonly [number, number])[] = [[16, 17], [20, 21], [24, 25], [29, 30]];
export const FILAS_BANDA: readonly [number, number] = [3, 12];
export type Bandas4 = readonly [NombreBanda, NombreBanda, NombreBanda, NombreBanda];
/** Una banda `null` queda sin pintar (color del cuerpo). */
export type BandasVivas = readonly (NombreBanda | null)[];

export function resistencia(bandas: BandasVivas, quemada = false): string[] {
  const m = lienzo(48, 16);
  rect(m, 0, 7, 48, 1, "M"); // patas: fila clara arriba, oscura abajo
  rect(m, 0, 8, 48, 1, "m");
  rect(m, 15, 3, 18, 10, "b"); // cuerpo central
  rect(m, 11, 2, 4, 12, "b"); // bulbo izquierdo
  rect(m, 33, 2, 4, 12, "b"); // bulbo derecho
  for (const [x, y] of [[11, 2], [11, 13], [36, 2], [36, 13]] as const) px(m, x, y, ".");
  for (let y = 0; y < 16; y++)
    for (let x = 10; x < 38; x++) {
      if (ver(m, x, y) !== "b") continue;
      px(m, x, y, y <= 4 ? "B" : y >= 11 ? "d" : "b");
    }
  for (let y = 3; y <= 12; y++) px(m, 36, y, "d"); // borde derecho en sombra
  px(m, 12, 3, "w"); px(m, 13, 3, "w"); // brillo del bulbo
  bandas.forEach((b, i) => {
    const col = COLUMNAS_BANDA[i];
    if (b && col) rect(m, col[0], FILAS_BANDA[0], col[1] - col[0] + 1, FILAS_BANDA[1] - FILAS_BANDA[0] + 1, BANDA[b]);
  });
  if (quemada) { // cuerpo carbonizado y grietas entre las bandas
    reemplazar(m, { B: "b", b: "d", d: "m" });
    for (const [x, y] of [[18, 5], [19, 6], [22, 10], [23, 9], [27, 6], [28, 7], [32, 11]] as const) px(m, x, y, "k");
  }
  return texto(contornear(m));
}

// ---------- LED 5 mm, 24x40 (ánodo = pata larga a la derecha, cátodo = pata corta y borde plano a la izquierda) ----------
export type EstadoLedSprite = "apagado" | "tenue" | "encendido" | "danado";
/** Pocos rayos: dos arriba, dos en diagonal y uno a cada lado. */
const RAYOS: readonly (readonly [number, number])[] = [[11, 0], [12, 0], [3, 1], [20, 1], [1, 9], [22, 9]];

export function led(color: NombreLed, estado: EstadoLedSprite): string[] {
  const m = lienzo(24, 40);
  elipse(m, 11.5, 10, 8, 8.2, "1"); // domo
  rect(m, 4, 10, 16, 16, "1"); // cuerpo cilíndrico
  rect(m, 4, 26, 18, 2, "1"); // reborde; sin saliente a la izquierda = lado plano del cátodo
  for (let y = 0; y < 28; y++)
    for (let x = 0; x < 24; x++) {
      if (ver(m, x, y) !== "1") continue;
      if (x >= 18 || (x === 17 && y % 2 === 0) || y === 25 || y === 27) px(m, x, y, "2");
      else if (((x - 10.5) / 3.2) ** 2 + ((y - 12) / 5) ** 2 <= 1) px(m, x, y, "4");
    }
  for (const [x, y] of [[8, 4], [7, 5], [6, 6], [6, 7], [6, 8], [6, 9]] as const) if (ver(m, x, y) !== ".") px(m, x, y, "3");
  rect(m, 15, 28, 1, 12, "M"); rect(m, 16, 28, 1, 12, "m"); // ánodo (larga)
  rect(m, 7, 28, 1, 6, "M"); rect(m, 8, 28, 1, 6, "m"); // cátodo (corta)
  const c = LED_COLOR[color];
  if (estado === "encendido") {
    reemplazar(m, { "1": c.encendido, "2": c.bordeOn, "3": color === "blanco" ? "S" : "w", "4": c.encendido });
  } else if (estado === "tenue") { // brillo bajo: cuerpo apagado con el núcleo del color, sin halo ni rayos
    reemplazar(m, { "1": c.apagado, "2": c.bordeOff, "3": c.brilloOff, "4": c.encendido });
  } else {
    reemplazar(m, { "1": c.apagado, "2": c.bordeOff, "3": c.brilloOff, "4": c.apagado });
  }
  if (estado === "danado") {
    for (const [x, y] of [[13, 3], [14, 3], [14, 4], [15, 4], [15, 5], [16, 5], [16, 6], [17, 6]] as const) if (ver(m, x, y) !== ".") px(m, x, y, "n");
    for (const [x, y] of [[11, 3], [11, 4], [10, 5], [10, 6], [11, 7], [12, 8], [12, 9], [11, 10], [11, 11], [10, 12], [10, 13], [9, 14], [13, 8], [14, 9]] as const)
      if (ver(m, x, y) !== ".") px(m, x, y, "k");
  }
  const sal = contornear(m);
  if (estado === "encendido") {
    // Halo sutil: anillo punteado del tono oscuro del color alrededor del domo, y unos pocos rayos.
    for (let y = 0; y < 22; y++)
      for (let x = 0; x < 24; x++) {
        const d = Math.hypot(x - 11.5, y - 10);
        if (ver(sal, x, y) === "." && d <= 11.2 && ((d <= 10 && (x + y) % 2 === 0) || (d > 10 && x % 2 === 0 && y % 2 === 0))) px(sal, x, y, c.apagado);
      }
    for (const [x, y] of RAYOS) px(sal, x, y, c.encendido);
  }
  return texto(sal);
}

// ---------- pilas ----------
/** Pila AA horizontal, 48x18: polo − a la izquierda (plano), polo + a la derecha (botón), rotulados. */
export function pilaAA(): string[] {
  const m = lienzo(48, 18);
  rect(m, 2, 2, 42, 14, "n"); // envoltura
  rect(m, 2, 2, 3, 14, "M"); rect(m, 2, 2, 3, 2, "h"); rect(m, 4, 2, 1, 14, "m"); // tapa plana del polo −
  rect(m, 5, 2, 1, 14, "k"); // junta
  rect(m, 6, 2, 28, 1, "e"); rect(m, 6, 3, 28, 1, "m"); // brillo superior de la envoltura
  rect(m, 34, 2, 10, 14, "D"); rect(m, 34, 2, 10, 1, "y"); rect(m, 34, 14, 10, 2, "d"); // zona dorada del polo +
  rect(m, 34, 2, 1, 14, "k");
  rect(m, 44, 6, 3, 6, "M"); rect(m, 44, 6, 3, 1, "h"); rect(m, 44, 11, 3, 1, "m"); // botón +
  rotular(m, 2, 6, "-", "n"); // − sobre la tapa plana (separado del valor: no debe leerse «−1,5 V»)
  rotular(m, 11, 6, "1.5V", "w");
  rotular(m, 38, 6, "+", "n"); // + rotulado sobre el dorado
  return texto(contornear(m));
}

/** Pila de 9 V vertical, 28x48: dos broches arriba, rotulados − (izq., hexagonal grande) y + (der., pequeño). */
export function pila9V(conRotulo = true): string[] {
  const m = lienzo(28, 48);
  rect(m, 3, 9, 22, 36, "n"); // cuerpo
  rect(m, 3, 9, 22, 6, "M"); rect(m, 3, 9, 22, 1, "h"); rect(m, 3, 14, 22, 1, "m"); // tapa metálica
  rect(m, 4, 15, 1, 29, "m"); // brillo lateral
  rect(m, 3, 17, 22, 2, "D"); rect(m, 3, 41, 22, 3, "D"); // franjas doradas
  // broche − (hexágono grande, a la izquierda) y + (botón pequeño, a la derecha)
  rect(m, 5, 4, 8, 5, "M"); for (const x of [5, 12]) { px(m, x, 4, "."); px(m, x, 8, "."); }
  rect(m, 6, 4, 6, 1, "h"); rect(m, 5, 5, 2, 3, "h"); px(m, 9, 6, "k"); px(m, 8, 6, "k"); rect(m, 6, 8, 6, 1, "m");
  rect(m, 17, 5, 6, 4, "M"); px(m, 17, 5, "."); px(m, 22, 5, "."); rect(m, 18, 5, 4, 1, "h"); rect(m, 17, 6, 1, 2, "h"); rect(m, 18, 8, 4, 1, "m");
  pegar(m, 8, 10, ["...", "nnn", "..."]);
  pegar(m, 19, 10, [".n.", "nnn", ".n."]);
  if (conRotulo) rotular(m, 7, 21, "9V", "w", 2); // sin rótulo cuando la tensión no es 9 V (la etiqueta va aparte)
  return texto(contornear(m));
}

// ---------- cables ----------
const CABLE: Readonly<Record<"rojo" | "negro", { hl: string; base: string; sh: string }>> = {
  rojo: { hl: "o", base: "r", sh: "R" },
  negro: { hl: "m", base: "n", sh: "n" },
};
export type ColorCable = keyof typeof CABLE;

/** Segmento recto horizontal, 32x8 (núcleo de 4 px). */
export function cableRecto(color: ColorCable): string[] {
  const c = CABLE[color];
  const m = lienzo(32, 8);
  rect(m, 0, 2, 32, 1, c.hl); rect(m, 0, 3, 32, 2, c.base); rect(m, 0, 5, 32, 1, c.sh);
  return texto(contornear(m));
}
/** Esquina: entra por la izquierda y sale hacia abajo, 16x16. */
export function cableEsquina(color: ColorCable): string[] {
  const c = CABLE[color];
  const m = lienzo(16, 16);
  for (let y = 6; y < 16; y++)
    for (let x = 0; x < 10; x++) {
      const enH = y <= 9 && x <= 9;
      const enV = x >= 6 && y >= 6;
      if (!enH && !enV) continue;
      if (x === 9 && y === 6) continue; // esquina exterior redondeada
      let col = c.base;
      if (y === 6 && x <= 8) col = c.hl;
      else if (x === 6 && y >= 10) col = c.hl;
      else if (x === 9 && y >= 7) col = c.sh;
      else if (y === 9 && x < 6) col = c.sh;
      px(m, x, y, col);
    }
  return texto(contornear(m));
}

// ---------- protoboard, 54x44: 10 columnas x 5 filas + riel + (rojo) y riel − (azul) ----------
export const PROTOBOARD_COLUMNAS = 10;
export const PROTOBOARD_FILAS = 5;
export function protoboard(): string[] {
  const m = lienzo(54, 44);
  rect(m, 1, 1, 52, 42, "f");
  rect(m, 1, 1, 52, 1, "w"); rect(m, 1, 1, 1, 42, "w"); // luz arriba-izquierda
  rect(m, 1, 42, 52, 1, "F"); rect(m, 52, 1, 1, 42, "F");
  rect(m, 5, 3, 45, 1, "r"); rect(m, 5, 40, 45, 1, "u"); // franjas de los rieles
  pegar(m, 3, 5, [".r.", "rrr", ".r."]);
  pegar(m, 3, 35, ["...", "uuu", "..."]);
  const agujero = (x: number, y: number) => { rect(m, x, y, 2, 2, "k"); px(m, x, y + 1, "n"); };
  for (let i = 0; i < PROTOBOARD_COLUMNAS; i++) {
    const x = 8 + 4 * i;
    agujero(x, 6); // riel +
    agujero(x, 36); // riel −
    for (let j = 0; j < PROTOBOARD_FILAS; j++) agujero(x, 13 + 4 * j);
  }
  return texto(contornear(m));
}
/** Centro (en píxeles de sprite) del agujero de la columna c (0-9) y fila f (0-4). */
export const agujeroProtoboard = (c: number, f: number) => ({ x: 9 + 4 * c, y: 14 + 4 * f });

// ---------- icono de verificación, 7x6 ----------
export const CHECK: string[] = texto(contornear((() => {
  const m = lienzo(9, 8);
  pegar(m, 1, 1, ["......g", ".....gg", "g...gg.", "gg.gg..", ".ggg...", "..g...."]);
  return m;
})()));

// ---------- POD: cápsula en vista lateral, 64x24, nariz a la derecha ----------
export type EstadoZona = "danada" | "reparada";
export type EstadosPod = readonly [EstadoZona, EstadoZona, EstadoZona];
export const VARIANTES_POD = [
  { nombre: "Pod A", acento: "u" },
  { nombre: "Pod B", acento: "o" },
  { nombre: "Pod C", acento: "v" },
] as const;
export const ZONAS_POD = ["Luces y diodos", "Batería", "Resistencia y placa"] as const;
export const TODO_DANADO: EstadosPod = ["danada", "danada", "danada"];
export const TODO_REPARADO: EstadosPod = ["reparada", "reparada", "reparada"];

// Iconos de zona, 11x6 (dentro de la ventana oscura de cada zona)
export const ICONOS_ZONA: Readonly<Record<number, Readonly<Record<EstadoZona, readonly string[]>>>> = {
  0: {
    reparada: ["...........", ".yyy...yyy.", "ywwwy.ywwwy", ".yyy...yyy.", "...........", "..........."],
    danada: ["...........", ".nnn...eee.", "nnMnn.eeMee", ".nMn...eee.", "...........", "..........."],
  },
  1: {
    reparada: ["...........", ".MMMMMMMM..", ".MggggggMM.", ".MggggggMM.", ".MMMMMMMM..", "..........."],
    danada: ["...........", ".MMMMMMMM..", ".MrnnnnM...", ".MnnMnnM.y.", ".MMMMMMMM..", "..........."],
  },
  2: {
    reparada: ["...........", "MMbrbqbDbMM", "MMdrdqdDdMM", "...........", "DDDDDDDDDDD", "..........."],
    danada: ["...........", "MMbbnnnbb.M", "MMddnnndd..", ".....y.....", "DDDDD..DDDD", "..........."],
  },
};

function casco(v: number): Mat {
  const a = VARIANTES_POD[v]!.acento;
  const m = lienzo(64, 24);
  rect(m, 8, 6, 48, 12, "M");
  elipse(m, 8, 11.5, 4.4, 5.9, "M"); // cola redondeada
  if (v === 0) elipse(m, 55, 11.5, 6.4, 5.9, "M");
  else if (v === 1) { rect(m, 56, 6, 5, 12, "M"); px(m, 60, 6, "."); px(m, 60, 17, "."); }
  else elipse(m, 53, 11.5, 8.4, 5.9, "M");
  rect(m, 1, 9, 3, 6, "m"); rect(m, 1, 10, 1, 4, "n"); rect(m, 1, 9, 3, 1, "M"); // tobera
  for (let y = 0; y < 24; y++)
    for (let x = 0; x < 64; x++) {
      if (ver(m, x, y) !== "M") continue;
      const c = y === 6 ? "h" : y >= 12 ? "m" : "M";
      px(m, x, y, x >= 57 && y > 6 && y < 17 ? a : x === 7 ? a : c);
    }
  // aletas y cuerpos auxiliares por variante
  const fila = (y: number, x0: number, x1: number, c: string) => rect(m, x0, y, x1 - x0 + 1, 1, c);
  if (v === 0) { fila(2, 12, 14, "M"); fila(3, 12, 16, "M"); fila(4, 11, 18, "m"); fila(5, 11, 19, "m"); }
  if (v === 1) {
    fila(18, 8, 16, "M"); fila(19, 8, 14, "m"); fila(20, 7, 12, "m"); fila(21, 7, 9, "m");
    fila(4, 28, 33, "M"); fila(5, 27, 34, "m");
  }
  if (v === 2) {
    fila(18, 21, 46, "M"); fila(19, 20, 47, a); fila(20, 21, 46, "m");
    fila(4, 25, 39, "M"); fila(5, 24, 40, "m");
  }
  for (const x of [23, 39, 55]) rect(m, x, 6, 1, 12, "k"); // juntas entre zonas
  return m;
}

export function pod(variante: number, estados: EstadosPod): string[] {
  const m = casco(variante);
  const grietas: [number, number][] = [];
  estados.forEach((estado, z) => {
    const zs = 8 + 16 * z;
    if (estado === "danada")
      for (let y = 6; y < 18; y++)
        for (let x = zs; x < zs + 15; x++) {
          const c = ver(m, x, y);
          if (c === "h") px(m, x, y, "M");
          else if (c === "M") px(m, x, y, "m");
        }
    rect(m, zs + 1, 8, 13, 8, "k"); // ventana de la zona
    rect(m, zs + 2, 9, 11, 6, "x");
    pegar(m, zs + 2, 9, ICONOS_ZONA[z]![estado]);
    rect(m, zs + 6, 16, 3, 1, estado === "reparada" ? "g" : "r"); // testigo de estado
    if (estado === "danada") {
      for (const [dx, y] of [[4, 6], [5, 7], [11, 16], [12, 17], [10, 17]] as const) grietas.push([zs + dx, y]);
      for (const [dx, y] of [[9, 6], [10, 6], [11, 6], [12, 6], [10, 7], [11, 7], [12, 7], [13, 7], [1, 17], [2, 17], [3, 17]] as const) px(m, zs + dx, y, "n");
    }
  });
  for (const [x, y] of grietas) px(m, x, y, "k");
  const sal = contornear(m);
  estados.forEach((estado, z) => {
    if (estado !== "danada") return;
    const zs = 8 + 16 * z;
    for (const [dx, y, c] of [[11, 4, "y"], [12, 3, "o"], [3, 3, "y"], [2, 4, "o"], [7, 2, "y"]] as const)
      if (ver(sal, zs + dx, y) === ".") px(sal, zs + dx, y, c);
  });
  return texto(sal);
}

// ---------- iconos de hito para la franja del pod (se dibujan a x2) ----------
export function hitoLuces(): string[] {
  const m = lienzo(14, 16);
  elipse(m, 6.5, 5.5, 4.6, 4.8, "r");
  rect(m, 2, 5, 10, 6, "r");
  rect(m, 2, 11, 11, 1, "r"); // reborde, con lado plano a la izquierda
  rect(m, 11, 3, 1, 8, "R"); px(m, 10, 8, "R"); px(m, 10, 10, "R");
  for (const [x, y] of [[4, 3], [3, 4], [3, 5], [3, 6]] as const) px(m, x, y, "w");
  rect(m, 9, 12, 1, 4, "M"); rect(m, 4, 12, 1, 2, "M"); // ánodo largo (der.), cátodo corto (izq.)
  return texto(contornear(m));
}
export function hitoBateria(): string[] {
  const m = lienzo(18, 10);
  rect(m, 1, 1, 13, 8, "n"); rect(m, 1, 1, 13, 1, "m");
  rect(m, 1, 1, 2, 8, "M"); rect(m, 3, 1, 1, 8, "k");
  rect(m, 9, 1, 5, 8, "D"); rect(m, 9, 1, 5, 1, "y");
  rect(m, 14, 3, 2, 4, "M");
  pegar(m, 10, 3, [".n.", "nnn", ".n."]);
  rect(m, 5, 4, 3, 1, "w"); // símbolo −
  return texto(contornear(m));
}
export function hitoResistencia(): string[] {
  const m = lienzo(18, 10);
  rect(m, 0, 4, 18, 1, "M"); rect(m, 0, 5, 18, 1, "m");
  rect(m, 3, 2, 12, 6, "b"); rect(m, 3, 2, 12, 1, "B"); rect(m, 3, 7, 12, 1, "d");
  for (const [x, y] of [[3, 2], [3, 7], [14, 2], [14, 7]] as const) px(m, x, y, ".");
  for (const [x, c] of [[5, "q"], [7, "n"], [9, "r"], [12, "D"]] as const) rect(m, x, 3, 1, 4, c);
  return texto(contornear(m));
}

// ---------- catálogo (lo usan la guía y los tests) ----------
const BANDAS_EJEMPLO: Bandas4 = ["marron", "negro", "rojo", "dorado"]; // 1 kΩ ±5 %
const ESTADOS_ZONA: EstadoZona[] = ["danada", "reparada"];

export const SPRITES: Record<string, Sprite> = (() => {
  const s: Record<string, Sprite> = { resistencia: resistencia(BANDAS_EJEMPLO) };
  for (const c of ["rojo", "verde", "amarillo", "azul", "blanco"] as const)
    for (const e of ["apagado", "tenue", "encendido", "danado"] as const) s[`led-${c}-${e}`] = led(c, e);
  s["pila-AA"] = pilaAA();
  s["pila-9V"] = pila9V();
  s["pila-9V-sin-rotulo"] = pila9V(false);
  s["resistencia-quemada"] = resistencia(BANDAS_EJEMPLO, true);
  for (const c of ["rojo", "negro"] as const) { s[`cable-recto-${c}`] = cableRecto(c); s[`cable-esquina-${c}`] = cableEsquina(c); }
  s.protoboard = protoboard();
  s.check = CHECK;
  s["hito-luces"] = hitoLuces();
  s["hito-bateria"] = hitoBateria();
  s["hito-resistencia"] = hitoResistencia();
  for (let v = 0; v < 3; v++)
    for (const a of ESTADOS_ZONA) for (const b of ESTADOS_ZONA) for (const c of ESTADOS_ZONA)
      s[`pod-${v}-${a[0]}${b[0]}${c[0]}`] = pod(v, [a, b, c]);
  return s;
})();
