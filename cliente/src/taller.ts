/**
 * Escena «Taller»: la partida (práctica, bot y 1 vs 1): 3 niveles de una mecánica. Cada nivel (un pod del árbitro) es un ejercicio (cliente/src/retos/) en una capa HTML sobre el lienzo;
 * aquí viven el marcador, el reloj, la pista, la tabla, el envío de jugadas al árbitro y el despacho. El árbitro juzga (engine/ejercicios.ts).
 */
import * as Phaser from "phaser";
import { cargarArte } from "./arte";
import { relojDeAprender } from "./accesibilidad";
import { alternarSilencio, desbloquear, silenciado, sonar } from "./audio";
import { anotarPista, anotarTanteo } from "./dominio";
import type { Net } from "./net";
import { PALETA } from "./paleta";
import { despachable, podRestante, reloj, textoRival, textoTu, type Pantalla } from "./pantalla";
import { ahoraJuego, pasoCuadro } from "./relojJuego";
import { alTocar, compuerta } from "./retos/compuerta";
import { compuertaMaestro } from "./retos/compuertaMaestro";
import { compuertaTecnico } from "./retos/compuertaTecnico";
import { aislar, buscador, CEROS, cierraAlTocar, creaTabla, DEFS, type Mesa, type Vista } from "./retos/dibujo";
import type { Vista as Lamparas } from "./vista";
import { tripulacion, type Tripulacion } from "./retos/accidentes";
import { ponTarjeta } from "./retos/resultado";
import { COMEDIA_MS, trasComedia } from "./retos/entornos";
import { ALTAVOZ, BOMBILLA, elegirPista, enunciado, esperaLogro, logro, MARCO, moverNave, MUDO, naveSrc, NOMBRE, RONDA0, topPista } from "./retos/marco";
import { placa } from "./retos/placa";
import { reparacion } from "./retos/reparacion";
import { reparacionTecnico } from "./retos/reparacionTecnico";
import { salirCapa } from "./retos/salirCapa";
import { voltaje } from "./retos/voltaje";
import { voltajeTecnico } from "./retos/voltajeTecnico";
import { esMaestro, esTecnico } from "../../spike/src/engine/ejercicios";
import { naveDeCarrera, naveRival } from "./perfil";
import "./retos/retos.css";
import type { Verdict, ZonaView } from "../../spike/src/protocol";

/** Lo que se ve el circuito funcionando antes de despachar el nivel (la nave avanza un tramo). */
const EXITO_MS = 2600, ACIERTO_MS = 4000;
/** Si una jugada no recibe respuesta en este tiempo, se vuelve a mandar. */
const SIN_RESPUESTA_MS = 5000;
/** Segundos del límite del nivel con los que sale el aviso «queda poco». */
const AVISO_LIMITE_S = 20;

const veredictoDe = (v: Lamparas): Verdict => (v.cortocircuito ? "corto" : v.quemado ? "se quema" : v.mal ? "mal" : v.aguja ?? "mal");

/**
 * Contrato del protocolo 5: cada retos/<mecanica>.ts exporta `<mecanica>(raiz, z, mesa, escena): Vista` (compuerta, reparacion, voltaje, placa).
 * `z.reto` es el ejercicio visto (su `tipo` = la mecánica); `escena` es este Taller (la placa monta Tablero3 en él). Técnico: retos/<mecanica>Tecnico.ts.
 */
function crear(raiz: HTMLElement, z: ZonaView, mesa: Mesa, escena: Phaser.Scene): Vista {
  switch (z.reto!.tipo) {
    case "compuerta": return (esMaestro(z.reto!) ? compuertaMaestro : esTecnico(z.reto!) ? compuertaTecnico : compuerta)(raiz, z, mesa, escena);
    case "reparacion": return (esTecnico(z.reto!) ? reparacionTecnico : reparacion)(raiz, z, mesa, escena);
    case "voltaje": return (esTecnico(z.reto!) ? voltajeTecnico : voltaje)(raiz, z, mesa, escena);
    case "placa": return placa(raiz, z, mesa, escena);
  }
}

export class Taller extends Phaser.Scene {
  private raiz?: HTMLDivElement;
  private vista?: Vista;
  /** Astronautas de la bahía (voltaje, placa, reparación): accidentes de adorno. */
  private tripu?: Tripulacion | null;
  private clave = "";
  private podDesde = 0;
  private ultimoCuadro = 0;
  private bloqueoHasta = 0;
  /** El aviso de «queda poco» del límite del nivel ya salió en este nivel. */
  private avisoLimite = false;
  private despacharEn = 0;
  private pistas = 0;
  /** Pistas ya dadas en este nivel (cada una cuenta una vez; con coste, la última se relee gratis). */
  private dadas: string[] = [];
  /** Momento del problema y cuántas pistas van en él (elegirPista). */
  private ronda = RONDA0;
  private envios = 0;
  /** Jugadas por mandar, en orden (cada PROBAR fallido cuenta: no se pisan). */
  private cola: string[] = [];
  private enVuelo?: { jugada: string; desde: number };
  private veredictoVisto: unknown;
  /** Pista de pago pedida al árbitro, sin respuesta todavía. */
  private pidiendo = false;

  constructor(private readonly net: Net) { super("Taller"); }
  preload() { cargarArte(this); }

  create() {
    this.clave = ""; this.vista = undefined; this.despacharEn = 0;
    if (!this.net.estado.practica) relojDeAprender(false); // bot y 1 vs 1: el reloj de la compuerta es el normal para todos
    this.add.rectangle(180, 320, 360, 640, PALETA.noche);
    this.abrir();
    // recargar o cerrar a mitad de partida la pierde: el navegador pregunta antes (en el móvil, un cambio de app no dispara esto)
    const avisa = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", avisa);
    this.events.once("shutdown", () => { window.removeEventListener("beforeunload", avisa); this.tripu?.quitar(); this.tripu = undefined; this.raiz?.remove(); this.raiz = undefined; this.vista = undefined; this.scale.updateBounds(); });
    this.pintar(this.net.estado);
  }

  private get zona(): ZonaView | undefined { const p = this.net.estado.pod; return p?.zonas.find((z) => !z.reparada) ?? p?.zonas[0]; }
  private $ = <T extends Element = HTMLElement>(id: string) => buscador(this.raiz!)<T>(id);

  private abrir() {
    const raiz = document.createElement("div");
    raiz.className = "retos";
    raiz.innerHTML = `${DEFS}${MARCO}`;
    aislar(raiz);
    raiz.addEventListener("contextmenu", (e) => e.preventDefault()); // pulsación larga en el móvil: sin menú de imagen ni de texto
    document.body.append(raiz);
    this.raiz = raiz;
    const altavoz = () => { this.$("hudSon").innerHTML = silenciado() ? MUDO : ALTAVOZ; this.$("hudSon").setAttribute("aria-label", silenciado() ? "Sonido apagado" : "Sonido"); };
    altavoz();
    this.$("hudSon").onclick = () => { desbloquear(); alternarSilencio(); altavoz(); };
    this.$("hudSalir").onclick = () => { sonar("clic"); this.salir(); };
    this.$("hudTabla").onclick = () => {
      sonar("clic");
      const t = this.vista?.tabla; // la mecánica puede traer su propia tabla (voltaje: cómo medir)
      if (t) this.modal(t.titulo, t.html);
      else creaTabla(this.modal("TABLA DE COLORES", `<p>Franjas 1 y 2: cifras. ${CEROS}</p><div class="tabla mult" id="hudColores"></div>`).querySelector("#hudColores")!, () => {});
    };
    // cada toque, UNA pista como notificación (la del momento del problema; sin cambios, otra más concreta); no pausa el reto
    // al tocar (alTocar): con otro dedo manteniendo un pulsador, el navegador no da «click» y la pista no salía
    alTocar(this.$("hudPista") as HTMLElement, () => { sonar("clic"); this.$("hudPista").classList.remove("nueva"); if (this.vista?.costoPista) return this.avisoPagadas(); this.darPista(); });
    const alias = this.net.estado.alias;
    const mia = naveDeCarrera(alias || "Aprendiz", true);
    this.$<HTMLImageElement>("hudNave").src = naveSrc(mia, "reparado_0");
    this.$<HTMLImageElement>("hudNaveTu").src = naveSrc(mia, "carrera_0");
  }

  /** Pista nueva: cuenta en el dominio y marca el nivel como «con pistas» (podio: no es «todo a la primera»). */
  private anotar(z: ZonaView) { this.net.dominio = anotarPista(this.net.dominio, z.circuito); const n = this.net.estado.pod?.numero; if (n) this.net.conPistas.add(n); }

  /** Una pista gratis, según el momento (`elegirPista`); cada texto nuevo cuenta una vez en el dominio (releer no suma). */
  private darPista() {
    const z = this.zona, v = this.vista;
    if (!z || z.reparada || !v) return;
    this.ronda = elegirPista(this.ronda, v.diagnostico?.() || "", (n) => v.pista(n, this.dadas));
    const t = this.ronda.texto;
    if (!this.dadas.includes(t)) { this.dadas.push(t); this.anotar(z); }
    this.notificar(t);
  }

  /**
   * Notificación de pista (como antes: un globo que sale, se recoge solo y se cierra con ✕). Va en la bahía bajo el enunciado,
   * sobre la nave; si no cabe (placa: bahía baja), bajo la barra de paciencia. No captura toques salvo sus botones.
   * `boton`: pedir una pista de pago; con él no se recoge sola.
   */
  private notificar(texto: string, nota = "", boton?: { rotulo: string; alTocar: () => void }) {
    const a = this.$("hudAviso"), b = a.parentElement!, o = this.$("hudTexto");
    this.$("hudCartel").hidden = true;
    if (this.vista?.pistaEnTira?.(texto, nota, boton)) { a.hidden = true; return; } // placa: la pista va en la tira de arriba
    a.innerHTML = `<p><b>${BOMBILLA}PISTA</b> </p><button class="x" id="hudEntendido" aria-label="Cerrar la pista">✕</button>${nota ? "<small></small>" : ""}${boton ? `<button class="otro" id="hudOtra">${boton.rotulo}</button>` : ""}`;
    a.querySelector("p")!.append(texto);
    if (nota) a.querySelector("small")!.textContent = nota;
    a.hidden = false;
    const top = topPista(o.offsetTop + o.offsetHeight + 4, b.clientHeight, a.scrollHeight + a.offsetHeight - a.clientHeight), enBahia = top !== null; // alto con bordes: sin ellos se cortaba la última línea
    a.style.top = `${top ?? b.offsetHeight + this.$("hudTiempo").offsetHeight + 4}px`;
    a.style.maxHeight = enBahia ? `${b.clientHeight - top - 4}px` : ""; // shortcut: una pista más alta que la bahía se desplaza dentro
    a.style.pointerEvents = enBahia ? "auto" : ""; // en la bahía solo tapa adorno (y así se desplaza si es larga); sobre la placa deja pasar los toques
    a.querySelector<HTMLButtonElement>("#hudEntendido")!.onclick = () => { a.hidden = true; };
    if (boton) a.querySelector<HTMLButtonElement>("#hudOtra")!.onclick = boton.alTocar;
    const marca = (a.dataset.n = String(Number(a.dataset.n ?? 0) + 1));
    if (!boton) window.setTimeout(() => { if (a.dataset.n === marca) a.hidden = true; }, Math.min(14000, Math.max(5000, texto.length * 65)));
  }

  /**
   * Pistas con coste (placa Experto y Maestro): la notificación dice lo que cuestan ANTES de pedirlas; al pedir una, el árbitro cobra
   * («pista» → «pista-cobrada») y solo entonces se muestra. Releer la última es gratis. Si no la da (quedan 30 s o menos), se ve su motivo (`nota`).
   */
  private avisoPagadas(nota = "") {
    const z = this.zona, c = this.vista?.costoPista;
    if (!z || z.reparada || !this.vista || !c) return;
    const ultima = this.dadas.at(-1), queda = () => this.vista?.quedaPista?.(this.dadas) ?? true, otra = queda();
    const texto = ultima ?? `Cada pista cuesta ${c} s del tiempo del nivel.`;
    const pie = nota || (otra ? (ultima ? `Otra pista cuesta ${c} s.` : "") : "No hay otra pista hasta que cambies algo en la placa.");
    this.notificar(texto, pie, otra ? { rotulo: `${ultima ? "OTRA" : "PEDIR"} +${c} s`, alTocar: async () => {
      if (this.pidiendo) return;
      if (!queda()) return this.avisoPagadas(); // la placa cambió con el aviso abierto: no se cobra
      this.pidiendo = true; sonar("clic");
      const clave = this.clave, r = await this.net.pedirPista();
      this.pidiendo = false;
      if (clave !== this.clave || !this.vista || this.zona?.reparada) return; // el nivel cambió mientras tanto
      if (typeof r === "string") return this.avisoPagadas(r);
      if (r.podRestanteMs === undefined) this.podDesde -= r.multaMs; // práctica (sin cuenta atrás): el tiempo del nivel sube lo cobrado
      const t = this.vista.pista(++this.pistas, this.dadas);
      if (!this.dadas.includes(t)) this.anotar(z);
      this.dadas = [...this.dadas.filter((d) => d !== t), t]; // la última pagada es la que se relee gratis
      this.avisoPagadas();
    } } : undefined);
  }

  /** Ventana sobre la partida; el botón CERRAR la quita. Devuelve su contenido. */
  private modal(titulo: string, cuerpo: string, botones = `<button id="hudCerrar">CERRAR</button>`) {
    const capa = this.$("hudCapa");
    capa.innerHTML = `<div role="dialog" aria-label="${titulo}"><h2>${titulo}</h2>${cuerpo}${botones}</div>`;
    capa.hidden = false;
    capa.style.top = `${this.$("hudCuerpo").offsetTop}px`; // empieza bajo la bahía: el enunciado sigue a la vista
    const cerrar = capa.querySelector<HTMLButtonElement>("#hudCerrar");
    if (cerrar) cerrar.onclick = () => { capa.hidden = true; };
    cerrar?.focus();
    return capa;
  }

  private salir() {
    const e = this.net.estado, practica = e.practica; // también se confirma: SALIR está donde se apoya el pulgar y un toque perdía el avance
    const c = salirCapa(practica, this.net.enLinea, !practica && !!e.podLimite);
    const capa = this.modal(c.titulo, c.cuerpo, c.botones);
    capa.querySelector<HTMLButtonElement>("#hudAbandonar")!.onclick = () => void (practica ? this.net.salir() : this.net.abandonar());
  }

  /** "bien" e "info" se van solos; "fallo", o cualquiera con `nota`, queda hasta tocarlo (como en los bocetos) y entonces llama a `alTocar`. */
  private cartel(titulo: string, detalle: string, tipo: "bien" | "info" | "fallo" = "fallo", nota?: string, alTocar?: () => void) {
    const c = this.$("hudCartel"), fijo = tipo === "fallo" || !!nota;
    c.innerHTML = `${titulo}<small></small>${nota ? "<small></small>" : ""}`;
    [detalle, nota].forEach((t, k) => { if (t) c.querySelectorAll("small")[k]!.textContent = t; });
    c.className = `cartel ${tipo}${fijo ? " fijo" : ""}`; c.hidden = false;
    // compuerta Novato: el cartel empieza en la franja de llegada (encima de la placa), nunca más abajo: a 360×640 tapaba los bornes de arriba
    const ll = this.$("hudCuerpo").querySelector<HTMLElement>(".cpn .arriba"); // no #llegada: se oculta al fallar, y en pantalla alta la franja ya no está donde dice el CSS
    // compuerta Técnico y Maestro: el fallo crece hacia arriba desde el borde de la escena (tapa la nave de la bahía, que es adorno); antes tapaba las filas de la tabla que hay que mirar
    const te = tipo === "fallo" && c.offsetParent ? this.$("hudCuerpo").querySelector<HTMLElement>(".cpt #esc") : null;
    c.style.top = te ? "auto" : ll && c.offsetParent ? `${ll.getBoundingClientRect().top - c.offsetParent.getBoundingClientRect().top}px` : "";
    c.style.bottom = te ? `${c.offsetParent!.getBoundingClientRect().bottom - te.getBoundingClientRect().top + 2}px` : "";
    cierraAlTocar(c, fijo ? alTocar : undefined);
    const marca = (c.dataset.n = String(Number(c.dataset.n ?? 0) + 1));
    // tiempo real (no cuadros de Phaser): con el navegador a pocos fps, «NIVEL 2 DE 3» o «FALTA COMPLETAR» se quedaban encima de lo nuevo
    if (!fijo) window.setTimeout(() => { if (c.dataset.n === marca) c.hidden = true; }, tipo === "bien" ? EXITO_MS : Math.min(8000, Math.max(2400, detalle.length * 55))); // los largos («Falta completar…») se leen enteros
  }

  private mesaDe(z: ZonaView): Mesa {
    return {
      probar: (jugada) => { this.cola.push(jugada); this.vaciar(); },
      espera: () => Math.max(0, Math.ceil((this.net.estado.esperaHasta - ahoraJuego()) / 1000)),
      conReloj: !this.net.estado.practica,
      quedaMs: () => { const p = this.net.estado; return p.podLimite ? p.podHasta - ahoraJuego() : Infinity; },
      cobrar: async () => { const r = await this.net.pedirPista(true); return typeof r === "string" ? r : null; },
      sonar: (que) => sonar(que),
      cartel: (titulo, detalle, tipo) => { if (this.clave === `${this.net.estado.pod?.numero}-${z.zona}`) this.cartel(titulo, detalle, tipo); },
      quitarFallo: () => { const c = this.$("hudCartel"); if (c.classList.contains("fallo")) c.hidden = true; },
      pistaNueva: () => this.$("hudPista").classList.add("nueva"),
      cerrarPistas: () => { this.$("hudAviso").hidden = true; },
      quitarAviso: () => { const c = this.$("hudCartel"); if (!c.classList.contains("fijo")) c.hidden = true; },
      // sin cola ni espera: el árbitro lo anota sin responder (no hay veredicto que esperar) y aquí se suma al resumen de la partida
      fallo: (motivo, quema = false) => {
        if (this.clave !== `${this.net.estado.pod?.numero}-${z.zona}` || z.reparada) return;
        this.net.dominio = anotarTanteo(this.net.dominio, z.circuito);
        this.net.probar(z.zona, `x${quema ? "!" : ":"}${motivo}#${++this.envios % 1_000_000}`);
        this.tripu?.accidente(motivo); // adorno: después de contar, sin esperar a nada
      },
      accidente: (motivo) => { if (this.clave === `${this.net.estado.pod?.numero}-${z.zona}` && !z.reparada) this.tripu?.accidente(motivo); },
      cuadrilla: (e) => { if (this.clave === `${this.net.estado.pod?.numero}-${z.zona}`) this.tripu?.estado(e); },
    };
  }

  /** Manda la jugada pendiente cuando no hay espera ni otra sin responder. */
  private vaciar() {
    const z = this.zona, ahora = ahoraJuego();
    if (this.enVuelo && ahora - this.enVuelo.desde > SIN_RESPUESTA_MS) { this.cola.unshift(this.enVuelo.jugada); this.enVuelo = undefined; }
    if (!this.cola.length || this.enVuelo || !z || z.reparada || this.net.estado.esperaHasta > ahora) return;
    this.enVuelo = { jugada: this.cola.shift()!, desde: ahora };
    this.net.probar(z.zona, `${this.enVuelo.jugada}#${++this.envios % 1_000_000}`); // «#n»: la misma jugada puede repetirse
  }

  private nuevoPod(p: Pantalla, z: ZonaView) {
    const enojado = !!this.clave && !this.despacharEn, e = z.reto!;
    this.clave = `${p.pod!.numero}-${z.zona}`; this.podDesde = ahoraJuego(); this.despacharEn = 0; this.pistas = 0; this.dadas = []; this.ronda = RONDA0;
    this.cola = []; this.enVuelo = undefined; this.veredictoVisto = p.vistas[z.zona];
    const cuerpo = this.$("hudCuerpo");
    cuerpo.innerHTML = ""; cuerpo.scrollTop = 0;
    for (const f of this.raiz!.querySelectorAll(".fantasma")) f.remove(); // la copia de una pieza que se arrastraba al cambiar de nivel vive fuera del cuerpo: sin esto se quedaba pegada
    this.$("hudCapa").hidden = this.$("hudAviso").hidden = true;
    this.$("hudPista").classList.remove("nueva");
    this.tripu?.quitar(); // antes que la vista: la compuerta les dice cómo están al dibujarse
    this.tripu = !("modo" in e) && e.tipo !== "placa" ? null : tripulacion(this.raiz!.querySelector<HTMLElement>(".bahia")!, e.tipo); // Novato lleva los suyos en su entorno (retos/entornos.ts)
    this.vista = crear(cuerpo, z, this.mesaDe(z), this);
    this.$("hudTabla").setAttribute("aria-label", this.vista.tabla?.titulo ?? "Tabla de colores");
    this.$("hudTabla").textContent = this.vista.tabla ? "MEDIR" : "COLORES"; // el botón dice lo que abre (voltaje: cómo medir)
    this.$("hudTabla").hidden = !!this.vista.sinTabla || e.tipo === "compuerta"; // en la compuerta no se leen resistencias
    const costo = this.vista.costoPista, bp = this.$("hudPista"), rotulo = `${BOMBILLA}${costo ? `+${costo} s` : "PISTA"}`; // Experto: el botón avisa lo que cuesta
    if (bp.innerHTML !== rotulo) { bp.innerHTML = rotulo; if (costo) bp.setAttribute("aria-label", `Pista: cuesta ${costo} s`); else bp.removeAttribute("aria-label"); }
    // la META queda siempre a la vista en la bahía
    const texto = this.$("hudTexto"), nombre = this.vista.nombre ?? NOMBRE[e.tipo];
    texto.textContent = `NIVEL ${p.pod!.numero} · ${nombre}`;
    const meta = enunciado(this.vista);
    if (meta) texto.append(Object.assign(document.createElement("small"), { textContent: meta }));
    this.avisoLimite = false;
    if (enojado) { // nivel perdido por tiempo: cartel que queda hasta tocarlo y 1,5 s sin toques al tablero nuevo
      this.bloqueoHasta = ahoraJuego() + 1500;
      this.cartel("¡EL CLIENTE SE FUE ENOJADO!", `El nivel ${p.pod!.numero - 1} quedó sin superar. Ahora vas al nivel ${p.pod!.numero} de ${p.total}: ${nombre}.`, "fallo");
    } else this.cartel(`NIVEL ${p.pod!.numero} DE ${p.total}`, this.vista.sub ?? nombre, "info");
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
      if (jugada !== undefined && !this.cola.length) this.vista!.veredicto(veredictoDe(v), jugada); // con otra jugada detrás, este veredicto ya es viejo
    }
    if (z.reparada && !this.despacharEn) {
      const l = this.vista?.logro?.() ?? { titulo: "¡NIVEL SUPERADO!", texto: logro(z.reto) };
      this.$("hudCapa").hidden = this.$("hudAviso").hidden = true;
      this.$("hudPista").classList.remove("nueva");
      const seccion = this.$("hudCuerpo").querySelector<HTMLElement>("section[data-tarjeta]"), seguir = () => { this.despacharEn = ahoraJuego(); };
      // los entornos de nave enseñan primero su comedia (se salta tocando) y después la tarjeta o el cartel
      const comedia = this.$("hudCuerpo").querySelector("section[data-comedia]") ? COMEDIA_MS : 0, clave = this.clave;
      const tras = (f: () => void) => { if (comedia) trasComedia(() => { if (this.clave === clave) f(); }); else f(); };
      if (seccion) { // tarjeta común (retos/resultado.ts): sigue sola a los 4 s o con su botón
        const ms = ACIERTO_MS + Number(seccion.dataset.tarjeta); // ms de más: la placa deja ver su tormenta
        this.despacharEn = ahoraJuego() + comedia + ms; this.$("hudCartel").hidden = true;
        const boton = p.pod.numero < p.total ? "SIGUIENTE NIVEL" : "VER RESULTADO";
        tras(() => { ponTarjeta(seccion, { tipo: "acierto", titulo: l.titulo, porque: l.texto, boton, autoMs: ms, alTocar: seguir }); });
      } else {
        this.despacharEn = ahoraJuego() + comedia + esperaLogro(l, EXITO_MS); // con nota, da tiempo a leerla y sigue solo (tocarla lo adelanta)
        tras(() => this.cartel(l.titulo, l.texto, "bien", l.nota, seguir));
      }
      this.tripu?.accidente("listo"); // placa: los astronautas celebran (adorno; las demás mecánicas no tienen ese motivo)
    }
    this.pintarVivo(p);
  }

  /** Marcador, reloj y barra del pod: lo que cambia con el tiempo. */
  private pintarVivo(p: Pantalla) {
    if (!p.pod) return;
    const ahora = ahoraJuego(), espera = Math.ceil((p.esperaHasta - ahora) / 1000), resta = podRestante(p, ahora);
    const poner = (id: string, t: string) => { const e = this.$(id); if (e.textContent !== t) e.textContent = t; };
    poner("hudTitulo", p.practica ? `NIVEL ${p.pod.numero}/${p.total}` : reloj(p, ahora));
    this.$("hudTitulo").parentElement!.classList.toggle("sin-reloj", p.practica); // «NIVEL 1/3» es más ancho que el reloj: sin icono cabe TABLA a 360 px
    const hechos = p.despachados - p.enojados; // un nivel perdido por tiempo pasa al siguiente pero no cuenta como resuelto
    poner("hudTu", `${textoTu(hechos, p.total)}${espera > 0 ? ` · espera ${espera} s` : ""}`);
    poner("hudRival", p.practica ? "PRÁCTICA" : p.rival?.estado === "sin-conexion" ? "SIN CONEXIÓN" : textoRival(p.rival, p.total, this.net.botDificultad));
    moverNave(this.$("hudNaveTu"), hechos + (this.vista?.avance?.() ?? 0), p.total); // del rival solo llegan los niveles resueltos (RivalView): su nave salta de tramo en tramo
    moverNave(this.$("hudNaveRival"), p.rival?.despachados ?? 0, p.total);
    const nr = this.$<HTMLImageElement>("hudNaveRival"), src = naveSrc(naveRival(p.rival?.alias, naveDeCarrera(this.net.estado.alias || "Aprendiz"), !!this.net.botDificultad), "carrera_0");
    if (!nr.src.endsWith(src)) nr.src = src;
    this.$("hudNaveRival").parentElement!.parentElement!.hidden = p.practica;
    this.$("hudTiempo").style.visibility = p.podLimite ? "visible" : "hidden";
    // el límite del nivel, con nombre y número (antes solo una barra verde que nadie sabía qué era) y un aviso cuando queda poco
    const quedan = Math.max(0, Math.ceil((p.podHasta - ahora) / 1000));
    // en 0 el árbitro aún espera unos segundos ocultos (margen de una prueba en curso): se dice que se cierra, sin prometer tiempo
    const cierra = Math.max(0, Math.ceil((p.podHasta + (this.vista?.margen ?? 0) - ahora) / 1000)); // fin real: el límite más el margen oculto del árbitro
    const enPrueba = p.podLimite && quedan === 0 ? this.vista?.agotado?.() : undefined; // compuerta: bloquea el cableado y dice si queda una prueba por acabar
    poner("hudLimite", p.podLimite ? (quedan === 0 ? (enPrueba ? `Sin paciencia: la prueba acaba en ${cierra} s` : enPrueba === false ? `Sin paciencia: se cierra en ${cierra} s` : "¡El cliente se fue enojado!") : quedan <= AVISO_LIMITE_S ? `¡Paciencia del cliente: ${quedan} s!` : `Paciencia del cliente: ${Math.floor(quedan / 60)}:${String(quedan % 60).padStart(2, "0")}`) : "");
    if (p.podLimite && quedan > 0 && quedan <= AVISO_LIMITE_S && !this.avisoLimite && !this.despacharEn) {
      this.avisoLimite = true;
      this.cartel("¡EL CLIENTE SE IMPACIENTA!", `Le quedan ${quedan} s de paciencia. Si se acaban, pasas al nivel siguiente sin superar este.`, "info");
    }
    const barra = this.$("hudBarra");
    barra.style.width = `${resta * 100}%`; barra.style.background = resta > 0.5 ? "var(--bien)" : resta > 0.2 ? "var(--aviso)" : "var(--mal)";
  }

  update() {
    const p = this.net.estado, z = this.zona;
    if (!this.raiz || p.fase !== "taller" || !p.pod || !z || `${p.pod.numero}-${z.zona}` !== this.clave) return;
    const ahora = ahoraJuego();
    this.vaciar();
    const abierta = !this.$("hudCapa").hidden;
    this.$("hudCuerpo").inert = abierta; // tampoco con el teclado: en pausa no se toca el reto
    this.$("hudCuerpo").inert ||= ahora < this.bloqueoHasta; // tras perder un nivel por tiempo, los toques que iban al tablero anterior no caen en el nuevo
    const paso = pasoCuadro(this.ultimoCuadro, ahora); this.ultimoCuadro = ahora; // tiempo real: el reloj del reto no se atrasa frente al árbitro
    if (!abierta) this.vista!.cuadro(paso / 1000, performance.now()); // TABLA y SALIR pausan el reto; la pista no (como antes de f458951: ni para ni bloquea)
    if (this.despacharEn && ahora >= this.despacharEn && despachable(p)) {
      if (this.podDesde) { this.net.podMs.push(ahora - this.podDesde); this.podDesde = 0; } // alimenta «contra tu récord»
      this.net.despachar();
    }
    this.pintarVivo(p);
  }
}
