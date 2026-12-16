/**
 * Mecánica «compuerta», modo MAESTRO (boceto propuestas/BOCETO-COMPUERTA-MAESTRO.html). Se apoya en el Técnico (compuerta no tiene Experto).
 * N0 4 ENTRADAS: (A o B) y (C o D) en 16 casos (rejilla 4×4: A es el bit alto, fila i = [i&8, i&4, i&2, i&1]) con 7 cables como mucho.
 * N1 AVERÍA: el paro de emergencia del Técnico ((A o B) y no E, E NC) llega armado con dos averías, sorteadas entre 3 variantes (`AVERIAS`);
 *   se arregla con 3 cambios como mucho (cable quitado, cable puesto o pieza cambiada NA⇄NC: uno cada uno).
 * N2 ENCLAVAMIENTO: MARCHA (M, NA) y PARO (S, NC); relé K con dos contactos: R (R1-R2, mantiene la bobina a 5 V) y Q (Q1-Q2, motor a 12 V).
 *   Se prueba con la secuencia `SEC_MAESTRO` de 6 pasos: cada paso parte del estado del relé que dejó el anterior (memoria).
 * Jugada (ASCII, sin «#»; prefijo propio `m:`, no choca con el `c:` de Novato y Técnico): `m:X-Y,…` (cables, máx. 12, como `leerCables`);
 *   en N1 además `;nc:<letras>` = los pulsadores puestos NC (de A, B, E, sin repetir; vacío = todos NA; sin el sufijo = todos NA).
 *   Bornes: N0 P N A1 A2 B1 B2 C1 C2 D1 D2 · N1 P N A1 A2 B1 B2 E1 E2 · N2 P S1 S2 M1 M2 K R1 R2 Q1 Q2 P12 MOT. Otra forma → null (dato de red).
 * Física: el grafo de `analizarCompuerta`. N2: con la bobina activa se cierran R y Q; el estado del relé es el punto fijo partiendo del anterior.
 * Se quema (N2): unir 5 V y 12 V, 12 V en la bobina, o un pulsador en el camino del motor (400 mA > 100 mA).
 * Veredicto: «se quema» o «mal» en la primera fila (o paso) que falla; si cumple todas pero se pasa de cables (N0) o de cambios (N1), «mal»
 * (la pantalla dice por qué con `topeMaestro`). Cada «mal»/«se quema» resta MULTA_PROBAR_MS del nivel en 1v1 y bot (lo hace el árbitro).
 */
import type { Rnd, Veredicto } from "./comun.js";
import { analizarCompuerta, leerCables } from "./compuerta.js";

export interface EjCompuertaMaestro { tipo: "compuerta"; modo: "maestro"; nivel: number; /** N1: variante de `AVERIAS` (0..2). */ averia?: number }
type Cables = readonly (readonly [string, string])[];

/** N2: secuencia [MARCHA, PARO, ¿gira?]. */
export const SEC_MAESTRO: readonly (readonly [boolean, boolean, boolean])[] = [[false, false, false], [true, false, true], [false, false, true], [false, true, false], [false, false, false], [true, true, false]];

/**
 * Averías de N1 (dos por placa, como en el boceto). Las dos averías del boceto son «E puesto NA» y «el cable de B salta el paro» (B2-E2).
 *  0: las dos del boceto (3 cambios). 1: E puesto NA y B2 suelto (2 cambios): el informe falla en otras filas (B sola no abre).
 *  2 (nueva): el cable de B salta el paro y A puesta NC (3 cambios): una pieza BUENA mal puesta; la puerta abre sin pulsar nada, síntoma que no
 *  dan las otras dos, y enseña el error que el boceto avisa («cambiar a NC una pieza buena también rompe»).
 */
export const AVERIAS = [
  { cables: [["P", "A1"], ["P", "B1"], ["A2", "E1"], ["B2", "E2"], ["E2", "N"]], nc: "",
    logro: "Dos averías: E estaba puesto NA (un paro debe ser NC) y el cable de B saltaba el paro. Las hallaste leyendo el informe, sin recablear todo.",
    pistas: ["El informe marca ✗ con E pulsado y con A sola. Pon esas filas con los candados y mira la corriente.", "Un paro debe ser NC: conduce suelto y corta al pulsarlo. Mira el símbolo de E: si dice NA, hace lo contrario.",
      // la 3.ª ya no dice cuál es la pieza ni el cable: dice cómo encontrarlos
      "Dos averías: una pieza mal puesta (NA⇄NC) y un cable. Deja B y E con candado: verás qué cable rodea al paro."] },
  { cables: [["P", "A1"], ["P", "B1"], ["A2", "E1"], ["E2", "N"]], nc: "",
    logro: "Dos averías: E estaba puesto NA (un paro debe ser NC) y a B le faltaba su cable hasta el paro.",
    pistas: ["El informe marca ✗: con B sola no abre y con E pulsado sí abre. Son dos síntomas distintos.", "Un paro debe ser NC: conduce suelto y corta al pulsarlo. Mira el símbolo de E: si dice NA, hace lo contrario.",
      // la 3.ª ya no dice cuál es la pieza ni el cable: dice cómo encontrarlos
      "Dos averías: una pieza mal puesta (NA⇄NC) y un cable que falta. Deja B con candado y mira dónde se corta."] },
  { cables: [["P", "A1"], ["P", "B1"], ["A2", "E1"], ["B2", "E2"], ["E2", "N"]], nc: "AE",
    logro: "Dos averías: A estaba puesto NC (abría sin pulsarlo) y el cable de B saltaba el paro. E ya era NC y estaba bien.",
    pistas: ["El informe marca ✗: abre sin pulsar nada y con B y E. Si abre sola, algo conduce sin que lo toquen.", "Solo el paro (E) va NC. Mira los símbolos: un botón NC conduce suelto y abre la puerta sin pulsarlo.",
      // la 3.ª ya no dice cuál es la pieza ni el cable: dice cómo encontrarlos
      "Dos averías: una pieza mal puesta (no toques una buena) y un cable. Con B y E en candado, ¿cuál rodea a E?"] },
] as const;

/** Datos de cada nivel del boceto: pulsadores (`nc`: los NC fijos), topes, relé y textos. */
export const NIV_COMPUERTA_MAESTRO = [
  { nom: "4 ENTRADAS", p: "ABCD", nc: "", rele: false, maxCables: 7, maxCambios: 0, regla: ([a, b, c, d]: readonly boolean[]) => !!((a || b) && (c || d)), fondo: "cabina", nota: "AB filas · CD columnas",
    // prueba de aprendizaje del 15-dic: por qué 7 (es el mínimo) y cómo se lee la rejilla (ficha y cierre), sin dar el circuito
    sub: "Cada casilla combina A,B (fila) y C,D (columna): 1 = pulsado, SÍ = abre. Máximo 7 cables: el circuito más simple.", meta: "Cumple la rejilla con 7 cables o menos: el circuito más simple.",
    logro: "A y B en paralelo, en serie con C y D en paralelo: el puente entre las dos ramas cubre A+D y B+C con solo 7 cables.",
    aprende: "Aprendiste a leer la rejilla (fila = A,B; columna = C,D; SÍ = abre) y que un punto común sirve a varios caminos.",
    pistas: ["Filas: A y B; columnas: C y D. La fila 00 y la columna 00 dicen NO: hace falta un botón de cada pareja.", "Dos caminos separados (A con C, B con D) no bastan: con A y D no pasa corriente, y esa casilla dice SÍ.",
      // la 3.ª ya no dicta el circuito («A y B en paralelo a un punto; de ahí C y D»)
      "Un camino por cada SÍ gasta demasiados cables. Un borne admite varios: busca un punto que sirva a todos."] },
  { nom: "AVERÍA", p: "ABE", nc: "", rele: false, maxCables: 0, maxCambios: 3, regla: ([a, b, e]: readonly boolean[]) => !!((a || b) && !e), fondo: "espacio", nota: "1 = pulsado · E va NC",
    sub: "Otro técnico armó el paro de emergencia y falla. El informe dice en qué filas. Arréglalo con 3 cambios como mucho.", // prueba de aprendizaje del 15-dic: el informe dice las filas, no la pieza: la meta dice qué mirar (sin nombrarla)
    meta: "Arregla la avería: máx. 3 cambios. Pon cada fila ✗ con los candados y sigue la corriente.",
    logro: AVERIAS[0].logro, pistas: AVERIAS[0].pistas,
    aprende: "Aprendiste a diagnosticar: cada fila ✗ del informe, puesta con los candados, muestra dónde se tuerce la corriente." },
  { nom: "ENCLAVAMIENTO", p: "MS", nc: "S", rele: true, maxCables: 0, maxCambios: 0, regla: () => false, fondo: "capsula", nota: "M: MARCHA · S: PARO (NC)",
    sub: "M arranca el motor y debe seguir al soltarla. S (PARO) lo detiene. El relé tiene dos contactos: R y Q.", meta: "Que el motor siga solo hasta pulsar PARO.",
    logro: "El contacto R mantiene la bobina al soltar MARCHA (enclavamiento) y el PARO, en serie antes de todo, la corta. Q lleva los 400 mA del motor.",
    aprende: "Aprendiste: el enclavamiento es un contacto del relé en paralelo con MARCHA que mantiene la bobina.",
    pistas: ["R y Q cierran juntos mientras K tiene corriente. Al soltar MARCHA, ¿por dónde le sigue llegando a K?", "Si se para al soltar MARCHA, falta memoria: K debe seguir con corriente por algo que cierra el propio relé.",
      // la 3.ª ya no da la cadena «+ → S → (M o R) → K»
      "Si PARO no lo detiene, un camino a K esquiva S. Ponlo donde corte todos, también el que mantiene el relé."] },
] as const;
const nivel3 = (n: number) => Math.max(0, Math.min(2, Math.trunc(n)));
export const nivCompuertaMaestro = (nivel: number) => NIV_COMPUERTA_MAESTRO[nivel3(nivel)]!;
/** Variante de avería del ejercicio (N1); 0 si falta o es rara. */
export const averiaDe = (e: Pick<EjCompuertaMaestro, "averia">) => AVERIAS[e.averia ?? 0] ?? AVERIAS[0];
/** Textos del nivel con los de su avería (N1). */
export const textosMaestro = (e: EjCompuertaMaestro) => { const L = nivCompuertaMaestro(e.nivel); return e.nivel === 1 ? { ...L, logro: averiaDe(e).logro, pistas: averiaDe(e).pistas } : L; };

/** Bornes del nivel (en este orden se dibujan). */
export function bornesCompuertaMaestro(nivel: number): string[] {
  const L = nivCompuertaMaestro(nivel), pul = [...L.p].flatMap((k) => [k + "1", k + "2"]);
  return L.rele ? ["P", ...pul, "K", "R1", "R2", "Q1", "Q2", "P12", "MOT"] : ["P", "N", ...pul];
}
/** Filas (N0: 16, N1: 8) o pasos (N2: 6). */
export const filasMaestro = (nivel: number) => (nivCompuertaMaestro(nivel).rele ? SEC_MAESTRO.length : 1 << nivCompuertaMaestro(nivel).p.length);
/** Pulsadores pulsados en la fila (o paso) i: el primero es el bit alto. */
export function pulsadosMaestro(nivel: number, i: number): boolean[] {
  const L = nivCompuertaMaestro(nivel), n = L.p.length;
  return L.rele ? [SEC_MAESTRO[i]![0], SEC_MAESTRO[i]![1]] : Array.from({ length: n }, (_, j) => !!((i >> (n - 1 - j)) & 1));
}
/** ¿Debe abrir (o girar) en la fila/paso i? */
export const debeMaestro = (nivel: number, i: number) => (nivCompuertaMaestro(nivel).rele ? SEC_MAESTRO[i]![2] : nivCompuertaMaestro(nivel).regla(pulsadosMaestro(nivel, i)));
/** Contactos cerrados: NA pulsados y NC sueltos (`nc`: los puestos NC). */
export const cerradosMaestro = (p: string, nc: string, req: readonly boolean[]) => [...p].filter((k, j) => (nc.includes(k) ? !req[j] : req[j]));

export type QuemaMaestro = { que: "fuentes" } | { que: "bobina" } | { que: "pulsador"; k: string };
/**
 * Circuito con los contactos `cerrados`: `vp`/`vm` = nodos con 5 V / 12 V, `abre` = abre o gira (sin quemarse), `bob` = bobina activa,
 * `camino` = tramos con corriente (dibujo; contactos del relé «sR» y «sQ»). `prev` = bobina activa en el paso anterior (memoria, N2).
 */
export function circuitoMaestro(nivel: number, cables: Cables, cerrados: readonly string[], prev = false) {
  const L = nivCompuertaMaestro(nivel);
  if (!L.rele) { const r = analizarCompuerta(cables, cerrados); return { vp: r.viva, vm: new Set<string>(), abre: r.luz, bob: false, quema: null as QuemaMaestro | null, camino: r.camino }; }
  let bob = prev; // punto fijo: añadir contactos solo une más nodos, así que basta con dos vueltas
  for (let v = 0; v < 3; v++) { const nb = analizarCompuerta(cables, bob ? [...cerrados, "R", "Q"] : cerrados, "P", "K").luz; if (nb === bob) break; bob = nb; }
  const cer = bob ? [...cerrados, "R", "Q"] : cerrados, c5 = analizarCompuerta(cables, cer, "P", "K"), c12 = analizarCompuerta(cables, cer, "P12", "MOT");
  const k = c12.luz ? [...L.p].find((k) => c12.camino.has("s" + k)) : undefined;
  const quema: QuemaMaestro | null = c5.viva.has("P12") ? { que: "fuentes" } : c12.viva.has("K") ? { que: "bobina" } : k ? { que: "pulsador", k } : null;
  const camino = new Map(c12.camino);
  for (const [id, d] of c5.camino) if (!camino.has(id)) camino.set(id, d);
  return { vp: c5.viva, vm: c12.viva, abre: c12.luz && !quema, bob, quema, camino };
}

export interface FilaMaestro { i: number; req: boolean[]; abre: boolean; bob: boolean; quema: QuemaMaestro | null; ok: boolean }
/** Recorre las filas (o los pasos, con la memoria del relé) y para en la primera que falla (incluida). `nc`: pulsadores puestos NC (N1). */
export function corridaMaestro(nivel: number, cables: Cables, nc: string = nivCompuertaMaestro(nivel).nc): FilaMaestro[] {
  const L = nivCompuertaMaestro(nivel), out: FilaMaestro[] = [];
  let m = false;
  for (let i = 0; i < filasMaestro(nivel); i++) {
    const req = pulsadosMaestro(nivel, i), r = circuitoMaestro(nivel, cables, cerradosMaestro(L.p, nc, req), m);
    m = r.bob;
    const ok = !r.quema && r.abre === debeMaestro(nivel, i);
    out.push({ i, req, abre: r.abre, bob: r.bob, quema: r.quema, ok });
    if (!ok) break;
  }
  return out;
}
/** Informe de la avería (N1): ✓/✗ de cada fila con el cableado de partida, sin parar en la primera. */
export function informeAveria(e: Pick<EjCompuertaMaestro, "averia">): boolean[] {
  const a = averiaDe(e);
  return Array.from({ length: 8 }, (_, i) => { const req = pulsadosMaestro(1, i), r = circuitoMaestro(1, a.cables, cerradosMaestro("ABE", a.nc, req)); return !r.quema && r.abre === debeMaestro(1, i); });
}

const clave = ([a, b]: readonly [string, string]) => [a, b].sort().join("-");
/** Cambios respecto a la avería de partida (N1): cables quitados + puestos + piezas NA⇄NC cambiadas. 0 en los otros niveles. */
export function cambiosMaestro(e: EjCompuertaMaestro, cables: Cables, nc: string): number {
  if (e.nivel !== 1) return 0;
  const a = averiaDe(e), ini = new Set(a.cables.map(clave)), ya = new Set(cables.map(clave));
  return [...ini].filter((c) => !ya.has(c)).length + [...ya].filter((c) => !ini.has(c)).length + [..."ABE"].filter((k) => nc.includes(k) !== a.nc.includes(k)).length;
}
/** Si cumple la tabla pero se pasa del tope: «cables» (N0) o «cambios» (N1) con la cifra; si no, null. */
export function topeMaestro(e: EjCompuertaMaestro, cables: Cables, nc: string): { que: "cables" | "cambios"; n: number; max: number } | null {
  const L = nivCompuertaMaestro(e.nivel), n = cambiosMaestro(e, cables, nc);
  return L.maxCables && cables.length > L.maxCables ? { que: "cables", n: cables.length, max: L.maxCables } : L.maxCambios && n > L.maxCambios ? { que: "cambios", n, max: L.maxCambios } : null;
}

/** Cuenta atrás de cada nivel (ms) en 1v1 y bot (la práctica no tiene). Técnico 150/150/180 s. N0 +60 s: 16 casos, 4 pulsadores y economía de
 *  cables; N1 180 s: se cablea poco pero hay que leer el informe y pensar la causa; N2 +60 s sobre el relé del Técnico (dos contactos y la secuencia). */
export const LIMITE_COMPUERTA_MAESTRO_MS: readonly [number, number, number] = [210_000, 180_000, 240_000];
/** Cuánto más lento juega el bot este nivel que el Novato (multiplica su espera). */
export const BOT_COMPUERTA_MAESTRO = 1.3;
/** Lo que resta del nivel cada PROBAR fallido (1v1 y bot; en la práctica solo se cuenta el fallo). */
export const MULTA_PROBAR_MS = 15_000;

export const jugadaMaestro = (cables: Cables, nc?: string) => `m:${cables.map(([a, b]) => `${a}-${b}`).join(",")}${nc === undefined ? "" : `;nc:${nc}`}`;
/** Jugada → cables y pulsadores NC; null si no tiene la forma. */
export function leerCompuertaMaestro(e: EjCompuertaMaestro, p: string): { cables: [string, string][]; nc: string } | null {
  if (typeof p !== "string" || !p.startsWith("m:")) return null;
  const [cuerpo, sufijo, ...resto] = p.slice(2).split(";");
  if (resto.length) return null;
  let nc = nivCompuertaMaestro(e.nivel).nc as string;
  if (sufijo !== undefined) {
    if (e.nivel !== 1 || !sufijo.startsWith("nc:")) return null;
    nc = sufijo.slice(3);
    if (!/^[ABE]*$/.test(nc) || new Set(nc).size !== nc.length) return null;
  }
  const cables = leerCables("c:" + cuerpo!, bornesCompuertaMaestro(e.nivel));
  return cables ? { cables, nc } : null;
}

/** null si la jugada no tiene la forma (dato de red, sin «#n»). */
export function evaluarCompuertaMaestro(e: EjCompuertaMaestro, p: string): Veredicto | null {
  const j = leerCompuertaMaestro(e, p);
  if (!j) return null;
  const u = corridaMaestro(e.nivel, j.cables, j.nc).at(-1)!;
  if (!u.ok) return u.quema ? "se quema" : "mal";
  return topeMaestro(e, j.cables, j.nc) ? "mal" : "correcto";
}

const SOL_AVERIA = "m:P-A1,P-B1,A2-E1,B2-E1,E2-N;nc:E";
/** Solución y errores típicos del boceto. N0: dos caminos sueltos, 8 cables (cumple pero se pasa), vacío. N1: la placa tal cual, recablear todo
 *  con el paro al principio (cumple pero con muchos cambios), arreglar solo los cables. N2: R en paralelo también con PARO, sin R, vacío. */
export function candidatosCompuertaMaestro(e: EjCompuertaMaestro): string[] {
  if (e.nivel === 0) return ["m:P-A1,P-B1,A2-B2,A2-C1,C1-D1,C2-N,D2-N", "m:P-A1,P-B1,A2-C1,B2-D1,C2-N,D2-N", "m:P-A1,P-B1,A2-C1,A2-D1,B2-C1,B2-D1,C2-N,D2-N", "m:"];
  if (e.nivel === 1) { const a = averiaDe(e); return [SOL_AVERIA, jugadaMaestro(a.cables, a.nc), "m:P-E1,E2-A1,E2-B1,A2-N,B2-N;nc:E", jugadaMaestro([["P", "A1"], ["P", "B1"], ["A2", "E1"], ["B2", "E1"], ["E2", "N"]], a.nc)]; }
  return ["m:P-S1,S2-M1,M2-K,S2-R1,R2-K,P12-Q1,Q2-MOT", "m:P-S1,S2-M1,M2-K,P-R1,R2-K,P12-Q1,Q2-MOT", "m:P-S1,S2-M1,M2-K,P12-Q1,Q2-MOT", "m:"];
}

/** `rnd` llega igual en los 3 niveles (misma semilla): el N1 sortea su avería; iguales para los dos rivales. */
export function sortearCompuertaMaestro(rnd: Rnd, nivel: number): EjCompuertaMaestro {
  const n = nivel3(nivel), averia = Math.min(AVERIAS.length - 1, Math.floor(rnd() * AVERIAS.length));
  return n === 1 ? { tipo: "compuerta", modo: "maestro", nivel: n, averia } : { tipo: "compuerta", modo: "maestro", nivel: n };
}
