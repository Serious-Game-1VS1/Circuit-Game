// Copia del kit `arte/` solo lo que usa el cliente: PNG a public/arte/ y un atlas recortado a src/atlas.json.
// Reproducible: `npm run arte` (Node ≥ 18, sin dependencias). No modifica `arte/`.
// Para usar más sprites (p. ej. la carrera), añade su patrón a USADOS y vuelve a ejecutarlo.
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const cliente = join(dirname(fileURLToPath(import.meta.url)), "..");
const arte = join(cliente, "..", "arte");
const destino = join(cliente, "public", "arte");

const USADOS = [
  /^pod\d_[a-z]+_(radar|cabina|turbina|reactor)_(sano|averiado|quemado|reparado)$/,
  /^pod\d_[a-z]+_(reparado_\d|mini_espera)$/,
  /^(fondo_taller|fondo_taller_ancho|globo_sintoma)$/,
  /^(bahia|bahia_ocupada|humo|humo_negro)_\d$/,
  /^(puesto_cola|contador_pods)_\d$/,
  /^medalla_(oro|plata|bronce)$/, // récord por pod
  /^cartel_(averia_\d|reparado)$/, // «¡AVERÍA!» al entrar el pod a la bahía y «Reparado» al salir
  /^tarjeta_quemado_(led|calefactor|cortocircuito)$/,
  /^(hud_barra|hud_barra_ancho|icono_(reloj|rival|bateria|turbina)|panel_oscuro|panel_alerta|medidor_fondo|medidor_aguja)$/,
  /^pestana_(radar|cabina|turbina|reactor)_(activa|inactiva|alerta|reparada)$/,
  /^boton_(probar|despachar)_(normal|presionado|deshabilitado)$/,
  /^boton_(primario|secundario)$/,
  /^(led_rojo|foco|calefactor)_(apagado|tenue|encendido|brillante|quemado|fundido)$/,
  /^(resistencia_(100|220|470|1k)|fusible_(fino|medio|grueso)|interruptor_cerrado)$/,
  /^bateria_(4_5v|9v|12v|18v)$/, // la de 3,7 V se dibuja por código (src/pixeles.ts)
  /^icono_(candado|estrella)$/, // menú: Nivel 2 bloqueado e insignias
  /^(placa_4x4|casilla_(vacia|valida|resaltada|ocupada))$/,
  /^(multimetro_modo_(tension|continuidad)|icono_(pasa|no_pasa))$/,
  /^(flecha_guia_\d|recuadro_resaltado)$/, // pistas del primer pod (modo demo)
  // Carrera final y podio (src/carrera.ts).
  /^(capa_(cielo|lejana|cercana)_movil|pista_recta|meta|cartel_meta|podio|semaforo_(1|2|3|ya))$/,
  /^(confeti|resalte_ganador|bandera_cuadros|llama_turbo_cian)_\d$/,
  /^pod\d_[a-z]+_carrera_\d$/,
  /^cartel_(ganaste|perdiste|empate)$/,
];

const atlas = JSON.parse(readFileSync(join(arte, "atlas.json"), "utf8"));
const sprites = atlas.sprites
  .filter((s) => USADOS.some((re) => re.test(s.nombre)))
  .map(({ nombre, archivo, ancho, alto, origen, offset, puntos, nineSlice }) => ({ nombre, archivo, ancho, alto, origen, offset, puntos, nineSlice }));
const hay = new Set(sprites.map((s) => s.nombre));
const animaciones = atlas.animaciones.filter((a) => a.frames.every((f) => hay.has(f)));

// Las fuentes bitmap se mantienen a mano en public/ (tienen glifos que arte/ no): se conservan tal cual.
const FUENTES = ["ui/fuente_pixel.png", "ui/fuente_pixel.xml", "ui/fuente_titulo.png", "ui/fuente_titulo.xml"];
const guardadas = FUENTES.filter((f) => existsSync(join(destino, f))).map((f) => [f, readFileSync(join(destino, f))]);
rmSync(destino, { recursive: true, force: true });
for (const [f, datos] of guardadas) { mkdirSync(dirname(join(destino, f)), { recursive: true }); writeFileSync(join(destino, f), datos); }
for (const archivo of [...sprites.map((s) => s.archivo), ...FUENTES.filter((f) => !guardadas.some(([g]) => g === f) && existsSync(join(arte, f)))]) {
  mkdirSync(dirname(join(destino, archivo)), { recursive: true });
  copyFileSync(join(arte, archivo), join(destino, archivo));
}
const meta = { pods: atlas.meta.pods.map(({ id, nombre, orden }) => ({ id, nombre, orden })) };
writeFileSync(join(cliente, "src", "atlas.json"), JSON.stringify({ sprites, animaciones, meta }, null, 1) + "\n");
console.log(`arte: ${sprites.length} sprites, ${animaciones.length} animaciones y las fuentes → public/arte/, src/atlas.json`);
