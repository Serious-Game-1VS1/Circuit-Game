/**
 * Motor del circuito serie batería → resistencia → LED. Física pura, sin DOM.
 * Unidades SI (V, Ω, A, W). La batería es ideal (R interna = 0 Ω): una pila real
 * añadiría décimas de ohmio, irrelevante frente a las resistencias de la serie.
 * El LED se modela como fuente de caída fija Vf cuando conduce (ánodo a +).
 * Umbrales de brillo tomados de ledLabel() de spike/src/engine/circuit.ts.
 */

export const V_MIN = 1.5;
export const V_MAX = 12;
export const V_PASO = 0.5;
export const I_MIN_CORRECTO = 0.010;
export const I_MAX_CORRECTO = 0.020;
export const I_DANO = 0.030;
export const P_MAX_R = 0.25; // resistencia de carbón de 1/4 W: por encima, aviso
export const P_DANO_R = 0.5; // el doble de la nominal: se sobrecalienta

export type ColorLed = "rojo" | "verde" | "amarillo" | "azul" | "blanco";

/** Tensión directa típica a ~20 mA. */
export const LED_VF: Record<ColorLed, number> = {
  rojo: 1.9,
  verde: 2.1,
  amarillo: 2.0,
  azul: 3.1,
  blanco: 3.2,
};

/** Serie E12 (tolerancia 10 %) de 47 Ω a 10 kΩ. */
export const E12: readonly number[] = [
  47, 56, 68, 82, 100, 120, 150, 180, 220, 270, 330, 390,
  470, 560, 680, 820, 1000, 1200, 1500, 1800, 2200, 2700, 3300, 3900,
  4700, 5600, 6800, 8200, 10000,
];

/** Serie E12 completa (de 0,1 Ω a 10 MΩ), para saber si un valor pintado es comercial. */
const BASE_E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];
const redondea = (x: number) => Number(x.toPrecision(3));
export function serieE12(): number[] {
  const v: number[] = [];
  for (let d = -1; d <= 6; d++) for (const b of BASE_E12) v.push(redondea(b * 10 ** d));
  return v;
}
/** Valor E12 más próximo (en escala logarítmica, como se espacia la serie). */
export const e12Cercano = (r: number): number =>
  serieE12().reduce((a, c) => (Math.abs(Math.log(r / c)) < Math.abs(Math.log(r / a)) ? c : a));
export const esE12 = (r: number): boolean => Math.abs(e12Cercano(r) - r) <= r * 1e-6;
/** Valores E12 dentro de un intervalo cerrado [min, max] en ohmios. */
export const e12Entre = (min: number, max: number): number[] => serieE12().filter((c) => c >= min * (1 - 1e-9) && c <= max * (1 + 1e-9));

/**
 * Rango de R (Ω) que deja el LED en 10–20 mA con fuente `v` y LED `vf`: (V−Vf)/20 mA … (V−Vf)/10 mA.
 * Con `pMax` (W) la resistencia no puede disipar más: P = (V−Vf)²/R ≤ pMax, es decir R ≥ (V−Vf)²/pMax.
 * Devuelve null si no hay solución.
 */
export function rangoR(v: number, vf: number, pMax?: number): { min: number; max: number } | null {
  const dv = v - vf;
  if (dv <= 0) return null;
  const min = Math.max(dv / I_MAX_CORRECTO, pMax ? (dv * dv) / pMax : 0);
  const max = dv / I_MIN_CORRECTO;
  return min <= max ? { min, max } : null;
}

/** Colores del código de bandas, indexados por dígito 0–9. */
export const COLOR_DIGITO = [
  "negro", "marrón", "rojo", "naranja", "amarillo", "verde", "azul", "violeta", "gris", "blanco",
] as const;

/** 4 bandas: dígito, dígito, multiplicador (10^n) y tolerancia 10 % (plateado, serie E12). */
export function bandas(ohmios: number): [string, string, string, string] {
  const n = Math.floor(Math.log10(ohmios)) - 1; // exponente del multiplicador
  const dos = Math.round(ohmios / 10 ** n);
  return [COLOR_DIGITO[Math.floor(dos / 10)]!, COLOR_DIGITO[dos % 10]!, COLOR_DIGITO[n]!, "plateado"];
}

export type EstadoLed = "sin-corriente" | "bajo" | "correcto" | "excesivo" | "danado";
export type EstadoR = "normal" | "caliente" | "sobrecalentada";
export type Causa = "inverso" | "bajo-vf" | "danado" | "r-danada" | "puente" | null;

export interface EntradaSerie {
  vFuente: number;
  ledVf: number;
  ledInvertido: boolean;
  ohmios: number;
  ledDañado: boolean;
  /** Resistencia ya quemada: circuito abierto. */
  resDañada?: boolean;
  /** Cable en paralelo con el LED (cortocircuito): la corriente ya no pasa por el LED. */
  ledPuenteado?: boolean;
}

export interface ResultadoSerie {
  corriente: number;
  /** Corriente por el LED (igual a `corriente` salvo con el LED puenteado). */
  corrienteLed: number;
  estadoR: EstadoR;
  vR: number;
  potenciaR: number;
  estado: EstadoLed;
  /** Tensión entre ánodo y cátodo (positiva si el LED está en directo). */
  vLed: number;
  /** Por qué no circula corriente, si ese es el caso. */
  causa: Causa;
}

export const estadoR = (p: number): EstadoR => (p > P_DANO_R ? "sobrecalentada" : p > P_MAX_R ? "caliente" : "normal");

export function solveSerie(e: EntradaSerie): ResultadoSerie {
  const abierto = (causa: Causa, vLed: number): ResultadoSerie => ({
    corriente: 0, corrienteLed: 0, vR: 0, potenciaR: 0, estadoR: "normal", vLed, causa,
    estado: causa === "danado" ? "danado" : "sin-corriente",
  });
  if (e.resDañada) return { ...abierto("r-danada", 0), vR: e.vFuente };
  if (e.ledPuenteado) {
    const i = e.vFuente / e.ohmios;
    const p = i ** 2 * e.ohmios;
    return { corriente: i, corrienteLed: 0, vR: e.vFuente, potenciaR: p, estadoR: estadoR(p), vLed: 0, causa: "puente", estado: "sin-corriente" };
  }
  if (e.ledDañado) return abierto("danado", e.vFuente);
  if (e.ledInvertido) return abierto("inverso", -e.vFuente);
  if (e.vFuente <= e.ledVf) return abierto("bajo-vf", e.vFuente);

  const corriente = (e.vFuente - e.ledVf) / e.ohmios;
  const estado: EstadoLed =
    corriente > I_DANO ? "danado"
    : corriente > I_MAX_CORRECTO ? "excesivo"
    : corriente >= I_MIN_CORRECTO ? "correcto"
    : "bajo";
  const potenciaR = corriente ** 2 * e.ohmios;
  return {
    corriente, corrienteLed: corriente, estado, vLed: e.ledVf, causa: null,
    vR: corriente * e.ohmios, potenciaR, estadoR: estadoR(potenciaR),
  };
}

// Tensiones de fuente límite de un circuito serie (fuente ideal, LED con Vf fija).
/** Mayor tensión que mantiene el LED en el rango correcto (≤ 20 mA). */
export const voltajeMaximoSeguro = (ohmios: number, vf: number) => vf + I_MAX_CORRECTO * ohmios;
/** Menor tensión que da el brillo correcto (≥ 10 mA). */
export const voltajeMinimoCorrecto = (ohmios: number, vf: number) => vf + I_MIN_CORRECTO * ohmios;
/** Tensión a la que el LED llega a 30 mA. */
export const voltajeDanoLed = (ohmios: number, vf: number) => vf + I_DANO * ohmios;
/** Tensión a la que la resistencia llega a 0,5 W (con el LED presente): I = √(P/R). */
export const voltajeDanoR = (ohmios: number, vf: number) => vf + Math.sqrt(P_DANO_R * ohmios);
/** Qué componente falla primero al subir la tensión. */
export const primeroEnFallar = (ohmios: number, vf: number): "led" | "resistencia" =>
  voltajeDanoLed(ohmios, vf) <= voltajeDanoR(ohmios, vf) ? "led" : "resistencia";

/** Brillo relativo 0–1: proporcional a la corriente, saturado a 20 mA. */
export const brillo = (corriente: number) => Math.min(corriente / I_MAX_CORRECTO, 1);
