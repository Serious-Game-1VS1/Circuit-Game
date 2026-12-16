import { describe, expect, it } from "vitest";
import type { End } from "../../spike/src/protocol";
import { recortar, chasis, chasisCarril, contraRecord, decision, mmss, podio } from "../src/podio";
import { inicial, reducir } from "../src/pantalla";

const END: End = {
  t: "end", phase: "fin", winner: "B", reason: "3 pods despachados",
  score: { A: { alias: "ana", despachados: 2, quemadas: 1 }, B: { alias: "beto", despachados: 3, quemadas: 0 } },
  carrera: {
    A: { pod: 2, llamas: 1, podMs: [61_000, 95_500], repasar: [
      { zona: "reactor", circuito: "fusible", fallos: 3, quemadas: 1, pods: [3, 1] },
      { zona: "radar", circuito: "led", fallos: 1, quemadas: 0 },
      { zona: "cabina", circuito: "cabina", fallos: 1, quemadas: 0 },
    ] },
    B: { pod: 3, llamas: 3, podMs: [10_000, 10_000, 10_000], repasar: [] },
  },
};

describe("carrera final y podio", () => {
  it("recortar: hasta 2 conceptos y «+N más» si hay más", () => {
    expect(recortar(["a", "b"])).toEqual(["a", "b"]);
    expect(recortar(["a", "b", "c", "d", "e"])).toEqual(["a", "b", "+3 más"]);
  });

  it("el End con carrera lleva a la carrera; sin carrera o anulada, a Fin", () => {
    expect(reducir(inicial(), END, 0).fase).toBe("carrera");
    expect(reducir({ ...inicial(), fase: "podio" }, END, 0).fase).toBe("podio");
    expect(reducir(inicial(), { ...END, carrera: undefined }, 0).fase).toBe("fin");
    expect(reducir(inicial(), { ...END, phase: "anulada" }, 0).fase).toBe("fin");
  });

  it("explica la decisión con los desempates del árbitro", () => {
    expect(decision(END)).toBe("Ganó beto.\nbeto completó los 3 niveles primero.");
    const tiempo = { ...END, reason: "tiempo" };
    expect(decision(tiempo)).toMatch(/completó más niveles/);
    expect(decision({ ...tiempo, score: { A: { alias: "ana", despachados: 2, quemadas: 1 }, B: { alias: "beto", despachados: 2, quemadas: 0 } } })).toMatch(/quemó menos/);
    expect(decision({ ...tiempo, winner: null })).toMatch(/^Empate/);
  });

  it("con niveles perdidos no dice «completó los 3 primero»: manda el desempate por niveles completados", () => {
    // A cierra los 3 primero pero perdió 2 por tiempo; gana B, que completó 2 y nunca llegó a 3
    const e: End = { ...END, winner: "B", score: { A: { alias: "ana", despachados: 3, quemadas: 0 }, B: { alias: "beto", despachados: 2, quemadas: 0 } },
      carrera: { A: { ...END.carrera!.A!, enojados: [1, 2] }, B: END.carrera!.B! } };
    expect(decision(e, "A")).toBe("Tu rival completó más niveles que tú.");
    expect(decision(e, "B")).toBe("Completaste más niveles que tu rival.");
  });

  it("con mi estación: un solo mensaje en segunda persona", () => {
    expect(decision(END, "B")).toBe("Completaste los 3 niveles primero.");
    expect(decision(END, "A")).toBe("Tu rival completó los 3 niveles primero.");
    expect(decision(END, "A")).not.toMatch(/beto|Ganó/);
  });

  it("podio: ganador primero, tiempo total solo de quien completó los 3 niveles («—» si no), limpios; qué repasar y pod más lento del jugador", () => {
    const p = podio(END, "A");
    expect(p.filas.map((x) => [x.puesto, x.alias, x.tiempo, x.limpios, x.yo])).toEqual([
      ["1.º", "beto", "0:30", 3, false],
      ["2.º", "ana", "—", 1, true],
    ]);
    // Una sola frase: el circuito más fallado y sus pods en orden.
    expect(p.repasar).toBe("- El fusible debe aguantar un poco más que el consumo (niveles 1 y 3)\n- Una resistencia mayor frena más la corriente");
    expect(podio(END, "A", [{ circuito: "luces", pod: 4 }]).repasar).toContain("Sin tiempo (nivel 4): practica Luces en paralelo");
    expect(p.podLento).toBe("Tu nivel más lento fue el 2 (1:35).");
    expect(podio(END, "B")).toMatchObject({ repasar: "Nada: todo salió a la primera." });
  });

  it("podio: sin fallos pero con pistas no dice «todo a la primera» ni cuenta esos niveles como limpios (prueba 15-dic)", () => {
    const p = podio(END, "B", [], [2, 3, 3]);
    expect(p.repasar).toBe("Sin fallos, pero usaste pistas (niveles 2 y 3): repítelo sin ellas.");
    expect(p.filas.find((x) => x.yo)!.limpios).toBe(1);
    expect(podio(END, "A", [], [2]).filas.find((x) => !x.yo)!.limpios).toBe(3); // las pistas son mías, no del rival
    expect(podio(END, "A", [], [1]).filas.find((x) => x.yo)!.limpios).toBe(1); // el nivel 1 ya tenía fallos: no resta dos veces
  });

  it("podio: perder sin fallos con pods sin terminar no dice «Nada»; con abandono del rival, sí", () => {
    const e: End = { ...END, carrera: { ...END.carrera!, A: { pod: 2, llamas: 1, podMs: [9_000], repasar: [] } }, score: { ...END.score, A: { alias: "ana", despachados: 1, quemadas: 0 } } };
    expect(podio(e, "A").repasar).toBe("Te faltaron 2 de 3 niveles: practica en APRENDER para ir más rápido.");
    expect(podio({ ...e, winner: "A", reason: "abandono" }, "A").repasar).toBe("Nada: todo salió a la primera.");
    const uno: End = { ...e, score: { ...END.score, A: { alias: "ana", despachados: 2, quemadas: 0 } } };
    expect(podio(uno, "A").repasar).toBe("Te faltó 1 de 3 niveles: practica en APRENDER para ir más rápido.");
  });

  it("podio: un nivel perdido por tiempo no cuenta como resuelto (ni tiempo total)", () => {
    const e: End = { ...END, score: { ...END.score, B: { alias: "beto", despachados: 3, quemadas: 0 } }, carrera: { ...END.carrera!, B: { ...END.carrera!.B!, enojados: [3] } } };
    expect(podio(e, "B").filas.find((x) => x.yo)).toMatchObject({ pods: 2, perdidos: 1, tiempo: "—" });
  });

  it("podio: un fallo de placa/cables nombra su concepto, nunca el del LED", () => {
    const cables = { luces: "paralelo", interruptor: "interruptor", fusible: "fusible", invertido: "polaridad", abierto: "circuito abierto" } as const;
    for (const [circuito, texto] of Object.entries(cables)) {
      const end: End = { ...END, carrera: { A: { pod: 4, llamas: 3, podMs: [1, 1, 1, 1], repasar: [{ zona: "cabina", circuito: circuito as keyof typeof cables, fallos: 1, quemadas: 0 }] } } };
      const r = podio(end, "A").repasar;
      expect(r).toContain(texto);
      expect(r).not.toMatch(/LED$|resistenc/i);
    }
  });

  it("podio: una resistencia y un pod enojado sin fallos", () => {
    const led = { ...END, carrera: { A: { pod: 1, llamas: 0, podMs: [1], repasar: [{ zona: "radar" as const, circuito: "led" as const, fallos: 2, quemadas: 0, pods: [2] }] } } };
    expect(podio(led, "A").repasar).toBe("Una resistencia mayor frena más la corriente: repasa el nivel 2");
    const tarde = { ...END, carrera: { A: { pod: 1, llamas: 0, podMs: [1], repasar: [], enojados: [4] } } };
    expect(podio(tarde, "A").repasar).toMatch(/El cliente se fue enojado en el nivel 4/);
  });

  it("podio: nivel 2 nombra su concepto", () => {
    const textos = { combinar: "paralelo", divisor: "divisor", protegido: "en serie" } as const;
    for (const [circuito, texto] of Object.entries(textos)) {
      const end: End = { ...END, carrera: { A: { pod: 4, llamas: 3, podMs: [1, 1, 1, 1], repasar: [{ zona: "radar", circuito: circuito as keyof typeof textos, fallos: 1, quemadas: 0 }] } } };
      expect(podio(end, "A").repasar).toContain(texto);
    }
  });

  it("podio: sin pods despachados,«qué repasar» manda a practicar", () => {
    const sin = { ...END, carrera: undefined, score: { ...END.score, A: { ...END.score.A!, despachados: 0 } } };
    expect(podio(sin, "A").repasar).toBe("No completaste ningún nivel. Entra en APRENDER y practica.");
  });

  it("utilidades", () => {
    expect(mmss(0)).toBe("0:00");
    expect(chasis(1)).toBe("pod1_cometa");
    expect(chasis(5)).toBe("pod5_raya");
  });

  it("mi carril usa mi mejor nave; sin ella, el pod que corre", () => {
    expect(chasisCarril(2, 4)).toBe("pod4_yunque");
    expect(chasisCarril(2, 0)).toBe("pod2_burbuja");
    expect(chasisCarril(3)).toBe("pod3_aguijon");
  });

  it("carrera contra tu récord: igualarlo gana; sin marca previa es el primero", () => {
    expect(contraRecord(180_000, 200_000)).toBe("gana");
    expect(contraRecord(200_000, 200_000)).toBe("gana");
    expect(contraRecord(200_001, 200_000)).toBe("pierde");
    expect(contraRecord(180_000)).toBe("primero");
  });
});


import { TXT, tarjetasRecompensa } from "../src/podio";

describe("tarjetas de recompensas y regla del podio", () => {
  const base = { xp: 80, insignias: [], rango: null, habilidades: [], naves: [] };
  it("la regla cabe en 3 líneas de 33 letras (escala 2 en 360 px: así no la tapa la nave del podio)", () => {
    for (const r of [TXT.regla, TXT.reglaCompuerta]) {
      const l = r.split("\n");
      expect(l).toHaveLength(3);
      expect(Math.max(...l.map((x) => x.length))).toBeLessThanOrEqual(33);
    }
    expect(TXT.reglaCompuerta).not.toMatch(/quem/); // en la compuerta no se quema nada
  });
  it("sin novedades hay una tarjeta; las insignias van al final y destacadas", () => {
    expect(tarjetasRecompensa(base)).toHaveLength(1);
    const t = tarjetasRecompensa({ ...base, naves: ["Raya"], nivel2: true, insignias: [{ id: "a", nombre: "A", descripcion: "x", cumple: () => true }] });
    expect(t.map((x) => !!x.destacada)).toEqual([false, true]); // nivel2 ya no da tarjeta: lo cuenta la insignia «Pod completo»
  });
  it("habilidades: sin estrellas no salen; con estrellas, «n de 3 estrellas» (no «n/3», que se leía como niveles)", () => {
    const c = (estrellas: number, antes: number) => ({ clave: "placa", nombre: "x", estrellas, antes });
    expect(tarjetasRecompensa({ ...base, habilidades: [c(0, 0)] })[0]!.titulo).toBe("Sin novedades");
    expect(tarjetasRecompensa({ ...base, habilidades: [c(1, 0), c(0, 1)] })[0]!.detalle).toBe("Conectar protoboard: 1 de 3 estrellas ↑, Conectar protoboard: 0 de 3 estrellas ↓. Cada fallo o pieza quemada baja estrellas. Acertar a la primera las sube."); // «0 de 3» dice por qué (15-dic)
    expect(tarjetasRecompensa({ ...base, habilidades: [c(3, 2)] })[0]!.detalle).toBe("Conectar protoboard: 3 de 3 estrellas ↑");
  });
  it("nunca pasa de 5 tarjetas y resume las insignias de más", () => {
    const ins = Array.from({ length: 7 }, (_, i) => ({ id: `i${i}`, nombre: `I${i}`, descripcion: "d", cumple: () => true }));
    const t = tarjetasRecompensa({ ...base, naves: ["R"], nivel2: true, insignias: ins });
    expect(t).toHaveLength(5);
    expect(t[4]!.titulo).toBe("Y 3 insignias más");
  });
});

describe("decision por abandono", () => {
  it("nombra al que abandonó, no mezcla desconexión", () => {
    const t = decision({ t: "end", phase: "fin", winner: "B", reason: "abandono", score: { A: { alias: "qa-a", despachados: 0, quemadas: 0 }, B: { alias: "qa-b", despachados: 1, quemadas: 0 } } } as never);
    expect(t).toBe("Ganó qa-b.\nqa-a abandonó la partida. ¡Ganas!");
    expect(t).not.toMatch(/señal/);
  });
});
