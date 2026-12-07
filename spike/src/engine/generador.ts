/**
 * Generador de pods (RF-06). Determinista: la misma (semilla, nivel) regenera los mismos 5 pods.
 * Ambos jugadores reciben la misma secuencia, así que el presupuesto de dificultad es igual para los dos.
 * Cada zona se valida con el motor al generarla; `validarPartida` repite la validación completa
 * (lo usa `npm run validar:sorteos`, 10 000 sorteos por nivel).
 */
import type { Circuito, Familia, Nivel, ZonaNombre } from "../protocol.js";
import { PASOS_PERILLA, PIEZAS, amperios, evaluar, jugadas, type ZonaCircuito } from "./pods.js";
import type { ColorLed } from "./circuit.js";
import { sortearProblema, validarProblema } from "./placa3.js";
import { AVERIAS, R_DIAGNOSTICO, enunciadoDiag, marcar, validarDiagnostico, type Averia } from "./diagnostico.js";

export const ZONAS: readonly ZonaNombre[] = ["radar", "cabina", "turbina", "reactor"];
export const PODS_POR_PARTIDA = 5;
// supuesto: 18 V queda para el nivel 3; los niveles 1 y 2 sortean entre 3,7, 4,5, 9 y 15 V.
// Reparto de la resistencia correcta (Radar/LED, 1500 semillas por nivel, antes -> despues): 100 33 % -> 25 %, 220 33 % -> 25 %, 470 33 % -> 25 %, 1000 0 % -> 25 %.
// El 1000 Ω nunca era correcto: con 20 mA máx. necesita V >= 12,6 V para pasar el margen ±5 % (12 V da 9,99 mA, «poco»); 15 V da ~13 mA y deja 470 en «demasiado».
// Cabina (2 LED en paralelo): antes 100 50 % / 220 50 %; ahora 100 / 220 / 470 un tercio de las veces cada una (con 15 V entra el 470); el 1000 no puede ser correcto
// (pediría >= 22 V), así que ahí no se ofrece como distractor inútil. Protegido: 220 / 470 / 1000 (antes 220 / 470).
export const VOLTS_SORTEO = [3.7, 4.5, 9, 15] as const;
// combinar (una, serie o paralelo de 220 Ω) no tiene solución con 15 V: conserva su sorteo de siempre.
const VOLTS_COMBINAR = [3.7, 4.5, 9] as const;
// supuesto: focos, motor y calefactor siempre a 9 V (son sus valores nominales).
const VOLTS_FIJO = 9;
// supuesto: con diodo (2,7 V de caídas) 3,7 y 4,5 V no tienen solución única con margen ±5 % (el 100 Ω queda en 9,9 o 20,1 mA); 6 y 9 V sí.
const VOLTS_PROTEGIDO = [6, 9, 15] as const;
const R1_DIVISOR = [220, 470, 1000] as const;
/** Margen: la solución sigue siendo la única correcta con la batería ±5 %. */
const MARGEN = [1, 0.95, 1.05];

export interface ZonaPod { zona: number; nombre: ZonaNombre; /** Puede ser "diagnostico" (tipo `Circuito` para no romper al cliente; ver `Familia` y `esDiag`). */ circuito: Circuito; volts: number; opciones: string[]; solucion: string; r1?: number;
  /** Cadena: piezas en serie ("cable", "led", "r220"), cuál (1..n) está muerta por dentro y por lo tanto la solución «hueco:repuesto». */
  cadena?: string[]; muerta?: number;
  /** fusible3: consumo normal (A) impreso en el pod y si la carga es un motor (arranque). */
  consumo?: number; arranque?: boolean;
  /** Perilla de voltaje: color del LED (viaja); ver `conFuente`. */ led?: ColorLed;
  /** placa3: plantilla del problema (su enunciado sí viaja) y montajes trampa que nunca deben validar (no viajan). `solucion` = montaje de referencia. */
  plantilla?: string; trampas?: string[];
  /** placa3 «reparar» y «voltaje» (proto.ts): montaje con el que llega la zona. */
  inicial?: string;
  /** placa3 «voltaje»: la pila se puede cambiar (PILAS) y la jugada la incluye. */
  ajustable?: boolean;
  /** placa3 «esquema»: plano que hay que armar (viaja: es el enunciado). */
  esquema?: string;
  /** Diagnóstico: `cadena` = rótulos (viajan), `muerta` = pieza averiada, `averia` y `real` (Ω, solo «valor») NO viajan; `enunciado` = síntoma del LED (viaja). */
  averia?: Averia; real?: number; enunciado?: string;
  /** Diagnóstico en dos ramas (Averías, etapa 2): primera pieza de la rama de abajo. Viaja (es cómo está armado). */
  rama?: number;
  /** Ejercicio de la partida (ejercicios.ts), con su solución: al cliente solo viaja `visto(ej)`. */
  ej?: Ejercicio }
/** `encadenada` (solo Oleadas): segunda falla escondida en una de las zonas; sale al reparar la primera. */
export interface Pod { numero: number; zonas: ZonaPod[]; encadenada?: ZonaPod }

import type { Ejercicio } from "./ejercicios/index.js";
import FAMILIAS from "./familias.json";

/**
 * Familias de falla por zona y nivel, definidas en `familias.json` (la Tabla 25 no está en el texto; ver el supuesto allí).
 * Los pods 1 a 3 no piden cables, así que usan la columna `sinCables`.
 */
export function familias(zona: number, nivel: Nivel, cables: boolean, fusible = fusiblePorDefecto()): readonly Circuito[] {
  return (FAMILIAS.zonas[nivel][cables ? "conCables" : "sinCables"][zona]! as Circuito[]).map((c) => conFusible(c, fusible));
}

/**
 * Mecánica Diagnóstico (diagnostico.ts): con ella encendida, cada partida trae EXACTAMENTE una zona Diagnóstico en el pod 5 (o el 4), puesta DESPUÉS del
 * sorteo de siempre (`ponerDiagnostico`) con un PRNG aparte: los pods 1-3 y las demás zonas quedan idénticos, así que las semillas de los tutoriales
 * no cambian. Interruptor: CIRCUITSYNC_SIN_DIAGNOSTICO=1 o el argumento `diagnostico` = false; apagada, el sorteo es EXACTAMENTE el de antes
 * (spike/test/diagnostico.test.ts lo fija con huellas).
 */
// shortcut: apagada por defecto mientras el cliente no tenga la pantalla Diagnóstico (encendida rompería Práctica/Jugar solo y los tutoriales de los pods 4-5);
// para encenderla en todo: DIAGNOSTICO_POR_DEFECTO = true.
export const DIAGNOSTICO_POR_DEFECTO = false;
const envDe = (k: string) => (globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env?.[k] ?? "";
const si = (v: string) => /^(1|true|si|sí)$/i.test(v);
/** CIRCUITSYNC_SIN_DIAGNOSTICO=1 la apaga siempre; CIRCUITSYNC_DIAGNOSTICO=1 la enciende (solo Node: en el navegador manda `DIAGNOSTICO_POR_DEFECTO` o el argumento). */
export const diagnosticoPorDefecto = (): boolean =>
  !si(envDe("CIRCUITSYNC_SIN_DIAGNOSTICO")) && (si(envDe("CIRCUITSYNC_DIAGNOSTICO")) || DIAGNOSTICO_POR_DEFECTO);

/**
 * Mecánica 3 de la demo: la perilla del potenciómetro ocupa el lugar del fusible de los niveles 1 y 2 (familias.json dice «perilla»). El fusible queda como
 * variante: con `fusible` = true (argumento de `generar`, los tutoriales de Aprender o CIRCUITSYNC_FUSIBLE=1) «perilla» se lee «fusible» y el sorteo es EXACTAMENTE el de antes
 * (mismo consumo del PRNG). El nivel 3 (fusible3) no cambia.
 */
export const fusiblePorDefecto = (): boolean => si(envDe("CIRCUITSYNC_FUSIBLE"));
const conFusible = (c: Circuito, fusible: boolean): Circuito => (fusible && c === "perilla" ? "fusible" : c);

/** Familias que deben aparecer en toda partida del nivel (cobertura de conceptos). */
export const COBERTURA = FAMILIAS.cobertura as Record<Nivel, Circuito[]>;

// supuesto: presupuesto de dificultad = 1 por zona de resistencia, LED invertido o circuito abierto, y 2 por zona de cableado o fusible.
const DIFICULTAD = FAMILIAS.dificultad as Record<Familia, number>;
/** Placa libre (26-nov): «luces» e «interruptor» se sortean como problemas de la placa (circuito placa3, gabinetes 1 y 2); para familias, cobertura y presupuesto siguen siendo su familia. */
export const fam = (z: { circuito: string; plantilla?: string }): Circuito =>
  (z.circuito === "placa3" && z.plantilla === "luces" ? "luces" : z.circuito === "placa3" && z.plantilla === "motor" ? "interruptor" : z.circuito) as Circuito;
export const presupuesto = (p: Pod) => p.zonas.reduce((s, z) => s + DIFICULTAD[fam(z)], 0);

/** PRNG mulberry32: 32 bits de estado, misma secuencia en Node y en el navegador. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Rnd = () => number;
const pick = <T>(rnd: Rnd, xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)]!;
function shuffle<T>(rnd: Rnd, xs: readonly T[]): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

const MAX_INTENTOS = 1000;
/** Sortea la familia de una zona; con una sola no gasta el PRNG. */
const familiaDe = (rnd: Rnd, zona: number, nivel: Nivel, cables: boolean, fusible?: boolean) => {
  const fs = familias(zona, nivel, cables, fusible);
  return fs.length > 1 ? pick(rnd, fs) : fs[0]!;
};

/**
 * Modos demo (para mostrar una sola mecánica; las reglas son las mismas):
 *  - "cableado" (`npm run serve -- --demo`): pod 1 Radar (LED + resistencia, arrastrar), pod 3 perilla (Reactor);
 *    pods 2, 4 y 5 con Cabina (2 focos, montaje "luces") y/o Turbina (motor + interruptor, montaje "interruptor"),
 *    que se unen con cables. Pods 1 a 3: una zona; pods 4 y 5: una o dos. Cabina/Turbina a 9 V.
 *  - "radar" (`npm run serve -- --demo radar`): los 5 pods solo con Radar (LED + resistencia), con
 *    las 4 resistencias en la gaveta; solo varía la batería.
 * Apagado (false), todo sigue como antes.
 */
export type Demo = false | "cableado" | "radar";
// supuesto: el demo Radar usa 4,5 y 9 V (sin 3,7 V), como pidió el usuario.
export const VOLTS_DEMO = [4.5, 9] as const;
/** Zonas del demo de cableado: Cabina (1) y Turbina (2), con la familia de nivel 2 de cada una. */
const ZONAS_CABLEADO: Record<number, Circuito> = { 0: "led", 1: "luces", 2: "interruptor", 3: "perilla" };
/** En el demo de cableado el pod 1 es Radar (LED) y el pod 3 la perilla: así la demo enseña las 3 mecánicas (índices desde 0). */
const POD_RADAR_DEMO = 0, POD_PERILLA_DEMO = 2;

/**
 * Perfil de niveles de la partida: 1 o 2 (los 5 pods del mismo nivel) o "mixto" (el del duelo por defecto en `npm run serve`), con rampa:
 * pods 1-3 de nivel 1 (3 mecánicas distintas entre led, cabina, cadena y fusible) y pods 4-5 de nivel 2
 * (cables/placa, interruptor, fusible, LED invertido, circuito abierto; 1-4 zonas, al menos 3 familias distintas entre los dos).
 * Ambos jugadores reciben los mismos pods, como siempre.
 */
export type Perfil = Nivel | "mixto";
/** Nivel del pod `i` (desde 0) según el perfil. */
export const nivelDePod = (perfil: Perfil, i: number): Nivel => (perfil !== "mixto" ? perfil : i >= 3 ? 2 : 1);
/** Familias que solo existen en el nivel 2; el perfil "mixto" pide al menos `MIN_N2` distintas en los pods 4 y 5. */
const SOLO_N2: readonly Familia[] = ["luces", "interruptor", "fusible", "invertido", "abierto", "combinar", "divisor", "protegido", "cadena", "diagnostico", "perilla"];
const MIN_N2 = 3;
/** null si los circuitos por pod cumplen la cobertura del perfil; si no, el motivo. */
function faltaCobertura(perfil: Perfil, cs: Circuito[][], fusible = fusiblePorDefecto()): string | null {
  const usadas = cs.flat();
  if ((perfil === 1 || perfil === "mixto") && new Set(cs.slice(0, 3).flat()).size < 3) return "pods 1-3: mecánicas repetidas";
  if (perfil !== "mixto") { const f = COBERTURA[perfil].find((x) => !usadas.includes(conFusible(x, fusible))); return f ? `falta la familia ${f}` : null; }
  return new Set(cs.slice(3).flat().filter((c) => SOLO_N2.includes(c))).size < MIN_N2 ? "pods 4-5: pocas familias de nivel 2" : null;
}

/** Sortea una zona válida: voltaje, 3 de las 4 resistencias (o todo el cableado/fusibles) en orden aleatorio. En demo, las 4. `excluir`: solución que no puede repetirse (falla encadenada). */
function sortearZona(rnd: Rnd, zona: number, circuito: Circuito, demo = false, excluir?: string, igual?: ZonaPod): ZonaPod {
  if (esDiag({ circuito })) return sortearDiagnostico(rnd, zona, igual);
  if (circuito === "cadena") return sortearCadena(rnd, zona);
  if (circuito === "fusible3") return sortearFusible3(rnd, zona);
  if (circuito === "perilla") return sortearPerilla(rnd, zona);
  if (circuito === "placa3") { const p = sortearProblema(rnd); return { zona, nombre: ZONAS[zona]!, circuito, ...p }; }
  if (circuito === "luces" || circuito === "interruptor") { const p = sortearProblema(rnd, circuito === "luces" ? "luces" : "motor"); return { zona, nombre: ZONAS[zona]!, circuito: "placa3", ...p }; } // Placa libre
  const resistencias = circuito === "led" || circuito === "cabina" || circuito === "divisor" || circuito === "protegido";
  const voltios: readonly number[] = circuito === "combinar" ? VOLTS_COMBINAR : circuito === "led" || circuito === "cabina" ? (demo ? VOLTS_DEMO : VOLTS_SORTEO) : circuito === "protegido" ? VOLTS_PROTEGIDO : [VOLTS_FIJO];
  for (let i = 0; i < MAX_INTENTOS; i++) {
    const volts = voltios.length > 1 ? pick(rnd, voltios) : voltios[0]!;
    const r1 = circuito === "divisor" ? pick(rnd, R1_DIVISOR) : undefined;
    const z = { circuito, volts, r1 };
    const solucion = PIEZAS[circuito].find((p) => evaluar(z, p) === "correcto");
    if (!solucion || solucion === excluir) continue;
    const distractores = shuffle(rnd, PIEZAS[circuito].filter((p) => p !== solucion && !(circuito === "cabina" && p === "1000"))).slice(0, resistencias && !demo ? 2 : undefined);
    const cand: ZonaPod = { zona, nombre: ZONAS[zona]!, circuito, volts, opciones: shuffle(rnd, [solucion, ...distractores]), solucion, ...(r1 && { r1 }) };
    if (!validarZona(cand)) return cand;
  }
  throw new Error(`sin zona válida para ${circuito}`);
}

/** Perilla: batería de 6, 9 o 12 V (la zona verde cae en otro sitio del giro). */
const VOLTS_PERILLA = [6, 9, 12] as const;
/** Pasos de la perilla que dan «correcto» con la batería ±5 % (la zona verde que sirve siempre). */
const verdesPerilla = (z: Pick<ZonaCircuito, "volts" | "led">) => PIEZAS.perilla.filter((p) => MARGEN.every((f) => evaluar({ circuito: "perilla", volts: z.volts * f, led: z.led }, p) === "correcto"));
/** Mecánica 3: el jugador gira la perilla (potenciómetro en serie con un LED) hasta la zona verde. `solucion` = el paso central de esa zona (solo la usa el bot; vale cualquiera del verde). */
function sortearPerilla(rnd: Rnd, zona: number): ZonaPod {
  const volts = pick(rnd, VOLTS_PERILLA), verdes = verdesPerilla({ volts });
  const cand: ZonaPod = { zona, nombre: ZONAS[zona]!, circuito: "perilla", volts, opciones: [...PIEZAS.perilla], solucion: verdes[Math.floor(verdes.length / 2)]! };
  const e = validarZona(cand);
  if (e) throw new Error(e);
  return cand;
}

/** Fuente de la perilla de voltaje: de 0 a 8 V (pasos de 0,4 V; con eso rojo, verde y azul tienen siempre 2 pasos verdes con ±5 %). */
export const VOLTS_FUENTE = 8;
// rojo y azul seguidos: el rival recibe el siguiente color de la lista
const COLORES_FUENTE: readonly ColorLed[] = ["rojo", "azul", "verde"]; // shortcut: sin amarillo (solo 1 paso verde con ±5 %); entra si la perilla gana resolución
const SAL_FUENTE = 0x00f0e17e;
/**
 * La mitad de los pods con perilla la cambian por la de VOLTAJE (fuente de 0 a 8 V y un LED de color). Se pone DESPUÉS del sorteo, con su PRNG por (semilla, pod):
 * lo demás y sus huellas no cambian. El rival tiene la misma variante en el mismo pod, con otro color.
 */
export function conFuente(pod: Pod, semilla: number, rival = false): Pod {
  const rnd = mulberry32(((semilla ^ SAL_FUENTE) + pod.numero) >>> 0);
  if (rnd() < 0.5) return pod;
  const led = COLORES_FUENTE[(Math.floor(rnd() * COLORES_FUENTE.length) + Number(rival)) % COLORES_FUENTE.length]!;
  const verdes = verdesPerilla({ volts: VOLTS_FUENTE, led }), solucion = verdes[Math.floor(verdes.length / 2)]!;
  return { ...pod, zonas: pod.zonas.map((z) => (z.circuito === "perilla" ? { ...z, volts: VOLTS_FUENTE, led, solucion } : z)) };
}

/**
 * Nivel 3: fusible por tamaño/color/marcado. Consumo impreso = 0,9 × el nominal correcto (nominal «ligeramente por encima»); con un motor (arranque, 40 %) solo sirve un «T»
 * y su gemelo «F» del mismo valor va siempre de distractor. Los demás distractores no son correctos con ningún margen de batería (±5 %).
 */
function sortearFusible3(rnd: Rnd, zona: number): ZonaPod {
  const todos = PIEZAS.fusible3;
  for (let i = 0; i < MAX_INTENTOS; i++) {
    const arranque = rnd() < 0.4;
    const solucion = pick(rnd, arranque ? todos.filter((p) => /T:/.test(p)) : todos);
    const consumo = Math.round(amperios(solucion) * 0.9 * 100) / 100;
    const z = { circuito: "fusible3" as const, volts: 12, consumo, ...(arranque && { arranque }) };
    const gemelo = arranque ? [solucion.replace("T:", "F:")] : [];
    const sirve = (p: string) => MARGEN.some((f) => evaluar({ ...z, volts: z.volts * f }, p) === "correcto");
    const otros = shuffle(rnd, todos.filter((p) => p !== solucion && !gemelo.includes(p) && !sirve(p)));
    const cand: ZonaPod = { zona, nombre: ZONAS[zona]!, ...z, opciones: shuffle(rnd, [solucion, ...gemelo, ...otros].slice(0, 3)), solucion };
    if (!validarZona(cand)) return cand;
  }
  throw new Error("sin zona válida para fusible3");
}

/**
 * Cadena de 3 o 4 piezas en serie (cable, LED, resistencia del valor justo para ese LED y, a veces, un segundo cable) con UNA muerta por dentro.
 * La solución es «hueco:repuesto» (el repuesto es la misma pieza que murió); la gaveta lleva 4 repuestos: los 3 tipos de la cadena y un distractor
 * (otro valor de R, o el LED girado). Se repite hasta que validarZona (±5 %) encuentre una sola jugada correcta.
 */
function sortearCadena(rnd: Rnd, zona: number): ZonaPod {
  for (let i = 0; i < MAX_INTENTOS; i++) {
    const volts = pick(rnd, VOLTS_SORTEO);
    const rOk = PIEZAS.led.find((r) => evaluar({ circuito: "led", volts }, r) === "correcto");
    if (!rOk) continue;
    const cadena = shuffle(rnd, ["cable", "led", `r${rOk}`, ...(rnd() < 0.5 ? ["cable"] : [])]);
    const muerta = 1 + Math.floor(rnd() * cadena.length), buena = cadena[muerta - 1]!;
    // La gaveta lleva SIEMPRE los tipos de la cadena (si no, `opciones` ∩ tipos darían candidatos sin medir) y un solo distractor: LED girado u otro valor de R.
    const distractor = pick(rnd, ["ledInv", ...PIEZAS.cadena.filter((p) => p.startsWith("r") && p !== `r${rOk}`)]);
    const cand: ZonaPod = { zona, nombre: ZONAS[zona]!, circuito: "cadena", volts, opciones: shuffle(rnd, [...new Set(cadena), distractor]), solucion: `${muerta}:${buena}`, cadena, muerta };
    if (!validarZona(cand)) return cand;
  }
  throw new Error("sin zona válida para cadena");
}

/**
 * Diagnóstico: cadena en serie de 3 o 4 piezas (1-2 resistencias distintas que dejan el LED bien, el LED y a veces un cable) con UNA avería
 * (abierto: cualquier pieza; corto o valor ×10/÷10: una resistencia) que se nota en el LED. `igual` (rival del duelo): mismo número de piezas y
 * misma avería en otra posición, con otros valores.
 */
export function sortearDiagnostico(rnd: Rnd, zona: number, igual?: ZonaPod, ramas = !!igual?.rama): ZonaPod {
  const averia = igual?.averia ?? pick(rnd, AVERIAS); // primero la avería: un tercio de cada una
  if (ramas) return sortearRamas(rnd, zona, averia, igual);
  for (let i = 0; i < MAX_INTENTOS; i++) {
    const volts = pick(rnd, VOLTS_SORTEO), n = igual?.cadena?.length ?? 3 + Math.floor(rnd() * 2);
    const nR = n - 1 - Math.floor(rnd() * 2); // 3 piezas: 1-2 R (+ cable); 4 piezas: 2-3 R (+ cable). Se repiten valores: con 2 R iguales el corto no se delata solo
    const cadena = shuffle(rnd, [...Array.from({ length: nR }, () => `r${pick(rnd, R_DIAGNOSTICO)}`), "led", ...(n - nR > 1 ? ["cable"] : [])]);
    const muerta = pick(rnd, cadena.flatMap((p, k) => (averia === "abierto" || p.startsWith("r") ? [k + 1] : [])));
    if (igual && muerta === igual.muerta && i < MAX_INTENTOS / 2) continue; // el rival: otra posición
    const r = Number(cadena[muerta - 1]!.slice(1)), real = averia === "valor" ? (rnd() < 0.5 ? r * 10 : r / 10) : undefined;
    const d = { volts, cadena, muerta, averia, ...(real !== undefined && { real }) };
    const cand: ZonaPod = { zona, nombre: ZONAS[zona]!, circuito: "diagnostico" as Circuito, ...d, opciones: cadena.map((_, k) => marcar(k + 1)), solucion: marcar(muerta), enunciado: enunciadoDiag(d) };
    if (!validarZona(cand)) return cand;
  }
  throw new Error("sin zona válida para diagnostico");
}
/** Averías, etapa 2: arriba R + LED (sana, brilla bien); abajo dos R y el LED en orden aleatorio, con la averiada. */
function sortearRamas(rnd: Rnd, zona: number, averia: Averia, igual?: ZonaPod): ZonaPod {
  const probar = (volts: number, cadena: string[], i: number): ZonaPod | null => {
    const muerta = pick(rnd, [3, 4, 5].filter((k) => averia === "abierto" || cadena[k - 1]!.startsWith("r")));
    if (igual && muerta === igual.muerta && i < MAX_INTENTOS / 2) return null; // el rival: otra posición
    const rv = Number(cadena[muerta - 1]!.slice(1)), real = averia === "valor" ? (rnd() < 0.5 ? rv * 10 : rv / 10) : undefined;
    const d = { volts, cadena, muerta, averia, rama: 3, ...(real !== undefined && { real }) };
    const cand: ZonaPod = { zona, nombre: ZONAS[zona]!, circuito: "diagnostico" as Circuito, ...d, opciones: cadena.map((_, k) => marcar(k + 1)), solucion: marcar(muerta), enunciado: enunciadoDiag(d) };
    return validarZona(cand) ? null : cand;
  };
  for (let i = 0; i < MAX_INTENTOS; i++) {
    const volts = pick(rnd, VOLTS_SORTEO), r = () => `r${pick(rnd, R_DIAGNOSTICO)}`;
    const z = probar(volts, [...shuffle(rnd, [r(), "led"]), ...shuffle(rnd, [r(), r(), "led"])], i);
    if (z) return z;
  }
  // Rara vez (≈ 1 de 10 000 duelos) el sorteo a ciegas no da dos ramas sanas bien encendidas: se eligen R con el LED a 10-20 mA (aprox.).
  const bien = (volts: number, ohms: number) => (volts - 2) / ohms >= 0.0105 && (volts - 2) / ohms <= 0.0195;
  for (let i = 0; i < MAX_INTENTOS; i++) {
    const volts = pick(rnd, VOLTS_SORTEO), arriba = R_DIAGNOSTICO.filter((x) => bien(volts, x));
    const pares = R_DIAGNOSTICO.flatMap((x) => R_DIAGNOSTICO.filter((y) => bien(volts, x + y)).map((y) => [x, y] as const));
    if (!arriba.length || !pares.length) continue;
    const [x, y] = pick(rnd, pares), z = probar(volts, [...shuffle(rnd, [`r${pick(rnd, arriba)}`, "led"]), ...shuffle(rnd, [`r${x}`, `r${y}`, "led"])], MAX_INTENTOS);
    if (z) return z;
  }
  throw new Error("sin zona válida para diagnostico en dos ramas");
}

/** Los 5 pods de una partida. Pods 1 a 3: una zona sin cables; pods 4 y 5: de 1 a 4 zonas. Ver `Demo` para los modos demo y `diagnosticoPorDefecto`. */
export function generar(semilla: number, nivel: Perfil, demo: Demo = false, diagnostico = diagnosticoPorDefecto(), fusible = fusiblePorDefecto(), fuente = false): Pod[] {
  const rnd = mulberry32(semilla);
  if (demo === "radar") return Array.from({ length: PODS_POR_PARTIDA }, (_, p) => ({ numero: p + 1, zonas: [sortearZona(rnd, 0, "led", true)] }));
  if (demo === "cableado") {
    for (let i = 0; i < MAX_INTENTOS; i++) {
      // Pod 1: Radar (LED + resistencia, arrastrar); pod 3: perilla (Reactor); pods 2, 4 y 5: Cabina o Turbina (en el 4 y el 5, una o las dos).
      const zonasPorPod = [0, 1, 2, 3, 4].map((p) => shuffle(rnd, [1, 2]).slice(0, p < 3 ? 1 : 1 + Math.floor(rnd() * 2)).sort((a, b) => a - b));
      zonasPorPod[POD_RADAR_DEMO] = [0];
      zonasPorPod[POD_PERILLA_DEMO] = [3];
      // Cabina y Turbina deben salir en la partida (si no, se vuelve a sortear; sigue siendo determinista).
      if (![1, 2].every((z) => zonasPorPod.some((zs) => zs.includes(z)))) continue;
      return zonasPorPod.map((zs, p) => ({ numero: p + 1, zonas: zs.map((z) => sortearZona(rnd, z, ZONAS_CABLEADO[z]!, z === 0)) }));
    }
    throw new Error("sin partida demo con Cabina y Turbina");
  }
  for (let i = 0; i < MAX_INTENTOS; i++) {
    const primeras = shuffle(rnd, [0, 1, 2, 3]).slice(0, 3);
    const zonasPorPod = [
      ...primeras.map((z) => [z]),
      ...[0, 1].map(() => shuffle(rnd, [0, 1, 2, 3]).slice(0, 1 + Math.floor(rnd() * (nivel === 1 ? 3 : 4))).sort((a, b) => a - b)),
    ];
    const circuitos = zonasPorPod.map((zs, p) => zs.map((z) => familiaDe(rnd, z, nivelDePod(nivel, p), p >= 3, fusible)));
    if (faltaCobertura(nivel, circuitos, fusible)) continue; // se vuelve a sortear; sigue siendo determinista
    const pods = zonasPorPod.map((zs, p) => ({
      numero: p + 1,
      zonas: zs.map((z, k) => sortearZona(rnd, z, circuitos[p]![k]!)),
    }));
    const listos = diagnostico ? ponerDiagnostico(pods, semilla, nivel) : pods;
    return fuente ? listos.map((p) => conFuente(p, semilla)) : listos;
  }
  throw new Error("sin partida con cobertura completa");
}

/** Sin «averigua la pieza dañada»: cada zona «cadena» pasa a LED (misma dificultad) DESPUÉS del sorteo y con su PRNG: el resto de la partida y sus huellas no cambian. */
export const sinCadena = (pod: Pod, semilla: number): Pod => ({ ...pod, zonas: pod.zonas.map((z) => (z.circuito === "cadena" ? sortearZona(mulberry32((semilla ^ 0x5ca1ab1e) + pod.numero * 4 + z.zona), z.zona, "led") : z)) });

const SAL_DIAGNOSTICO = 0xd1a6c0de;
export const esDiag = (z: { circuito: string }) => z.circuito === "diagnostico";
/**
 * Pone UNA zona Diagnóstico en los pods con cables (prefiere el pod 5, luego el 4) con su propio PRNG (semilla ^ SAL): 1) en lugar de una zona de
 * dificultad 2 (mismo presupuesto) si la cobertura del perfil sigue completa; 2) si no, en una zona libre del pod (presupuesto + 2, tope 7).
 * `igual` (rival del duelo): la zona Diagnóstico del otro jugador (mismo pod preferido, misma cantidad de piezas y avería; otra posición y valores).
 */
function ponerDiagnostico(pods: Pod[], semilla: number, perfil: Perfil, igual?: { pod: number; zona: ZonaPod }): Pod[] {
  const rnd = mulberry32((semilla ^ SAL_DIAGNOSTICO ^ (igual ? 0x7e57ab1e : 0)) >>> 0);
  const orden = igual ? [igual.pod, 7 - igual.pod] : [4, 3];
  const con = (p: number, zonas: ZonaPod[]) => pods.map((q, i) => (i === p ? { ...q, zonas: zonas.sort((a, b) => a.zona - b.zona) } : q));
  for (const p of orden) {
    const pod = pods[p]!, diag = (zona: number) => sortearDiagnostico(rnd, zona, igual?.zona, perfil !== 1);
    for (const z of shuffle(rnd, pod.zonas.filter((x) => DIFICULTAD[fam(x)] === 2))) {
      const nuevos = con(p, pod.zonas.map((x) => (x === z ? diag(z.zona) : x)));
      if (!faltaCobertura(perfil, nuevos.map((q) => q.zonas.map(fam)))) return nuevos;
    }
  }
  for (const p of orden) {
    const pod = pods[p]!, libres = [0, 1, 2, 3].filter((z) => !pod.zonas.some((x) => x.zona === z));
    if (libres.length && presupuesto(pod) + DIFICULTAD.diagnostico <= 7) return con(p, [...pod.zonas, sortearDiagnostico(rnd, pick(rnd, libres), igual?.zona, perfil !== 1)]);
  }
  for (const p of orden) { // 3) en lugar de una zona de dificultad 1 (presupuesto + 1)
    const pod = pods[p]!, z = pod.zonas.find((x) => DIFICULTAD[fam(x)] === 1 && presupuesto(pod) + 1 <= 7);
    if (!z) continue;
    const nuevos = con(p, pod.zonas.map((x) => (x === z ? sortearDiagnostico(rnd, z.zona, igual?.zona, perfil !== 1) : x)));
    if (!faltaCobertura(perfil, nuevos.map((q) => q.zonas.map(fam)))) return nuevos;
  }
  throw new Error("sin sitio para la zona Diagnóstico");
}

const CON_VARIOS_VALORES: readonly Circuito[] = ["led", "cabina", "divisor", "protegido", "combinar"];

/** Pods del inicio que conservan zona y familia (solo cambian los valores): los 3 primeros salvo en el nivel 3 (experto), donde todos los pods varían. */
const podsFijos = (perfil: Perfil) => (perfil === 3 ? 0 : 3);

/** Misma zona y familia que en `base`: otra solución solo donde el sorteo puede variarla (luces, interruptor y fusible tienen una sola, fija; cadena, fusible3 y placa3 son aleatorias). */
const zonaRival = (rnd: Rnd, base: ZonaPod[], zona: number, c: Circuito) => {
  const igual = base.find((x) => x.zona === zona && x.circuito === c);
  return sortearZona(rnd, zona, c, false, igual && CON_VARIOS_VALORES.includes(c) ? igual.solucion : undefined, igual);
};

/**
 * Un intento de pods con OTRAS zonas y mecánicas: en cada pod, la misma cantidad de zonas y el mismo presupuesto de dificultad que `base`, con las
 * familias permitidas para ese pod (los pods 1-3 siguen sin cables y con una zona; las 3 mecánicas distintas de los pods 1-3 se respetan). `null` si no sale.
 */
function otrasZonas(base: Pod[], rnd: Rnd, perfil: Perfil, distinto: boolean): Pod[] | null {
  const pods: Pod[] = [];
  for (const [i, p] of base.entries()) {
    if (i < podsFijos(perfil)) { pods.push({ numero: p.numero, zonas: p.zonas.map((z) => zonaRival(rnd, p.zonas, z.zona, fam(z))) }); continue; }
    const nivel = nivelDePod(perfil, i), cables = i >= 3, meta = presupuesto(p);
    const usadas = i < 3 ? pods.flatMap((q) => q.zonas.map((z) => z.zona)) : [];
    const libres = [0, 1, 2, 3].filter((z) => !usadas.includes(z));
    const clave = (zs: { zona: number; circuito: Circuito }[]) => zs.map((z) => `${z.zona}${z.circuito}`).sort().join();
    let zonas: ZonaPod[] | undefined;
    for (let t = 0; t < 80 && !zonas; t++) {
      const elegidas = shuffle(rnd, libres).slice(0, p.zonas.length).sort((x, y) => x - y);
      if (elegidas.length < p.zonas.length) return null;
      const fams = elegidas.map((z) => pick(rnd, familias(z, nivel, cables)));
      if (fams.reduce((n, c) => n + DIFICULTAD[c], 0) !== meta) continue;
      if (distinto && t < 60 && clave(elegidas.map((zona, k) => ({ zona, circuito: fams[k]! }))) === clave(p.zonas)) continue;
      zonas = elegidas.map((z, k) => zonaRival(rnd, p.zonas, z, fams[k]!));
    }
    if (!zonas) return null;
    pods.push({ numero: p.numero, zonas });
  }
  return faltaCobertura(perfil, pods.map((p) => p.zonas.map((z) => fam(z)))) ? null : pods;
}

/**
 * Pods del segundo jugador de un duelo, para que nadie copie al rival. Mismo presupuesto de dificultad en cada pod y misma cobertura de conceptos, pero:
 *  1. pods 1-3 (salvo en el nivel 3): la misma zona y familia que A, con otros valores y otra solución;
 *  2. pods 4-5 (y todos en el nivel 3): otras zonas y mecánicas en el mismo pod (A: fusible en el Reactor; B: placa en la Cabina) cuando el nivel lo permite;
 *  3. si eso no sale (nivel 1), las mismas zonas con otra familia de la misma dificultad, y siempre otros valores y otra solución cuando la familia puede variarla.
 * Determinista por (semilla, perfil).
 */
export function podsRival(base: Pod[], semilla: number, perfil: Perfil, fuente = false): Pod[] {
  const pods = rivalDe(base, semilla, perfil);
  return fuente ? pods.map((p) => conFuente(p, semilla, true)) : pods;
}

function rivalDe(base: Pod[], semilla: number, perfil: Perfil): Pod[] {
  // Con Diagnóstico: el rival se sortea sobre los pods de siempre (base sin Diagnóstico, misma semilla) y luego recibe su zona Diagnóstico «gemela».
  const p = base.findIndex((q) => q.zonas.some(esDiag));
  if (p >= 0) return ponerDiagnostico(rivalSinDiagnostico(generar(semilla, perfil, false, false), semilla, perfil), semilla, perfil, { pod: p, zona: base[p]!.zonas.find(esDiag)! });
  return rivalSinDiagnostico(base, semilla, perfil);
}

function rivalSinDiagnostico(base: Pod[], semilla: number, perfil: Perfil): Pod[] {
  const rnd = mulberry32((semilla ^ 0x7e57ab1e) >>> 0);
  for (let i = 0; i < 40; i++) { const pods = otrasZonas(base, rnd, perfil, i < 30); if (pods) return pods; }
  const sortear = (cambiar: number) => base.map((p, i) => ({
    numero: p.numero,
    zonas: p.zonas.map((z) => {
      const hermanas = i < podsFijos(perfil) ? [] : familias(z.zona, nivelDePod(perfil, i), i >= 3).filter((c) => c !== fam(z) && DIFICULTAD[c] === DIFICULTAD[fam(z)]);
      return zonaRival(rnd, p.zonas, z.zona, hermanas.length && rnd() < cambiar ? pick(rnd, hermanas) : fam(z));
    }),
  }));
  // La cobertura de familias del perfil debe cumplirse también para este jugador; si no sale, solo se cambian los valores (siempre cumple).
  for (let i = 0; i < 100; i++) {
    const pods = sortear(i < 20 ? 1 : 0.5);
    if (!faltaCobertura(perfil, pods.map((p) => p.zonas.map((z) => fam(z))))) return pods;
  }
  return sortear(0);
}

/**
 * Pod `numero` (desde 1) del modo Oleadas, determinista por (semilla, nivel, numero): cada 3 pods sube un escalón
 * (1 zona, 2, 3 y tope de 4). Cada zona se valida igual que en `generar`; no hay cobertura ni presupuesto de partida.
 */
export function generarOleada(semilla: number, nivel: Nivel, numero: number, diagnostico = diagnosticoPorDefecto(), fuente = false): Pod {
  const rnd = mulberry32(semilla + Math.imul(numero, 0x9e3779b1));
  const zonas = shuffle(rnd, [0, 1, 2, 3]).slice(0, Math.min(4, 1 + Math.floor((numero - 1) / 3))).sort((a, b) => a - b);
  const pod: Pod = { numero, zonas: zonas.map((z) => sortearZona(rnd, z, familiaDe(rnd, z, nivel, numero > 3))) };
  // Diagnóstico (después del sorteo, PRNG aparte): en los pods con cables múltiplos de 3 (6, 9, 12…), en lugar de su primera zona de dificultad 2.
  const z2 = diagnostico && numero % 3 === 0 ? pod.zonas.find((z) => DIFICULTAD[fam(z)] === 2) : undefined;
  if (z2) pod.zonas = pod.zonas.map((z) => (z === z2 ? sortearDiagnostico(mulberry32((semilla ^ SAL_DIAGNOSTICO) + numero), z.zona, undefined, nivel !== 1) : z));
  if (encadena(semilla, numero)) {
    // supuesto: solo las zonas de resistencia (Radar y Cabina simple) se encadenan: su solución cambia con la batería; el cableado y el fusible tienen una sola solución.
    const base = pod.zonas.filter((z) => z.circuito === "led" || z.circuito === "cabina");
    if (base.length) {
      const b = pick(rnd, base);
      pod.encadenada = sortearZona(rnd, b.zona, b.circuito, false, b.solucion);
    }
  }
  return fuente ? conFuente(pod, semilla) : pod;
}

/**
 * Rampa de la falla encadenada en Oleadas (una oleada = 3 pods): nada en las oleadas 1 y 2; desde la oleada 3, un pod de cada 3;
 * desde la oleada 5, uno de cada 2. Cuál pod de cada grupo lo decide la semilla. Único sitio donde se cambia.
 */
export const ENCADENADAS = [{ oleada: 5, cada: 2 }, { oleada: 3, cada: 3 }] as const;
export const oleadaDe = (numero: number) => Math.floor((numero - 1) / 3) + 1;
export function encadena(semilla: number, numero: number): boolean {
  const r = ENCADENADAS.find((e) => oleadaDe(numero) >= e.oleada);
  if (!r) return false;
  const i = numero - ((r.oleada - 1) * 3 + 1), grupo = Math.floor(i / r.cada);
  return i % r.cada === Math.floor(mulberry32((semilla ^ Math.imul(grupo + 1, 0x85ebca6b)) >>> 0)() * r.cada);
}

/** null si el pod de Oleadas es válido (sus zonas y, si trae, la falla encadenada); si no, el motivo. */
export function validarPodOleada(p: Pod, nivel: Nivel, diagnostico = diagnosticoPorDefecto()): string | null {
  for (const z of p.zonas) {
    const diag = diagnostico && p.numero % 3 === 0 && esDiag(z) && p.zonas.filter(esDiag).length === 1;
    if (!diag && !familias(z.zona, nivel, p.numero > 3).includes(fam(z))) return `pod ${p.numero}: familia ${fam(z)}`;
    const e = validarZona(z);
    if (e) return `pod ${p.numero}: ${e}`;
  }
  const c = p.encadenada;
  if (!c) return null;
  const b = p.zonas.find((z) => z.zona === c.zona);
  if (!b || b.circuito !== c.circuito || (c.circuito !== "led" && c.circuito !== "cabina")) return `pod ${p.numero}: encadenada en zona o familia distinta`;
  if (c.solucion === b.solucion) return `pod ${p.numero}: encadenada con la misma solución`;
  const e = validarZona(c);
  return e && `pod ${p.numero}: encadenada, ${e}`;
}

/** null si la zona es válida; si no, el motivo. */
export function validarZona(z: ZonaPod): string | null {
  if (z.circuito === "placa3") return validarProblema(z); // vale cualquier montaje que cumpla el objetivo: la referencia cumple y las trampas no
  if (esDiag(z)) return z.cadena ? validarDiagnostico({ ...z, cadena: z.cadena }) : "diagnóstico: sin cadena"; // una sola jugada correcta: marcar la `muerta`
  if (z.circuito === "perilla") { // vale cualquier paso de la zona verde; con la perilla al tope de corriente (paso 0) se quema y al otro extremo la luz es poca
    const verdes = verdesPerilla(z), tope = z.led ? String(PASOS_PERILLA) : "0"; // el extremo que quema: voltaje al máximo o resistencia a cero
    return z.opciones.length === PIEZAS.perilla.length && verdes.length >= 2 && verdes.includes(z.solucion) && MARGEN.every((f) => evaluar({ ...z, volts: z.volts * f }, tope) === "se quema")
      ? null : `perilla ${z.volts} V: zona verde [${verdes}]`;
  }
  if (z.opciones.length < 2 || new Set(z.opciones).size !== z.opciones.length) return "opciones repetidas o insuficientes";
  if (!z.opciones.every((p) => PIEZAS[z.circuito].includes(p))) return "pieza fuera de catálogo";
  // Cadena: la jugada es «hueco:repuesto»; se prueban todas (y no poner nada) y debe quedar una sola correcta.
  const todas = z.circuito === "cadena" ? ["ninguna", ...jugadas(z)] : z.opciones;
  if (z.circuito === "cadena" && (!z.cadena || !z.muerta || z.solucion !== `${z.muerta}:${z.cadena[z.muerta - 1]}`)) return "cadena mal formada";
  if (z.circuito === "cadena" && !z.cadena!.every((p) => z.opciones.includes(p))) return "cadena: faltan tipos de la cadena en la gaveta";
  for (const f of MARGEN) {
    const correctas = todas.filter((p) => evaluar({ ...z, volts: z.volts * f }, p) === "correcto");
    if (correctas.length !== 1 || correctas[0] !== z.solucion) {
      return `${f === 1 ? "solución no única" : "sin margen"}: ${z.circuito} ${z.volts} V [${z.opciones}] → [${correctas}]`;
    }
  }
  return null;
}

/** null si la partida cumple estructura, unicidad, márgenes, cobertura y presupuesto; si no, el motivo. */
export function validarPartida(pods: Pod[], nivel: Perfil, demo: Demo = false, diagnostico = diagnosticoPorDefecto()): string | null {
  if (pods.length !== PODS_POR_PARTIDA) return "no son 5 pods";
  if (demo === "cableado") {
    for (const [i, p] of pods.entries()) {
      const zs = p.zonas.map((z) => z.zona);
      if (p.numero !== i + 1) return `demo, pod ${i + 1}: número ${p.numero}`;
      if (i < 3 ? zs.length !== 1 : zs.length < 1 || zs.length > 2) return `demo, pod ${i + 1}: ${zs.length} zonas`;
      if (new Set(zs).size !== zs.length) return `demo, pod ${i + 1}: zonas repetidas`;
      for (const z of p.zonas) {
        const fija = i === POD_RADAR_DEMO ? 0 : i === POD_PERILLA_DEMO ? 3 : undefined;
        if (ZONAS_CABLEADO[z.zona] !== fam(z) || z.nombre !== ZONAS[z.zona] || (fija === undefined ? z.zona === 0 || z.zona === 3 : z.zona !== fija)) return `demo, pod ${i + 1}: no es la zona del demo`;
        if (z.circuito === "led") { if (!VOLTS_DEMO.includes(z.volts as 4.5 | 9) || z.opciones.length !== PIEZAS.led.length) return `demo, pod ${i + 1}: batería u opciones`; }
        else if (z.circuito !== "perilla" && z.circuito !== "placa3" && (z.volts !== VOLTS_FIJO || z.opciones.length !== PIEZAS[z.circuito].length)) return `demo, pod ${i + 1}: batería u opciones`;
        const e = validarZona(z);
        if (e) return `demo, pod ${i + 1}: ${e}`;
      }
    }
    const usadas = pods.flatMap((p) => p.zonas.map((z) => fam(z)));
    return usadas.includes("luces") && usadas.includes("interruptor") ? null : "demo: falta Cabina o Turbina";
  }
  if (demo === "radar") {
    for (const [i, p] of pods.entries()) {
      const z = p.zonas[0];
      if (p.numero !== i + 1 || p.zonas.length !== 1 || !z || z.zona !== 0 || z.nombre !== "radar" || z.circuito !== "led") return `demo, pod ${i + 1}: no es solo Radar con LED`;
      if (!VOLTS_DEMO.includes(z.volts as 4.5 | 9) || z.opciones.length !== PIEZAS.led.length) return `demo, pod ${i + 1}: batería u opciones`;
      const e = validarZona(z);
      if (e) return `demo, pod ${i + 1}: ${e}`;
    }
    return null;
  }
  for (const [i, p] of pods.entries()) {
    const zs = p.zonas.map((z) => z.zona);
    if (p.numero !== i + 1) return `pod ${i + 1}: número ${p.numero}`;
    if (i < 3 ? zs.length !== 1 : zs.length < 1 || zs.length > 4) return `pod ${p.numero}: ${zs.length} zonas`;
    if (new Set(zs).size !== zs.length || zs.some((z) => !ZONAS[z])) return `pod ${p.numero}: zonas inválidas`;
    if (presupuesto(p) > (i < 3 ? 2 : 7)) return `pod ${p.numero}: presupuesto ${presupuesto(p)}`;
    for (const z of p.zonas) {
      if (!(diagnostico && i >= 3 && esDiag(z)) && !familias(z.zona, nivelDePod(nivel, i), i >= 3).includes(fam(z)) || z.nombre !== ZONAS[z.zona]) return `pod ${p.numero}: familia ${fam(z)}`;
      const e = validarZona(z);
      if (e) return `pod ${p.numero}: ${e}`;
    }
  }
  const diag = pods.flatMap((p) => p.zonas).filter(esDiag).length;
  if (diag !== (diagnostico ? 1 : 0)) return `${diag} zonas Diagnóstico`;
  return faltaCobertura(nivel, pods.map((p) => p.zonas.map((z) => fam(z))));
}

/**
 * Valida `familias.json` con el motor: forma, familias conocidas, dificultad definida, cobertura dentro de lo sorteable
 * y que cada falla sea reproducible (el motor sortea una zona con solución única y margen ±5 %). Lanza con el motivo.
 */
export function validarFamilias(d: typeof FAMILIAS): void {
  const bad = (m: string): never => { throw new Error(`familias.json inválido: ${m}`); };
  const usadas = new Set<string>();
  for (const nivel of ["1", "2", "3"] as const) {
    for (const col of ["sinCables", "conCables"] as const) {
      const zs = d.zonas?.[nivel]?.[col];
      if (!Array.isArray(zs) || zs.length !== ZONAS.length) bad(`zonas.${nivel}.${col} debe tener ${ZONAS.length} zonas`);
      zs.forEach((fs: string[], z: number) => {
        if (!Array.isArray(fs) || fs.length === 0) bad(`zonas.${nivel}.${col}[${z}] vacía`);
        for (const c of fs) {
          if (!(c in PIEZAS)) bad(`familia desconocida "${c}" en zonas.${nivel}.${col}[${z}]`);
          if (typeof (d.dificultad as Partial<Record<Circuito, number>> | undefined)?.[c as Circuito] !== "number") bad(`falta dificultad de "${c}"`);
          try { for (let s = 0; s < 5; s++) sortearZona(mulberry32(s), z, c as Circuito); } catch { bad(`el motor no reproduce la falla "${c}" (zona ${z})`); }
          usadas.add(c);
        }
      });
    }
    for (const c of d.cobertura?.[nivel] ?? bad(`falta cobertura.${nivel}`)) if (!usadas.has(c)) bad(`cobertura.${nivel}: "${c}" no está en ninguna zona`);
  }
}
validarFamilias(FAMILIAS);
