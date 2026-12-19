/**
 * Mecánica «compuerta», modo TÉCNICO (boceto propuestas/BOCETO-COMPUERTA-TECNICO.html; contrato handoff/tecnico-contrato.md).
 * La regla viene como tabla de verdad de 8 filas (la fila que se está pulsando se ilumina). PROBAR recorre solo las 8 filas con los candados,
 * marca ✓/✗ y se para en la primera que falla: manda la jugada (el árbitro la recalcula: «mal» o «se quema») y explica qué camino sobra o
 * falta sin dar el cableado. Si cumple las 8, manda la jugada y el árbitro la confirma. Física y textos: engine/ejercicios/compuertaTecnico.ts.
 * Reutiliza de Novato (retos/compuerta.ts) los estilos, los colores, los tramos y la ruta de los cables; sin `costoPista`; sin botón TABLA.
 * Lo puro: test/compuertaTecnico.test.ts.
 */
import { RAMPAS } from "../paleta";
import { haloPx, PLACA_OSCURA, relieve } from "./compuertaPx";
import { cerradosTecnico, circuitoTecnico, filaTabla, jugadaCompuerta, nivCompuertaTecnico, bornesCompuertaTecnico, type EjCompuertaTecnico, type FalloFila } from "../../../spike/src/engine/ejercicios";
import type { ZonaView } from "../../../spike/src/protocol";
import { sonar } from "../audio";
import { ARMADO, BORNE_PX, probarEnDos, alTocar, borneCerca, marcaDestino, pulsadorEn, queTocaEn, senalSoltado, CABLES, COL, estrellas, rutaCable, tocarBorne, tramo } from "./compuerta";
import { motivoBahia } from "./accidentes";
import type { Mesa, Vista } from "./dibujo";
import { lienzo } from "./bancoPx";
import "./compuertaTecnico.css";

type Cable = [string, string];
type Lugar = { pos: Record<string, [number, number]>; cen: Record<string, [number, number, number]>; techo: number; obst: number[][]; rot: number[][] };
/** Cables que caben en la placa (el motor acepta hasta 12). */
export const TOPE_CABLES_TEC = 10;
const BASE: Record<string, [number, number]> = { P: [34, 144], N: [316, 150], A1: [92, 186], A2: [188, 186], B1: [92, 270], B2: [188, 270] };
/** Bornes y pulsadores (viewBox 0 -26 336 362; la placa ocupa y 130..336). En el relé, las cajas del relé, la batería de 12 V y el motor se esquivan.
 *  `rot`: rótulos y piezas fijas que los cables tampoco tapan (pila de 5 V, resistencia y LED, NA/NC, K, R1, R2, «400 mA», «máx. 100 mA»). */
const PILA5 = [12, 158, 56, 288], LED = [294, 166, 336, 274];
export const LUGAR: Lugar[] = [
  { pos: { ...BASE, C1: [252, 178], C2: [252, 278] }, cen: { A: [140, 186, 0], B: [140, 270, 0], C: [252, 228, 1] }, techo: 142, obst: [], rot: [PILA5, LED] },
  { pos: { ...BASE, E1: [252, 178], E2: [252, 278] }, cen: { A: [140, 186, 0], B: [140, 270, 0], E: [252, 228, 1] }, techo: 142, obst: [],
    rot: [PILA5, LED, [124, 136, 178, 156], [124, 295, 178, 315], [164, 217, 214, 235]] },
  { pos: { P: [34, 144], A1: [70, 178], A2: [150, 178], B1: [70, 238], B2: [150, 238], C1: [70, 298], C2: [150, 298], K: [192, 150], R1: [236, 150], R2: [236, 318], P12: [300, 144], MOT: [262, 286] },
    cen: { A: [110, 178, 0], B: [110, 238, 0], C: [110, 298, 0] }, techo: 136, obst: [[172, 160, 254, 310], [276, 154, 324, 244], [278, 264, 322, 326]],
    rot: [PILA5, [200, 142, 213, 156], [244, 143, 263, 157], [244, 311, 263, 325]] },
];
/** Cajas que esquiva el cable a–b: pulsadores, piezas, rótulos y los demás bornes (pasar por encima de uno parecía conectarlo). */
export function cajasTec(nivel: number, a: string, b: string): number[][] {
  const U = LUGAR[nivel] ?? LUGAR[0]!;
  return Object.values(U.cen).map(([x, yy]) => [x - 28, yy - 28, x + 28, yy + 28]).concat(U.obst, U.rot,
    Object.entries(U.pos).filter(([k]) => k !== a && k !== b).map(([, [x, yy]]) => [x - 11, yy - 11, x + 11, yy + 11]));
}
/** Puntos de control del cable a–b (de a hacia b). */
export function rutaTec(nivel: number, a: string, b: string) {
  const U = LUGAR[nivel] ?? LUGAR[0]!, [m, n] = [a, b].sort() as [string, string];
  const c = rutaCable(`t${nivel}${m}-${n}`, U.pos[m]!, U.pos[n]!, cajasTec(nivel, m, n), U.techo, 334);
  return a === m ? c : [...c].reverse();
}
const FILA_MS = 420, FALLO_MS = 1500;

// ------------------------------------------------------------------ lógica pura (test/compuertaTecnico.test.ts)
const y = (l: readonly string[]) => (l.length > 1 ? l.slice(0, -1).join(", ") + " y " + l.at(-1) : l[0] ?? "");
const ni = (l: readonly string[]) => (l.length > 1 ? l.slice(0, -1).join(", ") + " ni " + l.at(-1) : l[0] ?? "");
/** Qué falló en la primera fila mala: qué camino sobra o falta, sin dar el cableado. */
export function diagnosticoTecnico(nivel: number, f: FalloFila): string {
  const L = nivCompuertaTecnico(nivel), p = [...L.p], si = p.filter((_, i) => f.req[i]);
  const quien = si.length ? `Con ${y(si)} pulsado${si.length > 1 ? "s" : ""}` : "Sin pulsar nada";
  const c = cerradosTecnico(nivel, f.req), a = p.filter((k) => !c.includes(k));
  // caben en el aviso PISTA a 360 px sin scroll: 110 caracteres como mucho (test/pistas.test.ts)
  if (f.quema) return f.quema.que === "fuentes" ? "Uniste el circuito de 5 V con el de 12 V: deben ir separados, solo el relé los conecta. Quita ese cable."
    : f.quema.que === "bobina" ? "La bobina K es de 5 V y le llegaron 12 V: se quemó. Quita el cable de 12 V que llega a K."
    : `${quien}, se quemó ${f.quema.k}: el motor pide 400 mA y un pulsador aguanta 100. Sácalo del lado de 12 V.`;
  if (L.rele && f.abre && !f.bob) return `${quien}, el motor giró sin el relé: un camino de 12 V esquiva R1-R2. Quítalo.`;
  if (L.rele && !f.abre && f.bob) return `${quien}, el relé se activó y el motor no: falta su camino de 12 V por el contacto R1-R2.`;
  const dest = L.rele ? "K" : "la resistencia", nc = !!L.nc && c.includes(L.nc);
  if (f.abre) {
    if (L.nc && !nc) return `${quien}, abrió y no debía: un camino rodea a E y el paro no corta. Quita ese cable.`;
    return `${quien}, ${L.rele ? "K se activó" : "abrió"}: llegó a ${dest} sin pasar por ${ni(a)}.` + (nc ? " E es NC: conduce suelto." : "") + " Quita ese cable.";
  }
  return `${quien}, ${L.rele ? "K no se activó" : "no abrió"}: falta un camino${L.rele ? " a K" : ""} solo por ${y(c)}.` + (nc ? " E es NC: conduce suelto." : "");
}
/** Añade el cable a–b si no está, no es un bucle y cabe. */
export const conectarTec = (cables: Cable[], a: string, b: string) =>
  a !== b && cables.length < TOPE_CABLES_TEC && !cables.some(([u, v]) => (u === a && v === b) || (u === b && v === a)) ? (cables.push([a, b]), true) : false;

// ------------------------------------------------------------------ dibujo
const HUMO = [0, 1, 2, 3].map((i) => `arte/fallos/humo_negro_${i}.png`);
/** Caja en pixel-art, la `caja` de bancoPx en SVG (para lo que cambia de color o va sobre los cables): borde, luz arriba y a la izquierda, sombra abajo y a la derecha. */
export const cajaPx = (x: number, yy: number, w: number, h: number, f: string, hi: string, sh: string, b = "#05070f") => `<rect x="${x}" y="${yy}" width="${w}" height="${h}" fill="${b}"/><rect x="${x + 2}" y="${yy + 2}" width="${w - 4}" height="${h - 4}" fill="${f}"/>
  <path d="M${x + 2} ${yy + 2}h${w - 4}v2H${x + 4}V${yy + h - 2}h-2z" fill="${hi}"/><path d="M${x + w - 2} ${yy + h - 2}H${x + 2}v-2H${x + w - 4}V${yy + 2}h2z" fill="${sh}"/>`;
/** Disco de píxeles de 2 unidades (el `disc` de bancoPx): `d` de un <path>; `r` en píxeles. */
export function discoPx(cx: number, cy: number, r: number) {
  let d = "";
  for (let dy = -r; dy <= r; dy++) { const m = 2 * Math.floor(Math.sqrt(r * r + r * 0.8 - dy * dy)) + 1; d += `M${cx - m} ${cy + 2 * dy - 1}h${2 * m}v2h${-2 * m}z`; }
  return d;
}
/** Cable en pixel-art (el `cable` de bancoPx): borde oscuro, alma de color y un brillo. */
export const cablePx = (color: string, d: string) => `<path class="cborde" d="${d}"/><path class="cable" stroke="${color}" d="${d}"/><path class="cbrillo" d="${d}"/>`;
/** Borne (también el del Maestro): cuadrado metálico con su agujero; la zona táctil es r 25 (antes 22: en pantalla baja son ≥ 44 px a 320 de ancho; el borne más cercano decide, así que el solape no roba toques). */
export const bornePx = (b: string, [x, yy]: readonly number[], sel: boolean) => `<g class="borne${sel ? " sel" : ""}" data-b="${b}" tabindex="0" role="button" aria-label="Borne ${b === "P" ? "+5 V" : b === "P12" ? "+12 V" : b === "N" ? "de la resistencia" : b === "MOT" ? "del motor" : b === "K" ? "de la bobina" : b}"><circle class="hit" cx="${x}" cy="${yy}" r="25"/><rect class="b" x="${x! - 8}" y="${yy! - 8}" width="16" height="16"/><rect x="${x! - 6}" y="${yy! - 6}" width="12" height="2" fill="#fff" stroke="none"/><rect x="${x! - 3}" y="${yy! - 3}" width="6" height="6" fill="#05070f" stroke="none"/>${b === "P" || b === "P12" ? `<rect x="${x! - 12}" y="${yy! - 12}" width="24" height="24" fill="none" stroke="#ff5a4e" stroke-width="2"/>` : ""}</g>`;
/** Pulsador (también el del Maestro): base con volumen, aro oscuro y tapa de color; la zona táctil (r 30) no cambia. */
export function pulsadorPx(k: string, [cx, cy]: readonly number[], nc: boolean, color: string) {
  const x = cx!, yy = cy!, r = nc ? 9 : 8;
  return `<g class="pul" data-p="${k}" tabindex="0" role="button" aria-label="Pulsador ${k}${nc ? ", normalmente cerrado" : ""}: mantenlo pulsado">
      <circle class="hit" cx="${x}" cy="${yy}" r="30"/><rect class="pide" x="${x - 29}" y="${yy - 29}" width="58" height="58"/>
      ${cajaPx(x - 24, yy - 24, 48, 48, nc ? RAMPAS.ui.luz : "#2a2f45", nc ? "#ffe9a8" : RAMPAS.casco.luz, nc ? "#b58a2a" : "#191d30")}
      ${[[-18, -18], [14, -18], [-18, 14], [14, 14]].map(([dx, dy]) => `<rect x="${x + dx!}" y="${yy + dy!}" width="4" height="4" fill="${nc ? "#5a4428" : "#8a93b8"}"/>`).join("")}
      <path class="anillo" d="${discoPx(x, yy, r + 1)}"/>
      <g class="tapa"><path d="${discoPx(x, yy, r)}" fill="${color}"/><rect x="${x - 9}" y="${yy - 11}" width="6" height="4" fill="#fff9"/>
      <text x="${x}" y="${yy + 5}" text-anchor="middle" font-size="14" fill="${nc ? "#fff" : "#14182b"}">${k}</text></g></g>`;
}
/** Motor: disco con borde; su color lo pone el CSS (#motor). */
export const motorPx = (cx: number, cy: number) => `<path d="${discoPx(cx, cy, 10)}" fill="#05070f"/><path id="motor" d="${discoPx(cx, cy, 9)}"/><rect x="${cx - 11}" y="${cy - 13}" width="6" height="4" fill="#fff5"/>`;
/** Fondo fijo con el lienzo del banco de voltaje (bancoPx; 1 px = 2 unidades del viewBox): pared y marco de la puerta, cuadro de la tabla, placa
 *  con agujeros hundidos y pilas. Lo que cambia o va sobre los cables se dibuja en SVG (cajaPx, discoPx). */
function fondoPx(rele: boolean) {
  const cv = Object.assign(document.createElement("canvas"), { width: 168, height: 181 }), ctx = cv.getContext("2d");
  if (!ctx) return "";
  const g = lienzo(ctx);
  g.caja(0, 0, 79, 75, RAMPAS.casco.penumbra, "#2a3260", "#12162c");
  for (let i = 0; i < 3; i++) g.caja(2 + 26 * i, 13, 23, 54, "#232b52", "#303a6b", "#191f3d", "#12162c");
  g.R(1, 69, 77, 5, "#2d3866"); g.R(1, 69, 77, 1, RAMPAS.casco.luz);
  g.caja(15, 18, 49, 52, RAMPAS.casco.luz, "#8a93b8", "#343d63"); // marco de la puerta
  g.caja(81, 0, 87, 75, "#0e1120", "#2d3866", "#080a14", RAMPAS.casco.luz); // cuadro de la tabla
  relieve(g, 0, 78, 168, 103, PLACA_OSCURA); // placa con relieve (boceto M1, versión oscura)
  for (let yy = 83; yy < 178; yy += 6) for (let x = 4; x < 166; x += 6) { g.R(x, yy, 2, 1, "#05070f"); g.R(x, yy + 1, 2, 1, "#2f3a6b"); } // agujero hundido: oscuro arriba, labio claro abajo
  const pila = (x: number, w: number, h: number) => { g.sombra(x, 92, w, h); g.caja(x, 92, w, h, "#2d3659", RAMPAS.casco.luz, "#1d2440"); g.R(x + 1, 104, w - 2, 1, "#1d2440"); g.R(x + 1, 92 + h - 13, w - 2, 1, "#1d2440"); g.caja(x + w / 2 - 5, 89, 10, 4, "#8a93b8", "#c0c7d1", "#5a6390"); };
  pila(7, 20, 64); if (rele) pila(138, 24, 42);
  return `<image href="${cv.toDataURL()}" x="0" y="-26" width="336" height="362"/>`;
}
/** Símbolo de contacto (también lo usa el Maestro): la barra toca los dos puntos cuando el contacto está cerrado. */
export const simb = (x: number, yy: number, nc: boolean, cerrado: boolean, izq = false) => `<g transform="translate(${x} ${yy})"><path d="M-14 0h7M7 0h7" stroke="#a6aec9" stroke-width="2"/><rect x="-9" y="-3" width="6" height="6" fill="#a6aec9"/><rect x="3" y="-3" width="6" height="6" fill="#a6aec9"/>
  <path d="M-9 ${cerrado ? -4 : -9}h18M0 ${cerrado ? -4 : -9}v-5" stroke="${cerrado ? "#6fd39a" : "#f2ecdd"}" stroke-width="2"/>
  <text x="${izq ? -17 : 17}" y="4" text-anchor="${izq ? "end" : "start"}" font-size="11" fill="${nc ? "#ff7a66" : "#a6aec9"}">${nc ? "NC" : "NA"}</text></g>`;

/** Puerta a la izquierda (la de Novato, más estrecha); a la derecha va la tabla. También la usa el Maestro. */
export function escena(f: string, nota: string, rele = false) {
  const hueco = f === "espacio" ? `<rect x="140" y="18" width="80" height="94" fill="#03040a"/><g class="estrellas">${estrellas(14, 80, 94, 140, 18)}</g>`
    : f === "capsula" ? `<rect x="140" y="18" width="80" height="94" fill="#163826"/><rect x="146" y="60" width="68" height="40" fill="#24583b"/><path d="M160 44h30l-8-8M190 44l-8 8" stroke="#6fd39a" stroke-width="4" fill="none"/>`
    : `<rect x="140" y="18" width="80" height="94" fill="#10264a"/><rect x="148" y="30" width="64" height="26" fill="#2f6bd6"/><path d="M152 46l10-8 10 6 12-10 12 8 10-4" stroke="#bfe0ff" stroke-width="2" fill="none"/><rect x="152" y="72" width="56" height="10" fill="#1d3a6a"/>`;
  const humo = f === "capsula" ? HUMO.map((h, i) => `<image class="humo" href="${h}" x="${4 + i * 26}" y="${18 + (i % 2) * 12}" width="30" height="30"/>`).join("") : "";
  const hoja = (id: string, x: number, raya: number) => `<g class="hoja" id="${id}">${cajaPx(x, 18, 40, 94, "#8a93b8", "#c0c7d1", "#5a6390")}<path d="M${raya} 20v90" stroke="${RAMPAS.ui.luz}" stroke-width="6" stroke-dasharray="8 8"/></g>`;
  return `${fondoPx(rele)}
  <text x="79" y="-10" text-anchor="middle" font-size="10" fill="#a6aec9">${nota}</text>
  <g transform="translate(-101 0)">
    <clipPath id="cptHueco"><rect x="140" y="18" width="80" height="94"/></clipPath>
    <g clip-path="url(#cptHueco)">${hueco}
      ${hoja("hojaI", 140, 174)}${hoja("hojaD", 180, 186)}</g>
    <rect id="lampara" x="174" y="0" width="12" height="12" stroke="#05070f" stroke-width="2"/><rect x="176" y="2" width="4" height="2" fill="#fff6"/>
    ${f === "espacio" ? `<g transform="translate(110 94)"><g id="caja"><rect width="18" height="18" fill="#a8743a" stroke="#05070f" stroke-width="2"/><path d="M2 2l14 14M16 2L2 16" stroke="#6b4520" stroke-width="2"/></g></g>` : ""}
    <image id="nopasa" href="arte/herramientas/icono_no_pasa.png" x="162" y="40" width="36" height="36"/>
  </g>${humo}
  <rect id="alarma" x="0" y="-26" width="158" height="150"/>`;
}
function placa(nivel: number, L: Lugar) {
  const N = nivCompuertaTecnico(nivel);
  const pul = [...N.p].map((k) => pulsadorPx(k, L.cen[k]!, N.nc.includes(k), COL[k]!)).join("");
  const fondo = `<text x="34" y="180" text-anchor="middle" font-size="16" fill="#ff7a66">+</text><text x="34" y="280" text-anchor="middle" font-size="16" fill="#a6aec9">−</text>
  <text x="34" y="228" text-anchor="middle" font-size="13" fill="${RAMPAS.ui.luz}" transform="rotate(-90 34 224)">5 V</text>`;
  const resto = `${pul}<g id="simb"></g><g id="humos"></g><path id="temp" class="guia" d=""/><g id="bornes"></g>`;
  if (!N.rele) return fondo + `<g id="halo" opacity="0">${haloPx(316, 253, 16, RAMPAS.led.luz, RAMPAS.led.penumbra)}</g><g id="fijos"></g><g id="cond"></g>
  <image href="arte/piezas/resistencia/resistencia_220.png" x="298" y="176" width="36" height="28" transform="rotate(90 316 190)"/>
  <image id="led" href="arte/piezas/led/led_rojo_apagado.png" x="299" y="236" width="34" height="34"/>
  <text x="304" y="141" text-anchor="end" font-size="10" fill="#a6aec9">220 Ω</text>${resto}`;
  // relé: los cables van DEBAJO de su caja (si alguno no puede rodearla, no tapa la bobina ni el contacto)
  return fondo + `
  <text x="300" y="176" text-anchor="middle" font-size="16" fill="#ff7a66">+</text><text x="300" y="236" text-anchor="middle" font-size="16" fill="#a6aec9">−</text>
  <text x="300" y="209" text-anchor="middle" font-size="13" fill="${RAMPAS.ui.luz}" transform="rotate(-90 300 205)">12 V</text>
  <g id="cond"></g>
  <g opacity=".9">${cajaPx(172, 160, 82, 150, "#1d2440", "#3a4470", "#12162c", RAMPAS.casco.luz)}</g>
  <text x="213" y="303" text-anchor="middle" font-size="10" fill="#a6aec9">RELÉ</text>
  <g id="fijos"></g>
  <path d="M200 234H232" stroke="#a6aec9" stroke-width="1.5" stroke-dasharray="3 3"/>
  <rect id="bobina" x="184" y="170" width="16" height="120" stroke="#05070f" stroke-width="2"/>
  <path d="${Array.from({ length: 9 }, (_, i) => `M186 ${180 + i * 12}h12`).join("")}" stroke="#a6aec9" stroke-width="2"/>
  <rect x="233" y="197" width="6" height="6" fill="#d8dbe6"/><rect x="233" y="263" width="6" height="6" fill="#d8dbe6"/>
  ${motorPx(300, 286)}<text x="300" y="291" text-anchor="middle" font-size="14" fill="#f2ecdd">M</text>
  <text x="300" y="321" text-anchor="middle" font-size="10" fill="#a6aec9">400 mA</text>
  <text class="rot" x="110" y="147" text-anchor="middle" font-size="10" fill="#a6aec9">máx. 100 mA</text>
  <text x="203" y="153" font-size="11" fill="#f2ecdd">K</text><text x="247" y="154" font-size="11" fill="#f2ecdd">R1</text><text x="247" y="322" font-size="11" fill="#f2ecdd">R2</text>${resto}`;
}

/**
 * Pantalla baja (≤ 600 px de alto; boceto BOCETO-COMPUERTA-PANTALLA-BAJA, opción C; también el Maestro): pestañas PLACA | TABLA que cambian el
 * viewBox del mismo SVG; el avance ✓ va en la pestaña («TABLA 3/8»; la tira de celdas ya no se ve, boceto BOCETO-BORNES-PLACA-Q2). En pantallas altas el CSS las oculta y el viewBox es el de siempre.
 */
export const VISTAS = `<div class="vistas"><button id="vPlaca">PLACA</button><button id="vTabla">TABLA</button></div><div class="celdas" id="celdas" aria-hidden="true"></div>`;
/** Tapa lo que asoma fuera del viewBox de la pestaña (la escena se centra con «meet» y enseñaba un trozo de la otra mitad). */
export const TAPA = `<path id="tapa" fill="#14182b" fill-rule="evenodd" pointer-events="none" d=""/>`;
const VB = { todo: [0, -26, 336, 362], placa: [0, 130, 336, 206], tabla: [164, -26, 172, 156] } as const;
/** Devuelve cómo pintar la tira y el rótulo de TABLA: `marca(i)` = true ✓, false ✗, null sin probar; `clase(i)` = vivo | test | mal; `cuenta` = «CAMBIOS 1/3». */
export function vistasBajas(raiz: HTMLElement, esc: SVGSVGElement, n: number) {
  const baja = matchMedia("(max-height:600px)"), q = (id: string) => raiz.querySelector<HTMLElement>("#" + id)!;
  let tabla = false;
  const pon = () => {
    const v = !baja.matches ? VB.todo : tabla ? VB.tabla : VB.placa, [x, yy, w, h] = v;
    esc.setAttribute("viewBox", v.join(" "));
    esc.querySelector("#tapa")!.setAttribute("d", v === VB.todo ? "" : `M-2000 -2000H2400V2400H-2000ZM${x} ${yy}h${w}v${h}h${-w}Z`);
    q("vPlaca").setAttribute("aria-pressed", String(!tabla)); q("vTabla").setAttribute("aria-pressed", String(tabla));
    esc.parentElement!.classList.toggle("vtabla", tabla);
  };
  baja.onchange = pon; // girar o cambiar de tamaño: vuelve la escena entera
  alTocar(q("vPlaca"), () => { tabla = false; sonar("clic"); pon(); });
  alTocar(q("vTabla"), () => { tabla = true; sonar("clic"); pon(); });
  pon();
  return (marca: (i: number) => boolean | null | undefined, clase: (i: number) => string, cuenta = "") => {
    let mal = 0, ok = 0, h = "";
    for (let i = 0; i < n; i++) { const m = marca(i); if (m === false) mal++; if (m) ok++; h += `<i class="${m == null ? "" : m ? "ok " : "no "}${clase(i)}">${i + 1}${m == null ? "" : m ? "✓" : "✗"}</i>`; }
    // la tira ya no se ve en PLACA (boceto BOCETO-BORNES-PLACA-Q2, problema 1 B): el avance va en la pestaña, «TABLA 3/8»
    const c = q("celdas"), t = `TABLA ${ok}/${n}${mal ? ` · ✗ ${mal}` : ""}${cuenta ? ` · ${cuenta.toLowerCase()}` : ""}`;
    if (c.innerHTML !== h) c.innerHTML = h;
    if (q("vTabla").textContent !== t) q("vTabla").textContent = t;
  };
}

// ------------------------------------------------------------------ vista
export function compuertaTecnico(raiz: HTMLElement, z: ZonaView, mesa: Mesa): Vista {
  const ej = z.reto as EjCompuertaTecnico, niv = ej.nivel, N = nivCompuertaTecnico(niv), U = LUGAR[niv] ?? LUGAR[0]!, ks = [...N.p] as string[];
  raiz.innerHTML = `<section class="cp cpt">${VISTAS}<svg class="escena" id="esc" viewBox="0 -26 336 362" shape-rendering="crispEdges" aria-label="Compuerta, tabla de verdad y placa">${escena(N.fondo, N.nota, N.rele)}<g id="tabla"></g>${placa(niv, U)}${TAPA}</svg>
    <div class="fila">${ks.map((k) => `<button class="cand" id="cand${k}" style="--c:${COL[k]}" aria-pressed="false" aria-label="Dejar pulsado ${k}"><img src="arte/ui/icono_candado.png" alt="" draggable="false">${k}${N.nc.includes(k) ? "<small>NC</small>" : ""}</button>`).join("")}<button id="probar">PROBAR</button></div></section>`;
  const $ = <T extends Element = HTMLElement>(id: string) => raiz.querySelector(`#${id}`) as T, esc = $<SVGSVGElement>("esc"), probarBtn = $<HTMLButtonElement>("probar");
  raiz.oncontextmenu = (ev) => ev.preventDefault(); // pulsación larga: sin menú de imagen ni de texto

  const cables: Cable[] = [];
  let modo: "cablear" | "probar" | "hecho" = "cablear", sel: string | null = null, arrastre: { b: string; id: number } | null = null;
  let marcas: (boolean | null)[] = Array(8).fill(null), filaT = -1, filaMal = -1, quitar = 0, fallo: FalloFila | null = null, reloj = 0;
  const timers: { en: number; f: () => void }[] = [];
  const luego = (f: () => void, ms: number) => timers.push({ en: reloj + ms, f });
  const toques: Record<string, Set<number | string>> = Object.fromEntries(ks.map((k) => [k, new Set()])), candado: Record<string, boolean> = Object.fromEntries(ks.map((k) => [k, false]));
  const ap = (k: string) => toques[k]!.size > 0 || candado[k]!;
  const tiraBaja = vistasBajas(raiz, esc, 8);
  const curva = (a: string, b: string) => { const c = rutaTec(niv, a, b); return `M${U.pos[a]!.join(" ")}${c.length > 1 ? "C" : "Q"}${c.flat().join(" ")} ${U.pos[b]!.join(" ")}`; };

  function pintaTabla(vivo: number) {
    const cx = [179, 205, 231], h: string[] = [];
    for (let i = 0; i < 8; i++) h.push(`<rect class="renglon${i === vivo ? " vivo" : ""}${i === filaT ? " test" : ""}${i === filaMal ? " mal" : ""}" x="164" y="${-8 + i * 16}" width="170" height="16"/>`);
    h.push(`<path d="M244 -24V122M298 -24V122M164 -8H334" stroke="#2d3866" stroke-width="2"/>`);
    ks.forEach((k, j) => h.push(`<text x="${cx[j]}" y="-12" text-anchor="middle" font-size="14" fill="${COL[k]}">${k}</text>`));
    h.push(`<text x="271" y="-12" text-anchor="middle" font-size="13" fill="${RAMPAS.ui.luz}">¿ABRE?</text><text x="316" y="-12" text-anchor="middle" font-size="13" fill="#a6aec9">✓/✗</text>`);
    for (let i = 0; i < 8; i++) {
      const yy = -8 + i * 16 + 12.5, req = filaTabla(i), si = N.regla(req), m = marcas[i];
      req.forEach((v, j) => h.push(`<text x="${cx[j]}" y="${yy}" text-anchor="middle" font-size="13" fill="${v ? "#f2ecdd" : "#8a93b8"}">${+v}</text>`));
      h.push(`<text x="271" y="${yy}" text-anchor="middle" font-size="13" fill="${si ? "#6fd39a" : "#a6aec9"}">${si ? "SÍ" : "NO"}</text>`);
      if (m != null) h.push(`<text x="316" y="${yy}" text-anchor="middle" font-size="14" fill="${m ? "#6fd39a" : "#ff7a66"}">${m ? "✓" : "✗"}</text>`);
    }
    $("tabla").innerHTML = h.join("");
    tiraBaja((i) => marcas[i], (i) => (i === filaMal ? "mal" : i === filaT ? "test" : i === vivo ? "vivo" : ""));
  }

  function pinta() {
    const pres = ks.map(ap), r = circuitoTecnico(niv, cables, cerradosTecnico(niv, pres)), { camino, abre } = r, viva = (b: string) => r.vp.has(b) || r.vm.has(b);
    let f: string;
    if (!N.rele) f = tramo("M34 152V144", abre ? "corre" : "tension") + tramo("M316 150V172", abre ? "corre" : "") + tramo("M316 208V236", abre ? "corre" : "") + tramo("M316 270V322H34V286", abre ? "corre" : "");
    else { const b = r.bob ? "corre" : "", m = abre ? "corre" : "";
      f = tramo("M34 152V144", r.bob ? "corre" : "tension") + tramo("M192 150V170", b) + tramo("M192 290V330H34V286", b)
        + tramo("M300 152V144", m || "tension") + tramo("M236 150V198", m || (viva("R1") ? "tension" : "")) + tramo(r.bob ? "M236 266V204" : "M236 266L254 212", m)
        + tramo("M236 266V318", m || (viva("R2") ? "tension" : "")) + tramo("M262 286H282", m) + tramo("M300 240V268", m); }
    for (const k of ks) {
      const [cx, cy, v] = U.cen[k]!, s = camino.get("s" + k), rv = s && s[0] === k + "2";
      const e1 = v ? `${cx} ${cy - 24}` : `${cx - 24} ${cy}`, e2 = v ? `${cx} ${cy + 24}` : `${cx + 24} ${cy}`, p1 = U.pos[k + "1"]!.join(" "), p2 = U.pos[k + "2"]!.join(" ");
      const est = (b: string) => (s ? "corre" : viva(b) ? "tension" : "");
      f += tramo(rv ? `M${e1}L${p1}` : `M${p1}L${e1}`, est(k + "1")) + tramo(rv ? `M${p2}L${e2}` : `M${e2}L${p2}`, est(k + "2"));
    }
    $("fijos").innerHTML = f;
    let h = "";
    cables.forEach(([a, b], i) => {
      const dir = camino.get("c" + i), d = dir ? curva(dir[0], dir[1]) : curva(a, b);
      h += cablePx(CABLES[i % CABLES.length]!, d) + (dir ? `<path class="corre" d="${d}"/>` : viva(a) ? `<path class="tension" d="${d}"/>` : "")
        + `<path class="toca${quitar === 1 && modo === "cablear" ? " brilla" : ""}" data-cable="${i}" d="${d}" tabindex="0" role="button" aria-label="Cable de ${a} a ${b}: tócalo para quitarlo"/>`;
    });
    if (!cables.length && niv === 0 && modo === "cablear") h += `<path class="guia hueco" d="${curva("P", "A1")}"/>`;
    $("cond").innerHTML = h;
    $("bornes").innerHTML = bornesCompuertaTecnico(niv).map((b) => bornePx(b, U.pos[b]!, sel === b)).join("");
    const c = cerradosTecnico(niv, pres);
    $("simb").innerHTML = N.nc ? simb(140, 151, false, c.includes("A")) + simb(140, 310, false, c.includes("B")) + simb(200, 230, true, c.includes("E"), true) : "";
    const q = r.quema, [hx, hy] = !q ? [0, 0] : q.que === "pulsador" ? U.cen[q.k]! : q.que === "bobina" ? [192, 200] : [300, 172];
    $("humos").innerHTML = q ? `<image href="${HUMO[3]}" x="${hx - 20}" y="${hy - 46}" width="36" height="36"/><image href="${HUMO[2]}" x="${hx - 2}" y="${hy - 58}" width="28" height="28"/>` : "";
    for (const g of esc.querySelectorAll<SVGGElement>(".pul")) { const k = g.dataset.p!; g.classList.toggle("on", ap(k)); g.classList.toggle("flujo", camino.has("s" + k)); }
    esc.classList.toggle("abierta", abre);
    mesa.cuadrilla?.({ letras: ks.join("").slice(0, 2), pulsados: pres.slice(0, 2), abre, presentes: true, espacio: N.fondo === "espacio", fija: false });
    esc.classList.toggle("bob", r.bob);
    esc.classList.toggle("humea", !!q);
    if (!N.rele) { $("led").setAttribute("href", abre ? "arte/piezas/led/led_rojo_brillante.png" : "arte/piezas/led/led_rojo_apagado.png"); $("halo").setAttribute("opacity", abre ? "1" : "0"); }
    for (const k of ks) $("cand" + k).setAttribute("aria-pressed", String(candado[k]));
    probarBtn.textContent = modo === "probar" && filaT >= 0 ? `FILA ${filaT + 1} DE 8` : armado() ? ARMADO : "PROBAR";
    pintaTabla(modo === "cablear" ? pres.reduce((s, v) => s * 2 + +v, 0) : -1);
  }

  // PROBAR: el juego recorre las 8 filas solo con los candados; se para en la primera que falla
  function probar() {
    if (modo !== "cablear") return;
    if (quitar === 1) quitar = 2;
    mesa.quitarFallo();
    modo = "probar"; sel = null; marcas = Array(8).fill(null); filaMal = -1; filaT = -1; fallo = null; probarBtn.disabled = true;
    for (const k of ks) toques[k]!.clear();
    sonar("elegir"); pinta();
    luego(() => fila(0), 250);
  }
  function fila(i: number) {
    if (i === 8) return gana();
    const req = filaTabla(i);
    filaT = i; ks.forEach((k, j) => { candado[k] = req[j]!; });
    const r = circuitoTecnico(niv, cables, cerradosTecnico(niv, req)), ok = !r.quema && r.abre === N.regla(req);
    marcas[i] = ok; pinta();
    if (ok) { sonar("beep"); luego(() => fila(i + 1), FILA_MS); return; }
    filaMal = i; fallo = { i, req, abre: r.abre, bob: r.bob, quema: r.quema }; pinta();
    mesa.probar(jugadaCompuerta(cables)); // el árbitro recalcula: «mal» o «se quema»
    esc.classList.add(r.abre ? "alarma" : "choca"); if (r.abre && N.fondo === "espacio") esc.classList.add("succion");
    sonar(r.quema ? "quemada" : "rechazo"); mesa.pistaNueva();
    mesa.accidente?.(motivoBahia(!!r.quema, r.abre, N.fondo === "espacio", req));
    luego(() => {
      esc.classList.remove("alarma", "choca", "succion");
      const primera = !quitar; if (primera) quitar = 1;
      for (const k of ks) candado[k] = false;
      modo = "cablear"; filaT = -1; probarBtn.disabled = false; pinta();
      mesa.cartel(`FILA ${i + 1}: ${r.quema ? "¡SE QUEMÓ!" : r.abre ? "ABRIÓ Y NO DEBÍA" : "NO ABRIÓ Y DEBÍA"}`, diagnosticoTecnico(niv, fallo!) + (primera ? " Toca un cable para quitarlo." : ""));
    }, FALLO_MS);
  }
  function gana() {
    filaT = -1; modo = "hecho"; pinta(); // los candados siguen en la última fila: la puerta queda abierta
    sonar("correcto");
    mesa.probar(jugadaCompuerta(cables)); // el árbitro lo confirma y el taller muestra el logro y despacha la nave
  }

  // ---- gestos (como Novato): arrastrar (o tocar y tocar) entre bornes; mantener pulsadores con varios dedos
  const punto = (ev: PointerEvent) => { const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(esc.getScreenCTM()!.inverse()); return [p.x, p.y] as const; };
  const bornes = bornesCompuertaTecnico(niv), cerca = (x: number, yy: number) => borneCerca(bornes, U.pos, x, yy);
  const conecta = (a: string, b: string) => {
    if (conectarTec(cables, a, b)) { marcas = Array(8).fill(null); filaMal = -1; sonar("cable"); }
    else if (cables.length >= TOPE_CABLES_TEC) mesa.cartel(`MÁXIMO ${TOPE_CABLES_TEC} CABLES`, "Toca un cable para quitarlo.", "info");
  };
  const quita = (i: number) => { cables.splice(i, 1); sel = null; marcas = Array(8).fill(null); filaMal = -1; if (quitar === 1) quitar = 2; sonar("clic"); pinta(); };
  const tocaBorne = (b: string) => { const r = tocarBorne(sel, b); sel = r.sel; if (r.une) conecta(...r.une); pinta(); if (!r.une && !sel) { senalSoltado(esc, U.pos[b]!); sonar("clic"); } };
  esc.addEventListener("pointerdown", (ev) => {
    const t = (ev.target as Element).closest<SVGElement>("[data-p],[data-b],[data-cable]");
    if (t) ev.preventDefault();
    if (modo !== "cablear") return;
    // geometría, no DOM (auditoría táctil del 15-dic): los círculos de los bornes tapaban el pulsador y los cables cortos (solo se quitaban en ~4 px).
    // El borne gana a ≤ 16; el cable, a ≤ 24 de su curva (~22 px)
    const pt = punto(ev), kp = pulsadorEn(U.cen, ks, ...pt, 26, 30) ?? t?.dataset.p;
    if (kp) { ev.preventDefault(); toques[kp]!.add(ev.pointerId); esc.querySelector(`[data-p="${kp}"]`)?.setPointerCapture?.(ev.pointerId); sonar("clic"); pinta(); return; }
    const q = queTocaEn(bornes, U.pos, cables.map(([a, b]) => [U.pos[a]!, ...rutaTec(niv, a, b), U.pos[b]!]), ...pt, Math.max(16, BORNE_PX / esc.getScreenCTM()!.a), 24);
    if (!q) { if (sel) { sel = null; pinta(); } return; } // toque en vacío: suelta el borne elegido
    ev.preventDefault();
    if ("cable" in q) return quita(q.cable);
    arrastre = { b: q.borne, id: ev.pointerId }; esc.setPointerCapture?.(ev.pointerId);
  });
  esc.addEventListener("pointermove", (ev) => {
    if (!arrastre || ev.pointerId !== arrastre.id) return;
    const [x, yy] = punto(ev), [ax, ay] = U.pos[arrastre.b]!;
    $("temp").setAttribute("d", `M${ax} ${ay}L${x} ${yy}`);
    marcaDestino(esc, cerca(x, yy), arrastre.b);
  });
  const suelta = (ev: PointerEvent) => {
    let cambio = false;
    for (const k in toques) cambio = toques[k]!.delete(ev.pointerId) || cambio;
    if (arrastre && ev.pointerId === arrastre.id) {
      const b = ev.type === "pointerup" ? cerca(...punto(ev)) : null;
      if (b && b !== arrastre.b) { conecta(arrastre.b, b); sel = null; } else if (b === arrastre.b) tocaBorne(b);
      arrastre = null; $("temp").setAttribute("d", ""); cambio = true;
    }
    if (cambio) pinta();
  };
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"] as const) esc.addEventListener(t, suelta);
  esc.addEventListener("keydown", (ev) => {
    const d = (ev.target as SVGElement).dataset ?? {}, tecla = ev.key === " " || ev.key === "Enter";
    if (!tecla && !(d.cable && (ev.key === "Delete" || ev.key === "Backspace"))) return;
    ev.preventDefault();
    if (modo !== "cablear" || ev.repeat) return;
    if (d.p) { if (!toques[d.p]!.has("tecla")) { toques[d.p]!.add("tecla"); pinta(); } return; }
    if (d.cable) return quita(+d.cable);
    if (d.b) { tocaBorne(d.b); esc.querySelector<SVGElement>(`[data-b="${d.b}"]`)?.focus(); }
  });
  esc.addEventListener("keyup", (ev) => { const k = (ev.target as SVGElement).dataset?.p; if (k) { toques[k]!.delete("tecla"); pinta(); } });
  for (const k of ks) alTocar($<HTMLElement>("cand" + k), () => { if (modo !== "cablear") return; candado[k] = !candado[k]; sonar(candado[k] ? "elegir" : "clic"); pinta(); });
  const armado = probarEnDos(probarBtn, probar); // dos toques; al soltar dentro: responde al segundo dedo y deslizar fuera lo cancela
  pinta();

  return {
    cuadro(dt) {
      reloj += dt * 1000;
      for (const t of timers.filter((t) => t.en <= reloj)) { timers.splice(timers.indexOf(t), 1); t.f(); }
    },
    veredicto(v) {
      if (v === "correcto" || modo !== "hecho") return; // el fallo ya se mostró al probar
      for (const k of ks) candado[k] = false;
      modo = "cablear"; probarBtn.disabled = false; pinta();
      mesa.cartel("¡LA COMPUERTA FALLÓ!", "El árbitro no la dio por buena. Revisa los cables.");
    },
    pista: (n) => N.pistas[Math.min(n, N.pistas.length) - 1]!,
    diagnostico: () => fallo && diagnosticoTecnico(niv, fallo),
    nombre: N.nom, meta: N.meta, sub: N.sub, sinTabla: true,
    logro: () => ({ titulo: "¡COMPUERTA LISTA!", texto: N.logro, nota: N.aprende }),
  };
}
