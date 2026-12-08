/**
 * Sorteo de la partida (protocolo 5): UNA mecánica con sus 3 niveles seguidos (pod 1 = nivel 0, pod 2 = nivel 1, pod 3 = nivel 2).
 * El rival juega los mismos pods (`podsB = pods` en el árbitro). Sin variación de valores, como los bocetos (la placa también es fija: la nave).
 */
import { candidatos, evaluarEjercicio, NIVELES_PARTIDA, visto, type Ejercicio, type Mecanica } from "./ejercicios/index.js";
import { sortearCompuerta } from "./ejercicios/compuerta.js";
import { sortearPlaca } from "./ejercicios/placa.js";
import { sortearReparacion } from "./ejercicios/reparacion.js";
import { sortearVoltaje } from "./ejercicios/voltaje.js";
import { mulberry32, ZONAS, type Pod } from "./generador.js";

type Rnd = () => number;
export function sorteaEjercicio(rnd: Rnd, mecanica: Mecanica, nivel: number): Ejercicio {
  switch (mecanica) {
    case "compuerta": return sortearCompuerta(rnd, nivel);
    case "reparacion": return sortearReparacion(rnd, nivel);
    case "voltaje": return sortearVoltaje(rnd, nivel);
    case "placa": return sortearPlaca(rnd, nivel);
  }
}

/** Batería que muestra el HUD de cada pod. */
const voltsDe = (e: Ejercicio): number => (e.tipo === "placa" ? e.volts : e.tipo === "voltaje" ? [6, 4.5, 9][e.nivel]! : 5);

export function generarPartida(semilla: number, mecanica: Mecanica): Pod[] {
  const rnd = mulberry32((semilla ^ 0x1f83d9ab) >>> 0);
  return Array.from({ length: NIVELES_PARTIDA }, (_, i) => {
    const ej = sorteaEjercicio(rnd, mecanica, i), zona = i % 4;
    const jugadas = candidatos(visto(ej));
    const solucion = jugadas.find((p) => evaluarEjercicio(ej, p) === "correcto") ?? jugadas[0]!;
    return { numero: i + 1, zonas: [{ zona, nombre: ZONAS[zona]!, circuito: mecanica, volts: voltsDe(ej), opciones: [], solucion, ej }] };
  });
}
