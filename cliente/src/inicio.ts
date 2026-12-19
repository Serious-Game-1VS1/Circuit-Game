/**
 * Menú de inicio «Hangar de reparación» (escena Entrar): fondo con scroll lento, título, la mejor nave del
 * jugador sobre la bahía, placa de perfil y acciones (duelo, aprender, logros). Solo dibuja: la entrada y la
 * práctica llaman a `net` como siempre. Textos de perfil en perfil.ts (bienvenida, NOMBRE_MECANICA).
 */
import { confirmarConEnter } from "./teclado";
import { abrirTest } from "./testPantalla";
import { abrirAjusteReloj } from "./ajusteReloj";
import { relojDeAprender } from "./accesibilidad";
import { VERSION, actualizarSiHayNueva } from "./version";
import { PALETA, CSS } from "./paleta";
import * as Phaser from "phaser";
import { MECANICAS, type Mecanica } from "../../spike/src/engine/ejercicios";
import { abrirClase, CLAVE_CLASE, claseAbierta, comoAbrir, enLinea, modoDe as modoGuardado, modoLinea, modoRed, MODOS_DE, modosAbiertos, NOMBRE_MODO, type Modo } from "./modos";
import { elegirSalaRapida, salaDeUrl, salasAbiertas, sanearCodigo, type Net, type SalaInfo } from "./net";
import { zonaToque, ALIAS, ALTO_CODIGO, ANCHO, anchoDe, CELDA, centroX, centroY, esCompacto, FLECHA, GEOM, girar, LADO, MAS, MINI, paginar, PAG, SEP_MIN, tarjetaSala, VOLVER, X0, type Franja } from "./menuTactil";
import type { DificultadBot } from "./contraBot";
import { anim, letras, marco } from "./arte";
import { alternarSilencio, desbloquear, silenciado, sonar, pintarAltavoz } from "./audio";
import { aliasDeAlumno, bienvenida, cargarPerfil, DESC_MECANICA, guardarPerfil, INSIGNIAS, naveElegida, naveRival, NAVES, navesDesbloqueadas, NOMBRE_MECANICA, preferenciasSolo, progresoRango, recordarAlias, ultimoAlias } from "./perfil";
import { avisoLeido, validarEntrada, type Pantalla } from "./pantalla";
import { codigoSesion, validAlias } from "../../spike/src/protocol";
import { claseDeUrl, guardarMiClase, jugarSinClase, miClase, obtenerClase, salirDeClase, sinClase, type InfoClase, type MiClase } from "./clase";
import { cargarInforme, LECCIONES } from "./lab";
import { tablaColores } from "./ui";
import { lanzarIntro } from "./intro";
import { chasis } from "./podio";
import { filasNaves } from "./logros";
import { crearChispa, mensajesMenu, type Mensaje } from "./chispa";
import { panelLogros } from "./recompensas";

const W = 360, D = 1900; // el panel de recompensas/logros va a 2200: queda encima
const AMBAR = PALETA.ambar, CIAN = PALETA.cian, GRIS = PALETA.niebla, ROJO = PALETA.coral, VERDE = PALETA.salvia, OCRE = 0x4a3a14;
const CAMPO = `width:100%;box-sizing:border-box;height:100%;font:700 22px "Courier New",monospace;letter-spacing:2px;color:${CSS.marfil};background:${CSS.noche};border:2px solid ${CSS.niebla};border-radius:8px;padding:0 10px;outline:none`;

/** Aviso de privacidad (S-02, LOPDP de Ecuador). Páginas cortas para que quepan en 360x640 sin scroll. */
export const TEXTO_PRIVACIDAD = [
  "1/6 FINALIDAD\n\nCircuitSync es un juego educativo y se usa para evaluar la tesis que lo desarrolla (UDLA).\n\nSin clase solo se envían los duelos en línea. Con el código de clase de tu docente se envían además tus partidas en solitario contra el bot. Práctica y tutoriales no se envían.\n\nÚnica excepción: al usar un código de clase (escrito o por enlace), se envía solo ese código para saber si existe y cargar la lista de nombres. Esa consulta no guarda datos tuyos.\n\nNo pedimos contraseñas, correo ni datos de pago.",
  "2/6 SIN CLASE\n\nEn solitario no se envía nada. En un duelo en línea se guardan tu alias (apodo de hasta 12 caracteres) y tus resultados: sala, fecha, pods, errores, piezas elegidas y tiempos.\n\nUsa un alias o apodo, no tu nombre real.",
  "3/6 CON CLASE\n\nSi entras con el código que te dio tu docente, además de los duelos se envían tus partidas en solitario contra el bot (nombre o alias, resultado, tiempos y errores) y se guardan ese código, el nombre corto que elijas de la lista (por ejemplo, «Ana P.») y su identificador. Tu docente puede ver tu avance.\n\nSi eliges «No estoy en la lista», entras con un alias libre y no se guarda ningún nombre de la lista.",
  "4/6 BASE LEGAL Y TERCEROS\n\nBase legal: tu consentimiento, conforme a la Ley Orgánica de Protección de Datos Personales del Ecuador. Al jugar lo aceptas; si eres menor de edad, necesitas la autorización de tu institución o representante.\n\nPhoton (Exit Games), un tercero, procesa el tráfico de conexión de la partida. El servidor del juego está en Microsoft Azure (EE. UU.) y los resultados se guardan en Supabase, una base de datos de un tercero, fuera del Ecuador. La consulta del código de clase también va a Supabase, que ve la IP de tu conexión como cualquier servidor. No usamos tus datos para publicidad ni los vendemos.",
  "5/6 CONSERVACIÓN\n\nTu progreso, insignias, volumen y respuestas del test de aprendizaje se guardan solo en tu navegador; se borran al limpiar los datos del sitio.\n\nLos resultados se conservan como máximo 12 meses. En el servidor del juego se borran solos; en Supabase los borra el responsable al vencer el plazo. Antes, si lo pides por correo.",
  "6/6 TUS DERECHOS\n\nResponsable: Ricardo Quintana (UDLA).\n\nTienes derecho de acceso, rectificación, eliminación y oposición sobre tus datos. Para ejercerlos escribe a ricardo.quintana.maldonado@udla.edu.ec indicando tu alias o tu nombre de la lista.",
];

/** «VOLVER A JUGAR» del podio en línea sin revancha: el menú se abre directamente en MULTIJUGADOR. */
export const volverAJugar = { multi: false };

export function menu(s: Phaser.Scene, net: Net) {
  const reducido = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const t0 = Date.now(); // el toque de «TOCA PARA EMPEZAR» de la intro llega aquí: se ignora el primer instante
  const sono = (fn: () => void) => () => { if (Date.now() - t0 < 450) return; desbloquear(); sonar("clic"); fn(); };
  // Menú compacto (propuestas/BOCETO-REPARACION-MENU-PANTALLA-BAJA.html): si FIT escala bajo 0,85 (p. ej. 375×553 con zona segura: k 0,738),
  // 52 de diseño ya no dan 44 px reales. Entonces: botones de 60 o más, logo sin eslogan, nave sin riel y perfil en 2 líneas. Con k ≥ 0,85 nada cambia.
  const kReal = () => s.scale.displaySize.height / 640, C = esCompacto(kReal());
  const cn = <T,>(normal: T, compacto: T) => (C ? compacto : normal);
  // La pantalla cambió de tamaño (giro, barra del navegador) y cruza el umbral: el menú se rehace, solo si no hay un panel abierto (no se pierde lo escrito).
  const alCambiar = () => { if (s.scene.isActive() && !abierto && esCompacto(kReal()) !== C) s.scene.restart(); };
  s.scale.on("resize", alCambiar);
  s.events.once("shutdown", () => s.scale.off("resize", alCambiar));

  // --- Fondo: cielo y capa lejana de 360x800 recortadas al lienzo de 640; la lejana avanza despacio ---
  // 20-nov: cielo con degradado continuo (el PNG escalonaba en franjas y traía un sol grande): sin sol, colores más suaves.
  if (!s.textures.exists("cielo_suave")) {
    const t = s.textures.createCanvas("cielo_suave", 4, 640)!, c = t.getContext(), g = c.createLinearGradient(0, 0, 0, 640);
    for (const [f, col] of [[0, "#2a1b4a"], [0.2, "#4a2f66"], [0.34, "#a24b68"], [0.46, "#d9805e"], [0.6, "#e58f58"], [1, "#df8d58"]] as const) g.addColorStop(f, col);
    c.fillStyle = g; c.fillRect(0, 0, 4, 640); t.refresh();
  }
  s.add.image(0, 0, "cielo_suave").setOrigin(0).setDisplaySize(360, 640);
  // Estrellas en movimiento (boceto gráfico 17-dic, M3): capas a 3 velocidades en lo alto del cielo, tras las montañas; las grandes titilan en dos tandas.
  // Texturas por código (180×110 a escala 2, se repiten cada 180), se apagan hacia el atardecer; son 4 TileSprite con un tween: sin trabajo por fotograma. Quietas con movimiento reducido.
  const tEstrellas: Phaser.Tweens.Tween[] = [];
  ([[40, 1, 0x8f86b8, 240000], [24, 1, PALETA.niebla, 120000], [5, 2, PALETA.marfil, 60000], [5, 2, PALETA.marfil, 60000]] as const).forEach(([n, tam, color, ms], k) => {
    const clave = `estrellas_${k}`;
    if (!s.textures.exists(clave)) {
      const t = s.textures.createCanvas(clave, 180, 110)!, c = t.getContext();
      c.fillStyle = `#${color.toString(16).padStart(6, "0")}`;
      for (let i = 0; i < n; i++) { const y = (i * 61 * (k + 2) + 7 + k * 23) % 108; c.globalAlpha = 1 - y / 135; c.fillRect((i * 97 * (k + 2) + 13 + k * 41) % 178, y, tam, tam); }
      t.refresh(); t.setFilter(Phaser.Textures.FilterMode.NEAREST);
    }
    const capa = s.add.tileSprite(0, 0, 180, 110, clave).setOrigin(0).setScale(2);
    if (reducido) return;
    tEstrellas.push(s.tweens.add({ targets: capa, tilePositionX: 180, duration: ms, repeat: -1 }));
    if (k > 1) tEstrellas.push(s.tweens.add({ targets: capa, alpha: 0.35, duration: 700, delay: (k - 2) * 700, yoyo: true, repeat: -1, ease: "Stepped", easeParams: [2] }));
  });
  const lejana = s.add.tileSprite(0, 24, 90, 200, "capa_lejana_movil").setOrigin(0).setScale(4).setAlpha(0.8); // más abajo y más tenue (20-nov)
  if (!reducido) s.tweens.add({ targets: lejana, tilePositionX: 180, duration: 90000, repeat: -1 }); // 180 px de textura = un período

  // Silencio: 32x32 visibles, zona táctil 44x44.
  const SX = cn(W - 50, 322), SY = cn(26, 34), MX = cn(MAS.x, 258), ICONO = cn(zonaToque(44), 60); // compacto: zonas de 60 (228-288 y 292-352), bajan a 34 para caber enteras; por encima de la placa del título: a 46 la zona táctil tapaba el LED
  // Bajo los paneles (D-): encima de ellos parecía el botón de cerrar.
  s.add.rectangle(SX, SY, 32, 32, PALETA.pizarra).setStrokeStyle(1, PALETA.niebla).setDepth(D - 3);
  const iconoSil = s.add.graphics().setDepth(D - 2);
  pintarAltavoz(iconoSil, SX, SY);
  s.add.zone(SX, SY, ICONO, ICONO).setDepth(D - 1).setInteractive({ useHandCursor: true }).on("pointerdown", () => { desbloquear(); alternarSilencio(); pintarAltavoz(iconoSil, SX, SY); });

  // --- Título y eslogan ---
  s.add.rectangle(W / 2, cn(84, 93), 344, cn(78, 50), PALETA.noche, 0.72).setStrokeStyle(2, PALETA.pizarra); // placa oscura: el ámbar y el cian se leen sobre cualquier cielo
  const titulo = letras(s, W / 2, cn(58, 78), "CIRCUITSYNC", 4, AMBAR).setOrigin(0.5, 0);
  const led = s.add.image(W / 2 + titulo.width / 2 + 16, cn(74, 94), "led_rojo_encendido").setScale(2);
  const cabecera = s.add.container(0, 0, [titulo, led]);
  if (!reducido) {
    cabecera.setAlpha(0).y = -60;
    s.tweens.add({ targets: cabecera, y: 0, alpha: 1, duration: 400, ease: "Back.Out" });
    let on = true;
    s.time.addEvent({ delay: 600, loop: true, callback: () => led.setTexture((on = !on) ? "led_rojo_encendido" : "led_rojo_tenue") });
  }
  if (!C) letras(s, W / 2, 100, "Repara el pod. Entiende el circuito.", 2, CIAN).setOrigin(0.5, 0);

  // --- Nave sobre la bahía ---
  const NY = cn(236, 252); // 17-dic: 22 px más abajo (queda 7 px sobre el riel); a 214 la franja «UNIRSE A CLASE» (125-155) tapaba la cabina
  if (!C) anim(s, W / 2, 218, "bahia", 4);
  const nave = s.add.sprite(0, 0, "pod1_cometa_reparado_0").setOrigin(0.5, 1).setScale(2);
  const humo = anim(s, -64, -62, "humo", 3);
  const llama = anim(s, -70, -30, "llama_turbo_cian", 2); // pegada a las toberas (a -92 flotaba suelta)
  const flota = s.add.container(W / 2, NY, [llama, nave, humo]);
  if (reducido) { humo.stop(); llama.stop(); }
  else s.tweens.add({ targets: flota, y: NY - 6, duration: 1300, yoyo: true, repeat: -1, ease: "Sine.InOut" }); // ±3 px

  const placaBien = s.add.rectangle(W / 2, cn(288, 268), 10, 10, PALETA.noche, 0.85).setOrigin(0.5, 0); // sobre las rayas no se leía
  const bien = letras(s, W / 2, cn(290, 270), "", 2, PALETA.marfil).setOrigin(0.5, 0).setMaxWidth(328).setCenterAlign();

  // --- Placa de perfil (toca para abrir Logros) ---
  // rejilla de 8 px: placa 328-440, JUGAR 448-504, secundarios 512-560, notificación de Chispa 568-620. Compacto: placa 312-398 (insignias y modos en una línea), JUGAR 406-486, secundarios 494-564.
  const PY = cn(384, 355), PH = cn(112, 86), yp = (y: number) => y - cn(0, 19);
  marco(s, W / 2, PY, "panel_oscuro", 328, PH, 2);
  const rango = letras(s, 34, yp(341), "", 2, PALETA.marfil);
  const xp = letras(s, 326, yp(341), "", 2, GRIS).setOrigin(1, 0);
  s.add.rectangle(34, yp(368), 292, 10, PALETA.pizarra).setOrigin(0, 0.5);
  const barra = s.add.rectangle(34, yp(368), 292, 10, CIAN).setOrigin(0, 0.5);
  s.add.image(45, cn(392, 375), "icono_estrella").setScale(2);
  const insignias = letras(s, 62, cn(384, 367), "", 2, PALETA.marfil);
  const iconoN2 = s.add.image(cn(45, 181), cn(418, 375), "icono_pasa").setScale(2);
  const nivel2 = letras(s, cn(62, 198), cn(410, 367), "", 2, GRIS);
  s.add.zone(W / 2, PY, 328, PH).setInteractive({ useHandCursor: true }).on("pointerdown", sono(() => panelLogros(s, refrescar())));

  // --- Botones ---
  const boton = (x: number, y: number, w: number, h: number, t: string, primario: boolean, fn: () => void, k = 3, color = primario ? PALETA.noche : PALETA.marfil) => {
    const m = marco(s, x, y, primario ? "boton_primario" : "boton_secundario", w, h, 4);
    const l = letras(s, x, y, t, k, color).setOrigin(0.5);
    const z = s.add.zone(x, y, w, zonaToque(h)).setInteractive({ useHandCursor: true }).on("pointerdown", sono(fn)); // zona táctil 52: con 553 px de alto FIT escala ~0,86 y quedan ~45 px reales
    return Object.assign([m, l, z], { m, l, z }); // arreglo para `contenedor.add` y acceso por nombre para repintar
  };
  boton(W / 2, cn(476, 446), 328, cn(56, 80), "JUGAR", true, () => abrir(modos));
  boton(W / 2 - 84, cn(536, 529), 160, cn(48, 70), "APRENDER", false, () => abrir(aprender));
  boton(W / 2 + 84, cn(536, 529), 160, cn(48, 70), "LOGROS", false, () => panelLogros(s, refrescar()));
  // Privacidad (S-02) e Intro: un solo «⋯» junto al altavoz abre un mini panel con las dos filas. Abajo no cabían (el bocadillo de Chispa
  // ocupa 568-620). Los tres puntos se dibujan: la fuente pixel no trae «⋯». Todo va bajo D: con un panel de JUGAR abierto (fondo a D) no se cuela.
  const mini = s.add.container(0, 0).setDepth(D - 0.4).setVisible(false);
  const cerrarMini = () => mini.setVisible(false);
  s.add.rectangle(MX, SY, 32, 32, PALETA.pizarra).setStrokeStyle(1, PALETA.niebla).setDepth(D - 3);
  s.add.graphics().setDepth(D - 2).fillStyle(PALETA.marfil).fillRect(MX - 10, SY - 2, 4, 4).fillRect(MX - 2, SY - 2, 4, 4).fillRect(MX + 6, SY - 2, 4, 4);
  s.add.zone(MX, SY, ICONO, ICONO).setDepth(D - 1).setInteractive({ useHandCursor: true }).on("pointerdown", sono(() => mini.setVisible(!mini.visible)));
  // Tocar fuera (o el propio ⋯: queda bajo este bloqueo) solo lo cierra.
  mini.add(s.add.rectangle(W / 2, 320, W, 640, 0x000000, 0).setInteractive().on("pointerdown", cerrarMini));
  mini.add(marco(s, MINI.x + MINI.w / 2, centroY(MINI.fondo), "panel_oscuro", MINI.w + 16, MINI.fondo.h, 2));
  mini.add(s.add.zone(MINI.x + MINI.w / 2, centroY(MINI.fondo), MINI.w + 16, MINI.fondo.h).setInteractive()); // tocar el marco no cierra
  // Intro: se vuelve a ver sin recargar (lanzarIntro); al acabar vuelve a este menú.
  mini.add(boton(MINI.x + MINI.w / 2, centroY(MINI.filas[0]), MINI.w, MINI.filas[0].h, "PRIVACIDAD", false, () => { cerrarMini(); abrir(privacidad); }, 2.5));
  mini.add(boton(MINI.x + MINI.w / 2, centroY(MINI.filas[1]), MINI.w, MINI.filas[1].h, "INTRO", false, () => lanzarIntro(s), 2.5));
  const aviso = letras(s, W / 2, 568, "", 2, ROJO).setOrigin(0.5, 0).setMaxWidth(328).setCenterAlign().setDepth(D + 200);
  const placaAviso = s.add.rectangle(W / 2, 568, 10, 10, PALETA.noche, 0.96).setOrigin(0.5, 0).setStrokeStyle(2, ROJO).setDepth(D + 199).setVisible(false); // placa oscura: en rojo sobre el fondo apenas se leía

  // --- Chispa: esquina inferior; su bocadillo rota (tiempo real) entre el consejo del día y la felicitación ---
  const chispa = crearChispa(s, 24, 632, 2, "normal", { ancho: 292, sinCuerpo: true }); // 292: casi todo consejo cabe en 2 líneas (con 3 el bocadillo pisaba APRENDER y LOGROS)
  let msgs: Mensaje[] = [], mi = 0, clave = "";
  const hablar = () => { const m = msgs[mi % msgs.length]; if (!m) return; chispa.poner(m.expr); chispa.decir(m.texto); if (m.expr === "feliz") chispa.animar(); };
  const rota = window.setInterval(() => { if (!chispa.cont.active) return; mi++; hablar(); }, 6000);
  s.events.once("shutdown", () => { clearInterval(rota); chispa.destruir(); });

  // --- Paneles emergentes (se crean ocultos; los campos HTML se esconden con ellos) ---
  const panel = (y: number, h: number, t: string) => {
    const c = s.add.container(0, 0).setDepth(D).setVisible(false);
    c.add(s.add.rectangle(W / 2, 320, W, 640, PALETA.noche, 0.88).setInteractive()); // tapa y bloquea lo de abajo
    c.add(marco(s, W / 2, y + h / 2, "panel_oscuro", 328, h, 2));
    c.add(letras(s, W / 2, y + 16, t, 3, AMBAR).setOrigin(0.5, 0));
    return c;
  };
  const etiqueta = (c: Phaser.GameObjects.Container, x: number, y: number, t: string) => c.add(letras(s, x, y, t, 2, GRIS));
  let abierto: Phaser.GameObjects.Container | null = null;
  let montado = false;
  let pCodClase: Phaser.GameObjects.Container | null = null, pAlias: Phaser.GameObjects.Container | null = null; // pasos de la clase que muestran un campo HTML
  // Versión a la vista y recarga sola si el sitio publicó otra (solo aquí, en el menú y sin paneles abiertos).
  letras(s, 6, 6, `v ${VERSION}`, 1, PALETA.marfil).setAlpha(0.7);
  const comprobar = () => { if (!document.hidden) void actualizarSiHayNueva(() => s.scene.isActive() && !abierto); };
  comprobar();
  document.addEventListener("visibilitychange", comprobar);
  s.events.once("shutdown", () => document.removeEventListener("visibilitychange", comprobar));
  const abrir = (c: Phaser.GameObjects.Container | null) => {
    const antes = abierto;
    for (const t of tEstrellas) if (c) t.pause(); else t.resume(); // con un panel encima el cielo no se mueve
    abierto?.setVisible(false);
    if (abierto === pSalas && c !== pSalas) { consulta++; net.dejarDeListar(); } // fuera de ELEGIR SALA no queda conexión de lobby abierta
    abierto = c;
    c?.setVisible(true);
    if (visto && c !== solo && c !== elegir) { visto = null; pintarBot(); } // el modo cerrado «de paso» no sale de SOLITARIO
    const juego = !!c && PANELES_JUEGO.includes(c); // el alias fijo arriba se ve en todos los paneles de JUGAR; el código de sala solo en TENGO UN CÓDIGO
    aliasDom.setVisible(juego || (!!c && c === pAlias)); codigoDom.setVisible(c === pCodigo); claseDom.setVisible(!!c && c === pCodClase);
    aviso.setY((c && AVISO_Y.get(c)) || 568); // 568: entre los botones (hasta 565) y el bocadillo de Chispa (desde ~586)
    if (c === pSalas) void consultar();
    if (!juego || c !== antes) aviso.setText(""); // el error de JUGAR no sigue visible en otros paneles
    if (placaAviso.visible) placaAviso.setVisible(!!aviso.text).setPosition(W / 2, aviso.y - 4); // la placa sigue al texto o se va con él
    if (!c) chispa.cont.setVisible(!aviso.text);
    if (net.estado.aviso && avisoLeido(montado, antes, c)) net.limpiarAviso();
  };

  // Duelo: código de sala + alias. Los campos HTML son uno por entrada, sobre el canvas.
  // Posiciones en menuTactil.ts (boceto C): el alias va fijo arriba en los paneles de JUGAR; el código de sala solo sale en TENGO UN CÓDIGO.
  // El código de clase tiene su propio paso (más abajo, «Clase del docente»): aquí se confundía con el de sala.
  const campoDom = (y: number, nombre: string, extra: string, h: number) => {
    const d = s.add.dom(W / 2, y).createFromHTML(`<div style="width:${ANCHO}px;height:${h}px"><input name="${nombre}" autocomplete="off" ${extra} style="${CAMPO}"></div>`).setVisible(false);
    const i = d.node.querySelector("input")!; // sin onfocus/onblur en línea: la CSP (script-src 'self') los bloquea
    i.addEventListener("focus", () => { i.style.borderColor = CSS.ambar; });
    i.addEventListener("blur", () => { i.style.borderColor = CSS.niebla; });
    return d;
  };
  const SIN_CORREGIR = `autocorrect="off" spellcheck="false"`; // el teclado no propone ni «corrige» el alias o los códigos
  const aliasDom = campoDom(centroY(ALIAS), "alias", `maxlength="12" placeholder="Tu alias" aria-label="Alias" enterkeyhint="done" autocapitalize="words" ${SIN_CORREGIR}`, ALIAS.h);
  const codigoDom = campoDom(centroY(GEOM.codigo.sala), "codigo", `maxlength="6" placeholder="ABC123" aria-label="Código de sala" enterkeyhint="go" autocapitalize="characters" inputmode="text" ${SIN_CORREGIR}`, ALTO_CODIGO);
  const claseDom = campoDom(centroY(GEOM.codigo.sala), "clase", `maxlength="12" placeholder="De tu docente" aria-label="Código de clase" enterkeyhint="go" autocapitalize="characters" ${SIN_CORREGIR}`, ALTO_CODIGO);
  const campo = (d: Phaser.GameObjects.DOMElement) => d.node.querySelector("input")!;
  const codigoIn = campo(codigoDom), aliasIn = campo(aliasDom);
  codigoIn.style.cssText = CAMPO + ";text-transform:uppercase"; // un solo atributo style: el del HTML de arriba se ignoraría
  aliasIn.style.cssText = CAMPO;
  aliasIn.value = net.estado.alias || ultimoAlias(); // «Volver a jugar» y la sesión anterior conservan el alias
  const alias = () => aliasIn.value.trim();
  const claseIn = campo(claseDom);
  claseIn.style.cssText = CAMPO + ";text-transform:uppercase";

  // JUGAR: alias + elegir modo. Multijugador = menú de 4 botones y un subpanel por tarea; solitario = todo en una pantalla (boceto A).
  const modos = panel(8, 320, "JUGAR");
  const solo = panel(8, 624, "SOLITARIO");
  const multi = panel(8, 624, "MULTIJUGADOR");
  const pSalas = panel(8, 624, "ELEGIR SALA"), pCodigo = panel(8, 624, "TENGO UN CÓDIGO"), pCrear = panel(8, 624, "CREAR SALA");
  const PANELES_JUEGO = [modos, solo, multi, pSalas, pCodigo, pCrear];
  const AVISO_Y = new Map([[modos, 338], [multi, 528], [pSalas, 532], [pCodigo, 286], [pCrear, 442], [solo, 362]]); // en SOLITARIO comparte hueco con la línea del modo (la placa del aviso la tapa)
  type Cont = Phaser.GameObjects.Container;
  /** Chevron «›» (dir 1) o «‹» (-1) dibujado: la fuente pixel no trae esos glifos. */
  const flecha = (cx: number, cy: number, dir: 1 | -1, color: number) => s.add.graphics().lineStyle(4, color).beginPath().moveTo(cx - 4 * dir, cy - 8).lineTo(cx + 4 * dir, cy).lineTo(cx - 4 * dir, cy + 8).strokePath();
  /** Fila táctil de 296 px: título (tamaño 3) y subtítulo (2, parte en líneas) a la izquierda; chevron a la derecha. */
  const tarjeta = (c: Cont, fr: Franja, titulo: string, sub: string, fn: () => void, o: { pri?: boolean } = {}) => {
    const cy = centroY(fr), acento = o.pri ? PALETA.noche : CIAN;
    const m = marco(s, W / 2, cy, o.pri ? "boton_primario" : "boton_secundario", ANCHO, fr.h, 4);
    const t = letras(s, X0 + 14, cy, titulo, 3, o.pri ? PALETA.noche : PALETA.marfil);
    const sb = letras(s, X0 + 14, cy, sub, 2, o.pri ? OCRE : GRIS).setMaxWidth(ANCHO - 14 - 36);
    const fl = flecha(X0 + ANCHO - 20, cy, 1, acento);
    const z = s.add.zone(W / 2, cy, ANCHO, fr.h).setInteractive({ useHandCursor: true }).on("pointerdown", sono(fn));
    c.add([m, t, sb, fl, z]);
    const poner = (ti: string, su: string) => { t.setText(ti); sb.setText(su); const alto = 24 + (su ? 4 + sb.height : 0); t.setY(cy - alto / 2); sb.setY(cy - alto / 2 + 28); };
    poner(titulo, sub);
    const ver = (b: boolean) => { for (const p of [m, t, sb, fl]) p.setVisible(b); z.input!.enabled = b; };
    return { poner, ver };
  };
  /** Celda de una fila de dos (pods y modos de CREAR SALA). */
  const celda = (c: Cont, fr: Franja, col: 0 | 1, t: string, fn: () => void) => {
    const b = boton(X0 + col * (CELDA + SEP_MIN) + CELDA / 2, centroY(fr), CELDA, fr.h, t, false, fn, 2.5);
    c.add(b);
    return { marcar: (sel: boolean, cerrada = false) => { b.m.setTexture(sel ? "boton_primario" : "boton_secundario"); b.l.setTint(sel ? PALETA.noche : cerrada ? GRIS : PALETA.marfil); } };
  };
  const volver = (c: Cont, a: Cont) => c.add(boton(W / 2, centroY(VOLVER), ANCHO, VOLVER.h, "VOLVER", false, () => abrir(a), 2.5));
  const G = GEOM;
  etiqueta(pCodigo, X0, G.codigo.sala.y - 22, "CÓDIGO DE SALA (6 LETRAS)");
  modos.add(boton(W / 2, centroY(G.modos.solo), ANCHO, G.modos.solo.h, "JUGAR EN SOLITARIO", true, () => abrir(solo), 2.5));
  modos.add(boton(W / 2, centroY(G.modos.multi), ANCHO, G.modos.multi.h, "JUGAR MULTIJUGADOR", true, () => abrir(multi), 2.5));
  modos.add(boton(W / 2, centroY(G.modos.cancelar), ANCHO, G.modos.cancelar.h, "CANCELAR", false, () => abrir(null), 2.5));
  // Código o alias inválidos: el aviso sale ya (net.entrar solo lo pone), sin pasar por elegir nave.
  const entrar = () => {
    const cod = sanearCodigo(codigoIn.value);
    if (cod === CLAVE_CLASE) { abrirClase(); codigoIn.value = ""; refrescar(); pintarSalas(); return void aviso.setText("Clave de clase: todos los modos abiertos en este dispositivo.").setTint(VERDE); }
    const sala = salas.find((x) => x.codigo === cod), no = sala && cerrado(sala.mecanica, modoGuardado(sala.modo));
    if (no) return void aviso.setText(`Esa sala es ${nombrePod(sala.mecanica, modoGuardado(sala.modo))}. ${no}.`).setTint(ROJO);
    entrarYa();
  };
  const entrarYa = () => validarEntrada(codigoIn.value, aliasIn.value) ? void net.entrar(codigoIn.value, aliasIn.value) : conNave(() => { if (alias()) recordarAlias(alias()); void net.entrar(codigoIn.value, aliasIn.value); });
  pCodigo.add(boton(W / 2, centroY(G.codigo.entrar), ANCHO, G.codigo.entrar.h, "ENTRAR", true, entrar, 3));
  volver(pCodigo, multi);
  // Enter/«Listo» cierra el teclado y deja el alias guardado en los paneles; solo en TENGO UN CÓDIGO y con código escrito además entra (como antes).
  for (const i of [codigoIn, aliasIn]) i.addEventListener("keydown", (e) => confirmarConEnter(e, i, () => {
    if (abierto && abierto === pAlias) return seguirAlias?.(); // paso «TU ALIAS» de la clase
    if (alias()) recordarAlias(alias());
    if (abierto === pCodigo && (i === codigoIn || codigoIn.value.trim())) entrar();
  }));
  claseIn.addEventListener("keydown", (e) => confirmarConEnter(e, claseIn, () => void validar(claseIn.value)));
  aliasIn.addEventListener("input", () => { if (alias()) recordarAlias(alias()); refrescar(); }); // se guarda al teclear: si el menú se recrea (volver, recarga) el alias no se pierde

  // Partida rápida: entra sola a la sala «esperando» más llena; si se llenó o falló, una segunda consulta y luego el error de siempre.
  let ocupado = false;
  // Perfil del alias escrito (o «Aprendiz», la clave de siempre del perfil sin alias): rango, XP, insignias y modos abiertos.
  let almacen: Storage | null = null;
  try { almacen = localStorage; } catch { /* sin disco */ }
  const quien = () => alias() || "Aprendiz";
  let pf = cargarPerfil(quien());
  // Filtro de pod (mecánica y modo) de la lista de salas: null = todos. Arranca en el pod elegido (por defecto compuerta).
  let filtro: [Mecanica, Modo] | null = ["compuerta", "novato"]; // no null aquí: `mec` se declara más abajo
  // Modo por mecánica (modos.ts): uno solo para jugar solo, practicar, filtrar salas, partida rápida y crear sala; se recuerda por mecánica.
  const claveModo = (m: Mecanica) => (m === "placa" ? "circuitsync.modoPlaca" : `circuitsync.modo.${m}`); // la placa conserva la clave de antes ("aprendiz" = Novato)
  const abiertosDe = (m: Mecanica) => modosAbiertos(pf.modos, m, claseAbierta(almacen));
  /** Por qué no se puede jugar ese modo (cerrado), o null. */
  const cerrado = (m: Mecanica, x: Modo) => (abiertosDe(m).includes(x) ? null : comoAbrir(m, x));
  /** El modo elegido si está abierto; si no, el primero. */
  const modoDe = (m: Mecanica): Modo => { let g: Modo = "novato"; try { g = modoGuardado(almacen?.getItem(claveModo(m))); } catch { /* sin disco */ } return abiertosDe(m).includes(g) ? g : MODOS_DE[m][0]!; };
  const nombrePod = (m: Mecanica, x: Modo = modoDe(m), corto = false) => (MODOS_DE[m].length < 2 ? NOMBRE_MECANICA[m] : `${NOMBRE_MECANICA[m]} ${corto ? `${NOMBRE_MODO[x].slice(0, 3)}.` : NOMBRE_MODO[x]}`);
  const descPod = (m: Mecanica, x: Modo = modoDe(m)) => (m === "placa" && x === "experto" ? "Placa libre, sin guía: calcula tú" : x === "maestro" ? (m === "placa" ? "Averías y encargos: mide y diseña" : "4 entradas, averías y enclavamiento") : x === "tecnico" ? (m === "compuerta" ? "Tabla de verdad, paro y relé" : m === "placa" ? "Sin pasos: lee las fichas y calcula" : "Datos reales que cambian: calcula tú") : DESC_MECANICA[m]);
  const ponerModo = (m: Mecanica, v: Modo) => { try { localStorage.setItem(claveModo(m), v); } catch { /* sin disco */ } };
  /** Selectores «POD (toca)»: cada mecánica con cada modo que existe. */
  const PODS: [Mecanica, Modo][] = MECANICAS.flatMap((m) => MODOS_DE[m].map((x): [Mecanica, Modo] => [m, x]));
  /** Filtro y sala en línea: solo los pods que existen en línea (Técnico no: modos.ts enLinea); si el modo elegido no está, su Novato. */
  const filtroDe = (m: Mecanica, x: Modo): [Mecanica, Modo] => [m, enLinea(m, x) ? x : "novato"];
  const FILTROS: ([Mecanica, Modo] | null)[] = [null, ...PODS.filter(([m, x]) => enLinea(m, x))];
  /** Pod y modo de «Partida rápida» y «Crear sala»: los elegidos (los mismos de jugar solo; el filtro de ELEGIR SALA solo filtra la lista). */
  const podSala = (): [Mecanica, Modo] => filtroDe(mec, modoDe(mec));
  const rapida = async () => {
    if (ocupado) return;
    if (!alias()) { aviso.setText("Escribe tu alias para entrar"); aliasIn.focus(); return; }
    const [pod, x] = podSala();
    ocupado = true; recordarAlias(alias()); aviso.setText("");
    try {
      for (let intento = 0; intento < 2; intento++) {
        const r = await net.listarSalas(8000);
        if (r.motivo) { aviso.setText(r.motivo); return; }
        const sala = elegirSalaRapida(r.salas, pod, modoLinea(pod, x));
        if (!sala) { aviso.setText((await net.crearSala(pod, aliasIn.value, modoLinea(pod, x))) ?? ""); return; } // nadie esperando: crea la suya
        await net.entrar(sala.codigo, aliasIn.value);
        if (net.codigo === sala.codigo) return; // entró; si falló, entrar() ya dejó el aviso legible
      }
    } finally { ocupado = false; }
  };
  const crear = async () => {
    if (ocupado) return;
    if (!alias()) { aviso.setText("Escribe tu alias para entrar"); aliasIn.focus(); return; }
    const [pod, x] = podSala();
    ocupado = true; recordarAlias(alias()); aviso.setText("");
    try { aviso.setText((await net.crearSala(pod, aliasIn.value, modoLinea(pod, x))) ?? ""); } finally { ocupado = false; }
  };
  /** Antes de elegir nave: un modo cerrado no busca ni crea sala, y dice cómo abrirlo. */
  const siAbierto = (fn: () => void) => () => { const [pod, x] = podSala(), no = cerrado(pod, x); if (no) aviso.setText(`${no}.`).setTint(ROJO); else conNave(fn); };
  // Menú de MULTIJUGADOR: cuatro botones grandes y un subpanel por tarea.
  const rapidaT = tarjeta(multi, G.multi.rapida, "PARTIDA RÁPIDA", "", siAbierto(() => void rapida()), { pri: true });
  tarjeta(multi, G.multi.sala, "ELEGIR SALA", "Mira las salas abiertas", () => abrir(pSalas));
  tarjeta(multi, G.multi.codigo, "TENGO UN CÓDIGO", "Código de sala de 6 letras", () => abrir(pCodigo));
  tarjeta(multi, G.multi.crear, "CREAR SALA", "Elige pod y espera a tu rival", () => abrir(pCrear));
  // Clase del docente desde aquí (opcional: las salas siguen abiertas a todos); el texto lo pone pintarFranja y al terminar se vuelve aquí.
  const claseT = tarjeta(multi, G.multi.clase, "UNIRSE A CLASE", "", () => { alCerrar = volverMulti; if (miClase()) verMiClase(); else pedirCodigo(); });
  const volverMulti = () => abrir(multi);
  volver(multi, modos);

  // ELEGIR SALA: filtro de pod con flechas, hasta 4 tarjetas y paginación; se consulta cada 4 s solo mientras este panel está abierto.
  let salas: SalaInfo[] = [], pagina = 0, motivo: string | undefined, consulta = 0, buscando = true; // buscando: hasta la primera respuesta
  /** Salas del filtro (pod y modo). */
  const abiertas = () => salasAbiertas(salas, filtro?.[0], filtro ? modoLinea(...filtro) : undefined);
  const girarFiltro = (d: 1 | -1) => () => {
    const f = filtro, i = f === null ? 0 : FILTROS.findIndex((g) => g?.[0] === f[0] && g[1] === f[1]);
    filtro = FILTROS[girar(i, d, FILTROS.length)] ?? null;
    pagina = 0; aviso.setText(""); refrescar(); pintarSalas();
  };
  const fy = centroY(G.salas.filtro), fh = G.salas.filtro.h;
  const filtroCentro = boton(W / 2, fy, ANCHO - 2 * (FLECHA + SEP_MIN), fh, "", false, girarFiltro(1), 2, CIAN);
  pSalas.add([...boton(X0 + FLECHA / 2, fy, FLECHA, fh, "", false, girarFiltro(-1)), flecha(X0 + FLECHA / 2, fy, -1, CIAN), ...filtroCentro,
    ...boton(X0 + ANCHO - FLECHA / 2, fy, FLECHA, fh, "", false, girarFiltro(1)), flecha(X0 + ANCHO - FLECHA / 2, fy, 1, CIAN)]);
  const vacio = letras(s, W / 2, G.salas.filas[0].y + 20, "", 2, GRIS).setOrigin(0.5, 0).setMaxWidth(ANCHO).setCenterAlign();
  pSalas.add(vacio);
  const filas = G.salas.filas.map((fr, k) => tarjeta(pSalas, fr, "", "", () => {
    const sala = abiertas()[pagina * PAG + k];
    if (!sala) return;
    codigoIn.value = sala.codigo;
    if (alias()) entrar();
    else { aviso.setText("Escribe tu alias para entrar"); aliasIn.focus(); }
  }));
  const py = centroY(G.salas.pagina), ph = G.salas.pagina.h;
  const pagT = letras(s, W / 2, py, "", 2, GRIS).setOrigin(0.5);
  pSalas.add([...boton(X0 + LADO / 2, py, LADO, ph, "ANTES", false, () => { pagina--; pintarSalas(); }, 2), flecha(X0 + 14, py, -1, CIAN),
    ...boton(X0 + ANCHO - LADO / 2, py, LADO, ph, "MÁS", false, () => { pagina++; pintarSalas(); }, 2), flecha(X0 + ANCHO - 14, py, 1, CIAN), pagT]);
  volver(pSalas, multi);
  function pintarSalas() {
    filtroCentro.l.setText(filtro === null ? "TODOS LOS PODS" : nombrePod(...filtro));
    const { items, pagina: p, total } = paginar(abiertas(), pagina);
    pagina = p;
    filas.forEach((f, k) => { const sala = items[k]; f.ver(!!sala); if (sala) { const t = tarjetaSala(sala); f.poner(t.titulo, t.sub); } });
    pagT.setText(total > 1 ? `${p + 1}/${total}` : "");
    vacio.setText(buscando ? "Buscando salas…" : motivo ? motivo : items.length ? "" : "No hay salas libres. Cambia de pod o crea una.");
  }
  const consultar = async () => {
    const mia = ++consulta;
    const r = await net.listarSalas(8000);
    if (mia !== consulta || abierto !== pSalas) return; // llegó tarde: se cerró ELEGIR SALA o hay una consulta más nueva
    salas = r.salas; motivo = r.motivo; buscando = false; pintarSalas();
  };
  s.time.addEvent({ delay: 4000, loop: true, callback: () => { if (abierto === pSalas) void consultar(); } });
  s.events.once("shutdown", () => { consulta = Infinity; net.dejarDeListar(); });

  // El pod, el modo y la dificultad elegidos valen para jugar solo, practicar y crear sala (recordados).
  const DIFS: [DificultadBot, string][] = [["facil", "SUAVE"], ["normal", "MEDIO"], ["dificil", "DURO"]];
  const MECS = MECANICAS.map((m) => [m, NOMBRE_MECANICA[m]] as [Mecanica, string]);
  let { dif, mec } = preferenciasSolo(almacen); // sin preferencia guardada: Fácil y compuerta
  filtro = filtroDe(mec, modoDe(mec)); pintarSalas();
  const elegirMec = (v: Mecanica) => { aviso.setText(""); visto = null; mec = v; filtro = filtroDe(v, modoDe(v)); pagina = 0; try { localStorage.setItem("circuitsync.mecanica", v); } catch { /* sin disco */ } refrescar(); pintarSalas(); };
  const elegirModo = (mm: Mecanica, v: Modo) => { ponerModo(mm, v); aviso.setText(""); filtro = filtroDe(mm, v); pagina = 0; refrescar(); pintarSalas(); };

  // CREAR SALA: pod (2x2) y modo en línea (Experto solo en PLACA); lo elegido es lo mismo que para jugar solo.
  etiqueta(pCrear, X0, G.crear.pod0.y - 22, "POD");
  const cPods = MECS.map(([v, nombre], k) => ({ v, ...celda(pCrear, k < 2 ? G.crear.pod0 : G.crear.pod1, (k % 2) as 0 | 1, nombre, () => elegirMec(v)) }));
  etiqueta(pCrear, X0, G.crear.modo.y - 22, "MODO");
  const cModos = (["novato", "experto"] as const).map((v, k) => ({ v, ...celda(pCrear, G.crear.modo, k as 0 | 1, NOMBRE_MODO[v], () => {
    if (!enLinea(mec, v)) return void aviso.setText(`En línea, ${NOMBRE_MODO[v]} solo existe en PLACA.`).setTint(ROJO);
    const no = cerrado(mec, v);
    if (no) return void aviso.setText(`${no}.`).setTint(ROJO);
    elegirModo(mec, v);
  }) }));
  pCrear.add(boton(W / 2, centroY(G.crear.crear), ANCHO, G.crear.crear.h, "CREAR SALA", true, siAbierto(() => void crear()), 3));
  volver(pCrear, multi);

  // Solitario en una pantalla (boceto A, propuestas/BOCETO-SOLITARIO-SELECCION.html + REVISION-SOLITARIO-A.md): mosaico 2×2 de mecánicas con TU nave
  // y los modos abiertos, fila de modos (los cerrados llevan candado y la línea de abajo dice cómo abrirlos), fila de rival y PRACTICAR + JUGAR.
  /** Modo cerrado elegido de paso: se ve (BLOQUEADO) pero no se guarda, así multijugador y APRENDER siguen con el último abierto. */
  let visto: Modo | null = null;
  const modoVisto = () => (visto && cerrado(mec, visto) ? visto : null);
  const SM = G.solo.modos, SR = G.solo.rival, SJ = G.solo.jugar;
  etiqueta(solo, X0, G.solo.mec0.y - 18, "MECÁNICA"); etiqueta(solo, X0, SM.y - 18, "MODO"); etiqueta(solo, X0, SR.y - 18, "RIVAL");
  const sMecs = MECS.map(([v, nombre], k) => {
    const fr = k < 2 ? G.solo.mec0 : G.solo.mec1, x = centroX(k % 2, 2);
    const b = boton(x, centroY(fr), CELDA, fr.h, "", false, () => elegirMec(v));
    const nom = letras(s, x, fr.y + 8, nombre, 2).setOrigin(0.5, 0);
    const dib = s.add.image(x - 46, fr.y + 45, "pod1_cometa_reparado_0").setScale(0.5);
    const prog = letras(s, x - 20, fr.y + 45, "", 2, GRIS).setOrigin(0, 0.5);
    solo.add([...b, nom, dib, prog]);
    return { v, b, nom, dib, prog };
  });
  // Una fila de modos por mecánica (2 a 4 celdas iguales); solo se ve la de la mecánica elegida.
  const sModos = MECANICAS.map((m) => {
    const c = s.add.container(0, 0), n = MODOS_DE[m].length;
    const fila = MODOS_DE[m].map((v, i) => {
      const b = boton(centroX(i, n), centroY(SM), anchoDe(n), SM.h, NOMBRE_MODO[v], false, () => {
        if (cerrado(m, v)) { visto = v; aviso.setText(""); pintarBot(); }
        else { visto = null; elegirModo(m, v); }
      }, 2);
      if (n > 3) b.l.setLetterSpacing(0); // 4 celdas de 69 px (PLACA): con el espaciado normal «EXPERTO» tocaba los bordes
      const candado = s.add.image(centroX(i, n), centroY(SM) + 13, "icono_candado").setScale(1.5);
      c.add([...b, candado]);
      return { v, b, candado };
    });
    solo.add(c);
    return { m, c, fila };
  });
  const marcaCerrado = s.add.rectangle(0, centroY(SM), 10, SM.h, 0, 0).setStrokeStyle(2, ROJO); // marco coral del modo cerrado que se está mirando
  const lineaModo = letras(s, W / 2, SM.y + SM.h + 6, "", 2, GRIS).setOrigin(0.5, 0).setMaxWidth(ANCHO).setCenterAlign(); // 2 renglones como mucho
  solo.add([marcaCerrado, lineaModo]);
  const sRival = DIFS.map(([v, nombre], i) => {
    const b = boton(centroX(i, 3), centroY(SR), anchoDe(3), SR.h, nombre, false, () => { dif = v; try { localStorage.setItem("circuitsync.dificultad", dif); } catch { /* sin disco */ } pintarBot(); }, 2.5);
    solo.add(b);
    return { v, b };
  });
  // PRACTICAR (1/3) es la misma práctica de APRENDER con el pod elegido arriba; JUGAR (2/3) pasa a BLOQUEADO con un modo cerrado.
  const wP = anchoDe(3), wJ = ANCHO - wP - SEP_MIN, xJ = X0 + ANCHO - wJ / 2;
  const bPracticar = boton(X0 + wP / 2, centroY(SJ), wP, SJ.h, "PRACTICAR", false, () => { if (!modoVisto()) conNave(() => { relojDeAprender(false); void net.practicar(jugar(), mec, modoRed(modoDe(mec))); }, true, true); }, 2);
  const bJugar = boton(xJ, centroY(SJ), wJ, SJ.h, "JUGAR", true, () => {
    if (modoVisto()) return;
    if (alias()) recordarAlias(alias());
    const quien = alias() || ultimoAlias() || "Aprendiz";
    conNave(() => void net.jugarSolo(quien, mec, dif, modoRed(modoDe(mec))), true);
  }, 3);
  const flJugar = flecha(xJ + 50, centroY(SJ), 1, PALETA.noche);
  solo.add([...bPracticar, ...bJugar, flJugar]);
  volver(solo, modos);
  const pintarBot = () => {
    const vv = modoVisto(), x = vv ?? modoDe(mec), miNave = `${chasis(naveElegida(pf))}_reparado_0`;
    sMecs.forEach((c) => {
      const sel = c.v === mec;
      c.b.m.setTexture(sel ? "boton_primario" : "boton_secundario"); c.nom.setTint(sel ? PALETA.noche : PALETA.marfil); c.dib.setTexture(miNave);
      c.prog.setText(`MODOS ${abiertosDe(c.v).length}/${MODOS_DE[c.v].length}`).setTint(sel ? OCRE : GRIS);
    });
    sModos.forEach((g) => {
      g.c.setVisible(g.m === mec);
      g.fila.forEach((ch) => {
        const no = !!cerrado(g.m, ch.v), sel = ch.v === x && !no;
        ch.b.m.setTexture(sel ? "boton_primario" : "boton_secundario"); ch.b.l.setTint(sel ? PALETA.noche : no ? GRIS : PALETA.marfil).setY(centroY(SM) - (no ? 9 : 0)); ch.candado.setVisible(no);
      });
    });
    const n = MODOS_DE[mec].length;
    marcaCerrado.setVisible(!!vv).setX(centroX(MODOS_DE[mec].indexOf(x), n)).setSize(anchoDe(n), SM.h);
    lineaModo.setText(vv ? `${comoAbrir(mec, vv)}.` : descPod(mec, x)).setTint(vv ? AMBAR : GRIS);
    sRival.forEach((r) => { const sel = r.v === dif; r.b.m.setTexture(sel ? "boton_primario" : "boton_secundario"); r.b.l.setTint(sel ? PALETA.noche : PALETA.marfil); });
    bJugar.m.setTexture(vv ? "boton_secundario" : "boton_primario"); bJugar.l.setText(vv ? "BLOQUEADO" : "JUGAR").setTint(vv ? GRIS : PALETA.noche); flJugar.setVisible(!vv);
    bPracticar.l.setTint(vv ? GRIS : PALETA.marfil);
    rapidaT.poner("PARTIDA RÁPIDA", `Con tu pod: ${nombrePod(...podSala())}`);
    const xs = podSala()[1];
    cPods.forEach((c) => c.marcar(c.v === mec));
    cModos.forEach((c) => c.marcar(c.v === xs, !enLinea(mec, c.v) || !!cerrado(mec, c.v)));
  };

  const privacidad = panel(30, 560, "PRIVACIDAD");
  let pag = 0;
  const txtPriv = s.add.text(W / 2, 80, TEXTO_PRIVACIDAD[0]!, { fontFamily: "Courier New, monospace", fontSize: "12px", color: CSS.marfil, wordWrap: { width: 296 }, lineSpacing: 4 }).setOrigin(0.5, 0);
  privacidad.add(txtPriv);
  const sig = boton(W / 2, 500, 296, 44, "SIGUIENTE", true, () => { pag = (pag + 1) % TEXTO_PRIVACIDAD.length; txtPriv.setText(TEXTO_PRIVACIDAD[pag]!); }, 2.5);
  const vol = boton(W / 2, 556, 296, 44, "VOLVER", false, () => abrir(null), 2.5);
  // zonas de 60 sin pisarse (los dibujos, a 56 entre sí, no se mueven): 468-528 y 530-590
  sig.z.setSize(296, 60).y = 498;
  vol.z.setSize(296, 60).y = 560;
  privacidad.add([...sig, ...vol]);

  // Aprender: la Ruta Protoboard (lecciones), la tabla de colores, práctica con selector de pod y VOLVER.
  const jugar = () => { recordarAlias(quien()); return quien(); }; // la Ruta guarda el avance con este alias
  // El test sale solo en desarrollo: su consentimiento es un borrador que el tutor aún no revisa (no publicar sin su visto bueno).
  const conTest = import.meta.env.DEV;
  // Compacto: botones de 60 (PRACTICAR 64), el texto de 3 renglones y «Tu nave» se unen en una línea (ya = y normal o compacta).
  const AH = cn(conTest ? 530 : 490, conTest ? 544 : 478), AY = cn(60, (640 - AH) / 2), ya = (normal: number, compacto: number) => (C ? compacto + AY - 48 : normal), AB = cn(40, 60);
  const aprender = panel(AY, AH, "APRENDER");
  aprender.add(boton(W / 2, ya(136, 122), 296, cn(56, 60), "RUTA PROTOBOARD", true, () => { jugar(); s.scene.start("Ruta"); }, 2.5));

  // Selector de pod de la práctica: el mismo «POD (toca)» del filtro de salas; tocar pasa al siguiente.
  const fichaPod = letras(s, W / 2, ya(212, 188), "", 2).setOrigin(0.5);
  aprender.add([marco(s, W / 2, ya(212, 188), "boton_secundario", 296, cn(48, 60), 4), fichaPod,
    s.add.zone(W / 2, ya(212, 188), 296, cn(zonaToque(48), 60)).setInteractive({ useHandCursor: true }).on("pointerdown", sono(() => { // solo los modos abiertos
      const ab = PODS.filter(([m, x]) => !cerrado(m, x)), i = ab.findIndex(([a, b]) => a === mec && b === modoDe(mec));
      const [m, x] = ab[(i + 1) % ab.length]!; ponerModo(m, x); elegirMec(m);
    }))]);
  const textoSel = letras(s, W / 2, 252, "", 2, GRIS).setOrigin(0.5, 0).setMaxWidth(296).setCenterAlign().setVisible(!C);
  aprender.add(textoSel);
  // Elegir nave (la usa el hangar de APRENDER y la pantalla previa a la partida): solo valen las desbloqueadas; las otras dicen cómo conseguirlas.
  const tocarNave = (k: number, info: Phaser.GameObjects.GameObject & { setText(t: string): unknown }) => {
    if (!navesDesbloqueadas(pf).includes(k + 1)) return void info.setText(filasNaves(pf)[k]!.replace("🔒 ", "")); // «Yunque: Llega a Maestro», el mismo texto corto de Logros
    guardarPerfil({ ...pf, nave: k + 1 }); refrescar();
  };
  // Pantalla previa a toda partida (bot, 1v1, práctica): ELEGIR NAVE, tu nave frente a la del rival.
  const elegir = panel(24, 580, "ELIGE TU NAVE");
  let siguiente: (() => void) | null = null, previo: Phaser.GameObjects.Container | null = null, rivalBot = false, soloTu = false;
  const conNave = (fn: () => void, bot = false, practica = false) => { siguiente = fn; previo = abierto; rivalBot = bot; soloTu = practica; refrescar(); abrir(elegir); };
  // Compacto: filas, EMPEZAR y VOLVER con zona de 60 (44 px reales a k 0,738); el bloque «tu nave» sube para caber.
  const infoElegir = letras(s, W / 2, cn(322, 374), "", 2, GRIS).setOrigin(0.5, 0).setMaxWidth(296).setCenterAlign();
  const filasElegir = NAVES.map((n, k) => {
    const y = cn(84, 96) + k * cn(46, 61);
    const m = marco(s, W / 2, y, "boton_secundario", 296, cn(44, 58), 4);
    const dibujo = s.add.image(60, y, `${chasis(k + 1)}_reparado_0`).setScale(0.5);
    const nombre = letras(s, 96, y - 15, n.nombre.toUpperCase(), 2, PALETA.marfil);
    const estado = letras(s, 96, y + 1, "", 1.5, GRIS); // 1,5 sube a 2 (MIN_K): en y+4 tocaba el borde de abajo
    const candado = s.add.image(310, y, "icono_candado").setScale(1.5);
    const z = s.add.zone(W / 2, y, 296, cn(zonaToque(44), 60)).setInteractive({ useHandCursor: true }).on("pointerdown", sono(() => tocarNave(k, infoElegir)));
    elegir.add([m, dibujo, nombre, estado, candado, z]);
    return { m, dibujo, estado, candado };
  });
  const VY = cn(380, 412);
  const vsTu = s.add.image(86, VY, "pod1_cometa_reparado_0").setScale(0.75), vsRival = s.add.image(274, VY, "pod1_cometa_reparado_0").setScale(0.75);
  const vsTuT = letras(s, 86, VY + cn(30, 18), "", 1.5, CIAN).setOrigin(0.5, 0), vsRivalT = letras(s, 274, VY + cn(30, 18), "", 1.5, ROJO).setOrigin(0.5, 0);
  const vsLetra = letras(s, W / 2, VY, "VS", 3, AMBAR).setOrigin(0.5);
  elegir.add([infoElegir, vsTu, vsRival, vsLetra, vsTuT, vsRivalT]);
  elegir.add(boton(W / 2, cn(500, 498), 296, cn(48, 60), "EMPEZAR", true, () => { const fn = siguiente; siguiente = null; abrir(previo); fn?.(); }, 2.5));
  elegir.add(boton(W / 2, cn(556, 564), 296, cn(32, 60), "VOLVER", false, () => { siguiente = null; abrir(previo); }, 2));

  // Tu nave: solo se eligen las desbloqueadas; las otras llevan candado y al tocarlas dicen cómo conseguirlas.
  const infoNave = letras(s, W / 2, ya(368, 227), "", 1.5, GRIS).setOrigin(0.5, 0).setMaxWidth(296).setCenterAlign();
  const hangar = NAVES.map((_, k) => {
    const x = W / 2 + (k - 2) * 59, y = ya(340, 282);
    const m = marco(s, x, y, "boton_secundario", 56, cn(44, 60), 4);
    const dibujo = s.add.image(x, y, `${chasis(k + 1)}_reparado_0`).setScale(0.5);
    const candado = s.add.image(x + 18, y + 12, "icono_candado").setScale(1.5);
    const z = s.add.zone(x, y, cn(56, 60), cn(zonaToque(48), 60)) // compacto: 60 de ancho (se pisan 1 px) para 44 px reales.setInteractive({ useHandCursor: true }).on("pointerdown", sono(() => tocarNave(k, infoNave)));
    aprender.add([m, dibujo, candado, z]);
    return { m, dibujo, candado };
  });
  aprender.add(infoNave);
  aprender.add(boton(W / 2, ya(420, 350), 296, cn(40, 64), "PRACTICAR", false, () => conNave(() => { relojDeAprender(true); void net.practicar(jugar(), mec, modoRed(modoDe(mec))); }, true, true)));
  // El reloj de la compuerta Novato (normal, más tiempo o sin reloj) solo se ajusta y vale aquí: en JUGAR siempre el normal (11/14/20 s).
  // COLORES solo con un pod que lee resistencias (refrescar); sin él, RELOJ ocupa toda la fila.
  const bColores = boton(123, ya(466, 418), 182, AB, "COLORES", false, () => tablaColores(s, () => {}), 2);
  const bReloj = boton(274, ya(466, 418), 108, AB, "RELOJ", false, abrirAjusteReloj, 2);
  aprender.add([...bColores, ...bReloj]);
  if (conTest) aprender.add(boton(W / 2, ya(512, 484), 296, AB, "TEST DE APRENDIZAJE", false, () => { abrir(null); abrirTest(alias() || ultimoAlias(), (a) => cargarPerfil(a).partidas); }, 2));
  aprender.add(boton(W / 2, conTest ? ya(560, 550) : ya(520, 484), 296, AB, "VOLVER", false, () => abrir(null)));

  // Perfil del alias escrito: rango, XP, insignias, nivel 2 y pod de práctica.
  function refrescar() {
    pf = cargarPerfil(quien());
    const r = progresoRango(pf.xp);
    bien.setText(bienvenida(pf));
    placaBien.setSize(bien.width + 12, bien.height + 4);
    const informe = cargarInforme(quien(), almacen), hechas = LECCIONES.filter((l) => informe[l.id]?.hecha).map((l) => l.id);
    const nuevos = mensajesMenu({ ...pf, tutoriales: hechas }, LECCIONES.length, Math.floor(Date.now() / 864e5));
    if (JSON.stringify(nuevos) !== clave) { clave = JSON.stringify(nuevos); msgs = nuevos; mi = 0; hablar(); }
    rango.setText(r.actual.toUpperCase());
    xp.setText(r.siguiente ? `${r.n}/${r.m} XP` : `${pf.xp} XP`);
    barra.width = Math.max(2, 292 * (r.siguiente ? r.n / r.m : 1));
    insignias.setText(`${cn("INSIGNIAS ", "")}${pf.insignias.length}/${INSIGNIAS.length}`);
    const modosAbiertos = PODS.filter(([m, x]) => !cerrado(m, x)).length, todos = modosAbiertos === PODS.length; // decía «todos abiertos» con Maestro cerrado
    iconoN2.setTexture(todos ? "icono_pasa" : "icono_candado");
    nivel2.setText(`${cn("MODOS ABIERTOS", "MODOS")} ${modosAbiertos}/${PODS.length}`).setTint(todos ? VERDE : PALETA.marfil);
    const mia = naveElegida(pf), abiertas = navesDesbloqueadas(pf);
    nave.play(`${chasis(mia)}_reparado`);
    hangar.forEach((h, k) => {
      const abierta = abiertas.includes(k + 1);
      h.m.setTexture(k + 1 === mia ? "boton_primario" : "boton_secundario"); h.dibujo.setTint(abierta ? 0xffffff : PALETA.pizarra); h.candado.setVisible(!abierta);
    });
    infoNave.setText(`${cn("", "3 niveles · ")}Tu nave: ${NAVES[mia - 1]!.nombre}`);
    const riv = rivalBot ? naveRival("Bot", mia, true) : 0;
    filasElegir.forEach((h, k) => {
      const abierta = abiertas.includes(k + 1);
      h.m.setTexture(k + 1 === mia ? "boton_primario" : "boton_secundario"); h.dibujo.setTint(abierta ? 0xffffff : PALETA.pizarra); h.candado.setVisible(!abierta);
      h.estado.setText(abierta ? (k + 1 === mia ? "ELEGIDA" : "DISPONIBLE") : NAVES[k]!.condicion.replace("Consigue ","").toUpperCase()).setTint(k + 1 === mia ? PALETA.noche : PALETA.niebla);
    });
    if (!infoElegir.text) infoElegir.setText("Toca una nave abierta.");
    vsTu.setTexture(`${chasis(mia)}_reparado_0`); vsTuT.setText(`TU NAVE\n${NAVES[mia - 1]!.nombre.toUpperCase()}`);
    vsRival.setTexture(riv ? `${chasis(riv)}_reparado_0` : `${chasis(1)}_reparado_0`).setVisible(!!riv); vsRivalT.setText(riv ? `BOT\n${NAVES[riv - 1]!.nombre.toUpperCase()}` : "RIVAL\nSe sabe en la sala");
    // Práctica: sin rival, solo tu nave en el centro.
    const x = soloTu ? W / 2 : 86;
    vsTu.setX(x); vsTuT.setX(x); vsLetra.setVisible(!soloTu);
    if (soloTu) { vsRival.setVisible(false); vsRivalT.setText(""); }
    pintarBot();
    const conColores = mec === "placa" || mec === "reparacion" || (mec === "voltaje" && modoDe(mec) === "tecnico");
    bColores.m.setVisible(conColores); bColores.l.setVisible(conColores); bColores.z.input!.enabled = conColores;
    const rx = conColores ? 274 : W / 2, rw = conColores ? 108 : 296;
    bReloj.m.setX(rx).setSize(rw / bReloj.m.scaleX, bReloj.m.height); bReloj.l.setX(rx); bReloj.z.setX(rx).setSize(rw, bReloj.z.height);
    fichaPod.setText(`POD (toca): ${nombrePod(mec)}`);
    textoSel.setText(`Práctica: 3 niveles\n${descPod(mec)}`);
    return pf;
  }
  refrescar();

  // --- Clase del docente (clase.ts): pregunta al arrancar, código escrito o `?clase=` del enlace/QR, lista de nombres y franja fija del menú ---
  // Cada paso es un panel que se crea al entrar y se destruye al salir (la lista de nombres no se conoce hasta consultar).
  const FRANJA = { y: 140, w: 344, h: 30 }; // bajo la placa del título (acaba en 123); el mini panel de «⋯» la tapa mientras está abierto
  marco(s, W / 2, FRANJA.y, "boton_secundario", FRANJA.w, FRANJA.h, 4);
  const franjaT = letras(s, W / 2, FRANJA.y, "", 2).setOrigin(0.5);
  s.add.zone(W / 2, FRANJA.y, FRANJA.w, cn(zonaToque(FRANJA.h), 60)).setInteractive({ useHandCursor: true }).on("pointerdown", sono(() => (miClase() ? verMiClase() : preguntar())));
  const pintarFranja = () => {
    const m = miClase();
    franjaT.setText(m ? `CLASE: ${m.nombreClase ?? m.codigo} · ${m.nombre}` : "UNIRSE A CLASE").setTint(m ? CIAN : PALETA.marfil);
    if (m && franjaT.width > FRANJA.w - 16) franjaT.setText(`${m.codigo} · ${aliasDeAlumno(m)}`); // nombres largos: lo corto siempre cabe
    claseT.poner(m ? "TU CLASE" : "UNIRSE A CLASE", m ? `${m.codigo} · ${aliasDeAlumno(m)}` : "Con el código de tu docente");
  };
  let pasoC: Cont | null = null, seguirAlias: (() => void) | null = null, alCerrar: (() => void) | null = null, consultaClase = 0;
  /** Muestra el paso `c` (null = cierra y vuelve al menú). Con clase, el alias es el nombre de la lista y no se edita (se cambia saliendo de la clase). */
  const ponerPaso = (c: Cont | null, campo?: "codigo" | "alias") => {
    const viejo = pasoC, m = miClase();
    pasoC = c; pCodClase = campo === "codigo" ? c : null; pAlias = campo === "alias" ? c : null;
    aliasIn.readOnly = !!m && campo !== "alias"; aliasIn.style.opacity = aliasIn.readOnly ? "0.7" : "1";
    if (m && aliasIn.readOnly) { aliasIn.value = aliasDeAlumno(m); recordarAlias(aliasIn.value); }
    abrir(c); viejo?.destroy();
    if (c) return;
    pintarFranja(); refrescar();
    const fn = alCerrar; alCerrar = null; fn?.();
  };
  const txt = (c: Cont, y: number, t: string, color: number = PALETA.marfil, k = 2) => { const l = letras(s, W / 2, y, t, k, color).setOrigin(0.5, 0).setMaxWidth(ANCHO).setCenterAlign(); c.add(l); return l; };
  const fila = (c: Cont, fr: Franja, t: string, pri: boolean, fn: () => void, color?: number) => c.add(boton(W / 2, centroY(fr), ANCHO, fr.h, t, pri, fn, 2.5, color));
  const nombreDe = (codigo: string, info: { nombreClase?: string }) => `CLASE: ${info.nombreClase ?? codigo}`;
  function preguntar() {
    const c = panel(8, 330, "TU CLASE");
    txt(c, 56, "¿TIENES CÓDIGO DE CLASE?", PALETA.marfil);
    txt(c, 80, "Te lo da tu docente. No es el código de sala.", GRIS);
    fila(c, { y: 128, h: 60 }, "SÍ", true, () => pedirCodigo());
    fila(c, { y: 200, h: 60 }, "JUGAR SIN CLASE", false, () => { jugarSinClase(); ponerPaso(null); });
    txt(c, 272, "Podrás unirte luego desde el menú.", GRIS);
    ponerPaso(c);
  }
  function pedirCodigo(valor = "", error = "") {
    const c = panel(8, 624, "CÓDIGO DE CLASE");
    etiqueta(c, X0, G.codigo.sala.y - 22, "EL QUE TE DIO TU DOCENTE");
    claseIn.value = valor;
    fila(c, G.codigo.entrar, "ENTRAR", true, () => void validar(claseIn.value));
    txt(c, G.codigo.entrar.y + G.codigo.entrar.h + 14, error, ROJO);
    fila(c, VOLVER, "VOLVER", false, alCerrar === volverMulti ? () => ponerPaso(null) : preguntar);
    ponerPaso(c, "codigo");
  }
  async function validar(crudo: string) {
    const codigo = codigoSesion(crudo);
    if (!codigo) return pedirCodigo(crudo, "El código de clase tiene de 3 a 12 letras o números.");
    const mia = ++consultaClase, c = panel(8, 120, "BUSCANDO CLASE");
    txt(c, 64, `Código ${codigo}…`, GRIS);
    ponerPaso(c);
    let info: InfoClase;
    try { info = await obtenerClase(codigo); } catch { if (c.active && mia === consultaClase) pedirCodigo(codigo, "No se pudo consultar la clase. Revisa tu conexión y reintenta."); return; }
    if (!c.active || mia !== consultaClase) return; // el menú se cerró o hay otra consulta
    if (!info.existe) return pedirCodigo(codigo, "No existe esa clase. Revisa el código con tu docente.");
    if (!info.abierta) return pedirCodigo(codigo, "Esta clase está cerrada. Avisa a tu docente.");
    if (info.alumnos.length) lista(codigo, info); else aliasLibre(codigo, info, () => pedirCodigo(codigo));
  }
  /** Nombres de la lista del docente: 12 por página en dos columnas (nombre corto en el botón; el completo se confirma después). */
  function lista(codigo: string, info: InfoClase, pag = 0) {
    const c = panel(8, 624, "¿QUIÉN ERES?");
    txt(c, 52, nombreDe(codigo, info), CIAN);
    const { items, pagina: p, total } = paginar(info.alumnos, pag, 12);
    items.forEach((a, k) => c.add(boton(X0 + (k % 2) * (CELDA + SEP_MIN) + CELDA / 2, 106 + Math.floor(k / 2) * 62, CELDA, 56, aliasDeAlumno(a), false,
      () => confirmar({ codigo, nombreClase: info.nombreClase, alumnoId: a.id, nombre: a.nombre }, () => lista(codigo, info, p)), 2)));
    if (total > 1) c.add([...boton(X0 + LADO / 2, 477, LADO, 50, "ANTES", false, () => lista(codigo, info, p - 1), 2), ...boton(X0 + ANCHO - LADO / 2, 477, LADO, 50, "MÁS", false, () => lista(codigo, info, p + 1), 2),
      letras(s, W / 2, 477, `${p + 1}/${total}`, 2, GRIS).setOrigin(0.5)]);
    fila(c, { y: 510, h: 50 }, "NO ESTOY EN LA LISTA", false, () => aliasLibre(codigo, info, () => lista(codigo, info, p)));
    fila(c, VOLVER, "VOLVER", false, () => pedirCodigo(codigo));
    ponerPaso(c);
  }
  function confirmar(m: MiClase, no: () => void) {
    const c = panel(8, 330, "CONFIRMA");
    txt(c, 56, nombreDe(m.codigo, m), CIAN);
    txt(c, 84, `¿Eres ${m.nombre}?`, PALETA.marfil, 3);
    fila(c, { y: 190, h: 60 }, "SÍ", true, () => unirse(m));
    fila(c, { y: 262, h: 60 }, "NO SOY YO", false, no);
    ponerPaso(c);
  }
  /** «No estoy en la lista» (o lista vacía): alias libre de hasta 12, sin id de alumno. */
  function aliasLibre(codigo: string, info: InfoClase, atras: () => void) {
    const c = panel(8, 624, "TU ALIAS");
    txt(c, 122, `${nombreDe(codigo, info)}\nEscribe un alias de hasta 12 letras. Tu docente lo verá.`, GRIS);
    const error = txt(c, 262, "", ROJO);
    seguirAlias = () => (validAlias(aliasIn.value) ? unirse({ codigo, nombreClase: info.nombreClase, nombre: alias() }) : void error.setText("Escribe tu alias (1 a 12 caracteres)."));
    fila(c, { y: 194, h: 60 }, "CONTINUAR", true, () => seguirAlias?.());
    fila(c, VOLVER, "VOLVER", false, atras);
    ponerPaso(c, "alias");
  }
  function unirse(m: MiClase) { guardarMiClase(m); ponerPaso(null); }
  function verMiClase() {
    const m = miClase();
    if (!m) return preguntar();
    const c = panel(8, 330, "TU CLASE");
    txt(c, 56, `${nombreDe(m.codigo, m)}\nERES: ${m.nombre}`, CIAN);
    txt(c, 116, "Tus duelos y partidas en solitario llegan a tu docente.", GRIS);
    // Al salir también se borra el alias: en un equipo compartido el siguiente alumno no hereda ni la clase ni el nombre.
    fila(c, { y: 190, h: 60 }, "SALIR DE LA CLASE", false, () => { salirDeClase(); aliasIn.value = ""; recordarAlias(""); preguntar(); }, ROJO);
    fila(c, { y: 262, h: 60 }, "VOLVER", false, () => ponerPaso(null));
    ponerPaso(c);
  }
  pintarFranja();
  if (miClase()) { aliasIn.readOnly = true; aliasIn.style.opacity = "0.7"; aliasIn.value = aliasDeAlumno(miClase()!); recordarAlias(aliasIn.value); refrescar(); }

  // Enlace compartido (?sala=CODIGO): abre TENGO UN CÓDIGO con el código puesto y el foco en el alias.
  const compartida = salaDeUrl(location.search);
  const abrirCompartida = () => {
    codigoIn.value = compartida;
    abrir(pCodigo);
    let enfocado = false; // un solo foco: repetirlo le quitaba el campo al jugador y reabría el teclado tras «Listo»
    s.time.addEvent({ delay: 200, repeat: 9, callback: () => { if (!enfocado && !alias() && document.activeElement === document.body) { aliasIn.focus(); enfocado = document.activeElement === aliasIn; } } }); // el campo HTML aparece en el primer fotograma visible
  };
  // Primero la clase: enlace/QR del docente (?clase=CODIGO) o, sin clase guardada ni «jugar sin clase» en esta pestaña, la pregunta. Luego lo de siempre.
  const deUrl = claseDeUrl(location.search), guardada = miClase();
  const conClase = !!deUrl || (!guardada && !sinClase());
  if (conClase && compartida) alCerrar = abrirCompartida;
  if (deUrl) { if (guardada?.codigo === deUrl) confirmar(guardada, () => void validar(deUrl)); else void validar(deUrl); } // misma clase ya guardada (equipo compartido): solo confirma quién es
  else if (conClase) preguntar();
  else if (compartida) abrirCompartida();
  else if (volverAJugar.multi) abrir(multi);
  volverAJugar.multi = false;
  montado = true;

  return {
    refrescar,
    /** Avisos de la red (errores de entrada o «Práctica terminada…»). */
    pintar(p: Pantalla) {
      aviso.setText(p.aviso ?? "").setTint(p.aviso?.startsWith("Práctica terminada") ? VERDE : ROJO);
      placaAviso.setVisible(!!p.aviso).setPosition(W / 2, aviso.y - 4).setSize(aviso.width + 20, aviso.height + 8).setStrokeStyle(2, p.aviso?.startsWith("Práctica terminada") ? VERDE : ROJO); // sigue al texto (en los paneles el aviso sube)
      chispa.cont.setVisible(!(p.aviso && !(abierto && PANELES_JUEGO.includes(abierto)))); // la placa (564-590) pisaría el bocadillo (desde 581)
    },
  };
}
