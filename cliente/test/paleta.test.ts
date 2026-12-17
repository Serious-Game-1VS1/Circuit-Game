import { describe, expect, it } from "vitest";
import { CSS, RAMPAS } from "../src/paleta";
// @ts-ignore el proyecto no trae @types/node y vitest vacía los .css importados (ni con ?raw)
import { readFileSync } from "node:fs";

// paleta.ts es la fuente de verdad; retos.css solo la copia en variables.
const css: string = readFileSync(new URL("../src/retos/retos.css", import.meta.url), "utf8");
const v = (nombre: string) => new RegExp(`--${nombre}:(#[0-9a-f]{6});`).exec(css)?.[1];

describe("paleta única", () => {
  it("las variables de retos.css son los colores de paleta.ts", () => {
    const mapa = { noche: "noche", panel: "pizarra", claro: "marfil", gris: "niebla", aviso: "ambar", bien: "salvia", mal: "coral" } as const;
    for (const [variable, color] of Object.entries(mapa)) expect(v(variable), variable).toBe(CSS[color]);
  });
  it("las rampas por material están en retos.css con los mismos tonos", () => {
    for (const [material, tonos] of Object.entries(RAMPAS)) for (const [tono, hex] of Object.entries(tonos)) expect(v(`${material}-${tono}`), `${material}-${tono}`).toBe(hex);
  });
});
