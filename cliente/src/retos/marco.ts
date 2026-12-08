/** Marco de la partida v3 (boceto BOCETO-CARRERA-v3): cabecera, carrera TÚ/rival, bahía con la nave y el objetivo, aviso de pistas y el hueco del reto. */
import type { EjercicioVisto } from "../../../spike/src/engine/ejercicios";

export const NOMBRE: Record<EjercicioVisto["tipo"], string> = { reparar: "REPARA LA LUZ", medir: "MIDE Y MARCA", voltaje: "PERILLA Y VOLTAJE", armar: "ARMA TU LUZ", freno: "PINTA Y AGUANTA" };
export const logro = (e: EjercicioVisto): string => ({
  reparar: "La resistencia protege el LED y el interruptor lo controla.",
  medir: "Medir primero te dice qué pieza cambiar: la abierta se queda con toda la tensión.",
  voltaje: "Más voltaje pide más resistencia: I = (V − 2) ÷ R.",
  armar: "Las cargas van de + a − pasando por la resistencia y la luz.",
  freno: "En serie, las resistencias se suman.",
})[e.tipo];

const NAVES = ["pod1_cometa", "pod2_burbuja", "pod3_aguijon", "pod4_yunque", "pod5_raya"];
/** Sprite de la nave n (1-5): `carrera_0` para el carril, `reparado_0` para la bahía. */
export const naveSrc = (n: number, k: "carrera_0" | "reparado_0") => `arte/pods/${NAVES[(n - 1) % 5]}/${NAVES[(n - 1) % 5]}_${k}.png`;
/** Nave del rival: la del bot es fija; en línea sale del alias (sin mensaje nuevo). */
export const naveRival = (alias: string | undefined, bot: boolean) => bot || !alias ? 3 : 1 + [...alias].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 5, 0);

export const MARCO = `
<header>
  <div class="barra"><button id="hudSalir">SALIR</button><button id="hudSon" aria-label="Sonido"></button>
    <span class="reloj"><img src="arte/ui/icono_reloj.png" alt=""><b id="hudTitulo"></b></span><button id="hudPista">💡<br>PISTA</button><button id="hudTabla" aria-label="Tabla de colores">TABLA</button></div>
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
<div class="tiempo" id="hudTiempo"><i id="hudBarra"></i></div>
<main id="hudCuerpo"></main>
<div class="cartel" id="hudCartel" hidden></div>
<div class="capa" id="hudCapa" hidden></div>`;

/** Mueve una nave por su carril: 0 pods = salida, `total` = pegada a la meta (la meta mide 14 px a la derecha). */
export const moverNave = (img: HTMLElement, n: number, total: number) => { img.style.left = `calc(${Math.min(1, n / Math.max(1, total)) * 100}% - ${Math.min(1, n / Math.max(1, total)) * 44}px)`; };
