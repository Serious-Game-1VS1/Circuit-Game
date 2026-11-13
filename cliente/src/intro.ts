/**
 * Intro de ~17 s (escena Intro): 5 viñetas pixel de 3,5 s con el kit. Sale en cada carga (?intro=0 la omite), un toque pasa a la
 * siguiente, SALTAR va al menú y la última espera un toque. Se relanza desde el menú con lanzarIntro(escena). Al terminar pasa a Entrar.
 * El audio no se toca aquí: main.ts ya lo desbloquea en el primer gesto y el toque lo cuenta como tal.
 */
import * as Phaser from "phaser";
import { anim, cargarArte, img, letras, toque } from "./arte";
import { desbloquear, sonar } from "./audio";
import { crearChispa } from "./chispa";

const W = 360, H = 640;
const VINETA_MS = 3500;
const AMBAR = 0xe0a43c;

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
    if (!this.forzar && !mostrarIntro(location.search)) { this.scene.start("Entrar"); return; }
    const reducido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    let fin = false;
    const salir = () => {
      if (fin) return;
      fin = true;
      desbloquear(); sonar("clic");
      this.scene.start("Entrar");
    };
    this.add.image(0, 0, "capa_cielo_movil").setOrigin(0).setScale(4);
    this.add.image(0, 0, "capa_lejana_movil").setOrigin(0).setScale(4);
    let ir = (_i: number) => {};
    let actual = 0;
    toque(this, W / 2, H / 2, W, H, () => (actual >= 4 ? salir() : ir(actual + 1))).setDepth(100); // un toque = siguiente viñeta
    this.add.rectangle(W - 6, 6, 88, 44, 0x10141e, 0.85).setOrigin(1, 0).setStrokeStyle(2, 0x6f819a).setDepth(101);
    letras(this, W - 50, 20, "SALTAR", 2, 0xdde8f2).setOrigin(0.5, 0).setDepth(102);
    toque(this, W - 50, 28, 88, 44, salir).setDepth(103); // zona de 44 px, por encima del toque general

    // Cada viñeta: objetos + una sola voz (Chispa). La explicación va solo en su globo; la pantalla no repite el texto. Se muestran de una en una.
    const viñetas: Phaser.GameObjects.GameObject[][] = [];
    const chispa = (expr: "normal" | "senalando" | "feliz", texto: string) => { const c = crearChispa(this, 290, 470, 3, expr, { lado: "izq", ancho: 190 }); c.decir(texto); return c.cont; };

    // 1) Quién es Chispa y qué se hace aquí
    const pod = img(this, W / 2, 300, "pod1_cometa_reparado_0", 3);
    const humo = anim(this, W / 2 - 60, 270, "humo_negro", 4);
    if (reducido) humo.stop(); else this.tweens.add({ targets: pod, y: 292, angle: -4, duration: 1200, yoyo: true, repeat: -1, ease: "Sine.InOut" });
    viñetas.push([pod, humo, chispa("normal", "Soy Chispa. Aquí reparamos naves.")]);

    // 2) Cada pod llega con un circuito dañado
    const bahia = anim(this, W / 2, 360, "bahia", 4);
    const nave = img(this, W / 2, 350, "pod1_cometa_reparado_0", 3);
    const cartel = anim(this, W / 2, 130, "cartel_averia", 4);
    if (reducido) cartel.stop(); else this.tweens.add({ targets: nave, y: { from: 200, to: 350 }, duration: 900, ease: "Cubic.Out", paused: false });
    viñetas.push([bahia, nave, cartel, chispa("senalando", "Cada pod trae un circuito dañado.")]);

    // 3) Poner piezas
    const pieza = [img(this, W / 2 - 70, 320, "resistencia_220", 5), img(this, W / 2, 320, "led_rojo_encendido", 5), img(this, W / 2 + 70, 320, "icono_bateria", 5)];
    viñetas.push([...pieza, chispa("normal", "Coloca las piezas y cablea.")]);

    // 4) Medir y CHECK
    const led = img(this, W / 2, 320, "led_rojo_encendido", 8);
    viñetas.push([led, chispa("senalando", "Mide con el multímetro y pulsa CHECK.")]);

    // 5) Logo
    const banda = this.add.rectangle(0, 250, W, 140, 0x10141e, 0.85).setOrigin(0);
    const logo = letras(this, W / 2, 262, "CIRCUITSYNC", 4, AMBAR).setOrigin(0.5, 0);
    const led6 = this.add.image(W / 2, 346, "led_rojo_encendido").setScale(4);
    const franja = this.add.rectangle(0, 496, W, 30, 0x10141e, 0.85).setOrigin(0); // el texto se lee sobre cualquier fondo
    const toca = letras(this, W / 2, 502, "Toca para empezar", 2, AMBAR).setOrigin(0.5, 0);
    if (!reducido) this.tweens.add({ targets: toca, alpha: 0.5, duration: 700, yoyo: true, repeat: -1 }); // suave, sin parpadeo duro
    viñetas.push([banda, logo, led6, franja, chispa("feliz", "¡Vamos, mecánico!"), toca]);

    viñetas.forEach((v) => v.forEach((o) => (o as Phaser.GameObjects.Image).setVisible(false).setAlpha(0)));
    let reloj: Phaser.Time.TimerEvent | undefined;
    ir = (i: number) => {
      actual = i;
      reloj?.remove();
      viñetas.forEach((v, j) => v.forEach((o) => (o as Phaser.GameObjects.Image).setVisible(j === i)));
      for (const o of viñetas[i]!) {
        const t = o as Phaser.GameObjects.Image;
        this.tweens.killTweensOf(t); // un toque rápido no deja un fundido viejo pisando el alpha
        if (reducido || i === 0) t.setAlpha(1); else this.tweens.add({ targets: t, alpha: 1, duration: 250 }); // la 1.ª viñeta se ve de golpe
      }
      if (i < 4) reloj = this.time.delayedCall(VINETA_MS, () => ir(i + 1)); // la última espera el toque
    };
    ir(0);
  }
}
