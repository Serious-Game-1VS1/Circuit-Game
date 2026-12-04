# Prueba de juego con 4 jugadores novatos simulados (3-dic-2026)

## Cómo se hizo y cuánto vale

- Cuatro subagentes, cada uno con un móvil simulado de 360×640. Solo veían capturas y solo podían tocar, arrastrar y escribir. Sin código ni documentos.
- Perfiles: Ana (sin conocimientos), Beto (impaciente), Caro (aplicada), Dani (se confunde con interfaces cargadas).
- Duelos con árbitro local, sin envío al docente. Versión local sin commit (tandas 1 y 2).
- **Límite principal:** son modelos que sí saben electrónica y fingen no saberla. Sirve para hallar fallos, confusiones y contenido que el juego no enseña. **No demuestra que una persona aprenda ni que pueda montar un circuito real.**
- Otros límites: cada acción tarda varios segundos (el reloj les pesa más que a una persona), arrastran sin ver la pieza bajo el dedo, y todos se pasaron del presupuesto de acciones (110 a 280).

## Resultados

| Partida | Resultado |
|---|---|
| Ana contra Beto | Gana Beto: 600 puntos, 4:36, 5 pods limpios. Ana: 360, 3 limpios, 1 perdido por tiempo |
| Caro contra Dani | Gana Dani: 600 puntos, 5:15, 5 pods limpios. Caro: 460 |
| Ana contra el bot | Gana Ana 580 a 340, 3:59 |
| Caro contra el bot | Gana el bot 580 a 360 (Caro dejó correr el reloj al final) |
| Beto y Dani contra el bot | Sin terminar |

## Opinión

| | Ana | Beto | Caro | Dani |
|---|---|---|---|---|
| Diversión /10 | 7 | 8 | 7 | 7 |
| Claridad /10 | 6 | 7 | 6 | 6 |

**Gustó:** la aguja del multímetro verde o rojo, las pistas de la protoboard, el «¿Por qué?» tras acertar, el LED que se quema con su explicación, ver encenderse lo montado y la tabla de colores.

**Frustró o atascó:**

| Problema | Quiénes |
|---|---|
| Antes del bot arranca una práctica guiada sin que se avise | 4 de 4 |
| La primera protoboard es un salto grande; no se ve en qué fila caerá la pieza | 4 de 4 |
| «¿Qué R da 15 mA?» sin haber explicado R ni mA | Ana, Caro, Dani |
| Se repiten montajes (las tres placas del pod 5) | Ana, Beto, Dani |
| Letra diminuta (pistas de abajo, mensaje de quemado) | Ana, Beto, Dani |
| La perilla se resuelve obedeciendo «gira a la izquierda» | Ana, Beto, Caro |
| Medir es gratis: se puede probar hasta ver verde | Ana |

## ¿Aprendieron? ¿Sirve para una protoboard real?

«Juego» = citaron la pantalla que lo enseñó. «Adivina» o «No sabe» = el juego no se lo dio.

| Pregunta | Ana | Beto | Caro | Dani |
|---|---|---|---|---|
| Montar LED + resistencia con 9 V | Juego | Juego | Juego (no sabe orientar el LED) | Juego |
| Filas de 5 agujeros unidas | Juego | Juego | Juego | Juego |
| Barras laterales y ranura central | Adivina | Juego | Adivina | Adivina |
| Reconocer las patas + y − del LED real | No sabe | No sabe | No sabe | No sabe |
| Calcular la resistencia para 9 V | No sabe | Fórmula sin Vf | La calcula | La calcula (el 2 V lo supone) |
| Colores de 330 Ω | Juego (con tabla) | Juego (con tabla) | Juego (con tabla) | Juego (con tabla) |
| LED sin resistencia se quema | Juego | Adivina | Juego | Juego |
| LED al revés | Adivina | Juego | No sabe | Adivina |
| Dos LED independientes | Juego (con focos) | Juego (con focos) | Juego (con focos) | Juego (con focos) |
| Multímetro real: dónde van las puntas | No sabe | No sabe | No sabe | No sabe |
| ¿Se atreve? | Sí, con ayuda al lado | Sí, aceptando quemar uno | Todavía no | Sí, con dudas |

**Conclusión:** el juego transmite bien cinco ideas: la resistencia limita la corriente, leer colores con tabla, filas de la protoboard, continuidad para hallar la pieza rota y un camino por cada carga. **No alcanza para montar con seguridad en una protoboard real:** faltan las patas del LED, el uso físico del multímetro, de dónde sale Vf, las barras y la ranura, y precauciones.

## Fallos

**Comprobados por mí (captura o código):**

1. **La quemada en vivo de la protoboard no cuenta.** Solo se marca en pantalla (`tablero3.ts:252`, `taller.ts:759`); el árbitro no la recibe. Beto quemó un LED a 48 mA en el duelo y el final dijo «5 pods limpios» y «todo salió a la primera». Tampoco entra como fallo en «Lo que practicaste».
2. En un pod de dos LED con resistencia, Chispa muestra el texto de la perilla («a la derecha, más Ω y menos corriente»).
3. Tutorial: el texto dice «arrastra una resistencia al hueco» y la mano señala CONTINUIDAD.
4. «Qué repasar» tras perder por tiempo dice «conecta solo lo que pide el problema» a quien no llegó a conectar nada; además empieza con un guion suelto.

**Reportados, sin reproducir:** Recompensas sale antes que «PERDISTE»; la guía pide medir tensión con el hueco vacío; las dos naves de la carrera se ven iguales; rótulos encimados (FOCO/FOCO, INTERR./MOTOR); «para quitarla, tócala» exige además pulsar QUITAR; avisos de sabotaje casi ilegibles; se llega a rango «Experto» muy pronto.

## Qué haría, en orden

1. Contar la quemada en vivo (fallo en la evidencia y pod no limpio; en duelo requiere cambiar el árbitro).
2. Corregir los fallos 2, 3 y 4 y avisar de la práctica previa al bot.
3. Explicar R, Ω y mA antes de la primera pregunta.
4. Protoboard: mostrar dónde caerá la pieza al arrastrar y enseñar barras y ranura.
5. Tanda 3 de la matriz (patas del LED, Vf por color) y una ficha de multímetro real.
6. Probar con una persona de verdad: es lo único que responde si se aprende.

## Qué se hizo después (3-dic, sin commit)

- Fallos 1 a 4 corregidos. La quemada en vivo ya llega al árbitro como un intento normal (también en duelo y bot, sin cambiarlo): suma quemada, fallo en la evidencia y 4 s de bloqueo. Si ocurre durante el bloqueo de otra falla, no se cuenta.
- Se avisa de la práctica previa al bot.
- Lección «Banco real» (Aprender → Tutorial) para lo que nadie aprendió: patas del LED, tensión, Vf por color, cálculo de R, protoboard (filas, barras y canal), multímetro, símbolos y armado.
- LED y pila redibujados como los reales; en la protoboard se iluminan las filas al arrastrar.
- **No se volvió a probar con novatos.**
