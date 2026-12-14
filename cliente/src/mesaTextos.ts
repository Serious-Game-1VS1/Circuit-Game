/** Textos de la partida en protoboard (puros, sin Phaser): objetivo, pista, lectura del multímetro y éxito. Prueba: test/mesaTextos.test.ts. */
import { textoOhmios } from "./colores";
import { pistaPlaca } from "./pistaPlaca";
import { tipoDe, type Montaje3 } from "./placa3";
import { PINTABLE } from "../../spike/src/engine/pintada";
import { corrientes3, difEsquema, plantillaDe, ramasDe, valorDe } from "../../spike/src/engine/placa3";
import type { Medida, ZonaView } from "../../spike/src/protocol";

/** Reto de pintar: en la gaveta no hay ninguna resistencia hecha, solo la que se pinta. */
export const porPintar = (z: { opciones?: readonly string[] }) => !!z.opciones?.includes(PINTABLE) && !z.opciones.some((o) => o !== PINTABLE && tipoDe(o) === "R");

const SIMBOLOS: Record<string, string> = { "R": "Rectángulo: resistencia.", "L": "Triángulo con flechas: LED.", "D": "Triángulo sin flechas: diodo.", "S:int": "Palanca abierta: interruptor.", "S:pul": "Botón sobre dos puntos: pulsador." };
/** Cómo se lee ESE plano: solo los símbolos que trae. */
export function leyenda(esquema: string): string {
  const ramas = ramasDe(esquema), hay = new Set(ramas.flat().map((c) => (c.startsWith("S") ? c : c[0]!)));
  const caminos = ramas.length > 1 ? " Cada fila es un camino aparte de + a -." : " Todo va en fila, un solo camino de + a -.";
  return `${[...hay].map((c) => SIMBOLOS[c]).filter(Boolean).join(" ")}${caminos}`;
}

export const textoObjetivo = (z: Pick<ZonaView, "enunciado" | "inicial" | "ajustable" | "esquema"> & { opciones?: readonly string[] }) =>
  z.esquema ? "Arma el circuito del plano. Toca aquí para verlo." : porPintar(z) ? "Pinta la resistencia: LED entre 10 y 20 mA." : z.ajustable ? "Elige la pila: el LED entre 10 y 20 mA." : `${z.enunciado ?? "Arma el circuito"}.`;

const METODO = "Recorre el camino desde la barra +. Con el multímetro en CONTINUIDAD (o TENSIÓN) busca dónde se corta. Revisa también hacia dónde miran los LED.";

/** En un montaje averiado la primera pista enseña a buscar la falla; desde la segunda (o al armar) dice qué está mal. */
export function pistaMesa(z: Pick<ZonaView, "enunciado" | "inicial" | "volts" | "ajustable" | "esquema"> & { opciones?: readonly string[] }, m: Montaje3, veces: number): string {
  if (z.esquema) return veces === 1 ? leyenda(z.esquema) : difEsquema(m, z.esquema, z.volts) ?? "Ya coincide con el plano. Pulsa COMPROBAR.";
  if (porPintar(z)) {
    const r = m.piezas.find((p) => tipoDe(p.id) === "R");
    if (!r) return "Toca la resistencia de la gaveta, pinta sus bandas y ponla en las filas 1 y 2.";
    return veces === 1 ? "R = (pila - 2 V del LED) / 0,015 A. Pinta ese valor con la tabla de COLORES."
      : `Pintaste ${valorDe(r.id)} Ω. Si alumbra poco, baja el valor. Si va forzado o se quema, súbelo.`;
  }
  if (z.ajustable) {
    const r = m.piezas.find((p) => tipoDe(p.id) === "R"), led = m.piezas.some((p) => tipoDe(p.id) === "L");
    if (r && led) return veces === 1 ? "La resistencia no se cambia. Sube la pila de a un paso con V + y mira los mA del LED."
      : `La pila debe dar 2 V para el LED más lo de la resistencia: ${valorDe(r.id)} Ω × 0,015 A.`;
    return "Falta una pieza: tiene que haber una resistencia y un LED en el camino.";
  }
  if (z.inicial && veces === 1) return METODO;
  const plantilla = plantillaDe(z.enunciado);
  if (!plantilla) return METODO;
  return pistaPlaca(m, plantilla, z.inicial ? veces - 1 : veces, z.volts).replace(/CHECK/g, "COMPROBAR");
}

/** Botones del multímetro: modo, rótulo, centro x y ancho (la fila mide 360). */
export const MODOS = [["tension", "VOLTAJE", 51, 92], ["corriente", "AMP", 126, 46], ["ohmios", "Ω", 178, 46], ["continuidad", "CONTINUIDAD", 281, 148]] as const;
export const ayudaModo = (m: Medida["modo"]) => (m === "corriente" ? "Corriente: quita un cable y toca los dos lados del hueco." : m === "ohmios" ? "Ohmios (Ω) dicen cuánto frena una pieza: quita el cable de la barra + y toca las patas." : m === "continuidad" ? "Continuidad: con el circuito apagado, toca dos agujeros." : "Toca dos agujeros: punta roja y punta negra.");

export function textoLectura(l: Pick<Medida, "modo" | "pasa" | "voltios" | "dial" | "amperios" | "ohmios" | "aviso">): string {
  if (l.aviso) return l.aviso;
  const zona = l.dial === "correcto" ? " En su punto." : l.dial === "poco" ? " Corriente: poca." : l.dial === "demasiado" ? " Corriente: demasiada." : "";
  if (l.modo === "corriente") return l.amperios ? `AMPERÍMETRO: ${(Math.round(l.amperios * 10000) / 10).toString().replace(".", ",")} mA.${zona}` : "AMPERÍMETRO: 0 mA. El camino sigue abierto en otro lado.";
  if (l.modo === "ohmios") return typeof l.ohmios === "number" ? `ÓHMETRO: ${textoOhmios(l.ohmios)}.` : "ÓHMETRO: OL quiere decir que no hay camino. Ahí no pasa el óhmetro.";
  if (l.modo === "continuidad") return l.pasa ? "CONTINUIDAD: PITA, hay camino." : "CONTINUIDAD: no pita (cortado o con resistencia).";
  if (l.voltios === undefined) return "VOLTÍMETRO: sin lectura.";
  // la zona del dial es de la corriente: pegada a un voltaje mezclaba dos magnitudes
  return `VOLTÍMETRO: ${l.voltios.toFixed(2).replace(".", ",")} V.${l.voltios < -0.004 ? " Sale negativo: la punta roja está en el lado de menos voltaje." : ""}`;
}

/** Al acertar: la corriente real que pasa por cada LED de lo que armó el alumno. */
export function textoExito(m: Montaje3, volts: number): string {
  const flujo = corrientes3(m, volts).piezas;
  const leds = m.piezas.filter((p) => tipoDe(p.id) === "L").map((p) => `${(Math.round(Math.abs(flujo[p.id] ?? 0) * 10000) / 10).toString().replace(".", ",")} mA`);
  return leds.length ? `¡Funciona! Por ${leds.length > 1 ? "tus LED pasan" : "tu LED pasan"} ${leds.join(" y ")} (seguro: de 10 a 20).` : "¡Funciona!";
}
