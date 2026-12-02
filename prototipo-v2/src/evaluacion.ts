/** Registro de evaluación: lógica pura, sin DOM. El almacenamiento se inyecta (localStorage en la app). */

export type Concepto =
  | "polaridad" | "tension-directa" | "corriente-led" | "voltaje-seguro" | "potencia-resistencia"
  | "lectura-bandas" | "calculo-resistencia";

export const CONCEPTOS: readonly Concepto[] = [
  "polaridad", "tension-directa", "corriente-led", "voltaje-seguro", "potencia-resistencia", "lectura-bandas", "calculo-resistencia",
];

export const ETIQUETA_CONCEPTO: Record<Concepto, string> = {
  polaridad: "Polaridad del LED",
  "tension-directa": "Tensión directa (Vf)",
  "corriente-led": "Corriente del LED",
  "voltaje-seguro": "Voltaje máximo seguro",
  "potencia-resistencia": "Potencia en la resistencia",
  "lectura-bandas": "Lectura de bandas de color",
  "calculo-resistencia": "Resistencia en serie con el LED",
};

/** Sugerencia de repaso por concepto: recuerda el principio, sin dar la respuesta de ningún reto. */
export const REPASO_CONCEPTO: Record<Concepto, string> = {
  polaridad: "el LED es un diodo: solo conduce con el ánodo a mayor potencial que el cátodo.",
  "tension-directa": "cada color de LED tiene su tensión directa Vf; la fuente debe superarla para que circule corriente.",
  "corriente-led": "la corriente es I = (V − Vf) / R y el LED trabaja bien entre 10 y 20 mA.",
  "voltaje-seguro": "al subir la tensión sube la corriente: V = Vf + I·R fija cada límite.",
  "potencia-resistencia": "la resistencia disipa P = I²·R y no debe superar su potencia nominal.",
  "lectura-bandas": "cifra, cifra, multiplicador y tolerancia; apóyese en la tabla de colores.",
  "calculo-resistencia": "despeje R = (V − Vf) / I para la corriente deseada y elija un valor comercial.",
};

export interface Evento {
  fase: number;
  reto: string;
  concepto: Concepto;
  /** Texto de la opción elegida en la predicción. */
  prediccion: string;
  correcta: boolean;
  /** Comprobaciones hechas durante la prueba (p. ej. pulsaciones de «Verificar»). */
  intentos: number;
  ms: number;
  pistasUsadas: number;
  /** El alumno pulsó «Ver explicación y continuar» sin lograr el objetivo de la prueba. Ausente en lo guardado antes de existir. */
  rendido?: boolean;
}

export interface Almacen {
  getItem(k: string): string | null;
  setItem(k: string, v: string): void;
  removeItem(k: string): void;
}

export const CLAVE = "lab.evaluacion.v1";

export interface ResumenConcepto {
  concepto: Concepto;
  /** Predicciones registradas. */
  intentos: number;
  aciertos: number;
  pistas: number;
}

export function resumenPorConcepto(eventos: readonly Evento[]): ResumenConcepto[] {
  return CONCEPTOS.map((concepto) => {
    const ev = eventos.filter((e) => e.concepto === concepto);
    return { concepto, intentos: ev.length, aciertos: ev.filter((e) => e.correcta).length, pistas: ev.reduce((a, e) => a + e.pistasUsadas, 0) };
  });
}

const esEvento = (x: unknown): x is Evento => {
  const e = x as Evento;
  return !!e && typeof e.reto === "string" && CONCEPTOS.includes(e.concepto) && typeof e.correcta === "boolean";
};

export function crearRegistro(almacen?: Almacen) {
  let eventos: Evento[] = [];
  try {
    const crudo = almacen?.getItem(CLAVE);
    const datos: unknown = crudo ? JSON.parse(crudo) : [];
    if (Array.isArray(datos)) eventos = datos.filter(esEvento);
  } catch { /* datos corruptos o almacenamiento no disponible: se empieza vacío */ }

  const guardar = () => { try { almacen?.setItem(CLAVE, JSON.stringify(eventos)); } catch { /* cuota o modo privado: queda en memoria */ } };

  return {
    registrar(e: Evento) { eventos.push(e); guardar(); },
    eventos: (): readonly Evento[] => eventos,
    /** Ids de retos y preguntas ya respondidos. */
    completados: (): Set<string> => new Set(eventos.map((e) => e.reto)),
    resumen: () => resumenPorConcepto(eventos),
    reiniciar() { eventos = []; try { almacen?.removeItem(CLAVE); } catch { /* sin almacenamiento */ } },
  };
}
