import { beforeEach, describe, expect, it, vi } from "vitest";
import { Arbiter } from "../../spike/src/arbiter/arbiter";
import type { Transport } from "../../spike/src/transport/transport";
import { PracticaTransport } from "../src/practica";
import { crearTransporte, elegirSalaRapida, elegirTransporte, Net, salaDeUrl, salasAbiertas, salaVacia, SIN_SALA_VACIA, sanearCodigo, textoCompartir, textoSala } from "../src/net";
import { guardarMiClase, miClase, salirDeClase } from "../src/clase";
import { evaluar } from "../../spike/src/engine/pods";
import { despachable, reloj } from "../src/pantalla";
import { PROTOCOL_VERSION } from "../../spike/src/protocol";
import { botonesGaveta, pestanas, reparadas, vistaDeVeredicto } from "../src/vista";

/** Cliente contra el árbitro real en memoria (sin red), con reloj falso. */
const CODE = "ABC234";
let t: number;
let arb: Arbiter;
const peers = new Map<string, Transport>();
const copia = <T>(x: T): T => JSON.parse(JSON.stringify(x)); // como si cruzara la red

class Mem implements Transport {
  onMessage: Transport["onMessage"] = () => {};
  constructor(private readonly peer: string) { peers.set(peer, this); }
  async create() {}
  async join(code: string) { if (code !== CODE) throw new Error("la sala no existe"); }
  send(data: unknown) { arb.handle(this.peer, copia(data)); }
  async close() { arb.leave(this.peer); }
}

let ana: Net, beto: Net;
beforeEach(async () => {
  t = 0;
  peers.clear();
  arb = new Arbiter((peer, m) => peers.get(peer)?.onMessage(copia(m), "0"), { now: () => t, semilla: 1 });
  ana = new Net(new Mem("p1"), () => t);
  beto = new Net(new Mem("p2"), () => t);
});

const empezar = async () => {
  await ana.entrar(" abc234 ", "ana");
  await beto.entrar(CODE, "beto");
  ana.listo();
  beto.listo();
  t += 3000;
  arb.tick();
};

/** Solo en pruebas: la zona con su solución, leída del árbitro. */
const zonaReal = (n: Net, i: number) => arb.pods[n.estado.despachados]!.zonas[i]!;
/** Repara todas las zonas del pod actual con la solución y pulsa "Despachar". */
const reparar = (n: Net) => {
  for (const z of arb.pods[n.estado.despachados]!.zonas) n.probar(z.zona, z.solucion);
  n.despachar();
};

describe("cliente conectado al árbitro", () => {
  it("valida la entrada y avisa si la sala no existe (SCRUM-21)", async () => {
    await ana.entrar("abc", "ana");
    expect(ana.estado).toMatchObject({ fase: "entrar", aviso: "El código tiene 6 letras o números" });
    await ana.entrar("ZZZZZZ", "ana");
    expect(ana.estado.aviso).toBe("No hay una sala abierta con ese código");
    await ana.entrar("abc234", "ana");
    expect(ana.estado).toMatchObject({ fase: "sala", aviso: null, station: "A", alias: "ana" });
  });

  it("clase del docente: en línea el hello lleva su código y el id del alumno; al salir de la clase, ninguno", async () => {
    const visto = vi.spyOn(arb, "handle");
    const hello = (peer: string) => visto.mock.calls.find(([p, m]) => p === peer && (m as { t?: string }).t === "hello")![1];
    guardarMiClase({ codigo: "K7Q2ZD", alumnoId: "a1", nombre: "Ana P." });
    await ana.entrar(CODE, "ana");
    expect(hello("p1")).toMatchObject({ sesion: "K7Q2ZD", alumnoId: "a1" });
    salirDeClase();
    expect(miClase()).toBeNull();
    await beto.entrar(CODE, "beto");
    expect(hello("p2")).not.toHaveProperty("sesion");
    expect(hello("p2")).not.toHaveProperty("alumnoId");
    expect(arb.sesion).toBe("K7Q2ZD");
  });

  it("protocolo 4: todo hello lleva la versión; en línea, un welcome sin ella (o de otra) bloquea y suelta la sala", async () => {
    const enviados: unknown[] = [];
    const espia = new Mem("p9"), send = espia.send.bind(espia);
    espia.send = (d) => { enviados.push(d); send(d); };
    const eva = new Net(espia, () => t);
    await eva.entrar(CODE, "eva");
    expect(enviados[0]).toEqual({ t: "hello", alias: "eva", version: PROTOCOL_VERSION });
    expect(eva.estado.fase).toBe("sala");
    for (const version of [undefined, 3]) {
      class Viejo extends Mem { override send() { queueMicrotask(() => this.onMessage({ t: "welcome", station: "A", alias: "leo", ...(version && { version }) }, "0")); } }
      const leo = new Net(new Viejo("p8"), () => t);
      await leo.entrar(CODE, "leo");
      await Promise.resolve();
      expect(leo.estado).toMatchObject({ fase: "entrar", aviso: "Versión distinta: recarga la página" });
      expect(leo.codigo).toBe("");
    }
  });

  it("Entrar → Sala → Listo → 3-2-1 → Taller (SCRUM-22)", async () => {
    const fases: string[] = [];
    ana.onCambio = (p) => { if (fases.at(-1) !== p.fase) fases.push(p.fase); };
    await ana.entrar(CODE, "ana");
    await beto.entrar(CODE, "beto");
    expect(ana.estado.jugadores.map((j) => j.alias)).toEqual(["ana", "beto"]);
    ana.listo();
    beto.listo();
    expect(ana.estado).toMatchObject({ fase: "cuenta", cuenta: 3 });
    t += 3000;
    arb.tick();
    expect(fases).toEqual(["sala", "cuenta", "taller"]);
    expect(reloj(ana.estado, t)).toBe("12:00");
    expect(ana.estado.rival).toEqual({ alias: "beto", despachados: 0, estado: "reparando" });
  });

  it("'medir' devuelve el seq con el que llega su Medida (el Taller espera esa lectura)", async () => {
    await empezar();
    const z = zonaReal(ana, 0);
    const seq = ana.medir(z.zona, "ninguna", "continuidad", "carga1", true); // con la pieza fuera
    expect(ana.estado.medida).toMatchObject({ t: "medida", seq, modo: "continuidad" });
    expect(ana.medir(z.zona, z.solucion, "tension", "carga1")).toBe(seq + 1);
  });

  it("'Probar' manda `pieza` y muestra el veredicto del árbitro; el rival lo ve penalizado (SCRUM-90, SCRUM-23, SCRUM-129)", async () => {
    await empezar();
    const z = zonaReal(ana, 0);
    const mala = z.opciones.find((o) => evaluar(z, o) === "poco")!;
    const enviado: unknown[] = [];
    const mem = peers.get("p1")!;
    const send = mem.send.bind(mem);
    mem.send = (d) => { enviado.push(d); send(d); };
    ana.probar(z.zona, mala);
    expect(enviado[0]).toMatchObject({ t: "test", zone: z.zona, pieza: mala });
    expect(enviado[0]).not.toHaveProperty("ohms");
    expect(ana.estado.vistas[z.zona]).toMatchObject({ aguja: "poco" });
    expect(ana.estado.aviso).toBe(`${vistaDeVeredicto("poco", z.circuito).mensaje} · espera 2 s`);
    expect(beto.estado.rival).toMatchObject({ alias: "ana", estado: "penalizado" });
    ana.probar(z.zona, z.solucion);
    expect(ana.estado.aviso).toBe("Enfriamiento tras un fallo: espera 2 s para volver a probar esta zona.");
    t += 2000;
    ana.probar(z.zona, mala);
    expect(ana.estado.aviso).toBe("No cambiaste nada desde la última prueba: cambia la pieza antes de volver a probar.");
    ana.probar(z.zona, z.solucion);
    // El pod reparado espera "Despachar": todavía no cuenta ni para mí ni para el rival.
    expect(ana.estado).toMatchObject({ despachados: 0, aviso: "¡Pod reparado!" });
    expect(ana.estado.pod?.zonas.every((x) => x.reparada)).toBe(true);
    expect(despachable(ana.estado)).toBe(true);
    t += 4000;
    arb.tick();
    expect(beto.estado.rival).toEqual({ alias: "ana", despachados: 0, estado: "reparando" });
    ana.despachar();
    expect(enviado.at(-1)).toMatchObject({ t: "despachar" });
    expect(ana.estado).toMatchObject({ despachados: 1, despachando: false, aviso: "¡Pod despachado!", vistas: {} });
    expect(ana.estado.pod?.numero).toBe(2);
    expect(beto.estado.rival).toEqual({ alias: "ana", despachados: 1, estado: "reparando" });
  });

  it("'Despachar' solo se activa con todo reparado; el rechazo del árbitro se muestra y no cuenta", async () => {
    await empezar();
    const enviado: unknown[] = [];
    const mem = peers.get("p1")!;
    const send = mem.send.bind(mem);
    mem.send = (d) => { enviado.push(d); send(d); };
    expect(despachable(ana.estado)).toBe(false);
    ana.despachar();
    expect(enviado).toEqual([]); // el botón inactivo no manda nada
    mem.send({ t: "despachar", seq: 99, t0: 0 }); // p. ej. un cliente desfasado: decide el árbitro
    expect(ana.estado).toMatchObject({ despachados: 0, despachando: false, aviso: "Faltan zonas por reparar" });
    expect(beto.estado.rival?.despachados).toBe(0);
  });

  it("cambiar de pestaña de zona limpia el aviso", async () => {
    await empezar();
    const z = zonaReal(ana, 0);
    ana.probar(z.zona, z.solucion);
    expect(ana.estado.aviso).not.toBeNull();
    ana.limpiarAviso();
    expect(ana.estado.aviso).toBeNull();
  });

  it("al despachar 5 pods: ganaste / perdiste", async () => {
    await empezar();
    for (let i = 0; i < 5; i++) reparar(ana);
    expect(ana.estado.fase).toBe("carrera");
    expect(ana.estado.fin?.titulo).toBe("¡Ganaste!");
    expect(beto.estado.fin?.titulo).toBe("Perdiste");
    expect(beto.estado.fin?.detalle).toContain("ana: 5 niveles, 0 quemadas");
    ana.verPodio();
    expect(ana.estado.fase).toBe("podio");
    expect(beto.estado.fase).toBe("carrera");
  });

  it("tras el fin, quien recarga (mismo alias, < 30 s) recupera el resultado; el podio no reinicia la carrera", async () => {
    await empezar();
    for (let i = 0; i < 5; i++) reparar(ana);
    const end = ana.estado.end;
    const antes = ana.estado;
    await ana.reconectar(); // terminada: no reintenta ni toca el estado
    expect(ana.estado).toBe(antes);
    arb.leave("p1");
    t += 20_000;
    const vuelta = new Net(new Mem("p3"), () => t);
    await vuelta.entrar(CODE, "ana");
    expect(vuelta.estado).toMatchObject({ fase: "carrera", station: "A", fin: { titulo: "¡Ganaste!" } });
    expect(vuelta.estado.end).toEqual(end);
    vuelta.verPodio();
    await vuelta.reconectar();
    expect(vuelta.estado.fase).toBe("podio");
  });

  it("recargar a mitad del duelo vuelve a la sala guardada en sessionStorage; al salir se olvida", async () => {
    const guardado = new Map<string, string>();
    vi.stubGlobal("sessionStorage", { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v), removeItem: (k: string) => void guardado.delete(k) });
    try {
      await empezar(); // los dos comparten el almacén falso: queda la sala de beto, el último en entrar
      arb.leave("p2"); // la recarga cierra la conexión vieja
      const vuelta = new Net(new Mem("p3"), () => t);
      await vuelta.volverASala();
      expect(vuelta.estado).toMatchObject({ fase: "taller", station: "B", alias: "beto" });
      await vuelta.salir();
      const otra = new Net(new Mem("p4"), () => t);
      await otra.volverASala();
      expect(otra.estado.fase).toBe("entrar");
    } finally { vi.unstubAllGlobals(); }
  });

  it("al terminar el duelo se olvida la sala guardada; volver a una sala terminada o que rechaza deja en el menú", async () => {
    const guardado = new Map<string, string>();
    vi.stubGlobal("sessionStorage", { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v), removeItem: (k: string) => void guardado.delete(k) });
    try {
      await empezar();
      for (let i = 0; i < 5; i++) reparar(ana);
      expect(ana.estado.fase).toBe("carrera");
      expect(guardado.size).toBe(0); // recargar en el podio ya no reentra

      const sala = JSON.stringify({ codigo: CODE, alias: "ana" });
      guardado.set("circuitsync.sala", sala); // estado viejo (cliente anterior) de una sala ya terminada
      arb.leave("p1");
      const vuelta = new Net(new Mem("p3"), () => t);
      await vuelta.volverASala();
      expect(vuelta.estado.fase).toBe("entrar");
      expect(guardado.size).toBe(0);

      guardado.set("circuitsync.sala", JSON.stringify({ codigo: "ZZZ999", alias: "ana" })); // sala que ya no existe (join rechaza)
      const otra = new Net(new Mem("p4"), () => t);
      await otra.volverASala();
      expect(otra.estado.fase).toBe("entrar");
      expect(guardado.size).toBe(0);
    } finally { vi.unstubAllGlobals(); }
  });

  it("carrera de la reentrada: el rival abandona y el árbitro se va mientras vuelvo; sin welcome, al menú y se olvida la sala", async () => {
    const guardado = new Map<string, string>();
    vi.stubGlobal("sessionStorage", { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v), removeItem: (k: string) => void guardado.delete(k) });
    vi.useFakeTimers();
    try {
      await empezar();
      arb.leave("p1"); // ana recarga
      const sale = beto.abandonar(); await vi.advanceTimersByTimeAsync(200); await sale; // beto sale ~1 s después: End por abandono y serve.ts cierra la sala (el árbitro deja la sala Photon)
      // Photon: el join entra a la sala vacía de árbitro; el hello ya no lo atiende nadie y no llega End, cierre ni error.
      class SinArbitro extends Mem { override send() {} closes = 0; override async close() { this.closes++; } }
      const t3 = new SinArbitro("p3");
      guardado.set("circuitsync.sala", JSON.stringify({ codigo: CODE, alias: "ana" }));
      const vuelta = new Net(t3, () => t);
      await vuelta.volverASala();
      expect(vuelta.codigo).toBe(CODE); // sigue esperando la bienvenida
      await vi.advanceTimersByTimeAsync(5000);
      expect(vuelta.estado.fase).toBe("entrar");
      expect(vuelta.codigo).toBe("");
      expect(guardado.size).toBe(0); // recargar otra vez ya no reentra
      expect(t3.closes).toBe(1); // suelta la sala Photon (si no, figura «jugando 2/2» y la lista sale vacía)
    } finally { vi.useRealTimers(); vi.unstubAllGlobals(); }
  });

  it("la espera de la bienvenida no corta la reconexión legítima ni deja `volviendo` si el join falla", async () => {
    const guardado = new Map<string, string>();
    vi.stubGlobal("sessionStorage", { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v), removeItem: (k: string) => void guardado.delete(k) });
    vi.useFakeTimers();
    try {
      await empezar();
      arb.leave("p2");
      const vuelta = new Net(new Mem("p3"), () => t);
      await vuelta.volverASala();
      await vi.advanceTimersByTimeAsync(10_000);
      expect(vuelta.estado).toMatchObject({ fase: "taller", station: "B", alias: "beto" });
      expect(guardado.size).toBe(1);

      for (let i = 0; i < 5; i++) reparar(ana);
      arb.leave("p1"); // ana gana y cierra la pestaña
      guardado.set("circuitsync.sala", JSON.stringify({ codigo: "ZZZ999", alias: "ana" }));
      const otra = new Net(new Mem("p4"), () => t);
      await otra.volverASala(); // join rechaza: entrar() avisa
      expect(otra.estado.aviso).toBe("No hay una sala abierta con ese código");
      await otra.entrar(CODE, "ana"); // entrar a mano después: el End que llega es el resultado, no una sala muerta
      expect(otra.estado).toMatchObject({ fase: "carrera", fin: { titulo: "¡Ganaste!" } });
    } finally { vi.useRealTimers(); vi.unstubAllGlobals(); }
  });

  it("nivel 2: pods de 1 a 4 zonas con todos los circuitos; pestañas, gaveta e indicador por zona", async () => {
    arb = new Arbiter((peer, m) => peers.get(peer)?.onMessage(copia(m), "0"), { now: () => t, semilla: 7, nivel: 2 });
    await empezar();
    expect(ana.estado.nivel).toBe(2);
    const vistos = new Set<string>();
    for (let i = 0; i < 5 && ana.estado.fase === "taller"; i++) {
      const pod = ana.estado.pod!;
      expect(pestanas(pod, pod.zonas[0]!.zona)).toHaveLength(pod.zonas.length);
      expect(reparadas(pod)).toBe(`Zonas reparadas: 0/${pod.zonas.length}`);
      for (const z of pod.zonas) {
        vistos.add(z.circuito);
        expect(botonesGaveta(z, undefined).map((b) => b.pieza)).toEqual(z.opciones);
      }
      reparar(ana);
    }
    expect([...vistos].sort()).toEqual(expect.arrayContaining(["perilla", "cadena", "led", "placa3"])); // luces e interruptor: gabinetes de la placa (26-nov)
    expect(ana.estado.fin?.titulo).toBe("¡Ganaste!");
  });

  it("el cliente nunca recibe ni muestra la solución", async () => {
    for (const nivel of [1, 2] as const) for (const semilla of [1, 2, 3]) {
      arb = new Arbiter((peer, m) => peers.get(peer)?.onMessage(copia(m), "0"), { now: () => t, semilla, nivel });
      ana = new Net(new Mem("p1"), () => t);
      beto = new Net(new Mem("p2"), () => t);
      await empezar();
      for (let i = 0; i < 5 && ana.estado.fase === "taller"; i++) {
        expect(JSON.stringify(ana.estado)).not.toMatch(/solucion/);
        for (const z of ana.estado.pod!.zonas) {
          // Lo que se pinta solo depende de la ZonaView: ningún botón se distingue sin elegirlo.
          expect(botonesGaveta(z, undefined).every((b) => !b.elegida && Object.keys(b).join() === "pieza,texto,elegida")).toBe(true);
        }
        reparar(ana);
      }
    }
  });

  it("reconexión: volver con el mismo código y alias recupera el taller (SCRUM-89)", async () => {
    await empezar();
    reparar(ana);
    arb.leave("p1");
    expect(beto.estado.rival?.estado).toBe("sin-conexion");
    t += 10_000;
    const vuelta = new Net(new Mem("p3"), () => t);
    await vuelta.entrar(CODE, "ana");
    expect(vuelta.estado).toMatchObject({ fase: "taller", station: "A", despachados: 1 });
    expect(reloj(vuelta.estado, t)).toBe("11:50");
  });

  it("reconexión automática: al caerse el transporte reentra con el mismo código y alias", async () => {
    await empezar();
    reparar(ana);
    arb.leave("p1"); // el árbitro ve salir al jugador
    await ana.reconectar(); // lo que dispara Transport.onClose
    expect(beto.estado.rival?.estado).toBe("reparando");
    expect(ana.estado).toMatchObject({ fase: "taller", station: "A", aviso: null });
    expect(ana.estado).toMatchObject({ despachados: 1, despachando: false });
  });

  it("entrar distingue sala inexistente, App ID inválido y fallo de conexión", async () => {
    const falla = async (msg: string) => {
      const m = new Mem("pe");
      m.join = async () => { throw new Error(msg); };
      const n = new Net(m, () => t);
      await n.entrar(CODE, "eva");
      return n.estado.aviso;
    };
    expect(await falla("Photon op 226 error 32758: Game does not exist")).toBe("No hay una sala abierta con ese código");
    expect(await falla("Photon op 226 error 32765: Game full")).toBe("No hay una sala abierta con ese código");
    expect(await falla("Photon op 226 error 32764: Game closed")).toBe("La sala está cerrada. Pide un código nuevo.");
    expect(await falla("Photon op 230 error 32767: Invalid AppId")).toMatch(/configurado.*docente/);
    expect(await falla("desconectado de Photon")).toBe("No se pudo conectar. Juega Solitario o reintenta.");
    expect(await falla("conexión cerrada")).toMatch(/No se pudo conectar/);
  });

  it("rechazo del árbitro (alias en uso): suelta la sala y se puede volver a entrar con otro alias", async () => {
    // Como Photon: unirse otra vez sin haber cerrado antes falla.
    class Estricto extends Mem {
      dentro = false;
      override async join(code: string) { if (this.dentro) throw new Error("ya está en una sala"); await super.join(code); this.dentro = true; }
      override async close() { this.dentro = false; await super.close(); }
    }
    const m = new Estricto("p3"), carla = new Net(m, () => t);
    await ana.entrar(CODE, "ana");
    await carla.entrar(CODE, "ana");
    expect(carla.estado).toMatchObject({ fase: "entrar", aviso: "Alias en uso" });
    expect(carla.codigo).toBe("");
    expect(m.dentro).toBe(false);
    await carla.entrar(CODE, "carla");
    expect(carla.estado).toMatchObject({ fase: "sala", aviso: null, station: "B" });
  });

  it("SCRUM-43: al perder el transporte avisa, reintenta cada 5 s (60 veces) y al reconectar quita el aviso", async () => {
    vi.useFakeTimers();
    try {
      const m = new Mem("pr");
      const n = new Net(m, () => t); // pausa real de 5 s, con timers falsos
      await n.entrar(CODE, "eva");
      let fallos = 0;
      m.join = async () => { if (fallos++ < 3) throw new Error("sin red"); };
      const p = n.reconectar();
      expect(n.estado.aviso).toBe("Conexión perdida: reconectando…");
      await vi.advanceTimersByTimeAsync(5000 * 3);
      await p;
      expect(fallos).toBe(4);
      expect(n.estado.aviso).toBeNull();
      // Nunca vuelve: 60 intentos separados por 5 s (5 min) y se rinde.
      let intentos = 0;
      m.join = async () => { intentos++; throw new Error("sin red"); };
      const q = n.reconectar();
      await vi.advanceTimersByTimeAsync(5000 * 59);
      await q;
      expect(intentos).toBe(60);
      expect(n.estado.aviso).toBe("No se pudo reconectar a la sala");
    } finally { vi.useRealTimers(); }
  });

  it("sin red durante toda la ventana: vuelve a Entrar con aviso; 'Volver a jugar' conserva el alias", async () => {
    const m = new Mem("p9");
    const caido = new Net(m, () => t, 0);
    await caido.entrar(CODE, "eva");
    m.join = async () => { throw new Error("sin red"); };
    await caido.reconectar();
    expect(caido.estado).toMatchObject({ fase: "entrar", alias: "eva", aviso: "No se pudo reconectar a la sala" });
    await empezar();
    for (let i = 0; i < 5; i++) reparar(ana);
    await ana.salir();
    expect(ana.estado).toMatchObject({ fase: "entrar", alias: "ana", aviso: null });
  });

  it("práctica: entra sola al Taller sin rival ni sala y al completar los 3 niveles vuelve a Entrar", async () => {
    const flush = () => new Promise((r) => setTimeout(r, 0));
    const solo = new Net(new Mem("p5"), () => t);
    await solo.practicar("  ", "voltaje");
    expect(solo.estado.aviso).toMatch(/alias/);
    const fases: string[] = [];
    solo.onCambio = (p) => { if (fases.at(-1) !== p.fase) fases.push(p.fase); };
    await solo.practicar("pepa", "voltaje");
    await flush();
    expect(fases).not.toContain("sala");
    expect(solo.estado).toMatchObject({ fase: "taller", practica: true, mecanica: "voltaje", total: 3, rival: null, alias: "pepa" });
    const practica = (solo as unknown as { transport: PracticaTransport }).transport;
    for (let i = 0; i < 3; i++) {
      for (const z of practica.arbiter.pods[i]!.zonas) solo.probar(z.zona, z.solucion);
      await flush();
      solo.despachar();
      await flush();
    }
    expect(solo.estado).toMatchObject({ fase: "entrar", alias: "pepa", practica: false, aviso: "Práctica terminada: ¡buen trabajo!" });
    expect((solo as unknown as { transport: unknown }).transport).not.toBe(practica);
  });

  it("salir() vuelve al estado inicial aunque transport.close() lance", async () => {
    const n = new Net(new Mem("p9"), () => t);
    (n as unknown as { transport: Transport }).transport = { close: async () => { throw new Error("ya cerrado"); } } as unknown as Transport;
    await expect(n.salir()).resolves.toBeUndefined();
    expect(n.estado.fase).toBe("entrar");
  });

  it("placa Experto: el modo llega a la partida, la pista se cobra (30 s) y «otra vez» lo conserva; en Aprendiz no hay pista de pago", async () => {
    vi.useFakeTimers();
    try {
      const solo = new Net(new Mem("p7"));
      await solo.practicar("pepa", "placa", "experto");
      await vi.advanceTimersByTimeAsync(200);
      expect(solo.estado).toMatchObject({ fase: "taller", practica: true, mecanica: "placa", modo: "experto" });
      expect(solo.estado.pod!.zonas[0]!.reto).toMatchObject({ tipo: "placa", modo: "experto" });
      expect(solo.ultima).toEqual({ alias: "pepa", mecanica: "placa", modo: "experto" });
      const cobro = solo.pedirPista();
      await vi.advanceTimersByTimeAsync(50);
      expect(await cobro).toMatchObject({ t: "pista-cobrada", multaMs: 30000 });
      await solo.jugarSolo("pepa", "placa", "facil", "experto");
      await vi.advanceTimersByTimeAsync(5000);
      expect(solo.estado).toMatchObject({ fase: "taller", practica: false, modo: "experto" });
      const hasta = solo.estado.podHasta, pagada = solo.pedirPista();
      await vi.advanceTimersByTimeAsync(50);
      expect(await pagada).toMatchObject({ multaMs: 30000 });
      expect(hasta - solo.estado.podHasta).toBeGreaterThan(29000); // la cuenta atrás del nivel baja 30 s
      await solo.practicar("pepa", "placa"); // Aprendiz
      await vi.advanceTimersByTimeAsync(200);
      expect(solo.estado.modo).toBeUndefined();
      const no = solo.pedirPista();
      await vi.advanceTimersByTimeAsync(50);
      expect(typeof (await no)).toBe("string");
      await solo.salir();
    } finally { vi.useRealTimers(); }
  });

  it("«OTRA VEZ» contra el bot repite el modo recién jugado: Técnico sigue en Técnico y Novato en Novato (prueba del 15-dic)", async () => {
    vi.useFakeTimers();
    try {
      const solo = new Net(new Mem("p8"));
      for (const modo of ["tecnico", "aprendiz"] as const) {
        await solo.jugarSolo("pepa", "reparacion", "facil", modo);
        await vi.advanceTimersByTimeAsync(5000);
        const antes = solo.estado.modo;
        expect(antes).toBe(modo === "tecnico" ? "tecnico" : undefined);
        await solo.otraVez();
        await vi.advanceTimersByTimeAsync(5000);
        expect(solo.estado).toMatchObject({ fase: "taller", practica: false, mecanica: "reparacion" });
        expect(solo.estado.modo).toBe(antes);
        expect("led" in solo.estado.pod!.zonas[0]!.reto!).toBe(modo === "tecnico"); // la ficha sorteada del LED solo existe en Técnico
      }
      await solo.salir();
    } finally { vi.useRealTimers(); }
  });

  it("jugar solo: duelo contra el bot (rival, start, 3 niveles del pod elegido, no es práctica)", async () => {
    vi.useFakeTimers();
    try {
      const solo = new Net(new Mem("p6"));
      await solo.jugarSolo("  ");
      expect(solo.estado.aviso).toMatch(/alias/);
      await solo.jugarSolo("pepa", "placa", "facil");
      await vi.advanceTimersByTimeAsync(5000);
      expect(solo.estado).toMatchObject({ fase: "taller", practica: false, alias: "pepa", mecanica: "placa" });
      expect(solo.estado.rival).toBeTruthy();
      expect(solo.estado.total).toBe(3);
      expect(solo.ultima).toEqual({ alias: "pepa", mecanica: "placa", dificultad: "facil" });
      await solo.salir();
    } finally { vi.useRealTimers(); }
  });

  it("abandonar contra el bot o en práctica vuelve al menú sin partida registrada", async () => {
    vi.useFakeTimers();
    try {
      const solo = new Net(new Mem("p7"));
      await solo.jugarSolo("pepa", "compuerta", "facil");
      await vi.advanceTimersByTimeAsync(5000);
      await solo.abandonar();
      expect(solo.estado).toMatchObject({ fase: "entrar", alias: "pepa" });
      expect(solo.estado.end).toBeUndefined();
    } finally { vi.useRealTimers(); }
  });

  it("abandonar en línea: el rival ve «abandono» y gana; el que sale vuelve al menú sin errores", async () => {
    await empezar();
    expect(ana.estado.fase).toBe("taller");
    await ana.abandonar();
    expect(ana.estado).toMatchObject({ fase: "entrar", alias: "ana" });
    expect(ana.estado.end).toBeUndefined();
    expect(beto.estado.end).toMatchObject({ winner: "B", reason: "abandono" });
    expect(["carrera", "fin"]).toContain(beto.estado.fase);
  });

  it("salas abiertas: solo «esperando», las más llenas primero; texto de la tarjeta", () => {
    const s = (codigo: string, jugadores: number, estado: "esperando" | "llena" | "jugando") => ({ codigo, mecanica: "compuerta" as const, jugadores, max: 2 as const, estado });
    const r = salasAbiertas([s("ZZZ222", 0, "esperando"), s("AAA111", 2, "llena"), s("BBB333", 1, "esperando"), s("CCC444", 1, "jugando"), s("AAA999", 0, "esperando")]);
    expect(r.map((x) => x.codigo)).toEqual(["BBB333", "AAA999", "ZZZ222"]);
    expect(textoSala(r[0]!)).toBe("BBB333  COMPUERTA  1/2");
    expect(textoSala({ ...r[0]!, mecanica: "reparacion" })).toBe("BBB333  REPARACIÓN  1/2");
  });

  it("crear sala en Photon: la vacía de ese pod y modo; si alguien ya espera en ella, no se crea", () => {
    const s = (codigo: string, jugadores: number, mecanica: "compuerta" | "placa" = "compuerta", modo?: "experto") => ({ codigo, mecanica, ...(modo && { modo }), jugadores, max: 2 as const, estado: "esperando" as const });
    expect(salaVacia([s("AAA111", 1), s("BBB222", 0), s("CCC333", 0, "placa")], "compuerta")?.codigo).toBe("BBB222");
    expect(salaVacia([s("AAA111", 1)], "compuerta")).toBeNull(); // dos creando a la vez: el segundo no cae en la sala del primero
    expect(salaVacia([s("CCC333", 0, "placa")], "placa", "experto")).toBeNull();
    expect(salaVacia([s("DDD444", 0, "placa", "experto")], "placa", "experto")?.codigo).toBe("DDD444");
  });

  it("partida rápida: la más llena, empate por código, null si no hay a qué entrar", () => {
    const s = (codigo: string, jugadores: number, estado: "esperando" | "llena" | "jugando", mecanica: "compuerta" | "voltaje" = "compuerta") => ({ codigo, mecanica, jugadores, max: 2 as const, estado });
    expect(elegirSalaRapida([])).toBeNull();
    expect(elegirSalaRapida([s("AAA111", 2, "llena"), s("BBB222", 1, "jugando")])).toBeNull();
    expect(elegirSalaRapida([s("ZZZ222", 0, "esperando"), s("MMM333", 1, "esperando", "voltaje"), s("CCC444", 1, "esperando")])?.codigo).toBe("CCC444");
    expect(elegirSalaRapida([s("BBB222", 0, "esperando"), s("AAA111", 0, "esperando", "voltaje")])?.codigo).toBe("AAA111");
    expect(elegirSalaRapida([s("CCC444", 1, "esperando"), s("MMM333", 0, "esperando", "voltaje")], "voltaje")?.codigo).toBe("MMM333");
    expect(elegirSalaRapida([s("CCC444", 1, "esperando")], "placa")).toBeNull();
  });

  it("enlace ?sala=: lee y sanea el código; el texto a compartir no lleva alias ni otros parámetros", () => {
    expect(salaDeUrl("?sala=abc234&intro=0")).toBe("ABC234");
    expect(salaDeUrl("?sala=ab-c2 3 4xyz")).toBe("ABC234");
    expect(salaDeUrl("?sala=ABC")).toBe("");
    expect(salaDeUrl("")).toBe("");
    expect(sanearCodigo("<b>x1</b>")).toBe("BX1B");
    const t = textoCompartir("https://x.azurestaticapps.net/juego/?alias=Ana&intro=0#h", "abc234");
    expect(t).toBe("Juega CircuitSync conmigo: https://x.azurestaticapps.net/juego/?sala=ABC234");
  });

  it("elige el transporte por configuración", () => {
    expect(elegirTransporte({})).toBe("local");
    expect(elegirTransporte({ VITE_PHOTON_APP_ID: "x" })).toBe("photon");
    expect(elegirTransporte({ VITE_PHOTON_APP_ID: "x", VITE_TRANSPORT: "local" })).toBe("local");
    expect(() => crearTransporte({ VITE_TRANSPORT: "photon" }, { hostname: "", search: "" })).toThrow(/VITE_PHOTON_APP_ID/);
  });
});

describe("crearSala sin nuevaSala (Photon)", () => {
  it("sin sala vacía dice por qué y no entra; sin conexión, el aviso de la lista", async () => {
    const llena = { codigo: "AAA111", mecanica: "compuerta" as const, jugadores: 1, max: 2 as const, estado: "esperando" as const };
    const net = new Net({ ...new Mem("x"), listar: async () => [llena] } as unknown as Transport, () => 0);
    expect(await net.crearSala("compuerta", "Ana")).toBe(SIN_SALA_VACIA);
    expect(net.codigo).not.toBe("AAA111");
    const sin = new Net({ ...new Mem("x") } as unknown as Transport, () => 0);
    expect(await sin.crearSala("compuerta", "Ana")).toMatch(/No se pudo conectar/);
  });
});

describe("listarSalas", () => {
  const sala = { codigo: CODE, mecanica: "compuerta", jugadores: 1, max: 2, estado: "esperando" } as const;
  const conLista = (listar?: () => Promise<typeof sala[]>) => new Net({ ...new Mem("x"), listar } as unknown as Transport, () => 0);

  it("devuelve las salas del transporte", async () => {
    expect(await conLista(async () => [sala]).listarSalas()).toEqual({ salas: [sala] });
  });
  it("sin conexión, sin soporte o con timeout: lista vacía y motivo", async () => {
    for (const net of [conLista(async () => { throw new Error("caído"); }), conLista(), conLista(() => new Promise(() => {}))]) {
      const r = await net.listarSalas(20);
      expect(r.salas).toEqual([]);
      expect(r.motivo).toMatch(/No se pudo conectar/);
    }
  });
  it("no abre una segunda consulta mientras hay una en curso, y dejarDeListar suelta el lobby", async () => {
    let abiertas = 0, soltadas = 0, fin!: () => void;
    const tr = { ...new Mem("x"), listar: () => { abiertas++; return new Promise<typeof sala[]>((r) => { fin = () => r([sala]); }); }, soltarLobby: () => { soltadas++; } };
    const net = new Net(tr as unknown as Transport, () => 0);
    const a = net.listarSalas(1000), b = net.listarSalas(1000);
    expect(abiertas).toBe(1);
    fin();
    expect(await a).toEqual({ salas: [sala] });
    expect(await b).toEqual({ salas: [sala] });
    void net.listarSalas(1000); expect(abiertas).toBe(2); // terminada la anterior, se puede consultar otra vez
    net.dejarDeListar();
    expect(soltadas).toBe(1);
  });
  it("el timeout suelta la conexión a medias y la siguiente consulta empieza limpia", async () => {
    let soltadas = 0, llamadas = 0;
    const tr = { ...new Mem("x"), listar: () => { llamadas++; return new Promise<typeof sala[]>(() => {}); }, soltarLobby: () => { soltadas++; } };
    const net = new Net(tr as unknown as Transport, () => 0);
    expect((await net.listarSalas(10)).motivo).toMatch(/No se pudo conectar/);
    expect(soltadas).toBe(1);
    void net.listarSalas(10);
    expect(llamadas).toBe(2);
  });
});

describe("mecanicaRapida", () => {
  it("usa el filtro de SALAS; con TODOS el pod elegido", async () => {
    const { mecanicaRapida } = await import("../src/net");
    expect(mecanicaRapida("voltaje", "placa")).toBe("voltaje");
    expect(mecanicaRapida(null, "placa")).toBe("placa");
  });
});

describe("revancha del árbitro (interruptor encendido)", () => {
  const conInterruptores = () => { arb = new Arbiter((peer, m) => peers.get(peer)?.onMessage(copia(m), "0"), { now: () => t, semilla: 1, limitMs: 60_000, revanchaMs: 60_000 }); };

  it("revancha: ambos aceptan y el start nuevo deja la partida a cero", async () => {
    conInterruptores();
    await empezar();
    reparar(ana);
    ana.podMs.push(1234); ana.dominio = { led: { aciertos: 1, fallos: 0 } } as never;
    t += 60_000; arb.tick();
    expect(ana.estado.fase).toBe("carrera");
    expect(ana.revancha).toMatchObject({ aceptan: [], hasta: t + 60_000 });
    ana.pedirRevancha();
    expect(beto.revancha?.aceptan).toEqual(["A"]);
    ana.pedirRevancha(false);
    expect(ana.revancha?.aceptan).toEqual([]);
    ana.pedirRevancha(); beto.pedirRevancha();
    t += 1000; arb.tick();
    expect(ana.estado.fase).toBe("cuenta");
    t += 3000; arb.tick();
    expect(ana.estado).toMatchObject({ fase: "taller", despachados: 0, end: undefined, quemadas: 0 });
    expect(ana.revancha).toBeNull();
    expect([ana.podMs, ana.dominio]).toEqual([[], {}]);
    expect(reloj(ana.estado, t)).toBe("1:00");
  });

  it("revancha cerrada con mi sí pendiente: vuelve al menú; sin aceptar, solo se quita", async () => {
    conInterruptores();
    await empezar();
    t += 60_000; arb.tick();
    ana.pedirRevancha();
    t += 60_000; arb.tick();
    await new Promise((r) => setTimeout(r, 0));
    expect(ana.estado).toMatchObject({ fase: "entrar", aviso: "La revancha se cerró" });
    expect(beto.revancha).toBeNull();
    expect(beto.estado.fase).not.toBe("entrar");
  });

});
