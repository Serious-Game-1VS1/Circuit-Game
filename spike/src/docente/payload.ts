import { RAZON_ABANDONO } from "../arbiter/arbiter.js";
import type { Intento, Partida } from "./types.js";

/**
 * Constructor PURO del paquete docente (formato en enviar.ts): sin módulos de Node ni variables de entorno, para que también lo use el navegador
 * (partidas en solitario, cliente/src/envioSolo.ts). Lo que depende del entorno (sal HMAC, DOCENTE_FAMILIAS) lo pone enviar.ts.
 */
export const ESQUEMA = "circuitsync.partida";
export const VERSION = 1;
export type Modo = "completo" | "agregado";
export type Formato = "directo" | "supabase-rpc" | "supabase-p";
export type IntentoEnviado = Omit<Intento, "pieza_correcta">;
export interface JugadorEnviado {
  estacion: "A" | "B"; alias?: string; anonimo?: string; alumnoId?: string;
  despachados: number; quemadas: number; repasar: Partida["jugadores"][number]["repasar"]; podMs: number[];
  /** Solo con DOCENTE_API_V2=1: números de los pods perdidos por cuenta atrás ([] si ninguno). */
  enojados?: number[];
}
export interface Payload {
  schema: typeof ESQUEMA; version: typeof VERSION; modo: Modo;
  partida: Omit<Partida, "semilla" | "jugadores"> & { jugadores: JugadorEnviado[] };
  intentos?: IntentoEnviado[];
}

/** Parte el CSV del árbitro (BOM, `;`, comillas dobles de csvField) en filas de campos. */
export function leerCsv(csv: string): string[][] {
  const filas: string[][] = [];
  let fila: string[] = [], campo = "", comillas = false;
  const texto = csv.charCodeAt(0) === 0xfeff ? csv.slice(1) : csv;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i]!;
    if (comillas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; } else if (c === '"') comillas = false; else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === ";") { fila.push(campo); campo = ""; }
    else if (c === "\n") { fila.push(campo.replace(/\r$/, "")); filas.push(fila); fila = []; campo = ""; }
    else campo += c;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  return filas;
}

const NUMERICAS = new Set(["tiempo_ms", "pod", "nivel"]);
function intentosDe(csv: string): IntentoEnviado[] {
  const [cab, ...filas] = leerCsv(csv);
  if (!cab) return [];
  return filas.map((f) => Object.fromEntries(cab.flatMap((k, i) =>
    k === "pieza_correcta" ? [] : [[k, NUMERICAS.has(k) ? Number(f[i]) : (f[i] ?? "")]])) as unknown as IntentoEnviado);
}

/** Construye el payload desde la Partida y el CSV que ya se guardan. Lista blanca de campos: lo nuevo en Partida no sale solo. */
export function payloadDe(p: Partida, csv: string, cfg: { modo: Modo; v2?: boolean; formato?: Formato },
  /** Seudónimo del alias para el modo agregado (enviar.ts pasa el HMAC con DOCENTE_SAL); sin él no va ninguno. */ anonimo?: (alias: string) => string): Payload {
  const completo = cfg.modo === "completo";
  return {
    schema: ESQUEMA, version: VERSION, modo: cfg.modo,
    partida: {
      id: p.id, sala: p.sala, sesion: p.sesion ?? null, nivel: p.nivel, ...(p.mecanica ? { mecanica: p.mecanica } : {}), ...(p.modo ? { modo: p.modo } : {}), demo: p.demo, inicio: p.inicio, fin: p.fin,
      fase: p.fase, ganador: p.ganador, motivo: p.motivo,
      jugadores: p.jugadores.map((j) => ({
        estacion: j.estacion,
        ...(completo ? { alias: j.alias, ...(j.alumnoId ? { alumnoId: j.alumnoId } : {}) }
          : anonimo ? { anonimo: anonimo(j.alias) } : {}),
        despachados: j.despachados, quemadas: j.quemadas, repasar: j.repasar, podMs: j.podMs,
        ...(cfg.v2 ? { enojados: j.enojados ?? [] } : {}),
      })),
    },
    // supabase-p también en agregado: los intentos no llevan alias (solo estación A/B) y cuerpoSupabaseP pone alumno_id null.
    ...(completo || cfg.formato === "supabase-p" ? { intentos: intentosDe(csv) } : {}),
  };
}

/**
 * Cuerpo para la función ya existente del compañero, public.registrar_partida(p jsonb): { p: { partida, jugadores, intentos } }.
 * Su tabla pide alias NOT NULL (en modo agregado va el seudónimo o la estación).
 * intentos (restricciones reales de Supabase): estacion A|B, resultado ok|fallo, zona_nombre radar|cabina|turbina|reactor,
 * familia = FK a familias(familia). Un solo intento inválido tumba TODA la partida (400), así que se OMITEN los que no encajan.
 * pieza_correcta NOT NULL pero la solución no sale del árbitro: va ''. alumno_id: el del jugador de esa estación solo en modo completo; null en agregado. medidas_previas va null.
 */
const ZONAS_VALIDAS = ["radar", "cabina", "turbina", "reactor"];
// shortcut: lista provisional (familias previas a perilla/diagnóstico según familias.json); reemplazar por el contenido real de la tabla `familias`
// (o fijar DOCENTE_FAMILIAS=a,b,c). Si falta una, esos intentos se omiten (la partida sí se registra); un CHECK/FK desconocido más aún tumba el POST con intentos
// y enviarUno reintenta sin ellos.
export const FAMILIAS_VALIDAS = ["led", "cabina", "luces", "interruptor", "fusible", "perilla", "invertido", "abierto", "cadena", "combinar", "divisor", "protegido", "fusible3", "placa3", "diagnostico",
  // protocolo 5: el árbitro manda circuito = mecánica como familia
  "compuerta", "reparacion", "voltaje", "placa"];
const entero = (v: unknown) => (Number.isFinite(Number(v)) ? Math.round(Number(v)) : 0);

export function intentosSupabase(x: Payload, familias: string[] = FAMILIAS_VALIDAS) {
  return (x.intentos ?? []).filter((i) => (i.resultado === "ok" || i.resultado === "fallo") && (i.jugador === "A" || i.jugador === "B")
    && ZONAS_VALIDAS.includes(i.zona_nombre) && familias.includes(i.familia ?? "")).map((i) => ({
    estacion: i.jugador, alumno_id: x.modo === "completo" ? x.partida.jugadores.find((j) => j.estacion === i.jugador)?.alumnoId ?? null : null, n: entero(i.intento), pod: entero(i.pod), nivel_pod: entero(i.nivel), zona: entero(i.zona),
    zona_nombre: i.zona_nombre, familia: i.familia as string, pieza_elegida: i.piezas ?? "", pieza_correcta: "", resultado: i.resultado,
    quemada: i.quemada === "si", t_ms: entero(i.tiempo_ms), medidas_previas: null,
  }));
}

/**
 * Los CHECK reales (fase fin|anulada, ganador A|B|null, nivel 1|2|3|mixto, estación A|B) y los enteros (pod_ms es int[]) se fuerzan aquí:
 * un valor fuera de rango (payload viejo en la cola, reloj con decimales) tumbaría la partida entera con un 400.
 */
export function cuerpoSupabaseP(x: Payload, sinIntentos = false, familias: string[] = FAMILIAS_VALIDAS) {
  const { partida: p } = x;
  const ganador = p.ganador === "A" || p.ganador === "B" ? p.ganador : null;
  return { p: {
    partida: { id: p.id, sala: p.sala, sesion_codigo: p.sesion ?? null, nivel: ["1", "2", "3"].includes(String(p.nivel)) ? String(p.nivel) : "mixto", ...(p.mecanica ? { mecanica: p.mecanica } : {}), ...(p.modo ? { modo: p.modo } : {}), demo: p.demo !== false, // mecanica y modo: claves extra (la función actual las ignora)
      inicio: p.inicio, fin: p.fin, fase: p.fase === "anulada" ? "anulada" : "fin", ganador, motivo: p.motivo ?? "" },
    jugadores: p.jugadores.filter((j) => j.estacion === "A" || j.estacion === "B").map((j) => ({ estacion: j.estacion, alias: j.alias ?? j.anonimo ?? j.estacion, alumno_id: x.modo === "completo" ? j.alumnoId ?? null : null,
      despachados: entero(j.despachados), quemadas: entero(j.quemadas), pod_ms: (j.podMs ?? []).map(entero), abandono: p.motivo === RAZON_ABANDONO && ganador !== null && ganador !== j.estacion,
      repasar: j.repasar ?? [], // clave extra: la función actual la ignora; la de migracion-v2.sql la guarda
      ...(j.enojados ? { enojados: j.enojados.length } : {}) })), // solo viene con DOCENTE_API_V2=1 (payloadDe)
    ...(sinIntentos ? {} : { intentos: intentosSupabase(x, familias) }),
  } };
}
