/** Texto de la capa «¿SALIR…?» (boceto BOCETO-TACTIL-COMPUERTA-SALIR, opción 1): la misma en las 4 mecánicas, práctica o contra rival/bot. SEGUIR JUGANDO (verde) primero. */
export function salirCapa(practica: boolean, enLinea: boolean, conPaciencia: boolean) {
  const motivo = practica ? "Se pierde el avance de esta práctica." : enLinea ? "Tu rival gana la partida." : "La partida contra el bot se pierde.";
  // la paciencia del cliente la lleva el árbitro: la capa no puede detenerla, y se avisa
  const nota = conPaciencia ? " La paciencia del cliente sigue corriendo." : "";
  return {
    titulo: practica ? "¿SALIR DE LA PRÁCTICA?" : "¿SALIR DE LA PARTIDA?",
    cuerpo: `<p>${motivo}${nota}</p>`,
    botones: `<div class="bs"><button id="hudCerrar">SEGUIR JUGANDO</button><button class="salir" id="hudAbandonar">SALIR</button></div>`,
  };
}
