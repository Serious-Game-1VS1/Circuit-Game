/** Franja superior: el pod sobre una pista de 3 hitos. Solo se dibuja lo que dicta `EstadoPodJuego`; sin tiempo, rival ni bucles. */
import { CHECK, hitoBateria, hitoLuces, hitoResistencia, pod, type EstadosPod } from "../arte/sprites";
import { descripcionPod, type EstadoPodJuego } from "../pod";
import { lienzo } from "./piezas";

export interface OpcionesFranja {
  variante: number;
  plegada: boolean;
  alCambiarPod(): void;
  alPlegar(plegada: boolean): void;
}

const HITOS = [
  { nombre: "Luces y diodos", sprite: hitoLuces },
  { nombre: "Batería", sprite: hitoBateria },
  { nombre: "Resistencia y placa", sprite: hitoResistencia },
];

export function crearFranja(host: HTMLElement, op: OpcionesFranja) {
  let variante = op.variante;
  let estado: EstadoPodJuego | null = null;
  let zonasPrevias = "";

  host.className = "franja";
  host.setAttribute("role", "group");
  host.innerHTML = `
    <div class="franja-pista" aria-hidden="true">
      <span class="linea"></span><span class="progreso"></span>
      ${HITOS.map((h, i) => `<span class="hito" data-i="${i}" title="${h.nombre}"><span class="hito-img"></span><span class="marca"></span></span>`).join("")}
      <span class="pod-caja"></span>
    </div>
    <span class="pod-mini" aria-hidden="true"></span>
    <div class="franja-ctl">
      <button type="button" class="enlace" data-a="cambiar">Cambiar pod</button>
      <button type="button" class="enlace" data-a="plegar"></button>
    </div>`;
  const q = <T extends HTMLElement>(s: string) => host.querySelector<T>(s)!;
  const caja = q(".pod-caja"), mini = q(".pod-mini"), btnPlegar = q<HTMLButtonElement>("[data-a=plegar]");

  host.querySelectorAll<HTMLElement>(".hito").forEach((h, i) => {
    h.querySelector(".hito-img")!.appendChild(lienzo(HITOS[i]!.sprite()));
    h.querySelector(".marca")!.appendChild(lienzo(CHECK));
  });

  const plegar = (p: boolean) => {
    host.classList.toggle("plegada", p);
    btnPlegar.textContent = p ? "Mostrar pod" : "Plegar";
    btnPlegar.setAttribute("aria-expanded", String(!p));
    btnPlegar.setAttribute("aria-label", p ? "Mostrar la franja del pod" : "Plegar la franja del pod");
  };
  plegar(op.plegada);
  q("[data-a=cambiar]").addEventListener("click", () => op.alCambiarPod());
  btnPlegar.addEventListener("click", () => { const p = !host.classList.contains("plegada"); plegar(p); op.alPlegar(p); });

  function dibujar(animar: boolean) {
    if (!estado) return;
    const zonas = estado.zonas as unknown as EstadosPod;
    caja.replaceChildren(lienzo(pod(variante, zonas)));
    mini.replaceChildren(lienzo(pod(variante, zonas)));
    if (animar) { caja.classList.remove("cambia"); void caja.offsetWidth; caja.classList.add("cambia"); }
  }

  return {
    actualizar(e: EstadoPodJuego) {
      estado = e;
      const claveZonas = e.zonas.join();
      host.style.setProperty("--p", String(e.progreso));
      HITOS.forEach((_, i) => {
        const hito = q(`.hito[data-i="${i}"]`);
        hito.style.setProperty("--p", String(e.hitos[i] ?? 0));
        hito.classList.toggle("hecho", e.zonas[i] === "reparada");
      });
      host.setAttribute("aria-label", descripcionPod(e));
      dibujar(zonasPrevias !== "" && zonasPrevias !== claveZonas);
      zonasPrevias = claveZonas;
    },
    cambiarVariante(v: number) { variante = v; dibujar(false); },
    variante: () => variante,
  };
}
