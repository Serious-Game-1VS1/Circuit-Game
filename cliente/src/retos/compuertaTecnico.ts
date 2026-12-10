/**
 * Mecánica «compuerta», modo TÉCNICO (boceto propuestas/BOCETO-COMPUERTA-TECNICO.html; contrato handoff/tecnico-contrato.md).
 * La regla viene como tabla de verdad de 8 filas (la fila que se está pulsando se ilumina). PROBAR recorre solo las 8 filas con los candados,
 * marca ✓/✗ y se para en la primera que falla: manda la jugada (el árbitro la recalcula: «mal» o «se quema») y explica qué camino sobra o
 * falta sin dar el cableado. Si cumple las 8, manda la jugada y el árbitro la confirma. Física y textos: engine/ejercicios/compuertaTecnico.ts.
 * Reutiliza de Novato (retos/compuerta.ts) los estilos, los colores, los tramos y la ruta de los cables; sin `costoPista`; sin botón TABLA.
 * Lo puro: test/compuertaTecnico.test.ts.
 */
import { cerradosTecnico, circuitoTecnico, filaTabla, jugadaCompuerta, nivCompuertaTecnico, bornesCompuertaTecnico, type EjCompuertaTecnico, type FalloFila } from "../../../spike/src/engine/ejercicios";
import type { ZonaView } from "../../../spike/src/protocol";
import { sonar } from "../audio";
import { borneCerca, CABLES, COL, estrellas, rutaCable, tocarBorne, tramo } from "./compuerta";
import type { Mesa, Vista } from "./dibujo";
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
  if (f.quema) return f.quema.que === "fuentes" ? "Uniste el circuito de 5 V con el de 12 V. Deben ir separados: solo el relé pasa la orden de uno a otro."
    : f.quema.que === "bobina" ? "A la bobina K le llegaron 12 V y es de 5 V: se quemó. La bobina va en el circuito de los pulsadores."
    : `${quien}, el pulsador ${f.quema.k} se quemó: la corriente del motor (400 mA) pasó por él y solo aguanta 100 mA. Por el circuito de 12 V solo debe pasar el contacto del relé.`;
  if (L.rele && f.abre && !f.bob) return `${quien}, el motor giró sin que el relé se activara: hay un camino de 12 V hasta el motor que no pasa por el contacto R1-R2.`;
  if (L.rele && !f.abre && f.bob) return `${quien}, la bobina se activó, pero el motor no giró: falta el camino de 12 V hasta el motor a través del contacto R1-R2.`;
  const dest = L.rele ? "la bobina K" : "la resistencia", nc = !!L.nc && c.includes(L.nc);
  if (f.abre) {
    if (L.nc && !nc) return `${quien}, la puerta abrió y la tabla dice NO: la corriente encontró un camino que no pasa por E, así que el paro no corta nada.`;
    return `${quien}, ${L.rele ? "el relé se activó" : "la puerta abrió"} y la tabla dice NO: la corriente llegó a ${dest} sin pasar por ${ni(a)}.` + (nc ? " Ojo: E es NC y conduce sin pulsarlo." : "");
  }
  return `${quien}, ${L.rele ? "el relé no se activó" : "la puerta no abrió"} y la tabla dice SÍ: falta un camino hasta ${dest} que pase solo por ${y(c)}.` + (nc ? " (E conduce porque no está pulsado.)" : "");
}
/** Añade el cable a–b si no está, no es un bucle y cabe. */
export const conectarTec = (cables: Cable[], a: string, b: string) =>
  a !== b && cables.length < TOPE_CABLES_TEC && !cables.some(([u, v]) => (u === a && v === b) || (u === b && v === a)) ? (cables.push([a, b]), true) : false;

// ------------------------------------------------------------------ dibujo
const HUMO = [0, 1, 2, 3].map((i) => `arte/fallos/humo_negro_${i}.png`);
/** Símbolo de contacto (también lo usa el Maestro): la barra toca los dos puntos cuando el contacto está cerrado. */
export const simb = (x: number, yy: number, nc: boolean, cerrado: boolean, izq = false) => `<g transform="translate(${x} ${yy})"><path d="M-14 0h7M7 0h7" stroke="#a6aec9" stroke-width="2"/><circle cx="-6" r="2.5" fill="#a6aec9"/><circle cx="6" r="2.5" fill="#a6aec9"/>
  <path d="M-9 ${cerrado ? -2.5 : -8}h18M0 ${cerrado ? -2.5 : -8}v-5" stroke="${cerrado ? "#6fd39a" : "#f2ecdd"}" stroke-width="2.5"/>
  <text x="${izq ? -17 : 17}" y="4" text-anchor="${izq ? "end" : "start"}" font-size="11" fill="${nc ? "#ff7a66" : "#a6aec9"}">${nc ? "NC" : "NA"}</text></g>`;

/** Puerta a la izquierda (la de Novato, más estrecha); a la derecha va la tabla. También la usa el Maestro. */
export function escena(f: string, nota: string) {
  const hueco = f === "espacio" ? `<rect x="140" y="18" width="80" height="94" fill="#03040a"/><g class="estrellas">${estrellas(14, 80, 94, 140, 18)}</g>`
    : f === "capsula" ? `<rect x="140" y="18" width="80" height="94" fill="#163826"/><rect x="146" y="60" width="68" height="40" fill="#24583b"/><path d="M160 44h30l-8-8M190 44l-8 8" stroke="#6fd39a" stroke-width="4" fill="none"/>`
    : `<rect x="140" y="18" width="80" height="94" fill="#10264a"/><rect x="148" y="30" width="64" height="26" fill="#2f6bd6"/><path d="M152 46l10-8 10 6 12-10 12 8 10-4" stroke="#bfe0ff" stroke-width="2" fill="none"/><rect x="152" y="72" width="56" height="10" fill="#1d3a6a"/>`;
  const humo = f === "capsula" ? HUMO.map((h, i) => `<image class="humo" href="${h}" x="${4 + i * 26}" y="${18 + (i % 2) * 12}" width="30" height="30"/>`).join("") : "";
  return `<rect x="0" y="-26" width="158" height="150" rx="10" fill="#1b2140"/>
  <g fill="#232b52">${[0, 1, 2].map((i) => `<rect x="${4 + i * 52}" y="0" width="46" height="104"/>`).join("")}</g>
  <text x="79" y="-10" text-anchor="middle" font-size="12" fill="#a6aec9">${nota}</text>
  <rect x="0" y="112" width="158" height="12" fill="#2d3866"/><rect x="0" y="112" width="158" height="2" fill="#4a5580"/>
  <g transform="translate(-101 0)">
    <clipPath id="cptHueco"><rect x="140" y="18" width="80" height="94"/></clipPath>
    <rect x="133" y="11" width="94" height="101" fill="#4a5580"/><rect x="133" y="11" width="94" height="4" fill="#8a93b8"/>
    <g clip-path="url(#cptHueco)">${hueco}
      <g class="hoja" id="hojaI"><rect x="140" y="18" width="40" height="94" fill="#8a93b8"/><rect x="140" y="18" width="40" height="94" fill="none" stroke="#5a6390" stroke-width="2"/><path d="M174 18v94" stroke="#ffcf5c" stroke-width="6" stroke-dasharray="8 8"/></g>
      <g class="hoja" id="hojaD"><rect x="180" y="18" width="40" height="94" fill="#8a93b8"/><rect x="180" y="18" width="40" height="94" fill="none" stroke="#5a6390" stroke-width="2"/><path d="M186 18v94" stroke="#ffcf5c" stroke-width="6" stroke-dasharray="8 8"/></g></g>
    <circle id="lampara" cx="180" cy="6" r="5" stroke="#05070f" stroke-width="2"/>
    ${f === "espacio" ? `<g transform="translate(110 94)"><g id="caja"><rect width="18" height="18" fill="#a8743a" stroke="#05070f" stroke-width="2"/><path d="M2 2l14 14M16 2L2 16" stroke="#6b4520" stroke-width="2"/></g></g>` : ""}
    <image id="nopasa" href="arte/herramientas/icono_no_pasa.png" x="162" y="40" width="36" height="36"/>
  </g>${humo}
  <rect id="alarma" x="0" y="-26" width="158" height="150" rx="10"/>`;
}
function placa(nivel: number, L: Lugar) {
  const N = nivCompuertaTecnico(nivel);
  const pul = [...N.p].map((k) => { const [cx, cy] = L.cen[k]!, nc = N.nc.includes(k);
    return `<g class="pul" data-p="${k}" tabindex="0" role="button" aria-label="Pulsador ${k}${nc ? ", normalmente cerrado" : ""}: mantenlo pulsado">
      <circle class="hit" cx="${cx}" cy="${cy}" r="30"/><circle class="pide" cx="${cx}" cy="${cy}" r="29"/>
      <rect x="${cx - 24}" y="${cy - 24}" width="48" height="48" rx="6" fill="${nc ? "#ffcf5c" : "#2a2f45"}" stroke="${nc ? "#05070f" : "#4a5580"}" stroke-width="2"/>
      ${[[-18, -18], [14, -18], [-18, 14], [14, 14]].map(([dx, dy]) => `<rect x="${cx + dx!}" y="${cy + dy!}" width="4" height="4" fill="${nc ? "#5a4428" : "#8a93b8"}"/>`).join("")}
      <circle class="anillo" cx="${cx}" cy="${cy}" r="${nc ? 21 : 19}"/>
      <g class="tapa"><circle cx="${cx}" cy="${cy}" r="${nc ? 18 : 16}" fill="${COL[k]}"/><circle cx="${cx - 5}" cy="${cy - 5}" r="4" fill="#fff8"/>
      <text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="14" fill="${nc ? "#fff" : "#14182b"}">${k}</text></g></g>`; }).join("");
  const fondo = `<pattern id="cptAgujeros" width="12" height="12" patternUnits="userSpaceOnUse"><rect x="5" y="5" width="2" height="2" fill="#262f55"/></pattern>
  <rect x="0" y="130" width="336" height="206" rx="10" fill="#0e1120"/><rect x="0" y="130" width="336" height="206" rx="10" fill="url(#cptAgujeros)"/>
  <rect x="14" y="158" width="40" height="128" rx="4" fill="#2d3659" stroke="#05070f" stroke-width="2"/><rect x="24" y="152" width="20" height="8" fill="#8a93b8"/>
  <text x="34" y="180" text-anchor="middle" font-size="16" fill="#ff7a66">+</text><text x="34" y="280" text-anchor="middle" font-size="16" fill="#a6aec9">−</text>
  <text x="34" y="228" text-anchor="middle" font-size="13" fill="#ffcf5c" transform="rotate(-90 34 224)">5 V</text>`;
  const resto = `${pul}<g id="simb"></g><g id="humos"></g><path id="temp" class="guia" d=""/><g id="bornes"></g>`;
  if (!N.rele) return fondo + `<circle id="halo" cx="316" cy="253" r="20" fill="#ff5a4e" opacity="0"/><g id="fijos"></g><g id="cond"></g>
  <image href="arte/piezas/resistencia/resistencia_220.png" x="298" y="176" width="36" height="28" transform="rotate(90 316 190)"/>
  <image id="led" href="arte/piezas/led/led_rojo_apagado.png" x="299" y="236" width="34" height="34"/>
  <text x="304" y="141" text-anchor="end" font-size="10" fill="#a6aec9">220 Ω</text>${resto}`;
  // relé: los cables van DEBAJO de su caja (si alguno no puede rodearla, no tapa la bobina ni el contacto)
  return fondo + `
  <rect x="276" y="158" width="48" height="84" rx="4" fill="#2d3659" stroke="#05070f" stroke-width="2"/><rect x="290" y="152" width="20" height="8" fill="#8a93b8"/>
  <text x="300" y="176" text-anchor="middle" font-size="16" fill="#ff7a66">+</text><text x="300" y="236" text-anchor="middle" font-size="16" fill="#a6aec9">−</text>
  <text x="300" y="209" text-anchor="middle" font-size="13" fill="#ffcf5c" transform="rotate(-90 300 205)">12 V</text>
  <g id="cond"></g>
  <rect x="172" y="160" width="82" height="150" rx="6" fill="#1d2440" fill-opacity=".9" stroke="#4a5580" stroke-width="2"/>
  <text x="213" y="303" text-anchor="middle" font-size="10" fill="#a6aec9">RELÉ</text>
  <g id="fijos"></g>
  <path d="M200 234H232" stroke="#a6aec9" stroke-width="1.5" stroke-dasharray="3 3"/>
  <rect id="bobina" x="184" y="170" width="16" height="120" rx="3" stroke="#05070f" stroke-width="2"/>
  <path d="${Array.from({ length: 9 }, (_, i) => `M186 ${180 + i * 12}h12`).join("")}" stroke="#a6aec9" stroke-width="2"/>
  <circle cx="236" cy="200" r="3" fill="#d8dbe6"/><circle cx="236" cy="266" r="3" fill="#d8dbe6"/>
  <circle id="motor" cx="300" cy="286" r="18" stroke="#05070f" stroke-width="2"/><text x="300" y="291" text-anchor="middle" font-size="14" fill="#f2ecdd">M</text>
  <text x="300" y="321" text-anchor="middle" font-size="10" fill="#a6aec9">400 mA</text>
  <text class="rot" x="110" y="147" text-anchor="middle" font-size="10" fill="#a6aec9">máx. 100 mA</text>
  <text x="203" y="153" font-size="11" fill="#f2ecdd">K</text><text x="247" y="154" font-size="11" fill="#f2ecdd">R1</text><text x="247" y="322" font-size="11" fill="#f2ecdd">R2</text>${resto}`;
}

// ------------------------------------------------------------------ vista
export function compuertaTecnico(raiz: HTMLElement, z: ZonaView, mesa: Mesa): Vista {
  const ej = z.reto as EjCompuertaTecnico, niv = ej.nivel, N = nivCompuertaTecnico(niv), U = LUGAR[niv] ?? LUGAR[0]!, ks = [...N.p] as string[];
  raiz.innerHTML = `<section class="cp cpt"><svg class="escena" id="esc" viewBox="0 -26 336 362" aria-label="Compuerta, tabla de verdad y placa">${escena(N.fondo, N.nota)}<g id="tabla"></g>${placa(niv, U)}</svg>
    <div class="fila">${ks.map((k) => `<button class="cand" id="cand${k}" style="--c:${COL[k]}" aria-pressed="false" aria-label="Dejar pulsado ${k}"><img src="arte/ui/icono_candado.png" alt="">${k}${N.nc.includes(k) ? "<small>NC</small>" : ""}</button>`).join("")}<button id="probar">PROBAR</button></div></section>`;
  const $ = <T extends Element = HTMLElement>(id: string) => raiz.querySelector(`#${id}`) as T, esc = $<SVGSVGElement>("esc"), probarBtn = $<HTMLButtonElement>("probar");

  const cables: Cable[] = [];
  let modo: "cablear" | "probar" | "hecho" = "cablear", sel: string | null = null, arrastre: { b: string; id: number } | null = null;
  let marcas: (boolean | null)[] = Array(8).fill(null), filaT = -1, filaMal = -1, quitar = 0, fallo: FalloFila | null = null, reloj = 0;
  const timers: { en: number; f: () => void }[] = [];
  const luego = (f: () => void, ms: number) => timers.push({ en: reloj + ms, f });
  const toques: Record<string, Set<number | string>> = Object.fromEntries(ks.map((k) => [k, new Set()])), candado: Record<string, boolean> = Object.fromEntries(ks.map((k) => [k, false]));
  const ap = (k: string) => toques[k]!.size > 0 || candado[k]!;
  const curva = (a: string, b: string) => { const c = rutaTec(niv, a, b); return `M${U.pos[a]!.join(" ")}${c.length > 1 ? "C" : "Q"}${c.flat().join(" ")} ${U.pos[b]!.join(" ")}`; };

  function pintaTabla(vivo: number) {
    const cx = [179, 205, 231], h = [`<rect x="162" y="-26" width="174" height="150" rx="8" fill="#0e1120" stroke="#4a5580" stroke-width="2"/>`];
    for (let i = 0; i < 8; i++) h.push(`<rect class="renglon${i === vivo ? " vivo" : ""}${i === filaT ? " test" : ""}${i === filaMal ? " mal" : ""}" x="164" y="${-8 + i * 16}" width="170" height="16" rx="3"/>`);
    h.push(`<path d="M244 -24V122M298 -24V122M164 -8H334" stroke="#2d3866" stroke-width="1.5"/>`);
    ks.forEach((k, j) => h.push(`<text x="${cx[j]}" y="-12" text-anchor="middle" font-size="14" fill="${COL[k]}">${k}</text>`));
    h.push(`<text x="271" y="-12" text-anchor="middle" font-size="13" fill="#ffcf5c">¿ABRE?</text><text x="316" y="-12" text-anchor="middle" font-size="13" fill="#a6aec9">✓/✗</text>`);
    for (let i = 0; i < 8; i++) {
      const yy = -8 + i * 16 + 12.5, req = filaTabla(i), si = N.regla(req), m = marcas[i];
      req.forEach((v, j) => h.push(`<text x="${cx[j]}" y="${yy}" text-anchor="middle" font-size="13" fill="${v ? "#f2ecdd" : "#8a93b8"}">${+v}</text>`));
      h.push(`<text x="271" y="${yy}" text-anchor="middle" font-size="13" fill="${si ? "#6fd39a" : "#a6aec9"}">${si ? "SÍ" : "NO"}</text>`);
      if (m != null) h.push(`<text x="316" y="${yy}" text-anchor="middle" font-size="14" fill="${m ? "#6fd39a" : "#ff7a66"}">${m ? "✓" : "✗"}</text>`);
    }
    $("tabla").innerHTML = h.join("");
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
      h += `<path class="cable" stroke="${CABLES[i % CABLES.length]}" d="${d}"/>` + (dir ? `<path class="corre" d="${d}"/>` : viva(a) ? `<path class="tension" d="${d}"/>` : "")
        + `<path class="toca${quitar === 1 && modo === "cablear" ? " brilla" : ""}" data-cable="${i}" d="${d}" tabindex="0" role="button" aria-label="Cable de ${a} a ${b}: tócalo para quitarlo"/>`;
    });
    if (!cables.length && niv === 0 && modo === "cablear") h += `<path class="guia hueco" d="${curva("P", "A1")}"/>`;
    $("cond").innerHTML = h;
    $("bornes").innerHTML = bornesCompuertaTecnico(niv).map((b) => { const [x, yy] = U.pos[b]!, fuente = b === "P" || b === "P12";
      return `<g class="borne${sel === b ? " sel" : ""}" data-b="${b}" tabindex="0" role="button" aria-label="Borne ${b === "P" ? "+5 V" : b === "P12" ? "+12 V" : b === "N" ? "de la resistencia" : b === "MOT" ? "del motor" : b === "K" ? "de la bobina" : b}"><circle class="hit" cx="${x}" cy="${yy}" r="22"/><circle class="b" cx="${x}" cy="${yy}" r="8"/><circle cx="${x}" cy="${yy}" r="3" fill="#05070f"/>${fuente ? `<circle cx="${x}" cy="${yy}" r="11" fill="none" stroke="#ff5a4e" stroke-width="2"/>` : ""}</g>`; }).join("");
    const c = cerradosTecnico(niv, pres);
    $("simb").innerHTML = N.nc ? simb(140, 151, false, c.includes("A")) + simb(140, 310, false, c.includes("B")) + simb(200, 230, true, c.includes("E"), true) : "";
    const q = r.quema, [hx, hy] = !q ? [0, 0] : q.que === "pulsador" ? U.cen[q.k]! : q.que === "bobina" ? [192, 200] : [300, 172];
    $("humos").innerHTML = q ? `<image href="${HUMO[3]}" x="${hx - 20}" y="${hy - 46}" width="36" height="36"/><image href="${HUMO[2]}" x="${hx - 2}" y="${hy - 58}" width="28" height="28"/>` : "";
    for (const g of esc.querySelectorAll<SVGGElement>(".pul")) { const k = g.dataset.p!; g.classList.toggle("on", ap(k)); g.classList.toggle("flujo", camino.has("s" + k)); }
    esc.classList.toggle("abierta", abre);
    esc.classList.toggle("bob", r.bob);
    esc.classList.toggle("humea", !!q);
    if (!N.rele) { $("led").setAttribute("href", abre ? "arte/piezas/led/led_rojo_brillante.png" : "arte/piezas/led/led_rojo_apagado.png"); $("halo").setAttribute("opacity", abre ? ".35" : "0"); }
    for (const k of ks) $("cand" + k).setAttribute("aria-pressed", String(candado[k]));
    probarBtn.textContent = modo === "probar" && filaT >= 0 ? `FILA ${filaT + 1} DE 8` : "PROBAR";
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
  const tocaBorne = (b: string) => { const r = tocarBorne(sel, b); sel = r.sel; if (r.une) conecta(...r.une); pinta(); };
  esc.addEventListener("pointerdown", (ev) => {
    const t = (ev.target as Element).closest<SVGElement>("[data-p],[data-b],[data-cable]");
    if (t) ev.preventDefault();
    if (modo !== "cablear") return;
    if (t?.dataset.p) { toques[t.dataset.p]!.add(ev.pointerId); t.setPointerCapture?.(ev.pointerId); sonar("clic"); pinta(); return; }
    // como Novato: junto a un borne, el borne gana al trazo de sus cables; tocar y tocar se resuelve al soltar
    const sobre = t?.dataset.cable ? cables[+t.dataset.cable] : undefined; // sobre un cable, solo cuentan sus extremos (su tramo lo quita)
    const b = sobre ? borneCerca(sobre, U.pos, ...punto(ev)) : cerca(...punto(ev));
    if (!t && !b) { if (sel) { sel = null; pinta(); } return; } // toque en vacío: suelta el borne elegido
    ev.preventDefault();
    if (!b) return quita(+t!.dataset.cable!);
    arrastre = { b, id: ev.pointerId }; esc.setPointerCapture?.(ev.pointerId);
  });
  esc.addEventListener("pointermove", (ev) => {
    if (!arrastre || ev.pointerId !== arrastre.id) return;
    const [x, yy] = punto(ev), [ax, ay] = U.pos[arrastre.b]!;
    $("temp").setAttribute("d", `M${ax} ${ay}L${x} ${yy}`);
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
  for (const k of ks) $("cand" + k).onclick = () => { if (modo !== "cablear") return; candado[k] = !candado[k]; sonar(candado[k] ? "elegir" : "clic"); pinta(); };
  probarBtn.onclick = probar;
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
    logro: () => ({ titulo: "¡COMPUERTA LISTA!", texto: N.logro }),
  };
}
