/**
 * Pista de la placa (27-nov): mira el montaje del jugador y dice QUÉ está mal (pieza que falta, sin camino al + o al −, corto, focos en fila,
 * interruptor en la rama equivocada…), sin decir en qué agujero va cada cosa. Con `veces` ≥ 2 fallos añade el camino de la corriente.
 * Sin Phaser (test/pistaPlaca.test.ts). El veredicto lo sigue dando el árbitro.
 */
import { corrientes3, nodoDe, patas, polar, tipoDe, valorDe, type Montaje3, type Plantilla, type Puesta } from "../../spike/src/engine/placa3";

const NOMBRE: Record<string, string> = { R: "la resistencia", L: "el LED", D: "el diodo", S: "el interruptor", F: "el foco", M: "el motor", U: "el fusible", C: "el capacitor" };
const mayus = (t: string) => t[0]!.toUpperCase() + t.slice(1);
/** Pestaña de la gaveta donde está cada tipo de pieza. */
const PESTANA: Record<string, string> = { R: "RESIS.", L: "DIODOS", D: "DIODOS", S: "INTER.", F: "OTROS", M: "OTROS", U: "OTROS", C: "OTROS" };
/** Piezas que pide cada problema (las demás de la gaveta sobran). */
const PIDE: Record<Plantilla, string> = { led: "RL", interruptor: "SRL", dosR: "RRL", serie2: "RLL", paralelo2: "RRLL", protegido: "RDL", soloRojo: "SRRLL", luces: "FF", motor: "SMRL", proteccion: "USMRL",
  // la nave (placa nueva) tiene su propia guía: spike/src/engine/guiaNave.ts
  nave1: "SFF", nave2: "SFFRL", nave3: "SFFRLM", tormenta: "SFFRLDCMU" };
/** Orden del camino, solo cuando ya falló dos veces: la forma del circuito, no los agujeros. */
export const CAMINO: Record<Plantilla, string> = {
  led: "El camino va de la barra roja a la resistencia, al LED y a la barra azul.",
  interruptor: "El camino va de la barra roja al interruptor, a la resistencia, al LED y a la barra azul.",
  dosR: "El camino va de la barra roja a una resistencia, a la otra, al LED y a la barra azul.",
  serie2: "El camino va de la barra roja a la resistencia, a un LED, al otro LED y a la barra azul.",
  paralelo2: "Haz dos caminos. Cada uno va de la barra roja a una resistencia, a un LED y a la barra azul.",
  protegido: "El camino va de la barra roja a la resistencia, al diodo, al LED y a la barra azul.",
  soloRojo: "Haz dos caminos de la barra roja a la azul. El interruptor va solo en el del LED rojo.",
  luces: "Haz dos caminos: cada foco va de la barra roja a la barra azul, por su cuenta.",
  motor: "Haz dos caminos de la barra roja a la azul. Uno: interruptor y motor. Otro: resistencia y LED.",
  proteccion: "De la barra roja va al fusible. De ahí salen dos caminos: interruptor y motor, y resistencia y LED.",
  nave1: "La corriente va de la barra roja al interruptor y de ahí a cada foco por su propio camino, hasta la barra azul.",
  nave2: "El LED va con su resistencia, de la barra roja a la barra azul.",
  nave3: "El motor va de la barra roja a la barra azul.",
  tormenta: "",
};

/** Dónde va cada pieza que acompaña a otra. */
const COMPANIA: Record<string, (p: Plantilla) => string> = {
  S: (p) => { const c = p === "motor" || p === "proteccion" ? "motor" : p === "soloRojo" ? "LED rojo" : "LED"; return `El interruptor va en el mismo camino del ${c}: del + (rojo) al interruptor y del interruptor al ${c}. No lo pongas directo del + al −.`; },
  R: () => "La resistencia va en el mismo camino del LED: del + (rojo) a la resistencia y de ella al LED. Del LED sale el cable al − (azul).",
  D: () => "El diodo va en el mismo camino del LED, uno detrás del otro.",
  U: () => "El fusible va primero: del + (rojo) al fusible y del fusible a todo lo demás.",
};
/** ¿Se llega del + al − pasando solo por interruptores o fusibles (que no usan energía)? */
function atajo(g: Grafo, mas: string, menos: string): boolean {
  const vistos = new Set([mas]), cola = [mas];
  while (cola.length) {
    const n = cola.pop()!;
    if (n === menos) return true;
    for (const { p, a, b } of g.piezas) {
      if (!"SU".includes(tipoDe(p.id))) continue;
      for (const [x, y] of [[a, b], [b, a]]) if (x === n && !vistos.has(y!)) { vistos.add(y!); cola.push(y!); }
    }
  }
  return false;
}
type Grafo = { raiz: (n: string) => string; piezas: { p: Puesta; a: string; b: string }[] };
/** Une las tiras que juntan los cables. Cada pieza queda como un tramo entre los dos grupos de sus patas. */
export function grafo(m: Montaje3): Grafo {
  const padre = new Map<string, string>();
  const raiz = (n: string): string => { const q = padre.get(n); if (!q || q === n) return n; const r = raiz(q); padre.set(n, r); return r; };
  for (const [x, y] of m.cables) { const a = raiz(nodoDe(x)), b = raiz(nodoDe(y)); if (a !== b) padre.set(a, b); }
  return { raiz, piezas: m.piezas.map((p) => { const [a, b] = patas(p).map((h) => raiz(nodoDe(h))) as [string, string]; return { p, a, b }; }) };
}
/** ¿Se llega de `desde` a `hasta` pasando por piezas? `sin`: pieza que no cuenta (se quita). El capacitor no deja pasar. */
function llega(g: Grafo, desde: string, hasta: string, sin: string[] = []): boolean {
  const vistos = new Set([desde]), cola = [desde], otro = hasta === g.raiz("+") ? g.raiz("-") : g.raiz("+"); // un camino al − no pasa por la barra + (sería cruzar la batería), ni al revés
  while (cola.length) {
    const n = cola.pop()!;
    if (n === hasta) return true;
    if (n === otro) continue;
    for (const { p, a, b } of g.piezas) {
      if (sin.includes(p.id) || tipoDe(p.id) === "C") continue;
      for (const [x, y] of [[a, b], [b, a]]) if (x === n && !vistos.has(y!)) { vistos.add(y!); cola.push(y!); }
    }
  }
  return false;
}
/** ¿La pieza `x` está en un camino del + al −, sin contar las de `sin`? */
const conectada = (g: Grafo, x: { p: Puesta; a: string; b: string }, sin: string[] = []) => {
  const mas = g.raiz("+"), menos = g.raiz("-"), fuera = [x.p.id, ...sin];
  return (llega(g, x.a, mas, fuera) && llega(g, x.b, menos, fuera)) || (llega(g, x.a, menos, fuera) && llega(g, x.b, mas, fuera));
};

/** Corriente de un LED a partir de la cual la placa avisa «¡MUCHA!» (se quemaría al validar). */
export const MUCHA_A = 0.03;
/** Pestañas donde están las piezas que pide el problema (dónde buscar, no cómo unirlas). */
export const pestanasDe = (p: Plantilla) => [...new Set([...PIDE[p]].map((t) => PESTANA[t]!))].join(", ").replace(/, ([^,]*)$/, " y $1");
/** ¿La pista dice que ya está bien conectado (se puede pulsar CHECK)? */
export const bienConectado = (pista: string) => pista.startsWith("Está bien conectado");
export function pistaPlaca(m: Montaje3, plantilla: Plantilla, veces = 1, volts = 9): string {
  const falta = diagnostico(m, plantilla) ?? energia(m, plantilla, volts);
  const sobra = m.piezas.find((p) => !PIDE[plantilla].includes(tipoDe(p.id)));
  const nota = sobra ? ` Esta placa no pide ${NOMBRE[tipoDe(sobra.id)]}: si algo no funciona, toca esa pieza y pulsa Quitar.` : "";
  return ((veces >= 2 && !bienConectado(falta) ? `${falta} ${CAMINO[plantilla]}` : falta) + nota).replace(/\bde el\b/g, "del").replace(/\ba el\b/g, "al"); // «de el motor»
}
/** Con dos piezas del mismo tipo, cuál de ellas según dónde está puesta. */
function cual(m: Montaje3, p: Puesta): string {
  const otra = m.piezas.find((o) => o !== p && tipoDe(o.id) === tipoDe(p.id));
  return !otra ? "" : p.f !== otra.f ? (p.f > otra.f ? " de más abajo" : " de más arriba") : p.c > otra.c ? " de la derecha" : " de la izquierda";
}
/** Los cables están bien: lo que queda es de energía (fusible chico, algo que no la recibe, o el valor de la resistencia). */
function energia(m: Montaje3, plantilla: Plantilla, volts: number): string {
  if (m.piezas.some((p) => tipoDe(p.id) === "U" && Number(valorDe(p.id)) < 0.3)) return "El fusible de 0,1 A es muy chico y se quema. Cámbialo por el de 0,5 A.";
  const flujo = corrientes3(m, volts), pide = PIDE[plantilla];
  const sin = m.piezas.find((p) => "LFM".includes(tipoDe(p.id)) && pide.includes(tipoDe(p.id)) && Math.abs(flujo.piezas[p.id] ?? 0) < 1e-3);
  if (sin) {
    // La pieza que, girada, deja pasar corriente: en fila se apagan las dos y señalar la primera hacía girar la buena
    const girada = (p: Puesta) => ({ ...m, piezas: m.piezas.map((o) => (o === p ? { ...o, g: !o.g } : o)) });
    const reves = m.piezas.find((p) => polar(p.id) && Math.abs(corrientes3(girada(p), volts).piezas[sin.id] ?? 0) >= 1e-3);
    if (reves) return `${mayus(NOMBRE[tipoDe(reves.id)]!)}${cual(m, reves)} está al revés: tócalo y pulsa Girar.`;
    return tipoDe(sin.id) === "L" ? "El LED no recibe energía: puede estar al revés. Tócalo y pulsa Girar." : `${mayus(NOMBRE[tipoDe(sin.id)]!)} no recibe energía: revisa sus cables.`;
  }
  if (m.piezas.some((p) => tipoDe(p.id) === "L" && Math.abs(flujo.piezas[p.id] ?? 0) > MUCHA_A)) return "Los cables unen bien, pero al LED le llega demasiada energía (dice ¡MUCHA!). No pulses CHECK: cambia la resistencia por una de más ohmios.";
  return m.piezas.some((p) => tipoDe(p.id) === "R") && pide.includes("R") ? "Está bien conectado. Pulsa CHECK. Si no sale verde, cambia la resistencia por otra." : "Está bien conectado. Pulsa CHECK.";
}

function diagnostico(m: Montaje3, plantilla: Plantilla): string | null {
  const g = grafo(m), mas = g.raiz("+"), menos = g.raiz("-"), de = (t: string) => g.piezas.filter((x) => tipoDe(x.p.id) === t);
  const pide = PIDE[plantilla];
  const corto = mas === menos ? "Un cable une el + (rojo) con el − (azul) sin pasar por ninguna pieza. Eso es un corto: tócalo y pulsa Quitar."
    : atajo(g, mas, menos) ? "¡Corto! Hay un camino del + al − sin motor, LED, foco ni resistencia. El interruptor y el fusible no usan energía: toca uno de esos cables y pulsa Quitar." : null;
  if (corto) return corto; // con piezas sin poner también: antes se pedía la pieza y el corto quedaba
  for (const t of new Set(pide)) {
    const n = [...pide].filter((c) => c === t).length, hay = de(t).length;
    if (hay < n) return `Paso 1: toca la pestaña ${PESTANA[t]} (arriba) y arrastra ${NOMBRE[t]} a la placa: ocupa dos filas.${n > 1 ? ` Necesitas ${n} y llevas ${hay}.` : ""}`;
  }
  if (!m.cables.length) { // todo puesto y sin un solo cable: la primera acción, no un diagnóstico
    const primera = [..."USRDFML"].find((t) => pide.includes(t))!;
    return `Paso 2: toca la pestaña CABLES (arriba). Pon el dedo en la barra roja (+), a la izquierda, y arrástralo hasta ${NOMBRE[primera]}.`;
  }
  for (const x of g.piezas) if (x.a === x.b) return `Las dos patas de ${NOMBRE[tipoDe(x.p.id)]} quedan unidas entre sí, así que no hace nada. Muévela a otras filas.`;
  // Primero la pieza con una pata suelta (nada más en su punto): ahí falta el cable. Las demás de ese camino fallan por arrastre.
  const suelta = (x: (typeof g.piezas)[number]) => [x.a, x.b].some((n) => n !== mas && n !== menos && g.piezas.every((o) => o === x || (o.a !== n && o.b !== n)));
  for (const x of [...g.piezas].sort((p, q) => Number(suelta(q)) - Number(suelta(p)))) {
    if (!pide.includes(tipoDe(x.p.id)) || conectada(g, x)) continue;
    // El interruptor, la resistencia, el diodo y el fusible acompañan a otra pieza: mandarlos «al + y al −» hacía un corto (informe del novato)
    const compa = COMPANIA[tipoDe(x.p.id)]?.(plantilla);
    if (compa) return compa;
    const nombre = NOMBRE[tipoDe(x.p.id)]!, alMas = llega(g, x.a, mas, [x.p.id]) || llega(g, x.b, mas, [x.p.id]), alMenos = llega(g, x.a, menos, [x.p.id]) || llega(g, x.b, menos, [x.p.id]);
    return !alMas && !alMenos ? `${mayus(nombre)} todavía no está conectado. La energía sale del + (rojo), pasa por la pieza y vuelve al − (azul).`
      : !alMas ? `${mayus(nombre)}: falta el cable que trae la energía. Une una de sus patas con la barra roja (+).`
      : !alMenos ? `${mayus(nombre)}: falta el cable de regreso. Une su otra pata con la barra azul (−).`
      : `${mayus(nombre)}: una pata debe llegar al + (rojo) y la otra al − (azul).`;
  }
  const R = de("R").map((x) => x.p.id), L = de("L");
  if (L.some((l) => conectada(g, l, [...R, ...de("F").map((x) => x.p.id), ...de("M").map((x) => x.p.id)]))) return "El LED recibe toda la energía y se puede quemar. Pon la resistencia en el mismo camino del LED.";
  const F = de("F"), M = de("M"), S = de("S"), U = de("U");
  if (plantilla === "luces") {
    if (F.some((f) => F.some((o) => o !== f && !conectada(g, o, [f.p.id])))) return "Los focos están uno detrás del otro: si uno se daña, el otro se apaga. Dale a cada foco su propio cable al + y al −.";
    if (R.length && F.some((f) => !conectada(g, f, R))) return "La resistencia le quita fuerza a un foco. Aquí no hace falta: conecta el foco directo al + y al −.";
  }
  if ((plantilla === "motor" || plantilla === "proteccion") && S.length) {
    const s = S.map((x) => x.p.id);
    if (M.some((mm) => conectada(g, mm, s))) return "El interruptor no apaga el motor. Pon el interruptor en el mismo camino del motor.";
    if (L.some((l) => !conectada(g, l, s))) return "Al apagar el interruptor también se apaga el LED. El LED debe tener su propio camino, sin el interruptor.";
    if (L.some((l) => M.some((mm) => !conectada(g, l, [mm.p.id])))) return "El LED y el motor están uno detrás del otro. Dale a cada uno su propio camino del + al −.";
  }
  if (plantilla === "interruptor" && L.some((l) => conectada(g, l, S.map((x) => x.p.id)))) return "El interruptor no apaga el LED. Ponlo en el mismo camino del LED.";
  if (plantilla === "proteccion" && U.length && g.piezas.some((x) => tipoDe(x.p.id) !== "U" && conectada(g, x, U.map((u) => u.p.id)))) return "Hay algo que no pasa por el fusible. El fusible va primero: del + al fusible y de ahí a lo demás.";
  return null;
}
