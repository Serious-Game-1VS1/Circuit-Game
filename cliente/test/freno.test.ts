import { describe, expect, it } from "vitest";
import { evaluarFreno, sortearFreno } from "../../spike/src/engine/ejercicios";
import { jugadaOla, lecturaVigente, mascara, ohmTexto, rangoR, serieOhm, sumaTexto } from "../src/retos/freno";

describe("pod 5: lógica pura de la vista", () => {
  it("las resistencias en serie se suman y la máscara usa el bit 0 para la primera", () => {
    expect(mascara([true, false, true])).toBe(5);
    expect(serieOhm([180, 330, 220], 5)).toBe(400);
    expect(sumaTexto([180, 330, 220], 5)).toBe("180 + 220 = 400 Ω");
    expect(sumaTexto([180, 330, 220], 2)).toBe("330 Ω");
    expect(sumaTexto([180, 330, 220], 0)).toBe("solo cable");
  });
  it("ley de Ohm con el LED y margen de 10 a 20 mA", () => {
    expect(ohmTexto(9, 550)).toBe("I = (9 − 2) ÷ 550 = 12,7 mA");
    expect(rangoR(9)).toEqual([350, 700]);
  });
  it("la jugada que sale de la vista la entiende el árbitro", () => {
    const e = sortearFreno(Math.random, 1), dentro = [true, false, true];
    const j = jugadaOla(1, dentro, e.pedido);
    expect(j).toBe(`w:1:5:${e.pedido.join()}`);
    expect(["correcto", "poco", "demasiado", "se quema"]).toContain(evaluarFreno(e, j));
    expect(evaluarFreno(e, jugadaOla(1, dentro, [e.pedido[0]! + 10, e.pedido[1]!, e.pedido[2]!]))).toBe("mal");
  });
  it("la lectura de una ola no vale cuando la pila sube de voltaje", () => {
    expect(lecturaVigente([4.5, 9, 12], 0, 1)).toBe(false);
    expect(lecturaVigente([4.5, 9, 12], 2, 2)).toBe(true); // última ola: sigue la misma pila
  });
});
