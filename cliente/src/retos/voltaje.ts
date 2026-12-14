/**
 * Mecánica «voltaje» (boceto propuestas/BOCETO-VOLTAJE.html): banco de pruebas con la fuente (nivel 1), el portapilas (nivel 2) o la batería y el
 * potenciómetro (nivel 3), la carga con su letrero y el multímetro con dial DCV · OFF · mA y dos puntas que se arrastran. La física es la del motor
 * (engine/ejercicios/voltaje.ts); aquí se exige medir: con el voltaje y la corriente de la carga medidos y bien, se manda la jugada y juzga el árbitro.
 */
import type * as Phaser from "phaser";
import { CARGAS, circuito, enBanda, FUSIBLE, montajeBase, P_POT, R_AMP, R_VOLT, sePasa, type Destino, type Elem, type EjVoltaje, type Hueco, type Montaje, type Resultado } from "../../../spike/src/engine/ejercicios";
import type { ZonaView } from "../../../spike/src/protocol";
import { sonar } from "../audio";
import { coma, punto, tornillo, type Mesa, type Vista } from "./dibujo";
import "./voltaje.css";

// ------------------------------------------------------------------ datos del boceto (viewBox 336×300)
const NIV = [
  { nom: "FUENTE DE BANCO", sub: "Dale al foco los 6 V que pide y comprueba que pasa corriente.", tray: ["foco", "fus"],
    pistas: ["La escala de la fuente es aproximada: el voltaje se comprueba con el multímetro.", "Voltaje: dial en DCV y una punta a cada lado del foco.", "Corriente: dial en mA y el multímetro dentro del circuito, en lugar del puente."] },
  { nom: "PILAS EN SERIE", sub: "Arma con pilas los 4,5 V del foco y comprueba que pasa corriente.", tray: ["pila", "falsa", "foco", "fus"],
    pistas: ["Cada pila da 1,5 V; en fila, sus voltajes se suman.", "Mide pila por pila: todas deben marcar lo mismo y con el mismo signo.", "Si sobra un lugar, la pila puente conduce sin sumar voltaje."] },
  { nom: "DIVISOR DE VOLTAJE", sub: "Con la batería de 9 V y el potenciómetro, dale al módulo sus 3 V.", tray: ["modulo", "pot", "fus"],
    pistas: ["El potenciómetro reparte el voltaje de la batería: nunca da más de 9 V.", "El cursor parte la pista en dos tramos que se reparten los 9 V.", "Ajusta midiendo con el módulo conectado: la carga hace bajar el voltaje."] },
];
const DIAG: Record<string, string | ((niv: number) => string)> = {
  fusible: "Se fundió el fusible del multímetro: en mA y en paralelo, hizo un corto.",
  negativo: "Marca negativo: las puntas están al revés.",
  fundido: (niv) => `El ${CARGAS[niv]!.nombre} se ${niv < 2 ? "fundió" : "quemó"}: le llegó más voltaje del que pide.`,
  brillante: "Brilla de más y se calienta: le llega más voltaje del que pide.",
  tenue: "Brilla poco: le llega menos voltaje del que pide.",
  abierto: "No pasa corriente: el circuito está abierto en algún punto.",
  vSerie: "En DCV dentro del circuito, el multímetro casi no deja pasar corriente.",
  hueco: "Hay un lugar vacío en el portapilas: la corriente no tiene camino.",
  reves: "Una pila está al revés: resta su voltaje en vez de sumarlo.",
  potQ: "El potenciómetro humeó: pasó demasiada corriente por su pista.",
  dosPatas: "Con dos patas, el potenciómetro solo frena: no reparte el voltaje.",
  salida: "Así el potenciómetro solo frena: no reparte los 9 V.",
  fija: "La salida no cambia al girar: sigue en 0 V.",
  carga: "Sin el módulo medías otra cifra: al conectarlo, el voltaje baja.",
  // nivel 1 (fuente): la pista sale de V/V_nominal del foco (como en el Técnico); «brilla poco» con el foco encendido despistaba
  vBajo: "Brilla poco: le llega bastante menos voltaje del que pide. Sube la perilla.",
  vCasi: "Enciende, pero aún le falta un poco de voltaje para lo que pide. Mide en DCV y sube un poco la perilla.",
  vBien: "El voltaje ya está en lo que pide el foco. Marca las dos casillas de la ficha: voltaje (DCV, en paralelo) y corriente (mA, en serie).",
  vAlto: "Le llega más voltaje del que pide y se calienta: baja un poco la perilla.",
  aPuente: "El amperímetro es un camino casi sin resistencia: junto al puente mide ese camino, no el foco. La corriente del foco se mide en serie: quita el puente.",
};
const ROJO = "#ff5a4e", AZUL = "#4aa3ff", AMAR = "#ffcf3d";
type Snap = [number, number, string, number?];
// Puntos donde se apoyan las puntas: [x, y, nudo, giro de la punta]
const COMUN: Record<string, Snap> = { P1: [150, 140, "p"], P2: [210, 140, "x"], F1: [262, 160, "x", -135], F2: [262, 224, "g"] };
const SNAPS: Record<string, Snap>[] = [
  { ...COMUN, "S+": [150, 72, "p"], "S-": [316, 72, "g"] },
  { ...COMUN, "S+": [116, 74, "p"], C1: [166, 74, "c1"], C2: [216, 74, "c2"], C3: [266, 74, "c3"], "S-": [316, 74, "g"] },
  { ...COMUN, "T-": [60, 116, "g"], "T+": [236, 116, "b9"], "S-": [316, 90, "g"], A: [91, 90, "A"], W: [135, 90, "W"], B: [179, 90, "B"] },
];
type Modo = "off" | "V" | "A";
const ROTULO: Record<Modo, [number, number]> = { V: [24, 209], off: [53, 198], A: [83, 209] }; // centro de los rótulos DCV · OFF · mA del dial
const PARK = { r: [124, 268], k: [176, 268] }, JACK = { r: [74, 272], k: [32, 272] }, DIAL = [53, 226] as const;
const KNOB: ([number, number, number] | null)[] = [[56, 50, 42], null, [135, 36, 32]];
type Pata = "A" | "W" | "B";
const DPOS: Record<Destino, [number, number]> = { men: [60, 116], sal: [150, 140], mas: [236, 116] }, LEG: Record<Pata, number> = { A: 91, W: 135, B: 179 }, LCOL: Record<Pata, string> = { A: "#4ec96f", W: "#ffcf3d", B: "#c07cff" };
const PNG = {
  foco: (e: string) => `arte/piezas/foco/foco_${e}.png`,
  led: (e: string) => `arte/piezas/led/led_rojo_${e}.png`,
  bat9: "arte/herramientas/bateria_9v.png",
};
const HUMO = [0, 1, 2].map((k) => `arte/fallos/humo_negro_${k}.png`);
const humoSvg = (x: number, y: number) => [0, 1, 2].map((k) => `<image href="${HUMO[k]}" x="${x - 14 + k * 8}" y="${y - 14 - k * 8}" width="24" height="24" opacity=".85"/>`).join("");
const T = (x: number | string, y: number | string, s: string | number, c: string, z = 10, a = "middle") => `<text x="${x}" y="${y}" text-anchor="${a}" font-size="${z}" fill="${c}">${s}</text>`;

// ------------------------------------------------------------------ estado y cuentas puras (test/voltaje.test.ts)
type Punta = "r" | "k";
export interface Estado extends Montaje {
  vraw: number; traw: number; modo: Modo; fusOk: boolean; sonda: Record<Punta, string | null>; calor: number;
  fV: string | null; fI: string | null; lecV: number; lecI: number; sinCarga: boolean; pop: number; toco: boolean; avisoRev?: string;
  /** Montaje con el que se giró la perilla; error que se está sosteniendo (`sostenido`) y los ya contados. */
  girado?: string; mal: string | null; malT: number; contados: string[];
}
export const nuevoEstado = (nivel: number): Estado => ({ ...montajeBase(nivel), slots: ["+", "-", null, null], vraw: 0, traw: 0.2,
  modo: "off", fusOk: true, sonda: { r: null, k: null }, calor: 0, fV: null, fI: null, lecV: 0, lecI: 0, sinCarga: false, pop: -Infinity, toco: false, mal: null, malT: 0, contados: [] });
/** Extremos a + y −, cursor a la salida. */
export const divisor = (m: Montaje) => m.cab.W === "sal" && [m.cab.A, m.cab.B].sort().join() === "mas,men";
const nodo = (E: Estado, id: string | null) => (id ? SNAPS[E.nivel]![id]![2] : null);
/** Lo que identifica el montaje: lo medido vale mientras no cambie. */
const clave = (E: Estado) => E.nivel === 0 ? `v${E.vset}` : E.nivel === 1 ? E.slots.join("") : `${E.t}|${E.cab.A}${E.cab.W}${E.cab.B}|${E.potQ}`;

export type Medida = Resultado & { lect: number | null };
/** Resuelve el banco con el multímetro puesto y lo que marca su pantalla (V o mA). */
export function medicion(E: Estado): Medida {
  const rn = nodo(E, E.sonda.r), kn = nodo(E, E.sonda.k);
  const me: Elem | null = E.modo !== "off" && rn && kn && rn !== kn && (E.modo === "V" || E.fusOk) ? { a: rn, b: kn, G: 1 / (E.modo === "V" ? R_VOLT : R_AMP), e: 0 } : null;
  const r = circuito(E, me);
  return { ...r, lect: E.modo === "V" ? (rn && kn ? (r.V[rn] ?? 0) - (r.V[kn] ?? 0) : 0) : E.modo === "A" ? (E.fusOk ? r.iExtra * 1000 : 0) : null };
}
/** La jugada que describe el montaje para el árbitro; null si no la hay (hueco en el portapilas, potenciómetro mal cableado). */
export function jugadaVoltaje(m: Montaje): string | null {
  if (m.nivel === 0) return `v:${m.vset}`;
  if (m.nivel === 1) return m.slots.includes(null) ? null : `p:${m.slots.join("")}`;
  return divisor(m) ? `k:${Math.round(1000 * (m.cab.A === "men" ? m.t : 1 - m.t))}` : null;
}
export function estCarga(E: Estado, r: Resultado) {
  const c = CARGAS[E.nivel]!;
  if (E.quemada) return c.tipo === "foco" ? "fundido" : "quemado";
  if (c.tipo === "foco") { const q = r.vL / c.vnom; return q > 1.1 ? "brillante" : q >= 0.85 ? "encendido" : q >= 0.2 ? "tenue" : "apagado"; }
  const i = r.iL * 1000; return i > 15 ? "brillante" : i >= 5 ? "encendido" : i >= 0.3 ? "tenue" : "apagado";
}
/** Lo que está mal ahora (clave de DIAG) o null. */
export function diagnostico(E: Estado, r: Medida): string | null {
  const e = estCarga(E, r), lect = r.lect ?? 0;
  if (E.modo === "A" && !E.fusOk) return "fusible";
  if ((E.modo === "V" && lect < -0.05) || (E.modo === "A" && lect < -0.5)) return "negativo";
  if (E.nivel === 1) { if (E.slots.some((s) => !s)) return "hueco"; if (E.slots.includes("-")) return "reves"; }
  if (E.nivel === 2) { const n = Object.values(E.cab).filter(Boolean).length; if (E.potQ) return "potQ"; if (n === 2 && e !== "apagado") return "dosPatas"; if (n === 3 && !divisor(E)) { if (e !== "apagado") return "salida"; if (E.puente) return "fija"; } }
  const par = [nodo(E, E.sonda.r), nodo(E, E.sonda.k)].sort().join();
  if (E.modo === "V" && !E.puente && par === "p,x") return "vSerie";
  if (E.modo === "A" && E.puente && par === "p,x") return "aPuente"; // ~1,5 mA es correcto: el puente se lleva casi toda la corriente
  if (E.quemada) return "fundido";
  if (E.nivel === 0 && r.vL > 0.05) { const q = r.vL / CARGAS[0]!.vnom; return enBanda(0, r.vL) ? (medido(E) ? null : "vBien") : q > 1 ? "vAlto" : q >= 0.85 ? "vCasi" : "vBajo"; }
  if (e === "brillante") return "brillante";
  if (e === "tenue") return E.nivel === 2 && E.sinCarga ? "carga" : "tenue";
  const da = E.nivel === 0 ? E.vset >= 1 : E.nivel === 1 ? E.slots.some(Boolean) : Object.values(E.cab).some(Boolean);
  if (e === "apagado" && da) return "abierto";
  return null;
}
const estructura = (E: Estado) => `${E.puente}${E.cab.A}${E.cab.W}${E.cab.B}`;
/** Diagnóstico erróneo que cuenta como fallo si se sostiene (motivo de mesa.fallo) o null. Ante la duda, null: los pasos intermedios no cuentan. */
export function errorMedido(E: Estado, r: Medida): string | null {
  if (!E.toco || E.quemada || E.potQ || E.modo === "off" || !E.sonda.r || !E.sonda.k) return null;
  if (E.nivel === 1 && (E.slots.includes(null) || E.slots.includes("-"))) return null; // portapilas a medias; la pila al revés ya se cuenta aparte
  const par = [nodo(E, E.sonda.r), nodo(E, E.sonda.k)].sort().join(), k = clave(E), lect = r.lect ?? 0;
  if (par === "p,x") {
    if (E.fI === k) return null; // ya midió la corriente: está dejando el montaje como estaba
    if (E.modo === "V" && !E.puente) return "vSerie";
    if (E.modo === "A" && E.puente) return "aPuente";
  }
  if ((E.modo === "V" ? E.fV : E.fI) === k) return null;
  if ((par === "g,p" || par === "g,x" || par === "p,x") && lect < (E.modo === "V" ? -0.05 : -0.5)) return "negativo"; // pila por pila o en las patas, el signo no cuenta
  if (E.modo !== "V" || !E.puente || par !== "g,x") return null; // voltaje: solo con la carga conectada y las puntas a sus lados
  const patas = Object.values(E.cab).filter(Boolean).length;
  if (E.nivel === 2 && patas === 3 && !divisor(E)) return "divisor";
  if (E.nivel !== 1 && E.girado !== estructura(E)) return null; // aún no ha girado la perilla con este montaje
  if (E.nivel === 0 && E.vset < 1) return null;
  if (E.nivel === 2 && patas < 3) return patas === 2 && enBanda(2, lect) ? "divisor" : null; // dos patas: solo si la dio por ajustada
  const q = lect / CARGAS[E.nivel]!.vnom;
  if (q >= 0.85 && q <= 1.1) return null; // cerca: está afinando
  return E.nivel === 1 ? "pilas" : q < 1 ? "vBajo" : "vAlto";
}
/** `errorMedido` sostenido 2 s (5 s si el estado también es un paso del procedimiento) con todo quieto, una vez por configuración: devuelve el motivo que hay que contar ahora. */
export function sostenido(E: Estado, r: Medida, dt: number, enGesto = false): string | null {
  const m = enGesto ? null : errorMedido(E, r), firma = m && `${m}|${E.modo}${E.sonda.r}${E.sonda.k}${E.puente}|${clave(E)}`;
  if (firma !== E.mal) { E.mal = firma; E.malT = 0; return null; }
  // vSerie y aPuente se cruzan al pasar de voltaje a corriente (falta girar el dial o quitar el puente): se da más tiempo
  if (!m || (E.malT += dt) < (m === "vSerie" || m === "aPuente" ? 5 : 2)) return null;
  const id = m === "pilas" ? m + E.slots.filter((s) => s === "+").length : m === "divisor" ? m + estructura(E) : m; // voltaje y puntas: una vez por nivel
  if (E.contados.includes(id)) return null;
  E.contados.push(id);
  return m;
}
/** Marca el voltaje o la corriente de la carga si la lectura de ahora los comprueba; devuelve qué marcó. */
export function verifica(E: Estado, r: Medida): "V" | "A" | null {
  const k = clave(E), lect = r.lect ?? 0;
  // voltaje: en DCV, con lo que marca = lo que recibe la carga (puntas en paralelo con ella) y dentro de lo que pide; nivel 3: solo si de verdad es un divisor
  if (E.modo === "V" && !E.quemada && enBanda(E.nivel, lect) && (E.nivel < 2 || divisor(E)) && Math.abs(lect - r.vL) < 0.02 && E.fV !== k) { E.fV = k; E.lecV = lect; return "V"; }
  // corriente: en mA, con lo que marca = lo que pasa por la carga (multímetro en serie)
  if (E.modo === "A" && E.fusOk && !E.quemada && lect > 0.5 && Math.abs(lect - r.iL * 1000) < 0.3 && E.fI !== k) { E.fI = k; E.lecI = lect; return "A"; }
  return null;
}
export const medido = (E: Estado) => !E.quemada && E.fV === clave(E) && E.fI === clave(E);
/** Una vuelta de perilla: `d` en fracción de la vuelta útil (0..1 = de tope a tope). Devuelve si pasó una marca (para el clic). */
export function girar(E: Estado, d: number): boolean {
  E.girado = estructura(E);
  if (E.nivel === 0) { const v0 = E.vset; E.vraw = Math.max(0, Math.min(12, E.vraw + d * 12)); E.vset = Math.round(E.vraw * 10) / 10; return Math.floor(v0) !== Math.floor(E.vset); }
  if (E.nivel === 2) { const t0 = E.t; E.traw = Math.max(0, Math.min(1, E.traw + d)); E.t = Math.round(E.traw * 100) / 100; return Math.floor(t0 * 10) !== Math.floor(E.t * 10); }
  return false;
}
/** Ángulo de la aguja de la fuente (grados, 0 = arriba): sale de `vset`, el mismo voltaje del circuito, para que aguja y multímetro digan lo mismo. */
export const aguja = (E: Estado) => -135 + E.vset / 12 * 270;

// ------------------------------------------------------------------ vista
export function voltaje(raiz: HTMLElement, z: ZonaView, mesa: Mesa, _escena: Phaser.Scene): Vista {
  const niv = (z.reto as EjVoltaje).nivel, carga = CARGAS[niv]!, E = nuevoEstado(niv);
  let R = medicion(E), ultimo: string | null = null, bienDesde = 0, hecho = false, paso = 0, avisoPuente = false;
  let gesto: { tipo: string; id: number; x0: number; y0: number; x: number; y: number; c?: Punta; dx?: number; dy?: number; k?: number; pata?: Pata; a?: number } | null = null;
  const texto = (k: string | null) => { const d = k ? DIAG[k] : undefined; return typeof d === "function" ? d(niv) : d; };

  const FALLO: Record<string, [string, string]> = { // lo que ve el alumno cuando se cuenta: qué está mal, sin la respuesta
    vBajo: ["VOLTAJE BAJO", `El ${carga.nombre} recibe menos voltaje del que pide.`],
    vAlto: ["VOLTAJE ALTO", `El ${carga.nombre} recibe más voltaje del que pide.`],
    pilas: ["PILAS MAL COMBINADAS", "Las pilas no suman el voltaje que pide el foco."],
    divisor: ["DIVISOR MAL ARMADO", "Así el potenciómetro no reparte bien el voltaje de la batería."],
    negativo: ["PUNTAS AL REVÉS", "El multímetro marca negativo."],
    vSerie: ["PUNTAS MAL PUESTAS", DIAG.vSerie as string],
    aPuente: ["PUNTAS MAL PUESTAS", `En mA junto al puente, mides el puente y no el ${carga.nombre}.`],
  };
  const cartel = (titulo: string, detalle: string, _tipo: "fallo") => mesa.cartel(titulo, detalle); // el de fallo queda fijo hasta tocarlo
  const marcaPista = (k: string | null) => { if (!k || ultimo === k || !E.toco) return; ultimo = k; mesa.pistaNueva(); mesa.accidente?.(k); };

  raiz.innerHTML = `<section class="vt"><svg class="escena" viewBox="0 0 336 300" tabindex="0" aria-label="Banco de pruebas: flechas giran la perilla; V, O y A ponen el dial del multímetro en DCV, OFF o mA; P quita o pone el puente">
    <pattern id="vtAgujeros" width="12" height="12" patternUnits="userSpaceOnUse"><rect x="5" y="5" width="2" height="2" fill="#262f55"/></pattern>
    <rect x="0" y="0" width="336" height="300" rx="10" fill="#1b2140"/><rect x="0" y="96" width="336" height="204" rx="10" fill="#0e1120"/><rect x="0" y="96" width="336" height="204" rx="10" fill="url(#vtAgujeros)"/>
    <g></g></svg>
    <div class="bandeja" aria-label="Repuestos"></div></section>`;
  const svg = raiz.querySelector<SVGSVGElement>("svg.escena")!, cir = svg.querySelector("g")!;

  // ---------------------------------------------------------------- dibujo
  const tramo = (d: string, c: string, f: boolean, t: number) => `<path class="cond" d="${d}" stroke="#05070f" stroke-opacity=".6" stroke-width="7"/><path class="cond" d="${d}" stroke="${c}" stroke-width="4.5"/>` + (f ? `<path class="corre" d="${d}" stroke-dashoffset="${(-(t / 32) % 14).toFixed(1)}"/>` : "");
  const hoyo = (x: number, y: number) => `<circle class="agujero" cx="${x}" cy="${y}" r="4.5"/>`;
  // la aguja llega hasta las marcas y tiene punta (como en el Técnico): corta y sin punta se leía al revés (en 0 V parecía marcar 3–4 V)
  const perillaSvg = (cx: number, cy: number, r: number, ang: number, marcas: string) => `${marcas}<circle cx="${cx}" cy="${cy}" r="${r}" fill="#6b4a2b" stroke="#111" stroke-width="4"/>
    <g transform="rotate(${ang.toFixed(1)} ${cx} ${cy})"><circle cx="${cx}" cy="${cy}" r="${r - 7}" fill="#8b6238" stroke="#4a3118" stroke-width="3"/><path d="M${cx} ${cy - 3}V${cy - r - 1}" stroke="#ffd23f" stroke-width="4"/><path d="M${cx - 4} ${cy - r + 5}L${cx} ${cy - r - 3}L${cx + 4} ${cy - r + 5}Z" fill="#ffd23f"/><circle cx="${cx}" cy="${cy}" r="3" fill="#4a3118"/></g>`;
  const marca = (cx: number, cy: number, r1: number, r2: number, f: number, w = 2) => { const a = (-135 + f * 270) * Math.PI / 180, s = Math.sin(a), c = Math.cos(a); return `<path d="M${(cx + r1 * s).toFixed(1)} ${(cy - r1 * c).toFixed(1)}L${(cx + r2 * s).toFixed(1)} ${(cy - r2 * c).toFixed(1)}" stroke="#cfe8ff" stroke-width="${w}"/>`; };
  function fuenteSvg() {
    let m = "";
    for (let v = 0; v <= 12; v++) m += marca(56, 50, 29, v % 3 ? 32 : 34, v / 12, v % 3 ? 1.5 : 2.5);
    for (const v of [0, 3, 6, 9, 12]) { const a = (-135 + v / 12 * 270) * Math.PI / 180; m += T((56 + 41 * Math.sin(a)).toFixed(1), (50 - 41 * Math.cos(a) + 3).toFixed(1), v, "#cfe8ff", 9); }
    return `<rect x="6" y="4" width="324" height="84" fill="#4b5563" stroke="#111827" stroke-width="3"/><rect x="9" y="7" width="318" height="3" fill="#7b8794"/>
      ${T(108, 26, "FUENTE DC · 0 A 12 V", "#ffd23f", 11, "start")}${T(108, 42, "sin pantalla", "#a6aec9", 9, "start")}${tornillo(322, 14)}${tornillo(322, 80)}
      ${perillaSvg(56, 50, 26, aguja(E), m)}
      <circle cx="150" cy="72" r="7" fill="#c2332b" stroke="#cfd6df" stroke-width="2"/><circle cx="316" cy="72" r="7" fill="#111" stroke="#cfd6df" stroke-width="2"/>
      ${T(150, 60, "+", "#ff8a8a", 13)}${T(316, 60, "−", "#cfe8ff", 13)}${T(233, 76, "SALIDA", "#cfe8ff", 9)}`;
  }
  function pilaSvg(x0: number, s: Exclude<Hueco, null>) { // AA dentro del lugar x0..x0+50; el borne + es el botón
    if (s === "0") return `<rect x="${x0 + 6}" y="32" width="38" height="24" rx="4" fill="url(#metal)" stroke="#05070f" stroke-width="1.5"/>${T(x0 + 25, 48, "0 V", "#3a3f55", 9)}`;
    const izq = s === "+", bx = izq ? x0 + 3 : x0 + 43;
    return `<rect x="${bx}" y="39" width="5" height="10" fill="url(#metal)" stroke="#05070f"/><rect x="${x0 + 7}" y="32" width="36" height="24" rx="3" fill="#2c8a3a" stroke="#14301c" stroke-width="1.5"/>
      <rect x="${izq ? x0 + 7 : x0 + 31}" y="32" width="12" height="24" fill="#d9f2a8" opacity=".9"/>${T(izq ? x0 + 13 : x0 + 37, 48, "+", "#14301c", 12)}${T(izq ? x0 + 31 : x0 + 19, 48, "1,5", "#fff", 8)}`;
  }
  function portapilasSvg() {
    let h = `${T(58, 40, "PORTAPILAS", "#cfe8ff", 9)}${T(58, 54, "4 × AA", "#a6aec9", 9)}<rect x="112" y="22" width="208" height="44" rx="4" fill="#1d1f27" stroke="#05070f" stroke-width="2"/>`;
    E.slots.forEach((s, k) => {
      const x0 = 116 + 50 * k;
      h += `<rect x="${x0}" y="26" width="50" height="36" fill="#2a2f45" stroke="#05070f"/><rect x="${x0 + 1}" y="36" width="2" height="16" fill="#c0c7d1"/>
        <path d="M${x0 + 47} 34l-3 3 3 3-3 3 3 3-3 3 3 3" fill="none" stroke="#c0c7d1" stroke-width="1.5"/>`; // contacto plano (+) a la izquierda y resorte (−) a la derecha
      if (s) h += `<g>${pilaSvg(x0, s)}</g>`;
    });
    return h + `<circle cx="116" cy="66" r="4" fill="#c2332b"/><circle cx="316" cy="66" r="4" fill="#111" stroke="#cfd6df"/>`;
  }
  function potSvg() {
    let m = ""; for (let k = 0; k <= 10; k++) m += marca(135, 36, 24, 27, k / 10, 1.5);
    const xw = (80 + 110 * E.t).toFixed(1); // la pista partida por el cursor: tramo A–W y tramo W–B, con su color de pata y sus ohmios
    const tramos = `<path d="M80 61H${xw}" stroke="${LCOL.A}" stroke-width="4"/><path d="M${xw} 61H190" stroke="${LCOL.B}" stroke-width="4"/><path d="M${xw} 56V66" stroke="${LCOL.W}" stroke-width="3"/>
      ${T(178, 30, `${Math.round(1000 * E.t)} Ω`, LCOL.A, 8)}${T(178, 44, `${Math.round(1000 * (1 - E.t))} Ω`, LCOL.B, 8)}`;
    return `<rect x="70" y="8" width="130" height="58" rx="4" fill="${E.potQ ? "#26324f" : "#3a6fd1"}" stroke="#05070f" stroke-width="2"/><rect x="71" y="9" width="128" height="2" fill="#6f9cf0"/>
      ${T(90, 32, "POT", "#e8eefc", 9)}${T(90, 46, "1 kΩ", "#e8eefc", 10)}
      ${(["A", "W", "B"] as const).map((k) => `<path d="M${LEG[k]} 66V90" stroke="#c0c7d1" stroke-width="3"/><circle cx="${LEG[k]}" cy="90" r="3.5" fill="#dfe6f0"/>`).join("")}
      ${perillaSvg(135, 36, 21, -135 + E.traw * 270, m)}${E.potQ ? "" : tramos}`;
  }
  const bateriaSvg = () => `<image href="${PNG.bat9}" x="268" y="2" width="44" height="64"/><path d="M280 66V70M300 66V70" stroke="#05070f" stroke-width="3"/>${T(277, 82, "+9 V", "#ff8a8a", 9, "end")}${T(308, 80, "−", "#cfe8ff", 11)}`;
  function cargaSvg(r: Resultado, t: number) {
    const e = estCarga(E, r), x = 262, y = 192;
    let h = `<path d="M${x} 160V171M${x} 213V224" stroke="#c0c7d1" stroke-width="3"/>`;
    const p = carga.tipo === "foco" ? r.vL ** 2 / carga.vnom ** 2 : r.iL / 0.009; // brillo relativo al nominal
    const halo = E.quemada || p < 0.04 ? 0 : Math.min(1.3, p);
    if (halo) h += `<circle cx="${x}" cy="${y - 4}" r="${(12 + 20 * Math.min(halo, 1.2)).toFixed(1)}" fill="${carga.tipo === "foco" ? "#ffd36b" : "#ff5a4e"}" opacity="${(0.12 + 0.3 * Math.min(halo, 1)).toFixed(2)}"/>`;
    if (carga.tipo === "foco") h += `<rect x="${x - 9}" y="206" width="18" height="9" fill="url(#metal)" stroke="#05070f"/><image href="${PNG.foco(e)}" x="${x - 21}" y="${y - 23}" width="42" height="42"/>`;
    else h += `<rect x="${x - 15}" y="170" width="30" height="44" rx="3" fill="#1f6b3a" stroke="#05070f" stroke-width="1.5"/><image href="${PNG.led(e)}" x="${x - 14}" y="171" width="28" height="28"/>
      <rect x="${x - 7}" y="202" width="14" height="6" rx="2" fill="url(#barro)" stroke="#6d5433"/>`;
    if (e === "brillante") { const d = (t / 120) % 6; h += `<path d="M${x - 16} ${y - 18 - d}q4-5 0-10M${x + 16} ${y - 18 - d}q4-5 0-10" fill="none" stroke="#ff9b3d" stroke-width="2" opacity="${(1 - d / 8).toFixed(2)}"/>`; }
    if (E.quemada) h += humoSvg(x, y - 24);
    // etiqueta: lo que pide la pieza; el cuadro se marca cuando lo mides
    const k = clave(E), ok = [E.fV === k, E.fI === k];
    h += `<g transform="translate(158 174)"><rect width="77" height="36" rx="3" fill="#f3efe2" stroke="#05070f"/>${carga.tag.map((s, i) => T(5, 15 + 15 * i, i ? s : `${s} ${carga.mar}`, "#14182b", 9, "start") + `<rect x="62" y="${5 + 15 * i}" width="11" height="11" fill="${ok[i] ? "#4ec96f" : "#fff"}" stroke="#14182b" stroke-width="1.2"/>` + (ok[i] ? `<path d="M64 ${11 + 15 * i}l3 3 5-6" fill="none" stroke="#fff" stroke-width="2"/>` : "")).join("")}</g>`;
    return h;
  }
  function multimetroSvg(r: Medida, t: number) {
    const ang = { off: 0, V: -50, A: 50 }[E.modo], on = E.modo !== "off", lect = r.lect ?? 0;
    const txt = !on ? "" : E.modo === "V" ? coma(lect, 2) : coma(lect, 1), unidad = E.modo === "V" ? "V" : E.modo === "A" ? "mA" : "";
    const lab = (x: number, y: number, s: string, m: Modo) => T(x, y, s, E.modo === m ? "#ffd23f" : "#c9d0e6", 8);
    return `<rect x="8" y="146" width="90" height="148" rx="6" fill="#e6b04b" stroke="#05070f" stroke-width="2"/><rect x="13" y="151" width="80" height="138" rx="3" fill="#2b3350"/>
      <rect x="16" y="155" width="74" height="32" fill="${on ? "#9fb59a" : "#6f7d6c"}" stroke="#05070f"/>${T(80, 178, txt, "#14182b", 16, "end")}${T(88, 185, unidad, "#14182b", 7, "end")}
      ${lab(53, 201, "OFF", "off")}${lab(24, 212, "DCV", "V")}${lab(83, 212, "mA", "A")}
      <circle cx="${DIAL[0]}" cy="${DIAL[1]}" r="18" fill="#151a2c" stroke="#8a90b0" stroke-width="2"/><g transform="rotate(${ang} ${DIAL[0]} ${DIAL[1]})"><rect x="${DIAL[0] - 4}" y="${DIAL[1] - 17}" width="8" height="20" rx="3" fill="#f2ebdd"/></g>
      <circle cx="${JACK.k[0]}" cy="${JACK.k[1]}" r="6" fill="#111" stroke="#9aa9bf" stroke-width="2"/><circle cx="${JACK.r[0]}" cy="${JACK.r[1]}" r="6" fill="#d23b2f" stroke="#9aa9bf" stroke-width="2"/>
      ${T(JACK.k[0]!, 288, "COM", "#c9d0e6", 7)}${T(JACK.r[0]!, 288, "V mA", "#c9d0e6", 7)}${t - E.pop < 1600 ? humoSvg(70, 146) : ""}`;
  }
  function posSonda(c: Punta) {
    if (gesto?.tipo === "sonda" && gesto.c === c) return { x: gesto.x, y: gesto.y, ang: 0 };
    const s = E.sonda[c]; if (s) { const p = SNAPS[niv]![s]!; return { x: p[0], y: p[1], ang: p[3] ?? 0 }; }
    return { x: PARK[c][0]!, y: PARK[c][1]!, ang: 0 };
  }
  const finSonda = (q: { x: number; y: number; ang: number }, l = 28) => { const t = q.ang * Math.PI / 180; return [q.x - l * Math.sin(t), q.y + l * Math.cos(t), Math.sin(t), Math.cos(t)] as const; };
  function cableSonda(c: Punta) {
    const q = posSonda(c), [ex, ey, s, k] = finSonda(q), [jx, jy] = JACK[c] as [number, number], d = `M${jx} ${jy}C${jx} ${jy + 40} ${(ex - 40 * s).toFixed(1)} ${(ey + 40 * k).toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`;
    return `<path d="${d}" fill="none" stroke="#000" stroke-opacity=".5" stroke-width="5"/><path d="${d}" fill="none" stroke="${c === "r" ? "#c0392b" : "#4a5070"}" stroke-width="3"/>`;
  }
  function sondaSvg(c: Punta) {
    const q = posSonda(c);
    return `<g transform="translate(${q.x.toFixed(1)} ${q.y.toFixed(1)}) rotate(${q.ang})" pointer-events="none"><path d="M0 0V8" stroke="#eef2f8" stroke-width="2.5"/><rect x="-3.5" y="7" width="7" height="6" fill="#9aa9bf"/>
      <rect x="-5" y="12" width="10" height="17" rx="2" fill="${c === "r" ? "#d23b2f" : "#2b2f40"}" stroke="#c9d0e6" stroke-width="1.2"/></g>`;
  }
  function pinta(t: number) {
    const r = R, flujo = Math.abs(r.iL) > 0.0005 || Math.abs(r.iExtra) > 0.0005, f = (flujo && !E.quemada) || (E.modo === "A" && Math.abs(r.iExtra) > 0.0005);
    let h = cableSonda("r") + cableSonda("k");
    if (niv === 0) h += tramo("M150 72V140", ROJO, f, t) + tramo("M262 224V256H316V72", AZUL, f, t) + fuenteSvg();
    if (niv === 1) h += tramo("M116 66V140H150", ROJO, f, t) + tramo("M262 224V256H316V66", AZUL, f, t) + portapilasSvg();
    if (niv === 2) h += tramo("M280 68V100H236V116", ROJO, f, t) + tramo("M300 68V84H316V256H262V224", AZUL, f, t) + tramo("M60 116H104V256H262", AZUL, f, t) + bateriaSvg() + potSvg()
      + hoyo(60, 116) + hoyo(236, 116) + T(46, 120, "−", "#cfe8ff", 12) + T(250, 120, "+", "#ff8a8a", 12);
    h += tramo("M210 140H262V160", AMAR, (f && E.puente) || (flujo && !E.puente), t) + hoyo(150, 140) + hoyo(210, 140);
    h += E.puente ? `<path class="cond" d="M150 140Q180 114 210 140" stroke="#05070f" stroke-opacity=".6" stroke-width="7"/><path class="cond" d="M150 140Q180 114 210 140" stroke="#ffcf3d" stroke-width="4.5"/>${T(180, 118, "PUENTE", "#a6aec9", 8)}`
      : `<rect class="hueco" x="142" y="126" width="76" height="26" rx="6"/>${T(180, 120, "ABIERTO", "#ff8a8a", 8)}`;
    h += cargaSvg(r, t);
    if (niv === 2) { // cables de las patas del potenciómetro: enganchados a la pata y al agujero
      for (const k of ["A", "W", "B"] as const) {
        const lx = LEG[k], dst = gesto?.tipo === "pata" && gesto.pata === k ? [gesto.x, gesto.y] : E.cab[k] ? DPOS[E.cab[k]!] : null;
        if (!dst) continue;
        const d = `M${lx} 90C${lx} 114 ${dst[0]!.toFixed(1)} ${(dst[1]! - 26).toFixed(1)} ${dst[0]!.toFixed(1)} ${dst[1]!.toFixed(1)}`;
        h += `<path class="cond" d="${d}" stroke="#05070f" stroke-opacity=".6" stroke-width="6"/><path class="cond" d="${d}" stroke="${LCOL[k]}" stroke-width="3.5"/><circle cx="${lx}" cy="90" r="4" fill="${LCOL[k]}" stroke="#05070f"/><circle cx="${dst[0]!.toFixed(1)}" cy="${dst[1]!.toFixed(1)}" r="4" fill="${LCOL[k]}" stroke="#05070f"/>`;
      }
      if (E.potQ) h += humoSvg(128, 44);
    }
    h += multimetroSvg(r, t) + sondaSvg("r") + sondaSvg("k");
    cir.innerHTML = h;
    for (const b of raiz.querySelectorAll<HTMLButtonElement>(".bandeja button")) {
      const tp = b.dataset.t, sirve = tp === "fus" ? !E.fusOk : tp === "foco" || tp === "modulo" ? E.quemada : tp === "pot" ? E.potQ : E.slots.some((s) => !s);
      b.classList.toggle("no", !sirve || hecho);
    }
  }

  // ---------------------------------------------------------------- reglas: daños, diagnóstico, verificación
  const mandar = () => { const j = jugadaVoltaje(E); if (j) mesa.probar(j); };
  function fisica(r: Medida, dt: number, t: number) {
    if (E.modo === "A" && E.fusOk && Math.abs(r.iExtra) > FUSIBLE) { E.fusOk = false; E.pop = t; sonar("fusible"); navigator.vibrate?.(120); ultimo = null; marcaPista("fusible"); cartel("FUSIBLE FUNDIDO", "Medir mA en paralelo funde el fusible.", "fallo"); mesa.fallo("fusible", true); return true; }
    E.calor = !E.quemada && sePasa(niv, r) ? E.calor + dt : 0;
    if (E.calor > (carga.tipo === "foco" ? 0.3 : 0.4)) { E.quemada = true; E.calor = 0; E.fV = E.fI = null; sonar("quemada"); navigator.vibrate?.(180); ultimo = null; marcaPista("fundido"); cartel(niv < 2 ? "¡SE FUNDIÓ!" : "¡SE QUEMÓ!", texto("fundido")!, "fallo"); mesa.fallo("fundido", true); return true; } // el árbitro cuenta el fallo y la quemada
    if (niv === 2 && !E.potQ && Math.max(0, ...r.potP) > P_POT) { E.potQ = true; sonar("quemada"); navigator.vibrate?.(180); ultimo = null; marcaPista("potQ"); cartel("¡SE QUEMÓ!", texto("potQ")!, "fallo"); mesa.fallo("potQ", true); return true; }
    return false;
  }
  function comprueba(r: Medida, t: number, dt: number) {
    if (verifica(E, r)) sonar("beep");
    const mal = sostenido(E, r, dt, !!gesto);
    if (mal) { sonar("rechazo"); cartel(...FALLO[mal]!, "fallo"); mesa.fallo(mal); }
    const k = clave(E), enPuente = diagnostico(E, r) === "aPuente";
    if (enPuente && !avisoPuente) cartel("MIDE EL PUENTE", "En mA junto al puente, el multímetro mide ese camino, no el foco: mide en serie.", "fallo"); // explica los ~1,5 mA
    avisoPuente = enPuente;
    if (niv === 1 && E.modo === "V" && !E.slots.includes(null) && E.slots.includes("-") && E.avisoRev !== k) { // midió toda la fila (o el foco) y marca poco
      const par = [nodo(E, E.sonda.r), nodo(E, E.sonda.k)].sort().join(), n = E.slots.filter((s) => s === "+" || s === "-").length;
      if ((par === "g,p" || (par === "g,x" && E.puente)) && Math.abs(r.lect ?? 0) < n * 1.5 - 1) { E.avisoRev = k; cartel("MIDE POCO", "Una pila empuja al revés y se calienta.", "fallo"); mesa.fallo("reves"); }
    }
    if (niv === 2 && E.modo === "V" && !E.puente && nodo(E, E.sonda.r) === "p" && nodo(E, E.sonda.k) === "g" && Math.abs((r.lect ?? 0) - 3) < 0.4) E.sinCarga = true; // midió la salida sin el módulo
    if (medido(E)) { bienDesde ||= t; if (t - bienDesde > 700) { hecho = true; sonar("correcto"); mandar(); } } else bienDesde = 0;
  }

  // ---------------------------------------------------------------- gestos de la escena
  const dist = (p: { x: number; y: number }, x: number, y: number) => Math.hypot(p.x - x, p.y - y);
  const distSeg = (p: DOMPoint, x1: number, y1: number, x2: number, y2: number) => { const dx = x2 - x1, dy = y2 - y1, u = Math.max(0, Math.min(1, ((p.x - x1) * dx + (p.y - y1) * dy) / (dx * dx + dy * dy))); return Math.hypot(p.x - x1 - u * dx, p.y - y1 - u * dy); };
  const angulo = (p: DOMPoint, k: [number, number, number]) => Math.atan2(p.x - k[0], k[1] - p.y) * 180 / Math.PI;
  const gira = (d: number) => { if (girar(E, d)) sonar("paso"); };
  svg.addEventListener("pointerdown", (ev) => {
    if (hecho || gesto) return;
    const p = punto(svg, ev); E.toco = true;
    const toma = (g: Partial<NonNullable<typeof gesto>> & { tipo: string }) => { ev.preventDefault(); svg.setPointerCapture(ev.pointerId); gesto = { x: p.x, y: p.y, ...g, id: ev.pointerId, x0: p.x, y0: p.y }; };
    for (const c of ["r", "k"] as const) { const q = posSonda(c), [ex, ey] = finSonda(q, 26); if (distSeg(p, q.x, q.y, ex, ey) < 20) return toma({ tipo: "sonda", c, dx: q.x - p.x, dy: q.y - p.y, x: q.x, y: q.y }); }
    if (p.x > 8 && p.x < 98 && p.y > 194 && p.y < 256) { // dial rotativo DCV · OFF · mA: va directo al rótulo más cercano al toque
      ev.preventDefault(); const [m] = (Object.entries(ROTULO) as [Modo, [number, number]][]).sort(([, a], [, b]) => dist(p, ...a) - dist(p, ...b))[0]!; if (m !== E.modo) { E.modo = m; sonar("clic"); } return;
    }
    const K = KNOB[niv]; if (K && dist(p, K[0], K[1]) < K[2]) return toma({ tipo: "perilla", a: angulo(p, K) });
    if (niv === 2) for (const k of ["A", "W", "B"] as const) if (dist(p, LEG[k], 92) < 22) { E.cab[k] = null; return toma({ tipo: "pata", pata: k }); }
    if (niv === 1 && p.y > 18 && p.y < 72) { const k = Math.floor((p.x - 116) / 50); if (k >= 0 && k < 4 && E.slots[k]) return toma({ tipo: "pila", k }); }
    if (p.x > 142 && p.x < 218 && p.y > 108 && p.y < 156) return toma({ tipo: "puente" });
  });
  svg.addEventListener("pointermove", (ev) => {
    if (!gesto || ev.pointerId !== gesto.id) return;
    const p = punto(svg, ev);
    if (gesto.tipo === "sonda") { gesto.x = Math.max(8, Math.min(330, p.x + gesto.dx!)); gesto.y = Math.max(8, Math.min(292, p.y + gesto.dy!)); }
    if (gesto.tipo === "pata") { gesto.x = p.x; gesto.y = p.y; }
    if (gesto.tipo === "perilla") { const a = angulo(p, KNOB[niv]!), d = ((a - gesto.a! + 540) % 360) - 180; gesto.a = a; gira(d / 270); }
  });
  const suelta = (ev: PointerEvent) => {
    if (!gesto || ev.pointerId !== gesto.id) return;
    const g = gesto, p = punto(svg, ev), quieto = dist(p, g.x0, g.y0) < 12; gesto = null;
    if (g.tipo === "sonda") { // la punta se apoya en el punto más cercano (si no lo ocupa la otra); si no, vuelve a su sitio
      const otra = E.sonda[g.c === "r" ? "k" : "r"], [id, d] = Object.entries(SNAPS[niv]!).filter(([i]) => i !== otra).map(([i, q]) => [i, Math.hypot(q[0] - g.x, q[1] - g.y)] as const).sort((a, b) => a[1] - b[1])[0] ?? [];
      // 32: los puntos del foco (F1 y160, F2 y224) distan 64; con 24 la punta soltada sobre el foco (y 184-200) no enganchaba en ninguno
      E.sonda[g.c!] = d !== undefined && d < 32 ? id! : null; sonar(E.sonda[g.c!] ? "cable" : "clic");
    }
    if (g.tipo === "pata") { const [dst, d] = (Object.entries(DPOS) as [Destino, [number, number]][]).map(([k, q]) => [k, Math.hypot(q[0] - p.x, q[1] - p.y)] as const).sort((a, b) => a[1] - b[1])[0]!; E.cab[g.pata!] = d < 26 ? dst : null; sonar(E.cab[g.pata!] ? "cable" : "clic"); }
    if (g.tipo === "pila") { if (quieto) { const s = E.slots[g.k!]; if (s === "+" || s === "-") { E.slots[g.k!] = s === "+" ? "-" : "+"; sonar("elegir"); } } else if (p.y > 80 || p.y < 10) { E.slots[g.k!] = null; sonar("clic"); } }
    if (g.tipo === "puente" && quieto) { E.puente = !E.puente; sonar(E.puente ? "cable" : "clic"); }
  };
  svg.addEventListener("pointerup", suelta);
  svg.addEventListener("pointercancel", suelta);
  svg.addEventListener("keydown", (ev) => { // teclado: flechas = perilla, V/O/A = dial, P = puente
    if (hecho) return;
    const d = ({ ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 } as Record<string, number>)[ev.key];
    const m = ({ v: "V", o: "off", a: "A" } as Record<string, Modo>)[ev.key];
    if (d && KNOB[niv]) gira(d * (niv === 0 ? 0.1 / 12 : 0.01)); else if (m) E.modo = m; else if (ev.key === "p") E.puente = !E.puente; else return;
    ev.preventDefault(); E.toco = true;
  });

  // ---------------------------------------------------------------- bandeja: repuestos y pilas
  const ITEM: Record<string, [string, string, string]> = {
    pila: ["Pila AA", "1,5 V", `<rect x="-16" y="-9" width="32" height="18" rx="3" fill="#2c8a3a" stroke="#14301c"/><rect x="-16" y="-9" width="10" height="18" fill="#d9f2a8"/><rect x="-20" y="-4" width="4" height="8" fill="#c0c7d1"/><text x="-11" y="5" text-anchor="middle" font-size="11" fill="#14301c">+</text>`],
    falsa: ["Pila puente", "0 V", `<rect x="-16" y="-9" width="32" height="18" rx="3" fill="url(#metal)" stroke="#05070f"/><rect x="-20" y="-4" width="4" height="8" fill="#c0c7d1"/>`],
    foco: ["Foco nuevo", carga.tag[0], `<image href="${PNG.foco("apagado")}" x="-14" y="-16" width="28" height="28"/>`],
    modulo: ["Módulo nuevo", "3 V", `<rect x="-10" y="-14" width="20" height="28" rx="2" fill="#1f6b3a"/><image href="${PNG.led("apagado")}" x="-10" y="-15" width="20" height="20"/>`],
    pot: ["Potenciómetro", "1 kΩ", `<rect x="-16" y="-12" width="32" height="20" rx="2" fill="#3a6fd1"/><circle cx="0" cy="-2" r="7" fill="#6b4a2b"/><path d="M-8 8v6M0 8v6M8 8v6" stroke="#c0c7d1" stroke-width="2"/>`],
    fus: ["Fusible", "multímetro", `<rect x="-14" y="-6" width="28" height="12" rx="3" fill="#cfe8ff44" stroke="#9aa9bf"/><path d="M-12 0h24" stroke="#c0c7d1"/><rect x="-20" y="-7" width="7" height="14" fill="url(#metal)"/><rect x="13" y="-7" width="7" height="14" fill="url(#metal)"/>`],
  };
  function usar(t: string, p?: DOMPoint) {
    if (hecho) return;
    E.toco = true;
    if (t === "pila" || t === "falsa") {
      let k = p && p.y > 10 && p.y < 90 ? Math.floor((p.x - 116) / 50) : E.slots.indexOf(null);
      if (k < 0 || k > 3) k = E.slots.indexOf(null);
      if (k < 0 || E.slots[k]) { sonar("rechazo"); return cartel("PORTAPILAS LLENO", "Saca una pila para poner otra.", "fallo"); }
      E.slots[k] = t === "pila" ? "+" : "0"; mesa.sonar("pieza"); return;
    }
    const roto = t === "fus" ? !E.fusOk : t === "pot" ? E.potQ : E.quemada;
    if (!roto) { sonar("rechazo"); return cartel("NO HACE FALTA", t === "fus" ? "El fusible del multímetro está bien." : t === "pot" ? "El potenciómetro está bien." : `El ${carga.nombre} funciona.`, "fallo"); }
    if (t === "fus" && (E.sonda.r || E.sonda.k)) { sonar("rechazo"); mesa.fallo("puntas"); return cartel("CAMBIAR FUSIBLE", "Saca primero las puntas.", "fallo"); }
    if (t === "fus") E.fusOk = true; else if (t === "pot") { E.potQ = false; E.cab = { A: null, W: null, B: null }; } else { E.quemada = false; E.calor = 0; } // el potenciómetro nuevo llega sin cables
    mesa.sonar("pieza");
  }
  const bandeja = raiz.querySelector(".bandeja")!;
  for (const t of NIV[niv]!.tray) {
    const [nom, det, ico] = ITEM[t]!, b = document.createElement("button"); b.type = "button"; b.dataset.t = t;
    b.innerHTML = `<svg viewBox="-40 -24 80 48" aria-hidden="true">${ico}</svg>${nom}<small>${det}</small>`;
    let ini: [number, number] | null = null, sombra: SVGElement | null = null;
    b.onpointerdown = (ev) => { ini = [ev.clientX, ev.clientY]; b.setPointerCapture(ev.pointerId); };
    b.onpointermove = (ev) => {
      if (!ini || (!sombra && Math.hypot(ev.clientX - ini[0], ev.clientY - ini[1]) < 8)) return;
      if (!sombra) { sombra = b.querySelector("svg")!.cloneNode(true) as SVGElement; sombra.setAttribute("class", "fantasma"); (raiz.closest(".retos") ?? raiz).append(sombra); }
      sombra.style.left = `${ev.clientX}px`; sombra.style.top = `${ev.clientY}px`;
    };
    b.onpointerup = (ev) => {
      if (!ini) return;
      ini = null; if (!sombra) return usar(t); // un toque: va al primer lugar libre (o cambia la pieza rota)
      sombra.remove(); sombra = null;
      const p = punto(svg, { clientX: ev.clientX, clientY: ev.clientY - 30 });
      if (p.y < 300 && p.y > 0) usar(t, p); else sonar("rechazo");
    };
    b.onpointercancel = () => { ini = null; sombra?.remove(); sombra = null; };
    b.onclick = (ev) => { if (ev.detail === 0) usar(t); }; // teclado
    bandeja.append(b);
  }
  pinta(performance.now());

  return {
    cuadro(dt, ahora) {
      if ((paso += dt) < 0.06) return; // como el boceto: el banco se recalcula y se dibuja ~16 veces por segundo
      const d = paso; paso = 0;
      R = medicion(E);
      if (!hecho && fisica(R, d, ahora)) R = medicion(E);
      if (!hecho) { marcaPista(diagnostico(E, R)); comprueba(R, ahora, d); }
      pinta(ahora);
    },
    veredicto(v) {
      if (v !== "correcto" && hecho) { hecho = false; bienDesde = 0; E.fV = E.fI = null; } // el árbitro no lo dio por bueno: a medir otra vez
    },
    pista: (n) => NIV[niv]!.pistas[Math.min(n, 3) - 1]!,
    diagnostico: () => texto(hecho ? ultimo : diagnostico(E, R)), // lo de ahora: el último aviso podía quedar viejo («brilla poco» con el foco ya bien)
    nombre: NIV[niv]!.nom, sub: NIV[niv]!.sub,
    logro: () => { // con las cifras que marcó el multímetro (boceto)
      const n = E.slots.filter((s) => s === "+" || s === "-").length;
      return { titulo: "¡ENCENDIDO!", texto: [
        `Con la fuente en ${coma(E.vset, 1)} V, el foco recibe ${coma(E.lecV, 2)} V y pasan ${coma(E.lecI, 1)} mA.`,
        `${n} pilas suman ${coma(n * 1.5, 1)} V, pero al foco llegan ${coma(E.lecV, 2)} V: cada pila pierde un poco dentro.`,
        `El módulo recibe ${coma(E.lecV, 2)} V con ${coma(E.lecI, 1)} mA. Al tope, el potenciómetro no pasa de los 9 V de la batería.`,
      ][niv]! };
    },
    tabla: { titulo: "CÓMO MEDIR", html: `<table class="ref"><tr><th>Medir</th><th>Dial</th><th>Puntas</th></tr><tr><td>Voltaje</td><td>DCV</td><td>A los dos lados de la pieza (en paralelo).</td></tr><tr><td>Corriente</td><td>mA</td><td>Dentro del circuito abierto (en serie).</td></tr></table><p>Roja hacia +, negra hacia −.<br>Pila AA: 1,5 V. Batería: 9 V.</p>` },
  };
}
