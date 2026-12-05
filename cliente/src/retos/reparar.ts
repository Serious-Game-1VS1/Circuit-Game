/** Ejercicio «reparar»: la placa antigua de ranuras. La resistencia llega sin color y se pinta en su propia pantalla; al final falta un interruptor. */
import { mA, reparaBien, type EjercicioVisto } from "../../../spike/src/engine/ejercicios";
import { buscador, cable, cargas, cerca, chispazo, creaTabla, cuerpoR, dibujaResis, franjas, gavetero, humo, interruptor, luz, pila, pintaFranja, punto, resistencia, tornillo, valor, voltios, type Bandas, type Mesa, type Pieza, type Vista } from "./dibujo";

type Reparar = Extract<EjercicioVisto, { tipo: "reparar" }>;
/** r = resistencia pintada, s = interruptor, c = capacitor. */
type En = "r" | "s" | "c" | null;
type Ranura = "r1" | "r2";
export interface Placa { cable: boolean; r1: En; r2: En; cerrado: boolean; ohm: number }
const CUENTA = " Pista: ohmios = voltios que sobran ÷ amperios (10 mA = 0,01 A).";

export function circuito(s: Placa, v: number) {
  if (!s.cable || !s.r1) return "apagada";
  if (s.r1 === "c" || s.r2 === "c") return "bloqueada";
  if ((s.r1 === "s" || s.r2 === "s") && !s.cerrado) return "apagada";
  const n = [s.r1, s.r2].filter((x) => x === "r").length, i = n ? mA(v, Math.max(n * s.ohm, 20)) : 99;
  return i > 30 ? "quemada" : i >= 10 ? "encendida" : i > 0.5 ? "tenue" : "apagada";
}

function dibujoPieza(t: En, x: number, y: number, cerrado: boolean, bandas?: Bandas) {
  if (t === "r") return cuerpoR(x, y, bandas ? `<g transform="translate(${x} ${y})">${resistencia(bandas, 46, 22)}</g>` : `<text x="${x}" y="${y + 6}" text-anchor="middle" font-size="16" fill="#4a3718">?</text>`);
  if (t === "s") return interruptor(x, y, cerrado);
  return `<path d="M${x - 34} ${y}h68" stroke="#9a9a9a" stroke-width="4"/><rect x="${x - 15}" y="${y - 19}" width="30" height="38" rx="6" fill="#2f62c9" stroke="#173574" stroke-width="2"/><rect x="${x + 4}" y="${y - 18}" width="7" height="36" fill="#cfd8f0"/><path d="M${x + 5} ${y}h5" stroke="#173574" stroke-width="2"/><rect x="${x - 10}" y="${y - 15}" width="4" height="30" rx="2" fill="#fff" opacity=".35"/>`;
}

export function reparar(raiz: HTMLElement, ej: Reparar, mesa: Mesa): Vista {
  raiz.innerHTML = `<section id="placaS">
    <svg class="escena" id="placa" viewBox="0 0 328 236" aria-label="Placa con pila, ranura vacía y luz"></svg>
    <p role="status" id="dice"></p>
    <div class="gaveta" id="gav"></div>
    <button id="cambia" hidden>Cambiar la luz quemada</button>
  </section>
  <section id="colorea" class="entra" hidden>
    <p class="caja meta" id="pide"></p>
    <svg class="escena" id="resis" viewBox="0 0 328 106" aria-label="Resistencia sin color para pintar"></svg>
    <div class="tabla" id="tabla" aria-label="Tabla de colores: cifra y multiplicador"></div>
    <button id="ponerla" disabled>Ponerla en la placa</button>
    <button id="vuelve">Volver sin ponerla</button>
  </section>`;
  const $ = buscador(raiz), svg = $<SVGSVGElement>("placa"), fx = chispazo(), v = ej.v;
  const s = { cable: false, r1: null as En, r2: null as En, cerrado: false, ohm: 220, fase: 1, quemada: false, toques: 0, sel: null as string | null, destello: false, bandas: [null, null, null] as Bandas, q: 0, fallos: 0, contado: false };
  let avance = 0;
  const ver = (id: "placaS" | "colorea") => { $("placaS").hidden = id !== "placaS"; $("colorea").hidden = id !== "colorea"; };
  const estado = () => { if (s.quemada) return "quemada"; if (s.destello) return "encendida"; const c = circuito(s, v); return c === "bloqueada" ? "apagada" : c; };

  function pinta(arrastre?: { x: number; y: number }) {
    const ranura = (n: Ranura, x: number, y: number, w: number, h: number, t: En, nombre: string) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="${t ? "#f8f1da" : "#eda48d"}" fill-opacity="${t ? 0.85 : 0.92}" stroke="#c94f38" stroke-width="3" ${t ? "" : `stroke-dasharray="9 5" class="hueco"`} data-id="${n}" tabindex="0" role="button" aria-label="Ranura ${nombre}"/><g pointer-events="none">${t ? dibujoPieza(t, x + w / 2, y + h / 2, s.cerrado, s.bandas) : `<text x="${x + w / 2}" y="${y + h / 2 + 9}" text-anchor="middle" font-size="26" fill="#4a1c12">${nombre}</text>`}</g>`;
    const suelto = !s.cable && !arrastre, [px, py] = arrastre ? [arrastre.x, arrastre.y] : s.cable ? [40, 56] : [106, 130];
    svg.innerHTML = `
    <rect width="328" height="236" fill="#ece3c6"/><rect x="6" y="38" width="316" height="188" fill="url(#hoyos)" opacity=".85"/><rect y="146" width="328" height="11" fill="#cbbd93"/><path d="M0 146h328M0 157h328" stroke="#a8996f"/>
    <rect width="328" height="26" fill="#2a3152"/>${tornillo(12, 13)}${tornillo(316, 13)}<text x="164" y="18" text-anchor="middle" font-size="13" fill="#f2ecdd">REPARA: LUZ DE ARRANQUE</text>
    <path d="M0 33h328" stroke="#e0705f" stroke-width="2"/><path d="M0 231h328" stroke="#5f7fd0" stroke-width="2"/>
    ${cable("M58 62V48H84V200H304V150H292V128", "#4a6fc4")}
    ${cable("M196 107C235 80 240 150 272 130", "#4fae7e")}
    ${cable(suelto ? "M128 107C108 107 126 130 106 130" : `M128 107C100 107 118 42 96 42S${px} 42 ${px} ${py}`, "#e8794f")}
    <path id="hilo" d="M40 56C40 42 74 42 96 42C118 42 100 107 128 107H196C235 80 240 150 272 130V112H292V150H304V200H84V48H58V62" fill="none" stroke="none"/>
    ${pila(v)}
    <path d="M272 112v18M292 112v18" stroke="#9a9a9a" stroke-width="4"/><g>${luz(282, 90, estado())}</g>
    <g id="cargas" pointer-events="none"></g>
    ${ranura("r1", 118, 79, 88, 58, s.r1, "?")}
    ${s.fase >= 2 ? ranura("r2", 146, 173, 84, 52, s.r2, "+") : ""}
    ${s.cable && !arrastre ? "" : `<circle cx="${px}" cy="${py}" r="${s.r1 ? 13 : 10}" fill="#e8794f" stroke="${s.r1 ? "#222" : "#fff"}" stroke-width="3" data-id="cable" tabindex="0" role="button" aria-label="Cable suelto de la pila"/>`}
    ${s.sel === "cable" ? `<circle cx="40" cy="58" r="18" fill="none" stroke="#14301c" stroke-width="3" stroke-dasharray="4 4" class="hueco"/>` : ""}
    <g id="fx" pointer-events="none"></g>`;
  }
  function dice(extra?: string) {
    const c = circuito(s, v), i = s.r1 === "r" ? mA(v, Math.max(s.ohm, 20)) : 0;
    const [texto, falta]: [string, boolean] =
      extra ? [extra, false] :
      s.quemada ? [s.r1 === "s" ? "¡Se quemó! Cerrado, el interruptor es como un cable: no frena las cargas." : `¡Se quemó! Esa resistencia es muy pequeña para ${voltios(v)} V.`, false] :
      s.fase === 4 ? ["¡Reparada! La pila empuja, la resistencia protege y el interruptor controla.", false] :
      s.fase === 3 ? ["Toca el interruptor para encender y apagar la luz.", false] :
      s.fase === 2 && s.r2 === "r" ? ["Brilla menos, pero sigue sin poder apagarse. Toca la pieza para quitarla.", false] :
      s.fase === 2 && s.r2 === "c" ? ["Se apagó y no vuelve: el capacitor deja de pasar cargas. Tócalo para quitarlo.", false] :
      s.fase === 2 ? ["¡En su punto! Ahora apágala sin quitar la resistencia. Falta otro componente: ponlo en «+».", true] :
      s.r1 && !s.cable ? ["No enciende. Falta conectar la pila: lleva el cable suelto hasta el +.", true] :
      c === "bloqueada" ? ["Un destello y se apaga: el capacitor se llena y ya no deja pasar. Tócalo para quitarlo.", false] :
      s.cable && s.r1 === "r" && c === "encendida" && ej.dado ? [`Enciende, pero la placa pide ${ej.dado} Ω. Toca la resistencia y píntala bien.`, false] :
      s.cable && s.r1 === "r" && c === "encendida" ? [`Enciende, pero pasa ${i > 20 ? "más" : "menos"} corriente de la pedida. Toca la resistencia para quitarla y pintar otra.`, false] :
      s.cable && s.r1 === "r" ? ["Casi no pasan cargas: esa resistencia es demasiado grande. Tócala y pinta otra.", false] :
      s.cable ? ["La pila está conectada, pero el camino está cortado en «?». Pon una pieza.", false] :
      ["La luz no funciona: falta una pieza en «?». Abre un cajón y llévala.", false];
    $("dice").textContent = texto; $("dice").classList.toggle("falta", falta);
    $("cambia").hidden = !s.quemada;
  }
  function revisa() {
    const c = circuito(s, v);
    if (c === "quemada" && !s.quemada) { s.quemada = true; s.contado = true; fx.salta(282, 86); mesa.probar(s.r1 === "s" ? "int" : `p:${s.ohm}`); }
    if (s.cable && s.r1 === "r" && s.fase === 1) {
      if (reparaBien(ej, s.ohm)) s.fase = 2;
      else if (!s.contado) { s.contado = true; s.fallos++; mesa.probar(`p:${s.ohm}`); }
    }
    if (s.fase === 2 && s.r2 === "s") { s.fase = 3; s.cerrado = false; }
    pinta(); dice();
  }
  const destello = () => { s.destello = true; pinta(); setTimeout(() => { s.destello = false; if (svg.isConnected) pinta(); }, 450); };
  function pon(n: Ranura, t: En) {
    if (mesa.espera() > 0) return dice("Espera un momento antes de probar otra pieza.");
    if (n === "r1" && s.fase === 2) return dice("Esa ranura ya quedó bien. La pieza nueva va en la ranura «+».");
    if (s.quemada || s.fase >= 3 || (n === "r1" && s.fase !== 1) || (n === "r2" && s.fase !== 2)) return;
    s.sel = null;
    if (n === "r1" && t === "r") return abrePintura();
    if (n === "r1" && t === "s") s.cerrado = true; // en «?» entra cerrado: conduce como un cable y así se dibuja
    s[n] = t; mesa.sonar("pieza");
    if (t !== "s") mesa.probar(n === "r2" && t === "r" ? "rr" : "cap"); // pieza que no sirve ahí: cuenta como fallo
    revisa(); if (t === "c" && s.cable) destello();
  }
  const pintaColorea = () => {
    $("resis").innerHTML = dibujaResis(s.bandas, s.q, "Resistencia sin color");
    $("tabla").classList.toggle("mult", s.q === 2);
    $<HTMLButtonElement>("ponerla").disabled = s.bandas.includes(null);
  };
  function abrePintura() {
    $("pide").textContent = ej.dado ? `Esta placa usa una resistencia de ${ej.dado} Ω. Píntala.` : `Pila de ${voltios(v)} V. La luz se queda con 2 V y necesita de 10 a 20 mA. ¿Cuántos ohmios? Píntalos.${s.fallos >= 2 ? CUENTA : ""}`;
    pintaColorea(); ver("colorea");
  }
  franjas($<SVGElement>("resis"), (k) => { s.q = k; }, pintaColorea);
  creaTabla($("tabla"), (n) => { mesa.sonar("pieza"); s.q = pintaFranja(s.bandas, s.q, n); pintaColorea(); });
  $("ponerla").onclick = () => { s.ohm = valor(s.bandas); s.r1 = "r"; s.contado = false; ver("placaS"); revisa(); };
  $("vuelve").onclick = () => { ver("placaS"); dice(); };
  const conecta = () => { s.cable = true; s.sel = null; mesa.sonar("pieza"); revisa(); if (circuito(s, v) === "bloqueada") destello(); };
  function toca(id: string) {
    if (id === "cable") { s.sel = "cable"; pinta(); return dice("Ahora toca el + de la pila (o arrastra el cable hasta allí)."); }
    if (id !== "r1" && id !== "r2") return;
    if (s.sel && s.sel !== "cable") return pon(id, s.sel as En);
    if (id === "r2" && s.fase >= 3) {
      s.cerrado = !s.cerrado; mesa.sonar("pieza");
      if (s.fase === 3 && ++s.toques >= 2) { s.fase = 4; mesa.probar(`p:${s.ohm}:s`); }
      return revisa();
    }
    if (id === "r1" && s.fase !== 1) return dice("La resistencia se queda: es la que protege la luz.");
    if (!s.quemada && s[id]) { s[id] = null; revisa(); }
  }
  const item = (id: string, nombre: string, detalle: string): Pieza => ({ id, nombre, detalle, dibujo: dibujoPieza(id as En, 0, 0, false) });
  gavetero($("gav"), [{ nombre: "Resistencias", piezas: [item("r", "Sin color", "tú la pintas")] }, { nombre: "Interruptores", piezas: [item("s", "Interruptor", "abre y cierra")] }, { nombre: "Capacitores", piezas: [item("c", "Capacitor", "100 µF")] }],
    (p) => { s.sel = p.id; pinta(); dice(`${p.id === "r" ? "Resistencia" : p.nombre}: ahora toca una ranura.`); },
    (p, ev) => {
      const q = punto(svg, ev);
      if (q.x > 106 && q.x < 220 && q.y > 62 && q.y < 150) pon("r1", p.id as En);
      else if (s.fase >= 2 && q.x > 134 && q.x < 244 && q.y > 158 && q.y < 240) pon("r2", p.id as En);
    });
  $("cambia").onclick = () => { Object.assign(s, { quemada: false, r1: null, cable: false }); fx.apaga(); pinta(); dice("Luz nueva. Por seguridad quitamos la pieza y desconectamos la pila."); };
  let tomado: { id: string; x0: number; y0: number; movido: boolean } | null = null;
  svg.onpointerdown = (ev) => {
    const p = punto(svg, ev), id = (ev.target as SVGElement).dataset.id || (s.sel === "cable" && cerca(p, 44, 60, 34) ? "mas" : null);
    if (!id) return;
    tomado = { id, x0: p.x, y0: p.y, movido: false }; svg.setPointerCapture(ev.pointerId); ev.preventDefault();
  };
  svg.onpointermove = (ev) => {
    if (tomado?.id !== "cable") return;
    const p = punto(svg, ev);
    if (!cerca(p, tomado.x0, tomado.y0, 6)) tomado.movido = true;
    if (tomado.movido) pinta({ x: p.x, y: p.y });
  };
  svg.onpointerup = (ev) => {
    if (!tomado) return;
    const p = punto(svg, ev), { id, movido } = tomado; tomado = null;
    if (id === "mas") return conecta();
    if (id === "cable" && movido) { if (cerca(p, 44, 60, 34)) return conecta(); pinta(); return dice(); }
    toca(id);
  };
  svg.onpointercancel = () => { tomado = null; pinta(); };
  svg.onkeydown = (ev) => { const id = (ev.target as SVGElement).dataset.id; if (ev.key !== "Enter" || !id) return; ev.preventDefault(); if (id === "cable") conecta(); else toca(id); };
  pinta(); dice();

  return {
    cuadro(dt, ahora) {
      $("gav").classList.toggle("frio", mesa.espera() > 0);
      const est = estado(), i = est === "encendida" ? 12 : est === "tenue" ? 6 : 0;
      avance += i * 9 * dt;
      $("cargas").innerHTML = i ? cargas($("hilo"), 30, avance) : "";
      $("fx").innerHTML = (s.quemada ? humo(282, 90, ahora) : "") + fx.estallido(ahora);
    },
    veredicto() {},
    pista(n) {
      if (n === 1) return "La corriente va de + a −: conecta la pila, pon una resistencia en «?» y al final un interruptor en «+».";
      return ej.dado ? "La placa dice cuántos ohmios usa: dos cifras y cuántos ceros. Abre la TABLA." : "La luz se queda con 2 V. Ohmios = (voltios de la pila − 2) ÷ 0,015.";
    },
  };
}
