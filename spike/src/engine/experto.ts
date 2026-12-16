/**
 * Modo Experto de la placa (boceto aprobado 8-dic, propuestas/BOCETO-PLACA-EXPERTO.html): la misma historia («Luces», «Apagón», «Arranque» y
 * la tormenta) sobre el mismo circuito que crece, pero con la placa entera libre (sin zonas, cables fijos ni puentes), todas las piezas desde el
 * inicio y valores sorteados en cada partida (pila, focos y motor), iguales para los dos rivales. Se juzga solo por física (revisarNave) más una
 * regla: el fusible debe ser el MENOR de los ofrecidos que no se funde con la nave normal (uno más grande protege peor y no aprueba).
 */
import { PASOS, pistaNave, type Pista } from "./guiaNave.js";
import {
  CAP_ID, NAVE_REF, VALORES_R, fotoNave, nominal, patas, revisarNave, tipoDe, valorDe,
  type FallaNave, type Montaje3, type PlantillaNave, type RevisionNave,
} from "./placa3.js";

export const ENCARGO: Record<PlantillaNave, string> = {
  nave1: "Que el interruptor encienda los 2 focos y uno siga si el otro se funde",
  nave2: "Que la luz de emergencia (LED) aguante el apagón",
  nave3: "Que el motor despegue y, si hace corto, solo se apague él",
  tormenta: "Llega la tormenta: los tres incidentes seguidos",
};

export const PILAS_EXPERTO = [9, 12] as const;
export const FOCO_A = [0.1, 0.15, 0.25] as const;
export const MOTOR_A = [0.2, 0.3, 0.4, 0.6, 0.8] as const;
export const FUSIBLES = [0.1, 0.25, 0.5, 1, 2] as const;
const SI = "S:int:1", L1 = "L:rojo:1", D = "D:1N4007:1";
/** La pila real varía: el sorteo solo acepta valores que sirven (o fallan) también con ±5 %. */
const MARGEN = [0.95, 1, 1.05];

type Rnd = () => number;
const pick = <T>(rnd: Rnd, xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)]!;
const barajar = <T>(rnd: Rnd, xs: readonly T[]) => { const a = [...xs]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; } return a; };

export interface IdsExperto { f1: string; f2: string; m: string; r: number; u: string }
/** Montaje de referencia del nivel con estas piezas (el de la nave, con otros ids). Nunca viaja al cliente (sí como `base` del nivel siguiente). */
export function referencia(p: PlantillaNave, ids: IdsExperto): Montaje3 {
  const cambio: Record<string, string> = { "F:foco:1": ids.f1, "F:foco:2": ids.f2, "M:motor:1": ids.m, "R:470:1": `R:${ids.r}:1`, "U:0.5:1": ids.u };
  const m = NAVE_REF[p];
  return { piezas: m.piezas.map((x) => ({ ...x, id: cambio[x.id] ?? x.id })), cables: m.cables };
}
const sirve = (p: PlantillaNave, m: Montaje3, v: number) => MARGEN.every((k) => !revisarNave(p, m, v * k).falla);
const nunca = (p: PlantillaNave, m: Montaje3, v: number) => MARGEN.every((k) => !!revisarNave(p, m, v * k).falla);

/** Sorteo de una partida Experta. `ids`: la solución (R y fusible correctos); `rOk`/`uOk`: las R y fusibles OFRECIDOS que pasan la física. */
export interface SorteoExperto { volts: number; opciones: string[]; ids: IdsExperto; rOk: number[]; uOk: number[] }

/** Qué R y fusibles sirven y cuáles fallan siempre con esa pila, focos y motor. Solo hay 30 combinaciones y cada una cuesta ~0,5 s de simulación:
 * se calcula una vez por proceso (el árbitro abre muchas salas). null = la combinación no da un problema justo. */
const memo = new Map<string, { rOk: number[]; bajas: number[]; altas: number[]; uOk: number[]; uMal: number[] } | null>();
function valores(V: number, fa: number, ma: number, ids: (r: number, u?: number) => IdsExperto) {
  const k = `${V}|${fa}|${ma}`;
  if (memo.has(k)) return memo.get(k)!;
  let out: { rOk: number[]; bajas: number[]; altas: number[]; uOk: number[]; uMal: number[] } | null = null;
  const rOk = VALORES_R.filter((r) => sirve("tormenta", referencia("tormenta", ids(r)), V));
  const rMal = VALORES_R.filter((r) => nunca("nave2", referencia("nave2", ids(r)), V));
  const bajas = rMal.filter((r) => r < Math.min(...rOk)), altas = rMal.filter((r) => r > Math.max(...rOk));
  if (rOk.length && bajas.length && altas.length) {
    const uOk = FUSIBLES.filter((u) => sirve("tormenta", referencia("tormenta", ids(rOk[0]!, u)), V));
    const uMal = FUSIBLES.filter((u) => nunca("nave3", referencia("nave3", ids(rOk[0]!, u)), V));
    if (uOk.length && uMal.length) out = { rOk, bajas, altas, uOk, uMal };
  }
  memo.set(k, out);
  return out;
}

/** Un intento: pila, focos y motor; 3-4 resistencias (1-2 sirven, alguna menor y una mayor que no) y 3 fusibles (alguno se funde). null = se repite.
 * `tecnico` (placa Técnico, sin la regla del fusible menor): de los 3 fusibles solo UNO aguanta al motor y protege; los otros dos se funden siempre. */
function intentar(rnd: Rnd, tecnico: boolean): SorteoExperto | null {
  const V = pick(rnd, PILAS_EXPERTO), fa = pick(rnd, FOCO_A), ma = pick(rnd, MOTOR_A);
  const f1 = `F:${V}_${fa}:1`, f2 = `F:${V}_${fa}:2`, m = `M:${V}_${ma}:1`;
  const ids = (r: number, u = 2): IdsExperto => ({ f1, f2, m, r, u: `U:${u}:1` }); // fusible grande: no interviene al elegir R
  const c = valores(V, fa, ma, ids);
  if (!c) return null;
  const { rOk, bajas, altas, uOk, uMal } = c;
  if (tecnico && uMal.length < 2) return null; // Técnico: hacen falta dos fusibles que se fundan siempre
  const rs = [...barajar(rnd, rOk).slice(0, 1 + Math.floor(rnd() * Math.min(2, rOk.length))), ...barajar(rnd, bajas).slice(0, 2), pick(rnd, altas)];
  const u1 = pick(rnd, uOk), u2 = pick(rnd, uMal), us = [u1, u2, pick(rnd, (tecnico ? uMal : FUSIBLES).filter((u) => u !== u1 && u !== u2))];
  const rBuenas = rOk.filter((r) => rs.includes(r)), uBuenos = uOk.filter((u) => us.includes(u));
  const opciones = barajar(rnd, [f1, f2, SI, L1, D, CAP_ID, m, ...rs.map((r) => `R:${r}:1`), ...us.map((u) => `U:${u}:1`)]);
  // el fusible correcto es el menor de los ofrecidos que no se funde
  return { volts: V, opciones, ids: ids(rBuenas[0]!, Math.min(...uBuenos)), rOk: rBuenas, uOk: uBuenos };
}

export function sortearExperto(rnd: Rnd, tecnico = false): SorteoExperto {
  for (let i = 0; i < 200; i++) { const x = intentar(rnd, tecnico); if (x) return x; }
  throw new Error("sin sorteo experto válido");
}

// ------------------------------------------------------------------ Juicio

/** Fallas del Experto además de las de la nave: un fusible que se funde con la nave normal, o uno más grande del necesario. */
export type FallaExperto = FallaNave | "fusibleNormal" | "fusibleGrande";
export interface RevisionExperto extends Omit<RevisionNave, "falla"> { falla: FallaExperto | null }

/** Corriente que pasaría por el fusible `u` si ningún fusible se fundiera (todos se cambian por cables); Infinity = corto. */
export function corrienteFusible(m: Montaje3, v: number, u: string, abiertos: readonly string[] = []): number {
  const U = m.piezas.filter((x) => tipoDe(x.id) === "U"), k = U.findIndex((x) => x.id === u);
  if (k < 0) return 0;
  const f = fotoNave({ piezas: m.piezas.filter((x) => tipoDe(x.id) !== "U"), cables: [...m.cables, ...U.map(patas)] }, v, { abiertos: [...abiertos] });
  return f.corto ? Infinity : Math.abs(f.cables[m.cables.length + k] ?? 0);
}

/** Regla del fusible: para el fusible puesto `u`, el menor de los ofrecidos que aguanta su corriente; null si `u` ya es ese (o no hay otro menor). */
export function fusibleMenor(m: Montaje3, v: number, u: string, opciones: readonly string[]): string | null {
  const i = corrienteFusible(m, v, u);
  const menor = opciones.filter((o) => tipoDe(o) === "U" && Number(valorDe(o)) >= i).sort((a, b) => Number(valorDe(a)) - Number(valorDe(b)))[0];
  return menor && Number(valorDe(menor)) < Number(valorDe(u)) ? menor : null;
}

/** Lo que juzga el árbitro en Experto (y lo que anima la pantalla): la nave del nivel y, en el nivel del motor, la regla del fusible. */
export function revisarExperto(p: PlantillaNave, m: Montaje3, v: number, opciones: readonly string[]): RevisionExperto {
  const f = fotoNave(m, v);
  if (!f.corto && f.quemados.some((id) => tipoDe(id) === "U")) return { falla: "fusibleNormal", cuadros: [], apagadas: [] };
  const r = revisarNave(p, m, v);
  if (r.falla || (p !== "nave3" && p !== "tormenta")) return r;
  return m.piezas.some((x) => tipoDe(x.id) === "U" && fusibleMenor(m, v, x.id, opciones)) ? { ...r, falla: "fusibleGrande" } : r;
}

// ------------------------------------------------------------------ Textos (fichas, por qué falló, piezas que se queman, pista)

const coma = (n: number) => String(Math.round(n * 1000) / 1000).replace(".", ",");
const ma = (a: number) => `${Math.round(Math.abs(a) * 1000)} mA`;
const amp = (a: number) => `${coma(Math.round(Math.abs(a) * 100) / 100)} A`;

/** Ficha de laboratorio de la pieza (lo que se lee en su etiqueta). */
export function fichaDe(id: string): string {
  const n = nominal(id), v = valorDe(id);
  switch (tipoDe(id)) {
    case "F": return n ? `Foco ${n.v} V · ${coma(n.a)} A` : "Foco 9 V · 0,1 A";
    case "M": return n ? `Motor ${n.v} V · ${coma(n.a)} A` : "Motor 9 V · 0,2 A";
    case "U": return `Fusible ${coma(Number(v))} A: se funde si pasa más corriente`;
    case "L": return "LED rojo: cae 2 V. Bien de 10 a 20 mA, más de 30 mA lo quema";
    case "D": return "Diodo 1N4007: cae 0,7 V. Deja pasar la corriente en un solo sentido";
    case "C": return `Capacitor ${v.replace("uF", " uF")} · 16 V. La franja marca la pata -`;
    case "S": return "Interruptor: tócalo para encender o apagar";
    default: return "Resistencia: lee sus colores en la TABLA";
  }
}

/** Por qué falló, en UNA frase, solo con lo que el motor comprobó (`r` = revisarExperto del nivel). */
export function porQueFallo(m: Montaje3, v: number, r: RevisionExperto, opciones: readonly string[]): string {
  const f = fotoNave(m, v), de = (t: string) => m.piezas.filter((x) => tipoDe(x.id) === t).map((x) => x.id);
  const L = de("L")[0], M = de("M")[0];
  switch (r.falla) {
    case "corto": return "Corto: el + llega al - sin pasar por ninguna carga.";
    case "fusibleNormal": { const u = de("U").find((x) => f.quemados.includes(x))!, i = corrienteFusible(m, v, u); return `El fusible de ${coma(Number(valorDe(u)))} A se fundió sin falla: por él pasan ${i === Infinity ? "muchos amperios (corto)" : amp(i)}.`; }
    case "fusibleGrande": {
      const u = de("U").find((x) => fusibleMenor(m, v, x, opciones))!; // 15-dic: sin nombrar el correcto (las pistas de Experto y Maestro se pagan)
      return `El fusible de ${coma(Number(valorDe(u)))} A es más grande de lo necesario: por él pasan ${amp(corrienteFusible(m, v, u))} y aguanta mucho más, así que ante un corto tarda en fundirse. Elige el menor que aguante esa corriente.`;
    }
    case "ledQuema": return `El LED se quema: le pasan ${ma(f.piezas[L!] ?? 0)} (más de 30 mA).`;
    case "ledMucho": return `Al LED le pasan ${ma(f.piezas[L!] ?? 0)}: más de 20 mA.`;
    case "ledPoco": return `Al LED le pasan ${ma(f.piezas[L!] ?? 0)}: menos de 10 mA, brilla poco.`;
    case "led": return L ? "El LED no enciende: no le llega corriente." : "Falta la luz de emergencia (el LED).";
    case "focos": return de("F").length < 2 ? "Faltan los 2 focos de la cabina." : "Un foco no enciende: no le llega su corriente.";
    case "interruptor": return de("S").length ? "Con el interruptor apagado, la cabina sigue encendida." : "Falta el interruptor de la cabina.";
    case "capReves": return "El capacitor está al revés: se calienta.";
    case "motor": return M ? `El motor no despega: le llegan ${amp(f.piezas[M] ?? 0)} de ${amp(nominal(M)?.a ?? 0.2)}.` : "Falta el motor.";
    case "serie": return "Se fundió un foco y el otro se apagó: comparten el mismo camino.";
    case "sinCapacitor": return "En el apagón el LED se apagó al instante: nada guarda energía.";
    case "capSuelto": return "En el apagón el LED se apagó antes de 3 s: el capacitor no lo sostuvo.";
    case "fuga": {
      const corte = r.cuadros.find((c) => c.e.sinPila), va = (t: string) => !!corte && de(t).some((id) => Math.abs(corte.piezas[id] ?? 0) >= 0.001);
      return `En el apagón la carga del capacitor se fue por ${va("F") && va("M") ? "los focos y el motor" : va("M") ? "el motor" : "los focos"}.`;
    }
    case "sinFusible": return "Con el motor en corto, la pila quedó en corto: no hay fusible.";
    case "fusibleLejos": return "Con el motor en corto, la pila quedó en corto: el fusible no está en su camino.";
    case "fusibleTodo": return "El fusible cortó el corto del motor, pero también apagó la cabina o el LED.";
    case "tormenta": {
      const g = r.golpes!;
      return g.foco.length ? "Tormenta: al fundirse un foco se apagó el otro." : g.apagon.length ? "Tormenta: en el apagón el LED no aguantó 3 s." : "Tormenta: el corto del motor apagó otras cargas.";
    }
    default: return "Funciona.";
  }
}

const mucho = (a: number) => a > 1 ? "más de 1 A" : ma(a); // directo a la pila salen miles de mA: una cifra exacta confunde

/** Frase de una pieza que se quema EN VIVO (una entrada de `quemanNave`, que es quien decide qué se quema). `m`: el montaje antes de quitarla. */
export function textoQuemada(m: Montaje3, v: number, q: { id: string; amps: number }, abiertos: readonly string[] = []): string {
  const t = tipoDe(q.id);
  if (t === "U") { const i = corrienteFusible(m, v, q.id, abiertos); return `¡Se fundió el fusible de ${coma(Number(valorDe(q.id)))} A! Le pasaban ${i === Infinity ? "muchos amperios: hacía corto" : amp(i)}. Quítalo y pon otro.`; }
  if (t === "L") return `¡El LED se quemó! Le pasaban ${mucho(q.amps)} y aguanta 30 mA. Quítalo y pon otro.`;
  return `¡La resistencia de ${valorDe(q.id)} Ω se quemó! Le pasaban ${mucho(q.amps)}: se calentó de más. Quítala y pon otra.`;
}

/**
 * Pista del Experto (cuesta 30 s: ver PISTA_MS en el árbitro): lo mismo que mira la guía de Aprendiz en el último paso del nivel (todas las piezas
 * a la vez), sin zonas, puentes ni pestañas, y con el cálculo en vez de «prueba la otra». `quemadas`: piezas dañadas a la vista (ya quitadas).
 */
export function pistaExperto(p: PlantillaNave, m: Montaje3, v: number, abiertos: readonly string[], opciones: readonly string[], quemadas: readonly string[] = []): Pista {
  const q = quemadas.find((id) => tipoDe(id) === "L") ?? quemadas[0];
  const vacia = (id?: string): Pista => ({ tipo: "otro", hecho: "", texto: "", marca: { piezas: id ? [id] : [], cables: [], tiras: [] }, idea: q && tipoDe(q) === "L" ? "resistencia" : "fusible", ...(id && { id }) });
  const x = q ? vacia(q) : pistaNave(p, m, v, abiertos, PASOS[p].length - 1);
  const t = (hecho: string, mas = "") => ({ ...x, hecho, texto: mas ? `${hecho} ${mas}` : hecho });
  if (q) return tipoDe(q) === "L" ? t("El LED marcado está quemado.", "Quítalo: en la gaveta hay otro. Antes, pon en su camino una resistencia mayor.")
    : tipoDe(q) === "U" ? t("El fusible marcado está fundido.", "Quítalo: en la gaveta hay otros. Elige uno que aguante la corriente de su camino.")
    : t("La resistencia marcada está quemada.", "Quítala: le pasaba demasiada corriente.");
  switch (x.tipo) {
    case "falta": case "sitio": return t(`${/^Falta [^:,]+/.exec(x.hecho)?.[0] ?? "Falta una pieza"}.`);
    case "sinR": case "mucha": return t("Al LED le llega demasiada corriente.", "Busca unos 15 mA: divide el voltaje que le queda a la resistencia entre 0,015 A. Le queda la pila menos 2 V del LED (y 0,7 V más si pasa por el diodo).");
    case "poca": return t("Al LED le llega poca corriente.", "Con menos ohmios pasa más: busca unos 15 mA.");
    case "fuga": return t("Sin pila, la carga del capacitor se escapa por lo marcado.", "Un diodo deja pasar la corriente en un solo sentido.");
    case "fusibleQuemado": return t("El fusible se funde con la nave normal.", "Debe aguantar más que la corriente que pasa por él: mira la ficha de lo que protege.");
    case "fusibleFuera": return t("La corriente del motor no pasa por el fusible (marcado).", "Ponlo en el camino del motor, uno detrás del otro.");
    case "listo": {
      const u = p === "nave3" || p === "tormenta" ? m.piezas.find((y) => tipoDe(y.id) === "U" && fusibleMenor(m, v, y.id, opciones)) : undefined;
      return u ? { ...t("Funciona, pero el fusible marcado es más grande de lo necesario.", "Elige el menor que aguante la corriente del motor: mira su ficha."), tipo: "otro", marca: { piezas: [u.id], cables: [], tiras: [] }, idea: "fusible", id: u.id }
        : t("Ya funciona.", "Pulsa CHECK.");
    }
    default: return x;
  }
}
