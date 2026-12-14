/**
 * Dominio por concepto (SCRUM-166, «mejorar habilidades»): aciertos y fallos acumulados por concepto del podio
 * («Luces en paralelo», «Elegir el fusible»…) y las estrellas que salen de ellos. Lógica pura; prueba en test/dominio.test.ts.
 * Fuente: el cliente cuenta los mensajes del árbitro (práctica y duelo igual): +1 acierto por cada zona de un pod
 * despachado y +1 fallo por cada veredicto que no es «correcto». Límite: si se recarga la página en plena partida, se pierde lo contado antes.
 */
import type { Circuito, PodView, ServerMsg } from "../../spike/src/protocol";
import { CONCEPTO } from "./podio";

export interface Conteo { aciertos: number; fallos: number; /** Pistas pedidas. */ pistas?: number }
export const CAMPOS = ["aciertos", "fallos", "pistas"] as const;
/** Por clave de concepto (el primer circuito que lo usa: led y cabina comparten concepto). */
export type Dominio = Record<string, Conteo>;

/** PROVISIONAL: intentos mínimos para puntuar y umbrales de estrella (porcentaje e intentos). Único sitio donde se cambian. */
export const MIN_INTENTOS = 3;
export const UMBRALES = [{ pct: 0.6, min: MIN_INTENTOS }, { pct: 0.8, min: MIN_INTENTOS }, { pct: 0.95, min: 5 }] as const;

export const claveDe = (c: Circuito) => Object.keys(CONCEPTO).find((k) => CONCEPTO[k as Circuito] === CONCEPTO[c])!;
export const nombreDe = (clave: string) => CONCEPTO[clave as Circuito];
export const claves = [...new Set(Object.keys(CONCEPTO).map((c) => claveDe(c as Circuito)))];

/** Habilidad de un concepto: `puntuada` solo con ≥ MIN_INTENTOS; estrellas 0-3. */
export function habilidad(c?: Conteo) {
  const n = c ? c.aciertos + c.fallos : 0;
  if (n < MIN_INTENTOS) return { intentos: n, pct: 0, puntuada: false, estrellas: 0 };
  const pct = c!.aciertos / n;
  return { intentos: n, pct, puntuada: true, estrellas: UMBRALES.filter((u) => pct >= u.pct && n >= u.min).length };
}

export const estrellasTxt = (n: number) => "★".repeat(n) + "☆".repeat(3 - n);

/** Medir otra pieza que tampoco va, habiendo medido ya una mala en la zona: cuenta como fallo para las estrellas. */
export const anotarTanteo = (d: Dominio, c: Circuito): Dominio => sumar(d, c, 0, 1);

const mas = (a: Conteo | undefined, b: Partial<Conteo>): Conteo => {
  const r: Conteo = { aciertos: 0, fallos: 0, ...a };
  for (const k of CAMPOS) if (b[k]) r[k] = (r[k] ?? 0) + b[k]!;
  return r;
};
const anotar = (d: Dominio, c: Circuito, b: Partial<Conteo>): Dominio => { const k = claveDe(c); return { ...d, [k]: mas(d[k], b) }; };
const sumar = (d: Dominio, c: Circuito, aciertos: number, fallos: number): Dominio => anotar(d, c, { aciertos, fallos });
export const anotarPista = (d: Dominio, c: Circuito): Dominio => anotar(d, c, { pistas: 1 });

/** Suma dos tablas (lo contado en la partida al perfil). */
export const unir = (a: Dominio, b: Dominio): Dominio =>
  Object.keys(b).reduce<Dominio>((r, k) => ({ ...r, [k]: mas(r[k], b[k]!) }), a);

/** Cuenta de la partida en curso: `pod` es el que el jugador tenía en pantalla antes de este mensaje. Un «start» de partida nueva reinicia. */
export function registrar(d: Dominio, m: ServerMsg, pod?: PodView): Dominio {
  if (m.t === "start") return m.despachados === 0 ? {} : d;
  if (!pod) return d;
  // Falla encadenada: acertar la primera también es un acierto de ese concepto; la segunda cuenta al despachar, como cualquier zona.
  if (m.t === "result" && m.hayMas) {
    const c = pod.zonas.find((z) => z.zona === m.zona)?.circuito;
    return c ? sumar(d, c, 1, 0) : d;
  }
  if (m.t === "result" && m.veredicto !== "correcto") {
    const c = pod.zonas.find((z) => z.zona === m.zona)?.circuito;
    return c ? sumar(d, c, 0, 1) : d;
  }
  return m.t === "despachado" && !m.enojado ? pod.zonas.reduce((a, z) => sumar(a, z.circuito, 1, 0), d) : d;
}

/** «Qué repasar» de una partida sin carrera (la práctica sin fin): conceptos con fallos, de más a menos. */
export const repasar = (d: Dominio) => Object.keys(d).filter((k) => d[k]!.fallos > 0).sort((a, b) => d[b]!.fallos - d[a]!.fallos).map(nombreDe);

export interface Cambio { clave: string; nombre: string; estrellas: number; antes: number }

/** Conceptos con intentos nuevos y ya puntuados, con sus estrellas de antes y de ahora. */
export const cambios = (antes: Dominio, despues: Dominio): Cambio[] =>
  Object.keys(despues).filter((k) => (antes[k]?.aciertos !== despues[k]!.aciertos || antes[k]?.fallos !== despues[k]!.fallos) && habilidad(despues[k]).puntuada) // las pistas no mueven estrellas
    .map((k) => ({ clave: k, nombre: nombreDe(k), estrellas: habilidad(despues[k]).estrellas, antes: habilidad(antes[k]).estrellas }));

export const flecha = (c: Cambio) => (c.estrellas > c.antes ? " ↑" : c.estrellas < c.antes ? " ↓" : "");

export type Estado = "repasar" | "casi" | "logrado";
export interface FilaResumen { nombre: string; estado: Estado; detalle: string }
export interface Resumen { filas: FilaResumen[] }

const cuenta = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
const ORDEN: Estado[] = ["repasar", "casi", "logrado"];

/**
 * Lo que dejó una práctica, por concepto y sin mirar el tiempo que tardó. Repasar: nunca reparado, más fallos que aciertos o un pod perdido
 * por tiempo (`sinTiempo`). Lo demás, logrado: la práctica termina con sus niveles hechos (fallos y pistas quedan en el detalle; «casi» tras
 * completarlos confundía, 8-dic). PROVISIONAL: umbrales a calibrar con el docente.
 */
export function resumen(d: Dominio, sinTiempo: Circuito[] = []): Resumen {
  const tarde = new Set(sinTiempo.map(claveDe));
  const filas = [...new Set([...Object.keys(d), ...tarde])].flatMap((k): FilaResumen[] => {
    const { aciertos: a = 0, fallos: f = 0, pistas: p = 0 } = d[k] ?? {};
    if (!a && !f && !p && !tarde.has(k)) return [];
    const estado: Estado = !a || f > a || tarde.has(k) ? "repasar" : "logrado";
    // en la compuerta no se repara nada: se superan niveles
    const hecho = k === "compuerta" ? cuenta(a, "nivel superado", "niveles superados") : cuenta(a, "reparada", "reparadas");
    const detalle = [hecho, cuenta(f, "fallo", "fallos"), ...(p ? [cuenta(p, "pista", "pistas")] : []), ...(tarde.has(k) ? ["sin tiempo"] : [])].join(", ");
    return [{ nombre: nombreDe(k), estado, detalle }];
  }).sort((x, y) => ORDEN.indexOf(x.estado) - ORDEN.indexOf(y.estado));
  return { filas };
}
