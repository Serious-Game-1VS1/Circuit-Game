import { describe, expect, it } from "vitest";
import { alimenta, checkGris, cumple, hayHueco, pasoNave, pistaNave, PASOS, rotura, tocarPuente, type Pista } from "../src/engine/guiaNave";
import {
  ANTES_S, CAP_ID, COLUMNAS, ENTRADA, FILAS_NAVE as FILAS, NAVE, NAVE_LUCES, NAVE_REF, OPCIONES_NAVE, ZONAS, conFijos, fotoNave, luce, naveEmergencia, naveMotor, nodoDe, patas, problemaNave,
  puedeCable, puedePoner, reservado, revisarNave, simularNave, tipoDe, unir, decodificar, zonaHoyo, type Hoyo, type Montaje3, type PlantillaNave, type Puesta,
} from "../src/engine/placa3";

/** Agujeros de la placa de la nave y los ocupados por patas o cables (lo que hace cliente/src/placa3.ts, aquí con 11 filas). */
const TODOS: Hoyo[] = [
  ...Array.from({ length: FILAS }, (_, f) => Array.from({ length: COLUMNAS }, (_, c) => `${f},${c}`)).flat(),
  ...["+", "-"].flatMap((r) => Array.from({ length: 2 * FILAS }, (_, k) => `${r}${k}`)),
];
const ocupados = (m: Montaje3) => new Set<Hoyo>([...m.piezas.flatMap(patas), ...m.cables.flat()]);

const V = 9, F1 = "F:foco:1", F2 = "F:foco:2", L = "L:rojo:1", C = "C:4700uF:1", D = "D:1N4007:1", S = "S:int:1";
const mA = (m: Montaje3, id: string, e = {}) => Math.abs(fotoNave(m, V, e).piezas[id] ?? 0) * 1000;
const ids = (m: Montaje3, t: string) => m.piezas.filter((p) => tipoDe(p.id) === t).map((p) => p.id);
const todos = new Set([0, 1, 2]);

/** Generador reproducible (mulberry32). */
function rnd(semilla: number) { let s = semilla >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const elegir = <T>(r: () => number, xs: readonly T[]) => xs[Math.floor(r() * xs.length)]!;
function libreParaPieza(r: () => number, m: Montaje3): { f: number; c: number } | null {
  const us = ocupados(m);
  for (let i = 0; i < 40; i++) { const f = Math.floor(r() * (FILAS - 1)), c = Math.floor(r() * 10); if (!us.has(`${f},${c}`) && !us.has(`${f + 1},${c}`)) return { f, c }; }
  return null;
}
function cableAzar(r: () => number, m: Montaje3): Montaje3 {
  const us = ocupados(m), libres = TODOS.filter((h) => !us.has(h)), a = elegir(r, libres), b = elegir(r, libres);
  return a === b ? m : { ...m, cables: [...m.cables, [a, b]] };
}
/** Montajes al azar: piezas sueltas y cables, o una referencia con 1-3 cambios (los errores típicos están cerca de la solución). */
function azar(r: () => number, p: PlantillaNave): Montaje3 {
  if (r() < 0.6) {
    let m: Montaje3 = r() < 0.5 ? NAVE_REF[p] : decodificar(elegir(r, problemaNave(p).trampas), OPCIONES_NAVE[p], FILAS)!;
    for (let n = 1 + Math.floor(r() * 3); n--;) {
      const q = r();
      if (q < 0.25 && m.cables.length) { const i = Math.floor(r() * m.cables.length); m = { ...m, cables: m.cables.filter((_, k) => k !== i) }; }
      else if (q < 0.45) m = cableAzar(r, m);
      else if (q < 0.65 && m.piezas.length) { const id = elegir(r, m.piezas).id; m = { ...m, piezas: m.piezas.map((x) => (x.id === id ? { ...x, g: !x.g } : x)) }; }
      else if (q < 0.85 && m.piezas.length) { const x = elegir(r, m.piezas), sin = { ...m, piezas: m.piezas.filter((o) => o !== x) }, s = libreParaPieza(r, sin); if (s) m = { ...sin, piezas: [...sin.piezas, { ...x, ...s }] }; }
      else if (m.piezas.length) { const x = elegir(r, m.piezas); m = { ...m, piezas: m.piezas.filter((o) => o !== x) }; }
    }
    return m;
  }
  let m: Montaje3 = { piezas: [], cables: [] };
  for (const id of OPCIONES_NAVE[p]) { if (r() < 0.25) continue; const s = libreParaPieza(r, m); if (s) m = { ...m, piezas: [...m.piezas, { id, ...s, g: r() < 0.3 } as Puesta] }; }
  for (let n = Math.floor(r() * 9); n--;) m = cableAzar(r, m);
  return m;
}
const sola = (m: Montaje3, n: string) => m.piezas.flatMap(patas).filter((h) => nodoDe(h) === n).length === 1 && !m.cables.flat().some((h) => nodoDe(h) === n);
const corte = (m: Montaje3, e = {}) => simularNave(m, V, [{ hasta: ANTES_S, e }, { hasta: ANTES_S + 0.15, e: { ...e, sinPila: true } }]).find((c) => c.e.sinPila)!;

/** Comprueba con el motor, por otro camino que la pista, que lo que afirma es cierto para ESTE montaje. */
function verdad(p: PlantillaNave, m: Montaje3, k: number, x: Pista, abiertos: string[]): boolean {
  const id = x.marca.piezas[0], cargas = [...ids(m, "F"), ...ids(m, "L"), ...ids(m, "M")];
  switch (x.tipo) {
    case "corto": {
      if (!fotoNave(m, V).corto) return false;
      const padre = new Map<string, string>(), raiz = (n: string): string => { const q = padre.get(n); return !q || q === n ? n : raiz(q); }, une = (a: string, b: string) => { const ra = raiz(a), rb = raiz(b); if (ra !== rb) padre.set(ra, rb); };
      for (const i of x.marca.cables) une(nodoDe(m.cables[i]![0]), nodoDe(m.cables[i]![1]));
      for (const q of x.marca.piezas) { const pz = m.piezas.find((o) => o.id === q)!; if (!"SDU".includes(tipoDe(q))) return false; une(...(patas(pz).map(nodoDe) as [string, string])); }
      return raiz("+") === raiz("-");
    }
    case "fusibleQuemado": return fotoNave(m, V).quemados.includes(x.id!);
    case "sitio": { const u = new Set(m.piezas.flatMap(patas).map(nodoDe)), id = `${x.id}:x:1`; for (let f = 0; f < FILAS - 1; f++) for (let c = 0; c < 10; c++) { const s = c < 5 ? "I" : "D"; if ((!u.has(`${f}${s}`) || !u.has(`${f + 1}${s}`)) && puedePoner(m, id, f, c, 3)) return false; } return ids(m, x.id!).length < ids(NAVE_REF.tormenta, x.id!).length; }
    case "falta": return ids(m, x.id!).length < ids(NAVE_REF.tormenta, x.id!).length && (!x.marca.cables.length || x.marca.cables.every((i) => m.cables[i] && ENTRADA[x.id === "D" ? 1 : 2].puente.includes(m.cables[i]![0])));
    case "patasUnidas": { const padre = new Map<string, string>(), raiz = (n: string): string => { const q = padre.get(n); return !q || q === n ? n : raiz(q); }; for (const [a, b] of m.cables) { const ra = raiz(nodoDe(a)), rb = raiz(nodoDe(b)); if (ra !== rb) padre.set(ra, rb); } const [a, b] = patas(m.piezas.find((o) => o.id === x.id)!).map((h) => raiz(nodoDe(h))); return a === b; }
    case "pataSuelta": return sola(m, x.id!) && mA(m, id!) < 0.5;
    case "girar": { const g = { ...m, piezas: m.piezas.map((o) => (o.id === id ? { ...o, g: !o.g } : o)) }; return cargas.some((c) => mA(m, c) < 0.5 && mA(g, c) >= 0.5); }
    case "sinCamino": case "mismaBarra": case "capEnCamino": case "noRecibe": return mA(m, x.marca.piezas.at(-1)!) < 0.5;
    case "debil": return mA(m, id!) < 10;
    case "sinR": return mA(m, id!) > 20 && mA({ ...m, piezas: m.piezas.filter((o) => tipoDe(o.id) !== "R") }, id!) >= 0.5;
    case "mucha": return mA(m, id!) > 20;
    case "poca": return mA(m, id!) >= 0.5 && mA(m, id!) < 10;
    case "motorFlojo": return !luce(fotoNave(m, V), id!, V);
    case "interruptorFuera": return ids(m, "F").some((f) => mA(m, f, { abiertos: ids(m, "S") }) >= 10);
    case "capReves": return fotoNave(m, V).vcap < -1;
    case "encender": return abiertos.includes(id!);
    case "serie": return ids(m, "F").some((o) => o !== id && !luce(fotoNave(m, V, { fundido: id }), o, V));
    case "capSuelta": return sola(m, x.id!) && !alimenta(m, V);
    case "capNoAlimenta": return ids(m, "L").some((l) => Math.abs(corte(m).piezas[l] ?? 0) < 0.002);
    case "fuga": { const c = corte(m); return revisarNave("nave2", m, V).apagadas.length > 0 && x.marca.piezas.filter((q) => "FM".includes(tipoDe(q))).every((q) => Math.abs(c.piezas[q] ?? 0) >= 0.001); }
    case "apagonCorto": return revisarNave("nave2", m, V).apagadas.length > 0;
    case "fusibleFuera": return ids(m, "M").some((q) => mA(m, q, { fusibles: ids(m, "U") }) >= 1);
    case "fusibleLejos": return fotoNave(m, V, { motorCorto: true }).corto;
    case "fusibleTodo": { const fin = fotoNave(m, V, { motorCorto: true }), apag = x.marca.piezas.filter((q) => tipoDe(q) !== "U"); return apag.length > 0 && apag.every((q) => !luce(fin, q, V) && !luce(fotoNave(m, V, { fusibles: ids(m, "U") }), q, V)); }
    case "golpeFoco": case "golpeApagon": case "golpeCorto": return revisarNave("tormenta", m, V).falla === "tormenta";
    case "listo": return cumple(p, k, m, V, abiertos);
    case "otro": return !cumple(p, k, m, V, abiertos);
  }
}

describe("guía de la nave: pasos", () => {
  it("las referencias recorren todos los pasos; cada paso pide algo nuevo", () => {
    expect(pasoNave("nave1", { piezas: [], cables: [] }, V, [], new Set()).i).toBe(0);
    expect(pasoNave("nave1", NAVE_REF.nave1, V, [], new Set())).toMatchObject({ i: 2, n: 3, check: true });
    for (const p of NAVE) for (let k = 0; k < PASOS[p].length; k++) expect(cumple(p, k, NAVE_REF[p], V, []), `${p} ${k}`).toBe(true);
    expect(pasoNave("nave1", NAVE_LUCES, V, [S], new Set()).i).toBe(1); // interruptor abierto a la vista: el paso 2 pide encenderlo
    const sinDiodo = unir(NAVE_LUCES, naveEmergencia({ diodo: false }));
    expect(pasoNave("nave2", sinDiodo, V, [], new Set()).i).toBe(1);
    expect(pasoNave("nave2", sinDiodo, V, [], new Set([1])).i).toBe(2); // el capacitor ya alimenta: falta que no se escape
    // el paso 3 no se aprueba por haber puesto cosas antes: sin el CHECK del paso 2 (la demostración de la fuga) no se llega
    expect(pasoNave("nave2", NAVE_REF.nave2, V, [], new Set()).i).toBe(1);
    expect(pasoNave("nave3", unir(NAVE_LUCES, naveEmergencia(), naveMotor(false)), V, [], todos).i).toBe(1);
  });
});

describe("guía de la nave: pistas", () => {
  const P = (p: PlantillaNave, m: Montaje3, ab: string[] = []) => pistaNave(p, m, V, ab, pasoNave(p, m, V, ab, todos).i);
  const sinDiodo2 = unir(NAVE_LUCES, naveEmergencia({ diodo: false }));
  it("errores típicos del informe del estudiante", () => {
    // focos en serie: señala el foco que, al fundirse, apaga al otro
    const serie = decodificar(problemaNave("nave1").trampas[0]!, OPCIONES_NAVE.nave1, FILAS)!;
    expect(P("nave1", serie)).toMatchObject({ tipo: "serie", idea: "paralelo" });
    // capacitor en las mismas filas que el LED (o que la resistencia): no le da corriente al LED, y no dice «no está unido»
    const ref = unir(NAVE_LUCES, naveEmergencia({ cap: false, diodo: false }));
    for (const f of [4, 3]) {
      const m = { ...ref, piezas: [...ref.piezas, { id: C, f, c: 9, g: false }] };
      const x = pistaNave("nave2", m, V, [], 1);
      expect(x.tipo).toBe("capNoAlimenta");
      expect(x.texto).not.toMatch(/no está unido/);
      expect(x.hecho).toMatch(/resistencia y el LED juntos/); // 15-dic: el aviso al encender (solo `hecho`) ya dice dónde va
    }
    // 15-dic (prueba de aprendizaje): el paso 2 pasa sin diodo con el capacitor de punta a punta de R + LED; el diodo se explica en Novato
    expect(alimenta(sinDiodo2, V)).toBe(true);
    expect(PASOS.nave2[1]!.meta).toMatch(/resistencia y el LED juntos/);
    expect(PASOS.nave2[2]!.meta).toMatch(/un solo sentido.*no se escapa hacia los focos/);
    expect(P("nave2", sinDiodo2).texto).toMatch(/un solo sentido/);
    // sin diodo: la carga se escapa a los focos
    expect(P("nave2", unir(NAVE_LUCES, naveEmergencia({ diodo: false })))).toMatchObject({ tipo: "fuga", idea: "diodo" });
    expect(P("nave2", unir(NAVE_LUCES, naveEmergencia({ diodo: "reves" })))).toMatchObject({ tipo: "girar", id: D });
    expect(P("nave2", unir(NAVE_LUCES, naveEmergencia({ cap: "reves" })))).toMatchObject({ tipo: "capReves" });
    expect(P("nave2", unir(NAVE_LUCES, naveEmergencia({ r: 100 })))).toMatchObject({ tipo: "mucha" });
    // motor sin fusible: señala el puente que hay que cambiar
    const sinU = unir(NAVE_LUCES, naveEmergencia(), naveMotor(false)), xu = P("nave3", sinU);
    expect(xu).toMatchObject({ tipo: "falta", id: "U" });
    expect(sinU.cables[xu.marca.cables[0]!]).toEqual(ENTRADA[2].puente);
    // sin diodo tras ver la fuga: dice la fuga y señala los focos y el puente
    const xd = P("nave2", sinDiodo2);
    expect(xd.marca.piezas).toEqual(expect.arrayContaining([F1, F2]));
    expect(sinDiodo2.cables[xd.marca.cables[0]!]).toEqual(ENTRADA[1].puente);
    expect(P("nave1", NAVE_LUCES, [S])).toMatchObject({ tipo: "encender" });
    expect(P("nave1", NAVE_REF.nave1)).toMatchObject({ tipo: "listo" });
  });
  it("un cambio que deshace un paso lo dice; CHECK gris dice por qué", () => {
    expect(rotura("nave2", NAVE_REF.nave2, { ...NAVE_REF.nave2, piezas: NAVE_REF.nave2.piezas.filter((x) => tipoDe(x.id) !== "C") }, V, [], todos)).toMatch(/^Tu cambio rompió el paso 2: /);
    expect(rotura("nave1", NAVE_LUCES, { ...NAVE_LUCES, cables: NAVE_LUCES.cables.slice(1) }, V, [], todos)).toMatch(/^Tu cambio rompió el paso 2: /);
    expect(rotura("nave1", { piezas: [], cables: [] }, NAVE_LUCES, V, [], todos)).toBeNull();
    expect(checkGris("nave1", { ...PASOS.nave1[0]!, i: 0 }, false)).toMatchObject({ rotulo: "CHECK EN PASO 3" });
    expect(checkGris("nave2", { ...PASOS.nave2[0]!, i: 0 }, false)).toMatchObject({ rotulo: "CHECK EN PASO 2" });
    expect(checkGris("nave1", { ...PASOS.nave1[2]!, i: 2 }, true)).toMatchObject({ rotulo: "SIN CAMBIOS" });
    expect(checkGris("nave1", { ...PASOS.nave1[2]!, i: 2 }, false)).toBeNull();
  });
  it("ningún mensaje es falso: miles de montajes al azar, cada afirmación comprobada con el motor", () => {
    const r = rnd(20261208), vistos: Record<string, number> = {};
    for (let n = 0; n < 4000; n++) {
      const p = NAVE[n % 4]!, m = azar(r, p), ab = r() < 0.15 && ids(m, "S").length ? ids(m, "S") : [];
      for (const conf of [todos, new Set<number>()]) {
        const k = pasoNave(p, m, V, ab, conf).i, x = pistaNave(p, m, V, ab, k);
        vistos[x.tipo] = (vistos[x.tipo] ?? 0) + 1;
        expect(verdad(p, m, k, x, ab), `${p} paso ${k} ${x.tipo}: ${x.texto}\n${JSON.stringify(m)}`).toBe(true);
        expect(x.hecho.length, x.hecho).toBeLessThanOrEqual(110);
      }
    }
    console.log("pistas vistas:", JSON.stringify(vistos));
  }, 30000);
});

// ------------------------------------------------------------------ Zonas: nunca hace falta mover lo ya aprobado
describe("zonas: lo aprobado nunca estorba", () => {
  const R4 = "R:470:1", U = "U:0.5:1", M = "M:motor:1";
  /** Tira o barra de un agujero, siguiendo los cables (unión de tiras). */
  const raices = (m: Montaje3) => {
    const padre = new Map<string, string>(), raiz = (n: string): string => { const q = padre.get(n); return !q || q === n ? n : raiz(q); };
    for (const [a, b] of m.cables) { const x = raiz(nodoDe(a)), y = raiz(nodoDe(b)); if (x !== y) padre.set(x, y); }
    return raiz;
  };
  /** Agujero libre (y permitido) de la tira o barra `n` dentro de la zona `z`. */
  const libreEn = (m: Montaje3, n: string, z: number): Hoyo | null => {
    const us = ocupados(m), { f0, f1 } = ZONAS[z]!;
    const hs = n === "+" || n === "-" ? Array.from({ length: 2 * (f1 - f0) }, (_, k) => `${n}${2 * f0 + k}`)
      : Array.from({ length: 5 }, (_, k) => `${n.slice(0, -1)},${(n.endsWith("I") ? 0 : 5) + k}`);
    return hs.find((h) => !us.has(h) && !reservado(h) && zonaHoyo(h) === z) ?? null;
  };
  /** Une dos tiras con un cable (si no lo están ya), como lo haría el estudiante; null si no hay agujero libre. */
  const unirTiras = (m: Montaje3 | null, a: string, b: string, z: number, zonas: number): Montaje3 | null => {
    if (!m) return null;
    const r = raices(m);
    if (r(a) === r(b)) return m;
    const ha = libreEn(m, a, z), hb = ha && libreEn({ ...m, cables: [...m.cables, [ha, ha]] }, b, z);
    return ha && hb && puedeCable(m, ha, hb, zonas) ? { ...m, cables: [...m.cables, [ha, hb]] } : null;
  };
  const sitios = (m: Montaje3, id: string, zonas: number) => {
    const out: { f: number; c: number }[] = [];
    for (let f = 0; f < FILAS - 1; f++) for (let c = 0; c < COLUMNAS; c++) if (puedePoner(m, id, f, c, zonas)) out.push({ f, c });
    return out;
  };
  const poner = (m: Montaje3, id: string, s: { f: number; c: number }, g: boolean, zonas: number) => conFijos({ ...m, piezas: [...m.piezas.filter((p) => p.id !== id), { id, ...s, g }] }, zonas);
  const pataA = (m: Montaje3, id: string) => nodoDe(patas(m.piezas.find((p) => p.id === id)!)[0]);
  const pataB = (m: Montaje3, id: string) => nodoDe(patas(m.piezas.find((p) => p.id === id)!)[1]);
  /** Cadena + → a → b → − con cables (con `rodeo`, el último tramo pasa por una tira libre más: gasta sitio, como un estudiante torpe). */
  const cadena = (m: Montaje3, entrada: string, a: string, b: string, z: number, zonas: number, rodeo: string | null) => {
    let x = unirTiras(m, entrada, pataA(m, a), z, zonas);
    x = unirTiras(x, pataB(m, a), pataA(m, b), z, zonas);
    if (rodeo && x && !raices(x)(rodeo).startsWith("-") && ![...x.piezas.flatMap(patas)].some((h) => nodoDe(h) === rodeo)) x = unirTiras(unirTiras(x, pataB(x, b), rodeo, z, zonas), rodeo, "-", z, zonas);
    else x = unirTiras(x, pataB(m, b), "-", z, zonas);
    return x;
  };

  it("nivel 2: ponga donde ponga la resistencia y el LED, el capacitor cabe sin mover nada; el diodo solo cambia el puente", () => {
    const base = conFijos(NAVE_LUCES, 2), conf = new Set([0, 1]);
    let aprobados = 0, torpes = 0, vistos = 0;
    for (const sR of sitios(base, R4, 2)) for (const gR of [false, true]) {
      const m1 = poner(base, R4, sR, gR, 2);
      for (const sL of sitios(m1, L, 2)) for (const gL of [false, true]) for (const orden of [[R4, L], [L, R4]] as const) {
        if (++vistos % 3) continue; // una de cada tres combinaciones (todas pasan; con todas tarda 4 min)
        const rodeo = [null, "7D", "6I", "5D"][(vistos / 3) % 4] ?? null;
        const m2 = poner(m1, L, sL, gL, 2), m3 = cadena(m2, "4I", orden[0], orden[1], 1, 2, rodeo);
        if (!m3 || !cumple("nave2", 0, m3, V, [])) continue;
        aprobados++; if (rodeo || sR.c >= 5 !== sL.c >= 5) torpes++;
        // paso 2: el capacitor de la barra de entrada (4I) al −, en cualquier sitio libre de la zona y unido con cables
        let ok: Montaje3 | null = null;
        for (const sC of sitios(m3, CAP_ID, 2)) for (const gC of [false, true]) {
          if (ok) break;
          const m4 = poner(m3, CAP_ID, sC, gC, 2), m5 = unirTiras(unirTiras(m4, pataA(m4, CAP_ID), "4I", 1, 2), pataB(m4, CAP_ID), "-", 1, 2);
          if (m5 && cumple("nave2", 0, m5, V, []) && cumple("nave2", 1, m5, V, [])) ok = m5;
        }
        expect(ok, `sin sitio para el capacitor: ${JSON.stringify(m3)}`).not.toBeNull();
        expect(m3.piezas.every((p) => ok!.piezas.some((q) => q.id === p.id && q.f === p.f && q.c === p.c && q.g === p.g))).toBe(true); // nada se movió
        // paso 3: el diodo va donde estaba el puente; sin él la carga se escapa (lo que se ve en el CHECK del paso 2)
        expect(revisarNave("nave2", ok!, V).falla).toBe("fuga");
        const e = ENTRADA[1], m6 = poner(ok!, D, { f: e.f, c: e.c }, false, 2);
        expect(m6.cables.length).toBe(ok!.cables.length - 1);
        expect(pasoNave("nave2", m6, V, [], conf).i).toBe(2);
        expect(cumple("nave2", 2, m6, V, []), JSON.stringify(m6)).toBe(true);
        // y el nivel 3 entra en su zona sin tocar nada
        if (aprobados % 17 === 0) expect(revisarNave("tormenta", conFijos(unir(m6, naveMotor()), 3), V).falla).toBeNull();
      }
    }
    expect(aprobados).toBeGreaterThan(1000);
    expect(torpes).toBeGreaterThan(600);
  }, 120000);

  it("nivel 3: ponga donde ponga el motor, el fusible cambia el puente y aguanta el corto y la tormenta", () => {
    const base = conFijos(unir(NAVE_LUCES, naveEmergencia()), 3);
    let n = 0;
    for (const s of sitios(base, M, 3)) for (const g of [false, true]) for (const rodeo of [null, "10D", "8D"]) {
      const m0 = poner(base, M, s, g, 3), m1 = unirTiras(m0, "9I", pataA(m0, M), 2, 3);
      const m = rodeo ? unirTiras(unirTiras(m1, pataB(m0, M), rodeo, 2, 3), rodeo, "-", 2, 3) : unirTiras(m1, pataB(m0, M), "-", 2, 3);
      if (!m || !cumple("nave3", 0, m, V, [])) continue;
      n++;
      const e = ENTRADA[2], m2 = poner(m, U, { f: e.f, c: e.c }, false, 3);
      for (const k of [1, 2]) expect(cumple("nave3", k, m2, V, []), `${k} ${JSON.stringify(m2)}`).toBe(true);
      expect(revisarNave("tormenta", m2, V).falla).toBeNull();
    }
    expect(n).toBeGreaterThan(20);
  });

  it("nivel 1: con cualquier cabina aprobada, los niveles 2 y 3 entran en sus zonas sin tocarla", () => {
    let n = 0;
    const vacia = { piezas: [], cables: [] };
    for (const sS of sitios(vacia, S, 1)) for (const sF of sitios(poner(vacia, S, sS, false, 1), F1, 1)) {
      const m1 = poner(poner(vacia, S, sS, false, 1), F1, sF, false, 1);
      const s2 = sitios(m1, F2, 1);
      for (const sG of [s2[0], s2[Math.floor(s2.length / 2)], s2.at(-1)]) {
        if (!sG) continue;
        let m: Montaje3 | null = poner(m1, F2, sG, false, 1);
        m = unirTiras(m, "+", pataA(m, S), 0, 1); m = m && unirTiras(m, pataB(m, S), pataA(m, F1), 0, 1); m = m && unirTiras(m, pataB(m, S), pataA(m, F2), 0, 1);
        m = m && unirTiras(m, pataB(m, F1), "-", 0, 1); m = m && unirTiras(m, pataB(m, F2), "-", 0, 1);
        if (!m || revisarNave("nave1", m, V).falla) continue;
        n++;
        const m2 = conFijos(unir(m, naveEmergencia()), 2);
        expect(revisarNave("nave2", m2, V).falla, JSON.stringify(m2)).toBeNull();
        expect(revisarNave("tormenta", conFijos(unir(m2, naveMotor()), 3), V).falla).toBeNull();
      }
    }
    expect(n).toBeGreaterThan(50);
  });

  it("las piezas solo van en su zona y los sitios reservados solo admiten el diodo o el fusible en el puente", () => {
    const m = conFijos(NAVE_LUCES, 3);
    expect(puedePoner(m, F1, 4, 6, 3)).toBe(false); // foco en la zona de emergencia
    expect(puedePoner(m, L, 3, 2, 3)).toBe(false); // tira de entrada
    expect(puedePoner(m, R4, 3, 1, 3)).toBe(false); // el puente no es para la resistencia
    expect(puedePoner(m, D, 3, 1, 3)).toBe(true);
    expect(puedePoner(m, U, 8, 1, 3)).toBe(true);
    expect(puedePoner(m, M, 9, 2, 2)).toBe(false); // zona aún apagada
    expect(puedeCable(m, "4,0", "-8", 3)).toBe(true);
    expect(puedeCable(m, "4,0", "2,0", 3)).toBe(false); // de una zona a otra
    expect(puedeCable(m, "4,0", "+8", 3)).toBe(false); // el + de la zona 2 solo entra por su puente
    expect(hayHueco(conFijos(NAVE_REF.nave2, 2), "C", 2)).toBe(true);
  });
});

describe("cambiar el puente (Novato 2 y 3): se dice CÓMO", () => {
  it("el paso, la pista y el toque en el puente dicen que la pieza se arrastra encima del puente", () => {
    expect(PASOS.nave2[2]!.meta).toMatch(/Arrastra el diodo \(pestaña DIODOS\) encima del puente/);
    expect(PASOS.nave3[1]!.meta).toMatch(/Arrastra el fusible \(pestaña OTROS\) encima del puente/);
    expect(tocarPuente(1)).toMatch(/pestaña DIODOS, arrastra el diodo y suéltalo encima del puente/);
    expect(tocarPuente(2)).toMatch(/pestaña OTROS, arrastra el fusible/);
  });
});
