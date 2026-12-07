import { HEX_COLOR, PALETA, type ColorBanda } from "../colores";

const NOMBRE_BANDA = ["1.ª banda (cifra)", "2.ª banda (cifra)", "3.ª banda (multiplicador)"];
const cap = (t: string) => t[0]!.toUpperCase() + t.slice(1);

/** Selector de color por banda: cada botón lleva muestra de color y el nombre escrito. */
export function htmlPaleta(): string {
  return `<h2>Pintar la resistencia</h2>
    ${PALETA.map((colores, i) => `<div class="banda-fila">
      <span class="etq" id="etq-banda-${i}">${NOMBRE_BANDA[i]}</span>
      <div class="muestras" role="radiogroup" aria-labelledby="etq-banda-${i}">
        ${colores.map((c: ColorBanda) => `<button type="button" role="radio" aria-checked="false" data-banda="${i}" data-color="${c}">
          <svg viewBox="0 0 22 14" aria-hidden="true"><rect x="1" y="1" width="20" height="12" rx="3" fill="${HEX_COLOR[c]}" stroke="#8d9aa6"/></svg><span>${cap(c)}</span></button>`).join("")}
      </div></div>`).join("")}
    <p class="fija">4.ª banda fija: plateado (±10 %).</p>
    <div class="fila leer"><button type="button" id="leer-valor" disabled>Leer valor</button><output id="valor-leido" aria-live="polite"></output></div>`;
}
