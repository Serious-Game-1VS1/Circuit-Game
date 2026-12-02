/** Contenido de las fases: retos (predecir → probar → explicar) y trivia. Sin DOM. */
import { leerBandas, valorDeBandas, type ColorBanda } from "./colores";
import {
  E12, LED_VF, e12Entre, primeroEnFallar, rangoR, P_MAX_R, solveSerie, voltajeDanoLed, voltajeDanoR, voltajeMaximoSeguro, voltajeMinimoCorrecto,
  type ColorLed, type EntradaSerie, type EstadoLed, type ResultadoSerie,
} from "./engine";
import type { Concepto } from "./evaluacion";
import type { FaseLogica } from "./fases";
import { amp, num, ohm, volt, watt } from "./ui/formato";
import type { Estado } from "./ui/tipos";

/** Lo que el alumno ha hecho durante la etapa «probar». */
export interface Seguimiento {
  colores: Set<ColorLed>;
  estados: Set<EstadoLed>;
  vMovida: boolean;
  resVista: boolean;
  verificado: boolean;
  intentos: number;
}
export const nuevoSeguimiento = (): Seguimiento => ({ colores: new Set(), estados: new Set(), vMovida: false, resVista: false, verificado: false, intentos: 0 });

export interface Pregunta {
  id: string;
  concepto: Concepto;
  pregunta: string;
  opciones: string[];
  correcta: number;
  explicacion: string;
}

export interface Reto {
  id: string;
  fase: number;
  titulo: string;
  concepto: Concepto;
  situacion: string;
  pregunta: string;
  opciones: string[];
  correcta: number;
  probar: string;
  inicial: Partial<Estado>;
  /** Rango del deslizador de tensión; null = batería fija. */
  vRango: [number, number] | null;
  controles: { color?: boolean; invertir?: boolean; puente?: boolean };
  /** Muestra el botón «Verificar» (el alumno fija la tensión y se comprueba). */
  verificar?: boolean;
  /** Fase 3: «colocar» = un botón activa el circuito con la resistencia dada; «pintar» = el alumno pinta las bandas y verifica. */
  prueba?: "colocar" | "pintar";
  /** Potencia máxima que puede disipar la resistencia en este reto (W); si se supera, no cumple. */
  pMax?: number;
  listo(sg: Seguimiento, s: Estado): boolean;
  explicar(): string[];
}

/** Fallos de «Verificar» tras los cuales aparece «Ver explicación y continuar». */
export const INTENTOS_PARA_CONTINUAR = 3;
/** ¿Se ofrece seguir sin lograr la prueba? Solo en retos con «Verificar», tras 3 intentos y sin haberla cumplido. */
export const puedeContinuarSinLograr = (r: Pick<Reto, "verificar">, sg: Pick<Seguimiento, "intentos" | "verificado">): boolean =>
  !!r.verificar && !sg.verificado && sg.intentos >= INTENTOS_PARA_CONTINUAR;

/** ¿El resultado de verificar cumple el objetivo del reto? LED en 10–20 mA y, si el reto lo pide, resistencia dentro de su potencia. */
export const cumple = (r: Reto, res: ResultadoSerie): boolean => res.estado === "correcto" && !(r.pMax !== undefined && res.potenciaR > r.pMax);

export interface Fase extends FaseLogica {
  id: number;
  /** Muestra el panel plegable con la tabla de colores. */
  tablaColores?: boolean;
  titulo: string;
  resumen: string;
  retos: Reto[];
  trivia: Pregunta[];
}

const BASE: Estado = {
  vFuente: 9, color: "rojo", ledInvertido: false, ohmios: 330, ledDañado: false, corrienteDano: 0,
  resDañada: false, potenciaDano: 0, ledPuenteado: false, seleccion: null, bandas: null, ocultaValor: false, pNominal: P_MAX_R,
};
export const estadoInicial = (r: Reto): Estado => ({ ...BASE, ...r.inicial });

const f2 = (x: number) => num(x, 2);
const calcI = (v: number, vf: number, r: number) => `I = (${num(v, 1)} − ${num(vf, 1)}) / ${num(r, 0)} = ${amp((v - vf) / r)}`;
const resolver = (e: { vFuente: number; ohmios: number; color: ColorLed } & Partial<EntradaSerie>) =>
  solveSerie({ ledVf: LED_VF[e.color], ledInvertido: false, ledDañado: false, ...e });
const dentro = (v: number, limites: number[]) => limites.findIndex((lo, i) => v >= lo && v < (limites[i + 1] ?? Infinity));

// ---------------- Fase 1: Luces y diodos ----------------
const r11: Reto = {
  id: "1.1", fase: 1, titulo: "Polaridad del LED", concepto: "polaridad",
  situacion: "Una batería de 6 V alimenta, en serie, una resistencia de 330 Ω y un LED rojo. El LED se ha conectado al revés: el ánodo (A) queda hacia el borne − de la batería.",
  pregunta: "¿Se enciende el LED?",
  opciones: ["Sí, con brillo normal", "Sí, pero con poco brillo", "No se enciende: no circula corriente", "Se enciende un instante y se apaga"],
  correcta: 2,
  probar: "Observe las medidas del panel. Después corrija el circuito con «Invertir LED» hasta que el LED conduzca.",
  inicial: { vFuente: 6, color: "rojo", ledInvertido: true, ohmios: 330 },
  vRango: null, controles: { invertir: true },
  listo: (_, s) => !s.ledInvertido,
  explicar: () => {
    const ok = resolver({ vFuente: 6, ohmios: 330, color: "rojo" });
    return [
      "Con el LED invertido el diodo está en polarización inversa: no conduce. I = 0 A, la resistencia no tiene caída (V en R = 0 V) y los 6,0 V de la batería caen enteros en el LED.",
      `Con la polaridad correcta, ${calcI(6, 1.9, 330)}, dentro del rango correcto (10–20 mA). V en R = ${volt(ok.vR)}.`,
    ];
  },
};

const r12: Reto = {
  id: "1.2", fase: 1, titulo: "Tensión directa del LED", concepto: "tension-directa",
  situacion: "Dos pilas AA en serie dan 3 V. Se conectan a una resistencia de 330 Ω y a un LED azul, bien orientado.",
  pregunta: "¿Se enciende el LED azul?",
  opciones: ["No se enciende", "Sí, pero con poco brillo", "Sí, con brillo normal"],
  correcta: 0,
  probar: "Pruebe otros colores de LED y compare las medidas del panel. Debe probar al menos uno más.",
  inicial: { vFuente: 3, color: "azul", ohmios: 330 },
  vRango: null, controles: { color: true },
  listo: (sg) => sg.colores.size >= 2,
  explicar: () => {
    const filas = (Object.keys(LED_VF) as ColorLed[]).map((c) => {
      const r = resolver({ vFuente: 3, ohmios: 330, color: c });
      return `${c} (Vf ${num(LED_VF[c], 1)} V): ${r.corriente > 0 ? amp(r.corriente) : "0 mA, no conduce"}`;
    });
    return [
      "Un LED solo conduce cuando la tensión aplicada supera su tensión directa Vf, que depende del semiconductor. El azul tiene Vf = 3,1 V y la batería solo da 3,0 V: no alcanza el umbral y I = 0 A.",
      `Con 3,0 V y 330 Ω: ${filas.join("; ")}.`,
      "Para encender un LED azul o blanco hace falta una fuente claramente mayor que 3,2 V, por ejemplo tres pilas AA (4,5 V).",
    ];
  },
};

const V13 = 9, R13 = 330, C13: ColorLed = "verde";
const r13: Reto = {
  id: "1.3", fase: 1, titulo: "Corriente del LED", concepto: "corriente-led",
  situacion: "Una batería de 9 V alimenta una resistencia de 330 Ω y un LED verde, bien orientado. Referencia de estados: menos de 10 mA brillo bajo; 10–20 mA correcto; 20–30 mA excesivo; más de 30 mA el LED se daña.",
  pregunta: "¿En qué estado queda el LED?",
  opciones: ["Brillo bajo (menos de 10 mA)", "Brillo correcto (10 a 20 mA)", "Corriente excesiva (20 a 30 mA)", "LED dañado (más de 30 mA)"],
  correcta: 2,
  probar: "Compare con el panel. Baje la tensión de la batería con el deslizador y observe cómo cambian la corriente y el estado.",
  inicial: { vFuente: V13, color: C13, ohmios: R13 },
  vRango: [3, 9], controles: {},
  listo: (sg) => sg.vMovida,
  explicar: () => {
    const rmin = (V13 - LED_VF[C13]) / 0.02;
    const e12 = E12.find((r) => r >= rmin)!;
    const r = resolver({ vFuente: V13, ohmios: R13, color: C13 });
    return [
      `${calcI(V13, LED_VF[C13], R13)}. Está entre 20 y 30 mA: el LED luce, pero se calienta y acorta su vida útil.`,
      `La resistencia disipa P = I²·R = ${watt(r.potenciaR)}, aún dentro de su potencia nominal (0,25 W).`,
      `Para mantener 20 mA o menos haría falta R ≥ (${num(V13, 1)} − ${num(LED_VF[C13], 1)}) / 0,020 = ${num(rmin, 0)} Ω; el siguiente valor E12 es ${num(e12, 0)} Ω, que da ${amp((V13 - LED_VF[C13]) / e12)}.`,
    ];
  },
};

// ---------------- Fase 2: Batería ----------------
const R21 = 220, C21: ColorLed = "rojo";
const r21: Reto = {
  id: "2.1", fase: 2, titulo: "Tensión máxima de la batería", concepto: "voltaje-seguro",
  situacion: "Una resistencia fija de 220 Ω está en serie con un LED rojo bien orientado. La batería es ajustable de 1,5 a 12 V. Se llama tensión máxima segura a la mayor tensión con la que el LED sigue en el rango correcto (hasta 20 mA).",
  pregunta: "¿Cuál es la tensión máxima segura de la batería?",
  opciones: ["Menos de 4,5 V", "Entre 4,5 V y 7 V", "Entre 7 V y 9,5 V", "Más de 9,5 V"],
  correcta: dentro(voltajeMaximoSeguro(R21, LED_VF[C21]), [0, 4.5, 7, 9.5]),
  probar: "Suba la tensión con el deslizador, poco a poco, hasta ver el LED en brillo correcto, en corriente excesiva y dañado. Anote a qué tensión cambia cada estado.",
  inicial: { vFuente: 3, color: C21, ohmios: R21 },
  vRango: [1.5, 12], controles: {},
  listo: (sg) => sg.estados.has("correcto") && sg.estados.has("excesivo") && sg.estados.has("danado"),
  explicar: () => {
    const vf = LED_VF[C21];
    const [a, b, c] = [voltajeMinimoCorrecto(R21, vf), voltajeMaximoSeguro(R21, vf), voltajeDanoLed(R21, vf)];
    return [
      `Se despeja la tensión de I = (V − Vf) / R: V = Vf + I·R. Con Vf = ${num(vf, 1)} V y R = 220 Ω:`,
      `10 mA → V = ${num(vf, 1)} + 0,010 · 220 = ${num(a, 1)} V. 20 mA → V = ${num(vf, 1)} + 0,020 · 220 = ${num(b, 1)} V. 30 mA → V = ${num(vf, 1)} + 0,030 · 220 = ${num(c, 1)} V.`,
      `El rango que mantiene 10–20 mA es de ${num(a, 1)} V a ${num(b, 1)} V. Entre ${num(b, 1)} V y ${num(c, 1)} V el estado es excesivo, y por encima de ${num(c, 1)} V (más de 30 mA) el LED se daña.`,
    ];
  },
};

const R22 = 47, C22: ColorLed = "rojo";
const r22: Reto = {
  id: "2.2", fase: 2, titulo: "La resistencia también se daña", concepto: "potencia-resistencia",
  situacion: "Una resistencia de carbón de 47 Ω y 1/4 W (0,25 W) está en serie con un LED rojo bien orientado. La batería es ajustable de 1,5 a 12 V. La resistencia se sobrecalienta si disipa más de 0,5 W.",
  pregunta: "Al subir la tensión de la batería, ¿qué componente falla primero?",
  opciones: ["Los dos a la vez", "La resistencia", "El LED", "Ninguno: la batería no llega a tanta tensión"],
  correcta: primeroEnFallar(R22, LED_VF[C22]) === "led" ? 2 : 1,
  probar: "Suba la tensión y observe qué ocurre. Después reemplace lo dañado, coloque un cable sobre el LED (cortocircuito accidental) y vuelva a subir la tensión hasta ver qué ocurre con la resistencia.",
  inicial: { vFuente: 1.5, color: C22, ohmios: R22 },
  vRango: [1.5, 12], controles: { puente: true },
  listo: (sg) => sg.estados.has("danado") && sg.resVista,
  explicar: () => {
    const vf = LED_VF[C22];
    const vl = voltajeDanoLed(R22, vf), vr = voltajeDanoR(R22, vf);
    const cc = resolver({ vFuente: 12, ohmios: R22, color: C22, ledPuenteado: true });
    return [
      `Falla primero el LED. Llega a 30 mA con V = ${f2(vl)} V, y en ese instante la resistencia disipa solo P = I²·R = (0,030 A)² · 47 Ω = ${watt(0.03 ** 2 * R22)}, muy por debajo de 0,25 W.`,
      `La resistencia necesitaría 0,5 W: I = √(P/R) = √(0,5 / 47) = ${amp(Math.sqrt(0.5 / R22))}, lo que exige V = ${f2(vr)} V. Como el LED se daña antes y abre el circuito, no se llega a esa tensión.`,
      `Con un cable sobre el LED, la resistencia queda sola frente a la fuente: P = V² / R. A 12,0 V: (12,0)² / 47 = ${watt(cc.potenciaR)}, mucho más de 0,5 W. Supera 0,5 W desde V = √(0,5 · 47) = ${f2(Math.sqrt(0.5 * R22))} V.`,
    ];
  },
};

const R23 = 330, C23: ColorLed = "verde";
const O23 = [3, 6, 9, 12];
const r23: Reto = {
  id: "2.3", fase: 2, titulo: "Elegir la tensión adecuada", concepto: "voltaje-seguro",
  situacion: "Una resistencia fija de 330 Ω está en serie con un LED verde bien orientado. Hay que elegir la tensión de la batería para que el LED quede con brillo correcto (10–20 mA).",
  pregunta: "¿Cuál de estas tensiones elegiría?",
  opciones: O23.map((v) => `${v} V`),
  correcta: O23.findIndex((v) => resolver({ vFuente: v, ohmios: R23, color: C23 }).estado === "correcto"),
  probar: "Fije la tensión con el deslizador y pulse «Verificar». Puede intentarlo varias veces; se cuentan los intentos.",
  inicial: { vFuente: 1.5, color: C23, ohmios: R23 },
  vRango: [1.5, 12], controles: {}, verificar: true,
  listo: (sg) => sg.verificado,
  explicar: () => {
    const vf = LED_VF[C23];
    const [a, b] = [voltajeMinimoCorrecto(R23, vf), voltajeMaximoSeguro(R23, vf)];
    const fila = O23.map((v) => { const r = resolver({ vFuente: v, ohmios: R23, color: C23 }); return `${num(v, 1)} V → ${r.corriente > 0 ? amp(r.corriente) : "0 mA"}`; });
    return [
      `Para 10–20 mA se necesita V = Vf + I·R: de ${num(vf, 1)} + 0,010 · 330 = ${num(a, 1)} V a ${num(vf, 1)} + 0,020 · 330 = ${num(b, 1)} V.`,
      `Con las opciones del enunciado: ${fila.join("; ")}.`,
    ];
  },
};

// ---------------- Fase 3: Resistencia y bandas de color ----------------
const nomBandas = (b: readonly ColorBanda[]) => b.slice(0, 3).join("-");
const OPCIONES_BRILLO = ["Poco brillante (menos de 10 mA)", "Brillo correcto (10 a 20 mA)", "Demasiado brillante (más de 20 mA)"];
const opBrillo = (e: EstadoLed) => (e === "bajo" || e === "sin-corriente" ? 0 : e === "correcto" ? 1 : 2);
/** Rango válido de R explicado con los números del caso. */
function lineasRango(v: number, c: ColorLed, pMax?: number): string[] {
  const vf = LED_VF[c], dv = v - vf;
  const rg = rangoR(v, vf, pMax)!;
  const e12 = e12Entre(rg.min, rg.max).map((r) => ohm(r));
  const rLed = dv / 0.02;
  const l = [`Para 10–20 mA cae en R la tensión V − Vf = ${num(v, 1)} − ${num(vf, 1)} = ${num(dv, 1)} V. R mínima = ${num(dv, 1)} / 0,020 = ${num(rLed, 0)} Ω; R máxima = ${num(dv, 1)} / 0,010 = ${num(dv / 0.01, 0)} Ω.`];
  if (pMax) l.push(`Con una resistencia de ${watt(pMax)}: P = (V − Vf)² / R ≤ ${num(pMax, 3)} W, luego R ≥ ${num(dv, 1)}² / ${num(pMax, 3)} = ${num(dv * dv / pMax, 0)} Ω. Esa condición sube la R mínima.`);
  l.push(`Sirve cualquier R entre ${num(rg.min, 0)} Ω y ${num(rg.max, 0)} Ω. Valores de la serie E12 que cumplen: ${e12.join(", ")}.`);
  return l;
}

const B31: ColorBanda[] = ["amarillo", "violeta", "marrón", "plateado"];
const L31 = leerBandas(B31)!;
const r31: Reto = {
  id: "3.1", fase: 3, titulo: "Leer el valor", concepto: "lectura-bandas",
  situacion: "Una resistencia de cuatro bandas, de izquierda a derecha: amarillo, violeta, marrón y plateado, se conecta en serie con un LED verde y una batería de 9 V. Puede abrir la tabla de colores.",
  pregunta: "¿Qué valor tiene la resistencia?",
  opciones: ["740 Ω", "47 Ω", ohm(L31.ohmios), "4,7 kΩ"],
  correcta: 2,
  probar: "Pulse «Colocar en el circuito» y compare la corriente medida con la que esperaba según el valor que leyó.",
  inicial: { vFuente: 9, color: "verde", ohmios: L31.ohmios, bandas: B31, ocultaValor: true },
  vRango: null, controles: {}, prueba: "colocar",
  listo: (sg) => sg.verificado,
  explicar: () => {
    const [c1, c2, m, t] = B31;
    return [
      `Lectura banda por banda: 1.ª ${c1} = 4; 2.ª ${c2} = 7; multiplicador ${m} = ×10 (10¹); tolerancia ${t} = ±10 %. Valor = 47 × 10 = ${num(L31.ohmios, 0)} Ω, entre ${num(L31.ohmios * 0.9, 0)} Ω y ${num(L31.ohmios * 1.1, 0)} Ω.`,
      `${calcI(9, LED_VF.verde, L31.ohmios)}, dentro del rango correcto (10–20 mA). Las bandas se leen desde el lado donde están más juntas; la de tolerancia queda separada, a la derecha.`,
    ];
  },
};

const B32: ColorBanda[] = ["rojo", "violeta", "marrón", "plateado"];
const R32 = valorDeBandas("rojo", "violeta", "marrón")!;
const r32: Reto = {
  id: "3.2", fase: 3, titulo: "Pintar la resistencia", concepto: "calculo-resistencia",
  situacion: `Una batería de 9 V alimenta un LED verde en serie con una resistencia que usted debe elegir pintando sus bandas. Objetivo: el LED en brillo correcto (10–20 mA). Como punto de partida se prueba una resistencia con estas bandas: ${nomBandas(B32)}, y plateado.`,
  pregunta: "Con la resistencia de partida, ¿cómo quedaría el LED?",
  opciones: OPCIONES_BRILLO,
  correcta: opBrillo(resolver({ vFuente: 9, ohmios: R32, color: "verde" }).estado),
  probar: "Pinte la 1.ª cifra, la 2.ª cifra y el multiplicador. «Leer valor» muestra el valor de lo pintado; el circuito solo se activa al pulsar «Verificar». Hay varios valores válidos y se cuentan los intentos.",
  inicial: { vFuente: 9, color: "verde", ohmios: R32, bandas: B32, ocultaValor: true },
  vRango: null, controles: {}, prueba: "pintar", verificar: true,
  listo: (sg) => sg.verificado,
  explicar: () => {
    const i = resolver({ vFuente: 9, ohmios: R32, color: "verde" });
    return [
      ...lineasRango(9, "verde"),
      `Por ejemplo, 470 Ω se pinta amarillo-violeta-marrón: ${calcI(9, LED_VF.verde, 470)}. La resistencia de partida (${nomBandas(B32)} = 27 × 10 = ${num(R32, 0)} Ω) daba ${amp(i.corriente)}, por encima de 20 mA.`,
    ];
  },
};

const B33: ColorBanda[] = ["verde", "azul", "marrón", "plateado"];
const R33 = valorDeBandas("verde", "azul", "marrón")!;
const P33 = 0.125;
const r33: Reto = {
  id: "3.3", fase: 3, titulo: "Pintar con límite de potencia", concepto: "potencia-resistencia",
  situacion: `Una fuente de 12 V alimenta un LED rojo en serie con una resistencia de 1/8 W (${watt(P33)}). El LED debe quedar en brillo correcto (10–20 mA) y la resistencia no debe disipar más de su potencia nominal. Punto de partida: ${nomBandas(B33)}, y plateado.`,
  pregunta: "Con la resistencia de partida, ¿cómo quedaría el LED?",
  opciones: OPCIONES_BRILLO,
  correcta: opBrillo(resolver({ vFuente: 12, ohmios: R33, color: "rojo" }).estado),
  probar: "Pinte las bandas y pulse «Verificar». Fíjese también en la potencia que indica el panel. Se cuentan los intentos.",
  inicial: { vFuente: 12, color: "rojo", ohmios: R33, bandas: B33, ocultaValor: true, pNominal: P33 },
  vRango: null, controles: {}, prueba: "pintar", verificar: true, pMax: P33,
  listo: (sg) => sg.verificado,
  explicar: () => {
    const i = resolver({ vFuente: 12, ohmios: R33, color: "rojo" });
    return [
      ...lineasRango(12, "rojo", P33),
      `La resistencia de partida (${nomBandas(B33)} = 56 × 10 = ${num(R33, 0)} Ω) deja al LED en ${amp(i.corriente)}, pero disipa ${watt(i.potenciaR)}, más que los ${watt(P33)} que soporta. Hay que mirar la corriente y también la potencia.`,
    ];
  },
};

// ---------------- Trivia y fases ----------------
const T = (id: string, concepto: Concepto, pregunta: string, opciones: string[], correcta: number, explicacion: string): Pregunta =>
  ({ id, concepto, pregunta, opciones, correcta, explicacion });

export const FASES: Fase[] = [
  {
    id: 1, titulo: "Luces y diodos", resumen: "Polaridad, tensión directa y corriente del LED.",
    retos: [r11, r12, r13],
    trivia: [
      T("1.T1", "polaridad", "¿Qué terminal del LED debe quedar hacia el borne positivo de la batería?",
        ["El cátodo (pata corta, lado plano)", "El ánodo (pata larga)", "Cualquiera de los dos", "Depende del color del LED"], 1,
        "El LED conduce solo si el ánodo tiene mayor potencial que el cátodo."),
      T("1.T2", "corriente-led", "¿Para qué se pone una resistencia en serie con un LED?",
        ["Para elevar la tensión de la batería", "Para cambiar el color de la luz", "Para limitar la corriente, que el LED no limita por sí mismo", "Para que el LED conduzca en inverso"], 2,
        "Pasada su Vf, la corriente del LED crece muy deprisa; la resistencia fija el valor con I = (V − Vf) / R."),
    ],
  },
  {
    id: 2, titulo: "Batería", resumen: "Tensión máxima segura y potencia en la resistencia.",
    retos: [r21, r22, r23],
    trivia: [
      T("2.T1", "voltaje-seguro", "Con la misma resistencia, si sube la tensión de la batería, la corriente del LED…",
        ["Disminuye", "Aumenta, porque I = (V − Vf) / R crece", "No cambia: el LED la fija", "Es siempre 20 mA"], 1,
        "V − Vf es la tensión que cae en la resistencia; al crecer V, crece I."),
      T("2.T2", "potencia-resistencia", "Una resistencia de 1/4 W disipa 0,6 W durante un tiempo. ¿Qué ocurre?",
        ["Nada: la potencia nominal es orientativa", "Su valor en ohmios baja a la mitad", "Se sobrecalienta y puede quemarse", "El LED brilla más"], 2,
        "Por encima de su potencia nominal el calor no se evacua y la resistencia se degrada (aquí, el límite se fija en 0,5 W)."),
    ],
  },
  {
    id: 3, titulo: "Resistencia y placas", resumen: "Lectura y pintado de bandas de color (la protoboard llegará después).", tablaColores: true,
    retos: [r31, r32, r33],
    trivia: [
      T("3.T1", "lectura-bandas", "En una resistencia de cuatro bandas, ¿qué indica la tercera banda?",
        ["La tolerancia del valor", "La segunda cifra del valor", "La potencia nominal en vatios", "El multiplicador: la potencia de 10 por la que se multiplican las dos cifras"], 3,
        "Las dos primeras bandas son cifras, la tercera es el multiplicador y la cuarta la tolerancia."),
      T("3.T2", "calculo-resistencia", "Con la misma fuente, se cambia la resistencia en serie con un LED por otra de menor valor. La corriente…",
        ["Aumenta: la misma tensión sobre menos resistencia da más corriente", "Disminuye", "No cambia: la fija el LED", "Se anula"], 0,
        "I = (V − Vf) / R: con V y Vf fijas, al bajar R sube I."),
    ],
  },
];
