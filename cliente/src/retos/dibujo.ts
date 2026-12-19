/**
 * Piezas comunes de las pantallas de la partida: dibujo SVG, resistencias y tabla de colores, y el gavetero (los cajones se abren
 * deslizando hacia arriba o tocando; la pieza se toca o se arrastra). Lo que decide si algo está bien vive en engine/ejercicios.ts.
 */
import type { Verdict } from "../../../spike/src/protocol";
import { CSS } from "../paleta";

const AMBAR = CSS.ambar;

/** Placa: ¿hay que mandar ya un CHECK correcto? Sí si al nivel le queda menos que lo que dura su animación (cota: 0,35 s por cuadro y 1,3 s al final) más 3 s de red. */
export const adelantarCheck = (quedaMs: number, rs: readonly ({ cuadros: readonly unknown[] } | null)[]) =>
  quedaMs < rs.reduce((s, r) => s + (r ? r.cuadros.length * 350 + 1300 : 0), 0) + 3000;

/** Lo que una pantalla le pide a la partida. */
export interface Mesa {
  /** Manda la jugada al árbitro en cuanto no haya espera. */
  probar(jugada: string): void;
  /** Segundos de castigo que quedan. */
  espera(): number;
  sonar(que: "pieza" | "rechazo"): void;
  /** Cartel del marco: "bien" e "info" se van solos; "fallo" (por defecto) queda hasta tocarlo y no tapa la META. */
  cartel(titulo: string, detalle: string, tipo?: "bien" | "info" | "fallo"): void;
  /** Quita el cartel de fallo que siga a la vista (el jugador ya actuó). */
  quitarFallo(): void;
  /** Hay un diagnóstico nuevo (`Vista.diagnostico`): el botón PISTA avisa con el punto rojo y al tocarlo lo muestra. */
  pistaNueva(): void;
  /** Cierra el aviso de PISTAS (abierto, el reto no corre): la compuerta lo cierra al empezar la prueba. */
  cerrarPistas?(): void;
  /** Quita el cartel que se va solo ("bien"/"info") si sigue a la vista; los fijos se quedan. */
  quitarAviso?(): void;
  /**
   * El jugador acaba de ver un aviso rojo de error que no pasó por el árbitro: cuenta 1 fallo (`quema`: además, una pieza quemada).
   * Lo que cuenta, en todas las mecánicas: cada aviso rojo de error de electrónica o de procedimiento; no los de manejo (portapilas lleno…).
   */
  fallo(motivo: string, quema?: boolean): void;
  /** Aviso en vivo (no cuenta como fallo): los astronautas de la bahía hacen su accidente, si tiene (retos/accidentes.ts). Solo adorno. */
  accidente?(motivo: string): void;
  /** Compuerta: la puerta y los astronautas de la bahía siguen a la placa. Solo adorno. */
  cuadrilla?(e: import("./accidentes").EscenaCompuerta): void;
  /** Milisegundos que le quedan al nivel (Infinity sin cuenta atrás). */
  quedaMs?(): number;
  /** Hay cuenta atrás del nivel (1v1 y bot; la práctica no): el Maestro de compuerta avisa del −15 s por PROBAR fallido. */
  conReloj?: boolean;
  /** Placa Maestro: el árbitro cobra una medida de más (10 s del nivel). null = cobrada; texto = por qué no. */
  cobrar?(): Promise<string | null>;
}
export interface Vista {
  cuadro(dt: number, ahora: number): void;
  veredicto(v: Verdict, jugada: string): void;
  /** Pista n del nivel (1, 2…; las últimas se repiten), sin dar la respuesta. */
  pista(n: number, dadas?: readonly string[]): string;
  /** Con coste: ¿hay una pista que no esté en `dadas`? Si no, no se ofrece ni se cobra. */
  quedaPista?(dadas: readonly string[]): boolean;
  /** Se acabó el tiempo del nivel (el árbitro aún espera su margen oculto): bloquea el cableado; true si hay una prueba en curso que puede acabar. */
  agotado?(): boolean;
  /** Margen oculto del árbitro tras el 0 del nivel (ms), para la cuenta atrás de la barra. */
  margen?: number;
  /** Qué falla ahora mismo, sin dar la respuesta: va antes que las pistas del nivel. */
  diagnostico?(): string | null | undefined;
  /** Bahía: «NIVEL n · nombre» (por defecto el de la mecánica) y debajo la META, siempre visible. */
  nombre?: string;
  meta?: string;
  /** Detalle del cartel «NIVEL n DE 3» (por defecto el nombre). */
  sub?: string;
  /** Cartel de nivel superado, con las cifras logradas (por defecto «¡NIVEL SUPERADO!» y el logro de la mecánica). Con `nota`, queda hasta tocarlo y el despacho espera. */
  logro?(): { titulo: string; texto: string; nota?: string };
  /** Segundos de nivel que cuesta cada pista (placa Experto): el botón lo avisa y el árbitro los cobra antes de mostrarla. */
  costoPista?: number;
  /** Lo que abre el botón TABLA en lugar de la tabla de colores. */
  tabla?: { titulo: string; html: string };
  /** Oculta el botón TABLA (compuerta Técnico: se confundía con su tabla de verdad). */
  sinTabla?: boolean;
  /** Avance dentro del nivel, de 0 a 1 (placa Novato: pasos cumplidos): tu nave adelanta esa parte del tramo en el carril. Solo se dibuja. */
  avance?(): number;
  /** La mecánica muestra la pista en su propia tira (placa: sin tapar el tablero). true = ya la mostró; el taller no abre su globo. */
  pistaEnTira?(texto: string, nota?: string, boton?: { rotulo: string; alTocar: () => void }): boolean;
}

/** Capa HTML sobre el juego: Phaser escucha ratón y tacto en `window`; sin esto los toques llegan al menú de debajo. */
export function aislar(el: Pick<EventTarget, "addEventListener">): void {
  // Solo las pulsaciones: si se cortan también las sueltas, el puntero de Phaser queda «pegado».
  for (const t of ["mousedown", "touchstart"]) el.addEventListener(t, (e) => e.stopPropagation(), { passive: true });
}

/** Cartel del marco: el toque es suyo (lo cierra y llama a `alCerrar`) y no pasa a lo de debajo. Los que se van solos lo dejaban pasar: elegía el cable de la placa o volteaba la pila (pruebas 16 y 17-dic). */
export function cierraAlTocar(c: { hidden: boolean | string; onclick: unknown; style: { pointerEvents: string } }, alCerrar?: () => void): void {
  c.style.pointerEvents = "auto"; // retos.css ya lo pone; aquí queda atado al cierre
  c.onclick = () => { c.hidden = true; alCerrar?.(); };
}

/** Botón de la tarjeta o cartel de fallo (modo Novato); el porqué va aparte. */
export const REINTENTAR = "INTENTAR DE NUEVO";
export const quieto = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
export const coma = (n: number, d: number) => n.toFixed(d).replace(".", ",");
export const voltios = (v: number) => coma(v, v % 1 ? 1 : 0);
export const azar = <T>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)]!;

export const COLORES: readonly (readonly [string, string])[] = [["Negro", "#16161a"], ["Marrón", "#8a5a2b"], ["Rojo", "#d33a2c"], ["Naranja", "#ef7f1a"], ["Amarillo", "#f2d01e"], ["Verde", "#2f9e4f"], ["Azul", "#2f62c9"], ["Violeta", "#7b3fa0"], ["Gris", "#8b8f99"], ["Blanco", "#f5f5f5"]];
/** Rótulo «ceros» frente a la columna × de la tabla: son lo mismo. */
export const CEROS = "Franja 3 = ceros: marrón ×10 = 1 cero, rojo ×100 = 2";
const POR = ["×1", "×10", "×100", "×1 k", "×10 k", "×100 k", "×1 M", "×10 M", "×100 M", "×1 G"];
export type Bandas = (number | null)[];
export const bandasDe = (o: number): number[] => { const s = String(o); return [+s[0]!, +s[1]!, s.length - 2]; };
export const valor = (b: Bandas) => (b[0]! * 10 + b[1]!) * 10 ** b[2]!;
export const ohmios = (r: number) => r >= 1e9 ? coma(r / 1e9, r % 1e9 ? 1 : 0) + " GΩ" : r >= 1e6 ? coma(r / 1e6, r % 1e6 ? 1 : 0) + " MΩ" : r >= 1000 ? coma(r / 1000, r % 1000 ? 1 : 0) + " kΩ" : r + " Ω";
export const nombreColores = (o: number) => bandasDe(o).map((c) => COLORES[c]![0]).join(", ");

/** Rellenos compartidos por todas las escenas. */
export const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<pattern id="hoyos" width="10" height="10" patternUnits="userSpaceOnUse"><rect x="3" y="3" width="4" height="4" rx="1" fill="#8f8260"/><rect x="3" y="7" width="4" height="1" fill="#fff8e2"/></pattern>
<linearGradient id="metal" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eeebe2"/><stop offset="1" stop-color="#b6b2a4"/></linearGradient>
<linearGradient id="verde" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#2c8a3a"/><stop offset=".4" stop-color="#63d470"/><stop offset="1" stop-color="#22702f"/></linearGradient>
<linearGradient id="barro" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f3ddb2"/><stop offset="1" stop-color="#b08a58"/></linearGradient>
<radialGradient id="domo" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#ffc4bb"/><stop offset=".5" stop-color="#ff4a3d"/><stop offset="1" stop-color="#b4170f"/></radialGradient>
</defs></svg>`;

export const punto = (svg: Element, ev: { clientX: number; clientY: number }) => new DOMPoint(ev.clientX, ev.clientY).matrixTransform((svg as SVGGraphicsElement).getScreenCTM()!.inverse());
export const cerca = (p: { x: number; y: number }, x: number, y: number, r: number) => Math.hypot(p.x - x, p.y - y) <= r;

export function luz(x: number, y: number, estado: "encendida" | "tenue" | "apagada" | "quemada") {
  const on = estado === "encendida", tenue = estado === "tenue";
  const halo = on ? `<circle cx="${x}" cy="${y - 4}" r="42" fill="#ff6a55" opacity=".35"/><path d="M${x - 34} ${y - 4}h-10M${x + 34} ${y - 4}h10M${x} ${y - 30}v-10M${x - 25} ${y - 27}l-8-8M${x + 25} ${y - 27}l8-8" stroke="#ffd1a8" stroke-width="3" stroke-linecap="round"/>` : tenue ? `<circle cx="${x}" cy="${y - 4}" r="28" fill="#ff6a55" opacity=".25"/>` : "";
  const color = estado === "quemada" ? "#2f2a2a" : on ? "url(#domo)" : tenue ? "#c4413a" : "#7a3a38";
  return `${halo}<path d="M${x - 17} ${y + 18}v-22a17 17 0 0 1 34 0v22z" fill="${color}" stroke="#4a1512" stroke-width="2"/><rect x="${x - 21}" y="${y + 16}" width="42" height="7" rx="2" fill="${color}" stroke="#4a1512" stroke-width="2"/><ellipse cx="${x - 7}" cy="${y - 11}" rx="3.5" ry="6" fill="#fff" opacity="${estado === "quemada" ? 0.08 : 0.45}"/>${estado === "quemada" ? `<path d="M${x - 10} ${y - 10}l20 20M${x + 10} ${y - 10}l-20 20" stroke="#ffcf5c" stroke-width="4"/>` : ""}`;
}
export function chispas(x: number, y: number, n: number) {
  if (quieto) n = 0;
  let s = "";
  for (let k = 0; k < n; k++) {
    const a = Math.random() * 6.283, l = 22 + Math.random() * 30, c = Math.cos(a), d = Math.sin(a);
    s += `<path d="M${x + c * 12} ${y + d * 12}L${x + (c * l) / 1.6 + Math.random() * 10 - 5} ${y + (d * l) / 1.6 + Math.random() * 10 - 5}L${x + c * l} ${y + d * l}" fill="none" stroke="${k % 2 ? "#fff" : "#ffd93b"}" stroke-width="2.5"/>`;
  }
  return s;
}
export const humo = (x: number, y: number, t: number) => [0, 1, 2].map((k) => { const p = quieto ? k / 3 : (t / 1600 + k / 3) % 1; return `<circle cx="${x + Math.sin((p + k) * 7) * 7}" cy="${y - 20 - p * 46}" r="${4 + p * 10}" fill="#aab" opacity="${0.55 * (1 - p)}"/>`; }).join("");
/** Chispazo que dura un momento: `salta` lo enciende y `estallido` lo dibuja mientras dure. */
export function chispazo() {
  let x = 0, y = 0, hasta = 0;
  return {
    salta(nx: number, ny: number) { x = nx; y = ny; hasta = performance.now() + 1300; navigator.vibrate?.(180); },
    apaga() { hasta = 0; },
    estallido: (t: number) => (t < hasta ? chispas(x, y, 22) : ""),
  };
}
/** Puntos que recorren `camino`; `avance` en píxeles. */
export function cargas(camino: Element | null, n: number, avance: number) {
  const c = camino as SVGPathElement | null, L = c?.getTotalLength() ?? 0;
  if (!L) return "";
  return Array.from({ length: n }, (_, k) => { const p = c!.getPointAtLength(((k * L) / n + avance) % L); return `<circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="3.5" fill="#6cc8ff" stroke="#0e3350"/>`; }).join("");
}
export const cable = (d: string, color: string) => `<path d="${d}" fill="none" stroke="#2b2417" stroke-opacity=".55" stroke-width="9" stroke-linejoin="round"/><path d="${d}" fill="none" stroke="${color}" stroke-width="6" stroke-linejoin="round"/>`;
export const tornillo = (x: number, y: number) => `<circle cx="${x}" cy="${y}" r="3.5" fill="#8f8b80"/><path d="M${x - 2.5} ${y}h5" stroke="#4d4a42"/>`;
export const pila = (v: number) => `<ellipse cx="52" cy="151" rx="30" ry="6" fill="#000" opacity=".18"/><rect x="34" y="55" width="12" height="9" rx="2" fill="url(#metal)"/><rect x="52" y="55" width="12" height="9" rx="2" fill="url(#metal)"/><rect x="26" y="62" width="46" height="86" rx="7" fill="url(#verde)" stroke="#14301c" stroke-width="2"/><rect x="27" y="63" width="44" height="17" rx="6" fill="#d9f2a8"/><rect x="27" y="122" width="44" height="25" rx="6" fill="#14301c"/><text x="49" y="107" text-anchor="middle" font-size="16" fill="#fff">${voltios(v)}V</text><text x="40" y="76" text-anchor="middle" font-size="14" fill="#14301c">+</text><text x="58" y="76" text-anchor="middle" font-size="14" fill="#14301c">−</text>`;

/** Bandas de una resistencia centrada en (0,0). */
export const resistencia = (b: Bandas, ancho: number, alto: number) => [...b.map((c, k) => [c === null ? "#fff5" : COLORES[c]![1], k] as const), ["#d4a017", 3.4] as const].map(([c, k]) => `<rect x="${-ancho / 2 + ancho * (0.17 + k * 0.18)}" y="${-alto / 2}" width="${ancho * 0.11}" height="${alto}" fill="${c}"/>`).join("");
export const cuerpoR = (x: number, y: number, dentro: string) => `<path d="M${x - 34} ${y}h68" stroke="#9a9a9a" stroke-width="4"/><rect x="${x - 23}" y="${y - 11}" width="46" height="22" rx="9" fill="url(#barro)" stroke="#6d5433"/>${dentro}`;
export const interruptor = (x: number, y: number, cerrado: boolean) => `<rect x="${x - 29}" y="${y - 3}" width="58" height="19" rx="5" fill="#3c4466" stroke="#1b2038" stroke-width="2"/><circle cx="${x - 17}" cy="${y + 1}" r="5.5" fill="url(#metal)"/><circle cx="${x + 17}" cy="${y + 1}" r="5.5" fill="url(#metal)"/><path d="M${x - 17} ${y}${cerrado ? "h34" : "l27 -21"}" stroke="#ffcf5c" stroke-width="6" stroke-linecap="round"/>`;

// ------------------------------------------------------------------ pintar resistencias
/** Resistencia grande con sus tres franjas elegibles, en pixel-art (viewBox 0 0 82 32, 1 unidad = 1 píxel; bordes duros, sin degradados). */
export const VISTA_RESIS = "0 0 82 32";
export function dibujaResis(b: Bandas, sel: number, titulo: string) {
  const R = (x: number, y: number, w: number, h: number, c: string, mas = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"${mas}/>`;
  const cuerpo = (g: number, c: string) => R(20 - g, 4 - g, 42 + 2 * g, 20 + 2 * g, c) + R(18 - g, 5 - g, 46 + 2 * g, 18 + 2 * g, c) + R(17 - g, 7 - g, 48 + 2 * g, 14 + 2 * g, c); // cápsula escalonada; g = 1, su contorno
  return `${titulo ? `<text x="41" y="4" text-anchor="middle" font-size="4" fill="#f2ecdd">${titulo}</text>` : ""}
  ${R(1, 12, 80, 1, "#e4e6ec")}${R(1, 13, 80, 1, "#b9bcc6")}${R(1, 14, 80, 1, "#7d808a")}
  ${cuerpo(1, "#6d5433")}${cuerpo(0, "#d9b77f")}${R(20, 5, 42, 2, "#f3ddb2")}${R(19, 20, 44, 2, "#b08a58")}${R(20, 22, 42, 1, "#8f6c40")}
  ${b.map((c, k) => { const x = 22 + 12 * k, s = sel === k, f = c === null ? "#fbf1dc" : COLORES[c]![1];
    return `${R(x, 4, 6, 20, f)}${c === null ? `${R(x, 4, 6, 1, "#5a4322")}${R(x, 23, 6, 1, "#5a4322")}<text x="${x + 3}" y="17" text-anchor="middle" font-size="7" fill="#4a3718">?</text>` : R(x, 4, 1, 20, "#fff3")}
    ${s ? R(x - 2, 1, 10, 1, AMBAR) + R(x - 2, 26, 10, 1, AMBAR) + R(x - 2, 1, 1, 26, AMBAR) + R(x + 7, 1, 1, 26, AMBAR) : ""}
    ${R(x - 3 - (k === 0 ? 12 : 0), 0, k === 1 ? 12 : 24, 28, "transparent", ` data-b="${k}" tabindex="0" role="button" aria-label="Franja ${k + 1}: ${c === null ? "sin pintar" : COLORES[c]![0]}"`)}<text x="${x + 3}" y="31.6" text-anchor="middle" font-size="3.4" fill="${s ? AMBAR : "#a6aec9"}">${["cifra", "cifra", "ceros"][k]}</text>`; }).join("")}
  ${R(55, 4, 3, 20, "#d4a017")}${R(55, 4, 1, 20, "#ffe27a")}`;
}
export function franjas(svg: SVGElement, elige: (k: number) => void, repinta: () => void) {
  svg.onclick = (ev) => { const k = (ev.target as SVGElement).dataset.b; if (k !== undefined) { elige(+k); repinta(); } };
  svg.onkeydown = (ev) => { const k = (ev.target as SVGElement).dataset.b; if (ev.key !== "Enter" || k === undefined) return; ev.preventDefault(); elige(+k); repinta(); svg.querySelector<SVGElement>(`[data-b="${k}"]`)?.focus(); };
}
export function creaTabla(el: Element, alColor: (n: number) => void) {
  COLORES.forEach(([nombre, color], n) => {
    const b = document.createElement("button"); b.type = "button";
    b.innerHTML = `<i style="background:${color}"></i>${nombre}<span><b>${n}</b><em>${POR[n]}</em></span>`;
    b.onclick = () => alColor(n);
    el.append(b);
  });
}
/** Pinta la franja elegida y devuelve la siguiente vacía (o la que sigue, si ya están todas). */
export function pintaFranja(banda: Bandas, sel: number, n: number) { banda[sel] = n; return [1, 2].map((k) => (sel + k) % 3).find((k) => banda[k] === null) ?? (sel + 1) % 3; }

// ------------------------------------------------------------------ gavetero
export interface Pieza { id: string; nombre: string; detalle: string; dibujo: string; aria?: string }
export interface Cajon { nombre: string; piezas: Pieza[] }

function arrastrable(p: Pieza, elegir: (p: Pieza) => void, soltar: (p: Pieza, ev: PointerEvent) => void) {
  const b = document.createElement("button"); b.type = "button"; b.dataset.t = p.id;
  b.innerHTML = `<svg viewBox="-40 -24 80 48" aria-hidden="true">${p.dibujo}</svg>${p.nombre}<small>${p.detalle}</small>`;
  if (p.aria) b.setAttribute("aria-label", p.aria);
  let inicio: [number, number] | null = null, sombra: SVGElement | null = null, arrastrado = false;
  const marca = () => b.parentElement?.querySelectorAll("button").forEach((x) => x.classList.toggle("sel", x === b));
  b.onpointerdown = (ev) => { inicio = [ev.clientX, ev.clientY]; arrastrado = false; b.setPointerCapture(ev.pointerId); };
  b.onpointermove = (ev) => {
    if (!inicio || (!sombra && Math.hypot(ev.clientX - inicio[0], ev.clientY - inicio[1]) < 8)) return;
    if (!sombra) { sombra = b.querySelector("svg")!.cloneNode(true) as SVGElement; sombra.setAttribute("class", "fantasma"); b.closest(".retos")!.append(sombra); arrastrado = true; }
    sombra.style.left = `${ev.clientX}px`; sombra.style.top = `${ev.clientY}px`;
  };
  b.onpointerup = (ev) => { inicio = null; if (!sombra) return; sombra.remove(); sombra = null; marca(); soltar(p, ev); };
  b.onpointercancel = () => { inicio = null; sombra?.remove(); sombra = null; };
  b.onclick = () => { if (arrastrado) { arrastrado = false; return; } marca(); elegir(p); };
  return b;
}
export function gavetero(el: Element, cajones: Cajon[], elegir: (p: Pieza) => void, soltar: (p: Pieza, ev: PointerEvent) => void) {
  el.innerHTML = `<div class="bandeja"></div><div class="frentes">${cajones.map((c) => `<button type="button" aria-expanded="false">${c.nombre}</button>`).join("")}</div>`;
  const bandeja = el.firstElementChild!, frentes = [...el.querySelectorAll<HTMLButtonElement>(".frentes button")];
  function abre(k: number) {
    frentes.forEach((f, n) => f.setAttribute("aria-expanded", String(n === k)));
    bandeja.innerHTML = k < 0 ? "<p>Desliza un cajón hacia arriba y coge la pieza.</p>" : "";
    if (k >= 0) bandeja.append(...cajones[k]!.piezas.map((p) => arrastrable(p, elegir, soltar)));
  }
  frentes.forEach((f, k) => {
    let y0: number | null = null, deslizado = false;
    f.onpointerdown = (ev) => { y0 = ev.clientY; deslizado = false; f.setPointerCapture(ev.pointerId); };
    f.onpointermove = (ev) => { if (y0 === null || Math.abs(y0 - ev.clientY) < 18) return; deslizado = true; abre(y0 > ev.clientY ? k : -1); y0 = null; };
    f.onpointerup = f.onpointercancel = () => { y0 = null; };
    f.onclick = () => { if (deslizado) { deslizado = false; return; } abre(f.getAttribute("aria-expanded") === "true" ? -1 : k); };
  });
  abre(-1);
}

/** Dentro de la pantalla `raiz`, por id. */
export const buscador = (raiz: Element) => <T extends Element = HTMLElement>(id: string) => raiz.querySelector(`#${id}`) as unknown as T;
