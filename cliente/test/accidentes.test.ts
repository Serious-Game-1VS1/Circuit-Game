import { describe, expect, it } from "vitest";
import { ACCIDENTES, ESCENAS, PROP_DE, T_SOBRE, decidir, etapaSobrecarga } from "../src/retos/accidentes";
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
    expect(decidir("voltaje", "fundido", "sobrecarga", true)).toBeNull(); // marcaPista y mesa.fallo del mismo instante
    expect(decidir("voltaje", "fundido", "sobrecarga", false)).toBe("sobrecarga"); // otra quemada más tarde sí se ve
    expect(decidir("reparacion", "quemado", null, false)).toBe("quema"); // reparación queda como estaba
    expect(ESCENAS[ACCIDENTES.reparacion.reparado!].ant).toBe("hot"); // al reparar celebran con la antena encendida
  });

  it("placa (variante B): dos astronautas de comedia", () => {
    expect(ESCENAS[ACCIDENTES.placa.corto!]).toMatchObject({ pose: "electro", luego: "tostado", otro: "asombro" }); // la electrocución de voltaje, sin camilla
    expect(ESCENAS[ACCIDENTES.placa.ledQuema!]).toMatchObject({ pose: "tiznado", otro: "abanica", pieza: "chispa" });
    expect(ESCENAS[ACCIDENTES.placa.apagon!]).toMatchObject({ pose: "oscuro", luz: "oscuro" });
    expect(ESCENAS[ACCIDENTES.placa.motor!].otro).toBe("float");
    expect(ESCENAS[ACCIDENTES.placa.listo!].pose).toBe("celebrate");
    expect(decidir("placa", "listo", "celebra", false)).toBe("celebra"); // cada paso cumplido se celebra
    expect(decidir("placa", "apagon", "apagon", false)).toBe("apagon"); // cada prueba vuelve a apagar
    for (const m of ["listo", "apagon", "motor"]) for (const t of ["voltaje", "reparacion"]) expect(decidir(t, m, null, false)).toBeNull(); // solo en placa
    expect(decidir("compuerta", "listo", null, false)).toBe("celebra"); // la compuerta Novato también celebra el nivel
    for (const m of ["apagon", "motor"]) expect(decidir("compuerta", m, null, false)).toBeNull();
    for (const m of ["vacioA", "vacioB", "susto", "choca"] as const) expect(ESCENAS[decidir("compuerta", m, null, false)!].puerta).toBeTruthy(); // cada fallo de la prueba tiene su comedia
    for (const k of ["electro", "tizne", "apagon", "viento", "celebra"] as const) expect(Number.isFinite(ESCENAS[k].ms)).toBe(true); // se van solas: no detienen nada
  });

  it("sobrecarga de voltaje: espera al corte, luego camilla y reemplazo", () => {
    expect(ESCENAS.sobrecarga).toMatchObject({ pose: "electro", luego: "tostado", otro: "asombro" });
    expect(etapaSobrecarga(1000, null).e).toBe(1);
    expect(etapaSobrecarga(600_000, null)).toEqual({ e: 1, t: 600_000 }); // si el alumno no corta, sigue en el suelo humeando
    expect(etapaSobrecarga(1200, 1000).e).toBe(1); // cortó enseguida: primero termina de caer
    expect(etapaSobrecarga(T_SOBRE.cae + 100, 1000)).toEqual({ e: 2, t: 100 });
    expect(etapaSobrecarga(9000, 8000)).toEqual({ e: 2, t: 1000 }); // cortó tarde: la camilla entra entonces
    expect(etapaSobrecarga(8000 + T_SOBRE.camilla + 50, 8000)).toEqual({ e: 3, t: 50 });
    expect(etapaSobrecarga(8000 + T_SOBRE.camilla + T_SOBRE.llega, 8000).e).toBe(0);
    const el = ESTADOS_ACC.electro;
    expect(el.fps).toBeLessThanOrEqual(3); // máx. 3 cambios por segundo
    expect(el.fr.filter((f) => [f.fx].flat().includes("huesos"))).toHaveLength(1); // el esqueleto, un instante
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
