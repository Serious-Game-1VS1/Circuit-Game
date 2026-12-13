/**
 * Mecánica «compuerta», modo Novato (boceto propuestas/BOCETO-COMPUERTA-v3.html): cables entre bornes (arrastrar o tocar y tocar) y
 * pulsadores que se mantienen con los dedos o con el candado. Sin botón PROBAR: un reloj por nivel (accesibilidad.ts: normal, más tiempo
 * o sin reloj; 11 s) trae a los astronautas y el circuito se prueba tal como esté; sin reloj, «¡YA ESTÁ!» los llama. En partida (bot o 1v1),
 * durante la prueba, «CORTAR Y CABLEAR» vuelve a cablear con los cables puestos y cuenta como fallo (variante A, BOCETO-COMPUERTA-v4.html).
 * El mismo botón salta la espera tras un acierto, y un toque en la escena acaba la comedia de un fallo (nunca cambia un resultado).
 * Si al llegar no hay camino de + a la resistencia ni pulsando todo, no es un intento: se asoman, avisan y el reloj vuelve a empezar.
 * La prueba recorre los 2^k casos a mano (nada se pulsa solo). La física y los textos están en el motor (engine/ejercicios/compuerta.ts);
 * se manda la jugada al árbitro en el primer caso que falla o al acertarlos todos, y el árbitro la recalcula.
 * Grito: «Cartoon Scream 1» de tonsil5, CC0 (freesound.org/s/416840); public/sonidos/grito.mp3.
 */
import { analizarCompuerta, debeAbrir, jugadaCompuerta, NIV_COMPUERTA, type EjercicioVisto } from "../../../spike/src/engine/ejercicios";
import type { ZonaView } from "../../../spike/src/protocol";
import { PRUEBA_CABINA_MS, PRUEBA_COMPUERTA_MS } from "../../../spike/src/arbiter/arbiter";
import { cargarArchivo, sonar, sonarArchivo } from "../audio";
import { duracionReloj, quedanSegundos } from "../accesibilidad";
import { ESTADOS, fotograma, type EstadoAstro } from "./astronautas";
import { avisoCompuerta, lista, quien } from "./compuertaAviso";
import { casosDePagina, paginas, paginaVisible, POR_PAGINA, textoPagina } from "./compuertaTira";
import { sinDatos, sufijoCompuerta } from "./compuertaDatos";
import { quieto, type Mesa, type Vista } from "./dibujo";
import "./compuerta.css";

type Compuerta = Extract<EjercicioVisto, { tipo: "compuerta" }>;
type Cable = [string, string];

export const COL: Record<string, string> = { A: "#6cc8ff", B: "#e78bd0", C: "#6fd39a", E: "#ff5a4e" }, CABLES = ["#ff5a4e", "#ffcf3d", "#4ec96f", "#4aa3ff", "#c07cff", "#ff9b3d"];
/** Cables que caben en la placa (el motor acepta hasta 12). */
export const TOPE_CABLES = 8;
/** Bornes (viewBox 336×336). P = + de 5 V, N = entrada de la resistencia de 220 Ω. */
export const POS: Record<string, [number, number]> = { P: [34, 144], N: [316, 150], A1: [92, 186], A2: [188, 186], B1: [92, 270], B2: [188, 270], C1: [252, 178], C2: [252, 278] };
const CEN: Record<string, [number, number, number]> = { A: [140, 186, 0], B: [140, 270, 0], C: [252, 228, 1] }; // 1 = pulsador vertical
/** Mantener justo los pulsadores pedidos; pausa tras un acierto; entrada de la cuadrilla; vistazo con el circuito sin cerrar. */
export const HOLD_MS = 900, PAUSA_MS = 800, LLEGADA_MS = 1400, ASOMA_MS = 1600;
/** Reloj quieto tras poner un cable nuevo (entre cable y cable no se agota mientras el alumno toca la placa). */
export const PAUSA_CABLE_MS = 3000;
/** Un borne elegido para el reloj como mucho este tiempo sin otra actividad (antes lo congelaba sin límite). */
export const PAUSA_BORNE_MS = 4000;
const GRITO = "sonidos/grito.mp3";

// ------------------------------------------------------------------ lógica pura (test/compuerta.test.ts)
const pulsDe = (nivel: number) => [...NIV_COMPUERTA[nivel]!.p];
/** Casos de la prueba: en el orden de la tira, barajados dentro de cada página de 4 (en CABINA, primero los 4 con A suelto:
 *  así cada página del carrusel se completa antes de pasar a la siguiente, y la 1.ª mezcla casos que abren y que no). */
export function colaPrueba(nivel: number, rnd = Math.random): boolean[][] {
  const n = NIV_COMPUERTA[nivel]!.p.length, cola: boolean[][] = [];
  for (let m = 0; m < 1 << n; m++) cola.push(Array.from({ length: n }, (_, i) => !!((m >> (n - 1 - i)) & 1)));
  for (let p = 0; p < cola.length; p += POR_PAGINA)
    for (let i = Math.min(cola.length, p + POR_PAGINA) - 1; i > p; i--) { const j = p + Math.floor(rnd() * (i - p + 1)); [cola[i], cola[j]] = [cola[j]!, cola[i]!]; }
  return cola;
}
export const clave = (req: boolean[]) => req.map(Number).join("");
export { quien };
/** Primera pista tras un fallo, escalonada para no regalar la respuesta: la 1.ª vez que falla un caso solo dice qué mirar;
 *  si el MISMO caso vuelve a fallar (`repetido`), qué camino sobra o falta (sin dar el cableado). */
export function diagnostico(nivel: number, req: boolean[], luz: boolean, repetido = false): string {
  const p = pulsDe(nivel), si = p.filter((_, i) => req[i]), q = quien(nivel, req), por = (l: string[]) => l.map((k) => "por " + k);
  if (!repetido) return luz ? `${q}, la compuerta se abrió y debía seguir cerrada: mira por dónde llega la corriente a la resistencia en ese caso.`
    : `${q}, la compuerta no abrió y debía abrir: mira dónde se corta la corriente antes de llegar a la resistencia en ese caso.`;
  if (luz) { // se abrió y debía seguir cerrada: ¿qué pulsador se saltó la corriente? (en CABINA, el que hace falta: C, o el piloto)
    const salta = nivel === 2 ? (req[2] ? ["A", "B"] : ["C"]) : p.filter((_, i) => !req[i]);
    return `${q}, la compuerta se abrió y debía seguir cerrada: hay un camino de + a la resistencia que no pasa ${por(salta).join(" ni ")}.`;
  }
  const falta = nivel === 1 && si.length === 2 ? "que pase por A o por B (con uno basta)" : nivel === 2 && si.length === 3 ? "que pase por C y por A o por B (con un piloto basta)" : `que pase ${por(si).join(" y ")}`;
  return `${q}, la compuerta no abrió y debía abrir: falta un camino de + a la resistencia ${falta}.`;
}
/** Estado del botón de abajo durante la prueba: qué pulsar y qué debe hacer la puerta («PULSA A Y B → ABIERTA»).
 *  Vocabulario fijo: el pulsador está pulsado/suelto; la puerta, abierta/cerrada. Con `pulsados` (los de ahora), avisa «(suelta A)»
 *  si el caso pide soltar alguno que sigue pulsado (p. ej. con el candado puesto). */
export function textoCaso(nivel: number, req: boolean[], pulsados: boolean[] = []): string {
  const p = pulsDe(nivel), pide = p.filter((_, i) => req[i]), sobra = p.filter((_, i) => pulsados[i] && !req[i]);
  return (pide.length ? "PULSA " + lista(pide, " Y ") + (sobra.length ? ` (suelta ${lista(sobra)})` : "") : "SUELTA TODO") + " → " + (debeAbrir(nivel, req) ? "ABIERTA" : "CERRADA");
}
export { avisoDeMas } from "./compuertaAviso";
/** aria-label del candado: «Pulsar A» suelto, «Soltar A» pulsado. */
export const etiquetaCandado = (k: string, pulsado: boolean) => (pulsado ? "Soltar " : "Pulsar ") + k;
/** ¿El veredicto es de la jugada de ahora? Uno de un intento anterior (llega tarde) se ignora. */
export const veredictoAlDia = (jugada: string, cables: readonly (readonly [string, string])[]) => sinDatos(jugada) === jugadaCompuerta(cables);
/** Lo que VOLVER A CABLEAR quita de la escena (también «entran»: volver antes de LLEGADA_MS dejaba la cuadrilla a la vista). */
export const CLASES_VOLVER = ["alarma", "choca", "succion", "lanza", "llega", "cajanueva", "varado", "entran"] as const;
/** ¿Conduce el circuito con todos los pulsadores pulsados? Si no, está incompleto: ni la mejor combinación abre. */
/** Leyenda de la tira en 1/0 (cartel de nivel superado): el último dígito de cada ficha, en negrita, es la salida (≤ 50 caracteres). */
export const LEYENDA = "1 pulsado, 0 suelto · salida: 1 abierta, 0 cerrada";
export const completo = (nivel: number, cables: readonly (readonly [string, string])[]) => analizarCompuerta(cables, pulsDe(nivel)).luz;
/** Qué falta en un circuito incompleto. No nombra pulsadores sin cable (uno en paralelo no hace falta): dice hasta qué pulsadores llega
 *  cada lado (con todos pulsados), sin decir qué unir (en ALARMA y CABINA unirlos en serie estaría mal); o, si + o la resistencia no tienen cable, eso. */
export function faltaCompuerta(nivel: number, cables: readonly (readonly [string, string])[]): string {
  const ks = pulsDe(nivel), y = (l: string[]) => l.join(", ").replace(/, ([^,]*)$/, " y $1");
  const llega = (d: string, h: string) => { const v = analizarCompuerta(cables, ks, d, h).viva; return ks.filter((k) => v.has(k + "1") || v.has(k + "2")); };
  const sin = ["P", "N"].filter((k) => !cables.some((c) => c.includes(k))).map((k) => (k === "P" ? "+" : "la resistencia"));
  const dP = llega("P", "N"), dN = llega("N", "P");
  return `Falta un camino de + a la resistencia que pase por los pulsadores${sin.length ? ` (sin cable: ${y(sin)})` : ""}.${!sin.length && dP.length && dN.length ? ` Por ahora, desde + llegas hasta ${y(dP)} y desde la resistencia, hasta ${y(dN)}.` : ""}`;
}

export type Modo = "cablear" | "asoma" | "llegada" | "probar" | "pausa" | "fallo" | "hecho";
/** ¿Se puede cablear (poner/quitar cables, elegir bornes)? También mientras se asoman: el cartel dice «sigue cableando». */
export const cableable = (m: Modo) => m === "cablear" || m === "asoma";
export type EventoCiclo = { t: "seg"; s: number } | { t: "pausa"; on: boolean } | { t: "asoma"; antes: boolean } | { t: "vuelve" } | { t: "llegan"; antes: boolean } | { t: "caso" } | { t: "acierto" } | { t: "fallo" } | { t: "gana" };
export interface Circuito {
  /** ¿Se abre la puerta con estos pulsadores (en el orden del nivel) y los cables de ahora? */
  luz(req: boolean[]): boolean;
  /** Manda la jugada al árbitro (solo al fallar un caso o al acertarlos todos). */
  enviar(): void;
}
/**
 * Ciclo de un intento, sin DOM: reloj → llegada → casos a mano → fallo (se manda) o victoria (se manda).
 * `dur()` = ms del reloj o null sin reloj (solo el botón «¡YA ESTÁ!»). El reloj se para mientras se arrastra un cable, PAUSA_CABLE_MS tras
 * poner uno nuevo (`toca()`) y con un borne elegido hasta PAUSA_BORNE_MS; pasado eso sin tocar nada, sigue.
 */
export class Ciclo {
  modo: Modo = "cablear"; restante = Infinity; pausado = false;
  cola: boolean[][] = []; sit: { req: boolean[]; hold: number } | null = null;
  hechas = 0; total = 0; marcas: Record<string, "ok" | "mal"> = {}; fallo: { req: boolean[]; luz: boolean } | null = null;
  /** Veces que el circuito quedó incompleto al llegar (modo asoma) en este nivel; viaja al docente con la jugada. */
  asomos = 0;
  /** Fallos de cada caso (por `clave`) en este nivel: el diagnóstico solo concreta el camino si el mismo caso vuelve a fallar. */
  veces: Record<string, number> = {};
  private espera = 0; private ms = 0; private cableHasta = 0; private borneHasta = 0; private elegido = false; private borneGastado = false; private puestos = new Set<string>();
  constructor(readonly nivel: number, private c: Circuito, readonly dur: () => number | null, private rnd = Math.random) { this.reinicia(); }
  /** Reloj desde el principio (otro intento o cambio de modo de accesibilidad). */
  reinicia() { this.restante = this.dur() ?? Infinity; this.pausado = false; this.cableHasta = this.borneHasta = 0; this.elegido = false; this.borneGastado = false; this.puestos.clear(); }
  /** `par`: el cable puesto; uno ya puesto antes con este reloj no vuelve a pararlo (poner y quitar el mismo cable no lo para sin fin). */
  toca(par?: string) { if (par) { if (this.puestos.has(par)) return; this.puestos.add(par); } this.cableHasta = this.ms + PAUSA_CABLE_MS; this.borneGastado = false; }
  get conReloj() { return this.dur() !== null; }
  /** «¡YA ESTÁ!» (sin reloj): solo cableando, llama ya a los astronautas y el primer caso empieza sin la espera de llegada.
   *  Con el circuito incompleto solo se asoman (no es un intento). */
  ya(): EventoCiclo[] {
    if (this.modo !== "cablear") return [];
    const e = this.llegan(true);
    return e.t === "llegan" ? [e, ...this.salta()] : [e];
  }
  /** Adelanta la espera de llegada o la pausa tras un acierto (no cambia ningún resultado ni evita evaluar un caso). */
  salta(): EventoCiclo[] {
    if (this.modo !== "llegada" && this.modo !== "pausa") return [];
    this.modo = "probar"; return [this.siguiente()];
  }
  /** `arrastre`: un cable a medio arrastrar (pausa mientras dure); `elegido`: hay un borne elegido (pausa hasta PAUSA_BORNE_MS desde que se eligió). */
  avanza(dt: number, pulsados: boolean[], arrastre = false, elegido = false): EventoCiclo[] {
    const ev: EventoCiclo[] = [], ahora = this.ms; this.ms += dt;
    // soltar y volver a elegir un borne no renueva la pausa: solo vuelve tras poner un cable nuevo (o con reloj nuevo)
    if (elegido && !this.elegido && !this.borneGastado) { this.borneHasta = ahora + PAUSA_BORNE_MS; this.borneGastado = true; }
    this.elegido = elegido;
    if (this.modo === "cablear") {
      if (!this.conReloj) return ev;
      const quieto = arrastre || ahora < this.cableHasta || (elegido && ahora < this.borneHasta);
      if (quieto !== this.pausado) { this.pausado = quieto; ev.push({ t: "pausa", on: quieto }); }
      if (quieto) return ev;
      const antes = Math.ceil(this.restante / 1000); this.restante -= dt;
      const s = Math.ceil(this.restante / 1000);
      if (s !== antes && s > 0) ev.push({ t: "seg", s });
      if (this.restante <= 0) ev.push(this.llegan(false));
    } else if (this.modo === "asoma") {
      // lo cableado durante el vistazo sigue parando el reloj (PAUSA_CABLE_MS); el borne elegido vuelve a pararlo al reiniciarse
      if ((this.espera -= dt) <= 0) { const c = this.cableHasta; this.modo = "cablear"; this.reinicia(); this.cableHasta = c; ev.push({ t: "vuelve" }); }
    } else if (this.modo === "llegada" || this.modo === "pausa") {
      if ((this.espera -= dt) <= 0) { this.modo = "probar"; ev.push(this.siguiente()); }
    } else if (this.modo === "probar" && this.sit) {
      const s = this.sit;
      s.hold = pulsados.every((p, i) => p === s.req[i]) ? s.hold + dt : 0;
      if (s.hold >= HOLD_MS) ev.push(this.evalua());
    }
    return ev;
  }
  /** Llegan los astronautas (a su hora o llamados). Con el circuito incompleto no es un intento: se asoman y el reloj vuelve a empezar. */
  private llegan(antes: boolean): EventoCiclo {
    this.pausado = false;
    if (!this.c.luz(pulsDe(this.nivel).map(() => true))) { this.modo = "asoma"; this.espera = ASOMA_MS; this.asomos++; return { t: "asoma", antes }; }
    this.modo = "llegada"; this.espera = LLEGADA_MS;
    this.cola = colaPrueba(this.nivel, this.rnd);
    // un puente que abre sin pulsar nada falla ya en el primer caso: antes pedía «PULSA A», avisaba «con solo A» y culpaba a «sin pulsar nada»
    const nada = this.cola.findIndex((r) => r.every((x) => !x));
    if (nada > 0 && this.c.luz(this.cola[nada]!) !== debeAbrir(this.nivel, this.cola[nada]!)) this.cola.unshift(...this.cola.splice(nada, 1));
    this.total = this.cola.length; this.hechas = 0; this.marcas = {}; this.fallo = null;
    return { t: "llegan", antes };
  }
  private siguiente(): EventoCiclo {
    if (!this.cola.length) { this.sit = null; this.modo = "hecho"; this.c.enviar(); return { t: "gana" }; }
    this.sit = { req: this.cola.shift()!, hold: 0 }; return { t: "caso" };
  }
  private evalua(): EventoCiclo {
    const s = this.sit!, luz = this.c.luz(s.req);
    if (luz === debeAbrir(this.nivel, s.req)) { this.marcas[clave(s.req)] = "ok"; this.hechas++; this.modo = "pausa"; this.espera = PAUSA_MS; return { t: "acierto" }; }
    const req = this.masSimple(s.req), l = this.c.luz(req);
    this.veces[clave(req)] = (this.veces[clave(req)] ?? 0) + 1;
    this.marcas[clave(req)] = "mal"; this.modo = "fallo"; this.fallo = { req, luz: l }; this.c.enviar(); return { t: "fallo" };
  }
  /** El caso que falla con menos pulsadores (empate: el de la prueba): un corto que abre sin pulsar nada se explica con «sin pulsar nada»,
   *  no con el caso que tocara primero en la cola aleatoria. */
  private masSimple(req: boolean[]): boolean[] {
    const n = req.length, cuantos = (r: boolean[]) => r.filter(Boolean).length;
    let mejor = req;
    for (let m = 0; m < 1 << n; m++) {
      const r = Array.from({ length: n }, (_, i) => !!((m >> (n - 1 - i)) & 1));
      if (cuantos(r) < cuantos(mejor) && this.c.luz(r) !== debeAbrir(this.nivel, r)) mejor = r;
    }
    return mejor;
  }
  /** VOLVER A CABLEAR tras un fallo (los cables se quedan) o el árbitro no dio por buena la prueba completa. */
  volver() { if (this.modo !== "fallo" && this.modo !== "hecho") return false; this.modo = "cablear"; this.sit = null; this.marcas = {}; this.reinicia(); return true; } // fichas sin ✓/✗; `fallo` se queda para el diagnóstico
  /** CORTAR Y CABLEAR (solo en partida, solo probando): vuelve a cablear con los cables puestos y cuenta como fallo. Si el circuito falla
   *  algún caso, es un fallo de verdad: se anota (diagnóstico) y se manda la jugada, y el árbitro la castiga como cualquier fallo.
   *  Devuelve null si no se podía cortar; si no, si se mandó la jugada (false: circuito correcto, la vista lo anota como fallo visto). */
  corta(): boolean | null {
    if (this.modo !== "probar") return null;
    const n = this.nivel, k = pulsDe(n).length, malos: boolean[][] = [];
    for (let m = 0; m < 1 << k; m++) { const r = Array.from({ length: k }, (_, i) => !!((m >> (k - 1 - i)) & 1)); if (this.c.luz(r) !== debeAbrir(n, r)) malos.push(r); }
    const req = malos.sort((a, b) => a.filter(Boolean).length - b.filter(Boolean).length)[0];
    if (req) { this.veces[clave(req)] = (this.veces[clave(req)] ?? 0) + 1; this.fallo = { req, luz: this.c.luz(req) }; this.c.enviar(); }
    this.modo = "cablear"; this.sit = null; this.marcas = {}; this.reinicia();
    return !!req;
  }
}

/** Añade el cable a–b si no está, no es un bucle y cabe. */
export const conectar = (cables: Cable[], a: string, b: string) =>
  a !== b && cables.length < TOPE_CABLES && !cables.some(([x, y]) => (x === a && y === b) || (x === b && y === a)) ? (cables.push([a, b]), true) : false;
/** Borne a menos de 30 del punto (el más cercano) o null. Decide el toque antes que el trazo del cable: con varios cables en un borne,
 *  sus trazos (22 de ancho) tapaban el borde del borne y el toque quitaba un cable en vez de elegir el borne. También lo usa el Técnico. */
export function borneCerca(bornes: readonly string[], pos: Record<string, readonly number[]>, x: number, y: number): string | null {
  let mejor: string | null = null, d = 30;
  for (const b of bornes) { const e = Math.hypot(pos[b]![0]! - x, pos[b]![1]! - y); if (e < d) { d = e; mejor = b; } }
  return mejor;
}
/** Tocar y soltar en el borne b: con otro borne elegido los une (nunca consigo mismo); si no, elige b o lo suelta. También lo usa el Técnico. */
export const tocarBorne = (sel: string | null, b: string): { sel: string | null; une?: [string, string] } =>
  sel && sel !== b ? { sel: null, une: [sel, b] } : { sel: sel === b ? null : b };

// ------------------------------------------------------------------ dibujo
/** De Casteljau sin crear arrays por paso (las mismas cuentas de antes: rutaCable lo llama cientos de miles de veces). */
const bez = (q: number[][], t: number) => { const xs = q.map((p) => p[0]!), ys = q.map((p) => p[1]!);
  for (let n = xs.length - 1; n > 0; n--) for (let i = 0; i < n; i++) { xs[i] = xs[i]! + (xs[i + 1]! - xs[i]!) * t; ys[i] = ys[i]! + (ys[i + 1]! - ys[i]!) * t; }
  return [xs[0]!, ys[0]!]; };
const RUTA = new Map<string, number[][]>();
/** Los t de siempre (0,025 … 0,975), del centro hacia fuera: una curva que pisa una caja suele pisarla por el medio y se descarta antes. */
const TS: number[] = []; for (let t = 0.025; t < 0.98; t += 0.025) TS.push(t);
TS.sort((a, b) => Math.abs(a - 0.5) - Math.abs(b - 0.5));
/** Puntos de control de un cable p→q (en caché por `clave`): la curva de siempre si no pisa ninguna caja [x0, y0, x1, y1]; si no, la cuadrática
 * más parecida que las esquive y, si no hay, la cúbica más corta. Nunca sube de `techo` (ahí va «220 Ω») ni baja de `suelo`. También la usa el Técnico. */
export function rutaCable(clave: string, p: readonly number[], q: readonly number[], cajas: readonly (readonly number[])[], techo = 142, suelo = 330) {
  if (!RUTA.has(clave)) {
    const dist = (u: readonly number[], v: readonly number[]) => Math.hypot(u[0]! - v[0]!, u[1]! - v[1]!);
    const limpio = (c: number[][]) => { const pts = [[...p], ...c, [...q]]; for (const t of TS) { const [x, y] = bez(pts, t) as [number, number];
      if (y < techo || y > suelo || x < 4 || x > 332 || cajas.some(([x0, y0, x1, y1]) => x > x0! && x < x1! && y > y0! && y < y1!)) return false; } return true; };
    const mx = (p[0]! + q[0]!) / 2, my = Math.max(p[1]!, q[1]!) + 28;
    let mejor: number[][] | null = null, d0 = Infinity;
    for (let dx = -96; dx <= 96; dx += 8) for (let dy = -150; dy <= 90; dy += 6) { const d = Math.hypot(dx, dy); if (d < d0 && limpio([[mx + dx, my + dy]])) { d0 = d; mejor = [[mx + dx, my + dy]]; } }
    if (!mejor) { const red: number[][] = []; for (let x = 8; x <= 328; x += 16) for (let y = techo + 4; y <= suelo; y += 12) red.push([x, y]);
      // de la más corta a la más larga y la primera limpia: la misma ruta que probarlas todas, pero sin mirar las largas (con más cajas tardaba ~1 s)
      const N = red.length, D = new Float64Array(N * N);
      red.forEach((c1, i) => red.forEach((c2, j) => { D[i * N + j] = dist(p, c1) + dist(c1, c2) + dist(c2, q); }));
      const k = new Uint32Array(N * N).map((_, i) => i).sort((a, b) => D[a]! - D[b]! || a - b).find((i) => limpio([red[Math.floor(i / N)]!, red[i % N]!]));
      if (k !== undefined) mejor = [red[Math.floor(k / N)]!, red[k % N]!]; }
    RUTA.set(clave, mejor ?? [[mx, my]]);
  }
  return RUTA.get(clave)!;
}
export function ruta(a: string, b: string, ps: string) {
  const [m, n] = [a, b].sort() as [string, string];
  // también esquiva los bornes ajenos: en CABINA, A2→resistencia pasaba por encima de C1 y parecía conectado
  const otros = ["P", "N", ...[...ps].flatMap((k) => [k + "1", k + "2"])].filter((b) => b !== m && b !== n).map((b) => { const [x, y] = POS[b]!; return [x - 14, y - 14, x + 14, y + 14]; });
  const c = rutaCable(m + n + ps, POS[m]!, POS[n]!, [...[...ps].map((k) => { const [x, y] = CEN[k]!; return [x - 28, y - 28, x + 28, y + 28]; }), ...otros]);
  return a === m ? c : [...c].reverse();
}
/**
 * Qué toca el dedo en (x, y) de la placa: el cable más cercano a ≤ 20 (por distancia al trazo, no el último dibujado: en CABINA tocar
 * A2→C1 quitaba B2→C1 y los cortos quedaban tapados por los círculos de los bornes), salvo que un borne (≤ 30) esté a ≤ 12 o más cerca
 * que ese cable. Los pulsadores se resuelven antes, por el DOM.
 */
export function queToca(cables: readonly (readonly [string, string])[], ps: string, x: number, y: number): { borne: string } | { cable: number } | null {
  const bs = ["P", "N", ...[...ps].flatMap((k) => [k + "1", k + "2"])], b = borneCerca(bs, POS, x, y);
  const dB = b ? Math.hypot(POS[b]![0] - x, POS[b]![1] - y) : Infinity;
  let mejor = -1, dC = 20;
  cables.forEach(([a, c], i) => { const pts = [POS[a]!, ...ruta(a, c, ps), POS[c]!];
    for (let t = 0; t <= 1.0001; t += 0.025) { const [px, py] = bez(pts, t) as [number, number]; const d = Math.hypot(px - x, py - y); if (d <= dC) { dC = d; mejor = i; } } });
  return b && (mejor < 0 || dB <= Math.max(12, dC)) ? { borne: b } : mejor >= 0 ? { cable: mejor } : null;
}
const curva = (a: string, b: string, ps: string) => { const c = ruta(a, b, ps); return `M${POS[a]!.join(" ")}${c.length > 1 ? "C" : "Q"}${c.flat().join(" ")} ${POS[b]!.join(" ")}`; };
export const tramo = (d: string, est: string) => `<path class="cond" d="${d}"/>` + (est ? `<path class="${est}" d="${d}"/>` : "");
export function estrellas(n: number, w: number, h: number, ox: number, oy: number) { let s = ""; for (let i = 0; i < n; i++) { const x = ox + (i * 53) % w, y = oy + (i * 37) % h, t = i % 3 ? 1 : 2; s += `<rect x="${x}" y="${y}" width="${t}" height="${t}" fill="#fff"/><rect x="${x + 80}" y="${y}" width="${t}" height="${t}" fill="#fff"/>`; } return s; }
/** Tramo de la placa Novato: debajo de la corriente, un borde oscuro para que el punteado blanco se lea sobre cables amarillos y verdes. */
const tramoN = (d: string, est: string) => `<path class="cond" d="${d}"/>` + (est === "corre" ? `<path class="corre fondo" d="${d}"/>` : "") + (est ? `<path class="${est}" d="${d}"/>` : "");
/** <image> de un astronauta (45 unidades = 15 px × 3); y0 = arriba del sprite. */
const sp = (tipo: string, k: string, y0: number, estado: EstadoAstro) => `<image class="sp" data-k="${tipo}" data-y="${y0}" data-l="${k}" x="-22.5" y="${y0}" width="45" height="45" href="${fotograma(COL[k]!, estado, 0)}"/>`;
const astro = (k: string, x: number, tipo = "astro") => `<g class="${tipo}" data-c="${k}" transform="translate(${x} 112)"><g class="cuerpo">${sp(tipo, k, -42, tipo === "cuad" ? "walk" : "idle")}<text x="0" y="-43" text-anchor="middle" font-size="11" fill="${COL[k]}" stroke="#05070f" stroke-width="3" paint-order="stroke">${k}</text></g></g>`;
/** Astronauta perdido que flota y saluda: por el ojo de buey y, con la puerta abierta, en el hueco. */
const varado = (x: number, y: number, s: number) => `<g transform="translate(${x} ${y}) scale(${s})"><g class="vara"><g class="flota">${sp("vara", "A", -22.5, "float")}</g></g></g>`;

function escena(f: string, ps: string) {
  const hueco = f === "espacio" ? `<rect x="140" y="18" width="80" height="94" fill="#03040a"/><g class="estrellas">${estrellas(14, 80, 94, 140, 18)}</g>${varado(180, 60, 0.8)}`
    : f === "capsula" ? `<rect x="140" y="18" width="80" height="94" fill="#163826"/><rect x="146" y="60" width="68" height="40" fill="#24583b"/><path d="M160 44h30l-8-8M190 44l-8 8" stroke="#6fd39a" stroke-width="4" fill="none"/>`
    : `<rect x="140" y="18" width="80" height="94" fill="#10264a"/><rect x="148" y="30" width="64" height="26" fill="#2f6bd6"/><path d="M152 46l10-8 10 6 12-10 12 8 10-4" stroke="#bfe0ff" stroke-width="2" fill="none"/><rect x="152" y="72" width="56" height="10" fill="#1d3a6a"/>`;
  const humo = f === "capsula" ? [0, 1, 2, 3].map((i) => `<image class="humo" href="arte/fallos/humo_negro_${i}.png" x="${4 + i * 26}" y="${18 + (i % 2) * 12}" width="30" height="30"/>`).join("") : "";
  return `<rect x="0" y="0" width="336" height="124" rx="10" fill="#1b2140"/>
  <g fill="#232b52">${[0, 1, 2, 3, 4, 5, 6].map((i) => `<rect x="${4 + i * 48}" y="6" width="44" height="98"/>`).join("")}</g>
  <rect x="0" y="112" width="336" height="12" fill="#2d3866"/><rect x="0" y="112" width="336" height="2" fill="#4a5580"/>
  <clipPath id="cpOjo"><circle cx="300" cy="86" r="16"/></clipPath><circle cx="300" cy="86" r="19" fill="#4a5580"/>
  <g clip-path="url(#cpOjo)"><rect x="280" y="66" width="40" height="40" fill="#03040a"/><g class="estrellas">${estrellas(8, 80, 40, 280, 66)}</g>${varado(300, 86, 0.6)}</g>
  <clipPath id="cpHueco"><rect x="140" y="18" width="80" height="94"/></clipPath>
  <rect x="133" y="11" width="94" height="101" fill="#4a5580"/><rect x="133" y="11" width="94" height="4" fill="#8a93b8"/>
  <g clip-path="url(#cpHueco)">${hueco}
    <g class="hoja" id="hojaI"><rect x="140" y="18" width="40" height="94" fill="#8a93b8"/><rect x="140" y="18" width="40" height="94" fill="none" stroke="#5a6390" stroke-width="2"/><path d="M174 18v94" stroke="#ffcf5c" stroke-width="6" stroke-dasharray="8 8"/></g>
    <g class="hoja" id="hojaD"><rect x="180" y="18" width="40" height="94" fill="#8a93b8"/><rect x="180" y="18" width="40" height="94" fill="none" stroke="#5a6390" stroke-width="2"/><path d="M186 18v94" stroke="#ffcf5c" stroke-width="6" stroke-dasharray="8 8"/></g></g>
  <circle id="lampara" cx="180" cy="6" r="5" stroke="#05070f" stroke-width="2"/>
  ${f === "espacio" ? `<g transform="translate(110 94)"><g id="caja"><rect width="18" height="18" fill="#a8743a" stroke="#05070f" stroke-width="2"/><path d="M2 2l14 14M16 2L2 16" stroke="#6b4520" stroke-width="2"/></g></g>` : ""}
  ${humo}${[...ps].map((k, i) => astro(k, 22 + i * 34)).join("")}<g class="cuadrilla">${[...ps].map((k, i) => astro(k, 22 + i * 34, "cuad")).join("")}</g>
  <image id="nopasa" href="arte/herramientas/icono_no_pasa.png" x="162" y="40" width="36" height="36"/>
  <rect id="alarma" x="0" y="0" width="336" height="124" rx="10"/>`;
}
/** Pila de 5 V: power bank USB con 4 LED que se encienden cuando pasa corriente (#esc.abierta). + arriba (34,152) y − abajo (34,286), como siempre. */
const LN = 'stroke="#05070f" stroke-width="2"';
const pila = `<g class="pl" role="img" aria-label="Power bank USB de 5 voltios: + arriba, − abajo">
  <rect x="27" y="150" width="14" height="12" rx="2" fill="#d8342b" ${LN}/><rect x="27" y="280" width="14" height="8" rx="2" fill="#2f62c9" ${LN}/>
  <rect x="10" y="158" width="48" height="126" rx="11" fill="#e4e9f4" ${LN}/><rect x="14" y="162" width="3" height="118" rx="1.5" fill="#fff" opacity=".8"/>
  <rect x="17" y="164" width="34" height="20" rx="6" fill="#d8342b"/><rect x="26" y="173" width="16" height="3" fill="#fff"/><rect x="32.5" y="166.5" width="3" height="16" fill="#fff"/>
  <rect x="16" y="189" width="36" height="12" rx="3" fill="#1d2440"/>
  ${[0, 1, 2, 3].map((i) => `<rect x="${20 + i * 7.5}" y="192" width="5" height="6" fill="#14391f"/><rect class="lq${i === 3 ? " pa" : ""}" x="${20 + i * 7.5}" y="192" width="5" height="6"/>`).join("")}
  <rect x="16" y="206" width="36" height="28" rx="4" fill="#14182b"/><text x="34" y="227" text-anchor="middle" font-size="20" fill="#ffcf5c">5 V</text>
  <rect x="17" y="239" width="34" height="17" rx="2" fill="#3b4260" ${LN}/><rect x="21" y="243" width="26" height="9" fill="#05070f"/><rect x="23" y="246" width="22" height="3" fill="#d9c27a"/>
  <rect x="17" y="261" width="34" height="18" rx="6" fill="#2f62c9"/><rect x="26" y="268" width="16" height="3" fill="#fff"/></g>`;
function placa(ps: string) {
  const pul = [...ps].map((k) => { const [cx, cy] = CEN[k]!;
    return `<g class="pul" data-p="${k}" tabindex="0" role="button" aria-pressed="false" aria-label="Pulsador ${k}: mantenlo pulsado">
      <circle class="hit" cx="${cx}" cy="${cy}" r="30"/><circle class="pide" cx="${cx}" cy="${cy}" r="29"/><circle class="foco" cx="${cx}" cy="${cy}" r="28"/>
      <rect x="${cx - 24}" y="${cy - 24}" width="48" height="48" rx="6" fill="#2a2f45" stroke="#4a5580" stroke-width="2"/>
      ${[[-18, -18], [14, -18], [-18, 14], [14, 14]].map(([dx, dy]) => `<rect x="${cx + dx!}" y="${cy + dy!}" width="4" height="4" fill="#8a93b8"/>`).join("")}
      <circle class="anillo" cx="${cx}" cy="${cy}" r="19"/>
      <g class="tapa"><circle cx="${cx}" cy="${cy}" r="16" fill="${COL[k]}"/><circle cx="${cx - 5}" cy="${cy - 5}" r="4" fill="#fff8"/>
      <text x="${cx}" y="${cy + 5}" text-anchor="middle" font-size="14" fill="#14182b">${k}</text></g></g>`; }).join("");
  // protoboard verde: rejilla de agujeros, rieles + y −, canaleta central y tornillos en las esquinas
  return `<pattern id="cpAgujeros2" width="10" height="10" patternUnits="userSpaceOnUse"><rect x="3" y="3" width="4" height="4" fill="#7fd6a6"/><rect x="4" y="4" width="2" height="2" fill="#06150f"/></pattern>
  <rect x="0" y="130" width="336" height="206" rx="10" fill="#08241a" stroke="#05070f" stroke-width="2"/>
  <rect x="4" y="134" width="328" height="198" rx="7" fill="#17503a"/><rect x="4" y="134" width="328" height="198" rx="7" fill="url(#cpAgujeros2)" opacity=".7"/>
  <rect x="6" y="134" width="324" height="2" fill="#3fa77c"/><rect x="4" y="136" width="2" height="194" fill="#2f8a64"/><rect x="6" y="330" width="324" height="2" fill="#0d3626"/><rect x="330" y="136" width="2" height="194" fill="#0d3626"/>
  <rect x="168" y="152" width="8" height="166" fill="#0b2c20"/><rect x="168" y="152" width="2" height="166" fill="#041510"/><rect x="174" y="152" width="2" height="166" fill="#2f8a64"/>
  <rect x="68" y="135" width="196" height="14" fill="#0f3b2b"/><rect x="68" y="137" width="196" height="2" fill="#ff5a4e"/><rect x="68" y="146" width="196" height="2" fill="#4aa3ff"/><rect x="68" y="141" width="196" height="2" fill="url(#cpAgujeros2)"/>
  <text x="60" y="141" font-size="9" fill="#ff7a66">+</text><text x="60" y="149" font-size="9" fill="#6cc8ff">−</text>
  <rect x="68" y="323" width="232" height="8" fill="#0f3b2b"/><rect x="68" y="324" width="232" height="2" fill="#ff5a4e"/><rect x="68" y="329" width="232" height="2" fill="#4aa3ff"/>
  ${[[11, 142, 20], [327, 139, 70], [11, 324, 110], [325, 324, 160]].map(([x, y, r]) => `<g transform="translate(${x} ${y}) rotate(${r})"><circle r="4.5" fill="#b9c2c9" stroke="#05070f" stroke-width="1.5"/><path d="M-3 0H3" stroke="#05070f" stroke-width="1.5"/></g>`).join("")}
  ${pila}
  <circle id="halo" cx="316" cy="253" r="20" fill="#ff5a4e" opacity="0"/>
  <g id="cond"></g>
  <image href="arte/piezas/resistencia/resistencia_220.png" x="298" y="176" width="36" height="28" transform="rotate(90 316 190)"/>
  <image id="led" href="arte/piezas/led/led_rojo_apagado.png" x="299" y="236" width="34" height="34"/>
  <text class="rl" x="304" y="141" text-anchor="end" font-size="10">220 Ω</text>
  ${pul}
  <path id="temp" class="guia" d=""/>
  <g id="bornes"></g>
  <g id="encima"></g>`;
}
/** Sprites pixel 12×12 pintados a 24 px (2×, sin suavizado; boceto propuestas/BOCETO-COMPUERTA-v4.html, variante A).
 *  X color, h brillo, o ojo de la llave, s sombra, . vacío. El candado se distingue por la forma: cerrado macizo y centrado; abierto hueco y con el arco corrido. */
const REJILLA = {
  cerrado: ["....XXXX....", "...XXXXXX...", "..XX....XX..", "..XX....XX..", "..XX....XX..", ".hhhhhhhhhh.", ".XXXXXXXXXX.", ".XXXXooXXXX.", ".XXXooooXXX.", ".XXXXooXXXX.", ".XXXXooXXXX.", ".XXXXXXXXXX."],
  abierto: [".......XXXX.", "......XXXXXX", "......XX..XX", "......XX..XX", "......XX....", "hhhhhhhhhh..", "X........X..", "X...XX...X..", "X...XX...X..", "X...XX...X..", "X........X..", "XXXXXXXXXX.."],
  dedo: ["....Xs......", "....Xs......", "....Xs......", "....Xs......", "....Xs.Xs...", "....Xs.Xs.Xs", "XX..XXXXXXXX", "XXX.XXXXXXXX", ".XXXXXXXXXXX", "..XXXXXXXXXs", "...XXXXXXXs.", "...sssssss.."],
};
const PALETA: Record<keyof typeof REJILLA, Record<string, string>> = { cerrado: { X: "#ff7a66", h: "#ffb0a3", o: "#14182b" }, abierto: { X: "#6fd39a", h: "#c4f5da" }, dedo: { X: "currentColor", s: "currentColor" } };
export function pixel(nombre: keyof typeof REJILLA, clase = ""): string {
  const pal = PALETA[nombre]; let r = "";
  REJILLA[nombre].forEach((fila, y) => [...fila].forEach((c, x) => { if (pal[c]) r += `<rect x="${x}" y="${y}" width="1" height="1" fill="${pal[c]}"${c === "s" ? ' opacity=".6"' : ""}/>`; }));
  return `<svg${clase ? ` class="${clase}"` : ""} viewBox="0 0 12 12" shape-rendering="crispEdges" aria-hidden="true">${r}</svg>`;
}
const candado = (abre: boolean) => pixel(abre ? "abierto" : "cerrado");
const chip = (abre: boolean) => `<b class="${abre ? "ab" : "ce"}">${abre ? "ABIERTA" : "CERRADA"}</b>`;
/** Tira de la regla: una ficha por caso en el orden de la tabla de verdad (puntos de los pulsadores + candado). */
/*  Carrusel: páginas de 4 fichas (compuertaTira.ts); solo la página a la vista es legible y enfocable (las demás, inert). */
function tira(niv: number) {
  const k = pulsDe(niv), n = k.length, casos = 1 << n, np = paginas(casos);
  const ficha = (r: number) => { const req = k.map((_, i) => !!((r >> (n - 1 - i)) & 1)), a = debeAbrir(niv, req);
    return `<div class="tc" data-k="${clave(req)}" role="listitem" aria-label="${quien(niv, req, false)}: puerta ${a ? "abierta" : "cerrada"}"><span class="pt">${req.map((x, i) => `<i class="${x ? "on" : ""}" style="--c:${COL[k[i]!]}" data-v="${+x}">${k[i]}</i>`).join("")}</span>${candado(a)}<span class="d" aria-hidden="true">${+a}</span><span class="mk"></span></div>`; };
  const pags = Array.from({ length: np }, (_, p) => `<div class="pag" role="list" aria-label="Regla de la puerta: ${np > 1 ? textoPagina(casos, p).toLowerCase() : "un caso por ficha"}"${p ? " inert aria-hidden=\"true\"" : ""}>${casosDePagina(casos, p).map(ficha).join("")}</div>`).join("");
  return `<div class="vent"><div class="pista" id="pista">${pags}</div></div>` + (np > 1 ? `<span class="pgs" id="pgs" role="button" tabindex="0" aria-label="Ver la otra página de casos">${Array.from({ length: np }, (_, p) => `<i${p ? "" : ' class="on"'}></i>`).join("")}</span>` : "");
}

// ------------------------------------------------------------------ vista
export function compuerta(raiz: HTMLElement, z: ZonaView, mesa: Mesa, _escena?: unknown): Vista {
  const ej = z.reto as Compuerta, niv = ej.nivel, L = NIV_COMPUERTA[niv]!, ps: string = L.p, ks = [...ps], espacio = L.fondo === "espacio";
  raiz.innerHTML = `<section class="cp cpn"><div class="sr" id="anuncia" role="status" aria-live="polite"></div>
    <div class="cartelf" id="cartelf" hidden></div>
    <div class="llegada" id="llegada"><div class="info"><div class="txt" id="llTxt"></div><div class="via" id="llVia" role="progressbar" aria-label="Tiempo para que lleguen los astronautas" aria-valuemin="0"><i class="nave3" aria-hidden="true">🛸</i><i class="puerta" aria-hidden="true">🚪</i></div></div></div>
    <div class="escwrap"><svg class="escena" id="esc" viewBox="0 0 336 336" preserveAspectRatio="xMidYMin meet" aria-label="Compuerta y placa">${escena(L.fondo, ps)}${placa(ps)}</svg><b class="perd" id="perd" role="img" hidden></b></div>
    <div class="tira" id="tira">${tira(niv)}</div><div class="ley" id="ley" aria-hidden="true" hidden>${LEYENDA}</div>
    <div class="fila">${ks.map((k) => `<button class="cand" id="cand${k}" style="--c:${COL[k]}" aria-pressed="false" aria-label="${etiquetaCandado(k, false)}">${pixel("dedo", "dedo")}${k}</button>`).join("")}<button id="probar"></button></div></section>`;
  const $ = <T extends Element = HTMLElement>(id: string) => raiz.querySelector(`#${id}`) as T, esc = $<SVGSVGElement>("esc"), boton = $<HTMLButtonElement>("probar");

  let cables: Cable[] = [], sel: string | null = null, arrastre: { b: string; id: number } | null = null, quitar = 0, perdidos = 0, t = 0, ojo: string | null = null, pag = 0, pagElegida = 0, agotado = false, faltaVisible = false;
  const tonos: number[] = []; // color de cada cable (paralelo a `cables`): no cambia al quitar otro
  // el ajuste se lee una vez por nivel: si cambiara a mitad (otra pestaña con el mismo almacenamiento), el reloj y los carteles no se contradicen
  const dur = duracionReloj(niv);
  const ciclo = new Ciclo(niv, { luz: (req) => analizarCompuerta(cables, ks.filter((_, i) => req[i])).luz, enviar: () => mesa.probar(jugadaCompuerta(cables) + sufijoCompuerta(ciclo.fallo, ciclo.asomos)) }, () => dur);
  let timers: { en: number; f: () => void }[] = [];
  const luego = (f: () => void, ms: number) => timers.push({ en: t + ms, f });
  const toques: Record<string, Set<number | string>> = { A: new Set(), B: new Set(), C: new Set() }, fijo: Record<string, boolean> = { A: false, B: false, C: false };
  const ap = (k: string) => toques[k]!.size > 0 || fijo[k]!;
  const pulsados = () => ks.filter(ap);
  const anunciar = (txt: string) => { $("anuncia").textContent = txt; };
  // CORTAR Y CABLEAR: solo en partida (la práctica no tiene `conReloj`), probando un caso y con tiempo de nivel; desactivado 0,7 s tras cada caso nuevo
  let cortaDesde = 0;
  const puedeCortar = () => !!mesa.conReloj && ciclo.modo === "probar" && !!ciclo.sit && !agotado;
  const ordenCaso = () => `${ciclo.hechas + 1}/${ciclo.total} · ${textoCaso(niv, ciclo.sit!.req, ks.map(ap))}`;
  void cargarArchivo(GRITO); // el audio ya está desbloqueado (se llega por el menú): así el grito no espera a la descarga

  function pinta() {
    const { camino, viva, luz } = analizarCompuerta(cables, pulsados()), modo = ciclo.modo, cab = modo === "cablear";
    // aviso «abre de más / no abre» solo con los pulsadores del caso en curso: solo informa (ni intento, ni envío); se dice una vez por cambio
    const aviso = modo === "probar" ? avisoCompuerta(niv, cables, pulsados(), ciclo.sit?.req) : null;
    if (aviso !== ojo) { ojo = aviso; if (ojo) anunciar(ojo); }
    let h = tramoN("M34 152V144", luz ? "corre" : "tension") + tramoN("M316 150V172", luz ? "corre" : "") + tramoN("M316 208V236", luz ? "corre" : "") + tramoN("M316 270V322H34V286", luz ? "corre" : "");
    for (const k of ks) {
      const [cx, cy, v] = CEN[k]!, s = camino.get("s" + k), r = s && s[0] === k + "2";
      const e1 = v ? `${cx} ${cy - 24}` : `${cx - 24} ${cy}`, e2 = v ? `${cx} ${cy + 24}` : `${cx + 24} ${cy}`, p1 = POS[k + "1"]!.join(" "), p2 = POS[k + "2"]!.join(" ");
      const est = (b: string) => (s ? "corre" : viva.has(b) ? "tension" : "");
      h += tramoN(r ? `M${e1}L${p1}` : `M${p1}L${e1}`, est(k + "1")) + tramoN(r ? `M${p2}L${e2}` : `M${e2}L${p2}`, est(k + "2"));
    }
    cables.forEach(([a, b], i) => {
      const dir = camino.get("c" + i), d = dir ? curva(dir[0], dir[1], ps) : curva(a, b, ps);
      h += `<path class="cable borde" d="${d}"/><path class="cable" stroke="${CABLES[tonos[i]! % CABLES.length]}" d="${d}"/>` + (dir ? `<path class="corre fondo" d="${d}"/><path class="corre" d="${d}"/>` : viva.has(a) ? `<path class="tension" d="${d}"/>` : "")
        + `<path class="toca${quitar === 1 && cab ? " brilla" : ""}" data-cable="${i}" d="${d}" tabindex="0" role="button" aria-label="Cable de ${nomB(a)} a ${nomB(b)}: Enter o Supr para quitarlo"/>`;
    });
    // una sola vez, tras el primer fallo; junto al último cable, en la capa de encima (el LED y los pulsadores lo tapaban)
    $("encima").innerHTML = quitar === 1 && cab && !agotado && cables.length ? `<g class="quitar"><rect x="-86" y="6" width="172" height="19" rx="5"/><text x="0" y="20" text-anchor="middle">Toca un cable para quitarlo</text></g>` : "";
    if (!cables.length && niv === 0 && cab) h += `<path class="guia hueco" d="${curva("P", "A1", ps)}"/>`;
    // reconstruir con innerHTML quita el foco del teclado: se devuelve al borne o cable equivalente
    const foco = (document.activeElement as SVGElement | null)?.dataset, qf = foco?.b ? `[data-b="${foco.b}"]` : foco?.cable ? `[data-cable="${foco.cable}"]` : "";
    $("cond").innerHTML = h;
    const qg = $("encima").querySelector(".quitar"), pc = $("cond").querySelector<SVGPathElement>(`[data-cable="${cables.length - 1}"]`);
    if (qg && pc) { const m = pc.getPointAtLength(pc.getTotalLength() / 2); qg.setAttribute("transform", `translate(${Math.min(246, Math.max(90, m.x))} ${Math.min(305, m.y)})`); }
    $("bornes").innerHTML =["P", "N", ...ks.flatMap((k) => [k + "1", k + "2"])].map((b) => { const [x, y] = POS[b]!;
      return `<g class="borne${sel === b ? " sel" : ""}" data-b="${b}" tabindex="0" role="button" aria-pressed="${sel === b}" aria-label="Borne ${bor(b)}${sel === b ? ", elegido: elige otro borne para unirlos" : ""}"><circle class="hit" cx="${x}" cy="${y}" r="30"/><circle class="b" cx="${x}" cy="${y}" r="8"/><circle cx="${x}" cy="${y}" r="3" fill="#05070f"/>${b === "P" ? `<circle cx="34" cy="144" r="11" fill="none" stroke="#ff5a4e" stroke-width="2"/>` : ""}</g>`; }).join("");
    if (qf && !esc.contains(document.activeElement)) (esc.querySelector<SVGElement>(qf) ?? esc.querySelector<SVGElement>("[data-b]"))?.focus();
    const sit = ciclo.sit, prueba = !!sit && modo === "probar";
    for (const g of esc.querySelectorAll<SVGGElement>(".pul")) { const k = g.dataset.p!, i = ks.indexOf(k); g.classList.toggle("on", ap(k)); g.setAttribute("aria-pressed", String(ap(k))); g.classList.toggle("flujo", camino.has("s" + k)); g.classList.toggle("pide", prueba && sit!.req[i]!); }
    for (const a of esc.querySelectorAll<SVGGElement>(".astro")) a.classList.toggle("pr", ap(a.dataset.c!));
    esc.classList.toggle("abierta", luz);
    $("led").setAttribute("href", luz ? "arte/piezas/led/led_rojo_brillante.png" : "arte/piezas/led/led_rojo_apagado.png");
    $("halo").setAttribute("opacity", luz ? ".35" : "0");
    for (const [i, k] of ks.entries()) { const b = $("cand" + k); b.setAttribute("aria-pressed", String(fijo[k])); b.setAttribute("aria-label", etiquetaCandado(k, fijo[k]!)); b.classList.toggle("toca", prueba && ap(k) !== sit!.req[i]); }
    // el botón de abajo (variante A del boceto v4): al cablear solo «¡YA ESTÁ!» sin reloj (con reloj, los astronautas llegan solos); SALTAR la llegada
    // o la pausa del ✓; probando, en partida CORTAR Y CABLEAR (la orden del caso sube a la franja) y en práctica la orden; VOLVER A CABLEAR tras un fallo
    const salta = modo === "llegada" || modo === "pausa", rel = ciclo.conReloj, corta = puedeCortar();
    // un botón que se oculta o desactiva suelta el foco a <body>: se lleva al primer candado (el siguiente control de la prueba)
    const oculto = modo === "hecho" || modo === "asoma" || (cab && rel) || (agotado && (cab || modo === "fallo")), apagado = corta ? t < cortaDesde : !(cab || salta || modo === "fallo");
    if ((oculto || apagado) && document.activeElement === boton) $("cand" + ks[0]).focus();
    boton.hidden = oculto;
    boton.disabled = apagado;
    boton.className = cab ? "ya" : salta ? "salta" : modo === "fallo" ? "vuelve" : corta ? "corta" : "";
    boton.textContent = cab ? "¡YA ESTÁ!" : modo === "fallo" ? "VOLVER A CABLEAR" : modo === "llegada" ? "LLEGAN… ⏭" : modo === "pausa" ? "✓ ¡BIEN! ⏭" : corta ? "✂ CORTAR Y CABLEAR\n(cuenta como fallo)" : sit ? ordenCaso() : "PROBANDO…";
    const etq = cab ? "¡Ya está! Llamar a los astronautas para probar el circuito"
      : modo === "llegada" ? "Saltar la llegada y empezar la prueba" : modo === "pausa" ? "Saltar la pausa e ir al siguiente caso" : corta ? "Cortar la prueba y volver a cablear: cuenta como un fallo" : "";
    if (etq) boton.setAttribute("aria-label", etq); else boton.removeAttribute("aria-label");
    pintaReloj();
  }
  function pintaSit() {
    const sit = ciclo.sit, modo = ciclo.modo;
    for (const a of esc.querySelectorAll<SVGGElement>(".astro")) a.classList.toggle("ve", modo === "hecho" || !!sit?.req[ks.indexOf(a.dataset.c!)]);
    esc.classList.toggle("probando", !!sit);
    $("tira").classList.toggle("uno", modo === "hecho"); $("ley").hidden = modo !== "hecho"; // 1/0 solo con el cartel de nivel superado
    esc.classList.toggle("humea", !!sit && L.fondo === "capsula" && sit.req.some(Boolean));
    esc.classList.toggle("bien", modo === "pausa" || modo === "hecho"); // caso acertado o prueba completa: celebran
    for (const f of raiz.querySelectorAll<HTMLElement>("#tira .tc")) {
      const m = ciclo.marcas[f.dataset.k!], act = !!sit && clave(sit.req) === f.dataset.k && !m;
      if (!act) f.style.removeProperty("--h");
      f.classList.toggle("act", act); f.classList.toggle("ok", m === "ok"); f.classList.toggle("mal", m === "mal");
      f.querySelector(".mk")!.textContent = m === "ok" ? "✓" : m === "mal" ? "✗" : "";
    }
    // carrusel: la página pasa cuando empieza el 1.er caso de la siguiente (tras la pausa del ✓, PAUSA_MS)
    const casos = 1 << ks.length, pv = paginaVisible(casos, modo, sit?.req, pagElegida);
    if (pv !== pag) {
      pag = pv; $("pista").style.setProperty("--pag", String(pv));
      raiz.querySelectorAll<HTMLElement>("#pista .pag").forEach((g, i) => { g.inert = i !== pv; if (i !== pv) g.setAttribute("aria-hidden", "true"); else g.removeAttribute("aria-hidden"); });
      raiz.querySelectorAll("#tira .pgs i").forEach((d, i) => d.classList.toggle("on", i === pv));
      anunciar(`${textoPagina(casos, pv)}. ${$("anuncia").textContent}`);
    }
    const c = $("cartelf"), f = modo === "fallo" ? ciclo.fallo : null; c.hidden = !f;
    if (f) c.innerHTML = `<b class="tit">¡LA COMPUERTA FALLÓ!</b><div class="txt">${quien(niv, f.req)}, la puerta debía quedar ${f.luz ? "cerrada y se abrió" : "abierta y se quedó cerrada"}.</div><div class="esp"><span>Esperado ${chip(!f.luz)}</span><span>Resultado ${chip(f.luz)}</span></div><div class="vuelve">Al volver a cablear, los cables se quedan${ciclo.conReloj ? " y el reloj de los astronautas empieza otra vez" : ""}. Toca un cable para quitarlo.</div>`;
    const p = $("perd"); p.hidden = !(espacio && perdidos > 0);
    if (perdidos) { p.textContent = `Astronautas perdidos: ${perdidos}`; p.setAttribute("aria-label", `Astronautas perdidos: ${perdidos}`); }
    pinta();
  }
  function pintaReloj() {
    const r = $("llegada"), modo = ciclo.modo, cab = modo === "cablear", dur = ciclo.dur();
    r.hidden = modo === "fallo" || modo === "hecho"; if (r.hidden) return;
    const f = cab && dur ? Math.max(0, ciclo.restante) / dur : 0, s = Math.max(0, Math.ceil(ciclo.restante / 1000));
    r.style.setProperty("--p", String(1 - f));
    r.classList.toggle("sin", cab && !dur);
    r.classList.toggle("ya", cab && !!dur && ciclo.restante <= 3000 && !ciclo.pausado);
    r.classList.toggle("quieta", cab && ciclo.pausado);
    r.classList.toggle("ojo", !!ojo);
    const via = $("llVia"); // la nave es el único cronómetro: progressbar sin aria-live (no se anuncia cada segundo)
    via.setAttribute("aria-valuemax", String(dur ? Math.round(dur / 1000) : 0)); via.setAttribute("aria-valuenow", String(cab && dur ? s : 0));
    via.setAttribute("aria-valuetext", cab && dur ? (ciclo.pausado ? "reloj en pausa" : quedanSegundos(s)) : "los astronautas llegaron");
    const orden = puedeCortar(); $("llTxt").classList.toggle("orden", orden); // con CORTAR abajo, la orden del caso va aquí (y el aviso «abre de más» debajo)
    $("llTxt").textContent = orden ? ordenCaso() + (ojo ? "\n" + ojo : "") : agotado && (cab || modo === "asoma") ?"Se acabó el tiempo del nivel: ya no se puede cablear." : ojo ? ojo : modo === "asoma" ? "Falta completar el circuito: sigue cableando." : !cab ? (modo === "llegada" ? "¡Los astronautas llegaron!" : "Probando el circuito tal como está.")
      : !dur ? "Sin reloj: pulsa ¡YA ESTÁ! cuando el circuito esté listo." : ciclo.pausado ? "Los astronautas esperan unos segundos mientras conectas." : "Los astronautas llegan solos y prueban";
  }
  const relojDicho = () => { const d = ciclo.dur(); anunciar(d ? `Los astronautas llegan solos en ${Math.round(d / 1000)} segundos y prueban el circuito.` : "Sin reloj: pulsa ¡Ya está! cuando el circuito esté listo."); };

  // ---- lo que pasa en cada paso del ciclo
  function eventos(ev: EventoCiclo[]) {
    for (const e of ev) {
      if (e.t === "seg") { if (e.s === 5 || e.s <= 3) anunciar(`${e.s} segundo${e.s > 1 ? "s" : ""}.`); if (e.s <= 3) sonar("tic3"); }
      else if (e.t === "asoma") { // no es un intento: ni árbitro, ni pista, ni fallo, ni perdidos; el borne elegido y el arrastre siguen
        esc.classList.add("asoma"); sonar("clic");
        const otra = ciclo.conReloj ? " El reloj de los astronautas vuelve a empezar." : ""; // sin reloj no hay nada que reiniciar
        const falta = faltaCompuerta(niv, cables);
        const que = e.antes ? "Probaste el circuito, pero está incompleto." : "Los astronautas se asomaron, pero el circuito está incompleto.";
        mesa.cartel("FALTA COMPLETAR EL CIRCUITO", `${falta}${otra}`, "info"); faltaVisible = true;
        anunciar(`${que} ${falta} Sigue cableando.${otra}`);
      } else if (e.t === "vuelve") { esc.classList.remove("asoma"); relojDicho(); } // el cartel de falta sigue hasta leerse (va sobre la franja de llegada: no tapa la placa ni el botón)
      else if (e.t === "llegan") {
        arrastre = null; sel = null; $("temp").setAttribute("d", "");
        if (quitar === 1) quitar = 2;
        mesa.quitarFallo(); mesa.quitarAviso?.(); faltaVisible = false; mesa.cerrarPistas?.(); esc.classList.add("entran"); sonar("listo");
        anunciar(e.antes ? "Llamaste a los astronautas. Empieza la prueba ya." : "Los astronautas llegaron. Se prueba el circuito tal como está.");
        luego(() => esc.classList.remove("entran"), LLEGADA_MS);
      } else if (e.t === "caso") { // tras ¡YA ESTÁ! el 1.er caso llega en el mismo paso: se dice todo junto (aria-live solo lee el último texto)
        cortaDesde = t + 700; if (puedeCortar()) luego(pinta, 701); // un doble toque en «¡BIEN! ⏭» no corta el caso que empieza
        sonar("paso"); const r = ciclo.sit!.req, pre = ev[0]?.t === "llegan" ? $("anuncia").textContent + " " : "";
        anunciar(`${pre}Caso ${ciclo.hechas + 1} de ${ciclo.total}: ${quien(niv, r, false)}. La puerta debe quedar ${debeAbrir(niv, r) ? "abierta" : "cerrada"}.`); }
      else if (e.t === "acierto") { sonar("correcto"); anunciar("¡Bien! La puerta hizo lo que dice la regla."); }
      else if (e.t === "fallo") falla();
      else if (e.t === "gana") { sonar("correcto"); anunciar(`¡Compuerta lista! Los ${ciclo.total} casos se cumplen.`); }
    }
    // «seg» y «pausa» solo mueven el reloj (la pausa la dice aria-valuetext, sin pisar la confirmación del borne o el cable)
    if (ev.some((e) => e.t !== "seg" && e.t !== "pausa")) pintaSit(); else if (ev.length) pintaReloj();
  }
  /** 1.º la explicación (cartel, ficha roja); 0,7 s después la alarma y, en ESCLUSA si se abrió, la caja y el astronauta salen al espacio. */
  function falla() {
    const f = ciclo.fallo!, vuela = f.luz && espacio, sale = ks.filter((_, i) => f.req[i]), lanza = vuela && !quieto ? Math.max(1, sale.length) : 0;
    // salen despedidos los que pulsaban (sin pulsar nada, el primero, que estaba junto a la puerta)
    for (const a of esc.querySelectorAll<SVGGElement>(".astro")) a.classList.toggle("sale", !!lanza && (sale.length ? sale.includes(a.dataset.c!) : a.dataset.c === ks[0]));
    sonar("rechazo"); mesa.pistaNueva();
    anunciar(`La compuerta falló. ${quien(niv, f.req)}, la puerta debía quedar ${f.luz ? "cerrada y se abrió" : "abierta y se quedó cerrada"}.`);
    luego(() => { esc.classList.add(f.luz ? "alarma" : "choca"); if (vuela) esc.classList.add("succion");
      if (lanza) { esc.classList.add("lanza"); perdidos += lanza; if (!mudo) sonarArchivo(GRITO); pintaSit(); } }, 700);
    luego(() => { esc.classList.remove("lanza"); if (lanza) esc.classList.add("llega"); }, 2100); // llega el astronauta de reemplazo
    luego(() => { esc.classList.remove("alarma", "choca", "succion", "llega"); if (vuela) { esc.classList.add("cajanueva"); luego(() => esc.classList.remove("cajanueva"), 600); } }, 3000);
    if (lanza && (perdidos === lanza || Math.random() < 0.4)) luego(vara, 3200); // a veces el perdido pasa flotando por la ventana
  }
  let varaHasta = 0;
  function vara() {
    esc.querySelectorAll<SVGImageElement>(".vara image.sp").forEach((im) => { im.dataset.l = ks[Math.floor(Math.random() * ks.length)]!; });
    esc.classList.remove("varado"); void esc.getBoundingClientRect(); esc.classList.add("varado"); varaHasta = t + 6500;
  }
  /** Toque en la escena tras un fallo: la comedia salta a su final (mismos perdidos, sin grito); el cartel del resultado no cambia. */
  let mudo = false;
  function acabaComedia() {
    if (!timers.length && !varaHasta) return;
    mudo = true;
    while (timers.length) { timers.sort((a, b) => a.en - b.en); timers.shift()!.f(); } // los luego() anidados entran en el mismo bucle
    mudo = false; varaHasta = 0; esc.classList.remove("varado");
    anunciar("Animación saltada. El resultado sigue en el cartel.");
    pintaSit();
  }
  function volver() {
    if (ciclo.modo !== "fallo") return;
    acabaComedia(); // la comedia pendiente cuenta sus perdidos igual que con un toque: no depende de la rapidez del clic
    aCablear();
  }
  /** Vuelta a cablear (tras un fallo o si el árbitro no da por buena la prueba completa): escena limpia, candados sueltos, reloj de nuevo. */
  function aCablear() {
    ciclo.volver();
    timers = []; varaHasta = 0; esc.classList.remove(...CLASES_VOLVER);
    for (const a of esc.querySelectorAll(".astro.sale")) a.classList.remove("sale");
    for (const k of ks) fijo[k] = false; // candados sueltos: la puerta en vivo se recalcula sin nada pulsado
    perdidos = 0; // intento nuevo: sin «Perdidos ×N» del anterior
    if (!quitar) quitar = 1;
    relojDicho(); pintaSit();
  }
  // estado y fotograma de cada astronauta según la escena (con movimiento reducido, un fotograma fijo)
  function sprites(ahora: number) {
    const c = esc.classList;
    for (const im of esc.querySelectorAll<SVGImageElement>("image.sp")) {
      const k = im.dataset.k, st: EstadoAstro = k === "cuad" ? "walk" : k === "vara" ? "float" : c.contains("lanza") ? "out" : c.contains("llega") ? "fall"
        : c.contains("alarma") || c.contains("choca") ? "scared" : c.contains("bien") ? "celebrate" : im.closest(".astro")?.classList.contains("pr") ? "press" : "idle";
      const s = ESTADOS[st];
      if (im.dataset.s !== st) { im.dataset.s = st; im.dataset.t = String(ahora); }
      let i = quieto ? s.rm : Math.floor((ahora - +im.dataset.t!) * s.fps / 1000);
      i = s.once ? Math.min(i, s.fr.length - 1) : i % s.fr.length;
      const fr = s.fr[i]!, lift = quieto || st === "fall" ? 0 : fr.lift ?? 0, u = fotograma(COL[im.dataset.l!]!, st, i);
      if (im.getAttribute("href") !== u) im.setAttribute("href", u);
      im.setAttribute("y", String(+im.dataset.y! - lift * 3)); im.setAttribute("x", String(-22.5 + (quieto ? 0 : fr.shx ?? 0) * 3));
      im.nextElementSibling?.setAttribute("y", String(-43 - lift * 3)); // la letra sube con el salto
    }
  }

  // ---- gestos: arrastrar (o tocar y tocar) entre bornes; mantener pulsadores con varios dedos
  const nomB = (b: string) => (b === "P" ? "+ de la pila" : b === "N" ? "la resistencia" : b), bor = (b: string) => (b === "N" ? "de la resistencia" : nomB(b));
  const punto = (ev: PointerEvent) => { const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(esc.getScreenCTM()!.inverse()); return [p.x, p.y] as const; };
  const bornes = ["P", "N", ...ks.flatMap((k) => [k + "1", k + "2"])], cerca = (x: number, y: number) => borneCerca(bornes, POS, x, y);
  // el cartel «Falta completar» dice qué piezas no tienen cable: al cambiar los cables queda viejo y se quita
  const cartelViejo = () => { if (faltaVisible) { faltaVisible = false; mesa.quitarAviso?.(); } };
  const conecta = (a: string, b: string) => { const ok = conectar(cables, a, b); if (ok) { cartelViejo(); const libre = CABLES.findIndex((_, c) => !tonos.includes(c)); tonos.push(libre < 0 ? tonos.length : libre); sonar("cable"); ciclo.toca([a, b].sort().join("-")); } return ok; };
  const quita = (i: number) => { cartelViejo(); cables.splice(i, 1); tonos.splice(i, 1); sel = null; if (quitar === 1) quitar = 2; sonar("clic"); pinta(); };
  const tocaBorne = (b: string, voz = false) => { const r = tocarBorne(sel, b); sel = r.sel;
    if (r.une) { const ok = conecta(...r.une); if (voz) anunciar(ok ? `Cable puesto de ${nomB(r.une[0])} a ${nomB(r.une[1])}.` : "No se pudo unir."); }
    else if (voz) anunciar(sel ? `Borne ${bor(sel)} elegido. Elige otro borne para unirlos.` : "Borne soltado.");
    pinta(); };
  esc.addEventListener("pointerdown", (ev) => {
    const tg = (ev.target as Element).closest<SVGElement>("[data-p],[data-b],[data-cable]");
    if (tg) ev.preventDefault();
    if (tg?.dataset.p) { toques[tg.dataset.p]!.add(ev.pointerId); tg.setPointerCapture?.(ev.pointerId); sonar("clic"); pinta(); return; }
    if (ciclo.modo === "fallo") return acabaComedia();
    if (agotado || !cableable(ciclo.modo)) return;
    // borne cercano, o el cable más cercano al dedo, o un borne algo más lejos (queToca); tocar y tocar se resuelve al soltar
    const q = queToca(cables, ps, ...punto(ev));
    if (!q) { if (sel) { sel = null; pinta(); } return; } // toque en vacío: suelta el borne elegido
    ev.preventDefault();
    if ("cable" in q) return quita(q.cable);
    const b = q.borne;
    arrastre = { b, id: ev.pointerId }; esc.setPointerCapture?.(ev.pointerId);
  });
  esc.addEventListener("pointermove", (ev) => {
    if (!arrastre || ev.pointerId !== arrastre.id) return;
    const [x, y] = punto(ev), [ax, ay] = POS[arrastre.b]!;
    $("temp").setAttribute("d", `M${ax} ${ay}L${x} ${y}`);
  });
  const suelta = (ev: PointerEvent) => {
    let cambio = false;
    for (const k in toques) cambio = toques[k]!.delete(ev.pointerId) || cambio;
    if (arrastre && ev.pointerId === arrastre.id) {
      const b = ev.type === "pointerup" ? cerca(...punto(ev)) : null;
      if (b && b !== arrastre.b) { conecta(arrastre.b, b); sel = null; } else if (b === arrastre.b) tocaBorne(b);
      arrastre = null; $("temp").setAttribute("d", ""); cambio = true;
    }
    if (cambio) pinta();
  };
  for (const tp of ["pointerup", "pointercancel", "lostpointercapture"] as const) esc.addEventListener(tp, suelta);
  esc.addEventListener("keydown", (ev) => {
    const d = (ev.target as SVGElement).dataset ?? {}, tecla = ev.key === " " || ev.key === "Enter";
    if (!tecla && !(d.cable && (ev.key === "Delete" || ev.key === "Backspace"))) return;
    ev.preventDefault();
    if (d.p) { if (!toques[d.p]!.has("tecla")) { toques[d.p]!.add("tecla"); pinta(); } return; }
    if (agotado || !cableable(ciclo.modo) || ev.repeat) return;
    if (d.cable) { quita(+d.cable); anunciar("Cable quitado."); esc.querySelector<SVGElement>("[data-b]")?.focus(); return; }
    if (d.b) { tocaBorne(d.b, true); esc.querySelector<SVGElement>(`[data-b="${d.b}"]`)?.focus(); }
  });
  esc.addEventListener("keyup", (ev) => { const k = (ev.target as SVGElement).dataset?.p; if (k) { toques[k]!.delete("tecla"); pinta(); } });
  // el keyup llega a otro elemento si el foco se va con Espacio pulsado (Tab, clic, otra ventana): al perder el foco se suelta
  esc.addEventListener("focusout", (ev) => { const k = (ev.target as SVGElement).dataset?.p; if (k && toques[k]!.delete("tecla")) pinta(); });
  // CABINA: al cablear, tocar la tira (o sus puntos) pasa a la otra página de casos; en la prueba la página la marca el caso
  const pgs = raiz.querySelector<HTMLElement>("#pgs");
  if (pgs) {
    const pasaPagina = () => { const m = ciclo.modo; if (m === "cablear" || m === "asoma" || m === "llegada") { pagElegida = pag ? 0 : 1; pintaSit(); } };
    $("tira").addEventListener("click", pasaPagina);
    pgs.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pasaPagina(); } });
  }
  for (const k of ks) $("cand" + k).onclick =() => { fijo[k] = !fijo[k]; sonar(fijo[k] ? "elegir" : "clic"); pinta(); };
  /** CORTAR Y CABLEAR: un fallo (si el circuito falla algún caso, se manda la jugada y el árbitro la castiga igual que un fallo; si es correcto,
   *  se anota como fallo visto «x:cortar»). Una sola vez: el modo pasa a cablear y el botón se oculta. */
  function cortar() {
    if (!puedeCortar() || t < cortaDesde) return;
    const mal = ciclo.corta(); if (mal === null) return;
    if (mal) mesa.pistaNueva(); else mesa.fallo("cortar");
    sonar("rechazo"); aCablear();
    mesa.cartel("PRUEBA CORTADA", `Cuenta como un fallo. Los cables se quedan y el reloj de los astronautas empieza otra vez.`, "info");
    anunciar("Prueba cortada: cuenta como un fallo. Los cables se quedan; sigue cableando.");
  }
  boton.onclick = () => { if (ciclo.modo === "fallo") volver(); else if (puedeCortar()) cortar(); else eventos(ciclo.modo === "cablear" ? ciclo.ya() : ciclo.salta()); };
  // el ajuste del reloj solo cambia en APRENDER antes de jugar; reinicia() lee dur() en cada intento
  pintaSit(); relojDicho();
  // nivel nuevo: el reto anterior se borró con el foco dentro; se lleva al borne + (por donde empieza el cableado)
  if (!document.activeElement || document.activeElement === document.body) esc.querySelector<SVGElement>("[data-b]")?.focus({ preventScroll: true });

  return {
    cuadro(dt, ahora) {
      t += dt * 1000;
      const ya = timers.filter((x) => x.en <= t); timers = timers.filter((x) => x.en > t); ya.forEach((x) => x.f());
      if (varaHasta && t >= varaHasta) { varaHasta = 0; esc.classList.remove("varado"); }
      // sin tiempo de nivel, el reloj de los astronautas no sigue (no saldría «Falta completar» ni una prueba que no da tiempo a acabar)
      const antes = ciclo.restante, ev = agotado && cableable(ciclo.modo) ? [] : ciclo.avanza(dt * 1000, ks.map(ap), !!arrastre, !!sel);
      eventos(ev);
      // sin tiempo de nivel, la prueba en curso no espera la llegada ni la pausa del ✓ (como SALTAR): así le alcanza el margen del árbitro
      if (agotado && (ciclo.modo === "llegada" || ciclo.modo === "pausa")) eventos(ciclo.salta());
      if (ciclo.modo === "cablear" && ciclo.restante !== antes) pintaReloj();
      const act = raiz.querySelector<HTMLElement>("#tira .tc.act"); if (act && ciclo.sit) act.style.setProperty("--h", String(Math.min(1, ciclo.sit.hold / HOLD_MS)));
      sprites(ahora);
    },
    veredicto(v, jugada) {
      // el fallo de un caso ya se mostró al probar; un veredicto de otra jugada (un fallo anterior que llega tarde) no toca la victoria
      // (un «reject» del árbitro —fin de partida, zona ya reparada— no llega aquí: pantalla.ts lo muestra como aviso; aquí solo llegan veredictos)
      if (v === "correcto" || ciclo.modo !== "hecho" || !veredictoAlDia(jugada, cables)) return;
      aCablear();
      mesa.cartel("¡LA COMPUERTA FALLÓ!", "El árbitro no la dio por buena. Revisa los cables.");
    },
    agotado() {
      if (!agotado) { agotado = true; arrastre = null; sel = null; $("temp").setAttribute("d", ""); pintaSit(); }
      return ciclo.modo === "llegada" || ciclo.modo === "probar" || ciclo.modo === "pausa";
    },
    pista: (n) => L.pistas[Math.min(n, L.pistas.length) - 1]!,
    diagnostico: () => ciclo.fallo && diagnostico(niv, ciclo.fallo.req, ciclo.fallo.luz, (ciclo.veces[clave(ciclo.fallo.req)] ?? 0) > 1),
    margen: niv >= 2 ? PRUEBA_CABINA_MS : PRUEBA_COMPUERTA_MS, // el mismo margen oculto del árbitro: para la cuenta atrás tras el 0
    nombre: L.nom, meta: L.meta, sub: L.sub,
    logro: () => ({ titulo: ["¡EN SERIE! · Y", "¡EN PARALELO! · O", "¡SERIE Y PARALELO! · (A o B) y C"][niv] ?? "¡COMPUERTA LISTA!", texto: L.logro }), // el logro nombra la idea del nivel
  };
}
