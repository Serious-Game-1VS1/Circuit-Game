/**
 * Escena «Ruta Protoboard»: mapa de lecciones, práctica en la protoboard real (la misma de las partidas),
 * tarjeta para repetirlo en la mesa e informe de aprendizaje. La lógica y las lecciones están en lab.ts. Sin árbitro ni reloj.
 * Atajo de desarrollo: ?ruta=3 abre la práctica de la lección 3.
 */
import * as Phaser from "phaser";
import { cargarArte, letras, marco, toque } from "./arte";
import { sonar } from "./audio";
import { bandas } from "./colores";
import { modoDeTarea, actual, anotar, avanzar, cargarInforme, cumple, guardarInforme, LECCIONES, midePieza, pista, ramaMedida, textoInforme, textoSuma, textoVeredicto, totales, type Dibujo, type Hecho, type Informe, type Modo, type Registro } from "./lab";
import { ayudaModo, MODOS, textoLectura } from "./mesaTextos";
import { PALETA } from "./paleta";
import { ultimoAlias } from "./perfil";
import { esquemaCerrado, ledReal, pilaReal, resistenciaReal, simbolo } from "./piezasReales";
import { dibujarPlano } from "./plano";
import { VACIO, X0, hoyoAlReves, pilaAlReves, tipoDe, type Hoyo, type Montaje3 } from "./placa3";
import { Tablero3 } from "./tablero3";
import { tablaColores } from "./ui";
import { textoVolts } from "./vista";
import { codificar, evaluarPlaca3, medirPlaca3, otraPila, voltsDe } from "../../spike/src/engine/placa3";
import { PINTABLE } from "../../spike/src/engine/pintada";

const W = 360, H = 640, PLACA_Y = 170, BIEN = PALETA.salvia, MAL = PALETA.coral, AVISO = PALETA.ambar, GRIS = PALETA.niebla, CLARO = PALETA.marfil;
type Vista = "mapa" | "practica" | "tarjeta" | "informe";
interface Datos { vista?: Vista; i?: number }

const disco = (): Storage | null => { try { return localStorage; } catch { return null; } };

export class Ruta extends Phaser.Scene {
  private datos: Datos = {};
  constructor() { super("Ruta"); }
  init(d?: Datos) { this.datos = d ?? {}; }
  preload() { cargarArte(this); }
  create() {
    this.add.rectangle(W / 2, H / 2, W, H, PALETA.noche);
    const { vista = "mapa", i = 0 } = this.datos;
    if (vista === "mapa") this.mapa();
    else if (vista === "informe") this.informe();
    else if (vista === "practica") this.practica(i);
    else this.tarjeta(i);
  }

  private get alias() { return ultimoAlias() || "Aprendiz"; }
  private cargar(): Informe { return cargarInforme(this.alias, disco()); }
  private anotar(id: string, cambio: (r: Registro) => void) { guardarInforme(this.alias, anotar(this.cargar(), id, cambio), disco()); }
  private ir(d: Datos) { this.scene.restart(d); }
  /** Abre una lección directamente en la protoboard. */
  private abrir(i: number) { this.ir({ vista: "practica", i }); }

  private txt(x: number, y: number, t: string, k = 2, color: number = CLARO, ancho = 332) { return letras(this, x, y, t, k, color).setMaxWidth(ancho); }
  private centro(y: number, t: string, k = 2, color: number = CLARO, ancho = 332) { return this.txt(W / 2, y, t, k, color, ancho).setOrigin(0.5, 0).setCenterAlign(); }
  private boton(x: number, y: number, w: number, t: string, fn: () => void, primario = true, h = 44, k = 2) {
    const m = marco(this, x, y, primario ? "boton_primario" : "boton_secundario", w, h, 3);
    const l = letras(this, x, y, t, k, primario ? PALETA.noche : CLARO).setOrigin(0.5).setMaxWidth(w - 14).setCenterAlign();
    const z = toque(this, x, y, w, h, () => { sonar("clic"); fn(); });
    const todo = [m, l, z];
    return { m, l, z, ver: (si: boolean) => { m.setVisible(si); l.setVisible(si); z.setVisible(si); z.input!.enabled = si; }, quitar: () => todo.forEach((o) => o.destroy()) };
  }

  private mapa() {
    const inf = this.cargar(), t = totales(inf), sig = LECCIONES.findIndex((l) => !inf[l.id]?.hecha);
    this.centro(14, "RUTA PROTOBOARD", 3, AVISO);
    this.centro(46, "Aprende armando y midiendo", 1.5, GRIS);
    LECCIONES.forEach((l, i) => {
      const y = 80 + i * 34, r = inf[l.id], toca = i === sig;
      marco(this, W / 2, y, toca ? "boton_primario" : "boton_secundario", 340, 33, 3);
      this.txt(22, y - 8, `${i + 1}. ${l.titulo}`, 2, toca ? PALETA.noche : CLARO, 250);
      if (r?.hecha) this.add.image(330, y, "icono_pasa").setScale(1.6);
      else if (toca) this.txt(338, y - 6, "JUGAR", 1.5, PALETA.noche).setOrigin(1, 0);
      toque(this, W / 2, y, 340, 34, () => { sonar("clic"); this.abrir(i); });
    });
    this.centro(508, t.hechas ? `Hechas ${t.hechas}/${LECCIONES.length}` : "Se aprende armando,\nmidiendo y corrigiendo.", 1.5, t.hechas ? BIEN : GRIS);
    this.boton(W / 2, 567, 332, "MI INFORME", () => this.ir({ vista: "informe" }), false, 44);
    this.boton(W / 2, 613, 332, "VOLVER AL MENÚ", () => this.scene.start("Entrar"), false, 44);
  }

  private practica(i: number) {
    const l = LECCIONES[i]!;
    let m: Montaje3 = l.inicial, hechas = new Set<number>(), modo: Modo = "tension", veces = 0, terminada = false;
    const dañadas = new Map<string, number>();
    let modal = false, invertida = false, porAmp = false, fusibleOk = true;
    const ramasV = new Map<string, number>(); // mA de cada rama ya medida con el amperímetro (lección en paralelo)
    const vivos = (x: Montaje3): Montaje3 => ({ ...x, piezas: x.piezas.filter((p) => !dañadas.has(p.id)) });
    const cabeza = this.txt(12, 8, "", 1.5, AVISO);
    this.txt(12, 24, l.titulo, 2);
    this.boton(322, 24, 60, "SALIR", () => this.ir({ vista: "mapa" }), false, 42, 1.5);
    marco(this, W / 2, 77, "panel_oscuro", 346, 64, 2);
    const tarea = this.txt(18, 53, "", 2, CLARO, 326);
    const decir = this.centro(480, "", 2, GRIS, 340);
    const hablar = (t: string, color: number = GRIS) => decir.setText(t).setTint(color);

    const tablero = new Tablero3(this, X0, PLACA_Y, {
      cambio: (n) => {
        sonar("pieza");
        if (l.esquema) verPlano(true); // el plano es el enunciado: se oculta para leer el veredicto y vuelve al tocar la placa
        const antes = vivos(m);
        m = n; pintar(); tablero.limpiarPuntas();
        if (!dañadas.size) verNuevo();
        if (!dañadas.size && decir.text.startsWith("¡Puff")) hablar("Ya no hay ningún LED quemado."); // repintó o quitó: el aviso rojo quedaba viejo
        hecho({ t: "montaje", antes, m: vivos(m) });
      },
      aviso: (t) => hablar(t),
      corto: () => this.anotar(l.id, (r) => { r.cortos = (r.cortos ?? 0) + 1; }),
      medir: () => (tablero.gavetaActual === "medir" && !terminada ? (punto) => medir(punto) : null),
      bloqueado: () => terminada || modal,
      gaveta: (g) => { if (g === "medir") modo = modoDeTarea(l.tareas[actual(l, hechas)]?.texto ?? "") ?? modo; pintarModos(); },
      quemo: (t, repetida) => {
        sonar("quemada"); verPlano(false);
        if (porAmp) { this.anotar(l.id, (r) => { r.quemados++; }); return verNuevo(true); } // la quemada que pide la lección también cuenta en el informe
        hablar(t, MAL); if (!repetida) this.anotar(l.id, (r) => { r.quemados++; }); this.time.delayedCall(0, () => hecho({ t: "quemado" }, true));
      },
    });
    const pintar = () => { tablero.invertida = invertida; tablero.pintar(l.opciones, voltsDe(l, m), m, "normal", dañadas); };

    // Lección de plano: el dibujo tapa los mensajes; se oculta al comprobar y se vuelve a ver tocando la tarea.
    let planoAbierto = !!l.esquema;
    let plano: ReturnType<typeof dibujarPlano> | undefined;
    const verPlano = (si: boolean) => { planoAbierto = si; const ver = si && !terminada && tablero.gavetaActual !== "medir"; plano?.ver(ver); decir.setVisible(!ver); };
    if (l.esquema) {
      plano = dibujarPlano(this, PLACA_Y + 307, l.esquema, l.volts, () => verPlano(false));
      toque(this, W / 2, 77, 346, 64, () => { if (!modal) verPlano(!planoAbierto); });
    }

    // Multímetro: los dos modos ocupan la fila de la gaveta cuando la pestaña «Medir» está abierta.
    const modos = MODOS.map(([id, t, x, w]) => ({ id, b: this.boton(x, PLACA_Y + 277, w, t, () => { modo = id; tablero.limpiarPuntas(); pintarModos(); hablar(ayudaModo(id), AVISO); }, false, 46) }));
    const pintarModos = () => {
      for (const x of modos) {
        const ver = tablero.gavetaActual === "medir" && !terminada;
        x.b.ver(ver);
        x.b.m.setTexture(x.id === modo ? "boton_primario" : "boton_secundario");
        x.b.l.setTint(x.id === modo ? PALETA.noche : CLARO);
      }
      verPlano(planoAbierto);
    };
    const medir = (punto: string) => {
      if (modo === "corriente" && dañadas.size) return hablar("Hay un LED quemado: cámbialo antes de medir.", MAL);
      if (modo === "corriente" && !fusibleOk) return hablar("El fusible del amperímetro está fundido: toca FUSIBLE NUEVO.", MAL);
      const conectado = vivos(m), medido = tablero.abierto ? { ...conectado, piezas: conectado.piezas.filter((p) => tipoDe(p.id) !== "S") } : conectado;
      // pila al revés: el motor la ve con los cables cambiados de barra, y las puntas en una barra también cambian
      const lectura = medirPlaca3(l, codificar(invertida ? pilaAlReves(medido) : medido), modo, invertida ? punto.split("~").map((h) => hoyoAlReves(h as Hoyo)).join("~") : punto);
      if (!lectura) return;
      sonar("clic");
      this.anotar(l.id, (r) => { r.medidas++; });
      hablar(textoLectura({ modo, ...lectura }), "aviso" in lectura ? MAL : "pasa" in lectura && !lectura.pasa ? AVISO : BIEN);
      if ("aviso" in lectura && lectura.aviso.includes("fusible")) {
        fusibleOk = false; sonar("quemada"); this.anotar(l.id, (r) => { r.fusibles = (r.fusibles ?? 0) + 1; });
        verNuevo(); hablar(`${lectura.aviso} Toca FUSIBLE NUEVO.`, MAL);
      }
      let ramas: number | undefined;
      if ("amperios" in lectura && lectura.amperios) {
        hablar(`La corriente pasa por el medidor: ${textoLectura({ modo, amperios: lectura.amperios }).replace("AMPERÍMETRO: ", "")}`, BIEN); tablero.puentear(punto);
        const led = l.dibujo === "paralelo" ? ramaMedida(l, conectado, punto, lectura.amperios) : null;
        if (led) { ramasV.set(led, lectura.amperios * 1000); ramas = ramasV.size; if (ramas > 1) hablar(textoSuma([...ramasV.values()]), BIEN); }
      }
      if ("aviso" in lectura && lectura.aviso.includes("puenteas")) {
        porAmp = true; tablero.puentear(punto); porAmp = false;
        hablar("Sin la resistencia en el camino, el LED se quema.", MAL);
      }
      if (l.etiquetas && "voltios" in lectura && Math.abs(lectura.voltios) > 0.05) for (const p of m.piezas) if (midePieza(conectado, punto, p.id)) tablero.etiquetar(p.id, `${Math.abs(lectura.voltios).toFixed(1).replace(".", ",")} V`);
      hecho({ t: "medida", m: conectado, modo, punto, lectura, ...(ramas && { ramas }) }, true);
    };

    const conSwitch = l.opciones.some((o) => tipoDe(o) === "S");
    this.boton(312, 562, 76, "TABLA", () => { modal = true; tablaColores(this, () => { modal = false; }); }, false, 42);
    const sw = conSwitch ? this.boton(136, 562, 250, "ABRIR INTERRUPTOR", () => {
      tablero.abierto = !tablero.abierto;
      sw!.l.setText(tablero.abierto ? "CERRAR INTERRUPTOR" : "ABRIR INTERRUPTOR");
      pintar();
      hablar(tablero.abierto ? "Interruptor ABIERTO." : "Interruptor CERRADO.");
      hecho({ t: "interruptor", m: vivos(m), abierto: tablero.abierto }, true);
    }, false, 42) : null;

    const pila = (paso: 1 | -1) => {
      if (modal) return;
      const v = otraPila(voltsDe(l, m), paso);
      if (v === voltsDe(l, m)) return hablar(paso > 0 ? "No hay una pila más grande." : "No hay una pila más chica.", AVISO);
      sonar("pieza");
      const antes = vivos(m);
      m = { ...m, v }; pintar(); tablero.limpiarPuntas();
      hablar(v > 9 ? `Fuente de ${textoVolts(v)}: no es una pila, es de laboratorio.` : `Pila de ${textoVolts(v)}.`);
      hecho({ t: "montaje", antes, m: vivos(m) }, true);
    };
    const pilas = l.ajustable ? [this.boton(74, 562, 124, "PILA -", () => pila(-1), false, 42), this.boton(204, 562, 124, "PILA +", () => pila(1), false, 42)] : [];

    const voltear = l.voltear ? this.boton(136, 562, 250, "VOLTEAR PILA", () => {
      if (modal) return;
      invertida = !invertida; pintar(); tablero.limpiarPuntas();
      const bien = cumple(l, vivos(m));
      hablar(!invertida ? "Pila al derecho." : bien ? "Pila al revés: el diodo corta el paso. No corre ningún punto." : "Pila al revés. Primero arma el circuito que la aguante.", invertida && bien ? BIEN : AVISO);
      hecho({ t: "voltear", m: vivos(m), invertida }, true);
    }, false, 42) : null;
    // Tapa los otros botones de esa fila mientras haya un LED quemado por el amperímetro.
    const nuevo = this.boton(136, 562, 250, "LED NUEVO", () => {
      const led = dañadas.size > 0;
      if (led) dañadas.clear(); else fusibleOk = true;
      verNuevo(); tablero.limpiarPuntas(); pintar(); hablar(led ? "LED nuevo puesto." : "Fusible nuevo puesto.", BIEN);
    }, true, 42);
    /** El botón de repuesto sale con un LED quemado o el fusible del amperímetro fundido, y tapa los otros de esa fila. */
    const verNuevo = (si = dañadas.size > 0 || !fusibleOk) => { nuevo.l.setText(dañadas.size ? "LED NUEVO" : "FUSIBLE NUEVO"); nuevo.ver(si); sw?.ver(!si); voltear?.ver(!si); pilas.forEach((b) => b.ver(!si)); };
    nuevo.ver(false);

    const abajo = [
      this.boton(56, 608, 92, "PISTA", () => { veces++; this.anotar(l.id, (r) => { r.pistas++; }); hablar(pista(l, hechas, vivos(m), veces), AVISO); }, false),
      this.boton(164, 608, 116, "REINICIAR", () => { m = l.inicial === VACIO ? { piezas: [], cables: [] } : { ...l.inicial }; dañadas.clear(); fusibleOk = true; ramasV.clear(); verNuevo(false); invertida = false; tablero.abierto = false; sw?.l.setText("ABRIR INTERRUPTOR"); pintar(); hablar("Placa como al empezar."); }, false),
      this.boton(293, 608, 126, "COMPROBAR", () => {
        this.anotar(l.id, (r) => { r.comprobaciones++; });
        verPlano(false);
        if (dañadas.size) { sonar("rechazo"); return hablar(l.opciones.includes(PINTABLE) ? "El LED se quemó. Pinta otra resistencia y sale un LED nuevo." : "Hay un LED quemado: quítalo y pon uno nuevo.", MAL); }
        if (invertida) { invertida = false; pintar(); }
        const v = evaluarPlaca3(l, codificar(m));
        const h: Hecho = { t: "comprobar", m: vivos(m), veredicto: v }, falta = v === "correcto" && avanzar(l, hechas, h).size === hechas.size;
        sonar(v !== "correcto" || falta ? "rechazo" : "correcto");
        hablar(textoVeredicto(l, m, v, falta), v !== "correcto" ? MAL : falta ? AVISO : BIEN);
        hecho(h, true);
      }, true),
    ];

    const pintarTarea = () => {
      const k = actual(l, hechas);
      cabeza.setText(`LECCIÓN ${i + 1}/${LECCIONES.length} · PASO ${Math.min(k + 1, l.tareas.length)}/${l.tareas.length}`);
      const t = l.tareas[k];
      tarea.setText((t?.yaListo && cumple(l, vivos(m)) ? t.yaListo : t?.texto) ?? "¡Lo lograste! Pulsa CONTINUAR.").setTint(k < l.tareas.length ? CLARO : BIEN);
      tablero.aCiegas = !!l.tareas[k]?.calcula; // rige desde el próximo repintado: la lectura del paso anterior sigue a la vista
    };
    /** Un hecho de la placa puede cumplir tareas. `callado`: ya hay una lectura o un veredicto en pantalla, no lo tapa. */
    const hecho = (h: Hecho, callado = false) => {
      if (terminada) return;
      const n = avanzar(l, hechas, h);
      if (n.size === hechas.size) return;
      hechas = n; veces = 0;
      sonar("correcto");
      if (!callado) hablar("¡Paso logrado!", BIEN);
      tablero.soltarSeleccion();
      pintarTarea();
      if (actual(l, hechas) < l.tareas.length) return;
      terminada = true;
      invertida = false;
      pintar(); // el paso de calcular ya se comprobó: vuelven los mA
      abajo.forEach((b) => b.quitar()); verNuevo(false); sw?.ver(false); voltear?.ver(false); pilas.forEach((b) => b.ver(false)); pintarModos();
      if (l.final) hablar(l.final, BIEN);
      this.anotar(l.id, (r) => { r.hecha = true; });
      this.boton(W / 2, 608, 332, "CONTINUAR", () => this.ir({ vista: "tarjeta", i }));
    };

    pintar();
    const primero = modoDeTarea(l.tareas[0]!.texto);
    if (primero) { tablero.gavetaActual = "medir"; modo = primero; pintar(); }
    pintarModos(); pintarTarea();
    hablar("Arrastra piezas y cables. Los puntos muestran la corriente.");
  }

  private tarjeta(i: number) {
    const l = LECCIONES[i]!, r = this.cargar()[l.id];
    this.centro(16, "LO QUE APRENDISTE", 2, AVISO);
    this.centro(40, l.titulo, 3);
    marco(this, W / 2, 138, "panel_oscuro", 346, 116, 2);
    this.centro(94, l.aprendiste, 2, CLARO, 322);
    this.dibujar(l.dibujo, 262);
    this.centro(344, "EN TU PROTOBOARD REAL", 2, BIEN);
    marco(this, W / 2, 412, "panel_oscuro", 346, 82, 2);
    this.centro(384, l.real, 2, CLARO, 322);
    this.centro(462, `Comprobaciones ${r?.comprobaciones ?? 0} · medidas ${r?.medidas ?? 0}\nLED quemados ${r?.quemados ?? 0} · cortos ${r?.cortos ?? 0}\nFusibles fundidos ${r?.fusibles ?? 0} · pistas ${r?.pistas ?? 0}`, 1.5, GRIS);
    const ultima = i === LECCIONES.length - 1;
    this.boton(W / 2, 548, 332, ultima ? "VER MI INFORME" : "SIGUIENTE LECCIÓN", () => (ultima ? this.ir({ vista: "informe" }) : this.abrir(i + 1)));
    this.boton(W / 2, 604, 332, "VER LA RUTA", () => this.ir({ vista: "mapa" }), false);
  }

  private informe() {
    const inf = this.cargar(), t = totales(inf);
    this.centro(12, "MI INFORME", 3, AVISO);
    this.centro(42, this.alias, 1.5, GRIS);
    marco(this, W / 2, 118, "panel_oscuro", 346, 96, 2);
    this.centro(80, "LO QUE HICISTE", 1.5, GRIS);
    this.centro(98, `Terminadas ${t.hechas}/${LECCIONES.length}`, 2, t.hechas ? BIEN : CLARO);
    this.centro(122, `LED quemados ${t.quemados} · Cortos ${t.cortos}
Fusibles fundidos ${t.fusibles} · Pistas ${t.pistas}`, 1.5, CLARO);
    const col = (y: number, a: string, b: string, c: string, d: string, color: number) => { this.txt(16, y, a, 1.5, color, 200); this.txt(210, y, b, 1.5, color).setOrigin(0.5, 0); this.txt(270, y, c, 1.5, color).setOrigin(0.5, 0); this.txt(328, y, d, 1.5, color).setOrigin(0.5, 0); };
    col(174, "LECCIÓN", "COMPR", "MEDID", "PISTA", GRIS);
    LECCIONES.forEach((l, i) => {
      const y = 192 + i * 16.8, r = inf[l.id];
      col(y, `${i + 1}. ${l.titulo}`, r?.hecha ? String(r.comprobaciones) : "-", r?.hecha ? String(r.medidas) : "-", r?.hecha ? String(r.pistas) : "-", r?.hecha ? BIEN : GRIS);
    });
    this.centro(410, "PARA ARMARLO DE VERDAD", 2, AVISO);
    this.centro(432, "Protoboard, pila 9 V, LED,\nresistencias, diodo 1N4007,\ninterruptor, cables, multímetro.", 2, CLARO, 340);
    const copiar = this.boton(W / 2, 518, 332, "COPIAR INFORME", () => {
      const fin = (x: string) => { copiar.l.setText(x); this.time.delayedCall(1600, () => copiar.l.active && copiar.l.setText("COPIAR INFORME")); };
      if (!navigator.clipboard?.writeText) return fin("NO SE PUDO COPIAR");
      navigator.clipboard.writeText(textoInforme(this.alias, inf)).then(() => fin("¡COPIADO!"), () => fin("NO SE PUDO COPIAR"));
    });
    let seguro = false;
    const borrar = this.boton(W / 2, 566, 332, "BORRAR Y EMPEZAR DE CERO", () => {
      if (!seguro) { seguro = true; return void borrar.l.setText("¿SEGURO? TOCA OTRA VEZ").setTint(MAL); }
      guardarInforme(this.alias, {}, disco()); this.ir({ vista: "informe" });
    }, false, 44, 1.5);
    this.boton(W / 2, 614, 332, "VOLVER A LA RUTA", () => this.ir({ vista: "mapa" }), false, 44);
  }

  /** Dibujo de cabecera: piezas con aspecto real o su esquema. No muestra valores que la pregunta pide deducir. */
  private dibujar(d: Dibujo, y: number) {
    const g = this.add.graphics(), x = W / 2;
    const cable = (...p: number[]) => { g.lineStyle(4, 0xc9703a, 1); for (let k = 0; k + 3 < p.length; k += 2) g.lineBetween(p[k]!, p[k + 1]!, p[k + 2]!, p[k + 3]!); };
    if (d === "plano") dibujarPlano(this, y - 54, LECCIONES.find((l) => l.dibujo === "plano")!.esquema!, 9);
    else if (d === "protoboard") {
      g.fillStyle(0xf1e8cf).fillRoundedRect(40, y - 50, 280, 100, 8).fillStyle(0xa79a74).fillRect(x - 6, y - 44, 12, 88);
      for (const lado of [60, 200]) for (const f of [-22, 22]) { g.fillStyle(0xe2d6b4).fillRoundedRect(lado - 8, y + f - 14, 116, 28, 6); for (let c = 0; c < 5; c++) g.fillStyle(0x5a5444).fillRect(lado + c * 25 - 5, y + f - 5, 10, 10); }
    } else if (d === "led") ledReal(g, x, y, "rojo", { k: 4, anodoDerecha: true });
    else if (d === "resistencia") { pilaReal(g, 70, y, 1.3); resistenciaReal(g, x, y - 20, bandas(470), 3); ledReal(g, 290, y - 6, "rojo", { k: 3 }); cable(70, y - 40, 70, y - 56, x - 70, y - 56, x - 70, y - 20); }
    else if (d === "multimetro") {
      pilaReal(g, 86, y, 1.4); resistenciaReal(g, x + 14, y - 34, bandas(470), 2.6); ledReal(g, 296, y - 10, "rojo", { k: 3 });
      g.fillStyle(0xd9a21b).fillRoundedRect(x - 46, y + 20, 120, 58, 8).fillStyle(0x203024).fillRect(x - 34, y + 28, 96, 24);
    } else {
      g.fillStyle(PALETA.pizarra).fillRoundedRect(20, y - 62, 320, 124, 8);
      const { hilos, piezas, nudos } = esquemaCerrado(d);
      for (const [a, b, c, e] of hilos) g.lineStyle(3, CLARO).lineBetween(a, y + b, c, y + e);
      for (const [px, py] of nudos) g.fillStyle(CLARO).fillCircle(px, y + py, 4);
      for (const [s, px, py] of piezas) simbolo(g, px, y + py, s);
    }
  }
}
