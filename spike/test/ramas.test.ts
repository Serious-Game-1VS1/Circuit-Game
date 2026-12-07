import { expect, it } from "vitest";
import { medir } from "../src/engine/medir";
import { generar, podsRival, validarPartida } from "../src/engine/generador";

it("duelo mixto 1739295485 con Diagnóstico: el rival recibe su zona en dos ramas (antes se agotaban los intentos)", () => {
  const s = 1739295485, a = generar(s, "mixto", false, true);
  expect(validarPartida(podsRival(a, s, "mixto"), "mixto", false, true)).toBeNull();
});
it("dos ramas: el LED abierto de abajo no pasa; la rama de arriba se mide normal", () => {
  const z = { circuito: "diagnostico" as const, volts: 9, cadena: ["r470", "led", "r220", "led", "r220"], muerta: 4, averia: "abierto" as const, rama: 3 };
  expect(medir(z, "ninguna", "continuidad", "t4")).toMatchObject({ pasa: false });
  expect(medir(z, "ninguna", "continuidad", "t3")).toMatchObject({ pasa: true, ohmios: 220 });
  expect(medir(z, "ninguna", "tension", "t1")!).toMatchObject({ tension: "parte" }); // arriba circula corriente
  expect(medir(z, "ninguna", "tension", "t4")!).toMatchObject({ tension: "toda" });
});
