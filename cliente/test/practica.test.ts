import { describe, expect, it, vi } from "vitest";
import { PROTOCOL_VERSION, type ServerMsg } from "../../spike/src/protocol";
import { MECANICAS } from "../../spike/src/engine/ejercicios";
import { ContraBotTransport } from "../src/contraBot";
import { PracticaTransport } from "../src/practica";

describe("práctica y bot", () => {
  it("la mecánica elegida con sus 3 niveles en orden (pods 1-3 = niveles 0-2)", () => {
    for (const m of MECANICAS) {
      for (const pods of [new PracticaTransport(m, 77).arbiter.pods, new ContraBotTransport(m, 77).arbiter.pods]) {
        expect(pods).toHaveLength(3);
        expect(pods.every((p) => p.zonas.length === 1 && p.zonas[0]!.circuito === m && p.zonas[0]!.ej?.tipo === m)).toBe(true);
        expect(pods.map((p) => p.zonas[0]!.ej!.nivel)).toEqual([0, 1, 2]);
      }
    }
  });
  it("la práctica manda el ejercicio y nunca la solución", async () => {
    vi.useRealTimers();
    const msgs: ServerMsg[] = [];
    const tr = new PracticaTransport("placa", 5);
    tr.onMessage = (m) => msgs.push(m as ServerMsg);
    await tr.join();
    tr.send({ t: "hello", alias: "ana", version: PROTOCOL_VERSION });
    await Promise.resolve();
    const start = msgs.find((m) => m.t === "start")!;
    expect(start).toMatchObject({ mecanica: "placa", total: 3 });
    expect(start.t === "start" && start.pod.zonas[0]!.reto).toBeTruthy();
    expect(JSON.stringify(start)).not.toMatch(/solucion|trampas/);
    await tr.close();
  });
});
