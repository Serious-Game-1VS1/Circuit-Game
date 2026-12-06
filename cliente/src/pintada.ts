/**
 * Resistencia pintable (nivel 3, placa experta), sin Phaser (se prueba en test/pintada.test.ts): las 3 bandas que pinta el alumno, qué dice cada
 * color de la tabla según la banda y el texto «de 2 líneas» con la cuenta. El motor (valores válidos, serie E12) vive en spike/src/engine/pintada.ts.
 * Los textos pasan por `aPixel` al dibujarse (la fuente pixel no tiene «=» ni «−»): por eso la cuenta dice «da» y no «=».
 */
import { LED_VF_COLOR, ledLabel, R_INTERNA, type ColorLed } from "../../spike/src/engine/circuit";
import { corrientes3, tipoDe, type Montaje3 } from "../../spike/src/engine/placa3";
import { colorSirve, coloresPintados, COLORES_CIFRA, e12Cercano, esE12, esPintada, ohmiosDePintada, ohmiosPintados } from "../../spike/src/engine/pintada";
import { textoOhmios } from "./colores";
import { textoCorriente } from "./porque";

export type Pintura = [string, string, string];
/** Al sacarla de la gaveta: marrón-negro-rojo, 1 kΩ (casi nunca queda bien a la primera, pero nunca quema un LED). */
export const PINTURA_INICIAL: Pintura = ["marrón", "negro", "rojo"];

/** Pinta la banda `pos` con `color`; la misma pintura si el color no sirve ahí. */
export const pintarBanda = (p: Pintura, pos: number, color: string): Pintura => (colorSirve(pos, color) && p[pos] !== color ? (p.map((c, i) => (i === pos ? color : c)) as Pintura) : p);
export const ohmiosDePintura = (p: Pintura) => ohmiosPintados(p)!;
export const pinturaDe = (ohms: number): Pintura => coloresPintados(ohms) ?? PINTURA_INICIAL;
/** Lo que vale el color en la banda `pos` (para la tabla): «5» en las cifras, «×100» en el multiplicador y «-» si ahí no se usa. */
export const etiquetaColor = (pos: number, color: string) => {
  const i = COLORES_CIFRA.indexOf(color as (typeof COLORES_CIFRA)[number]);
  return !colorSirve(pos, color) ? "-" : pos < 2 ? String(i) : `×${["1", "10", "100", "1k"][i]}`;
};
export { COLORES_CIFRA, colorSirve };

const ESTADO = { poco: "tenue", correcto: "bien", demasiado: "forzado", "se quema": "se quema" } as const;
const volts = (v: number) => String(v).replace(".", ",");

/**
 * Lo que dice la hoja de pintura, en 2 líneas cortas. `pint` = lo pintado; `m` = el montaje (con la pintada puesta o sin ella); `ver` = el alumno pidió ver el valor.
 * El valor sale solo cuando el lazo se cierra (pasa corriente por la resistencia, aunque el LED ya se haya quemado: se cuenta lo que pasó).
 * La cuenta (V − Vf) / R solo se muestra si de verdad explica la corriente (una R con el LED); si no, se dice cuánto pasa por ella.
 */
export function textoPintada(v: number, m: Montaje3, pint: Pintura, ver: boolean, aCiegas = false): { visible: boolean; l1: string; l2: string; /** Potencia de la resistencia frente a su límite de 1/4 W. */ l3?: string } {
  const p = m.piezas.find((x) => esPintada(x.id)), ohms = p ? ohmiosDePintada(p.id) : ohmiosDePintura(pint);
  const flujo = p ? corrientes3(m, v) : null;
  if (flujo?.corto) return { visible: ver, l1: "Hay un corto: toca un cable y quítalo.", l2: "" };
  const amps = p && flujo ? Math.abs(flujo.piezas[p.id] ?? 0) : 0, cerrado = amps > 1e-3;
  if (!ver && !cerrado) return { visible: false, l1: "Pinta con la tabla de colores.", l2: p ? "Cierra el circuito o toca ? Ω." : "Arrástrala a la placa." };
  const raro = esE12(ohms) ? null : `Valor no comercial, el más cercano es ${textoOhmios(e12Cercano(ohms))}`, l1 = raro ?? `Resistencia de ${textoOhmios(ohms)}`;
  if (!cerrado) return { visible: true, l1, l2: "Cierra el circuito y mira los mA." };
  if (aCiegas) return { visible: true, l1, l2: "Pulsa COMPROBAR para ver los mA." };
  // el LED en serie con ella: misma corriente y la cuenta cuadra con el Vf de su color
  const vf = m.piezas.filter((x) => tipoDe(x.id) === "L").map((x) => ({ a: Math.abs(flujo!.piezas[x.id] ?? 0), vf: LED_VF_COLOR[x.id.split(":")[1] as ColorLed] }))
    .find((l) => Math.abs(l.a - amps) <= 0.02 * amps && Math.abs(amps - (v - l.vf) / (ohms + R_INTERNA)) <= 0.02 * amps)?.vf;
  const w = amps * amps * ohms, l3 = `Potencia ${w.toFixed(2).replace(".", ",")} W${w > 0.25 ? ": más de 1/4 W, se calienta" : ": la R aguanta 1/4 W"}`; // P = I² × R
  if (!vf) return { visible: true, l1, l2: `Por ella pasan ${textoCorriente(amps)}.`, l3 };
  const resto = Math.round((v - vf) * 10) / 10;
  return { visible: true, l1: raro ?? `Pila ${volts(v)} V - LED ${volts(vf)} V: ${volts(resto)} V en la resistencia`,
    l2: `${volts(resto)} V / ${ohms} Ω da ${amps.toFixed(3).replace(".", ",")} A, ${textoCorriente(amps)}: ${ESTADO[ledLabel(amps)]}`, l3 };
}
