/**
 * Pre y post test de aprendizaje (mini-piloto), sin pantalla (test/testAprendizaje.test.ts). Preguntas, claves y escala copiadas
 * de documentacion-comite/validacion-aprendizaje/PRETEST-POSTEST.md (borrador a revisar con el tutor): si cambian allí, cambiar aquí.
 * Los datos quedan en el navegador del participante; el observador los copia como una fila CSV.
 */
export type Momento = "pre" | "post";
export interface Pregunta { texto: string; opciones: [string, string, string, string]; /** Índice de la correcta (0 = A). */ ok: number }

const p = (texto: string, a: string, b: string, c: string, d: string, ok: "A" | "B" | "C" | "D"): Pregunta => ({ texto, opciones: [a, b, c, d], ok: "ABCD".indexOf(ok) });
const FUSIBLE = "Un fusible se funde y abre el circuito cuando pasa más corriente de la que aguanta.";
const LED = "un LED (cae 2 V; funciona bien entre 10 y 20 mA). ¿Qué resistencia eliges?";
const NO_ENCIENDE = "El LED no enciende ni se quema: solo deja pasar la corriente en un sentido, y así no pasa.";

export const PREGUNTAS: Record<Momento, Pregunta[]> = {
  pre: [
    p("Una batería de 9 V alimenta una resistencia de 1000 Ω. ¿Qué corriente pasa? (I = V ÷ R)", "111 mA", "9 mA", "9 A", "9 000 mA", "B"),
    p("Montas una batería de 4,5 V, una resistencia de 470 Ω y un LED, pero el LED queda al revés (el ánodo mira hacia el − de la batería). ¿Qué ocurre?",
      "El LED se quema porque recibe la corriente al revés.", "El LED enciende, pero más tenue.", "El LED enciende normal: en un LED la polaridad no importa.", NO_ENCIENDE, "D"),
    p(`${FUSIBLE} Un aparato consume normalmente 0,4 A y, si falla, pasa 1,2 A. ¿Qué fusible conviene?`, "0,25 A", "0,5 A", "2 A", "5 A", "B"),
    p("Sacas un cable de un circuito sin batería y, con el multímetro en CONTINUIDAD, la pantalla dice «Pasa». ¿Qué significa y qué mide el modo TENSIÓN?",
      "«Pasa»: la corriente puede cruzar el cable (está sano). TENSIÓN mide cuánta batería cae en la pieza que tocas.",
      "«Pasa»: el cable está cortado por dentro. TENSIÓN mide cuánta batería cae en la pieza que tocas.",
      "«Pasa»: la corriente puede cruzar el cable. TENSIÓN mide la corriente en amperios que circula.",
      "«Pasa»: hay una batería conectada al cable. TENSIÓN dice si la pieza deja pasar la corriente.", "A"),
    p(`Batería de 3,7 V, una resistencia y ${LED}`, "220 Ω", "1000 Ω", "100 Ω", "470 Ω", "C"),
    p("Una batería de 9 V alimenta dos resistencias en serie: R1 = 220 Ω y R2 = 440 Ω. ¿Cuántos voltios caen en R2?", "3 V", "4,5 V", "9 V", "6 V", "D"),
  ],
  post: [
    p("Una batería de 4,5 V alimenta una resistencia de 100 Ω. ¿Qué corriente pasa? (I = V ÷ R)", "22 mA", "45 A", "45 mA", "450 mA", "C"),
    p("Un compañero monta una batería de 3,7 V, una resistencia de 220 Ω y un LED con el ánodo hacia el − de la batería. ¿Qué ocurre?",
      NO_ENCIENDE, "El LED se quema por la corriente invertida.", "El LED enciende tenue.", "El LED enciende normal: la polaridad del LED no importa.", "A"),
    p(`${FUSIBLE} Un motor en marcha consume 1,5 A y, si falla, pasa 4 A (no cuentes el arranque). ¿Qué fusible conviene?`, "1 A", "10 A", "5 A", "2 A", "D"),
    p("Sin batería, mides un cable quitado del circuito con el multímetro en CONTINUIDAD y la pantalla dice «No pasa». ¿Qué significa y qué mide el modo TENSIÓN?",
      "«No pasa»: el cable está sano. TENSIÓN mide cuánta batería cae en la pieza que tocas.",
      "«No pasa»: el cable está cortado por dentro. TENSIÓN mide la corriente en amperios que circula.",
      "«No pasa»: no hay batería conectada. TENSIÓN dice si la pieza deja pasar la corriente.",
      "«No pasa»: la corriente no puede cruzar el cable (está cortado por dentro). TENSIÓN mide cuánta batería cae en la pieza que tocas.", "D"),
    p(`Batería de 4,5 V, una resistencia y ${LED}`, "1000 Ω", "220 Ω", "100 Ω", "470 Ω", "B"),
    p("Una batería de 15 V alimenta dos resistencias en serie: R1 = 100 Ω y R2 = 200 Ω. ¿Cuántos voltios caen en R2?", "7,5 V", "10 V", "5 V", "15 V", "B"),
  ],
};

export const CONSENTIMIENTO = [
  "Estás invitado/a a probar «CircuitSync», un juego de electrónica básica de un proyecto de tesis de la UDLA. Harás un cuestionario corto, jugarás una partida de unos 12 minutos y contestarás otro cuestionario y unas preguntas de opinión; en total, unos 25 minutos.",
  "No se evalúa tu desempeño personal ni afecta ninguna nota: se evalúa el juego.",
  "Sin clase, usaremos solo un alias o apodo; no se pedirán tu nombre ni otros datos personales. Si entras con el código de tu docente, se usa el nombre corto que elijas de su lista (por ejemplo, «Ana P.»). Si juegas un duelo en línea, tu alias o nombre corto y sus resultados se guardan en un servidor y el docente puede verlos (mira PRIVACIDAD en el menú). Los resultados se reportarán de forma agregada, para fines académicos.",
  "Tu participación es voluntaria: puedes no responder cualquier pregunta o retirarte en cualquier momento sin consecuencia.",
  "Los resultados son un indicio exploratorio con pocas personas y no prueban por sí solos que el juego enseñe.",
];
export const PERFIL = [
  { texto: "¿Ya sabías electrónica básica?", opciones: ["sí", "algo", "no"] },
  { texto: "¿Juegas videojuegos con frecuencia?", opciones: ["sí", "a veces", "no"] },
];
export const PERCEPCION = ["El juego me sirvió para aprender.", "Las instrucciones del juego fueron claras.", "Tengo ganas de seguir practicando con el juego."];
export const ABIERTA = "¿Qué fue lo más confuso?";

/** Respuestas de una prueba: índice elegido por pregunta, o null si la dejó en blanco (puede: la participación es voluntaria). */
export type Respuestas = (number | null)[];
export const puntaje = (m: Momento, r: Respuestas) => PREGUNTAS[m].filter((q, i) => r[i] === q.ok).length;

export interface Registro {
  alias: string;
  perfil: string[];
  pre: Respuestas; fechaPre: string;
  /** Partidas del perfil al hacer el pretest: el postest se abre cuando haya jugado al menos una más. */
  partidasPre: number;
  post?: Respuestas; fechaPost?: string; percepcion?: (number | null)[]; confuso?: string;
}
export type Etapa = "pre" | "jugar" | "post" | "hecho";
export const etapa = (r: Registro | null, partidas: number): Etapa => (!r ? "pre" : r.post ? "hecho" : partidas > r.partidasPre ? "post" : "jugar");

type Disco = Pick<Storage, "getItem" | "setItem"> | null;
const clave = (alias: string) => `circuitsync.test.${alias.trim().toLowerCase()}`;
export function cargarRegistro(alias: string, disco: Disco): Registro | null {
  try { const t = disco?.getItem(clave(alias)); return t ? (JSON.parse(t) as Registro) : null; } catch { return null; }
}
export function guardarRegistro(r: Registro, disco: Disco): boolean {
  try { disco?.setItem(clave(r.alias), JSON.stringify(r)); disco?.setItem(ALIAS_TEST, r.alias); return !!disco; } catch { return false; }
}
const ALIAS_TEST = "circuitsync.test.alias";
/** Alias del último test guardado aquí: tras recargar, la segunda parte se retoma con el mismo. */
export function ultimoAliasTest(disco: Disco): string {
  try { return disco?.getItem(ALIAS_TEST) ?? ""; } catch { return ""; }
}

const letra = (r: Respuestas) => r.map((x) => (x === null ? "-" : "ABCD"[x])).join("");
const celda = (v: unknown) => { const s = String(v ?? ""); return /[;"\n]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : "") + s.replace(/"/g, '""')}"` : s; }; // sin fórmulas al abrir en una hoja de cálculo
export const CABECERA_CSV = "alias;perfil_electronica;perfil_juegos;pre;post;diferencia;utilidad;claridad;ganas;lo_mas_confuso;respuestas_pre;respuestas_post;fecha_pre;fecha_post";
/** Una fila para la hoja de captura (sección 7 del documento). */
export function filaCSV(r: Registro): string {
  const pre = puntaje("pre", r.pre), post = r.post ? puntaje("post", r.post) : undefined;
  return [r.alias, r.perfil[0], r.perfil[1], pre, post ?? "", post === undefined ? "" : post - pre, ...[0, 1, 2].map((i) => r.percepcion?.[i] ?? ""),
    r.confuso ?? "", letra(r.pre), r.post ? letra(r.post) : "", r.fechaPre, r.fechaPost ?? ""].map(celda).join(";");
}
