import { describe, expect, it } from "vitest";
import { CLAVE, crearRegistro, type Almacen, type Evento } from "./evaluacion";

const memoria = (): Almacen & { datos: Map<string, string> } => {
  const datos = new Map<string, string>();
  return { datos, getItem: (k) => datos.get(k) ?? null, setItem: (k, v) => void datos.set(k, v), removeItem: (k) => void datos.delete(k) };
};
const ev = (o: Partial<Evento> = {}): Evento => ({ fase: 1, reto: "1.1", concepto: "polaridad", prediccion: "No", correcta: true, intentos: 1, ms: 1000, pistasUsadas: 0, ...o });

describe("registro de evaluación", () => {
  it("registra en memoria y resume por concepto (aciertos / intentos)", () => {
    const r = crearRegistro();
    r.registrar(ev());
    r.registrar(ev({ reto: "1.T1", correcta: false, pistasUsadas: 2 }));
    r.registrar(ev({ reto: "2.2", concepto: "potencia-resistencia" }));
    const res = Object.fromEntries(r.resumen().map((x) => [x.concepto, x]));
    expect(res.polaridad).toMatchObject({ intentos: 2, aciertos: 1, pistas: 2 });
    expect(res["potencia-resistencia"]).toMatchObject({ intentos: 1, aciertos: 1 });
    expect(res["corriente-led"]).toMatchObject({ intentos: 0, aciertos: 0 });
    expect(r.completados()).toEqual(new Set(["1.1", "1.T1", "2.2"]));
  });

  it("persiste en el almacén y se recupera en una sesión nueva", () => {
    const a = memoria();
    crearRegistro(a).registrar(ev({ ms: 4200 }));
    expect(crearRegistro(a).eventos()).toEqual([ev({ ms: 4200 })]);
  });

  it("ignora datos corruptos o ajenos", () => {
    const a = memoria();
    a.setItem(CLAVE, "{no es json");
    expect(crearRegistro(a).eventos()).toEqual([]);
    a.setItem(CLAVE, JSON.stringify([ev(), { reto: 5 }, null]));
    expect(crearRegistro(a).eventos()).toHaveLength(1);
  });

  it("reiniciar borra memoria y almacén", () => {
    const a = memoria();
    const r = crearRegistro(a);
    r.registrar(ev());
    r.reiniciar();
    expect(r.eventos()).toHaveLength(0);
    expect(a.datos.has(CLAVE)).toBe(false);
  });

  it("sigue funcionando si el almacén falla", () => {
    const falla = () => { throw new Error("sin almacenamiento"); };
    const r = crearRegistro({ getItem: falla, setItem: falla, removeItem: falla });
    r.registrar(ev());
    expect(r.eventos()).toHaveLength(1);
    expect(() => r.reiniciar()).not.toThrow();
  });
});
