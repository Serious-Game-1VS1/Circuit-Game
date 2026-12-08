/**
 * Pod 2 «Mide y marca» (boceto BOCETO-CARRERA-v3, pestaña «Mide y marca»): un camino con UNA pieza cortada que no se ve a simple vista.
 * Se mide con un multímetro de dos puntas (roja y negra: se arrastran o se toca el punto) en voltios o continuidad, con medidas limitadas,
 * y se marca la pieza dañada tocándola. Puntos «0..N-1» (letras A, B… en pantalla): el árbitro los entiende tal cual (engine/ejercicios/medir.ts).
 */
import { leerMedir, type PiezaCadena } from "../../../spike/src/engine/ejercicios/medir";
import type { EjercicioVisto } from "../../../spike/src/engine/ejercicios";
import { buscador, cargas, coma, COLORES, punto, quieto, voltios, type Mesa, type Vista } from "./dibujo";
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
/** En continuidad se mide sin pila (la Ruta enseña a quitarla): la pila se dibuja desconectada. */
export const pilaFuera = (modo: Modo) => modo === "continuidad";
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
      ? { cifra: "PASA", texto: `Pitido: entre ${par} el camino está cerrado, sin cortes. La continuidad se mide sin pila.` }
      : { cifra: "OL", texto: `OL (fuera de rango): entre ${par} no pasa la corriente. Puede haber un corte, o una pieza con mucha resistencia, como la resistencia o el LED.` };
  }
  const v = Math.abs(voltiosLeidos), signo = voltiosLeidos < 0 ? " El − dice que la punta roja está en el lado de menos tensión: cambia las puntas para leer +." : "";
  if (v < 0.05) return { cifra: firmada(voltiosLeidos), texto: `0 V entre ${par}: no hay diferencia de tensión. Si no circula corriente, una resistencia o un LED no «gastan» voltaje, y dos puntos del mismo tramo del cable tampoco.` };
  if (v >= vPila - 0.05) return { cifra: firmada(voltiosLeidos), texto: `Voltaje completo (${voltios(vPila)} V) entre ${par}: toda la tensión de la pila aparece ahí. Mira si entre esos dos puntos el camino se corta.${signo}` };
  return { cifra: firmada(voltiosLeidos), texto: `${coma(v, 1)} V entre ${par}: una parte de la tensión de la pila.${signo}` };
}

const NOMBRES: Record<PiezaCadena, string> = { pila: "la pila", sw: "el interruptor", r220: "la resistencia", led: "el LED", cable: "el cable" };
const nombrePieza = (p: PiezaCadena) => NOMBRES[p];
const CORTO: Record<PiezaCadena, string> = { pila: "Pila", sw: "Interruptor", r220: "Resistencia", led: "LED", cable: "Cable" };
const PISTAS = [
  "A simple vista no se nota qué pieza está dañada: hay que medir. Toca dos puntos (o arrastra las puntas) y mira la lectura.",
  "En VOLTIOS, pon las puntas a los dos lados de una pieza (puntos seguidos). Si marca casi toda la tensión de la pila, el camino se corta en esa pieza.",
  "En CONTINUIDAD (sin pila) «PASA» es camino cerrado y «OL» es camino abierto, pero la resistencia y el LED también dan OL: por eso conviene mirar los voltios.",
  "Ve acotando: mide a un lado y a otro; el voltaje completo aparece de un lado del corte y 0 V del otro. Cuando estés seguro, toca la pieza y pulsa PROBAR.",
];

// ------------------------------------------------------------------ dibujo
const X0 = 30, X1 = 330, Y = 45, PILA_Y = 115;
const hilo = (d: string, c = "#7d7461") => `<path d="${d}" fill="none" stroke="#0a0a0a" stroke-width="8"/><path d="${d}" fill="none" stroke="${c}" stroke-width="5"/>`;
const caja = (x: number, y: number, w: number, h: number, c: string, s = "#1b2038") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}" stroke="${s}" stroke-width="2"/>`;

function dibujoPieza(p: PiezaCadena, cx: number, encendido: boolean): string {
  switch (p) {
    case "sw": return `${caja(cx - 22, Y - 10, 44, 20, "#3c4466")}${caja(cx - 19, Y - 5, 8, 8, "#d6d2c4", "#555")}${caja(cx + 11, Y - 5, 8, 8, "#d6d2c4", "#555")}<rect x="${cx - 15}" y="${Y - 3}" width="30" height="5" fill="#ffcf5c"/>`;
    case "r220": return `${caja(cx - 20, Y - 9, 40, 18, "#d8b98a", "#3a2a12")}${[2, 2, 1].map((c, k) => `<rect x="${cx - 13 + k * 8}" y="${Y - 9}" width="5" height="18" fill="${COLORES[c]![1]}"/>`).join("")}<rect x="${cx + 13}" y="${Y - 9}" width="4" height="18" fill="#d4a017"/>`;
    case "led": return `<image href="arte/piezas/led/led_rojo_${encendido ? "encendido" : "apagado"}.png" x="${cx - 21}" y="${Y - 27}" width="42" height="42"/>`;
    case "cable": return hilo(`M${cx - 22} ${Y}h8v-10h28v10h8`, "#4fae7e");
    case "pila": return "";
  }
}
const pilaDib = (v: number) => `${caja(158, PILA_Y - 22, 44, 8, "#d6d2c4", "#555")}<rect x="150" y="${PILA_Y - 16}" width="60" height="32" fill="#2c8a3a" stroke="#14301c" stroke-width="2"/><rect x="152" y="${PILA_Y - 14}" width="56" height="6" fill="#63d470"/><text x="180" y="${PILA_Y + 10}" text-anchor="middle" font-size="14" fill="#fff">${voltios(v)} V</text><text x="141" y="${PILA_Y - 6}" text-anchor="end" font-size="14" fill="#ffcf5c">+</text><text x="219" y="${PILA_Y - 6}" font-size="14" fill="#9fd0ff">−</text>`;

export function medir(raiz: HTMLElement, e: Medir, restantes: number, mesa: Mesa): Vista {
  const N = e.cadena.length, xn = (k: number) => X0 + (k * (X1 - X0)) / Math.max(1, N - 1);
  const casa: Record<Sonda, [number, number]> = { roja: [70, 148], negra: [290, 148] };
  raiz.innerHTML = `<section class="mm">
    <p class="caja meta">El LED no enciende y la pila es nueva: una pieza corta el camino. Mide, halla cuál es y márcala.</p>
    <svg class="escena" id="mmSvg" viewBox="0 0 360 172" aria-label="Circuito con ${N - 1} piezas y ${N} puntos de medida"></svg>
    <div class="mmMed">
      <div class="mmLcd" aria-live="polite"><img id="mmIcono" alt=""><div><small id="mmInfo"></small><b id="mmLect">- - -</b></div></div>
      <button type="button" id="mmV" aria-label="Voltios">V</button><button type="button" id="mmC" aria-label="Continuidad">CONT</button><button type="button" id="mmQ" aria-label="Soltar las puntas">✕</button>
    </div>
    <p role="status" id="mmDice"></p>
    <button type="button" id="mmProbar" disabled>PROBAR</button>
  </section>`;
  const $ = buscador(raiz), svg = $<SVGSVGElement>("mmSvg");
  let modo: Modo = "tension", pt: Puntas = { roja: null, negra: null }, marca: PiezaCadena | null = null, hecho = false, pendiente = false;
  let cifra: string | null = null, arr: { cual: Sonda; x: number; y: number } | null = null, aviso = "", ultimoModo: Modo = "tension";
  const pos = (cual: Sonda): [number, number] => (arr?.cual === cual ? [arr.x, arr.y] : pt[cual] !== null ? [xn(pt[cual]!), Y] : casa[cual]);

  const tip = (cual: Sonda) => {
    const [x, y] = pos(cual), [hx, hy] = casa[cual], c = cual === "roja" ? "#d33a2c" : "#2a2a2e", dx = (x + hx) / 2;
    return `<path data-hilo="${cual}" d="M${hx} ${hy}Q${dx} ${Math.max(y, hy) + 18} ${x} ${y}" fill="none" stroke="#0a0a0a" stroke-width="7"/><path data-hilo="${cual}" d="M${hx} ${hy}Q${dx} ${Math.max(y, hy) + 18} ${x} ${y}" fill="none" stroke="${c}" stroke-width="4"/>
      <rect x="${hx - 9}" y="${hy - 5}" width="18" height="12" fill="${c}" stroke="#fff" stroke-width="2"/><text x="${hx}" y="${hy + 21}" text-anchor="middle" font-size="10" fill="#cfd8ff">${cual === "roja" ? "roja" : "negra"}</text>`;
  };
  const punta = (cual: Sonda) => {
    const [x, y] = pos(cual), c = cual === "roja" ? "#d33a2c" : "#2a2a2e";
    return `<circle data-sonda="${cual}" cx="${x}" cy="${y}" r="9" fill="${c}" stroke="#fff" stroke-width="2"/><circle data-sonda="${cual}" cx="${x}" cy="${y}" r="19" fill="transparent" tabindex="-1" aria-label="Punta ${cual}"/>`;
  };

  function pinta() {
    const piezas = e.cadena.slice(1).map((p, i) => ({ p, cx: (xn(i) + xn(i + 1)) / 2, i }));
    svg.innerHTML = `
    <rect width="360" height="172" fill="#16302b"/>
    ${hilo(`M${xn(0)} ${PILA_Y}V${Y}H${xn(N - 1)}V${PILA_Y}`)}${hilo(`M${xn(0)} ${PILA_Y}H150M210 ${PILA_Y}H${xn(N - 1)}`)}
    <path id="mmHilo" d="M150 ${PILA_Y}H${xn(0)}V${Y}H${xn(N - 1)}V${PILA_Y}H210" fill="none" stroke="none"/>
    ${pilaFuera(modo) ? `<g data-pila="fuera" transform="translate(0 22)" opacity=".5">${pilaDib(e.v)}</g>` : pilaDib(e.v)}
    ${piezas.map(({ p, cx }) => dibujoPieza(p, cx, hecho)).join("")}
    ${piezas.map(({ p, cx }) => `<text x="${cx}" y="${Y + 36}" text-anchor="middle" font-size="10" fill="#f2ecdd">${CORTO[p]}</text>`).join("")}
    ${marca ? marcaDib(marca) : ""}
    ${Array.from({ length: N }, (_, k) => `<circle cx="${xn(k)}" cy="${Y}" r="7" fill="${pt.roja === k || pt.negra === k ? "#fff" : "#d9d6cc"}" stroke="#111" stroke-width="2"/><text x="${xn(k)}" y="${Y - 14}" text-anchor="middle" font-size="12" fill="#ffcf5c">${letra(k)}</text>`).join("")}
    ${piezas.map(({ p, cx }) => `<rect x="${cx - 24}" y="${Y - 26}" width="48" height="52" fill="transparent" data-p="${p}" tabindex="0" role="button" aria-label="Pieza: ${nombrePieza(p)}${marca === p ? " (marcada)" : ""}"/>`).join("")}
    <rect x="150" y="${PILA_Y - 24}" width="60" height="42" fill="transparent" data-p="pila" tabindex="0" role="button" aria-label="Pieza: la pila${marca === "pila" ? " (marcada)" : ""}"/>
    ${Array.from({ length: N }, (_, k) => `<circle cx="${xn(k)}" cy="${Y}" r="15" fill="transparent" data-n="${k}" tabindex="0" role="button" aria-label="Punto ${letra(k)}"/>`).join("")}
    <g id="mmCargas" pointer-events="none"></g>
    ${tip("roja")}${tip("negra")}${punta("roja")}${punta("negra")}`;
  }
  function marcaDib(p: PiezaCadena) {
    const cx = p === "pila" ? 180 : (() => { const i = e.cadena.indexOf(p) - 1; return (xn(i) + xn(i + 1)) / 2; })(), cy = p === "pila" ? PILA_Y : Y;
    return `<rect class="hueco" x="${cx - 28}" y="${cy - 28}" width="56" height="${p === "pila" ? 44 : 56}" fill="none" stroke="${hecho ? "#6fd39a" : "#ffcf5c"}" stroke-width="3" stroke-dasharray="6 4" pointer-events="none"/>`;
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
    $("mmDice").textContent = hecho ? aviso : aviso || (marca ? "Pulsa PROBAR para comprobar tu marca." : "Toca un punto para la punta roja y otro para la negra, o arrástralas. Para marcar una pieza, tócala.");
    panel();
  };

  function colocar(n: number, cual?: Sonda) {
    if (hecho || pendiente) return;
    const r = poner(pt, n, cual);
    if (r.medir && restantes <= 0) { pinta(); return dice("Ya no quedan medidas: decide qué pieza marcar con lo que sabes."); }
    const cambio = r.roja !== pt.roja || r.negra !== pt.negra;
    pt = { roja: r.roja, negra: r.negra };
    cifra = null; pinta();
    if (!cambio) return panel();
    if (!r.medir) return dice(`Punta ${pt.roja !== null ? "roja" : "negra"} en ${letra(n)}. Falta la otra: toca otro punto o arrastra la punta.`);
    pendiente = true; ultimoModo = modo; mesa.sonar("pieza"); mesa.medir(puntoMedida(pt.roja!, pt.negra!), modo);
    dice(`Midiendo entre ${letra(pt.roja!)} y ${letra(pt.negra!)}…`);
  }
  function suelta() { if (pendiente) return; pt = { roja: null, negra: null }; cifra = null; pinta(); dice("Puntas sueltas. Toca dos puntos para medir."); }
  function cambiaModo(m: Modo) {
    if (hecho || pendiente || m === modo) return;
    modo = m; pt = { roja: null, negra: null }; cifra = null; pinta();
    dice(m === "tension" ? "VOLTIOS: mide la diferencia de tensión entre dos puntos. Lee el signo: + es que la roja está en el lado de más tensión." : "CONTINUIDAD: la pila queda fuera; suena si hay un camino cerrado entre los puntos. «OL» significa camino abierto o con mucha resistencia.");
  }
  function marcar(p: PiezaCadena) {
    if (hecho) return;
    marca = marca === p ? null : p; mesa.sonar("pieza"); pinta();
    dice(marca ? `Marcaste ${nombrePieza(marca)}. Si estás seguro, pulsa PROBAR.` : "Quitaste la marca.");
  }
  function probar() {
    if (!marca || hecho) return;
    if (mesa.espera() > 0) return dice("Espera un momento antes de volver a probar.");
    if (!jugadaValida(marca)) { mesa.sonar("rechazo"); return dice(`${nombrePieza(marca)[0]!.toUpperCase()}${nombrePieza(marca).slice(1)} no corta el camino: mide entre sus puntos y verás que no es.${marca === "r220" || marca === "led" ? " Una pieza sana puede marcar 0 V si no circula corriente." : ""} Marca otra.`); }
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
      arr = { cual, x: Math.max(0, Math.min(360, p.x)), y: Math.max(0, Math.min(172, p.y)) };
      pinta();
    };
    const fin = (u: PointerEvent) => {
      removeEventListener("pointermove", mueve); removeEventListener("pointerup", fin); removeEventListener("pointercancel", fin);
      if (!va) return;
      const p = punto(svg, u), cerca = Array.from({ length: N }, (_, k) => k).map((k) => [k, Math.hypot(p.x - xn(k), p.y - Y)] as const).filter(([, d]) => d <= 26).sort((a, b) => a[1] - b[1])[0];
      arr = null; pinta();
      if (cerca) colocar(cerca[0], cual); else dice("Punta suelta. Suéltala encima de un punto (A, B…).");
    };
    addEventListener("pointermove", mueve); addEventListener("pointerup", fin); addEventListener("pointercancel", fin);
  }
  svg.onpointerdown = (ev) => { const c = (ev.target as SVGElement).dataset.sonda as Sonda | undefined; if (c) empieza(ev, c); };
  const toca = (el: SVGElement) => { const d = el.dataset; if (d.n !== undefined) colocar(+d.n); else if (d.p) marcar(d.p as PiezaCadena); };
  svg.onclick = (ev) => toca(ev.target as SVGElement);
  svg.onkeydown = (ev) => { if (ev.key === "Enter") { ev.preventDefault(); toca(ev.target as SVGElement); } };
  $("mmV").onclick = () => cambiaModo("tension");
  $("mmC").onclick = () => cambiaModo("continuidad");
  $("mmQ").onclick = suelta;
  $("mmProbar").onclick = probar;
  pinta(); dice();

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
      if (v === "correcto") { hecho = true; pinta(); return dice(`¡Correcto! Ahí el camino estaba cortado y esa pieza se quedaba con toda la tensión: por eso el LED no encendía.`); }
      const m = /^x:(\w+)/.exec(jugada)?.[1] as PiezaCadena | undefined, p = m ? nombrePieza(m) : "esa pieza";
      marca = null; pinta();
      dice(`No: ${p} no es la dañada. Sigue midiendo: la pieza cortada se queda con casi toda la tensión de la pila y las demás con 0 V.`);
    },
    pista(n) { return PISTAS[Math.min(Math.max(n, 1), PISTAS.length) - 1]!; },
  };
}
