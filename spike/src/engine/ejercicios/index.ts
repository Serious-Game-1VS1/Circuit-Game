/**
 * Ejercicios de la partida (protocolo 5): una partida = UNA mecánica con sus 3 niveles (0, 1, 2) seguidos. Todo puro: el árbitro juzga con
 * esto y el cliente (cliente/src/retos/) dibuja con las mismas cuentas. `evaluarEjercicio` devuelve null si la jugada no tiene la forma
 * esperada (dato de red). El sorteo de la partida está en sorteoEjercicios.ts (`generarPartida`).
 *
 * Contrato de cada módulo <m>.ts: `Ej<M>` { tipo, nivel, … }, `leer<M>(e, p)` → jugada o null, `evaluar<M>(e, jugada)` → Veredicto o null,
 * `candidatos<M>(visto)` (incluye la solución), `sortear<M>(rnd, nivel)`. Jugadas: compuerta `c:…`, reparacion `r:…`, voltaje `v:`/`p:`/`k:`,
 * placa `<codificar(m)>!<cerrados>`; siempre con «#n» final opcional, que `evaluarEjercicio` quita (`sinSeq`) antes de llamar al módulo.
 */
import { sinSeq, type Veredicto } from "./comun.js";
import { candidatosCompuerta, evaluarCompuerta, type EjCompuerta } from "./compuerta.js";
import { candidatosPlaca, evaluarPlaca, vistoPlaca, type EjPlaca, type EjPlacaVisto } from "./placa.js";
import { candidatosReparacion, evaluarReparacion, type EjReparacion } from "./reparacion.js";
import { candidatosVoltaje, evaluarVoltaje, type EjVoltaje } from "./voltaje.js";

export * from "./comun.js";
export * from "./compuerta.js";
export * from "./reparacion.js";
export * from "./voltaje.js";
export * from "./placa.js";

export type Mecanica = "compuerta" | "reparacion" | "voltaje" | "placa";
export const MECANICAS: readonly Mecanica[] = ["compuerta", "reparacion", "voltaje", "placa"];
export const esMecanica = (x: unknown): x is Mecanica => MECANICAS.includes(x as Mecanica);
/** Niveles por partida (pods 1..3 = niveles 0..2 del ejercicio). */
export const NIVELES_PARTIDA = 3;

export type Ejercicio = EjCompuerta | EjReparacion | EjVoltaje | EjPlaca;
/** Lo que viaja al cliente: la solución y las trampas de la placa no viajan. */
export type EjercicioVisto = EjCompuerta | EjReparacion | EjVoltaje | EjPlacaVisto;

export const visto = (e: Ejercicio): EjercicioVisto => (e.tipo === "placa" ? vistoPlaca(e) : e);

export function evaluarEjercicio(e: Ejercicio, jugada: string): Veredicto | null {
  const p = sinSeq(jugada);
  switch (e.tipo) {
    case "compuerta": return evaluarCompuerta(e, p);
    case "reparacion": return evaluarReparacion(e, p);
    case "voltaje": return evaluarVoltaje(e, p);
    case "placa": return evaluarPlaca(e, p);
  }
}

/** Jugadas que se pueden intentar solo con lo que se ve (bot y pruebas); incluyen la solución. */
export function candidatos(e: EjercicioVisto): string[] {
  switch (e.tipo) {
    case "compuerta": return candidatosCompuerta(e);
    case "reparacion": return candidatosReparacion(e);
    case "voltaje": return candidatosVoltaje(e);
    case "placa": return candidatosPlaca(e);
  }
}
