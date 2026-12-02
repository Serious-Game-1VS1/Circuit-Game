import { LED_VF, bandas } from "../engine";
import { num, ohm, volt } from "./formato";
import type { Estado, Pieza } from "./tipos";

/** Ficha técnica de la pieza elegida, con su equivalente en el laboratorio real. */
export function ficha(p: Pieza, s: Estado): { titulo: string; lineas: string[] } {
  switch (p) {
    case "bateria":
      return {
        titulo: "Batería (fuente de tensión continua)",
        lineas: [
          `Tensión ajustada: ${volt(s.vFuente)}. Rango de este prototipo: 1,5 a 12 V.`,
          "Polaridad: el borne + (placa larga) es el potencial más alto; el borne − (placa corta) es la referencia.",
          "Se modela ideal, con resistencia interna 0 Ω. Una pila real tiene décimas de ohmio, despreciables aquí.",
          "En la práctica: 1,5 V = una pila AA; 3 V = dos pilas AA en serie; 9 V = pila rectangular; 12 V = fuente regulada.",
        ],
      };
    case "resistencia":
      return {
        titulo: "Resistencia de carbón, serie E12, ±10 %",
        lineas: [
          s.ocultaValor
            ? `Bandas: ${(s.bandas ?? []).map((c) => c ?? "sin pintar").join(", ")}. Su valor se lee con la tabla de colores.`
            : `Valor: ${ohm(s.ohmios)}. Bandas: ${(s.bandas ?? bandas(s.ohmios)).join(", ")}.`,
          "Las dos primeras bandas son cifras, la tercera es el multiplicador (10ⁿ) y la cuarta la tolerancia (plateado = ±10 %, dorado = ±5 %).",
          "Limita la corriente del circuito (ley de Ohm) y disipa la potencia P = I²·R en forma de calor.",
          s.pNominal === 0.25
            ? "Potencia nominal considerada: 0,25 W (1/4 W), la habitual en resistencias de carbón de montaje en placa. En este laboratorio se sobrecalienta y se quema por encima de 0,5 W."
            : `Potencia nominal en este reto: ${num(s.pNominal, 3)} W (1/8 W). Por encima de ese valor la resistencia se calienta más de lo debido.`,
        ],
      };
    case "led":
      return {
        titulo: `Diodo emisor de luz (LED) ${s.color}`,
        lineas: [
          `Tensión directa Vf = ${num(LED_VF[s.color], 1)} V; depende del material semiconductor, por eso cada color tiene la suya.`,
          "Polaridad: solo conduce si el ánodo (A, pata larga) está a mayor potencial que el cátodo (K, pata corta, lado plano del encapsulado).",
          "Corriente de trabajo habitual: 10 a 20 mA. Por encima de 30 mA la unión se degrada.",
          "Nunca se conecta sin una resistencia en serie que limite la corriente.",
        ],
      };
  }
}
