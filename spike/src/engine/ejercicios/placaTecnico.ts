/**
 * Mecánica «placa», modo TÉCNICO (boceto aprobado propuestas/BOCETO-PLACA-TECNICO.html; contrato handoff/tecnico-contrato.md): entre Novato y Experto.
 * Las zonas, los cables fijos y los puentes del Novato (el motor aplica `conFijos`, como en Aprendiz) y la tormenta al cierre del nivel 3, pero sin
 * guía de pasos; los valores salen del sorteo validado del Experto (`sortearExperto(rnd, true)`: pila, focos, motor, 3-4 R y 3 fusibles por partida,
 * iguales para los dos rivales), con un solo fusible que aguanta al motor y protege. Las gavetas crecen por nivel (TIPOS_NIVEL_TECNICO) con piezas de más.
 * Juicio: el del Experto SIN la regla del fusible menor (`revisarExperto(…, [])`). Jugada: la de la placa, `<codificar(m)>!<cerrados>`; `EjPlaca` con `modo: "tecnico"`.
 */
import { codificar, conFijos, nominal, R_MAX_W, tipoDe, valorDe, veredictoNave, ZONAS_NAVE, type PlantillaNave } from "../placa3.js";
import { referencia, revisarExperto, type SorteoExperto } from "../experto.js";
import type { Veredicto } from "./comun.js";
import { INCIDENTES_NIVEL, leerPlaca, PLANTILLA_INCIDENTE, PLANTILLA_NIVEL, type EjPlaca, type EjPlacaVisto } from "./placa.js";

/**
 * 180 s por nivel: 45 s más que Novato (135 s) para leer las fichas y hacer la cuenta sin pasos que guíen, y 30 s menos que Experto (210 s), que además
 * cablea la placa entera (~15 s) y paga sus pistas (30 s); aquí los cables fijos y los puentes ya están y las pistas son gratis.
 */
export const LIMITE_PLACA_TECNICO_MS: readonly [number, number, number] = [180_000, 180_000, 180_000];
/** Bot del cliente: más lento y torpe que en Novato, como los otros Técnicos. */
export const BOT_PLACA_TECNICO = 1.3;
/** Tipos de pieza en las gavetas de cada nivel: lo del nivel y lo de antes, con todas las R y fusibles del sorteo (algunos sobran). */
export const TIPOS_NIVEL_TECNICO = ["FS", "FSRLCD", "FSRLCDMU"] as const;

const zonasDe = (p: PlantillaNave) => ZONAS_NAVE[p] ?? 3;

/** Nivel `nivel` de una partida Técnica (el sorteo `x` es uno por partida). `base`: el nivel anterior resuelto, con los cables fijos de este nivel. */
export function sortearPlacaTecnico(x: SorteoExperto, nivel: number): EjPlaca {
  const n = Math.max(0, Math.min(2, Math.trunc(nivel))), p = PLANTILLA_NIVEL[n]!, z = zonasDe(p);
  const base = n === 0 ? "|" : codificar(conFijos(referencia(PLANTILLA_NIVEL[n - 1]!, x.ids), z));
  const opciones = x.opciones.filter((o) => TIPOS_NIVEL_TECNICO[n]!.includes(tipoDe(o)));
  return { tipo: "placa", nivel: n, modo: "tecnico", incidentes: [...INCIDENTES_NIVEL[n]!], base, plantilla: p, volts: x.volts, opciones, solucion: codificar(conFijos(referencia(p, x.ids), z)), trampas: [] };
}

export function evaluarPlacaTecnico(e: EjPlacaVisto, jugada: string): Veredicto | null {
  const j = leerPlaca(e, jugada);
  if (!j) return null;
  if (j.m.piezas.some((x) => tipoDe(x.id) === "S" && !j.cerrados.includes(x.id))) return "mal"; // interruptor abierto: la cabina a oscuras
  const m = conFijos(j.m, zonasDe(e.plantilla as PlantillaNave));
  for (const inc of e.incidentes) { const v = veredictoNave(revisarExperto(PLANTILLA_INCIDENTE[inc], m, e.volts, []).falla); if (v !== "correcto") return v; }
  return "correcto";
}

const coma = (n: number, d: number) => n.toFixed(d).replace(".", ",");
/** Lo que la idea (2.ª pista) añade en Técnico: en el apagón ninguna pista decía DÓNDE va el capacitor (las pruebas: un diseño razonable falló). */
export const ideaPlacaTecnico = (p: PlantillaNave): string =>
  p === "nave2" ? " En el apagón, el capacitor va en paralelo con toda la rama de la luz de emergencia (resistencia y LED), detrás del diodo."
    : p === "nave3" ? " El fusible debe aguantar más que la corriente normal del motor, pero no tanto que no proteja: mira su ficha." : "";
/** Ayuda al tocar el puente fijo de la zona `z` (Técnico ya no lo marca con «< PUENTE» y «Ahí no se puede» atascaba). */
export const puenteTecnico = (z: 1 | 2): string => `Ese puente se cambia por ${z === 1 ? "el diodo" : "el fusible"}: ponlo en esas mismas dos filas y el puente se quita solo.`;
/** 3.ª pista (la pantalla da antes lo que falla y la idea): la cuenta con las cifras de la partida, sin decir qué pieza elegir. La potencia de la R solo se nombra aquí. */
export function cuentaPlacaTecnico(p: PlantillaNave, v: number, opciones: readonly string[]): string {
  const de = (t: string) => opciones.find((o) => tipoDe(o) === t) ?? "";
  if (p === "nave1") return `La cuenta: los focos son de ${nominal(de("F"))?.v ?? v} V y la pila da ${v} V. Cada foco necesita los ${v} V enteros: si van uno detrás del otro, cada uno recibe la mitad y, si uno se funde, el otro se apaga.`;
  // sin «R = V ÷ 0,015»: esa división daba la pieza hecha; el alumno prueba cada R de la gaveta con el criterio
  if (p === "nave2") return `La cuenta: a la resistencia le quedan ${v} − 2 (LED) − 0,7 (diodo) = ${coma(v - 2.7, 1)} V. Para cada resistencia de la gaveta, I = ${coma(v - 2.7, 1)} V ÷ R: sirve si deja al LED entre 10 y 20 mA y si P = V × I no pasa de ${coma(R_MAX_W, 2)} W.`;
  return `La cuenta: el motor gasta ${coma(nominal(de("M"))?.a ?? 0.2, 2)} A (su ficha). Un fusible que aguanta menos se funde con la nave normal; uno que aguanta más deja pasar el motor y se funde solo con el corto, si está en el camino del motor.`;
}

/** Para el bot: el circuito del nivel con cada resistencia y cada fusible de la gaveta (aprueban solo los buenos) y la placa vacía (falla). */
export function candidatosPlacaTecnico(e: EjPlacaVisto): string[] {
  const p = e.plantilla as PlantillaNave, de = (t: string) => e.opciones.filter((o) => tipoDe(o) === t), cerrados = de("S").join(",");
  const [f1, f2] = de("F").sort(), m = de("M")[0] ?? "M:motor:1", Rs = de("R").map((o) => Number(valorDe(o))), Us = de("U");
  const jugadas = (Rs.length ? Rs : [470]).flatMap((r) => (Us.length ? Us : ["U:0.5:1"]).map((u) => `${codificar(conFijos(referencia(p, { f1: f1!, f2: f2!, m, r, u }), zonasDe(p)))}!${cerrados}`));
  return [...new Set(jugadas), "|"];
}
