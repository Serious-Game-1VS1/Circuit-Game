import { describe, expect, it } from "vitest";
import { CABECERA_CSV, PREGUNTAS, cargarRegistro, etapa, filaCSV, guardarRegistro, puntaje, type Registro } from "../src/testAprendizaje";

const base: Registro = { alias: "Ana", perfil: ["no", "sí"], pre: [1, 3, 1, 0, null, 0], fechaPre: "2026-11-29", partidasPre: 0 };

describe("pre y post test", () => {
  it("claves del documento: pre B D B A C D, post C A D D B B", () => {
    const letras = (m: "pre" | "post") => PREGUNTAS[m].map((q) => "ABCD"[q.ok]).join("");
    expect(letras("pre")).toBe("BDBACD");
    expect(letras("post")).toBe("CADDBB");
    expect(puntaje("pre", [1, 3, 1, 0, 2, 3])).toBe(6);
    expect(puntaje("pre", base.pre)).toBe(4);
  });
  it("el postest se abre solo después de jugar, y una sola vez", () => {
    expect(etapa(null, 0)).toBe("pre");
    expect(etapa(base, 0)).toBe("jugar");
    expect(etapa(base, 1)).toBe("post");
    expect(etapa({ ...base, post: [] }, 1)).toBe("hecho");
  });
  it("se guarda por alias sin distinguir mayúsculas y sale como fila CSV sin fórmulas", () => {
    const m = new Map<string, string>(), disco = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
    expect(guardarRegistro(base, disco)).toBe(true);
    expect(cargarRegistro(" ana ", disco)?.alias).toBe("Ana");
    const fila = filaCSV({ ...base, post: [2, 0, 3, 3, 1, 1], fechaPost: "2026-11-29", percepcion: [5, 4, null], confuso: "=1+1; la placa" });
    expect(fila.startsWith("Ana;no;sí;4;6;2;5;4;;")).toBe(true);
    expect(fila).toContain('"\'=1+1; la placa"');
    expect(CABECERA_CSV.split(";")).toHaveLength(14);
  });
});
