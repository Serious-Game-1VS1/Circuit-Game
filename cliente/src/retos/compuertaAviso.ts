/**
 * Aviso «abre de más / no abre» de la compuerta Novato durante la prueba: con los pulsadores pulsados ahora, ¿la puerta hace lo que pide
 * la regla? Solo informa: no es un intento, no manda jugada y no dice qué cable poner. Física y regla, las del motor (analizarCompuerta, debeAbrir).
 */
import { analizarCompuerta, debeAbrir, NIV_COMPUERTA } from "../../../spike/src/engine/ejercicios";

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
  "Hacen falta los dos: ¿un solo camino o dos?",
  "Basta uno: ¿un solo camino o uno para cada uno?",
  "Basta un piloto; C, siempre: ¿quién comparte camino?",
] as const;
/** Por qué está mal que la puerta abra (`luz`) o no abra en el caso `req`, con la idea del nivel; sin punto final y sin decir qué unir. */
export function porQue(nivel: number, req: readonly boolean[], luz: boolean): string {
  if (!luz) return ["En serie la corriente cruza A y luego B", "En paralelo basta uno, cada uno con su camino", "Basta un piloto (paralelo) y C (serie)"][nivel]!;
  if (!req.some(Boolean)) return "Así no debe pasar corriente";
  if (nivel === 2) return req[2] ? "Hace falta un piloto, A o B" : "C hace falta siempre (va en serie)";
  return "Hacen falta los dos (van en serie)";
}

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
  return avisoDeMas(nivel, req, analizarCompuerta(cables, pulsados).luz);
}
