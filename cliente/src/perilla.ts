/**
 * Mecánica 3 «Perilla del potenciómetro»: lógica pura (sin Phaser; prueba en test/perilla.test.ts).
 * El jugador gira una perilla de -135° a +135° (0° = arriba, positivo = a la derecha = más resistencia = menos corriente) y la aguja
 * del medidor marca la corriente del LED. El árbitro recibe el paso (0..20) y lo juzga con el mismo motor (`evaluar`, familia «perilla»).
 */
import type { Label } from "../../spike/src/engine/circuit";
import { LED_VF, R_INTERNA } from "../../spike/src/engine/circuit";
import { PASOS_PERILLA, evaluar, ohmsPerilla } from "../../spike/src/engine/pods";

export const esPerilla = (c: string | undefined) => c === "perilla";
export const ANG_MIN = -135, ANG_MAX = 135;
/** Fondo de escala del medidor (mA): ámbar < 10, verde 10-20, rojo > 20 (a partir de 30 el LED se quema). */
export const MA_MAX = 40;
export const SOSTENER_MS = 1000, QUEMA_MS = 400;
export const TEXTO_PERILLA = "Gira a la izquierda, hasta el verde"; // empieza en el tope de Ω: sin el sentido, el novato se atascaba

export const pasoDe = (ang: number) => Math.round(((ang - ANG_MIN) / (ANG_MAX - ANG_MIN)) * PASOS_PERILLA);
export const angDe = (paso: number) => ANG_MIN + (paso / PASOS_PERILLA) * (ANG_MAX - ANG_MIN);
export const limitar = (ang: number) => Math.min(ANG_MAX, Math.max(ANG_MIN, ang));
/** Corriente del LED (mA) con la perilla en `paso`; más resistencia, menos corriente. */
export const miliamperios = (volts: number, paso: number) => Math.max(0, (volts - LED_VF) / (ohmsPerilla(paso) + R_INTERNA)) * 1000;
export const zonaDe = (volts: number, paso: number): Label => evaluar({ circuito: "perilla", volts }, String(paso)) as Label;
/** Giro de un movimiento del dedo: diferencia de ángulos (grados, 0 = arriba) llevada a (-180, 180]. */
export const giro = (antes: number, ahora: number) => { const d = (ahora - antes) % 360; return d > 180 ? d - 360 : d <= -180 ? d + 360 : d; };

export interface Sostener { zona: Label; desde: number }
/** Mantener la aguja: «correcto» ~1 s cierra la zona; «se quema» ~0,4 s la manda al árbitro (penalización de siempre). */
export function sostener(prev: Sostener | null, zona: Label, ahora: number): { estado: Sostener; cerrar: boolean; avance: number } {
  const estado = prev && prev.zona === zona ? prev : { zona, desde: ahora };
  const need = zona === "correcto" ? SOSTENER_MS : zona === "se quema" ? QUEMA_MS : Infinity;
  return { estado, cerrar: ahora - estado.desde >= need, avance: need === Infinity ? 0 : Math.min(1, (ahora - estado.desde) / need) };
}
