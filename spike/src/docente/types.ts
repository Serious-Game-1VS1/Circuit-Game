/** Contrato de datos del panel docente (ver DOCENTE-CONTRATO.md). Solo tipos: lo puede importar la API y el panel. */
import type { Demo, Perfil } from "../engine/generador.js";
import type { Mecanica } from "../engine/ejercicios/index.js";
import type { Nivel, Phase, Repaso, RivalStatus, Station } from "../protocol.js";

export interface Sesion { codigo: string; nivel: Nivel; creada: string; estado: "abierta" | "cerrada" }

export interface JugadorPartida {
  estacion: Station;
  alias: string;
  /** Id opaco del alumno (`Hello.alumnoId`, ^[A-Za-z0-9_-]{1,16}$) si lo eligió de la lista del docente; opcional: las partidas viejas no lo traen. */
  alumnoId?: string;
  despachados: number;
  quemadas: number;
  /** Zonas/circuitos con fallos de este jugador (vacío si no falló o la partida se anuló). */
  repasar: Repaso[];
  /** Duración de cada pod despachado (ms). */
  podMs: number[];
  /** Números (1-5) de los pods perdidos por cuenta atrás; ausente si ninguno (y en partidas viejas). */
  enojados?: number[];
}

export interface Partida {
  id: string;
  sala: string;
  /** Código de clase que trajeron los jugadores en el `hello`; null si ninguno o si traen dos distintas (nunca la sala). Opcional: las partidas viejas no lo traen. */
  sesion?: string | null;
  /** 1, 2 o "mixto" (pods 1-4 de nivel 1 y el pod 5 con una falla de nivel 2). */
  nivel: Perfil;
  /** Protocolo 5: el pod que se jugó (sus 3 niveles son los pods 1-3). Ausente en partidas viejas. */
  mecanica?: Mecanica;
  /** Protocolo 6: "experto" en la placa Experto; ausente = Aprendiz (la familia del CSV sigue siendo «placa»). */
  modo?: "experto";
  semilla: number;
  demo: Demo;
  /** ISO 8601 (UTC). */
  inicio: string;
  fin: string;
  fase: "fin" | "anulada";
  /** Estación ganadora; null = empate o anulada. */
  ganador: Station | null;
  motivo: string;
  jugadores: JugadorPartida[];
}

/** Fila del CSV de la partida (mismas columnas que CSV_HEADER del árbitro). Vacíos = "". */
export interface Intento {
  jugador: Station;
  intento: string;
  zona: string;
  piezas: string;
  resultado: "ok" | "fallo" | "despacho";
  tiempo_ms: number;
  quemada: "si" | "no";
  pod: number;
  tiempo_pod_ms: string;
  /** Nivel real del pod (1 o 2; en "mixto" el pod 5 es 2). Protocolo 5: el nivel de la mecánica es el número de `pod` (1..3). */
  nivel: number;
  /** radar|cabina|turbina|reactor; "" en filas despacho. */
  zona_nombre: string;
  /** Solución del pod según el motor; "" en filas despacho. Solo servidor/docente: nunca viaja al cliente. */
  pieza_correcta: string;
  /** Circuito/familia de la falla de la zona (led, cabina, perilla...; protocolo 5: la mecánica); "" en filas despacho y en CSV viejos. */
  familia?: string;
}

export interface EstadoVivo {
  sala: string;
  fase: Phase;
  restanteMs: number;
  jugadores: { alias: string; despachados: number; estado: RivalStatus }[];
  /** ISO 8601; el lector descarta vivos con más de ~15 s (el árbitro pudo caerse sin borrarlo). */
  actualizado: string;
}

export interface FilaFallos { zona: string; circuito: string; fallos: number; quemadas: number; jugadores: number }

/** Fila de `alumnos.json` (la mantiene el panel docente). Solo `id`, `nombre` y `alias` salen por `GET /alumno/:id`. */
export interface Alumno { id: string; nombre: string; alias?: string; curso?: string; sesion?: string }
/** Respuesta pública de `GET /alumno/:id`: nada más. */
export interface AlumnoPublico { id: string; nombre: string; alias: string }
