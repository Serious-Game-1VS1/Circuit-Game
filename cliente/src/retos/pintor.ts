/**
 * Pantalla aparte para pintar una resistencia (cifra · cifra · ceros + banda dorada) con la tabla de colores. Devuelve los ohmios.
 * No avisa si el valor es bueno o malo: eso lo dice el árbitro al probar. La lógica pura (EstadoPintor) se prueba en test/pintor.test.ts.
 */
import { aislar, type Bandas, creaTabla, dibujaResis, DEFS, pintaFranja, valor } from "./dibujo";

export interface EstadoPintor { b: Bandas; sel: number }
export const nuevoPintor = (): EstadoPintor => ({ b: [null, null, null], sel: 0 });
/** Pinta la franja elegida con el color n (0-9) y pasa a la siguiente vacía. */
export function pintaColor(e: EstadoPintor, n: number): void { if (n >= 0 && n <= 9) e.sel = pintaFranja(e.b, e.sel, n); }
export const elegirFranja = (e: EstadoPintor, k: number): void => { if (k >= 0 && k <= 2) e.sel = k; };
export const completa = (e: EstadoPintor) => !e.b.includes(null);
/** Ohmios pintados, o null si falta alguna franja. */
export const ohmPintado = (e: EstadoPintor): number | null => (completa(e) ? valor(e.b) : null);

export interface OpcionesPintor {
  /** Enunciado de la caja de arriba (sin la respuesta). */
  texto: string;
  /** Pulsó «Ponerla»: ohmios y las 3 cifras (índices de color). */
  alPoner(ohm: number, bandas: number[]): void;
  alCancelar?(): void;
  /** Franjas con las que abre (p. ej. lo último que pintó el jugador). */
  bandas?: Bandas;
  /** Pasos de la cuenta, sin el valor: con ellos sale el botón PISTA, que muestra uno más en cada toque. */
  pistas?: string[];
}

const CSS = `.pintor{position:absolute;inset:0;z-index:30;background:#16302b;display:flex;flex-direction:column;gap:10px;padding:14px;overflow-y:auto;font:700 13px monospace;color:#f2ecdd;image-rendering:pixelated}
.pintor .caja{background:#10142a;border:4px solid #2d3866;padding:8px 10px;font-weight:400;line-height:1.4;color:#dfe6ff;white-space:pre-line}
.pintor svg[viewBox]{width:100%;flex:none;shape-rendering:crispEdges;touch-action:manipulation}.pintor svg [data-b]{cursor:pointer}
.pintor .tabla{display:grid;grid-auto-flow:column;grid-template-columns:1fr 1fr;grid-template-rows:repeat(5,44px);gap:4px}
.pintor .tabla button{display:flex;align-items:center;gap:6px;min-height:44px;padding:0 7px;background:#10142a;border:3px solid #2d3866;color:#f2ecdd;font:inherit;cursor:pointer}
.pintor .tabla i{flex:none;width:18px;height:18px;border:2px solid #fff6}.pintor .tabla span{margin-left:auto;white-space:nowrap}
.pintor .tabla em{font-style:normal;font-weight:400;opacity:.45;display:inline-block;min-width:44px;text-align:right}.pintor .tabla.mult b{opacity:.45;font-weight:400}.pintor .tabla.mult em{opacity:1;font-weight:700}
.pintor .fila{display:flex;gap:10px;margin-top:auto}.pintor .fila button{flex:1;min-height:48px;background:#2d3866;border:4px solid #05070f;color:#f2ecdd;font:inherit;cursor:pointer}
.pintor .fila button.ok{background:#2f9e4f}.pintor .fila button:disabled{opacity:.4;cursor:default}`;

/** Abre la pantalla de pintura dentro de `raiz` (posición relativa o absoluta). `cerrar()` la quita; Cancelar y Ponerla también. */
export function abrirPintor(raiz: HTMLElement, o: OpcionesPintor): { cerrar(): void } {
  const e = nuevoPintor(), el = document.createElement("div");
  if (o.bandas) e.b = o.bandas.slice();
  el.className = "pintor"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Pintar la resistencia");
  el.innerHTML = `<style>${CSS}</style>${DEFS}<div class="caja"></div><svg viewBox="0 0 328 110" aria-label="Resistencia sin color para pintar"></svg><div class="tabla" aria-label="Tabla de colores: cifra y multiplicador"></div><div class="fila"><button type="button" data-c>Cancelar</button>${o.pistas?.length ? `<button type="button" data-pista>Pista</button>` : ""}<button type="button" class="ok" data-p disabled>Ponerla</button></div>`;
  const caja = el.querySelector(".caja") as HTMLElement;
  caja.textContent = o.texto;
  let dadas = 0;
  const pista = el.querySelector<HTMLButtonElement>("[data-pista]");
  if (pista) pista.onclick = () => { // un paso más de la cuenta cada vez; el valor lo saca el jugador
    dadas = Math.min(dadas + 1, o.pistas!.length);
    caja.textContent = [o.texto, ...o.pistas!.slice(0, dadas)].join("\n");
    pista.disabled = dadas >= o.pistas!.length;
  };
  const svg = el.querySelector<SVGSVGElement>("svg[viewBox]")!, tabla = el.querySelector(".tabla")!, poner = el.querySelector<HTMLButtonElement>("[data-p]")!;
  const pinta = () => { svg.innerHTML = dibujaResis(e.b, e.sel, ""); tabla.classList.toggle("mult", e.sel === 2); poner.disabled = !completa(e); };
  const cerrar = () => el.remove();
  creaTabla(tabla, (n) => { pintaColor(e, n); pinta(); });
  svg.addEventListener("click", (ev) => { const k = (ev.target as SVGElement).dataset?.b; if (k !== undefined) { elegirFranja(e, +k); pinta(); } });
  el.querySelector<HTMLElement>("[data-c]")!.onclick = () => { cerrar(); o.alCancelar?.(); };
  poner.onclick = () => { const ohm = ohmPintado(e); if (ohm === null) return; cerrar(); o.alPoner(ohm, e.b as number[]); };
  // el click que sigue al toque que la abrió caería sobre «Cancelar»: la pantalla no atiende toques hasta que pase
  el.style.pointerEvents = "none"; setTimeout(() => { el.style.pointerEvents = ""; }, 300);
  aislar(el); pinta(); raiz.append(el);
  return { cerrar };
}
