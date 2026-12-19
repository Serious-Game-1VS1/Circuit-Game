/**
 * Paneles de recompensa del perfil (SCRUM-166): «Recompensas» al terminar una partida e «Insignias» (lista).
 * Solo formas y texto de Phaser; la lógica está en perfil.ts. Se dibujan encima de la escena (360x640).
 */
import { PALETA, CSS } from "./paleta";
import * as Phaser from "phaser";
import { sonar } from "./audio";
import { ALTO_MIN } from "./menuTactil";
import { anim, img, letras, marco } from "./arte";
import { crearChispa } from "./chispa";
import { CONSEJOS } from "./vista";
import type { Mecanica } from "../../spike/src/engine/ejercicios";
import { filasHabilidades, filasInsignias, filasNaves, resumenLogros } from "./logros";
import { progresoRango, type Eventos, type Perfil } from "./perfil";
import type { Resumen } from "./dominio";
import { tarjetasRecompensa, type Fantasma } from "./podio";

const W = 360, H = 640, PROFUNDIDAD = 2200; // sobre el aviso del menú (2100), que tapaba los botones

/** Lo que dejó la última partida, hasta que una escena de fin lo muestre (una sola vez). */
let pendiente: { eventos: Eventos; perfil: Perfil; otra?: { alias: string; mecanica: Mecanica; modo?: "experto" | "tecnico" | "maestro" }; fantasma?: Fantasma } | null = null;
/** `otra` solo en práctica: alias y pod para arrancar otra práctica sin pasar por Entrar (en duelo hace falta sala). `fantasma`: la carrera contra tu récord que va antes de Recompensas. */
export const guardarPendiente = (eventos: Eventos, perfil: Perfil, otra?: { alias: string; mecanica: Mecanica; modo?: "experto" | "tecnico" | "maestro" }, fantasma?: Fantasma) => { pendiente = { eventos, perfil, otra, fantasma }; };
export const tomarPendiente = () => { const p = pendiente; pendiente = null; return p; };
export const hayFantasma = () => !!pendiente?.fantasma;
/** La carrera se lleva el fantasma; los eventos siguen pendientes para Recompensas. */
export const tomarFantasma = () => { const g = pendiente?.fantasma; if (pendiente) pendiente.fantasma = undefined; return g; };

const AMBAR = PALETA.ambar, VERDE = PALETA.salvia, GRIS = PALETA.niebla;

/**
 * Recompensas en la fuente pixel y marcos del kit: arriba el resumen (XP, rango, barra), debajo una tarjeta por recompensa
 * que aparece cada ~300 ms (todas a la vez con prefers-reduced-motion) y la insignia nueva destacada en ámbar.
 * Los temporizadores son reales (setTimeout), no del reloj de Phaser, y nunca esconden una tarjeta: solo la desplazan.
 */
export function panelRecompensas(s: Phaser.Scene, ev: Eventos, perfil: Perfil, otra?: () => void): void {
  if (ev.resumen) return panelResumen(s, ev.resumen, () => panelRecompensas(s, { ...ev, resumen: undefined }, perfil, otra));
  const reducido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const raiz = s.add.container(0, 0).setDepth(PROFUNDIDAD);
  if (s.textures.exists("capa_cielo_movil")) raiz.add(s.add.image(0, 0, "capa_cielo_movil").setOrigin(0).setScale(4));
  raiz.add(s.add.rectangle(W / 2, H / 2, W, H, PALETA.noche, 0.8).setInteractive()); // tapa y bloquea lo de abajo
  const trasPaneles = raiz.length; // el confeti cae aquí: sobre el fondo y por detrás de paneles y textos (17-dic: tapaba el XP y las habilidades)
  const txt = (x: number, y: number, t: string, k: number, color = PALETA.marfil, ancho = W - 48) => {
    const l = letras(s, x, y, t, k, color).setOrigin(0.5, 0).setCenterAlign().setMaxWidth(ancho).setDropShadow(1, 1, PALETA.noche, 1);
    raiz.add(l); return l;
  };
  txt(W / 2, 16, "RECOMPENSAS", 3, AMBAR);

  // Resumen
  const r = progresoRango(perfil.xp);
  raiz.add(marco(s, W / 2, 112, "panel_oscuro", 328, 124, 2));
  // Paquete gráfico 17-dic (M10): el XP cuenta hacia arriba y la barra se llena a saltos; sin XP no se pinta un «+0 XP» en grande.
  const xpT = ev.xp ? txt(W / 2, 62, `+${ev.xp} XP`, 4, VERDE) : txt(W / 2, 70, "SIN XP ESTA VEZ", 2.5, GRIS);
  if (ev.xp && !reducido) s.tweens.addCounter({ from: 0, to: ev.xp, duration: 700, onUpdate: (tw) => { if (xpT.active) xpT.setText(`+${Math.round(tw.getValue() ?? ev.xp)} XP`); } });
  txt(W / 2, 104, ev.rango ? `¡NUEVO RANGO: ${r.actual}!` : `RANGO: ${r.actual}`, 2, ev.rango ? AMBAR : PALETA.marfil);
  const ancho = 296, lleno = r.siguiente ? r.n / r.m : 1;
  raiz.add(s.add.rectangle(W / 2 - ancho / 2, 138, ancho, 12, PALETA.pizarra).setOrigin(0, 0.5));
  const barra = s.add.rectangle(W / 2 - ancho / 2, 138, Math.max(2, ancho * lleno), 12, PALETA.salvia).setOrigin(0, 0.5);
  raiz.add([barra, s.add.rectangle(W / 2 - ancho / 2, 133, ancho, 2, PALETA.marfil, 0.25).setOrigin(0, 0.5)]); // raya de luz arriba, como el resto de marcos pixel
  if (ev.xp && !reducido) { barra.scaleX = 0; s.tweens.add({ targets: barra, scaleX: 1, duration: 700, ease: "Stepped", easeParams: [12] }); }
  txt(W / 2, 152, r.siguiente ? `${r.n}/${r.m} XP hacia ${r.siguiente}` : "Rango máximo", 2, GRIS);

  // Tarjetas: el revelado solo cambia el alpha, con setTimeout real.
  let vivo = true;
  const timers: number[] = [];
  let y = 206;
  const lista = s.add.container(0, 0);
  raiz.add(lista);
  // Sin novedades: en vez de una tarjeta sola sobre un fondo vacío, Chispa da un consejo en el centro.
  const nada = !ev.modo && !ev.naves.length && !ev.insignias.length && !ev.habilidades.some((c) => c.estrellas || c.antes);
  if (nada) {
    txt(W / 2, 226, "SIN NOVEDADES: SIGUE PRACTICANDO", 2, GRIS);
    const ch = crearChispa(s, 96, 400, 5, "normal", { lado: "der", ancho: 200 }); // misma colocación que en la intro: el bocadillo cabe a su derecha
    ch.cont.setDepth(PROFUNDIDAD + 1);
    ch.decir(CONSEJOS[Math.floor(Math.random() * CONSEJOS.length)]!, 3600000);
    raiz.once("destroy", () => ch.destruir());
  }
  // Confeti del kit cuando hay algo que celebrar: 10 piezas que caen dos veces (~4 s) y se van; no tapa los botones ni recibe toques.
  if (!reducido && (ev.xp > 0 || !nada)) for (let i = 0; i < 10; i++) {
    const c = anim(s, (i * 97 + 20) % (W - 96), -100, "confeti", 2);
    raiz.addAt(c, trasPaneles);
    s.tweens.add({ targets: c, y: 520, duration: 1700 + (i % 4) * 280, delay: i * 140, repeat: 1, onComplete: () => c.destroy() });
  }
  (nada ? [] : tarjetasRecompensa(ev)).forEach((c, k) => {
    const caja = s.add.container(0, 0);
    const titulo = letras(s, 36, y + 10, c.titulo, 2, c.destacada ? PALETA.noche : PALETA.marfil).setMaxWidth(288);
    const detalle = c.detalle ? letras(s, 36, y + 32, c.detalle, c.detalle.length > 100 ? 1.25 : c.detalle.length > 60 ? 1.5 : 2, c.destacada ? 0x3a2a10 : GRIS).setMaxWidth(288) : null;
    const h = Math.max(64, detalle ? 32 + detalle.height + 10 : 0); // la tarjeta crece con su texto (la lista de habilidades se salía del marco)
    caja.add([c.destacada ? marco(s, W / 2, y + h / 2, "boton_primario", 328, h, 4) : marco(s, W / 2, y + h / 2, "panel_oscuro", 328, h, 2), titulo, ...(detalle ? [detalle] : [])]);
    y += h + 4;
    lista.add(caja.setData("caja", [y - h - 4, h]));
    const mostrar = () => { if (!vivo) return; caja.setAlpha(1); if (c.destacada) sonar("insignia"); };
    if (reducido) mostrar();
    else { caja.setAlpha(0); timers.push(window.setTimeout(mostrar, 350 + 300 * k)); }
  });

  // Si las tarjetas no caben sobre los botones (y 582: en 360×640 «Pod completo» quedaba tapada), se deslizan con el dedo o la rueda y solo se ven
  // las que caben enteras entre el resumen y los botones (sin máscara: Phaser 4 no tiene la de geometría y así vale también en Canvas)
  const ARRIBA = 200, TOPE = 562, sobra = y - 4 - TOPE;
  if (sobra > 0) {
    const aviso = txt(W / 2, TOPE + 4, "DESLIZA: HAY MÁS", 1.5, AMBAR);
    const mueve = (dy: number) => {
      lista.y = Phaser.Math.Clamp(lista.y + dy, -sobra, 0); aviso.setVisible(lista.y > -sobra);
      for (const c of lista.list as Phaser.GameObjects.Container[]) { const [y0, h] = c.getData("caja") as [number, number]; c.setVisible(y0 + lista.y >= ARRIBA && y0 + h + lista.y <= TOPE + 2); }
    };
    raiz.add(s.add.zone(W / 2, (ARRIBA + TOPE) / 2, W, TOPE - ARRIBA).setInteractive()
      .on("pointermove", (p: Phaser.Input.Pointer) => { if (p.isDown) mueve(p.y - p.prevPosition.y); })
      .on("wheel", (_p: Phaser.Input.Pointer, _dx: number, dy: number) => mueve(-dy / 2)));
    mueve(0);
  }

  // Botones
  const dom = s.game.domContainer; // los campos HTML van sobre el canvas: se esconden mientras el panel está abierto
  const antes = dom?.style.display ?? "";
  if (dom) dom.style.display = "none";
  const cerrarTodo = () => { vivo = false; timers.forEach(window.clearTimeout); sonar("clic"); raiz.destroy(); if (dom) dom.style.display = antes; };
  const boton = (x: number, w: number, t: string, primario: boolean, fn: () => void) => {
    raiz.add(marco(s, x, 606, primario ? "boton_primario" : "boton_secundario", w, 48));
    raiz.add(letras(s, x, 606, t, 2.5, primario ? PALETA.noche : PALETA.marfil).setOrigin(0.5));
    raiz.add(s.add.zone(x, 606, w, 48).setInteractive({ useHandCursor: true }).on("pointerdown", fn));
  };
  if (otra) {
    boton(W / 2 - 84, 160, "OTRA VEZ", true, () => { cerrarTodo(); otra(); }); // misma práctica y pod, sin pasar por el menú
    boton(W / 2 + 84, 160, "MENÚ", false, cerrarTodo);
  } else boton(W / 2, 328, "CONTINUAR", true, cerrarTodo);
  s.events.once("shutdown", () => { vivo = false; timers.forEach(window.clearTimeout); if (dom) dom.style.display = antes; }); // idem: restaura los campos HTML
}

const ESTADO = { repasar: ["REPASAR", PALETA.coral], casi: ["CASI", PALETA.ambar], logrado: ["LOGRADO", PALETA.salvia] } as const;
const FILAS_RESUMEN = 6;

/** Cierre de la práctica: cómo quedó cada concepto (primero lo que hay que repasar). */
function panelResumen(s: Phaser.Scene, r: Resumen, seguir: () => void) {
  const raiz = s.add.container(0, 0).setDepth(PROFUNDIDAD);
  raiz.add(s.add.rectangle(W / 2, H / 2, W, H, PALETA.noche).setInteractive()); // tapa y bloquea lo de abajo
  const txt = (x: number, y: number, t: string, px: number, color: number = PALETA.marfil, ancho = W - 32) => {
    const l = letras(s, x, y, t, 2, color).setFontSize(px).setMaxWidth(ancho); raiz.add(l); return l;
  };
  txt(W / 2, 16, "LO QUE PRACTICASTE", 20, AMBAR).setOrigin(0.5, 0);
  let y = 52, puestas = 0;
  for (const f of r.filas.slice(0, FILAS_RESUMEN)) {
    const [rotulo, color] = ESTADO[f.estado];
    const marca = txt(28, y + 7, rotulo, 14, color), nombre = txt(28, y + 27, f.nombre, 14, PALETA.marfil, 304);
    const detalle = txt(28, y + 31 + nombre.height, f.detalle, 14, GRIS, 304);
    const h = 40 + nombre.height + detalle.height;
    if (y + h > 574) { [marca, nombre, detalle].forEach((t) => t.destroy()); break; } // con letra de 14 px no caben todas: la que no cabe pasa a «y N conceptos más»
    raiz.addAt(marco(s, W / 2, y + h / 2, "panel_oscuro", 328, h, 2), raiz.getIndex(marca));
    y += h + 4; puestas++;
  }
  const sobran = r.filas.length - puestas;
  if (sobran > 0) txt(W / 2, y, `y ${sobran} conceptos más`, 14, GRIS).setOrigin(0.5, 0);
  if (!r.filas.length) txt(W / 2, 80, "Esta vez no probaste ningún circuito.", 16).setOrigin(0.5, 0).setCenterAlign();
  const dom = s.game.domContainer, antes = dom?.style.display ?? "";
  if (dom) dom.style.display = "none";
  const restaurar = () => { if (dom) dom.style.display = antes; };
  s.events.once("shutdown", restaurar);
  raiz.add([marco(s, W / 2, 606, "boton_primario", 328, 48), letras(s, W / 2, 606, "CONTINUAR", 2.5, PALETA.noche).setOrigin(0.5),
    s.add.zone(W / 2, 606, 328, 48).setInteractive({ useHandCursor: true }).on("pointerdown", () => { sonar("clic"); s.events.off("shutdown", restaurar); restaurar(); raiz.destroy(); seguir(); })]);
}

/**
 * Logros con la fuente pixel y los marcos del kit (como Recompensas): resumen, 3 pestañas-botón y filas con icono
 * (✔ = icono_pasa, ★ = icono_estrella, 🔒 = icono_candado: la fuente pixel no trae esos glifos). Los textos salen de logros.ts.
 */
export function panelLogros(s: Phaser.Scene, perfil: Perfil) {
  const raiz = s.add.container(0, 0).setDepth(PROFUNDIDAD);
  raiz.add(s.add.rectangle(W / 2, H / 2, W, H, PALETA.noche).setInteractive()); // tapa y bloquea lo de abajo
  const txt = (x: number, y: number, t: string, k: number, color = PALETA.marfil) => { const l = letras(s, x, y, t, k, color); raiz.add(l); return l; };
  txt(W / 2, 24, "LOGROS", 3, AMBAR).setOrigin(0.5, 0).setDropShadow(1, 1, PALETA.noche, 1);
  txt(W / 2, 514, resumenLogros(perfil).replace(/ · /g, "  "), 2, GRIS).setOrigin(0.5, 0).setCenterAlign().setMaxWidth(W - 32); // resumen bajo la lista (arriba pisaba las pestañas)
  raiz.add(marco(s, W / 2, 315, "panel_oscuro", 336, 386, 2));
  const paginas = [["INSIGNIAS", filasInsignias(perfil)], ["HABILIDADES", filasHabilidades(perfil)], ["NAVES", filasNaves(perfil)]] as const;
  const cuerpo = s.add.container(0, 0); raiz.add(cuerpo);
  const pestanas = paginas.map(([nombre], k) => {
    const x = 66 + k * 114, fondo = marco(s, x, 84, "boton_secundario", 108, 44), t = letras(s, x, 84, nombre, 2).setOrigin(0.5);
    raiz.add([fondo, t, s.add.zone(x, 84, 108, ALTO_MIN).setInteractive({ useHandCursor: true }).on("pointerdown", () => { sonar("clic"); ver(k); })]);
    return { fondo, t };
  });
  const ver = (k: number) => {
    cuerpo.removeAll(true);
    let y = 140;
    const paso = Math.min(26, Math.floor(368 / paginas[k]![1].length)); // las 19 habilidades caben dentro del marco
    for (const fila of paginas[k]![1]) {
      const [linea, extra] = fila.split("\n"), hecho = linea!.startsWith("✔"), candado = linea!.startsWith("🔒"), estrellas = /^[★☆]+/.exec(linea!)?.[0] ?? "";
      const texto = linea!.replace(/^(✔|🔒|·|[★☆]+)\s*/u, "");
      const x = estrellas ? 36 + estrellas.length * 16 : 52;
      if (hecho) cuerpo.add(img(s, 36, y + 8, "icono_pasa", 2).setOrigin(0.5));
      else if (candado) cuerpo.add(img(s, 36, y + 8, "icono_candado", 2).setOrigin(0.5));
      else if (estrellas) [...estrellas].forEach((e, i) => cuerpo.add(img(s, 32 + i * 16, y + 8, "icono_estrella", 1.5).setOrigin(0.5).setAlpha(e === "★" ? 1 : 0.25)));
      else cuerpo.add(letras(s, 36, y + 8, "-", 2, GRIS).setOrigin(0.5));
      cuerpo.add(letras(s, x, y, texto, 2, hecho || estrellas.includes("★") ? PALETA.marfil : GRIS).setMaxWidth(W - 24 - x));
      y += paso;
      if (extra) { cuerpo.add(letras(s, 52, y - 6, extra.trim(), 1.5, PALETA.niebla).setMaxWidth(W - 76)); y += 16; }
    }
    pestanas.forEach((p, j) => { p.fondo.setTexture(j === k ? "boton_primario" : "boton_secundario"); p.t.setTint(j === k ? PALETA.noche : PALETA.marfil); });
  };
  ver(0);
  // Mismo botón que «CONTINUAR» de Recompensas; los campos HTML se esconden mientras el panel está abierto.
  const dom = s.game.domContainer, antes = dom?.style.display ?? "";
  if (dom) dom.style.display = "none";
  const cerrar = () => { sonar("clic"); raiz.destroy(); if (dom) dom.style.display = antes; };
  raiz.add([marco(s, W / 2, 590, "boton_primario", W - 32, 48), letras(s, W / 2, 590, "CONTINUAR", 2.5, PALETA.noche).setOrigin(0.5),
    s.add.zone(W / 2, 590, W - 32, ALTO_MIN).setInteractive({ useHandCursor: true }).on("pointerdown", cerrar)]);
  s.events.once("shutdown", () => { if (dom) dom.style.display = antes; });
}
