/**
 * Hoja de pintura de la resistencia (nivel 3, placa experta): se abre SOBRE la nave, encima de las pestañas de la placa, para que la placa y su LED
 * sigan a la vista mientras se pinta. La resistencia grande tiene 3 bandas que se tocan para elegirlas (la 4.ª, plata ±10 %, va fija) y la tabla de
 * colores es la paleta: tocar un color pinta la banda elegida y pasa a la siguiente. Los colores que no sirven en esa banda se ven apagados.
 * El valor en ohmios queda en «? Ω» hasta tocarlo (o hasta que el lazo se cierra). Todo táctil: zonas ≥ 44 px, sin hover. La lógica es de pintada.ts.
 */
import * as Phaser from "phaser";
import { letras, marco } from "./arte";
import { colorDe, PLATA } from "./colores";
import { PALETA } from "./paleta";
import { COLORES_CIFRA, colorSirve, etiquetaColor, type Pintura } from "./pintada";

export interface EventosPintor {
  /** El alumno tocó un color de la tabla con la banda `pos` elegida. */
  pintar: (pos: number, color: string) => void;
  /** Tocó «? Ω»: pide ver el valor. */
  ver: () => void;
  cerrar: () => void;
}
export interface DatosPintor { pint: Pintura; visible: boolean; valor: string; /** «= 2200 Ω» bajo un valor en kΩ. */ largo?: string; l1: string; l2: string; l3?: string; editable: boolean }

/** Alto de la hoja y centros (x local; el origen es el centro del borde superior). */
export const HOJA = { w: 340, h: 224, bandaX: [-40, 4, 48], platoX: 92, resY: 30, valX: -118, cerrarX: 148 } as const;
const COL_X = [-128, -64, 0, 64, 128], FILA_Y = [88, 136];
const CLARO = ["amarillo", "blanco", "naranja", "verde", "gris"];
const OSCURO = PALETA.noche, CIAN = PALETA.cian;

export class Pintor {
  readonly c: Phaser.GameObjects.Container;
  private banda = 0;
  private abierta = false;
  private datos: DatosPintor | null = null;
  private readonly g: Phaser.GameObjects.Graphics;
  private readonly valT: Phaser.GameObjects.BitmapText;
  private readonly verT: Phaser.GameObjects.BitmapText;
  private readonly rot: Phaser.GameObjects.BitmapText[];
  private readonly largoT: Phaser.GameObjects.BitmapText;
  private readonly nombres: Phaser.GameObjects.BitmapText[];
  private readonly valores: Phaser.GameObjects.BitmapText[];
  private readonly zonasB: Phaser.GameObjects.Zone[];
  private readonly zonasC: Phaser.GameObjects.Zone[];
  private readonly zonaV: Phaser.GameObjects.Zone;
  /** Para que un toque entre botones de la hoja no llegue a las pestañas de debajo. */
  private readonly tapa: Phaser.GameObjects.Zone;
  private readonly l1: Phaser.GameObjects.BitmapText;
  private readonly l2: Phaser.GameObjects.BitmapText;
  private readonly l3: Phaser.GameObjects.BitmapText;

  constructor(private readonly s: Phaser.Scene, private readonly ev: EventosPintor) {
    const { w, h, bandaX, resY, valX, cerrarX } = HOJA;
    this.g = s.add.graphics();
    this.valT = letras(s, valX, resY - 4, "? Ω", 2.5, PALETA.marfil).setOrigin(0.5);
    this.verT = letras(s, valX, resY + 15, "VER", 1, PALETA.ambarClaro).setOrigin(0.5).setFontSize(10);
    this.largoT = letras(s, valX, resY + 30, "", 1, PALETA.ambarClaro).setOrigin(0.5).setFontSize(10);
    this.rot = ["CIFRA 1", "CIFRA 2", "× CEROS"].map((t, i) => letras(s, bandaX[i]!, resY + 29, t, 1, PALETA.niebla).setOrigin(0.5).setFontSize(9));
    this.nombres = COLORES_CIFRA.map((_, i) => letras(s, COL_X[i % 5]!, FILA_Y[Math.floor(i / 5)]! - 12, "", 1, OSCURO).setOrigin(0.5).setFontSize(10));
    this.valores = COLORES_CIFRA.map((_, i) => letras(s, COL_X[i % 5]!, FILA_Y[Math.floor(i / 5)]! + 7, "", 2, OSCURO).setOrigin(0.5));
    this.l1 = letras(s, 0, 166, "", 2, PALETA.marfil).setOrigin(0.5, 0).setFontSize(13); // sin ajuste de línea: 13 px para que «Valor no comercial… 470 Ω» quepa en una
    this.l2 = letras(s, 0, 184, "", 2, PALETA.ambarClaro).setOrigin(0.5, 0).setFontSize(13);
    this.l3 = letras(s, 0, 202, "", 2, PALETA.niebla).setOrigin(0.5, 0).setFontSize(13);
    this.zonaV = s.add.zone(valX, resY, 90, 48).setInteractive({ useHandCursor: true }).on("pointerdown", () => this.datos?.editable !== false && this.ev.ver());
    this.zonasB = bandaX.map((x, i) => s.add.zone(x, resY, 44, 52).setInteractive({ useHandCursor: true }).on("pointerdown", () => { this.banda = i; this.pintar(); }));
    this.zonasC = COLORES_CIFRA.map((n, i) => s.add.zone(COL_X[i % 5]!, FILA_Y[Math.floor(i / 5)]!, 62, 46).setInteractive({ useHandCursor: true }).on("pointerdown", () => this.tocarColor(n)));
    const cerrar = s.add.zone(cerrarX, resY, 44, 44).setInteractive({ useHandCursor: true }).on("pointerdown", () => this.ev.cerrar());
    const fondo = marco(s, 0, h / 2, "panel_fondo", w, h);
    this.tapa = s.add.zone(0, h / 2, w, h).setInteractive();
    this.c = s.add.container(0, 0, [fondo, this.tapa, this.g, this.valT, this.verT, this.largoT, ...this.rot, ...this.nombres, ...this.valores, this.l1, this.l2, this.l3,
      letras(s, cerrarX, resY, "X", 3, PALETA.marfil).setOrigin(0.5), this.zonaV, ...this.zonasB, ...this.zonasC, cerrar]).setDepth(970).setVisible(false);
    this.cerrarZonas();
  }

  get abierto() { return this.abierta; }
  /** Abre la hoja con el borde de abajo en (x, yAbajo) de la escena. */
  abrir(x: number, yAbajo: number) {
    this.c.setPosition(x, Math.max(0, yAbajo - HOJA.h)).setVisible(true); // sin salirse por arriba
    this.abierta = true;
    this.activarZonas(true);
    if (this.datos) this.pintar();
  }
  cerrar() { this.abierta = false; this.c.setVisible(false); this.activarZonas(false); }
  private cerrarZonas() { this.activarZonas(false); }
  private activarZonas(on: boolean) { for (const z of [this.tapa, this.zonaV, ...this.zonasB, ...this.zonasC]) z.input!.enabled = on; }

  private tocarColor(n: string) {
    const d = this.datos;
    if (!d || d.editable === false || !colorSirve(this.banda, n)) return;
    this.ev.pintar(this.banda, n);
    this.banda = Math.min(2, this.banda + 1); // tras pintar, pasa a la banda siguiente
    this.pintar();
  }

  actualizar(d: DatosPintor) { this.datos = d; if (this.abierta) this.pintar(); }

  private pintar() {
    const d = this.datos;
    if (!d) return;
    const { bandaX, platoX, resY } = HOJA, g = this.g.clear(), b = this.banda;
    // resistencia grande: patillas, cuerpo, 3 bandas pintadas (la elegida con borde cian) y la plata fija
    g.fillStyle(0x8a94a6).fillRect(-76, resY - 2, 200, 4).fillStyle(0xd8b890).fillRoundedRect(-64, resY - 20, 176, 40, 10).lineStyle(2, OSCURO).strokeRoundedRect(-64, resY - 20, 176, 40, 10);
    d.pint.forEach((n, i) => g.fillStyle(colorDe(n).hex).fillRect(bandaX[i]! - 9, resY - 20, 18, 40).lineStyle(1, OSCURO).strokeRect(bandaX[i]! - 9, resY - 20, 18, 40));
    g.fillStyle(PLATA.hex).fillRect(platoX - 6, resY - 20, 12, 40).lineStyle(1, OSCURO).strokeRect(platoX - 6, resY - 20, 12, 40);
    g.lineStyle(3, CIAN).strokeRoundedRect(bandaX[b]! - 16, resY - 26, 32, 52, 6);
    this.rot.forEach((t, i) => t.setTint(i === b ? CIAN : PALETA.niebla));
    // botón del valor
    g.fillStyle(d.visible ? 0x2b3350 : 0x3a456b).fillRoundedRect(-163, resY - 24, 90, 48, 8).lineStyle(2, d.visible ? PALETA.niebla : PALETA.ambarClaro).strokeRoundedRect(-163, resY - 24, 90, 48, 8);
    this.valT.setText(d.visible ? d.valor : "? Ω").setY(d.visible ? resY : resY - 4);
    this.verT.setVisible(!d.visible);
    this.largoT.setText(d.visible ? d.largo ?? "" : "");
    // la tabla de colores de la banda elegida: color, nombre y lo que vale ahí
    COLORES_CIFRA.forEach((n, i) => {
      const x = COL_X[i % 5]!, y = FILA_Y[Math.floor(i / 5)]!, sirve = colorSirve(b, n), tinta = CLARO.includes(n) ? OSCURO : PALETA.marfil, sel = d.pint[b] === n;
      g.fillStyle(colorDe(n).hex, sirve ? 1 : 0.18).fillRoundedRect(x - 30, y - 22, 60, 44, 6).lineStyle(sel ? 4 : 2, sel ? CIAN : PALETA.pizarra, sirve ? 1 : 0.4).strokeRoundedRect(x - 30, y - 22, 60, 44, 6);
      this.nombres[i]!.setText(n.toUpperCase()).setTint(sirve ? tinta : PALETA.niebla).setAlpha(sirve ? 1 : 0.5);
      this.valores[i]!.setText(etiquetaColor(b, n)).setTint(sirve ? tinta : PALETA.niebla).setAlpha(sirve ? 1 : 0.5);
      this.zonasC[i]!.input!.enabled = this.abierta && sirve && d.editable;
    });
    this.l1.setText(d.l1);
    this.l2.setText(d.l2);
    this.l3.setText(d.l3 ?? "");
  }
}
