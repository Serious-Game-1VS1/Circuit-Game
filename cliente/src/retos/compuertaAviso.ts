/**
 * Aviso «abre de más / no abre» de la compuerta Novato durante la prueba: con los pulsadores pulsados ahora, ¿la puerta hace lo que pide
 * la regla? Solo informa: no es un intento, no manda jugada y no dice qué cable poner. Física y regla, las del motor (analizarCompuerta, cerradosCompuerta, debeAbrir).
 */
import { analizarCompuerta, cerradosCompuerta, debeAbrir, NIV_COMPUERTA } from "../../../spike/src/engine/ejercicios";

export const lista = (l: string[], y = " y ") => (l.length > 1 ? l.slice(0, -1).join(", ") + y + l.at(-1) : l[0]!);
/** «Con solo A pulsado» / «Con A y B pulsados» / «Sin pulsar nada» (con = false: «Solo A pulsado»…). Aquí y no en compuerta.ts: sin importación circular. */
export function quien(nivel: number, req: boolean[], con = true): string {
  const s = [...NIV_COMPUERTA[nivel]!.p].filter((_, i) => req[i]);
  if (!s.length) return con ? "Sin pulsar nada" : "Nada pulsado";
  const t = (s.length < req.length ? "solo " : "") + lista(s) + (s.length > 1 ? " pulsados" : " pulsado");
  return con ? "Con " + t : t[0]!.toUpperCase() + t.slice(1);
}

/** La idea de cada nivel como pregunta: de lo que pide la regla a cuántos caminos hacen falta. No nombra la solución (serie o paralelo):
 *  eso lo dice `porQue` solo tras fallar un caso. Textos cortos: la pista entera (qué pasa, por qué, qué hacer) cabe en 3 líneas del globo a 360 px sin desplazarse. */
export const IDEA = [
  "La regla pide A Y B a la vez: ¿un solo camino o dos?",
  "Con un solo pulsador (A o B) ya debe abrir: ¿comparten camino?",
  "Abre un piloto (A o B) con C (NC) suelto: ¿quién comparte camino?",
] as const;
/** La 2.ª de ESCLUSA y ALARMA va según su regla (la del motor confundía): qué comprobar, sin decir cómo unir. CABINA usa las del motor. */
const PISTA2 = [
  "La regla es A Y B. Sigue la corriente pulsando solo A y luego solo B: ¿se cuela alguna vez?",
  "La regla es A O B. Sigue la corriente pulsando solo A y luego solo B: ¿llega las dos veces?",
];
/** Pista n (desde 1) del nivel Novato; pasada la última, se repite. */
export function pistaNovato(nivel: number, n: number): string {
  const p = NIV_COMPUERTA[nivel]!.pistas;
  return (n === 2 && PISTA2[nivel]) || p[Math.min(n, p.length) - 1]!;
}
/** Por qué está mal que la puerta abra (`luz`) o no abra en el caso `req`: la regla (Y/O) y qué hizo la corriente; sin punto final, sin decir qué unir
 *  ni nombrar la solución (serie o paralelo): eso lo dice el logro al superar el nivel (prueba del 15-dic). */
export function porQue(nivel: number, req: readonly boolean[], luz: boolean): string {
  const n = req.filter(Boolean).length;
  if (!luz) return nivel === 1 && n === 1 ? "Con uno debe bastar (A O B) y este solo no puede"
    : nivel === 2 && n === 1 ? "Un piloto (A O B) debe bastar y este no puede" : "Así debe pasar corriente y se corta";
  if (!req.some(Boolean)) return "Así no debe pasar corriente";
  if (nivel === 2) return "La corriente rodeó C (pulsado, debe cortar)";
  return "La corriente esquivó el suelto (regla A Y B)";
}

/** Título de la tarjeta de fallo: «ABRIÓ CON SOLO A» / «NO ABRIÓ CON A Y B» (la tarjeta lo pone en mayúsculas). */
export const tituloFallo = (nivel: number, req: boolean[], luz: boolean) => `${luz ? "Abrió" : "No abrió"} ${quien(nivel, req).replace(/ pulsados?$/, "").replace(/^./, (c) => c.toLowerCase())}`;

/** Texto del aviso con los pulsadores `req` (en el orden del nivel) y la puerta abierta (`luz`) o cerrada: qué pasa y por qué; null si cumple la regla. */
export function avisoDeMas(nivel: number, req: boolean[], luz: boolean): string | null {
  if (luz === debeAbrir(nivel, req)) return null;
  const q = quien(nivel, req);
  return `${luz ? `¡Ojo, abre de más! ${q}, la puerta se abre y no debía.` : `¡Ojo, no abre! ${q}, la puerta sigue cerrada y debía abrir.`} ${porQue(nivel, req, luz)}.`;
}

/** Aviso para estos cables con los pulsadores `pulsados` (letras: "A", "C"…); null si la puerta hace lo que pide la regla
 *  o si `pulsados` no es exactamente el caso en curso `caso` (así no avisa de pasos intermedios ni revela qué otras combinaciones abren). */
export function avisoCompuerta(nivel: number, cables: readonly (readonly [string, string])[], pulsados: readonly string[], caso: readonly boolean[] | null | undefined): string | null {
  const req = [...NIV_COMPUERTA[nivel]!.p].map((k) => pulsados.includes(k));
  if (!caso || req.some((x, i) => x !== caso[i])) return null;
  return avisoDeMas(nivel, req, analizarCompuerta(cables, cerradosCompuerta(nivel, req)).luz);
}
