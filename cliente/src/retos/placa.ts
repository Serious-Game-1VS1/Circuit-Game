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
import { cumple, pasoNave, PASOS, pistaNave, puentePedido, rotura, textoPaso, type Idea, type Pista } from "../../../spike/src/engine/guiaNave";
import {
  codificar, conFijos, decodificar, ENUNCIADOS, FILAS_NAVE, luce, medirPlaca3, R_MAX_W, revisarNave, tipoDe, valorDe, ZONAS_NAVE,
  type CuadroNave, type Montaje3, type PlantillaNave, type RevisionNave,
} from "../../../spike/src/engine/placa3";
import type { Verdict, ZonaView } from "../../../spike/src/protocol";
import { sonar } from "../audio";
import { altoIdea, dibujarIdea, IDEA } from "../ideaNave";
import { PALETA } from "../paleta";
import { ALTO3, ANCHO3, bordesZona, coordHoyo, pruebaNave, VACIO, X0 } from "../placaNave";
import { GAV3, MARGEN_BAJO, TableroNave } from "../tableroNave";
import { adelantarCheck, coma, type Mesa, type Vista } from "./dibujo";
import "./placa.css";

/** Enunciado de Novato distinto del de spike (ENUNCIADOS viaja al árbitro y se busca por texto: no se toca). Nivel 1: los focos deben ser independientes. */
export const META_NOVATO: Partial<Record<PlantillaNave, string>> = {
  nave1: "Enciende los 2 focos con el interruptor: si uno se funde, el otro sigue",
  nave2: "Agrega un LED de emergencia que aguante un apagón (capacitor + diodo)",
};
/** La «?» del enunciado abre esto en la tira de arriba (16-dic: el enunciado largo de 183 caracteres se salía de su caja): 3 renglones de 11 px, máx. 120 caracteres. */
export const MAS_NOVATO: Partial<Record<PlantillaNave, string>> = {
  nave2: "El capacitor guarda energía para el LED. El diodo deja pasar la corriente en un solo sentido, así no escapa a los focos.",
};
/** Enunciado de más de esto (caracteres) no cabe en 2 renglones de la bahía: se corta y la «?» muestra el texto entero. */
const META_CORTA = 74;
/** ¿Hubo algo quitado entre dos montajes (pieza o cable)? Entonces la tira ofrece DESHACER. */
export const seQuito = (antes: Montaje3, despues: Montaje3) => despues.piezas.length < antes.piezas.length || despues.cables.length < antes.cables.length;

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
  if (!e.nivel) aprobado = null; // partida nueva
  const sigue = !MA && aprobado?.nivel === e.nivel - 1 && aprobado.modo === e.modo;// Maestro: cada nivel llega con su nave (averiada o por rediseñar)
  let m = fijos(sigue ? aprobado!.m : decodificar(e.base, e.opciones, FILAS_NAVE) ?? VACIO);
  /** Maestro: la nave con la que llegó el nivel, las medidas usadas y la última falla vista en el CHECK (para la pista). */
  const base0 = m, gratis = e.medidas ?? 0;
  let medidas = 0, fallaVista: string | null = null;
  const confirmados = new Set<number>();
  let hecho = false, animando = false, tocaSeguir = false, probada = "", ultimaPista = "";
  /** Novato (14-dic, sin botón CHECK): el jugador acaba de encender el interruptor; eso pide la prueba del paso (`auto`). */
  let pedida = false;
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
  /** Por qué se quemó cada pieza quemada que sigue en la placa (`t.quemadas`). */
  const quemas = new Map<string, ReturnType<typeof porQue>>();
  /** Experto: la frase de cada pieza quemada (con sus cifras), dicha al quemarse. */
  const quemasX = new Map<string, string>();

  raiz.closest(".retos")?.classList.add("con-lienzo");
  // 14-dic: sin franja inferior (las gavetas bajan y la placa crece). El paso y los avisos, en una tira pixel-art sobre la placa; el botón CHECK solo en los modos sin pasos.
  // 16-dic (boceto BOCETO-TACTIL-PLACA): la tira mide 40 fijos y lleva, según el momento, el paso, el aviso, la pista (✕ de 44 × 44) o «Quitado · DESHACER» (100 × 44).
  raiz.innerHTML = `<section class="pl"><div class="tira"><div><p role="status"></p><button type="button" class="chk"${L ? "" : " hidden"}>CHECK</button><button type="button" class="des" hidden>DESHACER</button><button type="button" class="otra" hidden></button><button type="button" class="cierra" aria-label="Cerrar" hidden>✕</button></div></div><div class="hueco"></div></section>`;
  const hueco = raiz.querySelector<HTMLElement>(".hueco")!, estado = raiz.querySelector<HTMLElement>("p")!, boton = raiz.querySelector<HTMLButtonElement>(".chk")!;
  const tira = raiz.querySelector<HTMLElement>(".tira")!, des = raiz.querySelector<HTMLButtonElement>(".des")!, otra = raiz.querySelector<HTMLButtonElement>(".otra")!, cierra = raiz.querySelector<HTMLButtonElement>(".cierra")!;
  const segura = parseFloat(getComputedStyle(raiz).getPropertyValue("--seg-b")) || 0; // zona segura de abajo (barra de gestos): las pestañas quedan sobre ella

  const ctl: Ctl = {
    cambio(nuevo0) {
      const nuevo = fijos(nuevo0), roto = L ? null : rotura(p, m, nuevo, v, t.abiertos(), confirmados); // «Tu cambio rompió el paso N: …»
      deshacer = seQuito(m, nuevo) ? { m, hasta: performance.now() + 6000 } : null; pistaT = null; // cualquier cambio cierra la pista (ya habla de otra placa)
      m = nuevo; guiaDe = cuentaDe = p; ultimaPista = ""; av = null; pedida = false;
      mesa.sonar("pieza"); mesa.quitarFallo(); quitarIdea();
      if (roto) aviso(roto, true);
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
      mesa.cartel(w.titulo, L ? quemasX.get(q[0]!.id)!.replace(/^¡[^!]*! /, "") : `${w.hecho.split(": ")[1]!.replace(/^./, (c) => c.toUpperCase())} ${w.causa}`);
      for (const x of q) mesa.fallo(quemas.get(x.id)!.motivo, true);
      if (!X) mesa.pistaNueva(); // en Experto la pista se paga: no se ofrece sola
      ultimaPista = "";
    },
    palanca(cerrado) { pedida = cerrado && !L && !hecho && !animando; },
  };
  const dueño = tableroDe(escena, ctl), t = dueño.t;
  const activo = () => vivo === dueño && dueño.ctl === ctl && escena.sys.isActive();
  const quitarIdea = () => { dueño.idea?.destroy(); dueño.idea = undefined; };
  quitarIdea(); t.incidente(null); t.resaltar(null); t.tormenta(false);
  // solo en desarrollo: las pruebas en el navegador cambian la placa y tocan sus agujeros (no viaja nada secreto: es lo que ya ve el jugador)
  if (import.meta.env.DEV && typeof window !== "undefined") Object.assign(window, { __placa: { t, ctl, e, get m() { return m; }, decodificar, codificar, FILAS_NAVE, get medidas() { return medidas; }, pantalla: (h: string) => { const c = coordHoyo(h), w = t.c.getWorldTransformMatrix().transformPoint(c.x, c.y), r = escena.game.canvas.getBoundingClientRect(), k = r.width / escena.scale.gameSize.width; return [r.left + w.x * k, r.top + w.y * k]; } } });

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
  function pistaAhora(): { texto: string; marca: Pista["marca"]; idea: Idea } {
    const q = quemada();
    if (L) { const qs = [...t.quemadas].filter((id) => m.piezas.some((y) => y.id === id)); return pistaExperto(guiaDe, sinQuemadas(), v, t.abiertos(), ops, qs); }
    if (q) return { texto: `${q.hecho} ${q.causa} ${q.quitar}`, marca: { piezas: [q.id], cables: [], tiras: [] }, idea: q.idea };
    const x = guia().pista;
    return { ...x, texto: x.texto.replace("Pulsa CHECK para hacer la prueba.", "Apaga y enciende el interruptor para probar.") }; // ya no hay botón
  }
  /** Qué toca con la prueba del paso (`pruebaNave`): en el paso del diodo, sin diodo aún falta una pieza. */
  const prueba = (g: NonNullable<typeof cache>) => pruebaNave(g.paso.check, g.pista.tipo, !(p === "nave2" && g.paso.i === 2) || m.piezas.some((y) => tipoDe(y.id) === "D"));
  /** El paso, sin «Pulsa CHECK»: dice cómo se prueba solo cuando toca hacerlo a mano. */
  function textoDelPaso(g: NonNullable<typeof cache>) {
    const base = textoPaso(g.paso).replace(/ ?Pulsa CHECK\.$/, "");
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
      aviso(g.pista.hecho); t.resaltar(g.pista.marca); mesa.pistaNueva();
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
    t.pintar(ops, v, m, hecho ? "encendido" : "normal", { zonas, puente: hecho ? null : puentePedido(p, k, m)?.k ?? null });
  }
  /**
   * La placa ocupa el hueco de la capa HTML (lo que de él cae dentro del lienzo) menos lo de abajo, a la escala que quepa; la franja y las pestañas van a tamaño
   * real: pestañas a `MARGEN_BAJO` px del borde (más la zona segura), 4 px de aire y la franja de 48 debajo de la placa.
   */
  function encaja() {
    const cr = escena.game.canvas.getBoundingClientRect(), r = hueco.getBoundingClientRect();
    if (!cr.width || !r.height) return;
    const k = escena.scale.gameSize.width / cr.width;
    const x0 = Math.max(r.left, cr.left), y0 = Math.max(r.top, cr.top), w = (Math.min(r.right, cr.right) - x0) * k;
    const gs = Math.min(1, (w + 12) / GAV3.ancho), gy = (cr.bottom - cr.top) * k - MARGEN_BAJO - segura - GAV3.alto * gs;
    const s = Math.max(0.4, Math.min(1, w / ANCHO_T, (gy - 2 - (y0 - cr.top) * k) / ALTO_P));
    t.c.setScale(s).setPosition((x0 - cr.left) * k + (w - ANCHO_T * s) / 2 + X0 * s, (y0 - cr.top) * k + 4 * s);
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
      const dicho = L ? (!antes.fundido && c.e.fundido ? "Prueba: se funde un foco." : !antes.sinPila && c.e.sinPila ? "Prueba: apagón." : antes.sinPila && !c.e.sinPila ? "Volvió la energía." : !antes.motorCorto && c.e.motorCorto ? "Prueba: el motor hace corto." : null)
        : !antes.fundido && c.e.fundido ? "¡Se fundió un foco! En paralelo, el otro tiene su propio camino y sigue; en serie compartirían camino y se apagarían los dos." :!antes.sinPila && c.e.sinPila ? "¡Se cortó la energía!" : antes.sinPila && !c.e.sinPila ? "Volvió la energía." : !antes.motorCorto && c.e.motorCorto ? "¡El motor hizo corto!" : null;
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
    probada = claveNave(); av = null;
    sonar("clic"); quitarIdea(); mesa.quitarFallo();
    /** La prueba falló: el paso con CHECK que sí se cumplió queda superado; se dice lo que falla ahora (lo mismo que la PISTA) y se señala. */
    const fallo = (r: RevisionNave, de: PlantillaNave) => {
      const listo = de === p && pasos[k]!.check && k < pasos.length - 1 && cumple(p, k, m, v, []);
      if (listo) { confirmados.add(k); mesa.accidente?.("listo"); }
      else { mesa.fallo(r.falla ?? "mal", r.falla === "ledQuema" || r.falla === "corto"); t.golpe(); } // cuenta como fallo; ver la fuga del paso 2 es parte del nivel
      guiaDe = de;
      const x = guia().pista;
      ultimaPista = "";
      mesa.cartel(listo ? `¡PASO ${k + 1} LISTO!` : r.cuadros.length ? "NO AGUANTA" : "TODAVÍA NO", r.cuadros.length ? `${x.hecho} Toca para seguir.` : x.hecho, listo ? "bien" : "fallo");
      if (!listo) mesa.pistaNueva();
      t.resaltar(x.marca);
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
    const w = t.c.getWorldTransformMatrix(), alto = altoIdea(idea) + 26, o = w.transformPoint(ANCHO3 / 2, p === "nave1" || p === "nave2" ? ALTO3 - alto : bordesZona(1)[0]); // 15-dic: sobre una zona que no se toca en el nivel (MOTOR o, en el 3, EMERGENCIA: arriba la tapa la PISTA), no sobre las pestañas y la bandeja
    dueño.idea = escena.add.container(o.x, o.y, [
      escena.add.rectangle(0, alto / 2, 340, alto, PALETA.noche, 1).setStrokeStyle(2, PALETA.ambar), dibujarIdea(escena, 0, 6, idea),
    ]).setScale(w.scaleX).setDepth(900); // sobre las gavetas: la placa sigue a la vista; se va al tocar
  }

  t.nuevoNivel(sigue); // 15-dic: el LED quemado del nivel perdido por tiempo llegaba quemado («0 mA») al siguiente
  pintar();
  if (!sigue && (e.nivel || MA)) t.cerrarTodos(); // la base llega funcionando: con el interruptor encendido
  encaja(); refresco();

  function veredicto(ver: Verdict) {
      if (adelantada && animando) { pendiente = ver; return; } // CHECK adelantado: se aplica al acabar la animación
      adelantada = false;
      if (ver !== "correcto") { // no debería pasar: el árbitro juzga lo mismo que se acaba de ver
        if (MA) { fallaVista = "piezaBuena"; return mesa.cartel("TODAVÍA NO", porQueMaestro("piezaBuena")!); } // Maestro: la nave aguantó; lo único que el árbitro mira y la pantalla no sabe
        if (L) return mesa.cartel("TODAVÍA NO", porQueFallo(m, v, rev(p), ops));
        const x = guia().pista;
        mesa.cartel("TODAVÍA NO", x.hecho); mesa.pistaNueva(); t.resaltar(x.marca);
        return;
      }
      hecho = true; aprobado = { nivel: e.nivel, m, modo: e.modo }; av = null; pistaT = deshacer = null;
      pintar();
      if (!e.incidentes.includes("tormenta") || MA) return; // Maestro: la tormenta ya se vio en el CHECK
      // cierre del nivel 3: los tres golpes seguidos sobre la placa aprobada; al acabar, sigue sola (o antes, si tocan el cartel)
      aviso("¡Llega la tormenta!"); t.tormenta(true);
      animar(L ? rev("tormenta") : revisarNave("tormenta", m, v), () => { t.tormenta(false); aviso("¡La nave aguanta y despega!"); raiz.closest(".retos")?.querySelector<HTMLElement>("#hudCartel.fijo")?.click(); });
  }
  /** Bahía: nombre, enunciado (la «?» abre el texto entero si no cabe en 2 renglones) y cartel de nivel. */
  const info = MA ? { nombre: `${NOMBRE_MAESTRO[e.nivel] ?? "PLACA"} · MAESTRO`, meta: META_MA(e), sub: `${META_MA(e)} Tienes ${gratis} medidas gratis (MEDIR); cada una de más cuesta 10 s.`, costoPista: 30 }
    : T ? { nombre: `${NOMBRE[e.nivel] ?? "PLACA"} · TÉCNICO`, meta: `${ENCARGO[p]}.`, sub: `${ENCARGO[p]}.` }
    : X ? { nombre: `${NOMBRE[e.nivel] ?? "PLACA"} · EXPERTO`, meta: `${ENCARGO[p]}.`, sub: `${ENCARGO[p]}.`, costoPista: 30 }
    : { nombre: NOMBRE[e.nivel] ?? "PLACA", meta: `${META_NOVATO[p] ?? ENUNCIADOS[p]}.`, sub: `${META_NOVATO[p] ?? ENUNCIADOS[p]}.${MAS_NOVATO[p] ? ` ${MAS_NOVATO[p]}` : ""}` };
  const mas = (!X && !T && !MA ? MAS_NOVATO[p] : undefined) ?? (info.meta.length > META_CORTA ? info.meta : undefined);
  const bahia = raiz.closest(".retos")?.querySelector<HTMLElement>(".bahia");
  bahia?.querySelector(".mas")?.remove();
  if (bahia && mas) {
    const b = Object.assign(document.createElement("button"), { type: "button", className: "mas", textContent: "?" });
    b.setAttribute("aria-label", "Ver el enunciado completo");
    b.onclick = () => { sonar("clic"); pistaT = { texto: mas, tipo: "meta", hasta: performance.now() + 14000 }; refresco(); };
    bahia.append(b);
  }
  return {
    cuadro() { encaja(); refresco(); },
    veredicto,
    /** Novato: pasos cumplidos del nivel («Paso X de N»); los modos sin pasos no adelantan hasta superarlo. */
    avance: () => (hecho ? 1 : L ? 0 : guia().paso.i / pasos.length),
    /** Lo que falla AHORA (la PISTA lo muestra primero): se señala en la placa. En Experto no hay: la pista se paga y no se renueva sola. */
    diagnostico() {
      if (X) return undefined;
      if (hecho) return null;
      const x = pistaAhora();
      ultimaPista = x.texto; quitarIdea(); t.resaltar(x.marca);
      if (!L) mostrarIdea(x.idea); // Novato: la guía animada sale ya con la primera pista (14-dic: es lo que más ayuda)
      return x.texto;
    },
    /** 1ª vez: qué pasa en TU placa, señalado; otra vez sin cambios: la idea, con su dibujo. */
    pista(n: number, dadas: readonly string[] = []) {
      if (T) { // la 1.ª es el diagnóstico (lo que falla ahora, marcado; `diagnostico`); luego la idea con su dibujo y la cuenta con las cifras de la partida
        if (n <= 2) { // 15-dic: tras el diagnóstico el taller pide pista(2) (elegirPista salta la 1): con `n <= 1` el dibujo no salía nunca
          const x = pistaAhora(); mostrarIdea(x.idea); return `La idea: ${IDEA[x.idea]}${ideaPlacaTecnico(cuentaDe)}`; }
        return cuentaPlacaTecnico(cuentaDe, v, e.opciones);
      }
      if (MA) return pistaMaestro(e, m, Math.min(3, dadas.length + 1), fallaVista);
      const x = pistaAhora();
      if (X ? !dadas.includes(x.texto) : ultimaPista !== x.texto) { ultimaPista = x.texto; quitarIdea(); t.resaltar(x.marca); return x.texto; } // Experto: no se paga dos veces la misma
      mostrarIdea(x.idea);
      return `La idea: ${IDEA[x.idea]}`;
    },
    quedaPista(dadas: readonly string[]) {
      if (MA) return dadas.length < 3;
      if (T) return !dadas.includes(cuentaPlacaTecnico(cuentaDe, v, e.opciones)); // la cuenta es la última; el diagnóstico nuevo lo mira el taller
      const x = pistaAhora();
      return !dadas.includes(x.texto) || !dadas.includes(`La idea: ${IDEA[x.idea]}`);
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
