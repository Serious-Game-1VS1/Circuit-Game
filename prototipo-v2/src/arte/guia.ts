// Guía de estilo pixel-art: solo dibuja muestras estáticas (sin animaciones).
import { dibujarSprite, componer, anchoSprite } from "./dibujar";
import { BANDA, COLORES, NOMBRES_BANDA, NOMBRES_LED } from "./paleta";
import {
  CHECK, hitoBateria, hitoLuces, hitoResistencia, led, pilaAA, pila9V, cableEsquina, cableRecto, pod, protoboard, resistencia, VARIANTES_POD, ZONAS_POD,
  TODO_DANADO, TODO_REPARADO, type EstadosPod, type Sprite,
} from "./sprites";

const app = document.getElementById("app")!;

function el<K extends keyof HTMLElementTagNameMap>(tag: K, clase?: string, texto?: string, padre?: HTMLElement): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (clase) e.className = clase;
  if (texto !== undefined) e.textContent = texto;
  padre?.appendChild(e);
  return e;
}
function seccion(titulo: string, nota?: string): HTMLElement {
  const s = el("section", undefined, undefined, app);
  el("h2", undefined, titulo, s);
  if (nota) el("p", "nota", nota, s);
  return s;
}
function muestra(padre: HTMLElement, titulo: string, sprite: Sprite, escalas: number[]): HTMLElement {
  const c = el("figure", "tarjeta", undefined, padre);
  const fila = el("div", "escalas", undefined, c);
  for (const e of escalas) {
    const caja = el("div", "caja", undefined, fila);
    caja.appendChild(dibujarSprite(sprite, e));
    el("span", "etq", `x${e}`, caja);
  }
  el("figcaption", undefined, `${titulo}  ·  ${anchoSprite(sprite)}×${sprite.length}`, c);
  return c;
}
const grid = (padre: HTMLElement) => el("div", "rejilla", undefined, padre);

// 1. Paleta
{
  const s = seccion("Paleta", `${COLORES.length} colores, una letra por color. Fondo neutro oscuro; solo bandas y LED son saturados. El negro de banda es azulado y más claro que el contorno; el gris es cálido y oscuro, el plateado frío y claro.`);
  const g = el("div", "swatches", undefined, s);
  for (const c of COLORES) {
    const sw = el("div", "sw", undefined, g);
    const cuadro = el("div", "cuadro", undefined, sw);
    cuadro.style.background = c.hex;
    el("b", undefined, c.clave, sw);
    el("span", undefined, c.nombre, sw);
    el("code", undefined, c.hex, sw);
  }
}

// 2. Componentes
{
  const s = seccion("Componentes", "Cada uno a escala grande (x8 / x6) y a escala de uso real (x3).");
  const g = grid(s);
  muestra(g, "Resistencia de carbón (4 bandas: 1 kΩ ±5 %)", resistencia(["marron", "negro", "rojo", "dorado"]), [6, 3]);
  muestra(g, "Pila AA 1,5 V", pilaAA(), [6, 3]);
  muestra(g, "Pila de 9 V", pila9V(), [6, 3]);
  muestra(g, "Pila de 9 V sin rótulo (otras tensiones: la etiqueta va aparte)", pila9V(false), [6, 3]);
  muestra(g, "Resistencia quemada", resistencia(["marron", "negro", "rojo", "dorado"], true), [6, 3]);
  muestra(g, "Protoboard 10×5 con rieles + y −", protoboard(), [6, 3]);
  muestra(g, "Cable recto, rojo", cableRecto("rojo"), [8, 3]);
  muestra(g, "Cable recto, negro", cableRecto("negro"), [8, 3]);
  muestra(g, "Cable esquina, rojo", cableEsquina("rojo"), [8, 3]);
  muestra(g, "Cable esquina, negro", cableEsquina("negro"), [8, 3]);
}

// 3. LED
{
  const s = seccion("LED 5 mm", "Pata larga = ánodo (+), pata corta y borde plano del reborde = cátodo (−). Encendido: halo punteado del mismo tono y pocos rayos, sin óvalo blanco. Tenue = brillo bajo (<10 mA): solo el núcleo del color. Escala x4.");
  const t = el("div", "tabla-led", undefined, s);
  el("span", undefined, "", t);
  for (const e of ["apagado", "tenue", "encendido", "dañado"]) el("h3", undefined, e, t);
  for (const c of NOMBRES_LED) {
    el("h3", undefined, c, t);
    for (const e of ["apagado", "tenue", "encendido", "danado"] as const) {
      const caja = el("div", "caja", undefined, t);
      caja.appendChild(dibujarSprite(led(c, e), 4));
    }
  }
  const g = grid(s);
  muestra(g, "LED rojo encendido, a escala de uso", led("rojo", "encendido"), [8, 3]);
}

// 4. Bandas
{
  const s = seccion("Código de bandas", "Las 12 bandas; en cada resistencia las tres primeras llevan el mismo color y la cuarta es la tolerancia (dorado; plateado para la fila dorada).");
  const g = el("div", "rejilla bandas", undefined, s);
  for (const n of NOMBRES_BANDA) {
    const tol = n === "dorado" ? "plateado" : "dorado";
    const c = el("figure", "tarjeta", undefined, g);
    const caja = el("div", "caja", undefined, c);
    caja.appendChild(dibujarSprite(resistencia([n, n, n, tol]), 3));
    el("figcaption", undefined, `${n}  (${BANDA[n]})`, c);
  }
}

// 5. Pod
const ESTADOS_POD: { t: string; e: EstadosPod }[] = [
  { t: "inicio: 3 zonas dañadas", e: TODO_DANADO },
  { t: "luces reparadas", e: ["reparada", "danada", "danada"] },
  { t: "batería reparada", e: ["danada", "reparada", "danada"] },
  { t: "resistencia y placa reparada", e: ["danada", "danada", "reparada"] },
  { t: "todo reparado", e: TODO_REPARADO },
];
{
  const s = seccion("Pod", `Cápsula técnica en vista lateral, 64×24. Zonas de izquierda a derecha: ${ZONAS_POD.join(" · ")}. Solo cambian el acento y la silueta entre variantes. Escala x3.`);
  VARIANTES_POD.forEach((v, i) => {
    el("h3", "sub", `${v.nombre}  (acento ${COLORES.find((c) => c.clave === v.acento)!.nombre})`, s);
    const g = el("div", "rejilla pods", undefined, s);
    for (const { t, e } of ESTADOS_POD) {
      const c = el("figure", "tarjeta", undefined, g);
      el("div", "caja", undefined, c).appendChild(dibujarSprite(pod(i, e), 3));
      el("figcaption", undefined, t, c);
    }
  });
  el("h3", "sub", "Detalle x8 (Pod A, dañado y reparado)", s);
  const g = grid(s);
  muestra(g, "Pod A dañado", pod(0, TODO_DANADO), [8]);
  muestra(g, "Pod A reparado", pod(0, TODO_REPARADO), [8]);
}

// 6. Maqueta de la franja superior
{
  const s = seccion("Franja superior: maqueta estática", "Barra de 56 px de alto. Pod x2 sobre una pista de 3 hitos (x2, mismo escalado que el pod); los hitos pendientes se atenúan y los cumplidos llevan una marca verde. Sin tiempo ni rival.");
  const hitos = [
    { sprite: hitoLuces(), left: 284, nombre: "Luces y diodos" },
    { sprite: hitoBateria(), left: 524, nombre: "Batería" },
    { sprite: hitoResistencia(), left: 764, nombre: "Resistencia y placa" },
  ];
  const ancho = 880, alto = 56;
  const franja = (titulo: string, estados: EstadosPod, hechos: number) => {
    el("h3", "sub", titulo, s);
    const marco = el("div", "marco", undefined, s);
    const barra = el("div", "franja", undefined, marco);
    barra.style.width = `${ancho}px`;
    barra.style.height = `${alto}px`;
    const podCanvas = dibujarSprite(pod(0, estados), 2);
    const podX = hechos === 0 ? 12 : hitos[hechos - 1]!.left - 8 - podCanvas.width;
    const linea = el("div", "pista", undefined, barra);
    const progreso = el("div", "pista progreso", undefined, barra);
    progreso.style.width = `${hechos === 0 ? 0 : podX + podCanvas.width}px`;
    void linea;
    hitos.forEach((h, i) => {
      const cv = dibujarSprite(h.sprite, 2);
      const alto1 = cv.height;
      cv.className = "hito" + (i < hechos ? " hecho" : "");
      cv.style.left = `${h.left}px`;
      cv.style.top = `${Math.round((alto - alto1) / 2) - 3}px`;
      cv.title = h.nombre;
      barra.appendChild(cv);
      if (i < hechos) {
        const ck = dibujarSprite(CHECK, 2);
        ck.className = "marca";
        ck.style.left = `${h.left + cv.width + 6}px`;
        ck.style.top = `${Math.round((alto - ck.height) / 2) - 3}px`;
        barra.appendChild(ck);
      }
    });
    podCanvas.className = "pod";
    podCanvas.style.left = `${podX}px`;
    podCanvas.style.top = "2px";
    barra.appendChild(podCanvas);
  };
  franja("Inicio: 3 zonas dañadas", TODO_DANADO, 0);
  franja("Fase 1 cerrada: luces y diodos reparados", ["reparada", "danada", "danada"], 1);
  franja("Todo reparado", TODO_REPARADO, 3);
  el("p", "nota", "Hitos: 1 Luces y diodos · 2 Batería · 3 Resistencia y placa. El pod avanza al cerrar cada fase.", s);
}

// 7. Reglas
{
  const s = seccion("Regla de estilo");
  const ul = el("ul", undefined, undefined, s);
  for (const t of [
    "Cuadrícula: 1 sprite = 1 matriz de texto; componentes de 16 a 48 px de lado (resistencia 48×16, LED 24×40, pila AA 48×18, pila 9 V 28×48, protoboard 54×44, pod 64×24). Se dibujan solo a escala entera (x1, x2, x3, x4, x6, x8) con image-rendering: pixelated.",
    `Paleta: ${COLORES.length} colores (máximo 28) en src/arte/paleta.ts;`+" un sprite nunca inventa colores. Cada color es una letra; '.' es transparente.",
    "Luz desde arriba-izquierda: brillo en el borde superior e izquierdo, sombra abajo y a la derecha.",
    "Contorno oscuro de 1 px (color k) alrededor de la silueta; se añade con contornear(), no a mano.",
    "Máximo de colores por sprite: 10 (sin contar el contorno) salvo la resistencia y el pod, que pueden llegar a 14 por las bandas y los acentos.",
    "Aspecto de equipo técnico: sin caras, sin ojos, sin mascotas. El pod se distingue por acento y silueta, no por personaje.",
    "Estados: apagado/tenue/encendido/dañado (LED) y dañada/reparada (zona del pod) se distinguen por forma y brillo, no solo por el color (grietas, chispas, testigo verde/rojo).",
    "Archivos: src/arte/paleta.ts (colores), sprites.ts (dibujos y generadores), dibujar.ts (canvas), sprites.test.ts (pruebas), guia.ts + guia-estilo.html (esta página).",
  ]) el("li", undefined, t, ul);
}
