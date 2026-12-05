/**
 * Sorteo de la partida: 5 pods, un ejercicio cada uno, con las cuatro mecánicas en orden de dificultad.
 * El rival recibe la misma ruta con otros valores.
 */
import { candidatos, evaluarEjercicio, mA, VERDE_MIN, zonaLuz, type Ejercicio, type Falla, type FamiliaEjercicio } from "./ejercicios.js";
import { mulberry32, ZONAS, type Perfil, type Pod } from "./generador.js";

type Paso = readonly [FamiliaEjercicio, number];
export const RUTA_EJERCICIOS: Record<"1" | "2" | "3" | "mixto", readonly Paso[]> = {
  "1": [["empuje", 0], ["freno", 0], ["reparar", 0], ["armar", 0], ["armar", 1]],
  "2": [["empuje", 1], ["freno", 1], ["reparar", 1], ["armar", 1], ["armar", 2]],
  "3": [["empuje", 2], ["freno", 2], ["linterna", 0], ["armar", 2], ["armar", 3]],
  mixto: [["empuje", 0], ["freno", 0], ["reparar", 1], ["linterna", 0], ["armar", 3]],
};
export const FRENO = [
  { n: 4, vs: [4.5, 6, 9, 12], dur: 7, aviso: true },
  { n: 5, vs: [5, 7, 9, 12, 15], dur: 6, aviso: true },
  { n: 6, vs: [4, 6, 8, 10, 12, 16], dur: 5, aviso: false },
];
const VALORES = [100, 150, 180, 220, 270, 330, 390, 470, 560, 680];
const FALLAS: readonly Falla[] = ["fusible", "resistencia", "valor", "luz", "al_reves", "cable"];
const OFRECE = [[10000, 100, 470], [100, 680, 10000], [100, 470, 560, 4700], [100, 220, 330, 470]];

type Rnd = () => number;
const pick = <T>(rnd: Rnd, xs: readonly T[]) => xs[Math.floor(rnd() * xs.length)]!;
const mezcla = <T>(rnd: Rnd, xs: readonly T[]) => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j]!, a[i]!]; }
  return a;
};
/** ¿Alguna combinación en serie de las tres deja la luz en verde con `v` voltios? */
export const cabe = (pedido: readonly number[], v: number) =>
  [1, 2, 3, 4, 5, 6, 7].some((m) => zonaLuz(mA(v, pedido.reduce((s, r, k) => s + ((m >> k) & 1 ? r : 0), 0))) === "justa");

/** ¿Dejando las tres en una posición, sin tocar nada, se aprueba? (una ola que quema dura más que el aguante de cliente/src/retos/freno.ts). */
const aguantaQuieto = (pedido: readonly number[], olas: readonly number[]) =>
  [1, 2, 3, 4, 5, 6, 7].some((m) => {
    const zs = olas.map((v) => zonaLuz(mA(v, pedido.reduce((s, r, k) => s + ((m >> k) & 1 ? r : 0), 0))));
    return !zs.includes("quema") && zs.filter((z) => z === "justa").length * 100 >= VERDE_MIN * olas.length;
  });

function sorteaFreno(rnd: Rnd, nivel: number): Ejercicio {
  const { n, vs, dur, aviso } = FRENO[nivel]!;
  for (;;) {
    const pedido = mezcla(rnd, VALORES).slice(0, 3).sort((a, b) => a - b), posibles = vs.filter((v) => cabe(pedido, v));
    if (posibles.length < 3 || Math.max(...posibles) / Math.min(...posibles) < 2) continue;
    const olas: number[] = []; // en cualquier orden: con el mínimo y el máximo en sitio fijo, las primeras olas se sabían de memoria
    while (olas.length < n) olas.push(pick(rnd, posibles.filter((v) => v !== olas.at(-1))));
    if (new Set(olas).size >= 3 && Math.max(...olas) / Math.min(...olas) >= 2 && !aguantaQuieto(pedido, olas)) return { tipo: "freno", nivel, pedido, olas, dur, aviso };
  }
}

export function sorteaEjercicio(rnd: Rnd, tipo: FamiliaEjercicio, nivel: number): Ejercicio {
  switch (tipo) {
    case "empuje": {
      if (nivel === 0) return { tipo, nivel, r: 470, v: pick(rnd, [6, 9, 10]) }; // lo pedido nunca pasa de 20 mA
      if (nivel === 1) { const r = pick(rnd, [220, 330, 470]), [min, max] = pick(rnd, [[12, 15], [14, 17], [16, 19]] as const); return { tipo, nivel, r, min, max }; }
      const v = pick(rnd, [9, 12]);
      return { tipo, nivel, r: pick(rnd, v === 9 ? [470, 560, 680] : [560, 680, 820]), v };
    }
    case "freno": return sorteaFreno(rnd, nivel);
    case "reparar": return nivel === 0 ? { tipo, nivel, v: 4.5, dado: pick(rnd, [150, 180, 220]) } : { tipo, nivel, v: pick(rnd, [6, 9, 12, 15]) };
    case "linterna": { const r = pick(rnd, [470, 680]), v = pick(rnd, [9, 12]); return { tipo, v: r === 470 ? 9 : v, /* 470 Ω con 12 V pasa de 20 mA */ r, falla: pick(rnd, FALLAS), repuestos: mezcla(rnd, [r, r * 10, r / 10]) }; }
    case "armar": return { tipo, nivel, ofrece: mezcla(rnd, OFRECE[nivel]!), ...(nivel === 3 && { plano: [...pick(rnd, [[220, 330], [220, 470], [330, 330]] as const)] as [number, number] }) };
  }
}

export function generarEjercicios(semilla: number, nivel: Perfil, rival = false): Pod[] {
  const rnd = mulberry32((semilla ^ (rival ? 0x6a09e667 : 0x1f83d9ab)) >>> 0);
  return RUTA_EJERCICIOS[String(nivel) as keyof typeof RUTA_EJERCICIOS].map(([tipo, sub], i) => {
    const ej = sorteaEjercicio(rnd, tipo, sub), zona = i % 4;
    const secretas = ej.tipo === "linterna" ? ["x:fusible", `x:r${ej.r}`, "x:luz", "x:cable", "x:giro"] : candidatos(ej);
    const solucion = secretas.find((p) => evaluarEjercicio(ej, p) === "correcto")!;
    return { numero: i + 1, zonas: [{ zona, nombre: ZONAS[zona]!, circuito: tipo, volts: "v" in ej && ej.v ? ej.v : 9, opciones: [], solucion, ej }] };
  });
}
