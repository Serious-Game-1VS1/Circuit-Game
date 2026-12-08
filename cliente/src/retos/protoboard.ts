/**
 * Pod 4 «armar», lógica pura de la protoboard: casillas en serie por rama -> partes de la gramática `m:` del árbitro.
 * La física es la de engine/ejercicios/armar.ts (`evalua`), la misma que juzga la jugada. Se prueba en test/armar.test.ts.
 * Nodos: cada rama usa columnas propias (rama b, hueco k -> b*4+k); "+" y "-" son las líneas de la fuente.
 */
import { corrienteLed, V_USB } from "../../../spike/src/engine/fisica";
import { evalua, textoPartes, type Lectura, type Nodo, type Parte } from "../../../spike/src/engine/ejercicios";

export type Tipo = "s" | "r" | "l";
/** Lo que hay en una casilla: interruptor, resistencia pintada, LED o cable (puente). */
export interface Casilla { p?: Tipo | "w"; ohm?: number; bandas?: number[]; cerrado?: boolean; inv?: boolean; quemada?: boolean; calor?: number }
export type Tablero = Casilla[][];

/** Qué tipo de pieza pide cada casilla, por nivel (ramas × casillas, de + a −). */
export const FORMA: readonly (readonly (readonly Tipo[])[])[] = [[["r", "l"]], [["s", "r", "l"]], [["r", "l"], ["r", "l"]]];
export const tableroVacio = (nivel: number): Tablero => (FORMA[nivel] ?? FORMA[0]!).map((rama) => rama.map(() => ({})));
/** Tope de ohmios que cabe en la jugada (5 cifras). */
export const OHM_MAX = 99999;

const parte = (t: Parte["t"], a: Nodo, b: Nodo, x: Partial<Parte> = {}): Parte => ({ t, a: { n: a }, b: { n: b }, ...x });

/** Partes del circuito, en el orden del tablero. Una R de 0 Ω es un cable; el LED al revés tiene las patas cambiadas. */
export function aPartes(t: Tablero): Parte[] {
  const out: Parte[] = [];
  t.forEach((rama, b) => rama.forEach((c, k) => {
    if (!c.p) return;
    const lo: Nodo = k === 0 ? "+" : b * 4 + k, hi: Nodo = k === rama.length - 1 ? "-" : b * 4 + k + 1;
    const [a, z] = c.p === "l" && c.inv ? [hi, lo] : [lo, hi];
    if (c.p === "w" || (c.p === "r" && !c.ohm)) out.push(parte("w", a, z));
    else if (c.p === "r") out.push(parte("r", a, z, { o: Math.min(c.ohm!, OHM_MAX) }));
    else if (c.p === "s") out.push(parte("s", a, z, { cerrado: !!c.cerrado }));
    else out.push(parte("l", a, z, c.quemada ? { quemada: true } : {}));
  }));
  return out;
}

/** La jugada exacta del contrato: `m:<partes>` y `:u` si el USB está conectado. */
export const jugada = (t: Tablero, usb: boolean) => textoPartes(aPartes(t)) + (usb ? ":u" : "");

/** Corriente (mA) por un LED según su lectura y la fuente USB. */
export function miliamperios(l: Lectura<Parte>, v = V_USB): number {
  if (!l.camino || !["encendida", "quema", "debil", "fuerte"].includes(l.estado)) return 0;
  return corrienteLed(v, Math.max(l.camino.reduce((s, x) => s + (x.p.t === "r" ? x.p.o ?? 470 : 0), 0), 20));
}

export interface Luz { casilla: Casilla; lectura: Lectura<Parte>; mA: number }
export interface Lecturas { luces: Luz[]; corto: boolean }
/** Lee el tablero. Sin USB no pasa corriente (mA 0), pero el estado sigue siendo el del circuito. */
export function lee(t: Tablero, usb: boolean): Lecturas {
  const partes = aPartes(t), casillas = t.flat().filter((c) => c.p === "l"), leds = partes.filter((p) => p.t === "l");
  if (!leds.length) return { luces: [], corto: evalua(partes, undefined).estado === "corto" };
  const luces = leds.map((l, k) => { const lectura = evalua(partes, l); return { casilla: casillas[k]!, lectura, mA: usb ? miliamperios(lectura) : 0 }; });
  return { luces, corto: luces.some((x) => x.lectura.estado === "corto") };
}

/** Casillas vacías, para el aviso «faltan piezas». */
export const faltan = (t: Tablero) => t.flat().filter((c) => !c.p).length;

/** Qué le pasa al circuito, sin dar el valor correcto. Vacío si no se ve nada raro. */
export function diagnostico(t: Tablero, usb: boolean, nivel: number): string {
  const { luces, corto } = lee(t, usb), planas = t.flat();
  if (corto) return "Hay un cortocircuito: un camino sin nada que frene une + y −.";
  if (faltan(t)) return "Faltan piezas: el camino necesita una en cada casilla.";
  if (luces.some((x) => x.casilla.quemada)) return "Hay un LED quemado: cámbialo por uno nuevo.";
  if (!usb) return "Sin energía: arrastra el cable USB de la PC al módulo.";
  const est = luces.map((x) => x.lectura.estado);
  if (planas.some((c) => c.p === "s" && !c.cerrado)) return "El interruptor está abierto: tócalo para cerrarlo.";
  if (est.includes("reves")) return "Un LED está al revés: la corriente solo pasa de + a −. Tócalo para girarlo.";
  if (est.includes("puenteada")) return "Un cable une las dos patas de un LED: la corriente se salta la luz.";
  if (est.includes("quema")) return "Pasa demasiada corriente por un LED.";
  if (est.includes("debil")) return "Un LED casi no brilla: pasa muy poca corriente.";
  if (est.includes("fuerte")) return "Un LED brilla de más: pasa mucha corriente.";
  if (nivel === 1 && planas.some((c) => c.p === "w")) return "El interruptor no manda sobre la luz: no lo saltes con un cable.";
  return "Algo no está bien: revisa pieza por pieza.";
}
