import { describe, expect, it } from "vitest";
import { abrirClase, claseAbierta, comoAbrir, CLAVE_CLASE, enLinea, modoDe, modoLinea, modoQueAbre, modoRed, MODOS_DE, modosAbiertos } from "../src/modos";
import { aplicarPartida, cargarPerfil, guardarPerfil, perfilNuevo, type Resultado } from "../src/perfil";

const res = (o: Partial<Resultado> = {}): Resultado => ({ puntos: 0, pods: 3, total: 3, quemadas: 0, limpios: 0, gano: false, nivel: 1, mecanica: "placa", ...o });
const disco = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };

describe("modos", () => {
  it("tabla: Novato y Técnico en las cuatro, Experto solo en placa (después de Técnico), Maestro en compuerta (después de Técnico) y en placa (después de Experto)", () => {
    expect(MODOS_DE).toEqual({ compuerta: ["novato", "tecnico", "maestro"], reparacion: ["novato", "tecnico"], voltaje: ["novato", "tecnico"], placa: ["novato", "tecnico", "experto", "maestro"] });
  });
  it("perfil nuevo: solo Novato; la clave de clase abre todos los que existen", () => {
    expect(modosAbiertos({}, "placa")).toEqual(["novato"]);
    expect(modosAbiertos({}, "placa", true)).toEqual(["novato", "tecnico", "experto", "maestro"]);
    expect(modosAbiertos({}, "voltaje", true)).toEqual(["novato", "tecnico"]);
    expect(modosAbiertos({}, "compuerta", true)).toEqual(["novato", "tecnico", "maestro"]);
    expect(comoAbrir("compuerta", "maestro")).toBe("Termina TÉCNICO en COMPUERTA para abrir MAESTRO");
    expect(modosAbiertos({}, "compuerta")).toEqual(["novato"]);
    expect(comoAbrir("compuerta", "tecnico")).toBe("Termina NOVATO en COMPUERTA para abrir TÉCNICO");
    expect(comoAbrir("placa", "tecnico")).toBe("Termina NOVATO en PLACA para abrir TÉCNICO");
    expect(comoAbrir("placa", "experto")).toBe("Termina TÉCNICO en PLACA para abrir EXPERTO");
    expect(comoAbrir("placa", "maestro")).toBe("Termina EXPERTO en PLACA para abrir MAESTRO");
  });
  it("placa: cadena de 4 modos, Novato → Técnico → Experto → Maestro", () => {
    let p = perfilNuevo("eva");
    const abiertos: string[][] = [];
    for (const modo of ["novato", "tecnico", "experto"] as const) { p = aplicarPartida(p, res({ modo })).perfil; abiertos.push([...modosAbiertos(p.modos, "placa")]); }
    expect(abiertos).toEqual([["novato", "tecnico"], ["novato", "tecnico", "experto"], ["novato", "tecnico", "experto", "maestro"]]);
    expect(aplicarPartida(perfilNuevo("eva"), res()).perfil.modos).toEqual({ placa: "tecnico" });
    expect(aplicarPartida(p, res({ modo: "maestro" })).eventos.modo).toBeUndefined(); // Maestro no abre nada más
    expect(aplicarPartida(p, res({ modo: "experto" })).perfil.modos).toEqual({ placa: "maestro" }); // ni lo baja
    expect([modoRed("maestro"), enLinea("placa", "maestro"), modoLinea("placa", "maestro")]).toEqual(["maestro", false, "aprendiz"]); // solo solitario, práctica y bot
  });
  it("terminar los 3 niveles abre el siguiente de esa mecánica, una vez y sin tocar las otras", () => {
    const a = aplicarPartida(perfilNuevo("ana"), res()); // placa: Novato → Técnico → Experto
    expect(a.perfil.modos).toEqual({ placa: "tecnico" });
    expect(a.eventos.modo).toBe("TÉCNICO en PLACA");
    expect(modosAbiertos(a.perfil.modos, "placa")).toEqual(["novato", "tecnico"]);
    const b = aplicarPartida(a.perfil, res());
    expect(b.eventos.modo).toBeUndefined();
    expect(b.perfil.modos).toEqual({ placa: "tecnico" });
    const x = aplicarPartida(a.perfil, res({ modo: "tecnico" }));
    expect([x.perfil.modos, x.eventos.modo]).toEqual([{ placa: "experto" }, "EXPERTO en PLACA"]);
    expect(aplicarPartida(a.perfil, res({ modo: "tecnico", pods: 2 })).perfil.modos).toEqual({ placa: "tecnico" }); // sin terminar no abre
    const v = aplicarPartida(perfilNuevo("ana"), res({ mecanica: "voltaje" })); // terminar Novato abre Técnico
    expect([v.perfil.modos, v.eventos.modo]).toEqual([{ voltaje: "tecnico" }, "TÉCNICO en VOLTAJE"]);
    expect(aplicarPartida(v.perfil, res({ mecanica: "voltaje", modo: "tecnico" })).perfil.modos).toEqual({ voltaje: "tecnico" }); // Técnico aún no abre nada
    const c = aplicarPartida(perfilNuevo("ana"), res({ mecanica: "compuerta" })); // terminar Novato de compuerta abre su Técnico
    expect([c.perfil.modos, c.eventos.modo]).toEqual([{ compuerta: "tecnico" }, "TÉCNICO en COMPUERTA"]);
    const cm = aplicarPartida(c.perfil, res({ mecanica: "compuerta", modo: "tecnico" })); // y terminar su Técnico abre Maestro
    expect([cm.perfil.modos, cm.eventos.modo]).toEqual([{ compuerta: "maestro" }, "MAESTRO en COMPUERTA"]);
    expect(modosAbiertos(cm.perfil.modos, "compuerta")).toEqual(["novato", "tecnico", "maestro"]);
    expect(aplicarPartida(cm.perfil, res({ mecanica: "compuerta", modo: "maestro" })).eventos.modo).toBeUndefined(); // Maestro no abre nada más
    expect(aplicarPartida(c.perfil, res({ mecanica: "compuerta", modo: "tecnico", pods: 2 })).perfil.modos).toEqual({ compuerta: "tecnico" }); // sin terminar no abre
  });
  it("no abre si no termina, ni sin mecánica; jugar Experto no lo baja", () => {
    expect(aplicarPartida(perfilNuevo("a"), res({ pods: 2 })).perfil.modos).toEqual({});
    expect(aplicarPartida(perfilNuevo("a"), res({ mecanica: undefined })).perfil.modos).toEqual({});
    expect(modoQueAbre({ placa: "experto" }, "placa", "novato")).toBeNull();
    expect(modoQueAbre({ placa: "experto" }, "placa", "tecnico")).toBeNull();
    expect(modoQueAbre({}, "placa", "experto")).toBe("maestro"); // terminar Experto abre Maestro (con la clave TALLER se juega sin tenerlo abierto), como el Técnico de compuerta
  });
  it("se guarda y se carga; lo viejo o raro se ignora", () => {
    const d = disco();
    guardarPerfil({ ...perfilNuevo("Leo"), xp: 450, modos: { placa: "experto" } }, d);
    expect(cargarPerfil("leo", d)).toMatchObject({ xp: 450, modos: { placa: "experto" } });
    // perfil de antes de la placa Técnico con Experto abierto: no pierde nada y Técnico queda abierto también; Maestro, cerrado hasta terminar Experto
    expect(modosAbiertos(cargarPerfil("leo", d).modos, "placa")).toEqual(["novato", "tecnico", "experto"]);
    expect(modoQueAbre(cargarPerfil("leo", d).modos, "placa", "experto")).toBe("maestro");
    expect(modosAbiertos(cargarPerfil("leo", d).modos, "placa", true)).toContain("maestro"); // clave TALLER
    guardarPerfil({ ...perfilNuevo("Ana"), modos: { placa: "tecnico" } }, d);
    expect(cargarPerfil("ana", d).modos).toEqual({ placa: "tecnico" });
    d.setItem("circuitsync.perfil.viejo", JSON.stringify({ xp: 900, nivelDesbloqueado: 3 }));
    expect(cargarPerfil("viejo", d)).toMatchObject({ xp: 900, nivelDesbloqueado: 3, modos: {} });
    d.setItem("circuitsync.perfil.raro", JSON.stringify({ modos: { placa: "rey", voltaje: "experto", nada: "experto" } }));
    expect(cargarPerfil("raro", d).modos).toEqual({});
    // perfil de antes del Maestro de compuerta con su Técnico abierto: no pierde nada y Maestro sigue cerrado hasta terminarlo
    guardarPerfil({ ...perfilNuevo("Teo"), modos: { compuerta: "tecnico", placa: "experto" } }, d);
    expect(modosAbiertos(cargarPerfil("teo", d).modos, "compuerta")).toEqual(["novato", "tecnico"]);
    expect(modosAbiertos(cargarPerfil("teo", d).modos, "placa")).toEqual(["novato", "tecnico", "experto"]);
    expect(modosAbiertos(cargarPerfil("teo", d).modos, "compuerta", true)).toEqual(["novato", "tecnico", "maestro"]); // clave TALLER
  });
  it("red y disco: «aprendiz» de antes es Novato; solo Experto viaja distinto", () => {
    expect([modoDe("aprendiz"), modoDe(null), modoDe("experto")]).toEqual(["novato", "novato", "experto"]);
    expect([modoRed("novato"), modoRed("experto"), modoRed("tecnico"), modoRed("maestro")]).toEqual(["aprendiz", "experto", "tecnico", "maestro"]);
    expect(modoDe("maestro")).toBe("maestro");
  });
  it("en línea no hay Técnico: el menú multijugador lo cambia por Novato", () => {
    expect([enLinea("voltaje", "tecnico"), enLinea("reparacion", "tecnico"), enLinea("compuerta", "tecnico"), enLinea("placa", "experto"), enLinea("voltaje", "novato"), enLinea("placa", "tecnico")]).toEqual([false, false, false, true, true, false]);
    expect(modoLinea("placa", "tecnico")).toBe("aprendiz");
    expect([enLinea("compuerta", "maestro"), modoLinea("compuerta", "maestro")]).toEqual([false, "aprendiz"]); // Maestro tampoco va en línea
    expect([modoLinea("voltaje", "tecnico"), modoLinea("placa", "experto"), modoLinea("compuerta", "novato"), modoLinea("compuerta", "tecnico")]).toEqual(["aprendiz", "experto", "aprendiz", "aprendiz"]);
  });
  it("clave de clase por dispositivo", () => {
    const d = disco();
    expect(claseAbierta(d)).toBe(false);
    abrirClase(d);
    expect(claseAbierta(d)).toBe(true);
    expect(CLAVE_CLASE).toMatch(/^[A-Z0-9]{6}$/); // se escribe donde el código de sala
  });
});
