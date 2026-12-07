/**
 * Ejercicios de la partida (protocolo 4): un pod por mecánica, en orden fijo. Todo puro: el árbitro juzga con esto y el cliente
 * (cliente/src/retos/) dibuja con las mismas cuentas. `evaluarEjercicio` devuelve null si la jugada no tiene la forma esperada (dato de red).
 * El sorteo de la partida está en sorteoEjercicios.ts.
 */
import { candidatosArmar, evaluarArmar, type EjArmar } from "./armar.js";
import { sinSeq, type Veredicto } from "./comun.js";
import { candidatosFreno, evaluarFreno, type EjFreno } from "./freno.js";
import { candidatosMedir, evaluarMedir, type EjMedir, type EjMedirVisto } from "./medir.js";
import { candidatosReparar, evaluarReparar, type EjReparar } from "./reparar.js";
import { candidatosVoltaje, evaluarVoltaje, type EjVoltaje } from "./voltaje.js";

export * from "./comun.js";
export * from "./reparar.js";
export * from "./medir.js";
export * from "./voltaje.js";
export * from "./armar.js";
export * from "./freno.js";

/** «freno» es el id interno del pod 5 (rótulo «Pinta y aguanta»). */
export type FamiliaEjercicio = "reparar" | "medir" | "voltaje" | "armar" | "freno";
export type Ejercicio = EjReparar | EjMedir | EjVoltaje | EjArmar | EjFreno;
/** Lo que viaja al cliente: lo secreto (la falla del pod 2) no viaja. */
export type EjercicioVisto = EjReparar | EjMedirVisto | EjVoltaje | EjArmar | EjFreno;

export const visto = (e: Ejercicio): EjercicioVisto => {
  if (e.tipo !== "medir") return e;
  const { falla: _, ...resto } = e;
  return { ...resto, cadena: [...e.cadena] };
};

export function evaluarEjercicio(e: Ejercicio, jugada: string): Veredicto | null {
  const p = sinSeq(jugada);
  switch (e.tipo) {
    case "reparar": return evaluarReparar(e, p);
    case "medir": return evaluarMedir(e, p);
    case "voltaje": return evaluarVoltaje(e, p);
    case "armar": return evaluarArmar(e, p);
    case "freno": return evaluarFreno(e, p);
  }
}

/** Jugadas que se pueden intentar solo con lo que se ve (bot y pruebas). */
export function candidatos(e: EjercicioVisto): string[] {
  switch (e.tipo) {
    case "reparar": return candidatosReparar(e);
    case "medir": return candidatosMedir(e);
    case "voltaje": return candidatosVoltaje(e);
    case "armar": return candidatosArmar(e);
    case "freno": return candidatosFreno(e);
  }
}
