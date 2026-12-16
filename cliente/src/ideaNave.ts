/**
 * Segunda pulsación de PISTA en la placa nueva (8-dic): la idea en una frase y un dibujo pequeño con la corriente moviéndose
 * (barra roja + a la izquierda, azul − a la derecha y un camino por renglón). No dice dónde va nada en TU placa.
 */
import * as Phaser from "phaser";
import { letras } from "./arte";
import { PALETA } from "./paleta";
import type { Idea } from "../../spike/src/engine/guiaNave";

export const IDEA: Record<Idea, string> = {
  fila: "Los 5 agujeros de una fila están unidos por dentro: lo que toca la misma fila queda conectado. El canal del centro separa los dos lados.",
  camino: "La corriente sale de la barra roja (+), pasa por las piezas y vuelve a la barra azul (−). Si el camino se corta en un punto, no pasa.",
  paralelo: "Cada foco con su propio camino de + a − (en paralelo): si uno se funde, la corriente sigue por el otro. En serie, uno detrás del otro, se apagarían los dos.",
  interruptor: "El interruptor va en el camino de la corriente de lo que controla: apagado, corta ese camino.",
  resistencia: "La resistencia frena la corriente del LED. Sin ella, o con una muy pequeña, le llega demasiada.",
  girar: "El LED y el diodo dejan pasar la corriente en un solo sentido: al revés la bloquean y el LED no enciende. El capacitor tiene pata + y pata −. Girar cambia el sentido.",
  capacitor: "Con pila, el capacitor se carga. Sin pila, entrega la carga a lo que va de una de sus patas a la otra.",
  diodo: "El diodo deja pasar la corriente en un solo sentido: la carga del capacitor no puede volver hacia los focos.",
  fusible: "El fusible se funde si pasa demasiada corriente y corta solo el camino en el que está. Debe aguantar más que la corriente normal del motor, pero no tanto que no proteja.",
  corto: "Un camino de + a − sin foco, LED, resistencia ni motor deja pasar muchísima corriente: es un corto.",
  sitio: "Dos piezas en las mismas dos filas, una junto a la otra, quedan unidas igual que con cables: así usas menos filas.",
};

/** Renglón del dibujo: piezas en fila entre las barras; `on` = pasa corriente; `x` = camino cortado (fundido o bloqueado). */
type Renglon = { piezas: string[]; on?: boolean; x?: boolean };
/** `antes`: pieza común a todos los renglones, entre la barra + y donde se separan (el interruptor de los dos focos). */
const DIBUJO: Record<Idea, { antes?: string; r: Renglon[] }> = {
  fila: { r: [] }, sitio: { r: [] },
  // camino e interruptor, como el nivel 1 (dos focos en paralelo): «INT FOCO» en un solo renglón se leía como «ponlos en serie» (14-dic)
  camino: { r: [{ piezas: ["FOCO"], on: true }] },
  paralelo: { antes: "INT", r: [{ piezas: ["FOCO"], x: true }, { piezas: ["FOCO"], on: true }] },
  interruptor: { antes: "INT", r: [{ piezas: ["FOCO"], on: true }, { piezas: ["FOCO"], on: true }] },
  resistencia: { r: [{ piezas: ["R", "LED"], on: true }] },
  girar: { r: [{ piezas: ["+ LED -"], on: true }, { piezas: ["- LED +"], x: true }] },
  capacitor: { r: [{ piezas: ["CAP"], on: true }, { piezas: ["R", "LED"], on: true }] },
  diodo: { r: [{ piezas: ["FOCO", "FOCO"], x: true }, { piezas: ["DIODO", "R", "LED"], on: true }] },
  fusible: { r: [{ piezas: ["FUSIBLE", "MOTOR"], x: true }, { piezas: ["FOCO"], on: true }] },
  corto: { r: [{ piezas: [], on: true }] },
};

/** Dibujo de la idea centrado en (cx, y) (arriba), de 300 × `altoIdea` px; se anima solo hasta que se destruye. */
export const altoIdea = (i: Idea) => (DIBUJO[i].r.length ? DIBUJO[i].r.length * 34 + 14 : 56);
export function dibujarIdea(s: Phaser.Scene, cx: number, y: number, idea: Idea): Phaser.GameObjects.Container {
  const c = s.add.container(cx, y), g = s.add.graphics(), puntos = s.add.graphics(), cajas = s.add.graphics(), { antes, r: R } = DIBUJO[idea], A = 130;
  c.add([g, puntos, cajas]); // los puntos de la corriente pasan por debajo de las piezas (antes las tapaban)
  const tramos: [number, number, number, number][] = [];
  /** Pieza: caja con su nombre (encima de los puntos); devuelve su ancho. */
  const pieza = (t: string, x: number, ry: number) => {
    const lt = letras(s, x, ry, t, 1, PALETA.noche).setOrigin(0.5), w = lt.width + 10;
    cajas.fillStyle(PALETA.marfil).fillRect(x - w / 2, ry - 9, w, 18).lineStyle(2, PALETA.noche).strokeRect(x - w / 2, ry - 9, w, 18);
    c.add(lt);
    return w;
  };
  if (idea === "fila" || idea === "sitio") { // una fila de 5 agujeros (o dos filas con dos piezas lado a lado)
    const filas = idea === "fila" ? [20] : [12, 44];
    for (const fy of filas) {
      g.fillStyle(0xe2d6b4).fillRoundedRect(-80, fy - 12, 160, 24, 6).fillStyle(0xc9bb93).fillRect(-64, fy - 1, 128, 3);
      for (let k = 0; k < 5; k++) g.fillStyle(0x5a5444).fillRect(-64 + 32 * k - 5, fy - 5, 10, 10);
      tramos.push([-64, fy + 1, 64, fy + 1]);
    }
    if (idea === "fila") cajas.fillStyle(PALETA.coral).fillCircle(-64, 20, 6).fillStyle(0x4cc764).fillCircle(64, 20, 6); // una pata y la punta de un cable
    else for (const x of [-32, 0]) cajas.lineStyle(3, 0xb8c0d0).lineBetween(x, 12, x, 44).fillStyle(x ? 0x2f5fd0 : PALETA.ambar).fillRect(x - 7, 20, 14, 16);
  } else {
    const alto = R.length * 34, bus = antes ? -A + 66 : -A, medio = alto / 2;
    g.fillStyle(PALETA.coral).fillRect(-A - 6, 0, 6, alto).fillStyle(PALETA.azul).fillRect(A, 0, 6, alto);
    c.add([letras(s, -A - 3, alto + 3, "+", 1.5, PALETA.coral).setOrigin(0.5, 0), letras(s, A + 3, alto + 3, "-", 1.5, PALETA.azul).setOrigin(0.5, 0)]);
    if (antes) { // tramo común: + → pieza común → donde se separan los caminos
      g.lineStyle(3, 0xd8dee9).lineBetween(-A, medio, bus, medio).lineBetween(bus, 17, bus, 17 + (R.length - 1) * 34);
      pieza(antes, (-A + bus) / 2, medio);
      if (R.some((r) => r.on)) tramos.push([-A, medio, bus, medio]);
    }
    R.forEach((r, i) => {
      const ry = 17 + i * 34, cajasX: [number, number][] = [];
      g.lineStyle(3, r.on ? 0xd8dee9 : 0x6d7385).lineBetween(bus, ry, A, ry);
      r.piezas.forEach((t, k) => { const x = bus + ((k + 1) * (A - bus)) / (r.piezas.length + 1), w = pieza(t, x, ry); cajasX.push([x - w / 2, x + w / 2]); });
      if (r.x) { // la cruz del camino cortado, donde no tape ninguna pieza
        const x = [(bus + A) / 2, A - 22, bus + 22].find((x0) => cajasX.every(([a, b]) => x0 + 14 < a || x0 - 14 > b)) ?? A - 22;
        cajas.lineStyle(4, PALETA.coral).lineBetween(x - 12, ry - 11, x + 12, ry + 11).lineBetween(x - 12, ry + 11, x + 12, ry - 11);
      }
      if (r.on) tramos.push([bus, ry, A, ry]);
    });
  }
  let fase = 0;
  const ev = s.time.addEvent({ delay: 90, loop: true, callback: () => {
    puntos.clear(); fase = (fase + (idea === "corto" ? 10 : 4)) % 24;
    for (const [x1, y1, x2] of tramos) for (let x = x1 + fase; x < x2; x += 24) puntos.fillStyle(PALETA.noche).fillCircle(x, y1, 4).fillStyle(0xffe14a).fillCircle(x, y1, 2.5);
  } });
  c.once("destroy", () => ev.remove());
  return c;
}
