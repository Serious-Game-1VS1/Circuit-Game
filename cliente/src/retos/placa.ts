/**
 * Mecánica «placa»: «Que la nave no se apague» (boceto propuestas/BOCETO-PLACA-NUEVA-v2.html). UN circuito que crece en tres niveles sobre la
 * protoboard de 11 filas (tableroNave.ts, en el lienzo de Phaser bajo esta capa HTML, que aquí se vuelve transparente). Los pasos y las
 * pistas los da el motor (engine/guiaNave.ts) y lo que pasa con cada incidente, `revisarNave`: CHECK lo anima y, si la nave aguanta el
 * último paso, manda la jugada; el árbitro juzga con el mismo motor. Contrato: handoff/placa-contrato.md.
 */
import type * as Phaser from "phaser";
import type { EjPlacaVisto } from "../../../spike/src/engine/ejercicios";
import { checkGris, cumple, pasoNave, PASOS, pistaNave, puentePedido, rotura, textoPaso, type Idea, type Pista } from "../../../spike/src/engine/guiaNave";
import {
  codificar, conFijos, decodificar, ENUNCIADOS, FILAS_NAVE, medirPlaca3, R_MAX_W, revisarNave, tipoDe, valorDe, ZONAS_NAVE,
  type CuadroNave, type Montaje3, type PlantillaNave, type RevisionNave,
} from "../../../spike/src/engine/placa3";
import type { ZonaView } from "../../../spike/src/protocol";
import { sonar } from "../audio";
import { altoIdea, dibujarIdea, IDEA } from "../ideaNave";
import { PALETA } from "../paleta";
import { ALTO3, ANCHO3, VACIO, X0 } from "../placaNave";
import { TableroNave } from "../tableroNave";
import { coma, type Mesa, type Vista } from "./dibujo";
import "./placa.css";

const NOMBRE = ["LUCES", "APAGÓN", "ARRANQUE"];
/** Lo que se aprendió en cada nivel (cartel de nivel superado). */
const LOGRO: Record<PlantillaNave, string> = {
  nave1: "Cada foco tiene su propio camino: si uno se funde, el otro sigue.",
  nave2: "El capacitor guardó energía y el diodo no la dejó escapar hacia los focos.",
  nave3: "El fusible se fundió solo en el camino del motor: lo demás siguió encendido.",
  tormenta: "¡Aguantó! Cada foco con su camino, el capacitor y el diodo para el apagón y el fusible solo en el motor.",
};
/** Pieza quemada en vivo: qué pasó (con cifras), por qué y qué hacer. Lo dice en el momento la barra de abajo y lo repite la PISTA. */
function porQue(id: string, amps: number) {
  const t = tipoDe(id), mA = amps >= 1 ? "más de 1 A" : `${Math.round(amps * 1000)} mA`;
  if (t === "U") return { titulo: "¡SE FUNDIÓ EL FUSIBLE!", hecho: `El fusible se fundió: le pasó más de ${coma(Number(valorDe(id)), 1)} A.`, causa: "Por su camino el + llega al − casi sin nada que frene: es un corto.", quitar: "Tócalo y pulsa Quitar.", idea: "corto" as Idea, motivo: "fusible" };
  if (t === "R") return { titulo: "¡SE QUEMÓ LA RESISTENCIA!", hecho: `La resistencia se quemó: recibió ${coma(amps ** 2 * Number(valorDe(id)), 1)} W y aguanta ${coma(R_MAX_W, 2)} W.`, causa: "Va casi directo del + al −: nada más frena su corriente.", quitar: "Tócala y pulsa Quitar.", idea: "corto" as Idea, motivo: "resistencia" };
  return { titulo: "¡SE QUEMÓ EL LED!", hecho: `El LED se quemó: le llegaron ${mA} y aguanta 30 mA.`, causa: "Le falta una resistencia que frene más la corriente.", quitar: "Tócalo y pulsa Quitar.", idea: "resistencia" as Idea, motivo: "ledQuema" };
}

/** Tablero con sus pestañas y su fila de piezas, en coordenadas del tablero: 360 de ancho (desde −X0) y de −4 a ALTO3 + 98 de alto. */
const ANCHO_T = 360, ALTO_T = ALTO3 + 102;

interface Ctl { cambio(m: Montaje3): void; aviso(t: string, fallo?: boolean): void; medir(): ((punto: string) => void) | null; bloqueado(): boolean; gaveta(): void; toque(): void; quema(q: { id: string; amps: number }[]): void }
/** El tablero de la partida en curso: vive en la escena y lo comparten los tres niveles (cada nivel es una Vista nueva con su `ctl`). */
interface Vivo { escena: Phaser.Scene; t: TableroNave; ctl: Ctl; idea?: Phaser.GameObjects.Container }
let vivo: Vivo | null = null;
/** Montaje aprobado por el árbitro en el nivel anterior: el siguiente sigue con él (si se perdió por tiempo, arranca de `reto.base`). */
let aprobado: { nivel: number; m: Montaje3 } | null = null;

function tableroDe(escena: Phaser.Scene, ctl: Ctl) {
  if (vivo) { vivo.ctl = ctl; return vivo; }
  const v: Vivo = { escena, ctl, t: undefined as unknown as TableroNave };
  v.t = new TableroNave(escena, 0, 0, {
    cambio: (m) => v.ctl.cambio(m), aviso: (t, fallo) => v.ctl.aviso(t, fallo), medir: () => v.ctl.medir(), bloqueado: () => v.ctl.bloqueado(), gaveta: () => v.ctl.gaveta(), quema: (q) => v.ctl.quema(q),
  });
  escena.input.on("pointerdown", () => v.ctl.toque());
  escena.events.once("shutdown", () => { if (vivo === v) vivo = null; }); // la escena destruye sus objetos: la próxima partida crea otro
  return (vivo = v);
}

export function placa(raiz: HTMLElement, z: ZonaView, mesa: Mesa, escena: Phaser.Scene): Vista {
  const e = z.reto as EjPlacaVisto, p = e.plantilla as PlantillaNave, zonas = ZONAS_NAVE[p], v = e.volts, pasos = PASOS[p];
  if (!e.nivel) aprobado = null; // partida nueva
  const sigue = aprobado?.nivel === e.nivel - 1;
  let m = conFijos(sigue ? aprobado!.m : decodificar(e.base, e.opciones, FILAS_NAVE) ?? VACIO, zonas);
  const confirmados = new Set<number>();
  let hecho = false, animando = false, tocaSeguir = false, probada = "", ultimaPista = "";
  /** Tras fallar la tormenta, la pista habla de ella hasta el próximo cambio. */
  let guiaDe: PlantillaNave = p;
  let av: { t: string; fallo: boolean; cuadro: number; hasta: number } | null = null;
  let cache: { clave: string; paso: ReturnType<typeof pasoNave>; pista: Pista; apagado: boolean } | undefined;
  /** Por qué se quemó cada pieza quemada que sigue en la placa (`t.quemadas`). */
  const quemas = new Map<string, ReturnType<typeof porQue>>();

  raiz.closest(".retos")?.classList.add("con-lienzo");
  raiz.innerHTML = `<section class="pl"><div class="hueco"></div><div class="pie"><p role="status"></p><button type="button">CHECK</button></div></section>`;
  const hueco = raiz.querySelector<HTMLElement>(".hueco")!, estado = raiz.querySelector<HTMLElement>("p")!, boton = raiz.querySelector<HTMLButtonElement>("button")!;

  const ctl: Ctl = {
    cambio(nuevo0) {
      const nuevo = conFijos(nuevo0, zonas), roto = rotura(p, m, nuevo, v, t.abiertos(), confirmados); // «Tu cambio rompió el paso N: …»
      m = nuevo; guiaDe = p; ultimaPista = ""; av = null;
      mesa.sonar("pieza"); mesa.quitarFallo(); quitarIdea();
      if (roto) aviso(roto, true);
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
      for (const x of q) quemas.set(x.id, porQue(x.id, x.amps));
      const w = quemas.get(q[0]!.id)!;
      sonar("quemada");
      mesa.cartel(w.titulo, `${w.hecho.split(": ")[1]!.replace(/^./, (c) => c.toUpperCase())} ${w.causa}`);
      for (const x of q) mesa.fallo(quemas.get(x.id)!.motivo, true);
      mesa.pistaNueva(); ultimaPista = "";
    },
  };
  const dueño = tableroDe(escena, ctl), t = dueño.t;
  const activo = () => vivo === dueño && dueño.ctl === ctl && escena.sys.isActive();
  const quitarIdea = () => { dueño.idea?.destroy(); dueño.idea = undefined; };
  quitarIdea(); t.incidente(null); t.resaltar(null);

  function aviso(texto: string, fallo = false) {
    av = { t: texto, fallo, cuadro: escena.game.loop.frame, hasta: fallo ? Infinity : performance.now() + 4000 };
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
    return q ? { texto: `${q.hecho} ${q.causa} ${q.quitar}`, marca: { piezas: [q.id], cables: [], tiras: [] }, idea: q.idea } : guia().pista;
  }
  const claveNave = () => `${guia().paso.i}|${codificar(m)}`;
  function pintar() {
    const k = guia().paso.i;
    const ops = p === "nave2" && k < 2 ? e.opciones.filter((o) => tipoDe(o) !== "D") : e.opciones; // el diodo llega en el paso 3, tras ver la fuga
    t.pintar(ops, v, m, hecho ? "encendido" : "normal", { zonas, puente: hecho ? null : puentePedido(p, k, m)?.k ?? null });
  }
  /** El tablero ocupa el hueco de la capa HTML (lo que de él cae dentro del lienzo), a la escala que quepa. */
  function encaja() {
    const cr = escena.game.canvas.getBoundingClientRect(), r = hueco.getBoundingClientRect();
    if (!cr.width || !r.height) return;
    const k = escena.scale.gameSize.width / cr.width;
    const x0 = Math.max(r.left, cr.left), y0 = Math.max(r.top, cr.top), w = (Math.min(r.right, cr.right) - x0) * k, h = (Math.min(r.bottom, cr.bottom) - y0) * k;
    const s = Math.max(0.4, Math.min(1, w / ANCHO_T, h / ALTO_T));
    t.c.setScale(s).setPosition((x0 - cr.left) * k + (w - ANCHO_T * s) / 2 + X0 * s, (y0 - cr.top) * k + 4 * s);
  }
  function refresco() {
    if (av && performance.now() > av.hasta) av = null;
    const g = guia(), gris = hecho ? null : checkGris(p, g.paso, claveNave() === probada), espera = mesa.espera(), q = hecho || animando ? null : quemada();
    const texto = av?.t ?? (q ? `${q.hecho} ${q.quitar}` : animando ? "Mira qué pasa en tu placa…" : hecho ? "¡La nave funciona!" : g.apagado ? "Los focos no encienden: ¿cómo está el interruptor?" : textoPaso(g.paso));
    if (estado.textContent !== texto) estado.textContent = texto;
    estado.classList.toggle("falta", av ? av.fallo : !!q);
    const rotulo = hecho ? "LISTO" : gris ? gris.rotulo : espera > 0 ? `ESPERA ${espera} s` : "CHECK";
    if (boton.textContent !== rotulo) boton.textContent = rotulo;
    boton.classList.toggle("gris", hecho || animando || !!gris || !!q || espera > 0);
  }

  /** Multímetro (gaveta MEDIR): voltaje entre dos agujeros, con los interruptores como se ven. shortcut: solo voltaje; continuidad y corriente, si el docente las pide. */
  function medir(punto: string) {
    const [a, b] = punto.split("~"), ab = t.abiertos();
    const r = medirPlaca3({ volts: v, plantilla: p, opciones: e.opciones }, codificar({ ...m, piezas: m.piezas.filter((q) => !ab.includes(q.id) && !t.quemadas.has(q.id)) }), "tension", `${a}~${b}`); // quemada = abierta
    aviso(r && "voltios" in r ? `El multímetro marca ${coma(r.voltios, 2)} V entre esos dos puntos.` : "Ahí no se puede medir.");
  }

  /** Reproduce los cuadros del incidente (0,1 s cada uno; cámara lenta tras el corte o el corto) y el último se queda 1,3 s. */
  function animar(r: RevisionNave, fin: () => void) {
    animando = true;
    let k = 0, antes: CuadroNave["e"] = {}, lento: number | undefined;
    const paso = () => {
      if (!activo()) { animando = false; return; }
      const c = r.cuadros[k++];
      if (!c) { escena.time.delayedCall(1300, () => { animando = false; if (!activo()) return; if (!r.falla) t.incidente(null); fin(); }); return; }
      const dicho = !antes.fundido && c.e.fundido ? "¡Se fundió un foco!" : !antes.sinPila && c.e.sinPila ? "¡Se cortó la energía!" : antes.sinPila && !c.e.sinPila ? "Volvió la energía." : !antes.motorCorto && c.e.motorCorto ? "¡El motor hizo corto!" : null;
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
  function probar() {
    if (animando || hecho) return;
    const g = guia(), k = g.paso.i, gris = checkGris(p, g.paso, claveNave() === probada);
    if (gris) return aviso(gris.aviso, true);
    if (quemada()) return aviso("Primero cambia la pieza quemada: tócala y pulsa Quitar.", true);
    if (mesa.espera() > 0) return aviso(`Espera ${mesa.espera()} s y vuelve a pulsar CHECK.`);
    if (t.abiertos().length) return aviso("El interruptor está apagado: tócalo para encenderlo.", true);
    probada = claveNave(); av = null;
    sonar("clic"); quitarIdea(); mesa.quitarFallo();
    /** La prueba falló: el paso con CHECK que sí se cumplió queda superado; se dice lo que falla ahora (lo mismo que la PISTA) y se señala. */
    const fallo = (r: RevisionNave, de: PlantillaNave) => {
      const listo = de === p && pasos[k]!.check && k < pasos.length - 1 && cumple(p, k, m, v, []);
      if (listo) confirmados.add(k);
      else mesa.fallo(r.falla ?? "mal", r.falla === "ledQuema" || r.falla === "corto"); // cuenta como fallo; ver la fuga del paso 2 es parte del nivel
      guiaDe = de;
      const x = guia().pista;
      ultimaPista = "";
      mesa.cartel(listo ? `¡PASO ${k + 1} LISTO!` : r.cuadros.length ? "NO AGUANTA" : "TODAVÍA NO", r.cuadros.length ? `${x.hecho} Toca para seguir.` : x.hecho, listo ? "bien" : "fallo");
      if (!listo) mesa.pistaNueva();
      t.resaltar(x.marca);
      tocaSeguir = r.cuadros.length > 0;
      pintar(); t.resaltar(x.marca);
    };
    const enviar = () => { t.incidente(null); mesa.probar(`${codificar(m)}!${m.piezas.filter((q) => tipoDe(q.id) === "S").map((q) => q.id).join(",")}`); };
    const r = revisarNave(p, m, v);
    if (!r.cuadros.length) return fallo(r, p); // ya falla sin incidente
    animar(r, () => {
      if (r.falla) return fallo(r, p);
      if (k < pasos.length - 1) { confirmados.add(k); aviso(`¡Paso ${k + 1} listo!`); return pintar(); }
      const tor = e.incidentes.includes("tormenta") ? revisarNave("tormenta", m, v) : null; // el árbitro también la juzga: si no la aguanta, se ve aquí
      if (!tor?.falla) return enviar();
      aviso("¡Llega la tormenta!");
      animar(tor, () => fallo(tor, "tormenta"));
    });
  }
  boton.onclick = probar;

  function mostrarIdea(idea: Idea) {
    quitarIdea();
    const w = t.c.getWorldTransformMatrix(), o = w.transformPoint(ANCHO3 / 2, ALTO3 + 2), alto = altoIdea(idea) + 26;
    dueño.idea = escena.add.container(o.x, o.y, [
      escena.add.rectangle(0, alto / 2, 340, alto, PALETA.noche, 0.97).setStrokeStyle(2, PALETA.ambar), dibujarIdea(escena, 0, 6, idea),
    ]).setScale(w.scaleX).setDepth(900); // sobre las gavetas: la placa sigue a la vista; se va al tocar
  }

  pintar();
  if (!sigue && e.nivel) t.cerrarTodos(); // la base llega funcionando: con el interruptor encendido
  encaja(); refresco();

  return {
    cuadro() { encaja(); refresco(); },
    veredicto(ver) {
      if (ver !== "correcto") { // no debería pasar: el árbitro juzga lo mismo que se acaba de ver
        const x = guia().pista;
        mesa.cartel("TODAVÍA NO", x.hecho); mesa.pistaNueva(); t.resaltar(x.marca);
        return;
      }
      hecho = true; aprobado = { nivel: e.nivel, m }; av = null;
      pintar();
      if (!e.incidentes.includes("tormenta")) return;
      // cierre del nivel 3: los tres golpes seguidos sobre la placa aprobada; al acabar, sigue sola (o antes, si tocan el cartel)
      aviso("¡Llega la tormenta!");
      animar(revisarNave("tormenta", m, v), () => { aviso("¡La nave aguanta y despega!"); raiz.closest(".retos")?.querySelector<HTMLElement>("#hudCartel.fijo")?.click(); });
    },
    /** Lo que falla AHORA (la PISTA lo muestra primero): se señala en la placa. */
    diagnostico() {
      if (hecho) return null;
      const x = pistaAhora();
      ultimaPista = x.texto; quitarIdea(); t.resaltar(x.marca);
      return x.texto;
    },
    /** 1ª vez: qué pasa en TU placa, señalado; otra vez sin cambios: la idea, con su dibujo. */
    pista() {
      const x = pistaAhora();
      if (ultimaPista !== x.texto) { ultimaPista = x.texto; quitarIdea(); t.resaltar(x.marca); return x.texto; }
      mostrarIdea(x.idea);
      return `La idea: ${IDEA[x.idea]}`;
    },
    nombre: NOMBRE[e.nivel] ?? "PLACA", meta: `${ENUNCIADOS[p]}.`, sub: `${ENUNCIADOS[p]}.`,
    logro: () => ({ titulo: "¡NIVEL SUPERADO!", texto: LOGRO[p], ...(e.incidentes.includes("tormenta") && { nota: "Ahora la tormenta: mira tu placa. Toca para seguir." }) }),
  };
}
