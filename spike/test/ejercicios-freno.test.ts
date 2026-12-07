import { describe, expect, it } from "vitest";
import { candidatosFreno, evaluarFreno, leerFreno, sortearFreno } from "../src/engine/ejercicios/freno.js";

const rng = (s: number) => () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);

describe("freno (pod 5, por olas)", () => {
  for (const nivel of [0, 1, 2]) {
    it(`nivel ${nivel}: 2000 sorteos resolubles y deterministas`, () => {
      for (let s = 0; s < 2000; s++) {
        const e = sortearFreno(rng(s), nivel);
        expect(e).toEqual(sortearFreno(rng(s), nivel));
        expect(e.olas).toEqual([4.5, 9, 12]);
        const c = candidatosFreno(e);
        expect(c.slice(0, 3).map((j) => evaluarFreno(e, j))).toEqual(["correcto", "correcto", "correcto"]);
        expect(c.slice(3).map((j) => evaluarFreno(e, j))).not.toContain("correcto");
      }
    });
  }
  it("basura da null", () => {
    const e = sortearFreno(rng(1), 0);
    for (const j of ["", "w", "w:3:1:1,2,3", "w:0:0:1,2,3", "w:0:8:1,2,3", "w:0:1:1,2", "ok:1,2,3:90", "w:0:1:a,b,c", "w:0:1:1,2,3,4"]) expect(evaluarFreno(e, j), j).toBeNull();
    expect(leerFreno("w:1:5:180,330,220#7")).toEqual({ ola: 1, mask: 5, rs: [180, 330, 220] });
  });
  it("física: serie, zonas y pintado", () => {
    const e = { tipo: "freno" as const, nivel: 0, pedido: [180, 330, 220], olas: [4.5, 9, 12], dur: 10, aviso: true };
    const w = (k: number, m: number, rs = "180,330,220") => `w:${k}:${m}:${rs}#1`;
    expect(evaluarFreno(e, w(0, 1))).toBe("correcto"); // 2,5 V / 180 = 13,9 mA
    expect(evaluarFreno(e, w(0, 7))).toBe("poco"); // 730 Ω
    expect(evaluarFreno(e, w(1, 6))).toBe("correcto"); // 550 Ω: 12,7 mA
    expect(evaluarFreno(e, w(1, 1))).toBe("se quema"); // 7/180 = 39 mA
    expect(evaluarFreno(e, w(2, 1))).toBe("se quema");
    expect(evaluarFreno(e, w(2, 2))).toBe("se quema"); // 10/330 = 30,3 mA
    expect(evaluarFreno(e, w(1, 3))).toBe("correcto"); // 510 Ω
    expect(evaluarFreno(e, w(0, 2))).toBe("poco"); // 2,5/330 = 7,6 mA
    expect(evaluarFreno(e, w(0, 1, "1800,330,220"))).toBe("mal"); // pintó otra cosa
  });
});
