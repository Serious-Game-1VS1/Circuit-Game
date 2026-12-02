import { ETIQUETA_CONCEPTO, REPASO_CONCEPTO, type Concepto } from "../evaluacion";
import type { EstadoFase } from "../fases";
import { ETIQUETA_NIVEL, type Nivel, type PuntosConcepto, type PuntosFase } from "../puntaje";
import type { Fase, Pregunta, Reto } from "../retos";

/** Constructores de HTML (cadenas) de la tarjeta de consigna, la barra de fases y la vista de resultados. */
export const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const opciones = (ops: string[], name: string, bloqueada: number | null, correcta?: number) =>
  `<div class="opciones" role="radiogroup">${ops.map((o, i) => `
    <label class="${bloqueada === i ? "elegida" : ""} ${correcta === i ? "es-correcta" : ""}">
      <input type="radio" name="${name}" value="${i}" ${bloqueada === null ? "" : "disabled"} ${bloqueada === i ? "checked" : ""}/> <span>${esc(o)}</span>
    </label>`).join("")}</div>`;

export type Vista =
  | { tipo: "predecir"; guia: string; reto: Reto; n: number; total: number }
  | { tipo: "probar"; reto: Reto; prediccion: number }
  | { tipo: "explicar"; reto: Reto; prediccion: number; hayMas: boolean; rendido?: boolean }
  | { tipo: "trivia"; guia: string; p: Pregunta; n: number; total: number; respuesta: number | null }
  | { tipo: "fin"; fase: Fase; siguiente: Fase | null; puedeSeguir: boolean; puntos: PuntosFase; repasar: Concepto[] };

export function htmlConsigna(v: Vista): string {
  switch (v.tipo) {
    case "predecir":
      return `<p class="guia">${esc(v.guia)}</p>
        <h2>Reto ${v.reto.id} (${v.n} de ${v.total}) · ${esc(v.reto.titulo)}</h2>
        <p>${esc(v.reto.situacion)}</p>
        <p class="etapa">1 · Predecir</p>
        <p><strong>${esc(v.reto.pregunta)}</strong></p>
        ${opciones(v.reto.opciones, "op", null)}
        <p class="nota-ayuda">El circuito se activa cuando confirme su respuesta. Puede hacer clic en las piezas para ver su ficha técnica.</p>
        <button type="button" class="primario" data-accion="confirmar" disabled>Confirmar predicción</button>`;
    case "probar":
      return `<h2>Reto ${v.reto.id} · ${esc(v.reto.titulo)}</h2>
        <p class="etapa">2 · Probar</p>
        <p class="tu-prediccion">Su predicción: «${esc(v.reto.opciones[v.prediccion]!)}»</p>
        <p>${esc(v.reto.probar)}</p>
        ${v.reto.prueba === "colocar"
          ? `<button type="button" data-accion="colocar" id="btn-colocar">Colocar en el circuito</button> <span id="msg-verificar" class="msg" aria-live="polite"></span>`
          : v.reto.verificar ? `<button type="button" data-accion="verificar" id="btn-verificar">Verificar</button> <span id="msg-verificar" class="msg" aria-live="polite"></span>` : ""}
        <div class="fila"><button type="button" class="primario" data-accion="explicar" id="btn-explicar" disabled>Ver explicación</button>
        ${v.reto.verificar ? `<button type="button" data-accion="continuar-sin-lograr" id="btn-continuar" hidden>Ver explicación y continuar</button>` : ""}</div>`;
    case "explicar": {
      const ok = v.prediccion === v.reto.correcta;
      return `<h2>Reto ${v.reto.id} · ${esc(v.reto.titulo)}</h2>
        <p class="etapa">3 · Explicar</p>
        <p class="resultado ${ok ? "ok" : "mal"}"><strong>${ok ? "Predicción correcta." : "Predicción incorrecta."}</strong> ${ok ? "" : `Su respuesta: «${esc(v.reto.opciones[v.prediccion]!)}». `}Respuesta correcta: «${esc(v.reto.opciones[v.reto.correcta]!)}».</p>
        ${v.rendido ? `<p class="resultado mal"><strong>No se logró el objetivo de la prueba.</strong> Quedó registrado como no acertado; estas son las cifras del caso para repasarlo.</p>` : ""}
        ${v.reto.explicar().map((t) => `<p>${esc(t)}</p>`).join("")}
        <button type="button" class="primario" data-accion="siguiente">${v.hayMas ? "Continuar" : "Terminar fase"}</button>`;
    }
    case "trivia": {
      const resp = v.respuesta;
      const ok = resp === v.p.correcta;
      return `<p class="guia">${esc(v.guia)}</p>
        <h2>Trivia ${v.n} de ${v.total}</h2>
        <p><strong>${esc(v.p.pregunta)}</strong></p>
        ${opciones(v.p.opciones, "tr", resp, resp === null ? undefined : v.p.correcta)}
        ${resp === null
          ? `<button type="button" class="primario" data-accion="responder-trivia" disabled>Responder</button>`
          : `<p class="resultado ${ok ? "ok" : "mal"}"><strong>${ok ? "Correcto." : "Incorrecto."}</strong> ${esc(v.p.explicacion)}</p>
             <button type="button" class="primario" data-accion="siguiente">Continuar</button>`}`;
    }
    case "fin": {
      const sig = v.siguiente && !v.siguiente.proximamente ? v.siguiente : null;
      return `<h2>Cierre de la fase ${v.fase.id} · ${esc(v.fase.titulo)}</h2>
        <p class="puntos-fase"><strong>${v.puntos.puntos} de ${v.puntos.max} puntos</strong></p>
        <table class="resumen"><thead><tr><th>Concepto</th><th>Puntos</th><th>Nivel</th></tr></thead><tbody>
          ${v.puntos.porConcepto.map((c) => `<tr><td>${esc(ETIQUETA_CONCEPTO[c.concepto])}</td><td>${c.puntos} / ${c.max}</td><td>${chipNivel(c.nivel)}</td></tr>`).join("")}
        </tbody></table>
        ${v.repasar.length
          ? v.repasar.map((c) => `<p class="repasar">Conviene repasar: <strong>${esc(ETIQUETA_CONCEPTO[c])}</strong>: ${esc(REPASO_CONCEPTO[c])}</p>`).join("")
          : `<p class="nota-ayuda">Ningún concepto queda por repasar en esta fase.</p>`}
        <p class="nota-ayuda">Los puntos suman la predicción acertada, los pocos intentos al probar y la trivia. Consultar fichas o la tabla de colores no resta puntos.</p>
        <div class="fila">
          ${sig
            ? `<button type="button" class="primario" data-accion="ir-fase" data-fase="${sig.id}" ${v.puedeSeguir ? "" : "disabled"}>Continuar a la fase ${sig.id}</button>`
            : `<button type="button" class="primario" data-accion="ver-resultados">Ver resultados</button>`}
          <button type="button" data-accion="repetir">Repetir la fase</button>
        </div>`;
    }
  }
}

const chipNivel = (n: Nivel | null) => (n ? `<span class="nivel n-${n}">${ETIQUETA_NIVEL[n]}</span>` : `<span class="nivel">Sin datos</span>`);

const TXT_ESTADO: Record<EstadoFase, string> = {
  bloqueada: "Bloqueada", disponible: "Disponible", actual: "Actual", completada: "Completada", proximamente: "Próximamente",
};

export function htmlFases(fases: readonly Fase[], estados: readonly EstadoFase[]): string {
  return fases.map((f, i) => {
    const e = estados[i]!;
    const cerrada = e === "bloqueada" || e === "proximamente";
    return `<li><button type="button" class="fase fase-${e}" data-fase="${f.id}" ${cerrada ? "disabled" : ""} ${e === "actual" ? 'aria-current="step"' : ""}>
      <span class="num">${e === "completada" ? "✓" : f.id}</span>
      <span class="txt"><strong>${esc(f.titulo)}</strong><small>${TXT_ESTADO[e]}</small></span></button></li>`;
  }).join("");
}

export interface DatosResultados {
  fases: { id: number; titulo: string; puntos: number; max: number; completa: boolean }[];
  conceptos: { concepto: Concepto; aciertos: number; intentos: number; pistas: number; puntos: PuntosConcepto }[];
  total: number;
}

export function htmlResultados(d: DatosResultados): string {
  const suma = d.fases.reduce((a, f) => a + f.puntos, 0), maxSuma = d.fases.reduce((a, f) => a + f.max, 0);
  return `<h2>Resultados</h2>
    <div class="tabla-scroll"><table><thead><tr><th>Fase</th><th>Puntos</th><th>Estado</th></tr></thead><tbody>
    ${d.fases.map((f) => `<tr><td>${f.id} · ${esc(f.titulo)}</td><td>${f.puntos} / ${f.max}</td><td>${f.completa ? "Completada" : "Pendiente"}</td></tr>`).join("")}
    <tr class="total"><td>Total</td><td>${suma} / ${maxSuma}</td><td></td></tr>
    </tbody></table></div>
    <div class="tabla-scroll"><table><thead><tr><th>Concepto</th><th>Puntos</th><th>Nivel</th><th>Aciertos / intentos</th><th>Pistas usadas</th></tr></thead><tbody>
    ${d.conceptos.map((r) => `<tr><td>${esc(ETIQUETA_CONCEPTO[r.concepto])}</td><td>${r.puntos.respuestas ? `${r.puntos.puntos} / ${r.puntos.max}` : "—"}</td><td>${chipNivel(r.puntos.nivel)}</td><td>${r.aciertos} / ${r.intentos}${r.intentos ? ` (${Math.round((100 * r.aciertos) / r.intentos)} %)` : ""}</td><td>${r.pistas}</td></tr>`).join("")}
    </tbody></table></div>
    <p class="nota-ayuda">${d.total ? `${d.total} respuestas registradas en este navegador.` : "Aún no hay respuestas registradas."}</p>
    <div class="fila"><button type="button" data-accion="borrar-resultados" ${d.total ? "" : "disabled"}>Borrar resultados</button><button type="button" class="primario" data-accion="cerrar-resultados">Cerrar</button></div>`;
}
