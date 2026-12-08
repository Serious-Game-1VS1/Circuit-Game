/**
 * Pod 4 «armar» (boceto BOCETO-CARRERA-v3, pestaña «Arma en protoboard»): arrastras el cable USB de la PC al módulo, llevas interruptor,
 * resistencia (la pintas) y LED a sus casillas; el LED tiene polaridad (tócalo para girarlo) y con 2 ramas van en paralelo.
 * La lógica pura vive en protoboard.ts; el árbitro juzga la jugada `m:<partes>[:u]` con la misma física.
 */
import "./armar.css";
import type { EjercicioVisto } from "../../../spike/src/engine/ejercicios";
import { estadoLed } from "../../../spike/src/engine/fisica";
import { buscador, cable, cargas, chispazo, coma, cuerpoR, gavetero, humo, ohmios, resistencia, type Cajon, type Mesa, type Vista } from "./dibujo";
import { abrirPintor } from "./pintor";
import { diagnostico, FORMA, jugada, lee, tableroVacio, type Casilla, type Tipo } from "./protoboard";
import { montarUsb, type Usb } from "./usb";

type Armar = Extract<EjercicioVisto, { tipo: "armar" }>;

const TEXTOS = [
  { intro: "Enchufa el USB, lleva la resistencia (la pintas) y el LED a su casilla y pulsa PROBAR.", logro: "¡Encendió! La resistencia protege al LED." },
  { intro: "Enchufa el USB y arma el camino: interruptor, resistencia y LED. El LED tiene lado + y lado −. Pulsa PROBAR.", logro: "¡El interruptor manda la luz!" },
  { intro: "Dos LED, cada uno con su resistencia: dos caminos del + al −. Enchufa el USB y pulsa PROBAR.", logro: "¡En paralelo! Cada LED tiene su camino y su resistencia." },
];
const PISTAS = [
  ["El camino va de + a −, pieza tras pieza: sin el USB conectado no pasa corriente.", "El LED deja pasar la corriente solo en un sentido: su lado + mira hacia el +. Tócalo para girarlo.", "R = (5 V − 2 V) ÷ corriente. El LED pide entre 10 y 20 mA (0,010 a 0,020 A).", "La tabla de colores da cifra, cifra y ceros. Ábrela con TABLA."],
  ["Sin el USB no hay energía, y con el interruptor abierto el camino está cortado: tócalo.", "El LED deja pasar la corriente solo en un sentido: su lado + mira hacia el +. Tócalo para girarlo.", "R = (5 V − 2 V) ÷ corriente. El LED pide entre 10 y 20 mA (0,010 a 0,020 A).", "La tabla de colores da cifra, cifra y ceros. Ábrela con TABLA."],
  ["Son dos caminos independientes: cada uno lleva su resistencia y su LED.", "Cada LED tiene lado + y lado −: tócalo para girarlo. Sin el USB no hay energía.", "En cada camino: R = (5 V − 2 V) ÷ corriente, con 10 a 20 mA por LED.", "La tabla de colores da cifra, cifra y ceros. Ábrela con TABLA."],
];

// ------------------------------------------------------------------ geometría (viewBox 340×212)
const W = 340, H = 212, PC = { x: 138, y: 78 }, PUERTO = { x: 38, y: 128 }, BUS_MAS = 74, BUS_MENOS = 322, RETORNO = 204;
const SLOT = { w: 60, h: 42 };
const filasY = (nivel: number) => (nivel === 2 ? [128, 176] : [152]);
const centrosX = (n: number) => (n === 2 ? [130, 230] : [110, 190, 270]);
const NOMBRE_TIPO: Record<Tipo, string> = { s: "interruptor", r: "resistencia", l: "LED" };

// ------------------------------------------------------------------ pixel-art
const PAL: Record<string, string> = { o: "#0b1020", b: "#2d6cdf", l: "#8fb8ff", w: "#f4f4f4", s: "#e6edf5", y: "#ffd23f", g: "#6b7280", d: "#374151", r: "#e11d48" };
const ABIERTO = ["..............", "........ss....", ".......ss.....", "......ss......", ".....ss.......", "....ss........", "...ss.........", "..yy........yy", "..yy........yy", ".gggggggggggg.", "gggggggggggggg", "gddddddddddddg", "gggggggggggggg", ".............."];
/** Sprite de letras -> rectángulos (una pasada por fila), centrado en (cx, cy) con el tamaño `s` por píxel. */
function pix(rows: string[], cx: number, cy: number, s: number) {
  const w = rows[0]!.length, out: string[] = [];
  rows.forEach((fila, j) => { for (let i = 0; i < w;) { const ch = fila[i]!; let n = 1; while (fila[i + n] === ch) n++; if (PAL[ch]) out.push(`<rect x="${i}" y="${j}" width="${n}" height="1" fill="${PAL[ch]}"/>`); i += n; } });
  return `<g transform="translate(${cx - (w * s) / 2} ${cy - (rows.length * s) / 2}) scale(${s})">${out.join("")}</g>`;
}
const COLS = ["#16161a", "#8a5a2b", "#d33a2c", "#ef7f1a", "#f2d01e", "#2f9e4f", "#2f62c9", "#7b3fa0", "#8b8f99", "#f5f5f5"];
/** Resistencia en pixel-art con las franjas que pintó el jugador (24×9 píxeles). */
function resPix(b: readonly number[] | undefined, cx: number, cy: number, s: number) {
  const R = (x: number, y: number, w: number, h: number, f: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}"/>`;
  const bandas = [6, 9, 12].map((x, n) => R(x, 2, 2, 5, b?.[n] != null ? COLS[b[n]!]! : "rgba(255,255,255,.35)")).join("");
  return `<g transform="translate(${cx - 12 * s} ${cy - 4.5 * s}) scale(${s})">${R(0, 4, 24, 1, "#b9bcc6")}${R(5, 1, 14, 1, "#3a2a12")}${R(5, 7, 14, 1, "#3a2a12")}${R(4, 2, 1, 5, "#3a2a12")}${R(19, 2, 1, 5, "#3a2a12")}${R(5, 2, 14, 5, "#d8b98a")}${bandas}${R(16, 2, 2, 5, "#d4a017")}</g>`;
}
const T = (x: number, y: number, s: string, c: string, z = 10, a = "middle") => `<text x="${x}" y="${y}" text-anchor="${a}" font-size="${z}" font-family="monospace" font-weight="700" fill="${c}" pointer-events="none">${s}</text>`;
const ledSrc = (e: string) => `arte/piezas/led/led_rojo_${e}.png`;
const SW_CERRADO = "arte/piezas/interruptor/interruptor_cerrado.png";

export function armar(raiz: HTMLElement, ej: Armar, mesa: Mesa): Vista {
  const nivel = Math.min(Math.max(ej.nivel, 0), 2), N = TEXTOS[nivel]!, forma = FORMA[nivel]!, ys = filasY(nivel);
  raiz.style.position = "relative";
  raiz.innerHTML = `<section class="armar">
    <svg class="escena" id="proto" viewBox="0 0 ${W} ${H}" aria-label="Protoboard con la PC, el módulo USB y las casillas del circuito"><g id="tab"></g><g id="cargas" pointer-events="none"></g><g id="fx" pointer-events="none"></g></svg>
    <div class="fila"><p role="status" id="dice"></p><button id="probar" disabled>PROBAR</button></div>
    <div class="gaveta chica" id="gav"></div>
  </section>`;
  const $ = buscador(raiz), svg = $<SVGSVGElement>("proto"), fx = chispazo();
  const t = tableroVacio(nivel);
  let conectado = false, ev = "", probado = false, logrado = false, entregados = 0, tu = 0, avance = 0, ultimaEspera = -1;

  const casilla = (b: number, k: number) => t[b]![k]!;
  const centro = (b: number, k: number): [number, number] => [centrosX(forma[b]!.length)[k]!, ys[b]!];

  // ---------------------------------------------------------------- dibujo de la tabla (se repinta al cambiar algo)
  function dibujaCasilla(b: number, k: number, tipo: Tipo, luz?: { mA: number }) {
    const c = casilla(b, k), [cx, cy] = centro(b, k), x = cx - SLOT.w / 2, y = cy - SLOT.h / 2;
    const ok = !!c.p, caption = c.p === "r" ? ohmios(c.ohm ?? 0) : c.p === "s" ? (c.cerrado ? "CERRADO" : "ABIERTO") : c.p === "w" ? "CABLE" : c.p === "l" ? (c.quemada ? "QUEMADO" : luz ? `${coma(luz.mA, luz.mA < 10 ? 1 : 0)} mA` : "LED") : "";
    let dentro = "";
    if (c.p === "r") dentro = resPix(c.bandas, cx, cy - 5, 2.2);
    else if (c.p === "s") dentro = c.cerrado ? `<image href="${SW_CERRADO}" x="${cx - 14}" y="${cy - 20}" width="28" height="28"/>` : pix(ABIERTO, cx, cy - 6, 2);
    else if (c.p === "w") dentro = cable(`M${cx - 26} ${cy}Q${cx} ${cy - 24} ${cx + 26} ${cy}`, "#4fae7e");
    else if (c.p === "l") {
      const est = luz ? estadoLed(luz.mA, c.quemada) : c.quemada ? "quemado" : "apagado";
      dentro = `<image href="${ledSrc(est)}" x="${cx - 14}" y="${cy - 20}" width="28" height="28"${c.inv ? ` transform="rotate(180 ${cx} ${cy - 6})"` : ""}/>${T(cx + (c.inv ? 22 : -22), cy - 4, "+", "#ff6b5e", 12)}${T(cx + (c.inv ? -22 : 22), cy - 4, "−", "#7fa6ff", 12)}`;
    } else dentro = T(cx, cy + 4, tipo === "s" ? "INTERR.?" : tipo === "r" ? "R = ?" : "LED ?", "#ff8a8a", 11);
    return `<rect x="${x}" y="${y}" width="${SLOT.w}" height="${SLOT.h}" fill="${ok ? "#d9d2bd" : "#3a141866"}"/>${dentro}${ok ? T(cx, cy + 18, caption, "#3a2c10", 9) : ""}<rect data-s="${b},${k}" x="${x}" y="${y}" width="${SLOT.w}" height="${SLOT.h}" fill="#0000" stroke="${ok ? "#3ddc84" : "#ff4040"}" stroke-width="3" stroke-dasharray="${ok ? 0 : 6}" tabindex="0" role="button" aria-label="Casilla de ${NOMBRE_TIPO[tipo]}: ${ok ? caption : "vacía"}"/>`;
  }
  function pinta() {
    const { luces } = lee(t, conectado);
    let k0 = 0; // las lecturas van en el orden de los LED del tablero
    const filas = forma.map((rama, b) => {
      const y = ys[b]!;
      return `${cable(`M${BUS_MAS} ${y}H${BUS_MENOS}`, "#f2c21b")}${rama.map((tipo, k) => dibujaCasilla(b, k, tipo, tipo === "l" && casilla(b, k).p === "l" ? luces[k0++] : undefined)).join("")}`;
    }).join("");
    const ledX = forma.map((rama, b) => { const k = rama.indexOf("l"); return [centrosX(rama.length)[k]!, ys[b]!] as const; });
    $("tab").innerHTML = `
    <rect x="6" y="92" width="328" height="118" fill="#d9d2bd" stroke="#111" stroke-width="4"/>
    ${Array.from({ length: 27 }, (_, i) => Array.from({ length: 9 }, (_, j) => `<rect x="${14 + i * 12}" y="${98 + j * 12}" width="3" height="3" fill="#3a3326" opacity=".35"/>`).join("")).join("")}
    ${cable(`M60 124H${BUS_MAS}V${ys[ys.length - 1]}`, "#d33a2c")}${cable(`M${BUS_MAS} ${ys[0]}V${ys[ys.length - 1]}`, "#f2c21b")}
    ${cable(`M${BUS_MENOS} ${ys[0]}V${RETORNO}H${PUERTO.x}V150`, "#4a6fc4")}
    ${filas}
    ${ledX.map(([x, y]) => T(x - 38, y - 4, "+", "#a01818", 13) + T(x + 38, y - 4, "−", "#1c3fa0", 13)).join("")}
    ${T(66, 116, "+", "#ffd23f", 12)}${T(30, 165, "5 V", "#3a2c10", 10)}
    ${conectado ? T(238, 36, "USB conectado · 5 V", "#6fe0a0", 11) : T(238, 28, "Arrastra el cable", "#ffd23f", 11) + T(238, 42, "USB al módulo ↙", "#ffd23f", 11)}
    ${ys.map((_, b) => `<path id="hilo${b}" d="M60 124H${BUS_MAS}V${ys[b]}H${BUS_MENOS}V${RETORNO}H${PUERTO.x}V150" fill="none" stroke="none"/>`).join("")}`;
    const quemadas = t.flat().some((c) => c.quemada), hay = t.flat().some((c) => c.p);
    $<HTMLButtonElement>("probar").disabled = logrado || !hay || quemadas || mesa.espera() > 0;
    dice();
  }
  function dice() {
    $("dice").textContent = ev || (probado && !logrado ? diagnostico(t, conectado, nivel) : N.intro);
  }
  /** Cualquier cambio del jugador borra el aviso anterior. */
  const cambio = () => { ev = ""; probado = false; pinta(); };

  // ---------------------------------------------------------------- piezas
  const usb: Usb = montarUsb(svg, {
    puerto: PUERTO, pc: PC, suelto: { x: 190, y: 120 }, limites: { x0: 10, y0: 40, x1: W - 10, y1: RETORNO },
    alConectar: () => { conectado = true; mesa.sonar("pieza"); cambio(); },
    alDesconectar: () => { conectado = false; cambio(); },
  });

  function ponePintada(b: number, k: number) {
    abrirPintor(raiz, {
      texto: "Pila USB de 5 V. El LED se queda con 2 V y necesita entre 10 y 20 mA. ¿Cuántos ohmios? Píntalos con la tabla de colores.",
      alPoner: (ohm, bandas) => { t[b]![k] = { p: "r", ohm, bandas }; mesa.sonar("pieza"); cambio(); },
    });
  }
  /** Lleva una pieza de la gaveta a una casilla (la que se tocó o la primera libre de ese tipo). */
  function pone(id: Tipo | "w", destino?: [number, number]) {
    if (logrado) return;
    const libres = forma.flatMap((rama, b) => rama.map((tipo, k) => [b, k, tipo] as const));
    const lugar = destino ? libres.find(([b, k]) => b === destino[0] && k === destino[1]) : libres.filter(([, , tipo]) => tipo === id).find(([b, k]) => !casilla(b, k).p) ?? libres.find(([, , tipo]) => tipo === id);
    if (!lugar) { mesa.sonar("rechazo"); ev = id === "w" ? "El cable se arrastra hasta una casilla." : `Este nivel no usa ${id === "s" ? "interruptor" : "esa pieza"}.`; return pinta(); }
    const [b, k, tipo] = lugar;
    if (id !== "w" && id !== tipo) { mesa.sonar("rechazo"); ev = `Esa pieza no va ahí: la casilla pide ${NOMBRE_TIPO[tipo]}.`; return pinta(); }
    if (id === "r") return ponePintada(b, k);
    t[b]![k] = id === "w" ? { p: "w" } : id === "s" ? { p: "s", cerrado: false } : { p: "l", inv: !!ej.ledAlReves && entregados === 0 };
    if (id === "l") entregados++;
    mesa.sonar("pieza"); cambio();
  }
  function toca(b: number, k: number) {
    if (logrado) return;
    const c = casilla(b, k);
    if (!c.p) { ev = `Casilla de ${NOMBRE_TIPO[forma[b]![k]!]}: arrastra la pieza desde la gaveta.`; return pinta(); }
    if (c.p === "s") c.cerrado = !c.cerrado;
    else if (c.p === "l") { if (c.quemada) t[b]![k] = {}; else c.inv = !c.inv; }
    else if (c.p === "w") t[b]![k] = {};
    else return ponePintada(b, k);
    mesa.sonar("pieza"); cambio();
  }
  const dehueco = (el: Element | null): [number, number] | undefined => { const d = (el?.closest("[data-s]") as SVGElement | null)?.dataset.s; return d ? (d.split(",").map(Number) as [number, number]) : undefined; };
  svg.addEventListener("click", (e) => { const s = dehueco(e.target as Element); if (s) toca(...s); });
  svg.addEventListener("keydown", (e) => { if (e.key !== "Enter" && e.key !== " ") return; const s = dehueco(e.target as Element); if (s) { e.preventDefault(); toca(...s); } });

  const sprite = (src: string) => `<image href="${src}" x="-17" y="-20" width="34" height="34"/>`;
  const cajones: Cajon[] = [
    { nombre: "Resistencias", piezas: [{ id: "r", nombre: "Sin color", detalle: "la pintas tú", aria: "Resistencia sin color", dibujo: cuerpoR(0, 0, resistencia([null, null, null], 46, 22)) }] },
    { nombre: "Otros", piezas: [
      { id: "l", nombre: "LED", detalle: "tiene lado +", dibujo: sprite(ledSrc("apagado")) },
      ...(forma.some((r) => r.includes("s")) ? [{ id: "s", nombre: "Interruptor", detalle: "abre y cierra", dibujo: sprite(SW_CERRADO) }] : []),
      { id: "w", nombre: "Cable", detalle: "une dos puntos", dibujo: cable("M-30 8C-10 -22 10 -22 30 8", "#4fae7e") },
    ] },
  ];
  gavetero($("gav"), cajones, (p) => pone(p.id as Tipo | "w"), (p, e) => {
    const lugar = dehueco(document.elementsFromPoint(e.clientX, e.clientY).find((n) => n.closest("[data-s]")) ?? null);
    if (lugar) pone(p.id as Tipo | "w", lugar);
  });
  $("probar").onclick = () => {
    if (logrado || mesa.espera() > 0) return;
    ev = ""; mesa.probar(jugada(t, conectado));
  };
  pinta();

  return {
    cuadro(dt, ahora) {
      const espera = mesa.espera(), { luces, corto } = lee(t, conectado), probar = $<HTMLButtonElement>("probar");
      $("gav").classList.toggle("frio", espera > 0);
      if (espera !== ultimaEspera) { ultimaEspera = espera; probar.textContent = espera > 0 ? `${espera} s` : "PROBAR"; probar.disabled = logrado || espera > 0 || !t.flat().some((c) => c.p) || t.flat().some((c) => c.quemada); }
      let cambiado = false;
      if (!logrado) {
        for (const l of luces) { // sobrecorriente sostenida: el LED se quema y el árbitro lo cuenta como error
          if (conectado && l.lectura.estado === "quema" && !l.casilla.quemada) {
            l.casilla.calor = (l.casilla.calor ?? 0) + dt;
            if (l.casilla.calor > 0.3) {
              mesa.probar(jugada(t, true));
              l.casilla.quemada = true; l.casilla.calor = 0; cambiado = true;
              const f = t.findIndex((r) => r.includes(l.casilla)), k = t[f]!.indexOf(l.casilla), [x, y] = centro(f, k);
              fx.salta(x, y);
              ev = "¡El LED se quemó! Pasaba demasiada corriente. Cámbialo por uno nuevo y revisa su resistencia.";
            }
          } else l.casilla.calor = 0;
        }
        if (conectado && corto) { // la PC corta el USB ante un cortocircuito
          tu += dt;
          if (tu > 0.4) { mesa.probar(jugada(t, true)); conectado = false; usb.poner(false); tu = 0; cambiado = true; fx.salta(PUERTO.x, PUERTO.y); ev = "La PC cortó el USB: pasaba una corriente enorme (cortocircuito). Quita lo que une + con −, y vuelve a enchufar."; }
        } else tu = 0;
      }
      if (cambiado) pinta();
      avance += 90 * dt;
      const filas = forma.map((_, b) => b).filter((b) => casilla(b, forma[b]!.indexOf("l")).p === "l");
      $("cargas").innerHTML = filas.map((b, i) => (luces[i] && luces[i]!.mA > 0.5 && !luces[i]!.casilla.quemada && !corto ? cargas(svg.querySelector(`#hilo${b}`), 22, avance) : "")).join("");
      let humoSvg = "";
      forma.forEach((rama, b) => rama.forEach((_, k) => { if (casilla(b, k).quemada) { const [x, y] = centro(b, k); humoSvg += humo(x, y + 8, ahora); } }));
      $("fx").innerHTML = humoSvg + fx.estallido(ahora);
    },
    veredicto(v) {
      if (v === "correcto") { logrado = true; ev = N.logro; } else if (!ev) probado = true;
      pinta();
    },
    pista(n) { const p = PISTAS[nivel]!; return p[Math.min(Math.max(n, 1), p.length) - 1]!; },
  };
}
