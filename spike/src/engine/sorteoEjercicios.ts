/**
 * Sorteo de la partida (protocolo 5): UNA mecánica con sus 3 niveles seguidos (pod 1 = nivel 0, pod 2 = nivel 1, pod 3 = nivel 2).
 * El rival juega los mismos pods (`podsB = pods` en el árbitro). Sin variación de valores, como los bocetos (la placa también es fija: la nave).
 */
import { candidatos, evaluarEjercicio, modoPartida, NIVELES_PARTIDA, visto, type Ejercicio, type Mecanica, type ModoPartida } from "./ejercicios/index.js";
import { sortearCompuerta } from "./ejercicios/compuerta.js";
import { sortearPlaca, sortearPlacaExperto } from "./ejercicios/placa.js";
import { sortearPlacaTecnico } from "./ejercicios/placaTecnico.js";
import { sortearExperto } from "./experto.js";
import { sortearReparacion } from "./ejercicios/reparacion.js";
import { sortearVoltaje } from "./ejercicios/voltaje.js";
import { sortearVoltajeTecnico } from "./ejercicios/voltajeTecnico.js";
import { sortearReparacionTecnico } from "./ejercicios/reparacionTecnico.js";
import { sortearCompuertaTecnico } from "./ejercicios/compuertaTecnico.js";
import { sortearCompuertaMaestro } from "./ejercicios/compuertaMaestro.js";
import { mulberry32, ZONAS, type Pod } from "./generador.js";

type Rnd = () => number;
export function sorteaEjercicio(rnd: Rnd, mecanica: Mecanica, nivel: number, modo: ModoPartida = "aprendiz"): Ejercicio {
  const tecnico = modo === "tecnico";
  switch (mecanica) {
    case "compuerta": return modo === "maestro" ? sortearCompuertaMaestro(rnd, nivel) : tecnico ? sortearCompuertaTecnico(rnd, nivel) : sortearCompuerta(rnd, nivel);
    case "reparacion": return tecnico ? sortearReparacionTecnico(rnd, nivel) : sortearReparacion(rnd, nivel);
    case "voltaje": return tecnico ? sortearVoltajeTecnico(rnd, nivel) : sortearVoltaje(rnd, nivel);
    case "placa": return sortearPlaca(rnd, nivel);
  }
}

/** Batería que muestra el HUD de cada pod. */
const voltsDe = (e: Ejercicio): number => ("volts" in e ? e.volts : e.tipo === "voltaje" ? [6, 4.5, 9][e.nivel]! : 5);

/**
 * `modo` "experto" solo cambia la placa: un sorteo de valores por partida, el mismo en los 3 niveles (y para los dos rivales).
 * "tecnico" (voltaje, reparacion y compuerta): cada nivel recibe un `rnd` NUEVO e igual (misma semilla), para que el módulo sortee la partida entera y se quede
 * con su nivel (cifras coherentes entre niveles); iguales para los dos rivales. "maestro" (solo compuerta) igual: el N1 sortea su avería. Un modo que no existe en la mecánica es Novato.
 * La placa "tecnico" usa el sorteo por partida del Experto (con un solo fusible válido) dentro de las zonas del Novato (placaTecnico.ts).
 */
export function generarPartida(semilla: number, mecanica: Mecanica, modo: ModoPartida = "aprendiz"): Pod[] {
  const rnd = mulberry32((semilla ^ 0x1f83d9ab) >>> 0), m = modoPartida(mecanica, modo);
  const placaTec = m === "tecnico" && mecanica === "placa", experto = m === "experto" || placaTec ? sortearExperto(rnd, placaTec) : null;
  return Array.from({ length: NIVELES_PARTIDA }, (_, i) => {
    const ej = experto ? (placaTec ? sortearPlacaTecnico : sortearPlacaExperto)(experto, i) : sorteaEjercicio(m === "tecnico" || m === "maestro" ? mulberry32((semilla ^ 0x7ec41c0) >>> 0) : rnd, mecanica, i, m), zona = i % 4;
    // Experto y placa Técnico: la referencia del sorteo (probar todos los candidatos costaría ~0,3 s por sala; el test comprueba que aprueba)
    const jugadas = ej.tipo === "placa" && ej.modo ? [`${ej.solucion}!${ej.opciones.filter((o) => o[0] === "S").join(",")}`] : candidatos(visto(ej));
    const solucion = jugadas.find((p) => evaluarEjercicio(ej, p) === "correcto") ?? jugadas[0]!;
    return { numero: i + 1, zonas: [{ zona, nombre: ZONAS[zona]!, circuito: mecanica, volts: voltsDe(ej), opciones: [], solucion, ej }] };
  });
}
