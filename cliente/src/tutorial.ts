/**
 * Mini-tutoriales interactivos, uno por mecánica (~1 min): cada paso pide UNA acción en el Taller y solo avanza cuando el
 * estado del juego la confirma (`avanzar`, sin Phaser; el Taller solo dibuja). Cada uno corre sobre una práctica de UN pod
 * (semilla, nivel y pod fijos; el árbitro genera el pod con `generar(semilla, nivel)[pod]`, y ese pod tiene una sola zona de la familia).
 * «Saltar» vuelve al menú; el último paso (`fin`, ya despachado el pod) ofrece el siguiente tutorial, la práctica y el menú.
 * Si cambia familias.json o el generador, las semillas se revisan con el test (tutorial.test.ts).
 */
import type { Familia as Circuito, ModoMedir } from "../../spike/src/protocol"; // Familia: incluye «diagnostico»
import type { Falta } from "./pantalla";
import { esResistencia, type Aguja } from "./vista";

/** Qué elemento del Taller se resalta en cada paso. */
export type Objetivo = "gaveta" | "tension" | "pieza" | "carga" | "contador" | "pestanas" | "multimetro" | "check" | "cadena" | "circuito";

/** Lo que el Taller sabe de la zona del tutorial (la única del pod). */
export interface EstadoTut {
  elegida?: string;
  modo: ModoMedir | null;
  /** Hay una lectura de tensión en pantalla. */
  medido: boolean;
  aguja?: Aguja | null;
  quemado: boolean;
  reparada: boolean;
  despachados: number;
  /** Familia de la zona en curso y qué le falta a la placa (null: lista para probar). */
  circuito?: Circuito;
  falta?: Falta;
  /** Veredictos de Probar y lecturas del multímetro recibidos en total; `hecho` los ve RELATIVOS al paso (ver `avanzar`). */
  pruebas: number;
  medidas: number;
  /** Cadena: ya midió una pieza que NO pasa (la muerta quedó marcada en rojo). Diagnóstico: una medida ya delató una pieza. */
  localizada?: boolean;
  /** Placa experta: ids de las piezas puestas en la placa y cuántos cables hay. */
  piezas?: string[];
  cables?: number;
  /** Turbina: interruptor encendido con el serie cableado (el motor gira antes de CHECK). */
  vivo?: boolean;
}

/** Acción que el paso deja hacer: arrastrar una pieza al hueco (solo la coloca) o CHECK (validar; el verde despacha solo); lo demás se frena con un aviso. */
export type Accion = { arrastrar: string } | "check";

/** `libre`: el paso deja tocar todo; `fin`: último paso con los botones de salida . */
export interface Paso { titulo: string; texto: string; objetivo: Objetivo; pide?: Accion; libre?: boolean; /** Dibuja el esquema «paralelo» junto al texto. */ esquema?: boolean; fin?: boolean; hecho: (e: EstadoTut) => boolean;
  /** Tiempo mínimo visible (ms); sin él, MIN_PASO_MS. Los pasos de «mirar» (`hecho` siempre true) avanzan solo por tiempo. */ dura?: number;
  /** Gesto de la mano; sin él se deduce (ver `manoDe`). */ mano?: Gesto }
export type Gesto = "tocar" | "arrastrar";
/** Gesto de la mano para el paso: el indicado; si no, arrastrar si pide arrastrar, tocar si el objetivo es un botón o la pieza; si no, ninguno. */
export const manoDe = (p: Paso): Gesto | null =>
  p.mano ?? (typeof p.pide === "object" ? "arrastrar" : ["tension", "pieza", "check"].includes(p.objetivo) ? "tocar" : null);

/** Datos de cada mini-tutorial: ids de piezas de la gaveta y estados que el Taller confirma. */
const elige = (x: string) => (e: EstadoTut) => e.elegida === x;
/** Flujo único: se arrastra la pieza al hueco rojo (solo la coloca), se puede medir gratis y CHECK valida (luz) y, en verde, el pod se despacha solo. */
const arrastra = (x: string): Accion => ({ arrastrar: x });
const SIN_FALLA = (e: EstadoTut) => e.reparada;
const QUEMADO = (e: EstadoTut) => e.quemado;
const DESPACHADO = (e: EstadoTut) => e.despachados > 0;
const MIDE_TENSION = (e: EstadoTut) => e.modo === "tension" && e.medido;
const MIDE_CONT = (e: EstadoTut) => e.modo === "continuidad" && e.medidas > 0;
/** Placa: piezas ya colocadas / cables completos. */
const PIEZAS_PUESTAS = (e: EstadoTut) => e.falta === "cablear" || e.falta === null;
const CABLEADA = (e: EstadoTut) => e.falta === null;

/** Validar: CHECK manda la pieza o el montaje puesto al árbitro (único paso con luz, penalización y espera). Vale también si ya quedó verde. */
const VALIDA = (texto: string, hecho: (e: EstadoTut) => boolean): Paso => ({ titulo: "Valida", objetivo: "check", pide: "check", hecho: (e) => hecho(e) || e.reparada, texto });
/** Tras el verde el pod se despacha solo; se conserva `pide: "check"` para que el paso espere al despacho y señala el contador. */
const CHECK: Paso = { titulo: "Check", objetivo: "contador", pide: "check", hecho: DESPACHADO, texto: "Verde: el pod se despacha solo." };
const LISTO = (texto: string): Paso => ({ titulo: "¡Listo!", objetivo: "contador", libre: true, fin: true, hecho: () => false, texto });
const MODO_TENSION = (texto: string): Paso => ({ titulo: "Tensión", objetivo: "tension", hecho: (e) => e.modo === "tension", texto });
const MODO_CONT = (texto: string): Paso => ({ titulo: "Continuidad", objetivo: "tension", hecho: (e) => e.modo === "continuidad", texto });
/** Continuidad se mide sin tensión y con la pieza fuera: quitarla (tocarla o arrastrarla) es parte del flujo. */
const QUITA: Paso = { titulo: "Quita la pieza", objetivo: "tension", hecho: (e) => e.modo === "continuidad" && !e.elegida, texto: "Toca Continuidad y quita la pieza." };

export interface Mecanica {
  id: string;
  /** Nombre de la tarjeta (≤ 12 caracteres). */
  nombre: string;
  /** Qué aprende el jugador, en una línea. */
  ensena: string;
  nivel: 1 | 2 | 3;
  semilla: number;
  /** Índice (0-4) del pod de `generar(semilla, nivel)` que se practica: tiene UNA sola zona, de la familia `circuito`. */
  pod: number;
  circuito: Circuito;
  /** Diagnóstico encendido al generar el pod (solo su tutorial: los demás conservan sus pods). */
  diagnostico?: boolean;
  pasos: Paso[];
}

export const MECANICAS: Mecanica[] = [
  // «Primeros pasos»: el mismo pod que «multimetro» (semilla 84: LED a 9 V, gaveta 220/470/1000). Frases de Chispa ≤ 8 palabras.
  // Orden: mirar → 1000 Ω → CHECK ámbar → cambiar a 470 Ω → CHECK verde → el multímetro (opcional) → despacho. La continuidad vive en «Pieza muerta».
  { id: "basico", nombre: "Primeros pasos", ensena: "Mirar, arrastrar, validar y medir: lo básico.", nivel: 1, semilla: 84, pod: 0, circuito: "led", pasos: [
    { titulo: "Problema", objetivo: "circuito", dura: 4000, hecho: () => true, texto: "Mira: LED apagado y hueco rojo." },
    { titulo: "Mover", objetivo: "gaveta", pide: arrastra("1000"), hecho: elige("1000"), texto: "Arrastra 1000 Ω al hueco." }, // con el valor: «una pieza» llevaba a probar la de 220 Ω, que el paso rechaza
    VALIDA("Pulsa CHECK.", (e) => e.aguja === "poco"),
    { titulo: "Cambia", objetivo: "gaveta", pide: arrastra("470"), hecho: elige("470"), texto: "Ámbar: poca luz. Cambia a 470 Ω." },
    VALIDA("Pulsa CHECK otra vez.", SIN_FALLA),
    // Paso de «mirar» con la aguja ya en verde: el Taller retiene el despacho hasta el paso CHECK (programarAvance).
    { titulo: "Multímetro", objetivo: "multimetro", dura: 5000, hecho: () => true, texto: "Mide tensión: aguja verde = valor bueno." },
    CHECK,
    LISTO("¡Bien! Ya sabes jugar."),
  ] },
  { id: "resistencia", nombre: "Resistencia", ensena: "La resistencia frena la corriente: ni mucha ni poca.", nivel: 1, semilla: 12, pod: 0, circuito: "led", pasos: [
    { titulo: "Falta la resistencia", objetivo: "gaveta", pide: arrastra("1000"), hecho: elige("1000"), texto: "Arrastra 1000 Ω al hueco rojo." },
    VALIDA("Pulsa CHECK. Ámbar: frena de más.", (e) => e.aguja === "poco"),
    { titulo: "Frena poco", objetivo: "gaveta", pide: arrastra("100"), hecho: elige("100"), texto: "Cambia a 100 Ω: frena poco." },
    VALIDA("Pulsa CHECK. Rojo: el LED se quema.", QUEMADO),
    { titulo: "La buena", objetivo: "gaveta", pide: arrastra("470"), hecho: elige("470"), texto: "Arrastra 470 Ω: ni mucho ni poco." },
    VALIDA("Pulsa CHECK. Verde = bien.", SIN_FALLA),
    CHECK,
    LISTO("El valor justo depende de la batería."),
  ] },
  { id: "multimetro", nombre: "Multímetro", ensena: "Medir tensión y continuidad sin gastar intentos.", nivel: 1, semilla: 84, pod: 0, circuito: "led", pasos: [
    { titulo: "Arrastra una", objetivo: "gaveta", pide: arrastra("1000"), hecho: elige("1000"), texto: "Arrastra 1000 Ω al hueco." },
    MODO_TENSION("Elige TENSIÓN (o CONTINUIDAD sin corriente). Medir es gratis."),
    { titulo: "Mide", objetivo: "pieza", hecho: MIDE_TENSION, texto: "Punta roja en la pieza: tócala y mira la aguja." },
    QUITA,
    { titulo: "Mide el hueco", objetivo: "pieza", hecho: MIDE_CONT, texto: "Toca el hueco: sin pieza no pasa." },
    { titulo: "Según la lectura", objetivo: "gaveta", pide: arrastra("470"), hecho: elige("470"), texto: "Ámbar = frena de más. Verde = valor justo: 470 Ω." },
    VALIDA("Pulsa CHECK para validar: verde = bien.", SIN_FALLA),
    CHECK,
    LISTO("Medir no gasta intentos."),
  ] },
  { id: "fusible", nombre: "Fusible", ensena: "El fusible justo aguanta lo normal y corta la falla.", nivel: 2, semilla: 2, pod: 1, circuito: "fusible", pasos: [
    { titulo: "Fusible grueso", objetivo: "gaveta", pide: arrastra("3"), hecho: elige("3"), texto: "Arrastra el de 3 A al hueco: solo lo coloca." },
    MODO_TENSION("Toca Tensión: medir es gratis."),
    { titulo: "Mide", objetivo: "pieza", hecho: MIDE_TENSION, texto: "Toca el fusible: casi no cae tensión." },
    VALIDA("Pulsa CHECK: 3 A no corta la falla.", QUEMADO),
    { titulo: "El justo", objetivo: "gaveta", pide: arrastra("1"), hecho: elige("1"), texto: "Arrastra 1 A: aguanta 0,7 A, corta 2,5 A." },
    VALIDA("Pulsa CHECK para validar: verde = bien.", SIN_FALLA),
    CHECK,
    LISTO("Aguanta lo normal, corta la falla."),
  ] },
  { id: "cadena", nombre: "Pieza muerta", ensena: "Con Continuidad se halla la pieza abierta de una cadena y se cambia por un repuesto.", nivel: 2, semilla: 1619, pod: 3, circuito: "cadena", pasos: [
    MODO_CONT("Hay una pieza muerta. Toca Continuidad."),
    { titulo: "Mide una", objetivo: "cadena", hecho: MIDE_CONT, texto: "Toca una pieza: «Pasa» = sana." },
    { titulo: "Halla la muerta", objetivo: "cadena", hecho: (e) => !!e.localizada, texto: "Sigue midiendo hasta hallar «No pasa»." },
    { titulo: "Cambia la pieza", objetivo: "cadena", pide: arrastra("r470"), hecho: (e) => !!e.elegida?.endsWith(":r470"), texto: "Arrastra el repuesto de 470 Ω al hueco." },
    VALIDA("Pulsa CHECK para validar: verde = bien.", SIN_FALLA),
    CHECK,
    LISTO("Cambia solo la pieza que no pasa."),
  ] },
  // Diagnóstico (nombre provisional): LED, 220 Ω (cortada) y cable a 4,5 V; ver el síntoma → medir → marcar. ≤ 6 pasos, ≤ 8 palabras.
  { id: "diagnostico", nombre: "Diagnóstico", ensena: "Medir el circuito armado y marcar la pieza averiada.", nivel: 1, semilla: 165, pod: 4, circuito: "diagnostico", diagnostico: true, pasos: [
    { titulo: "Síntoma", objetivo: "circuito", dura: 3500, hecho: () => true, texto: "Lee el síntoma: el LED no enciende." },
    MODO_CONT("Toca Continuidad: tienes 3 medidas."),
    { titulo: "Mide", objetivo: "cadena", hecho: (e) => !!e.localizada, texto: "Toca piezas hasta hallar «No pasa»." },
    { titulo: "Marca", objetivo: "cadena", hecho: (e) => e.elegida === "marcar:2", texto: "Toca la pieza que no pasa." },
    VALIDA("Pulsa MARCAR. Fallar solo cuesta tiempo.", SIN_FALLA),
    LISTO("Mide primero, marca después."),
  ] },
  { id: "placa", nombre: "Placa", ensena: "Luces en paralelo: si una falla, la otra sigue.", nivel: 2, semilla: 28, pod: 3, circuito: "luces", pasos: [
    { titulo: "Piezas", objetivo: "gaveta", hecho: PIEZAS_PUESTAS, texto: "Arrastra cada pieza a la placa." },
    { titulo: "Cables", objetivo: "pieza", esquema: true, hecho: CABLEADA, texto: "Une cada luz al carril + y al −." },
    MODO_TENSION("Toca Tensión: medir es gratis."),
    { titulo: "Mide", objetivo: "pieza", hecho: MIDE_TENSION, texto: "Toca una luz: la aguja mide la tensión." },
    { titulo: "Prueba", objetivo: "check", pide: "check", hecho: SIN_FALLA, texto: "Pulsa CHECK. Verde = bien." },
    { ...CHECK, esquema: true, texto: "En paralelo, una falla no apaga la otra." },
    LISTO("Cada luz tiene su propio camino."),
  ] },
  { id: "turbina", nombre: "Interruptor", ensena: "El interruptor va en serie con el motor.", nivel: 2, semilla: 10, pod: 3, circuito: "interruptor", pasos: [
    { titulo: "Piezas", objetivo: "gaveta", hecho: PIEZAS_PUESTAS, texto: "Arrastra el motor y el interruptor." },
    { titulo: "Cable +", objetivo: "pieza", hecho: (e) => (e.cables ?? 0) >= 1, texto: "ARRASTRA un cable desde el riel + (rojo) hasta el motor." },
    { titulo: "Cable medio", objetivo: "pieza", hecho: (e) => (e.cables ?? 0) >= 2, texto: "Arrastra otro: del motor al interruptor." },
    { titulo: "Cable −", objetivo: "pieza", hecho: CABLEADA, texto: "Y uno del interruptor al riel − (azul)." },
    { titulo: "Enciende", objetivo: "pieza", hecho: (e) => !!e.vivo, texto: "Toca el interruptor: el motor gira. Aún sin CHECK." },
    { titulo: "Prueba", objetivo: "check", pide: "check", hecho: SIN_FALLA, texto: "Pulsa CHECK: el motor debe girar." },
    { ...CHECK, texto: "En paralelo al motor haría corto." },
    LISTO("El interruptor va en serie."),
  ] },
  { id: "combinar", nombre: "Combinar", ensena: "Dos resistencias en serie suman; en paralelo se reparten.", nivel: 2, semilla: 136, pod: 3, circuito: "combinar", pasos: [
    { titulo: "Una sola", objetivo: "gaveta", pide: arrastra("una"), hecho: elige("una"), texto: "Arrastra «Una sola» al hueco." },
    VALIDA("Pulsa CHECK: una sola quema el LED.", QUEMADO),
    QUITA,
    { titulo: "Mide", objetivo: "pieza", hecho: MIDE_CONT, texto: "Toca el hueco: lee 220 Ω." },
    { titulo: "En paralelo", objetivo: "gaveta", pide: arrastra("paralelo"), hecho: elige("paralelo"), texto: "Arrastra «En paralelo»: baja a 110 Ω." },
    { titulo: "En serie", objetivo: "gaveta", pide: arrastra("serie"), hecho: elige("serie"), texto: "Arrastra «En serie»: suma 440 Ω." },
    VALIDA("Pulsa CHECK para validar: verde = bien.", SIN_FALLA),
    CHECK,
    LISTO("Serie suma; paralelo baja el total."),
  ] },
  { id: "divisor", nombre: "Divisor", ensena: "Dos resistencias en fila se reparten la tensión.", nivel: 2, semilla: 487, pod: 3, circuito: "divisor", pasos: [
    { titulo: "R2 de 470 Ω", objetivo: "gaveta", pide: arrastra("470"), hecho: elige("470"), texto: "Arrastra R2 de 470 Ω al hueco." },
    MODO_TENSION("Toca Tensión: mide entre R1 y R2."),
    { titulo: "Mide R2", objetivo: "pieza", hecho: MIDE_TENSION, texto: "Toca R2: la aguja mide su tensión." },
    { titulo: "R2 igual a R1", objetivo: "gaveta", pide: arrastra("220"), hecho: elige("220"), texto: "Arrastra R2 de 220 Ω: reparten por igual." },
    VALIDA("Pulsa CHECK para validar: verde = bien.", SIN_FALLA),
    CHECK,
    LISTO("El divisor reparte la tensión según las dos resistencias."),
  ] },
  { id: "protegido", nombre: "Protegido", ensena: "Diodo, LED y resistencia en serie se reparten la batería.", nivel: 2, semilla: 151, pod: 3, circuito: "protegido", pasos: [
    { titulo: "Poca R", objetivo: "gaveta", pide: arrastra("100"), hecho: elige("100"), texto: "Arrastra la más pequeña: 100 Ω." },
    VALIDA("Pulsa CHECK: pasa de más y se quema.", QUEMADO),
    MODO_TENSION("Toca Tensión: mide diodo, LED y R."),
    { titulo: "Mide", objetivo: "pieza", hecho: MIDE_TENSION, texto: "Toca una pieza: cada una toma su parte." },
    { titulo: "El diodo", objetivo: "gaveta", pide: arrastra("220"), hecho: elige("220"), texto: "Arrastra 220 Ω: a R le quedan 3,3 V." },
    VALIDA("Pulsa CHECK para validar: verde = bien.", SIN_FALLA),
    CHECK,
    LISTO("Cada pieza en serie toma su parte."),
  ] },
  // Nivel 3 «Experto»: las piezas no llevan texto de valor; se reconocen por sus bandas y por su aspecto.
  { id: "colores", nombre: "Colores", ensena: "Leer las 4 bandas de una resistencia: cifra, cifra, ceros y tolerancia.", nivel: 3, semilla: 16, pod: 2, circuito: "led", pasos: [
    { titulo: "Marrón-negro-rojo", objetivo: "gaveta", pide: arrastra("1000"), hecho: elige("1000"), texto: "Cifra, cifra, ceros: 1-0-00 = 1 kΩ. Arrástrala." },
    VALIDA("Pulsa CHECK: ámbar, frena de más.", (e) => e.aguja === "poco"),
    { titulo: "Marrón-negro-marrón", objetivo: "gaveta", pide: arrastra("100"), hecho: elige("100"), texto: "Marrón-negro-marrón = 100 Ω. Arrástrala." },
    VALIDA("Pulsa CHECK: rojo, frena poco.", QUEMADO),
    { titulo: "Amarillo-violeta", objetivo: "gaveta", pide: arrastra("470"), hecho: elige("470"), texto: "Amarillo-violeta-marrón = 470 Ω. Es la justa." },
    VALIDA("Pulsa CHECK para validar: verde = bien.", SIN_FALLA),
    CHECK,
    LISTO("Dorado = tolerancia de 5 %."),
  ] },
  { id: "fusibles", nombre: "Fusibles", ensena: "Elegir el fusible por su tamaño, marca (F rápido, T lento) y color.", nivel: 3, semilla: 27, pod: 2, circuito: "fusible3", pasos: [
    { titulo: "Cuchilla marrón", objetivo: "gaveta", pide: arrastra("car:7.5"), hecho: elige("car:7.5"), texto: "Cuchilla marrón = 7,5 A. Arrástrala." },
    VALIDA("Pulsa CHECK: 7,5 A no corta los 2,3 A.", QUEMADO),
    { titulo: "Vidrio rápido", objetivo: "gaveta", pide: arrastra("5x20F:2"), hecho: elige("5x20F:2"), texto: "Vidrio F2: rápido, 2 A. Arrástralo." },
    VALIDA("Pulsa CHECK: la F se funde al arrancar.", (e) => e.aguja === "poco"),
    { titulo: "Vidrio lento", objetivo: "gaveta", pide: arrastra("5x20T:2"), hecho: elige("5x20T:2"), texto: "Arrastra T2: lento, aguanta el arranque." },
    VALIDA("Pulsa CHECK para validar: verde = bien.", SIN_FALLA),
    CHECK,
    LISTO("Colores de cuchilla: mira Aprender."),
  ] },
  // Placa experta (placa3): «Enciende el LED con el interruptor» a 5 V; gavetas con diodo, capacitor y una resistencia de más (sobrantes).
  { id: "placaExperta", nombre: "Placa exp.", ensena: "Resolver un problema en la protoboard usando solo las piezas necesarias.", nivel: 3, semilla: 32, pod: 4, circuito: "placa3", pasos: [
    { titulo: "Gavetas", objetivo: "gaveta", hecho: (e) => !!e.piezas?.some((p) => p.startsWith("S:")), texto: "Arrastra el interruptor a la placa." },
    { titulo: "Solo lo necesario", objetivo: "gaveta", hecho: (e) => !!e.piezas?.some((p) => p.startsWith("R:")) && !!e.piezas?.some((p) => p.startsWith("L:")), texto: "Pon una resistencia y el LED." },
    { titulo: "Cables", objetivo: "pieza", hecho: (e) => (e.cables ?? 0) >= 2, texto: "Une los rieles + y − con cables." },
    { titulo: "Medir", objetivo: "gaveta", hecho: (e) => e.modo === "tension", texto: "Pestaña Medir, luego Tensión." },
    { titulo: "Mide", objetivo: "pieza", hecho: MIDE_TENSION, texto: "Toca dos agujeros: mide en el LED." },
    VALIDA("Pulsa CHECK: verde = cumple el problema.", SIN_FALLA),
    CHECK,
    LISTO("Usa solo lo que pide el problema."),
  ] },
];

export const mecanica = (id: string): Mecanica | undefined => MECANICAS.find((m) => m.id === id);
/** Id del tutorial que sigue a `id` en MECANICAS; null si es el último (o no existe). */
export const siguiente = (id: string): string | null => {
  const k = MECANICAS.findIndex((m) => m.id === id);
  return k < 0 ? null : MECANICAS[k + 1]?.id ?? null;
};

/** Tiempo mínimo que se ve cada paso aunque su condición ya se cumpla (ms). */
export const MIN_PASO_MS = 1400;

export interface Tutorial { pasos: Paso[]; i: number; activo: boolean; id: string; /** Instante (ms) en que se mostró el paso actual. */ desde: number;
  /** Contadores `pruebas`/`medidas` cuando se cumplió el paso anterior: lo posterior es un evento nuevo. */ p0: number; m0: number;
  /** Contadores en el instante en que el paso actual se cumplió (se anota en `avanzar`, que lo muta). */ listo: { p: number; m: number } | null }

/** `desde`: reloj (Date.now) en que se muestra el paso 1; con 0 el primer `avanzar` lo saltaría sin verse. */
export const iniciar = (id: string, desde = 0): Tutorial => {
  const m = mecanica(id);
  if (!m) throw new Error(`tutorial desconocido: ${id}`);
  return { pasos: m.pasos, i: 0, activo: true, id, desde, p0: 0, m0: 0, listo: null };
};
export const actual = (t: Tutorial) => t.pasos[t.i]!;
export const esUltimo = (t: Tutorial) => t.i === t.pasos.length - 1;
/** ¿Muestra los botones de salida («Jugar práctica»)? */
export const esFin = (t: Tutorial) => !!actual(t).fin;
/** Avanza UN paso por llamada si el estado confirma el actual y lleva ≥ `dura` (o MIN_PASO_MS, 1,4 s) visible (nunca pasa del último): ningún número se salta. */
export function avanzar(t: Tutorial, e: EstadoTut, ahora = t.desde + MIN_PASO_MS): Tutorial {
  const hecho = cumple(t, e);
  t.listo = hecho ? t.listo ?? { p: e.pruebas, m: e.medidas } : null; // mutación a propósito: conserva la identidad de `t` cuando no avanza
  return t.i < t.pasos.length - 1 && ahora - t.desde >= (actual(t).dura ?? MIN_PASO_MS) && hecho ? { ...t, i: t.i + 1, desde: ahora, p0: t.listo!.p, m0: t.listo!.m, listo: null } : t;
}
/** Un toque en un paso de «mirar» (con `dura`, sin acción pedida) lo da por visto: el siguiente `avanzar` ya no espera. */
export const adelantar = (t: Tutorial): Tutorial => (t.activo && actual(t).dura && !actual(t).pide ? { ...t, desde: -Infinity } : t);
/**
 * ¿El juego ya confirma el paso actual? Una zona reparada (o un pod despachado) implica hechos todos los pasos previos a Despachar:
 * un jugador rápido que elige y prueba casi a la vez no deja el tutorial clavado en un paso cuyo evento ya pasó.
 */
const cumple = (t: Tutorial, e: EstadoTut) => {
  const p = actual(t);
  return ((e.reparada || e.despachados > 0) && !p.fin && p.pide !== "check") || p.hecho(rel(t, e));
};
/** El estado que ve `hecho`: pruebas y medidas contadas desde que se cumplió el paso anterior (una acción hecha antes no avanza este paso). */
const rel = (t: Tutorial, e: EstadoTut): EstadoTut => ({ ...e, pruebas: e.pruebas - t.p0, medidas: e.medidas - t.m0 });
const coincide = (pide: Accion | undefined, a: Accion) => JSON.stringify(pide) === JSON.stringify(a);
/**
 * null si el paso deja hacer `a`; si no, el aviso. Fuera del tutorial (o tras «Saltar») todo vale.
 * Con `e`, si el paso actual ya se cumple también vale la acción del siguiente (un jugador rápido no espera los 1,4 s de `avanzar`; nunca más de un paso adelante).
 */
export function permite(t: Tutorial | null, a: Accion, e?: EstadoTut): string | null {
  if (!t?.activo || actual(t).libre || coincide(actual(t).pide, a)) return null;
  // En «Valida» se puede volver a poner la pieza del paso anterior (si se devolvió a la gaveta no quedaba forma de seguir).
  if (actual(t).pide === "check" && t.i > 0 && coincide(t.pasos[t.i - 1]!.pide, a)) return null;
  // Tras un CHECK sin verde se puede corregir: volver a colocar piezas (en cables y pestañas el velo ya deja actuar).
  if (e && actual(t).pide === "check" && e.pruebas > 0 && !e.reparada) return null;
  if (e && t.i < t.pasos.length - 1 && cumple(t, e) && coincide(t.pasos[t.i + 1]!.pide, a)) return null;
  return actual(t).texto; // la frase del paso dice qué hacer («Ahora toca: Mover» no lo decía)
}
export const saltar = (t: Tutorial): Tutorial => ({ ...t, activo: false });

// --- «Primeros pasos» automático: se ofrece UNA vez por alias (el Taller lo marca al arrancarlo, aunque se salte); siempre se repite desde Aprender ---
type Disco = Pick<Storage, "getItem" | "setItem"> | null;
const claveBasico = (alias: string) => `circuitsync.primerosPasos.${alias.trim().toLowerCase()}`;
/** ¿Ya se le ofreció a este alias? Sin almacenamiento cuenta como visto (no insistir sin poder recordar). */
export function basicoVisto(alias: string, almacen: Disco): boolean {
  try { return !almacen || almacen.getItem(claveBasico(alias)) === "1"; } catch { return true; }
}
export function marcarBasicoVisto(alias: string, almacen: Disco): void {
  try { almacen?.setItem(claveBasico(alias), "1"); } catch { /* sin disco */ }
}
/** JUGAR SOLO: ¿lanzar `basico` en lugar de la partida? Nunca en el duelo en línea. No marca: el Taller lo marca al arrancar (si `practicar` falla, se vuelve a ofrecer). */
export function ofrecerBasico(alias: string, almacen: Disco, enLinea = false): boolean {
  if (enLinea || basicoVisto(alias, almacen)) return false;
  return true;
}
export const textoPaso = (t: Tutorial) => `${(mecanica(t.id)?.nombre ?? t.id).toUpperCase()} ${t.i + 1}/${t.pasos.length} ${actual(t).titulo}`;

// --- Guía en partida: aviso corto y NO bloqueante la primera vez que el jugador ve una mecánica (y, dentro, la medida que estrena) ---
/** Clave de mecánica de una zona: en nivel 3 las resistencias se leen por bandas («colores»); si no, la familia. */
type ClaveMec = Circuito | "colores";
const claveMec = (c: Circuito, nivel?: number): ClaveMec => (nivel === 3 && esResistencia(c) ? "colores" : c);
/** Tutorial de Aprender que enseña la misma mecánica (completarlo cuenta como visto). */
const APRENDER: Partial<Record<ClaveMec, string>> = { led: "resistencia", fusible: "fusible", cadena: "cadena", diagnostico: "diagnostico", luces: "placa", interruptor: "turbina", combinar: "combinar", divisor: "divisor", protegido: "protegido", fusible3: "fusibles", placa3: "placaExperta", colores: "colores" };
export type MedidaGuia = "tension" | "continuidad";
/** Medida que estrena cada familia. */
export const MEDIDA_DE: Record<Circuito, MedidaGuia> = { led: "tension", cabina: "tension", protegido: "tension", divisor: "tension", combinar: "tension", luces: "tension", interruptor: "tension", placa3: "tension",
  fusible: "continuidad", perilla: "tension", fusible3: "continuidad", abierto: "continuidad", invertido: "continuidad", cadena: "continuidad", diagnostico: "continuidad" };
/** Tutoriales de Aprender que ya enseñan cada medida. */
const APRENDER_MEDIDA: Record<MedidaGuia, string[]> = { tension: ["basico", "multimetro", "fusible", "placa", "divisor", "protegido", "placaExperta"], continuidad: ["multimetro", "cadena", "combinar", "diagnostico"] }; // «basico» ya no mide continuidad
/** Textos de la guía (2 pasos por mecánica): cómo funciona la mecánica, nunca la respuesta del pod. */
const GUIA_MEC: Record<ClaveMec, { titulo: string; pasos: string[] }> = {
  perilla: { titulo: "Perilla", pasos: ["Gira la perilla con el dedo.", "Más Ω, menos corriente. Aguja en verde."] },
  led: { titulo: "Resistencia", pasos: ["Hueco rojo: arrastra una resistencia.", "Más Ω, más freno. Verde = bien."] },
  cabina: { titulo: "Cabina", pasos: ["Una resistencia frena la corriente.", "Más Ω, más freno. Pulsa CHECK."] },
  protegido: { titulo: "Protegido", pasos: ["Diodo, LED y R reparten la batería.", "Elige la R que deja al LED su parte."] },
  divisor: { titulo: "Divisor", pasos: ["Dos resistencias en fila se reparten la tensión.", "R1 viene puesta: arrastra R2."] },
  combinar: { titulo: "Combinar", pasos: ["En serie suman; en paralelo bajan.", "Arrastra una forma de unirlas."] },
  luces: { titulo: "Placa", pasos: ["Arrastra cada pieza a la placa.", "Une con cables al + y al −."] },
  interruptor: { titulo: "Interruptor", pasos: ["Arrastra el motor y el interruptor a la placa.", "El interruptor va en serie con el motor."] },
  fusible: { titulo: "Fusible", pasos: ["Aguanta lo normal, corta la falla.", "A = lo que aguanta."] },
  fusible3: { titulo: "Fusibles", pasos: ["Elige por tamaño, marca y color.", "Que aguante el consumo normal."] },
  abierto: { titulo: "Cable roto", pasos: ["Un cable cortado frena la corriente.", "Empalma el corte o déjalo."] },
  invertido: { titulo: "LED girado", pasos: ["El LED solo conduce en un sentido.", "Gíralo o déjalo como está."] },
  cadena: { titulo: "Pieza muerta", pasos: ["Una pieza de la fila no deja pasar corriente.", "«No pasa» = muerta: repónla."] },
  placa3: { titulo: "Placa experta", pasos: ["Lee el globo: usa solo lo necesario.", "Cada tira de 5 agujeros es un punto."] },
  diagnostico: { titulo: "Diagnóstico", pasos: ["Mide, toca la averiada y pulsa MARCAR.", "Tienes 3 medidas por zona."] },
  colores: { titulo: "Colores", pasos: ["Las resistencias no traen su valor escrito.", "Bandas 1 y 2: cifras; la 3: ceros."] },
};
const GUIA_MEDIDA = (m: MedidaGuia, c: Circuito) => m === "tension"
  ? { titulo: "Medir tensión", pasos: ["Elige TENSIÓN (o CONTINUIDAD si no hay corriente).", "Punta roja en la pieza: tócala.", "Aguja verde: valor correcto. Ámbar: poco. Rojo: demasiado."], focos: ["tension", "pieza", "multimetro"] as Objetivo[] }
  : { titulo: "Medir continuidad", pasos: [c === "cadena" || c === "diagnostico" ? "Toca CONTINUIDAD y mide cada pieza." : "Toca CONTINUIDAD, quita la pieza y mide."], focos: ["tension", "pieza"] as Objetivo[] };

/** `focos[i]`: qué ilumina el velo (y señala la flecha) en el paso i; `cont`: el botón de modo es Continuidad. */
export interface AvisoGuia { id: string; titulo: string; pasos: string[]; focos: Objetivo[]; cont?: boolean }
/** Ids que guarda la guía en Perfil.tutoriales: «mec-<clave>» y «med-<medida>». */
export const idGuiaValido = (id: string) => /^mec-/.test(id) ? Object.hasOwn(GUIA_MEC, id.slice(4)) : /^med-/.test(id) ? Object.hasOwn(APRENDER_MEDIDA, id.slice(4)) : true;
/**
 * Avisos de la guía para la zona (familia `c`, nivel del pod) según lo ya visto, en orden: la mecánica nueva y, solo si es nueva,
 * la medida que estrena si aún no se enseñó. Vacío = nada que mostrar. Aprender cuenta como visto.
 */
export function guiaPartida(c: Circuito, nivel: number | undefined, vistos: readonly string[], enLinea = false): AvisoGuia[] {
  if (enLinea) return []; // en el duelo 1v1 el reloj no se pausa: no hay guía y NO se marca como vista (sale en Jugar solo / Aprender)
  const k = claveMec(c, nivel), a = APRENDER[k];
  if (vistos.includes(`mec-${k}`) || (a && vistos.includes(a)) || (k === "led" && vistos.includes("basico"))) return []; // «Primeros pasos» ya enseña el LED
  const m = MEDIDA_DE[c], medida: AvisoGuia[] = vistos.includes(`med-${m}`) || APRENDER_MEDIDA[m].some((x) => vistos.includes(x)) ? [] : [{ id: `med-${m}`, ...GUIA_MEDIDA(m, c), cont: m === "continuidad" }];
  // Un solo globo para la mecánica (el primer paso de su texto); la medida que estrena sí lleva todos sus pasos (cómo medir y leer la aguja).
  const mec: AvisoGuia = { id: `mec-${k}`, ...GUIA_MEC[k], focos: ["circuito", "gaveta"] };
  return [{ ...mec, pasos: mec.pasos.slice(0, 1), focos: mec.focos.slice(0, 1) }, ...medida.map((a): AvisoGuia => ({ ...a, focos: a.focos.slice(0, a.pasos.length) }))];
}
