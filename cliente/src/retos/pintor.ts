/**
 * Pantalla aparte para pintar una resistencia (cifra · cifra · ceros + banda dorada) con la tabla de colores. Devuelve los ohmios.
 * No avisa si el valor es bueno o malo: eso lo dice el árbitro al probar. La lógica pura (EstadoPintor) se prueba en test/pintor.test.ts.
 */
import { aislar, type Bandas, COLORES, creaTabla, dibujaResis, DEFS, pintaFranja, valor, VISTA_RESIS } from "./dibujo";
import { elegirPista, RONDA0 } from "./marco";
import { manoEn } from "./resultado";

export interface EstadoPintor { b: Bandas; sel: number }
export const nuevoPintor = (): EstadoPintor => ({ b: [null, null, null], sel: 0 });
/** Pinta la franja elegida con el color n (0-9) y pasa a la siguiente vacía. */
export function pintaColor(e: EstadoPintor, n: number): void { if (n >= 0 && n <= 9) e.sel = pintaFranja(e.b, e.sel, n); }
export const elegirFranja = (e: EstadoPintor, k: number): void => { if (k >= 0 && k <= 2) e.sel = k; };
export const completa = (e: EstadoPintor) => !e.b.includes(null);
/** Ohmios pintados, o null si falta alguna franja. */
export const ohmPintado = (e: EstadoPintor): number | null => (completa(e) ? valor(e.b) : null);

/** Tras la última pista (del nivel o del pintor): se avisa antes de volver a la primera (sin aviso parecía una pista nueva). */
export const SIN_MAS = "Ya no hay más pistas. Si tocas otra vez, vuelven desde la primera.";
/** Pista del pintor según el momento: sin franjas pintadas, los pasos de la cuenta uno a uno; con alguna, primero cómo pasar el número a colores. */
export function pistaPintor(e: EstadoPintor, pasos: readonly string[], antes = RONDA0) {
  const cuenta = pasos.length > 1 ? pasos.slice(0, -1) : pasos;
  return elegirPista(antes, e.b.some((c) => c !== null) ? pasos.at(-1)! : "", (n) => cuenta[n - 1] ?? SIN_MAS);
}

export interface OpcionesPintor {
  /** Enunciado de la caja de arriba (sin la respuesta). */
  texto: string;
  /** Pulsó «Pintar»: ohmios y las 3 cifras (índices de color). */
  alPoner(ohm: number, bandas: number[]): void;
  alCancelar?(): void;
  /** Franjas con las que abre (p. ej. lo último que pintó el jugador). */
  bandas?: Bandas;
  /** Primera vez: la mano enseña a tocar un color (sin señalar ninguno) y, con las tres franjas, «Pintar». */
  mano?: boolean;
  /** Pasos de la cuenta, sin el valor (el último: de número a colores): con ellos sale el botón PISTA, que muestra uno por toque (`pistaPintor`). */
  pistas?: string[];
}

/* Hoja inferior (boceto del usuario, 18-dic): mide lo que su contenido y va pegada abajo; lo que sobra es de la escena (reparacion.ts baja el hangar hasta aquí). Pestañas de franja + rejilla 5×2. Todo ≥44 px */
const CSS = `.pintor{position:absolute;left:0;right:0;bottom:0;max-height:100%;z-index:30;border-top:3px solid #05070f;box-shadow:0 -3px 0 #4a5580;background:#16302b;display:flex;flex-direction:column;gap:4px;padding:6px 12px;overflow-y:auto;touch-action:pan-y;font:400 14px var(--titulo,monospace);color:#f2ecdd;image-rendering:pixelated}
.pintor button,.pintor i{border-radius:0!important}.pintor svg text{font-family:var(--cifras,monospace)}
.pintor .caja{background:#10142a;border:3px solid #2d3866;box-shadow:4px 4px #05070f;border-radius:0;padding:6px 10px;flex:none;max-height:96px;overflow-y:auto;font:400 15px/1.3 var(--titulo,monospace);color:#dfe6ff;white-space:pre-line}
.pintor .cab{display:contents}
.pintor svg[viewBox]{width:100%;max-width:340px;height:56px;margin:0 auto;flex:none;shape-rendering:crispEdges;touch-action:pan-y}.pintor svg [data-b]{cursor:pointer}
.pintor .tabs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;flex:none}
.pintor .tabs button{display:flex;align-items:center;gap:6px;min-width:0;min-height:48px;padding:0 6px;background:#10142a;border:4px solid #2d3866;color:#f2ecdd;font:inherit;text-align:left;cursor:pointer}
.pintor .tabs button.on{border-color:var(--aviso,#e6b04b);background:#1b2350}
.pintor .tabs i{flex:none;width:24px;height:24px;border:3px solid #fff6}.pintor .tabs span{display:flex;flex-direction:column;line-height:1.15;min-width:0}
.pintor .tabs small{font-size:11px;color:#a6aec9}.pintor .tabs b{font-size:12px;white-space:nowrap}
/* rejilla 5×2: casilla = muestra + nombre + cifra y multiplicador (el que toca la franja de ceros va en negrita, .mult) */
.pintor .tabla{flex:none;display:grid;grid-template-columns:repeat(5,minmax(0,1fr));grid-template-rows:repeat(2,clamp(64px,10vh,92px));grid-auto-flow:row;gap:4px;touch-action:pan-y}
.pintor .tabla button{display:flex;flex-direction:column;align-items:stretch;justify-content:center;gap:2px;min-width:0;min-height:0;padding:2px;background:#10142a;border:3px solid #2d3866;color:#f2ecdd;font:inherit;font-size:11px;line-height:1.1;text-align:center;cursor:pointer}
.pintor .tabla button.on{border-color:var(--aviso,#e6b04b)}
.pintor .tabla i{flex:1;width:auto;min-height:24px;border:2px solid #fff6;font-size:0}.pintor .tabla span{display:flex;justify-content:center;align-items:baseline;gap:3px;margin:0;padding:0;white-space:nowrap}
.pintor .tabla b{font-size:14px}.pintor .tabla b,.pintor .tabla em,.pintor .caja .n{font-family:var(--cifras,monospace)}.pintor .tabla em{font-style:normal;font-weight:400;opacity:.45;font-size:10px;letter-spacing:-.5px;min-width:0;margin:0}.pintor .tabla.mult b{opacity:.45;font-weight:400}.pintor .tabla.mult em{opacity:1;font-weight:700}
/* la pista mide lo que su texto; sin pista no ocupa nada (sin display:none: role=status tiene que seguir ahí para que se anuncie) */
.pintor .nota{flex:none;display:flex;gap:6px;align-items:center;background:#10142a;font-size:13px;line-height:1.3}
.pintor .nota:not(.hay){margin-top:-4px}.pintor .nota.hay{padding:2px 4px 2px 8px;border:3px solid var(--aviso,#e6b04b);box-shadow:4px 4px #05070f}
.pintor .nota b{color:var(--aviso,#e6b04b);margin-right:4px}.pintor .nota>span{flex:1;min-width:0;margin:auto 0}
.pintor .nota button{flex:none;width:48px;height:44px;padding:0;background:#2d3866;border:2px solid #05070f;color:#f2ecdd;font:inherit;font-size:12px;cursor:pointer}
.pintor .fila{display:flex;gap:10px;flex:none;position:sticky;bottom:0;z-index:2;background:#16302b;box-shadow:0 -4px #16302b}.pintor .fila button{flex:1;min-height:52px;margin:0;background:#2d3866;border:4px solid #05070f;color:#f2ecdd;font:inherit;font-size:16px;cursor:pointer}
.pintor .fila button.ok{flex:1.7;background:var(--bien,#79c28d);color:#10142a;font-size:21px;font-weight:700}.pintor .fila button:disabled{opacity:.4;cursor:default}
/* PANTALLA BAJA (BOCETO-PINTOR-PANTALLA-BAJA, opción B; hasta 760 px para que quepa debajo de la escena): enunciado y resistencia en una fila, casillas de 50 a 62 con la cifra (o el ×10, ×1 k… en «ceros»)
   dentro de la muestra, y */
@media (max-height:760px){.pintor{padding:4px 10px}
.pintor .cab{display:flex;flex:none;gap:6px;align-items:stretch}.pintor .caja{flex:1;min-width:0;padding:4px 8px;font-size:13px;line-height:1.25}
.pintor svg[viewBox]{width:104px;height:48px;margin:0;align-self:center}
.pintor .tabs button{min-height:44px;border-width:3px}
.pintor .tabla{grid-template-rows:repeat(2,clamp(50px,8.5vh,62px))}.pintor .tabla button{gap:1px}.pintor .tabla span{display:none}
.pintor .tabla i{flex:1;height:auto;min-height:16px;display:flex;align-items:center;justify-content:center;font:700 14px var(--cifras,monospace);color:#fff;text-shadow:1px 0 #000,-1px 0 #000,0 1px #000,0 -1px #000}
.pintor .tabla.mult i{font-size:11px;letter-spacing:-.5px}
.pintor .fila button{min-height:46px;border-width:3px}}`;

/** Abre la pantalla de pintura dentro de `raiz` (posición relativa o absoluta). `cerrar()` la quita; Cancelar y Pintar también. */
export function abrirPintor(raiz: HTMLElement, o: OpcionesPintor): { cerrar(): void } {
  const e = nuevoPintor(), el = document.createElement("div");
  if (o.bandas) e.b = o.bandas.slice();
  el.className = "pintor"; el.setAttribute("role", "dialog"); el.setAttribute("aria-label", "Pintar la resistencia");
  const FR = ["1.ª cifra", "2.ª cifra", "ceros"];
  el.innerHTML = `<style>${CSS}</style>${DEFS}<div class="cab"><div class="caja"></div><svg viewBox="${VISTA_RESIS}" shape-rendering="crispEdges" aria-label="Resistencia sin color para pintar"></svg></div><div class="tabs">${FR.map((t, k) => `<button type="button" data-t="${k}"><i></i><span><small>${t}</small><b></b></span></button>`).join("")}</div><div class="tabla" aria-label="Tabla de colores: cifra y multiplicador"></div>${o.pistas?.length ? `<div class="nota" role="status"><span></span><button type="button" data-x hidden aria-label="Cerrar la pista">✕</button></div>` : ""}<div class="fila"><button type="button" data-c>Cancelar</button>${o.pistas?.length ? `<button type="button" data-pista>Pista</button>` : ""}<button type="button" class="ok" data-p disabled>Pintar</button></div>`;
  const caja = el.querySelector(".caja") as HTMLElement;
  // las cifras del enunciado van en --cifras: el «5» de Pixelify se leía «S» (5 V, 15 mA)
  for (const t of o.texto.split(/(\d[\d.,]*)/)) if (/^\d/.test(t)) { const n = document.createElement("span"); n.className = "n"; n.textContent = t; caja.append(n); } else caja.append(t);
  let ronda = RONDA0;
  const nota = el.querySelector<HTMLElement>(".nota"), txt = nota?.querySelector("span"), x = nota?.querySelector<HTMLElement>("[data-x]");
  const verPista = () => { // una pista por toque, bajo la tabla; el valor lo saca el jugador
    ronda = pistaPintor(e, o.pistas!, ronda);
    txt!.innerHTML = "<b>PISTA</b>"; txt!.append(ronda.texto); nota!.classList.add("hay"); x!.hidden = false;
  };
  if (nota) {
    el.querySelector<HTMLElement>("[data-pista]")!.onclick = verPista;
    x!.onclick = () => { txt!.textContent = ""; nota.classList.remove("hay"); x!.hidden = true; };
  }
  const svg = el.querySelector<SVGSVGElement>("svg[viewBox]")!, tabla = el.querySelector(".tabla")!, poner = el.querySelector<HTMLButtonElement>("[data-p]")!;
  let quitaMano = () => {};
  const guia = () => {
    if (!o.mano || !el.isConnected) return;
    quitaMano(); tabla.classList.toggle("atenuado", completa(e));
    const t = tabla as HTMLElement, w = t.clientWidth, y = t.clientHeight / 2; // barre entre las dos filas; quieta, queda en un cruce de casillas
    quitaMano = completa(e) ? manoEn(poner) : manoEn(t, [w * 0.2, y], [w * 0.6, y]);
  };
  const pinta = () => {
    svg.innerHTML = dibujaResis(e.b, e.sel, ""); tabla.classList.toggle("mult", e.sel === 2); poner.disabled = !completa(e);
    el.querySelectorAll<HTMLElement>(".tabs button").forEach((t, k) => { const c = e.b[k] ?? null; t.classList.toggle("on", k === e.sel); t.setAttribute("aria-pressed", String(k === e.sel)); t.querySelector("i")!.style.background = c === null ? "#fbf1dc" : COLORES[c]![1]; t.querySelector("b")!.textContent = c === null ? "?" : COLORES[c]![0]; });
    tabla.querySelectorAll("button").forEach((b, n) => { b.classList.toggle("on", n === e.b[e.sel]); const i = b.querySelector("i")!; i.setAttribute("aria-hidden", "true"); i.textContent = e.sel === 2 ? b.querySelector("em")!.textContent : String(n); }); // la cifra dentro de la muestra: solo se ve en pantalla baja (CSS)
    guia();
  };
  const cerrar = () => el.remove();
  creaTabla(tabla, (n) => { pintaColor(e, n); pinta(); });
  el.querySelectorAll<HTMLElement>(".tabs button").forEach((t, k) => { t.onclick = () => { elegirFranja(e, k); pinta(); }; });
  svg.addEventListener("click", (ev) => { const k = (ev.target as SVGElement).dataset?.b; if (k !== undefined) { elegirFranja(e, +k); pinta(); } });
  el.querySelector<HTMLElement>("[data-c]")!.onclick = () => { cerrar(); o.alCancelar?.(); };
  poner.onclick = () => { const ohm = ohmPintado(e); if (ohm === null) return; cerrar(); o.alPoner(ohm, e.b as number[]); };
  // el click que sigue al toque que la abrió caería sobre «Cancelar»: la pantalla no atiende toques hasta que pase
  el.style.pointerEvents = "none"; setTimeout(() => { el.style.pointerEvents = ""; }, 300);
  if (o.mano) el.querySelector("[data-c]")!.classList.add("atenuado");
  aislar(el); pinta(); raiz.append(el); guia();
  return { cerrar };
}
