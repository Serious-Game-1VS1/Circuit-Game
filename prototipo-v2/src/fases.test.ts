import { describe, expect, it } from "vitest";
import { estadoFase, faseCompleta, itemsDeFase, primerPendiente, puedeAbrir, type FaseLogica } from "./fases";
import { FASES } from "./retos";

const fases: FaseLogica[] = [
  { retos: [{ id: "1.1" }, { id: "1.2" }], trivia: [{ id: "1.T1" }] },
  { retos: [{ id: "2.1" }], trivia: [{ id: "2.T1" }] },
  { retos: [], trivia: [], proximamente: true },
];
const h = (...ids: string[]) => new Set(ids);

describe("completado de fase", () => {
  it("necesita todos los retos y la trivia", () => {
    expect(faseCompleta(fases[0]!, h("1.1", "1.2"))).toBe(false);
    expect(faseCompleta(fases[0]!, h("1.1", "1.2", "1.T1"))).toBe(true);
  });
  it("la fase «próximamente» nunca está completa", () => expect(faseCompleta(fases[2]!, h())).toBe(false));
  it("primer pendiente en orden, -1 si está completa", () => {
    expect(primerPendiente(fases[0]!, h("1.1"))).toBe(1);
    expect(primerPendiente(fases[0]!, h("1.1", "1.2", "1.T1"))).toBe(-1);
    expect(itemsDeFase(fases[0]!)).toEqual(["1.1", "1.2", "1.T1"]);
  });
});

describe("puerta entre fases", () => {
  it("secuencial: la fase 2 se abre solo con la 1 completa", () => {
    expect(puedeAbrir(0, fases, "secuencial", h())).toBe(true);
    expect(puedeAbrir(1, fases, "secuencial", h("1.1", "1.2"))).toBe(false);
    expect(puedeAbrir(1, fases, "secuencial", h("1.1", "1.2", "1.T1"))).toBe(true);
  });
  it("libre: cualquier fase salvo «próximamente»", () => {
    expect(puedeAbrir(1, fases, "libre", h())).toBe(true);
    expect(puedeAbrir(2, fases, "libre", h())).toBe(false);
  });
  it("una fase «próximamente» sigue cerrada aunque la anterior esté completa", () => {
    expect(puedeAbrir(2, fases, "secuencial", h("1.1", "1.2", "1.T1", "2.1", "2.T1"))).toBe(false);
  });
  it("estados para la barra de fases", () => {
    expect(estadoFase(0, 0, fases, "secuencial", h())).toBe("actual");
    expect(estadoFase(1, 0, fases, "secuencial", h())).toBe("bloqueada");
    expect(estadoFase(1, 0, fases, "libre", h())).toBe("disponible");
    expect(estadoFase(0, 1, fases, "secuencial", h("1.1", "1.2", "1.T1"))).toBe("completada");
    expect(estadoFase(2, 0, fases, "libre", h())).toBe("proximamente");
  });
});

describe("contenido de las fases", () => {
  it("3 fases abiertas; cada una tiene 3 retos y 2 preguntas de trivia", () => {
    expect(FASES.map((f) => !!f.proximamente)).toEqual([false, false, false]);
    expect(FASES.every((f) => f.retos.length === 3 && f.trivia.length === 2)).toBe(true);
  });
  it("cada pregunta tiene una opción correcta válida y ids únicos", () => {
    const todas = FASES.flatMap((f) => [...f.retos, ...f.trivia]);
    for (const p of todas) expect(p.opciones[p.correcta], p.id).toBeDefined();
    expect(new Set(todas.map((p) => p.id)).size).toBe(todas.length);
  });
  it("las respuestas correctas salen del motor", () => {
    const op = (id: string) => { const r = FASES.flatMap((f) => f.retos).find((x) => x.id === id)!; return r.opciones[r.correcta]; };
    expect(op("2.1")).toBe("Entre 4,5 V y 7 V"); // 6,3 V
    expect(op("2.2")).toBe("El LED");
    expect(op("2.3")).toBe("6 V");
    expect(op("3.1")).toBe("470 Ω");
    expect(op("3.2")).toBe("Demasiado brillante (más de 20 mA)"); // 270 Ω → 25,6 mA
    expect(op("3.3")).toBe("Brillo correcto (10 a 20 mA)"); // 560 Ω → 18 mA (pero 0,18 W)
  });
  it("las explicaciones se generan sin errores", () => {
    for (const r of FASES.flatMap((f) => f.retos)) expect(r.explicar().length).toBeGreaterThan(0);
  });
});

describe("puerta de la fase 3", () => {
  const ids = (n: number) => itemsDeFase(FASES[n - 1]!);
  const hechos = (...fs: number[]) => new Set(fs.flatMap(ids));
  it("secuencial: se abre solo con las fases 1 y 2 completas", () => {
    expect(puedeAbrir(2, FASES, "secuencial", hechos())).toBe(false);
    expect(puedeAbrir(2, FASES, "secuencial", hechos(1))).toBe(false);
    expect(puedeAbrir(2, FASES, "secuencial", new Set([...ids(2).slice(1), ...ids(1)]))).toBe(false); // falta un ítem de la fase 2
    expect(puedeAbrir(2, FASES, "secuencial", hechos(1, 2))).toBe(true);
  });
  it("libre: se abre siempre", () => expect(puedeAbrir(2, FASES, "libre", hechos())).toBe(true));
  it("estado en la barra y completado de la propia fase", () => {
    expect(estadoFase(2, 0, FASES, "secuencial", hechos())).toBe("bloqueada");
    expect(estadoFase(2, 0, FASES, "secuencial", hechos(1, 2))).toBe("disponible");
    expect(faseCompleta(FASES[2]!, hechos(1, 2, 3))).toBe(true);
    expect(FASES[2]!.tablaColores).toBe(true);
  });
  it("los retos de la fase 3 piden verificar o colocar", () => {
    expect(FASES[2]!.retos.map((r) => r.prueba)).toEqual(["colocar", "pintar", "pintar"]);
  });
});
