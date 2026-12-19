/**
 * Carga del kit de arte (PNG sueltos de public/arte/ + fuente pixel) y atajos para pintarlo en Phaser.
 * Escala entera: 1 px de sprite = `k` px de pantalla (4 en taller y UI, según arte/README.md).
 */
import * as Phaser from "phaser";
import { colorDe } from "./colores";
import { CSS, FUENTE_PIXEL, PALETA } from "./paleta";
import { infoFusible } from "./colores";
import { PIEZAS_CODIGO } from "./pixeles";
import { ANIMACIONES, type Montaje, sprite, SPRITES } from "./sprites";
import { aPixel, CONSEJOS, unidades } from "./vista"; // glifos que la fuente no trae

export const FUENTE = "pixel";
/** Fuente de títulos de panel (k = 3, letras claras sobre fondo oscuro): Pixel Game, generada con scripts/generar-fuente.py. Es ilegible en botones claros, en el logo y a tamaño pequeño: ahí se usa FUENTE. */
export const FUENTE_TITULO = "titulo";
/** Legibilidad (13-nov): espacio extra entre letras de la fuente pixel, en px de sprite (×k en pantalla). 0 = como antes (respaldo); 0,5 = +1 px a k = 2. Único sitio. */
export const ESPACIADO = 0.5;
/** Escala tipográfica mínima (k de `letras`). */
export const MIN_K = 2;

/**
 * Carga el kit en el preload de la escena que lo usa (las texturas quedan para todo el juego). La Sala lo precarga
 * en segundo plano (luego `s.load.start()`) para que el Taller no quede en negro tras la cuenta. Mientras carga
 * muestra «Cargando taller… n %» en `y` (la escena se pinta durante su preload).
 */
export function cargarArte(s: Phaser.Scene, y = 320) {
  texturasCodigo(s);
  // shortcut: ~180 PNG sueltos (pocos KB en total); si la carga en móvil se nota lenta, empaquetarlos en un atlas.
  s.load.setPath("arte/");
  for (const x of SPRITES) if (!s.textures.exists(x.nombre)) s.load.image(x.nombre, x.archivo);
  // Si una escena se paró cargando, sus ~32 descargas en vuelo igual terminan y pueblan la textura: no re-añadirla (daba «Texture key already in use»).
  s.load.on("addfile", (_k: string, _t: string, _l: unknown, file: Phaser.Loader.File) => {
    const añadir = file.addToCache.bind(file);
    file.addToCache = () => { if (file.type !== "image" || !s.textures.exists(file.key)) añadir(); };
  });
  if (!s.cache.bitmapFont.exists(FUENTE)) s.load.bitmapFont(FUENTE, "ui/fuente_pixel.png", "ui/fuente_pixel.xml");
  if (!s.cache.bitmapFont.exists(FUENTE_TITULO)) s.load.bitmapFont(FUENTE_TITULO, "ui/fuente_titulo.png", "ui/fuente_titulo.xml");
  s.load.setPath("");
  // Sin nada que cargar el preload no emite "complete": el aviso solo se crea si hay archivos en cola.
  const aviso = s.load.list.size ? s.add.text(180, y, "Cargando taller… 0 %", { fontFamily: FUENTE_PIXEL, fontSize: "16px", color: CSS.niebla }).setOrigin(0.5) : null;
  const progreso = (f: number) => aviso?.setText(`Cargando taller… ${Math.round(f * 100)} %`);
  // Consejo de electrónica bajo el porcentaje, cambia cada ~3 s (setInterval: el reloj de la escena no corre durante el preload).
  let n = Math.floor(Math.random() * CONSEJOS.length);
  const consejo = aviso ? s.add.text(180, y + 30, CONSEJOS[n]!, { fontFamily: FUENTE_PIXEL, fontSize: "14px", color: CSS.ambar, align: "center", wordWrap: { width: 300 } }).setOrigin(0.5, 0) : null;
  // Multímetro dibujado con una flecha: para qué sirve (≤ 8 palabras); lo dibujado se destruye al terminar la carga.
  const mm = aviso ? s.add.graphics() : null;
  mm?.fillStyle(PALETA.pizarra, 1).fillRoundedRect(150, y + 96, 60, 38, 6).lineStyle(2, PALETA.ambar, 1).strokeRoundedRect(150, y + 96, 60, 38, 6)
    .lineStyle(2, PALETA.marfil, 1).beginPath().arc(180, y + 124, 14, Math.PI * 1.15, Math.PI * 1.85).strokePath().lineStyle(2, PALETA.coral, 1).lineBetween(180, y + 124, 188, y + 111)
    .fillStyle(PALETA.coral, 1).fillCircle(165, y + 130, 3).fillStyle(PALETA.noche, 1).fillCircle(195, y + 130, 3).lineStyle(2, PALETA.marfil, 1).strokeCircle(195, y + 130, 3)
    .fillStyle(PALETA.ambar, 1).fillTriangle(180, y + 142, 172, y + 154, 188, y + 154);
  const uso = aviso ? s.add.text(180, y + 160, "Arrastra las piezas, prueba y observa qué pasa.", { fontFamily: FUENTE_PIXEL, fontSize: "14px", color: CSS.ambarClaro, align: "center", wordWrap: { width: 300 } }).setOrigin(0.5, 0) : null;
  const rota = consejo && window.setInterval(() => consejo.setText(CONSEJOS[++n % CONSEJOS.length]!), 3000);
  // La fuente puede llegar después del primer pintado: Phaser no repinta solo, se le vuelve a dar la familia.
  void document.fonts?.load(`16px ${FUENTE_PIXEL}`, "a B25") /* con "B25" baja también Claras.ttf */.then(() => { for (const t of [aviso, consejo, uso]) if (t?.active) t.setFontFamily(FUENTE_PIXEL); });
  s.load.on("progress", progreso);
  if (rota) s.events.once("shutdown", () => clearInterval(rota)); // escena parada en pleno preload: "complete" no llega
  s.load.once("complete", () => {
    s.load.off("progress", progreso);
    aviso?.destroy();
    consejo?.destroy(); mm?.destroy(); uso?.destroy();
    if (rota) clearInterval(rota);
    for (const k of [...SPRITES.map((x) => x.nombre).filter((n) => !SUAVES[n]), FUENTE]) s.textures.get(k).setFilter(Phaser.Textures.FilterMode.NEAREST);
    for (const x of ANIMACIONES) {
      if (!s.anims.exists(x.clave)) s.anims.create({ key: x.clave, frames: x.frames.map((key) => ({ key })), frameRate: x.frameRate, repeat: x.repeat });
    }
  });
}

/**
 * Botones y paneles con degradado continuo (20-nov, crítica «degradado fluido, sin bandas, un solo delineado»): se dibujan con canvas a
 * 4 px de textura por px de sprite, sustituyen a los PNG de 14 px de alto (que escalonaban el degradado) y se estiran en 9 cortes.
 * `b` = borde del corte en px de textura; `r` = radio de las esquinas; `luz`/`sombra` = extremos del degradado vertical.
 */
export const SUAVES: Record<string, { w: number; h: number; b: number; r: number; luz: number; sombra: number; borde: number; ancho: number; hueco?: boolean }> = {
  boton_primario: { w: 176, h: 56, b: 16, r: 12, luz: 0x6fc08e, sombra: 0x3f8b65, borde: 0x2c6648, ancho: 2 },
  boton_secundario: { w: 176, h: 56, b: 16, r: 12, luz: 0x424e72, sombra: 0x2a3252, borde: 0x636a8c, ancho: 2 },
  panel_oscuro: { w: 72, h: 72, b: 16, r: 12, luz: 0x1d2440, sombra: 0x141a2e, borde: 0x4a4d68, ancho: 2 },
  panel_fondo: { w: 72, h: 72, b: 16, r: 16, luz: 0x1c2238, sombra: 0x121726, borde: 0, ancho: 0 }, // panel de juego a todo el ancho: sin contorno (sin línea azul de layout)
  recuadro_resaltado: { w: 72, h: 72, b: 16, r: 12, luz: 0, sombra: 0, borde: PALETA.ambar, ancho: 3, hueco: true }, // foco de la guía: ámbar continuo en lugar del cian punteado
  panel_alerta: { w: 72, h: 72, b: 16, r: 12, luz: 0x3c2428, sombra: 0x28181f, borde: PALETA.coral, ancho: 2 },
};
const FACTOR_SUAVE = 4; // px de textura por px de sprite

function texturasSuaves(s: Phaser.Scene) {
  const hex = (c: number) => `#${c.toString(16).padStart(6, "0")}`;
  for (const [nombre, d] of Object.entries(SUAVES)) {
    if (s.textures.exists(nombre)) continue;
    const t = s.textures.createCanvas(nombre, d.w, d.h)!, c = t.getContext(), m = d.ancho / 2;
    const g = c.createLinearGradient(0, 0, 0, d.h); // dos paradas: mezcla lineal, sin raya de luz
    g.addColorStop(0, hex(d.luz)); g.addColorStop(1, hex(d.sombra));
    c.beginPath(); c.roundRect(m, m, d.w - d.ancho, d.h - d.ancho, d.r); if (!d.hueco) { c.fillStyle = g; c.fill(); }
    if (d.ancho) { c.lineWidth = d.ancho; c.strokeStyle = hex(d.borde); c.stroke(); }
    t.refresh();
    t.setFilter(Phaser.Textures.FilterMode.LINEAR);
  }
}

/**
 * Fondo del circuito (20-nov): una protoboard crema con rejilla de agujeros (paso de 8 px) y rieles rojo/azul, montada en un panel de compuerta metálico
 * con tornillos y remaches (reparar un pod = abrir su panel de servicio). 360×178 px, 1 px de textura = 1 px de pantalla; el rótulo lo pone el Taller con la fuente.
 */
function texturaProtoboard(s: Phaser.Scene) {
  if (s.textures.exists("protoboard")) return;
  const t = s.textures.createCanvas("protoboard", 360, 178)!, c = t.getContext();
  const r = (x: number, y: number, w: number, h: number, col: number) => { c.fillStyle = `#${col.toString(16).padStart(6, "0")}`; c.fillRect(x, y, w, h); };
  const disco = (x: number, y: number, rad: number, col: number) => { c.fillStyle = `#${col.toString(16).padStart(6, "0")}`; c.beginPath(); c.arc(x, y, rad, 0, Math.PI * 2); c.fill(); };
  const X = 8, Y = 20, W = 344, H = 150; // la placa; alrededor, el marco metálico (arriba 20 px para el rótulo)
  r(0, 0, 360, 178, 0x3a4264); r(0, 0, 360, 2, 0x5d6690); r(0, 0, 2, 178, 0x5d6690); r(0, 176, 360, 2, 0x232a45); r(358, 0, 2, 178, 0x232a45); // metal con bisel
  for (let x = 28; x <= 332; x += 24) if (x < 84 || x > 276) { disco(x, 10, 2, 0x232a45); r(x - 1, 9, 1, 1, 0x7a84a8); } // remaches; el centro es del rótulo
  r(X - 2, Y - 2, W + 4, H + 4, 0x232a45); r(X, Y, W, H, 0xe4d9be); // placa hundida
  r(X, Y, W, 1, 0xf0e8d4); r(X, Y + H - 1, W, 1, 0xc9bd9f);
  const hueco = (x: number, y: number) => { r(x - 1, y - 1, 3, 3, 0xaa9f84); r(x - 1, y - 1, 2, 2, 0x6f6750); }; // centrado en (x, y): ahí entran patas y puentes
  for (let x = X + 12; x < X + W - 4; x += 8) {
    hueco(x, 30); hueco(x, 160); // huecos de los dos rieles
    for (let y = 44; y <= 148; y += 8) if (y < 90 || y > 100) hueco(x, y); // dos bloques de filas; en medio, el canal
  }
  r(X + 6, 94, W - 12, 6, 0xcfc19f); r(X + 6, 94, W - 12, 1, 0xbcae8a); // canal central
  r(X + 4, 23, W - 8, 2, 0xe0705f); r(X + 4, 36, W - 8, 1, 0xd2c7a8); // riel + (rojo) arriba
  r(X + 4, 166, W - 8, 2, 0x5c7fd0); r(X + 4, 154, W - 8, 1, 0xd2c7a8); // riel − (azul) abajo
  for (const [x, y, rad] of [[12, 10, 5], [348, 10, 5]] as const) { disco(x, y, rad, 0x232a45); disco(x, y, rad - 1, 0x9aa9bf); r(x - 3, y, 6, 1, 0x3a4264); r(x, y - 3, 1, 6, 0x3a4264); } // tornillos de cabeza en cruz
  for (const x of [4, 356, 180]) disco(x, 174, 1.5, 0x232a45); // remaches abajo
  t.refresh();
  t.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

/** Texturas de las piezas dibujadas por código (pixeles.ts: motor, interruptor, LED quemado, fusibles del nivel 2, batería de 3,7 V): se crean una vez, sin descarga, y valen en todas las escenas. */
export function texturasCodigo(s: Phaser.Scene) {
  texturasSuaves(s);
  texturaProtoboard(s);
  for (const [nombre, dibujar] of Object.entries(PIEZAS_CODIGO)) {
    if (s.textures.exists(nombre)) continue;
    const { w, h, px } = dibujar(), t = s.textures.createCanvas(nombre, w, h)!, ctx = t.getContext(), datos = ctx.createImageData(w, h);
    px.forEach((c, i) => { if (c >= 0) datos.data.set([(c >> 16) & 255, (c >> 8) & 255, c & 255, 255], i * 4); });
    ctx.putImageData(datos, 0, 0);
    t.refresh();
    t.setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
}

const origen = (nombre: string) => sprite(nombre)?.origen ?? { x: 0, y: 0 };

/** Imagen del kit con su origen del atlas. */
export const img = (s: Phaser.Scene, x: number, y: number, nombre: string, k = 4) => {
  const o = origen(nombre);
  return s.add.image(x, y, nombre).setOrigin(o.x, o.y).setScale(k);
};

/** Sprite animado (clave de animación del atlas). */
export const anim = (s: Phaser.Scene, x: number, y: number, clave: string, k = 4) => {
  const primero = s.anims.get(clave)!.frames[0]!.textureKey;
  const o = origen(primero);
  return s.add.sprite(x, y, primero).setOrigin(o.x, o.y).setScale(k).play(clave);
};

/** Panel o botón nine-slice del kit, de `w`×`h` px de pantalla, centrado en (x, y). */
export const marco = (s: Phaser.Scene, x: number, y: number, nombre: string, w: number, h: number, k = 4) => {
  const d = SUAVES[nombre];
  if (d) { const e = k / FACTOR_SUAVE; return s.add.nineslice(x, y, nombre, undefined, w / e, h / e, d.b, d.b, d.b, d.b).setScale(e); } // textura de 4 px por px de sprite: escala k/4
  const n = sprite(nombre)?.nineSlice;
  return s.add.nineslice(x, y, nombre, undefined, w / k, h / k, n?.izq ?? 0, n?.der ?? 0, n?.arr ?? 0, n?.aba ?? 0).setScale(k);
};

/** Texto con la fuente pixel del kit (glifos de 8 px de alto × k). Ancho ≈ 4·k px por letra. `fuente`: FUENTE_TITULO solo con k = 3. */
export const letras = (s: Phaser.Scene, x: number, y: number, t: string, k = 2, color: number = PALETA.marfil, fuente = FUENTE) => {
  k = Math.max(k, MIN_K); // escala tipográfica: etiqueta/texto = 2 (16 px de alto), título = 3 o 4; nada por debajo de 2 (legible en móvil 360x640)
  const prepara = (v: string) => (fuente === FUENTE ? unidades(aPixel(v)) : aPixel(v)); // la fuente de títulos no trae esos glifos
  const b = s.add.bitmapText(x, y, fuente, prepara(t), 8 * k).setTint(color), poner = b.setText.bind(b);
  if (fuente === FUENTE && ESPACIADO && k < 3) { // el texto grande ya tiene 1 px de aire entre letras: más espacio rompía las palabras (APRENDER, LOGROS)
    b.setLetterSpacing(ESPACIADO);
    const ajusta = b.setMaxWidth.bind(b); // Phaser parte las líneas sin contar el espaciado (letra ≈ 3 u de avance): se reduce el ancho para que el texto no se salga
    b.setMaxWidth = (w, c) => ajusta(w ? (w * 3) / (3 + ESPACIADO) : w, c);
  }
  b.setText = (v) => poner(prepara(String(v))); // los setText posteriores (avisos, globo) también pasan por aquí
  return b;
};

/** Área táctil invisible (para que el objetivo mida ≥ 44 px aunque el dibujo sea menor). */
export const toque = (s: Phaser.Scene, x: number, y: number, w: number, h: number, fn: () => void) =>
  s.add.zone(x, y, w, h).setInteractive({ useHandCursor: true }).on("pointerdown", fn);

/** Diodo en pixel art (triángulo + barra; la franja ámbar es el cátodo), 12×11 px de sprite a escala `k`. Centrado en (x, y). */
export function diodo(s: Phaser.Scene, x: number, y: number, k = 3, giro = false) {
  const g = s.add.graphics(), px = (c: number, f: number, w: number, h: number, color: number) => g.fillStyle(color).fillRect(x + ((giro ? 12 - c - w : c) - 6) * k, y + (f - 5) * k, w * k, h * k);
  px(0, 5, 12, 1, 0x8a94a6); // patillas
  for (let c = 1; c <= 7; c++) { const m = 4 - Math.floor(((c - 1) * 5) / 7); px(c, 5 - m, 1, 2 * m + 1, 0xd8dee9); } // triángulo hacia el cátodo
  px(8, 0, 2, 11, 0xe0a43c); // franja del cátodo
  return g;
}

/** Nivel 3: resistencia con sus 4 bandas (nombres de color) en pixel art, 18×8 px de sprite a escala `k`. Centrada en (x, y). */
export function resistenciaBandas(s: Phaser.Scene, x: number, y: number, k: number, nombres: readonly string[]) {
  const g = s.add.graphics(), px = (c: number, f: number, w: number, h: number, color: number) => g.fillStyle(color).fillRect(x + (c - 9) * k, y + (f - 4) * k, w * k, h * k);
  px(0, 3, 18, 2, 0x8a94a6); // patillas
  px(2, 0, 14, 8, 0xd8b890); px(1, 1, 1, 6, 0xd8b890); px(16, 1, 1, 6, 0xd8b890); // cuerpo con extremos redondeados
  nombres.forEach((n, i) => px((nombres.length === 5 ? [2, 5, 8, 11, 14] : [3, 6, 9, 13])[i]!, 0, 2, 8, colorDe(n).hex));
  return g;
}

/** Grosor (px de sprite) del hilo de un fusible de vidrio según sus amperios: más amperios, hilo más grueso. */
const GRUESOR: Record<number, number> = { 0.5: 1, 1: 2, 2: 3, 5: 5, 10: 3, 15: 5, 20: 7 };

/** Nivel 3: fusible por su aspecto. Vidrio 5x20 (corto) o 6,3x32 (largo) con hilo recto fino (F, rápido; tapas con banda roja) o resorte (T, lento; banda azul); cuchilla de coche del color de sus amperios. Centrado en (x, y). */
export function fusibleGraf(s: Phaser.Scene, x: number, y: number, k: number, id: string) {
  const f = infoFusible(id), g = s.add.graphics();
  if (!f) return g;
  const px = (c: number, r: number, w: number, h: number, color: number, alpha = 1) => g.fillStyle(color, alpha).fillRect(x + c * k, y + r * k, w * k, h * k);
  if (f.tipo === "cuchilla") { // 14×16 px: cuerpo de color, ventana con el hilo y dos patas
    px(-7, -8, 14, 11, f.color!.hex); px(-4, -6, 8, 4, PALETA.marfil, 0.55); px(-3, -4, 6, 1, 0x4a4a52); px(-3, -4, 1, 3, 0x4a4a52); px(2, -4, 1, 3, 0x4a4a52);
    px(-5, 3, 3, 5, 0xb0b0b8); px(2, 3, 3, 5, 0xb0b0b8);
    return g;
  }
  const w = f.grande ? 28 : 18, h = f.grande ? 9 : 7, x0 = -w / 2, y0 = -Math.floor(h / 2);
  px(x0 - 1, y0 - 1, w + 2, h + 2, 0x140f1f); // contorno
  px(x0, y0, w, h, 0x7cc8ff); px(x0, y0, w, 1, 0xe8fbff); px(x0, y0 + h - 1, w, 1, 0x2f72c4); // vidrio
  const banda = f.letra === "F" ? 0xe8363c : 0x3e6af0; // la banda de la tapa dice el TIPO (F rojo, T azul), no los amperios
  px(x0, y0, 1, h, 0x9aa4c0); px(x0 + 1, y0, 2, h, banda); px(x0 + w - 3, y0, 2, h, banda); px(x0 + w - 1, y0, 1, h, 0x9aa4c0); // tapas
  const ancho = w - 6, t = GRUESOR[f.amperios] ?? 1, arriba = -Math.floor((t - 1) / 2);
  if (f.letra === "F") { // hilo recto: se funde al instante; más amperios, más grueso
    for (let j = 0; j < t; j++) px(x0 + 3, arriba + j, ancho, 1, t === 1 ? 0xea7a2c : j === 0 ? 0xffbd73 : j === t - 1 ? 0xa9441a : 0xea7a2c);
  } else { // T: resorte (3 px de alto) que aguanta el arranque; el trazo también engrosa con los amperios
    const trazo = Math.ceil(t / 2);
    for (let i = 0; i < ancho; i++) px(x0 + 3 + i, [0, -1, 0, 1][i % 4]! - Math.floor(trazo / 2), 1, trazo, 0xea7a2c);
  }
  return g;
}

/** Pinta un montaje (sprites, diodo y cables) centrado en (x, y); devuelve los objetos para meterlos en un contenedor. */
export function pintarMontaje(s: Phaser.Scene, m: Montaje, x: number, y: number) {
  const g = s.add.graphics();
  for (const [ancho, color] of [[7, PALETA.noche], [4, 0x8a94a6]] as const) { g.lineStyle(ancho, color); for (const [a, b, c, d] of m.cables) g.lineBetween(x + a, y + b, x + c, y + d); } // con contorno: legible sobre la placa clara
  for (const [a, b] of m.puntos ?? []) g.fillStyle(0xe0a43c).fillCircle(x + a, y + b, 5);
  return [g, ...m.elementos.map((e) => (e.diodo ? diodo(s, x + e.x, y + e.y, e.k, e.giro) : e.bandas ? resistenciaBandas(s, x + e.x, y + e.y, e.k, e.bandas) : e.fusible ? fusibleGraf(s, x + e.x, y + e.y, e.k, e.fusible) : img(s, x + e.x, y + e.y, e.sprite!, e.k))),
    ...(m.textos ?? []).map((t) => letras(s, x + t.x, y + t.y, t.t, t.k ?? 2).setOrigin(0.5, 0))];
}
