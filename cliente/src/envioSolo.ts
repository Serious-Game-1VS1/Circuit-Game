/**
 * Partidas en SOLITARIO (JUGAR SOLO, contra el bot) al docente: solo si el alumno está en una clase (clase.ts).
 * El árbitro corre en el navegador, así que el paquete se arma aquí con el mismo constructor del árbitro (payload.ts)
 * y va a la RPC `registrar_partida_solo` de Supabase. Solo el asiento A (el alumno): del bot no sale nada.
 * Nunca lanza ni avisa al alumno: lo que no se pudo entregar espera en una cola de este navegador.
 * Limitaciones: si el alumno sale antes del final no se envía nada; práctica y tutoriales no se envían.
 */
import type { Arbiter } from "../../spike/src/arbiter/arbiter";
import { cuerpoSupabaseP, payloadDe } from "../../spike/src/docente/payload";
import { partidaDe } from "../../spike/src/docente/registro";
import type { MiClase } from "./clase";
import { CLAVE_SUPABASE, URL_SUPABASE } from "./supabase";

const CLAVE = "circuitsync.envioSolo", MAX = 20, ESPERA_MS = 4000;
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const sufijoAzar = () => Array.from({ length: 6 }, () => LETRAS[Math.floor(Math.random() * LETRAS.length)]).join("");

/** Cuerpo de `registrar_partida_solo`: como el de los duelos (`{ p: { partida, jugadores, intentos } }`) con `origen: "bot"`. */
export function paqueteSolo(a: Arbiter, c: MiClase, inicioMs: number, finMs: number, sufijo = sufijoAzar()) {
  const base = partidaDe(a, `SOLO-${sufijo}`, inicioMs, finMs);
  const x = payloadDe({
    ...base, id: `${base.inicio.slice(0, 19).replace(/[-:]/g, "")}-${sufijo}`, sesion: c.codigo, demo: false,
    jugadores: base.jugadores.filter((j) => j.estacion === "A").map(({ alumnoId: _, ...j }) => ({ ...j, alias: c.nombre, ...(c.alumnoId && { alumnoId: c.alumnoId }) })),
  }, a.toCsv(), { modo: "completo", formato: "supabase-p", v2: true }); // v2: cuenta los pods perdidos por tiempo (`enojados`)
  const { p } = cuerpoSupabaseP({ ...x, intentos: x.intentos?.filter((i) => i.jugador === "A") });
  return { p: { ...p, partida: { ...p.partida, origen: "bot" as const } } };
}
export type PaqueteSolo = ReturnType<typeof paqueteSolo>;

const leer = (): PaqueteSolo[] => {
  try {
    const v = JSON.parse(localStorage.getItem(CLAVE) ?? "[]") as PaqueteSolo[];
    return Array.isArray(v) ? v.filter((x) => typeof x?.p?.partida?.id === "string") : [];
  } catch { return []; }
};
const guardar = (cola: PaqueteSolo[]) => { try { localStorage.setItem(CLAVE, JSON.stringify(cola.slice(-MAX))); } catch { /* shortcut: sin localStorage no hay cola ni envío; guardar en memoria si llega a importar */ } };
const quitar = (id: string) => guardar(leer().filter((x) => x.p.partida.id !== id));

/** Un POST. `reintentar`: se queda en la cola (función sin publicar o sin permisos, red caída, 5xx). Los avisos nunca llevan datos del alumno. */
async function enviar(paquete: PaqueteSolo): Promise<"ok" | "descartar" | "reintentar"> {
  const corte = new AbortController(), reloj = setTimeout(() => corte.abort(), ESPERA_MS);
  try {
    const r = await fetch(`${URL_SUPABASE}/rest/v1/rpc/registrar_partida_solo`, {
      method: "POST", signal: corte.signal, body: JSON.stringify(paquete),
      headers: { apikey: CLAVE_SUPABASE, Authorization: `Bearer ${CLAVE_SUPABASE}`, "Content-Type": "application/json" },
    });
    // 404 = la función aún no existe; 401/403 = existe sin permiso para anon: es configuración, la partida no se tira.
    if ([401, 403, 404, 408, 429].includes(r.status) || r.status >= 500) return "reintentar";
    if (!r.ok) { console.warn(`envío solitario: rechazado (HTTP ${r.status}), descartado`); return "descartar"; }
    const o = (await r.json().catch(() => null)) as { ok?: unknown; error?: unknown } | null;
    if (o?.ok !== false) return "ok"; // { ok: true } o { ok: true, duplicado: true }
    console.warn(`envío solitario: rechazado (${typeof o.error === "string" && /^[a-z_]{1,40}$/.test(o.error) ? o.error : "error"}), descartado`);
    return "descartar";
  } catch { return "reintentar"; } finally { clearTimeout(reloj); }
}

let turno: Promise<void> = Promise.resolve();
/** Envía lo pendiente, de más viejo a más nuevo; se detiene en el primero que haya que reintentar. Al arrancar y tras cada partida. No lanza. */
export function vaciarCola(): Promise<void> {
  return (turno = turno.then(async () => {
    try {
      for (const paquete of leer()) {
        if ((await enviar(paquete)) === "reintentar") return;
        quitar(paquete.p.partida.id);
      }
    } catch { /* nunca hacia el juego */ }
  }));
}

/** Fin de una partida contra el bot con clase: a la cola (máx. 20, se van las más viejas) y a enviar. No lanza. */
export function registrarSolo(a: Arbiter, c: MiClase, inicioMs: number, finMs: number): Promise<void> {
  try { guardar([...leer(), paqueteSolo(a, c, inicioMs, finMs)]); } catch { console.warn("envío solitario: no se pudo preparar la partida"); }
  return vaciarCola();
}
