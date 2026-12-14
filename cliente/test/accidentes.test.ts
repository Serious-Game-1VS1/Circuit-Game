import { describe, expect, it } from "vitest";
import { ACCIDENTES, ESCENAS, PROP_DE, decidir } from "../src/retos/accidentes";
import { ESTADOS } from "../src/retos/astronautas";
import { ANTENA, CARAS, EFECTOS, ESTADOS_ACC } from "../src/retos/posesAccidente";

describe("accidentes de los astronautas", () => {
  it("cubre los motivos del subconjunto del 14-dic", () => {
    expect(Object.keys(ACCIDENTES.voltaje).sort()).toEqual(["brillante", "fundido", "fusible", "potQ", "vAlto"]);
    expect(ESCENAS[ACCIDENTES.voltaje.potQ!]).toMatchObject({ pose: "abanica", pieza: "pot" }); // humea la perilla y un astronauta la abanica
    for (const paso of ["vBajo", "vCasi", "abierto", "vSerie", "tenue", "carga", "fija"]) expect(decidir("voltaje", paso, null, false)).toBeNull(); // pasos normales del ejercicio
    expect(ACCIDENTES.placa.fusible).toBe("fusible"); // en la placa, «fusible» es el fusible fundido en vivo, no el del multímetro
    expect(ACCIDENTES.voltaje.fusible).toBe("chispazo");
    expect(ACCIDENTES.reparacion.qQuemado).toBe("chispazo");
    for (const [m, k] of Object.values(ACCIDENTES).flatMap((x) => Object.entries(x))) if (ESCENAS[k].pieza) expect(PROP_DE[m], m).toBeTruthy(); // humea la pieza, no el astronauta
    expect(ESCENAS.quema).toMatchObject({ pose: "scared", otro: "scared", pieza: "chispa", ant: "off" }); // sin tizne ni humo en la cabeza
    expect(ESCENAS.chispazo).toMatchObject({ pose: "scared", otro: "scared", pieza: "chispa" }); // a 6-12 V no hay descarga: echa chispas la pieza, el astronauta solo se asusta
    expect(decidir("compuerta", "cortar", null, false)).toBeNull(); // la compuerta Novato lleva los suyos
    expect(decidir("voltaje", "negativo", null, false)).toBeNull(); // fuera del subconjunto
  });

  it("se lanza una vez por cambio de diagnóstico", () => {
    expect(decidir("reparacion", "tenue", null, false)).toBe("tenue");
    expect(decidir("reparacion", "tenueBase", "tenue", true)).toBeNull(); // sigue el mismo accidente
    expect(decidir("reparacion", "tenueBase", "tenue", false)).toBeNull(); // continuo: ni aunque ya terminara
    expect(decidir("voltaje", "vAlto", "tenue", false)).toBe("brilla");
    expect(decidir("voltaje", "brillante", "brilla", false)).toBeNull(); // girando la perilla de más
    expect(decidir("voltaje", "fundido", "quema", true)).toBeNull(); // marcaPista y mesa.fallo del mismo instante
    expect(decidir("voltaje", "fundido", "quema", false)).toBe("quema"); // otra quemada más tarde sí se ve
  });

  it("las poses y efectos caben en la cuadrícula 15×15", () => {
    const caras = new Set(["idle", "blink", "press", "scared", "out", "float", "celebrate", "falling", ...Object.keys(CARAS)]);
    for (const c of Object.values(CARAS)) expect(c.every((r) => r.length === 9) && c.length === 5).toBe(true);
    for (const l of [...Object.values(EFECTOS(1)), ...Object.values(ANTENA).map((f) => f(2))]) for (const [x, y] of l) expect(x >= 0 && x < 15 && y >= 0 && y < 15).toBe(true);
    for (const s of Object.values(ESTADOS_ACC)) {
      expect(s.rm).toBeLessThan(s.fr.length);
      expect(s.fps).toBeLessThanOrEqual(4); // sin parpadeo rápido
      for (const f of s.fr) expect(caras.has(f.f)).toBe(true);
    }
    for (const e of Object.values(ESCENAS)) for (const st of [e.pose, e.luego, e.otro]) if (st) expect(st in ESTADOS || st in ESTADOS_ACC).toBe(true);
  });
});
