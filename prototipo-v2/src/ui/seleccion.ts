/** Pantalla de elección de pod (solo apariencia): tres variantes a x4 y un botón. */
import { pod, TODO_REPARADO, VARIANTES_POD } from "../arte/sprites";
import { lienzo } from "./piezas";

export function crearSeleccion(dlg: HTMLDialogElement, alElegir: (v: number) => void) {
  let obligatoria = true;
  dlg.addEventListener("cancel", (e) => { if (obligatoria) e.preventDefault(); }); // la primera vez no se puede cerrar con Esc

  return {
    /** `actual` queda marcado; `cambio` = ya había uno elegido (se puede cancelar). */
    abrir(actual: number, cambio: boolean) {
      obligatoria = !cambio;
      dlg.innerHTML = `
        <h2 id="sel-titulo">Elija su pod</h2>
        <p>La elección solo cambia el aspecto del pod. Los retos y los puntos son los mismos para todos.</p>
        <div class="pods" role="radiogroup" aria-labelledby="sel-titulo">
          ${VARIANTES_POD.map((v, i) => `<label class="pod-op"><input type="radio" name="pod" value="${i}" ${i === actual ? "checked" : ""}/>
            <span class="pod-img"></span><span class="pod-nombre">${v.nombre}</span></label>`).join("")}
        </div>
        <div class="fila fin">
          ${cambio ? '<button type="button" data-a="cancelar">Cancelar</button>' : ""}
          <button type="button" class="primario" data-a="ok">${cambio ? "Guardar" : "Comenzar"}</button>
        </div>`;
      dlg.querySelectorAll<HTMLElement>(".pod-img").forEach((e, i) => e.appendChild(lienzo(pod(i, TODO_REPARADO))));
      const elegido = () => Number(dlg.querySelector<HTMLInputElement>("input:checked")?.value ?? actual);
      dlg.querySelector("[data-a=ok]")!.addEventListener("click", () => { dlg.close(); alElegir(elegido()); });
      dlg.querySelector("[data-a=cancelar]")?.addEventListener("click", () => dlg.close());
      if (!dlg.open) dlg.showModal();
      dlg.querySelector<HTMLInputElement>("input:checked")?.focus();
    },
  };
}
