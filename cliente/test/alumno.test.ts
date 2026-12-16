import { describe, expect, it } from "vitest";
import { aliasDeAlumno, aplicarAlumno, cargarPerfil, perfilNuevo } from "../src/perfil";
import { validAlias } from "../../spike/src/protocol";

describe("aplicarAlumno", () => {
  it("usa el alias del alumno si cabe y guarda alumnoId", () => {
    const p = aplicarAlumno(perfilNuevo("x"), { id: "a1", nombre: "Ana Pérez", alias: "Ana" });
    expect(p.alias).toBe("Ana");
    expect(p.alumnoId).toBe("a1");
  });
  it("abrevia nombres largos a un alias válido", () => {
    expect(aliasDeAlumno({ nombre: "Ana Pérez" })).toBe("Ana Pérez");
    expect(aliasDeAlumno({ nombre: "Ana Patricia Rodríguez" })).toBe("Ana P.");
    for (const n of ["Maximiliano Alejandro Ruiz", "Maximilianoalejandrodelosángeles", "  ", "Ana María de la Cruz Pérez"]) expect(validAlias(aliasDeAlumno({ nombre: n }))).toBe(true);
    expect(aliasDeAlumno({ nombre: "Maximiliano Alejandro Ruiz" })).toBe("Maximilia A.");
  });
  it("perfil viejo sin alumnoId sigue cargando", () => {
    const mem = { getItem: () => JSON.stringify({ xp: 5 }), setItem: () => {} };
    expect(cargarPerfil("viejo", mem).alumnoId).toBeUndefined();
    expect(cargarPerfil("viejo", { ...mem, getItem: () => JSON.stringify({ alumnoId: "a1" }) }).alumnoId).toBe("a1");
  });
});
