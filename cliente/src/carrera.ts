/**
 * Escenas de la carrera final y del podio (propuesta A+D). La carrera solo celebra: el ganador ya
 * viene decidido en el End del árbitro; el pod que corre, las llamas y «qué repasar» también.
 * Sprites del kit (arte/carrera, arte/pods/*_carrera_*, arte/ui/cartel_*). Escala 2 en la carrera.
 */
import { PALETA, CSS } from "./paleta";
import { naveDeCarrera, naveRival } from "./perfil";
import { panelRecompensas, tomarFantasma, tomarPendiente } from "./recompensas";
import * as Phaser from "phaser";
import type { Station } from "../../spike/src/protocol";
import type { Net } from "./net";
import { cargarArte, letras, marco, toque } from "./arte";
import { medallaDe, sonar } from "./audio";
import { ponerMusica, turbinaOff, turbinaOn } from "./musica";
import { COLOR_RIVAL, COLOR_TU } from "./colores";
import { ahoraJuego } from "./relojJuego";
import { volverAJugar } from "./inicio";
import { chasisCarril, CHASIS, contraRecord, decision, f, mmss, podio, TXT, xEtiqueta } from "./podio";

/** Nave que se ve en el carril o el podio: la mía es la de la partida (no la que se desbloquee al acabar); la del rival, nunca igual a la mía. */
const naveDe = (net: Net, s: Station, yo: Station | undefined) => {
  const mia = naveDeCarrera(net.estado.alias || "Aprendiz");
  return s === yo ? mia : naveRival(net.estado.end?.score[s]?.alias, mia, !!net.botDificultad);
};

const W = 360, H = 640;
/** x de la línea de meta en la carrera. */
const META = 318;
/** Tiempos reales de la carrera (ms): arranque tras el semáforo y salida automática (llegada a ~6 s + 2,2 s). */
const T_YA = 1200, T_FIN = T_YA + 4800 + 2200;

// Los PNG de la carrera vienen en public/arte/ como el resto del kit (ya en caché si se pasó por el Taller; no al reconectar tras el fin).
const cargar = cargarArte;

function animaciones(s: Phaser.Scene) {
  const anim = (key: string, frames: string[], frameRate: number) => {
    if (!s.anims.exists(key)) s.anims.create({ key, frames: frames.map((k) => ({ key: k })), frameRate, repeat: -1 });
  };
  for (const c of CHASIS) anim(`${c}_carrera`, [0, 1, 2].map((i) => `${c}_carrera_${i}`), 12);
  anim("llama_turbo_cian", [0, 1, 2].map((i) => `llama_turbo_cian_${i}`), 12);
  anim("resalte_ganador", ["resalte_ganador_0", "resalte_ganador_1"], 4);
  anim("bandera_cuadros", ["bandera_cuadros_0", "bandera_cuadros_1"], 6);
}

/** Profundidades: el confeti va entre el fondo y los textos, para que no tape lo que hay que leer. */
const CAPA = { confeti: 5, texto: 10 } as const;

/**
 * Texto centrado con la fuente pixel del kit (k = escala: 2 -> 16 px de alto, ~8 px por letra),
 * con sombra oscura para leerse sobre el fondo y el confeti. Corta líneas al ancho de la pantalla.
 */
const texto = (s: Phaser.Scene, x: number, y: number, t: string, k = 2, color = PALETA.marfil) =>
  letras(s, x, y, t, k, color).setOrigin(0.5, 0).setCenterAlign().setMaxWidth(W - 24).setDropShadow(1, 1, PALETA.noche, 1).setDepth(CAPA.texto);

/**
 * Texto de longitud libre (motivo del ganador): empieza a escala 2 y baja a 1,5 y 1 hasta caber en `alto` px. Así el bloque que
 * va debajo (que se coloca con `y + height`) no se pisa con textos de 1 a 4 líneas.
 */
export function texto2(s: Phaser.Scene, x: number, y: number, t: string, alto: number, color = PALETA.marfil) {
  let k = 2, o = texto(s, x, y, t, k, color);
  while (o.height > alto && k > 1) { o.destroy(); o = texto(s, x, y, t, (k -= 0.5), color); }
  return o;
}

/** Fondo espacial (Ganaste y Podio): azul noche con estrellas fijas (posiciones pseudoaleatorias deterministas). */
function fondoEspacial(s: Phaser.Scene) {
  const g = s.add.graphics();
  g.fillStyle(0x0b0f24).fillRect(0, 0, 360, 640);
  let r = 7;
  for (let i = 0; i < 70; i++) { r = (r * 16807) % 2147483647; const x = r % 360; r = (r * 16807) % 2147483647; const y = r % 640; g.fillStyle(i % 9 === 0 ? PALETA.ambar : PALETA.marfil, i % 3 ? 0.55 : 1).fillRect(x, y, i % 5 ? 2 : 4, i % 5 ? 2 : 4); }
  g.fillStyle(0x3b4a8a).fillCircle(24, 330, 14).fillStyle(0x59a0e0).fillCircle(334, 330, 8); // un par de planetas
  return g;
}

/** Confeti simple de ¡GANASTE!: 26 papelitos reutilizados que caen en bucle, bajo los textos. Nada con prefers-reduced-motion. */
function confeti(s: Phaser.Scene) {
  if (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const colores = [PALETA.ambar, COLOR_TU, COLOR_RIVAL, PALETA.salvia, PALETA.marfil];
  for (let i = 0; i < 26; i++) {
    const x = (i * 97) % W, c = s.add.rectangle(x, -12, i % 3 ? 6 : 4, i % 2 ? 6 : 10, colores[i % colores.length]).setDepth(CAPA.confeti).setAlpha(0.9);
    s.tweens.add({ targets: c, y: H + 12, x: x + (i % 2 ? 28 : -28), angle: i % 2 ? 360 : -360, duration: 2600 + (i % 5) * 380, delay: (i * 137) % 2400, repeat: -1 });
  }
}

/** Cielo y dos capas de parallax (fondos móviles 90×200 a escala 4). */
function fondo(s: Phaser.Scene) {
  s.add.image(0, 0, "capa_cielo_movil").setOrigin(0).setScale(4);
  return ["capa_lejana_movil", "capa_cercana_movil"].map((k) => s.add.tileSprite(0, 0, 90, 200, k).setOrigin(0).setScale(4));
}

/** Un carril de la carrera: chasis, llamas, etiqueta y si cruza la meta. */
interface Lane { id: string; ch: string; llamas: number; etq: string; gana: boolean; alpha?: number; color?: number }

export class Carrera extends Phaser.Scene {
  private capas: Phaser.GameObjects.TileSprite[] = [];
  private corriendo = false;
  private pods: { l: Lane; grupo: Phaser.GameObjects.Container; etq: Phaser.GameObjects.BitmapText }[] = [];
  private sem?: Phaser.GameObjects.Image;
  private gana?: Phaser.GameObjects.Container;
  private gane = false;
  private tick = 0;
  private t0 = 0;
  private fin = false;
  /** Adónde va al terminar o saltar: el podio (duelo) o la entrada con Recompensas (práctica). */
  private salir: () => void = () => {};
  constructor(private readonly net: Net) { super("Carrera"); }

  preload() { cargar(this); }
  /** main.ts repinta la escena activa en cada cambio; aquí no hay nada que repintar. */
  pintar() {}

  create() {
    animaciones(this);
    const g = tomarFantasma(); // práctica terminada: carrera contra tu récord (sin End de carrera ni rival)
    const e = this.net.estado.end!, yo = this.net.estado.station ?? "A";
    this.capas = fondo(this);
    this.corriendo = false;
    ponerMusica(this.net.estado, "carrera"); // también contra tu récord (la fase sigue siendo «entrar»)

    // Carriles: el mío arriba. En duelo, mi nave es la mejor que desbloqueé; el árbitro manda las llamas (siempre ≥ mi racha: cuenta todos los despachos limpios).
    let lanes: Lane[], sub: string, ayuda: string, gane: boolean;
    if (g) {
      const res = contraRecord(g.ms, g.previo), nave = chasisCarril(1, g.nave);
      lanes = [{ id: "yo", ch: nave, llamas: g.llamas, etq: f(TXT.fantasmaTu, { t: mmss(g.ms) }), gana: res !== "pierde" }];
      if (g.previo !== undefined) lanes.push({ id: "rec", ch: nave, llamas: 0, etq: f(TXT.fantasmaRec, { t: mmss(g.previo) }), gana: res === "pierde", alpha: 0.55 });
      sub = { primero: TXT.fantasmaPrimero, gana: TXT.fantasmaGana, pierde: TXT.fantasmaPierde }[res];
      ayuda = TXT.fantasmaAyuda; gane = res !== "pierde";
      this.salir = () => this.scene.start("Entrar"); // luego Recompensas (siguen pendientes)
    } else {
      const carriles: Station[] = [yo, yo === "A" ? "B" : "A"];
      lanes = carriles.map((s) => {
        const c = e.carrera?.[s], sc = e.score[s], mia = !sc ? 0 : naveDe(this.net, s, yo);
        return { id: s, ch: chasisCarril(c?.pod ?? 1, mia), llamas: c?.llamas ?? 0, etq: `${s === yo ? "TÚ" : "RIVAL"}: ${sc?.alias ?? "-"}\n${f(TXT.podLuce, { n: c?.pod ?? 1 })}`, color: s === yo ? COLOR_TU : COLOR_RIVAL, gana: e.winner === null || s === e.winner };
      });
      sub = decision(e, yo); ayuda = TXT.carreraAyuda; gane = e.winner === yo;
      this.salir = () => this.net.verPodio();
    }
    texto(this, W / 2, 16, g ? TXT.fantasmaTitulo : TXT.carreraTitulo, 3);
    const motivo = texto2(this, W / 2, 56, sub, 48);
    texto2(this, W / 2, Math.max(100, motivo.y + motivo.height + 6), ayuda, 40); // antes a escala 2: el semáforo le tapaba la última línea

    const Y = [400, 540]; // 140 px entre carriles: la etiqueta del segundo (126 px sobre su suelo) no pisa la nave del primero
    for (const y of Y.slice(0, lanes.length)) this.add.tileSprite(0, y - 12, 180, 24, "pista_recta").setOrigin(0).setScale(2);
    this.add.tileSprite(META, Y[0]! - 70, 4, 100, "meta").setOrigin(0).setScale(2);
    this.add.image(META + 4, Y[0]! - 70, "cartel_meta").setScale(2);
    // Mejoras que elegiste en la partida (solo práctica), bajo el último carril (entre carriles pisaría la etiqueta del segundo).
    if (g?.mejoras) texto(this, W / 2, Y[lanes.length - 1]! + 22, f(TXT.mejoras, { m: g.mejoras }), 2, PALETA.marfil);

    const pods = lanes.map((l, i) => {
      const y = Y[i]!;
      const llamas = Array.from({ length: l.llamas }, () =>
        this.add.sprite(0, 0, "llama_turbo_cian_0").setOrigin(1, 0.5).setScale(2).play("llama_turbo_cian"));
      const pod = this.add.sprite(0, 0, `${l.ch}_carrera_0`).setOrigin(0.5, 1).setScale(2).play(`${l.ch}_carrera`);
      const etq = texto(this, 0, 0, l.etq, 1.5, l.color).setMaxWidth(150); // a dos líneas: centrada sobre la nave cerca de la meta, una línea se salía de la pantalla
      const grupo = this.add.container(-110, y, [...llamas, pod, etq]).setDepth(CAPA.texto).setAlpha(l.alpha ?? 1);
      // Llamas detrás del pod, apiladas; la etiqueta encima.
      llamas.forEach((x, k) => x.setPosition(-92, -46 - (k - (llamas.length - 1) / 2) * 17)); // columna de llamas en la cola, sin solaparse (16 px de alto)
      etq.setPosition(xEtiqueta(grupo.x, etq.width), -126);
      return { l, grupo, etq };
    });

    // Semáforo 3-2-1-¡YA! (0,3 s cada luz) y luego la carrera. Todo va por tiempo real (Date.now en update), no por tweens ni timers
    // de Phaser: con el lienzo en segundo plano el reloj de Phaser se detiene y las naves nunca salían.
    const sem = this.add.image(W / 2, 322, "semaforo_3").setOrigin(0.5, 1).setScale(3);
    sonar("tic3");
    this.pods = pods; this.sem = sem; this.gana = pods.find((p) => (g ? p.l.gana : p.l.id === e.winner))?.grupo; this.gane = gane;
    this.tick = 0; this.t0 = Date.now(); this.fin = false;
    // «Toca para saltar» visible desde el primer segundo. Usa eventos del DOM y un timer real (no el reloj de Phaser):
    // con la pestaña en segundo plano el lienzo no avanza y la escena no debe quedarse colgada.
    texto(this, W / 2, H - 40, TXT.saltar, 2, PALETA.marfil);
    let salio = false;
    const ir = () => { if (salio) return; salio = true; limpiar(); this.salir(); };
    const toque = () => { if (Date.now() - this.t0 > 400) ir(); }; // 0,4 s de guarda: no saltar por el toque del despacho
    const reloj = window.setTimeout(ir, T_FIN);
    const limpiar = () => { window.clearTimeout(reloj); window.removeEventListener("pointerdown", toque); };
    window.addEventListener("pointerdown", toque);
    this.events.once("shutdown", () => { salio = true; limpiar(); turbinaOff(); ponerMusica(this.net.estado); });
  }

  private llegada(ganador: Phaser.GameObjects.Container | undefined, gane: boolean) {
    this.corriendo = false;
    turbinaOff();
    if (ganador) {
      const r = this.add.sprite(ganador.x, ganador.y - 23, "resalte_ganador_0").setScale(2).play("resalte_ganador");
      this.children.moveBelow(r, ganador);
      // La bandera ondea en el hueco del semáforo (ya oculto), lejos de las etiquetas de los carriles.
      this.add.sprite(W / 2, 262, "bandera_cuadros_0").setOrigin(0.1, 1).setScale(3).play("bandera_cuadros");
    }
    if (gane) {
      // Confeti semitransparente y debajo de los textos.
      const confeti = this.add.tileSprite(0, 0, 90, 160, "confeti_0").setOrigin(0).setScale(4).setAlpha(0.55).setDepth(CAPA.confeti);
      let i = 0;
      this.time.addEvent({ delay: 100, loop: true, callback: () => confeti.setTexture(`confeti_${++i % 4}`) });
    }
  }

  update(_t: number, dt: number) {
    const v = this.corriendo ? 1 : 0.15;
    this.capas.forEach((c, i) => { c.tilePositionX += dt * 0.02 * (i + 1) * v; });
    const el = Date.now() - this.t0;
    // Semáforo
    const luz = Math.min(3, Math.floor(el / 300));
    if (luz !== this.tick && luz > 0 && this.sem?.visible) { this.sem.setTexture(["semaforo_3", "semaforo_2", "semaforo_1", "semaforo_ya"][luz]!); sonar((["tic2", "tic1", "ya"] as const)[luz - 1]!); }
    this.tick = luz;
    if (el < T_YA) return;
    if (!this.corriendo && !this.fin) { this.sem?.setVisible(false); this.corriendo = true; turbinaOn(); }
    for (const { l, grupo, etq } of this.pods) {
      const dur = l.gana ? 4200 : 4800, p = Math.min(1, Math.max(0, (el - T_YA) / dur));
      grupo.x = -110 + ((l.gana ? META - 90 : META - 190) + 110) * (1 - Math.cos(Math.PI * p)) / 2; // Sine.easeInOut
      etq.x = xEtiqueta(grupo.x, etq.width);
    }
    if (!this.fin && el >= T_YA + 4800) { this.fin = true; this.llegada(this.gana, this.gane); }
  }
}

export class Podio extends Phaser.Scene {
  /** Rótulo del botón principal y franja de la revancha. */
  private rev?: { boton: ReturnType<typeof texto>; centro: ReturnType<typeof texto> };
  constructor(private readonly net: Net) { super("Podio"); }

  preload() { cargar(this); }

  create() {
    animaciones(this);
    const p = this.net.estado, e = p.end!, yo = p.station;
    fondoEspacial(this);
    sonar(medallaDe(e, yo));
    const cartel = e.winner === null ? "cartel_empate" : e.winner === yo ? "cartel_ganaste" : "cartel_perdiste";
    if (e.winner === null) letras(this, W / 2, 40, "EMPATE", 5, PALETA.ambar).setOrigin(0.5).setDropShadow(2, 2, PALETA.noche, 1); // el PNG decía «PARTIDA ANULADA»
    else this.add.image(W / 2, 40, cartel).setScale(3);
    const comp = p.mecanica === "compuerta"; // allí nada se quema: la regla no habla de quemadas
    const motivo = texto2(this, W / 2, 76, decision(e, yo ?? undefined, comp), 48);
    // 3 líneas cortas justo bajo el motivo (antes desde y=112: la última quedaba bajo el casco de la nave)
    texto(this, W / 2, Math.max(96, motivo.y + motivo.height + 4), comp ? TXT.reglaCompuerta : TXT.regla, 2, PALETA.marfil);
    if (e.winner === yo && yo) confeti(this);

    // Podio con el pod que corrió el ganador (o el mío en empate).
    const quien = e.winner ?? yo ?? "A";
    // 1 contra 1: sin el 3.er bloque (x 48-71 del PNG; su «3» se leía como 9). Lo que queda (2.º y 1.º) va centrado.
    // y 308 (antes 290): con un motivo de 2 líneas la nave tapaba «Los puntos no deciden».
    this.add.image(W / 2 + 36, 308, "podio").setOrigin(0.5, 1).setScale(3).setCrop(0, 0, 48, 38);
    // El jugador ve su mejor nave desbloqueada; la del rival sigue el pod que corrió (sprites del kit).
    const sq = e.score[quien], mia = !sq ? 0 : naveDe(this.net, quien, yo);
    const ch = chasisCarril(e.carrera?.[quien]?.pod ?? 1, mia);
    this.add.sprite(W / 2 + 35, 308 - 3 * 26, `${ch}_carrera_0`).setOrigin(0.5, 1).setScale(1.25).play(`${ch}_carrera`); // sobre el bloque 1.º

    const { filas, repasar } = podio(e, yo, this.net.sinTiempo, [...this.net.conPistas]);
    let yTabla = 316; // una ficha por jugador: TÚ en cian y el rival en magenta
    for (const x of filas) {
      const t = texto(this, W / 2, yTabla, `${x.puesto} ${x.yo ? "TÚ" : "RIVAL"}: ${x.alias}\nPuntos ${x.puntos} · Tiempo ${x.tiempo}\nNiveles limpios ${x.limpios}${x.perdidos ? ` · Perdidos ${x.perdidos}` : ""}`, 2, x.yo ? COLOR_TU : COLOR_RIVAL);
      yTabla += t.height;
    }

    const caja = this.add.rectangle(W / 2, 498, W - 24, 124, PALETA.noche, 0.85).setStrokeStyle(2, PALETA.ambar);
    texto(this, W / 2, caja.y - 54, TXT.repasar, 2, PALETA.ambar);
    // texto2 no baja de escala 2 (MIN_K): si no cabe en la caja se quitan líneas del final para no pisar los botones.
    const lineas = repasar.split("\n"), rep = texto2(this, W / 2, caja.y - 30, repasar, 80);
    while (rep.height > 80 && lineas.length > 1) { lineas.pop(); rep.setText([...lineas, "…"].join("\n")); }

    // Contra el bot, «OTRA VEZ» repite la partida (mismo nivel, dificultad y alias; semilla nueva) sin pasar por el menú.
    // En línea, con «revancha-estado» del árbitro: «REVANCHA» acepta (o «CANCELAR» se retira) y te quedas en la sala;
    // sin él (árbitro viejo o apagado), «VOLVER A JUGAR» vuelve a la entrada como antes. Al aceptar los dos llega un «start» nuevo.
    const otra = () => {
      const r = this.net.revancha;
      if (this.net.ultima?.dificultad) return void this.net.otraVez();
      if (r && yo) return this.net.pedirRevancha(!r.aceptan.includes(yo));
      volverAJugar.multi = true; // «VOLVER A JUGAR» (sin revancha, p. ej. el rival abandonó): a MULTIJUGADOR, no al menú
      void this.net.salir();
    };
    const botones: [string, string, number, () => void][] = [["boton_primario", "", W / 2 - 84, otra], ["boton_secundario", "MENÚ", W / 2 + 84, () => void this.net.salir()]];
    const etiquetas = botones.map(([tex, t, x, fn]) => {
      marco(this, x, 604, tex, 160, 52);
      toque(this, x, 604, 160, 52, fn);
      return texto(this, x, 604 - 8, t, 2, tex === "boton_secundario" ? PALETA.marfil : PALETA.noche).setDropShadow(0, 0, 0, 0); // MENÚ: oscuro sobre el azul no se leía
    });
    this.rev = { boton: etiquetas[0]!, centro: texto(this, W / 2, 562, "", 1.5) };
    this.pintar();
    const g = tomarPendiente();
    if (g) panelRecompensas(this, g.eventos, g.perfil);
  }

  /** Botón principal y franja de la revancha (quién aceptó y segundos que quedan). Se llama en cada cambio y en cada cuadro. */
  pintar() {
    const v = this.rev, yo = this.net.estado.station;
    if (!v?.boton.active) return;
    const r = this.net.enLinea ? this.net.revancha : null, acepte = !!r && !!yo && r.aceptan.includes(yo), suyo = !!r?.aceptan.some((s) => s !== yo);
    const t = this.net.ultima?.dificultad ? "OTRA VEZ" : !this.net.enLinea ? "OTRA VEZ" : !r ? "VOLVER\nA JUGAR" : acepte ? "CANCELAR" : "REVANCHA";
    if (v.boton.text !== t) v.boton.setText(t).setY(604 - t.split("\n").length * 8);
    const s = r ? Math.max(0, Math.ceil((r.hasta - ahoraJuego()) / 1000)) : 0, sinConexion = this.net.estado.rival?.estado === "sin-conexion";
    // Una sola frase centrada: «TÚ: SÍ» y «RIVAL: NO» a los lados se encimaban con ella (el botón ya dice si aceptaste).
    const centro = !r ? "" : `${acepte ? "Esperando al rival…" : sinConexion ? "Rival sin conexión" : suyo ? "Tu rival quiere revancha" : "¿Revancha?"} (${s} s)`;
    if (v.centro.text !== centro) v.centro.setText(centro);
  }

  update() { this.pintar(); }
}
