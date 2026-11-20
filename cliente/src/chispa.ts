/**
 * Chispa: mecánico-robot espacial, mascota y guía del juego. Pixel art generado por código (Graphics, cuadrícula de
 * 16x16 celdas de `k` px), 4 expresiones. Parpadeo, flotación y salto van con temporizadores de tiempo real (setInterval):
 * el reloj de Phaser se congela con la pestaña oculta. Con prefers-reduced-motion queda quieta.
 * La lógica pura (pixeles, expresionGuia, mensajesMenu) no toca el motor y está probada en test/chispa.test.ts.
 */
import { PALETA, CSS } from "./paleta";
import * as Phaser from "phaser";
import { CONSEJOS } from "./vista";
import type { EcoTipo } from "./pantalla";
import { letras, marco } from "./arte";

export type Expresion = "normal" | "feliz" | "preocupada" | "senalando";
/** Celda x, celda y, ancho, alto (en celdas) y color. */
export type Rect = [number, number, number, number, number];

const METAL = 0xb8c4d6, SOMBRA = 0x7a879b, VISOR = PALETA.noche, CIAN = PALETA.cian, AMBAR = PALETA.ambar, NARANJA = 0xd9742b, OSCURO = 0xa5531a;
const BLANCO = PALETA.marfil, AMARILLO = PALETA.ambarClaro, HUMO = PALETA.pizarra, GOTA = PALETA.cian, ROJO = PALETA.coral;
export const CELDAS = 16;

/** Rectángulos de la cuadrícula 16x16 para una expresión (con `parpadeo`, los ojos se cierran). Función pura. */
export function pixeles(e: Expresion, parpadeo = false): Rect[] {
  const r: Rect[] = [
    [7, 0, 2, 2, e === "feliz" ? AMARILLO : e === "preocupada" ? ROJO : AMBAR], [7, 2, 2, 1, SOMBRA], // antena
    [3, 3, 10, 7, METAL], [3, 9, 10, 1, SOMBRA], [2, 5, 1, 3, SOMBRA], [13, 5, 1, 3, SOMBRA], [4, 4, 8, 5, VISOR], // cabeza y visor
    [4, 10, 8, 4, NARANJA], [4, 13, 8, 1, OSCURO], [7, 11, 2, 2, e === "feliz" ? AMARILLO : e === "preocupada" ? ROJO : CIAN], // cuerpo y luz del pecho
    [2, 10, 2, 3, NARANJA], [2, 13, 2, 1, METAL], [5, 14, 2, 2, SOMBRA], [9, 14, 2, 2, SOMBRA], // brazo izquierdo y botas
  ];
  if (e === "senalando") r.push([12, 10, 3, 2, NARANJA], [15, 10, 1, 2, METAL]);
  else r.push([12, 10, 2, 3, NARANJA], [12, 13, 2, 1, METAL]);
  if (e === "feliz") {
    r.push([5, 6, 1, 1, CIAN], [6, 5, 1, 1, CIAN], [7, 6, 1, 1, CIAN], [9, 6, 1, 1, CIAN], [10, 5, 1, 1, CIAN], [11, 6, 1, 1, CIAN], [7, 8, 2, 1, CIAN]); // ojos «^^» y sonrisa
    r.push([1, 1, 1, 3, AMARILLO], [0, 2, 3, 1, AMARILLO], [14, 0, 1, 3, AMARILLO], [13, 1, 3, 1, AMARILLO]); // chispas
  } else if (e === "preocupada") {
    r.push(...(parpadeo ? [[5, 6, 3, 1, BLANCO], [9, 6, 3, 1, BLANCO]] : [[5, 5, 3, 3, BLANCO], [9, 5, 3, 3, BLANCO], [6, 6, 1, 1, VISOR], [10, 6, 1, 1, VISOR]]) as Rect[]);
    r.push([7, 8, 2, 1, HUMO], [11, 0, 2, 2, HUMO], [13, 1, 2, 2, SOMBRA], [14, 4, 1, 2, GOTA]); // boca, humo y gota
  } else {
    const x = e === "senalando" ? 1 : 0; // mira hacia donde señala
    r.push(...(parpadeo ? [[5 + x, 6, 2, 1, CIAN], [9 + x, 6, 2, 1, CIAN]] : [[5 + x, 5, 2, 2, CIAN], [9 + x, 5, 2, 2, CIAN]]) as Rect[]);
  }
  return r;
}

/** Expresión de la guía del tutorial: final y reparado = feliz; algo quemado = preocupada; «Toca/Pulsa/Arrastra…» = señalando. */
export function expresionGuia(texto: string, fin: boolean, e?: { quemado: boolean; reparada: boolean }): Expresion {
  if (fin) return "feliz";
  if (e?.quemado) return "preocupada";
  if (e?.reparada) return "feliz";
  return /^(Toca|Pulsa|Arrastra|Elige|Une)\b/.test(texto) ? "senalando" : "normal";
}

/**
 * Lo que Chispa dice en partida (bot, 1v1, Oleadas): solo reacciona a lo que decidió el árbitro; nunca da pistas del contenido del pod.
 * `espera` = segundos de enfriamiento del fallo.
 */
export function reaccion(tipo: EcoTipo, racha: number, espera = 0): Mensaje {
  switch (tipo) {
    case "acierto": return { texto: `¡Racha ${racha}/3 sin fallar!`, expr: "feliz" };
    case "listo": return { texto: "¡Bono listo! Tu próximo fallo espera la mitad.", expr: "feliz" };
    case "usado": return { texto: `¡Bono usado! Esperas solo ${espera} s.`, expr: "normal" };
    case "perdido": return { texto: "Se perdió el bono por la quemada. ¡Sigue!", expr: "preocupada" };
    case "sabotaje": return { texto: "¡Te sabotearon! Tranquilo, se pasa.", expr: "preocupada" };
    case "ataque": return { texto: "¡Sabotaje enviado! Buen ritmo.", expr: "feliz" };
    case "fallo": return { texto: espera ? `¡Ánimo! Enfriando ${espera} s.` : "¡Ánimo, tú puedes!", expr: "preocupada" };
  }
}

export interface Mensaje { texto: string; expr: Expresion }
/** Mensajes que rota Chispa en el menú: el consejo del día y, si hay tutoriales hechos, felicitación (el saludo al novato lo da `bienvenida`, no se repite). */
export function mensajesMenu(p: { xp: number; partidas: number; tutoriales: string[] }, total: number, dia: number): Mensaje[] {
  const consejo: Mensaje = { texto: CONSEJOS[((dia % CONSEJOS.length) + CONSEJOS.length) % CONSEJOS.length]!, expr: "normal" };
  const hechos = p.tutoriales.length;
  const lista: Mensaje[] = [];
  lista.push(consejo);
  if (hechos >= total) lista.push({ texto: "¡Completaste todos los tutoriales! Eres mecánico de primera.", expr: "feliz" });
  else if (hechos > 0) lista.push({ texto: `¡Bien! Ya llevas ${hechos} de ${total} tutoriales.`, expr: "feliz" });
  return lista;
}

export interface Chispa {
  cont: Phaser.GameObjects.Container;
  poner(expresion: Expresion): void;
  /** Bocadillo con `texto`; con `ms` se quita solo (tiempo real); `ancho` cambia el ancho máximo del texto solo esta vez. */
  decir(texto: string, ms?: number, ancho?: number): void;
  /** Quita el bocadillo. */
  callar(): void;
  /** ¿Tiene el bocadillo a la vista? (el Taller oculta entonces el globo del reto: un solo texto de guía). */
  hablando(): boolean;
  /** Saltito de alegría. */
  animar(): void;
  destruir(): void;
}

/**
 * (x, y) = centro de los pies. `escala` = px de pantalla por celda. `lado`: hacia dónde sale el bocadillo; `ancho`: ancho máximo del texto.
 * `blanco` (Taller): el globo es el blanco del reto (globo_sintoma, 216 px = 60 % del ancho), ENCIMA de Chispa y hacia la derecha, con su colita ancha bajando hasta ella.
 */
export function crearChispa(s: Phaser.Scene, x: number, y: number, escala = 3, expresion: Expresion = "normal", op: { lado?: "izq" | "der"; ancho?: number; blanco?: boolean; sinCuerpo?: boolean } = {}): Chispa {
  const k = escala, reducido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const g = s.add.graphics(), cuerpo = s.add.container(0, 0, [g]), cont = s.add.container(x, y, [cuerpo]);
  let expr = expresion, cierra = false, globo: Phaser.GameObjects.Container | null = null, tGlobo = 0, salto = 0;
  const pintar = () => {
    g.clear();
    for (const [cx, cy, w, h, c] of pixeles(expr, cierra)) g.fillStyle(c).fillRect((cx - CELDAS / 2) * k, (cy - CELDAS) * k, w * k, h * k);
  };
  pintar();
  if (op.sinCuerpo) cuerpo.setVisible(false); // el avatar de la notificación ya es Chispa

  // Tiempo real: flotación (±1 celda a media escala), parpadeo cada 3-5 s y salto.
  let sigue = 0, parp = 0;
  const ciclo = window.setInterval(() => {
    if (!cont.active) return;
    const t = performance.now();
    if (salto) { salto = Math.max(0, salto - 1); cuerpo.y = -Math.round(Math.sin(((8 - salto) / 8) * Math.PI) * 3) * k; return; }
    cuerpo.y = Math.round(Math.sin(t / 450) * 0.6) * k * 0.5;
    if (!cierra && t > sigue) { cierra = true; parp = t + 140; pintar(); }
    else if (cierra && t > parp) { cierra = false; sigue = t + 3000 + Math.random() * 2000; pintar(); }
  }, 90);
  const limpiar = () => { clearInterval(ciclo); clearTimeout(tGlobo); };
  if (reducido) clearInterval(ciclo);
  cont.once("destroy", limpiar);

  const quitar = () => { globo?.destroy(); globo = null; };
  return {
    cont,
    poner(e) { if (e !== expr) { expr = e; pintar(); } },
    decir(texto, ms, ancho) {
      quitar(); clearTimeout(tGlobo);
      // Notificación (crítica 14): ficha compacta tipo chat, Chispa de avatar a la izquierda y el texto a la derecha; un solo estilo en el menú, la intro y el Taller.
      const AV = 36, PAD = 8, tope = ancho ?? op.ancho ?? (op.blanco ? 190 : 270);
      const t = letras(s, 0, 0, texto, 2, PALETA.marfil).setMaxWidth(tope);
      if (op.blanco && t.height > 54) t.setMaxWidth(270); // tres líneas o más: se ensancha para no tapar la nave ni las pestañas
      const w = Math.ceil(t.width) + AV + PAD * 3 + 4, h = Math.max(AV + PAD * 2, Math.ceil(t.height) + PAD * 2);
      const pie = -16 * k + 5; // antena de Chispa
      const izq = Math.max(4 - cont.x, -22), arr = (op.blanco ? pie - 4 : -9 * k) - h;
      const caja = s.add.graphics();
      caja.fillStyle(PALETA.noche, 0.94).fillRoundedRect(izq, arr, w, h, 10).lineStyle(1, 0x4a4d68, 1).strokeRoundedRect(izq + 0.5, arr + 0.5, w - 1, h - 1, 10);
      const ay = arr + (h - AV) / 2, ax = izq + PAD;
      caja.fillStyle(PALETA.pizarra, 1).fillRoundedRect(ax, ay, AV, AV, 8).lineStyle(1, PALETA.cian, 0.8).strokeRoundedRect(ax + 0.5, ay + 0.5, AV - 1, AV - 1, 8);
      for (const [cx, cy, rw, rh, c] of pixeles(expr, cierra)) { // solo la cabeza (filas 0-9, columnas 2-14): foto de perfil
        if (cy >= 10 || cx < 2 || cx > 14) continue;
        caja.fillStyle(c).fillRect(ax + 5 + (cx - 2) * 2, ay + 7 + cy * 2, Math.min(rw, 15 - cx) * 2, rh * 2);
      }
      t.setPosition(ax + AV + PAD, arr + (h - t.height) / 2);
      globo = s.add.container(0, 0, [caja, t]);
      cont.addAt(globo, 0);
      if (ms) tGlobo = window.setTimeout(quitar, ms);
    },
    callar() { quitar(); clearTimeout(tGlobo); },
    hablando: () => !!globo?.active,
    animar() { if (!reducido) { salto = 8; if (!cont.active) return; } },
    destruir() { limpiar(); cont.destroy(); },
  };
}
