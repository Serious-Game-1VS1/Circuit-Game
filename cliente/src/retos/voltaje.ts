/**
 * Pod 3 «voltaje» (boceto «Perilla y voltaje»): fuente DC con perilla de 0 a 12 V, resistencia limitadora que el jugador pinta, LED que se
 * quema por encima de 30 mA y amperímetro con zonas. PROBAR manda `v:<V>:p:<ohm>`. No avisa «bien/mal» antes de probar: lo dice el árbitro.
 */
import { leerVoltaje, type EjercicioVisto } from "../../../spike/src/engine/ejercicios";
import { corrienteLed, estadoLed, IBURN, VF } from "../../../spike/src/engine/fisica";
import { bandeja, buscador, cargas, cerca, chispas, chispazo, coma, cuerpoR, estirar, humo, ohmios, punto, resistencia, tornillo, voltios, type Mesa, type Vista } from "./dibujo";
import { abrirPintor } from "./pintor";
import "./voltaje.css";

type Voltaje = Extract<EjercicioVisto, { tipo: "voltaje" }>;
export type ZonaAmp = "apagado" | "justa" | "pasa" | "peligro";

// ------------------------------------------------------------------ lógica pura (test/voltaje.test.ts)
/** Segundos por encima de IBURN antes de que el LED se queme. */
export const T_QUEMA = 0.4;
/** Corriente (mA) por R y el LED; R = 0 es un cable: no frena nada. R null = camino abierto. */
export const corriente = (v: number, r: number | null) => (r === null ? 0 : r > 0 ? corrienteLed(v, r) : v > VF ? 9999 : 0);
export const zonaAmp = (i: number): ZonaAmp => (i > IBURN ? "peligro" : i > 20 ? "pasa" : i >= 10 ? "justa" : "apagado");
/** Perilla: voltios tras girar `d` (puede ser fracción), en pasos de 0,5 y dentro de 0..vmax. */
export const gira = (v: number, d: number, vmax: number) => Math.max(0, Math.min(vmax, Math.round((v + d) * 2) / 2));
/** Segundos acumulados con el LED pasado de corriente (vuelve a 0 al bajar). */
export const calentar = (calor: number, i: number, dt: number) => (i > IBURN ? calor + dt : 0);
export const jugadaVoltaje = (v: number, ohm: number) => `v:${v}:p:${ohm}`;
/** Lo que se le dice al jugador tras el veredicto (usa solo lo que él ya hizo, sin dar la R). */
export function textoVeredicto(v: string, jugada: string, vmax: number): string {
  const j = leerVoltaje(jugada);
  if (!j) return "";
  const i = corriente(j.v, j.ohm), imax = corriente(vmax, j.ohm), mA = coma(i, 0);
  if (j.ohm === 0) return "0 Ω es un cable: no frena.";
  if (v === "correcto") return `¡Justo! ${mA} mA; la R protege hasta ${voltios(vmax)} V.`;
  if (v === "se quema") return `¡Quemado! ${mA} mA y aguanta 30.`;
  if (v === "poco") return `Poca: ${mA} mA. Revisa perilla o R.`;
  if (v === "demasiado") return `Mucha: ${mA} mA. Revisa perilla o R.`;
  return `Ahora ${mA} mA, pero a ${voltios(vmax)} V: ${coma(imax, 0)} mA.`;
}

// ------------------------------------------------------------------ vista: viewBox 300×H en vertical (fuente arriba, R y LED en el camino, amperímetro abajo)
const W = 300;
const K = { x: 224, y: 82 }; // centro de la perilla
const X = 160; // columna de R y LED
const AMP = { x: 12, w: 276, max: 50 }; // barra del amperímetro: 0..50 mA
const ampX = (i: number) => AMP.x + (AMP.w * Math.min(i, AMP.max)) / AMP.max;
const angulo = (p: DOMPoint) => (Math.atan2(p.x - K.x, K.y - p.y) * 180) / Math.PI;
const LED_PNG = (e: string) => `arte/piezas/led/led_rojo_${e}.png`;

export function voltaje(raiz: HTMLElement, ej: Voltaje, mesa: Mesa): Vista {
  const vmax = ej.vmax;
  raiz.innerHTML = `<section class="vt">
    <svg class="escena" id="banco" aria-label="Fuente de voltaje con perilla, resistencia, LED y amperímetro"></svg>
    <div class="fila"><p role="status" id="dice"></p><button type="button" id="prueba" disabled>PROBAR</button></div>
    <div class="gaveta" id="gav"></div>
  </section>`;
  const $ = buscador(raiz), svg = $<SVGSVGElement>("banco"), fx = chispazo();
  const s = { v: 0, r: null as number | null, bandas: null as number[] | null, quemado: false, calor: 0, aviso: "" };
  let avance = 0, tomado: { a: number; v: number } | null = null, H = 420;
  const corr = () => (s.quemado ? 0 : corriente(s.v, s.r));
  /** Alturas de la R y del LED: se reparten lo que queda entre la fuente y el amperímetro. */
  const yR = () => 176 + (H - 242) * 0.27, yL = () => 176 + (H - 242) * 0.74;

  function pinta() {
    const i = corr(), est = estadoLed(i, s.quemado), ang = (s.v / vmax) * 270 - 135, r = yR(), l = yL(), fondo = H - 60;
    const zona = (a: number, b: number, c: string) => `<rect x="${ampX(a)}" y="${H - 28}" width="${ampX(b) - ampX(a)}" height="16" fill="${c}" stroke="#05070f" stroke-width="1.5"/>`;
    const ticks = Array.from({ length: 11 }, (_, k) => `<path d="M${K.x} ${K.y - 54}v8" stroke="#cfe8ff" stroke-width="2" transform="rotate(${k * 27 - 135} ${K.x} ${K.y})"/>`).join("");
    const btn = (x: number, t: string, id: string, nombre: string) => `<rect x="${x - 29}" y="96" width="58" height="52" fill="#2a3150" stroke="#05070f" stroke-width="3" data-id="${id}" tabindex="0" role="button" aria-label="${nombre}"/><text x="${x}" y="132" text-anchor="middle" font-size="32" fill="#fff" pointer-events="none">${t}</text>`;
    const camino = `M${X} 170V${fondo}H22V170`;
    svg.innerHTML = `
    <path id="hilo" d="${camino}" fill="none" stroke="none"/>
    <path d="M${X} 170V${l}" fill="none" stroke="#f2c21b" stroke-width="6"/><path d="M${X} ${l}V${fondo}H22V170" fill="none" stroke="#3b3f4a" stroke-width="6"/>
    <g id="cargas" pointer-events="none"></g>
    <rect x="4" y="4" width="${W - 8}" height="166" fill="#4b5563" stroke="#111827" stroke-width="3"/><rect x="7" y="7" width="${W - 14}" height="3" fill="#7b8794"/>
    <text x="14" y="24" font-size="12" fill="#ffd23f">FUENTE · 0 A ${vmax} V</text>${tornillo(286, 18)}
    <rect x="14" y="34" width="126" height="52" fill="#07110c" stroke="#111" stroke-width="3"/><text x="77" y="71" text-anchor="middle" font-size="30" fill="#6fe0a0">${coma(s.v, 1)} V</text>
    ${btn(43, "−", "menos", "Bajar medio voltio")}${btn(111, "+", "mas", "Subir medio voltio")}
    ${ticks}<circle cx="${K.x}" cy="${K.y}" r="44" fill="#6b4a2b" stroke="#111" stroke-width="4" data-id="perilla" tabindex="0" role="slider" aria-label="Perilla de voltaje" aria-valuemin="0" aria-valuemax="${vmax}" aria-valuenow="${s.v}"/>
    <g pointer-events="none" transform="rotate(${ang} ${K.x} ${K.y})"><circle cx="${K.x}" cy="${K.y}" r="31" fill="#8b6238" stroke="#4a3118" stroke-width="3"/><path d="M${K.x} ${K.y}V${K.y - 29}" stroke="#ffd23f" stroke-width="7"/></g>
    <circle cx="22" cy="170" r="6" fill="#111" stroke="#cfd6df" stroke-width="2"/><circle cx="${X}" cy="170" r="6" fill="#c2332b" stroke="#cfd6df" stroke-width="2"/><text x="34" y="162" font-size="16" fill="#cfe8ff">−</text><text x="${X + 12}" y="162" font-size="16" fill="#ff8a8a">+</text>
    <rect x="${X - 50}" y="${r - 28}" width="100" height="56" fill="${s.r === null ? "#0b1a1a" : "#d9d2bd"}" stroke="${s.r === null ? "#ffd23f" : "#3a4c86"}" stroke-width="3" ${s.r === null ? `stroke-dasharray="6 4" class="hueco"` : ""}/>
    <g pointer-events="none">${s.r === null ? `<text x="${X}" y="${r + 7}" text-anchor="middle" font-size="18" fill="#ff8a8a">R = ?</text>` : `<g transform="translate(${X} ${r}) rotate(90) scale(.8)">${cuerpoR(0, 0, s.bandas ? resistencia(s.bandas, 46, 22) : "")}</g>`}</g>
    <text x="${X + 58}" y="${r + (s.r === null ? 5 : -3)}" font-size="13" fill="#cfe8ff">RESIST.</text>${s.r === null ? "" : `<text x="${X + 58}" y="${r + 15}" font-size="15" fill="#ffd23f">${ohmios(s.r)}</text>`}
    <rect x="${X - 50}" y="${r - 28}" width="100" height="56" fill="transparent" data-id="slot" data-s="r" tabindex="0" role="button" aria-label="${s.r === null ? "Hueco de la resistencia" : `Resistencia de ${ohmios(s.r)}: tócala para pintar otra`}"/>
    <image href="${LED_PNG(est)}" x="${X - 28}" y="${l - 28}" width="56" height="56" pointer-events="none"/>
    <text x="${X + 58}" y="${l + 5}" font-size="13" fill="${s.quemado ? "#ff5d5d" : "#cfe8ff"}">${s.quemado ? "QUEMADO" : "LED"}</text>
    <rect x="${X - 40}" y="${l - 28}" width="80" height="56" fill="transparent" data-id="led" data-s="led" tabindex="0" role="button" aria-label="LED${s.quemado ? " quemado" : ""}"/>
    <text x="${AMP.x}" y="${H - 36}" font-size="13" fill="#9fb0e6">AMPERÍMETRO</text><text x="${AMP.x + AMP.w}" y="${H - 36}" text-anchor="end" font-size="16" fill="#ffd23f">${coma(i > 999 ? 999 : i, i < 10 ? 1 : 0)} mA</text>
    ${zona(0, 10, "#50607f")}${zona(10, 20, "#3ddc84")}${zona(20, 30, "#f59e0b")}${zona(30, 50, "#ff4040")}
    <path d="M${ampX(i)} ${H - 13}l-7 10h14z" fill="#fff" stroke="#111" stroke-width="1.5"/>
    <g id="fx" pointer-events="none"></g>`;
    $<HTMLButtonElement>("prueba").disabled = s.r === null;
    $("gav").classList.toggle("frio", mesa.espera() > 0);
    $("dice").textContent = s.aviso || estadoTexto();
  }
  function estadoTexto() {
    const i = corr();
    if (s.quemado) return "LED quemado: pon uno nuevo.";
    if (s.r === null) return "Camino abierto: falta la resistencia.";
    if (s.v <= VF) return `Con ${voltios(s.v)} V no enciende: sube.`;
    return `Pasan ${coma(i, 0)} mA. Meta: 10 a 20.`;
  }
  const quemar = () => { s.quemado = true; s.calor = 0; fx.salta(X, yL()); navigator.vibrate?.(180); if (s.r !== null) mesa.probar(jugadaVoltaje(s.v, s.r)); };

  function pintar() {
    abrirPintor(raiz, {
      texto: `Hasta ${voltios(vmax)} V. LED: ${VF} V, máximo ${IBURN} mA. ¿Ohmios?`,
      alPoner(ohm, b) {
        if (ohm > 999999) { s.aviso = "Esa R es enorme: pinta una menor."; return pinta(); }
        s.r = ohm; s.bandas = b; s.aviso = ""; mesa.sonar("pieza"); pinta();
      },
    });
  }
  function pon(id: string, sitio: string) {
    tray.limpiar();
    if (sitio !== (id === "r" ? "r" : "led")) { mesa.sonar("rechazo"); s.aviso = "Ahí no va esa pieza."; return pinta(); }
    if (id === "r") return pintar();
    if (!s.quemado) { s.aviso = "Ese LED aún sirve."; return pinta(); }
    s.quemado = false; s.calor = 0; s.aviso = ""; fx.apaga(); mesa.sonar("pieza"); pinta();
  }
  function toca(sitio: string) {
    const sel = tray.elegida();
    if (sel) return pon(sel.id, sitio);
    if (sitio === "r" && s.r !== null) return pintar();
    if (sitio === "r" || s.quemado) { s.aviso = "Primero toca o arrastra una pieza."; pinta(); }
  }
  const tray = bandeja($("gav"), [
    { id: "r", nombre: "Resistencia", detalle: "", aria: "Resistencia sin color, la pintas tú", dibujo: cuerpoR(0, 0, `<text y="5" text-anchor="middle" font-size="14" fill="#4a3718">?</text>`) },
    { id: "led", nombre: "LED nuevo", detalle: "", aria: "LED nuevo, reemplaza al quemado", dibujo: `<image href="${LED_PNG("apagado")}" x="-22" y="-23" width="44" height="44"/>` },
  ], (p) => { s.aviso = p ? "Ahora toca su sitio." : ""; pinta(); }, (p, sitio) => { if (sitio) pon(p.id, sitio); });

  const gir = (d: number) => { const v = gira(s.v, d, vmax); if (v !== s.v) { s.v = v; s.aviso = ""; pinta(); } };
  const foco = (id?: string) => { if (id) svg.querySelector<SVGElement>(`[data-id=${id}]`)?.focus({ preventScroll: true }); };
  svg.onpointerdown = (ev) => {
    const p = punto(svg, ev), id = (ev.target as SVGElement).dataset?.id;
    if (id === "menos" || id === "mas") { ev.preventDefault(); gir(id === "mas" ? 0.5 : -0.5); return foco(id); }
    if (id === "slot" || id === "led") return;
    if (!cerca(p, K.x, K.y, 56)) return;
    tomado = { a: angulo(p), v: s.v }; svg.setPointerCapture(ev.pointerId); ev.preventDefault();
  };
  svg.onpointermove = (ev) => {
    if (!tomado) return;
    const a = angulo(punto(svg, ev)), d = ((a - tomado.a + 540) % 360) - 180; tomado.a = a;
    tomado.v = Math.max(0, Math.min(vmax, tomado.v + (d / 270) * vmax));
    const v = gira(tomado.v, 0, vmax); if (v !== s.v) { s.v = v; s.aviso = ""; pinta(); }
  };
  svg.onpointerup = svg.onpointercancel = () => { if (tomado) { tomado = null; foco("perilla"); } };
  svg.onkeydown = (ev) => {
    const id = (ev.target as SVGElement).dataset?.id, d = ({ ArrowUp: 0.5, ArrowRight: 0.5, ArrowDown: -0.5, ArrowLeft: -0.5 } as Record<string, number>)[ev.key];
    if (id === "perilla" && d) gir(d);
    else if ((ev.key === "Enter" || ev.key === " ") && (id === "slot" || id === "led")) toca(id === "slot" ? "r" : "led");
    else if (ev.key === "Enter" && (id === "menos" || id === "mas")) gir(id === "mas" ? 0.5 : -0.5);
    else return;
    ev.preventDefault(); foco(id);
  };
  svg.onclick = (ev) => { const sitio = (ev.target as SVGElement).dataset?.s; if (sitio) toca(sitio); };
  $("prueba").onclick = () => {
    if (s.r === null) return;
    if (s.quemado) { s.aviso = "Primero cambia el LED quemado."; return pinta(); }
    if (mesa.espera() > 0) { s.aviso = "Espera un momento."; return pinta(); }
    s.aviso = ""; mesa.probar(jugadaVoltaje(s.v, s.r));
  };
  estirar(svg, W, 360, 500, (h) => { H = h; pinta(); });

  return {
    cuadro(dt, ahora) {
      $("gav").classList.toggle("frio", mesa.espera() > 0);
      const i = corr();
      s.calor = calentar(s.calor, i, dt);
      if (s.calor > T_QUEMA) { quemar(); pinta(); }
      avance += Math.min(i * 9, 420) * dt;
      $("cargas").innerHTML = i > 0 ? cargas($("hilo"), 24, avance) : "";
      $("fx").innerHTML = (s.quemado ? humo(X, yL() - 10, ahora) : i > IBURN ? chispas(X, yL() - 4, 12) : "") + fx.estallido(ahora);
    },
    veredicto(v, jugada) {
      const t = textoVeredicto(v, jugada, vmax);
      if (!t) return;
      if (v === "se quema" && !s.quemado) { s.quemado = true; s.calor = 0; fx.salta(X, yL()); }
      s.aviso = t; pinta();
    },
    pista(n) {
      if (s.quemado) return "Cambia el LED. ¿Tu R lo protege?";
      return n === 1 ? "Más voltaje, más corriente. LED: 10 a 20 mA."
        : n === 2 ? "I = (V − 2) ÷ R, con I en amperios."
        : "Peor caso: perilla al máximo. No pases 30 mA.";
    },
  };
}
