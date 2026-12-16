/**
 * Guía de la placa nueva («Que la nave no se apague», 8-dic): cada nivel en pasos pequeños (uno a la vista, «Paso 1 de 3») y una PISTA que
 * dice UNA cosa de lo que está mal ahora, la marca en la placa y lleva a una idea con dibujo. Todo sale del motor (placa3.ts): cada
 * texto afirma solo lo que el motor comprueba para ESE montaje (spike/test/guiaNave.test.ts lo verifica con miles de montajes al azar). Sin Phaser: motor puro, el cliente lo importa (no inventa reglas).
 */
import {
  ANTES_S, COLUMNAS, ENTRADA, FILAS_NAVE, ZONAS, ZONAS_NAVE, fotoNave, luce, nodoDe, normalNave, patas, puedePoner, puenteEn, revisarNave, simularNave, tipoDe, zonaTipo,
  type FotoNave, type Hoyo, type Montaje3, type PlantillaNave,
} from "./placa3.js";

/** Qué se resalta en la placa: piezas (por id), cables (por índice) y tiras («2I», «4D»). */
export interface Marca { piezas: string[]; cables: number[]; tiras: string[] }
/** Idea de la segunda pulsación (dibujo pequeño con la corriente). */
export type Idea = "fila" | "camino" | "paralelo" | "interruptor" | "resistencia" | "girar" | "capacitor" | "diodo" | "fusible" | "corto" | "sitio";
export type TipoPista = "corto" | "fusibleQuemado" | "sitio" | "falta" | "patasUnidas" | "pataSuelta" | "girar" | "sinCamino" | "mismaBarra" | "capEnCamino"
  | "noRecibe" | "debil" | "sinR" | "mucha" | "poca" | "motorFlojo" | "interruptorFuera" | "capReves" | "encender" | "serie" | "capSuelta" | "capNoAlimenta"
  | "fuga" | "apagonCorto" | "fusibleFuera" | "fusibleLejos" | "fusibleTodo" | "golpeFoco" | "golpeApagon" | "golpeCorto" | "listo" | "otro";
export interface Pista {
  tipo: TipoPista;
  /** El hecho, corto (cabe en el aviso tras CHECK). */
  hecho: string;
  /** Hecho y qué mirar (la tarjeta de PISTA). */
  texto: string;
  marca: Marca;
  idea: Idea;
  /** Pieza o tira de la que habla (para las pruebas). */
  id?: string;
}

export interface Paso { meta: string; check: boolean }
export const PASOS: Record<PlantillaNave, Paso[]> = {
  nave1: [
    { meta: "Pon los 2 focos y el interruptor en la zona LUCES.", check: false },
    { meta: "Une con cables: el interruptor enciende los 2 focos.", check: false },
    { meta: "Prueba: si un foco se funde, el otro sigue. Pulsa CHECK.", check: true },
  ],
  nave2: [
    { meta: "En la zona EMERGENCIA, enciende el LED con una resistencia.", check: false },
    { meta: "Pon el capacitor (pestaña OTROS) de punta a punta de la resistencia y el LED juntos: en un apagón les dará su energía. Pulsa CHECK.", check: true },
    { meta: "Arrastra el diodo (pestaña DIODOS) encima del puente marcado: deja pasar la corriente en un solo sentido y así la carga del capacitor no se escapa hacia los focos. Pulsa CHECK.", check: true },
  ],
  nave3: [
    { meta: "En la zona MOTOR, agrega el motor: que gire.", check: false },
    { meta: "Arrastra el fusible (pestaña OTROS) encima del puente marcado: lo reemplaza.", check: false },
    { meta: "Prueba: si el motor hace corto, solo él se apaga. Pulsa CHECK.", check: true },
  ],
  tormenta: [{ meta: "Tormenta: llegan los 3 golpes seguidos. Mira tu nave.", check: true }],
};
/** Piezas que pide cada paso (acumuladas con las del nivel anterior). */
const BASE: Record<PlantillaNave, string> = { nave1: "", nave2: "FFS", nave3: "FFSRLCD", tormenta: "FFSRLCDMU" };
const PIDE_PASO: Record<PlantillaNave, string[]> = { nave1: ["FFS", "", ""], nave2: ["RL", "C", "D"], nave3: ["M", "U", ""], tormenta: [""] };
/** Cargas que deben funcionar en cada nivel, en el orden en que se revisan. */
const CARGAS: Record<PlantillaNave, string> = { nave1: "F", nave2: "FL", nave3: "FLM", tormenta: "FLM" };

const UN: Record<string, string> = { F: "un foco", S: "el interruptor", R: "una resistencia", L: "el LED", C: "el capacitor", D: "el diodo", M: "el motor", U: "el fusible" };
const EL: Record<string, string> = { F: "el foco marcado", S: "el interruptor", R: "la resistencia marcada", L: "el LED", C: "el capacitor", D: "el diodo", M: "el motor", U: "el fusible" };
const PESTANA: Record<string, string> = { R: "RESIS.", L: "DIODOS", D: "DIODOS", S: "INTER.", F: "OTROS", M: "OTROS", U: "OTROS", C: "OTROS" };
const may = (t: string) => t[0]!.toUpperCase() + t.slice(1);
const de = (t: string) => `de ${t}`.replace(/\bde el\b/, "del");
const el = (id: string) => EL[tipoDe(id)]!;
const ids = (m: Montaje3, t: string) => m.piezas.filter((p) => tipoDe(p.id) === t).map((p) => p.id);
const mA = (f: FotoNave, id: string) => Math.abs(f.piezas[id] ?? 0) * 1000;
const marca = (o: Partial<Marca> = {}): Marca => ({ piezas: o.piezas ?? [], cables: o.cables ?? [], tiras: o.tiras ?? [] });
const pista = (tipo: TipoPista, hecho: string, mas: string, m: Partial<Marca>, idea: Idea, id?: string): Pista => ({ tipo, hecho, texto: mas ? `${hecho} ${mas}` : hecho, marca: marca(m), idea, ...(id && { id }) });

// ------------------------------------------------------------------ Pasos

/** Sin pila, ¿el capacitor enciende el LED en el primer instante del corte? (lo que pide el paso 2 del apagón). */
export function alimenta(m: Montaje3, v: number): boolean {
  const L = ids(m, "L");
  if (!ids(m, "C").length || !L.length || fotoNave(m, v).vcap < -1) return false;
  const corte = simularNave(m, v, [{ hasta: ANTES_S, e: {} }, { hasta: ANTES_S + 0.15, e: { sinPila: true } }]).find((c) => c.e.sinPila);
  return !!corte && L.every((id) => luce(corte, id, v));
}
/** Sin el fusible, el motor se para: su corriente pasa por él. */
export function fusibleEnMotor(m: Montaje3, v: number): boolean {
  const U = ids(m, "U"), M = ids(m, "M");
  if (!U.length || !M.length) return false;
  const sin = fotoNave(m, v, { fusibles: U });
  return !sin.corto && M.every((id) => mA(sin, id) < 1);
}
const visible = (abiertos: readonly string[]) => !abiertos.length;
export function cumple(p: PlantillaNave, k: number, m: Montaje3, v: number, abiertos: readonly string[]): boolean {
  const n = (x: string) => ids(m, x).length;
  switch (`${p}${k}`) {
    case "nave10": return n("F") >= 2 && n("S") >= 1;
    case "nave11": return visible(abiertos) && !normalNave("nave1", m, v);
    case "nave12": return !revisarNave("nave1", m, v).falla;
    case "nave20": return visible(abiertos) && !normalNave("nave2", m, v);
    case "nave21": return alimenta(m, v);
    case "nave22": return !revisarNave("nave2", m, v).falla;
    case "nave30": return visible(abiertos) && !normalNave("nave3", m, v);
    case "nave31": return fusibleEnMotor(m, v);
    case "nave32": return !revisarNave("nave3", m, v).falla;
    default: return !revisarNave("tormenta", m, v).falla;
  }
}
/** Paso a la vista: el primero que no se cumple (o que pide CHECK y aún no se confirmó con CHECK). */
export function pasoNave(p: PlantillaNave, m: Montaje3, v: number, abiertos: readonly string[], confirmados: ReadonlySet<number>): Paso & { i: number; n: number } {
  const pasos = PASOS[p];
  let i = 0;
  while (i < pasos.length - 1 && cumple(p, i, m, v, abiertos) && (!pasos[i]!.check || confirmados.has(i))) i++;
  return { ...pasos[i]!, i, n: pasos.length };
}
export const textoPaso = (x: { i: number; n: number; meta: string }) => (x.n > 1 ? `Paso ${x.i + 1} de ${x.n}: ${x.meta}` : x.meta);
/** Un cambio del montaje que deshace un paso ya hecho: «Tu cambio rompió el paso N: por qué» (null si no rompe nada). */
export function rotura(p: PlantillaNave, antes: Montaje3, despues: Montaje3, v: number, abiertos: readonly string[], confirmados: ReadonlySet<number>): string | null {
  const a = pasoNave(p, antes, v, abiertos, confirmados).i, d = pasoNave(p, despues, v, abiertos, confirmados).i;
  return d < a ? `Tu cambio rompió el paso ${d + 1}: ${pistaNave(p, despues, v, abiertos, d).hecho.split(": ")[0]!.replace(/\.?$/, ".")}` : null;
}
/** Por qué CHECK está gris en la nave (null: está activo): `rotulo` va en el botón y `aviso` sale al tocarlo. `sinCambios`: ya se probó tal cual en este paso. */
export function checkGris(p: PlantillaNave, paso: Paso & { i: number }, sinCambios: boolean): { rotulo: string; aviso: string } | null {
  if (!paso.check) { const n = PASOS[p].findIndex((x, j) => j > paso.i && x.check) + 1; return { rotulo: `CHECK EN PASO ${n}`, aviso: `Aquí no hay prueba: CHECK se usa en el paso ${n}.` }; }
  return sinCambios ? { rotulo: "SIN CAMBIOS", aviso: "Ya lo probaste así. Cambia una pieza o un cable." } : null;
}
// ------------------------------------------------------------------ Conexiones (tiras unidas por cables)

interface Grafo { raiz: (n: string) => string; mas: string; menos: string; patas: Map<string, [string, string]> }
function grafo(m: Montaje3): Grafo {
  const padre = new Map<string, string>();
  const raiz = (n: string): string => { const q = padre.get(n); return !q || q === n ? n : raiz(q); };
  for (const [x, y] of m.cables) { const a = raiz(nodoDe(x)), b = raiz(nodoDe(y)); if (a !== b) padre.set(a, b); }
  return { raiz, mas: raiz("+"), menos: raiz("-"), patas: new Map(m.piezas.map((p) => [p.id, patas(p).map((h) => raiz(nodoDe(h))) as [string, string]])) };
}
/** ¿Hay camino de `desde` a la barra `hasta` por cables y piezas (en cualquier sentido), sin las de `sin` y sin cruzar la otra barra?
 * El capacitor solo cuenta con `conC`. Si dice que no, de verdad no lo hay. */
function llega(g: Grafo, m: Montaje3, desde: string, hasta: string, sin: readonly string[], conC = false): boolean {
  const otra = hasta === g.mas ? g.menos : g.mas, vistos = new Set([desde]), cola = [desde];
  while (cola.length) {
    const n = cola.pop()!;
    if (n === hasta) return true;
    if (n === otra) continue;
    for (const p of m.piezas) {
      if (sin.includes(p.id) || (!conC && tipoDe(p.id) === "C")) continue;
      const [a, b] = g.patas.get(p.id)!;
      for (const [x, y] of [[a, b], [b, a]] as const) if (x === n && !vistos.has(y)) { vistos.add(y); cola.push(y); }
    }
  }
  return false;
}
const conectada = (g: Grafo, m: Montaje3, id: string, sin: readonly string[], conC = false) => {
  const [a, b] = g.patas.get(id)!, s = [id, ...sin];
  return (llega(g, m, a, g.mas, s, conC) && llega(g, m, b, g.menos, s, conC)) || (llega(g, m, a, g.menos, s, conC) && llega(g, m, b, g.mas, s, conC));
};
/** Tiras con alguna pata de pieza (un cable se mueve fácil: no cuenta). */
export const conPiezas = (m: Montaje3) => new Set(m.piezas.flatMap(patas).map(nodoDe));
/** ¿Cabe una pieza nueva de tipo `t` en su zona, con al menos una pata en una tira sin piezas (un punto nuevo del circuito)? */
export function hayHueco(m: Montaje3, t: string, zonas = 3): boolean {
  const u = conPiezas(m), id = `${t}:x:1`;
  for (let f = 0; f < FILAS_NAVE - 1; f++) for (let c = 0; c < COLUMNAS; c++) {
    const s = c < 5 ? "I" : "D";
    if ((!u.has(`${f}${s}`) || !u.has(`${f + 1}${s}`)) && puedePoner(m, id, f, c, zonas)) return true;
  }
  return false;
}
/** Puente que el paso pide cambiar por el diodo (nivel 2, paso 3) o por el fusible (nivel 3, paso 2), si sigue puesto. */
export function puentePedido(p: PlantillaNave, k: number, m: Montaje3): { z: 1 | 2; i: number; k: [Hoyo, Hoyo] } | null {
  const z = p === "nave2" && k === 2 ? 1 : p === "nave3" && k === 1 ? 2 : null;
  const i = z ? puenteEn(m, z) : -1;
  return z && i >= 0 ? { z, i, k: ENTRADA[z].puente } : null;
}
/** Novato: lo que se dice al tocar el puente que el paso pide cambiar (o su fila de entrada): cómo se cambia. */
export const tocarPuente = (z: 1 | 2): string => { const t = ENTRADA[z].pieza; return `Este puente no se quita a mano: abre la pestaña ${PESTANA[t]}, arrastra ${EL[t]} y suéltalo encima del puente. Lo reemplaza.`; };
/** Camino del + al − solo por cables, interruptores, diodos y fusibles (lo que no frena la corriente): el atajo del corto. */
export function atajo(m: Montaje3): Marca {
  const prev = new Map<string, { de: string; cable?: number; pieza?: string }>([["+", { de: "" }]]), cola = ["+"];
  const aristas: { a: string; b: string; cable?: number; pieza?: string }[] = [
    ...m.cables.map(([x, y], i) => ({ a: nodoDe(x), b: nodoDe(y), cable: i })),
    ...m.piezas.filter((p) => "SDU".includes(tipoDe(p.id))).map((p) => { const [a, b] = patas(p).map(nodoDe) as [string, string]; return { a, b, pieza: p.id }; }),
  ];
  while (cola.length && !prev.has("-")) {
    const n = cola.shift()!;
    for (const e of aristas) for (const [x, y] of [[e.a, e.b], [e.b, e.a]] as const) if (x === n && !prev.has(y)) { prev.set(y, { de: n, ...(e.cable !== undefined && { cable: e.cable }), ...(e.pieza && { pieza: e.pieza }) }); cola.push(y); }
  }
  const out = marca();
  if (!prev.has("-")) return out;
  for (let n = "-"; n !== "+";) { const q = prev.get(n)!; if (q.cable !== undefined) out.cables.push(q.cable); if (q.pieza) out.piezas.push(q.pieza); if (n !== "-") out.tiras.push(n); n = q.de; }
  return out;
}

// ------------------------------------------------------------------ Pista

/** Lo que está mal AHORA en el paso `k` (una sola cosa), o «listo» si el paso ya funciona y solo falta CHECK. Interruptores: como en el
 * árbitro, cerrados; `abiertos` (los que se ven abiertos) solo para decir que falta encenderlo. */
export function pistaNave(p: PlantillaNave, m: Montaje3, v: number, abiertos: readonly string[], k: number): Pista {
  const f = fotoNave(m, v), g = grafo(m);
  if (f.corto) return pista("corto", "Hay un corto: lo marcado une el + con el − sin pasar por un foco, el LED, una resistencia ni el motor.", "Quita una de esas conexiones: toca un cable marcado y pulsa Quitar (o arrástralo fuera de la placa).", atajo(m), "corto");
  const fundido = f.quemados.find((id) => tipoDe(id) === "U");
  if (fundido) return pista("fusibleQuemado", "El fusible se funde apenas hay pila: por él pasa demasiada corriente.", "Mira qué une con sus patas.", { piezas: [fundido] }, "fusible", fundido);

  // Piezas que faltan (las del paso y las de antes)
  const pide = BASE[p] + PIDE_PASO[p].slice(0, k + 1).join("");
  for (const t of new Set(pide)) {
    if (ids(m, t).length >= [...pide].filter((c) => c === t).length || (t === "D" && p === "nave2")) continue; // el diodo que falta: tras la fuga (abajo)
    const pu = puentePedido(p, k, m), zona = ZONAS[zonaTipo(`${t}:x:1`)]?.nombre ?? "";
    if (pu && ENTRADA[pu.z].pieza === t) return pista("falta", `Falta ${UN[t]}: búscalo en la pestaña ${PESTANA[t]} y arrástralo encima del puente marcado.`, "Al soltarlo ahí, reemplaza al puente.", { cables: [pu.i] }, t === "D" ? "diodo" : "fusible", t);
    if (!hayHueco(m, t, ZONAS_NAVE[p])) return pista("sitio", `Falta ${UN[t]}, pero no queda sitio libre en la zona ${zona}.`, "Dos piezas en las mismas dos filas quedan unidas igual que con cables.", {}, "sitio", t);
    return pista("falta", `Falta ${UN[t]}: está en la pestaña ${PESTANA[t]!.replace(/\.?$/, ".")}`, `Arrástral${t === "R" ? "a" : "o"} a la zona ${zona}: ocupa dos filas, una pata en cada una.`, {}, "fila", t);
  }
  for (const x of m.piezas) {
    if (!pide.includes(tipoDe(x.id))) continue;
    const [a, b] = g.patas.get(x.id)!;
    if (a === b) return pista("patasUnidas", `Las dos patas ${de(el(x.id))} quedan unidas entre sí, así que no hace nada.`, "Sus patas deben quedar en filas que no estén unidas.", { piezas: [x.id], tiras: patas(x).map(nodoDe) }, "fila", x.id);
  }

  // Cargas del nivel: focos, LED y motor
  const cargas = [...CARGAS[p]].flatMap((t) => ids(m, t));
  for (const id of cargas) if (mA(f, id) < 0.5) return sinCorriente(m, g, id, v);
  for (const id of ids(m, "F")) if (!luce(f, id, v)) return pista("debil", `${may(el(id))} brilla muy poco: le llega poca corriente.`, "Revisa qué más hay en su camino.", { piezas: [id] }, "camino", id);
  const S = ids(m, "S");
  if (S.length) {
    const ab = fotoNave(m, v, { abiertos: S });
    if (!ab.corto && ids(m, "F").some((id) => mA(ab, id) >= 10)) return pista("interruptorFuera", "Con el interruptor apagado, los focos siguen encendidos: su corriente no pasa por él.", "El interruptor va en el camino por el que llega la corriente a los focos.", { piezas: S }, "interruptor", S[0]);
  }
  const C = ids(m, "C");
  if (C.length && f.vcap < -1) return pista("capReves", "El capacitor está al revés y se calienta.", "Tócalo y pulsa Girar: su pata + va del lado de la barra roja.", { piezas: C }, "girar", C[0]);
  if (CARGAS[p].includes("L")) for (const id of ids(m, "L")) {
    if (mA(f, id) > 20) {
      const R = ids(m, "R");
      return conectada(g, m, id, R) ? pista("sinR", "El LED no tiene una resistencia en su camino: le llega demasiada corriente.", "La resistencia va en el mismo camino del LED, uno detrás del otro.", { piezas: [id] }, "resistencia", id)
        : pista("mucha", "Al LED le llega demasiada corriente: más de 20 mA.", "Prueba con la otra resistencia.", { piezas: [id, ...R.filter((r) => mA(f, r) > 0.5)] }, "resistencia", id);
    }
    if (mA(f, id) < 10) return pista("poca", "Al LED le llega poca corriente: brilla poco.", "En su camino hay demasiada resistencia o comparte la corriente con otra pieza.", { piezas: [id] }, "resistencia", id);
  }
  for (const id of CARGAS[p].includes("M") ? ids(m, "M") : []) if (!luce(f, id, v)) return pista("motorFlojo", "El motor gira flojo: le llega poca corriente.", "Debe ir solo en su camino, de una fila unida al + a una unida al −.", { piezas: [id] }, "camino", id);
  if (abiertos.length) return pista("encender", "El interruptor está apagado (abierto): por él no pasa la corriente.", "Tócalo para encenderlo.", { piezas: [...abiertos] }, "interruptor", abiertos[0]);

  // El paso con su prueba
  const paso = `${p}${k}`;
  if (paso === "nave12") {
    const r = revisarNave("nave1", m, v), x = r.cuadros.at(-1)?.e.fundido;
    if (r.falla === "serie" && x) return pista("serie", "Si se funde el foco marcado, el otro se apaga: la corriente del otro pasa por él.", "Dale a cada foco su propio camino.", { piezas: [x] }, "paralelo", x);
  }
  if (paso === "nave21" && !alimenta(m, v)) {
    const c = m.piezas.find((x) => tipoDe(x.id) === "C")!, suelta = patas(c).map(nodoDe).find((n) => solo(m, n));
    if (suelta) return pista("capSuelta", "Una pata del capacitor está en una fila sin nada más (marcada).", "Únela con un cable (pestaña CABLES) a la punta que le toca: la pata + a la fila roja donde empieza la resistencia; la − a la barra azul.", { piezas: [c.id], tiras: [suelta] }, "capacitor", suelta);
    return pista("capNoAlimenta", "Sin pila, el capacitor no le da corriente al LED: debe ir de punta a punta de la resistencia y el LED juntos.", "Ocupa dos filas seguidas y no llega a las dos puntas: muévelo para que sus patas queden en filas libres y une cada una con un cable (pestaña CABLES) a la punta que le toca.", { piezas: [c.id, ...ids(m, "L")] }, "capacitor", c.id);
  }
  if (paso === "nave22") {
    const r = revisarNave("nave2", m, v);
    if (r.falla) {
      const corte = r.cuadros.find((c) => c.e.sinPila), escapa = corte ? m.piezas.filter((x) => "FM".includes(tipoDe(x.id)) && mA(corte, x.id) >= 1).map((x) => x.id) : [], D = ids(m, "D");
      const pu = puentePedido(p, k, m);
      const hacia = escapa.some((x) => tipoDe(x) === "M") ? (escapa.some((x) => tipoDe(x) === "F") ? "los focos y el motor" : "el motor") : "los focos";
      if (escapa.length) return pista("fuga", `Sin pila, la carga del capacitor se escapa hacia ${hacia} (marcado${hacia === "el motor" ? "" : "s"}) y el LED se apaga pronto.`, D.length ? "El diodo debe impedir que la carga vuelva hacia ahí." : "Abre la pestaña DIODOS y arrastra el diodo encima del puente marcado (lo reemplaza): deja pasar la corriente en un solo sentido y la carga ya no podrá volver hacia ahí.", { piezas: [...escapa, ...D], cables: pu ? [pu.i] : [] }, "diodo");
      return pista("apagonCorto", "Sin pila, el LED se apaga antes de 3 s.", "Mira qué une el capacitor con el LED.", { piezas: [...C, ...ids(m, "L")] }, "capacitor");
    }
  }
  if (p === "nave2" && k === 2 && !ids(m, "D").length) { const pu = puentePedido(p, k, m); return pista("falta", "Falta el diodo: abre la pestaña DIODOS y arrástralo encima del puente marcado.", "Al soltarlo ahí, reemplaza al puente. Deja pasar la corriente en un solo sentido: así la carga del capacitor no se escapa hacia los focos.", { cables: pu ? [pu.i] : [] }, "diodo", "D"); }
  if (paso === "nave31" && !fusibleEnMotor(m, v)) { const pu = puentePedido(p, k, m); return pista("fusibleFuera", "La corriente del motor no pasa por el fusible (marcado).", pu ? "Arrástralo encima del puente marcado: lo reemplaza." : "Ponlo en el camino del motor, uno detrás del otro.", { piezas: [...ids(m, "U"), ...ids(m, "M")], cables: pu ? [pu.i] : [] }, "fusible"); }
  if (paso === "nave32") {
    const r = revisarNave("nave3", m, v), U = ids(m, "U");
    if (r.falla === "fusibleTodo") return pista("fusibleTodo", "Si el motor hace corto, el fusible se funde y también se apaga lo marcado.", "Su corriente pasa por el fusible: el fusible debe ir solo en el camino del motor.", { piezas: [...U, ...r.apagadas] }, "fusible");
    if (r.falla === "fusibleLejos") return pista("fusibleLejos", "Si el motor hace corto, esa corriente no pasa por el fusible (marcado).", "El fusible debe ir en el camino del motor.", { piezas: [...U, ...ids(m, "M")] }, "fusible");
  }
  if (p === "tormenta") {
    const r = revisarNave("tormenta", m, v), gp = r.golpes;
    if (gp?.foco.length) return pista("golpeFoco", "En la tormenta, al fundirse un foco se apagó el otro.", "Cada foco necesita su propio camino.", { piezas: gp.foco }, "paralelo");
    if (gp?.apagon.length) {
      const corte = r.cuadros.find((c) => c.e.sinPila), escapa = corte ? m.piezas.filter((x) => "FM".includes(tipoDe(x.id)) && mA(corte, x.id) >= 1).map((x) => x.id) : [];
      return pista("golpeApagon", "En el apagón de la tormenta, el LED se apagó antes de 3 s.", escapa.length ? "La carga del capacitor se fue también por lo marcado." : "El capacitor no lo sostuvo.", { piezas: escapa.length ? escapa : gp.apagon }, "diodo");
    }
    if (gp?.corto.length) return pista("golpeCorto", "En el corto del motor de la tormenta se apagó lo marcado.", "El fusible debe cortar solo el camino del motor.", { piezas: gp.corto }, "fusible");
  }
  if (cumple(p, k, m, v, abiertos)) return pista("listo", "Lo de este paso ya funciona.", PASOS[p][k]!.check ? "Pulsa CHECK para hacer la prueba." : "", {}, "camino");
  return pista("otro", "Este paso aún no se cumple.", "Revisa lo último que cambiaste.", {}, "camino");
}

/** Tira sin nada más que esa pata (ni otra pieza ni cable). */
function solo(m: Montaje3, n: string) {
  return m.piezas.flatMap(patas).filter((h) => nodoDe(h) === n).length === 1 && !m.cables.flat().some((h) => nodoDe(h) === n);
}
/** La carga `id` no recibe corriente: por qué (lo primero que se encuentra). */
function sinCorriente(m: Montaje3, g: Grafo, id: string, v: number): Pista {
  const x = m.piezas.find((q) => q.id === id)!, suelta = patas(x).map(nodoDe).find((n) => solo(m, n));
  if (suelta) return pista("pataSuelta", `Una pata ${de(el(id))} está en una fila sin nada más (marcada): de ahí la corriente no sigue.`, "Une esa fila con un cable o pon ahí la pata de otra pieza.", { piezas: [id], tiras: [suelta] }, "fila", suelta);
  // LED o diodo al revés: si girarlo enciende la carga, lo dice
  const polares = [...(tipoDe(id) === "L" ? [id] : []), ...ids(m, "D"), ...ids(m, "L").filter((o) => o !== id)];
  for (const q of polares) {
    const girado = { ...m, piezas: m.piezas.map((o) => (o.id === q ? { ...o, g: !o.g } : o)) };
    if (mA(fotoNave(girado, v), id) >= 0.5) return pista("girar", `${may(EL[tipoDe(q)]!)} está al revés: deja pasar la corriente en un solo sentido, así que al revés la bloquea.`, "Tócalo y pulsa Girar.", { piezas: [q] }, "girar", q);
  }
  const [a, b] = g.patas.get(id)!, s = [id], ida = (n: string, r: string, conC = false) => llega(g, m, n, r, s, conC);
  if (!conectada(g, m, id, [])) {
    if (conectada(g, m, id, [], true)) return pista("capEnCamino", `La corriente de la pila no atraviesa el capacitor: ${el(id)} queda sin camino.`, "El capacitor no va en el camino de la corriente: va de lado, entre dos puntos.", { piezas: [...ids(m, "C"), id] }, "capacitor", id);
    const muerta = [a, b].find((n) => !ida(n, g.mas) && !ida(n, g.menos));
    if (muerta) {
      const fila = patas(x).map(nodoDe).find((n) => g.raiz(n) === muerta)!;
      return pista("sinCamino", `Desde la fila marcada no hay camino ni al + ni al −: ${el(id)} no recibe corriente.`, "Une esa fila con el resto del circuito.", { piezas: [id], tiras: [fila] }, "camino", fila);
    }
    const mas = ida(a, g.mas) || ida(b, g.mas);
    return pista("mismaBarra", `Las dos patas ${de(el(id))} van a la barra ${mas ? "roja (+)" : "azul (−)"}: le falta el camino a la ${mas ? "azul (−)" : "roja (+)"}.`, "Una pata debe llevar al + y la otra al −.", { piezas: [id] }, "camino", id);
  }
  return pista("noRecibe", `${may(el(id))} no recibe corriente.`, "Sigue su camino desde la barra roja hasta la azul.", { piezas: [id] }, "camino", id);
}
