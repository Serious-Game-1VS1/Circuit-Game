/**
 * Multímetro del Taller, sin Phaser (se prueba en test/multimetro.test.ts): textos y aguja a partir
 * de la Medida del árbitro. Medir cuesta ~1 s en todos los modos (MEDIR_MS; manda Medida.medirMs del árbitro) y no cuenta como «Probar».
 * Textos de diseno-taller/prototipo-v3/textos.js (T.medidor, T.ayudas) salvo los marcados.
 */
import { PALETA, CSS } from "./paleta";
import type { Dial, Medida, ModoMedir, Tramo } from "../../spike/src/protocol";

export const MEDIR_MS = 1000;

/** Cadena (pieza muerta) en el nivel 1 en solitario: solo continuidad. `libre` (multijugador o nivel 2-3) deja medir tensión también. */
export const modoBloqueado = (circuito: string | undefined, modo: "tension" | "continuidad", libre = false) => !libre && circuito === "cadena" && modo === "tension";

export const T = {
  soloContinuidad: "En esta falla mide continuidad.",
  tension: "Tensión",
  continuidad: "Continuidad",
  ayuda: "Toca un modo y luego una pieza para medir.",
  tocaPieza: "Toca una pieza para medirla.",
  // Continuidad = sin tensión y con la pieza fuera del circuito (como con un multímetro real).
  quitaPieza: "Quita la pieza para medir continuidad.",
  quitada: "Pieza quitada. Toca el hueco para medir.",
  tocaHueco: "Quita la pieza y toca el hueco.",
  huecoVacio: "Hueco vacío: no pasa. Ahí va la pieza.",
  piezaSuelta: "Pieza suelta: mides solo ella.",
  midiendo: "Midiendo…",
  desconectada: "Batería desconectada para medir",
  pasaTexto: "Pasa: la corriente cruza la pieza.",
  noPasaTexto: "No pasa: pieza cortada por dentro.",
  // sin entrada en textos.js: el árbitro necesita la pieza o el montaje puesto para medir.
  // Con gaveta (sin placa) lo que falta es elegir; con placa, colocar y cablear. 
  sinEleccion: "Elige una opción y toca la pieza.",
  // Reactor: el multímetro no mide amperios. Con el consumo normal, un fusible que corta solo (0,5 A) lee toda la batería en sus bornes.
  fusibleSano: "Pasa, pero no dice cuánto aguanta.",
  fusibleIgual: "Aún sin veredicto: pulsa CHECK.", // el 1 A y el 3 A leen igual (sin `dial`): no se dice «bien»; solo la falla los separa
  calefactorOhm: "Calefactor: I es V/Ω. Aguanta más.",
  fusibleAyuda: "Toca fusible o calefactor. Toda la batería: cortó solo.",
  sinMontaje: "Coloca y cablea antes de medir.",
  ledSentido: "Cae casi toda en el LED: mira su sentido.",
  ledNoPasa: "No pasa: el LED va en un solo sentido.",
  divisorToda: "Mides el nodo medio: lo que queda en R2.",
  protegidoToda: "Cae casi toda: la comparten el diodo, el LED y la resistencia.",
} as const;

export const TRAMO: Record<Tramo, { etiqueta: string; texto: string }> = {
  nada: { etiqueta: "Nada", texto: "Aquí no cae tensión." },
  parte: { etiqueta: "Parte", texto: "Aquí cae parte de la batería." },
  toda: { etiqueta: "Toda", texto: "Cae casi toda: el camino está cortado." },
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
  if (m.modo === "continuidad") return m.pasa ? T.pasaTexto : led ? T.ledNoPasa : T.noPasaTexto;
  if (m.tension === "toda") { // «camino cortado» solo es cierto en los circuitos de corte; el divisor y el protegido no se cortan
    if (led) return T.ledSentido;
    if (circuito === "divisor") return T.divisorToda;
    if (circuito === "protegido") return T.protegidoToda;
  }
  return TRAMO[m.tension ?? "nada"].texto;
};

/** Aviso mientras el modo está activo y no hay lectura. */
export const textoModo = (modo: ModoMedir, circuito?: string) =>
  modo === "continuidad" ? `${T.desconectada}. ${circuito === "cadena" || circuito === "diagnostico" || circuito === "luces" || circuito === "interruptor" || circuito === "placa3" ? T.tocaPieza : T.tocaHueco}`
    : circuito === "fusible" || circuito === "fusible3" ? T.fusibleAyuda : T.tocaPieza;

/** Estado de una medición en curso: se muestra cuando pasó MEDIR_MS y llegó la Medida con ese seq. */
/** `ms`: coste previsto al medir (en competitivo crece por zona); la Medida del árbitro manda en cuanto llega. */
export interface Midiendo { seq: number; desde: number; punto: string; ms?: number }
export const lecturaLista = (m: Midiendo, medida: Medida | undefined, ahora: number, medirMs = MEDIR_MS) =>
  ahora - m.desde >= medirMs && medida?.seq === m.seq ? medida : null;

/** Luz de validación (todas las mecánicas): verde = correcto, ámbar = poco/demasiado, rojo = se quema; null = apagado (aún no se colocó la pieza). */
export type Luz = "verde" | "ambar" | "rojo" | "gris";
export const luzValidacion = (v?: { aguja: string | null; quemado: boolean; cortocircuito?: boolean } | null): Luz | null =>
  v?.cortocircuito ? "rojo" : !v?.aguja ? null : v.quemado ? "rojo" : v.aguja === "correcto" ? "verde" : "ambar";
export const COLOR_LUZ: Record<Luz, number> = { verde: PALETA.salvia, ambar: PALETA.ambar, rojo: PALETA.coral, gris: PALETA.niebla };
export const TEXTO_LUZ: Record<Luz, string> = { verde: "Verde", ambar: "Ámbar", rojo: "Rojo", gris: "Gris" };

/** Dial del árbitro -> luz: correcto verde ✓, poco ámbar !, demasiado rojo ✗; sin zona (la medición no la distingue) gris ?. */
export const LUZ_DIAL: Record<Dial, Luz> = { correcto: "verde", poco: "ambar", demasiado: "rojo" };
/**
 * Aguja a la altura del arco del dial que dice el estado del montaje puesto: verde (centro) = correcto, amarillo (derecha) = poco, rojo (izquierda) = se quema.
 * Los arcos del dial son fijos: con la aguja por voltaje caía en verde con un LED que se quema y en amarillo con uno correcto.
 */
export const ANGULO_LUZ: Partial<Record<Luz, number>> = { verde: 0, ambar: 45, rojo: -45 };
/** Ángulo de la aguja para una lectura de tensión: por `dial` (estado del montaje que manda el árbitro); sin él (árbitro viejo o lectura que no lo distingue), por voltaje como antes. */
export const anguloLectura = (m: Medida): number => (m.modo === "tension" && m.dial ? ANGULO_LUZ[LUZ_DIAL[m.dial]] : undefined) ?? anguloTension(m.fraccion ?? 0);
/** Qué dice cada zona del dial en cada familia: «LED con poca luz», «LED correcto», «LED se quema», «circuito abierto»… */
const DIAL: Partial<Record<string, Record<Dial, string>>> = {
  led: { poco: "LED con poca luz: llega poca corriente (resistencia muy alta).", correcto: "LED correcto: brilla bien.", demasiado: "LED se quema: llega demasiada corriente (resistencia muy baja)." },
  cabina: { poco: "LED con poca luz: llega poca corriente (resistencia muy alta).", correcto: "LED correcto: brillan bien.", demasiado: "LED se quema: llega demasiada corriente (resistencia muy baja)." },
  combinar: { poco: "LED con poca luz: llega poca corriente (resistencia muy alta).", correcto: "LED correcto: brilla bien.", demasiado: "LED se quema: llega demasiada corriente (resistencia muy baja)." },
  protegido: { poco: "LED con poca luz: llega poca corriente (resistencia muy alta).", correcto: "LED correcto: brilla bien.", demasiado: "LED se quema: llega demasiada corriente (resistencia muy baja)." },
  invertido: { poco: "Circuito abierto: el LED no deja pasar, mira su sentido.", correcto: "LED correcto: brilla bien.", demasiado: "LED se quema: llega demasiada corriente (resistencia muy baja)." },
  abierto: { poco: "Circuito abierto: no pasa corriente.", correcto: "Circuito cerrado: el LED brilla bien.", demasiado: "LED se quema: llega demasiada corriente (resistencia muy baja)." },
  cadena: { poco: "Circuito abierto o sin LED: no enciende.", correcto: "LED correcto: brilla bien.", demasiado: "LED se quema: llega demasiada corriente (resistencia muy baja)." },
  divisor: { poco: "Salida baja: llega poca tensión al Arduino.", correcto: "Salida correcta para el Arduino.", demasiado: "Salida alta: se quema el pin del Arduino." },
  luces: { poco: "Las luces reciben poca batería.", correcto: "Cada luz recibe toda la batería.", demasiado: "Cortocircuito: la batería se hunde." },
  interruptor: { poco: "El motor recibe poca corriente.", correcto: "El motor recibe lo que necesita.", demasiado: "Cortocircuito: la batería se hunde." },
  fusible3: { poco: "El fusible corta con el consumo normal.", correcto: "El fusible aguanta lo normal.", demasiado: "Cortocircuito: la batería se hunde." },
  fusible: { poco: "El fusible corta con el consumo normal.", correcto: "El fusible aguanta lo normal.", demasiado: "Cortocircuito: la batería se hunde." },
};
/** Texto de la zona del dial; undefined = sin zona (el aviso vuelve al texto del tramo o de la continuidad). */
export const textoDial = (circuito: string | undefined, dial: Dial | undefined) => (dial && DIAL[circuito ?? ""]?.[dial]) || undefined;

/** Lo que se pinta de una medición: la cifra del aparato, un estado en palabras y la luz (verde ✓ / ámbar ! / rojo ✗ / gris ?). */
export interface LecturaVista { cifra: string; estado: string; luz: Luz; /** Voltios medidos (para la próxima comparación «más que antes»). */ voltios?: number }
const num = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");

/**
 * Interpreta una Medida. La luz es UNA función de `m.dial` (la zona que el árbitro mide para la pieza puesta, la misma que daría CHECK):
 * verde = correcto, ámbar = poco, rojo = demasiado, gris = la medición no lo distingue (p. ej. un fusible que no cortó).
 * `previa` = voltios de la última lectura en el mismo punto.
 */
export function leerMedida(m: Medida, o: { circuito?: string; volts: number; previa?: number; /** Nivel 3: no se lee el valor en Ω de la resistencia (se reconoce por sus bandas). */ ocultarOhmios?: boolean }): LecturaVista {
  const luz: Luz = m.dial ? LUZ_DIAL[m.dial] : "gris", dial = textoDial(o.circuito, m.dial), texto = textoMedida(m, o.circuito);
  if (m.modo === "continuidad") {
    return { cifra: m.pasa ? (m.ohmios !== undefined && !o.ocultarOhmios ? `Cerrado ${num(m.ohmios)} Ω` : "Cerrado") : "Abierto", estado: dial ? `${m.pasa ? "Pasa" : "No pasa"}. ${dial}` : texto, luz };
  }
  const v = m.voltios ?? (m.fraccion ?? 0) * o.volts;
  const dif = o.previa === undefined ? null : v - o.previa;
  const delta = dif === null ? null : Math.abs(dif) < 0.05 ? "Igual que antes" : dif > 0 ? "Más que antes" : "Menos que antes";
  const cuerpo = dial ?? (o.circuito === "fusible" || o.circuito === "fusible3" ? T.fusibleIgual : texto);
  return { cifra: `${num(v)} V`, estado: delta ? `${delta} (antes ${num(o.previa!)} V). ${cuerpo}` : cuerpo, luz, voltios: v };
}

/** Cómo se usa la HERRAMIENTA (nunca pistas del pod: es justo para ambos jugadores). Cada línea cabe en ~2 renglones a 360x640. */
export const AYUDA_USO = {
  titulo: "MULTÍMETRO",
  lineas: [
    "TENSIÓN: cuánta batería cae en la pieza que tocas.",
    "CONTINUIDAD: sin tensión y con la pieza quitada, dice si la corriente pasa.",
    "Lee la cifra y el color de la aguja.",
    "Medir no cuenta como fallo, pero toma tiempo.",
    "En partida, cada medida en la misma zona tarda más.",
  ],
  encender: "Toca TENSIÓN o\nCONTINUIDAD para encender",
  /** Lo que dice Chispa las primeras veces (también en partidas). */
  chispa: "Toca TENSIÓN o CONTINUIDAD y luego una pieza. Medir no es fallo, pero toma tiempo.", // corto: a 230 px llegaba a 6 líneas y tapaba el HUD
  cerrar: "Entendido",
  /** Cartel de primera vez (flecha al multímetro) y rótulo de la flecha del tutorial: solo cómo se usa la herramienta. */
  cartel: "Mide con el multímetro, luego valida",
  senal: "Mide para validar",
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
