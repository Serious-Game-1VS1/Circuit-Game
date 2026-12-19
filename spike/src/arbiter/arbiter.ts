import { diagnosticoPorDefecto, esDiag, generar, podsRival, generarOleada, sinCadena, mulberry32, nivelDePod, type Demo, type Perfil, type Pod, type ZonaPod } from "../engine/generador.js";
import { PRESUPUESTO_MEDIDAS } from "../engine/diagnostico.js";
import { QUITA_PIEZA, SIN_HUECO, medir, piezaPuesta } from "../engine/medir.js";
import { evaluar, piezaValida } from "../engine/pods.js";
import { ENUNCIADOS, PLANTILLAS_N3, type Plantilla } from "../engine/placa3.js";
import { generarProto } from "../engine/proto.js";
import { limiteTecnicoMs, MEDIDA_EXTRA_MS, modoPartida, MULTA_PROBAR_MS, telemetriaCompuerta, visto, type Mecanica, type ModoPartida } from "../engine/ejercicios/index.js";
import { generarPartida } from "../engine/sorteoEjercicios.js";
import { PINTABLE } from "../engine/pintada.js";
import { type ModoMedir,
  LIMPIOS_POR_PODER, PROTOCOL_VERSION, codigoSesion, idAlumno, validAlias, type Carril, type Circuito, type End, type MejoraDuelo, type Phase, type PodView, type RivalView, type ServerMsg, type Station, type TipoSabotaje,
} from "../protocol.js";
import { BURN_BLOCK_MS, csvField, PenaltyTracker, QUEMADAS_OLEADAS } from "./penalties.js";

// supuesto: límite de 12 min pendiente de confirmar con el tutor; configurable por opción.
export const MATCH_LIMIT_MS = 12 * 60_000;
/** Cuenta atrás por pod (T13): al agotarse el pod «se va enojado» (cuenta como perdido y pasa al siguiente). Demo de 5 min con 5 pods: menos. */
export const POD_LIMIT_MS = 90_000;
export const POD_LIMIT_DEMO_MS = 50_000;
/** Placa libre (27-nov): cada zona de placa suma esta fracción del límite del pod (90 s → +45 s): se arma entera y en los duelos se perdía por tiempo. */
export const PLACA_EXTRA = 0.5;
/**
 * Placa Experto: fracción extra del límite por nivel (90 s × (1 + 4/3) = 210 s, frente a 135 s en Aprendiz). Por qué: el nivel de Aprendiz trae los
 * cables de entrada y los puentes puestos y una sola pieza nueva por paso; en Experto se arma todo en la placa libre (≈2 cables más por nivel,
 * ~15 s), se calcula la resistencia o el fusible con las fichas (~45 s) y cabe una pista (30 s): 135 + 15 + 45 + 15 de holgura = 210 s.
 * Los 3 niveles (630 s) caben en la partida de 12 min aunque se agote cada cuenta atrás.
 */
export const PLACA_EXTRA_EXPERTO = 4 / 3;
/** Experto: lo que cuesta una pista. Se descuenta del nivel en curso (su cronómetro retrocede): menos cuenta atrás en 1v1 y bot, y más tiempo del nivel en la práctica. */
export const PISTA_MS = 30_000;
/**
 * Compuerta Novato: el cliente manda la jugada al acabar la prueba animada y el árbitro no la ve; sin margen el límite vencía en plena prueba.
 * Margen OCULTO: solo lo usa `tick` para el vencimiento; al cliente (HUD, bot) se anuncia el límite sin él, para que no se gaste cableando.
 */
export const PRUEBA_COMPUERTA_MS = 12_000; // ESCLUSA y ALARMA: 4 casos
/** CABINA: 8 casos × (900 + 800 ms) + 1,4 s ≈ 14 s sin saltar nada y 25-30 s con dedos reales. */
export const PRUEBA_CABINA_MS = 30_000;
export const RECONNECT_MS = 300_000; // 5 min para volver a una partida en marcha (mismo alias)
/** Lo que cuesta medir con el multímetro: ~1 s en todos los modos (práctica, tutorial, oleadas, 1v1 y bot); el freno a medirlo todo es el CHECK fallido (2/4/8 s), no medir. */
export const MEDIR_MS = 1000;
export const MEDIR_COMPETITIVO_MS = 1000;
/**
 * M-1 (retirada: medir cuesta lo mismo en todos los modos, 1 s): la escala por zona queda neutra 1 / 1 / 1. El mecanismo sigue (contador por zona, se reinicia al despachar)
 * pero solo se activa con `medirMs` > MEDIR_MS fuera de práctica; hoy ningún modo lo usa. PUNTO ÚNICO del coste: `medidasEnZona` = mediciones ya aceptadas en esa zona.
 */
export const ESCALA_COSTE_MEDIR = [1, 1, 1] as const;
export const costeMedir = (medirMs: number, medidasEnZona: number): number =>
  Math.round(medirMs * ESCALA_COSTE_MEDIR[Math.min(Math.max(0, medidasEnZona), ESCALA_COSTE_MEDIR.length - 1)]!);
/** Sala en «esperando»/«listo» sin actividad (ni jugador nuevo ni Listo) caduca a los 120 s y se libera. */
export const SALA_OCIOSA_MS = 120_000;
export const RAZON_SALA_OCIOSA = "sala inactiva";
export const RAZON_ABANDONO = "abandono";
/** Mensajes por jugador en cualquier ventana de 1 s; el exceso se ignora sin responder. */
export const LIMITE_MSG_POR_S = 30;
const DETALLE_FUERA_DE_JUEGO = "La partida aún no empezó o ya terminó.";
const MEDIR_TOLERANCIA_MS = 250; // red y reloj del cliente: no rechazar a quien espera lo que muestra la barra
export const COUNTDOWN_MS = 3_000;
/**
 * Sabotajes (bloque 4): al 3.er pod limpio seguido (despachado sin ningún fallo) el árbitro aplica UN sabotaje al rival
 * (1v1 o bot; no en práctica). Mismas reglas para todos: máx. 1 por pod y 3 por partida recibidos, inmunidad de 20 s,
 * nada si el rival va 2 o más pods por detrás o está bloqueado/penalizado. El tipo sale de la semilla del árbitro.
 */
export const SABOTAJE_LIMPIOS = 3;
export const SABOTAJE_MAX_PARTIDA = 3;
export const SABOTAJE_INMUNE_MS = 20_000;
export const SABOTAJE_MS: Record<TipoSabotaje, number> = { humo: 6000, enfriamiento: 8000, "sin-pista": 8000 };
const TIPOS_SABOTAJE: TipoSabotaje[] = ["humo", "enfriamiento", "sin-pista"];
/**
 * Poderes en duelo (opción `mejorasDuelo`; serve.ts la enciende salvo CIRCUITSYNC_MEJORAS_DUELO=0). Ciclo: cada LIMPIOS_POR_PODER pods LIMPIOS
 * (acumulados: un pod con fallos o perdido por tiempo no cuenta ni reinicia) el árbitro ofrece al jugador 2 de estos 3 poderes (azar de la semilla;
 * elige 1 y dura ese pod: se gasta al despachar; el escudo, al absorber una quemada) y A LA VEZ aplica una desventaja (sabotaje) a su rival; el contador
 * vuelve a 0 y se repite. Mismas reglas para A y B. La desventaja solo se omite si el rival no está conectado o ya recibió SABOTAJE_MAX_PARTIDA.
 */
export const MEJORAS_DUELO: readonly MejoraDuelo[] = ["enfriamiento", "multimetro", "escudo"];
export const MEJORA_OFERTA = 2;
export const MEJORA_ENFRIAMIENTO = 0.5;
export const MEJORA_MEDIR = 0.5;
export const SABOTAJE_LIMPIOS_DUELO = LIMPIOS_POR_PODER;
/** Mínimo entre el End y el inicio de la revancha (aunque ambos acepten antes). */
export const REVANCHA_PAUSA_MS = 1000;
export const CSV_HEADER = "jugador;intento;zona;piezas;resultado;tiempo_ms;quemada;pod;tiempo_pod_ms;nivel;zona_nombre;pieza_correcta;familia";

export interface ArbiterOptions {
  now?: () => number;
  countdownMs?: number;
  limitMs?: number;
  /** Duración de cada pod (ms); 0 = sin cuenta atrás. Por defecto POD_LIMIT_MS (POD_LIMIT_DEMO_MS en demo); práctica y Oleadas nunca la tienen. */
  podLimitMs?: number;
  reconnectMs?: number;
  /** Semilla de los pods; por defecto se sortea. Nunca se envía a los clientes. */
  semilla?: number;
  /** 1, 2 o "mixto" (pods 1-4 de nivel 1 y el 5 con una falla de nivel 2; ver `Perfil`). */
  nivel?: Perfil;
  /** Modo demo ("cableado": Cabina/Turbina con placa; "radar": solo Radar). El cliente solo recibe `start.demo` = true. */
  demo?: Demo;
  /** Azar de la carrera final (qué pod corre); por defecto Math.random. Nunca decide el ganador. */
  azar?: () => number;
  /**
   * Modo práctica (SCRUM-151): un solo jugador, sin rival ni cuenta ni límite de tiempo; empieza al entrar,
   * termina al despachar los 5 pods (sin carrera) y no deja intentos en el CSV. Lo corre el propio cliente.
   */
  practica?: boolean;
  /**
   * Modo Oleadas (solo con `practica`): los pods no se acaban en 5 (cada 3 sube la dificultad) y la partida
   * termina al quemar `QUEMADAS_OLEADAS` piezas. El start lleva `total: 0` y `oleadas: true`.
   */
  oleadas?: boolean;
  /** Pods propios en lugar de los 5 generados (p. ej. una práctica de un solo pod); la partida termina al despachar todos. Ignorado con `oleadas`. */
  pods?: Pod[];
  /** Coste de una medición del multímetro (ms); por defecto MEDIR_MS. El árbitro rechaza otra medida antes de que pase. */
  medirMs?: number;
  /** Mecánica Diagnóstico en los sorteos (por defecto encendida salvo CIRCUITSYNC_SIN_DIAGNOSTICO=1); false = los pods de siempre. */
  diagnostico?: boolean;
  /** true = los sorteos no traen la pieza muerta («cadena» pasa a LED, ver `sinCadena`). Los `pods` propios no se tocan. */
  sinCadena?: boolean;
  /** Mejoras y sabotajes más frecuentes en el duelo (ver MEJORAS_DUELO); ignorado en práctica. Apagado por defecto. */
  mejorasDuelo?: boolean;
  /** Ofrece en la gaveta de los problemas de la placa experta (nivel 3) una resistencia sin pintar (`PINTABLE`, ver pintada.ts). Apagado por defecto: no cambia los pods sorteados; hoy solo lo enciende la práctica del cliente. */
  pintable?: boolean;
  /** >0: tras un fin (no por abandono) la sala acepta revancha esta ventana (ms); ambos aceptan = nueva partida en la misma sala. 0 = apagada (por defecto). */
  revanchaMs?: number;
  /** La mitad de las zonas «perilla» sorteadas pasan a la perilla de voltaje (`conFuente`). Apagado por defecto; los `pods` propios no se tocan. */
  fuente?: boolean;
  /** Solo protoboard (proto.ts): los 5 pods son montajes reales, sin poderes ni sabotajes. Los `pods` propios no se tocan. */
  proto?: boolean;
  /** La partida del juego (sorteoEjercicios.ts, protocolo 5): una mecánica con sus 3 niveles; sin poderes ni sabotajes. */
  ejercicios?: boolean;
  /** Mecánica de la partida con `ejercicios` (por defecto "compuerta"). Ambos jugadores juegan los mismos pods. */
  mecanica?: Mecanica;
  /** Modo con `ejercicios` (por defecto "aprendiz"): "experto" solo en placa (engine/experto.ts), "tecnico" en las cuatro, "maestro" en compuerta y placa; otro = "aprendiz". */
  modo?: ModoPartida;
}

interface Seat {
  station: Station;
  alias: string;
  /** null = sin conexión desde `goneAt`. */
  peer: string | null;
  goneAt: number;
  ready: boolean;
  penalties: PenaltyTracker;
  despachados: number;
  repaired: Set<number>;
  lastPieza: Map<number, string>;
  penalUntil: number;
  /** Hasta cuándo está ocupado el multímetro (la medición anterior aún no «termina»). */
  medirLibre: number;
  /** Mediciones aceptadas por zona en el pod actual (coste creciente, solo competitivo); se vacía al despachar. */
  medidas: Map<number, number>;
  lastRival: string;
  /** Inicio (reloj del árbitro) del pod actual: cronómetro por pod hacia arriba, sin límite ni castigo. */
  podInicio: number;
  podMs: number[];
  /** Números (1-5) de los pods que se fueron enojados (cuenta atrás agotada). */
  enojados: number[];
  /** Fallos (incluye quemadas) del pod actual: 0 al despachar = despacho limpio = una llama. */
  podFallos: number;
  llamas: number;
  /** Número de pod de cada intento (mismo orden que `penalties.attemptsLog`). */
  intentoPod: number[];
  /** Zona evaluada en cada intento (incluye la encadenada); solo para el CSV docente, nunca viaja al cliente. */
  intentoZona: ZonaPod[];
  /** Oleadas: ya salió la segunda falla (encadenada) del pod actual. */
  revelada: boolean;
  /** Pods limpios seguidos (0-3); un fallo lo pone en 0, conceder un sabotaje también. */
  limpios: number;
  /** Sabotajes recibidos (partida), pods (índice de despachados) en los que ya recibió uno, fin de la inmunidad y el sabotaje en curso. */
  sabRecibidos: number;
  sabPods: Set<number>;
  inmuneHasta: number;
  sab: { tipo: TipoSabotaje; hasta: number; de: Station } | null;
  /** Instantes de los últimos `LIMITE_MSG_POR_S` mensajes aceptados (límite de tasa). */
  recientes: number[];
  /** Mejoras en duelo: oferta pendiente (se elige una) y la mejora activa en este pod. */
  oferta: MejoraDuelo[] | null;
  mejora: MejoraDuelo | null;
  /** Aceptó la revancha. */
  revancha: boolean;
  /** Código de clase que envió en su «hello» (ya validado). */
  sesion?: string | null;
  /** Id del alumno que envió en su «hello» (ya validado); null si no vino. */
  alumnoId?: string | null;
}

const asiento = (station: Station, alias: string, peer: string | null, now: () => number): Seat => ({
  station, alias, peer, goneAt: 0, ready: false, penalties: new PenaltyTracker(now),
  despachados: 0, repaired: new Set(), lastPieza: new Map(), penalUntil: 0, lastRival: "",
  podInicio: 0, podMs: [], enojados: [], podFallos: 0, llamas: 0, intentoPod: [], intentoZona: [], revelada: false,
  medirLibre: 0, medidas: new Map(), limpios: 0, sabRecibidos: 0, sabPods: new Set(), inmuneHasta: 0, sab: null, recientes: [],
  oferta: null, mejora: null, revancha: false,
});


/** Texto para el estudiante de un rechazo de «Probar» por penalización (el `reason` no cambia). */
function detalleCanTest(reason: "sin-cambios" | "enfriamiento" | "quemada", waitMs: number): string {
  const seg = Math.max(1, Math.ceil(waitMs / 1000));
  if (reason === "quemada") return `Pieza quemada: espera ${seg} s para volver a probar.`;
  if (reason === "enfriamiento") return `Enfriamiento tras un fallo: espera ${seg} s para volver a probar esta zona.`;
  return "No cambiaste nada desde la última prueba: cambia la pieza antes de volver a probar.";
}

const modoValido = (z: ZonaPod, modo: unknown): modo is ModoMedir =>
  modo === "continuidad" || modo === "tension" || (z.circuito === "placa3" && (modo === "corriente" || modo === "ohmios"));

/** Causa concreta de «medida no válida»; se llama solo cuando la validación de `measure` ya falló. */
function detalleMedidaInvalida(z: ZonaPod | undefined, pieza: unknown, modo: unknown, punto: unknown): string {
  if (!z) return "Esa zona no existe en este pod.";
  if (typeof pieza !== "string") return "Falta indicar la pieza.";
  if (!modoValido(z, modo)) return "El modo debe ser continuidad o tensión.";
  if (typeof punto !== "string") return "Falta indicar el punto de medida.";
  if (pieza === "ninguna") {
    if (modo !== "continuidad") return "«ninguna» solo vale al medir continuidad; para medir tensión pon una pieza.";
    if (SIN_HUECO.includes(z.circuito)) return "En esta zona no hay hueco que vaciar: mide con el montaje puesto.";
  }
  return "Esa pieza no está en la gaveta de esta zona.";
}

/**
 * Árbitro de un duelo 1 contra 1 y única fuente de verdad. No conoce la red: recibe mensajes
 * de un `peer` (cadena opaca) y envía por el callback `send`. El reloj es inyectable y el tiempo
 * avanza con `tick()` (el anfitrión lo llama cada ~100 ms; las pruebas, a mano).
 *
 * Fases: esperando → listo (2 jugadores) → cuenta (ambos pulsaron Listo, aunque uno lo hiciera esperando) → jugando → fin | anulada.
 */
export class Arbiter {
  phase: Phase = "esperando";
  outcome?: End;
  private seats: Seat[] = [];
  private countdownAt = 0;
  /** Último avance de la sala antes de jugar (jugador nuevo, Listo o salida): base de la caducidad por ociosidad. */
  private ociosaDesde = 0;
  private lastCount = 0;
  private startAt = 0;
  private readonly now: () => number;
  private readonly countdownMs: number;
  private readonly limitMs: number;
  /** Duración de cada pod (ms); 0 = sin cuenta atrás. */
  readonly podLimitMs: number;
  private readonly reconnectMs: number;
  private readonly azar: () => number;
  /** Azar de los sabotajes: derivado de la semilla, así que la secuencia de tipos es reproducible. */
  private sabAzar!: () => number;
  /** Azar de las ofertas de mejoras (también de la semilla). */
  private mejAzar!: () => number;
  semilla!: number;
  /** 0 = primera partida de la sala; cada revancha suma 1 (va en el id de la partida guardada). */
  ronda = 0;
  /** Fin de la ventana de revancha (reloj del árbitro); 0 = no hay revancha abierta. serve.ts mantiene la sala hasta entonces. */
  revanchaHasta = 0;
  private finAt = 0;
  readonly mejorasDuelo: boolean;
  readonly revanchaMs: number;
  private readonly sabLimpios: number;
  private readonly semillaFija?: number;
  private readonly podsFijos?: Pod[];
  readonly medirMs: number;
  private medirFactor = 1;
  readonly nivel: Perfil;
  readonly demo: Demo;
  readonly practica: boolean;
  readonly oleadas: boolean;
  private readonly pintable: boolean;
  private readonly fuente: boolean;
  private readonly proto: boolean;
  private readonly ejercicios: boolean;
  readonly mecanica: Mecanica;
  /** "experto" solo con la mecánica placa, "tecnico" en las cuatro, "maestro" en compuerta y placa (modoPartida); si no, "aprendiz". */
  readonly modo: ModoPartida;
  private readonly sinCadena: boolean;
  /** Mejora «Escudo» (solo práctica): absorbe la próxima quemada. */
  private escudo = false;
  /** Los 5 pods de la partida (los del asiento A), con su solución. En Oleadas se llena a demanda (`podAt`). */
  pods!: Pod[];
  /** Pods del asiento B: mismas zonas y presupuesto, otras familias y valores (`podsRival`). Iguales a `pods` en demo, práctica, Oleadas o si se inyectan `pods`. */
  podsB!: Pod[];

  constructor(private readonly send: (peer: string, msg: ServerMsg) => void, opts: ArbiterOptions = {}) {
    this.now = opts.now ?? Date.now;
    this.countdownMs = opts.countdownMs ?? COUNTDOWN_MS;
    this.limitMs = opts.limitMs ?? MATCH_LIMIT_MS;
    this.reconnectMs = opts.reconnectMs ?? RECONNECT_MS;
    this.podLimitMs = opts.practica ? 0 : opts.podLimitMs ?? (opts.demo ? POD_LIMIT_DEMO_MS : POD_LIMIT_MS);
    this.azar = opts.azar ?? Math.random;
    this.medirMs = opts.medirMs ?? MEDIR_MS;
    this.semillaFija = opts.semilla;
    this.podsFijos = opts.pods;
    this.nivel = opts.nivel ?? 1;
    this.demo = opts.demo ?? false;
    this.practica = opts.practica ?? false;
    this.oleadas = this.practica && (opts.oleadas ?? false);
    this.diagnostico = opts.diagnostico ?? diagnosticoPorDefecto();
    this.pintable = opts.pintable ?? false;
    this.fuente = opts.fuente ?? false;
    this.proto = opts.proto ?? false;
    this.ejercicios = opts.ejercicios ?? false;
    this.mecanica = opts.mecanica ?? "compuerta";
    this.modo = modoPartida(this.mecanica, opts.modo);
    this.sinCadena = opts.sinCadena ?? false;
    this.mejorasDuelo = !this.practica && !this.proto && !this.ejercicios && (opts.mejorasDuelo ?? false);
    this.revanchaMs = this.practica ? 0 : Math.max(0, opts.revanchaMs ?? 0);
    this.sabLimpios = this.mejorasDuelo ? SABOTAJE_LIMPIOS_DUELO : SABOTAJE_LIMPIOS;
    this.sortear(this.semillaFija ?? Math.floor(Math.random() * 2 ** 32));
  }

  /** Semilla, azares y pods de una partida (al crear la sala y en cada revancha). */
  private sortear(semilla: number): void {
    this.semilla = semilla;
    this.sabAzar = mulberry32((semilla ^ 0x5ab07a6e) >>> 0);
    this.mejAzar = mulberry32((semilla ^ 0x3e7a0a5d) >>> 0);
    if (this.ejercicios && !this.podsFijos && !this.oleadas) {
      this.pods = generarPartida(semilla, this.mecanica, this.modo);
      // compuerta Novato: cada jugador (también el bot) lleva su propio orden de AND y OR
      this.podsB = this.mecanica === "compuerta" && this.modo === "aprendiz" && !this.practica ? generarPartida(semilla, this.mecanica, this.modo, true) : this.pods;
      return;
    }
    if (this.proto && !this.podsFijos && !this.oleadas) {
      this.pods = generarProto(semilla, this.nivel);
      this.podsB = this.practica ? this.pods : generarProto(semilla, this.nivel, true);
      return;
    }
    this.pods = this.oleadas ? [] : this.podsFijos ?? generar(semilla, this.nivel, this.demo, this.diagnostico, undefined, this.fuente);
    this.podsB = this.oleadas || this.podsFijos || this.demo || this.practica ? this.pods : podsRival(this.pods, semilla, this.nivel, this.fuente);
    if (this.sinCadena && !this.podsFijos) { // el rival se sortea antes: también puede traerla
      const igual = this.podsB === this.pods;
      this.pods = this.pods.map((p) => sinCadena(p, semilla));
      this.podsB = igual ? this.pods : this.podsB.map((p) => sinCadena(p, semilla ^ 1));
    }
  }
  readonly diagnostico: boolean;

  /** Solo una partida con medirMs > base (sin práctica) escalaría el coste de medir; hoy ninguna, y no se envía proxMs/medirBase. */
  private get escalaMedir(): boolean { return !this.practica && this.medirMs > MEDIR_MS; }
  private baseMedir(s: Seat): number { return this.medirMs * this.medirFactor * (s.mejora === "multimetro" ? MEJORA_MEDIR : 1); }
  private proxMedir(s: Seat, zona: number): number { return costeMedir(this.baseMedir(s), s.medidas.get(zona) ?? 0); }

  /** Práctica: aplica las mejoras del jugador (factor del enfriamiento sobre 2/4/8 s y escudo contra la próxima quemada). */
  ajustar(a: { enfriamiento: number; escudo: boolean; multimetro?: boolean }): void {
    if (!this.practica) return;
    this.medirFactor = a.multimetro ? 0.5 : 1;
    this.escudo = a.escudo;
    for (const s of this.seats) s.penalties.cooldownFactor = a.enfriamiento;
  }

  /** Límite del pod actual del asiento (ms): el general más PLACA_EXTRA por cada zona de placa; 0 = sin cuenta atrás. */
  private limitePod(s: Seat): number {
    const pod = this.podActual(s);
    const placas = this.podLimitMs && pod ? pod.zonas.filter((z) => z.circuito === "placa3" || z.ej).length : 0;
    const tec = this.podLimitMs && pod?.zonas[0]?.ej ? limiteTecnicoMs(pod.zonas[0].ej) : null; // Técnico: el límite de su módulo, escalado si se acorta el pod
    if (tec) return Math.round((this.podLimitMs * tec) / POD_LIMIT_MS);
    return Math.round(this.podLimitMs * (1 + (this.modo === "experto" ? PLACA_EXTRA_EXPERTO : PLACA_EXTRA) * placas));
  }
  /** Margen oculto de la prueba animada (solo compuerta Novato, solo para el vencimiento en `tick`); 0 en el resto. */
  private margenPrueba(s: Seat): number {
    const ej = this.podActual(s)?.zonas[0]?.ej;
    if (!this.podLimitMs || ej?.tipo !== "compuerta" || limiteTecnicoMs(ej) !== null) return 0; // Técnico/Maestro: sin margen
    return ej.nivel >= 2 ? PRUEBA_CABINA_MS : PRUEBA_COMPUERTA_MS;
  }
  private podActual(s: Seat): Pod | undefined {
    return (s.station === "B" ? this.podsB : this.pods)[s.despachados]; // sin podAt: crearía un pod 6 al terminar y la partida no acabaría
  }
  private podAt(s: Seat, i: number): Pod {
    const pods = s.station === "B" ? this.podsB : this.pods;
    return (pods[i] ??= this.oleada(i + 1));
  }
  private oleada(numero: number): Pod {
    const p = generarOleada(this.semilla, nivelDePod(this.nivel, 0), numero, this.diagnostico, this.fuente);
    return this.sinCadena ? sinCadena(p, this.semilla) : p;
  }

  /** La zona tal como está ahora para `s`: su segunda falla si ya salió (encadenada), si no la primera. */
  private zonaDe(s: Seat, pod: Pod, zona: unknown): ZonaPod | undefined {
    const z = pod.encadenada?.zona === zona && s.revelada ? pod.encadenada : pod.zonas.find((x) => x.zona === zona);
    // la resistencia pintable se añade aquí (no en el sorteo): los pods generados y sus huellas no cambian
    return this.pintable && z?.circuito === "placa3" && !z.ajustable && !z.opciones.includes(PINTABLE) && PLANTILLAS_N3.includes(z.plantilla as Plantilla) ? { ...z, opciones: [...z.opciones, PINTABLE] } : z;
  }

  /** Códigos de clase distintos que trajeron los jugadores (ya validados). */
  get clases(): string[] { return [...new Set(this.seats.flatMap((x) => (x.sesion ? [x.sesion] : [])))]; }
  /** Código de clase de la partida (panel docente): el que trajo alguno; null si ninguno o si A y B traen clases distintas (no atribuir mal la partida). */
  get sesion(): string | null { const c = this.clases; return c.length === 1 ? c[0]! : null; }
  /** Id de alumno (lista del docente) que trajo la estación en su «hello»; null si no vino. */
  alumnoDe(station: Station): string | null { return this.seats.find((x) => x.station === station)?.alumnoId ?? null; }

  /** Mensaje de un participante. Los datos de la red no son de confianza: se validan aquí. */
  handle(peer: string, raw: unknown): void {
    const m = raw as Record<string, unknown> | null;
    if (m?.t === "hello") return this.hello(peer, m.alias, m.version, m.sesion, m.alumnoId);
    const s = this.seats.find((x) => x.peer === peer);
    if (!s) return;
    const t = this.now();
    if (s.recientes.length >= LIMITE_MSG_POR_S && t - s.recientes[0]! < 1000) return; // exceso: rechazo silencioso
    s.recientes.push(t);
    if (s.recientes.length > LIMITE_MSG_POR_S) s.recientes.shift();
    if (m?.t === "ready") return this.ready(s);
    if (m?.t === "revancha") return this.revancha(s, m.si);
    if (m?.t === "abandonar") { // quien se va pierde; la práctica no tiene rival y se cierra desde el cliente
      const rival = this.seats.find((x) => x !== s);
      if (this.phase === "jugando" && !this.practica && rival) this.finish(RAZON_ABANDONO, rival.station);
      return;
    }
    const seq = typeof m?.seq === "number" ? m.seq : 0;
    const t0 = typeof m?.t0 === "number" ? m.t0 : 0;
    if (m?.t === "despachar") return this.dispatch(s, seq, t0);
    if (m?.t === "medir") return this.measure(s, m, seq, t0);
    if (m?.t === "elegir-mejora") return this.elegirMejora(s, m.id, seq, t0);
    if (m?.t === "pista") return this.pista(s, seq, t0, m.medida === true);
    if (m?.t === "test") {
      // Compatibilidad: un cliente sin `pieza` manda `ohms`.
      return this.test(s, m.zone, typeof m.pieza === "string" ? m.pieza : typeof m.ohms === "number" ? String(m.ohms) : null, seq, t0);
    }
  }

  /** El transporte avisa que un participante se fue. */
  leave(peer: string): void {
    const s = this.seats.find((x) => x.peer === peer);
    if (!s) return;
    if (this.phase === "jugando") {
      s.peer = null;
      s.goneAt = this.now();
      return this.syncRival(s);
    }
    // Tras el fin se guarda el asiento para reenviar el resultado a quien vuelva (mientras la sala siga abierta: `CIERRE_TRAS_FIN_MS` en serve.ts).
    if (this.phase === "fin") {
      s.peer = null; s.goneAt = this.now();
      if (this.revanchaHasta) { s.revancha = false; this.syncRival(s); this.estadoRevancha(); } // el otro ve «sin conexión»; si vuelve a tiempo puede aceptar
      return;
    }
    if (this.phase === "anulada") return;
    this.ociosaDesde = this.now();
    // supuesto: antes de empezar, quien se va libera su asiento y se cancela la cuenta; el otro vuelve a "no listo".
    this.seats = this.seats.filter((x) => x !== s);
    for (const x of this.seats) x.ready = false;
    this.phase = "esperando";
    this.broadcastLobby();
  }

  tick(): void {
    const t = this.now();
    if ((this.phase === "esperando" || this.phase === "listo") && this.seats.length && t - this.ociosaDesde >= SALA_OCIOSA_MS) {
      // Sala ociosa: se anula para que serve.ts la cierre y la reabra (si no, 12 conexiones quietas bloquearían las 6 salas).
      this.phase = "anulada";
      this.outcome = { t: "end", phase: "anulada", winner: null, reason: RAZON_SALA_OCIOSA, score: this.score() };
      return this.broadcast(this.outcome);
    }
    if (this.phase === "cuenta") {
      const el = t - this.countdownAt;
      if (el >= this.countdownMs) return this.start();
      const n = 3 - Math.floor((el * 3) / this.countdownMs);
      if (n !== this.lastCount) this.countdown(n);
      return;
    }
    if (this.phase === "fin" && this.revanchaHasta && t >= this.revanchaHasta) {
      this.revanchaHasta = 0; // ventana agotada: nadie más puede aceptar; serve.ts cierra la sala
      for (const s of this.seats) s.revancha = false;
      return this.estadoRevancha();
    }
    // La pausa deja que serve.ts (sondea cada 200 ms) vea y guarde la partida terminada antes de que empiece la siguiente.
    if (this.phase === "fin" && this.revanchaHasta && this.revanchaAceptada && t - this.finAt >= REVANCHA_PAUSA_MS) return this.reiniciar();
    if (this.phase !== "jugando") return;
    if (!this.practica && t - this.startAt >= this.limitMs) return this.finish("tiempo");
    if (this.seats.every((s) => !s.peer && t - s.goneAt >= this.reconnectMs)) {
      this.phase = "anulada";
      this.outcome = { t: "end", phase: "anulada", winner: null, reason: `ambos sin conexión ${this.reconnectMs / 1000} s`, score: this.score() };
      return;
    }
    // Al vencer el tiempo del pod: si ya está reparado entero cuenta como despachado (el «despachar» del cliente puede llegar tarde); si no, se va enojado.
    if (this.podLimitMs) for (const s of this.seats) if (this.phase === "jugando" && t - s.podInicio >= this.limitePod(s) + this.margenPrueba(s)) this.dispatch(s, 0, 0, s.repaired.size < this.podAt(s, s.despachados).zonas.length);
    for (const s of this.seats) this.syncRival(s);
  }

  /**
   * Registro de intentos de ambos jugadores (SCRUM-92). Columna `jugador` = estación, sin alias.
   * Cronómetro por pod: cada intento lleva su `pod`, y cada despacho suma una fila "despacho" con
   * `tiempo_ms` (desde el inicio) y `tiempo_pod_ms` (duración del pod); intento, zona y piezas vacíos.
   */
  // supuesto: el tiempo por pod va como filas "despacho" en el mismo CSV (dos columnas nuevas al final).
  toCsv(): string {
    const rows: string[] = [];
    // La práctica no registra nada: solo la cabecera.
    for (const s of this.practica ? [] : this.seats) {
      let hechos = 0, fin = 0;
      const despacho = () => {
        const ms = s.podMs[hechos++]!;
        fin += ms;
        rows.push(`${s.station};;;;despacho;${fin};no;${hechos};${ms};${nivelDePod(this.nivel, hechos - 1)};;;`);
      };
      s.penalties.attemptsLog.forEach((a, i) => {
        const pod = s.intentoPod[i]!;
        while (hechos < pod - 1) despacho();
        rows.push([s.station, i + 1, a.zone, a.pieces.join("|"), a.passed ? "ok" : "fallo", a.atMs, a.burned ? "si" : "no", pod, "", nivelDePod(this.nivel, pod - 1), s.intentoZona[i]!.nombre, s.intentoZona[i]!.solucion, s.intentoZona[i]!.circuito]
          .map((v) => csvField(String(v))).join(";"));
      });
      while (hechos < s.podMs.length) despacho();
    }
    return "﻿" + [CSV_HEADER, ...rows].join("\r\n") + "\r\n";
  }

  /** Estado en vivo para el panel docente (solo lectura): sin piezas ni soluciones. */
  vivo(): { restanteMs: number; jugadores: RivalView[] } {
    const restanteMs = this.phase === "jugando" && !this.practica ? Math.max(0, this.limitMs - (this.now() - this.startAt)) : 0;
    return { restanteMs, jugadores: this.seats.map((s) => this.rivalView(s)) };
  }

  private hello(peer: string, alias: unknown, version: unknown, sesion: unknown, alumnoId: unknown): void {
    if (typeof version !== "number" || version < PROTOCOL_VERSION) return this.send(peer, { t: "full", reason: "cliente antiguo: recarga la página" });
    if (!validAlias(alias)) return this.send(peer, { t: "full", reason: "alias de 1 a 12 caracteres" });
    if (alumnoId !== undefined && !idAlumno(alumnoId)) return this.send(peer, { t: "full", reason: "alumno no válido" });
    const name = alias.trim();
    const mine = this.seats.find((x) => x.peer === peer);
    if (mine) return this.send(peer, { t: "welcome", station: mine.station, alias: mine.alias, version: PROTOCOL_VERSION });

    const same = this.seats.find((x) => x.alias === name);
    if (this.phase === "jugando" && same && !same.peer) {
      if (this.now() - same.goneAt >= this.reconnectMs) return this.send(peer, { t: "full", reason: "tiempo de reconexión agotado" });
      same.peer = peer;
      this.send(peer, { t: "welcome", station: same.station, alias: same.alias, version: PROTOCOL_VERSION });
      this.send(peer, this.snapshot(same));
      return this.syncRival(same);
    }
    if (this.phase === "fin" && same && !same.peer && this.outcome) {
      if (this.now() - same.goneAt >= this.reconnectMs) return this.send(peer, { t: "full", reason: "tiempo de reconexión agotado" });
      same.peer = peer;
      this.send(peer, { t: "welcome", station: same.station, alias: same.alias, version: PROTOCOL_VERSION });
      this.send(peer, this.outcome);
      if (this.revanchaHasta) { this.syncRival(same); this.estadoRevancha(); }
      return;
    }
    if (this.phase === "anulada") return this.send(peer, { t: "full", reason: "partida anulada" });
    if (this.seats.length >= 2 || (this.phase !== "esperando" && this.phase !== "listo")) {
      return this.send(peer, { t: "full", reason: "sala completa" });
    }
    // supuesto: dos jugadores no pueden usar el mismo alias (sirve para reconectar).
    if (same) return this.send(peer, { t: "full", reason: "alias en uso" });

    const station: Station = this.seats.some((x) => x.station === "A") ? "B" : "A";
    this.seats.push({ ...asiento(station, name, peer, this.now), sesion: codigoSesion(sesion), alumnoId: idAlumno(alumnoId) });
    this.seats.sort((a, b) => a.station.localeCompare(b.station));
    this.ociosaDesde = this.now();
    this.phase = this.seats.length === 2 ? "listo" : "esperando";
    this.send(peer, { t: "welcome", station, alias: name, version: PROTOCOL_VERSION });
    if (this.practica) return this.start();
    this.broadcastLobby();
  }

  private ready(s: Seat): void {
    // Listo pulsado antes de que llegue el rival se recuerda; la cuenta espera a los 2 asientos.
    if (this.phase !== "listo" && this.phase !== "esperando") return;
    if (!s.ready) this.ociosaDesde = this.now(); // reenviar «ready» no mantiene viva la sala
    s.ready = true;
    this.broadcastLobby();
    if (this.phase === "listo" && this.seats.every((x) => x.ready)) {
      this.phase = "cuenta";
      this.countdownAt = this.now();
      this.countdown(3);
      this.tick();
    }
  }

  /** Revancha: acepta (o retira con `si: false`) dentro de la ventana; con los dos conectados y aceptando, nueva partida en esta sala. */
  private revancha(s: Seat, si: unknown): void {
    if (si !== undefined && typeof si !== "boolean") return;
    const quiere = si !== false;
    if (this.phase !== "fin" || !this.revanchaHasta || this.now() >= this.revanchaHasta || s.revancha === quiere) return;
    s.revancha = quiere;
    this.estadoRevancha();
    this.tick(); // si ambos aceptan y ya pasó la pausa, empieza
  }

  private get revanchaAceptada(): boolean { return this.seats.length === 2 && this.seats.every((x) => x.revancha && x.peer); }

  private estadoRevancha(): void {
    this.broadcast({ t: "revancha-estado", aceptan: this.seats.filter((x) => x.revancha).map((x) => x.station), restanteMs: Math.max(0, this.revanchaHasta - this.now()) });
  }

  /** Misma sala, mismos jugadores y estaciones; semilla, pods y marcador nuevos. Ambos ya aceptaron: va directo a la cuenta 3-2-1. */
  private reiniciar(): void {
    this.ronda++;
    // Semilla fija (--semilla): derivada por ronda para que la revancha no repita los pods y siga siendo reproducible.
    this.sortear(this.semillaFija !== undefined ? (this.semillaFija + Math.imul(this.ronda, 0x9e3779b9)) >>> 0 : Math.floor(Math.random() * 2 ** 32));
    this.outcome = undefined;
    this.revanchaHasta = 0;
    this.seats = this.seats.map((x) => ({ ...asiento(x.station, x.alias, x.peer, this.now), ready: true, sesion: x.sesion, alumnoId: x.alumnoId }));
    this.phase = "cuenta";
    this.countdownAt = this.now();
    this.broadcastLobby();
    this.countdown(3);
  }

  private countdown(n: number): void {
    this.lastCount = n;
    this.broadcast({ t: "countdown", n });
  }

  private start(): void {
    this.phase = "jugando";
    this.startAt = this.now();
    // tiempo_ms del CSV y el cronómetro del primer pod cuentan desde aquí
    for (const s of this.seats) { s.penalties = new PenaltyTracker(this.now); s.podInicio = this.startAt; }
    for (const s of this.seats) if (s.peer) this.send(s.peer, this.snapshot(s));
    for (const s of this.seats) this.syncRival(s);
  }

  private test(s: Seat, zone: unknown, pieza: string | null, seq: number, t0: number): void {
    const reject = (reason: string, detalle: string, waitMs = 0) => this.send(s.peer!, { t: "reject", seq, t0, reason, waitMs, detalle });
    if (this.phase !== "jugando") return reject("la partida no está en juego", DETALLE_FUERA_DE_JUEGO);
    const pod = this.podAt(s, s.despachados);
    const z = this.zonaDe(s, pod, zone);
    if (!z) return reject("zona no válida", "Esa zona no existe en este pod.");
    if (s.repaired.has(z.zona)) return reject("zona no válida", "Esa zona ya está reparada.");
    if (pieza === null) return reject("pieza no válida", "Falta indicar la pieza.");
    if (z.ej && FALLO_VISTO.test(pieza)) return this.falloVisto(s, z, pieza);
    let telemetria: string[] = []; // solo para el CSV docente: el veredicto sale de la jugada sin sufijo
    if (z.ej?.tipo === "compuerta" && limiteTecnicoMs(z.ej) === null) ({ jugada: pieza, campos: telemetria } = telemetriaCompuerta(z.ej.nivel, pieza));
    if (!piezaValida(z, pieza)) return reject("pieza no válida", "Esa pieza no está en la gaveta de esta zona.");

    const check = s.penalties.canTest(z.zona, s.lastPieza.get(z.zona) !== pieza);
    if (!check.ok) return reject(check.reason, detalleCanTest(check.reason, check.waitMs), check.waitMs);
    s.lastPieza.set(z.zona, pieza);

    const v = evaluar(z, pieza);
    const pieces = [["led", "cabina", "protegido"].includes(z.circuito) ? `R=${pieza}` : z.circuito === "divisor" ? `R2=${pieza}` : `${z.circuito}=${pieza}`, ...telemetria];
    let waitMs = 0, escudo = false, hayMas = false;
    if (v === "correcto") {
      // Falla encadenada: acertar la primera no repara la zona; sale la segunda y se vuelve a elegir pieza (sin castigo extra).
      hayMas = pod.encadenada?.zona === z.zona && !s.revelada;
      s.penalties.registerSuccess(z.zona, pieces, !hayMas);
      if (hayMas) s.revelada = true;
      if (hayMas) s.lastPieza.delete(z.zona); else s.repaired.add(z.zona);
      if (s.sab?.tipo === "sin-pista") s.sab = null; // «sin pista» se recupera al acertar
    } else if (v === "se quema" || v === "corto") {
      // supuesto: un cortocircuito penaliza igual que una pieza quemada.
      if (this.escudo || s.mejora === "escudo") {
        // El escudo se gasta: cuenta como un fallo normal (enfriamiento), sin bloqueo de 4 s ni quemada.
        escudo = true;
        if (this.escudo) this.escudo = false; else s.mejora = null;
        waitMs = s.penalties.registerFailure(z.zona, pieces);
      } else {
        s.penalties.registerBurn(z.zona, pieces);
        waitMs = BURN_BLOCK_MS;
      }
    } else {
      waitMs = s.penalties.registerFailure(z.zona, pieces);
    }
    s.intentoPod.push(s.despachados + 1);
    s.intentoZona.push(z);
    if (v !== "correcto") { s.podFallos++; if (!this.mejorasDuelo) s.limpios = 0; } // ciclo de poderes: este pod no contará, pero no borra los limpios acumulados
    s.penalUntil = Math.max(s.penalUntil, this.now() + waitMs);
    this.send(s.peer!, { t: "result", seq, t0, zona: z.zona, veredicto: v, waitMs, despachados: s.despachados, pod: this.podView(s), ...(escudo && { escudo }), ...(hayMas && { hayMas }), racha: s.penalties.racha, ...(!this.practica && { limpios: s.limpios }), ...(s.penalties.bonoEvento && { bono: s.penalties.bonoEvento }) });
    if (escudo && this.mejorasDuelo) this.send(s.peer!, { t: "mejora-activa", id: null });
    // Maestro de compuerta: cada PROBAR fallido resta MULTA_PROBAR_MS del nivel (mismo aviso que la pista cobrada del Experto); en la práctica solo cuenta el fallo.
    // La placa Maestro no: su freno es la espera del CHECK fallido y las medidas de más.
    if (this.modo === "maestro" && this.mecanica === "compuerta" && v !== "correcto" && this.podLimitMs) {
      s.podInicio -= MULTA_PROBAR_MS;
      this.send(s.peer!, { t: "pista-cobrada", seq, t0, multaMs: MULTA_PROBAR_MS, podRestanteMs: Math.max(0, this.limitePod(s) - (this.now() - s.podInicio)) });
    }
    this.syncRival(s, t0);
    if (this.oleadas && burned(s) >= QUEMADAS_OLEADAS) this.finish(`${QUEMADAS_OLEADAS} piezas quemadas`, s.station);
  }

  /**
   * Error que el jugador ya vio en su pantalla (aviso rojo de la mecánica: «x:<motivo>», o «x!<motivo>» si quemó una pieza). Cuenta como un
   * intento fallido (CSV, «Qué repasar», analítica del docente; el nivel deja de ser limpio) sin enfriamiento ni respuesta: el cliente ya lo mostró.
   */
  private falloVisto(s: Seat, z: ZonaPod, pieza: string): void {
    s.penalties.registerVisto(z.zona, [`${z.circuito}=${pieza.replace(/#\d+$/, "")}`], pieza[1] === "!");
    s.intentoPod.push(s.despachados + 1);
    s.intentoZona.push(z);
    s.podFallos++; if (!this.mejorasDuelo) s.limpios = 0;
  }

  /**
   * Experto y placa Maestro: el jugador abrió una pista. Cuesta PISTA_MS del nivel en curso; con menos de eso por delante en la cuenta atrás, no se da.
   * `medida` (solo placa Maestro): una medida del multímetro de más, que cuesta MEDIDA_EXTRA_MS (la cuenta de las gratis la lleva el cliente: solo le resta).
   */
  private pista(s: Seat, seq: number, t0: number, medida = false): void {
    const reject = (reason: string, detalle: string) => this.send(s.peer!, { t: "reject", seq, t0, reason, waitMs: 0, detalle });
    if (this.phase !== "jugando") return reject("la partida no está en juego", DETALLE_FUERA_DE_JUEGO);
    const placaMaestro = this.modo === "maestro" && this.mecanica === "placa";
    if (this.modo !== "experto" && !placaMaestro) return reject("pista no válida", "Las pistas con coste son del modo Experto.");
    const multa = medida && placaMaestro ? MEDIDA_EXTRA_MS : PISTA_MS;
    const resta = () => this.limitePod(s) - (this.now() - s.podInicio);
    if (this.podLimitMs && resta() <= multa) return reject("sin tiempo", `Te quedan menos de ${multa / 1000} s: no alcanza para ${medida ? "otra medida" : "una pista"}.`);
    s.podInicio -= multa;
    this.send(s.peer!, { t: "pista-cobrada", seq, t0, multaMs: multa, ...(this.podLimitMs && { podRestanteMs: resta() }) });
  }

  /**
   * Multímetro: lee el circuito con la pieza o montaje que el jugador tiene puesto. No toca
   * penalizaciones, intentos, CSV ni el estado del rival (medir no cuenta como «Probar»).
   */
  private measure(s: Seat, m: Record<string, unknown>, seq: number, t0: number): void {
    const reject = (reason: string, detalle: string) => this.send(s.peer!, { t: "reject", seq, t0, reason, waitMs: 0, detalle });
    if (this.phase !== "jugando") return reject("la partida no está en juego", DETALLE_FUERA_DE_JUEGO);
    const z = this.zonaDe(s, this.podAt(s, s.despachados), m.zone);
    const { pieza, modo, punto } = m;
    if (z?.ej) return reject("medida no válida", "En este pod el multímetro mide en tu pantalla, no en el árbitro."); // protocolo 5: el multímetro de los ejercicios es del cliente
    // «ninguna» (hueco vacío) vale al medir continuidad en cualquier familia con gaveta; luces, interruptor y placa3 miden con su montaje puesto.
    // Diagnóstico: no hay pieza que poner; se mide el circuito tal cual con «ninguna», en los dos modos.
    const vacia = pieza === "ninguna" && z !== undefined && (esDiag(z) || (modo === "continuidad" && !SIN_HUECO.includes(z.circuito)));
    if (!z || typeof pieza !== "string" || !(vacia || piezaValida(z, pieza)) || !modoValido(z, modo) || typeof punto !== "string") {
      return reject("medida no válida", detalleMedidaInvalida(z, pieza, modo, punto));
    }
    // Con la pieza puesta la continuidad no da lectura: rechazo sin coste, sin contar para la escala y sin información (solo depende de lo que mandó el cliente).
    if (piezaPuesta(z, pieza, modo, punto, m.fuera === true)) return reject(QUITA_PIEZA, QUITA_PIEZA);
    const ahora = this.now(), base = this.baseMedir(s), n = s.medidas.get(z.zona) ?? 0;
    const medirMs = this.escalaMedir ? costeMedir(base, n) : base;
    const diag = esDiag(z);
    if (diag && n >= PRESUPUESTO_MEDIDAS) return reject("sin medidas", `Ya usaste las ${PRESUPUESTO_MEDIDAS} medidas de esta zona: marca la pieza averiada.`);
    if (ahora < s.medirLibre - MEDIR_TOLERANCIA_MS) return reject("el multímetro sigue midiendo", `El multímetro sigue midiendo: espera ${Math.max(1, Math.ceil((s.medirLibre - ahora) / 1000))} s.`);
    let lectura: ReturnType<typeof medir> = null;
    try { lectura = medir(z, pieza, modo, punto); } catch { /* punto hostil: se trata como medida no válida */ }
    if (!lectura) return reject("medida no válida", "Ese punto de medida no existe en esta zona.");
    s.medirLibre = ahora + medirMs;
    s.medidas.set(z.zona, n + 1);
    this.send(s.peer!, { t: "medida", seq, t0, zona: z.zona, modo, punto, medirMs, ...(this.escalaMedir && { proxMs: this.proxMedir(s, z.zona) }), ...(diag && { restantes: PRESUPUESTO_MEDIDAS - n - 1 }), ...lectura });
  }

  /** "Despachar": el pod cuenta solo si todas sus zonas están reparadas (RF-03). */
  private dispatch(s: Seat, seq: number, t0: number, enojado = false): void {
    const reject = (reason: string, detalle?: string) => this.send(s.peer!, { t: "reject", seq, t0, reason, waitMs: 0, ...(detalle && { detalle }) });
    if (!enojado) {
      if (this.phase !== "jugando") return reject("la partida no está en juego", DETALLE_FUERA_DE_JUEGO);
      if (s.repaired.size < this.podAt(s, s.despachados).zonas.length) return reject("faltan zonas por reparar");
    }
    const limpio = !enojado && s.podFallos === 0;
    if (enojado) s.enojados.push(s.despachados + 1); // el pod sigue al siguiente sin repararse: perdido, sin llama ni sabotaje
    s.despachados++;
    s.podMs.push(this.now() - s.podInicio);
    s.podInicio = this.now();
    if (limpio) s.llamas++;
    s.podFallos = 0;
    s.repaired.clear();
    s.medidas.clear();
    s.revelada = false;
    s.lastPieza.clear();
    s.penalties.newPod();
    if (limpio) s.limpios = Math.min(this.sabLimpios, s.limpios + 1);
    // Ciclo de poderes (mejorasDuelo): al completar el cupo de limpios hay premio (poder + desventaja al rival) y el contador vuelve a 0, haya o no desventaja.
    const cupo = limpio && s.limpios >= this.sabLimpios && (this.oleadas || s.despachados < this.pods.length);
    const enviado = cupo && !this.proto && !this.ejercicios ? this.sabotear(s) : undefined;
    if (enviado || (cupo && this.mejorasDuelo)) s.limpios = 0;
    if (s.peer) this.send(s.peer, { t: "despachado", seq, t0, despachados: s.despachados, pod: this.podView(s), ...(this.podLimitMs && { podLimiteMs: this.limitePod(s) }), ...(!this.practica && { limpios: s.limpios }), ...(enviado && { enviado }), ...(enojado && { enojado }) });
    if (this.mejorasDuelo) this.ofrecerMejora(s, cupo);
    this.syncRival(s, t0);
    // Despachos casi simultáneos: gana el primero que llega aquí (el árbitro procesa en orden de llegada).
    // Con pods perdidos (enojados) quien llega primero no gana solo por eso: decide el desempate (pods buenos, luego quemadas).
    if (!this.oleadas && s.despachados >= this.pods.length) this.finish(`${this.pods.length} pods despachados`, s.enojados.length ? undefined : s.station);
  }

  /** Poderes en duelo, al despachar: el activo caduca y la oferta sin elegir también; luego, si se completó el cupo de limpios (nunca tras el último pod), oferta nueva. */
  private ofrecerMejora(s: Seat, premio: boolean): void {
    if (s.mejora) { s.mejora = null; s.penalties.cooldownFactor = 1; if (s.peer) this.send(s.peer, { t: "mejora-activa", id: null }); }
    s.oferta = null;
    if (!premio) return;
    const libres = [...MEJORAS_DUELO];
    for (let i = libres.length - 1; i > 0; i--) { const j = Math.floor(this.mejAzar() * (i + 1)); [libres[i], libres[j]] = [libres[j]!, libres[i]!]; }
    s.oferta = libres.slice(0, MEJORA_OFERTA);
    if (s.peer) this.send(s.peer, { t: "mejora-oferta", opciones: [...s.oferta] });
  }

  /** Elección del jugador: solo una de la oferta pendiente, una vez, jugando. El árbitro aplica el efecto. */
  private elegirMejora(s: Seat, id: unknown, seq: number, t0: number): void {
    if (!this.mejorasDuelo) return; // árbitro sin mejoras en duelo: como un mensaje desconocido
    const reject = (detalle: string) => this.send(s.peer!, { t: "reject", seq, t0, reason: "mejora no válida", waitMs: 0, detalle });
    if (this.phase !== "jugando") return reject(DETALLE_FUERA_DE_JUEGO);
    if (!s.oferta) return reject("No hay ninguna mejora para elegir ahora.");
    const elegida = s.oferta.find((x) => x === id);
    if (!elegida) return reject("Esa mejora no está entre las ofrecidas.");
    s.oferta = null;
    s.mejora = elegida;
    s.penalties.cooldownFactor = elegida === "enfriamiento" ? MEJORA_ENFRIAMIENTO : 1;
    this.send(s.peer!, { t: "mejora-activa", id: elegida });
    this.syncRival(s); // el rival ve el poder en tu marcador
  }

  /** Concede el sabotaje de `s` a su rival si las reglas de justicia lo permiten; devuelve el tipo aplicado. */
  private sabotear(s: Seat): TipoSabotaje | undefined {
    const r = this.seats.find((x) => x !== s), t = this.now();
    if (this.practica || !r?.peer || r.sabRecibidos >= SABOTAJE_MAX_PARTIDA) return undefined;
    // Ciclo de poderes: ganarla ya cuesta LIMPIOS_POR_PODER pods limpios, así que solo queda el tope por partida; con la regla vieja (3 seguidos) siguen la inmunidad y la piedad.
    if (!this.mejorasDuelo && (r.sabPods.has(r.despachados) || t < r.inmuneHasta || s.despachados - r.despachados >= 2 || t < r.penalUntil)) return undefined;
    const tipo = TIPOS_SABOTAJE[Math.floor(this.sabAzar() * TIPOS_SABOTAJE.length)]!, ms = SABOTAJE_MS[tipo];
    r.sabRecibidos++; r.sabPods.add(r.despachados); r.inmuneHasta = t + SABOTAJE_INMUNE_MS;
    r.sab = { tipo, hasta: t + ms, de: s.station };
    if (tipo === "enfriamiento") r.penalties.largoHasta = t + ms;
    this.send(r.peer, { t: "sabotaje", tipo, ms, de: s.station });
    return tipo;
  }

  private finish(reason: string, winner?: Station): void {
    const [a, b] = this.seats;
    if (!winner && a && b) {
      // Desempate: más pods despachados, luego menos piezas quemadas, luego empate.
      const d = a.despachados - a.enojados.length - (b.despachados - b.enojados.length) || burned(b) - burned(a);
      winner = d > 0 ? a.station : d < 0 ? b.station : undefined;
    }
    this.phase = "fin";
    for (const x of this.seats) if (!x.peer) x.goneAt = this.now(); // la ventana de reconexión corre desde el fin, no desde la caída
    // supuesto: ambos reciben el mismo End (con los fallos de los dos); el podio muestra solo los propios.
    const carrera = this.practica ? undefined : Object.fromEntries(this.seats.map((s) => [s.station, this.carril(s)]));
    this.outcome = { t: "end", phase: "fin", winner: winner ?? null, reason, score: this.score(), ...(carrera && { carrera }) };
    for (const x of this.seats) { x.oferta = null; x.revancha = false; }
    this.finAt = this.now();
    this.revanchaHasta = this.revanchaMs > 0 && reason !== RAZON_ABANDONO && this.seats.length === 2 ? this.now() + this.revanchaMs : 0;
    this.broadcast(this.outcome);
    if (this.revanchaHasta) this.estadoRevancha();
  }

  /** Carrera y podio de un jugador. El azar solo elige qué pod corre: el ganador ya está decidido. */
  private carril(s: Seat): Carril {
    // supuesto: el perdedor también corre un pod al azar entre los suyos (el 1 si no despachó ninguno).
    const pod = 1 + Math.floor(this.azar() * Math.max(1, s.despachados));
    const porCircuito = new Map<string, Carril["repasar"][number]>();
    s.penalties.attemptsLog.forEach((a, i) => {
      if (a.passed) return;
      const z = (s.station === "B" ? this.podsB : this.pods)[s.intentoPod[i]! - 1]!.zonas.find((x) => x.zona === a.zone)!;
      const r = porCircuito.get(z.circuito) ?? { zona: z.nombre, circuito: z.circuito as Circuito, fallos: 0, quemadas: 0, pods: [] as number[] }; // "diagnostico" viaja con el tipo viejo (ver `Familia`)
      r.fallos++;
      if (!r.pods!.includes(s.intentoPod[i]!)) r.pods!.push(s.intentoPod[i]!);
      if (a.burned) r.quemadas++;
      porCircuito.set(z.circuito, r);
    });
    const repasar = [...porCircuito.values()].sort((a, b) => b.fallos - a.fallos);
    return { pod, llamas: s.llamas, podMs: [...s.podMs], repasar, ...(s.enojados.length && { enojados: [...s.enojados] }) };
  }

  private score(): End["score"] {
    return Object.fromEntries(this.seats.map((s) => [s.station, { alias: s.alias, despachados: s.despachados, quemadas: burned(s) }]));
  }

  private podView(s: Seat): PodView {
    // Tras el quinto despacho se sigue mostrando el último pod (la partida ya terminó).
    const pod = this.podAt(s, this.oleadas ? s.despachados : Math.min(s.despachados, this.pods.length - 1));
    // Campo por campo, sin `solucion`: la solución nunca sale del árbitro.
    return {
      numero: s.despachados + 1,
      nivel: this.ejercicios && !this.podsFijos ? (Math.min(s.despachados, this.pods.length - 1) + 1) as 1 | 2 | 3 : nivelDePod(this.nivel, this.oleadas ? 0 : Math.min(s.despachados, this.pods.length - 1)),
      zonas: pod.zonas.map((z) => {
        const { zona, nombre, circuito, volts, opciones, r1, cadena, consumo, arranque, plantilla, enunciado, averia, rama, led, inicial, ajustable, esquema, ej } = this.zonaDe(s, pod, z.zona)!;
        const reparada = s.repaired.has(zona);
        // Diagnóstico: síntoma, medidas que quedan y, solo ya reparada (la marcó bien), qué avería tenía; `muerta` y `real` nunca viajan.
        const diag = esDiag({ circuito }) && { enunciado, ...(rama && { rama }), medidasRestantes: Math.max(0, PRESUPUESTO_MEDIDAS - (s.medidas.get(zona) ?? 0)), ...(reparada && { averia }) };
        const ejercicio = ej && { reto: visto(ej) };
        return { zona, nombre, circuito: circuito as Circuito, volts, opciones: [...opciones], reparada, ...ejercicio, ...(led && { led }), ...(inicial && { inicial }), ...(ajustable && { ajustable }), ...(esquema && { esquema }), ...(plantilla && { enunciado: ENUNCIADOS[plantilla as Plantilla] }), ...(r1 && { fija: `R1 ${r1} Ω` }), ...(consumo && { fija: `${arranque ? "Motor" : "Consumo"} ${String(consumo).replace(".", ",")} A` }), ...(cadena && { cadena: [...cadena] }), ...diag };
      }),
    };
  }

  private rivalView(s: Seat): RivalView {
    const estado = !s.peer ? "sin-conexion" : this.now() < s.penalUntil ? "penalizado" : "reparando";
    const sab = s.sab && this.now() < s.sab.hasta ? s.sab.tipo : undefined;
    // el marcador del rival: los niveles perdidos por tiempo no cuentan
    return { alias: s.alias, despachados: s.despachados - s.enojados.length, estado, ...(s.mejora && { mejora: s.mejora }), ...(sab && { sabotaje: sab }) };
  }

  private snapshot(s: Seat): ServerMsg {
    const other = this.seats.find((x) => x !== s);
    return {
      t: "start", ...(this.podLimitMs && { podLimiteMs: this.limitePod(s), podRestanteMs: Math.max(0, this.limitePod(s) - (this.now() - s.podInicio)) }), restanteMs: this.practica ? 0 : this.limitMs - (this.now() - this.startAt), despachados: s.despachados,
      total: this.oleadas ? 0 : this.pods.length, nivel: nivelDePod(this.nivel, 0), demo: this.demo !== false, pod: this.podView(s), rival: other ? this.rivalView(other) : null,
      racha: s.penalties.racha,
      ...(this.escalaMedir && { medirBase: this.medirMs * this.medirFactor }), ...(this.escalaMedir && s.medidas.size > 0 && { proxMedir: Object.fromEntries([...s.medidas.keys()].map((z) => [z, this.proxMedir(s, z)])) }),
      ...(!this.practica && { limpios: s.limpios }),
      ...(this.mejorasDuelo && { sabotajeLimpios: this.sabLimpios }), ...(s.oferta && { oferta: [...s.oferta] }), ...(s.mejora && { mejora: s.mejora }),
      ...(s.sab && this.now() < s.sab.hasta && (s.sab.tipo !== "enfriamiento" || s.penalties.largoHasta > 0) && { sabotaje: { tipo: s.sab.tipo, ms: s.sab.hasta - this.now(), de: s.sab.de } }),
      ...(this.practica && { practica: true }), ...(this.oleadas && { oleadas: true }), ...(this.ejercicios && { mecanica: this.mecanica }), ...(this.modo !== "aprendiz" && { modo: this.modo }),
    };
  }

  /** Progreso de `s` hacia su rival, solo si cambió. Nunca incluye piezas ni soluciones. */
  private syncRival(s: Seat, t0?: number): void {
    const view = this.rivalView(s);
    const key = JSON.stringify(view);
    if (key === s.lastRival) return;
    s.lastRival = key;
    const other = this.seats.find((x) => x !== s);
    if (other?.peer) this.send(other.peer, { t: "rival", ...view, ...(t0 !== undefined && { t0 }) });
  }

  private broadcastLobby(): void {
    this.broadcast({ t: "lobby", phase: this.phase, players: this.seats.map(({ station, alias, ready }) => ({ station, alias, ready })) });
  }

  private broadcast(msg: ServerMsg): void {
    for (const s of this.seats) if (s.peer) this.send(s.peer, msg);
  }
}

/** Jugada de un error ya visto en pantalla (ver `falloVisto`). */
const FALLO_VISTO = /^x[:!][A-Za-z]{1,16}(#\d{1,6})?$/;
const burned = (s: Seat) => s.penalties.attemptsLog.filter((a) => a.burned).length;
