/**
 * Lupa de una resistencia: agranda sus cuatro bandas y nada más (28-nov, «solo ver los colores»), como en una pieza real.
 * El valor lo saca el jugador con la tabla de colores. Debajo va el nombre de cada color (para no depender solo de verlo). Lógica pura.
 */
import { bandas, colorDe } from "./colores";

export interface Banda { nombre: string; hex: number }

export const bandasLupa = (ohms: number): Banda[] => bandas(ohms).map((nombre): Banda => ({ nombre, hex: colorDe(nombre).hex }));
