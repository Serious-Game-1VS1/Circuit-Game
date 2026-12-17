/**
 * Intro (escena Intro): una pantalla con Chispa y una frase. Sale en cada carga (?intro=0 la omite), EMPEZAR o SALTAR van al menú. Se relanza desde el menú con lanzarIntro(escena). Al terminar pasa a Entrar.
 * El audio no se toca aquí: main.ts ya lo desbloquea en el primer gesto y el toque lo cuenta como tal.
 */
import { PALETA, CSS } from "./paleta";
import * as Phaser from "phaser";
import { anim, cargarArte, img, letras, marco, toque } from "./arte";
import { desbloquear, sonar } from "./audio";
import { crearChispa } from "./chispa";
import { ultimoAlias } from "./perfil";

const W = 360;
export const EMPEZAR_Y = 580;
/** Alto de las zonas táctiles (px de diseño): 44 px reales con el lienzo a ×0,738 (375×553 con muesca); con 52 quedaban en 38,4. El dibujo no cambia. */
const TOQUE_BAJO = 60;

/** Sin parámetro, siempre; solo ?intro=0 la omite (los guiones de QA lo usan). */
export function mostrarIntro(search: string): boolean {
  return new URLSearchParams(search).get("intro") !== "0";
}

/** Relanza la intro desde el menú (ignora ?intro=0). Al acabar vuelve a Entrar. */
export function lanzarIntro(escena: Phaser.Scene): void {
  escena.scene.start("Intro", { forzar: true });
}

export class Intro extends Phaser.Scene {
  private forzar = false;
  constructor() { super("Intro"); }
  init(d?: { forzar?: boolean }) { this.forzar = !!d?.forzar; }
  preload() { if (this.forzar || mostrarIntro(location.search)) cargarArte(this); }
  create() {
    if (!this.forzar && (!mostrarIntro(location.search) || ultimoAlias())) { this.scene.start("Entrar"); return; } // con alias guardado ya la vio
    const reducido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let fin = false;
    const salir = () => {
      if (fin) return;
      fin = true;
      desbloquear(); sonar("clic");
      this.scene.start("Entrar");
    };
    this.add.rectangle(W - 6, 6, 88, 44, PALETA.noche, 0.85).setOrigin(1, 0).setStrokeStyle(2, PALETA.pizarra).setDepth(101);
    letras(this, W - 50, 20, "SALTAR", 2, PALETA.marfil).setOrigin(0.5, 0).setDepth(102);
    toque(this, W - 50, 30, 88, TOQUE_BAJO, salir).setDepth(103); // siempre visible, zona táctil ≥ 44 px reales
    // Una sola pantalla (V4-02): fondo del taller, pod averiado con humo sobre la bahía, Chispa con UNA frase y EMPEZAR.
    img(this, 0, 0, "fondo_taller", 4).setOrigin(0);
    anim(this, W / 2, 330, "bahia", 4);
    const pod = img(this, W / 2, 346, "pod1_cometa_reparado_0", 3).setTint(0x8a8aa0);
    const humo = anim(this, W / 2 - 30, 300, "humo_negro", 4).setOrigin(0.5, 1).setDepth(5);
    if (reducido) humo.stop(); else this.tweens.add({ targets: pod, y: 340, angle: -3, duration: 1200, yoyo: true, repeat: -1, ease: "Sine.InOut" });
    crearChispa(this, 96, 520, 5, "normal", { lado: "der", ancho: 200 }).decir("Soy Chispa. Arreglemos naves antes que tu rival.", 3600000);
    marco(this, W / 2, EMPEZAR_Y, "boton_primario", 328, 52, 4); // y 580: 34 px de aire abajo (a 604 quedaban 10)
    letras(this, W / 2, EMPEZAR_Y, "EMPEZAR", 3, PALETA.noche).setOrigin(0.5);
    toque(this, W / 2, EMPEZAR_Y, 328, TOQUE_BAJO, salir).setDepth(100);
  }
}
