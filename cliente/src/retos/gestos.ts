/**
 * Gestos táctiles de Reparación (Novato y Técnico). Regla: TOQUE = actuar (poner, girar, pintar); ARRASTRE = mover (llevar al hueco, sacar del hueco).
 * Un dedo nunca se queda quieto: lo que se mueve menos de TOQUE_PX sigue siendo un toque. La lógica pura se prueba en test/gestos.test.ts.
 */
/** El margen de toque de Chrome es 15 px: por debajo de esto no hay arrastre. */
export const TOQUE_PX = 16;
/** Una pieza puesta se quita al soltarla a más de esto de donde se agarró; más cerca, vuelve a su sitio. */
export const QUITA_PX = 40;
/** La sombra va por encima del dedo (reparacion.css: .fantasma.alto, 54 px de alto y translate -130 %): su centro, que es donde cae la pieza. */
export const SUBE_PX = 43;
export const esToque = (dx: number, dy: number) => Math.hypot(dx, dy) < TOQUE_PX;
export type Caja = readonly [x: number, y: number, w: number, h: number];
/** El punto (viewBox) cae en el hueco o en su margen. */
export const aTiro = (p: { x: number; y: number }, [x, y, w, h]: Caja) => p.x > x - 20 && p.x < x + w + 20 && p.y > y - 24 && p.y < y + h + 24;
/** Qué hace una pieza puesta al soltar: toque = actuar, arrastre largo = quitar, arrastre corto = nada (vuelve a su sitio). */
export const alSoltarPieza = (arrastro: boolean, dx: number, dy: number): "toca" | "quita" | "nada" => !arrastro ? "toca" : Math.hypot(dx, dy) > QUITA_PX ? "quita" : "nada";

type Pt = { clientX: number; clientY: number };
function sombraDe(raiz: HTMLElement, dibujo: Element) {
  const s = dibujo.cloneNode(true) as SVGSVGElement;
  s.setAttribute("class", "fantasma alto"); (raiz.closest(".retos") ?? raiz).append(s);
  return s;
}
const mueve = (s: SVGSVGElement, ev: Pt) => { s.style.left = `${ev.clientX}px`; s.style.top = `${ev.clientY}px`; };
const enSvg = (svg: SVGSVGElement, ev: Pt) => new DOMPoint(ev.clientX, ev.clientY - SUBE_PX).matrixTransform(svg.getScreenCTM()!.inverse());

/** Botón de la bandeja: un toque (o soltar sobre el propio botón) pone la pieza; arrastrada, entra si su sombra cae en el hueco activo, que se enciende al tenerla a tiro. */
export function botonBandeja(b: HTMLButtonElement, o: { raiz: HTMLElement; svg: SVGSVGElement; caja(): Caja | null; colocar(): void; rechazo(): void }) {
  let ini: [number, number] | null = null, s: SVGSVGElement | null = null;
  const tiro = (on: boolean) => o.svg.querySelector("rect.hueco")?.classList.toggle("tiro", on);
  const fin = () => { ini = null; s?.remove(); s = null; tiro(false); };
  b.onpointerdown = (ev) => { ini = [ev.clientX, ev.clientY]; b.setPointerCapture(ev.pointerId); };
  b.onpointermove = (ev) => {
    if (!ini || (!s && esToque(ev.clientX - ini[0], ev.clientY - ini[1]))) return;
    s ??= sombraDe(o.raiz, b.querySelector("svg")!);
    mueve(s, ev); const c = o.caja(); tiro(!!c && aTiro(enSvg(o.svg, ev), c));
  };
  b.onpointerup = (ev) => { // sin esperar al click: tras un arrastre táctil a veces no llega
    if (!ini) return;
    const arrastro = !!s, r = b.getBoundingClientRect(), c = o.caja(); fin();
    if (!arrastro || (ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom)) return o.colocar();
    if (!c) return;
    if (aTiro(enSvg(o.svg, ev), c)) o.colocar(); else o.rechazo();
  };
  b.onpointercancel = b.onlostpointercapture = fin;
}

/** Pieza puesta (llamar en su pointerdown): al arrastrarla se atenúa y su sombra sigue al dedo. Un gesto cancelado por el sistema solo limpia. */
export function gestoPieza(ev: PointerEvent, o: { raiz: HTMLElement; pieza: SVGElement | null; /** Dibujo para la sombra; null si la pieza no se puede sacar. */ dibujo: Element | null; alTocar(): void; alQuitar(): void }) {
  const x0 = ev.clientX, y0 = ev.clientY; let arrastro = false, s: SVGSVGElement | null = null;
  const mv = (m: PointerEvent) => {
    if (!arrastro && esToque(m.clientX - x0, m.clientY - y0)) return;
    if (!arrastro && o.dibujo) { s = sombraDe(o.raiz, o.dibujo); if (o.pieza) o.pieza.style.opacity = ".35"; }
    arrastro = true; if (s) mueve(s, m);
  };
  const fin = (u: PointerEvent) => {
    removeEventListener("pointermove", mv); removeEventListener("pointerup", fin); removeEventListener("pointercancel", fin);
    s?.remove(); if (o.pieza) o.pieza.style.opacity = "";
    if (u.type !== "pointerup") return;
    const que = alSoltarPieza(arrastro, u.clientX - x0, u.clientY - y0);
    if (que === "toca") o.alTocar(); else if (que === "quita") o.alQuitar();
  };
  addEventListener("pointermove", mv); addEventListener("pointerup", fin); addEventListener("pointercancel", fin);
}
