/**
 * Mecánica «compuerta», modo Novato (boceto propuestas/BOCETO-COMPUERTA-v3.html): cables entre bornes (arrastrar o tocar y tocar) y
 * pulsadores que se mantienen con los dedos o con el candado. Sin botón PROBAR: un reloj por nivel (accesibilidad.ts: normal, más tiempo
 * o sin reloj; normal 11/14/20 s según el nivel) trae a los astronautas y el circuito se prueba tal como esté; sin reloj, «¡YA ESTÁ!» los llama. En partida (bot o 1v1),
 * durante la prueba, «CORTAR Y CABLEAR» vuelve a cablear con los cables puestos y cuenta como fallo (variante A, BOCETO-COMPUERTA-v4.html).
 * El mismo botón salta la espera tras un acierto, y un toque en la escena acaba la comedia de un fallo (nunca cambia un resultado).
 * Si al llegar no hay camino de + a la resistencia ni pulsando todo, no es un intento: se asoman, avisan y el reloj vuelve a empezar.
 * La prueba recorre los 2^k casos a mano (nada se pulsa solo). La física y los textos están en el motor (engine/ejercicios/compuerta.ts);
 * se manda la jugada al árbitro en el primer caso que falla o al acertarlos todos, y el árbitro la recalcula.
 * Grito: «Cartoon Scream 1» de tonsil5, CC0 (freesound.org/s/416840); public/sonidos/grito.mp3.
 */
import { RAMPAS } from "../paleta";
import { analizarCompuerta, cerradosCompuerta, debeAbrir, jugadaCompuerta, NIV_COMPUERTA, type EjercicioVisto } from "../../../spike/src/engine/ejercicios";
import type { ZonaView } from "../../../spike/src/protocol";
import { PRUEBA_CABINA_MS, PRUEBA_COMPUERTA_MS } from "../../../spike/src/arbiter/arbiter";
import { cargarArchivo, sonar, sonarArchivo } from "../audio";
import { duracionReloj, quedanSegundos } from "../accesibilidad";
import type { EstadoAstro } from "./astronautas";
import { avisoCompuerta, IDEA, lista, porQue, quien } from "./compuertaAviso";
import { casosDePagina, paginas, paginaVisible, POR_PAGINA, textoPagina } from "./compuertaTira";
import { sinDatos, sufijoCompuerta } from "./compuertaDatos";
import { bornePx, cablePx, fondoPx, guiaPx, haloPx, rejilla, tapaPx } from "./compuertaPx";
import { quieto, REINTENTAR, type Mesa, type Vista } from "./dibujo";
import { entorno, esclusa, trasComedia, type DatosEsclusa } from "./entornos";
import { manoEn, manoSvg, primeraVez } from "./resultado";
import "./compuerta.css";

type Compuerta = Extract<EjercicioVisto, { tipo: "compuerta" }>;
type Cable = [string, string];

export const COL: Record<string, string> = { A: "#6cc8ff", B: "#e78bd0", C: "#6fd39a", E: "#ff5a4e" }, CABLES = ["#ff5a4e", "#ffcf3d", "#4ec96f", "#4aa3ff", "#c07cff", "#ff9b3d"];
/** Cables que caben en la placa (el motor acepta hasta 12). */
export const TOPE_CABLES = 8;
/** Bornes, en unidades de la placa (viewBox VISTA = 0 146 336 190: a 360×640 son ~1 px por unidad). P = + de 5 V, N = entrada de la resistencia de 220 Ω.
 *  Entre un borne y su pulsador hay 52-54 unidades: con las zonas táctiles (borne r 26, pulsador ±26) quedan ≥ 44 px cada una y sin solaparse. */
export const VISTA = "0 146 336 190";
/** Con la sala encima de la placa. */
export const POS: Record<string, [number, number]> = { P: [34, 170], N: [312, 170], A1: [86, 190], A2: [194, 190], B1: [86, 276], B2: [194, 276], C1: [258, 180], C2: [258, 288] };
export const CEN: Record<string, [number, number, number]> = { A: [140, 190, 0], B: [140, 276, 0], C: [258, 234, 1] }; // 1 = pulsador vertical
/** Zona táctil del pulsador en Novato: ±26 hacia sus bornes y ±30 a lo ancho (el borne más cercano está a 52-54). */
export const EJE_PUL = 26, PERP_PUL = 30;
/** Mantener justo los pulsadores pedidos; pausa tras un acierto; entrada de la cuadrilla; vistazo con el circuito sin cerrar. */
/** Cables de la solución de cada nivel (ESCLUSA, ALARMA, CABINA): con menos, al llegar a su hora solo se asoman (test/compuerta.test.ts). */
export const CABLES_NIVEL = [3, 4, 5] as const;
export const HOLD_MS = 900, PAUSA_MS = 800, LLEGADA_MS = 1400, ASOMA_MS = 1600;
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
/** Pista tras un fallo, en tres pasos y corta (3 líneas del globo): qué pasó, por qué está mal (la idea del nivel: en serie hacen falta
 *  los dos; en paralelo basta uno) y qué hacer. Escalonada para no regalar la respuesta: la 1.ª vez manda seguir la corriente; si el MISMO
 *  caso vuelve a fallar (`repetido`), dice qué camino sobra o falta (nunca qué bornes unir). */
export function diagnostico(nivel: number, req: boolean[], luz: boolean, repetido = false): string {
  const p = pulsDe(nivel), si = p.filter((_, i) => req[i]), por = (l: string[]) => l.map((k) => "por " + k);
  const que = `${quien(nivel, req)}, ${luz ? "se abrió y no debía" : "no abrió y debía abrir"}. ${porQue(nivel, req, luz)}`;
  if (!repetido) return `${que}. Sigue la corriente: ${luz ? "¿por dónde se cuela?" : "¿dónde se corta?"}`;
  if (luz) { // se abrió y no debía: ¿qué pulsador se saltó la corriente? (en CABINA: C si estaba pulsado; si no, los pilotos)
    const salta = nivel === 2 ? (req[2] ? ["C"] : ["A", "B"]) : p.filter((_, i) => !req[i]);
    return `${que}: sobra el camino que no pasa ${por(salta).join(" ni ")}.`;
  }
  const cerr = cerradosCompuerta(nivel, req); // por dónde puede ir: lo pulsado y, en CABINA, C (NC) sin pulsar
  const falta = nivel === 1 && si.length === 2 ? "por A o por B" : nivel === 2 && cerr.length === 3 ? "por C y por A o por B" : `que pase ${por(cerr).join(" y ")}`;
  return `${que}: falta un camino ${falta}.`;
}
/** Estado del botón de abajo durante la prueba: qué pulsar y qué debe hacer la puerta («PULSA A Y B → ABIERTA»).
 *  Vocabulario fijo: el pulsador está pulsado/suelto; la puerta, abierta/cerrada. Con `pulsados` (los de ahora), avisa «(suelta A)»
 *  si el caso pide soltar alguno que sigue pulsado (p. ej. con el candado puesto). */
export function textoCaso(nivel: number, req: boolean[], pulsados: boolean[] = []): string {
  const p = pulsDe(nivel), pide = p.filter((_, i) => req[i]), sobra = p.filter((_, i) => pulsados[i] && !req[i]);
  return (pide.length ? "PULSA " + lista(pide, " Y ") + (sobra.length ? ` (suelta ${lista(sobra)})` : "") : "SUELTA TODO") + " → " + (debeAbrir(nivel, req) ? "ABIERTA" : "CERRADA");
}
/** Segunda línea del caso (prueba del 15-dic: «PULSA B» no dejaba claro que cada toque alterna pulsado/suelto): qué botón ya está pulsado y
 *  cómo se suelta. null si no hay nada pulsado o ya está todo como pide el caso. */
export function estadoBotones(nivel: number, req: boolean[], pulsados: boolean[]): string | null {
  const p = pulsDe(nivel), sobra = p.filter((_, i) => pulsados[i] && !req[i]), ya = p.filter((_, i) => pulsados[i] && req[i]), varios = (l: string[]) => l.length > 1;
  if (sobra.length) return `${lista(sobra)} ${varios(sobra) ? "siguen pulsados: tócalos y se sueltan" : "sigue pulsado: tócalo y se suelta"}.`; // ≤ 37 caracteres con uno: una línea a 360 px
  if (ya.length && p.some((_, i) => !pulsados[i] && req[i])) return `${lista(ya)} ya ${varios(ya) ? "están pulsados: no los toques" : "está pulsado: no lo toques"}.`;
  return null;
}
export { avisoDeMas } from "./compuertaAviso";
/** aria-label del candado: «Pulsar A» suelto, «Soltar A» pulsado. */
export const etiquetaCandado = (k: string, pulsado: boolean) => (pulsado ? "Soltar " : "Pulsar ") + k;
/** ¿El veredicto es de la jugada de ahora? Uno de un intento anterior (llega tarde) se ignora. */
export const veredictoAlDia = (jugada: string, cables: readonly (readonly [string, string])[]) => sinDatos(jugada) === jugadaCompuerta(cables);
/** Lo que VOLVER A CABLEAR quita de la escena (también «entran»: volver antes de LLEGADA_MS dejaba la cuadrilla a la vista). */
export const CLASES_VOLVER = ["asoma", "alarma", "choca"] as const;
/** ¿Conduce el circuito con todos los contactos cerrados (NA pulsados, NC sueltos)? Si no, está incompleto: ni la mejor combinación abre. */
/** Leyenda de la tira en 1/0 (cartel de nivel superado): el último dígito de cada ficha, en negrita, es la salida (≤ 50 caracteres). */
/** Cómo se prueba (prueba de aprendizaje del 15-dic: el estudiante no sabía que el mismo botón se suelta con otro toque): va en la franja al llegar y entre casos. */
export const AYUDA_PRUEBA = "Cada toque en un botón lo pulsa o lo suelta: deja pulsados solo los que pide el caso.";
export const LEYENDA = "1 pulsado, 0 suelto · salida: 1 abierta, 0 cerrada";
export const completo = (nivel: number, cables: readonly (readonly [string, string])[]) => analizarCompuerta(cables, pulsDe(nivel)).luz;
/** Qué falta en un circuito incompleto (frase corta: va en la pista y en el cartel). No nombra pulsadores sin cable (uno en paralelo no hace falta): dice hasta qué pulsadores llega
 *  cada lado (con todos pulsados), sin decir qué unir (en ALARMA y CABINA unirlos en serie estaría mal); o, si + o la resistencia no tienen cable, eso. */
export function faltaCompuerta(nivel: number, cables: readonly (readonly [string, string])[]): string {
  const ks = pulsDe(nivel), y = (l: string[]) => l.join(", ").replace(/, ([^,]*)$/, " y $1");
  const llega = (d: string, h: string) => { const v = analizarCompuerta(cables, ks, d, h).viva; return ks.filter((k) => v.has(k + "1") || v.has(k + "2")); };
  const sin = ["P", "N"].filter((k) => !cables.some((c) => c.includes(k))).map((k) => (k === "P" ? "+" : "la resistencia"));
  const dP = llega("P", "N"), dN = llega("N", "P");
  if (sin.length) return `${y(sin)[0]!.toUpperCase()}${y(sin).slice(1)} no tiene${sin.length > 1 ? "n" : ""} cable.`;
  return dP.length && dN.length ? `Desde + llegas hasta ${y(dP)} y desde la resistencia, hasta ${y(dN)}.` : "La corriente aún no llega de + a la resistencia.";
}

/** Pista mientras se cablea, en tres pasos: qué falta, por qué (la idea del nivel) y qué hacer ahora (null = nada que decir:
 *  el circuito ya cierra y tiene los cables del nivel). Con menos cables que la solución más corta, un circuito que cierra no cumple la regla. */
export function pistaCables(nivel: number, cables: readonly (readonly [string, string])[]): string | null {
  const n = CABLES_NIVEL[nivel]!, k = cables.length, falta = !completo(nivel, cables);
  if (!falta && k >= n) return null;
  return `${falta ? faltaCompuerta(nivel, cables) : "Con tan pocos cables no se cumple la regla."} ${IDEA[nivel]}`; // sin «Tienes k de n cables»: el número de cables es parte de la solución (prueba del 15-dic)
}
/** Botón que cambia al tocarlo y no al soltarlo: con dos dedos a la vez el navegador no da «click» (multitáctil). El click queda para
 *  el teclado y los lectores de pantalla (detail 0). */
export function alTocar(b: Pick<HTMLElement, "onpointerdown" | "onclick">, f: () => void): void {
  b.onpointerdown = (ev) => { if (!ev.button) f(); };
  b.onclick = (ev) => { if (!ev.detail) f(); };
}
/** Botón con castigo (CORTAR, PROBAR con multa): responde al SOLTAR dentro del botón, también al segundo dedo (sin «click»), y deslizar
 *  fuera lo cancela. El click queda para el teclado (detail 0): nunca responde dos veces. */
export function alSoltar(b: Pick<HTMLButtonElement, "onpointerdown" | "onpointerup" | "onclick" | "disabled" | "getBoundingClientRect">, f: () => void): void {
  let id = -1;
  b.onpointerdown = (ev) => { if (!ev.button) id = ev.pointerId; };
  b.onpointerup = (ev) => { if (ev.pointerId !== id) return; id = -1; const r = b.getBoundingClientRect();
    if (!b.disabled && ev.clientX >= r.left && ev.clientX <= r.right && ev.clientY >= r.top && ev.clientY <= r.bottom) f(); };
  b.onclick = (ev) => { if (!ev.detail) f(); };
}
/** PROBAR en dos toques (boceto BOCETO-BORNES-PLACA-Q2, problema 3 B; Técnico y Maestro): el 1.er toque solo lo arma ARMA_MS (amarillo,
 *  ARMADO y una barrita que se vacía); otro toque en ese tiempo lanza `f`. Un toque desviado (Q2 queda a 18 px) ya no cuesta 15 s.
 *  Devuelve si está armado, para que el repintado no le quite el texto. */
export const ARMA_MS = 2000, ARMADO = "¿PROBAR?\nTOCA OTRA VEZ";
type BotonArma = Parameters<typeof alSoltar>[0] & Pick<HTMLButtonElement, "classList" | "textContent">;
export function probarEnDos(b: BotonArma, f: () => void, ahora = () => performance.now()): () => boolean {
  let hasta = -Infinity, t: ReturnType<typeof setTimeout> | undefined;
  const arma = (on: boolean) => { clearTimeout(t); hasta = on ? ahora() + ARMA_MS : -Infinity; b.classList.toggle("arma", on); if (on) b.textContent = ARMADO; else if (b.textContent === ARMADO) b.textContent = "PROBAR"; };
  alSoltar(b, () => {
    if (ahora() < hasta) { arma(false); return f(); }
    arma(true); t = setTimeout(() => arma(false), ARMA_MS);
  });
  return () => ahora() < hasta;
}
/** Radio mínimo (px reales) del toque de un borne: 44 px de diámetro (boceto BOCETO-BORNES-PLACA-Q2, regla A). Entre dos bornes ya gana el más cercano (borneCerca). */
export const BORNE_PX = 22;
/** Pulsador bajo el dedo: caja de ±`eje` hacia sus bornes y ±`perp` a lo ancho (el círculo táctil quedaba tapado por los de sus bornes y
 *  solo respondía una franja de ~20 px). `cen` = [x, y, 1 si es vertical]. También lo usan Técnico y Maestro. */
export function pulsadorEn(cen: Record<string, readonly number[]>, ks: readonly string[], x: number, y: number, eje = 34, perp = 38): string | null {
  return ks.find((k) => { const [cx, cy, v] = cen[k]!; return Math.abs(x - cx!) <= (v ? perp : eje) && Math.abs(y - cy!) <= (v ? eje : perp); }) ?? null;
}
/** Qué toca el dedo: el borne más cercano si está a ≤ `rB` (o más cerca que cualquier cable); si no, el cable más cercano a ≤ `rC`
 *  (por distancia a su curva; `curvas[i]` = puntos de control con los extremos); si no, un borne a ≤ 30. */
export function queTocaEn(bornes: readonly string[], pos: Record<string, readonly number[]>, curvas: readonly (readonly (readonly number[])[])[], x: number, y: number, rB: number, rC: number): { borne: string } | { cable: number } | null {
  const b = borneCerca(bornes, pos, x, y), dB = b ? Math.hypot(pos[b]![0]! - x, pos[b]![1]! - y) : Infinity;
  let mejor = -1, dC = rC;
  curvas.forEach((pts, i) => { for (let t = 0; t <= 1.0001; t += 0.025) { const [px, py] = bez(pts as number[][], t) as [number, number]; const d = Math.hypot(px - x, py - y); if (d <= dC) { dC = d; mejor = i; } } });
  // junto a un cable corto el borne cede sitio (un tercio del cable): entre bornes a ~30 px no quedaba dónde tocarlo
  // y un borne ajeno al cable solo gana a ≤ 14 (lo que se ve del borne): en CABINA, A2→resistencia pasa rozando C1 y su centro debe quitarlo
  const c = curvas[mejor], e = c && b ? [c[0]!, c.at(-1)!] : [], suyo = e.some((p) => p[0] === pos[b!]![0] && p[1] === pos[b!]![1]);
  const r = !c ? rB : suyo ? Math.min(rB, Math.hypot(e[0]![0]! - e[1]![0]!, e[0]![1]! - e[1]![1]!) / 3) : Math.min(rB, 14);
  return b && (mejor < 0 || dB <= Math.max(r, dC)) ? { borne: b } : mejor >= 0 ? { cable: mejor } : null;
}
export type Modo = "cablear" | "asoma" | "llegada" | "probar" | "pausa" | "fallo" | "hecho";
/** ¿Se puede cablear (poner/quitar cables, elegir bornes)? También mientras se asoman: el cartel dice «sigue cableando». */
export const cableable = (m: Modo) => m === "cablear" || m === "asoma";
export type EventoCiclo = { t: "seg"; s: number } | { t: "asoma"; antes: boolean } | { t: "vuelve" } | { t: "llegan"; antes: boolean } | { t: "caso" } | { t: "acierto" } | { t: "fallo" } | { t: "gana" };
export interface Circuito {
  /** ¿Se abre la puerta con estos pulsadores (en el orden del nivel) y los cables de ahora? */
  luz(req: boolean[]): boolean;
  /** Manda la jugada al árbitro (solo al fallar un caso o al acertarlos todos). */
  enviar(): void;
  /** Cables puestos ahora (sin ella, no se cuentan). */
  cables?(): number;
}
/**
 * Ciclo de un intento, sin DOM: reloj → llegada → casos a mano → fallo (se manda) o victoria (se manda).
 * `dur()` = ms del reloj o null sin reloj (solo el botón «¡YA ESTÁ!»). El reloj sigue mientras se cablea (poner, quitar, arrastrar, elegir bornes);
 * solo lo paran desde fuera las pausas de leer (taller.ts no llama a `avanza` con TABLA o SALIR abiertas; la pista no lo para).
 */
export class Ciclo {
  modo: Modo = "cablear"; restante = Infinity;
  cola: boolean[][] = []; sit: { req: boolean[]; hold: number } | null = null;
  hechas = 0; total = 0; marcas: Record<string, "ok" | "mal"> = {}; fallo: { req: boolean[]; luz: boolean } | null = null;
  /** Veces que el circuito quedó incompleto al llegar (modo asoma) en este nivel; viaja al docente con la jugada. */
  asomos = 0;
  /** Fallos de cada caso (por `clave`) en este nivel: el diagnóstico solo concreta el camino si el mismo caso vuelve a fallar. */
  veces: Record<string, number> = {};
  private espera = 0;
  constructor(readonly nivel: number, private c: Circuito, readonly dur: () => number | null, private rnd = Math.random) { this.reinicia(); }
  /** Reloj desde el principio (otro intento o cambio de modo de accesibilidad). */
  reinicia() { this.restante = this.dur() ?? Infinity; }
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
  avanza(dt: number, pulsados: boolean[]): EventoCiclo[] {
    const ev: EventoCiclo[] = [];
    if (this.modo === "cablear") {
      if (!this.conReloj) return ev;
      const antes = Math.ceil(this.restante / 1000); this.restante -= dt;
      const s = Math.ceil(this.restante / 1000);
      if (s !== antes && s > 0) ev.push({ t: "seg", s });
      if (this.restante <= 0) ev.push(this.llegan(false));
    } else if (this.modo === "asoma") {
      if ((this.espera -= dt) <= 0) { this.modo = "cablear"; this.reinicia(); ev.push({ t: "vuelve" }); }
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
    // a su hora y con menos cables de los que lleva el nivel, tampoco es un intento aunque ya cierre: solo cuenta cables, no dice si está bien
    const pocos = !antes && (this.c.cables?.() ?? Infinity) < CABLES_NIVEL[this.nivel]!;
    // «completo» = con todos los contactos cerrados (un NC, sin pulsar)
    if (pocos || !this.c.luz(pulsDe(this.nivel).map((k) => !NIV_COMPUERTA[this.nivel]!.nc.includes(k)))) { this.modo = "asoma"; this.espera = ASOMA_MS; this.asomos++; return { t: "asoma", antes }; }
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
/** Aro en el borne al que se uniría el cable que se arrastra (el dedo lo tapa). pinta() rehace los bornes y lo quita. También Técnico y Maestro. */
export function marcaDestino(esc: Element, b: string | null, origen: string): void {
  for (const g of esc.querySelectorAll(".borne")) g.classList.toggle("dest", !!b && b !== origen && (g as SVGElement).dataset.b === b);
}
/** Tocar y soltar en el borne b: con otro borne elegido los une (nunca consigo mismo); si no, elige b o lo suelta. También lo usa el Técnico. */
export const tocarBorne = (sel: string | null, b: string): { sel: string | null; une?: [string, string] } =>
  sel && sel !== b ? { sel: null, une: [sel, b] } : { sel: sel === b ? null : b };

/** Doble toque en un borne (boceto BOCETO-COMPUERTA-PANTALLA-BAJA, arreglo 3): aro rojo que se cierra y rótulo «SOLTADO» sobre el borne.
 *  No cambia la regla (tocarBorne): solo se ve. También Técnico y Maestro. */
export function senalSoltado(esc: Element, [x, y]: readonly number[]): void {
  esc.querySelector(".soltado")?.remove();
  const izq = x! > 240; // junto al borde derecho el rótulo va a la izquierda
  esc.insertAdjacentHTML("beforeend", `<g class="soltado" transform="translate(${x} ${y})"><circle r="24"/><rect x="${izq ? -92 : 28}" y="-10" width="64" height="20"/><text x="${izq ? -60 : 60}" y="4" text-anchor="middle">SOLTADO</text></g>`);
  const g = esc.lastElementChild!; setTimeout(() => g.remove(), 700);
}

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
  const c = rutaCable(m + n + ps, POS[m]!, POS[n]!, [...[...ps].map((k) => { const [x, y] = CEN[k]!; return [x - 28, y - 28, x + 28, y + 28]; }), ...otros], 152);
  return a === m ? c : [...c].reverse();
}
/**
 * Qué toca el dedo en (x, y) de la placa: el cable más cercano a ≤ 26 (por distancia al trazo, no el último dibujado: en CABINA tocar
 * A2→C1 quitaba B2→C1 y los cortos quedaban tapados por los círculos de los bornes), salvo que un borne (≤ 30) esté a ≤ 26 o más cerca
 * que ese cable (auditoría táctil del 15-dic: con 12, un dedo a 9 px del borne quitaba su cable). Los pulsadores se resuelven antes (pulsadorEn).
 */
export function queToca(cables: readonly (readonly [string, string])[], ps: string, x: number, y: number): { borne: string } | { cable: number } | null {
  return queTocaEn(["P", "N", ...[...ps].flatMap((k) => [k + "1", k + "2"])], POS, cables.map(([a, c]) => [POS[a]!, ...ruta(a, c, ps), POS[c]!]), x, y, 26, 26);
}
const PUNTOS = new Map<string, number[][]>();
/** El cable a→b en cuadrados de la rejilla pixel (en caché): la misma curva de `ruta`, muestreada cada unidad. */
function puntos(a: string, b: string, ps: string) {
  const k = a + ">" + b + ps;
  if (!PUNTOS.has(k)) { const q = [POS[a]!, ...ruta(a, b, ps), POS[b]!], n = Math.ceil(q.slice(1).reduce((s, p, i) => s + Math.hypot(p[0]! - q[i]![0]!, p[1]! - q[i]![1]!), 0));
    PUNTOS.set(k, rejilla(Array.from({ length: n + 1 }, (_, i) => bez(q, i / n)))); }
  return PUNTOS.get(k)!;
}
const curva = (a: string, b: string, ps: string) => { const c = ruta(a, b, ps); return `M${POS[a]!.join(" ")}${c.length > 1 ? "C" : "Q"}${c.flat().join(" ")} ${POS[b]!.join(" ")}`; };
export const tramo = (d: string, est: string) => `<path class="cond" d="${d}"/>` + (est ? `<path class="${est}" d="${d}"/>` : "");
export function estrellas(n: number, w: number, h: number, ox: number, oy: number) { let s = ""; for (let i = 0; i < n; i++) { const x = ox + (i * 53) % w, y = oy + (i * 37) % h, t = i % 3 ? 1 : 2; s += `<rect x="${x}" y="${y}" width="${t}" height="${t}" fill="#fff"/><rect x="${x + 80}" y="${y}" width="${t}" height="${t}" fill="#fff"/>`; } return s; }
/** Tramo de la placa Novato: debajo de la corriente, un borde oscuro para que el punteado blanco se lea sobre cables amarillos y verdes. */
const tramoN = (d: string, est: string) => `<path class="cond borde" d="${d}"/><path class="cond" d="${d}"/>` + (est === "corre" ? `<path class="corre fondo" d="${d}"/>` : "") + (est ? `<path class="${est}" d="${d}"/>` : "");
/** Lo que cambia sobre la placa: los 4 LED del power bank (se encienden con corriente, #esc.abierta), la tapa de cada pulsador, cables y bornes. */
function placa(ps: string, nc: string) {
  const pul = [...ps].map((k) => { const [cx, cy] = CEN[k]!;
    return `<g class="pul" data-p="${k}" tabindex="0" role="button" aria-pressed="false" aria-label="Pulsador ${k}${nc.includes(k) ? ", normalmente cerrado" : ""}: mantenlo pulsado">
      <circle class="hit" cx="${cx}" cy="${cy}" r="${EJE_PUL}"/><rect class="pide" x="${cx - 28}" y="${cy - 28}" width="56" height="56"/><rect class="foco" x="${cx - 28}" y="${cy - 28}" width="56" height="56"/>
      <rect class="anillo" x="${cx - 20}" y="${cy - 20}" width="40" height="40"/>
      <image class="tapa" href="${tapaPx(k, COL[k]!)}" x="${cx - 17}" y="${cy - 17}" width="34" height="34"/>${nc.includes(k) ? `<text class="nc" x="${cx + 29}" y="${cy + 4}" text-anchor="middle">NC</text>` : ""}</g>`; }).join("");
  return `<g class="pl" role="img" aria-label="Power bank USB de 5 voltios: + arriba, − abajo">${[0, 1, 2, 3].map((i) => `<rect class="lq${i === 3 ? " pa" : ""}" x="${18 + i * 8}" y="216" width="6" height="8"/>`).join("")}</g>
  <g id="halo" opacity="0">${haloPx(312, 258, 16)}</g>
  <g id="cond"></g>
  <image href="arte/piezas/resistencia/resistencia_220.png" x="294" y="192" width="36" height="28" transform="rotate(90 312 206)"/>
  <image id="led" href="arte/piezas/led/led_rojo_apagado.png" x="295" y="241" width="34" height="34"/>
  ${pul}
  <path id="temp" class="guia" d=""/>
  <g id="bornes"></g>
  <g id="encima"></g>
  <g id="mano"></g>`;
}
/** Sprites pixel 12×12 pintados a 24 px (2×, sin suavizado; boceto propuestas/BOCETO-COMPUERTA-v4.html, variante A).
 *  X color, h brillo, o ojo de la llave, s sombra, . vacío. El candado se distingue por la forma: cerrado macizo y centrado; abierto hueco y con el arco corrido. */
const REJILLA = {
  cerrado: ["....XXXX....", "...XXXXXX...", "..XX....XX..", "..XX....XX..", "..XX....XX..", ".hhhhhhhhhh.", ".XXXXXXXXXX.", ".XXXXooXXXX.", ".XXXooooXXX.", ".XXXXooXXXX.", ".XXXXooXXXX.", ".XXXXXXXXXX."],
  abierto: [".......XXXX.", "......XXXXXX", "......XX..XX", "......XX..XX", "......XX....", "hhhhhhhhhh..", "X........X..", "X...XX...X..", "X...XX...X..", "X...XX...X..", "X........X..", "XXXXXXXXXX.."],
  dedo: ["....Xs......", "....Xs......", "....Xs......", "....Xs......", "....Xs.Xs...", "....Xs.Xs.Xs", "XX..XXXXXXXX", "XXX.XXXXXXXX", ".XXXXXXXXXXX", "..XXXXXXXXXs", "...XXXXXXXs.", "...sssssss.."],
  // en vez de emojis (la fuente pixel no los trae): nave y puerta del reloj de llegada, ✓ y ✗ de las fichas, saltar y tijera del botón
  nave: ["............", "....cccc....", "...chccc....", "..cchccccc..", ".XXXXXXXXXX.", "XhhhhhhhhhhX", "XlXXlXXlXXlX", ".XXXXXXXXXX.", "..ss....ss..", ".s........s.", "............", "............"],
  puerta: ["..XXXXXXXX..", "..XhdddddX..", "..XhdddddX..", "..XhdddddX..", "..XhdddddX..", "..XhddkddX..", "..XhddkddX..", "..XhdddddX..", "..XhdddddX..", "..XhdddddX..", "..XhdddddX..", "..XXXXXXXX.."],
  ok: ["............", "..........XX", ".........XXX", "........XXX.", ".......XXX..", "XX....XXX...", "XXX..XXX....", ".XXXXXX.....", "..XXXX......", "...XX.......", "............", "............"],
  mal: ["............", ".XX......XX.", ".XXX....XXX.", "..XXX..XXX..", "...XXXXXX...", "....XXXX....", "....XXXX....", "...XXXXXX...", "..XXX..XXX..", ".XXX....XXX.", ".XX......XX.", "............"],
  salta: ["............", "X....X....XX", "XX...XX...XX", "XXX..XXX..XX", "XXXX.XXXX.XX", "XXXXXXXXXXXX", "XXXXXXXXXXXX", "XXXX.XXXX.XX", "XXX..XXX..XX", "XX...XX...XX", "X....X....XX", "............"],
  tijera: [".XX.......X.", "X..X.....XX.", "X..X....XX..", ".XXXX..XX...", "....XXXX....", ".....XX.....", "....XXXX....", ".XXXX..XX...", "X..X....XX..", "X..X.....XX.", ".XX.......X.", "............"],
};
const PALETA: Record<keyof typeof REJILLA, Record<string, string>> = { cerrado: { X: "#ff7a66", h: "#ffb0a3", o: "#14182b" }, abierto: { X: "#6fd39a", h: "#c4f5da" }, dedo: { X: "currentColor", s: "currentColor" },
  nave: { X: "#8a93b8", h: "#d8dee9", c: "#6cc8ff", l: RAMPAS.ui.luz, s: "#ff9b3d" }, puerta: { X: "#d8dee9", d: "#8a5a2b", h: "#b47a45", k: RAMPAS.ui.luz },
  ok: { X: "currentColor" }, mal: { X: "currentColor" }, salta: { X: "currentColor" }, tijera: { X: "currentColor" } };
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
  const ej = z.reto as Compuerta, niv = ej.nivel, L = NIV_COMPUERTA[niv]!, ps: string = L.p, ks = [...ps];
  raiz.innerHTML = `<section class="cp cpn" data-comedia><div class="sr" id="anuncia" role="status" aria-live="polite"></div>
    <div class="cartelf" id="cartelf" hidden></div>
    <div class="llegada" id="llegada"><div class="info"><div class="txt" id="llTxt"></div><div class="via" id="llVia" role="progressbar" aria-label="Tiempo para que lleguen los astronautas" aria-valuemin="0"><i class="nave3" aria-hidden="true">${pixel("nave")}</i><i class="puerta" aria-hidden="true">${pixel("puerta")}</i></div></div></div>
    <div class="escwrap"><svg class="escena" id="esc" viewBox="${VISTA}" preserveAspectRatio="xMidYMax meet" aria-label="Compuerta y placa"><image id="mesa" href="${fondoPx([...ps].map((k) => CEN[k]!))}" x="0" y="146" width="336" height="190"/>${placa(ps, L.nc)}</svg><b class="perd" id="perd" role="img" hidden></b></div>
    <div class="tira" id="tira">${tira(niv)}</div><div class="ley" id="ley" aria-hidden="true" hidden>${LEYENDA}</div>
    <div class="fila">${ks.map((k) => `<button class="cand" id="cand${k}" style="--c:${COL[k]}" aria-pressed="false" aria-label="${etiquetaCandado(k, false)}">${pixel("dedo", "dedo")}${k}</button>`).join("")}<button id="probar"></button></div></section>`;
  const $ = <T extends Element = HTMLElement>(id: string) => raiz.querySelector(`#${id}`) as T, esc = $<SVGSVGElement>("esc"), boton = $<HTMLButtonElement>("probar");
  raiz.oncontextmenu = (ev) => ev.preventDefault(); // pulsación larga: sin menú de imagen ni de texto

  let cables: Cable[] = [], sel: string | null = null, arrastre: { b: string; id: number } | null = null, quitar = 0, perdidos = 0, t = 0, ojo: string | null = null, pag = 0, pagElegida = 0, agotado = false, faltaVisible = false, pocos = false;
  const tonos: number[] = []; // color de cada cable (paralelo a `cables`): no cambia al quitar otro
  // el ajuste se lee una vez por nivel: si cambiara a mitad (otra pestaña con el mismo almacenamiento), el reloj y los carteles no se contradicen
  const dur = duracionReloj(niv);
  const ciclo = new Ciclo(niv, { luz: (req) => analizarCompuerta(cables, cerradosCompuerta(niv, req)).luz, cables: () => cables.length, enviar: () => mesa.probar(jugadaCompuerta(cables) + sufijoCompuerta(ciclo.fallo, ciclo.asomos)) }, () => dur);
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
  // primera vez, en el primer nivel que toque: la mano enseña un gesto cada vez (0 = unir dos puntos, 1 = probar un pulsador, 2 = ya está) y, en la prueba,
  // a mantener lo que pide el caso: uno (en la placa) o dos a la vez (botones de abajo, que se quedan pulsados)
  // comedia de un fallo en curso, quién sale despedido y cuándo pasó cada cosa (ms; 0 = no)
  let comedia = false, anulaComedia = () => {}, volando: string[] = [], falloEn = 0, cruza = 0, llega = 0;
  const primera = niv < 2 && primeraVez("cs-mano-compuerta"), probado = new Set<number>(); // niv 0 y 1: cualquiera de los dos puede ser el primero (sorteoEjercicios.ts)
  let guia = primera ? 0 : 2, manoPuesta = "", manoCand = "", quitaCand = () => {};
  void cargarArchivo(GRITO); // el audio ya está desbloqueado (se llega por el menú): así el grito no espera a la descarga

  function pinta() {
    const { camino, viva, luz } = analizarCompuerta(cables, cerradosCompuerta(niv, ks.map(ap))), modo = ciclo.modo, cab = modo === "cablear";
    // aviso «abre de más / no abre» solo con los pulsadores del caso en curso: solo informa (ni intento, ni envío); se dice una vez por cambio
    const aviso = modo === "probar" ? avisoCompuerta(niv, cables, pulsados(), ciclo.sit?.req) : null;
    if (aviso !== ojo) { ojo = aviso; if (ojo) anunciar(ojo); }
    let h = tramoN("M34 180V170", luz ? "corre" : "tension") + tramoN("M312 170V188", luz ? "corre" : "") + tramoN("M312 224V241", luz ? "corre" : "") + tramoN("M312 275V322H34V312", luz ? "corre" : "");
    for (const k of ks) {
      const [cx, cy, v] = CEN[k]!, s = camino.get("s" + k), r = s && s[0] === k + "2";
      const e1 = v ? `${cx} ${cy - 24}` : `${cx - 24} ${cy}`, e2 = v ? `${cx} ${cy + 24}` : `${cx + 24} ${cy}`, p1 = POS[k + "1"]!.join(" "), p2 = POS[k + "2"]!.join(" ");
      const est = (b: string) => (s ? "corre" : viva.has(b) ? "tension" : "");
      h += tramoN(r ? `M${e1}L${p1}` : `M${p1}L${e1}`, est(k + "1")) + tramoN(r ? `M${p2}L${e2}` : `M${e2}L${p2}`, est(k + "2"));
    }
    cables.forEach(([a, b], i) => {
      const dir = camino.get("c" + i), [o, f] = dir ?? [a, b]; // la corriente corre de `o` a `f`
      h += cablePx(puntos(o, f, ps), CABLES[tonos[i]! % CABLES.length]!, dir ? "corre" : viva.has(a) ? "tension" : "", quitar === 1 && cab)
        + `<path class="toca" data-cable="${i}" d="${curva(o, f, ps)}" tabindex="0" role="button" aria-label="Cable de ${nomB(a)} a ${nomB(b)}: Enter o Supr para quitarlo"/>`;
    });
    // una sola vez, tras el primer fallo; junto al último cable, en la capa de encima (el LED y los pulsadores lo tapaban)
    $("encima").innerHTML = quitar === 1 && cab && !agotado && cables.length ? `<g class="quitar"><rect x="-86" y="6" width="172" height="20"/><text x="0" y="20" text-anchor="middle">Toca un cable para quitarlo</text></g>` : "";
    if (!cables.length && niv < 2 && cab) h += `<path class="guia hueco" d="${guiaPx(puntos("P", "A1", ps))}"/>`;
    // reconstruir con innerHTML quita el foco del teclado: se devuelve al borne o cable equivalente
    const foco = (document.activeElement as SVGElement | null)?.dataset, qf = foco?.b ? `[data-b="${foco.b}"]` : foco?.cable ? `[data-cable="${foco.cable}"]` : "";
    $("cond").innerHTML = h;
    const qg = $("encima").querySelector(".quitar"), pc = $("cond").querySelector<SVGPathElement>(`[data-cable="${cables.length - 1}"]`);
    if (qg && pc) { const m = pc.getPointAtLength(pc.getTotalLength() / 2);
      // el globo se mide: con la letra monoespaciada el texto pasaba de los 172 fijos y se salía por la derecha
      const w = Math.max(172, qg.querySelector("text")!.getComputedTextLength() + 16), r = qg.querySelector("rect")!; r.setAttribute("x", String(-w / 2)); r.setAttribute("width", String(w));
      qg.setAttribute("transform", `translate(${Math.min(334 - w / 2, Math.max(2 + w / 2, m.x))} ${Math.min(305, m.y)})`); }
    $("bornes").innerHTML =["P", "N", ...ks.flatMap((k) => [k + "1", k + "2"])].map((b) => { const [x, y] = POS[b]!;
      return `<g class="borne${sel === b ? " sel" : ""}" data-b="${b}" tabindex="0" role="button" aria-pressed="${sel === b}" aria-label="Borne ${bor(b)}${sel === b ? ", elegido: elige otro borne para unirlos" : ""}"><circle class="hit" cx="${x}" cy="${y}" r="30"/><image class="b" href="${bornePx(sel === b, b === "P")}" x="${x - 13}" y="${y - 13}" width="26" height="26"/></g>`; }).join("");
    if (qf && !esc.contains(document.activeElement)) (esc.querySelector<SVGElement>(qf) ?? esc.querySelector<SVGElement>("[data-b]"))?.focus();
    const sit = ciclo.sit, prueba = !!sit && modo === "probar";
    for (const g of esc.querySelectorAll<SVGGElement>(".pul")) { const k = g.dataset.p!, i = ks.indexOf(k); g.classList.toggle("on", ap(k)); g.setAttribute("aria-pressed", String(ap(k))); g.classList.toggle("flujo", camino.has("s" + k)); g.classList.toggle("pide", prueba && sit!.req[i]!); }
    esc.classList.toggle("abierta", luz);
    $("led").setAttribute("href", luz ? "arte/piezas/led/led_rojo_brillante.png" : "arte/piezas/led/led_rojo_apagado.png");
    $("halo").setAttribute("opacity", luz ? "1" : "0");
    for (const [i, k] of ks.entries()) { const b = $("cand" + k); b.setAttribute("aria-pressed", String(fijo[k])); b.setAttribute("aria-label", etiquetaCandado(k, fijo[k]!)); b.classList.toggle("toca", prueba && ap(k) !== sit!.req[i]); }
    // el botón de abajo (variante A del boceto v4): al cablear solo «¡YA ESTÁ!» sin reloj (con reloj, los astronautas llegan solos); SALTAR la llegada
    // o la pausa del ✓; probando, en partida CORTAR Y CABLEAR (la orden del caso sube a la franja) y en práctica la orden; INTENTAR DE NUEVO (volver a cablear) tras un fallo
    const salta = modo === "llegada" || modo === "pausa", rel = ciclo.conReloj, corta = puedeCortar();
    // un botón que se oculta o desactiva suelta el foco a <body>: se lleva al primer candado (el siguiente control de la prueba)
    const oculto = modo === "hecho" || modo === "asoma" || (cab && rel) || (agotado && (cab || modo === "fallo")) || (modo === "fallo" && comedia), apagado = corta ? t < cortaDesde : !(cab || salta || modo === "fallo");
    if ((oculto || apagado) && document.activeElement === boton) $("cand" + ks[0]).focus();
    boton.hidden = oculto;
    boton.disabled = apagado;
    boton.className = cab ? "ya" : salta ? "salta" : modo === "fallo" ? "vuelve" : corta ? "corta" : "";
    const ico = (n: "ok" | "salta" | "tijera") => pixel(n, "ico"), rotulo = cab ? "¡YA ESTÁ!" : modo === "fallo" ? REINTENTAR : modo === "llegada" ? `LLEGAN… ${ico("salta")}` : modo === "pausa" ? `${ico("ok")} ¡BIEN! ${ico("salta")}` : corta ? `${ico("tijera")} CORTAR Y CABLEAR\n(cuenta como fallo)` : sit ? ordenCaso() : "PROBANDO…";
    if (boton.dataset.r !== rotulo) { boton.dataset.r = rotulo; boton.innerHTML = rotulo; } // iconos pixel en vez de ⏭ ✓ ✂ (todo el texto es del juego)
    const etq = cab ? "¡Ya está! Llamar a los astronautas para probar el circuito"
      : modo === "llegada" ? "Saltar la llegada y empezar la prueba" : modo === "pausa" ? "Saltar la pausa e ir al siguiente caso" : corta ? "Cortar la prueba y volver a cablear: cuenta como un fallo" : "";
    if (etq) boton.setAttribute("aria-label", etq); else boton.removeAttribute("aria-label");
    if (guia === 0 && cables.length) guia = 1; else if (guia === 1 && pulsados().length) guia = 2;
    // de + a A1 sigue la guía punteada que ya sale sin cables (no enseña nada nuevo); luego, un toque en el pulsador A
    const mantiene = (k: string) => manoSvg([CEN[k]![0], CEN[k]![1] + 22], CEN[k]!);
    let mano = !cab || agotado || guia > 1 ? "" : guia === 0 ? manoSvg(POS.P!, POS.A1!) : mantiene("A"), cand = "";
    if (primera && prueba && !agotado) {
      const n = sit!.req.filter(Boolean).length, falta = ks.find((k, i) => sit!.req[i] && !ap(k));
      if (n && ks.every((k, i) => ap(k) === sit!.req[i])) probado.add(n > 1 ? 2 : 1);
      else if (falta && !probado.has(n > 1 ? 2 : 1)) { if (n > 1) cand = falta; else mano = mantiene(falta); }
    }
    if (cand !== manoCand) { quitaCand(); manoCand = cand; quitaCand = cand ? manoEn($<HTMLElement>("cand" + cand)) : () => {}; }
    if (mano !== manoPuesta) $("mano").innerHTML = manoPuesta = mano; // solo al cambiar: reescribirla reiniciaría su animación
    // sin ningún cable los botones de prueba aún no sirven: apagados, pero se pueden tocar
    for (const b of [...ks.map((k) => $("cand" + k)), boton]) b.classList.toggle("atenuado", guia === 0 && cab);
    pintaReloj();
  }
  function pintaSit() {
    const sit = ciclo.sit, modo = ciclo.modo;
    esc.classList.toggle("probando", !!sit);
    $("tira").classList.toggle("uno", modo === "hecho"); $("ley").hidden = modo !== "hecho"; // 1/0 solo con el cartel de nivel superado
    esc.classList.toggle("humea", !!sit && L.fondo === "capsula" && sit.req.some(Boolean));
    esc.classList.toggle("bien", modo === "pausa" || modo === "hecho"); // caso acertado o prueba completa: celebran
    for (const f of raiz.querySelectorAll<HTMLElement>("#tira .tc")) {
      const m = ciclo.marcas[f.dataset.k!], act = !!sit && clave(sit.req) === f.dataset.k && !m;
      if (!act) f.style.removeProperty("--h");
      f.classList.toggle("act", act); f.classList.toggle("ok", m === "ok"); f.classList.toggle("mal", m === "mal");
      f.querySelector(".mk")!.innerHTML = m ? pixel(m) : "";
    }
    // carrusel: la página pasa cuando empieza el 1.er caso de la siguiente (tras la pausa del ✓, PAUSA_MS)
    const casos = 1 << ks.length, pv = paginaVisible(casos, modo, sit?.req, pagElegida);
    if (pv !== pag) {
      pag = pv; $("pista").style.setProperty("--pag", String(pv));
      raiz.querySelectorAll<HTMLElement>("#pista .pag").forEach((g, i) => { g.inert = i !== pv; if (i !== pv) g.setAttribute("aria-hidden", "true"); else g.removeAttribute("aria-hidden"); });
      raiz.querySelectorAll("#tira .pgs i").forEach((d, i) => d.classList.toggle("on", i === pv));
      anunciar(`${textoPagina(casos, pv)}. ${$("anuncia").textContent}`);
    }
    const c = $("cartelf"), f = modo === "fallo" ? ciclo.fallo : null; c.hidden = !f || comedia; // primero la comedia; luego el cartel
    if (f) c.innerHTML = `<b class="tit">¡LA COMPUERTA FALLÓ!</b><div class="txt">${quien(niv, f.req)}, la puerta debía quedar ${f.luz ? "cerrada y se abrió" : "abierta y se quedó cerrada"}. ${porQue(niv, f.req, f.luz)}.</div><div class="esp"><span>Esperado ${chip(!f.luz)}</span><span>Resultado ${chip(f.luz)}</span></div><div class="vuelve">Al intentar de nuevo, los cables se quedan${ciclo.conReloj ? " y el reloj de los astronautas empieza otra vez" : ""}. Toca un cable para quitarlo.</div>`;
    const p = $("perd"); p.hidden = !perdidos || comedia; // en la comedia taparía el rótulo de la puerta
    if (perdidos) { p.textContent = `Astronautas perdidos: ${perdidos}`; p.setAttribute("aria-label", `Astronautas perdidos: ${perdidos}`); }
    pinta();
  }
  function pintaReloj() {
    const r = $("llegada"), modo = ciclo.modo, cab = modo === "cablear", dur = ciclo.dur();
    r.hidden = modo === "fallo" || modo === "hecho"; if (r.hidden) return;
    const f = cab && dur ? Math.max(0, ciclo.restante) / dur : 0, s = Math.max(0, Math.ceil(ciclo.restante / 1000));
    r.style.setProperty("--p", String(1 - f));
    r.classList.toggle("sin", cab && !dur);
    r.classList.toggle("ya", cab && !!dur && ciclo.restante <= 3000);
    r.classList.toggle("ojo", !!ojo);
    const via = $("llVia"); // la nave es el único cronómetro: progressbar sin aria-live (no se anuncia cada segundo)
    via.setAttribute("aria-valuemax", String(dur ? Math.round(dur / 1000) : 0)); via.setAttribute("aria-valuenow", String(cab && dur ? s : 0));
    via.setAttribute("aria-valuetext", cab && dur ? quedanSegundos(s) : "los astronautas llegaron");
    const orden = puedeCortar(); $("llTxt").classList.toggle("orden", orden); // con CORTAR abajo, la orden del caso va aquí (y el aviso «abre de más» debajo, sin su porqué: en 54 px caben 3 líneas)
    if (orden) $("llTxt").textContent = ordenCaso() + (ojo ? "\n" + ojo : "");
    else $("llTxt").textContent = agotado && (cab || modo === "asoma") ? "El cliente se fue enojado: ya no se puede cablear." : ojo ? ojo : modo === "asoma" ? (pocos ? "Faltan cables: sigue cableando." : "Falta completar el circuito: sigue cableando.") : !cab ? (modo === "llegada" ? "¡Los astronautas llegaron!" : "Probando el circuito tal como está.")
      : !dur ? "Sin reloj: pulsa ¡YA ESTÁ! cuando el circuito esté listo." : "Los astronautas llegan solos y prueban";
  }
  const relojDicho = () => { const d = ciclo.dur(); anunciar(d ? `Los astronautas llegan solos en ${Math.round(d / 1000)} segundos y prueban el circuito.` : "Sin reloj: pulsa ¡Ya está! cuando el circuito esté listo."); };

  // ---- lo que pasa en cada paso del ciclo
  function eventos(ev: EventoCiclo[]) {
    for (const e of ev) {
      if (e.t === "seg") { if (e.s === 5 || e.s <= 3) anunciar(`${e.s} segundo${e.s > 1 ? "s" : ""}.`); if (e.s <= 3) sonar("tic3"); }
      else if (e.t === "asoma") { // no es un intento: ni árbitro, ni pista, ni fallo, ni perdidos; el borne elegido y el arrastre siguen
        esc.classList.add("asoma"); sonar("clic");
        const otra = ciclo.conReloj && !agotado ? " El reloj de los astronautas vuelve a empezar." : ""; // sin reloj (o sin tiempo de nivel) no hay nada que reiniciar
        pocos = completo(niv, cables); // cierra, pero con menos cables de los del nivel: cartel corto que no tape el reloj de la nave
        const falta = pocos ? `La prueba empieza con ${CABLES_NIVEL[niv]} cables puestos.` : faltaCompuerta(niv, cables);
        const que = pocos ? "Los astronautas se asomaron, pero faltan cables." : e.antes ? "Probaste el circuito, pero está incompleto." : "Los astronautas se asomaron, pero el circuito está incompleto.";
        mesa.cartel(pocos ? "FALTAN CABLES" : "FALTA COMPLETAR EL CIRCUITO", pocos ? falta : `${falta}${otra}`, "info"); faltaVisible = true;
        anunciar(`${que} ${falta} Sigue cableando.${otra}`);
      } else if (e.t === "vuelve") { esc.classList.remove("asoma"); relojDicho(); } // el cartel de falta sigue hasta leerse (va sobre la franja de llegada: no tapa la placa ni el botón)
      else if (e.t === "llegan") {
        arrastre = null; sel = null; $("temp").setAttribute("d", "");
        if (quitar === 1) quitar = 2;
        mesa.quitarFallo(); mesa.quitarAviso?.(); faltaVisible = false; mesa.cerrarPistas?.(); llega = performance.now(); sonar("listo");
        anunciar((e.antes ? "Llamaste a los astronautas. Empieza la prueba ya." : "Los astronautas llegaron. Se prueba el circuito tal como está.") + " " + AYUDA_PRUEBA);
      } else if (e.t === "caso") { // tras ¡YA ESTÁ! el 1.er caso llega en el mismo paso: se dice todo junto (aria-live solo lee el último texto)
        cruza = 0; cortaDesde = t + 700; if (puedeCortar()) luego(pinta, 701); // un doble toque en «¡BIEN! ⏭» no corta el caso que empieza
        sonar("paso"); const r = ciclo.sit!.req, pre = ev[0]?.t === "llegan" ? $("anuncia").textContent + " " : "";
        anunciar(`${pre}Caso ${ciclo.hechas + 1} de ${ciclo.total}: ${quien(niv, r, false)}. La puerta debe quedar ${debeAbrir(niv, r) ? "abierta" : "cerrada"}.`); }
      else if (e.t === "acierto") { sonar("correcto"); anunciar("¡Bien! La puerta hizo lo que dice la regla.");
        if (debeAbrir(niv, ciclo.sit!.req)) cruza = performance.now(); } // abrió bien: pasan al otro cuarto
      else if (e.t === "fallo") falla();
      else if (e.t === "gana") { cruza ||= performance.now(); sonar("correcto"); anunciar(`¡Compuerta lista! Los ${ciclo.total} casos se cumplen.`); }
    }
    // «seg» solo mueve el reloj (sin pisar la confirmación del borne o el cable)
    if (ev.some((e) => e.t !== "seg")) pintaSit(); else if (ev.length) pintaReloj();
  }
  /** 1.º la comedia en la esclusa (si se abrió sin deber, sale despedido quien pulsaba); después, el cartel con el porqué. */
  function falla() {
    const f = ciclo.fallo!, sale = ks.filter((_, i) => f.req[i]);
    // sin pulsar nada, sale el primero, que estaba junto a la puerta
    volando = f.luz ? (sale.length ? sale : [ks[0]!]) : [];
    falloEn = performance.now(); comedia = true; cruza = 0;
    sonar("rechazo"); mesa.pistaNueva();
    anunciar(`La compuerta falló. ${quien(niv, f.req)}, la puerta debía quedar ${f.luz ? "cerrada y se abrió" : "abierta y se quedó cerrada"}.`);
    if (volando.length && !quieto) luego(() => { perdidos += volando.length; if (!mudo) sonarArchivo(GRITO); pintaSit(); }, 700);
    anulaComedia = trasComedia(acabaComedia);
  }
  /** Fin de la comedia (sola, o con un toque: mismos perdidos, sin grito); el resultado no cambia. */
  let mudo = false;
  function acabaComedia() {
    if (!comedia) return;
    anulaComedia(); mudo = timers.length > 0; comedia = false;
    while (timers.length) { timers.sort((a, b) => a.en - b.en); timers.shift()!.f(); }
    mudo = false;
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
    anulaComedia(); comedia = false; timers = []; esc.classList.remove(...CLASES_VOLVER);
    if (volando.length) llega = performance.now(); // llegan los reemplazos
    volando = []; falloEn = cruza = 0;
    for (const k of ks) fijo[k] = false; // candados sueltos: la puerta en vivo se recalcula sin nada pulsado
    perdidos = 0; // intento nuevo: sin «Perdidos ×N» del anterior
    if (!quitar) quitar = 1;
    relojDicho(); pintaSit();
  }
  /** La esclusa (entornos.ts) sobre la placa: lo que hacen la puerta y la tripulación ahora. */
  const nave = entorno(raiz.querySelector("section")!, () => $("mesa").getBoundingClientRect().top);
  function pintaNave() {
    const modo = ciclo.modo, f = modo === "fallo" ? ciclo.fallo : null, c = esc.classList, bien = modo === "pausa" || modo === "hecho";
    const pose = ks.map((k): EstadoAstro => (bien ? "celebrate" : c.contains("asoma") ? "asombro" : ap(k) ? "press" : "idle"));
    nave(esclusa, {
      m: f ? 1 : bien ? 2 : 0, nombre: L.nom, ks: ps, pose,
      abre: f ? (f.luz ? "vacio" : "no") : cruza ? "sala" : c.contains("abierta") ? (debeAbrir(niv, ks.map(ap)) ? "sala" : "vacio") : "no",
      sale: ks.map((k) => volando.includes(k)), humo: L.fondo === "capsula" && !!ciclo.sit?.req.some(Boolean), fallo: falloEn, cruza, llega,
    } satisfies DatosEsclusa);
  }

  // ---- gestos: arrastrar (o tocar y tocar) entre bornes; mantener pulsadores con varios dedos
  const nomB = (b: string) => (b === "P" ? "+ de la pila" : b === "N" ? "la resistencia" : b), bor = (b: string) => (b === "N" ? "de la resistencia" : nomB(b));
  const punto = (ev: PointerEvent) => { const p = new DOMPoint(ev.clientX, ev.clientY).matrixTransform(esc.getScreenCTM()!.inverse()); return [p.x, p.y] as const; };
  const bornes = ["P", "N", ...ks.flatMap((k) => [k + "1", k + "2"])], cerca = (x: number, y: number) => borneCerca(bornes, POS, x, y);
  // el cartel «Falta completar» dice qué piezas no tienen cable: al cambiar los cables queda viejo y se quita
  const cartelViejo = () => { if (faltaVisible) { faltaVisible = false; mesa.quitarAviso?.(); } };
  const conecta = (a: string, b: string) => { const ok = conectar(cables, a, b); if (ok) { cartelViejo(); const libre = CABLES.findIndex((_, c) => !tonos.includes(c)); tonos.push(libre < 0 ? tonos.length : libre); sonar("cable"); } return ok; };
  const quita = (i: number) => { cartelViejo(); cables.splice(i, 1); tonos.splice(i, 1); sel = null; if (quitar === 1) quitar = 2; sonar("clic"); pinta(); };
  const tocaBorne = (b: string, voz = false) => { const r = tocarBorne(sel, b); sel = r.sel;
    if (r.une) { const ok = conecta(...r.une); if (voz) anunciar(ok ? `Cable puesto de ${nomB(r.une[0])} a ${nomB(r.une[1])}.` : "No se pudo unir."); }
    else if (voz) anunciar(sel ? `Borne ${bor(sel)} elegido. Elige otro borne para unirlos.` : "Borne soltado.");
    pinta();
    if (!r.une && !sel) { senalSoltado(esc, POS[b]!); sonar("clic"); } };
  esc.addEventListener("pointerdown", (ev) => {
    const tg = (ev.target as Element).closest<SVGElement>("[data-p],[data-b],[data-cable]");
    if (tg) ev.preventDefault();
    const pt = punto(ev), kp = pulsadorEn(CEN, ks, ...pt, EJE_PUL, PERP_PUL) ?? tg?.dataset.p;
    if (kp) { ev.preventDefault(); toques[kp]!.add(ev.pointerId); esc.querySelector(`[data-p="${kp}"]`)?.setPointerCapture?.(ev.pointerId); sonar("clic"); pinta(); return; }
    if (ciclo.modo === "fallo") return acabaComedia();
    if (agotado || !cableable(ciclo.modo)) return;
    // borne cercano, o el cable más cercano al dedo, o un borne algo más lejos (queToca); tocar y tocar se resuelve al soltar
    const q = queToca(cables, ps, ...pt);
    if (!q) { if (sel) { sel = null; pinta(); } return; } // toque en vacío: suelta el borne elegido
    ev.preventDefault();
    if ("cable" in q) return quita(q.cable);
    const b = q.borne;
    arrastre = { b, id: ev.pointerId }; esc.setPointerCapture?.(ev.pointerId);
  });
  esc.addEventListener("pointermove", (ev) => {
    if (!arrastre || ev.pointerId !== arrastre.id) return;
    const [x, y] = punto(ev), [ax, ay] = POS[arrastre.b]!;
    const n = Math.ceil(Math.hypot(x - ax, y - ay)) || 1;
    $("temp").setAttribute("d", guiaPx(rejilla(Array.from({ length: n + 1 }, (_, i) => [ax + ((x - ax) * i) / n, ay + ((y - ay) * i) / n]))));
    marcaDestino(esc, cerca(x, y), arrastre.b);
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
    $("tira").addEventListener("pointerdown", (ev) => { if (!ev.button) pasaPagina(); }); // al tocar: el segundo dedo no da «click»
    pgs.addEventListener("keydown", (ev) => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); pasaPagina(); } });
  }
  for (const k of ks) alTocar($<HTMLElement>("cand" + k), () => { fijo[k] = !fijo[k]; sonar(fijo[k] ? "elegir" : "clic"); pinta(); });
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
  alSoltar(boton, () => { if (ciclo.modo === "fallo") volver(); else if (puedeCortar()) cortar(); else eventos(ciclo.modo === "cablear" ? ciclo.ya() : ciclo.salta()); });
  // el ajuste del reloj solo cambia en APRENDER antes de jugar; reinicia() lee dur() en cada intento
  pintaSit(); relojDicho();
  // nivel nuevo: el reto anterior se borró con el foco dentro; se lleva al borne + (por donde empieza el cableado)
  if (!document.activeElement || document.activeElement === document.body) esc.querySelector<SVGElement>("[data-b]")?.focus({ preventScroll: true });

  return {
    cuadro(dt) {
      t += dt * 1000;
      const ya = timers.filter((x) => x.en <= t); timers = timers.filter((x) => x.en > t); ya.forEach((x) => x.f());
      // sin tiempo de nivel, el reloj de los astronautas no sigue (no saldría «Falta completar» ni una prueba que no da tiempo a acabar)
      const antes = ciclo.restante, ev = agotado && cableable(ciclo.modo) ? [] : ciclo.avanza(dt * 1000, ks.map(ap));
      eventos(ev);
      // sin tiempo de nivel, la prueba en curso no espera la llegada ni la pausa del ✓ (como SALTAR): así le alcanza el margen del árbitro
      if (agotado && (ciclo.modo === "llegada" || ciclo.modo === "pausa")) eventos(ciclo.salta());
      if (ciclo.modo === "cablear" && ciclo.restante !== antes) pintaReloj();
      const act = raiz.querySelector<HTMLElement>("#tira .tc.act"); if (act && ciclo.sit) act.style.setProperty("--h", String(Math.min(1, ciclo.sit.hold / HOLD_MS)));
      pintaNave();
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
    // el momento: lo que falló en la prueba o, cableando, qué camino falta (con todo pulsado aún no conduce)
    diagnostico: () => (ciclo.fallo ? diagnostico(niv, ciclo.fallo.req, ciclo.fallo.luz, (ciclo.veces[clave(ciclo.fallo.req)] ?? 0) > 1) : !cableable(ciclo.modo) ? null : pistaCables(niv, cables)),
    margen: niv >= 2 ? PRUEBA_CABINA_MS : PRUEBA_COMPUERTA_MS, // el mismo margen oculto del árbitro: para la cuenta atrás tras el 0
    nombre: L.nom, meta: L.meta, sub: L.sub,
    logro: () => ({ titulo: ["¡EN SERIE! · Y", "¡EN PARALELO! · O", "¡SERIE Y PARALELO! · (A o B) y no C"][niv] ?? "¡COMPUERTA LISTA!", texto: L.logro, nota: L.aprende }), // el logro nombra la idea del nivel; con nota, queda hasta tocarlo o el tiempo de leerlo
  };
}
