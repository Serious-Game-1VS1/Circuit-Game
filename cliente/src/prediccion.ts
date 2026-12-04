/** Predicción antes de ver el circuito (placa experta, solo práctica): qué LED hay que predecir y si se acertó. Sin Phaser (test/prediccion.test.ts). */
import { corrientes3, tipoDe, type Montaje3 } from "../../spike/src/engine/placa3";
import { textoCorriente } from "./porque";

export const PUNTOS_PREDICCION = 20;
/** Las zonas de la barra de mA; «demasiado» junta forzado y quemado (> 20 mA). */
export const OPCIONES = [["POCO", "menos de 10 mA"], ["BIEN", "10 a 20 mA"], ["DEMASIADO", "más de 20 mA"]] as const;
export const opcionDe = (amps: number) => (amps * 1000 < 10 ? 0 : amps * 1000 <= 20 ? 1 : 2);
export interface Prediccion { id: string; amps: number; claves: string[] }

/** El experimento nuevo del montaje: entre los LED con corriente cuya cifra (mA enteros) aún no se vio, el que más lleva. null = nada que predecir.
 * `claves` = todo lo que se verá al responder (así el mismo circuito no se pregunta dos veces). */
export function porPredecir(m: Montaje3, volts: number, quemados: ReadonlySet<string>, vistos: ReadonlySet<string>): Prediccion | null {
  const flujo = corrientes3({ ...m, piezas: m.piezas.filter((p) => !quemados.has(p.id)) }, volts);
  const leds = m.piezas.filter((p) => tipoDe(p.id) === "L").map((p) => ({ id: p.id, amps: Math.abs(flujo.piezas[p.id] ?? 0) }))
    .filter((l) => l.amps > 1e-3).map((l) => ({ ...l, clave: `${volts}|${l.id}|${Math.round(l.amps * 1000)}` }));
  const nuevo = leds.filter((l) => !vistos.has(l.clave)).sort((a, b) => b.amps - a.amps)[0];
  return nuevo ? { id: nuevo.id, amps: nuevo.amps, claves: leds.map((l) => l.clave) } : null;
}

export const textoPrediccion = (acerto: boolean, vale: boolean, amps: number) =>
  acerto ? `¡Acertaste! ${vale ? `+${PUNTOS_PREDICCION} puntos` : `Son ${textoCorriente(amps)}.`}` : `No era eso: pasan ${textoCorriente(amps)}.`;
