/**
 * Pantalla de «reparacion» en modo TÉCNICO (boceto propuestas/BOCETO-REPARACION-TECNICO.html, fuente handoff/bocetos-fuentes/tecnico.tar.gz;
 * contrato handoff/tecnico-contrato.md). `z.reto` es un EjReparacionTecnico (spike/src/engine/ejercicios/reparacionTecnico.ts) con las
 * cifras sorteadas; la física es la del motor. N1 LED con su ficha y gaveta de resistencias por franjas; N2 capacitor por τ = R·C;
 * N3 foco con transistor y resistencia de base. Cuando queda bien se manda la jugada y el árbitro recalcula. Pistas como en Novato
 * (sin `costoPista`). La placa usa los estilos de Novato (reparacion.css); la gaveta, reparacionTecnico.css. Lo puro: test/reparacionTecnico.test.ts.
 */
import { RAMPAS } from "../paleta";
import type * as Phaser from "phaser";
import { CAPS_TEC, corrFoco, estFoco, estLedTec, iBaseTec, iLedDe, okTau, tauDe, TEC, veces, type ColorLedTec, type EjReparacionTecnico, type EstadoLedTec } from "../../../spike/src/engine/ejercicios";
import type { Verdict, ZonaView } from "../../../spike/src/protocol";
import { sonar } from "../audio";
import { aislar, bandasDe, coma, COLORES, ohmios, type Bandas, type Mesa, type Vista } from "./dibujo";
import { curvaUsb, montarUsb, type Usb } from "./usb";
import { botonBandeja, gestoPieza, huecoTocado, modoBajo, zonaToque } from "./gestos";
import { firmaAviso, franjaMal, pasoReparacion, PATAS_Q, PORQUE_R } from "./reparacion";
import { SIN_MAS } from "./pintor";
import { calorSvg, capSvg, fondoSvg, haloSvg, papelSvg, pataSvg, pngFijo, pulSvg, rayosSvg, resisSvg, transSvg, tramoPx, TXT } from "./reparacionPx";
import "./reparacion.css";
import "./reparacionTecnico.css";

type P2 = [number, number];
type Tipo = "R" | "C" | "Q";
interface Hueco { id: "R1" | "C" | "Q" | "R2"; t: Tipo; a?: P2; b?: P2; c?: P2; bb?: P2; e?: P2 }
interface Nivel { nom: string; sub: string; tray: Tipo[]; huecos: Hueco[]; led?: P2; foco?: P2; tag: P2; tagQ?: P2; pul?: P2; cables: { d: string; c: string; g: "led" | "cap" | "base" }[]; pistas: string[] }
/** Lo que hay en cada hueco: R con ohmios y franjas (`fija`: la del N2 ya viene puesta); C con µF y orientación; Q con orientación. */
export interface Piezas { R1?: { ohm: number; b: Bandas; fija?: boolean }; R2?: { ohm: number; b: Bandas }; C?: { uf: number; ok: boolean; tocado?: boolean; malo?: boolean }; Q?: { ok: boolean } }

const MAS = 156, MENOS = 290;
const ROJO = "#ff5a4e", AZUL = "#4aa3ff", AMAR = "#ffcf3d", LILA = "#c07cff";
export const NIV: Nivel[] = [
  { nom: "ENCIENDE EL LED", sub: "Lee la ficha del LED y elige su resistencia.", tray: ["R"],
    huecos: [{ id: "R1", t: "R", a: [130, 224], b: [210, 224] }],
    led: [270, 190], tag: [286, 150],
    cables: [{ d: "M130 156V224", c: ROJO, g: "led" }, { d: "M210 224H258", c: AMAR, g: "led" }, { d: "M282 224V290", c: AZUL, g: "led" }],
    pistas: ["El LED usa los voltios de su ficha; a la resistencia le sobran los demás: 5 V − voltios del LED.", "Pasa la corriente de la ficha a amperios ({I}). Ohmios = voltios que sobran ÷ amperios.",
      "Lee cada resistencia con COLORES: franjas 1 y 2 son cifras; la 3, cuántos ceros. Ej.: amarillo, violeta, rojo = 4, 7 y 2 ceros = 4700 Ω. Elige la más cercana a tu cuenta."] },
  { nom: "QUE TARDE EN APAGARSE", sub: "Al quitar el USB, el LED se apaga poco a poco. Haz que τ = R·C valga de 0,5 a 1 s.", tray: ["C"],
    huecos: [{ id: "R1", t: "R", a: [140, 224], b: [220, 224] }, { id: "C", t: "C", a: [96, 190], b: [96, 258] }],
    led: [270, 190], tag: [286, 150],
    cables: [{ d: "M140 156V224", c: ROJO, g: "led" }, { d: "M220 224H258", c: AMAR, g: "led" }, { d: "M282 224V290", c: AZUL, g: "led" }, { d: "M96 156V190", c: ROJO, g: "cap" }, { d: "M96 258V290", c: AZUL, g: "cap" }],
    pistas: ["Al quitar el USB, el capacitor sigue dando corriente al LED, cada vez menos. τ = R × C (ohmios × faradios = segundos) es lo que tarda en bajar al 37 %; el LED se apaga del todo a las 3 o 4 τ. τ debe dar de 0,5 a 1 s.",
      "Los µF (microfaradios) son el tamaño del capacitor: más µF, más carga guarda. Pásalos a F dividiendo entre 1 000 000: 1000 µF = 0,001 F.", "Los ohmios están en la ficha de la resistencia. Prueba la cuenta con cada capacitor. Ej.: 200 Ω × 0,01 F = 2 s (demasiado)."] },
  { nom: "FOCO CON PULSADOR", sub: "El foco debe encenderse a pleno mientras pulsas.", tray: ["Q", "R"],
    huecos: [{ id: "Q", t: "Q", c: [282, 234], bb: [282, 252], e: [282, 270] }, { id: "R2", t: "R", a: [172, 252], b: [252, 252] }],
    foco: [282, 186], tag: [226, 168], tagQ: [218, 198], pul: [123, 252],
    cables: [{ d: "M282 156V168", c: ROJO, g: "led" }, { d: "M282 204V234", c: AMAR, g: "led" }, { d: "M282 270V290", c: AZUL, g: "led" },
      { d: "M100 156V252", c: ROJO, g: "base" }, { d: "M146 252H172", c: LILA, g: "base" }, { d: "M252 252H282", c: LILA, g: "base" }],
    pistas: ["El transistor multiplica: corriente de base × β (100) = corriente del foco (Ic). La base necesita Ic ÷ β; para encender a pleno, de 2 a 3 veces eso.",
      "A la resistencia de la base le sobran 5 V − 0,7 V = 4,3 V. Ohmios = 4,3 ÷ la corriente de base en amperios.",
      "Ejemplo con otro foco: Ic 200 mA → 200 ÷ 100 = 2 mA; × 2 = 4 mA = 0,004 A; 4,3 ÷ 0,004 ≈ 1075 Ω. Haz lo mismo con tu foco y elige la más cercana."] },
];
/** Aviso al fallar: qué pasó, por qué y qué hacer. Los de ohmios llevan detrás qué franja mirar (`franjaMal`, sin decir el valor: aquí se leen las franjas). */
export const DIAG = {
  sinR: "El hueco está vacío: sin pieza, la corriente no tiene camino. Desenchufa y pon una resistencia.",
  quemado: "Muy pocos ohmios frenan poco: pasó demasiada corriente y el LED se quemó. Más ohmios = menos corriente: elige una de más.",
  brillante: "Pocos ohmios: pasa más corriente que la de su ficha y el LED se calienta. Elige una de más ohmios.",
  tenue: "Demasiados ohmios: más ohmios = menos corriente; pasa menos que la de su ficha y brilla poco. Elige una de menos ohmios.",
  apagado: "Muchísimos ohmios: casi no pasa corriente y el LED no se ve. Elige una de muchos menos ohmios.",
  golpe: "Se apagó de golpe: nada guardó carga. Falta una pieza en el hueco que parpadea: elígela en la gaveta.",
  capMal: "Polaridad invertida: el «−» del capacitor quedó hacia el riel + y se calentó. Tócalo para girarlo.",
  capReves: "Polaridad invertida: al revés, el capacitor no guarda carga para el LED. Desenchufa y tócalo para girarlo.",
  rapido: "La corriente cayó muy rápido: τ = R × C quedó por debajo de 0,5 s. Elige un capacitor de más µF.",
  lento: "La corriente cae demasiado despacio: τ = R × C pasó de 1 s. Elige un capacitor de menos µF.",
  sinQ: "Falta el transistor: el foco no tiene camino hacia −. Ponlo en su hueco.",
  sinBase: "Falta la resistencia de la base: al pulsar no llega corriente a B. Elige una y ponla.",
  qReves: "Transistor al revés (E arriba): así casi no amplifica y por el foco solo pasa una corriente tan pequeña como la de la base: no enciende. Desenchufa y tócalo para girarlo.",
  qQuemado: "Muy pocos ohmios en la base: le llegó demasiada corriente y el transistor se quemó. Elige una de más ohmios.",
  falta: "Demasiados ohmios en la base: le llega menos de Ic ÷ β, el foco brilla poco y el transistor se calienta. Elige menos ohmios.",
  justo: "Enciende, pero va justo: la base recibe menos de 2 veces Ic ÷ β. Elige algo menos de ohmios.",
  mucha: "Enciende, pero la base gasta de más (más de 3 veces Ic ÷ β). Elige algo más de ohmios.",
} as const;
type Diag = keyof typeof DIAG;
const DE_R: Partial<Record<Diag, "R1" | "R2">> = { quemado: "R1", brillante: "R1", tenue: "R1", apagado: "R1", qQuemado: "R2", falta: "R2", justo: "R2", mucha: "R2" };
const TITULO: Partial<Record<Diag, string>> = { quemado: "¡SE QUEMÓ!", qQuemado: "¡SE QUEMÓ!", capMal: "¡CAPACITOR CALIENTE!" };
const NOMBRE = { R: "Resistencias", C: "Capacitores", Q: "Transistor" }, DETALLE = { R: "gaveta", C: "gaveta", Q: "NPN BC547" };
const LED_ARTE: Record<ColorLedTec, { hue: number; halo: string }> = { rojo: { hue: 0, halo: RAMPAS.led.luz }, verde: { hue: 115, halo: "#5af07a" }, azul: { hue: 215, halo: "#5aa8ff" } };

/** La jugada de lo puesto (formato del motor). */
export function jugada(nivel: number, p: Piezas): string {
  if (nivel === 0) return `r:R1=${p.R1?.ohm ?? 0}`;
  if (nivel === 1) return `r:R1=${p.R1?.ohm ?? 0};C=${p.C?.uf ?? 0}${p.C?.ok ? "+" : "-"}`;
  return `r:Q=${p.Q?.ok ? "CBE" : "EBC"};RB=${p.R2?.ohm ?? 0}`;
}
/** Qué decir del N3 mientras se pulsa (null: va bien). */
export function diagN3(e: EjReparacionTecnico, p: Piezas): Diag | null {
  if (!p.Q) return "sinQ";
  if (!p.R2) return "sinBase";
  if (!p.Q.ok) return "qReves";
  const v = veces(p.R2.ohm, e.ifoco);
  return v < 1 ? "falta" : v < 2 ? "justo" : v > 3 ? "mucha" : null;
}

/** El τ medido en la última descarga y con qué capacitor. */
export interface TauVisto { tau: number; uf: number }
/** El reloj τ solo vale para el capacitor que se midió: si se saca, se cambia por otro o se gira, deja de verse (parecía la lectura del nuevo). */
export const tauVigente = (v: TauVisto | null, c?: { uf: number; ok: boolean }) => (v && c?.ok && c.uf === v.uf ? v.tau : null);
const mA = (i: number) => Math.round(i * 1000);
const fmA = (i: number) => i < 0.00095 ? coma(i * 1000, 2) : i < 0.00995 ? coma(i * 1000, 1) : String(mA(i));
const numero = (x: number) => String(x).replace(".", ",");
/** Pista `n` (desde 1) del nivel con las cifras del sorteo: la corriente es la de la ficha del LED, no un ejemplo fijo. */
export const pistaTec = (S: EjReparacionTecnico, n: number) => (NIV[S.nivel]!.pistas[n - 1] ?? SIN_MAS).replace("{I}", `${mA(S.iled)} mA = ${numero(S.iled)} A`);
const POR = ["×1", "×10", "×100", "×1 k", "×10 k", "×100 k", "×1 M", "×10 M", "×100 M", "×1 G"];
const T = (x: number, y: number, s: string, c: string, z = 10) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${z}" font-family="monospace" font-weight="700" fill="${c}">${s}</text>`;
const traySvg = { R: () => resisSvg(0, 0, [null, null, null]).replace("translate(0 0)", "translate(0 0) scale(1.1)") + `<path d="M-38 0h12M26 0h12" stroke="#9a9a9a" stroke-width="3"/>`,
  C: () => `<g transform="rotate(90) scale(.85)">${capSvg(0, 0, true)}</g><path d="M-38 0h18M20 0h18" stroke="#9a9a9a" stroke-width="3"/>`,
  Q: () => `<g transform="translate(-18 -15) scale(.85)">${transSvg([0, 0], true)}</g>` };
const LEDPNG = (e: EstadoLedTec) => pngFijo(`arte/piezas/led/led_rojo_${e}.png`);
const FOCOPNG = (e: ReturnType<typeof estFoco>) => `arte/piezas/foco/foco_${e}.png`;
const humoSvg = (x: number, y: number) => [0, 1, 2].map((k) => `<image href="arte/fallos/humo_negro_${k}.png" x="${x - 14 + k * 8}" y="${y - 14 - k * 8}" width="24" height="24" opacity=".85"/>`).join("");
/** Ficha de papel de una pieza (sus datos para calcular). */
const ficha = (x: number, y: number, a: string, b: string, w = 40, borde = "#05070f") => `<g transform="translate(${x} ${y})">${papelSvg(w, borde)}${T(w / 2, 12, a, "#14182b", 10)}${T(w / 2, 25, b, "#14182b", 9)}</g>`;
const PC = { x: 136, y: 78 }, PUERTO = { x: 56, y: 118 }, SUELTO = { x: 262, y: 138 }; // suelto reposa sobre la placa, bajo la franja de arriba (PC), que es donde sale el cartel de fallo: nunca lo tapa
function caja(h: Hueco): [number, number, number, number] {
  if (h.t === "R") return [h.a![0] - 10, h.a![1] - 22, h.b![0] - h.a![0] + 20, 44];
  if (h.t === "C") return [h.a![0] - 24, h.a![1] - 10, 48, h.b![1] - h.a![1] + 20];
  return [h.c![0] - 12, h.c![1] - 12, 50, 60];
}

export function reparacionTecnico(raiz: HTMLElement, z: ZonaView, mesa: Mesa, _escena: Phaser.Scene): Vista {
  const S = z.reto as EjReparacionTecnico, niv = S.nivel, L = NIV[niv]!, arte = LED_ARTE[S.led] ?? LED_ARTE.rojo;
  raiz.innerHTML = `<section class="repa"><svg class="escena" id="repEsc" viewBox="0 0 336 300" aria-label="Protoboard con USB">
    ${fondoSvg()}
    <g id="repCir"></g></svg>
    <div class="bandeja" aria-label="Piezas"></div></section>`;
  const svg = raiz.querySelector<SVGSVGElement>("#repEsc")!, cir = raiz.querySelector<SVGGElement>("#repCir")!;

  const piezas: Piezas = {};
  if (niv === 1) piezas.R1 = { ohm: S.r2, b: bandasDe(S.r2), fija: true };
  let pulsado: number | "tecla" | false = false, fade: { t: number; i0: number; tau: number } | null = null, tauVisto: TauVisto | null = null;
  const quemado = { led: false, q: false, cap: false }, pico = { led: 0, q: 0 };
  let vigente = () => false; // ¿sigue como estaba lo que comentó `ultimoTxt`? Si cambió, el aviso viejo ya no es el momento
  let ultimoTxt = "", avisado = "", bienDesde = 0, hecho = false, puestas = 0, lastILed = 0, ahora = performance.now();
  let capEn = 0, girado: string | null = null, usb: Usb, lectura = "", gaveta: HTMLElement | null = null;
  const tareas: { en: number; f: () => void }[] = [];
  const luego = (f: () => void, ms: number) => tareas.push({ en: ahora + ms, f });
  const activo = () => L.huecos.find((h) => !piezas[h.id]);

  /** Corrientes con el USB enchufado (o en la descarga del capacitor). */
  function calcula() {
    const on = usb?.conectado(), r = { iLed: 0, ib: 0, ic: 0, pq: 0, fuga: 0, base: false, cap: false };
    if (fade) { r.iLed = fade.i0 * Math.exp(-(ahora - fade.t) / 1000 / fade.tau); r.cap = r.iLed > 0.0005; return r; }
    if (!on) return r;
    if (piezas.C && !piezas.C.ok && !quemado.cap) { r.fuga = 0.3; r.cap = true; } // electrolítico al revés con 5 V: fuga grande y se calienta
    if (niv < 2) { if (piezas.R1 && !quemado.led) r.iLed = iLedDe(S.vf, piezas.R1.ohm); return r; }
    if (piezas.Q && !quemado.q && pulsado !== false && piezas.R2) { Object.assign(r, corrFoco(piezas.R2.ohm, piezas.Q.ok, S.ifoco)); r.base = true; }
    return r;
  }
  type Corr = ReturnType<typeof calcula>;

  // ------------------------------------------------------------------ carteles y pistas (en el marco)
  function marca(k: Diag | null, extra = "") {
    if (!k) return;
    const h = DE_R[k], r = h && piezas[h]; // con una R de por medio, qué franja mirar (sin decir los ohmios: se leen)
    const txt = DIAG[k] + extra + (h && r ? franjaMal(r.ohm, h === "R1" ? (TEC.V - S.vf) / S.iled : (TEC.V - TEC.VBE) / (2.5 * S.ifoco / TEC.BETA), false) : "");
    if (ultimoTxt !== txt) { ultimoTxt = txt; mesa.pistaNueva(); }
    const antes = firmaAviso(DE_R[k], piezas); vigente = () => firmaAviso(DE_R[k], piezas) === antes;
    if (avisado !== txt) { avisado = txt; mesa.cartel(TITULO[k] ?? "REVISA", txt); if (k !== "quemado" && k !== "qQuemado") mesa.fallo(k, k === "capMal"); } // las quemadas las cuenta quema()
  }

  // ------------------------------------------------------------------ dibujo
  function ledSvg(r: Corr) {
    const [x, y] = L.led!, e = quemado.led ? "quemado" : estLedTec(r.iLed, S.iled), i = r.iLed;
    const halo = e === "quemado" || i < 0.0005 ? 0 : Math.min(1, Math.log10(i / 0.0005) / 1.7), fuerte = e === "brillante"; // más corriente que la de su ficha: deslumbra, rayos y calor
    return `${haloSvg(x, y - 2, fuerte ? 40 : 14 + 18 * halo, arte.halo, fuerte ? 0.6 : 0.55 * halo)}
    ${fuerte ? `${rayosSvg(x, y)}` : ""}
    ${pataSvg(`M${x - 4} ${y + 16}V${y + 26}H${x - 12}V${y + 34}M${x + 4} ${y + 16}V${y + 26}H${x + 12}V${y + 34}`)}
    <image href="${LEDPNG(e)}" x="${x - 18}" y="${y - 18}" width="36" height="36" style="filter:hue-rotate(${arte.hue}deg)"/>
    ${fuerte ? calorSvg([x - 14, y + 8], [x + 14, y + 8]) : ""}${quemado.led ? humoSvg(x, y - 20) : ""}`;
  }
  function focoSvg(r: Corr) {
    const [x, y] = L.foco!, e = estFoco(r.ic, S.ifoco), k = r.ic / S.ifoco;
    return `${k > 0.05 ? haloSvg(x, y - 2, 12 + 22 * Math.min(1, k), "#ffb02e", 0.6 * Math.min(1, k)) : ""}<image href="${FOCOPNG(e)}" x="${x - 18}" y="${y - 20}" width="36" height="36"/>`;
  }
  function piezaSvg(h: Hueco, r: Corr) {
    if (h.t === "R") { // sin rótulo de ohmios: se leen las franjas; con el USB, lo que mide la corriente
      const p = piezas[h.id as "R1" | "R2"]!, cx = (h.a![0] + h.b![0]) / 2, i = h.id === "R1" ? (quemado.led ? pico.led : r.iLed) : (quemado.q ? pico.q : r.ib);
      return `${pataSvg(`M${h.a![0]} ${h.a![1]}H${h.b![0]}`)}${resisSvg(cx, h.a![1], p.b)}${usb.conectado() && (h.id === "R1" || pulsado !== false || quemado.q) ? `<text x="${cx}" y="${h.a![1] - 15}" text-anchor="middle" font-size="10" fill="${TXT}">${fmA(i)} mA</text>` : ""}`;
    }
    if (h.t === "C") {
      const p = piezas.C!, [x, y] = h.a!, carga = fade ? Math.min(1, r.iLed / fade.i0) : usb.conectado() && p.ok ? 1 : 0;
      return `${pataSvg(`M${x} ${y}V${h.b![1]}`)}${capSvg(x, (y + h.b![1]) / 2, p.ok, carga, p.malo)}<text x="${x - 6}" y="${h.b![1] + 13}" text-anchor="end" font-size="9" font-family="monospace" font-weight="700" fill="${TXT}">${p.uf} µF</text>${p.tocado || p.malo ? "" : `<text x="${x - 46}" y="${y + 30}" text-anchor="middle" font-size="10" fill="${TXT}"><tspan x="${x - 46}">Toca para</tspan><tspan x="${x - 46}" dy="12">girar</tspan></text>`}${p.malo ? humoSvg(x, y) : !p.ok && usb.conectado() ? calorSvg([x - 6, y - 2], [x + 6, y - 2]) : ""}`;
    }
    const [x, y] = h.c!, tibio = r.pq > 0.03 && !quemado.q; // sin saturar, el transistor se lleva voltios y se calienta
    return (quemado.q ? humoSvg(x + 20, y - 6) : "") + transSvg(h.c!, piezas.Q!.ok, quemado.q) + (tibio ? calorSvg([x + 16, y - 12], [x + 26, y - 12]) : "");
  }
  function pinta() {
    const r = calcula(), on = usb?.conectado(), act = activo(), escala = svg.getScreenCTM()?.a ?? 1;
    const flujo = { led: r.iLed > 0.0005 || r.ic > 0.0005, base: r.base && r.ib > 0, cap: r.cap }, vivo = !!on && (flujo.led || flujo.base || flujo.cap);
    const grosor: Record<string, number> = { base: 2 }; // la corriente de la base, más fina que la del LED
    const tramo = (d: string, c: string, f: boolean, g = "", inv = false) => tramoPx(d, c, f, grosor[g] ?? 4, inv); // el − vuelve hacia el USB
    let h = tramo(`M30 ${MAS}H326`, "#a83a33", vivo || (!!fade && flujo.cap)) + tramo(`M30 ${MENOS}H326`, "#2f5f9a", vivo || (!!fade && flujo.cap), "", true);
    h += tramo(`M70 140V${MAS}`, ROJO, vivo) + tramo(`M42 140V146H16V${MENOS}H30`, AZUL, vivo, "", true);
    h += `<text x="22" y="${MAS + 4}" text-anchor="middle" font-size="14" fill="#d8433a">+</text><text x="22" y="${MENOS - 6}" text-anchor="middle" font-size="14" fill="#3a6fd1">−</text>`;
    for (const c of L.cables) h += tramo(c.d, c.c, flujo[c.g], c.g);
    for (const hu of L.huecos) { // el hueco activo parpadea; los que vienen después, apagados
      const [x, y, w, hh] = caja(hu), pins = hu.t === "Q" ? [hu.c!, hu.bb!, hu.e!] : [hu.a!, hu.b!];
      if (!piezas[hu.id]) h += `<rect class="${hu === act && !hecho ? "hueco" : "futuro"}" x="${x}" y="${y}" width="${w}" height="${hh}"/>` + pins.map(([px, py]) => `<rect class="agujero" x="${px - 4}" y="${py - 4}" width="8" height="8"/>`).join("");
      else h += `<g data-h="${hu.id}" class="${hu.id === girado ? "gira" : ""}">${piezaSvg(hu, r)}</g>`;
      const [zx, zy, zw, zh] = zonaToque([x, y, w, hh], escala); // el dibujo no cambia: la zona de toque crece hasta 48 px reales
      h += `<rect class="hit" data-h="${hu.id}" x="${zx}" y="${zy}" width="${zw}" height="${zh}" fill="#0000" tabindex="0" role="button" aria-label="${NOMBRE[hu.t]} ${hu.id}"/>`;
    }
    if (L.pul) {
      const [cx, cy] = L.pul;
      h += `<g class="pul${pulsado !== false ? " on" : ""}" data-pul tabindex="0" role="button" aria-label="Pulsador">${pulSvg(cx, cy)}<circle class="hit" cx="${cx}" cy="${cy}" r="26"/></g>${T(cx + 6, cy - 30, "MANTÉN", TXT, 10)}`;
    }
    const [tx, ty] = L.tag;
    if (L.foco) h += focoSvg(r) + ficha(tx, ty, "5 V", mA(S.ifoco) + " mA") + ficha(L.tagQ![0], L.tagQ![1], "β 100", "VBE 0,7 V", 50);
    else h += ledSvg(r) + ficha(tx, ty, numero(S.vf) + " V", mA(S.iled) + " mA", 40, arte.halo);
    const tv = tauVigente(tauVisto, piezas.C);
    if (niv === 1 && (fade || tv !== null)) { // reloj de la descarga: cuenta hasta que la corriente baja a un tercio (τ)
      const t = tv ?? (ahora - fade!.t) / 1000;
      h += `<rect x="160" y="168" width="72" height="22" fill="#10142a" stroke="${tv === null ? RAMPAS.casco.luz : okTau(tv) ? "#4ec96f" : "#ff5a4e"}" stroke-width="2"/>${T(196, 184, (tv === null ? "t " : "τ ") + coma(t, 2) + " s", "#ffe27a", 11)}${fade ? T(196, 202, Math.round(100 * r.iLed / fade.i0) + " % de corriente", TXT, 9) : ""}`; // el LED sigue encendido pasado τ: se ve que ahí va por el 37 %
    }
    if (piezas.R1?.fija) h += ficha(158, 240, "R fija", ohmios(piezas.R1.ohm), 44); // la del N2 ya viene puesta: su valor es un dato, no hay que recordarlo del nivel anterior
    cir.innerHTML = h;
    lectura = `5 V · ${mA(r.iLed + r.ic + r.ib + r.fuga)} mA`; usb?.repinta();
    for (const b of raiz.querySelectorAll<HTMLButtonElement>(".bandeja button")) b.classList.toggle("no", !act || act.t !== b.dataset.t || hecho);
    vigila(r);
  }

  // ------------------------------------------------------------------ reglas: consecuencias, aviso y envío al árbitro
  function quema(que: "led" | "q", i: number) {
    quemado[que] = true; pico[que] = i; sonar("quemada"); navigator.vibrate?.(180);
    marca(que === "led" ? "quemado" : "qQuemado"); mesa.fallo(que === "led" ? "quemado" : "qQuemado", true); pinta(); // el árbitro cuenta el fallo y la quemada
  }
  function vigila(r: Corr) {
    if (hecho) return;
    const on = usb?.conectado();
    if (on && r.iLed > TEC.QUEMA && !quemado.led) return quema("led", r.iLed);
    if (on && niv === 2 && pulsado !== false && r.ib > TEC.QUEMA && !quemado.q) return quema("q", r.ib);
    if (on && r.fuga && !capEn) capEn = ahora + 1400;
    if (!on) { bienDesde = 0; return; }
    let listo = false;
    if (niv === 0) {
      const e = estLedTec(r.iLed, S.iled);
      if (!piezas.R1) marca("sinR"); else if (!quemado.led) marca(e === "encendido" ? null : e);
      listo = e === "encendido";
    } else if (niv === 2 && pulsado !== false && !quemado.q) { const d = diagN3(S, piezas); marca(d); listo = d === null; }
    if (listo) { bienDesde ||= ahora; if (ahora - bienDesde > 1100) gana(); } else bienDesde = 0;
  }
  function capCaliente() { // electrolítico al revés: se hincha y humea; la PC corta el puerto (protección de sobrecorriente)
    capEn = 0;
    if (!usb.conectado() || !piezas.C || piezas.C.ok) return;
    piezas.C.malo = true; quemado.cap = true; sonar("quemada"); marca("capMal");
    usb.poner(false); alQuitar(true);
    luego(() => { if (piezas.C) piezas.C.malo = false; quemado.cap = false; pinta(); }, 1800); // se enfría y sigue en su hueco: el aviso pide tocarlo para girarlo
  }
  function alPoner() {
    fade = null; tauVisto = null; avisado = ""; capEn = 0; desAvisado = false;
    mesa.quitarFallo(); // al volver a enchufar ya actuó: el aviso viejo no confunde
    sonar("cable"); pinta();
  }
  function alQuitar(forzado = false) {
    fade = null; tauVisto = null; capEn = 0;
    if (!forzado && niv === 1 && piezas.R1 && lastILed > 0.0005) {
      if (piezas.C?.ok && !piezas.C.malo) fade = { t: ahora, i0: lastILed, tau: tauDe(piezas.R1.ohm, piezas.C.uf) };
      else marca(piezas.C && !piezas.C.ok ? "capReves" : "golpe"); // al revés: que diga la polaridad, no «nada guardó energía»
    }
    if (quemado.led) luego(() => { quemado.led = false; pinta(); }, 700); // LED nuevo al desenchufar
    if (quemado.q) luego(() => { quemado.q = false; delete piezas.Q; pinta(); }, 700);
    sonar("clic"); pinta();
  }
  function gana() {
    if (hecho) return;
    hecho = true; sonar("correcto"); mesa.probar(jugada(niv, piezas)); pinta(); // el árbitro recalcula y, si está bien, el taller despacha
  }

  // ------------------------------------------------------------------ colocar piezas
  let desAvisado = false; // tocar piezas con corriente cuenta 1 fallo por cada vez que se enchufa
  const desenchufa = () => { usb.llama(); mesa.cartel("DESENCHUFA EL USB", "Las piezas se cambian sin corriente: toca el enchufe (flecha amarilla) o arrástralo fuera del puerto."); if (!desAvisado) { desAvisado = true; mesa.fallo("enchufado"); } };
  /** Gaveta: resistencias solo con sus franjas (con la tabla de colores) o capacitores con su valor impreso. */
  function abrirGaveta(h: Hueco) {
    const esR = h.t === "R", lista: readonly number[] = esR ? (niv === 0 ? S.n1 : S.n3) : CAPS_TEC;
    const el = document.createElement("div");
    el.className = "pintor gaveta"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", esR ? "Gaveta de resistencias" : "Gaveta de capacitores");
    el.innerHTML = `<div class="caja"></div><div class="cajones"></div>${esR ? `<div class="tabla" aria-label="Tabla de colores: cifra y multiplicador"></div>` : ""}<div class="fila"><button type="button" data-c>Cancelar</button></div>`;
    el.querySelector(".caja")!.textContent = esR ? (niv === 0 ? `Elige la resistencia del LED (ficha: ${numero(S.vf)} V, ${mA(S.iled)} mA).` : `Elige la resistencia de la base (foco: 5 V, ${mA(S.ifoco)} mA; β 100, VBE 0,7 V).`) : `Elige el capacitor para que τ = R·C valga de 0,5 a 1 s (R = ${ohmios(S.r2)}). τ es` + " lo que tarda la corriente en bajar al 37 %; el LED se apaga a las 3 o 4 τ.";
    for (const v of lista) {
      const b = document.createElement("button"); b.type = "button";
      if (esR) { const bb = bandasDe(v); b.dataset.ohm = String(v); b.setAttribute("aria-label", "Resistencia " + bb.map((c) => COLORES[c]![0]).join(", ")); b.innerHTML = `<svg viewBox="-40 -16 80 32" aria-hidden="true"><path d="M-38 0h76" stroke="#9a9a9a" stroke-width="3"/><g transform="scale(1.3)">${resisSvg(0, 0, bb)}</g></svg>`; }
      else { b.dataset.uf = String(v); b.innerHTML = `<svg viewBox="-40 -16 80 32" aria-hidden="true"><path d="M-38 0h76" stroke="#9a9a9a" stroke-width="3"/><g transform="rotate(90) scale(.6)">${capSvg(0, 0, true)}</g></svg>${v} µF`; }
      b.onclick = () => {
        cierraGaveta();
        if (esR) piezas[h.id as "R1" | "R2"] = { ohm: v, b: bandasDe(v) };
        else piezas.C = { uf: v, ok: puestas++ % 2 === 1 ? Math.random() < 0.5 : !S.cRev }; // la orientación de la 1.ª vez la da el sorteo: a veces bien, a veces al revés
        mesa.quitarFallo(); mesa.sonar("pieza"); pinta();
      };
      el.querySelector(".cajones")!.append(b);
    }
    if (esR) COLORES.forEach(([nombre, color], n) => { const x = document.createElement("button"); x.type = "button"; x.tabIndex = -1; x.innerHTML = `<i style="background:${color}"></i>${nombre}<span><b>${n}</b><em>${POR[n]}</em></span>`; el.querySelector(".tabla")!.append(x); });
    el.querySelector<HTMLElement>("[data-c]")!.onclick = cierraGaveta;
    // el click que sigue al toque que la abrió caería sobre una pieza: la pantalla no atiende toques hasta que pase
    el.style.pointerEvents = "none"; setTimeout(() => { el.style.pointerEvents = ""; }, 300);
    aislar(el);
    cierraGaveta(); gaveta = el; raiz.append(el);
  }
  function cierraGaveta() { gaveta?.remove(); gaveta = null; }
  function colocar(t: Tipo) {
    const h = activo();
    if (hecho || !h) return;
    if (usb.conectado()) return desenchufa();
    if (h.t !== t) { mesa.sonar("rechazo"); tiembla(); return; }
    if (t === "R" || t === "C") return abrirGaveta(h);
    piezas.Q = { ok: puestas++ % 2 === 1 ? Math.random() < 0.5 : !S.qRev }; // la orientación de la 1.ª vez la da el sorteo: a veces bien, a veces al revés
    mesa.quitarFallo(); mesa.sonar("pieza"); pinta();
  }
  function tocaPieza(id: Hueco["id"]) {
    if (hecho) return;
    const h = L.huecos.find((x) => x.id === id)!, p = piezas[id];
    if (!p || (p as { fija?: boolean }).fija) return; // tocar el hueco vacío no elige la pieza por ti; la R del N2 ya viene puesta: solo se lee
    if (usb.conectado()) return desenchufa();
    if (h.t === "R") return abrirGaveta(h);
    const g = p as { ok: boolean; tocado?: boolean; malo?: boolean };
    if (g.malo) return;
    mesa.quitarFallo(); g.ok = !g.ok; g.tocado = true; girado = id; sonar("elegir"); pinta(); girado = null;
  }
  function quitaPieza(id: Hueco["id"]) {
    const p = piezas[id] as { malo?: boolean; fija?: boolean } | undefined;
    if (hecho || !p || p.malo || p.fija) return;
    if (usb.conectado()) return desenchufa(); // antes no pasaba nada y no se sabía por qué
    delete piezas[id]; mesa.quitarFallo(); sonar("clic"); pinta(); // el aviso viejo ya no vale: la placa cambió
  }
  function tiembla() { const g = cir.querySelector("rect.hueco"); g?.classList.add("tiembla"); luego(() => g?.classList.remove("tiembla"), 500); }

  // ------------------------------------------------------------------ gestos de la placa y la bandeja
  const bandeja = raiz.querySelector(".bandeja")!;
  svg.addEventListener("pointerdown", (ev) => {
    const el = ev.target as Element, pul = el.closest<SVGGElement>("[data-pul]");
    if (pul) { ev.preventDefault(); if (hecho) return; svg.setPointerCapture(ev.pointerId); pulsado = ev.pointerId; sonar("clic"); pinta(); return; }
    const t = el.closest<SVGElement>("[data-h]"); if (!t) return;
    ev.preventDefault();
    const id = (huecoTocado(svg, ev) ?? t.dataset.h) as Hueco["id"], p = piezas[id] as { malo?: boolean; fija?: boolean } | undefined;
    // toque = actuar: gira (C, Q) o abre la gaveta (R); arrastre = sacar: la sombra sigue al dedo y la pieza se quita al soltarla lejos
    gestoPieza(ev, { raiz, pieza: cir.querySelector<SVGGElement>(`g[data-h="${id}"]`), dibujo: p && !p.malo && !p.fija && !hecho ? bandeja.querySelector(`button[data-t="${L.huecos.find((x) => x.id === id)!.t}"] svg`) : null, alTocar: () => tocaPieza(id), alQuitar: () => quitaPieza(id) });
  });
  const suelta = (ev: PointerEvent) => { if (pulsado === ev.pointerId) soltar(); };
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"] as const) svg.addEventListener(t, suelta);
  svg.addEventListener("keydown", (ev) => {
    const el = ev.target as Element;
    if (ev.key !== " " && ev.key !== "Enter") return;
    if (el.closest("[data-pul]")) { ev.preventDefault(); if (pulsado === false && !hecho) { pulsado = "tecla"; pinta(); } return; }
    const id = (el as SVGElement).dataset?.h as Hueco["id"] | undefined;
    if (id) { ev.preventDefault(); if (piezas[id]) tocaPieza(id); else { const h = L.huecos.find((x) => x.id === id)!; if (h === activo()) colocar(h.t); } }
  });
  svg.addEventListener("keyup", () => { if (pulsado === "tecla") soltar(); });
  function soltar() { pulsado = false; pinta(); }
  for (const t of L.tray) {
    const b = document.createElement("button"); b.type = "button"; b.dataset.t = t;
    b.innerHTML = `<svg viewBox="-40 -24 80 48" aria-hidden="true">${traySvg[t]()}</svg>${NOMBRE[t]}<small>${DETALLE[t]}</small>`;
    botonBandeja(b, { raiz, svg, caja: () => { const h = activo(); return h ? caja(h) : null; }, colocar: () => colocar(t), rechazo: () => mesa.sonar("rechazo") });
    b.onclick = (ev) => { if (ev.detail === 0) colocar(t); }; // teclado
    bandeja.append(b);
  }

  usb = montarUsb(svg, {
    puerto: PUERTO, pc: PC, suelto: SUELTO, limites: { x0: 20, y0: 30, x1: 320, y1: 290 }, ruta: curvaUsb, sinRotulo: true,
    lectura: () => lectura, pide: () => niv === 0,
    alConectar: alPoner, alDesconectar: () => alQuitar(),
  });
  modoBajo(raiz.querySelector<HTMLElement>(".repa")!, pinta); // pinta ya con la escala de la pantalla (hangar plegado o no)

  return {
    cuadro(_dt, t) { // descarga del capacitor y su reloj, calor del capacitor al revés y lo que se mantiene (luz justa, pulsador)
      ahora = t;
      for (const x of tareas.splice(0).filter((x) => { if (x.en <= t) { x.f(); return false; } return true; })) tareas.push(x);
      if (capEn && t >= capEn) capCaliente();
      if (usb.conectado()) lastILed = calcula().iLed;
      if (fade) {
        const s = (t - fade.t) / 1000;
        if (tauVisto === null && s >= fade.tau) { // a los τ segundos la corriente cae a un tercio: se ve el valor y se juzga
          tauVisto = { tau: fade.tau, uf: piezas.C?.uf ?? 0 };
          if (okTau(fade.tau)) sonar("elegir"); else marca(fade.tau < 0.5 ? "rapido" : "lento", ` τ = ${coma(fade.tau, 2)} s.`);
        }
        if (calcula().iLed < 0.0005) { const ok = okTau(fade.tau); fade = null; pinta(); if (ok && !hecho) gana(); return; }
        pinta();
      } else if (usb.conectado()) vigila(calcula());
    },
    veredicto(v: Verdict) {
      if (v === "correcto" || v === "se quema") return; // lo bueno lo celebra el taller; la quemada ya se vio
      hecho = false; bienDesde = 0; pinta();
      mesa.cartel("REVISA", v === "mal" && niv === 1 ? DIAG.capReves : "No quedó bien: revisa los ohmios y hacia dónde mira cada pieza; luego vuelve a enchufar.");
    },
    pista: (n) => pistaTec(S, n),
    diagnostico: () => pasoReparacion({ falta: activo()?.t, ultimo: vigente() ? ultimoTxt || null : null, usb: usb.conectado(), pulsar: niv === 2 && pulsado === false }),
    nombre: L.nom, sub: L.sub,
    logro: () => ({ titulo: "¡REPARADO!", ...[ // con las cifras logradas (boceto)
      () => ({ texto: `(5 − ${numero(S.vf)}) V ÷ ${numero(S.iled)} A = ${Math.round((TEC.V - S.vf) / S.iled)} Ω. Con ${ohmios(piezas.R1!.ohm)} pasan ${fmA(iLedDe(S.vf, piezas.R1!.ohm))} mA.`, nota: PORQUE_R }),
      () => ({ texto: `τ = ${ohmios(piezas.R1!.ohm)} × ${piezas.C!.uf} µF = ${coma(tauDe(piezas.R1!.ohm, piezas.C!.uf), 2)} s: en ese tiempo la corriente bajó al 37 %, la marca que se usa para comparar cuánto tarda en bajar. El LED se apagó a las 3 o 4 τ.`, nota: "En un laboratorio real, este capacitor se alimenta con un cargador USB, no con el puerto de una PC." }),
      () => ({ texto: `Ic ÷ β = ${mA(S.ifoco)} mA ÷ 100 = ${coma(S.ifoco * 10, 1)} mA. La base recibe ${fmA(iBaseTec(piezas.R2!.ohm))} mA: ${coma(veces(piezas.R2!.ohm, S.ifoco), 1)} veces.`, nota: PATAS_Q("foco") }),
    ][niv]!() }),
  };
}
