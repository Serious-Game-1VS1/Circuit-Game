/** Ejercicio «empuje»: fuente sin voltímetro (perilla) y multímetro como el de verdad. Nivel 3: elegir el fusible según el consumo medido. */
import { FUSIBLES, mA, zonaLuz, type EjercicioVisto } from "../../../spike/src/engine/ejercicios";
import { bandasDe, buscador, cable, cargas, cerca, chispas, chispazo, COLORES, coma, gavetero, humo, luz, punto, tornillo, voltios, type Mesa, type Vista } from "./dibujo";

type Sitio = "menos" | "mas" | "A" | "B" | "J2" | "J1";
type Sonda = "roja" | "negra";
export interface Banco { v: number; puente: boolean; quemada: boolean; fusible: boolean; modo: "V" | "mA"; roja: Sitio | null; negra: Sitio | null; r: number }

const R_FIJA = 470, VMAX = 20;
// Puntos con el mismo nodo están unidos: P (+), B (entre luz y resistencia), J (antes del puente), N (−).
const NODO: Record<Sitio, "P" | "B" | "J" | "N"> = { mas: "P", A: "P", B: "B", J1: "J", J2: "N", menos: "N" };
const SITIOS: Record<Sitio, [number, number]> = { menos: [140, 128], mas: [178, 128], A: [290, 250], B: [290, 330], J2: [40, 258], J1: [40, 312] };
const REPOSO: Record<Sonda, [number, number]> = { negra: [248, 197], roja: [296, 197] };

/** Multímetro sobre el circuito de la fuente: lectura (null sin las dos puntas, "FUSE" con su fusible fundido) y corriente de la luz. */
export function medirBanco(s: Banco) {
  const r = s.roja ? NODO[s.roja] : undefined, n = s.negra ? NODO[s.negra] : undefined, puestas = !!(r && n), R = s.r || R_FIJA;
  const hilo = puestas && s.modo === "mA" && !s.fusible ? [r, n].sort().join("") : ""; // en mA el aparato es un cable
  const cerrado = s.puente || hilo === "JN";
  const corto = s.v > 0 && (hilo === "NP" || (hilo === "JP" && s.puente));
  const sinFreno = !s.quemada && s.v >= 2.5 && (hilo === "BN" || (hilo === "BJ" && s.puente));
  const sinLuz = hilo === "BP" && s.puente;
  const i = s.quemada || !cerrado || sinLuz ? 0 : mA(s.v, R);
  let lectura: number | "FUSE" | null = null;
  if (puestas && s.modo === "V") {
    const flota = s.quemada ? 0 : s.v;
    const pot = { P: s.v, N: 0, J: cerrado ? 0 : flota, B: !cerrado ? flota : s.quemada ? 0 : s.v - Math.min(s.v, 2) };
    lectura = pot[r!] - pot[n!];
  } else if (puestas) {
    lectura = s.fusible ? "FUSE" : hilo === "JN" && !s.puente ? (r === "J" ? i : -i) : sinLuz ? (r === "P" ? 1 : -1) * (s.v / R) * 1000 : 0;
  }
  const salida = sinLuz ? (s.v / R) * 1000 : i; // lo que entrega la fuente, pase o no por la luz
  return { lectura, i, salida, hilo, cerrado, corto, sinFreno };
}

type Empuje = Extract<EjercicioVisto, { tipo: "empuje" }>;
export function empuje(raiz: HTMLElement, ej: Empuje, mesa: Mesa): Vista {
  const metas = ej.nivel === 0
    ? ["Multímetro en V: lleva sus puntas a los bornes (tornillos + y −) de la fuente.", `La fuente no dice los voltios. Gira hasta que el multímetro marque ${ej.v} V.`, "Ahora mide solo la luz: pon las puntas en sus dos lados.", `Corriente a ${ej.v} V: aparta las puntas, quita el puente, elige mA y ponlas en el hueco.`, "¡Listo!"]
    : ej.nivel === 1 ? [`Resistencia de ${ej.r} Ω y fuente en 0 V. Mide en serie y deja la luz entre ${ej.min} y ${ej.max} mA.`, "¡Justo! Otra resistencia pide otro voltaje."]
    : [`Falta el fusible. Mide el consumo a ${ej.v} V y pon uno que aguante entre 1,25 y 2 veces eso.`, "¡Protegido! Aguanta el consumo normal y se funde si hay un corto."];
  const fin = metas.length - 1;
  raiz.innerHTML = `<section>
    <p class="caja meta" id="meta"></p>
    <svg class="escena" id="banco" viewBox="0 0 328 368" aria-label="Fuente con perilla, multímetro y circuito con una luz"></svg>
    <p role="status" id="dice"></p>
    <div class="gaveta chica" id="gav" ${ej.nivel === 2 ? "" : "hidden"}></div>
    <button id="repone" hidden></button>
  </section>`;
  const $ = buscador(raiz), svg = $<SVGSVGElement>("banco"), fx = chispazo();
  const s: Banco = { v: 0, puente: true, quemada: false, fusible: false, modo: "V", roja: null, negra: null, r: ej.r };
  let paso = 0, calor = 0, consumo: number | null = null, avance = 0, girando = false, chispazoPor = "";
  const dice = (t: string) => { $("dice").textContent = t; };

  function pinta(arrastre?: { id: Sonda; x: number; y: number }) {
    const m = medirBanco(s), ang = (s.v / VMAX) * 300 - 150;
    const pantalla = m.lectura === null ? "- - -" : m.lectura === "FUSE" ? "FUSE" : coma(m.lectura, s.modo === "V" ? 2 : 1);
    const estado = s.quemada ? "quemada" : m.i >= 10 ? "encendida" : m.i > 0.3 ? "tenue" : "apagada";
    const punta = (id: Sonda, color: string) => {
      const [x, y] = arrastre && arrastre.id === id ? [arrastre.x, arrastre.y] : s[id] ? SITIOS[s[id]!] : REPOSO[id];
      const jx = id === "negra" ? 250 : 288;
      return `<path d="M${jx} 162C${jx} 200 ${x} ${y + 55} ${x} ${y}" fill="none" stroke="${color}" stroke-width="3.5" stroke-linecap="round" pointer-events="none"/><circle cx="${x}" cy="${y}" r="12" fill="${color}" stroke="#fff" stroke-width="2" data-id="${id}" tabindex="0" role="button" aria-label="Punta ${id} del multímetro"/><circle cx="${x}" cy="${y}" r="3" fill="#ddd" pointer-events="none"/>`;
    };
    svg.innerHTML = `
    <path id="hilo" d="M178 140V230H290V340H40V230H140V140" fill="none" stroke="#27405c" stroke-width="15" stroke-linejoin="round"/>
    ${s.puente ? "" : `<rect x="31" y="259" width="18" height="52" fill="#0e1120"/>`}
    <g id="cargas" pointer-events="none"></g>
    <rect x="130" y="329" width="76" height="22" rx="8" fill="url(#barro)" stroke="#6d5433"/>${[...bandasDe(s.r).map((c, k) => [COLORES[c]![1], 146 + 10 * k] as const), ["#d4a017", 188] as const].map(([c, x]) => `<rect x="${x}" y="329" width="5" height="22" fill="${c}"/>`).join("")}<text x="168" y="364" text-anchor="middle" font-size="11" fill="#a6aec9">RESISTENCIA ${s.r} Ω</text>
    ${luz(290, 288, estado)}
    ${Object.values(SITIOS).slice(2).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="#d9d6cc" stroke="#555" stroke-width="2"/>`).join("")}
    <g transform="${s.puente ? "" : "translate(46 0)"}">${cable("M40 266V304", "#e8794f")}</g>
    <rect x="24" y="270" width="76" height="30" fill="transparent" data-id="puente" tabindex="0" role="button" aria-label="${s.puente ? "Quitar el puente" : "Poner el puente"}"/>
    <text x="${s.puente ? 52 : 96}" y="289" font-size="11" fill="#e8794f" pointer-events="none">PUENTE</text>
    <rect x="6" y="6" width="202" height="168" rx="9" fill="url(#metal)" stroke="#6f6b60" stroke-width="2"/><rect x="7" y="7" width="200" height="22" rx="8" fill="#2a3152"/><text x="107" y="22" text-anchor="middle" font-size="12" fill="#f2ecdd">FUENTE DC</text>${tornillo(17, 18)}${tornillo(197, 18)}
    <rect x="16" y="36" width="130" height="38" rx="5" fill="#180b0b" stroke="#555"/><text x="138" y="64" text-anchor="end" font-size="26" fill="#ff5a4a">${ej.nivel === 2 ? "- - -" : coma(m.salida / 1000, 3)} A</text><circle cx="171" cy="52" r="7" fill="${s.v ? "#4ee06a" : "#3a5a40"}"/><text x="171" y="73" text-anchor="middle" font-size="9" fill="#222">SALIDA</text>
    ${Array.from({ length: 11 }, (_, k) => `<path d="M60 83v7" stroke="${k > 7 ? "#c0392b" : "#555"}" stroke-width="3" transform="rotate(${k * 30 - 150} 60 125)"/>`).join("")}
    <circle cx="60" cy="125" r="31" fill="#3a3f52" stroke="#1b1e2b" stroke-width="3" data-id="perilla" tabindex="0" role="slider" aria-label="Perilla de voltaje" aria-valuemin="0" aria-valuemax="${VMAX}" aria-valuenow="${s.v}"/>
    <g pointer-events="none" transform="rotate(${ang} 60 125)"><circle cx="60" cy="125" r="22" fill="#4c5268"/><path d="M60 122V98" stroke="#ffcf5c" stroke-width="6" stroke-linecap="round"/></g>
    <text x="60" y="170" text-anchor="middle" font-size="10" fill="#222">VOLTAJE: GIRA</text>
    <circle cx="140" cy="128" r="12" fill="#222" stroke="#777" stroke-width="3"/><circle cx="178" cy="128" r="12" fill="#c0392b" stroke="#777" stroke-width="3"/><text x="140" y="108" text-anchor="middle" font-size="18" fill="#222">−</text><text x="178" y="108" text-anchor="middle" font-size="18" fill="#222">+</text>
    <rect x="214" y="6" width="108" height="168" rx="14" fill="#e9b72a" stroke="#8a6a0f" stroke-width="2"/><rect x="220" y="12" width="96" height="156" rx="9" fill="#2b2e38"/>
    <rect x="226" y="18" width="84" height="44" rx="4" fill="#c3d6a2"/><text x="231" y="31" font-size="10" fill="#223">DC ${s.modo}</text><text x="305" y="55" text-anchor="end" font-size="23" fill="#18210f">${pantalla}</text>
    <circle cx="268" cy="106" r="22" fill="#14161d" stroke="#777" stroke-width="2"/><path d="M268 106V87" stroke="#fff" stroke-width="6" stroke-linecap="round" transform="rotate(${s.modo === "V" ? -50 : 50} 268 106)"/>
    <text x="237" y="86" text-anchor="middle" font-size="15" fill="${s.modo === "V" ? "#ffcf5c" : "#9aa"}">V</text><text x="298" y="86" text-anchor="middle" font-size="15" fill="${s.modo === "mA" ? "#ffcf5c" : "#9aa"}">mA</text>
    <rect x="222" y="68" width="92" height="64" fill="transparent" data-id="dial" tabindex="0" role="button" aria-label="Selector del multímetro: ahora ${s.modo}. Toca para cambiar"/>
    <circle cx="250" cy="154" r="7" fill="#111" stroke="#888" stroke-width="2"/><circle cx="288" cy="154" r="7" fill="#b3241a" stroke="#888" stroke-width="2"/><text x="250" y="142" text-anchor="middle" font-size="9" fill="#ccc">COM</text><text x="288" y="142" text-anchor="middle" font-size="9" fill="#ccc">V mA</text>
    ${punta("negra", "#23252e")}${punta("roja", "#d33a2c")}
    <g id="fx" pointer-events="none"></g>`;
  }

  /** Avanza de paso; al llegar al último manda la jugada. */
  function avanza(n: number, jugada: string) { paso = n; if (paso === fin) mesa.probar(jugada); }
  function revisa() {
    let m = medirBanco(s);
    if (!s.fusible && (m.corto || m.sinFreno)) {
      s.fusible = true;
      chispazoPor = m.sinFreno ? "saltaste la resistencia y la luz se quemó" : "uniste el + con el − (un corto)";
      if (m.sinFreno) { s.quemada = true; fx.salta(290, 284); } else fx.salta(159, 128);
      mesa.probar("corto");
      m = medirBanco(s);
    }
    const r = s.roja ? NODO[s.roja] : undefined, n = s.negra ? NODO[s.negra] : undefined;
    const enFuente = s.modo === "V" && r === "P" && n === "N", enSerie = m.hilo === "JN" && !s.puente && m.i > 0;
    if (paso < fin && !girando && tomado?.id !== "perilla") { // se juzga al soltar la perilla o la flecha: pasar por el valor no cuenta
      if (ej.nivel === 0) {
        if (paso === 0 && enFuente) paso = 1;
        if (paso === 1 && enFuente && s.v === ej.v) paso = 2;
        if (paso === 2 && s.modo === "V" && !s.quemada && s.v >= 2 && ((r === "P" && n === "B") || (r === "B" && n === "P"))) paso = 3;
        if (paso === 3 && enSerie && s.v === ej.v) avanza(4, `v:${ej.v}`);
      } else if (enSerie) {
        if (ej.nivel === 1 && m.i >= ej.min! && m.i <= ej.max!) avanza(1, `v:${s.v}`);
        if (ej.nivel === 2 && s.v === ej.v) consumo = m.i;
      }
    }
    const repone = $<HTMLButtonElement>("repone"), roto = s.quemada || s.fusible;
    repone.hidden = !roto; repone.textContent = s.quemada ? "Poner luz nueva" : "Cambiar el fusible";
    $("meta").textContent = metas[paso]!;
    dice(
      s.fusible ? `¡Chispazo! En mA el multímetro es un cable: ${chispazoPor}. Antes de mover las puntas, vuelve a V.` :
      s.quemada ? "¡Se quemó! Demasiado voltaje empuja demasiada corriente." :
      typeof m.lectura === "number" && m.lectura < -0.001 ? "Sale negativo: las puntas están cambiadas." :
      s.modo === "mA" && r && n && !(m.hilo === "JN" && !s.puente) ? (m.hilo === "JN" ? "El puente sigue puesto: la corriente pasa por él. Quítalo." : "En mA las cargas deben pasar por dentro: usa el hueco del puente.") :
      !m.cerrado ? "Sin el puente el camino está abierto: no pasan cargas." :
      m.i > 30 ? "¡Se está quemando! ¡Baja la perilla!" : m.i > 20 ? "Cuidado: pasa de 20 mA, la luz se calienta y se gasta." :
      ej.nivel === 0 && paso === 3 && s.modo === "V" && (r === "B" || n === "B") ? "La luz se queda con unos 2 V de los de la fuente." :
      ej.nivel === 0 && paso === 3 && enSerie ? `Estás midiendo a otro voltaje: la fuente tiene que quedar en ${ej.v} V.` :
      s.v <= 2 ? "Con tan poco empuje no pasan cargas." : zonaLuz(m.i) === "poca" ? "Pasan pocas cargas: la luz brilla poco." : "Más empuje: más cargas por segundo y más luz.");
    pinta();
  }

  function ponFusible(f: number) {
    if (paso) return;
    if (mesa.espera() > 0) return dice("Espera un momento antes de poner otro fusible.");
    if (consumo === null) return dice("Primero mide cuánto consume: fuente en el voltaje pedido, sin puente y multímetro en mA.");
    mesa.sonar("pieza"); mesa.probar(`f:${f}`);
  }
  if (ej.nivel === 2) {
    const item = (f: number) => ({ id: String(f), nombre: `${f} mA`, detalle: "fusible", dibujo: `<path d="M-34 0h68" stroke="#9a9a9a" stroke-width="3"/><rect x="-22" y="-10" width="44" height="20" rx="4" fill="#e9e4d4" stroke="#777"/><text y="6" text-anchor="middle" font-size="15" fill="#222">${f}</text>` });
    gavetero($("gav"), ([["Pequeños", 0], ["Medianos", 2], ["Grandes", 4]] as const).map(([nombre, k]) => ({ nombre, piezas: FUSIBLES.slice(k, k + 2).map(item) })),
      (q) => ponFusible(+q.id), (q, ev) => { if (ev.clientY < svg.getBoundingClientRect().bottom) ponFusible(+q.id); });
  }

  const gira = (v: number) => Math.max(0, Math.min(VMAX, Math.round(v * 2) / 2));
  function accion(id: string | undefined) {
    if (id === "dial") s.modo = s.modo === "V" ? "mA" : "V";
    else if (id === "puente") s.puente = !s.puente;
    else return false;
    mesa.sonar("pieza"); revisa(); svg.querySelector<SVGElement>(`[data-id=${id}]`)?.focus({ preventScroll: true }); return true;
  }
  let tomado: { id: Sonda; x: number; y: number } | { id: "perilla"; a: number; v: number } | null = null;
  const angulo = (p: DOMPoint) => (Math.atan2(p.x - 60, 125 - p.y) * 180) / Math.PI;
  svg.onpointerdown = (ev) => {
    girando = false; // si la flecha se soltó con el foco fuera, no dejar el juicio bloqueado
    const p = punto(svg, ev), id = (ev.target as SVGElement).dataset.id;
    if (id === "dial" || id === "puente") { ev.preventDefault(); accion(id); return; }
    if (id === "roja" || id === "negra") tomado = { id, x: p.x, y: p.y };
    else if (cerca(p, 60, 125, 50)) tomado = { id: "perilla", a: angulo(p), v: s.v };
    else return;
    svg.setPointerCapture(ev.pointerId); ev.preventDefault();
  };
  svg.onpointermove = (ev) => {
    if (!tomado) return;
    const p = punto(svg, ev);
    if (tomado.id === "perilla") {
      const a = angulo(p), d = ((a - tomado.a + 540) % 360) - 180; tomado.a = a;
      tomado.v = Math.max(0, Math.min(VMAX, tomado.v + (d / 300) * VMAX));
      if (gira(tomado.v) !== s.v) { s.v = gira(tomado.v); revisa(); }
    } else { tomado.x = p.x; tomado.y = p.y; pinta(tomado); }
  };
  svg.onpointerup = svg.onpointercancel = (ev) => {
    if (!tomado) return;
    const p = punto(svg, ev), id = tomado.id;
    if (id !== "perilla") {
      const donde = (Object.keys(SITIOS) as Sitio[]).find((k) => cerca(p, ...SITIOS[k], 21)) ?? null, otra: Sonda = id === "roja" ? "negra" : "roja";
      s[id] = donde; if (donde && s[otra] === donde) s[otra] = null;
    }
    tomado = null; revisa(); svg.querySelector<SVGElement>(`[data-id=${id}]`)?.focus({ preventScroll: true });
  };
  svg.onkeydown = (ev) => {
    const id = (ev.target as SVGElement).dataset.id, d = ({ ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 } as Record<string, number>)[ev.key];
    if (id === "perilla" && d) { girando = true; s.v = gira(s.v + d * 0.5); }
    else if (ev.key === "Enter" && accion(id)) return ev.preventDefault();
    else if ((id === "roja" || id === "negra") && ev.key === "Enter") { const k = [null, ...(Object.keys(SITIOS) as Sitio[])]; s[id] = k[(k.indexOf(s[id]) + 1) % k.length]!; }
    else return;
    ev.preventDefault(); revisa(); svg.querySelector<SVGElement>(`[data-id=${id}]`)?.focus({ preventScroll: true });
  };
  svg.onkeyup = () => { if (!girando) return; girando = false; revisa(); svg.querySelector<SVGElement>("[data-id=perilla]")?.focus({ preventScroll: true }); };
  $("repone").onclick = () => { if (s.quemada) { s.quemada = false; s.v = 0; s.puente = true; } s.fusible = false; s.modo = "V"; s.roja = s.negra = null; calor = 0; fx.apaga(); revisa(); };
  revisa();

  return {
    cuadro(dt, ahora) {
      $("gav").classList.toggle("frio", mesa.espera() > 0);
      const i = medirBanco(s).i;
      calor = i > 30 ? calor + dt : 0;
      if (calor > 0.7) { s.quemada = true; calor = 0; fx.salta(290, 284); mesa.probar(`v:${s.v}`); revisa(); }
      avance += Math.min(i * 9, 420) * dt;
      $("cargas").innerHTML = cargas($("hilo"), 28, avance);
      $("fx").innerHTML = (s.quemada ? humo(290, 288, ahora) : i > 30 ? chispas(290, 284, 12) : i > 20 ? chispas(290, 284, 4) : "") + fx.estallido(ahora);
    },
    veredicto(v, jugada) {
      if (ej.nivel !== 2 || !jugada.startsWith("f:")) return;
      if (v === "correcto") { paso = 1; return revisa(); }
      if (v === "poco") { fx.salta(159, 128); dice(Number(jugada.slice(2)) < mA(ej.v!, ej.r) ? "Se fundió enseguida: aguanta menos que el consumo." : "Muy justo: se fundiría con cualquier subida. Hace falta 1,25 veces el consumo o más."); }
      else dice("No protege: dejaría pasar demasiado antes de fundirse.");
    },
    pista(n) {
      if (ej.nivel === 2) return n === 1 ? `Primero mide cuánto consume: ${voltios(ej.v!)} V, sin el puente y el multímetro en mA.` : "El fusible justo es el más pequeño que aguanta 1,25 veces el consumo medido.";
      if (ej.nivel === 1) return n === 1 ? "Quita el puente, elige mA y pon una punta a cada lado del hueco: las cargas pasan por dentro del aparato." : `Corriente ≈ (voltios − 2) ÷ ${ej.r} Ω × 1000 mA. Sube la perilla de a poco.`;
      return ["En V, la punta roja va en el + y la negra en el − de lo que quieres medir.", "Gira la perilla arrastrando en círculo hasta que la pantalla marque el voltaje pedido.", "Para la luz sola: una punta en cada uno de los dos puntos que la rodean.", "En corriente, el multímetro reemplaza al puente. En orden: aparta las puntas, quita el puente, pon mA y llévalas a sus dos puntos.", "¡Ya está!"][paso]!;
    },
  };
}
