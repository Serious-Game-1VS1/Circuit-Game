import { describe, expect, it, vi } from "vitest";
import { hayVisita } from "../src/retos/entornos";

describe("easter egg de la esclusa", () => {
  it("sortea 10 % una sola vez por apertura y se olvida al cerrar", () => {
    const azar = vi.fn().mockReturnValueOnce(0.0999).mockReturnValueOnce(0.1);
    hayVisita(false, azar);
    expect([hayVisita(true, azar), hayVisita(true, azar)]).toEqual([true, true]);
    expect(azar).toHaveBeenCalledTimes(1);
    expect(hayVisita(false, azar)).toBe(false);
    expect([hayVisita(true, azar), hayVisita(true, azar)]).toEqual([false, false]);
    expect(azar).toHaveBeenCalledTimes(2);
  });
});
