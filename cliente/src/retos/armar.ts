/** Ejercicio «armar»: protoboard; cada pieza se estira de un hueco a otro. Nivel 4: seguir un plano y no ver nada hasta probar. */
import { CABEN, comparteR, cumple, evalua, textoPartes, unidos, type EjercicioVisto, type Lectura, type Nodo, type Parte } from "../../../spike/src/engine/ejercicios";
import { bandasDe, buscador, cable, cargas, cerca, chispas, chispazo, cuerpoR, gavetero, humo, interruptor, luz, nombreColores, punto, resistencia, type Cajon, type Mesa, type Pieza, type Vista } from "./dibujo";

type Armar = Extract<EjercicioVisto, { tipo: "armar" }>;
interface Hueco { n: Nodo; x: number; y: number }
interface Puesta extends Parte { a: Hueco; b: Hueco; estado?: Lectura<Parte>["estado"] | "apagada" }

export const NIVELES = [
  { cab: "UNA LUZ · PILA 9 V", intro: "Enciende una luz. Abre un cajón, lee los colores y estira cada pieza de un hueco a otro.", logro: "¡La armaste tú! Las cargas van de + a − pasando por la resistencia y la luz." },
  { cab: "CON INTERRUPTOR · PILA 9 V", intro: "La luz debe obedecer a un interruptor: ponlo en su camino y tócalo para apagar y encender.", logro: "¡El interruptor manda! Al abrirlo se corta el camino." },
  { cab: "DOS LUCES · PILA 9 V", intro: "Arma dos luces que no dependan una de otra, cada una con su resistencia.", logro: "¡En paralelo! Cada luz tiene su camino y su resistencia." },
  { cab: "SIGUE EL PLANO · 9 V", intro: "Arma lo que dice el plano. No verás si está bien hasta pulsar «Probar».", logro: "¡Igual que el plano! Lo leíste y lo armaste." },
];
const MAX_PIEZAS = 12; // el mismo tope que acepta el árbitro

const HUECOS: Hueco[] = [];
for (let c = 0; c < 9; c++) {
  const x = 24 + 31 * c;
  HUECOS.push({ n: "+", x, y: 46 }, { n: "-", x, y: 228 });
  for (let f = 0; f < 5; f++) HUECOS.push({ n: c, x, y: 90 + 24 * f });
}
const huecoEn = (p: { x: number; y: number }) => HUECOS.find((h) => cerca(p, h.x, h.y, 13)) ?? null;

function dibujaPlano([a, b]: [number, number]) {
  const zig = (x: number) => `M${x} 22l5 -8 9 16 9 -16 9 16 9 -16 5 8`;
  return `<svg class="plano" viewBox="0 0 328 92" role="img" aria-label="Plano: pila de 9 voltios, interruptor, resistencia de ${a} ohmios, resistencia de ${b} ohmios y una luz, en serie">
  <g stroke="#14182b" stroke-width="2.5" fill="none"><path d="M30 44V22H58M82 22H100M146 22H170M216 22H250M276 22H302V74H30V54"/><path d="M18 44h24M23 54h14"/><path d="M58 22l22 -13"/><circle cx="58" cy="22" r="2.5"/><circle cx="82" cy="22" r="2.5"/><path d="${zig(100)}"/><path d="${zig(170)}"/><path d="M250 11v22l26 -11zM276 11v22M258 8l8 -7M270 11l8 -7"/></g>
  <g font-size="12" fill="#14182b" text-anchor="middle"><text x="66" y="53">9 V</text><text x="70" y="40">S1</text><text x="123" y="46">${a} Ω</text><text x="193" y="46">${b} Ω</text><text x="263" y="48">LED</text><text x="166" y="68">PLANO</text></g></svg>`;
}

export function armar(raiz: HTMLElement, ej: Armar, mesa: Mesa): Vista {
  const nivel = ej.nivel, N = NIVELES[nivel]!, delPlano = nivel === 3;
  raiz.innerHTML = `<section>
    ${delPlano ? dibujaPlano(ej.plano!) : ""}
    <svg class="escena" id="proto" viewBox="0 0 328 252" aria-label="Protoboard con pila de 9 voltios"></svg>
    <p role="status" id="dice"></p>
    <div class="gaveta" id="gav"></div>
    <button id="cambia" hidden>Quitar la luz quemada</button>
    <button id="probar" ${delPlano ? "" : "hidden"} disabled>Probar mi circuito</button>
  </section>`;
  const $ = buscador(raiz), svg = $<SVGSVGElement>("proto"), fx = chispazo();
  let partes: Puesta[] = [], sel: string | null = null, inicio: Hueco | null = null, estado = "sinLuz", logrado = false, toques = 0, camino = "", probado = false, avance = 0;
  const ocupado = (h: Hueco) => partes.some((q) => [q.a, q.b].some((u) => u.x === h.x && u.y === h.y));
  const centro = (q: Puesta): [number, number] => [(q.a.x + q.b.x) / 2, (q.a.y + q.b.y) / 2 - 22];

  function dibujaParte(q: Puesta, k: number) {
    const { a, b } = q, mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
    const pata = (d: Hueco) => `<circle cx="${d.x}" cy="${d.y}" r="4" fill="#d9d6cc" stroke="#555"/>`;
    const alambre = `<path d="M${a.x} ${a.y}L${b.x} ${b.y}" stroke="#9a9a9a" stroke-width="3"/>`;
    let cuerpo: string;
    if (q.t === "w") cuerpo = cable(`M${a.x} ${a.y}Q${mx + (b.y - a.y) * 0.18} ${my - Math.abs(b.x - a.x) * 0.18} ${b.x} ${b.y}`, a.n === "-" || b.n === "-" ? "#4a6fc4" : a.n === "+" || b.n === "+" ? "#d33a2c" : "#4fae7e");
    else if (q.t === "r") cuerpo = `${alambre}<g transform="translate(${mx} ${my}) rotate(${ang})"><rect x="-16" y="-8" width="32" height="16" rx="6" fill="url(#barro)" stroke="#6d5433"/>${resistencia(bandasDe(q.o!), 32, 16)}</g>`;
    else if (q.t === "s") cuerpo = `${alambre}<g transform="translate(${mx} ${my}) rotate(${ang})"><rect x="-17" y="-9" width="34" height="18" rx="5" fill="#3c4466" stroke="#1b2038" stroke-width="2"/><circle cx="-9" r="3.5" fill="#ddd"/><circle cx="9" r="3.5" fill="#ddd"/><path d="M-9 0${q.cerrado ? "h18" : "l14 -14"}" stroke="#ffcf5c" stroke-width="4" stroke-linecap="round"/></g>`;
    else cuerpo = `<path d="M${a.x} ${a.y}L${mx} ${my - 18}L${b.x} ${b.y}" fill="none" stroke="#9a9a9a" stroke-width="3"/><g transform="translate(${mx} ${my - 22}) scale(.72)">${luz(0, 0, q.quemada ? "quemada" : q.estado === "encendida" ? "encendida" : q.estado === "debil" ? "tenue" : "apagada")}</g><circle cx="${a.x}" cy="${a.y + 13}" r="8" fill="#b4170f" stroke="#fff"/><text x="${a.x}" y="${a.y + 18}" text-anchor="middle" font-size="14" fill="#fff">+</text>`;
    return `<g data-p="${k}" tabindex="0" role="button" aria-label="${q.t === "s" ? `Interruptor: tocar para ${q.cerrado ? "abrir" : "cerrar"}` : "Quitar pieza"}">${cuerpo}${pata(a)}${pata(b)}</g>`;
  }
  function pinta(vivo?: { x: number; y: number }) {
    const mas = unidos(partes, "+"), menos = unidos(partes, "-");
    const tinte = (n: number) => (mas.has(n) && menos.has(n) ? "#ffd93b" : mas.has(n) ? "#f3a99b" : menos.has(n) ? "#a9bdf0" : "#ddd2ae");
    svg.innerHTML = `
    <rect width="328" height="252" fill="#ece3c6"/><rect width="328" height="24" fill="#2a3152"/><text x="164" y="17" text-anchor="middle" font-size="12" fill="#f2ecdd">${N.cab}</text>
    <rect x="8" y="35" width="282" height="22" rx="5" fill="#f6d3ca"/><rect x="8" y="217" width="282" height="22" rx="5" fill="#cdd9f6"/>
    ${Array.from({ length: 9 }, (_, c) => `<rect x="${24 + 31 * c - 11}" y="77" width="22" height="122" rx="8" fill="${tinte(c)}"/>`).join("")}${HUECOS.map((h) => `<rect x="${h.x - 3.5}" y="${h.y - 3.5}" width="7" height="7" rx="1.5" fill="#4a4330"/>`).join("")}
    <rect x="298" y="92" width="26" height="92" rx="5" fill="url(#verde)" stroke="#14301c"/><text x="311" y="108" text-anchor="middle" font-size="15" fill="#fff">+</text><text x="311" y="176" text-anchor="middle" font-size="15" fill="#fff">−</text>
    ${cable("M311 92V46H284", "#d33a2c")}${cable("M311 184V228H284", "#4a6fc4")}
    <path id="hilo" d="${camino}" fill="none" stroke="none"/>
    ${partes.map(dibujaParte).join("")}
    <g id="cargas" pointer-events="none"></g>
    ${inicio ? `<circle cx="${inicio.x}" cy="${inicio.y}" r="10" fill="none" stroke="#14301c" stroke-width="3" stroke-dasharray="4 3" class="hueco"/>` : ""}
    ${vivo && inicio ? `<path d="M${inicio.x} ${inicio.y}L${vivo.x} ${vivo.y}" stroke="#14301c" stroke-width="4" stroke-linecap="round" stroke-dasharray="6 5" pointer-events="none"/>` : ""}
    <g id="fx" pointer-events="none"></g>`;
  }
  function dice(t: string, falta = false) { $("dice").textContent = t; $("dice").classList.toggle("falta", falta); }
  function revisa(extra?: string) {
    const luces = partes.filter((q) => q.t === "l"), probar = $<HTMLButtonElement>("probar");
    if (delPlano && !probado) { // en el plano nada se enciende ni se explica hasta probar
      luces.forEach((q) => { q.estado = "apagada"; });
      estado = "armando"; camino = "";
      dice(extra ?? N.intro);
      $("cambia").hidden = true; probar.disabled = !luces.length;
      return pinta();
    }
    const mide = () => (luces.length ? luces : [undefined]).map((l) => evalua(partes, l));
    let rs = mide();
    const arden = luces.filter((_, k) => rs[k]!.estado === "quema");
    if (arden.length) {
      if (!delPlano) mesa.probar(textoPartes(partes));
      for (const l of arden) { l.quemada = true; fx.salta(...centro(l)); }
      rs = mide();
    }
    luces.forEach((l, k) => { l.estado = rs[k]!.estado; });
    const quemada = luces.some((l) => l.quemada), corto = rs.some((r) => r.estado === "corto");
    const nuevo = corto ? "corto" : quemada ? "quemada" : rs.find((r) => r.estado !== "encendida")?.estado ?? "encendida";
    if (corto && estado !== "corto") { fx.salta(300, 60); if (!delPlano) mesa.probar(textoPartes(partes)); }
    estado = nuevo;
    camino = corto ? "" : rs.filter((r) => r.estado === "encendida").map((r) => `M300 46L${(r.camino ?? []).map((x) => `${(x.de as Hueco).x} ${(x.de as Hueco).y}L${(x.a as Hueco).x} ${(x.a as Hueco).y}`).join("L")}L300 228`).join("");
    const sirve = cumple(partes, nivel, ej.plano);
    if (!delPlano && !logrado && sirve && !quemada && estado === "encendida" && (nivel !== 1 || toques >= 2)) { logrado = true; mesa.probar(textoPartes(partes)); }
    const hayR = partes.some((q) => q.t === "r"), sw = partes.find((q) => q.t === "s");
    const [texto, falta]: [string, boolean] =
      extra ? [extra, false] :
      corto ? ["¡Cortocircuito! Un camino sin nada que frene une + y −. Quita lo que lo une.", false] :
      quemada ? ["¡Se quemó! Esa luz quedó con muy poca resistencia en su camino.", false] :
      !partes.length ? [N.intro, false] :
      sirve && nivel === 1 && toques < 2 ? [estado === "encendida" ? "Funciona. Toca el interruptor para apagar y volver a encender." : "Bien armado. Toca el interruptor para encender.", false] :
      logrado && sirve ? [N.logro, false] :
      delPlano ? ["No coincide con el plano. Revisa símbolos, colores y que todo vaya en un solo camino.", false] :
      !hayR && !luces.length ? ["Falta un componente: agrega una resistencia que proteja la luz.", true] :
      !luces.length ? ["Falta un componente: agrega la luz. La pata larga (+) es donde empiezas a estirar.", true] :
      !hayR ? ["Falta un componente: agrega la resistencia antes de cerrar el camino.", true] :
      estado === "puenteada" ? ["Las dos patas de una luz están unidas. Ponlas en columnas distintas.", false] :
      estado === "reves" ? ["No enciende: una luz está al revés. Tócala para quitarla y vuelve a ponerla.", false] :
      estado === "debil" ? ["Casi no brilla: esa resistencia es demasiado grande. Lee sus colores.", false] :
      sw && !sw.cerrado && estado === "abierto" ? ["El interruptor está abierto: tócalo.", false] :
      estado === "abierto" ? ["El camino está cortado. Sigue el rojo (+) y el azul (−): falta unirlos.", true] :
      nivel === 1 && !sw ? ["Enciende. Falta un componente: el interruptor, en el mismo camino.", true] :
      nivel === 1 ? ["La luz no obedece al interruptor: ponlo en su camino.", false] :
      nivel === 2 && luces.length < 2 ? ["Una encendida. Falta un componente: la segunda luz.", true] :
      nivel === 2 && comparteR(partes) ? ["Comparten una resistencia: si quitas una luz, cambia la corriente de la otra. Pon una en cada camino.", false] :
      nivel === 2 ? ["Dependen una de otra: si quitas una, la otra se apaga. Dale a cada una su camino.", false] :
      [N.intro, false];
    dice(texto, falta);
    $("cambia").hidden = !quemada; probar.disabled = logrado || !luces.length;
    pinta();
  }
  function estira(a: Hueco, b: Hueco) {
    inicio = null;
    if (!sel) return revisa("Primero abre un cajón y coge una pieza.");
    if (ocupado(a) || ocupado(b)) return revisa("En cada hueco cabe una sola pata. Usa otro de la misma columna.");
    const t = sel[0] as Parte["t"];
    if (t !== "w") { // hay pocas piezas de cada tipo: la más antigua se muda
      const mismas = partes.filter((q) => q.t === t);
      if (mismas.length >= CABEN[nivel]![t]) partes.splice(partes.indexOf(mismas[0]!), 1);
    }
    if (partes.length >= MAX_PIEZAS) return revisa("Hay demasiadas piezas: quita alguna.");
    probado = false; mesa.sonar("pieza");
    partes.push({ t, a, b, ...(t === "r" && { o: +sel.slice(1) }), cerrado: false }); revisa();
  }
  function tocaParte(k: number) {
    const q = partes[k]!; inicio = null;
    if (q.t !== "s") { partes.splice(k, 1); probado = false; }
    else { q.cerrado = !q.cerrado; if (cumple(partes, nivel, ej.plano)) toques++; } // el toque solo cuenta si el interruptor ya manda la luz
    mesa.sonar("pieza"); revisa();
  }
  $("cambia").onclick = () => { partes = partes.filter((q) => !q.quemada); probado = false; fx.apaga(); revisa(); };
  let tomado: { h: Hueco; x0: number; y0: number; parte: Element | null; movido?: boolean } | null = null;
  svg.onpointerdown = (ev) => {
    const p = punto(svg, ev), parte = (ev.target as Element).closest("[data-p]"), h = huecoEn(p);
    // arrastrar desde un hueco libre crea una pieza; tocar una pieza la usa, aunque el dedo caiga junto a un hueco
    if (h && !ocupado(h)) tomado = { h, x0: p.x, y0: p.y, parte };
    else if (parte) { ev.preventDefault(); return tocaParte(+(parte as SVGElement).dataset.p!); }
    else return;
    svg.setPointerCapture(ev.pointerId); ev.preventDefault();
  };
  svg.onpointermove = (ev) => {
    if (!tomado || !sel) return;
    const p = punto(svg, ev);
    if (cerca(p, tomado.x0, tomado.y0, 8) && !tomado.movido) return;
    tomado.movido = true; inicio = tomado.h; pinta(p);
  };
  svg.onpointerup = (ev) => {
    if (!tomado) return;
    const fin = huecoEn(punto(svg, ev)), { h, movido, parte } = tomado; tomado = null;
    if (movido) { if (fin && fin !== h) return estira(h, fin); inicio = null; return revisa(); }
    if (parte && !inicio) return tocaParte(+(parte as SVGElement).dataset.p!);
    // sin arrastrar: dos toques, uno por pata
    if (!sel) return revisa("Primero abre un cajón y coge una pieza.");
    if (inicio && inicio !== h) return estira(inicio, h);
    inicio = h; revisa("Ahora toca el otro hueco.");
  };
  svg.onpointercancel = () => { tomado = null; inicio = null; pinta(); };
  svg.onkeydown = (ev) => { const g = (ev.target as Element).closest("[data-p]"); if (ev.key === "Enter" && g) { ev.preventDefault(); tocaParte(+(g as SVGElement).dataset.p!); } };

  const res = (o: number): Pieza => ({ id: `r${o}`, nombre: "Resistencia", detalle: "lee sus colores", aria: `Resistencia ${nombreColores(o)}`, dibujo: cuerpoR(0, 0, resistencia(bandasDe(o), 46, 22)) });
  const cajones: Cajon[] = [
    { nombre: "Cables", piezas: [{ id: "w", nombre: "Cable", detalle: "une huecos", dibujo: cable("M-30 8C-10 -22 10 -22 30 8", "#4fae7e") }] },
    { nombre: "Resistencias", piezas: ej.ofrece.map(res) },
    { nombre: "Luces", piezas: [{ id: "l", nombre: "Luz LED", detalle: "tiene lado +", dibujo: `<path d="M-9 6v16M9 6v10" stroke="#9a9a9a" stroke-width="3"/><g transform="scale(.8)">${luz(0, -4, "tenue")}</g>` }] },
    ...(CABEN[nivel]!.s ? [{ nombre: "Interruptores", piezas: [{ id: "s", nombre: "Interruptor", detalle: "abre y cierra", dibujo: interruptor(0, 0, false) }] }] : []),
  ];
  const elige = (p: Pieza) => { sel = p.id; inicio = null; revisa(p.id === "l" ? "Luz: estira desde la pata larga (+) hasta la corta." : "Estírala de un hueco a otro."); };
  gavetero($("gav"), cajones, elige, (p, ev) => {
    elige(p);
    const h = huecoEn(punto(svg, ev));
    if (h && !ocupado(h)) { inicio = h; revisa("Ahora toca el hueco de la otra pata."); }
  });
  $("probar").onclick = () => {
    if (logrado) return;
    if (mesa.espera() > 0) return revisa("Espera un momento antes de probar otra vez.");
    mesa.probar(textoPartes(partes));
  };
  revisa();

  return {
    cuadro(dt, ahora) {
      $("gav").classList.toggle("frio", mesa.espera() > 0);
      avance += 100 * dt;
      $("cargas").innerHTML = camino ? cargas($("hilo"), 26, avance) : "";
      const led = partes.find((q) => q.quemada);
      $("fx").innerHTML = (led ? humo(...centro(led), ahora) : "") + (estado === "corto" ? chispas(300, 60, 8) : "") + fx.estallido(ahora);
    },
    veredicto(v) {
      if (!delPlano) return;
      probado = true;
      if (v === "correcto") { logrado = true; partes.forEach((q) => { if (q.t === "s") q.cerrado = true; }); }
      revisa();
    },
    pista(n) {
      if (n === 1) return ["Los 5 huecos de una columna están unidos. El camino es: línea + → resistencia → luz → línea −.", "El interruptor va en el mismo camino que la luz, uno detrás de otro.", "Para que no dependan una de otra, cada luz tiene su propio camino desde + hasta −, con su resistencia.", "Sigue el plano en orden: + → interruptor → resistencia → resistencia → luz → −."][nivel]!;
      return "La luz tiene lado +: estira desde la pata larga, que es la que mira hacia el +. Para los colores, abre la TABLA.";
    },
  };
}
