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
/** Notificación del Taller: ancho (90 % del lienzo de 360), y de la tarjeta bajo las pestañas. */
const NOTIF_W = 324, NOTIF_Y = 130;
/** Cuánto se queda visible una notificación: 2,5 s + 45 ms por letra, entre 4 y 6 s. */
export const duracionNotif = (texto: string) => Math.min(6000, Math.max(4000, 2500 + texto.length * 45));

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
    case "acierto": return { texto: `¡Aciertos seguidos: ${racha} de 3!`, expr: "feliz" };
    case "listo": return { texto: "¡Bono listo! En tu próximo fallo esperarás la mitad.", expr: "feliz" };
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
  /** Vuelve a mostrar el último mensaje temporal (Taller). */
  reabrir(): void;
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

  // Notificación del Taller (`blanco`): tarjeta que cae desde arriba, se recoge sola y se reabre al tocar a Chispa; sin `ms` queda fija (guía obligatoria).
  let ultimo = "", vivo = false, fija = false;
  const punto = s.add.graphics().setVisible(false);
  punto.fillStyle(PALETA.noche).fillCircle(7 * k, -14 * k, 5).fillStyle(AMBAR).fillCircle(7 * k, -14 * k, 3.5);
  cont.add(punto);
  const quitar = (g = globo) => { if (g === globo) { globo = null; vivo = false; } if (g) { s.tweens?.killTweensOf(g); g.destroy(); } };
  const retraer = () => {
    const g = globo; if (!g?.active) return;
    vivo = false; punto.setVisible(!!ultimo);
    if (reducido || !g.getData("fuera")) return quitar(g);
    s.tweens.add({ targets: g, y: g.getData("fuera"), alpha: 0, duration: 220, ease: "Cubic.In", onComplete: () => quitar(g) });
    window.setTimeout(() => quitar(g), 500); // tiempo real: el reloj de Phaser se congela con la pestaña oculta
  };
  const chispa: Chispa = {
    cont,
    poner(e) { if (e !== expr) { expr = e; pintar(); } },
    decir(texto, ms, ancho) {
      quitar(); clearTimeout(tGlobo);
      const nota = !!op.blanco;
      // Ficha compacta tipo chat, Chispa de avatar a la izquierda y el texto a la derecha; un solo estilo en el menú, la intro y el Taller.
      const AV = 36, PAD = 8, tope = nota ? NOTIF_W - AV - PAD * 3 - 4 : ancho ?? op.ancho ?? 270;
      const t = letras(s, 0, 0, texto, 2, PALETA.marfil).setMaxWidth(tope);
      const w = nota ? NOTIF_W : Math.ceil(t.width) + AV + PAD * 3 + 4, h = Math.max(AV + PAD * 2, Math.ceil(t.height) + PAD * 2);
      const izq = nota ? (360 - NOTIF_W) / 2 - cont.x : Math.max(4 - cont.x, -22), arr = (nota ? NOTIF_Y - cont.y : (op.sinCuerpo ? -9 : -CELDAS) * k) - (nota ? 0 : h); // globo sobre la cabeza, sin taparla
      const caja = s.add.graphics();
      caja.fillStyle(PALETA.noche, 0.94).fillRoundedRect(izq, arr, w, h, 10).lineStyle(1, 0x4a4d68, 1).strokeRoundedRect(izq + 0.5, arr + 0.5, w - 1, h - 1, 10);
      const ay = arr + (h - AV) / 2, ax = izq + PAD;
      caja.fillStyle(PALETA.pizarra, 1).fillRoundedRect(ax, ay, AV, AV, 8).lineStyle(1, PALETA.cian, 0.8).strokeRoundedRect(ax + 0.5, ay + 0.5, AV - 1, AV - 1, 8);
      for (const [cx, cy, rw, rh, c] of pixeles(expr, cierra)) { // solo la cabeza (filas 0-9, columnas 2-14): foto de perfil
        if (cy >= 10 || cx < 2 || cx > 14) continue;
        caja.fillStyle(c).fillRect(ax + 5 + (cx - 2) * 2, ay + 7 + cy * 2, Math.min(rw, 15 - cx) * 2, rh * 2);
      }
      t.setPosition(ax + AV + PAD, arr + (h - t.height) / 2);
      const g = globo = s.add.container(0, 0, [caja, t]);
      cont.addAt(g, 0);
      if (!nota) { if (ms) tGlobo = window.setTimeout(() => quitar(g), ms); return; }
      vivo = true; fija = ms === undefined; punto.setVisible(false);
      if (ms !== undefined) ultimo = texto; // la guía fija no se guarda: al terminar el tutorial no debe reaparecer
      const hit = s.add.zone(izq, arr, w, h).setOrigin(0).setInteractive(); // tocar la tarjeta la recoge antes
      hit.on("pointerdown", retraer); g.add(hit);
      if (!reducido) {
        const fuera = -14; // aparece en su sitio: bajando desde arriba cruzaba la barra y las pestañas
        g.setData("fuera", fuera).setY(fuera).setAlpha(0);
        s.tweens.add({ targets: g, y: 0, alpha: 1, duration: 280, ease: "Cubic.Out" });
      }
      if (ms !== undefined) tGlobo = window.setTimeout(retraer, duracionNotif(texto)); // aquí `ms` solo distingue temporal de fija
    },
    /** Vuelve a desplegar el último mensaje guardado (tocar a Chispa). */
    reabrir() { if (ultimo) chispa.decir(ultimo, 1); },
    callar() { quitar(); clearTimeout(tGlobo); punto.setVisible(!!op.blanco && !!ultimo); },
    hablando: () => vivo || (!op.blanco && !!globo?.active),
    animar() { if (!reducido) { salto = 8; if (!cont.active) return; } },
    destruir() { limpiar(); cont.destroy(); },
  };
  if (op.blanco) cont.setInteractive(new Phaser.Geom.Rectangle(-18, -26, 36, 36), Phaser.Geom.Rectangle.Contains).on("pointerdown", () => { if (!(vivo && fija)) chispa.reabrir(); });
  return chispa;
}
