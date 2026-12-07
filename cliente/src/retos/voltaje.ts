/**
 * Pod 3 «voltaje» (boceto «Perilla y voltaje»): fuente DC con perilla de 0 a 12 V, resistencia limitadora que el jugador pinta, LED que se
 * quema por encima de 30 mA y amperímetro con zonas. PROBAR manda `v:<V>:p:<ohm>`. No avisa «bien/mal» antes de probar: lo dice el árbitro.
 */
import { leerVoltaje, type EjercicioVisto } from "../../../spike/src/engine/ejercicios";
import { corrienteLed, estadoLed, IBURN, VF } from "../../../spike/src/engine/fisica";
import { buscador, cargas, cerca, chispas, chispazo, coma, cuerpoR, gavetero, humo, ohmios, punto, resistencia, tornillo, voltios, type Mesa, type Vista } from "./dibujo";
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
  if (j.ohm === 0) return "Una resistencia de 0 Ω es un cable: no frena nada. Pinta otra.";
  if (v === "correcto") return `¡Justo! Pasan ${mA} mA, y a ${voltios(vmax)} V pasarían solo ${coma(imax, 0)} mA: la resistencia protege al LED.`;
  if (v === "se quema") return `¡Se quemó! Pasaban ${mA} mA y el LED aguanta 30. Cambia el LED y pinta una R mayor.`;
  if (v === "poco") return `Pasan ${mA} mA: poca corriente (el LED quiere de 10 a 20). Sube la perilla o prueba otra R.`;
  if (v === "demasiado") return `Pasan ${mA} mA: más de 20, el LED se calienta. Baja la perilla o prueba otra R.`;
  return `Con ${voltios(j.v)} V pasan ${mA} mA, bien. Pero a ${voltios(vmax)} V pasarían ${coma(imax, 0)} mA y el LED se quemaría: la R debe proteger aunque la perilla llegue al máximo.`;
}

// ------------------------------------------------------------------ vista
const K = { x: 278, y: 44 }; // centro de la perilla
const SLOT = { x: 108, y: 96, w: 84, h: 48 };
const AMP = { x: 20, w: 288, max: 50 }; // barra del amperímetro: 0..50 mA
const ampX = (i: number) => AMP.x + (AMP.w * Math.min(i, AMP.max)) / AMP.max;
const angulo = (p: DOMPoint) => (Math.atan2(p.x - K.x, K.y - p.y) * 180) / Math.PI;
const LED_PNG = (e: string) => `arte/piezas/led/led_rojo_${e}.png`;

export function voltaje(raiz: HTMLElement, ej: Voltaje, mesa: Mesa): Vista {
  const vmax = ej.vmax;
  raiz.innerHTML = `<section class="vt">
    <svg class="escena" id="banco" viewBox="0 0 328 192" aria-label="Fuente de voltaje con perilla, resistencia, LED y amperímetro"></svg>
    <p role="status" id="dice"></p>
    <div class="gaveta chica" id="gav"></div>
    <button id="prueba" disabled>PROBAR</button>
  </section>`;
  const $ = buscador(raiz), svg = $<SVGSVGElement>("banco"), fx = chispazo();
  const s = { v: 0, r: null as number | null, bandas: null as number[] | null, quemado: false, calor: 0, aviso: "" };
  let avance = 0, tomado: { a: number; v: number } | null = null;
  const corr = () => (s.quemado ? 0 : corriente(s.v, s.r));

  function pinta() {
    const i = corr(), est = estadoLed(i, s.quemado), ang = (s.v / vmax) * 270 - 135;
    const zona = (a: number, b: number, c: string) => `<rect x="${ampX(a)}" y="172" width="${ampX(b) - ampX(a)}" height="12" fill="${c}" stroke="#05070f" stroke-width="1.5"/>`;
    const ticks = Array.from({ length: 11 }, (_, k) => `<path d="M${K.x} ${K.y - 37}v6" stroke="#cfe8ff" stroke-width="2" transform="rotate(${k * 27 - 135} ${K.x} ${K.y})"/>`).join("");
    const btn = (x: number, t: string, id: string, nombre: string) => `<rect x="${x - 20}" y="26" width="40" height="40" fill="#2a3150" stroke="#05070f" stroke-width="3" data-id="${id}" tabindex="0" role="button" aria-label="${nombre}"/><text x="${x}" y="55" text-anchor="middle" font-size="26" fill="#fff" pointer-events="none">${t}</text>`;
    svg.innerHTML = `
    <path id="hilo" d="M84 80V120H252H304V156H30V80" fill="none" stroke="none"/>
    <path d="M84 80V120H108M192 120H254M302 120H312V156H30V80" fill="none" stroke="#f2c21b" stroke-width="5"/><path d="M30 80V156H312V120" fill="none" stroke="#3b3f4a" stroke-width="5"/>
    <g id="cargas" pointer-events="none"></g>
    <rect x="4" y="4" width="320" height="80" fill="#4b5563" stroke="#111827" stroke-width="3"/><rect x="7" y="7" width="314" height="3" fill="#7b8794"/>
    <text x="14" y="21" font-size="11" fill="#ffd23f">FUENTE DC · 0 A ${vmax} V</text>${tornillo(312, 16)}
    <rect x="14" y="26" width="92" height="40" fill="#07110c" stroke="#111" stroke-width="3"/><text x="60" y="56" text-anchor="middle" font-size="26" fill="#6fe0a0">${coma(s.v, 1)} V</text>
    ${btn(134, "−", "menos", "Bajar medio voltio")}${btn(182, "+", "mas", "Subir medio voltio")}
    ${ticks}<circle cx="${K.x}" cy="${K.y}" r="27" fill="#6b4a2b" stroke="#111" stroke-width="4" data-id="perilla" tabindex="0" role="slider" aria-label="Perilla de voltaje" aria-valuemin="0" aria-valuemax="${vmax}" aria-valuenow="${s.v}"/>
    <g pointer-events="none" transform="rotate(${ang} ${K.x} ${K.y})"><circle cx="${K.x}" cy="${K.y}" r="19" fill="#8b6238" stroke="#4a3118" stroke-width="3"/><path d="M${K.x} ${K.y}V${K.y - 17}" stroke="#ffd23f" stroke-width="5"/></g>
    <circle cx="30" cy="80" r="5" fill="#111" stroke="#cfd6df" stroke-width="2"/><circle cx="84" cy="80" r="5" fill="#c2332b" stroke="#cfd6df" stroke-width="2"/><text x="42" y="78" font-size="13" fill="#cfe8ff">−</text><text x="94" y="78" font-size="13" fill="#ff8a8a">+</text>
    <text x="150" y="90" text-anchor="middle" font-size="10" fill="#cfe8ff">R LIMITADORA</text><text x="278" y="90" text-anchor="middle" font-size="10" fill="#cfe8ff">LED</text>
    <rect x="${SLOT.x}" y="${SLOT.y}" width="${SLOT.w}" height="${SLOT.h}" fill="${s.r === null ? "#0b1a1a" : "none"}" stroke="${s.r === null ? "#ffd23f" : "#3a4c86"}" stroke-width="3" ${s.r === null ? `stroke-dasharray="6 4" class="hueco"` : ""} data-id="slot" tabindex="0" role="button" aria-label="${s.r === null ? "Hueco de la resistencia: tócalo para pintarla" : `Resistencia de ${ohmios(s.r)}: tócala para pintar otra`}"/>
    <g pointer-events="none">${s.r === null ? `<text x="150" y="126" text-anchor="middle" font-size="16" fill="#ff8a8a">R = ?</text>` : `${cuerpoR(150, 118, s.bandas ? bandas(s.bandas) : "")}<text x="150" y="141" text-anchor="middle" font-size="12" fill="#ffd23f">${ohmios(s.r)}</text>`}</g>
    <image href="${LED_PNG(est)}" x="254" y="96" width="48" height="48" pointer-events="none" data-id="led"/>
    ${s.quemado ? `<text x="278" y="150" text-anchor="middle" font-size="11" fill="#ff5d5d">QUEMADO</text>` : ""}
    <text x="36" y="168" font-size="10" fill="#9fb0e6">AMPERÍMETRO</text><text x="308" y="168" text-anchor="end" font-size="12" fill="#ffd23f">${coma(i > 999 ? 999 : i, i < 10 ? 1 : 0)} mA</text>
    ${zona(0, 10, "#50607f")}${zona(10, 20, "#3ddc84")}${zona(20, 30, "#f59e0b")}${zona(30, 50, "#ff4040")}
    <path d="M${ampX(i)} 185l-6 7h12z" fill="#fff" stroke="#111" stroke-width="1.5"/>
    <g id="fx" pointer-events="none"></g>`;
    $<HTMLButtonElement>("prueba").disabled = s.r === null;
    $("gav").classList.toggle("frio", mesa.espera() > 0);
    $("dice").textContent = s.aviso || estadoTexto();
  }
  const bandas = (b: number[]) => `<g transform="translate(150 118)">${resistencia(b, 46, 22)}</g>`;
  function estadoTexto() {
    const i = corr();
    if (s.quemado) return "El LED se quemó. Abre el cajón LED y pon uno nuevo.";
    if (s.r === null) return "Sin resistencia el camino está abierto. Abre el cajón de resistencias y pinta una.";
    if (s.v <= VF) return `Con ${voltios(s.v)} V el LED no enciende: se queda con ${VF} V. Sube la perilla.`;
    return `Perilla en ${coma(s.v, 1)} V: pasan ${coma(i, 0)} mA. El LED quiere de 10 a 20 mA.`;
  }
  const quemar = () => { s.quemado = true; s.calor = 0; fx.salta(278, 120); navigator.vibrate?.(180); if (s.r !== null) mesa.probar(jugadaVoltaje(s.v, s.r)); };

  function pintar() {
    abrirPintor(raiz, {
      texto: `Fuente variable de 0 a ${voltios(vmax)} V. El LED se queda con ${VF} V, necesita de 10 a 20 mA y no debe pasar de ${IBURN} mA ni con la perilla al máximo. ¿Cuántos ohmios? Píntalos.`,
      alPoner(ohm, b) {
        if (ohm > 999999) { s.aviso = "Esa resistencia es tan grande que casi no pasa corriente. Pinta una menor."; return pinta(); }
        s.r = ohm; s.bandas = b; s.aviso = ""; mesa.sonar("pieza"); pinta();
      },
    });
  }
  function pon(id: string) {
    if (id === "r") return pintar();
    if (!s.quemado) { s.aviso = "Ese LED está bien: se cambia solo cuando se quema."; return pinta(); }
    s.quemado = false; s.calor = 0; s.aviso = ""; fx.apaga(); mesa.sonar("pieza"); pinta();
  }
  const ledDib = `<image href="${LED_PNG("apagado")}" x="-20" y="-22" width="40" height="40"/>`;
  gavetero($("gav"), [
    { nombre: "Resistencias", piezas: [{ id: "r", nombre: "Sin color", detalle: "tú la pintas", dibujo: cuerpoR(0, 0, `<text y="5" text-anchor="middle" font-size="14" fill="#4a3718">?</text>`) }] },
    { nombre: "LED", piezas: [{ id: "led", nombre: "LED nuevo", detalle: "reemplaza al quemado", dibujo: ledDib }] },
  ], (p) => pon(p.id), (p, ev) => { if (ev.clientY < svg.getBoundingClientRect().bottom) pon(p.id); });

  const gir = (d: number) => { const v = gira(s.v, d, vmax); if (v !== s.v) { s.v = v; s.aviso = ""; pinta(); } };
  const foco = (id?: string) => { if (id) svg.querySelector<SVGElement>(`[data-id=${id}]`)?.focus({ preventScroll: true }); };
  svg.onpointerdown = (ev) => {
    const p = punto(svg, ev), id = (ev.target as SVGElement).dataset?.id;
    if (id === "menos" || id === "mas") { ev.preventDefault(); gir(id === "mas" ? 0.5 : -0.5); return foco(id); }
    if (id === "slot") { ev.preventDefault(); return pintar(); }
    if (!cerca(p, K.x, K.y, 40)) return;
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
    else if (ev.key === "Enter" && id === "slot") pintar();
    else if (ev.key === "Enter" && (id === "menos" || id === "mas")) gir(id === "mas" ? 0.5 : -0.5);
    else return;
    ev.preventDefault(); foco(id);
  };
  $("prueba").onclick = () => {
    if (s.r === null) return;
    if (s.quemado) { s.aviso = "Cambia primero el LED quemado."; return pinta(); }
    if (mesa.espera() > 0) { s.aviso = "Espera un momento antes de probar otra vez."; return pinta(); }
    s.aviso = ""; mesa.probar(jugadaVoltaje(s.v, s.r));
  };
  pinta();

  return {
    cuadro(dt, ahora) {
      $("gav").classList.toggle("frio", mesa.espera() > 0);
      const i = corr();
      s.calor = calentar(s.calor, i, dt);
      if (s.calor > T_QUEMA) { quemar(); pinta(); }
      avance += Math.min(i * 9, 420) * dt;
      $("cargas").innerHTML = i > 0 ? cargas($("hilo"), 24, avance) : "";
      $("fx").innerHTML = (s.quemado ? humo(278, 110, ahora) : i > IBURN ? chispas(278, 116, 12) : "") + fx.estallido(ahora);
    },
    veredicto(v, jugada) {
      const t = textoVeredicto(v, jugada, vmax);
      if (!t) return;
      if (v === "se quema" && !s.quemado) { s.quemado = true; s.calor = 0; fx.salta(278, 120); }
      s.aviso = t; pinta();
    },
    pista(n) {
      if (s.quemado) return "El LED quemado no sirve: cámbialo por uno nuevo del cajón LED. Y antes de subir la perilla, piensa si la R lo protege.";
      return n === 1 ? "Gira la perilla: más voltaje, más corriente. El LED se queda con 2 V y quiere entre 10 y 20 mA."
        : n === 2 ? "La resistencia decide cuánta corriente pasa: I = (V − 2) ÷ R. Con I en amperios (10 mA = 0,01 A)."
        : "Piensa en el peor caso: la perilla llega a 12 V. Ahí la corriente no debe pasar de 30 mA, aunque nadie la suba. Usa la TABLA para pintar.";
    },
  };
}
