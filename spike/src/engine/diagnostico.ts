/**
 * Mecánica «Diagnóstico» (familia `diagnostico`; solo árbitro): un circuito en serie YA armado (batería → 3 o 4 piezas → masa) con UNA avería.
 * El jugador mide (tensión o continuidad en los puntos t1..tn, con `pieza` = "ninguna") y marca la pieza averiada con TestMsg.pieza = "marcar:k".
 * No se arrastra nada. Averías: "abierto" (cualquier pieza cortada), "corto" (una resistencia en corto) y "valor" (una resistencia que vale
 * ×10 o ÷10 lo rotulado). Qué pieza y qué avería viven solo en el árbitro (`muerta`, `averia`, `real`); al cliente le llega el rótulo de cada pieza
 * (`cadena`) y el síntoma visible del LED (`enunciado`).
 *
 * Averías, etapa 2 (26-nov), con `rama`: dos ramas en paralelo. Las piezas 1..rama-1 van en serie arriba (sana, su LED brilla bien) y
 * rama..n abajo, donde está la averiada. El síntoma dice cómo luce cada LED; como la rama de arriba está sana, solo hace falta medir la de abajo.
 */
import { ledLabel, solve, type Part } from "./circuit.js";

export type Averia = "abierto" | "corto" | "valor";
export const AVERIAS: readonly Averia[] = ["abierto", "corto", "valor"];
/** Medidas del multímetro por zona Diagnóstico y pod (cada una cuesta lo normal, 1 s). Con continuidad bastan n-1 ≤ 3 (validar-sorteos lo comprueba). */
export const PRESUPUESTO_MEDIDAS = 3;
export const marcar = (k: number) => `marcar:${k}`;
/** Resistencias que se ponen en el circuito (Ω). */
export const R_DIAGNOSTICO = [100, 220, 470, 1000] as const;

export interface ZonaDiag { volts: number; cadena: readonly string[]; muerta?: number; averia?: Averia; real?: number; /** Etapa 2: primera pieza de la rama de abajo (1..n). */ rama?: number }
/** Piezas (índices desde 1) de cada rama: [arriba, abajo]; sin `rama`, una sola fila. */
export const ramasDe = (z: { cadena: readonly string[]; rama?: number }): number[][] => {
  const ks = z.cadena.map((_, i) => i + 1);
  return z.rama ? [ks.filter((k) => k < z.rama!), ks.filter((k) => k >= z.rama!)] : [ks];
};

/** Partes del circuito (la batería es parts[0]; la pieza k es parts[k]). `sana`: sin la avería, como dicen los rótulos. */
export function partesDiag(z: ZonaDiag, sana = false): Part[] {
  // nodos: + = 1, − = 0; cada rama encadena sus piezas con nodos propios (las dos salen del + y llegan al −)
  const nodos: [number, number][] = [];
  let libre = 2;
  for (const r of ramasDe(z)) r.forEach((_, j) => nodos.push([j === 0 ? 1 : libre - 1, j === r.length - 1 ? 0 : libre++]));
  return [{ kind: "battery", a: 1, b: 0, volts: z.volts }, ...z.cadena.map((tipo, i): Part => {
    const [a, b] = nodos[i]!;
    if (!sana && i + 1 === z.muerta) {
      // corto = 1 µΩ (lo mismo que un cable para el motor; el óhmetro lee 0 Ω)
      return { kind: "resistor", a, b, ohms: z.averia === "abierto" ? 1e9 : z.averia === "corto" ? 1e-6 : z.real! };
    }
    return tipo === "cable" ? { kind: "wire", a, b } : tipo === "led" ? { kind: "led", a, b } : { kind: "resistor", a, b, ohms: Number(tipo.slice(1)) };
  })];
}

export type Sintoma = "apagado" | "poco" | "correcto" | "demasiado" | "se quema";
export const SINTOMA: Record<Sintoma, string> = {
  apagado: "El LED no enciende.", poco: "El LED brilla poco.", correcto: "El LED enciende bien.", demasiado: "El LED brilla demasiado.", "se quema": "El LED se quema.",
};
/** Cómo luce un LED (corriente 10-20 mA = bien; < 0,1 mA = no enciende). */
const luce = (amps: number): Sintoma => (amps < 1e-4 ? "apagado" : ledLabel(amps));
/** Lo que se ve sin medir: cómo luce el LED; con dos ramas, «arriba|abajo» (clave para comparar averías, no un texto). */
export function sintoma(z: ZonaDiag, sana = false): string {
  const r = solve(partesDiag(z, sana));
  if (r.short) return z.rama ? "se quema|se quema" : "se quema";
  return ramasDe(z).map((ks) => luce(r.parts[ks.find((k) => z.cadena[k - 1] === "led")!]!.amps)).join("|");
}
/** Lo que pone el globo. Dos ramas: «El LED de abajo no enciende. El de arriba, bien.» (el Taller lee «no enciende», «poco»…; sin «;», que la fuente pixel no tiene). */
export function enunciadoDiag(z: ZonaDiag): string {
  const [arriba, abajo] = sintoma(z).split("|") as Sintoma[];
  if (!abajo) return SINTOMA[arriba!];
  return `${SINTOMA[abajo].replace("El LED", "El LED de abajo")} El de arriba, ${arriba === "correcto" ? "bien" : "también"}.`;
}

/** Todas las averías del catálogo en esta cadena (cualquier pieza abierta; cada resistencia en corto, ×10 o ÷10). */
export function averiasPosibles(z: ZonaDiag): ZonaDiag[] {
  return z.cadena.flatMap((tipo, i): ZonaDiag[] => {
    const muerta = i + 1, base = { volts: z.volts, cadena: z.cadena, muerta, ...(z.rama && { rama: z.rama }) };
    if (!tipo.startsWith("r")) return [{ ...base, averia: "abierto" }];
    const r = Number(tipo.slice(1));
    return [{ ...base, averia: "abierto" }, { ...base, averia: "corto" }, { ...base, averia: "valor", real: r * 10 }, { ...base, averia: "valor", real: r / 10 }];
  });
}

/** null si la zona Diagnóstico está bien formada y la avería se nota (LED sano = bien, averiado = no); si no, el motivo. */
export function validarDiagnostico(z: ZonaDiag & { opciones: readonly string[]; solucion: string; enunciado?: string }): string | null {
  const n = z.cadena.length, k = z.muerta ?? 0, tipo = z.cadena[k - 1] ?? "", rs = ramasDe(z), bien = rs.map(() => "correcto").join("|");
  if (z.rama ? n < 4 || n > 5 || rs.some((r) => r.length < 2 || r.length > 3 || r.filter((x) => z.cadena[x - 1] === "led").length !== 1) || k < z.rama
    : n < 3 || n > 4 || z.cadena.filter((p) => p === "led").length !== 1) return "diagnóstico: cadena mal formada"; // dos ramas: la averiada, abajo
  if (!z.cadena.every((p) => p === "cable" || p === "led" || R_DIAGNOSTICO.includes(Number(p.slice(1)) as 100) && p.startsWith("r"))) return "diagnóstico: pieza fuera de catálogo";
  if (k < 1 || k > n || !z.averia || !AVERIAS.includes(z.averia)) return "diagnóstico: avería mal formada";
  if (z.averia !== "abierto" && !tipo.startsWith("r")) return "diagnóstico: solo una resistencia puede estar en corto o con otro valor";
  if (z.averia === "valor" ? z.real !== Number(tipo.slice(1)) * 10 && z.real !== Number(tipo.slice(1)) / 10 : z.real !== undefined) return "diagnóstico: valor real mal formado";
  if (z.opciones.join() !== z.cadena.map((_, i) => marcar(i + 1)).join() || z.solucion !== marcar(k)) return "diagnóstico: opciones o solución mal formadas";
  if (sintoma(z, true) !== bien) return `diagnóstico: el circuito sano no enciende bien (${z.volts} V [${z.cadena}])`;
  const s = sintoma(z);
  if (s === bien) return "diagnóstico: la avería no se nota";
  // Que haga falta medir: con el síntoma, al menos 2 piezas pueden ser la averiada.
  if (new Set(averiasPosibles(z).filter((h) => sintoma(h) === s).map((h) => h.muerta)).size < 2) return "diagnóstico: el síntoma ya delata la pieza";
  return z.enunciado === enunciadoDiag(z) ? null : "diagnóstico: síntoma mal escrito";
}

/** Una medida del multímetro: tensión o continuidad en la pieza t1..tn. */
export interface Prueba { modo: "tension" | "continuidad"; punto: string }
export const pruebasDiag = (n: number, modos: readonly Prueba["modo"][] = ["tension", "continuidad"]): Prueba[] =>
  modos.flatMap((modo) => Array.from({ length: n }, (_, i) => ({ modo, punto: `t${i + 1}` })));

/**
 * Mínimo de medidas (≤ `tope`; si no alcanza, Infinity) con las que un jugador separa SIEMPRE qué pieza está averiada, eligiendo cada medida
 * según lo que leyó (árbol de decisión). `hs`: averías compatibles con lo que ya ve; `lee(h, p)`: lectura que da el árbitro (texto comparable).
 */
export function minMedidas(hs: readonly ZonaDiag[], pruebas: readonly Prueba[], lee: (h: ZonaDiag, p: Prueba) => string, tope: number): number {
  if (new Set(hs.map((h) => h.muerta)).size <= 1) return 0;
  if (tope <= 0) return Infinity;
  let mejor = Infinity;
  for (const p of pruebas) {
    const grupos = new Map<string, ZonaDiag[]>();
    for (const h of hs) { const l = lee(h, p); grupos.set(l, [...(grupos.get(l) ?? []), h]); }
    if (grupos.size < 2) continue; // no separa nada
    const peor = Math.max(...[...grupos.values()].map((g) => minMedidas(g, pruebas, lee, Math.min(tope, mejor - 1) - 1)));
    mejor = Math.min(mejor, 1 + peor);
    if (mejor === 1) break;
  }
  return mejor;
}
