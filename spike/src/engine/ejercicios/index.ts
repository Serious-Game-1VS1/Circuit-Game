/**
 * Ejercicios de la partida (protocolo 5): una partida = UNA mecánica con sus 3 niveles (0, 1, 2) seguidos. Todo puro: el árbitro juzga con
 * esto y el cliente (cliente/src/retos/) dibuja con las mismas cuentas. `evaluarEjercicio` devuelve null si la jugada no tiene la forma
 * esperada (dato de red). El sorteo de la partida está en sorteoEjercicios.ts (`generarPartida`).
 *
 * Contrato de cada módulo <m>.ts: `Ej<M>` { tipo, nivel, … }, `leer<M>(e, p)` → jugada o null, `evaluar<M>(e, jugada)` → Veredicto o null,
 * `candidatos<M>(visto)` (incluye la solución), `sortear<M>(rnd, nivel)`. Jugadas: compuerta `c:…`, reparacion `r:…`, voltaje `v:`/`p:`/`k:`,
 * placa `<codificar(m)>!<cerrados>`; siempre con «#n» final opcional, que `evaluarEjercicio` quita (`sinSeq`) antes de llamar al módulo.
 * Modo TÉCNICO (voltaje, reparacion y compuerta; handoff/tecnico-contrato.md): mismo `tipo` con `modo: "tecnico"`, en su propio módulo <m>Tecnico.ts.
 * Modo MAESTRO (solo compuerta, compuertaMaestro.ts): `modo: "maestro"`; jugada `m:…`; el árbitro resta MULTA_PROBAR_MS por PROBAR fallido (1v1 y bot).
 * La placa Técnico sigue siendo `EjPlaca` (`modo: "tecnico"`, la misma pantalla que Novato y Experto); su lógica está en placaTecnico.ts.
 * La placa Maestro también es `EjPlaca` (`modo: "maestro"`, placaMaestro.ts): sin multa por PROBAR; las medidas de más las cobra el árbitro (Pista `medida`).
 */
import { sinSeq, type Veredicto } from "./comun.js";
import { candidatosCompuerta, evaluarCompuerta, type EjCompuerta } from "./compuerta.js";
import { candidatosPlaca, evaluarPlaca, vistoPlaca, type EjPlaca, type EjPlacaVisto } from "./placa.js";
import { candidatosReparacion, evaluarReparacion, type EjReparacion } from "./reparacion.js";
import { candidatosVoltaje, evaluarVoltaje, type EjVoltaje } from "./voltaje.js";
import { BOT_VOLTAJE_TECNICO, candidatosVoltajeTecnico, evaluarVoltajeTecnico, LIMITE_VOLTAJE_TECNICO_MS, type EjVoltajeTecnico } from "./voltajeTecnico.js";
import { BOT_REPARACION_TECNICO, candidatosReparacionTecnico, evaluarReparacionTecnico, LIMITE_REPARACION_TECNICO_MS, type EjReparacionTecnico } from "./reparacionTecnico.js";
import { BOT_COMPUERTA_TECNICO, candidatosCompuertaTecnico, evaluarCompuertaTecnico, LIMITE_COMPUERTA_TECNICO_MS, type EjCompuertaTecnico } from "./compuertaTecnico.js";
import { BOT_COMPUERTA_MAESTRO, candidatosCompuertaMaestro, evaluarCompuertaMaestro, LIMITE_COMPUERTA_MAESTRO_MS, type EjCompuertaMaestro } from "./compuertaMaestro.js";
import { BOT_PLACA_TECNICO, candidatosPlacaTecnico, evaluarPlacaTecnico, LIMITE_PLACA_TECNICO_MS } from "./placaTecnico.js";
import { BOT_PLACA_MAESTRO, candidatosPlacaMaestro, esPlacaMaestro, evaluarPlacaMaestro, LIMITE_PLACA_MAESTRO_MS } from "./placaMaestro.js";
import type { ModoPlaca } from "./placa.js";

export * from "./comun.js";
export * from "./compuerta.js";
export * from "./reparacion.js";
export * from "./voltaje.js";
export * from "./placa.js";
export * from "./voltajeTecnico.js";
export * from "./reparacionTecnico.js";
export * from "./compuertaTecnico.js";
export * from "./placaTecnico.js";
export * from "./compuertaMaestro.js";
export * from "./placaMaestro.js";

export type Mecanica = "compuerta" | "reparacion" | "voltaje" | "placa";
export const MECANICAS: readonly Mecanica[] = ["compuerta", "reparacion", "voltaje", "placa"];
export const esMecanica = (x: unknown): x is Mecanica => MECANICAS.includes(x as Mecanica);
/** Niveles por partida (pods 1..3 = niveles 0..2 del ejercicio). */
export const NIVELES_PARTIDA = 3;

/** Modo de la partida en el motor y la red: "aprendiz" = Novato; "tecnico" en las cuatro; "experto" solo en placa; "maestro" en compuerta y placa. */
export type ModoPartida = ModoPlaca | "tecnico" | "maestro";
export const MODOS_MOTOR: Record<Mecanica, readonly ModoPartida[]> = { compuerta: ["aprendiz", "tecnico", "maestro"], reparacion: ["aprendiz", "tecnico"], voltaje: ["aprendiz", "tecnico"], placa: ["aprendiz", "tecnico", "experto", "maestro"] };
/** El modo pedido si existe en esa mecánica; si no (o es dato raro de red), "aprendiz". */
export const modoPartida = (mecanica: Mecanica, modo: unknown): ModoPartida => (MODOS_MOTOR[mecanica].includes(modo as ModoPartida) ? (modo as ModoPartida) : "aprendiz");

export type EjTecnico = EjVoltajeTecnico | EjReparacionTecnico | EjCompuertaTecnico;
export type Ejercicio = EjCompuerta | EjReparacion | EjVoltaje | EjPlaca | EjTecnico | EjCompuertaMaestro;
/** Lo que viaja al cliente: la solución y las trampas de la placa no viajan. */
export type EjercicioVisto = EjCompuerta | EjReparacion | EjVoltaje | EjPlacaVisto | EjTecnico | EjCompuertaMaestro;
/** Técnico con módulo propio (la placa Técnico es `EjPlaca`: se mira con `esPlacaTecnico`). */
export const esTecnico = (e: EjercicioVisto): e is EjTecnico => e.tipo !== "placa" && "modo" in e && e.modo === "tecnico";
/** Compuerta Maestro (compuertaMaestro.ts). */
export const esMaestro = (e: EjercicioVisto): e is EjCompuertaMaestro => e.tipo === "compuerta" && "modo" in e && e.modo === "maestro";
export const esPlacaTecnico = (e: EjercicioVisto): e is EjPlacaVisto => e.tipo === "placa" && e.modo === "tecnico";

/** Cuenta atrás del nivel (ms) que pide el modo Técnico (o Maestro), o null (vale la general del árbitro). */
export function limiteTecnicoMs(e: EjercicioVisto): number | null {
  if (esMaestro(e)) return LIMITE_COMPUERTA_MAESTRO_MS[e.nivel] ?? null;
  if (esPlacaTecnico(e)) return LIMITE_PLACA_TECNICO_MS[e.nivel] ?? null;
  if (esPlacaMaestro(e)) return LIMITE_PLACA_MAESTRO_MS[e.nivel] ?? null;
  if (!esTecnico(e)) return null;
  return (e.tipo === "voltaje" ? LIMITE_VOLTAJE_TECNICO_MS : e.tipo === "compuerta" ? LIMITE_COMPUERTA_TECNICO_MS : LIMITE_REPARACION_TECNICO_MS)[e.nivel] ?? null;
}
/** Factor de lentitud del bot en Técnico y Maestro (1 en los demás modos). */
export const factorBotTecnico = (e: EjercicioVisto): number => (esMaestro(e) ? BOT_COMPUERTA_MAESTRO : esPlacaMaestro(e) ? BOT_PLACA_MAESTRO : esPlacaTecnico(e) ? BOT_PLACA_TECNICO : !esTecnico(e) ? 1 : e.tipo === "voltaje" ? BOT_VOLTAJE_TECNICO : e.tipo === "compuerta" ? BOT_COMPUERTA_TECNICO : BOT_REPARACION_TECNICO);

export const visto = (e: Ejercicio): EjercicioVisto => (e.tipo === "placa" ? vistoPlaca(e) : e);

export function evaluarEjercicio(e: Ejercicio, jugada: string): Veredicto | null {
  const p = sinSeq(jugada);
  switch (e.tipo) {
    case "compuerta": return esMaestro(e) ? evaluarCompuertaMaestro(e, p) : esTecnico(e) ? evaluarCompuertaTecnico(e, p) : evaluarCompuerta(e, p);
    case "reparacion": return esTecnico(e) ? evaluarReparacionTecnico(e, p) : evaluarReparacion(e, p);
    case "voltaje": return esTecnico(e) ? evaluarVoltajeTecnico(e, p) : evaluarVoltaje(e, p);
    case "placa": return esPlacaMaestro(e) ? evaluarPlacaMaestro(e, p) : esPlacaTecnico(e) ? evaluarPlacaTecnico(e, p) : evaluarPlaca(e, p);
  }
}

/** Jugadas que se pueden intentar solo con lo que se ve (bot y pruebas); incluyen la solución. */
export function candidatos(e: EjercicioVisto): string[] {
  switch (e.tipo) {
    case "compuerta": return esMaestro(e) ? candidatosCompuertaMaestro(e) : esTecnico(e) ? candidatosCompuertaTecnico(e) : candidatosCompuerta(e);
    case "reparacion": return esTecnico(e) ? candidatosReparacionTecnico(e) : candidatosReparacion(e);
    case "voltaje": return esTecnico(e) ? candidatosVoltajeTecnico(e) : candidatosVoltaje(e);
    case "placa": return esPlacaMaestro(e) ? candidatosPlacaMaestro(e) : esPlacaTecnico(e) ? candidatosPlacaTecnico(e) : candidatosPlaca(e);
  }
}
