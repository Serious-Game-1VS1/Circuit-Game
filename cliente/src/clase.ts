/**
 * Clase del docente: el alumno entra con el código de clase (escrito o por `?clase=` del enlace/QR), elige su nombre de la
 * lista y queda guardado en este dispositivo hasta SALIR DE LA CLASE. No es el código de sala (ese es de un duelo).
 */
import { codigoSesion, idAlumno } from "../../spike/src/protocol";
import { CLAVE_SUPABASE, URL_SUPABASE } from "./supabase";

export interface InfoClase { existe: boolean; abierta: boolean; nombreClase?: string; alumnos: { id: string; nombre: string }[] }
/** Lo que se guarda: sin `alumnoId` = «no estoy en la lista» (alias libre). Un id que el árbitro no acepta (`idAlumno`: 1-16 de A-Za-z0-9_-) se guarda igual, sin id. */
export interface MiClase { codigo: string; nombreClase?: string; alumnoId?: string; nombre: string }

const ID = /^[A-Za-z0-9_-]{1,40}$/;
const texto = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Deja solo lo que vale de una respuesta (viene de fuera: no se confía en su forma). */
export function leerInfo(o: unknown): InfoClase {
  const x = o as { abierta?: unknown; nombreClase?: unknown; alumnos?: unknown } | null;
  if (!x || typeof x !== "object") return { existe: false, abierta: false, alumnos: [] };
  const alumnos = (Array.isArray(x.alumnos) ? x.alumnos : []).flatMap((a: { id?: unknown; nombre?: unknown } | null) => {
    const id = texto(a?.id, 40), nombre = texto(a?.nombre, 40);
    return ID.test(id) && nombre ? [{ id, nombre }] : [];
  });
  return { existe: true, abierta: x.abierta === true, nombreClase: texto(x.nombreClase, 24) || undefined, alumnos };
}

const NO_EXISTE: InfoClase = { existe: false, abierta: false, alumnos: [] };
const DEMO = ["DEMO2026", "PRUEBA1"];

/** RPC `info_clase` de Supabase. Lanza si falla (red, 4 s, función sin crear, 5xx) o si la respuesta no cumple el contrato. */
async function rpcInfoClase(c: string): Promise<InfoClase> {
  const corte = new AbortController(), reloj = setTimeout(() => corte.abort(), 4000);
  try {
    const r = await fetch(`${URL_SUPABASE}/rest/v1/rpc/info_clase`, {
      method: "POST", signal: corte.signal, body: JSON.stringify({ p_codigo: c }),
      headers: { apikey: CLAVE_SUPABASE, Authorization: `Bearer ${CLAVE_SUPABASE}`, "Content-Type": "application/json" },
    });
    if (!r.ok) throw new Error(`info_clase ${r.status}`);
    const o = (await r.json()) as { existe?: unknown; abierta?: unknown; alumnos?: unknown } | null;
    if (o?.existe === false) return NO_EXISTE;
    if (o?.existe !== true || typeof o.abierta !== "boolean" || !Array.isArray(o.alumnos)) throw new Error("info_clase: respuesta rara");
    return leerInfo(o);
  } finally { clearTimeout(reloj); }
}

/** Clase y su lista de alumnos. Formato inválido: no existe (sin consultar). Manda la RPC; si falla, el respaldo no bloquea al alumno. */
export async function obtenerClase(codigo: string): Promise<InfoClase> {
  const c = codigoSesion(codigo);
  if (!c) return NO_EXISTE;
  try {
    const info = await rpcInfoClase(c);
    // «no existe» es definitivo; solo en desarrollo los códigos demo siguen al JSON de abajo
    if (info.existe || !(import.meta.env.DEV && DEMO.includes(c))) return info;
  } catch { /* RPC caída o sin crear: respaldo */ }
  // respaldo temporal mientras la función info_clase no exista en producción: JSON demo (público, nombres inventados)
  // y, fuera de él o sin red, clase abierta sin lista. Quitar cuando la RPC esté publicada.
  let demo: unknown;
  try {
    const r = await fetch(`${import.meta.env.BASE_URL}clases-demo.json`, { cache: "no-store" });
    if (r.ok) demo = ((await r.json()) as Record<string, unknown> | null)?.[c];
  } catch { /* sin red: se trata como código desconocido */ }
  return demo === undefined ? { existe: true, abierta: true, alumnos: [] } : leerInfo(demo);
}

const CLAVE = "circuitsync.claseDocente", SIN_CLASE = "circuitsync.sinClase";
type Disco = Pick<Storage, "getItem" | "setItem" | "removeItem">;
const local = (): Disco | null => { try { return localStorage; } catch { return null; } };
const sesion = (): Disco | null => { try { return sessionStorage; } catch { return null; } };
// La clave vieja guardaba un código escrito en TENGO UN CÓDIGO que ya no se ve en ningún sitio: se borra para que no se herede a escondidas.
try { localStorage.removeItem("circuitsync.sesion"); } catch { /* sin disco */ }

let mia: MiClase | null | undefined, sin = false; // en memoria por si el disco falla

export function miClase(d: Disco | null = local()): MiClase | null {
  if (mia !== undefined) return mia;
  try {
    const o = JSON.parse(d?.getItem(CLAVE) ?? "null") as Partial<MiClase> | null;
    const codigo = codigoSesion(o?.codigo), nombre = texto(o?.nombre, 40), alumnoId = texto(o?.alumnoId, 40);
    return codigo && nombre ? { codigo, nombre, nombreClase: texto(o?.nombreClase, 24) || undefined, ...(idAlumno(alumnoId) && { alumnoId }) } : null;
  } catch { return null; }
}
export function guardarMiClase(c: MiClase, d: Disco | null = local()): void {
  const { alumnoId, ...resto } = c;
  mia = c = idAlumno(alumnoId) ? c : resto; // id largo o raro: el árbitro rechazaría el hello; entra como alias libre
  try { d?.setItem(CLAVE, JSON.stringify(c)); } catch { /* sin disco */ }
  quitarClaseDeUrl();
}
export function salirDeClase(d: Disco | null = local()): void {
  mia = null;
  try { d?.removeItem(CLAVE); } catch { /* sin disco */ }
  quitarClaseDeUrl();
}

/** «JUGAR SIN CLASE»: vale solo mientras dure esta pestaña (sessionStorage); en un equipo compartido el siguiente alumno vuelve a ver la pregunta. */
export function sinClase(d: Disco | null = sesion()): boolean {
  try { return sin || d?.getItem(SIN_CLASE) === "1"; } catch { return sin; }
}
export function jugarSinClase(d: Disco | null = sesion()): void {
  sin = true;
  try { d?.setItem(SIN_CLASE, "1"); } catch { /* sin disco */ }
  quitarClaseDeUrl();
}

/** Código de `?clase=` del enlace o QR del docente, o null. */
export function claseDeUrl(search: string): string | null {
  try { return codigoSesion(new URLSearchParams(search).get("clase")); } catch { return null; }
}
/** El enlace ya se usó: al recargar no vuelve a preguntar (ni vuelve a meter a quien salió de la clase). */
function quitarClaseDeUrl(): void {
  try {
    const u = new URL(location.href);
    if (!u.searchParams.has("clase")) return;
    u.searchParams.delete("clase");
    history.replaceState(null, "", u);
  } catch { /* sin navegador (pruebas) */ }
}
