/**
 * Placa de la nave en Phaser (mecánica «placa», boceto v2 del 8-dic): protoboard de 11 filas en tres zonas (LUCES, EMERGENCIA, MOTOR) con
 * rieles + y −, pestañas de gavetas y su fila de piezas debajo. Las piezas se ARRASTRAN de la gaveta a la placa (o toque y toque); un toque
 * en una pieza puesta abre «Girar / Quitar» y arrastrarla la mueve. Los cables se arrastran de una tira a otra; tocar uno lo selecciona.
 * Con la gaveta MEDIR, dos toques miden entre dos agujeros. La geometría vive en placaNave.ts; las reglas, en el motor (engine/placa3.ts).
 * Portada del boceto (tablero3.ts de la placa nueva); la placa clásica de la Ruta sigue en tablero3.ts.
 */
import { PALETA } from "./paleta";
import * as Phaser from "phaser";
import { anim, img, letras, marco, resistenciaBandas } from "./arte";
import { alzado, arrastrable, type Toque } from "./arrastre";
import { bandas, colorDe, leerColores } from "./colores";
import {
  ALTO3, ALTO_FILAS, ANCHO3, AYUDA_CABLES, bordesZona, CANAL, filaDe, COLOR_LED, GAVETAS, GEO, HOYO as LADO, PASO, RIEL_MAS, RIEL_MENOS, VACIO, X0, Y0, cableEn3, colorCable3, colX, coordHoyo, enGaveta, filaY, girar3,
  EL_NOMBRE, focoEnSerie, hoyosPara, porQueNoCabe, porQueNoCable, hoyoCerca, piezaJunto, tirasUnidas, hoyoDePieza, hoyoLibre, nombrePieza, ocupados, piezaEn3, polar, poner3, ponerCable3, puntaVista, quitar3, quitarCable3, ranuraPieza, ruta, sobrePuente, tiraEn, tipoDe, TODOS, valorDe, zonasDe,
  type Gaveta, type Hoyo, type Montaje3, type P2,
} from "./placaNave";
import { MARGEN, PIEZA_H, PIEZA_W, mezcla, piezaPx, protoboardPx } from "./placaPx";
import { corrientes3, ENTRADA, esFijo, FILAS_NAVE as FILAS, fotoNave, LED_VISIBLE_A, nodoDe, patas, puenteEn, quemanNave, reservado, ZONAS, zonaFila, zonaHoyo, zonaTipo, type CuadroNave } from "../../spike/src/engine/placa3";
import { puenteTecnico } from "../../spike/src/engine/ejercicios/placaTecnico";
import { tocarPuente, type Marca } from "../../spike/src/engine/guiaNave";
import { fichaDe } from "../../spike/src/engine/experto";
import { textoVolts } from "./vista";

const OSCURO = PALETA.noche, CIAN = PALETA.cian, GRIS = PALETA.niebla;
/** Colores de las zonas de la nave (luces, emergencia, motor) y de lo unido a cada pata al arrastrar (pata de arriba y de abajo). */
export const COLOR_ZONA = [PALETA.ambar, PALETA.rival, PALETA.salvia] as const;
const PATA_A = CIAN, PATA_B = 0xf28c28;
/**
 * Franja (bandeja de piezas, o «Girar · Quitar · ✕» si hay algo elegido) y pestañas bajo la placa (boceto BOCETO-TACTIL-PLACA, opción A, 16-dic).
 * Van en px de lienzo FUERA de la escala de la placa (`g`): franja de 48, 4 de aire y pestañas de 54 × 48 con 4 entre ellas. (0, 0) = esquina de la franja.
 */
export const GAV3 = { ancho: 360, alto: 100, franjaH: 48, tabX: 8, tabW: 54, tabH: 48, tabPaso: 58, tabY: 76, slotW: 82, slotH: 60 } as const;
/** Zona táctil (px de diseño) que da 44 px reales con el lienzo a ×0,738 (375×553 con muesca). Las de la franja van de −9 a 51: 7 px sobre el borde de la placa (bajo su última fila) y hasta las pestañas. */
const TOQUE_BAJO = 60;
/** Margen bajo las pestañas (px) sin contar la zona segura del teléfono. */
export const MARGEN_BAJO = 11;
export type Estado3 = "normal" | "encendido" | "quemado";
/** Casilla «MÁS» de una gaveta con páginas (Experto: más de 4 piezas → 3 por página y la cuarta casilla pasa de página). */
const MAS = "+";
/** Táctil: lo que se arrastra (pieza o punta de cable) va estos px por encima del dedo, para ver dónde cae (15-dic: la yema tapaba la ranura). */
export const ALZA = 48;

export interface Eventos3 {
  cambio: (m: Montaje3) => void;
  /** `fallo`: queda fijo hasta el próximo toque. */
  aviso: (t: string, fallo?: boolean) => void;
  /** Multímetro encendido: medir entre dos agujeros («h1~h2»). null = no se mide. */
  medir: () => ((punto: string) => void) | null;
  bloqueado: () => boolean;
  /** Se eligió una pestaña (la de «Medir» muestra el multímetro). */
  gaveta: (g: Gaveta) => void;
  /** Hay humo del rival encima: el toque lo limpia y no toca la placa (antes atravesaba y creaba cables). */
  humo?: () => boolean;
  /** Piezas que se acaban de quemar con la pila (LED, fusible o resistencia), con los amperios que las quemaron. */
  quema?: (q: { id: string; amps: number }[]) => void;
  /** El jugador movió la palanca de un interruptor (`cerrado`: quedó encendido): en Novato, encender pide la prueba del paso. */
  palanca?: (cerrado: boolean) => void;
}
/** LED con más de 20 mA (y hasta 30, que ya lo quema): se avisa en la placa. */
const MUCHA_A = 0.02;
/** Paquete gráfico 17-dic (BOCETO-GRAFICOS-VOLTAJE-PLACA-MENU): sin sacudidas, destellos, lluvia ni chispas con movimiento reducido. */
const REDUCIDO = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const N_CHISPAS = 24, TRAMA = "trama_noche";
/** Trama ordenada (tablero de 3 px sobre un velo) en azul noche: cubre las zonas que aún no se abren (M6) y oscurece la placa en la tormenta (M9). Oscurece lo mismo que el gris liso de antes (≈ 62 %). */
function texturaTrama(s: Phaser.Scene) {
  if (s.textures.exists(TRAMA)) return TRAMA;
  const t = s.textures.createCanvas(TRAMA, 6, 6)!, c = t.getContext(); // 3 px: con 2 la escala de la placa (≈ 0,86) sacaba aguas
  c.fillStyle = "rgba(21,26,44,.5)"; c.fillRect(0, 0, 6, 6);
  c.fillStyle = "rgba(21,26,44,.73)"; c.fillRect(0, 0, 3, 3); c.fillRect(3, 3, 3, 3);
  t.refresh(); t.setFilter(Phaser.Textures.FilterMode.NEAREST);
  return TRAMA;
}

/** Textura pixel-art de la pieza (placaPx.ts): se crea una vez por pieza y estado. */
function texturaPieza(s: Phaser.Scene, id: string, estado: Estado3, cerrado: boolean) {
  const t = tipoDe(id), v = valorDe(id), clave = `px_${t}${v}_${estado}_${cerrado ? 1 : 0}`;
  if (!s.textures.exists(clave)) {
    const tx = s.textures.createCanvas(clave, PIEZA_W, PIEZA_H)!;
    piezaPx(tx.getContext(), t, v, estado, cerrado, t === "R" ? bandas(Number(v)).map((n) => colorDe(n).hex) : [COLOR_LED[v] ?? PALETA.coral]);
    tx.refresh();
    tx.setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
  return clave;
}

/** Dibujo vertical de una pieza: patas en (0, −PASO/2) y (0, +PASO/2); ánodo arriba salvo girada. */
export function dibujoPieza(s: Phaser.Scene, id: string, girada = false, estado: Estado3 = "normal", cerrado = false, fundido = false): Phaser.GameObjects.Container {
  const c = s.add.container(0, 0), t = tipoDe(id), v = valorDe(id), h = PASO / 2;
  if (t === "F" || t === "U") { // foco y fusible: sprites del kit
    c.add(s.add.graphics().fillStyle(0x8a93a6).fillRect(-2, -h, 4, PASO).fillStyle(0xc0c7d1).fillRect(-2, -h, 2, PASO));
    c.add(t === "F" ? img(s, 0, 0, fundido ? "foco_fundido" : estado === "encendido" ? "foco_encendido" : "foco_apagado", 2).setOrigin(0.5) : img(s, 0, 0, v === "0.1" ? "fusible2_fino" : "fusible2_medio", 2).setOrigin(0.5).setAngle(90));
    return c;
  }
  if (t === "L" && estado === "encendido") c.add(s.add.graphics().fillStyle(COLOR_LED[v] ?? PALETA.coral, 0.35).fillCircle(0, girada ? 5 : -5, 19));
  c.add(s.add.image(0, 0, texturaPieza(s, id, estado, cerrado)).setFlipY(girada));
  // + = pata larga (ánodo) o pata + del capacitor; sobre placa oscura (ámbar claro sobre la placa crema casi no se veía, 14-dic).
  const signo = (y: number, t0: string) => c.add([s.add.rectangle(16, y + 5, 13, 13, OSCURO).setStrokeStyle(1, PALETA.ambar), letras(s, 16, y + 5, t0, 1.5, PALETA.ambarClaro).setOrigin(0.5)]);
  if (t === "L" || t === "C") signo(girada ? h - 14 : -h + 2, "+");
  return c;
}

const zonaDeY = (y: number) => zonaFila(filaDe(y));
const NOMBRE_CORTO: Record<string, string> = { L: "LED", D: "Diodo", S: "Interr.", F: "Foco", M: "Motor", U: "Fusible", C: "Capac." };
/** Aviso al tocar una pieza con sentido (menú Girar / Quitar). */
const GIRAR: Record<string, string> = { L: "Girar voltea el LED: solo deja pasar la corriente en un sentido.", D: "Girar voltea el diodo: solo deja pasar la corriente en un sentido.", C: "Girar voltea el capacitor: su pata + va del lado de la barra roja." };

export class TableroNave {
  readonly c: Phaser.GameObjects.Container;
  /** Franja y pestañas: a tamaño real, no a la escala de la placa (`ubicarGaveta`). */
  readonly g: Phaser.GameObjects.Container;
  private m: Montaje3 = VACIO;
  private opciones: string[] = [];
  private volts = 9;
  private estado: Estado3 = "normal";
  gavetaActual: Gaveta = "R";
  /** Gabinete abierto (fila de piezas o multímetro a la vista); se cierra arrastrando una pestaña hacia abajo y se abre hacia arriba o con un toque. */
  abierta = true;
  /** y del toque que empezó en una pestaña (para abrir o cerrar el gabinete arrastrando). */
  private tirador: number | null = null;
  /** Interruptores (de palanca) cerrados por el jugador: entran abiertos y un toque los cambia. Solo cambia lo que se ve; el árbitro prueba los dos estados. */
  private cerrados = new Set<string>();
  /** Piezas quemadas puestas en la placa: abren el circuito hasta que se quitan (a la gaveta vuelve una nueva). Moverlas no las arregla. */
  readonly quemadas = new Set<string>();
  /** Lupa: la resistencia tocada en la gaveta, en grande y sin sus ohmios. */
  private readonly lupa: Phaser.GameObjects.Container;
  /** Pieza de la gaveta tocada (sin arrastrar), esperando un toque en la placa. */
  private elegida: string | null = null;
  /** Pieza que se arrastra desde la gaveta (para marcar dónde cabe aunque el dedo esté donde no). */
  private lleva: string | null = null;
  /** Globo del rechazo: por qué no se pudo, junto al dedo. */
  private readonly globo: Phaser.GameObjects.Container;
  private globoN = 0;
  /** Pieza puesta seleccionada (menú Girar / Quitar). */
  private sel: string | null = null;
  /** Cable seleccionado (índice en el montaje): resaltado y con el botón «Quitar» del menú. */
  private selCable: number | null = null;
  /** Primer agujero del cable (toque-toque) o arrastre en curso desde la placa. */
  private origen: Hoyo | null = null;
  private arr?: { x0: number; y0: number; id: number; activo: boolean; hoyo?: Hoyo; /** Último punto de la vista previa (alzado sobre el dedo en táctil). */ pv?: P2; toca?: string; pieza?: string; cable?: number; fantasma?: Phaser.GameObjects.Container;
    /** Lo que muestra la vista previa (ranura de la pieza o agujero destino del cable): al soltar se usa eso mismo. */ ranura?: { f: number; c: number } | null; destino?: Hoyo | null };
  /** Multímetro: punta roja puesta y la última medida (para dibujar las puntas). */
  private punta: Hoyo | null = null;
  private medida: [Hoyo, Hoyo] | null = null;
  private readonly fondo: Phaser.GameObjects.Image;
  private readonly marcas: Phaser.GameObjects.Graphics;
  private readonly piezasC: Phaser.GameObjects.Container;
  private readonly cablesG: Phaser.GameObjects.Graphics;
  /** Colores de las tiras unidas (bajo las piezas) y puntos de energía (encima de los cables). */
  private readonly unidasG: Phaser.GameObjects.Graphics;
  private readonly energiaG: Phaser.GameObjects.Graphics;
  /** Lo que señala la PISTA (piezas, cables y tiras), con latido. */
  private readonly pistaG: Phaser.GameObjects.Graphics;
  private senalada: Marca | null = null;
  /** Tramos por los que pasa energía (de dónde a dónde, en el sentido de la corriente). */
  private flujos: P2[][] = [];
  private fase = 0;
  /** Incidente de la nave en curso (lo anima el taller): manda sus corrientes y su estado en vez de los del montaje con la pila. */
  private inc: CuadroNave | null = null;
  /** Corrientes de lo último pintado (la nave de la bahía enciende su cabina con ellas). */
  ultimo: { corto: boolean; piezas: Record<string, number>; e?: CuadroNave["e"] } = { corto: false, piezas: {} };
  private readonly zona: Phaser.GameObjects.Zone;
  /** Nave: zonas abiertas (las demás se ven apagadas) y puente que el paso pide cambiar. Sin nave (otras placas): sin zonas. */
  private zonas: number | undefined = 1;
  /** Placa Técnico: zonas como Novato, pero sin pasos: fichas al tocar, gavetas por páginas y sin rótulos «ON» (no se prueba a ojo). */
  private tecnico = false;
  /** Experto o Técnico: cada pieza enseña su ficha. */
  private get conFichas() { return this.zonas === undefined || this.tecnico; }
  /** Página de la gaveta (Experto y Técnico). */
  private pagina = 0;
  private puente: [Hoyo, Hoyo] | null = null;
  /** Novato nivel 1: pestañas que el paso usa; las demás se apagan (siguen sirviendo). */
  private vivas?: readonly Gaveta[];
  private readonly zonasG: Phaser.GameObjects.Graphics;
  /** Trama de cada zona cerrada y la de la tormenta (toda la placa). */
  private readonly tramas: Phaser.GameObjects.TileSprite[];
  private readonly nubeT: Phaser.GameObjects.TileSprite;
  /** Efectos sobre la placa, repintados con la energía (≈ 9 por segundo, a saltos): destello y viñeta del fallo, chispas de lo que se quema, lluvia y relámpago. */
  private readonly fxG: Phaser.GameObjects.Graphics;
  /** Chispas: x, y, vx, vy, vida; arreglo fijo (sin basura por fotograma). */
  private readonly ch = new Float32Array(N_CHISPAS * 5);
  /** Fotogramas desde el último fallo y desde que empezó la tormenta (−1: no hay). */
  private golpeN = 99;
  private tormentaN = -1;
  private humoX = 0; private humoY = 0; private humoN = 99;
  private readonly zonasT: Phaser.GameObjects.BitmapText[] = [];
  private readonly puenteT: Phaser.GameObjects.BitmapText;
  /** Ranura que muestra la vista previa al arrastrar desde la gaveta: ahí cae la pieza (antes se recalculaba al soltar y a veces caía en otra columna). */
  private vista: { f: number; c: number } | null = null;
  private readonly voltsT: Phaser.GameObjects.BitmapText;
  /** Placa oscura bajo el voltaje: sin ella, un cable que pasa por debajo lo dejaba ilegible. */
  private readonly voltsF: Phaser.GameObjects.Rectangle;
  /** Cartel de ¡CORTO!: encima del sombreado de las zonas, de la tormenta y del voltaje. */
  private readonly cortoC: Phaser.GameObjects.Container;
  private readonly tabs: { g: Gaveta; fondo: Phaser.GameObjects.NineSlice; t: Phaser.GameObjects.BitmapText; zona: Phaser.GameObjects.Zone }[];
  private readonly slots: { fondo: Phaser.GameObjects.NineSlice; zona: Phaser.GameObjects.Zone; dib: Phaser.GameObjects.Container; nombre: Phaser.GameObjects.BitmapText; id: string | null; clave: string }[];
  private readonly ayuda: Phaser.GameObjects.BitmapText;
  /** Acciones de la pieza o el cable elegido (sustituyen a la bandeja): Girar, Quitar y ✕; `rotulo` dice qué se eligió. */
  private readonly menu: Phaser.GameObjects.Container;
  private readonly menuB: { fondo: Phaser.GameObjects.NineSlice; t: Phaser.GameObjects.BitmapText; zona: Phaser.GameObjects.Zone }[];
  private readonly rotulo: { fondo: Phaser.GameObjects.NineSlice; dib: Phaser.GameObjects.Container; nombre: Phaser.GameObjects.BitmapText; clave: string };
  private readonly soltarB: { fondo: Phaser.GameObjects.NineSlice; t: Phaser.GameObjects.BitmapText; zona: Phaser.GameObjects.Zone };
  /** Lupa de pantallas bajas (`ventana`): filas que se ven (y del tablero); fuera no se dibuja (máscara) ni se toca. */
  private ventanaY: [number, number] | null = null;
  private mascara?: { g: Phaser.GameObjects.Graphics; f: Phaser.Filters.Mask; clave: string };

  constructor(private readonly s: Phaser.Scene, x: number, y: number, private readonly ev: Eventos3) {
    this.c = s.add.container(x, y);
    this.g = s.add.container(0, 0); // antes que la lupa: ella va encima de las pestañas
    this.fondo = s.add.image(-MARGEN, -MARGEN, this.dibujarPlaca()).setOrigin(0);
    const signos = ([[RIEL_MAS, "+"], [RIEL_MENOS, "-"]] as const).map(([x, signo]) => letras(s, x, ALTO3 - 2, signo, 2, x < CANAL ? PALETA.coral : PALETA.azul).setOrigin(0.5, 1));
    this.marcas = s.add.graphics();
    this.cablesG = s.add.graphics();
    this.unidasG = s.add.graphics();
    this.energiaG = s.add.graphics();
    this.pistaG = s.add.graphics();
    this.zonasG = s.add.graphics();
    this.tramas = ZONAS.map(() => s.add.tileSprite(0, 0, ANCHO3, 6, texturaTrama(s)).setOrigin(0).setVisible(false));
    this.nubeT = s.add.tileSprite(0, 0, ANCHO3, ALTO3, TRAMA).setOrigin(0).setAlpha(0.6).setVisible(false);
    this.fxG = s.add.graphics();
    s.time.addEvent({ delay: 110, loop: true, callback: () => this.pintarEnergia() }); // se borra solo al apagar la escena
    this.piezasC = s.add.container(0, 0);
    this.voltsT = letras(s, RIEL_MAS + 9, ALTO3 - 6, "", 1.5, PALETA.marfil).setOrigin(0, 1).setDropShadow(1, 1, OSCURO, 1); // abajo, junto al «+» de la barra: arriba pisaba sus agujeros (14-dic)
    this.voltsF = s.add.rectangle(RIEL_MAS + 7, ALTO3 - 4, 1, 1, OSCURO, 0.92).setOrigin(0, 1);
    this.cortoC = s.add.container(0, 0);
    this.zona = s.add.zone(-10, Y0 - 8, ANCHO3 + 20, ALTO_FILAS + 16).setOrigin(0).setInteractive({ useHandCursor: true });
    this.zona.on("pointerdown", (p: Phaser.Input.Pointer) => this.bajar(p));
    s.input.on("pointermove", (p: Phaser.Input.Pointer) => this.mover(p));
    s.input.on("pointerup", (p: Phaser.Input.Pointer) => this.soltar(p));
    s.input.on("pointerupoutside", (p: Phaser.Input.Pointer) => this.soltar(p)); // soltar fuera del lienzo: si no, el fantasma de la pieza se queda pegado
    const tirar = (p: Phaser.Input.Pointer) => { if (this.tirador === null) return; const dy = p.y - this.tirador; this.tirador = null; if (Math.abs(dy) > 20 && this.abierta !== dy < 0) { this.abierta = dy < 0; this.ev.gaveta(this.gavetaActual); this.repintar(); } };
    s.input.on("pointerup", tirar);
    s.input.on("pointerupoutside", tirar);
    // Pestañas de las gavetas: 6 de 54 × 48 con 4 px entre ellas (a 11 px del borde de abajo: antes quedaban 4 px fuera del lienzo).
    this.tabs = GAVETAS.map(({ id, titulo }, i) => {
      const tx = GAV3.tabX + GAV3.tabW / 2 + GAV3.tabPaso * i;
      // la zona baja hasta el borde del lienzo (MARGEN_BAJO más que lo dibujado): a 553 px de alto el lienzo se escala ×0,86 y 48 medían 41,5 px
      // 17-dic: a 375×553 con muesca el lienzo va a ×0,738 y hacen falta 60 px de diseño para 44 reales: las 6 zonas se reparten el ancho entero (60 cada una; el dibujo no cambia) y suben 1 px
      const zona = s.add.zone(TOQUE_BAJO * (i + 0.5), GAV3.tabY + MARGEN_BAJO / 2 - 0.5, TOQUE_BAJO, GAV3.tabH + MARGEN_BAJO + 1).setInteractive({ useHandCursor: true }).on("pointerdown", (p: Phaser.Input.Pointer) => { this.tirador = p.y; this.elegirGaveta(id); });
      const t = letras(s, tx, GAV3.tabY, titulo, 1.5).setOrigin(0.5).setLetterSpacing(0);
      if (t.width > GAV3.tabW - 8) t.setFontSize((t.fontSize * (GAV3.tabW - 8)) / t.width); // «DIODOS» y «CABLES» medían 53 en una pestaña de 52: tocaban el borde (17-dic)
      return { g: id, fondo: marco(s, tx, GAV3.tabY, "boton_secundario", GAV3.tabW - 2, GAV3.tabH - 2), t, zona };
    });
    const yF = GAV3.franjaH / 2;
    this.slots = [0, 1, 2, 3].map((i) => {
      const sx = GAV3.ancho / 2 + (i - 1.5) * 90, zona = s.add.zone(sx, yF - 3, GAV3.slotW, GAV3.slotH).setInteractive({ useHandCursor: true });
      const slot = { fondo: marco(s, sx, yF, "boton_secundario", GAV3.slotW, 46), zona, dib: s.add.container(sx, yF - 7), nombre: letras(s, sx, yF + 12, "", 1.5).setOrigin(0.5), id: null as string | null, clave: "" };
      arrastrable(s, zona, {
        alza: ALZA,
        puede: () => this.c.visible && !this.ev.bloqueado() && !!slot.id && slot.id !== MAS,
        fantasma: () => dibujoPieza(s, slot.id!).setScale(1.2),
        sobre: (p) => { this.lleva = p ? slot.id : null; if (p) this.vista = slot.id ? this.ranuraBajo(slot.id, p) : null; this.marcar(p ? this.vista : null); },
        soltar: (p) => { const r = this.vista; this.vista = null; return this.colocar(slot.id!, p, r); },
        tocar: () => { this.elegida = this.elegida === slot.id ? null : slot.id; this.sel = null; if (this.elegida) this.ev.aviso(this.conFichas ? `${fichaDe(this.elegida)}. Toca la placa para ponerla.` : this.zonas !== undefined ? `${EL_NOMBRE[tipoDe(this.elegida)]} va en la zona ${ZONAS[zonaTipo(this.elegida)]!.nombre}: toca un agujero con anillo verde.` : "Toca un agujero con anillo verde: ahí cabe."); this.repintar(); },
      });
      zona.on("pointerdown", () => { if (slot.id === MAS && this.c.visible) { this.pagina++; this.elegida = null; this.repintar(); } });
      return slot;
    });
    this.ayuda = letras(s, GAV3.ancho / 2, yF, AYUDA_CABLES, 1.5, GRIS).setOrigin(0.5).setCenterAlign().setMaxWidth(340).setVisible(false);
    // Acciones de lo elegido (pieza puesta o cable), en la franja y en el mismo sitio siempre (sustituyen a la bandeja): Girar y Quitar de 100 × 44 y ✕ de 44 × 44 para soltar
    // la elección; ya no tapan agujeros. Actúan al SOLTAR el dedo sobre el mismo botón en que se apoyó (15-dic: actuaban al apoyarlo, y empezar un arrastre sobre
    // «Quitar» borraba el diodo o el cable); deslizar fuera lo cancela.
    const boton = (x: number, w: number, texto: string, accion: () => void, tecla = "boton_primario", color: number = OSCURO) => {
      let abajo = -1;
      const zona = s.add.zone(x, yF - 3, Math.max(w, TOQUE_BAJO), TOQUE_BAJO).setInteractive({ useHandCursor: true })
        .on("pointerdown", (p: Phaser.Input.Pointer) => { abajo = p.downTime; })
        .on("pointerup", (p: Phaser.Input.Pointer) => { if (abajo === p.downTime) accion(); abajo = -1; });
      return { fondo: marco(s, x, yF, tecla, w, 44), t: letras(s, x, yF, texto, 2, color).setOrigin(0.5), zona };
    };
    this.menuB = [boton(124, 100, "GIRAR", () => this.accionMenu("girar")), boton(230, 100, "QUITAR", () => this.accionMenu("quitar"))];
    this.soltarB = boton(328, 44, "X", () => { this.sel = null; this.selCable = null; this.repintar(); }, "boton_secundario", PALETA.marfil);
    this.rotulo = { fondo: marco(s, 38, yF, "boton_secundario", 60, 44), dib: s.add.container(38, yF - 7), nombre: letras(s, 38, yF + 12, "", 1.5).setOrigin(0.5), clave: "" };
    this.menu = s.add.container(0, 0, [this.rotulo.fondo, this.rotulo.dib, this.rotulo.nombre, ...[...this.menuB, this.soltarB].flatMap((b) => [b.fondo, b.t, b.zona])]).setVisible(false);
    this.globo = s.add.container(0, 0).setVisible(false);
    this.lupa = s.add.container(0, 0).setVisible(false); // fuera del tablero (depth 0, como el panel) para poder subirla sobre el velo de la guía
    this.puenteT = letras(s, 0, 0, "< PUENTE", 1.5, PALETA.ambar).setOrigin(0, 0.5).setDropShadow(1, 1, OSCURO, 1).setVisible(false);
    this.zonasT = ZONAS.map((z) => letras(s, 0, 0, z.nombre, 1.5, PALETA.marfil).setOrigin(0.5).setDropShadow(1, 1, OSCURO, 1).setVisible(false));
    this.c.add([this.fondo, ...signos, this.unidasG, this.marcas, this.cablesG, this.piezasC, this.energiaG, this.pistaG, ...this.tramas, this.zonasG, ...this.zonasT, this.puenteT, this.voltsF, this.voltsT, this.nubeT, this.fxG, this.cortoC, this.zona, this.globo]);
    this.g.add([...this.tabs.flatMap((t) => [t.fondo, t.t, t.zona]), ...this.slots.flatMap((sl) => [sl.fondo, sl.dib, sl.nombre, sl.zona]), this.ayuda, this.menu]);
  }

  /** Franja y pestañas: `gx`/`gy` = esquina de la franja en el lienzo; `k` < 1 solo si el lienzo es más estrecho que 360. */
  ubicarGaveta(gx: number, gy: number, k: number) { this.g.setPosition(gx, gy).setScale(k); }

  /** Protoboard en pixel-art (placaPx.ts): una textura por tipo de placa (con zonas o libre), creada una vez. */
  private dibujarPlaca() {
    const clave = `placaNave_${GEO.libre ? 1 : 0}`;
    if (!this.s.textures.exists(clave)) {
      const tx = this.s.textures.createCanvas(clave, ANCHO3 + 2 * MARGEN, ALTO3 + 2 * MARGEN)!;
      protoboardPx(tx.getContext(), COLOR_ZONA);
      tx.refresh();
      tx.setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    return clave;
  }

  /** Toque en coordenadas del tablero; con la lupa, fuera de la ventana cuenta como fuera de la placa (ahí no se ve nada). */
  private local(p: Toque) { const v = this.c.getWorldTransformMatrix().applyInverse(p.worldX, p.worldY); return this.vis({ x: v.x, y: v.y }); }
  /** Con la lupa, un punto fuera de la ventana cuenta como fuera de la placa. */
  private vis(q: P2): P2 { const w = this.ventanaY; return w && (q.y < w[0] || q.y > w[1]) ? { x: q.x, y: -999 } : q; }
  /** El dedo sin la lupa: al arrastrar sobre la placa cuenta el punto alzado (con la lupa, el dedo bajo la última fila de la zona queda fuera de la ventana). */
  private dedoDe(p: Toque): P2 { const v = this.c.getWorldTransformMatrix().applyInverse(p.worldX, p.worldY); return { x: v.x, y: v.y }; }
  /** La lupa necesita máscaras (WebGL); con el renderizador de Canvas la placa se ve entera. */
  get conLupa() { return this.s.game.renderer.type === Phaser.WEBGL; }
  /** Lupa: solo se ven (y se tocan) las filas del tablero entre `v[0]` y `v[1]`; null = la placa entera. Llamar tras ubicar `c`. */
  ventana(v: [number, number] | null) {
    const clave = v ? `${v}|${this.c.x}|${this.c.y}|${this.c.scaleY}` : "";
    if ((this.mascara?.clave ?? "") === clave && !!this.ventanaY === !!v) return;
    this.ventanaY = v;
    this.zona.setPosition(-10, v ? v[0] : Y0 - 8).setSize(ANCHO3 + 20, v ? v[1] - v[0] : ALTO_FILAS + 16);
    this.voltsF.setVisible(!v);
    this.voltsT.setVisible(!v); // con la lupa, al pie de la zona pisaba los agujeros de la barra (Técnico lo dice en la tira)
    if (v) {
      this.mascara ??= (() => { const g = this.s.make.graphics({}, false); return { g, f: this.c.enableFilters().filters!.external.addMask(g, false, this.s.cameras.main, "world"), clave: "" }; })();
      const w = this.c.getWorldTransformMatrix(), a = w.transformPoint(0, v[0]).y, b = w.transformPoint(0, v[1]).y;
      this.mascara.g.clear().fillStyle(0xffffff).fillRect(0, a, this.s.scale.gameSize.width, b - a);
    }
    if (this.mascara) { this.mascara.f.active = !!v; this.mascara.clave = clave; }
    this.pintarLupa();
  }
  /** Zonas de lo que hay que ver ahora: la de la pieza elegida o en el aire (solo cabe en su zona); si no, lo que señala la PISTA y las piezas quemadas. */
  zonasAVer() {
    const id = this.lleva ?? this.elegida, mk = this.senalada;
    if (id && this.zonas !== undefined) return [zonaTipo(id)];
    return zonasDe(this.m, { piezas: [...(mk?.piezas ?? []), ...this.quemadas], cables: mk?.cables ?? [], tiras: mk?.tiras ?? [] });
  }
  /** Algo se ve en toda la placa: un incidente (o lo que dejó), la tormenta o el cartel de ¡CORTO! (abajo). */
  enAlerta() { return !!this.inc || this.tormentaN >= 0 || this.ultimo.corto; }
  /** Centro (coordenadas del lienzo) de la ranura de la gaveta con una pieza de tipo `t`; null si no está a la vista. */
  ranuraDe(t: string) { const sl = this.slots.find((x) => x.id && tipoDe(x.id) === t && x.dib.visible); return sl ? this.g.getWorldTransformMatrix().transformPoint(sl.zona.x, sl.zona.y) : null; }
  private ranuraBajo(id: string, p: Toque) { const { x, y } = this.local(p); return ranuraPieza(this.m, id, x, y, this.zonas); }
  /** Rechazo dicho ahí mismo: solo un globo junto al dedo (la tira de arriba sigue con el paso; el aviso vacío solo suena). Se va solo o al próximo toque en la placa. */
  private rechazo(texto: string, x: number, y: number) {
    this.ev.aviso("", true);
    const t = letras(this.s, 0, 0, texto, 1.5, PALETA.marfil).setOrigin(0.5).setCenterAlign().setMaxWidth(190), w = t.width + 16, h = t.height + 12;
    this.globo.removeAll(true).add([this.s.add.rectangle(0, 0, w, h, OSCURO, 0.97).setStrokeStyle(2, PALETA.coral), t]);
    const [w0, w1] = this.ventanaY ?? [60, ALTO3], gy = y - 22 - h < w0 ? y + 22 + h / 2 : y - 22 - h / 2; // encima del dedo; arriba (bajo la tira del paso, que tapa ~60 px; con lupa, fuera de la ventana), debajo
    this.globo.setPosition(Math.min(ANCHO3 - w / 2 - 2, Math.max(w / 2 + 2, x)), Math.max(this.ventanaY ? w0 + h / 2 : -Infinity, Math.min(w1 - h / 2, gy))).setVisible(true);
    const n = ++this.globoN;
    this.s.time.delayedCall(4000, () => { if (n === this.globoN) this.globo.setVisible(false); });
  }
  /** ¿(x, y) cae sobre la placa (agujeros, barras o canal)? */
  private enPlaca(x: number, y: number) { return x >= -8 && x <= ANCHO3 + 8 && y >= Y0 - 10 && y <= Y0 + ALTO_FILAS + 10; }
  /** Coloca la pieza: en `r` (la ranura de la vista previa) o, en un toque, en la ranura bajo el dedo. */
  private colocar(id: string, p: Toque, r0?: { f: number; c: number } | null) {
    const r = r0 === undefined ? this.ranuraBajo(id, p) : r0;
    if (!r) { const { x, y } = this.local(p); if (this.enPlaca(x, y)) this.rechazo(porQueNoCabe(this.m, id, x, y, this.zonas), x, y); return false; }
    this.elegida = null; this.sel = null;
    this.ev.cambio(poner3(this.m, id, r));
    this.avisoSerie(id);
    return true;
  }
  /** Novato: el foco recién puesto comparte una sola fila con el otro (15-dic: quedaban en serie sin avisar). */
  private avisoSerie(id: string) {
    if (this.zonas === undefined || this.tecnico || !focoEnSerie(this.m, id)) return;
    this.ev.aviso("Estos focos comparten una fila. Si uno se funde, ¿por dónde pasa la corriente del otro?", true);
  }

  private elegirGaveta(g: Gaveta) {
    if (!this.c.visible) return;
    this.gavetaActual = g; this.abierta = true; this.pagina = 0; this.elegida = null; this.sel = null; this.punta = null;
    this.ev.gaveta(g);
    this.repintar();
  }

  /** Pinta la placa de la zona: montaje, piezas de la gaveta y si los LED lucen (zona reparada) o se quemaron. */
  pintar(opciones: string[], volts: number, m: Montaje3, estado: Estado3, nave: { /** Sin zonas: placa Experto (entera libre, sin ayudas). */ zonas?: number; puente: [Hoyo, Hoyo] | null; tecnico?: boolean; vivas?: readonly Gaveta[] }) {
    this.zonas = nave.zonas; this.puente = nave.puente; this.tecnico = !!nave.tecnico; this.vivas = nave.vivas;
    if (GEO.libre !== (nave.zonas === undefined)) { GEO.libre = nave.zonas === undefined; this.fondo.setTexture(this.dibujarPlaca()); }
    if (m !== this.m) { this.inc = null; this.origen = null; this.senalada = null; this.punta = null; this.medida = null; this.selCable = null; if (this.sel && !m.piezas.some((p) => p.id === this.sel)) this.sel = null; }
    if (opciones.join() !== this.opciones.join()) { this.elegida = null; this.sel = null; this.punta = null; this.medida = null; this.gavetaActual = GAVETAS.find((g) => enGaveta(opciones, m, g.id).length)?.id ?? "R"; this.pagina = 0; } // abre la primera gaveta con piezas. Los interruptores siguen como estaban: la placa de la nave pasa de un nivel al siguiente
    for (const id of this.cerrados) if (!m.piezas.some((p) => p.id === id)) this.cerrados.delete(id); // quitado de la placa: vuelve a entrar abierto
    this.opciones = opciones; this.volts = volts; this.m = m; this.estado = estado;
    this.revisarQuemadas();
    this.repintar();
  }
  /** Con la pila y los interruptores como se ven, ¿se quema algo? (como en el laboratorio, en el momento; no durante un incidente ni con la nave aprobada). */
  private revisarQuemadas() {
    for (const id of this.quemadas) if (!this.m.piezas.some((p) => p.id === id)) this.quemadas.delete(id); // quitada: la que vuelva de la gaveta es nueva
    if (this.inc || this.estado !== "normal") return;
    const nuevas = quemanNave(this.m, this.volts, this.abiertos(), this.quemadas);
    for (const q of nuevas) this.quemadas.add(q.id);
    if (nuevas.length) this.ev.quema?.(nuevas);
  }
  /** Pestaña de la gaveta por su título («CABLES», «OTROS»…), en coordenadas del panel: ahí apunta la flecha de la pista. */
  rectaPestana(titulo: string): [number, number, number, number] | null {
    const i = GAVETAS.findIndex((g) => g.titulo.toUpperCase() === titulo);
    const k = this.g.scaleX;
    return i < 0 ? null : [this.g.x + (GAV3.tabX + GAV3.tabW / 2 + GAV3.tabPaso * i) * k, this.g.y + GAV3.tabY * k, GAV3.tabW * k, GAV3.tabH * k];
  }
  /** Tras medir o cambiar de modo: borra la punta roja pendiente. */
  limpiarPuntas() { this.punta = null; this.medida = null; this.marcar(null); }
  /** Agujeros de la última medida en coordenadas del panel (para las puntas animadas). */
  puntasPanel(): { a: P2; b: P2 } | null {
    if (!this.medida) return null;
    const [a, b] = this.medida.map(coordHoyo) as [P2, P2];
    return { a: { x: this.c.x + a.x, y: this.c.y + a.y }, b: { x: this.c.x + b.x, y: this.c.y + b.y } };
  }

  private repintar() {
    const s = this.s, m = this.m;
    const inc = this.inc, sinPila = !!inc?.e.sinPila;
    this.voltsT.setText(sinPila ? "0 V" : textoVolts(this.volts));
    this.voltsF.setSize(this.voltsT.width + 4, this.voltsT.height + 2).setOrigin(0, 1);
    this.cortoC.removeAll(true);
    this.piezasC.removeAll(true);
    const flujo = this.ultimo = inc ?? corrientes3({ ...m, piezas: m.piezas.filter((p) => !this.abierto(p.id) && !this.quemadas.has(p.id)) }, this.volts), quemado = this.estado === "quemado", pasa = (id: string) => !quemado && Math.abs(flujo.piezas[id] ?? 0) > 1e-3; // quemado: se corta, sin «ON»
    // Tiras unidas: rojo = al +, azul = al −, verde = unidas entre sí (así se ve la conexión aunque no haya energía todavía)
    const u = this.unidasG.clear();
    for (const [nodo, a] of this.zonas === undefined ? [] : tirasUnidas(m)) { // Experto: no se ilumina qué está unido
      const color = a === "mas" ? PALETA.coral : a === "menos" ? PALETA.azul : 0x4cc764;
      if (nodo === "+" || nodo === "-") continue;
      const f = Number(nodo.slice(0, -1)), c0 = nodo.endsWith("I") ? 0 : 5;
      u.fillStyle(color, 0.3).fillRoundedRect(colX(c0) - 13, filaY(f) - 12, colX(c0 + 4) - colX(c0) + 26, 24, 5);
    }
    if (sinPila) for (const x of [RIEL_MAS, RIEL_MENOS]) u.fillStyle(OSCURO, 0.5).fillRoundedRect(x - 11, Y0, 22, ALTO_FILAS, 4); // sin pila: las barras se apagan
    this.pintarZonas();
    this.flujos = [];
    const calor = m.piezas.some((p) => tipoDe(p.id) === "C") && !inc && fotoNave(m, this.volts).vcap < -1; // capacitor al revés con tensión: se calienta (se ve antes de CHECK, como en el laboratorio)
    // Rótulos sin encimarse: cada uno busca un lado de su pieza que no pise otra pieza, otro rótulo, el riel ni el canal.
    const medio = (id: string) => (tipoDe(id) === "F" ? 15 : 12); // el foco (28 px) es más ancho que las demás: su rótulo se montaba 2 px sobre él
    const tomados = m.piezas.map((q) => ({ x: colX(q.c) - medio(q.id), y: filaY(q.f) - 4, w: 2 * medio(q.id), h: PASO + 8 }));
    const choca = (a: { x: number; y: number; w: number; h: number }) => a.x < 26 || a.x + a.w > ANCHO3 - 26 || (a.x < CANAL + 3 && a.x + a.w > CANAL - 3) || tomados.some((b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h);
    const libre = (x: number, y: number, w: number, h: number, arriba = false, sep = 12) => {
      for (const x0 of [x + sep, x - sep - w]) { const r = { x: x0, y: y - h / 2, w, h }; if (!choca(r)) { tomados.push(r); return { x: x0, y, w, h }; } }
      if (arriba) for (const ya of [y - PASO * 0.75, y + PASO * 1.15]) { // sin sitio a los lados: encima o debajo de la pieza
        const r = { x: Math.min(ANCHO3 - 26 - w, Math.max(26, x - w / 2)), y: ya - h / 2, w, h };
        if (!choca(r)) { tomados.push(r); return { ...r, y: ya }; }
      }
      return null;
    };
    for (const p of m.piezas) {
      const i = flujo.piezas[p.id] ?? 0, vivo = pasa(p.id), x = colX(p.c), arriba = { x, y: filaY(p.f) }, abajo = { x, y: filaY(p.f + 1) };
      const luz = inc && tipoDe(p.id) === "L" ? Math.abs(i) >= LED_VISIBLE_A : vivo; // en el incidente el LED se ve hasta 2 mA
      const q = !inc && this.quemadas.has(p.id), estado: Estado3 = q ? "quemado" : this.estado !== "normal" && !inc ? this.estado : luz ? "encendido" : "normal"; // con energía, la carga se enciende ya; en el incidente (la tormenta tras aprobar), lo que de verdad pasa
      const d = dibujoPieza(s, p.id, p.g, "LFMR".includes(tipoDe(p.id)) ? estado : "normal", this.cerrados.has(p.id), tipoDe(p.id) === "F" && !!inc && p.id === inc.e.fundido).setPosition(x, (filaY(p.f) + filaY(p.f + 1)) / 2);
      if (vivo) this.flujos.push(i > 0 !== p.g ? [arriba, abajo] : [abajo, arriba]);
      if (p.id === this.sel) this.piezasC.add(s.add.rectangle(d.x, d.y, 30, PASO + 10).setStrokeStyle(2, CIAN));
      if (calor && tipoDe(p.id) === "C") this.piezasC.add(s.add.circle(d.x, d.y, 22, PALETA.coral, 0.35 + 0.25 * Math.sin(Date.now() / 120)));
      this.piezasC.add(d);
      if (tipoDe(p.id) !== "R" && !q) { // nombre al lado libre: sin él un foco pasaba por motor; si no cabe sin pisar otra pieza o rótulo, no va (quemada: ese lado es para «QUEMADO»)
        const n = letras(s, 0, 0, NOMBRE_CORTO[tipoDe(p.id)] ?? "", 1, OSCURO).setOrigin(0, 0.5), r = libre(x, d.y + 7, n.width + 4, n.height + 2, false, medio(p.id) === 15 ? 16 : 12);
        if (r) this.piezasC.add([s.add.rectangle(r.x, r.y, r.w, r.h, 0xf1e8cf, 0.92).setOrigin(0, 0.5), n.setPosition(r.x + 2, r.y)]); else n.destroy();
      }
      const mucha = tipoDe(p.id) === "L" && Math.abs(i) > MUCHA_A; // se quemaría al validar: «ON» daba a entender que estaba bien
      const roto = (q && tipoDe(p.id) === "U") || (!!inc && (p.id === inc.e.fundido || !!inc.e.fusibles?.includes(p.id) || inc.quemados.includes(p.id))), corto = !!inc?.e.motorCorto && tipoDe(p.id) === "M";
      const fuga = sinPila && vivo && "FM".includes(tipoDe(p.id)); // sin pila, la carga del capacitor se va por aquí
      if (roto && tipoDe(p.id) !== "F") this.piezasC.add(s.add.graphics().lineStyle(4, PALETA.coral).lineBetween(x - 11, d.y - 11, x + 11, d.y + 11).lineBetween(x - 11, d.y + 11, x + 11, d.y - 11));
      if (corto) this.piezasC.add(anim(s, x, d.y - 14, "humo", 2));
      const marca = roto ? "FUNDIDO" : q ? "QUEMADO" : corto ? "CORTO" : fuga ? "¡FUGA!" : vivo && luz && this.zonas !== undefined && !this.tecnico && "LFM".includes(tipoDe(p.id)) ? (mucha ? "¡MUCHA\nCORRIENTE!" : "ON") : "";
      if (marca) {
        const t = letras(s, 0, 0, marca, 1.5, marca === "ON" ? PALETA.salvia : PALETA.coral).setOrigin(0, 0.5).setDropShadow(2, 2, OSCURO, 1), r = libre(x, d.y - 6, t.width, t.height, q, medio(p.id) === 15 ? 16 : 12);
        if (r) this.piezasC.add(t.setPosition(r.x, r.y)); else t.destroy();
      }
    }
    if (flujo.corto) this.cortoC.add([s.add.rectangle(CANAL, ALTO3 - 40, 316, 36, PALETA.coral).setStrokeStyle(2, OSCURO), letras(s, CANAL, ALTO3 - 40, inc || this.zonas === undefined ? "¡CORTO!" : "¡CORTO! Pide PISTA", 2, OSCURO).setOrigin(0.5)]);
    this.cablesG.clear();
    for (const [i, k] of m.cables.entries()) {
      const r = ruta(k[0], k[1], m, i).map(({ x, y }) => new Phaser.Math.Vector2(x, y)), A = r[0]!, B = r.at(-1)!;
      if (i === this.selCable) this.cablesG.lineStyle(11, CIAN).strokePoints(r); // seleccionado: borde cian
      const col = colorCable3(k), luz = mezcla(col, 0xffffff, 0.5), g = this.cablesG;
      g.lineStyle(8, 0x0b0d16).strokePoints(r).lineStyle(4, this.estado === "encendido" && !inc ? PALETA.ambarClaro : col).strokePoints(r)
        .lineStyle(2, luz, 0.9).strokePoints(r.map((q) => new Phaser.Math.Vector2(q.x - 1, q.y - 1))); // volumen: borde oscuro, alma y brillo
      for (const q of [A, B]) g.fillStyle(0x0b0d16).fillRect(q.x - 6, q.y - 6, 12, 12).fillStyle(col).fillRect(q.x - 4, q.y - 4, 8, 8).fillStyle(luz).fillRect(q.x - 4, q.y - 4, 3, 3).fillStyle(0xc0c7d1).fillRect(q.x - 1, q.y - 1, 3, 3); // clavija: se ve enganchado
      const amps = flujo.cables[i] ?? 0;
      if (!quemado && Math.abs(amps) > 1e-3) this.flujos.push(amps > 0 ? r : [...r].reverse());
    }
    this.pintarEnergia();
    // Gaveta: pestaña activa y sus piezas (las ya puestas no salen).
    const ver = this.c.visible;
    for (const t of this.tabs) { t.fondo.setTexture(t.g === this.gavetaActual ? "boton_primario" : "boton_secundario"); t.t.setTint(t.g === this.gavetaActual ? OSCURO : PALETA.marfil); t.zona.input!.enabled = ver; const a = this.vivas && !this.vivas.includes(t.g) ? 0.4 : 1; t.fondo.setAlpha(a); t.t.setAlpha(a); }
    const todas = this.gavetaActual === "medir" || this.gavetaActual === "cable" ? [] : enGaveta(this.opciones, m, this.gavetaActual), paginas = this.conFichas && todas.length > 4 ? Math.ceil(todas.length / 3) : 1;
    const piezas = paginas > 1 ? [...todas.slice((this.pagina % paginas) * 3, (this.pagina % paginas) * 3 + 3), MAS] : todas;
    const p = this.sel ? m.piezas.find((q) => q.id === this.sel) : undefined, k = this.selCable !== null ? m.cables[this.selCable] : undefined, acciones = !!p || !!k; // algo elegido: sus acciones sustituyen a la bandeja
    this.slots.forEach((sl, i) => {
      const id = piezas[i] ?? null, vis = !!id && this.gavetaActual !== "medir" && this.abierta && !acciones;
      sl.id = id;
      sl.fondo.setVisible(vis).setTexture(id && id === this.elegida ? "boton_primario" : "boton_secundario");
      sl.zona.input!.enabled = ver && vis;
      if (sl.clave !== `${id ?? ""}|${this.tecnico}`) { sl.clave = `${id ?? ""}|${this.tecnico}`; sl.dib.removeAll(true); if (id && id !== MAS) sl.dib.add(this.tecnico && tipoDe(id) === "R" ? resistenciaBandas(s, 0, 7, 4, bandas(Number(valorDe(id)))) : dibujoPieza(s, id).setAngle(-90)); } // Técnico: las franjas se leen en la gaveta (a ×2 medían ~3 px)
      sl.dib.setVisible(vis);
      const nom = id === MAS ? `MÁS ${(this.pagina % paginas) + 1}/${paginas}` : id && tipoDe(id) !== "R" ? nombrePieza(id) : "";
      sl.nombre.setVisible(vis).setText(nom).setFontSize(nom.length > 8 ? 10 : 12).setTint(id === this.elegida ? OSCURO : PALETA.marfil); // «Interruptor», «Fusible 0,5 A»: no caben a 12 px
    });
    const vacia = this.gavetaActual !== "medir" && this.gavetaActual !== "cable" && !piezas.length, ninguna = vacia && !enGaveta(this.opciones, VACIO, this.gavetaActual).length;
    this.ayuda.setVisible(this.abierta && !acciones && (this.gavetaActual === "cable" || this.gavetaActual === "medir" || vacia)).setText(this.gavetaActual === "medir" ? "Toca dos puntos: el multímetro marca el voltaje entre ellos." : ninguna ? "En este nivel no hay piezas aquí." : vacia ? (this.gavetaActual === "S" ? "Tocar el interruptor lo enciende o lo apaga. Para quitarlo, arrástralo fuera de la placa." : "Ya están todas en la placa. Para quitar una, tócala y pulsa Quitar.") : `${AYUDA_CABLES} Para quitar un cable, tócalo.`);
    // Acciones de lo elegido, en la franja: Girar solo si la pieza tiene sentido (si no, apagado, para que Quitar no cambie de sitio).
    this.menu.setVisible(acciones);
    this.menuB.forEach((b, i) => { const on = i === 1 || (!!p && polar(p.id)); b.fondo.setAlpha(on ? 1 : 0.4); b.t.setAlpha(on ? 1 : 0.4); b.zona.input!.enabled = acciones && on && ver; });
    this.soltarB.zona.input!.enabled = acciones && ver;
    const quien = p ? p.id : k ? "cable" : "";
    if (quien !== this.rotulo.clave) {
      this.rotulo.clave = quien; this.rotulo.dib.removeAll(true);
      if (p) this.rotulo.dib.add(dibujoPieza(s, p.id).setAngle(-90).setScale(0.8));
      this.rotulo.nombre.setText(p ? NOMBRE_CORTO[tipoDe(p.id)] ?? "" : k ? "Cable" : "").setFontSize(p && (NOMBRE_CORTO[tipoDe(p.id)] ?? "").length > 6 ? 10 : 12);
    }
    this.pintarLupa();
    this.marcar(null);
  }
  private abierto(id: string) { return id.startsWith("S:int") && !this.cerrados.has(id); }
  /** Cuadro del incidente que se ve (null: la placa normal). */
  incidente(c: CuadroNave | null) { if (c?.e.fundido && c.e.fundido !== this.inc?.e.fundido) this.chispazo(c.e.fundido); this.inc = c; if (c) { this.sel = null; this.selCable = null; this.elegida = null; } this.repintar(); }
  /** Centro del cable `i` (donde sale su «Quitar»), en coordenadas del tablero: para las pruebas que lo tocan como un jugador. */
  centroCable(i: number): P2 | null { const k = this.m.cables[i]; if (!k) return null; const r = ruta(k[0], k[1], this.m, i); return r[Math.floor(r.length / 2)]!; }
  /** Cierra los interruptores puestos (la nave arranca con la cabina encendida). */
  /** Nivel nuevo sobre el mismo tablero: lo quemado no pasa al siguiente (las ids se repiten en la base) ni lo elegido; sin la placa aprobada (`sigue`), los interruptores tampoco. */
  nuevoNivel(sigue: boolean) { this.quemadas.clear(); this.elegida = null; this.sel = null; if (!sigue) this.cerrados.clear(); }
  cerrarTodos() { for (const p of this.m.piezas) if (p.id.startsWith("S:int")) this.cerrados.add(p.id); this.repintar(); }
  /** Interruptores puestos que se ven abiertos (multímetro y pista usan lo que se ve). */
  abiertos() { return this.m.piezas.filter((p) => this.abierto(p.id)).map((p) => p.id); }
  /** Con el velo de la guía puesto, la lupa va sobre él (880) y bajo Chispa (892) y los botones de la guía (960). */
  lupaSobreVelo(si: boolean) { this.lupa.setDepth(si ? 891 : 0); }
  private pintarLupa() {
    const id = this.elegida && tipoDe(this.elegida) === "R" && this.c.visible ? this.elegida : null;
    this.lupa.setVisible(!!id).removeAll(true);
    if (!id) return;
    // Con zonas, sobre la zona MOTOR (las resistencias van en EMERGENCIA): arriba la taparía el marco. Sin zonas (Experto, Maestro) cualquier fila sirve
    // para la resistencia: va sobre las pestañas (15-dic: tapaba las filas 8-10 mientras se elegía dónde ponerla).
    // Con la lupa, la zona MOTOR no se ve: también sobre las pestañas.
    const abajo = this.zonas === undefined || !!this.ventanaY, w = (abajo ? this.g : this.c).getWorldTransformMatrix(), p = abajo ? w.transformPoint(GAV3.ancho / 2, GAV3.tabY - 9) : w.transformPoint(ANCHO3 / 2, ALTO3 - 56);
    this.lupa.setPosition(p.x, p.y).setScale(w.scaleX, w.scaleY);
    const ohm = Number(valorDe(id)), nombres = letras(this.s, 0, 26, leerColores(ohm).replace(/-/g, " - "), 1.5, PALETA.marfil).setOrigin(0.5);
    if (abajo) nombres.setY(21); // más baja (54 px): cabe en la franja de pestañas
    this.lupa.add([this.s.add.rectangle(0, 6, 250, abajo ? 54 : 76, OSCURO, 0.94).setStrokeStyle(2, PALETA.ambar), resistenciaBandas(this.s, 0, abajo ? -5 : -8, abajo ? 4 : 8, bandas(ohm)), nombres]);
  }

  /** Rectángulo de una tira («2I», «4D») o de una barra («+», «-»). */
  private rectTira(n: string): [number, number, number, number] {
    if (n === "+" || n === "-") return [(n === "+" ? RIEL_MAS : RIEL_MENOS) - 11, Y0, 22, ALTO_FILAS];
    const f = Number(n.slice(0, -1)), c0 = n.endsWith("I") ? 0 : 5;
    return [colX(c0) - 13, filaY(f) - 12, colX(c0 + 4) - colX(c0) + 26, 24];
  }
  /** Las tiras dadas y las que los cables unen a ellas. */
  private unidasA(tiras: string[], m: Montaje3 = this.m): string[] {
    const out = new Set(tiras), cola = [...tiras];
    while (cola.length) { const n = cola.pop()!; for (const [a, b] of m.cables) for (const [x, y] of [[a, b], [b, a]]) if (nodoDe(x!) === n && !out.has(nodoDe(y!))) { out.add(nodoDe(y!)); cola.push(nodoDe(y!)); } }
    return [...out];
  }
  /** Lo que señala la PISTA (null: nada). */
  resaltar(mk: Marca | null) { this.senalada = mk; this.pintarEnergia(); }
  private pintarSenalada() {
    const g = this.pistaG.clear(), mk = this.senalada;
    if (!mk || !this.c.visible) return;
    const a = 0.5 + 0.5 * Math.abs(Math.sin(Date.now() / 260));
    for (const i of mk.cables) { const k = this.m.cables[i]; if (k) g.lineStyle(9, PALETA.ambar, 0.55 * a).strokePoints(ruta(k[0], k[1], this.m, i).map(({ x, y }) => new Phaser.Math.Vector2(x, y))); }
    g.lineStyle(4, PALETA.ambar, a);
    for (const t of mk.tiras) { const [x, y, w, h] = this.rectTira(t); g.strokeRoundedRect(x - 3, y - 3, w + 6, h + 6, 8); }
    for (const id of mk.piezas) { const p = this.m.piezas.find((q) => q.id === id); if (p) g.strokeRoundedRect(colX(p.c) - 17, filaY(p.f) - 10, 34, PASO + 20, 8); }
  }
  /** Zonas de la nave: nombre en el canal; las de niveles futuros, apagadas; los agujeros reservados (entrada), grises; y el puente que hay que cambiar, con latido. */
  private pintarZonas() {
    const g = this.zonasG.clear(), z0 = this.zonas;
    ZONAS.forEach((z, i) => {
      const [y0, y1] = bordesZona(i), t = this.zonasT[i]!, on = z0 === undefined || i < z0;
      t.setVisible(z0 !== undefined).setAngle(-90).setPosition(CANAL, (y0 + y1) / 2).setTint(on ? OSCURO : GRIS).setDropShadow(on ? 0 : 1, 1, OSCURO, on ? 0 : 1);
      this.tramas[i]!.setPosition(0, y0 - 2).setSize(ANCHO3, y1 - y0 + 4).setVisible(z0 !== undefined && !on); // trama azul noche, no gris liso
    });
    if (z0 === undefined) return;
    const us = ocupados(this.m);
    for (const h of TODOS) if (reservado(h) && zonaHoyo(h) < z0 && !us.has(h)) { const { x, y } = coordHoyo(h); g.fillStyle(0x9a927c).fillRect(x - LADO / 2, y - LADO / 2, LADO, LADO).lineStyle(2, 0x6d6652).lineBetween(x - 4, y - 4, x + 4, y + 4); }
    if (this.puente) {
      const a = 0.5 + 0.5 * Math.abs(Math.sin(Date.now() / 260)), [p, q] = this.puente.map(coordHoyo) as [P2, P2];
      g.lineStyle(4, PALETA.ambar, a).strokeRoundedRect(p.x - 14, p.y - 12, 28, q.y - p.y + 24, 8);
    }
    // el rótulo va en la tira de entrada (reservada: nunca tiene piezas)
    this.puenteT.setVisible(!!this.puente && this.c.visible);
    if (this.puente) this.puenteT.setPosition(colX(2) - 6, filaY(Number(this.puente[0].split(",")[0])));
  }

  /** El fallo se siente (M5): un destello, viñeta coral ~1 s y una sacudida de 2 px de la cámara. Solo pintura. */
  golpe() { this.golpeN = 0; if (!REDUCIDO) this.s.cameras.main.shake(200, 0.005); }
  /** Chispas en la pieza `id` (se quemó o se fundió). */
  chispazo(id: string) {
    const p = this.m.piezas.find((q) => q.id === id), a = this.ch;
    if (!p || REDUCIDO) return;
    const x = colX(p.c), y = (filaY(p.f) + filaY(p.f + 1)) / 2 - 6;
    for (let i = 0, o = 0; i < N_CHISPAS; i++, o += 5) { a[o] = x; a[o + 1] = y; a[o + 2] = Math.cos(i * 0.6) * (3 + (i % 3) * 2.5); a[o + 3] = -6 - (i % 3) * 3; a[o + 4] = 5 + (i % 5); }
    this.humoX = x; this.humoY = y; this.humoN = 0;
  }
  /** Tormenta sobre la placa (M9): la oscurece con trama y trae nubes, lluvia y relámpago mientras se anima el incidente. Solo pintura: no cambia tiempos ni lógica. */
  tormenta(si: boolean) { this.tormentaN = si ? 0 : -1; this.nubeT.setVisible(si && this.c.visible); }
  private pintarFx() {
    const g = this.fxG.clear(), n = this.golpeN++, a = this.ch;
    if (!this.c.visible) return;
    if (this.tormentaN >= 0) {
      const f = REDUCIDO ? 0 : this.tormentaN++, rayo = !REDUCIDO && (f % 30 === 3 || f % 30 === 5); // dos destellos cortos cada ~3 s: muy por debajo de 3 por segundo
      this.nubeT.setVisible(!rayo);
      g.fillStyle(rayo ? GRIS : PALETA.pizarra);
      for (let i = 0; i < 6; i++) { const x = ((i * 72 + f * 4) % (ANCHO3 + 72)) - 64, x0 = Math.max(0, x), w = Math.min(ANCHO3, x + 64) - x0; if (w > 0) g.fillRect(x0, 0, w, 12).fillRect(x0, 12, Math.max(0, w - 20), 6); }
      g.fillStyle(CIAN);
      for (let i = 0; i < 40; i++) { const x = (i * 89 + f * 10) % (ANCHO3 - 8) + 4, y = (i * 71 + (i % 7) * 113 + f * 18) % (ALTO3 - 8); g.fillRect(x, y, 2, 2).fillRect(x - 2, y + 2, 2, 2).fillRect(x - 4, y + 4, 2, 2); } // lluvia diagonal de 3 puntos
      if (rayo) {
        g.fillStyle(0xfff6c9, 0.33).fillRect(0, 0, ANCHO3, ALTO3).fillStyle(0xfff6c9);
        for (let x = ANCHO3 * 0.7, y = 0; y < 140; y += 14) { const nx = x + ((y * 7 + f * 31) % 27) - 13; g.fillRect(Math.min(x, nx), y, Math.abs(nx - x) + 4, 14); x = nx; }
      }
    }
    for (let o = 0; o < a.length; o += 5) {
      if (a[o + 4]! <= 0) continue;
      const v = --a[o + 4]!, k = v > 3 ? 4 : 2;
      a[o]! += a[o + 2]!; a[o + 1]! += a[o + 3]!; a[o + 3]! += 1.8;
      g.fillStyle(v > 2 ? 0xfff3b0 : 0xffb000).fillRect(a[o]!, a[o + 1]!, k, k);
    }
    if (this.humoN < 16) { // humo negro: tres bocanadas que suben a saltos ~1,7 s sobre lo quemado
      const h = this.humoN++;
      g.fillStyle(OSCURO, h < 11 ? 0.8 : 0.4);
      for (let j = 0; j < 3; j++) g.fillRect(this.humoX - 6 + j * 4 + ((h + j) & 1) * 2, this.humoY - 10 - h * 2 - j * 6, 6 - j, 6 - j);
    }
    if (n === 0 && !REDUCIDO) g.fillStyle(0xfff6c9, 0.8).fillRect(0, 0, ANCHO3, ALTO3); // un solo fotograma de destello
    else if (n < 9) { // viñeta coral tramada
      const d = REDUCIDO ? 0 : (n & 1) * 4;
      g.fillStyle(PALETA.coral);
      for (let x = d; x < ANCHO3; x += 8) g.fillRect(x, 0, 4, 4).fillRect(ANCHO3 - 4 - x, ALTO3 - 4, 4, 4);
      for (let y = 4 + d; y < ALTO3 - 4; y += 8) g.fillRect(0, y, 4, 4).fillRect(ANCHO3 - 4, ALTO3 - 4 - y, 4, 4);
    }
  }

  /** Puntos amarillos que corren por donde pasa energía (en el sentido de la corriente). */
  private pintarEnergia() {
    const g = this.energiaG.clear();
    this.pintarFx();
    this.pintarSenalada();
    if (this.puente) this.pintarZonas(); // latido del puente
    if (!this.c.visible) return;
    this.fase = (this.fase + 4) % 16;
    for (const r of this.flujos) {
      let resto = this.fase;
      for (let k = 0; k + 1 < r.length; k++) {
        const a = r[k]!, b = r[k + 1]!, l = Math.hypot(b.x - a.x, b.y - a.y);
        for (; resto < l; resto += 16) {
          const x = a.x + ((b.x - a.x) * resto) / l, y = a.y + ((b.y - a.y) * resto) / l;
          g.fillStyle(OSCURO).fillCircle(x, y, 4).fillStyle(0xffe14a).fillCircle(x, y, 2.5);
        }
        resto -= l;
      }
    }
  }

  mostrar(ver: boolean) {
    this.c.setVisible(ver); this.g.setVisible(ver);
    if (!ver) this.nubeT.setVisible(false);
    if (!ver) { this.lupa.setVisible(false); this.globo.setVisible(false); }
    this.zona.input!.enabled = ver;
    if (!ver) { this.menu.setVisible(false); this.selCable = null; for (const t of this.tabs) t.zona.input!.enabled = false; for (const sl of this.slots) sl.zona.input!.enabled = false; for (const b of [...this.menuB, this.soltarB]) b.zona.input!.enabled = false; }
  }

  private accionMenu(a: "girar" | "quitar") {
    if (this.selCable !== null && a === "quitar" && !this.ev.bloqueado()) { const i = this.selCable; this.selCable = null; return this.ev.cambio(quitarCable3(this.m, i)); }
    const id = this.sel;
    if (!id || this.ev.bloqueado()) return;
    if (a === "quitar") { this.sel = null; this.quitarPieza(id); }
    else this.ev.cambio(girar3(this.m, id));
  }
  /** Quita la pieza; sus cables quedan en sus filas (como en una protoboard real): se avisa cómo quitarlos (15-dic: quedaban colgando y seguía el corto). */
  private quitarPieza(id: string) {
    const p = this.m.piezas.find((q) => q.id === id), filas = p ? patas(p).map(nodoDe) : [];
    this.ev.cambio(quitar3(this.m, id));
    if (this.m.cables.some((k) => !esFijo(k) && k.some((h) => filas.includes(nodoDe(h))))) this.ev.aviso("Sus cables siguen en la placa: si sobran, tócalos y pulsa Quitar.");
  }

  /** Con zonas (nave): agujero permitido para la punta de un cable (no reservado, en una zona abierta y, si hay `desde`, en su misma zona). */
  private hoyoOk(h: Hoyo, desde?: Hoyo | null) {
    return this.zonas === undefined || (!reservado(h) && zonaHoyo(h) < this.zonas && (!desde || zonaHoyo(h) === zonaHoyo(desde)));
  }
  private libreBajo(x: number, y: number, desde?: Hoyo | null) { return hoyoDePieza(this.m, x, y, (h) => this.hoyoOk(h, desde)) ?? hoyoLibre(this.m, x, y, (h) => this.hoyoOk(h, desde)); }

  private bajar(p: Phaser.Input.Pointer) {
    if (!this.c.visible || this.ev.bloqueado() || this.ev.humo?.()) return;
    this.globo.setVisible(false);
    if (this.inc) this.incidente(null); // tras un incidente fallido la placa lo sigue mostrando: el primer toque vuelve a la normal (y sigue: no se pierde el gesto)
    const { x, y } = this.local(p), medir = this.ev.medir();
    if (medir) { // dos toques: punta roja y punta negra
      const h = hoyoCerca(x, y);
      if (!h) return this.ev.aviso("Toca un agujero de la placa o una barra.", true);
      if (!this.punta) { this.punta = h; this.medida = null; this.ev.aviso("Punta roja puesta. Toca el segundo punto (punta negra)."); return this.marcar(null); }
      const a = this.punta; this.punta = null; this.medida = [a, h];
      this.marcar(null);
      return medir([a, h, ...this.abiertos()].join("~")); // los interruptores abiertos a la vista también cortan al medir
    }
    if (this.elegida) { const id = this.elegida; this.colocar(id, p); return this.repintar(); }
    const pz = piezaEn3(this.m, x, y), desdePieza = this.gavetaActual === "cable" && this.estado !== "quemado" ? hoyoDePieza(this.m, x, y, (h) => this.hoyoOk(h)) : null;
    // en Cables: arrastrar desde una pieza tiende el cable; un toque sin arrastrar abre «Girar / Quitar»
    if (desdePieza || (pz && this.gavetaActual === "cable")) { this.selCable = null; this.arr = { x0: x, y0: y, id: p.id, activo: false, ...(desdePieza && { hoyo: desdePieza }), toca: pz?.id ?? piezaJunto(this.m, x, y)?.id }; return; }
    if (pz) { this.selCable = null; this.arr = { x0: x, y0: y, id: p.id, activo: false, pieza: pz.id }; return; }
    const hl = hoyoLibre(this.m, x, y, (h) => this.hoyoOk(h)), i0 = cableEn3(this.m, x, y), i = i0 >= 0 && this.zonas !== undefined && esFijo(this.m.cables[i0]!) ? -1 : i0; // los cables fijos de la entrada no se tocan
    // Un cable tendido pasa por encima de agujeros libres de su fila: sobre un agujero manda el agujero (si no, el toque borraba el cable y no nacía el nuevo).
    const sobreHoyo = !!hl && Math.hypot(coordHoyo(hl).x - x, coordHoyo(hl).y - y) < 12; // 12: el agujero bajo el dedo gana al tramo de cable que le pasa cerca (15-dic)
    if (i >= 0 && !sobreHoyo) { this.arr = { x0: x, y0: y, id: p.id, activo: false, cable: i }; return; } // el toque lo selecciona al soltar
    if (this.sel || this.selCable !== null) { this.sel = null; this.selCable = null; this.repintar(); }
    // Novato: el puente que late, su rótulo «< PUENTE» o la fila de entrada donde está (15-dic: tocar ahí decía «Esa fila es la entrada de la zona…» y no cómo cambiarlo)
    const enPuente = !!this.puente && (sobrePuente(this.puente, x, y) || (!hl && !!tiraEn(x, y)?.some((h) => this.puente!.includes(h))));
    const pt = this.tecnico && i0 >= 0 ? ([1, 2] as const).find((z) => puenteEn(this.m, z) === i0) // Técnico: el puente fijo dice que se cambia por su pieza
      : enPuente ? (this.puente![0] === ENTRADA[1].puente[0] ? 1 : 2) : undefined;
    if (pt) { this.origen = null; this.ev.aviso(this.tecnico ? puenteTecnico(pt) : pt === 1 ? "Este puente no se quita a mano: se cambia poniendo otra pieza encima." : tocarPuente(pt), !this.tecnico); return this.marcar(null); }
    if (!hl) { this.origen = null; if (tiraEn(x, y)) this.rechazo(this.zonas !== undefined && zonaDeY(y) >= this.zonas ? "Esa zona se abre en otro nivel." : porQueNoCable(this.m, x, y, this.zonas), x, y); return this.marcar(null); }
    this.arr = { x0: x, y0: y, id: p.id, activo: false, hoyo: hl };
  }

  private mover(p: Phaser.Input.Pointer) {
    const d = this.arr;
    if (!d || p.id !== d.id) return;
    const dedo = this.dedoDe(p), lejos = Math.hypot(dedo.x - d.x0, dedo.y - d.y0);
    if (!d.activo) {
      if (lejos < 10) return;
      // Un cable solo nace con la pestaña CABLES abierta (15-dic: fallar por poco una pieza al moverla tendía un cable que nadie pidió)
      if (d.hoyo && this.gavetaActual !== "cable") { this.arr = undefined; return this.ev.aviso("Para tender un cable, abre la pestaña CABLES y arrastra desde aquí.", true); }
      d.activo = true; this.origen = null; this.sel = null; if (d.cable !== undefined) { this.selCable = d.cable; this.repintar(); this.ev.aviso("Suelta fuera de la placa para quitarlo."); }
    }
    if (d.cable !== undefined) return;
    const { x, y } = this.vis({ x: dedo.x, y: dedo.y - (p.wasTouch ? alzado(lejos, ALZA) : 0) }); // táctil: la vista previa va sobre el dedo, y ahí cae al soltar
    d.pv = { x, y };
    if (d.pieza) {
      d.fantasma ??= dibujoPieza(this.s, d.pieza, this.m.piezas.find((q) => q.id === d.pieza)?.g).setDepth(1000).setAlpha(0.85);
      const w = this.c.getWorldTransformMatrix().transformPoint(x, y);
      d.fantasma.setPosition(w.x, w.y);
      d.ranura = (this.ventanaY ? y > -999 : this.enPlaca(dedo.x, dedo.y)) ? ranuraPieza(this.m, d.pieza, x, y, this.zonas) : null; // con el dedo fuera de la placa, la pieza se quita (aunque su dibujo, alzado, aún la pise)
      return this.marcar(d.ranura, null, null, undefined, d.pieza);
    }
    if (!d.hoyo) return;
    d.destino = this.libreBajo(x, y, d.hoyo);
    this.marcar(null, d.hoyo, d.destino, { x, y });
  }

  private soltar(p: Phaser.Input.Pointer) {
    const d = this.arr;
    if (!d || p.id !== d.id) return;
    this.arr = undefined;
    d.fantasma?.destroy();
    const dedo = this.local(p);
    let { x, y } = dedo;
    if (d.cable !== undefined) { // toque: selecciona (otro toque lo suelta); arrastre: fuera de la placa se quita, dentro vuelve
      this.origen = null; this.sel = null;
      if (!d.activo) { this.selCable = this.selCable === d.cable ? null : d.cable; if (this.selCable !== null) this.ev.aviso("Pulsa Quitar o arrástralo fuera."); return this.repintar(); }
      if (!tiraEn(x, y)) { this.selCable = null; return this.ev.cambio(quitarCable3(this.m, d.cable)); }
      return this.repintar();
    }
    if (d.pieza) {
      if (!d.activo && d.pieza.startsWith("S:int")) return this.palanca(d.pieza);
      if (!d.activo) { this.sel = this.sel === d.pieza ? null : d.pieza; this.origen = null; if (this.sel) this.ev.aviso(this.textoToque(d.pieza)); return this.repintar(); }
      if (d.ranura) { this.ev.cambio(poner3(this.m, d.pieza, d.ranura)); return this.avisoSerie(d.pieza); } // cae justo donde se veía la vista previa
      const q = this.ventanaY ? d.pv ?? dedo : dedo; // con la lupa, lo que cuenta es dónde se veía la pieza
      if (!tiraEn(q.x, q.y)) return this.quitarPieza(d.pieza); // soltada fuera de la placa: vuelve a la gaveta
      ({ x, y } = d.pv ?? dedo);
      this.repintar();
      return this.rechazo(porQueNoCabe(this.m, d.pieza, x, y, this.zonas), x, y);
    }
    // Un toque (sin arrastrar) en Cables nunca tiende un cable: sobre una pieza la elige; sobre un agujero muestra lo que está unido a él.
    if (!d.activo && d.toca?.startsWith("S:int")) return this.palanca(d.toca);
    if (!d.activo && d.toca) { this.sel = this.sel === d.toca ? null : d.toca; if (this.sel) this.ev.aviso(this.textoToque(d.toca)); return this.repintar(); }
    if (!d.activo && this.zonas === undefined) { if (d.hoyo) this.ev.aviso(this.gavetaActual === "cable" ? "Para un cable, arrastra hasta otra fila." : "Para un cable, abre CABLES y arrastra."); return this.marcar(null); } // Experto: no se marca qué está unido
    if (!d.activo) { if (d.hoyo) this.ev.aviso(this.gavetaActual === "cable" ? "Lo marcado está unido. Para un cable, arrastra hasta otra fila." : "Lo marcado está unido. Para un cable, abre CABLES y arrastra."); return this.marcar(null, d.hoyo ?? null); }
    if (!d.hoyo) return this.marcar(null);
    if (d.destino) return this.unir(d.hoyo, d.destino);
    ({ x, y } = d.pv ?? dedo); // el rechazo habla de donde estaba la punta (sobre el dedo en táctil)
    this.marcar(null);
    if (this.zonas !== undefined && tiraEn(x, y) && zonaDeY(y) !== zonaHoyo(d.hoyo)) this.rechazo(`Un cable une puntos de una misma zona: este sale de ${ZONAS[zonaHoyo(d.hoyo)]!.nombre}.`, x, y);
    else if (this.enPlaca(x, y)) this.rechazo(tiraEn(x, y) ? porQueNoCable(this.m, x, y, this.zonas) :"Ahí no hay agujeros: suelta el cable en una fila o en una barra.", x, y);
    else this.ev.aviso("Suelta el cable en otra fila o en una barra.", true);
  }

  /** Lo que dice el aviso al tocar una pieza puesta: en Experto, su ficha de laboratorio. */
  private textoToque(id: string) { return this.conFichas ? `${fichaDe(id)}.` : GIRAR[tipoDe(id)] ?? "Quitar la devuelve a la gaveta."; }

  /** Toque en un interruptor puesto: lo abre o lo cierra (y deja «Quitar» a mano). */
  private palanca(id: string) {
    const cerrar = !this.cerrados.has(id);
    if (cerrar) this.cerrados.add(id); else this.cerrados.delete(id);
    this.sel = id; this.origen = null;
    this.ev.aviso(`${cerrar ? "Interruptor encendido (cerrado): pasa la corriente." : "Interruptor apagado (abierto): corta la corriente."} Para quitarlo, arrástralo fuera.`); // tocarlo lo abre o cierra: «tócala» no lo quitaba (14-dic)
    this.revisarQuemadas();
    this.repintar();
    this.ev.palanca?.(cerrar);
  }

  private unir(a: Hoyo, b: Hoyo) {
    const n = ponerCable3(this.m, a, b, this.zonas);
    if (!n) { const c = coordHoyo(b); this.marcar(null); return this.rechazo(a !== b && nodoDe(a) === nodoDe(b) ? "Esos dos agujeros ya están unidos: son de la misma fila de 5." : "Ese cable no sirve: une dos agujeros libres distintos.", c.x, c.y); }
    this.ev.cambio(n);
  }

  /** Resaltes: ranura de la pieza que se arrastra (con lo unido a cada pata, cada una de un color), origen del cable y su destino (igual: un
   * color por punta), agujeros libres y la punta roja del multímetro. `id`: pieza que se mueve (sus patas no cuentan como unidas). */
  private marcar(ranura: { f: number; c: number } | null, desde: Hoyo | null = this.origen, sobre: Hoyo | null = null, dedo?: P2, id?: string) {
    const g = this.marcas.clear();
    const sel = !ranura && !desde && this.sel ? this.m.piezas.find((q) => q.id === this.sel) : undefined;
    const lado = (c: number) => (c < 5 ? "I" : "D");
    // Dos grupos: lo unido a la pata (o punta) A y lo unido a la B. Si ya están unidos entre sí, un solo color avisa que la pieza no haría nada.
    const a = ranura ? `${ranura.f}${lado(ranura.c)}` : desde ? nodoDe(desde) : sel ? nodoDe(patas(sel)[0]) : null;
    const b = ranura ? `${ranura.f + 1}${lado(ranura.c)}` : desde ? (sobre ? nodoDe(sobre) : null) : sel ? nodoDe(patas(sel)[1]) : null;
    const m = id ? { ...this.m, piezas: this.m.piezas.filter((q) => q.id !== id) } : this.m;
    const ga = a ? this.unidasA([a], m) : [], gb = b ? this.unidasA([b], m) : [];
    for (const [grupo, color, ext] of this.zonas === undefined ? [] : [[ga, PATA_A, a], [gb, gb.some((t) => ga.includes(t)) ? PATA_A : PATA_B, b]] as const) { // Experto: no se ilumina lo unido a cada pata
      for (const t of grupo) { const [x, y, w, h] = this.rectTira(t), fuerte = t === ext; g.fillStyle(color, fuerte ? 0.35 : 0.2).fillRoundedRect(x, y, w, h, 5).lineStyle(fuerte ? 3 : 2, color, fuerte ? 1 : 0.7).strokeRoundedRect(x, y, w, h, 5); }
      // piezas con una pata en el grupo: también quedan unidas a esa pata
      for (const q of m.piezas) for (const h of patas(q)) if (grupo.includes(nodoDe(h))) { const c = coordHoyo(h); g.lineStyle(3, color).strokeCircle(c.x, c.y, 8); }
    }
    if (ranura) {
      ([[ranura.f, PATA_A], [ranura.f + 1, PATA_B]] as const).forEach(([f, color]) => g.lineStyle(4, color).strokeCircle(colX(ranura.c), filaY(f), 10).fillStyle(color, 0.6).fillCircle(colX(ranura.c), filaY(f), 9));
      g.fillStyle(OSCURO, 0.25).fillRect(colX(ranura.c) - 12, filaY(ranura.f), 24, filaY(ranura.f + 1) - filaY(ranura.f)).lineStyle(2, OSCURO).strokeRect(colX(ranura.c) - 12, filaY(ranura.f), 24, filaY(ranura.f + 1) - filaY(ranura.f));
    }
    const pid = dedo ? undefined : id ?? this.lleva ?? this.elegida ?? undefined; // pieza elegida o en el aire: solo los agujeros donde ELLA cabe, y su zona enmarcada
    if (pid || dedo) { // agujeros libres donde puede caer la pieza (o la punta del cable): anillo verde bien visible
      const us = ocupados(this.m), caben = pid ? hoyosPara(this.m, pid, this.zonas) : null;
      if (pid && this.zonas !== undefined) { const [y0, y1] = bordesZona(zonaTipo(pid)); g.lineStyle(3, PALETA.salvia, 0.95).strokeRoundedRect(25, y0 + 1, ANCHO3 - 50, y1 - y0 - 2, 6); }
      for (const h of TODOS) {
        if (caben ? !caben.has(h) : us.has(h) || !this.hoyoOk(h, desde)) continue;
        const { x, y } = coordHoyo(h);
        g.fillStyle(PALETA.salvia, 0.8).fillCircle(x, y, 4).lineStyle(2, PALETA.salvia, 0.9).strokeCircle(x, y, 6);
      }
    }
    if (desde) {
      const A = puntaVista(this.m, desde);
      g.lineStyle(3, PATA_A).strokeCircle(A.x, A.y, 10);
      if (sobre) { const B = puntaVista(this.m, sobre); g.lineStyle(3, PATA_B).strokeCircle(B.x, B.y, 10); }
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
