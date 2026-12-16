import demo from "../public/clases-demo.json";
import { afterEach, describe, expect, it, vi } from "vitest";
import { claseDeUrl, guardarMiClase, leerInfo, miClase, obtenerClase, salirDeClase } from "../src/clase";

describe("clase del docente", () => {
  it("claseDeUrl: lee `?clase=` en mayúsculas; inválido o ausente, null", () => {
    expect(claseDeUrl("?clase=demo2026")).toBe("DEMO2026");
    expect(claseDeUrl("?sala=ABC234&clase=K7Q")).toBe("K7Q");
    for (const s of ["", "?clase=", "?clase=ab", "?clase=<script>", `?clase=${"A".repeat(13)}`]) expect(claseDeUrl(s)).toBeNull();
  });
  it("leerInfo: descarta lo que no vale; sin clase, no existe", () => {
    expect(leerInfo(undefined)).toEqual({ existe: false, abierta: false, alumnos: [] });
    expect(leerInfo({ abierta: "sí", alumnos: [{ id: "a1", nombre: " Ana P. " }, { id: "../x", nombre: "Mal" }, { id: "a2" }, null] }))
      .toEqual({ existe: true, abierta: false, nombreClase: undefined, alumnos: [{ id: "a1", nombre: "Ana P." }] });
  });
  describe("obtenerClase (JSON demo provisional)", () => {
    afterEach(() => vi.unstubAllGlobals());
    const conJson = () => vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(demo))));
    it("DEMO2026 trae su lista; PRUEBA1 está cerrada", async () => {
      conJson();
      expect(await obtenerClase("demo2026")).toMatchObject({ existe: true, abierta: true, nombreClase: "Demo 2026", alumnos: expect.arrayContaining([{ id: "demo-01", nombre: "Ana P." }]) });
      expect(await obtenerClase("PRUEBA1")).toMatchObject({ existe: true, abierta: false });
    });
    it("código desconocido válido: existe, abierta y sin lista ni nombre", async () => {
      conJson();
      expect(await obtenerClase("abcd1234")).toEqual({ existe: true, abierta: true, alumnos: [] });
    });
    it("formato inválido: no existe y no consulta", async () => {
      const f = vi.fn();
      vi.stubGlobal("fetch", f);
      for (const c of ["ab", "<script>", "A".repeat(13)]) expect(await obtenerClase(c)).toEqual({ existe: false, abierta: false, alumnos: [] });
      expect(f).not.toHaveBeenCalled();
    });
    it("JSON no disponible (sin red o 404): no bloquea", async () => {
      vi.stubGlobal("fetch", vi.fn(async () => { throw new TypeError("sin red"); }));
      expect(await obtenerClase("DEMO2026")).toEqual({ existe: true, abierta: true, alumnos: [] });
      vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 404 })));
      expect(await obtenerClase("XYZ")).toEqual({ existe: true, abierta: true, alumnos: [] });
    });
  });
  it("guardar y salir: la clase guardada se lee igual y al salir no queda", () => {
    const disco = new Map<string, string>(), d = { getItem: (k: string) => disco.get(k) ?? null, setItem: (k: string, v: string) => void disco.set(k, v), removeItem: (k: string) => void disco.delete(k) };
    guardarMiClase({ codigo: "DEMO2026", alumnoId: "a1", nombre: "Ana P." }, d);
    expect(miClase(d)).toMatchObject({ codigo: "DEMO2026", alumnoId: "a1", nombre: "Ana P." });
    salirDeClase(d);
    expect(miClase(d)).toBeNull();
    expect(disco.size).toBe(0);
  });
});
