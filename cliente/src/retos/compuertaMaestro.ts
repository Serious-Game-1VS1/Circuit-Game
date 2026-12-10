/**
 * Mecánica «compuerta», modo MAESTRO (boceto propuestas/BOCETO-COMPUERTA-MAESTRO.html). N1: rejilla 4×4 y tope de 7 cables; N2: la avería
 * sorteada ya cableada, su informe (✓/✗ atenuados) y el botón NA⇄NC, tope de 3 cambios; N3: relé con dos contactos (R y Q) y la secuencia de
 * 6 pasos con memoria. PROBAR recorre filas o pasos solo y se para en la primera que falla; si cumple todas pero se pasa del tope, también falla.
 * Cada fallo manda la jugada (el árbitro dice «mal» o «se quema» y, con cuenta atrás, resta 15 s). Física y textos: engine/ejercicios/compuertaMaestro.ts.
 * Reutiliza del Técnico la puerta, el símbolo NA/NC, el tope de cables y sus estilos (.cpt); de Novato, tramos y ruta de los cables.
 * Lo puro: test/compuertaMaestro.test.ts.
 */
import { bornesCompuertaMaestro, cambiosMaestro, cerradosMaestro, circuitoMaestro, corridaMaestro, debeMaestro, filasMaestro, informeAveria, jugadaMaestro, nivCompuertaMaestro, pulsadosMaestro, textosMaestro, topeMaestro, averiaDe, type EjCompuertaMaestro, type FilaMaestro } from "../../../spike/src/engine/ejercicios";
import type { ZonaView } from "../../../spike/src/protocol";
import { sonar } from "../audio";
import { borneCerca, CABLES, COL, rutaCable, tocarBorne, tramo } from "./compuerta";
import { conectarTec, escena, LUGAR, simb, TOPE_CABLES_TEC } from "./compuertaTecnico";
import type { Mesa, Vista } from "./dibujo";
import "./compuertaTecnico.css";
import "./compuertaMaestro.css";

type Cable = [string, string];
type Lugar = { pos: Record<string, [number, number]>; cen: Record<string, [number, number, number]>; techo: number; obst: number[][]; rot: number[][] };
export const COLM: Record<string, string> = { ...COL, D: "#ffb04a", M: "#6fd39a", S: "#ff5a4e" };
const PILA5 = [12, 158, 56, 288], LED = [294, 166, 336, 274];
/** Bornes y pulsadores (viewBox 0 -26 336 362; la placa ocupa y 130..336). N2 es la placa del paro del Técnico. */
export const LUGAR_M: Lugar[] = [
  { pos: { P: [34, 144], N: [316, 150], A1: [74, 186], A2: [146, 186], B1: [74, 270], B2: [146, 270], C1: [186, 186], C2: [258, 186], D1: [186, 270], D2: [258, 270] },
    cen: { A: [110, 186, 0], B: [110, 270, 0], C: [222, 186, 0], D: [222, 270, 0] }, techo: 142, obst: [], rot: [PILA5, LED] },
  LUGAR[1]!,
  { pos: { P: [34, 144], S1: [70, 196], S2: [150, 196], M1: [70, 286], M2: [150, 286], K: [186, 150], R1: [218, 150], R2: [218, 318], Q1: [252, 150], Q2: [252, 318], P12: [300, 144], MOT: [272, 286] },
    cen: { S: [110, 196, 0], M: [110, 286, 0] }, techo: 136, obst: [[166, 160, 262, 310], [276, 154, 324, 244], [278, 264, 322, 310]], rot: [PILA5] },
];
const RELE = ["K", "R1", "R2", "Q1", "Q2"];
/** Cajas que esquiva el cable a–b: pulsadores, piezas, rótulos y los demás bornes. Un cable al relé puede pasar por DEBAJO de su caja (se dibuja
 *  antes, como en el Técnico): K, R1 y Q1 quedan a 33 px y no hay pasillo por arriba para llegar a R1 desde la izquierda. */
export function cajasMae(nivel: number, a: string, b: string): number[][] {
  const U = LUGAR_M[nivel] ?? LUGAR_M[0]!, alRele = RELE.includes(a) || RELE.includes(b);
  return Object.values(U.cen).map(([x, yy]) => [x - 28, yy - 28, x + 28, yy + 28]).concat(alRele ? U.obst.slice(1) : U.obst, U.rot,
    Object.entries(U.pos).filter(([k]) => k !== a && k !== b).map(([, [x, yy]]) => [x - 11, yy - 11, x + 11, yy + 11]));
}
export function rutaMae(nivel: number, a: string, b: string) {
  const U = LUGAR_M[nivel] ?? LUGAR_M[0]!, [m, n] = [a, b].sort() as [string, string];
  const c = rutaCable(`m${nivel}${m}-${n}`, U.pos[m]!, U.pos[n]!, cajasMae(nivel, m, n), U.techo, 334);
  return a === m ? c : [...c].reverse();
}
const FALLO_MS = 1500;

// ------------------------------------------------------------------ lógica pura (test/compuertaMaestro.test.ts)
const y = (l: readonly string[]) => (l.length > 1 ? l.slice(0, -1).join(", ") + " y " + l.at(-1) : l[0] ?? "");
const ni = (l: readonly string[]) => (l.length > 1 ? l.slice(0, -1).join(", ") + " ni " + l.at(-1) : l[0] ?? "");
/** Qué falló en la primera fila (o paso) mala, sin dar el cableado. `nc`: pulsadores puestos NC. */
export function diagnosticoMaestro(nivel: number, f: FilaMaestro, nc: string): string {
  const L = nivCompuertaMaestro(nivel), p = [...L.p];
  if (f.quema) return f.quema.que === "fuentes" ? "Uniste el circuito de 5 V con el de 12 V. Deben ir separados: solo el relé pasa la orden de uno a otro."
    : f.quema.que === "bobina" ? "A la bobina K le llegaron 12 V y es de 5 V: se quemó. La bobina va en el circuito de los pulsadores."
    : `En el paso ${f.i + 1}, el pulsador ${f.quema.k} se quemó: la corriente del motor (400 mA) pasó por él y solo aguanta 100 mA. Por el circuito de 12 V solo pasa un contacto del relé.`;
  if (L.rele) {
    const pa = `Paso ${f.i + 1}`, [mm, ss] = f.req;
    if (f.abre) {
      if (!f.bob) return `${pa}: el motor giró sin el relé: hay un camino de 12 V hasta el motor que no pasa por un contacto del relé.`;
      if (mm && ss) return `${pa} (MARCHA y PARO a la vez): giró. MARCHA llega a K sin pasar por PARO: el paro va antes que todo.`;
      if (ss) return `${pa} (PARO pulsado): el motor siguió. El contacto que mantiene el relé no pasa por PARO: se saltó el paro.`;
      return `${pa} (nada pulsado): giró. Hay un camino hasta K que no pasa por MARCHA ni por el contacto del relé.`;
    }
    if (f.bob) return `${pa}: el relé se activó, pero el motor no giró: falta el camino de 12 V por un contacto del relé hasta el motor.`;
    if (mm) return `${pa} (MARCHA pulsada): el relé no se activó. Falta un camino + → PARO → MARCHA → K.`;
    return `${pa} (soltaste MARCHA): el motor se paró. El relé no se mantiene: un contacto suyo debe dar a K otro camino, en paralelo con MARCHA.`;
  }
  const si = p.filter((_, i) => f.req[i]), quien = si.length ? `Con ${y(si)} pulsado${si.length > 1 ? "s" : ""}` : "Sin pulsar nada";
  const c = cerradosMaestro(L.p, nc, f.req), a = p.filter((k) => !c.includes(k)), paro = nivel === 1, ePul = paro && !!f.req[2];
  const malas = paro ? p.filter((k) => k !== "E" && nc.includes(k)) : [], ojo = malas.length ? ` Ojo: ${y(malas)} ${malas.length > 1 ? "eran" : "era"} NA y ${malas.length > 1 ? "estaban" : "estaba"} bien.` : "";
  if (f.abre) return `${quien}, la puerta abrió y la tabla dice NO: la corriente llegó a la resistencia sin pasar por ${ni(a)}.` + (ePul ? " Con el paro pulsado nada debería pasar: o E no corta al pulsarlo, o hay un camino que lo rodea." : "") + ojo;
  return `${quien}, la puerta no abrió y la tabla dice SÍ: falta un camino hasta la resistencia que pase solo por ${y(c)}.` + (paro && !ePul ? " E está suelto: un paro de emergencia debería conducir así." : "") + ojo;
}
/** Título y explicación cuando la tabla sale bien pero se pasa del tope. */
export function textoTope(t: { que: "cables" | "cambios"; n: number; max: number }): [string, string] {
  return t.que === "cables" ? [`CUMPLE, PERO CON ${t.n} CABLES`, `El pedido es de ${t.max} como mucho. Busca un punto que sirva a dos caminos a la vez.`]
    : [`FUNCIONA, PERO CON ${t.n} CAMBIOS`, `Se pedían ${t.max} como mucho. Un buen técnico halla la avería; no rehace todo.`];
}
/** NC ordenado como en la jugada (A, B, E). */
export const ncTexto = (nc: ReadonlySet<string>) => [..."ABE"].filter((k) => nc.has(k)).join("");

// ------------------------------------------------------------------ dibujo
const HUMO = [0, 1, 2, 3].map((i) => `arte/fallos/humo_negro_${i}.png`);
function pulsador(k: string, [cx, cy]: readonly number[], nc: boolean) {
  return `<g class="pul" data-p="${k}" tabindex="0" role="button" aria-label="Pulsador ${k}${nc ? ", normalmente cerrado" : ""}: mantenlo pulsado">
      <circle class="hit" cx="${cx}" cy="${cy}" r="30"/><circle class="pide" cx="${cx}" cy="${cy}" r="29"/>
      <rect x="${cx! - 24}" y="${cy! - 24}" width="48" height="48" rx="6" fill="${nc ? "#ffcf5c" : "#2a2f45"}" stroke="${nc ? "#05070f" : "#4a5580"}" stroke-width="2"/>
      ${[[-18, -18], [14, -18], [-18, 14], [14, 14]].map(([dx, dy]) => `<rect x="${cx! + dx!}" y="${cy! + dy!}" width="4" height="4" fill="${nc ? "#5a4428" : "#8a93b8"}"/>`).join("")}
      <circle class="anillo" cx="${cx}" cy="${cy}" r="${nc ? 21 : 19}"/>
      <g class="tapa"><circle cx="${cx}" cy="${cy}" r="${nc ? 18 : 16}" fill="${COLM[k]}"/><circle cx="${cx! - 5}" cy="${cy! - 5}" r="4" fill="#fff8"/>
      <text x="${cx}" y="${cy! + 5}" text-anchor="middle" font-size="14" fill="${nc ? "#fff" : "#14182b"}">${k}</text></g></g>`;
}
function placa(rele: boolean) {
  const fondo = `<pattern id="cpmAgujeros" width="12" height="12" patternUnits="userSpaceOnUse"><rect x="5" y="5" width="2" height="2" fill="#262f55"/></pattern>
  <rect x="0" y="130" width="336" height="206" rx="10" fill="#0e1120"/><rect x="0" y="130" width="336" height="206" rx="10" fill="url(#cpmAgujeros)"/>
  <rect x="14" y="158" width="40" height="128" rx="4" fill="#2d3659" stroke="#05070f" stroke-width="2"/><rect x="24" y="152" width="20" height="8" fill="#8a93b8"/>
  <text x="34" y="180" text-anchor="middle" font-size="16" fill="#ff7a66">+</text><text x="34" y="280" text-anchor="middle" font-size="16" fill="#a6aec9">−</text>
  <text x="34" y="228" text-anchor="middle" font-size="13" fill="#ffcf5c" transform="rotate(-90 34 224)">5 V</text>`;
  const resto = `<g id="puls"></g><g id="simb"></g><g id="humos"></g><path id="temp" class="guia" d=""/><g id="bornes"></g>`;
  if (!rele) return fondo + `<circle id="halo" cx="316" cy="253" r="20" fill="#ff5a4e" opacity="0"/><g id="fijos"></g><g id="cond"></g>
  <image href="arte/piezas/resistencia/resistencia_220.png" x="298" y="176" width="36" height="28" transform="rotate(90 316 190)"/>
  <image id="led" href="arte/piezas/led/led_rojo_apagado.png" x="299" y="236" width="34" height="34"/>
  <text x="304" y="141" text-anchor="end" font-size="10" fill="#a6aec9">220 Ω</text>${resto}`;
  return fondo + `
  <rect x="276" y="158" width="48" height="84" rx="4" fill="#2d3659" stroke="#05070f" stroke-width="2"/><rect x="290" y="152" width="20" height="8" fill="#8a93b8"/>
  <text x="300" y="176" text-anchor="middle" font-size="16" fill="#ff7a66">+</text><text x="300" y="236" text-anchor="middle" font-size="16" fill="#a6aec9">−</text>
  <text x="300" y="209" text-anchor="middle" font-size="13" fill="#ffcf5c" transform="rotate(-90 300 205)">12 V</text>
  <g id="cond"></g>
  <rect x="166" y="160" width="96" height="150" rx="6" fill="#1d2440" fill-opacity=".9" stroke="#4a5580" stroke-width="2"/>
  <text x="214" y="303" text-anchor="middle" font-size="10" fill="#a6aec9">RELÉ</text>
  <g id="fijos"></g>
  <path d="M194 234H252" stroke="#a6aec9" stroke-width="1.5" stroke-dasharray="3 3"/>
  <rect id="bobina" x="178" y="170" width="16" height="120" rx="3" stroke="#05070f" stroke-width="2"/>
  <path d="${Array.from({ length: 9 }, (_, i) => `M180 ${180 + i * 12}h12`).join("")}" stroke="#a6aec9" stroke-width="2"/>
  ${[218, 252].map((x) => `<circle cx="${x}" cy="200" r="3" fill="#d8dbe6"/><circle cx="${x}" cy="266" r="3" fill="#d8dbe6"/>`).join("")}
  <text x="226" y="238" font-size="11" fill="#f2ecdd">R</text><text x="240" y="252" font-size="11" fill="#f2ecdd">Q</text>
  <circle id="motor" cx="300" cy="286" r="18" stroke="#05070f" stroke-width="2"/><text x="300" y="291" text-anchor="middle" font-size="14" fill="#f2ecdd">M</text>
  <text x="300" y="321" text-anchor="middle" font-size="10" fill="#a6aec9">400 mA</text>
  <text class="rot" x="110" y="147" text-anchor="middle" font-size="10" fill="#a6aec9">máx. 100 mA</text>
  ${[["K", 186, 138], ["R1", 218, 138], ["Q1", 252, 138], ["R2", 218, 334], ["Q2", 252, 334]].map(([t, x, yy]) => `<text class="rot" x="${x}" y="${yy}" text-anchor="middle" font-size="10" fill="#f2ecdd">${t}</text>`).join("")}${resto}`;
}

// ------------------------------------------------------------------ vista
export function compuertaMaestro(raiz: HTMLElement, z: ZonaView, mesa: Mesa): Vista {
  const ej = z.reto as EjCompuertaMaestro, niv = ej.nivel, N = nivCompuertaMaestro(niv), T = textosMaestro(ej), U = LUGAR_M[niv] ?? LUGAR_M[0]!, ks = [...N.p] as string[];
  const nFilas = filasMaestro(niv), averia = niv === 1, inicial: Cable[] = averia ? averiaDe(ej).cables.map(([a, b]) => [a, b] as Cable) : [];
  const informe = averia ? informeAveria(ej) : [];
  raiz.innerHTML = `<section class="cp cpt cpm"><svg class="escena" id="esc" viewBox="0 -26 336 362" aria-label="Compuerta, ${N.rele ? "secuencia" : "tabla"} y placa">${escena(N.fondo, N.nota)}<text id="cuenta" x="57" y="121.5" text-anchor="middle"></text><g id="tabla"></g>${placa(N.rele)}</svg>
    <div class="fila">${ks.map((k) => `<button class="cand" id="cand${k}" style="--c:${COLM[k]}" aria-pressed="false" aria-label="Dejar pulsado ${k}"><img src="arte/ui/icono_candado.png" alt="">${k}<small></small></button>`).join("")}${averia ? `<button id="pieza" aria-pressed="false" aria-label="Cambiar una pieza entre NA y NC">NA⇄NC</button>` : ""}<button id="probar">PROBAR</button></div></section>`;
  const $ = <T extends Element = HTMLElement>(id: string) => raiz.querySelector(`#${id}`) as T, esc = $<SVGSVGElement>("esc"), probarBtn = $<HTMLButtonElement>("probar");

  const cables: Cable[] = inicial.map((c) => [...c] as Cable), nc = new Set<string>(averia ? averiaDe(ej).nc : N.nc);
  let modo: "cablear" | "probar" | "hecho" = "cablear", sel: string | null = null, arrastre: { b: string; id: number } | null = null, cambiaPieza = false, mem = false;
  let marcas: (boolean | null)[] = Array(nFilas).fill(null), filaT = -1, filaMal = -1, quitar = 0, fallo: FilaMaestro | null = null, tope: string | null = null, reloj = 0, corr: FilaMaestro[] = [];
  const timers: { en: number; f: () => void }[] = [];
  const luego = (f: () => void, ms: number) => timers.push({ en: reloj + ms, f });
  const toques: Record<string, Set<number | string>> = Object.fromEntries(ks.map((k) => [k, new Set()])), candado: Record<string, boolean> = Object.fromEntries(ks.map((k) => [k, false]));
  const ap = (k: string) => toques[k]!.size > 0 || candado[k]!;
  const ncs = () => [...nc].join(""), jugada = () => jugadaMaestro(cables, averia ? ncTexto(nc) : undefined);
  const curva = (a: string, b: string) => { const c = rutaMae(niv, a, b); return `M${U.pos[a]!.join(" ")}${c.length > 1 ? "C" : "Q"}${c.flat().join(" ")} ${U.pos[b]!.join(" ")}`; };
  const pintaPuls = () => { $("puls").innerHTML = ks.map((k) => pulsador(k, U.cen[k]!, nc.has(k))).join(""); };
  const limpia = () => { marcas = Array(nFilas).fill(null); filaMal = -1; };

  function pintaTabla(vivo: number) {
    const h = [`<rect x="162" y="-26" width="174" height="150" rx="8" fill="#0e1120" stroke="#4a5580" stroke-width="2"/>`];
    if (ks.length === 4) { // rejilla 4×4: AB por filas, CD por columnas (00, 01, 10, 11)
      const et = ["00", "01", "10", "11"];
      h.push(`<text x="165" y="-15" font-size="10" fill="#a6aec9">CD→</text><text x="165" y="-4" font-size="10" fill="#a6aec9">AB↓</text>`);
      et.forEach((t, j) => h.push(`<text x="${216 + j * 33}" y="-11" text-anchor="middle" font-size="11"><tspan fill="${COLM.C}">${t[0]}</tspan><tspan fill="${COLM.D}">${t[1]}</tspan></text>`,
        `<text x="182" y="${13 + j * 30}" text-anchor="middle" font-size="11"><tspan fill="${COLM.A}">${t[0]}</tspan><tspan fill="${COLM.B}">${t[1]}</tspan></text>`));
      for (let i = 0; i < 16; i++) {
        const x = 200 + (i & 3) * 33, yy = -6 + (i >> 2) * 30, si = debeMaestro(niv, i), m = marcas[i];
        h.push(`<rect class="celda${i === vivo ? " vivo" : ""}${m === true ? " ok" : ""}${i === filaMal ? " mal" : ""}${i === filaT ? " test" : ""}" x="${x + 1}" y="${yy + 1}" width="31" height="28" rx="3"/>`,
          `<text x="${x + 16.5}" y="${yy + 19}" text-anchor="middle" font-size="11" fill="${si ? "#6fd39a" : "#6d7699"}">${si ? "SÍ" : "NO"}</text>`);
        if (m != null) h.push(`<text x="${x + 28}" y="${yy + 10}" text-anchor="middle" font-size="10" fill="${m ? "#6fd39a" : "#ff7a66"}">${m ? "✓" : "✗"}</text>`);
      }
      $("tabla").innerHTML = h.join(""); return;
    }
    const sec = N.rele, cx = sec ? [205, 231] : [179, 205, 231];
    for (let i = 0; i < nFilas; i++) h.push(`<rect class="renglon${i === vivo ? " vivo" : ""}${i === filaT ? " test" : ""}${i === filaMal ? " mal" : ""}${marcas[i] == null && informe[i] === false ? " antes" : ""}" x="164" y="${-8 + i * 16}" width="170" height="16" rx="3"/>`);
    h.push(`<path d="M244 -24V${-8 + nFilas * 16}M298 -24V${-8 + nFilas * 16}M164 -8H334" stroke="#2d3866" stroke-width="1.5"/>`);
    if (sec) h.push(`<text x="179" y="-12" text-anchor="middle" font-size="11" fill="#a6aec9">PASO</text>`);
    ks.forEach((k, j) => h.push(`<text x="${cx[j]}" y="-12" text-anchor="middle" font-size="14" fill="${COLM[k]}">${k}</text>`));
    h.push(`<text x="271" y="-12" text-anchor="middle" font-size="12" fill="#ffcf5c">${sec ? "¿GIRA?" : "¿ABRE?"}</text><text x="316" y="-12" text-anchor="middle" font-size="${informe.length ? 9 : 13}" fill="#a6aec9">${informe.length ? "INFORME" : "✓/✗"}</text>`);
    for (let i = 0; i < nFilas; i++) {
      const yy = -8 + i * 16 + 12.5, req = pulsadosMaestro(niv, i), si = debeMaestro(niv, i), m = marcas[i];
      if (sec) h.push(`<text x="179" y="${yy}" text-anchor="middle" font-size="13" fill="#a6aec9">${i + 1}</text>`);
      req.forEach((v, j) => h.push(`<text x="${cx[j]}" y="${yy}" text-anchor="middle" font-size="13" fill="${v ? "#f2ecdd" : "#8a93b8"}">${+v}</text>`));
      h.push(`<text x="271" y="${yy}" text-anchor="middle" font-size="13" fill="${si ? "#6fd39a" : "#a6aec9"}">${si ? "SÍ" : "NO"}</text>`);
      const v = m ?? informe[i]; // sin prueba nueva, se ve el informe de la avería (atenuado)
      if (v != null) h.push(`<text x="316" y="${yy}" text-anchor="middle" font-size="14" fill="${v ? "#6fd39a" : "#ff7a66"}"${m == null ? ' opacity=".6"' : ""}>${v ? "✓" : "✗"}</text>`);
    }
    $("tabla").innerHTML = h.join("");
  }

  function pinta() {
    const pres = ks.map(ap), r = circuitoMaestro(niv, cables, cerradosMaestro(N.p, ncs(), pres), mem), { camino, abre } = r, viva = (b: string) => r.vp.has(b) || r.vm.has(b);
    if (N.rele && modo === "cablear") mem = r.bob; // a mano, el relé también recuerda
    let f: string;
    if (!N.rele) f = tramo("M34 152V144", abre ? "corre" : "tension") + tramo("M316 150V172", abre ? "corre" : "") + tramo("M316 208V236", abre ? "corre" : "") + tramo("M316 270V322H34V286", abre ? "corre" : "");
    else { const b = r.bob ? "corre" : "", m = abre ? "corre" : "";
      f = tramo("M34 152V144", r.bob ? "corre" : "tension") + tramo("M186 150V170", b) + tramo("M186 290V330H34V286", b)
        + tramo("M300 152V144", m || "tension") + tramo("M272 286H282", m) + tramo("M300 240V268", m);
      for (const [x, k] of [[218, "R"], [252, "Q"]] as const) { const c = camino.has("s" + k) ? "corre" : "";
        f += tramo(`M${x} 150V198`, c || (viva(k + "1") ? "tension" : "")) + tramo(r.bob ? `M${x} 266V204` : `M${x} 266L${x + 12} 212`, c) + tramo(`M${x} 266V318`, c || (viva(k + "2") ? "tension" : "")); } }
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
    $("cond").innerHTML = h;
    $("bornes").innerHTML = bornesCompuertaMaestro(niv).map((b) => { const [x, yy] = U.pos[b]!, fuente = b === "P" || b === "P12";
      return `<g class="borne${sel === b ? " sel" : ""}" data-b="${b}" tabindex="0" role="button" aria-label="Borne ${b === "P" ? "+5 V" : b === "P12" ? "+12 V" : b === "N" ? "de la resistencia" : b === "MOT" ? "del motor" : b === "K" ? "de la bobina" : b}"><circle class="hit" cx="${x}" cy="${yy}" r="22"/><circle class="b" cx="${x}" cy="${yy}" r="8"/><circle cx="${x}" cy="${yy}" r="3" fill="#05070f"/>${fuente ? `<circle cx="${x}" cy="${yy}" r="11" fill="none" stroke="#ff5a4e" stroke-width="2"/>` : ""}</g>`; }).join("");
    const c = cerradosMaestro(N.p, ncs(), pres);
    $("simb").innerHTML = averia ? simb(140, 151, nc.has("A"), c.includes("A")) + simb(140, 310, nc.has("B"), c.includes("B")) + simb(200, 230, nc.has("E"), c.includes("E"), true) : "";
    const q = r.quema, [hx, hy] = !q ? [0, 0] : q.que === "pulsador" ? U.cen[q.k]! : q.que === "bobina" ? [186, 200] : [300, 172];
    $("humos").innerHTML = q ? `<image href="${HUMO[3]}" x="${hx - 20}" y="${hy - 46}" width="36" height="36"/><image href="${HUMO[2]}" x="${hx - 2}" y="${hy - 58}" width="28" height="28"/>` : "";
    for (const g of esc.querySelectorAll<SVGGElement>(".pul")) { const k = g.dataset.p!; g.classList.toggle("on", ap(k)); g.classList.toggle("flujo", camino.has("s" + k)); g.classList.toggle("pide", cambiaPieza); }
    esc.classList.toggle("abierta", abre);
    esc.classList.toggle("bob", r.bob);
    esc.classList.toggle("humea", !!q);
    if (!N.rele) { $("led").setAttribute("href", abre ? "arte/piezas/led/led_rojo_brillante.png" : "arte/piezas/led/led_rojo_apagado.png"); $("halo").setAttribute("opacity", abre ? ".35" : "0"); }
    for (const k of ks) { const b = $("cand" + k); b.setAttribute("aria-pressed", String(candado[k])); b.querySelector("small")!.textContent = nc.has(k) ? "NC" : ""; }
    if (averia) $("pieza").setAttribute("aria-pressed", String(cambiaPieza));
    probarBtn.textContent = modo === "probar" && filaT >= 0 ? `${N.rele ? "PASO" : "FILA"} ${filaT + 1} DE ${nFilas}` : "PROBAR";
    $("cuenta").textContent = N.maxCables ? `CABLES ${cables.length}/${N.maxCables}` : N.maxCambios ? `CAMBIOS ${cambiosMaestro(ej, cables, ncTexto(nc))}/${N.maxCambios}` : "";
    pintaTabla(modo === "cablear" && !N.rele ? pres.reduce((s, v) => s * 2 + +v, 0) : -1);
  }

  const multa = () => (mesa.conReloj ? " · −15 s" : "");
  // PROBAR: el juego recorre filas (o pasos) solo con los candados y se para en la primera que falla; luego mira el tope
  function probar() {
    if (modo !== "cablear") return;
    if (quitar === 1) quitar = 2;
    mesa.quitarFallo();
    modo = "probar"; sel = null; cambiaPieza = false; limpia(); filaT = -1; fallo = null; tope = null; probarBtn.disabled = true;
    for (const k of ks) toques[k]!.clear();
    corr = corridaMaestro(niv, cables, ncs()); mem = false;
    sonar("elegir"); pinta();
    luego(() => fila(0), 250);
  }
  function fila(i: number) {
    if (i === corr.length) return final();
    const f = corr[i]!;
    filaT = i; ks.forEach((k, j) => { candado[k] = f.req[j]!; }); mem = f.bob;
    marcas[i] = f.ok; pinta();
    if (f.ok) { sonar("beep"); luego(() => fila(i + 1), ks.length === 4 ? 260 : 420); return; }
    filaMal = i; fallo = f; pinta();
    mesa.probar(jugada()); // el árbitro recalcula: «mal» o «se quema» (y resta 15 s si hay cuenta atrás)
    esc.classList.add(f.abre ? "alarma" : "choca"); if (f.abre && N.fondo === "espacio") esc.classList.add("succion");
    sonar(f.quema ? "quemada" : "rechazo"); mesa.pistaNueva();
    luego(() => {
      esc.classList.remove("alarma", "choca", "succion");
      const primera = !quitar; if (primera) quitar = 1;
      for (const k of ks) candado[k] = false;
      modo = "cablear"; filaT = -1; mem = false; probarBtn.disabled = false; pinta();
      const que = N.rele ? (f.quema ? "¡SE QUEMÓ!" : f.abre ? "GIRÓ Y NO DEBÍA" : "NO GIRÓ Y DEBÍA") : f.quema ? "¡SE QUEMÓ!" : f.abre ? "ABRIÓ Y NO DEBÍA" : "NO ABRIÓ Y DEBÍA";
      mesa.cartel(`${N.rele ? "PASO" : "FILA"} ${i + 1}: ${que}${multa()}`, diagnosticoMaestro(niv, f, ncs()) + (primera ? " Toca un cable para quitarlo." : ""));
    }, FALLO_MS);
  }
  // la tabla sale bien: falta el tope de cables (N1) o de cambios (N2)
  function final() {
    filaT = -1;
    const t = topeMaestro(ej, cables, ncTexto(nc));
    if (!t) { modo = "hecho"; pinta(); sonar("correcto"); mesa.probar(jugada()); return; } // el árbitro lo confirma y el taller muestra el logro
    const [titulo, texto] = textoTope(t);
    tope = texto; mesa.probar(jugada()); // «mal» en el árbitro (y −15 s)
    for (const k of ks) candado[k] = false;
    modo = "cablear"; mem = false; probarBtn.disabled = false; sonar("rechazo"); mesa.pistaNueva(); pinta();
    mesa.cartel(titulo + multa(), texto);
  }

  // ---- gestos (como Técnico): arrastrar (o tocar y tocar) entre bornes; mantener pulsadores; NA⇄NC y tocar una pieza (N2)
  const punto = (ev: PointerEvent) => { const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(esc.getScreenCTM()!.inverse()); return [p.x, p.y] as const; };
  const bornes = bornesCompuertaMaestro(niv), cerca = (x: number, yy: number) => borneCerca(bornes, U.pos, x, yy);
  const conecta = (a: string, b: string) => {
    if (conectarTec(cables, a, b)) { limpia(); sonar("cable"); }
    else if (cables.length >= TOPE_CABLES_TEC) mesa.cartel(`MÁXIMO ${TOPE_CABLES_TEC} CABLES`, "Toca un cable para quitarlo.", "info");
  };
  const quita = (i: number) => { cables.splice(i, 1); sel = null; limpia(); if (quitar === 1) quitar = 2; sonar("clic"); pinta(); };
  const tocaBorne = (b: string) => { const r = tocarBorne(sel, b); sel = r.sel; if (r.une) conecta(...r.une); pinta(); };
  const cambia = (k: string) => { if (nc.has(k)) nc.delete(k); else nc.add(k); cambiaPieza = false; limpia(); pintaPuls(); sonar("elegir"); pinta(); };
  esc.addEventListener("pointerdown", (ev) => {
    const t = (ev.target as Element).closest<SVGElement>("[data-p],[data-b],[data-cable]");
    if (t) ev.preventDefault();
    if (modo !== "cablear") return;
    if (t?.dataset.p && cambiaPieza) return cambia(t.dataset.p);
    if (t?.dataset.p) { toques[t.dataset.p]!.add(ev.pointerId); t.setPointerCapture?.(ev.pointerId); sonar("clic"); pinta(); return; }
    // sobre un cable, solo cuentan sus extremos y muy cerca (14, el borne dibujado): en N1 hay bornes a 40 px y con el radio de 30 del Técnico
    // ningún punto de un cable corto (B2-D1) quedaba lejos de sus extremos y no se podía quitar
    const sobre = t?.dataset.cable ? cables[+t.dataset.cable] : undefined, [px, py] = punto(ev);
    const b = sobre ? sobre.find((e) => Math.hypot(U.pos[e]![0] - px, U.pos[e]![1] - py) < 14) ?? null : cerca(px, py);
    if (!t && !b) { if (sel) { sel = null; pinta(); } return; }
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
    if (d.p && cambiaPieza) { cambia(d.p); esc.querySelector<SVGElement>(`[data-p="${d.p}"]`)?.focus(); return; }
    if (d.p) { if (!toques[d.p]!.has("tecla")) { toques[d.p]!.add("tecla"); pinta(); } return; }
    if (d.cable) return quita(+d.cable);
    if (d.b) { tocaBorne(d.b); esc.querySelector<SVGElement>(`[data-b="${d.b}"]`)?.focus(); }
  });
  esc.addEventListener("keyup", (ev) => { const k = (ev.target as SVGElement).dataset?.p; if (k) { toques[k]!.delete("tecla"); pinta(); } });
  for (const k of ks) $("cand" + k).onclick = () => { if (modo !== "cablear") return; candado[k] = !candado[k]; sonar(candado[k] ? "elegir" : "clic"); pinta(); };
  if (averia) $("pieza").onclick = () => {
    if (modo !== "cablear") return;
    cambiaPieza = !cambiaPieza; sonar("clic"); pinta();
    if (cambiaPieza) mesa.cartel("TOCA UNA PIEZA", "Pasa de NA a NC o al revés. Cuenta como un cambio.", "info");
  };
  probarBtn.onclick = probar;
  pintaPuls(); pinta();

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
    pista: (n) => T.pistas[Math.min(n, T.pistas.length) - 1]!,
    diagnostico: () => tope ?? (fallo && diagnosticoMaestro(niv, fallo, ncs())),
    nombre: N.nom, meta: N.meta, sub: N.sub, sinTabla: true,
    logro: () => ({ titulo: "¡COMPUERTA LISTA!", texto: T.logro }),
  };
}
