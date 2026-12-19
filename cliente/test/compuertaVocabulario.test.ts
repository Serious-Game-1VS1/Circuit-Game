/** Vocabulario fijo de la compuerta Novato: el pulsador está pulsado/suelto; la puerta, abierta/cerrada (nunca al revés). */
import { describe, expect, it } from "vitest";
import { NIV_COMPUERTA } from "../../spike/src/engine/ejercicios";
import { avisoDeMas, colaPrueba, diagnostico, LEYENDA, quien, textoCaso } from "../src/retos/compuerta";
import { pistaNovato } from "../src/retos/compuertaAviso";

/** Todos los textos de Novato que se pueden importar sin DOM: los de cada nivel y cada caso. */
function textos(): string[] {
  const t: string[] = [LEYENDA];
  for (const [n, nv] of NIV_COMPUERTA.entries()) {
    t.push(nv.nom, nv.sub, nv.logro, nv.meta, ...[1, 2, 3].map((k) => pistaNovato(n, k)));
    for (const r of colaPrueba(n)) {
      t.push(textoCaso(n, r), textoCaso(n, r, r.map(() => true)), quien(n, r), quien(n, r, false));
      for (const luz of [true, false]) t.push(diagnostico(n, r, luz), diagnostico(n, r, luz, true), avisoDeMas(n, r, luz) ?? "");
    }
  }
  return t.filter(Boolean);
}

// Cada regla describe una mezcla prohibida; el mensaje dice cómo se corrige.
const PROHIBIDO: [RegExp, string][] = [
  [/\b(pulsadore?s?|botón|botones)\b[^.:;,]{0,20}\b(abiert[oa]s?|cerrad[oa]s?)\b/i, "el pulsador no está abierto/cerrado: está pulsado/suelto"],
  [/\b(abiert[oa]s?|cerrad[oa]s?)\b[^.:;,]{0,12}\b(pulsadore?s?)\b/i, "el pulsador no está abierto/cerrado: está pulsado/suelto"],
  [/\b(pulsadores?|[ABC](?: y [ABC])?)\s+(?:est[aá]n?\s+|queda[n]?\s+)?(abiert[oa]s?|cerrad[oa]s?)\b/, "A, B, C son pulsadores: pulsados/sueltos"],
  [/\bpuertas?\s+(?:est[aá]\s+|queda\s+|sigue\s+)?(pulsad[oa]s?|suelt[oa]s?)\b/i, "la puerta no está pulsada/suelta: está abierta/cerrada"],
  [/\b(pulsad[oa]s?|suelt[oa]s?)\b[^.:;,]{0,12}\bpuertas?\b/i, "la puerta no está pulsada/suelta: está abierta/cerrada"],
  [/\b(abre|cierra)\s+(?:el |al )?pulsador/i, "el pulsador se pulsa o se suelta"],
  [/\b(pulsa|suelta)\s+la\s+puerta/i, "la puerta se abre o se cierra"],
  [/\bFIJA\b|\bfijar?\b/i, "para el pulsador se dice pulsa/mantén pulsado"],
  [/\bcontacto\b/i, "«contacto cerrado/abierto» solo con la física explicada: no en Novato"],
];

describe("compuerta Novato: vocabulario fijo", () => {
  const todos = textos();
  it("recorre los textos de los 3 niveles", () => { expect(todos.length).toBeGreaterThan(60); });
  for (const [re, porque] of PROHIBIDO) {
    it(`sin ${re}: ${porque}`, () => {
      expect(todos.filter((x) => re.test(x.replace(/<[^>]*>/g, " ")))).toEqual([]);
    });
  }
  it("las reglas detectan las mezclas de verdad", () => {
    const mal = ["El pulsador A está abierto", "con A y B cerrados", "la puerta está pulsada", "la puerta sigue suelta", "Fija A y B", "cierra el pulsador"];
    for (const m of mal) expect(PROHIBIDO.some(([re]) => re.test(m)), m).toBe(true);
    const bien = ["Con solo A pulsado, la puerta se abre", "la puerta sigue cerrada y debía abrir", "SUELTA TODO → CERRADA", "0 = suelto / cerrada · 1 = pulsado / abierta"];
    for (const m of bien) expect(PROHIBIDO.some(([re]) => re.test(m)), m).toBe(false);
  });
  it("la puerta y el pulsador usan su propio verbo en el caso del botón", () => {
    for (const n of [0, 1, 2]) for (const r of colaPrueba(n)) for (const p of [[], r.map(() => true)]) expect(textoCaso(n, r, p)).toMatch(/^(PULSA [^(]+( \(suelta [^)]+\))?|SUELTA TODO) → (ABIERTA|CERRADA)$/);
  });
});
