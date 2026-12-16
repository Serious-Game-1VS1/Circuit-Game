import demo from "../public/clases-demo.json";
import { afterEach, describe, expect, it, vi } from "vitest";
import { claseDeUrl, guardarMiClase, leerInfo, miClase, obtenerClase, salirDeClase } from "../src/clase";
import { CLAVE_SUPABASE, URL_SUPABASE } from "../src/supabase";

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
  describe("obtenerClase (RPC info_clase y respaldo)", () => {
    afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.useRealTimers(); });
    const NO = { existe: false, abierta: false, alumnos: [] }, LIBRE = { existe: true, abierta: true, alumnos: [] };
    const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status });
    /** `rpc` contesta a Supabase; el resto de llamadas es el JSON demo. */
    const con = (rpc: (init: RequestInit) => Promise<Response>, hayDemo = true) => {
      const f = vi.fn(async (url: string, init: RequestInit = {}) => {
        if (url.startsWith(URL_SUPABASE)) return rpc(init);
        if (!hayDemo) throw new TypeError("sin red");
        return json(demo);
      });
      vi.stubGlobal("fetch", f);
      return f;
    };
    const aSupabase = (f: ReturnType<typeof con>) => f.mock.calls.filter(([u]) => u.startsWith(URL_SUPABASE));

    it("RPC abierta: devuelve su lista y no toca el JSON demo; la llamada sale bien", async () => {
      const f = con(async () => json({ existe: true, abierta: true, alumnos: [{ id: "A01", nombre: "Ana P." }, { id: "A02", nombre: "Beto R." }] }));
      expect(await obtenerClase("demo2026")).toEqual({ existe: true, abierta: true, nombreClase: undefined, alumnos: [{ id: "A01", nombre: "Ana P." }, { id: "A02", nombre: "Beto R." }] });
      expect(f).toHaveBeenCalledTimes(1);
      const [url, init] = f.mock.calls[0]!, h = init!.headers as Record<string, string>;
      expect(url).toBe(`${URL_SUPABASE}/rest/v1/rpc/info_clase`);
      expect(init!.method).toBe("POST");
      expect(JSON.parse(init!.body as string)).toEqual({ p_codigo: "DEMO2026" });
      expect(h["Content-Type"]).toBe("application/json");
      expect(h.apikey === CLAVE_SUPABASE && h.Authorization === `Bearer ${CLAVE_SUPABASE}`).toBe(true); // sin imprimir la clave si falla
      expect(url).not.toContain(CLAVE_SUPABASE);
    });
    it("RPC cerrada: existe y no está abierta", async () => {
      con(async () => json({ existe: true, abierta: false, alumnos: [] }));
      expect(await obtenerClase("ABCD1234")).toMatchObject({ existe: true, abierta: false, alumnos: [] });
    });
    it("RPC existe:false manda: no existe y no usa el respaldo", async () => {
      const f = con(async () => json({ existe: false }));
      expect(await obtenerClase("ABCD1234")).toEqual(NO);
      expect(f).toHaveBeenCalledTimes(1);
    });
    it("RPC existe:false con código demo: en desarrollo sigue el JSON demo; en producción no existe", async () => {
      con(async () => json({ existe: false }));
      expect(await obtenerClase("DEMO2026")).toMatchObject({ existe: true, abierta: true, nombreClase: "Demo 2026", alumnos: expect.arrayContaining([{ id: "demo-01", nombre: "Ana P." }]) });
      expect(await obtenerClase("PRUEBA1")).toMatchObject({ existe: true, abierta: false });
      vi.stubEnv("DEV", false);
      expect(await obtenerClase("DEMO2026")).toEqual(NO);
    });
    it("RPC caída (404 sin función, 500, sin red, JSON raro): respaldo, también en producción", async () => {
      vi.stubEnv("DEV", false);
      const fallos = [async () => json({ message: "no existe la función" }, 404), async () => json({}, 500), async () => { throw new TypeError("sin red"); },
        async () => new Response("<html>"), async () => json(null), async () => json({ existe: "sí" }), async () => json({ existe: true })];
      for (const rpc of fallos) {
        con(rpc);
        expect(await obtenerClase("DEMO2026")).toMatchObject({ existe: true, abierta: true, nombreClase: "Demo 2026" });
        expect(await obtenerClase("PRUEBA1")).toMatchObject({ existe: true, abierta: false });
        expect(await obtenerClase("abcd1234")).toEqual(LIBRE);
      }
    });
    it("RPC que no contesta: se corta a los 4 s y va al respaldo", async () => {
      vi.useFakeTimers();
      const f = con((init) => new Promise((_, no) => init.signal!.addEventListener("abort", () => no(new DOMException("corte", "AbortError")))));
      const p = obtenerClase("DEMO2026");
      await vi.advanceTimersByTimeAsync(3999);
      expect(f).toHaveBeenCalledTimes(1); // sigue esperando a la RPC
      await vi.advanceTimersByTimeAsync(1);
      expect(await p).toMatchObject({ existe: true, abierta: true, nombreClase: "Demo 2026" });
    });
    it("formato inválido: no existe y no consulta", async () => {
      const f = vi.fn();
      vi.stubGlobal("fetch", f);
      for (const c of ["ab", "<script>", "A".repeat(13)]) expect(await obtenerClase(c)).toEqual(NO);
      expect(f).not.toHaveBeenCalled();
    });
    it("sin RPC ni JSON demo: no bloquea", async () => {
      const f = con(async () => json({}, 404), false);
      expect(await obtenerClase("DEMO2026")).toEqual(LIBRE);
      expect(aSupabase(f)).toHaveLength(1);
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
