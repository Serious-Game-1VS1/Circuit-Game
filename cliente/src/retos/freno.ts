/**
 * Pod 5 «freno» (rótulo «Pinta y aguanta»): pinta las 3 resistencias del pedido y, en cada una de las tres olas de la pila (4,5 · 9 · 12 V),
 * elige cuáles van EN SERIE con el LED para dejar la luz justa (10 a 20 mA). Jugada por ola `w:<k>:<mask>:<r1>,<r2>,<r3>`.
 * No hay aviso verde/rojo al pintar: lo que pintaste es lo que pasa. Lógica pura al principio (se prueba en test/freno.test.ts).
 */
import { leerFreno, type EjercicioVisto } from "../../../spike/src/engine/ejercicios";
import { corrienteLed, IBURN } from "../../../spike/src/engine/fisica";
import { abrirPintor } from "./pintor";
import { bandeja, buscador, cargas, chispas, coma, DEFS, estirar, humo, luz, ohmios, resistencia, voltios, type Bandas, type Mesa, type Vista } from "./dibujo";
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
/** Lo que se ve en el LED con i mA. */
export const estadoLuz = (i: number | null, quemado: boolean) => quemado ? "quemada" as const : i === null || i < 0.5 ? "apagada" as const : i < 10 ? "tenue" as const : "encendida" as const;

/** viewBox 300×H: la pila a la izquierda y el camino baja por X con las tres resistencias en serie y el LED. */
const W = 300, X = 150, PILA_X = 26;
const cuerpo = (b: Bandas) => `<rect x="-26" y="-11" width="52" height="22" fill="#d9b982" stroke="#6d5433" stroke-width="2"/>${resistencia(b, 52, 22)}`;

/** `progreso` (ZonaView.progreso): olas ya aguantadas; al reconectar se empieza en la que toca. */
export function freno(raiz: HTMLElement, ej: Freno, mesa: Mesa, progreso = 0): Vista {
  const n = ej.olas.length;
  raiz.innerHTML = `<section class="freno">${DEFS}
    <div class="pila"><b id="fPila"></b><span id="fOla"></span><span class="puntos" id="fPuntos" aria-hidden="true"></span></div>
    <svg class="escena" id="fEsc" aria-label="Pila, tres resistencias en serie y un LED"><g id="fFijo"></g><g id="fVivo" pointer-events="none"></g></svg>
    <div class="fila"><p role="status" id="fDice"></p><button id="fProbar" type="button"></button></div>
    <div class="gaveta" id="fGav"></div>
  </section>`;
  const $ = buscador(raiz);
  const bandas: (Bandas | null)[] = [null, null, null];
  const rs = [0, 0, 0], dentro = [false, false, false], hecho: boolean[] = ej.olas.map((_, k) => k < progreso);
  let ola = Math.min(progreso, n - 1), i: number | null = null, quemado = false, esperando = false, msg = "", avance = 0, humoDesde = 0, vI = 0, H = 420, sucio = true; // vI: la pila con la que se midió i
  const pintadas = () => rs.every((r) => r > 0);
  const v = () => ej.olas[Math.min(ola, n - 1)]!;
  const cambio = () => { i = null; msg = ""; sucio = true; }; // lo mostrado dejó de ser verdad

  function pintar(k: number) {
    mesa.sonar("pieza");
    abrirPintor(raiz.closest<HTMLElement>(".retos") ?? raiz, {
      texto: `Pinta ${ej.pedido[k]} Ω: cifra, cifra y ceros.`,
      alPoner: (ohm, b) => { rs[k] = ohm; bandas[k] = b; dentro[k] = true; cambio(); },
    });
  }
  const mask = () => mascara(dentro);
  const aviso = (t: string) => { msg = t; };
  /** Lleva la resistencia k a su hueco del camino; si aún no tiene color, se pinta primero. */
  function pon(k: number, hueco: number) {
    tray.limpiar();
    if (ej.pedido[k] === ej.pedido[hueco] && !dentro[hueco]) k = hueco; // dos del mismo valor son intercambiables
    if (k !== hueco) { mesa.sonar("rechazo"); return aviso(`Ese hueco es de ${ej.pedido[hueco]} Ω.`); }
    if (quemado) return;
    if (!bandas[k]) return pintar(k);
    if (!dentro[k]) { dentro[k] = true; mesa.sonar("pieza"); cambio(); }
  }
  function toca(sitio: string) {
    const sel = tray.elegida(), k = +sitio.slice(1);
    if (sitio[0] === "p") return pintar(k); // botón ✎
    if (sel) return pon(+sel.id, k);
    if (!dentro[k]) return aviso("Primero toca o arrastra una resistencia.");
    if (quemado) return;
    dentro[k] = false; mesa.sonar("pieza"); cambio();
  }
  const sitioDe = (ev: Event) => (ev.target as SVGElement).dataset?.k ?? (ev.target as SVGElement).dataset?.s;
  const svg = $<SVGSVGElement>("fEsc");
  svg.onclick = (ev) => { const x = sitioDe(ev); if (x) toca(x.length === 1 ? `h${x}` : x); };
  svg.onkeydown = (ev) => { const x = sitioDe(ev); if (!x || (ev.key !== "Enter" && ev.key !== " ")) return; ev.preventDefault(); toca(x.length === 1 ? `h${x}` : x); };
  const tray = bandeja($("fGav"), ej.pedido.slice(0, 3).map((ohm, k) => ({ id: String(k), nombre: `${ohm} Ω`, detalle: "sin pintar", dibujo: cuerpo([null, null, null]) })),
    (p) => aviso(p ? "Ahora toca su hueco." : ""), (p, sitio) => { if (sitio !== undefined) pon(+p.id, +sitio); });
  /** La bandeja dice en qué anda cada resistencia (y la muestra pintada). */
  function piezasAlDia() {
    $("fGav").querySelectorAll<HTMLButtonElement>("button").forEach((b, k) => {
      const e = !bandas[k] ? "sin pintar" : dentro[k] ? "puesta" : "fuera";
      b.querySelector("small")!.textContent = e;
      b.querySelector("svg")!.innerHTML = cuerpo(bandas[k] ?? [null, null, null]);
      b.classList.toggle("puesta", dentro[k]!);
      b.setAttribute("aria-label", `Resistencia de ${ej.pedido[k]} ohmios, ${e === "puesta" ? "en el camino" : e === "fuera" ? "fuera del camino" : e}`);
    });
  }

  $("fProbar").onclick = () => {
    if (quemado) { quemado = false; cambio(); mesa.sonar("pieza"); return; } // LED nuevo
    if (esperando || mesa.espera() > 0 || !pintadas() || !mask()) return;
    esperando = true; msg = "";
    mesa.probar(jugadaOla(ola, dentro, rs));
  };

  const paso = () => (H - 148) / 3, yk = (k: number) => 36 + paso() * (k + 0.5), yLed = () => H - 82;
  /** Lo que solo cambia cuando el jugador (o el árbitro) hace algo; se repinta entonces para no perder el foco. */
  function dibujo() {
    const total = serieOhm(rs, mask()), est = estadoLuz(i, quemado), h = Math.min(64, paso() - 6), l = yLed(), retorno = H - 52, medio = (22 + retorno) / 2;
    const resis = [0, 1, 2].map((k) => {
      const d = dentro[k]!, b = bandas[k], y = yk(k);
      return `<rect x="${X - 50}" y="${y - h / 2}" width="100" height="${h}" fill="${d ? "#d9d2bd" : "#3a1418cc"}"/>
        ${d ? `<path d="M${X} ${y - h / 2}v${h}" stroke="#b9bcc6" stroke-width="6"/><g transform="translate(${X} ${y}) rotate(90) scale(${Math.min(1, (h - 4) / 52)})">${cuerpo(b!)}</g>` : `<path d="M${X} ${y - h / 2}v${h}" stroke="#4fae7e" stroke-width="6"/>`}
        <text x="${X - 58}" y="${y + 5}" text-anchor="end" font-size="13" fill="#f2ecdd">${ej.pedido[k]} Ω</text>
        <rect data-s="${k}" x="${X - 50}" y="${y - h / 2}" width="100" height="${h}" fill="#0000" stroke="${d ? "#3ddc84" : "#ffcf5c"}" stroke-width="3" stroke-dasharray="${d ? 0 : 6}" tabindex="0" role="button" aria-label="Hueco de ${ej.pedido[k]} ohmios: ${d ? "puesta, toca para sacarla" : "vacío"}"/>
        ${b ? `<rect x="${X + 62}" y="${y - 25}" width="50" height="50" fill="#222a47" stroke="#05070f" stroke-width="3"/><text x="${X + 87}" y="${y + 9}" text-anchor="middle" font-size="24" fill="#f2ecdd" pointer-events="none">✎</text><rect data-k="p${k}" x="${X + 62}" y="${y - 25}" width="50" height="50" fill="#0000" tabindex="0" role="button" aria-label="Pintar de nuevo la de ${ej.pedido[k]} ohmios"/>` : ""}`;
    }).join("");
    const lazo = `M${PILA_X} ${medio - 30}V22H${X}V${retorno}H${PILA_X}V${medio + 30}`;
    const texto = !pintadas() ? "" : `En el camino: ${sumaTexto(rs, mask())}`;
    $("fFijo").innerHTML = `<path id="fLazo" d="${lazo}" fill="none" stroke="#b9bcc6" stroke-width="4"/>
      <rect x="${PILA_X - 20}" y="${medio - 30}" width="40" height="60" fill="#2f9e4f" stroke="#14301c" stroke-width="3"/><rect x="${PILA_X - 8}" y="${medio - 36}" width="16" height="6" fill="#d9d9d9"/>
      <rect x="${PILA_X - 18}" y="${medio - 28}" width="36" height="14" fill="#d9f2a8"/><text x="${PILA_X}" y="${medio + 10}" text-anchor="middle" font-size="14" fill="#fff">${voltios(v())}V</text><text x="${PILA_X}" y="${medio - 17}" text-anchor="middle" font-size="13" fill="#14301c">+</text>
      ${resis}
      ${luz(X, l, est)}
      <text x="${X + 48}" y="${l + 6}" font-size="16" fill="#6cc8ff">${i === null ? "" : quemado ? "¡QUEMADO!" : coma(i, 1) + " mA"}</text>
      <text x="${W / 2}" y="${H - 30}" text-anchor="middle" font-size="13" fill="#f2ecdd">${texto}</text>
      <text x="${W / 2}" y="${H - 10}" text-anchor="middle" font-size="13" fill="#6cc8ff">${i === null || quemado || !total ? "" : ohmTexto(vI, total)}</text>`;
    piezasAlDia();
  }
  function vivo(ahora: number) {
    $("fVivo").innerHTML = quemado ? humo(X, yLed(), ahora - humoDesde) : i === null ? "" : `${i > 20 ? chispas(X, yLed() - 4, 4) : ""}${cargas($("fLazo"), 16, avance)}`;
  }

  function estado() {
    $("fPila").textContent = `PILA ${voltios(v())} V`;
    $("fOla").textContent = `OLA ${Math.min(ola + 1, n)} DE ${n}`;
    $("fPuntos").innerHTML = hecho.map((h) => `<i class="${h ? "ok" : ""}"></i>`).join("");
    const e = mesa.espera(), b = $<HTMLButtonElement>("fProbar");
    const rot = quemado ? "LED nuevo" : e > 0 ? `${e} s` : esperando ? "…" : "PROBAR";
    if (b.textContent !== rot) b.textContent = rot;
    b.disabled = !quemado && (esperando || e > 0 || !pintadas() || !mask());
    b.hidden = hecho.every(Boolean);
    const dice = msg || (!pintadas() ? "Arrastra cada resistencia y píntala." : !mask() ? "Sin resistencia se quema: pon una." : "PROBAR. Toca una para sacarla.");
    if ($("fDice").textContent !== dice) $("fDice").textContent = dice;
  }

  estirar(svg, W, 340, 500, (h) => { H = h; dibujo(); });
  return {
    cuadro(dt, ahora) {
      if (i !== null && !quemado) avance += Math.min(i * 9, 420) * dt;
      if (sucio) { sucio = false; dibujo(); }
      vivo(ahora); estado();
    },
    veredicto(vd, jugada) {
      esperando = false; sucio = true;
      const j = leerFreno(jugada);
      if (!j) return;
      const total = serieOhm(j.rs, j.mask), tension = ej.olas[j.ola]!;
      if (vd === "mal") { msg = "Una R no es la pedida: ✎."; i = null; return; }
      i = corrienteLed(tension, total); vI = tension;
            if (vd === "correcto") {
        hecho[j.ola] = true; ola = Math.min(n - 1, j.ola + 1);
        msg = hecho.every(Boolean) ? "¡Justa! Aguantaste las tres olas." : `¡Justa! Ahora la pila da ${voltios(ej.olas[ola]!)} V.`;
      } else if (vd === "se quema" || i > IBURN) { quemado = true; humoDesde = performance.now(); msg = `¡Quemado! Pasa de ${IBURN} mA.`; }
      else msg = `${vd === "poco" ? "Poca" : "Demasiada"} luz: busca 10 a 20 mA.`;
    },
    pista(k) {
      const [lo, hi] = rangoR(v());
      return k === 1 ? "Dos cifras y los ceros: abre TABLA."
        : k === 2 ? "En serie se suman. I = (V − 2) ÷ R."
        : `Con ${voltios(v())} V: suma entre ${lo} y ${hi} Ω.`;
    },
  };
}
