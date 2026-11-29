/**
 * Perilla del potenciómetro en Phaser: medidor de 3 zonas (ámbar = poca luz, verde, rojo = demasiado) y perilla grande que se gira con
 * el dedo o el ratón (arrastre circular; un deslizar táctil también la mueve). Sin botón CHECK: al mantener la aguja en verde ~1 s se cierra sola.
 * Todo en coordenadas del panel (360 x 420). La lógica pura está en perilla.ts.
 */
import { PALETA, CSS } from "./paleta";
import * as Phaser from "phaser";
import { letras } from "./arte";
import { sonar } from "./audio";
import { ANG_MAX, MA_MAX, angDe, giro, limitar, miliamperios, pasoDe, sostener, zonaDe, type Sostener } from "./perilla";
import { textoVolts } from "./vista";

const REDUCIDO = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
const AMBAR = PALETA.ambar, VERDE = PALETA.salvia, ROJO = PALETA.coral, CIAN = PALETA.cian, OSCURO = PALETA.noche;
const G = { x: 180, y: 128, r: 84 }, K = { x: 180, y: 262, r: 64 }, INICIO = ANG_MAX;
/** Ángulo del medidor (rad, 180° a 360° = de izquierda a derecha por arriba) para una corriente en mA. */
const aguja = (ma: number) => Math.PI * (1 + Math.min(1, ma / MA_MAX));

export interface EstadoPerilla { clave: string; volts: number; reparada: boolean; quemado: boolean; espera: boolean }
export interface EventosPerilla { estado: () => EstadoPerilla | null; enviar: (paso: number) => void }

export class PerillaVista {
  readonly c: Phaser.GameObjects.Container;
  private base: Phaser.GameObjects.Graphics;
  private dinamico: Phaser.GameObjects.Graphics;
  private volts: Phaser.GameObjects.BitmapText;
  private ang = INICIO; private vista = aguja(0); private clave = ""; private mantiene: Sostener | null = null;
  private cerradoEn = -1; private arrastre: number | null = null; private visible = false;
  /** Último paso oído (clic por paso) y rebote al soltar (1 → 0, solo visual). */
  private pasoPrev = -1; private rebote = 0;

  constructor(private s: Phaser.Scene, private ev: EventosPerilla) {
    this.base = s.add.graphics(); this.dinamico = s.add.graphics(); this.volts = letras(s, 300, 92, "", 2, PALETA.marfil).setOrigin(0.5);
    this.base.fillStyle(0x1c2238, 1).fillRoundedRect(8, 30, 344, 330, 12); // placa de fondo
    // Medidor: tres zonas de corriente (ámbar 0-10 mA, verde 10-20, rojo 20-40) y rótulos mínimos.
    for (const [a, b, color] of [[0, 10, AMBAR], [10, 20, VERDE], [20, MA_MAX, ROJO]] as const) {
      this.base.lineStyle(14, color, 1).beginPath().arc(G.x, G.y, G.r - 7, aguja(a), aguja(b), false).strokePath();
    }
    this.base.lineStyle(2, PALETA.noche, 1).strokeCircle(K.x, K.y, K.r + 12);
    for (let i = 0; i <= 20; i++) { // marcas de los 21 pasos alrededor de la perilla
      const t = ((angDe(i) * Math.PI) / 180), r1 = K.r + 6, r2 = K.r + (i % 5 ? 10 : 14);
      this.base.lineStyle(i % 5 ? 2 : 3, PALETA.niebla, 1).lineBetween(K.x + Math.sin(t) * r1, K.y - Math.cos(t) * r1, K.x + Math.sin(t) * r2, K.y - Math.cos(t) * r2);
    }
    const rot = [letras(s, 40, 118, "POCA", 1.5, AMBAR), letras(s, 180, 84, "BIEN", 1.5, VERDE), letras(s, 320, 118, "MUCHA", 1.5, ROJO),
      letras(s, 60, 300, "MENOS Ω", 1.5, PALETA.marfil), letras(s, 300, 300, "MÁS Ω", 1.5, PALETA.marfil)].map((t) => t.setOrigin(0.5));
    const zona = s.add.zone(K.x, K.y, 2 * (K.r + 30), 2 * (K.r + 30)).setInteractive();
    zona.on("pointerdown", (p: Phaser.Input.Pointer) => { if (!this.bloqueada()) this.arrastre = this.angulo(p); });
    s.input.on("pointermove", this.mover, this);
    s.input.on("pointerup", this.soltar, this);
    this.c = s.add.container(0, 0, [this.base, this.dinamico, this.volts, ...rot, zona]).setVisible(false);
    s.events.on("update", this.tick, this);
    s.events.once("shutdown", () => { s.events.off("update", this.tick, this); s.input.off("pointermove", this.mover, this); s.input.off("pointerup", this.soltar, this); });
  }

  mostrar(v: boolean) { this.visible = v; this.c.setVisible(v); }
  /** Zona donde está la aguja ahora (para la pista). */
  zona() { const e = this.ev.estado(); return e ? zonaDe(e.volts, pasoDe(this.ang)) : undefined; }

  private bloqueada() { const e = this.ev.estado(); return !e || e.reparada || e.espera || this.cerradoEn >= 0; }
  /** Ángulo del dedo respecto al centro de la perilla (grados, 0 = arriba, positivo = a la derecha). */
  private angulo(p: Phaser.Input.Pointer) {
    const l = this.c.getWorldTransformMatrix().applyInverse(p.worldX, p.worldY), dx = l.x - K.x, dy = l.y - K.y;
    return dx * dx + dy * dy < 100 ? null : (Math.atan2(dx, -dy) * 180) / Math.PI; // muy cerca del centro el ángulo es ruido
  }
  private mover(p: Phaser.Input.Pointer) {
    if (this.arrastre === null || !p.isDown) return;
    const a = this.angulo(p);
    if (a === null) return;
    this.ang = limitar(this.ang + giro(this.arrastre, a));
    this.arrastre = a;
  }
  private soltar() {
    if (this.arrastre === null) return;
    this.arrastre = null;
    this.ang = angDe(pasoDe(this.ang)); // encaja en la marca del paso (el árbitro ya juzga por paso)
    if (!REDUCIDO) this.rebote = 1;
  }

  private tick(_t: number, dt: number) {
    if (!this.visible) return;
    const e = this.ev.estado(), ahora = this.s.time.now;
    if (!e) return;
    if (e.clave !== this.clave) { this.clave = e.clave; this.ang = INICIO; this.mantiene = null; this.cerradoEn = -1; this.arrastre = null; this.pasoPrev = -1; this.rebote = 0; }
    const paso = pasoDe(this.ang), zona = zonaDe(e.volts, paso), ma = miliamperios(e.volts, paso);
    if (paso !== this.pasoPrev) { if (this.pasoPrev >= 0 && this.arrastre !== null) sonar("paso"); this.pasoPrev = paso; } // clic por cada marca
    this.rebote = Math.max(0, this.rebote - dt / 280);
    let avance = 0;
    if (e.reparada) this.cerradoEn = ahora;
    else if (this.cerradoEn >= 0) { // ya enviada: si el árbitro la penalizó (quemada), tras la espera la perilla vuelve al inicio
      if (!e.espera && ahora - this.cerradoEn > 800) { this.cerradoEn = -1; this.ang = INICIO; this.mantiene = null; }
    } else {
      const m = sostener(this.mantiene, zona, ahora);
      this.mantiene = m.estado; avance = m.avance;
      if (m.cerrar) { this.cerradoEn = ahora; this.arrastre = null; this.ev.enviar(paso); }
    }
    // La aguja se desliza hacia su valor (en reposo y tras quemar se queda en el extremo).
    const meta = aguja(e.quemado ? MA_MAX : ma);
    this.vista += (meta - this.vista) * Math.min(1, dt / 90);
    this.pintar(e, zona, avance);
  }

  private pintar(e: EstadoPerilla, zona: string, avance: number) {
    const g = this.dinamico.clear();
    this.volts.setText(textoVolts(e.volts));
    // LED: se apaga al quemarse; brilla según la corriente
    const ma = miliamperios(e.volts, pasoDe(this.ang)), brillo = e.quemado ? 0 : Math.min(1, ma / 20);
    g.fillStyle(e.quemado ? 0x3a3438 : PALETA.coral, e.quemado ? 1 : 0.25 + 0.75 * brillo).fillCircle(60, 92, 14).lineStyle(2, 0xd8dee9, 1).strokeCircle(60, 92, 14);
    if (brillo > 0.05) g.fillStyle(PALETA.coral, 0.25 * brillo).fillCircle(60, 92, 24);
    // Aguja del medidor
    const color = zona === "correcto" ? VERDE : zona === "poco" ? AMBAR : ROJO;
    const px = G.x + Math.cos(this.vista) * (G.r - 14), py = G.y + Math.sin(this.vista) * (G.r - 14), enVerde = (zona === "correcto" || e.reparada) && !e.quemado;
    if (enVerde) { // la aguja brilla en la zona verde (late suave)
      const late = REDUCIDO ? 0.4 : 0.3 + 0.15 * Math.sin(this.s.time.now / 120);
      g.lineStyle(12, VERDE, late).lineBetween(G.x, G.y, px, py).fillStyle(VERDE, late + 0.15).fillCircle(px, py, 9);
    }
    g.lineStyle(4, enVerde ? 0xd9ffe8 : PALETA.marfil, 1).lineBetween(G.x, G.y, px, py).fillStyle(PALETA.marfil, 1).fillCircle(G.x, G.y, 6);
    // «Mantén»: anillo alrededor de la perilla que se llena en verde (cierra sola) o en rojo (se quema)
    const R = K.r + 22;
    g.lineStyle(6, PALETA.noche, 1).strokeCircle(K.x, K.y, R);
    if (e.reparada) g.lineStyle(6, VERDE, 1).strokeCircle(K.x, K.y, R);
    else if (avance > 0) g.lineStyle(6, color, 1).beginPath().arc(K.x, K.y, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * avance, false).strokePath();
    // Marca del paso actual, resaltada
    const tp = (angDe(pasoDe(this.ang)) * Math.PI) / 180;
    g.lineStyle(4, PALETA.ambar, 1).lineBetween(K.x + Math.sin(tp) * (K.r + 5), K.y - Math.cos(tp) * (K.r + 5), K.x + Math.sin(tp) * (K.r + 16), K.y - Math.cos(tp) * (K.r + 16));
    // Perilla (al soltar rebota un instante alrededor de su marca)
    const t = (this.ang * Math.PI) / 180 + Math.sin(this.rebote * Math.PI * 3) * this.rebote * 0.14, bloq = e.reparada || e.espera || this.cerradoEn >= 0;
    g.fillStyle(PALETA.noche, 0.5).fillCircle(K.x + 3, K.y + 4, K.r).fillStyle(bloq ? 0x3a4260 : 0x2a3150, 1).fillCircle(K.x, K.y, K.r)
      .lineStyle(3, e.reparada ? VERDE : CIAN, 1).strokeCircle(K.x, K.y, K.r).fillStyle(0x3c4670, 1).fillCircle(K.x, K.y, K.r - 14);
    for (let i = 0; i < 12; i++) { // estrías del borde: giran con la perilla
      const a = t + (i * Math.PI) / 6;
      g.lineStyle(3, 0x1c2238, 1).lineBetween(K.x + Math.sin(a) * (K.r - 12), K.y - Math.cos(a) * (K.r - 12), K.x + Math.sin(a) * (K.r - 2), K.y - Math.cos(a) * (K.r - 2));
    }
    g.lineStyle(6, PALETA.ambar, 1).lineBetween(K.x + Math.sin(t) * 10, K.y - Math.cos(t) * 10, K.x + Math.sin(t) * (K.r - 8), K.y - Math.cos(t) * (K.r - 8)).fillStyle(OSCURO, 1).fillCircle(K.x, K.y, 5);
  }
}
