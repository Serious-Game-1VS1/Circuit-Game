/**
 * Escena Taller con el arte del kit: pod nave en la bahía (entra y sale con tween), pestañas de las
 * 4 zonas, humo en la zona dañada, cola de pods, y el panel del circuito (debajo en móvil 360×800,
 * al lado en escritorio 1440×900). Solo pinta la Pantalla; la mecánica la decide el árbitro.
 */
import { leerColores } from "./colores";
import { anotarTanteo } from "./dominio";
import type { PodView } from "../../spike/src/protocol";
import { porQue, solucion } from "./porque";
import { PALETA, CSS } from "./paleta";
import * as Phaser from "phaser";
import type { Circuito, Medida, MejoraDuelo, ModoMedir, ZonaNombre, ZonaView } from "../../spike/src/protocol";
import type { Net } from "./net";
import { anim, cargarArte, img, letras, marco, pintarMontaje, toque } from "./arte";
import { LUZ_DIAL, modoBloqueado, anguloTension, ANGULO_LUZ, type Luz, AYUDA_USO, ayudaPrimerasVeces, COLOR_LUZ, lecturaLista, leerMedida, luzValidacion, TEXTO_LUZ, T as TM, textoMedida, textoModo, TRAMO, type LecturaVista, type Midiendo } from "./multimetro";
import { generarPuerta, mostrarPuerta } from "./puerta";
import { agujaEn, dibujarPuntas, extremosPlaca, JACK, puntosMedida } from "./puntas";
import { avisoVivo, checkActivo, despachable, terminada, textoCheck, pistaDemo, tarjetaVisible, nombreRival, textoRival, xNave, AVISO_ENOJADO, podRestante, type EcoTipo, type Falta, type Pantalla } from "./pantalla";
import { COLOR_RIVAL, COLORES, COLOR_TU } from "./colores";
import { ahoraJuego, pausarJuego } from "./relojJuego";
import { crearChispa, expresionGuia, reaccion, type Chispa, duracionNotif } from "./chispa";
import { AYUDA, avisoEnviado, avisoSabotajeVencido, avisoRecibido, HUMO_BAHIA, HUMO_GAVETA, HUMO_TOQUES, humoVisible, limpiaHumo, PODS_LIMPIOS, sabotajeActivo, sinPista, type Recta } from "./sabotaje";
import { alternarSilencio, desbloquear, silenciado, sonar, pintarAltavoz } from "./audio";
import { arrastrable, dentro, generosa, type Toque } from "./arrastre";
import { casillas, DIAGNOSTICO, MAX_LLAMAS, puntosPod, rachaLlamas, textoGlobo, textoObjetivo, textoPod, tiempoPod } from "./progreso";
import { cargarPerfil, guardarPerfil, marcarTutorial, naveElegida, registrarTiempo, tutorialCompletado, ultimoAlias } from "./perfil";
import { velo, type Rect } from "./velo";
import { crearMano, type Mano } from "./mano";
import { cableDelCorto, cargasPuestas, conPlaca, faltaColocar, faltaCablear, montaje, textoCorto, todasPuestas, type Cable, type Puestas } from "./placa";
import { ayudaCables, Tablero } from "./tablero";
import { PUNTOS_PREDICCION, textoPrediccion } from "./prediccion";
import { puntoRuta, RUTA, textoFalla, xNaveRuta, xPunto } from "./ruta";
import { Tablero3 } from "./tablero3";
import { TEXTO_PERILLA, esPerilla } from "./perilla";
import { PerillaVista } from "./perillaVista";
import { codificar, faltaPlaca3, VACIO, X0, type Montaje3 } from "./placa3";
import { pestanasDe, bienConectado, CAMINO, pistaPlaca } from "./pistaPlaca";
import { plantillaDe } from "../../spike/src/engine/placa3";
import { QUEMADAS_OLEADAS } from "../../spike/src/arbiter/penalties";
import { PRESUPUESTO_MEDIDAS } from "../../spike/src/engine/diagnostico";
import { CIRCUITO_VIVO, enRuta, flujo, RUTA_NEG, RUTA_POS } from "./vivo";
import { COLOR_MEJORA, conDoble, MEJORAS, medirMs, ofrecer, tocaMejora, type Mejora } from "./mejoras";
import { pintarHerramientas, pintarNave, pintarRival } from "./poderes";
import { comoSeHace, pistaReto, revela, textoGuia, mecanica, actual, adelantar, avanzar, esFin, guiaPartida, iniciar, manoDe, marcarBasicoVisto, parteSiguiente, permite, siguiente, type EstadoTut, type Objetivo, type Tutorial } from "./tutorial";
import { nombreZona, pestanasZonas } from "./pestanas";
import { anotar, ayudaTras, explicaNovato, pasosAveria, siguientePaso, type Siguiente, pistasDe, SIN_RACHA, tipoFallo, type Fallo } from "./ayuda";
import { fusibleFundido, kFusible, huecosCadena, huecosDe, montajeCarga, montajeOpcion, montajePieza, cargas, cola, estadoZona, etiquetaCarga, nivelCarga, podDe, sprite, spriteBateria, spriteCadena, spriteCadenaDanada, spriteCarga, spritePieza, spriteTarjeta } from "./sprites";
import { bandasLupa } from "./lupa";
import { cablesCadena, cablesRamas, cablesPB, enProtoboard, FILA_CADENA, PB, rutasPB, type Tramo } from "./protoboard";
import { esResistencia, hayLupa, AJUSTES_GAVETA, esDiagnostico, piezaMarcada, TEXTO_AVERIA, ocultaValor, botonesGaveta, CARTEL, conHueco, FRENA, LEYENDA_ZONAS, PISTA_DEMO, retrasoCola, rotuloConsumo, textoPiezaCadena, textoRotulo, textoVolts, type Vista } from "./vista";

const K = 4;
/** Gaveta de piezas: centro y alto de los botones (>= 44 px táctiles; ver ajustarGolpes). Orden de lectura del panel: circuito → gaveta → multímetro → CHECK. */
const GY = 210, GH = 60; // 20-nov: la gaveta sube 12 px (circuito 24 · gaveta · 20 · multímetro · 12 · aviso · CHECK): antes 36/8/4 px, pegada al multímetro
/** Zonas de hueco (sin placa): el multímetro baja 78 px, bajo la gaveta (cuerpo en y 202-282). */
const FILA_HUECO = 118; // 26-nov: la protoboard creció 26 px; antes 110
type Rect4 = [number, number, number, number];
/**
 * Bloques del panel en las zonas de hueco, en orden de lectura: [x centro, y centro, ancho, alto] en coordenadas del PANEL
 * (sumar panel.x/panel.y para el lienzo). Para el velo y la mano del tutorial; no se solapan entre sí.
 */
export function rectasTaller(dy = FILA_HUECO): Record<"circuito" | "gaveta" | "multimetro" | "check", Rect4> {
  return { circuito: [180, 89, 360, 178], gaveta: [180, GY, 358, GH], multimetro: [180, 164 + dy, 356, 80], check: [CHECK_X, CHECK_Y, CHECK_W, 48] };
}
/** Color de los puntitos de agarre de lo que se arrastra. */
const CIAN = PALETA.marfil;
/** Color del marco de cada pestaña: rojo = falla, verde = reparada, cian = la que ves (leyenda del Taller). */
/** Triángulo de precaución ámbar con «!» centrado en (x, y), de `r` px de radio (zona que falla). Ámbar y no rojo (crítica 1): el rojo queda solo para el fallo en sí. */
function trianguloAlerta(esc: Phaser.Scene, x: number, y: number, r: number) {
  const g = esc.add.graphics({ x, y });
  g.fillStyle(PALETA.ambar).lineStyle(2, PALETA.noche).fillTriangle(0, -r, r, r * 0.8, -r, r * 0.8).strokeTriangle(0, -r, r, r * 0.8, -r, r * 0.8);
  g.fillStyle(PALETA.noche).fillRect(-1, -r * 0.4, 2, r * 0.6).fillRect(-1, r * 0.4, 2, 2);
  return g;
}
const COLOR_PESTANA = { activa: PALETA.cian, alerta: PALETA.coral, reparada: PALETA.salvia, inactiva: PALETA.niebla } as const;
const OSCURO = PALETA.noche, ALERTA = PALETA.coral, GRIS = PALETA.niebla, PISTA = PALETA.ambar;
/** Coordenadas locales de la escena (bloque de 360 px de ancho). */
// La bahía (nave) pierde SUBE px de alto (~16 %): el panel de juego sube lo mismo; la nave sube SUBE_POD (queda un poco más hundida en la plataforma).
const SUBE = 84, SUBE_POD = 72, PANEL_Y = 430 - SUBE; // 12-nov: antes 56/44 (parte de arriba aún alta)
const CHISPA_Y = 258, CHISPA_BAJA = 0; // Chispa pequeña abajo a la izquierda (sobre el borde de la bahía, junto al reloj): la colita del globo blanco (reto o lo que ella dice) baja hasta ella
const POD_X = -12, POD_Y = 130 - SUBE_POD, BAHIA_Y = 294 - SUBE;
/** Panel de juego: alto del fondo, aviso (sin placa) y CHECK; el aire ganado arriba se reparte entre circuito, gaveta, multímetro y CHECK. */
const PANEL_H = 420, AVISO_Y = 328, CHECK_Y = 388;
/** 26-nov: la ayuda («PISTA») va junto a CHECK, donde está el pulgar. */
const CHECK_X = 234, CHECK_W = 236, PISTA_X = 44, TABLA_X = 124;
/** Placa con cables (Tablero): baja con todo lo suyo (gaveta, multímetro, aviso) para no pisar la plataforma de la bahía, que ahora queda más arriba. */
const PLACA_DY = 48;
/** Placa experta: sus pestañas (y -30) bajan para no quedar bajo la leyenda de la bahía; su gaveta, multímetro y aviso bajan igual. */
const P3_DY = 24; // su rótulo «+ (rojo) · 9 V» queda dentro del panel; CHECK baja 10 px (como en la placa experta)
/** Indicadores de mejora activa: sobre las rayas de la plataforma (lienzo), bajo la nave. */
const MEJORA_Y = 309;
type Carril = { nombre: Letras; pista: Phaser.GameObjects.Rectangle; nave: Phaser.GameObjects.Image };
const AVANCE_MS = 900; // pausa tras el CHECK verde: se ve el verde y el aviso antes de pasar al siguiente pod o zona
const AVANCE_TUT_MS = 2500; // en un tutorial el paso CHECK lleva el esquema y el concepto: tiempo para leerlos
const REDUCIDO = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
type Bloque = Phaser.GameObjects.Container;
type BotonGuia = { t: Phaser.GameObjects.BitmapText; partes: Phaser.GameObjects.GameObject[] };
/** Aguja del color del veredicto: la aguja del kit es roja y la tinta multiplica (el verde salía marrón): se rellena entera. */
const tintarAguja = (a: Phaser.GameObjects.Image, luz: Luz) => a.setTint(COLOR_LUZ[luz]).setTintMode(Phaser.TintModes.FILL);
const puntos = (...p: [number, number][]) => p.map(([x, y]) => new Phaser.Math.Vector2(x, y));
/** Cable con contorno noche: se lee bien sobre la placa crema. */
const cable = (g: Phaser.GameObjects.Graphics, color: number, ...p: [number, number][]) => { const v = puntos(...p); g.lineStyle(7, PALETA.noche).strokePoints(v); g.lineStyle(4, color).strokePoints(v); };
/** Textos del circuito sobre la placa clara: marfil → noche y los tonos claros → su versión oscura (solo lo que cae dentro de la placa, y < 172). */
const OSCURECE: Record<number, number> = { [PALETA.marfil]: PALETA.noche, [PALETA.niebla]: PALETA.pizarra, [PALETA.coral]: 0xa3362b, [PALETA.salvia]: 0x2c6648, [PALETA.ambar]: 0x8a5a0e, [PALETA.cian]: 0x155e75 };
const sobrePlaca = (c: Phaser.GameObjects.Container) => {
  for (const t of [...c.list] as Phaser.GameObjects.BitmapText[]) {
    if (t.type !== "BitmapText" || t.y >= 172) continue;
    t.setTint(OSCURECE[t.tintTopLeft] ?? t.tintTopLeft);
    if (t.text.length > 1) c.addAt(c.scene.add.rectangle(t.x - t.width * t.originX - 3, t.y - t.height * t.originY - 2, t.width + 6, t.height + 4, 0xf0e8d4, 0.94).setOrigin(0), c.getIndex(t)); // sin fondo, los agujeros se comían las letras
  }
};
/** Colores de los puentes de la protoboard. */
const PUENTE = { mas: PALETA.coral, puente: PALETA.ambar, salida: PALETA.salvia, menos: PALETA.azul } as const;
/** Puentes y patas metidos en los huecos de la protoboard (con su clavija en cada punta). */
const pintarTramos = (g: Phaser.GameObjects.Graphics, ts: Tramo[]) => {
  for (const t of ts) {
    if (t.color === "pata") g.lineStyle(5, PALETA.noche).strokePoints(puntos(...t.puntos)).lineStyle(3, 0xc9c9d4).strokePoints(puntos(...t.puntos));
    else cable(g, PUENTE[t.color], ...t.puntos);
    for (const [x, y] of [t.puntos[0]!, t.puntos.at(-1)!]) g.fillStyle(PALETA.noche).fillRect(x - 3, y - 3, 6, 6).fillStyle(0xc9c9d4).fillRect(x - 1, y - 1, 3, 3);
  }
};
/** Ranura de la pieza en el dibujo del circuito (coordenadas del panel): ahí se suelta lo que se arrastra de la gaveta. */
const RANURA = { x: 180, y: 34, w: 140, h: 96 };
/** Centro del montaje de carga de varias piezas (protegido, divisor): a la derecha, cabe en los 360 px (ancho ≤ 110). */
const MC = { x: 288, y: 62 };
type Letras = Phaser.GameObjects.BitmapText;

export class Taller extends Phaser.Scene {
  private zona = 0;
  private timerSalirBasico = 0;
  private ranura = RANURA;
  /** Pieza de la gaveta elegida con un toque (alternativa al arrastre): el siguiente toque en el hueco la coloca. */
  private sel: string | null = null;
  private dibujarCables!: (hueco: boolean, pb?: { cargas: number; puesta: boolean }) => void;
  /** Circuito vivo (vivo.ts): capa de pulsos/halo/humo (panel), cable roto, instante, y la última Vista vista por zona para animar solo veredictos nuevos. */
  private vivoG!: Phaser.GameObjects.Graphics;
  private vivoChispas: Phaser.GameObjects.Rectangle[] = [];
  private cableRoto = false;
  private vivoT = 0;
  private vivoV?: { c: string; v: unknown };
  /** Pieza elegida por zona, con clave "pod-zona": la gaveta empieza sin elección. */
  private elegidas = new Map<string, string>();
  /** Pieza que se acaba de quitar del hueco (vuelve a la gaveta): con Continuidad se mide suelta; sin penalización. */
  private retiradas = new Map<string, string>();
  /** Última elección mandada a probar por zona (como lastPieza del árbitro): igual a la actual = «sin cambios». */
  private probadas = new Map<string, string>();
  /** Cables de la placa por "pod-zona" (Cabina y Turbina). */
  private cables = new Map<string, Cable[]>();
  /** Piezas arrastradas a la placa por "pod-zona" (Cabina y Turbina); empiezan en la gaveta. */
  private puestas = new Map<string, Puestas>();
  /** Placa experta (nivel 3): montaje por "pod-zona" (piezas y cables); empieza vacío. */
  private montajes = new Map<string, Montaje3>();
  private montajeZona() { return this.montajes.get(this.clave()) ?? VACIO; }
  /** LED quemados en vivo en la placa de cada zona (solo visual; el árbitro decide el veredicto). */
  private dañadas = new Map<string, Map<string, number>>();
  private dañadasZona() { const k = this.clave(); if (!this.dañadas.has(k)) this.dañadas.set(k, new Map()); return this.dañadas.get(k)!; }
  /** Placa: qué está mal en lo que armó (pistaPlaca.ts); con dos fallos o más, además el camino de la corriente. */
  /** Tarjeta de pista: se queda hasta «Entendido» (antes el globo se iba solo y no daba tiempo de leer). */
  private pistaC?: { c: Phaser.GameObjects.Container; clave: string; viva: boolean; texto: string; /** Solución del pod perdido: se queda hasta «Entendido» aunque ya haya otro pod. */ fija?: boolean };
  private cerrarPista() {
    this.pistaC?.c.destroy(); this.pistaC = undefined;
    if (this.pausaPista) { this.pausaPista = false; pausarJuego(false); }
  }
  /** Esta tarjeta paró el reloj (práctica y solitario: leer no cuesta tiempo; en duelo nunca se pausa). */
  private pausaPista = false;
  /** Mientras Chispa explica el porqué de lo reparado, el reto del pod siguiente espera. */
  private porqueHasta = 0;
  private podPrevio?: PodView;
  /** Al reparar una zona, Chispa dice el porqué («¡Reparado!» solo no enseñaba nada). */
  private explicar() {
    const z = this.zonaActual();
    if (!z?.reparada || this.tut?.activo || this.guiaP) return;
    const t = `¿Por qué? ${porQue(z, this.probadas.get(this.clave()))}`;
    this.porqueHasta = this.chispaHasta = Date.now() + duracionNotif(t);
    this.chispa.decir(t, 1);
  }
  /** Al pedir pista, la flecha señala unos segundos dónde tocar (`pieza`: la primera sin medir de la fila). */
  private flechaPista?: { clave: string; obj: Siguiente["obj"]; cont: boolean; pieza?: number; hasta: number; /** Placa: ya pidió dos veces o falló; la flecha señala la pestaña exacta. */ paso?: boolean };
  /** Placa experta: la pestaña que nombra la pista, solo cuando ya toca el paso a paso. */
  private pestanaPedida(z: ZonaView): [number, number, number, number] | null {
    const t = this.flechaViva()?.paso || this.tut?.activo || this.guiaP ? /pestaña (RESIS\.|DIODOS|INTER\.|OTROS|CABLES)/.exec(this.pistaDePlaca(z, 1) ?? "") : null;
    const r = t && this.ui.tablero3.rectaPestana(t[1]!);
    return r ? [this.ui.panel.x + r[0], this.ui.panel.y + r[1], r[2], r[3]] : null;
  }
  private soloMarco(z: ZonaView | undefined, obj: Objetivo | null) {
    const f = this.flechaViva();
    return !!f && !!z && ((obj === "gaveta" && z.circuito === "cadena") || (obj === "cadena" && !f.pieza && this.muertaLocalizada() === null));
  }
  private humoRecien = 0;
  /** Marco amarillo alrededor de TODA la gaveta cuando la pista dice «arrastra»: no señala ninguna opción en concreto. */
  private marcoPista!: Phaser.GameObjects.Graphics;
  private flechaViva() { const f = this.flechaPista; return f && f.clave === this.clave() && Date.now() < f.hasta ? f : undefined; }
  /** La siguiente acción en esta zona, según lo que ya está hecho. */
  private accionSiguiente(z: ZonaView): Siguiente & { pieza?: number } {
    const clave = this.clave();
    if (this.piezaEquivocada()) return { texto: "Esa pieza no es la que va en este paso. Arrastra otra de las de abajo.", obj: "gaveta" };
    if (z.circuito === "cadena" || esDiagnostico(z.circuito)) {
      const diag = esDiagnostico(z.circuito), medido = (i: number) => (diag ? this.lecturasDiag.has(`${clave}|t${i}`) : this.tramos.has(`${clave}|t${i}`));
      const desde = z.rama ?? 1, fila = z.cadena!.map((_, i) => i + 1).filter((i) => i >= desde), sin = fila.filter((i) => !medido(i));
      const hallada = this.muertaLocalizada() !== null || (diag && this.diagDelata(z)), enHueco = !diag ? this.elegidas.get(clave) : undefined, fallida = !!enHueco && enHueco === this.probadas.get(clave), puesta = !!enHueco && !fallida, continuidad = this.modo === "continuidad";
      const marcada = diag ? piezaMarcada(this.elegidas.get(clave)) : 0, rara = diag ? this.sospechosa(z) : null;
      const texto = pasosAveria(diag ? "diagnostico" : "cadena", { continuidad, medidas: fila.length - sin.length, hallada, puesta, fallida, marcada: marcada ? (marcada === rara ? "rara" : medido(marcada) ? "otra" : "sinMedir") : undefined, ramas: !!z.rama, faltan: sin.map((i) => i - desde + 1), total: fila.length, ...(diag && { quedan: this.quedanDiag(z) }) });
      if (diag && (hallada || this.quedanDiag(z) <= 0)) return { texto, obj: marcada && (marcada === rara || !hallada) ? "check" : "cadena" }; // primero la pieza, después MARCAR
      if (puesta) return { texto, obj: "check" };
      if (fallida || hallada) return { texto, obj: "gaveta" };
      return continuidad ? { texto, obj: "cadena", pieza: sin[0] } : { texto, obj: "tension", cont: true };
    }
    if (conPlaca(z.circuito)) {
      const f = this.falta(z);
      if (f === "colocar") return { texto: faltaColocar(this.puestasZona(), z.circuito) ?? PISTA_DEMO.colocar, obj: "gaveta" };
      if (f === "cablear") return { texto: faltaCablear(this.cablesZona(), z.circuito, cargasPuestas(this.puestasZona())), obj: "pieza" };
      return this.eleccion(z) === this.probadas.get(clave) ? { texto: "Ese montaje no funcionó. Cambia un cable o una pieza y pulsa CHECK.", obj: "pieza" } : { texto: "Ya está armado. Pulsa CHECK para probarlo.", obj: "check" };
    }
    return siguientePaso(z.circuito, { puesta: this.elegidas.get(clave), probada: this.probadas.get(clave), fallo: this.falloZona.get(clave) ?? null, volts: z.volts, r1: Number(/^R1 (\d+)/.exec(z.fija ?? "")?.[1]) || undefined, nivel: this.net.estado.pod?.nivel ?? 1, ocultar: AJUSTES_GAVETA.ocultarValor,
      ...(esPerilla(z.circuito) && { aguja: this.ui.perilla.zona() }) });
  }
  /** Pods con varias zonas: «Listas 1 de 3.» (los novatos no sabían que había que arreglar todas). */
  private cuantas(p: Pantalla): string {
    const zs = p.pod?.zonas ?? [];
    return zs.length > 1 ? `Listas ${zs.filter((x) => x.reparada).length} de ${zs.length}. ` : "";
  }
  private mostrarPista(paginas: string[], i = 0, viva = false, titulo = "PISTA", fija = false) {
    this.cerrarPista();
    this.chispa.callar();
    this.quitarAviso();
    if (!this.net.enLinea && !this.tut?.activo) { pausarJuego(true); this.pausaPista = true; }
    const texto = paginas[i % paginas.length]!, cx = 180, arriba = 84;
    const t = letras(this, cx, arriba + 34, texto, 2, PALETA.marfil).setOrigin(0.5, 0).setCenterAlign().setMaxWidth(312);
    if (t.height > 190) t.setFontSize(12);
    const alto = t.height + 92, c = this.add.container(0, 0).setDepth(966);
    const fondo = this.add.rectangle(cx, arriba + alto / 2, 340, alto, PALETA.noche, 0.97).setStrokeStyle(2, PISTA).setInteractive(); // no deja tocar lo de abajo
    const boton = (x: number, rotulo: string, color: number, tinta: number, fn: () => void) => [
      this.add.rectangle(x, arriba + alto - 28, paginas.length > 1 ? 150 : 200, 40, color).setStrokeStyle(2, PALETA.noche),
      letras(this, x, arriba + alto - 28, rotulo, 2, tinta).setOrigin(0.5),
      toque(this, x, arriba + alto - 28, 150, 48, () => { sonar("clic"); fn(); })];
    c.add([fondo, letras(this, cx, arriba + 16, `${titulo}${paginas.length > 1 ? ` ${(i % paginas.length) + 1}/${paginas.length}` : ""}${this.pausaPista ? " - RELOJ EN PAUSA" : ""}`, this.pausaPista ? 1.5 : 2, PISTA).setOrigin(0.5), t,
      ...(paginas.length > 1 ? [...boton(cx - 80, "Otra", PALETA.pizarra, PALETA.marfil, () => this.mostrarPista(paginas, i + 1, viva, titulo, fija)), ...boton(cx + 80, "Entendido", PISTA, PALETA.noche, () => this.cerrarPista())]
        : boton(cx, "Entendido", PISTA, PALETA.noche, () => this.cerrarPista()))]);
    this.pistaC = { c, clave: this.clave(), viva: viva && i % paginas.length === 0, texto, fija };
  }
  /** Se cierra al cambiar de zona o repararla; la de la placa se actualiza sola con cada cambio del montaje. */
  private revisarPista() {
    const k = this.pistaC;
    if (!k || k.fija) return;
    const z = this.zonaActual();
    if (!z || z.reparada || k.clave !== this.clave()) return this.cerrarPista();
    const nueva = k.viva ? this.pistaDePlaca(z, 1) : null;
    if (nueva && nueva !== k.texto) this.mostrarPista([nueva], 0, true);
  }
  private pistaDePlaca(z: ZonaView, veces: number): string | null {
    const pl = z.circuito === "placa3" ? plantillaDe(z.enunciado) : undefined;
    if (!pl) return null;
    if (this.dañadasZona().size) return "Ese LED se quemó: tócalo, pulsa Quitar y pon otro. Antes, la resistencia."; // los cables ya no dicen nada: la pieza murió
    const texto = pistaPlaca(this.montajeZona(), pl, veces, z.volts);
    // Quemado con los cables bien: la culpa es de la resistencia, no del LED (el novato cambiaba el LED)
    return this.vistasVivas(this.net.estado)[z.zona]?.quemado && bienConectado(texto) ? "¡Se quemó! Le llegó demasiada energía: quita la resistencia (no el LED) y pon otra." : texto;
  }
  private filaDy(z = this.zonaActual()) { return z?.circuito === "placa3" ? 108 + P3_DY : z && conPlaca(z.circuito) ? 76 + PLACA_DY : FILA_HUECO; } // placa: el multímetro baja 76 px (su cuerpo queda bajo la fila D, sin tapar agujeros); hueco: bajo la gaveta
  /** Clave (pod-zona) en la que ya aparecieron la gaveta y el multímetro. */
  private aparecio = "";
  private modo: ModoMedir | null = null;
  private midiendo?: Midiendo;
  private puntasG!: Phaser.GameObjects.Graphics;
  private cancelada = -1;
  private senalTag!: Phaser.GameObjects.Container;
  private sono = -1;
  private montajeBornes?: [[number, number], [number, number]];
  private lectura?: Medida;
  private leida?: LecturaVista;
  private previas = new Map<string, number>();
  private tramos = new Map<string, boolean>();
  private avisoVisto: string | null = null; 
  private bloqueado = false;
  private hueco!: Phaser.GameObjects.Rectangle;
  private check!: { c: Bloque; fondo: Phaser.GameObjects.NineSlice; marca: Phaser.GameObjects.Graphics; texto: Letras };
  private avisoClave = "";
  /** Hasta cuándo se ve el cartel del rival: mientras, el globo, la tarjeta y el aviso de abajo callan (un solo texto). */
  /** Cartel del rival en pantalla y panel de mejoras abierto: el cartel no se dibuja (ni sigue) sobre la oferta. */
  private colaAvisos: { t: string; fondo: number; tinta: number }[] = [];
  private toast?: Phaser.GameObjects.Container;
  private ofertaAbierta = false;
  /** Indicador persistente en el HUD de cada mejora activa (visible solo mientras lo está). */
  private mejoraIconos = new Map<Mejora, Phaser.GameObjects.Container>();
  /** Efectos de poderes y desventajas (poderes.ts): 3 Graphics reutilizados, el «X2», los trozos del escudo roto y lo último pintado. */
  private fx!: { nave: Phaser.GameObjects.Graphics; util: Phaser.GameObjects.Graphics; rival: Phaser.GameObjects.Graphics; x2: Letras; trozos: Phaser.GameObjects.Rectangle[]; clave: string; t: number; escudo: boolean; desp: number };
  private avisoLocal?: { texto: string; hasta: number };
  private podC?: Bloque;
  /** Práctica: la nave ya se encogió a su punto de la ruta (sin humo: solo el triángulo de la zona averiada). */
  private podCompacto = false;
  private rutaG?: Phaser.GameObjects.Graphics;
  private miNave = 1;
  private tarjetaFalla?: Phaser.GameObjects.Container;
  private podNum = 0;
  private carteles: { c: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite; hasta: number }[] = [];
  private despachoHasta = 0;
  private puertaSemilla = Math.floor(Math.random() * 2 ** 32);
  private puertasVistas = 0;
  private puertaViva: { cerrar(): void } | null = null;
  private puertaRacha = 0;
  private reparadasVistas = 0;
  /** Pausa del verde: pasado el AVANCE_MS el CHECK correcto despacha el pod o salta a la zona pendiente. */
  private avance?: Phaser.Time.TimerEvent;
  private despachadosVistos = 0;
  /** Cuenta atrás por pod: barra bajo el reloj y último «enojado» ya contado / animado. */
  private barraPod!: Phaser.GameObjects.Graphics;
  private enojadosVistos = 0;
  private ticPod = 0;
  /** Mientras se ve el cartel «¡SE FUE ENOJADO!» el globo del reto calla (un solo texto sobre la bahía). */
  private enojoHasta = 0;
  private enojadosAnim = 0;
  private hayMasVistas = 0;
  private diagVistos = 0;
  /** Última oferta de mejoras del árbitro ya mostrada (Jugar solo). */
  private ofertaVista: readonly MejoraDuelo[] | null = null;
  private cerrarOferta?: () => void;
  private sucio = false;
  private racha = 0;
  private podDesde = 0;
  private rivalCasillas!: Phaser.GameObjects.Graphics;
  /** Marcador TÚ (cian) vs rival (magenta) del HUD y el último conteo de pods del rival (-1 = aún no se ha visto). */
  private yoT!: Letras;
  private podsT!: Letras;
  private carriles!: { meta: Phaser.GameObjects.Graphics; x: number[]; yo: Carril; rival: Carril };
  private iconoRival!: Phaser.GameObjects.Image;
  /** Vidas de la práctica sin fin (corazones del HUD). */
  private vidas: Phaser.GameObjects.Image[] = [];
  private rivalVisto = -1;
  private intento = false;
  /** `hasta` de la tarjeta de quemado que el jugador cerró con un toque. */
  private tarjetaCerrada = -1;
  private tut: Tutorial | null = null;
  /** Intentos errados en el reto del paso actual del tutorial (se reinician al cambiar de paso). */
  private reto = { paso: -1, fallos: 0 };
  private fallosReto() { return this.tut && this.reto.paso === this.tut.i ? this.reto.fallos : 0; }
  private estTut(): EstadoTut | undefined {
    const z = this.zonaActual(), v = z && this.net.estado.vistas[z.zona], d = this.net.estado.despachados;
    if (!z) return { modo: null, medido: false, quemado: false, reparada: d > 0, despachados: d, pruebas: this.pruebas, medidas: this.medidas }; // pod ya despachado: el tutorial sigue hasta el cierre
    return { elegida: this.elegidas.get(this.clave()), modo: this.modo, medido: this.lectura?.modo === "tension",
      aguja: v?.aguja, quemado: !!v?.quemado, reparada: z.reparada, despachados: d, circuito: z.circuito, falta: this.falta(z),
      pruebas: this.pruebas, medidas: this.medidas, localizada: this.muertaLocalizada() !== null || (esDiagnostico(z.circuito) && this.diagDelata(z)),
      ...(conPlaca(z.circuito) && { cables: this.cablesZona().length, vivo: this.ui?.tablero.vivo() }),
      ...(z.circuito === "placa3" && { piezas: this.montajeZona().piezas.map((x) => x.id), cables: this.montajeZona().cables.length, completo: bienConectado(this.pistaDePlaca(z, 1) ?? "") }) };
  }
  private pruebas = 0;
  /** Fallos seguidos en la zona (ayuda.ts) y lo que Chispa señala tras el 4.º (botón del multímetro o rótulo del fusible). */
  private rachaAyuda = SIN_RACHA;
  private senalAyuda?: { clave: string; obj: Objetivo; cont: boolean; hasta: number };
  private chispa!: Chispa;
  private exprBase: "normal" | "feliz" | "preocupada" | "senalando" = "normal";
  private senal!: { c: Phaser.GameObjects.Container; flecha: Phaser.GameObjects.Sprite; chispitas: Phaser.GameObjects.Rectangle[]; clave: string };
  private rayos!: { g: Phaser.GameObjects.Graphics; bono: Letras };
  private ecoVisto = 0;
  private chispaHasta = 0;
  /** Último reto avisado (pod|zona|texto): cada cambio lo sube como notificación. */
  private retoClave = "";
  private sacudida?: object;
  private sab!: { humo: Bloque[]; fondos: Phaser.GameObjects.Rectangle[]; texto: Letras; aviso: Bloque; fondoAviso: Phaser.GameObjects.Rectangle; titulo: Letras; ayuda: Letras; pods: Phaser.GameObjects.Graphics; etiqueta: Letras };
  private humoToques = 0;
  private humoLimpio = 0;
  private humoVisto = 0;
  private sinPistaVisto = false;
  private fusibleVisto = new Set<string>();
  private fusibleAnim?: { c: Phaser.GameObjects.Container; clave: string };
  private marcado = false;
  private leyenda!: Phaser.GameObjects.Container;
  private hayPestanas = false;
  /** La leyenda de colores solo tiene sentido con pestañas a la vista y sin guía ni tutorial encima. */
  private verLeyenda() { return this.hayPestanas && !this.guiaP && !this.tut?.activo; }
  /** La leyenda se explica UNA vez (6 s, o hasta tocarla); después solo vive tras el icono «?» (se recuerda en localStorage). */
  private leyendaHasta = 0;
  private leyendaLista = false;
  private ayudaLey!: Phaser.GameObjects.Container;
  private pintarLeyenda() {
    const base = this.verLeyenda();
    if (base && !this.leyendaLista) {
      this.leyendaLista = true;
      let vista = false;
      try { vista = localStorage.getItem("cs.leyenda") === "1"; localStorage.setItem("cs.leyenda", "1"); } catch { /* sin disco: se explica en cada sesión */ }
      if (!vista) this.leyendaHasta = Date.now() + 6000;
    }
    const abierta = base && Date.now() < this.leyendaHasta;
    this.leyenda.setVisible(abierta);
    this.ayudaLey.setVisible(base && !abierta);
    this.mejoraIconos.forEach((c) => c.setAlpha(abierta ? 0 : 1)); // la etiqueta «ESCUDO» tapaba la leyenda
    for (const [c, on] of [[this.leyenda, abierta], [this.ayudaLey, base && !abierta]] as const) c.each((o: Phaser.GameObjects.GameObject) => { if (o instanceof Phaser.GameObjects.Zone) o.input!.enabled = on; });
  }
  private aliasPerfil() { return ultimoAlias().trim() || this.net.estado.alias?.trim() || "Aprendiz"; }
  private rancio(z: ZonaView) { const k = this.probadas.get(this.clave()); return k !== undefined && !z.reparada && this.eleccion(z) !== k; }
  private vistasVivas(p: Pantalla) { const z = this.zonaActual(); return z && this.rancio(z) ? Object.fromEntries(Object.entries(p.vistas).filter(([k]) => Number(k) !== z.zona)) : p.vistas; }
  private medidas = 0;
  private vistasVistas = new Map<string, unknown>();
  private guiaClave = "";
  private salirB!: { marco: Phaser.GameObjects.GameObject; texto: Phaser.GameObjects.BitmapText; base: Phaser.GameObjects.Zone; si: Phaser.GameObjects.Zone; no: Phaser.GameObjects.Zone; panel: Phaser.GameObjects.GameObject[] };
  private salirPide = 0;
  private golpe = 48;
  private guia!: { caja: Bloque; esquema: Phaser.GameObjects.Container; saltar: BotonGuia; fin: BotonGuia[]; zonas: Phaser.GameObjects.Zone[]; resaltes: Phaser.GameObjects.NineSlice[]; chispa: Chispa;
    partida: { caja: Bloque } };
  private guiaP: { pasos: { titulo: string; texto: string; obj: Objetivo; cont: boolean }[]; i: number } | null = null;
  /** Velo del tutorial y de la guía (rectángulos que oscurecen y tragan toques fuera del foco), mano y su fantasma. */
  private veloR: Phaser.GameObjects.Zone[] = [];
  private veloG?: Phaser.GameObjects.Graphics;
  private veloClave = "";
  private mano!: Mano;
  private manoFant?: Phaser.GameObjects.Container;
  private manoClave = "";
  /** Instante en que un toque dentro del foco escondió la mano (0 = visible); vuelve a los 4 s sin progreso. */
  private manoOculta = 0;
  private saleBasico = false;
  /** Cuenta atrás visible en el botón que se lanza solo («Práctica 6», «Seguir 3») al final del tutorial; tocar cualquier botón la cancela. */
  private cuenta?: { t: Letras; base: string };
  private guiaVistos: string[] = [];
  private multi!: { prox: Letras };
  private apagado = false;
  private ui!: {
    escena: Bloque; panel: Bloque; estado: Letras; rival: Letras; salir: Phaser.GameObjects.Zone; reloj: Letras; contador: Phaser.GameObjects.Image;
    podT: Letras; llamas: Phaser.GameObjects.Sprite[]; mejorasT: Letras;
    pestanas: { cont: Phaser.GameObjects.Container; marco: Phaser.GameObjects.NineSlice; icono: Phaser.GameObjects.Image; marca: Phaser.GameObjects.Image; texto: Letras }[]; cola: Bloque; bahia: Phaser.GameObjects.Sprite;
    circuito: Bloque; carga: Phaser.GameObjects.Image[]; aguja: Phaser.GameObjects.Image; aviso: Letras; gavetaC: Bloque;
    opciones: { fondo: Phaser.GameObjects.NineSlice; zona: Phaser.GameObjects.Zone; icono: Phaser.GameObjects.Container; clave: string; texto: Letras; nombre: Letras; borde: Phaser.GameObjects.Graphics }[]; golpes: Phaser.GameObjects.Zone[];
    tarjeta: Bloque; cables: Phaser.GameObjects.Graphics; tablero: Tablero; tablero3: Tablero3; perilla: PerillaVista; fila: Bloque; etiquetas: Letras[];
    huecos: Phaser.GameObjects.Zone[];
    modos: { modo: ModoMedir; fondo: Phaser.GameObjects.NineSlice; icono: Phaser.GameObjects.Image; rotulo: Letras }[]; pasa: Phaser.GameObjects.Image; zonasMedir: Phaser.GameObjects.Zone[];
    flecha: Phaser.GameObjects.Sprite; resalteGaveta: Phaser.GameObjects.NineSlice; resalteCheck: Phaser.GameObjects.NineSlice;
    flechaPlaca: Phaser.GameObjects.Sprite;
    resalteRanura: Phaser.GameObjects.NineSlice;
    placaFondo: Phaser.GameObjects.Container;
  };

  constructor(private readonly net: Net) { super("Taller"); }

  private clave() { return `${this.net.estado.pod?.numero}-${this.zona}`; }
  private cablesZona() {
    const k = this.clave();
    if (!this.cables.has(k)) this.cables.set(k, []);
    return this.cables.get(k)!;
  }
  private puestasZona() {
    const k = this.clave();
    if (!this.puestas.has(k)) this.puestas.set(k, {});
    return this.puestas.get(k)!;
  }
  private eleccion(z: ZonaView): string | undefined {
    if (z.circuito === "placa3") return this.montajeZona().piezas.length ? codificar(this.montajeZona()) : undefined;
    if (!conPlaca(z.circuito)) return this.elegidas.get(this.clave());
    if (!todasPuestas(this.puestasZona())) return undefined; // placa incompleta: no se puede probar ni medir
    const m = montaje(this.cablesZona(), cargasPuestas(this.puestasZona()));
    return m && z.opciones.includes(m) ? m : undefined;
  }
  private falta(z: ZonaView): Falta {
    if (z.circuito === "placa3") return this.montajeZona().piezas.length ? null : "colocar";
    if (!conPlaca(z.circuito)) return this.eleccion(z) ? null : "elegir";
    return !todasPuestas(this.puestasZona()) ? "colocar" : this.eleccion(z) ? null : "cablear";
  }
  private avisar(texto: string) {
    if (this.tut?.activo && (texto === actual(this.tut).texto || texto === actual(this.tut).ayuda)) return void this.chispa.animar(); // Chispa ya lo dice: no se repite abajo
    this.avisoLocal = { texto, hasta: Date.now() + 2600 };
  }
  private limpiarMedida() { this.lectura = this.leida = this.midiendo = undefined; this.puntasG?.clear(); }
  /** Lo que dura esta medición: la Medida del árbitro (con su seq) manda; antes de que llegue, el coste previsto. */
  private durMedir(p: Pantalla, m: Midiendo) { return (p.medida?.seq === m.seq ? p.medida.medirMs : undefined) ?? m.ms ?? medirMs(this.net.mejoras); }
  private medir(punto: string) {
    const z = this.zonaActual(), modo = this.modo;
    if (!z || !modo) return;
    if (modoBloqueado(z.circuito, modo, this.tensionLibre())) { this.modo = null; this.pintar(this.net.estado); return this.avisar(TM.soloContinuidad); }
    if (this.midiendo) return this.avisar(AYUDA_USO.sigue); // misma regla que el árbitro («el multímetro sigue midiendo»); la animación sigue sin reiniciarse
    if (esDiagnostico(z.circuito)) { // no se pone pieza: se mide el circuito armado, con 3 medidas por zona
      if (this.quedanDiag(z) <= 0) return this.avisar("Sin medidas: marca la pieza.");
      this.lectura = undefined;
      this.midiendo = { seq: this.net.medir(z.zona, "ninguna", modo, punto), desde: ahoraJuego(), punto };
      return;
    }
    const puesta = this.eleccion(z);
    // Continuidad: sin tensión y con la pieza fuera (placa de cables y protoboard miden con su montaje). Cadena: el hueco no puede llevar repuesto.
    const aislar = modo === "continuidad" && !conPlaca(z.circuito) && z.circuito !== "placa3";
    if (aislar && puesta && (z.circuito !== "cadena" || punto === `t${puesta[0]}`)) return this.avisar(TM.quitaPieza); // el árbitro también lo rechaza, pero sin ir a la red
    const fuera = aislar && z.circuito !== "cadena";
    const pieza = fuera ? (punto === "pieza" ? this.retiradas.get(this.clave()) : undefined) ?? "ninguna"
      : puesta ?? (z.circuito === "cadena" ? "ninguna" : z.circuito === "placa3" ? "|" : undefined); // placa experta vacía: se mide igual // cadena: sin repuesto puesto se mide la cadena tal cual
    if (!pieza) return this.avisar(conPlaca(z.circuito) ? TM.sinMontaje : TM.sinEleccion);
    this.lectura = undefined;
    const p = this.net.estado, ms = p.proxMedir?.[z.zona] ?? p.medirBase;
    this.midiendo = { seq: this.net.medir(z.zona, pieza, modo, punto, fuera), desde: ahoraJuego(), punto, ...(ms !== undefined && { ms }) };
  }


  private pintarPuntas(p: Pantalla, z: ZonaView | undefined, ahora: number, juego: number) {
    const m = this.midiendo, g = this.puntasG, u = this.ui;
    if (!m || !z || !this.modo) return void g.clear();
    if (humoVisible(p, juego, this.humoLimpio)) this.cancelada = m.seq; 
    const ml = p.medida?.seq === m.seq ? p.medida : undefined;
    if (this.cancelada === m.seq) { g.clear(); return void (this.modo === "tension" && u.aguja.setVisible(true).setAngle(Math.sin(ahora / 90) * 50)); }
    const dy = u.fila.y, placa = conPlaca(z.circuito), origen = u.tablero.c, p3 = z.circuito === "placa3" ? u.tablero3.puntasPanel() : null;
    if (z.circuito === "placa3" && !p3) return void g.clear();
    const k = placa ? cargasPuestas(this.puestasZona()).find((c) => c.punto === m.punto) : undefined;
    const { rojo, negro } = puntosMedida({ circuito: z.circuito, punto: m.punto, modo: this.modo, cadenaN: z.cadena?.length, rama: z.rama, bornes: this.montajeBornes, cargas: cargas(z.circuito), placa: p3 ?? (k ? extremosPlaca(k.a, k.b, origen) : null) });
    const f = dibujarPuntas(g, { transcurrido: juego - m.desde, medirMs: this.durMedir(p, m), reducido: REDUCIDO, rojo, negro, jackRojo: { x: JACK.rojo.x, y: JACK.rojo.y + dy }, jackNegro: { x: JACK.negro.x, y: JACK.negro.y + dy } });
    if (f.fase === "fin") return;
    const objetivo = !ml ? null : ml.modo !== "tension" ? (ml.pasa ? 50 : -50) : ml.dial && this.juzgaMedida(z) ? ANGULO_LUZ[LUZ_DIAL[ml.dial]]! : anguloTension(ml.fraccion ?? 0);
    if (this.modo === "tension" || ml) u.aguja.setVisible(true).setAngle(agujaEn(f.fase, f.t, objetivo, ahora));
    if (ml && f.fase === "contacto" && f.t > 0.3 && ml.modo === "continuidad" && ml.pasa && this.sono !== m.seq) { this.sono = m.seq; sonar("beep"); } // continuidad que pasa: pitido corto
    u.aguja.clearTint();
  }

  /** ¿La medida de tensión juzga una pieza del jugador? En Diagnóstico, la placa experta o la cadena sin repuesto no hay ninguna. */
  private juzgaMedida(z: ZonaView | undefined): boolean {
    return !!z && !esDiagnostico(z.circuito) && z.circuito !== "placa3" && !(z.circuito === "cadena" && !this.elegidas.get(this.clave()));
  }
  /**
   * La aguja en color dice si la pieza va, así que probar todas «gratis» regalaba el dominio. Medir UNA que no va es explorar;
   * desde la segunda distinta en la misma zona baja estrellas (no puntos ni tiempo; nunca en el tutorial).
   */
  private cobrarTanteo(z: ZonaView | undefined) {
    const luz = this.leida?.luz, pieza = z && this.eleccion(z);
    if (!z || !pieza || !luz || luz === "verde" || this.tut?.activo) return;
    const clave = this.clave(), malas = this.malas.get(clave) ?? new Set<string>();
    if (malas.has(pieza)) return;
    this.malas.set(clave, malas.add(pieza));
    if (malas.size < 2) return;
    this.net.dominio = anotarTanteo(this.net.dominio, z.circuito);
    if (malas.size === 2) this.anunciar("Probar sin pensar baja estrellas");
  }
  private malas = new Map<string, Set<string>>();
  /** La primera vez que pone una resistencia sin número: de dónde sale su valor. */
  private ensenarColores() {
    const z = this.zonaActual();
    if (!z || !AJUSTES_GAVETA.ocultarValor || !esResistencia(z.circuito) || this.tut?.activo || this.guiaP) return;
    try { if (localStorage.getItem("cs.colores")) return; localStorage.setItem("cs.colores", "1"); } catch { return; }
    const t = "Como en la vida real, no trae número: tienes que leer sus colores con el botón TABLA.";
    this.chispaHasta = Date.now() + duracionNotif(t);
    this.chispa.decir(t, 1);
  }
  private brilloHasta = 0;
  private medirPieza(punto: string) {
    const z = this.zonaActual();
    if (!z || conPlaca(z.circuito) || !this.modo) return;
    if (z.circuito === "invertido" && punto === "pieza") return this.avisar("Eso es la resistencia. Toca el LED, a la derecha."); // el centro solo muestra cómo queda el LED
    this.medir(punto);
  }
  private devolver() {
    const z = this.zonaActual(), k = this.clave();
    if (!z || z.reparada || !this.elegidas.has(k)) return;
    sonar("clic");
    this.retiradas.set(k, this.elegidas.get(k)!);
    this.elegidas.delete(k); this.limpiarMedida();
    this.pintar(this.net.estado);
  }
  /** Diagnóstico: tocar una pieza la elige para MARCAR (CHECK confirma) y, con el multímetro encendido, además la mide. */
  private tocarDiag(k: number) {
    const elegida = `marcar:${k}`;
    if (this.elegidas.get(this.clave()) !== elegida) { sonar("elegir"); this.elegidas.set(this.clave(), elegida); }
    const z = this.zonaActual();
    if (this.modo && z && !this.midiendo) {
      const ya = this.medidasDiag.get(`${this.clave()}|t${k}|${this.modo}`);
      if (ya) { this.limpiarMedida(); this.avisar(`Esa ya la mediste: ${ya}. No gasta otra medida.`); }
      else if (this.quedanDiag(z) <= 0) { this.limpiarMedida(); this.avisar("Sin medidas: esa pieza no la mediste."); }
      else this.medir(`t${k}`);
    } else if (this.modo) this.medir(`t${k}`); // aún midiendo: medir() ya avisa
    this.pintar(this.net.estado);
  }
  /** Cadena: hueco (1..n) que el multímetro dijo que no pasa y aún no se ha reemplazado; null si no hay o no es cadena. */
  private muertaLocalizada(): number | null {
    const z = this.zonaActual();
    if (z?.circuito !== "cadena" || z.reparada) return null;
    const k = Number(this.elegidas.get(this.clave())?.[0]) || 0;
    for (let i = 1; i <= z.cadena!.length; i++) if (i !== k && this.tramos.get(`${this.clave()}|t${i}`) === false) return i;
    return null;
  }
  /** Diagnóstico: lectura corta de cada pieza medida («No pasa», «220 Ω», «4,5 V») por "pod-zona|tK", y medidas que quedan por "pod-zona". */
  private lecturasDiag = new Map<string, string>();
  /** Lo que dio cada «pod-zona|tK|modo»: repetirlo no gasta otra medida. */
  private medidasDiag = new Map<string, string>();
  private restantesDiag = new Map<string, number>();
  private quedanDiag(z: ZonaView) { return Math.min(this.restantesDiag.get(this.clave()) ?? PRESUPUESTO_MEDIDAS, z.medidasRestantes ?? PRESUPUESTO_MEDIDAS); }
  /** Diagnóstico: alguna medida ya delató una pieza (no pasa, o lee otros Ω que su rótulo). Solo para el tutorial. */
  private diagDelata(z: ZonaView) { return this.sospechosa(z) !== null; }
  /** Pieza (1..n) cuya medida salió rara; null si ninguna medida delata todavía. */
  private sospechosa(z: ZonaView): number | null {
    const i = z.cadena!.findIndex((tipo, k) => { const l = this.lecturasDiag.get(`${this.clave()}|t${k + 1}`); return l === "No pasa" || (!!l && tipo.startsWith("r") && l.endsWith("Ω") && l !== `${tipo.slice(1)} Ω`); });
    return i < 0 ? null : i + 1;
  }
  /** Tensión en la cadena: libre en multijugador y desde el nivel 2. */
  private tensionLibre() { return this.net.enLinea || (this.net.estado.pod?.nivel ?? 1) >= 2; }
  /** Pieza elegida del circuito; el fusible de nivel 2 escala con sus amperios y, tras «poco» (se fundió), se ve más grande, oscuro y con el hilo roto. */
  private fusiblePuesto(z: ZonaView, elegida: string | undefined, v: { aguja: string | null } | undefined, pieza: string, y = 34) {
    if (z.circuito !== "fusible" || !elegida) return [img(this, 180, y, pieza).setOrigin(0.5)];
    const fundido = v?.aguja === "poco", k = (kFusible(elegida) + 1) * (fundido ? 2 : 1); // fundido: el doble, que se note en su sitio
    return [img(this, 180, 34, fundido ? fusibleFundido(elegida) : pieza, k).setOrigin(0.5)];
  }
  /**
   * Regla del fusible, bajo el cable de abajo: recta con dos marcas, NORMAL (verde) y FALLA (rojo), la franja entre ambas sombreada
   * neutra (no señala ninguna opción) y la frase fija. Con motor (nivel 3) se añade lo que enseña el mini-tutorial: el T tolera el arranque.
   */
  private rotuloFusible(t: string) {
    const [normal = "", falla = ""] = t.split(" · "), XN = 150, XF = 290, Y = 143;
    const g = this.add.graphics();
    g.fillStyle(PALETA.pizarra, 1).fillRect(96, Y - 1, 252, 2); // la recta
    g.fillStyle(PALETA.niebla, 0.35).fillRect(XN, Y - 4, XF - XN, 8); // entre ambas marcas
    g.fillStyle(PALETA.salvia, 1).fillRect(XN - 1, Y - 5, 3, 10).fillStyle(PALETA.coral, 1).fillRect(XF - 1, Y - 5, 3, 10);
    return [g, letras(this, XN, 121, normal.toUpperCase(), 2, PALETA.salvia).setOrigin(0.5, 0), letras(this, XF, 121, falla.toUpperCase(), 2, ALERTA).setOrigin(0.5, 0)]; // la frase «elige MAYOR que normal y MENOR que la falla» ya la dice el globo de Chispa: bajo la placa quedaba tras la gaveta
  }
  private zonaActual() {
    const zonas = this.net.estado.pod?.zonas ?? [];
    return zonas.find((x) => x.zona === this.zona) ?? zonas[0];
  }

  preload() { cargarArte(this); }

  create() {
    this.salirPide = 0;
    window.clearTimeout(this.timerSalirBasico);
    const net = this.net, an = false; 
    const { width, height } = this.scale.gameSize;
    this.scale.setGameSize(an ? 1440 : 360, an ? 900 : 800);
    const antes = document.body.style.background;
    document.body.style.background = `#1e1838 url(arte/taller/fondo_taller.png) repeat-x center / auto 100%`;
    document.body.style.imageRendering = "pixelated";
    this.events.once("shutdown", () => { window.clearTimeout(this.timerSalirBasico); this.scale.setGameSize(width, height); document.body.style.background = antes; document.body.style.imageRendering = ""; });
    this.cameras.main.setRoundPixels(true);
    img(this, 0, 0, an ? "fondo_taller_ancho" : "fondo_taller").setOrigin(0);
    img(this, 0, 0, an ? "hud_barra_ancho" : "hud_barra").setOrigin(0);
    const relojT = letras(this, 36, 12, "", 2).setVisible(false); // 26-nov: el reloj de partida (12 min) no se muestra; el árbitro lo sigue aplicando
    this.barraPod = this.add.graphics();
    const estado = letras(this, 8, 12, "", 2);
    this.crearCarriles();
    const contador = img(this, an ? 1440 - 70 : 296, 20, "contador_pods_0", 2);
    this.podsT = letras(this, contador.x, 12, "", 2).setOrigin(0.5, 0); // práctica sin fin: «Pods: N» sin «/5»
    this.iconoRival = img(this, 22, 52, "icono_rival", 2);
    this.yoT = letras(this, 36, 44, "", 2, COLOR_TU);
    const rival = letras(this, 36, 44, "", 2, PALETA.marfil);
    this.vidas = Array.from({ length: QUEMADAS_OLEADAS }, (_, i) => img(this, 150 + i * 24, 52, "corazon", 1.5).setVisible(false)); // práctica sin fin: 3 vidas = 3 quemadas
    
    const salir = toque(this, 180, 58, 360, 28, () => { if (net.estado.practica) void net.salir(); });
    
    const sx = an ? 1440 - 70 : 340;
   
    const pedir = (v: boolean) => { this.salirPide = v ? Date.now() + 4000 : 0; this.pintarSalir(net.estado); };
    
    const D = 1100, confirma = [this.add.rectangle(253, 52, 206, 44, PALETA.noche, 1).setStrokeStyle(2, PALETA.ambar).setDepth(D), letras(this, 202, 52, "¿Salir?", 2).setOrigin(0.5).setDepth(D + 1),
      marco(this, 272, 52, "boton_secundario", 48, 30, 2).setDepth(D + 1), letras(this, 272, 52, "SÍ", 2).setOrigin(0.5).setDepth(D + 2),
      marco(this, 332, 52, "boton_secundario", 48, 30, 2).setDepth(D + 1), letras(this, 332, 52, "NO", 2).setOrigin(0.5).setDepth(D + 2)];
    const alto = (z: Phaser.GameObjects.Zone) => z.setDepth(D + 3);
    this.salirB = { marco: marco(this, sx, 52, "boton_secundario", 28, 28, 2), texto: letras(this, sx, 52, "X", 1.5).setOrigin(0.5),
      base: toque(this, sx, 52, 44, 44, () => { if (net.estado.practica) void net.salir(); else pedir(true); }),
      si: alto(toque(this, 272, 52, 48, 44, () => void net.abandonar())), no: alto(toque(this, 332, 52, 48, 44, () => pedir(false))), panel: confirma };

   
    const escena = this.add.container(an ? 200 : 0, an ? 290 : 72);
    // Pestañas de zona: solo las del pod (2 o más), nombradas por su mecánica; la zona va en el dato «zona» del contenedor (pintar).
    const pestanas = [0, 1, 2, 3].map(() => {
      const marcoP = marco(this, 0, 0, "boton_secundario", 84, 48, 4).setInteractive({ useHandCursor: true });
      const icono = this.add.image(0, -8, "led_rojo_encendido").setScale(2), marca = this.add.image(32, -17, "icono_pasa").setScale(2).setVisible(false);
      const texto = letras(this, 0, 15, "", 1.5).setOrigin(0.5);
      const alerta = trianguloAlerta(this, 32, -14, 8).setVisible(false);
      const cont = this.add.container(0, 30, [marcoP, icono, texto, marca, alerta]).setVisible(false).setData("alerta", alerta);
      marcoP.on("pointerdown", () => {
        const z = cont.getData("zona") as number | undefined;
        if (z != null && z !== this.zona) { this.zona = z; if (!this.tut?.activo && !this.guiaP) this.chispa.callar(); /* tapaba las pestañas */ this.limpiarMedida(); net.limpiarAviso(); this.pintar(net.estado); }
      });
      return { cont, marco: marcoP, icono, marca, texto };
    });
    const colaC = this.add.container(0, 0);
    this.colaNaves = new Map(); 
    const bahia = anim(this, 180, BAHIA_Y, "bahia_ocupada");
    const podT = letras(this, 12, 274 - SUBE, "", 2, GRIS);
    const llamas = Array.from({ length: MAX_LLAMAS }, (_, i) => anim(this, 150 + i * 26, 282 - SUBE, "llama_turbo_cian", 2).setAlpha(0.35));
    const mejorasT = letras(this, 72, 252 - SUBE, "", 2, PISTA); // a la derecha de «BONO» (x 6-54)
    // Sobre las rayas de la plataforma no se leía: va en una caja oscura.
    const leyendaT = letras(this, 0, 0, LEYENDA_ZONAS, 1.5, GRIS).setOrigin(0.5);
    const leyenda = this.leyenda = this.add.container(160, 314 - SUBE, [this.add.rectangle(0, 0, leyendaT.width + 16, leyendaT.height + 10, PALETA.noche, 0.96).setStrokeStyle(1, PALETA.pizarra), leyendaT]);
    // Icono «?» que reabre la leyenda (la caja ya no se queda fija); tocar la caja la cierra.
    leyenda.add(toque(this, 0, 0, leyendaT.width + 16, 44, () => { this.leyendaHasta = 0; }));
    this.ayudaLey = this.add.container(296, 314 - SUBE, [marco(this, 0, 0, "boton_secundario", 24, 24), letras(this, 0, 0, "?", 2).setOrigin(0.5), toque(this, 0, 0, 44, 44, () => { this.leyendaHasta = Date.now() + 6000; this.pintarLeyenda(); })]).setVisible(false);
    escena.add([...pestanas.map((t) => t.cont), colaC, bahia, podT, mejorasT, ...llamas, leyenda, this.ayudaLey]);
    (Object.keys(MEJORAS) as Mejora[]).forEach((m, i) => { const c = this.iconoMejora(m, 30 + i * 56, MEJORA_Y).setVisible(false).setDepth(5); this.mejoraIconos.set(m, c); }); // sobre las rayas de la plataforma, a la izquierda: ya no tapan la nave (la x se reparte en pintar)
    this.rivalCasillas = this.add.graphics();
    this.fx = { nave: this.add.graphics().setDepth(6), util: this.add.graphics().setDepth(21), rival: this.add.graphics().setDepth(21), x2: letras(this, 0, 0, "X2", 3, PISTA).setOrigin(0.5).setDropShadow(2, 2, OSCURO, 1).setDepth(7).setVisible(false),
      trozos: Array.from({ length: 10 }, () => this.add.rectangle(0, 0, 8, 8, 0xc9ffd6).setDepth(7).setVisible(false)), clave: "", t: 0, escudo: false, desp: 0 }; 
    this.chispa = crearChispa(this, 30, CHISPA_Y, 1.5, "normal", { blanco: true });
    this.chispa.cont.setDepth(20);
    this.marcoPista = this.add.graphics().setDepth(30);
    const flechaS = anim(this, 0, 0, "flecha_guia", 2), chispitas = [0, 1, 2].map((i) => this.add.rectangle(0, 0, 6 - i, 6 - i, PISTA).setAlpha(0));
    this.senalTag = this.add.container(0, 0, [this.add.rectangle(0, 0, 150, 20, OSCURO, 0.92).setStrokeStyle(2, PISTA), letras(this, 0, 0, AYUDA_USO.senal, 1.5, PISTA).setOrigin(0.5)]).setVisible(false);
    this.senal = { c: this.add.container(0, 0, [...chispitas, flechaS, this.senalTag]).setDepth(895).setVisible(false), flecha: flechaS, chispitas, clave: "" };
    // Rayos de la racha (3 despachos seguidos sin fallar = bono de enfriamiento reducido), justo bajo Chispa.
    this.rayos = { g: this.add.graphics().setDepth(5), bono: letras(this, 60, 308 - SUBE, "BONO", 2, PISTA).setOrigin(0, 0.5).setDepth(5).setVisible(false) }; // a la derecha de los rayos: debajo va Chispa

    const panel = this.add.container(an ? 840 : 0, an ? 290 : PANEL_Y);
    const cables = this.add.graphics();
    this.dibujarCables = (hueco, pb) => { // cable roto sin empalmar: el hilo rojo se interrumpe bajo la pieza del centro
      this.cableRoto = hueco;
      cables.clear();
      if (pb) { // resistencia: puentes y patas metidos en los huecos de la protoboard
        pintarTramos(cables, cablesPB(pb.cargas));
        for (const [de, a] of [[PB.izq, 156], [PB.der, 204]] as const) {
          if (pb.puesta) cables.lineStyle(5, PALETA.noche).lineBetween(de, PB.y, a, PB.y).lineStyle(3, 0xc9c9d4).lineBetween(de, PB.y, a, PB.y);
          cables.fillStyle(PALETA.noche).fillCircle(de, PB.y, 5).lineStyle(2, PISTA).strokeCircle(de, PB.y, 6); // los dos huecos donde va la resistencia
        }
        return;
      }
      if (hueco) { cable(cables, PALETA.coral, [50, 50], [50, 34], [140, 34]); cable(cables, PALETA.coral, [220, 34], [310, 34], [310, 44]); }
      else cable(cables, PALETA.coral, [50, 50], [50, 34], [310, 34], [310, 44]);
      cable(cables, PALETA.azul, [50, 102], [50, 118], [310, 118], [310, 108]);
    };
    this.dibujarCables(false);
    const circuito = this.add.container(0, 0);
    const placaFondo = this.add.container(0, 0, [this.add.image(0, 0, "protoboard").setOrigin(0), letras(this, 180, 2, "PANEL DE SERVICIO", 2, PALETA.niebla).setOrigin(0.5, 0)]);
    this.vivoG = this.add.graphics();
    this.vivoChispas = Array.from({ length: 8 }, () => this.add.rectangle(0, 0, 8, 8, PALETA.ambarClaro).setVisible(false)); // 8 objetos reutilizados, sobre la pieza
    const carga = [0, 1].map(() => img(this, 310, 76, "led_rojo_apagado").setOrigin(0.5));
    const medidor = img(this, 180, 178, "medidor_fondo", 2).setOrigin(0.5);
    const aguja = img(this, 180, medidor.y - 22 + 40, "medidor_aguja", 2).setVisible(false);
    const pasa = img(this, 180, 172, "icono_pasa", 3).setOrigin(0.5).setVisible(false);
    const etiquetas = [letras(this, 136, 182, "", 2, GRIS).setOrigin(1, 0.5), letras(this, 180, 146, "", 2, GRIS).setOrigin(0.5), letras(this, 224, 182, "", 2, GRIS).setOrigin(0, 0.5)];
    const modos = (["tension", "continuidad"] as const).map((modo, i) => {
      const x = i ? 322 : 38;
      const fondo = marco(this, x, 174, "boton_secundario", 74, 60).setInteractive({ useHandCursor: true }).on("pointerdown", () => {
        if (modoBloqueado(this.zonaActual()?.circuito, modo, this.tensionLibre())) return this.avisar(TM.soloContinuidad);
        this.modo = this.modo === modo ? null : modo;
        this.limpiarMedida();
        this.pintar(net.estado);
      });
      const rotulo = letras(this, x, 188, i ? "Conti-\nnuidad" : TM.tension, 1.25, GRIS).setOrigin(0.5).setCenterAlign(); // dentro del botón: arriba ocupaba demasiado
      return { modo, fondo, icono: img(this, x, 157, `multimetro_modo_${modo}`, 2).setOrigin(0.5), rotulo };
    });
    // Carcasa del multímetro (cuerpo oscuro con borde amarillo) y sus dos jacks: roja (+) y negra (COM), de donde salen las puntas.
    const cuerpo = this.add.graphics();
    cuerpo.fillStyle(PALETA.noche, 1).fillRoundedRect(80, 132, 200, 72, 10).lineStyle(2, PALETA.ambar, 1).strokeRoundedRect(80, 132, 200, 72, 10);
    for (const [j, color] of [[JACK.rojo, PALETA.coral], [JACK.negro, PALETA.noche]] as const) cuerpo.fillStyle(color, 1).fillCircle(j.x, j.y, 6).lineStyle(2, PALETA.marfil, 1).strokeCircle(j.x, j.y, 6);
    const jacks = [letras(this, JACK.rojo.x + 10, JACK.rojo.y, "+", 1.5, PALETA.coral).setOrigin(0, 0.5), letras(this, JACK.negro.x + 5, JACK.negro.y, "COM", 1, PALETA.marfil).setOrigin(0, 0.5)];
    const prox = letras(this, 190, 140, "", 1.5, PALETA.ambar).setOrigin(0.5); // coste de la próxima medida (solo en competitivo, si crece)
    const fila = this.add.container(0, 0, [cuerpo, medidor, aguja, pasa, ...etiquetas, ...jacks, prox, ...modos.flatMap((m) => [m.fondo, m.icono, m.rotulo])]);
    this.puntasG = this.add.graphics(); 
    this.multi = { prox }; // sin rótulo «Toca TENSIÓN…» en reposo: contradecía al aviso de abajo (los modos parpadean)
    // Fuera de la placa se mide tocando la pieza de la gaveta o la carga del dibujo.
    // La pieza puesta no usa pointerdown: se arrastra fuera del hueco (o se toca) para devolverla, y con el multímetro encendido el toque mide.
    const medirToque = (x: number, y: number, w: number, h: number, punto: (ly: number) => string, propio = false) => {
      const zona = this.add.zone(x, y, w, h).setInteractive();
      if (!propio) zona.on("pointerdown", (_p: unknown, _lx: number, ly: number) => { if (this.modo) this.medirPieza(punto(ly)); });
      return zona;
    };
    const zonasMedir = [
      medirToque(180, 44, 120, 84, () => "pieza", true),
      medirToque(310, 76, 72, 110, (ly) => (this.zonaActual()?.circuito === "cabina" && ly > 55 ? "carga2" : "carga1")),
    ];
    const huecos = [0, 1, 2, 3, 4].map(() => this.add.zone(0, 0, 58, 76).setInteractive({ useHandCursor: true }));
    const tablero = new Tablero(this, 30, -28 + PLACA_DY, {
      cambio: (c) => { sonar("cable"); this.cables.set(this.clave(), c); this.limpiarMedida(); this.avisoLocal = undefined; this.net.limpiarAviso(); this.pintar(net.estado); },
      poner: (pz) => { sonar("pieza"); this.puestas.set(this.clave(), pz); this.limpiarMedida(); this.avisoLocal = undefined; this.net.limpiarAviso(); this.pintar(net.estado); },
      aviso: (t) => this.avisar(t),
      medir: () => (this.modo ? (punto) => this.medir(punto) : null),
      bloqueado: () => !!this.zonaActual()?.reparada,
    });
    const tablero3 = new Tablero3(this, X0, 2 + P3_DY, {
      cambio: (m) => { sonar("pieza"); this.montajes.set(this.clave(), m); this.limpiarMedida(); this.avisoLocal = undefined; this.net.limpiarAviso(); this.pintar(net.estado); },
      aviso: (t) => this.avisar(t),
      medir: () => (this.modo ? (punto) => this.medir(punto) : null),
      bloqueado: () => !!this.zonaActual()?.reparada,
      humo: () => { if (!this.humoVisto) return Date.now() < this.humoRecien; this.tocarHumo(); return true; },
      quemo: (texto) => { sonar("quemada"); if (!silenciado()) navigator.vibrate?.(60); this.avisoLocal = { texto, hasta: Date.now() + 7000 }; },
      gaveta: (g) => { sonar("clic"); if (g !== "medir") this.modo = null; this.limpiarMedida(); this.pintar(net.estado); },
      predice: () => net.estado.practica && !net.tutorial && !this.tut?.activo,
      predijo: (acerto, vale, amps) => { sonar("clic"); if (acerto && vale) this.net.extra += PUNTOS_PREDICCION; this.flotar(textoPrediccion(acerto, vale, amps)); this.pintar(net.estado); },
    });
    const perilla = new PerillaVista(this, {
      estado: () => { const z = this.zonaActual(); return z && esPerilla(z.circuito) ? { clave: this.clave(), volts: z.volts, reparada: z.reparada, quemado: !!this.vistasVivas(this.net.estado)[z.zona]?.quemado, espera: this.net.estado.esperaHasta > ahoraJuego() } : null; },
      enviar: (paso) => this.probarPerilla(paso),
    });
    const aviso = letras(this, 180, AVISO_Y, "", 2).setOrigin(0.5, 0).setCenterAlign().setMaxWidth(340); // bajo el multímetro, sobre CHECK
    // Hasta 4 botones (el modo demo ofrece las 4 resistencias); pintar() los reparte según cuántas opciones haya.
    // Cada pieza se ARRASTRA hasta la ranura del circuito (resaltada); un toque la pone directo (accesibilidad).
    const resalteRanura = marco(this, RANURA.x, RANURA.y, "recuadro_resaltado", RANURA.w, RANURA.h).setVisible(false);
    const enRanura = (p: Toque) => { const v = panel.getWorldTransformMatrix().applyInverse(p.worldX, p.worldY); return dentro(generosa(this.ranura), v.x, v.y); };
    const huecoEn = (p: Toque): number | null => {
      const z = this.zonaActual();
      if (z?.circuito !== "cadena") return null;
      const v = panel.getWorldTransformMatrix().applyInverse(p.worldX, p.worldY); // el hueco más cercano dentro del área generosa
      let k = -1, mejor = Infinity;
      huecosCadena(z.cadena!.length).forEach((h, i) => { const dd = Math.hypot(h.x - v.x, h.y - v.y); if (dentro(generosa(h), v.x, v.y) && dd < mejor) { k = i; mejor = dd; } });
      return k < 0 ? null : k + 1;
    };
    const fantasmaPuesta = () => { const z = this.zonaActual()!; return this.fantasma(z.circuito, this.eleccion(z) ?? this.retiradas.get(this.clave()) ?? z.opciones[0]!); };
    const quitable = (hueco?: number) => () => {
      const z = this.zonaActual();
      return !!z && !z.reparada && !conPlaca(z.circuito) && !!this.elegidas.get(this.clave()) && (hueco ? z.circuito === "cadena" && Number(this.elegidas.get(this.clave())![0]) === hueco : z.circuito !== "cadena");
    };
    // Coloca la pieza `o` (cadena: en el hueco `hueco`). Sirve al soltar un arrastre y al «tocar pieza, tocar hueco».
    const elegir = (o: string, hueco?: number) => {
      const jugada = hueco ? `${hueco}:${o}` : o; // cadena: «hueco:repuesto»
      const no = permite(this.tut, { arrastrar: o }, this.estTut());
      if (no) { this.avisar(no); return false; }
      if (hueco && this.tut?.activo && this.muertaLocalizada() !== hueco && this.elegidas.get(this.clave())?.[0] !== String(hueco)) { this.avisar("Suéltalo en la pieza roja con «?»"); return false; }
      // soltar = SOLO colocar: se puede cambiar de pieza y medir con el multímetro cuantas veces se quiera; el test (y su coste) va con CHECK
      sonar("elegir");
      if (this.elegidas.get(this.clave()) !== jugada) this.limpiarMedida();
      this.elegidas.set(this.clave(), jugada);
      if (this.brilloHasta > Date.now()) { this.chispa.callar(); this.chispaHasta = this.brilloHasta = 0; } // hablaba de la pieza anterior
      this.avisoLocal = undefined;
      this.ensenarColores();
      if (hueco && this.tramos.delete(`${this.clave()}|t${hueco}`)) this.avisar("Repuesto puesto. Ahora pulsa CHECK."); // la marca era de la pieza vieja
      this.retiradas.delete(this.clave());
      this.sel = null;
      this.pintar(net.estado);
      if (this.tut?.activo) { // reto del tutorial: una pieza errada orienta; tras dos, Chispa dice cuál es
        const paso = actual(this.tut), fallos = this.fallosReto() + 1, pista = pistaReto(paso, o, this.zonaActual()?.circuito ?? "led", fallos);
        if (pista) { this.reto = { paso: this.tut.i, fallos }; if (pista !== paso.ayuda) this.avisoLocal = { texto: `${pista} Cambia la pieza.`, hasta: Date.now() + 9000 }; /* CHECK espera la correcta: se deja leer */ this.pintarGuia(conPlaca(this.zonaActual()?.circuito ?? "led")); }
      }
      return true;
    };
    arrastrable(this, zonasMedir[0]!, {
      puede: () => !!this.sel || quitable()() || (this.modo === "continuidad" && !conPlaca(this.zonaActual()?.circuito ?? "led") && this.zonaActual()?.circuito !== "cadena" && this.zonaActual()?.circuito !== "placa3" && !this.zonaActual()?.reparada),
      fantasma: fantasmaPuesta, sobre: (p) => void resalteRanura.setVisible(!!p && !!this.elegidas.get(this.clave())).setAlpha(p && enRanura(p) ? 1 : 0.45),
      soltar: (p) => { if (enRanura(p)) return false; this.devolver(); return true; },
      tocar: () => { if (this.sel) elegir(this.sel); else if (this.modo === "continuidad" && this.elegidas.get(this.clave())) { this.devolver(); this.avisar(TM.quitada); } else if (this.modo) this.medirPieza("pieza"); else this.devolver(); },
    });
    const diagAbierta = () => { const z = this.zonaActual(); return !!z && esDiagnostico(z.circuito) && !z.reparada; };
    huecos.forEach((h, i) => arrastrable(this, h, {
      puede: () => diagAbierta() || quitable(i + 1)() || !!this.sel || (!!this.modo && this.zonaActual()?.circuito === "cadena" && !this.zonaActual()?.reparada), fantasma: fantasmaPuesta, sobre: () => undefined,
      soltar: (p) => { if (diagAbierta() || huecoEn(p) === i + 1 || !this.elegidas.get(this.clave())) return false; this.devolver(); return true; },
      tocar: () => {
        if (diagAbierta()) return this.tocarDiag(i + 1);
        const z = this.zonaActual();
        if (z?.circuito !== "cadena" || z.reparada) return;
        if (this.sel) return void elegir(this.sel, i + 1);
        const aqui = this.elegidas.get(this.clave())?.[0] === String(i + 1);
        if (this.modo === "continuidad" && aqui) { this.devolver(); this.avisar(TM.quitada); } // el repuesto de ese hueco se quita para medirlo
        else if (this.modo) this.medir(`t${i + 1}`); else if (aqui) this.devolver(); else this.avisar(TM.ayuda);
      },
    }));
    const opciones = [0, 1, 2, 3].map((i) => {
      const fondo = marco(this, 0, GY, "boton_secundario", 104, GH);
      const zona = this.add.zone(0, GY, 104, GH).setInteractive({ useHandCursor: true }); // área táctil aparte: crece con ajustarGolpes()
      const pieza = () => { const z = this.zonaActual(); return z && !z.reparada ? z.opciones[i] : undefined; };
      arrastrable(this, zona, {
        puede: () => !!pieza(),
        fantasma: () => this.fantasma(this.zonaActual()!.circuito, pieza()!),
        sobre: (p) => {
          const z = this.zonaActual();
          if (z?.circuito !== "cadena") return void resalteRanura.setVisible(!!p).setAlpha(p && enRanura(p) ? 1 : 0.45);
          const k = p && huecoEn(p), h = k ? huecosCadena(z.cadena!.length)[k - 1]! : null; // resalta la pieza sobre la que se suelta
          resalteRanura.setVisible(!!h);
          if (h) resalteRanura.setPosition(h.x, h.y).setSize(h.w, h.h).setAlpha(1);
        },
        soltar: (p) => {
          const o = pieza();
          if (!o) return false;
          if (this.zonaActual()?.circuito !== "cadena") return enRanura(p) && elegir(o);
          const k = huecoEn(p);
          return k !== null && elegir(o, k);
        },
        tocar: () => { // tocar la pieza la elige (resaltada con el hueco); tocar el hueco la coloca; otro toque en ella la suelta
          const o = pieza();
          if (!o) return;
          if (this.tut?.id !== "basico") return void (this.zonaActual()?.circuito === "cadena" ? this.avisar("Arrastra el repuesto a una pieza de la cadena.") : elegir(o)); // fuera de «Primeros pasos»: un toque coloca
          const no = permite(this.tut, { arrastrar: o }, this.estTut());
          if (no) return this.avisar(no);
          this.sel = this.sel === o ? null : o;
          if (this.sel) this.avisar(this.zonaActual()?.circuito === "cadena" ? "Ahora toca la pieza a cambiar." : "Ahora toca el hueco rojo.");
          this.pintar(net.estado);
        },
      });
      return { fondo, zona, icono: this.add.container(0, GY), clave: "", texto: letras(this, 0, GY, "", 2).setOrigin(0.5), nombre: letras(this, 0, GY, "", 1.25).setOrigin(0.5), borde: this.add.graphics() }; // 10 px (1,25): el mínimo legible en móvil
    });
    // Misma posición local que el panel (el arrastre usa la matriz del panel): solo sirve para el fundido de entrada.
    const gavetaC = this.add.container(0, 0, opciones.flatMap((o) => [o.fondo, o.borde, o.zona, o.icono, o.texto, o.nombre]));
    const golpes: Phaser.GameObjects.Zone[] = [];
    // Tarjeta de «¡Se quemó!»: más pequeña, semitransparente y sobre la bahía (deja ver el circuito); se cierra sola o con un toque.
    const tarjeta = this.add.container(180, -64).setScale(0.66).setAlpha(0.92).setVisible(false);
    // Pista del modo demo: se ven solo en el primer pod hasta el primer intento (pistaDemo en pantalla.ts).
    const flecha = anim(this, 180, GY - 18, "flecha_guia", 2).setVisible(false); // sobre la gaveta
    const resalteGaveta = marco(this, 180, GY, "recuadro_resaltado", 358, GH + 6).setVisible(false);
    const resalteCheck = marco(this, CHECK_X, CHECK_Y, "recuadro_resaltado", CHECK_W, 46).setVisible(false);
    this.tweens.add({ targets: [resalteGaveta, resalteCheck], alpha: 0.35, duration: 500, yoyo: true, repeat: -1 });
    this.tweens.add({ targets: flecha, y: GY - 12, duration: 400, yoyo: true, repeat: -1 });
    // Demo de cableado: flecha girada que sale de la gaveta de la placa (entre sus dos huecos) hacia la placa.
    const flechaPlaca = anim(this, 180, 246 + PLACA_DY, "flecha_guia", 2).setAngle(180).setVisible(false);
    this.tweens.add({ targets: flechaPlaca, y: 238 + PLACA_DY, duration: 400, yoyo: true, repeat: -1 });
    // Hueco de la resistencia que falta: rojo con parpadeo suave (sin parpadeo duro; quieto con prefers-reduced-motion).
    this.hueco = this.add.rectangle(RANURA.x, RANURA.y, 108, 44, PALETA.coral, 0.5).setStrokeStyle(2, ALERTA).setVisible(false);
    if (!REDUCIDO) this.tweens.add({ targets: this.hueco, alpha: 0.25, duration: 1100, ease: "Sine.InOut", yoyo: true, repeat: -1 });
    const checkMarca = this.add.graphics().lineStyle(5, PALETA.noche).strokePoints(puntos([-88, 0], [-80, 9], [-64, -9]));
    this.check = { c: this.add.container(CHECK_X, CHECK_Y).setVisible(false), fondo: marco(this, 0, 0, "boton_primario", CHECK_W, 40), marca: checkMarca, texto: letras(this, 14, 0, "CHECK", 3, OSCURO).setOrigin(0.5) };
    this.check.c.add([this.check.fondo, checkMarca, this.check.texto]);
    panel.add([
      marco(this, 180, PANEL_H / 2, "panel_fondo", 360, PANEL_H), placaFondo, cables, this.vivoG, this.hueco, circuito, resalteRanura, ...carga, ...zonasMedir, ...huecos, tablero.c, tablero3.c, perilla.c, fila, aviso,
      gavetaC, ...this.vivoChispas, this.puntasG, this.check.c, resalteGaveta, resalteCheck, flecha, flechaPlaca, // las puntas cruzan la gaveta al medir: van encima
      golpes[0] = toque(this, CHECK_X, CHECK_Y, CHECK_W, 48, () => this.pulsarCheck()),
      tarjeta,
    ]);

    this.crearSabotajes(escena, panel);
    this.crearBotonTabla(panel);

    // 26-nov: el sonido sale del HUD; va pequeño sobre la plataforma (en un tutorial, por encima del velo).
    const mx = escena.x + 332, my = escena.y + 256, mz = net.tutorial ? 893 : 11;
    const mudo = this.add.rectangle(mx, my, 28, 28, PALETA.pizarra).setDepth(mz), altavoz = this.add.graphics({ x: mx, y: my }).setDepth(mz); // posición propia: setY lo mueve con el botón
    const pintarMudo = () => pintarAltavoz(altavoz, 0, 0);
    const mudoZ = this.add.zone(mx, my, 44, 44).setDepth(mz + 1).setInteractive({ useHandCursor: true }).on("pointerdown", () => { desbloquear(); alternarSilencio(); pintarMudo(); });
    pintarMudo();
    this.sonido = [mudo, altavoz, mudoZ];
    this.ui = {
      escena, panel, estado, rival, salir, reloj: relojT, contador, podT, llamas, mejorasT, pestanas, cola: colaC, bahia, circuito, carga, aguja, aviso, gavetaC, opciones, tarjeta,
      placaFondo, cables, tablero, tablero3, perilla, fila, etiquetas, modos, pasa, zonasMedir, huecos, flecha, resalteGaveta, resalteCheck, flechaPlaca, resalteRanura, golpes,
    };
    this.crearGuia();
    this.veloR = []; this.veloG = undefined; this.veloClave = ""; this.manoClave = ""; this.manoOculta = 0; this.manoFant = undefined; this.saleBasico = false; // la escena se reusa: lo viejo ya se destruyó
    this.mano = crearMano(this);
    this.input.on("pointerdown", (_p: Phaser.Input.Pointer, sobre: Phaser.GameObjects.GameObject[]) => this.tocarFoco(sobre));
    this.reto = { paso: -1, fallos: 0 }; // la escena se reusa: los fallos de un tutorial no revelan el siguiente
    this.tut = net.tutorial ? iniciar(net.idTutorial!, Date.now()) : null; // `avanzar` usa Date.now: con desde=0 saltaba el paso 1
    this.pruebas = 0; this.medidas = 0; this.vistasVistas = new Map(); this.rachaAyuda = SIN_RACHA; this.senalAyuda = undefined; this.falloZona.clear(); this.pistasPedidas.clear(); this.pistaC = undefined; this.crearBotonPista(); // la escena se reusa: los contadores de otro tutorial hacían cumplir «mide» sin medir
    if (this.tut?.id === "basico") try { marcarBasicoVisto(this.aliasPerfil(), localStorage); } catch { /* sin disco */ }
    // Phaser reusa la escena: sin esto, la pieza del pod 1 del tutorial salía ya elegida en el pod 1 de la práctica.
    this.previas.clear(); this.modo = null; this.sel = null; this.limpiarMedida(); // la escena se reusa: el modo del multímetro de la partida anterior no pasa a la nueva
    this.retiradas.clear(); this.zona = 0; this.chispaHasta = 0; this.retoClave = ""; this.sacudida = undefined; // la escena se reusa: nada de la partida abandonada
    this.elegidas.clear(); this.probadas.clear(); this.tramos.clear(); this.lecturasDiag.clear(); this.medidasDiag.clear(); this.restantesDiag.clear(); this.malas.clear(); this.tablaUsada = false; this.cables.clear(); this.puestas.clear(); this.montajes.clear(); this.dañadas.clear();
    this.guiaClave = ""; this.avisoClave = ""; this.aparecio = "";
    this.ecoVisto = net.estado.eco?.n ?? 0; this.fusibleVisto.clear(); this.fusibleAnim = undefined;
    this.humoToques = 0; this.humoLimpio = 0; this.humoVisto = 0; this.sinPistaVisto = false;
    this.cancelada = -1; this.sono = -1; this.montajeBornes = undefined;
    this.golpe = 0;
    this.podNum = 0; this.podC = undefined; // la escena se reusa: con el pod viejo (ya destruido) la partida nueva empezaba con «¡REPARADO!» y una puerta
    this.carteles = [];
    this.ofertaVista = null; this.cerrarOferta = undefined; // la escena se reusa (revancha): la oferta vieja ya se destruyó
    this.despachoHasta = 0; this.puertaViva = null; this.puertasVistas = 0; this.puertaRacha = 0; this.puertaSemilla = Math.floor(Math.random() * 2 ** 32);
    this.intento = false;
    this.marcado = false;
    this.pausaPista = false; this.porqueHasta = 0; this.podPrevio = undefined;
    this.guiaP = null; pausarJuego(false); this.guiaVistos = cargarPerfil(this.aliasPerfil()).tutoriales; this.pintarGuiaPartida();
    this.avance = undefined; // el reloj de la escena ya soltó el temporizador del verde al cerrarse
    this.events.once("shutdown", () => { pausarJuego(false); this.avance?.remove(); this.avance = undefined; }); // salir con la guía abierta no deja el reloj parado
    this.sucio = false;
    this.racha = 0;
    this.reparadasVistas = net.estado.pod?.zonas.filter((z) => z.reparada).length ?? 0;
    this.despachadosVistos = net.estado.despachados; this.rivalVisto = -1; this.enojadosVistos = this.enojadosAnim = net.estado.enojados;
    this.hayMasVistas = net.hayMas;
    this.avisoVisto = net.estado.aviso;
    this.bloqueado = false;
    this.diagVistos = net.diagnosticos;
    this.pintar(net.estado);
    // Primeras veces por perfil (no en el tutorial, que ya lo enseña): Chispa dice cómo se usa la HERRAMIENTA, sin pistas del pod.
    let almacen: Storage | null = null;
    try { almacen = localStorage; } catch { /* sin almacenamiento: sin ayuda sola */ }
    if (!this.tut?.activo && !tutorialCompletado(cargarPerfil(this.aliasPerfil()), "basico") && ayudaPrimerasVeces(this.aliasPerfil(), almacen)) { // «Primeros pasos» ya enseñó el multímetro
      window.setTimeout(() => { if (this.chispa.cont.active && !this.guiaP && !esPerilla(this.zonaActual()?.circuito ?? "led")) { /* perilla: sin multímetro. La guía de mecánica nueva ya enseña a medir */ this.chispa.decir(AYUDA_USO.chispa, 7000, 280); this.chispaHasta = Date.now() + 7000; } }, 1200);
    }
  }

  update(_t: number, dt: number) {
    const p = this.net.estado, z = this.zonaActual(), ahora = Date.now(), juego = ahoraJuego(); // `juego` se detiene con la guía abierta: todo lo que sale de la Pantalla (reloj, esperas, sabotaje, tarjeta) va con él
    this.ajustarGolpes();
    if (this.salirPide && ahora > this.salirPide) { this.salirPide = 0; this.pintarSalir(p); } // la confirmación caduca
    const k = this.apagado && !REDUCIDO ? 0.65 + 0.35 * Math.sin(ahora / 300) : 1; // parpadeo suave de Tensión / Continuidad mientras está apagado
    for (const m of this.ui.modos) { m.fondo.setAlpha(k); m.icono.setAlpha(k); m.rotulo.setAlpha(k); }
    this.pintarSabotaje(p, juego);
    this.pintarBotonPista();
    this.pintarPoderes(p, ahora, juego);
    // Un aviso nuevo (resultado, despacho) manda sobre la lectura del multímetro; sin esto el panel seguía en «Pasa…».
    if (p.aviso !== this.avisoVisto) { this.avisoVisto = p.aviso; if (p.aviso) { this.limpiarMedida(); this.modo = null; this.pintar(p); } }
    if ((p.esperaHasta > juego) !== this.bloqueado) { if (this.bloqueado) sonar("listo"); this.bloqueado = !this.bloqueado; this.pintar(p); } // Probar se apaga mientras dura el bloqueo
    const rotuloCheck = this.rotuloCheck(this.zonaActual()); // cuenta atrás en el botón mientras dura el enfriamiento
    if (this.check.texto.text !== rotuloCheck) this.check.texto.setText(rotuloCheck);
    // Un solo reloj a la vista: la barra de cuenta atrás del pod (el tiempo del pod sale al despacharlo).
    this.pintarBarraPod(p, juego);
    // Multímetro: «Midiendo…» (Medida.medirMs: ~1 s en todos los modos) con la aguja buscando; luego la lectura del árbitro.
    if (this.midiendo) {
      const l = lecturaLista(this.midiendo, p.medida, juego, this.durMedir(p, this.midiendo));
      if (l) {
        this.midiendo = undefined; this.lectura = l; this.medidas++;
        const clave = `${this.clave()}|${l.modo}|${l.punto}`;
        this.leida = leerMedida(l, { juzga: this.juzgaMedida(z), circuito: z?.circuito, volts: z?.volts ?? 0, previa: this.previas.get(clave), ocultarOhmios: AJUSTES_GAVETA.ocultarValor });
        if (this.leida.voltios !== undefined) this.previas.set(clave, this.leida.voltios);
        this.pintarMedidor();
        this.cobrarTanteo(z);
        if (z?.circuito === "cadena" && l.modo === "continuidad") { // la pieza que no pasa queda marcada en rojo (la tensión no marca: con el LED aguas abajo el corte no siempre lee «toda»)
          this.tramos.set(`${this.clave()}|${l.punto}`, !!l.pasa);
          this.pintar(p);
        }
        if (z && esDiagnostico(z.circuito)) { // la lectura queda escrita bajo su pieza y baja el contador de medidas
          const v = this.leida.voltios, corta = l.modo === "tension" ? `${String(Math.round((v ?? 0) * 10) / 10).replace(".", ",")} V` : !l.pasa ? "No pasa" : l.ohmios !== undefined ? `${l.ohmios} Ω` : "Pasa";
          this.lecturasDiag.set(`${this.clave()}|${l.punto}`, corta);
          this.medidasDiag.set(`${this.clave()}|${l.punto}|${l.modo}`, corta);
          if (l.restantes !== undefined) this.restantesDiag.set(this.clave(), l.restantes);
          this.pintar(p);
        }
      }
      else if (juego - this.midiendo.desde > this.durMedir(p, this.midiendo) + 4000) this.midiendo = undefined; // rechazo o red caída (holgura de 4 s para una Medida lenta): se puede volver a medir
    }
    this.pintarPuntas(p, z, ahora, juego); // medir va todo en reloj de juego (`desde` incluido): se congela con la guía, como el árbitro, y nunca da tiempos negativos
    const prox = this.modo && !this.midiendo && z && p.proxMedir?.[z.zona] ? AYUDA_USO.prox(p.proxMedir[z.zona]!) : "";
    if (this.multi.prox.text !== prox) this.multi.prox.setText(prox);
    this.carteles = this.carteles.filter((k) => {
      if (!k.c.active) return false;
      if (ahora < k.hasta) return true;
      this.tweens.killTweensOf(k.c);
      k.c.destroy();
      return false;
    });
    if (this.despachoHasta && ahora >= this.despachoHasta) { // el «¡Pod despachado!» ya cumplió: al entrar el pod nuevo vuelve el objetivo
      this.despachoHasta = 0;
      if (p.aviso === "¡Pod despachado!" || p.aviso === AVISO_ENOJADO) this.net.limpiarAviso();
    }
    if (p.aviso === AVISO_ENOJADO) { this.colaAvisos.length = 0; this.quitarAviso(); }
    this.siguienteAviso();
    const local = this.avisoLocal && ahora < this.avisoLocal.hasta ? this.avisoLocal.texto : null;
    const corto = z && conPlaca(z.circuito) ? cableDelCorto(this.cablesZona()) : null; // persiste mientras exista el cable que lo provoca
    const sinMedidas = !!z && esDiagnostico(z.circuito) && !z.reparada && this.quedanDiag(z) <= 0;
    const conMotor = z?.circuito === "fusible3" && !!z.fija?.startsWith("Motor");
    let medidor = !this.modo ? null : this.midiendo ? TM.midiendo : this.lectura ? (this.leida?.estado ?? textoMedida(this.lectura, z?.circuito)) : sinMedidas ? TM.sinMedidas : textoModo(this.modo, z?.circuito);
    if (conMotor && medidor) medidor = medidor.replace(/calefactor/gi, "motor"); // decía «calefactor» delante de un motor
    const placa = !!z && conPlaca(z.circuito);
    const falta = z ? this.falta(z) : null, pista = z ? pistaDemo(p, this.intento, falta) : null;
    // Un solo aviso: local/error/lectura > veredicto y espera > guía; la guía de abajo calla mientras habla Chispa (ella ya guía).
    const habla = this.chispa.hablando();
    const enCartel = this.sab?.aviso.visible && p.sabotaje && p.aviso === avisoRecibido(p.sabotaje.tipo); // ya lo dice el cartel del sabotaje: un solo texto
    const cartel = !!this.toast?.active && !this.tut?.activo && !this.guiaP, rivalFuera = !p.practica && p.rival?.estado === "sin-conexion";
    if (habla && Date.now() >= this.porqueHasta && (cartel || (p.aviso === AVISO_ENOJADO && !this.tut?.activo && !this.guiaP))) this.chispa.callar(); // el porqué de lo reparado se deja leer // su globo tapaba el cartel
    const texto = this.acabo(p) ? "" : (local ?? (corto && textoCorto(corto, z!.circuito, cargasPuestas(this.puestasZona()))) ?? medidor ?? (pista && PISTA_DEMO[pista]) ?? (z && this.rancio(z) ? null : this.sinRespuesta(z, enCartel ? null : avisoVivo(p, juego))) ?? (rivalFuera ? "Rival sin conexión" : null) ?? (despachable(p) || z?.reparada ? "¡Reparado!"
      : z!.circuito === "placa3" && z!.enunciado ? `${this.cuantas(p)}Meta: ${z!.enunciado}.` // el objetivo de la placa siempre a la vista, también con Chispa hablando
      : habla ? "" : this.piezaEquivocada() ? "Esa pieza no va en este paso. Arrastra otra." : z!.circuito === "divisor" ? (this.eleccion(z!) ? "Meta: 4 a 5 V. Pulsa CHECK" : AJUSTES_GAVETA.ocultarValor ? "Meta: 4 a 5 V. Mira la TABLA de colores y arrastra la R2" : "Meta: 4 a 5 V. Arrastra la R2") : !this.tut?.activo && AJUSTES_GAVETA.ocultarValor && esResistencia(z!.circuito) && !this.eleccion(z!) ? "Usa la TABLA de colores para leerlas y arrastra una al hueco" : esPerilla(z!.circuito) ? TEXTO_PERILLA : placa && falta === "colocar" ? faltaColocar(this.puestasZona(), z!.circuito)! : placa && falta ? ayudaCables(z!.circuito) : `${this.tut?.activo ? "" : `${textoObjetivo(p, sinPista(p, ahora))}. `}${placa ? "Pulsa CHECK para probar" : esDiagnostico(z!.circuito) ? (sinMedidas ? TM.sinMedidas : this.eleccion(z!) ? "Pulsa MARCAR o mide otra pieza" : "Mide y toca la pieza dañada") : this.eleccion(z!) ? "Pulsa CHECK para probarla" : z!.circuito === "cadena" ? (this.muertaLocalizada() ? "Arrastra un repuesto al hueco rojo" : "Mide con CONTINUIDAD") : `Arrastra ${["led", "cabina", "protegido", "divisor"].includes(z!.circuito) ? "una resistencia" : "una pieza"} al hueco`}`)) as string;
    const p3 = z?.circuito === "placa3", medirP3 = p3 && this.ui.fila.visible;
    const clave = `${placa}|${p3}|${medirP3}|${texto}`;
    if (clave !== this.avisoClave) {
      // en la placa el aviso cabe entre «Correcto» y Probar (44 px): 1-2 líneas a 16 px, 3 a 12 px
      this.avisoClave = clave;
      this.ui.aviso.setText(texto);
      const tope = p3 ? (medirP3 ? 28 : 36) : placa ? 44 : 38; // sin placa: 2 líneas a 16 px (36) caben; antes 32 bajaba a 12 px el objetivo de 2 líneas // p3: 1 o 2 líneas de ~13,5 px
      for (const k of p3 ? [16, 13, 12, 11] : [16, 12, 11]) { this.ui.aviso.setFontSize(k); if (this.ui.aviso.height <= tope) break; }
      // placa experta: el aviso no puede pisar CHECK; si aun a 11 px no cabe, se recorta (el multímetro repite el veredicto)
      for (let t = texto; p3 && this.ui.aviso.height > tope && t.length > 12;) this.ui.aviso.setText((t = t.slice(0, -6).trimEnd()) + "…"); // sin placa: de y 286 a 318, sin rozar CHECK (316): 2 líneas a 16 px, 3-4 a 12 u 11 (mínimo legible)
    }
    if (placa) this.ui.aviso.setY(283 + PLACA_DY);
    if (z && esPerilla(z.circuito)) this.ui.aviso.setY(358); // entre el anillo de la perilla y PISTA
    if (p3) this.ui.aviso.setY((medirP3 ? 320 : 312) + P3_DY); // entre la fila de piezas (o el multímetro) y CHECK
    this.pintarLeyenda(); // la caja caduca sola
    this.pintarVivo(dt, p, z);
    // El motor (ícono de turbina) gira cuando la corriente es la correcta.
    if (z?.circuito === "interruptor" && (nivelCarga(z, p.vistas[z.zona]) === 2 || this.ui.tablero.vivo())) this.ui.tablero.girar(dt * 0.3);
    // Tutorial: la lectura del multímetro llega aquí y no en pintar(), así que el paso se comprueba cada cuadro.
    const vistas = new Map(Object.entries(p.vistas)); // cada Vista es un objeto nuevo por veredicto
    for (const [k, v] of vistas) if (this.vistasVistas.get(k) !== v) { this.pruebas++; this.ayudarTrasVeredicto(p, Number(k), v); }
    this.vistasVistas = vistas;
    if (this.rachaAyuda.n && this.rachaAyuda.clave !== this.clave()) this.rachaAyuda = SIN_RACHA; // cambió de zona o de pod
    if (this.tut?.activo) { // avanzar() exige que cada paso lleve ≥1,4 s visible
      const antes = this.tut;
      this.tut = avanzar(this.tut, this.estTut()!, ahora);
      if (this.tut !== antes) { // «Sigue el paso: …» del paso anterior ya no aplica
        this.avisoLocal = undefined;
        if (this.tut.activo && !["tension", "pieza", "carga", "cadena"].includes(actual(this.tut).objetivo) && this.lectura?.modo !== "tension" && z?.circuito !== "divisor" && z?.circuito !== "placa3") { this.modo = null; this.limpiarMedida(); this.pintar(p); } // «Batería desconectada…» no va con «Pulsa Probar»
      }
    }
    if (this.tut && !this.marcado && p.despachados > 0) { this.marcado = true; guardarPerfil(marcarTutorial(cargarPerfil(this.aliasPerfil()), this.tut.id)); }
    this.pintarGuia(placa);
    this.revisarGuiaPartida(p, z);
    if (this.ofertaAbierta) this.cerrarPista(); else this.revisarPista();
    this.marcoPista.clear();
    const fp = this.flechaViva()?.obj ?? null;
    if (z && !z.reparada && !this.ofertaAbierta && (fp === "gaveta" || this.soloMarco(z, fp))) for (const [x, y, w, h] of (z.circuito === "placa3" && this.pestanaPedida(z) ? [this.pestanaPedida(z)!] : fp === "cadena" ? this.rectas(fp, placa, false).slice(0, 1) : this.rectas(fp!, placa, false))) this.marcoPista.lineStyle(3, PISTA, 0.6 + 0.4 * Math.sin(ahora / 160)).strokeRect(x - w / 2, y - h / 2, w, h);
    if (z) this.pintarSenal(this.acabo(p) ? null : this.objetivoSenal(p, z, placa), placa, this.contPaso()); // el paso del tutorial cambia aquí, no en pintar()
    this.pintarVelo(this.acabo(p) ? null : this.focos(placa));
    this.pintarMano(placa);
    const ver = !!z && tarjetaVisible(p, z.zona, juego) && p.tarjeta?.hasta !== this.tarjetaCerrada;
    if (ver !== this.ui.tarjeta.visible && z) {
      if (ver) this.armarTarjeta(z.circuito, p);
      this.ui.tarjeta.setVisible(ver);
    }
  }

  /** En el tutorial del LED girado el aviso del árbitro regalaba la causa («está al revés»): se mide para descubrirla. */
  private sinRespuesta(z: ZonaView | undefined, aviso: string | null) {
    return aviso && this.tut?.activo && z?.circuito === "invertido" && !z.reparada && /al revés|girarlo/.test(aviso) ? "No enciende: mide con el multímetro." : aviso;
  }

  private armarTarjeta(c: Circuito, p: Pantalla) {
    const t = this.ui.tarjeta.removeAll(true), v = p.vistas[this.zona], nombre = spriteTarjeta(c, v, this.zonaActual()?.fija);
    const hasta = p.tarjeta?.hasta ?? 0; // un toque la cierra (vuelve con el siguiente veredicto quemado)
    t.add(this.add.zone(0, 0, 330, 168).setInteractive().on("pointerdown", () => { this.tarjetaCerrada = hasta; t.setVisible(false); }));
    // La tarjeta del kit trae un LED gris que parece apagado: se tapa su casilla (#140b1a) y se pone el LED quemado de pixeles.ts.
    if (nombre) return t.add([img(this, 0, 0, nombre, 3).setOrigin(0.5), ...(nombre === "tarjeta_quemado_led" ? [this.add.rectangle(-106, 20, 48, 54, 0x140b1a), img(this, -106, 20, "led_quemado", 3).setOrigin(0.5)] : [])]);
    const z = this.zonaActual(), elegida = z && this.eleccion(z);
    t.add([marco(this, 0, 0, "panel_alerta", 300, 112),
      ...(z && c !== "divisor" ? [img(this, -118, 0, spriteCarga(c, 4, z.fija), 3).setOrigin(0.5)] : []), // la carga quemada (motor, foco, LED…)
      letras(this, 0, -26, v?.cortocircuito ? "¡Cortocircuito!" : "¡Se quemó!", 3).setOrigin(0.5),
      letras(this, 30, 4, v?.cortocircuito ? "Atajo sin carga" : c === "divisor" ? "Salieron demasiados voltios" : "Pasó demasiada corriente", 1.5).setOrigin(0.5).setCenterAlign().setMaxWidth(180), // la causa, la misma del veredicto
      letras(this, 0, 36, elegida && c !== "placa3" ? textoRotulo(elegida, c) : "", 3).setOrigin(0.5)]); // placa: la jugada es el montaje entero, no un rótulo
  }

  /** «Salir» visible mientras se juega; armado muestra «SÍ / NO». */
  private pintarSalir(p: Pantalla) {
    const { marco: marcoB, texto, base, si, no, panel } = this.salirB;
    const vivo = !terminada(p), armado = vivo && !p.practica && Date.now() < this.salirPide;
    (marcoB as unknown as Phaser.GameObjects.Components.Visible).setVisible(vivo && !armado);
    texto.setVisible(vivo && !armado);
    panel.forEach((o) => (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(armado));
    base.input!.enabled = vivo && !armado; si.input!.enabled = armado; no.input!.enabled = armado;
  }

  pintar(p: Pantalla) {
    const u = this.ui, pod = p.pod, z = this.zonaActual();
    if (!pod || !z) return;
    this.zona = z.zona;
    AJUSTES_GAVETA.ocultarValor = ocultaValor(pod.nivel, z.circuito, !!this.net.tutorial); // resistencias por bandas, sin Ω ni «Frena…» (salvo en los tutoriales de nivel 1 y 2)
    u.estado.setText(`${p.demo ? "Demo · " : ""}${textoPod(pod.numero, p.total)}`);
    this.pintarProgreso(p);
    u.contador.setTexture(`contador_pods_${Math.min(p.despachados, 5)}`).setVisible(!p.oleadas && !!p.practica); // en competencia lo dicen las naves
    this.podsT.setVisible(p.oleadas).setText(`Pods: ${p.despachados}`);
    // Marcador: «TÚ 2/5» (cian) a la izquierda y el rival (magenta) a su lado; en práctica y Oleadas solo el rótulo del modo.
    const compite = !p.practica && !p.oleadas;
    this.iconoRival.setVisible(!compite);
    this.pintarCarriles(p, compite);
    u.rival.setVisible(!compite);
    const vidas = QUEMADAS_OLEADAS - p.quemadas; // una vida menos por pieza quemada (no por fallar un CHECK)
    this.vidas.forEach((c, i) => c.setVisible(p.oleadas).setTexture(i < vidas ? "corazon" : "corazon_vacio"));
    if (!compite) u.rival.setText(p.practica ? "Práctica" : textoRival(p.rival, p.total, this.net.botDificultad));
    u.mejorasT.setText("");
    let nm = 0;
    this.mejoraIconos.forEach((c, m) => { const on = this.net.mejoras[m]; c.setVisible(on); if (on) c.setX(30 + nm++ * 56); });
    u.salir.input!.enabled = p.practica;
    this.pintarSalir(p);
    // Pestañas: solo las zonas del pod y solo con 2 o más (con una no hay a dónde ir); centradas, con estado en el marco.
    const tabs = pestanasZonas(pod, this.zona, sinPista(p, ahoraJuego()));
    this.hayPestanas = tabs.length > 0;
    u.pestanas.forEach((t, i) => {
      const d = tabs[i];
      t.cont.setVisible(!!d); t.marco.input!.enabled = !!d;
      if (!d) return;
      t.cont.setX(180 + (i - (tabs.length - 1) / 2) * 90).setData("zona", d.zona);
      t.marco.setTint(COLOR_PESTANA[d.estado]);
      t.icono.setVisible(!!d.sprite); if (d.sprite) t.icono.setTexture(d.sprite);
      t.marca.setVisible(d.reparada);
      (t.cont.getData("alerta") as Phaser.GameObjects.Graphics).setVisible(d.estado === "alerta");
      t.texto.setText(d.texto).setTint(d.estado === "alerta" ? ALERTA : d.estado === "inactiva" ? GRIS : PALETA.marfil).setY(d.sprite ? 15 : 0);
    });
    this.pintarLeyenda();
    // El reto de la zona llega como notificación de Chispa al abrir pod/zona (no en el tutorial ni la guía: ahí Chispa dice el paso y no se interrumpe).
    const reto = `${pod.numero}|${this.zona}|${textoGlobo(z, pod)}`;
    if (reto !== this.retoClave && Date.now() >= this.porqueHasta) { this.retoClave = reto; if (!this.tut?.activo && !this.guiaP && !this.acabo(p)) this.chispa.decir(textoGlobo(z, pod), 1); }
    this.pintarCola(pod.numero, p.total);
    this.pintarPod(p);

    // Circuito: batería, pieza elegida (sprite o texto) y carga según el último veredicto.
    const elegida = this.elegidas.get(this.clave()), vivas = this.vistasVivas(p), v = vivas[this.zona];
    const nivel = nivelCarga(z, v), n = cargas(z.circuito);
    const mp = montajePieza(z.circuito, elegida, AJUSTES_GAVETA.ocultarValor), mc = montajeCarga(z, nivel, elegida, AJUSTES_GAVETA.ocultarValor);
    const pieza = spritePieza(z.circuito, elegida), bat = spriteBateria(z.volts);
    const pb = enProtoboard(z.circuito), yp = pb ? PB.y : 34; // la resistencia va al centro de la protoboard
    u.circuito.removeAll(true).add([
      img(this, 50, 76, bat, bat === "icono_bateria" ? 4 : 2).setOrigin(0.5),
      letras(this, 50, 120, textoVolts(z.volts), 2).setOrigin(0.5, 0),
      ...(mp ? pintarMontaje(this, mp, 180, yp) : pieza ? this.fusiblePuesto(z, elegida, v, pieza, yp) : z.circuito === "divisor" || !elegida ? [] : [marco(this, 180, yp, "boton_secundario", 104, 40)]),
      ...(z.circuito === "divisor" ? (elegida ? [] : [letras(this, MC.x + 28, MC.y, "?", 2).setOrigin(0.5)]) : [letras(this, 180, mp ? yp + mp.alto + 4 : pieza ? yp + 22 : yp, elegida ? textoRotulo(elegida, z.circuito) : "?", 2).setOrigin(0.5, mp || pieza ? 0 : 0.5)]),
      ...(mc ? [...pintarMontaje(this, mc, MC.x, MC.y), ...(z.circuito === "divisor" ? [] : [letras(this, MC.x, MC.y + mc.alto + 4, etiquetaCarga(z), 2).setOrigin(0.5, 0)])] : rotuloConsumo(z) ? this.rotuloFusible(rotuloConsumo(z)) // pods de fusible: normal y falla, entre el cable de abajo y la gaveta
        : [letras(this, 354, 122, etiquetaCarga(z), 2).setOrigin(1, 0)]),
    ]);
    if (elegida && hayLupa(pod.nivel, z.circuito, !!this.net.tutorial)) u.circuito.add(this.pintarLupa(Number(elegida), z.circuito === "protegido"));
    if (z.circuito === "divisor" && AJUSTES_GAVETA.ocultarValor) { // R1 (fija) y R2 (la puesta), cada una con sus colores
      const r1 = Number(/^R1 (\d+)/.exec(z.fija ?? "")?.[1]);
      if (r1) u.circuito.add(this.miniResistencia(r1, 88, 142, "R1"));
      if (elegida) u.circuito.add(this.miniResistencia(Number(elegida), 88, 157, "R2"));
    }
    this.dibujarCables(z.circuito === "abierto" && elegida === "dejar" && !z.reparada, pb ? { cargas: n, puesta: !!elegida } : undefined);
    const diag = esDiagnostico(z.circuito), cad = z.circuito === "cadena" || diag; // Diagnóstico: misma fila de piezas que la cadena, sin repuestos
    if (diag) this.pintarDiag(z, elegida);
    else if (cad) this.pintarCadena(z, nivel, elegida);
    u.huecos.forEach((h, i) => { // áreas táctiles de la cadena (medir al tocar); fuera de ella no reciben nada
      const r = cad ? huecosDe(z)[i] : undefined;
      h.input!.enabled = !!r && !z.reparada;
      if (r) h.setPosition(r.x, r.y).setSize(r.w, r.h);
    });
    this.montajeBornes = mc?.bornes;
    if (mc) { // lazo: + de la batería al borne izquierdo (por arriba) y borne derecho al − (por abajo); el montaje va a la derecha, dentro de los 360 px
      const [bi, bd] = mc.bornes!, g = this.add.graphics();
      cable(g, PALETA.coral, [50, 50], [50, 34], [MC.x + bi[0], 34], [MC.x + bi[0], MC.y + bi[1]]);
      cable(g, PALETA.azul, [MC.x + bd[0], MC.y + bd[1]], [MC.x + bd[0], 118], [50, 118], [50, 102]);
      u.circuito.addAt(g, 0);
    }
    // Toques de medir y ranura de soltar: en el divisor la pieza elegida es R2 (a la derecha del montaje), no el centro.
    const div = z.circuito === "divisor";
    u.zonasMedir[0]!.setPosition(div ? MC.x + 28 : 180, div ? MC.y : yp + 10).setSize(div ? 52 : 120, div ? 70 : 84);
    u.zonasMedir[1]!.setPosition(mc ? (div ? MC.x - 28 : MC.x) : 310, mc ? MC.y : 76).setSize(mc ? (div ? 52 : 110) : 72, mc ? 70 : 110);
    this.ranura = div ? { x: MC.x + 28, y: MC.y, w: 64, h: 70 } : pb ? { ...RANURA, y: PB.y } : RANURA;
    this.hueco.setPosition(this.ranura.x, this.ranura.y).setSize(div ? this.ranura.w : 108, div ? this.ranura.h : 44);
    if (this.sel && (z.reparada || !z.opciones.includes(this.sel))) this.sel = null; // otra zona o ya reparada: nada que colocar
    u.resalteRanura.setPosition(this.ranura.x, this.ranura.y).setSize(this.ranura.w, this.ranura.h).setVisible(!!this.sel && !cad).setAlpha(1);
    u.carga.forEach((c, i) => c.setVisible(i < n).setTexture(spriteCarga(z.circuito, nivel, z.fija)).setAngle(0)
      .setScale(n === 2 ? 3 : 4).setPosition(310, n === 2 ? 52 + i * 48 : 76));
    const fin = this.acabo(p);
    u.panel.setVisible(!fin); // tutorial terminado: solo queda la caja «¡Listo!» (el pod 2 no existe)

    // Cabina y Turbina: la placa con cables reemplaza el dibujo y la gaveta; el medidor baja debajo de la placa.
    const placa = conPlaca(z.circuito), p3 = z.circuito === "placa3";
    u.tablero.mostrar(placa);
    if (placa) u.tablero.pintar(z.circuito, z.volts, this.cablesZona(), this.puestasZona(), nivel, z.reparada);
    const pr = esPerilla(z.circuito); // perilla: gira y se cierra sola; sin gaveta, multímetro ni CHECK
    u.perilla.mostrar(pr && !fin);
    u.tablero3.mostrar(p3 && !fin);
    for (const o of this.sonido) o.setY(u.escena.y + (p3 ? 222 : 256)); // placa experta: sube, o tapaba la pestaña MEDIR
    if (p3) u.tablero3.pintar(z.opciones, z.volts, this.montajeZona(), z.reparada ? "encendido" : v?.quemado ? "quemado" : "normal", this.dañadasZona());
    for (const o of [u.circuito, u.cables, ...u.carga]) o.setVisible(!placa && !p3 && !pr && (o !== u.carga[1] || n === 2) && !((mc || cad) && (o === u.cables || u.carga.includes(o as Phaser.GameObjects.Image))));
    u.placaFondo.setVisible(!placa && !p3 && !pr);
    const titulo = u.placaFondo.list[1] as Phaser.GameObjects.BitmapText;
    titulo.setText(`Repara: ${nombreZona(this.net.estado.pod!, z)}`).setVisible(!["protegido", "fusible", "fusible3"].includes(z.circuito)); // objetivo fijo (en esos, el hueco lo taparía)
    sobrePlaca(u.circuito);
    for (const o of u.zonasMedir) o.input!.enabled = !placa && !p3 && !cad && !pr; // una Zone invisible sigue recibiendo toques
    // Mientras quedan piezas en la gaveta de la placa, esta ocupa el lugar del medidor.
    u.fila.setY(this.filaDy(z)).setVisible(pr ? false : p3 ? u.tablero3.gavetaActual === "medir" && !fin : !placa || !u.tablero.faltanPiezas()); // placa experta: el multímetro es la pestaña «Medir»
    u.aviso.setY(pr ? 358 : placa ? 283 + PLACA_DY : p3 ? 300 + P3_DY : AVISO_Y);
    u.etiquetas[1]!.setY(146);
    if (this.clave() !== this.aparecio) { this.aparecio = this.clave(); this.aparecer(); }
    // Pieza puesta en el circuito: se puede arrastrar de vuelta, lleva el mismo contorno que las de la gaveta.
    if (elegida && !z.reparada && !placa && !p3 && !fin && !diag) { // Diagnóstico: la marca la dibuja pintarDiag (no se arrastra)
      const h = cad ? huecosDe(z)[Number(elegida[0]) - 1] : undefined, m = u.zonasMedir[0]!;
      const r: Rect4 | null = cad ? (h ? [h.x, h.y, h.w, h.h] : null) : [m.x, m.y, Math.min(m.width, 108), m.height];
      if (r) u.circuito.add(this.contorno(this.add.graphics(), ...r));
    }

    this.hueco.setVisible(conHueco(z.circuito, elegida, z.reparada) && !fin);
    const botones = pr ? [] : botonesGaveta(z, elegida);
    // 3 botones de 104 px o 4 de 82 px, centrados en el panel de 360 px.
    const nb = botones.length, ancho = nb > 3 ? 82 : 104, paso = nb > 3 ? 88 : 116;
    u.opciones.forEach((b, i) => {
      const o = botones[i], ver = !!o && !z.reparada && !placa && !p3 && !fin && !diag, x = 180 + (i - (nb - 1) / 2) * paso;
      const nombre = o && z.circuito !== "divisor" && !AJUSTES_GAVETA.ocultarValor ? (FRENA[o.pieza] ?? "").replace(/^Frena /, "") : "", color = o?.elegida ? OSCURO : PALETA.marfil;
      const dibujo = o ? montajeOpcion(z.circuito, o.pieza, AJUSTES_GAVETA.ocultarValor) : null, conDibujo = !!dibujo && dibujo.elementos.length + dibujo.cables.length > 0;
      const clave = o ? `${z.circuito}|${o.pieza}` : "";
      if (clave !== b.clave) { // el dibujo solo se rehace si cambia la pieza de este botón
        b.clave = clave;
        b.icono.removeAll(true);
        if (dibujo) b.icono.add(this.dibujoOpcion(dibujo, 0, 0));
      }
      b.fondo.setVisible(ver).setTexture(o?.elegida ? "boton_primario" : "boton_secundario").setPosition(x, GY).setSize(ancho, GH);
      b.borde.clear(); if (ver) this.contorno(b.borde, x, GY, ancho, GH); // se arrastra: puntitos de agarre (CHECK y los modos, lisos)
      if (ver && this.sel === o?.pieza) b.borde.fillStyle(PISTA, 0.22).fillRoundedRect(x - ancho / 2, GY - GH / 2, ancho, GH, 8); // elegida con un toque: resalte relleno sutil, sin marco
      const hz = Math.max(GH, b.zona.height);
      b.zona.setSize(ancho, hz).setPosition(x, GY + (GH - hz) / 2); // crece hacia el circuito: el borde de abajo (198) no pisa el multímetro
      b.zona.input!.enabled = ver;
      b.icono.setVisible(ver && conDibujo).setPosition(x, GY - 11);
      const rotulo = o ? textoRotulo(o.pieza, z.circuito) : "";
      b.texto.setVisible(ver && !!rotulo).setText(rotulo).setTint(color).setFontSize(z.circuito === "fusible" ? 24 : 16).setPosition(x, conDibujo ? GY + (nombre ? 10 : 15) : GY); // fusible: el valor (A) en grande, para compararlo con la regla
      b.nombre.setVisible(ver && !!nombre).setText(nombre).setTint(color).setPosition(x, GY + 23);
    });
    // Modo demo: sin multímetro (solo se usa en otras zonas).
    if (p.demo) this.modo = null;
    for (const m of u.modos) { m.fondo.setVisible(!p.demo); m.icono.setVisible(!p.demo); m.rotulo.setVisible(!p.demo); }
    const pista = pr ? null : pistaDemo(p, this.intento, this.falta(z));
    u.flecha.setVisible(pista === "elegir");
    u.flechaPlaca.setVisible(pista === "colocar");
    // El mismo recuadro resalta la gaveta (Radar), la gaveta de la placa (colocar) o la placa entera (cablear).
    const recuadro = pista === "colocar" ? [180, 248 + PLACA_DY, 220, 68] : pista === "cablear" ? [180, 92 + PLACA_DY, 340, 252] : [180, GY, 358, GH + 6];
    u.resalteGaveta.setVisible(pista === "elegir" || pista === "colocar" || pista === "cablear")
      .setPosition(recuadro[0], recuadro[1]).setSize(recuadro[2]!, recuadro[3]!);
    const e = this.eleccion(z), probable = !z.reparada && !!e && e !== this.probadas.get(this.clave());
    const verde = z.reparada && !p.despachando; // CHECK habilitado: el multímetro está en verde (o, en la placa, el circuito está listo para probar)
    const tut = !!this.net.tutorial; // tabla de colores: solo si la resistencia no dice su valor ni hay lupa (nivel Experto, divisor)
    const conR = esResistencia(z.circuito) || z.circuito === "combinar" || z.circuito === "cadena" || esDiagnostico(z.circuito) || (p3 && z.opciones.some((o) => o.startsWith("R:")));
    this.tablaB.setVisible(!fin && !pr && conR).setY(this.ui.panel.y + (p3 || placa ? CHECK_Y + 10 : CHECK_Y)); // 27-nov: en toda mecánica con resistencias (va fuera del panel: y absoluta)
    const [cx, cw] = this.checkGeo();
    u.resalteCheck.setVisible(!fin && !pr && (verde || pista === "probar" || probable)).setY(p3 || placa ? CHECK_Y + 10 : CHECK_Y).setX(cx).setSize(cw, 46);
    this.check.c.setX(cx); this.check.fondo.setSize(cw, 40); this.check.marca.setX(cw < CHECK_W ? 12 : 0);
    u.golpes[0]!.setX(cx).setSize(cw, u.golpes[0]!.height);
    u.golpes[0]!.input!.enabled = !fin && !pr;
    this.check.c.setVisible(!fin && !pr).setY(p3 || placa ? CHECK_Y + 10 : CHECK_Y);
    u.golpes[0]!.setY(p3 || placa ? CHECK_Y + 10 : Math.max(CHECK_Y, GY + Math.max(GH, this.golpe) / 2 + this.golpe / 2));
    const activo = checkActivo(verde, probable, p.esperaHasta, ahoraJuego()); // gris sin pieza o en enfriamiento (ver pantalla.ts)
    this.check.fondo.setTexture(activo ? "boton_primario" : "boton_secundario");
    this.check.marca.setVisible(activo);
    this.check.texto.setText(this.rotuloCheck(z)).setTint(activo ? OSCURO : GRIS).setX(activo ? 14 : 0).setFontSize(cw < CHECK_W ? 20 : 24); // estrecho: «ESPERA 1» cabe // tras el último pod de un tutorial el árbitro manda un pod 2 que no existe
    this.pintarMedidor();
    this.pintarChispa(p, z, placa, fin, !!v?.quemado || v?.aguja === "poco" || v?.aguja === "demasiado");
    this.pintarRayos(p);
    this.fusibleColgando(z, elegida);
    u.aviso.setTint(v?.quemado || v?.cortocircuito ? ALERTA : pista ? PISTA : PALETA.marfil);
    if (v?.cortocircuito && v !== this.sacudida) this.cameras.main.shake(250, 0.01); // pintar() se llama muchas veces por veredicto: tiembla solo con la Vista nueva
    this.sacudida = v?.cortocircuito ? v : undefined;
    // Circuito vivo: efecto solo ante un veredicto NUEVO de esta misma zona (al cambiar de zona no se repite el anterior).
    const cv = this.clave();
    if (CIRCUITO_VIVO && v && this.vivoV?.c === cv && this.vivoV.v !== v) this.eventoVivo(v);
    this.vivoV = { c: cv, v };
  }

  /** Acierto: chispas desde la ranura (el sonido ya lo da audio.ts); fallo: sacudida corta (el cortocircuito ya tiembla aparte). */
  private eventoVivo(v: Vista) {
    if (v.aguja === "correcto" && !v.quemado && !REDUCIDO) {
      this.vivoChispas.forEach((c, i) => {
        const a = (i / this.vivoChispas.length) * Math.PI * 2;
        this.tweens.killTweensOf(c);
        c.setPosition(this.ranura.x + Math.cos(a) * 18, this.ranura.y + Math.sin(a) * 12).setAlpha(1).setAngle(0).setVisible(true);
        this.tweens.add({ targets: c, x: this.ranura.x + Math.cos(a) * 70, y: this.ranura.y + Math.sin(a) * 44, alpha: 0, angle: 180, duration: 650, ease: "Cubic.Out", onComplete: () => c.setVisible(false) });
      });
    } else if (!v.cortocircuito && !REDUCIDO) this.cameras.main.shake(150, 0.004);
  }

  /** Cada cuadro: pulsos de corriente sobre los cables rojo/azul (más rápidos con más corriente), halo del LED y humo si se quemó. Un solo Graphics reutilizado. */
  private pintarVivo(dt: number, p: Pantalla, z: ZonaView | undefined) {
    const g = this.vivoG;
    g.clear();
    if (!CIRCUITO_VIVO || !z || !this.ui.cables.visible) return;
    const nivel = nivelCarga(z, this.vistasVivas(p)[this.zona]), n = cargas(z.circuito), f = flujo(nivel);
    if (!REDUCIDO) this.vivoT += dt / 1000;
    const t = this.vivoT;
    if (f.n && !this.cableRoto) {
      for (let k = 0; k < f.n; k++) {
        const fr = (k / f.n + t * f.v) % 1;
        g.fillStyle(PALETA.ambarClaro, f.a); // pulso amarillo sobre el trazo rojo (+) y sobre el azul (−)
        for (const r of enProtoboard(z.circuito) ? rutasPB(n) : [RUTA_POS, RUTA_NEG]) { const [x, y] = enRuta(r, fr); g.fillRect(x - 3, y - 3, 6, 6); }
      }
    }
    for (let i = 0; i < n; i++) { // halo y humo sobre cada carga (misma posición que `carga` en pintar)
      const x = 310, y = n === 2 ? 52 + i * 48 : 76;
      if (nivel === 2) g.fillStyle(PALETA.salvia, 0.12 + 0.08 * Math.sin(t * 5)).fillCircle(x, y, 28);
      else if (nivel === 1) g.fillStyle(PALETA.ambar, 0.14).fillCircle(x, y, 20);
      else if (nivel === 3) g.fillStyle(0xff7a3c, 0.14 + 0.1 * Math.sin(t * 18)).fillCircle(x, y, 32);
      else if (nivel === 4) for (let k = 0; k < 5; k++) { // humo: 5 bocanadas que suben, crecen y se aclaran (quieto con prefers-reduced-motion: vivoT no avanza)
        const u = (t * 0.6 + k / 5) % 1, lado = 6 + Math.round(u * 3) * 4;
        g.fillStyle(k % 2 ? 0x9aa7bd : 0x5c6a80, 0.85 * (1 - u)).fillRect(Math.round(x - lado / 2 + Math.sin(u * 5 + k * 2) * 10), Math.round(y - 14 - u * 52), lado, lado);
      }
    }
  }

  /**
   * Cadena: batería y 3-4 piezas en serie. Todas se ven sanas (la muerta está abierta por dentro). El hueco rojo con «?» sale en la pieza
   * que el multímetro dijo que no pasa; las que pasan llevan una marca verde. El repuesto soltado ocupa el hueco (el LED se enciende al acertar).
   */
  private pintarCadena(z: ZonaView, nivel: number, elegida: string | undefined) {
    const c = this.ui.circuito.removeAll(true), cad = z.cadena!, hs = huecosCadena(cad.length), y = FILA_CADENA;
    const k = elegida ? Number(elegida[0]) : 0, rep = elegida ? elegida.slice(2) : "";
    this.filaProtoboard(c, z, hs);
    cad.forEach((tipo, i) => {
      const h = hs[i]!, id = i + 1 === k ? rep : tipo, marca = z.reparada ? undefined : this.tramos.get(`${this.clave()}|t${i + 1}`);
      if (marca === false && i + 1 !== k) { // medida y «No pasa»: se ve dañada en su sitio; el «?» marca dónde va el repuesto
        c.add(this.add.rectangle(h.x, h.y, h.w - 4, h.h - 4, PALETA.coral, 0.35).setStrokeStyle(2, ALERTA));
        this.piezaEnFila(c, h.x, id, spriteCadenaDanada(id));
        return void c.add([letras(this, h.x, y + 20, textoPiezaCadena(id), 1.5, ALERTA).setOrigin(0.5, 0), letras(this, h.x, y + 44, "?", 3, ALERTA).setOrigin(0.5)]);
      }
      this.piezaEnFila(c, h.x, id, spriteCadena(id, nivel), id === "ledInv");
      c.add(letras(this, h.x, y + 20, textoPiezaCadena(id), 1.5, GRIS).setOrigin(0.5, 0));
      if (i + 1 === k) return;
      if (marca === undefined) return void c.add(letras(this, h.x, y + 44, "·", 3, GRIS).setOrigin(0.5)); // sin medir
      c.add(img(this, h.x, y + 44, "icono_pasa", 2).setOrigin(0.5));
    });
    const medidas = cad.filter((_, i) => i + 1 !== k && this.tramos.has(`${this.clave()}|t${i + 1}`)).length, v = this.vistasVivas(this.net.estado)[z.zona];
    if (k && !z.reparada && (v?.quemado || v?.cortocircuito)) { // el repuesto no sirvió: el hueco k en rojo y qué reponer (la misma pieza impresa de la muerta)
      const h = hs[k - 1]!;
      c.add([this.add.rectangle(h.x, h.y, h.w - 4, h.h - 4, PALETA.coral, 0.45).setStrokeStyle(2, ALERTA), img(this, h.x, y + 44, "icono_no_pasa", 2).setOrigin(0.5),
        letras(this, 200, 140, `Repón la misma: ${textoPiezaCadena(cad[k - 1]!)}`, 1.5, ALERTA).setOrigin(0.5, 0)]);
    } else if (this.muertaLocalizada()) c.add(letras(this, 180, 140, "Pieza dañada. Cámbiala por una igual.", 1.5, ALERTA).setOrigin(0.5, 0));
    else c.add(letras(this, 200, 140, k ? "Repuesto puesto." : `Medidas: ${medidas}/${cad.length}`, 1.5, GRIS).setOrigin(0.5, 0));
  }

  /**
   * Diagnóstico: batería y 3-4 piezas en serie ya armadas; el LED muestra el síntoma (sin medir no se sabe cuál falla). Bajo cada pieza, su última
   * lectura; la elegida para MARCAR lleva un recuadro amarillo; la que se marcó mal, «Sana». Al acertar, la pieza se ve dañada y se dice qué tenía.
   */
  private pintarDiag(z: ZonaView, elegida: string | undefined) {
    const c = this.ui.circuito.removeAll(true), cad = z.cadena!, hs = huecosDe(z), dos = !!z.rama;
    const k = piezaMarcada(elegida), sana = !z.reparada && this.vistasVivas(this.net.estado)[z.zona] ? piezaMarcada(this.probadas.get(this.clave())) : 0;
    const sintoma = /no enciende/.test(z.enunciado ?? "") ? 0 : /poco/.test(z.enunciado ?? "") ? 1 : /demasiado/.test(z.enunciado ?? "") ? 3 : /quema/.test(z.enunciado ?? "") ? 4 : 2;
    if (dos) this.filaProtoboard(c, z, hs, cablesRamas(hs.filter((h) => h.fila === hs[0]!.fila).map((h) => h.x), hs.filter((h) => h.fila !== hs[0]!.fila).map((h) => h.x), hs[0]!.fila, hs.at(-1)!.fila));
    else this.filaProtoboard(c, z, hs);
    cad.forEach((tipo, i) => {
      const h = hs[i]!, y = h.fila, danada = z.reparada && i + 1 === k, lectura = this.lecturasDiag.get(`${this.clave()}|t${i + 1}`), arriba = dos && i + 1 < z.rama!;
      if (i + 1 === k && !z.reparada) c.add(this.add.rectangle(h.x, h.y, h.w + 2, h.h - 4, PISTA, 0.18).setStrokeStyle(2, PISTA));
      if (danada) c.add(this.add.rectangle(h.x, h.y, h.w - 4, h.h - 4, PALETA.coral, 0.35).setStrokeStyle(2, ALERTA));
      this.piezaEnFila(c, h.x, tipo, danada ? spriteCadenaDanada(tipo) : spriteCadena(tipo, z.reparada || arriba ? 2 : sintoma), false, y); // la rama de arriba está sana: su LED brilla bien
      const nota = i + 1 === sana ? "Sana" : lectura ?? "·";
      if (dos) { // dos ramas: rótulo y, debajo, la lectura, más chicos (las piezas van a 80 px)
        c.add(letras(this, h.x, y + 10, textoPiezaCadena(tipo), 1.25, danada ? ALERTA : GRIS).setOrigin(0.5, 0));
        if (nota !== "·" && !z.reparada) c.add(letras(this, h.x, y + 25, nota, 1.25, nota === "No pasa" ? ALERTA : nota === "Sana" ? PALETA.salvia : PALETA.cian).setOrigin(0.5, 0)); // cian: no parece el rótulo repetido; «mide …» se montaba con la vecina
        return;
      }
      c.add(letras(this, h.x, y + 20, textoPiezaCadena(tipo), 1.5, danada ? ALERTA : GRIS).setOrigin(0.5, 0));
      c.add(letras(this, h.x, y + 36, nota, nota === "·" ? 3 : 1.5, nota === "No pasa" ? ALERTA : nota === "Sana" ? PALETA.salvia : PALETA.marfil).setOrigin(0.5, 0));
    });
    const yInfo = dos ? 64 : 138; // dos ramas: entre las dos filas, a la derecha (la rama de arriba solo tiene 2 piezas)
    if (z.reparada) {
      if (z.averia) c.add(letras(this, 200, dos ? 146 : yInfo, TEXTO_AVERIA[z.averia], dos ? 1.5 : 2, PALETA.salvia).setOrigin(0.5, 0));
      return;
    }
    const q = this.quedanDiag(z);
    c.add(letras(this, dos ? 304 : 200, yInfo, dos ? (q === 1 ? "Queda 1\nmedida" : `Quedan ${q}\nmedidas`) : q === 1 ? "Te queda 1 medida" : `Te quedan ${q} medidas`, dos ? 1.5 : 2, q ? GRIS : ALERTA).setOrigin(0.5, 0).setCenterAlign()); // «quedan»: antes «3/3» parecía las hechas
  }

  /** Averías: batería a la izquierda y los puentes de la fila (riel + → piezas → riel −) metidos en la protoboard. */
  private filaProtoboard(c: Phaser.GameObjects.Container, z: ZonaView, hs: { x: number }[], tramos = cablesCadena(hs.map((h) => h.x))) {
    const bat = spriteBateria(z.volts), g = this.add.graphics();
    pintarTramos(g, tramos);
    c.add([g, img(this, 50, 76, bat, bat === "icono_bateria" ? 4 : 2).setOrigin(0.5), letras(this, 50, 120, textoVolts(z.volts), 2).setOrigin(0.5, 0)]);
  }

  /** Una pieza de la fila con sus patas en los huecos x ± 24; sin sprite (el cable) es un puente verde de hueco a hueco. */
  private piezaEnFila(c: Phaser.GameObjects.Container, x: number, id: string, sp: string | null, giro = false, y: number = FILA_CADENA) {
    const g = this.add.graphics(), led = id === "led" || id === "ledInv";
    if (sp === null) cable(g, PALETA.salvia, [x - 24, y], [x - 24, y - 12], [x + 24, y - 12], [x + 24, y]);
    else g.lineStyle(5, PALETA.noche).lineBetween(x - 24, y, x + 24, y).lineStyle(3, 0xc9c9d4).lineBetween(x - 24, y, x + 24, y); // patas
    for (const px of [x - 24, x + 24]) g.fillStyle(PALETA.noche).fillRect(px - 3, y - 3, 6, 6).fillStyle(0xc9c9d4).fillRect(px - 1, y - 1, 3, 3);
    c.add(g);
    if (sp) c.add(img(this, x, led ? y - 10 : y, sp, 2).setOrigin(0.5).setFlipX(giro));
  }

  /** Tutorial terminado: el árbitro ya despachó su único pod y el «siguiente» no existe. */
  private acabo(p: Pantalla) { return !!this.net.tutorial && !!p.pod && !!p.total && p.pod.numero > p.total; }

  /** Progreso visible (zonas, objetivo, pods del rival) y recompensa inmediata al reparar una zona o despachar un pod. */
  private pintarProgreso(p: Pantalla) {
    const rep = p.pod!.zonas.filter((z) => z.reparada).length;
    const rv = p.rival?.despachados ?? -1;
    if (rv > this.rivalVisto && this.rivalVisto >= 0 && !p.practica) this.avisoRival(`${nombreRival(p.rival, this.net.botDificultad)} reparó el pod ${rv}`);
    this.rivalVisto = rv;
    if (Object.values(p.vistas).some((v) => v.aguja !== "correcto")) this.sucio = true;
    if (p.despachados > this.despachadosVistos && p.enojados > this.enojadosVistos) { // pod perdido por tiempo: sin puntos, sin récord y la racha se rompe
      this.enojadosVistos = p.enojados;
      const antes = this.podPrevio, sin = antes?.zonas.filter((z) => !z.reparada) ?? [];
      if (sin.length && !this.tut?.activo) this.mostrarPista(sin.map((z) => `Se acabó el tiempo. En la zona ${nombreZona(antes!, z).replace("Diagnóst.", "Diagnóstico")}: ${solucion(z)}`), 0, false, "ASÍ SE RESOLVÍA", true);
      this.sucio = false;
      this.racha = rachaLlamas(this.racha, false);
    } else if (p.despachados > this.despachadosVistos) {
      if (!this.tut?.activo && !this.guiaP && Date.now() >= this.porqueHasta) this.chispa.callar();
      const limpio = !this.sucio, d = conDoble(this.net.mejoras, puntosPod(limpio, p.practica));
      this.net.mejoras = d.a;
      this.net.extra += d.extra;
      this.flotar(`+${d.pts} puntos`);
      this.racha = rachaLlamas(this.racha, limpio);
      this.net.mejorRacha = Math.max(this.net.mejorRacha, this.racha);
      this.sucio = false;
      if (!this.net.tutorial && !p.oleadas) this.anotarTiempo(p);
      // Poderes entre pods: cada LIMPIOS_POR_PODER pods limpios ACUMULADOS de la práctica (un fallo no los reinicia; no tras el último, que termina la partida).
      if (limpio && p.practica && !this.net.tutorial) this.net.limpiosAcum++;
      if (limpio && p.practica && !this.net.tutorial && tocaMejora(this.net.limpiosAcum) && !(p.total && p.despachados >= p.total)) this.ofertar();
    } else if (rep > this.reparadasVistas) { if (!this.tut?.activo && !this.guiaP) this.chispa.callar(); this.destello(); this.reparado(); this.explicar(); this.programarAvance(); }
    // Bot y duelo: el árbitro ofrece 2 poderes cada LIMPIOS_POR_PODER pods limpios (y aplica la desventaja al rival); se elige 1 con la misma pantalla de la práctica.
    const oferta = this.net.ofertaDuelo;
    if (oferta && oferta !== this.ofertaVista) { this.ofertaVista = oferta; this.cerrarOferta = this.ofertar(oferta, (m) => this.net.elegirMejoraDuelo(m as MejoraDuelo), true); }
    else if (!oferta && this.cerrarOferta) { this.cerrarOferta(); this.cerrarOferta = undefined; } // la oferta caducó o ya se eligió: fuera la pantalla
    if (this.net.hayMas > this.hayMasVistas) { // la primera falla cedió: sale la segunda y se vuelve a elegir pieza
      this.hayMasVistas = this.net.hayMas; this.rachaAyuda = SIN_RACHA; // acertó la primera falla: la ayuda empieza de cero
      this.elegidas.delete(`${p.pod!.numero}-${this.net.segunda?.zona}`);
      this.probadas.delete(`${p.pod!.numero}-${this.net.segunda?.zona}`);
      this.limpiarMedida();
      this.destello();
      this.flotar("¡Hay más!");
    }
    if (this.net.diagnosticos > this.diagVistos) {
      this.diagVistos = this.net.diagnosticos;
      this.destello();
      this.flotar(`Diagnóstico +${DIAGNOSTICO}`);
    }
    this.ui.llamas.forEach((l, i) => l.setAlpha(i < this.racha ? 1 : 0.35));
    this.despachadosVistos = p.despachados;
    this.reparadasVistas = rep;
    this.podPrevio = p.pod ?? undefined;
  }

  /**
   * Elige 1 de hasta 3 mejoras al azar; el reloj del siguiente pod empieza al elegir.
   * `discreto` (oferta del árbitro: bot o duelo, el reloj sigue): panel chico y translúcido sobre la bahía, sin tapar el tablero.
   */
  private ofertar(op: Mejora[] = ofrecer(this.net.mejoras), elegirla = (m: Mejora) => this.net.elegirMejora(m), discreto = false) {
    if (!op.length) return undefined;
    const { width, height } = this.scale.gameSize, cx = width / 2, cy = height / 2, partes: Phaser.GameObjects.GameObject[] = [];
    const poner = <T extends Phaser.GameObjects.GameObject>(g: T) => { partes.push(g); (g as unknown as Phaser.GameObjects.Components.Depth).setDepth(960); return g; };
    this.quitarAviso(); this.ofertaAbierta = true;
    const alto = discreto ? 50 : 96, fila = discreto ? 46 : 80, y0 = discreto ? 184 : cy - 90, titulo = discreto ? y0 - 38 : cy - 170;
    if (discreto) poner(this.add.rectangle(cx, y0 - 52 + (op.length * alto + 38) / 2, 344, op.length * alto + 38, PALETA.noche, 0.96).setStrokeStyle(2, PISTA).setInteractive()); // solo el panel; el resto sigue jugable
    else poner(this.add.rectangle(cx, cy, width, height, PALETA.noche, 0.94).setInteractive()); // tapa y bloquea lo de abajo
    const env = this.net.estado.enviado, envio = discreto && env && ahoraJuego() < env.hasta; // en el duelo el poder llega junto al sabotaje: el cartel de «enviado» quedaba tapado
    poner(letras(this, cx, envio ? titulo - 6 : titulo, "ELIGE UN PODER", discreto ? 2 : 3, PISTA).setOrigin(0.5));
    if (envio) { const t = letras(this, cx, titulo + 10, avisoEnviado(env.tipo, this.net.botDificultad ? "el BOT" : "tu rival"), 1, PALETA.cian).setOrigin(0.5); poner(t.setScale(Math.min(1, 250 / t.width))); } // largo («enfriamiento largo»): se achica
    const cerrar = () => {
      this.ofertaAbierta = false;
      this.input.keyboard?.off("keydown-ESC", cerrar);
      partes.forEach((g) => g.destroy());
      if (!discreto) this.podDesde = ahoraJuego(); // con oferta del árbitro el reloj no se detuvo
    };
    this.input.keyboard?.on("keydown-ESC", cerrar); // sin elegir: ESC o la X
    const xc = discreto ? cx + 156 : width - 28, yc = discreto ? y0 - 38 : 28;
    poner(marco(this, xc, yc, "boton_secundario", 30, 26));
    poner(letras(this, xc, yc, "X", 2).setOrigin(0.5));
    poner(toque(this, xc, yc, 40, 36, () => { sonar("clic"); cerrar(); this.pintar(this.net.estado); }));
    op.forEach((m, i) => {
      const y = y0 + i * alto, d = MEJORAS[m], dy = discreto ? 9 : 14;
      poner(this.add.graphics().fillStyle(PALETA.noche, 1).fillRoundedRect(cx - 160, y - fila / 2, 320, fila, 10).lineStyle(1.5, COLOR_MEJORA[m]).strokeRoundedRect(cx - 160, y - fila / 2, 320, fila, 10)); // fila sobria con el color de la mejora en un contorno fino
      const tx = cx + 30, ajusta = (t: Phaser.GameObjects.BitmapText) => { if (t.width > 246) t.setScale(t.scaleX * 246 / t.width); return t; }; // icono a la izquierda (dentro de la fila): el texto cabe en 246 px
      poner(this.iconoMejora(m, cx - 128, y, discreto ? 1.5 : 2.5));
      poner(ajusta(letras(this, tx, y - dy, d.nombre, discreto ? 2 : 2.5, PISTA).setOrigin(0.5)));
      poner(ajusta(letras(this, tx, y + dy, d.texto, discreto ? 1.5 : 2, PALETA.marfil).setOrigin(0.5))); // blanco y una sola línea
      poner(toque(this, cx, y, 320, fila, () => {
        sonar("clic");
        elegirla(m);
        cerrar();
        this.animarMejora(m);
        this.pintar(this.net.estado);
      }));
    });
    return cerrar;
  }

  /**
   * Poderes a la vista: cada poder activo dibuja su efecto sobre la nave (escudo = burbuja, multímetro = rayos cian, enfriamiento = escarcha, doble = halo y «X2»),
   * la desventaja que sufres se ve sobre tu nave y la que aplicaste (o el poder del rival) sobre su marcador. ~10 repintados por segundo; con movimiento reducido, solo al cambiar.
   */
  private pintarPoderes(p: Pantalla, ahora: number, juego: number) {
    const f = this.fx, a = this.net.mejoras, compite = !!p.rival && !p.practica && !p.oleadas, viva = !!this.podC?.active && p.fase === "taller" && !this.acabo(p);
    const sab = sabotajeActivo(p, juego) && p.sabotaje!.tipo !== "humo" ? p.sabotaje!.tipo : undefined; // el humo ya tiene su nube
    const rSab = compite ? p.rival!.sabotaje ?? (p.enviado && juego < p.enviado.hasta ? p.enviado.tipo : undefined) : undefined, rMej = compite ? p.rival!.mejora : undefined;
    if (f.escudo && !a.escudo && p.despachados === f.desp && viva) this.romperEscudo(); // se gastó sin despachar: absorbió una quemada
    f.escudo = a.escudo; f.desp = p.despachados;
    const multi = this.ui.fila.visible && this.ui.panel.visible ? { x: this.ui.panel.x + 180, y: this.ui.panel.y + this.ui.fila.y + 164, w: 212, h: 84 } : null;
    const dx = viva && !this.enRuta(p) ? Math.round(this.podC!.x - POD_X) : 0, clave = JSON.stringify([viva, a, sab, rSab, rMej, dx, multi?.y]);
    const algo = Object.values(a).some(Boolean) || !!sab || !!rSab || !!rMej;
    if (clave === f.clave && (REDUCIDO || !algo || ahora - f.t < 90)) return; // nada nuevo que pintar (o aún no toca el siguiente cuadro)
    f.clave = clave; f.t = ahora;
    const t = REDUCIDO ? 0 : ahora, e = { cx: 206 + dx, cy: 230, rx: 152, ry: 46 };
    f.nave.clear(); f.util.clear();
    if (viva) { pintarNave(f.nave, e, a, sab, t); pintarHerramientas(f.util, a, multi, { x: 6, y: 262 }, t); }
    f.x2.setVisible(viva && a.doble).setPosition(e.cx + e.rx * 0.78, e.cy - e.ry - 6);
    pintarRival(f.rival, { x: 2, y: 63, w: 46, h: 14 }, rMej, rSab, t); // justo bajo el nombre del rival: encima lo volvía ilegible y en todo el carril tapaba la carrera
  }

  /** El escudo absorbió una pieza quemada: la burbuja estalla en trozos (10 rectángulos reutilizados). */
  private romperEscudo() {
    this.flotar("¡Escudo roto!");
    if (REDUCIDO) return;
    this.fx.trozos.forEach((r, i) => {
      const ang = (i / this.fx.trozos.length) * Math.PI * 2, x = 206 + Math.cos(ang) * 162, y = 230 + Math.sin(ang) * 50;
      this.tweens.killTweensOf(r);
      r.setPosition(x, y).setAlpha(1).setAngle(0).setScale(1).setVisible(true);
      this.tweens.add({ targets: r, x: x + Math.cos(ang) * 46, y: y + Math.sin(ang) * 34 + 14, angle: 180, alpha: 0, scale: 0.4, duration: 520, ease: "Cubic.Out", onComplete: () => r.setVisible(false) });
    });
  }

  /** Icono de una mejora dibujado con rectángulos: placa de su color con la etiqueta; `k` = tamaño (1 = 22 px). */
  private iconoMejora(m: Mejora, x: number, y: number, k = 1) {
    const c = COLOR_MEJORA[m], t = letras(this, 0, 0, MEJORAS[m].tag, Math.max(1, Math.floor(k * 0.75)), c).setOrigin(0.5), w = Math.max(22 * k, t.width + 8), h = 22 * k;
    return this.add.container(x, y, [this.add.rectangle(0, 0, w, h, PALETA.noche).setStrokeStyle(2, c), this.add.rectangle(0, 0, w - 4, h - 8 * k, c, 0.25), t]);
  }

  /** Al elegir una mejora: icono grande que salta sobre la nave con su nombre y se desvanece; el indicador queda en el HUD mientras esté activa. */
  private animarMejora(m: Mejora) {
    const ico = this.iconoMejora(m, 180, POD_Y + 60, 4).setDepth(965).setScale(0.3), nom = letras(this, 180, POD_Y + 120, MEJORAS[m].nombre.toUpperCase(), 2, COLOR_MEJORA[m]).setOrigin(0.5).setDepth(965);
    this.ui.escena.add([ico, nom]);
    this.tweens.add({ targets: ico, scale: 1, duration: 260, ease: "Back.Out" });
    this.tweens.add({ targets: [ico, nom], alpha: 0, y: "-=30", delay: 1100, duration: 500, onComplete: () => { ico.destroy(); nom.destroy(); } });
    const h = this.mejoraIconos.get(m);
    if (h) this.tweens.add({ targets: h, scale: { from: 2, to: 1 }, duration: 350, ease: "Back.Out" });
  }

  /** Récord personal: guarda el tiempo del pod despachado (`p.despachados` = su número) y muestra la medalla frente a la marca anterior. */
  private anotarTiempo(p: Pantalla) {
    const ms = ahoraJuego() - this.podDesde, alias = (p.alias ?? "").trim() || "Aprendiz";
    this.net.podMs.push(ms);
    const r = registrarTiempo(cargarPerfil(alias), p.nivel, p.despachados, ms);
    guardarPerfil(r.perfil);
    const x = letras(this, 180, 226 - SUBE_POD, `${tiempoPod(ms)}${r.medalla ? ` ${r.medalla.toUpperCase()}` : ""}`, 2, GRIS).setOrigin(0.5).setDepth(950);
    const m = r.medalla && img(this, 180, 262 - SUBE_POD, `medalla_${r.medalla}`, 3).setDepth(950);
    this.ui.escena.add(m ? [x, m] : [x]);
    this.tweens.add({ targets: m ? [x, m] : [x], y: "-=50", alpha: 0, duration: 1800, ease: "Cubic.Out", onComplete: () => { x.destroy(); m?.destroy(); } });
  }

  /** Zona reparada: destello blanco sobre la bahía, «¡REPARADO!» que salta y Chispa da un brinco feliz. */
  private reparado() {
    const e = this.ui.escena, y = POD_Y + 104; // sobre el vientre de la nave: bajo el globo de Chispa («¡Racha…!»)
    if (!this.tut?.activo && !this.guiaP) { this.chispa.poner("feliz"); this.chispa.animar(); this.chispaHasta = Date.now() + 1200; }
    const quedan = this.net.estado.pod?.zonas.some((x) => !x.reparada);
    const t = letras(this, 180, y, quedan ? "¡ZONA LISTA!" : "¡REPARADO!", 4, PALETA.salvia).setOrigin(0.5).setDropShadow(2, 2, OSCURO, 1).setDepth(951);
    const f = this.add.rectangle(180, y, t.width + 24, t.height + 14, PALETA.noche, 0.9).setStrokeStyle(2, PALETA.salvia).setDepth(950);
    e.add([f, t]);
    if (REDUCIDO) { this.time.delayedCall(900, () => { t.destroy(); f.destroy(); }); return; }
    const luz = this.add.rectangle(180, POD_Y + 40, 360, 160, PALETA.marfil, 0.6).setDepth(949);
    e.add(luz);
    this.tweens.add({ targets: luz, alpha: 0, duration: 260, onComplete: () => luz.destroy() });
    this.tweens.add({ targets: [t, f], scale: { from: 0.4, to: 1 }, duration: 260, ease: "Back.Out" });
    this.tweens.add({ targets: [t, f], alpha: 0, y: y - 18, delay: 800, duration: 300, onComplete: () => { t.destroy(); f.destroy(); } });
  }

  /** Estrellas que saltan del pod al reparar una zona (sin arte nuevo: cuadritos amarillos). */
  private destello() {
    const e = this.ui.escena;
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2, c = this.add.rectangle(180, POD_Y + 40, 8, 8, PISTA).setDepth(950);
      e.add(c);
      this.tweens.add({ targets: c, x: 180 + Math.cos(a) * 90, y: POD_Y + 40 + Math.sin(a) * 60, alpha: 0, angle: 180, duration: 600, ease: "Cubic.Out", onComplete: () => c.destroy() });
    }
  }

  /**
   * Avisos pasajeros (rival, puntos, racha, poder): en fila, uno a la vez y en el mismo sitio. Antes salían cada uno por su lado y se
   * encimaban entre sí y sobre la pista o la oferta de poder; ahora esperan a que se cierren.
   */
  private anunciar(t: string, fondo: number = PALETA.noche, tinta: number = PISTA) {
    this.colaAvisos.push({ t, fondo, tinta });
    if (this.colaAvisos.length > 3) this.colaAvisos.shift();
    this.siguienteAviso();
  }
  private quitarAviso() {
    if (this.toast?.active) { this.tweens.killTweensOf(this.toast); this.toast.destroy(); }
    this.toast = undefined;
  }
  private siguienteAviso() {
    if (this.toast?.active || !this.colaAvisos.length || this.ofertaAbierta || this.pistaC || this.tablaC) return;
    const a = this.colaAvisos.shift()!, x = letras(this, 0, 0, a.t, 2, a.tinta).setOrigin(0.5).setCenterAlign().setMaxWidth(320);
    const f = this.add.rectangle(0, 0, Math.min(348, x.width + 24), x.height + 14, a.fondo, 0.97).setStrokeStyle(2, PALETA.marfil);
    // Con el panel del tutorial a la vista (depth 900) queda por debajo: nunca tapa su texto ni «Saltar tutorial».
    const c = this.toast = this.add.container(180, 300 - SUBE_POD, [f, x]).setDepth(this.guia.caja.visible ? 880 : 971);
    this.tweens.add({ targets: c, alpha: 0, delay: 1100, duration: 300, onComplete: () => { c.destroy(); if (this.toast === c) this.toast = undefined; } });
  }
  private avisoRival(t: string) {
    if (this.net.estado.aviso !== AVISO_ENOJADO) this.anunciar(t, COLOR_RIVAL, OSCURO);
  }
  private flotar(t: string) { this.anunciar(t); }

  /**
   * CHECK. Con la zona reparada (luz verde) despacha el pod o pasa a la siguiente zona sin reparar. Si no, VALIDA: manda la pieza o el
   * montaje puesto al árbitro (el único `test`: luz, penalización y enfriamiento solo ocurren aquí; colocar y medir son libres).
   */
  /** CHECK valida; con la zona en verde sigue diciendo CHECK (el avance es automático) y no muestra la espera de un fallo anterior. */
  private rotuloCheck(z: ZonaView | undefined) {
    const t = z?.reparada ? (this.tut?.activo ? "CHECK" : "SIGUIENTE") : textoCheck(this.net.estado.esperaHasta, ahoraJuego());
    return z && !z.reparada && esDiagnostico(z.circuito) && t === "CHECK" ? "MARCAR" : t; // Diagnóstico: CHECK confirma la pieza elegida
  }

  /** Tutorial: hay una pieza puesta que no es la del paso, así que CHECK no valida (antes no decía por qué). */
  private piezaEquivocada(): boolean {
    const p = this.tut?.activo ? actual(this.tut).pide : undefined, puesta = this.elegidas.get(this.clave());
    return typeof p === "object" && !!puesta && !puesta.endsWith(p.arrastrar);
  }
  private pulsarCheck() {
    const z = this.zonaActual();
    if (!z) return;
    if (z.circuito === "placa3" && this.ui.tablero3.prediciendo) return this.avisar("Primero cierra la hoja y predice."); // si no, CHECK lo contaba sin predecir
    const no = permite(this.tut, "check", this.estTut());
    if (no && this.piezaEquivocada()) return this.avisar("Con esa pieza no: cámbiala por otra y pulsa CHECK.");
    if (no) { const pista = this.montajeZona().piezas.length ? this.pistaDePlaca(z, 1) : null; return pista ? this.mostrarPista([pista], 0, true) : this.avisar(no); } // placa a medias: dice qué falta (antes no pasaba nada)
    if (!z.reparada) return this.probarZona(z);
    sonar("clic");
    this.avanzarPod(); // un toque impaciente en el verde no espera la pausa (avanzarPod no despacha dos veces)
  }

  /** Verde: despacha el pod o pasa a la zona sin reparar. Lo llama el temporizador del veredicto verde o un toque en CHECK. */
  private avanzarPod() {
    this.avance?.remove(); this.avance = undefined;
    const p = this.net.estado;
    if (despachable(p)) return this.net.despachar(); // despachar() marca `despachando`: la segunda llamada ya no entra
    const sig = p.pod?.zonas.find((x) => !x.reparada);
    if (sig) { this.zona = sig.zona; this.limpiarMedida(); this.net.limpiarAviso(); this.pintar(p); }
  }

  /** CHECK dio verde: tras una pausa breve para verlo avanza solo. Si el pod ya cambió, no hace nada; la escena lo cancela al cerrarse. */
  private programarAvance() {
    const num = this.net.estado.pod?.numero;
    this.avance?.remove();
    const ya = () => {
      this.avance = undefined;
      if (this.net.estado.pod?.numero !== num) return;
      // Tutorial: el despacho espera al paso CHECK («Primeros pasos» enseña antes el multímetro con la aguja en verde).
      if (this.tut?.activo && actual(this.tut).objetivo !== "contador") { this.avance = this.time.delayedCall(500, ya); return; }
      this.avanzarPod();
    };
    this.avance = this.time.delayedCall(this.tut?.activo ? AVANCE_TUT_MS : AVANCE_MS, ya);
  }

  /** La perilla se cerró sola (verde sostenido o quemada): manda el paso al árbitro, que juzga con el mismo motor. */
  private probarPerilla(paso: number) {
    const z = this.zonaActual();
    if (!z || z.reparada || this.net.estado.esperaHasta > ahoraJuego()) return;
    const no = permite(this.tut, "check", this.estTut());
    if (no) return this.avisar(no);
    sonar("clic");
    this.net.probar(z.zona, String(paso)); this.intento = true; this.pintar(this.net.estado);
  }

  private probarZona(z: ZonaView) {
    const e = this.eleccion(z), falta = this.net.estado.esperaHasta - ahoraJuego(), placa = conPlaca(z.circuito);
    if (!e && z.circuito === "placa3") return this.avisar(faltaPlaca3(this.montajeZona())!);
    if (!e && esDiagnostico(z.circuito)) return this.avisar("Toca la pieza averiada y luego MARCAR.");
    if (!e) return this.avisar(placa ? faltaColocar(this.puestasZona(), z.circuito) ?? faltaCablear(this.cablesZona(), z.circuito, cargasPuestas(this.puestasZona())) : z.circuito === "cadena" ? "Arrastra un repuesto al hueco rojo" : "Arrastra una pieza al hueco rojo");
    if (falta > 0) return this.avisar(`Espera ${Math.ceil(falta / 1000)} s y vuelve a pulsar CHECK`);
    if (e === this.probadas.get(this.clave())) return this.avisar(placa || z.circuito === "placa3" ? "Nada cambió. Cambia una pieza o un cable." : "Ya validaste esa. Cambia la pieza.");
    sonar("clic");
    this.net.probar(z.zona, e); this.intento = true; this.probadas.set(this.clave(), e); this.pintar(this.net.estado);
  }

  /** Dibujo de una opción de la gaveta; el LED, el cable y el empalme (sin sprite del kit) van sobre una placa oscura para que se lean sobre el botón claro. */
  private dibujoOpcion(m: ReturnType<typeof montajeOpcion>, x: number, y: number) {
    const placa = m.elementos.every((e) => e.diodo || e.fusible) ? [this.add.rectangle(x, y, m.ancho + 16, m.elementos[0]?.fusible ? 40 : 34, 0x262d45)] : [];
    return [...placa, ...pintarMontaje(this, m, x, y)];
  }

  /**
   * Lupa dentro de la placa (bajo la resistencia): las 3 bandas con su color escrito y su cifra, y el valor.
   * `apilada` (protegido): en columna, porque el montaje de la carga ocupa la derecha.
   */
  private pintarLupa(ohms: number, apilada = false) {
    if (apilada) return this.miniResistencia(ohms, 150, 84, "");
    const bs = bandasLupa(ohms), X = [122, 156, 190, 236];
    const partes: Phaser.GameObjects.GameObject[] = [this.add.rectangle(180, 121, 200, 3, 0xc9c9d4), this.add.rectangle(180, 121, 164, 28, 0xd9b27c).setStrokeStyle(2, OSCURO)];
    bs.forEach((b, i) => partes.push(this.add.rectangle(X[i]!, 121, 13, 28, b.hex).setStrokeStyle(1, OSCURO)));
    // Los colores también escritos (no depender solo de verlos); cifras y valor, no.
    const nombres = letras(this, 180, 145, leerColores(ohms).replace(/-/g, " - "), 1, OSCURO).setOrigin(0.5);
    partes.push(this.add.rectangle(180, 145, nombres.width + 6, 13, 0xf0e8d4, 0.94), nombres);
    return this.add.container(10, 0, partes); // el cable azul baja por x≈77
  }
  /** Resistencia pequeña con sus colores y sus nombres (diodo y divisor, donde no cabe la grande). */
  private miniResistencia(ohms: number, x: number, y: number, rotulo: string) {
    const bs = bandasLupa(ohms), partes: Phaser.GameObjects.GameObject[] = [this.add.rectangle(x, y, 100, 2, 0xc9c9d4), this.add.rectangle(x, y, 80, 14, 0xd9b27c).setStrokeStyle(2, OSCURO)];
    bs.forEach((b, i) => partes.push(this.add.rectangle(x - 26 + [0, 14, 28, 52][i]!, y, 8, 14, b.hex).setStrokeStyle(1, OSCURO)));
    if (rotulo) partes.push(letras(this, x - 56, y, rotulo, 1, OSCURO).setOrigin(1, 0.5));
    const texto = letras(this, rotulo ? x + 48 : x, rotulo ? y : y + 16, leerColores(ohms), 1, OSCURO).setOrigin(rotulo ? 0 : 0.5, 0.5); // con rótulo (divisor, dos filas) al lado
    partes.push(this.add.rectangle(texto.x, texto.y, texto.width + 6, 13, 0xf0e8d4, 0.94).setOrigin(texto.originX, 0.5), texto);
    return this.add.container(0, 0, partes);
  }

  /** Pieza que se arrastra: el mismo dibujo y rótulo del botón de la gaveta, sobre un botón claro. */
  private fantasma(c: Circuito, pieza: string) {
    const m = montajeOpcion(c, pieza, AJUSTES_GAVETA.ocultarValor), rotulo = textoRotulo(pieza, c), hay = m.elementos.length + m.cables.length > 0;
    return this.add.container(0, 0, [this.add.rectangle(3, 3, 104, GH, 0x000000, 0.45), marco(this, 0, 0, "boton_primario", 104, GH), // sombra: «levantada»
      this.contorno(this.add.graphics(), 0, 0, 104, GH), ...(hay ? this.dibujoOpcion(m, 0, rotulo ? -8 : 0) : []),
      ...(rotulo ? [letras(this, 0, hay ? 17 : 0, rotulo, 2, OSCURO).setOrigin(0.5)] : [])]);
  }

  /** «Esto se arrastra»: 6 puntitos de agarre (2x3) arriba a la izquierda del rectángulo centrado (sin marco punteado). */
  private contorno(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number) {
    g.fillStyle(CIAN, 0.6);
    for (let i = 0; i < 6; i++) g.fillRect(x - w / 2 + 5 + (i % 2) * 5, y - h / 2 + 5 + Math.floor(i / 2) * 5, 3, 3);
    return g;
  }

  /** Pod o zona nueva: la gaveta (350 ms) y el multímetro (700 ms) aparecen con fundido tras el circuito. Los toques siguen activos (solo cambia el alpha). */
  private aparecer() {
    [this.ui.gavetaC, this.ui.fila].forEach((o, i) => {
      this.tweens.killTweensOf(o);
      o.setAlpha(REDUCIDO ? 1 : 0);
      if (!REDUCIDO) this.tweens.add({ targets: o, alpha: 1, delay: 350 * (i + 1), duration: 250 });
    });
  }

  /** Áreas táctiles de la gaveta y de CHECK: >= 44 px en pantalla (el lienzo se escala con FIT) sin solaparse. */
  private ajustarGolpes() {
    const h = Math.ceil(Math.max(48, 44 * this.scale.displayScale.y));
    if (h === this.golpe) return;
    this.golpe = h;
    const hg = Math.max(GH, h);
    for (const o of this.ui.opciones) o.zona.setSize(o.zona.width, hg).setY(GY + (GH - hg) / 2); // crece hacia arriba (ver pintar)
    // CHECK empieza donde acaba la gaveta (GY + hg/2).
    for (const z of this.ui.golpes) z.setSize(z.width, h).setY(Math.max(CHECK_Y, GY + hg / 2 + h / 2));
    for (const z of this.guia.zonas) z.setSize(z.width, Math.max(56, h));
  }

  private cancelarCuenta() { window.clearTimeout(this.timerSalirBasico); if (this.cuenta) this.cuenta.t.setText(this.cuenta.base); this.cuenta = undefined; }

  /** Tras un tutorial: sigue jugando en lugar de volver al menú (JUGAR SOLO: la partida; Aprender: práctica del nivel de la mecánica). */
  private seguir(id: string) {
    const m = mecanica(id), d = id === "basico" ? this.net.despues : null, sig = d ? null : parteSiguiente(id);
    if (d) d(); else if (sig) void this.net.practicar(this.aliasPerfil(), mecanica(sig)!.nivel, true, false, sig); // la próxima parte del mismo tutorial
    else if (m) void this.net.practicar(this.aliasPerfil(), m.nivel);
  }

  /** Sin caja de texto: Chispa dice el paso. Quedan solo botones pequeños (depth 960, sobre el velo) en un contenedor en (180, PANEL_Y - 50). */
  private crearGuia() {
    const caja = this.add.container(180, PANEL_Y - 50).setVisible(false).setDepth(960);
    const boton = (x: number, fondo: string, color: number, fn: () => void, w = 100, y = 0, k = 2) => {
      const t = letras(this, x, y, "", k, color).setOrigin(0.5);
      return { t, partes: [marco(this, x, y, fondo, w, 32), t, toque(this, x, y, w, 48, fn)] as Phaser.GameObjects.GameObject[] };
    };
    const alias = () => this.aliasPerfil();
    const saltarB = boton(138, "boton_secundario", PALETA.marfil, () => { const d = this.tut?.id === "basico" ? this.net.despues : null; if (d) d(); else void this.net.salir(); }, 76, 52 - (PANEL_Y - 50), 1.5); // «SALTAR»: arriba a la derecha (318, 52), tapa «Salir» del HUD; vuelve al menú, salvo «Primeros pasos» desde JUGAR SOLO (sigue a la partida)
    // Solo en el paso final (`fin`): los demás avanzan cuando el Taller confirma la acción (tutorial.ts, avanzar).
    // Siguiente mecánica (se oculta en la última), práctica normal del nivel de la mecánica y menú.
    const finB = [-112, 0, 112].map((x, k) => boton(x, k ? "boton_secundario" : "boton_primario", k ? PALETA.marfil : OSCURO, () => {
      this.cancelarCuenta();
      const t = this.tut, id = t?.activo && esFin(t) ? t.id : null, m = id ? mecanica(id) : undefined;
      if (!id || !m) return;
      const sig = siguiente(id), ms = sig ? mecanica(sig) : undefined;
      if (k === 0 && parteSiguiente(id) && !this.net.despues) this.seguir(id);
      else if (k === 0 && sig && ms) void this.net.practicar(alias(), ms.nivel, true, false, sig);
      else if (k === 1) void this.net.practicar(alias(), m.nivel);
      else if (k === 2) id === "basico" ? this.seguir(id) : void this.net.salir();
    }));
    // Esquema «paralelo» (solo en su paso): carril + rojo y − azul con dos luces entre ambos, cada una unida arriba al carril + y abajo al carril −.
    const r = (x: number, y: number, w: number, h: number, c: number) => this.add.rectangle(x, y, w, h, c);
    const esquema = this.add.container(98, -8, [
      r(0, -22, 76, 4, PALETA.coral), r(0, 22, 76, 4, 0x3b82f6),
      ...[-18, 18].flatMap((x) => [r(x, -11, 4, 18, PALETA.coral), r(x, 0, 14, 14, PALETA.ambarClaro).setStrokeStyle(2, PALETA.marfil), r(x, 11, 4, 18, 0x3b82f6)]),
      letras(this, 52, -22, "+", 2, PALETA.coral).setOrigin(0.5), letras(this, 52, 22, "-", 2, 0x3b82f6).setOrigin(0.5),
    ]).setVisible(false);
    caja.add([esquema, ...saltarB.partes, ...finB.flatMap((b) => b.partes)]);
    const resaltes = [0, 1].map(() => marco(this, 0, 0, "recuadro_resaltado", 100, 100).setVisible(false).setDepth(890));
    this.tweens.add({ targets: resaltes, alpha: 0.35, duration: 500, yoyo: true, repeat: -1 });
    // Guía en partida (mecánica nueva): Chispa dice el paso, el velo ilumina el foco; SALTAR / OK (o tocar el velo) siguen.
    const pc = this.add.container(180, PANEL_Y - 50).setVisible(false).setDepth(960);
    const pSaltar = boton(-64, "boton_secundario", PALETA.marfil, () => { try { localStorage.setItem("cs.sinGuia", "1"); } catch { /* sin disco: vale para esta guía */ } this.cerrarGuiaPartida(); }, 112), pOk = boton(64, "boton_primario", OSCURO, () => this.siguienteGuiaPartida(), 112);
    pSaltar.t.setText("OMITIR GUÍA"); pOk.t.setText("ENTENDIDO"); // antes «SALTAR / OK»: no decía qué se saltaba
    pc.add([...pSaltar.partes, ...pOk.partes]);
    this.guia = { caja, esquema, saltar: saltarB, fin: finB, resaltes, zonas: [saltarB, ...finB, pSaltar, pOk].map((b) => b.partes[2]) as Phaser.GameObjects.Zone[], chispa: this.chispa,
      partida: { caja: pc } };
  }

  /** ¿El paso (del tutorial o de la guía) señala el botón Continuidad en lugar de Tensión? */
  private contPaso(): boolean {
    const g = this.guiaP, t = this.tut;
    if (g) return g.pasos[g.i]!.cont;
    if (!t?.activo) return this.flechaViva()?.cont ?? this.senalAyudaViva()?.cont ?? false;
    const p = actual(t);
    return p.objetivo === "tension" && /continuidad/i.test(`${p.titulo} ${p.texto}`);
  }

  /** Huecos del velo (esquina + tamaño, lienzo) del paso del tutorial o de la guía; null = sin velo. Orden de lectura: circuito → gaveta → multímetro → CHECK. */
  private focos(placa: boolean): Rect[] | null {
    const z = this.zonaActual(), t = this.tut, g = this.guiaP;
    if (!z) return null;
    let o: Objetivo, cont = this.contPaso(), arrastra = false, quita = false;
    if (g) o = g.pasos[g.i]!.obj;
    else if (t?.activo && !esFin(t) && !actual(t).libre) { const p = actual(t); o = p.objetivo; arrastra = typeof p.pide === "object"; quita = cont && /quita/i.test(p.texto); }
    else return null;
    const P = this.ui.panel, p3 = z.circuito === "placa3";
    // Tras un CHECK que no dio verde el paso «Valida» sigue vigente: el panel entero se ilumina para corregir (si no, el velo se traga todo menos CHECK).
    const corrige = !g && o === "check" && this.pruebas > 0 && !z.reparada;
    if (corrige) { o = "gaveta"; arrastra = true; }
    // Placa y protoboard: se arrastra y se cablea por todo el panel; solo CHECK y el multímetro tienen foco propio.
    const rs = (placa || p3) && !["check", "tension", "multimetro"].includes(o) ? [[P.x + 180, P.y + PANEL_H / 2, 360, PANEL_H] as Rect4] : this.rectas(o, placa, cont);
    if (p3 && o === "gaveta") rs.push(this.rectas("gaveta", placa, cont)[0]!); // las pestañas de gaveta quedan fuera del panel: sin hueco el velo se traga el toque
    if (corrige) rs.push(...this.rectas("check", placa, cont), ...this.rectas("multimetro", placa, cont)); // CHECK y la luz siguen a mano
    if (arrastra && !placa && !p3) rs.push(...this.rectas("gaveta", placa, cont), ...this.rectas("circuito", placa, cont)); // de la pieza al hueco
    if (o === "check") rs.push(...this.rectas("multimetro", placa, cont)); // la luz del multímetro dice el veredicto
    if (quita) rs.push(this.rectas("pieza", placa, cont)[0]!); // «Continuidad: quita la pieza»
    if (["tension", "pieza", "carga", "cadena"].includes(o) && this.ui.fila.visible) rs.push(...this.rectas("multimetro", placa, cont)); // la lectura entera, no solo su centro
    rs.push([P.x + 180, P.y + this.ui.aviso.y + 16, 344, 36]); // el aviso bajo el multímetro («Ahora toca…», la lectura): nunca atenuado
    return rs.map(([x, y, w, h]) => ({ x: x - w / 2, y: y - h / 2, w, h }));
  }

  /** Recoloca el velo (pool de Rectangle a depth 880 que tragan los toques fuera del foco) con fundido de 200 ms. */
  private pintarVelo(huecos: Rect[] | null) {
    const clave = huecos ? JSON.stringify(huecos) : "";
    if (clave === this.veloClave) return;
    const antes = this.veloClave;
    this.veloClave = clave;
    const { width, height } = this.scale.gameSize, rs = huecos ? velo(huecos, width, height) : [];
    // Un Graphics pinta lo oscuro; las Zone (invisibles) tragan los toques fuera del foco.
    this.veloG ??= this.add.graphics().setDepth(880);
    this.veloG.clear().fillStyle(0x05070d, 0.72);
    for (const v of rs) this.veloG.fillRect(v.x, v.y, v.w, v.h);
    while (this.veloR.length < rs.length) this.veloR.push(this.add.zone(0, 0, 1, 1).setOrigin(0).setDepth(880).setInteractive().on("pointerdown", () => this.tocarVelo()));
    this.veloR.forEach((r, i) => {
      const v = rs[i];
      r.input!.enabled = !!v;
      if (v) r.setPosition(v.x, v.y).setSize(v.w, v.h); // Zone.setSize también ajusta el área táctil
    });
    this.tweens.killTweensOf(this.veloG);
    this.veloG.setAlpha(REDUCIDO ? 1 : antes ? 0.6 : 0);
    if (!REDUCIDO) this.tweens.add({ targets: this.veloG, alpha: 1, duration: 200 });
  }

  /** Toque en lo oscuro: la guía pasa al paso siguiente; en el tutorial Chispa da un saltito (la mano ya dice qué tocar). */
  private tocarVelo() {
    if (this.guiaP) return this.siguienteGuiaPartida();
    this.chispa.animar(); // lo oscuro no responde: Chispa salta (su globo ya dice qué hacer)
  }

  /** Cualquier toque: adelanta un paso de «mirar»; dentro del foco (no en el velo) esconde la mano hasta 4 s sin progreso. */
  private tocarFoco(sobre: Phaser.GameObjects.GameObject[]) {
    if (this.tut?.activo) this.tut = adelantar(this.tut);
    if (sobre.some((o) => this.veloR.includes(o as Phaser.GameObjects.Zone)) || !this.manoClave) return;
    this.mano.ocultar(); this.manoOculta = Date.now();
  }

  /** Mano del paso del tutorial: arrastra de la pieza pedida al hueco, o toca el botón / la pieza. Reaparece a los 4 s sin progreso. */
  private pintarMano(placa: boolean) {
    const t = this.tut, z = this.zonaActual(), paso = t?.activo && !esFin(t) && z && !this.acabo(this.net.estado) ? actual(t) : null, gesto = paso && manoDe(paso), P = this.ui.panel;
    let pts: number[] | null = null;
    const p3 = z?.circuito === "placa3";
    if (gesto === "arrastrar" && typeof paso!.pide === "object" && !placa && !p3 && revela(paso!, this.fallosReto())) { // en un reto la mano no delata la pieza
      const ids = z!.opciones, i = ids.indexOf(paso!.pide.arrastrar), nb = ids.length, k = this.muertaLocalizada();
      const h = z!.circuito === "cadena" && k ? huecosCadena(z!.cadena!.length)[k - 1]! : this.ranura;
      if (i >= 0) pts = [P.x + 180 + (i - (nb - 1) / 2) * (nb > 3 ? 88 : 116), P.y + GY, P.x + h.x, P.y + h.y];
    } else if (gesto === "tocar" && !((placa || p3) && paso!.objetivo !== "check" && paso!.objetivo !== "tension")) {
      const cont = this.contPaso(), quita = cont && this.modo === "continuidad" && /quita/i.test(paso!.texto); // Continuidad ya puesta: ahora la pieza
      const r = paso!.objetivo === "circuito" ? [P.x + this.ranura.x, P.y + this.ranura.y] : this.rectas(quita ? "pieza" : paso!.objetivo, placa, cont)[0]!;
      pts = [r[0]!, r[1]!];
    }
    const clave = pts ? `${t!.i}|${pts.join()}` : "";
    if (clave === this.manoClave && (!this.manoOculta || Date.now() - this.manoOculta < 4000)) return;
    this.manoClave = clave; this.manoOculta = 0;
    this.manoFant?.destroy(); this.manoFant = undefined;
    if (!pts) return this.mano.ocultar();
    if (pts.length === 2) return this.mano.tocar(pts[0]!, pts[1]!);
    this.manoFant = this.fantasma(z!.circuito, (paso!.pide as { arrastrar: string }).arrastrar).setDepth(949).setVisible(false);
    this.mano.arrastrar(pts[0]!, pts[1]!, pts[2]!, pts[3]!, this.manoFant);
  }

  /** Guía en partida: si la zona a la vista estrena mecánica (o medida) para este perfil, la abre. Nunca en el tutorial de Aprender. */
  private revisarGuiaPartida(p: Pantalla, z: ZonaView | undefined) {
    let sinGuia = false;
    try { sinGuia = localStorage.getItem("cs.sinGuia") === "1"; } catch { /* sin disco */ }
    if (sinGuia || this.guiaP || this.net.tutorial || !z || z.reparada || p.aviso === AVISO_ENOJADO || Date.now() < this.porqueHasta) return; // el aviso del pod perdido se lee antes que la guía
    const avisos = guiaPartida(z.circuito, p.pod?.nivel, this.guiaVistos, this.net.enLinea);
    if (!avisos.length) return;
    this.guiaP = { i: 0, pasos: avisos.flatMap((a) => a.pasos.map((texto, k) => ({ titulo: a.titulo, texto, obj: a.focos[k] === "pieza" && (z.circuito === "cadena" || esDiagnostico(z.circuito)) ? "cadena" as const : a.focos[k]!, cont: !!a.cont }))) }; // la cadena se mide pieza a pieza
    // Vista al abrirse (no al cerrar): si la partida acaba con la guía abierta tampoco se repite.
    const perfil = avisos.reduce((q, a) => marcarTutorial(q, a.id), cargarPerfil(this.aliasPerfil()));
    guardarPerfil(perfil);
    this.guiaVistos = perfil.tutoriales;
    pausarJuego(true); // el reloj (y el del bot) se detiene mientras la guía está abierta
    this.chispa.poner("senalando"); this.chispaHasta = Infinity; // pintarChispa no le cambia la cara mientras la guía está abierta
    this.pintarGuiaPartida();
    if (this.tarjetaFalla?.active) { this.tarjetaFalla.destroy(); this.llegada(p, 300); } // la guía puede abrirse tarde (tras el «¿por qué?»): el aviso se repite al cerrarla
  }
  /** Chispa habla desde abajo (sobre la bahía/barra inferior) mientras guía; en reposo vuelve a su sitio. `CHISPA_BAJA` px más abajo; 0 = como antes. */
  private chispaAbajo(baja: boolean) { this.chispa.cont.y = CHISPA_Y + (baja ? CHISPA_BAJA : 0); }
  private pintarGuiaPartida() {
    const s = this.guiaP;
    this.chispaAbajo(!!s || !!this.tut?.activo);
    this.guia.partida.caja.setVisible(!!s);
    this.pintarLeyenda();
    this.chispa.cont.setDepth(s || this.tut?.activo ? 892 : 20); // sobre el velo (880) mientras habla de la guía o del tutorial
    if (!s) return this.chispa.callar();
    this.chispa.decir(s.pasos[s.i]!.texto, undefined, 280); // sin caja: Chispa dice el paso
  }
  private siguienteGuiaPartida() {
    const s = this.guiaP;
    if (!s) return;
    if (s.i < s.pasos.length - 1) { s.i++; this.pintarGuiaPartida(); } else this.cerrarGuiaPartida();
  }
  /** ENTENDIDO en el último paso o SALTAR: un toque y se cierra (ya quedó guardada como vista al abrirse). */
  private cerrarGuiaPartida() {
    if (!this.guiaP) return;
    this.guiaP = null;
    pausarJuego(false);
    this.chispaHasta = 0;
    this.pintarGuiaPartida();
  }

  /** Qué señala Chispa. Tutorial: el objetivo del paso. Práctica: lo siguiente por hacer. Partidas (bot, 1v1): nada (sin pistas: justicia entre jugadores). */
  private objetivoSenal(p: Pantalla, z: ZonaView, placa: boolean): Objetivo | null {
    const t = this.tut;
    if (t?.activo) { const o = actual(t); return esFin(t) || o.libre ? null : o.objetivo; }
    if (this.guiaP) return this.guiaP.pasos[this.guiaP.i]!.obj; // guía de mecánica nueva: cómo se usa, no la respuesta
    const pedida = !z.reparada && this.flechaViva(); // pidió PISTA: señalar dónde tocar (también en partidas)
    if (pedida) return pedida.obj;
    const ay = !z.reparada && this.senalAyudaViva(); // 4 fallos seguidos: la herramienta a usar (también contra el bot; nunca en línea)
    if (ay) return ay.obj;
    if (!p.practica) return null; // la práctica sin fin (Oleadas) es la práctica de siempre: Chispa sigue guiando
    if (z.reparada) return "check";
    if (esDiagnostico(z.circuito)) return null; // señalar MARCAR tras medir una sana invitaba a marcarla
    if (this.leida?.luz && this.leida.luz !== "verde") return "gaveta"; // medida en amarillo o rojo: toca cambiar de pieza
    const f = this.falta(z);
    if (placa) return f === "colocar" ? "gaveta" : f === "cablear" ? "pieza" : "check";
    if (z.circuito === "placa3") { const mal = this.pistaDePlaca(z, 1); return f === "colocar" ? "gaveta" : (!mal || bienConectado(mal)) && this.eleccion(z) !== this.probadas.get(this.clave()) ? "check" : "pieza"; } // con un corto o algo suelto, no mandar a CHECK
    if (conHueco(z.circuito, this.elegidas.get(this.clave()), z.reparada)) return "gaveta";
    if (this.eleccion(z) && this.eleccion(z) !== this.probadas.get(this.clave())) return "check"; // colocada y sin validar: lo siguiente es CHECK
    return p.esperaHasta > ahoraJuego() ? "multimetro" : "gaveta"; // en el enfriamiento, la luz del multímetro; luego, otra pieza
  }

  private pintarChispa(p: Pantalla, z: ZonaView, placa: boolean, fin: boolean, quemado: boolean) {
    const activo = !!this.tut?.activo, obj = fin ? null : this.objetivoSenal(p, z, placa);
    if (!activo) { // en el tutorial la expresión la pone pintarGuia
      this.exprBase = quemado ? "preocupada" : z.reparada ? "feliz" : obj ? "senalando" : "normal";
      if (Date.now() > this.chispaHasta) this.chispa.poner(this.exprBase);
    }
    if (p.eco && p.eco.n !== this.ecoVisto) {
      this.ecoVisto = p.eco.n;
      if (!activo && !this.guiaP) this.reaccionar(p, p.eco.tipo); // con la guía abierta el bocadillo es suyo
    }
  }

  /** Veredicto nuevo de la zona `zona`: cuenta los fallos seguidos y, en el 2.º y el 4.º, Chispa ayuda (ayuda.ts) tras dejar leer el veredicto. */
  private ayudarTrasVeredicto(p: Pantalla, zona: number, v: Vista) {
    const z = p.pod?.zonas.find((x) => x.zona === zona);
    if (!z || p.demo) return;
    const clave = `${p.pod!.numero}-${zona}`, f = tipoFallo(z.circuito, v);
    this.rachaAyuda = anotar(this.rachaAyuda, clave, f !== null);
    if (f === null) { this.senalAyuda = undefined; return; }
    this.falloZona.set(clave, f); this.pistasPedidas.delete(clave); // tras fallar, la primera pista habla de ese error
    if (this.pistaB.visible && !REDUCIDO) this.tweens.add({ targets: this.pistaB, scale: 1.12, duration: 220, yoyo: true, repeat: 3, delay: 600 }); // «aquí hay ayuda»
    // Primer ámbar (poca luz) de la sesión: la causa en una frase y el cartel animado sobre el multímetro, para medir V e I antes de seguir probando valores.
    if (f === "poco" && this.rachaAyuda.n === 1 && !this.ambarEnsenado && !this.net.enLinea && !this.net.tutorial && ["led", "cabina", "combinar", "protegido"].includes(z.circuito)) {
      this.ambarEnsenado = true;
      window.setTimeout(() => {
        if (!this.chispa.cont.active || this.guiaP || this.tut?.activo || this.clave() !== clave || this.eleccion(z) !== this.probadas.get(clave)) return;
        this.chispa.decir("Brilla poco: pasa poca corriente. Prueba una resistencia con menos ohmios.", 6000); this.chispaHasta = this.brilloHasta = Date.now() + 6000;
      }, 1500);
    }
    const pista = this.pistaDePlaca(z, this.rachaAyuda.n);
    if (pista && !this.tut?.activo) { // placa: en cada fallo dice qué está mal, en una tarjeta que no se va sola (el tutorial lo dice en su globo)
      window.setTimeout(() => {
        if (!this.chispa.cont.active || this.guiaP || this.clave() !== clave || this.rachaAyuda.clave !== clave) return;
        this.mostrarPista([pista], 0, true);
      }, 1500);
      return;
    }
    const a = ayudaTras(this.rachaAyuda.n, z.circuito, f, { enLinea: this.net.enLinea, tutorial: !!this.net.tutorial });
    if (!a) return;
    window.setTimeout(() => { // después de la cara del fallo (reaccionar, 2,8 s): el veredicto de abajo ya se leyó y no se pisa
      if (!this.chispa.cont.active || this.guiaP || this.tut?.activo || this.clave() !== clave || this.rachaAyuda.clave !== clave) return;
      this.chispa.decir(a.texto, 4500); this.chispaHasta = Date.now() + 4500;
      if (a.nivel === 4) this.senalAyuda = { clave, obj: a.obj, cont: a.cont, hasta: Date.now() + 6000 };
    }, 1500);
  }
  private ambarEnsenado = false;
  private sonido: (Phaser.GameObjects.Rectangle | Phaser.GameObjects.Graphics | Phaser.GameObjects.Zone)[] = [];
  /** Tabla de colores (26-nov, opción A): botón entre PISTA y CHECK; abre la tabla sobre la nave para que la fila de resistencias siga a la vista. */
  private tablaB!: Phaser.GameObjects.Container;
  private tablaC?: Phaser.GameObjects.Container;
  private tablaAro!: Phaser.GameObjects.Graphics;
  private tablaUsada = false;
  /** El botón se encoge al tocarlo: se nota que respondió. */
  private pulsado(b: Phaser.GameObjects.Container) { if (!REDUCIDO) this.tweens.add({ targets: b, scale: 0.88, duration: 90, yoyo: true }); }
  private checkGeo(): [number, number] { return this.tablaB?.visible ? [262, 180] : [CHECK_X, CHECK_W]; }
  private crearBotonTabla(panel: Bloque) {
    const g = this.add.graphics().fillStyle(PALETA.cian).fillRoundedRect(-30, -22, 60, 44, 8).lineStyle(2, OSCURO).strokeRoundedRect(-30, -22, 60, 44, 8);
    g.fillStyle(0xd9b27c).fillRoundedRect(-14, -15, 28, 12, 4).lineStyle(1.5, OSCURO).strokeRoundedRect(-14, -15, 28, 12, 4); // resistencia con 3 bandas
    [0xf2d03a, 0x8a4fd0, 0x8a5a2b].forEach((c, i) => g.fillStyle(c).fillRect(-9 + i * 6, -15, 3, 12));
    this.tablaAro = this.add.graphics().lineStyle(3, PISTA).strokeRoundedRect(-34, -26, 68, 52, 10).setVisible(false);
    this.tablaB = this.add.container(panel.x + TABLA_X, panel.y + CHECK_Y, [this.tablaAro, g, letras(this, 0, 11, "TABLA", 1.5, OSCURO).setOrigin(0.5), toque(this, 0, 0, 60, 48, () => { this.pulsado(this.tablaB); this.tablaUsada = true; this.abrirTabla(); })]).setVisible(false).setDepth(this.net.tutorial ? 893 : 30); // fuera del panel: en un tutorial va sobre el velo, como PISTA
  }
  private abrirTabla() {
    const MULT = ["1", "10", "100", "1k", "10k", "100k", "1M", "10M", "100M", "1G"]; // la 3.ª banda multiplica (cuántos ceros)
    sonar("clic");
    this.tablaC?.destroy();
    const P = this.ui.panel, cam = this.cameras.main, cerrar = () => { sonar("clic"); this.tablaC?.destroy(); this.tablaC = undefined; };
    const c = this.tablaC = this.add.container(P.x + 180, P.y - 146).setDepth(970); // bajo el HUD y sobre la nave
    c.add([this.add.rectangle(cam.width / 2 - c.x, cam.height / 2 - c.y, cam.width, cam.height, OSCURO, 0.01).setInteractive().on("pointerdown", cerrar), // un toque en cualquier sitio la cierra
      this.add.rectangle(0, 30, 332, 292, OSCURO, 0.97).setStrokeStyle(2, PISTA),
      letras(this, 0, 66, "CÓMO LEERLA", 1.5, PISTA).setOrigin(0.5),
      letras(this, 0, 77, "Plateada a la derecha. De izquierda\na derecha: cifra, cifra, ceros.\nEj.: naranja-blanco-marrón es\n3, 9 y un cero: 390 Ω", 1, PALETA.marfil).setOrigin(0.5, 0).setCenterAlign().setMaxWidth(316),
      letras(this, 0, -104, "CÓDIGO DE COLORES", 2, PISTA).setOrigin(0.5),
      letras(this, 0, -90, "Bandas 1-2: cifra · 3: ×100 es 00", 1, GRIS).setOrigin(0.5)]);
    COLORES.forEach((col, i) => {
      const x = i % 2 ? 80 : -80, y = -66 + Math.floor(i / 2) * 25, claro = ["amarillo", "blanco", "naranja", "verde", "gris"].includes(col.nombre), tinta = claro ? OSCURO : PALETA.marfil;
      c.add([this.add.rectangle(x, y, 152, 22, col.hex).setStrokeStyle(2, PALETA.pizarra),
        letras(this, x - 70, y, col.nombre.toUpperCase(), 1, tinta).setOrigin(0, 0.5),
        letras(this, x + 70, y, `${col.cifra}  ×${MULT[col.cifra ?? 0]}`, 1, tinta).setOrigin(1, 0.5)]);
    });
    c.add(letras(this, 0, 164, "Toca para cerrar", 1, GRIS).setOrigin(0.5));
  }
  /** Botón «PISTA» (práctica y JUGAR SOLO): último fallo y pistas ya pedidas de cada zona («pod-zona»). */
  private pistaB!: Phaser.GameObjects.Container;
  private falloZona = new Map<string, Fallo>();
  private pistasPedidas = new Map<string, number>();
  private focoLuz!: Phaser.GameObjects.Graphics;
  private crearBotonPista() {
    const fondo = this.add.graphics().fillStyle(PISTA).fillRoundedRect(-30, -22, 60, 44, 8).lineStyle(2, OSCURO).strokeRoundedRect(-30, -22, 60, 44, 8);
    fondo.fillStyle(0xfff6c2).fillCircle(0, -10, 8).lineStyle(2, OSCURO).strokeCircle(0, -10, 8); // el foco
    fondo.fillStyle(0x8a93a8).fillRect(-4, -3, 8, 5).strokeRect(-4, -3, 8, 5);
    this.focoLuz = this.add.graphics().lineStyle(2.5, OSCURO);
    for (const [x1, y1, x2, y2] of [[-19, -10, -13, -10], [13, -10, 19, -10], [-15, -19, -11, -15], [11, -15, 15, -19]] as const) this.focoLuz.lineBetween(x1, y1, x2, y2);
    this.focoLuz.setVisible(false);
    this.pistaB = this.add.container(0, 0, [fondo, this.focoLuz, letras(this, 0, 11, "PISTA", 1.5, OSCURO).setOrigin(0.5), toque(this, 0, 0, 60, 48, () => { this.pulsado(this.pistaB); this.pedirPista(); })]).setVisible(false);
  }
  /** En todos los modos (en el 1v1 los dos tienen el mismo botón). En un tutorial va sobre el velo para poder tocarlo. */
  private pintarBotonPista() {
    const z = this.zonaActual(), p = this.net.estado, tut = !!this.tut?.activo;
    this.pistaB.setVisible(!!z && !z.reparada && !this.guiaP && !this.acabo(p) && !(tut && esFin(this.tut!))).setDepth(tut ? 893 : 30);
    // Junto a CHECK (baja lo mismo que él en las placas); la perilla no tiene CHECK y su texto va justo encima.
    const y = z && esPerilla(z.circuito) ? 403 : z && (conPlaca(z.circuito) || z.circuito === "placa3") ? CHECK_Y + 10 : CHECK_Y;
    this.pistaB.setPosition(this.ui.panel.x + PISTA_X, this.ui.panel.y + y);
    // Rayos del foco: tras un fallo sin pista pedida. Aro de la tabla: la resistencia no trae número y aún no la ha abierto.
    const latido = REDUCIDO ? 1 : 0.35 + 0.65 * Math.abs(Math.sin(Date.now() / 350)), clave = this.clave();
    this.focoLuz.setVisible(this.falloZona.has(clave) && !this.pistasPedidas.has(clave)).setAlpha(latido);
    this.tablaAro.setVisible(!this.tablaUsada && !!z && AJUSTES_GAVETA.ocultarValor && esResistencia(z.circuito)).setAlpha(latido);
  }
  private pedirPista() {
    const z = this.zonaActual();
    if (!z || z.reparada || !this.pistaB.visible) return;
    sonar("clic");
    const clave = this.clave(), n = this.pistasPedidas.get(clave) ?? 0;
    const como = comoSeHace(z.circuito, this.net.estado.pod?.nivel), pasosZ = z.circuito === "placa3" && z.enunciado ? [`Objetivo: ${z.enunciado}.`, ...como.slice(1)] : como;
    const mia = this.pistaDePlaca(z, this.rachaAyuda.clave === clave ? this.rachaAyuda.n : 1); // placa con piezas: la primera pista habla de TU montaje
    const base = pistasDe(z.circuito, pasosZ, null, !["elegir", "colocar"].includes(this.falta(z) ?? "")); // el error ya lo cuenta la primera página
    const conPiezas = !!mia && this.montajeZona().piezas.length > 0, pl = z.circuito === "placa3" ? plantillaDe(z.enunciado) : undefined;
    const sig: Siguiente & { pieza?: number } = z.circuito === "placa3" ? { texto: "", obj: !mia || !conPiezas ? "gaveta" : bienConectado(mia) ? "check" : /^Paso 2/.test(mia) ? "gaveta" : null } : this.accionSiguiente(z);
    const insistio = n > 0 || this.falloZona.has(clave) || this.probadas.has(clave), idea = "La energía sale de la barra roja (+) y vuelve a la barra azul (−). Cada fila de 5 agujeros está unida por dentro.";
    // Primera vez: la idea (o el error concreto que ya hay); las instrucciones «Paso 1, Paso 2» dictaban la solución (28-nov)
    const primera = mia && !mia.startsWith("Paso ") ? mia : `Las piezas que pide la meta están en ${pl ? pestanasDe(pl) : "las pestañas"}. Arrástralas a la placa y únelas con la pestaña CABLES. Si te atascas, pide PISTA otra vez.`;
    const ayudas = pl ? (insistio ? [...(mia ? [mia] : []), idea, CAMINO[pl]] : [primera, idea])
      : z.circuito === "cadena" || esDiagnostico(z.circuito) ? [sig.texto, explicaNovato(z.circuito, null)]
        : [...(sig.texto ? [sig.texto] : []), explicaNovato(z.circuito, null), ...base.map((x) => x.replace(/^Pista: /, ""))];
    const pod = this.net.estado.pod, faltanZ = pod?.zonas.filter((x) => !x.reparada).length ?? 0, donde = pod && pod.zonas.length > 1 ? `${faltanZ > 1 ? `Quedan ${faltanZ} zonas.` : "Es la última zona."} Estás en la zona ${nombreZona(pod, z).replace("Diagnóst.", "Diagnóstico")}.\n` : "";
    const lista = sinPista(this.net.estado, ahoraJuego()) ? ["Sabotaje: ahora mismo no hay pista."] : [donde + ayudas[0]!, ...ayudas.slice(1)];
    this.pistasPedidas.set(clave, n + 1);
    this.flechaPista = sinPista(this.net.estado, ahoraJuego()) ? undefined : { clave, obj: sig.obj, cont: !!sig.cont, pieza: sig.pieza, hasta: Date.now() + 12000, paso: insistio };
    this.mostrarPista(lista, 0, !!mia && ayudas[0] === mia); // placa: la pista se actualiza con cada cambio
  }
  private senalAyudaViva() { const s = this.senalAyuda; return s && s.clave === this.clave() && Date.now() < s.hasta && this.rachaAyuda.clave === s.clave ? s : undefined; }

  /** Chispa reacciona al aviso del árbitro (racha, bono, fallo): ánimo y enfriamiento, nunca el contenido del pod. */
  private reaccionar(p: Pantalla, tipo: EcoTipo) {
    const m = reaccion(tipo, p.racha, Math.ceil(Math.max(0, p.esperaHasta - ahoraJuego()) / 1000));
    this.chispa.poner(m.expr);
    if (tipo !== "fallo") this.anunciar(m.texto); // va en la fila de avisos; en un fallo manda el veredicto y Chispa solo pone la cara
    if (m.expr === "feliz") this.chispa.animar();
    this.chispaHasta = Date.now() + 2800;
    window.setTimeout(() => { if (this.chispa.cont.active) this.chispa.poner(this.exprBase); }, 2900); // tiempo real
  }

  /** Flecha rebotando sobre el objetivo y chispitas que viajan de la mano de Chispa hasta ella. */
  private pintarSenal(obj: Objetivo | null, placa: boolean, cont: boolean) {
    const s = this.senal, P = this.ui.panel;
    const zs = this.zonaActual(), pestana = zs?.circuito === "placa3" && obj === "gaveta";
    // placa experta: la flecha va a la pestaña que toca, o a ninguna (antes caía siempre junto a MEDIR)
    // pista sin una pieza concreta (repuesto, dos filas): solo el marco; una flecha ahí señalaba otra cosa
    const r = this.soloMarco(zs, obj) || (zs?.circuito === "cadena" && obj === "gaveta") ? undefined : pestana ? this.pestanaPedida(zs!) ?? undefined : obj && !(obj === "pieza" && zs?.circuito === "placa3") ? (placa && obj === "pieza" ? [P.x + 180, P.y + 92 + PLACA_DY, 340, 252] : this.rectas(obj, placa, cont)[0]) : undefined;
    const clave = r ? `${r.join()}|${this.tut?.i}|${this.guiaP?.i}|${JSON.stringify(this.tut?.activo ? actual(this.tut).pide : null)}|${this.ranura.x},${this.ranura.y}|${this.zonaActual()?.opciones.join()}` : "";
    if (clave === s.clave) return;
    s.clave = clave;
    this.tweens.killTweensOf([s.flecha, ...s.chispitas]);
    s.c.setVisible(!!r);
    s.chispitas.forEach((c) => c.setAlpha(0));
    this.senalTag.setVisible(false);
    if (!r) return;
    let [cx, y, w, h] = r as [number, number, number, number];
    // Gaveta: la flecha marca el destino, el hueco rojo (la mano del tutorial lleva la pieza); en la cadena, el repuesto pedido.
    const z = this.zonaActual(), pide = this.tut?.activo && revela(actual(this.tut), this.fallosReto()) ? actual(this.tut).pide : undefined, ids = z?.opciones ?? [], i = typeof pide === "object" ? ids.indexOf(pide.arrastrar) : -1;
    let x = obj === "check" ? cx + w / 2 - 40 : cx;
    if (obj === "gaveta" && !placa && z && z.circuito !== "placa3" && z.circuito !== "perilla") {
      if (i >= 0 && z.circuito === "cadena") { const nb = ids.length; x = P.x + 180 + (i - (nb - 1) / 2) * (nb > 3 ? 88 : 116); }
      else if (z.circuito !== "cadena") [cx, y, w, h] = [P.x + this.ranura.x, P.y + this.ranura.y, this.hueco.width, this.hueco.height], x = cx; // el hueco dibujado, no el área generosa de soltar
      else x = cx + w / 2 - 36;
    } else if (obj === "gaveta" && !pestana && z?.circuito !== "perilla") x = cx + w / 2 - 36;
    if (obj === "pieza" && !placa && z && !["placa3", "divisor", "cadena"].includes(z.circuito) && !esDiagnostico(z.circuito)) { [cx, y, w, h] = [P.x + this.ranura.x, P.y + this.ranura.y, 108, 44]; x = cx; } // la pieza concreta (el hueco dibujado), no el bloque entero
    const abajo = y < 200;
    let fy = abajo ? y + h / 2 + 2 : y - h / 2 + (i >= 0 && z?.circuito === "cadena" ? 6 : -2); // sobre un botón de la gaveta la punta entra 6 px: no pisa el texto del objetivo // objetivos del HUD: la flecha va debajo y apunta hacia arriba
    if (obj === "circuito" && z?.circuito !== "perilla") { // paso de «mirar» sin mano: al LED apagado; si no, al hueco rojo
      const led = !!this.tut?.activo && !manoDe(actual(this.tut)) && cargas(z?.circuito ?? "led") > 0;
      x = P.x + (led ? 310 : this.ranura.x); fy = P.y + (led ? 56 : this.ranura.y - 24);
    }
    // De lado: CHECK por su derecha (encima pisaba el aviso); Tensión y Continuidad desde el medidor (encima tapaban los valores de las piezas).
    const lado = obj === "check" || obj === "tension", giro = obj === "tension" && cont ? -90 : 90;
    if (lado) { x = obj === "check" ? cx + w / 2 - 40 : cont ? cx - w / 2 + 4 : cx + w / 2 - 4; fy = y; }
    s.flecha.setOrigin(0.5, 1).setAngle(lado ? giro : abajo ? 180 : 0).setPosition(x, fy);
    if (REDUCIDO) return;
    this.tweens.add({ targets: s.flecha, ...(lado ? { x: x + (giro > 0 ? 4 : -4) } : { y: abajo ? fy + 8 : fy - 8 }), duration: 400, yoyo: true, repeat: -1 });
    const mx = this.chispa.cont.x + 16, my = this.chispa.cont.y - 10;
    s.chispitas.forEach((c, i) => {
      c.setPosition(mx, my);
      this.tweens.add({ targets: c, x, y: fy, alpha: { from: 1, to: 0.2 }, duration: 1000, delay: i * 120, repeat: -1, repeatDelay: 800 });
    });
  }

  /** Humo (bahía y gaveta, con alpha), aviso del sabotaje y pods limpios seguidos; todo lo manda el árbitro, aquí solo se pinta. */
  private crearSabotajes(escena: Bloque, panel: Bloque) {
    const humo = (c: Bloque, r: Recta) => {
      const fondo = this.add.rectangle(r.x + r.w / 2, r.y + r.h / 2, r.w, r.h, 0x4a566e, 0.92).setInteractive({ useHandCursor: true }).on("pointerdown", () => this.tocarHumo());
      const nube = this.add.container(0, 0, [fondo]);
      for (let i = 0; i < 7; i++) {
        const b = this.add.circle(r.x + 24 + ((i * 53) % (r.w - 48)), r.y + r.h * (0.25 + 0.5 * ((i * 37 % 10) / 10)), 22 + (i % 3) * 8, 0x93a3bd, 0.5);
        nube.add(b);
        if (!REDUCIDO) this.tweens.add({ targets: b, x: b.x + (i % 2 ? 14 : -14), duration: 1400 + i * 120, yoyo: true, repeat: -1, ease: "Sine.InOut" });
      }
      nube.setVisible(false);
      c.add(nube);
      return { nube, fondo };
    };
    const a = humo(escena, HUMO_BAHIA), g = humo(panel, HUMO_GAVETA);
    const texto = letras(this, HUMO_BAHIA.x + HUMO_BAHIA.w / 2, HUMO_BAHIA.y + HUMO_BAHIA.h / 2, "", 2).setOrigin(0.5).setCenterAlign();
    a.nube.add(texto);
    // Aviso: franja sobre las rayas de la bahía (no tapa las pestañas, el HUD ni el CHECK).
    const fondoAviso = this.add.rectangle(0, 0, 344, 44, 0x8a2f3a, 0.96).setStrokeStyle(2, PALETA.ambar);
    const titulo = letras(this, 0, -9, "", 2).setOrigin(0.5), ayuda = letras(this, 0, 10, "", 1.5, PALETA.marfil).setOrigin(0.5);
    const aviso = this.add.container(180, PANEL_Y - 38, [fondoAviso, titulo, ayuda]).setDepth(12).setVisible(false);
    const pods = this.add.graphics().setDepth(20), etiqueta = letras(this, 326, 16, "PODER", 1, PALETA.marfil).setOrigin(1, 0.5).setDepth(20); // HUD arriba a la derecha
    this.sab = { humo: [a.nube, g.nube], fondos: [a.fondo, g.fondo], texto, aviso, fondoAviso, titulo, ayuda, pods, etiqueta };
  }

  private tocarHumo() {
    sonar("elegir");
    if (limpiaHumo(++this.humoToques)) this.humoLimpio = this.net.estado.sabotaje?.n ?? 0;
  }

  private mostrarHumo(on: boolean) {
    for (const f of this.sab.fondos) if (f.input) f.input.enabled = on;
    for (const c of this.sab.humo) {
      this.tweens.killTweensOf(c);
      if (on) { c.parentContainer?.bringToTop(c); /* por encima del pod, que se añade después */ c.setVisible(true).setAlpha(REDUCIDO ? 1 : 0); if (!REDUCIDO) this.tweens.add({ targets: c, alpha: 1, duration: 250 }); }
      else if (REDUCIDO) c.setVisible(false);
      else this.tweens.add({ targets: c, alpha: 0, duration: 300, onComplete: () => c.setVisible(false) });
    }
  }

  private pintarSabotaje(p: Pantalla, ahora: number) {
    const s = this.sab, rec = p.sabotaje, env = p.enviado;
    const hv = humoVisible(p, ahora, this.humoLimpio);
    if (avisoSabotajeVencido(p, ahora, this.humoLimpio)) this.net.limpiarAviso(); // vuelve el objetivo en la línea de estado
    if (hv && this.humoVisto !== rec!.n) { this.humoVisto = rec!.n; this.humoToques = 0; this.mostrarHumo(true); }
    else if (!hv && this.humoVisto) { this.humoVisto = 0; this.humoRecien = Date.now() + 800; this.mostrarHumo(false); }
    if (hv) s.texto.setText(`${this.humoToques}/${HUMO_TOQUES}`); // la instrucción ya va en el aviso de arriba («Toca el humo 3 veces…»): aquí solo la cuenta
    // «Sin pista» empieza y termina sin un evento de pantalla propio: se repinta al cambiar.
    const sp = sinPista(p, ahora);
    if (sp !== this.sinPistaVisto) { this.sinPistaVisto = sp; this.pintar(p); }
    // Aviso: lo que sufres (mientras dura; el humo desaparece al limpiarlo) o, 3 s, lo que enviaste.
    const mio = rec && sabotajeActivo(p, ahora) && !(rec.tipo === "humo" && !hv), suyo = !mio && env && ahora < env.hasta;
    s.aviso.setVisible(!!(mio || (suyo && !this.ofertaAbierta)) && !this.ui.tarjeta.visible); // tapaba «¡Se quemó!»
    if (mio) { s.fondoAviso.setFillStyle(0x8a2f3a, 0.96); s.titulo.setText(avisoRecibido(rec.tipo)); s.ayuda.setText(AYUDA[rec.tipo]); }
    else if (suyo) { s.fondoAviso.setFillStyle(0x1f6f8a, 0.96); s.titulo.setText(avisoEnviado(env.tipo)); s.ayuda.setText(avisoEnviado(env.tipo, this.net.botDificultad ? "el BOT" : "tu rival")); }
    for (const l of [s.titulo, s.ayuda]) l.setScale(1).setScale(Math.min(1, 332 / Math.max(1, l.width))); // «¡Sabotaje enviado: enfriamiento largo!» se salía por ambos lados
    // Pods limpios seguidos (0-3): al tercero (al segundo con mejoras en duelo, Snapshot.sabotajeLimpios), sabotaje.
    const ver = !!p.rival && !p.practica && !this.tut?.activo && p.fase === "taller";
    s.pods.clear(); s.etiqueta.setVisible(ver);
    if (!ver) return;
    for (let i = 0; i < (p.limpiosMeta ?? PODS_LIMPIOS); i++) s.pods.fillStyle(i < p.limpios ? PISTA : 0x6b7599).fillRect(332 + i * 9, 13, 6, 6);
  }

  /** Rayos de la racha (HUD, partidas y práctica): 1-3 despachos seguidos sin fallar; con 3, el bono listo. */
  private pintarRayos(p: Pantalla) {
    const { g, bono } = this.rayos, ver = !this.tut?.activo;
    g.clear();
    bono.setVisible(ver && p.racha >= 3);
    if (!ver) return;
    for (let i = 0; i < 3; i++) {
      const x = 12 + i * 18, y = 308 - SUBE;
      const rayo = puntos([x + 3, y - 10], [x - 6, y + 1], [x - 1, y + 1], [x - 4, y + 10], [x + 6, y - 2], [x + 1, y - 2]);
      g.fillStyle(i < p.racha ? PISTA : 0x6b7599).fillPoints(rayo, true).lineStyle(2, OSCURO).strokePoints(rayo, true);
    }
  }

  /** Fusible: al llegar el pod, el viejo cuelga ~2,4 s de un extremo del portafusible y cae fuera de pantalla. No bloquea el arrastre: el hueco se puede usar mientras tanto. */
  private fusibleColgando(z: ZonaView, elegida: string | undefined) {
    const clave = this.clave(), a = this.fusibleAnim;
    if (a && a.clave !== clave) { this.tweens.killTweensOf(a.c); a.c.destroy(); this.fusibleAnim = undefined; }
    if (REDUCIDO || z.circuito !== "fusible" || !conHueco(z.circuito, elegida, z.reparada) || this.fusibleVisto.has(clave)) return;
    this.fusibleVisto.add(clave);
    const c = this.add.container(130, 30, [this.add.rectangle(0, 5, 3, 10, PALETA.niebla), img(this, 0, 10, fusibleFundido("1"), 3).setOrigin(0.5, 0)]);
    this.ui.panel.add(c);
    this.fusibleAnim = { c, clave };
    const cae = () => this.tweens.add({ targets: c, x: 96, y: 640, angle: -70, duration: 700, ease: "Cubic.In", onComplete: () => { c.destroy(); if (this.fusibleAnim?.c === c) this.fusibleAnim = undefined; } });
    this.tweens.add({ targets: c, angle: { from: -9, to: 9 }, duration: 600, yoyo: true, repeat: 1, ease: "Sine.InOut", onComplete: cae });
    window.setTimeout(() => { if (c.active) c.destroy(); }, 5000); // tiempo real: pestaña oculta
  }

  /** Rectángulos (x, y, ancho, alto, en el lienzo) que resalta cada paso del tutorial. */
  private rectas(o: Objetivo, placa: boolean, cont: boolean): [number, number, number, number][] {
    const div = this.zonaActual()?.circuito === "divisor", P = this.ui.panel, fila = P.y + this.filaDy() + 178, c = this.ui.contador.getBounds(), p3 = this.zonaActual()?.circuito === "placa3";
    const contador: [number, number, number, number] = [c.centerX, c.centerY, c.width + 16, c.height + 16];
    if (this.zonaActual()?.circuito === "perilla" && (o === "circuito" || o === "gaveta")) return [o === "circuito" ? [P.x + 180, P.y + 262, 200, 180] : [P.x + 180, P.y + 196, 344, 330]];
    switch (o) {
      case "gaveta": if (p3) return [[P.x + 180, P.y - 28 + P3_DY, 360, 50], [P.x + 180, P.y + 278 + P3_DY, 358, 54]]; // pestañas y piezas de la gaveta
        return [placa ? [P.x + 180, P.y + 248 + PLACA_DY, 220, 68] : [P.x + 180, P.y + GY, 358, GH + 6]];
      case "tension": return [[P.x + (cont ? 322 : 38), fila - 4, 76, 62]]; // «Toca Continuidad» usa el mismo objetivo que Tensión
      case "pieza": if (p3) return [[P.x + 180, P.y + 128 + P3_DY, 354, 256]];
        return [div ? [P.x + MC.x + 30, P.y + MC.y + 10, 56, 68] : [P.x + 180, P.y + this.ranura.y + 10, 130, 92], [P.x + 180, fila, 110, 52]];
      case "carga": return [[P.x + 310, P.y + 76, 84, 118], [P.x + 180, fila, 110, 52]];
      case "cadena": { // la pieza localizada o, antes, toda la cadena
        const z = this.zonaActual(), hs = z?.cadena ? huecosDe(z) : huecosCadena(4), k = this.muertaLocalizada() ?? this.flechaViva()?.pieza, h = k ? hs[k - 1]! : null;
        return [h ? [P.x + h.x, P.y + h.y, h.w + 10, h.h + 8] : [P.x + 200, P.y + 96, 300, 116], [P.x + 180, fila, 110, 52]]; // la fila en la protoboard (o las dos ramas)
      }
      case "contador": return [contador];
      case "multimetro": return [[P.x + 180, fila, 200, 64]];
      case "check": { const [cx, cw] = this.checkGeo(); return [[P.x + cx, P.y + (p3 || placa ? CHECK_Y + 10 : CHECK_Y), cw + 8, 52]]; }
      case "circuito": { const [x, y, w, h] = rectasTaller().circuito; return [[P.x + x, P.y + y, w, h]]; }
      case "pestanas": { const v = this.ui.pestanas.filter((t) => t.cont.visible); if (!v.length) return []; const a = v[0]!.marco.getBounds(), b = v.at(-1)!.marco.getBounds(); return [[(a.left + b.right) / 2, a.centerY, b.right - a.left, a.height]]; }
    }
  }

  private pintarGuia(placa: boolean) {
    const g = this.guia, t = this.tut, activo = !!t?.activo, z = this.zonaActual(), quemada = z?.circuito === "placa3" && !!this.vistasVivas(this.net.estado)[z.zona]?.quemado,
      fallida = z?.circuito === "placa3" && !!this.vistasVivas(this.net.estado)[z.zona] && this.vistasVivas(this.net.estado)[z.zona]!.aguja !== "correcto",
      incompleta = activo && z?.circuito === "placa3" && actual(t!).pide === "check" && !bienConectado(this.pistaDePlaca(z, 1) ?? ""),
      frase = !activo ? "" : quemada && !esFin(t!) ? this.pistaDePlaca(z!, 1)! : (fallida || incompleta) && !esFin(t!) ? this.pistaDePlaca(z!, fallida ? 2 : 1)! : textoGuia(actual(t!), this.fallosReto()), ex = activo ? expresionGuia(frase, esFin(t!), this.estTut()) : "normal", clave = activo ? `${t!.i}${placa}${ex}${frase}` : "";
    if (clave === this.guiaClave) return;
    this.guiaClave = clave;
    g.caja.setVisible(activo);
    this.pintarLeyenda(); // bajo la caja del tutorial quedaba ilegible
    this.chispa.cont.setDepth(activo || this.guiaP ? 892 : 20);
    this.chispaAbajo(activo || !!this.guiaP);
    if (!t || !activo) return g.resaltes.forEach((r) => r.setVisible(false));
    const paso = actual(t), fin = esFin(t), sigParte = this.net.despues ? null : parteSiguiente(t.id), basico = t.id === "basico" && !sigParte; // con más partes, la cuenta lleva a la siguiente
    g.esquema.setVisible(!!paso.esquema);
    g.chispa.poner(ex);
    this.chispa.decir(frase, undefined, 280); // sin caja de texto: Chispa dice la frase del paso
    g.saltar.t.setText("SALTAR");
    g.saltar.partes.forEach((o) => (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(!fin));
    (g.saltar.partes[2] as Phaser.GameObjects.Zone).input!.enabled = !fin;
    g.fin.forEach((b, k) => {
      const ver = fin && !!mecanica(t.id) && (basico ? k === 2 : k > 0 || !!sigParte || !!siguiente(t.id)); // «Primeros pasos»: solo «Seguir»
      b.t.setText(["Sigue", "Práctica", basico ? "Seguir" : "Menú"][k]!); // «Siguiente 4» no cabía en el botón
      b.partes.forEach((o) => (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(ver));
      (b.partes[2] as Phaser.GameObjects.Zone).input!.enabled = ver;
    });
    if (fin && !this.saleBasico) { // terminado: sigue solo (no vuelve al menú); «Primeros pasos» queda visto
      this.saleBasico = true;
      if (t.id === "basico") try { marcarBasicoVisto(this.aliasPerfil(), localStorage); } catch { /* sin disco */ }
      const id = t.id;
      if (!this.net.despues) return this.resaltar(paso, placa); // en Aprender el jugador decide: pasaba solo y no daba tiempo de leer
      let n = basico ? 3 : sigParte ? 4 : 6;
      const bt = g.fin[basico ? 2 : sigParte ? 0 : 1]!.t, base = basico ? "Seguir" : sigParte ? "Sigue" : "Práctica";
      this.cuenta = { t: bt, base };
      const poner = () => bt.setText(`${base} ${n}`);
      poner();
      this.timerSalirBasico = window.setInterval(() => {
        if (!this.sys.isActive() || this.tut?.id !== id) return this.cancelarCuenta();
        if (--n > 0) return poner();
        this.cancelarCuenta(); this.seguir(id);
      }, 1000);
    }
    this.resaltar(paso, placa);
  }
  private resaltar(paso: { objetivo: Objetivo }, placa: boolean) {
    const rs = this.rectas(paso.objetivo, placa, this.contPaso());
    this.guia.resaltes.forEach((r, i) => { const x = rs[i]; r.setVisible(!!x); if (x) r.setPosition(x[0], x[1]).setSize(x[2], x[3]); });
  }

  /** Medidor de aguja: veredicto del último «Probar» o, con el multímetro activo, la lectura (Nada/Parte/Toda o pasa/no pasa). */
  private pintarMedidor() {
    const u = this.ui, v = this.vistasVivas(this.net.estado)[this.zona], l = this.lectura;
    u.modos.forEach((m) => m.fondo.setTexture(m.modo === this.modo ? "boton_primario" : "boton_secundario"));
    const luz = this.modo ? undefined : luzValidacion(v); // undefined: lectura del modo activo; null: multímetro apagado (aún sin veredicto)
    this.apagado = luz === null && !this.net.estado.demo;
    (u.fila.list[1] as Phaser.GameObjects.Image).setAlpha(luz === null ? 0.4 : 1); // solo el dial se apaga: los botones de modo siguen vivos
    u.modos.forEach((m) => m.rotulo.setTint(m.modo === this.modo ? OSCURO : this.apagado ? PISTA : PALETA.marfil));
    u.aguja.clearTint();
    u.etiquetas.forEach((e) => e.setTint(GRIS));
    if (luz !== undefined) { // validación: apagado hasta colocar la pieza; luego verde / ámbar / rojo según el veredicto del árbitro
      const conRotulos = this.juzgaMedida(this.zonaActual()) || !!luz; // Diagnóstico sin veredicto: no hay «Mucha / Poca»
      u.etiquetas.forEach((e, i) => e.setText(i === 1 ? (luz ? TEXTO_LUZ[luz] : "") : !conRotulos ? "" : i === 0 ? "Mucha" : "Poca"));
      u.pasa.setVisible(false);
      if (luz) { u.etiquetas[1]!.setTint(COLOR_LUZ[luz]); tintarAguja(u.aguja, luz); }
      return u.aguja.setVisible(!!luz).setAngle(luz ? ANGULO_LUZ[luz] ?? 0 : 0); // verde = línea verde; ámbar = línea amarilla; rojo = línea roja
    }
    const cifra = this.modo && l && this.leida ? this.leida.cifra : "";
    const juzga = this.juzgaMedida(this.zonaActual());
    const textos = this.modo !== "tension" ? ["", cifra, ""] : juzga ? ["Mucha", !cifra ? "Bien" : this.leida?.luz === "verde" ? `Bien: ${cifra}` : cifra, "Poca"] : [TRAMO.nada.etiqueta, cifra || TRAMO.parte.etiqueta, TRAMO.toda.etiqueta]; // rojo = mucha, amarillo = poca
    u.etiquetas.forEach((e, i) => e.setText(textos[i]!));
    if (juzga && this.modo === "tension") { u.etiquetas[0]!.setTint(PALETA.coral); u.etiquetas[2]!.setTint(PALETA.ambar); }
    u.pasa.setVisible(this.modo === "continuidad" && !!l && !(l.ohmios === 0 && esDiagnostico(this.zonaActual()?.circuito ?? "led"))).setTexture(l?.pasa ? "icono_pasa" : "icono_no_pasa"); // pasa / no pasa es la medida misma
    if (cifra) u.etiquetas[1]!.setTint(PALETA.marfil);
    const tension = this.modo === "tension" && l?.fraccion !== undefined;
    const luzM = this.leida?.luz, ver = tension && (!juzga || !!luzM); // sin color que dar (fusibles): sin aguja, que no parezca un veredicto
    u.aguja.setVisible(ver).setAngle(!ver ? 0 : luzM ? ANGULO_LUZ[luzM]! : anguloTension(l.fraccion!));
  }

  /** Naves pendientes: cada una es un contenedor que entra deslizándose; al despachar las demás suben un lugar. */
  private colaNaves = new Map<number, Phaser.GameObjects.Container>();
  private pintarCola(numero: number, total: number) {
    const lista = cola(numero, total), primera = this.colaNaves.size === 0;
    for (const [n, c] of this.colaNaves) if (!lista.includes(n)) { this.colaNaves.delete(n); c.destroy(); }
    lista.forEach((n, i) => {
      const y = i * 26, ya = this.colaNaves.get(n);
      if (ya) { this.tweens.killTweensOf(ya); this.tweens.add({ targets: ya, y, duration: 250, ease: "Cubic.Out", onComplete: () => ya.setY(y) }); return; }
      const c = this.add.container(0, y, [letras(this, 262, 70, String(n), 2, GRIS), img(this, 278, 64, `${podDe(n).id}_mini_espera`, 2).setOrigin(0)]);
      this.ui.cola.add(c); this.colaNaves.set(n, c);
      if (REDUCIDO) return;
      const retraso = retrasoCola(i, primera);
      c.setX(120).setAlpha(0);
      this.tweens.add({ targets: c, x: 0, alpha: 1, duration: 450, delay: retraso, ease: "Back.Out", onComplete: () => c.setPosition(0, c.y).setAlpha(1) });
      // Tiempo real: una pestaña oculta frena los tweens; esto deja la nave en su sitio.
      setTimeout(() => { if (c.active) { this.tweens.killTweensOf(c); c.setPosition(0, i * 26).setAlpha(1); } }, retraso + 700);
    });
  }

  /** Carrera en vivo (duelo y bot): un carril por jugador con su nave y la meta; las naves dicen quién va delante. */
  private crearCarriles() {
    const meta = this.add.graphics();
    meta.fillStyle(PALETA.marfil).fillRect(306, 29, 12, 42); // bandera a cuadros: fondo claro y cuadros oscuros alternos
    for (let j = 0; j < 8; j++) meta.fillStyle(PALETA.noche).fillRect(j % 2 ? 312 : 307, 30 + j * 5, 5, 5);
    const carril = (y: number, nave: string, color: number) => ({
      nombre: letras(this, 8, y, "", 1, color).setOrigin(0, 0.5),
      pista: this.add.rectangle(52, y + 9, 254, 2, PALETA.pizarra).setOrigin(0, 0.5),
      nave: img(this, xNave(0), y, nave, 2).setOrigin(0, 0.5),
    });
    this.carriles = { meta, yo: carril(40, "pod1_cometa_mini_espera", COLOR_TU), rival: carril(62, "pod2_burbuja_mini_espera", COLOR_RIVAL), x: [-1, -1] };
  }
  private pintarCarriles(p: Pantalla, compite: boolean) {
    const c = this.carriles, mios = p.despachados, suyos = p.rival?.despachados ?? 0, total = p.total || 5;
    c.meta.setVisible(compite);
    [c.yo, c.rival].forEach((k, i) => {
      for (const o of [k.nombre, k.pista, k.nave]) o.setVisible(compite);
      k.nombre.setText(i ? nombreRival(p.rival, this.net.botDificultad).split(" ")[0]! : "TÚ");
      k.nave.setAlpha(i && p.rival?.estado === "sin-conexion" ? 0.4 : 1);
      const x = xNave(i ? suyos : mios, total);
      if (c.x[i] === x) return;
      c.x[i] = x; this.tweens.killTweensOf(k.nave);
      if (REDUCIDO) k.nave.x = x; else this.tweens.add({ targets: k.nave, x, duration: 600, ease: "Cubic.Out" });
    });
  }

  /** Barra de cuenta atrás del pod bajo el HUD: se agota y pasa de verde a ámbar y a roja. */
  private pintarBarraPod(p: Pantalla, juego: number) {
    const g = this.barraPod, f = podRestante(p, juego);
    g.clear();
    if (!p.podLimite || p.fase !== "taller") return;
    const color = f > 0.5 ? PALETA.salvia : f > 0.25 ? PALETA.ambar : PALETA.coral, apuro = f <= 0.25 && f > 0;
    const claro = apuro && !REDUCIDO && Math.floor(Date.now() / 250) % 2 === 0; // último cuarto: la barra parpadea
    g.fillStyle(PALETA.noche, 0.95).fillRect(8, 72, 344, 8).fillStyle(claro ? 0xffd0d0 : color).fillRect(9, 73, Math.round(342 * f), 6);
    const s = Math.ceil((p.podHasta - juego) / 1000); // tic por segundo en los últimos 5 (reloj de juego: callado con la guía abierta)
    if (s !== this.ticPod) { this.ticPod = s; if (s > 0 && s <= 5 && !this.acabo(p)) sonar("tic3"); }
    if (apuro && !this.tut?.activo && !this.guiaP && Date.now() > this.chispaHasta) this.chispa.poner("preocupada"); // Chispa se preocupa cuando el tiempo se acaba
  }

  /** El pod se va enojado: ceño y ojos enojados, tiembla, se tiñe de rojo y suelta vapor por la bahía mientras sale. */
  private enojar(viejo: Phaser.GameObjects.Container, numero: number) {
    sonar("rechazo");
    // Cara en pixel art (bloques de K px) centrada en la cabina del chasis que se va (coordenadas del contenedor del pod).
    const cab = (sprite(`${podDe(numero).id}_reparado_0`)?.puntos?.zonas as Record<string, { x: number; y: number; w: number; h: number }> | undefined)?.cabina ?? { x: 38, y: 17, w: 53, h: 16 };
    const cx = (cab.x + cab.w / 2) * K, cy = (cab.y + cab.h / 2) * K, u = K;
    const cara = this.add.graphics(), b = (c: number, x: number, y: number, w: number, h: number) => cara.fillStyle(c).fillRect(cx + x * u, cy + y * u, w * u, h * u);
    for (const d of [-1, 1]) {
      const m = (x: number, w: number) => (d < 0 ? -x - w : x); // espejo: el ojo izquierdo refleja al derecho
      b(PALETA.noche, m(1, 6), -2, 6, 5); b(PALETA.marfil, m(2, 4), -1, 4, 3); b(PALETA.coral, m(2, 2), 0, 2, 2); b(PALETA.noche, m(2, 1), 1, 1, 1); // ojo con pupila roja
      b(0x3a0d0d, m(1, 2), -3, 2, 1); b(0x3a0d0d, m(3, 2), -4, 2, 1); b(0x3a0d0d, m(5, 2), -5, 2, 1); // ceño en escalera: baja hacia el centro
    }
    b(PALETA.noche, -3, 4, 6, 1); b(PALETA.noche, -4, 5, 1, 1); b(PALETA.noche, 3, 5, 1, 1); // boca torcida hacia abajo
    for (const [x, y, w, h] of [[8, -8, 2, 1], [11, -8, 2, 1], [10, -10, 1, 2], [10, -7, 1, 2]] as const) b(PALETA.coral, x, y, w, h); // vena de enojo
    viejo.add(cara);
    for (const o of viejo.list) if (o instanceof Phaser.GameObjects.Image || o instanceof Phaser.GameObjects.Sprite) o.setTint(0xff8a80);
    if (!REDUCIDO) this.tweens.add({ targets: viejo, x: viejo.x + 6, y: viejo.y - 3, duration: 45, yoyo: true, repeat: 9 });
    // Vapor: 6 bloques claros que suben desde el lomo de la nave (se destruyen al acabar).
    const bx = POD_X + cx, by = POD_Y + cy - 14;
    for (let i = 0; i < 6 && !REDUCIDO; i++) {
      const lado = i % 2 ? 1 : -1, v = this.add.rectangle(bx + lado * (30 + (i >> 1) * 22), by, 12, 12, PALETA.marfil, 0.9).setDepth(930);
      this.ui.escena.add(v);
      this.tweens.add({ targets: v, x: v.x + lado * 14, y: by - 58 - (i % 3) * 12, alpha: 0, scale: 2, duration: 800, delay: i * 90, onComplete: () => v.destroy() });
    }
    // Cartel claro sobre la bahía: qué pasó y qué cuesta (el aviso de abajo repite la causa).
    const y = 58, t = letras(this, 180, y - 9, "¡SE FUE ENOJADO!", 3, PALETA.marfil).setOrigin(0.5).setDepth(952), t2 = letras(this, 180, y + 14, "Se acabó el tiempo · pod perdido", 1.5, 0xffd0d0).setOrigin(0.5).setDepth(952);
    const f = this.add.rectangle(180, y, Math.max(t.width, t2.width) + 28, 54, 0x8a1f2a, 0.96).setStrokeStyle(3, PALETA.coral).setDepth(951);
    this.ui.escena.add([f, t, t2]);
    this.enojoHasta = Date.now() + 1900;
    if (!REDUCIDO) this.tweens.add({ targets: [f, t, t2], scale: { from: 0.5, to: 1 }, duration: 220, ease: "Back.Out" });
    this.tweens.add({ targets: [f, t, t2], alpha: 0, delay: 1600, duration: 300, onComplete: () => { f.destroy(); t.destroy(); t2.destroy(); } });
  }

  /** Cartel que aparece tras `retraso` ms, se queda `ms` y se desvanece (SCRUM-145). */
  private cartel(c: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite, retraso: number, ms: number) {
    this.ui.escena.add(c);
    c.setAlpha(0).setDepth(940);
    this.tweens.add({ targets: c, alpha: 1, duration: 150, delay: retraso, hold: ms, yoyo: true, onComplete: () => c.destroy() });
    this.carteles.push({ c, hasta: Date.now() + retraso + ms + 300 });
  }

  /** Puerta de ~3,5 s al entrar un pod nuevo (no el primero ni tras el último): solo práctica normal de nivel 1/2; `?puertas=0` la apaga, `?puertas=1` la fuerza (pruebas). */
  private abrirPuerta(p: Pantalla) {
    const q = new URLSearchParams(location.search).get("puertas");
    const ok = q === "1" || (q !== "0" && p.practica && !this.net.tutorial);
    if (!ok || this.puertaViva || (p.nivel !== 1 && p.nivel !== 2)) return;
    const h = mostrarPuerta(this, generarPuerta(this.puertaSemilla, p.nivel, this.puertasVistas++), (a) => {
      this.puertaViva = null;
      if (this.enRuta(this.net.estado) && this.podC?.active) this.llegada(this.net.estado, 300); // también al saltarla o si se agota (a === null)
      if (a === null) return;
      this.puertaRacha = a ? this.puertaRacha + 1 : 0;
      if (a) this.flotar(`+10 · racha ${this.puertaRacha}`);
    });
    this.puertaViva = h;
  }

  private enRuta(p: Pantalla) { return p.practica && !this.net.tutorial; }
  /** Los 5 puntos de la ruta sobre la nave: reparadas en verde, la actual en ámbar. */
  private pintarRuta(num: number) {
    if (!this.rutaG?.active) { this.rutaG = this.add.graphics(); this.ui.escena.add(this.rutaG); }
    const g = this.rutaG.clear();
    if (!num) return;
    const y = RUTA.lineaY, k = puntoRuta(num);
    g.fillStyle(PALETA.noche, 0.9).fillRoundedRect(xPunto(0) - 14, y - 11, xPunto(RUTA.puntos - 1) - xPunto(0) + 28, 22, 8).fillStyle(PALETA.niebla).fillRect(xPunto(0), y - 1, xPunto(RUTA.puntos - 1) - xPunto(0), 2);
    for (let i = 0; i < RUTA.puntos; i++) g.fillStyle(i < k ? PALETA.salvia : i === k ? PALETA.ambar : PALETA.pizarra).fillRect(xPunto(i) - 6, y - 6, 12, 12).lineStyle(2, i > k ? PALETA.niebla : PALETA.marfil).strokeRect(xPunto(i) - 6, y - 6, 12, 12);
  }
  /** Llegada a una falla: aviso corto de cuál es y en qué zonas (no tapa el panel ni hay que cerrarlo) y, después, la nave se encoge. */
  private llegada(p: Pantalla, retraso: number) {
    const num = this.podNum, nave = this.podC!;
    this.time.delayedCall(retraso, () => {
      if (!nave.active || nave !== this.podC) return;
      if (this.guiaP) return this.llegada(p, 300); // la guía de Chispa taparía el aviso: sale al cerrarla
      if (!REDUCIDO) this.time.delayedCall(2000, () => this.compactar(nave, num));
      const [a, b] = textoFalla(num, p.oleadas ? 0 : p.total, p.pod!.zonas.map((z) => z.nombre));
      const t = letras(this, 180, 190, a, 2.5, PALETA.ambar).setOrigin(0.5), t2 = letras(this, 180, 210, b, 1.5, PALETA.marfil).setOrigin(0.5);
      const c = this.add.container(0, 0, [this.add.rectangle(180, 200, Math.min(352, Math.max(t.width, t2.width) + 24), 46, PALETA.noche, 0.96).setStrokeStyle(2, PALETA.ambar), t, t2]).setDepth(952).setAlpha(0);
      this.ui.escena.add(this.tarjetaFalla = c);
      this.tweens.add({ targets: c, alpha: 1, duration: 150, hold: 1900, yoyo: true, onComplete: () => c.destroy() });
      this.time.delayedCall(2600, () => c.active && c.destroy()); // con «reducir movimiento» o la pestaña oculta, igual se va
    });
  }
  /** Tras mostrar la falla, la nave se encoge a su punto de la ruta y deja de distraer. */
  private compactar(nave: Bloque, num: number) {
    if (!nave.active || nave !== this.podC) return;
    this.tweens.killTweensOf(nave);
    const fin = { x: xNaveRuta(num), y: RUTA.y, scale: RUTA.escala };
    if (REDUCIDO) nave.setPosition(fin.x, fin.y).setScale(fin.scale); else this.tweens.add({ targets: nave, ...fin, duration: 450, ease: "Cubic.InOut" });
    this.podCompacto = true;
    this.pintar(this.net.estado);
  }

  /** Pod en la bahía armado por zonas; al cambiar de pod el anterior sale a la derecha y el nuevo entra. En práctica es la misma nave que avanza por la ruta. */
  private pintarPod(p: Pantalla) {
    const pod = p.pod!, num = p.oleadas || pod.numero <= p.total ? pod.numero : 0;
    if (num !== this.podNum) {
      const viejo = this.podC, enoj = p.enojados > this.enojadosAnim, ruta = this.enRuta(p);
      const avanza = ruta && !!viejo?.active && !enoj && !!num && !REDUCIDO ? { x: viejo.x, y: viejo.y, s: viejo.scale } : null;
      if (avanza) viejo!.destroy();
      else if (viejo) this.tweens.add({ targets: viejo, x: 420, alpha: 0, duration: 450, delay: enoj ? 1100 : 0, ease: "Cubic.In", onComplete: () => viejo.destroy() }); // el enojado se queda un momento con su cara
      this.podC = !num ? undefined : avanza ? this.add.container(avanza.x, avanza.y).setScale(avanza.s) : this.add.container(REDUCIDO ? POD_X : -400, POD_Y);
      const nuevo = this.podC;
      this.podCompacto = false;
      if (ruta) this.miNave = naveElegida(cargarPerfil(this.aliasPerfil()));
      if (nuevo && avanza) { // viaja pequeña al punto siguiente y se acerca a mostrar la falla
        this.ui.escena.add(nuevo);
        this.tweens.chain({ targets: nuevo, tweens: [{ x: xNaveRuta(num), y: RUTA.y, scale: RUTA.escala, duration: 500, delay: 250, ease: "Cubic.InOut" }, { x: POD_X, y: POD_Y, scale: 1, duration: 400, ease: "Cubic.Out", onStart: () => sonar("clic") }] });
      } else if (nuevo && !REDUCIDO) {
        this.ui.escena.add(nuevo);
        const retraso = viejo ? (enoj ? 1350 : 250) : 0;
        // Llega desde fuera de pantalla con un leve rebote (~1 s, ease-out).
        this.tweens.add({ targets: nuevo, x: POD_X, duration: 1000, ease: "Back.Out", easeParams: [0.8], delay: retraso, onStart: () => sonar("clic"), onComplete: () => nuevo.setX(POD_X) });
        setTimeout(() => { if (nuevo.active) { this.tweens.killTweensOf(nuevo); nuevo.setX(POD_X); } }, retraso + 1300); // tiempo real: pestaña oculta
      } else if (nuevo) this.ui.escena.add(nuevo);
      this.ui.bahia.play(num ? "bahia_ocupada" : "bahia");
      if (enoj) { this.enojadosAnim = p.enojados; if (viejo) this.enojar(viejo, this.podNum); }
      if (viejo && !enoj && !REDUCIDO) this.chispa.animar(); // el «¡REPARADO!» ya salió al cerrar la última zona (reparado)
      if (num && ruta && REDUCIDO) { this.podCompacto = true; nuevo!.setPosition(xNaveRuta(num), RUTA.y).setScale(RUTA.escala); }
      if (num && !ruta) this.cartel(anim(this, 180, 210 - SUBE_POD, "cartel_averia"), viejo ? CARTEL.averiaRetraso : 0, 1500);
      this.podNum = num;
      this.podDesde = ahoraJuego();
      this.limpiarMedida();
      // El «¡Pod despachado!» ya cumplió: al entrar el pod nuevo vuelve el objetivo.
      if (viejo) this.despachoHasta = Date.now() + CARTEL.avisoDespachoMs;
      if (viejo && num) this.abrirPuerta(p); else if (!num) this.puertaViva?.cerrar();
      if (num && ruta && !this.puertaViva) this.llegada(p, avanza ? 1150 : viejo ? CARTEL.averiaRetraso : 700); // con pregunta rápida, al cerrarla
    }
    this.ui.cola.setVisible(!this.enRuta(p)); // en práctica es una sola nave: no hay fila de espera
    if (this.enRuta(p)) this.pintarRuta(num); else this.rutaG?.active && this.rutaG.clear();
    if (!this.podC) return;
    const m = podDe(this.enRuta(p) ? this.miNave : pod.numero); // en práctica, siempre tu nave
    this.podC.removeAll(true);
   
    for (const zona of m.orden) {
      const estado = estadoZona(pod, zona as ZonaNombre, this.vistasVivas(p), sinPista(p, ahoraJuego())), s = sprite(`${m.id}_${zona}_${estado}`)!;
      const o = s.offset ?? { x: 0, y: 0 };
      this.podC.add(img(this, o.x * K, o.y * K, s.nombre).setOrigin(0));
      if (estado === "averiado" || estado === "quemado") {
        const h = (s.puntos?.humo as { x: number; y: number } | undefined) ?? { x: s.ancho / 2, y: 0 };
        if (!this.podCompacto) this.podC.add(anim(this, (o.x + h.x) * K, (o.y + h.y) * K, estado === "quemado" ? "humo_negro" : "humo"));
        this.podC.add(trianguloAlerta(this, (o.x + s.ancho / 2) * K, (o.y + h.y) * K + 4, 11));
      }
    }
  }
}
