/**
 * Pantalla de «voltaje» en modo TÉCNICO (boceto propuestas/BOCETO-VOLTAJE-TECNICO.html; contrato handoff/tecnico-contrato.md).
 * `z.reto` es un EjVoltajeTecnico (spike/src/engine/ejercicios/voltajeTecnico.ts): sus cifras sorteadas viajan en él y el multímetro se simula con
 * la misma física del motor (`bancoTecnico`). Con el voltaje y la corriente de la carga medidos y dentro de la ficha, se manda la jugada y juzga el árbitro.
 * Pistas como en Novato: sin `costoPista` (el coste de 30 s es solo del Experto). Mismo dibujo y gestos que el boceto (y que retos/voltaje.ts).
 */
import type * as Phaser from "phaser";
import { bancoTecnico, cargasDe, enBandaT, FUSIBLE, jugadaPilas, R_9V, R_AMP, R_VOLT, sePasaT, type Elem, type EjVoltajeTecnico, type HuecoT, type ResultadoT } from "../../../spike/src/engine/ejercicios";
import type { ZonaView } from "../../../spike/src/protocol";
import { sonar } from "../audio";
import { CSS } from "../paleta";
import { bandasDe, coma, COLORES, ohmios, punto, tornillo, type Mesa, type Vista } from "./dibujo";
import { avisaReves, botonGaveta, cortado, FUNDIDO_FUS, gestoPila, HUECO, pasoMedir, SUBE, textoPuente, pistaPuntas, rota, toqueDial, toquePunta } from "./voltaje";
import "./voltaje.css";
import "./voltajeTecnico.css";

// ------------------------------------------------------------------ datos del boceto (viewBox 336×300)
export const NIV = [
  { nom: "FOCO CON FICHA", sub: "La ficha del foco no dice su voltaje: calcúlalo y dáselo.", tray: ["foco", "fus"],
    pistas: ["Voltaje = potencia / corriente: V = P / I.", "P = V · I: potencia = voltaje × corriente. Antes de dividir, pasa los mA a amperios (250 mA = 0,25 A).", "La escala de la fuente es aproximada: comprueba el voltaje con el multímetro."] },
  { nom: "PILA GASTADA", sub: "Una pila está gastada. Encuéntrala midiendo y cámbiala.", tray: ["pila", "falsa", "foco", "fus"],
    pistas: ["Sin carga (el foco, que consume corriente), una pila gastada marca casi 1,5 V: parece buena.", "Mide cada pila con el foco encendido (una punta a cada lado de la pila): la gastada marca mucho menos.", "Saca la pila gastada y pon una nueva."] },
  { nom: "DIVISOR CON RESISTENCIAS", sub: "Elige R1 y R2 para que el módulo reciba sus 3 V.", tray: ["r0", "r1", "r2", "r3", "r4", "modulo", "fus"],
    pistas: ["Sin carga, sale la parte de los 9 V proporcional a R2: vale la proporción, no el valor. Más ohmios en R2, más voltaje.", "Si R2 es el doble de R1, sin carga llegan 2/3 de los 9 V. El módulo, en paralelo con R2, baja bastante la salida.", "Con resistencias de miles de ohmios casi no pasa corriente y el módulo se apaga: prueba con cientos."] },
];
const DIAG: Record<string, string | ((niv: number, nombre: string) => string)> = {
  // tono de compañero de taller: lo que se ve + qué probar, sin decir el valor
  fusible: "En mA, las puntas a los dos lados de una pieza hacen un corto: pasó demasiada corriente y el fusible se fundió para salvar al multímetro. Saca las puntas y ponle uno nuevo.",
  negativo: "El multímetro marca con un «−» delante: las puntas están al revés. ¿Y si cambias la roja por la negra? La roja va hacia el +.",
  fundido: (niv, nombre) => `Huele a quemado: al ${nombre} le llegó más voltaje del que pide: brilló de más, se calentó y se ${niv < 2 ? "fundió" : "quemó"}. Baja el voltaje y ponle uno nuevo de la gaveta.`,
  brillante: "Brilla de más y se calienta: parece que le llega más voltaje del que pide. Baja un poco antes de que se queme.",
  tenue: (niv) => `Brilla poco: le llega menos voltaje del que pide. ${niv === 1 ? "¿Alguna pila da de menos? Mídelas una por una con el foco encendido." : "La salida es el voltaje de R2: ¿qué resistencia cambiarías para subirlo?"}`,
  abierto: "No pasa corriente: el circuito está abierto en algún punto. ¿Está puesto el puente amarillo, o el multímetro en mA en su lugar?",
  vSerie: "En DCV el multímetro casi no deja pasar corriente: puesto en el lugar del puente, corta el circuito y el foco se apaga. Para medir una corriente, ella tiene que poder pasar por el multímetro.",
  hueco: HUECO,
  reves: "Esto no es la pila gastada: una pila quedó al revés (tocarla la gira) y resta. Ponle el + a la izquierda, como las demás.",
  faltaR: "Parece que no llega energía al módulo: hay un lugar vacío. El divisor necesita las dos, R1 y R2.",
  carga: "Sin el módulo, estas resistencias darían lo justo; con él, el voltaje baja. ¿Y con otras más pequeñas, en la misma proporción?",
  // nivel 1 (fuente): la pista sale de V/V_nominal del foco, no del dibujo, y no dice el valor de la ficha
  vBajo: "El foco apenas brilla: le llega bastante menos voltaje del que pide. Revisa la cuenta V = P / I.",
  vCasi: "El foco enciende, pero parece que aún le falta un poco. Mide en DCV y ajusta con − y +.",
  vBien: "El foco enciende, pero ¿recibe justo lo que pide? Compruébalo: voltaje en DCV, a sus dos lados; corriente en mA, en lugar del puente.",
  vAlto: "El foco brilla de más y se calienta: le llega más voltaje del que pide. Baja un poco la perilla.",
  aPuente: "Con el puente puesto, casi toda la corriente pasa por él y no por el multímetro. Para medirla, toda la corriente tiene que pasar por el multímetro.",
  // sin diagnóstico de fallo: por qué no llega energía
  cero: "El foco está apagado: la fuente está en 0 V y no le llega energía. Calcula cuánto pide y súbela con la perilla o con − y +.",
  vacio: "Parece que no llega energía al módulo: faltan R1 y R2. Pon dos resistencias de la gaveta en sus lugares.",
};
const ROJO = "#ff5a4e", AZUL = "#4aa3ff", AMAR = "#ffcf3d";
type Snap = [number, number, string, number?];
// Puntos donde se apoyan las puntas: [x, y, nudo, giro de la punta]
const COMUN: Record<string, Snap> = { P1: [150, 140, "p"], P2: [210, 140, "x"], F1: [262, 160, "x", -135], F2: [262, 224, "g"] };
const RY = 50, RX = [203, 97]; // fila de R1 (derecha, a +) y R2 (izquierda, a −) en el nivel 3
const SNAPS: Record<string, Snap>[] = [
  { ...COMUN, "S+": [150, 72, "p"], "S-": [316, 72, "g"] },
  { ...COMUN, "S+": [116, 74, "p"], C1: [166, 74, "c1"], C2: [216, 74, "c2"], C3: [266, 74, "c3"], "S-": [316, 74, "g"] },
  { ...COMUN, "R+": [256, RY, "b9"], SAL: [150, RY, "p"], "R-": [44, RY, "g"], "S-": [316, 90, "g"] },
];
type Modo = "off" | "V" | "A";
const ROTULO: Record<Modo, [number, number]> = { V: [24, 209], off: [53, 198], A: [83, 209] }; // centro de los rótulos DCV · OFF · mA del dial
const PARK = { r: [124, 268], k: [176, 268] }, JACK = { r: [74, 272], k: [32, 272] }, DIAL = [53, 226] as const;
const KNOB: ([number, number, number] | null)[] = [[56, 50, 42], null, null];
const BOTON = [160, 224], BOTON_Y = 24, BOTON_L = 56; // − y + de 0,1 V (56×56 dibujados y de toque, boceto táctil B1; mantener pulsado repite) junto a la perilla: con el dedo, ±5 % son ~3 px de arco
const PNG = {
  foco: (e: string) => `arte/piezas/foco/foco_${e}.png`,
  led: (e: string) => `arte/piezas/led/led_rojo_${e}.png`,
  bat9: "arte/herramientas/bateria_9v.png",
};
const HUMO = [0, 1, 2].map((k) => `arte/fallos/humo_negro_${k}.png`);
const humoSvg = (x: number, y: number) => [0, 1, 2].map((k) => `<image href="${HUMO[k]}" x="${x - 14 + k * 8}" y="${y - 14 - k * 8}" width="24" height="24" opacity=".85"/>`).join("");
const T = (x: number | string, y: number | string, s: string | number, c: string, z = 10, a = "middle") => `<text x="${x}" y="${y}" text-anchor="${a}" font-size="${z}" fill="${c}">${s}</text>`;
const cifra = (n: number) => String(+n.toFixed(2)).replace(".", ","); // 0,75 · 1,14 · 6
// resistencias: colores, bandas y cuerpo de retos/dibujo.ts (cifra · cifra · ceros + dorada ±5 %)
const POR = ["×1", "×10", "×100", "×1 k", "×10 k", "×100 k", "×1 M", "×10 M", "×100 M", "×1 G"];
const resistencia = (b: number[], ancho: number, alto: number) => [...b.map((c, k) => [COLORES[c]![1], k] as const), ["#d4a017", 3.4] as const].map(([c, k]) => `<rect x="${-ancho / 2 + ancho * (0.17 + k * 0.18)}" y="${-alto / 2}" width="${ancho * 0.11}" height="${alto}" fill="${c}"/>`).join("");
const cuerpoR = (x: number, y: number, dentro: string) => `<path d="M${x - 34} ${y}h68" stroke="#9a9a9a" stroke-width="4"/><rect x="${x - 23}" y="${y - 11}" width="46" height="22" rx="9" fill="url(#barro)" stroke="#6d5433"/><g transform="translate(${x} ${y})">${dentro}</g>`;

// ------------------------------------------------------------------ estado y cuentas puras (test/voltajeTecnico.test.ts)
type Punta = "r" | "k";
export interface Estado {
  nivel: number; vraw: number; vset: number; slots: HuecoT[]; rr: (number | null)[]; puente: boolean; quemada: boolean;
  modo: Modo; fusOk: boolean; sonda: Record<Punta, string | null>; calor: number; fV: string | null; fI: string | null; lecV: number; lecI: number;
  pop: number; toco: boolean; avisoRev?: string; nRev?: number; vCal?: number; tCorto?: number;
}
/** El banco como lo encuentra el jugador: fuente a 0, las pilas sorteadas (la gastada entre ellas) y la gaveta sin poner. */
export const nuevoEstado = (e: EjVoltajeTecnico): Estado => ({ nivel: e.nivel, vraw: 0, vset: 0,
  slots: [0, 1, 2, 3].map((k): HuecoT => (e.n2.pilas.includes(k) ? { t: "pila", s: 1 } : { t: "falsa" })), rr: [null, null], puente: true, quemada: false,
  modo: "off", fusOk: true, sonda: { r: null, k: null }, calor: 0, fV: null, fI: null, lecV: 0, lecI: 0, pop: -Infinity, toco: false });
const nodo = (E: Estado, id: string | null) => (id ? SNAPS[E.nivel]![id]![2] : null);
/** E.rr guarda el cajón (0-4) de la gaveta. */
const ohm = (e: EjVoltajeTecnico, i: number | null) => (i === null ? null : e.n3.gaveta[i]!);
/** Lo que identifica el montaje: lo medido vale mientras no cambie. */
const clave = (e: EjVoltajeTecnico, E: Estado) => (E.nivel === 0 ? `v${E.vset}` : E.nivel === 1 ? JSON.stringify(E.slots) : E.rr.map((i) => ohm(e, i)).join("|"));

export type Medida = ResultadoT & { lect: number | null };
/** Resuelve el circuito tal como está montado y lo que marca el multímetro. */
export function medicion(e: EjVoltajeTecnico, E: Estado): Medida {
  const rn = nodo(E, E.sonda.r), kn = nodo(E, E.sonda.k);
  const me: Elem | null = E.modo !== "off" && rn && kn && rn !== kn && (E.modo === "V" || E.fusOk) ? { a: rn, b: kn, G: 1 / (E.modo === "V" ? R_VOLT : R_AMP), e: 0 } : null;
  const r = bancoTecnico(E.nivel, e, { ...E, rr: E.rr.map((i) => ohm(e, i)) }, me);
  return { ...r, lect: E.modo === "V" ? (rn && kn ? (r.V[rn] ?? 0) - (r.V[kn] ?? 0) : 0) : E.modo === "A" ? (E.fusOk ? r.iMe * 1000 : 0) : null };
}
/** La jugada que describe el montaje para el árbitro; null si no la hay (hueco en el portapilas, falta una resistencia). */
export function jugadaTecnico(e: EjVoltajeTecnico, E: Estado): string | null {
  if (E.nivel === 0) return `v:${E.vset}`;
  if (E.nivel === 1) return jugadaPilas(E.slots);
  return E.rr.includes(null) ? null : `d:${ohm(e, E.rr[0]!)},${ohm(e, E.rr[1]!)}`;
}
export function estCarga(e: EjVoltajeTecnico, E: Estado, r: ResultadoT) {
  const c = cargasDe(e)[E.nivel]!;
  if (E.quemada) return c.tipo === "foco" ? "fundido" : "quemado";
  const q = c.tipo === "foco" ? r.vL / c.vnom : r.iL / c.inom; // foco: por voltaje; módulo LED: por corriente
  return c.tipo === "foco" ? (q > 1.1 ? "brillante" : q >= 0.85 ? "encendido" : q >= 0.2 ? "tenue" : "apagado") : (q > 1.45 ? "brillante" : q >= 0.6 ? "encendido" : q >= 0.03 ? "tenue" : "apagado");
}
/** Lo que está mal ahora (clave de DIAG) o null. */
export function diagnostico(e: EjVoltajeTecnico, E: Estado, r: Medida): string | null {
  const est = estCarga(e, E, r), lect = r.lect ?? 0;
  if (E.modo === "A" && !E.fusOk) return "fusible";
  if (E.quemada) return "fundido"; // una pieza quemada va antes que cualquier otro diagnóstico: la pista habla de eso
  if (E.nivel === 1 && E.slots.some((s) => !s)) return "hueco"; // antes que «negativo»: el hueco explica la lectura (p. ej. −3,00 V)
  if (E.nivel === 1 && E.slots.some((s) => s?.t === "pila" && s.s < 0)) return "reves"; // antes que «negativo»: la pila girada explica el «−» (prueba 15-dic: −1,65 V)
  if ((E.modo === "V" && lect < -0.05) || (E.modo === "A" && lect < -0.5)) return "negativo";
  if (E.nivel === 2 && E.rr.some((i) => i !== null) && E.rr.includes(null)) return "faltaR";
  const par = [nodo(E, E.sonda.r), nodo(E, E.sonda.k)].sort().join();
  if (E.modo === "V" && !E.puente && par === "p,x") return "vSerie";
  if (E.modo === "A" && E.puente && par === "p,x") return "aPuente"; // marcar ~1/10 de la corriente es correcto: el puente se lleva casi toda la corriente
  const c = cargasDe(e)[E.nivel]!;
  if (E.nivel === 0 && r.vL > 0.05) { const q = r.vL / c.vnom; return enBandaT(c, r.vL) ? (medido(e, E) ? null : "vBien") : q > 1 ? "vAlto" : q >= 0.85 ? "vCasi" : "vBajo"; }
  if (est === "brillante") return "brillante";
  if (est === "tenue" || (E.nivel === 2 && est === "apagado" && !E.rr.includes(null))) { // el divisor sin carga daría 3 V: la carga lo baja
    const [a, b] = E.rr.map((i) => ohm(e, i)), sin = E.nivel === 2 && a && b ? 9 * b / (a + b + R_9V) : 0;
    return sin >= 2.7 && sin <= 3.3 ? "carga" : "tenue";
  }
  const da = E.nivel === 0 ? E.vset >= 1 : E.nivel === 1 ? E.slots.some(Boolean) : E.rr.some((i) => i !== null);
  if (est === "apagado" && da) return "abierto";
  return null;
}
/** Marca el voltaje o la corriente de la carga si la lectura de ahora los comprueba; devuelve qué marcó. */
export function verifica(e: EjVoltajeTecnico, E: Estado, r: Medida): "V" | "A" | null {
  const k = clave(e, E), lect = r.lect ?? 0;
  const vale = enBandaT(cargasDe(e)[E.nivel]!, lect) && (E.nivel < 2 || !E.rr.includes(null)); // el borde de la ficha es el borde del visto bueno; nivel 3: con R1 y R2 puestas
  // voltaje: en DCV, con lo que marca = lo que recibe la carga (puntas en paralelo con ella) y dentro de lo que pide
  if (E.modo === "V" && !E.quemada && vale && Math.abs(lect - r.vL) < 0.02 && E.fV !== k) { E.fV = k; E.lecV = lect; return "V"; }
  // corriente: en mA, con lo que marca = lo que pasa por la carga (multímetro en serie) y, con el multímetro puesto, la carga aún en su ficha: así los mA marcados son los que pide
  if (E.modo === "A" && E.fusOk && !E.quemada && lect > 0.5 && Math.abs(lect - r.iL * 1000) < 0.3 && enBandaT(cargasDe(e)[E.nivel]!, r.vL) && E.fI !== k) { E.fI = k; E.lecI = lect; return "A"; }
  return null;
}
export const medido = (e: EjVoltajeTecnico, E: Estado) => !E.quemada && E.fV === clave(e, E) && E.fI === clave(e, E);
/** Una vuelta de perilla (solo la fuente del nivel 1): `d` en fracción de la vuelta útil. Devuelve si pasó una marca (para el clic). */
export function girar(E: Estado, d: number): boolean {
  if (E.nivel !== 0) return false;
  const v0 = E.vset; E.vraw = Math.max(0, Math.min(12, E.vraw + d * 12)); E.vset = Math.round(E.vraw * 10) / 10;
  return Math.floor(v0) !== Math.floor(E.vset);
}
/** Ángulo de la aguja de la perilla (grados, 0 = arriba): sale de `vset`, el voltaje que da la fuente, para que aguja y multímetro digan lo mismo. */
export const aguja = (E: Estado) => -135 + E.vset / 12 * 270;
/** Lo que se rompe en este cuadro (`dt` s), o null. Pone fusOk / quemada. */
export function danos(e: EjVoltajeTecnico, E: Estado, r: ResultadoT, dt: number): "fusible" | "fundido" | null {
  // mA en paralelo funde el fusible solo si queda así 1,5 s: al mover las puntas una por vez el paso intermedio no cuenta
  E.tCorto = E.modo === "A" && E.fusOk && Math.abs(r.iMe) > FUSIBLE ? (E.tCorto ?? 0) + dt : 0;
  if (E.tCorto > 1.5) { E.fusOk = false; E.tCorto = 0; return "fusible"; }
  // el reloj del calor vuelve a cero si cambia la perilla: girar rápido no funde de camino, sí quedarse 0,5 s por encima
  const c = cargasDe(e)[E.nivel]!, pasa = !E.quemada && sePasaT(c, r);
  E.calor = pasa ? (E.vCal === E.vset ? E.calor + dt : dt) : 0; E.vCal = E.vset;
  if (E.calor > (c.tipo === "foco" ? 0.5 : 0.4)) { E.quemada = true; E.calor = 0; E.fV = E.fI = null; return "fundido"; }
  return null;
}

// ------------------------------------------------------------------ vista
export function voltajeTecnico(raiz: HTMLElement, z: ZonaView, mesa: Mesa, _escena: Phaser.Scene): Vista {
  const ej = z.reto as EjVoltajeTecnico, niv = ej.nivel, CAR = cargasDe(ej), carga = CAR[niv]!, E = nuevoEstado(ej);
  let R = medicion(ej, E), ultimo: string | null = null, bienDesde = 0, hecho = false, paso = 0, avisoPuente = false, sobre = false;
  let gesto: { tipo: string; id: number; x0: number; y0: number; x: number; y: number; c?: Punta; dx?: number; dy?: number; k?: number; a?: number; t0: number; mov?: boolean; prev?: string | null } | null = null;
  const texto = (k: string | null) => { const d = k ? DIAG[k] : undefined; return typeof d === "function" ? d(niv, carga.nombre) : d; };
  const cartel = (titulo: string, detalle: string) => { mesa.cerrarPistas?.(); mesa.cartel(titulo, detalle); }; // el de fallo queda fijo hasta tocarlo; la pista abierta era de antes y se cierra: no se enciman
  const marcaPista = (k: string | null) => { if (!k || k === "vBien" || ultimo === k || !E.toco) return; ultimo = k; mesa.pistaNueva(); }; // vBien: el punto rojo delataría que ya está bien
  const ohmDe = (i: number | null) => ohm(ej, i);

  raiz.innerHTML = `<section class="vt vtt"><svg class="escena" viewBox="0 0 336 300" tabindex="0" aria-label="Banco de pruebas: flechas giran la perilla; V, O y A ponen el dial del multímetro en DCV, OFF o mA; P quita o pone el puente">
    <pattern id="vttAgujeros" width="12" height="12" patternUnits="userSpaceOnUse"><rect x="5" y="5" width="2" height="2" fill="#262f55"/></pattern>
    <rect x="0" y="0" width="336" height="300" rx="10" fill="#1b2140"/><rect x="0" y="96" width="336" height="204" rx="10" fill="#0e1120"/><rect x="0" y="96" width="336" height="204" rx="10" fill="url(#vttAgujeros)"/>
    <g></g></svg>
    <div class="bandeja${niv === 2 ? " res" : ""}" aria-label="${niv === 2 ? "Gaveta de resistencias" : "Repuestos"}"></div></section>`;
  const svg = raiz.querySelector<SVGSVGElement>("svg.escena")!, cir = svg.querySelector("g")!;
  /** El fallo se siente (boceto gráfico 17-dic, M5): destello y sacudida de 2 px en CSS (voltajeTecnico.css); solo pintura. */
  const golpe = () => { svg.classList.remove("golpe"); void svg.getBoundingClientRect(); svg.classList.add("golpe"); };

  // ---------------------------------------------------------------- dibujo
  const tramo = (d: string, c: string, f: boolean, t: number) => `<path class="cond" d="${d}" stroke="#05070f" stroke-opacity=".6" stroke-width="7"/><path class="cond" d="${d}" stroke="${c}" stroke-width="4.5"/>` + (f ? `<path class="corre" d="${d}" stroke-dashoffset="${(-(t / 32) % 14).toFixed(1)}"/>` : "");
  const hoyo = (x: number, y: number) => `<circle class="agujero" cx="${x}" cy="${y}" r="4.5"/>`;
  // la aguja llega hasta las marcas y tiene punta: corta y sin punta se leía al revés (en 0 V parecía marcar 3–4 V)
  const perillaSvg = (cx: number, cy: number, r: number, ang: number, marcas: string) => `${marcas}<circle cx="${cx}" cy="${cy}" r="${r}" fill="#6b4a2b" stroke="#111" stroke-width="4"/>
    <g transform="rotate(${ang.toFixed(1)} ${cx} ${cy})"><circle cx="${cx}" cy="${cy}" r="${r - 7}" fill="#8b6238" stroke="#4a3118" stroke-width="3"/><path d="M${cx} ${cy - 3}V${cy - r - 1}" stroke="${CSS.ambar}" stroke-width="4"/><path d="M${cx - 4} ${cy - r + 5}L${cx} ${cy - r - 3}L${cx + 4} ${cy - r + 5}Z" fill="#ffd23f"/><circle cx="${cx}" cy="${cy}" r="3" fill="#4a3118"/></g>`;
  const marca = (cx: number, cy: number, r1: number, r2: number, f: number, w = 2) => { const a = (-135 + f * 270) * Math.PI / 180, s = Math.sin(a), c = Math.cos(a); return `<path d="M${(cx + r1 * s).toFixed(1)} ${(cy - r1 * c).toFixed(1)}L${(cx + r2 * s).toFixed(1)} ${(cy - r2 * c).toFixed(1)}" stroke="#cfe8ff" stroke-width="${w}"/>`; };
  function fuenteSvg() {
    let m = "";
    for (let v = 0; v <= 12; v++) m += marca(56, 50, 29, v % 3 ? 32 : 34, v / 12, v % 3 ? 1.5 : 2.5);
    for (const v of [0, 3, 6, 9, 12]) { const a = (-135 + v / 12 * 270) * Math.PI / 180; m += T((56 + 41 * Math.sin(a)).toFixed(1), (50 - 41 * Math.cos(a) + 3).toFixed(1), v, "#cfe8ff", 9); }
    return `<rect x="6" y="4" width="324" height="84" fill="#4b5563" stroke="#111827" stroke-width="3"/><rect x="9" y="7" width="318" height="3" fill="#7b8794"/>
      ${T(108, 17, "FUENTE DC · 0 A 12 V", CSS.ambar, 11, "start")}${T(248, 17, "sin pantalla", "#a6aec9", 8, "start")}${tornillo(322, 14)}${tornillo(322, 80)}
      ${perillaSvg(56, 50, 26, aguja(E), m)}${["−", "+"].map((s, k) => `<rect x="${BOTON[k]}" y="${BOTON_Y}" width="${BOTON_L}" height="${BOTON_L}" rx="4" fill="#2b3350" stroke="#111827" stroke-width="2"/>${T(BOTON[k]! + BOTON_L / 2, BOTON_Y + 37, s, "#ffd23f", 28)}`).join("")}
      <circle cx="150" cy="72" r="7" fill="#c2332b" stroke="#cfd6df" stroke-width="2"/><circle cx="316" cy="72" r="7" fill="#111" stroke="#cfd6df" stroke-width="2"/>
      ${T(150, 60, "+", "#ff8a8a", 13)}${T(316, 60, "−", "#cfe8ff", 13)}${T(306, 87, "SALIDA", "#cfe8ff", 9, "end")}`;
  }
  function pilaSvg(x0: number, s: Exclude<HuecoT, null>) { // AA dentro del lugar x0..x0+50; el borne + es el botón. La gastada se ve igual que las nuevas.
    if (s.t === "falsa") return `<rect x="${x0 + 6}" y="32" width="38" height="24" rx="4" fill="url(#metal)" stroke="#05070f" stroke-width="1.5"/>${T(x0 + 25, 48, "0 V", "#3a3f55", 9)}`;
    const izq = s.s > 0, bx = izq ? x0 + 3 : x0 + 43;
    return `<rect x="${bx}" y="39" width="5" height="10" fill="url(#metal)" stroke="#05070f"/><rect x="${x0 + 7}" y="32" width="36" height="24" rx="3" fill="#2c8a3a" stroke="#14301c" stroke-width="1.5"/>
      <rect x="${izq ? x0 + 7 : x0 + 31}" y="32" width="12" height="24" fill="#d9f2a8" opacity=".9"/>${T(izq ? x0 + 13 : x0 + 37, 48, "+", "#14301c", 12)}${T(izq ? x0 + 31 : x0 + 19, 48, "1,5", "#fff", 8)}`;
  }
  function portapilasSvg() {
    const lleva = gesto?.tipo === "pila" && gesto.mov ? gesto.k! : -1; let fin = "";
    let h = `${T(58, 40, "PORTAPILAS", "#cfe8ff", 9)}${T(58, 54, "4 × AA", "#a6aec9", 9)}<rect x="112" y="22" width="208" height="44" rx="4" fill="#1d1f27" stroke="#05070f" stroke-width="2"/>`;
    E.slots.forEach((s, k) => {
      const x0 = 116 + 50 * k;
      h += `<rect x="${x0}" y="26" width="50" height="36" fill="#2a2f45" stroke="#05070f"/><rect x="${x0 + 1}" y="36" width="2" height="16" fill="#c0c7d1"/>
        <path d="M${x0 + 47} 34l-3 3 3 3-3 3 3 3-3 3 3 3" fill="none" stroke="#c0c7d1" stroke-width="1.5"/>`; // contacto plano (+) a la izquierda y resorte (−) a la derecha
      if (s && k !== lleva) h += `<g>${pilaSvg(x0, s)}</g>`;
    });
    if (lleva >= 0) fin = `<g transform="translate(${(gesto!.x - 141 - 50 * lleva).toFixed(1)} ${(gesto!.y - 44).toFixed(1)})">${pilaSvg(116 + 50 * lleva, E.slots[lleva]!)}</g>`; // la pila sigue al dedo
    return h + [166, 216, 266].map((x) => `<circle cx="${x}" cy="67" r="3" fill="#c0c7d1"/>`).join("") + `<circle cx="116" cy="66" r="4" fill="#c2332b"/><circle cx="316" cy="66" r="4" fill="#111" stroke="#cfd6df"/>` + fin;
  }
  // el + ya lo marca la fila de resistencias; «+9 V» taparía el cable rojo
  const bateriaSvg = () => `<image href="${PNG.bat9}" x="268" y="2" width="44" height="64"/><path d="M280 66V70M300 66V70" stroke="#05070f" stroke-width="3"/>${T(308, 80, "−", "#cfe8ff", 11)}`;
  function divisorSvg(f: boolean, t: number) { // fila − · R2 · salida · R1 · +; cada lugar vacío es un hueco
    let h = tramo(`M280 68V88H256V${RY}`, ROJO, f, t) + tramo("M300 68V84H316V256H262V224", AZUL, f, t) + tramo(`M44 ${RY}V100H104V256H262`, AZUL, f, t) + tramo(`M150 ${RY}V140`, AMAR, f, t)
      + tramo(`M44 ${RY}H63M131 ${RY}H169M237 ${RY}H256`, AMAR, f, t) + bateriaSvg();
    ["R1", "R2"].forEach((nom, k) => {
      const x = RX[k]!, i = E.rr[k]!;
      h += T(x, RY - 18, nom, "#cfe8ff", 10);
      h += i === null ? `<rect class="hueco" x="${x - 30}" y="${RY - 13}" width="60" height="26" rx="6"/>` : gesto?.tipo === "res" && gesto.k === k ? "" : cuerpoR(x, RY, resistencia(bandasDe(ohmDe(i)!), 46, 22));
    });
    if (gesto?.tipo === "res") h += cuerpoR(gesto.x, gesto.y, resistencia(bandasDe(ohmDe(E.rr[gesto.k!]!)!), 46, 22));
    return h + T(44, RY - 16, "−", "#cfe8ff", 13) + T(256, RY - 16, "+", "#ff8a8a", 13) + T(150, RY - 18, "SALIDA", "#a6aec9", 8);
  }
  function fichaFilas(): [string, number][] { // lo que dice la ficha de la carga; el número es el cuadro que se marca al medir (0 voltaje, 1 corriente)
    if (niv === 0) return [[`${cifra(carga.vnom * carga.inom)} W`, -1], [`${Math.round(carga.inom * 1000)} mA`, 1], ["V = ? ±5%", 0]];
    if (niv === 1) return [[`${coma(carga.vnom, 1)} V ±0,3`, 0], [`≈${Math.round(carga.inom * 1000)} mA`, 1]];
    return [["3 V ±0,3", 0], [`≈${coma(carga.inom * 1000, 1)} mA`, 1]];
  }
  function cargaSvg(r: ResultadoT, t: number) {
    const e = estCarga(ej, E, r), x = 262, y = 192;
    let h = `<path d="M${x} 160V171M${x} 213V224" stroke="#c0c7d1" stroke-width="3"/>`;
    const p = carga.tipo === "foco" ? (r.vL / carga.vnom) ** 2 : r.iL / carga.inom; // brillo relativo al nominal
    const halo = E.quemada || p < 0.04 ? 0 : Math.min(1.3, p);
    if (halo) h += `<circle cx="${x}" cy="${y - 4}" r="${(12 + 20 * Math.min(halo, 1.2)).toFixed(1)}" fill="${carga.tipo === "foco" ? "#ffd36b" : "#ff5a4e"}" opacity="${(0.12 + 0.3 * Math.min(halo, 1)).toFixed(2)}"/>`;
    if (carga.tipo === "foco") h += `<rect x="${x - 9}" y="206" width="18" height="9" fill="url(#metal)" stroke="#05070f"/><image href="${PNG.foco(e)}" x="${x - 21}" y="${y - 23}" width="42" height="42"/>`;
    else h += `<rect x="${x - 15}" y="170" width="30" height="44" rx="3" fill="#1f6b3a" stroke="#05070f" stroke-width="1.5"/><image href="${PNG.led(e)}" x="${x - 14}" y="171" width="28" height="28"/>
      <rect x="${x - 7}" y="202" width="14" height="6" rx="2" fill="url(#barro)" stroke="#6d5433"/>`;
    if (e === "brillante") { const d = (t / 120) % 6; h += `<path d="M${x - 16} ${y - 18 - d}q4-5 0-10M${x + 16} ${y - 18 - d}q4-5 0-10" fill="none" stroke="#ff9b3d" stroke-width="2" opacity="${(1 - d / 8).toFixed(2)}"/>`; }
    if (E.quemada) h += humoSvg(x, y - 24);
    // ficha: los datos de la pieza; el cuadro se marca cuando lo mides
    const k = clave(ej, E), ok = [E.fV === k, E.fI === k], filas = fichaFilas();
    h += `<g transform="translate(158 ${filas.length > 2 ? 166 : 174})"><rect width="77" height="${6 + 15 * filas.length}" rx="3" fill="#f3efe2" stroke="#05070f"/>${filas.map(([s, b], i) => T(5, 15 + 15 * i, s, "#14182b", 9, "start") + (b < 0 ? "" : `<rect x="62" y="${5 + 15 * i}" width="11" height="11" fill="${ok[b] ? "#4ec96f" : "#fff"}" stroke="#14182b" stroke-width="1.2"/>` + (ok[b] ? `<path d="M64 ${11 + 15 * i}l3 3 5-6" fill="none" stroke="#fff" stroke-width="2"/>` : ""))).join("")}</g>`;
    return h;
  }
  function multimetroSvg(r: Medida, t: number) {
    const ang = { off: 0, V: -50, A: 50 }[E.modo], on = E.modo !== "off", lect = r.lect ?? 0;
    const txt = !on ? "" : E.modo === "V" ? coma(lect, 2) : coma(lect, 1), unidad = E.modo === "V" ? "V" : E.modo === "A" ? "mA" : "";
    const lab = (x: number, y: number, s: string, m: Modo) => T(x, y, s, E.modo === m ? CSS.ambar : "#c9d0e6", 8);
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
    const r = R, flujo = Math.abs(r.iL) > 0.0005 || Math.abs(r.iMe) > 0.0005, f = (flujo && !E.quemada) || (E.modo === "A" && Math.abs(r.iMe) > 0.0005);
    let h = cableSonda("r") + cableSonda("k");
    if (niv === 0) h += tramo("M150 72V140", ROJO, f, t) + tramo("M262 224V256H316V72", AZUL, f, t) + fuenteSvg();
    if (niv === 1) h += tramo("M116 66V140H150", ROJO, f, t) + tramo("M262 224V256H316V66", AZUL, f, t) + portapilasSvg();
    if (niv === 2) h += divisorSvg(f, t);
    h += tramo("M210 140H262V160", AMAR, (f && E.puente) || (flujo && !E.puente), t) + hoyo(150, 140) + hoyo(210, 140);
    h += E.puente ? `<path class="cond" d="M150 140Q180 114 210 140" stroke="#05070f" stroke-opacity=".6" stroke-width="7"/><path class="cond" d="M150 140Q180 114 210 140" stroke="#ffcf3d" stroke-width="4.5"/>${T(180, 118, "PUENTE", "#a6aec9", 8)}`
      : `<rect class="hueco" x="142" y="126" width="76" height="26" rx="6"/>${T(180, 120, "ABIERTO", "#ff8a8a", 8)}`;
    const aro = gesto?.tipo === "sonda" && gesto.mov ? destinoSonda(gesto.x, gesto.y, gesto.c!) : null; // el dedo tapa: un aro donde caerá la punta
    h += cargaSvg(r, t) + multimetroSvg(r, t) + (aro ? `<circle class="diana" cx="${SNAPS[niv]![aro]![0]}" cy="${SNAPS[niv]![aro]![1]}" r="22"/>` : "") + sondaSvg("r") + sondaSvg("k");
    cir.innerHTML = h;
    for (const b of raiz.querySelectorAll<HTMLButtonElement>(".bandeja button")) {
      const tp = b.dataset.t!, cajon = /^r\d$/.test(tp) ? +tp[1]! : null;
      if (cajon !== null) { b.classList.toggle("no", E.rr.includes(cajon) || hecho); continue; } // la que está puesta no está en la gaveta
      const sirve = tp === "fus" ? !E.fusOk : tp === "foco" || tp === "modulo" ? E.quemada : E.slots.some((s) => !s);
      b.classList.toggle("no", !sirve || hecho);
      if (tp !== "pila" && tp !== "falsa") b.hidden = !sirve || hecho; // los repuestos solo salen cuando algo se dañó; pilas y resistencias hacen falta para armar
    }
    bandeja.classList.toggle("vacia", !bandeja.querySelector("button:not([hidden])"));
  }

  // ---------------------------------------------------------------- reglas: daños, diagnóstico, verificación
  const mandar = () => { const j = jugadaTecnico(ej, E); if (j) mesa.probar(j); };
  function fisica(r: Medida, dt: number, t: number) {
    const d = danos(ej, E, r, dt);
    if (d === "fusible") { E.pop = t; golpe(); sonar("fusible"); navigator.vibrate?.(120); ultimo = null; marcaPista("fusible"); cartel("FUSIBLE FUNDIDO", FUNDIDO_FUS); mesa.fallo("fusible", true); return true; }
    if (d === "fundido") { sobre = true; golpe(); sonar("quemada"); navigator.vibrate?.(180); ultimo = null; marcaPista("fundido"); cartel(niv < 2 ? "¡SE FUNDIÓ!" : "¡SE QUEMÓ!", texto("fundido")!); mesa.fallo("fundido", true); return true; }
    return false;
  }
  function comprueba(r: Medida, t: number) {
    if (verifica(ej, E, r)) sonar("beep");
    const k = clave(ej, E), enPuente = diagnostico(ej, E, r) === "aPuente";
    if (enPuente && !avisoPuente) cartel("MIDE EL PUENTE", textoPuente(carga.nombre)); // explica los ~1,5 mA
    avisoPuente = enPuente;
    if (niv === 1 && E.modo === "V" && !E.slots.includes(null) && E.slots.some((s) => s?.t === "pila" && s.s < 0) && E.avisoRev !== k) { // midió toda la fila (o el foco) y marca poco
      const par = [nodo(E, E.sonda.r), nodo(E, E.sonda.k)].sort().join(), n = E.slots.filter((s) => s?.t === "pila").length;
      if ((par === "g,p" || (par === "g,x" && E.puente)) && Math.abs(r.lect ?? 0) < n * 1.5 - 1 && avisaReves(E, k, E.slots.filter((s) => s?.t === "pila" && s.s < 0).length)) { cartel("MIDE POCO", "Una pila empuja al revés y se calienta."); mesa.fallo("reves"); }
    }
    if (medido(ej, E)) { bienDesde ||= t; if (t - bienDesde > 700) { hecho = true; sonar("correcto"); mandar(); } } else bienDesde = 0;
  }

  // ---------------------------------------------------------------- gestos de la escena
  const dist = (p: { x: number; y: number }, x: number, y: number) => Math.hypot(p.x - x, p.y - y);
  const angulo = (p: DOMPoint, k: [number, number, number]) => Math.atan2(p.x - k[0], k[1] - p.y) * 180 / Math.PI;
  const gira = (d: number) => { if (girar(E, d)) sonar("paso"); };
  const lugarR = (p: { x: number; y: number }) => [0, 1].find((k) => Math.abs(p.x - RX[k]!) < 40 && Math.abs(p.y - RY) < 30); // R1 o R2 bajo el dedo
  /** Punto donde se apoyaría la punta `c` soltada en (x, y): el más cercano que no ocupe la otra, o null (vuelve a su sitio). */
  function destinoSonda(x: number, y: number, c: Punta): string | null {
    const enPila = niv === 1 && y > 18 && y < 74; // sobre el portapilas: al contacto más cercano, para medir pila por pila
    const enCarga = Math.abs(x - 262) < 26 && y > 156 && y < 228; // sobre el foco o el módulo: a la pata más cercana (F1 arriba, F2 abajo; distan 64)
    const otra = E.sonda[c === "r" ? "k" : "r"], [id, d] = Object.entries(SNAPS[niv]!).filter(([i]) => i !== otra).map(([i, q]) => [i, Math.hypot(q[0] - x, enPila && q[1] < 100 ? 0 : q[1] - y)] as const).sort((a, b) => a[1] - b[1])[0] ?? [];
    return d !== undefined && d < (enCarga ? 72 : 28) ? id! : null;
  }
  svg.addEventListener("pointerdown", (ev) => {
    if (hecho || gesto) return;
    const p = punto(svg, ev), sube = ev.pointerType === "mouse" ? 0 : SUBE; E.toco = true;
    const toma = (g: Partial<NonNullable<typeof gesto>> & { tipo: string }) => { ev.preventDefault(); svg.setPointerCapture(ev.pointerId); gesto = { x: p.x, y: p.y, ...g, id: ev.pointerId, x0: p.x, y0: p.y, t0: ev.timeStamp }; };
    // la punta más cercana, con margen de dedo a lo largo del mango; más allá del metal (donde están las pilas) no se agarra (prueba 15-dic)
    const [c, dP] = (["r", "k"] as const).map((c) => [c, toquePunta(posSonda(c), 30, p, 17)] as const).sort((a, b) => a[1] - b[1])[0]!; // 17: las pilas acaban 18 por encima de la punta
    if (dP < 26) { const q = posSonda(c), prev = E.sonda[c]; E.sonda[c] = null; return toma({ tipo: "sonda", c, prev, dx: sube ? 0 : q.x - p.x, dy: sube ? -sube : q.y - p.y, x: q.x, y: q.y }); } // la punta en la mano no toca nada; con el dedo va por encima de la yema
    const m = toqueDial(p, ROTULO, DIAL, 24); // dial rotativo DCV · OFF · mA: la rueda o un rótulo, no todo el lateral
    if (m) { ev.preventDefault(); if (m !== E.modo) { E.modo = m; sonar("clic"); } return; }
    const K = KNOB[niv]; if (K && dist(p, K[0], K[1]) < K[2]) return toma({ tipo: "perilla", a: angulo(p, K) });
    if (niv === 0 && p.y > BOTON_Y && p.y < BOTON_Y + BOTON_L && p.x > BOTON[0]! && p.x < BOTON[1]! + BOTON_L) { const a = p.x < BOTON[1]! - 2 ? -1 : 1; gira(a * 0.1 / 12); sonar("clic"); return toma({ tipo: "boton", a, k: 0 }); } // k: segundos pulsado (repite en `cuadro`)
    if (niv === 2) { const k = lugarR(p); if (k !== undefined && E.rr[k] !== null && Math.abs(p.y - RY) < 22) return toma({ tipo: "res", k, dy: -sube / 2 }); }
    if (niv === 1 && p.y > 18 && p.y < 72) { const k = Math.floor((p.x - 116) / 50); if (k >= 0 && k < 4 && E.slots[k]) return toma({ tipo: "pila", k, dy: -sube * 0.6 }); }
    if (p.x > 142 && p.x < 218 && p.y > 108 && p.y < 156) return toma({ tipo: "puente" });
  });
  svg.addEventListener("pointermove", (ev) => {
    if (!gesto || ev.pointerId !== gesto.id) return;
    const p = punto(svg, ev);
    if (!gesto.mov && dist(p, gesto.x0, gesto.y0) < 10) return; // un toque que tiembla no mueve nada
    gesto.mov = true;
    if (gesto.tipo === "sonda") { gesto.x = Math.max(8, Math.min(330, p.x + gesto.dx!)); gesto.y = Math.max(8, Math.min(292, p.y + gesto.dy!)); }
    if (gesto.tipo === "res" || gesto.tipo === "pila") { gesto.x = p.x; gesto.y = p.y + gesto.dy!; }
    if (gesto.tipo === "perilla") { const a = angulo(p, KNOB[niv]!), d = ((a - gesto.a! + 540) % 360) - 180; gesto.a = a; gira(d / 270); }
  });
  const suelta = (ev: PointerEvent) => {
    if (!gesto || ev.pointerId !== gesto.id) return;
    const g = gesto, p = punto(svg, ev), quieto = dist(p, g.x0, g.y0) < 12; gesto = null;
    if (g.tipo === "sonda") { E.sonda[g.c!] = destinoSonda(g.x, g.y, g.c!); sonar(E.sonda[g.c!] ? "cable" : "clic"); } // la punta se apoya en el punto más cercano (si no lo ocupa la otra); si no, vuelve a su sitio
    if (g.tipo === "res") { // tocarla o soltarla lejos la devuelve a la gaveta; soltarla en el otro lugar las cambia
      const k = quieto ? undefined : lugarR(g), i = E.rr[g.k!]!;
      if (k === undefined) { E.rr[g.k!] = null; sonar("clic"); } else { E.rr[g.k!] = E.rr[k]!; E.rr[k] = i; sonar("cable"); }
    }
    if (g.tipo === "pila") {
      const s = E.slots[g.k!]!, fuera = p.y > 80 || p.y < 10 || Math.floor((p.x - 116) / 50) !== g.k;
      if (gestoPila(dist(p, g.x0, g.y0), fuera) === "saca") { E.slots[g.k!] = null; sonar("clic"); } else if (s.t === "pila") { s.s = s.s > 0 ? -1 : 1; sonar("elegir"); }
    }
    if (g.tipo === "puente" && quieto && ev.timeStamp - g.t0 < 500) { E.puente = !E.puente; sonar(E.puente ? "cable" : "clic"); } // toque deliberado: ni deslizar ni dejar el dedo apoyado
  };
  svg.addEventListener("pointerup", suelta);
  svg.addEventListener("pointercancel", (ev) => { if (!gesto || ev.pointerId !== gesto.id) return; if (gesto.tipo === "sonda") E.sonda[gesto.c!] = gesto.prev ?? null; gesto = null; }); // gesto del sistema: todo queda como estaba
  svg.addEventListener("keydown", (ev) => { // teclado: flechas = perilla, V/O/A = dial, P = puente
    if (hecho) return;
    const d = ({ ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 } as Record<string, number>)[ev.key];
    const m = ({ v: "V", o: "off", a: "A" } as Record<string, Modo>)[ev.key];
    if (d && KNOB[niv]) gira(d * 0.1 / 12); else if (m) E.modo = m; else if (ev.key === "p") E.puente = !E.puente; else return;
    ev.preventDefault(); E.toco = true;
  });

  // ---------------------------------------------------------------- bandeja: repuestos, pilas y la gaveta de resistencias
  const ITEM: Record<string, [string, string, string]> = {
    pila: ["Pila AA", "nueva", `<rect x="-16" y="-9" width="32" height="18" rx="3" fill="#2c8a3a" stroke="#14301c"/><rect x="-16" y="-9" width="10" height="18" fill="#d9f2a8"/><rect x="-20" y="-4" width="4" height="8" fill="#c0c7d1"/><text x="-11" y="5" text-anchor="middle" font-size="11" fill="#14301c">+</text>`],
    falsa: ["Pila puente", "0 V", `<rect x="-16" y="-9" width="32" height="18" rx="3" fill="url(#metal)" stroke="#05070f"/><rect x="-20" y="-4" width="4" height="8" fill="#c0c7d1"/>`],
    foco: ["Foco nuevo", "", `<image href="${PNG.foco("apagado")}" x="-14" y="-16" width="28" height="28"/>`],
    modulo: ["Módulo nuevo", "3 V", `<rect x="-10" y="-14" width="20" height="28" rx="2" fill="#1f6b3a"/><image href="${PNG.led("apagado")}" x="-10" y="-15" width="20" height="20"/>`],
    fus: ["Fusible", "multímetro", `<rect x="-14" y="-6" width="28" height="12" rx="3" fill="#cfe8ff44" stroke="#9aa9bf"/><path d="M-12 0h24" stroke="#c0c7d1"/><rect x="-20" y="-7" width="7" height="14" fill="url(#metal)"/><rect x="13" y="-7" width="7" height="14" fill="url(#metal)"/>`],
  };
  const itemDe = (t: string): [string, string, string] => (/^r\d$/.test(t) ? ["", "", `<g transform="scale(1.3)"><path d="M-30 0h60" stroke="#9a9a9a" stroke-width="3"/><rect x="-20" y="-9" width="40" height="18" rx="8" fill="url(#barro)" stroke="#6d5433"/>${resistencia(bandasDe(ej.n3.gaveta[+t[1]!]!), 40, 18)}</g>`] : ITEM[t]!);
  function usar(t: string, p?: DOMPoint) {
    if (hecho) return;
    E.toco = true;
    if (/^r\d$/.test(t)) { // resistencia: al lugar donde se suelta, o al primero libre (R1 y luego R2)
      const i = +t[1]!; if (E.rr.includes(i)) return;
      let k = p ? lugarR(p) : undefined;
      if (k === undefined && p && p.y < 110) k = p.x < 150 ? 1 : 0; // soltada en la fila pero fuera del hueco: al lado (R2 izquierda, R1 derecha) donde se soltó, no al primero libre
      if (k === undefined) k = E.rr.indexOf(null);
      if (k < 0) { sonar("rechazo"); return cartel("LUGARES LLENOS", "Saca una resistencia para poner otra."); }
      E.rr[k] = i; mesa.sonar("pieza"); return;
    }
    if (t === "pila" || t === "falsa") {
      let k = p && p.y > 10 && p.y < 90 ? Math.floor((p.x - 116) / 50) : E.slots.indexOf(null);
      if (k < 0 || k > 3) k = E.slots.indexOf(null);
      if (k < 0 || E.slots[k]) { sonar("rechazo"); return cartel("PORTAPILAS LLENO", "Saca una pila para poner otra."); }
      E.slots[k] = t === "pila" ? { t, s: 1, nueva: true } : { t }; mesa.sonar("pieza"); return;
    }
    const roto = t === "fus" ? !E.fusOk : E.quemada;
    if (!roto) { sonar("rechazo"); return cartel("NO HACE FALTA", t === "fus" ? "El fusible del multímetro está bien." : `El ${carga.nombre} funciona.`); }
    if (t === "fus" && (E.sonda.r || E.sonda.k)) { sonar("rechazo"); mesa.fallo("puntas"); return cartel("CAMBIAR FUSIBLE", "Saca primero las puntas."); }
    if (t === "fus") E.fusOk = true; else { E.quemada = false; E.calor = 0; E.vraw = E.vset = 0; } // foco nuevo con la fuente a 0 V: si no, la perilla alta lo vuelve a fundir
    mesa.quitarFallo(); // el cartel de la pieza rota (o «saca las puntas») ya quedó atendido
    mesa.sonar("pieza");
  }
  const bandeja = raiz.querySelector(".bandeja")!;
  for (const t of NIV[niv]!.tray) {
    const [nom, det, ico] = itemDe(t), b = document.createElement("button"); b.type = "button"; b.dataset.t = t;
    if (!nom) b.setAttribute("aria-label", `Resistencia del cajón ${+t[1]! + 1}`); // solo se ven sus colores
    // la resistencia de la gaveta recortada al cuerpo: a 360 px las franjas salían de ~3 px y se confundían (sin el valor escrito: leerlo es el reto)
    b.innerHTML = `<svg viewBox="${nom ? "-40 -24 80 48" : "-27 -13 54 26"}" aria-hidden="true">${ico}</svg>${nom}${t === "foco" ? "" : `<small>${det}</small>`}`;
    botonGaveta(b, raiz, svg, (p) => usar(t, p));
    bandeja.append(b);
  }
  pinta(performance.now());

  const MEDIR = `<table class="ref"><tr><th>Medir</th><th>Dial</th><th>Puntas</th></tr><tr><td>Voltaje</td><td>DCV</td><td>A los dos lados de la pieza (en paralelo).</td></tr><tr><td>Corriente</td><td>mA</td><td>Dentro del circuito abierto (en serie).</td></tr></table><p>Roja hacia +, negra hacia −.</p>`;
  const tablaColores = `<div class="tabla" aria-label="Tabla de colores: cifra y multiplicador">${COLORES.map(([n, c], k) => `<button type="button" tabindex="-1"><i style="background:${c}"></i>${n}<span><b>${k}</b><em>${POR[k]}</em></span></button>`).join("")}</div>`;
  const LOGRO = [ // con las cifras de la ficha y las que marcó el multímetro
    () => `${cifra(carga.vnom * carga.inom)} W / ${cifra(carga.inom)} A = ${cifra(carga.vnom)} V. Mediste ${coma(E.lecV, 2)} V a sus lados y ${coma(E.lecI, 1)} mA en serie.`,
    () => `«Carga» es lo que consume corriente, aquí el foco. Sin carga, la pila gastada parecía buena; con el foco, su voltaje cayó. Con pilas nuevas, el foco recibe ${coma(E.lecV, 2)} V.`,
    () => `Con R1 de ${ohmios(ohmDe(E.rr[0]!)!)} y R2 de ${ohmios(ohmDe(E.rr[1]!)!)}, el módulo recibe ${coma(E.lecV, 2)} V con ${coma(E.lecI, 1)} mA. Sin carga, la salida es la parte de los 9 V proporcional a R2 (importa la proporción R1 : R2); el módulo, en paralelo, la baja.`,
  ];

  return {
    cuadro(dt, ahora) {
      if ((paso += dt) < 0.06) return; // como el boceto: el banco se recalcula y se dibuja ~16 veces por segundo
      const d = paso; paso = 0;
      if (gesto?.tipo === "boton" && (gesto.k! += d) > 0.45) gira(gesto.a! * 0.1 / 12); // − o + mantenido: sigue de 0,1 en 0,1 V
      R = medicion(ej, E);
      if (!hecho && fisica(R, d, ahora)) R = medicion(ej, E);
      if (!hecho) { marcaPista(diagnostico(ej, E, R)); comprueba(R, ahora); }
      if (sobre && cortado(E.quemada, R.vL, carga.vnom)) { sobre = false; mesa.accidente?.("corte"); } // adorno: se llevan al astronauta en camilla
      pinta(ahora);
    },
    veredicto(v) {
      if (v !== "correcto" && hecho) { hecho = false; bienDesde = 0; E.fV = E.fI = null; } // el árbitro no lo dio por bueno: a medir otra vez
    },
    pista: (n) => texto(rota(E)) ?? NIV[niv]!.pistas[Math.min(n, 3) - 1]!, // con algo quemado, todas las pistas hablan de eso
    // lo de ahora (el último aviso podía quedar viejo); si nada falla y hay luz, el siguiente paso: medir, sin decir si ya es el valor bueno
    diagnostico: () => {
      if (hecho) return texto(ultimo);
      if (rota(E)) return texto(rota(E)); // el repuesto pendiente, aunque el dial ya no esté en mA
      const k = diagnostico(ej, E, R), on = estCarga(ej, E, R) !== "apagado";
      if (k && k !== "vBien") return texto(k);
      if (!on && niv === 0 && E.vset < 1) return texto("cero"); // nada falla, pero no llega energía: qué falta
      if (!on && niv === 2 && !E.rr.some((i) => i !== null)) return texto("vacio");
      return pistaPuntas(E.modo, E.sonda.r, E.sonda.k) ?? (on ? pasoMedir(E.fV === clave(ej, E), E.fI === clave(ej, E), carga.nombre) : null);
    },
    nombre: NIV[niv]!.nom, sub: NIV[niv]!.sub,
    logro: () => ({ titulo: "¡ENCENDIDO!", texto: LOGRO[niv]!() }),
    tabla: niv === 2 ? { titulo: "CÓDIGO DE COLORES", html: `${tablaColores}<p>Cifra · cifra · ceros. Dorada: ±5 %.</p>${MEDIR}` }
      : { titulo: "CÓMO MEDIR", html: `${MEDIR}<p>${niv === 0 ? "V = P / I · 1 A = 1000 mA" : "Pila AA nueva: 1,5 V."}</p>` },
  };
}
