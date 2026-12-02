/** Sprites pixel-art de cada pieza según el estado del circuito. Los canvas se dibujan a x1 y el CSS los escala por un entero (--e). */
import { dibujarSprite } from "../arte/dibujar";
import { BANDA, type NombreBanda } from "../arte/paleta";
import { cableRecto, led, pila9V, pilaAA, resistencia, type EstadoLedSprite, type Sprite } from "../arte/sprites";
import { bandas, type ResultadoSerie } from "../engine";
import type { Estado, Pieza } from "./tipos";

/** Canvas x1 con su tamaño en variables CSS (`--w`, `--h`); la escala entera la pone el contenedor con `--e`. */
export function lienzo(sprite: Sprite): HTMLCanvasElement {
  const c = dibujarSprite(sprite, 1);
  c.classList.add("spr");
  c.style.setProperty("--w", String(c.width));
  c.style.setProperty("--h", String(c.height));
  c.setAttribute("aria-hidden", "true");
  return c;
}

/** Cambia el contenido de `host` solo si la clave es otra (evita redibujar en cada render). */
export function poner(host: HTMLElement, clave: string, crear: () => Sprite) {
  if (host.dataset.clave === clave) return;
  host.dataset.clave = clave;
  host.replaceChildren(lienzo(crear()));
}

const nombreBanda = (c: string | null | undefined): NombreBanda | null => {
  const n = c?.replace("ó", "o");
  return n && n in BANDA ? (n as NombreBanda) : null;
};

/** ≤ 1,5 V: pila AA; 9 V: pila de 9 V; otras tensiones: pila de 9 V sin rótulo (la tensión se escribe aparte). */
export function bateria(v: number): { clave: string; sprite: () => Sprite } {
  if (v <= 1.5) return { clave: "aa", sprite: pilaAA };
  if (v === 9) return { clave: "9v", sprite: () => pila9V() };
  return { clave: "9v-libre", sprite: () => pila9V(false) };
}

/** Bandas en vivo (null = sin pintar); la 4.ª es la tolerancia. */
export function bandasVivas(s: Estado): (NombreBanda | null)[] {
  return (s.bandas ?? (s.ohmios < 1e11 ? bandas(s.ohmios) : [])).map(nombreBanda);
}
export function resistenciaFisica(s: Estado, quemada: boolean): { clave: string; sprite: () => Sprite } {
  const b = bandasVivas(s);
  return { clave: `${b.join(",")}${quemada ? "-q" : ""}`, sprite: () => resistencia(b, quemada) };
}

/** Estado visible del LED: dañado, con brillo (bajo = tenue) o apagado. */
export function estadoLedFisico(s: Estado, r: ResultadoSerie, activo: boolean): EstadoLedSprite {
  if (activo && r.estado === "danado" && !s.ledPuenteado) return "danado";
  if (!activo || r.corrienteLed <= 0) return "apagado";
  return r.estado === "bajo" ? "tenue" : "encendido";
}
export const ledFisico = (s: Estado, r: ResultadoSerie, activo: boolean) => {
  const e = estadoLedFisico(s, r, activo);
  return { clave: `${s.color}-${e}`, sprite: () => led(s.color, e), estado: e };
};

/** Cable rojo que se muestra sobre las patas del LED cuando está en cortocircuito (clipado a 12 px de ancho). */
export const spriteCable = () => cableRecto("rojo");

/** Sprite de una pieza para su ficha técnica. */
export function spriteDePieza(p: Pieza, s: Estado, r: ResultadoSerie, activo: boolean): { clave: string; sprite: () => Sprite } {
  if (p === "bateria") { const b = bateria(s.vFuente); return { clave: `bat-${b.clave}`, sprite: b.sprite }; }
  if (p === "resistencia") { const q = resistenciaFisica(s, activo && s.resDañada); return { clave: `res-${q.clave}`, sprite: q.sprite }; }
  const l = ledFisico(s, r, activo);
  return { clave: `led-${l.clave}`, sprite: l.sprite };
}
