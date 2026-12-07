/**
 * Lógica de vista de una zona del taller, sin Phaser: textos y aguja a partir de lo que manda el
 * árbitro (ZonaView y veredicto). El cliente no conoce la solución ni muestra cifras eléctricas
 * (amperios, voltios medidos); solo las etiquetas impresas en las piezas y en la batería.
 */
import type { Circuito, Familia, PodView, Verdict, ZonaNombre, ZonaView } from "../../spike/src/protocol";
import { R_INTERNA } from "../../spike/src/engine/circuit";
import { HEATER_OHMS } from "../../spike/src/engine/pods";

export type Aguja = "poco" | "correcto" | "demasiado";

/** Mecánica «Diagnóstico»: `ZonaView.circuito` la trae con el tipo viejo (`Circuito`, ver `Familia` en protocol.ts). */
export const esDiagnostico = (c: string | undefined) => c === "diagnostico";
/** Diagnóstico: pieza (1..n) de «marcar:k»; 0 si no es una marca. */
export const piezaMarcada = (pieza: string | undefined) => Number(/^marcar:(\d)$/.exec(pieza ?? "")?.[1] ?? 0);
/** Diagnóstico, tras acertar: qué tenía la pieza marcada. */
export const TEXTO_AVERIA: Record<"abierto" | "corto" | "valor", string> = { abierto: "Estaba cortada.", corto: "En corto: no frenaba nada.", valor: "Tenía otro valor." };

export interface Vista {
  /** Veredicto «mal» (no cumple / mal conectado): la ayuda lo trata aparte de «poco». */
  mal?: boolean;
  /** null = sin aguja (cortocircuito). */
  aguja: Aguja | null;
  quemado: boolean;
  cortocircuito: boolean;
  mensaje: string;
}

export const NOMBRE_ZONA: Record<ZonaNombre, string> = { radar: "Radar", cabina: "Cabina", turbina: "Turbina", reactor: "Reactor" };

/** Qué pide cada zona, sin decir cómo. */
export const RETO: Record<Familia, string> = {
  led: "Enciende el LED sin quemarlo",
  cabina: "Enciende los dos LED sin quemarlos",
  luces: "Si una luz falla, la otra sigue",
  interruptor: "Haz girar el motor con el interruptor",
  fusible: "Elige el fusible que protege al calefactor",
  perilla: "Gira a la izquierda, hasta el verde",
  invertido: "El LED no enciende: averigua por qué",
  abierto: "El LED no enciende: busca el corte",
  combinar: "Combina las dos: el LED pide 10 a 20 mA",
  divisor: "Haz que salgan entre 4 y 5 V",
  protegido: "El diodo gasta 0,7 V: ajusta la resistencia",
  cadena: "Mide cada pieza y cambia la dañada",
  fusible3: "Aguanta lo normal y corta la falla",
  placa3: "Resuelve el problema en la placa", // el globo muestra el enunciado del pod
  diagnostico: "Mide y marca la pieza averiada", // el globo muestra el síntoma del pod
  voltaje: "Ajusta la fuente", freno: "Pinta y aguanta", reparar: "Repara la luz", medir: "Halla la pieza mala", armar: "Arma tu luz",
};

export const RETO_FUENTE = "Sube los voltios hasta el verde"; // perilla de voltaje

/** Qué se arrastra desde la gaveta al hueco: pieza o montaje. */
export const GAVETA: Record<Familia, string> = {
  led: "Más Ω frena más", cabina: "Más Ω frena más", protegido: "Más Ω frena más", luces: "Arma el montaje", interruptor: "Arma el montaje",
  perilla: "Gira la perilla", fusible: "A = lo que aguanta", invertido: "Gira o deja el LED", abierto: "Empalma o deja el corte", combinar: "Una, en serie o en paralelo", divisor: "R2: la de abajo",
  cadena: "Repuestos: arrastra uno a la pieza dañada",
  fusible3: "Lee su tamaño, marca y color",
  placa3: "Usa solo lo que pide el problema",
  diagnostico: "Toca la pieza y pulsa MARCAR", // sin gaveta: se marca la pieza del circuito
  voltaje: "Gira la fuente y elige la resistencia", freno: "Pinta cada franja", reparar: "Abre un cajón y coge la pieza", medir: "Mide y marca la pieza que corta", armar: "Abre un cajón y coge la pieza",
};

/**
 * Ajustes de la gaveta. `ocultarValor` (nivel 3 «Experto»): sin el texto del valor ni el nombre («470 Ω», «Frena medio»);
 * la pieza se lee solo por sus bandas de color. Ver textoRotulo().
 */
export const AJUSTES_GAVETA = { ocultarValor: false };
/**
 * Las resistencias se leen por sus bandas en todos los niveles (niveles 1 y 2 con la lupa; nivel 3 sin ella). Los tutoriales de nivel 1 y 2
 * sí muestran el valor: ahí se aprende a leerlo. El fusible de nivel 3 nunca lleva texto de amperios.
 */
export const esResistencia = (c: Familia) => c === "led" || c === "cabina" || c === "protegido" || c === "divisor";
export const ocultaValor = (nivel: number | undefined, c: Circuito, tutorial = false) => esResistencia(c) && (!tutorial || nivel === 3);
/** Lupa de la resistencia puesta: solo sus colores agrandados, en todos los niveles (el valor se lee con la tabla). */
export const hayLupa = (nivel: number | undefined, c: Circuito, tutorial = false) => c !== "divisor" && ocultaValor(nivel, c, tutorial); // el divisor dibuja dos propias
/** Rótulo bajo la pieza de la gaveta: su valor impreso, o nada si el nivel lo oculta (solo bandas). */
export const textoRotulo = (pieza: string, circuito: Circuito, ocultar = AJUSTES_GAVETA.ocultarValor) => (ocultar ? "" : textoOpcion(pieza, circuito));

/** Nombre estable de cada resistencia por valor (textos.js, gaveta.res): más Ω, más freno. */
export const FRENA: Record<string, string> = { "100": "Frena poco", "220": "Frena algo", "470": "Frena medio", "1000": "Frena mucho" };

/**
 * Pistas visuales del primer pod en modo demo (sin narrador). Textos de textos.js: errores.sin_resistencia,
 * circuito.cablesAyuda y tutorial.p6; «colocar» no existe en textos.js (el prototipo no arrastraba piezas).
 */
export const PISTA_DEMO = {
  elegir: "Arrastra una pieza al hueco rojo.",
  colocar: "Arrastra cada pieza a la placa.",
  cablear: "Arrastra de un punto a otro, o tócalos uno y luego otro.",
  probar: "Pulsa CHECK para probar",
} as const;

const COMBINAR: Record<string, string> = { una: "Una sola", serie: "En serie", paralelo: "En paralelo" };
const MONTAJE: Record<string, string> = { serie: "Serie", paralelo: "Paralelo", puente: "Puente", directa: "Girar el LED", inversa: "Dejar el LED", empalmar: "Empalmar", dejar: "Dejar igual" };

/** Hueco rojo con «?» donde falta la pieza: igual en todas las mecánicas de gaveta (la placa tiene su propia gaveta de piezas). */
export const conHueco = (c: Circuito, elegida: string | undefined, reparada: boolean): boolean =>
  !elegida && !reparada && c !== "luces" && c !== "interruptor" && c !== "cadena" && c !== "placa3" && c !== "perilla" && !esDiagnostico(c); // la placa experta tiene sus gavetas; la cadena marca su propio hueco rojo en la pieza que localizas

/** Leyenda de los iconos de las pestañas de zona (rojo = alerta, verde = reparada, cian = la que ves). */
export const LEYENDA_ZONAS = "Rojo: falla. Verde: lista. Cian: tú.";

/**
 * La fuente pixel no trae º, •, —, −, =, ÷, «», … ni ✔: se cambian por glifos que sí tiene.
 * «=» pasa a « es » (antes «:», que se leía como otra cosa). Si añades glifos a arte/ui/fuente_pixel.*, quita su línea de aquí.
 */
export const aPixel = (t: string) => t.replace(/;/g, ",").replace(/º/g, "").replace(/[•—−]/g, "-").replace(/ ?= ?/g, " es ").replace(/ ?÷ ?/g, "/").replace(/[«»]/g, '"').replace(/…/g, "...").replace(/ ?✔/g, "");

/** La fuente pixel dibuja todo en mayúsculas y «MA» sería megaamperio: la «m» y la «k» de las unidades van con sus glifos propios. */
export const unidades = (t: string) => t.replace(/(?<!\p{L})mA(?!\p{L})/gu, "\uE000A").replace(/kΩ/g, "\uE001Ω").replace(/(\d ?)k(?!\p{L})/gu, "$1\uE001");

/** Tiempos (ms) de los carteles al despachar: el «¡REPARADO!» termina antes de que llegue el pod nuevo (sale en 450 ms, entra a los 250). */
export const CARTEL = { reparadoMs: 350, averiaRetraso: 700, avisoDespachoMs: 450, puntosMs: 550 } as const;

/** Etiqueta de la pieza tal como viene impresa ("470 Ω", "0,5 A") o el nombre del montaje. */
/** Nombre de un repuesto o pieza de la cadena: "cable", "led", "ledInv", "r220". */
export const textoPiezaCadena = (id: string) => id === "cable" ? "Cable" : id === "led" ? "LED" : id === "ledInv" ? "LED giro" : `${id.slice(1)} Ω`;

export function textoOpcion(pieza: string, circuito: Circuito): string {
  if (circuito === "cadena") return textoPiezaCadena(pieza.slice(pieza.indexOf(":") + 1)); // «hueco:repuesto» → el repuesto
  if (esDiagnostico(circuito)) return `Pieza ${piezaMarcada(pieza)}`;
  if (circuito === "combinar") return COMBINAR[pieza] ?? pieza;
  if (circuito === "led" || circuito === "cabina" || circuito === "divisor" || circuito === "protegido") return `${pieza} Ω`;
  if (circuito === "fusible") return `${pieza.replace(".", ",")} A`;
  if (circuito === "fusible3") return ""; // nivel 3: se reconoce por tamaño, marca y color, no por «1 A»
  return MONTAJE[pieza] ?? pieza;
}

export const textoVolts = (v: number) => `${String(v).replace(".", ",")} V`;
/** Más de 9 V no es una pila de bolsillo: es una fuente de laboratorio. */
export const rotuloPila = (v: number) => (v > 9 ? `Fuente ${textoVolts(v)}` : textoVolts(v));

/**
 * Pods de fusible: rótulo bajo el circuito con el dato que hace falta para elegir (la tensión del multímetro no dice cuánto aguanta cada fusible).
 * Nivel 2: el calefactor consume V ÷ (12,4 Ω + 0,5 Ω) y en falla V ÷ (3,1 Ω + 0,5 Ω) (constantes del motor, ya visibles con el multímetro: Ω del calefactor).
 * Nivel 3: «Consumo 0,9 A» / «Motor 1,8 A» ya llega impreso en ZonaView.fija; en falla la corriente es 1,3 veces esa (regla del generador).
 * Nunca dice qué fusible es el correcto. "" = otra mecánica.
 */
export function rotuloConsumo(z: ZonaView): string {
  const a = (n: number) => String(Math.round(n * 10) / 10).replace(".", ",");
  if (z.circuito === "fusible") return `Normal ${a(z.volts / (HEATER_OHMS.normal + R_INTERNA))} A · Falla ${a(z.volts / (HEATER_OHMS.falla + R_INTERNA))} A`;
  const m = z.circuito === "fusible3" ? /^(Consumo|Motor) ([\d,.]+) A$/.exec(z.fija ?? "") : null; // «Motor» se mantiene: pide fusible lento (T)
  return m ? `${m[1] === "Motor" ? "Motor" : "Normal"} ${m[2]!.replace(".", ",")} A · Falla ${a(1.3 * Number(m[2]!.replace(",", ".")))} A` : "";
}

const CARGA: Record<Familia, { poco: string; demasiado: string; quema: string }> = {
  led: { poco: "Brilla poco: prueba una con menos ohmios.", demasiado: "Brilla de más: prueba una con más ohmios.", quema: "¡Se quemó! Prueba una con más ohmios." },
  perilla: { poco: "Poca luz: hay demasiada resistencia. Gira al otro lado.", demasiado: "Demasiada corriente: sube la resistencia.", quema: "¡El LED se quemó! Faltó resistencia." },
  cabina: { poco: "Brillan poco: prueba una con menos ohmios.", demasiado: "Brillan de más: prueba una con más ohmios.", quema: "¡Se quemaron! Prueba una con más ohmios." },
  luces: { poco: "Las luces brillan poco: cambia la conexión.", demasiado: "Las luces sufren: revisa la conexión.", quema: "¡Una luz se quemó! Revisa la conexión." },
  interruptor: { poco: "El motor no arranca: revisa los cables.", demasiado: "El motor sufre: revisa los cables.", quema: "¡El motor se quemó! Revisa los cables." },
  invertido: { poco: "El LED no enciende: prueba girarlo.", demasiado: "El LED sufre. Revisa su posición.", quema: "¡El LED se quemó! Revisa su posición." },
  abierto: { poco: "El LED no enciende: cierra el corte.", demasiado: "El LED sufre. Revisa el circuito.", quema: "¡El LED se quemó! Revisa el circuito." },
  combinar: { poco: "Poca luz: el total frena demasiado.", demasiado: "El LED sufre: el total frena poco.", quema: "¡El LED se quemó! Prueba un montaje que frene más." },
  divisor: { poco: "Salen pocos voltios: prueba una R2 más grande.", demasiado: "Salen demasiados voltios: prueba una R2 más pequeña.", quema: "¡Se quemó la salida! Prueba una R2 más pequeña." },
  protegido: { poco: "Brilla poco: prueba una con menos ohmios.", demasiado: "Brilla de más: prueba una con más ohmios.", quema: "¡Se quemó! Prueba una con más ohmios." },
  // Sin decir cuál pieza ni por qué.
  cadena: { poco: "El LED no enciende. Mide y revisa el repuesto.", demasiado: "El LED sufre. Revisa el repuesto.", quema: "¡El LED se quemó! Revisa el repuesto." },
  fusible3: { poco: "Se funde sin que haya falla: es muy pequeño o muy rápido.", demasiado: "La carga sufre: prueba uno que corte antes.", quema: "El fusible no cortó y la carga se quemó." }, // nivel 3: la carga puede ser un motor
  placa3: { poco: "Todavía no cumple la meta. Mira la pista.", demasiado: "Pasa demasiada corriente. Mira la pista.", quema: "¡Se quemó! Cambia la resistencia o ponle una." },
  diagnostico: { poco: "Esa pieza está sana. Prueba con otra.", demasiado: "Esa pieza está sana. Prueba con otra.", quema: "Esa pieza está sana. Prueba con otra." }, // marcar nunca quema
  fusible: { poco: "Corta sin falla: es demasiado fino.", demasiado: "El calefactor sufre: prueba uno que corte antes.", quema: "El fusible no cortó y el calefactor se quemó." },
  voltaje: { poco: "Poca corriente: sube los voltios o baja los ohmios.", demasiado: "Pasa de lo pedido: baja los voltios o sube los ohmios.", quema: "¡Se quemó! Demasiada corriente." },
  freno: { poco: "Poca luz en esta ola: saca resistencias del camino.", demasiado: "Demasiada corriente en esta ola: mete otra resistencia.", quema: "¡Se quemó! Faltó resistencia en el camino." },
  reparar: { poco: "Casi no brilla: esa resistencia es muy grande.", demasiado: "Brilla de más: esa resistencia es muy pequeña.", quema: "¡Se quemó! Faltó resistencia." },
  medir: { poco: "Sigue sin alumbrar.", demasiado: "Sigue fallando.", quema: "¡Se quemó!" }, // marcar la falla nunca quema
  armar: { poco: "Casi no brilla.", demasiado: "Brilla de más.", quema: "¡Se quemó! Esa luz quedó con poca resistencia." },
};

/** Lo que se muestra a partir del veredicto que manda el árbitro (SCRUM-90): el cliente no decide. En la placa el detalle lo da la pista (pistaPlaca.ts). */
const CARGA_FUENTE = { poco: "Poca luz: faltan voltios. Gira a la derecha.", demasiado: "Demasiada corriente: baja los voltios.", quema: "¡El LED se quemó! Sobraron voltios." };

export function vistaDeVeredicto(label: Verdict, circuito: Familia = "led", fuente = false): Vista {
  if (label === "corto") return { aguja: null, quemado: false, cortocircuito: true, mensaje: "¡Cortocircuito! La corriente tiene un atajo sin carga. Revisa los cables." };
  if (circuito === "placa3" && label === "mal") return { aguja: "poco", quemado: false, cortocircuito: false, mal: true, mensaje: "Todavía no cumple la meta. Mira la pista." };
  const t = fuente ? CARGA_FUENTE : CARGA[circuito];
  if (label === "se quema") return { aguja: "demasiado", quemado: true, cortocircuito: false, mensaje: t.quema };
  // placa3: no cumple el problema; no se dice qué conexión falla (luz ámbar, penaliza como «poco»)
  if (label === "mal") return { aguja: "poco", quemado: false, cortocircuito: false, mal: true, mensaje: esDiagnostico(circuito) ? t.poco : "Mal conectado: revisa los cables y las piezas." };
  return { aguja: label, quemado: false, cortocircuito: false, mensaje: label === "correcto" ? "¡Correcto!" : t[label] };
}

/** Pestañas de las zonas dañadas del pod (1 a 4), en orden de zona. */
export const pestanas = (pod: PodView, actual: number) =>
  [...pod.zonas].sort((a, b) => a.zona - b.zona)
    .map((z) => ({ zona: z.zona, texto: `${NOMBRE_ZONA[z.nombre]}${z.reparada ? " ✔" : ""}`, activa: z.zona === actual, reparada: z.reparada }));

export const reparadas = (pod: PodView) => `Zonas reparadas: ${pod.zonas.filter((z) => z.reparada).length}/${pod.zonas.length}`;

/** Botones de la gaveta en el orden que manda el árbitro (ya aleatorio); ninguno se distingue salvo el elegido. */
export const botonesGaveta = (z: ZonaView, elegida: string | undefined) =>
  z.opciones.map((pieza) => ({ pieza, texto: textoOpcion(pieza, z.circuito), elegida: pieza === elegida }));

/** Consejos de electrónica de la pantalla de carga (rotan cada pocos segundos). */
export const CONSEJOS = [
  "Una resistencia más grande frena más la corriente.",
  "Mide con el multímetro antes de cambiar piezas.",
  "Un LED sin resistencia se quema: protégelo.",
  "El capacitor guarda carga y la suelta poco a poco.",
  "El LED solo brilla con la polaridad correcta; el USB da 5 V.",
];

/** Retraso (ms) con que entra la nave `i` de la cola: escalonado de 250 ms al iniciar la partida; después entra de inmediato. */
export const retrasoCola = (i: number, inicio: boolean): number => (inicio ? i * 250 : 0);
