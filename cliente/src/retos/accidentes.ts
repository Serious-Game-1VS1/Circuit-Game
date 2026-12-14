/**
 * Accidentes de los astronautas en la bahía (subconjunto del 14-dic de propuestas/BOCETO-ACCIDENTES-ASTRONAUTAS.html) para voltaje, placa
 * y reparación. Solo adorno: no pasa por el árbitro, no toca puntos ni relojes, nadie espera a que termine, aria-hidden y sin toques.
 * Voltaje: la lámpara del techo es el foco del banco; placa: la luz de la bahía es la cabina (un astronauta a 2×); reparación: la antena es el LED.
 */
import "./accidentes.css";
import { ESTADOS, fotograma } from "./astronautas";
import { quieto } from "./dibujo";
import { ESTADOS_ACC, type Antena } from "./posesAccidente";

export type Accidente = "chispazo" | "pot" | "quema" | "fusible" | "brilla" | "tenue" | "oscuro";
type Tipo = "voltaje" | "placa" | "reparacion";

/** motivo (de mesa.fallo, marcaPista() o marca()) → accidente, por mecánica: el mismo motivo no se ve igual en todas. */
export const ACCIDENTES: Record<Tipo, Record<string, Accidente>> = {
  // solo errores de verdad: «brilla poco», «circuito abierto», «carga» o «salida fija» también salen en pasos normales (subir la perilla desde 0, quitar el puente
  // para medir en serie, poner pilas una a una, cablear las patas del potenciómetro)
  voltaje: { fusible: "chispazo", potQ: "pot", fundido: "quema", brillante: "brilla", vAlto: "brilla" },
  placa: { corto: "chispazo", sinFusible: "chispazo", fusibleLejos: "chispazo", fusibleNormal: "fusible", fusible: "fusible", fusibleTodo: "fusible", ledQuema: "quema", resistencia: "quema",
    ledMucho: "brilla", ledPoco: "tenue", focos: "oscuro", led: "oscuro", serie: "oscuro" },
  reparacion: { quemado: "quema", brillante: "brilla", tenue: "tenue", apagado: "oscuro", qQuemado: "chispazo", tenueBase: "tenue" },
};

type Estado = keyof typeof ESTADOS | keyof typeof ESTADOS_ACC;
/** Cómo se ve: pose del que está bajo la luz (y la de después), la del compañero, la luz de la bahía, humo, antena (reparación) y duración. */
// chispazo y quema: a 6-12 V no hay descarga: la chispa y el humo salen de la PIEZA que falla (PROP_DE) y los astronautas solo se asustan, sin tizne ni humo encima
export const ESCENAS: Record<Accidente, { pose: Estado; luego?: Estado; otro: Estado; luz?: "brilla" | "tenue" | "oscuro" | "fundida"; humo?: true; pieza?: "chispa" | "pot"; ant: Antena; ms: number }> = {
  chispazo: { pose: "scared", otro: "scared", humo: true, pieza: "chispa", ant: "off", ms: 4000 },
  pot: { pose: "abanica", otro: "scared", humo: true, pieza: "pot", ant: "off", ms: 4000 }, // el potenciómetro quemado humea (sin chispa) y un astronauta abanica
  quema: { pose: "scared", otro: "scared", luz: "fundida", humo: true, pieza: "chispa", ant: "off", ms: 4000 },
  fusible: { pose: "oscuro", otro: "oscuro", luz: "oscuro", humo: true, ant: "off", ms: 4000 },
  brilla: { pose: "deslumbra", otro: "deslumbra", luz: "brilla", ant: "hot", ms: 3500 },
  tenue: { pose: "entrecierra", otro: "entrecierra", luz: "tenue", ant: "dim", ms: 3500 },
  oscuro: { pose: "oscuro", otro: "oscuro", luz: "oscuro", ant: "off", ms: 3500 },
};
/** Los que siguen en pantalla mientras el alumno gira la perilla: no se repiten hasta que cambie a otro accidente. */
const CONTINUOS: ReadonlySet<Accidente> = new Set(["brilla", "tenue", "oscuro"]);

/** ¿Hay que lanzar este motivo? null = no tiene accidente o es el mismo que ya se ve (o se vio, si es continuo). */
export function decidir(tipo: string, motivo: string, ultimo: Accidente | null, enCurso: boolean): Accidente | null {
  const k = ACCIDENTES[tipo as Tipo]?.[motivo];
  return !k || (k === ultimo && (enCurso || CONTINUOS.has(k))) ? null : k;
}

const EST: Record<string, { fps: number; rm: number; fr: readonly unknown[] }> = ESTADOS;
const COL = { a1: "#6cc8ff", a2: "#e78bd0" } as const; // los de A y B en la compuerta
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
  /** Un motivo nuevo (fallo contado o aviso en vivo): lanza su accidente si lo tiene. */
  accidente(motivo: string): void;
  /** Corta el accidente en curso (el siguiente toque) y vuelve a la pose de reposo. */
  cortar(): void;
  /** Saca a la tripulación de la bahía (cambio de nivel). */
  quitar(): void;
}

/** Monta los astronautas en la bahía; null si la mecánica no tiene accidentes aquí (la compuerta lleva los suyos). */
export function tripulacion(bahia: HTMLElement, tipo: string): Tripulacion | null {
  if (!(tipo in ACCIDENTES)) return null;
  const capa = document.createElement("div"), base = `tripu tripu-${tipo}`;
  capa.className = base; capa.setAttribute("aria-hidden", "true");
  capa.innerHTML = `<i class="sombra"></i>${tipo === "voltaje" ? `<span class="lampara"><i></i><b></b><em></em></span>` : ""}`
    + `<img class="a1" alt="">${tipo === "placa" ? "" : `<img class="a2" alt="">`}<span class="pieza"><b></b><i>${CHISPA}</i></span><span class="humo">${HUMO}</span>`;
  bahia.append(capa);
  const ims = [...capa.querySelectorAll("img")];
  let ultimo: Accidente | null = null, desde = 0, raf = 0;

  const pon = (im: HTMLImageElement, st: Estado, t: number, ant?: Antena) => {
    const s = EST[st]!, i = quieto ? s.rm : Math.floor(t * s.fps / 1000) % s.fr.length, u = fotograma(COL[im.className as "a1"], st, i, ant);
    if (im.getAttribute("src") !== u) im.src = u;
    im.style.translate = quieto ? "" : `${((s.fr[i] as { shx?: number }).shx ?? 0) * im.clientWidth / 15}px 0`;
  };
  const cuadro = (ahora: number) => {
    const e = ESCENAS[ultimo!], t = Math.max(0, ahora - desde); // la marca de rAF puede ser anterior a performance.now() del lanzamiento
    if (t >= e.ms) return cortar();
    const uno = e.luego && (quieto || t > e.ms / 2) ? e.luego : e.pose; // con movimiento reducido, un solo fotograma: el final
    ims.forEach((im, n) => pon(im, n ? e.otro : uno, t, n || tipo !== "reparacion" ? undefined : e.ant));
    raf = quieto ? 0 : requestAnimationFrame(cuadro);
  };
  function cortar() {
    cancelAnimationFrame(raf); raf = 0;
    capa.className = base;
    ims.forEach((im) => pon(im, "idle", 0));
  }
  const toque = () => { if (raf || capa.classList.contains("on")) cortar(); };
  document.addEventListener("pointerdown", toque, true);
  cortar();
  return {
    accidente(motivo) {
      const k = decidir(tipo, motivo, ultimo, capa.classList.contains("on"));
      if (!k) return;
      const e = ESCENAS[k];
      const lam = capa.querySelector<HTMLElement>(".lampara"), obj = bahia.querySelector(".objetivo");
      if (lam && obj) lam.style.setProperty("--techo", `${Math.max(0, Math.round(obj.getBoundingClientRect().bottom - bahia.getBoundingClientRect().top))}px`); // la bombilla cuelga justo bajo el enunciado
      if (e.pieza) capa.querySelector(".pieza>b")!.innerHTML = PIEZA[PROP_DE[motivo] ?? "multimetro"];
      const d = (desde = performance.now());
      ultimo = k;
      capa.className = `${base} on ${e.luz ?? ""} ${e.humo ? "humea" : ""} ${e.pieza ?? ""}`;
      cancelAnimationFrame(raf);
      cuadro(d);
      if (quieto) window.setTimeout(() => { if (desde === d) cortar(); }, e.ms); // sin bucle de fotogramas: se quita solo igual
    },
    cortar,
    quitar() { cortar(); document.removeEventListener("pointerdown", toque, true); capa.remove(); },
  };
}
