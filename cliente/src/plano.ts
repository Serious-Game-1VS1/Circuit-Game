/**
 * El plano con símbolos que se arma en la protoboard: barra + a la izquierda y barra - a la derecha (como en la placa), la pila abajo
 * y cada camino en paralelo en su fila. Se toca para ocultarlo. Qué circuito vale lo decide `calca` (spike/src/engine/placa3.ts).
 */
import type * as Phaser from "phaser";
import { letras, toque } from "./arte";
import { PALETA } from "./paleta";
import { simbolo, type Simbolo } from "./piezasReales";
import { ramasDe } from "../../spike/src/engine/placa3";
import { textoVolts } from "./vista";

/** Cabe entre la fila de piezas y los botones de abajo, para armar mirándolo. */
export const PLANO_ALTO = 108;
const IZQ = 24, DER = 336, K = 0.7, MEDIO = 30 * K;

/** Símbolo y rótulo de una clase de pieza («R:470»): como en un plano, el nombre no se escribe, solo el valor o el color. */
export function figura(clase: string): { s: Simbolo; rotulo: string } {
  const [t, v] = clase.split(":") as [string, string];
  if (t === "R") return { s: "resistencia", rotulo: `${v} Ω` };
  if (t === "L") return { s: "led", rotulo: v.toUpperCase() };
  if (t === "S") return { s: v === "pul" ? "pulsador" : "interruptor", rotulo: "" };
  return { s: "diodo", rotulo: "" };
}

/** Dibuja el plano con su borde superior en `y`. `alTocar`: el alumno lo tocó (para ocultarlo). */
export function dibujarPlano(s: Phaser.Scene, y: number, esquema: string, volts: number, alTocar?: () => void) {
  const ramas = ramasDe(esquema), filas = ramas.length > 1 ? [y + 24, y + 62] : [y + 36], pila = y + (ramas.length > 1 ? 92 : 84);
  const fondo = s.add.rectangle(180, y + PLANO_ALTO / 2, 348, PLANO_ALTO, PALETA.noche).setStrokeStyle(2, PALETA.ambar);
  const g = s.add.graphics(), c = s.add.container(0, 0, [fondo, g]).setDepth(900);
  const linea = (a: number, b: number, d: number, e: number) => g.lineStyle(2, PALETA.marfil, 1).lineBetween(a, b, d, e);
  const rotulo = (x: number, yy: number, t: string, color: number = PALETA.marfil) => c.add(letras(s, x, yy, t, 2, color).setOrigin(0.5));
  linea(IZQ, filas[0]!, IZQ, pila); linea(DER, filas[0]!, DER, pila);
  ramas.forEach((r, i) => {
    const yy = filas[i]!;
    let desde = IZQ;
    r.forEach((clase, k) => {
      const x = IZQ + ((DER - IZQ) * (k + 0.5)) / r.length, f = figura(clase), dibujo = s.add.graphics().setPosition(x, yy).setScale(K);
      linea(desde, yy, x - MEDIO, yy); desde = x + MEDIO;
      simbolo(dibujo, 0, 0, f.s); c.add(dibujo);
      if (f.rotulo) rotulo(x, yy + (f.s === "led" ? 13 : -13), f.rotulo); // el LED lleva flechas arriba
    });
    linea(desde, yy, DER, yy);
    if (i) g.fillStyle(PALETA.marfil).fillCircle(IZQ, filas[0]!, 4).fillCircle(DER, filas[0]!, 4); // nudos: ahí se separan los caminos
  });
  // Pila: placa larga y fina (+) hacia la barra izquierda, corta y gruesa (-) hacia la derecha.
  linea(IZQ, pila, 174, pila); linea(174, pila - 9, 174, pila + 9); linea(186, pila, DER, pila);
  g.fillStyle(PALETA.marfil).fillRect(184, pila - 5, 5, 10);
  rotulo(162, pila - 9, "+", PALETA.coral); rotulo(120, pila - 9, textoVolts(volts), PALETA.ambar);
  rotulo(346, y + 9, "X", PALETA.niebla);
  const z = alTocar ? toque(s, 180, y + PLANO_ALTO / 2, 348, PLANO_ALTO, alTocar).setDepth(900) : null;
  return {
    ver: (si: boolean) => { c.setVisible(si); z?.setVisible(si); if (z) z.input!.enabled = si; },
    quitar: () => { c.destroy(); z?.destroy(); },
  };
}
