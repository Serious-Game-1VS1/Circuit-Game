/**
 * Mecánica «compuerta» (boceto propuestas/BOCETO-COMPUERTA.html): cables entre bornes (arrastrar o tocar y tocar) y pulsadores que se
 * mantienen con los dedos o con el candado. PROBAR recorre los 2^k casos: en cada uno hay que mantener justo los pulsadores pedidos ~1 s y
 * la compuerta debe hacer lo que dice la regla. Con 8 casos, tras 4 a mano el resto se prueba solo. La física y los textos están en el
 * motor (engine/ejercicios/compuerta.ts); se manda la jugada al terminar la prueba o en el primer caso que falla, y el árbitro la recalcula.
 */
import { analizarCompuerta, debeAbrir, jugadaCompuerta, NIV_COMPUERTA, type EjercicioVisto } from "../../../spike/src/engine/ejercicios";
import type { ZonaView } from "../../../spike/src/protocol";
import { sonar } from "../audio";
import type { Mesa, Vista } from "./dibujo";
import "./compuerta.css";

type Compuerta = Extract<EjercicioVisto, { tipo: "compuerta" }>;
type Cable = [string, string];

export const COL: Record<string, string> = { A: "#6cc8ff", B: "#e78bd0", C: "#6fd39a", E: "#ff5a4e" }, CABLES = ["#ff5a4e", "#ffcf3d", "#4ec96f", "#4aa3ff", "#c07cff", "#ff9b3d"];
/** Cables que caben en la placa (el motor acepta hasta 12). */
export const TOPE_CABLES = 8;
/** Bornes (viewBox 336×336). P = + de 5 V, N = entrada de la resistencia de 220 Ω. */
const POS: Record<string, [number, number]> = { P: [34, 144], N: [316, 150], A1: [92, 186], A2: [188, 186], B1: [92, 270], B2: [188, 270], C1: [252, 178], C2: [252, 278] };
const CEN: Record<string, [number, number, number]> = { A: [140, 186, 0], B: [140, 270, 0], C: [252, 228, 1] }; // 1 = pulsador vertical
const HOLD_MS = 900, PAUSA_MS = 650, FALLO_MS = 1900;

// ------------------------------------------------------------------ lógica pura (test/compuerta.test.ts)
/** Casos de la prueba barajados; con 8 casos, los 4 a mano mezclan casos que abren y que no. */
export function colaPrueba(nivel: number, rnd = Math.random): boolean[][] {
  const n = NIV_COMPUERTA[nivel]!.p.length, cola: boolean[][] = [];
  for (let m = 0; m < 1 << n; m++) cola.push(Array.from({ length: n }, (_, i) => !!((m >> i) & 1)));
  do { for (let i = cola.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cola[i], cola[j]] = [cola[j]!, cola[i]!]; } }
  while (n > 2 && new Set(cola.slice(0, 4).map((r) => debeAbrir(nivel, r))).size < 2);
  return cola;
}
/** Qué falló, sin dar la respuesta (primera pista tras un fallo). */
export function diagnostico(nivel: number, req: boolean[], luz: boolean): string {
  const p = [...NIV_COMPUERTA[nivel]!.p], si = p.filter((_, i) => req[i]), no = p.filter((_, i) => !req[i]);
  const quien = si.length ? `Con ${si.join(" y ")} pulsado${si.length > 1 ? "s" : ""}` : "Sin pulsar nada";
  return luz ? `${quien}, la compuerta se abrió: la corriente llegó a la resistencia sin pasar por ${no.join(" ni ")}.`
    : `${quien}, la compuerta no abrió: falta un camino de + a la resistencia que pase solo por ${si.join(" y ")}.`;
}
/** Texto de PROBAR durante la prueba: qué fijar o soltar. */
export function textoProbar(ks: string[], req: boolean[], pulsado: (k: string) => boolean): string {
  const y = (l: string[]) => (l.length > 1 ? l.slice(0, -1).join(", ") + " Y " + l.at(-1) : l[0]!);
  const pide = ks.filter((_, i) => req[i]), sobra = ks.filter((k, i) => pulsado(k) && !req[i]);
  return !pide.length ? "SUELTA TODO" : sobra.length && pide.every(pulsado) ? "SUELTA " + y(sobra) : "FIJA " + y(pide);
}
/** Añade el cable a–b si no está, no es un bucle y cabe. */
export const conectar = (cables: Cable[], a: string, b: string) =>
  a !== b && cables.length < TOPE_CABLES && !cables.some(([x, y]) => (x === a && y === b) || (x === b && y === a)) ? (cables.push([a, b]), true) : false;
/** Borne a menos de 30 del punto (el más cercano) o null. Decide el toque antes que el trazo del cable: con varios cables en un borne,
 *  sus trazos (22 de ancho) tapaban el borde del borne y el toque quitaba un cable en vez de elegir el borne. También lo usa el Técnico. */
export function borneCerca(bornes: readonly string[], pos: Record<string, readonly number[]>, x: number, y: number): string | null {
  let mejor: string | null = null, d = 30;
  for (const b of bornes) { const e = Math.hypot(pos[b]![0]! - x, pos[b]![1]! - y); if (e < d) { d = e; mejor = b; } }
  return mejor;
}
/** Tocar y soltar en el borne b: con otro borne elegido los une (nunca consigo mismo); si no, elige b o lo suelta. También lo usa el Técnico. */
export const tocarBorne = (sel: string | null, b: string): { sel: string | null; une?: [string, string] } =>
  sel && sel !== b ? { sel: null, une: [sel, b] } : { sel: sel === b ? null : b };

// ------------------------------------------------------------------ dibujo
/** De Casteljau sin crear arrays por paso (las mismas cuentas de antes: rutaCable lo llama cientos de miles de veces). */
const bez = (q: number[][], t: number) => { const xs = q.map((p) => p[0]!), ys = q.map((p) => p[1]!);
  for (let n = xs.length - 1; n > 0; n--) for (let i = 0; i < n; i++) { xs[i] = xs[i]! + (xs[i + 1]! - xs[i]!) * t; ys[i] = ys[i]! + (ys[i + 1]! - ys[i]!) * t; }
  return [xs[0]!, ys[0]!]; };
const RUTA = new Map<string, number[][]>();
/** Los t de siempre (0,025 … 0,975), del centro hacia fuera: una curva que pisa una caja suele pisarla por el medio y se descarta antes. */
const TS: number[] = []; for (let t = 0.025; t < 0.98; t += 0.025) TS.push(t);
TS.sort((a, b) => Math.abs(a - 0.5) - Math.abs(b - 0.5));
/** Puntos de control de un cable p→q (en caché por `clave`): la curva de siempre si no pisa ninguna caja [x0, y0, x1, y1]; si no, la cuadrática
 * más parecida que las esquive y, si no hay, la cúbica más corta. Nunca sube de `techo` (ahí va «220 Ω») ni baja de `suelo`. También la usa el Técnico. */
export function rutaCable(clave: string, p: readonly number[], q: readonly number[], cajas: readonly (readonly number[])[], techo = 142, suelo = 330) {
  if (!RUTA.has(clave)) {
    const dist = (u: readonly number[], v: readonly number[]) => Math.hypot(u[0]! - v[0]!, u[1]! - v[1]!);
    const limpio = (c: number[][]) => { const pts = [[...p], ...c, [...q]]; for (const t of TS) { const [x, y] = bez(pts, t) as [number, number];
      if (y < techo || y > suelo || x < 4 || x > 332 || cajas.some(([x0, y0, x1, y1]) => x > x0! && x < x1! && y > y0! && y < y1!)) return false; } return true; };
    const mx = (p[0]! + q[0]!) / 2, my = Math.max(p[1]!, q[1]!) + 28;
    let mejor: number[][] | null = null, d0 = Infinity;
    for (let dx = -96; dx <= 96; dx += 8) for (let dy = -150; dy <= 90; dy += 6) { const d = Math.hypot(dx, dy); if (d < d0 && limpio([[mx + dx, my + dy]])) { d0 = d; mejor = [[mx + dx, my + dy]]; } }
    if (!mejor) { const red: number[][] = []; for (let x = 8; x <= 328; x += 16) for (let y = techo + 4; y <= suelo; y += 12) red.push([x, y]);
      // de la más corta a la más larga y la primera limpia: la misma ruta que probarlas todas, pero sin mirar las largas (con más cajas tardaba ~1 s)
      const N = red.length, D = new Float64Array(N * N);
      red.forEach((c1, i) => red.forEach((c2, j) => { D[i * N + j] = dist(p, c1) + dist(c1, c2) + dist(c2, q); }));
      const k = new Uint32Array(N * N).map((_, i) => i).sort((a, b) => D[a]! - D[b]! || a - b).find((i) => limpio([red[Math.floor(i / N)]!, red[i % N]!]));
      if (k !== undefined) mejor = [red[Math.floor(k / N)]!, red[k % N]!]; }
    RUTA.set(clave, mejor ?? [[mx, my]]);
  }
  return RUTA.get(clave)!;
}
function ruta(a: string, b: string, ps: string) {
  const [m, n] = [a, b].sort() as [string, string];
  const c = rutaCable(m + n + ps, POS[m]!, POS[n]!, [...ps].map((k) => { const [x, y] = CEN[k]!; return [x - 28, y - 28, x + 28, y + 28]; }));
  return a === m ? c : [...c].reverse();
}
const curva = (a: string, b: string, ps: string) => { const c = ruta(a, b, ps); return `M${POS[a]!.join(" ")}${c.length > 1 ? "C" : "Q"}${c.flat().join(" ")} ${POS[b]!.join(" ")}`; };
export const tramo = (d: string, est: string) => `<path class="cond" d="${d}"/>` + (est ? `<path class="${est}" d="${d}"/>` : "");
export function estrellas(n: number, w: number, h: number, ox: number, oy: number) { let s = ""; for (let i = 0; i < n; i++) { const x = ox + (i * 53) % w, y = oy + (i * 37) % h, t = i % 3 ? 1 : 2; s += `<rect x="${x}" y="${y}" width="${t}" height="${t}" fill="#fff"/><rect x="${x + 80}" y="${y}" width="${t}" height="${t}" fill="#fff"/>`; } return s; }
const astro = (k: string, x: number) => `<g class="astro" data-c="${k}" transform="translate(${x} 112)"><g class="cuerpo" shape-rendering="crispEdges">
  <rect x="-7" y="-5" width="5" height="5" fill="#9aa0b8"/><rect x="2" y="-5" width="5" height="5" fill="#9aa0b8"/>
  <rect x="-9" y="-24" width="18" height="20" fill="#e8e8f0"/><rect x="-12" y="-22" width="4" height="12" fill="#c8ccdc"/><rect x="8" y="-30" width="4" height="12" fill="#c8ccdc"/>
  <rect x="-3" y="-19" width="6" height="6" fill="${COL[k]}"/>
  <rect x="-9" y="-40" width="18" height="16" fill="#e8e8f0"/><rect x="-6" y="-36" width="12" height="7" fill="${COL[k]}"/><rect x="-4" y="-35" width="3" height="2" fill="#fff"/>
  <text x="0" y="-44" text-anchor="middle" font-size="11" fill="${COL[k]}">${k}</text></g></g>`;

function escena(f: string, ps: string) {
  const hueco = f === "espacio" ? `<rect x="140" y="18" width="80" height="94" fill="#03040a"/><g class="estrellas">${estrellas(14, 80, 94, 140, 18)}</g>`
    : f === "capsula" ? `<rect x="140" y="18" width="80" height="94" fill="#163826"/><rect x="146" y="60" width="68" height="40" fill="#24583b"/><path d="M160 44h30l-8-8M190 44l-8 8" stroke="#6fd39a" stroke-width="4" fill="none"/>`
    : `<rect x="140" y="18" width="80" height="94" fill="#10264a"/><rect x="148" y="30" width="64" height="26" fill="#2f6bd6"/><path d="M152 46l10-8 10 6 12-10 12 8 10-4" stroke="#bfe0ff" stroke-width="2" fill="none"/><rect x="152" y="72" width="56" height="10" fill="#1d3a6a"/>`;
  const humo = f === "capsula" ? [0, 1, 2, 3].map((i) => `<image class="humo" href="arte/fallos/humo_negro_${i}.png" x="${4 + i * 26}" y="${18 + (i % 2) * 12}" width="30" height="30"/>`).join("") : "";
  return `<rect x="0" y="0" width="336" height="124" rx="10" fill="#1b2140"/>
  <g fill="#232b52">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${4 + i * 48}" y="6" width="44" height="98"/>`).join("")}</g>
  <rect x="0" y="112" width="336" height="12" fill="#2d3866"/><rect x="0" y="112" width="336" height="2" fill="#4a5580"/>
  <clipPath id="cpOjo"><circle cx="300" cy="86" r="16"/></clipPath><circle cx="300" cy="86" r="19" fill="#4a5580"/>
  <g clip-path="url(#cpOjo)"><rect x="280" y="66" width="40" height="40" fill="#03040a"/><g class="estrellas">${estrellas(8, 80, 40, 280, 66)}</g></g>
  <clipPath id="cpHueco"><rect x="140" y="18" width="80" height="94"/></clipPath>
  <rect x="133" y="11" width="94" height="101" fill="#4a5580"/><rect x="133" y="11" width="94" height="4" fill="#8a93b8"/>
  <g clip-path="url(#cpHueco)">${hueco}
    <g class="hoja" id="hojaI"><rect x="140" y="18" width="40" height="94" fill="#8a93b8"/><rect x="140" y="18" width="40" height="94" fill="none" stroke="#5a6390" stroke-width="2"/><path d="M174 18v94" stroke="#ffcf5c" stroke-width="6" stroke-dasharray="8 8"/></g>
    <g class="hoja" id="hojaD"><rect x="180" y="18" width="40" height="94" fill="#8a93b8"/><rect x="180" y="18" width="40" height="94" fill="none" stroke="#5a6390" stroke-width="2"/><path d="M186 18v94" stroke="#ffcf5c" stroke-width="6" stroke-dasharray="8 8"/></g></g>
  <circle id="lampara" cx="180" cy="6" r="5" stroke="#05070f" stroke-width="2"/>
  ${f === "espacio" ? `<g transform="translate(110 94)"><g id="caja"><rect width="18" height="18" fill="#a8743a" stroke="#05070f" stroke-width="2"/><path d="M2 2l14 14M16 2L2 16" stroke="#6b4520" stroke-width="2"/></g></g>` : ""}
  ${humo}${[...ps].map((k, i) => astro(k, 22 + i * 34)).join("")}
  <image id="nopasa" href="arte/herramientas/icono_no_pasa.png" x="162" y="40" width="36" height="36"/>
  <g id="debe" transform="translate(244 8)"><rect width="84" height="48" rx="6" fill="#14182bdd" stroke="#4a5580" stroke-width="2"/><g id="debeIco"></g></g>
  <g id="pips"></g>
  <rect id="alarma" x="0" y="0" width="336" height="124" rx="10"/>`;
}
function placa(ps: string) {
  const pul = [...ps].map((k) => { const [cx, cy] = CEN[k]!;
    return `<g class="pul" data-p="${k}" tabindex="0" role="button" aria-label="Pulsador ${k}: mantenlo pulsado">
      <circle class="hit" cx="${cx}" cy="${cy}" r="30"/><circle class="pide" cx="${cx}" cy="${cy}" r="29"/>
      <rect x="${cx - 24}" y="${cy - 24}" width="48" height="48" rx="6" fill="#2a2f45" stroke="#4a5580" stroke-width="2"/>
      ${[[-18, -18], [14, -18], [-18, 14], [14, 14]].map(([dx, dy]) => `<rect x="${cx + dx!}" y="${cy + dy!}" width="4" height="4" fill="#8a93b8"/>`).join("")}
      <circle class="anillo" cx="${cx}" cy="${cy}" r="19"/>
      <g class="tapa"><circle cx="${cx}" cy="${cy}" r="16" fill="${COL[k]}"/><circle cx="${cx - 5}" cy="${cy - 5}" r="4" fill="#fff8"/>
      <text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="14" fill="#14182b">${k}</text></g></g>`; }).join("");
  return `<pattern id="cpAgujeros" width="12" height="12" patternUnits="userSpaceOnUse"><rect x="5" y="5" width="2" height="2" fill="#262f55"/></pattern>
  <rect x="0" y="130" width="336" height="206" rx="10" fill="#0e1120"/><rect x="0" y="130" width="336" height="206" rx="10" fill="url(#cpAgujeros)"/>
  <rect x="14" y="158" width="40" height="128" rx="4" fill="#2d3659" stroke="#05070f" stroke-width="2"/><rect x="24" y="152" width="20" height="8" fill="#8a93b8"/>
  <text x="34" y="180" text-anchor="middle" font-size="16" fill="#ff7a66">+</text><text x="34" y="280" text-anchor="middle" font-size="16" fill="#a6aec9">−</text>
  <text x="34" y="228" text-anchor="middle" font-size="13" fill="#ffcf5c" transform="rotate(-90 34 224)">5 V</text>
  <circle id="halo" cx="316" cy="253" r="20" fill="#ff5a4e" opacity="0"/>
  <g id="cond"></g>
  <image href="arte/piezas/resistencia/resistencia_220.png" x="298" y="176" width="36" height="28" transform="rotate(90 316 190)"/>
  <image id="led" href="arte/piezas/led/led_rojo_apagado.png" x="299" y="236" width="34" height="34"/>
  <text x="304" y="141" text-anchor="end" font-size="10" fill="#a6aec9">220 Ω</text>
  ${pul}
  <path id="temp" class="guia" d=""/>
  <g id="bornes"></g>`;
}

// ------------------------------------------------------------------ vista
export function compuerta(raiz: HTMLElement, z: ZonaView, mesa: Mesa, _escena?: unknown): Vista {
  const ej = z.reto as Compuerta, niv = ej.nivel, L = NIV_COMPUERTA[niv]!, ps: string = L.p, ks = [...ps];
  raiz.innerHTML = `<section class="cp"><svg class="escena" id="esc" viewBox="0 0 336 336" aria-label="Compuerta y placa">${escena(L.fondo, ps)}${placa(ps)}</svg>
    <div class="fila">${ks.map((k) => `<button class="cand" id="cand${k}" style="--c:${COL[k]}" aria-pressed="false" aria-label="Dejar pulsado ${k}"><img src="arte/ui/icono_candado.png" alt="">${k}</button>`).join("")}<button id="probar">PROBAR</button></div></section>`;
  const $ = <T extends Element = HTMLElement>(id: string) => raiz.querySelector(`#${id}`) as T, esc = $<SVGSVGElement>("esc"), probarBtn = $<HTMLButtonElement>("probar");

  let cables: Cable[] = [], modo: "cablear" | "probar" | "pausa" | "fallo" | "hecho" = "cablear", sel: string | null = null;
  let arrastre: { b: string; id: number } | null = null, sit: { req: boolean[]; hold: number } | null = null, cola: boolean[][] = [];
  let hechas = 0, total = 0, quitar = 0, fallo: { req: boolean[]; luz: boolean } | null = null, reloj = 0;
  const timers: { en: number; f: () => void }[] = [];
  const luego = (f: () => void, ms: number) => timers.push({ en: reloj + ms, f });
  const toques: Record<string, Set<number | string>> = { A: new Set(), B: new Set(), C: new Set() }, candado: Record<string, boolean> = { A: false, B: false, C: false };
  const ap = (k: string) => toques[k]!.size > 0 || candado[k]!;
  const cerrados = () => ks.filter(ap);
  const auto = () => total > 4 && hechas >= 4;

  function pinta() {
    const { camino, viva, luz } = analizarCompuerta(cables, cerrados());
    let h = tramo("M34 152V144", luz ? "corre" : "tension") + tramo("M316 150V172", luz ? "corre" : "") + tramo("M316 208V236", luz ? "corre" : "") + tramo("M316 270V322H34V286", luz ? "corre" : "");
    for (const k of ks) {
      const [cx, cy, v] = CEN[k]!, s = camino.get("s" + k), r = s && s[0] === k + "2";
      const e1 = v ? `${cx} ${cy - 24}` : `${cx - 24} ${cy}`, e2 = v ? `${cx} ${cy + 24}` : `${cx + 24} ${cy}`, p1 = POS[k + "1"]!.join(" "), p2 = POS[k + "2"]!.join(" ");
      const est = (b: string) => (s ? "corre" : viva.has(b) ? "tension" : "");
      h += tramo(r ? `M${e1}L${p1}` : `M${p1}L${e1}`, est(k + "1")) + tramo(r ? `M${p2}L${e2}` : `M${e2}L${p2}`, est(k + "2"));
    }
    cables.forEach(([a, b], i) => {
      const dir = camino.get("c" + i), d = dir ? curva(dir[0], dir[1], ps) : curva(a, b, ps);
      h += `<path class="cable" stroke="${CABLES[i % CABLES.length]}" d="${d}"/>` + (dir ? `<path class="corre" d="${d}"/>` : viva.has(a) ? `<path class="tension" d="${d}"/>` : "")
        + `<path class="toca${quitar === 1 && modo === "cablear" ? " brilla" : ""}" data-cable="${i}" d="${d}" tabindex="0" role="button" aria-label="Cable de ${a} a ${b}: tócalo para quitarlo"/>`;
    });
    if (quitar === 1 && modo === "cablear" && cables.length) { // una sola vez, tras el primer fallo
      const y = ps.length > 2 ? 300 : 296;
      h += `<g class="quitar"><rect x="140" y="${y}" width="112" height="19" rx="5"/><text x="196" y="${y + 14}" text-anchor="middle">Toca para quitar</text></g>`;
    }
    if (!cables.length && niv === 0 && modo === "cablear") h += `<path class="guia hueco" d="${curva("P", "A1", ps)}"/>`;
    $("cond").innerHTML = h;
    $("bornes").innerHTML = ["P", "N", ...ks.flatMap((k) => [k + "1", k + "2"])].map((b) => { const [x, y] = POS[b]!;
      return `<g class="borne${sel === b ? " sel" : ""}" data-b="${b}" tabindex="0" role="button" aria-label="Borne ${b === "P" ? "+" : b === "N" ? "de la resistencia" : b}"><circle class="hit" cx="${x}" cy="${y}" r="22"/><circle class="b" cx="${x}" cy="${y}" r="8"/><circle cx="${x}" cy="${y}" r="3" fill="#05070f"/>${b === "P" ? `<circle cx="34" cy="144" r="11" fill="none" stroke="#ff5a4e" stroke-width="2"/>` : ""}</g>`; }).join("");
    for (const g of esc.querySelectorAll<SVGGElement>(".pul")) { const k = g.dataset.p!, i = ks.indexOf(k); g.classList.toggle("on", ap(k)); g.classList.toggle("flujo", camino.has("s" + k)); g.classList.toggle("pide", !!sit?.req[i]); }
    esc.classList.toggle("abierta", luz);
    $("led").setAttribute("href", luz ? "arte/piezas/led/led_rojo_brillante.png" : "arte/piezas/led/led_rojo_apagado.png");
    $("halo").setAttribute("opacity", luz ? ".35" : "0");
    // durante la prueba brilla el candado que hay que tocar y PROBAR dice qué hacer
    const prueba = !!sit && modo !== "cablear";
    for (const [i, k] of ks.entries()) { const b = $("cand" + k); b.setAttribute("aria-pressed", String(candado[k])); b.classList.toggle("toca", prueba && ap(k) !== sit!.req[i]); }
    probarBtn.textContent = prueba && auto() ? "VA SOLO" : prueba ? textoProbar(ks, sit!.req, ap) : "PROBAR";
  }
  function pintaSit() {
    for (const a of esc.querySelectorAll<SVGGElement>(".astro")) a.classList.toggle("ve", !!sit?.req[ks.indexOf(a.dataset.c!)]);
    esc.classList.toggle("probando", !!sit);
    esc.classList.toggle("humea", !!sit && L.fondo === "capsula" && sit.req.some(Boolean));
    if (sit) {
      const abre = debeAbrir(niv, sit.req);
      $("debe").querySelector("rect")!.setAttribute("stroke", abre ? "#6fd39a" : "#ff7a66");
      $("debeIco").innerHTML = (abre ? `<image href="arte/herramientas/icono_pasa.png" x="6" y="8" width="32" height="32"/>` : `<image href="arte/ui/icono_candado.png" x="7" y="8" width="32" height="32"/>`)
        + `<rect x="${abre ? 44 : 52}" y="10" width="12" height="28" fill="#8a93b8"/><rect x="${abre ? 66 : 64}" y="10" width="12" height="28" fill="#8a93b8"/>`;
    }
    $("pips").innerHTML = modo === "cablear" ? "" : Array.from({ length: total }, (_, i) => `<circle class="pip${i < hechas ? " ok" : ""}" cx="${10 + i * 13}" cy="10" r="5"/>`).join("");
  }

  function probar() {
    if (modo !== "cablear") return;
    cola = colaPrueba(niv);
    if (quitar === 1) quitar = 2;
    mesa.quitarFallo();
    total = cola.length; hechas = 0; modo = "probar"; sel = null; probarBtn.disabled = true; sonar("elegir");
    siguiente();
  }
  function siguiente() {
    if (!cola.length) return gana();
    sit = { req: cola.shift()!, hold: 0 };
    // tras 4 casos a mano, el resto se prueba solo con los candados; el cableado real decide igual
    if (auto()) { if (hechas === 4) mesa.cartel("¡BIEN!", "El resto se prueba solo.", "bien"); ks.forEach((k, i) => { candado[k] = sit!.req[i]!; toques[k]!.clear(); }); }
    pinta(); pintaSit(); sonar("paso");
  }
  function evalua() {
    const luz = analizarCompuerta(cables, cerrados()).luz, debe = debeAbrir(niv, sit!.req);
    if (luz === debe) { hechas++; sonar("correcto"); modo = "pausa"; sit!.hold = -1e9; pintaSit(); luego(() => { modo = "probar"; siguiente(); }, PAUSA_MS); return; }
    modo = "fallo"; fallo = { req: sit!.req, luz };
    mesa.probar(jugadaCompuerta(cables)); // el árbitro recalcula: «mal»
    esc.classList.add(luz ? "alarma" : "choca"); if (luz && L.fondo === "espacio") esc.classList.add("succion");
    sonar("rechazo"); mesa.pistaNueva();
    luego(() => {
      esc.classList.remove("alarma", "choca", "succion");
      if (!quitar) quitar = 1;
      if (auto()) for (const k of ks) candado[k] = false;
      sit = null; modo = "cablear"; probarBtn.disabled = false; pinta(); pintaSit();
      mesa.cartel("¡LA COMPUERTA FALLÓ!", luz ? "Se abrió cuando no debía. Cambia los cables." : "No abrió cuando debía. Cambia los cables.");
    }, FALLO_MS);
  }
  function gana() {
    sit = null; modo = "hecho"; pinta(); pintaSit();
    mesa.probar(jugadaCompuerta(cables)); // el árbitro lo confirma y el taller muestra el logro y despacha la nave
  }

  // ---- gestos: arrastrar (o tocar y tocar) entre bornes; mantener pulsadores con varios dedos
  const punto = (ev: PointerEvent) => { const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(esc.getScreenCTM()!.inverse()); return [p.x, p.y] as const; };
  const bornes = ["P", "N", ...ks.flatMap((k) => [k + "1", k + "2"])], cerca = (x: number, y: number) => borneCerca(bornes, POS, x, y);
  const conecta = (a: string, b: string) => { if (conectar(cables, a, b)) sonar("cable"); };
  const quita = (i: number) => { cables.splice(i, 1); sel = null; if (quitar === 1) quitar = 2; sonar("clic"); pinta(); };
  const tocaBorne = (b: string) => { const r = tocarBorne(sel, b); sel = r.sel; if (r.une) conecta(...r.une); pinta(); };
  esc.addEventListener("pointerdown", (ev) => {
    const t = (ev.target as Element).closest<SVGElement>("[data-p],[data-b],[data-cable]");
    if (t) ev.preventDefault();
    if (t?.dataset.p) { toques[t.dataset.p]!.add(ev.pointerId); t.setPointerCapture?.(ev.pointerId); sonar("clic"); pinta(); return; }
    if (modo !== "cablear") return;
    // junto a un borne, el borne gana al trazo de sus cables; tocar y tocar se resuelve al soltar (así un borne elegido de antes no estropea un arrastre)
    const sobre = t?.dataset.cable ? cables[+t.dataset.cable] : undefined; // sobre un cable, solo cuentan sus extremos (su tramo lo quita)
    const b = sobre ? borneCerca(sobre, POS, ...punto(ev)) : cerca(...punto(ev));
    if (!t && !b) { if (sel) { sel = null; pinta(); } return; } // toque en vacío: suelta el borne elegido
    ev.preventDefault();
    if (!b) return quita(+t!.dataset.cable!);
    arrastre = { b, id: ev.pointerId }; esc.setPointerCapture?.(ev.pointerId);
  });
  esc.addEventListener("pointermove", (ev) => {
    if (!arrastre || ev.pointerId !== arrastre.id) return;
    const [x, y] = punto(ev), [ax, ay] = POS[arrastre.b]!;
    $("temp").setAttribute("d", `M${ax} ${ay}L${x} ${y}`);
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
    if (d.p) { if (!toques[d.p]!.has("tecla")) { toques[d.p]!.add("tecla"); pinta(); } return; }
    if (modo !== "cablear" || ev.repeat) return;
    if (d.cable) return quita(+d.cable);
    if (d.b) { tocaBorne(d.b); esc.querySelector<SVGElement>(`[data-b="${d.b}"]`)?.focus(); }
  });
  esc.addEventListener("keyup", (ev) => { const k = (ev.target as SVGElement).dataset?.p; if (k) { toques[k]!.delete("tecla"); pinta(); } });
  for (const k of ks) $("cand" + k).onclick = () => { candado[k] = !candado[k]; sonar(candado[k] ? "elegir" : "clic"); pinta(); };
  probarBtn.onclick = probar;
  pinta(); pintaSit();

  return {
    cuadro(dt) {
      reloj += dt * 1000;
      for (const t of timers.filter((t) => t.en <= reloj)) { timers.splice(timers.indexOf(t), 1); t.f(); }
      // mantener justo los pulsadores pedidos ~1 s; entonces se mira si la compuerta hace lo que debe
      if (modo !== "probar" || !sit) return;
      sit.hold = ks.every((k, i) => ap(k) === sit!.req[i]) ? sit.hold + dt * 1000 : 0;
      if (sit.hold >= HOLD_MS) evalua();
    },
    veredicto(v) {
      if (v === "correcto" || modo !== "hecho") return; // el fallo ya se mostró al probar
      modo = "cablear"; probarBtn.disabled = false; pinta(); pintaSit();
      mesa.cartel("¡LA COMPUERTA FALLÓ!", "El árbitro no la dio por buena. Revisa los cables.");
    },
    pista: (n) => L.pistas[Math.min(n, L.pistas.length) - 1]!,
    diagnostico: () => fallo && diagnostico(niv, fallo.req, fallo.luz),
    nombre: L.nom, meta: L.meta, sub: L.sub,
    logro: () => ({ titulo: ["¡EN SERIE!", "¡EN PARALELO!", "¡SERIE Y PARALELO!"][niv] ?? "¡COMPUERTA LISTA!", texto: L.logro }), // el logro nombra la idea del nivel
  };
}
