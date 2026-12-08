/**
 * Pod 5 «freno» (rótulo «Pinta y aguanta»): pinta las 3 resistencias del pedido y, en cada una de las tres olas de la pila (4,5 · 9 · 12 V),
 * elige cuáles van EN SERIE con el LED para dejar la luz justa (10 a 20 mA). Jugada por ola `w:<k>:<mask>:<r1>,<r2>,<r3>`.
 * No hay aviso verde/rojo al pintar: lo que pintaste es lo que pasa. Lógica pura al principio (se prueba en test/freno.test.ts).
 */
import { leerFreno, type EjercicioVisto } from "../../../spike/src/engine/ejercicios";
import { corrienteLed, IBURN } from "../../../spike/src/engine/fisica";
import { abrirPintor } from "./pintor";
import { buscador, cargas, chispas, coma, DEFS, humo, luz, ohmios, resistencia, voltios, type Bandas, type Mesa, type Vista } from "./dibujo";
import "./freno.css";

type Freno = Extract<EjercicioVisto, { tipo: "freno" }>;

// ------------------------------------------------------------------ lógica pura
/** Bit k = la resistencia k va en serie con el LED. */
export const mascara = (dentro: readonly boolean[]) => dentro.reduce((m, d, k) => m | (d ? 1 << k : 0), 0);
/** Ohmios en serie según la máscara (las resistencias en serie se suman). */
export const serieOhm = (rs: readonly number[], mask: number) => rs.reduce((s, r, k) => s + (mask & (1 << k) ? r : 0), 0);
export const jugadaOla = (ola: number, dentro: readonly boolean[], rs: readonly number[]) => `w:${ola}:${mascara(dentro)}:${rs.join()}`;
/** «330 + 220 = 550 Ω»; con una sola, «330 Ω»; sin ninguna, «solo cable». */
export function sumaTexto(rs: readonly number[], mask: number): string {
  const v = rs.filter((_, k) => mask & (1 << k));
  return !v.length ? "solo cable" : v.length === 1 ? ohmios(v[0]!) : `${v.join(" + ")} = ${ohmios(serieOhm(rs, mask))}`;
}
/** Ley de Ohm con el LED (cae 2 V): «I = (9 − 2) ÷ 550 = 12,7 mA». */
export const ohmTexto = (v: number, ohm: number) => `I = (${voltios(v)} − 2) ÷ ${ohm} = ${coma(corrienteLed(v, ohm), 1)} mA`;
/** Margen de R (Ω) que deja 10 a 20 mA con la pila v: de (v−2)÷20 mA a (v−2)÷10 mA. */
export const rangoR = (v: number): [number, number] => [Math.ceil(((v - 2) / 20) * 1000), Math.floor(((v - 2) / 10) * 1000)];
/** Una lectura hecha en la ola `probada` solo vale si la pila de la ola `actual` da el mismo voltaje. */
export const lecturaVigente = (olas: readonly number[], probada: number, actual: number) => olas[probada] === olas[actual];
/** Lo que se ve en el LED con i mA. */
export const estadoLuz = (i: number | null, quemado: boolean) => quemado ? "quemada" as const : i === null || i < 0.5 ? "apagada" as const : i < 10 ? "tenue" as const : "encendida" as const;

const CX = [80, 150, 220];
const RAIL = 44;

/** `progreso` (ZonaView.progreso): olas ya aguantadas; al reconectar se empieza en la que toca. */
export function freno(raiz: HTMLElement, ej: Freno, mesa: Mesa, progreso = 0): Vista {
  const n = ej.olas.length;
  raiz.innerHTML = `<section class="freno">${DEFS}
    <div class="pila"><b id="fPila"></b><span id="fOla"></span><span class="puntos" id="fPuntos" aria-hidden="true"></span></div>
    <svg class="escena" id="fEsc" viewBox="0 0 328 142" shape-rendering="crispEdges" aria-label="Pila, tres resistencias en serie y un LED"></svg>
    <p class="suma" id="fSuma"></p>
    <div class="chips" id="fChips"></div>
    <p role="status" id="fDice"></p>
    <button id="fProbar" type="button"></button>
  </section>`;
  const $ = buscador(raiz);
  const bandas: (Bandas | null)[] = [null, null, null];
  const rs = [0, 0, 0], dentro = [true, true, true], hecho: boolean[] = ej.olas.map((_, k) => k < progreso);
  let ola = Math.min(progreso, n - 1), i: number | null = null, quemado = false, esperando = false, msg = "", avance = 0, humoDesde = 0, vI = 0; // vI: la pila con la que se midió i
  const pintadas = () => rs.every((r) => r > 0);
  const v = () => ej.olas[Math.min(ola, n - 1)]!;
  const cambio = () => { i = null; msg = ""; }; // lo mostrado dejó de ser verdad

  function pintar(k: number) {
    mesa.sonar("pieza");
    abrirPintor(raiz.closest<HTMLElement>(".retos") ?? raiz, {
      texto: `Pinta la resistencia de ${ej.pedido[k]} Ω del pedido: cifra, cifra y ceros. Lo que pintes es lo que vale.`,
      alPoner: (ohm, b) => { rs[k] = ohm; bandas[k] = b; dentro[k] = true; cambio(); chips(); },
    });
  }
  function chips() {
    const el = $("fChips"); el.innerHTML = "";
    [0, 1, 2].forEach((k) => {
      const caja = document.createElement("div"), b = document.createElement("button"), l = document.createElement("button");
      b.type = l.type = "button"; caja.className = bandas[k] ? (dentro[k] ? "chip" : "chip fuera") : "chip sin";
      b.innerHTML = `<b>${ej.pedido[k]} Ω</b><small>${bandas[k] ? (dentro[k] ? "en el camino" : "fuera") : "sin pintar"}</small>`;
      b.setAttribute("aria-label", `Resistencia de ${ej.pedido[k]} ohmios, ${bandas[k] ? (dentro[k] ? "en el camino" : "fuera del camino") : "sin pintar"}`);
      b.onclick = () => { if (!bandas[k]) return pintar(k); if (quemado) return; dentro[k] = !dentro[k]; mesa.sonar("pieza"); cambio(); chips(); };
      l.textContent = "✎"; l.setAttribute("aria-label", `Pintar de nuevo la de ${ej.pedido[k]} ohmios`); l.onclick = () => pintar(k);
      caja.append(b, l); el.append(caja);
    });
  }
  const mask = () => mascara(dentro);
  $("fEsc").onpointerdown = (ev) => { const k = (ev.target as SVGElement).dataset.k; if (k === undefined) return; ev.preventDefault(); $("fChips").querySelectorAll<HTMLButtonElement>(".chip > button:first-child")[+k]!.click(); };

  $("fProbar").onclick = () => {
    if (quemado) { quemado = false; cambio(); mesa.sonar("pieza"); return; } // LED nuevo
    if (esperando || mesa.espera() > 0 || !pintadas() || !mask()) return;
    esperando = true; msg = "";
    mesa.probar(jugadaOla(ola, dentro, rs));
  };

  function dibujo(ahora: number) {
    const total = serieOhm(rs, mask()), est = estadoLuz(i, quemado);
    const resis = CX.map((x, k) => {
      const d = dentro[k], b = bandas[k];
      const cuerpo = `<rect x="-26" y="-11" width="52" height="22" fill="#d9b982" stroke="#6d5433" stroke-width="2"/>${resistencia(b ?? [null, null, null], 52, 22)}`;
      return `${d ? "" : `<path d="M${x - 36} ${RAIL}H${x + 36}" stroke="#4fae7e" stroke-width="5"/>`}<g transform="translate(${x} ${d ? RAIL : RAIL - 28})" opacity="${d ? 1 : 0.45}">${d ? `<path d="M-36 0h72" stroke="#b9bcc6" stroke-width="3"/>` : ""}${cuerpo}${b ? "" : `<text y="6" text-anchor="middle" font-size="16" fill="#4a3718">?</text>`}</g>
        <text x="${x}" y="${RAIL + 30}" text-anchor="middle" font-size="12" fill="${d ? "#f2ecdd" : "#a6aec9"}">${ej.pedido[k]} Ω</text>
        <rect x="${x - 38}" y="6" width="76" height="62" fill="transparent" data-k="${k}"/>`;
    }).join("");
    const lazo = `M25 48V${RAIL}H286V134H25V112`;
    $("fEsc").innerHTML = `<path d="${lazo}" fill="none" stroke="#b9bcc6" stroke-width="3"/><path id="fLazo" d="${lazo}" fill="none"/>
      <rect x="8" y="54" width="34" height="58" fill="#2f9e4f" stroke="#14301c" stroke-width="3"/><rect x="17" y="48" width="16" height="6" fill="#d9d9d9"/>
      <rect x="9" y="55" width="32" height="10" fill="#d9f2a8"/><text x="25" y="91" text-anchor="middle" font-size="14" fill="#fff">${voltios(v())}V</text><text x="25" y="63" text-anchor="middle" font-size="10" fill="#14301c">+</text>
      ${resis}
      ${luz(286, 86, est)}${quemado ? humo(286, 86, ahora - humoDesde) : i !== null && i > 20 && !quemado ? chispas(286, 82, 4) : ""}
      <text x="164" y="102" text-anchor="middle" font-size="16" fill="#6cc8ff">${i === null ? "" : quemado ? "¡QUEMADO!" : coma(i, 1) + " mA"}</text>
      <g pointer-events="none">${i === null || quemado ? "" : cargas(document.getElementById("fLazo"), 16, avance)}</g>`;
    const t = $("fSuma"), texto = !pintadas() ? "Pinta las tres para ver cuánto suman." : `En el camino: ${sumaTexto(rs, mask())}${i !== null && !quemado ? ` · ${ohmTexto(vI, total)}` : ""}`;
    if (t.textContent !== texto) t.textContent = texto;
  }

  function estado() {
    $("fPila").textContent = `PILA ${voltios(v())} V`;
    $("fOla").textContent = `OLA ${Math.min(ola + 1, n)} DE ${n}`;
    $("fPuntos").innerHTML = hecho.map((h) => `<i class="${h ? "ok" : ""}"></i>`).join("");
    const e = mesa.espera(), b = $<HTMLButtonElement>("fProbar");
    const rot = quemado ? "LED nuevo" : e > 0 ? `Espera ${e} s` : !pintadas() ? "Pinta las 3" : !mask() ? "Mete una resistencia" : esperando ? "Probando…" : "PROBAR";
    if (b.textContent !== rot) b.textContent = rot;
    b.disabled = !quemado && (esperando || e > 0 || !pintadas() || !mask());
    b.hidden = hecho.every(Boolean);
    const dice = msg || (!pintadas() ? "Toca cada resistencia del pedido y píntala con la tabla de colores." : !mask() ? "Sin ninguna resistencia el LED se quema: deja al menos una en el camino." : "Toca una resistencia para meterla o sacarla del camino y pulsa PROBAR.");
    if ($("fDice").textContent !== dice) $("fDice").textContent = dice;
  }

  chips();
  return {
    cuadro(dt, ahora) {
      if (i !== null && !quemado) avance += Math.min(i * 9, 420) * dt;
      dibujo(ahora); estado();
    },
    veredicto(vd, jugada) {
      esperando = false;
      const j = leerFreno(jugada);
      if (!j) return;
      const total = serieOhm(j.rs, j.mask), tension = ej.olas[j.ola]!;
      if (vd === "mal") { msg = "Alguna resistencia no vale lo del pedido: repinta con la tabla (✎) y vuelve a probar."; i = null; return; }
      i = corrienteLed(tension, total); vI = tension;
      const f = ohmTexto(tension, total);
      if (vd === "correcto") {
        hecho[j.ola] = true; ola = Math.min(n - 1, j.ola + 1);
        msg = hecho.every(Boolean) ? `${f}: ¡justa! Aguantaste las tres olas.` : `${f}: ¡justa! La pila sube a ${voltios(ej.olas[ola]!)} V: cambia tus resistencias.`;
        if (!lecturaVigente(ej.olas, j.ola, ola)) i = null; // la pila cambió: lo medido ya no es lo que pasaría ahora
      } else if (vd === "se quema" || i > IBURN) { quemado = true; humoDesde = performance.now(); msg = `${f}: ¡el LED se quemó! Pasa de ${IBURN} mA. Ponle uno nuevo.`; }
      else msg = `${f}: ${vd === "poco" ? "poca luz" : "demasiada luz"}. Hace falta entre 10 y 20 mA.`;
    },
    pista(k) {
      const [lo, hi] = rangoR(v());
      return k === 1 ? "Las dos primeras franjas son cifras; la tercera dice cuántos ceros se agregan. Abre la TABLA."
        : k === 2 ? "En serie las resistencias se suman: cuenta solo las que están en el camino. I = (V − 2) ÷ R."
        : `Con la pila de ${voltios(v())} V, el total en el camino debe quedar entre ${lo} y ${hi} Ω. ¿Qué suma te da?`;
    },
  };
}
