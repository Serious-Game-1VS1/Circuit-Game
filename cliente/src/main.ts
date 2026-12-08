/// <reference types="vite/client" />
import { Ruta } from "./labEscena";
import { PALETA, CSS } from "./paleta";
import * as Phaser from "phaser";
import { crearTransporte, Net, textoCompartir, type Config } from "./net";
import type { Transport } from "../../spike/src/transport/transport";
import { Carrera, Podio } from "./carrera";
import type { Fase, Pantalla } from "./pantalla";
import { Taller } from "./taller";
import { aislar } from "./retos/dibujo";
import { cargarArte, img, letras, marco } from "./arte";
import { desbloquear, desbloquearEnGestos, eventosDe, sonar } from "./audio";
import { ponerMusica } from "./musica";
import { inicial } from "./pantalla";
import { aplicarPartida, cargarPerfil, firmaEnd, guardarPerfil, naveElegida, registrarTotal, resultadoDe } from "./perfil";
import { hayFantasma, guardarPendiente, panelRecompensas, tomarPendiente } from "./recompensas";
import { resumen } from "./dominio";
import { menu } from "./inicio";
import { Intro } from "./intro";
import { MAX_LLAMAS } from "./progreso";
import { COLOR_RIVAL, COLOR_TU } from "./colores";

const W = 360, H = 640; // diseño vertical; Scale.FIT lo ajusta a cualquier pantalla
const ESCENA: Record<Fase, string> = { entrar: "Entrar", sala: "Sala", cuenta: "Cuenta", taller: "Taller", carrera: "Carrera", podio: "Podio", fin: "Fin" };

/** Sin transporte de duelo válido (p. ej. Photon sin App ID) la práctica sigue funcionando; entrar avisa que no hay sala. */
function transporteDuelo(): Transport {
  try {
    return crearTransporte(import.meta.env as Config, location);
  } catch (error) {
    console.error(error);
    return { onMessage: () => {}, create: async () => {}, join: async () => { throw error; }, send: () => {}, close: async () => {} };
  }
}
const net = new Net(transporteDuelo());
const DEPURAR = import.meta.env.DEV; // solo en desarrollo: inspección desde la consola (el cliente no guarda soluciones)
if (DEPURAR) Object.assign(window, { net });

/** Texto de sistema que queda (Sala, Fin): la misma monoespaciada de los campos del menú, en lugar de la serif por defecto. */
const FUENTE_UI = '"Courier New", monospace';
const texto = (s: Phaser.Scene, x: number, y: number, t: string, size = 18, color = CSS.marfil) =>
  s.add.text(x, y, t, { fontFamily: FUENTE_UI, fontStyle: "bold", fontSize: `${size}px`, color, align: "center", wordWrap: { width: W - 32 } }).setOrigin(0.5, 0);

const boton = (s: Phaser.Scene, x: number, y: number, t: string, ancho: number, color: string, fn: () => void) =>
  s.add.text(x, y, t, { fontFamily: FUENTE_UI, fontStyle: "bold", fontSize: "20px", color: CSS.marfil, backgroundColor: color, fixedWidth: ancho, align: "center", padding: { y: 14 } })
    .setOrigin(0.5).setInteractive({ useHandCursor: true }).on("pointerdown", () => { desbloquear(); sonar("clic"); fn(); });

/** Cada escena se pinta desde la Pantalla; la red decide cuándo cambiar de escena. */
abstract class Base extends Phaser.Scene {
  abstract pintar(p: Pantalla): void;
}

let rutaAbierta = false;
class Entrar extends Base {
  private ui?: ReturnType<typeof menu>;
  constructor() { super("Entrar"); }
  preload() { cargarArte(this); } // el menú usa el kit; Sala lo reutiliza (cargarArte no repite texturas)
  create() {
    this.ui = menu(this, net);
    this.pintar(net.estado);
    void net.volverASala(); // recarga a mitad de un duelo: vuelve a tu sitio (aquí, con el arte ya cargado)
    const ruta = DEPURAR && new URLSearchParams(location.search).get("ruta");
    if (ruta && !rutaAbierta) { rutaAbierta = true; return void this.scene.start("Ruta", { vista: "practica", i: Number(ruta) - 1 }); } // atajo de desarrollo
    const g = tomarPendiente(); // práctica recién terminada
    if (g) { this.ui.refrescar(); panelRecompensas(this, g.eventos, g.perfil, g.otra && (() => void net.practicar(g.otra!.alias, g.otra!.mecanica))); } // «OTRA VEZ»: misma práctica y pod, semilla nueva
  }
  pintar(p: Pantalla) { this.ui?.pintar(p); }
}

class Sala extends Base {
  private lista!: ReturnType<typeof letras>[];
  private listo!: Phaser.GameObjects.Text;
  private version!: Phaser.GameObjects.Text;
  private fondoListo!: Phaser.GameObjects.NineSlice;
  private pintarListo(activo: boolean) { this.fondoListo.setTexture(activo ? "boton_primario" : "boton_secundario"); this.listo.setColor(activo ? CSS.noche : CSS.marfil); }
  constructor() { super("Sala"); }
  create() {
    this.add.image(0, 0, "fondo_taller").setOrigin(0).setScale(4); this.add.rectangle(0, 0, W, H, PALETA.noche, 0.55).setOrigin(0); // fondo del taller, atenuado
    letras(this, W / 2, 8, "SALA", 3, PALETA.ambar).setOrigin(0.5, 0);
    // Tarjeta con el código grande para pasárselo a un amigo (copiar / compartir; el enlace lleva solo ?sala=).
    marco(this, W / 2, 96, "panel_oscuro", 328, 104, 2);
    letras(this, W / 2, 50, "Código para tu amigo", 1.5, PALETA.niebla).setOrigin(0.5, 0);
    this.add.text(W / 2, 62, net.codigo, { fontFamily: "Consolas, 'Courier New', monospace", fontStyle: "bold", fontSize: "36px", color: CSS.ambar }).setOrigin(0.5, 0); // letra del sistema: la pixel confundía Z/2, 0/D y 8/B
    const compartible = typeof navigator !== "undefined" && typeof navigator.share === "function";
    const btn = (x: number, w: number, t: string, primario: boolean, fn: (l: ReturnType<typeof letras>) => void) => {
      marco(this, x, 122, primario ? "boton_primario" : "boton_secundario", w, 36, 4);
      const l = letras(this, x, 122, t, 2).setOrigin(0.5);
      this.add.zone(x, 122, w, 44).setInteractive({ useHandCursor: true }).on("pointerdown", () => { desbloquear(); sonar("clic"); fn(l); });
    };
    btn(compartible ? W / 2 - 80 : W / 2, compartible ? 148 : 296, "COPIAR", true, (l) => {
      const aviso = (t: string) => { l.setText(t); this.time.delayedCall(1500, () => l.setText("COPIAR")); };
      if (!navigator.clipboard?.writeText) return aviso("Cópialo a mano");
      navigator.clipboard.writeText(net.codigo).then(() => aviso("¡Copiado!"), () => aviso("Cópialo a mano"));
    });
    if (compartible) btn(W / 2 + 80, 148, "COMPARTIR", false, () => {
      try { void navigator.share({ text: textoCompartir(location.href, net.codigo) }).catch(() => {}); } catch { /* sin compartir */ }
    });
    // Tarjetas TÚ (cian, arriba) y RIVAL (magenta, abajo): su pod sobre la bahía y, debajo, el alias y si está listo.
    this.lista = [[158, COLOR_TU, "TÚ", "pod1_cometa_reparado_0"], [298, COLOR_RIVAL, "RIVAL", "pod2_burbuja_reparado_0"]].map(([y, color, rotulo, pod]) => {
      this.add.rectangle(W / 2, (y as number) + 65, 328, 130, PALETA.noche, 0.85).setStrokeStyle(3, color as number);
      letras(this, 28, (y as number) + 8, rotulo as string, 2, color as number);
      this.add.image(W / 2, (y as number) + 92, "bahia_0").setScale(2);
      const nave = img(this, W / 2, (y as number) + 92, pod as string, 2).setAlpha(0.35);
      const t = letras(this, W / 2, (y as number) + 104, "", 2).setOrigin(0.5, 0);
      t.setData("nave", nave);
      return t;
    });
    // Botones con el marco del kit (verde = acción, gris = estado o secundario); el texto va encima sin fondo propio.
    this.fondoListo = marco(this, W / 2, 520, "boton_primario", W - 32, 52);
    this.listo = boton(this, W / 2, 520, "Listo", W - 32, "rgba(0,0,0,0)", () => { net.listo(); this.listo.setText("Esperando al rival…").disableInteractive(); this.pintarListo(false); });
    this.pintarListo(true);
    letras(this, W / 2, 436, "Los dos reciben los mismos retos\ncon valores distintos. Gana quien termine.", 1.5, PALETA.marfil).setOrigin(0.5, 0).setCenterAlign().setMaxWidth(328); // sin ancho máximo la 2.ª línea se salía por los dos lados
    this.version = this.add.text(W / 2, 550, "", { fontFamily: FUENTE_UI, fontSize: "14px", color: CSS.ambar, align: "center", wordWrap: { width: W - 32 } }).setOrigin(0.5, 0);
    marco(this, W / 2, 594, "boton_secundario", W - 32, 52);
    boton(this, W / 2, 594, "Salir", W - 32, "rgba(0,0,0,0)", () => void net.salir());
    // Precarga el arte del Taller: «Listo» espera a que termine, así la cuenta 3-2-1 (y el reloj) no
    // arranca con este equipo aún cargando ni deja la pantalla en negro tras la cuenta.
    cargarArte(this, 470);
    this.load.once("complete", () => this.pintar(net.estado));
    this.load.start();
    this.pintar(net.estado);
  }
  pintar(p: Pantalla) {
    const yoJ = p.jugadores.find((j) => j.station === p.station), rivalJ = p.jugadores.find((j) => j.station !== p.station);
    const fila = (i: number, j?: { alias: string; ready: boolean }) => {
      this.lista[i]!.setText(j ? `${j.alias}  ${j.ready ? "LISTO" : "..."}` : "Esperando (máx. 2 min)").setTint(j?.ready ? PALETA.salvia : PALETA.marfil);
      (this.lista[i]!.getData("nave") as Phaser.GameObjects.Image).setAlpha(j ? 1 : 0.35);
    };
    fila(0, yoJ); fila(1, rivalJ);
    // El botón sigue al árbitro: si te desmarca (el rival se fue o reconectaste) vuelve a «Listo».
    this.version.setText(p.versionAviso ?? "");
    const yo = p.jugadores.find((j) => j.station === p.station);
    if (yo?.ready) this.listo.setText("Esperando al rival…").disableInteractive();
    else if (this.load.isLoading()) this.listo.setText("Cargando…").disableInteractive();
    else if (yo) this.listo.setText("Listo").setInteractive({ useHandCursor: true });
    this.pintarListo(!!this.listo.input?.enabled); // verde = botón; gris = estado (esperando/cargando)
  }
}

class Cuenta extends Base {
  private n!: ReturnType<typeof letras>;
  private luces!: Phaser.GameObjects.Arc[];
  constructor() { super("Cuenta"); }
  create() {
    this.add.image(0, 0, "fondo_taller").setOrigin(0).setScale(4); this.add.rectangle(0, 0, W, H, PALETA.noche, 0.55).setOrigin(0);
    // Semáforo grande: 3 = rojo, 2 = ámbar, 1 = verde (la luz que toca va encendida).
    this.add.rectangle(W / 2, 150, 120, 250, PALETA.noche).setStrokeStyle(4, PALETA.pizarra);
    this.luces = [PALETA.coral, PALETA.ambar, PALETA.salvia].map((c, i) => this.add.circle(W / 2, 90 + i * 60, 24, c));
    this.n = letras(this, W / 2, 340, "", 20, PALETA.ambar).setOrigin(0.5, 0);
    this.pintar(net.estado);
  }
  pintar(p: Pantalla) {
    this.n.setText(String(p.cuenta));
    this.luces.forEach((l, i) => l.setAlpha(i === Math.min(2, Math.max(0, 3 - p.cuenta)) ? 1 : 0.2));
  }
}

class Fin extends Base {
  constructor() { super("Fin"); }
  create() {
    const p = net.estado;
    texto(this, W / 2, 120, p.fin?.titulo ?? "", 36);
    texto(this, W / 2, 200, p.fin?.detalle ?? "", 18, CSS.marfil);
    boton(this, W / 2, 520, "Volver a jugar", W - 32, CSS.salvia, () => void net.salir());
    const g = tomarPendiente();
    if (g) panelRecompensas(this, g.eventos, g.perfil);
  }
  pintar() {}
}

aislar(document.getElementById("girar")!); // aviso de girar el móvil: tapa el juego
desbloquearEnGestos(); // los móviles bloquean el audio hasta un gesto; se reintenta hasta que suene

const game = new Phaser.Game({
  type: Phaser.AUTO,
  backgroundColor: CSS.noche,
  parent: document.body,
  dom: { createContainer: true },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: W, height: H },
  scene: [Intro, Entrar, Sala, Cuenta, new Taller(net), new Carrera(net), new Podio(net), Fin, Ruta],
});
if (DEPURAR) Object.assign(window, { game }); // solo en desarrollo: capturas e inspección

let anterior = inicial();
ponerMusica(anterior); // arranca sola cuando el audio se desbloquea con el primer gesto
net.onCambio = (p) => {
  for (const e of eventosDe(anterior, p)) sonar(e);
  ponerMusica(p);
  const r = resultadoDe(anterior, p);
  if (r) {
    const previo = cargarPerfil((p.alias ?? anterior.alias ?? "").trim() || "Aprendiz");
    const firma = anterior.practica ? undefined : firmaEnd(p.end!, net.codigo);
    if (!firma || previo.ultimoEnd !== firma) { // el árbitro reenvía el End al reentrar con el mismo código y alias
      const aplicado = aplicarPartida(previo, { ...r, dominio: net.dominio }, firma);
      // Práctica completa (3 niveles): tu tiempo total corre contra tu mejor marca antes de Recompensas.
      const total = anterior.practica && net.podMs.length === r.pods && r.pods > 0 ? registrarTotal(aplicado.perfil, anterior.mecanica ?? "compuerta", net.podMs.reduce((a, b) => a + b, 0)) : null;
      const perfil = total?.perfil ?? aplicado.perfil;
      guardarPerfil(perfil);
      const fantasma = total && { ms: net.podMs.reduce((a, b) => a + b, 0), previo: total.previo, nave: naveElegida(perfil), llamas: Math.min(net.mejorRacha, MAX_LLAMAS), mejoras: "" };
      const eventos = { ...aplicado.eventos, ...(anterior.practica && { resumen: resumen(net.dominio, net.sinTiempo.map((x) => x.circuito)) }) };
      guardarPendiente(eventos, perfil, anterior.practica ? { alias: perfil.alias, mecanica: anterior.mecanica ?? "compuerta" } : undefined, fantasma ?? undefined);
    }
  }
  anterior = p;
  const key = hayFantasma() ? "Carrera" : ESCENA[p.fase]; // práctica terminada: primero la carrera contra tu récord
  if (game.scene.isActive(key)) return (game.scene.getScene(key) as Base).pintar(p);
  // Se paran también las que siguen cargando (si no, su create() las mostraría encima) y por el SceneManager:
  // s.scene.stop() encola hasta el próximo frame y dos cambios seguidos (welcome → sala → taller de la práctica)
  // dejaban la escena vieja activa y saltaban la nueva.
  for (const s of game.scene.getScenes(false)) {
    const st = s.sys.settings.status;
    if (s.sys.settings.key !== key && st >= Phaser.Scenes.START && st < Phaser.Scenes.SHUTDOWN) game.scene.stop(s.sys.settings.key);
  }
  // Escena aún en su preload (arte del kit): create() la pintará con net.estado; reiniciarla cortaría la carga.
  if (game.scene.getScene(key)?.sys.settings.status === Phaser.Scenes.LOADING) return;
  game.scene.start(key);
};
