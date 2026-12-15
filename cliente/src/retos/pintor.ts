/**
 * Pantalla aparte para pintar una resistencia (cifra · cifra · ceros + banda dorada) con la tabla de colores. Devuelve los ohmios.
 * No avisa si el valor es bueno o malo: eso lo dice el árbitro al probar. La lógica pura (EstadoPintor) se prueba en test/pintor.test.ts.
 */
import { aislar, type Bandas, creaTabla, dibujaResis, DEFS, pintaFranja, valor, VISTA_RESIS } from "./dibujo";
import { elegirPista, RONDA0 } from "./marco";

export interface EstadoPintor { b: Bandas; sel: number }
export const nuevoPintor = (): EstadoPintor => ({ b: [null, null, null], sel: 0 });
/** Pinta la franja elegida con el color n (0-9) y pasa a la siguiente vacía. */
export function pintaColor(e: EstadoPintor, n: number): void { if (n >= 0 && n <= 9) e.sel = pintaFranja(e.b, e.sel, n); }
export const elegirFranja = (e: EstadoPintor, k: number): void => { if (k >= 0 && k <= 2) e.sel = k; };
export const completa = (e: EstadoPintor) => !e.b.includes(null);
/** Ohmios pintados, o null si falta alguna franja. */
export const ohmPintado = (e: EstadoPintor): number | null => (completa(e) ? valor(e.b) : null);

/** Pista del pintor según el momento: sin franjas pintadas, los pasos de la cuenta uno a uno; con alguna, primero cómo pasar el número a colores. */
export function pistaPintor(e: EstadoPintor, pasos: readonly string[], antes = RONDA0) {
  const cuenta = pasos.length > 1 ? pasos.slice(0, -1) : pasos;
  return elegirPista(antes, e.b.some((c) => c !== null) ? pasos.at(-1)! : "", (n) => cuenta[(n - 1) % cuenta.length]!);
}

export interface OpcionesPintor {
  /** Enunciado de la caja de arriba (sin la respuesta). */
  texto: string;
  /** Pulsó «Ponerla»: ohmios y las 3 cifras (índices de color). */
  alPoner(ohm: number, bandas: number[]): void;
  alCancelar?(): void;
  /** Franjas con las que abre (p. ej. lo último que pintó el jugador). */
  bandas?: Bandas;
  /** Pasos de la cuenta, sin el valor (el último: de número a colores): con ellos sale el botón PISTA, que muestra uno por toque (`pistaPintor`). */
  pistas?: string[];
}

const CSS = `.pintor{position:absolute;inset:0;z-index:30;background:#16302b;display:flex;flex-direction:column;gap:8px;padding:10px 12px;overflow-y:auto;font:400 14px var(--titulo,monospace);color:#f2ecdd;image-rendering:pixelated}
.pintor button,.pintor i{border-radius:0!important}.pintor svg text{font-family:var(--titulo,monospace)}
.pintor .caja{background:#10142a;border:4px solid #2d3866;box-shadow:4px 4px #05070f;border-radius:0;padding:8px 10px;flex:none;max-height:80px;overflow-y:auto;font-weight:400;line-height:1.4;color:#dfe6ff;white-space:pre-line}
.pintor svg[viewBox]{width:100%;max-width:340px;max-height:84px;min-height:48px;margin:0 auto;flex:0 1 auto;shape-rendering:crispEdges;touch-action:manipulation}.pintor svg [data-b]{cursor:pointer}
/* la tabla encoge sus filas para verse entera (360×640: 10 colores sin desplazar); solo con la pista abierta se desplaza */
.pintor .tabla{flex:1 8 auto;min-height:80px;overflow-y:auto;display:grid;grid-auto-flow:column;grid-template-columns:minmax(0,1fr) minmax(0,1fr);grid-template-rows:repeat(5,minmax(28px,44px));gap:4px}
.pintor .tabla button{display:flex;align-items:center;gap:6px;min-width:0;min-height:0;padding:0 5px;gap:4px;background:#10142a;border:3px solid #2d3866;color:#f2ecdd;font:inherit;cursor:pointer}
.pintor .tabla i{flex:none;width:18px;height:18px;border:2px solid #fff6}.pintor .tabla span{margin-left:auto;padding-left:4px;white-space:nowrap}
.pintor .tabla em{font-style:normal;font-weight:400;opacity:.45;display:inline-block;min-width:44px;text-align:right;margin-left:4px;font-size:11px}.pintor .tabla.mult b{opacity:.45;font-weight:400}.pintor .tabla.mult em{opacity:1;font-weight:700}
.pintor .nota{flex:none;display:flex;gap:6px;align-items:flex-start;padding:4px 4px 4px 8px;background:#10142a;border:3px solid #ffcf5c;box-shadow:4px 4px #05070f;color:#f2ecdd;font-size:13px;line-height:1.3;max-height:76px;overflow-y:auto}
.pintor .nota b{color:#ffcf5c;margin-right:4px}.pintor .nota span{flex:1}.pintor .nota button{flex:none;min-width:32px;min-height:32px;background:#2d3866;border:2px solid #05070f;color:#f2ecdd;font:inherit;cursor:pointer}
.pintor .fila{display:flex;gap:10px;flex:none}.pintor .fila button{flex:1;min-height:48px;background:#2d3866;border:4px solid #05070f;color:#f2ecdd;font:inherit;cursor:pointer}
.pintor .fila button.ok{background:#2f9e4f}.pintor .fila button:disabled{opacity:.4;cursor:default}`;

/** Abre la pantalla de pintura dentro de `raiz` (posición relativa o absoluta). `cerrar()` la quita; Cancelar y Ponerla también. */
export function abrirPintor(raiz: HTMLElement, o: OpcionesPintor): { cerrar(): void } {
  const e = nuevoPintor(), el = document.createElement("div");
  if (o.bandas) e.b = o.bandas.slice();
  el.className = "pintor"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Pintar la resistencia");
  el.innerHTML = `<style>${CSS}</style>${DEFS}<div class="caja"></div><p class="nota" role="status" hidden><span></span><button type="button" aria-label="Cerrar la pista">✕</button></p><svg viewBox="${VISTA_RESIS}" shape-rendering="crispEdges" aria-label="Resistencia sin color para pintar"></svg><div class="tabla" aria-label="Tabla de colores: cifra y multiplicador"></div><div class="fila"><button type="button" data-c>Cancelar</button>${o.pistas?.length ? `<button type="button" data-pista>Pista</button>` : ""}<button type="button" class="ok" data-p disabled>Ponerla</button></div>`;
  const caja = el.querySelector(".caja") as HTMLElement;
  caja.textContent = o.texto;
  let ronda = RONDA0;
  const pista = el.querySelector<HTMLButtonElement>("[data-pista]"), nota = el.querySelector<HTMLElement>(".nota")!;
  nota.querySelector("button")!.onclick = () => { nota.hidden = true; };
  if (pista) pista.onclick = () => { // una pista por toque, bajo el enunciado (no lo tapa); el valor lo saca el jugador
    ronda = pistaPintor(e, o.pistas!, ronda);
    nota.querySelector("span")!.innerHTML = "<b>PISTA</b>"; nota.querySelector("span")!.append(ronda.texto);
    nota.hidden = false;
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
