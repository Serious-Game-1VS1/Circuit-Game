/**
 * Pod 2 «Mide y marca» (boceto BOCETO-CARRERA-v3, pestaña «Mide y marca»): un camino con UNA pieza cortada que no se ve a simple vista.
 * Se mide con un multímetro de dos puntas (roja y negra: se arrastran o se toca el punto) en voltios o continuidad, con medidas limitadas,
 * y se marca la pieza dañada tocándola. Puntos «0..N-1» (letras A, B… en pantalla): el árbitro los entiende tal cual (engine/ejercicios/medir.ts).
 */
import { leerMedir, type PiezaCadena } from "../../../spike/src/engine/ejercicios/medir";
import type { EjercicioVisto } from "../../../spike/src/engine/ejercicios";
import { buscador, cargas, coma, COLORES, estirar, punto, quieto, voltios, type Mesa, type Vista } from "./dibujo";
import "./medir.css";

type Medir = Extract<EjercicioVisto, { tipo: "medir" }>;
export type Modo = "tension" | "continuidad";
type Sonda = "roja" | "negra";

// ------------------------------------------------------------------ lógica pura (probada en test/medir.test.ts)
export const letra = (k: number) => "ABCDEFGHIJ"[k] ?? String(k);
/** Nombre que entiende el árbitro: el número del nodo. */
export const nombrePunto = (k: number) => String(k);
export const puntoMedida = (roja: number, negra: number) => `${nombrePunto(roja)}~${nombrePunto(negra)}`;
export const jugadaDe = (pieza: PiezaCadena) => `x:${pieza}`;
/** Solo las jugadas que el árbitro reconoce se mandan; las demás se contestan aquí sin gastar un turno. */
export const jugadaValida = (pieza: PiezaCadena) => leerMedir(jugadaDe(pieza)) !== null;

export interface Puntas { roja: number | null; negra: number | null }
/** Pone una punta en el punto `n` (`cual`: la que se arrastró; sin ella, el toque pone la roja, luego la negra, luego empieza otra vez). `medir`: ya están las dos. */
export function poner(p: Puntas, n: number, cual?: Sonda): Puntas & { medir: boolean } {
  let { roja, negra } = p;
  if (cual === "roja") { if (n === negra) return { ...p, medir: false }; roja = n; }
  else if (cual === "negra") { if (n === roja) return { ...p, medir: false }; negra = n; }
  else if (roja === null) roja = n;
  else if (negra === null) { if (n === roja) return { ...p, medir: false }; negra = n; }
  else { roja = n; negra = null; }
  return { roja, negra, medir: roja !== null && negra !== null };
}

export const firmada = (v: number) => (Math.abs(v) < 0.05 ? "0,0" : `${v < 0 ? "−" : "+"}${coma(Math.abs(v), 1)}`) + " V";
/** Lo que marca el multímetro y qué enseña esa lectura (sin decir cuál es la pieza dañada). `vPila`: tensión de la pila. */
export function lectura(modo: Modo, a: number, b: number, vPila: number, voltiosLeidos: number, pasa: boolean): { cifra: string; texto: string } {
  const par = `${letra(a)} y ${letra(b)}`;
  if (modo === "continuidad") {
    return pasa
      ? { cifra: "PASA", texto: `Pita: entre ${par} no hay cortes.` }
      : { cifra: "OL", texto: `OL entre ${par}: corte o mucha resistencia.` };
  }
  const v = Math.abs(voltiosLeidos), cifra = firmada(voltiosLeidos), signo = voltiosLeidos < 0 ? " Signo −: cambia las puntas." : "";
  if (v < 0.05) return { cifra, texto: `0 V entre ${par}: sin diferencia de tensión.` };
  if (v >= vPila - 0.05) return { cifra, texto: `Voltaje completo entre ${par}.${signo || " ¿Se corta ahí?"}` };
  return { cifra, texto: `${coma(v, 1)} V entre ${par}: parte de la pila.${signo}` };
}

const NOMBRES: Record<PiezaCadena, string> = { pila: "la pila", sw: "el interruptor", r220: "la resistencia", led: "el LED", cable: "el cable" };
const nombrePieza = (p: PiezaCadena) => NOMBRES[p];
const CORTO: Record<PiezaCadena, string> = { pila: "Pila", sw: "Interruptor", r220: "Resistencia", led: "LED", cable: "Cable" };
const PISTAS = [
  "A simple vista no se nota: mide.",
  "En V, mide cada pieza. ¿Cuál se queda todo?",
  "Continuidad: PASA cerrado, OL abierto. R y LED dan OL.",
  "Acota por mitades. Luego marca y PROBAR.",
];

// ------------------------------------------------------------------ dibujo: viewBox 300×H, el camino baja (A arriba) y la pila va abajo
const W = 300, X = 130, TERMINAL = 62, RETORNO = 286, ARRIBA = 30;
const hilo = (d: string, c = "#7d7461") => `<path d="${d}" fill="none" stroke="#0a0a0a" stroke-width="8"/><path d="${d}" fill="none" stroke="${c}" stroke-width="5"/>`;
const caja = (x: number, y: number, w: number, h: number, c: string, s = "#1b2038") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" stroke="${s}" stroke-width="2"/>`;

/** La pieza centrada en (X, cy), girada para ir en el camino vertical; `alto` = hueco entre sus dos puntos. */
function dibujoPieza(p: PiezaCadena, cy: number, alto: number, encendido: boolean): string {
  const k = Math.min(1.3, (alto - 10) / 44), girada = (s: string) => `<g transform="translate(${X} ${cy}) rotate(90) scale(${k})">${s}</g>`;
  switch (p) {
    case "sw": return girada(`${caja(-22, -10, 44, 20, "#3c4466")}${caja(-19, -5, 8, 8, "#d6d2c4", "#555")}${caja(11, -5, 8, 8, "#d6d2c4", "#555")}<rect x="-15" y="-3" width="30" height="5" fill="#ffcf5c"/>`);
    case "r220": return girada(`${caja(-20, -9, 40, 18, "#d8b98a", "#3a2a12")}${[2, 2, 1].map((c, i) => `<rect x="${-13 + i * 8}" y="-9" width="5" height="18" fill="${COLORES[c]![1]}"/>`).join("")}<rect x="13" y="-9" width="4" height="18" fill="#d4a017"/>`);
    case "led": { const l = Math.min(48, alto - 4); return `<image href="arte/piezas/led/led_rojo_${encendido ? "encendido" : "apagado"}.png" x="${X - l / 2}" y="${cy - l / 2}" width="${l}" height="${l}"/>`; }
    case "cable": return girada(hilo("M-22 0h8v-14h28v14h8", "#4fae7e"));
    case "pila": return "";
  }
}
const PILA_X = 208;
/** Pila acostada: el + a la derecha (sube hasta A) y el − a la izquierda (va al último punto). */
const pilaDib = (v: number, y: number) => `${caja(PILA_X + 30, y - 8, 8, 16, "#d6d2c4", "#555")}<rect x="${PILA_X - 30}" y="${y - 18}" width="60" height="36" fill="#2c8a3a" stroke="#14301c" stroke-width="2"/><rect x="${PILA_X - 28}" y="${y - 16}" width="56" height="6" fill="#63d470"/><text x="${PILA_X}" y="${y + 9}" text-anchor="middle" font-size="16" fill="#fff">${voltios(v)} V</text><text x="${PILA_X + 48}" y="${y - 10}" text-anchor="middle" font-size="18" fill="#ffcf5c">+</text><text x="${PILA_X - 46}" y="${y - 10}" text-anchor="middle" font-size="18" fill="#9fd0ff">−</text>`;

export function medir(raiz: HTMLElement, e: Medir, restantes: number, mesa: Mesa): Vista {
  const N = e.cadena.length;
  let H = 420, sel: Sonda | null = null;
  const paso = () => (H - 110 - ARRIBA) / Math.max(1, N - 1), yn = (k: number) => ARRIBA + k * paso();
  const casa = (c: Sonda): [number, number] => (c === "roja" ? [30, H - 64] : [92, H - 30]);
  raiz.innerHTML = `<section class="mm">
    <svg class="escena" id="mmSvg" aria-label="Circuito con ${N - 1} piezas y ${N} puntos de medida"></svg>
    <div class="mmMed">
      <div class="mmLcd" aria-live="polite"><img id="mmIcono" alt=""><div><small id="mmInfo"></small><b id="mmLect">- - -</b></div></div>
      <button type="button" id="mmV" aria-label="Voltios">V</button><button type="button" id="mmC" aria-label="Continuidad">CONT</button><button type="button" id="mmQ" aria-label="Soltar las puntas">✕</button>
    </div>
    <div class="fila"><p role="status" id="mmDice"></p><button type="button" id="mmProbar" disabled>PROBAR</button></div>
  </section>`;
  const $ = buscador(raiz), svg = $<SVGSVGElement>("mmSvg");
  let modo: Modo = "tension", pt: Puntas = { roja: null, negra: null }, marca: PiezaCadena | null = null, hecho = false, pendiente = false;
  let cifra: string | null = null, arr: { cual: Sonda; x: number; y: number } | null = null, aviso = "", ultimoModo: Modo = "tension";
  const pos = (cual: Sonda): [number, number] => (arr?.cual === cual ? [arr.x, arr.y] : pt[cual] !== null ? [TERMINAL, yn(pt[cual]!)] : casa(cual));

  const tip = (cual: Sonda) => {
    const [x, y] = pos(cual), [hx, hy] = casa(cual), c = cual === "roja" ? "#d33a2c" : "#2a2a2e", d = `M${hx} ${hy}Q4 ${(y + hy) / 2 + 20} ${x} ${y}`;
    return `<path data-hilo="${cual}" d="${d}" fill="none" stroke="#0a0a0a" stroke-width="6" pointer-events="none"/><path data-hilo="${cual}" d="${d}" fill="none" stroke="${c}" stroke-width="3" pointer-events="none"/>
      <rect x="${hx - 9}" y="${hy - 6}" width="18" height="12" fill="${c}" stroke="#fff" stroke-width="2"/><text x="${hx}" y="${hy + 24}" text-anchor="middle" font-size="12" fill="#cfd8ff">${cual}</text>`;
  };
  const punta = (cual: Sonda) => {
    const [x, y] = pos(cual), c = cual === "roja" ? "#d33a2c" : "#2a2a2e";
    return `<circle cx="${x}" cy="${y}" r="11" fill="${c}" stroke="${sel === cual ? "#ffcf5c" : "#fff"}" stroke-width="${sel === cual ? 5 : 2}" pointer-events="none"/>${pt[cual] !== null && arr?.cual !== cual ? `<text x="${x}" y="${y + 5}" text-anchor="middle" font-size="14" fill="#fff" pointer-events="none">${letra(pt[cual]!)}</text>` : ""}<circle data-sonda="${cual}" cx="${x}" cy="${y}" r="22" fill="transparent" tabindex="0" role="button" aria-pressed="${sel === cual}" aria-label="Punta ${cual}"/>`;
  };

  function pinta() {
    const s = paso(), yPila = H - 40, fin = yn(N - 1);
    const piezas = e.cadena.slice(1).map((p, i) => ({ p, cy: yn(i) + s / 2 }));
    const foco = (document.activeElement as SVGElement | null)?.getAttribute?.("aria-label");
    svg.innerHTML = `
    <rect width="${W}" height="${H}" fill="#16302b"/>
    ${hilo(`M${X} ${ARRIBA}V${yPila}H${PILA_X - 30}M${PILA_X + 38} ${yPila}H${RETORNO}V12H${X}V${ARRIBA}`)}
    <path id="mmHilo" d="M${RETORNO} ${yPila}V12H${X}V${yPila}H${PILA_X - 30}" fill="none" stroke="none"/>
    ${pilaDib(e.v, yPila)}
    ${piezas.map(({ p, cy }) => `${dibujoPieza(p, cy, s - 8, hecho)}<text x="${X + 28}" y="${cy + 5}" font-size="14" fill="#f2ecdd">${CORTO[p]}</text>`).join("")}
    ${marca ? marcaDib(marca) : ""}
    ${tip("roja")}${tip("negra")}
    ${Array.from({ length: N }, (_, k) => `<path d="M${TERMINAL} ${yn(k)}H${X}" stroke="#d9d6cc" stroke-width="3"/><circle cx="${X}" cy="${yn(k)}" r="5" fill="#d9d6cc" stroke="#111" stroke-width="2"/><circle cx="${TERMINAL}" cy="${yn(k)}" r="14" fill="${pt.roja === k || pt.negra === k ? "#fff" : "#d9d6cc"}" stroke="#111" stroke-width="2"/><text x="${TERMINAL}" y="${yn(k) + 6}" text-anchor="middle" font-size="16" fill="#10142a">${letra(k)}</text>`).join("")}
    ${piezas.map(({ p, cy }) => `<rect x="${X - 28}" y="${cy - s / 2 + 1}" width="${RETORNO - X + 20}" height="${s - 2}" fill="transparent" data-p="${p}" tabindex="0" role="button" aria-label="Pieza: ${nombrePieza(p)}${marca === p ? " (marcada)" : ""}"/>`).join("")}
    <rect x="${PILA_X - 52}" y="${yPila - 26}" width="104" height="52" fill="transparent" data-p="pila" tabindex="0" role="button" aria-label="Pieza: la pila${marca === "pila" ? " (marcada)" : ""}"/>
    ${Array.from({ length: N }, (_, k) => `<circle cx="${TERMINAL}" cy="${yn(k)}" r="${Math.min(24, s / 2)}" fill="transparent" data-n="${k}" tabindex="0" role="button" aria-label="Punto ${letra(k)}"/>`).join("")}
    <g id="mmCargas" pointer-events="none"></g>
    ${punta("roja")}${punta("negra")}`;
    if (foco) svg.querySelector<SVGElement>(`[aria-label="${foco}"]`)?.focus({ preventScroll: true });
  }
  function marcaDib(p: PiezaCadena) {
    const s = paso(), pila = p === "pila";
    const x = pila ? PILA_X - 40 : X - 24, y = pila ? H - 64 : yn(e.cadena.indexOf(p) - 1) + 8, w = pila ? 84 : RETORNO - X + 12, h = pila ? 48 : s - 16;
    return `<rect class="hueco" x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="${hecho ? "#6fd39a" : "#ffcf5c"}" stroke-width="3" stroke-dasharray="6 4" pointer-events="none"/>`;
  }
  function panel() {
    const sondas = pt.roja !== null && pt.negra !== null;
    $("mmLect").textContent = pendiente ? "..." : cifra ?? "- - -";
    $("mmLect").className = cifra === "OL" ? "ol" : "";
    $("mmInfo").textContent = `${modo === "tension" ? "VOLTIOS" : "CONTINUIDAD"} · quedan ${restantes}`;
    $<HTMLImageElement>("mmIcono").src = `arte/herramientas/multimetro_modo_${modo}.png`;
    $("mmV").classList.toggle("on", modo === "tension"); $("mmC").classList.toggle("on", modo === "continuidad");
    $("mmV").setAttribute("aria-pressed", String(modo === "tension")); $("mmC").setAttribute("aria-pressed", String(modo === "continuidad"));
    const b = $<HTMLButtonElement>("mmProbar");
    b.disabled = !marca || hecho; b.textContent = marca ? `PROBAR: ${CORTO[marca]}` : "PROBAR";
    $<HTMLButtonElement>("mmQ").disabled = !(sondas || pt.roja !== null || pt.negra !== null) || pendiente;
  }
  const dice = (t?: string) => {
    aviso = t ?? aviso;
    $("mmDice").textContent = hecho ? aviso : aviso || (marca ? "Pulsa PROBAR." : "Una pieza corta el camino: mídela.");
    panel();
  };

  function colocar(n: number, cual: Sonda) {
    if (hecho || pendiente) return;
    const r = poner(pt, n, cual);
    sel = null;
    if (r.medir && restantes <= 0) { pinta(); return dice("Sin medidas: marca la pieza dañada."); }
    const cambio = r.roja !== pt.roja || r.negra !== pt.negra;
    pt = { roja: r.roja, negra: r.negra };
    cifra = null; pinta();
    if (!cambio) return panel();
    if (!r.medir) return dice(`${cual === "roja" ? "Roja" : "Negra"} en ${letra(n)}. Falta la otra.`);
    pendiente = true; ultimoModo = modo; mesa.sonar("pieza"); mesa.medir(puntoMedida(pt.roja!, pt.negra!), modo);
    dice(`Midiendo ${letra(pt.roja!)} y ${letra(pt.negra!)}…`);
  }
  function elige(cual: Sonda) {
    if (hecho || pendiente) return;
    sel = sel === cual ? null : cual; pinta(); dice(sel ? "Ahora toca un punto." : "");
  }
  function suelta() { if (pendiente) return; sel = null; pt = { roja: null, negra: null }; cifra = null; pinta(); dice("Puntas sueltas."); }
  function cambiaModo(m: Modo) {
    if (hecho || pendiente || m === modo) return;
    modo = m; sel = null; pt = { roja: null, negra: null }; cifra = null; pinta();
    dice(m === "tension" ? "VOLTIOS: tensión entre dos puntos." : "CONTINUIDAD: pita si el camino cierra.");
  }
  function marcar(p: PiezaCadena) {
    if (hecho) return;
    marca = marca === p ? null : p; mesa.sonar("pieza"); pinta();
    dice(marca ? `Marcaste ${nombrePieza(marca)}. Pulsa PROBAR.` : "Marca quitada.");
  }
  function probar() {
    if (!marca || hecho) return;
    if (mesa.espera() > 0) return dice("Espera un momento.");
    if (!jugadaValida(marca)) { mesa.sonar("rechazo"); return dice(`No es ${nombrePieza(marca)}.${marca === "r220" || marca === "led" ? " Sana puede marcar 0 V." : " Mide sus puntos."}`); }
    mesa.probar(jugadaDe(marca)); dice("Probando…");
  }

  // arrastre de puntas: no se vuelve a dibujar todo mientras se arrastra, para no perder el dedo
  function empieza(ev: PointerEvent, cual: Sonda) {
    if (hecho || pendiente) return;
    ev.preventDefault();
    const inicio = [ev.clientX, ev.clientY];
    let va = false;
    const mueve = (m: PointerEvent) => {
      if (!va && Math.hypot(m.clientX - inicio[0]!, m.clientY - inicio[1]!) < 6) return;
      const p = punto(svg, m);
      if (!va) { va = true; pt = { ...pt, [cual]: null }; cifra = null; }
      arr = { cual, x: Math.max(0, Math.min(W, p.x)), y: Math.max(0, Math.min(H, p.y)) };
      pinta();
    };
    const fin = (u: PointerEvent) => {
      removeEventListener("pointermove", mueve); removeEventListener("pointerup", fin); removeEventListener("pointercancel", fin);
      if (!va) return elige(cual); // toque sin arrastre: queda elegida
      const p = punto(svg, u), cerca = Array.from({ length: N }, (_, k) => k).map((k) => [k, Math.min(Math.hypot(p.x - TERMINAL, p.y - yn(k)), Math.hypot(p.x - X, p.y - yn(k)))] as const).filter(([, d]) => d <= 28).sort((a, b) => a[1] - b[1])[0];
      arr = null; pinta();
      if (cerca) colocar(cerca[0], cual); else { pinta(); dice("Suéltala sobre un punto."); }
    };
    addEventListener("pointermove", mueve); addEventListener("pointerup", fin); addEventListener("pointercancel", fin);
  }
  svg.onpointerdown = (ev) => { const c = (ev.target as SVGElement).dataset.sonda as Sonda | undefined; if (c) empieza(ev, c); };
  const toca = (el: SVGElement) => {
    const d = el.dataset;
    if (d.n !== undefined) { if (sel) colocar(+d.n, sel); else dice("Primero toca o arrastra una punta."); } else if (d.p) marcar(d.p as PiezaCadena);
  };
  svg.onclick = (ev) => {
    const el = ev.target as SVGElement;
    if (!el.dataset.sonda) toca(el); else if (!ev.detail) elige(el.dataset.sonda as Sonda); // lector de pantalla: click sin puntero
  };
  svg.onkeydown = (ev) => {
    if (ev.key !== "Enter" && ev.key !== " ") return;
    ev.preventDefault();
    const el = ev.target as SVGElement;
    if (el.dataset.sonda) elige(el.dataset.sonda as Sonda); else toca(el);
  };
  $("mmV").onclick = () => cambiaModo("tension");
  $("mmC").onclick = () => cambiaModo("continuidad");
  $("mmQ").onclick = suelta;
  $("mmProbar").onclick = probar;
  estirar(svg, W, 340, 500, (h) => { H = h; pinta(); });
  dice();

  let avance = 0;
  return {
    cuadro(dt) {
      avance += 90 * dt;
      $("mmCargas").innerHTML = hecho && !quieto ? cargas($("mmHilo"), 24, avance) : "";
    },
    medida(v, p, n, pasa) {
      const [a, b] = p.split("~").map(Number) as [number, number];
      restantes = n; pendiente = false;
      const l = lectura(ultimoModo, a, b, e.v, v, pasa === true);
      cifra = l.cifra; pinta(); dice(l.texto);
    },
    veredicto(v, jugada) {
      pendiente = false;
      if (v === "correcto") { hecho = true; pinta(); return dice("¡Correcto! Ahí estaba cortado el camino."); }
      const m = /^x:(\w+)/.exec(jugada)?.[1] as PiezaCadena | undefined, p = m ? nombrePieza(m) : "esa pieza";
      marca = null; pinta();
      dice(`No es ${p}. La cortada acapara el voltaje.`);
    },
    pista(n) { return PISTAS[Math.min(Math.max(n, 1), PISTAS.length) - 1]!; },
  };
}
