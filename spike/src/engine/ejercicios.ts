/**
 * Ejercicios de la partida: fuente y multímetro («empuje»), pintar y aguantar («freno»), reparar la placa y la linterna, y armar en la protoboard.
 * Todo puro y sin dependencias del motor: el árbitro juzga con esto y el cliente (cliente/src/retos/) dibuja con las mismas cuentas.
 * Una jugada es un texto corto («v:9», «ok:100,220,470:80», «m:r,+,0,470;…»); «#n» al final solo distingue envíos repetidos.
 * `evaluarEjercicio` devuelve null si la jugada no tiene la forma esperada (dato de red). El sorteo está en sorteoEjercicios.ts.
 */
import type { Label } from "./circuit.js";

export type FamiliaEjercicio = "empuje" | "freno" | "reparar" | "linterna" | "armar";
export type Falla = "fusible" | "resistencia" | "valor" | "luz" | "al_reves" | "cable";
export type Ejercicio =
  /** nivel 0: poner `v` voltios; 1: dejar la luz entre `min` y `max` mA con la resistencia `r`; 2: elegir el fusible para `r` a `v`. */
  | { tipo: "empuje"; nivel: number; r: number; v?: number; min?: number; max?: number }
  /** Pintar las tres de `pedido` y aguantar los voltajes `olas` (`dur` s cada uno). */
  | { tipo: "freno"; nivel: number; pedido: number[]; olas: number[]; dur: number; aviso: boolean }
  /** nivel 0: la placa dice qué resistencia usa (`dado`); 1: hay que calcularla para la pila `v`. */
  | { tipo: "reparar"; nivel: number; v: number; dado?: number }
  /** `falla` no viaja: se descubre midiendo. `r` es la etiqueta y `repuestos` las resistencias del cajón. */
  | { tipo: "linterna"; v: number; r: number; falla: Falla; repuestos: number[] }
  /** nivel 0: una luz; 1: con interruptor; 2: dos luces en paralelo; 3: lo que dice el `plano`. */
  | { tipo: "armar"; nivel: number; ofrece: number[]; plano?: [number, number] };
export type Linterna = Extract<Ejercicio, { tipo: "linterna" }>;
/** Lo que viaja al cliente: la linterna cambia `falla` por lo que se ve (colores puestos y orientación de la luz). */
export type EjercicioVisto = Exclude<Ejercicio, Linterna> | { tipo: "linterna"; v: number; r: number; puesta: number; alReves: boolean; repuestos: number[] };

export const visto = (e: Ejercicio): EjercicioVisto =>
  e.tipo !== "linterna" ? e : { tipo: "linterna", v: e.v, r: e.r, puesta: e.falla === "valor" ? e.r * 10 : e.r, alReves: e.falla === "al_reves", repuestos: [...e.repuestos] };

/** LED rojo: se queda con unos 2 V. */
export const mA = (v: number, r: number) => (Math.max(0, v - 2) / r) * 1000;
export const zonaLuz = (i: number) => (i < 10 ? "poca" : i <= 20 ? "justa" : i <= 30 ? "mucha" : "quema");
const ETIQUETA: Record<ReturnType<typeof zonaLuz>, Label> = { poca: "poco", justa: "correcto", mucha: "demasiado", quema: "se quema" };

/** «Pinta y aguanta»: % mínimo del tiempo en verde. Con la mitad, memorizar qué poner en cada ola bastaba demasiadas veces. */
export const VERDE_MIN = 60;
export const FUSIBLES = [8, 16, 25, 32, 50, 100];
/** El menor fusible que aguanta 1,25 veces el consumo. */
export const fusibleDe = (i: number) => FUSIBLES.find((f) => f >= i * 1.25)!;

export const TRAMOS = ["fusible", "resistencia", "luz", "cable"] as const;
/** Voltaje de cada uno de los 5 puntos de la linterna (el tramo k va del punto k al k+1). */
export function puntosLinterna(v: number, falla: Falla | null): number[] {
  const corte = falla === null || falla === "valor" ? undefined : { fusible: 0, resistencia: 1, luz: 2, al_reves: 2, cable: 3 }[falla];
  if (corte !== undefined) return [0, 1, 2, 3, 4].map((n) => (n <= corte ? v : 0)); // abierto: todo el voltaje aparece en la pieza cortada
  return [v, v, 2, 0, 0]; // con paso de cargas la luz se queda con 2 V y la resistencia con el resto, valga lo que valga
}
/** Multímetro en la linterna: `punto` «a~b» (roja ~ negra). */
export function medirLinterna(e: Linterna, punto: string): number | null {
  const m = /^([0-4])~([0-4])$/.exec(punto);
  if (!m || m[1] === m[2]) return null;
  const p = puntosLinterna(e.v, e.falla);
  return p[Number(m[1])]! - p[Number(m[2])]!;
}

export const reparaBien = (e: { v: number; dado?: number }, ohm: number) => (e.dado ? ohm === e.dado : zonaLuz(mA(e.v, Math.max(ohm, 20))) === "justa");

// ------------------------------------------------------------------ protoboard: nodos "+", "-" (líneas) y 0..8 (columnas)
export type Nodo = "+" | "-" | number;
/** En la luz, `a` es la pata larga. */
export interface Parte { t: "w" | "r" | "l" | "s"; a: { n: Nodo }; b: { n: Nodo }; o?: number; cerrado?: boolean; quemada?: boolean }
export interface Tramo<P extends Parte> { p: P; de: P["a"]; a: P["a"]; derecho: boolean }
export interface Lectura<P extends Parte> { estado: "corto" | "sinLuz" | "quemada" | "puenteada" | "reves" | "abierto" | "quema" | "debil" | "encendida"; camino?: Tramo<P>[] }

export function unidos(partes: readonly Parte[], desde: Nodo): Set<Nodo> {
  const s = new Set<Nodo>([desde]);
  for (let hubo = true; hubo;) {
    hubo = false;
    for (const p of partes) if ((p.t === "w" || (p.t === "s" && p.cerrado)) && s.has(p.a.n) !== s.has(p.b.n)) { s.add(p.a.n); s.add(p.b.n); hubo = true; }
  }
  return s;
}

// shortcut: cada rama calcula su corriente por separado, sin repartirla; por eso «dos luces» rechaza una resistencia compartida (comparteR).
export function evalua<P extends Parte>(partes: readonly P[], led: P | undefined = partes.find((p) => p.t === "l")): Lectura<P> {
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
  const camino = derecho.reduce((x, y) => (ohmDe(y) < ohmDe(x) ? y : x)), i = mA(9, Math.max(ohmDe(camino), 20));
  return { estado: i > 30 ? "quema" : i < 5 ? "debil" : "encendida", camino };
}

/** ¿Alguna resistencia está en el camino de dos luces? Entonces se reparten su corriente y dependen una de otra. */
export function comparteR(partes: readonly Parte[]): boolean {
  const usadas = partes.filter((p) => p.t === "l").flatMap((l) => (evalua(partes.filter((p) => p.t !== "l" || p === l), l).camino ?? []).filter((x) => x.p.t === "r").map((x) => x.p));
  return new Set(usadas).size < usadas.length;
}

export function cumple(partes: readonly Parte[], nivel: number, plano?: readonly number[]): boolean {
  const luces = partes.filter((p) => p.t === "l");
  if (!luces.length) return false;
  if (nivel === 0) return evalua(partes).estado === "encendida";
  if (nivel === 1 || nivel === 3) {
    if (nivel === 3) {
      const cerrada = evalua(partes.map((p) => (p.t === "s" ? { ...p, cerrado: true } : p)), luces[0]);
      const usadas = (cerrada.camino ?? []).filter((x) => x.p.t === "r").map((x) => x.p.o ?? 470);
      if (luces.length !== 1 || partes.filter((p) => p.t === "r").length !== 2 || usadas.sort().join() !== [...plano!].sort().join()) return false;
    }
    const sw = partes.find((p) => p.t === "s");
    if (!sw) return false;
    const con = (cerrado: boolean) => evalua(partes.map((p) => (p === sw ? { ...p, cerrado } : p)), luces[0]).estado;
    return con(true) === "encendida" && !["encendida", "corto", "quema"].includes(con(false));
  }
  return luces.length === 2 && !comparteR(partes) && luces.every((l) => evalua(partes.filter((p) => p.t !== "l" || p === l), l).estado === "encendida");
}

/** Cuántas piezas de cada tipo admite cada nivel de armar (los cables, hasta 12 en total de piezas). */
export const CABEN = [{ l: 1, r: 1, s: 0 }, { l: 1, r: 1, s: 1 }, { l: 2, r: 2, s: 0 }, { l: 1, r: 2, s: 1 }] as const;
const MAX_PARTES = 12;

export const textoPartes = (partes: readonly Parte[]) =>
  "m:" + partes.map((p) => `${p.t},${p.a.n},${p.b.n}${p.t === "r" ? `,${p.o}` : p.t === "s" ? `,${p.cerrado ? 1 : 0}` : ""}`).join(";");

function leerPartes(e: Extract<Ejercicio, { tipo: "armar" }>, s: string): Parte[] | null {
  if (!s.startsWith("m:") || s.length > 200) return null;
  const textos = s.slice(2).split(";");
  if (textos.length > MAX_PARTES) return null;
  const partes: Parte[] = [], caben = CABEN[e.nivel]!;
  const nodo = (t: string): Nodo => (t === "+" || t === "-" ? t : Number(t));
  for (const t of textos) {
    const m = /^([wrls]),([+-]|[0-8]),([+-]|[0-8])(?:,(\d{1,5}))?$/.exec(t);
    if (!m) return null;
    const tipo = m[1] as Parte["t"], o = m[4] === undefined ? undefined : Number(m[4]);
    if (tipo === "r" ? !e.ofrece.includes(o!) : tipo === "s" ? o !== 0 && o !== 1 : o !== undefined) return null;
    partes.push({ t: tipo, a: { n: nodo(m[2]!) }, b: { n: nodo(m[3]!) }, ...(tipo === "r" && { o }), ...(tipo === "s" && { cerrado: o === 1 }) });
  }
  return (["l", "r", "s"] as const).every((t) => partes.filter((p) => p.t === t).length <= caben[t]) ? partes : null;
}

// ------------------------------------------------------------------ juez
export function evaluarEjercicio(e: Ejercicio, jugada: string): Label | "corto" | "mal" | null {
  const p = jugada.replace(/#\d{1,6}$/, "");
  switch (e.tipo) {
    case "empuje": {
      if (p === "corto") return "corto";
      const f = /^f:(\d{1,3})$/.exec(p);
      if (f) {
        if (e.nivel !== 2 || !FUSIBLES.includes(Number(f[1]))) return null;
        const i = mA(e.v!, e.r), n = Number(f[1]); // vale todo el rango que dice el enunciado: 1,25 a 2 veces
        return n < i * 1.25 ? "poco" : n > i * 2 + 1e-9 ? "demasiado" : "correcto";
      }
      const m = /^v:(\d{1,2}(?:\.5)?)$/.exec(p);
      if (!m || Number(m[1]) > 20) return null;
      const v = Number(m[1]), i = mA(v, e.r);
      if (i > 30) return "se quema";
      if (e.nivel === 1) return i < e.min! ? "poco" : i > e.max! ? "demasiado" : "correcto";
      return e.nivel === 0 && v === e.v ? "correcto" : "mal";
    }
    case "freno": {
      // shortcut: la ronda corre en el cliente y aquí solo se juzgan los colores y el % en verde que reporta; simularla en el árbitro si hay ranking o premios.
      if (p === "quemada") return "se quema";
      const m = /^ok:(\d{1,11}),(\d{1,11}),(\d{1,11}):(\d{1,3})$/.exec(p);
      if (!m || Number(m[4]) > 100) return null;
      if (e.pedido.some((r, k) => Number(m[k + 1]) !== r)) return "mal"; // pintó otra cosa
      return Number(m[4]) < VERDE_MIN ? "poco" : "correcto"; // aguantar sin quemar no basta
    }
    case "reparar": {
      if (p === "int") return "se quema";
      if (p === "cap" || p === "rr") return "mal";
      const m = /^p:(\d{1,11})(:s)?$/.exec(p);
      if (!m) return null;
      const ohm = Number(m[1]), i = mA(e.v, Math.max(ohm, 20));
      if (i > 30) return "se quema";
      if (reparaBien(e, ohm)) return m[2] ? "correcto" : "mal"; // falta el interruptor
      return i < 10 ? "poco" : i > 20 ? "demasiado" : "mal";
    }
    case "linterna": {
      if (p === "x:fusible" || p === "x:cable") return e.falla === p.slice(2) ? "correcto" : "mal";
      if (p === "x:luz") return e.falla === "luz" || e.falla === "al_reves" ? "correcto" : "mal";
      if (p === "x:giro") return e.falla === "al_reves" ? "correcto" : "mal";
      const m = /^x:r(\d{1,6})$/.exec(p);
      if (!m || !e.repuestos.includes(Number(m[1]))) return null;
      if (e.falla !== "resistencia" && e.falla !== "valor") return "mal";
      return Number(m[1]) === e.r ? "correcto" : zonaLuz(mA(e.v, Number(m[1]))) === "quema" ? "se quema" : "mal"; // la décima parte deja pasar de más
    }
    case "armar": {
      const partes = leerPartes(e, p);
      if (!partes) return null;
      const luces = partes.filter((x) => x.t === "l"), rs = (luces.length ? luces : [undefined]).map((l) => evalua(partes, l).estado);
      if (rs.includes("corto")) return "corto";
      if (rs.includes("quema")) return "se quema";
      return cumple(partes, e.nivel, e.plano) && (e.nivel === 3 || rs.every((r) => r === "encendida")) ? "correcto" : "mal";
    }
  }
}

// ------------------------------------------------------------------ jugadas (bot y pruebas)
const COMERCIALES = [150, 180, 220, 270, 330, 390, 470, 560, 680, 820, 1000, 1200];
const parte = (t: Parte["t"], a: Nodo, b: Nodo, x: Partial<Parte> = {}): Parte => ({ t, a: { n: a }, b: { n: b }, ...x });
/** Un montaje que cumple cada nivel de armar, hecho con las piezas ofrecidas. */
function montajeBueno(e: Extract<Ejercicio, { tipo: "armar" }>): Parte[] {
  const sirve = (r: number) => { const i = mA(9, r); return i >= 5 && i <= 30; };
  const r = e.ofrece.find(sirve)!;
  if (e.nivel === 0) return [parte("r", "+", 0, { o: r }), parte("l", 0, 1), parte("w", 1, "-")];
  if (e.nivel === 1) return [parte("r", "+", 0, { o: r }), parte("l", 0, 1), parte("s", 1, "-", { cerrado: true })];
  if (e.nivel === 2) return [parte("r", "+", 0, { o: r }), parte("l", 0, 2), parte("w", 2, "-"), parte("r", "+", 3, { o: e.ofrece.filter(sirve).at(-1)! }), parte("l", 3, 4), parte("w", 4, "-")];
  return [parte("s", "+", 0, { cerrado: true }), parte("r", 0, 1, { o: e.plano![0] }), parte("r", 1, 2, { o: e.plano![1] }), parte("l", 2, 3), parte("w", 3, "-")];
}

/** Jugadas que se pueden intentar solo con lo que se ve (en la linterna no se sabe cuál es la buena sin medir). */
export function candidatos(e: EjercicioVisto): string[] {
  switch (e.tipo) {
    case "empuje": {
      if (e.nivel === 2) return FUSIBLES.map((f) => `f:${f}`);
      if (e.nivel === 0) return [`v:${e.v}`, `v:${e.v! - 3}`, `v:${e.v! + 4}`, "v:18"];
      const todos = Array.from({ length: 41 }, (_, k) => k / 2), buenos = todos.filter((v) => { const i = mA(v, e.r); return i >= e.min! && i <= e.max!; });
      return [`v:${buenos[Math.floor(buenos.length / 2)]}`, `v:${Math.max(0, buenos[0]! - 1.5)}`, `v:${Math.min(20, buenos.at(-1)! + 1.5)}`, "v:20"];
    }
    case "freno": return [`ok:${e.pedido.join()}:90`, `ok:${e.pedido[0]! * 10},${e.pedido[1]},${e.pedido[2]}:90`, "quemada"];
    case "reparar": return [`p:${e.dado ?? COMERCIALES.find((r) => reparaBien(e, r))}:s`, "p:4700", "int", "cap"];
    case "linterna": return e.alReves ? ["x:giro"] : e.puesta !== e.r ? [`x:r${e.r}`] : ["x:fusible", `x:r${e.r}`, "x:luz", "x:cable"];
    case "armar": {
      const bueno = montajeBueno(e);
      return [textoPartes(bueno), textoPartes(bueno.slice(0, -1)), textoPartes(bueno.map((p) => (p.t === "l" ? { ...p, a: p.b, b: p.a } : p))), "m:w,+,-"];
    }
  }
}
