/**
 * Arena CircuitSync: duelos 1v1 reales (relé local + árbitro real) jugados por línea de comandos.
 * Uso (desde spike/):  npx tsx scripts-arena/arena.ts <comando> ...   (ver README.md)
 * Piezas de la arena: servidor (relé + árbitro + registro), daemon por jugador (conexión persistente,
 * escucha en 127.0.0.1) y comandos de un solo disparo que le hablan por HTTP.
 */
import { spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer, request } from "node:http";
import { createInterface } from "node:readline";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { Arbiter } from "../src/arbiter/arbiter.js";
import type { Perfil } from "../src/engine/generador.js";
import { PROTOCOL_VERSION, type ClientMsg, type End, type PodView, type ServerMsg, type Snapshot, type TipoSabotaje, type ZonaView } from "../src/protocol.js";
import { createRoom, hostRoom } from "../src/transport/room.js";
import { LocalTransport, startLocalRelay } from "../src/transport/local.js";

const AQUI = dirname(fileURLToPath(import.meta.url));
const PARTIDAS = join(AQUI, "partidas");
const [, , cmd = "ayuda", ...resto] = process.argv;
const flag = (n: string) => { const i = resto.indexOf(`--${n}`); return i >= 0 ? resto[i + 1] : undefined; };
const bool = (n: string) => resto.includes(`--${n}`);
const dormir = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const iso = () => new Date().toISOString();
const seg = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const mmss = (ms: number) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

/** Relanza este mismo script en segundo plano (sin ventana) con otros argumentos. */
function fondo(args: string[]) {
  spawn(process.execPath, [...process.execArgv, process.argv[1]!, ...args], { detached: true, stdio: "ignore", windowsHide: true }).unref();
}
const relanzar = (comando: string, extra: string[] = []) => fondo([comando, ...resto.filter((a) => a !== "--fondo"), ...extra]);

function dirArena(): string {
  const d = flag("arena") ?? process.env.ARENA_DIR;
  if (d) return resolve(d);
  const ult = join(PARTIDAS, "ultima.txt");
  if (!existsSync(ult)) throw new Error("No hay arena activa: lanza `servidor` o pasa --arena <carpeta>");
  return readFileSync(ult, "utf8").trim();
}

// ───────────────────────────── SERVIDOR ─────────────────────────────
async function servidor() {
  if (bool("fondo")) {
    const id = flag("id") ?? `${new Date().toISOString().replace(/\D/g, "").slice(0, 14)}`;
    relanzar("servidor", ["--id", id]);
    const sala = join(PARTIDAS, id, "sala.json");
    for (let i = 0; i < 100 && !existsSync(sala); i++) await dormir(100);
    if (!existsSync(sala)) throw new Error("el servidor no arrancó");
    console.log(`Arena lista: ${readFileSync(sala, "utf8")}`);
    console.log(`Carpeta: ${join(PARTIDAS, id)}`);
    return;
  }
  const nivelTxt = flag("nivel") ?? "mixto";
  if (!["1", "2", "3", "mixto"].includes(nivelTxt)) throw new Error("--nivel debe ser 1, 2, 3 o mixto");
  const nivel: Perfil = nivelTxt === "mixto" ? "mixto" : (Number(nivelTxt) as 1 | 2 | 3);
  const semilla = flag("semilla") !== undefined ? Number(flag("semilla")) : Math.floor(Math.random() * 2 ** 32);
  const limiteMin = Number(flag("limite-min") ?? 12);
  const id = flag("id") ?? new Date().toISOString().replace(/\D/g, "").slice(0, 14);
  const dir = join(PARTIDAS, id);
  mkdirSync(dir, { recursive: true });
  const logSrv = (o: object) => appendFileSync(join(dir, "servidor.jsonl"), JSON.stringify({ ts: Date.now(), iso: iso(), ...o }) + "\n");

  const relay = await startLocalRelay(Number(flag("puerto") ?? 0));
  const url = `ws://localhost:${relay.port}`;
  // Transporte del árbitro con registro de todo lo que entra y sale (servidor.jsonl).
  const t = new LocalTransport(url);
  const enviar = t.send.bind(t);
  t.send = (d, to) => { logSrv({ dir: "out", peer: to, msg: d }); enviar(d, to); };
  const code = await createRoom(t);
  const host = hostRoom(t, { nivel, semilla, limitMs: limiteMin * 60_000, medirMs: 1000 }); // medirMs 1000 = MEDIR_COMPETITIVO_MS (serve.ts)
  const alRecibir = t.onMessage;
  t.onMessage = (raw, from) => { logSrv({ dir: "in", peer: from, msg: raw }); alRecibir(raw, from); };
  const arbiter: Arbiter = host.arbiter;
  logSrv({ evento: "arena", code, nivel: arbiter.nivel, semilla, limiteMin, url });
  writeFileSync(join(dir, "sala.json"), JSON.stringify({ url, code, nivel: nivelTxt, limiteMin, pid: process.pid }));
  mkdirSync(PARTIDAS, { recursive: true });
  writeFileSync(join(PARTIDAS, "ultima.txt"), dir);
  console.log(`Arena ${id} · nivel ${nivelTxt} · sala ${code} · ${url} · carpeta ${dir}`);

  let fase = arbiter.phase;
  const poll = setInterval(async () => {
    if (arbiter.phase !== fase) { fase = arbiter.phase; logSrv({ evento: "fase", fase }); console.log(`fase: ${fase}`); }
    if (fase === "fin" || fase === "anulada") {
      clearInterval(poll);
      writeFileSync(join(dir, "intentos.csv"), arbiter.toCsv());
      writeFileSync(join(dir, "resultado.json"), JSON.stringify({ semilla, nivel: nivelTxt, code, resultado: arbiter.outcome }, null, 2));
      console.log(`resultado: ${arbiter.outcome?.reason} · ganador ${arbiter.outcome?.winner ?? "ninguno"}`);
      await dormir(Number(flag("gracia-s") ?? 20) * 1000); // para que los jugadores lean el podio
      host.stop(); await t.close(); await relay.close();
      process.exit(0);
    }
  }, 200);
}

// ───────────────────────────── DAEMON DE JUGADOR ─────────────────────────────
const DESCRIPCION: Record<string, string> = {
  led: "un LED con una resistencia en serie: elige la resistencia",
  cabina: "una lámpara/LED de cabina con resistencia en serie: elige la resistencia",
  luces: "dos focos en la placa: elige el cableado (serie/paralelo/puente)",
  interruptor: "un motor con interruptor: elige el montaje",
  fusible: "un calefactor con fusible: elige el fusible",
  invertido: "un LED con su resistencia: elige cómo montar el LED",
  abierto: "un circuito que no cierra: elige la pieza",
  combinar: "combina dos resistencias de 220 ohm: una, en serie o en paralelo",
  divisor: "un divisor de tensión con R1 fija: elige R2",
  protegido: "resistencia en serie con un diodo de protección y un LED: elige la resistencia",
  cadena: "una cadena de piezas en serie desde el +; una está muerta por dentro: cambia esa pieza (hueco:repuesto)",
  fusible3: "un fusible para la carga indicada (forma:amperios)",
  placa3: "placa de montaje con piezas y cables según el enunciado",
};

class Jugador {
  alias = ""; station = "?"; fase = "esperando"; n = 0;
  snap?: Snapshot; pod?: PodView; despachados = 0; racha = 0; limpios = 0;
  rival?: { alias: string; despachados: number; estado: string };
  end?: End; recibidoEn = 0; restanteIni = 0;
  bloqueo = new Map<number, number>(); // zona -> ms epoch hasta el que el árbitro la bloquea
  medidas = new Map<number, { n: number; prox?: number }>();
  sab?: { tipo: TipoSabotaje; hasta: number; de: string; humo: number }; ultimoEnviado?: string;
  avisos: string[] = [];
  pend = new Map<number, (m: ServerMsg) => void>();
  esperas: (() => void)[] = [];
  medirLibre = 0;
  constructor(readonly id: string, readonly t: LocalTransport, readonly dir: string) {
    t.onMessage = (raw) => this.rx(raw as ServerMsg);
    t.onClose = () => { this.avisos.push("Se perdió la conexión con el árbitro."); this.despertar(); };
  }
  log(o: object) { appendFileSync(join(this.dir, "eventos.jsonl"), JSON.stringify({ ts: Date.now(), iso: iso(), jugador: this.id, alias: this.alias, ...o }) + "\n"); }
  despertar() { const e = this.esperas.splice(0); e.forEach((f) => f()); }
  mandar(m: Omit<ClientMsg, never>) { this.t.send(m); }
  nuevaSeq() { return ++this.n; }

  rx(m: ServerMsg) {
    this.log({ rx: m });
    const ahora = Date.now();
    switch (m.t) {
      case "welcome": this.station = m.station; break;
      case "lobby": this.fase = m.phase; break;
      case "countdown": this.fase = "cuenta"; this.avisos.push(`Cuenta atrás: ${m.n}`); break;
      case "start":
        this.fase = "jugando"; this.snap = m; this.pod = m.pod; this.despachados = m.despachados; this.rival = m.rival ?? undefined;
        this.recibidoEn = ahora; this.restanteIni = m.restanteMs; this.racha = m.racha ?? 0; this.limpios = m.limpios ?? 0;
        if (m.sabotaje) this.sab = { tipo: m.sabotaje.tipo, hasta: ahora + m.sabotaje.ms, de: m.sabotaje.de, humo: 0 };
        for (const [z, ms] of Object.entries(m.proxMedir ?? {})) this.medidas.set(Number(z), { n: 1, prox: ms });
        this.avisos.push("¡Empieza la partida!");
        break;
      case "result":
        this.pod = m.pod; this.despachados = m.despachados; this.racha = m.racha ?? this.racha; this.limpios = m.limpios ?? this.limpios;
        if (m.waitMs > 0) this.bloqueo.set(m.zona, ahora + m.waitMs);
        if (m.veredicto === "correcto" && this.sab?.tipo === "sin-pista") { this.sab = undefined; this.avisos.push("Aciertas una pieza: vuelve la pista."); }
        if (m.veredicto !== "correcto" && m.veredicto !== "se quema" && m.veredicto !== "corto" && this.sab?.tipo === "enfriamiento") this.sab = undefined;
        break;
      case "despachado":
        this.pod = m.pod; this.despachados = m.despachados; this.limpios = m.limpios ?? this.limpios;
        this.bloqueo.clear(); this.medidas.clear();
        if (m.enviado) this.ultimoEnviado = m.enviado;
        break;
      case "medida": this.medidas.set(m.zona, { n: (this.medidas.get(m.zona)?.n ?? 0) + 1, prox: m.proxMs }); break;
      case "rival": this.rival = { alias: m.alias, despachados: m.despachados, estado: m.estado }; break;
      case "sabotaje":
        this.sab = { tipo: m.tipo, hasta: ahora + m.ms, de: m.de, humo: 0 };
        this.avisos.push(`¡SABOTAJE del rival: ${m.tipo}! (${seg(m.ms)})`);
        break;
      case "end": this.end = m; this.fase = m.phase; setTimeout(() => process.exit(0), 10 * 60_000).unref(); break; // el podio sigue consultable 10 min
    }
    if ("seq" in m && this.pend.has(m.seq)) { const f = this.pend.get(m.seq)!; this.pend.delete(m.seq); f(m); }
    this.despertar();
  }

  /** Envía una acción con seq y espera su respuesta (result/despachado/reject/medida). */
  pedir(m: (seq: number) => ClientMsg): Promise<ServerMsg> {
    const seq = this.nuevaSeq();
    return new Promise((ok, ko) => {
      const timer = setTimeout(() => { this.pend.delete(seq); ko(new Error("el árbitro no respondió")); }, 10_000);
      this.pend.set(seq, (r) => { clearTimeout(timer); ok(r); });
      this.mandar(m(seq));
    });
  }

  restante() { return this.fase === "jugando" ? Math.max(0, this.restanteIni - (Date.now() - this.recibidoEn)) : 0; }
  humoVisible() { return !!this.sab && this.sab.tipo === "humo" && Date.now() < this.sab.hasta && this.sab.humo < 3; }
  sabVivo() { return this.sab && Date.now() < this.sab.hasta ? this.sab : undefined; }
  zona(txt: string | undefined): number { const z = Number(txt); if (!Number.isInteger(z)) throw new Error("Indica el número de zona, p. ej. `probar 1 220`"); return z; }

  // ── presentación ──
  estado(): string {
    const L: string[] = [];
    L.push(`=== ${this.id} (${this.alias}) · estación ${this.station} · fase: ${this.fase} ===`);
    while (this.avisos.length) L.push(`> ${this.avisos.shift()}`);
    if (this.fase === "esperando") { L.push("Esperando rival. Cuando estés listo escribe `listo`."); return L.join("\n"); }
    if (this.fase === "listo") { L.push("Sala completa. Escribe `listo` (ambos deben estar listos) y empieza la cuenta atrás."); return L.join("\n"); }
    if (this.end) return L.concat(this.podio()).join("\n");
    if (this.fase !== "jugando" || !this.pod) { L.push("La partida aún no ha empezado (cuenta atrás). Usa `esperar 4`."); return L.join("\n"); }
    const s = this.snap!;
    L.push(`Tiempo restante: ${mmss(this.restante())} · Pod ${Math.min(this.despachados + 1, s.total)} de ${s.total} · Despachados: ${this.despachados}/${s.total}`);
    L.push(`Racha de despachos: ${this.racha}/3${this.racha >= 3 ? " (bono listo: tu próximo fallo espera la mitad)" : ""} · Pods limpios seguidos: ${this.limpios}/3 (al 3.º sabotas al rival)`);
    if (this.rival) L.push(`Rival: ${this.rival.alias} · despachados ${this.rival.despachados}/${s.total} · ${this.rival.estado}`);
    const sv = this.sabVivo();
    if (sv) L.push(`SABOTAJE ACTIVO contra ti: ${sv.tipo} (${seg(sv.hasta - Date.now())}). ${{ humo: "Humo: no ves la placa; `limpiar` 3 veces lo quita.", enfriamiento: "Tu próximo fallo esperará 2 s más.", "sin-pista": "No ves la pista del multímetro (`dial`) hasta que aciertes una pieza." }[sv.tipo]}`);
    if (this.ultimoEnviado) { L.push(`(Tu último sabotaje enviado: ${this.ultimoEnviado})`); this.ultimoEnviado = undefined; }
    if (this.medirLibre > Date.now()) L.push(`Multímetro ocupado ${seg(this.medirLibre - Date.now())}.`);
    L.push(`--- Pod ${this.pod.numero}${this.pod.nivel ? ` (nivel ${this.pod.nivel})` : ""} ---`);
    if (this.humoVisible()) { L.push("(El humo tapa la placa. Usa `limpiar` 3 veces.)"); return L.join("\n"); }
    for (const z of this.pod.zonas) L.push(...this.zonaTxt(z));
    if (this.pod.zonas.every((z) => z.reparada)) L.push("Todas las zonas reparadas: escribe `despachar`.");
    return L.join("\n");
  }

  zonaTxt(z: ZonaView): string[] {
    const L: string[] = [];
    const b = this.bloqueo.get(z.zona), esp = b && b > Date.now() ? ` · ENFRIAMIENTO ${seg(b - Date.now())}` : "";
    L.push(`Zona ${z.zona} · ${z.nombre} · batería ${z.volts} V · ${z.reparada ? "REPARADA" : "SIN REPARAR"}${esp}`);
    if (z.reparada) return L;
    L.push(`  Circuito: ${z.circuito} — ${DESCRIPCION[z.circuito] ?? ""}`);
    if (z.enunciado) L.push(`  Problema: ${z.enunciado}`);
    if (z.fija) L.push(`  Dato impreso: ${z.fija}`);
    if (z.cadena) L.push(`  Cadena desde el +: ${z.cadena.map((p, i) => `[${i + 1}] ${p}`).join(" → ")}  (cámbiala con "hueco:repuesto", p. ej. 2:led)`);
    L.push(`  Gaveta (piezas que puedes poner): ${z.opciones.join("  ")}`);
    const m = this.medidas.get(z.zona), base = this.snap?.medirBase;
    L.push(`  Multímetro: ${m?.n ?? 0} medidas aquí · la próxima cuesta ${seg(m?.prox ?? base ?? 1000)}`);
    return L;
  }

  podio(): string[] {
    const e = this.end!, L: string[] = [];
    if (e.phase === "anulada") return [`PARTIDA ANULADA: ${e.reason}`];
    L.push("=== FIN DE LA PARTIDA ===");
    L.push(`Ganador: estación ${e.winner ?? "ninguno"} (${e.reason})${e.winner === this.station ? " — ¡HAS GANADO!" : e.winner ? " — has perdido" : ""}`);
    for (const [st, s] of Object.entries(e.score)) L.push(`  Estación ${st}: ${s!.alias} · ${s!.despachados} pods despachados · ${s!.quemadas} piezas quemadas`);
    for (const [st, c] of Object.entries(e.carrera ?? {})) {
      L.push(`  Carrera ${st}: ${c!.llamas} llamas (pods limpios) · tiempos por pod: ${c!.podMs.map((x) => seg(x)).join(", ")}`);
      for (const r of c!.repasar) L.push(`     a repasar: ${r.zona} (${r.circuito}) · ${r.fallos} fallos, ${r.quemadas} quemadas`);
    }
    return L;
  }

  // ── comandos ──
  async ejecutar(linea: string): Promise<string> {
    const a = linea.trim().split(/\s+/).filter(Boolean);
    const c = (a.shift() ?? "").toLowerCase();
    try {
      switch (c) {
        case "": return "Escribe un comando (`ayuda`).";
        case "ayuda": return AYUDA;
        case "estado": case "ver": return this.estado();
        case "listo": this.mandar({ t: "ready" }); await this.hasta(() => this.fase !== "esperando" && this.fase !== "listo" || this.rival !== undefined, 2000); return "Marcado como listo. Cuando el rival también lo esté, empieza la cuenta atrás de 3 s. Usa `esperar 5`.";
        case "esperar": return this.esperar(Math.min(60, Number(a[0] ?? 5) || 5));
        case "probar": return this.probar(a);
        case "medir": return this.medir(a);
        case "despachar": return this.despachar();
        case "limpiar":
          if (!this.humoVisible()) return "No hay humo que limpiar.";
          this.sab!.humo++; return this.sab!.humo >= 3 ? "Humo limpiado." : `Frotas el humo (${this.sab!.humo}/3).`;
        case "sabotaje": {
          const sv = this.sabVivo();
          return `${sv ? `Sabotaje activo contra ti: ${sv.tipo} (${seg(sv.hasta - Date.now())}). ` : "Sin sabotaje activo contra ti. "}Los sabotajes no se lanzan a mano: al despachar 3 pods seguidos sin ningún fallo el árbitro aplica uno al rival (si las reglas de justicia lo permiten). Llevas ${this.limpios}/3 limpios.`;
        }
        case "abandonar": this.mandar({ t: "abandonar" }); return "Has abandonado: pierdes la partida.";
        case "salir": setTimeout(() => process.exit(0), 100); return "Cerrando.";
        default: return `Comando desconocido «${c}». Escribe \`ayuda\`.`;
      }
    } catch (e) { return `Error: ${(e as Error).message}`; }
  }

  hasta(cond: () => boolean, ms: number): Promise<void> {
    return new Promise((ok) => {
      const fin = Date.now() + ms;
      const paso = () => { if (cond() || Date.now() >= fin) return ok(); this.esperas.push(paso); setTimeout(paso, 100); };
      paso();
    });
  }

  async esperar(s: number): Promise<string> {
    const ini = Date.now(), n0 = this.avisos.length, rv0 = JSON.stringify(this.rival), f0 = this.fase;
    // Se despierta antes si pasa algo relevante (empieza, rival despacha, sabotaje, fin).
    await this.hasta(() => !!this.end || this.avisos.length !== n0 || JSON.stringify(this.rival) !== rv0 || this.fase !== f0, s * 1000);
    const de = Date.now() - ini;
    return `(esperaste ${seg(de)})\n${this.estado()}`;
  }

  async probar(a: string[]): Promise<string> {
    if (a.length < 2) return "Uso: probar <zona> <pieza>   (la pieza es una de la gaveta de esa zona)";
    const zone = this.zona(a[0]), pieza = a.slice(1).join(" ");
    const r = await this.pedir((seq) => ({ t: "test", seq, t0: performance.now(), zone, pieza }));
    if (r.t === "reject") return `RECHAZADO: ${r.detalle ?? r.reason}${r.waitMs ? ` · espera ${seg(r.waitMs)}` : ""}`;
    if (r.t !== "result") return "Respuesta inesperada.";
    const V: Record<string, string> = { correcto: "CORRECTO: la zona queda reparada.", poco: "No funciona bien: la pieza se queda corta (poco).", demasiado: "No funciona bien: la pieza se pasa (demasiado).", mal: "Mal conectado: no cumple el objetivo.", "se quema": "¡SE QUEMA! La pieza se quemó.", corto: "¡CORTOCIRCUITO! Se quema." };
    const L = [`Zona ${r.zona}: ${V[r.veredicto] ?? r.veredicto}`];
    if (r.hayMas) L.push("Pero aparece una segunda falla en esta zona: vuelve a elegir pieza (mira `estado`).");
    if (r.waitMs) L.push(`Penalización: no puedes volver a probar esta zona durante ${seg(r.waitMs)}${r.veredicto === "se quema" || r.veredicto === "corto" ? " (pieza quemada: bloqueo de 4 s)" : ""}.`);
    if (r.bono === "listo") L.push("¡Racha de 3! Bono listo: tu próximo fallo espera la mitad.");
    if (r.bono === "usado") L.push("Se usó tu bono de racha: enfriamiento reducido.");
    if (r.bono === "perdido") L.push("Una quemada borró tu bono de racha.");
    L.push(`Racha ${r.racha ?? 0}/3 · pods limpios seguidos ${r.limpios ?? 0}/3`);
    if (r.pod.zonas.every((z) => z.reparada)) L.push("Todas las zonas reparadas: escribe `despachar`.");
    return L.join("\n");
  }

  async medir(a: string[]): Promise<string> {
    const fuera = a.includes("--fuera"); a = a.filter((x) => x !== "--fuera");
    if (a.length < 3) return "Uso: medir <zona> <pieza|ninguna> <tension|continuidad> [punto=pieza] [--fuera]";
    const zone = this.zona(a[0]);
    const mt = a[2]!.toLowerCase(), modo = mt.startsWith("c") ? "continuidad" : mt.startsWith("t") ? "tension" : undefined;
    if (!modo) return "El modo debe ser `tension` o `continuidad`.";
    const pieza = a[1]!, punto = a.slice(3).join(" ") || "pieza";
    const r = await this.pedir((seq) => ({ t: "medir", seq, t0: performance.now(), zone, pieza, modo, punto, ...(fuera && { fuera }) }));
    if (r.t === "reject") return `RECHAZADO: ${r.detalle ?? r.reason}`;
    if (r.t !== "medida") return "Respuesta inesperada.";
    this.medirLibre = Date.now() + (r.medirMs ?? 0);
    await dormir(r.medirMs ?? 0); // la barra del multímetro dura lo que cuesta medir
    const L = [`Multímetro · zona ${r.zona} · ${r.modo} · punto «${r.punto}» (${seg(r.medirMs ?? 0)})`];
    if (r.modo === "continuidad") L.push(`  ${r.pasa ? "PITA: hay continuidad" : "No pita: sin continuidad"}${r.ohmios !== undefined ? ` · ${r.ohmios} ohm` : ""}`);
    else L.push(`  Tensión en el tramo: ${r.tension}${r.fraccion !== undefined ? ` · ${(r.fraccion * 100).toFixed(0)} % de la batería` : ""}${r.voltios !== undefined ? ` · ${r.voltios.toFixed(2)} V` : ""}`);
    if (r.dial) L.push(this.sab?.tipo === "sin-pista" && Date.now() < this.sab.hasta ? "  Dial: (sin pista por el sabotaje)" : `  Dial de la pieza puesta: ${r.dial}`);
    if (r.proxMs !== undefined) L.push(`  La próxima medida en esta zona costará ${seg(r.proxMs)}.`);
    return L.join("\n");
  }

  async despachar(): Promise<string> {
    const r = await this.pedir((seq) => ({ t: "despachar", seq, t0: performance.now() }));
    if (r.t === "reject") return `RECHAZADO: ${r.detalle ?? r.reason}`;
    if (r.t !== "despachado") return "Respuesta inesperada.";
    const L = [`Pod despachado. Llevas ${r.despachados}.`];
    if (r.enviado) L.push(`¡Sabotaje enviado al rival: ${r.enviado}!`);
    L.push(`Pods limpios seguidos: ${r.limpios ?? 0}/3`);
    if (!this.end) L.push("Nuevo pod en pantalla (escribe `estado`).");
    return L.join("\n");
  }
}

const AYUDA = `Comandos:
  estado                                    ver la partida (pod, zonas, gaveta, tiempo, rival)
  listo                                     marcar que estás listo (empieza al estarlo ambos)
  esperar [segundos]                        espera (por defecto 5, máx 60); vuelve antes si pasa algo
  medir <zona> <pieza|ninguna> <tension|continuidad> [punto] [--fuera]
        punto: pieza (por defecto), carga1, carga2; en cadenas t1, t2...; en placa «h1~h2»
        continuidad exige quitar la pieza: usa «ninguna» o --fuera
  probar <zona> <pieza>                     poner una pieza de la gaveta (cadena: hueco:repuesto)
  despachar                                 enviar el pod (todas las zonas reparadas)
  limpiar                                   quitar el humo (3 veces)
  sabotaje                                  estado de sabotajes
  abandonar | salir | ayuda`;

async function daemon() {
  const id = flag("jugador"), alias = flag("alias") ?? id;
  if (!id) throw new Error("Falta --jugador");
  const dir = dirArena();
  const sala = JSON.parse(readFileSync(join(dir, "sala.json"), "utf8")) as { url: string; code: string };
  const t = new LocalTransport(sala.url);
  const j = new Jugador(id, t, dir);
  j.alias = alias!;
  await t.join(sala.code);
  t.send({ t: "hello", alias, version: PROTOCOL_VERSION });
  await j.hasta(() => j.station !== "?", 5000);
  const http = createServer((req, res) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", async () => {
      const salida = await j.ejecutar(body);
      j.log({ cmd: body.trim(), salida });
      res.end(salida);
    });
  });
  await new Promise<void>((ok) => http.listen(0, "127.0.0.1", ok));
  const puerto = (http.address() as { port: number }).port;
  writeFileSync(join(dir, `jugador-${id}.json`), JSON.stringify({ puerto, pid: process.pid, alias, station: j.station }));
  j.log({ evento: "conectado", station: j.station });
  setTimeout(() => process.exit(0), 40 * 60_000).unref(); // tope de seguridad
}

// ───────────────────────────── CLIENTE DE UN DISPARO ─────────────────────────────
function enviarCmd(texto: string): Promise<string> {
  const id = flag("jugador");
  if (!id) throw new Error("Falta --jugador <A|B|nombre>");
  const dir = dirArena(), f = join(dir, `jugador-${id}.json`);
  if (!existsSync(f)) throw new Error(`El jugador «${id}» no está conectado: usa \`unirse --jugador ${id} --alias <nombre>\``);
  const { puerto } = JSON.parse(readFileSync(f, "utf8")) as { puerto: number };
  return new Promise((ok, ko) => {
    const rq = request({ host: "127.0.0.1", port: puerto, method: "POST" }, (res) => { let s = ""; res.on("data", (c) => (s += c)); res.on("end", () => ok(s)); });
    rq.on("error", () => ko(new Error(`El jugador «${id}» ya no responde (la partida terminó o el proceso se cerró)`)));
    rq.end(texto);
  });
}

async function unirse() {
  const id = flag("jugador");
  if (!id) throw new Error("Falta --jugador");
  if (!bool("interno")) {
    const dir = dirArena();
    relanzar("unirse", ["--interno", ...(flag("arena") ? [] : ["--arena", dir])]);
    const f = join(dir, `jugador-${id}.json`);
    for (let i = 0; i < 100 && !existsSync(f); i++) await dormir(100);
    if (!existsSync(f)) throw new Error("No se pudo conectar a la sala");
    console.log(await enviarCmd("estado"));
    return;
  }
  await daemon();
}

async function consola() {
  const rl = createInterface({ input: process.stdin });
  for await (const linea of rl) { if (!linea.trim()) continue; console.log(`> ${linea}`); console.log(await enviarCmd(linea).catch((e) => `Error: ${e.message}`)); }
}

try {
  switch (cmd) {
    case "servidor": await servidor(); break;
    case "unirse": await unirse(); break;
    case "consola": await consola(); break;
    case "ayuda": console.log(`Arena CircuitSync (ver README.md)\n  servidor [--nivel 1|2|3|mixto] [--semilla N] [--limite-min N] [--fondo]\n  unirse --jugador A --alias Ana [--arena carpeta]\n  consola --jugador A       (lee comandos de stdin)\n  <comando> --jugador A     (estado, listo, medir, probar, despachar, esperar, ...)\n\n${AYUDA}`); break;
    default: console.log(await enviarCmd([cmd, ...resto.filter((a, i) => !(a === "--jugador" || a === "--arena" || resto[i - 1] === "--jugador" || resto[i - 1] === "--arena"))].join(" ")));
  }
} catch (e) { console.error(`Error: ${(e as Error).message}`); process.exit(1); }
