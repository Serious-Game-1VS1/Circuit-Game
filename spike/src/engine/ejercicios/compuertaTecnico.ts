/**
 * Mecánica «compuerta», modo TÉCNICO (boceto propuestas/BOCETO-COMPUERTA-TECNICO.html; contrato handoff/tecnico-contrato.md).
 * La regla no se dice: viene como tabla de verdad de 8 filas (A es el bit alto: fila i = [i&4, i&2, i&1], al revés que `casosCompuerta`).
 * N0 TABLA DE VERDAD: (A y B) o C. N1 PARO DE EMERGENCIA: (A o B) y no E, con E pulsador NC (conduce en reposo). N2 RELÉ: A y (B o C);
 * los pulsadores (5 V) mueven la bobina K, que cierra el contacto R1-R2 del circuito del motor (12 V, 400 mA).
 * Jugada: la misma forma que Novato, `c:X-Y,…` (máx. 12 cables; el modo viaja en el ejercicio, así que no choca). Bornes:
 * N0 P N A1 A2 B1 B2 C1 C2 · N1 P N A1 A2 B1 B2 E1 E2 · N2 P A1 A2 B1 B2 C1 C2 K R1 R2 P12 MOT (sin N).
 * Física: el grafo de `analizarCompuerta` con los contactos cerrados (NA pulsados y NC sueltos). En N2 la bobina se mira sin el contacto
 * (un relé que se alimenta por su propio contacto no arranca solo); si P llega a K, el contacto «R» se cierra y el motor gira si P12 llega a MOT.
 * Se quema (N2): unir 5 V y 12 V, que lleguen 12 V a la bobina, o un pulsador en el camino del motor (400 mA > 100 mA).
 * Veredicto: el de la primera fila que falla («se quema» o «mal»); «correcto» si cumple las 8. La pantalla usa `filaQueFalla` igual.
 */
import type { Rnd, Veredicto } from "./comun.js";
import { analizarCompuerta, leerCables } from "./compuerta.js";

export interface EjCompuertaTecnico { tipo: "compuerta"; modo: "tecnico"; nivel: number }
type Cables = readonly (readonly [string, string])[];

/** Datos de cada nivel del boceto: pulsadores (`nc`: los normalmente cerrados), regla, relé y textos. */
export const NIV_COMPUERTA_TECNICO = [
  // pista 2 de N0: antes era un condicional («¿Abre solo con A? …») que se leía como diagnóstico; ahora dice qué camino sobra sin dar cables
  { nom: "TABLA DE VERDAD", p: "ABC", nc: "", rele: false, regla: ([a, b, c]: boolean[]) => !!((a && b) || c), fondo: "cabina", nota: "1 = pulsado · 0 = suelto",
    sub: "La regla ya no se dice: está en la tabla.", meta: "Cumple las 8 filas de la tabla.",
    logro: "Leíste la tabla: A y B en serie, y C en paralelo con los dos: (A y B) o C.",
    aprende: "Aprendiste a pasar de la tabla al circuito: lo que hace falta a la vez va en serie; las alternativas, en paralelo.",
    pistas: ["Cada fila es una prueba (1 = pulsado). Abre si la corriente va del + a la resistencia por botones pulsados.", "A sola no abre y B sola tampoco: si una tiene camino propio a la resistencia, quítaselo. C sola sí abre.",
      // la 3.ª ya no dicta el cableado («A y B seguidos; C aparte»): explica serie y paralelo y manda a leer la tabla
      "En serie (uno tras otro) hacen falta los dos; en paralelo basta uno. Mira en la tabla cuáles van juntos."] },
  { nom: "PARO DE EMERGENCIA", p: "ABE", nc: "E", rele: false, regla: ([a, b, e]: boolean[]) => !!((a || b) && !e), fondo: "espacio", nota: "1 = pulsado · E es NC",
    // prueba de aprendizaje del 15-dic: NC y NA con todas las letras (y, al superarlo, su relación con el NO lógico)
    sub: "E es un paro normalmente cerrado (NC): deja pasar hasta que lo pulsas y entonces corta. A y B son normalmente abiertos (NA): al revés.",
    meta: "Cumple la tabla. E es NC (normalmente cerrado): corta al pulsarlo.",
    logro: "El paro NC va en serie con todo: al pulsarlo se abre y corta cualquier camino.",
    aprende: "NC (normalmente cerrado) deja pasar hasta que lo pulsas; NA (normalmente abierto), al revés. Un NC es el NO lógico: pulsado (1), no pasa (0).",
    pistas: ["E es normalmente cerrado (NC): deja pasar hasta que lo pulsas y entonces corta. Con E pulsado, siempre NO.", "Si abre con E pulsado, la corriente rodea a E. Ponle el candado a E y sigue la corriente desde el +.",
      // la 3.ª ya no dice «el paro va en serie»: dice cómo comprobar que nada lo esquiva
      "Un paro sirve si nada lo esquiva: al pulsar E se cortan todos los caminos. A y B abren cada uno solo."] },
  { nom: "RELÉ", p: "ABC", nc: "", rele: true, regla: ([a, b, c]: boolean[]) => !!(a && (b || c)), fondo: "capsula", nota: "1 = pulsado · 0 = suelto",
    sub: "El motor de la puerta pide 400 mA; un pulsador aguanta 100 mA.", meta: "Los pulsadores activan el relé; el relé, el motor.",
    logro: "Los pulsadores mueven la bobina con poca corriente; el contacto del relé lleva los 400 mA del motor.",
    aprende: "Aprendiste: el relé usa poca corriente (bobina, 5 V) para cerrar un contacto del circuito grande (motor, 12 V).",
    pistas: ["Dos circuitos separados: 5 V (pulsadores y bobina K) y 12 V (contacto y motor). K cierra el contacto.", "Un pulsador aguanta 100 mA y el motor pide 400: ningún pulsador va en 12 V. Y no unas las dos pilas.",
      // la 3.ª ya no da la regla («A siempre y, con ella, B o C»): dice cómo leerla en la tabla
      "Arma primero el lado de 12 V. En la tabla, el pulsador que vale 1 en todas las filas con SÍ va en serie."] },
] as const;
export type NivCompuertaTecnico = (typeof NIV_COMPUERTA_TECNICO)[number];
export const nivCompuertaTecnico = (nivel: number): NivCompuertaTecnico => NIV_COMPUERTA_TECNICO[Math.max(0, Math.min(2, nivel))]!;

/** Bornes del nivel (en este orden se dibujan). */
export function bornesCompuertaTecnico(nivel: number): string[] {
  const L = nivCompuertaTecnico(nivel), pul = [...L.p].flatMap((k) => [k + "1", k + "2"]);
  return L.rele ? ["P", ...pul, "K", "R1", "R2", "P12", "MOT"] : ["P", "N", ...pul];
}
/** Fila i de la tabla (0..7): A es el bit alto (000 … 111). */
export const filaTabla = (i: number): boolean[] => [!!(i & 4), !!(i & 2), !!(i & 1)];
/** Contactos cerrados con estos pulsadores pulsados: NA pulsados y NC sueltos. */
export const cerradosTecnico = (nivel: number, req: readonly boolean[]): string[] => {
  const L = nivCompuertaTecnico(nivel);
  return [...L.p].filter((k, j) => (L.nc.includes(k) ? !req[j] : req[j]));
};

export type QuemaCompuerta = { que: "fuentes" } | { que: "bobina" } | { que: "pulsador"; k: string };
/**
 * Circuito con los contactos `cerrados`: `vp`/`vm` = nodos con 5 V / 12 V, `abre` = la puerta abre (y no se quema), `bob` = bobina activa,
 * `camino` = tramos por donde corre la corriente (dibujo; ids de `analizarCompuerta`, el contacto del relé es «sR»).
 */
export function circuitoTecnico(nivel: number, cables: Cables, cerrados: readonly string[]) {
  const L = nivCompuertaTecnico(nivel);
  if (!L.rele) { const r = analizarCompuerta(cables, cerrados); return { vp: r.viva, vm: new Set<string>(), abre: r.luz, bob: false, quema: null as QuemaCompuerta | null, camino: r.camino }; }
  const bob = analizarCompuerta(cables, cerrados, "P", "K").luz, cer = bob ? [...cerrados, "R"] : cerrados;
  const c5 = analizarCompuerta(cables, cer, "P", "K"), c12 = analizarCompuerta(cables, cer, "P12", "MOT");
  const k = c12.luz ? [...L.p].find((k) => c12.camino.has("s" + k)) : undefined;
  const quema: QuemaCompuerta | null = c5.viva.has("P12") ? { que: "fuentes" } : c12.viva.has("K") ? { que: "bobina" } : k ? { que: "pulsador", k } : null;
  const camino = new Map(c12.camino);
  for (const [id, d] of c5.camino) if (!camino.has(id)) camino.set(id, d);
  return { vp: c5.viva, vm: c12.viva, abre: c12.luz && !quema, bob, quema, camino };
}

export interface FalloFila { i: number; req: boolean[]; abre: boolean; bob: boolean; quema: QuemaCompuerta | null }
/** Primera fila (0..7) que no cumple la tabla, o null si cumple las 8. */
export function filaQueFalla(nivel: number, cables: Cables): FalloFila | null {
  const L = nivCompuertaTecnico(nivel);
  for (let i = 0; i < 8; i++) {
    const req = filaTabla(i), r = circuitoTecnico(nivel, cables, cerradosTecnico(nivel, req));
    if (r.quema || r.abre !== L.regla(req)) return { i, req, abre: r.abre, bob: r.bob, quema: r.quema };
  }
  return null;
}

/** Cuenta atrás de cada nivel (ms) en 1v1 y contra el bot (la práctica no tiene). El árbitro la escala si la partida acorta el pod (`?podMs=`).
 *  +15 s sobre los 135 s de Novato por tener que leer la tabla; +45 s en el nivel 3 por cablear dos circuitos (7 cables). */
export const LIMITE_COMPUERTA_TECNICO_MS: readonly [number, number, number] = [150_000, 150_000, 180_000];
/** Cuánto más lento juega el bot este nivel que el Novato (multiplica su espera). */
export const BOT_COMPUERTA_TECNICO = 1.3;

export const leerCompuertaTecnico = (e: EjCompuertaTecnico, p: string) => leerCables(p, bornesCompuertaTecnico(e.nivel));

/** null si la jugada no tiene la forma (dato de red, sin «#n»). */
export function evaluarCompuertaTecnico(e: EjCompuertaTecnico, p: string): Veredicto | null {
  const c = leerCompuertaTecnico(e, p);
  if (!c) return null;
  const f = filaQueFalla(e.nivel, c);
  return !f ? "correcto" : f.quema ? "se quema" : "mal";
}

/** Soluciones del boceto y errores típicos: cableado de Novato, E en paralelo, pulsador en el circuito del motor, vacío. */
const CANDIDATOS = [
  ["c:P-A1,A2-B1,B2-N,P-C1,C2-N", "c:P-A1,A2-B1,B2-C1,C2-N", "c:P-A1,P-B1,P-C1,A2-N,B2-N,C2-N", "c:"],
  ["c:P-A1,P-B1,A2-E1,B2-E1,E2-N", "c:P-A1,P-B1,A2-N,B2-N,P-E1,E2-N", "c:P-A1,P-B1,A2-N,B2-N", "c:"],
  ["c:P-A1,A2-B1,A2-C1,B2-K,C2-K,P12-R1,R2-MOT", "c:P12-A1,A2-B1,A2-C1,B2-MOT,C2-MOT", "c:P-A1,A2-B1,A2-C1,B2-K,C2-K", "c:"],
] as const;
export function candidatosCompuertaTecnico(e: EjCompuertaTecnico): string[] {
  return [...CANDIDATOS[Math.max(0, Math.min(2, e.nivel))]!];
}

/** Sin azar: los 3 niveles son fijos (el reto es leer la tabla). */
export function sortearCompuertaTecnico(_rnd: Rnd, nivel: number): EjCompuertaTecnico {
  return { tipo: "compuerta", modo: "tecnico", nivel: Math.max(0, Math.min(2, Math.trunc(nivel))) };
}
