/** Marco de la partida v3 (boceto BOCETO-CARRERA-v3): cabecera, carrera TÚ/rival, bahía con la nave y el objetivo, aviso de pistas y el hueco del reto. */
import type { EjercicioVisto } from "../../../spike/src/engine/ejercicios";

export const NOMBRE: Record<EjercicioVisto["tipo"], string> = { compuerta: "COMPUERTA", reparacion: "REPARACIÓN", voltaje: "VOLTAJE", placa: "PLACA" };
/** Logro por defecto si la pantalla no trae el suyo (`Vista.logro`). */
export const logro = (e: EjercicioVisto): string => ({
  compuerta: "En serie hacen falta todos los pulsadores; en paralelo basta uno.",
  reparacion: "La resistencia protege el LED: I = (V − 2) ÷ R.",
  voltaje: "Cada carga pide su voltaje: el multímetro lo comprueba.",
  placa: "Las cargas van de + a − pasando por la resistencia y la luz.",
})[e.tipo];

/** El enunciado que queda fijo en la bahía: la META o, si el reto no trae una, el `sub` del cartel de nivel. */
export const enunciado = (v: { meta?: string; sub?: string }) => v.meta ?? v.sub;

const NAVES = ["pod1_cometa", "pod2_burbuja", "pod3_aguijon", "pod4_yunque", "pod5_raya"];
/** Sprite de la nave n (1-5): `carrera_0` para el carril, `reparado_0` para la bahía. */
export const naveSrc = (n: number, k: "carrera_0" | "reparado_0") => `arte/pods/${NAVES[(n - 1) % 5]}/${NAVES[(n - 1) % 5]}_${k}.png`;
/** Nave del rival: la del bot es fija; en línea sale del alias (sin mensaje nuevo). */
export const naveRival = (alias: string | undefined, bot: boolean) => bot || !alias ? 3 : 1 + [...alias].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 5, 0);

export const MARCO = `
<header>
  <div class="barra"><button id="hudSalir">SALIR</button><button id="hudSon" aria-label="Sonido"></button>
    <span class="reloj"><img src="arte/ui/icono_reloj.png" alt=""><span class="t"><small>Partida</small><b id="hudTitulo"></b></span></span><button id="hudPista">💡<br>PISTA</button><button id="hudTabla" aria-label="Tabla de colores">COLORES</button></div>
  <div class="carriles">
    <div class="car"><label id="hudTu"></label><div class="pista"><img id="hudNaveTu" alt=""></div></div>
    <div class="car rival"><label id="hudRival"></label><div class="pista"><img id="hudNaveRival" alt=""></div></div>
  </div>
</header>
<div class="bahia">
  <img class="nave" id="hudNave" alt="Tu nave">
  <div class="placa"></div>
  <p class="objetivo" id="hudTexto"></p>
</div>
<div class="aviso" id="hudAviso" role="status" hidden></div>
<div class="tiempo" id="hudTiempo" role="timer" aria-label="Tiempo del nivel"><i id="hudBarra"></i><span id="hudLimite"></span></div>
<main id="hudCuerpo"></main>
<div class="cartel" id="hudCartel" hidden></div>
<div class="capa" id="hudCapa" hidden></div>`;

/** Mueve una nave por su carril: un tramo por nivel; `total` = pegada a la meta (la meta mide 14 px a la derecha). */
export const moverNave = (img: HTMLElement, n: number, total: number) => { img.style.left = `calc(${Math.min(1, n / Math.max(1, total)) * 100}% - ${Math.min(1, n / Math.max(1, total)) * 44}px)`; };
