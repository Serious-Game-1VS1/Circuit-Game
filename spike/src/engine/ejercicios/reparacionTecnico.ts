/**
 * Mecánica «reparacion», modo TÉCNICO (boceto propuestas/BOCETO-REPARACION-TECNICO.html; contrato handoff/tecnico-contrato.md).
 * N0 ENCIENDE EL LED: LED de color sorteado con su ficha (V y mA) y una gaveta de 6 resistencias leídas por sus franjas (una buena).
 * N1 QUE TARDE EN APAGARSE: la R ya está puesta; se elige el capacitor (470-4700 µF) con τ = R·C de 0,5 a 1 s y se orienta
 *    (la 1.ª pieza polar entra bien o al revés según el sorteo: `cRev`/`qRev`).
 * N2 FOCO CON PULSADOR: foco de 60-80 mA con BC547 (β 100); gaveta de 6 resistencias de base, una satura con 2 a 3 veces Ic ÷ β.
 * Jugadas: N0 `r:R1=<Ω>`, N1 `r:R1=<Ω>;C=<µF><+|->` (R1 = la puesta; «+» = lado − hacia el riel −), N2 `r:Q=<CBE|EBC>;RB=<Ω>`.
 * Las R tienen que ser de la gaveta del nivel y el C de los 4 del cajón (si no, null: dato raro de red). La física es la del boceto
 * (`sortea`, `estLed`, `corrFoco`…) y la pantalla (cliente/src/retos/reparacionTecnico.ts) la importa: el árbitro recalcula lo mismo.
 * `rnd` llega igual en los 3 niveles: se sortea la partida entera y se toma el nivel. Todo lo de `EjReparacionTecnico` viaja al cliente
 * (no lleva la solución: se deduce con la física, como hace el jugador).
 */
import type { Rnd, Veredicto } from "./comun.js";

export type ColorLedTec = "rojo" | "verde" | "azul";
export interface EjReparacionTecnico {
  tipo: "reparacion"; modo: "tecnico"; nivel: number;
  /** Fuente que muestra el HUD del pod (USB). */
  volts: number;
  /** LED del N0 y N1: color, voltios y corriente de su ficha (A). */
  led: ColorLedTec; vf: number; iled: number;
  /** Gaveta del N0 (Ω, barajadas). */
  n1: number[];
  /** R ya puesta en el N1 (Ω). */
  r2: number;
  /** Corriente del foco del N2 (A) y gaveta de resistencias de base (Ω, barajadas). */
  ifoco: number; n3: number[];
  /** Cómo entra la primera pieza polar (C del N1, Q del N2): `true` al revés. Del sorteo, igual para los dos rivales. */
  cRev: boolean; qRev: boolean;
}

/** Cifras de laboratorio: USB 5 V; BC547 (β 100, VBE 0,7 V, VCE sat 0,2 V; al revés β ~1); > 50 mA quema el LED o la base. */
export const TEC = { V: 5, VBE: 0.7, VCESAT: 0.2, BETA: 100, BETA_REVES: 1, QUEMA: 0.05 } as const;
export const LEDS_TEC: readonly { c: ColorLedTec; vf: number }[] = [{ c: "rojo", vf: 2 }, { c: "verde", vf: 2.2 }, { c: "azul", vf: 3 }];
export const CAPS_TEC = [470, 1000, 2200, 4700] as const;
const E12 = [10, 12, 15, 18, 22, 27, 33, 39, 47, 56, 68, 82];
const SERIE = [1, 10, 100, 1000, 10000].flatMap((k) => E12.map((m) => m * k)).concat(100000);

export type EstadoLedTec = "quemado" | "brillante" | "encendido" | "tenue" | "apagado";
/** LED respecto a la corriente de su ficha: de 0,6 a 1,1 veces, bien (un LED luce bien desde ~la mitad de su corriente nominal); más, brilla de más y se calienta; más de 50 mA, se quema. */
export const estLedTec = (i: number, inom: number): EstadoLedTec => i > TEC.QUEMA ? "quemado" : i > 1.1 * inom ? "brillante" : i >= 0.6 * inom ? "encendido" : i >= 0.0005 ? "tenue" : "apagado";
export const iLedDe = (vf: number, r: number) => (TEC.V - vf) / Math.max(r, 1e-3);
/** τ (s) de R (Ω) y C (µF). */
export const tauDe = (r: number, uf: number) => r * uf * 1e-6;
export const okTau = (t: number) => t >= 0.5 && t <= 1;
export const iBaseTec = (rb: number) => (TEC.V - TEC.VBE) / Math.max(rb, 1e-3);
/** Cuántas veces Ic ÷ β recibe la base: de 2 a 3 satura con margen. */
export const veces = (rb: number, ic: number) => iBaseTec(rb) / (ic / TEC.BETA);
/** Foco con su transistor: el foco es una R de 5 V ÷ su corriente; saturado, al foco le quedan 4,8 V. `pq`: W que calienta el transistor. */
export function corrFoco(rb: number, qok: boolean, ifoco: number) {
  const ib = iBaseTec(rb), rl = TEC.V / ifoco, ic = Math.min((qok ? TEC.BETA : TEC.BETA_REVES) * ib, (TEC.V - TEC.VCESAT) / rl);
  return { ib, ic, pq: (TEC.V - ic * rl) * ic };
}
export const estFoco = (ic: number, inom: number) => ic >= 0.9 * inom ? "encendido" : ic >= 0.15 * inom ? "tenue" : "apagado";

/** Cuenta atrás de cada nivel (ms) en 1v1 y contra el bot (la práctica no tiene). El árbitro la escala si la partida acorta el pod (`?podMs=`).
 *  Más que Novato (135 s): hay que leer las franjas con la tabla y hacer la cuenta; el N1 espera la descarga en cada prueba y el N2 pone dos piezas. */
export const LIMITE_REPARACION_TECNICO_MS: readonly [number, number, number] = [150_000, 150_000, 180_000];
/** Cuánto más lento juega el bot este nivel que el Novato (multiplica su espera). */
export const BOT_REPARACION_TECNICO = 1.3;

const elige = <T>(r: Rnd, a: readonly T[]): T => a[Math.floor(r() * a.length)]!;
const baraja = <T>(r: Rnd, a: readonly T[]): T[] => { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [b[i], b[j]] = [b[j]!, b[i]!]; } return b; };
const cerca = (a: number, b: number) => Math.abs(Math.log(a / b));
const mejor = (lista: number[], obj: number) => lista.reduce((m, x) => (cerca(x, obj) < cerca(m, obj) ? x : m));

/** El sorteo de una partida (`sortea` del boceto, mismo orden de tiradas). */
function sorteaPartida(r: Rnd) {
  const led = elige(r, LEDS_TEC), iled = elige(r, [0.01, 0.015, 0.02]);
  const de = (e: EstadoLedTec) => SERIE.filter((R) => estLedTec(iLedDe(led.vf, R), iled) === e);
  const buena1 = mejor(de("encendido"), (TEC.V - led.vf) / iled), tenues = de("tenue");
  const n1 = baraja(r, [buena1, elige(r, de("quemado").filter((R) => R >= 10)), elige(r, de("brillante")),
    elige(r, tenues.filter((R) => R <= buena1 * 4)), elige(r, tenues.filter((R) => R > buena1 * 4 && R <= 2200)), elige(r, SERIE.filter((R) => R >= 10000 && R <= 47000))]);
  const r2 = elige(r, de("encendido").filter((R) => CAPS_TEC.filter((c) => okTau(tauDe(R, c))).length === 1));
  const ifoco = elige(r, [0.06, 0.07, 0.08]), vb = (R: number) => veces(R, ifoco);
  const buena3 = mejor(SERIE.filter((R) => vb(R) >= 2 && vb(R) <= 3), (TEC.V - TEC.VBE) / (2.5 * ifoco / TEC.BETA));
  const n3 = baraja(r, [buena3, 22000, elige(r, SERIE.filter((R) => vb(R) >= 1 && vb(R) < 2)), elige(r, SERIE.filter((R) => vb(R) > 4 && iBaseTec(R) <= TEC.QUEMA)),
    elige(r, SERIE.filter((R) => iBaseTec(R) > TEC.QUEMA && R >= 10)), elige(r, SERIE.filter((R) => R >= 4700 && R <= 10000 && vb(R) < 1))]);
  return { led: led.c, vf: led.vf, iled, n1, r2, ifoco, n3, cRev: r() < 0.5, qRev: r() < 0.5 }; // tiradas al final: no cambian las de antes
}

export function sortearReparacionTecnico(rnd: Rnd, nivel: number): EjReparacionTecnico {
  return { tipo: "reparacion", modo: "tecnico", nivel: Math.max(0, Math.min(2, Math.trunc(nivel))), volts: 5, ...sorteaPartida(rnd) };
}

export interface JugadaRepTec { r1?: number; uf?: number; cOk?: boolean; qOk?: boolean; rb?: number }
/** null si la jugada no tiene la forma del nivel o usa piezas que no están en su gaveta. */
export function leerReparacionTecnico(e: EjReparacionTecnico, p: string): JugadaRepTec | null {
  const m = e.nivel === 0 ? /^r:R1=(\d{1,6})$/.exec(p) : e.nivel === 1 ? /^r:R1=(\d{1,6});C=(\d{3,4})([+-])$/.exec(p) : /^r:Q=(CBE|EBC);RB=(\d{1,6})$/.exec(p);
  if (!m) return null;
  if (e.nivel === 0) { const r1 = +m[1]!; return e.n1.includes(r1) ? { r1 } : null; }
  if (e.nivel === 1) { const r1 = +m[1]!, uf = +m[2]!; return r1 === e.r2 && (CAPS_TEC as readonly number[]).includes(uf) ? { r1, uf, cOk: m[3] === "+" } : null; }
  const rb = +m[2]!; return e.n3.includes(rb) ? { qOk: m[1] === "CBE", rb } : null;
}

/** null si la jugada no tiene la forma (dato de red, sin «#n»). */
export function evaluarReparacionTecnico(e: EjReparacionTecnico, p: string): Veredicto | null {
  const j = leerReparacionTecnico(e, p);
  if (!j) return null;
  if (e.nivel === 0) { const s = estLedTec(iLedDe(e.vf, j.r1!), e.iled); return s === "encendido" ? "correcto" : s === "quemado" ? "se quema" : s === "brillante" ? "demasiado" : "poco"; }
  if (e.nivel === 1) { if (!j.cOk) return "mal"; const t = tauDe(j.r1!, j.uf!); return okTau(t) ? "correcto" : t < 0.5 ? "poco" : "demasiado"; }
  if (iBaseTec(j.rb!) > TEC.QUEMA) return "se quema";
  if (!j.qOk) return "mal";
  const v = veces(j.rb!, e.ifoco);
  return v >= 2 && v <= 3 ? "correcto" : v < 2 ? "poco" : "demasiado";
}

/** Jugadas que el bot prueba solo con lo que se ve (las piezas de la gaveta); incluyen una que aprueba y alguna que falla.
 *  La pieza polar puesta sin girar solo es un error posible si el sorteo la hace entrar al revés. */
export function candidatosReparacionTecnico(e: EjReparacionTecnico): string[] {
  if (e.nivel === 0) return e.n1.map((r) => `r:R1=${r}`);
  if (e.nivel === 1) return [...CAPS_TEC.map((c) => `r:R1=${e.r2};C=${c}+`), ...(e.cRev ? [`r:R1=${e.r2};C=${CAPS_TEC[0]}-`] : [])];
  return [...e.n3.map((r) => `r:Q=CBE;RB=${r}`), ...(e.qRev ? [`r:Q=EBC;RB=${e.n3[0]}`] : [])];
}
