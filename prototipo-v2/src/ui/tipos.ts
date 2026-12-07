import type { ColorBanda } from "../colores";
import type { ColorLed } from "../engine";

export type Pieza = "bateria" | "resistencia" | "led";

export interface Estado {
  vFuente: number;
  color: ColorLed;
  ledInvertido: boolean;
  ohmios: number;
  ledDañado: boolean;
  /** Corriente que dañó el LED, para mostrarla después de que deja de conducir. */
  corrienteDano: number;
  resDañada: boolean;
  /** Potencia que quemó la resistencia. */
  potenciaDano: number;
  ledPuenteado: boolean;
  seleccion: Pieza | null;
  /** Bandas dibujadas (la 4.ª es la tolerancia); null = las que corresponden a `ohmios`. Un hueco null = banda sin pintar. */
  bandas: (ColorBanda | null)[] | null;
  /** Oculta el valor en ohmios (fase 3: el alumno debe leerlo con la tabla de colores). */
  ocultaValor: boolean;
  /** Potencia nominal de la resistencia en W. */
  pNominal: number;
}
