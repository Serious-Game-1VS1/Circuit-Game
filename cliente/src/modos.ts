/**
 * Modos de juego comunes a las 4 mecánicas (propuestas/DISENO-4-MODOS.html): Novato, Técnico, Experto y Maestro.
 * Aquí está la única tabla de qué modos EXISTEN por mecánica, el desbloqueo por mecánica y la clave de clase.
 * Añadir un modo (p. ej. Técnico de voltaje): sumarlo en MODOS_DE, darle su contenido en el motor y su valor en la red (modoRed).
 * Prueba en test/modos.test.ts.
 */
import type { Mecanica, ModoPartida, ModoPlaca } from "../../spike/src/engine/ejercicios";

export type Modo = "novato" | "tecnico" | "experto" | "maestro";
export const NOMBRE_MODO: Record<Modo, string> = { novato: "NOVATO", tecnico: "TÉCNICO", experto: "EXPERTO", maestro: "MAESTRO" };
/** Nombre del pod (mecánica) en menús y lista de salas. */
export const NOMBRE_MECANICA: Record<Mecanica, string> = { compuerta: "COMPUERTA", reparacion: "REPARACIÓN", voltaje: "VOLTAJE", placa: "PLACA" };

/** Modos que existen hoy en cada mecánica, en orden de desbloqueo. Solo estos se ven en los selectores. */
export const MODOS_DE: Record<Mecanica, readonly Modo[]> = {
  compuerta: ["novato", "tecnico", "maestro"], // Maestro se apoya en el Técnico (compuerta no tiene Experto)
  reparacion: ["novato", "tecnico"],
  voltaje: ["novato", "tecnico"],
  placa: ["novato", "tecnico", "experto", "maestro"], // un perfil viejo con { placa: "experto" } sigue con esos tres abiertos (se guarda el máximo); Maestro se abre al terminar Experto
};

/** Modo máximo abierto por mecánica (campo `modos` del perfil); sin entrada = el primero. */
export type Abiertos = Partial<Record<Mecanica, Modo>>;

/** Modo del motor (práctica y bot, árbitro en el navegador): "aprendiz" = Novato; el motor pasa a Novato un modo que la mecánica no tiene. */
export const modoRed = (m: Modo): ModoPartida => (m === "novato" ? "aprendiz" : m);
/**
 * En línea (salas de Photon, protocolo 6) solo hay Novato en las 4 y Experto en placa: Técnico llegará con la sala genérica (después del 21-dic).
 * El menú multijugador solo ofrece estos pods.
 */
export const enLinea = (mec: Mecanica, m: Modo) => m === "novato" || (mec === "placa" && m === "experto");
/** Modo de una sala en línea: el pedido si existe en línea; si no, Novato. */
export const modoLinea = (mec: Mecanica, m: Modo): ModoPlaca => (enLinea(mec, m) && m === "experto" ? "experto" : "aprendiz");
/** De la red o del disco (incluido el "aprendiz" viejo) a Modo; lo desconocido es Novato. */
export const modoDe = (x: unknown): Modo => (x === "tecnico" || x === "experto" || x === "maestro" ? x : "novato");

/** Modos que se pueden jugar en `mec`: los existentes hasta el máximo abierto (el primero siempre); con la clave de clase, todos. */
export function modosAbiertos(abiertos: Abiertos, mec: Mecanica, clase = false): readonly Modo[] {
  const t = MODOS_DE[mec];
  return clase ? t : t.slice(0, Math.max(0, t.indexOf(abiertos[mec] ?? t[0]!)) + 1);
}
export const estaAbierto = (abiertos: Abiertos, mec: Mecanica, modo: Modo, clase = false) => modosAbiertos(abiertos, mec, clase).includes(modo);

/** Modo que abre terminar los 3 niveles de `modo` en `mec` (el siguiente que existe), o null si no abre nada nuevo. Nunca baja. */
export function modoQueAbre(abiertos: Abiertos, mec: Mecanica, modo: Modo): Modo | null {
  const t = MODOS_DE[mec], i = t.indexOf(modo), sig = i < 0 ? undefined : t[i + 1];
  return sig && !modosAbiertos(abiertos, mec).includes(sig) ? sig : null;
}

/** Frase bajo un modo cerrado: «Termina NOVATO en PLACA para abrir EXPERTO». */
export function comoAbrir(mec: Mecanica, modo: Modo): string {
  const t = MODOS_DE[mec], previo = t[t.indexOf(modo) - 1] ?? t[0]!;
  return `Termina ${NOMBRE_MODO[previo]} en ${NOMBRE_MECANICA[mec]} para abrir ${NOMBRE_MODO[modo]}`;
}

/**
 * Clave de clase del docente: escrita en «CÓDIGO DE SALA» (JUGAR > MULTIJUGADOR) abre todos los modos en este dispositivo.
 * Comodidad de aula, no seguridad: se cambia aquí (6 letras o cifras, A-Z0-9, como un código de sala).
 */
export const CLAVE_CLASE = "TALLER";
const CLAVE_DISCO = "circuitsync.clase";
export function claseAbierta(almacen: Pick<Storage, "getItem"> | null = disco()): boolean {
  try { return almacen?.getItem(CLAVE_DISCO) === "1"; } catch { return false; }
}
export function abrirClase(almacen: Pick<Storage, "setItem"> | null = disco()): void {
  try { almacen?.setItem(CLAVE_DISCO, "1"); } catch { /* sin disco: no queda abierta */ }
}
function disco(): Storage | null { try { return localStorage; } catch { return null; } }
