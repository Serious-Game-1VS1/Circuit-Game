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
import { compuerta } from "./retos/compuerta";
import { compuertaMaestro } from "./retos/compuertaMaestro";
import { compuertaTecnico } from "./retos/compuertaTecnico";
import { aislar, buscador, creaTabla, DEFS, type Mesa, type Vista } from "./retos/dibujo";
import type { Vista as Lamparas } from "./vista";
import { tripulacion, type Tripulacion } from "./retos/accidentes";
import { enunciado, logro, MARCO, moverNave, naveSrc, NOMBRE } from "./retos/marco";
import { placa } from "./retos/placa";
import { reparacion } from "./retos/reparacion";
import { reparacionTecnico } from "./retos/reparacionTecnico";
import { voltaje } from "./retos/voltaje";
import { voltajeTecnico } from "./retos/voltajeTecnico";
import { esMaestro, esTecnico } from "../../spike/src/engine/ejercicios";
import { naveDeCarrera, naveRival } from "./perfil";
import "./retos/retos.css";
import type { Verdict, ZonaView } from "../../spike/src/protocol";

/** Lo que se ve el circuito funcionando antes de despachar el nivel (la nave avanza un tramo). */
const EXITO_MS = 2600;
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
  /** Pistas ya dadas en este pod (la lista del aviso). */
  private dadas: string[] = [];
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
    this.events.once("shutdown", () => { window.removeEventListener("beforeunload", avisa); this.tripu?.quitar(); this.tripu = undefined; this.raiz?.remove(); this.raiz = undefined; this.vista = undefined; });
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
    this.$("hudTabla").onclick = () => {
      sonar("clic");
      const t = this.vista?.tabla; // la mecánica puede traer su propia tabla (voltaje: cómo medir)
      if (t) this.modal(t.titulo, t.html);
      else creaTabla(this.modal("TABLA DE COLORES", `<p>Franjas 1 y 2: cifras. Franja 3: multiplicador.</p><div class="tabla mult" id="hudColores"></div>`).querySelector("#hudColores")!, () => {});
    };
    // como en la versión desplegada: el botón abre un aviso con las pistas ya dadas (la primera vez, o con un diagnóstico nuevo, da una); no pausa el reto
    this.$("hudPista").onclick = (ev) => { sonar("clic"); if (this.vista?.costoPista) return this.avisoPagadas(); this.avisoPistas(!this.dadas.length || (ev.currentTarget as HTMLElement).classList.contains("nueva")); };
    const alias = this.net.estado.alias;
    const mia = naveDeCarrera(alias || "Aprendiz", true);
    this.$<HTMLImageElement>("hudNave").src = naveSrc(mia, "reparado_0");
    this.$<HTMLImageElement>("hudNaveTu").src = naveSrc(mia, "carrera_0");
  }

  /** Aviso arriba con la lista de pistas dadas; `otra` pide la siguiente. OTRA PISTA añade una, ENTENDIDO lo cierra. */
  private avisoPistas(otra: boolean) {
    const z = this.zona, aviso = this.$("hudAviso");
    if (!z || z.reparada || !this.vista) return;
    const d = this.vista.diagnostico?.(); // primero qué falla ahora; después las pistas del nivel
    if (otra) {
      const t = d && !this.dadas.includes(d) ? d : this.vista.pista(++this.pistas);
      // cada pista nueva cuenta (antes solo la primera del nivel: «1 pista» con 3 vistas); las últimas se repiten: no se apilan ni cuentan
      if (!this.dadas.includes(t)) { this.dadas.push(t); this.net.dominio = anotarPista(this.net.dominio, z.circuito); }
    } else if (d && this.dadas.at(-1) !== d) this.dadas = [...this.dadas.filter((t) => t !== d), d]; // al reabrir, la del estado actual (no la vieja)
    this.$("hudPista").classList.remove("nueva"); this.$("hudCartel").hidden = true;
    // con diagnóstico, la última (lo que falla ahora) va primero; `reversed` numera hacia atrás para que cada pista conserve su número
    // la siguiente que daría OTRA PISTA; si ya está dada, no quedan más (vuelve a haberla si cambia el diagnóstico)
    // preguntar no pide: pista() puede dibujar en la placa (la idea), así que se usa quedaPista si la vista la tiene
    const hay = (!!d && !this.dadas.includes(d)) || (this.vista.quedaPista?.(this.dadas) ?? !this.dadas.includes(this.vista.pista(this.pistas + 1)));
    aviso.innerHTML = `<h2>PISTAS</h2><ol${d !== undefined ? " reversed" : ""}></ol><div><button class="otro" id="hudOtra"${hay ? "" : " disabled"}>${hay ? "OTRA PISTA" : "NO HAY MÁS PISTAS"}</button><button id="hudEntendido">ENTENDIDO</button></div>`;
    aviso.querySelector("ol")!.append(...(d !== undefined ? [...this.dadas].reverse() : this.dadas).map((t) => Object.assign(document.createElement("li"), { textContent: t })));
    aviso.hidden = false;
    if (this.vista.margen) this.$("hudCuerpo").inert = true; // ya, sin esperar al cuadro de update(): un toque rápido no cablea con el reloj parado
    aviso.querySelector<HTMLButtonElement>("#hudOtra")!.onclick = () => { sonar("clic"); this.avisoPistas(true); };
    aviso.querySelector<HTMLButtonElement>("#hudEntendido")!.onclick = () => { aviso.hidden = true; };
    aviso.scrollTop = d !== undefined ? 0 : aviso.scrollHeight;
  }

  /**
   * Pistas con coste (placa Experto): el aviso dice lo que cuestan ANTES de pedirlas; al pedir una, el árbitro cobra («pista» → «pista-cobrada»)
   * y solo entonces se muestra. Si no la da (quedan 30 s o menos), se ve su motivo (`nota`). No se renuevan solas.
   */
  private avisoPagadas(nota = "") {
    const z = this.zona, aviso = this.$("hudAviso"), c = this.vista?.costoPista;
    if (!z || z.reparada || !this.vista || !c) return;
    const hay = this.dadas.length > 0, queda = () => this.vista?.quedaPista?.(this.dadas) ?? true, otra = queda();
    this.$("hudCartel").hidden = true;
    aviso.innerHTML = `<h2>PISTAS</h2><ol></ol><p></p><div>${otra ? `<button class="otro" id="hudOtra">${hay ? "OTRA" : "PEDIR"} PISTA (+${c} s)</button>` : ""}<button id="hudEntendido">${hay ? "ENTENDIDO" : "CANCELAR"}</button></div>`;
    aviso.querySelector("ol")!.append(...this.dadas.map((t) => Object.assign(document.createElement("li"), { textContent: t })));
    aviso.querySelector("p")!.textContent = nota || (otra ? `Cada pista cuesta ${c} s del tiempo del nivel.` : "No hay otra pista hasta que cambies algo en la placa.");
    aviso.hidden = false;
    aviso.querySelector<HTMLButtonElement>("#hudEntendido")!.onclick = () => { aviso.hidden = true; };
    if (otra) aviso.querySelector<HTMLButtonElement>("#hudOtra")!.onclick = async () => {
      if (this.pidiendo) return;
      if (!queda()) return this.avisoPagadas(); // la placa cambió con el aviso abierto: no se cobra
      this.pidiendo = true; sonar("clic");
      const clave = this.clave, r = await this.net.pedirPista();
      this.pidiendo = false;
      if (clave !== this.clave || !this.vista || this.zona?.reparada) return; // el nivel cambió mientras tanto
      if (typeof r === "string") return this.avisoPagadas(r);
      if (r.podRestanteMs === undefined) this.podDesde -= r.multaMs; // práctica (sin cuenta atrás): el tiempo del nivel sube lo cobrado
      const t = this.vista.pista(++this.pistas, this.dadas);
      if (!this.dadas.includes(t)) { this.dadas.push(t); this.net.dominio = anotarPista(this.net.dominio, z.circuito); }
      this.avisoPagadas();
      aviso.scrollTop = aviso.scrollHeight;
    };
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

  /** "bien" e "info" se van solos; "fallo", o cualquiera con `nota`, queda hasta tocarlo (como en los bocetos) y entonces llama a `alTocar`. */
  private cartel(titulo: string, detalle: string, tipo: "bien" | "info" | "fallo" = "fallo", nota?: string, alTocar?: () => void) {
    const c = this.$("hudCartel"), fijo = tipo === "fallo" || !!nota;
    c.innerHTML = `${titulo}<small></small>${nota ? "<small></small>" : ""}`;
    [detalle, nota].forEach((t, k) => { if (t) c.querySelectorAll("small")[k]!.textContent = t; });
    c.className = `cartel ${tipo}${fijo ? " fijo" : ""}`; c.hidden = false;
    // compuerta Novato: el cartel empieza en la franja de llegada (encima de la puerta), nunca más abajo: a 360×640 tapaba los bornes de arriba
    const ll = this.$("hudCuerpo").querySelector<HTMLElement>(".cpn #llegada:not([hidden])");
    c.style.top = ll && c.offsetParent ? `${ll.getBoundingClientRect().top - c.offsetParent.getBoundingClientRect().top}px` : "";
    c.onclick = fijo ? () => { c.hidden = true; alTocar?.(); } : null;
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
    this.clave = `${p.pod!.numero}-${z.zona}`; this.podDesde = ahoraJuego(); this.despacharEn = 0; this.pistas = 0; this.dadas = [];
    this.cola = []; this.enVuelo = undefined; this.veredictoVisto = p.vistas[z.zona];
    const cuerpo = this.$("hudCuerpo");
    cuerpo.innerHTML = ""; cuerpo.scrollTop = 0;
    this.$("hudCapa").hidden = this.$("hudAviso").hidden = true;
    this.$("hudPista").classList.remove("nueva");
    this.vista = crear(cuerpo, z, this.mesaDe(z), this);
    this.tripu?.quitar(); this.tripu = tripulacion(this.raiz!.querySelector<HTMLElement>(".bahia")!, e.tipo);
    this.$("hudTabla").setAttribute("aria-label", this.vista.tabla?.titulo ?? "Tabla de colores");
    this.$("hudTabla").textContent = this.vista.tabla ? "MEDIR" : "COLORES"; // el botón dice lo que abre (voltaje: cómo medir)
    this.$("hudTabla").hidden = !!this.vista.sinTabla;
    const costo = this.vista.costoPista, bp = this.$("hudPista"), rotulo = costo ? `💡<br>+${costo} s` : "💡<br>PISTA"; // Experto: el botón avisa lo que cuesta
    if (bp.innerHTML !== rotulo) { bp.innerHTML = rotulo; if (costo) bp.setAttribute("aria-label", `Pista: cuesta ${costo} s`); else bp.removeAttribute("aria-label"); }
    // la META queda siempre a la vista en la bahía
    const texto = this.$("hudTexto"), nombre = this.vista.nombre ?? NOMBRE[e.tipo];
    texto.textContent = `NIVEL ${p.pod!.numero} · ${nombre}`;
    const meta = enunciado(this.vista);
    if (meta) texto.append(Object.assign(document.createElement("small"), { textContent: meta }));
    this.avisoLimite = false;
    if (enojado) { // nivel perdido por tiempo: cartel que queda hasta tocarlo y 1,5 s sin toques al tablero nuevo
      this.bloqueoHasta = ahoraJuego() + 1500;
      this.cartel("¡SE ACABÓ EL TIEMPO!", `El nivel ${p.pod!.numero - 1} quedó sin superar. Ahora vas al nivel ${p.pod!.numero} de ${p.total}: ${nombre}.`, "fallo");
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
      this.despacharEn = l.nota ? Infinity : ahoraJuego() + EXITO_MS; // con nota, el despacho espera a que la toquen
      this.$("hudCapa").hidden = this.$("hudAviso").hidden = true;
      this.$("hudPista").classList.remove("nueva");
      this.cartel(l.titulo, l.texto, "bien", l.nota, () => { this.despacharEn = ahoraJuego(); });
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
    moverNave(this.$("hudNaveTu"), hechos, p.total);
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
    poner("hudLimite", p.podLimite ? (quedan === 0 ? (enPrueba ? `Tiempo agotado: la prueba debe acabar en ${cierra} s` : enPrueba === false ? `Tiempo agotado: el nivel se cierra en ${cierra} s` : "¡Se acabó el tiempo! Cerrando el nivel…") : quedan <= AVISO_LIMITE_S ? `¡Quedan ${quedan} s para este nivel!` : `Tiempo para este nivel: ${Math.floor(quedan / 60)}:${String(quedan % 60).padStart(2, "0")}`) : "");
    if (p.podLimite && quedan > 0 && quedan <= AVISO_LIMITE_S && !this.avisoLimite && !this.despacharEn) {
      this.avisoLimite = true;
      this.cartel("¡QUEDA POCO PARA ESTE NIVEL!", `Quedan ${quedan} s. Si se acaban, pasas al nivel siguiente sin superar este.`, "info");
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
    // compuerta Novato (la única con `margen`): con las PISTAS abiertas su reloj de astronautas no corre; el límite del nivel, sí. Los demás retos siguen
    const leyendo = !this.$("hudAviso").hidden && !!this.vista!.margen;
    this.$("hudCuerpo").inert ||= leyendo; // ese reloj parado es solo para leer: no se cablea con él quieto

    if (!abierta) this.vista!.cuadro(leyendo ? 0 : paso / 1000, performance.now()); // TABLA y SALIR pausan el reto
    if (this.despacharEn && ahora >= this.despacharEn && despachable(p)) {
      if (this.podDesde) { this.net.podMs.push(ahora - this.podDesde); this.podDesde = 0; } // alimenta «contra tu récord»
      this.net.despachar();
    }
    this.pintarVivo(p);
  }
}
