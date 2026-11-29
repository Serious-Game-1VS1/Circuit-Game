import type { ClientMsg, MejoraActiva, MejoraDuelo, MejoraOferta, Nivel, RevanchaEstado, Result, ServerMsg, Snapshot, Station } from "../../spike/src/protocol";
import type { Circuito } from "../../spike/src/protocol";
import { PhotonTransport } from "../../spike/src/transport/photon";
import type { SalaInfo, Transport } from "../../spike/src/transport/transport";
export type { SalaInfo };
import { LocalTransport } from "../../spike/src/transport/ws-client";
import { validAlias } from "../../spike/src/protocol";
import type { Perfil } from "../../spike/src/engine/generador";
import { registrar, type Dominio } from "./dominio";
import { COOLDOWN_CORTO, elegir, sinMejoras, type Mejora } from "./mejoras";
import { PracticaTransport } from "./practica";
import { ContraBotTransport, type DificultadBot } from "./contraBot";
import { DIAGNOSTICO } from "./progreso";
import { ahoraJuego } from "./relojJuego";
import { mecanica } from "./tutorial";
import { despachable, inicial, normalizarCodigo, reducir, terminada, validarEntrada, type Pantalla } from "./pantalla";

const REINTENTOS = 60; // 60 × 5 s = 5 min: la ventana de reconexión del árbitro (RECONNECT_MS)
const PAUSA_MS = 5000;
const PAUSA_ABANDONO_MS = 150;
const dormir = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export interface Config {
  VITE_TRANSPORT?: string;
  VITE_PHOTON_APP_ID?: string;
  VITE_PHOTON_REGION?: string;
}

type LocationLike = { hostname: string; search: string };

export class Net {
  public estado: Pantalla = inicial();
  /** La práctica en curso es el tutorial (semilla fija): el Taller dibuja la capa guiada. */
  public tutorial = false;
  /** Id de la mecánica del tutorial en curso (null si no es tutorial). */
  public idTutorial: string | null = null;
  /** Qué hacer al terminar o saltar «Primeros pasos» lanzado desde JUGAR SOLO (seguir a la partida en vez de volver al menú). Lo limpia `salir()`. */
  public despues: (() => void) | null = null;
  /** Aciertos y fallos por concepto de la partida en curso; main.ts los pasa al perfil al terminar. */
  public dominio: Dominio = {};
  /** Mecánicas de la práctica: mejoras activas, puntos extra del Doble puntos (suman al XP final) y mejor racha de llamas de la partida. */
  public mejoras = sinMejoras();
  public extra = 0;
  public mejorRacha = 0;
  /** Pods limpios ACUMULADOS de la práctica (un fallo no los reinicia): cada LIMPIOS_POR_MEJORA da una oferta de mejora. */
  public limpiosAcum = 0;
  /** Oleadas, falla encadenada: segundas fallas reveladas, la que está en curso (¿midió? ¿falló ya?) y diagnósticos premiados (suman DIAGNOSTICO al XP). */
  public hayMas = 0;
  public segunda?: { zona: number; medido: boolean; fallo: boolean };
  public diagnosticos = 0;
  /** Tiempo de cada pod despachado (ms) y mejoras elegidas en la partida: alimentan la carrera contra tu récord. */
  public podMs: number[] = [];
  public usadas: Mejora[] = [];
  /** Última partida en solitario (práctica o contra el bot), para «OTRA VEZ» sin pasar por el menú; null tras un tutorial o en línea. */
  public ultima: { alias: string; nivel: Perfil; oleadas?: boolean; dificultad?: DificultadBot } | null = null;
  /** Mejoras que ofrece el árbitro entre pods (Jugar solo; árbitro con `mejorasDuelo`): el Taller muestra la elección. */
  public ofertaDuelo: MejoraDuelo[] | null = null;
  /** Revancha abierta tras el End (árbitro con revancha): quién aceptó y hasta cuándo (reloj de `getTime`). null: no hay (árbitro viejo o apagado). */
  public revancha: { aceptan: Station[]; hasta: number } | null = null;
  public onCambio: (p: Pantalla) => void = () => {};
  private seq = 0;
  private saliendo = false;
  private listando?: Promise<{ salas: SalaInfo[]; motivo?: string }>;
  private sala?: { codigo: string; alias: string };
  /** Duelo 1v1 en línea (ni práctica, ni tutorial, ni bot): allí el reloj no se puede pausar. */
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

  /** Práctica en solitario (SCRUM-151): sin sala ni rival, empieza al instante. Termina con `salir()` o al despachar los 5 pods. */
  public async practicar(alias: string, nivel: Nivel = 1, tutorial = false, oleadas = false, id: string | null = null, despues: (() => void) | null = null): Promise<void> {
    if (!validAlias(alias)) {
      this.poner({ ...this.estado, aviso: "El alias debe tener de 1 a 12 caracteres" });
      return;
    }
    await this.salir();
    this.despues = despues;
    this.tutorial = tutorial;
    const mec = tutorial && id ? mecanica(id) : undefined;
    this.idTutorial = mec ? id : null;
    this.reiniciarPartida();
    this.transport = mec ? new PracticaTransport(mec.nivel, mec.semilla, false, mec.pod, !!mec.diagnostico) : new PracticaTransport(nivel, undefined, oleadas);
    this.ultima = tutorial ? null : { alias: alias.trim(), nivel, oleadas };
    this.conectar(this.transport);
    this.poner({ ...this.estado, practica: true }); // evita la fase Sala en el welcome
    await this.transport.join("");
    this.enviar({ t: "hello", alias: alias.trim() });
  }

  /** Duelo contra un bot: como `practicar` pero la partida es un duelo (rival, start, 5 pods, sin `practica`). */
  public async jugarSolo(alias: string, nivel: Perfil = 1, dificultad: DificultadBot = "normal"): Promise<void> {
    if (!validAlias(alias)) {
      this.poner({ ...this.estado, aviso: "El alias debe tener de 1 a 12 caracteres" });
      return;
    }
    await this.salir();
    this.tutorial = false; this.idTutorial = null;
    this.reiniciarPartida();
    const podMsUrl = typeof location !== "undefined" ? Number(new URLSearchParams(location.search).get("podMs")) : 0;
    this.transport = new ContraBotTransport(nivel, undefined, dificultad, { now: ahoraJuego, ...(podMsUrl > 0 && { podLimitMs: podMsUrl }) }); // `?podMs=15000` acorta la cuenta atrás por pod (pruebas); reloj pausable: la guía «NUEVO» detiene también al bot
    this.ultima = { alias: alias.trim(), nivel, dificultad };
    this.conectar(this.transport);
    await this.transport.join("");
    this.enviar({ t: "hello", alias: alias.trim() });
  }

  /** Zonas que quedaron sin reparar en pods perdidos por tiempo (para «Qué repasar»: el árbitro solo cuenta los fallos). */
  public sinTiempo: { circuito: Circuito; pod: number }[] = [];
  /** Estado de partida del cliente a cero: partida nueva (práctica, bot, duelo o revancha). */
  private reiniciarPartida(): void {
    this.mejoras = sinMejoras(); this.extra = 0; this.mejorRacha = 0; this.limpiosAcum = 0; this.podMs = []; this.usadas = [];
    this.hayMas = 0; this.segunda = undefined; this.diagnosticos = 0;
    this.dominio = {}; this.sinTiempo = []; this.ofertaDuelo = null; this.revancha = null;
  }

  /** Revancha en línea: acepta (`si`) o se retira; el árbitro responde con «revancha-estado». */
  public pedirRevancha(si = true): void {
    this.enviar(si ? { t: "revancha" } : { t: "revancha", si: false });
  }

  /** «OTRA VEZ»: repite la última partida en solitario (mismo modo, nivel, dificultad y alias) con semilla nueva. */
  public async otraVez(): Promise<void> {
    const u = this.ultima;
    if (!u) return this.salir();
    if (u.dificultad) return this.jugarSolo(u.alias, u.nivel, u.dificultad);
    return this.practicar(u.alias, u.nivel as Nivel, false, !!u.oleadas);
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
    this.enviar({ t: "hello", alias: sala.alias });
  }

  /**
   * Salas abiertas ahora (nunca rechaza). Sin conexión, sin soporte o pasado `esperaMs`: `salas` vacío y `motivo` con el texto para la pantalla.
   * La pantalla repite la consulta cada pocos segundos; entrar sigue siendo `entrar(codigo, alias)`.
   */
  public listarSalas(esperaMs = 5000): Promise<{ salas: SalaInfo[]; motivo?: string }> {
    return (this.listando ??= this.consultarSalas(esperaMs).finally(() => { this.listando = undefined; })); // una sola consulta a la vez
  }

  /** Pide una sala nueva del nivel dado y entra en ella (el código queda en `codigo` para compartirlo). Devuelve el aviso si falla. */
  public async crearSala(nivel: SalaInfo["nivel"], alias: string): Promise<string | null> {
    if (!this.duelo.nuevaSala) return "Este servidor no crea salas. Entra a una de la lista o juega Solitario.";
    let codigo: string;
    try { codigo = await this.duelo.nuevaSala(nivel); } catch (e) {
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
        this.enviar({ t: "hello", alias: sala.alias });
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
    this.tutorial = false; this.idTutorial = null; this.despues = null; this.revancha = null;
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
  public medir(zone: number, pieza: string, modo: "continuidad" | "tension", punto: string, fuera = false): number {
    if (this.segunda?.zona === zone) this.segunda.medido = true;
    this.enviar({ t: "medir", seq: ++this.seq, t0: this.getTime(), zone, pieza, modo, punto, ...(fuera && { fuera }) });
    return this.seq;
  }

  public despachar(): void {
    if (!despachable(this.estado)) return;
    this.poner({ ...this.estado, despachando: true });
    this.enviar({ t: "despachar", seq: ++this.seq, t0: this.getTime() });
  }

  /** Elige una mejora; el enfriamiento y el escudo los aplica el árbitro local de la práctica. */
  public elegirMejora(m: Mejora): void {
    this.mejoras = elegir(this.mejoras, m);
    this.usadas = [...this.usadas, m];
    if (this.transport instanceof PracticaTransport) this.transport.arbiter.ajustar({ enfriamiento: this.mejoras.enfriamiento ? COOLDOWN_CORTO : 1, escudo: this.mejoras.escudo, multimetro: this.mejoras.multimetro });
  }

  /** Elige una mejora de la oferta del árbitro (Jugar solo): el árbitro aplica el efecto y confirma con «mejora-activa». */
  public elegirMejoraDuelo(id: MejoraDuelo): void {
    this.ofertaDuelo = null;
    this.usadas = [...this.usadas, id];
    this.enviar({ t: "elegir-mejora", id, seq: ++this.seq, t0: this.getTime() });
  }

  public limpiarAviso(): void {
    this.poner({ ...this.estado, aviso: null });
  }

  public onMessage(message: unknown): void {
    if (this.saliendo || !message || typeof message !== "object") return;
    const msgObj = message as Record<string, unknown>;
    if (!("t" in msgObj) || typeof msgObj.t !== "string") return;

    if (msgObj.t === "end" && this.idTutorial) return; // el tutorial de un pod termina en el Taller (paso «¡Listo!»), no en el menú
    // Rechazo del árbitro (alias en uso, sala completa…): se suelta la sala. Dentro de ella el siguiente Entrar fallaba (Photon no deja unirse dos veces) y el hueco seguía ocupado.
    if (msgObj.t === "full" && this.transport === this.duelo) { this.sala = undefined; void this.transport.close().catch(() => {}); }
    if (msgObj.t === "result" && msgObj.escudo) this.mejoras = { ...this.mejoras, escudo: false }; // el árbitro gastó el escudo
    if (msgObj.t === "result") this.encadenada(message as Result);
    // Mejoras entre pods del árbitro (Jugar solo): la oferta la muestra el Taller; la activa se ve en el HUD y acorta medir o el enfriamiento.
    if (msgObj.t === "mejora-oferta") { this.ofertaDuelo = [...(message as MejoraOferta).opciones]; return this.poner({ ...this.estado }); }
    if (msgObj.t === "mejora-activa") { const id = (message as MejoraActiva).id; this.mejoras = { ...sinMejoras(), doble: this.mejoras.doble, ...(id && { [id]: true }) }; return this.poner({ ...this.estado }); }
    if (msgObj.t === "despachado" || msgObj.t === "end") this.ofertaDuelo = null; // la oferta sin elegir caduca al despachar (o al acabar)
    if (msgObj.t === "revancha-estado") return this.estadoRevancha(message as RevanchaEstado);
    if (msgObj.t === "start") this.alEmpezar(message as Snapshot);
    const estadoActual = this.estado ?? inicial();
    const tiempoActual = typeof this.getTime === "function" ? this.getTime() : Date.now();
    this.dominio = registrar(this.dominio, message as ServerMsg, estadoActual.pod);
    const m = message as ServerMsg, pod = estadoActual.pod;
    if (m.t === "despachado" && m.enojado && pod) this.sinTiempo.push(...pod.zonas.filter((z) => !z.reparada).map((z) => ({ circuito: z.circuito, pod: pod.numero })));
    const nuevoEstado = reducir(estadoActual, message as ServerMsg, tiempoActual); // contra el bot, qué pierde lo dice el cartel del sabotaje

    this.poner(nuevoEstado);
    // Terminó la práctica (volvió a la entrada): se suelta su árbitro local.
    if (nuevoEstado.fase === "entrar" && !nuevoEstado.practica && this.transport !== this.duelo) {
      void this.transport.close();
      this.transport = this.duelo;
      this.tutorial = false; this.idTutorial = null;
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

  /** «start»: tras una revancha es una partida nueva (todo a cero); al reconectar trae la oferta y la mejora pendientes del árbitro. */
  private alEmpezar(m: Snapshot): void {
    if (this.revancha) this.reiniciarPartida();
    if (this.transport instanceof PracticaTransport) return; // en práctica las mejoras son del cliente
    if (m.oferta) this.ofertaDuelo = [...m.oferta];
    if (m.mejora) this.mejoras = { ...sinMejoras(), [m.mejora]: true };
  }

  /** Falla encadenada: al salir la segunda se empieza a vigilar; acertarla a la primera tras medir da el bono «Diagnóstico». */
  private encadenada(m: Result): void {
    if (m.hayMas) {
      this.hayMas++;
      this.segunda = { zona: m.zona, medido: false, fallo: false };
    } else if (this.segunda?.zona === m.zona) {
      if (m.veredicto !== "correcto") this.segunda.fallo = true;
      else {
        if (this.segunda.medido && !this.segunda.fallo) { this.extra += DIAGNOSTICO; this.diagnosticos++; }
        this.segunda = undefined;
      }
    }
  }

  public verPodio(): void {
    if (this.estado.fase === "carrera") this.poner({ ...this.estado, fase: "podio" });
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

export const SIN_CONEXION = "No se pudo conectar. Juega Solitario o reintenta.";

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
/** Solo las salas a las que se puede entrar (de `nivel`, si se da), las más llenas primero (luego por código). */
export function salasAbiertas(salas: SalaInfo[], nivel?: SalaInfo["nivel"]): SalaInfo[] {
  return salas.filter((s) => s.estado === "esperando" && (nivel === undefined || s.nivel === nivel)).sort((a, b) => b.jugadores - a.jugadores || a.codigo.localeCompare(b.codigo));
}
export const textoSala = (s: SalaInfo) => `${s.codigo}  ${s.nivel === "mixto" ? "PROGRESIVO" : (["FÁCIL", "NORMAL", "EXPERTO"][s.nivel - 1]!)}  ${s.jugadores}/${s.max}`;

/** Partida rápida: la sala «esperando» con más jugadores (empate: código menor). Con `nivel`, solo las de ese nivel. */
export const elegirSalaRapida = (salas: SalaInfo[], nivel?: SalaInfo["nivel"]): SalaInfo | null => salasAbiertas(salas, nivel)[0] ?? null;

/** Nivel que usa «Partida rápida»: el filtro de SALAS; con TODOS (null), el nivel guardado de «Jugar solo» (por defecto mixto). */
export const nivelRapida = (filtro: SalaInfo["nivel"] | null, guardado: string = "mixto"): SalaInfo["nivel"] =>
  filtro ?? (guardado === "1" ? 1 : guardado === "2" ? 2 : guardado === "3" ? 3 : "mixto");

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
