/**
 * Pod 4 «armar»: montar en la protoboard con fuente USB 5 V. Gramática `m:` (partes w/r/l/s); la `o` de cada R es libre (la pintó el jugador);
 * `u` si hay que marcar el USB. Con `ramas: 2`, R propia por rama. Primer LED al revés en nivel 1 (`ledAlReves`).
 * Nodos de la protoboard: "+", "-" (líneas) y 0..8 (columnas).
 */
import { corrienteLed, IBURN, V_USB } from "../fisica.js";
import { sinSeq, zonaLuz, type Rnd, type Veredicto } from "./comun.js";

/** nivel 0-2. */
export interface EjArmar { tipo: "armar"; nivel: number; ramas: 1 | 2; ledAlReves?: boolean }

export type Nodo = "+" | "-" | number;
/** En la luz, `a` es la pata larga. */
export interface Parte { t: "w" | "r" | "l" | "s"; a: { n: Nodo }; b: { n: Nodo }; o?: number; cerrado?: boolean; quemada?: boolean }
export interface Tramo<P extends Parte> { p: P; de: P["a"]; a: P["a"]; derecho: boolean }
export interface Lectura<P extends Parte> { estado: "corto" | "sinLuz" | "quemada" | "puenteada" | "reves" | "abierto" | "quema" | "debil" | "fuerte" | "encendida"; camino?: Tramo<P>[] }

export function unidos(partes: readonly Parte[], desde: Nodo): Set<Nodo> {
  const s = new Set<Nodo>([desde]);
  for (let hubo = true; hubo;) {
    hubo = false;
    for (const p of partes) if ((p.t === "w" || (p.t === "s" && p.cerrado)) && s.has(p.a.n) !== s.has(p.b.n)) { s.add(p.a.n); s.add(p.b.n); hubo = true; }
  }
  return s;
}

// shortcut: cada rama calcula su corriente por separado, sin repartirla; por eso «dos luces» rechaza una resistencia compartida (comparteR).
/** `v`: tensión de la fuente (por defecto el USB de 5 V). */
export function evalua<P extends Parte>(partes: readonly P[], led: P | undefined = partes.find((p) => p.t === "l"), v = V_USB): Lectura<P> {
  if (unidos(partes, "+").has("-")) return { estado: "corto" };
  const caminos: Tramo<P>[][] = [];
  (function anda(n: Nodo, vistos: Set<Nodo>, camino: Tramo<P>[]) {
    if (n === "-") { caminos.push(camino); return; }
    for (const p of partes) for (const [de, a] of [["a", "b"], ["b", "a"]] as const) {
      if ((p.t === "s" && !p.cerrado) || (p.t === "l" && (p.quemada || (p !== led && de !== "a")))) continue; // otra luz solo deja pasar en su sentido
      if (p[de].n === n && !vistos.has(p[a].n)) anda(p[a].n, new Set(vistos).add(p[a].n), [...camino, { p, de: p[de], a: p[a], derecho: de === "a" }]);
    }
  })("+", new Set<Nodo>(["+"]), []);
  if (!led) return { estado: "sinLuz" };
  if (led.quemada) return { estado: "quemada" };
  if (unidos(partes, led.a.n).has(led.b.n)) return { estado: "puenteada" };
  const conLuz = caminos.filter((c) => c.some((x) => x.p === led)), derecho = conLuz.filter((c) => c.find((x) => x.p === led)!.derecho);
  if (!derecho.length) return { estado: conLuz.length ? "reves" : "abierto" };
  const ohmDe = (c: Tramo<P>[]) => c.reduce((s, x) => s + (x.p.t === "r" ? x.p.o ?? 470 : 0), 0);
  const camino = derecho.reduce((x, y) => (ohmDe(y) < ohmDe(x) ? y : x)), i = corrienteLed(v, Math.max(ohmDe(camino), 20));
  const z = zonaLuz(i); // misma zona que la pista y el juez: 10-20 mA
  return { estado: i > IBURN ? "quema" : z === "poca" ? "debil" : z === "mucha" ? "fuerte" : "encendida", camino };
}

/** ¿Alguna resistencia está en el camino de dos luces? Entonces se reparten su corriente y dependen una de otra. */
export function comparteR(partes: readonly Parte[]): boolean {
  const usadas = partes.filter((p) => p.t === "l").flatMap((l) => (evalua(partes.filter((p) => p.t !== "l" || p === l), l).camino ?? []).filter((x) => x.p.t === "r").map((x) => x.p));
  return new Set(usadas).size < usadas.length;
}

export function cumple(partes: readonly Parte[], nivel: number): boolean {
  const luces = partes.filter((p) => p.t === "l");
  if (!luces.length) return false;
  if (nivel === 0) return evalua(partes).estado === "encendida";
  if (nivel === 1) {
    const sw = partes.find((p) => p.t === "s");
    if (!sw) return false;
    const con = (cerrado: boolean) => evalua(partes.map((p) => (p === sw ? { ...p, cerrado } : p)), luces[0]).estado;
    return con(true) === "encendida" && !["encendida", "corto", "quema"].includes(con(false));
  }
  return luces.length === 2 && !comparteR(partes) && luces.every((l) => evalua(partes.filter((p) => p.t !== "l" || p === l), l).estado === "encendida");
}

/** Cuántas piezas de cada tipo admite cada nivel de armar (los cables, hasta 12 en total de piezas). */
export const CABEN = [{ l: 1, r: 1, s: 0 }, { l: 1, r: 1, s: 1 }, { l: 2, r: 2, s: 0 }] as const;
const MAX_PARTES = 12;

export const textoPartes = (partes: readonly Parte[]) =>
  "m:" + partes.map((p) => `${p.t},${p.a.n},${p.b.n}${p.t === "r" ? `,${p.o}` : p.t === "s" ? `,${p.cerrado ? 1 : 0}` : ""}`).join(";");

/** Partes de la jugada `m:<partes>[:u]` y si marcó el USB (`u`). */
export function leerArmar(e: EjArmar, p: string): { partes: Parte[]; usb: boolean } | null {
  const caben = CABEN[e.nivel];
  const m = /^m:([^:]*)(:u)?$/.exec(sinSeq(p));
  if (!caben || !m || p.length > 220) return null;
  const textos = m[1]!.split(";");
  if (textos.length > MAX_PARTES) return null;
  const nodo = (t: string): Nodo => (t === "+" || t === "-" ? t : Number(t));
  const partes: Parte[] = [];
  for (const t of textos) {
    const x = /^([wrls]),([+-]|[0-8]),([+-]|[0-8])(?:,(\d{1,5}))?$/.exec(t);
    if (!x) return null;
    const tipo = x[1] as Parte["t"], o = x[4] === undefined ? undefined : Number(x[4]);
    if (tipo === "r" ? !o : tipo === "s" ? o !== 0 && o !== 1 : o !== undefined) return null;
    partes.push({ t: tipo, a: { n: nodo(x[2]!) }, b: { n: nodo(x[3]!) }, ...(tipo === "r" ? { o } : tipo === "s" ? { cerrado: o === 1 } : {}) });
  }
  for (const t of ["l", "r", "s"] as const) if (partes.filter((q) => q.t === t).length > caben[t]) return null;
  return { partes, usb: !!m[2] };
}

export function evaluarArmar(e: EjArmar, jugada: string): Veredicto | null {
  const j = leerArmar(e, jugada);
  if (!j) return null;
  const { partes } = j, luces = partes.filter((x) => x.t === "l"), rs = (luces.length ? luces : [undefined]).map((l) => evalua(partes, l).estado);
  if (rs.includes("corto")) return "corto";
  if (rs.includes("quema")) return "se quema";
  return j.usb && cumple(partes, e.nivel) && rs.every((r) => r === "encendida") ? "correcto" : "mal";
}

const parte = (t: Parte["t"], a: Nodo, b: Nodo, x: Partial<Parte> = {}): Parte => ({ t, a: { n: a }, b: { n: b }, ...x });
/** Un montaje que cumple cada nivel (R de 220 y 270 Ω: 5 V da 14 y 11 mA). */
function montajeBueno(nivel: number): Parte[] {
  if (nivel === 0) return [parte("r", "+", 0, { o: 220 }), parte("l", 0, 1), parte("w", 1, "-")];
  if (nivel === 1) return [parte("r", "+", 0, { o: 220 }), parte("l", 0, 1), parte("s", 1, "-", { cerrado: true })];
  return [parte("r", "+", 0, { o: 220 }), parte("l", 0, 2), parte("w", 2, "-"), parte("r", "+", 3, { o: 270 }), parte("l", 3, 4), parte("w", 4, "-")];
}

/** El primero es la solución; siguen sin USB, LED al revés, incompleto y cortocircuito. */
export function candidatosArmar(e: EjArmar): string[] {
  const bueno = montajeBueno(e.nivel);
  return [textoPartes(bueno) + ":u", textoPartes(bueno), textoPartes(bueno.map((p) => (p.t === "l" ? { ...p, a: p.b, b: p.a } : p))) + ":u", textoPartes(bueno.slice(0, -1)) + ":u", "m:w,+,-:u"];
}

export function sortearArmar(_rnd: Rnd, nivel: number): EjArmar {
  return { tipo: "armar", nivel, ramas: nivel === 2 ? 2 : 1, ...(nivel === 1 ? { ledAlReves: true } : {}) };
}
