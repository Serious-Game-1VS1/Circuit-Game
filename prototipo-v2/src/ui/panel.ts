import { I_DANO, P_DANO_R, P_MAX_R, type Causa, type EstadoLed, type ResultadoSerie } from "../engine";
import { amp, num, volt, watt } from "./formato";
import type { Estado } from "./tipos";

export const ETIQUETA: Record<EstadoLed, string> = {
  "sin-corriente": "Sin corriente",
  bajo: "Brillo bajo",
  correcto: "Brillo correcto (10–20 mA)",
  excesivo: "Corriente excesiva",
  danado: "LED dañado",
};

const CAUSA: Record<Exclude<Causa, null | "danado">, string> = {
  "r-danada": "La resistencia está quemada: el circuito está abierto y no circula corriente. Toda la tensión de la fuente cae en ella.",
  puente: "Un cable en paralelo con el LED lo cortocircuita: la corriente pasa por el cable y el LED queda sin tensión.",
  inverso: "El LED está en polarización inversa (ánodo hacia el borne −): el diodo no conduce y toda la tensión cae en él.",
  "bajo-vf": "La tensión de la fuente no supera la tensión directa (Vf) del LED: no entra en conducción.",
};

function explicacion(s: Estado, r: ResultadoSerie): string {
  switch (r.estado) {
    case "sin-corriente": return CAUSA[r.causa as keyof typeof CAUSA];
    case "bajo": return "El LED conduce pero con menos de 10 mA emite poca luz.";
    case "correcto": return "La corriente está en el rango nominal de funcionamiento de un LED indicador.";
    case "excesivo": return "Sobre 20 mA el LED se calienta y acorta su vida útil; el límite absoluto típico es 30 mA.";
    case "danado":
      return s.ledDañado
        ? `La corriente alcanzó ${amp(s.corrienteDano)} y superó los ${amp(I_DANO)}: la unión se degradó y ya no conduce. Pulse «Reemplazar LED».`
        : `La corriente supera los ${amp(I_DANO)}: la unión se degrada.`;
  }
}

export function renderPanel(host: HTMLElement, s: Estado, r: ResultadoSerie, vf: number) {
  const conduce = r.corriente > 0;
  const i = !conduce ? "I = 0 A (circuito abierto)"
    : r.causa === "puente" ? `I = V / R = ${num(s.vFuente, 1)} / ${num(s.ohmios, 0)} = ${amp(r.corriente)}`
    : `I = (${num(s.vFuente, 1)} − ${num(vf, 1)}) / ${num(s.ohmios, 0)} = ${amp(r.corriente)}`;
  const p = conduce ? `P = I² · R = (${num(r.corriente, 4)} A)² · ${num(s.ohmios, 0)} Ω = ${watt(r.potenciaR)}` : "P = 0 W";
  const aviso = s.resDañada
    ? `<p class="aviso peligro">La resistencia disipó ${watt(s.potenciaDano)}, más de ${watt(P_DANO_R)}: se sobrecalentó y se quemó. Pulse «Reemplazar resistencia».</p>`
    : r.estadoR === "sobrecalentada"
      ? `<p class="aviso peligro">La resistencia disipa ${watt(r.potenciaR)}, más de ${watt(P_DANO_R)}: se sobrecalienta y se quemará.</p>`
      : s.pNominal !== P_MAX_R
        ? (r.potenciaR > s.pNominal ? `<p class="aviso">Aviso: la resistencia disipa ${watt(r.potenciaR)}, por encima de su potencia nominal de ${watt(s.pNominal)} (1/8 W).</p>` : "")
        : r.estadoR === "caliente"
        ? `<p class="aviso">Aviso: la resistencia disipa ${watt(r.potenciaR)}, por encima de su potencia nominal de ${watt(P_MAX_R)} (1/4 W). Se calienta y podría dañarse a partir de ${watt(P_DANO_R)}.</p>` : "";
  const etiqueta = r.causa === "puente" ? "LED en cortocircuito" : r.causa === "r-danada" ? "Resistencia quemada" : ETIQUETA[r.estado];
  const claseEstado = r.causa === "r-danada" ? "danado" : r.estado;
  host.innerHTML = `
    <h2>Ley de Ohm</h2>
    <dl class="medidas">
      <div><dt>V fuente</dt><dd>${volt(s.vFuente)}</dd></div>
      <div><dt>Vf del LED</dt><dd>${volt(vf)}</dd></div>
      <div><dt>V en el LED</dt><dd>${volt(r.vLed)}</dd></div>
      <div><dt>V en R</dt><dd>${volt(r.vR)}</dd></div>
      <div><dt>Corriente I</dt><dd>${amp(r.corriente)}</dd></div>
      <div><dt>Potencia en R</dt><dd>${watt(r.potenciaR)}</dd></div>
    </dl>
    <p class="formula">${i}</p>
    <p class="formula">${p}</p>
    <p class="estado e-${claseEstado}"><strong>${etiqueta}</strong></p>
    <p class="explica">${explicacion(s, r)}</p>
    ${aviso}`;
}
