import type { ModoMedir, ClientMsg, PistaCobrada, RevanchaEstado, ServerMsg, Station } from "../../spike/src/protocol";
import type { Circuito } from "../../spike/src/protocol";
import { PhotonTransport } from "../../spike/src/transport/photon";
import type { SalaInfo, Transport } from "../../spike/src/transport/transport";
export type { SalaInfo };
import { LocalTransport } from "../../spike/src/transport/ws-client";
import { PROTOCOL_VERSION, validAlias } from "../../spike/src/protocol";
import { miClase } from "./clase";
import { modoPartida, type Mecanica, type ModoPartida, type ModoPlaca } from "../../spike/src/engine/ejercicios";
import { NOMBRE_MECANICA } from "./perfil";
import { registrar, type Dominio } from "./dominio";
import { PracticaTransport } from "./practica";
import { ContraBotTransport, type DificultadBot } from "./contraBot";
import { ahoraJuego } from "./relojJuego";
import { registrarSolo, vaciarCola } from "./envioSolo";
import { despachable, inicial, normalizarCodigo, reducir, terminada, validarEntrada, type Pantalla } from "./pantalla";

const REINTENTOS = 60; // 60 × 5 s = 5 min: la ventana de reconexión del árbitro (RECONNECT_MS)
const PAUSA_MS = 5000;
const PAUSA_ABANDONO_MS = 150;
const ESPERA_WELCOME_MS = 5000; // el welcome tarda ~0,2 s (p95 Photon): sin él, la sala a la que se vuelve ya no tiene árbitro
const dormir = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface Config {
  VITE_TRANSPORT?: string;
  VITE_PHOTON_APP_ID?: string;
  VITE_PHOTON_REGION?: string;
}

type LocationLike = { hostname: string; search: string };

export class Net {
  public estado: Pantalla = inicial();
  /** Aciertos y fallos por concepto de la partida en curso; main.ts los pasa al perfil al terminar. */
  public dominio: Dominio = {};
  /** Mejor racha de pods limpios de la partida. */
  public mejorRacha = 0;
  /** Tiempo de cada pod despachado (ms): alimenta la carrera contra tu récord. */
  public podMs: number[] = [];
  /** Última partida en solitario (práctica o contra el bot), para «OTRA VEZ» sin pasar por el menú; null en línea. */
  public ultima: { alias: string; mecanica: Mecanica; dificultad?: DificultadBot; modo?: Exclude<ModoPartida, "aprendiz"> } | null = null;
  /** Revancha abierta tras el End (árbitro con revancha): quién aceptó y hasta cuándo (reloj de `getTime`). null: no hay (árbitro viejo o apagado). */
  public revancha: { aceptan: Station[]; hasta: number } | null = null;
  public onCambio: (p: Pantalla) => void = () => {};
  private seq = 0;
  /** Pista pedida al árbitro (placa Experto) que espera su «pista-cobrada» o su rechazo. */
  private pistaPedida?: { seq: number; fin: (r: PistaCobrada | string) => void };
  private saliendo = false;
  /** Reloj de pared del último `start` (0: sin partida empezada): inicio de la partida en solitario que va al docente. */
  private inicioMs = 0;
  /** Reentrando tras recargar (`volverASala`) hasta el primer mensaje que no sea `welcome`. */
  private volviendo = false;
  private listando?: Promise<{ salas: SalaInfo[]; motivo?: string }>;
  private sala?: { codigo: string; alias: string };
  /** Duelo 1v1 en línea (ni práctica ni bot). */
  public get enLinea() { return this.transport === this.duelo; }
  /** Dificultad del bot si juegas solo (null en línea o en práctica). */
  public get botDificultad(): DificultadBot | null { return this.transport instanceof ContraBotTransport ? this.transport.dificultad : null; }
  /** Código de la sala del duelo ("" en práctica). */
  public get codigo() { return this.sala?.codigo ?? ""; }

  /** El transporte en uso: el del duelo, o el de la práctica mientras dura. */
  private transport: Transport;

  constructor(
    private readonly duelo: Transport,
    private readonly getTime: () => number = ahoraJuego,
    private readonly pausaReconectarMs = PAUSA_MS,
  ) {
    this.transport = duelo;
    this.conectar(duelo);
  }

  private conectar(transport: Transport): void {
    transport.onMessage = (message) => this.onMessage(message);
    transport.onClose = () => {
      void this.reconectar();
    };
  }

  /** Práctica en solitario (SCRUM-151): sin sala ni rival, empieza al instante. Termina con `salir()` o al completar los 3 niveles del pod. */
  public async practicar(alias: string, mecanica: Mecanica = "compuerta", modo: ModoPartida = "aprendiz"): Promise<void> {
    if (!validAlias(alias)) {
      this.poner({ ...this.estado, aviso: "El alias debe tener de 1 a 12 caracteres" });
      return;
    }
    await this.salir();
    this.reiniciarPartida();
    this.transport = new PracticaTransport(mecanica, undefined, modo);
    this.ultima = { alias: alias.trim(), mecanica, ...conModo(mecanica, modo) };
    this.conectar(this.transport);
    this.poner({ ...this.estado, practica: true }); // evita la fase Sala en el welcome
    await this.transport.join("");
    this.enviar({ t: "hello", alias: alias.trim(), version: PROTOCOL_VERSION });
  }

  /** Duelo contra un bot: como `practicar` pero la partida es un duelo (rival, start, 3 niveles, sin `practica`). */
  public async jugarSolo(alias: string, mecanica: Mecanica = "compuerta", dificultad: DificultadBot = "normal", modo: ModoPartida = "aprendiz"): Promise<void> {
    if (!validAlias(alias)) {
      this.poner({ ...this.estado, aviso: "El alias debe tener de 1 a 12 caracteres" });
      return;
    }
    await this.salir();
    this.reiniciarPartida();
    const podMsUrl = typeof location !== "undefined" ? Number(new URLSearchParams(location.search).get("podMs")) : 0;
    this.transport = new ContraBotTransport(mecanica, undefined, dificultad, { now: ahoraJuego, modo, ...(podMsUrl > 0 && { podLimitMs: podMsUrl }) }); // `?podMs=15000` acorta la cuenta atrás por pod (pruebas)
    this.ultima = { alias: alias.trim(), mecanica, dificultad, ...conModo(mecanica, modo) };
    this.conectar(this.transport);
    await this.transport.join("");
    this.saludar(alias.trim()); // con clase lleva `sesion` y `alumnoId`: el árbitro local los pone en la partida que va al docente
  }

  /** Zonas que quedaron sin reparar en pods perdidos por tiempo (para «Qué repasar»: el árbitro solo cuenta los fallos). */
  public sinTiempo: { circuito: Circuito; pod: number }[] = [];
  /** Niveles (pods) en que se abrió alguna pista: el árbitro no las cuenta (salvo Experto), el podio sí las dice. */
  public conPistas = new Set<number>();
  /** Estado de partida del cliente a cero: partida nueva (práctica, bot, duelo o revancha). */
  private reiniciarPartida(): void {
    this.mejorRacha = 0; this.podMs = [];
    this.dominio = {}; this.sinTiempo = []; this.conPistas = new Set(); this.revancha = null;
  }

  /** Revancha en línea: acepta (`si`) o se retira; el árbitro responde con «revancha-estado». */
  public pedirRevancha(si = true): void {
    this.enviar(si ? { t: "revancha" } : { t: "revancha", si: false });
  }

  /** «OTRA VEZ»: repite la última partida en solitario (mismo modo, pod, dificultad y alias) con semilla nueva. */
  public async otraVez(): Promise<void> {
    const u = this.ultima;
    if (!u) return this.salir();
    if (u.dificultad) return this.jugarSolo(u.alias, u.mecanica, u.dificultad, u.modo);
    return this.practicar(u.alias, u.mecanica, u.modo);
  }

  public async entrar(codigo: string, alias: string): Promise<void> {
    this.ultima = null;
    const aviso = validarEntrada(codigo, alias);
    if (aviso) {
      this.poner({ ...this.estado, aviso });
      return;
    }

    const sala = { codigo: normalizarCodigo(codigo), alias: alias.trim() };
    this.reiniciarPartida(); // nada de una práctica anterior en el duelo
    try {
      await this.transport.join(sala.codigo);
    } catch (e) {
      this.poner({ ...this.estado, fase: "entrar", alias: sala.alias, aviso: avisoDeJoin(e) });
      return;
    }

    this.sala = sala;
    try { sessionStorage.setItem(SALA_GUARDADA, JSON.stringify(sala)); } catch { /* sin sessionStorage (pruebas): no se reentra al recargar */ }
    this.saludar(sala.alias);
  }

  /** Tras recargar la página a mitad de un duelo: vuelve a la sala guardada (el árbitro repone la partida con el mismo alias). */
  public async volverASala(): Promise<void> {
    let s: { codigo?: unknown; alias?: unknown } | null = null;
    try { s = JSON.parse(sessionStorage.getItem(SALA_GUARDADA) ?? "null"); sessionStorage.removeItem(SALA_GUARDADA); } catch { return; }
    if (typeof s?.codigo !== "string" || typeof s.alias !== "string") return;
    this.volviendo = true;
    await this.entrar(s.codigo, s.alias);
    const sala = this.sala;
    if (!sala) { this.volviendo = false; return; } // el join falló: entrar() ya avisó
    // Carrera: el rival sale y el árbitro deja la sala justo mientras se vuelve. El join entra a la sala Photon sin árbitro, nadie contesta el hello
    // y no llega End, cierre ni error: sin welcome a tiempo, la sala se da por terminada (al menú y se suelta, si no figura «jugando 2/2»).
    setTimeout(() => { if (this.sala === sala && !this.estado.station) { this.volviendo = false; void this.salir(); } }, ESPERA_WELCOME_MS);
  }

  /**
   * Salas abiertas ahora (nunca rechaza). Sin conexión, sin soporte o pasado `esperaMs`: `salas` vacío y `motivo` con el texto para la pantalla.
   * La pantalla repite la consulta cada pocos segundos; entrar sigue siendo `entrar(codigo, alias)`.
   */
  public listarSalas(esperaMs = 5000): Promise<{ salas: SalaInfo[]; motivo?: string }> {
    return (this.listando ??= this.consultarSalas(esperaMs).finally(() => { this.listando = undefined; })); // una sola consulta a la vez
  }

  /** Pide una sala nueva de esa mecánica y entra en ella (el código queda en `codigo` para compartirlo). Devuelve el aviso si falla. */
  public async crearSala(mecanica: Mecanica, alias: string, modo: ModoPlaca = "aprendiz"): Promise<string | null> {
    const m = mecanica === "placa" ? modo : "aprendiz";
    let codigo: string;
    if (!this.duelo.nuevaSala) { // Photon: el árbitro tiene abierta una sala vacía por pod y modo (y repone otra cuando se llena): crear = ocupar esa
      const { salas, motivo } = await this.listarSalas();
      if (motivo) return motivo;
      const libre = salaVacia(salas, mecanica, m);
      if (!libre) return SIN_SALA_VACIA;
      codigo = libre.codigo;
    } else try { codigo = await this.duelo.nuevaSala(mecanica, m); } catch (e) {
      const m = e instanceof Error ? e.message : "";
      return m && !/conexión cerrada|no se pudo crear/i.test(m) ? m : SIN_CONEXION;
    }
    await this.entrar(codigo, alias);
    return this.codigo === codigo ? null : this.estado.aviso || SIN_CONEXION;
  }

  /** Cierra la conexión de lobby (panel o escena cerrados). */
  public dejarDeListar(): void {
    this.duelo.soltarLobby?.();
  }

  private async consultarSalas(esperaMs: number): Promise<{ salas: SalaInfo[]; motivo?: string }> {
    const sinConexion = { salas: [], motivo: SIN_CONEXION };
    if (!this.duelo.listar) return sinConexion;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const limite = new Promise<never>((_, no) => { timer = setTimeout(() => no(new Error("tiempo agotado")), esperaMs); });
      return { salas: await Promise.race([this.duelo.listar(), limite]) };
    } catch {
      this.duelo.soltarLobby?.(); // conexión a medias: se corta para que la próxima consulta empiece limpia
      return sinConexion;
    } finally {
      clearTimeout(timer);
    }
  }

  public async reconectar(): Promise<void> {
    const sala = this.sala;
    if (!sala || terminada(this.estado)) return;

    this.poner({ ...this.estado, aviso: "Conexión perdida: reconectando…" });
    for (let intento = 0; intento < REINTENTOS; intento++) {
      if (intento > 0) await dormir(this.pausaReconectarMs);
      if (this.sala !== sala) return;
      try {
        await this.transport.join(sala.codigo);
        if (this.sala !== sala) return;
        this.saludar(sala.alias);
        return;
      } catch {
        if (this.sala !== sala) return;
      }
    }

    this.sala = undefined;
    this.poner({
      ...inicial(),
      alias: sala.alias,
      aviso: "No se pudo reconectar a la sala",
    });
  }

  /**
   * Salir de una partida en marcha. En línea avisa al árbitro (el rival gana al instante y la sala se libera) y cierra limpio;
   * contra bot o en práctica solo vuelve al menú. Lo que llegue mientras tanto (el End propio) se ignora.
   */
  public async abandonar(): Promise<void> {
    if (this.sala && this.transport === this.duelo && !terminada(this.estado)) {
      this.saliendo = true;
      this.enviar({ t: "abandonar" });
      await dormir(PAUSA_ABANDONO_MS); // deja salir el mensaje antes de cerrar la conexión
    }
    await this.salir();
  }

  public async salir(): Promise<void> {
    const alias = this.estado.alias;
    this.saliendo = false;
    this.sala = undefined;
    try { sessionStorage.removeItem(SALA_GUARDADA); } catch { /* sin sessionStorage */ }
    this.revancha = null;
    try { await this.transport.close(); } catch { /* ya cerrado */ }
    this.transport = this.duelo;
    this.poner({ ...inicial(), alias });
  }

  public listo(): void {
    this.enviar({ t: "ready" });
  }

  public probar(zone: number, pieza: string): void {
    this.enviar({ t: "test", seq: ++this.seq, t0: this.getTime(), zone, pieza });
  }

  /** Multímetro: no es «Probar» ni penaliza. Devuelve el seq para reconocer su Medida. */
  public medir(zone: number, pieza: string, modo: ModoMedir, punto: string, fuera = false): number {
    this.enviar({ t: "medir", seq: ++this.seq, t0: this.getTime(), zone, pieza, modo, punto, ...(fuera && { fuera }) });
    return this.seq;
  }

  /** Placa Experto: pide una pista (el árbitro cobra 30 s del nivel). Devuelve lo cobrado o, si no la da, el texto del porqué. */
  /** Pista del Experto (30 s) o, con `medida` (placa Maestro), una medida del multímetro de más (10 s). */
  public pedirPista(medida = false): Promise<PistaCobrada | string> {
    this.pistaPedida?.fin("Pista cancelada.");
    return new Promise((fin) => {
      const seq = ++this.seq, timer = setTimeout(() => cerrar("Sin respuesta del árbitro: vuelve a pedir la pista."), 5000);
      const cerrar = (r: PistaCobrada | string) => { clearTimeout(timer); if (this.pistaPedida?.seq === seq) this.pistaPedida = undefined; fin(r); };
      this.pistaPedida = { seq, fin: cerrar };
      this.enviar({ t: "pista", seq, t0: this.getTime(), ...(medida && { medida }) });
    });
  }

  public despachar(): void {
    if (!despachable(this.estado)) return;
    this.poner({ ...this.estado, despachando: true });
    this.enviar({ t: "despachar", seq: ++this.seq, t0: this.getTime() });
  }

  public limpiarAviso(): void {
    this.poner({ ...this.estado, aviso: null });
  }

  public onMessage(message: unknown): void {
    if (this.saliendo || !message || typeof message !== "object") return;
    const msgObj = message as Record<string, unknown>;
    if (!("t" in msgObj) || typeof msgObj.t !== "string") return;
    // 1v1 en línea: un árbitro de otra versión no juzga igual (práctica y bot llevan su árbitro en el bundle).
    if (msgObj.t === "welcome" && this.transport === this.duelo && msgObj.version !== PROTOCOL_VERSION) return this.onMessage({ t: "full", reason: "versión distinta: recarga la página" });

    // Rechazo del árbitro (alias en uso, sala completa…): se suelta la sala. Dentro de ella el siguiente Entrar fallaba (Photon no deja unirse dos veces) y el hueco seguía ocupado.
    if (msgObj.t === "full" && this.transport === this.duelo) { this.sala = undefined; try { sessionStorage.removeItem(SALA_GUARDADA); } catch { /* sin sessionStorage */ } void this.transport.close().catch(() => {}); }
    // Fin del duelo (podio, abandono, anulada): recargar ya no reentra. Si al volver tras recargar lo primero es el End, la sala ya terminó: al menú.
    if (msgObj.t === "end" && this.transport === this.duelo) { try { sessionStorage.removeItem(SALA_GUARDADA); } catch { /* sin sessionStorage */ } }
    const recienVuelto = this.volviendo && msgObj.t !== "welcome";
    if (recienVuelto) this.volviendo = false;
    if (recienVuelto && msgObj.t === "end") return void this.salir();
    if (msgObj.t === "revancha-estado") return this.estadoRevancha(message as RevanchaEstado);
    if (msgObj.t === "start" && this.revancha) this.reiniciarPartida(); // tras una revancha es una partida nueva
    const estadoActual = this.estado ?? inicial();
    const tiempoActual = typeof this.getTime === "function" ? this.getTime() : Date.now();
    this.dominio = registrar(this.dominio, message as ServerMsg, estadoActual.pod);
    const m = message as ServerMsg, pod = estadoActual.pod;
    if ((m.t === "pista-cobrada" || m.t === "reject") && m.seq === this.pistaPedida?.seq) this.pistaPedida.fin(m.t === "reject" ? m.detalle ?? "Ahora no se puede dar una pista." : m);
    if (m.t === "despachado" && m.enojado && pod) this.sinTiempo.push(...pod.zonas.filter((z) => !z.reparada).map((z) => ({ circuito: z.circuito, pod: pod.numero })));
    const nuevoEstado = reducir(estadoActual, message as ServerMsg, tiempoActual);

    this.poner(nuevoEstado);
    // Solitario contra el bot: al terminar, la partida va al docente si hay clase (envioSolo.ts). Nunca frena ni rompe el final.
    if (m.t === "start") this.inicioMs = Date.now();
    if (m.t === "end" && this.transport instanceof ContraBotTransport) {
      try {
        const c = miClase(), inicio = this.inicioMs;
        this.inicioMs = 0; // un End repetido no se envía dos veces
        void (c && inicio ? registrarSolo(this.transport.arbiter, c, inicio, Date.now()) : vaciarCola());
      } catch { /* sin envío */ }
    }
    // Terminó la práctica (volvió a la entrada): se suelta su árbitro local.
    if (nuevoEstado.fase === "entrar" && !nuevoEstado.practica && this.transport !== this.duelo) {
      void this.transport.close();
      this.transport = this.duelo;
    }
  }

  /** Revancha: guarda quién aceptó; cerrada (0 ms) con mi «sí» pendiente, vuelve al menú. */
  private estadoRevancha(r: RevanchaEstado): void {
    if (this.transport !== this.duelo || !terminada(this.estado)) return; // solo tras el End del duelo en línea
    const acepte = !!this.estado.station && !!this.revancha?.aceptan.includes(this.estado.station);
    if (r.restanteMs > 0) { this.revancha = { aceptan: [...r.aceptan], hasta: this.getTime() + r.restanteMs }; return this.poner({ ...this.estado }); }
    this.revancha = null;
    if (!acepte) return this.poner({ ...this.estado }); // el botón vuelve a «Volver a jugar»
    void this.salir().then(() => this.poner({ ...this.estado, aviso: "La revancha se cerró" }));
  }

  public verPodio(): void {
    if (this.estado.fase === "carrera") this.poner({ ...this.estado, fase: "podio" });
  }

  /** «hello» del duelo en línea y del solitario contra el bot: con clase guardada (clase.ts) lleva su código y, si el alumno se eligió en la lista, su id. Sin clase, ni uno ni otro. */
  private saludar(alias: string): void {
    const c = miClase();
    this.enviar({ t: "hello", alias, version: PROTOCOL_VERSION, ...(c && { sesion: c.codigo, ...(c.alumnoId && { alumnoId: c.alumnoId }) }) });
  }

  private enviar(message: ClientMsg): void {
    this.transport.send(message);
  }

  private poner(estado: Pantalla): void {
    this.estado = estado ?? inicial();
    if (typeof this.onCambio === "function") {
      this.onCambio(this.estado);
    }
  }
}

/** `modo` solo cuenta donde existe (Experto en placa, Técnico en las cuatro, Maestro en compuerta); Novato no se guarda. */
const conModo = (mecanica: Mecanica, modo: ModoPartida): { modo?: Exclude<ModoPartida, "aprendiz"> } => { const m = modoPartida(mecanica, modo); return m === "aprendiz" ? {} : { modo: m }; };

export const SIN_CONEXION = "No se pudo conectar. Juega Solitario o reintenta.";
/** Clave de sessionStorage con la sala del duelo en curso (código y alias), para volver a ella al recargar. */
const SALA_GUARDADA = "circuitsync.sala";

/** Qué falló al entrar: sala inexistente o llena (relé: "no existe"; Photon: 32758/32765), App ID o región inválidos (32767/32756) o la conexión. Sin valores de configuración. */
export function avisoDeJoin(e: unknown): string {
  const m = e instanceof Error ? e.message : "";
  if (/no existe|error 32758|error 32765/i.test(m)) return "No hay una sala abierta con ese código";
  if (/error 32764/i.test(m)) return "La sala está cerrada. Pide un código nuevo.";
  if (/error 32767|error 32756/i.test(m)) return "El servidor de juego no está bien configurado. Avisa al docente.";
  return SIN_CONEXION;
}

/** VITE_TRANSPORT=photon|local; por defecto Photon se usa solo cuando hay App ID. */
export function elegirTransporte(config: Config): "photon" | "local" {
  const transporte = config.VITE_TRANSPORT?.trim();
  if (transporte === "local" || transporte === "photon") return transporte;
  return config.VITE_PHOTON_APP_ID?.trim() ? "photon" : "local";
}

export function crearTransporte(
  config: Config,
  location?: LocationLike,
): Transport {
  if (elegirTransporte(config) === "local") {
    return relayLocal(location ?? browserLocation());
  }

  const appId = config.VITE_PHOTON_APP_ID?.trim();
  if (!appId) {
    throw new Error("VITE_TRANSPORT=photon necesita VITE_PHOTON_APP_ID en cliente/.env.local");
  }
  return new PhotonTransport(appId, config.VITE_PHOTON_REGION?.trim() || "us");
}

function browserLocation(): LocationLike {
  if (typeof window === "undefined") return { hostname: "localhost", search: "" };
  return window.location;
}

export const relayLocal = (location: LocationLike): LocalTransport =>
  new LocalTransport(
    new URLSearchParams(location.search).get("relay") ??
      `ws://${location.hostname || "localhost"}:8787`,
  );

export { Net as NetManager };
/** Solo las salas a las que se puede entrar (de `mecanica`, si se da, y entonces del `modo`: Novato ("aprendiz") por defecto), las más llenas primero (luego por código). */
export function salasAbiertas(salas: SalaInfo[], mecanica?: Mecanica, modo: ModoPlaca = "aprendiz"): SalaInfo[] {
  return salas.filter((s) => s.estado === "esperando" && (mecanica === undefined || (s.mecanica === mecanica && (s.modo ?? "aprendiz") === modo))).sort((a, b) => b.jugadores - a.jugadores || a.codigo.localeCompare(b.codigo));
}
export const textoSala = (s: SalaInfo) => `${s.codigo}  ${NOMBRE_MECANICA[s.mecanica]}${s.modo === "experto" ? " EXPERTO" : ""}  ${s.jugadores}/${s.max}`;

/** «Crear sala» en Photon: la sala vacía (0 jugadores) de ese pod y modo. Con alguien ya esperando dentro no es «nueva»: null. */
export const salaVacia = (salas: SalaInfo[], mecanica: Mecanica, modo: ModoPlaca = "aprendiz"): SalaInfo | null => salasAbiertas(salas, mecanica, modo).find((s) => s.jugadores === 0) ?? null;
export const SIN_SALA_VACIA = "Ahora no hay una sala vacía de ese pod: otra persona está esperando en ella. Prueba en unos segundos o entra desde la lista.";

/** Partida rápida: la sala «esperando» con más jugadores (empate: código menor). Con `mecanica`, solo las de ese pod. */
export const elegirSalaRapida = (salas: SalaInfo[], mecanica?: Mecanica, modo?: ModoPlaca): SalaInfo | null => salasAbiertas(salas, mecanica, modo)[0] ?? null;

/** Pod que usa «Partida rápida» y «Crear sala»: el filtro de SALAS; con TODOS (null), el pod elegido para jugar solo. */
export const mecanicaRapida = (filtro: Mecanica | null, elegida: Mecanica): Mecanica => filtro ?? elegida;

/** Solo A-Z0-9, mayúsculas, máximo 6. */
export const sanearCodigo = (c: string) => c.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);

/** Código de `?sala=` de la URL, o "" si no son 6 caracteres válidos. */
export function salaDeUrl(search: string): string {
  const c = sanearCodigo(new URLSearchParams(search).get("sala") ?? "");
  return c.length === 6 ? c : "";
}

/** Enlace para compartir: solo origen, ruta y `?sala=`; nunca alias ni otros parámetros. */
export function urlDeSala(href: string, codigo: string): string {
  const u = new URL(href);
  return `${u.origin}${u.pathname}?sala=${sanearCodigo(codigo)}`;
}

export const textoCompartir = (href: string, codigo: string) => `Juega CircuitSync conmigo: ${urlDeSala(href, codigo)}`;
