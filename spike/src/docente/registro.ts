import type { Arbiter } from "../arbiter/arbiter.js";
import type { EstadoVivo, Partida } from "./types.js";

/** Partida terminada (fin o anulada) a partir del árbitro; `sala` es el código, `inicioMs`/`finMs` el reloj de pared. */
export function partidaDe(a: Arbiter, sala: string, inicioMs: number, finMs: number): Partida {
  const o = a.outcome!;
  if (a.clases.length > 1) console.warn(`[docente] sala ${sala}: clases distintas (${a.clases.join(", ")}); la partida va sin sesion`);
  const iso = (ms: number) => new Date(ms).toISOString();
  return {
    // Revancha: cada partida de la misma sala lleva su ronda, así ningún id se repite aunque coincida el segundo.
    id: `${iso(inicioMs).slice(0, 19).replace(/[-:]/g, "")}-${sala}${a.ronda ? `-r${a.ronda}` : ""}`,
    sala, sesion: a.sesion, // código de clase de los alumnos; null sin clase o con dos distintas (nunca el de sala)
    nivel: a.nivel, mecanica: a.mecanica, ...(a.modo === "experto" && { modo: "experto" as const }), semilla: a.semilla, demo: a.demo,
    inicio: iso(inicioMs), fin: iso(finMs), fase: o.phase as "fin" | "anulada",
    ganador: o.winner, motivo: o.reason,
    jugadores: Object.entries(o.score).map(([est, s]) => {
      const c = o.carrera?.[est as "A" | "B"];
      const alumnoId = a.alumnoDe(est as "A" | "B");
      return { estacion: est as "A" | "B", alias: s.alias, ...(alumnoId ? { alumnoId } : {}), despachados: s.despachados, quemadas: s.quemadas, repasar: c?.repasar ?? [], podMs: c?.podMs ?? [], ...(c?.enojados?.length ? { enojados: c.enojados } : {}) };
    }),
  };
}

export const vivoDe = (a: Arbiter, sala: string, ahoraMs: number): EstadoVivo =>
  ({ sala, fase: a.phase, ...a.vivo(), actualizado: new Date(ahoraMs).toISOString() });
