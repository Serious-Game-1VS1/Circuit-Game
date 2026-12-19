/**
 * Mecánica «placa»: «Que la nave no se apague» (boceto propuestas/BOCETO-PLACA-NUEVA-v2.html). UN circuito que crece en tres niveles sobre la
 * protoboard de 11 filas (tableroNave.ts, en el lienzo de Phaser bajo esta capa HTML, que aquí se vuelve transparente). Los pasos y las
 * pistas los da el motor (engine/guiaNave.ts) y lo que pasa con cada incidente, `revisarNave`: CHECK lo anima y, si la nave aguanta el
 * último paso, manda la jugada; el árbitro juzga con el mismo motor. Contrato: handoff/placa-contrato.md.
 * 14-dic (Novato): sin botón CHECK ni franja inferior. La prueba del paso empieza al encender el interruptor o sola, cuando lo del paso ya funciona (`auto`);
 * el paso y los avisos van en una tira sobre la placa. Los modos sin pasos (Técnico, Experto, Maestro) conservan su CHECK, ahora en esa tira.
 * Modo Experto (`reto.modo`, boceto BOCETO-PLACA-EXPERTO.html, handoff/placa-experto-contrato.md): la misma pantalla con la placa entera libre, sin
 * pasos ni ayudas: solo el encargo, la ficha de cada pieza, pistas que cuestan 30 s y un CHECK que anuncia las pruebas y explica el fallo.
 * Modo Técnico (boceto BOCETO-PLACA-TECNICO.html, motor ejercicios/placaTecnico.ts): las zonas y cables fijos del Novato con el CHECK, las fichas y los
 * valores del Experto, sin pasos ni rótulos «ON»; el juicio del Experto sin la regla del fusible menor y pistas gratis en 3 escalones.
 * Modo Maestro (boceto BOCETO-PLACA-MAESTRO.html, motor ejercicios/placaMaestro.ts): la pantalla del Experto sobre una nave que llega armada (averiada o
 * fuera de ficha); cada nivel arranca de su `base`; medidas contadas (las de más las cobra el árbitro), 3 pistas pagadas que no nombran la pieza y, en N3,
 * la ficha del encargo en la META. «No tocar lo bueno» solo lo sabe el árbitro: si la nave aguanta y aun así no aprueba, se dice sin decir qué.
 */
import type * as Phaser from "phaser";
import { cambios, cuentaPlacaTecnico, fallaFicha, ideaPlacaTecnico, NOMBRE_MAESTRO, pistaMaestro, porQueMaestro, textoFicha, type EjPlacaVisto } from "../../../spike/src/engine/ejercicios";
import { ENCARGO, pistaExperto, porQueFallo, revisarExperto, textoQuemada, type RevisionExperto } from "../../../spike/src/engine/experto";
import { cumple, pasoNave, PASOS, pistaNave, puentePedido, rotura, textoPaso, type Idea, type Pista, type TipoPista } from "../../../spike/src/engine/guiaNave";
import {
  codificar, conFijos, decodificar, ENUNCIADOS, FILAS_NAVE, luce, medirPlaca3, nodoDe, patas, puedePoner, R_MAX_W, revisarNave, tipoDe, valorDe, zonaHoyo, ZONAS_NAVE,
  type CuadroNave, type FallaNave, type Montaje3, type PlantillaNave, type RevisionNave,
} from "../../../spike/src/engine/placa3";
import type { Verdict, ZonaView } from "../../../spike/src/protocol";
import { sonar } from "../audio";
import { altoIdea, dibujarIdea, IDEA } from "../ideaNave";
import { PALETA } from "../paleta";
import { ALTO3, ANCHO3, bordesZona, colX, coordHoyo, filaY, hoyoLibre, pruebaNave, quitar3, RIEL_MAS, VACIO, X0, zonaLupa } from "../placaNave";
import { ALZA, GAV3, MARGEN_BAJO, TableroNave } from "../tableroNave";
import { adelantarCheck, coma, quieto, REINTENTAR, type Mesa, type Vista } from "./dibujo";
import { salaMaquinas } from "./maquinas";
import { manoSvg, ponTarjeta, primeraVez } from "./resultado";
import "./placa.css";

/** Enunciado de Novato distinto del de spike (ENUNCIADOS viaja al árbitro y se busca por texto: no se toca). Nivel 1: los focos deben ser independientes. */
export const META_NOVATO: Partial<Record<PlantillaNave, string>> = {
  nave1: "Enciende los 2 focos con un interruptor. Si uno se funde, el otro sigue",
  nave2: "Se va la luz. La luz de emergencia debe seguir encendida, sin quemarse", // apagón: ni qué pieza ni dónde
};
/** Pasos de Novato que no dicen qué poner ni dónde (los de spike sí: allí se quedan, sin tocar). */
export const PASO_NOVATO: Partial<Record<PlantillaNave, string[]>> = {
  nave2: ["Enciende la luz de emergencia sin que se queme.", "Se va la luz: la de emergencia debe seguir encendida.", "Que la energía guardada no se escape a los focos."],
};
const CAMINO_Q = "¿Tu camino sale del rojo (+) y vuelve al azul (−)?", OTRO_FOCO = "Si un foco se funde, ¿por dónde pasa la corriente del otro?";
const FRENA = "¿Qué frena la corriente antes de que llegue a la luz de emergencia?", SIN_PILA = "Sin pila, ¿de dónde saca energía la luz de emergencia?", ESCAPA = "Sin pila, ¿a dónde se va la energía guardada?";
/** Pista de Novato antes de los dos fallos: una pregunta que orienta, sin decir qué pieza mover. */
const PREGUNTA: Record<TipoPista, string> = {
  corto: "¿Hay un camino del + al − por el que la corriente no encuentre nada que la frene?", fusibleQuemado: "¿Cuánta corriente pasa por ahí? Mira qué unen sus patas.",
  sitio: "¿Queda en la zona un sitio libre para lo que falta?", falta: "¿Tienes en la placa todo lo que pide este paso?", patasUnidas: "¿Alguna pieza tiene sus dos patas unidas entre sí?",
  pataSuelta: "¿Todas las patas llevan a algún sitio?", girar: "¿Alguna pieza deja pasar la corriente en un solo sentido y está al revés?", sinCamino: CAMINO_Q, mismaBarra: CAMINO_Q,
  capEnCamino: CAMINO_Q, noRecibe: CAMINO_Q, debil: CAMINO_Q, sinR: FRENA, mucha: FRENA, poca: "¿Qué frena de más, o se reparte, la corriente de la luz de emergencia?",
  motorFlojo: "¿Con quién comparte el motor su corriente?", interruptorFuera: "¿La corriente de los focos pasa por el interruptor?", capReves: "¿La pata + mira hacia el rojo (+)?",
  encender: "¿Cómo está el interruptor?", serie: OTRO_FOCO, capSuelta: SIN_PILA, capNoAlimenta: SIN_PILA, fuga: ESCAPA, apagonCorto: SIN_PILA,
  fusibleFuera: "¿La corriente del motor pasa por el fusible?", fusibleLejos: "¿La corriente del motor pasa por el fusible?", fusibleTodo: "Si el motor hace corto, ¿qué más se queda sin camino?",
  golpeFoco: OTRO_FOCO, golpeApagon: SIN_PILA, golpeCorto: "Si el motor hace corto, ¿qué más se queda sin camino?", listo: "Lo de este paso ya funciona.", otro: "¿Qué cambió con lo último que moviste?",
};
/** Apagón, lo que depende de la pieza que aún no está: por paso, la pregunta y (tras dos fallos) para qué sirve, sin nombrarla. */
const APAGON: [string, string][] = [[FRENA, "Algo tiene que frenar su corriente."], [SIN_PILA, "Algo tiene que guardar energía mientras hay pila."], [ESCAPA, "Algo debe dejar pasar la corriente en un solo sentido."]];
const APAGON_PIDE: ReadonlySet<TipoPista> = new Set(["falta", "sinR", "mucha", "fuga", "apagonCorto", "capSuelta", "capNoAlimenta"]);
/** Pista de Novato: primero la pregunta, sin señalar nada; con `insiste` (dos fallos en el nivel) la del motor, que nombra la pieza. El apagón no la nombra nunca. */
export function pistaNovato(x: Pista, p: PlantillaNave, k: number, insiste: boolean): { texto: string; marca: Pista["marca"]; idea: Idea | null } {
  const nada = { piezas: [], cables: [], tiras: [] };
  if (p === "nave2") {
    const paso = APAGON_PIDE.has(x.tipo) ? APAGON[k] : undefined, q = paso?.[0] ?? PREGUNTA[x.tipo];
    return { texto: insiste && paso ? `${q} ${paso[1]}` : q, marca: insiste ? { ...nada, piezas: x.marca.piezas } : nada, idea: null };
  }
  return insiste ? { texto: x.texto, marca: x.marca, idea: x.idea } : { texto: PREGUNTA[x.tipo], marca: nada, idea: null };
}
/** Tarjeta de fallo de Novato: qué se vio en la placa (el porqué, sin la solución). */
const VISTO: Partial<Record<FallaNave, string>> = {
  corto: "La corriente va del + al − sin nada que la frene.", focos: "Los focos no encienden como deben.", interruptor: "El interruptor no apaga los focos.",
  serie: "Se fundió un foco y el otro se apagó también.", led: "La luz de emergencia no enciende.", ledQuema: "Demasiada corriente: la luz de emergencia se quema.",
  ledMucho: "A la luz de emergencia le llega demasiada corriente.", ledPoco: "A la luz de emergencia le llega muy poca corriente.", capReves: "Algo está al revés y se calienta.",
  sinCapacitor: "Se fue la luz y la de emergencia se apagó.", capSuelto: "Se fue la luz y la de emergencia se apagó enseguida.", fuga: "Se fue la luz y la energía guardada se escapó a los focos.",
  motor: "El motor no gira como debe.", sinFusible: "El motor hizo corto y nada lo cortó.", fusibleLejos: "El motor hizo corto y nada lo cortó.", fusibleTodo: "El motor hizo corto y se apagó algo más.", tormenta: "La tormenta apagó parte de la nave.",
};
/** Enunciado de más de esto (caracteres) no cabe en 2 renglones de la bahía: se corta y la «?» muestra el texto entero. */
const META_CORTA = 74;
/** ¿Hubo algo quitado entre dos montajes (pieza o cable)? Entonces la tira ofrece DESHACER. */
export const seQuito = (antes: Montaje3, despues: Montaje3) => despues.piezas.length < antes.piezas.length || despues.cables.length < antes.cables.length;

/**
 * Novato nivel 1, la mano (solo la primera vez): el gesto que toca enseñar, uno cada vez; null = ninguno. «poner» hasta tener las piezas
 * (`armado`), «cable» hasta el primer cable (`cableo`; el resto del cableado es del jugador) y «probar» cuando solo falta mover el interruptor.
 */
export function gestoMano(x: { armado: boolean; cableo: boolean; abierto: boolean; apagado: boolean; que: ReturnType<typeof pruebaNave> }): "poner" | "cable" | "probar" | null {
  if (x.abierto ? x.apagado || x.que !== "falta" : x.que === "pedir") return "probar";
  return !x.armado ? "poner" : !x.cableo ? "cable" : null;
}
/** Dónde suelta la mano una pieza de LUCES (fila de arriba y columna): un sitio libre, si lo hay fuera de las dos filas de otra (no regala el paralelo). */
export function sitioMano(m: Montaje3, id: string): { f: number; c: number } | undefined {
  const libres = (tipoDe(id) === "S" ? [0, 1] : [1, 0]).flatMap((f) => [7, 2, 6, 3].map((c) => ({ f, c }))).filter(({ f, c }) => puedePoner(m, id, f, c, 1));
  return libres.find(({ f, c }) => !m.piezas.some((q) => q.f === f && q.c < 5 === c < 5)) ?? libres[0];
}

const NOMBRE = ["LUCES", "APAGÓN", "ARRANQUE"];
/** Maestro: la META de cada nivel y lo aprendido (con las medidas y los cambios del nivel). */
const META_MA = (e: EjPlacaVisto) => (e.ficha ? `Encargo: ${textoFicha(e.ficha)}`
  : e.nivel === 0 ? "La nave llegó con 2 averías. Mide y cambia solo lo que está mal." : "2 averías: una solo se ve en la tormenta. Cambia solo lo malo.");
const LOGRO_MA = [
  (n: number, c: number) => `Encontraste las 2 averías con ${n} medidas y ${c} cambios, sin tocar lo bueno.`,
  (n: number, c: number) => `La avería oculta estaba en una protección. ${n} medidas, ${c} cambios.`,
  (_n: number, c: number) => `Rediseño con ${c} cambios: cumple la pila, el apagón y el fusible justo.`,
];
/** Lo que se aprendió en cada nivel (cartel de nivel superado). */
const LOGRO: Record<PlantillaNave, string> = {
  nave1: "Cada foco tiene su propio camino (en paralelo): si uno se funde, el otro sigue. En serie compartirían un solo camino y se apagarían los dos.",
  nave2: "El capacitor guardó energía y el diodo no la dejó escapar hacia los focos.",
  nave3: "El fusible se fundió solo en el camino del motor: lo demás siguió encendido. Se elige uno que aguante más que la corriente normal del motor, pero no tanto que no proteja.",
  tormenta: "¡Aguantó! Cada foco con su camino, el capacitor y el diodo para el apagón y el fusible solo en el motor.",
};
/** Pieza quemada en vivo: qué pasó (con cifras), por qué y qué hacer. Lo dice en el momento la barra de abajo y lo repite la PISTA. */
export function porQue(id: string, amps: number, conR = false) {
  const t = tipoDe(id), mA = amps >= 1 ? "más de 1 A" : `${Math.round(amps * 1000)} mA`;
  if (t === "U") return { titulo: "¡SE FUNDIÓ EL FUSIBLE!", hecho: `El fusible se fundió: le pasó más de ${coma(Number(valorDe(id)), 1)} A.`, causa: "Por su camino el + llega al − casi sin nada que frene: es un corto.", quitar: "Tócalo y pulsa Quitar.", idea: "corto" as Idea, motivo: "fusible" };
  if (t === "R") return { titulo: "¡SE QUEMÓ LA RESISTENCIA!", hecho: `La resistencia se quemó: recibió ${coma(amps ** 2 * Number(valorDe(id)), 1)} W y aguanta ${coma(R_MAX_W, 2)} W.`, causa: "Va casi directo del + al −: nada más frena su corriente.", quitar: "Tócala y pulsa Quitar.", idea: "corto" as Idea, motivo: "resistencia" };
  return { titulo: "¡SE QUEMÓ EL LED!", hecho: `El LED se quemó: le llegaron ${mA} y aguanta 30 mA.`, causa: conR && amps >= 1 ? "La resistencia no está en su camino: debe ir uno detrás del otro con el LED." : "Le falta una resistencia que frene más la corriente.", quitar: "Tócalo y pulsa Quitar.", idea: "resistencia" as Idea, motivo: "ledQuema" };
}

/** La placa sola, en coordenadas del tablero: 360 de ancho (desde −X0) y ALTO3 + 8 de alto (con su borde). La franja y las pestañas van aparte, a tamaño real (tableroNave.ts). */
const ANCHO_T = 360, ALTO_P = ALTO3 + 8;

interface Ctl { cambio(m: Montaje3): void; aviso(t: string, fallo?: boolean): void; medir(): ((punto: string) => void) | null; bloqueado(): boolean; gaveta(): void; toque(): void; quema(q: { id: string; amps: number }[]): void; palanca(cerrado: boolean): void }
/** El tablero de la partida en curso: vive en la escena y lo comparten los tres niveles (cada nivel es una Vista nueva con su `ctl`). */
interface Vivo { escena: Phaser.Scene; t: TableroNave; ctl: Ctl; idea?: Phaser.GameObjects.Container }
let vivo: Vivo | null = null;
/** Montaje aprobado por el árbitro en el nivel anterior: el siguiente sigue con él (si se perdió por tiempo, arranca de `reto.base`). */
let aprobado: { nivel: number; m: Montaje3; modo: EjPlacaVisto["modo"] } | null = null;
/** Lupa de pantallas bajas (BOCETO-BORNES-PLACA-Q2, problema 2, opción B): el jugador pidió VER TODA (vale para toda la partida). */
let verToda = false;
/** Con la placa entera, agujeros a menos de esto (px de pantalla entre columnas) piden la lupa: 375×553 con muesca, 11,4; 320×460, 12,4; 375×667, 17,2 (sin lupa). */
const LUPA_PX = 15, PASO_COL = 26;
/** Lupa: la zona ampliada (`z`; null: placa entera) y si va el botón VER TODA / VER ZONA: solo cuando hay una zona que ampliar. */
export const vistaLupa = (puede: boolean, zona: number | null, verToda: boolean) => ({ boton: puede && zona !== null, z: puede && !verToda ? zona : null });

/** Lo que dice la tira en cada golpe de un incidente: se funde un foco, apagón, vuelve la energía y corto del motor. */
const GOLPES = {
  pasos: ["¡Se fundió un foco! ¿Qué pasa con el otro?", "¡Se cortó la energía!", "Volvió la energía.", "¡El motor hizo corto!"],
  sinPasos: ["Prueba: se funde un foco.", "Prueba: apagón.", "Volvió la energía.", "Prueba: el motor hace corto."],
  /** La tormenta que se repite con la nave ya aprobada: no debe leerse como un fallo. */
  aprobada: ["Tormenta: se funde un foco. El otro sigue.", "Tormenta: apagón. Tu nave aguanta.", "Tormenta: vuelve la energía.", "Tormenta: el motor hace corto. Actúa el fusible."],
};
export function dichoIncidente(antes: CuadroNave["e"], e: CuadroNave["e"], modo: keyof typeof GOLPES): string | null {
  const k = !antes.fundido && e.fundido ? 0 : !antes.sinPila && e.sinPila ? 1 : antes.sinPila && !e.sinPila ? 2 : !antes.motorCorto && e.motorCorto ? 3 : -1;
  return GOLPES[modo][k] ?? null;
}

function tableroDe(escena: Phaser.Scene, ctl: Ctl) {
  if (vivo) { vivo.ctl = ctl; return vivo; }
  const v: Vivo = { escena, ctl, t: undefined as unknown as TableroNave };
  v.t = new TableroNave(escena, 0, 0, {
    cambio: (m) => v.ctl.cambio(m), aviso: (t, fallo) => v.ctl.aviso(t, fallo), medir: () => v.ctl.medir(), bloqueado: () => v.ctl.bloqueado(), gaveta: () => v.ctl.gaveta(), quema: (q) => v.ctl.quema(q), palanca: (c) => v.ctl.palanca(c),
  });
  escena.input.on("pointerdown", () => v.ctl.toque());
  escena.events.once("shutdown", () => { if (vivo === v) vivo = null; }); // la escena destruye sus objetos: la próxima partida crea otro
  return (vivo = v);
}

export function placa(raiz: HTMLElement, z: ZonaView, mesa: Mesa, escena: Phaser.Scene): Vista {
  const e = z.reto as EjPlacaVisto, MA = e.modo === "maestro", p = e.plantilla as PlantillaNave, X = e.modo === "experto" || MA, T = e.modo === "tecnico", L = X || T, zonas = X ? undefined : ZONAS_NAVE[p], v = e.volts, pasos = PASOS[p];
  /** Técnico: el juicio del Experto sin la regla del fusible menor (sin opciones). */
  const ops = T ? [] : e.opciones, rev = (q: PlantillaNave) => revisarExperto(q, m, v, ops);
  /** Aprendiz y Técnico: cables fijos y puentes de las zonas abiertas. Experto: la placa tal cual. */
  const fijos = (m0: Montaje3) => (zonas === undefined ? m0 : conFijos(m0, zonas));
  if (!e.nivel) { aprobado = null; verToda = false; } // partida nueva
  const sigue = !MA && aprobado?.nivel === e.nivel - 1 && aprobado.modo === e.modo;// Maestro: cada nivel llega con su nave (averiada o por rediseñar)
  let m = fijos(sigue ? aprobado!.m : decodificar(e.base, e.opciones, FILAS_NAVE) ?? VACIO);
  /** Maestro: la nave con la que llegó el nivel, las medidas usadas y la última falla vista en el CHECK (para la pista). */
  const base0 = m, gratis = e.medidas ?? 0;
  let medidas = 0, fallaVista: string | null = null;
  const confirmados = new Set<number>();
  let hecho = false, animando = false, tocaSeguir = false, probada = "", ultimaPista = "";
  /** Novato (14-dic, sin botón CHECK): el jugador acaba de encender el interruptor; eso pide la prueba del paso (`auto`). */
  let pedida = false;
  /** Lupa: zona del nivel (Novato y Técnico; Experto y Maestro no tienen zonas) y la que se ve ahora; va a donde señale la PISTA o lo quemado y se queda ahí. */
  const zonaNivel = X || p === "tormenta" ? null : ZONAS_NAVE[p] - 1;
  let foco = zonaNivel, conIdea = false;
  /** Tras fallar la tormenta, la pista habla de ella hasta el próximo cambio. */
  let guiaDe: PlantillaNave = p;
  /** Técnico: el nivel cuya cuenta da la 3.ª pista (tras la tormenta, el del golpe que falló). */
  let cuentaDe: PlantillaNave = p;
  let av: { t: string; fallo: boolean; cuadro: number; hasta: number } | null = null;
  /** Pista (o el enunciado entero, «?») en la tira de arriba, en lugar del paso: la zona señalada late en la placa y nada la tapa. `boton`: pedir otra pista de pago. */
  let pistaT: { texto: string; tipo: "pista" | "meta"; hasta: number; boton?: { rotulo: string; alTocar: () => void } } | null = null;
  /** Lo que se acaba de quitar (pieza o cable): la tira ofrece DESHACER unos segundos, hasta el próximo cambio. */
  let deshacer: { m: Montaje3; hasta: number } | null = null;
  let cache: { clave: string; paso: ReturnType<typeof pasoNave>; pista: Pista; apagado: boolean } | undefined;
  /** Novato: fallos del nivel; con dos, las pistas pasan de preguntar a nombrar (`pistaNovato`). */
  let fallos = 0;
  /** Novato: la tarjeta de fallo (retos/resultado.ts) sale cuando ya se vio en la placa y en la comedia. */
  let quitarTarjeta: (() => void) | null = null, citada: Phaser.Time.TimerEvent | null = null, saltar: (() => void) | null = null;
  /** Novato, nivel 1: la mano que enseña a poner, cablear y probar (`gestoMano`), una sola vez y hasta la primera prueba. */
  let conMano = !L && p === "nave1" && !e.nivel && primeraVez("cs-mano-placa"), armado = false, cableo = false;
  /** Por qué se quemó cada pieza quemada que sigue en la placa (`t.quemadas`). */
  const quemas = new Map<string, ReturnType<typeof porQue>>();
  /** Experto: la frase de cada pieza quemada (con sus cifras), dicha al quemarse. */
  const quemasX = new Map<string, string>();

  const retos = raiz.closest<HTMLElement>(".retos"), bahia = retos?.querySelector<HTMLElement>(".bahia");
  retos?.classList.add("con-lienzo");
  /** Novato: la sala de máquinas en la bahía (`[data-sala]` en placa.css la enseña; con otra vista se oculta sola). */
  retos?.style.removeProperty("--sala"); bahia?.querySelector(".maquinas")?.remove();
  const sala = !L && bahia ? salaMaquinas(bahia) : null;
  // 14-dic: sin franja inferior (las gavetas bajan y la placa crece). El paso y los avisos, en una tira pixel-art sobre la placa; el botón CHECK solo en los modos sin pasos.
  // 16-dic (boceto BOCETO-TACTIL-PLACA): la tira mide 40 fijos y lleva, según el momento, el paso, el aviso, la pista (✕ de 44 × 44) o «Quitado · DESHACER» (100 × 44).
  raiz.innerHTML = `<section class="pl"${L ? "" : " data-tarjeta"}${sala ? " data-sala" : ""}><div class="tira"><div><p role="status"></p><button type="button" class="chk"${L ? "" : " hidden"}>CHECK</button><button type="button" class="des" hidden>DESHACER</button><button type="button" class="otra" hidden></button><button type="button" class="cierra" aria-label="Cerrar" hidden>✕</button><button type="button" class="toda" hidden></button></div></div><div class="hueco"></div><svg class="guia" aria-hidden="true"></svg></section>`;
  const seccion = raiz.querySelector<HTMLElement>(".pl")!, guiaMano = raiz.querySelector<SVGSVGElement>(".guia")!;
  const hueco = raiz.querySelector<HTMLElement>(".hueco")!, estado = raiz.querySelector<HTMLElement>("p")!, boton = raiz.querySelector<HTMLButtonElement>(".chk")!;
  const tira = raiz.querySelector<HTMLElement>(".tira")!, des = raiz.querySelector<HTMLButtonElement>(".des")!, otra = raiz.querySelector<HTMLButtonElement>(".otra")!, cierra = raiz.querySelector<HTMLButtonElement>(".cierra")!, toda = raiz.querySelector<HTMLButtonElement>(".toda")!;
  const segura = parseFloat(getComputedStyle(raiz).getPropertyValue("--seg-b")) || 0; // zona segura de abajo (barra de gestos): las pestañas quedan sobre ella

  const ctl: Ctl = {
    cambio(nuevo0) {
      const nuevo = fijos(nuevo0), roto = L ? null : rotura(p, m, nuevo, v, t.abiertos(), confirmados); // «Tu cambio rompió el paso N: …»
      deshacer = seQuito(m, nuevo) ? { m, hasta: performance.now() + 6000 } : null; pistaT = null; // cualquier cambio cierra la pista (ya habla de otra placa)
      cableo ||= nuevo.cables.length > m.cables.length; sinTarjeta();
      m = nuevo; guiaDe = cuentaDe = p; ultimaPista = ""; av = null; pedida = false; sala?.momento(0);
      mesa.sonar("pieza"); mesa.quitarFallo(); quitarIdea();
      if (roto) aviso(`${roto.split(":")[0]}.`, true); // Novato: qué paso se deshizo, sin decir cómo arreglarlo
      if (deshacer) aviso("Quitado.");
      pintar();
    },
    aviso: (t0, fallo) => aviso(t0, fallo),
    medir: () => (t.gavetaActual === "medir" ? medir : null),
    bloqueado: () => hecho || animando,
    gaveta() { sonar("clic"); t.limpiarPuntas(); },
    toque() { // cualquier toque en el lienzo: se va el aviso de fallo y, tras una demostración fallida, vuelve la placa normal
      if (av && av.cuadro !== escena.game.loop.frame) av = null;
      quitarIdea();
      if (tocaSeguir && !animando) { tocaSeguir = false; t.incidente(null); mesa.quitarFallo(); }
    },
    quema(q) { // en el momento, como en el laboratorio: se ve quemada, se avisa por qué y cuenta como quemada (sin «Sin quemadas»)
      for (const x of q) { quemas.set(x.id, porQue(x.id, x.amps, m.piezas.some((y) => tipoDe(y.id) === "R"))); if (L) quemasX.set(x.id, textoQuemada(m, v, x, t.abiertos())); }
      const w = quemas.get(q[0]!.id)!;
      sonar("quemada"); for (const x of q) t.chispazo(x.id); t.golpe(); // chispas en lo que se quemó, destello y sacudida (solo pintura)
      if (L) mesa.cartel(w.titulo, quemasX.get(q[0]!.id)!.replace(/^¡[^!]*! /, ""));
      for (const x of q) mesa.fallo(quemas.get(x.id)!.motivo, true);
      if (!L) { // dentro de t.pintar: la tarjeta se cita y la placa se repinta en el siguiente cambio
        fallos++; sala?.momento(1);
        tarjeta(w.titulo.replace(/[¡!]/g, ""), `${w.hecho.split(": ")[1]!.replace(/^./, (c) => c.toUpperCase())} ${porQueQuemada(w)}`, "QUITAR LO QUEMADO",
          () => { ctl.cambio([...t.quemadas].reduce((a, id) => quitar3(a, id), m)); deshacer = null; aviso("Quitado."); refresco(); });
      }
      if (!X) mesa.pistaNueva(); // en Experto la pista se paga: no se ofrece sola
      ultimaPista = "";
    },
    palanca(cerrado) { pedida = cerrado && !L && !hecho && !animando; },
  };
  const dueño = tableroDe(escena, ctl), t = dueño.t;
  const activo = () => vivo === dueño && dueño.ctl === ctl && escena.sys.isActive();
  const quitarIdea = () => { dueño.idea?.destroy(); dueño.idea = undefined; conIdea = false; };
  quitarIdea(); t.incidente(null); t.resaltar(null); t.tormenta(false);
  // solo en desarrollo: las pruebas en el navegador cambian la placa y tocan sus agujeros (no viaja nada secreto: es lo que ya ve el jugador)
  if (import.meta.env.DEV && typeof window !== "undefined") Object.assign(window, { __placa: { t, ctl, e, get m() { return m; }, decodificar, codificar, FILAS_NAVE, get medidas() { return medidas; }, pantalla: (h: string) => { const c = coordHoyo(h), w = t.c.getWorldTransformMatrix().transformPoint(c.x, c.y), r = escena.game.canvas.getBoundingClientRect(), k = r.width / escena.scale.gameSize.width; return [r.left + w.x * k, r.top + w.y * k]; } } });

  function sinCita() { citada?.remove(); citada = null; if (saltar) removeEventListener("pointerdown", saltar, true); saltar = null; }
  function sinTarjeta() { sinCita(); quitarTarjeta?.(); quitarTarjeta = null; }
  /** Primero se ve en la placa y la comedia de la bahía (1,6 s; un toque la salta); luego, el porqué con un solo botón. */
  function tarjeta(titulo: string, porque: string, boton: string, alTocar: () => void) {
    sinTarjeta();
    const pon = () => {
      sinCita();
      if (activo() && !hecho) quitarTarjeta = ponTarjeta(seccion, { tipo: "fallo", titulo, porque, boton, alTocar: () => { sinTarjeta(); sala?.momento(0); alTocar(); } });
    };
    citada = escena.time.delayedCall(quieto ? 1000 : 1600, pon);
    addEventListener("pointerdown", (saltar = pon), true);
  }
  /** Novato: lo que sigue a «se quemó»: la causa solo si ya falló dos veces (y nunca en el apagón). */
  function porQueQuemada(q: ReturnType<typeof porQue>) {
    if (fallos >= 2 && p !== "nave2") return q.causa;
    if (q.motivo === "fusible") return PREGUNTA.fusibleQuemado;
    if (p !== "nave2") return "¿Qué frena la corriente antes de que llegue ahí?";
    return `¿Qué frena la corriente antes de que llegue ahí?${fallos >= 2 ? ` ${APAGON[0]![1]}` : ""}`;
  }
  function aviso(texto: string, fallo = false) {
    if (!fallo && av?.fallo && av.cuadro === escena.game.loop.frame) return; // en el mismo cuadro, el fallo («rompió el paso…») no lo tapa un aviso
    if (texto) av = { t: texto, fallo, cuadro: escena.game.loop.frame, hasta: fallo ? Infinity : performance.now() + (L ? 8000 : 4000) }; // Experto y Técnico: las fichas se leen con calma
    if (fallo) mesa.sonar("rechazo");
  }
  /** Paso a la vista y pista para el montaje actual (el motor simula: se calcula una vez por montaje). `apagado`: el paso se cumpliría con el interruptor encendido. */
  function guia() {
    const ab = t.abiertos(), clave = `${guiaDe}|${codificar(m)}|${ab.join()}|${[...confirmados].join()}`;
    if (cache?.clave !== clave) {
      const paso = pasoNave(p, m, v, ab, confirmados);
      cache = { clave, paso, pista: guiaDe === p ? pistaNave(p, m, v, ab, paso.i) : pistaNave(guiaDe, m, v, ab, 0), apagado: ab.length > 0 && !paso.check && cumple(p, paso.i, m, v, []) };
    }
    return cache;
  }
  /** La pieza quemada que sigue en la placa (la primera), con su porqué. */
  const quemada = () => { const id = [...t.quemadas].find((x) => m.piezas.some((q) => q.id === x)); return id ? { id, ...(quemas.get(id) ?? porQue(id, 0)) } : null; };
  /** Lo que dice la PISTA ahora: primero la pieza quemada; si no, lo que falla en la placa. */
  function pistaAhora(): { texto: string; marca: Pista["marca"]; idea: Idea | null } {
    const q = quemada();
    if (L) { const qs = [...t.quemadas].filter((id) => m.piezas.some((y) => y.id === id)); return pistaExperto(guiaDe, sinQuemadas(), v, t.abiertos(), ops, qs); }
    if (q) return { texto: `${q.hecho} ${porQueQuemada(q)} ${q.quitar}`, marca: { piezas: [q.id], cables: [], tiras: [] }, idea: fallos >= 2 && p !== "nave2" ? q.idea : null };
    const g = guia(), x = g.pista, texto = x.texto.replace("Pulsa CHECK para hacer la prueba.", "Apaga y enciende el interruptor para probar."); // ya no hay botón
    return x.tipo === "listo" ? { texto, marca: x.marca, idea: null } : pistaNovato({ ...x, texto }, guiaDe, g.paso.i, fallos >= 2);
  }
  /** Qué toca con la prueba del paso (`pruebaNave`): en el paso del diodo, sin diodo aún falta una pieza. */
  const prueba = (g: NonNullable<typeof cache>) => pruebaNave(g.paso.check, g.pista.tipo, !(p === "nave2" && g.paso.i === 2) || m.piezas.some((y) => tipoDe(y.id) === "D"));
  /** El paso, sin «Pulsa CHECK»: dice cómo se prueba solo cuando toca hacerlo a mano. */
  function textoDelPaso(g: NonNullable<typeof cache>) {
    const base = textoPaso({ ...g.paso, meta: PASO_NOVATO[p]?.[g.paso.i] ?? g.paso.meta }).replace(/ ?Pulsa CHECK\.$/, "");
    if (!g.paso.check) return base;
    const que = prueba(g), espera = mesa.espera();
    return t.abiertos().length ? `${base} Enciende el interruptor para probar.` : espera > 0 && (pedida || que === "sola") ? `${base} La prueba empieza en ${espera} s.` : que === "pedir" || (que === "sola" && claveNave() === probada) ? `${base} Apaga y enciende el interruptor para probar.` : base;
  }
  /**
   * Novato sin botón: la prueba del paso empieza sola cuando lo del paso ya funciona, o al encender el interruptor si el circuito está completo
   * (entonces cuenta como el CHECK de antes). Encender con el circuito a medias solo explica qué falta: no cuenta como fallo.
   */
  function auto() {
    if (hecho || animando || tocaSeguir || t.abiertos().length || quemada()) { pedida = false; return; }
    const g = guia(), que = prueba(g), pide = pedida;
    if (que === "falta" || claveNave() === probada) {
      pedida = false;
      if (!pide) return;
      if (que !== "falta") return aviso("Ya lo probaste así. Cambia una pieza o un cable.");
      if (g.pista.tipo === "listo" || g.pista.tipo === "otro") return; // nada concreto que decir
      fallos++; pintar(); // no puntúa, pero cuenta para que la pista deje de preguntar y nombre
      const x = pistaAhora(); aviso(x.texto); t.resaltar(x.marca); mesa.pistaNueva();
      return;
    }
    if ((que === "pedir" && !pide) || mesa.espera() > 0) return; // con espera, la prueba pedida aguarda
    pedida = false; probar();
  }
  /** Lo que de verdad conduce: el montaje sin las piezas quemadas. */
  const sinQuemadas = (): Montaje3 => ({ ...m, piezas: m.piezas.filter((y) => !t.quemadas.has(y.id)) });
  const claveNave = () => `${guia().paso.i}|${codificar(m)}`;
  function pintar() {
    if (X) return t.pintar(e.opciones, v, m, hecho ? "encendido" : "normal", { puente: null }); // todas las piezas desde el nivel 1, sin zonas ni puentes
    if (T) return t.pintar(e.opciones, v, m, hecho ? "encendido" : "normal", { zonas, puente: null, tecnico: true }); // sin pasos: el diodo no se bloquea
    const k = guia().paso.i;
    const ops = p === "nave2" && k < 2 ? e.opciones.filter((o) => tipoDe(o) !== "D") : e.opciones; // el diodo llega en el paso 3, tras ver la fuga
    // apagón: el puente no late (diría dónde) hasta el segundo fallo. Nivel 1: solo destacan las pestañas que el paso usa.
    t.pintar(ops, v, m, hecho ? "encendido" : "normal", { zonas, puente: hecho || (p === "nave2" && fallos < 2) ? null : puentePedido(p, k, m)?.k ?? null, vivas: p === "nave1" && !hecho ? (k ? ["cable"] : ["S", "C"]) : undefined });
  }
  /** La mano (px de la sección): arrastra pieza o cable, o toca una pestaña o el interruptor. En táctil, lo arrastrado va ALZA px sobre el dedo: la mano acaba ahí abajo. */
  let manoVista = "";
  function pintarMano() {
    const svg = conMano && !hecho && !animando && !tocaSeguir && !quemada() && !seccion.classList.contains("con-tarjeta") ? svgMano() : "";
    if (svg !== manoVista) guiaMano.innerHTML = manoVista = svg; // reescribir en cada cuadro reiniciaría la animación
  }
  function svgMano(): string {
    const g = guia();
    armado ||= g.paso.i > 0;
    const gesto = gestoMano({ armado, cableo, abierto: !!t.abiertos().length, apagado: g.apagado, que: prueba(g) });
    if (!gesto) return "";
    const r = escena.game.canvas.getBoundingClientRect(), k = r.width / escena.scale.gameSize.width, s = seccion.getBoundingClientRect();
    const px = (w: { x: number; y: number }) => [Math.round(r.left + w.x * k - s.left), Math.round(r.top + w.y * k - s.top)] as const;
    const enPlaca = (x: number, y: number) => px(t.c.getWorldTransformMatrix().transformPoint(x, y));
    const toque = ([x, y]: readonly [number, number]) => manoSvg([x + 14, y + 18], [x, y]);
    const pestana = (titulo: string) => { const b = t.rectaPestana(titulo); return b ? toque(px({ x: b[0], y: b[1] })) : ""; };
    const alza = matchMedia("(pointer: coarse)").matches ? ALZA : 0;
    const S = m.piezas.find((q) => tipoDe(q.id) === "S"), medio = (f: number) => (filaY(f) + filaY(f + 1)) / 2;
    if (gesto === "poner") {
      const faltan = e.opciones.filter((o) => "FS".includes(tipoDe(o)) && !m.piezas.some((q) => q.id === o));
      const id = faltan.find((o) => t.ranuraDe(tipoDe(o))) ?? faltan[0];
      if (!id) return "";
      const de = t.ranuraDe(tipoDe(id)), sitio = sitioMano(m, id);
      if (!de) return pestana(tipoDe(id) === "S" ? "INTER." : "OTROS");
      if (!sitio) return "";
      const a = t.c.getWorldTransformMatrix().transformPoint(colX(sitio.c), medio(sitio.f) - (sitio.f ? 15 : 0)); // −15: con el alza, el dedo no sale de LUCES (focos abajo e interruptor arriba: tampoco al tender su cable)
      return manoSvg(px(de), px({ x: a.x, y: a.y + alza }));
    }
    if (!S) return "";
    if (gesto === "probar") return toque(enPlaca(colX(S.c), medio(S.f)));
    if (t.gavetaActual !== "cable") return pestana("CABLES");
    const patasS = patas(S), pata = patasS.find((h) => !m.piezas.some((q) => q !== S && patas(q).some((o) => nodoDe(o) === nodoDe(h)))) ?? patasS[0];
    const fin = coordHoyo(pata), mas = hoyoLibre(m, RIEL_MAS, fin.y, (h) => zonaHoyo(h) === 0);
    if (!mas) return "";
    const ini = coordHoyo(mas);
    return manoSvg(enPlaca(ini.x, ini.y), enPlaca(fin.x, fin.y + alza));
  }
  /**
   * La placa ocupa el hueco de la capa HTML (lo que de él cae dentro del lienzo) menos lo de abajo, a la escala que quepa; la franja y las pestañas van a tamaño
   * real: pestañas a `MARGEN_BAJO` px del borde (más la zona segura), 4 px de aire y la franja de 48 debajo de la placa.
   */
  function encaja() {
    if (sala) escena.scale.updateBounds(); // placa.css apoya el lienzo abajo: los toques tienen que saber dónde quedó
    const cr = escena.game.canvas.getBoundingClientRect(), r = hueco.getBoundingClientRect();
    if (!cr.width || !r.height) return;
    const k = escena.scale.gameSize.width / cr.width;
    const x0 = Math.max(r.left, cr.left), y0 = Math.max(r.top, cr.top), w = (Math.min(r.right, cr.right) - x0) * k;
    const gs = Math.min(1, (w + 12) / GAV3.ancho), gy = (cr.bottom - cr.top) * k - MARGEN_BAJO - segura - GAV3.alto * gs;
    const res = seccion.querySelector(":scope>.res"), piso = res ? Math.min(gy, (res.getBoundingClientRect().top - cr.top) * k) : gy; // la tarjeta tapa la gaveta, nunca la placa
    const s = Math.max(0.4, Math.min(1, w / ANCHO_T, (piso - 2 - (y0 - cr.top) * k) / ALTO_P));
    // Lupa (pantallas bajas): la zona que toca, a todo el ancho, justo bajo la tira; la gaveta no cambia. Lo que pasa en toda la placa (incidente, tormenta,
    // corto, la guía animada, el nivel superado) se ve entero; si la PISTA o lo quemado está en otra zona, la lupa va allí.
    const puede = !hecho && zonaNivel !== null && t.conLupa &&(PASO_COL * s) / k < LUPA_PX;
    if (puede) { const z = zonaLupa(foco, t.zonasAVer()); if (z !== null) foco = z; }
    const { z, boton: hayToda } = vistaLupa(puede && !(animando || tocaSeguir || conIdea || t.enAlerta()), zonaLupa(foco, t.zonasAVer()), verToda);
    if (z === null) t.c.setScale(s).setPosition((x0 - cr.left) * k + (w - ANCHO_T * s) / 2 + X0 * s, (y0 - cr.top) * k + 4 * s);
    else {
      const [a, b] = bordesZona(z), pad = 6, sz = Math.max(s, Math.min(1, w / ANCHO_T, (piso - 6 - (y0 - cr.top) * k) / (b - a + 2 * pad)));
      t.c.setScale(sz).setPosition((x0 - cr.left) * k + (w - ANCHO_T * sz) / 2 + X0 * sz, (y0 - cr.top) * k + 4 - (a - pad) * sz);
    }
    if (sala) { // la sala se queda con todo lo que sobra bajo la placa a todo el ancho: la placa y las gavetas no encogen; con la tarjeta abierta, cede ella
      const ya = parseFloat(retos!.style.getPropertyValue("--sala")) || 0, libre = (piso - (y0 - cr.top) * k - ALTO_P * Math.min(1, w / ANCHO_T) - 8) / k;
      const alto = Math.max(0, Math.floor(ya + libre));
      if (Math.abs(alto - ya) > 1) retos!.style.setProperty("--sala", `${alto}px`);
    }
    t.ventana(z === null ? null : [bordesZona(z)[0] - 6, bordesZona(z)[1] + 6]);
    const rotulo = verToda ? "VER\nZONA" : "VER\nTODA";
    if (toda.hidden === hayToda || toda.textContent !== rotulo) { toda.hidden = !hayToda; toda.textContent = rotulo; }
    tira.classList.toggle("lupa", puede); // la tira no cambia de alto al esconder el botón: la placa no salta
    t.ubicarGaveta((x0 - cr.left) * k + (w - GAV3.ancho * gs) / 2, gy, gs);
  }
  /** Texto de la tira (3 renglones de 11 px como mucho); si pasa de 2 renglones de 12 px, en letra estrecha (`largo`, placa.css). */
  let clave = "";
  function ponTexto(texto: string) {
    const c = `${texto}|${tira.className}|${des.hidden}|${otra.hidden}`;
    if (c === clave) return;
    clave = c;
    estado.classList.remove("largo");
    estado.textContent = texto;
    estado.classList.toggle("largo", estado.scrollHeight > 30);
  }
  /** Lo que lleva la tira ahora: la pista (o el enunciado) si se pidió; si no, el texto que toca, con DESHACER si se acaba de quitar algo. */
  function pintarTira(texto: string, falta: boolean) {
    const ahora = performance.now();
    if (pistaT && ahora > pistaT.hasta) pistaT = null;
    if (deshacer && (ahora > deshacer.hasta || hecho)) deshacer = null;
    tira.classList.toggle("pis", !!pistaT);
    tira.dataset.tipo = pistaT?.tipo ?? "";
    cierra.hidden = !pistaT;
    otra.hidden = !pistaT?.boton;
    if (pistaT?.boton && otra.textContent !== pistaT.boton.rotulo.replace(" +", "\n+")) otra.textContent = pistaT.boton.rotulo.replace(" +", "\n+"); // «OTRA\n+30 s» en dos renglones
    des.hidden = !!pistaT || !deshacer || animando;
    ponTexto(pistaT ? pistaT.texto : texto);
    estado.classList.toggle("falta", !pistaT && falta);
  }
  cierra.onclick = () => { sonar("clic"); pistaT = null; refresco(); };
  toda.onclick = () => { sonar("clic"); verToda = !verToda; encaja(); };
  otra.onclick = () => pistaT?.boton?.alTocar();
  des.onclick = () => { const d = deshacer; if (!d || hecho || animando) return; sonar("clic"); ctl.cambio(d.m); aviso("Devuelto."); refresco(); };
  function refresco() {
    if (av && performance.now() > av.hasta) av = null;
    if (L) { // sin pasos: los valores de la partida y, si algo se quemó, su frase
      const espera = mesa.espera(), q = hecho || animando ? null : quemada();
      const texto = av?.t ?? (q ? quemasX.get(q.id) ?? `${q.hecho} ${q.quitar}` : animando ? "Mira qué pasa en tu placa…" : hecho ? "¡La nave funciona!" : MA ? `Pila ${v} V · Medidas ${medidas} de ${gratis} · Cambios ${cambios(m, base0)}` : `Pila de ${v} V. Toca una pieza para leer su ficha.`);
      pintarTira(texto, av ? av.fallo : !!q);
      const rotulo = hecho ? "LISTO" : espera > 0 ? `ESPERA ${espera} s` : "CHECK";
      if (boton.textContent !== rotulo) boton.textContent = rotulo;
      boton.classList.toggle("gris", hecho || animando || !!q || espera > 0);
      return;
    }
    auto();
    const g = guia(), q = hecho || animando ? null : quemada();
    const texto = av?.t ?? (q ? `${q.hecho} ${q.quitar}` : animando ? "Mira qué pasa en tu placa…" : hecho ? "¡La nave funciona!" : g.apagado ? "Los focos no encienden: ¿cómo está el interruptor?" : textoDelPaso(g));
    pintarTira(texto, av ? av.fallo : !!q);
  }

  /** Multímetro (gaveta MEDIR): voltaje entre dos agujeros, con los interruptores como se ven. shortcut: solo voltaje; continuidad y corriente, si el docente las pide. */
  async function medir(punto: string) {
    if (MA && medidas >= gratis && mesa.conReloj) { // medida de más: la cobra el árbitro (10 s); en la práctica, sin cuenta atrás, no hay multa
      const no = await mesa.cobrar?.();
      if (no) return aviso(no, true);
    }
    if (MA) medidas++;
    const [a, b] = punto.split("~"), ab = t.abiertos();
    const r = medirPlaca3({ volts: v, plantilla: p, opciones: e.opciones }, codificar({ ...m, piezas: m.piezas.filter((q) => !ab.includes(q.id) && !t.quemadas.has(q.id)) }), "tension", `${a}~${b}`); // quemada = abierta
    const extra = MA ? ` (medida ${medidas} de ${gratis}${medidas > gratis && mesa.conReloj ? ": +10 s" : ""})` : "";
    aviso(r && "voltios" in r ? `El multímetro marca ${coma(r.voltios, 2)} V entre esos dos puntos.${extra}` : "Ahí no se puede medir.");
  }

  /** CHECK correcto con poco tiempo: la jugada sale ya y la animación sigue (si no, acertar a tiempo perdía por tiempo). El veredicto espera a que acabe. */
  let adelantada = false, pendiente: Verdict | null = null;
  const jugada = () => `${codificar(m)}!${m.piezas.filter((q) => tipoDe(q.id) === "S").map((q) => q.id).join(",")}`;
  const adelantar = (...rs: (RevisionNave | RevisionExperto | null)[]) => { if (adelantarCheck(mesa.quedaMs?.() ?? Infinity, rs)) { adelantada = true; mesa.probar(jugada()); } };
  /** Fin de la animación de un CHECK correcto: manda la jugada, o aplica el veredicto que ya llegó si se adelantó. */
  const enviar = () => {
    t.incidente(null);
    if (!adelantada) return mesa.probar(jugada());
    if (pendiente) { const v = pendiente; pendiente = null; adelantada = false; veredicto(v); }
  };

  /** Reproduce los cuadros del incidente (0,1 s cada uno; cámara lenta tras el corte o el corto) y el último se queda 1,3 s. */
  function animar(r: RevisionNave | RevisionExperto, fin: () => void) {
    animando = true;
    let k = 0, antes: CuadroNave["e"] = {}, lento: number | undefined;
    const paso = () => {
      if (!activo()) { animando = false; return; }
      const c = r.cuadros[k++];
      if (!c) { escena.time.delayedCall(1300, () => { animando = false; if (!activo()) return; if (!r.falla) t.incidente(null); fin(); }); return; }
      // adorno de la bahía: se va la pila (a oscuras) y arranca el motor (viento); no cuenta ni espera
      if (!antes.sinPila && c.e.sinPila) mesa.accidente?.("apagon");
      else if (k === 1 && !c.e.sinPila && m.piezas.some((q) => tipoDe(q.id) === "M" && luce(c, q.id, v))) mesa.accidente?.("motor");
      const dicho = dichoIncidente(antes, c.e, hecho ? "aprobada" : L ? "sinPasos" : "pasos");
      antes = c.e;
      t.incidente(c);
      if (dicho) aviso(dicho);
      if (c.e.sinPila || c.e.motorCorto) lento ??= c.t;
      if (!c.e.sinPila && !c.e.motorCorto) lento = undefined;
      escena.time.delayedCall(lento !== undefined && c.t - lento < 0.8 ? 350 : 100, paso);
    };
    paso();
  }

  /** CHECK: llega el incidente del nivel y se ve qué pasa. Solo si la nave aguanta el último paso va al árbitro (que juzga lo mismo). */
  /** CHECK del Experto y del Técnico: sin pasos. Anuncia cada prueba, la anima y, si algo falla, dice el porqué en una frase (lo que comprobó el motor). */
  function probarExperto() {
    if (quemada()) return aviso("Primero cambia la pieza quemada: tócala y pulsa Quitar.", true);
    if (mesa.espera() > 0) return aviso(`Espera ${mesa.espera()} s y vuelve a pulsar CHECK.`);
    if (t.abiertos().length) return aviso("El interruptor está apagado: tócalo para encenderlo.", true);
    av = null; sonar("clic"); quitarIdea(); mesa.quitarFallo();
    const fallo = (r: RevisionExperto, de: PlantillaNave) => {
      mesa.fallo(r.falla ?? "mal", r.falla === "ledQuema" || r.falla === "corto"); t.golpe();
      guiaDe = de; ultimaPista = "";
      const f = r.falla === "tormenta" ? (r.golpes?.foco.length ? "serie" : r.golpes?.apagon.length ? "fuga" : "motor") : r.falla ?? ""; // la cuenta de lo que falló
      fallaVista = f; // Maestro: la 1.ª pista dice la zona (tras la tormenta, la del golpe que falló)
      cuentaDe = /^(led|cap|sinCap|fuga)/.test(f) ? "nave2" : /^(focos|serie|interruptor)/.test(f) ? "nave1" : /^(motor|sinFusible|fusible)/.test(f) || de === "tormenta" ? "nave3" : de;
      const porque = porQueFallo(m, v, r, ops);
      mesa.cartel(r.cuadros.length && r.falla !== "fusibleGrande" ? "NO AGUANTA" : "TODAVÍA NO", r.cuadros.length ? `${porque} Toca para seguir.` : porque); // con el fusible grande la nave sí aguantó la prueba
      tocaSeguir = r.cuadros.length > 0;
      pintar(); t.resaltar({ piezas: r.apagadas, cables: [], tiras: [] }); // se señala lo que se apagó
    };
    const r = rev(p);
    if (!r.cuadros.length) return fallo(r, p); // ya falla con la nave normal
    const tor0 = r.falla || !e.incidentes.includes("tormenta") ? null : rev("tormenta");
    if (!r.falla && !tor0?.falla && !(MA && e.ficha && fallaFicha(m, v, e.ficha))) adelantar(r, tor0);
    animar(r, () => {
      if (r.falla) return fallo(r, p);
      const tor = e.incidentes.includes("tormenta") ? rev("tormenta") : null;
      if (!tor?.falla && MA && e.ficha) { const ff = fallaFicha(m, v, e.ficha); if (ff) { t.incidente(null); fallaVista = ff; mesa.fallo(ff); return mesa.cartel("NO CUMPLE LA FICHA", porQueMaestro(ff)!); } }
      if (!tor?.falla) return enviar();
      aviso("Prueba: la tormenta, los tres incidentes seguidos."); t.tormenta(true);
      animar(tor, () => { t.tormenta(false); fallo(tor, "tormenta"); });
    });
  }

  function probar() {
    if (animando || hecho) return;
    if (L) return probarExperto();
    const g = guia(), k = g.paso.i;
    if (!g.paso.check || claveNave() === probada || quemada() || mesa.espera() > 0 || t.abiertos().length) return; // `auto` ya lo comprobó y lo explicó
    probada = claveNave(); av = null; conMano = false; sala?.momento(0); // ya probó: la mano terminó
    sonar("clic"); quitarIdea(); mesa.quitarFallo(); sinTarjeta();
    /** La prueba falló: el paso con CHECK que sí se cumplió queda superado; se dice lo que falla ahora (lo mismo que la PISTA) y se señala. */
    const fallo = (r: RevisionNave, de: PlantillaNave) => {
      const listo = de === p && pasos[k]!.check && k < pasos.length - 1 && cumple(p, k, m, v, []);
      if (listo) { confirmados.add(k); mesa.accidente?.("listo"); }
      else { mesa.fallo(r.falla ?? "mal", r.falla === "ledQuema" || r.falla === "corto"); t.golpe(); fallos++; sala?.momento(1); } // cuenta como fallo; ver la fuga del paso 2 es parte del nivel
      guiaDe = de;
      const x = pistaAhora();
      ultimaPista = "";
      if (listo) mesa.cartel(`¡PASO ${k + 1} LISTO!`, r.cuadros.length ? `${x.texto} Toca para seguir.` : x.texto, "bien");
      else {
        mesa.pistaNueva();
        tarjeta(r.cuadros.length ? "NO AGUANTA" : "TODAVÍA NO", fallos >= 2 && de !== "nave2" ? x.texto : `${VISTO[r.falla!] ?? ""} ${x.texto}`.trim(), REINTENTAR,
          () => { tocaSeguir = false; t.incidente(null); t.resaltar(x.marca); });
      }
      tocaSeguir = r.cuadros.length > 0;
      pintar(); t.resaltar(x.marca);
    };
    const r = revisarNave(p, m, v);
    if (!r.cuadros.length) return fallo(r, p); // ya falla sin incidente
    if (!r.falla && k === pasos.length - 1 && !(e.incidentes.includes("tormenta") && revisarNave("tormenta", m, v).falla)) adelantar(r);
    animar(r, () => {
      if (r.falla) return fallo(r, p);
      if (k < pasos.length - 1) { confirmados.add(k); mesa.accidente?.("listo"); aviso(`¡Paso ${k + 1} listo!`); return pintar(); }
      const tor = e.incidentes.includes("tormenta") ? revisarNave("tormenta", m, v) : null; // el árbitro también la juzga: si no la aguanta, se ve aquí
      if (!tor?.falla) return enviar();
      aviso("¡Llega la tormenta!"); t.tormenta(true); // lluvia y relámpago sobre la placa mientras dura la animación
      animar(tor, () => { t.tormenta(false); fallo(tor, "tormenta"); });
    });
  }
  boton.onclick = () => { if (L) probar(); };

  function mostrarIdea(idea: Idea) {
    quitarIdea();
    conIdea = true; encaja(); // la guía va sobre la placa entera: sin lupa
    const w = t.c.getWorldTransformMatrix(), alto = altoIdea(idea) + 26, o = w.transformPoint(ANCHO3 / 2, p === "nave1" || p === "nave2" ? ALTO3 - alto : bordesZona(1)[0]); // 15-dic: sobre una zona que no se toca en el nivel (MOTOR o, en el 3, EMERGENCIA: arriba la tapa la PISTA), no sobre las pestañas y la bandeja
    dueño.idea = escena.add.container(o.x, o.y, [
      escena.add.rectangle(0, alto / 2, 340, alto, PALETA.noche, 1).setStrokeStyle(2, PALETA.ambar), dibujarIdea(escena, 0, 6, idea),
    ]).setScale(w.scaleX).setDepth(900); // sobre las gavetas: la placa sigue a la vista; se va al tocar
  }

  t.nuevoNivel(sigue); // 15-dic: el LED quemado del nivel perdido por tiempo llegaba quemado («0 mA») al siguiente
  pintar();
  if (!L && !e.nivel) { t.gavetaActual = "C"; pintar(); } // Novato empieza con los focos a la vista (el primer pintar abre la primera gaveta)
  if (!sigue && (e.nivel || MA)) t.cerrarTodos(); // la base llega funcionando: con el interruptor encendido
  encaja(); refresco();

  function veredicto(ver: Verdict) {
      if (adelantada && animando) { pendiente = ver; return; } // CHECK adelantado: se aplica al acabar la animación
      adelantada = false;
      if (ver !== "correcto") { // no debería pasar: el árbitro juzga lo mismo que se acaba de ver
        if (MA) { fallaVista = "piezaBuena"; return mesa.cartel("TODAVÍA NO", porQueMaestro("piezaBuena")!); } // Maestro: la nave aguantó; lo único que el árbitro mira y la pantalla no sabe
        if (L) return mesa.cartel("TODAVÍA NO", porQueFallo(m, v, rev(p), ops));
        const x = pistaAhora();
        mesa.cartel("TODAVÍA NO", x.texto); mesa.pistaNueva(); t.resaltar(x.marca);
        return;
      }
      hecho = true; aprobado = { nivel: e.nivel, m, modo: e.modo }; av = null; pistaT = deshacer = null; conMano = false; sinTarjeta(); sala?.momento(2);
      pintar();
      if (!e.incidentes.includes("tormenta") || MA) return; // Maestro: la tormenta ya se vio en el CHECK
      // cierre del nivel 3: los tres golpes seguidos sobre la placa aprobada; al acabar, sigue sola (o antes, si tocan el cartel)
      aviso("¡Llega la tormenta!"); t.tormenta(true);
      if (!L) seccion.dataset.tarjeta = String(revisarNave("tormenta", m, v).cuadros.length * 100 + 4000); // la tarjeta del taller espera a que pase (ms de más)
      animar(L ? rev("tormenta") : revisarNave("tormenta", m, v), () => { t.tormenta(false); aviso("¡La nave aguanta y despega!"); raiz.closest(".retos")?.querySelector<HTMLElement>("#hudCartel.fijo")?.click(); });
  }
  /** Bahía: nombre, enunciado (la «?» abre el texto entero si no cabe en 2 renglones) y cartel de nivel. */
  const corto = p === "nave1" ? "Enciende los 2 focos: si uno se funde, el otro sigue" : ENCARGO[p]; // el encargo 1 de Técnico y Experto no cabía a 320 (el entero sigue en `sub`)
  const info = MA ? { nombre: `${NOMBRE_MAESTRO[e.nivel] ?? "PLACA"} · MAESTRO`, meta: META_MA(e), sub: `${META_MA(e)} Tienes ${gratis} medidas gratis (MEDIR); cada una de más cuesta 10 s.`, costoPista: 30 }
    : T ? { nombre: `${NOMBRE[e.nivel] ?? "PLACA"} · TÉCNICO`, meta: `${corto}.`, sub: `${ENCARGO[p]}.` }
    : X ? { nombre: `${NOMBRE[e.nivel] ?? "PLACA"} · EXPERTO`, meta: `${corto}.`, sub: `${ENCARGO[p]}.`, costoPista: 30 }
    : { nombre: NOMBRE[e.nivel] ?? "PLACA", meta: `${META_NOVATO[p] ?? ENUNCIADOS[p]}.`, sub: `${META_NOVATO[p] ?? ENUNCIADOS[p]}.` };
  const mas = info.meta.length > META_CORTA ? info.meta : undefined;
  bahia?.querySelector(".mas")?.remove();
  if (bahia && mas) {
    const b = Object.assign(document.createElement("button"), { type: "button", className: "mas", textContent: "?" });
    b.setAttribute("aria-label", "Ver el enunciado completo");
    b.onclick = () => { sonar("clic"); pistaT = { texto: mas, tipo: "meta", hasta: performance.now() + 14000 }; refresco(); };
    bahia.append(b);
  }
  return {
    cuadro() { encaja(); refresco(); pintarMano(); sala?.pinta(); },
    veredicto,
    /** Novato: pasos cumplidos del nivel («Paso X de N»); los modos sin pasos no adelantan hasta superarlo. */
    avance: () => (hecho ? 1 : L ? 0 : guia().paso.i / pasos.length),
    /** Lo que falla AHORA (la PISTA lo muestra primero): se señala en la placa. En Experto no hay: la pista se paga y no se renueva sola. */
    diagnostico() {
      if (X) return undefined;
      if (hecho) return null;
      const x = pistaAhora();
      ultimaPista = x.texto; quitarIdea(); t.resaltar(x.marca);
      if (!L && x.idea) mostrarIdea(x.idea); // Novato: la guía animada sale ya con la primera pista (14-dic: es lo que más ayuda)
      return x.texto;
    },
    /** 1ª vez: qué pasa en TU placa, señalado; otra vez sin cambios: la idea, con su dibujo. */
    pista(n: number, dadas: readonly string[] = []) {
      if (T) { // la 1.ª es el diagnóstico (lo que falla ahora, marcado; `diagnostico`); luego la idea con su dibujo y la cuenta con las cifras de la partida
        if (n <= 2) { // 15-dic: tras el diagnóstico el taller pide pista(2) (elegirPista salta la 1): con `n <= 1` el dibujo no salía nunca
          const x = pistaAhora(); mostrarIdea(x.idea!); return `La idea: ${IDEA[x.idea!]}${ideaPlacaTecnico(cuentaDe)}`; }
        return cuentaPlacaTecnico(cuentaDe, v, e.opciones);
      }
      if (MA) return pistaMaestro(e, m, Math.min(3, dadas.length + 1), fallaVista);
      const x = pistaAhora();
      if (X ? !dadas.includes(x.texto) : ultimaPista !== x.texto) { ultimaPista = x.texto; quitarIdea(); t.resaltar(x.marca); return x.texto; } // Experto: no se paga dos veces la misma
      if (!x.idea) return x.texto; // Novato antes de los dos fallos: solo la pregunta, sin el dibujo (regalaría la respuesta)
      mostrarIdea(x.idea);
      return `La idea: ${IDEA[x.idea]}`;
    },
    quedaPista(dadas: readonly string[]) {
      if (MA) return dadas.length < 3;
      if (T) return !dadas.includes(cuentaPlacaTecnico(cuentaDe, v, e.opciones)); // la cuenta es la última; el diagnóstico nuevo lo mira el taller
      const x = pistaAhora();
      return !dadas.includes(x.texto) || (!!x.idea && !dadas.includes(`La idea: ${IDEA[x.idea]}`));
    },
    /** Pista en la tira de arriba (la pide el taller en vez de su globo, que tapaba la placa). */
    pistaEnTira(texto: string, nota = "", boton?: { rotulo: string; alTocar: () => void }) {
      pistaT = { texto: nota ? `${texto} ${nota}` : texto, tipo: "pista", hasta: boton ? Infinity : performance.now() + Math.min(14000, Math.max(5000, texto.length * 65)), boton };
      refresco();
      return true;
    },
    ...info,
    logro: () => ({ titulo: "¡NIVEL SUPERADO!", texto: MA ? LOGRO_MA[e.nivel]!(medidas, cambios(m, base0)) : LOGRO[p], ...(!MA && e.incidentes.includes("tormenta") && { nota: "Ahora la tormenta: mira tu placa." }) /* retos.css ya añade «Toca para seguir.» */ }),
  };
}
