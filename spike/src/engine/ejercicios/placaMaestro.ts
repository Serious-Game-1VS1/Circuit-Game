/**
 * Mecánica «placa», modo MAESTRO (boceto aprobado propuestas/BOCETO-PLACA-MAESTRO.html): la cima, después de Experto. DIAGNOSTICAR y DISEÑAR
 * sobre la nave entera del sorteo Experto (misma placa libre, mismas piezas y valores por partida).
 *  N1 AVERÍA: la nave llega armada con 2 averías que se ven con la nave normal; se mide y se cambia SOLO lo malo.
 *  N2 AVERÍA OCULTA: una visible y otra que solo aparece en la tormenta o por la regla del fusible menor (diodo cambiado por un puente, fusible grande).
 *  N3 ENCARGO: la nave funciona pero no cumple la ficha del cliente: corriente máxima de la pila, segundos de LED en el apagón y fusible justo.
 * Juicio (`revisarMaestro`): el del Experto (revisarExperto con la tormenta y la regla del fusible menor) más, en N1-N2, «no tocar lo bueno»
 * (`secreto.buenas`, que no viaja: lo quita `vistoPlaca`) y, en N3, la ficha. Jugada y reto: los de la placa (`EjPlaca` con `modo: "maestro"`).
 * Medidas del multímetro: MEDIDAS_MAESTRO gratis por nivel; cada una de más cuesta MEDIDA_EXTRA_MS (la cobra el árbitro con la Pista `medida: true`).
 */
import { ANTES_S, codificar, decodificar, ENTRADA, FILAS_NAVE, fotoNave, luce, simularNave, tipoDe, valorDe, veredictoNave, type Montaje3, type Puesta } from "../placa3.js";
import { corrienteFusible, referencia, revisarExperto, type SorteoExperto } from "../experto.js";
import type { Rnd, Veredicto } from "./comun.js";
import { leerPlaca, type EjPlaca, type EjPlacaVisto } from "./placa.js";

/**
 * Cuenta atrás por nivel. N1 210 s, como el Experto: aquí no se cablea la placa (los ~15 s del Experto se van en medir). N2 240 s: +30 s para ver la
 * tormenta y repensar, porque la avería oculta no se ve con la nave normal. N3 240 s: tres cálculos encadenados (pila, R×C y fusible del motor nuevo).
 * Los 3 niveles (690 s) caben en la partida de 12 min aunque se agote cada cuenta atrás.
 */
export const LIMITE_PLACA_MAESTRO_MS: readonly [number, number, number] = [210_000, 240_000, 240_000];
/** Medidas gratis por nivel; cada una de más cuesta MEDIDA_EXTRA_MS (un tercio de pista: medir es lo que queremos que hagan). */
export const MEDIDAS_MAESTRO = [6, 6, 4] as const;
export const MEDIDA_EXTRA_MS = 10_000;
/** Bot del cliente: más lento y torpe que en Novato, como la placa Técnico. */
export const BOT_PLACA_MAESTRO = 1.3;
export const NOMBRE_MAESTRO = ["AVERÍA", "AVERÍA OCULTA", "ENCARGO"] as const;

export type Averia = "diodoReves" | "capReves" | "rAlta" | "rielFocos" | "rielLed" | "rielMotor" | "fusibleGrande" | "diodoPuenteado";
const VISIBLES: readonly Averia[] = ["diodoReves", "capReves", "rAlta", "rielFocos", "rielLed", "rielMotor"];
const OCULTAS: readonly Averia[] = ["fusibleGrande", "diodoPuenteado"];
/** Fallas que una avería oculta puede dar: las del incidente o la regla del fusible, nunca las de la nave normal. */
export const OCULTA = /^(fuga|tormenta|sinCapacitor|capSuelto|fusibleGrande)$/;
/** Zona de cada avería: N1 siembra las dos en zonas distintas (salvo la R, que comparte zona con el LED). */
export const ZONA_AVERIA: Record<Averia, "luces" | "emergencia" | "motor"> = {
  diodoReves: "emergencia", capReves: "emergencia", rAlta: "emergencia", rielFocos: "luces", rielLed: "emergencia", rielMotor: "motor", fusibleGrande: "motor", diodoPuenteado: "emergencia",
};

/** La ficha del encargo (N3): la pila da como máximo `imax` A y el LED sigue visible `aguante` s en el apagón. */
export interface Ficha { imax: number; aguante: number }
/** Lo que el árbitro guarda del nivel (no viaja: `vistoPlaca` lo quita): las averías sembradas y lo bueno (piezas y cables), codificado. */
export interface SecretoMaestro { averias: Averia[]; buenas: string }
export type EjMaestro = EjPlaca & { modo: "maestro"; medidas: number; averias: number };
export const esPlacaMaestro = (e: { tipo: string; modo?: string }): boolean => e.tipo === "placa" && e.modo === "maestro";

const pick = <T>(rnd: Rnd, xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)]!;
const igualK = (a: readonly string[], b: readonly string[]) => (a[0] === b[0] && a[1] === b[1]) || (a[0] === b[1] && a[1] === b[0]);
/** La pila real varía ±5 % (como en el Experto). */
const MARGEN = [0.95, 1, 1.05];
/** Electrolíticos de laboratorio: ±20 %. */
const TOL_C = 0.2;
const S1 = "S:int:1";
/** El mismo capacitor con su capacidad × k (solo para simular la tolerancia: capF lee la cifra del id). */
const capK = (id: string, k: number) => `C:${Math.round(Number(valorDe(id).replace("uF", "")) * k)}uF:1`;

/** Siembra una avería. Devuelve el montaje roto y qué piezas/cables dejan de ser «buenos». */
function sembrar(m: Montaje3, a: Averia, opciones: readonly string[], v: number): { m: Montaje3; malas: string[]; cables: [string, string][] } | null {
  const de = (t: string) => m.piezas.find((p) => tipoDe(p.id) === t);
  const cambia = (id: string, f: (p: Puesta) => Puesta) => ({ ...m, piezas: m.piezas.map((p) => (p.id === id ? f(p) : p)) });
  const riel = (punta: string) => { // el cable de esa carga va al riel + en vez del −: la carga mide 0 V
    const k = m.cables.findIndex((c) => c.includes(punta));
    if (k < 0) return null;
    const nuevo = m.cables[k]!.map((h) => (h[0] === "-" ? `+${h.slice(1)}` : h)) as [string, string];
    return { m: { ...m, cables: m.cables.map((c, i) => (i === k ? nuevo : c)) }, malas: [], cables: [nuevo] };
  };
  const d = de("D"), c = de("C"), r = de("R"), u = de("U"), L = de("L");
  switch (a) {
    case "diodoReves": return d ? { m: cambia(d.id, (p) => ({ ...p, g: !p.g })), malas: [d.id], cables: [] } : null;
    case "capReves": return c ? { m: cambia(c.id, (p) => ({ ...p, g: !p.g })), malas: [c.id], cables: [] } : null;
    case "rAlta": { // una R de la gaveta con la que el LED brilla poco (3-8,5 mA)
      if (!r || !L) return null;
      const alta = opciones.filter((o) => tipoDe(o) === "R" && o !== r.id && Number(valorDe(o)) > Number(valorDe(r.id))).find((o) => {
        const i = Math.abs(fotoNave(cambia(r.id, (p) => ({ ...p, id: o })), v).piezas[L.id] ?? 0);
        return i > 0.003 && i < 0.0085;
      });
      return alta ? { m: cambia(r.id, (p) => ({ ...p, id: alta })), malas: [alta], cables: [] } : null;
    }
    case "rielFocos": return riel("2,4");
    case "rielLed": return riel("5,8");
    case "rielMotor": return riel("10,4");
    case "fusibleGrande": { // el mayor de la gaveta: la nave funciona, pero protege peor
      const mayor = opciones.filter((o) => tipoDe(o) === "U").sort((x, y) => Number(valorDe(y)) - Number(valorDe(x)))[0];
      return u && mayor && mayor !== u.id ? { m: cambia(u.id, (p) => ({ ...p, id: mayor })), malas: [mayor], cables: [] } : null;
    }
    case "diodoPuenteado": { // quitaron el diodo y pusieron un puente: la luz funciona, pero en el apagón la carga se escapa a los focos
      if (!d) return null;
      const puente = [...ENTRADA[1].puente] as [string, string];
      return { m: { piezas: m.piezas.filter((p) => p.id !== d.id), cables: [...m.cables, puente] }, malas: [], cables: [puente] };
    }
  }
}

const pasa = (m: Montaje3, v: number, opciones: readonly string[]) => MARGEN.every((k) => !revisarExperto("tormenta", m, v * k, opciones).falla);
const fallaSiempre = (m: Montaje3, v: number, opciones: readonly string[]) => MARGEN.every((k) => !!revisarExperto("tormenta", m, v * k, opciones).falla);

/**
 * Segundos que el LED de emergencia sigue visible tras el corte (simulados hasta `tope` s). Lo calcula el motor: en el apagón el capacitor
 * descarga por la R y el LED (RC con la caída del LED) y el LED se ve mientras le pasan ≥ 2 mA (LED_VISIBLE_A). Con 15 mA de partida eso da
 * ≈ 2·R·C segundos (ln(15/2) ≈ 2): es una aproximación del motor, no una fórmula de libro (la pista 2 del N3 la usa; debe validarla un docente).
 */
export function autonomia(m: Montaje3, v: number, tope = 12): number {
  const L = m.piezas.find((p) => tipoDe(p.id) === "L")?.id;
  if (!L || !m.piezas.some((p) => tipoDe(p.id) === "C")) return 0;
  const c = simularNave(m, v, [{ hasta: ANTES_S, e: {} }, { hasta: ANTES_S + tope, e: { sinPila: true } }]).filter((x) => x.t >= ANTES_S);
  const k = c.findIndex((x) => !luce(x, L, v));
  return Math.round((k < 0 ? tope : k * 0.1) * 10) / 10;
}
/** Corriente que entrega la pila con la nave normal (A); Infinity si hay corto. */
export const ipila = (m: Montaje3, v: number) => { const f = fotoNave(m, v); return f.corto ? Infinity : f.ipila ?? 0; };

export type FallaMaestro = "piezaBuena" | "pila" | "aguante" | "dosCap";
/** Ficha del encargo (N3): un solo capacitor, la pila no da más de `imax` y el LED aguanta `aguante` s. null = cumple. */
export function fallaFicha(m: Montaje3, v: number, f: Ficha): FallaMaestro | null {
  if (m.piezas.filter((p) => tipoDe(p.id) === "C").length > 1) return "dosCap";
  if (ipila(m, v) > f.imax) return "pila";
  if (autonomia(m, v, f.aguante) < f.aguante) return "aguante"; // basta simular hasta los segundos de la ficha
  return null;
}
/** ¿Se tocó algo bueno? (N1-N2): cada pieza buena en su sitio y con su giro, y cada cable bueno puesto. */
export function tocaBuena(m: Montaje3, buenas: Montaje3): boolean {
  return buenas.piezas.some((b) => !m.piezas.some((p) => p.id === b.id && p.f === b.f && p.c === b.c && p.g === b.g))
    || buenas.cables.some((b) => !m.cables.some((c) => igualK(c, b)));
}
/** Cambios respecto al montaje con el que llegó el nivel (piezas giradas, cambiadas, movidas o quitadas y cables). Solo se muestra. */
export function cambios(m: Montaje3, base: Montaje3): number {
  const misma = (a: Puesta, b: Puesta) => a.id === b.id && a.f === b.f && a.c === b.c && a.g === b.g;
  const pz = base.piezas.filter((b) => !m.piezas.some((p) => misma(p, b))).length + m.piezas.filter((p) => !base.piezas.some((b) => misma(p, b))).length;
  const sale = base.cables.filter((b) => !m.cables.some((c) => igualK(c, b))).length, entra = m.cables.filter((c) => !base.cables.some((b) => igualK(c, b))).length;
  return Math.ceil(pz / 2) + Math.max(sale, entra);
}

/** N1 (n = 0) y N2 (n = 1): la referencia del Experto con 2 averías. `ref` ya pasa la tormenta (se comprueba una vez fuera). */
function nivelAveria(x: SorteoExperto, ref: Montaje3, n: 0 | 1, rnd: Rnd): EjMaestro | null {
  const v = x.volts;
  const a1 = n === 0 ? pick(rnd, VISIBLES) : pick(rnd, OCULTAS);
  const a2 = pick(rnd, VISIBLES.filter((a) => a !== a1 && (n === 1 || ZONA_AVERIA[a] !== ZONA_AVERIA[a1] || a1 === "rAlta")));
  let m = ref, malas: string[] = [], cables: [string, string][] = [], soloOculta: Montaje3 | null = null;
  for (const a of [a1, a2]) {
    const s = sembrar(m, a, x.opciones, v);
    if (!s) return null;
    m = s.m; malas = [...malas, ...s.malas]; cables = [...cables, ...s.cables];
    if (n === 1 && a === a1) soloOculta = m;
  }
  if (!fallaSiempre(m, v, x.opciones)) return null;
  // N2: arreglada la visible, la oculta sigue fallando, pero solo en el incidente o por la regla del fusible (sin el diodo, el LED puede pasarse de 20 mA: eso ya se ve)
  if (soloOculta && !MARGEN.every((k) => OCULTA.test(revisarExperto("tormenta", soloOculta, v * k, x.opciones).falla ?? ""))) return null;
  const buenas = { piezas: m.piezas.filter((p) => !malas.includes(p.id)), cables: m.cables.filter((c) => !cables.some((k) => igualK(c, k))) };
  return {
    tipo: "placa", nivel: n, modo: "maestro", incidentes: ["tormenta"], plantilla: "tormenta", volts: v, opciones: [...x.opciones], base: codificar(m),
    solucion: codificar(ref), trampas: [], medidas: MEDIDAS_MAESTRO[n], averias: 2, secreto: { averias: [a1, a2], buenas: codificar(buenas) },
  };
}

/**
 * N3: la nave funciona con el motor grande y el capacitor de 4700 µF; la ficha pide menos corriente y más segundos de luz. Determinista para un
 * `chico` (motor pequeño): el sorteo prueba cada uno una sola vez. La ficha es justa con la pila a ±5 % Y los capacitores a ±20 %: la solución
 * (motor chico, su fusible justo y 10000 µF) cumple con el capacitor a −20 %, y ninguna R buena con 4700 µF llega ni con el capacitor a +20 %.
 */
const USOF = ["U:0.25:1", "U:0.5:1", "U:1:1", "U:2:1"];
/** Las cuentas del encargo solo dependen de la pila, las piezas de la nave, las R de la gaveta y el motor chico: se hacen una vez por proceso
 * (como `memo` en experto.ts; hay pocas combinaciones) y así el árbitro, que abre muchas salas, no repite las simulaciones del apagón. */
const memoEncargo = new Map<string, { uG: string; uC: string; ficha: Ficha } | null>();
function cuentasEncargo(x: SorteoExperto, mChico: string, rIds: readonly string[]): { uG: string; uC: string; ficha: Ficha } | null {
  const v = x.volts, opc = [...rIds, mChico, ...USOF, "C:2200uF:1", "C:10000uF:1"];
  const menorPara = (motor: string) => { const i = corrienteFusible(referencia("tormenta", { ...x.ids, m: motor, u: "U:2:1" }), v, "U:2:1"); return USOF.filter((u) => Number(valorDe(u)) >= i * 1.06).sort((a, b) => Number(valorDe(a)) - Number(valorDe(b)))[0]; };
  const uG = menorPara(x.ids.m), uC = menorPara(mChico);
  if (!uG || !uC || uG === uC) return null;
  const base = referencia("tormenta", { ...x.ids, u: uG }), sol = conCap(referencia("tormenta", { ...x.ids, m: mChico, u: uC }), "C:10000uF:1");
  // la pila: entre lo que pide la nave con el motor chico y con el grande
  const iC = Math.max(...MARGEN.map((k) => ipila(sol, v * k))), iG = Math.min(...MARGEN.map((k) => ipila(base, v * k)));
  const imax = Math.ceil((iC + 0.02) * 20) / 20;
  if (imax >= iG - 0.02) return null;
  // el apagón: más de lo que da cualquier R buena con 4700 µF (+20 %) y menos de lo que da la R de la solución con 10000 µF (−20 %).
  // Con más pila el capacitor sale más cargado y el LED dura más: el mejor caso es la pila a +5 % y el peor a −5 % (el test lo comprueba).
  const ledBien = (m: Montaje3) => { const i = Math.abs(fotoNave(m, v).piezas["L:rojo:1"] ?? 0); return i >= 0.01 && i <= 0.02; };
  const conR = (m: Montaje3, r: string) => ({ ...m, piezas: m.piezas.map((p) => (tipoDe(p.id) === "R" ? { ...p, id: r } : p)) });
  const rs = rIds.map((r) => conR(sol, r)).filter(ledBien);
  const mejor4700 = Math.max(...rs.map((m) => autonomia(conCap(m, capK("C:4700uF:1", 1 + TOL_C)), v * MARGEN[2]!)));
  const aguante = Math.floor(mejor4700) + 1;
  if (aguante > autonomia(conCap(sol, capK("C:10000uF:1", 1 - TOL_C)), v * MARGEN[0]!, aguante + 1) - 0.5) return null;
  const ficha = { imax, aguante };
  if (!fallaFicha(base, v, ficha) || !pasa(base, v, opc) || !pasa(sol, v, opc) || MARGEN.some((k) => fallaFicha(sol, v * k, ficha))) return null;
  return { uG, uC, ficha };
}
const conCap = (m: Montaje3, c: string) => ({ ...m, piezas: m.piezas.map((p) => (tipoDe(p.id) === "C" ? { ...p, id: c } : p)) });

function nivelEncargo(x: SorteoExperto, chico: number): EjMaestro | null {
  const v = x.volts, mChico = `M:${v}_${chico}:2`, rIds = x.opciones.filter((o) => tipoDe(o) === "R").sort();
  const k = `${v}|${x.ids.f1}|${x.ids.m}|${x.ids.r}|${mChico}|${rIds.join()}`;
  if (!memoEncargo.has(k)) memoEncargo.set(k, cuentasEncargo(x, mChico, rIds));
  const c = memoEncargo.get(k);
  if (!c) return null;
  const { uG, uC, ficha } = c;
  const opc0 = [...new Set([...x.opciones.filter((o) => tipoDe(o) !== "U"), mChico, ...USOF, "C:2200uF:1", "C:10000uF:1"])];
  const base = referencia("tormenta", { ...x.ids, u: uG }), sol = conCap(referencia("tormenta", { ...x.ids, m: mChico, u: uC }), "C:10000uF:1");
  return {
    tipo: "placa", nivel: 2, modo: "maestro", incidentes: ["tormenta"], plantilla: "tormenta", volts: v, opciones: opc0, base: codificar(base),
    solucion: codificar(sol), trampas: [], medidas: MEDIDAS_MAESTRO[2], averias: 0, ficha,
  };
}

/**
 * Los 3 niveles de una partida Maestra sobre el sorteo Experto `x` (iguales para los dos rivales); null si este `x` no da un encargo justo
 * (motor ya chico, fusibles iguales…): quien llama sortea otro `x`. Primero el N3 (descarta rápido) y la referencia se valida una sola vez.
 */
export function sortearPartidaMaestro(x: SorteoExperto, rnd: Rnd): [EjMaestro, EjMaestro, EjMaestro] | null {
  const ma = Number(x.ids.m.split("_")[1]!.split(":")[0]);
  const chicos = [0.2, 0.3].filter((a) => a < ma - 0.05);
  if (rnd() < 0.5) chicos.reverse();
  let n3: EjMaestro | null = null;
  for (const c of chicos) if ((n3 = nivelEncargo(x, c))) break;
  if (!n3) return null;
  const ref = referencia("tormenta", x.ids);
  if (!pasa(ref, x.volts, x.opciones)) return null;
  const nivel = (n: 0 | 1) => { for (let i = 0; i < 12; i++) { const e = nivelAveria(x, ref, n, rnd); if (e) return e; } return null; };
  const n1 = nivel(0), n2 = n1 && nivel(1);
  return n1 && n2 ? [n1, n2, n3] : null;
}

/** El juicio del árbitro. `e` lleva su secreto (el árbitro lo tiene; el cliente no: sin él, N1-N2 se juzgan solo por física). */
export function revisarMaestro(e: EjPlacaVisto, m: Montaje3): { falla: string | null } {
  const r = revisarExperto("tormenta", m, e.volts, e.opciones);
  if (r.falla) return { falla: r.falla };
  if (e.ficha) return { falla: fallaFicha(m, e.volts, e.ficha) };
  const sec = (e as EjPlaca).secreto, b = sec && decodificar(sec.buenas, e.opciones, FILAS_NAVE);
  return { falla: b && tocaBuena(m, b) ? "piezaBuena" : null };
}

export function evaluarPlacaMaestro(e: EjPlacaVisto, jugada: string): Veredicto | null {
  const j = leerPlaca(e, jugada);
  if (!j) return null;
  if (j.m.piezas.some((x) => tipoDe(x.id) === "S" && !j.cerrados.includes(x.id))) return "mal"; // interruptor abierto: la cabina a oscuras
  return veredictoNave(revisarMaestro(e, j.m).falla);
}

/**
 * Para el bot (solo ve lo que viaja): la nave como llegó (falla), la placa vacía (falla) y la nave del sorteo rehecha con cada R y cada fusible de la
 * gaveta (N1-N2) o con cada motor, fusible y capacitor (N3, con la R que trae). Entre ellas está la referencia, que aprueba.
 */
export function candidatosPlacaMaestro(e: EjPlacaVisto): string[] {
  const base = decodificar(e.base, e.opciones, FILAS_NAVE), de = (t: string) => e.opciones.filter((o) => tipoDe(o) === t);
  const llega = [`${e.base}!${S1}`, "|"];
  if (!base) return llega;
  const pieza = (t: string) => base.piezas.find((p) => tipoDe(p.id) === t)?.id;
  const [f1, f2] = de("F").sort(), r = Number(valorDe(pieza("R") ?? "R:470:1"));
  const montajes = e.ficha
    ? de("M").flatMap((m) => de("U").flatMap((u) => de("C").map((c) => { const x = referencia("tormenta", { f1: f1!, f2: f2!, m, r, u }); return { ...x, piezas: x.piezas.map((p) => (tipoDe(p.id) === "C" ? { ...p, id: c } : p)) }; })))
    // primero la R que trae la nave (cambiar una R buena por otra que también sirve es «tocar lo bueno»: el bot lo prueba después, como un alumno)
    : [...new Set([r, ...de("R").map((o) => Number(valorDe(o)))])].flatMap((rr) => de("U").map((u) => referencia("tormenta", { f1: f1!, f2: f2!, m: de("M")[0]!, r: rr, u })));
  return [...new Set([...montajes.map((m) => `${codificar(m)}!${S1}`), ...llega])];
}

// ------------------------------------------------------------------ Textos (fichas y pistas: dicen dónde mirar y qué leer, nunca qué pieza cambiar)
const coma = (n: number, d = 2) => (Math.round(n * 10 ** d) / 10 ** d).toString().replace(".", ",");
export function textoFicha(f: Ficha): string {
  return `La pila da como máximo ${coma(f.imax)} A. En el apagón, el LED debe seguir visible ${f.aguante} s. El fusible, el menor que aguante.`;
}
export function porQueMaestro(falla: string): string | null {
  switch (falla) {
    case "piezaBuena": return "La nave funciona, pero cambiaste algo que estaba bien. Un Maestro cambia solo lo averiado: deja lo bueno como llegó.";
    case "pila": return "La nave pide a la pila más corriente de la que da la ficha. Suma lo que gasta cada carga.";
    case "aguante": return "En el apagón el LED no aguanta los segundos de la ficha: guarda poca carga o la gasta rápido.";
    case "dosCap": return "La ficha pide un solo capacitor.";
    default: return null;
  }
}
/** Pista n.º k (1-3) para el montaje que se ve. `fallaVista`: la última falla del CHECK (o null si no se probó). Nunca nombra la pieza averiada. */
export function pistaMaestro(e: EjPlacaVisto, m: Montaje3, k: number, fallaVista: string | null): string {
  const v = e.volts;
  if (e.ficha) {
    const fa = m.piezas.filter((p) => tipoDe(p.id) === "F").map((p) => Number(valorDe(p.id).split("_")[1])).reduce((a, b) => a + b, 0);
    if (k <= 1) return `La pila: cada carga gasta lo de su ficha. Focos ${coma(fa)} A en total + motor + unos 0,015 A del LED. Si pasa de ${coma(e.ficha.imax)} A, alguna carga sobra de grande.`;
    if (k === 2) return `El apagón: el LED sigue visible unas 2 veces R × C segundos (R en ohmios, C en faradios: 4700 µF = 0,0047 F). Para ${e.ficha.aguante} s, R × C debe pasar de ${coma(e.ficha.aguante / 2, 1)} s, sin que el LED salga de 10-20 mA.`;
    return "El fusible: si cambias el motor, cambia su corriente. Elige el menor de la gaveta que aguante la del motor nuevo.";
  }
  const f = fallaVista ?? "";
  const zona = /focos|serie|interruptor/.test(f) ? "luces" : /led|cap|fuga|sinCap/i.test(f) ? "emergencia" : /motor|fusible/i.test(f) ? "motor" : "";
  if (k <= 1) return zona
    ? `Pulsa CHECK y mira qué se apaga: falla la zona de ${zona.toUpperCase()}. Mide con MEDIR entre las patas de cada pieza de esa zona, no entre puntos lejanos.`
    : "Pulsa CHECK primero: la prueba te dice qué se apaga. Luego mide solo en esa zona.";
  if (k === 2) return `Lo que debes leer con la nave sana (pila de ${v} V): foco y motor, ${v} V entre sus patas; diodo, 0,7 V; LED, unos 2 V; la resistencia del LED, el resto (${coma(v - 2.7, 1)} V). Una pieza que marca 0 V no recibe corriente; una que marca toda la pila corta el camino.`;
  return "Si todo mide bien con la nave normal y aun así falla la tormenta, la avería está en una protección: ¿qué impide que la carga vuelva hacia los focos? ¿el fusible es el menor que aguanta al motor?";
}
