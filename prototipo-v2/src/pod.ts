/** Lógica pura del pod: estado de reparación derivado de lo respondido, y preferencias guardadas. Sin DOM. */
import type { EstadoZona } from "./arte/sprites";
import type { Almacen } from "./evaluacion";
import { faseCompleta, type FaseLogica } from "./fases";

export const CLAVE_POD = "lab.pod.v1";
export const CLAVE_FRANJA = "lab.franja.plegada";
export const NUM_VARIANTES = 3;

export interface EstadoPodJuego {
  retosHechos: number;
  retosTotal: number;
  /** Posición del pod en la pista, 0–1: retos completados / retos totales (en cualquier orden). */
  progreso: number;
  /** Posición (0–1) de cada hito: el final de los retos de cada fase. */
  hitos: number[];
  /** Una zona pasa a «reparada» solo cuando su fase está cerrada (retos y trivia). */
  zonas: EstadoZona[];
}

/** `hechos` sale de los eventos guardados (registro.completados()); no se guarda nada aparte. Ignora ids desconocidos. */
export function estadoPod(fases: readonly FaseLogica[], hechos: ReadonlySet<string>): EstadoPodJuego {
  const retosTotal = fases.reduce((n, f) => n + f.retos.length, 0);
  let acumulado = 0;
  const hitos = fases.map((f) => { acumulado += f.retos.length; return retosTotal ? acumulado / retosTotal : 0; });
  const retosHechos = fases.reduce((n, f) => n + f.retos.filter((r) => hechos.has(r.id)).length, 0);
  return {
    retosHechos, retosTotal, hitos,
    progreso: retosTotal ? retosHechos / retosTotal : 0,
    zonas: fases.map((f): EstadoZona => (faseCompleta(f, hechos) ? "reparada" : "danada")),
  };
}

const ZONAS_TXT = [["luces y diodos", "reparados", "dañados"], ["batería", "reparada", "dañada"], ["resistencia y placa", "reparada", "dañada"]] as const;

/** Texto accesible del estado; no revela respuestas, solo avance. */
export function descripcionPod(e: EstadoPodJuego): string {
  const zonas = e.zonas.map((z, i) => `${ZONAS_TXT[i]![0]} ${z === "reparada" ? ZONAS_TXT[i]![1] : ZONAS_TXT[i]![2]}`).join(", ");
  return `Reparación del pod: ${zonas}. Retos completados: ${e.retosHechos} de ${e.retosTotal}.`;
}

// ---------- preferencias (el almacenamiento puede faltar o fallar) ----------
export function leerVariante(a?: Almacen): number | null {
  try {
    const crudo = a?.getItem(CLAVE_POD);
    const n = Number(crudo);
    return crudo && Number.isInteger(n) && n >= 0 && n < NUM_VARIANTES ? n : null;
  } catch { return null; }
}
export function guardarVariante(a: Almacen | undefined, v: number) {
  try { a?.setItem(CLAVE_POD, String(v)); } catch { /* sin almacenamiento */ }
}
export function leerPlegada(a?: Almacen): boolean {
  try { return a?.getItem(CLAVE_FRANJA) === "1"; } catch { return false; }
}
export function guardarPlegada(a: Almacen | undefined, plegada: boolean) {
  try { a?.setItem(CLAVE_FRANJA, plegada ? "1" : "0"); } catch { /* sin almacenamiento */ }
}
