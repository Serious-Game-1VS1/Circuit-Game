/**
 * Pod 4 «armar» (boceto BOCETO-CARRERA-v3, pestaña «Arma en protoboard»): arrastras el cable USB de la PC al módulo, llevas interruptor,
 * resistencia (la pintas) y LED a sus casillas; el LED tiene polaridad (tócalo para girarlo) y con 2 ramas van en paralelo.
 * Piezas siempre a la vista: se arrastran a la casilla, o se tocan y luego se toca la casilla.
 * La lógica pura vive en protoboard.ts; el árbitro juzga la jugada `m:<partes>[:u]` con la misma física.
 */
import type { EjercicioVisto } from "../../../spike/src/engine/ejercicios";
import { estadoLed } from "../../../spike/src/engine/fisica";
import { bandeja, buscador, cable, cargas, chispazo, coma, cuerpoR, estirar, humo, ohmios, resistencia, type Pieza, type Mesa, type Vista } from "./dibujo";
import { abrirPintor } from "./pintor";
import { diagnostico, faltan, FORMA, jugada, lee, tableroVacio, type Casilla, type Tipo } from "./protoboard";
import { montarUsb, type Usb } from "./usb";

type Armar = Extract<EjercicioVisto, { tipo: "armar" }>;

const TEXTOS = [
  { arma: "Arrastra cada pieza a su casilla.", logro: "¡Encendió! La resistencia protege al LED." },
  { arma: "Arrastra cada pieza a su casilla.", logro: "¡El interruptor manda la luz!" },
  { arma: "Dos caminos: cada LED con su resistencia.", logro: "¡En paralelo! Cada LED tiene su camino." },
];
const POLO = "El LED solo conduce con su + arriba.";
const TABLA = "Abre TABLA: cifra, cifra y ceros.";
const OHM = "R = (5 V − 2 V) ÷ corriente (10–20 mA).";
const PISTAS = [
  ["Sin USB y camino completo no hay corriente.", POLO, OHM, TABLA],
  ["Sin USB, o con el interruptor abierto, nada.", POLO, OHM, TABLA],
  ["Son dos caminos: cada uno con resistencia y LED.", POLO, OHM, TABLA],
];

// ------------------------------------------------------------------ geometría: viewBox 300×H en vertical (+ arriba, − abajo); H sigue al alto disponible
const W = 300, PC = { x: 132, y: 80 }, PUERTO = { x: 50, y: 126 }, RAIL = 130, IZQ = 14, SW = 112, ARRIBA = 150;
const columnas = (n: number) => (n === 2 ? [90, 218] : [160]);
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
  const nivel = Math.min(Math.max(ej.nivel, 0), 2), N = TEXTOS[nivel]!, forma = FORMA[nivel]!, xs = columnas(forma.length);
  raiz.innerHTML = `<section class="armar">
    <svg class="escena" id="proto" aria-label="Protoboard con la PC, el módulo USB y las casillas del circuito"><g id="tab"></g><g id="cargas" pointer-events="none"></g><g id="fx" pointer-events="none"></g></svg>
    <div class="fila"><p role="status" id="dice"></p><button id="probar" disabled>PROBAR</button></div>
    <div class="gaveta" id="gav"></div>
  </section>`;
  const $ = buscador(raiz), svg = $<SVGSVGElement>("proto"), fx = chispazo();
  const t = tableroVacio(nivel);
  let conectado = false, ev = "", probado = false, logrado = false, entregados = 0, tu = 0, avance = 0, ultimaEspera = -1;
  let H = 420, tray: ReturnType<typeof bandeja> | undefined;
  const limites = { x0: 10, y0: 40, x1: W - 10, y1: H - 10 };

  const casilla = (b: number, k: number) => t[b]![k]!;
  const paso = (b: number) => (H - 24 - ARRIBA) / forma[b]!.length;
  const centro = (b: number, k: number): [number, number] => [xs[b]!, ARRIBA + paso(b) * (k + 0.5)];
  const alto = (b: number) => Math.min(84, paso(b) - 10);

  // ---------------------------------------------------------------- dibujo de la tabla (se repinta al cambiar algo)
  function dibujaCasilla(b: number, k: number, tipo: Tipo, luz?: { mA: number }) {
    const c = casilla(b, k), [cx, cy] = centro(b, k), h = alto(b), x = cx - SW / 2, y = cy - h / 2;
    const ok = !!c.p, caption = c.p === "r" ? ohmios(c.ohm ?? 0) : c.p === "s" ? (c.cerrado ? "CERRADO" : "ABIERTO") : c.p === "w" ? "CABLE" : c.p === "l" ? (c.quemada ? "QUEMADO" : luz ? `${coma(luz.mA, luz.mA < 10 ? 1 : 0)} mA` : "LED") : "";
    /** Patas desde los bordes de la casilla hasta la pieza (`g` = media pieza). */
    const patas = (g: number) => cable(`M${cx} ${y}V${cy - g}M${cx} ${cy + g}V${y + h}`, "#b9bcc6");
    const girada = (s: string) => `<g transform="rotate(90 ${cx} ${cy})">${s}</g>`;
    const lado = Math.min(48, h - 8), imagen = (src: string) => `<image href="${src}" x="${cx - lado / 2}" y="${cy - lado / 2}" width="${lado}" height="${lado}"/>`;
    let dentro = "";
    if (c.p === "r") { const s = Math.min(2.6, (h - 6) / 24); dentro = patas(11 * s) + girada(resPix(c.bandas, cx, cy, s)); }
    else if (c.p === "s") dentro = patas(lado / 2 - 4) + girada(c.cerrado ? imagen(SW_CERRADO) : pix(ABIERTO, cx, cy, lado / 14));
    else if (c.p === "w") dentro = cable(`M${cx} ${y}Q${cx - 30} ${cy} ${cx} ${y + h}`, "#4fae7e");
    else if (c.p === "l") {
      const est = luz ? estadoLed(luz.mA, c.quemada) : c.quemada ? "quemado" : "apagado";
      dentro = `${patas(lado / 2 - 4)}${imagen(ledSrc(est))}${T(cx - 36, cy + (c.inv ? h / 4 : -h / 4) + 5, "+", "#c01818", 18)}${T(cx - 36, cy + (c.inv ? -h / 4 : h / 4) + 5, "−", "#1c3fa0", 18)}`;
    } else dentro = T(cx, cy + 5, tipo === "s" ? "INTERR.?" : tipo === "r" ? "R = ?" : "LED ?", "#ff8a8a", 16);
    return `<rect x="${x}" y="${y}" width="${SW}" height="${h}" fill="${ok ? "#d9d2bd" : "#3a1418cc"}"/>${dentro}${ok ? T(cx + 36, cy + 4, caption, "#3a2c10", 10) : ""}<rect data-s="${b},${k}" x="${x}" y="${y}" width="${SW}" height="${h}" fill="#0000" stroke="${ok ? "#3ddc84" : "#ff4040"}" stroke-width="3" stroke-dasharray="${ok ? 0 : 6}" tabindex="0" role="button" aria-label="Casilla de ${NOMBRE_TIPO[tipo]}: ${ok ? caption : "vacía"}"/>`;
  }
  function pinta() {
    const { luces } = lee(t, conectado), retorno = H - 14, ultima = xs[xs.length - 1]!;
    let k0 = 0; // las lecturas van en el orden de los LED del tablero
    const ramas = forma.map((rama, b) => {
      const x = xs[b]!, fin = centro(b, rama.length - 1)[1];
      return `${cable(`M${x} ${RAIL}V${fin}`, "#f2c21b")}${cable(`M${x} ${fin}V${retorno}`, "#4a6fc4")}${rama.map((tipo, k) => dibujaCasilla(b, k, tipo, tipo === "l" && casilla(b, k).p === "l" ? luces[k0++] : undefined)).join("")}`;
    }).join("");
    const polos = forma.map((rama, b) => { const [x, y] = centro(b, rama.indexOf("l")), d = alto(b) / 4; return T(x + SW / 2 + 9, y - d + 5, "+", "#a01818", 16) + T(x + SW / 2 + 9, y + d + 5, "−", "#1c3fa0", 16); }).join("");
    $("tab").innerHTML = `
    <rect x="4" y="108" width="${W - 8}" height="${H - 112}" fill="#d9d2bd"/><rect x="4" y="108" width="${W - 8}" height="${H - 112}" fill="url(#hoyos)" opacity=".5" stroke="#111" stroke-width="4"/>
    ${cable(`M${PUERTO.x + 22} ${RAIL}H${ultima}`, "#d33a2c")}
    ${cable(`M${ultima} ${retorno}H${IZQ}V140H${PUERTO.x - 22}`, "#4a6fc4")}
    ${ramas}${polos}
    ${T(88, 124, "+", "#a01818", 14)}${T(92, 147, "5 V", "#3a2c10", 12)}
    ${conectado ? T(222, 40, "USB ✓ 5 V", "#6fe0a0", 15) : ""}
    ${xs.map((x, b) => `<path id="hilo${b}" d="M${PUERTO.x + 22} ${RAIL}H${x}V${retorno}H${IZQ}V140H${PUERTO.x - 22}" fill="none" stroke="none"/>`).join("")}`;
    const quemadas = t.flat().some((c) => c.quemada), hay = t.flat().some((c) => c.p);
    $<HTMLButtonElement>("probar").disabled = logrado || !hay || quemadas || mesa.espera() > 0;
    dice();
  }
  function dice() {
    $("dice").textContent = ev || (probado && !logrado ? diagnostico(t, conectado, nivel) : tray?.elegida() ? "Ahora toca una casilla." : !conectado ? "Arrastra el cable USB al módulo." : faltan(t) ? N.arma : "Pulsa PROBAR.");
  }
  /** Cualquier cambio del jugador borra el aviso anterior. */
  const cambio = () => { ev = ""; probado = false; pinta(); };
  // ---------------------------------------------------------------- piezas
  const usb: Usb = montarUsb(svg, {
    puerto: PUERTO, pc: PC, suelto: { x: 214, y: 104 }, limites,
    alConectar: () => { conectado = true; mesa.sonar("pieza"); cambio(); },
    alDesconectar: () => { conectado = false; cambio(); },
  });

  function ponePintada(b: number, k: number) {
    abrirPintor(raiz, {
      texto: "5 V, el LED toma 2 V y pide 10–20 mA. ¿Ohmios?",
      alPoner: (ohm, bandas) => { t[b]![k] = { p: "r", ohm, bandas }; mesa.sonar("pieza"); cambio(); },
    });
  }
  /** Lleva una pieza de la bandeja a la casilla (b, k). */
  function pone(id: Tipo | "w", [b, k]: [number, number]) {
    if (logrado) return;
    const tipo = forma[b]![k]!;
    if (id !== "w" && id !== tipo) { mesa.sonar("rechazo"); ev = `Ahí va ${tipo === "r" ? "una" : "un"} ${NOMBRE_TIPO[tipo]}.`; return pinta(); }
    if (id === "r") return ponePintada(b, k);
    t[b]![k] = id === "w" ? { p: "w" } : id === "s" ? { p: "s", cerrado: false } : { p: "l", inv: !!ej.ledAlReves && entregados === 0 };
    if (id === "l") entregados++;
    mesa.sonar("pieza"); cambio();
  }
  function toca(b: number, k: number) {
    if (logrado) return;
    const id = tray?.elegida()?.id as Tipo | "w" | undefined;
    if (id) { tray!.limpiar(); ev = ""; probado = false; pone(id, [b, k]); return dice(); }
    const c = casilla(b, k);
    if (!c.p) { ev = "Primero toca o arrastra una pieza."; return pinta(); }
    if (c.p === "s") c.cerrado = !c.cerrado;
    else if (c.p === "l") { if (c.quemada) t[b]![k] = {}; else c.inv = !c.inv; }
    else if (c.p === "w") t[b]![k] = {};
    else return ponePintada(b, k);
    mesa.sonar("pieza"); cambio();
  }
  const dehueco = (el: Element | null | undefined): [number, number] | undefined => { const d = (el?.closest("[data-s]") as SVGElement | null)?.dataset.s; return d ? (d.split(",").map(Number) as [number, number]) : undefined; };
  svg.addEventListener("click", (e) => { const s = dehueco(e.target as Element); if (s) toca(...s); });
  svg.addEventListener("keydown", (e) => { if (e.key !== "Enter" && e.key !== " ") return; const s = dehueco(e.target as Element); if (s) { e.preventDefault(); toca(...s); } });

  const sprite = (src: string) => `<image href="${src}" x="-22" y="-23" width="44" height="44"/>`;
  const piezas: Pieza[] = [
    { id: "r", nombre: "Resistencia", detalle: "", aria: "Resistencia sin color, la pintas tú", dibujo: cuerpoR(0, 0, resistencia([null, null, null], 46, 22)) },
    { id: "l", nombre: "LED", detalle: "", aria: "LED, tiene lado +", dibujo: sprite(ledSrc("apagado")) },
    ...(forma.some((r) => r.includes("s")) ? [{ id: "s", nombre: "Interruptor", detalle: "", dibujo: sprite(SW_CERRADO) }] : []),
    { id: "w", nombre: "Cable", detalle: "", dibujo: cable("M-30 8C-10 -22 10 -22 30 8", "#4fae7e") },
  ];
  tray = bandeja($("gav"), piezas, () => { if (logrado) return tray!.limpiar(); ev = ""; probado = false; dice(); }, (p, sitio) => {
    if (sitio) pone(p.id as Tipo | "w", sitio.split(",").map(Number) as [number, number]); else dice();
  });
  $("probar").onclick = () => {
    if (logrado || mesa.espera() > 0) return;
    ev = ""; mesa.probar(jugada(t, conectado));
  };
  estirar(svg, W, 360, 520, (h) => {
    H = h; limites.y1 = H - 10;
    usb.poner(conectado); // el área táctil del enchufe depende de la escala
    pinta();
  });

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
              ev = "¡LED quemado! Demasiada corriente: revisa la resistencia.";
            }
          } else l.casilla.calor = 0;
        }
        if (conectado && corto) { // la PC corta el USB ante un cortocircuito
          tu += dt;
          if (tu > 0.4) { mesa.probar(jugada(t, true)); conectado = false; usb.poner(false); tu = 0; cambiado = true; fx.salta(PUERTO.x, PUERTO.y); ev = "Cortocircuito: la PC cortó el USB."; }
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
