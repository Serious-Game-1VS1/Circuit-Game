/**
 * Pod 1 «reparar» (boceto BOCETO-CARRERA-v3, pestaña «Reparar la luz»): módulo USB con interruptor, resistencia que se pinta, LED con
 * polaridad y, en el nivel 2, capacitor electrolítico. Todo es estado del cliente; el árbitro solo recibe la jugada `p:<ohm>:<flags>[:c<µF>]`.
 * La lógica pura (jugada, avanza, invertidoAlInsertar) se prueba en test/reparar.test.ts.
 */
import { leerReparar, type EjercicioVisto } from "../../../spike/src/engine/ejercicios";
import { corrienteLed, estadoLed, IBURN, nuevoCapacitor, pasoCapacitor, RC, tau, V_USB, type Capacitor } from "../../../spike/src/engine/fisica";
import type { Verdict } from "../../../spike/src/protocol";
import { buscador, cable, cargas, chispazo, coma, gavetero, humo, ohmios, COLORES, type Bandas, type Mesa, type Pieza, type Vista } from "./dibujo";
import { abrirPintor } from "./pintor";
import { montarUsb, type Usb } from "./usb";
import "./reparar.css";

type Reparar = Extract<EjercicioVisto, { tipo: "reparar" }>;
/** Segundos con más de IBURN mA antes de que el LED se queme. */
export const T_QUEMA = 0.3;
const CUENTA = " Pista: ohmios = voltios que sobran ÷ amperios (10 mA = 0,01 A).";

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
  return !p.u ? "Sin energía: arrastra el cable USB de la PC hasta el módulo."
    : !p.s ? "El interruptor sigue abierto: tócalo para cerrarlo."
    : p.ohm === 0 ? "El camino está abierto: falta la resistencia."
    : p.i ? "El LED está al revés: la corriente solo pasa del + al −. Tócalo para girarlo."
    : p.k ? "El capacitor está al revés: la franja (−) va hacia abajo. Tócalo para girarlo."
    : "Esa no es la resistencia que pide la placa."; // solo llega aquí en Fácil, con valor dado (spike evaluarReparar)
}
export function textoVeredicto(v: Verdict, j: string): string {
  return v === "correcto" ? "¡Luz reparada! Pasa la corriente justa por el LED."
    : v === "poco" ? "El LED brilla poco: pasa menos corriente de la que pide."
    : v === "demasiado" ? "El LED brilla de más: pasa más corriente de la que pide."
    : v === "se quema" ? "¡Demasiada corriente! El LED se quema."
    : v === "corto" ? "Hay un cortocircuito: revisa las conexiones."
    : causaMal(j);
}

// ------------------------------------------------------------------ dibujo pixel-art (cada pieza centrada en x, y)
const P = `shape-rendering="crispEdges"`;
const resistenciaPix = (b: Bandas, x: number, y: number) => `<g ${P}><rect x="${x - 34}" y="${y - 1}" width="68" height="3" fill="#b9bcc6"/><rect x="${x - 24}" y="${y - 7}" width="48" height="14" fill="#3a2a12"/><rect x="${x - 22}" y="${y - 9}" width="44" height="18" fill="#3a2a12"/><rect x="${x - 22}" y="${y - 7}" width="44" height="14" fill="#d8b98a"/>${b.map((c, k) => `<rect x="${x - 16 + k * 8}" y="${y - 7}" width="5" height="14" fill="${c === null ? "#ffffff59" : COLORES[c]![1]}"/>`).join("")}<rect x="${x + 12}" y="${y - 7}" width="5" height="14" fill="#d4a017"/></g>`;
const interruptorPix = (x: number, y: number, cerrado: boolean) => `<g ${P}><rect x="${x - 22}" y="${y - 1}" width="44" height="16" fill="#1b2038"/><rect x="${x - 20}" y="${y + 1}" width="40" height="12" fill="#3c4466"/><rect x="${x - 18}" y="${y + 3}" width="6" height="6" fill="#eeebe2"/><rect x="${x + 12}" y="${y + 3}" width="6" height="6" fill="#eeebe2"/>${cerrado ? `<rect x="${x - 15}" y="${y + 4}" width="30" height="4" fill="#ffcf5c"/>` : [0, 1, 2, 3, 4, 5, 6].map((k) => `<rect x="${x - 15 + k * 4}" y="${y + 3 - k * 3}" width="6" height="4" fill="#ffcf5c"/>`).join("")}</g>`;
const capPix = (x: number, y: number, inv: boolean, hin: boolean) => `<g ${P}><g transform="rotate(${inv ? 180 : 0} ${x} ${y})"><rect x="${x - 1}" y="${y - 18}" width="2" height="4" fill="#9a9a9a"/><rect x="${x - 1}" y="${y + 14}" width="2" height="4" fill="#9a9a9a"/><rect x="${x - 12}" y="${y - 14}" width="24" height="28" fill="#173574"/><rect x="${x - 10}" y="${y - 12}" width="20" height="24" fill="${hin ? "#5a4a2a" : "#2f62c9"}"/><rect x="${x - 10}" y="${y + 2}" width="20" height="10" fill="#cfd8f0"/><rect x="${x - 4}" y="${y + 6}" width="8" height="2" fill="#173574"/></g>${hin ? `<rect x="${x - 9}" y="${y - 19}" width="18" height="5" fill="#8a6a2a"/><rect x="${x - 2}" y="${y - 12}" width="4" height="12" fill="#2a1d08"/>` : ""}</g>`;
const ledImg = (x: number, y: number, estado: string, inv: boolean, id = "") => `<image ${id ? `id="${id}"` : ""} href="arte/piezas/led/led_rojo_${estado}.png" x="${x - 24}" y="${y - 24}" width="48" height="48" ${inv ? `transform="rotate(180 ${x} ${y})"` : ""} pointer-events="none"/>`;
const diodo = (x: number, y: number, inv: boolean) => `<g ${P} transform="rotate(${inv ? 180 : 0} ${x} ${y})" pointer-events="none"><text x="${x - 17}" y="${y + 4}" text-anchor="middle" font-size="12" fill="#a01818">+</text><text x="${x + 17}" y="${y + 4}" text-anchor="middle" font-size="12" fill="#1c3fa0">−</text><rect x="${x - 10}" y="${y - 1}" width="16" height="2" fill="#3a2c10"/><rect x="${x + 4}" y="${y - 4}" width="2" height="8" fill="#3a2c10"/><rect x="${x + 2}" y="${y - 2}" width="2" height="4" fill="#3a2c10"/></g>`;
const quitarPix = `<g ${P}>${[0, 1, 2, 3, 4, 5].map((k) => `<rect x="${-14 + k * 5}" y="${-14 + k * 5}" width="5" height="5" fill="#e85a4f"/><rect x="${9 - k * 5}" y="${-14 + k * 5}" width="5" height="5" fill="#e85a4f"/>`).join("")}</g>`;
const hueco = (s: string, x: number, y: number, w: number, h: number, vacio: boolean, nombre: string) => `<rect data-s="${s}" x="${x}" y="${y}" width="${w}" height="${h}" fill="${vacio ? "#3a141866" : "#0000"}" ${vacio ? `stroke="#ffcf5c" stroke-width="3" stroke-dasharray="6 4" class="hueco"` : ""} tabindex="0" role="button" aria-label="${nombre}"/>`;
const T = (x: number, y: number, s: string, c = "#3a2c10", z = 10, a = "middle", id = "") => `<text ${id ? `id="${id}"` : ""} x="${x}" y="${y}" text-anchor="${a}" font-size="${z}" fill="${c}" pointer-events="none">${s}</text>`;

const PC = { x: 134, y: 68 }, PUERTO = { x: 40, y: 142 }, SUELTO = { x: 215, y: 98 };
const ranuras = { s: 106, r: 182, l: 266, c: 141 };

export function reparar(raiz: HTMLElement, ej: Reparar, mesa: Mesa): Vista {
  raiz.innerHTML = `<section class="rep">
    <svg class="escena" id="placa" viewBox="0 0 375 224" aria-label="Módulo USB con interruptor, resistencia, LED y capacitor"><g id="esc"></g></svg>
    <p role="status" id="dice"></p>
    <div class="gaveta chica" id="gav"></div>
    <button type="button" id="probar">PROBAR</button>
  </section>`;
  const $ = buscador(raiz), svg = $<SVGSVGElement>("placa"), esc = $<SVGGElement>("esc"), fx = chispazo();
  const E = nuevoEstado();
  let sel: Pieza | null = null, ev = "", fallos = 0, avance = 0, mA = 0, usb: Usb;

  const guia = () =>
    E.ledQuemado ? "El LED se quemó. Cámbialo: gaveta, pestaña LED."
    : E.cap?.hinchado ? "El capacitor se hinchó. Cámbialo por uno nuevo desde la gaveta."
    : !E.usb ? "Arrastra el cable USB de la PC hasta el módulo."
    : E.ohm === null ? "Falta la resistencia: arrastra «Sin color» a su caja y píntala."
    : E.sw !== "cerrado" ? "Cierra el interruptor tocándolo."
    : "Cuando creas que está bien, pulsa PROBAR.";
  const dice = (t?: string) => { if (t !== undefined) ev = t; $("dice").textContent = ev || guia(); };
  const cambio = (t = "") => { sel = null; raiz.querySelectorAll(".bandeja button.sel").forEach((b) => b.classList.remove("sel")); pinta(); dice(t); };

  function pinta() {
    const e = E, vacioC = !e.cap;
    esc.innerHTML = `<g ${P}><rect x="3" y="114" width="369" height="108" fill="#1b1a14"/><rect x="5" y="116" width="365" height="104" fill="#ece3c6"/><rect x="5" y="116" width="365" height="104" fill="url(#hoyos)" opacity=".6"/></g>
    ${T(ranuras.s, 125, "INTERRUPTOR", "#3a2c10", 9)}${T(ranuras.r, 125, "RESISTENCIA", "#3a2c10", 9)}${T(ranuras.l, 125, "LED", "#3a2c10", 9)}
    <g ${P}>${cable("M62,150H78M134,150H148M216,150H236", "#f2c21b")}${cable("M296,150H356V214H40V164", "#4a5368")}${ej.cap ? cable("M141,150V180", "#f2c21b") : ""}</g>
    <path id="hilo" d="M62,150H356V214H40V164" fill="none" stroke="none"/>
    ${e.sw ? interruptorPix(ranuras.s, 145, e.sw === "cerrado") : T(ranuras.s, 156, "Falta", "#3a2c10", 12)}
    ${e.ohm !== null ? `${resistenciaPix(e.bandas ?? [null, null, null], ranuras.r, 152)}${T(ranuras.r, 174, ohmios(e.ohm), "#3a2c10", 10)}` : T(ranuras.r, 157, "R = ?", "#8a2a10", 14)}
    ${ledImg(ranuras.l, 148, estadoLed(mA, e.ledQuemado), e.ledInv, "imgLed")}${diodo(ranuras.l, 173, e.ledInv)}
    ${ej.cap ? `${e.cap ? capPix(ranuras.c, 197, e.cap.invertido, e.cap.hinchado) : T(ranuras.c, 202, "C", "#8a2a10", 14)}${T(ranuras.c - 36, 190, "+", "#a01818", 12)}${T(ranuras.c - 36, 212, "−", "#1c3fa0", 12)}` : ""}
    ${hueco("s", 78, 128, 56, 50, !e.sw, "Interruptor")}${hueco("r", 148, 128, 68, 50, e.ohm === null, "Ranura de la resistencia")}${hueco("l", 236, 128, 60, 50, false, "LED")}${ej.cap ? hueco("c", 113, 178, 56, 38, vacioC, "Ranura del capacitor") : ""}
    ${ej.cap && e.cap ? `${T(190, 192, `Capacitor ${e.cap.uF} µF`, "#3a2c10", 10, "start")}<rect x="190" y="198" width="124" height="8" fill="#fff" stroke="#111" stroke-width="2" ${P}/><rect id="bVc" x="190" y="198" width="0" height="8" fill="#2d6cdf" ${P}/>${T(190, 216, `τ ≈ ${coma(tau((e.ohm ?? 0) + RC, e.cap.uF), 2)} s`, "#3a2c10", 10, "start", "tTau")}${T(366, 206, "", "#3a2c10", 10, "end", "tVc")}` : ""}
    ${T(368, 24, "0 mA", "#ffd23f", 14, "end", "tI")}${T(368, 40, "LED apagado", "#9fb0e6", 10, "end", "tL")}
    <g id="cargas" pointer-events="none"></g><g id="fx" pointer-events="none"></g>`;
  }

  function abrePintor() {
    abrirPintor(raiz, {
      texto: ej.dado ? `Esta placa usa una resistencia de ${ohmios(ej.dado)}. Píntala con la tabla de colores.` : `USB de 5 V. El LED se queda con 2 V y necesita de 10 a 20 mA. ¿Cuántos ohmios? Píntalos.${fallos >= 2 ? CUENTA : ""}`,
      alPoner: (ohm, b) => { E.ohm = ohm; E.bandas = b; mesa.sonar("pieza"); cambio(); },
    });
  }
  function pon(p: Pieza, s: string) {
    const aqui = p.id === "q" ? { r: 1, s: 1, c: 1 }[s as "r"] : p.id[0] === s ? 1 : 0;
    if (!aqui) return dice(p.id === "q" && s === "l" ? "El LED no se quita: cámbialo por uno nuevo." : "Esa pieza no va en esa ranura.");
    mesa.sonar("pieza");
    if (p.id === "q") { if (s === "r") E.ohm = E.bandas = null; else if (s === "s") E.sw = null; else E.cap = null; return cambio(); }
    if (s === "r") { sel = null; return abrePintor(); }
    if (s === "s") E.sw = "abierto";
    else if (s === "l") Object.assign(E, { ledQuemado: false, ledInv: false, tQuema: 0 });
    else { E.cap = nuevoCapacitor(Number(p.id.slice(1)), invertidoAlInsertar(E.insertados++)); }
    cambio();
  }
  function toca(s: string) {
    if (sel) return pon(sel, s);
    mesa.sonar("pieza");
    if (s === "s") { if (!E.sw) return dice("Falta el interruptor: ponlo desde la gaveta."); E.sw = E.sw === "cerrado" ? "abierto" : "cerrado"; }
    else if (s === "l") { if (E.ledQuemado) return dice("Ese LED está quemado: cámbialo desde la gaveta, pestaña LED."); E.ledInv = !E.ledInv; }
    else if (s === "c") { if (!E.cap) return dice("Arrastra un capacitor desde la gaveta."); if (E.cap.hinchado) return dice("Ese capacitor está hinchado: cámbialo por uno nuevo."); E.cap = { ...E.cap, invertido: !E.cap.invertido, tInv: 0 }; }
    else if (E.ohm !== null) return abrePintor();
    else return dice("Arrastra «Sin color» desde la gaveta (pestaña Resistencias).");
    cambio();
  }
  svg.onclick = (x) => { const s = (x.target as SVGElement).dataset?.s; if (s) toca(s); };
  svg.onkeydown = (x) => { const s = (x.target as SVGElement).dataset?.s; if (x.key === "Enter" && s) { x.preventDefault(); toca(s); } };

  const led = { id: "l", nombre: "LED nuevo", detalle: "rojo", dibujo: `<image href="arte/piezas/led/led_rojo_apagado.png" x="-20" y="-20" width="40" height="40"/>` };
  const cajones = [
    { nombre: "Resistencias", piezas: [{ id: "r", nombre: "Sin color", detalle: "la pintas tú", dibujo: resistenciaPix([null, null, null], 0, 0) }] },
    { nombre: "Interruptores", piezas: [{ id: "s", nombre: "Interruptor", detalle: "abre y cierra", dibujo: interruptorPix(0, -7, false) }] },
    ...(ej.cap ? [{ nombre: "Capacitores", piezas: [470, 1000, 4700].map((u) => ({ id: `c${u}`, nombre: `${u} µF`, detalle: "con polaridad", dibujo: capPix(0, 0, false, false) })) }] : []),
    { nombre: "LED", piezas: [led] },
    { nombre: "Quitar", piezas: [{ id: "q", nombre: "Quitar", detalle: "saca una pieza", dibujo: quitarPix }] },
  ];
  gavetero($("gav"), cajones, (p) => { sel = p; dice(`${p.nombre}: ahora toca su ranura.`); }, (p, x) => {
    const s = document.elementsFromPoint(x.clientX, x.clientY).find((n) => svg.contains(n) && (n as SVGElement).dataset?.s) as SVGElement | undefined;
    sel = null; if (s) pon(p, s.dataset.s!);
  });

  $("probar").onclick = () => {
    if (mesa.espera() > 0) return;
    if (E.ledQuemado || E.cap?.hinchado) return dice(guia());
    mesa.probar(jugada(E)); dice("Probando…");
  };

  pinta();
  usb = montarUsb(svg, {
    puerto: PUERTO, pc: PC, suelto: SUELTO, limites: { x0: 10, y0: 30, x1: 365, y1: 218 },
    alConectar: () => { E.usb = true; mesa.sonar("pieza"); cambio(); },
    alDesconectar: () => { E.usb = false; cambio(); },
  });
  dice();

  return {
    cuadro(dt, ahora) {
      const r = avanza(E, dt); mA = r.mA;
      if (r.evento === "led") { usb.poner(false); fx.salta(ranuras.l, 150); return cambio("¡El LED se quemó! Pasaba demasiada corriente. Desconectamos el USB: cambia el LED y revisa la resistencia."); }
      if (r.evento === "cap") { pinta(); return dice("¡El capacitor estaba al revés y se hinchó! Cámbialo por uno nuevo."); }
      const quemado = E.ledQuemado, est = estadoLed(mA, quemado), img = $("imgLed");
      $("probar").textContent = mesa.espera() > 0 ? `ESPERA ${mesa.espera()} s` : "PROBAR";
      $<HTMLButtonElement>("probar").disabled = mesa.espera() > 0;
      img?.setAttribute("href", `arte/piezas/led/led_rojo_${est}.png`);
      $("tI").textContent = quemado ? "— mA" : `${coma(mA, mA < 10 ? 1 : 0)} mA`;
      $("tL").textContent = `LED ${est}`;
      if (E.cap) { $("bVc")?.setAttribute("width", String(Math.max(0, Math.min(124, (E.cap.vc / V_USB) * 124)))); const t = $("tVc"); if (t) t.textContent = E.cap.hinchado ? "HINCHADO" : `${coma(E.cap.vc, 2)} V`; }
      avance += (4 + mA * 5) * dt;
      $("cargas").innerHTML = mA > 0.5 ? cargas($("hilo"), 22, avance) : "";
      $("fx").innerHTML = (quemado ? humo(ranuras.l, 130, ahora) : "") + (E.cap?.hinchado ? humo(ranuras.c, 180, ahora) : "") + fx.estallido(ahora);
    },
    veredicto(v, j) {
      if (v !== "correcto") fallos++;
      if (v === "se quema" && !E.ledQuemado) { E.ledQuemado = true; E.usb = false; usb.poner(false); pinta(); }
      dice(textoVeredicto(v, j));
    },
    pista(n) {
      if (n === 1) return "La corriente va de + a −: conecta el USB, pon la resistencia, cierra el interruptor y pulsa PROBAR.";
      if (n === 2) return ej.cap ? "El LED y el capacitor tienen polaridad: tócalos para girarlos hasta que el + y el − queden bien." : "El LED tiene polaridad: tócalo para girarlo hasta que el + y el − queden bien.";
      if (n === 3) return ej.dado ? "La placa dice cuántos ohmios usa: dos cifras y cuántos ceros. Abre la TABLA." : "El LED se queda con 2 V y pide de 10 a 20 mA. ¿Cuántos voltios le sobran a la resistencia?";
      if (n === 4 && ej.cap) return "El capacitor se llena al cerrar el interruptor y sostiene la luz un momento al abrirlo. La franja marca su pata −.";
      return ej.dado ? "Lee las franjas en orden: primera cifra, segunda cifra y número de ceros." : "Ohmios = voltios que sobran ÷ amperios (10 mA = 0,01 A; 20 mA = 0,02 A).";
    },
  };
}
