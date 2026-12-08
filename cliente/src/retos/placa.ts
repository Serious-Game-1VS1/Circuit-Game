/** Pantalla de la mecánica «placa». */
import type * as Phaser from "phaser";
import type { ZonaView } from "../../../spike/src/protocol";
import type { Mesa, Vista } from "./dibujo";

// shortcut: placeholder sin juego (solo compila y avisa), la tarea T4 lo sustituye por Tablero3 montado en el Taller.
export function placa(raiz: HTMLElement, _z: ZonaView, _mesa: Mesa, _escena: Phaser.Scene): Vista {
  raiz.innerHTML = `<section><p class="caja meta">La placa todavía no está lista en esta versión.</p></section>`;
  return { cuadro() {}, veredicto() {}, pista: () => "La placa todavía no está lista.", nombre: "PLACA", meta: "Pendiente." }; // sin `logro`: el marco pone el genérico
}
