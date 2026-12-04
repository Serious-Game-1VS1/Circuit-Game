/**
 * Circuitos de las zonas del taller (solo del lado del árbitro: aquí se decide qué es correcto).
 * Cada familia de falla (`Familia`) arma su circuito con la pieza elegida y lo resuelve con el motor.
 * Cifras del anteproyecto (Figura 8 y Anexo 5); el voltaje lo elige el generador (generador.ts).
 */
import { MOTOR_OHMS, R_INTERNA, classify, solve, type ColorLed, type Label, type Part } from "./circuit.js";
import type { Familia, Verdict } from "../protocol.js";
import { candidatosPlaca3, CATALOGO, codificar, decodificar, evaluarPlaca3, plantillaDe, type Plantilla } from "./placa3.js";
/** Plantilla de una zona de la placa: la del árbitro o, en la vista del cliente (no la lleva), la de su enunciado. */
const plantillaZ = (z: { plantilla?: string; enunciado?: string }) => z.plantilla ?? plantillaDe(z.enunciado);
import { marcar, partesDiag, type Averia } from "./diagnostico.js";
import { candidatos, evaluarEjercicio, visto, type Ejercicio } from "./ejercicios.js";

// supuesto: calefactor del Reactor de 12,4 Ω (0,698 A a 9 V) que en falla baja a 3,1 Ω (2,50 A) y aguanta 1,5 A.
export const HEATER_OHMS = { normal: 12.4, falla: 3.1 } as const;
export const HEATER_MAX_A = 1.5;

/** Perilla: 21 pasos de 50 Ω (0 a 1000 Ω) en serie con un LED; más resistencia = menos corriente. */
export const PASOS_PERILLA = 20;
export const OHMS_PASO = 50;
export const ohmsPerilla = (paso: string | number): number => Math.max(1, Number(paso) * OHMS_PASO); // 1 Ω mínimo: el motor no admite un cable ideal en un resistor
/** Perilla de VOLTAJE (zona «perilla» con `led`): resistencia fija y la perilla sube la fuente de 0 a `volts`. Con 100 Ω ningún voltaje sirve a la vez para el rojo y el azul. */
export const FUENTE_OHMS = 100;
export const voltsFuente = (max: number, paso: string | number): number => (max * Number(paso)) / PASOS_PERILLA;

/** Qué piezas puede ofrecer la gaveta de cada familia (id de pieza = lo que manda el cliente). */
export const PIEZAS: Record<Familia, readonly string[]> = {
  led: ["100", "220", "470", "1000"],
  cabina: ["100", "220", "470", "1000"],
  // supuesto: el cableado libre de la placa se reduce a elegir entre tres montajes.
  luces: ["serie", "paralelo", "puente"],
  interruptor: ["serie", "paralelo"],
  // supuesto: tercer fusible de 0,5 A, que se funde con el consumo normal.
  fusible: ["0.5", "1", "3"],
  // nivel 2: LED montado al revés (se corrige girándolo) y camino cortado (se empalma).
  invertido: ["directa", "inversa"],
  abierto: ["empalmar", "dejar"],
  // nivel 2: LED con dos resistencias de 220 Ω (una = 220, serie = 440, paralelo = 110); divisor R1 → R2; R + diodo + LED.
  combinar: ["una", "serie", "paralelo"],
  divisor: ["100", "220", "470", "1000"],
  protegido: ["100", "220", "470", "1000"],
  // nivel 2: repuestos de la gaveta para la pieza muerta de una cadena (cable, LED bien o girado, resistencias).
  cadena: ["cable", "led", "ledInv", "r100", "r220", "r470", "r1000"],
  fusible3: [
    // nivel 3: vidrio 5x20 y 6,3x32 (F rápido, T lento) y cuchilla de coche (el color dice los amperios); id = «forma:amperios».
    ...[0.5, 1, 2, 5].flatMap((a) => ["F", "T"].map((l) => `5x20${l}:${a}`)),
    ...[10, 15, 20].flatMap((a) => ["F", "T"].map((l) => `6x32${l}:${a}`)),
    ...[5, 7.5, 10, 15, 20, 25, 30].map((a) => `car:${a}`),
  ],
  // nivel 3, placa experta: piezas de las gavetas (la jugada es la placa entera; ver placa3.ts)
  placa3: CATALOGO,
  // Mecánica 3 «Perilla del potenciómetro»: la jugada es el paso (0..20) al que el jugador deja la perilla; ver `ohmsPerilla`.
  perilla: Array.from({ length: PASOS_PERILLA + 1 }, (_, k) => String(k)),
  // Diagnóstico: la jugada es marcar la pieza averiada (1..n) del circuito ya armado; ver diagnostico.ts
  diagnostico: [1, 2, 3, 4].map(marcar),
  // ejercicios de la partida: la jugada es un texto, no una pieza de gaveta (ejercicios.ts)
  empuje: [], freno: [], reparar: [], linterna: [], armar: [],
};
/** Amperios nominales de un fusible: «0.5» (nivel 2) o «5x20T:2» (nivel 3). */
export const amperios = (pieza: string): number => Number(pieza.split(":").pop());

/** Todas las jugadas que se pueden probar en una zona: sus opciones o, en la cadena, «hueco:repuesto» de cada hueco con cada repuesto; en la placa, los montajes típicos (candidatosPlaca3). */
export const jugadas = (z: { circuito?: Familia; opciones: readonly string[]; cadena?: readonly string[]; plantilla?: string; enunciado?: string; ajustable?: boolean; inicial?: string; ej?: Ejercicio }): string[] => // el plano filtra al evaluar
  z.ej ? candidatos(visto(z.ej))
  : z.circuito === "placa3" ? candidatosPlaca3(plantillaZ(z) as Plantilla, z.opciones, z.ajustable ? z.inicial : undefined).map(codificar)
  : z.cadena && z.circuito !== "diagnostico" ? z.cadena.flatMap((_, k) => z.opciones.map((o) => `${k + 1}:${o}`)) : [...z.opciones];

/** Zona tal como la ven montar/evaluar/medir; `r1` es la resistencia fija del divisor (Ω). */
export interface ZonaCircuito { circuito: Familia; volts: number; r1?: number; /** placa3 con fuente ajustable. */ ajustable?: boolean; /** placa3 con plano. */ esquema?: string;
  /** Perilla de voltaje: color del LED. Sin él, la perilla es la de resistencia. */ led?: ColorLed;
  /** fusible3: corriente normal del circuito (A) y si la carga es un motor (arranque: solo aguanta un fusible lento «T»). */
  consumo?: number; arranque?: boolean;
  /** Cadena: piezas en serie desde el + ("cable", "led" o "r220"…) y cuál (1..n) está muerta por dentro. */
  cadena?: readonly string[]; muerta?: number;
  /** Diagnóstico: avería de la pieza `muerta` y, si es «valor», los Ω reales. */
  averia?: Averia; real?: number; /** Diagnóstico en dos ramas: primera pieza de la de abajo. */ rama?: number;
  /** placa3: plantilla del problema y piezas de la gaveta (de ellas sale el objetivo; ver placa3.ts). */
  plantilla?: string; enunciado?: string; opciones?: readonly string[];
  /** Ejercicio de la partida: manda sobre todo lo demás (ver ejercicios.ts). */ ej?: Ejercicio }

/** Pieza que el jugador puede mandar: de la gaveta, o en la cadena «hueco:repuesto» («2:led») o «ninguna» (nada puesto, para medir). */
export const piezaValida = (z: { circuito: Familia; opciones: readonly string[]; cadena?: readonly string[]; ej?: Ejercicio }, p: string): boolean =>
  z.ej ? evaluarEjercicio(z.ej, p) !== null
  : z.circuito === "placa3" ? decodificar(p, z.opciones) !== null
  : z.circuito !== "cadena" ? z.opciones.includes(p)
    : p === "ninguna" || (/^[1-9]:/.test(p) && Number(p[0]) <= (z.cadena?.length ?? 0) && z.opciones.includes(p.slice(2)));
/** Divisor del Reactor: la tensión del nodo medio entra a un pin de Arduino (máx. 5 V). */
export const DIVISOR_V = { poco: 4, correcto: 5, quema: 5.5 } as const;

/** Calefactor del Reactor: constantes del nivel 2; en fusible3 se deriva del consumo impreso (12 V fijos: no cambia con el margen de la batería). */
export const calefactor = (z: ZonaCircuito) => {
  if (z.circuito !== "fusible3" || !z.consumo) return { ...HEATER_OHMS, maxA: HEATER_MAX_A };
  return { normal: 12 / z.consumo - R_INTERNA, falla: 12 / (1.3 * z.consumo) - R_INTERNA, maxA: 1.15 * z.consumo };
};

const RANK: Label[] = ["correcto", "poco", "demasiado", "se quema"];
const worst = (ls: Label[]) => ls.reduce((a, b) => (RANK.indexOf(b) > RANK.indexOf(a) ? b : a));

/**
 * Familia de una zona con la pieza `pieza` (la batería es siempre parts[0]). `puntos` nombra las
 * piezas que el multímetro puede medir: "pieza" (la elegida en la gaveta), "carga1" y "carga2".
 */
export interface Montaje { parts: Part[]; puntos: Record<string, number> }
export function montar(z: ZonaCircuito, pieza: string, calefactorOhms?: number): Montaje {
  const bat: Part = { kind: "battery", a: 1, b: 0, volts: z.volts };
  switch (z.circuito) {
    case "perilla": // potenciómetro → LED: mismo circuito que el Radar con R = paso × 50 Ω; con `led`, fuente variable → 100 Ω → LED de ese color
      if (!z.led) return montar({ ...z, circuito: "led" }, String(ohmsPerilla(pieza)));
      return { parts: [{ kind: "battery", a: 1, b: 0, volts: voltsFuente(z.volts, pieza) }, { kind: "resistor", a: 1, b: 2, ohms: FUENTE_OHMS }, { kind: "led", a: 2, b: 0, color: z.led }], puntos: { pieza: 1, carga1: 2 } };
    case "led":
    case "cabina": {
      // Radar (y luz testigo): R → LED. Cabina de nivel 1: R → dos LED en paralelo.
      const parts: Part[] = [bat, { kind: "resistor", a: 1, b: 2, ohms: Number(pieza) }, { kind: "led", a: 2, b: 0 }];
      if (z.circuito === "cabina") parts.push({ kind: "led", a: 2, b: 0 });
      return { parts, puntos: z.circuito === "cabina" ? { pieza: 1, carga1: 2, carga2: 3 } : { pieza: 1, carga1: 2 } };
    }
    case "combinar": { // LED con dos resistencias de 220 Ω: una sola, en serie o en paralelo.
      const n = pieza === "serie" ? 3 : 2;
      const rs: Part[] = (pieza === "una" ? [[1, 2]] : pieza === "serie" ? [[1, 2], [2, 3]] : [[1, 2], [1, 2]]).map(([a, b]) => ({ kind: "resistor", a: a!, b: b!, ohms: 220 }));
      const parts: Part[] = [bat, ...rs, { kind: "led", a: n, b: 0 }];
      return { parts, puntos: { pieza: 1, carga1: parts.length - 1 } };
    }
    case "divisor": // batería → R1 (fija) → R2 (elegida) → masa; pieza = R2, carga1 = R1; el nodo medio es la tensión de R2.
      return { parts: [bat, { kind: "resistor", a: 1, b: 2, ohms: z.r1 ?? 470 }, { kind: "resistor", a: 2, b: 0, ohms: Number(pieza) }], puntos: { pieza: 2, carga1: 1 } };
    case "protegido": // R → diodo de protección → LED: cada pieza en serie se come su tensión.
      return { parts: [bat, { kind: "resistor", a: 1, b: 2, ohms: Number(pieza) }, { kind: "diode", a: 2, b: 3 }, { kind: "led", a: 3, b: 0 }], puntos: { pieza: 1, carga1: 3, carga2: 2 } };
    case "invertido": // R → LED; "inversa" = el LED con el ánodo a tierra (no conduce).
      return { parts: [bat, { kind: "resistor", a: 1, b: 2, ohms: 470 }, pieza === "inversa" ? { kind: "led", a: 0, b: 2 } : { kind: "led", a: 2, b: 0 }], puntos: { pieza: 1, carga1: 2 } };
    case "abierto": // R → hueco → LED; "empalmar" cierra el hueco con un cable, "dejar" lo deja (resistencia enorme).
      return {
        parts: [bat, pieza === "empalmar" ? { kind: "wire", a: 1, b: 2 } : { kind: "resistor", a: 1, b: 2, ohms: 1e9 }, { kind: "resistor", a: 2, b: 3, ohms: 470 }, { kind: "led", a: 3, b: 0 }],
        puntos: { pieza: 1, carga1: 3 },
      };
    case "cadena": { // batería → n piezas en serie → masa; la muerta es un corte (1e9 Ω); el repuesto entra en el hueco `k`. puntos t1..tn = cada pieza.
      const cad = z.cadena!, [k, rep] = pieza === "ninguna" ? [0, ""] : [Number(pieza[0]), pieza.slice(2)];
      const parts: Part[] = [bat, ...cad.map((tipo, i): Part => {
        const a = i + 1, b = i + 1 === cad.length ? 0 : i + 2, id = i + 1 === k ? rep : i + 1 === z.muerta ? "muerta" : tipo;
        return id === "cable" ? { kind: "wire", a, b } : id === "led" ? { kind: "led", a, b } : id === "ledInv" ? { kind: "led", a: b, b: a }
          : { kind: "resistor", a, b, ohms: id === "muerta" ? 1e9 : Number(id.slice(1)) };
      })];
      return { parts, puntos: Object.fromEntries(cad.map((_, i) => [`t${i + 1}`, i + 1])) };
    }
    case "luces": {
      const lamps: Part[] = pieza === "serie"
        ? [{ kind: "lamp", a: 1, b: 2 }, { kind: "lamp", a: 2, b: 0 }]
        : [{ kind: "lamp", a: 1, b: 0 }, { kind: "lamp", a: 1, b: 0 }];
      return { parts: [bat, ...lamps, ...(pieza === "puente" ? [{ kind: "wire", a: 1, b: 0 } as Part] : [])], puntos: { carga1: 1, carga2: 2 } };
    }
    case "interruptor":
      // Interruptor cerrado (= cable) en serie con el motor; en paralelo, al cerrarlo cortocircuita la batería.
      // carga1 = motor, carga2 = interruptor (columnas 1 y 2 de la placa del cliente).
      return pieza === "serie"
        ? { parts: [bat, { kind: "wire", a: 1, b: 2 }, { kind: "motor", a: 2, b: 0 }], puntos: { carga1: 2, carga2: 1 } }
        : { parts: [bat, { kind: "motor", a: 1, b: 0 }, { kind: "wire", a: 1, b: 0 }], puntos: { carga1: 1, carga2: 2 } };
    case "placa3": throw new Error("placa3 se arma con placa3.ts");
    case "empuje": case "freno": case "reparar": case "linterna": case "armar": throw new Error("los ejercicios se juzgan con ejercicios.ts");
    case "diagnostico": // circuito fijo con su avería; `pieza` no cambia nada (no se pone ninguna). puntos t1..tn = cada pieza.
      return { parts: partesDiag({ ...z, cadena: z.cadena! }), puntos: Object.fromEntries(z.cadena!.map((_, i) => [`t${i + 1}`, i + 1])) };
    case "fusible":
    case "fusible3": {
      const c = calefactor(z);
      return {
        parts: [bat, { kind: "fuse", a: 1, b: 2, maxA: amperios(pieza) }, { kind: "heater", a: 2, b: 0, ohms: calefactorOhms ?? c.falla, maxA: c.maxA }],
        puntos: { pieza: 1, carga1: 2 },
      };
    }
  }
}

/** Veredicto de una zona con la pieza `pieza` y la batería `volts`. Sin cifras. */
export function evaluar(z: ZonaCircuito, pieza: string): Verdict {
  if (z.ej) return evaluarEjercicio(z.ej, pieza) ?? "mal";
  switch (z.circuito) {
    case "empuje": case "freno": case "reparar": case "linterna": case "armar": return "mal"; // sin ejercicio no hay nada que juzgar
    case "placa3": return evaluarPlaca3({ ...z, plantilla: plantillaZ(z) }, pieza);
    case "diagnostico": return pieza === marcar(z.muerta ?? 0) ? "correcto" : "mal"; // marcar una sana: fallo normal (enfriamiento), nunca quema
    case "perilla": {
      if (!z.led) return evaluar({ ...z, circuito: "led" }, String(ohmsPerilla(pieza)));
      const r = solve(montar(z, pieza).parts);
      return r.short ? "corto" : r.parts.at(-1)!.label!;
    }
    case "led":
    case "cabina": {
      const r = solve(montar(z, pieza).parts);
      return r.short ? "corto" : worst(r.parts.slice(2).map((p) => p.label!));
    }
    case "divisor": {
      const { parts, puntos } = montar(z, pieza);
      const r = solve(parts);
      if (r.short) return "corto";
      const v = r.parts[puntos.pieza!]!.volts;
      return v < DIVISOR_V.poco ? "poco" : v <= DIVISOR_V.correcto ? "correcto" : v <= DIVISOR_V.quema ? "demasiado" : "se quema";
    }
    case "invertido":
    case "abierto":
    case "combinar":
    case "protegido": {
      const r = solve(montar(z, pieza).parts);
      return r.short ? "corto" : r.parts.at(-1)!.label!;
    }
    case "cadena": { // correcto = el LED enciende bien; sin LED (o con el corte aún abierto) no enciende
      const { parts } = montar(z, pieza), r = solve(parts), i = parts.findIndex((p) => p.kind === "led");
      return r.short ? "corto" : i < 0 ? "poco" : r.parts[i]!.label!;
    }
    case "luces": {
      // Meta: paralelo, para que si una luz se funde la otra siga encendida (RF-04: se quita cada carga por turno).
      const { parts } = montar(z, pieza);
      if (solve(parts).short) return "corto";
      return classify(parts, [1, 2]) === "paralelo" ? "correcto" : "poco";
    }
    case "interruptor": {
      const { parts, puntos } = montar(z, pieza);
      const r = solve(parts);
      if (r.short) return "corto";
      return Math.abs(r.parts[puntos.carga1!]!.amps) >= 0.9 * (z.volts / (MOTOR_OHMS + R_INTERNA)) ? "correcto" : "poco";
    }
    case "fusible":
    case "fusible3": {
      const c = calefactor(z), run = (ohms: number) => solve(montar(z, pieza, ohms).parts);
      const falla = run(c.falla);
      if (falla.short) return "corto";
      if (falla.parts[2]!.label === "se quema") return "se quema"; // fusible grueso: no corta la falla
      const normal = run(c.normal);
      if (normal.short) return "corto";
      // fusible fino: corta también el consumo normal; con un motor (arranque) el rápido «F» se funde al arrancar
      return normal.parts[1]!.blown || (z.arranque && /F:/.test(pieza)) ? "poco" : "correcto";
    }
  }
}
