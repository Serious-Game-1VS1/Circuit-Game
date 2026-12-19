/**
 * Patrón común de fallo y acierto (boceto Figma «Boceto: fallo y acierto»): se ve en la placa → gag → tarjeta con el porqué → una sola instrucción.
 * La tarjeta va al pie del reto, en el sitio de lo marcado `data-cede`: nunca encima de la placa. Para todas las mecánicas.
 */
import "./resultado.css";

export interface Resultado {
  tipo: "fallo" | "acierto";
  titulo: string;
  /** El porqué, siempre a la vista; sin decir la solución. */
  porque: string;
  boton: string;
  alTocar: () => void;
  /** Solo dibuja la barra de cuenta atrás: quien pone la tarjeta es quien avanza. */
  autoMs?: number;
}

/** Pone la tarjeta al final de `seccion` (columna flex del reto) y le da el foco; devuelve cómo quitarla. */
export function ponTarjeta(seccion: HTMLElement, r: Resultado): () => void {
  seccion.querySelector(":scope>.res")?.remove();
  const c = document.createElement("div"), desde = performance.now();
  c.className = `res res-${r.tipo}`; c.setAttribute("role", "status");
  c.innerHTML = `<b></b><p></p><button type="button"></button>${r.autoMs ? `<i style="--ms:${r.autoMs}ms"></i>` : ""}`;
  c.querySelector("b")!.textContent = `${r.tipo === "fallo" ? "✗" : "✓"} ${r.titulo}`;
  c.querySelector("p")!.textContent = r.porque;
  const b = c.querySelector("button")!;
  b.textContent = r.boton;
  b.onclick = () => { if (performance.now() - desde > 400) r.alTocar(); }; // sale donde estaban los botones: un toque que iba a ellos no la salta
  seccion.append(c); seccion.classList.add("con-tarjeta");
  b.focus({ preventScroll: true });
  return () => { c.remove(); seccion.classList.remove("con-tarjeta"); };
}

/** true solo la primera vez que se pide `clave` en este dispositivo (la mano que enseña el gesto). */
export function primeraVez(clave: string): boolean {
  try {
    if (localStorage.getItem(clave)) return false;
    localStorage.setItem(clave, "1");
  } catch { /* sin almacenamiento: se enseña igual */ }
  return true;
}

/** Mano pixel que arrastra de `de` a `a` (unidades de la escena SVG). No toca: los toques pasan a la placa. */
export const manoSvg = (de: readonly number[], a: readonly number[]) =>
  `<g class="mano" aria-hidden="true" transform="translate(${de[0]} ${de[1]})" style="--dx:${a[0]! - de[0]!}px;--dy:${a[1]! - de[1]!}px"><g><path d="M-4 0h8v12h4v4h4v4h4v16h-4v6h-16v-6h-4v-6h-4v-8h4v4h4z" fill="#fff" stroke="#05070f" stroke-width="3"/></g></g>`;
/** La mano que toca el punto `p` (se acerca desde abajo a la derecha). */
export const toqueSvg = ([x, y]: readonly number[]) => manoSvg([x! + 14, y! + 18], [x!, y!]);
/** La misma mano sobre un elemento HTML (px desde su esquina): arrastra de `de` a `a`; sin ellos, un toque. Devuelve cómo quitarla. */
export function manoEn(el: HTMLElement, de?: readonly number[], a?: readonly number[]): () => void {
  el.style.position = "relative";
  el.insertAdjacentHTML("beforeend", `<svg class="sobre" aria-hidden="true">${de ? manoSvg(de, a!) : toqueSvg([el.clientWidth * 0.75, el.clientHeight * 0.4])}</svg>`);
  const s = el.lastElementChild!;
  return () => s.remove();
}
