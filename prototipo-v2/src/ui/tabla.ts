import { HEX_COLOR, TABLA_COLORES, explicaColor, infoColor, leerBandas, textoMult, type ColorBanda } from "../colores";
import { ohm } from "./formato";

const cap = (t: string) => t[0]!.toUpperCase() + t.slice(1);
const swatch = (c: ColorBanda) => `<svg class="sw" viewBox="0 0 22 14" aria-hidden="true"><rect x="1" y="1" width="20" height="12" rx="3" fill="${HEX_COLOR[c]}" stroke="#8d9aa6" stroke-width="1"/></svg>`;

const EJEMPLO: ColorBanda[] = ["marrón", "negro", "rojo", "dorado"];

/** Resistencia de ejemplo dibujada con SVG: las bandas llevan un número que remite a la leyenda de debajo. */
function regla(): string {
  const xs = [84, 110, 136, 196];
  const bandas = EJEMPLO.map((c, i) => `<rect x="${xs[i]}" y="22" width="12" height="36" fill="${HEX_COLOR[c]}" stroke="#0006" stroke-width=".5"/>
    <circle cx="${xs[i]! + 6}" cy="78" r="10" fill="none" stroke="#8d9aa6"/><text x="${xs[i]! + 6}" y="82" text-anchor="middle" class="n">${i + 1}</text>`).join("");
  return `<svg class="regla-svg" viewBox="0 0 300 96" role="img" aria-label="Resistencia de ejemplo con las bandas marrón, negro, rojo y dorado, numeradas del 1 al 4">
    <path d="M10 40 H60 M240 40 H290" stroke="#9aa4ad" stroke-width="3"/>
    <rect x="60" y="22" width="180" height="36" rx="14" fill="#d3b27e"/>${bandas}</svg>`;
}

export function htmlTabla(): string {
  const [c1, c2, m, t] = EJEMPLO as [ColorBanda, ColorBanda, ColorBanda, ColorBanda];
  const lec = leerBandas(EJEMPLO)!;
  const filas = TABLA_COLORES.map((c) => `<tr tabindex="0" data-color="${c.nombre}">
      <th scope="row">${swatch(c.nombre)}${cap(c.nombre)}</th>
      <td>${c.digito ?? "—"}</td><td>${c.exp !== null ? textoMult(c.exp) : "—"}</td><td>${c.tol !== null ? `±${c.tol} %` : "—"}</td></tr>`).join("");
  return `<details id="tabla-colores" class="tabla-colores">
    <summary>Tabla de colores de resistencias</summary>
    <div class="tabla-cuerpo">
      <figure class="regla">
        ${regla()}
        <figcaption>
          <ol>
            <li><strong>1.ª cifra:</strong> ${c1} = ${infoColor(c1).digito}</li>
            <li><strong>2.ª cifra:</strong> ${c2} = ${infoColor(c2).digito}</li>
            <li><strong>Multiplicador:</strong> ${m} = ${textoMult(infoColor(m).exp!)}</li>
            <li><strong>Tolerancia:</strong> ${t} = ±${lec.tolerancia} %</li>
          </ol>
          <p class="calculo">Ejemplo: ${c1}-${c2}-${m} → 10 × 100 = ${ohm(lec.ohmios)} (±${lec.tolerancia} %)</p>
        </figcaption>
      </figure>
      <table class="colores-tabla">
        <thead><tr><th>Color</th><th>Cifra</th><th>Multiplicador</th><th>Tolerancia</th></tr></thead>
        <tbody>${filas}</tbody>
      </table>
      <p id="tabla-nota" class="tabla-nota" aria-live="polite">Pase el cursor o haga clic en un color para ver qué significa.</p>
      <p class="nota-ayuda">Protoboard: próximamente</p>
    </div>
  </details>`;
}

/** Resalta la fila del color señalado y explica su significado en una línea. */
export function enlazarTabla(host: HTMLElement) {
  const nota = host.querySelector<HTMLElement>("#tabla-nota")!;
  const elegir = (e: Event) => {
    const tr = (e.target as HTMLElement).closest<HTMLTableRowElement>("tr[data-color]");
    if (!tr) return;
    host.querySelectorAll("tr.sel").forEach((x) => x.classList.remove("sel"));
    tr.classList.add("sel");
    nota.textContent = explicaColor(tr.dataset.color as ColorBanda);
  };
  for (const ev of ["mouseover", "focusin", "click"]) host.addEventListener(ev, elegir);
}
