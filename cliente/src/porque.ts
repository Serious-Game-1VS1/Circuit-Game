/**
 * El porqué de cada reparación (al acertar) y cómo se resolvía (al perder un pod por tiempo), pedido tras la prueba de «serious game».
 * Sin Phaser (test/porque.test.ts). La solución se calcula con el motor SOLO cuando el pod ya se perdió: antes no se muestra nada.
 */
import { LED_VF, LED_VF_COLOR, solve } from "../../spike/src/engine/circuit";
import { evaluar, montar, type ZonaCircuito } from "../../spike/src/engine/pods";
import type { Familia, ZonaView } from "../../spike/src/protocol";
import { plantillaDe } from "../../spike/src/engine/placa3";
import { porPintar } from "./mesaTextos";
import { CAMINO } from "./pistaPlaca";
import { leerColores } from "./colores";

const num = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
const DIODO_V = 0.7;

/** La zona tal como la entiende el motor, a partir de lo que ve el cliente (el dato fijo va impreso: «R1 470 Ω», «Motor 1,8 A»). */
function motor(z: ZonaView): ZonaCircuito {
  const r1 = /^R1 (\d+)/.exec(z.fija ?? "")?.[1], carga = /^(Consumo|Motor) ([\d,.]+) A$/.exec(z.fija ?? "");
  return { circuito: z.circuito, volts: z.volts, opciones: z.opciones, ...(z.led && { led: z.led }), ...(r1 && { r1: Number(r1) }), ...(carga && { consumo: Number(carga[2]!.replace(",", ".")), arranque: carga[1] === "Motor" }) };
}
/** mA que pasan por el LED (la última pieza del montaje en serie; en la cabina, cada uno de los dos). */
function miliamperios(z: ZonaView, pieza: string): number {
  const r = solve(montar(motor(z), pieza).parts);
  return r.short ? 0 : Math.abs(r.parts.at(-1)!.amps) * 1000;
}

/** Una frase que explica por qué quedó bien. `pieza` = la que pasó el CHECK. */
const POR_PLANO = "Un plano dice qué piezas van y cómo se unen: en fila comparten corriente, en filas aparte cada camino va solo.";
const POR_PINTAR = "La resistencia frena la corriente: R = (V de la pila - 2 V del LED) / 0,015 A.";
const POR_PILA = "Con una resistencia fija, la pila decide la corriente: V = 2 V del LED + R × 0,015 A.";
export function porQue(z: ZonaView, pieza: string | undefined): string {
  if (z.esquema) return POR_PLANO;
  if (z.ajustable) return POR_PILA;
  if (porPintar(z)) return POR_PINTAR;
  const c = z.circuito as Familia, v = z.volts; // puede llegar «diagnostico»
  const colores = pieza && (c === "led" || c === "cabina" || c === "protegido" || c === "divisor") ? leerColores(Number(pieza)) : "";
  const lectura = colores ? `${colores.charAt(0).toUpperCase()}${colores.slice(1)} es ${pieza} Ω. ` : "";
  return lectura + razon(z, pieza);
}
function razon(z: ZonaView, pieza: string | undefined): string {
  const c = z.circuito as Familia, v = z.volts;
  if (pieza && (c === "led" || c === "protegido")) {
    const caida = LED_VF + (c === "protegido" ? DIODO_V : 0);
    return `(${num(v)} - ${num(caida)}) V / ${pieza} Ω = ${num(((v - caida) / Number(pieza)) * 1000)} mA: el LED pide de 10 a 20.`;
  }
  if (pieza && c === "cabina") return `Con ${pieza} Ω cada LED recibe ${num(miliamperios(z, pieza))} mA, y pide de 10 a 20.`;
  if (pieza && c === "combinar") return `Así pasan ${num(miliamperios(z, pieza))} mA por el LED, que pide de 10 a 20.`;
  if (pieza && c === "divisor") {
    const r1 = motor(z).r1 ?? 470;
    return `Con R2 de ${pieza} Ω salen ${num((v * Number(pieza)) / (r1 + Number(pieza)))} V: la batería se reparte entre las dos.`;
  }
  switch (c) {
    case "led": case "cabina": case "protegido": return "La resistencia dejó pasar justo la corriente que pide el LED.";
    case "perilla": if (z.led) return `El LED ${z.led} gasta cerca de ${num(LED_VF_COLOR[z.led])} V: la fuente tiene que dar eso y un poco más para la resistencia.`; // sin led, sigue en el texto de los ohmios
    case "combinar": return "Con esos ohmios pasan de 10 a 20 mA, lo que pide el LED.";
    case "divisor": return "Las dos resistencias se reparten la batería.";
    case "fusible": return "El fusible aguanta el consumo normal y se funde si hay falla.";
    case "fusible3": return motor(z).arranque ? "Aguanta el consumo y, al ser lento (T), también el arranque del motor." : "El fusible aguanta el consumo normal y corta la falla.";
    case "cadena": case "diagnostico": return "Las piezas van en fila: una sola dañada afecta a todo el camino.";
    case "invertido": return "El LED solo deja pasar la corriente en un sentido.";
    case "abierto": return "Un cable cortado abre el circuito: al unirlo, la corriente vuelve a circular.";
    case "luces": return "Cada luz tiene su propio camino (paralelo): si una falla, la otra sigue.";
    case "interruptor": return "El interruptor está en el camino del motor y puede cortarlo.";
    default: return "La corriente sale del +, pasa por las piezas y vuelve al -, como pide la meta.";
  }
}

/** Cómo se resolvía una zona que quedó sin reparar. */
export function solucion(z: ZonaView): string {
  if (z.esquema) return POR_PLANO;
  if (z.ajustable) return POR_PILA;
  if (porPintar(z)) return POR_PINTAR;
  const c = z.circuito as Familia;
  if (c === "led" || c === "cabina" || c === "protegido" || c === "combinar" || c === "divisor" || c === "fusible") {
    const ok = z.opciones.find((o) => evaluar(motor(z), o) === "correcto");
    if (ok) {
      const nombre = c === "fusible" ? `el fusible de ${ok.replace(".", ",")} A` : c === "combinar" ? ({ una: "una sola resistencia", serie: "las dos en serie", paralelo: "las dos en paralelo" } as Record<string, string>)[ok]! : `la de ${leerColores(Number(ok))}`;
      return `Servía ${nombre}. ${porQue(z, ok)}`;
    }
  }
  switch (c) {
    case "perilla": return z.led ? `Había que subir la fuente hasta la aguja verde. El LED ${z.led} gasta cerca de ${num(LED_VF_COLOR[z.led])} V.` : "Había que girar la perilla hasta dejar la aguja en verde (10 a 20 mA).";
    case "fusible3": { const m = motor(z); return `Hacía falta un fusible que aguante ${num(m.consumo ?? 0)} A${m.arranque ? " y sea lento (T)" : ""}.`; }
    case "cadena": return "Había que medir cada pieza con CONTINUIDAD y cambiar la que no pasa.";
    case "diagnostico": return "Había que medir las piezas y marcar la que no pasa o mide otro número.";
    case "invertido": return "Había que girar el LED.";
    case "abierto": return "Había que unir el cable cortado.";
    case "placa3": { const pl = plantillaDe(z.enunciado); return pl ? CAMINO[pl] : porQue(z, undefined); }
    default: return porQue(z, undefined);
  }
}

/** «15 mA» o, si pasa de 1 A, «14 A». Junto a un límite (10, 20, 30 mA) va con decimal: 30,3 mA quema y no puede leerse «30». */
export const textoCorriente = (amps: number) => {
  if (amps >= 1) return `${num(amps)} A`;
  const ma = amps * 1000, r = Math.round(ma);
  return `${[10, 20, 30].includes(r) && Math.abs(ma - r) >= 0.05 ? num(ma) : r} mA`;
};

/** Aviso al quemarse un LED en la placa (2 líneas cortas): cuánta corriente pasó, desde cuánta se quema y por qué (Ley de Ohm). `sinR`: ninguna resistencia lo protegía. */
export function porqueQuemado(volts: number, amps: number, sinR: boolean): string {
  const pasa = amps >= 1 ? "muchísima corriente" : textoCorriente(amps); // sin freno el modelo da amperios que una pila real no entrega
  return `¡Puff! ${amps >= 1 ? "Pasa" : "Pasan"} ${pasa}. Se quema sobre 30 mA.\nI = (pila − LED) / R: ${sinR ? "falta una R." : "sube la R."}`;
}
