import { describe, expect, it } from "vitest";
import { bienConectado, CAMINO, pistaPlaca } from "../src/pistaPlaca";
import { decodificar, rama, trasFusible, unir, type Montaje3 } from "../../spike/src/engine/placa3";

const S = "S:int:1", M = "M:motor:1", L = "L:rojo:1", R = "R:560:1", F1 = "F:foco:1", F2 = "F:foco:2";
const m = (t: string, ids: string[]) => decodificar(t, ids) as Montaje3;

describe("pista de la placa: dice qué está mal sin decir el agujero", () => {
  it("pieza que falta, sin cables y camino al − que falta", () => {
    expect(pistaPlaca(rama([S, M], 0), "motor")).toMatch(/^Paso 1: toca la pestaña RESIS\. .*arrastra la resistencia/);
    expect(pistaPlaca(m(`${F1}@0,0;${F2}@0,5|`, [F1, F2]), "luces")).toMatch(/^Paso 2: toca la pestaña CABLES/);
    expect(pistaPlaca(m(`${F1}@0,0;${F2}@0,5|+0>0,4;+1>0,9`, [F1, F2]), "luces")).toMatch(/falta el cable de regreso/);
  });
  it("con la otra rama completa, a la resistencia sin retorno le falta el cable de regreso (no «cruza» por la batería)", () => {
    const motor = rama([S, M], 0), r = m(`${R}@0,5;${L}@1,6|+2>0,6`, [R, L]);
    expect(pistaPlaca(unir(motor, r), "motor")).toMatch(/^El LED: falta el cable de regreso/); // la pata suelta es la del LED, no la de la resistencia
  });
  it("focos bien puestos: no habla de LED ni de resistencia; LED al revés: dice que lo gire", () => {
    const focos = pistaPlaca(unir(rama([F1], 0), rama([F2], 1)), "luces");
    expect(focos).toBe("Está bien conectado. Pulsa CHECK.");
    expect(pistaPlaca(unir(rama([S, M], 0), rama([R, L], 1, [L])), "motor")).toMatch(/al revés/);
  });
  it("en fila, señala la pieza que está al revés y no la primera apagada", () => {
    const L2 = "L:rojo:2", D = "D:1N4007:1";
    expect(pistaPlaca(rama([R, L, L2], 0, [L2]), "serie2")).toMatch(/^El LED de más abajo está al revés/);
    expect(pistaPlaca(rama([R, L, L2], 0, [L]), "serie2")).toMatch(/^El LED de más arriba está al revés/);
    expect(pistaPlaca(rama([R, D, L], 0, [D]), "protegido")).toMatch(/^El diodo está al revés/);
    expect(pistaPlaca(rama([R, L, L2], 0, [L, L2]), "serie2")).toMatch(/puede estar al revés/);
  });
  it("interruptor directo del + al − es un corto; suelto, nunca se le manda a las barras", () => {
    const corto = m(`${S}@0,0|+0>0,4;1,4>-2`, [S]);
    expect(pistaPlaca(unir(corto, m(`${M}@2,0;${R}@0,5;${L}@1,6|`, [M, R, L])), "motor")).toMatch(/^¡Corto!/);
    expect(pistaPlaca(m(`${S}@0,0;${M}@2,0;${R}@0,5;${L}@1,6|`, [S, M, R, L]), "motor")).not.toMatch(/barra azul|al − \(azul\)$/);
  });
  it("focos en fila y corto", () => {
    expect(pistaPlaca(rama([F1, F2], 0), "luces")).toMatch(/uno detrás del otro/);
    expect(pistaPlaca(m("|+0>-0", []), "luces")).toMatch(/corto/); // el corto se avisa aunque falten piezas
    expect(pistaPlaca(m(`${F1}@0,0;${F2}@0,5|+0>-0`, [F1, F2]), "luces")).toMatch(/corto/);
  });
  it("motor: LED sin resistencia y el interruptor en la rama equivocada", () => {
    expect(pistaPlaca(unir(rama([S, M], 0), rama([R, L], 1)), "motor")).toMatch(/^Está bien conectado/); // montaje bueno: solo queda el valor
    expect(pistaPlaca(unir(rama([S, M], 0), rama([L], 1), m(`${R}@2,5|+2>2,6;3,6>-7`, [R])), "motor")).toMatch(/recibe toda la energía/);
    expect(pistaPlaca(unir(rama([M], 0), rama([S, R, L], 1)), "motor")).toMatch(/no apaga el motor/);
  });
  it("fusible solo en la rama del LED; con dos fallos añade el camino", () => {
    expect(pistaPlaca(unir(rama([S, M], 0), rama(["U:0.5:1", R, L], 1)), "proteccion")).toMatch(/no pasa por el fusible/);
    expect(pistaPlaca(trasFusible("U:0.1:1", S, M, R, L), "proteccion")).toMatch(/muy chico y se quema/);
    expect(pistaPlaca(rama([F1, F2], 0), "luces", 2)).toContain(CAMINO.luces);
  });
});

describe("pista de la placa: errores presentes antes de dictar pasos", () => {
  it("LED con muy poca resistencia: no dice «bien conectado»; pieza que no se pide: sobra", () => {
    const mucha = pistaPlaca(rama(["R:100:1", L], 0), "led");
    expect(mucha).toMatch(/¡MUCHA!.*más ohmios/);
    expect(bienConectado(mucha)).toBe(false);
    expect(pistaPlaca(rama([F1], 0), "motor")).toMatch(/no pide el foco/);
  });
});
