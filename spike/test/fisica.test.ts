import { describe, expect, it } from "vitest";
import { corrienteLed, estadoLed, nuevoCapacitor, pasoCapacitor, seQuema, tau, T_HINCHA, VF } from "../src/engine/fisica";

const avanza = (c: ReturnType<typeof nuevoCapacitor>, e: Parameters<typeof pasoCapacitor>[1], s: number) => { let mA = 0; for (let k = 0, n = Math.round(s / e.dt); k < n; k++) ({ cap: c, mA } = pasoCapacitor(c, e)); return { c, mA }; };

describe("física compartida", () => {
  it("τ = R·C", () => { expect(tau(100, 1000)).toBeCloseTo(0.1); expect(tau(220, 470)).toBeCloseTo(0.1034); });
  it("LED: 5 V y 150 Ω = 20 mA; quema a más de 30 mA", () => {
    expect(corrienteLed(5, 150)).toBeCloseTo(20);
    expect(seQuema(30)).toBe(false); // justo 30 mA: aún no
    expect(seQuema(corrienteLed(5, 120))).toBe(false);
    expect(seQuema(corrienteLed(5, 99))).toBe(true);
    expect(estadoLed(corrienteLed(5, 100))).toBe("brillante");
    expect(estadoLed(31)).toBe("quemado");
  });
  it("estados del LED", () => {
    expect([0, 5, 15, 25].map((m) => estadoLed(m))).toEqual(["apagado", "tenue", "encendido", "brillante"]);
    expect(estadoLed(10, true)).toBe("quemado");
  });
  it("1000 µF / 100 Ω a 5 V: en τ=0,1 s llega al 63 %; en 5τ casi 5 V", () => {
    const e = { energizado: true, r: 150, ledOk: true, dt: 0.01 };
    expect(avanza(nuevoCapacitor(1000), e, 0.1).c.vc).toBeCloseTo(5 * (1 - Math.exp(-1)), 1);
    expect(avanza(nuevoCapacitor(1000), e, 0.5).c.vc).toBeGreaterThan(4.9);
  });
  it("al abrir, descarga por R+LED con τ=(R+RC)·C y el LED se apaga cerca de VF", () => {
    const c0 = { ...nuevoCapacitor(1000), vc: 5 };
    const e = { energizado: false, r: 150, ledOk: true, dt: 0.01 };
    const r = pasoCapacitor(c0, e);
    expect(r.mA).toBeCloseTo(((5 - VF) / 250) * 1000); // 12 mA: el LED sigue un momento
    const t = avanza(c0, e, tau(250, 1000)); // un τ: VF + (5-VF)/e
    expect(t.c.vc).toBeCloseTo(VF + (5 - VF) * Math.exp(-1), 1);
    expect(avanza(c0, e, 3).c.vc).toBeGreaterThanOrEqual(VF);
  });
  it("sin LED o sin R no descarga por el LED (queda cargado) y dt grande es estable", () => {
    expect(pasoCapacitor({ ...nuevoCapacitor(100), vc: 4 }, { energizado: false, r: 0, ledOk: true, dt: 1 }).cap.vc).toBe(4);
    expect(pasoCapacitor(nuevoCapacitor(1), { energizado: true, r: 150, ledOk: true, dt: 100 }).cap.vc).toBeCloseTo(5);
  });
  it("invertido y energizado >0,6 s se hincha; sin energía no", () => {
    const e = { energizado: true, r: 150, ledOk: true, dt: 0.1 };
    expect(avanza(nuevoCapacitor(470, true), e, T_HINCHA - 0.1).c.hinchado).toBe(false);
    const h = avanza(nuevoCapacitor(470, true), e, 1).c;
    expect(h.hinchado).toBe(true); expect(h.vc).toBe(0);
    expect(avanza(nuevoCapacitor(470, true), { ...e, energizado: false }, 5).c.hinchado).toBe(false);
    expect(avanza(nuevoCapacitor(470), e, 5).c.hinchado).toBe(false); // bien puesto: nunca
  });
});

describe("estadoLed y el juez usan los mismos cortes", () => {
  it("de 0 a 40 mA la pantalla dice lo mismo que zonaLuz (5 V y 330 Ω = 9,1 mA: tenue / poca)", async () => {
    const { zonaLuz } = await import("../src/engine/ejercicios/comun");
    const vista = { apagado: "poca", tenue: "poca", encendido: "justa", brillante: "mucha", quemado: "quema" } as const;
    for (let m = 0; m <= 40; m += 0.05) expect(vista[estadoLed(m)], String(m)).toBe(zonaLuz(m));
    expect(estadoLed(corrienteLed(5, 330))).toBe("tenue");
  });
});
