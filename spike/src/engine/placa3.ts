/**
 * Nivel 3, «placa experta» (familia `placa3`). Biblioteca pura (árbitro, generador, bot y cliente).
 *
 * Protoboard real reducida: 4 filas; cada fila tiene una TIRA de 5 agujeros conectados a cada lado del canal central
 * (columnas 0-4 = izquierda «I», 5-9 = derecha «D»; el canal aísla los dos lados) y dos rieles largos: + a la izquierda y − a la derecha
 * (8 agujeros cada uno, k = 0..7, dos por fila). La batería está fija en los rieles.
 *
 * Una pieza ocupa dos agujeros en vertical: (f, c) y (f+1, c); sus dos patas quedan en tiras distintas. LED y diodo tienen polaridad:
 * el ánodo va arriba salvo que la pieza esté girada (`g`). Un cable une dos agujeros. Cada agujero admite una sola pata o punta de cable.
 *
 * La jugada viaja como texto: «id@f,c[^];…|h1>h2;…» (piezas | cables), p. ej. «R:470:1@0,0;L:rojo:1@1,1^|+0>0,4;2,4>-2».
 * El árbitro la decodifica (dato no fiable: se valida todo), arma el netlist con la conectividad de la placa, lo resuelve con circuit.ts
 * y comprueba el OBJETIVO del problema, no posiciones: vale cualquier montaje que lo cumpla.
 *
 * Modelo DC (supuestos documentados): cada LED cae lo de su color (LED_VF_COLOR en circuit.ts), interruptor y pulsador cerrados = cable y abiertos = nada,
 * capacitor = circuito abierto (CC estacionaria), LED dañado si soporta > 5 V en inversa; para eso, solo al probar la batería invertida,
 * cada LED fuga 1 MΩ y cada diodo 100 MΩ (el diodo en serie se queda casi toda la tensión inversa).
 */
import { classify, ledLabel, LAMP_OHMS, MOTOR_OHMS, R_INTERNA, solve, type ColorLed, type Part, type SolveResult } from "./circuit.js";
import type { Verdict } from "../protocol.js";
import { esPintada, idPintada, PINTABLE } from "./pintada.js";

export const FILAS = 4, COLUMNAS = 10, MITAD = 5, RIEL = 8;
export const LED_INVERSA_MAX = 5;
export type Hoyo = string;
export interface Puesta { id: string; f: number; c: number; g: boolean }
export interface Montaje3 { piezas: Puesta[]; cables: [Hoyo, Hoyo][]; /** Pila elegida por el alumno; solo cuenta en zonas `ajustable`. */ v?: number }
/** Pilas que se pueden poner en una fuente ajustable (2, 3 y 4 pilas AA, la de 9 V y 8 AA). */
export const PILAS = [3, 4.5, 6, 9, 12] as const;
export const voltsDe = (z: { volts: number; ajustable?: boolean }, m?: Pick<Montaje3, "v"> | null) => (z.ajustable && m?.v) || z.volts;
/** La pila siguiente (`paso` 1) o anterior (-1); en los extremos se queda. */
export const otraPila = (v: number, paso: 1 | -1) => (paso > 0 ? PILAS.find((p) => p > v) : [...PILAS].reverse().find((p) => p < v)) ?? v;

/** Catálogo: «tipo:valor:n». R = resistencia (Ω), L = LED (color), D = diodo, S = interruptor («int») o pulsador («pul»), C = capacitor,
 * F = foco, M = motor, U = fusible (amperios). Los tres últimos son de la Placa libre (26-nov): gabinetes Luces, Motor y Protección. */
export const VALORES_R = [100, 150, 220, 330, 470, 560, 680, 1000, 1500, 2200] as const;
export const CATALOGO: readonly string[] = [
  ...VALORES_R.flatMap((v) => [1, 2].map((n) => `R:${v}:${n}`)),
  "L:rojo:1", "L:rojo:2", "L:verde:1", "L:amarillo:1", "D:1N4007:1", "S:int:1", "S:pul:1", "C:100uF:1",
  "F:foco:1", "F:foco:2", "M:motor:1", "U:0.5:1", "U:0.1:1",
];
export const tipoDe = (id: string) => id[0] as "R" | "L" | "D" | "S" | "C" | "F" | "M" | "U";
export const valorDe = (id: string) => id.split(":")[1]!;
export const polar = (id: string) => tipoDe(id) === "L" || tipoDe(id) === "D";

const RE_HOYO = /^(?:([0-3]),([0-9])|([+-])([0-7]))$/;
export const esHoyo = (h: unknown): h is Hoyo => typeof h === "string" && RE_HOYO.test(h);
/** Nodo eléctrico de un agujero: «+», «-» o la tira «fI» / «fD». */
export function nodoDe(h: Hoyo): string {
  const m = RE_HOYO.exec(h)!;
  return m[3] ? m[3] : `${m[1]}${Number(m[2]) < MITAD ? "I" : "D"}`;
}
/** Índice de nodo para el motor: − = 0 (tierra), + = 1, tiras 2..9. */
const indice = (n: string) => (n === "-" ? 0 : n === "+" ? 1 : 2 + Number(n[0]) * 2 + (n[1] === "D" ? 1 : 0));
export const patas = (p: Puesta): [Hoyo, Hoyo] => {
  const arriba = `${p.f},${p.c}`, abajo = `${p.f + 1},${p.c}`;
  return p.g ? [abajo, arriba] : [arriba, abajo];
};

export const codificar = (m: Montaje3) =>
  `${m.piezas.map((p) => `${p.id}@${p.f},${p.c}${p.g ? "^" : ""}`).join(";")}|${m.cables.map(([a, b]) => `${a}>${b}`).join(";")}${m.v ? `|${m.v}` : ""}`;

const RE_PIEZA = /^([RLDSCFMU]:[\w.]+:\d)@([0-2]),([0-9])(\^?)$/;
const MAX_JUGADA = 2000, MAX_CABLES = 24;
/** Jugada del cliente → montaje; null si no es válida (formato, piezas fuera de la gaveta, repetidas, agujeros ocupados dos veces). */
export function decodificar(s: unknown, opciones: readonly string[]): Montaje3 | null {
  if (typeof s !== "string" || s.length > MAX_JUGADA) return null;
  const partes = s.split("|");
  const v = partes.length === 3 ? PILAS.find((p) => String(p) === partes[2]) : undefined;
  if (partes.length !== 2 && !v) return null;
  const piezas: Puesta[] = [], cables: [Hoyo, Hoyo][] = [], usados = new Set<string>();
  const ocupar = (h: Hoyo) => !usados.has(h) && !!usados.add(h);
  for (const t of partes[0] ? partes[0].split(";") : []) {
    const m = RE_PIEZA.exec(t);
    // además de la gaveta, vale UNA resistencia pintada («R:470:9», ver pintada.ts) si la gaveta trae el comodín
    const pintada = opciones.includes(PINTABLE) && esPintada(m?.[1] ?? "") && !piezas.some((p) => esPintada(p.id));
    if (!m || !(opciones.includes(m[1]!) || pintada) || piezas.some((p) => p.id === m[1])) return null;
    const p = { id: m[1]!, f: Number(m[2]), c: Number(m[3]), g: m[4] === "^" };
    if (!patas(p).every(ocupar)) return null;
    piezas.push(p);
  }
  for (const t of partes[1] ? partes[1].split(";") : []) {
    const [a, b, ...resto] = t.split(">");
    if (resto.length || !esHoyo(a) || !esHoyo(b) || a === b || !ocupar(a) || !ocupar(b) || cables.length >= MAX_CABLES) return null;
    cables.push([a, b]);
  }
  return { piezas, cables, ...(v && { v }) };
}

interface Red { parts: Part[]; leds: Map<string, number>; /** Índice de cada foco, motor y LED. */ cargas: Map<string, number> }
/** Netlist del montaje. `abiertos`: interruptores abiertos; `inversa`: batería al revés con las fugas de LED y diodo; `sinFusible`: fusibles quitados. */
function red(m: Montaje3, volts: number, o: { abiertos?: boolean; inversa?: boolean; sinFusible?: boolean } = {}): Red {
  const parts: Part[] = [o.inversa ? { kind: "battery", a: 0, b: 1, volts } : { kind: "battery", a: 1, b: 0, volts }];
  const leds = new Map<string, number>(), cargas = new Map<string, number>();
  for (const p of m.piezas) {
    const [a, b] = patas(p).map((h) => indice(nodoDe(h))) as [number, number], t = tipoDe(p.id);
    if (t === "F" || t === "M" || t === "L") cargas.set(p.id, parts.length);
    if (t === "R") parts.push({ kind: "resistor", a, b, ohms: Number(valorDe(p.id)) });
    else if (t === "F" || t === "M") parts.push({ kind: t === "F" ? "lamp" : "motor", a, b });
    else if (t === "U") { if (!o.sinFusible) parts.push({ kind: "fuse", a, b, maxA: Number(valorDe(p.id)) }); }
    else if (t === "L" || t === "D") {
      if (t === "L") leds.set(p.id, parts.length);
      parts.push(t === "L" ? { kind: "led", a, b, color: valorDe(p.id) as ColorLed } : { kind: "diode", a, b });
      if (o.inversa) parts.push({ kind: "resistor", a, b, ohms: t === "L" ? 1e6 : 1e8 });
    } else if (t === "S" && !o.abiertos) parts.push({ kind: "wire", a, b });
    // C: abierto en CC; S abierto: nada
  }
  for (const [x, y] of m.cables) parts.push({ kind: "wire", a: indice(nodoDe(x)), b: indice(nodoDe(y)) });
  return { parts, leds, cargas };
}

/** Corriente de cada pieza (por id) y cable (por índice) con los interruptores cerrados, en amperios y con signo (de la pata de arriba / primer
 * agujero a la otra): el cliente la dibuja para que se VEA qué está unido y por dónde pasa energía (27-nov). No juzga el montaje. */
export function corrientes3(m: Montaje3, volts: number): { corto: boolean; piezas: Record<string, number>; cables: number[] } {
  const n = red(m, volts), r = solve(n.parts);
  if (r.short) return { corto: true, piezas: {}, cables: m.cables.map(() => 0) };
  let k = 1; // parts[0] es la batería; cada pieza (menos el capacitor) y cada cable añaden una parte, en orden
  const piezas = Object.fromEntries(m.piezas.map((p) => {
    if (tipoDe(p.id) === "C") return [p.id, 0];
    const a = r.parts[k++]!.amps;
    return [p.id, p.g && !polar(p.id) ? -a : a]; // LED y diodo ya van de ánodo a cátodo según sus patas
  }));
  return { corto: false, piezas, cables: m.cables.map(() => r.parts[k++]!.amps) };
}

/** Daño EN VIVO (solo visual: el árbitro sigue juzgando el montaje entero): LED que se queman en cuanto el lazo se cierra con más corriente de la que
 * aguanta (`ledLabel` = «se quema»). `ya` = LED ya quemados: abren el circuito. Se repite porque al caer un LED sus vecinos en paralelo reciben más.
 * Devuelve los LED que se queman AHORA, con los amperios que los quemaron. Lazo abierto, LED al revés o corto (sin cifras) no queman nada. */
export function dañoLive(m: Montaje3, volts: number, ya: ReadonlySet<string> = new Set()): { id: string; amps: number }[] {
  const nuevos: { id: string; amps: number }[] = [], caidos = new Set(ya);
  for (let vuelta = 0; vuelta < m.piezas.length; vuelta++) {
    const flujo = corrientes3({ ...m, piezas: m.piezas.filter((p) => !caidos.has(p.id)) }, volts);
    const queman = m.piezas.filter((p) => tipoDe(p.id) === "L" && !caidos.has(p.id) && ledLabel(Math.abs(flujo.piezas[p.id] ?? 0)) === "se quema");
    if (!queman.length) break;
    for (const p of queman) { caidos.add(p.id); nuevos.push({ id: p.id, amps: Math.abs(flujo.piezas[p.id]!) }); }
  }
  return nuevos;
}

/** Objetivo eléctrico de un problema (lo arma `objetivoDe`; no viaja: se deduce del enunciado y de la gaveta). */
export interface Objetivo {
  /** LED que deben encender bien (10-20 mA) con los interruptores cerrados. */
  leds: string[];
  /** Con los interruptores abiertos estos LED se apagan (< 1 mA) y los demás de `leds` siguen bien. */
  apaga?: string[];
  /** Los LED de `leds` en serie (quitar uno apaga al otro). */
  serie?: boolean;
  /** Cada LED de `leds` con su propia rama: quitar uno no cambia la corriente de los demás más de un 10 %. */
  independientes?: boolean;
  /** Con la batería invertida ningún LED soporta más de 5 V en inversa. */
  inversa?: boolean;
  /** Focos que deben dar toda su luz (≥ 90 % de la corriente con la batería sola). Con `independientes`, cuentan como los LED. */
  focos?: string[];
  /** Motores que giran (≥ 90 %) con los interruptores cerrados y se paran (< 10 mA) abiertos. */
  motores?: string[];
  /** Hay un fusible y, quitándolo, se apaga todo: toda la corriente pasa por él (un corto lo fundiría). */
  fusible?: boolean;
}
/** Corriente de un foco o un motor solo con la batería (A). */
const pleno = (t: "F" | "M", volts: number) => volts / ((t === "F" ? LAMP_OHMS : MOTOR_OHMS) + R_INTERNA);

const RANGO: Verdict[] = ["correcto", "poco", "mal", "demasiado", "se quema", "corto"];
const ma = (r: SolveResult & { short: false }, i: number) => Math.abs(r.parts[i]!.amps) * 1000;

/** Veredicto del montaje contra el objetivo: corto > se quema > demasiado > mal (conectado) > poco > correcto. Sin decir qué conexión falla. */
export function evaluarMontaje(m: Montaje3, volts: number, obj: Objetivo): Verdict {
  let peor: Verdict = "correcto";
  const subir = (v: Verdict) => { if (RANGO.indexOf(v) > RANGO.indexOf(peor)) peor = v; };
  const quemados = (n: Red, r: SolveResult & { short: false }) => {
    for (const i of n.leds.values()) { const l = r.parts[i]!.label; if (l === "se quema" || l === "demasiado") subir(l); }
  };
  const base = red(m, volts), r = solve(base.parts);
  if (r.short) return "corto";
  quemados(base, r);
  const idx = obj.leds.map((id) => base.leds.get(id));
  for (const i of idx) {
    if (i === undefined || ma(r, i) < 0.5) subir("mal");
    else if (ma(r, i) < 10) subir("poco");
  }
  const enMarcha = (rr: SolveResult & { short: false }, i: number, id: string) => Math.abs(rr.parts[i]!.amps) >= 0.9 * pleno(tipoDe(id) as "F" | "M", volts);
  for (const id of [...obj.focos ?? [], ...obj.motores ?? []]) {
    const i = base.cargas.get(id);
    if (i === undefined || ma(r, i) < 10) subir("mal");
    else if (!enMarcha(r, i, id)) subir("poco");
  }
  const todos = [...idx, ...(obj.focos ?? []).map((id) => base.cargas.get(id))].every((i) => i !== undefined)
    ? [...(idx as number[]), ...(obj.focos ?? []).map((id) => base.cargas.get(id)!)] : null;
  if (obj.apaga) {
    const ab = red(m, volts, { abiertos: true }), ra = solve(ab.parts);
    if (ra.short) return "corto";
    quemados(ab, ra);
    for (const id of obj.leds) {
      const i = ab.leds.get(id);
      if (i === undefined) continue;
      if (obj.apaga.includes(id) ? ma(ra, i) >= 1 : ra.parts[i]!.label !== "correcto") subir("mal");
    }
    for (const id of obj.motores ?? []) { const i = ab.cargas.get(id); if (i !== undefined && ma(ra, i) >= 10) subir("mal"); } // el interruptor no lo para
  }
  if (obj.fusible) {
    if (!m.piezas.some((p) => tipoDe(p.id) === "U")) subir("mal");
    const sf = red(m, volts, { sinFusible: true }), rs = solve(sf.parts);
    if (rs.short || [...sf.cargas.values()].some((i) => ma(rs, i) >= 1)) subir("mal"); // algo sigue encendido sin el fusible: no protege todo
  }
  if (obj.serie && todos && classify(base.parts, todos) !== "serie") subir("mal");
  if (obj.independientes && todos) {
    for (const i of todos) {
      const sin = solve(base.parts.filter((_, k) => k !== i));
      if (sin.short) return "corto";
      for (const j of todos) if (j !== i && Math.abs(ma(sin, j > i ? j - 1 : j) - ma(r, j)) > 0.1 * ma(r, j)) subir(obj.focos ? "poco" : "mal"); // focos en serie: brillan poco
    }
  }
  if (obj.inversa) {
    const inv = red(m, volts, { inversa: true }), ri = solve(inv.parts);
    if (ri.short) return "corto";
    for (const i of inv.leds.values()) {
      const p = inv.parts[i]!;
      if (ri.parts[i]!.label === "se quema") subir("se quema");
      if (ri.nodes[p.b]! - ri.nodes[p.a]! > LED_INVERSA_MAX) subir("mal");
    }
  }
  return peor;
}

// ---------------------------------------------------------------- Problemas-plantilla

export type Plantilla = "led" | "interruptor" | "dosR" | "serie2" | "paralelo2" | "protegido" | "soloRojo" | "luces" | "motor" | "proteccion";
/** Enunciados (lo único del problema que viaja, junto a batería y piezas). Orden = dificultad creciente. */
export const ENUNCIADOS: Record<Plantilla, string> = {
  led: "Enciende el LED sin quemarlo",
  interruptor: "Enciende el LED con el interruptor",
  dosR: "Con dos resistencias, enciende el LED",
  serie2: "Dos LED en serie, con una resistencia",
  paralelo2: "Dos LED en paralelo, cada uno con su resistencia",
  protegido: "Protege el LED de la polaridad invertida",
  soloRojo: "El interruptor debe apagar solo el LED rojo",
  luces: "Enciende los dos focos: si uno falla, el otro sigue",
  motor: "El interruptor mueve el motor y un LED avisa que hay tensión", // sin «;»: la fuente pixel no lo tiene
  proteccion: "Motor con interruptor y LED de aviso, todo tras el fusible",
};
export const PLANTILLAS = Object.keys(ENUNCIADOS) as Plantilla[];
/** Gabinetes de la Placa libre (26-nov), por etapa: 1 y 2 en nivel 2 (antes «Placa» e «Interruptor»), 3 en nivel 3 con los problemas de la placa experta. */
export const GABINETES = ["luces", "motor", "proteccion"] as const satisfies readonly Plantilla[];
/** Problemas del nivel 3: los de la placa experta y el gabinete 3. */
export const PLANTILLAS_N3: readonly Plantilla[] = PLANTILLAS.filter((p) => p !== "luces" && p !== "motor");
export const plantillaDe = (enunciado: string | undefined): Plantilla | undefined =>
  PLANTILLAS.find((p) => ENUNCIADOS[p] === enunciado);

/** Objetivo a partir de la plantilla y de la gaveta (los LED que trae): lo mismo que entiende un jugador al leer el enunciado. */
export function objetivoDe(p: Plantilla, opciones: readonly string[]): Objetivo {
  const leds = opciones.filter((o) => tipoDe(o) === "L"), de = (t: string) => opciones.filter((o) => tipoDe(o) === t);
  switch (p) {
    case "luces": return { leds: [], focos: de("F"), independientes: true };
    case "motor": return { leds, motores: de("M"), apaga: [] };
    case "proteccion": return { leds, motores: de("M"), apaga: [], fusible: true };
    case "led": case "dosR": return { leds };
    case "interruptor": return { leds, apaga: leds };
    case "serie2": return { leds, serie: true };
    case "paralelo2": return { leds, independientes: true };
    case "protegido": return { leds, inversa: true };
    case "soloRojo": return { leds, apaga: leds.filter((o) => valorDe(o) === "rojo") };
  }
}

// Montajes de referencia: cadena de piezas en serie en una mitad (pieza k en la columna k, filas k y k+1), del riel + a la tira de arriba y de la de abajo al −.
type Elem = string | [string, string]; // pieza o dos en paralelo (mismas tiras)
/** Rama en serie desde + hasta −, en la mitad izquierda (lado 0) o derecha (1). `g`: ids que van girados. */
export function rama(elems: Elem[], lado: 0 | 1, g: string[] = []): Montaje3 {
  const piezas: Puesta[] = [];
  let col = lado ? MITAD : 0;
  elems.forEach((e, f) => { for (const id of typeof e === "string" ? [e] : e) piezas.push({ id, f, c: col++, g: g.includes(id) }); });
  const borne = lado ? COLUMNAS - 1 : MITAD - 1;
  return { piezas, cables: [[`+${lado}`, `0,${borne}`], [`${elems.length},${borne}`, `-${2 * elems.length + lado}`]] };
}
export const unir = (...ms: Montaje3[]): Montaje3 => ({ piezas: ms.flatMap((m) => m.piezas), cables: ms.flatMap((m) => m.cables) });
/** Gabinete 3: + → fusible → tira 1I; de ahí la rama del motor (interruptor y motor, a la izquierda) y, por un cable a 0D, la del LED (R y LED, a la derecha). */
export const trasFusible = (u: string, s: string, m: string, r: string, l: string): Montaje3 => ({
  piezas: [{ id: u, f: 0, c: 0, g: false }, { id: s, f: 1, c: 1, g: false }, { id: m, f: 2, c: 2, g: false }, { id: r, f: 0, c: 5, g: false }, { id: l, f: 1, c: 6, g: false }],
  cables: [["+0", "0,4"], ["3,4", "-6"], ["1,3", "0,9"], ["2,9", "-5"]],
});

export interface Problema {
  plantilla: Plantilla; volts: number; opciones: string[];
  /** Montaje de referencia (codificado): cumple el objetivo con la batería ±5 %. Nunca viaja. */
  solucion: string;
  /** Montajes trampa (codificados): nunca cumplen el objetivo, con ningún margen. Solo para validar el sorteo. */
  trampas: string[];
}

type Rnd = () => number;
const pick = <T>(rnd: Rnd, xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)]!;
function shuffle<T>(rnd: Rnd, xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
}
export const MARGEN = [1, 0.95, 1.05] as const;
const sirve = (m: Montaje3, v: number, obj: Objetivo) => MARGEN.every((f) => evaluarMontaje(m, v * f, obj) === "correcto");
const nunca = (m: Montaje3, v: number, obj: Objetivo) => MARGEN.every((f) => evaluarMontaje(m, v * f, obj) !== "correcto");

const R = (v: number, n = 1) => `R:${v}:${n}`;
const L1 = "L:rojo:1", L2 = "L:rojo:2", LV = "L:verde:1", D = "D:1N4007:1", C = "C:100uF:1", F1 = "F:foco:1", F2 = "F:foco:2", M = "M:motor:1", SI = "S:int:1";

/** Valores de R que sirven (todos los márgenes) y que nunca sirven en el montaje `armar(r)`. */
function partir(v: number, obj: Objetivo, armar: (r: number) => Montaje3) {
  const ok = VALORES_R.filter((r) => sirve(armar(r), v, obj)), no = VALORES_R.filter((r) => nunca(armar(r), v, obj));
  return { ok, no };
}

/** Sortea un problema de la plantilla: batería, piezas (con sobrantes y trampas), solución de referencia y trampas. null = este sorteo no sirve (se repite). */
function intentar(rnd: Rnd, p: Plantilla): Problema | null {
  const V = GABINETES.includes(p as "luces") ? 9 : pick(rnd, p === "dosR" || p === "serie2" ? [9, 12] : p === "protegido" ? [6, 9, 12] : [5, 9, 12]); // gabinetes: focos y motor de 9 V
  const sobra = (xs: string[]) => shuffle(rnd, xs).slice(0, 1 + Math.floor(rnd() * xs.length)); // 1..n sobrantes
  let opciones: string[], ref: Montaje3, trampas: Montaje3[];
  const obj = (ops: string[]) => objetivoDe(p, ops);
  switch (p) {
    case "led": {
      const o = obj([L1]), { ok, no } = partir(V, o, (r) => rama([R(r), L1], 0));
      if (!ok.length || no.length < 2) return null;
      const r = pick(rnd, ok), bajo = no.filter((x) => x < r), alto = no.filter((x) => x > r);
      if (!bajo.length || !alto.length) return null;
      const malas = [pick(rnd, bajo), pick(rnd, alto)];
      opciones = [R(r), ...malas.map((x) => R(x)), L1, ...sobra([C, "S:int:1"])];
      ref = rama([R(r), L1], 0);
      trampas = [...malas.map((x) => rama([R(x), L1], 0)), rama([R(r), L1], 0, [L1]), rama([C, L1], 0)];
      break;
    }
    case "interruptor": {
      const S = pick(rnd, ["S:int:1", "S:pul:1"]), o = obj([L1]), { ok, no } = partir(V, o, (r) => rama([S, R(r), L1], 0));
      if (!ok.length || !no.length) return null;
      const r = pick(rnd, ok), mala = pick(rnd, no);
      opciones = [S, R(r), R(mala), L1, ...sobra([C, D])];
      ref = rama([S, R(r), L1], 0);
      trampas = [
        rama([S, R(mala), L1], 0), rama([R(r), L1], 0), rama([C, R(r), L1], 0),
        { piezas: [...rama([R(r), L1], 0).piezas, { id: S, f: 1, c: 2, g: false }], cables: rama([R(r), L1], 0).cables }, // en paralelo con el LED
      ];
      break;
    }
    case "dosR": {
      const o = obj([L1]), solo = (r: number) => rama([R(r), L1], 0);
      const pares: { a: number; b: number; m: Montaje3 }[] = [];
      for (const a of VALORES_R) for (const b of VALORES_R) {
        if (b < a || !nunca(solo(a), V, o) || !nunca(solo(b), V, o)) continue;
        const na = a === b ? 2 : 1;
        for (const m of [rama([R(a), R(b, na), L1], 0), rama([[R(a), R(b, na)], L1], 0)]) if (sirve(m, V, o)) pares.push({ a, b, m });
      }
      if (!pares.length) return null;
      const par = pick(rnd, pares), ids = [R(par.a), R(par.b, par.a === par.b ? 2 : 1)];
      const extra = VALORES_R.filter((x) => x !== par.a && x !== par.b && nunca(solo(x), V, o));
      if (!extra.length) return null;
      const e = pick(rnd, extra);
      opciones = [...ids, R(e), L1, ...sobra([C, D])];
      ref = par.m;
      trampas = [par.a, par.b, e].map(solo);
      break;
    }
    case "serie2": {
      const o = obj([L1, L2]), { ok, no } = partir(V, o, (r) => rama([R(r), L1, L2], 0));
      if (!ok.length || !no.length) return null;
      const r = pick(rnd, ok), mala = pick(rnd, no);
      opciones = [R(r), R(mala), L1, L2, ...sobra([C, D, "S:int:1"])];
      ref = rama([R(r), L1, L2], 0);
      trampas = [rama([R(mala), L1, L2], 0), rama([R(r), [L1, L2]], 0), rama([R(r), L1, L2], 0, [L2])];
      break;
    }
    case "paralelo2": {
      const o = obj([L1, L2]), { ok, no } = partir(V, o, (r) => unir(rama([R(r), L1], 0), rama([R(r, 2), L2], 1)));
      if (!ok.length || !no.length) return null;
      const r = pick(rnd, ok), mala = pick(rnd, no.filter((x) => x !== r));
      opciones = [R(r), R(r, 2), R(mala), L1, L2, ...sobra([C, "S:int:1"])];
      ref = unir(rama([R(r), L1], 0), rama([R(r, 2), L2], 1));
      // trampas: una rama con la R mala, los dos LED compartiendo una R (no son independientes) y los dos en serie
      trampas = [unir(rama([R(mala), L1], 0), rama([R(r, 2), L2], 1)), rama([R(r), [L1, L2]], 0), rama([R(r), L1, L2], 0)];
      break;
    }
    case "protegido": {
      const o = obj([L1]), { ok, no } = partir(V, o, (r) => rama([R(r), D, L1], 0));
      if (!ok.length || !no.length) return null;
      const r = pick(rnd, ok), mala = pick(rnd, no);
      opciones = [R(r), R(mala), D, L1, ...sobra([C, "S:int:1"])];
      ref = rama([R(r), D, L1], 0);
      trampas = [rama([R(mala), D, L1], 0), rama([R(r), L1], 0), rama([R(r), D, L1], 0, [D]), rama([R(r), C, L1], 0)];
      break;
    }
    case "luces": { // los dos focos en paralelo; la R sobra (con ella un foco brilla poco)
      const r = pick(rnd, [100, 220, 470]);
      opciones = [F1, F2, R(r)];
      ref = unir(rama([F1], 0), rama([F2], 1));
      trampas = [rama([F1, F2], 0), unir(rama([R(r), F1], 0), rama([F2], 1)), rama([F1], 0)]; // en serie, uno con R, uno solo
      break;
    }
    case "motor": case "proteccion": { // rama del motor con el interruptor y rama del LED (con su R) siempre encendida; en el 3, todo tras el fusible
      const o = objetivoDe("motor", [L1, M]), { ok, no } = partir(V, o, (r) => unir(rama([SI, M], 0), rama([R(r), L1], 1)));
      if (!ok.length || !no.length) return null;
      const r = pick(rnd, ok), mala = pick(rnd, no);
      const libre = (rr: number) => unir(rama([SI, M], 0), rama([R(rr), L1], 1));
      if (p === "motor") {
        opciones = [SI, M, L1, R(r), R(mala), F1];
        ref = libre(r);
        trampas = [libre(mala), unir(rama([M], 0), rama([R(r), L1], 1)), unir(rama([SI, R(r), L1], 0), rama([M], 1)), rama([SI, M, L1], 0)];
      } else {
        opciones = [SI, M, L1, R(r), R(mala), "U:0.5:1", "U:0.1:1", D];
        ref = trasFusible("U:0.5:1", SI, M, R(r), L1);
        trampas = [libre(r), trasFusible("U:0.1:1", SI, M, R(r), L1), trasFusible("U:0.5:1", SI, M, R(mala), L1), unir(rama([SI, M], 0), rama(["U:0.5:1", R(r), L1], 1))];
      }
      break;
    }
    case "soloRojo": {
      const S = "S:int:1", o = obj([L1, LV]);
      const armar = (r: number) => unir(rama([S, R(r), L1], 0), rama([R(r, 2), LV], 1));
      const { ok, no } = partir(V, o, armar);
      if (!ok.length || !no.length) return null;
      const r = pick(rnd, ok), mala = pick(rnd, no.filter((x) => x !== r));
      opciones = [S, R(r), R(r, 2), R(mala), L1, LV, ...sobra([C, D])];
      ref = armar(r);
      // interruptor común a las dos ramas: tras S, un cable lleva la tira de abajo de S a la rama verde
      const comun: Montaje3 = { piezas: [...rama([S, R(r), L1], 0).piezas, { id: R(r, 2), f: 0, c: 5, g: false }, { id: LV, f: 1, c: 6, g: false }],
        cables: [["+0", "0,4"], ["1,4", "0,9"], ["3,4", "-6"], ["2,9", "-5"]] };
      trampas = [comun, unir(rama([R(r), L1], 0), rama([S, R(r, 2), LV], 1)), unir(rama([S, R(mala), L1], 0), rama([R(r, 2), LV], 1)), unir(rama([C, R(r), L1], 0), rama([R(r, 2), LV], 1))];
      break;
    }
  }
  opciones = shuffle(rnd, opciones);
  trampas = trampas.filter((t) => t.piezas.every((x) => opciones.includes(x.id))); // la trampa del capacitor solo si salió de sobrante
  const objetivo = obj(opciones);
  if (!sirve(ref, V, objetivo) || !trampas.every((t) => nunca(t, V, objetivo))) return null;
  return { plantilla: p, volts: V, opciones, solucion: codificar(ref), trampas: trampas.map(codificar) };
}

export function sortearProblema(rnd: Rnd, p: Plantilla = pick(rnd, PLANTILLAS_N3)): Problema {
  for (let i = 0; i < 200; i++) { const x = intentar(rnd, p); if (x) return x; }
  throw new Error(`sin problema válido para placa3/${p}`);
}

/** null si el problema es válido: piezas del catálogo y sin repetir, la referencia cumple con ±5 % y ninguna trampa cumple con ningún margen. */
export function validarProblema(z: { volts: number; ajustable?: boolean; opciones: readonly string[]; solucion: string; trampas?: readonly string[]; plantilla?: string; esquema?: string }): string | null {
  const p = z.plantilla as Plantilla | undefined;
  if (!p || !(p in ENUNCIADOS)) return "plantilla desconocida";
  if (new Set(z.opciones).size !== z.opciones.length || !z.opciones.every((o) => CATALOGO.includes(o) || o === PINTABLE)) return "piezas repetidas o fuera de catálogo";
  const obj = objetivoDe(p, z.opciones), ref = decodificar(z.solucion, z.opciones);
  if (!ref || !sirve(ref, voltsDe(z, ref), obj)) return `placa3/${p} ${z.volts} V: la referencia no cumple`;
  if (z.esquema && !calca(ref, z.esquema, voltsDe(z, ref))) return `placa3/${p}: la referencia no es el plano`;
  for (const t of z.trampas ?? []) {
    const m = decodificar(t, z.opciones);
    if (!m || !nunca(m, voltsDe(z, m), obj)) return `placa3/${p} ${z.volts} V: una trampa valida (${t})`;
  }
  return null;
}

/** Veredicto de una jugada (lo que hace el árbitro con TestMsg.pieza). Jugada no decodificable = «mal». */
export function evaluarPlaca3(z: { volts: number; ajustable?: boolean; plantilla?: string; opciones?: readonly string[]; esquema?: string }, jugada: string): Verdict {
  const p = z.plantilla as Plantilla | undefined, m = decodificar(jugada, z.opciones ?? []);
  if (!p || !m) return "mal";
  const v = evaluarMontaje(m, voltsDe(z, m), objetivoDe(p, z.opciones ?? []));
  // con plano no basta con que funcione: tiene que ser ese circuito
  return v === "correcto" && z.esquema && !calca(m, z.esquema, voltsDe(z, m)) ? "mal" : v;
}

/**
 * Montajes que prueba el bot (cliente/src/contraBot.ts), solo con lo visible: entiende la FORMA que pide el enunciado (como un estudiante que
 * lee el problema) y busca con el solver qué piezas de la gaveta poner en cada papel; añade las variantes de forma típicas de un error
 * (pieza girada, interruptor en paralelo, sin diodo, una R común…). Son pocas decenas o cientos de combinaciones.
 */
export function candidatosPlaca3(p: Plantilla | undefined, opciones: readonly string[], conPilas?: string): Montaje3[] {
  const dado = conPilas ? decodificar(conPilas, opciones) : null; // fuente ajustable: el montaje viene dado y solo se elige la pila
  if (dado) return PILAS.map((v) => ({ ...dado, v }));
  const de = (t: string) => opciones.filter((o) => o !== PINTABLE && tipoDe(o) === t), hechas = de("R"), Rs = hechas.length || !opciones.includes(PINTABLE) ? hechas : VALORES_R.map(idPintada), Ls = de("L"), Ss = [...de("S"), ...de("C")], Ds = [...de("D"), ...de("C")];
  const out: Montaje3[] = [], L = Ls[0], Fs = de("F"), Ms = de("M"), Us = de("U");
  if (p === "luces" && Fs[1]) return [rama([Fs[0]!, Fs[1]], 0), ...Rs.map((r) => unir(rama([r, Fs[0]!], 0), rama([Fs[1]!], 1))), unir(rama([Fs[0]!], 0), rama([Fs[1]], 1))]; // sin LED
  if (!L) return out;
  const pares = Rs.flatMap((a, i) => Rs.slice(i + 1).map((b) => [a, b] as const));
  if ((p === "motor" || p === "proteccion") && Ms[0] && L) {
    for (const s of de("S")) for (const r of Rs) {
      out.push(unir(rama([Ms[0]], 0), rama([r, L], 1)), unir(rama([s, Ms[0]], 0), rama([r, L], 1)));
      for (const u of Us) out.push(trasFusible(u, s, Ms[0], r, L));
    }
    return out;
  }
  switch (p) {
    case "led": for (const r of [...Rs, ...de("C")]) out.push(rama([r, L], 0), rama([r, L], 0, [L])); break;
    case "interruptor": for (const r of Rs) { out.push(rama([r, L], 0)); for (const s of Ss) out.push(rama([s, r, L], 0), { piezas: [...rama([r, L], 0).piezas, { id: s, f: 1, c: 2, g: false }], cables: rama([r, L], 0).cables }); } break;
    case "dosR": for (const r of Rs) out.push(rama([r, L], 0)); for (const [a, b] of pares) out.push(rama([a, b, L], 0), rama([[a, b], L], 0)); break;
    case "serie2": if (Ls[1]) for (const r of Rs) out.push(rama([r, L, Ls[1]], 0), rama([r, [L, Ls[1]]], 0)); break;
    case "paralelo2": if (Ls[1]) { for (const r of Rs) out.push(rama([r, [L, Ls[1]]], 0)); for (const [a, b] of pares) out.push(unir(rama([a, L], 0), rama([b, Ls[1]], 1))); } break;
    case "protegido": for (const r of Rs) { out.push(rama([r, L], 0)); for (const d of Ds) out.push(rama([r, d, L], 0), rama([r, d, L], 0, [d])); } break;
    case "soloRojo": {
      const rojo = Ls.find((o) => valorDe(o) === "rojo"), otro = Ls.find((o) => o !== rojo);
      if (rojo && otro) for (const s of Ss) for (const [a, b] of [...pares, ...pares.map(([x, y]) => [y, x] as const)]) out.push(unir(rama([s, a, rojo], 0), rama([b, otro], 1)), unir(rama([a, rojo], 0), rama([s, b, otro], 1)));
      break;
    }
  }
  return out;
}

// ---------------------------------------------------------------- Plano (esquema)

/** Un plano son sus ramas en paralelo entre + y −, cada una con sus piezas en serie: «S:int R:470 L:rojo/R:330 L:verde». */
export const clase = (id: string) => `${tipoDe(id)}:${valorDe(id)}`;
export const ramasDe = (esquema: string) => esquema.split("/").map((r) => r.split(" "));
/** El plano de un montaje de referencia armado con `rama` (una rama por mitad, de arriba abajo). */
export const esquemaDe = (m: Montaje3) => [m.piezas.filter((p) => p.c < MITAD), m.piezas.filter((p) => p.c >= MITAD)]
  .filter((r) => r.length).map((r) => [...r].sort((a, b) => a.f - b.f).map((p) => clase(p.id)).join(" ")).join("/");
/** Montaje que dibuja el plano (máximo 2 ramas de 3 piezas). */
export function montajeDe(esquema: string): Montaje3 {
  const veces = new Map<string, number>();
  const ids = ramasDe(esquema).map((r) => r.map((c) => { const n = (veces.get(c) ?? 0) + 1; veces.set(c, n); return `${c}:${n}`; }));
  return unir(...ids.map((r, i) => rama(r, i as 0 | 1)));
}
/** Cómo se comporta el circuito: mA de cada clase de pieza entero, con los interruptores abiertos y quitando cada pieza.
 * Reordenar piezas en serie no la cambia; unirlas de otra forma, girar un LED o puentear una pieza sí. */
function huella(m: Montaje3, volts: number): string {
  const mA = (x: Montaje3) => {
    const f = corrientes3(x, volts);
    return f.corto ? "corto" : x.piezas.map((p) => `${clase(p.id)}=${Math.round(Math.abs(f.piezas[p.id] ?? 0) * 1000)}`).sort().join();
  };
  const sin = (fuera: (p: Puesta) => boolean) => mA({ ...m, piezas: m.piezas.filter((p) => !fuera(p)) });
  return [mA(m), sin((p) => tipoDe(p.id) === "S"), ...m.piezas.map((q) => `${clase(q.id)}:${sin((p) => p === q)}`).sort()].join("|");
}
const clases = (m: Montaje3) => m.piezas.map((p) => clase(p.id)).sort();
/** ¿El montaje es el circuito del plano? Mismas piezas (ni una más) y mismas uniones. */
export function calca(m: Montaje3, esquema: string, volts: number): boolean {
  const ref = montajeDe(esquema);
  return clases(m).join() === clases(ref).join() && huella(m, volts) === huella(ref, volts);
}
const NOMBRE: Record<string, (v: string) => string> = {
  R: (v) => `resistencia de ${v} Ω`, L: (v) => `LED ${v}`, D: () => "diodo", S: (v) => (v === "pul" ? "pulsador" : "interruptor"), C: () => "capacitor",
};
export const nombreClase = (c: string) => { const [t, v] = c.split(":") as [string, string]; return NOMBRE[t]?.(v) ?? c; };
/** Qué separa lo armado del plano, en una frase para el alumno; null si ya coincide. */
export function difEsquema(m: Montaje3, esquema: string, volts: number): string | null {
  if (calca(m, esquema, volts)) return null;
  const faltan = ramasDe(esquema).flat(), sobran: string[] = [];
  for (const c of clases(m)) { const i = faltan.indexOf(c); if (i < 0) sobran.push(c); else faltan.splice(i, 1); }
  if (sobran.length) return `Sobra en la placa: ${nombreClase(sobran[0]!)}. No está así en el plano.`;
  if (faltan.length) return `Falta en la placa: ${nombreClase(faltan[0]!)}. Búscala en el plano.`;
  const girada = m.piezas.find((q) => polar(q.id) && calca({ ...m, piezas: m.piezas.map((p) => (p === q ? { ...p, g: !p.g } : p)) }, esquema, volts));
  if (girada) return `El ${nombreClase(clase(girada.id))} está al revés: el triángulo del plano apunta del + al -.`;
  const n = ramasDe(esquema).length;
  return `Están las piezas, pero unidas de otra forma. El plano tiene ${n === 1 ? "un solo camino" : `${n} caminos separados`} de + a -.`;
}

/** Probador de continuidad: 3 V con 1 kΩ en serie (igual que medir.ts). */
const PROBADOR_V = 3, PROBADOR_OHMS = 1000, PASA_A = 1e-6;
/** La continuidad pita por debajo de esto, como en un multímetro real. */
const PITA_OHMS = 50;
type Dial3 = "poco" | "correcto" | "demasiado";
export type ModoPlaca = "continuidad" | "tension" | "corriente" | "ohmios";
export type LecturaPlaca = { pasa: boolean; dial?: Dial3 } | { tension: "nada" | "parte" | "toda"; fraccion: number; voltios: number; dial?: Dial3 }
  | { amperios: number; dial?: Dial3 } | { /** null = «OL»: abierto. */ ohmios: number | null; dial?: Dial3 } | { /** Mal puesto el aparato: qué hacer. */ aviso: string; dial?: Dial3 };
/** Agujeros (índices de nodo) que los cables y los interruptores cerrados vuelven un mismo punto. */
function puntos(parts: Part[]): (n: number) => number {
  const padre = new Map<number, number>();
  const raiz = (n: number): number => { const q = padre.get(n); return q === undefined ? n : raiz(q); };
  for (const p of parts) if (p.kind === "wire") { const a = raiz(p.a), b = raiz(p.b); if (a !== b) padre.set(a, b); }
  return raiz;
}
/** Amperímetro: el aparato es un cable entre las puntas, así que solo vale metido EN SERIE, en un hueco del camino. En paralelo con
 * algo que ya conduce lo puentea (y en la pila hace corto): en vez de una cifra se explica el error. */
function amperimetro(parts: Part[], a: number, b: number): LecturaPlaca {
  const raiz = puntos(parts), x = raiz(a), y = raiz(b);
  if (x === y) return { aviso: "Es el mismo punto. Quita un cable y toca los dos lados del hueco." };
  const con = solve([...parts, { kind: "wire", a, b }]);
  if (con.short) return { aviso: "¡Corto! Así el amperímetro une + y - sin freno: se funde su fusible." };
  const leds = parts.flatMap((p, i) => (p.kind === "led" ? [con.parts[i]!.label!] : []));
  const sin = solve(parts);
  if (sin.short) return { aviso: "Hay un corto en la placa: arréglalo antes de medir." };
  // ¿Ya había un camino con corriente entre las puntas? Entonces no están en un hueco: el aparato quedó en paralelo.
  const vivos = parts.filter((p, i) => p.kind !== "wire" && Math.abs(sin.parts[i]!.amps) > 1e-5).map((p) => [raiz(p.a), raiz(p.b)] as const);
  const vistos = new Set([x]), cola = [x];
  while (cola.length) {
    const n = cola.pop()!;
    for (const [p, q] of vivos) for (const [de, hacia] of [[p, q], [q, p]]) if (de === n && !vistos.has(hacia!)) { vistos.add(hacia!); cola.push(hacia!); }
  }
  if (vistos.has(y)) return { aviso: leds.includes("se quema") ? "¡Cuidado! Así puenteas una pieza y el LED se quema. Mide en un hueco." : "En paralelo no vale. Quita un cable y mide en ese hueco." };
  const amperios = Math.round(Math.abs(con.parts.at(-1)!.amps) * 100000) / 100000;
  if (amperios > 0.2) return { aviso: "Pasan más de 200 mA: salta el fusible del amperímetro. Falta una resistencia o es muy pequeña.", ...(leds.length && { dial: "demasiado" as const }) };
  const dial = !leds.length || amperios === 0 ? undefined : leds.some((l) => l === "demasiado" || l === "se quema") ? "demasiado" as const : leds.includes("correcto") ? "correcto" as const : "poco" as const;
  return { amperios, ...(dial && { dial }) };
}
/** Óhmetro: pone su propia pila chica, así que el circuito tiene que estar apagado. Los LED y diodos no los atraviesa (marca «OL»). */
function ohmetro(parts: Part[], a: number, b: number, que = "Ω"): { aviso: string } | { ohmios: number | null } {
  const raiz = puntos(parts);
  const encendido = solve(parts);
  if (encendido.short || Math.abs(encendido.parts[0]!.amps) > 1e-5 || Math.abs((encendido.nodes[a] ?? 0) - (encendido.nodes[b] ?? 0)) > 0.05) {
    return { aviso: `Apaga primero: quita el cable de la barra +. Luego mide ${que}.` };
  }
  if (raiz(a) === raiz(b)) return { ohmios: 0 };
  const extra = 1 + Math.max(...parts.flatMap((p) => [p.a, p.b]), a, b, 9);
  const r = solve([...parts.slice(1).filter((p) => p.kind !== "led" && p.kind !== "diode"), { kind: "battery", a, b: extra, volts: PROBADOR_V }, { kind: "resistor", a: extra, b, ohms: PROBADOR_OHMS }]);
  const i = r.short ? 0 : Math.abs(r.parts.at(-1)!.amps);
  return { ohmios: i < PASA_A ? null : Math.round(PROBADOR_V / i - PROBADOR_OHMS - R_INTERNA) };
}
/**
 * Multímetro entre dos agujeros («h1~h2», rojo y negro) con los interruptores cerrados. `dial` = el del veredicto (correcto / poco / demasiado,
 * corto y quemado = demasiado) cuando el circuito cumple la forma del problema; «mal conectado» = sin dial (gris). null = punto no válido.
 */
export function medirPlaca3(z: { volts: number; ajustable?: boolean; plantilla?: string; opciones?: readonly string[]; esquema?: string }, jugada: string, modo: ModoPlaca, punto: string): LecturaPlaca | null {
  const m = decodificar(jugada, z.opciones ?? []), [ha, hb, ...resto] = punto.split("~");
  if (!m || resto.length || !esHoyo(ha) || !esHoyo(hb)) return null;
  const v = evaluarPlaca3(z, jugada), dial = v === "mal" ? undefined : v === "correcto" || v === "poco" ? v : "demasiado";
  const volts = voltsDe(z, m), n = red(m, volts), a = indice(nodoDe(ha)), b = indice(nodoDe(hb));
  if (modo === "corriente") return amperimetro(n.parts, a, b);
  if (modo === "ohmios") return ohmetro(n.parts, a, b);
  if (modo === "continuidad") { // mide como el óhmetro (circuito apagado, sin atravesar LED ni diodos) y pita solo casi sin resistencia
    const o = ohmetro(n.parts, a, b, "continuidad");
    return "aviso" in o ? o : { pasa: o.ohmios !== null && o.ohmios < PITA_OHMS, ...(dial && { dial }) };
  }
  const r = solve(n.parts);
  if (r.short) return { tension: "nada", fraccion: 0, voltios: 0, dial: "demasiado" };
  // una tira sin nada conectado no entra en la matriz: flota a 0 V
  const volt = (r.nodes[a] ?? 0) - (r.nodes[b] ?? 0), fr = Math.min(1, Math.abs(volt) / volts), sin = Math.abs(r.parts[0]!.amps) < 1e-4;
  // con signo, como el multímetro: punta roja en el lado de menos voltaje marca negativo («|| 0» evita «-0»)
  return { tension: fr < 0.05 ? "nada" : fr > 0.6 && sin ? "toda" : "parte", fraccion: Math.round(fr * 10) / 10, voltios: Math.round(Math.sign(volt) * Math.min(Math.abs(volt), volts) * 100) / 100 || 0, ...(dial && { dial }) };
}
