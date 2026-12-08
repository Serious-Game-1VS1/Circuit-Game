/**
 * Mecánica «placa»: «Que la nave no se apague» (boceto v2 del 8-dic; motor en placa3.ts, guía de pasos en guiaNave.ts). UN circuito que crece:
 * nivel 0 «nave1» (Luces), 1 «nave2» (Apagón), 2 «nave3» (Arranque) con la tormenta como cierre. Placa de FILAS_NAVE filas en tres zonas.
 * El ejercicio envuelve el `Problema` fijo de la nave (`problemaNave`); al cliente no viajan `solucion` ni `trampas` (`vistoPlaca`).
 * `base`: circuito resuelto del nivel anterior con los cables fijos del nivel (o «|» en el nivel 0). El cliente sigue con SU circuito aprobado
 * y, si no lo tiene (nivel saltado por tiempo), arranca de `base`.
 * Jugada `<codificar(m)>[!<ids cerrados>]`: el montaje y, tras «!», los interruptores cerrados separados por coma; sin «!», todos abiertos.
 * Veredicto: «correcto» solo si la nave funciona con el interruptor como está (todos los S puestos, cerrados) y supera TODOS los `incidentes`.
 */
import {
  FILAS_NAVE, NAVE_REF, ZONAS_NAVE, codificar, conFijos, decodificar, evaluarNave, problemaNave, tipoDe, type Montaje3, type PlantillaNave, type Problema,
} from "../placa3.js";
import type { Rnd, Veredicto } from "./comun.js";

/** Incidente que el montaje debe superar: se funde un foco, apagón, el motor hace corto y la tormenta (los tres seguidos). */
export type IncidentePlaca = "foco" | "apagon" | "corto" | "tormenta";
export type EjPlaca = { tipo: "placa"; nivel: number; incidentes: IncidentePlaca[]; base: string } & Problema;
export type EjPlacaVisto = Omit<EjPlaca, "solucion" | "trampas">;
export interface JugadaPlaca { m: Montaje3; cerrados: string[] }

export const PLANTILLA_NIVEL: readonly PlantillaNave[] = ["nave1", "nave2", "nave3"];
export const INCIDENTES_NIVEL: readonly (readonly IncidentePlaca[])[] = [["foco"], ["apagon"], ["corto", "tormenta"]];
/** Plantilla del motor que juzga cada incidente (revisarNave: la nave normal y luego ese incidente). */
export const PLANTILLA_INCIDENTE: Record<IncidentePlaca, PlantillaNave> = { foco: "nave1", apagon: "nave2", corto: "nave3", tormenta: "tormenta" };
/** Montaje con el que arranca el nivel `n` si no hay uno aprobado: la referencia del nivel anterior con los cables fijos del nivel. */
export const baseNivel = (n: number): Montaje3 => (n <= 0 ? { piezas: [], cables: [] } : conFijos(NAVE_REF[PLANTILLA_NIVEL[n - 1]!], ZONAS_NAVE[PLANTILLA_NIVEL[n]!]));

export const vistoPlaca = ({ solucion: _s, trampas: _t, ...v }: EjPlaca): EjPlacaVisto => ({ ...v, opciones: [...v.opciones], incidentes: [...v.incidentes] });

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
  return [`${codificar(conFijos(NAVE_REF[p], ZONAS_NAVE[p]))}!${cerrados}`, "|"];
}

export function sortearPlaca(_rnd: Rnd, nivel: number): EjPlaca {
  const n = Math.max(0, Math.min(2, Math.trunc(nivel)));
  // sin azar: los problemas de la nave son fijos (como los bocetos), iguales para los dos rivales
  return { tipo: "placa", nivel: n, incidentes: [...INCIDENTES_NIVEL[n]!], base: codificar(baseNivel(n)), ...problemaNave(PLANTILLA_NIVEL[n]!) };
}
