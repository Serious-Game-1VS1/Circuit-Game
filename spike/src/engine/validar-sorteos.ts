/**
 * Validador del generador (RF-06, criterio 1): 10 000 sorteos por nivel. Sale con código 1 si alguno
 * es inválido o no se regenera igual con su semilla. Uso: npm run validar:sorteos [-- <sorteos>] [--demo]
 * Sin --demo revisa las 4 mecánicas de la partida (protocolo 5), los niveles 1, 2 y 3, el perfil mixto (el del duelo por defecto), los dos modos demo (cableado y Radar) y las 18 primeras oleadas de Oleadas
 * (con su falla encadenada) y la prueba de propiedad de la placa experta (placa3): N/5 sorteos por plantilla, la referencia cumple con ±5 % y
 * ninguna trampa valida; con --demo, solo los demos. Cada nivel se revisa sin y con Diagnóstico (con: una sola zona, rival incluido) y, aparte, N zonas
 * Diagnóstico: bien formadas, deterministas, lecturas = ley de Ohm a mano y pieza deducible con ≤ 3 medidas frente a todas las averías con el mismo síntoma.
 */
import { PLANTILLAS, sortearProblema, validarProblema } from "./placa3.js";
import { encadena, esDiag, generar, generarOleada, mulberry32, podsRival, sortearDiagnostico, validarPartida, validarPodOleada, validarZona, type Demo, type Perfil } from "./generador.js";
import { PRESUPUESTO_MEDIDAS, averiasPosibles, minMedidas, pruebasDiag, ramasDe, sintoma, type Prueba, type ZonaDiag } from "./diagnostico.js";
import { medir } from "./medir.js";
import { candidatos, evaluarEjercicio, MECANICAS, MODOS_MOTOR, NIVELES_PARTIDA, visto } from "./ejercicios/index.js";
import { generarPartida } from "./sorteoEjercicios.js";

const args = process.argv.slice(2);
const soloDemo = args.includes("--demo");
const N = Number(args.find((a) => /^\d+$/.test(a)) ?? 10_000);
const semillas = mulberry32(20261019); // semillas fijas: cada corrida del CI revisa los mismos sorteos
let malos = 0, rivalMismaPos = 0, rivalOtroPod = 0;
const casos: { nombre: string; nivel: Perfil; demo: Demo; diag?: boolean }[] = [
  ...(soloDemo ? [] : ([1, 2, 3, "mixto"] as const).flatMap((n) => [false, true].map((diag) => ({ nombre: `nivel ${n}${diag ? " con Diagnóstico (+ rival)" : ""}`, nivel: n, demo: false as const, diag })))),
  { nombre: "demo (cableado: Cabina y Turbina)", nivel: 1, demo: "cableado" },
  { nombre: "demo (Radar)", nivel: 1, demo: "radar" },
];
for (const { nombre, nivel, demo, diag = false } of casos) {
  const t = performance.now();
  let ok = 0;
  for (let i = 0; i < N; i++) {
    const s = Math.floor(semillas() * 2 ** 32);
    let e: string | null;
    try {
      const pods = generar(s, nivel, demo, diag);
      e = validarPartida(pods, nivel, demo, diag) ?? (JSON.stringify(generar(s, nivel, demo, diag)) === JSON.stringify(pods) ? null : "no determinista");
      if (!e && diag) { // el rival: también una sola zona Diagnóstico, en el mismo pod, mismas piezas y avería; sus pods 1-3 y demás zonas, los de siempre
        const b = podsRival(pods, s, nivel), da = pods.findIndex((p) => p.zonas.some((z) => esDiag(z)));
        const ib = b.findIndex((p) => p.zonas.some((z) => esDiag(z))), zb = b[ib]?.zonas.find((z) => esDiag(z)), za = pods[da]!.zonas.find((z) => esDiag(z))!;
        e = validarPartida(b, nivel, false, true) ?? (!zb ? "rival sin Diagnóstico" : zb.cadena!.length !== za.cadena!.length || zb.averia !== za.averia ? "rival: otra cantidad de piezas u otra avería" : null);
        if (!e && zb) { rivalMismaPos += Number(zb.muerta === za.muerta); rivalOtroPod += Number(ib !== da); }
      }
    } catch (err) {
      e = String(err);
    }
    if (e === null) ok++;
    else if (malos++ < 20) console.error(`${nombre}, semilla ${s}: ${e}`);
  }
  console.log(`${nombre}: ${ok}/${N} sorteos válidos (${((performance.now() - t) / 1000).toFixed(1)} s)`);
}
// Partida de una mecánica (protocolo 5): 3 pods (niveles 0, 1, 2), cada solución sale "correcto" y está entre los candidatos (bot), determinista.
// también el modo Técnico (las cuatro; la placa con N/10 partidas) y los Maestro de compuerta y placa; la placa Experto la valida test/experto.test.ts
for (const [mecanica, modo] of soloDemo ? [] : MECANICAS.flatMap((m) => MODOS_MOTOR[m].filter((x) => x !== "experto").map((x) => [m, x] as const))) {
  const t = performance.now(), n = mecanica === "placa" ? Math.ceil(N / 10) : N, nombre = `${mecanica}${modo === "aprendiz" ? "" : ` ${modo}`}`; // la placa sortea problemas reales: más lenta
  let ok = 0;
  for (let i = 0; i < n; i++) {
    const s = Math.floor(semillas() * 2 ** 32);
    let e: string | null = null;
    try {
      const pods = generarPartida(s, mecanica, modo);
      if (pods.length !== NIVELES_PARTIDA) e = `no son ${NIVELES_PARTIDA} pods`;
      else if (pods.some((p, k) => p.zonas[0]!.ej!.nivel !== k)) e = "niveles fuera de orden";
      else if (pods.some((p) => evaluarEjercicio(p.zonas[0]!.ej!, p.zonas[0]!.solucion) !== "correcto")) e = "solución que no es correcta";
      else if (pods.some((p) => !candidatos(visto(p.zonas[0]!.ej!)).includes(p.zonas[0]!.solucion))) e = "la solución no está entre los candidatos";
      else if (JSON.stringify(generarPartida(s, mecanica, modo)) !== JSON.stringify(pods)) e = "no determinista";
    } catch (err) {
      e = String(err);
    }
    if (e === null) ok++;
    else if (malos++ < 20) console.error(`${nombre}, semilla ${s}: ${e}`);
  }
  console.log(`${nombre}: ${ok}/${n} partidas válidas (${((performance.now() - t) / 1000).toFixed(1)} s)`);
}
// Oleadas: pods 1 a 18 (oleadas 1 a 6, con la rampa de fallas encadenadas): válidos, deterministas y la encadenada solo donde toca.
for (const nivel of soloDemo ? [] : ([1, 2] as const)) {
  const t = performance.now();
  let ok = 0;
  for (let i = 0; i < N; i++) {
    const s = Math.floor(semillas() * 2 ** 32);
    let e: string | null = null;
    try {
      for (let n = 1; n <= 18 && !e; n++) {
        const p = generarOleada(s, nivel, n);
        e = validarPodOleada(p, nivel) ?? (JSON.stringify(generarOleada(s, nivel, n)) !== JSON.stringify(p) ? `pod ${n}: no determinista` : p.encadenada && !encadena(s, n) ? `pod ${n}: encadenada fuera de la rampa` : null);
      }
    } catch (err) {
      e = String(err);
    }
    if (e === null) ok++;
    else if (malos++ < 20) console.error(`oleadas nivel ${nivel}, semilla ${s}: ${e}`);
  }
  console.log(`oleadas nivel ${nivel}: ${ok}/${N} sorteos válidos (${((performance.now() - t) / 1000).toFixed(1)} s)`);
}
// Placa experta (nivel 3): prueba de propiedad por plantilla (resoluble con margen, trampas que nunca validan, determinista).
for (const p of soloDemo ? [] : PLANTILLAS) {
  const t = performance.now(), n = Math.ceil(N / 5);
  let ok = 0, trampas = 0;
  for (let i = 0; i < n; i++) {
    const s = Math.floor(semillas() * 2 ** 32);
    let e: string | null;
    try {
      const x = sortearProblema(mulberry32(s), p);
      trampas += x.trampas.length;
      e = validarProblema(x) ?? (JSON.stringify(sortearProblema(mulberry32(s), p)) === JSON.stringify(x) ? null : "no determinista");
    } catch (err) {
      e = String(err);
    }
    if (e === null) ok++;
    else if (malos++ < 20) console.error(`placa3/${p}, semilla ${s}: ${e}`);
  }
  console.log(`placa3/${p}: ${ok}/${n} problemas válidos, ${trampas} trampas que nunca validan (${((performance.now() - t) / 1000).toFixed(1)} s)`);
}
// Diagnóstico: N zonas sueltas (y las de la variante del rival). Bien formadas, deterministas, lecturas = ley de Ohm calculada a mano, y la pieza
// averiada siempre se puede deducir con ≤ PRESUPUESTO_MEDIDAS medidas frente a TODAS las averías del catálogo que dan el mismo síntoma.
if (!soloDemo) {
  const t = performance.now(), cuenta = new Map<string, number>(), conTension = new Map<number, number>(), conTodo = new Map<number, number>();
  let ok = 0;
  const lee = (h: ZonaDiag, p: Prueba) => {
    const l = medir({ circuito: "diagnostico", ...h }, "ninguna", p.modo, p.punto)!;
    return "pasa" in l ? `${l.pasa}/${l.ohmios ?? "-"}` : "voltios" in l ? (Math.round(l.voltios * 10) / 10).toFixed(1) : "?"; // el jugador lee a 0,1 V
  };
  for (let i = 0; i < N; i++) {
    const s = Math.floor(semillas() * 2 ** 32);
    let e: string | null = null;
    try {
      const base = sortearDiagnostico(mulberry32(s), 1, undefined, s % 2 === 0), z = i % 2 ? sortearDiagnostico(mulberry32(s ^ 1), 1, base) : base;
      const d = z as ZonaDiag & typeof z, n = d.cadena.length;
      e = validarZona(z) ?? (JSON.stringify(sortearDiagnostico(mulberry32(s), 1, undefined, s % 2 === 0)) !== JSON.stringify(base) ? "no determinista" : null);
      if (!e && z !== base && (n !== base.cadena!.length || d.averia !== base.averia)) e = "rival: otra cantidad de piezas u otra avería";
      // Ley de Ohm a mano: I = (V − 2 V del LED) / (ΣR + 0,5 Ω); abierto → I = 0 y toda la batería en la pieza cortada.
      const R = (j: number) => (j === d.muerta ? (d.averia === "corto" ? 0 : d.averia === "valor" ? d.real! : Infinity) : d.cadena[j - 1] === "cable" ? 0 : d.cadena[j - 1] === "led" ? -1 : Number(d.cadena[j - 1]!.slice(1)));
      // Dos ramas (Averías, etapa 2): cada rama viva lleva I_b = (Vn − 2 V) / ΣR_b, con Vn = (V + g) / (1 + 0,5·g) y g = Σ 1/ΣR_b (la batería y sus 0,5 Ω las comparten).
      const abierto = d.averia === "abierto", sumR = (ks: number[]) => ks.reduce((a, j) => a + Math.max(0, R(j)), 0), ramas = ramasDe(d);
      const cortada = (ks: number[]) => abierto && ks.includes(d.muerta!), vivas = ramas.filter((ks) => !cortada(ks));
      const g = vivas.reduce((a, ks) => a + 1 / sumR(ks), 0), Vn = ramas.length === 1 ? (abierto ? d.volts : d.volts - 0.5 * (d.volts - 2) / (sumR(ramas[0]!) + 0.5)) : (d.volts + g) / (1 + 0.5 * g);
      const I = (ks: number[]) => (cortada(ks) ? 0 : ramas.length === 1 ? (d.volts - 2) / (sumR(ks) + 0.5) : (Vn - 2) / sumR(ks));
      for (const ks of ramas) {
        let suma = 0;
        for (const j of ks) {
          if (e) break;
          const v = (medir(z, "ninguna", "tension", `t${j}`) as { voltios: number }).voltios;
          const esperado = cortada(ks) ? (j === d.muerta ? d.volts : 0) : R(j) === -1 ? 2 : I(ks) * R(j);
          suma += v;
          if (Math.abs(v - esperado) > 0.02) e = `t${j}: lee ${v} V, la ley de Ohm da ${esperado.toFixed(2)} V`;
        }
        const total = cortada(ks) ? d.volts : Vn;
        if (!e && Math.abs(suma - total) > 0.05) e = `las caídas suman ${suma.toFixed(2)} V y no ${total.toFixed(2)} V`;
      }
      // Distinguible: frente a todas las averías del catálogo con el mismo síntoma.
      const hs = averiasPosibles(d).filter((h) => sintoma(h) === sintoma(d));
      if (!e && !hs.some((h) => h.muerta === d.muerta && h.averia === d.averia && h.real === d.real)) e = "la avería real no está en el catálogo";
      const todo = minMedidas(hs, pruebasDiag(n), lee, PRESUPUESTO_MEDIDAS), tension = minMedidas(hs, pruebasDiag(n, ["tension"]), lee, n);
      if (!e && todo > PRESUPUESTO_MEDIDAS) e = `hace falta más de ${PRESUPUESTO_MEDIDAS} medidas`;
      conTodo.set(todo, (conTodo.get(todo) ?? 0) + 1); conTension.set(tension, (conTension.get(tension) ?? 0) + 1);
      for (const k of [`${d.averia}/${n} piezas/${sintoma(d)}`, `batería ${d.volts} V`]) cuenta.set(k, (cuenta.get(k) ?? 0) + 1);
    } catch (err) {
      e = String(err);
    }
    if (e === null) ok++;
    else if (malos++ < 20) console.error(`diagnostico, semilla ${s}: ${e}`);
  }
  const fila = (m: Map<number, number>) => [...m].sort((a, b) => a[0] - b[0]).map(([k, v]) => `${k === Infinity ? "imposible" : k} medidas: ${v}`).join(", ");
  console.log(`duelos con Diagnóstico: rival con la avería en la misma posición que A ${rivalMismaPos}, en otro pod ${rivalOtroPod}`);
  console.log(`diagnostico: ${ok}/${N} zonas válidas (${((performance.now() - t) / 1000).toFixed(1)} s)`);
  console.log(`  mínimo de medidas para hallar la pieza (tensión y continuidad): ${fila(conTodo)}`);
  console.log(`  mínimo solo con tensión: ${fila(conTension)}`);
  console.log(`  ${[...cuenta].sort().map(([k, v]) => `${k}: ${v}`).join("\n  ")}`);
}
if (malos > 0) process.exit(1);
