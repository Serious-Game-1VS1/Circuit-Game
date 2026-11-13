/**
 * Ayuda por niveles de Chispa cuando fallas seguido en la MISMA zona (pedido del tutor, 11-nov), sin Phaser.
 * 2 fallos: pista general según el tipo de error del veredicto. 4 fallos: qué herramienta usar o qué mirar.
 * Nunca dice la pieza ni el valor correctos. Solo en práctica y JUGAR SOLO: ni en el duelo en línea ni en los tutoriales.
 */
import type { Familia as Circuito } from "../../spike/src/protocol"; // Familia: incluye «diagnostico»
import type { Vista } from "./vista";
import type { Objetivo } from "./tutorial";

export type Fallo = "poco" | "demasiado" | "quema" | "corto" | "polaridad" | "noPasa" | "mal";

/** Racha de fallos seguidos: una sola zona («pod-zona») a la vez; fallar en otra o cambiar de zona/pod la reinicia. */
export interface Racha { clave: string; n: number }
export const SIN_RACHA: Racha = { clave: "", n: 0 };

/** Tipo de error a partir de la Vista del veredicto (null = correcto). */
export function tipoFallo(c: Circuito, v: Vista): Fallo | null {
  if (v.cortocircuito) return "corto";
  if (v.quemado) return "quema";
  if (v.aguja === "correcto") return null;
  if (v.aguja === "demasiado") return "demasiado";
  if (c === "invertido") return "polaridad";
  if (c === "abierto" || c === "cadena") return "noPasa";
  if (c === "luces" || c === "interruptor" || (c === "placa3" && v.mensaje.startsWith("Mal conectado"))) return "mal";
  return "poco";
}

/** Suma un veredicto a la racha: el acierto la borra; un fallo en otra zona empieza de 1. */
export const anotar = (r: Racha, clave: string, fallo: boolean): Racha =>
  !fallo ? SIN_RACHA : r.clave === clave ? { clave, n: r.n + 1 } : { clave, n: 1 };

const esFusible = (c: Circuito) => c === "fusible" || c === "fusible3";

/** Pista general (nivel 2), ≤ 8 palabras. */
export function pistaGeneral(c: Circuito, f: Fallo): string {
  if (c === "diagnostico") return "Pista: mide en cada tramo."; // nunca la pieza
  switch (f) {
    case "poco": return esFusible(c) ? "Pista: ese fusible corta sin falla." : c === "divisor" ? "Pista: llega poca tensión. Prueba otra pieza." : "Pista: va muy poca corriente. Prueba otra pieza.";
    case "demasiado": return esFusible(c) ? "Pista: ese fusible aguanta demasiado." : c === "divisor" ? "Pista: llega mucha tensión. Prueba otra pieza." : "Pista: pasa demasiada corriente. Prueba otra pieza.";
    case "quema": return esFusible(c) ? "Pista: el fusible no cortó a tiempo." : "Pista: se quemó por exceso de corriente.";
    case "corto": return "Pista: hay un atajo. Revisa los cables.";
    case "polaridad": return "Pista: fíjate hacia dónde mira el LED.";
    case "noPasa": return "Pista: algo no deja pasar la corriente.";
    case "mal": return "Pista: revisa cómo van los cables.";
  }
}

/** Herramienta (nivel 4): qué señala Chispa (el botón de Tensión o de Continuidad, o el rótulo del fusible) y qué dice. */
export function pistaHerramienta(c: Circuito): { texto: string; obj: Objetivo; cont: boolean } {
  if (c === "cadena") return { texto: "Mide cada pieza con continuidad.", obj: "tension", cont: true };
  if (c === "diagnostico") return { texto: "Usa el multímetro antes de marcar.", obj: "tension", cont: false };
  if (c === "abierto") return { texto: "Busca el corte con continuidad.", obj: "tension", cont: true };
  if (esFusible(c)) return { texto: "Compara el consumo con el fusible.", obj: "circuito", cont: false }; // el rótulo Normal/Falla está en el circuito
  return { texto: "Mide tensión y compara con lo esperado.", obj: "tension", cont: false };
}

export type Ayuda = { nivel: 2; texto: string } | { nivel: 4; texto: string; obj: Objetivo; cont: boolean };

/** Lo que toca tras el n-ésimo fallo seguido: una vez en 2 y otra en 4; luego solo la cara de Chispa (null). */
export function ayudaTras(n: number, c: Circuito, f: Fallo, modo: { enLinea: boolean; tutorial: boolean }): Ayuda | null {
  if (modo.enLinea || modo.tutorial) return null; // contra un humano sería ventaja; el tutorial ya guía
  if (n === 2) return { nivel: 2, texto: pistaGeneral(c, f) };
  if (n === 4) return { nivel: 4, ...pistaHerramienta(c) };
  return null;
}
