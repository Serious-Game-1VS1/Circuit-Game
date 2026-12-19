/**
 * Accidentes de los astronautas en la bahía (subconjunto del 14-dic de propuestas/BOCETO-ACCIDENTES-ASTRONAUTAS.html) para voltaje, placa
 * y reparación. Solo adorno: no pasa por el árbitro, no toca puntos ni relojes, nadie espera a que termine, aria-hidden y sin toques.
 * Voltaje: la lámpara del techo es el foco del banco; reparación: la antena es el LED.
 * Placa (variante B de propuestas/BOCETO-PLACAS-ASTRONAUTAS.html): bahía baja con dos astronautas de comedia; a uno le pasa y el otro reacciona.
 */
import "./accidentes.css";
import { ESTADOS, fotograma } from "./astronautas";
import { quieto } from "./dibujo";
import { ESTADOS_ACC, type Antena } from "./posesAccidente";

export type Accidente = "chispazo" | "pot" | "quema" | "fusible" | "brilla" | "tenue" | "oscuro" | "sobrecarga" | "electro" | "tizne" | "apagon" | "viento" | "celebra" | "vacioA" | "vacioB" | "susto" | "choca" | "enciende";
type Tipo = "voltaje" | "prueba" | "placa" | "reparacion" | "compuerta";

/** motivo (de mesa.fallo, marcaPista() o marca()) → accidente, por mecánica: el mismo motivo no se ve igual en todas. */
export const ACCIDENTES: Record<Tipo, Record<string, Accidente>> = {
  // solo errores de verdad: «brilla poco», «circuito abierto», «carga» o «salida fija» también salen en pasos normales (subir la perilla desde 0, quitar el puente
  // para medir en serie, poner pilas una a una, cablear las patas del potenciómetro)
  voltaje: { fusible: "chispazo", potQ: "pot", fundido: "sobrecarga", brillante: "brilla", vAlto: "brilla" },
  // voltaje Novato (la «prueba del pod»): solo llegan fallos ya contados; además se entrecierran con poca luz y celebran el nivel
  prueba: { fusible: "chispazo", potQ: "pot", fundido: "sobrecarga", vAlto: "brilla", vBajo: "tenue", listo: "celebra" },
  // «apagon», «motor» y «listo» no son fallos: los lanza la placa al animar la prueba (se va la pila, gira el motor) y al cumplirse un paso o el nivel
  placa: { corto: "electro", sinFusible: "chispazo", fusibleLejos: "chispazo", fusibleNormal: "fusible", fusible: "fusible", fusibleTodo: "fusible", ledQuema: "tizne", resistencia: "tizne",
    ledMucho: "brilla", ledPoco: "tenue", focos: "oscuro", led: "oscuro", serie: "oscuro", sinCapacitor: "oscuro", capSuelto: "oscuro", fuga: "oscuro", tormenta: "oscuro", apagon: "apagon", motor: "viento", listo: "celebra" },
  reparacion: { quemado: "quema", brillante: "brilla", tenue: "tenue", apagado: "oscuro", qQuemado: "chispazo", tenueBase: "tenue", sinRestar: "tenue", reparado: "enciende" },
  // vacioA/B: abrió sin deber la puerta al espacio y sale volando quien pulsaba; susto: abrió sin deber; choca: no abrió
  compuerta: { listo: "celebra", vacioA: "vacioA", vacioB: "vacioB", susto: "susto", choca: "choca" },
};

/** El accidente de una fila fallada en Técnico y Maestro (Novato lo decide en su vista): se quemó = susto; no abrió = choca; abrió al espacio = sale volando A o B. */
export const motivoBahia = (quema: boolean, abre: boolean, espacio: boolean, req: readonly boolean[]) =>
  quema ? "susto" : !abre ? "choca" : !espacio ? "susto" : req[1] && !req[0] ? "vacioB" : "vacioA";

type Estado = keyof typeof ESTADOS | keyof typeof ESTADOS_ACC;
/** Cómo se ve: pose del que está bajo la luz (y la de después), la del compañero, la luz de la bahía, humo, antena (reparación) y duración. */
// chispazo y quema: a 6-12 V no hay descarga: la chispa y el humo salen de la PIEZA que falla (PROP_DE) y los astronautas solo se asustan, sin tizne ni humo encima
export const ESCENAS: Record<Accidente, { pose: Estado; luego?: Estado; otro: Estado; luz?: "brilla" | "tenue" | "oscuro" | "fundida"; humo?: true; pieza?: "chispa" | "pot"; puerta?: "vacio va" | "vacio vb" | "susto" | "choca"; ant: Antena; ms: number }> = {
  chispazo: { pose: "scared", otro: "scared", humo: true, pieza: "chispa", ant: "off", ms: 4000 },
  pot: { pose: "abanica", otro: "scared", humo: true, pieza: "pot", ant: "off", ms: 4000 }, // el potenciómetro quemado humea (sin chispa) y un astronauta abanica
  quema: { pose: "scared", otro: "scared", luz: "fundida", humo: true, pieza: "chispa", ant: "off", ms: 4000 },
  fusible: { pose: "oscuro", otro: "oscuro", luz: "oscuro", humo: true, ant: "off", ms: 4000 },
  brilla: { pose: "deslumbra", otro: "deslumbra", luz: "brilla", ant: "hot", ms: 3500 },
  tenue: { pose: "entrecierra", otro: "entrecierra", luz: "tenue", ant: "dim", ms: 3500 },
  oscuro: { pose: "oscuro", otro: "oscuro", luz: "oscuro", ant: "off", ms: 3500 },
  // voltaje de más (aprobado el 14-dic, propuestas/BOCETO-DIVISOR-ASTRONAUTAS.html): electrocución de caricatura; no se va sola, espera al «corte» (etapaSobrecarga)
  sobrecarga: { pose: "electro", luego: "tostado", otro: "asombro", pieza: "chispa", ant: "off", ms: Infinity },
  // placa (14-dic, pedido del usuario: comedia): las mismas poses de la sobrecarga, sin camilla; se van solas y no esperan a nada
  electro: { pose: "electro", luego: "tostado", otro: "asombro", humo: true, pieza: "chispa", ant: "off", ms: 4400 },
  tizne: { pose: "tiznado", otro: "abanica", luz: "fundida", humo: true, pieza: "chispa", ant: "off", ms: 4000 },
  apagon: { pose: "oscuro", luego: "entrecierra", otro: "oscuro", luz: "oscuro", ant: "off", ms: 3600 },
  viento: { pose: "out", luego: "celebrate", otro: "float", ant: "off", ms: 3600 }, // el motor arranca: a uno se lo lleva el viento y el otro flota
  celebra: { pose: "celebrate", otro: "celebrate", luz: "brilla", ant: "off", ms: 3000 },
  enciende: { pose: "celebrate", otro: "celebrate", luz: "brilla", ant: "hot", ms: 3000 }, // reparación lograda: celebran con la antena (el LED) encendida
  // compuerta: la puerta y los recorridos van en accidentes.css (clase `puerta`); aquí solo la pose
  vacioA: { pose: "out", otro: "asombro", puerta: "vacio va", ant: "off", ms: 4200 },
  vacioB: { pose: "asombro", otro: "out", puerta: "vacio vb", ant: "off", ms: 4200 },
  susto: { pose: "scared", otro: "asombro", puerta: "susto", ant: "off", ms: 2600 },
  choca: { pose: "scared", otro: "scared", puerta: "choca", ant: "off", ms: 2600 },
};
/** Sobrecarga: cuánto tarda en caer tiznado, lo que dura la camilla y lo que tarda el reemplazo (ms). */
export const T_SOBRE = { cae: 2700, camilla: 3400, llega: 2200 } as const;
/** Etapa de la sobrecarga en `t` ms: 1 = se electrocuta y queda en el suelo humeando hasta el corte (`corte` ms, null = el alumno aún no baja el voltaje), 2 = camilla, 3 = reemplazo, 0 = fin. */
export function etapaSobrecarga(t: number, corte: number | null): { e: 0 | 1 | 2 | 3; t: number } {
  const c = corte === null ? Infinity : Math.max(corte, T_SOBRE.cae); // la camilla no entra antes de que caiga
  return t < c ? { e: 1, t } : t < c + T_SOBRE.camilla ? { e: 2, t: t - c } : t < c + T_SOBRE.camilla + T_SOBRE.llega ? { e: 3, t: t - c - T_SOBRE.camilla } : { e: 0, t: 0 };
}
const CLAVE = [0, T_SOBRE.cae, 1500, 1600]; // con movimiento reducido: un fotograma fijo por etapa
/** Los que siguen en pantalla mientras el alumno gira la perilla: no se repiten hasta que cambie a otro accidente. */
const CONTINUOS: ReadonlySet<Accidente> = new Set(["brilla", "tenue", "oscuro"]);

/** ¿Hay que lanzar este motivo? null = no tiene accidente o es el mismo que ya se ve (o se vio, si es continuo). */
export function decidir(tipo: string, motivo: string, ultimo: Accidente | null, enCurso: boolean): Accidente | null {
  const k = ACCIDENTES[tipo as Tipo]?.[motivo];
  return !k || (k === ultimo && (enCurso || CONTINUOS.has(k))) ? null : k;
}

const EST: Record<string, { fps: number; rm: number; once?: boolean; fr: readonly unknown[] }> = ESTADOS;
const COL = { a1: "#6cc8ff", a2: "#e78bd0", a3: "#6fd39a", c1: "#6fd39a", c2: "#ffb25c" } as const; // a1-a3: los de A, B y C en la compuerta; c1 y c2 llevan la camilla
const RAYO = `<svg viewBox="0 0 26 14"><path d="M0 7L6 2L10 10L16 3L20 11L26 6" fill="none" stroke="#ffcf5c" stroke-width="3"/><path d="M0 7L6 2L10 10L16 3L20 11L26 6" fill="none" stroke="#fff6c0"/></svg>`;
const k01 = (t: number, a: number, z: number) => Math.min(1, Math.max(0, (t - a) / (z - a)));
type Sprite = { st: Estado; t?: number; x?: number; y?: number; rot?: number; flip?: boolean; ant?: Antena };
/** Las piezas que fallan, en pixel art, en el suelo junto al astronauta. */
const PIEZA = {
  multimetro: `<svg viewBox="0 0 11 15" shape-rendering="crispEdges"><rect width="11" height="15" fill="#140f1f"/><rect x="1" y="1" width="9" height="13" fill="#e7b43a"/><rect x="2" y="2" width="7" height="4" fill="#9aa88a"/><rect x="4" y="8" width="3" height="3" fill="#2a2f45"/><rect x="2" y="12" width="2" height="1" fill="#000"/><rect x="7" y="12" width="2" height="1" fill="#d8342b"/></svg>`,
  pila: `<svg viewBox="0 0 9 13" shape-rendering="crispEdges"><rect x="2" y="0" width="2" height="2" fill="#c8ccdc"/><rect x="5" y="0" width="2" height="2" fill="#c8ccdc"/><rect y="2" width="9" height="11" fill="#140f1f"/><rect x="1" y="3" width="7" height="9" fill="#d8342b"/><rect x="1" y="7" width="7" height="5" fill="#2a2f45"/><rect x="3" y="4" width="3" height="2" fill="#f2ecdd"/></svg>`,
  transistor: `<svg viewBox="0 0 9 13" shape-rendering="crispEdges"><rect x="1" y="0" width="7" height="7" fill="#140f1f"/><rect x="2" y="1" width="5" height="5" fill="#3a3448"/><rect x="2" y="7" width="1" height="6" fill="#c8ccdc"/><rect x="4" y="7" width="1" height="6" fill="#c8ccdc"/><rect x="6" y="7" width="1" height="6" fill="#c8ccdc"/></svg>`,
  foco: `<svg viewBox="0 0 9 13" shape-rendering="crispEdges"><rect x="2" y="0" width="5" height="1" fill="#140f1f"/><rect x="1" y="1" width="7" height="6" fill="#140f1f"/><rect x="2" y="1" width="5" height="5" fill="#8a8498"/><rect x="3" y="2" width="1" height="2" fill="#c8ccdc"/><rect x="4" y="4" width="1" height="3" fill="#3a3448"/><rect x="2" y="7" width="5" height="4" fill="#626a88"/><rect x="2" y="8" width="5" height="1" fill="#3a3448"/><rect x="3" y="11" width="3" height="2" fill="#140f1f"/></svg>`,
  led: `<svg viewBox="0 0 9 13" shape-rendering="crispEdges"><rect x="2" y="0" width="5" height="6" fill="#140f1f"/><rect x="3" y="1" width="3" height="5" fill="#5a2a30"/><rect x="1" y="6" width="7" height="1" fill="#3a1a20"/><rect x="3" y="7" width="1" height="6" fill="#c8ccdc"/><rect x="5" y="7" width="1" height="5" fill="#c8ccdc"/></svg>`,
  resistencia: `<svg viewBox="0 0 13 9" shape-rendering="crispEdges"><rect x="0" y="4" width="13" height="1" fill="#c8ccdc"/><rect x="3" y="2" width="7" height="5" fill="#140f1f"/><rect x="4" y="3" width="5" height="3" fill="#5a4630"/><rect x="5" y="3" width="1" height="3" fill="#2a2f45"/><rect x="7" y="3" width="1" height="3" fill="#2a2f45"/></svg>`,
  pot: `<svg viewBox="0 0 11 15" shape-rendering="crispEdges"><rect x="2" y="1" width="7" height="7" fill="#140f1f"/><rect x="3" y="2" width="5" height="5" fill="#6a4a2a"/><rect x="5" y="2" width="1" height="3" fill="#e7b43a"/><rect y="8" width="11" height="4" fill="#26324f"/><rect x="1" y="12" width="1" height="3" fill="#c8ccdc"/><rect x="5" y="12" width="1" height="3" fill="#c8ccdc"/><rect x="9" y="12" width="1" height="3" fill="#c8ccdc"/></svg>`,
};
/** motivo → pieza que se ve fallar (la chispa o el humo salen de ella). */
export const PROP_DE: Record<string, keyof typeof PIEZA> = {
  fusible: "multimetro", potQ: "pot", fundido: "foco", corto: "pila", sinFusible: "pila", fusibleLejos: "pila", qQuemado: "transistor", quemado: "led", ledQuema: "led", resistencia: "resistencia",
};
const CHISPA = `<svg viewBox="0 0 9 9" shape-rendering="crispEdges"><g fill="#ffcf5c"><rect x="4" y="0" width="1" height="9"/><rect x="0" y="4" width="9" height="1"/></g><g fill="#fff6c0"><rect x="2" y="2" width="1" height="1"/><rect x="6" y="2" width="1" height="1"/><rect x="2" y="6" width="1" height="1"/><rect x="6" y="6" width="1" height="1"/><rect x="3" y="3" width="3" height="3"/></g></svg>`;
const HUMO = `<svg viewBox="0 0 13 13" shape-rendering="crispEdges"><g fill="#3a3448"><rect x="3" y="7" width="6" height="5"/><rect x="2" y="8" width="8" height="3"/></g><g fill="#5a5468"><rect x="5" y="2" width="5" height="5"/><rect x="4" y="3" width="7" height="3"/></g><g fill="#8a8498"><rect x="1" y="0" width="3" height="3"/></g></svg>`;

export interface Tripulacion {
  /** Un motivo nuevo (fallo contado o aviso en vivo): lanza su accidente si lo tiene. «corte» = el alumno bajó el voltaje o quitó la energía tras una sobrecarga. */
  accidente(motivo: string): void;
  /** Corta el accidente en curso (el siguiente toque) y vuelve a la pose de reposo. */
  cortar(): void;
  /** Compuerta: cómo están la puerta y los astronautas de los pulsadores. */
  estado(e: EscenaCompuerta): void;
  /** Saca a la tripulación de la bahía (cambio de nivel). */
  quitar(): void;
}

/** Lo que la compuerta enseña en la bahía: un astronauta por letra (hasta 3); `fija` = puerta grande siempre a la vista (Novato). */
export interface EscenaCompuerta { letras: string; pulsados: boolean[]; abre: boolean; presentes: boolean; espacio: boolean; fija: boolean }

/** La batería del pod que prueban (voltaje Novato), en pixel art. */
const BATERIA = `<svg viewBox="0 0 16 12" shape-rendering="crispEdges"><rect x="2" y="0" width="3" height="2" fill="#d8342b"/><rect x="11" y="0" width="3" height="2" fill="#c8ccdc"/><rect y="2" width="16" height="10" fill="#140f1f"/><rect x="1" y="3" width="14" height="8" fill="#3a6fd1"/><rect x="1" y="6" width="14" height="3" fill="#ffb02e"/><rect x="3" y="4" width="3" height="1" fill="#fff"/><rect x="4" y="3" width="1" height="3" fill="#fff"/><rect x="10" y="4" width="3" height="1" fill="#fff"/></svg>`;

/** Monta los astronautas en la bahía; null si la mecánica no tiene accidentes aquí. `prueba`: voltaje Novato, sin nave y probando la batería de un pod. */
export function tripulacion(bahia: HTMLElement, tipo: string, prueba = false): Tripulacion | null {
  if (!(tipo in ACCIDENTES)) return null;
  const capa = document.createElement("div"), tabla = prueba ? "prueba" : (tipo as Tipo), base = `tripu tripu-${tipo}${prueba ? " tripu-prueba" : ""}`;
  capa.className = base; capa.setAttribute("aria-hidden", "true");
  capa.innerHTML = `<i class="sombra"></i>${tipo === "voltaje" ? `<span class="lampara"><i></i><b></b><em></em></span>` : ""}`
    + (prueba ? `<span class="bateria">${BATERIA}</span>` : "")
    + (tipo === "compuerta" ? `<span class="puerta"><i></i><i></i></span><em class="grito">¡Aaaaa!</em><em class="llega">Llega el reemplazo</em>` : "")
    + `<img class="a1" alt=""><img class="a2" alt=""><span class="pieza"><b></b><i>${CHISPA}</i></span><span class="humo">${HUMO}</span>`
    + (tipo === "voltaje" ? `<img class="c1" alt="" hidden><img class="c2" alt="" hidden><i class="camilla" hidden></i><span class="bang" hidden>!</span><span class="rayo" hidden>${RAYO}</span>` : "");
  bahia.append(capa);
  let ims = [...capa.querySelectorAll<HTMLImageElement>("img.a1,img.a2")]; const extra = [".camilla", ".c1", ".c2", ".bang", ".rayo"].flatMap((s) => capa.querySelector<HTMLElement>(s) ?? []); // la camilla va delante: los dos la llevan a la altura de las manos
  let ultimo: Accidente | null = null, desde = 0, raf = 0, tmo = 0;
  // sobrecarga: cuándo se cortó la energía (ms desde `desde`), si la última ya está cortada y el accidente que espera al reemplazo
  let corte: number | null = null, cortada = true, pendiente: string | null = null;
  const enSobre = () => ultimo === "sobrecarga" && capa.classList.contains("on");
  let es: EscenaCompuerta | null = null, visto = "", paso = 0;
  const clases = () => (es ? `${base}${es.abre ? " abre" : ""}${es.espacio ? " espacio" : ""}${es.fija ? " fija" : ""}` : base);
  const pose = (n: number): Estado => (es?.pulsados[n] || (prueba && !n) ? "press" : "idle"), presente = (n: number) => !es || es.presentes || es.pulsados[n]!;

  const pon = (im: HTMLImageElement, st: Estado, t: number, ant?: Antena) => {
    const s = EST[st]!, fps = tipo === "placa" ? Math.min(s.fps, 4) : s.fps; // placa: tope de 4 dibujos por segundo (como el boceto)
    const i = quieto ? s.rm : Math.floor(t * fps / 1000) % s.fr.length, u = fotograma(COL[im.classList[0] as "a1"], st, i, ant), p = s.fr[i] as { shx?: number; lift?: number };
    if (im.getAttribute("src") !== u) im.src = u;
    im.style.translate = quieto ? "" : `${(p.shx ?? 0) * im.clientWidth / 15}px ${-(p.lift ?? 0) * im.clientWidth / 15}px`;
  };
  const cuadro = (ahora: number) => {
    const e = ESCENAS[ultimo!], t = Math.max(0, ahora - desde); // la marca de rAF puede ser anterior a performance.now() del lanzamiento
    if (t >= e.ms) return cortar();
    const uno = e.luego && (quieto || t > e.ms / 2) ? e.luego : e.pose; // con movimiento reducido, un solo fotograma: el final
    ims.forEach((im, n) => pon(im, n ? e.otro : uno, t, n || tipo !== "reparacion" ? undefined : e.ant));
    raf = quieto ? 0 : requestAnimationFrame(cuadro);
  };
  const sprite = (im: HTMLImageElement, o: Sprite | null, t: number) => {
    im.hidden = !o; if (!o) return;
    const s = EST[o.st]!, n = quieto ? s.rm : Math.floor(Math.max(0, o.t ?? t) * s.fps / 1000), i = s.once ? Math.min(n, s.fr.length - 1) : n % s.fr.length, p = s.fr[i] as { shx?: number; lift?: number };
    const u = fotograma(COL[im.classList[0] as "a1"], o.st, i, o.ant);
    if (im.getAttribute("src") !== u) im.src = u;
    im.style.translate = "";
    im.style.transform = `translate(${(o.x ?? 0) + (quieto ? 0 : (p.shx ?? 0) * 3)}px,${-((o.y ?? 0) + (quieto ? 0 : (p.lift ?? 0) * 3))}px) rotate(${o.rot ?? 0}deg) scaleX(${o.flip ? -1 : 1})`;
  };
  /** Pinta la sobrecarga: etapa `e` en su instante `t` (mismos tiempos y recorridos que el boceto). Las x son relativas al sitio de cada sprite. */
  function pintaSobre(e: number, t: number) {
    const [cam, c1, c2, bang, rayo] = extra as [HTMLElement, HTMLImageElement, HTMLImageElement, HTMLElement, HTMLElement], vx = ims[0]!.offsetLeft;
    let vic: Sprite, tes: Estado = "asombro", p1: Sprite | null = null, p2: Sprite | null = null, cx: number | null = null, humo = false, zas = false, salta = false;
    if (e === 1) {
      salta = t >= 350 && t < 2100; zas = t >= 700 && t < 2100; tes = t < 700 ? "idle" : zas ? "scared" : "asombro";
      if (t < 700) vic = { st: "press", flip: true }; // toca la pieza
      else if (zas) vic = { st: "electro", t: t - 700, ant: "hot" }; // rayos, esqueleto un instante y la antena de punta
      else { const u = k01(t, 2300, 2600); vic = { st: "tostado", x: 4 * u, y: -6 * u, rot: 90 * u, ant: "pop" }; humo = true; } // tiznado, cae de espaldas y se queda humeando
    } else if (e === 2) {
      const u1 = k01(t, 0, 1300), u2 = k01(t, 1300, 1700), u3 = k01(t, 1800, 3400), dx = -(vx + 200) * u3, sale = t >= 1800, anda = u1 < 1 || sale ? "walk" : "idle";
      cx = -160 + (vx - 52 + 160) * u1 + dx;
      p1 = { st: anda, x: cx, flip: sale }; p2 = { st: anda, t: t + 160, x: cx + 108, flip: sale };
      vic = { st: "tostado", x: 4 + dx, y: -6 + 15 * u2, rot: 90, ant: "pop" }; humo = t < 1000; // 15 px: queda apoyado en la camilla
    } else { tes = t < 1100 ? "asombro" : "idle"; vic = { st: t < 1500 ? "fall" : "idle", y: quieto ? 0 : 100 * (1 - k01(t, 0, 600)) }; } // el reemplazo cae del techo
    sprite(ims[0]!, vic, t); sprite(ims[1]!, { st: tes }, t); sprite(c1, p1, t); sprite(c2, p2, t);
    cam.hidden = cx === null; if (cx !== null) cam.style.transform = `translateX(${cx + 22}px)`;
    bang.hidden = e !== 2; rayo.hidden = !zas;
    capa.className = `${base} on sobre chispa ${e === 2 || (e === 3 && t < 200) ? "fundida" : ""} ${humo ? "humea" : ""} ${salta ? "" : "sinchispa"}`;
  }
  const sobre = (ahora: number) => {
    const { e, t } = etapaSobrecarga(Math.max(0, ahora - desde), corte);
    if (!e) { const p = pendiente; cortar(); if (p) lanza(p); return; } // llegó el reemplazo: ahora sí, el accidente que esperaba
    pintaSobre(e, quieto ? CLAVE[e]! : t);
    if (quieto) tmo = window.setTimeout(() => sobre(performance.now()), 300); else raf = requestAnimationFrame(sobre); // quieto: solo cambia al pasar de etapa
  };
  function cortar() {
    cancelAnimationFrame(raf); clearTimeout(tmo); raf = tmo = 0; pendiente = null;
    capa.className = clases();
    extra.forEach((x) => { x.hidden = true; });
    ims.forEach((im, n) => { im.hidden = false; im.style.transform = ""; pon(im, pose(n), 0); });
  }
  /** Los que entran caminan unos 0,9 s (el recorrido lo hace el CSS) y quedan en su pose. */
  function camina(quienes: number[]) {
    const t0 = performance.now(), n = ++paso;
    const f = (a: number) => {
      if (n !== paso || capa.classList.contains("on")) return;
      const t = Math.max(0, a - t0), fin = t > 900; // la marca de rAF puede ser anterior a t0
      quienes.forEach((k) => pon(ims[k]!, fin ? pose(k) : "walk", t));
      if (!fin) requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  }
  /** La bombilla cuelga justo bajo el enunciado. */
  const cuelga = () => {
    const lam = capa.querySelector<HTMLElement>(".lampara"), obj = bahia.querySelector(".objetivo");
    if (lam && obj) lam.style.setProperty("--techo", `${Math.max(0, Math.round(obj.getBoundingClientRect().bottom - bahia.getBoundingClientRect().top))}px`);
  };
  function lanza(motivo: string) {
    const k = decidir(tabla, motivo, ultimo, capa.classList.contains("on"));
    if (!k) return;
    const e = ESCENAS[k];
    cuelga();
    if (e.pieza) capa.querySelector(".pieza>b")!.innerHTML = PIEZA[PROP_DE[motivo] ?? "multimetro"];
    const d = (desde = performance.now());
    ultimo = k;
    cancelAnimationFrame(raf);
    if (k === "sobrecarga") { corte = cortada ? 0 : null; return sobre(d); }
    capa.className = `${clases()} on ${e.luz ?? ""} ${e.humo ? "humea" : ""} ${e.pieza ?? ""} ${e.puerta ?? ""} ${k === "celebra" ? "gana" : ""}`;
    cuadro(d);
    if (quieto) window.setTimeout(() => { if (desde === d) cortar(); }, e.ms); // sin bucle de fotogramas: se quita solo igual
  }
  const toque = () => { if (!enSobre() && (raf || capa.classList.contains("on"))) cortar(); }; // la sobrecarga no se corta tocando: espera a que baje el voltaje
  document.addEventListener("pointerdown", toque, true);
  cortar();
  if (prueba) requestAnimationFrame(cuelga); // la lámpara se ve desde el principio; el enunciado se escribe justo después de montar
  return {
    accidente(motivo) {
      if (motivo === "corte") { cortada = true; if (enSobre()) corte ??= performance.now() - desde; return; }
      const k = ACCIDENTES[tabla]?.[motivo], otra = k === "sobrecarga";
      if (enSobre()) { // una electrocución por sobrecarga; lo demás espera al reemplazo (marcaPista y mesa.fallo del mismo instante no cuentan dos veces)
        if (k && (!otra || corte !== null)) { pendiente = motivo; if (otra) cortada = false; }
        return;
      }
      if (otra) cortada = false;
      lanza(motivo);
    },
    cortar,
    estado(e) {
      const clave = JSON.stringify(e);
      if (clave === visto) return;
      const antes = es;
      visto = clave; es = e;
      for (let n = ims.length; n < Math.min(3, e.letras.length); n++) { // el de C solo sale en los niveles de 3 pulsadores
        const im = document.createElement("img"); im.className = `a${n + 1}`; im.alt = ""; capa.append(im); ims = [...ims, im];
      }
      ims.forEach((im, n) => {
        let et = capa.querySelector<HTMLElement>(`b.a${n + 1}`);
        if (!et) { et = document.createElement("b"); et.className = `a${n + 1} et`; et.style.setProperty("--c", COL[`a${n + 1}` as "a1"]); et.textContent = e.letras[n] ?? ""; capa.append(et); }
        for (const x of [im, et]) { x.classList.toggle("pulsa", !!e.pulsados[n]); x.classList.toggle("fuera", !presente(n)); }
      });
      for (const [c, si] of [["abre", e.abre], ["espacio", e.espacio], ["fija", e.fija]] as const) capa.classList.toggle(c, si);
      if (capa.classList.contains("on")) return; // hay una comedia en curso: las poses vuelven al cortarla
      ims.forEach((im, n) => pon(im, pose(n), 0));
      const entran = antes ? ims.flatMap((_, n) => (presente(n) && !(antes.presentes || antes.pulsados[n]) ? [n] : [])) : [];
      if (entran.length && !quieto) camina(entran);
    },
    quitar() { cortar(); document.removeEventListener("pointerdown", toque, true); capa.remove(); },
  };
}
