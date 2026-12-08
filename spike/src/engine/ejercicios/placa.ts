/**
 * Mecánica «placa» (Placa libre: gabinetes Luces, Motor y Protección; motor real en placa3.ts). Nivel 0 «luces», 1 «motor», 2 «proteccion».
 * El ejercicio envuelve un `Problema` de placa3; al cliente no viajan `solucion` ni `trampas` (`vistoPlaca`).
 * Jugada `<codificar(m)>[!<ids cerrados>]`: el montaje de placa3 y, tras «!», los interruptores/pulsadores cerrados separados por coma
 * (p. ej. «…|+0>0,4!S:int:1»); sin «!» o con «!» vacío, todos abiertos.
 * Esqueleto mínimo: la placa se rediseña (más grande, incidentes progresivos sobre el mismo circuito, p. ej. un apagón que pide capacitor y diodo).
 * Contrato que se mantiene: cada nivel trae `incidentes` (visibles, en orden) y la jugada es «correcto» solo si el montaje supera TODOS
 * (`juzgarIncidente` por cada uno; el primero que no da «correcto» es el veredicto). T4 cambia libremente Problema, plantillas e incidentes.
 */
import { candidatosPlaca3, codificar, decodificar, evaluarPlaca3, sortearProblema, tipoDe, type Montaje3, type Plantilla, type Problema } from "../placa3.js";
import type { Rnd, Veredicto } from "./comun.js";

/** Incidente que el montaje debe superar; "normal" = funcionamiento normal. T4 añade los suyos ("apagon"…). */
export type IncidentePlaca = "normal" | "apagon";
export type EjPlaca = { tipo: "placa"; nivel: number; incidentes: IncidentePlaca[] } & Problema;
export type EjPlacaVisto = Omit<EjPlaca, "solucion" | "trampas">;
export interface JugadaPlaca { m: Montaje3; cerrados: string[] }

export const PLANTILLA_NIVEL: readonly Plantilla[] = ["luces", "motor", "proteccion"];

export const vistoPlaca = ({ solucion: _s, trampas: _t, ...v }: EjPlaca): EjPlacaVisto => ({ ...v, opciones: [...v.opciones] });

export function leerPlaca(e: EjPlacaVisto, p: string): JugadaPlaca | null {
  const i = p.indexOf("!");
  const m = decodificar(i < 0 ? p : p.slice(0, i), e.opciones);
  const cerrados = i < 0 || i === p.length - 1 ? [] : p.slice(i + 1).split(",");
  const validos = cerrados.every((id) => tipoDe(id) === "S" && e.opciones.includes(id)) && new Set(cerrados).size === cerrados.length;
  return m && validos ? { m, cerrados } : null;
}

/** Veredicto del montaje ante un incidente. */
export function juzgarIncidente(e: EjPlaca, j: JugadaPlaca, _inc: IncidentePlaca): Veredicto {
  // shortcut: todo incidente se juzga como placa3 de siempre e ignora `cerrados`; T4 pone la física de cada incidente (y motorGira).
  void _inc;
  return evaluarPlaca3(e, codificar(j.m));
}

export function evaluarPlaca(e: EjPlaca, jugada: string): Veredicto | null {
  const j = leerPlaca(e, jugada);
  if (!j) return null;
  for (const inc of e.incidentes) { const v = juzgarIncidente(e, j, inc); if (v !== "correcto") return v; }
  return "correcto";
}

export function candidatosPlaca(e: EjPlacaVisto): string[] {
  const cerrados = e.opciones.filter((o) => tipoDe(o) === "S").join(",");
  return candidatosPlaca3(e.plantilla, e.opciones).map((m) => `${codificar(m)}!${cerrados}`);
}

export function sortearPlaca(rnd: Rnd, nivel: number): EjPlaca {
  const n = Math.max(0, Math.min(2, Math.trunc(nivel)));
  // shortcut: problemas de la placa vieja y solo «normal»; T4 pone la placa nueva y los incidentes progresivos por nivel.
  return { tipo: "placa", nivel: n, incidentes: ["normal"], ...sortearProblema(rnd, PLANTILLA_NIVEL[n]) };
}
