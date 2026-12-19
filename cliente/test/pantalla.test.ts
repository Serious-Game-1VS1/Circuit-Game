import { describe, expect, it } from "vitest";
import { avisoLeido, avisoVivo, despachable, inicial, textoRechazo, reducir, reloj, textoFin, textoRival, textoTu, validarEntrada, xNave } from "../src/pantalla";
import { PROTOCOL_VERSION, type ServerMsg } from "../../spike/src/protocol";

describe("start tras una práctica", () => {
  it("borra el end anterior para que suenen ganaste/perdiste en el duelo siguiente", () => {
    const end = { t: "end", phase: "fin", winner: "A", reason: "", score: {} } as const;
    const tras = reducir({ ...inicial(), practica: true }, end, 0);
    expect(tras.end).toBeDefined();
    const p = reducir(tras, { t: "start", despachados: 0, total: 5, pod: { numero: 1, zonas: [] }, rival: null, restanteMs: 1000 } as never, 0);
    expect(p.end).toBeUndefined();
  });
});

describe("lógica de pantalla", () => {
  it("valida código (6) y alias (1–12)", () => {
    expect(validarEntrada("ab12cd", "ana")).toBeNull();
    expect(validarEntrada("ab12c", "ana")).toMatch(/código/);
    expect(validarEntrada("ab12cd", "   ")).toMatch(/alias/);
    expect(validarEntrada("ab12cd", "trece_letras!")).toMatch(/alias/);
  });

  it("si la cuenta se cancela, vuelve a la sala", () => {
    const p = reducir({ ...inicial(), fase: "cuenta" }, { t: "lobby", phase: "esperando", players: [] }, 0);
    expect(p.fase).toBe("sala");
  });

  it("texto del rival sin piezas ni soluciones", () => {
    expect(textoRival({ alias: "beto", despachados: 2, estado: "sin-conexion" })).toBe("RIVAL 2/5");
    expect(textoRival({ alias: "beto", despachados: 2, estado: "penalizado" }, 5, "dificil")).toBe("BOT DURO 2/5");
    expect(textoRival(null)).toBe("RIVAL 0/5");
    expect(textoTu(3)).toBe("TÚ 3/5");
  });
  it("avisa en cuanto el rival termina primero (no en práctica ni si ya terminaste)", () => {
    const rival = (n: number): ServerMsg => ({ t: "rival", alias: "beto", despachados: n, estado: "reparando" });
    const p = { ...inicial(), fase: "taller" as const, despachados: 4, total: 5 };
    expect(reducir(p, rival(5), 0).aviso).toBe("beto terminó sus 5 niveles primero: la partida terminó.");
    expect(reducir(p, rival(4), 0).aviso).toBeNull();
    expect(reducir({ ...p, practica: true }, rival(5), 0).aviso).toBeNull();
    expect(reducir({ ...p, despachados: 5 }, rival(5), 0).aviso).toBeNull();
  });

  it("reloj mm:ss que no baja de cero", () => {
    const p = { ...inicial(), terminaEn: 65_000 };
    expect(reloj(p, 0)).toBe("1:05");
    expect(reloj(p, 99_000)).toBe("0:00");
  });

  it("el 'espera N s' del bloqueo descuenta en vivo y desaparece al terminar", () => {
    const p = reducir(inicial(), { t: "reject", seq: 1, t0: 0, reason: "quemada", waitMs: 5000 }, 0);
    expect(avisoVivo(p, 0)).toBe("Pieza quemada: espera 5 s");
    expect(avisoVivo(p, 3200)).toBe("Pieza quemada: espera 2 s");
    expect(avisoVivo(p, 5000)).toBe("Pieza quemada: ya puedes volver a probar");
    const q = { ...p, aviso: "El LED casi no brilla · espera 2 s", esperaHasta: 2000 };
    expect(avisoVivo(q, 1500)).toBe("El LED casi no brilla · espera 1 s");
    expect(avisoVivo(q, 2000)).toBe("El LED casi no brilla");
    expect(avisoVivo({ ...q, aviso: "Espera 2 s y vuelve a probar" }, 2000)).toBe("Ya puedes volver a probar");
  });

  it("al reconectar en el taller, el welcome no devuelve a la sala", () => {
    const p = reducir({ ...inicial(), fase: "taller" }, { t: "welcome", station: "B", alias: "beto" }, 0);
    expect(p.fase).toBe("taller");
  });

  it("en práctica el welcome no pasa por la Sala; en duelo sí", () => {
    const w = { t: "welcome", station: "A", alias: "ana" } as const;
    expect(reducir({ ...inicial(), practica: true }, w, 0).fase).toBe("entrar");
    expect(reducir(inicial(), w, 0).fase).toBe("sala");
  });

  it("empate y anulada", () => {
    expect(textoFin({ t: "end", phase: "fin", winner: null, reason: "tiempo", score: {} }, "A").titulo).toBe("Empate");
    expect(textoFin({ t: "end", phase: "anulada", winner: null, reason: "x", score: {} }, "A").titulo).toBe("Partida anulada");
  });

  const pod = { numero: 2, zonas: [
    { zona: 0, nombre: "radar" as const, circuito: "led" as const, volts: 9, opciones: ["220", "1000", "470"], reparada: false },
    { zona: 3, nombre: "reactor" as const, circuito: "fusible" as const, volts: 9, opciones: ["3", "0.5", "1"], reparada: true },
  ] };
  const taller = { ...inicial(), fase: "taller" as const, despachados: 1, pod };

  it("rechazo sin cambios con dirección", () => {
    expect(textoRechazo("sin-cambios", 0)).toBe("Nada cambió. Cambia una pieza o un cable.");
    expect(textoRechazo("enfriamiento", 3000, "Esa zona ya está reparada.")).toBe("Esa zona ya está reparada.");
  });

  it("al reparar la última zona 'Despachar' se activa; el contador sube solo con la confirmación del árbitro", () => {
    expect(despachable(taller)).toBe(false);
    const hecho = { ...pod, zonas: pod.zonas.map((z) => ({ ...z, reparada: true })) };
    const p = reducir(taller, { t: "result", seq: 1, t0: 0, zona: 0, veredicto: "correcto", waitMs: 0, despachados: 1, pod: hecho }, 0);
    expect(p).toMatchObject({ despachados: 1, aviso: "¡Pod reparado!" });
    expect(despachable(p)).toBe(true);
    expect(despachable({ ...p, despachando: true })).toBe(false); // sin doble envío mientras espera
    const sig = { numero: 3, zonas: [{ ...pod.zonas[0]!, zona: 1, nombre: "cabina" as const, circuito: "cabina" as const }] };
    const q = reducir({ ...p, despachando: true }, { t: "despachado", seq: 2, t0: 0, despachados: 2, pod: sig }, 0);
    expect(q).toMatchObject({ pod: sig, aviso: "¡Pod despachado!", vistas: {}, despachados: 2, despachando: false });
    const r = reducir({ ...p, despachando: true }, { t: "reject", seq: 2, t0: 0, reason: "faltan zonas por reparar", waitMs: 0 }, 0);
    expect(r).toMatchObject({ despachados: 1, despachando: false, aviso: "Faltan zonas por reparar" });
  });

  it("el start guarda el nivel y limpia lo del pod anterior", () => {
    const p = reducir({ ...taller, despachando: true }, { t: "start", restanteMs: 1000, despachados: 1, total: 5, nivel: 2, demo: false, pod, rival: null }, 0);
    expect(p).toMatchObject({ nivel: 2, despachando: false, vistas: {} });
  });
  it("la lectura del multímetro solo se guarda: no toca aviso, bloqueo ni veredictos", () => {
    const p = { ...inicial(), fase: "taller" as const, aviso: "¡Correcto!", esperaHasta: 5 };
    const q = reducir(p, { t: "medida", seq: 4, t0: 0, zona: 1, modo: "continuidad", punto: "carga1", pasa: true }, 100);
    expect(q).toEqual({ ...p, medida: { t: "medida", seq: 4, t0: 0, zona: 1, modo: "continuidad", punto: "carga1", pasa: true } });
  });

});

describe("ronda del 30-oct: versión de protocolo y rechazos sin espera", () => {
  const w = { t: "welcome", station: "A", alias: "ana" } as const;
  it("avisa si el árbitro no manda versión (anterior) o manda otra; con la misma, nada", () => {
    expect(reducir(inicial(), w, 0).versionAviso).toMatch(/recarga la página/);
    expect(reducir(inicial(), { ...w, version: 99 }, 0).versionAviso).toMatch(/Versión distinta/);
    expect(reducir(inicial(), { ...w, version: 1 }, 0).versionAviso).toBeDefined();
    const ok = reducir(inicial(), { ...w, version: PROTOCOL_VERSION }, 0);
    expect(ok.versionAviso).toBeUndefined();
    expect(ok.fase).toBe("sala"); // compatible: la partida sigue su curso
    expect(reducir(inicial(), { ...w, version: 99 }, 0).fase).toBe("sala"); // incluso con aviso no se rompe nada
  });
  it("un Reject sin espera (medir ocupado) no borra el enfriamiento en curso; uno con espera sí lo fija", () => {
    const base = { ...inicial(), esperaHasta: 9000 };
    const ocupado = reducir(base, { t: "reject", seq: 1, t0: 0, reason: "el multímetro sigue midiendo", waitMs: 0 }, 2000);
    expect(ocupado.esperaHasta).toBe(9000);
    expect(reducir(base, { t: "reject", seq: 1, t0: 0, reason: "enfriamiento", waitMs: 4000 }, 2000).esperaHasta).toBe(6000);
  });
});

describe("carrera en la cabecera", () => {
  it("la nave avanza de la salida a la meta sin salirse del carril", () => {
    expect([xNave(0), xNave(1), xNave(5), xNave(9), xNave(-1)]).toEqual([52, 92, 250, 250, 52]);
    expect(xNave(1, 1)).toBe(250);
  });
});

describe("aviso del menú", () => {
  it("cambiar de panel lo da por leído; montar el menú o quedarse en el mismo, no", () => {
    const main = null, codigo = {};
    expect(avisoLeido(true, codigo, main)).toBe(true); // VOLVER tras «El código tiene 6 letras o números»
    expect(avisoLeido(true, main, codigo)).toBe(true); // abrir LOGROS o JUGAR con un aviso en el menú
    expect(avisoLeido(true, codigo, codigo)).toBe(false);
    expect(avisoLeido(false, main, codigo)).toBe(false); // el menú abre un panel al montarse: el aviso aún no se vio
  });
});
