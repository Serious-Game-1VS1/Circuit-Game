/**
 * Sorteo de la partida (protocolo 4): 5 pods, un ejercicio de cada mecánica, siempre en el mismo orden pedagógico
 * (reparar, medir, voltaje, armar, freno). El rival recibe la misma ruta con otros valores.
 */
import { candidatos, evaluarEjercicio, visto, type Ejercicio, type FamiliaEjercicio } from "./ejercicios/index.js";
import { sortearArmar } from "./ejercicios/armar.js";
import { sortearFreno } from "./ejercicios/freno.js";
import { sortearMedir } from "./ejercicios/medir.js";
import { sortearReparar } from "./ejercicios/reparar.js";
import { sortearVoltaje } from "./ejercicios/voltaje.js";
import { mulberry32, ZONAS, type Perfil, type Pod } from "./generador.js";

type Paso = readonly [FamiliaEjercicio, number];
const ORDEN: readonly FamiliaEjercicio[] = ["reparar", "medir", "voltaje", "armar", "freno"];
const ruta = (...niveles: number[]): readonly Paso[] => ORDEN.map((t, i) => [t, niveles[i]!] as const);
export const RUTA_EJERCICIOS: Record<"1" | "2" | "3" | "mixto", readonly Paso[]> = {
  "1": ruta(0, 0, 0, 0, 0),
  "2": ruta(1, 1, 1, 1, 1),
  "3": ruta(2, 2, 2, 2, 2),
  mixto: ruta(0, 1, 1, 1, 2),
};

type Rnd = () => number;
export function sorteaEjercicio(rnd: Rnd, tipo: FamiliaEjercicio, nivel: number): Ejercicio {
  switch (tipo) {
    case "reparar": return sortearReparar(rnd, nivel);
    case "medir": return sortearMedir(rnd, nivel);
    case "voltaje": return sortearVoltaje(rnd, nivel);
    case "armar": return sortearArmar(rnd, nivel);
    case "freno": return sortearFreno(rnd, nivel);
  }
}

export function generarEjercicios(semilla: number, nivel: Perfil, rival = false): Pod[] {
  const rnd = mulberry32((semilla ^ (rival ? 0x6a09e667 : 0x1f83d9ab)) >>> 0);
  return RUTA_EJERCICIOS[String(nivel) as keyof typeof RUTA_EJERCICIOS].map(([tipo, sub], i) => {
    const ej = sorteaEjercicio(rnd, tipo, sub), zona = i % 4;
    const jugadas = candidatos(visto(ej));
    const solucion = jugadas.find((p) => evaluarEjercicio(ej, p) === "correcto") ?? jugadas[0]!;
    const volts = "v" in ej ? ej.v : tipo === "armar" || tipo === "freno" ? 5 : "vmax" in ej ? ej.vmax : 5;
    return { numero: i + 1, zonas: [{ zona, nombre: ZONAS[zona]!, circuito: tipo, volts, opciones: [], solucion, ej }] };
  });
}
