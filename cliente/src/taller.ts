/**
 * Escena «Taller»: la partida (práctica, bot y 1 vs 1). Cada pod es un ejercicio (cliente/src/retos/) en una capa HTML sobre el lienzo;
 * aquí viven el marcador, el reloj, la pista, la tabla, el envío de jugadas al árbitro y el despacho. El árbitro juzga (engine/ejercicios.ts).
 */
import * as Phaser from "phaser";
import { cargarArte } from "./arte";
import { alternarSilencio, desbloquear, silenciado, sonar } from "./audio";
import { anotarPista } from "./dominio";
import type { Net } from "./net";
import { PALETA } from "./paleta";
import { despachable, podRestante, reloj, textoRival, textoTu, type Pantalla } from "./pantalla";
import { ahoraJuego } from "./relojJuego";
import { armar } from "./retos/armar";
import { aislar, buscador, creaTabla, DEFS, type Mesa, type Vista } from "./retos/dibujo";
import type { Vista as Lamparas } from "./vista";
import { freno } from "./retos/freno";
import { logro, MARCO, moverNave, naveRival, naveSrc, NOMBRE } from "./retos/marco";
import { medir } from "./retos/medir";
import { reparar } from "./retos/reparar";
import { voltaje } from "./retos/voltaje";
import { cargarPerfil, naveElegida } from "./perfil";
import "./retos/retos.css";
import type { EjercicioVisto } from "../../spike/src/engine/ejercicios";
import type { Verdict, ZonaView } from "../../spike/src/protocol";

/** Lo que se ve el circuito funcionando antes de despachar el pod. */
const EXITO_MS = 2600;
/** Si una jugada no recibe respuesta en este tiempo, se vuelve a mandar. */
const SIN_RESPUESTA_MS = 5000;

const veredictoDe = (v: Lamparas): Verdict => (v.cortocircuito ? "corto" : v.quemado ? "se quema" : v.mal ? "mal" : v.aguja ?? "mal");

function crear(raiz: HTMLElement, z: ZonaView, mesa: Mesa): Vista {
  const e = z.reto!;
  switch (e.tipo) {
    case "freno": return freno(raiz, e, mesa, z.progreso ?? 0);
    case "reparar": return reparar(raiz, e, mesa);
    case "medir": return medir(raiz, e, z.medidasRestantes ?? 3, mesa);
    case "voltaje": return voltaje(raiz, e, mesa);
    case "armar": return armar(raiz, e, mesa);
  }
}

export class Taller extends Phaser.Scene {
  private raiz?: HTMLDivElement;
  private vista?: Vista;
  private clave = "";
  private podDesde = 0;
  private despacharEn = 0;
  private pistas = 0;
  /** Pistas ya dadas en este pod (la lista del aviso). */
  private dadas: string[] = [];
  private envios = 0;
  private cola?: string;
  private enVuelo?: { jugada: string; desde: number };
  private veredictoVisto: unknown;
  private midiendo?: { seq: number; desde: number };

  constructor(private readonly net: Net) { super("Taller"); }
  preload() { cargarArte(this); }

  create() {
    this.clave = ""; this.vista = undefined; this.despacharEn = 0;
    this.add.rectangle(180, 320, 360, 640, PALETA.noche);
    this.abrir();
    // recargar o cerrar a mitad de partida la pierde: el navegador pregunta antes (en el móvil, un cambio de app no dispara esto)
    const avisa = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", avisa);
    this.events.once("shutdown", () => { window.removeEventListener("beforeunload", avisa); this.raiz?.remove(); this.raiz = undefined; this.vista = undefined; });
    this.pintar(this.net.estado);
  }

  private get zona(): ZonaView | undefined { const p = this.net.estado.pod; return p?.zonas.find((z) => !z.reparada) ?? p?.zonas[0]; }
  private $ = <T extends Element = HTMLElement>(id: string) => buscador(this.raiz!)<T>(id);

  private abrir() {
    const raiz = document.createElement("div");
    raiz.className = "retos";
    raiz.innerHTML = `${DEFS}${MARCO}`;
    aislar(raiz);
    document.body.append(raiz);
    this.raiz = raiz;
    const altavoz = () => { this.$("hudSon").textContent = silenciado() ? "🔇" : "🔊"; };
    altavoz();
    this.$("hudSon").onclick = () => { desbloquear(); alternarSilencio(); altavoz(); };
    this.$("hudSalir").onclick = () => { sonar("clic"); this.salir(); };
    this.$("hudTabla").onclick = () => { sonar("clic"); creaTabla(this.modal("TABLA DE COLORES", `<p>Franja 1 y 2: cifras. Franja 3: multiplicador.</p><div class="tabla mult" id="hudColores"></div>`).querySelector("#hudColores")!, () => {}); };
    // como en la versión desplegada: el botón abre un aviso con las pistas ya dadas (la primera vez da una); no pausa el reto
    this.$("hudPista").onclick = () => { sonar("clic"); this.avisoPistas(!this.dadas.length); };
    const alias = this.net.estado.alias;
    const mia = naveElegida(cargarPerfil(alias || "Aprendiz"));
    this.$<HTMLImageElement>("hudNave").src = naveSrc(mia, "reparado_0");
    this.$<HTMLImageElement>("hudNaveTu").src = naveSrc(mia, "carrera_0");
  }

  /** Aviso arriba con la lista de pistas dadas; `otra` pide la siguiente. OTRA PISTA añade una, ENTENDIDO lo cierra. */
  private avisoPistas(otra: boolean) {
    const z = this.zona, aviso = this.$("hudAviso");
    if (!z || z.reparada || !this.vista) return;
    if (otra) {
      if (!this.pistas) this.net.dominio = anotarPista(this.net.dominio, z.circuito);
      const t = this.vista.pista(++this.pistas);
      if (t !== this.dadas.at(-1)) this.dadas.push(t); // las últimas se repiten: no se apilan
    }
    aviso.innerHTML = `<h2>PISTAS</h2><ol></ol><div><button class="otro" id="hudOtra">OTRA PISTA</button><button id="hudEntendido">ENTENDIDO</button></div>`;
    aviso.querySelector("ol")!.append(...this.dadas.map((t) => Object.assign(document.createElement("li"), { textContent: t })));
    aviso.hidden = false;
    aviso.querySelector<HTMLButtonElement>("#hudOtra")!.onclick = () => { sonar("clic"); this.avisoPistas(true); };
    aviso.querySelector<HTMLButtonElement>("#hudEntendido")!.onclick = () => { aviso.hidden = true; };
    aviso.scrollTop = aviso.scrollHeight;
  }

  /** Ventana sobre la partida; el botón CERRAR la quita. Devuelve su contenido. */
  private modal(titulo: string, cuerpo: string, botones = `<button id="hudCerrar">CERRAR</button>`) {
    const capa = this.$("hudCapa");
    capa.innerHTML = `<div role="dialog" aria-label="${titulo}"><h2>${titulo}</h2>${cuerpo}${botones}</div>`;
    capa.hidden = false;
    const cerrar = capa.querySelector<HTMLButtonElement>("#hudCerrar");
    if (cerrar) cerrar.onclick = () => { capa.hidden = true; };
    cerrar?.focus();
    return capa;
  }

  private salir() {
    if (this.net.estado.practica) return void this.net.salir();
    const capa = this.modal("¿SALIR DE LA PARTIDA?", `<p>${this.net.enLinea ? "Tu rival gana la partida." : "La partida contra el bot se pierde."}</p>`, `<button id="hudCerrar">SEGUIR JUGANDO</button><button class="otro" id="hudAbandonar">SALIR</button>`);
    capa.querySelector<HTMLButtonElement>("#hudAbandonar")!.onclick = () => void this.net.abandonar();
  }

  private cartel(titulo: string, detalle: string, bien = false) {
    const c = this.$("hudCartel");
    c.innerHTML = `${titulo}<small></small>`; c.querySelector("small")!.textContent = detalle;
    c.className = bien ? "cartel bien" : "cartel"; c.hidden = false;
    const marca = (c.dataset.n = String(Number(c.dataset.n ?? 0) + 1));
    this.time.delayedCall(bien ? EXITO_MS : 1200, () => { if (c.dataset.n === marca) c.hidden = true; });
  }

  private mesaDe(z: ZonaView): Mesa {
    return {
      probar: (jugada) => { this.cola = jugada; this.vaciar(); },
      espera: () => Math.max(0, Math.ceil((this.net.estado.esperaHasta - ahoraJuego()) / 1000)),
      medir: (punto, modo) => { this.midiendo = { seq: this.net.medir(z.zona, "ninguna", modo, punto), desde: ahoraJuego() }; },
      sonar: (que) => sonar(que),
    };
  }

  /** Manda la jugada pendiente cuando no hay espera ni otra sin responder. */
  private vaciar() {
    const z = this.zona, ahora = ahoraJuego();
    if (this.enVuelo && ahora - this.enVuelo.desde > SIN_RESPUESTA_MS) { this.cola ??= this.enVuelo.jugada; this.enVuelo = undefined; }
    if (!this.cola || this.enVuelo || !z || z.reparada || this.net.estado.esperaHasta > ahora) return;
    this.enVuelo = { jugada: this.cola, desde: ahora }; this.cola = undefined;
    this.net.probar(z.zona, `${this.enVuelo.jugada}#${++this.envios % 1_000_000}`); // «#n»: la misma jugada puede repetirse
  }

  private nuevoPod(p: Pantalla, z: ZonaView) {
    const enojado = !!this.clave && !this.despacharEn, e = z.reto!;
    this.clave = `${p.pod!.numero}-${z.zona}`; this.podDesde = ahoraJuego(); this.despacharEn = 0; this.pistas = 0; this.dadas = [];
    this.cola = undefined; this.enVuelo = undefined; this.midiendo = undefined; this.veredictoVisto = p.vistas[z.zona];
    const cuerpo = this.$("hudCuerpo");
    cuerpo.innerHTML = ""; cuerpo.scrollTop = 0;
    this.$("hudCapa").hidden = this.$("hudAviso").hidden = true;
    this.$("hudTexto").textContent = NOMBRE[e.tipo];
    this.vista = crear(cuerpo, z, this.mesaDe(z));
    this.cartel(`POD ${p.pod!.numero} DE ${p.total}`, `${enojado ? "Se acabó el tiempo del pod anterior. " : ""}${NOMBRE[e.tipo]}`);
  }

  pintar(p: Pantalla) {
    const z = this.zona;
    if (!this.raiz || p.fase !== "taller" || !p.pod || !z?.reto) return;
    if (`${p.pod.numero}-${z.zona}` !== this.clave) this.nuevoPod(p, z);
    this.net.mejorRacha = Math.max(this.net.mejorRacha, p.racha);
    const v = p.vistas[z.zona];
    if (v && v !== this.veredictoVisto) {
      this.veredictoVisto = v;
      const jugada = this.enVuelo?.jugada;
      this.enVuelo = undefined;
      if (jugada !== undefined) this.vista!.veredicto(veredictoDe(v), jugada);
    }
    if (z.reparada && !this.despacharEn) {
      this.despacharEn = ahoraJuego() + EXITO_MS;
      this.$("hudCapa").hidden = this.$("hudAviso").hidden = true;
      this.cartel("¡POD REPARADO!", logro(z.reto), true);
    }
    this.pintarVivo(p);
  }

  /** Marcador, reloj y barra del pod: lo que cambia con el tiempo. */
  private pintarVivo(p: Pantalla) {
    if (!p.pod) return;
    const ahora = ahoraJuego(), espera = Math.ceil((p.esperaHasta - ahora) / 1000), resta = podRestante(p, ahora);
    const poner = (id: string, t: string) => { const e = this.$(id); if (e.textContent !== t) e.textContent = t; };
    poner("hudTitulo", p.practica ? `POD ${p.pod.numero}/${p.total}` : reloj(p, ahora));
    poner("hudTu", `${textoTu(p.despachados, p.total)}${espera > 0 ? ` · espera ${espera} s` : ""}`);
    poner("hudRival", p.practica ? "PRÁCTICA" : p.rival?.estado === "sin-conexion" ? "SIN CONEXIÓN" : textoRival(p.rival, p.total, this.net.botDificultad));
    moverNave(this.$("hudNaveTu"), p.despachados, p.total);
    moverNave(this.$("hudNaveRival"), p.rival?.despachados ?? 0, p.total);
    const nr = this.$<HTMLImageElement>("hudNaveRival"), src = naveSrc(naveRival(p.rival?.alias, !!this.net.botDificultad), "carrera_0");
    if (!nr.src.endsWith(src)) nr.src = src;
    this.$("hudNaveRival").parentElement!.parentElement!.hidden = p.practica;
    this.$("hudTiempo").style.visibility = p.podLimite ? "visible" : "hidden";
    const barra = this.$("hudBarra");
    barra.style.width = `${resta * 100}%`; barra.style.background = resta > 0.5 ? "var(--bien)" : resta > 0.2 ? "var(--aviso)" : "var(--mal)";
  }

  update(_t: number, delta: number) {
    const p = this.net.estado, z = this.zona;
    if (!this.raiz || p.fase !== "taller" || !p.pod || !z || `${p.pod.numero}-${z.zona}` !== this.clave) return;
    const ahora = ahoraJuego();
    if (this.midiendo && p.medida?.seq === this.midiendo.seq && ahora - this.midiendo.desde >= (p.medida.medirMs ?? 0)) {
      this.midiendo = undefined;
      sonar("beep");
      this.vista!.medida?.(p.medida.voltios ?? 0, p.medida.punto, p.medida.restantes ?? 0, p.medida.pasa);
    }
    this.vaciar();
    const abierta = !this.$("hudCapa").hidden;
    this.$("hudCuerpo").inert = abierta; // tampoco con el teclado: en pausa no se toca el reto
    if (!abierta) this.vista!.cuadro(Math.min(delta / 1000, 0.1), performance.now()); // TABLA y SALIR pausan el reto
    if (this.despacharEn && ahora >= this.despacharEn && despachable(p)) {
      if (this.podDesde) { this.net.podMs.push(ahora - this.podDesde); this.podDesde = 0; } // alimenta «contra tu récord»
      this.net.despachar();
    }
    this.pintarVivo(p);
  }
}
