/** Botón, capa modal y tabla de colores: lo que comparten la Ruta y la partida. */
import * as Phaser from "phaser";
import { letras, marco, resistenciaBandas, toque } from "./arte";
import { sonar } from "./audio";
import { bandas, colorDe } from "./colores";
import { ALTO_MIN } from "./menuTactil";
import { PALETA } from "./paleta";

export function boton(s: Phaser.Scene, x: number, y: number, w: number, t: string, fn: () => void, primario = true, h = 44, k = 2) {
  const m = marco(s, x, y, primario ? "boton_primario" : "boton_secundario", w, h, 3);
  const l = letras(s, x, y, t, k, primario ? PALETA.noche : PALETA.marfil).setOrigin(0.5).setMaxWidth(w - 14).setCenterAlign();
  const z = toque(s, x, y, w, h, () => { sonar("clic"); fn(); });
  const todo = [m, l, z];
  return {
    m, l, z, todo,
    ver: (si: boolean) => { m.setVisible(si); l.setVisible(si); z.setVisible(si); z.input!.enabled = si; },
    quitar: () => todo.forEach((o) => o.destroy()),
  };
}

/** Capa sobre la pantalla: oscurece y se traga los toques. `pinta` dibuja dentro (lo que devuelve se destruye al cerrar). */
export function capa(s: Phaser.Scene, pinta: (cerrar: () => void) => Phaser.GameObjects.GameObject[], alCerrar: () => void = () => {}) {
  const fondo = s.add.rectangle(180, 320, 360, 640, PALETA.noche, 0.97).setInteractive();
  const c = s.add.container(0, 0, [fondo]).setDepth(2000);
  const cerrar = () => { if (!c.active) return; c.destroy(); alCerrar(); };
  c.add(pinta(cerrar));
  return { cerrar };
}

/** Texto largo en una tarjeta con un botón para cerrarla. */
export const tarjetaTexto = (s: Phaser.Scene, titulo: string, texto: string, alCerrar: () => void) => capa(s, (cerrar) => {
  const t = letras(s, 180, 0, texto, 2, PALETA.marfil).setOrigin(0.5, 0).setMaxWidth(312).setCenterAlign();
  const alto = t.height + 120, y = Math.max(20, 300 - alto / 2);
  const m = marco(s, 180, y + alto / 2, "panel_oscuro", 346, alto, 2);
  const h = letras(s, 180, y + 16, titulo, 2, PALETA.ambar).setOrigin(0.5, 0);
  t.setY(y + 44);
  return [m, h, t, ...boton(s, 180, y + alto - 36, 220, "ENTENDIDO", cerrar).todo];
}, alCerrar);

/** [color, cifra, multiplicador, tolerancia]; '' = ese color no se usa en esa columna. */
export const TABLA: readonly (readonly [string, string, string, string])[] = [
  ["negro", "0", "x1", ""], ["marrón", "1", "x10", "1%"], ["rojo", "2", "x100", "2%"], ["naranja", "3", "x1k", ""], ["amarillo", "4", "x10k", ""],
  ["verde", "5", "x100k", "0,5%"], ["azul", "6", "x1M", "0,25%"], ["violeta", "7", "x10M", "0,1%"], ["gris", "8", "", "0,05%"], ["blanco", "9", "", ""],
  ["oro", "", "x0,1", "5%"], ["plata", "", "x0,01", "10%"],
];
const CLAROS = ["naranja", "amarillo", "verde", "gris", "blanco", "oro", "plata"];

/** Código de colores de las resistencias, en filas del color que nombran: cifra, multiplicador y tolerancia, con un ejemplo de 4 y otro de 5 bandas. */
export const tablaColores = (s: Phaser.Scene, alCerrar: () => void) => capa(s, (cerrar) => {
  const g = s.add.graphics();
  const o: Phaser.GameObjects.GameObject[] = [letras(s, 180, 10, "CÓDIGO DE COLORES", 2, PALETA.ambar).setOrigin(0.5, 0), g];
  const columnas = (y: number, a: string, b: string, c: string, d: string, color: number) =>
    o.push(letras(s, 16, y, a, 2, color), letras(s, 156, y, b, 2, color).setOrigin(0.5, 0), letras(s, 225, y, c, 2, color).setOrigin(0.5, 0), letras(s, 307, y, d, 2, color).setOrigin(0.5, 0));
  columnas(36, "COLOR", "CIFRA", "MULT", "TOL", PALETA.niebla);
  TABLA.forEach(([nombre, cifra, mult, tol], i) => {
    const y = 56 + i * 29;
    g.fillStyle(colorDe(nombre).hex).fillRect(8, y, 344, 27).lineStyle(1, PALETA.niebla).strokeRect(8, y, 344, 27);
    columnas(y + 6, nombre === "oro" ? "DORADO" : nombre === "plata" ? "PLATEADO" : nombre.toUpperCase(), cifra, mult, tol, CLAROS.includes(nombre) ? PALETA.noche : PALETA.marfil);
  });
  const ejemplo = (y: number, titulo: string, nombres: string[]) =>
    o.push(resistenciaBandas(s, 48, y + 12, 4, nombres), letras(s, 102, y, titulo, 2).setMaxWidth(250));
  ejemplo(418, "4 BANDAS: 470 Ω 10%\n2 cifras, ceros, tol.", bandas(470));
  ejemplo(488, "5 BANDAS: 470 Ω 1%\n3 cifras, mult., tol.", ["amarillo", "violeta", "negro", "negro", "marrón"]);
  const b = boton(s, 180, 600, 220, "CERRAR", cerrar);
  b.z.setSize(220, ALTO_MIN); // 44 px reales con el lienzo encogido
  return [...o, ...b.todo];
}, alCerrar);
