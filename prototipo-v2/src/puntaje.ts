/**
 * Puntaje y nivel de dominio. Lógica pura, calculada a partir de los eventos del registro
 * (no se guarda nada nuevo, así que los datos ya almacenados en localStorage siguen valiendo).
 *
 * Reglas (el puntaje solo se muestra al cerrar cada fase y en «Resultados»):
 *  - Reto: predicción correcta 3 pts + intentos al probar: 2 pts si a la primera, 1 si en 2–3, 0 si más. Máximo 5.
 *    En los retos sin «Verificar» el intento es siempre 1, de modo que valen 2 pts de prueba.
 *  - Si el alumno siguió sin lograr la prueba («Ver explicación y continuar», `rendido`), la prueba vale 0 y la predicción conserva sus 3 pts.
 *  - Trivia: 2 pts por pregunta correcta. Máximo 2.
 *  - No suman ni restan: fichas vistas, pistas ni tiempo.
 *  - Si un reto se repite, cuenta el último registro de ese reto.
 *
 * Nivel de dominio de un concepto = puntos obtenidos / puntos posibles de lo respondido de ese concepto:
 *  - logrado: 80 % o más (p. ej. predicción correcta aunque con 2–3 intentos)
 *  - en proceso: del 50 % al 79 %
 *  - no logrado: menos del 50 % (p. ej. predicción fallida a la primera: 2 de 5 = 40 %)
 *  - sin datos (null): aún no se ha respondido nada de ese concepto
 */
import { CONCEPTOS, type Concepto, type Evento } from "./evaluacion";
import { itemsDeFase, type FaseLogica } from "./fases";

export const PTS_PREDICCION = 3;
export const PTS_PRUEBA_MAX = 2;
export const PTS_TRIVIA = 2;
export const MAX_RETO = PTS_PREDICCION + PTS_PRUEBA_MAX;
export const UMBRAL_LOGRADO = 0.8;
export const UMBRAL_EN_PROCESO = 0.5;

export type Nivel = "no-logrado" | "en-proceso" | "logrado";
export const ETIQUETA_NIVEL: Record<Nivel, string> = { "no-logrado": "No logrado", "en-proceso": "En proceso", logrado: "Logrado" };

export const esTrivia = (id: string) => /\.T\d+$/.test(id);

export const puntosPrueba = (intentos: number): number => (intentos <= 1 ? PTS_PRUEBA_MAX : intentos <= 3 ? 1 : 0);

export const puntosEvento = (e: Evento): number =>
  esTrivia(e.reto) ? (e.correcta ? PTS_TRIVIA : 0) : (e.correcta ? PTS_PREDICCION : 0) + (e.rendido ? 0 : puntosPrueba(e.intentos));

export const maxEvento = (e: Evento): number => (esTrivia(e.reto) ? PTS_TRIVIA : MAX_RETO);

export const nivel = (puntos: number, max: number): Nivel | null =>
  max <= 0 ? null : puntos / max >= UMBRAL_LOGRADO ? "logrado" : puntos / max >= UMBRAL_EN_PROCESO ? "en-proceso" : "no-logrado";

/** Un evento por reto o pregunta: el último registrado. */
export function ultimosPorReto(eventos: readonly Evento[]): Evento[] {
  const m = new Map<string, Evento>();
  for (const e of eventos) m.set(e.reto, e);
  return [...m.values()];
}

export interface PuntosConcepto {
  concepto: Concepto;
  puntos: number;
  max: number;
  /** Retos y preguntas respondidos de este concepto. */
  respuestas: number;
  nivel: Nivel | null;
}

const sumar = (concepto: Concepto, ev: readonly Evento[]): PuntosConcepto => {
  const propios = ev.filter((e) => e.concepto === concepto);
  const puntos = propios.reduce((a, e) => a + puntosEvento(e), 0);
  const max = propios.reduce((a, e) => a + maxEvento(e), 0);
  return { concepto, puntos, max, respuestas: propios.length, nivel: nivel(puntos, max) };
};

/** Puntos por concepto en todo el registro (todos los conceptos, también los sin datos). */
export const puntajePorConcepto = (eventos: readonly Evento[]): PuntosConcepto[] =>
  CONCEPTOS.map((c) => sumar(c, ultimosPorReto(eventos)));

export interface PuntosFase {
  puntos: number;
  /** Máximo de la fase completa: 5 por reto y 2 por pregunta. */
  max: number;
  /** Solo los conceptos que aparecen en la fase. */
  porConcepto: PuntosConcepto[];
}

export const maxFase = (f: FaseLogica): number => f.retos.length * MAX_RETO + f.trivia.length * PTS_TRIVIA;

export function puntajeFase(eventos: readonly Evento[], f: FaseLogica): PuntosFase {
  const ids = new Set(itemsDeFase(f));
  const ev = ultimosPorReto(eventos).filter((e) => ids.has(e.reto));
  const conceptos = CONCEPTOS.filter((c) => ev.some((e) => e.concepto === c));
  return { puntos: ev.reduce((a, e) => a + puntosEvento(e), 0), max: maxFase(f), porConcepto: conceptos.map((c) => sumar(c, ev)) };
}

/** Conceptos a repasar (como máximo `n`): primero los «no logrados» y luego los «en proceso», del más flojo al menos flojo. */
export const conceptosARepasar = (pc: readonly PuntosConcepto[], n = 3): Concepto[] =>
  pc.filter((c) => c.nivel === "no-logrado" || c.nivel === "en-proceso")
    .sort((a, b) => a.puntos / a.max - b.puntos / b.max)
    .slice(0, n)
    .map((c) => c.concepto);
