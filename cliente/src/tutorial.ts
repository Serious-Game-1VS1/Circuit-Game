/**
 * Mini-tutoriales interactivos, uno por mecánica (~1 min): cada paso pide UNA acción en el Taller y solo avanza cuando el
 * estado del juego la confirma (`avanzar`, sin Phaser; el Taller solo dibuja). Cada uno corre sobre una práctica de UN pod
 * (semilla, nivel y pod fijos; el árbitro genera el pod con `generar(semilla, nivel)[pod]`, y ese pod tiene una sola zona de la familia).
 * «Saltar» vuelve al menú; el último paso (`fin`, ya despachado el pod) ofrece el siguiente tutorial, la práctica y el menú.
 * Si cambia familias.json o el generador, las semillas se revisan con el test (tutorial.test.ts).
 */
import { DIAGNOSTICO_CLIENTE } from "./config";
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
  /** Placa: lo armado ya está bien conectado (pistaPlaca): el paso de cables no avanza antes. */
  completo?: boolean;
  /** Turbina: interruptor encendido con el serie cableado (el motor gira antes de CHECK). */
  vivo?: boolean;
}

/** Acción que el paso deja hacer: arrastrar una pieza al hueco (solo la coloca) o CHECK (validar; el verde despacha solo); lo demás se frena con un aviso. */
export type Accion = { arrastrar: string } | "check";

/** `libre`: el paso deja tocar todo; `fin`: último paso con los botones de salida . */
export interface Paso { titulo: string; texto: string; objetivo: Objetivo; pide?: Accion; libre?: boolean; /** Dibuja el esquema «paralelo» junto al texto. */ esquema?: boolean; fin?: boolean; hecho: (e: EstadoTut) => boolean;
  /** Tiempo mínimo visible (ms); sin él, MIN_PASO_MS. Los pasos de «mirar» (`hecho` siempre true) avanzan solo por tiempo. */ dura?: number;
  /** Gesto de la mano; sin él se deduce (ver `manoDe`). */ mano?: Gesto;
  /** Reto: `texto` no dice qué pieza va; deja probar cualquiera y esta frase (con la respuesta) sale tras FALLOS_RETO intentos errados. */ ayuda?: string }
export type Gesto = "tocar" | "arrastrar";
/** Gesto de la mano para el paso: el indicado; si no, arrastrar si pide arrastrar, tocar si el objetivo es un botón o la pieza; si no, ninguno. */
export const FALLOS_RETO = 2;
/** ¿Ya se puede decir y señalar la pieza? Siempre fuera de un reto; en un reto, tras FALLOS_RETO intentos errados. */
export const revela = (p: Paso, _fallos: number) => !p.ayuda; // en un reto la mano nunca señala la pieza (tribunal, 26-nov)
/** Frase del paso: el reto, o la ayuda con la respuesta cuando ya falló dos veces. */
export const textoGuia = (p: Paso, fallos: number) => (p.ayuda && fallos >= FALLOS_RETO ? p.ayuda : p.texto);
/** Qué decir tras poner una pieza errada en un reto (null: no es un reto o la pieza es la buena). En resistencias del LED se orienta con «más / menos». */
export function pistaReto(p: Paso, puesta: string, circuito: Circuito, fallos: number): string | null {
  if (!p.ayuda || typeof p.pide !== "object" || puesta === p.pide.arrastrar) return null;
  if (fallos >= FALLOS_RETO) return p.ayuda;
  if (circuito === "led" || circuito === "cabina" || circuito === "protegido")
    return Number(puesta) > Number(p.pide.arrastrar) ? "Frena de más: prueba menos Ω." : "Frena poco: prueba más Ω.";
  return "Esa no es. Piensa otra vez.";
}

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
/** Placa libre: piezas de un tipo («F:», «M:»…) ya puestas en la placa. */
const cuantas = (e: EstadoTut, tipo: string) => e.piezas?.filter((p) => p.startsWith(tipo)).length ?? 0;

/** Validar: CHECK manda la pieza o el montaje puesto al árbitro (único paso con luz, penalización y espera). Vale también si ya quedó verde. */
const VALIDA = (texto: string, hecho: (e: EstadoTut) => boolean): Paso => ({ titulo: "Valida", objetivo: "check", pide: "check", hecho: (e) => hecho(e) || e.reparada, texto });
/** Tras el verde el pod se despacha solo; se conserva `pide: "check"` para que el paso espere al despacho y señala el contador. */
const CHECK: Paso = { titulo: "Check", objetivo: "contador", pide: "check", hecho: DESPACHADO, texto: "Siguiente paso: espera el despacho." };
const LISTO = (texto: string): Paso => ({ titulo: "¡Listo!", objetivo: "contador", libre: true, fin: true, hecho: () => false, texto });
const MODO_TENSION = (texto: string): Paso => ({ titulo: "Tensión", objetivo: "tension", hecho: (e) => e.modo === "tension", texto });
const MODO_CONT = (texto: string): Paso => ({ titulo: "Continuidad", objetivo: "tension", hecho: (e) => e.modo === "continuidad", texto });
/** Continuidad se mide sin tensión y con la pieza fuera: quitarla (tocarla o arrastrarla) es parte del flujo. */
const QUITA: Paso = { titulo: "Quita la pieza", objetivo: "tension", hecho: (e) => e.modo === "continuidad" && !e.elegida, texto: "Siguiente paso: pulsa CONTINUIDAD y quita la pieza." };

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

const TODAS: Mecanica[] = [
  // Regla de todos los tutoriales (20-nov): NUNCA piden una pieza equivocada para luego corregirla; van directo a la correcta, explican por qué,
  // enseñan a medir con el multímetro para confirmarla y validan con CHECK. Las semillas fijas permiten la guía exacta (solo aquí, no en pods reales).
  // «Primeros pasos»: el mismo pod que «multimetro» (semilla 84: LED a 9 V, gaveta 220/470/1000). Frases de Chispa ≤ 8 palabras.
  { id: "basico", nombre: "Primeros pasos", ensena: "Mirar, arrastrar, medir y validar: lo básico.", nivel: 1, semilla: 84, pod: 0, circuito: "led", pasos: [
    { titulo: "Problema", objetivo: "circuito", dura: 4000, hecho: () => true, texto: "Empecemos reparando el LED apagado." },
    { titulo: "Mover", objetivo: "gaveta", pide: arrastra("470"), hecho: elige("470"), texto: "Siguiente paso: elige la resistencia.", ayuda: "A la R le quedan 7 V. Usa R = V ÷ I con 15 mA." }, // la correcta de entrada (9 V − 2 V del LED = 7 V sobre 470 Ω ≈ 15 mA)
    MODO_TENSION("Siguiente paso: pulsa TENSIÓN."),
    { titulo: "Mide", objetivo: "pieza", hecho: MIDE_TENSION, texto: "Siguiente paso: toca la pieza y lee V." },
    VALIDA("Siguiente paso: pulsa CHECK.", SIN_FALLA),
    CHECK,
    LISTO("¡Bien! Terminaste esta parte."),
  ] },
  { id: "resistencia", nombre: "Resistencia", ensena: "La resistencia frena la corriente: ni mucha ni poca.", nivel: 1, semilla: 12, pod: 0, circuito: "led", pasos: [
    { titulo: "Falta la resistencia", objetivo: "gaveta", pide: arrastra("470"), hecho: elige("470"), texto: "Empecemos reparando el LED: ¿qué R da 15 mA?", ayuda: "Sobran 7 V. Divide entre 0,015 A para hallar R." },
    MODO_TENSION("Siguiente paso: pulsa TENSIÓN."),
    { titulo: "Mide", objetivo: "pieza", hecho: MIDE_TENSION, texto: "Siguiente paso: toca la pieza y lee V." },
    VALIDA("Siguiente paso: pulsa CHECK.", SIN_FALLA),
    CHECK,
    LISTO("Con poca resistencia el LED se quema; con mucha casi no alumbra."),
  ] },
  { id: "multimetro", nombre: "Multímetro", ensena: "Medir tensión y continuidad sin gastar intentos.", nivel: 1, semilla: 84, pod: 0, circuito: "led", pasos: [
    MODO_CONT("Empecemos reparando el LED: pulsa CONTINUIDAD."),
    { titulo: "Mide el hueco", objetivo: "pieza", hecho: MIDE_CONT, texto: "Siguiente paso: toca el hueco vacío." },
    { titulo: "La pieza justa", objetivo: "gaveta", pide: arrastra("470"), hecho: elige("470"), texto: "Siguiente paso: pon la R que deja 15 mA.", ayuda: "9 V menos 2 V del LED. Divide entre 0,015 A." },
    MODO_TENSION("Siguiente paso: pulsa TENSIÓN."),
    { titulo: "Mide", objetivo: "pieza", hecho: MIDE_TENSION, texto: "Siguiente paso: toca la pieza y lee V." },
    VALIDA("Siguiente paso: pulsa CHECK.", SIN_FALLA),
    CHECK,
    LISTO("Medir no gasta intentos."),
  ] },
  { id: "fusible", nombre: "Fusible", ensena: "El fusible justo aguanta lo normal y corta la falla.", nivel: 2, semilla: 2, pod: 1, circuito: "fusible", pasos: [
    { titulo: "El justo", objetivo: "gaveta", pide: arrastra("1"), hecho: elige("1"), texto: "Empecemos con el fusible: aguanta 0,7 A, corta 2,5 A.", ayuda: "Debe ser mayor que 0,7 A y menor que 2,5 A." },
    MODO_TENSION("Siguiente paso: pulsa TENSIÓN."),
    { titulo: "Mide", objetivo: "pieza", hecho: MIDE_TENSION, texto: "Siguiente paso: toca el fusible y lee V." },
    VALIDA("Siguiente paso: pulsa CHECK.", SIN_FALLA),
    CHECK,
    LISTO("Uno más grande (3 A) no cortaría la falla."),
  ] },
  { id: "cadena", nombre: "Pieza muerta", ensena: "Con Continuidad se halla la pieza abierta de una cadena y se cambia por un repuesto.", nivel: 2, semilla: 1619, pod: 3, circuito: "cadena", pasos: [
    MODO_CONT("Empecemos reparando la cadena: pulsa CONTINUIDAD."),
    { titulo: "Mide una", objetivo: "cadena", hecho: MIDE_CONT, texto: "Siguiente paso: toca una: «Pasa» es sana." },
    { titulo: "Halla la dañada", objetivo: "cadena", hecho: (e) => !!e.localizada, texto: "Siguiente paso: mide hasta hallar «No pasa»." },
    { titulo: "Cambia la pieza", objetivo: "cadena", pide: arrastra("r470"), hecho: (e) => !!e.elegida?.endsWith(":r470"), texto: "Siguiente paso: pon un repuesto igual.", ayuda: "Mira el rótulo de la muerta y repón la misma." },
    VALIDA("Siguiente paso: pulsa CHECK.", SIN_FALLA),
    CHECK,
    LISTO("Cambia solo la pieza que no pasa."),
  ] },
  // Diagnóstico (nombre provisional): LED, 220 Ω (cortada) y cable a 4,5 V; ver el síntoma → medir → marcar. ≤ 6 pasos, ≤ 8 palabras.
  { id: "diagnostico", nombre: "Diagnóstico", ensena: "Medir el circuito armado y marcar la pieza averiada.", nivel: 1, semilla: 165, pod: 4, circuito: "diagnostico", diagnostico: true, pasos: [
    { titulo: "Síntoma", objetivo: "circuito", dura: 3500, hecho: () => true, texto: "Empecemos reparando el circuito: el LED no enciende." },
    MODO_CONT("Siguiente paso: pulsa CONTINUIDAD (3 medidas)."),
    { titulo: "Mide", objetivo: "cadena", hecho: (e) => !!e.localizada, texto: "Siguiente paso: mide hasta hallar «No pasa»." },
    { titulo: "Marca", objetivo: "cadena", hecho: (e) => e.elegida === "marcar:2", texto: "Siguiente paso: toca la que no pasa." },
    VALIDA("Siguiente paso: pulsa MARCAR; fallar cuesta tiempo.", SIN_FALLA),
    LISTO("Mide primero, marca después."),
  ] },
  // Averías, etapa 2 (26-nov): dos ramas en paralelo a 9 V; arriba 470 Ω + LED (sana), abajo 220 Ω, LED (abierto, pieza 4) y 220 Ω.
  { id: "ramas", nombre: "Dos ramas", ensena: "Si una rama brilla bien, la avería está en la otra.", nivel: 3, semilla: 12, pod: 4, circuito: "diagnostico", diagnostico: true, pasos: [
    { titulo: "Síntoma", objetivo: "circuito", dura: 3500, hecho: () => true, texto: "Empecemos reparando abajo: arriba ya brilla." },
    MODO_CONT("Siguiente paso: pulsa CONTINUIDAD y mide abajo."),
    { titulo: "Mide", objetivo: "cadena", hecho: (e) => !!e.localizada, texto: "Siguiente paso: mide abajo hasta «No pasa»." },
    { titulo: "Marca", objetivo: "cadena", hecho: (e) => e.elegida === "marcar:4", texto: "Siguiente paso: toca la que no pasa." },
    VALIDA("Siguiente paso: pulsa MARCAR; fallar cuesta tiempo.", SIN_FALLA),
    LISTO("Descarta lo que funciona y mide el resto."),
  ] },
  // Placa libre (26-nov): gabinetes 1 y 2 en la protoboard real; vale cualquier montaje que cumpla el objetivo (placa3.ts).
  { id: "placa", nombre: "Placa", ensena: "Focos en paralelo: si uno falla, el otro sigue.", nivel: 2, semilla: 28, pod: 3, circuito: "placa3", pasos: [
    { titulo: "Focos", objetivo: "gaveta", hecho: (e) => cuantas(e, "F:") >= 2, texto: "Empecemos con la placa: arrastra dos focos de «Otros»." },
    { titulo: "Cables", objetivo: "pieza", esquema: true, hecho: (e) => !!e.completo, texto: "Siguiente paso: une cada foco al + y al −." },
    VALIDA("Siguiente paso: pulsa CHECK.", SIN_FALLA),
    { ...CHECK, esquema: true, texto: "Siguiente paso: mira: cada foco tiene su camino." },
    LISTO("Cada foco tiene su propio camino."),
  ] },
  { id: "turbina", nombre: "Motor", ensena: "El interruptor mueve el motor y un LED con su R avisa la tensión.", nivel: 2, semilla: 10, pod: 3, circuito: "placa3", pasos: [
    { titulo: "Motor", objetivo: "gaveta", hecho: (e) => cuantas(e, "S:") > 0 && cuantas(e, "M:") > 0, texto: "Empecemos con el motor: arrastra interruptor y motor." },
    { titulo: "Aviso", objetivo: "gaveta", hecho: (e) => cuantas(e, "R:") > 0 && cuantas(e, "L:") > 0, texto: "Siguiente paso: pon una resistencia y el LED." },
    { titulo: "Cables", objetivo: "pieza", hecho: (e) => !!e.completo, texto: "Siguiente paso: cablea dos caminos de + a −." },
    VALIDA("Siguiente paso: pulsa CHECK.", SIN_FALLA),
    { ...CHECK, texto: "Siguiente paso: mira: el LED sigue encendido." },
    LISTO("El motor y el LED van cada uno por su camino."),
  ] },
  { id: "combinar", nombre: "Combinar", ensena: "Dos resistencias en serie suman, en paralelo se reparten.", nivel: 2, semilla: 136, pod: 3, circuito: "combinar", pasos: [
    MODO_CONT("Empecemos reparando la resistencia: pulsa CONTINUIDAD."),
    { titulo: "Mide", objetivo: "pieza", hecho: MIDE_CONT, texto: "Siguiente paso: toca el hueco y lee Ω." },
    { titulo: "En serie", objetivo: "gaveta", pide: arrastra("serie"), hecho: elige("serie"), texto: "Siguiente paso: logra 440 Ω con las de 220.", ayuda: "Una sola da 220. ¿Qué unión suma los ohmios?" },
    VALIDA("Siguiente paso: pulsa CHECK.", SIN_FALLA),
    CHECK,
    LISTO("En serie se suman. En paralelo bajan a 110 Ω y se quema."),
  ] },
  { id: "divisor", nombre: "Divisor", ensena: "Dos resistencias en fila se reparten la tensión.", nivel: 2, semilla: 487, pod: 3, circuito: "divisor", pasos: [
    { titulo: "Elige R2", objetivo: "gaveta", pide: arrastra("220"), hecho: elige("220"), texto: "Empecemos con el divisor: R2 lleva la mitad.", ayuda: "Para partir en mitades, R2 debe ser igual a R1." },
    MODO_TENSION("Siguiente paso: pulsa TENSIÓN."),
    { titulo: "Mide R2", objetivo: "pieza", hecho: MIDE_TENSION, texto: "Siguiente paso: toca R2 y lee V." },
    VALIDA("Siguiente paso: pulsa CHECK.", SIN_FALLA),
    CHECK,
    LISTO("El divisor reparte la tensión según las dos resistencias."),
  ] },
  { id: "protegido", nombre: "Protegido", ensena: "Diodo, LED y resistencia en serie se reparten la batería.", nivel: 2, semilla: 151, pod: 3, circuito: "protegido", pasos: [
    { titulo: "La que sobra", objetivo: "gaveta", pide: arrastra("220"), hecho: elige("220"), texto: "Empecemos con R: le quedan 3,3 V. ¿Cuál deja 15 mA?", ayuda: "R = V ÷ I: son 3,3 V entre 0,015 A." },
    MODO_TENSION("Siguiente paso: pulsa TENSIÓN."),
    { titulo: "Mide", objetivo: "pieza", hecho: MIDE_TENSION, texto: "Siguiente paso: toca una pieza y lee V." },
    VALIDA("Siguiente paso: pulsa CHECK.", SIN_FALLA),
    CHECK,
    LISTO("Cada pieza en serie toma su parte."),
  ] },
  // Nivel 3 «Experto»: las piezas no llevan texto de valor; se reconocen por sus bandas y por su aspecto.
  { id: "colores", nombre: "Colores", ensena: "Leer las 4 bandas de una resistencia: cifra, cifra, ceros y tolerancia.", nivel: 3, semilla: 16, pod: 2, circuito: "led", pasos: [
    { titulo: "Lee las bandas", objetivo: "gaveta", pide: arrastra("470"), hecho: elige("470"), texto: "Empecemos con el LED: busca 470 Ω por bandas.", ayuda: "Cada color es una cifra: abre la tabla de colores." },
    MODO_TENSION("Siguiente paso: pulsa TENSIÓN."),
    { titulo: "Mide", objetivo: "pieza", hecho: MIDE_TENSION, texto: "Siguiente paso: toca la pieza y lee V." },
    VALIDA("Siguiente paso: pulsa CHECK.", SIN_FALLA),
    CHECK,
    LISTO("La plata es tolerancia de 10 %."),
  ] },
  { id: "fusibles", nombre: "Fusibles", ensena: "Elegir el fusible por su tamaño, marca (F rápido, T lento) y color.", nivel: 3, semilla: 27, pod: 2, circuito: "fusible3", pasos: [
    { titulo: "El del motor", objetivo: "gaveta", pide: arrastra("5x20T:2"), hecho: elige("5x20T:2"), texto: "Empecemos con el motor: aguanta el arranque, corta 2,3 A.", ayuda: "T es lento. El menor que aguante el consumo." },
    VALIDA("Siguiente paso: pulsa CHECK.", SIN_FALLA),
    CHECK,
    LISTO("F se funde al arrancar y la cuchilla de 7,5 A no corta."),
  ] },
  // Placa experta (placa3): «Enciende el LED con el interruptor» a 5 V; gavetas con diodo, capacitor y una resistencia de más (sobrantes).
  { id: "placaExperta", nombre: "Placa exp.", ensena: "Resolver un problema en la protoboard usando solo las piezas necesarias.", nivel: 3, semilla: 32, pod: 4, circuito: "placa3", pasos: [
    { titulo: "Gavetas", objetivo: "gaveta", hecho: (e) => !!e.piezas?.some((p) => p.startsWith("S:")), texto: "Empecemos con la placa: arrastra el interruptor." },
    { titulo: "Solo lo necesario", objetivo: "gaveta", hecho: (e) => !!e.piezas?.some((p) => p.startsWith("R:")) && !!e.piezas?.some((p) => p.startsWith("L:")), texto: "Siguiente paso: pon una resistencia y el LED." },
    { titulo: "Cables", objetivo: "pieza", hecho: (e) => !!e.completo, texto: "Siguiente paso: cablea del + al −." },
    { titulo: "Medir", objetivo: "gaveta", hecho: (e) => e.modo === "tension", texto: "Siguiente paso: pestaña Medir, luego Tensión." },
    { titulo: "Mide", objetivo: "pieza", hecho: MIDE_TENSION, texto: "Siguiente paso: toca dos agujeros del LED." },
    VALIDA("Siguiente paso: pulsa CHECK.", SIN_FALLA),
    CHECK,
    LISTO("Usa solo lo que pide el problema."),
  ] },
];

/** Los tutoriales de Aprender (26-nov): cada uno encadena sus partes (los mini-tutoriales de antes); al acabar una, sigue sola la próxima. */
const TODOS_LOS_GRUPOS: readonly { nombre: string; partes: readonly string[] }[] = [
  { nombre: "Primeros pasos", partes: ["basico", "resistencia", "multimetro"] },
  { nombre: "Fusibles", partes: ["fusible", "fusibles"] },
  { nombre: "Averías", partes: ["cadena", "diagnostico", "ramas"] },
  { nombre: "Placa", partes: ["placa", "turbina", "placaExperta"] },
  { nombre: "Combinar", partes: ["combinar", "divisor", "protegido"] },
  { nombre: "Colores", partes: ["colores"] },
];
/** Los que se ofrecen: sin «Averías» si el cliente no juega a averiguar la pieza dañada (sus partes siguen existiendo en MECANICAS). */
export const GRUPOS = TODOS_LOS_GRUPOS.filter((g) => DIAGNOSTICO_CLIENTE || g.nombre !== "Averías");
/** Todas las partes en el orden de los grupos: `siguiente` recorre un grupo y salta al primero del próximo. */
export const MECANICAS: Mecanica[] = TODOS_LOS_GRUPOS.flatMap((g) => g.partes.map((id) => TODAS.find((m) => m.id === id)!));
export const grupoDe = (id: string) => TODOS_LOS_GRUPOS.find((g) => g.partes.includes(id));
/** Parte que sigue a `id` dentro de su grupo (null si es la última). */
export const parteSiguiente = (id: string): string | null => { const p = grupoDe(id)?.partes ?? []; return p[p.indexOf(id) + 1] ?? null; };
export const mecanica = (id: string): Mecanica | undefined => MECANICAS.find((m) => m.id === id);
/** Id del tutorial ofrecido que sigue a `id`; null si es el último (o no existe). */
export const siguiente = (id: string): string | null => {
  const k = MECANICAS.findIndex((m) => m.id === id), ofrecidas = GRUPOS.flatMap((g) => g.partes);
  return k < 0 ? null : MECANICAS.slice(k + 1).find((m) => ofrecidas.includes(m.id))?.id ?? null;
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
  if (a === "check" && e?.completo) return null; // placa bien conectada: CHECK siempre vale (el globo decía «Pulsa CHECK» y no respondía)
  if (actual(t).ayuda && typeof a === "object") return null; // reto: puede probar cualquier pieza (colocar es gratis)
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
/** Cómo se juega la mecánica de la zona (lo mismo que dice la guía de la primera vez; nunca la respuesta del pod). */
export const comoSeHace = (c: Circuito, nivel?: number): string[] => GUIA_MEC[claveMec(c, nivel)].pasos;
/** Medida que estrena cada familia. */
export const MEDIDA_DE: Record<Circuito, MedidaGuia> = { led: "tension", cabina: "tension", protegido: "tension", divisor: "tension", combinar: "tension", luces: "tension", interruptor: "tension", placa3: "tension",
  fusible: "continuidad", perilla: "tension", fusible3: "continuidad", abierto: "continuidad", invertido: "continuidad", cadena: "continuidad", diagnostico: "continuidad" };
/** Tutoriales de Aprender que ya enseñan cada medida. */
const APRENDER_MEDIDA: Record<MedidaGuia, string[]> = { tension: ["basico", "resistencia", "multimetro", "fusible", "placa", "divisor", "protegido", "colores", "placaExperta"], continuidad: ["multimetro", "cadena", "combinar", "diagnostico"] }; // «basico» y «resistencia» miden tensión
/** Textos de la guía (2 pasos por mecánica): cómo funciona la mecánica, nunca la respuesta del pod. */
const GUIA_MEC: Record<ClaveMec, { titulo: string; pasos: string[] }> = {
  perilla: { titulo: "Perilla", pasos: ["Empecemos con la perilla: gírala en círculo.", "Siguiente paso: a la derecha, más Ω y menos corriente."] },
  led: { titulo: "Resistencia", pasos: ["Empecemos con el LED: pon una R y pulsa CHECK.", "Siguiente paso: más Ω frena más; el LED brilla menos."] },
  cabina: { titulo: "Cabina", pasos: ["Empecemos con los LED: pon una R y pulsa CHECK.", "Siguiente paso: más Ω frena más; los LED brillan menos."] },
  protegido: { titulo: "Protegido", pasos: ["Empecemos con el circuito: diodo, LED y R reparten la batería.", "Siguiente paso: elige la R que deje al LED su parte."] },
  divisor: { titulo: "Divisor", pasos: ["Empecemos con el divisor: dos R reparten la tensión.", "Siguiente paso: arrastra R2; R1 ya está puesta."] },
  combinar: { titulo: "Combinar", pasos: ["Empecemos con las R: en serie se suman, en paralelo bajan.", "Siguiente paso: arrastra una forma de unirlas."] },
  luces: { titulo: "Placa", pasos: ["Empecemos con la placa: arrastra cada pieza.", "Siguiente paso: une con cables al + y al −."] },
  interruptor: { titulo: "Interruptor", pasos: ["Empecemos con el motor: arrastra motor e interruptor.", "Siguiente paso: el interruptor va en serie con el motor."] },
  fusible: { titulo: "Fusible", pasos: ["Empecemos con el fusible: aguanta lo normal, corta la falla.", "Siguiente paso: A son amperios, lo que aguanta."] },
  fusible3: { titulo: "Fusibles", pasos: ["Empecemos con el fusible: F es rápido, T lento; el número son A.", "Siguiente paso: elige uno que aguante el consumo normal."] },
  abierto: { titulo: "Cable roto", pasos: ["Empecemos con el cable: un corte frena la corriente.", "Siguiente paso: empalma el corte o déjalo."] },
  invertido: { titulo: "LED girado", pasos: ["Empecemos con el LED: conduce en un solo sentido.", "Siguiente paso: gíralo o déjalo como está."] },
  cadena: { titulo: "Pieza dañada", pasos: ["Empecemos con la fila: una pieza no deja pasar corriente.", "Siguiente paso: cambia la que diga «No pasa»."] },
  placa3: { titulo: "Placa experta", pasos: ["Empecemos con la placa: cada pieza ocupa dos filas, una pata en cada una.", "Siguiente paso: cada tira de 5 agujeros está unida."] },
  diagnostico: { titulo: "Diagnóstico", pasos: ["Empecemos con el circuito: mide, toca la averiada, pulsa MARCAR.", "Siguiente paso: tienes 3 medidas por zona."] },
  colores: { titulo: "Colores", pasos: ["Empecemos con las R: su valor va en bandas.", "Siguiente paso: bandas 1 y 2, cifras; la 3, ceros."] },
};
const GUIA_MEDIDA = (m: MedidaGuia, c: Circuito) => m === "tension"
  ? { titulo: "Medir tensión", pasos: ["Empecemos con la zona: pon una pieza en el hueco.", "Siguiente paso: pulsa TENSIÓN y toca la pieza.", "Siguiente paso: lee la aguja: verde está bien."], focos: ["gaveta", "tension", "multimetro"] as Objetivo[] }
  : { titulo: "Medir continuidad", pasos: [c === "diagnostico" ? "Empecemos midiendo: pulsa CONTINUIDAD; solo hay 3 medidas." : c === "cadena" ? "Empecemos midiendo: pulsa CONTINUIDAD y toca cada pieza." : "Empecemos midiendo: pulsa CONTINUIDAD, quita la pieza y mide."], focos: ["tension", "pieza"] as Objetivo[] };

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
  const m = MEDIDA_DE[c], medida: AvisoGuia[] = c === "perilla" || vistos.includes(`med-${m}`) || APRENDER_MEDIDA[m].some((x) => vistos.includes(x)) ? [] : [{ id: `med-${m}`, ...GUIA_MEDIDA(m, c), cont: m === "continuidad" }];
  // Un solo globo para la mecánica (el primer paso de su texto); la medida que estrena sí lleva todos sus pasos (cómo medir y leer la aguja).
  const mec: AvisoGuia = { id: `mec-${k}`, ...GUIA_MEC[k], focos: ["circuito", "gaveta"] };
  const n = c === "perilla" ? 2 : 1; // la perilla no tiene medida que enseñar: sus 2 pasos propios
  return [{ ...mec, pasos: mec.pasos.slice(0, n), focos: mec.focos.slice(0, n) }, ...medida.map((a): AvisoGuia => ({ ...a, focos: a.focos.slice(0, a.pasos.length) }))];
}
