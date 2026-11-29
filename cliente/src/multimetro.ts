/**
 * Multímetro del Taller, sin Phaser (se prueba en test/multimetro.test.ts): textos y aguja a partir
 * de la Medida del árbitro. Medir cuesta ~1 s en todos los modos (MEDIR_MS; manda Medida.medirMs del árbitro) y no cuenta como «Probar».
 * Textos de diseno-taller/prototipo-v3/textos.js (T.medidor, T.ayudas) salvo los marcados.
 */
import { PALETA, CSS } from "./paleta";
import type { Medida, ModoMedir, Tramo } from "../../spike/src/protocol";

export const MEDIR_MS = 1000;

/** Cadena (pieza muerta) en el nivel 1 en solitario: solo continuidad. `libre` (multijugador o nivel 2-3) deja medir tensión también. */
export const modoBloqueado = (circuito: string | undefined, modo: "tension" | "continuidad", libre = false) => !libre && circuito === "cadena" && modo === "tension";

export const T = {
  soloContinuidad: "En esta falla mide continuidad.",
  tension: "Tensión",
  continuidad: "Continuidad",
  ayuda: "Toca un modo y luego una pieza para medir.",
  tocaPieza: "Toca una pieza para medirla.",
  tocaAgujeros: "Toca dos agujeros.",
  tocaCada: "Toca cada pieza para revisarla.",
  sinMedidas: "Sin medidas: toca la mala y pulsa MARCAR.",
  sinFrenar: "Pasa sin frenar: 0 Ω. Compara con su etiqueta.",
  // Continuidad = sin tensión y con la pieza fuera del circuito (como con un multímetro real).
  quitaPieza: "Quita la pieza para medir continuidad.",
  quitada: "Saqué la pieza para medirla sola. Toca el hueco.",
  tocaHueco: "Toca el hueco. Si hay una pieza, se quita sola.",
  huecoVacio: "Hueco vacío: no pasa. Ahí va la pieza.",
  piezaSuelta: "Medí la pieza sola: la energía la atraviesa.",
  midiendo: "Midiendo…",
  desconectada: "Batería desconectada para medir",
  pasaTexto: "Pasa: la corriente cruza la pieza.",
  noPasaTexto: "No pasa: pieza cortada por dentro.",
  // sin entrada en textos.js: el árbitro necesita la pieza o el montaje puesto para medir.
  // Con gaveta (sin placa) lo que falta es elegir; con placa, colocar y cablear. 
  sinEleccion: "Elige una opción y toca la pieza.",
  // Reactor: el multímetro no mide amperios. Con el consumo normal, un fusible que corta solo (0,5 A) lee toda la batería en sus bornes.
  fusibleSano: "Pasa, pero no dice cuánto aguanta.",
  fusibleIgual: "El multímetro no dice cuánto aguanta.", // el 1 A y el 3 A leen igual (sin `dial`): no se dice «bien»; solo la falla los separa
  calefactorOhm: "Calefactor: I es V/Ω. Aguanta más.",
  fusibleAyuda: "Toca el fusible o el calefactor. Si marca todo el voltaje, el fusible se fundió.",
  sinMontaje: "Coloca y cablea antes de medir.",
  ledSentido: "Casi todo el voltaje queda en el LED: revisa su sentido.",
  ledNoPasa: "No pasa: el LED va en un solo sentido.",
  divisorToda: "Mides el nodo medio: lo que queda en R2.",
  protegidoToda: "El diodo, el LED y la resistencia se reparten el voltaje.",
} as const;

export const TRAMO: Record<Tramo, { etiqueta: string; texto: string }> = {
  nada: { etiqueta: "Nada", texto: "Aquí no hay voltaje." },
  parte: { etiqueta: "Parte", texto: "Aquí hay una parte del voltaje de la batería." },
  toda: { etiqueta: "Toda", texto: "Aquí está casi todo el voltaje: el camino está cortado." },
};

/** Aguja del medidor (−60° a 60°) para la fracción de la batería que cae en el tramo. */
export const anguloTension = (fraccion: number) => -60 + 120 * Math.max(0, Math.min(1, fraccion));

/** Texto de la lectura para el aviso del panel. */
export const textoMedida = (m: Medida, circuito?: string) => {
  // LED invertido: mismo veredicto que el circuito abierto, pero la pista es la polaridad.
  const led = circuito === "invertido";
  if (m.modo === "continuidad" && (circuito === "fusible" || circuito === "fusible3") && m.punto === "pieza" && m.pasa) return T.fusibleSano; // el probador (3 mA) nunca funde un fusible: «no pasa» no ocurre
  if (m.modo === "continuidad" && (circuito === "fusible" || circuito === "fusible3") && m.punto === "carga1" && m.ohmios !== undefined) return T.calefactorOhm;
  if (m.modo === "continuidad" && m.punto === "pieza" && circuito !== "cadena" && circuito !== "abierto" && circuito !== "invertido") return m.pasa ? T.piezaSuelta : T.huecoVacio; // el hueco de la gaveta, sin pieza
  if (m.modo === "continuidad" && circuito === "diagnostico" && m.pasa && m.ohmios === 0) return T.sinFrenar; // una resistencia en corto parecía sana
  if (m.modo === "continuidad") return m.pasa ? T.pasaTexto : led ? T.ledNoPasa : T.noPasaTexto;
  if (m.tension === "toda") { // «camino cortado» solo es cierto en los circuitos de corte; el divisor y el protegido no se cortan
    if (led) return T.ledSentido;
    if (circuito === "divisor") return T.divisorToda;
    if (circuito === "protegido") return T.protegidoToda;
  }
  return TRAMO[m.tension ?? "nada"].texto;
};

/** Aviso mientras el modo está activo y no hay lectura. */
export const textoModo = (modo: ModoMedir, circuito?: string) => {
  if (circuito === "placa3") return modo === "continuidad" ? `${T.desconectada}. ${T.tocaAgujeros}` : T.tocaAgujeros; // en la placa se mide entre dos agujeros
  if (circuito === "cadena" || circuito === "diagnostico") return modo === "continuidad" ? T.tocaCada : T.tocaPieza;
  return modo === "continuidad" ? `${T.desconectada}. ${circuito === "luces" || circuito === "interruptor" ? T.tocaPieza : T.tocaHueco}`
    : circuito === "fusible" || circuito === "fusible3" ? T.fusibleAyuda : T.tocaPieza;
};

/** Estado de una medición en curso: se muestra cuando pasó MEDIR_MS y llegó la Medida con ese seq. */
/** `ms`: coste previsto al medir (en competitivo crece por zona); la Medida del árbitro manda en cuanto llega. */
export interface Midiendo { seq: number; desde: number; punto: string; ms?: number }
export const lecturaLista = (m: Midiendo, medida: Medida | undefined, ahora: number, medirMs = MEDIR_MS) =>
  ahora - m.desde >= medirMs && medida?.seq === m.seq ? medida : null;

/** Luz de validación (todas las mecánicas): verde = correcto, ámbar = poco/demasiado, rojo = se quema; null = apagado (aún no se colocó la pieza). */
export type Luz = "verde" | "ambar" | "rojo" | "gris";
export const luzValidacion = (v?: { aguja: string | null; quemado: boolean; cortocircuito?: boolean } | null): Luz | null =>
  v?.cortocircuito ? "rojo" : !v?.aguja ? null : v.quemado || v.aguja === "demasiado" ? "rojo" : v.aguja === "correcto" ? "verde" : "ambar"; // mismos colores que al medir
export const COLOR_LUZ: Record<Luz, number> = { verde: PALETA.salvia, ambar: PALETA.ambar, rojo: PALETA.coral, gris: PALETA.niebla };
export const TEXTO_LUZ: Record<Luz, string> = { verde: "Bien", ambar: "Revisa", rojo: "Mucha", gris: "-" };

/** Aguja sobre el arco de cada luz, SOLO tras CHECK (al medir, la aguja marca voltios y el dial va sin color). */
export const ANGULO_LUZ: Partial<Record<Luz, number>> = { verde: 0, ambar: 45, rojo: -45 };

/** Lo que se pinta de una medición: la cifra del aparato y lo que se midió en palabras. */
export interface LecturaVista { cifra: string; estado: string; /** Zona de color donde se pone la aguja (solo si la medida juzga la pieza puesta). */ luz?: Luz; /** Voltios medidos (para la próxima comparación «más que antes»). */ voltios?: number }
const num = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");

export const LUZ_DIAL: Record<NonNullable<Medida["dial"]>, Luz> = { correcto: "verde", poco: "ambar", demasiado: "rojo" };
/** Lo que dice la aguja sobre la pieza puesta, y qué hacer. */
function textoDial(luz: Luz, circuito?: string): string {
  if (luz === "verde") return "Aguja en VERDE: está bien. Pulsa CHECK.";
  const cambia = circuito === "luces" || circuito === "interruptor" ? "Revisa los cables." : circuito === "led" || circuito === "cabina" || circuito === "protegido" || circuito === "divisor" ? "Prueba otra resistencia." : "Prueba otra pieza.";
  return `Aguja en ${luz === "ambar" ? "AMARILLO: llega poca energía" : "ROJO: llega demasiada energía"}. ${cambia}`;
}

/**
 * Interpreta una Medida. Sin pieza propia puesta da solo el VALOR; con ella (`juzga`), la aguja va al verde, amarillo o rojo según `m.dial` del árbitro.
 * OJO: el tribunal pidió no regalar respuestas; el usuario eligió este comportamiento el 28-nov. `previa` = voltios de la última lectura en el mismo punto.
 */
export function leerMedida(m: Medida, o: { circuito?: string; volts: number; previa?: number; /** Hay una pieza del jugador puesta: la aguja la juzga (pedido del usuario, 28-nov). */ juzga?: boolean; /** Nivel 3: no se lee el valor en Ω de la resistencia (se reconoce por sus bandas). */ ocultarOhmios?: boolean }): LecturaVista {
  const texto = textoMedida(m, o.circuito);
  if (m.modo === "continuidad") return { cifra: m.pasa ? (m.ohmios !== undefined && !o.ocultarOhmios ? `Deja pasar ${num(m.ohmios)} Ω` : "Deja pasar") : "No pasa", estado: texto };
  const v = m.voltios ?? (m.fraccion ?? 0) * o.volts;
  if (o.juzga && m.dial) { const luz = LUZ_DIAL[m.dial]; return { cifra: `${num(v)} V`, estado: textoDial(luz, o.circuito), voltios: v, luz }; }
  const dif = o.previa === undefined ? null : v - o.previa;
  const delta = dif === null ? null : Math.abs(dif) < 0.05 ? "Igual que antes" : dif > 0 ? "Más que antes" : "Menos que antes";
  const cuerpo = o.circuito === "fusible" || o.circuito === "fusible3" ? T.fusibleIgual : texto;
  return { cifra: `${num(v)} V`, estado: delta ? `${delta}${delta === "Igual que antes" ? "" : ` (antes ${num(o.previa!)} V)`}. ${cuerpo}` : cuerpo, voltios: v };
}

/** Cómo se usa la HERRAMIENTA (nunca pistas del pod: es justo para ambos jugadores). Cada línea cabe en ~2 renglones a 360x640. */
export const AYUDA_USO = {
  encender: "Toca TENSIÓN o\nCONTINUIDAD para encender",
  /** Lo que dice Chispa las primeras veces (también en partidas). */
  chispa: "Toca TENSIÓN o CONTINUIDAD y una pieza. Verde es correcto. Medir no es fallo.", // corto: a 230 px llegaba a 6 líneas y tapaba el HUD
  /** Cartel de primera vez (flecha al multímetro) y rótulo de la flecha del tutorial: solo cómo se usa la herramienta. */
  cartel: "TENSIÓN: aguja en verde = correcto",
  senal: "Mide para comprobar",
  sigue: "El multímetro sigue midiendo",
  /** Indicador del coste de la próxima medida (solo si crece). */
  prox: (ms: number) => `próx. ${String(ms / 1000).replace(".", ",")} s`,
} as const;

/** Veces que se ofrece la ayuda sola por perfil. */
export const VECES_AYUDA = 3;
/** ¿Toca ofrecer la ayuda de primera vez a este alias? Cuenta la vez en `almacen` (localStorage); sin almacenamiento, nunca (no repetir sin recordar). */
export function ayudaPrimerasVeces(alias: string, almacen: Pick<Storage, "getItem" | "setItem"> | null): boolean {
  try {
    const k = `circuitsync.ayudaMultimetro.${alias.trim().toLowerCase()}`, n = Number(almacen?.getItem(k)) || 0;
    if (!almacen || n >= VECES_AYUDA) return false;
    almacen.setItem(k, String(n + 1));
    return true;
  } catch { return false; }
}
