/**
 * Pod 1 «reparar» (boceto BOCETO-CARRERA-v3, pestaña «Reparar la luz»): módulo USB con interruptor, resistencia que se pinta, LED con
 * polaridad y, en el nivel 2, capacitor electrolítico. Todo es estado del cliente; el árbitro solo recibe la jugada `p:<ohm>:<flags>[:c<µF>]`.
 * La lógica pura (jugada, avanza, invertidoAlInsertar) se prueba en test/reparar.test.ts.
 */
import { leerReparar, type EjercicioVisto } from "../../../spike/src/engine/ejercicios";
import { corrienteLed, estadoLed, IBURN, nuevoCapacitor, pasoCapacitor, RC, tau, V_USB, type Capacitor } from "../../../spike/src/engine/fisica";
import type { Verdict } from "../../../spike/src/protocol";
import { bandeja, buscador, cable, cargas, chispazo, coma, estirar, humo, ohmios, COLORES, type Bandas, type Mesa, type Pieza, type Vista } from "./dibujo";
import { abrirPintor } from "./pintor";
import { montarUsb, type Usb } from "./usb";
import "./reparar.css";

type Reparar = Extract<EjercicioVisto, { tipo: "reparar" }>;
/** Segundos con más de IBURN mA antes de que el LED se queme. */
export const T_QUEMA = 0.3;
const CUENTA = " R = voltios que sobran ÷ amperios.";

export interface Estado {
  usb: boolean;
  /** null = sin interruptor en la ranura. */
  sw: "abierto" | "cerrado" | null;
  ohm: number | null;
  bandas: Bandas | null;
  ledInv: boolean;
  ledQuemado: boolean;
  cap: Capacitor | null;
  tQuema: number;
  /** Capacitores puestos hasta ahora (el primero va siempre al revés). */
  insertados: number;
}
export const nuevoEstado = (): Estado => ({ usb: false, sw: "abierto", ohm: null, bandas: null, ledInv: false, ledQuemado: false, cap: null, tQuema: 0, insertados: 0 });

/** La jugada que manda PROBAR: flags u (USB), s (interruptor cerrado), i (LED invertido), k (capacitor invertido). */
export const jugada = (e: Estado): string =>
  `p:${Math.min(e.ohm ?? 0, 999999)}:${[e.usb && "u", e.sw === "cerrado" && "s", e.ledInv && "i", e.cap?.invertido && "k"].filter(Boolean).join("")}${e.cap ? `:c${e.cap.uF}` : ""}`;

/** El primer capacitor siempre va al revés; los siguientes, al azar. */
export const invertidoAlInsertar = (insertados: number, rnd: () => number = Math.random) => insertados === 0 || rnd() < 0.5;

/** Avanza dt segundos: corriente por el LED (mA) y, si ocurre algo irreversible, «led» (se quemó) o «cap» (se hinchó). Modifica e. */
export function avanza(e: Estado, dt: number): { mA: number; evento?: "led" | "cap" } {
  const energizado = e.usb && e.sw === "cerrado", ledOk = !e.ledQuemado && !e.ledInv, r = e.ohm ?? 0;
  let mA: number, evento: "led" | "cap" | undefined;
  if (e.cap) {
    const x = pasoCapacitor(e.cap, { energizado, r, ledOk, dt });
    if (!e.cap.hinchado && x.cap.hinchado) evento = "cap";
    e.cap = x.cap; mA = x.mA;
  } else mA = energizado && ledOk && r > 0 ? corrienteLed(V_USB, r) : 0;
  if (energizado && ledOk && mA > IBURN) {
    e.tQuema += dt;
    if (e.tQuema > T_QUEMA) { e.ledQuemado = true; e.usb = false; e.tQuema = 0; mA = 0; evento = "led"; }
  } else e.tQuema = 0;
  return { mA, evento };
}

/** Qué falla de una jugada «mal», dicho con lo que el jugador armó (sin dar el valor de R). */
export function causaMal(j: string): string {
  const p = leerReparar(j);
  if (!p) return "Algo no está bien en el circuito.";
  return !p.u ? "Sin energía: falta el cable USB."
    : !p.s ? "El interruptor sigue abierto."
    : p.ohm === 0 ? "Camino abierto: falta la resistencia."
    : p.i ? "LED al revés: tócalo para girarlo."
    : p.k ? "El capacitor está al revés: franja (−) abajo."
    : "Algo no está bien en el circuito.";
}
export function textoVeredicto(v: Verdict, j: string): string {
  return v === "correcto" ? "¡Luz reparada! Corriente justa."
    : v === "poco" ? "Brilla poco: falta corriente."
    : v === "demasiado" ? "Brilla de más: sobra corriente."
    : v === "se quema" ? "¡Demasiada corriente! El LED se quema."
    : v === "corto" ? "Cortocircuito: revisa las conexiones."
    : causaMal(j);
}

// ------------------------------------------------------------------ dibujo pixel-art (cada pieza centrada en x, y)
const P = `shape-rendering="crispEdges"`;
const resistenciaPix = (b: Bandas, x: number, y: number) => `<g ${P}><rect x="${x - 34}" y="${y - 1}" width="68" height="3" fill="#b9bcc6"/><rect x="${x - 24}" y="${y - 7}" width="48" height="14" fill="#3a2a12"/><rect x="${x - 22}" y="${y - 9}" width="44" height="18" fill="#3a2a12"/><rect x="${x - 22}" y="${y - 7}" width="44" height="14" fill="#d8b98a"/>${b.map((c, k) => `<rect x="${x - 16 + k * 8}" y="${y - 7}" width="5" height="14" fill="${c === null ? "#ffffff59" : COLORES[c]![1]}"/>`).join("")}<rect x="${x + 12}" y="${y - 7}" width="5" height="14" fill="#d4a017"/></g>`;
const interruptorPix = (x: number, y: number, cerrado: boolean) => `<g ${P}><rect x="${x - 22}" y="${y - 1}" width="44" height="16" fill="#1b2038"/><rect x="${x - 20}" y="${y + 1}" width="40" height="12" fill="#3c4466"/><rect x="${x - 18}" y="${y + 3}" width="6" height="6" fill="#eeebe2"/><rect x="${x + 12}" y="${y + 3}" width="6" height="6" fill="#eeebe2"/>${cerrado ? `<rect x="${x - 15}" y="${y + 4}" width="30" height="4" fill="#ffcf5c"/>` : [0, 1, 2, 3, 4, 5, 6].map((k) => `<rect x="${x - 15 + k * 4}" y="${y + 3 - k * 3}" width="6" height="4" fill="#ffcf5c"/>`).join("")}</g>`;
const capPix = (x: number, y: number, inv: boolean, hin: boolean) => `<g ${P}><g transform="rotate(${inv ? 180 : 0} ${x} ${y})"><rect x="${x - 1}" y="${y - 18}" width="2" height="4" fill="#9a9a9a"/><rect x="${x - 1}" y="${y + 14}" width="2" height="4" fill="#9a9a9a"/><rect x="${x - 12}" y="${y - 14}" width="24" height="28" fill="#173574"/><rect x="${x - 10}" y="${y - 12}" width="20" height="24" fill="${hin ? "#5a4a2a" : "#2f62c9"}"/><rect x="${x - 10}" y="${y + 2}" width="20" height="10" fill="#cfd8f0"/><rect x="${x - 4}" y="${y + 6}" width="8" height="2" fill="#173574"/></g>${hin ? `<rect x="${x - 9}" y="${y - 19}" width="18" height="5" fill="#8a6a2a"/><rect x="${x - 2}" y="${y - 12}" width="4" height="12" fill="#2a1d08"/>` : ""}</g>`;
const ledImg = (x: number, y: number, estado: string, inv: boolean, lado: number, id = "") => `<image ${id ? `id="${id}"` : ""} href="arte/piezas/led/led_rojo_${estado}.png" x="${x - lado / 2}" y="${y - lado / 2}" width="${lado}" height="${lado}" ${inv ? `transform="rotate(180 ${x} ${y})"` : ""} pointer-events="none"/>`;
const quitarPix = `<g ${P}>${[0, 1, 2, 3, 4, 5].map((k) => `<rect x="${-14 + k * 5}" y="${-14 + k * 5}" width="5" height="5" fill="#e85a4f"/><rect x="${9 - k * 5}" y="${-14 + k * 5}" width="5" height="5" fill="#e85a4f"/>`).join("")}</g>`;
const hueco = (s: string, x: number, y: number, w: number, h: number, vacio: boolean, nombre: string) => `<rect data-s="${s}" x="${x}" y="${y}" width="${w}" height="${h}" fill="${vacio ? "#3a141866" : "#0000"}" ${vacio ? `stroke="#ffcf5c" stroke-width="3" stroke-dasharray="6 4" class="hueco"` : `stroke="#3ddc84" stroke-width="3"`} tabindex="0" role="button" aria-label="${nombre}"/>`;
const T = (x: number, y: number, s: string, c = "#3a2c10", z = 10, a = "middle", id = "") => `<text ${id ? `id="${id}"` : ""} x="${x}" y="${y}" text-anchor="${a}" font-size="${z}" fill="${c}" pointer-events="none">${s}</text>`;

/** viewBox 300×H en vertical, como el pod 4: USB arriba a la izquierda y el camino baja; H sigue al alto disponible. */
const W = 300, PC = { x: 132, y: 80 }, PUERTO = { x: 50, y: 126 }, RAIL = 130, IZQ = 14, SW = 112, ARRIBA = 150, CAP_X = 74;
const NOMBRE_SITIO = { s: "Interruptor", r: "Resistencia", l: "LED" } as const;
const ORDEN = ["s", "r", "l"] as const;

export function reparar(raiz: HTMLElement, ej: Reparar, mesa: Mesa): Vista {
  raiz.innerHTML = `<section class="rep">
    <svg class="escena" id="placa" aria-label="Módulo USB con interruptor, resistencia, LED y capacitor"><g id="esc"></g></svg>
    <div class="fila"><p role="status" id="dice"></p><button type="button" id="probar">PROBAR</button></div>
    <div class="gaveta" id="gav"></div>
  </section>`;
  const $ = buscador(raiz), svg = $<SVGSVGElement>("placa"), esc = $<SVGGElement>("esc"), fx = chispazo();
  const E = nuevoEstado();
  let ev = "", fallos = 0, avance = 0, mA = 0, H = 450, usb: Usb | undefined, tray: ReturnType<typeof bandeja>;
  // geometría: el camino baja por la columna `col`; con capacitor se corre a la derecha para dejarle sitio
  const col = ej.cap ? 206 : 166;
  const paso = () => (H - 24 - ARRIBA) / 3, alto = () => Math.min(84, paso() - 8);
  const cy = (s: "s" | "r" | "l") => ARRIBA + paso() * (ORDEN.indexOf(s) + 0.5);
  const limites = { x0: 10, y0: 40, x1: W - 10, y1: H - 10 };

  const guia = () =>
    E.ledQuemado ? "LED quemado: pon uno nuevo."
    : E.cap?.hinchado ? "Capacitor hinchado: pon uno nuevo."
    : !E.usb ? "Arrastra el cable USB al módulo."
    : E.ohm === null ? "Falta la resistencia: arrástrala."
    : E.sw !== "cerrado" ? "Toca el interruptor para cerrarlo."
    : "Pulsa PROBAR.";
  const dice = (t?: string) => { if (t !== undefined) ev = t; $("dice").textContent = ev || guia(); };
  const cambio = (t = "") => { tray.limpiar(); pinta(); dice(t); };

  function pinta() {
    const e = E, h = alto(), x = col - SW / 2, retorno = H - 14;
    const nodo = ARRIBA + paso(), yc = cy("r");
    const imagen = (y: number) => `<g transform="rotate(90 ${col} ${y})">`;
    const patas = (y: number, g: number) => cable(`M${col} ${y - h / 2}V${y - g}M${col} ${y + g}V${y + h / 2}`, "#b9bcc6");
    const casilla = (s: "s" | "r" | "l", dentro: string, vacio: boolean) => `<rect x="${x}" y="${cy(s) - h / 2}" width="${SW}" height="${h}" fill="${vacio ? "#3a1418cc" : "#d9d2bd"}"/>${dentro}${hueco(s, x, cy(s) - h / 2, SW, h, vacio, NOMBRE_SITIO[s])}`;
    const lado = Math.min(48, h - 8), k = Math.min(1.2, (h - 4) / 68), est = estadoLed(mA, e.ledQuemado), ys = cy("s"), yr = cy("r"), yl = cy("l");
    const sw = e.sw ? `${patas(ys, 20)}${imagen(ys)}${interruptorPix(col, ys - 5, e.sw === "cerrado")}</g>${T(col + 33, ys + 4, e.sw === "cerrado" ? "CERRADO" : "ABIERTO", "#3a2c10", 10)}` : T(col, ys + 5, "INTERR.?", "#ff8a8a", 16);
    const res = e.ohm !== null ? `${imagen(yr)}<g transform="translate(${col} ${yr}) scale(${k})">${resistenciaPix(e.bandas ?? [null, null, null], 0, 0)}</g></g>${T(col + 33, yr + 4, ohmios(e.ohm), "#3a2c10", 10)}` : T(col, yr + 5, "R = ?", "#ff8a8a", 16);
    const signo = e.ledInv ? -1 : 1;
    const led = `${patas(yl, lado / 2 - 4)}${ledImg(col, yl, est, e.ledInv, lado, "imgLed")}${T(col - 38, yl - (signo * h) / 4 + 5, "+", "#c01818", 18)}${T(col - 38, yl + (signo * h) / 4 + 5, "−", "#1c3fa0", 18)}`;
    const cap = !ej.cap ? "" : `${cable(`M${col} ${nodo}H${CAP_X}V${retorno}`, "#f2c21b")}
      <rect x="${CAP_X - 34}" y="${yc - 28}" width="68" height="56" fill="${e.cap ? "#d9d2bd" : "#3a1418"}"/>
      ${e.cap ? capPix(CAP_X, yc, e.cap.invertido, e.cap.hinchado) : T(CAP_X, yc + 6, "C", "#ff8a8a", 18)}${T(CAP_X - 25, yc - 8, "+", "#c01818", 16)}${T(CAP_X - 25, yc + 18, "−", "#1c3fa0", 16)}
      ${hueco("c", CAP_X - 34, yc - 28, 68, 56, !e.cap, "Ranura del capacitor")}
      ${e.cap ? `<rect x="${CAP_X - 44}" y="${yc + 34}" width="88" height="58" fill="#10142a"/>${T(CAP_X, yc + 48, `${e.cap.uF} µF`, "#f2ecdd", 12)}<rect x="${CAP_X - 40}" y="${yc + 54}" width="80" height="8" fill="#fff"/><rect id="bVc" x="${CAP_X - 40}" y="${yc + 54}" width="0" height="8" fill="#2d6cdf"/>${T(CAP_X, yc + 75, "", "#f2ecdd", 12, "middle", "tVc")}${T(CAP_X, yc + 88, `τ ≈ ${coma(tau((e.ohm ?? 0) + RC, e.cap.uF), 2)} s`, "#9fb0e6", 12, "middle", "tTau")}` : ""}`;
    esc.innerHTML = `<g ${P}><rect x="4" y="108" width="${W - 8}" height="${H - 112}" fill="#d9d2bd"/><rect x="4" y="108" width="${W - 8}" height="${H - 112}" fill="url(#hoyos)" opacity=".5" stroke="#111" stroke-width="4"/></g>
    ${cable(`M${PUERTO.x + 22} ${RAIL}H${col}V${yl}`, "#f2c21b")}${cable(`M${col} ${yl}V${retorno}H${IZQ}V140H${PUERTO.x - 22}`, "#4a6fc4")}
    <path id="hilo" d="M${PUERTO.x + 22} ${RAIL}H${col}V${retorno}H${IZQ}V140H${PUERTO.x - 22}" fill="none" stroke="none"/>
    ${casilla("s", sw, !e.sw)}${casilla("r", res, e.ohm === null)}${casilla("l", led, false)}${cap}
    ${T(W - 4, 24, "0 mA", "#ffd23f", 16, "end", "tI")}${T(W - 4, 42, "LED apagado", "#9fb0e6", 12, "end", "tL")}
    <g id="cargas" pointer-events="none"></g><g id="fx" pointer-events="none"></g>`;
  }

  function abrePintor() {
    abrirPintor(raiz, {
      texto: ej.dado ? `La placa usa ${ohmios(ej.dado)}. Píntala.` : `5 V, el LED toma 2 V y pide 10–20 mA. ¿Ohmios?${fallos >= 2 ? CUENTA : ""}`,
      alPoner: (ohm, b) => { E.ohm = ohm; E.bandas = b; mesa.sonar("pieza"); cambio(); },
    });
  }
  function pon(p: Pieza, s: string) {
    const aqui = p.id === "q" ? { r: 1, s: 1, c: 1 }[s as "r"] : p.id[0] === s ? 1 : 0;
    if (!aqui) { tray.limpiar(); mesa.sonar("rechazo"); return dice(p.id === "q" && s === "l" ? "El LED no se quita: cámbialo." : "Ahí no va esa pieza."); }
    mesa.sonar("pieza");
    if (p.id === "q") { if (s === "r") E.ohm = E.bandas = null; else if (s === "s") E.sw = null; else E.cap = null; return cambio(); }
    if (s === "r") { tray.limpiar(); return abrePintor(); }
    if (s === "s") E.sw = "abierto";
    else if (s === "l") Object.assign(E, { ledQuemado: false, ledInv: false, tQuema: 0 });
    else { E.cap = nuevoCapacitor(Number(p.id.slice(1)), invertidoAlInsertar(E.insertados++)); }
    cambio();
  }
  function toca(s: string) {
    const sel = tray.elegida();
    if (sel) return pon(sel, s);
    if (s === "s") { if (!E.sw) return dice("Primero toca o arrastra una pieza."); E.sw = E.sw === "cerrado" ? "abierto" : "cerrado"; }
    else if (s === "l") { if (E.ledQuemado) return dice("LED quemado: pon uno nuevo."); E.ledInv = !E.ledInv; }
    else if (s === "c") { if (!E.cap) return dice("Primero toca o arrastra una pieza."); if (E.cap.hinchado) return dice("Capacitor hinchado: pon uno nuevo."); E.cap = { ...E.cap, invertido: !E.cap.invertido, tInv: 0 }; }
    else if (E.ohm !== null) return abrePintor();
    else return dice("Primero toca o arrastra una pieza.");
    mesa.sonar("pieza");
    cambio();
  }
  const sitio = (x: Event) => (x.target as SVGElement).dataset?.s;
  svg.onclick = (x) => { const s = sitio(x); if (s) toca(s); };
  svg.onkeydown = (x) => { const s = sitio(x); if ((x.key === "Enter" || x.key === " ") && s) { x.preventDefault(); toca(s); } };

  const piezas: Pieza[] = [
    { id: "r", nombre: "Resist.", detalle: "", aria: "Resistencia sin color, la pintas tú", dibujo: resistenciaPix([null, null, null], 0, 0) },
    { id: "s", nombre: "Interr.", detalle: "", aria: "Interruptor", dibujo: interruptorPix(0, -7, false) },
    ...(ej.cap ? [470, 1000, 4700].map((u) => ({ id: `c${u}`, nombre: `${u} µF`, detalle: "", aria: `Capacitor de ${u} microfaradios, con polaridad`, dibujo: capPix(0, 0, false, false) })) : []),
    { id: "l", nombre: "LED", detalle: "", aria: "LED nuevo", dibujo: `<image href="arte/piezas/led/led_rojo_apagado.png" x="-22" y="-23" width="44" height="44"/>` },
    { id: "q", nombre: "Quitar", detalle: "", aria: "Quitar una pieza", dibujo: quitarPix },
  ];
  tray = bandeja($("gav"), piezas, (p) => dice(p ? "Ahora toca su sitio." : ""), (p, s) => { if (s) pon(p, s); });

  $("probar").onclick = () => {
    if (mesa.espera() > 0) return;
    if (E.ledQuemado || E.cap?.hinchado) return dice(guia());
    mesa.probar(jugada(E)); dice("Probando…");
  };

  pinta();
  usb = montarUsb(svg, {
    puerto: PUERTO, pc: PC, suelto: { x: 214, y: 104 }, limites,
    alConectar: () => { E.usb = true; mesa.sonar("pieza"); cambio(); },
    alDesconectar: () => { E.usb = false; cambio(); },
  });
  estirar(svg, W, 360, 520, (h) => { H = h; limites.y1 = h - 10; usb!.poner(E.usb); pinta(); });
  dice();

  return {
    cuadro(dt, ahora) {
      const r = avanza(E, dt); mA = r.mA;
      if (r.evento === "led") { usb!.poner(false); fx.salta(col, cy("l")); return cambio("¡LED quemado! Cámbialo y revisa R."); }
      if (r.evento === "cap") { pinta(); return dice("¡Capacitor al revés: se hinchó!"); }
      const quemado = E.ledQuemado, est = estadoLed(mA, quemado), img = $("imgLed");
      $("probar").textContent = mesa.espera() > 0 ? `ESPERA ${mesa.espera()} s` : "PROBAR";
      $<HTMLButtonElement>("probar").disabled = mesa.espera() > 0;
      img?.setAttribute("href", `arte/piezas/led/led_rojo_${est}.png`);
      $("tI").textContent = quemado ? "— mA" : `${coma(mA, mA < 10 ? 1 : 0)} mA`;
      $("tL").textContent = `LED ${est}`;
      if (E.cap) { $("bVc")?.setAttribute("width", String(Math.max(0, Math.min(80, (E.cap.vc / V_USB) * 80)))); const t = $("tVc"); if (t) t.textContent = E.cap.hinchado ? "HINCHADO" : `${coma(E.cap.vc, 2)} V`; }
      avance += (4 + mA * 5) * dt;
      $("cargas").innerHTML = mA > 0.5 ? cargas($("hilo"), 22, avance) : "";
      $("fx").innerHTML = (quemado ? humo(col, cy("l") - 10, ahora) : "") + (E.cap?.hinchado ? humo(CAP_X, cy("r") - 10, ahora) : "") + fx.estallido(ahora);
    },
    veredicto(v, j) {
      if (v !== "correcto") fallos++;
      if (v === "se quema" && !E.ledQuemado) { E.ledQuemado = true; E.usb = false; usb!.poner(false); pinta(); }
      dice(textoVeredicto(v, j));
    },
    pista(n) {
      if (n === 1) return "Camino: USB, resistencia, interruptor cerrado, LED.";
      if (n === 2) return "LED y capacitor tienen lado + y −.";
      if (n === 3) return ej.dado ? "Dos cifras y los ceros: abre TABLA." : "El LED toma 2 V. ¿Cuántos sobran?";
      if (n === 4 && ej.cap) return "El capacitor guarda carga. Franja = pata −.";
      return ej.dado ? "Franjas: cifra, cifra, número de ceros." : "R = V sobrantes ÷ A (10 mA = 0,01 A).";
    },
  };
}
