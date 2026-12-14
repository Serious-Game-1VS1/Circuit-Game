/**
 * Mecánica «reparacion» (boceto propuestas/BOCETO-REPARACION.html, fuente handoff/bocetos-fuentes/reparacion/plantilla.html): protoboard con
 * USB de 5 V, LED y huecos para resistencia (se pinta), capacitor (nivel 2) y transistor con pulsador (nivel 3). La física es la del motor
 * (spike/src/engine/ejercicios/reparacion.ts); cuando el circuito queda bien (o algo se quema) se manda la jugada `r:…` y el árbitro recalcula.
 * La lógica pura (jugada, diagnóstico) se prueba en test/reparacion.test.ts.
 */
import type * as Phaser from "phaser";
import { corrientesReparacion, estLedRep, okN2, REP, type EjercicioVisto, type EstadoLedRep } from "../../../spike/src/engine/ejercicios";
import type { Verdict, ZonaView } from "../../../spike/src/protocol";
import { sonar } from "../audio";
import { coma, ohmios, resistencia, type Bandas, type Mesa, type Vista } from "./dibujo";
import { abrirPintor } from "./pintor";
import { curvaUsb, montarUsb, type Usb } from "./usb";
import "./reparacion.css";

type Ej = Extract<EjercicioVisto, { tipo: "reparacion" }>;
type P2 = [number, number];
interface Hueco { id: "R1" | "C" | "Q" | "R2"; t: "R" | "C" | "Q"; a?: P2; b?: P2; c?: P2; bb?: P2; e?: P2; txt?: string; pasos?: string[] }
interface Nivel { nom: string; sub: string; tray: ("R" | "C" | "Q")[]; huecos: Hueco[]; led: P2; tag: P2; pul?: P2; cables: { d: string; c: string; g: "led" | "cap" | "base" }[]; pistas: string[] }
/** Lo que hay en cada hueco: R con ohmios y franjas; C y Q con su orientación (`ok` = bien puesto). */
export interface Piezas { R1?: { ohm: number; b: Bandas }; R2?: { ohm: number; b: Bandas }; C?: { ok: boolean; tocado?: boolean; malo?: boolean }; Q?: { ok: boolean } }

const MAS = 156, MENOS = 290;
const ROJO = "#ff5a4e", AZUL = "#4aa3ff", AMAR = "#ffcf3d", VERDE = "#4ec96f", LILA = "#c07cff";
const DATOS = "5 V · LED 2 V 15 mA\n¿Cuántos ohmios?";
/** PISTA dentro del «¿Cuántos ohmios?»: la cuenta paso a paso, sin el resultado. */
export const PASOS_LED = ["1. A la resistencia le quedan los voltios que el LED no usa: 5 V − 2 V.", "2. Pasa la corriente a amperios: 15 mA = 0,015 A.",
  "3. Ohmios = voltios que le quedan ÷ amperios. Haz la división.", "4. Pinta: franjas 1 y 2, las dos primeras cifras; franja 3, cuántos ceros siguen."];
export const PASOS_BASE = ["1. La base solo necesita una corriente pequeña: 1 o 2 mA (0,001 o 0,002 A).", "2. A su resistencia le quedan unos 4,3 V: la base usa 0,7 V de los 5 V.",
  "3. Ohmios = 4,3 V ÷ los amperios que elegiste. Con muy pocos ohmios la base se quema; con muchísimos no le llega nada.", "4. Pinta: franjas 1 y 2, las dos primeras cifras; franja 3, cuántos ceros siguen."];
export const NIV: Nivel[] = [
  { nom: "ENCIENDE EL LED", sub: "Pon la pieza y conecta el USB.", tray: ["R"],
    huecos: [{ id: "R1", t: "R", a: [130, 224], b: [210, 224], txt: DATOS, pasos: PASOS_LED }],
    led: [270, 190], tag: [292, 170],
    cables: [{ d: "M130 156V224", c: ROJO, g: "led" }, { d: "M210 224H258", c: AMAR, g: "led" }, { d: "M282 224V290", c: AZUL, g: "led" }],
    pistas: ["El LED pide unos 15 mA. Con más, se calienta.", "El USB da 5 V: el LED usa 2 V y la resistencia, el resto.", "Ohmios = voltios ÷ amperios (15 mA = 0,015 A)."] },
  { nom: "QUE SE APAGUE DESPACIO", sub: "Al quitar el USB, el LED debe apagarse poco a poco.", tray: ["R", "C"],
    huecos: [{ id: "R1", t: "R", a: [140, 224], b: [220, 224], txt: DATOS, pasos: PASOS_LED }, { id: "C", t: "C", a: [96, 190], b: [96, 258] }],
    led: [270, 190], tag: [292, 170],
    cables: [{ d: "M140 156V224", c: ROJO, g: "led" }, { d: "M220 224H258", c: AMAR, g: "led" }, { d: "M282 224V290", c: AZUL, g: "led" }, { d: "M96 156V190", c: ROJO, g: "cap" }, { d: "M96 258V290", c: AZUL, g: "cap" }],
    pistas: ["Al quitar el USB, algo tiene que seguir dando corriente al LED.", "El capacitor se carga con el USB y luego se descarga por el LED.", "El capacitor tiene un lado −: va hacia el riel −."] },
  { nom: "LED CON PULSADOR", sub: "El LED solo debe encenderse mientras pulsas.", tray: ["R", "Q"],
    huecos: [{ id: "R1", t: "R", a: [160, 200], b: [240, 200], txt: DATOS, pasos: PASOS_LED }, { id: "Q", t: "Q", c: [282, 234], bb: [282, 252], e: [282, 270] }, { id: "R2", t: "R", a: [172, 252], b: [252, 252], txt: "Resistencia de la base\n¿Cuántos ohmios?", pasos: PASOS_BASE }],
    led: [270, 180], tag: [294, 158], pul: [123, 252],
    cables: [{ d: "M160 156V200", c: ROJO, g: "led" }, { d: "M240 200H258V214", c: AMAR, g: "led" }, { d: "M282 214V234", c: VERDE, g: "led" }, { d: "M282 270V290", c: AZUL, g: "led" },
      { d: "M100 156V252", c: ROJO, g: "base" }, { d: "M146 252H172", c: LILA, g: "base" }, { d: "M252 252H282", c: LILA, g: "base" }],
    pistas: ["El pulsador da una corriente pequeña a la base (B); la del LED pasa de C a E.", "La base necesita su propia resistencia: con muy pocos ohmios se quema.", "Cada modelo tiene su orden: lee las letras del BC547."] },
];
export const DIAG = {
  sinR: "Sin pieza en el hueco, la corriente no tiene camino.",
  quemado: "Demasiada corriente en el LED.",
  brillante: "Brilla de más y se calienta: aún pasa demasiada corriente.",
  tenue: "Brilla poco: pasa menos de lo que pide.",
  apagado: "No se ve: la resistencia frena casi toda la corriente.",
  golpe: "Se apagó de golpe: nada guardó energía para el LED.",
  capMal: "Capacitor al revés: mira su lado −.",
  sinQ: "Sin transistor, el LED no tiene camino hacia −.",
  sinBase: "Al pulsar, no llega corriente a la base (B).",
  qReves: "El transistor está al revés: mira dónde quedan C y E.",
  qRevesLuz: "Enciende, pero revisa las patas del transistor.",
  qQuemado: "Demasiada corriente en la base.",
  baseMucha: "La base gasta demasiada corriente.",
  tenueBase: "Llega muy poca corriente a la base.",
} as const;
type Diag = keyof typeof DIAG;
const TITULO: Partial<Record<Diag, string>> = { quemado: "¡SE QUEMÓ!", qQuemado: "¡SE QUEMÓ!", capMal: "¡CAPACITOR CALIENTE!" };
const NOMBRE = { R: "Resistencia", C: "Capacitor", Q: "Transistor" }, DETALLE = { R: "sin colores", C: "2200 µF", Q: "NPN BC547" };

/** La jugada de lo puesto (ohmios recortados a 7 cifras: la gramática del motor). */
export function jugada(nivel: number, p: Piezas): string {
  const o = (x: number) => Math.min(Math.round(x), 9_999_999);
  return `r:R1=${o(p.R1?.ohm ?? 0)}${nivel === 1 && p.C ? `;C=${p.C.ok ? "+" : "-"}` : ""}${nivel === 2 && p.Q && p.R2 ? `;Q=${p.Q.ok ? "CBE" : "EBC"};R2=${o(p.R2.ohm)}` : ""}`;
}
/** Qué avisar con el USB puesto (null = nada que decir). En el nivel 3 solo mientras se pulsa. */
export function diagnostico(nivel: number, p: Piezas, iLed: number): Diag | null {
  const e = estLedRep(iLed);
  if (nivel < 2) return !p.R1 ? "sinR" : e === "encendido" || (nivel === 1 && okN2(iLed)) ? null : e === "quemado" ? "quemado" : e;
  const rb = p.R2?.ohm;
  return !p.Q ? "sinQ" : rb === undefined ? "sinBase" : rb < REP.RB_MIN ? "baseMucha" : !p.Q.ok ? (e === "encendido" ? null : "qReves") : rb > REP.RB_MAX ? "tenueBase" : e === "encendido" ? null : e === "quemado" ? "quemado" : e;
}

const mA = (i: number) => Math.round(i * 1000);
const fmA = (i: number) => i < 0.00095 ? coma(i * 1000, 2) : i < 0.00995 ? coma(i * 1000, 1) : String(mA(i));
const T = (x: number, y: number, s: string, c: string, z = 10) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${z}" font-family="monospace" font-weight="700" fill="${c}">${s}</text>`;
const resisSvg = (x: number, y: number, b: Bandas) => `<g transform="translate(${x} ${y})"><rect x="-23" y="-11" width="46" height="22" rx="9" fill="url(#barro)" stroke="#6d5433"/>${resistencia(b, 46, 22)}</g>`;
function capSvg(x: number, y: number, ok: boolean, carga = 0, malo = false) { // electrolítico axial vertical: la franja clara con «−» marca la pata negativa
  const sy = ok ? 10 : -22;
  return `<g transform="translate(${x} ${y})"><rect x="-12" y="-22" width="24" height="44" rx="5" fill="${malo ? "#3a3f55" : "#2f62c9"}" stroke="#0d1e45" stroke-width="2"/>
    <rect x="-12" y="${sy}" width="24" height="12" fill="#c9d4ea"/><text x="0" y="${sy + 10}" text-anchor="middle" font-size="12" fill="#0d1e45">−</text>
    <text x="0" y="${ok ? -6 : 18}" text-anchor="middle" font-size="12" fill="#c9d4ea">+</text>
    ${carga > 0.02 ? `<rect x="7" y="${(ok ? 8 : 20) - 26 * carga}" width="3" height="${26 * carga}" fill="#ffe27a"/>` : ""}
    ${malo ? `<path d="M-12 -10q-5 10 0 20M12 -10q5 10 0 20" stroke="#3a3f55" stroke-width="4" fill="none"/>` : ""}</g>`;
}
function transSvg(c: P2, ok: boolean, malo = false) { // TO-92 de lado: la cara plana mira a las patas si está bien
  const [x, y] = c, letras = ok ? ["C", "B", "E"] : ["E", "B", "C"];
  return `<g>${[0, 18, 36].map((d) => `<path d="M${x} ${y + d}H${x + 10}" stroke="#c0c7d1" stroke-width="3"/>`).join("")}
    <path d="M${x + 10} ${y - 8}h${ok ? 4 : 16}a${ok ? "16 26 0 0 1 0 52" : "0 0 0 0 1 0 52"}h-${ok ? 4 : 16}z" fill="${malo ? "#2a2a2a" : "#1d1f27"}" stroke="#05070f" stroke-width="2"/>
    ${ok ? "" : `<path d="M${x + 26} ${y - 8}a16 26 0 0 0 0 52z" fill="#1d1f27" stroke="#05070f" stroke-width="2"/>`}
    <rect x="${ok ? x + 10 : x + 26}" y="${y - 8}" width="3" height="52" fill="#8a93b8"/>
    ${letras.map((t, i) => `<text x="${x + 20}" y="${y + 4 + i * 18}" text-anchor="middle" font-size="10" fill="#d8dbe6">${t}</text>`).join("")}</g>`;
}
const traySvg = { R: () => resisSvg(0, 0, [null, null, null]).replace("translate(0 0)", "translate(0 0) scale(1.1)") + `<path d="M-38 0h12M26 0h12" stroke="#9a9a9a" stroke-width="3"/>`,
  C: () => `<g transform="rotate(90) scale(.85)">${capSvg(0, 0, true)}</g><path d="M-38 0h18M20 0h18" stroke="#9a9a9a" stroke-width="3"/>`,
  Q: () => `<g transform="translate(-18 -15) scale(.85)">${transSvg([0, 0], true)}</g>` };
const LEDPNG = (e: EstadoLedRep) => `arte/piezas/led/led_rojo_${{ apagado: "apagado", tenue: "tenue", encendido: "encendido", brillante: "brillante", quemado: "quemado" }[e]}.png`;
const humoSvg = (x: number, y: number) => [0, 1, 2].map((k) => `<image href="arte/fallos/humo_negro_${k}.png" x="${x - 14 + k * 8}" y="${y - 14 - k * 8}" width="24" height="24" opacity=".85"/>`).join("");
const PC = { x: 136, y: 78 }, PUERTO = { x: 56, y: 118 }, SUELTO = { x: 290, y: 66 };
function caja(h: Hueco): [number, number, number, number] {
  if (h.t === "R") return [h.a![0] - 10, h.a![1] - 22, h.b![0] - h.a![0] + 20, 44];
  if (h.t === "C") return [h.a![0] - 24, h.a![1] - 10, 48, h.b![1] - h.a![1] + 20];
  return [h.c![0] - 12, h.c![1] - 12, 50, 60];
}

export function reparacion(raiz: HTMLElement, z: ZonaView, mesa: Mesa, _escena: Phaser.Scene): Vista {
  const niv = (z.reto as Ej).nivel, L = NIV[niv]!;
  raiz.innerHTML = `<section class="repa"><svg class="escena" id="repEsc" viewBox="0 0 336 300" aria-label="Protoboard con USB">
    <pattern id="repAgujeros" width="12" height="12" patternUnits="userSpaceOnUse"><rect x="5" y="5" width="2" height="2" fill="#262f55"/></pattern>
    <rect x="0" y="0" width="336" height="300" rx="10" fill="#1b2140"/><rect x="0" y="96" width="336" height="204" rx="10" fill="#0e1120"/><rect x="0" y="96" width="336" height="204" rx="10" fill="url(#repAgujeros)"/>
    <g id="repCir"></g></svg>
    <div class="bandeja" aria-label="Piezas"></div></section>`;
  const svg = raiz.querySelector<SVGSVGElement>("#repEsc")!, cir = raiz.querySelector<SVGGElement>("#repCir")!;

  const piezas: Piezas = {};
  let pulsado: number | "tecla" | false = false, quemado = { led: false, q: false, cap: false }, fade: { t: number; i0: number; tau: number; bien: boolean } | null = null;
  let ultimo: Diag | null = null, avisado: Diag | null = null, bienDesde = 0, hecho = false, puestas = 0, pico = { led: 0, q: 0 }, lastILed = 0, ahora = performance.now();
  let capEn = 0, durFade = 0, girado: string | null = null, ultimasBandas: Bandas | undefined, usb: Usb, logrado = { iLed: 0, ib: 0 };
  const tareas: { en: number; f: () => void }[] = [];
  const luego = (f: () => void, ms: number) => tareas.push({ en: ahora + ms, f });
  const activo = () => L.huecos.find((h) => !piezas[h.id]);

  /** Corrientes con el USB enchufado (o en la descarga del capacitor). */
  function calcula() {
    const on = usb?.conectado(), r = { iLed: 0, ib: 0, fuga: 0, base: false, cap: false };
    if (fade) { r.iLed = fade.i0 * Math.exp(-(ahora - fade.t) / 1000 / fade.tau); r.cap = r.iLed > 0.0005; return r; }
    if (!on) return r;
    if (piezas.C && !piezas.C.ok && !quemado.cap) { r.fuga = 0.3; r.cap = true; } // electrolítico al revés con 5 V: fuga grande y se calienta
    if (!piezas.R1 || quemado.led) return r;
    if (niv === 2 && !(piezas.Q && !quemado.q && pulsado !== false && piezas.R2)) return r;
    const c = corrientesReparacion(niv, { r1: piezas.R1.ohm, q: piezas.Q ? (piezas.Q.ok ? "CBE" : "EBC") : undefined, r2: piezas.R2?.ohm });
    r.iLed = c.iLed; r.ib = c.ib; r.base = niv === 2;
    return r;
  }

  // ------------------------------------------------------------------ carteles y pistas (en el marco)
  function marca(k: Diag | null) {
    if (!k) return;
    if (ultimo !== k) { ultimo = k; mesa.pistaNueva(); }
    if (avisado !== k) { avisado = k; mesa.accidente?.(k); mesa.cartel(TITULO[k] ?? "REVISA", DIAG[k]); if (k !== "quemado" && k !== "qQuemado") mesa.fallo(k, k === "capMal"); } // las quemadas las cuenta quema()
  }

  // ------------------------------------------------------------------ dibujo
  function ledSvg(r: ReturnType<typeof calcula>) {
    const [x, y] = L.led, e = quemado.led ? "quemado" : estLedRep(r.iLed), i = r.iLed;
    const halo = e === "quemado" || i < 0.0005 ? 0 : Math.min(1, Math.log10(i / 0.0005) / 1.7), fuerte = e === "brillante";
    return `<circle cx="${x}" cy="${y - 2}" r="${fuerte ? 40 : 14 + 18 * halo}" fill="${fuerte ? "#ffb08a" : "#ff5a4e"}" opacity="${fuerte ? 0.5 : (0.45 * halo).toFixed(2)}"/>
    ${fuerte ? `<path d="M${x - 26} ${y - 2}h-8M${x + 26} ${y - 2}h8M${x} ${y - 24}v-8M${x - 19} ${y - 20}l-6-6M${x + 19} ${y - 20}l6-6" stroke="#fff3d6" stroke-width="3" stroke-linecap="round"/>` : ""}
    <path d="M${x - 4} ${y + 16}V${y + 24}L${x - 12} ${y + 30}V${y + 34}M${x + 4} ${y + 16}V${y + 24}L${x + 12} ${y + 30}V${y + 34}" stroke="#c0c7d1" stroke-width="3" fill="none"/>
    <image href="${LEDPNG(e)}" x="${x - 18}" y="${y - 18}" width="36" height="36"/>
    ${fuerte ? `<path class="calor" d="M${x - 14} ${y + 8}q4-5 0-10M${x + 14} ${y + 8}q4-5 0-10"/>` : ""}${quemado.led ? humoSvg(x, y - 20) : ""}`;
  }
  function piezaSvg(h: Hueco, r: ReturnType<typeof calcula>) {
    if (h.t === "R") {
      const p = piezas[h.id as "R1" | "R2"]!, cx = (h.a![0] + h.b![0]) / 2;
      const i = h.id === "R1" ? (quemado.led ? pico.led : r.iLed) : (quemado.q ? pico.q : r.ib);
      return `<path d="M${h.a![0]} ${h.a![1]}H${h.b![0]}" stroke="#9a9a9a" stroke-width="4"/>${resisSvg(cx, h.a![1], p.b)}<text x="${cx}" y="${h.a![1] - 15}" text-anchor="middle" font-size="10" fill="#a6aec9">${ohmios(p.ohm)}${usb.conectado() ? ` · ${fmA(i)} mA` : ""}</text>`;
    }
    if (h.t === "C") {
      const p = piezas.C!, [x, y] = h.a!, carga = fade ? Math.min(1, r.iLed / fade.i0) : usb.conectado() && p.ok ? 1 : 0;
      return `<path d="M${x} ${y}V${h.b![1]}" stroke="#9a9a9a" stroke-width="4"/>${capSvg(x, (y + h.b![1]) / 2, p.ok, carga, p.malo)}${p.tocado || p.malo ? "" : `<text x="${x - 46}" y="${y + 30}" text-anchor="middle" font-size="10" fill="#ffcf5c"><tspan x="${x - 46}">Toca para</tspan><tspan x="${x - 46}" dy="12">girar</tspan></text>`}${p.malo ? humoSvg(x, y) : !p.ok && usb.conectado() ? `<path class="calor" d="M${x - 6} ${y - 2}q4-5 0-10M${x + 6} ${y - 2}q4-5 0-10"/>` : ""}`;
    }
    return (quemado.q ? humoSvg(h.c![0] + 20, h.c![1] - 6) : "") + transSvg(h.c!, piezas.Q!.ok, quemado.q); // el humo detrás: no tapa C, B, E
  }
  function pinta() {
    const r = calcula(), on = usb?.conectado(), act = activo();
    const flujo = { led: r.iLed > 0.0005, base: r.base && r.ib > 0, cap: r.cap }, vivo = on && (flujo.led || flujo.base || flujo.cap);
    const grosor: Record<string, string> = { base: " fina", led: niv === 2 ? " gruesa" : "" };
    const tramo = (d: string, c: string, f: boolean, g = "") => `<path class="cond" d="${d}" stroke="#05070f" stroke-opacity=".6" stroke-width="7"/><path class="cond" d="${d}" stroke="${c}" stroke-width="4.5"/>` + (f ? `<path class="corre${grosor[g] ?? ""}" d="${d}"/>` : "");
    let h = tramo(`M30 ${MAS}H326`, "#a83a33", !!vivo || (!!fade && flujo.cap)) + tramo(`M30 ${MENOS}H326`, "#2f5f9a", !!vivo || (!!fade && flujo.cap));
    h += tramo(`M70 140V${MAS}`, ROJO, !!vivo) + tramo(`M42 140V146H16V${MENOS}H30`, AZUL, !!vivo);
    h += `<text x="22" y="${MAS + 4}" text-anchor="middle" font-size="14" fill="#ff7a66">+</text><text x="22" y="${MENOS - 6}" text-anchor="middle" font-size="14" fill="#a6aec9">−</text>`;
    for (const c of L.cables) h += tramo(c.d, c.c, flujo[c.g], c.g);
    for (const hu of L.huecos) { // el hueco activo parpadea; los que vienen después, apagados
      const [x, y, w, hh] = caja(hu), pins = hu.t === "Q" ? [hu.c!, hu.bb!, hu.e!] : [hu.a!, hu.b!];
      if (!piezas[hu.id]) h += `<rect class="${hu === act && !hecho ? "hueco" : "futuro"}" x="${x}" y="${y}" width="${w}" height="${hh}" rx="6"/>` + pins.map(([px, py]) => `<circle class="agujero" cx="${px}" cy="${py}" r="4"/>`).join("");
      else h += `<g data-h="${hu.id}" class="${hu.id === girado ? "gira" : ""}">${piezaSvg(hu, r)}</g>`;
      h += `<rect class="hit" data-h="${hu.id}" x="${x}" y="${y}" width="${w}" height="${hh}" fill="#0000" tabindex="0" role="button" aria-label="${NOMBRE[hu.t]} ${hu.id}"/>`;
    }
    if (L.pul) {
      const [cx, cy] = L.pul;
      h += `<g class="pul${pulsado !== false ? " on" : ""}" data-pul tabindex="0" role="button" aria-label="Pulsador"><rect x="${cx - 22}" y="${cy - 22}" width="44" height="44" rx="6" fill="#2a2f45" stroke="#4a5580" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="17" fill="none" stroke="#05070f" stroke-width="3"/>
      <g class="tapa"><circle cx="${cx}" cy="${cy}" r="14" fill="#ffcf5c"/><circle cx="${cx - 4}" cy="${cy - 4}" r="3.5" fill="#fff8"/></g><circle class="hit" cx="${cx}" cy="${cy}" r="26"/></g>${T(cx + 6, cy - 30, "MANTÉN", "#ffcf5c", 10)}`;
    }
    h += ledSvg(r);
    const [tx, ty] = L.tag;
    h += `<g transform="translate(${tx} ${ty})"><rect width="38" height="30" rx="3" fill="#f3efe2" stroke="#05070f"/>${T(19, 12, "2 V", "#14182b", 10)}${T(19, 25, "15 mA", "#14182b", 9)}</g>`;
    cir.innerHTML = h;
    lectura = `5 V · ${mA(r.iLed + r.ib + r.fuga)} mA`; usb?.repinta();
    for (const b of raiz.querySelectorAll<HTMLButtonElement>(".bandeja button")) b.classList.toggle("no", !act || act.t !== b.dataset.t || hecho);
    vigila(r);
  }
  let lectura = "";

  // ------------------------------------------------------------------ reglas: consecuencias, aviso y envío al árbitro
  const envia = () => mesa.probar(jugada(niv, piezas));
  function quema(que: "led" | "q", i: number) {
    quemado[que] = true; pico[que] = i; sonar("quemada"); navigator.vibrate?.(180);
    marca(que === "led" ? "quemado" : "qQuemado"); mesa.fallo(que === "led" ? "quemado" : "qQuemado", true); pinta(); // el árbitro cuenta el fallo y la quemada
  }
  function vigila(r: ReturnType<typeof calcula>) {
    if (hecho) return;
    const on = usb?.conectado(), e = estLedRep(r.iLed);
    if (on && r.iLed > REP.QUEMA && !quemado.led) return quema("led", r.iLed);
    if (on && niv === 2 && pulsado !== false && r.ib > REP.QUEMA && !quemado.q) return quema("q", r.ib);
    if (on && r.fuga && !capEn) capEn = ahora + 1400;
    if (!on) { bienDesde = 0; return; }
    if (niv < 2 || (pulsado !== false && !quemado.q && !quemado.led)) { if (!quemado.led) marca(diagnostico(niv, piezas, r.iLed)); }
    const listo = niv === 0 ? e === "encendido" : niv === 2 && e === "encendido" && pulsado !== false && !!piezas.Q?.ok && piezas.R2!.ohm >= REP.RB_MIN && piezas.R2!.ohm <= REP.RB_MAX;
    if (listo) { bienDesde ||= ahora; if (ahora - bienDesde > 1100) gana(); } else bienDesde = 0;
  }
  function capCaliente() { // electrolítico al revés: se hincha y humea; la PC corta el puerto (protección de sobrecorriente)
    capEn = 0;
    if (!usb.conectado() || !piezas.C || piezas.C.ok) return;
    piezas.C.malo = true; quemado.cap = true; sonar("quemada"); marca("capMal");
    usb.poner(false); alQuitar(true);
    luego(() => { delete piezas.C; quemado.cap = false; pinta(); }, 1800);
  }
  function alPoner() {
    fade = null; avisado = null; capEn = 0; desAvisado = false;
    mesa.quitarFallo(); // al volver a enchufar ya actuó: el aviso viejo no confunde
    sonar("cable"); pinta();
  }
  function alQuitar(forzado = false) {
    fade = null; capEn = 0;
    if (!forzado && niv === 1 && piezas.R1 && !quemado.led && lastILed > 0.0005) {
      if (piezas.C?.ok && !piezas.C.malo) fade = { t: ahora, i0: lastILed, tau: piezas.R1.ohm * REP.C_UF * 1e-6, bien: okN2(lastILed) };
      else marca("golpe");
    }
    if (quemado.led) luego(() => { quemado.led = false; pinta(); }, 700); // LED nuevo al desenchufar
    if (quemado.q) luego(() => { quemado.q = false; delete piezas.Q; pinta(); }, 700);
    sonar("clic"); pinta();
  }
  function gana() {
    if (hecho) return;
    const r = calcula(); logrado = { iLed: r.iLed, ib: r.ib };
    hecho = true; sonar("correcto"); envia(); pinta(); // el árbitro recalcula y, si está bien, el taller despacha
  }

  // ------------------------------------------------------------------ colocar piezas
  const pintor = (h: Hueco) => abrirPintor(raiz, { texto: h.txt!, bandas: ultimasBandas, pistas: h.pasos, alPoner: (ohm, b) => { ultimasBandas = b.slice(); piezas[h.id as "R1" | "R2"] = { ohm, b }; mesa.sonar("pieza"); pinta(); } });
  let desAvisado = false; // tocar piezas con corriente cuenta 1 fallo por cada vez que se enchufa
  const desenchufa = () => { mesa.cartel("DESENCHUFA EL USB", "Las piezas se cambian sin corriente."); if (!desAvisado) { desAvisado = true; mesa.fallo("enchufado"); } };
  function colocar(t: "R" | "C" | "Q") {
    const h = activo();
    if (hecho || !h) return;
    if (usb.conectado()) return desenchufa();
    if (h.t !== t) { mesa.sonar("rechazo"); tiembla(); return; }
    if (t === "R") return void pintor(h);
    (piezas as Record<string, { ok: boolean }>)[h.id] = { ok: puestas++ % 2 === 1 ? Math.random() < 0.5 : false }; // la primera vez entra como la cogerías sin mirar: al revés
    mesa.sonar("pieza"); pinta();
  }
  function tocaPieza(id: Hueco["id"]) {
    if (hecho) return;
    const h = L.huecos.find((x) => x.id === id)!, p = piezas[id];
    if (!p) return; // tocar el hueco vacío no elige la pieza por ti
    if (usb.conectado()) return desenchufa();
    if (h.t === "R") return void pintor(h);
    const g = p as { ok: boolean; tocado?: boolean; malo?: boolean };
    if (g.malo) return;
    g.ok = !g.ok; g.tocado = true; girado = id; sonar("elegir"); pinta(); girado = null;
  }
  function quitaPieza(id: Hueco["id"]) {
    if (hecho || usb.conectado() || !piezas[id] || (piezas[id] as { malo?: boolean }).malo) return;
    delete piezas[id]; sonar("clic"); pinta();
  }
  function tiembla() { const g = cir.querySelector("rect.hueco"); g?.classList.add("tiembla"); luego(() => g?.classList.remove("tiembla"), 500); }

  // ------------------------------------------------------------------ gestos de la placa y la bandeja
  svg.addEventListener("pointerdown", (ev) => {
    const el = ev.target as Element, pul = el.closest<SVGGElement>("[data-pul]");
    if (pul) { ev.preventDefault(); if (hecho) return; svg.setPointerCapture(ev.pointerId); pulsado = ev.pointerId; sonar("clic"); pinta(); return; }
    const t = el.closest<SVGElement>("[data-h]"); if (!t) return;
    ev.preventDefault();
    const id = t.dataset.h as Hueco["id"], x0 = ev.clientX, y0 = ev.clientY; let fuera = false;
    // la pieza puesta se arrastra fuera del hueco para devolverla; un toque la gira (C, Q) o la vuelve a pintar (R)
    const mv = (m: PointerEvent) => { if (Math.hypot(m.clientX - x0, m.clientY - y0) > 40) fuera = true; };
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); if (fuera) quitaPieza(id); else tocaPieza(id); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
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
  function soltar() {
    const i = calcula().iLed; pulsado = false;
    if (usb.conectado() && piezas.Q && !piezas.Q.ok && !quemado.q && i >= 0.005) marca("qRevesLuz");
    pinta();
  }
  const bandeja = raiz.querySelector(".bandeja")!;
  for (const t of L.tray) {
    const b = document.createElement("button"); b.type = "button"; b.dataset.t = t;
    b.innerHTML = `<svg viewBox="-40 -24 80 48" aria-hidden="true">${traySvg[t]()}</svg>${NOMBRE[t]}<small>${DETALLE[t]}</small>`;
    let ini: [number, number] | null = null, sombra: SVGSVGElement | null = null;
    b.onpointerdown = (ev) => { ini = [ev.clientX, ev.clientY]; b.setPointerCapture(ev.pointerId); };
    b.onpointermove = (ev) => {
      if (!ini || (!sombra && Math.hypot(ev.clientX - ini[0], ev.clientY - ini[1]) < 8)) return;
      if (!sombra) { sombra = b.querySelector("svg")!.cloneNode(true) as SVGSVGElement; sombra.setAttribute("class", "fantasma"); (raiz.closest(".retos") ?? raiz).append(sombra); }
      sombra.style.left = `${ev.clientX}px`; sombra.style.top = `${ev.clientY}px`;
    };
    b.onpointerup = (ev) => {
      if (!ini) return;
      ini = null; if (!sombra) return colocar(t); // un toque la pone en el hueco que toca, sin esperar al click (tras un arrastre táctil a veces no llega)
      sombra.remove(); sombra = null;
      const p = new DOMPoint(ev.clientX, ev.clientY - 30).matrixTransform(svg.getScreenCTM()!.inverse()), h = activo();
      if (!h) return;
      const [x, y, w, hh] = caja(h);
      if (p.x > x - 20 && p.x < x + w + 20 && p.y > y - 24 && p.y < y + hh + 24) colocar(t); else mesa.sonar("rechazo");
    };
    b.onpointercancel = () => { ini = null; sombra?.remove(); sombra = null; };
    b.onclick = (ev) => { if (ev.detail === 0) colocar(t); }; // teclado
    bandeja.append(b);
  }

  usb = montarUsb(svg, {
    puerto: PUERTO, pc: PC, suelto: SUELTO, limites: { x0: 20, y0: 30, x1: 320, y1: 290 }, ruta: curvaUsb, sinRotulo: true,
    lectura: () => lectura, pide: () => niv === 0,
    alConectar: alPoner, alDesconectar: () => alQuitar(),
  });
  pinta();

  return {
    cuadro(_dt, t) { // descarga del capacitor, calor del capacitor al revés y lo que se mantiene (luz justa, pulsador)
      ahora = t;
      for (const x of tareas.splice(0).filter((x) => { if (x.en <= t) { x.f(); return false; } return true; })) tareas.push(x);
      if (capEn && t >= capEn) capCaliente();
      if (usb.conectado()) lastILed = calcula().iLed;
      if (fade) {
        const i = calcula().iLed;
        if (i < 0.0005) { const f = fade, dur = (t - f.t) / 1000; fade = null; pinta(); if (f.bien && dur > 1 && !hecho) { durFade = dur; gana(); } return; }
        pinta();
      } else if (usb.conectado()) vigila(calcula());
    },
    veredicto(v: Verdict) {
      if (v === "correcto" || v === "se quema") return; // lo bueno lo celebra el taller; la quemada ya se vio
      hecho = false; bienDesde = 0; pinta();
      mesa.cartel("REVISA", "El árbitro no lo dio por bueno: revisa las piezas.");
    },
    pista: (n) => L.pistas[Math.min(n, L.pistas.length) - 1]!,
    diagnostico: () => ultimo && DIAG[ultimo],
    nombre: L.nom, sub: L.sub,
    logro: () => ({ titulo: "¡REPARADO!", ...[ // con las cifras logradas (boceto)
      { texto: `${ohmios(piezas.R1!.ohm)} deja pasar unos ${mA((REP.V - REP.VLED) / piezas.R1!.ohm)} mA: el LED brilla sin quemarse.` },
      { texto: `El capacitor guardó carga y mantuvo el LED ${coma(durFade, 1)} s sin el USB: con más ohmios se apaga más despacio.`, nota: "En un laboratorio real, este capacitor se alimenta con un cargador USB, no con el puerto de una PC." },
      { texto: `${fmA(logrado.ib)} mA en la base controlan ${fmA(logrado.iLed)} mA en el LED.` },
    ][niv]! }),
  };
}

