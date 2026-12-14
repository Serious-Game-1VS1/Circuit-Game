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
/** Filas de la placa de la nave (8-dic): tres zonas, una por nivel (3, 5 y 3 filas). Sus jugadas se decodifican con `filas` = FILAS_NAVE. */
export const FILAS_NAVE = 11;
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
  "F:foco:1", "F:foco:2", "M:motor:1", "U:0.5:1", "U:0.1:1", "C:4700uF:1",
];
export const tipoDe = (id: string) => id[0] as "R" | "L" | "D" | "S" | "C" | "F" | "M" | "U";
export const valorDe = (id: string) => id.split(":")[1]!;
/** LED, diodo y capacitor electrolítico: tienen sentido (pata + arriba salvo girada). */
export const polar = (id: string) => "LDC".includes(tipoDe(id));

const RE_HOYO = /^(?:(0|[1-9]\d?),([0-9])|([+-])(0|[1-9]\d?))$/;
/** Agujero de una placa de `filas` filas (FILAS la clásica, FILAS_NAVE la de la nave). */
export const esHoyo = (h: unknown, filas = FILAS): h is Hoyo =>
  typeof h === "string" && RE_HOYO.test(h) && (/^[+-]/.test(h) ? Number(h.slice(1)) < 2 * filas : Number(h.split(",")[0]) < filas);
/** Nodo eléctrico de un agujero: «+», «-» o la tira «fI» / «fD». */
export function nodoDe(h: Hoyo): string {
  const m = RE_HOYO.exec(h)!;
  return m[3] ? m[3] : `${m[1]}${Number(m[2]) < MITAD ? "I" : "D"}`;
}
/** Índice de nodo para el motor: − = 0 (tierra), + = 1, tiras 2.. (dos por fila). */
const indice = (n: string) => (n === "-" ? 0 : n === "+" ? 1 : 2 + Number(n.slice(0, -1)) * 2 + (n.endsWith("D") ? 1 : 0));
export const patas = (p: Puesta): [Hoyo, Hoyo] => {
  const arriba = `${p.f},${p.c}`, abajo = `${p.f + 1},${p.c}`;
  return p.g ? [abajo, arriba] : [arriba, abajo];
};

export const codificar = (m: Montaje3) =>
  `${m.piezas.map((p) => `${p.id}@${p.f},${p.c}${p.g ? "^" : ""}`).join(";")}|${m.cables.map(([a, b]) => `${a}>${b}`).join(";")}${m.v ? `|${m.v}` : ""}`;

const RE_PIEZA = /^([RLDSCFMU]:[\w.]+:\d)@(0|[1-9]\d?),([0-9])(\^?)$/;
const MAX_JUGADA = 2000, MAX_CABLES = 24;
/** Jugada del cliente → montaje; null si no es válida (formato, piezas fuera de la gaveta, repetidas, agujeros ocupados dos veces, fuera de las `filas`). */
export function decodificar(s: unknown, opciones: readonly string[], filas = FILAS): Montaje3 | null {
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
    if (!m || Number(m[2]) > filas - 2 || !(opciones.includes(m[1]!) || pintada) || piezas.some((p) => p.id === m[1])) return null;
    const p = { id: m[1]!, f: Number(m[2]), c: Number(m[3]), g: m[4] === "^" };
    if (!patas(p).every(ocupar)) return null;
    piezas.push(p);
  }
  for (const t of partes[1] ? partes[1].split(";") : []) {
    const [a, b, ...resto] = t.split(">");
    if (resto.length || !esHoyo(a, filas) || !esHoyo(b, filas) || a === b || !ocupar(a) || !ocupar(b) || cables.length >= MAX_CABLES) return null;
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
    else if (t === "F" || t === "M") parts.push({ kind: t === "F" ? "lamp" : "motor", a, b, ohms: ohmsDe(p.id) });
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
/** Foco o motor del modo Experto: «F:12_0.1:1» = 12 V y 0,1 A nominales (120 Ω); los demás («F:foco:1», «M:motor:1»), los de circuit.ts. */
export const nominal = (id: string) => { const m = /^[FM]:(\d+(?:\.\d+)?)_(\d+(?:\.\d+)?):/.exec(id); return m ? { v: Number(m[1]), a: Number(m[2]) } : null; };
export const ohmsDe = (id: string) => { const n = nominal(id); return n ? n.v / n.a : tipoDe(id) === "F" ? LAMP_OHMS : MOTOR_OHMS; };
/** Corriente de un foco o un motor solo con la batería (A). */
const pleno = (id: string, volts: number) => volts / (ohmsDe(id) + R_INTERNA);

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
  const enMarcha = (rr: SolveResult & { short: false }, i: number, id: string) => Math.abs(rr.parts[i]!.amps) >= 0.9 * pleno(id, volts);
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

/** «Que la nave no se apague» (8-dic, boceto): un solo circuito que crece por niveles y la tormenta final (ver al final del archivo). */
export const NAVE = ["nave1", "nave2", "nave3", "tormenta"] as const;
export type PlantillaNave = (typeof NAVE)[number];
export const esNave = (p: string | undefined): p is PlantillaNave => (NAVE as readonly string[]).includes(p ?? "");
/** Filas de la placa de un problema: las de la nave o las de la clásica. */
export const filasDe = (p: string | undefined) => (esNave(p) ? FILAS_NAVE : FILAS);
export type Plantilla = "led" | "interruptor" | "dosR" | "serie2" | "paralelo2" | "protegido" | "soloRojo" | "luces" | "motor" | "proteccion" | PlantillaNave;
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
  nave1: "Enciende los dos focos de la cabina con el interruptor",
  nave2: "Agrega un LED de emergencia que aguante un apagón",
  nave3: "Agrega el motor para despegar",
  tormenta: "Llega la tormenta: tu placa recibe los tres incidentes",
};
/** Problemas sorteables (los de la nave son fijos: `problemaNave`). */
export const PLANTILLAS = (Object.keys(ENUNCIADOS) as Plantilla[]).filter((p) => !esNave(p));
/** Gabinetes de la Placa libre (26-nov), por etapa: 1 y 2 en nivel 2 (antes «Placa» e «Interruptor»), 3 en nivel 3 con los problemas de la placa experta. */
export const GABINETES = ["luces", "motor", "proteccion"] as const satisfies readonly Plantilla[];
/** Problemas del nivel 3: los de la placa experta y el gabinete 3. */
export const PLANTILLAS_N3: readonly Plantilla[] = PLANTILLAS.filter((p) => p !== "luces" && p !== "motor");
export const plantillaDe = (enunciado: string | undefined): Plantilla | undefined =>
  (Object.keys(ENUNCIADOS) as Plantilla[]).find((p) => ENUNCIADOS[p] === enunciado);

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
    default: return { leds }; // la nave se juzga con revisarNave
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
    default: return null; // la nave: problemaNave
  }
  opciones = shuffle(rnd, opciones);
  trampas = trampas.filter((t) => t.piezas.every((x) => opciones.includes(x.id))); // la trampa del capacitor solo si salió de sobrante
  const objetivo = obj(opciones);
  if (!sirve(ref, V, objetivo) || !trampas.every((t) => nunca(t, V, objetivo))) return null;
  return { plantilla: p, volts: V, opciones, solucion: codificar(ref), trampas: trampas.map(codificar) };
}

export function sortearProblema(rnd: Rnd, p: Plantilla = pick(rnd, PLANTILLAS_N3)): Problema {
  if (esNave(p)) return problemaNave(p);
  for (let i = 0; i < 200; i++) { const x = intentar(rnd, p); if (x) return x; }
  throw new Error(`sin problema válido para placa3/${p}`);
}

/** null si el problema es válido: piezas del catálogo y sin repetir, la referencia cumple con ±5 % y ninguna trampa cumple con ningún margen. */
export function validarProblema(z: { volts: number; ajustable?: boolean; opciones: readonly string[]; solucion: string; trampas?: readonly string[]; plantilla?: string; esquema?: string }): string | null {
  const p = z.plantilla as Plantilla | undefined;
  if (!p || !(p in ENUNCIADOS)) return "plantilla desconocida";
  if (new Set(z.opciones).size !== z.opciones.length || !z.opciones.every((o) => CATALOGO.includes(o) || o === PINTABLE)) return "piezas repetidas o fuera de catálogo";
  if (esNave(p)) return validarNave(p, z);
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
  const p = z.plantilla as Plantilla | undefined, m = decodificar(jugada, z.opciones ?? [], filasDe(p));
  if (!p || !m) return "mal";
  if (esNave(p)) return evaluarNave(p, m, z.volts);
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
  const filas = filasDe(z.plantilla), m = decodificar(jugada, z.opciones ?? [], filas), [ha, hb, ...resto] = punto.split("~");
  if (!m || resto.length || !esHoyo(ha, filas) || !esHoyo(hb, filas)) return null;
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

// ---------------------------------------------------------------- «Que la nave no se apague» (8-dic, boceto)
/*
 * Un solo circuito que no se borra entre niveles:
 *  1 Luces: dos focos y el interruptor. Incidente: se funde un foco; si están en serie, la cabina queda a oscuras.
 *  2 Apagón: LED de emergencia con su resistencia. Incidente: se corta la pila; el capacitor lo sostiene unos segundos y el diodo
 *    impide que los focos le vacíen la carga.
 *  3 Arranque: motor. Incidente: el motor hace corto; el fusible en su propio camino lo aísla sin apagar lo demás.
 *  Tormenta: los tres seguidos, sin tocar la placa.
 * Cifras de laboratorio a 9 V: focos 90 Ω (9 V / 0,1 A), motor 45 Ω (0,2 A), LED rojo 2 V con 470 Ω (13 mA tras el 1N4007, que cae 0,7 V),
 * todo encendido 0,41 A (el fusible de 0,5 A aguanta). Sin pila, el LED vive del capacitor de 4700 µF: 470 Ω × 4700 µF = 2,2 s de constante,
 * de 13 mA a 2 mA en unos 4 s. Sin diodo, los focos (45 Ω en paralelo, 0,2 s de constante) vacían el capacitor en unos 0,3 s.
 */
export const CAP_ID = "C:4700uF:1", CAP_F = 4700e-6;
/** Faradios del capacitor por su id («C:10000uF:1», modo Maestro); sin cifra válida, CAP_F. n / 1e6 (no n * 1e-6) da justo 4700e-6: las demás partidas no cambian. */
export const capF = (id?: string): number => { const n = id ? Number(valorDe(id).replace("uF", "")) : NaN; return n > 0 ? n / 1e6 : CAP_F; };
/** Corriente desde la que el LED de emergencia se ve encendido, y segundos que debe aguantar tras el corte. */
export const LED_VISIBLE_A = 0.002, AGUANTE_S = 3;
/** Paso del transitorio (s). El capacitor entra como fuente `vc` con dt/C en serie (Euler implícito: estable con cualquier carga). */
export const DT_NAVE = 0.1;
/** Segundos de nave normal antes de cada incidente (se ve cómo estaba). */
export const ANTES_S = 0.6;

export interface EstadoNave {
  /** Foco fundido (queda abierto). */
  fundido?: string;
  /** Corte de energía: la pila desaparece. */
  sinPila?: boolean;
  /** El motor hace corto: es un cable. */
  motorCorto?: boolean;
  /** Fusibles ya fundidos. */
  fusibles?: string[];
  /** Interruptores abiertos (los demás, cerrados). */
  abiertos?: string[];
  /** Tensión del capacitor (pata + menos pata −). Sin ella el capacitor es circuito abierto (CC estacionaria). */
  vc?: number;
}
/** Corrientes (A, con signo de la primera pata a la otra; ver corrientes3) en un instante. `quemados`: fusibles que se funden ahora.
 * `icap`: corriente que entrega el capacitor; `vcap`: tensión entre sus patas (+ menos −; negativa = al revés). */
export interface FotoNave { corto: boolean; piezas: Record<string, number>; cables: number[]; quemados: string[]; icap: number; vcap: number; /** Corriente que entrega la pila (A); 0 sin pila (modo Maestro: la ficha del encargo). */ ipila?: number }

export function fotoNave(m: Montaje3, volts: number, e: EstadoNave = {}): FotoNave {
  const parts: Part[] = e.sinPila ? [] : [{ kind: "battery", a: 1, b: 0, volts }];
  const de = new Map<string, number>();
  let cap: { i: number; a: number; b: number; id: string } | undefined, libre = 2 + 2 * FILAS_NAVE; // nodo interno del capacitor
  for (const p of m.piezas) {
    const [a, b] = patas(p).map((h) => indice(nodoDe(h))) as [number, number], t = tipoDe(p.id), poner = (x: Part) => { de.set(p.id, parts.length); parts.push(x); };
    if (t === "R") poner({ kind: "resistor", a, b, ohms: Number(valorDe(p.id)) });
    else if (t === "F") { if (p.id !== e.fundido) poner({ kind: "lamp", a, b, ohms: ohmsDe(p.id) }); }
    else if (t === "M") poner(e.motorCorto ? { kind: "wire", a, b } : { kind: "motor", a, b, ohms: ohmsDe(p.id) });
    else if (t === "U") { if (!e.fusibles?.includes(p.id)) poner({ kind: "fuse", a, b, maxA: Number(valorDe(p.id)) }); }
    else if (t === "L" || t === "D") poner(t === "L" ? { kind: "led", a, b, color: valorDe(p.id) as ColorLed } : { kind: "diode", a, b });
    else if (t === "S") { if (!e.abiertos?.includes(p.id)) poner({ kind: "wire", a, b }); }
    else if (t === "C") {
      if (!cap) cap = { i: -1, a, b, id: p.id };
      if (e.vc !== undefined && cap.i < 0) { const x = libre++; cap.i = parts.length; poner({ kind: "battery", a, b: x, volts: Math.max(e.vc, 1e-3) }); parts.push({ kind: "resistor", a: x, b, ohms: DT_NAVE / capF(cap.id) - R_INTERNA }); }
    }
  }
  const cab = m.cables.map(([x, y]) => parts.push({ kind: "wire", a: indice(nodoDe(x)), b: indice(nodoDe(y)) }) - 1);
  const r = solve(parts);
  if (r.short) return { corto: true, piezas: Object.fromEntries(m.piezas.map((p) => [p.id, 0])), cables: cab.map(() => 0), quemados: [], icap: 0, vcap: e.vc ?? 0 };
  const piezas: Record<string, number> = {}, quemados: string[] = [];
  for (const p of m.piezas) {
    const i = de.get(p.id), x = i === undefined ? undefined : r.parts[i]!;
    piezas[p.id] = !x ? 0 : tipoDe(p.id) === "C" ? -x.amps : x.amps; // capacitor: lo que entrega sale por su pata + (corriente de − a +)
    if (x?.blown) quemados.push(p.id);
  }
  const icap = cap && cap.i >= 0 ? r.parts[cap.i]!.amps : 0, vcap = e.vc ?? (cap ? (r.nodes[cap.a] ?? 0) - (r.nodes[cap.b] ?? 0) : 0);
  return { corto: false, piezas, cables: cab.map((k) => r.parts[k]!.amps), quemados, icap, vcap, ipila: e.sinPila ? 0 : Math.abs(r.parts[0]!.amps) };
}

/** Potencia de las resistencias del kit (1/4 W): con más del doble se queman. */
export const R_MAX_W = 0.25;
/** Lo que se quema EN VIVO en la nave con la pila, como en el laboratorio (solo la pantalla: el árbitro juzga el montaje): LED con más de 30 mA,
 * fusibles que se funden y resistencias con más del doble de su potencia. Lo quemado (`ya`) queda abierto y, al caer una pieza, cambia lo demás:
 * se repite. LED y fusibles caen primero (en el acto); una resistencia solo si nada más cae. Con corto (sin cifras) no se quema nada: se avisa el corto. */
export function quemanNave(m: Montaje3, volts: number, abiertos: readonly string[] = [], ya: ReadonlySet<string> = new Set()): { id: string; amps: number }[] {
  const out: { id: string; amps: number }[] = [], caidos = new Set(ya);
  for (let vuelta = 0; vuelta <= m.piezas.length; vuelta++) {
    const vivas = m.piezas.filter((p) => !caidos.has(p.id)), f = fotoNave({ ...m, piezas: vivas }, volts, { abiertos: [...abiertos] });
    if (f.corto) break;
    const A = (id: string) => Math.abs(f.piezas[id] ?? 0);
    let nuevas = vivas.filter((p) => f.quemados.includes(p.id) || (tipoDe(p.id) === "L" && ledLabel(A(p.id)) === "se quema"));
    if (!nuevas.length) nuevas = vivas.filter((p) => tipoDe(p.id) === "R" && A(p.id) ** 2 * Number(valorDe(p.id)) > 2 * R_MAX_W);
    if (!nuevas.length) break;
    for (const p of nuevas) { caidos.add(p.id); out.push({ id: p.id, amps: A(p.id) }); }
  }
  return out;
}

export interface CuadroNave extends FotoNave { t: number; e: EstadoNave }
/** Incidente en el tiempo: cada tramo del guion rige hasta `hasta` (s). El capacitor arranca cargado como en CC (si está al revés, se daña y no
 * guarda nada) y luego se integra; un fusible fundido sigue fundido. */
export function simularNave(m: Montaje3, volts: number, guion: { hasta: number; e: EstadoNave }[]): CuadroNave[] {
  const f0 = fotoNave(m, volts, guion[0]?.e);
  let vc = m.piezas.some((p) => tipoDe(p.id) === "C") && !f0.corto && f0.vcap > -1 ? Math.max(0, f0.vcap) : undefined;
  const fundidos = new Set<string>(), out: CuadroNave[] = [], F = capF(m.piezas.find((p) => tipoDe(p.id) === "C")?.id);
  let k = 0;
  for (const g of guion) for (; k * DT_NAVE < g.hasta - 1e-9; k++) {
    const e: EstadoNave = { ...g.e, fusibles: [...fundidos], ...(vc !== undefined && { vc }) }, f = fotoNave(m, volts, e);
    for (const q of f.quemados) fundidos.add(q);
    out.push({ ...f, t: Math.round(k * DT_NAVE * 10) / 10, e });
    if (vc !== undefined && !f.corto) vc = Math.max(0, vc - (f.icap * DT_NAVE) / F);
  }
  return out;
}

/** Qué falla. Con la nave normal: corto, LED quemado / con mucha / con poca / sin corriente, focos que no dan toda su luz, interruptor que
 * no apaga la cabina, capacitor al revés, motor parado. En el incidente: focos en serie, sin capacitor, capacitor que no alimenta al LED,
 * carga que se escapa a otras cargas, sin fusible, fusible fuera del camino del corto, fusible que apaga todo, algo sin energía en la tormenta. */
export type FallaNave = "corto" | "ledQuema" | "ledMucho" | "ledPoco" | "led" | "focos" | "interruptor" | "capReves" | "motor"
  | "serie" | "sinCapacitor" | "capSuelto" | "fuga" | "sinFusible" | "fusibleLejos" | "fusibleTodo" | "tormenta";
export interface RevisionNave {
  falla: FallaNave | null;
  /** Incidente para animar (vacío si la nave ya falla sin incidente). */
  cuadros: CuadroNave[];
  /** Cargas que se quedaron sin energía en el incidente. */
  apagadas: string[];
  /** Tormenta: qué apagó cada golpe (la pista dice cuál falló). */
  golpes?: { foco: string[]; apagon: string[]; corto: string[] };
}
export const NIVEL_NAVE: Record<PlantillaNave, 1 | 2 | 3> = { nave1: 1, nave2: 2, nave3: 3, tormenta: 3 };
const ids = (m: Montaje3, t: string) => m.piezas.filter((p) => tipoDe(p.id) === t).map((p) => p.id);
const mA = (f: FotoNave, id: string) => Math.abs(f.piezas[id] ?? 0) * 1000;
/** Encendido: LED ≥ 2 mA, foco ≥ 10 mA (dos en serie lucen, a media luz: lo que los delata es el foco fundido), motor ≥ 90 % (despega). */
export const luce = (f: FotoNave, id: string, volts: number) => (tipoDe(id) === "L" ? mA(f, id) >= LED_VISIBLE_A * 1000 : tipoDe(id) === "F" ? mA(f, id) >= 10 : mA(f, id) >= 900 * pleno(id, volts));

/** La nave sin incidentes, con los interruptores cerrados (y abiertos, para ver que el interruptor apaga la cabina). */
export function normalNave(p: PlantillaNave, m: Montaje3, volts: number): FallaNave | null {
  const n = NIVEL_NAVE[p], f = fotoNave(m, volts), L = ids(m, "L"), F = ids(m, "F"), S = ids(m, "S"), M = ids(m, "M");
  if (f.corto) return "corto";
  if (L.some((id) => mA(f, id) > 30)) return "ledQuema";
  if (F.length < 2 || F.some((id) => !luce(f, id, volts))) return "focos";
  const ab = fotoNave(m, volts, { abiertos: S });
  if (!S.length || ab.corto || F.some((id) => mA(ab, id) >= 10)) return "interruptor";
  if (n >= 2) {
    if (ids(m, "C").length && f.vcap < -1) return "capReves";
    if (!L.length || L.some((id) => mA(f, id) < 0.5)) return "led";
    if (L.some((id) => mA(f, id) > 20)) return "ledMucho";
    if (L.some((id) => mA(f, id) < 10)) return "ledPoco";
  }
  if (n >= 3 && (!M.length || M.some((id) => !luce(f, id, volts)))) return "motor";
  return null;
}

function incidenteFoco(m: Montaje3, volts: number): RevisionNave {
  const F = ids(m, "F"), sim = (x: string) => simularNave(m, volts, [{ hasta: ANTES_S, e: {} }, { hasta: ANTES_S + 1.6, e: { fundido: x } }]);
  for (const x of F) { // se prueba fundir cada foco; se anima el que deja la cabina a oscuras
    const cuadros = sim(x), apagadas = F.filter((o) => o !== x && !luce(cuadros.at(-1)!, o, volts));
    if (apagadas.length) return { falla: "serie", cuadros, apagadas };
  }
  return { falla: null, cuadros: sim(F[0]!), apagadas: [] };
}

function incidenteApagon(m: Montaje3, volts: number): RevisionNave {
  const cuadros = simularNave(m, volts, [{ hasta: ANTES_S, e: {} }, { hasta: ANTES_S + AGUANTE_S + 1.5, e: { sinPila: true } }]);
  const critico = cuadros.filter((c) => c.t >= ANTES_S && c.t <= ANTES_S + AGUANTE_S + 1e-9), apagadas = ids(m, "L").filter((id) => critico.some((c) => !luce(c, id, volts)));
  if (!apagadas.length) return { falla: null, cuadros, apagadas };
  const escapa = m.piezas.some((p) => "FM".includes(tipoDe(p.id)) && mA(critico[0]!, p.id) >= 1); // justo tras el corte, otra carga se lleva la energía
  return { falla: !ids(m, "C").length ? "sinCapacitor" : escapa ? "fuga" : "capSuelto", cuadros, apagadas };
}

function incidenteCorto(m: Montaje3, volts: number): RevisionNave {
  const cuadros = simularNave(m, volts, [{ hasta: ANTES_S, e: {} }, { hasta: ANTES_S + 3, e: { motorCorto: true } }]);
  const fin = fotoNave(m, volts, { motorCorto: true }); // el corto ya sin la carga del capacitor
  cuadros.push({ ...fin, t: ANTES_S + 3, e: { motorCorto: true, fusibles: fin.quemados } });
  const cargas = [...ids(m, "F"), ...ids(m, "L")];
  if (fin.corto) return { falla: ids(m, "U").length ? "fusibleLejos" : "sinFusible", cuadros, apagadas: cargas };
  const apagadas = cargas.filter((id) => !luce(fin, id, volts));
  return { falla: apagadas.length ? "fusibleTodo" : null, cuadros, apagadas };
}

/** Los tres incidentes seguidos: se funde un foco, se corta la energía 3,5 s y vuelve, y el motor hace corto. */
export function tormentaNave(m: Montaje3, volts: number): RevisionNave {
  const F = ids(m, "F"), L = ids(m, "L"), x = F[0]!, t1 = ANTES_S, t2 = t1 + 1.6, t3 = t2 + AGUANTE_S + 0.5, t4 = t3 + 1.2, t5 = t4 + 2.4;
  const cuadros = simularNave(m, volts, [{ hasta: t1, e: {} }, { hasta: t2, e: { fundido: x } }, { hasta: t3, e: { fundido: x, sinPila: true } }, { hasta: t4, e: { fundido: x } }, { hasta: t5, e: { fundido: x, motorCorto: true } }]);
  const fin = fotoNave(m, volts, { fundido: x, motorCorto: true });
  cuadros.push({ ...fin, t: t5, e: { fundido: x, motorCorto: true, fusibles: fin.quemados } });
  const fase = (a: number, b: number) => cuadros.filter((c) => c.t >= a - 1e-9 && c.t < b - 1e-9);
  const otros = F.filter((o) => o !== x), golpes = { foco: new Set<string>(), apagon: new Set<string>(), corto: new Set<string>() };
  for (const c of fase(t1, t2)) for (const o of otros) if (!luce(c, o, volts)) golpes.foco.add(o);
  for (const c of fase(t2, t2 + AGUANTE_S + 1e-6)) for (const l of L) if (!luce(c, l, volts)) golpes.apagon.add(l);
  for (const id of [...otros, ...L]) if (fin.corto || !luce(fin, id, volts)) golpes.corto.add(id);
  const apagadas = new Set([...golpes.foco, ...golpes.apagon, ...golpes.corto]);
  return { falla: apagadas.size ? "tormenta" : null, cuadros, apagadas: [...apagadas], golpes: { foco: [...golpes.foco], apagon: [...golpes.apagon], corto: [...golpes.corto] } };
}

/** Lo que pasa con este montaje en el nivel: primero la nave normal y, si funciona, su incidente. Lo usan el cliente (animación y pista) y el árbitro. */
export function revisarNave(p: PlantillaNave, m: Montaje3, volts: number): RevisionNave {
  const falla = normalNave(p, m, volts);
  if (falla) return { falla, cuadros: [], apagadas: [] };
  return p === "nave1" ? incidenteFoco(m, volts) : p === "nave2" ? incidenteApagon(m, volts) : p === "nave3" ? incidenteCorto(m, volts) : tormentaNave(m, volts);
}
/** Veredicto de una falla de la nave (también las del Experto, que dan «mal»). */
export function veredictoNave(f: string | null): Verdict {
  return !f ? "correcto" : f === "corto" ? "corto" : f === "ledQuema" ? "se quema" : f === "ledMucho" ? "demasiado" : f === "ledPoco" ? "poco" : "mal";
}
export function evaluarNave(p: PlantillaNave, m: Montaje3, volts: number): Verdict { return veredictoNave(revisarNave(p, m, volts).falla); }

// ---------------------------------------------------------------- Zonas (8-dic v2)
/*
 * Una zona por nivel: luces (filas 0-2), emergencia (3-7) y motor (8-10). Cada pieza vive en la zona de su nivel y cada cable une puntos de
 * una misma zona. Las zonas 2 y 3 reciben el + por su ENTRADA: un cable fijo del + a la tira de arriba a la izquierda y un PUENTE (cable corto
 * vertical) hasta la tira de abajo; esa tira de entrada y el + de esas filas no se usan para nada más. El diodo (zona 2) y el fusible (zona 3) se
 * ponen en lugar del puente: así protegen toda su zona sin mover nada de lo ya armado (en el laboratorio: cambiar un puente por la pieza).
 */
export const ZONAS = [
  { nombre: "LUCES", f0: 0, f1: 3, tipos: "FS" },
  { nombre: "EMERGENCIA", f0: 3, f1: 8, tipos: "RLCD" },
  { nombre: "MOTOR", f0: 8, f1: 11, tipos: "MU" },
] as const;
export const zonaFila = (f: number) => ZONAS.findIndex((z) => f >= z.f0 && f < z.f1);
export const zonaHoyo = (h: Hoyo) => zonaFila(/^[+-]/.test(h) ? Math.floor(Number(h.slice(1)) / 2) : Number(h.split(",")[0]));
export const zonaTipo = (id: string) => ZONAS.findIndex((z) => (z.tipos as string).includes(tipoDe(id)));
/** Zonas abiertas en cada nivel (las de niveles futuros se ven apagadas). */
export const ZONAS_NAVE: Record<PlantillaNave, number> = { nave1: 1, nave2: 2, nave3: 3, tormenta: 3 };
export const ENTRADA: Record<1 | 2, { cable: [Hoyo, Hoyo]; puente: [Hoyo, Hoyo]; pieza: "D" | "U"; f: number; c: number }> = {
  1: { cable: ["+6", "3,0"], puente: ["3,1", "4,1"], pieza: "D", f: 3, c: 1 },
  2: { cable: ["+16", "8,0"], puente: ["8,1", "9,1"], pieza: "U", f: 8, c: 1 },
};
/** Agujeros que el estudiante no usa: el + de las zonas 2 y 3, su tira de entrada y los del puente (los ocupan los cables fijos o su pieza). */
export const reservado = (h: Hoyo) => (h[0] === "+" ? Number(h.slice(1)) >= 2 * ZONAS[1].f0 : h[0] === "-" ? false : /^[38],[0-4]$|^[49],1$/.test(h));
const igual = (a: readonly Hoyo[], b: readonly Hoyo[]) => (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);
export const esFijo = (k: readonly Hoyo[]) => ([1, 2] as const).some((z) => igual(k, ENTRADA[z].cable) || igual(k, ENTRADA[z].puente));
/** Índice del puente de la zona `z` en los cables del montaje (-1 si no está: lo ocupa su pieza o la zona está cerrada). */
export const puenteEn = (m: Montaje3, z: 1 | 2) => m.cables.findIndex((k) => igual(k, ENTRADA[z].puente));
/** Montaje con la entrada de las zonas abiertas (`zonas` = 1..3): su cable fijo y el puente, salvo que su pieza ocupe ese sitio. Devuelve `m` si no cambia. */
export function conFijos(m: Montaje3, zonas: number): Montaje3 {
  let cables = m.cables;
  for (const z of [1, 2] as const) {
    const e = ENTRADA[z], abierta = z < zonas, tapado = m.piezas.some((p) => patas(p).some((h) => e.puente.includes(h)));
    for (const [k, debe] of [[e.cable, abierta], [e.puente, abierta && !tapado]] as const) {
      const esta = cables.some((c) => igual(c, k));
      if (esta && !debe) cables = cables.filter((c) => !igual(c, k));
      else if (!esta && debe) cables = [...cables, k];
    }
  }
  return cables === m.cables ? m : { ...m, cables };
}
/** ¿Puede ir la pieza `id` con su pata de arriba en (f, c)? En su zona (abierta), en agujeros libres y no reservados; el diodo y el fusible
 * también en el sitio del puente de su zona (lo reemplazan). Sin `zonas` (otras placas) solo mira que los agujeros estén libres. */
export function puedePoner(m: Montaje3, id: string, f: number, c: number, zonas?: number): boolean {
  if (f < 0 || f > FILAS_NAVE - 2 || c < 0 || c >= COLUMNAS) return false;
  const hs = [`${f},${c}`, `${f + 1},${c}`], z = zonaTipo(id), puente = zonas !== undefined && (z === 1 || z === 2) && ENTRADA[z].pieza === tipoDe(id) && ENTRADA[z].f === f && ENTRADA[z].c === c;
  if (zonas !== undefined && (zonaFila(f) !== z || zonaFila(f + 1) !== z || z >= zonas || (!puente && hs.some(reservado)))) return false;
  const usados = new Set([...m.piezas.filter((p) => p.id !== id).flatMap(patas), ...m.cables.filter((k) => !(puente && esFijo(k) && !igual(k, ENTRADA[z as 1 | 2].cable))).flat()]);
  return !hs.some((h) => usados.has(h));
}
/** ¿Puede ir un cable nuevo de `a` a `b`? Agujeros libres y distintos; con zonas: no reservados, en una misma zona abierta. */
export function puedeCable(m: Montaje3, a: Hoyo, b: Hoyo, zonas?: number): boolean {
  if (a === b || !esHoyo(a, FILAS_NAVE) || !esHoyo(b, FILAS_NAVE)) return false;
  const usados = new Set([...m.piezas.flatMap(patas), ...m.cables.flat()]);
  if (usados.has(a) || usados.has(b)) return false;
  return zonas === undefined || (!reservado(a) && !reservado(b) && zonaHoyo(a) === zonaHoyo(b) && zonaHoyo(a) < zonas);
}

// Montajes de referencia, cada nivel en su zona.
const P = (id: string, f: number, c: number, g = false): Puesta => ({ id, f, c, g });
const U5 = "U:0.5:1";
export const NAVE_LUCES: Montaje3 = { piezas: [P(SI, 0, 1), P(F1, 1, 2), P(F2, 1, 3)], cables: [["+0", "0,0"], ["2,4", "-4"]] };
/** Entrada → diodo (o puente) → E (tira 4I); de E: capacitor al −, y por un cable la resistencia y el LED al −. */
export function naveEmergencia(o: { diodo?: boolean | "reves"; cap?: boolean | "reves"; r?: number } = {}): Montaje3 {
  const { diodo = true, cap = true, r = 470 } = o, e = ENTRADA[1];
  return {
    piezas: [...(diodo ? [P(D, e.f, e.c, diodo === "reves")] : []), ...(cap ? [P(CAP_ID, 4, 2, cap === "reves")] : []), P(R(r), 3, 6), P(L1, 4, 7)],
    cables: [e.cable, ...(diodo ? [] : [e.puente]), ["5,4", "-10"], ["4,3", "3,5"], ["5,8", "-11"]],
  };
}
/** Entrada → fusible (o puente) → motor → −. */
export function naveMotor(fusible = true): Montaje3 {
  const e = ENTRADA[2];
  return { piezas: [...(fusible ? [P(U5, e.f, e.c)] : []), P(M, 9, 2)], cables: [e.cable, ...(fusible ? [] : [e.puente]), ["10,4", "-21"]] };
}
export const NAVE_REF: Record<PlantillaNave, Montaje3> = {
  nave1: NAVE_LUCES, nave2: unir(NAVE_LUCES, naveEmergencia()), nave3: unir(NAVE_LUCES, naveEmergencia(), naveMotor()), tormenta: unir(NAVE_LUCES, naveEmergencia(), naveMotor()),
};
const OPC_NAVE2 = [F1, F2, SI, L1, R(470), R(100), CAP_ID, D];
export const OPCIONES_NAVE: Record<PlantillaNave, string[]> = { nave1: [F1, F2, SI], nave2: OPC_NAVE2, nave3: [...OPC_NAVE2, M, U5], tormenta: [...OPC_NAVE2, M, U5] };
const TRAMPAS_NAVE: Record<PlantillaNave, Montaje3[]> = {
  nave1: [
    { piezas: [P(SI, 0, 1), P(F1, 1, 2), P(F2, 1, 7)], cables: [["+0", "0,0"], ["2,3", "1,8"], ["2,9", "-4"]] }, // en serie
    { piezas: [P(F1, 1, 2), P(F2, 1, 3)], cables: [["+0", "1,0"], ["2,4", "-4"]] }, // sin interruptor
  ],
  nave2: [unir(NAVE_LUCES, naveEmergencia({ cap: false })), unir(NAVE_LUCES, naveEmergencia({ diodo: false })), unir(NAVE_LUCES, naveEmergencia({ diodo: "reves" })),
    unir(NAVE_LUCES, naveEmergencia({ cap: "reves" })), unir(NAVE_LUCES, naveEmergencia({ r: 100 }))],
  nave3: [unir(NAVE_LUCES, naveEmergencia(), naveMotor(false))],
  tormenta: [unir(NAVE_LUCES, naveEmergencia({ diodo: false }), naveMotor()), unir(NAVE_LUCES, naveEmergencia(), naveMotor(false))],
};
/** Problema fijo de cada nivel de la nave (9 V). */
export const problemaNave = (p: PlantillaNave): Problema =>
  ({ plantilla: p, volts: 9, opciones: [...OPCIONES_NAVE[p]], solucion: codificar(NAVE_REF[p]), trampas: TRAMPAS_NAVE[p].map(codificar) });
function validarNave(p: PlantillaNave, z: { volts: number; opciones: readonly string[]; solucion: string; trampas?: readonly string[] }): string | null {
  const ref = decodificar(z.solucion, z.opciones, FILAS_NAVE);
  if (!ref || !MARGEN.every((f) => evaluarNave(p, ref, z.volts * f) === "correcto")) return `placa3/${p}: la referencia no cumple`;
  for (const t of z.trampas ?? []) { const m = decodificar(t, z.opciones, FILAS_NAVE); if (!m || MARGEN.some((f) => evaluarNave(p, m, z.volts * f) === "correcto")) return `placa3/${p}: una trampa valida (${t})`; }
  return null;
}
