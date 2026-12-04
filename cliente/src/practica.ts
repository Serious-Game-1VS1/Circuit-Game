import { ahoraJuego } from "./relojJuego";
import { Arbiter } from "../../spike/src/arbiter/arbiter";
import { generar } from "../../spike/src/engine/generador";
import type { Nivel } from "../../spike/src/protocol";
import type { Transport } from "../../spike/src/transport/transport";
import { DIAGNOSTICO_CLIENTE } from "./config";

/**
 * Práctica (SCRUM-151): el árbitro corre dentro del navegador, así que no hay sala, emparejamiento ni servidor
 * (y nadie escribe CSV). Cumple Transport para que Net no distinga entre práctica y duelo.
 * shortcut: la solución de los pods está en la memoria de la página; no importa porque en práctica no hay rival ni nota.
 */
export class PracticaTransport implements Transport {
  onMessage: Transport["onMessage"] = () => {};
  readonly arbiter: Arbiter;
  private timer?: ReturnType<typeof setInterval>;

  /**
   * `pod` (índice 0-4) deja una práctica de ese solo pod (tutoriales): la zona sale de la misma semilla que en la partida completa,
   * con Diagnóstico apagado salvo `diag` (el tutorial de Diagnóstico), para que los pods de los tutoriales no cambien.
   */
  constructor(nivel: Nivel, semilla?: number, oleadas = false, pod?: number, diag = false) {
    if (pod !== undefined) semilla ??= Math.floor(Math.random() * 2 ** 32);
    // queueMicrotask: la respuesta llega después de enviar, como por la red.
    this.arbiter = new Arbiter((_peer, msg) => queueMicrotask(() => this.onMessage(msg, "arbitro")), { nivel, semilla, practica: true, oleadas, now: ahoraJuego, diagnostico: DIAGNOSTICO_CLIENTE, sinCadena: !DIAGNOSTICO_CLIENTE, pintable: true,
      ...(pod !== undefined && { pods: generar(semilla!, nivel, false, diag, true).slice(pod, pod + 1) }) });
  }

  async create(): Promise<void> {}
  async join(): Promise<void> { this.timer ??= setInterval(() => this.arbiter.tick(), 100); }
  send(data: unknown): void { this.arbiter.handle("yo", data); }
  async close(): Promise<void> { clearInterval(this.timer); this.timer = undefined; this.onMessage = () => {}; }
}
