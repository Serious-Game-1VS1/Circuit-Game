/**
 * Mecánica «voltaje» (boceto propuestas/BOCETO-VOLTAJE.html; aspecto: BOCETO-DIVISOR-ENTORNO.html, variante A, dibujado por bancoPx.ts): banco de pruebas con la fuente (nivel 1), el portapilas (nivel 2) o la batería y el
 * potenciómetro (nivel 3), la carga con su letrero y el multímetro con dial DCV · OFF · mA y dos puntas que se arrastran. La física es la del motor
 * (engine/ejercicios/voltaje.ts); aquí se exige medir: con el voltaje y la corriente de la carga medidos y bien, se manda la jugada y juzga el árbitro.
 */
import type * as Phaser from "phaser";
import { CARGAS, circuito, enBanda, FUSIBLE, montajeBase, P_POT, R_AMP, R_VOLT, sePasa, type Destino, type Elem, type EjVoltaje, type Hueco, type Montaje, type Resultado } from "../../../spike/src/engine/ejercicios";
import type { ZonaView } from "../../../spike/src/protocol";
import { sonar } from "../audio";
import * as px from "./bancoPx";
import { coma, punto, quieto, type Mesa, type Vista, REINTENTAR } from "./dibujo";
import { manoSvg, ponTarjeta, primeraVez, toqueSvg } from "./resultado";
import { energia, entorno, trasComedia } from "./entornos";
import "./voltaje.css";

// ------------------------------------------------------------------ datos del boceto (viewBox 336×300 = el doble de la rejilla de bancoPx)
const NIV = [
  { nom: "FUENTE DE BANCO", sub: "Dale al foco los 6 V que pide y comprueba que pasa corriente.", tray: ["foco", "fus"], piz: ["LA FUENTE DA EL VOLTAJE QUE ELIJAS", "> AL FOCO LE TOCAN SUS 6 V: MÍDELOS"],
    pistas: ["La escala de la fuente es aproximada: el voltaje se comprueba con el multímetro.", "Voltaje: dial en DCV y una punta a cada lado del foco.", "Corriente: toca el puente naranja para abrirlo y pon en su lugar el multímetro en mA."] },
  { nom: "PILAS EN SERIE", sub: "Arma con pilas los 4,5 V del foco y comprueba que pasa corriente.", tray: ["pila", "falsa", "foco", "fus"], piz: ["LAS PILAS EN FILA SUMAN SU VOLTAJE", "> AL FOCO LE TOCAN SUS 4,5 V"],
    pistas: ["Cada pila da 1,5 V; en fila, sus voltajes se suman.", "Mide pila por pila: todas deben marcar lo mismo y con el mismo signo.", "Si sobra un lugar, la pila puente conduce sin sumar voltaje."] },
  { nom: "DIVISOR DE VOLTAJE", sub: "Con la batería de 9 V y el potenciómetro, dale al módulo sus 3 V.", tray: ["modulo", "pot", "fus"], piz: ["EL POTENCIÓMETRO REPARTE LOS 9 V", "> AL MÓDULO LE LLEGAN SOLO SUS 3 V"],
    pistas: ["El potenciómetro reparte el voltaje de la batería: nunca da más de 9 V.", "El cursor parte la pista en dos tramos: al módulo le llega lo que cae en el tramo del −. Más ohmios ahí, más voltaje.", "Ajusta midiendo con el módulo conectado: queda en paralelo con ese tramo y hace bajar el voltaje."] },
];
// textos que comparte el Técnico (retos/voltajeTecnico.ts)
export const HUECO = "Hay un lugar vacío: el circuito queda abierto y no pasa corriente; por eso entre los lados del hueco el multímetro marca el voltaje de las otras pilas (con «−» si va al revés).";
export const FUNDIDO_FUS = "Pasó demasiada corriente y el fusible se fundió antes que el multímetro: está para protegerlo. Saca las puntas y ponle uno nuevo de la gaveta.";
export const textoPuente = (carga: string) => `En mA junto al puente, el multímetro mide ese camino, no el ${carga}. El puente se abre tocándolo: así toda la corriente pasa por el multímetro.`;
export const DIAG: Record<string, string | ((niv: number) => string)> = {
  // tono de compañero de taller: lo que se ve + qué probar, sin decir el valor
  fusible: "En mA, las puntas a los dos lados de una pieza hacen un corto: pasó demasiada corriente y el fusible se fundió para salvar al multímetro. Saca las puntas y ponle uno nuevo.",
  negativo: "El multímetro marca con un «−» delante: las puntas están al revés. ¿Y si cambias la roja por la negra? La roja va hacia el +.",
  fundido: (niv) => `Huele a quemado: al ${CARGAS[niv]!.nombre} le llegó más voltaje del que pide: brilló de más, se calentó y se ${niv < 2 ? "fundió" : "quemó"}. Baja el voltaje y ponle uno nuevo de la gaveta.`,
  brillante: "Brilla de más y se calienta: parece que le llega más voltaje del que pide. Baja un poco antes de que se queme.",
  tenue: "Brilla poco: parece que le llega menos voltaje del que pide. ¿Probaste a darle un poco más?",
  abierto: "No pasa corriente: el circuito está abierto en algún punto. ¿Está puesto el puente naranja, o el multímetro en mA en su lugar?",
  vSerie: "En DCV el multímetro casi no deja pasar corriente: puesto en el lugar del puente, corta el circuito y el foco se apaga. Para medir una corriente, ella tiene que poder pasar por el multímetro.",
  hueco: HUECO,
  reves: "Algo en el portapilas resta en vez de sumar: una pila al revés empuja contra las demás. Mira hacia dónde apunta el + de cada una.",
  potQ: "El potenciómetro echó humo: pasó demasiada corriente por dentro. Ponle uno nuevo de la gaveta y revisa adónde va cada pata.",
  dosPatas: "El módulo enciende, pero con dos patas el potenciómetro solo frena: no reparte el voltaje. ¿Dónde iría la tercera pata?",
  salida: "Algo llega, pero así el potenciómetro solo frena y no reparte los 9 V. Revisa qué pata va a la salida, la que lleva al módulo.",
  fija: "Las tres patas están puestas, pero al girar la salida no cambia: sigue en 0 V. ¿La pata del medio está donde toca?",
  carga: "Sin el módulo medías otra cifra: al conectarlo, el voltaje baja. Ajusta midiendo con el módulo puesto.",
  // nivel 1 (fuente): la pista sale de V/V_nominal del foco (como en el Técnico); «brilla poco» con el foco encendido despistaba
  vBajo: "El foco apenas brilla: le llega bastante menos voltaje del que pide. Sube la perilla poco a poco.",
  vCasi: "El foco enciende, pero parece que aún le falta un poco. Mide en DCV y sube la perilla de a poco.",
  vBien: "El foco enciende, pero ¿recibe justo lo que pide? Compruébalo: voltaje en DCV, a sus dos lados; corriente en mA, en lugar del puente.",
  vAlto: "El foco brilla de más y se calienta: le llega más voltaje del que pide. Baja un poco la perilla.",
  aPuente: "Con el puente puesto, casi toda la corriente pasa por él y no por el multímetro. Para medirla, toda la corriente tiene que pasar por el multímetro.",
  // sin diagnóstico de fallo (`siguiente`): por qué no llega energía o qué le falta al multímetro
  cero: "El foco está apagado: la fuente está en 0 V y no le llega energía. Gira la perilla poco a poco y mira el foco.",
  vacio: "Parece que no llega energía al módulo: el potenciómetro aún no está conectado al circuito. Arrastra sus patas a los agujeros.",
  patas: "Parece que no llega energía al módulo: el potenciómetro tiene patas sueltas. ¿Conectaste las tres?",
  poco: "El módulo sigue apagado: parece que le llega muy poco voltaje para encender. ¿Probaste a girar la perilla del potenciómetro poco a poco?",
  off: "Pusiste las puntas, pero el multímetro está en OFF: así no marca nada. Gira el dial a DCV para voltaje o a mA para corriente.",
  unaPunta: "Falta una punta: el multímetro mide entre dos puntos. Apoya la otra también.",
};
type Snap = [number, number, string, number?];
// Puntos donde se apoyan las puntas: [x, y, nudo, giro de la punta]. Protoboard: columna i en x = 111 + 8·i; línea + y 69, filas a 85, c 101, e 117, línea − 179
const COMUN: Record<string, Snap> = { P1: [135, 117, "p"], P2: [207, 117, "x"], F1: [207, 101, "x"], "M-": [239, 101, "g"], F2: [263, 179, "g"], "T-": [167, 179, "g"] };
const SNAPS: Record<string, Snap>[] = [
  { ...COMUN, "S+": [100, 80, "p"], "S-": [100, 168, "g"] },
  { ...COMUN, "S+": [135, 243, "p"], C1: [183, 243, "c1"], C2: [233, 243, "c2"], C3: [283, 243, "c3"], "S-": [329, 243, "g", 27] },
  { ...COMUN, "T+": [167, 69, "b9"], "S-": [323, 73, "g", 27], A: [100, 168, "A"], W: [100, 124, "W"], B: [100, 80, "B"] },
];
type Modo = "off" | "V" | "A";
const ROTULO: Record<Modo, [number, number]> = { V: [33, 252], off: [62, 238], A: [95, 252] }; // centro de los rótulos DCV · OFF · mA del dial
const DIAL = [64, 264] as const; // centro de la rueda del dial (bancoPx.multimetro, ×2)
const ANG = -27; // la punta descansa con el mango hacia abajo a la derecha
const PARK: Record<"r" | "k", [number, number, number?]>[] = [{ r: [150, 212], k: [190, 212] }, { r: [140, 276, -90], k: [208, 276, -90] }, { r: [150, 212], k: [190, 212] }];
const KNOB: ([number, number, number] | null)[] = [[47, 115, 32], null, [47, 115, 32]];
const PILAS = { x: 132, y0: 196, y1: 240 }; // portapilas: 4 lugares de 50 de ancho
type Pata = "A" | "W" | "B";
const DPOS: Record<Destino, [number, number]> = { men: [119, 179], sal: [135, 101], mas: [119, 69] }, LEG: Record<Pata, number> = { A: 168, W: 124, B: 80 }; // patas en x 100
const PNG = {
  foco: (e: string) => `arte/piezas/foco/foco_${e}.png`,
  led: (e: string) => `arte/piezas/led/led_rojo_${e}.png`,
};

// ------------------------------------------------------------------ estado y cuentas puras (test/voltaje.test.ts)
type Punta = "r" | "k";
export interface Estado extends Montaje {
  vraw: number; traw: number; modo: Modo; fusOk: boolean; sonda: Record<Punta, string | null>; calor: number;
  fV: string | null; fI: string | null; lecV: number; lecI: number; sinCarga: boolean; pop: number; toco: boolean; avisoRev?: string; nRev?: number;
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
/** Siguiente paso cuando nada falla y hay luz: medir lo que falta, sin confirmar el valor (eso lo dicen las casillas de la ficha al medir). */
export const pasoMedir = (vMedido: boolean, iMedido: boolean, carga: string) => !vMedido
  ? `El ${carga} enciende, pero ¿recibe lo que pide su ficha? Compruébalo: dial en DCV y una punta a cada lado del ${carga}.`
  : !iMedido ? `Falta la corriente: toca el puente para abrirlo y pon en su lugar el multímetro en mA, para que la corriente del ${carga} pase por él.`
  : "Ya mediste las dos: mira si quedaron marcadas las casillas de la ficha.";
/** Pista cuando nada falla: puntas puestas con el multímetro en OFF, o una sola punta apoyada; si no, null. */
export const pistaPuntas = (modo: string, r: string | null, k: string | null) => (r && k && modo === "off" ? DIAG.off as string : !r !== !k ? DIAG.unaPunta as string : null);
type Pto = { x: number; y: number };
/** Distancia del toque `p` al mango de la punta `q` (largo `l`); Infinity si cae más allá del metal. A menos de `cerca` del metal da 0:
 *  ahí manda la punta, no la pila de debajo (prueba 15-dic: al coger la punta apoyada en el portapilas se sacaba o giraba una pila). */
export function toquePunta(q: Pto & { ang: number }, l: number, p: Pto, cerca: number): number {
  if (Math.hypot(p.x - q.x, p.y - q.y) < cerca) return 0;
  const t = q.ang * Math.PI / 180, dx = -l * Math.sin(t), dy = l * Math.cos(t), w = (p.x - q.x) * dx + (p.y - q.y) * dy;
  if (w < -8 * l) return Infinity;
  const u = Math.max(0, Math.min(1, w / (l * l)));
  return Math.hypot(p.x - q.x - u * dx, p.y - q.y - u * dy);
}
/** Posición del dial que pide un toque: dentro de la rueda (radio `r`), el rótulo más cercano; fuera, solo sobre un rótulo (a menos de 22: con la rueda, objetivos de 44 px para el dedo).
 *  null: el toque no fue al dial (prueba 15-dic: tocar el lateral del multímetro lo pasaba de DCV a mA sin querer). */
export function toqueDial<M extends string>(p: Pto, rotulos: Record<M, [number, number]>, centro: readonly [number, number], r: number): M | null {
  const [m, d] = (Object.entries(rotulos) as [M, [number, number]][]).map(([k, q]) => [k, Math.hypot(p.x - q[0], p.y - q[1])] as const).sort((a, b) => a[1] - b[1])[0]!;
  return Math.hypot(p.x - centro[0], p.y - centro[1]) < r || d < 22 ? m : null;
}
/** Gaveta: ¿la suelta es un toque? Sí si el dedo recorrió menos de 24 px o acabó sobre la propia gaveta (auditoría táctil 15-dic: el pulgar rueda al tocar y el botón parecía roto). */
export const toqueGaveta = (recorrido: number, y: number, topeGaveta: number) => recorrido < 24 || y >= topeGaveta;
/** Pila del portapilas al soltarla tras `d` px: un toque (o un arrastre corto dentro de su lugar) la gira; lo demás la saca. Sin zona muda. */
export const gestoPila = (d: number, fuera: boolean): "gira" | "saca" => (d >= 12 && (fuera || d >= 24) ? "saca" : "gira");
/** Desfase de lo que se arrastra con el dedo (no con el ratón): se dibuja por encima de la yema para que no la tape (boceto táctil B1: 56 px; la yema mide ~Ø56). */
export const SUBE = 56;
/** Botón de la gaveta: un toque llama a `usar()`; un arrastre lleva un fantasma y llama a `usar(p)` con el centro del fantasma en el banco. La comparte el Técnico. */
export function botonGaveta(b: HTMLButtonElement, raiz: HTMLElement, svg: SVGSVGElement, usar: (p?: DOMPoint) => void) {
  let ini: [number, number] | null = null, sombra: SVGElement | null = null;
  b.onpointerdown = (ev) => { ini = [ev.clientX, ev.clientY]; b.setPointerCapture(ev.pointerId); };
  b.onpointermove = (ev) => {
    if (!ini || (!sombra && Math.hypot(ev.clientX - ini[0], ev.clientY - ini[1]) < 16)) return;
    if (!sombra) { sombra = b.querySelector("svg")!.cloneNode(true) as SVGElement; sombra.setAttribute("class", "fantasma"); (raiz.closest(".retos") ?? raiz).append(sombra); }
    sombra.style.left = `${ev.clientX}px`; sombra.style.top = `${ev.clientY}px`;
  };
  b.onpointerup = (ev) => {
    if (!ini) return;
    const d = Math.hypot(ev.clientX - ini[0], ev.clientY - ini[1]); ini = null;
    sombra?.remove(); sombra = null;
    if (toqueGaveta(d, ev.clientY, b.parentElement!.getBoundingClientRect().top)) return usar(); // un toque: va al primer lugar libre (o cambia la pieza rota)
    const p = punto(svg, { clientX: ev.clientX, clientY: ev.clientY - 16 }); // el centro del fantasma (retos.css: translate(-50%,-80%))
    if (p.y < 300 && p.y > 0) usar(p); else sonar("rechazo");
  };
  b.onpointercancel = () => { ini = null; sombra?.remove(); sombra = null; };
  b.onclick = (ev) => { if (ev.detail === 0) usar(); }; // teclado
}
/** Dónde se apoya la punta soltada en (x, y): el punto más cercano a menos de 32 que no ocupe la otra (`otra`), o null (vuelve a su sitio).
 *  Soltada sobre el foco o el módulo (dibujados en x 192-248, y 30-80, lejos de todo punto): a la pata más cercana, F1 o M-, en los agujeros bajo sus patas. */
export function snapSonda(niv: number, x: number, y: number, otra: string | null): string | null {
  const enCarga = x > 188 && x < 252 && y > 20 && y < 92;
  const [id, d] = Object.entries(SNAPS[niv]!).filter(([i]) => i !== otra).map(([i, q]) => [i, enCarga && (i === "F1" || i === "M-") ? Math.abs(q[0] - x) : Math.hypot(q[0] - x, q[1] - y)] as const).sort((a, b) => a[1] - b[1])[0] ?? [];
  return d !== undefined && d < (enCarga ? 64 : 32) ? id! : null;
}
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
  if (E.potQ) return "potQ"; // una pieza quemada va antes que cualquier otro diagnóstico: la pista habla de eso
  if (E.quemada) return "fundido";
  if (E.nivel === 1 && E.slots.some((s) => !s)) return "hueco"; // antes que «negativo»: el hueco explica la lectura (p. ej. −3,00 V)
  if (E.nivel === 1 && E.slots.includes("-")) return "reves"; // antes que «negativo»: con pilas al revés el «−» puede salir con las puntas bien puestas
  if ((E.modo === "V" && lect < -0.05) || (E.modo === "A" && lect < -0.5)) return "negativo";
  if (E.nivel === 2) { const n = Object.values(E.cab).filter(Boolean).length; if (n === 2 && e !== "apagado") return "dosPatas"; if (n === 3 && !divisor(E)) { if (e !== "apagado") return "salida"; if (E.puente) return "fija"; } }
  const par = [nodo(E, E.sonda.r), nodo(E, E.sonda.k)].sort().join();
  if (E.modo === "V" && !E.puente && par === "p,x") return "vSerie";
  if (E.modo === "A" && E.puente && par === "p,x") return "aPuente"; // marcar ~1/10 de la corriente es correcto: el puente se lleva casi toda la corriente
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
/** La pieza quemada que falta reponer (clave de DIAG) o null: mientras la haya, PISTA solo habla de ella. */
export const rota = (E: { fusOk: boolean; potQ?: boolean; quemada: boolean }) => (!E.fusOk ? "fusible" : E.potQ ? "potQ" : E.quemada ? "fundido" : null);
/** Tras una sobrecarga, ¿ya se cortó la energía? Sí con la pieza repuesta o si a su sitio ya no llega más voltaje del que pide (bajó la perilla, quitó pilas o el puente). */
export const cortado = (quemada: boolean, vL: number, vnom: number) => !quemada || vL <= vnom;
/** Pone el repuesto `t` de la gaveta (fus, pot, foco o modulo). null = puesto; si no, el aviso [título, detalle, motivo de fallo si cuenta]. */
export function reponer(E: Estado, t: string): [string, string, string?] | null {
  const c = CARGAS[E.nivel]!, roto = t === "fus" ? !E.fusOk : t === "pot" ? E.potQ : E.quemada;
  if (!roto) return ["NO HACE FALTA", t === "fus" ? "El fusible del multímetro está bien." : t === "pot" ? "El potenciómetro está bien." : `El ${c.nombre} funciona.`];
  if (t === "fus" && (E.sonda.r || E.sonda.k)) return ["CAMBIAR FUSIBLE", "Saca primero las puntas.", "puntas"];
  // pieza nueva con el voltaje que quemó la vieja: se quemaría al instante (otro fallo injusto); se avisa sin contar
  if (t !== "fus" && t !== "pot" && sePasa(E.nivel, circuito({ ...E, quemada: false }, null))) return ["VOLTAJE AÚN ALTO", `Con el voltaje de ahora, el ${c.nombre} nuevo también se ${E.nivel < 2 ? "fundiría" : "quemaría"}. Por eso hay que bajarlo antes de ponerlo.`];
  if (t === "fus") E.fusOk = true; else if (t === "pot") { E.potQ = false; E.cab = { A: null, W: null, B: null }; } else { E.quemada = false; E.calor = 0; } // el potenciómetro nuevo llega sin cables
  return null;
}
/** `errorMedido` sostenido 2 s (5 s si el estado también es un paso del procedimiento) con todo quieto, una vez por configuración: devuelve el motivo que hay que contar ahora. */
export function sostenido(E: Estado, r: Medida, dt: number, enGesto = false): string | null {
  const m = enGesto ? null : errorMedido(E, r), firma = m && `${m}|${E.modo}${E.sonda.r}${E.sonda.k}${E.puente}|${clave(E)}`;
  if (firma !== E.mal) { E.mal = firma; E.malT = 0; return null; }
  // vSerie y aPuente se cruzan al pasar de voltaje a corriente (falta girar el dial o quitar el puente), y vBajo / vAlto al parar a mirar mientras se ajusta la perilla: se da más tiempo
  if (!m || (E.malT += dt) < (["vSerie", "aPuente", "vBajo", "vAlto"].includes(m) ? 5 : 2)) return null;
  const id = m === "pilas" ? m + E.slots.filter((s) => s === "+").length : m === "divisor" ? m + estructura(E) : m; // voltaje y puntas: una vez por nivel
  if (E.contados.includes(id)) return null;
  E.contados.push(id);
  return m;
}
/** Se midió el montaje `k` con `n` pilas al revés: ¿es un fallo nuevo? No si hay menos que en la medida anterior (las está corrigiendo una a una). La comparte el Técnico. */
export function avisaReves(E: { avisoRev?: string; nRev?: number }, k: string, n: number): boolean {
  const antes = E.nRev;
  E.avisoRev = k; E.nRev = n;
  return antes === undefined || n >= antes;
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
/** Nivel 1: la zona que no toca ahora y se apaga (sigue usable), o null. No depende de si el voltaje es el bueno hasta que el alumno lo mide. */
export const zonaApagada = (E: Estado): "medidor" | "fuente" | null => (E.nivel !== 0 || !E.fusOk ? null : E.quemada || E.vset < 1 ? "medidor" : E.fV === clave(E) ? "fuente" : null);
const VELO = { medidor: "M0 188H336V300H0z", fuente: "M2 50H94V186H2z" }; // multímetro y puntas · fuente con su perilla
/** La mano que enseña a girar la perilla: del rótulo de la izquierda hacia arriba (sentido del reloj). */
const MANO = `<path class="giro" d="M17 115A30 30 0 0 1 47 85M41 80l7 5l-7 6"/>${manoSvg([19, 115], [47, 87])}`;
/** El giro en los dos sentidos: al ajustar, la mano no dice si hay que subir o bajar. */
const VAIVEN = `<g class="vaiven">${MANO}<path class="giro" d="M11 108l6 7l5-8"/></g>`;
export type GestoBanco = { t: "girar" | "ajustar" | "puente" } | { t: "dial"; m: "V" | "A" } | { t: "punta"; c: Punta; a: string };
/** Novato nivel 1, la mano: el siguiente gesto según lo que hay en el banco (voltaje y después corriente); null = ninguno. Nunca da el voltaje, y su
 *  orden no funde el fusible ni cuenta un fallo (una punta al + con la otra en el − sería un corto al pasar a mA). */
export function gestoBanco(E: Estado): GestoBanco | null {
  if (E.nivel !== 0 || E.quemada || !E.fusOk) return null;
  if (!E.girado) return { t: "girar" };
  const k = clave(E), en = (c: Punta) => nodo(E, E.sonda[c]);
  const lleva = (c: Punta, a: string, b: string): GestoBanco => ({ t: "punta", c, a: E.sonda[c === "r" ? "k" : "r"] === a ? b : a });
  if (E.fV !== k) {
    if (E.modo !== "V") return { t: "dial", m: "V" };
    if (!E.puente) return { t: "puente" };
    if (en("r") !== "x" && en("r") !== "p") return lleva("r", "F1", "P2");
    return en("k") !== "g" ? lleva("k", "M-", "F2") : { t: "ajustar" };
  }
  if (E.fI === k) return null;
  if (E.puente) return { t: "puente" };
  const par = [en("r"), en("k")].sort().join();
  if (E.modo !== "A") return par === "g,p" ? lleva(en("r") === "p" ? "r" : "k", "F1", "P2") : { t: "dial", m: "A" };
  if (en("k") !== "x") return lleva("k", "P2", "F1");
  return en("r") !== "p" ? lleva("r", "P1", "S+") : null;
}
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
  let R = medicion(E), ultimo: string | null = null, bienDesde = 0, hecho = false, paso = 0, avisoPuente = false, sobre = false;
  let gesto: { tipo: string; id: number; x0: number; y0: number; x: number; y: number; c?: Punta; dx?: number; dy?: number; k?: number; pata?: Pata; a?: number; t0: number; mov?: boolean } | null = null;
  const texto = (k: string | null) => { const d = k ? DIAG[k] : undefined; return typeof d === "function" ? d(niv) : d; };
  /** Fotogramas desde el último fallo contado (boceto gráfico 17-dic, M5 y M8): 1 de destello, 3 de sacudida y la viñeta coral ~1 s; con chispas si algo se quemó en (x, y) de la rejilla. Solo pintura. */
  let golpeN = 99;
  const golpe = (x?: number, y?: number) => { golpeN = 0; if (x !== undefined && !quieto) px.chispazo(x, y!); };
  /** `fallando` = desde el fallo hasta su botón el banco no se toca ni cuenta nada más; `suave` = fallo sin chispazo (en la sala de energía solo se va la luz). */
  let fallando = false, suave = false, quitarTarjeta = () => {}, manoPuesta = "";
  const conMano = niv === 0 && primeraVez("cs-mano-voltaje");
  /** Se ve en el banco y en la sala de energía (comedia) y después el porqué con una sola instrucción; `fuerte` = con chispazo. */
  const falla = (titulo: string, porque: string, fuerte = false) => {
    mesa.cerrarPistas?.(); mesa.quitarFallo(); gesto = null; fallando = true; suave = !fuerte;
    quitarTarjeta = trasComedia(() => { quitarTarjeta = ponTarjeta(seccion, { tipo: "fallo", titulo, porque, boton: REINTENTAR, alTocar: () => { quitarTarjeta(); fallando = false; } }); });
  };

  const FALLO: Record<string, [string, string]> = { // la tarjeta cuando se cuenta: qué está mal (sin la respuesta)
    vBajo: ["VOLTAJE BAJO", `El ${carga.nombre} recibe menos voltaje del que pide.`],
    vAlto: ["VOLTAJE ALTO", `El ${carga.nombre} recibe más voltaje del que pide.`],
    pilas: ["PILAS MAL COMBINADAS", "Las pilas no suman el voltaje que pide el foco."],
    divisor: ["DIVISOR MAL ARMADO", "Así el potenciómetro no reparte bien el voltaje de la batería."],
    negativo: ["PUNTAS AL REVÉS", "El multímetro marca negativo."],
    vSerie: ["PUNTAS MAL PUESTAS", "En DCV casi no pasa corriente: en el lugar del puente, el multímetro corta el circuito."],
    aPuente: ["PUNTAS MAL PUESTAS", `En mA junto al puente, mides el puente y no el ${carga.nombre}.`],
  };
  const cartel = (titulo: string, detalle: string, _tipo: "fallo") => { mesa.cerrarPistas?.(); mesa.cartel(titulo, detalle); }; // el de fallo queda fijo hasta tocarlo; la pista abierta era de antes y se cierra: no se enciman
  const marcaPista = (k: string | null) => { if (!k || k === "vBien" || ultimo === k || !E.toco) return; ultimo = k; mesa.pistaNueva(); }; // la comedia solo con un fallo contado (mesa.fallo) // vBien: el punto rojo delataría que ya está bien

  raiz.innerHTML = `<section class="vt" data-tarjeta data-comedia><div class="banco"><canvas width="${2 * px.W}" height="${2 * px.H}" aria-hidden="true"></canvas>
    <svg class="escena" viewBox="0 0 336 300" preserveAspectRatio="xMidYMax meet" tabindex="0" aria-label="Banco de pruebas: flechas giran la perilla; V, O y A ponen el dial del multímetro en DCV, OFF o mA; P quita o pone el puente"></svg></div>
    <div class="bandeja" aria-label="Repuestos" data-cede></div></section>`;
  const seccion = raiz.querySelector<HTMLElement>("section.vt")!;
  const svg = raiz.querySelector<SVGSVGElement>("svg.escena")!; // capa de los gestos: el dibujo va en el lienzo de debajo
  svg.innerHTML = `<path class="velo"/><g class="ensena"></g><circle class="diana" r="22" display="none"/><g class="lleva" display="none"></g>`; // lo que no toca, la mano, dónde caerá lo que se arrastra y la pila en la mano
  const velo = svg.querySelector<SVGElement>(".velo")!, ensena = svg.querySelector<SVGElement>(".ensena")!;
  const diana = svg.querySelector<SVGElement>(".diana")!, lleva = svg.querySelector<SVGElement>(".lleva")!;
  const destinoPata = (x: number, y: number) => { const [dst, d] = (Object.entries(DPOS) as [Destino, [number, number]][]).map(([k, q]) => [k, Math.hypot(q[0] - x, q[1] - y)] as const).sort((a, b) => a[1] - b[1])[0]!; return d < 28 ? dst : null; };
  const lienzoDe = (cv: HTMLCanvasElement) => { const c = cv.getContext("2d"); if (!c) return null; c.imageSmoothingEnabled = false; c.scale(2, 2); return px.lienzo(c); };
  const g = lienzoDe(raiz.querySelector("canvas")!), capaFondo = Object.assign(document.createElement("canvas"), { width: 2 * px.W, height: 2 * px.H }), gf = lienzoDe(capaFondo);
  if (gf) px.fondo(gf, ...(NIV[niv]!.piz as [string, string]));

  // ---------------------------------------------------------------- dibujo
  function posSonda(c: Punta) {
    if (gesto?.tipo === "sonda" && gesto.c === c) return { x: gesto.x, y: gesto.y, ang: ANG };
    const s = E.sonda[c]; if (s) { const p = SNAPS[niv]![s]!; return { x: p[0], y: p[1], ang: p[3] ?? ANG }; }
    const p = PARK[niv]![c]; return { x: p[0], y: p[1], ang: p[2] ?? ANG };
  }
  function manoDe(m: GestoBanco): string {
    if (m.t === "girar") return MANO;
    if (m.t === "ajustar") return VAIVEN;
    if (m.t === "dial") return toqueSvg(ROTULO[m.m]);
    if (m.t === "puente") return toqueSvg([171, 112]);
    if (m.t !== "punta") return "";
    // se coge por abajo del mango (más arriba, con las puntas juntas se cogía la otra); con el dedo la punta va por encima: la mano acaba más abajo
    const q = posSonda(m.c), p = SNAPS[niv]![m.a]!, dedo = matchMedia("(pointer: coarse)").matches ? [18, SUBE] : [16, 32];
    return manoSvg([q.x + 16, q.y + 32], [p[0] + dedo[0]!, p[1] + dedo[1]!]);
  }
  function pinta(t: number) {
    seccion.dataset.foco = estCarga(E, R); // la lámpara de la bahía (accidentes.css) hace lo que hace el foco del banco
    const toca = conMano && !hecho ? gestoBanco(E) : null; // con la mano, se apaga lo que ese gesto no usa (sigue usable)
    const zona = hecho ? null : !toca ? zonaApagada(E) : toca.t === "girar" ? "medidor" : toca.t === "ajustar" ? null : "fuente";
    velo.setAttribute("d", zona ? VELO[zona] : "");
    const mano = toca && !fallando && !gesto ? manoDe(toca) : "";
    if (mano !== manoPuesta) ensena.innerHTML = manoPuesta = mano; // solo al cambiar: reescribirla reiniciaría su animación
    if (g) {
      const r = R, flujo = Math.abs(r.iL) > 0.0005 || Math.abs(r.iExtra) > 0.0005, f = (flujo && !E.quemada) || (E.modo === "A" && Math.abs(r.iExtra) > 0.0005);
      const fase = f ? Math.floor(t / 45) : -1, e = estCarga(E, r), k = clave(E), on = E.modo !== "off", lect = r.lect ?? 0;
      const puntas = (cable: boolean) => { for (const c of ["k", "r"] as const) { const q = posSonda(c); px.punta(g, [q.x / 2, q.y / 2], q.ang, c === "r", cable); } };
      const fr = quieto ? 0 : Math.floor(t / 62), n = golpeN++, sacude = !quieto && n > 0 && n < 4; // fr: fotograma de halos y humo
      if (sacude) { g.ctx.save(); g.ctx.translate(n & 1 ? 1 : -1, 0); } // 1 px de rejilla = 2 px de pantalla, a saltos
      g.ctx.drawImage(capaFondo, 0, 0, px.W, px.H);
      px.multimetro(g, !on ? "" : coma(lect, E.modo === "V" ? 2 : 1), E.modo === "V" ? "V" : "mA", E.modo);
      puntas(true); // los cables de las puntas pasan por debajo de las piezas: no tapan la ficha ni las pilas
      if (niv === 0) px.fuente(g, aguja(E));
      if (niv === 1) px.portapilas(g, gesto?.tipo === "pila" && gesto.mov ? E.slots.map((s, k) => (k === gesto!.k ? null : s)) : E.slots);
      if (niv === 2) {
        px.bateria(g); px.pot(g, E.traw, E.t, E.potQ);
        for (const d of Object.keys(DPOS) as Destino[]) if (!Object.values(E.cab).includes(d)) px.destino(g, [DPOS[d][0] / 2 - 1, DPOS[d][1] / 2 - 1]);
      }
      px.cableado(g, niv, fase);
      if (niv === 2) for (const p of ["B", "W", "A"] as const) { // cables de las patas del potenciómetro: enganchados a la pata y al agujero
        const [y, c, hi] = px.PATA[p], en = gesto?.tipo === "pata" && gesto.pata === p && gesto.mov, d = en ? [gesto!.x, gesto!.y] : E.cab[p] ? DPOS[E.cab[p]!] : null;
        if (!d) continue;
        const h: px.Pt = [Math.round(d[0]! / 2) - 1, Math.round(d[1]! / 2) - 1];
        px.cablePata(g, y, h, [c, hi]); g.clavija(h, c);
      }
      px.puente(g, E.puente, (f && E.puente) || (flujo && !E.puente) ? fase : -1, t);
      const p = carga.tipo === "foco" ? r.vL ** 2 / carga.vnom ** 2 : r.iL / 0.009; // brillo relativo al nominal
      if (carga.tipo === "foco") px.foco(g, e, E.quemada || p < 0.04 ? 0 : Math.min(1.3, p), fr); else px.modulo(g, e, fr);
      const fh = quieto ? -1 : fr >> 1;
      if (E.quemada) px.humo(g, 111, 16, fh);
      if (E.potQ) px.humo(g, 23, 48, fh);
      // ficha: lo que pide la pieza; el cuadro se marca cuando lo mides
      const corto = (s: string) => s.replace(/ (V|mA)/, "$1");
      px.ficha(g, niv === 1 ? 1 : 119, niv === 1 ? 40 : 122, `${corto(carga.tag[0])} ${carga.mar}`, corto(carga.tag[1]), E.fV === k, E.fI === k);
      if (t - E.pop < 1600) px.humo(g, 34, 96, fh);
      puntas(false);
      px.chispas(g);
      if (sacude) g.ctx.restore();
      if (n === 0 && !quieto) g.R(0, 0, px.W, px.H, "rgba(255,246,201,.8)"); // un solo fotograma de destello
      else if (n < 16) { const c = "#e0705f", f = quieto ? 0 : n & 1; px.trama(g, 0, 0, px.W, 3, c, f); px.trama(g, 0, px.H - 3, px.W, 3, c, f); px.trama(g, 0, 3, 3, px.H - 6, c, f + 1); px.trama(g, px.W - 3, 3, 3, px.H - 6, c, f + 1); } // viñeta coral tramada
    }
    // lo que el dedo tapa: un aro en el punto donde caerá la punta o la pata, y la pila que se lleva
    const gm = gesto?.mov ? gesto : null, id = gm?.tipo === "sonda" ? snapSonda(niv, gm.x, gm.y, E.sonda[gm.c === "r" ? "k" : "r"]) : null, dp = gm?.tipo === "pata" ? destinoPata(gm.x, gm.y) : null;
    const aro = id ? SNAPS[niv]![id]! : dp ? DPOS[dp] : null;
    diana.setAttribute("display", aro ? "inline" : "none");
    if (aro) { diana.setAttribute("cx", String(aro[0])); diana.setAttribute("cy", String(aro[1])); }
    lleva.setAttribute("display", gm?.tipo === "pila" ? "inline" : "none");
    if (gm?.tipo === "pila") { lleva.setAttribute("transform", `translate(${gm.x.toFixed(1)} ${gm.y.toFixed(1)}) scale(1.25)`); lleva.innerHTML ||= ITEM[E.slots[gm.k!] === "0" ? "falsa" : "pila"]![2]; } else if (lleva.innerHTML) lleva.innerHTML = "";
    for (const b of raiz.querySelectorAll<HTMLButtonElement>(".bandeja button")) {
      const tp = b.dataset.t, sirve = tp === "fus" ? !E.fusOk : tp === "foco" || tp === "modulo" ? E.quemada : tp === "pot" ? E.potQ : E.slots.some((s) => !s);
      b.classList.toggle("no", !sirve || hecho);
      if (tp !== "pila" && tp !== "falsa") b.hidden = !sirve || hecho; // los repuestos solo salen cuando algo se dañó; las pilas hacen falta para armar
    }
    bandeja.classList.toggle("vacia", !bandeja.querySelector("button:not([hidden])"));
  }

  // ---------------------------------------------------------------- reglas: daños, diagnóstico, verificación
  const mandar = () => { const j = jugadaVoltaje(E); if (j) mesa.probar(j); };
  function fisica(r: Medida, dt: number, t: number) {
    if (E.modo === "A" && E.fusOk && Math.abs(r.iExtra) > FUSIBLE) { E.fusOk = false; E.pop = t; golpe(34, 100); sonar("fusible"); navigator.vibrate?.(120); ultimo = null; marcaPista("fusible"); falla("FUSIBLE FUNDIDO", "En mA, a los dos lados de una pieza se hace un corto: el fusible se fundió para salvar al multímetro. No se cambia con las puntas puestas.", true); mesa.fallo("fusible", true); return true; }
    E.calor = !E.quemada && sePasa(niv, r) ? E.calor + dt : 0;
    if (E.calor > (carga.tipo === "foco" ? 0.3 : 0.4)) { E.quemada = sobre = true; E.calor = 0; E.fV = E.fI = null; golpe(111, 24); sonar("quemada"); navigator.vibrate?.(180); ultimo = null; marcaPista("fundido"); falla(niv < 2 ? "¡SE FUNDIÓ!" : "¡SE QUEMÓ!", `Al ${carga.nombre} le llegó más voltaje del que pide: brilló de más y ${niv < 2 ? "reventó" : "se quemó"}.`, true); mesa.fallo("fundido", true); return true; } // el árbitro cuenta el fallo y la quemada
    if (niv === 2 && !E.potQ && Math.max(0, ...r.potP) > P_POT) { E.potQ = true; golpe(23, 55); sonar("quemada"); navigator.vibrate?.(180); ultimo = null; marcaPista("potQ"); falla("¡SE QUEMÓ!", "Por el potenciómetro pasó demasiada corriente y echó humo.", true); mesa.fallo("potQ", true); return true; }
    return false;
  }
  function comprueba(r: Medida, t: number, dt: number) {
    if (verifica(E, r)) sonar("beep");
    const mal = sostenido(E, r, dt, !!gesto || fallando);
    if (mal) { golpe(); sonar("rechazo"); falla(...FALLO[mal]!, mal === "vAlto"); mesa.fallo(mal); }
    const k = clave(E), enPuente = diagnostico(E, r) === "aPuente";
    if (enPuente && !avisoPuente && !fallando) cartel("MIDE EL PUENTE", textoPuente(carga.nombre), "fallo"); // explica los ~1,5 mA
    avisoPuente = enPuente;
    if (!fallando && niv === 1 && E.modo === "V" && !E.slots.includes(null) && E.slots.includes("-") && E.avisoRev !== k) { // midió toda la fila (o el foco) y marca poco
      const par = [nodo(E, E.sonda.r), nodo(E, E.sonda.k)].sort().join(), n = E.slots.filter((s) => s === "+" || s === "-").length;
      if ((par === "g,p" || (par === "g,x" && E.puente)) && Math.abs(r.lect ?? 0) < n * 1.5 - 1 && avisaReves(E, k, E.slots.filter((s) => s === "-").length)) { golpe(); falla("MIDE POCO", "Una pila empuja al revés y se calienta.", true); mesa.fallo("reves"); }
    }
    if (niv === 2 && E.modo === "V" && !E.puente && nodo(E, E.sonda.r) === "p" && nodo(E, E.sonda.k) === "g" && Math.abs((r.lect ?? 0) - 3) < 0.4) E.sinCarga = true; // midió la salida sin el módulo
    if (medido(E)) { bienDesde ||= t; if (t - bienDesde > 700) { hecho = true; sonar("correcto"); mandar(); } } else bienDesde = 0;
  }

  // ---------------------------------------------------------------- gestos de la escena
  const dist = (p: { x: number; y: number }, x: number, y: number) => Math.hypot(p.x - x, p.y - y);
  const angulo = (p: DOMPoint, k: [number, number, number]) => Math.atan2(p.x - k[0], k[1] - p.y) * 180 / Math.PI;
  const gira = (d: number) => { if (girar(E, d)) sonar("paso"); };
  svg.addEventListener("pointerdown", (ev) => {
    if (hecho || fallando || gesto) return;
    const p = punto(svg, ev), sube = ev.pointerType === "mouse" ? 0 : SUBE; E.toco = true;
    const toma = (g: Partial<NonNullable<typeof gesto>> & { tipo: string }) => { ev.preventDefault(); svg.setPointerCapture(ev.pointerId); gesto = { x: p.x, y: p.y, ...g, id: ev.pointerId, x0: p.x, y0: p.y, t0: ev.timeStamp }; };
    // la punta más cercana, con margen de dedo a lo largo del mango; más allá del metal (donde están las pilas) no se agarra (prueba 15-dic: al coger la punta se arrastraban las pilas)
    const [c, dP] = (["r", "k"] as const).map((c) => [c, toquePunta(posSonda(c), 44, p, 12)] as const).sort((a, b) => a[1] - b[1])[0]!; // 12: la pila acaba 11 por encima de la lengüeta
    if (dP < 30) { const q = posSonda(c); return toma({ tipo: "sonda", c, dx: sube ? -18 : q.x - p.x, dy: sube ? -sube : q.y - p.y, x: q.x, y: q.y }); } // con el dedo, la punta va por encima de la yema (siguiendo el mango) y no debajo
    const m = toqueDial(p, ROTULO, DIAL, 24); // dial rotativo DCV · OFF · mA: la rueda o un rótulo, no todo el lateral
    if (m) { ev.preventDefault(); if (m !== E.modo) { E.modo = m; sonar("clic"); } return; }
    const K = KNOB[niv]; if (K && dist(p, K[0], K[1]) < K[2]) return toma({ tipo: "perilla", a: angulo(p, K) });
    if (niv === 2) { // el cable se coge por la pata o por su clavija puesta (la de W queda a 42 de su pata); la más cercana, y no se suelta hasta que se mueve
      const [k, d] = (["A", "W", "B"] as const).map((k) => [k, Math.min(dist(p, 100, LEG[k]), E.cab[k] ? dist(p, ...DPOS[E.cab[k]!]) : Infinity)] as const).sort((a, b) => a[1] - b[1])[0]!;
      if (d < 24) return toma({ tipo: "pata", pata: k, dy: -sube * 0.7 });
    }
    if (niv === 1 && p.y > PILAS.y0 - 2 && p.y < PILAS.y1 + 2) { const k = Math.floor((p.x - PILAS.x) / 50); if (k >= 0 && k < 4 && E.slots[k]) return toma({ tipo: "pila", k, dy: -sube * 0.6 }); }
    if (p.x > 140 && p.x < 202 && p.y > 92 && p.y < 136) return toma({ tipo: "puente" }); // el arco y sus bornes, no las filas de arriba
  });
  svg.addEventListener("pointermove", (ev) => {
    if (!gesto || ev.pointerId !== gesto.id) return;
    const p = punto(svg, ev);
    if (!gesto.mov && dist(p, gesto.x0, gesto.y0) < 10) return; // un toque que tiembla no mueve nada
    if (!gesto.mov && gesto.tipo === "pata") E.cab[gesto.pata!] = null; // ahora sí se desenchufa
    gesto.mov = true;
    if (gesto.tipo === "sonda") { gesto.x = Math.max(8, Math.min(330, p.x + gesto.dx!)); gesto.y = Math.max(8, Math.min(292, p.y + gesto.dy!)); }
    if (gesto.tipo === "pata" || gesto.tipo === "pila") { gesto.x = p.x; gesto.y = p.y + gesto.dy!; }
    if (gesto.tipo === "perilla") { const a = angulo(p, KNOB[niv]!), d = ((a - gesto.a! + 540) % 360) - 180; gesto.a = a; gira(d / 270); }
  });
  const suelta = (ev: PointerEvent) => {
    if (!gesto || ev.pointerId !== gesto.id) return;
    const g = gesto, p = punto(svg, ev), quieto = dist(p, g.x0, g.y0) < 12; gesto = null;
    if (g.tipo === "sonda") { // la punta se apoya en el punto más cercano (si no lo ocupa la otra); si no, vuelve a su sitio
      E.sonda[g.c!] = snapSonda(niv, g.x, g.y, E.sonda[g.c === "r" ? "k" : "r"]); sonar(E.sonda[g.c!] ? "cable" : "clic");
    }
    if (g.tipo === "pata" && g.mov) { E.cab[g.pata!] = destinoPata(g.x, g.y); sonar(E.cab[g.pata!] ? "cable" : "clic"); } // un toque sin mover la deja enchufada
    if (g.tipo === "pila") {
      const fuera = p.y < PILAS.y0 - 14 || p.y > PILAS.y1 + 14 || Math.floor((p.x - PILAS.x) / 50) !== g.k, s = E.slots[g.k!];
      if (gestoPila(dist(p, g.x0, g.y0), fuera) === "saca") { E.slots[g.k!] = null; sonar("clic"); } else if (s === "+" || s === "-") { E.slots[g.k!] = s === "+" ? "-" : "+"; sonar("elegir"); }
    }
    if (g.tipo === "puente" && quieto && ev.timeStamp - g.t0 < 500) { E.puente = !E.puente; sonar(E.puente ? "cable" : "clic"); } // toque deliberado: ni deslizar ni dejar el dedo apoyado
  };
  svg.addEventListener("pointerup", suelta);
  svg.addEventListener("pointercancel", (ev) => { if (gesto && ev.pointerId === gesto.id) gesto = null; }); // gesto del sistema: nada cambia (la pata ya movida queda suelta)
  svg.addEventListener("keydown", (ev) => { // teclado: flechas = perilla, V/O/A = dial, P = puente
    if (hecho || fallando) return;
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
    if (hecho || fallando) return;
    E.toco = true;
    if (t === "pila" || t === "falsa") {
      let k = p && p.y > PILAS.y0 - 16 && p.y < PILAS.y1 + 16 ? Math.floor((p.x - PILAS.x) / 50) : E.slots.indexOf(null);
      if (k < 0 || k > 3) k = E.slots.indexOf(null);
      if (k < 0 || E.slots[k]) { sonar("rechazo"); return cartel("PORTAPILAS LLENO", "Saca una pila para poner otra.", "fallo"); }
      E.slots[k] = t === "pila" ? "+" : "0"; mesa.sonar("pieza"); return;
    }
    const no = reponer(E, t);
    if (no) { sonar("rechazo"); if (!no[2]) return cartel(no[0], no[1], "fallo"); falla(no[0], no[1]); return mesa.fallo(no[2]); }
    mesa.quitarFallo(); // el cartel de la pieza rota (o «saca las puntas») ya quedó atendido
    mesa.sonar("pieza");
  }
  const bandeja = raiz.querySelector(".bandeja")!;
  for (const t of NIV[niv]!.tray) {
    const [nom, det, ico] = ITEM[t]!, b = document.createElement("button"); b.type = "button"; b.dataset.t = t;
    b.innerHTML = `<svg viewBox="-40 -24 80 48" aria-hidden="true">${ico}</svg>${nom}<small>${det}</small>`;
    botonGaveta(b, raiz, svg, (p) => usar(t, p));
    bandeja.append(b);
  }
  pinta(performance.now());
  const lienzoBanco = seccion.querySelector<HTMLCanvasElement>(".banco canvas")!;
  // el banco va apoyado abajo de su hueco (object-fit): la sala llega hasta donde empieza el dibujo, no hasta el borde del hueco
  const sala = entorno(seccion, () => { const r = lienzoBanco.getBoundingClientRect(); return r.top + Math.max(0, r.height - (r.width * lienzoBanco.height) / lienzoBanco.width); });

  return {
    cuadro(dt, ahora) {
      if ((paso += dt) < 0.06) return; // como el boceto: el banco se recalcula y se dibuja ~16 veces por segundo
      const d = paso; paso = 0;
      R = medicion(E);
      if (!hecho && fisica(R, d, ahora)) R = medicion(E);
      if (!hecho) { marcaPista(diagnostico(E, R)); comprueba(R, ahora, d); }
      if (sobre && cortado(E.quemada, R.vL, carga.vnom)) { sobre = false; mesa.accidente?.("corte"); } // adorno: se llevan al astronauta en camilla
      pinta(ahora);
      // la batería de la sala enseña la perilla (nivel 1); en los otros dos, el voltaje solo cuando ya se logró: medirlo es el reto
      sala(energia, { m: hecho ? 2 : fallando ? 1 : 0, suave, valor: niv === 0 ? `${Math.round(E.vset)} V` : hecho ? `${String(carga.vnom).replace(".", ",")} V` : "? V", foco: estCarga(E, R).replace("quemado", "fundido") });
    },
    veredicto(v) {
      if (v !== "correcto" && hecho) { hecho = false; bienDesde = 0; E.fV = E.fI = null; } // el árbitro no lo dio por bueno: a medir otra vez
    },
    pista: (n) => texto(rota(E)) ?? NIV[niv]!.pistas[Math.min(n, 3) - 1]!, // con algo quemado, todas las pistas hablan de eso
    // lo de ahora (el último aviso podía quedar viejo); si nada falla y hay luz, el siguiente paso: medir, sin decir si ya es el valor bueno
    diagnostico: () => {
      if (hecho) return texto(ultimo);
      if (rota(E)) return texto(rota(E)); // el repuesto pendiente, aunque el dial ya no esté en mA
      const k = diagnostico(E, R), patas = Object.values(E.cab).filter(Boolean).length;
      if (niv === 2 && (!k || k === "abierto") && E.puente && estCarga(E, R) === "apagado") { // «abierto» a secas no dice qué falta: patas sin conectar o perilla muy baja
        if (patas < 3) return texto(patas ? "patas" : "vacio");
        if (divisor(E)) return texto("poco");
      }
      if (k && k !== "vBien") return texto(k);
      if (niv === 0 && E.vset < 1 && estCarga(E, R) === "apagado") return texto("cero"); // nada falla, pero no llega energía
      return pistaPuntas(E.modo, E.sonda.r, E.sonda.k) ?? (estCarga(E, R) !== "apagado" ? pasoMedir(E.fV === clave(E), E.fI === clave(E), carga.nombre) : null);
    },
    nombre: NIV[niv]!.nom, sub: NIV[niv]!.sub,
    logro: () => { // con las cifras que marcó el multímetro (boceto)
      const n = E.slots.filter((s) => s === "+" || s === "-").length;
      return { titulo: "¡ENCENDIDO!", texto: [
        `Con la fuente en ${coma(E.vset, 1)} V, el foco recibe ${coma(E.lecV, 2)} V y pasan ${coma(E.lecI, 1)} mA. Con más voltaje brillaría de más, se calentaría y se fundiría: por eso, ni más ni menos.`,
        `${n} pilas suman ${coma(n * 1.5, 1)} V, pero al foco llegan ${coma(E.lecV, 2)} V: cada pila pierde un poco dentro.`,
        `El módulo recibe ${coma(E.lecV, 2)} V con ${coma(E.lecI, 1)} mA. Al tope, el potenciómetro no pasa de los 9 V de la batería.`,
      ][niv]! };
    },
    tabla: { titulo: "CÓMO MEDIR", html: `<table class="ref"><tr><th>Medir</th><th>Dial</th><th>Puntas</th></tr><tr><td>Voltaje</td><td>DCV</td><td>A los dos lados de la pieza (en paralelo).</td></tr><tr><td>Corriente</td><td>mA</td><td>Dentro del circuito abierto (en serie).</td></tr></table><p>Roja hacia +, negra hacia −.<br>Pila AA: 1,5 V. Batería: 9 V.</p>` },
  };
}
