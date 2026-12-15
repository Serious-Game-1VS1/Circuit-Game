/**
 * Placa experta en Phaser (nivel 3, «placa3»): protoboard de tiras de 5 agujeros con rieles + y −, pestañas de gavetas (Resistencias,
 * LED/Diodo, Interruptores, Otros, Cables y Medir) y su fila de piezas. Las piezas se ARRASTRAN de la gaveta a la placa (arrastre.ts) o se
 * tocan y luego se toca la placa; un toque en una pieza puesta abre «Girar / Quitar» y arrastrarla la mueve (fuera de la placa, vuelve a la
 * gaveta). Los cables se arrastran de una tira a otra (o toque y toque); tocar un cable lo SELECCIONA (resalte y «Quitar»; arrastrarlo fuera de la placa también lo quita). Con el multímetro encendido, dos toques miden entre dos agujeros.
 * La lógica pura vive en placa3.ts; el árbitro decide si el montaje cumple el problema.
 */
import { PALETA, CSS } from "./paleta";
import * as Phaser from "phaser";
import { anim, diodo, img, letras, marco, resistenciaBandas } from "./arte";
import { arrastrable, type Toque } from "./arrastre";
import { bandasDe, textoOhmios } from "./colores";
import { ohmiosDePintura, PINTURA_INICIAL, pintarBanda, pinturaDe, textoPintada, type Pintura } from "./pintada";
import { Pintor } from "./pintor";
import { esPintada, idPintada, ohmiosDePintada, PINTABLE } from "../../spike/src/engine/pintada";
import {
  ALTO3, ANCHO3, AYUDA_CABLES, CANAL, COLOR_LED, COLOR_ZONA, GAVETAS, PASO, RIEL_MAS, RIEL_MENOS, VACIO, X0, Y0, cableEn3, colorCable3, colX, coordHoyo, enGaveta, filaY, girar3, textoGavetaVacia,
  hoyoCerca, pilaAlReves, puntoCorriente, tirasUnidas, hoyoDePieza, hoyoLibre, nombrePieza, ocupados, piezaEn3, polar, poner3, ponerCable3, puntaVista, quitar3, quitarCable3, ranuraPieza, renombrar3, ruta, tiraEn, tipoDe, TODOS, valorDe,
  type Gaveta, type Hoyo, type Montaje3, type P2,
} from "./placa3";
import { INTERRUPTOR } from "./sprites";
import { corrientes3, dañoLive } from "../../spike/src/engine/placa3";
import { DIODE_VF, LED_VF, LED_VF_COLOR, type ColorLed } from "../../spike/src/engine/circuit";
import { porqueQuemado, textoCorriente } from "./porque";
import { rotuloPila, textoVolts } from "./vista";

const OSCURO = PALETA.noche, CIAN = PALETA.cian, GRIS = PALETA.niebla;
/** Pestañas (y local −30) y fila de piezas (y local 277), en coordenadas del tablero. Zonas táctiles ≥ 55 de lienzo (44 px en pantalla). */
export const GAV3 = { tabY: -30, tabW: 60, tabH: 56, filaY: 277, slotW: 82, slotH: 50 } as const;
export type Estado3 = "normal" | "encendido" | "quemado";

export interface Eventos3 {
  cambio: (m: Montaje3) => void;
  aviso: (t: string) => void;
  /** Multímetro encendido: medir entre dos agujeros («h1~h2»). null = no se mide. */
  medir: () => ((punto: string) => void) | null;
  bloqueado: () => boolean;
  /** Se eligió una pestaña (la de «Medir» muestra el multímetro). */
  gaveta: (g: Gaveta) => void;
  /** Hay humo del rival encima: el toque lo limpia y no toca la placa (antes atravesaba y creaba cables). */
  humo?: () => boolean;
  /** Un LED se quemó en vivo (lazo cerrado con sobrecorriente): texto del porqué, de 2 líneas. */
  /** `repetida`: se volvió a quemar al repintar una resistencia con el LED ya quemado. */
  quemo?: (texto: string, repetida: boolean) => void;
  /** Apareció un corto en la placa (una vez por corto). */
  corto?: () => void;
}

/** Dibujo vertical de una pieza: patas en (0, −PASO/2) y (0, +PASO/2); ánodo arriba salvo girada. */
export function dibujoPieza(s: Phaser.Scene, id: string, girada = false, estado: Estado3 = "normal", pint: Pintura = PINTURA_INICIAL, abierto = false): Phaser.GameObjects.Container {
  const c = s.add.container(0, 0), g = s.add.graphics(), t = tipoDe(id), v = valorDe(id), h = PASO / 2;
  g.lineStyle(3, 0xb8c0d0).lineBetween(0, -h, 0, h);
  c.add(g);
  if (t === "R") c.add(resistenciaBandas(s, 0, 0, 2, id === PINTABLE ? [...pint, "plata"] : bandasDe(id)).setAngle(90)); // la sin pintar muestra lo que lleva pintado
  else if (t === "D") c.add(diodo(s, 0, 0, 2, girada).setAngle(90));
  else if (t === "L") {
    // Visto desde arriba, como el real: aro con el lado PLANO en el cátodo y la pata del ánodo doblada (así se dibuja la larga).
    const color = COLOR_LED[v] ?? PALETA.coral, a = girada ? 1 : -1, d = s.add.graphics(), cuerpo = estado === "quemado" ? 0x3a3438 : color;
    const disco = (r: number, plano: number, tinte: number, alfa = 1) => { const eje = (-a * Math.PI) / 2, t = Math.acos(plano / r); d.fillStyle(tinte, alfa).beginPath().arc(0, 0, r, eje + t, eje - t + Math.PI * 2).closePath().fillPath(); };
    g.clear().lineStyle(3, 0xb8c0d0).lineBetween(0, 0, 0, -a * h).strokePoints([[0, 0], [0, 13], [7, 17], [7, 21], [0, 25], [0, h]].map(([x, y]) => new Phaser.Math.Vector2(x, y! * a)));
    if (estado === "encendido") d.fillStyle(color, 0.35).fillCircle(0, 0, 20);
    disco(14, 9, OSCURO); disco(13, 8, cuerpo); disco(9, 6.5, estado === "normal" ? OSCURO : PALETA.marfil, estado === "quemado" ? 0.15 : 0.3);
    d.fillStyle(PALETA.marfil, estado === "quemado" ? 0.1 : 0.7).fillRect(-6, -5, 3, 5);
    const px = 18, py = a * (h - 9); // + = pata larga (ánodo); dibujado: en la fuente pixel quedaba como un punto
    d.fillStyle(OSCURO).fillRect(px - 7, py - 3, 14, 6).fillRect(px - 3, py - 7, 6, 14).fillStyle(PALETA.coral).fillRect(px - 5, py - 1, 10, 2).fillRect(px - 1, py - 5, 2, 10);
    c.add(d);
  } else if (t === "S") {
    if (v === "int") c.add(img(s, 0, 0, abierto ? INTERRUPTOR.abierto : INTERRUPTOR.cerrado, 2).setOrigin(0.5).setAngle(90));
    else c.add(s.add.graphics().fillStyle(PALETA.noche).fillRect(-10, -10, 20, 20).fillStyle(PALETA.coral).fillCircle(0, 0, 6).lineStyle(2, 0xd8dee9).strokeRect(-10, -10, 20, 20));
  } else if (t === "F") c.add(img(s, 0, 0, estado === "encendido" ? "foco_encendido" : "foco_apagado", 2).setOrigin(0.5));
  else if (t === "M") c.add(img(s, 0, 0, estado === "encendido" ? "motor_encendido" : "motor_apagado", 2).setOrigin(0.5));
  else if (t === "U") c.add(img(s, 0, 0, v === "0.1" ? "fusible2_fino" : "fusible2_medio", 2).setOrigin(0.5).setAngle(90));
  else c.add(s.add.graphics().fillStyle(0x2f5fd0).fillRoundedRect(-8, -13, 16, 26, 3).fillStyle(0xd8dee9).fillRect(3, -13, 3, 26).fillStyle(0x9ab0e8).fillRect(-8, -13, 16, 3));
  return c;
}

/** Al tocar una pieza puesta: qué es y cómo se reconoce (sin decir su valor: leer las bandas es parte del reto). */
const DATO: Record<string, string> = {
  L: "LED: pata doblada es la larga (+); lado plano, la −.",
  D: "Diodo: la corriente solo pasa hacia el lado de la franja.",
  R: "Resistencia: frena la corriente. No tiene polaridad.",
  F: "Foco: da luz. No tiene polaridad.",
  M: "Motor: convierte la corriente en giro.",
  U: "Fusible: se corta si pasa demasiada corriente.",
  S: "Interruptor: abre o cierra el camino.",
};
/** Lo que se dice al tocar una pieza puesta: su dato y, en LED y diodo, cuánto voltaje se queda (la resistencia no dice su valor). */
const datoPieza = (id: string) => {
  const t = tipoDe(id), d = DATO[t];
  if (t === "L") return `LED ${valorDe(id)}: se queda con ${textoVolts(LED_VF_COLOR[valorDe(id) as ColorLed] ?? LED_VF)}. ${d!.replace(/^LED: /, "")}`;
  return t === "D" ? `Diodo: se queda con ${textoVolts(DIODE_VF)}. ${d!.replace(/^Diodo: /, "")}` : d ?? "Quitar la devuelve a la gaveta.";
};
const NOMBRE_CORTO: Record<string, string> = { L: "LED", D: "Diodo", S: "Interr.", F: "Foco", M: "Motor", U: "Fusible", C: "Capac." };

export class Tablero3 {
  readonly c: Phaser.GameObjects.Container;
  private m: Montaje3 = VACIO;
  private opciones: string[] = [];
  private volts = 9;
  private estado: Estado3 = "normal";
  /** LED quemados EN VIVO en esta zona (el Taller guarda el conjunto por zona): marcados y abiertos hasta que se quitan. Solo visual: el veredicto es del árbitro. */
  private dañadas = new Map<string, number>();
  private readonly efectos: Phaser.GameObjects.Container;
  /** La «A» del amperímetro, por encima de los puntos de corriente. */
  private readonly ampC: Phaser.GameObjects.Container;
  gavetaActual: Gaveta = "R";
  /** El jugador tocó una pestaña: solo entonces se explica una gaveta vacía (al abrir sonaba a error suyo). */
  private abrioGaveta = false;
  /** Interruptores abiertos (solo la Ruta los abre; en las partidas el juez prueba las dos posiciones). */
  abierto = false;
  /** Pila al revés (solo la Ruta). */
  invertida = false;
  /** Paso de calcular (solo la Ruta): ni mA junto al LED, ni zona en los puntos, ni veredicto al pintar. */
  aCiegas = false;
  /** El repintado en curso partió de un LED ya quemado: si vuelve a quemarse es la misma quemada. */
  private repetida = false;
  /** Hay un corto a la vista: el aviso a `ev.corto` sale solo al aparecer. */
  private cortoVisto = false;
  /** Las «+» y «-» de los rieles (se cambian con la pila al revés). */
  private readonly signos: Phaser.GameObjects.BitmapText[];
  /** Pieza de la gaveta tocada (sin arrastrar), esperando un toque en la placa. */
  private elegida: string | null = null;
  /** Pieza puesta seleccionada (menú Girar / Quitar). */
  private sel: string | null = null;
  /** Cable seleccionado (índice en el montaje): resaltado y con el botón «Quitar» del menú. */
  private selCable: number | null = null;
  /** Primer agujero del cable (toque-toque) o arrastre en curso desde la placa. */
  private origen: Hoyo | null = null;
  private arr?: { x0: number; y0: number; id: number; activo: boolean; hoyo?: Hoyo; toca?: string; pieza?: string; cable?: number; fantasma?: Phaser.GameObjects.Container; /** Midiendo sobre una pieza: toque corto = punta, mantenido = menú. */ mantiene?: Phaser.Time.TimerEvent };
  /** Amperímetro metido entre dos agujeros: es un cable más mientras las puntas sigan puestas. */
  private amp: [Hoyo, Hoyo] | null = null;
  /** Voltajes medidos, escritos junto a su pieza hasta que cambie la placa. */
  private etiquetas = new Map<string, string>();
  /** Multímetro: punta roja puesta y la última medida (para dibujar las puntas). */
  private punta: Hoyo | null = null;
  private medida: [Hoyo, Hoyo] | null = null;
  private readonly fondo: Phaser.GameObjects.Graphics;
  private readonly marcas: Phaser.GameObjects.Graphics;
  private readonly piezasC: Phaser.GameObjects.Container;
  private readonly cablesG: Phaser.GameObjects.Graphics;
  /** Colores de las tiras unidas (bajo las piezas) y puntos de energía (encima de los cables). */
  private readonly unidasG: Phaser.GameObjects.Graphics;
  private readonly energiaG: Phaser.GameObjects.Graphics;
  /** Tramos por los que pasa energía (de dónde a dónde, en el sentido de la corriente) y cuánta. */
  private flujos: { r: P2[]; amps: number }[] = [];
  private tic = 0;
  private ampsLed: number[] = [];
  private readonly zona: Phaser.GameObjects.Zone;
  private readonly voltsT: Phaser.GameObjects.BitmapText;
  private readonly tabs: { g: Gaveta; fondo: Phaser.GameObjects.NineSlice; t: Phaser.GameObjects.BitmapText; zona: Phaser.GameObjects.Zone }[];
  private readonly slots: { fondo: Phaser.GameObjects.NineSlice; zona: Phaser.GameObjects.Zone; dib: Phaser.GameObjects.Container; nombre: Phaser.GameObjects.BitmapText; id: string | null; clave: string }[];
  private readonly ayuda: Phaser.GameObjects.BitmapText;
  private readonly menu: Phaser.GameObjects.Container;
  private readonly menuB: { fondo: Phaser.GameObjects.NineSlice; t: Phaser.GameObjects.BitmapText; zona: Phaser.GameObjects.Zone }[];
  /** Resistencia pintable: lo pintado (puesta en la placa, sale de su id), si el alumno pidió ver el valor y la hoja de pintura (pintor.ts). */
  private pint: Pintura = PINTURA_INICIAL;
  private ver = false;
  private readonly pintor: Pintor;

  constructor(private readonly s: Phaser.Scene, x: number, y: number, private readonly ev: Eventos3) {
    this.c = s.add.container(x, y);
    this.fondo = s.add.graphics();
    const signos = this.signos = this.dibujarPlaca();
    this.marcas = s.add.graphics();
    this.cablesG = s.add.graphics();
    this.unidasG = s.add.graphics();
    this.energiaG = s.add.graphics();
    s.time.addEvent({ delay: 60, loop: true, callback: () => { this.tic++; this.pintarEnergia(); } }); // se borra solo al apagar la escena
    this.piezasC = s.add.container(0, 0);
    this.efectos = s.add.container(0, 0);
    this.ampC = s.add.container(0, 0);
    this.pintor = new Pintor(s, { pintar: (pos, color) => this.pintaBanda(pos, color), ver: () => { this.ver = true; this.repintar(); }, cerrar: () => { this.pintor.cerrar(); this.repintar(); } });
    this.voltsT = letras(s, RIEL_MAS + 11, ALTO3 - 1, "", 1.5, OSCURO).setOrigin(0, 1); // abajo: arriba lo tapaba el cable rojo
    this.zona = s.add.zone(-10, Y0 - 8, ANCHO3 + 20, PASO * 4 + 16).setOrigin(0).setInteractive({ useHandCursor: true });
    this.zona.on("pointerdown", (p: Phaser.Input.Pointer) => this.bajar(p));
    s.input.on("pointermove", (p: Phaser.Input.Pointer) => this.mover(p));
    s.input.on("pointerup", (p: Phaser.Input.Pointer) => this.soltar(p));
    s.input.on("pointerupoutside", (p: Phaser.Input.Pointer) => this.soltar(p)); // soltar fuera del lienzo: si no, el fantasma de la pieza se queda pegado
    // Pestañas de las gavetas: 6 de 60 px (todo el ancho del panel).
    this.tabs = GAVETAS.map(({ id, titulo }, i) => {
      const tx = -X0 + GAV3.tabW / 2 + GAV3.tabW * i;
      const zona = s.add.zone(tx, GAV3.tabY, GAV3.tabW, GAV3.tabH).setInteractive({ useHandCursor: true }).on("pointerdown", () => this.elegirGaveta(id));
      return { g: id, fondo: marco(s, tx, GAV3.tabY, "boton_secundario", GAV3.tabW - 2, 40), t: letras(s, tx, GAV3.tabY, titulo, 1.5).setOrigin(0.5), zona };
    });
    this.slots = [0, 1, 2, 3].map((i) => {
      const sx = ANCHO3 / 2 + (i - 1.5) * 90, zona = s.add.zone(sx, GAV3.filaY, GAV3.slotW, GAV3.slotH).setInteractive({ useHandCursor: true });
      const slot = { fondo: marco(s, sx, GAV3.filaY, "boton_secundario", GAV3.slotW, 46), zona, dib: s.add.container(sx, GAV3.filaY - 7), nombre: letras(s, sx, GAV3.filaY + 12, "", 1.5).setOrigin(0.5), id: null as string | null, clave: "" };
      arrastrable(s, zona, {
        puede: () => this.c.visible && !this.ev.bloqueado() && !!slot.id,
        fantasma: () => dibujoPieza(s, slot.id!, false, "normal", this.pint).setScale(1.2),
        sobre: (p) => this.marcar(p && slot.id ? this.ranuraBajo(slot.id, p) : null),
        soltar: (p) => this.colocar(slot.id!, p),
        tocar: () => { this.elegida = this.elegida === slot.id ? null : slot.id; this.sel = null; if (this.elegida) this.ev.aviso(tipoDe(this.elegida) === "D" ? `${DATO.D} Toca la placa.` : "Ahora toca la placa donde va la pieza."); this.repintar(); if (slot.id === PINTABLE) this.abrirPintor(); },
      });
      return slot;
    });
    this.ayuda = letras(s, ANCHO3 / 2, GAV3.filaY, AYUDA_CABLES, 1.5, GRIS).setOrigin(0.5).setCenterAlign().setMaxWidth(340).setVisible(false);
    // Menú de la pieza puesta: Girar (LED y diodo) y Quitar, botones de 64 × 56.
    this.menuB = ["Girar", "Quitar"].map((t, i) => {
      const yy = i ? 30 : -30, zona = s.add.zone(0, yy, 72, 58).setInteractive({ useHandCursor: true }).on("pointerdown", () => this.accionMenu(i ? "quitar" : "girar"));
      return { fondo: marco(s, 0, yy, "boton_primario", 68, 52), t: letras(s, 0, yy, t, 1.5, OSCURO).setOrigin(0.5), zona };
    });
    this.menu = s.add.container(0, 0, this.menuB.flatMap((b) => [b.fondo, b.t, b.zona])).setVisible(false);
    this.c.add([this.fondo, ...signos, this.unidasG, this.marcas, this.piezasC, this.cablesG, this.energiaG, this.ampC, this.efectos, this.voltsT, this.zona, ...this.tabs.flatMap((t) => [t.fondo, t.t, t.zona]),
      ...this.slots.flatMap((sl) => [sl.fondo, sl.dib, sl.nombre, sl.zona]), this.ayuda, this.menu]);
  }

  /** Protoboard: cuerpo crema, rieles rojo (+) y azul (−), canal central y tiras de 5 agujeros unidas por su pletina. */
  private dibujarPlaca() {
    const g = this.fondo, CREMA = 0xf1e8cf, HOYO = 0x5a5444;
    g.fillStyle(PALETA.noche).fillRoundedRect(-4, -4, ANCHO3 + 8, ALTO3 + 8, 8).fillStyle(CREMA).fillRoundedRect(0, 0, ANCHO3, ALTO3, 6);
    ([[RIEL_MAS, PALETA.coral], [RIEL_MENOS, PALETA.azul]] as const).forEach(([x, color]) => g.fillStyle(color, 0.25).fillRoundedRect(x - 11, Y0, 22, PASO * 4, 4).fillStyle(color).fillRect(x + (x < CANAL ? 10 : -12), Y0, 2, PASO * 4));
    g.fillStyle(0xa79a74).fillRect(CANAL - 5, 4, 10, ALTO3 - 8).fillStyle(0x6d6652).fillRect(CANAL - 3, 4, 6, ALTO3 - 8);
    for (let f = 0; f < 4; f++) {
      const y = filaY(f);
      for (const [x0, x1] of [[colX(0), colX(4)], [colX(5), colX(9)]] as const) g.fillStyle(0xe2d6b4).fillRoundedRect(x0 - 12, y - 15, x1 - x0 + 24, 30, 6).fillStyle(0xc9bb93).fillRect(x0, y - 1, x1 - x0, 3);
      if (f) g.fillStyle(0xd9cca6).fillRect(28, Y0 + PASO * f - 1, ANCHO3 - 56, 2);
    }
    for (const h of TODOS) { const { x, y } = coordHoyo(h); g.fillStyle(HOYO).fillRect(x - 4, y - 4, 8, 8); }
    return ([[RIEL_MAS, "+"], [RIEL_MENOS, "-"]] as const).map(([x, signo]) => letras(this.s, x, ALTO3 - 2, signo, 2, x < CANAL ? PALETA.coral : PALETA.azul).setOrigin(0.5, 1));
  }

  private local(p: Toque) { const v = this.c.getWorldTransformMatrix().applyInverse(p.worldX, p.worldY); return { x: v.x, y: v.y }; }
  private ranuraBajo(id: string, p: Toque) { const { x, y } = this.local(p); return ranuraPieza(this.m, id, x, y); }
  private colocar(id: string, p: Toque) {
    const r = this.ranuraBajo(id, p);
    if (!r) { this.ev.aviso(Math.abs(this.local(p).x - CANAL) < 12 ? "En la línea del centro no va: suéltala sobre los agujeros." : "Ahí no cabe: la pieza ocupa dos filas libres."); return false; }
    this.elegida = null; this.sel = null;
    this.ev.cambio(poner3(this.m, id === PINTABLE ? idPintada(ohmiosDePintura(this.pint)) : id, r)); // la sin pintar entra con lo que lleva pintado
    if (tipoDe(id) === "D") this.ev.aviso(DATO.D!);
    return true;
  }

  private elegirGaveta(g: Gaveta) {
    if (!this.c.visible) return;
    this.gavetaActual = g; this.elegida = null; this.sel = null; this.abrioGaveta = true;
    this.limpiarPuntas();
    this.ev.gaveta(g);
    this.repintar();
  }

  /** Pinta la placa de la zona: montaje, piezas de la gaveta y si los LED lucen (zona reparada) o se quemaron. */
  pintar(opciones: string[], volts: number, m: Montaje3, estado: Estado3, dañadas: Map<string, number> = this.dañadas) {
    this.dañadas = dañadas;
    for (const id of [...dañadas.keys()]) if (!m.piezas.some((p) => p.id === id)) dañadas.delete(id); // quitada: la gaveta devuelve una nueva
    if (m !== this.m) { this.amp = null; this.etiquetas.clear(); }
    const con = this.electrico(m), nuevos = estado === "encendido" ? [] : dañoLive(con, volts, new Set(dañadas.keys()));
    const sinR = nuevos.length > 0 && !m.piezas.some((p) => tipoDe(p.id) === "R" && Math.abs(corrientes3({ ...con, piezas: con.piezas.filter((q) => !dañadas.has(q.id)) }, volts).piezas[p.id] ?? 0) > 1e-3);
    for (const { id, amps } of nuevos) dañadas.set(id, amps);
    if (m !== this.m) { this.origen = null; this.punta = null; this.medida = null; this.selCable = null; if (this.sel && !m.piezas.some((p) => p.id === this.sel)) this.sel = null; }
    if (opciones.join() !== this.opciones.join()) { this.elegida = null; this.sel = null; this.punta = null; this.medida = null; this.gavetaActual = "R"; this.abrioGaveta = false; this.pint = PINTURA_INICIAL; this.ver = false; this.pintor.cerrar(); }
    this.opciones = opciones; this.volts = volts; this.m = m; this.estado = estado;
    if (estado === "encendido") { this.sel = null; this.selCable = null; } // placa resuelta: sin menú de pieza
    const pintada = m.piezas.find((p) => esPintada(p.id));
    if (pintada) this.pint = pinturaDe(ohmiosDePintada(pintada.id));
    if (!opciones.includes(PINTABLE)) this.pintor.cerrar();
    this.repintar();
    if (nuevos.length) this.puff(nuevos.map((n) => n.id), porqueQuemado(volts, Math.max(...nuevos.map((n) => n.amps)), sinR));
  }
  /** «Puff»: destello y humo negro sobre cada LED recién quemado (una sola vez), el sonido y el porqué los pone el Taller. */
  private puff(ids: string[], texto: string) {
    const s = this.s, reducido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    for (const p of this.m.piezas.filter((q) => ids.includes(q.id))) {
      const x = colX(p.c), y = (filaY(p.f) + filaY(p.f + 1)) / 2, flash = s.add.circle(x, y, 10, 0xffe14a, 0.9);
      this.efectos.add(flash);
      if (reducido) s.time.delayedCall(250, () => flash.destroy());
      else s.tweens.add({ targets: flash, scale: 3, alpha: 0, duration: 280, onComplete: () => flash.destroy() });
      if (!reducido && s.anims.exists("humo_negro")) { const h = anim(s, x, y - 6, "humo_negro", 2).setOrigin(0.5, 1); this.efectos.add(h); s.time.delayedCall(1800, () => h.destroy()); }
    }
    this.ev.quemo?.(texto, this.repetida);
  }
  /** Barra de corriente del LED (0-40 mA): gris < 10, verde 10-20, ámbar 20-30, rojo > 30; la marca es la corriente y el número va debajo. Quemado: marca al tope con lo que pasó. */
  private barra(x: number, y: number, amps: number, rota: boolean, izq: boolean) {
    const s = this.s, ma = amps * 1000, W = 40, bx = izq ? x - 16 - W : x + 16, by = y - 20, g = s.add.graphics();
    COLOR_ZONA.forEach((c, k) => g.fillStyle(c).fillRect(bx + (k * W) / 4, by, W / 4, 6));
    g.lineStyle(1, OSCURO).strokeRect(bx, by, W, 6).fillStyle(OSCURO).fillRect(bx + Math.min(ma, 40) / 40 * W - 1.5, by - 3, 3, 12);
    const color = rota || ma > 20 ? PALETA.coral : ma >= 10 ? PALETA.salvia : OSCURO;
    this.piezasC.add([g, letras(s, izq ? x - 16 : x + 16, y - 6, rota ? "0 mA" : amps >= 1 ? "" : textoCorriente(amps), 1.5, color).setOrigin(izq ? 1 : 0, 0.5).setDropShadow(2, 2, PALETA.marfil, 1)]);
  }
  /** Pestaña de la gaveta por su título («CABLES», «OTROS»…), en coordenadas del panel: ahí apunta la flecha de la pista. */
  rectaPestana(titulo: string): [number, number, number, number] | null {
    const i = GAVETAS.findIndex((g) => g.titulo.toUpperCase() === titulo);
    return i < 0 ? null : [this.c.x - X0 + GAV3.tabW / 2 + GAV3.tabW * i, this.c.y + GAV3.tabY, GAV3.tabW, GAV3.tabH];
  }
  /** Tras medir o cambiar de modo: borra la punta roja pendiente. */
  limpiarPuntas() { this.punta = null; this.medida = null; this.quitarAmperimetro(); this.marcar(null); }
  private quitarAmperimetro() { if (this.amp) { this.amp = null; this.repintar(); } }
  /** El montaje como lo ve el motor: con el amperímetro puesto y la pila al derecho o al revés. */
  private electrico(m: Montaje3): Montaje3 { const c = this.amp ? { ...m, cables: [...m.cables, this.amp] } : m; return this.invertida ? pilaAlReves(c) : c; }
  /** El amperímetro cierra el camino entre sus puntas: se ve la corriente pasar por él (y lo que queme). */
  puentear(punto: string) { this.amp = punto.split("~") as [Hoyo, Hoyo]; this.pintar(this.opciones, this.volts, this.m, this.estado); }
  etiquetar(id: string, texto: string) { this.etiquetas.set(id, texto); this.repintar(); }
  borrarEtiquetas() { this.etiquetas.clear(); this.repintar(); }
  /** Cierra el menú de pieza o cable (al lograr un paso no se queda encima de la placa). */
  soltarSeleccion() { if (this.sel || this.selCable !== null) { this.sel = null; this.selCable = null; this.repintar(); } }
  /** Agujeros de la última medida en coordenadas del panel (para las puntas animadas). */
  puntasPanel(): { a: P2; b: P2 } | null {
    if (!this.medida) return null;
    const [a, b] = this.medida.map(coordHoyo) as [P2, P2];
    return { a: { x: this.c.x + a.x, y: this.c.y + a.y }, b: { x: this.c.x + b.x, y: this.c.y + b.y } };
  }

  private repintar() {
    const s = this.s, m = this.m, con = this.electrico(m), cables = this.amp ? [...m.cables, this.amp] : m.cables;
    this.voltsT.setText(`${rotuloPila(this.volts)}${this.invertida ? " al revés" : ""}`);
    this.signos.forEach((t, i) => t.setText((i === 0) !== this.invertida ? "+" : "-")); // rótulo coherente con la pila
    this.piezasC.removeAll(true);
    const flujo = corrientes3({ ...con, piezas: m.piezas.filter((q) => !this.dañadas.has(q.id) && !(this.abierto && tipoDe(q.id) === "S")) }, this.volts), quemado = this.estado === "quemado", pasa = (id: string) => !quemado && Math.abs(flujo.piezas[id] ?? 0) > 1e-3; // quemado: sin energía, sin «ON»
    // Tiras unidas: rojo = al +, azul = al −, verde = unidas entre sí (así se ve la conexión aunque no haya energía todavía)
    const u = this.unidasG.clear();
    for (const [nodo, a] of tirasUnidas(m)) {
      const color = a === "mas" ? PALETA.coral : a === "menos" ? PALETA.azul : 0x4cc764;
      if (nodo === "+" || nodo === "-") continue;
      const f = Number(nodo[0]), c0 = nodo[1] === "I" ? 0 : 5;
      u.fillStyle(color, 0.3).fillRoundedRect(colX(c0) - 12, filaY(f) - 15, colX(c0 + 4) - colX(c0) + 24, 30, 6);
    }
    this.flujos = [];
    this.ampsLed = m.piezas.filter((p) => tipoDe(p.id) === "L" && pasa(p.id)).map((p) => flujo.piezas[p.id]!);
    for (const p of m.piezas) {
      const i = flujo.piezas[p.id] ?? 0, vivo = pasa(p.id), x = colX(p.c), arriba = { x, y: filaY(p.f) }, abajo = { x, y: filaY(p.f + 1) };
      const rota = this.dañadas.has(p.id), estado: Estado3 = rota ? "quemado" : this.estado !== "normal" ? this.estado : vivo ? "encendido" : "normal"; // con energía, la carga se enciende ya
      const d = dibujoPieza(s, p.id, p.g, "LFM".includes(tipoDe(p.id)) ? estado : "normal", PINTURA_INICIAL, this.abierto).setPosition(x, (filaY(p.f) + filaY(p.f + 1)) / 2);
      if (vivo) this.flujos.push({ r: i > 0 !== p.g ? [arriba, abajo] : [abajo, arriba], amps: i });
      if (p.id === this.sel) this.piezasC.add(s.add.rectangle(d.x, d.y, 30, PASO + 6).setStrokeStyle(2, CIAN));
      this.piezasC.add(d);
      if (rota) this.piezasC.add(s.add.graphics().lineStyle(4, PALETA.coral).lineBetween(d.x - 9, d.y - 9, d.x + 9, d.y + 9).lineBetween(d.x + 9, d.y - 9, d.x - 9, d.y + 9)); // marca de dañada
      if (tipoDe(p.id) !== "R") { // nombre al lado: sin él un foco pasaba por motor
        const izq = p.c >= 8, n = letras(s, x + (izq ? -14 : 14), d.y + 10, rota ? "Quemado" : NOMBRE_CORTO[tipoDe(p.id)] ?? "", 1, rota ? PALETA.coral : OSCURO).setOrigin(izq ? 1 : 0, 0.5);
        this.piezasC.add([s.add.rectangle(n.x + (izq ? 2 : -2), n.y, n.width + 4, n.height + 2, 0xf1e8cf, 0.92).setOrigin(izq ? 1 : 0, 0.5), n]);
      }
      if (tipoDe(p.id) === "L") { if (rota || (vivo && !this.aCiegas)) this.barra(x, d.y, rota ? this.dañadas.get(p.id)! : Math.abs(i), rota, p.c >= 8); } // el LED muestra sus mA; foco y motor, «ON»
      else if (vivo && "FM".includes(tipoDe(p.id))) this.piezasC.add(letras(s, x + 16, d.y - 6, "ON", 1.5, PALETA.salvia).setOrigin(0, 0.5).setDropShadow(2, 2, OSCURO, 1));
    }
    if (!!flujo.corto !== this.cortoVisto) { this.cortoVisto = !!flujo.corto; if (flujo.corto) this.ev.corto?.(); }
    if (flujo.corto) this.piezasC.add([s.add.rectangle(CANAL, ALTO3 - 28, 316, 36, PALETA.coral, 0.96).setStrokeStyle(2, OSCURO), letras(s, CANAL, ALTO3 - 28, "¡CORTO! Toca un cable: Quitar", 2, OSCURO).setOrigin(0.5)]);
    this.cablesG.clear();
    for (const [i, k] of cables.entries()) {
      const esAmp = i === m.cables.length, r = ruta(k[0], k[1], m, i).map(({ x, y }) => new Phaser.Math.Vector2(x, y)), A = r[0]!, B = r.at(-1)!;
      if (i === this.selCable) this.cablesG.lineStyle(11, CIAN).strokePoints(r); // seleccionado: borde cian
      this.cablesG.lineStyle(7, OSCURO).strokePoints(r).lineStyle(4, this.estado === "encendido" || esAmp ? PALETA.ambarClaro : colorCable3(k)).strokePoints(r)
        .fillStyle(OSCURO).fillCircle(A.x, A.y, 7).fillCircle(B.x, B.y, 7).fillStyle(colorCable3(k)).fillCircle(A.x, A.y, 5).fillCircle(B.x, B.y, 5).fillStyle(PALETA.marfil).fillCircle(A.x, A.y, 2).fillCircle(B.x, B.y, 2); // soldadura: se ve enganchado
      const amps = flujo.cables[i] ?? 0;
      if (!quemado && Math.abs(amps) > 1e-3) this.flujos.push({ r: amps > 0 ? r : [...r].reverse(), amps });
    }
    this.ampC.removeAll(true);
    if (this.amp) { const r = ruta(this.amp[0], this.amp[1], m, m.cables.length), a = r[2]!, b = r[3]!, x = (a.x + b.x) / 2, y = (a.y + b.y) / 2; this.ampC.add([s.add.circle(x, y, 10, PALETA.ambarClaro).setStrokeStyle(2, OSCURO), letras(s, x, y, "A", 2, OSCURO).setOrigin(0.5)]); }
    for (const p of m.piezas) {
      const t = this.etiquetas.get(p.id);
      if (!t) continue;
      const izq = p.c >= 8, x = colX(p.c) + (izq ? -16 : 16), y = (filaY(p.f) + filaY(p.f + 1)) / 2 + (tipoDe(p.id) === "R" ? -4 : 27), l = letras(s, x, y, t, 1.5, PALETA.marfil).setOrigin(izq ? 1 : 0, 0.5);
      this.piezasC.add([s.add.rectangle(l.x + (izq ? 3 : -3), y, l.width + 6, l.height + 4, OSCURO).setOrigin(izq ? 1 : 0, 0.5), l]);
    }
    this.pintarEnergia();
    // Gaveta: pestaña activa y sus piezas (las ya puestas no salen).
    const ver = this.c.visible;
    for (const t of this.tabs) { t.fondo.setTexture(t.g === this.gavetaActual ? "boton_primario" : "boton_secundario"); t.t.setTint(t.g === this.gavetaActual ? OSCURO : PALETA.marfil); t.zona.input!.enabled = ver; }
    const piezas = this.gavetaActual === "medir" || this.gavetaActual === "cable" ? [] : enGaveta(this.opciones, m, this.gavetaActual);
    this.slots.forEach((sl, i) => {
      const id = piezas[i] ?? null, vis = !!id && this.gavetaActual !== "medir";
      sl.id = id;
      sl.fondo.setVisible(vis).setTexture(id && id === this.elegida ? "boton_primario" : "boton_secundario");
      sl.zona.input!.enabled = ver && vis;
      const clave = id === PINTABLE ? `${id}${this.pint.join()}` : id ?? ""; // la sin pintar se redibuja con cada color
      if (sl.clave !== clave) { sl.clave = clave; sl.dib.removeAll(true); if (id) sl.dib.add(dibujoPieza(s, id, false, "normal", this.pint).setAngle(-90)); }
      sl.dib.setVisible(vis);
      const nom = id && tipoDe(id) !== "R" ? nombrePieza(id) : "";
      sl.nombre.setVisible(vis).setText(nom).setFontSize(nom.length > 8 ? 10 : 12).setTint(id === this.elegida ? OSCURO : PALETA.marfil); // «Interruptor», «Fusible 0,5 A»: no caben a 12 px
    });
    const vacia = this.gavetaActual !== "medir" && this.gavetaActual !== "cable" && !piezas.length && this.abrioGaveta;
    this.ayuda.setVisible(this.gavetaActual === "cable" || vacia).setText(vacia ? textoGavetaVacia(this.opciones, this.gavetaActual) : `${AYUDA_CABLES} Para quitar un cable, tócalo.`);
    // Menú de la pieza seleccionada, al lado de la pieza (hacia el centro de la placa).
    const p = this.sel ? m.piezas.find((q) => q.id === this.sel) : undefined, k = this.selCable !== null ? m.cables[this.selCable] : undefined;
    this.menu.setVisible(!!p || !!k);
    this.menuB.forEach((b, i) => { const on = (!!p && (i === 1 || (polar(p.id) && !this.dañadas.has(p.id)))) || (!!k && i === 1); b.fondo.setVisible(on); b.t.setVisible(on); b.zona.input!.enabled = on && ver; });
    if (k) { const r = ruta(k[0], k[1], m, this.selCable!), mid = r[Math.floor(r.length / 2)]!; this.menu.setPosition(Math.min(ANCHO3 - 40, Math.max(40, mid.x)), Math.min(ALTO3 - 60, Math.max(0, mid.y - 30))); } // «Quitar» (y 30 del menú) sobre el centro del cable
    if (p) this.menu.setPosition(colX(p.c) < CANAL ? Math.max(colX(p.c) + 52, colX(4) + 4) : Math.min(colX(p.c) - 52, colX(5) - 4), // junto al canal: no tapa la columna vecina
      Math.min(ALTO3 - 60, Math.max(60, (filaY(p.f) + filaY(p.f + 1)) / 2)));
    this.marcar(null);
    this.actualizarPintor();
  }

  /** Abre la hoja de pintura bajo la placa, pegada al borde de abajo: la tarea de arriba (el valor a pintar) y la placa siguen a la vista. */
  private abrirPintor() {
    if (!this.c.visible) return;
    const o = this.c.getWorldTransformMatrix();
    this.pintor.abrir(o.tx + ANCHO3 / 2, this.s.scale.height);
    this.actualizarPintor();
  }
  private actualizarPintor() {
    if (!this.pintor.abierto) return;
    const t = textoPintada(this.volts, this.m, this.pint, this.ver, this.aCiegas);
    this.pintor.actualizar({ pint: this.pint, visible: t.visible, valor: textoOhmios(ohmiosDePintura(this.pint)), largo: ohmiosDePintura(this.pint) >= 1000 ? `son ${ohmiosDePintura(this.pint)} Ω` : "", l1: t.l1, l2: t.l2, l3: t.l3, editable: !this.ev.bloqueado() });
  }
  /** Pinta una banda: si la resistencia ya está en la placa cambia su valor al instante (el lazo se recalcula en vivo); repintar vuelve a ocultar el valor y repone el LED quemado. */
  private pintaBanda(pos: number, color: string) {
    const n = pintarBanda(this.pint, pos, color);
    if (this.ev.bloqueado() || n === this.pint) return;
    this.pint = n; this.ver = false;
    const p = this.m.piezas.find((q) => esPintada(q.id));
    if (!p) return this.repintar();
    const nuevo = idPintada(ohmiosDePintura(n));
    if (this.sel === p.id) this.sel = nuevo;
    // shortcut: banda a banda, un valor intermedio que queme desde un LED sano aún cuenta una vez; si molesta, aplicar el color al cerrar la hoja.
    this.repetida = this.dañadas.size > 0;
    this.dañadas.clear(); // repintar = volver a probar con un LED nuevo
    this.ev.cambio(renombrar3(this.m, p.id, nuevo));
    this.repetida = false;
  }

  /** Puntos que corren por donde pasa energía (en el sentido de la corriente): velocidad y color según los mA. */
  private pintarEnergia() {
    const g = this.energiaG.clear();
    if (!this.c.visible) return;
    for (const { r, amps } of this.flujos) {
      const { paso, color } = puntoCorriente(amps, this.aCiegas ? [] : this.ampsLed);
      let resto = (this.tic * paso) % 16;
      for (let k = 0; k + 1 < r.length; k++) {
        const a = r[k]!, b = r[k + 1]!, l = Math.hypot(b.x - a.x, b.y - a.y);
        for (; resto < l; resto += 16) {
          const x = a.x + ((b.x - a.x) * resto) / l, y = a.y + ((b.y - a.y) * resto) / l;
          g.fillStyle(OSCURO).fillCircle(x, y, 4).fillStyle(color).fillCircle(x, y, 2.5);
        }
        resto -= l;
      }
    }
  }

  mostrar(ver: boolean) {
    this.c.setVisible(ver);
    this.zona.input!.enabled = ver;
    if (!ver) { this.pintor.cerrar(); this.menu.setVisible(false); this.selCable = null; for (const t of this.tabs) t.zona.input!.enabled = false; for (const sl of this.slots) sl.zona.input!.enabled = false; for (const b of this.menuB) b.zona.input!.enabled = false; }
  }

  private accionMenu(a: "girar" | "quitar") {
    if (this.selCable !== null && a === "quitar" && !this.ev.bloqueado()) { const i = this.selCable; this.selCable = null; return this.ev.cambio(quitarCable3(this.m, i)); }
    const id = this.sel;
    if (!id || this.ev.bloqueado()) return;
    if (a === "quitar") { this.sel = null; this.ev.cambio(quitar3(this.m, id)); }
    else this.ev.cambio(girar3(this.m, id));
  }

  private bajar(p: Phaser.Input.Pointer) {
    if (!this.c.visible || this.ev.bloqueado() || this.ev.humo?.()) return;
    const { x, y } = this.local(p), medir = this.ev.medir();
    if (medir) {
      const pz = piezaEn3(this.m, x, y);
      if (!pz) { this.soltarSeleccion(); return this.sondear(x, y, medir); }
      const mantiene = this.s.time.delayedCall(450, () => { this.arr = undefined; this.punta = null; this.medida = null; this.sel = pz.id; this.ev.aviso(datoPieza(pz.id)); if (esPintada(pz.id)) this.abrirPintor(); this.repintar(); });
      this.arr = { x0: x, y0: y, id: p.id, activo: false, mantiene };
      return;
    }
    if (this.elegida) { const id = this.elegida; this.colocar(id, p); return this.repintar(); }
    const pz = piezaEn3(this.m, x, y), desdePieza = this.gavetaActual === "cable" && this.estado !== "quemado" ? hoyoDePieza(this.m, x, y) : null;
    // en Cables: arrastrar desde una pieza tiende el cable; un toque sin arrastrar abre «Girar / Quitar»
    if (desdePieza) { this.selCable = null; this.arr = { x0: x, y0: y, id: p.id, activo: false, hoyo: desdePieza, toca: pz?.id }; return; }
    if (pz) { this.selCable = null; this.arr = { x0: x, y0: y, id: p.id, activo: false, pieza: pz.id }; return; }
    const hl = hoyoLibre(this.m, x, y), i = cableEn3(this.m, x, y);
    // Un cable tendido pasa por encima de agujeros libres de su fila: sobre un agujero manda el agujero (si no, el toque borraba el cable y no nacía el nuevo).
    const sobreHoyo = !!hl && Math.hypot(coordHoyo(hl).x - x, coordHoyo(hl).y - y) < 9;
    if (i >= 0 && !sobreHoyo) { this.arr = { x0: x, y0: y, id: p.id, activo: false, cable: i }; return; } // el toque lo selecciona al soltar
    if (this.sel || this.selCable !== null) { this.sel = null; this.selCable = null; this.repintar(); }
    const h = hl;
    if (!h) { this.origen = null; if (tiraEn(x, y)) this.ev.aviso("Esa fila está llena: usa otra."); return this.marcar(null); }
    this.arr = { x0: x, y0: y, id: p.id, activo: false, hoyo: h };
  }

  /** Dos toques: punta roja y punta negra. */
  private sondear(x: number, y: number, medir: (punto: string) => void) {
    const h = hoyoCerca(x, y);
    if (!h) return this.ev.aviso("Toca un agujero de la placa o una barra.");
    if (!this.punta) { this.punta = h; this.medida = null; this.quitarAmperimetro(); this.ev.aviso("Punta roja puesta. Toca el segundo punto (punta negra)."); return this.marcar(null); }
    const a = this.punta; this.punta = null; this.medida = [a, h];
    this.marcar(null);
    return medir(`${a}~${h}`);
  }

  private mover(p: Phaser.Input.Pointer) {
    const d = this.arr;
    if (!d || p.id !== d.id || d.mantiene) return;
    const { x, y } = this.local(p);
    if (!d.activo) { if (Math.hypot(x - d.x0, y - d.y0) < 10) return; d.activo = true; this.origen = null; this.sel = null; if (d.cable !== undefined) { this.selCable = d.cable; this.repintar(); this.ev.aviso("Suelta fuera de la placa para quitarlo."); } }
    if (d.cable !== undefined) return;
    if (d.pieza) {
      d.fantasma ??= dibujoPieza(this.s, d.pieza, this.m.piezas.find((q) => q.id === d.pieza)?.g).setDepth(1000).setAlpha(0.85);
      d.fantasma.setPosition(p.worldX, p.worldY);
      return this.marcar(ranuraPieza(this.m, d.pieza, x, y));
    }
    this.marcar(null, d.hoyo, hoyoDePieza(this.m, x, y) ?? hoyoLibre(this.m, x, y), { x, y });
  }

  private soltar(p: Phaser.Input.Pointer) {
    const d = this.arr;
    if (!d || p.id !== d.id) return;
    this.arr = undefined;
    d.fantasma?.destroy();
    if (d.mantiene) { d.mantiene.remove(); const medir = this.ev.medir(); if (medir) { this.soltarSeleccion(); this.sondear(d.x0, d.y0, medir); } return; }
    const { x, y } = this.local(p);
    if (d.cable !== undefined) { // toque: selecciona (otro toque lo suelta); arrastre: fuera de la placa se quita, dentro vuelve
      this.origen = null; this.sel = null;
      if (!d.activo) { this.selCable = this.selCable === d.cable ? null : d.cable; if (this.selCable !== null) this.ev.aviso("Pulsa Quitar o arrástralo fuera."); return this.repintar(); }
      if (!tiraEn(x, y)) { this.selCable = null; return this.ev.cambio(quitarCable3(this.m, d.cable)); }
      return this.repintar();
    }
    if (d.pieza) {
      if (!d.activo) { this.sel = this.sel === d.pieza ? null : d.pieza; this.origen = null; if (this.sel && esPintada(this.sel)) this.abrirPintor(); if (this.sel) this.ev.aviso(datoPieza(d.pieza)); return this.repintar(); }
      const r = ranuraPieza(this.m, d.pieza, x, y);
      if (r) return this.ev.cambio(poner3(this.m, d.pieza, r));
      if (!tiraEn(x, y)) return this.ev.cambio(quitar3(this.m, d.pieza)); // soltada fuera de la placa: vuelve a la gaveta
      this.ev.aviso("Ahí no cabe: la pieza ocupa dos filas libres.");
      return this.repintar();
    }
    if (!d.activo && d.toca && !this.origen) { this.sel = this.sel === d.toca ? null : d.toca; if (this.sel && esPintada(this.sel)) this.abrirPintor(); return this.repintar(); }
    if (!d.activo) { // toque-toque: origen y luego destino
      if (!this.origen) { this.origen = d.hoyo!; this.ev.aviso("Ahora toca otro agujero o una barra."); return this.marcar(null); }
      const a = this.origen; this.origen = null;
      return a === d.hoyo ? this.marcar(null) : this.unir(a, d.hoyo!);
    }
    const b = hoyoDePieza(this.m, x, y) ?? hoyoLibre(this.m, x, y); // soltar sobre una pieza la engancha por esa pata
    if (b) return this.unir(d.hoyo!, b);
    this.ev.aviso("Suelta el cable en otra fila o en una barra.");
    this.marcar(null);
  }

  private unir(a: Hoyo, b: Hoyo) {
    const n = ponerCable3(this.m, a, b);
    if (!n) { this.ev.aviso("Ese cable no sirve: une dos agujeros libres distintos."); return this.marcar(null); }
    this.ev.cambio(n);
  }

  /** Resaltes: ranura de la pieza que se arrastra, origen del cable y su vista previa, tiras destino y la punta roja del multímetro. */
  private marcar(ranura: { f: number; c: number } | null, desde: Hoyo | null = this.origen, sobre: Hoyo | null = null, dedo?: P2) {
    const g = this.marcas.clear();
    // Al arrastrar, las dos filas de 5 donde caerán las patas se encienden enteras: se ve qué queda unido.
    if (ranura) for (const f of [ranura.f, ranura.f + 1]) { const c0 = ranura.c < 5 ? 0 : 5; g.fillStyle(PALETA.ambar, 0.35).fillRoundedRect(colX(c0) - 12, filaY(f) - 15, colX(c0 + 4) - colX(c0) + 24, 30, 6); }
    if (ranura) for (const f of [ranura.f, ranura.f + 1]) g.lineStyle(4, CIAN).strokeCircle(colX(ranura.c), filaY(f), 12).fillStyle(CIAN, 0.45).fillCircle(colX(ranura.c), filaY(f), 12);
    if (ranura) g.fillStyle(CIAN, 0.35).fillRect(colX(ranura.c) - 14, filaY(ranura.f), 28, PASO).lineStyle(2, CIAN).strokeRect(colX(ranura.c) - 14, filaY(ranura.f), 28, PASO);
    if (this.elegida || ranura || dedo) { // agujeros libres donde puede caer la pieza (o la punta del cable): anillo verde bien visible
      const us = ocupados(this.m);
      for (const h of TODOS) {
        if (us.has(h) || (!dedo && (h[0] === "+" || h[0] === "-"))) continue;
        const { x, y } = coordHoyo(h);
        g.fillStyle(PALETA.salvia, 0.8).fillCircle(x, y, 5).lineStyle(2, PALETA.salvia, 0.9).strokeCircle(x, y, 8);
      }
    }
    if (desde) {
      const A = puntaVista(this.m, desde);
      g.lineStyle(3, CIAN).strokeCircle(A.x, A.y, 11);
      if (sobre) { const B = puntaVista(this.m, sobre); g.lineStyle(3, CIAN).strokeCircle(B.x, B.y, 11); }
      const fin = sobre ? puntaVista(this.m, sobre) : dedo;
      if (fin && dedo) g.lineStyle(4, CIAN, sobre ? 1 : 0.5).strokePoints([new Phaser.Math.Vector2(A.x, A.y), new Phaser.Math.Vector2(fin.x, A.y), new Phaser.Math.Vector2(fin.x, fin.y)]);
    }
    for (const [h, color] of [[this.punta, PALETA.coral], ...(this.medida ? [[this.medida[0], PALETA.coral], [this.medida[1], 0x202432]] : [])] as [Hoyo | null, number][]) {
      if (!h) continue;
      const { x, y } = coordHoyo(h);
      g.lineStyle(3, PALETA.marfil).strokeCircle(x, y, 10).lineStyle(3, color).strokeCircle(x, y, 7);
    }
  }
}
