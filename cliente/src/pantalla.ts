/**
 * Lógica de pantalla pura (sin Phaser ni red): qué escena y qué textos ve el jugador a partir de
 * los mensajes del árbitro. La prueba vive en test/pantalla.test.ts.
 */
import type { DificultadBot } from "./contraBot";
import { PROTOCOL_VERSION, validAlias, type End, type Medida, type Nivel, type PodView, type RivalView, type ServerMsg, type Station } from "../../spike/src/protocol";
import { vistaDeVeredicto, type Vista } from "./vista";
import type { Mecanica } from "../../spike/src/engine/ejercicios";

/** "carrera" y "podio": fin normal con carrera final; "fin": partida anulada (o árbitro sin carrera). */
export type Fase = "entrar" | "sala" | "cuenta" | "taller" | "carrera" | "podio" | "fin";

export interface Pantalla {
  fase: Fase;
  /** Aviso para el jugador (error de entrada, rechazo del árbitro). */
  aviso: string | null;
  /** Aviso discreto (Sala) si el árbitro habla otra versión del protocolo; la partida sigue. */
  versionAviso?: string;
  station?: Station;
  alias?: string;
  jugadores: { station: Station; alias: string; ready: boolean }[];
  cuenta: number;
  despachados: number;
  total: number;
  nivel: Nivel;
  /** Protocolo 5: el pod (mecánica) de la partida; ausente antes del start. Perfil y podio lo usan para récords. */
  mecanica?: Mecanica;
  /** Placa Experto (protocolo 6) o Técnico (voltaje y reparacion); ausente = Aprendiz (Novato). */
  modo?: "experto" | "tecnico" | "maestro";
  /** Práctica en solitario: sin rival ni reloj; al terminar se vuelve a la entrada (SCRUM-151). */
  practica: boolean;
  /** Piezas quemadas de la partida. */
  quemadas: number;
  pod?: PodView;
  /** "Despachar" enviado, esperando la confirmación o el rechazo del árbitro. */
  despachando: boolean;
  rival: RivalView | null;
  /** Racha de pods limpios según el árbitro. */
  racha: number;
  /** Último veredicto del árbitro, por zona. */
  vistas: Record<number, Vista>;
  /** Hora local (ms) en que se acaba el tiempo de partida. */
  terminaEn: number;
  /** Cuenta atrás por pod (T13): duración total (ms) y hora local en que se agota el pod actual; sin ellas (práctica/Oleadas) no hay barra. */
  podLimite?: number;
  podHasta: number;
  /** Pods que se fueron enojados por tiempo; `n` crece para que la escena anime la salida una vez. */
  enojados: number;
  /** Hora local (ms) en que termina el bloqueo que anuncia el aviso ("espera N s"). */
  esperaHasta: number;
  fin?: { titulo: string; detalle: string };
  /** Mensaje de fin tal cual (carrera y podio se pintan desde aquí). */
  end?: End;
  /** Última lectura del multímetro (la escena la muestra tras ~1 s; ver multimetro.ts). */
  medida?: Medida;
}

/** La partida ya terminó: no se reconecta y el resultado se conserva. */
export const terminada = (p: Pantalla) => p.fase === "fin" || p.fase === "carrera" || p.fase === "podio";

export function inicial(): Pantalla {
  return {
    fase: 'entrar',
    alias: '',
    aviso: null,
    jugadores: [],
    cuenta: 0,
    despachados: 0,
    total: 5,
    nivel: 1,
    practica: false,
    quemadas: 0,
    racha: 0,
    despachando: false,
    rival: null,
    vistas: {},
    terminaEn: 0,
    esperaHasta: 0,
    podHasta: 0,
    enojados: 0
  };
}

export const despachable = (p: Pantalla | undefined): boolean => 
  !!p && p.fase === "taller" && !p.despachando && !!p.pod?.zonas.every((z) => z.reparada);

/** Cambiar de panel da el aviso por leído: hay que borrarlo del estado o el menú lo repinta al volver. Al montar el menú no (aún no se ha visto). */
export const avisoLeido = (montado: boolean, antes: unknown, despues: unknown) => montado && antes !== despues;

export const normalizarCodigo = (c: string) => c.trim().toUpperCase();

/** null si se puede entrar; si no, el aviso a mostrar. */
export function validarEntrada(codigo: string, alias: string): string | null {
  if (!/^[A-Z0-9]{6}$/.test(normalizarCodigo(codigo))) return "El código tiene 6 letras o números";
  if (!validAlias(alias)) return "El alias debe tener de 1 a 12 caracteres";
  return null;
}

const BOT: Record<DificultadBot, string> = { facil: "SUAVE", normal: "MEDIO", dificil: "DURO" };
/** Nombre del rival en el HUD: «BOT SUAVE/MEDIO/DURO» al jugar solo; su alias en línea. */
export const nombreRival = (_r: RivalView | null, bot: DificultadBot | null = null) => (bot ? `BOT ${BOT[bot]}` : "RIVAL"); // en el HUD el rival no lleva apodo: TÚ vs RIVAL
/** Marcador del HUD (niveles resueltos; los perdidos por tiempo no cuentan): «TÚ 2/5» y «RIVAL 1/5». */
export const textoTu = (n: number, total = 5) => `TÚ ${n}/${total}`;
export const textoRival = (r: RivalView | null, total = 5, bot: DificultadBot | null = null) => `${nombreRival(r, bot)} ${r?.despachados ?? 0}/${total}`;

const segundos = (ms: number) => Math.ceil(ms / 1000);
export function textoRechazo(reason: string, waitMs: number, detalle?: string): string {
  if (detalle) return detalle; // el árbitro ya explica la causa; `reason` queda para los clientes viejos
  if (reason === "enfriamiento") return `Espera ${segundos(waitMs)} s y vuelve a probar`;
  if (reason === "quemada") return `Pieza quemada: espera ${segundos(waitMs)} s`;
  if (reason === "sin-cambios") return "Nada cambió. Cambia una pieza o un cable.";
  return reason.charAt(0).toUpperCase() + reason.slice(1);
}

export function textoFin(e: End, yo?: Station): { titulo: string; detalle: string } {
  const titulo = e.phase === "anulada" ? "Partida anulada" : e.winner === null ? "Empate" : e.winner === yo ? "¡Ganaste!" : "Perdiste";
  const detalle = (["A", "B"] as const)
    .flatMap((s) => { const x = e.score[s]; return x ? [`${x.alias}: ${x.despachados - (e.carrera?.[s]?.enojados?.length ?? 0)} niveles, ${x.quemadas} quemadas`] : []; })
    .join("\n");
  return { titulo, detalle: `${e.reason.replace("pods despachados", "niveles completados")}\n${detalle}` }; // el motivo es texto del árbitro
}

export const AVISO_ENOJADO = "¡El cliente se fue enojado!";

/** Fracción (0-1) que queda del tiempo del pod actual; 1 sin cuenta atrás. */
export const podRestante = (p: Pantalla, ahora: number) => (p.podLimite ? Math.min(1, Math.max(0, (p.podHasta - ahora) / p.podLimite)) : 1);

/** x del borde izquierdo de la nave en su carril (0 pods = salida; `total` pods = pegada a la meta). */
export const xNave = (pods: number, total = 5) => Math.round(52 + (Math.min(Math.max(pods, 0), total) * 198) / (total || 5));

/** "mm:ss" del tiempo restante. */
export const reloj = (p: Pantalla, ahora: number) => {
  const s = Math.max(0, Math.ceil((p.terminaEn - ahora) / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** El aviso con el "espera N s" descontando en vivo; al acabar el bloqueo se quita la espera. */
export function avisoVivo(p: Pantalla, ahora: number): string | null {
  const s = segundos(p.esperaHasta - ahora);
  const t = p.aviso?.replace(/( · )?espera \d+ s( y vuelve a probar| para volver a probar( esta zona)?)?/i, (m, sep: string | undefined) =>
    s > 0 ? m.replace(/\d+/, String(s)) : sep ? "" : "ya puedes volver a probar");
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : null;
}

/** Versión del árbitro distinta de la del cliente (o ausente: árbitro anterior a la v2): pide recargar; null si coincide. */
export const avisoVersion = (v: number | undefined): string | null => v === PROTOCOL_VERSION ? null : "Versión distinta del servidor: recarga la página";

export function reducir(p: Pantalla, m: ServerMsg, ahora: number): Pantalla {
  switch (m.t) {
    // Al reconectar en plena partida no se pasa por la Sala: el "start" que sigue repone el taller. En práctica (marcada antes del welcome) tampoco.
    case "welcome": return { ...p, fase: p.fase === "entrar" && !p.practica ? "sala" : p.fase, aviso: null, versionAviso: avisoVersion(m.version) ?? undefined, station: m.station, alias: m.alias };
    case "full": return { ...p, aviso: m.reason.charAt(0).toUpperCase() + m.reason.slice(1) };
    // Si alguien se va durante la cuenta, el árbitro vuelve a la sala.
    case "lobby": return { ...p, jugadores: m.players, fase: p.fase === "cuenta" ? "sala" : p.fase };
    case "countdown": return { ...p, fase: "cuenta", cuenta: m.n };
    case "start": return {
      ...p, fase: "taller", aviso: null, despachados: m.despachados, total: m.total, nivel: m.nivel ?? 1, mecanica: m.mecanica, modo: m.modo, practica: m.practica ?? false, quemadas: m.despachados === 0 ? 0 : p.quemadas, racha: m.racha ?? 0, pod: m.pod, rival: m.rival,
      despachando: false, vistas: {}, terminaEn: ahora + m.restanteMs, end: undefined,
      podLimite: m.podLimiteMs, podHasta: m.podLimiteMs ? ahora + (m.podRestanteMs ?? m.podLimiteMs) : 0, enojados: m.despachados === 0 ? 0 : p.enojados,
    };
    case "result": {
      const zonaR = p.pod?.zonas.find((z) => z.zona === m.zona), circuito = zonaR?.circuito;
      const vista = vistaDeVeredicto(m.veredicto, circuito, !!zonaR?.led);
      const listo = m.pod.zonas.every((z) => z.reparada);
      return {
        ...p, despachados: m.despachados, pod: m.pod, esperaHasta: ahora + m.waitMs, racha: m.racha ?? p.racha,
        quemadas: p.quemadas + Number(m.veredicto === "se quema" || m.veredicto === "corto"),
        vistas: { ...p.vistas, [m.zona]: vista },
        aviso: listo ? "¡Pod reparado!" : m.waitMs ? `${vista.mensaje} · espera ${segundos(m.waitMs)} s` : vista.mensaje,
      };
    }
    // El contador sube solo aquí: cuando el árbitro confirma el despacho.
    case "despachado": return {
      ...p, despachados: m.despachados, pod: m.pod, despachando: false, vistas: {},
      podLimite: m.podLimiteMs ?? p.podLimite, podHasta: (m.podLimiteMs ?? p.podLimite) ? ahora + (m.podLimiteMs ?? p.podLimite)! : 0, // cada pod nuevo arranca con su cuenta atrás completa
      aviso: m.enojado ? AVISO_ENOJADO : "¡Pod despachado!", ...(m.enojado && { enojados: p.enojados + 1 }),
    };
    // Un rechazo sin espera (medir ocupado, medida no válida) no borra el enfriamiento que ya corre.
    case "reject": return { ...p, despachando: false, aviso: textoRechazo(m.reason, m.waitMs, m.detalle), esperaHasta: m.waitMs > 0 ? ahora + m.waitMs : p.esperaHasta };
    // Medir no toca avisos ni bloqueos: solo guarda la lectura.
    case "medida": return { ...p, medida: m };
    // Pista pagada (Experto): la cuenta atrás del nivel baja 30 s.
    case "pista-cobrada": return m.podRestanteMs === undefined ? p : { ...p, podHasta: ahora + m.podRestanteMs };
    case "rival": return { ...p, rival: { alias: m.alias, despachados: m.despachados, estado: m.estado },
      aviso: !p.practica && m.despachados >= p.total && p.despachados < p.total ? `${m.alias} terminó sus ${p.total} niveles primero: la partida terminó.` : p.aviso };
    case "end":
      if (p.practica) return { ...inicial(), alias: p.alias, aviso: "Práctica terminada: ¡buen trabajo!", end: m };
      return { ...p, fase: m.phase === "fin" && m.carrera ? (p.fase === "podio" ? "podio" : "carrera") : "fin", fin: textoFin(m, p.station), end: m };
    default: return p;
  }
}



