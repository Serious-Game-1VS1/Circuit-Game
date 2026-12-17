/** Marco de la partida v3 (boceto BOCETO-CARRERA-v3): cabecera, carrera TÚ/rival, bahía con la nave y el objetivo, notificación de pista y el hueco del reto. */
import { CSS } from "../paleta";
import type { EjercicioVisto } from "../../../spike/src/engine/ejercicios";

export const NOMBRE: Record<EjercicioVisto["tipo"], string> = { compuerta: "COMPUERTA", reparacion: "REPARACIÓN", voltaje: "VOLTAJE", placa: "PLACA" };
/** Logro por defecto si la pantalla no trae el suyo (`Vista.logro`). */
export const logro = (e: EjercicioVisto): string => ({
  compuerta: "En serie hacen falta todos los pulsadores; en paralelo basta uno.",
  reparacion: "La resistencia protege el LED: I = (V − 2) ÷ R.",
  voltaje: "Cada carga pide su voltaje: el multímetro lo comprueba.",
  placa: "Las cargas van de + a − pasando por la resistencia y la luz.",
})[e.tipo];

/** Cuánto queda a la vista el cartel de logro antes de pasar de nivel: con nota, lo que se tarda en leerla (se va sola: la paciencia sigue corriendo; tocarla la salta). */
export const esperaLogro = (l: { texto: string; nota?: string }, base: number) => (l.nota ? Math.min(10000, base + (l.texto.length + l.nota.length) * 35) : base);

/**
 * Dónde empieza el globo de pista dentro de la bahía (alto con bordes): bajo el enunciado si cabe entero; si no, arriba del todo (tapa el
 * enunciado mientras se lee, sin dejarlo a medias) para no cortar su última línea. null = bahía baja (placa): va bajo la barra de paciencia.
 */
export const topPista = (bajoEnunciado: number, altoBahia: number, altoGlobo: number): number | null => (bajoEnunciado + altoGlobo + 4 <= altoBahia ? bajoEnunciado : altoBahia >= 100 ? 2 : null);

/** El enunciado que queda fijo en la bahía: la META o, si el reto no trae una, el `sub` del cartel de nivel. */
export const enunciado = (v: { meta?: string; sub?: string }) => v.meta ?? v.sub;

/** Ronda de pistas: el momento del problema (lo que dice `Vista.diagnostico`, "" sin él), cuántas van en ese momento y la última dada. */
export interface RondaPista { momento: string; k: number; texto: string }
export const RONDA0: RondaPista = { momento: "", k: -1, texto: "" };
/**
 * Una sola pista por toque, según el momento: si cambió, la del momento nuevo (el diagnóstico, o la 1.ª del nivel si no hay);
 * si no cambió, la siguiente, más concreta (las del nivel van de lo general a lo concreto; con diagnóstico se salta la 1.ª); al repetirse, vuelve a empezar.
 */
export function elegirPista(antes: RondaPista, momento: string, pista: (n: number) => string): RondaPista {
  const de = (k: number) => (k ? pista(k + 1) : momento || pista(1)); // tras el diagnóstico, la 1.ª del nivel (la más general) se salta
  let k = momento === antes.momento ? antes.k + 1 : 0, texto = de(k);
  if (k && texto === antes.texto) texto = de((k = 0)); // las del nivel se acabaron (la última se repite): rota
  return { momento, k, texto };
}

const NAVES = ["pod1_cometa", "pod2_burbuja", "pod3_aguijon", "pod4_yunque", "pod5_raya"];
/** Sprite de la nave n (1-5): `carrera_0` para el carril, `reparado_0` para la bahía. */
export const naveSrc = (n: number, k: "carrera_0" | "reparado_0") => `arte/pods/${NAVES[(n - 1) % 5]}/${NAVES[(n - 1) % 5]}_${k}.png`;

/** Icono pixel-art de la barra (la fuente no trae emojis y los del sistema no son pixel): una letra por píxel, «.» vacío. */
const TINTA: Record<string, string> = { c: "#f2ecdd", r: "#ff7a66", y: CSS.ambar, o: "#b8862b", w: "#fff8e2", g: "#a6aec9" };
export const iconoPx = (filas: readonly string[]) => `<svg class="px" viewBox="0 0 ${filas[0]!.length} ${filas.length}" shape-rendering="crispEdges" aria-hidden="true">${filas.flatMap((f, y) => [...f].map((k, x) => TINTA[k] ? `<rect x="${x}" y="${y}" width="1" height="1" fill="${TINTA[k]}"/>` : "")).join("")}</svg>`;
const CONO = ["....c", "...cc", "..ccc", "cccccc", "cccccc", "cccccc", "cccccc", "..ccc", "...cc", "....c"];
export const ALTAVOZ = iconoPx(CONO.map((f, y) => f.padEnd(6, ".") + ["......", "...c..", ".c..c.", "..c..c", "..c..c", "..c..c", "..c..c", ".c..c.", "...c..", "......"][y]!));
export const MUDO = iconoPx(CONO.map((f, y) => (f.padEnd(6, ".") + ["......", "......", ".r...r", "..r.r.", "...r..", "..r.r.", ".r...r", "......", "......", "......"][y]!)));
export const BOMBILLA = iconoPx(["..oooo..", ".oyyyyo.", "oyywyyyo", "oywyyyyo", "oyyyyyyo", "oyyyyyyo", ".oyyyyo.", "..oyyo..", "..gggg..", "..gggg..", "...gg..."]);

export const MARCO = `
<header>
  <div class="barra"><button id="hudSalir">SALIR</button><button id="hudSon" aria-label="Sonido"></button>
    <span class="reloj"><img src="arte/ui/icono_reloj.png" alt=""><span class="t"><small>Partida</small><b id="hudTitulo"></b></span></span><button id="hudPista">${BOMBILLA}PISTA</button><button id="hudTabla" aria-label="Tabla de colores">COLORES</button></div>
  <div class="carriles">
    <div class="car"><label id="hudTu"></label><div class="pista"><img id="hudNaveTu" alt=""></div></div>
    <div class="car rival"><label id="hudRival"></label><div class="pista"><img id="hudNaveRival" alt=""></div></div>
  </div>
</header>
<div class="bahia">
  <img class="nave" id="hudNave" alt="Tu nave">
  <div class="placa"></div>
  <p class="objetivo" id="hudTexto"></p>
  <div class="aviso" id="hudAviso" role="status" hidden></div>
</div>
<div class="tiempo" id="hudTiempo" role="timer" aria-label="Paciencia del cliente"><i id="hudBarra"></i><span id="hudLimite"></span></div>
<main id="hudCuerpo"></main>
<div class="cartel" id="hudCartel" hidden></div>
<div class="capa" id="hudCapa" hidden></div>`;

/** Mueve una nave por su carril: un tramo por nivel (`n` puede llevar la fracción del nivel en curso); `total` = pegada a la meta. `--nave` = ancho de la nave (placa: 34 px). */
export const moverNave = (img: HTMLElement, n: number, total: number) => { const f = Math.min(1, n / Math.max(1, total)); img.style.left = `calc(${f * 100}% - ${f} * var(--nave, 44px))`; };
