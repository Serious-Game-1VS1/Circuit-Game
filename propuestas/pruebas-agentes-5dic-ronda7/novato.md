# Novato K (18 años, sin electrónica). Prueba del 5-dic, 375x812, transporte local

Recorrido completo: test antes, Ruta Protoboard 13/13, test después, práctica nivel 1 (5 pods). Sin errores de JavaScript en consola. Jugador simulado por una IA: lo que acerté por saber de antes está marcado.

## Veredicto

Sí se aprende a **hacer**: filas de la protoboard, que el LED tiene sentido, que más resistencia es menos corriente, cómo poner el multímetro, serie frente a paralelo. Lo mejor son los momentos en que la pieza responde sola (quemar con 100 Ω, quitar un LED en serie o en paralelo, subir la pila).

Se aprende poco **qué es** cada cosa. La Ruta no dice qué es el voltaje hasta el resumen de la lección 7 («empuja») y nunca define la corriente. La práctica nivel 1 lo explica muy bien (empuje, cargas por segundo), pero viene fuera de la Ruta. Además, varias lecciones dictan la solución y se aprueban obedeciendo (2, 3 pasos 1-2, 5, 8).

## Test antes y después

Antes: **2/6**. Después: **5/6**. El fallo final fue un toque mío mal puesto (marqué 450 mA queriendo marcar 45 mA). De los aciertos finales, solo 2 o 3 son aprendizaje claro del juego.

| P | Tema | Antes | Después | Origen del acierto |
|---|---|---|---|---|
| 1 | I = V ÷ R | bien (9 mA) | mal (toque) | La fórmula viene en el enunciado; pasar a mA es matemática del colegio. |
| 2 | LED al revés | mal (se quema) | bien | **Juego**, lección 2. «Ánodo» no se había explicado: lo deduje. |
| 3 | Fusible | bien | bien | Solo lectura del enunciado. La Ruta no enseña fusibles. |
| 4 | Continuidad y tensión | mal | bien | **Juego**, lecciones 1, 4, 5 y 8. |
| 5 | Elegir resistencia | mal | bien | **Juego**, lección 3 (fórmula de la pista), con aritmética que yo ya manejo. |
| 6 | Dos R en serie | mal | bien (10 V) | **Conocimiento de la IA.** La Ruta enseña que se suman, no que la R mayor se queda con más voltios. |

Observación: tras terminar las 13 lecciones, el test dice «Ahora juega» y obliga a pulsar «Ya jugué». El menú sigue en 0/300 XP.

## Lección por lección

| Lección | Quiere enseñar | ¿Entendí u obedecí? | Sin explicar |
|---|---|---|---|
| 1 Protoboard | Filas unidas, canal, barras | Entendido (pita / no pita). Armar con R y LED: obedecido, no sé para qué la R | «continuidad», «ohmios», «barra», mA, 9 V |
| 2 Patas del LED | Polaridad | Obedecido: el paso 2 dice «está al revés, gira» | «tensión», por qué marca 9,00 V, «ficha» |
| 3 Pintar la R | Colores; R limita I | Quemar con 100 Ω y ver tenue con 2200 Ω: entendido. Colores de los pasos 1-2: copiados. Paso 3: copié la cuenta de la pista | VF, I, kΩ, «x1k», 0,015 A frente a mA |
| 4 Medir voltaje | Las caídas suman la pila | Medí obedeciendo; la suma la leí en el resumen. Cada lectura borra la anterior | «En su punto», «en serie» (se define al final) |
| 5 Medir corriente | Amperímetro en serie | Obedecido casi todo. El aviso de puentear asusta pero no pasa nada en la placa | «puenteas», «hueco», «en paralelo» |
| 6 Medir resistencia | Sin pila; en serie se suman | Entendido (470 y 1,47 k) | OL, «escala 2k» |
| 7 Cambiar la pila | Más V, más I | **Entendido**: 6, 4,5 y 12 V cambian los mA a la vista | «no fuerce» |
| 8 Buscar la falla | Seguir el camino con continuidad | Obedecido: el cable mal puesto se ve a simple vista y me dicen dónde medir | nada nuevo |
| 9 Interruptor | Abierto corta; ahí aparecen los 9 V | Corte: entendido. Los 9 V: visto, sin saber por qué | símbolos del plano del resumen |
| 10 En serie | Un camino, misma I | **Entendido** (5 mA y 5 mA; quito uno y se apaga) | nada importante |
| 11 En paralelo | Ramas independientes | **Entendido** | «rama» (se entiende) |
| 12 Leer un plano | Símbolo a pieza | Entendido a medias, emparejando dibujos | símbolos sin presentar uno a uno |
| 13 Protegerlo | Diodo contra pila al revés | **Obedecido**: aprobé sin voltear nunca la pila | «diodo» antes de usarlo, «cátodo», 1N4007 |
| Práctica 1 | Empuje, colores, serie, reparar, armar | La mejor parte: perilla de voltios, puente y mA, R que entran y salen | «Capacitores», DC, COM |

## Lo que podía explicar con mis palabras

| Tras | Voltaje | Corriente | Resistencia y nuevo |
|---|---|---|---|
| 1-3 | «Algo de la pila, 9 V». No sé qué es | «Los puntitos, en mA; si hay muchos quema» | Frena; se lee por colores. LED: un solo sentido |
| 4-6 | Se reparte: 7 V + 2 V = 9 V | Para medirla hay que abrir el camino | Ohmios; en serie se suman; se mide sin pila |
| 7-9 | «Empuja corriente». Aparece entero en un corte (no sé por qué) | Necesita camino cerrado | Pila mayor pide R mayor. Interruptor corta |
| 10-13 y práctica | Empuje; cada rama en paralelo recibe 9 V | Cargas por segundo (lo dijo la práctica) | Diodo: un sentido y se queda 0,7 V |

## Bugs y fallos vistos

1. L2 paso 2: pide «toca el LED, pulsa girar», pero sigues en MEDIR y el toque coloca una punta. Hay que cambiar de pestaña y no se dice.
2. L5: con el amperímetro cerrando el hueco marca 14,9 mA, pero el LED sale apagado y sin puntos.
3. L5: «así puenteas una pieza y el LED se quema», y el LED sigue en 15 mA.
4. L2 y L3: el menú GIRAR/QUITAR queda encima de la placa tras lograr el paso.
5. L3 paso 1: «Toca ? Ω», pero en la bandeja no hay ningún «? Ω» (sale después de tocar la resistencia).
6. El rótulo del voltaje de la pila (arriba a la izquierda) queda tapado por el cable rojo.
7. L7: al medir 9,99 V en la R dice «Le llega demasiado»; el problema es la corriente del LED.
8. L13: el resumen dice «franja gris»; el diodo dibujado la tiene naranja.
9. Práctica pod 5: dice «Funciona» con la luz apagada (interruptor abierto).
10. Práctica pod 2: el cartel «Pod reparado» tapa «Repetir la ronda».
11. Informe de práctica: «REPASAR leer los colores», 2 fallos, cuando mis colores estaban bien; fallé por reaccionar tarde y quemar la luz (lento por el arnés).

## TOP 5 de mejoras (de mayor a menor impacto por esfuerzo)

### 1. Decir qué son voltaje y corriente desde el principio (solo texto)
- L1, al lograr el paso 3: «Los puntos son corriente: cargas que circulan. Se mide en mA.»
- L2, paso 1: «La pila empuja: eso es el voltaje (V). Mídelo entre las patas del LED.»
- L7 y práctica ya usan «empuje»: usar la misma palabra en todas.

### 2. Dejar de dictar la solución (solo texto y un arreglo)
- L2, paso 2: «Hay 9 V en el LED, pero no circula corriente. Prueba a cambiar algo en él.» Permitir GIRAR sin salir de MEDIR (mantener pulsada la pieza abre el menú). La orientación se explica solo en la pista y el resumen.
- L3, paso 1: «Pinta una resistencia de 100 Ω con la TABLA y ponla en las filas 1 y 2.» Sin nombrar colores.
- L3, paso 2: «Repíntala en 2200 Ω y compara la luz. Sale un LED nuevo.» Sin colores.

### 3. La cuenta de la lección 3 sin siglas (solo texto)
- En lugar de «I sale de (V − VF) / R»: «Pila 9 V − LED 2 V = 7 V para la resistencia.»
- Segunda línea según lo pintado: «7 V ÷ 100 Ω = 0,070 A = 70 mA: se quema.» y «7 V ÷ 2200 Ω = 0,003 A = 3 mA: luz tenue.»
- Bajo el valor: «2,2 kΩ = 2200 Ω».
- Pista del paso 3: «15 mA = 0,015 A. R = 7 V ÷ corriente.» (no da el resultado).

### 4. Lección 5: que el medidor se comporte como parte del camino (arreglo medio)
- Con las puntas en el hueco: se enciende el LED y los puntos pasan por las puntas. Texto: «La corriente pasa por el medidor: 14,9 mA.»
- Con las puntas sobre la resistencia en AMP: el LED se quema en pantalla, sale «Sin la resistencia en el camino, el LED se quema.» y un botón «LED nuevo».

### 5. Lección 6: un paso final que enseñe el reparto (paso nuevo, medio)
- Tras el OL: «Vuelve a poner el cable rojo. Mide los voltios en cada resistencia.»
- Cada lectura queda pegada como etiqueta sobre su pieza: 470 Ω → 2,2 V; 1000 Ω → 4,8 V; LED → 2,0 V (suman 9 V; corriente 4,8 mA).
- Al terminar: «Pasa la misma corriente: la resistencia mayor se queda con más voltios.»
- Las mismas etiquetas fijas sirven en la lección 4, donde hoy cada medida borra la anterior.

Siguiente en la cola: en L13, botón «VOLTEAR PILA» antes de aprobar, con «Voltea la pila y mira los puntos.»; y al elegir el diodo: «Diodo: la corriente solo pasa hacia el lado de la franja.»

## Límites de esta prueba
No leí código ni informes anteriores. No probé niveles Normal y Experto, duelo, sonido ni un teléfono real. No medí tiempos de juego. Los valores de las mejoras 3 y 5 usan el modelo del juego (LED rojo 2 V, pila 9 V).
