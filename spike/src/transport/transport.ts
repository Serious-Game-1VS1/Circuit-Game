/** Identificador de un participante dentro de la sala (en Photon, el actorNr). */
export type PeerId = string;

import { esMecanica, type Mecanica, type ModoPlaca } from "../engine/ejercicios/index.js";

/** Una sala abierta tal como la ve la lista: sin solución, sin alias de jugadores. `mecanica`: el pod que se juega (sus 3 niveles; protocolo 5).
 * `modo` (protocolo 6): "experto" en la placa Experto; ausente = Aprendiz. */
export interface SalaInfo { codigo: string; mecanica: Mecanica; modo?: "experto"; jugadores: number; max: 2; estado: "esperando" | "llena" | "jugando" }
/** Mecánica de una sala leída del lobby (Photon guarda lo que publicó el anfitrión): lo desconocido cuenta como compuerta. */
export const mecanicaDeSala = (v: unknown): Mecanica => (esMecanica(v) ? v : "compuerta");
/** Lo que el anfitrión publica de su sala para la lista (el código ya es el de la sala). */
export type SalaPublica = Pick<SalaInfo, "mecanica" | "modo" | "jugadores" | "estado">;
/** Modo de una sala leído del lobby: solo la placa tiene Experto. */
export const modoDeSala = (mecanica: Mecanica, v: unknown): { modo?: "experto" } => (mecanica === "placa" && v === "experto" ? { modo: "experto" } : {});

/**
 * Lo único que el árbitro y los clientes necesitan de la red. Hay dos implementaciones:
 * LocalTransport (relé WebSocket en localhost, sin red externa) y PhotonTransport (Photon Cloud, WSS:443).
 * La sala la crea el árbitro y es su anfitrión; los clientes solo pueden entrar a una sala existente.
 */
export interface Transport {
  /** Crea la sala con ese código; falla si ya existe (así no hay códigos duplicados). `info`: lo que la lista muestra desde el primer instante. */
  create(code: string, info?: SalaPublica): Promise<void>;
  /** Entra a una sala existente; falla si no existe. */
  join(code: string): Promise<void>;
  /** Envía a un participante; sin `to`, al anfitrión de la sala (el árbitro). */
  send(data: unknown, to?: PeerId): void;
  onMessage: (data: unknown, from: PeerId) => void;
  /** Solo en el anfitrión: un participante salió de la sala (para la reconexión de 30 s). */
  onLeave?: (peer: PeerId) => void;
  /** Se perdió la conexión estando en la sala (no se llama tras close()); el cliente la usa para reconectar. */
  onClose?: () => void;
  /** Anfitrión: publica mecánica, jugadores y estado de la sala para la lista (se llama al cambiar). false = no se pudo enviar (hay que reintentar). */
  publicar?(info: SalaPublica): boolean;
  /** Cliente fuera de sala: salas abiertas ahora. Rechaza si no hay conexión. */
  listar?(): Promise<SalaInfo[]>;
  /** Cliente fuera de sala: pide al servidor una sala nueva de esa mecánica y devuelve su código (solo el relé local; Photon ya mantiene una libre por mecánica). */
  nuevaSala?(mecanica: Mecanica, modo?: ModoPlaca): Promise<string>;
  /** Suelta la conexión de solo-lobby que abrió `listar` (no toca una sala en curso). */
  soltarLobby?(): void;
  close(): Promise<void>;
}
