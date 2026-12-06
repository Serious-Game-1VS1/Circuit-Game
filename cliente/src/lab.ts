/**
 * «Ruta Protoboard» (4-dic): el tutorial del juego. Una habilidad real por lección, sobre la misma protoboard y el mismo solver de las
 * partidas: se aprende armando y midiendo, sin preguntas; la evidencia es lo que hizo (comprobaciones, medidas, quemados y pistas).
 * Lógica pura, sin Phaser (prueba: test/lab.test.ts); la escena está en labEscena.ts.
 */
import { codificar, corrientes3, difEsquema, evaluarPlaca3, nodoDe, patas, rama, tipoDe, voltsDe, type LecturaPlaca, type ModoPlaca, type Montaje3, type Plantilla } from "../../spike/src/engine/placa3";
import type { Verdict } from "../../spike/src/protocol";
import { bienConectado, grafo, pistaPlaca } from "./pistaPlaca";
import { e12Cercano, esE12, esPintada, idPintada, ohmiosDePintada, PINTABLE } from "../../spike/src/engine/pintada";
import { textoOhmios } from "./colores";
import { VACIO } from "./placa3";

export type Modo = ModoPlaca;
/** El modo del multímetro que pide el texto de una tarea; null si la tarea no es de medir. */
export const modoDeTarea = (t: string): Modo | null => (t.includes("AMP") ? "corriente" : t.includes("OHMIOS") ? "ohmios" : t.includes("CONTINUIDAD") ? "continuidad" : t.includes("VOLTAJE") ? "tension" : null);
/** Lo que acaba de pasar en la placa; una tarea se cumple con un hecho (y queda cumplida). */
export type Hecho =
  | { t: "montaje"; antes: Montaje3; m: Montaje3 }
  | { t: "medida"; m: Montaje3; modo: Modo; punto: string; lectura: LecturaPlaca; /** Ramas distintas ya medidas con el amperímetro (lección en paralelo). */ ramas?: number }
  | { t: "comprobar"; m: Montaje3; veredicto: Verdict }
  | { t: "interruptor"; m: Montaje3; abierto: boolean }
  | { t: "voltear"; m: Montaje3; invertida: boolean }
  | { t: "quemado" };

export interface Tarea { texto: string; pista: string; /** Valor ya calculado: solo en una pista posterior. */ solucion?: string; /** Pistas siguientes, si insiste. */ mas?: string[]; /** Texto si la placa ya cumple al llegar a este paso. */ yaListo?: string; listo: (h: Hecho, l: Leccion) => boolean; /** Se cumple con COMPROBAR. */ comprobar?: boolean; /** Hay que calcular: no se ven los mA ni el veredicto antes de comprobar. */ calcula?: boolean }
export type Dibujo = "plano" | "protoboard" | "led" | "resistencia" | "pila" | "multimetro" | "interruptor" | "serie" | "paralelo" | "diodo";
export interface Leccion {
  id: string; titulo: string; dibujo: Dibujo;
  volts: number; /** La pila se puede cambiar. */ ajustable?: boolean; opciones: string[]; inicial: Montaje3; plantilla: Plantilla;
  /** El circuito se da como plano con símbolos: hay que armar ese. */ esquema?: string;
  tareas: Tarea[];
  /** Lo que se dice al terminar, con lo aprendido a la vista. */ final?: string;
  /** Cada voltaje medido queda escrito junto a su pieza. */ etiquetas?: boolean;
  /** Tiene el botón VOLTEAR PILA. */ voltear?: boolean;
  aprendiste: string;
  /** Cómo repetirlo en una protoboard de verdad. */
  real: string;
}

const R = (v: number, n = 1) => `R:${v}:${n}`;
const ROJO = "L:rojo:1", ROJO2 = "L:rojo:2", VERDE = "L:verde:1", DIODO = "D:1N4007:1", SW = "S:int:1";

/** ¿El montaje cumple el circuito de la lección? (el mismo juez que en las partidas). */
export const cumple = (l: Leccion, m: Montaje3) => evaluarPlaca3(l, codificar(m)) === "correcto";
/** Corriente (mA) que pasa por la pieza `id`; 0 si no está. */
export const miliamperios = (l: Leccion, m: Montaje3, id: string) => Math.abs(corrientes3(m, voltsDe(l, m)).piezas[id] ?? 0) * 1000;

/** LED cuya rama atraviesa el amperímetro puesto entre las dos puntas (null si no mide una rama). */
export function ramaMedida(l: Leccion, m: Montaje3, punto: string, amperios: number): string | null {
  const puesto: Montaje3 = { ...m, cables: [...m.cables, punto.split("~") as Montaje3["cables"][number]] };
  return m.piezas.find((p) => tipoDe(p.id) === "L" && Math.abs(miliamperios(l, puesto, p.id) - amperios * 1000) < 0.2)?.id ?? null;
}
/** Lo que se dice al medir la 2.ª rama: las corrientes se suman. */
export function textoSuma(mA: number[]): string {
  const n = (x: number) => (Math.round(x * 10) / 10).toString().replace(".", ",");
  return `${mA.map(n).join(" + ")} da ${n(mA.reduce((a, b) => a + b, 0))} mA. En paralelo las corrientes se suman.`; // sin «=»: la fuente pixel no lo trae
}
const par = (a: string, b: string) => [a, b].sort().join();
/** ¿Las dos puntas están a los dos lados de la pieza `id` (contando lo que unen los cables)? */
export function midePieza(m: Montaje3, punto: string, id: string): boolean {
  const g = grafo(m), p = m.piezas.find((x) => x.id === id);
  if (!p) return false;
  const [a, b] = patas(p).map((h) => g.raiz(nodoDe(h))) as [string, string], [x, y] = punto.split("~").map((h) => g.raiz(nodoDe(h))) as [string, string];
  return par(a, b) === par(x, y);
}
/** ¿Las puntas están entre la barra + y la − (la pila)? */
export function midePila(m: Montaje3, punto: string): boolean {
  const g = grafo(m), [x, y] = punto.split("~").map((h) => g.raiz(nodoDe(h))) as [string, string];
  return par(x, y) === par(g.raiz("+"), g.raiz("-"));
}
const tira = (h: string) => /^(\d),(\d)$/.exec(h);
/** Dos agujeros distintos de una misma tira de 5. */
export const mismaFila = (punto: string) => { const [a, b] = punto.split("~") as [string, string]; return a !== b && !!tira(a) && nodoDe(a) === nodoDe(b); };
/** Misma fila, uno a cada lado del canal central. */
export const cruzaCanal = (punto: string) => { const [a, b] = punto.split("~") as [string, string]; return !!tira(a) && !!tira(b) && tira(a)![1] === tira(b)![1] && nodoDe(a) !== nodoDe(b); };

/** El voltímetro marca con signo; los pasos piden «cuánto», no de qué lado puso las puntas. */
const voltios = (h: Hecho) => (h.t === "medida" && h.lectura && "voltios" in h.lectura ? Math.abs(h.lectura.voltios) : null);
const mideV = (id: string | null, min: number, max: number) => (h: Hecho) => {
  const v = voltios(h);
  return h.t === "medida" && v !== null && v >= min && v <= max && (id ? midePieza(h.m, h.punto, id) : midePila(h.m, h.punto));
};
const mideA = (h: Hecho) => (h.t === "medida" && h.modo === "corriente" && "amperios" in h.lectura && h.lectura.amperios > 0.005);
const mideOhm = (ohmios: number | null, id?: string) => (h: Hecho) => h.t === "medida" && h.modo === "ohmios" && "ohmios" in h.lectura && h.lectura.ohmios === ohmios && (!id || midePieza(h.m, h.punto, id));
const comprobar = (texto: string, pista: string): Tarea => ({ texto, pista, comprobar: true, listo: (h) => h.t === "comprobar" && h.veredicto === "correcto" });
/** Ω y continuidad se miden apagado: sin el cable que sale de la barra +. */
const apagar: Tarea = { texto: "Apaga primero: pestaña Cables, toca el cable rojo y Quitar.", pista: "Es el cable que sale de la barra + .", listo: (h) => h.t === "montaje" && !h.m.cables.some((c) => c.some((x) => x.startsWith("+"))) };
const cuantosLed = (m: Montaje3) => m.piezas.filter((p) => tipoDe(p.id) === "L").length;
/** Tenía el circuito bien y ahora falta un LED. */
const quitoUnLed = (h: Hecho, l: Leccion): h is Extract<Hecho, { t: "montaje" }> => h.t === "montaje" && cumple(l, h.antes) && cuantosLed(h.m) === cuantosLed(h.antes) - 1;

/** LED y cables puestos; falta la resistencia entre la primera y la segunda fila. */
const sinResistencia: Montaje3 = { piezas: [{ id: ROJO, f: 1, c: 1, g: false }], cables: [["+0", "0,4"], ["2,4", "-4"]] };
/** Todo puesto, pero el cable de regreso salió de la fila de abajo de la pata del LED. */
const cableMal: Montaje3 = { ...rama([R(470), ROJO], 0), cables: [["+0", "0,4"], ["3,4", "-4"]] };

export const LECCIONES: Leccion[] = [
  {
    id: "protoboard", titulo: "La protoboard", dibujo: "protoboard", volts: 9, opciones: [R(470), ROJO], inicial: VACIO, plantilla: "led",
    tareas: [
      { texto: "Pestaña Medir, CONTINUIDAD: toca dos agujeros de una misma fila.", pista: "Una fila son los 5 agujeros seguidos de un mismo lado.", listo: (h) => h.t === "medida" && h.modo === "continuidad" && mismaFila(h.punto) && "pasa" in h.lectura && h.lectura.pasa },
      { texto: "Ahora toca la misma fila, un agujero a cada lado de la línea del centro.", pista: "Mismo renglón: uno a la izquierda del canal y otro a la derecha.", listo: (h) => h.t === "medida" && h.modo === "continuidad" && cruzaCanal(h.punto) && "pasa" in h.lectura && !h.lectura.pasa },
      comprobar("Arma: barra + , resistencia, LED, barra - . Pulsa COMPROBAR.", "La resistencia y el LED comparten una fila."),
    ],
    final: "Los puntos son corriente: cargas que circulan. Se mide en mA.",
    aprendiste: "Cada fila de 5 agujeros es un mismo punto. El canal del centro la corta. Las barras + y - recorren todo el borde.",
    real: "Protoboard, pila de 9 V, resistencia 470 Ω y LED rojo. Cada pata en una fila distinta.",
  },
  {
    id: "polaridad", titulo: "Patas del LED", dibujo: "led", volts: 9, opciones: [R(470), ROJO], inicial: rama([R(470), ROJO], 0, [ROJO]), plantilla: "led",
    tareas: [
      { texto: "El LED no enciende. La pila empuja: es el VOLTAJE (V). Mídelo entre sus patas.", pista: "Pestaña Medir, VOLTAJE: un toque en la fila de cada pata.", listo: (h, l) => mideV(ROJO, 8, 9.1)(h) || (h.t === "medida" && cumple(l, h.m) && mideV(ROJO, 1.7, 2.3)(h)) }, // vale si ya lo giró
      { ...comprobar("Hay 9 V en el LED, pero no hay corriente. Prueba a cambiar algo en él y COMPROBAR.", "Mantén el dedo sobre el LED para ver qué puedes cambiar."), yaListo: "El LED ya enciende. Pulsa COMPROBAR.", mas: ["Un LED deja pasar corriente en un solo sentido. Su pata larga (+) va hacia el + .", "Mantén el dedo sobre el LED, pulsa Girar y luego COMPROBAR."] },
    ],
    aprendiste: "Un LED al revés no deja pasar corriente: se queda con los 9 V y no enciende. Aquí no se quema, pero uno real aguanta solo unos 5 V al revés. La pata larga va al + .",
    real: "Pata larga hacia el + . Si las cortaste, el lado plano del borde es el - .",
  },
  {
    id: "resistencia", titulo: "Pintar la R", dibujo: "resistencia", volts: 9, opciones: [PINTABLE, ROJO], inicial: sinResistencia, plantilla: "led",
    tareas: [
      { texto: "Toca la resistencia de abajo, píntala de 100 Ω con la tabla y ponla en las filas 1 y 2.", pista: "Va en el hueco entre el cable rojo y el LED. Una pata en cada fila.", mas: ["Marrón vale 1 y negro 0. La tercera banda dice cuántos ceros siguen.", "100 Ω es marrón-negro-marrón."], listo: (h) => h.t === "quemado" },
      { texto: "Toca la resistencia puesta, píntala de 2200 Ω y compara la luz. Sale un LED nuevo.", pista: "Toca la resistencia en la placa: se abre la tabla para pintarla.", mas: ["2200 es un 2, otro 2 y dos ceros.", "2200 Ω es rojo-rojo-rojo."], listo: (h, l) => h.t === "montaje" && h.m.piezas.some((p) => p.id === idPintada(2200)) && miliamperios(l, h.m, ROJO) > 0.5 },
      { ...comprobar("Calcula y pinta la resistencia para 10 a 20 mA. Pulsa COMPROBAR.", "15 mA son 0,015 A. R es 7 V ÷ corriente."), calcula: true, solucion: "Sale cerca de 470 Ω: amarillo-violeta-marrón." },
    ],
    aprendiste: "La resistencia frena la corriente y se mide en ohmios (Ω). Banda 1 y 2: cifras. Banda 3: ceros. R = (V pila - V del LED) / corriente.",
    real: "Busca amarillo-violeta-marrón (470 Ω) de 1/4 W: con 100 Ω se calentaría. Nunca un LED directo a la pila.",
  },
  {
    id: "voltaje", titulo: "Medir voltaje", dibujo: "multimetro", volts: 9, opciones: [R(470), ROJO], inicial: rama([R(470), ROJO], 0), plantilla: "led", etiquetas: true,
    tareas: [
      { texto: "Medir, VOLTAJE: una punta a cada lado de la resistencia.", pista: "Toca la fila de arriba y la de abajo de la resistencia.", listo: mideV(R(470), 6.5, 7.5) },
      { texto: "Ahora mide el VOLTAJE a los dos lados del LED.", pista: "Toca las dos filas donde están las patas del LED.", listo: mideV(ROJO, 1.7, 2.3) },
      { texto: "Mide la pila: una punta en la barra + y otra en la barra - .", pista: "Las barras son las tiras largas de los bordes.", listo: mideV(null, 8.5, 9.1) },
    ],
    aprendiste: "En serie (una pieza tras otra) los voltajes se suman: 7 V de la R más 2 V del LED son los 9 V de la pila.",
    real: "Multímetro en V continua (escala de 20 V), pila puesta, punta roja hacia el + .",
  },
  {
    id: "corriente", titulo: "Medir corriente", dibujo: "multimetro", volts: 9, opciones: [R(470), ROJO], inicial: rama([R(470), ROJO], 0), plantilla: "led",
    tareas: [
      { texto: "Medir, AMP: pon las puntas en las dos patas de la resistencia y mira el LED.", pista: "Un toque en la fila de arriba y otro en la de abajo de la resistencia.", listo: (h) => h.t === "medida" && h.modo === "corriente" && "aviso" in h.lectura && midePieza(h.m, h.punto, R(470)) },
      { texto: "Abre el camino: pestaña Cables, toca el cable rojo y Quitar.", pista: "Es el cable que sale de la barra + .", listo: (h) => h.t === "montaje" && h.m.cables.length < h.antes.cables.length && h.m.piezas.length === h.antes.piezas.length }, // vale aunque el LED esté quemado
      { texto: "Medir, AMP: una punta en la barra + y otra donde entraba el cable.", pista: "La segunda punta va en la fila de arriba de la resistencia.", listo: mideA },
      comprobar("Quita las puntas: vuelve a poner el cable y pulsa COMPROBAR.", "Un cable de la barra + a la fila de arriba de la resistencia."),
    ],
    aprendiste: "La corriente se mide en serie: abres el camino y el multímetro lo cierra. En paralelo puentea la pieza.",
    real: "Punta roja en la entrada mA, escala de 200 mA. Nunca midas corriente sobre la pila.",
  },
  {
    id: "ohmios", titulo: "Medir resistencia", dibujo: "multimetro", volts: 9, opciones: [R(470), R(1000), ROJO], inicial: rama([R(470), R(1000), ROJO], 0), plantilla: "led", etiquetas: true,
    tareas: [
      apagar,
      { texto: "Medir, OHMIOS: toca las dos patas de la resistencia de arriba.", pista: "Botón Ω. Una punta en la primera fila y otra en la segunda.", listo: mideOhm(470, R(470)) },
      { texto: "OHMIOS: ahora mide las dos resistencias juntas, de punta a punta.", pista: "Una punta en la primera fila y otra en la tercera.", listo: mideOhm(1470) },
      { texto: "OHMIOS: toca las dos patas del LED. ¿Qué marca?", pista: "Las dos filas donde están las patas del LED.", listo: mideOhm(null, ROJO) },
      { texto: "Vuelve a poner el cable rojo. Mide el VOLTAJE en cada resistencia.", pista: "Cable de la barra + a la fila de arriba. Medir, VOLTAJE: una punta a cada lado de la de 470 Ω.", listo: mideV(R(470), 2, 2.5) },
      { texto: "Con el cable rojo puesto, mide el VOLTAJE de la resistencia de 1000 Ω.", pista: "Medir, VOLTAJE: una punta a cada lado de la resistencia del medio.", listo: mideV(R(1000), 4.5, 5) },
    ],
    final: "Pasa la misma corriente: la resistencia mayor se queda con más voltaje.",
    aprendiste: "Ohmios: sin pila. En serie se suman: 470 + 1000 = 1470 Ω; el LED marca OL. Con pila, la mayor se queda con más voltaje.",
    real: "Sin pila. Perilla en Ω, escala 2k. OL (o un 1) es abierto o fuera de escala.",
  },
  {
    id: "pila", titulo: "Cambiar la pila", dibujo: "pila", volts: 9, ajustable: true, opciones: [R(470), R(680), ROJO], inicial: rama([R(470), ROJO], 0), plantilla: "led",
    tareas: [
      { texto: "Baja la pila a 4,5 V con PILA - y mira el LED.", pista: "Pulsa PILA - dos veces. Mira los mA junto al LED.", listo: (h) => h.t === "montaje" && h.m.v === 4.5 },
      { texto: "Súbela a 12 V y mide el VOLTAJE en la resistencia.", pista: "PILA + hasta 12 V. Luego Medir: un toque a cada lado de la resistencia.", listo: (h) => h.t === "medida" && h.m.v === 12 && [R(470), R(680)].some((r) => mideV(r, 9.5, 10.5)(h)) }, // vale también si ya la cambió
      { texto: "Deja una sola R que no fuerce al LED y pulsa COMPROBAR.", pista: "Para quitar una R: tócala y QUITAR. (12 V - 2 V) / 0,015 A: prueba 680 Ω.", comprobar: true, listo: (h) => h.t === "comprobar" && h.veredicto === "correcto" && h.m.v === 12 },
    ],
    aprendiste: "Más voltaje empuja más corriente. Si cambias la pila, revisa la resistencia. Los 12 V son de una fuente de laboratorio, no de una pila.",
    real: "4 pilas AA dan 6 V: usa 330 Ω. Nunca subas la pila sin revisar la resistencia.",
  },
  {
    id: "falla", titulo: "Buscar la falla", dibujo: "multimetro", volts: 9, opciones: [R(470), ROJO], inicial: cableMal, plantilla: "led",
    tareas: [
      apagar,
      { texto: "CONTINUIDAD: ¿hay camino entre la pata de abajo del LED y la barra - ?", pista: "Una punta en la fila de la pata de abajo del LED (la tercera) y otra en la barra azul.", listo: (h) => {
        if (h.t !== "medida" || h.modo !== "continuidad" || !("pasa" in h.lectura) || h.lectura.pasa) return false;
        const led = h.m.piezas.find((p) => p.id === ROJO);
        return !!led && par(...(h.punto.split("~").map(nodoDe) as [string, string])) === par(nodoDe(patas(led)[1]), "-");
      } },
      comprobar("No pita: arregla ese cable, vuelve a poner el rojo y COMPROBAR.", "El de regreso sale de la fila de la pata del LED. El rojo, de la barra + a la fila de arriba de la R."),
    ],
    aprendiste: "Una falla se busca de + a -, apagado. Aquí un cable estaba en otra fila. La continuidad pita en un cable, no en una resistencia ni en un LED.",
    real: "Quita la pila antes de medir continuidad. Si un cable no pita, está cortado o en la fila equivocada.",
  },
  {
    id: "interruptor", titulo: "El interruptor", dibujo: "interruptor", volts: 9, opciones: [SW, R(470), ROJO], inicial: VACIO, plantilla: "interruptor",
    tareas: [
      comprobar("Arma: + , interruptor, resistencia, LED, - . Pulsa COMPROBAR.", "Tres piezas en fila: cada una comparte una fila con la siguiente."),
      { texto: "Pulsa ABRIR INTERRUPTOR y mira el LED.", pista: "El botón está debajo de la protoboard.", listo: (h, l) => h.t === "interruptor" && h.abierto && cumple(l, h.m) },
      { texto: "Con el interruptor abierto, mide el VOLTAJE en sus dos patas.", pista: "Medir, VOLTAJE: toca las dos filas del interruptor.", listo: (h, l) => { const v = voltios(h); return h.t === "medida" && v !== null && v > 6 && midePieza(h.m, h.punto, SW) && l.id === "interruptor"; } },
    ],
    aprendiste: "El interruptor abierto corta el camino: sin corriente, y casi todo el voltaje de la pila aparece entre sus patas.",
    real: "Usa un interruptor deslizante o un pulsador. En el pulsador, usa dos patas opuestas.",
  },
  {
    id: "serie", titulo: "En serie", dibujo: "serie", volts: 9, opciones: [R(330), R(1000), ROJO, ROJO2], inicial: VACIO, plantilla: "serie2",
    tareas: [
      comprobar("Arma una R y DOS LED en fila entre + y - . Pulsa COMPROBAR.", "A la R le quedan 9 V - 4 V. Prueba 330 Ω (naranja-naranja-marrón)."),
      { texto: "Quita un LED (tócalo, Quitar) y mira el otro.", pista: "Primero deja el circuito bien y luego quita uno.", listo: quitoUnLed },
    ],
    aprendiste: "En serie hay un solo camino: la misma corriente pasa por todo y si falta una pieza se apaga todo.",
    real: "Dos LED rojos y 330 Ω con 9 V: unos 15 mA por los dos.",
  },
  {
    id: "paralelo", titulo: "En paralelo", dibujo: "paralelo", volts: 9, opciones: [R(470), R(470, 2), ROJO, VERDE], inicial: rama([R(470), ROJO], 0), plantilla: "paralelo2",
    tareas: [
      comprobar("Del otro lado, arma el LED verde con SU resistencia de + a - . COMPROBAR.", "Haz un segundo camino completo a la derecha del canal."),
      { texto: "Medir, AMP: mide la corriente de cada rama, una por una.", pista: "Como en la lección 5: quita el cable + de una rama, mide en el hueco y vuélvelo a poner. Luego la otra.", listo: (h) => h.t === "medida" && h.modo === "corriente" && (h.ramas ?? 0) >= 2 },
      { texto: "Quita un LED (tócalo, Quitar) y mira el otro.", pista: "Primero deja los dos encendidos y luego quita uno.", listo: (h, l) => quitoUnLed(h, l) && h.m.piezas.some((p) => tipoDe(p.id) === "L" && miliamperios(l, h.m, p.id) >= 10) },
    ],
    aprendiste: "En paralelo cada rama (R + LED) tiene su camino, recibe los 9 V y no depende de la otra. La pila entrega la suma de las corrientes.",
    real: "Cada LED con su propia resistencia. El verde pide un poco más de voltaje que el rojo.",
  },
  {
    id: "plano", titulo: "Leer un plano", dibujo: "plano", volts: 9, opciones: [SW, R(470), R(470, 2), R(100), ROJO, VERDE], inicial: VACIO, plantilla: "soloRojo", esquema: "S:int R:470 L:rojo/R:470 L:verde",
    tareas: [
      comprobar("Arma lo que muestra el plano de abajo y pulsa COMPROBAR.", "Cada fila del plano es un camino de + a -. La palanca es el interruptor."),
      { texto: "¿Qué LED apagará el interruptor? Toca aquí, mira el plano y pruébalo.", pista: "El botón está debajo de la protoboard.", listo: (h, l) => h.t === "interruptor" && h.abierto && cumple(l, h.m) },
    ],
    aprendiste: "En un plano cada símbolo es una pieza y cada línea una unión. El interruptor solo apaga el camino donde está dibujado.",
    real: "Pon el plano al lado de la protoboard y arma un camino completo antes de empezar el otro.",
  },
  {
    id: "reto", titulo: "Reto: protegerlo", dibujo: "diodo", volts: 9, opciones: [R(470), R(100), DIODO, ROJO], inicial: VACIO, plantilla: "protegido", voltear: true,
    tareas: [
      comprobar("Reto: resistencia, diodo y LED que aguanten la pila al revés. COMPROBAR.", "Los tres en fila. R de 470 Ω (amarillo-violeta-marrón)."),
      { texto: "Pulsa VOLTEAR PILA y mira los puntos.", pista: "El botón está debajo de la protoboard.", listo: (h, l) => h.t === "voltear" && h.invertida && cumple(l, h.m) },
      { texto: "Con la pila al revés, mide el VOLTAJE de la pila: punta roja en la barra + .", pista: "Medir, VOLTAJE: una punta en la barra + y otra en la barra - . ¿Qué signo sale?", listo: (h) => h.t === "medida" && h.modo === "tension" && "voltios" in h.lectura && h.lectura.voltios < -8 && midePila(h.m, h.punto) },
      { texto: "Pon la pila al derecho y mide el VOLTAJE a los dos lados del diodo.", pista: "VOLTEAR PILA otra vez. Medir, VOLTAJE: toca las dos filas del diodo.", listo: mideV(DIODO, 0.4, 1) },
    ],
    aprendiste: "Un diodo deja pasar en un solo sentido y se queda unos 0,7 V. Con la pila al revés el voltímetro marca negativo y el diodo protege.",
    real: "Diodo 1N4007: su franja (gris en el real, naranja aquí) marca el cátodo, hacia el - .",
  },
];
export const leccion = (id: string) => LECCIONES.find((l) => l.id === id);

/** Primera tarea sin cumplir (tareas.length: lección terminada). */
export const actual = (l: Leccion, hechas: ReadonlySet<number>) => { const i = l.tareas.findIndex((_, k) => !hechas.has(k)); return i < 0 ? l.tareas.length : i; };
/** Tareas cumplidas tras un hecho. Las de comprobar solo cuentan en su turno; las demás se cumplen en cualquier orden. */
export function avanzar(l: Leccion, hechas: ReadonlySet<number>, h: Hecho): Set<number> {
  const n = new Set(hechas);
  l.tareas.forEach((t, k) => { if (!n.has(k) && (!t.comprobar || k === actual(l, n)) && t.listo(h, l)) n.add(k); });
  return n;
}

/** Pista de la tarea en curso. En un montaje: primero la idea y, si insiste, qué le falta a LO QUE ARMÓ. */
export function pista(l: Leccion, hechas: ReadonlySet<number>, m: Montaje3, veces: number): string {
  const t = l.tareas[actual(l, hechas)];
  if (!t) return "Lección terminada.";
  if (t.mas) return t.comprobar && cumple(l, m) ? "Está bien conectado. Pulsa COMPROBAR." : [t.pista, ...t.mas][Math.min(Math.max(veces, 1), t.mas.length + 1) - 1]!;
  if (!t.comprobar || l.ajustable) return t.pista; // con pila ajustable el paso pide una pila concreta
  if (l.esquema) return veces > 1 ? difEsquema(m, l.esquema, l.volts) ?? "Ya coincide con el plano. Pulsa COMPROBAR." : t.pista;
  const p = pistaPlaca(m, l.plantilla, veces - 1, l.volts);
  if (t.calcula) { // la primera pista da la fórmula; el valor, solo si insiste
    const valor = veces > 2 ? t.solucion! : t.pista;
    if (!bienConectado(p)) return veces === 1 ? t.pista : `${p.replace(/CHECK/g, "COMPROBAR")}${veces > 2 ? ` ${valor}` : ""}`;
    if (cumple(l, m)) return "Está bien conectado. Pulsa COMPROBAR.";
    const alta = miliamperios(l, m, ROJO) < 10;
    return `Con esa R pasa ${alta ? "poca" : "demasiada"} corriente: pon una ${alta ? "menor" : "mayor"}. ${valor}`;
  }
  return bienConectado(p) ? (cumple(l, m) ? "Está bien conectado. Pulsa COMPROBAR." : `Bien conectado, pero revisa los valores. ${t.pista}`) : veces > 1 ? p.replace(/CHECK/g, "COMPROBAR") : t.pista;
}

/** Lo que se dice al pulsar COMPROBAR, con las cifras reales del circuito. */
export function textoVeredicto(l: Leccion, m: Montaje3, v: Verdict, falta = false): string {
  const leds = m.piezas.filter((p) => tipoDe(p.id) === "L").map((p) => `${(Math.round(miliamperios(l, m, p.id) * 10) / 10).toString().replace(".", ",")} mA`).join(" y ");
  const rara = m.piezas.map((p) => (esPintada(p.id) ? ohmiosDePintada(p.id) : 0)).find((o) => o && !esE12(o)); // pintó un valor que no se vende
  if (v === "correcto") return falta ? "El circuito funciona, pero falta el paso de arriba." : `¡Correcto! LED con ${leds}.${rara ? ` Ojo: ${textoOhmios(rara)} no es un valor comercial; usa ${textoOhmios(e12Cercano(rara))}.` : ""}`;
  if (v === "corto") return "Corto: hay un camino de + a - sin nada que frene.";
  if (v === "se quema") return "Se quema: le llega demasiada corriente.";
  if (v === "demasiado") return `Demasiada corriente (${leds}). Sube la resistencia.`;
  if (v === "poco") return `Poca corriente (${leds}). Baja la resistencia.`;
  const dif = l.esquema && difEsquema(m, l.esquema, voltsDe(l, m));
  if (dif) return dif;
  return pistaPlaca(m, l.plantilla, 1, voltsDe(l, m)).replace(/Está bien conectado\. Pulsa CHECK.*/, "Falta algo para cumplir el objetivo.").replace(/CHECK/g, "COMPROBAR");
}

// ---------------------------------------------------------------- evidencia de aprendizaje

export interface Registro { comprobaciones: number; quemados: number; /** Cortos y fusibles fundidos: informes viejos no los traen. */ cortos?: number; fusibles?: number; medidas: number; pistas: number; hecha: boolean }
export type Informe = Partial<Record<string, Registro>>;
export const vacio = (): Registro => ({ comprobaciones: 0, quemados: 0, cortos: 0, fusibles: 0, medidas: 0, pistas: 0, hecha: false });
type Disco = Pick<Storage, "getItem" | "setItem"> | null;
const clave = (alias: string) => `circuitsync.ruta.${alias.trim().toLowerCase()}`;
export function cargarInforme(alias: string, d: Disco): Informe {
  try { const x = JSON.parse(d?.getItem(clave(alias)) ?? "{}"); return x && typeof x === "object" ? x : {}; } catch { return {}; }
}
export function guardarInforme(alias: string, inf: Informe, d: Disco): void {
  try { d?.setItem(clave(alias), JSON.stringify(inf)); } catch { /* sin disco */ }
}
/** Solo cuenta el primer recorrido: repetir una lección terminada no cambia su evidencia. */
export function anotar(inf: Informe, id: string, cambio: (r: Registro) => void): Informe {
  const r = { ...vacio(), ...inf[id] };
  if (r.hecha) return inf;
  cambio(r);
  return { ...inf, [id]: r };
}
export function totales(inf: Informe) {
  const rs = LECCIONES.map((l) => inf[l.id]).filter((r): r is Registro => !!r), hechas = rs.filter((r) => r.hecha);
  const suma = (f: (r: Registro) => number) => rs.reduce((a, r) => a + f(r), 0);
  return { hechas: hechas.length, comprobaciones: suma((r) => r.comprobaciones), quemados: suma((r) => r.quemados), cortos: suma((r) => r.cortos ?? 0), fusibles: suma((r) => r.fusibles ?? 0), medidas: suma((r) => r.medidas), pistas: suma((r) => r.pistas) };
}
/** Informe en texto, para pegarlo donde haga falta. */
export function textoInforme(alias: string, inf: Informe): string {
  const t = totales(inf);
  return [
    `CircuitSync - Ruta Protoboard - ${alias}`,
    `Lecciones terminadas: ${t.hechas}/${LECCIONES.length}`,
    `Comprobaciones: ${t.comprobaciones} · medidas: ${t.medidas} · LED quemados: ${t.quemados} · cortos: ${t.cortos} · fusibles fundidos: ${t.fusibles} · pistas: ${t.pistas}`,
    "",
    "Lección | comprobaciones | medidas | quemados | cortos | fusibles | pistas",
    ...LECCIONES.map((l) => { const r = inf[l.id]; return r?.hecha ? `${l.titulo} | ${r.comprobaciones} | ${r.medidas} | ${r.quemados} | ${r.cortos ?? 0} | ${r.fusibles ?? 0} | ${r.pistas}` : `${l.titulo} | sin terminar`; }),
  ].join("\n");
}
