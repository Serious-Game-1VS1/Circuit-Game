/**
 * Mecánica «reparacion» (boceto propuestas/BOCETO-REPARACION.html, fuente handoff/bocetos-fuentes/reparacion/plantilla.html): protoboard con
 * USB de 5 V, LED y huecos para resistencia (se pinta), capacitor (nivel 2) y transistor con pulsador (nivel 3). La física es la del motor
 * (spike/src/engine/ejercicios/reparacion.ts); cuando el circuito queda bien (o algo se quema) se manda la jugada `r:…` y el árbitro recalcula.
 * La lógica pura (jugada, diagnóstico) se prueba en test/reparacion.test.ts.
 */
import type * as Phaser from "phaser";
import { corrientesReparacion, estLedRep, okN2, REP, type EjercicioVisto, type EstadoLedRep } from "../../../spike/src/engine/ejercicios";
import type { Verdict, ZonaView } from "../../../spike/src/protocol";
import { RAMPAS } from "../paleta";
import { sonar } from "../audio";
import { coma, ohmios, REINTENTAR, type Bandas, type Mesa, type Vista } from "./dibujo";
import { manoSvg, ponTarjeta, primeraVez } from "./resultado";
import { entorno, hangar, trasComedia } from "./entornos";
import { abrirPintor, SIN_MAS } from "./pintor";
import { curvaUsb, montarUsb, SUBE_USB, type Usb } from "./usb";
import { botonBandeja, gestoPieza, huecoTocado, modoBajo, SUBE_PX, zonaToque } from "./gestos";
import { calorSvg, capSvg, fondoSvg, haloSvg, papelSvg, pataSvg, pngFijo, pulSvg, rayosSvg, resisSvg, transSvg, tramoPx, TXT } from "./reparacionPx";
import "./reparacion.css";

type Ej = Extract<EjercicioVisto, { tipo: "reparacion" }>;
type P2 = [number, number];
interface Hueco { id: "R1" | "C" | "Q" | "R2"; t: "R" | "C" | "Q"; a?: P2; b?: P2; c?: P2; bb?: P2; e?: P2; txt?: string; pasos?: string[] }
interface Nivel { nom: string; sub: string; tray: ("R" | "C" | "Q")[]; huecos: Hueco[]; led: P2; tag: P2; pul?: P2; cables: { d: string; c: string; g: "led" | "cap" | "base" }[]; pistas: string[] }
/** Lo que hay en cada hueco: R con ohmios y franjas; C y Q con su orientación (`ok` = bien puesto). */
export interface Piezas { R1?: { ohm: number; b: Bandas }; R2?: { ohm: number; b: Bandas }; C?: { ok: boolean; tocado?: boolean; malo?: boolean }; Q?: { ok: boolean } }

const MAS = 156, MENOS = 290;
const ROJO = "#ff5a4e", AZUL = "#4aa3ff", AMAR = "#ffcf3d", VERDE = "#4ec96f", LILA = "#c07cff";
const DATOS = "5 V · LED 2 V 15 mA\n¿Cuántos ohmios (Ω)?";
/** De número a colores, con un ejemplo que no es la respuesta de ningún nivel (68 000 Ω). */
export const A_COLORES = "Del número a colores: franjas 1 y 2 = las dos primeras cifras; franja 3 = cuántos ceros siguen (columna ×). Ej.: 68 000 Ω → azul (6), gris (8), naranja (3 ceros).";
/** PISTA dentro del «¿Cuántos ohmios?»: la cuenta paso a paso, sin el resultado. */
export const PASOS_LED = ["1. Voltios que sobran = fuente − LED. Esos los gasta la resistencia. Haz la resta con los datos de arriba.", "2. Pasa los mA (milésimas de amperio) del LED a A dividiendo entre 1000. Ej.: 20 mA = 0,020 A.",
  "3. Ohmios (Ω) = voltios que sobran ÷ amperios: dicen cuánto frena la resistencia. Divide tus dos resultados.", "4. " + A_COLORES];
export const PASOS_BASE = ["1. Voltios que sobran = fuente − los 0,7 V que usa la base. Esos los gasta su resistencia. Haz la resta.", "2. Pasa a A los mA de la base (÷ 1000) para 1 mA y para 2 mA. Ej.: 20 mA = 0,020 A.",
  "3. Ohmios = voltios que sobran ÷ amperios. Haz la cuenta con cada corriente: sirve un valor entre los dos.", "4. " + A_COLORES];
/** Qué franja mirar: si lo puesto tiene más o menos cifras que lo bueno, fallan los ceros (franja 3); si no, las cifras. `ohm` lo dice en voz alta (Novato lo rotula). */
export function franjaMal(puesto: number, bueno: number, ohm = true): string {
  const d = String(Math.round(puesto)).length - String(Math.round(bueno)).length;
  const que = d > 0 ? "sobran ceros (franja 3)." : d < 0 ? "faltan ceros (franja 3)." : "los ceros van bien; revisa las cifras (franjas 1 y 2).";
  return ` ${ohm ? `Pusiste ${ohmios(puesto)}: ${que}` : que[0]!.toUpperCase() + que.slice(1)}`; // sin el «Pusiste…» empieza frase: mayúscula
}
export const NIV: Nivel[] = [
  { nom: "ENCIENDE EL LED", sub: "Pon la pieza y conecta el USB.", tray: ["R"],
    huecos: [{ id: "R1", t: "R", a: [130, 224], b: [210, 224], txt: DATOS, pasos: PASOS_LED }],
    led: [270, 190], tag: [292, 170],
    cables: [{ d: "M130 156V224", c: ROJO, g: "led" }, { d: "M210 224H258", c: AMAR, g: "led" }, { d: "M282 224V290", c: AZUL, g: "led" }],
    pistas: ["La resistencia frena la corriente y sus ohmios (Ω) dicen cuánto: con pocos pasa mucha y el LED se quema; con muchos, apenas brilla. Este LED pide 15 mA (mA = milésimas de amperio).",
      "La cuenta: voltios que sobran = fuente − LED; pasa los mA a A (÷ 1000); ohmios = voltios que sobran ÷ amperios. El botón PISTA de la pantalla de pintar la hace contigo.",
      "Ejemplo con otros números: fuente 9 V, LED 2 V, 7 mA → sobran 7 V; 7 mA = 0,007 A; 7 ÷ 0,007 = 1000 Ω → 1, 0 y dos ceros: marrón, negro, rojo."] },
  { nom: "QUE SE APAGUE DESPACIO", sub: "Al quitar el USB, el LED debe apagarse poco a poco.", tray: ["R", "C"],
    huecos: [{ id: "R1", t: "R", a: [140, 224], b: [220, 224], txt: DATOS, pasos: PASOS_LED }, { id: "C", t: "C", a: [96, 190], b: [96, 258] }],
    led: [270, 190], tag: [292, 170],
    cables: [{ d: "M140 156V224", c: ROJO, g: "led" }, { d: "M220 224H258", c: AMAR, g: "led" }, { d: "M282 224V290", c: AZUL, g: "led" }, { d: "M96 156V190", c: ROJO, g: "cap" }, { d: "M96 258V290", c: AZUL, g: "cap" }],
    pistas: ["Al quitar el USB, algo tiene que seguir dando corriente al LED unos segundos.", "El capacitor guarda carga como una pila pequeña: se carga con el USB y se descarga por el LED. Sus µF dicen su tamaño: más µF, más carga guarda.",
      "El capacitor tiene polaridad: su franja clara con «−» va hacia el riel − (azul). Al revés se calienta. Tócalo para girarlo."] },
  { nom: "LED CON PULSADOR", sub: "El LED solo debe encenderse mientras pulsas.", tray: ["R", "Q"],
    huecos: [{ id: "R1", t: "R", a: [160, 200], b: [240, 200], txt: DATOS, pasos: PASOS_LED }, { id: "Q", t: "Q", c: [282, 234], bb: [282, 252], e: [282, 270] }, { id: "R2", t: "R", a: [172, 252], b: [252, 252], txt: "5 V · base 0,7 V · 1 a 2 mA\n¿Cuántos ohmios?", pasos: PASOS_BASE }],
    led: [270, 180], tag: [294, 158], pul: [123, 252],
    cables: [{ d: "M160 156V200", c: ROJO, g: "led" }, { d: "M240 200H258V214", c: AMAR, g: "led" }, { d: "M282 214V234", c: VERDE, g: "led" }, { d: "M282 270V290", c: AZUL, g: "led" },
      { d: "M100 156V252", c: ROJO, g: "base" }, { d: "M146 252H172", c: LILA, g: "base" }, { d: "M252 252H282", c: LILA, g: "base" }],
    pistas: ["El transistor es un interruptor: una corriente pequeña en su base (B) deja pasar la del LED de C a E. El pulsador da esa corriente pequeña.",
      "La base aguanta poca corriente: necesita su propia resistencia, de miles de ohmios. Con pocos se quema; con demasiados no enciende. Calcúlala con PISTA al pintarla.",
      "Mira las letras del transistor: C arriba (hacia el LED) y E abajo (hacia −). Si ves E arriba, desenchufa y tócalo para girarlo."] },
];
/** Aviso al fallar: qué pasó, por qué y qué hacer. Los de ohmios llevan detrás qué franja mirar (`franjaMal`). */
export const DIAG = {
  sinR: "El hueco está vacío: sin pieza, la corriente no tiene camino. Desenchufa y pon la resistencia.",
  quemado: "Muy pocos ohmios frenan poco: pasó demasiada corriente y el LED se quemó. Más ohmios = menos corriente: desenchufa y pinta más.",
  brillante: "Pocos ohmios: pasan más de 15 mA y el LED se calienta. Desenchufa y pinta más ohmios.",
  tenue: "Demasiados ohmios: más ohmios = menos corriente, y con tan poca el LED brilla poco. Pinta menos ohmios.",
  apagado: "Muchísimos ohmios: casi no pasa corriente y el LED no se ve. Pinta muchos menos ohmios.",
  golpe: "Se apagó de golpe: nada guardó carga. Pon el capacitor con su «−» hacia el riel −.",
  sinCap: "Se apagó de golpe: nada guardó carga. Falta la pieza que la guarda: va en el hueco que parpadea.",
  capMal: "Capacitor al revés: su «−» quedó hacia el riel + y se calentó. Tócalo para girarlo: el «−» va al riel − (azul).",
  sinQ: "Falta el transistor: el LED no tiene camino hacia −. Ponlo en su hueco.",
  sinBase: "Falta la resistencia de la base: al pulsar no llega corriente a B. Píntala y ponla.",
  qReves: "Transistor al revés (E arriba): así casi no amplifica y por el LED solo pasa una corriente tan pequeña como la de la base: apenas brilla. Desenchufa y tócalo para girarlo.",
  qRevesLuz: "Enciende, pero al revés (E arriba) el transistor casi no amplifica: por el LED solo pasa una corriente parecida a la de la base. Desenchufa y tócalo para girarlo.",
  qQuemado: "Muy pocos ohmios en la base: le llegó demasiada corriente y el transistor se quemó. Pinta más ohmios.",
  baseMucha: "Pocos ohmios en la base: le llega demasiada corriente y puede quemarse. Pinta más ohmios.",
  tenueBase: "Demasiados ohmios en la base: casi no le llega corriente y el LED no enciende. Pinta menos ohmios.",
  sinRestar: "Brilla débil (unos 9 mA de 15): parece que dividiste los 5 V enteros. Faltó restar los 2 V del LED: rehaz la cuenta con los voltios que sobran.",
} as const;
/** LED de los niveles 1 y 3: más de 300 Ω ya no da los 15 mA (sirven 150-270 Ω); hasta 400 Ω es la cuenta sin restar el LED (5 V ÷ 15 mA ≈ 333 Ω). El nivel 2 acepta hasta 1 kΩ a propósito (apagado lento). */
export const R1_MAX = REP.R1_MAX, R1_SIN_RESTAR = 400;
const lejos = (nivel: number, p: Piezas): Diag | null => nivel === 1 || !p.R1 || p.R1.ohm <= R1_MAX ? null : p.R1.ohm <= R1_SIN_RESTAR ? "sinRestar" : "tenue";
/** Ohmios que valen, solo para decir qué franja mirar (no se muestran): LED 3 V ÷ 15 mA; base, de 2150 a 4300 Ω. */
const BUENO = { R1: (REP.V - REP.VLED) / 0.015, R2: 3000 };
const DE_R1: Partial<Record<Diag, "R1" | "R2">> = { quemado: "R1", brillante: "R1", tenue: "R1", apagado: "R1", qQuemado: "R2", baseMucha: "R2", tenueBase: "R2" };
/** El aviso con lo que puso el jugador (qué franja revisar). */
export const decir = (k: Diag, p: Piezas) => { const h = DE_R1[k], r = h && p[h]; return DIAG[k] + (r ? franjaMal(r.ohm, BUENO[h]) : ""); };
type Diag = keyof typeof DIAG;
/** Lo que comenta un aviso: mientras siga igual, PISTA lo repite. Los de ohmios miran solo su resistencia `r` (el transistor quemado se cambia y la causa sigue); «caliente» (`malo`) se pasa solo y no es un cambio. La comparte el Técnico. */
export const firmaAviso = (r: "R1" | "R2" | undefined, p: { R1?: unknown; R2?: unknown }) => JSON.stringify(r ? p[r] : p, (c, v) => (c === "malo" ? undefined : v));
/** Nivel 2, al quitar el USB sin apagado lento: sin capacitor no se habla de polaridad (aún no hay nada que girar). */
export const sinCarga = (c?: { ok: boolean }): Diag => c ? "golpe" : "sinCap";
/** Cierre del nivel: la regla que explica los avisos de «se quemó» y «brilla poco». */
export const PORQUE_R = "Más ohmios = menos corriente. Con pocos ohmios pasa demasiada y el LED se quema; con muchos, brilla poco.";
/** Cierre del nivel del transistor: qué es cada pata. */
export const PATAS_Q = (carga: string) => `B (base) controla; la corriente del ${carga} entra por C (colector) y sale por E (emisor). Al revés casi no amplifica: solo pasa una corriente como la de la base.`;
/** Tarjeta de fallo: título, porqué SIN decir la solución (`i` = mA que pasan). La franja que falla queda para PISTA. */
export const FALLO: Record<Diag, [titulo: string, porque: (i: string) => string]> = {
  quemado: ["¡SE QUEMÓ EL LED!", (i) => `Pasaron ${i} mA y este LED es de 15: la resistencia frenó muy poco. Con ella, un LED nuevo también se quema.`],
  brillante: ["BRILLA DEMASIADO", (i) => `Pasan ${i} mA y este LED es de 15: la resistencia frena poco y el LED se calienta.`],
  tenue: ["BRILLA POCO", (i) => `Solo pasan ${i} mA de 15: la resistencia frena demasiado.`],
  apagado: ["NO SE VE", () => "Casi no pasa corriente: la resistencia frena muchísimo."],
  sinRestar: ["BRILLA DÉBIL", (i) => `Solo pasan ${i} mA de 15. El LED se queda con 2 V: la resistencia no gasta los 5 V enteros.`],
  sinR: ["HUECO VACÍO", () => "Sin pieza en ese hueco, la corriente no tiene camino."],
  golpe: ["SE APAGÓ DE GOLPE", () => "Sin el USB, el capacitor no le dio carga al LED. Mira hacia dónde va su «−»."],
  sinCap: ["SE APAGÓ DE GOLPE", () => "Al quitar el USB, nada guardó carga para el LED."],
  capMal: ["¡CAPACITOR CALIENTE!", () => "Tiene polaridad: con la franja «−» hacia el riel + se calienta y la PC corta el puerto."],
  sinQ: ["FALTA EL TRANSISTOR", () => "Sin él, el LED no tiene camino hacia −."],
  sinBase: ["FALTA LA BASE", () => "Al pulsar no llega corriente a la base (B): le falta su resistencia."],
  qReves: ["TRANSISTOR AL REVÉS", () => "La E quedó arriba: así casi no amplifica y el LED apenas recibe corriente."],
  qRevesLuz: ["TRANSISTOR AL REVÉS", () => "Enciende, pero con la E arriba casi no amplifica."],
  qQuemado: ["¡SE QUEMÓ EL TRANSISTOR!", () => "A su base le llegó demasiada corriente: esa resistencia frena muy poco."],
  baseMucha: ["MUCHA CORRIENTE EN LA BASE", () => "La resistencia de la base frena muy poco: el transistor puede quemarse."],
  tenueBase: ["POCA CORRIENTE EN LA BASE", () => "La resistencia de la base frena demasiado y el LED no recibe lo que pide."],
};
const NOMBRE = { R: "Resistencia", C: "Capacitor", Q: "Transistor" }, DETALLE = { R: "sin colores", C: "2200 µF", Q: "NPN BC547" };

const PIEZA = { R: "una resistencia", C: "un capacitor", Q: "el transistor" };
/**
 * El momento de la reparación para la PISTA: qué pieza falta, el último aviso (si las piezas siguen como estaban) o qué hacer para probar.
 * null = nada concreto: van las pistas del nivel.
 */
export function pasoReparacion(o: { falta?: "R" | "C" | "Q"; ultimo: string | null; usb: boolean; pulsar: boolean }): string | null {
  if (o.falta) return `Falta ${PIEZA[o.falta]} en el hueco que parpadea: está en la bandeja de abajo.${o.usb ? " Antes, desenchufa el USB." : ""}`;
  if (o.ultimo) return o.ultimo;
  if (!o.usb) return "Ya está todo puesto: lleva el USB al puerto de la PC para probarlo.";
  return o.pulsar ? "Con el USB puesto, mantén pulsado el botón para ver si enciende." : null;
}

/** La jugada de lo puesto (ohmios recortados a 7 cifras: la gramática del motor). */
export function jugada(nivel: number, p: Piezas): string {
  const o = (x: number) => Math.min(Math.round(x), 9_999_999);
  return `r:R1=${o(p.R1?.ohm ?? 0)}${nivel === 1 && p.C ? `;C=${p.C.ok ? "+" : "-"}` : ""}${nivel === 2 && p.Q && p.R2 ? `;Q=${p.Q.ok ? "CBE" : "EBC"};R2=${o(p.R2.ohm)}` : ""}`;
}
/** Qué avisar con el USB puesto (null = nada que decir). En el nivel 3 solo mientras se pulsa. */
export function diagnostico(nivel: number, p: Piezas, iLed: number): Diag | null {
  const e = estLedRep(iLed);
  if (nivel < 2) return !p.R1 ? "sinR" : e === "encendido" || (nivel === 1 && okN2(iLed)) ? lejos(nivel, p) : e === "quemado" ? "quemado" : e;
  const rb = p.R2?.ohm;
  return !p.Q ? "sinQ" : rb === undefined ? "sinBase" : rb < REP.RB_MIN ? "baseMucha" : !p.Q.ok ? (e === "encendido" ? null : "qReves") : rb > REP.RB_MAX ? "tenueBase" : e === "encendido" ? lejos(nivel, p) : e === "quemado" ? "quemado" : e;
}

const mA = (i: number) => Math.round(i * 1000);
const fmA = (i: number) => i < 0.00095 ? coma(i * 1000, 2) : i < 0.00995 ? coma(i * 1000, 1) : String(mA(i));
const T = (x: number, y: number, s: string, c: string, z = 10) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${z}" font-family="monospace" font-weight="700" fill="${c}">${s}</text>`;
const traySvg = { R: () => resisSvg(0, 0, [null, null, null]).replace("translate(0 0)", "translate(0 0) scale(1.1)") + `<path d="M-38 0h12M26 0h12" stroke="#9a9a9a" stroke-width="3"/>`,
  C: () => `<g transform="rotate(90) scale(.85)">${capSvg(0, 0, true)}</g><path d="M-38 0h18M20 0h18" stroke="#9a9a9a" stroke-width="3"/>`,
  Q: () => `<g transform="translate(-18 -15) scale(.85)">${transSvg([0, 0], true)}</g>` };
const LEDPNG = (e: EstadoLedRep) => pngFijo(`arte/piezas/led/led_rojo_${e}.png`);
const humoSvg = (x: number, y: number) => [0, 1, 2].map((k) => `<image href="arte/fallos/humo_negro_${k}.png" x="${x - 14 + k * 8}" y="${y - 14 - k * 8}" width="24" height="24" opacity=".85"/>`).join("");
const PC = { x: 136, y: 78 }, PUERTO = { x: 56, y: 118 }, SUELTO = { x: 262, y: 138 }; // suelto reposa sobre la placa, bajo la franja de arriba (PC), que es donde sale el cartel de fallo: nunca lo tapa
function caja(h: Hueco): [number, number, number, number] {
  if (h.t === "R") return [h.a![0] - 10, h.a![1] - 22, h.b![0] - h.a![0] + 20, 44];
  if (h.t === "C") return [h.a![0] - 24, h.a![1] - 10, 48, h.b![1] - h.a![1] + 20];
  return [h.c![0] - 12, h.c![1] - 12, 50, 60];
}

export function reparacion(raiz: HTMLElement, z: ZonaView, mesa: Mesa, _escena: Phaser.Scene): Vista {
  const niv = (z.reto as Ej).nivel, L = NIV[niv]!;
  raiz.innerHTML = `<section class="repa" data-tarjeta data-comedia><svg class="escena" id="repEsc" viewBox="0 0 336 300" preserveAspectRatio="xMidYMax meet" aria-label="Protoboard con USB">
    ${fondoSvg()}
    <g id="repCir"></g></svg>
    <div class="bandeja" aria-label="Piezas" data-cede></div></section>`;
  const svg = raiz.querySelector<SVGSVGElement>("#repEsc")!, cir = raiz.querySelector<SVGGElement>("#repCir")!;

  const piezas: Piezas = {};
  let pulsado: number | "tecla" | false = false, quemado = { led: false, q: false, cap: false }, fade: { t: number; i0: number; tau: number; bien: boolean } | null = null;
  let vigente = () => false; // ¿sigue como estaba lo que comentó `ultimo`? Si cambió, el aviso viejo ya no es el momento
  let ultimo: string | null = null, avisado: string | null = null, bienDesde = 0, hecho = false, puestas = 0, pico = { led: 0, q: 0 }, lastILed = 0, ahora = performance.now();
  let capEn = 0, durFade = 0, girado: string | null = null, usb: Usb, logrado = { iLed: 0, ib: 0 };
  const sec = raiz.querySelector<HTMLElement>(".repa")!;
  /** Novato, nivel 1: la mano enseña a poner la pieza, pintarla y enchufar, una sola vez y hasta la primera prueba. Su capa cubre placa y bandeja. */
  let conMano = niv === 0 && primeraVez("cs-mano-reparacion"), manoPuesta = "";
  sec.insertAdjacentHTML("beforeend", `<svg class="sobre" aria-hidden="true"></svg>`);
  sec.style.position = "relative";
  const manoCapa = sec.lastElementChild!;
  let quitarTarjeta = () => {}, turno = 0, malo: Diag | null = null, usbG: Element | undefined;
  /** La tarjeta (o la que está por salir) ya no vale: la placa cambió. */
  const limpia = () => { turno++; malo = null; quitarTarjeta(); quitarTarjeta = () => {}; mesa.quitarFallo(); };
  const tareas: { en: number; f: () => void }[] = [];
  const luego = (f: () => void, ms: number) => tareas.push({ en: ahora + ms, f });
  const activo = () => L.huecos.find((h) => !piezas[h.id]);

  /** Corrientes con el USB enchufado (o en la descarga del capacitor). */
  function calcula() {
    const on = usb?.conectado(), r = { iLed: 0, ib: 0, fuga: 0, base: false, cap: false };
    if (fade) { r.iLed = fade.i0 * Math.exp(-(ahora - fade.t) / 1000 / fade.tau); r.cap = r.iLed > 0.0005; return r; }
    if (!on) return r;
    if (piezas.C && !piezas.C.ok && !quemado.cap) { r.fuga = 0.3; r.cap = true; } // electrolítico al revés con 5 V: fuga grande y se calienta
    if (!piezas.R1 || quemado.led) return r;
    if (niv === 2 && !(piezas.Q && !quemado.q && pulsado !== false && piezas.R2)) return r;
    const c = corrientesReparacion(niv, { r1: piezas.R1.ohm, q: piezas.Q ? (piezas.Q.ok ? "CBE" : "EBC") : undefined, r2: piezas.R2?.ohm });
    r.iLed = c.iLed; r.ib = c.ib; r.base = niv === 2;
    return r;
  }

  // ------------------------------------------------------------------ carteles y pistas (en el marco)
  function marca(k: Diag | null) {
    if (!k) return;
    const txt = decir(k, piezas);
    if (ultimo !== txt) { ultimo = txt; mesa.pistaNueva(); }
    const antes = firmaAviso(DE_R1[k], piezas); vigente = () => firmaAviso(DE_R1[k], piezas) === antes;
    if (avisado !== txt) { avisado = txt; mesa.accidente?.(k); tarjeta(k); if (k !== "quemado" && k !== "qQuemado") mesa.fallo(k, k === "capMal"); } // las quemadas las cuenta quema()
  }
  /** Primero se ve en la placa y en el hangar (comedia); luego la tarjeta, al pie: no tapa ni la una ni la otra. */
  function tarjeta(k: Diag) {
    limpia(); malo = k;
    const [titulo, porque] = FALLO[k], i = fmA(k === "quemado" ? pico.led : calcula().iLed), n = turno;
    const repinta = k === "qQuemado" ? undefined : k === "sinRestar" ? "R1" : DE_R1[k];
    quitarTarjeta = trasComedia(() => {
      if (n !== turno || hecho) return;
      quitarTarjeta = ponTarjeta(sec, { tipo: "fallo", titulo, porque: porque(i), boton: REINTENTAR, alTocar: () => {
        limpia();
        if (usb.conectado()) { usb.poner(false); alQuitar(true); } // desenchufar pone el LED nuevo (o quita el transistor quemado)
        if (repinta && piezas[repinta]) pintor(L.huecos.find((h) => h.id === repinta)!);
      } });
      pinta(); // la placa se achica para dejar sitio: las zonas táctiles se recalculan
    });
  }

  // ------------------------------------------------------------------ dibujo
  function ledSvg(r: ReturnType<typeof calcula>) {
    const [x, y] = L.led, e = quemado.led ? "quemado" : estLedRep(r.iLed), i = r.iLed;
    const halo = e === "quemado" || i < 0.0005 ? 0 : Math.min(1, Math.log10(i / 0.0005) / 1.7), fuerte = e === "brillante";
    return `${haloSvg(x, y - 2, fuerte ? 40 : 14 + 18 * halo, RAMPAS.led.luz, fuerte ? 0.6 : 0.55 * halo)}
    ${fuerte ? `${rayosSvg(x, y)}` : ""}
    ${pataSvg(`M${x - 4} ${y + 16}V${y + 26}H${x - 12}V${y + 34}M${x + 4} ${y + 16}V${y + 26}H${x + 12}V${y + 34}`)}
    <image href="${LEDPNG(e)}" x="${x - 18}" y="${y - 18}" width="36" height="36"/>
    ${fuerte ? calorSvg([x - 14, y + 8], [x + 14, y + 8]) : ""}${quemado.led ? humoSvg(x, y - 20) : ""}`;
  }
  function piezaSvg(h: Hueco, r: ReturnType<typeof calcula>) {
    if (h.t === "R") {
      const p = piezas[h.id as "R1" | "R2"]!, cx = (h.a![0] + h.b![0]) / 2;
      const i = h.id === "R1" ? (quemado.led ? pico.led : r.iLed) : (quemado.q ? pico.q : r.ib);
      return `${pataSvg(`M${h.a![0]} ${h.a![1]}H${h.b![0]}`)}${resisSvg(cx, h.a![1], p.b)}<text x="${cx}" y="${h.a![1] - 15}" text-anchor="middle" font-size="10" fill="${TXT}">${ohmios(p.ohm)}${usb.conectado() ? ` · ${fmA(i)} mA` : ""}</text>`;
    }
    if (h.t === "C") {
      const p = piezas.C!, [x, y] = h.a!, carga = fade ? Math.min(1, r.iLed / fade.i0) : usb.conectado() && p.ok ? 1 : 0;
      return `${pataSvg(`M${x} ${y}V${h.b![1]}`)}${capSvg(x, (y + h.b![1]) / 2, p.ok, carga, p.malo)}${p.tocado || p.malo ? "" : `<text x="${x - 46}" y="${y + 30}" text-anchor="middle" font-size="10" fill="${TXT}"><tspan x="${x - 46}">Toca para</tspan><tspan x="${x - 46}" dy="12">girar</tspan></text>`}${p.malo ? humoSvg(x, y) : !p.ok && usb.conectado() ? calorSvg([x - 6, y - 2], [x + 6, y - 2]) : ""}`;
    }
    return (quemado.q ? humoSvg(h.c![0] + 20, h.c![1] - 6) : "") + transSvg(h.c!, piezas.Q!.ok, quemado.q); // el humo detrás: no tapa C, B, E
  }
  function pinta() {
    const r = calcula(), on = usb?.conectado(), act = activo(), escala = svg.getScreenCTM()?.a ?? 1;
    const flujo = { led: r.iLed > 0.0005, base: r.base && r.ib > 0, cap: r.cap }, vivo = on && (flujo.led || flujo.base || flujo.cap);
    const grosor: Record<string, number> = { base: 2 }; // la corriente de la base, más fina que la del LED
    const tramo = (d: string, c: string, f: boolean, g = "", inv = false) => tramoPx(d, c, f, grosor[g] ?? 4, inv); // el − vuelve hacia el USB
    let h = tramo(`M30 ${MAS}H326`, "#a83a33", !!vivo || (!!fade && flujo.cap)) + tramo(`M30 ${MENOS}H326`, "#2f5f9a", !!vivo || (!!fade && flujo.cap), "", true);
    h += tramo(`M70 140V${MAS}`, ROJO, !!vivo) + tramo(`M42 140V146H16V${MENOS}H30`, AZUL, !!vivo, "", true);
    h += `<text x="22" y="${MAS + 4}" text-anchor="middle" font-size="14" fill="#d8433a">+</text><text x="22" y="${MENOS - 6}" text-anchor="middle" font-size="14" fill="#3a6fd1">−</text>`;
    for (const c of L.cables) h += tramo(c.d, c.c, flujo[c.g], c.g);
    for (const hu of L.huecos) { // el hueco activo parpadea; los que vienen después, apagados
      const [x, y, w, hh] = caja(hu), pins = hu.t === "Q" ? [hu.c!, hu.bb!, hu.e!] : [hu.a!, hu.b!];
      if (!piezas[hu.id]) h += `<rect class="${hu === act && !hecho ? "hueco" : "futuro"}" x="${x}" y="${y}" width="${w}" height="${hh}"/>` + pins.map(([px, py]) => `<rect class="agujero" x="${px - 4}" y="${py - 4}" width="8" height="8"/>`).join("");
      else h += `<g data-h="${hu.id}" class="${hu.id === girado ? "gira" : ""}">${piezaSvg(hu, r)}</g>`;
      // zona táctil de 64 unidades como mínimo (52 de alto si hay dos resistencias una sobre otra) y nunca menos de 48 px reales: si dos se pisan, gana la más cercana al dedo (huecoTocado)
      const [zx, zy, zw, zh] = zonaToque([x, y, w, hh], escala, 64, hu.t === "R" && L.huecos.filter((q) => q.t === "R").length > 1 ? 52 : 64);
      h += `<rect class="hit" data-h="${hu.id}" x="${zx}" y="${zy}" width="${zw}" height="${zh}" fill="#0000" tabindex="0" role="button" aria-label="${NOMBRE[hu.t]} ${hu.id}"/>`;
    }
    if (L.pul) {
      const [cx, cy] = L.pul;
      h += `<g class="pul${pulsado !== false ? " on" : ""}" data-pul tabindex="0" role="button" aria-label="Pulsador">${pulSvg(cx, cy)}<circle class="hit" cx="${cx}" cy="${cy}" r="26"/></g>${T(cx + 6, cy - 30, "MANTÉN", TXT, 10)}`;
    }
    h += ledSvg(r);
    const toca = niv === 0 && !piezas.R1 && !on && !hecho; // Nivel 1: toca poner la pieza; el USB espera
    usbG?.classList.toggle("atenuado", toca);
    const [tx, ty] = L.tag;
    h += `<g transform="translate(${tx} ${ty})">${papelSvg(38)}${T(19, 12, "2 V", "#14182b", 10)}${T(19, 25, "15 mA", "#14182b", 9)}</g>`;
    cir.innerHTML = h;
    const mano = conMano && !hecho && !on ? svgMano(toca) : "";
    if (mano !== manoPuesta) manoCapa.innerHTML = manoPuesta = mano; // solo al cambiar: reescribirla reiniciaría su animación
    lectura = `5 V · ${mA(r.iLed + r.ib + r.fuga)} mA`; usb?.repinta();
    for (const b of raiz.querySelectorAll<HTMLButtonElement>(".bandeja button")) b.classList.toggle("no", !act || act.t !== b.dataset.t || hecho);
    vigila(r);
  }
  let lectura = "";
  /** La mano (px de la sección): de la bandeja al hueco; con la pieza puesta, del enchufe al puerto. Acaba más abajo: lo arrastrado va sobre el dedo. */
  function svgMano(poner: boolean): string {
    const m = svg.getScreenCTM(), b = bandeja.getBoundingClientRect(); // la bandeja y no su botón: al entrar, el botón aún se mueve
    if (!m) return "";
    const s = sec.getBoundingClientRect(), px = (x: number, y: number, sube = 0) => { const p = new DOMPoint(x, y).matrixTransform(m); return [Math.round(p.x - s.left), Math.round(p.y + sube - s.top)]; };
    if (!poner) return manoSvg(px(SUELTO.x, SUELTO.y - 12), px(PUERTO.x, PUERTO.y - 12 + SUBE_USB));
    const [hx, hy, hw, hh] = caja(L.huecos[0]!);
    return manoSvg([Math.round(b.left + b.width / 2 - s.left), Math.round(b.top + 16 - s.top)], px(hx + hw / 2, hy + hh / 2, SUBE_PX));
  }

  // ------------------------------------------------------------------ reglas: consecuencias, aviso y envío al árbitro
  const envia = () => mesa.probar(jugada(niv, piezas));
  function quema(que: "led" | "q", i: number) {
    quemado[que] = true; pico[que] = i; sonar("quemada"); navigator.vibrate?.(180);
    marca(que === "led" ? "quemado" : "qQuemado"); mesa.fallo(que === "led" ? "quemado" : "qQuemado", true); pinta(); // el árbitro cuenta el fallo y la quemada
  }
  function vigila(r: ReturnType<typeof calcula>) {
    if (hecho) return;
    const on = usb?.conectado(), e = estLedRep(r.iLed);
    if (on && r.iLed > REP.QUEMA && !quemado.led) return quema("led", r.iLed);
    if (on && niv === 2 && pulsado !== false && r.ib > REP.QUEMA && !quemado.q) return quema("q", r.ib);
    if (on && r.fuga && !capEn) capEn = ahora + 1400;
    if (!on) { bienDesde = 0; return; }
    if (niv < 2 || (pulsado !== false && !quemado.q && !quemado.led)) { if (!quemado.led) marca(diagnostico(niv, piezas, r.iLed)); }
    const listo = niv !== 1 && e === "encendido" && !lejos(niv, piezas) && (niv === 0 || (pulsado !== false && !!piezas.Q?.ok && piezas.R2!.ohm >= REP.RB_MIN && piezas.R2!.ohm <= REP.RB_MAX)); // el árbitro solo ve lo que se manda: lo que aquí no vale, no se manda
    if (listo) { bienDesde ||= ahora; if (ahora - bienDesde > 1100) gana(); } else bienDesde = 0;
  }
  function capCaliente() { // electrolítico al revés: se hincha y humea; la PC corta el puerto (protección de sobrecorriente)
    capEn = 0;
    if (!usb.conectado() || !piezas.C || piezas.C.ok) return;
    piezas.C.malo = true; quemado.cap = true; sonar("quemada"); marca("capMal");
    usb.poner(false); alQuitar(true);
    luego(() => { if (piezas.C) piezas.C.malo = false; quemado.cap = false; pinta(); }, 1800); // se enfría y sigue en su hueco: el aviso pide tocarlo para girarlo
  }
  function alPoner() {
    fade = null; avisado = null; capEn = 0; desAvisado = false;
    if (piezas.R1) conMano = false; // ya probó: la mano terminó
    limpia(); // al volver a enchufar ya actuó: el aviso viejo no confunde
    sonar("cable"); pinta();
  }
  function alQuitar(forzado = false) {
    fade = null; capEn = 0;
    if (!forzado && niv === 1 && piezas.R1 && !quemado.led && lastILed > 0.0005) {
      if (piezas.C?.ok && !piezas.C.malo) fade = { t: ahora, i0: lastILed, tau: piezas.R1.ohm * REP.C_UF * 1e-6, bien: okN2(lastILed) };
      else marca(sinCarga(piezas.C));
    }
    if (quemado.led) luego(() => { quemado.led = false; pinta(); }, 700); // LED nuevo al desenchufar
    if (quemado.q) luego(() => { quemado.q = false; delete piezas.Q; pinta(); }, 700);
    sonar("clic"); pinta();
  }
  function gana() {
    if (hecho) return;
    const r = calcula(); logrado = { iLed: r.iLed, ib: r.ib };
    limpia(); hecho = true; sonar("correcto"); mesa.accidente?.("reparado"); envia(); pinta(); // el árbitro recalcula y, si está bien, el taller despacha
  }

  // ------------------------------------------------------------------ colocar piezas
  const ultimas: Partial<Record<Hueco["id"], Bandas>> = {}; // lo último pintado en CADA hueco: con las franjas de la otra resistencia, la PISTA de la base empezaba en el paso 4
  const pintor = (h: Hueco) => abrirPintor(raiz, { texto: h.txt!, mano: conMano, bandas: ultimas[h.id], pistas: h.pasos, alPoner: (ohm, b) => { ultimas[h.id] = b.slice(); piezas[h.id as "R1" | "R2"] = { ohm, b }; limpia(); mesa.sonar("pieza"); pinta(); } });
  let desAvisado = false; // tocar piezas con corriente cuenta 1 fallo por cada vez que se enchufa
  const desenchufa = () => { usb.llama(); mesa.cartel("DESENCHUFA EL USB", "Las piezas se cambian sin corriente: toca el enchufe (flecha amarilla) o arrástralo fuera del puerto."); if (!desAvisado) { desAvisado = true; mesa.fallo("enchufado"); } };
  function colocar(t: "R" | "C" | "Q") {
    const h = activo();
    if (hecho || !h) return;
    if (usb.conectado()) return desenchufa();
    if (h.t !== t) { mesa.sonar("rechazo"); tiembla(); return; }
    if (t === "R") return void pintor(h);
    (piezas as Record<string, { ok: boolean }>)[h.id] = { ok: puestas++ % 2 === 1 ? Math.random() < 0.5 : false }; // la primera vez entra como la cogerías sin mirar: al revés
    limpia(); mesa.sonar("pieza"); pinta();
  }
  function tocaPieza(id: Hueco["id"]) {
    if (hecho) return;
    const h = L.huecos.find((x) => x.id === id)!, p = piezas[id];
    if (!p) return; // tocar el hueco vacío no elige la pieza por ti
    if (usb.conectado()) return desenchufa();
    if (h.t === "R") return void pintor(h);
    const g = p as { ok: boolean; tocado?: boolean; malo?: boolean };
    if (g.malo) return;
    limpia(); g.ok = !g.ok; g.tocado = true; girado = id; sonar("elegir"); pinta(); girado = null;
  }
  function quitaPieza(id: Hueco["id"]) {
    if (hecho || !piezas[id] || (piezas[id] as { malo?: boolean }).malo) return;
    if (usb.conectado()) return desenchufa(); // antes no pasaba nada y no se sabía por qué
    delete piezas[id]; limpia(); sonar("clic"); pinta(); // el aviso viejo ya no vale: la placa cambió
  }
  function tiembla() { const g = cir.querySelector("rect.hueco"); g?.classList.add("tiembla"); luego(() => g?.classList.remove("tiembla"), 500); }

  // ------------------------------------------------------------------ gestos de la placa y la bandeja
  const bandeja = raiz.querySelector(".bandeja")!;
  svg.addEventListener("pointerdown", (ev) => {
    const el = ev.target as Element, pul = el.closest<SVGGElement>("[data-pul]");
    if (pul) { ev.preventDefault(); if (hecho) return; svg.setPointerCapture(ev.pointerId); pulsado = ev.pointerId; sonar("clic"); pinta(); return; }
    const t = el.closest<SVGElement>("[data-h]"); if (!t) return;
    ev.preventDefault();
    const id = (huecoTocado(svg, ev) ?? t.dataset.h) as Hueco["id"], p = piezas[id] as { malo?: boolean; fija?: boolean } | undefined;
    // toque = actuar: gira (C, Q) o vuelve a pintar (R); arrastre = sacar: la sombra sigue al dedo y la pieza se quita al soltarla lejos
    gestoPieza(ev, { raiz, pieza: cir.querySelector<SVGGElement>(`g[data-h="${id}"]`), dibujo: p && !p.malo && !p.fija && !hecho ? bandeja.querySelector(`button[data-t="${L.huecos.find((x) => x.id === id)!.t}"] svg`) : null, alTocar: () => tocaPieza(id), alQuitar: () => quitaPieza(id) });
  });
  const suelta = (ev: PointerEvent) => { if (pulsado === ev.pointerId) soltar(); };
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"] as const) svg.addEventListener(t, suelta);
  svg.addEventListener("keydown", (ev) => {
    const el = ev.target as Element;
    if (ev.key !== " " && ev.key !== "Enter") return;
    if (el.closest("[data-pul]")) { ev.preventDefault(); if (pulsado === false && !hecho) { pulsado = "tecla"; pinta(); } return; }
    const id = (el as SVGElement).dataset?.h as Hueco["id"] | undefined;
    if (id) { ev.preventDefault(); if (piezas[id]) tocaPieza(id); else { const h = L.huecos.find((x) => x.id === id)!; if (h === activo()) colocar(h.t); } }
  });
  svg.addEventListener("keyup", () => { if (pulsado === "tecla") soltar(); });
  function soltar() {
    const i = calcula().iLed; pulsado = false;
    if (usb.conectado() && piezas.Q && !piezas.Q.ok && !quemado.q && i >= 0.005) marca("qRevesLuz");
    pinta();
  }
  for (const t of L.tray) {
    const b = document.createElement("button"); b.type = "button"; b.dataset.t = t;
    b.innerHTML = `<svg viewBox="-40 -24 80 48" aria-hidden="true">${traySvg[t]()}</svg>${NOMBRE[t]}<small>${DETALLE[t]}</small>`;
    botonBandeja(b, { raiz, svg, caja: () => { const h = activo(); return h ? caja(h) : null; }, colocar: () => colocar(t), rechazo: () => mesa.sonar("rechazo") });
    b.onclick = (ev) => { if (ev.detail === 0) colocar(t); }; // teclado
    bandeja.append(b);
  }

  usb = montarUsb(svg, {
    puerto: PUERTO, pc: PC, suelto: SUELTO, limites: { x0: 20, y0: 30, x1: 320, y1: 290 }, ruta: curvaUsb, sinRotulo: true,
    lectura: () => lectura, pide: () => niv === 0 && !!piezas.R1, // con la pieza puesta, la zona que toca es el USB
    alConectar: alPoner, alDesconectar: () => alQuitar(),
  });
  usbG = svg.lastElementChild!; // el grupo que acaba de añadir montarUsb
  modoBajo(sec, pinta); // pinta ya con la escala de la pantalla (hangar plegado o no)
  const fondo = sec.querySelector("#repEsc>image")!, sala = entorno(sec, () => (raiz.querySelector(":scope>.pintor") ?? fondo).getBoundingClientRect().top), nave = sec.closest(".retos")?.querySelector<HTMLImageElement>("#hudNave");

  return {
    cuadro(_dt, t) { // descarga del capacitor, calor del capacitor al revés y lo que se mantiene (luz justa, pulsador)
      ahora = t;
      sala(hangar, { m: hecho ? 2 : malo ? 1 : 0, suave: !!malo && !["quemado", "qQuemado", "brillante", "capMal"].includes(malo), nave: nave?.src || "arte/pods/pod1_cometa/pod1_cometa_reparado_0.png" });
      for (const x of tareas.splice(0).filter((x) => { if (x.en <= t) { x.f(); return false; } return true; })) tareas.push(x);
      if (capEn && t >= capEn) capCaliente();
      if (usb.conectado()) lastILed = calcula().iLed;
      if (fade) {
        const i = calcula().iLed;
        if (i < 0.0005) { const f = fade, dur = (t - f.t) / 1000; fade = null; pinta(); if (f.bien && dur > 1 && !hecho) { durFade = dur; gana(); } return; }
        pinta();
      } else if (usb.conectado()) vigila(calcula());
    },
    veredicto(v: Verdict) {
      if (v === "correcto" || v === "se quema") return; // lo bueno lo celebra el taller; la quemada ya se vio
      hecho = false; bienDesde = 0; pinta();
      mesa.cartel("REVISA", "No quedó bien: revisa los ohmios y hacia dónde mira cada pieza; luego vuelve a enchufar.");
    },
    pista: (n) => L.pistas[n - 1] ?? SIN_MAS,
    diagnostico: () => pasoReparacion({ falta: activo()?.t, ultimo: vigente() ? ultimo : null, usb: usb.conectado(), pulsar: niv === 2 && pulsado === false }),
    nombre: L.nom, sub: L.sub,
    logro: () => ({ titulo: "¡REPARADO!", texto: [ // con las cifras logradas (boceto) y la regla aprendida: la tarjeta común solo enseña `texto`
      () => `${ohmios(piezas.R1!.ohm)} deja pasar unos ${mA((REP.V - REP.VLED) / piezas.R1!.ohm)} mA: el LED brilla sin quemarse. ${PORQUE_R}`,
      () => `El capacitor guardó carga y mantuvo el LED ${coma(durFade, 1)} s sin el USB: con más ohmios se apaga más despacio. En un laboratorio real, este capacitor se alimenta con un cargador USB, no con el puerto de una PC.`,
      () => `${fmA(logrado.ib)} mA en la base controlan ${fmA(logrado.iLed)} mA en el LED. ${PATAS_Q("LED")}`,
    ][niv]!() }),
  };
}

