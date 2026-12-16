/**
 * Contrato de mensajes entre árbitro y clientes. Solo tipos y validaciones puras: lo importan
 * el árbitro (Node) y el cliente Phaser (navegador), así que no puede depender de Node.
 *
 * Cliente -> árbitro: Hello | Ready | TestMsg | Dispatch | MedirMsg
 * Árbitro -> cliente: Welcome | Full | Lobby | Countdown | Snapshot | Result | Dispatched | Reject | Rival | End | Medida
 * La solución del pod nunca viaja: el cliente manda su elección y recibe solo el veredicto.
 * Tampoco viaja la semilla de la partida: con ella y el generador se reconstruirían las soluciones.
 *
 * Cambios del generador de pods (RF-06), compatibles con el cliente anterior:
 *  - Circuito suma "luces" (2 focos), "interruptor" (motor) y "fusible" (calefactor del Reactor).
 *  - ZonaView suma `nombre` (radar|cabina|turbina|reactor), `volts` de la batería y `opciones`:
 *    los id de pieza que ofrece la gaveta, ya en orden aleatorio. Resistencias: "100", "220", "470",
 *    "1000" (Ω); cableado: "serie", "paralelo", "puente"; fusibles: "0.5", "1", "3" (A).
 *  - TestMsg suma `pieza` (uno de `opciones`). Si falta, se usa String(ohms), como antes.
 *  - Snapshot suma `nivel`. Cada pod trae de 1 a 4 zonas (antes, siempre las mismas 2).
 *  - PodView suma `nivel` (opcional): el nivel de ese pod. En el perfil "mixto" el pod 5 es de nivel 2 y el Snapshot
 *    trae el nivel base (1).
 *
 * Nivel 2, tres familias nuevas: "combinar" (Radar: gaveta una|serie|paralelo de dos resistencias de 220 Ω), "divisor" (Reactor: R2 contra la R1 fija
 *  que llega en `ZonaView.fija`) y "protegido" (Turbina: resistencia en serie con un diodo de protección). `fija` es opcional.
 *
 * Nivel 2, «cadena» (cambiar la pieza muerta; sustituye a invertido/abierto en los sorteos, que siguen en el motor): ZonaView suma `cadena`
 *  (aditivo). `opciones` son los repuestos de la gaveta ("cable", "led", "ledInv", "r220"…). TestMsg/MedirMsg.pieza es «hueco:repuesto»
 *  (hueco 1..n, p. ej. "2:led") o, solo para medir, "ninguna"; los puntos de medida son "t1".."tn". Misma validación, mismas penalizaciones.
 *
 * Nivel 3 «Experto» (aditivo): `Nivel` suma 3. Reutiliza las familias de resistencia (led, cabina) con los mismos id en Ω ("100"…"1000"): el CLIENTE oculta el texto y
 *  muestra las bandas de color cuando `PodView.nivel` es 3. Familia nueva "fusible3" (Reactor, 12 V): `opciones` son id de fusible «forma:amperios» ("5x20F:1", "5x20T:2",
 *  "6x32F:10", "car:7.5"); `ZonaView.fija` trae el consumo impreso en el pod («Consumo 0,9 A»; «Motor 1,8 A» = carga con arranque fuerte). La corriente nominal y el veredicto siguen solo en el árbitro.
 *
 * Nivel 3, «placa experta» (aditivo; engine/placa3.ts): familia "placa3" (Cabina, pods con cables). ZonaView suma `enunciado` (el problema, p. ej.
 *  «El interruptor debe apagar solo el LED rojo»); `opciones` son las piezas de las gavetas «tipo:valor:n» ("R:470:1", "L:rojo:1", "D:1N4007:1",
 *  "S:int:1", "S:pul:1", "C:100uF:1"), con sobrantes y trampas. TestMsg/MedirMsg.pieza es la placa entera «id@f,c[^];…|h1>h2;…» (piezas | cables);
 *  MedirMsg.punto son dos agujeros «h1~h2» (punta roja ~ negra). Verdict suma "mal" («mal conectado»: no cumple el objetivo, sin decir qué
 *  conexión falla), que penaliza como «poco». No viajan la solución de referencia, las trampas ni el objetivo estructurado.
 *
 * «Diagnóstico» (aditivo, sin subir PROTOCOL_VERSION; engine/diagnostico.ts; apagada por defecto, se enciende con CIRCUITSYNC_DIAGNOSTICO=1 u opción `diagnostico`): familia "diagnostico", un circuito en serie
 *  ya armado con una pieza averiada. ZonaView trae `cadena` (rótulos desde el +: "r220", "led", "cable"), `opciones` = "marcar:1".."marcar:n", `enunciado` (síntoma del
 *  LED) y `medidasRestantes` (3 por zona y pod). MedirMsg: pieza "ninguna", modo tensión o continuidad, punto "t1".."tn"; la Medida suma `restantes`; sin medidas,
 *  Reject "sin medidas". TestMsg.pieza = "marcar:k": «correcto» repara la zona (y ZonaView suma `averia`); una sana da «mal» con el enfriamiento normal (nunca quema).
 *
 * Ejercicios (protocolo 3, histórico: lo reemplaza el protocolo 4): familias "empuje", "freno", "reparar", "linterna" y "armar". ZonaView suma `reto`; TestMsg.pieza es la jugada
 *  en texto. Solo la linterna se mide en el árbitro: MedirMsg pieza "ninguna", modo tensión, punto «a~b» (0..4); 3 medidas, y un cambio errado deja al menos una.
 *
 * Protocolo 4 (histórico, lo reemplaza el 5; NO compatible; propuestas/PLAN-PARTIDA-V3.md; engine/ejercicios/): 5 pods en orden fijo, familias "reparar", "medir",
 *  "voltaje", "armar", "freno" (salen empuje y linterna; sin fusibles en la partida). Jugadas en texto con «#n» al final; árbitro y cliente se despliegan juntos.
 *  Hello suma `version`: sin ella o < 4 el árbitro responde Full «cliente antiguo: recarga la página». ZonaView suma `progreso` (olas del pod 5);
 *  Medida.pasa vale también en ejercicios (pod 2, modo continuidad). Verdict no cambia.
 *
 * Protocolo 5 (PROTOCOL_VERSION = 5; lo amplía el 6; NO compatible; handoff/plan-4-mecanicas.md): una partida = UNA mecánica (`Mecanica`: "compuerta",
 *  "reparacion", "voltaje", "placa") con sus 3 niveles seguidos: 3 pods, uno por nivel. Hello con versión < 5 recibe Full «cliente antiguo: recarga la página».
 *  Snapshot suma `mecanica`; `total` = 3; PodView.nivel = 1..3 (nivel del ejercicio + 1). ZonaView.circuito = la mecánica y `reto` el ejercicio visto.
 *  TestMsg.pieza = la jugada en texto (engine/ejercicios/index.ts) con «#n» final. Los ejercicios no se miden en el árbitro (el multímetro es del cliente):
 *  MedirMsg en una zona de ejercicio recibe Reject «medida no válida». Salen `progreso` y las medidas del pod «medir».
 *
 * Modo TÉCNICO (aditivo, sin subir PROTOCOL_VERSION; handoff/tecnico-contrato.md): Snapshot.modo "tecnico" en voltaje y reparacion. Solo lo usan
 *  la práctica y el bot (árbitro en el navegador); en línea no hay salas Técnico (llegará con la sala genérica, protocolo 7).
 * Modo MAESTRO (aditivo, sin subir PROTOCOL_VERSION; compuerta y placa, engine/ejercicios/compuertaMaestro.ts y placaMaestro.ts): Snapshot.modo "maestro";
 *  solo práctica y bot. Compuerta: cada «test» fallido resta MULTA_PROBAR_MS (15 s) del nivel en curso y, tras el Result, el árbitro manda PistaCobrada
 *  con lo que queda (no en la práctica). Placa: la Pista del Experto (30 s) y, con `medida: true`, una medida de más (MEDIDA_EXTRA_MS, 10 s), ambas con PistaCobrada.
 * Protocolo 6 (PROTOCOL_VERSION = 6; handoff/placa-experto-contrato.md): modo EXPERTO de la mecánica «placa». Hello < 6 recibe Full «cliente antiguo».
 *  Snapshot suma `modo: "experto"` (ausente = Aprendiz) y el `reto` de la placa suma `modo: "experto"`; SalaInfo/SalaPublica suman `modo` (la lista
 *  muestra «placa experto»; en Photon el árbitro abre una sala libre más para ella). Cliente -> árbitro suma Pista ("pista"): el árbitro cobra
 *  PISTA_MS (30 s) del nivel en curso y responde PistaCobrada ("pista-cobrada", con lo que queda del nivel) o Reject («sin tiempo», «pista no válida»).
 *
 * Despacho explícito (anteproyecto, RF-03). NO compatible con el cliente anterior:
 *  - Reparar la última zona ya no despacha: el Result trae el pod con todas sus zonas `reparada` y
 *    `despachados` sin cambiar. El jugador manda Dispatch ("despachar") y solo entonces cuenta el pod.
 *  - Respuesta: Dispatched ("despachado", con el pod siguiente) o Reject con `reason`
 *    "faltan zonas por reparar" | "la partida no está en juego". El rival recibe Rival con el
 *    nuevo `despachados` solo tras un Dispatched.
 *  - Despachos casi simultáneos: gana el primero que llega al árbitro (procesa en orden de llegada).
 *
 * Carrera final y podio (propuesta A+D), compatible con el cliente anterior:
 *  - End con phase "fin" suma `carrera` por estación: pod que corre, llamas de turbo, tiempo por pod y
 *    «qué repasar». El ganador sigue siendo `winner` (decidido antes de la carrera, sin azar).
 *  - Quien se reconecta tras el fin (mismo alias, mientras la sala siga abierta: 30 s) recibe Welcome y el mismo End.
 *
 * Modo demo, compatible con el cliente anterior:
 *  - Snapshot suma `demo`: true si el árbitro corre con --demo (cableado en Cabina/Turbina) o con
 *    --demo radar (5 pods solo con Radar); el cliente distingue cuál por las zonas del pod. No revela
 *    la solución ni la semilla; el cliente lo usa solo para ocultar pestañas y herramientas.
 *
 * Multímetro, compatible con el cliente anterior:
 *  - MedirMsg ("medir"): zona, pieza o montaje puesto (uno de `opciones`), modo y punto ("pieza",
 *    "carga1", "carga2"). No es «Probar»: no penaliza, no cuenta como intento ni entra en el CSV.
 *  - Medida ("medida"): solo lo que mostraría el multímetro: en continuidad, si pasa (batería
 *    desconectada); en tensión, el tramo («nada» | «parte» | «toda») y la fracción de la batería
 *    redondeada a décimas. Suma `dial` (poco | correcto | demasiado): la zona del dial de la pieza PUESTA, medida con el criterio físico de cada
 *    familia (ver engine/medir.ts); es lo mismo que daría CHECK sobre esa pieza, pero sin coste y sin decir cuál otra es la correcta. Nunca la corriente ni la solución. Error: Reject "medida no válida".
 *
 * Modo práctica (SCRUM-151), compatible con el cliente anterior:
 *  - Snapshot suma `practica`: true si el árbitro corre en práctica (un jugador, sin rival, sin límite de tiempo:
 *    `restanteMs` va en 0). Al despachar los 5 pods llega un End sin `carrera`. El cliente vuelve a la entrada.
 */
import type { Label } from "./engine/circuit.js";
import type { EjercicioVisto, Mecanica, ModoPlaca } from "./engine/ejercicios/index.js";

export type { Mecanica, ModoPlaca };

export type Station = "A" | "B";
export type Phase = "esperando" | "listo" | "cuenta" | "jugando" | "fin" | "anulada";
export type RivalStatus = "reparando" | "penalizado" | "sin-conexion";
export type Circuito = "led" | "cabina" | "luces" | "interruptor" | "fusible" | "invertido" | "abierto" | "combinar" | "divisor" | "protegido" | "cadena" | "fusible3" | "placa3" | "perilla" | Mecanica;
/** `Circuito` + "diagnostico" (aditivo; aparte para que los `Record<Circuito, …>` del cliente compilen hasta que tenga la pantalla Diagnóstico). */
export type Familia = Circuito | "diagnostico";
export type ZonaNombre = "radar" | "cabina" | "turbina" | "reactor";
export type Nivel = 1 | 2 | 3;
export type Verdict = Label | "corto" | "mal";

/** Sabotajes (bloque 4): los concede y aplica el árbitro al rival; ningún mensaje cliente->árbitro los dispara. */
export type TipoSabotaje = "humo" | "enfriamiento" | "sin-pista";
export interface Sabotaje { t: "sabotaje"; tipo: TipoSabotaje; ms: number; de: Station }

/** `version`: PROTOCOL_VERSION del cliente (protocolo 5); sin ella, cliente antiguo. `sesion`: código de clase del docente (opcional, aditivo: un árbitro anterior lo ignora). */
export interface Hello { t: "hello"; alias: string; version?: number; sesion?: string; alumnoId?: string }
/** Código de clase (`sesiones.codigo`: ^[A-Za-z0-9_-]{3,12}$), en mayúsculas como los crea el panel docente; null si no vale. */
export const codigoSesion = (v: unknown): string | null => {
  const c = typeof v === "string" ? v.trim().toUpperCase() : "";
  return /^[A-Z0-9_-]{3,12}$/.test(c) ? c : null;
};
/** `Hello.alumnoId` (aditivo): id opaco del alumno elegido de la lista del docente; null si no vale (el árbitro rechaza el hello). */
export const idAlumno = (v: unknown): string | null => (typeof v === "string" && /^[A-Za-z0-9_-]{1,16}$/.test(v) ? v : null);
export interface Ready { t: "ready" }
export interface TestMsg { t: "test"; seq: number; t0: number; zone: number; ohms?: number; pieza?: string }
export interface Dispatch { t: "despachar"; seq: number; t0: number }
/** "corriente" y "ohmios" (aditivos) solo valen en placa3. */
export type ModoMedir = "continuidad" | "tension" | "corriente" | "ohmios";
/** `fuera` (aditivo, continuidad): la pieza del hueco está quitada del circuito; `pieza` es la quitada o «ninguna». Sin él, el árbitro rechaza «Quita la pieza para medir continuidad» (salvo luces, interruptor, placa3 y los huecos de cadena sin repuesto). */
export interface MedirMsg { t: "medir"; seq: number; t0: number; zone: number; pieza: string; modo: ModoMedir; punto: string; fuera?: boolean }
/** Aditivo (sin subir PROTOCOL_VERSION): el jugador abandona la partida en curso. Un árbitro anterior lo ignora. */
export interface Abandonar { t: "abandonar" }
/**
 * Mejoras en duelo (aditivo; solo con el árbitro en `mejorasDuelo`, CIRCUITSYNC_MEJORAS_DUELO=1). Catálogo de duelo: solo las que alivian al propio
 * jugador y que el árbitro aplica («Doble puntos» queda fuera: son puntos del cliente que el árbitro no puede validar). Duran UN pod (hasta el próximo despacho).
 */
export type MejoraDuelo = "enfriamiento" | "multimetro" | "escudo";
/** El jugador elige una de las `opciones` de la última `mejora-oferta`. Un árbitro anterior lo ignora. */
export interface ElegirMejora { t: "elegir-mejora"; id: MejoraDuelo; seq?: number; t0?: number }
/** Revancha (aditivo; árbitro con `revanchaMs`): `si` false retira la aceptación (por defecto true). Un árbitro anterior lo ignora. */
export interface RevanchaMsg { t: "revancha"; si?: boolean }
/** Protocolo 6, placa Experto (y Maestro, aditivo): el jugador abrió una pista (la cobra el árbitro: PISTA_MS del nivel en curso). `medida` (placa Maestro):
 * una medida de más, que cuesta MEDIDA_EXTRA_MS; un árbitro anterior la cobraría como pista, pero ninguno anterior tiene el modo Maestro de placa. */
export interface PistaMsg { t: "pista"; seq: number; t0: number; medida?: boolean }
export type ClientMsg = Hello | Ready | TestMsg | Dispatch | MedirMsg | Abandonar | ElegirMejora | RevanchaMsg | PistaMsg;

/** Lo que el jugador ve de una zona dañada: nunca cuál de las opciones es la correcta. */
export interface ZonaView { zona: number; nombre: ZonaNombre; /** Puede llegar "diagnostico" (ver `Familia`): un cliente sin esa pantalla debe tratarla como desconocida. */ circuito: Circuito; volts: number; opciones: string[]; reparada: boolean;
  /** Ejercicio de la partida, sin lo secreto (engine/ejercicios.ts). */
  reto?: EjercicioVisto;
  /** placa3: la pila se puede cambiar; `volts` es la que trae puesta. */
  ajustable?: boolean;
  /** placa3: plano que hay que armar (ver `ramasDe`). */
  esquema?: string;
  /** Perilla de voltaje: color del LED; con él la perilla sube la fuente de 0 a `volts`. */
  led?: "rojo" | "amarillo" | "verde" | "azul" | "blanco";
  /** Dato fijo del circuito que se imprime en la placa, p. ej. «R1 470 Ω» (divisor). Nunca revela la solución. */
  fija?: string;
  /** Cadena (nivel 2): las piezas en serie desde el + ("cable", "led", "r220"…), todas con su valor impreso; cuál está muerta por dentro no viaja. */
  cadena?: string[];
  /** placa3 (nivel 3): el problema que hay que resolver en la placa. Diagnóstico: el síntoma visible del LED («El LED no enciende.»…). */
  enunciado?: string;
  /** placa3 «reparar»: montaje averiado con el que llega la placa (codificado, ver engine/placa3.ts). */
  inicial?: string;
  /** Diagnóstico: medidas del multímetro que quedan en esta zona (de 3; se repone al despachar el pod). */
  medidasRestantes?: number;
  /** Diagnóstico en dos ramas (Averías, etapa 2): primera pieza (1..n) de la rama de abajo; las anteriores van en la de arriba. */
  rama?: number;
  /** Diagnóstico, solo con `reparada`: qué tenía la pieza que marcó bien (abierta, en corto o con otro valor). */
  averia?: "abierto" | "corto" | "valor" }
/** `nivel`: en la partida de una mecánica, 1..3 (nivel del ejercicio + 1). */
export interface PodView { numero: number; nivel?: Nivel; zonas: ZonaView[] }
/** `mejora` y `sabotaje` (aditivos): el poder activo del rival y la desventaja que sufre ahora; solo para dibujarlos en su marcador. Ausentes en árbitros viejos o sin poderes. */
export interface RivalView { alias: string; /** Niveles resueltos: sin los perdidos por tiempo (enojados). */ despachados: number; estado: RivalStatus; mejora?: MejoraDuelo; sabotaje?: TipoSabotaje }

/**
 * Ciclo de poderes (práctica, bot y duelo con `mejorasDuelo`): cada LIMPIOS_POR_PODER pods LIMPIOS (despachados sin fallos ni quemadas; acumulados,
 * un pod con fallos o perdido por tiempo no cuenta ni reinicia) el jugador elige un PODER y su rival recibe una DESVENTAJA; el contador vuelve a 0 y se repite.
 * ÚNICO sitio donde se cambia (2 o 3).
 */
export const LIMPIOS_POR_PODER = 2;
/** Versión del protocolo: súbela al cambiar mensajes de forma incompatible. Un árbitro anterior a la v2 no la envía. */
export const PROTOCOL_VERSION = 6;
export interface Welcome { t: "welcome"; station: Station; alias: string; version?: number }
export interface Full { t: "full"; reason: string }
export interface Lobby { t: "lobby"; phase: Phase; players: { station: Station; alias: string; ready: boolean }[] }
export interface Countdown { t: "countdown"; n: number }
/** Inicio de partida o estado completo al reconectar. `limpios`: pods limpios seguidos (0-3); `sabotaje`: el que sigue activo contra ti (`ms` restantes). */
export interface Snapshot { t: "start"; /** Cuenta atrás por pod: duración total y lo que queda del pod actual (ms); ausente en práctica/Oleadas. */ podLimiteMs?: number; podRestanteMs?: number; limpios?: number; sabotaje?: { tipo: TipoSabotaje; ms: number; de: Station }; restanteMs: number; despachados: number; total: number; nivel: Nivel; demo: boolean; practica?: boolean; oleadas?: boolean; /** Protocolo 5: la mecánica de la partida (sus 3 niveles son los 3 pods). */ mecanica?: Mecanica; /** Protocolo 6: "experto" en la placa Experto; "tecnico" y "maestro" (aditivos, solo práctica y bot) en los Técnico y en los Maestro de compuerta y placa; ausente = Aprendiz. */ modo?: "experto" | "tecnico" | "maestro"; /** Racha de despachos del jugador (0-3); con 3 el bono de enfriamiento reducido está listo. */ racha?: number; /** Competitivo, al reconectar: coste (ms) de la próxima medida por zona ya medida en el pod actual. */ proxMedir?: Record<number, number>; /** Competitivo: coste base de medir (ms), para animar la 1.ª medida de cada zona. */ medirBase?: number; pod: PodView; rival: RivalView | null;
  /** Mejoras en duelo: pods limpios seguidos que dan un sabotaje (2; sin el campo, 3) y, al reconectar, la oferta pendiente y la mejora activa. */
  sabotajeLimpios?: number; oferta?: MejoraDuelo[]; mejora?: MejoraDuelo }
/**
 * `escudo`: la mejora «Escudo» (solo práctica) absorbió la quemada: sin bloqueo de 4 s ni quemada contada.
 * `hayMas`: falla encadenada (solo Oleadas): el veredicto es «correcto» pero la zona sigue sin reparar; `pod` ya trae su segunda falla (otra batería y opciones).
 */
export interface Result { t: "result"; seq: number; t0: number; zona: number; veredicto: Verdict; waitMs: number; despachados: number; pod: PodView; escudo?: boolean; hayMas?: boolean;
  /** Racha tras este intento (0-3). `bono`: «listo» al ganarlo, «usado» cuando el fallo lo consumió (waitMs ya viene reducido), «perdido» si una quemada lo borró. */ racha?: number; bono?: "listo" | "usado" | "perdido"; /** Pods limpios seguidos (0-3) tras este intento: un fallo lo pone en 0. */ limpios?: number }
/** Despacho aceptado: `despachados` ya incluye este pod y `pod` es el siguiente. */
export interface Dispatched { t: "despachado"; seq: number; t0: number; despachados: number; pod: PodView; limpios?: number; /** Límite del pod nuevo (ms; aditivo): con zonas de placa es mayor. */ podLimiteMs?: number; /** Sabotaje que ganaste con este despacho y ya se aplicó al rival. */ enviado?: TipoSabotaje; /** El tiempo del pod se agotó: el pod se fue enojado (perdido) y `pod` es el siguiente; `seq` y `t0` valen 0. */ enojado?: boolean }
export interface Reject { t: "reject"; seq: number; t0: number; reason: string; waitMs: number;
  /** Aditivo y opcional: causa concreta en español, pensada para mostrarse al estudiante. `reason` no cambia; los clientes viejos lo ignoran. */ detalle?: string }
export type Tramo = "nada" | "parte" | "toda";
/** Zona del dial del multímetro: lo que hace la pieza puesta (poco = ámbar, correcto = verde, demasiado = rojo). */
export type Dial = "poco" | "correcto" | "demasiado";
export interface Medida { t: "medida"; seq: number; t0: number; zona: number; modo: ModoMedir; punto: string; /** Lo que tarda esta medición (ms): la barra del cliente dura eso. */ medirMs?: number; /** Coste de la próxima medida en esta zona (ms); solo en competitivo. */ proxMs?: number; /** Continuidad: si pasa (también en el pod 2 «medir», protocolo 4). */ pasa?: boolean; tension?: Tramo; fraccion?: number; /** V entre los bornes (2 decimales) y Ω de una resistencia: solo lo que mostraría el aparato. */ voltios?: number; /** null = «OL» (modo ohmios). */ ohmios?: number | null; amperios?: number; /** Aparato mal puesto: no hay cifra, solo qué hacer. */ aviso?: string; /** Zona del dial de la pieza puesta; ausente si la medición no la distingue. */ dial?: Dial; /** Diagnóstico: medidas que quedan en la zona tras esta. */ restantes?: number }
export interface Rival extends RivalView { t: "rival"; t0?: number }
export interface Score { alias: string; despachados: number; quemadas: number }
/** Zona/circuito con fallos del jugador, para «Qué repasar» del podio. */
export interface Repaso { zona: ZonaNombre; /** Puede ser "diagnostico" (ver `Familia`). */ circuito: Circuito; fallos: number; quemadas: number; /** Números (1-5) de los pods donde hubo fallos de este circuito; ausente en árbitros viejos. */ pods?: number[] }
/** Carrera final y podio de un jugador. Solo celebra: el ganador ya lo decidió el árbitro. */
export interface Carril {
  /** Número (1-5) del pod que corre; lo elige el azar del árbitro entre los despachados. */
  pod: number;
  /** Llamas de turbo = despachos limpios (pod sin ningún fallo). Solo visual. */
  llamas: number;
  /** Duración de cada pod despachado (ms), cronómetro hacia arriba sin límite. */
  podMs: number[];
  /** Números (1-5) de los pods que se fueron enojados por tiempo; ausente si ninguno. */
  enojados?: number[];
  /** Ordenado de más a menos fallos; solo zonas con algún fallo. */
  repasar: Repaso[];
}
/** `carrera` solo viene con phase "fin" (carrera final y podio, propuesta A+D). */
export interface End { t: "end"; phase: "fin" | "anulada"; winner: Station | null; reason: string; score: Partial<Record<Station, Score>>; carrera?: Partial<Record<Station, Carril>> }
/** Mejoras en duelo: oferta al completar LIMPIOS_POR_PODER pods limpios; caduca al siguiente despacho. */
export interface MejoraOferta { t: "mejora-oferta"; opciones: MejoraDuelo[] }
/** Mejora activa del jugador (`null`: se gastó o caducó al despachar). */
export interface MejoraActiva { t: "mejora-activa"; id: MejoraDuelo | null }
/** Revancha tras el End: quién aceptó y cuánto queda de ventana; `restanteMs` 0 = revancha cerrada (la sala se cerrará). */
export interface RevanchaEstado { t: "revancha-estado"; aceptan: Station[]; restanteMs: number }
/** Pista cobrada (Experto y placa Maestro), medida de más (placa Maestro) o PROBAR fallido (Maestro de compuerta): `multaMs` descontado del nivel; `podRestanteMs`: lo que queda de su cuenta atrás (ausente en la práctica, sin cuenta atrás). */
export interface PistaCobrada { t: "pista-cobrada"; seq: number; t0: number; multaMs: number; podRestanteMs?: number }
export type ServerMsg = Welcome | Full | Lobby | Countdown | Snapshot | Result | Dispatched | Reject | Rival | End | Medida | Sabotaje | MejoraOferta | MejoraActiva | RevanchaEstado | PistaCobrada;

export const validAlias = (a: unknown): a is string => typeof a === "string" && a.trim().length >= 1 && a.trim().length <= 12;
