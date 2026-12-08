/** Física compartida de la partida (árbitro y cliente): un solo sitio para las constantes. Tensión en V, resistencia en Ω, corriente en mA. */
/** Caída de tensión del LED rojo. */
export const VF = 2;
/** Por encima de esta corriente el LED se quema. */
export const IBURN = 30;
/** Resistencia fija (Ω) por la que se carga el capacitor. */
export const RC = 100;
/** Tensión del USB de la PC. */
export const V_USB = 5;

/** Corriente (mA) de una fuente de v voltios por una resistencia r (Ω) y un LED; 0 si no alcanza VF o r no es válida. */
export const corrienteLed = (v: number, r: number) => (r > 0 && v > VF ? ((v - VF) / r) * 1000 : 0);
/** ¿El LED se quema con esa corriente? */
export const seQuema = (mA: number) => mA > IBURN;

// ------------------------------------------------------------------ capacitor electrolítico y LED (pod 1, nivel 2)
export type EstadoLed = "apagado" | "tenue" | "encendido" | "brillante" | "quemado";
/** Cómo se ve el LED con `mA` (quemado = ya se rompió o pasa de IBURN). Mismos cortes que `zonaLuz` (ejercicios/comun.ts): 10 y 20 mA. */
export const estadoLed = (mA: number, quemado = false): EstadoLed => (quemado || seQuema(mA) ? "quemado" : mA < 1 ? "apagado" : mA < 10 ? "tenue" : mA <= 20 ? "encendido" : "brillante");
/** Constante de tiempo τ = R·C en segundos (r en Ω, uF en µF). */
export const tau = (r: number, uF: number) => r * uF * 1e-6;
/** Segundos con el circuito energizado y el capacitor al revés antes de que se hinche. */
export const T_HINCHA = 0.6;

export interface Capacitor { uF: number; /** Tensión del capacitor (V). */ vc: number; /** Pata − hacia el lado equivocado. */ invertido: boolean; hinchado: boolean; /** Segundos acumulados al revés y energizado. */ tInv: number }
export const nuevoCapacitor = (uF: number, invertido = false): Capacitor => ({ uF, vc: 0, invertido, hinchado: false, tInv: 0 });
export interface EntradaCap { /** USB conectado e interruptor cerrado. */ energizado: boolean; /** R (Ω) en serie con el LED; 0 o null = sin resistencia puesta. */ r: number; /** El LED existe, no está quemado ni invertido. */ ledOk: boolean; dt: number; v?: number }
/**
 * Avanza `dt` s (solución exacta de la exponencial, estable con cualquier dt). Energizado: carga por RC=100 Ω hacia v.
 * Sin energía: se descarga por R + LED (se corta en VF) con τ = (R+RC)·C. Devuelve el capacitor nuevo y los mA por el LED.
 */
export function pasoCapacitor(c: Capacitor, e: EntradaCap): { cap: Capacitor; mA: number } {
  const v = e.v ?? V_USB, cam = e.ledOk && e.r > 0;
  if (c.hinchado) return { cap: c, mA: e.energizado && cam ? corrienteLed(v, e.r) : 0 };
  const tInv = c.invertido && e.energizado ? c.tInv + e.dt : 0;
  if (tInv > T_HINCHA) return { cap: { ...c, vc: 0, hinchado: true, tInv: 0 }, mA: 0 };
  const C = c.uF * 1e-6;
  if (e.energizado) return { cap: { ...c, tInv, vc: v - (v - c.vc) * Math.exp(-e.dt / (RC * C)) }, mA: cam ? corrienteLed(v, e.r) : 0 };
  const R = RC + e.r, mA = cam && c.vc > VF ? ((c.vc - VF) / R) * 1000 : 0;
  return { cap: { ...c, tInv, vc: cam && c.vc > VF ? VF + (c.vc - VF) * Math.exp(-e.dt / (R * C)) : c.vc }, mA };
}
