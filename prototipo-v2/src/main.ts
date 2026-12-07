import "./style.css";
import { valorDeBandas, type ColorBanda } from "./colores";
import { LED_VF, V_MAX, V_MIN, V_PASO, e12Cercano, esE12, solveSerie, type ColorLed, type EstadoLed, type ResultadoSerie } from "./engine";
import { crearRegistro, type Almacen } from "./evaluacion";
import { estadoFase, faseCompleta, itemsDeFase, primerPendiente, puedeAbrir, type Modo } from "./fases";
import { conceptosARepasar, maxFase, puntajeFase, puntajePorConcepto } from "./puntaje";
import { FASES, cumple, estadoInicial, nuevoSeguimiento, puedeContinuarSinLograr, type Fase, type Reto } from "./retos";
import { estadoPod, guardarPlegada, guardarVariante, leerPlegada, leerVariante } from "./pod";
import { htmlConsigna, htmlFases, htmlResultados, type Vista } from "./ui/consigna";
import { crearFranja } from "./ui/franja";
import { poner, spriteDePieza } from "./ui/piezas";
import { crearSeleccion } from "./ui/seleccion";
import { crearEsquema } from "./ui/esquema";
import { ficha } from "./ui/info";
import { amp, ohm, volt, watt } from "./ui/formato";
import { htmlPaleta } from "./ui/paleta";
import { renderPanel } from "./ui/panel";
import { enlazarTabla, htmlTabla } from "./ui/tabla";
import type { Estado } from "./ui/tipos";

const COLORES = Object.keys(LED_VF) as ColorLed[];
const almacen = (): Almacen | undefined => { try { return window.localStorage; } catch { return undefined; } };
const registro = crearRegistro(almacen());
const CLAVE_MODO = "lab.modo";

type Etapa = "predecir" | "probar" | "explicar" | "trivia" | "fin";
let modo: Modo = (() => { try { return localStorage.getItem(CLAVE_MODO) === "libre" ? "libre" : "secuencial"; } catch { return "secuencial"; } })();
let faseIdx = 0;
let paso = 0; // índice en [retos..., trivia...] de la fase
let etapa: Etapa = "predecir";
let pred = -1;
let respTrivia: number | null = null;
let pistas = 0;
/** El alumno siguió a la explicación sin lograr la prueba. */
let rendido = false;
let t0 = Date.now();
let sg = nuevoSeguimiento();
let s: Estado = estadoInicial(FASES[0]!.retos[0]!);
let ultimoR: ResultadoSerie | null = null;
/** Fases 3.2/3.3: bandas que el alumno ha pintado. `activo` = ya pulsó «Verificar» (o «Colocar») con estas bandas. */
let pint = { b: [null, null, null] as (ColorBanda | null)[], leido: false, activo: false };

const TXT_ESTADO: Record<EstadoLed, string> = {
  "sin-corriente": "sin corriente", bajo: "brillo bajo", correcto: "brillo correcto", excesivo: "corriente excesiva", danado: "el LED se daña",
};
const fase = (): Fase => FASES[faseIdx]!;
const reto = (): Reto | undefined => fase().retos[paso];
const pregunta = () => fase().trivia[paso - fase().retos.length];
const hechos = () => registro.completados();

document.querySelector<HTMLDivElement>("#app")!.innerHTML = `
  <div id="franja"></div>
  <header class="barra">
    <div><h1>Laboratorio de circuitos</h1><p>Un solo pod en tres fases. Seleccione una pieza para ver su ficha técnica.</p></div>
    <div class="acciones">
      <label class="modo" title="Secuencial: cada fase se abre al completar la anterior. Libre: se puede ir a cualquier fase.">
        <input type="checkbox" id="modo-libre" role="switch" /> Modo libre
      </label>
      <button type="button" id="ver-resultados">Resultados</button>
    </div>
  </header>
  <nav aria-label="Fases del pod"><ol id="fases" class="fases"></ol></nav>
  <main>
    <div class="col">
      <section class="tablero"><div id="esquema"></div></section>
      <section id="panel" class="panel"></section>
      <section id="ficha" class="ficha" aria-live="polite"></section>
    </div>
    <div class="col">
      <section id="consigna" class="consigna" aria-live="polite"></section>
      <section id="controles" class="controles">
        <div id="ctl-generico" class="ctl-generico">
          <h2>Controles</h2>
          <label for="v">Tensión de la batería: <output id="v-sal"></output></label>
          <input id="v" type="range" min="${V_MIN}" max="${V_MAX}" step="${V_PASO}" />
          <p class="fija" id="r-fija"></p>
          <span class="etq">LED</span>
          <div id="colores" class="colores" role="radiogroup" aria-label="Color del LED">
            ${COLORES.map((c) => `<button type="button" role="radio" data-color="${c}">${c}<small>Vf ${LED_VF[c].toString().replace(".", ",")} V</small></button>`).join("")}
          </div>
          <div class="fila botones">
            <button type="button" id="invertir">Invertir LED</button>
            <button type="button" id="reemplazar">Reemplazar LED</button>
            <button type="button" id="puente" aria-pressed="false">Cable sobre el LED</button>
            <button type="button" id="reemplazar-r">Reemplazar resistencia</button>
          </div>
        </div>
        <div id="paleta" class="paleta" hidden>${htmlPaleta()}</div>
      </section>
      ${htmlTabla()}
    </div>
  </main>
  <dialog id="resultados"></dialog>
  <dialog id="seleccion" class="seleccion"></dialog>`;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const slider = $<HTMLInputElement>("v");
const primeraVez = leerVariante(almacen()) === null && registro.eventos().length === 0;
const franja = crearFranja($("franja"), {
  variante: leerVariante(almacen()) ?? 0,
  plegada: leerPlegada(almacen()),
  alCambiarPod: () => seleccion.abrir(franja.variante(), true),
  alPlegar: (p) => guardarPlegada(almacen(), p),
});

let fichaPieza = "";
function pintarFicha(r: ResultadoSerie, activo: boolean) {
  if (!s.seleccion) { fichaPieza = ""; $("ficha").innerHTML = "<p class=\"vacio\">Haga clic en la batería, la resistencia o el LED para ver su información.</p>"; return; }
  const f = ficha(s.seleccion, s);
  const sp = spriteDePieza(s.seleccion, s, r, activo);
  if (fichaPieza !== s.seleccion) { // estructura nueva solo al cambiar de pieza
    fichaPieza = s.seleccion;
    $("ficha").innerHTML = `<div class="ficha-cab"><span class="lienzo" id="ficha-spr"></span><h2></h2></div><ul></ul>`;
  }
  poner($("ficha-spr"), sp.clave, sp.sprite);
  $("ficha").querySelector("h2")!.textContent = f.titulo;
  $("ficha").querySelector("ul")!.innerHTML = f.lineas.map((l) => `<li>${l}</li>`).join("");
}

const actualizarEsquema = crearEsquema($("esquema"), (p) => {
  s.seleccion = p;
  if (etapa === "predecir") pistas++; // ver la ficha antes de responder cuenta como pista
  if (p === "bateria" && !fase().tablaColores) slider.focus();
  render();
  $("ficha").scrollIntoView({ block: "nearest", behavior: "smooth" });
});
enlazarTabla($("tabla-colores"));

// ---------- Fases y consigna ----------
function pintarFases() {
  const h = hechos();
  franja.actualizar(estadoPod(FASES, h));
  $("fases").innerHTML = htmlFases(FASES, FASES.map((_, i) => estadoFase(i, faseIdx, FASES, modo, h)));
}

function vistaActual(): Vista {
  const f = fase();
  const r = reto();
  if (etapa === "fin") {
    const pf = puntajeFase(registro.eventos(), f);
    return { tipo: "fin", fase: f, siguiente: FASES[faseIdx + 1] ?? null, puedeSeguir: puedeAbrir(faseIdx + 1, FASES, modo, hechos()), puntos: pf, repasar: conceptosARepasar(pf.porConcepto) };
  }
  if (!r) {
    const n = paso - f.retos.length;
    return { tipo: "trivia", guia: n === 0 ? `El siguiente paso es la trivia de la fase: ${f.trivia.length} preguntas conceptuales.` : "Una pregunta más.", p: pregunta()!, n: n + 1, total: f.trivia.length, respuesta: respTrivia };
  }
  if (etapa === "predecir") {
    return { tipo: "predecir", guia: paso === 0 ? `Vamos a empezar con «${r.titulo}».` : `El siguiente paso es «${r.titulo}».`, reto: r, n: paso + 1, total: f.retos.length };
  }
  return etapa === "probar"
    ? { tipo: "probar", reto: r, prediccion: pred }
    : { tipo: "explicar", reto: r, prediccion: pred, hayMas: paso + 1 < itemsDeFase(f).length, rendido };
}

function pintarConsigna() {
  $("consigna").innerHTML = htmlConsigna(vistaActual());
}

function entrarPaso() {
  const f = fase();
  if (reto()) {
    etapa = "predecir";
    s = estadoInicial(reto()!);
    sg = nuevoSeguimiento();
    sg.colores.add(s.color);
    pred = -1; pistas = 0; rendido = false;
  } else {
    etapa = paso >= itemsDeFase(f).length ? "fin" : "trivia";
    respTrivia = null;
    s = estadoInicial(f.retos[f.retos.length - 1]!); // sin reto activo: el circuito de la propia fase, en reposo
  }
  pint = { b: [null, null, null], leido: false, activo: false };
  t0 = Date.now();
  pintarTodo();
}

function irAFase(i: number) {
  faseIdx = i;
  const p = primerPendiente(fase(), hechos());
  paso = p < 0 ? itemsDeFase(fase()).length : p;
  entrarPaso();
}

function pintarTodo() {
  pintarFases();
  pintarConsigna();
  render();
}

// ---------- Circuito ----------
function pintarControles() {
  const r = reto();
  const vivo = !!r && (etapa === "probar" || etapa === "explicar");
  const c = r?.controles ?? {};
  const [vmin, vmax] = r?.vRango ?? [V_MIN, V_MAX];
  slider.min = String(vmin); slider.max = String(vmax);
  slider.value = String(s.vFuente);
  slider.disabled = !vivo || !r?.vRango;
  $("v-sal").textContent = volt(s.vFuente);
  $("r-fija").textContent = s.ocultaValor ? "" : `Resistencia fija: ${ohm(s.ohmios)}`;
  // Fase 3: sin controles genéricos; la paleta aparece solo al probar en los retos de pintar.
  const f3 = !!fase().tablaColores;
  const paleta = r?.prueba === "pintar" && etapa === "probar";
  $("ctl-generico").hidden = f3;
  $("paleta").hidden = !paleta;
  $("controles").hidden = f3 && !paleta;
  $("tabla-colores").hidden = !f3;
  const bandasOk = pint.b.every(Boolean);
  document.querySelectorAll<HTMLButtonElement>("#paleta button[data-banda]").forEach((b) => b.setAttribute("aria-checked", String(pint.b[Number(b.dataset.banda)] === b.dataset.color)));
  $<HTMLButtonElement>("leer-valor").disabled = !bandasOk;
  const v = bandasOk ? valorDeBandas(...(pint.b as [ColorBanda, ColorBanda, ColorBanda])) : null;
  $("valor-leido").textContent = pint.leido && v !== null ? `Valor leído: ${ohm(v)} (±10 %)` : "";
  const bv = document.getElementById("btn-verificar") as HTMLButtonElement | null;
  if (bv) bv.disabled = r?.prueba === "pintar" && !bandasOk;
  const bc = document.getElementById("btn-colocar") as HTMLButtonElement | null;
  if (bc) bc.disabled = pint.activo;
  document.querySelectorAll<HTMLButtonElement>("#colores button").forEach((b) => {
    b.setAttribute("aria-checked", String(b.dataset.color === s.color));
    b.disabled = !vivo || !c.color;
  });
  $<HTMLButtonElement>("invertir").disabled = !vivo || !c.invertir;
  $("invertir").setAttribute("aria-pressed", String(s.ledInvertido));
  $<HTMLButtonElement>("reemplazar").disabled = !vivo || !s.ledDañado;
  $<HTMLButtonElement>("reemplazar-r").disabled = !vivo || !s.resDañada;
  $("puente").hidden = !c.puente;
  $<HTMLButtonElement>("puente").disabled = !vivo;
  $("puente").setAttribute("aria-pressed", String(s.ledPuenteado));
}

function render() {
  const vf = LED_VF[s.color];
  const entrada = { vFuente: s.vFuente, ledVf: vf, ledInvertido: s.ledInvertido, ohmios: s.ohmios, ledDañado: s.ledDañado, resDañada: s.resDañada, ledPuenteado: s.ledPuenteado };
  const rt = reto();
  // En los retos de la fase 3 el circuito solo se activa al pulsar «Verificar» o «Colocar».
  const midiendo = !!rt && etapa !== "predecir" && (!rt.prueba || pint.activo);
  let r = solveSerie(entrada);
  if (midiendo && !rt.prueba) { // el daño es permanente hasta reemplazar la pieza; si ambos se pasan, el LED (30 mA) cede antes
    if (r.estado === "danado" && !s.ledDañado && !s.ledPuenteado) {
      s.ledDañado = true;
      s.corrienteDano = r.corriente;
      r = solveSerie({ ...entrada, ledDañado: true });
    } else if (r.estadoR === "sobrecalentada" && !s.resDañada) {
      s.resDañada = true;
      s.potenciaDano = r.potenciaR;
      r = solveSerie({ ...entrada, resDañada: true });
    }
    sg.estados.add(r.estado);
    sg.resVista ||= s.resDañada;
  }
  if (midiendo && rt.prueba) sg.estados.add(r.estado);
  ultimoR = r;
  pintarControles();
  actualizarEsquema(s, r, midiendo);
  if (midiendo) renderPanel($("panel"), s, r, vf);
  else {
    const msg = !rt ? "Sin medidas en esta etapa." : etapa === "predecir" ? "Las medidas aparecen cuando confirme su predicción."
      : rt.prueba === "pintar" ? "El circuito se activa al pulsar «Verificar»." : "El circuito se activa al pulsar «Colocar en el circuito».";
    $("panel").innerHTML = `<h2>Ley de Ohm</h2><p class="vacio">${msg}</p>`;
  }
  pintarFicha(r, midiendo);
  const ver = document.getElementById("btn-explicar") as HTMLButtonElement | null;
  if (ver && rt) ver.disabled = !rt.listo(sg, s);
  const cont = document.getElementById("btn-continuar") as HTMLButtonElement | null;
  if (cont && rt) cont.hidden = !puedeContinuarSinLograr(rt, sg);
}

// ---------- Eventos ----------
const consigna = $("consigna");
consigna.addEventListener("change", () => {
  consigna.querySelector<HTMLButtonElement>("[data-accion=confirmar], [data-accion=responder-trivia]")?.removeAttribute("disabled");
});
/** Traslada lo pintado al circuito: sin valor leído ni verificado, el valor queda oculto. */
function aplicarPintura() {
  const r = reto();
  if (!r?.prueba) return;
  if (r.prueba === "colocar") { s.ocultaValor = !pint.activo; return; }
  const v = pint.b.every(Boolean) ? valorDeBandas(...(pint.b as [ColorBanda, ColorBanda, ColorBanda])) : null;
  s.bandas = [...pint.b, "plateado"];
  s.ohmios = (pint.activo || pint.leido) && v !== null ? v : 1e12; // marcador de «aún sin resistencia»: no se muestra ni se mide
  s.ocultaValor = !(pint.leido || pint.activo);
}

function verificarPintura(r: Reto) {
  const v = valorDeBandas(...(pint.b as [ColorBanda, ColorBanda, ColorBanda]));
  if (v === null) return;
  sg.intentos++; pint.activo = true;
  aplicarPintura(); render();
  const res = ultimoR!;
  const ok = cumple(r, res);
  if (ok) sg.verificado = true;
  const comercial = esE12(v) ? "" : ` Valor no comercial; el más cercano de la serie E12 es ${ohm(e12Cercano(v))}.`;
  const potencia = r.pMax !== undefined && res.potenciaR > r.pMax ? ` La resistencia disipa ${watt(res.potenciaR)}, más de los ${watt(r.pMax)} que admite.` : "";
  const led = res.estado === "correcto" ? `El LED queda en brillo correcto (${amp(res.corriente)}).`
    : `Con ${ohm(v)}: ${TXT_ESTADO[res.estado]} (${amp(res.corriente)}).`;
  $("msg-verificar").textContent = `${led}${potencia}${comercial}${ok ? " Cumple el objetivo." : " Cambie las bandas y verifique de nuevo."}`;
  render();
}

const elegida = () => Number(consigna.querySelector<HTMLInputElement>("input[type=radio]:checked")?.value);

consigna.addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-accion]");
  if (!b || b.disabled) return;
  const r = reto();
  switch (b.dataset.accion) {
    case "confirmar": // la predicción queda fijada antes de poder tocar el circuito
      pred = elegida(); etapa = "probar";
      if (r?.prueba === "pintar") { pint = { b: [null, null, null], leido: false, activo: false }; aplicarPintura(); }
      pintarConsigna(); render(); break;
    case "verificar": {
      if (!r) break;
      if (r.prueba === "pintar") { verificarPintura(r); break; }
      sg.intentos++;
      const res = ultimoR!;
      if (cumple(r, res)) sg.verificado = true;
      $("msg-verificar").textContent = res.estado === "correcto"
        ? `Con ${volt(s.vFuente)} el LED queda en brillo correcto.`
        : `Con ${volt(s.vFuente)}: ${TXT_ESTADO[res.estado]}. Ajuste la tensión y verifique de nuevo.`;
      render(); break;
    }
    case "colocar": { // 3.1: se coloca la resistencia leída y se mide
      if (pint.activo) break;
      sg.intentos = 1; sg.verificado = true; pint.activo = true;
      aplicarPintura(); render();
      $("msg-verificar").textContent = `Resistencia colocada: circulan ${amp(ultimoR!.corriente)}.`;
      break;
    }
    case "ver-resultados": pintarResultados(); dialogo.showModal(); break;
    case "explicar": case "continuar-sin-lograr": {
      if (!r) break;
      rendido = b.dataset.accion === "continuar-sin-lograr";
      registro.registrar({ fase: r.fase, reto: r.id, concepto: r.concepto, prediccion: r.opciones[pred]!, correcta: pred === r.correcta, intentos: Math.max(1, sg.intentos), ms: Date.now() - t0, pistasUsadas: pistas, ...(rendido && { rendido }) });
      etapa = "explicar"; pintarTodo(); break;
    }
    case "responder-trivia": {
      const p = pregunta()!;
      respTrivia = elegida();
      registro.registrar({ fase: fase().id, reto: p.id, concepto: p.concepto, prediccion: p.opciones[respTrivia]!, correcta: respTrivia === p.correcta, intentos: 1, ms: Date.now() - t0, pistasUsadas: 0 });
      pintarTodo(); break;
    }
    case "siguiente": paso++; entrarPaso(); break;
    case "ir-fase": if (puedeAbrir(Number(b.dataset.fase) - 1, FASES, modo, hechos())) irAFase(Number(b.dataset.fase) - 1); break;
    case "repetir": paso = 0; entrarPaso(); break;
  }
});

$("paleta").addEventListener("click", (e) => {
  const b = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-banda]");
  if (b) {
    pint.b[Number(b.dataset.banda)] = b.dataset.color as ColorBanda;
    pint.leido = false; pint.activo = false;
    const m = document.getElementById("msg-verificar"); if (m) m.textContent = "";
    aplicarPintura(); render();
  } else if ((e.target as HTMLElement).closest("#leer-valor")) { pint.leido = true; aplicarPintura(); render(); }
});

$("fases").addEventListener("click", (e) => {
  const i = Number((e.target as HTMLElement).closest<HTMLButtonElement>("button[data-fase]")?.dataset.fase) - 1;
  if (i >= 0 && i !== faseIdx && puedeAbrir(i, FASES, modo, hechos())) irAFase(i);
});

const chkModo = $<HTMLInputElement>("modo-libre");
chkModo.checked = modo === "libre";
chkModo.addEventListener("change", () => {
  modo = chkModo.checked ? "libre" : "secuencial";
  try { localStorage.setItem(CLAVE_MODO, modo); } catch { /* sin almacenamiento */ }
  pintarFases();
  if (etapa === "fin") pintarConsigna();
});

const dialogo = $<HTMLDialogElement>("resultados");
const pintarResultados = () => {
  const ev = registro.eventos(), h = hechos(), puntos = puntajePorConcepto(ev);
  dialogo.innerHTML = htmlResultados({
    fases: FASES.map((f) => ({ id: f.id, titulo: f.titulo, puntos: puntajeFase(ev, f).puntos, max: maxFase(f), completa: faseCompleta(f, h) })),
    conceptos: registro.resumen().map((r) => ({ ...r, puntos: puntos.find((p) => p.concepto === r.concepto)! })),
    total: ev.length,
  });
};
$("ver-resultados").addEventListener("click", () => { pintarResultados(); dialogo.showModal(); });
dialogo.addEventListener("click", (e) => {
  const a = (e.target as HTMLElement).closest<HTMLButtonElement>("button[data-accion]")?.dataset.accion;
  if (a === "cerrar-resultados") dialogo.close();
  if (a === "borrar-resultados" && confirm("¿Borrar todas las respuestas registradas? No se puede deshacer.")) { registro.reiniciar(); dialogo.close(); irAFase(0); }
});

slider.addEventListener("input", () => { s.vFuente = Number(slider.value); sg.vMovida = true; render(); });
$("colores").addEventListener("click", (e) => {
  const c = (e.target as HTMLElement).closest<HTMLButtonElement>("button")?.dataset.color as ColorLed | undefined;
  if (c) { s.color = c; sg.colores.add(c); render(); }
});
$("invertir").addEventListener("click", () => { s.ledInvertido = !s.ledInvertido; render(); });
$("reemplazar").addEventListener("click", () => { s.ledDañado = false; s.corrienteDano = 0; render(); });
$("reemplazar-r").addEventListener("click", () => { s.resDañada = false; s.potenciaDano = 0; render(); });
$("puente").addEventListener("click", () => { s.ledPuenteado = !s.ledPuenteado; render(); });

// Pod: la elección es solo estética; con progreso guardado se entra directo con el pod guardado (o el A).
const seleccion = crearSeleccion($<HTMLDialogElement>("seleccion"), (v) => { guardarVariante(almacen(), v); franja.cambiarVariante(v); });

// Primera fase abierta con trabajo pendiente; si todo está hecho, el cierre de la última fase.
{
  const h = hechos();
  const i = FASES.findIndex((f, k) => !faseCompleta(f, h) && puedeAbrir(k, FASES, modo, h));
  irAFase(i < 0 ? FASES.length - 1 : i);
}
if (primeraVez) seleccion.abrir(0, false);
