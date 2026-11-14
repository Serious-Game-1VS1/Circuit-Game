/**
 * Pestañas de zona del Taller, sin Phaser. Solo salen las zonas que el pod trae (todas dañadas) y solo si son 2 o más;
 * cada una se nombra por su MECÁNICA (LED, Luces, Motor, Fusible…) y no por el nombre fijo de la zona (Radar, Turbina…),
 * porque el árbitro pone ese nombre según el número de zona y una «Turbina» podía ser un LED.
 */
import type { Familia, PodView, ZonaView } from "../../spike/src/protocol";
import { spriteCarga } from "./sprites";

/** Nombre corto (cabe en una pestaña de 84 px) de la mecánica de cada zona. */
export const NOMBRE_MECANICA: Record<Familia, string> = {
  led: "LED", cabina: "2 LED", luces: "Luces", interruptor: "Motor", fusible: "Fusible", perilla: "Perilla", invertido: "Polaridad", abierto: "Corte",
  combinar: "Combinar", divisor: "Divisor", protegido: "Diodo", cadena: "Cadena", fusible3: "Fusible", placa3: "Placa",
  diagnostico: "Diagnóst.", // rótulo provisional («Diagnóstico» no cabe en 84 px)
};

/** Letra que distingue zonas de la misma mecánica (sin números: «LED 1 / LED 2» se leía como orden o cantidad). */
const letra = (k: number) => "ABCD"[k] ?? "";
/** Nombre de la zona en pestañas, objetivo y avisos: su mecánica, con A/B si el pod tiene dos de la misma («Cadena A», «Cadena B»). */
export function nombreZona(pod: PodView, z: ZonaView): string {
  const n = NOMBRE_MECANICA[z.circuito], iguales = pod.zonas.filter((x) => NOMBRE_MECANICA[x.circuito] === n).sort((a, b) => a.zona - b.zona);
  return iguales.length > 1 ? `${n} ${letra(iguales.indexOf(z))}` : n;
}

export type EstadoPestana = "activa" | "inactiva" | "alerta" | "reparada";
export interface Pestana { zona: number; texto: string; /** Ícono de la pieza de la zona; "" = sin ícono. */ sprite: string; estado: EstadoPestana; /** Reparada: lleva la marca ✓ aunque sea la abierta. */ reparada: boolean }

/**
 * `neutro` («sin pista», sabotaje): sin ícono ni nombre de mecánica ni estados (la abierta, activa), para no dar pistas.
 * Con una sola zona devuelve [] (no hay a dónde navegar).
 */
export function pestanasZonas(pod: PodView, actual: number, neutro = false): Pestana[] {
  if (pod.zonas.length < 2) return [];
  return [...pod.zonas].sort((a, b) => a.zona - b.zona).map((z, k) => ({
    zona: z.zona,
    texto: neutro ? `Zona ${letra(k)}` : nombreZona(pod, z),
    sprite: neutro ? "" : spriteCarga(z.circuito, 2, z.fija),
    reparada: !neutro && z.reparada,
    estado: neutro ? (z.zona === actual ? "activa" : "inactiva") : z.zona === actual ? "activa" : z.reparada ? "reparada" : "alerta",
  }));
}
