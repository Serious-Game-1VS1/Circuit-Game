import { describe, expect, it } from "vitest";
import { crearRegistro, type Almacen, type Evento } from "./evaluacion";
import type { FaseLogica } from "./fases";
import { CLAVE_FRANJA, CLAVE_POD, descripcionPod, estadoPod, guardarPlegada, guardarVariante, leerPlegada, leerVariante } from "./pod";
import { FASES } from "./retos";

const fases: FaseLogica[] = [
  { retos: [{ id: "1.1" }, { id: "1.2" }, { id: "1.3" }], trivia: [{ id: "1.T1" }] },
  { retos: [{ id: "2.1" }, { id: "2.2" }, { id: "2.3" }], trivia: [{ id: "2.T1" }] },
  { retos: [{ id: "3.1" }, { id: "3.2" }, { id: "3.3" }], trivia: [{ id: "3.T1" }] },
];
const h = (...ids: string[]) => new Set(ids);
const memoria = (): Almacen & { datos: Map<string, string> } => {
  const datos = new Map<string, string>();
  return { datos, getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => void datos.set(k, v), removeItem: (k) => void datos.delete(k) };
};

describe("estado del pod", () => {
  it("al empezar: posición 0 y tres zonas dañadas", () => {
    const e = estadoPod(fases, h());
    expect(e).toMatchObject({ retosHechos: 0, retosTotal: 9, progreso: 0, zonas: ["danada", "danada", "danada"] });
    expect(e.hitos).toEqual([1 / 3, 2 / 3, 1]);
  });

  it("avanza un tramo (1/9) por cada reto completado", () => {
    expect(estadoPod(fases, h("1.1")).progreso).toBeCloseTo(1 / 9);
    expect(estadoPod(fases, h("1.1", "1.2")).progreso).toBeCloseTo(2 / 9);
    expect(estadoPod(fases, h("1.1", "1.2", "1.3")).progreso).toBeCloseTo(1 / 3);
  });

  it("la zona solo se repara al cerrar la fase (retos y trivia), no al terminar los retos", () => {
    expect(estadoPod(fases, h("1.1", "1.2", "1.3")).zonas[0]).toBe("danada");
    expect(estadoPod(fases, h("1.1", "1.2", "1.3", "1.T1")).zonas).toEqual(["reparada", "danada", "danada"]);
    expect(estadoPod(fases, h("1.2", "1.3", "1.T1")).zonas[0]).toBe("danada"); // falta un reto
  });

  it("la trivia no mueve el pod", () => {
    expect(estadoPod(fases, h("1.T1")).progreso).toBe(0);
  });

  it("modo libre: el orden es arbitrario y cuenta lo mismo", () => {
    const e = estadoPod(fases, h("3.1", "3.2", "3.3", "3.T1", "2.2"));
    expect(e.retosHechos).toBe(4);
    expect(e.progreso).toBeCloseTo(4 / 9);
    expect(e.zonas).toEqual(["danada", "danada", "reparada"]);
    expect(estadoPod(fases, h("2.2", "3.3", "1.1")).progreso).toBeCloseTo(3 / 9);
  });

  it("todo hecho: pod al final y todo reparado", () => {
    const todo = h(...fases.flatMap((f) => [...f.retos, ...f.trivia].map((x) => x.id)));
    expect(estadoPod(fases, todo)).toMatchObject({ progreso: 1, zonas: ["reparada", "reparada", "reparada"] });
  });

  it("ignora ids desconocidos; una fase «próximamente» nunca se repara; sin fases no falla", () => {
    expect(estadoPod(fases, h("9.9", "x")).progreso).toBe(0);
    const e = estadoPod([fases[0]!, { retos: [], trivia: [], proximamente: true }], h());
    expect(e.zonas[1]).toBe("danada");
    expect(estadoPod([], h()).progreso).toBe(0);
  });

  it("es compatible con lo guardado antes: se deriva de los eventos del registro, con y sin `rendido`", () => {
    const a = memoria();
    const ev = (reto: string, o: Partial<Evento> = {}): Evento => ({ fase: 1, reto, concepto: "polaridad", prediccion: "x", correcta: true, intentos: 1, ms: 1, pistasUsadas: 0, ...o });
    a.setItem("lab.evaluacion.v1", JSON.stringify([ev("1.1"), ev("1.2", { rendido: true }), ev("1.3"), ev("1.T1")]));
    const e = estadoPod(FASES, crearRegistro(a).completados());
    expect(e.retosHechos).toBe(3);
    expect(e.zonas[0]).toBe("danada"); // falta la 2.ª pregunta de la fase
  });

  it("con las fases reales: 9 retos y 3 zonas", () => {
    const e = estadoPod(FASES, h());
    expect(e.retosTotal).toBe(9);
    expect(e.zonas).toHaveLength(3);
  });

  it("describe el estado con texto accesible, sin dar respuestas", () => {
    const t = descripcionPod(estadoPod(fases, h("1.1", "1.2", "1.3", "1.T1", "2.1")));
    expect(t).toBe("Reparación del pod: luces y diodos reparados, batería dañada, resistencia y placa dañada. Retos completados: 4 de 9.");
  });
});

describe("preferencias del pod", () => {
  it("guarda y lee la variante; ignora valores inválidos", () => {
    const a = memoria();
    expect(leerVariante(a)).toBeNull();
    guardarVariante(a, 2);
    expect(leerVariante(a)).toBe(2);
    for (const malo of ["3", "-1", "1.5", "abc", ""]) { a.setItem(CLAVE_POD, malo); expect(leerVariante(a), malo).toBeNull(); }
    expect(leerVariante(undefined)).toBeNull();
  });

  it("guarda la franja plegada y no falla sin almacenamiento", () => {
    const a = memoria();
    expect(leerPlegada(a)).toBe(false);
    guardarPlegada(a, true);
    expect(a.datos.get(CLAVE_FRANJA)).toBe("1");
    expect(leerPlegada(a)).toBe(true);
    const falla = () => { throw new Error("no"); };
    const roto = { getItem: falla, setItem: falla, removeItem: falla };
    expect(() => { guardarPlegada(roto, true); guardarVariante(roto, 1); }).not.toThrow();
    expect(leerPlegada(roto)).toBe(false);
    expect(leerVariante(roto)).toBeNull();
  });
});
