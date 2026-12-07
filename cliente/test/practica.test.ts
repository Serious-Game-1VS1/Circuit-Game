import { describe, expect, it, vi } from "vitest";
import { PROTOCOL_VERSION, type ServerMsg } from "../../spike/src/protocol";
import { ContraBotTransport } from "../src/contraBot";
import { PracticaTransport } from "../src/practica";

describe("práctica y bot", () => {
  it("5 pods de ejercicios, una mecánica cada uno y en orden fijo", () => {
    for (const nivel of [1, 2, 3] as const) {
      for (const pods of [new PracticaTransport(nivel, 77).arbiter.pods, new ContraBotTransport(nivel, 77).arbiter.pods]) {
        expect(pods).toHaveLength(5);
        expect(pods.every((p) => p.zonas.length === 1 && p.zonas[0]!.ej?.tipo === p.zonas[0]!.circuito)).toBe(true);
        expect(pods.map((p) => p.zonas[0]!.circuito)).toEqual(["reparar", "medir", "voltaje", "armar", "freno"]);
      }
    }
  });
  it("la práctica manda el ejercicio y nunca la solución ni la falla", async () => {
    vi.useRealTimers();
    const msgs: ServerMsg[] = [];
    const tr = new PracticaTransport(3, 5);
    tr.onMessage = (m) => msgs.push(m as ServerMsg);
    await tr.join();
    tr.send({ t: "hello", alias: "ana", version: PROTOCOL_VERSION });
    await Promise.resolve();
    const start = msgs.find((m) => m.t === "start")!;
    expect(start.t === "start" && start.pod.zonas[0]!.reto).toBeTruthy();
    expect(JSON.stringify(start)).not.toMatch(/solucion|falla/);
    await tr.close();
  });
});
