# Novato L (18 años, sin electrónica). Prueba del 5-dic, ronda 8, 375x812, commit 51a6b78

Recorrido: test antes (alias NovatoL), Ruta Protoboard 13/13, test después («Ya jugué»), práctica nivel 1 (solo pods 1 y 2; ver límites). Jugador simulado por una IA: marco el origen de cada acierto.

## Veredicto

Esta ronda se aprende bastante más que en la ronda 7. Ahora la Ruta dice qué es cada cosa en el momento en que se usa: corriente = «cargas que circulan, se mide en mA» (L1), voltaje = «la pila empuja» (L2), resistencia = «frena la corriente» (L3), y la cuenta de la resistencia sale en pantalla sin siglas (L3). Las lecciones ya no dictan la solución: tuve que descubrir el LED al revés (L2), pintar la R sin que me dijeran colores (L3), quemar el LED al medir en paralelo (L5) y voltear la pila (L13).

Lo que sigue flojo: serie y paralelo se aprenden como «un camino» y «ramas independientes», pero nunca vi que en paralelo las corrientes se suman ni por qué el LED verde pide más voltaje. Ohmios, OL y «ficha del LED» siguen sin explicarse. La práctica de nivel 1 (pod 2, pila que cambia) es muy exigente para quien llega sin práctica.

## Test antes y después

Antes: **2/6**. Después: **6/6** (el formulario guardó pre=2, post=6, diferencia 4). El test «después» usa otras preguntas del mismo tipo.

| P | Tema | Antes | Después | Origen del acierto |
|---|---|---|---|---|
| 1 | I = V ÷ R | 9 mA, bien | 45 mA, bien | Antes: la fórmula viene en el enunciado y pasar a mA es colegio. Después: el juego (L3) muestra «7 V / 100 Ω da 0,070 A, 70 mA», así que la conversión se vio, no solo se supuso. |
| 2 | LED al revés | mal (se quema, intuición) | bien | **Juego**, L2: «un LED al revés no deja pasar corriente, no enciende». |
| 3 | Fusible | bien (0,5 A) | bien (2 A) | Solo lectura del enunciado (entre el consumo normal y la falla). La Ruta no enseña fusibles. |
| 4 | Continuidad y tensión | en blanco | bien | **Juego**: L1 («pita, hay camino»), L4 y L6 (voltios que caen en cada pieza), L8. |
| 5 | Elegir resistencia | en blanco | bien (220 Ω) | **Juego**, L3: R = (pila − LED) / corriente. La aritmética es mía. |
| 6 | Dos R en serie | 4,5 V (adivinado, mal) | bien (10 V) | **Juego a medias**: L6 mostró 2,2 V y 4,8 V («la mayor se queda con más voltaje»); la proporción exacta la calculé yo (conocimiento de la IA). |

Origen limpio del juego: P2, P4, P5 y la conversión de P1. P3 y la cuenta de P6 no son del juego. Opinión que dejé: sirvió 4, claridad 4, ganas 4; «lo más confuso»: ohmios, OL y ficha del LED.

## Lección por lección

| Lección | Concepto | ¿Entendí u obedecí? | Palabra sin explicar |
|---|---|---|---|
| 1 Protoboard | Filas unidas, canal, barras; corriente = cargas que circulan, en mA | Entendido (pita / no pita). Armar R + LED: obedecido, no sé para qué la R todavía | «ohmios» (en «cortado o con ohmios»), «barra», «continuidad» |
| 2 Patas del LED | Voltaje = empuje; LED con sentido | Entendido: 9,00 V sin corriente me hizo probar GIRAR yo solo (el menú está en la pestaña Diodos; lo hallé tocando) | «ficha» («solo garantiza 5 V al revés»): contradice que no se queme con 9 V |
| 3 Pintar la R | Colores, R = (V pila − V LED)/I | **Entendido**: 100 Ω quema (70 mA, con la cuenta en pantalla), 2200 Ω tenue (3 mA), la pista da la cuenta y la hice yo (470 Ω) | «kΩ» (se explica «2,2 kΩ son 2200 Ω»), «polaridad» |
| 4 Medir voltaje | Las caídas suman la pila | **Entendido**: 7,0 V + 2,0 V = 9 V (las lecturas quedan en pantalla) | «en serie» (se define en el resumen) |
| 5 Medir corriente | Amperímetro en serie; en paralelo quema | **Entendido**: puentear la R quemó el LED en pantalla y «LED nuevo» lo repone | «puentea», «hueco» |
| 6 Medir resistencia | Ohmetro sin pila; en serie se suman; la R mayor, más voltios | **Entendido**: 470 Ω, 1,47 kΩ, y 2,2 V / 4,8 V con «misma corriente» | «OL» (dice «no hay camino» pero no qué es OL) |
| 7 Cambiar la pila | Más V, más I | **Entendido**: 4,5 V, 12 V (21 mA, mide «demasiada») y pasé a 680 Ω | «no fuerce» |
| 8 Buscar la falla | Seguir + a − con continuidad | Entendido a medias: el cable mal puesto se ve; el resumen dice «cortado» cuando el fallo era fila equivocada | — |
| 9 Interruptor | Abierto corta; los 9 V aparecen entre sus patas | Corte: entendido. Los 9 V entre las patas: visto, sin saber por qué | símbolos del plano |
| 10 En serie | Un camino, misma I | **Entendido** (quito un LED y el otro se apaga; 15 mA los dos) | — |
| 11 En paralelo | Ramas independientes | **Entendido**; vi 14,9 mA y 14,4 mA. «El verde pide un poco más de voltaje» queda sin explicar | no se dice que las corrientes se suman |
| 12 Leer un plano | Símbolo a pieza | Entendido a medias: el plano está a mano; mi predicción (rojo) salió bien | símbolos nunca presentados uno a uno |
| 13 Protegerlo | Diodo contra pila al revés | **Entendido**: «voltear pila» muestra «el diodo corta el paso, no corre ningún punto». Quemé el LED con la R de 100 Ω y la pista dijo 470 Ω | «cátodo», 1N4007 |
| Práctica 1, pod 1 | Multímetro V y mA, empuje | **Muy bueno**: las puntas, la perilla (6 V, el LED brilla más con más empuje), puente fuera y mA | «DC», COM |
| Práctica 1, pod 2 | Pintar R y mantener la luz verde con pila cambiante | Pinté 150, 180 y 470 bien. Jugar la ronda: quemé 2 veces y una vez 25 % de verde | — |

## Lo que explicaría con mis palabras (solo con lo visto)

- **Voltaje**: el empuje de la pila. Se mide con el voltímetro entre dos puntos, y en un camino en serie lo que cae en cada pieza suma el de la pila (7 + 2 = 9). Con más empuje pasan más cargas y más luz.
- **Corriente**: las cargas que circulan por el camino cerrado, contadas en mA. Para medirla hay que abrir el camino y meter el medidor dentro. Si pasan demasiadas (más de unos 30 mA) el LED se quema.
- **Resistencia**: una pieza que frena la corriente; más ohmios, menos corriente. Se lee por colores. La cuenta que me dieron: (V pila − V LED) ÷ corriente.
- **Serie**: un solo camino, la misma corriente por todo, si falta una pieza se apaga todo, los voltios se reparten (la R mayor se queda más).
- **Paralelo**: cada rama tiene su camino y recibe los mismos 9 V, y una no apaga a la otra. No sé qué pasa con la corriente total.

## Bugs y fallos (juego frente a herramienta)

**Del juego**
1. L3, paso 2: tras pulsar COMPROBAR con el LED quemado, la línea de estado dice «Hay un LED quemado: quítalo y pon uno nuevo», pero el paso 2 pide pintar la R de 2200 Ω y que sale un LED nuevo. Se contradicen (pasos: L3, pinta 100 Ω, quítate el cartel con X, pulsa COMPROBAR).
2. L5: el resumen y el informe cuentan «LED quemados 0» aunque en el paso 1 el LED se quema en pantalla. (Mi informe final dice 2: L3 y L13.)
3. L2: el resumen habla de «su ficha solo garantiza 5 V al revés», justo después de 9 V sin quemarse. Confunde.
4. L8: el resumen dice «si un cable no pita, está cortado», pero el fallo era un cable en la fila equivocada, no cortado.
5. L12: el primer toque en «ABRIR INTERRUPTOR» no hizo nada (tras tocar el texto del plano); el segundo sí. Puede ser el toque sobre el plano.
6. L13: el resumen dice «franja gris en el real, naranja aquí», bien; pero la bandeja da dos resistencias casi iguales (100 Ω y 470 Ω) y no avisa antes de quemar el LED (la pista llega después).
7. Práctica pod 2: la ronda gasta la primera vida si el jugador tarda en quitar la R cuando sube a 12 V (aviso «En 2 s: 12 V» corto). Ver también herramienta.

**De la herramienta (arnés)**
- Cada orden tarda 1-3 s (toque + espera + captura). Por eso quemé 2 de 3 rondas en práctica pod 2 al intentar cambiar R justo cuando subía la pila. No es evidencia de que el juego falle, pero sí de que el margen es ajustado.
- Las zonas largas de formulario (test) se recorren arrastrando la barra de desplazamiento; no hay rueda.

## TOP 5 mejoras (impacto por esfuerzo)

1. **Explicar «en paralelo la corriente se suma»** (solo texto, L11): «Cada rama toma su corriente: 14,9 mA + 14,4 mA = 29,3 mA salen de la pila.» Hoy paralelo se queda en «no depende de la otra».
2. **Explicar ohmios y OL en el primer uso** (solo texto, L1 y L6): «ohmios (Ω) es lo que frena», «OL = no hay camino medible».
3. **Quitar «ficha» de L2 o explicarla** (texto): «Un LED no se quema al revés con 9 V en esta placa; en otras puede.» O mejor quitar la frase.
4. **Hacer coherentes los textos de estado tras quemar** (L3, arreglo pequeño): si el paso es «pinta 2200 Ω», no mostrar «quita el LED» sin decir que el LED nuevo sale al pintar.
5. **Práctica pod 2: dar más margen o una vida de gracia** (arreglo medio): aviso «En 5 s: 12 V» o que el primer cambio no queme. Para un novato real en un móvil, 2 s es muy poco.

## Lo que no probé

Niveles Normal y Experto, pods 3 a 5 de la práctica nivel 1 (me quedé atascado en el pod 2: R que entran y salen, 3 intentos, 25 % de verde la mejor), duelo, sonido, teléfono real, tiempos de juego. No leí código ni informes anteriores hasta terminar de jugar.

## Comparación con la ronda 7 (novato K)

**Mejoró**
- Test: después 6/6 (antes 5/6); el fallo de la ronda 7 fue un toque mío mal puesto. Aciertos propios del juego: LED (P2), continuidad/tensión (P4), elegir R (P5) y ahora la conversión a mA (P1) con la cuenta visible en L3.
- Qué es voltaje y corriente: antes no se decía hasta L7; ahora «empuja» (L2) y «cargas que circulan, en mA» (L1) desde el principio.
- L2 y L3 ya no dictan la solución: el LED al revés y los colores se descubren; el menú GIRAR se halló tocando el LED en Diodos.
- L3: la cuenta sin siglas, «2,2 kΩ son 2200 Ω» y la pista dan la cuenta sin dar el resultado.
- L5: ahora el amperímetro en paralelo quema el LED en pantalla con botón «LED nuevo» (bugs 2 y 3 de la ronda 7 resueltos).
- L6: nuevo paso con el reparto de voltios por pieza (2,2 V y 4,8 V), que antes faltaba (P6 de la ronda 7 era conocimiento de la IA; ahora la dirección sí es del juego).
- L13: botón «VOLTEAR PILA» y mensaje «el diodo corta el paso»; ya no se aprueba sin voltear.
- Práctica pod 1: el cartel «Pod reparado» ya explica «el multímetro mide voltios (el empuje) y mA (la corriente)».

**Sigue igual**
- Fusibles (P3) no se enseñan; el acierto es lectura del enunciado.
- Ohmios, OL, «ficha del LED» y «cátodo» siguen sin explicarse.
- Serie y paralelo se enseñan por el camino, no por el reparto de corrientes y voltajes en paralelo.
- L8: el resumen sigue hablando de «cortado» aunque el fallo es un cable mal puesto.
- La práctica nivel 1 sigue siendo muy sensible al tiempo de reacción (quemé la luz como en la ronda 7).
- L3 y L13 siguen quemando un LED antes de que la pista dé el valor.
