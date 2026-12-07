/**
 * Partidas solo en protoboard (4-dic): los 5 pods de práctica, bot y 1 vs 1 son montajes reales (familia `placa3`), cada uno con una habilidad
 * distinta y en orden de dificultad. «reparar» llega ya armado pero con una falla real (pieza girada o cable en otra fila) que hay que hallar.
 * «voltaje» llega armado con una resistencia fija y hay que elegir la pila que deja el LED en su punto.
 * «pintar» llega sin resistencia y no hay ninguna hecha: se calcula el valor y se pintan sus bandas.
 * «esquema» muestra un plano con símbolos y hay que armar ese circuito, no otro que también encienda.
 */
import { mulberry32, ZONAS, type Perfil, type Pod } from "./generador.js";
import { idPintada, PINTABLE } from "./pintada.js";
import { codificar, dañoLive, decodificar, esquemaDe, evaluarMontaje, MARGEN, nodoDe, objetivoDe, patas, polar, rama, sortearProblema, type Montaje3, type Plantilla, type Problema } from "./placa3.js";

export type Reto = Plantilla | "reparar" | "voltaje" | "pintar" | "esquema";
export const RUTAS: Record<"1" | "2" | "3" | "mixto", readonly Reto[]> = {
  "1": ["pintar", "reparar", "voltaje", "esquema", "paralelo2"],
  "2": ["reparar", "pintar", "esquema", "voltaje", "protegido"],
  "3": ["pintar", "reparar", "protegido", "esquema", "proteccion"],
  mixto: ["pintar", "reparar", "voltaje", "esquema", "protegido"],
};
/** Circuito que dibuja el plano en cada nivel. */
export const PLANOS: Record<keyof typeof RUTAS, Plantilla> = { "1": "interruptor", "2": "paralelo2", "3": "soloRojo", mixto: "serie2" };
/** Circuitos que llegan averiados. */
const AVERIABLES: readonly Plantilla[] = ["led", "interruptor", "serie2", "paralelo2"];

type Rnd = () => number;
const pick = <T>(rnd: Rnd, xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)]!;

/** Variantes del montaje de referencia con UNA falla: un LED o diodo girado, o un extremo de cable corrido a otra fila. */
function fallas(m: Montaje3): Montaje3[] {
  const giradas = m.piezas.filter((p) => polar(p.id)).map((p) => ({ ...m, piezas: m.piezas.map((q) => (q === p ? { ...q, g: !q.g } : q)) }));
  const usados = new Set([...m.piezas.flatMap(patas), ...m.cables.flat()]);
  const corridos = m.cables.flatMap((c, i) => c.flatMap((h, lado) => {
    const t = /^(\d),(\d)$/.exec(h);
    if (!t) return [];
    const nuevo = `${(Number(t[1]) + 1) % 4},${t[2]}`;
    if (usados.has(nuevo) || nodoDe(nuevo) === nodoDe(h)) return [];
    const cable = (lado ? [c[0], nuevo] : [nuevo, c[1]]) as [string, string];
    return [{ ...m, cables: m.cables.map((x, k) => (k === i ? cable : x)) }];
  }));
  return [...giradas, ...corridos];
}

/** El montaje averiado (codificado): nunca cumple y al abrirlo no quema nada ni hace corto. null si ninguna falla sirve. */
export function averiar(rnd: Rnd, p: Problema): string | null {
  const ref = decodificar(p.solucion, p.opciones)!, obj = objetivoDe(p.plantilla, p.opciones);
  const sirven = fallas(ref).filter((m) => !dañoLive(m, p.volts).length && MARGEN.every((f) => !["correcto", "corto", "se quema"].includes(evaluarMontaje(m, p.volts * f, obj))));
  return sirven.length ? codificar(pick(rnd, sirven)) : null;
}

/** Resistencia (Ω) y la única pila de PILAS que deja el LED rojo entre 10 y 20 mA con ella. */
export const PARES_PILA = [[150, 4.5], [330, 6], [470, 9]] as const;
function problemaPila(rnd: Rnd) {
  const [r, v] = pick(rnd, PARES_PILA), opciones = [`R:${r}:1`, "L:rojo:1"], m = rama(opciones, 0), inicial = codificar(m);
  return { plantilla: "led" as const, volts: 3, ajustable: true, opciones, solucion: codificar({ ...m, v }), trampas: [inicial], inicial };
}

/** Pila (V) y la resistencia comercial que deja el LED rojo cerca de 15 mA. */
export const PARES_PINTAR = [[4.5, 180], [6, 270], [9, 470]] as const;
function problemaPintar(rnd: Rnd) {
  const [volts, r] = pick(rnd, PARES_PINTAR), opciones = [PINTABLE, "L:rojo:1"];
  const m: Montaje3 = { piezas: [{ id: "L:rojo:1", f: 1, c: 1, g: false }], cables: [["+0", "0,4"], ["2,4", "-4"]] }, inicial = codificar(m);
  return { plantilla: "led" as const, volts, opciones, solucion: codificar({ ...m, piezas: [...m.piezas, { id: idPintada(r), f: 0, c: 0, g: false }] }), trampas: [inicial], inicial };
}

/** Los 5 pods. El rival de un duelo (`rival`) recibe los mismos retos en el mismo orden con otros valores y otra falla. */
export function generarProto(semilla: number, nivel: Perfil, rival = false): Pod[] {
  const retos = mulberry32((semilla ^ 0x70b0a2d) >>> 0), valores = mulberry32((semilla ^ (rival ? 0x7e57ab1e : 0x0f00ba11)) >>> 0);
  return RUTAS[String(nivel) as keyof typeof RUTAS].map((reto, i) => {
    const zona = i % 4, pod = (z: object) => ({ numero: i + 1, zonas: [{ zona, nombre: ZONAS[zona]!, circuito: "placa3" as const, ...(z as Problema) }] });
    if (reto === "voltaje") return pod(problemaPila(valores));
    if (reto === "pintar") return pod(problemaPintar(valores));
    if (reto === "esquema") {
      const p = sortearProblema(valores, PLANOS[String(nivel) as keyof typeof RUTAS]);
      return pod({ ...p, esquema: esquemaDe(decodificar(p.solucion, p.opciones)!) });
    }
    const base = reto === "reparar" ? pick(retos, AVERIABLES) : reto;
    let problema = sortearProblema(valores, base), inicial: string | null = null;
    for (let t = 0; reto === "reparar" && !(inicial = averiar(valores, problema)); t++) {
      if (t > 50) throw new Error(`sin falla posible para ${base}`);
      problema = sortearProblema(valores, base);
    }
    return pod({ ...problema, ...(inicial && { inicial }) });
  });
}
