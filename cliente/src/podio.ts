/**
 * Lógica pura de la carrera final y el podio (sin Phaser): textos y datos a partir del End del
 * árbitro. El ganador ya viene decidido; la carrera solo celebra. Prueba en test/podio.test.ts.
 * Textos copiados de diseno-taller/prototipo-v3/textos.js (fin, podio, conceptos).
 */
import type { Carril, End, Familia, Station } from "../../spike/src/protocol";
import { NIVELES_PARTIDA } from "../../spike/src/engine/ejercicios";
import { puntosDe } from "./progreso";
import type { Eventos } from "./perfil";

export const TXT = {
  decidido: "Ganó {alias}.",
  regla: "Gana quien complete más niveles;\nsi empatan, quien queme menos.\nLos puntos no deciden.", // 3 líneas de ≤ 33 letras (las que caben a escala 2): no llegan a la nave del podio
  /** En la compuerta no se quema nada: la misma regla del árbitro, dicha sin quemadas (con los mismos niveles, empate). */
  reglaCompuerta: "Gana quien complete más niveles;\ncon los mismos, es empate.\nLos puntos no deciden.",
  decididoEmpate: "Empate: mismos niveles y mismas quemadas (los puntos no deciden).",
  empateCompuerta: "Empate: mismos niveles.", // la regla de debajo ya dice que los puntos no deciden
  porQueAbandono: "{rival} abandonó la partida. ¡Ganas!",
  porQue5: "{alias} completó los 3 niveles primero.",
  porQueMas: "{alias} completó más niveles.",
  porQueQuemados: "Mismos niveles, pero {alias} quemó menos piezas.",
  carreraTitulo: "Carrera final",
  carreraAyuda: "Así terminó la partida. Cada llama es un nivel limpio (sin fallos). Los niveles perdidos por tiempo no suman llama.",
  saltar: "Toca la pantalla para saltar",
  podLuce: "Corre: Pod {n}",
  podio: "Podio",
  primero: "1.º", segundo: "2.º",
  repasar: "Qué repasar",
  repasarNada: "Nada: todo salió a la primera.",
  repasarPistas: "Sin fallos, pero usaste pistas ({pods}): repítelo sin ellas.",
  repasarTiempo: "El cliente se fue enojado en {pods}: si te atascas, pide PISTA.",
  repasarCero: "No completaste ningún nivel. Entra en APRENDER y practica.",
  repasarFaltan: "Te faltaron {n} de 3 niveles: practica en APRENDER para ir más rápido.",
  repasarFalta1: "Te faltó 1 de 3 niveles: practica en APRENDER para ir más rápido.",
  podLento: "Tu nivel más lento fue el {n} ({t}).",
  fantasmaTitulo: "Contra tu récord",
  fantasmaAyuda: "Tu tiempo corre contra tu mejor marca. La carrera es solo para celebrar.",
  fantasmaGana: "¡Superaste tu récord!",
  fantasmaPierde: "Tu récord sigue en pie. ¡Otra vez!",
  fantasmaPrimero: "Primer récord: ahora tienes una marca que batir.",
  fantasmaTu: "Tú · {t}",
  fantasmaRec: "Récord · {t}",
  mejoras: "Mejoras: {m}",
};

/** Nombres cortos de las habilidades (caben enteros en Logros y en la tarjeta de Recompensas). */
export const HABILIDAD: Record<string, string> = {
  led: "Frenar corriente LED", luces: "Luces en paralelo", interruptor: "Interruptor en serie", fusible: "Elegir el fusible", perilla: "Ajustar la perilla",
  invertido: "Polaridad del LED", abierto: "Circuito abierto", combinar: "Serie y paralelo", divisor: "Divisor de tensión",
  protegido: "Caída de tensión", cadena: "Continuidad abierta", fusible3: "Fusible por tamaño", placa3: "Conectar protoboard", diagnostico: "Hallar la avería",
  empuje: "Voltaje y multímetro", freno: "Resistencias en serie", reparar: "Reparar la luz", linterna: "Buscar fallas", armar: "Armar en protoboard",
  voltaje: "Voltaje y multímetro", medir: "Buscar fallas",
  compuerta: "Pulsadores Y / O", reparacion: "Proteger el LED", placa: "Conectar protoboard",
};

// supuesto: concepto (C1..C12 de textos.js) por circuito, según el mapa zona → concepto del handoff.
/** Familias del protocolo 3 que ya no se juegan pero siguen en perfiles (localStorage) y CSV guardados. */
export type FamiliaVieja = "empuje" | "linterna" | "freno" | "reparar" | "armar" | "medir";
/** voltaje y medir repiten el concepto de empuje y linterna: claveDe() los junta con su clave vieja (las estrellas guardadas siguen valiendo). */
export const CONCEPTO: Record<Familia | FamiliaVieja, string> = {
  led: "Frenar la corriente del LED",
  cabina: "Frenar la corriente del LED",
  luces: "Luces en paralelo (un camino cada una)",
  interruptor: "El interruptor va en el camino de lo que controla",
  fusible: "Elegir el fusible", perilla: "Ajustar Ω o voltios hasta 10-20 mA",
  invertido: "El LED conduce en un solo sentido (polaridad)",
  abierto: "Un circuito abierto no deja pasar corriente",
  combinar: "La serie suma resistencias, el paralelo las reparte",
  divisor: "El divisor reparte la tensión entre dos resistencias",
  protegido: "Cada componente en serie usa parte de la tensión",
  cadena: "Localizar la pieza abierta con continuidad",
  fusible3: "Elegir el fusible por tamaño y color",
  placa3: "Conectar en la protoboard solo lo que pide el problema",
  diagnostico: "Medir cada pieza para hallar la averiada",
  empuje: "Ajustar el voltaje y comprobarlo con el multímetro",
  freno: "Leer los colores y sumar resistencias en serie",
  reparar: "La resistencia protege y el interruptor controla",
  linterna: "Medir voltajes para hallar la pieza dañada",
  armar: "Armar en la protoboard un camino completo de + a −",
  voltaje: "Ajustar el voltaje y comprobarlo con el multímetro", medir: "Medir voltajes para hallar la pieza dañada",
  compuerta: "Pulsadores en serie (Y), en paralelo (O) y los dos combinados", // sin regla concreta: cada modo practica una distinta
  reparacion: "La resistencia protege el LED; el capacitor guarda carga y el transistor conmuta",
  placa: "Conectar en la protoboard solo lo que pide el problema", // mismo concepto que placa3: sus estrellas siguen valiendo
};

/** «Qué repasar» en una frase conceptual por circuito (la del circuito más fallado). */
export const FRASE: Record<Familia, string> = {
  led: "Una resistencia mayor frena más la corriente", cabina: "Una resistencia mayor frena más la corriente",
  luces: "En paralelo cada luz tiene su propio camino", interruptor: "El interruptor va en el camino de lo que controla",
  perilla: "Más Ω frena la corriente y más voltios la empujan",
  fusible: "El fusible debe aguantar un poco más que el consumo", invertido: "El LED solo conduce en un sentido: cuida la polaridad",
  abierto: "Un circuito abierto no deja pasar corriente", combinar: "La serie suma resistencias y el paralelo las reparte",
  divisor: "El divisor reparte la tensión entre dos resistencias", protegido: "Cada componente en serie se come parte de la tensión",
  cadena: "Mide continuidad para hallar la pieza abierta", fusible3: "Elige el fusible por tamaño y color",
  placa3: "En la protoboard conecta solo lo que pide el problema", diagnostico: "Mide cada pieza antes de marcar la averiada",
  voltaje: "Mide con el multímetro: el voltaje justo, ni más ni menos",
  compuerta: "En serie hacen falta todos los pulsadores; en paralelo basta uno",
  reparacion: "La resistencia frena la corriente del LED; cuida la polaridad",
  placa: "En la protoboard conecta solo lo que pide el problema",
};
const lista = (n: number[]) => (n.length > 1 ? `${n.slice(0, -1).join(", ")} y ${n.at(-1)}` : String(n[0]));

/** Sprite de carrera del pod N (1-5). supuesto: el pod N de la partida usa el chasis N del kit. */
export const CHASIS = ["pod1_cometa", "pod2_burbuja", "pod3_aguijon", "pod4_yunque", "pod5_raya"] as const;
export const chasis = (pod: number) => CHASIS[(Math.max(1, pod) - 1) % CHASIS.length]!;

/** Chasis de mi carril: mi nave elegida (`mia`, 1-5) o, sin ella, el pod que corre. */
export const chasisCarril = (pod: number, mia?: number) => chasis(mia || pod);

/** Práctica terminada: tu tiempo total contra tu mejor marca de ese pod (`previo`). Igualarla cuenta como ganar. */
export interface Fantasma { ms: number; previo?: number; nave: number; llamas: number; mejoras: string }
export const contraRecord = (ms: number, previo?: number): "primero" | "gana" | "pierde" => (previo === undefined ? "primero" : ms <= previo ? "gana" : "pierde");

export const f = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => String(v[k] ?? m));

export const mmss = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

const otra = (s: Station): Station => (s === "A" ? "B" : "A");
/** Niveles perdidos por tiempo y niveles resueltos de verdad (los perdidos avanzan `despachados` pero no cuentan). */
const perdidosDe = (e: End, s: Station) => e.carrera?.[s]?.enojados?.length ?? 0;
export const resueltos = (e: End, s: Station) => (e.score[s]?.despachados ?? 0) - perdidosDe(e, s);

/** Por qué gané o perdí, en segunda persona y sin repetir el cartel (`yo`: mi estación). */
const TU = {
  gano: { abandono: "{rival} abandonó la partida.", cinco: "Completaste los 3 niveles primero.", quemados: "Mismos niveles, pero quemaste menos piezas.", mas: "Completaste más niveles que tu rival." },
  pierdo: { abandono: "Abandonaste la partida.", cinco: "Tu rival completó los 3 niveles primero.", quemados: "Mismos niveles, pero tu rival quemó menos.", mas: "Tu rival completó más niveles que tú." },
};

/** Por qué ganó (o empate), con los mismos desempates del árbitro. Con `yo`, un solo mensaje en segunda persona. */
export function decision(e: End, yo?: Station, compuerta = false): string {
  const g = e.winner && e.score[e.winner];
  if (!e.winner || !g) return compuerta ? TXT.empateCompuerta : TXT.decididoEmpate;
  const r = e.score[otra(e.winner)];
  // «cinco» (todos los niveles) solo si el GANADOR cerró los 3 sin perder ninguno; con pods perdidos el árbitro decide por pods reparados y quemadas (arbiter `finish`).
  const cinco = e.reason === `${NIVELES_PARTIDA} pods despachados` && resueltos(e, e.winner) >= NIVELES_PARTIDA;
  const caso = e.reason === "abandono" ? "abandono" : cinco ? "cinco" : r && resueltos(e, otra(e.winner)) === resueltos(e, e.winner) ? "quemados" : "mas";
  if (yo) return f(TU[e.winner === yo ? "gano" : "pierdo"][caso], { rival: r?.alias ?? "Tu rival" });
  const porQue = { abandono: TXT.porQueAbandono, cinco: TXT.porQue5, quemados: TXT.porQueQuemados, mas: TXT.porQueMas }[caso];
  return `${f(TXT.decidido, { alias: g.alias })}\n${f(porQue, { alias: g.alias, rival: r?.alias ?? "El rival" })}`;
}

/** Máximo `max` conceptos (los primeros: el árbitro los manda de más a menos fallados); el resto se resume en «+N más». */
export const recortar = (l: string[], max = 2) => (l.length > max ? [...l.slice(0, max), `+${l.length - max} más`] : l);

export interface Fila { puntos: number; puesto: string; alias: string; gana: boolean; tiempo: string; pods: number; limpios: number; /** Pods que se fueron enojados (tiempo agotado): no cuentan como resueltos ni dan puntos ni llama. */ perdidos: number; quemados: number; yo: boolean }

/** Filas del podio (ganador primero) y «qué repasar» del jugador `yo`. */
const niveles = (p: number[]) => `${p.length > 1 ? "niveles" : "nivel"} ${lista(p)}`;
/** «Qué repasar»: un concepto por línea (fallados primero, luego los que se quedaron sin tiempo), con sus pods. */
export function lineasRepaso(fallados: { circuito: Familia; pods?: number[] }[], sinTiempo: { circuito: Familia; pod: number }[], max = 3): string {
  const m = new Map<string, { pods: Set<number>; tarde?: Familia }>();
  for (const x of fallados) { const c = m.get(FRASE[x.circuito]) ?? { pods: new Set<number>() }; x.pods?.forEach((p) => c.pods.add(p)); m.set(FRASE[x.circuito], c); }
  for (const x of sinTiempo) { const c = m.get(FRASE[x.circuito]); if (c) c.pods.add(x.pod); else m.set(FRASE[x.circuito], { pods: new Set([x.pod]), tarde: x.circuito }); }
  const l = [...m].map(([frase, c]) => ({ frase, pods: [...c.pods].sort((a, b) => a - b), tarde: c.tarde }));
  if (l.length === 1 && !l[0]!.tarde) return l[0]!.pods.length ? `${l[0]!.frase}: repasa ${l[0]!.pods.length > 1 ? "los niveles" : "el nivel"} ${lista(l[0]!.pods)}` : l[0]!.frase;
  // Quedarse sin tiempo no es haber fallado el concepto: se dice qué practicar, sin atribuirle un error.
  const lineas = l.slice(0, max).map((c) => (c.tarde ? `Sin tiempo (${niveles(c.pods)}): practica ${HABILIDAD[c.tarde]}` : `${c.frase}${c.pods.length ? ` (${niveles(c.pods)})` : ""}`)).map((t) => (l.length > 1 ? `- ${t}` : t));
  return [...lineas, ...(l.length > max ? [`y ${l.length - max} más`] : [])].join("\n");
}

export function podio(e: End, yo?: Station, sinTiempo: { circuito: Familia; pod: number }[] = [], conPistas: number[] = []) {
  const mio: Carril | undefined = yo ? e.carrera?.[yo] : undefined;
  const fallados = mio?.repasar ?? [], enoj = mio?.enojados ?? [], hechos = yo && e.score[yo] ? resueltos(e, yo) : undefined;
  // niveles sin fallos pero con pista: el árbitro les da llama; el jugador no los hizo solo (prueba 15-dic: «limpios 3» con pistas)
  const sucios = new Set([...fallados.flatMap((x) => x.pods ?? []), ...enoj]), ayudados = [...new Set(conPistas)].filter((n) => !sucios.has(n) && n <= (hechos ?? 0) + enoj.length).sort((a, b) => a - b);
  const est = (["A", "B"] as const).filter((s) => e.score[s]);
  est.sort((a, b) => Number(b === e.winner) - Number(a === e.winner));
  const filas: Fila[] = est.map((s, i) => {
    const sc = e.score[s]!, c = e.carrera?.[s];
    const ms = c?.podMs.reduce((a, b) => a + b, 0) ?? 0;
    return {
      puntos: puntosDe(sc, c),
      puesto: e.winner === null ? TXT.primero : i === 0 ? TXT.primero : TXT.segundo, alias: sc.alias, gana: s === e.winner,
      // Solo tiene sentido el tiempo de quien completó los 3 niveles (el desempate es quién llega primero); si no, «—».
      tiempo: resueltos(e, s) >= NIVELES_PARTIDA ? mmss(ms) : "—", pods: resueltos(e, s), limpios: Math.max(0, (c?.llamas ?? 0) - (s === yo ? ayudados.length : 0)), perdidos: perdidosDe(e, s), quemados: sc.quemadas, yo: s === yo,
    };
  });
  // Un concepto por línea; zonas distintas con el mismo concepto se juntan.
  const repasar = fallados.length || sinTiempo.length
    ? lineasRepaso(fallados, sinTiempo)
    : enoj.length ? f(TXT.repasarTiempo, { pods: `${enoj.length > 1 ? "los niveles" : "el nivel"} ${lista(enoj)}` }) : hechos === 0 ? TXT.repasarCero
    // Sin fallos pero sin terminar (el rival acabó antes): no es «todo salió a la primera». Si el rival abandonó, no hay nada que repasar.
    : hechos !== undefined && hechos < NIVELES_PARTIDA && e.reason !== "abandono" ? (NIVELES_PARTIDA - hechos === 1 ? TXT.repasarFalta1 : f(TXT.repasarFaltan, { n: NIVELES_PARTIDA - hechos })) : ayudados.length ? f(TXT.repasarPistas, { pods: niveles(ayudados) }) : TXT.repasarNada;
  const lento = mio?.podMs.reduce((m, ms, i) => (ms > m.ms ? { n: i + 1, ms } : m), { n: 0, ms: -1 });
  return { filas, repasar, podLento: lento && lento.n ? f(TXT.podLento, { n: lento.n, t: mmss(lento.ms) }) : null };
}

/** Una tarjeta de la pantalla de Recompensas: título corto, detalle (≤ 2 líneas) y si destaca (insignia nueva). */
export interface Tarjeta { titulo: string; detalle?: string; destacada?: boolean }
const corto = (t: string, n = 72) => (t.length > n ? `${t.slice(0, n - 3)}...` : t);

/** Por qué una habilidad no tiene las 3 estrellas («0 de 3» sin explicación confundía, 15-dic). */
export const PORQUE_ESTRELLAS = "Cada fallo o pieza quemada baja estrellas. Acertar a la primera las sube.";
/** Lista de recompensas de la partida en tarjetas (la pantalla las revela de a una). Máximo `max`; las insignias van al final y mandan. */
export function tarjetasRecompensa(ev: Eventos, max = 5): Tarjeta[] {
  const t: Tarjeta[] = [];
  if (ev.modo) t.push({ titulo: "Modo nuevo abierto", detalle: ev.modo });
  if (ev.naves.length) t.push({ titulo: "Nave nueva", detalle: corto(ev.naves.join(", ")) });
  // solo las que tienen o tenían estrellas; «1 de 3 estrellas», no «1/3»: tras 3/3 niveles se leía como niveles (8-dic)
  const hab = ev.habilidades.filter((c) => c.estrellas || c.antes);
  if (hab.length) t.push({ titulo: "Habilidades", detalle: hab.map((c) => `${HABILIDAD[c.clave] ?? c.nombre}: ${c.estrellas} de 3 estrellas${c.estrellas > c.antes ? " ↑" : c.estrellas < c.antes ? " ↓" : ""}`).join(", ") + (hab.some((c) => c.estrellas < 3) ? `. ${PORQUE_ESTRELLAS}` : "") });
  const ins = ev.insignias.map((i): Tarjeta => ({ titulo: `Insignia: ${i.nombre}`, detalle: corto(i.descripcion), destacada: true }));
  if (!t.length && !ins.length) return [{ titulo: "Sin novedades", detalle: "Sigue practicando" }];
  const libres = Math.max(0, max - Math.min(ins.length, max));
  const resto = ins.length > max ? ins.length - max + 1 : 0; // si no caben todas, la última resume las demás
  return [...t.slice(0, libres), ...ins.slice(0, resto ? max - 1 : max), ...(resto ? [{ titulo: `Y ${resto} insignias más`, destacada: true }] : [])];
}

/** x de la etiqueta (centrada, de ancho `ancho`) dentro del carril en `x`: sobre la nave, pero sin salirse por la izquierda mientras la nave entra («GIVAL: BOT»). */
export const xEtiqueta = (x: number, ancho: number) => Math.max(0, ancho / 2 + 6 - x);
