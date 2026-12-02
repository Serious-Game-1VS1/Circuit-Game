/**
 * Ayuda por niveles de Chispa cuando fallas seguido en la MISMA zona (pedido del tutor, 11-nov), sin Phaser.
 * 2 fallos: pista general según el tipo de error del veredicto. 4 fallos: qué herramienta usar o qué mirar.
 * Nunca dice la pieza ni el valor correctos. Solo en práctica y JUGAR SOLO: ni en el duelo en línea ni en los tutoriales.
 */
import { leerColores } from "./colores";
import type { Familia as Circuito } from "../../spike/src/protocol"; // Familia: incluye «diagnostico»
import type { Vista } from "./vista";
import type { Objetivo } from "./tutorial";

export type Fallo = "poco" | "demasiado" | "quema" | "corto" | "polaridad" | "noPasa" | "mal";

/** Racha de fallos seguidos: una sola zona («pod-zona») a la vez; fallar en otra o cambiar de zona/pod la reinicia. */
export interface Racha { clave: string; n: number }
export const SIN_RACHA: Racha = { clave: "", n: 0 };

/** Tipo de error a partir de la Vista del veredicto (null = correcto). */
export function tipoFallo(c: Circuito, v: Vista): Fallo | null {
  if (v.cortocircuito) return "corto";
  if (v.quemado) return "quema";
  if (v.aguja === "correcto") return null;
  if (v.aguja === "demasiado") return "demasiado";
  if (c === "invertido") return "polaridad";
  if (c === "abierto" || c === "cadena") return "noPasa";
  if (c === "luces" || c === "interruptor" || (c === "placa3" && !!v.mal)) return "mal";
  return "poco";
}

/** Suma un veredicto a la racha: el acierto la borra; un fallo en otra zona empieza de 1. */
export const anotar = (r: Racha, clave: string, fallo: boolean): Racha =>
  !fallo ? SIN_RACHA : r.clave === clave ? { clave, n: r.n + 1 } : { clave, n: 1 };

const esFusible = (c: Circuito) => c === "fusible" || c === "fusible3";

/** Pista general (nivel 2), ≤ 8 palabras. */
export function pistaGeneral(c: Circuito, f: Fallo): string {
  if (c === "diagnostico") return "Pista: mide en cada tramo."; // nunca la pieza
  switch (f) {
    case "poco": return esFusible(c) ? "Pista: ese fusible corta sin falla." : c === "divisor" ? "Pista: poca tensión. Prueba una más grande." : "Pista: pasa muy poca corriente. Prueba otra pieza.";
    case "demasiado": return esFusible(c) ? "Pista: ese fusible aguanta demasiado." : c === "divisor" ? "Pista: mucha tensión. Prueba una más pequeña." : "Pista: pasa demasiada corriente. Prueba otra pieza.";
    case "quema": return esFusible(c) ? "Pista: el fusible no cortó a tiempo." : "Pista: se quemó por exceso de corriente.";
    case "corto": return "Pista: hay un atajo. Revisa los cables.";
    case "polaridad": return "Pista: fíjate hacia dónde mira el LED.";
    case "noPasa": return "Pista: algo no deja pasar la corriente.";
    case "mal": return "Pista: revisa cómo van los cables.";
  }
}

/** Herramienta (nivel 4): qué señala Chispa (el botón de Tensión o de Continuidad, o el rótulo del fusible) y qué dice. */
export function pistaHerramienta(c: Circuito): { texto: string; obj: Objetivo; cont: boolean } {
  if (c === "cadena") return { texto: "Siguiente paso: mide cada pieza con continuidad.", obj: "tension", cont: true };
  if (c === "diagnostico") return { texto: "Siguiente paso: mide con el multímetro antes de marcar.", obj: "tension", cont: false };
  if (c === "abierto") return { texto: "Siguiente paso: busca el corte con continuidad.", obj: "tension", cont: true };
  if (esFusible(c)) return { texto: "Siguiente paso: compara el consumo con el fusible.", obj: "circuito", cont: false }; // el rótulo Normal/Falla está en el circuito
  return { texto: "Siguiente paso: abre TABLA y relaciona colores con ohmios.", obj: "tension", cont: false };
}

export type Ayuda = { nivel: 2; texto: string } | { nivel: 4; texto: string; obj: Objetivo; cont: boolean };

/** Lo que toca tras el n-ésimo fallo seguido: una vez en 2 y otra en 4; luego solo la cara de Chispa (null). */
export function ayudaTras(n: number, c: Circuito, f: Fallo, modo: { enLinea: boolean; tutorial: boolean }): Ayuda | null {
  if (modo.enLinea || modo.tutorial) return null; // contra un humano sería ventaja; el tutorial ya guía
  if (n === 2) return { nivel: 2, texto: pistaGeneral(c, f) };
  if (n === 4) return { nivel: 4, ...pistaHerramienta(c) };
  return null;
}

/** Explicación para quien no sabe electrónica (primera página de la tarjeta de PISTA): qué pasa y qué hacer, sin decir la pieza ni el valor. */
export function explicaNovato(c: Circuito, f: Fallo | null): string {
  if (c === "led" || c === "cabina" || c === "protegido")
    return f === "poco" ? "Al LED le llega muy poca corriente: la resistencia limita demasiado. Prueba una con menos ohmios (Ω)."
      : f === "demasiado" || f === "quema" ? "Al LED le llega demasiada corriente: la resistencia limita muy poco. Prueba una con más ohmios (Ω)."
      : "La resistencia limita la corriente para que el LED no se queme. Se mide en Ω (ohmios): con muchos el LED casi no alumbra; con pocos se quema.";
  if (c === "divisor") return f === "poco" ? "Llega poca tensión. Prueba otra R2 más grande." : f ? "Llega demasiada tensión. Prueba otra R2 más pequeña." : "La meta: que salgan entre 4 y 5 V. Las dos resistencias se reparten la batería. Arrastra la R2.";
  if (c === "combinar") return "En fila (serie) los ohmios se suman. Lado a lado (paralelo) quedan menos. Elige la forma de unirlas.";
  if (c === "fusible" || c === "fusible3")
    return f === "poco" ? "El fusible se fundió con el consumo normal: es muy pequeño. Prueba uno más grande."
      : f ? "El fusible no se fundió cuando hubo falla: es muy grande. Prueba uno más pequeño."
      : c === "fusible3" ? "El número del fusible son amperios (A): cuánta corriente aguanta. F es rápido y T es lento, que aguanta el arranque de un motor. T2 es lento de 2 A."
      : "El fusible protege. La A significa amperios: la corriente que aguanta. Debe aguantar el consumo normal y fundirse con la falla.";
  if (c === "cadena") return "Las piezas van en serie: si una está abierta, la corriente no llega al LED. La continuidad indica cuál conduce y cuál no.";
  if (c === "diagnostico") return "Una pieza está dañada. La continuidad indica si la corriente la atraviesa. Mide las piezas una por una para compararlas.";
  if (c === "perilla") return "Gira la perilla poco a poco, hacia la izquierda, hasta que la aguja quede en la zona verde.";
  if (c === "invertido") return "El LED solo conduce del ánodo al cátodo. Prueba a girarlo.";
  if (c === "abierto") return "El cable está cortado y la corriente no pasa. Empálmalo.";
  return "La corriente sale del + (rojo), pasa por cada pieza y vuelve al − (azul). Todas deben quedar en ese camino.";
}

/** Dónde va el jugador en una zona de medir y reparar (para que la pista diga el SIGUIENTE clic). */
export interface PasoZona { continuidad: boolean; medidas: number; hallada: boolean; puesta: boolean; ramas?: boolean; /** Diagnóstico: medidas que quedan. */ quedan?: number; /** Cadena: el repuesto puesto ya falló. Diagnóstico: si la pieza marcada es la que midió raro u otra. */ fallida?: boolean; marcada?: "rara" | "otra" | "sinMedir"; /** Piezas sin medir, contadas desde la izquierda (con ramas: de la fila de abajo), y cuántas hay en total. */ faltan?: number[]; total?: number }
/** Averías: la pista dice qué tocar ahora (antes «pon continuidad» y no que había que tocar cada pieza). */
export function pasosAveria(c: "cadena" | "diagnostico", p: PasoZona): string {
  const donde = p.ramas ? "cada pieza de la fila de abajo" : "cada pieza de la fila";
  if (c === "cadena" && p.puesta) return "Ya colocaste el repuesto. Siguiente paso: pulsa CHECK.";
  if (c === "cadena" && p.fallida) return "El repuesto no sirvió. Siguiente paso: arrastra desde abajo una pieza igual a la dañada y pulsa CHECK.";
  if (c === "diagnostico" && p.hallada) return p.marcada === "rara" ? "Ya tienes marcada la pieza con medida rara. Siguiente paso: pulsa MARCAR."
    : `${p.marcada === "otra" ? "La pieza que tienes marcada midió bien. " : p.marcada === "sinMedir" ? "La pieza que tienes marcada no la mediste. " : ""}Ya mediste la dañada. Siguiente paso: toca la que dijo «No pasa» o un número distinto a su etiqueta y pulsa MARCAR.`;
  if (p.hallada) return c === "cadena" ? "Ya localizaste la dañada. Siguiente paso: arrastra desde abajo una pieza igual y pulsa CHECK."
    : "Ya localizaste la dañada. Siguiente paso: toca esa pieza y pulsa MARCAR.";
  if (c === "diagnostico" && p.quedan === 0) return "Ya no quedan medidas. Si una dijo «No pasa» o un número distinto a su etiqueta, es esa; si no, es una sin medir. Siguiente paso: toca esa pieza y pulsa MARCAR.";
  const cuenta = c === "diagnostico" && p.quedan !== undefined ? `Te quedan ${p.quedan} medidas. ` : "";
  if (!p.continuidad) return `${cuenta}Empecemos midiendo: pulsa CONTINUIDAD (a la derecha) y toca ${donde}, una por una.`;
  const mira = c === "cadena" ? "La que diga «No pasa» está dañada." : "La que diga «No pasa», o un número distinto al de su etiqueta, está dañada.";
  const f = p.faltan;
  if (f?.length && f.length < (p.total ?? 0)) return `${cuenta}${f.length > 1 ? "Te faltan por medir las piezas" : "Te falta medir la pieza"} ${f.length > 1 ? `${f.slice(0, -1).join(", ")} y ${f.at(-1)}` : f[0]}, contando desde la izquierda${p.ramas ? " en la fila de abajo" : ""}. ${f.length > 1 ? "Tócalas" : "Tócala"}. ${mira}`;
  return `${cuenta}Siguiente paso: ${p.medidas ? "sigue tocando" : "toca"} ${donde}, una por una. ${mira}`;
}

/**
 * Pistas a pedido (botón «PISTA»): en orden, y ninguna dice la pieza ni el valor correctos. Si ya hubo un fallo en la zona,
 * primero lo que salió mal; luego cómo funciona la mecánica (`comoSeHace`) y por último qué herramienta usar.
 */
export function pistasDe(c: Circuito, comoSeHace: readonly string[], f: Fallo | null, puesta = false): string[] {
  const resistencia = c === "led" || c === "cabina" || c === "protegido";
  const error = !f ? [] : [resistencia && f === "poco" ? "Pista: poca corriente. Prueba con menos Ω."
    : resistencia && (f === "demasiado" || f === "quema") ? "Pista: mucha corriente. Prueba con más Ω." : pistaGeneral(c, f)];
  const pasos = puesta || resistencia ? comoSeHace.filter((t) => !/\b(pon|poner|coloca|arrastra|arrastrar)\b/i.test(t)) : comoSeHace; // con la pieza puesta, no se pide ponerla
  const comoElegir = resistencia ? ["Para elegir: con más batería necesitas más ohmios, y con dos LED menos que con uno. Prueba y mira el brillo."] : []; // método, no el valor
  return [...error, ...comoElegir, ...pasos, ...(c === "perilla" ? [] : [pistaHerramienta(c).texto])]; // la perilla no tiene multímetro
}

/** Lo que el jugador tiene hecho en una zona de arrastrar y validar. `puesta`/`probada`: pieza en el hueco y la última que pasó por CHECK. */
export interface Jugada { puesta?: string; probada?: string; fallo: Fallo | null; volts: number; r1?: number; nivel: number; /** El número no se muestra: la pieza se nombra por sus colores. */ ocultar?: boolean; /** Perilla: dónde está la aguja ahora. */ aguja?: "poco" | "correcto" | "demasiado" | "se quema" }
/** La siguiente acción: qué decir y qué señalar con la flecha. */
export interface Siguiente { texto: string; obj: Objetivo | null; cont?: boolean }

const OHMS_COMBINAR: Record<string, number> = { una: 220, serie: 440, paralelo: 110 };
const coma = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");

/**
 * Primera página de PISTA (28-nov, «pistas más específicas»): habla de LO QUE EL JUGADOR HIZO y dice el siguiente toque.
 * Dice hacia dónde probar a partir de su pieza; nunca cuál es la correcta.
 */
export function siguientePaso(c: Circuito, j: Jugada): Siguiente {
  const alta = j.fallo === "demasiado" || j.fallo === "quema", baja = j.fallo === "poco";
  if (c === "perilla") return { obj: null, texto: j.aguja === "correcto" ? "¡Estás en el verde! Suelta la perilla y espera sin moverla." : j.aguja === "poco" ? "La aguja marca POCA luz. Arrastra la perilla en círculo hacia la izquierda, despacio." : "La aguja marca MUCHA luz. Gira la perilla un poco hacia la derecha." };
  if (j.puesta && j.puesta !== j.probada) return { obj: "check", texto: "Ya colocaste una pieza. Siguiente paso: pulsa CHECK para probarla." };
  if (j.probada && j.fallo) {
    const v = j.probada, ohm = Number(v) >= 1000 ? `1 kΩ (${v} Ω)` : `${v} Ω`, otra = (texto: string): Siguiente => ({ obj: "gaveta", texto: `${texto} Luego, pulsa CHECK.` });
    if (c === "led" || c === "cabina" || c === "protegido") {
      if (alta || baja) {
        const brillo = j.fallo === "quema" ? "se quemó" : alta ? "brilla de más" : "brilla poco";
        return otra(j.ocultar || j.nivel === 3 ? `La de ${leerColores(Number(v))} ${brillo}. Siguiente paso: consulta la tabla de colores y arrastra una con ${alta ? "MÁS" : "MENOS"} ohmios.` : `Probaste ${ohm} y ${brillo}. Siguiente paso: arrastra una con ${alta ? "MÁS" : "MENOS"} de ${ohm}.`);
      }
    }
    if (c === "divisor" && (alta || baja)) return otra(`Con tu R2 ${j.ocultar ? `(${leerColores(Number(v))})` : `de ${v} Ω`} salen ${coma((j.volts * Number(v)) / ((j.r1 ?? 470) + Number(v)))} V y necesitas de 4 a 5 V. Siguiente paso: arrastra una R2 ${alta ? "más pequeña" : "más grande"}.`);
    if (c === "combinar" && (alta || baja)) return otra(`Tu montaje frena ${OHMS_COMBINAR[v]} Ω y es ${alta ? "muy poco. Siguiente paso: arrastra uno que frene MÁS" : "demasiado. Siguiente paso: arrastra uno que frene MENOS"}.`);
    if (c === "fusible" && (alta || baja)) return otra(baja ? `Tu fusible de ${v.replace(".", ",")} A se fundió con el consumo normal. Siguiente paso: arrastra uno con MÁS amperios.` : `Tu fusible de ${v.replace(".", ",")} A no se fundió con la falla. Siguiente paso: arrastra uno con MENOS amperios.`);
    if (c === "fusible3" && (alta || baja)) return otra(baja ? "Tu fusible se fundió sin falla: es muy fino o muy rápido. Siguiente paso: arrastra otro." : "Tu fusible no cortó la falla. Siguiente paso: arrastra uno que corte antes.");
    return otra("Esa opción no funcionó. Siguiente paso: arrastra otra de las de abajo.");
  }
  if (j.ocultar && (c === "led" || c === "cabina" || c === "protegido" || c === "divisor")) return { obj: "gaveta", texto: "Empecemos reparando el hueco rojo: consulta la TABLA y arrastra una pieza. Luego, pulsa CHECK." };
  return { obj: "gaveta", texto: "Empecemos reparando el hueco rojo: arrastra una pieza de abajo. Luego, pulsa CHECK." };
}
