/**
 * Mecánica «placa»: «Que la nave no se apague» (boceto v2 del 8-dic; motor en placa3.ts, guía de pasos en guiaNave.ts). UN circuito que crece:
 * nivel 0 «nave1» (Luces), 1 «nave2» (Apagón), 2 «nave3» (Arranque) con la tormenta como cierre. Placa de FILAS_NAVE filas en tres zonas.
 * El ejercicio envuelve el `Problema` fijo de la nave (`problemaNave`); al cliente no viajan `solucion` ni `trampas` (`vistoPlaca`).
 * `base`: circuito resuelto del nivel anterior con los cables fijos del nivel (o «|» en el nivel 0). El cliente sigue con SU circuito aprobado
 * y, si no lo tiene (nivel saltado por tiempo), arranca de `base`.
 * Jugada `<codificar(m)>[!<ids cerrados>]`: el montaje y, tras «!», los interruptores cerrados separados por coma; sin «!», todos abiertos.
 * Veredicto: «correcto» solo si la nave funciona con el interruptor como está (todos los S puestos, cerrados) y supera TODOS los `incidentes`.
 * Modo Experto (`modo: "experto"`, engine/experto.ts): placa entera libre (sin cables fijos ni puentes: el motor NO aplica conFijos), las mismas
 * `opciones` en los 3 niveles (todas las piezas, con valores sorteados por partida y sobrantes) y juicio con `revisarExperto` (regla del fusible menor).
 * Modo Técnico (`modo: "tecnico"`): su sorteo, juicio y candidatos están en placaTecnico.ts (ejercicios/index.ts despacha). Maestro (`modo: "maestro"`): placaMaestro.ts.
 */
import {
  FILAS_NAVE, NAVE_REF, ZONAS_NAVE, codificar, conFijos, decodificar, evaluarNave, problemaNave, tipoDe, valorDe, veredictoNave, type Montaje3, type PlantillaNave, type Problema,
} from "../placa3.js";
import { referencia, revisarExperto, type SorteoExperto } from "../experto.js";
import type { Rnd, Veredicto } from "./comun.js";
import type { Ficha, SecretoMaestro } from "./placaMaestro.js";

/** Incidente que el montaje debe superar: se funde un foco, apagón, el motor hace corto y la tormenta (los tres seguidos). */
export type IncidentePlaca = "foco" | "apagon" | "corto" | "tormenta";
/** Modo de la partida de placa: Aprendiz (por defecto, la guía por zonas) o Experto. */
export type ModoPlaca = "aprendiz" | "experto";
export const esModoPlaca = (x: unknown): x is ModoPlaca => x === "aprendiz" || x === "experto";
export type EjPlaca = { tipo: "placa"; nivel: number; incidentes: IncidentePlaca[]; base: string; /** Experto, Técnico (placaTecnico.ts) o Maestro (placaMaestro.ts); ausente = Aprendiz. */ modo?: "experto" | "tecnico" | "maestro";
  /** Maestro: medidas gratis del nivel, averías sembradas (N1-N2), la ficha del encargo (N3) y lo que no viaja (lo bueno de la nave averiada). */
  medidas?: number; averias?: number; ficha?: Ficha; secreto?: SecretoMaestro } & Problema;
export type EjPlacaVisto = Omit<EjPlaca, "solucion" | "trampas" | "secreto">;
export interface JugadaPlaca { m: Montaje3; cerrados: string[] }

export const PLANTILLA_NIVEL: readonly PlantillaNave[] = ["nave1", "nave2", "nave3"];
export const INCIDENTES_NIVEL: readonly (readonly IncidentePlaca[])[] = [["foco"], ["apagon"], ["corto", "tormenta"]];
/** Plantilla del motor que juzga cada incidente (revisarNave: la nave normal y luego ese incidente). */
export const PLANTILLA_INCIDENTE: Record<IncidentePlaca, PlantillaNave> = { foco: "nave1", apagon: "nave2", corto: "nave3", tormenta: "tormenta" };
/** Montaje con el que arranca el nivel `n` si no hay uno aprobado: la referencia del nivel anterior con los cables fijos del nivel. */
export const baseNivel = (n: number): Montaje3 => (n <= 0 ? { piezas: [], cables: [] } : conFijos(NAVE_REF[PLANTILLA_NIVEL[n - 1]!], ZONAS_NAVE[PLANTILLA_NIVEL[n]!]));

export const vistoPlaca = ({ solucion: _s, trampas: _t, secreto: _x, ...v }: EjPlaca): EjPlacaVisto => ({ ...v, opciones: [...v.opciones], incidentes: [...v.incidentes] });

export function leerPlaca(e: EjPlacaVisto, p: string): JugadaPlaca | null {
  const i = p.indexOf("!");
  const m = decodificar(i < 0 ? p : p.slice(0, i), e.opciones, FILAS_NAVE);
  const cerrados = i < 0 || i === p.length - 1 ? [] : p.slice(i + 1).split(",");
  const validos = cerrados.every((id) => tipoDe(id) === "S" && e.opciones.includes(id)) && new Set(cerrados).size === cerrados.length;
  return m && validos ? { m, cerrados } : null;
}

/** Veredicto del montaje ante un incidente. Los cables fijos de las zonas abiertas los pone el motor (la pantalla los dibuja igual). */
export function juzgarIncidente(e: EjPlacaVisto, j: JugadaPlaca, inc: IncidentePlaca): Veredicto {
  // un interruptor abierto deja la cabina a oscuras: la nave no funciona tal como está
  if (j.m.piezas.some((p) => tipoDe(p.id) === "S" && !j.cerrados.includes(p.id))) return "mal";
  if (e.modo === "experto") return veredictoNave(revisarExperto(PLANTILLA_INCIDENTE[inc], j.m, e.volts, e.opciones).falla);
  return evaluarNave(PLANTILLA_INCIDENTE[inc], conFijos(j.m, ZONAS_NAVE[e.plantilla as PlantillaNave] ?? 3), e.volts);
}

export function evaluarPlaca(e: EjPlacaVisto, jugada: string): Veredicto | null {
  const j = leerPlaca(e, jugada);
  if (!j) return null;
  for (const inc of e.incidentes) { const v = juzgarIncidente(e, j, inc); if (v !== "correcto") return v; }
  return "correcto";
}

/** Para el bot: la referencia del nivel con el interruptor cerrado (aprueba) y la placa vacía (falla). */
export function candidatosPlaca(e: EjPlacaVisto): string[] {
  const p = e.plantilla as PlantillaNave, cerrados = e.opciones.filter((o) => tipoDe(o) === "S").join(",");
  if (e.modo === "experto") { // un estudiante que prueba con las piezas a la vista: cada resistencia y cada fusible en el circuito de la nave
    const de = (t: string) => e.opciones.filter((o) => tipoDe(o) === t), [f1, f2] = de("F"), m = de("M")[0]!;
    const Rs = p === "nave1" ? [0] : de("R").map((o) => Number(valorDe(o))), Us = p === "nave1" || p === "nave2" ? ["U:2:1"] : de("U");
    return [...new Set(Rs.flatMap((r) => Us.map((u) => `${codificar(referencia(p, { f1: f1!, f2: f2!, m, r, u }))}!${cerrados}`))), "|"];
  }
  return [`${codificar(conFijos(NAVE_REF[p], ZONAS_NAVE[p]))}!${cerrados}`, "|"];
}

/** Nivel `nivel` de una partida Experta (el sorteo `x` es uno por partida: los 3 niveles comparten pila, piezas y valores). */
export function sortearPlacaExperto(x: SorteoExperto, nivel: number): EjPlaca {
  const n = Math.max(0, Math.min(2, Math.trunc(nivel))), p = PLANTILLA_NIVEL[n]!;
  // base: el nivel anterior resuelto (si se perdió por tiempo, se sigue desde ahí); sin cables fijos
  const base = n === 0 ? "|" : codificar(referencia(PLANTILLA_NIVEL[n - 1]!, x.ids));
  return { tipo: "placa", nivel: n, modo: "experto", incidentes: [...INCIDENTES_NIVEL[n]!], base, plantilla: p, volts: x.volts, opciones: [...x.opciones], solucion: codificar(referencia(p, x.ids)), trampas: [] };
}

export function sortearPlaca(_rnd: Rnd, nivel: number): EjPlaca {
  const n = Math.max(0, Math.min(2, Math.trunc(nivel)));
  // sin azar: los problemas de la nave son fijos (como los bocetos), iguales para los dos rivales
  return { tipo: "placa", nivel: n, incidentes: [...INCIDENTES_NIVEL[n]!], base: codificar(baseNivel(n)), ...problemaNave(PLANTILLA_NIVEL[n]!) };
}
