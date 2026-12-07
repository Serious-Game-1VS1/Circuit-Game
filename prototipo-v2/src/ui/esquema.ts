import { infoColor, type ColorBanda } from "../colores";
import { bandas, brillo, type ResultadoSerie } from "../engine";
import { amp, ohm, volt } from "./formato";
import { bateria, ledFisico, lienzo, poner, resistenciaFisica, spriteCable } from "./piezas";
import type { Estado, Pieza } from "./tipos";

const COLOR_LED = { rojo: "#ff5252", verde: "#3ddc84", amarillo: "#ffd23f", azul: "#4da3ff", blanco: "#f2f2f2" } as const;
const SVG = `
<svg viewBox="0 0 640 420" role="img" aria-label="Esquema del circuito serie: batería, resistencia y LED">
  <defs><filter id="difuso" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="9"/></filter></defs>

  <g class="cable" fill="none">
    <path id="cable" d="M90 90 H190 M330 90 H540 V180 M540 225 V330 H90 V212 M90 90 V170"/>
  </g>

  <g class="pieza" data-pieza="bateria" tabindex="0" role="button" aria-label="Batería: ver información">
    <rect class="zona" x="40" y="140" width="200" height="110" rx="6"/>
    <g class="simbolo">
      <path d="M68 170 H112 M78 184 H102 M68 198 H112 M78 212 H102" stroke-width="3"/>
    </g>
    <text class="polo" x="122" y="168">+</text><text class="polo" x="122" y="226">−</text>
    <text class="rotulo" x="130" y="152">Batería</text>
    <text id="t-v" class="valor" x="150" y="199"></text>
  </g>

  <g class="pieza" data-pieza="resistencia" tabindex="0" role="button" aria-label="Resistencia: ver información">
    <rect class="zona" x="180" y="40" width="160" height="100" rx="6"/>
    <path class="simbolo" d="M190 90 H206 L212 74 L224 106 L236 74 L248 106 L260 74 L272 106 L284 74 L296 106 L302 90 H330" stroke-width="3" fill="none"/>
    <text class="rotulo" x="190" y="58">Resistencia</text>
    <text id="t-r" class="valor" x="260" y="128" text-anchor="middle"></text>
  </g>

  <g class="pieza" data-pieza="led" tabindex="0" role="button" aria-label="LED: ver información">
    <rect class="zona" x="470" y="130" width="160" height="150" rx="6"/>
    <circle id="halo" cx="540" cy="202" r="34" filter="url(#difuso)" opacity="0"/>
    <g id="simbolo-led" class="simbolo" fill="none" stroke-width="3">
      <path d="M520 180 H560 L540 225 Z M520 225 H560"/>
    </g>
    <g class="simbolo flechas" fill="none" stroke-width="2"><path d="M566 186 L590 166 M583 166 H590 V173 M574 202 L598 182 M591 182 H598 V189"/></g>
    <path id="cable-led" d="M540 178 H614 V228 H540" fill="none" stroke="#e0a030" stroke-width="5" stroke-linejoin="round" opacity="0"/>
    <g id="x-dano" stroke="#ff5252" stroke-width="4" opacity="0"><path d="M522 184 L558 220 M558 184 L522 220"/></g>
    <text id="t-a" class="polo pequeno" x="496" y="176">A</text><text id="t-k" class="polo pequeno" x="496" y="246">K</text>
    <text class="rotulo" x="480" y="150">LED</text>
    <text id="t-led" class="valor" x="480" y="272"></text>
  </g>

  <text id="t-i" class="valor corriente" x="435" y="82" text-anchor="middle"></text>
  <text class="nota" x="435" y="110" text-anchor="middle">sentido convencional: de + a −</text>
</svg>`;

/** Vista física anexa: las piezas como sprites pixel-art, a escala entera (--e), con su caption de texto. */
const FISICO = `
<div class="fisico" role="group" aria-label="Vista física de las piezas">
  <button type="button" class="fis" data-pieza="bateria" aria-label="Batería: ver información">
    <span class="lienzo" id="f-bat"></span><span class="cap" id="f-bat-t"></span>
  </button>
  <button type="button" class="fis" data-pieza="resistencia" aria-label="Resistencia: ver información">
    <span class="lienzo" id="f-res"></span><span class="cap" id="t-bandas"></span>
  </button>
  <button type="button" class="fis" data-pieza="led" aria-label="LED: ver información">
    <span class="led-caja">
      <span class="lienzo" id="f-led"></span><span class="clip-cable" id="f-cable" hidden></span>
      <span class="pata" id="f-k">K</span><span class="pata" id="f-a">A</span>
    </span>
    <span class="cap" id="f-led-t"></span>
  </button>
</div>`;

export function crearEsquema(host: HTMLElement, alElegir: (p: Pieza) => void) {
  host.innerHTML = SVG + FISICO;
  const $ = <T extends Element>(s: string) => host.querySelector<T>(s)!;
  const set = (id: string, attr: string, v: string) => $(`#${id}`).setAttribute(attr, v);
  const texto = (id: string, t: string) => ($(`#${id}`).textContent = t);

  host.querySelectorAll<HTMLElement | SVGGElement>(".pieza, .fis").forEach((g) => {
    const p = g.dataset.pieza as Pieza;
    g.addEventListener("click", () => alElegir(p));
    g.addEventListener("keydown", (ev) => { // los <button> ya activan con Enter/Espacio
      const e = ev as KeyboardEvent;
      if (!(g instanceof HTMLButtonElement) && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); alElegir(p); }
    });
  });

  /** `activo` = false durante la predicción: el circuito se muestra sin medir ni animar. */
  return (s: Estado, r: ResultadoSerie, activo = true) => {
    host.querySelectorAll<HTMLElement | SVGGElement>(".pieza, .fis").forEach((g) => g.classList.toggle("elegida", g.dataset.pieza === s.seleccion));
    $("#cable").classList.toggle("activo", activo && r.corriente > 0);
    texto("t-v", volt(s.vFuente));
    texto("t-led", `${s.color}${s.ledInvertido ? " (invertido)" : ""}${s.ledPuenteado ? " (con cable)" : ""}`);
    texto("t-r", (s.ocultaValor ? "? Ω" : ohm(s.ohmios)) + (activo && s.resDañada ? " (quemada)" : ""));
    texto("t-i", !activo ? "I = ?" : r.corriente > 0 ? `I = ${amp(r.corriente)}` : "I = 0 A");

    const b: (string | null)[] = s.bandas ?? bandas(s.ohmios);
    const tol = b[3] ? infoColor(b[3] as ColorBanda).tol : null;
    texto("t-bandas", b.map((c) => c ?? "?").join(" · ") + (tol ? ` (±${tol} %)` : ""));

    // Vista física: bandas en vivo, LED con su color y estado, pila según la tensión.
    const bat = bateria(s.vFuente), res = resistenciaFisica(s, activo && s.resDañada), l = ledFisico(s, r, activo);
    poner($("#f-bat"), bat.clave, bat.sprite);
    poner($("#f-res"), res.clave, res.sprite);
    poner($("#f-led"), l.clave, l.sprite);
    texto("f-bat-t", `Batería · ${volt(s.vFuente)}`);
    texto("f-led-t", `LED ${s.color}${s.ledInvertido ? " · invertido" : ""}${l.estado === "danado" ? " · dañado" : ""}`);
    $("#f-led").classList.toggle("espejo", s.ledInvertido); // invertido: la pata larga (ánodo) pasa a la izquierda
    const cable = $<HTMLElement>("#f-cable");
    cable.hidden = !s.ledPuenteado;
    if (s.ledPuenteado && !cable.firstChild) cable.appendChild(lienzo(spriteCable()));
    $("#f-k").classList.toggle("der", s.ledInvertido);
    $("#f-a").classList.toggle("izq", s.ledInvertido);

    // Inversión: el símbolo gira 180° y las etiquetas A/K cambian de extremo.
    set("simbolo-led", "transform", s.ledInvertido ? "rotate(180 540 202.5)" : "");
    set("t-a", "y", s.ledInvertido ? "246" : "176");
    set("t-k", "y", s.ledInvertido ? "176" : "246");

    const dañado = activo && r.estado === "danado" && !s.ledPuenteado;
    set("cable-led", "opacity", s.ledPuenteado ? "1" : "0");
    $(".flechas").setAttribute("opacity", s.ledPuenteado ? "0.2" : "1");
    set("halo", "fill", COLOR_LED[s.color]);
    set("halo", "opacity", dañado ? "0" : String(activo && r.corrienteLed > 0 ? 0.08 + 0.92 * brillo(r.corrienteLed) : 0));
    set("x-dano", "opacity", dañado ? "1" : "0");
    $("#simbolo-led").classList.toggle("apagado", dañado);
  };
}
