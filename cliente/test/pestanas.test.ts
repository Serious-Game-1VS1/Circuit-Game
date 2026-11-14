import { describe, expect, it } from "vitest";
import type { Circuito, PodView, ZonaNombre } from "../../spike/src/protocol";
import { NOMBRE_MECANICA, nombreZona, pestanasZonas } from "../src/pestanas";

const zona = (z: number, nombre: ZonaNombre, circuito: Circuito, reparada = false) => ({ zona: z, nombre, circuito, volts: 9, opciones: [], reparada });

describe("pestañas de zona", () => {
  it("con una sola zona no hay pestañas", () => {
    expect(pestanasZonas({ numero: 1, zonas: [zona(2, "turbina", "led")] }, 2)).toEqual([]);
  });

  it("solo salen las zonas del pod, nombradas por su mecánica (no por el nombre fijo de la zona)", () => {
    const pod: PodView = { numero: 4, zonas: [zona(3, "reactor", "fusible"), zona(0, "radar", "cadena", true), zona(2, "turbina", "led")] };
    const t = pestanasZonas(pod, 2);
    expect(t.map((x) => [x.zona, x.texto, x.estado, x.reparada])).toEqual([
      [0, "Cadena", "reparada", true], [2, "LED", "activa", false], [3, "Fusible", "alerta", false],
    ]);
    expect(t.every((x) => x.sprite !== "")).toBe(true);
  });

  it("la zona abierta y reparada sigue llevando la marca ✓", () => {
    const pod: PodView = { numero: 4, zonas: [zona(0, "radar", "led", true), zona(1, "cabina", "cabina")] };
    expect(pestanasZonas(pod, 0)[0]).toMatchObject({ estado: "activa", reparada: true });
  });

  it("sin pista: ni mecánica, ni ícono, ni estados", () => {
    const pod: PodView = { numero: 4, zonas: [zona(0, "radar", "led", true), zona(1, "cabina", "cabina")] };
    expect(pestanasZonas(pod, 1, true).map((x) => [x.texto, x.sprite, x.estado, x.reparada])).toEqual([["Zona A", "", "inactiva", false], ["Zona B", "", "activa", false]]);
  });

  it("dos o tres zonas de la misma mecánica se distinguen por letra, nunca por número (pestañas y avisos usan el mismo nombre)", () => {
    const pod: PodView = { numero: 4, zonas: [zona(0, "radar", "cadena"), zona(2, "turbina", "cadena"), zona(3, "reactor", "fusible")] };
    expect(pod.zonas.map((z) => nombreZona(pod, z))).toEqual(["Cadena A", "Cadena B", "Fusible"]);
    expect(pestanasZonas(pod, 0).map((t) => t.texto)).toEqual(["Cadena A", "Cadena B", "Fusible"]);
    const tres: PodView = { numero: 5, zonas: [zona(0, "radar", "led"), zona(1, "cabina", "led"), zona(2, "turbina", "led")] };
    expect(pestanasZonas(tres, 1).map((t) => t.texto)).toEqual(["LED A", "LED B", "LED C"]);
    expect(pestanasZonas(tres, 1).some((t) => /\d/.test(t.texto))).toBe(false);
  });

  it("todo circuito tiene nombre corto (cabe en la pestaña)", () => {
    for (const n of Object.values(NOMBRE_MECANICA)) expect(n.length).toBeLessThanOrEqual(9);
    expect(Object.keys(NOMBRE_MECANICA)).toHaveLength(15); // las 14 familias (con «perilla») + «diagnostico»
  });
});
