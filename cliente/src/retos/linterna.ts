/** Ejercicio «linterna»: diagnosticar con pocas medidas (las toma el árbitro, que guarda la falla) y cambiar solo la pieza mala. */
import { TRAMOS, type EjercicioVisto } from "../../../spike/src/engine/ejercicios";
import { bandasDe, buscador, cable, cargas, cerca, chispazo, coma, cuerpoR, gavetero, luz, nombreColores, pila, punto, resistencia, type Mesa, type Pieza, type Vista } from "./dibujo";

type Lint = Extract<EjercicioVisto, { tipo: "linterna" }>;
type Tramo = (typeof TRAMOS)[number];
const PT: [number, number][] = [[84, 56], [168, 56], [286, 56], [286, 172], [112, 196]];
const CEN: Record<Tramo, [number, number]> = { fusible: [126, 56], resistencia: [227, 56], luz: [286, 112], cable: [199, 188] };
const fusibleDib = (x: number, y: number) => `<path d="M${x - 32} ${y}h64" stroke="#9a9a9a" stroke-width="4"/><rect x="${x - 21}" y="${y - 10}" width="42" height="20" rx="5" fill="#e9e4d4" stroke="#8a8576"/><rect x="${x - 21}" y="${y - 10}" width="8" height="20" fill="url(#metal)"/><rect x="${x + 13}" y="${y - 10}" width="8" height="20" fill="url(#metal)"/><text x="${x}" y="${y + 5}" text-anchor="middle" font-size="12" fill="#333">F</text>`;

export function linterna(raiz: HTMLElement, ej: Lint, medidas: number, mesa: Mesa): Vista {
  raiz.innerHTML = `<section>
    <p class="caja meta">La linterna no alumbra bien. Mide entre dos puntos, halla la pieza mala y cámbiala. La etiqueta pide ${ej.r} Ω.</p>
    <svg class="escena" id="lint" viewBox="0 0 328 232" aria-label="Linterna abierta: pila, fusible, resistencia, luz y cable, con cinco puntos para medir"></svg>
    <p role="status" id="dice"></p>
    <div class="gaveta" id="gav"></div>
  </section>`;
  const $ = buscador(raiz), svg = $<SVGSVGElement>("lint"), fx = chispazo();
  let mirada = false, restantes = medidas, roja: number | null = null, negra: number | null = null, lectura: number | null = null, sel: string | null = null, arreglada = false, avance = 0;

  function pinta() {
    const tenue = ej.puesta !== ej.r, estado = arreglada ? "encendida" : tenue ? "tenue" : "apagada";
    const bandas = bandasDe(arreglada ? ej.r : ej.puesta), masArriba = arreglada || !ej.alReves;
    svg.innerHTML = `
    <rect width="328" height="232" fill="#23304f"/><rect x="6" y="8" width="316" height="216" rx="46" fill="#d9a21f" stroke="#7a5a0c" stroke-width="3"/><rect x="18" y="22" width="292" height="190" rx="30" fill="#2b2416"/>
    ${cable("M40 96V38H64V56H84", "#d33a2c")}${cable("M84 56H168M168 56H286", "#7d7461")}${cable("M286 56V172", "#7d7461")}${cable("M286 172C250 214 170 160 112 196", "#4fae7e")}${cable("M112 196H58V104", "#4a6fc4")}
    <path id="hilo" d="M40 96V38H64V56H286V172C250 214 170 160 112 196H58V104" fill="none" stroke="none"/>
    <g transform="translate(0 42)">${pila(ej.v)}</g>
    ${fusibleDib(126, 56)}${cuerpoR(227, 56, `<g transform="translate(227 56)">${resistencia(bandas, 46, 22)}</g>`)}
    <g transform="translate(286 112) scale(.9)">${luz(0, 0, estado)}</g><circle cx="262" cy="${masArriba ? 88 : 140}" r="8" fill="#b4170f" stroke="#fff"/><text x="262" y="${masArriba ? 93 : 145}" text-anchor="middle" font-size="14" fill="#fff">+</text>
    <text x="190" y="88" text-anchor="middle" font-size="11" fill="#f2ecdd">etiqueta: ${ej.r} Ω</text>
    <rect x="96" y="104" width="128" height="46" rx="6" fill="#c3d6a2"/><text x="102" y="118" font-size="10" fill="#223">${negra !== null ? `rojo ${roja! + 1} · negro ${negra + 1}` : "toca dos puntos"}</text><text x="218" y="142" text-anchor="end" font-size="22" fill="#182212">${lectura === null ? "- - -" : `${coma(lectura, 2)} V`}</text>
    <text x="160" y="168" text-anchor="middle" font-size="12" fill="${restantes ? "#ffcf5c" : "#ff7a66"}">Medidas que quedan: ${restantes}</text>
    <g id="cargas" pointer-events="none"></g>
    <g fill="transparent">${TRAMOS.map((k) => `<rect x="${CEN[k][0] - (k === "luz" ? 22 : 28)}" y="${CEN[k][1] - (k === "luz" ? 30 : 16)}" width="${k === "luz" ? 44 : 56}" height="${k === "luz" ? 60 : 32}" data-k="${k}" tabindex="0" role="button" aria-label="Pieza: ${k}"/>`).join("")}</g>
    ${PT.map(([x, y], n) => `<circle cx="${x}" cy="${y}" r="11" fill="${roja === n ? "#d33a2c" : negra === n ? "#111" : "#d9d6cc"}" stroke="${roja === n || negra === n ? "#fff" : "#555"}" stroke-width="2" data-n="${n}" tabindex="0" role="button" aria-label="Punto de medida ${n + 1}"/><text x="${x}" y="${y + 4}" text-anchor="middle" font-size="11" fill="${roja === n || negra === n ? "#fff" : "#222"}" pointer-events="none">${n + 1}</text>`).join("")}
    <g id="fx" pointer-events="none"></g>`;
  }
  const dice = (t?: string) => { $("dice").textContent = t ?? (arreglada ? "¡Reparada! Medir primero te dijo qué pieza cambiar." : ej.puesta !== ej.r ? "Alumbra muy poco." : "No alumbra."); };
  function medirEn(n: number) {
    if (arreglada) return;
    if (roja === null || negra !== null) {
      if (!restantes) return dice("Ya no quedan medidas: decide qué pieza cambiar.");
      roja = n; negra = null; lectura = null; pinta(); return dice("Punta roja puesta. Toca el segundo punto.");
    }
    if (n === roja) return;
    negra = n; mesa.sonar("pieza"); mesa.medir(`${roja}~${n}`); pinta(); dice("Midiendo…");
  }
  function cambia(item: string, donde: Tramo) {
    if (arreglada) return;
    if (mesa.espera() > 0) return dice("Espera un momento antes de cambiar otra pieza.");
    if ((item.startsWith("r") ? "resistencia" : item) !== donde) return dice("Esa pieza no va ahí.");
    sel = null; mesa.sonar("pieza"); mesa.probar(`x:${item.startsWith("r") ? item : donde}`);
  }
  const res = (o: number): Pieza => ({ id: `r${o}`, nombre: "Resist.", detalle: "lee colores", aria: `Resistencia ${nombreColores(o)}`, dibujo: cuerpoR(0, 0, resistencia(bandasDe(o), 46, 22)) });
  gavetero($("gav"), [
    { nombre: "Fusibles", piezas: [{ id: "fusible", nombre: "Fusible", detalle: "nuevo", dibujo: fusibleDib(0, 0) }] },
    { nombre: "Resist.", piezas: ej.repuestos.map(res) },
    { nombre: "Luces", piezas: [{ id: "luz", nombre: "Luz LED", detalle: "nueva", dibujo: `<g transform="scale(.8)">${luz(0, -2, "apagada")}</g>` }] },
    { nombre: "Cables", piezas: [{ id: "cable", nombre: "Cable", detalle: "nuevo", dibujo: cable("M-30 8C-10 -22 10 -22 30 8", "#4fae7e") }] },
  ], (q) => { sel = q.id; dice(`${q.nombre}: ahora toca la pieza que quieres cambiar.`); },
  (q, ev) => { const p = punto(svg, ev), donde = TRAMOS.find((k) => cerca(p, ...CEN[k], 36)); if (donde) cambia(q.id, donde); });
  function toca(el: SVGElement) {
    if (el.dataset.n !== undefined) return medirEn(+el.dataset.n);
    const k = el.dataset.k as Tramo | undefined;
    if (!k || arreglada) return;
    if (sel) return cambia(sel, k);
    if (k !== "luz") return dice("Para cambiar una pieza, abre un cajón y llévala encima.");
    if (!mirada) { mirada = true; return dice("Es la luz: mira dónde está su +. Tócala otra vez para girarla."); } // mirar no cuenta como fallo
    if (mesa.espera() === 0) { mirada = false; mesa.probar("x:giro"); }
  }
  svg.onclick = (ev) => toca(ev.target as SVGElement);
  svg.onkeydown = (ev) => { if (ev.key === "Enter") { ev.preventDefault(); toca(ev.target as SVGElement); } };
  pinta(); dice();

  return {
    cuadro(dt, ahora) {
      $("gav").classList.toggle("frio", mesa.espera() > 0);
      avance += 90 * dt;
      $("cargas").innerHTML = arreglada ? cargas($("hilo"), 30, avance) : "";
      $("fx").innerHTML = fx.estallido(ahora);
    },
    medida(v, p, n) {
      const [a, b] = p.split("~").map(Number);
      lectura = v; restantes = n; pinta(); dice(`Entre ${a! + 1} y ${b! + 1} hay ${coma(v, 2)} V.`);
    },
    veredicto(v, jugada) {
      if (v === "correcto") { arreglada = true; roja = negra = lectura = null; pinta(); return dice(); }
      restantes = Math.max(restantes, 1); roja = negra = lectura = null; pinta();
      const m = /^x:r(\d+)$/.exec(jugada);
      if (v === "se quema") { fx.salta(...CEN.luz); return dice(`¡Se quemó! ${m![1]} Ω es muy poco: pasa demasiada corriente. Va una luz nueva; mira la etiqueta.`); }
      const por = m ? (Number(m[1]) !== ej.r ? "Mira la etiqueta y lee los colores: esa no es." : "La resistencia estaba bien.") : jugada === "x:giro" ? "La luz ya estaba bien puesta: mira su +." : "Esa pieza estaba bien.";
      dice(`${por} Te queda al menos una medida.`);
    },
    pista(n) {
      return n === 1 ? "Si el camino está cortado, todo el voltaje de la pila (con un medidor real, casi todo) aparece en la pieza cortada."
        : "Mide entre los dos lados de una pieza (puntos seguidos). Si marca el voltaje de la pila, ésa corta. Mira también la etiqueta y el + de la luz.";
    },
  };
}
