/**
 * Lógica pura de la carrera final y el podio (sin Phaser): textos y datos a partir del End del
 * árbitro. El ganador ya viene decidido; la carrera solo celebra. Prueba en test/podio.test.ts.
 * Textos copiados de diseno-taller/prototipo-v3/textos.js (fin, podio, conceptos).
 */
import type { Carril, End, Familia, Station } from "../../spike/src/protocol";
import { DIAGNOSTICO, puntosDe } from "./progreso";
import type { Eventos } from "./perfil";

export const TXT = {
  decidido: "Ganó {alias}.",
  regla: "Gana quien despacha 5 pods primero.\nSin tiempo: más pods; luego menos quemados", // 2 líneas de ≤ 42 letras a escala 2
  decididoEmpate: "Empate: mismos pods y mismos quemados.",
  porQueAbandono: "{rival} abandonó la partida. ¡Ganas!",
  porQue5: "{alias} despachó sus 5 pods primero.",
  porQueMas: "{alias} despachó más pods cuando se acabó el tiempo.",
  porQueQuemados: "Mismos pods, pero {alias} quemó menos piezas.",
  carreraTitulo: "Carrera final",
  carreraAyuda: "Así terminó la partida. Cada llama es un pod limpio (sin fallos). Los pods perdidos por tiempo no suman llama.",
  saltar: "Toca la pantalla para saltar",
  podLuce: "Corre: Pod {n}",
  podio: "Podio",
  primero: "1.º", segundo: "2.º",
  repasar: "Qué repasar",
  repasarNada: "Nada: todo salió a la primera.",
  repasarTiempo: "Se acabó el tiempo en {pods}: mide primero y no pruebes a ciegas.",
  repasarCero: "No despachaste ningún pod. Practica en el modo Practicar.",
  podLento: "Tu pod más lento fue el {n} ({t}).",
  fantasmaTitulo: "Contra tu récord",
  fantasmaAyuda: "Tu tiempo corre contra tu mejor marca. La carrera solo celebra.",
  fantasmaGana: "¡Superaste tu récord!",
  fantasmaPierde: "Tu récord sigue en pie. ¡Otra vez!",
  fantasmaPrimero: "Primer récord: ahora tienes una marca que batir.",
  fantasmaTu: "Tú · {t}",
  fantasmaRec: "Récord · {t}",
  mejoras: "Mejoras: {m}",
};

/** Nombres cortos de las habilidades (caben enteros en Logros y en la tarjeta de Recompensas). */
export const HABILIDAD: Record<string, string> = {
  led: "Frenar corriente LED", luces: "Luces en paralelo", interruptor: "Interruptor en serie", fusible: "Elegir el fusible", perilla: "Resistencia variable",
  invertido: "Polaridad del LED", abierto: "Circuito abierto", combinar: "Serie y paralelo", divisor: "Divisor de tensión",
  protegido: "Caída de tensión", cadena: "Continuidad abierta", fusible3: "Fusible por tamaño", placa3: "Conectar protoboard", diagnostico: "Hallar la avería",
};

// supuesto: concepto (C1..C12 de textos.js) por circuito, según el mapa zona → concepto del handoff.
export const CONCEPTO: Record<Familia, string> = {
  led: "Frenar la corriente del LED",
  cabina: "Frenar la corriente del LED",
  luces: "Luces en paralelo (un camino cada una)",
  interruptor: "El interruptor va en el camino de lo que controla",
  fusible: "Elegir el fusible", perilla: "Resistencia variable: más Ω, menos corriente",
  invertido: "El LED conduce en un solo sentido (polaridad)",
  abierto: "Un circuito abierto no deja pasar corriente",
  combinar: "La serie suma resistencias, el paralelo las reparte",
  divisor: "El divisor reparte la tensión entre dos resistencias",
  protegido: "Cada componente en serie se come tensión",
  cadena: "Localizar la pieza abierta con continuidad",
  fusible3: "Elegir el fusible por tamaño y color",
  placa3: "Conectar en la protoboard solo lo que pide el problema",
  diagnostico: "Medir cada pieza para hallar la averiada",
};

/** «Qué repasar» en una frase conceptual por circuito (la del circuito más fallado). */
export const FRASE: Record<Familia, string> = {
  led: "Una resistencia mayor frena más la corriente", cabina: "Una resistencia mayor frena más la corriente",
  luces: "En paralelo cada luz tiene su propio camino", interruptor: "El interruptor va en el camino de lo que controla",
  perilla: "Más resistencia deja pasar menos corriente",
  fusible: "El fusible debe aguantar un poco más que el consumo", invertido: "El LED solo conduce en un sentido: cuida la polaridad",
  abierto: "Un circuito abierto no deja pasar corriente", combinar: "La serie suma resistencias y el paralelo las reparte",
  divisor: "El divisor reparte la tensión entre dos resistencias", protegido: "Cada componente en serie se come parte de la tensión",
  cadena: "Mide continuidad para hallar la pieza abierta", fusible3: "Elige el fusible por tamaño y color",
  placa3: "En la protoboard conecta solo lo que pide el problema", diagnostico: "Mide cada pieza antes de marcar la averiada",
};
const lista = (n: number[]) => (n.length > 1 ? `${n.slice(0, -1).join(", ")} y ${n.at(-1)}` : String(n[0]));

/** Sprite de carrera del pod N (1-5). supuesto: el pod N de la partida usa el chasis N del kit. */
export const CHASIS = ["pod1_cometa", "pod2_burbuja", "pod3_aguijon", "pod4_yunque", "pod5_raya"] as const;
export const chasis = (pod: number) => CHASIS[(Math.max(1, pod) - 1) % CHASIS.length]!;

/** Chasis de mi carril: mi mejor nave desbloqueada (`mia`, 1-5) o, sin ella, el pod que corre. */
export const chasisCarril = (pod: number, mia?: number) => chasis(mia || pod);

/** Práctica terminada: tu tiempo total contra tu mejor marca de ese nivel (`previo`). Igualarla cuenta como ganar. */
export interface Fantasma { ms: number; previo?: number; nave: number; llamas: number; mejoras: string }
export const contraRecord = (ms: number, previo?: number): "primero" | "gana" | "pierde" => (previo === undefined ? "primero" : ms <= previo ? "gana" : "pierde");

export const f = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (m, k: string) => String(v[k] ?? m));

export const mmss = (ms: number) => {
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

const otra = (s: Station): Station => (s === "A" ? "B" : "A");

/** Por qué gané o perdí, en segunda persona y sin repetir el cartel (`yo`: mi estación). */
const TU = {
  gano: { abandono: "{rival} abandonó la partida.", cinco: "Despachaste tus 5 pods primero.", quemados: "Mismos pods, pero quemaste menos piezas.", mas: "Despachaste más pods al acabarse el tiempo." },
  pierdo: { abandono: "Abandonaste la partida.", cinco: "Tu rival despachó sus 5 pods primero.", quemados: "Mismos pods, pero tu rival quemó menos.", mas: "Tu rival despachó más pods a tiempo." },
};

/** Por qué ganó (o empate), con los mismos desempates del árbitro. Con `yo`, un solo mensaje en segunda persona. */
export function decision(e: End, yo?: Station): string {
  const g = e.winner && e.score[e.winner];
  if (!e.winner || !g) return TXT.decididoEmpate;
  const r = e.score[otra(e.winner)];
  const caso = e.reason === "abandono" ? "abandono" : e.reason === "5 pods despachados" ? "cinco" : r && r.despachados === g.despachados ? "quemados" : "mas";
  if (yo) return f(TU[e.winner === yo ? "gano" : "pierdo"][caso], { rival: r?.alias ?? "Tu rival" });
  const porQue = { abandono: TXT.porQueAbandono, cinco: TXT.porQue5, quemados: TXT.porQueQuemados, mas: TXT.porQueMas }[caso];
  return `${f(TXT.decidido, { alias: g.alias })}\n${f(porQue, { alias: g.alias, rival: r?.alias ?? "El rival" })}`;
}

/** Máximo `max` conceptos (los primeros: el árbitro los manda de más a menos fallados); el resto se resume en «+N más». */
export const recortar = (l: string[], max = 2) => (l.length > max ? [...l.slice(0, max), `+${l.length - max} más`] : l);

export interface Fila { puntos: number; puesto: string; alias: string; gana: boolean; tiempo: string; pods: number; limpios: number; /** Pods que se fueron enojados (tiempo agotado): avanzan el marcador pero no dan puntos ni llama. */ perdidos: number; quemados: number; yo: boolean }

/** Filas del podio (ganador primero) y «qué repasar» del jugador `yo`. */
export function podio(e: End, yo?: Station) {
  const est = (["A", "B"] as const).filter((s) => e.score[s]);
  est.sort((a, b) => Number(b === e.winner) - Number(a === e.winner));
  const filas: Fila[] = est.map((s, i) => {
    const sc = e.score[s]!, c = e.carrera?.[s];
    const ms = c?.podMs.reduce((a, b) => a + b, 0) ?? 0;
    return {
      puntos: puntosDe(sc, c),
      puesto: e.winner === null ? TXT.primero : i === 0 ? TXT.primero : TXT.segundo, alias: sc.alias, gana: s === e.winner,
      // Solo tiene sentido el tiempo de quien despachó los 5 pods (el desempate es quién llega primero); si no, «—».
      tiempo: sc.despachados >= 5 ? mmss(ms) : "—", pods: sc.despachados, limpios: c?.llamas ?? 0, perdidos: c?.enojados?.length ?? 0, quemados: sc.quemadas, yo: s === yo,
    };
  });
  const mio: Carril | undefined = yo ? e.carrera?.[yo] : undefined;
  // Un concepto por línea; zonas distintas con el mismo concepto se juntan.
  // Una sola frase: el circuito con más fallos (el árbitro los manda ordenados) y los pods donde falló.
  const top = mio?.repasar[0], enoj = mio?.enojados ?? [];
  const repasar = top
    ? `${FRASE[top.circuito]}${top.pods?.length ? `: repasa ${top.pods.length > 1 ? "los pods" : "el pod"} ${lista([...top.pods].sort((a, b) => a - b))}` : ""}`
    : enoj.length ? f(TXT.repasarTiempo, { pods: `${enoj.length > 1 ? "los pods" : "el pod"} ${lista(enoj)}` }) : yo && e.score[yo]?.despachados === 0 ? TXT.repasarCero : TXT.repasarNada;
  const lento = mio?.podMs.reduce((m, ms, i) => (ms > m.ms ? { n: i + 1, ms } : m), { n: 0, ms: -1 });
  return { filas, repasar, podLento: lento && lento.n ? f(TXT.podLento, { n: lento.n, t: mmss(lento.ms) }) : null };
}

/** Una tarjeta de la pantalla de Recompensas: título corto, detalle (≤ 2 líneas) y si destaca (insignia nueva). */
export interface Tarjeta { titulo: string; detalle?: string; destacada?: boolean }
const corto = (t: string, n = 72) => (t.length > n ? `${t.slice(0, n - 3)}...` : t);

/** Lista de recompensas de la partida en tarjetas (la pantalla las revela de a una). Máximo `max`; las insignias van al final y mandan. */
export function tarjetasRecompensa(ev: Eventos, max = 5): Tarjeta[] {
  const t: Tarjeta[] = [];
  if (ev.oleada) t.push({ titulo: `Pods reparados: ${ev.oleada.pods}`, detalle: `Mejor racha: ${ev.oleada.racha} sin fallar - ${ev.oleada.nuevo ? "¡nuevo récord!" : `tu récord: ${ev.oleada.record}`}` });
  if (ev.oleada?.repasar) t.push({ titulo: TXT.repasar, detalle: corto(ev.oleada.repasar.length ? recortar(ev.oleada.repasar).join(", ") : TXT.repasarNada) });
  if (ev.oleada?.diag) t.push({ titulo: `Diagnósticos: ${ev.oleada.diag}`, detalle: `+${ev.oleada.diag * DIAGNOSTICO} XP` });
  if (ev.naves.length) t.push({ titulo: "Nave nueva", detalle: corto(ev.naves.join(", ")) });
  if (ev.nivel2) t.push({ titulo: "¡Fácil completo!", detalle: "Prueba el nivel Normal en Practicar" });
  if (ev.nivel3) t.push({ titulo: "¡Normal completo!", detalle: "Prueba el nivel Experto en Practicar (colores y fusibles)" });
  if (ev.habilidades.length) t.push({ titulo: "Habilidades", detalle: ev.habilidades.map((c) => `${HABILIDAD[c.clave] ?? c.nombre} ${c.estrellas}/3${c.estrellas > c.antes ? " ↑" : c.estrellas < c.antes ? " ↓" : ""}`).join(", ") });
  const ins = ev.insignias.map((i): Tarjeta => ({ titulo: `Insignia: ${i.nombre}`, detalle: corto(i.descripcion), destacada: true }));
  if (!t.length && !ins.length) return [{ titulo: "Sin novedades", detalle: "Sigue practicando" }];
  const libres = Math.max(0, max - Math.min(ins.length, max));
  const resto = ins.length > max ? ins.length - max + 1 : 0; // si no caben todas, la última resume las demás
  return [...t.slice(0, libres), ...ins.slice(0, resto ? max - 1 : max), ...(resto ? [{ titulo: `Y ${resto} insignias más`, destacada: true }] : [])];
}
