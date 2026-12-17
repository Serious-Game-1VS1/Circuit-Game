/**
 * PC con puerto USB y cable que el jugador ARRASTRA (ratón o tacto) hasta el módulo USB del circuito. Enchufado: piloto encendido y 5 V.
 * Se dibuja dentro de un <svg> del reto (coordenadas de su viewBox). La geometría pura se prueba en test/usb.test.ts.
 */
import { RAMPAS } from "../paleta";
import { cablePx, rejilla } from "./compuertaPx";
import { TOQUE_PX } from "./gestos";

/** Distancia (unidades del viewBox) a la que el enchufe «entra» en el puerto. */
export const RADIO_ENCHUFE = 44;
/** Al arrastrar, el enchufe sube esto (viewBox) sobre el punto de agarre: el dedo no tapa ni el enchufe ni el módulo. */
export const SUBE_USB = 30;
/** Px que hay que mover el dedo para que cuente como arrastre: el enchufe puesto pide más, porque tocarlo es sacarlo. */
export const umbralArrastre = (estaba: boolean) => (estaba ? 30 : TOQUE_PX);
/** Zona táctil mínima del enchufe, en píxeles de pantalla. */
export const ZONA_PX = 44;
export interface Punto { x: number; y: number }
export const encaja = (p: Punto, puerto: Punto, radio = RADIO_ENCHUFE) => Math.hypot(p.x - puerto.x, p.y - puerto.y) <= radio;
/** Curva del cable desde el puerto de la PC hasta el enchufe (punta abajo en (x, y)). */
export const rutaCable = (pc: Punto, x: number, y: number) => `M${pc.x},${pc.y} C${pc.x + 60},${pc.y + 10} ${x},${y - 22 - 70} ${x},${y - 22}`;
/** Radio del área táctil en unidades del viewBox para que mida ZONA_PX en pantalla (`escala` = px por unidad). */
/** Al soltar: entra si cae en el puerto, salvo que ya estaba puesto y fue solo un toque (tocar el enchufe puesto lo saca). */
export const reenchufa = (cerca: boolean, estaba: boolean, movido: boolean) => cerca && (!estaba || movido);
export const radioTactil = (escala: number) => Math.max(26, ZONA_PX / 2 / (escala || 1));

const T = (x: number, y: number, s: string, c: string, z = 10) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${z}" font-family="monospace" font-weight="700" fill="${c}">${s}</text>`;
/** La PC (pantalla, teclado y puerto): `pc` es la salida del puerto; el dibujo ocupa ~124×76 hacia arriba y a la izquierda. */
export const pcSvg = (pc: Punto, on: boolean, lectura = "USB conectado") => `<g transform="translate(${pc.x - 129} ${pc.y - 76})" shape-rendering="crispEdges"><rect x="22" y="14" width="98" height="56" fill="#2a3150" stroke="#05070f" stroke-width="3"/><rect x="28" y="20" width="86" height="44" fill="#10243a"/>${T(71, 40, "PC", "#6fe0a0", 14)}${on && lectura !== "USB conectado" ? T(71, 56, lectura, "#ffe27a", 12) : T(71, 56, on ? lectura : "USB · 5 V", "#9fb0e6")}<path d="M10 70H132V82H10Z" fill="#6b7280" stroke="#05070f" stroke-width="3"/><rect x="124" y="72" width="10" height="8" fill="#111" stroke="#c0c7d1" stroke-width="1.5"/></g>`;
/** Curva corta del boceto de reparación (el cable cae desde la PC sin cruzar la placa). */
export const curvaUsb = (pc: Punto, x: number, y: number) => `M${pc.x},${pc.y} C${pc.x + 30},${pc.y + 4} ${x + 30},${y - 52} ${x},${y - 22}`;
/** Módulo USB del circuito: ranura en `puerto` y piloto verde si hay corriente; `pide` lo enmarca parpadeando. */
export const moduloSvg = (puerto: Punto, on: boolean, pide = false) => `<g transform="translate(${puerto.x} ${puerto.y})" shape-rendering="crispEdges">${pide ? `<rect class="pide" x="-28" y="-14" width="56" height="40" fill="none" stroke="${RAMPAS.ui.luz}" stroke-width="2.5" stroke-dasharray="6 5"/>` : ""}<rect x="-22" y="-8" width="44" height="30" fill="#233a5c" stroke="#05070f" stroke-width="3"/><rect x="-12" y="-5" width="24" height="8" fill="#05070f"/><rect x="14" y="12" width="6" height="6" fill="${on ? "#5cff8a" : "#3a4660"}"/>${T(-4, 17, "USB", "#9fb0e6", 9)}</g>`;
const enchufe = (x: number, y: number, r: number, pulso: boolean) => `<g data-usb transform="translate(${x} ${y})"><rect x="-10" y="-22" width="20" height="16" fill="#9aa3b2" stroke="#111" stroke-width="2.5" pointer-events="none"/><rect x="-7" y="-6" width="14" height="6" fill="#e5e7eb" stroke="#111" stroke-width="1.5" pointer-events="none"/>${pulso ? `<rect x="${-r}" y="${-12 - r}" width="${2 * r}" height="${2 * r}" fill="none" stroke="#ffd23f" stroke-width="3" stroke-dasharray="6 4" pointer-events="none"/>` : ""}<circle cx="0" cy="-12" r="${r}" fill="#0000" style="cursor:grab;touch-action:none"/></g>`;

export interface OpcionesUsb {
  /** Dónde está la ranura del módulo (el enchufe queda con la punta en este punto). */
  puerto: Punto;
  /** Salida del puerto de la PC. */
  pc: Punto;
  /** Posición del enchufe suelto al empezar. */
  suelto?: Punto;
  /** Límites del arrastre (viewBox). */
  limites?: { x0: number; y0: number; x1: number; y1: number };
  conectado?: boolean;
  /** Pantalla de la PC enchufada (p. ej. «5 V · 15 mA»); por defecto «USB conectado». */
  lectura?(): string;
  /** El módulo pide el cable (marco que parpadea). */
  pide?(): boolean;
  /** Camino del cable; por defecto `rutaCable`. */
  ruta?: typeof rutaCable;
  /** Sin el rótulo «Arrastra el cable USB al módulo». */
  sinRotulo?: boolean;
  alConectar(): void;
  alDesconectar(): void;
}
export interface Usb { conectado(): boolean; /** Señala el enchufe puesto (marco que parpadea y flecha «TOCA»): se quita al sacarlo. */ llama(): void; /** Enchufa o desenchufa por código (p. ej. el LED se quemó) sin llamar a los callbacks. */ poner(c: boolean): void; /** Vuelve a dibujar (lectura de la PC). */ repinta(): void; destruir(): void }

/** Dibuja PC, módulo y cable dentro de `svg` y atiende el arrastre. Al agarrar el enchufe ya conectado se desconecta. */
export function montarUsb(svg: SVGSVGElement, o: OpcionesUsb): Usb {
  const g = document.createElementNS("http://www.w3.org/2000/svg", "g"), lim = o.limites ?? { x0: 24, y0: 40, x1: 351, y1: 300 };
  let on = !!o.conectado, aviso = false, cerca = false, pos: Punto = on ? o.puerto : o.suelto ?? { x: o.puerto.x + 110, y: o.puerto.y - 60 };
  const aSvg = (ev: { clientX: number; clientY: number }) => { const m = svg.getScreenCTM(); const p = m ? new DOMPoint(ev.clientX, ev.clientY).matrixTransform(m.inverse()) : new DOMPoint(ev.clientX, ev.clientY); return { x: p.x, y: p.y }; };
  const pinta = () => {
    const n = (o.ruta ?? rutaCable)(o.pc, pos.x, pos.y).match(/-?[\d.]+/g)!.map(Number), r = radioTactil(svg.getScreenCTM()?.a ?? 1);
    // la curva del cable, en cuadrados sobre la rejilla del pixel-art (como los cables de compuertaPx)
    const cable = cablePx(rejilla(Array.from({ length: 161 }, (_, i) => { const t = i / 160, u = 1 - t; return [0, 1].map((k) => u * u * u * n[k]! + 3 * u * u * t * n[2 + k]! + 3 * u * t * t * n[4 + k]! + t * t * t * n[6 + k]!); })), "#d8dde6", "");
    g.innerHTML = `${pcSvg(o.pc, on, o.lectura?.())}${moduloSvg(o.puerto, on, !on && (cerca || !!o.pide?.()))}${cable}${enchufe(pos.x, pos.y, r, !on || aviso)}${on && aviso ? `<g class="pide" pointer-events="none"><path d="M${pos.x + 16} ${pos.y - 12}l12 -8v5h14v6h-14v5z" fill="#ffd23f" stroke="#05070f" stroke-width="1.5"/><text x="${pos.x + 46}" y="${pos.y - 8}" font-size="11" font-family="monospace" font-weight="700" fill="#ffd23f" stroke="#05070f" stroke-width="3" paint-order="stroke">TOCA</text></g>` : ""}${on || o.sinRotulo ? "" : T(o.pc.x + 70, o.pc.y + 40, "Arrastra el cable USB al módulo", "#ffd23f", 10)}`;
  };
  const baja = (e: Event) => {
    const ev = e as PointerEvent;
    if (!(ev.target as Element).closest("[data-usb]")) return;
    ev.preventDefault();
    const estaba = on, x0 = ev.clientX, y0 = ev.clientY, a0 = aSvg(ev), p0 = pos; let movido = false;
    if (on) { on = aviso = false; o.alDesconectar(); }
    // el enchufe no salta al dedo: conserva el punto de agarre y, al arrastrar, sube para verse sobre el dedo; el módulo se enmarca al tenerlo a tiro
    const mv = (m: PointerEvent) => {
      movido ||= Math.hypot(m.clientX - x0, m.clientY - y0) > umbralArrastre(estaba);
      if (!movido) return;
      const p = aSvg(m); pos = { x: Math.max(lim.x0, Math.min(lim.x1, p0.x + p.x - a0.x)), y: Math.max(lim.y0, Math.min(lim.y1, p0.y + p.y - a0.y - SUBE_USB)) };
      cerca = encaja(pos, o.puerto); pinta();
    };
    const sube = (u: PointerEvent) => {
      removeEventListener("pointermove", mv); removeEventListener("pointerup", sube); removeEventListener("pointercancel", sube);
      const entra = u.type === "pointerup" ? reenchufa(movido ? encaja(pos, o.puerto) : encaja(p0, o.puerto), estaba, movido) : estaba; // cancelado por el sistema: queda como estaba
      cerca = false;
      if (entra) { on = true; pos = o.puerto; o.alConectar(); }
      else pos = o.suelto ?? { x: o.puerto.x + 110, y: o.puerto.y - 60 }; // suelto en cualquier sitio tapaba rótulos (120 Ω, mA): vuelve a su sitio
      pinta();
    };
    addEventListener("pointermove", mv); addEventListener("pointerup", sube); addEventListener("pointercancel", sube); pinta();
  };
  g.addEventListener("pointerdown", baja);
  svg.append(g); pinta();
  return { conectado: () => on, llama() { aviso = true; pinta(); }, poner(c) { on = c; aviso = false; pos = c ? o.puerto : o.suelto ?? { x: o.puerto.x + 110, y: o.puerto.y - 60 }; pinta(); }, repinta: pinta, destruir: () => g.remove() };
}
