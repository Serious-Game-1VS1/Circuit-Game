# CircuitSync: informe de avance (4 de diciembre de 2026)

## En una frase

El juego pasa de elegir piezas en tableros abstractos a **armar, pintar, alimentar, medir y reparar circuitos en una protoboard**, con los mismos resultados que da una real, en todos los modos. Se aprende haciendo, sin cuestionarios antes y después.

## Las 10 mecánicas

Cada una es una acción distinta y enseña algo distinto.

| # | Mecánica | Qué hace el estudiante | Qué aprende |
|---|---|---|---|
| 1 | Cablear | Pone piezas y cables en la protoboard | Qué agujeros están unidos y cómo va el camino de + a − |
| 2 | Orientar | Gira un LED o un diodo | Polaridad: ánodo y cátodo |
| 3 | Pintar la resistencia | Calcula el valor y pinta sus bandas | Código de colores y ley de Ohm |
| 4 | Cambiar la pila | Sube o baja entre 3, 4,5, 6, 9 y 12 V | Más voltaje empuja más corriente |
| 5 | Interruptor | Lo abre y lo cierra | Circuito abierto y cerrado |
| 6 | Medir voltaje | Pone las dos puntas del multímetro | Cómo se reparte la tensión |
| 7 | Medir continuidad | Busca dónde deja de pitar | Dónde se corta un camino |
| 8 | Medir corriente | Abre el circuito y mete el multímetro en el hueco; en paralelo el juego explica el error | La corriente se mide en serie; nunca sobre la pila |
| 9 | Medir resistencia | Apaga el circuito y mide una o varias resistencias | Ohmios sin corriente, suma en serie y «OL» |
| 10 | Armar desde un plano | Lee un esquema con símbolos y lo arma; solo vale ese circuito | Símbolos de pila, resistencia, LED, interruptor y pulsador; serie y paralelo dibujados |

Los retos de **reparar, serie, paralelo y protección con diodo** combinan estas mecánicas en circuitos distintos. Apoyos: COMPROBAR (muestra los mA reales), PISTA y la tabla de colores. Un LED sin la resistencia adecuada **se quema en pantalla**.

## Ruta Protoboard (reemplaza al tutorial anterior)

| Lección | Qué se hace |
|---|---|
| 1. La protoboard | Comprobar con continuidad qué agujeros están unidos |
| 2. Patas del LED | Detectar un LED al revés midiendo y girarlo |
| 3. Pintar la R | Pintar 100 Ω y ver quemarse el LED, repintar 2200 Ω y luego calcular la correcta |
| 4. Medir voltaje | 7 V en la resistencia + 2 V en el LED = 9 V |
| 5. Medir corriente | Probar en paralelo y leer el aviso, abrir el circuito y leer 14,9 mA en el hueco |
| 6. Medir resistencia | Apagar, medir 470 Ω, 1470 Ω en serie y «OL» en el LED |
| 7. Cambiar la pila | Bajar a 4,5 V, subir a 12 V, medir y cambiar la resistencia |
| 8. Buscar la falla | Hallar un cable mal puesto |
| 9. El interruptor | Circuito abierto y tensión entre sus patas |
| 10. En serie | Quitar un LED apaga todo |
| 11. En paralelo | Quitar un LED no afecta al otro |
| 12. Leer un plano | Armar un paralelo con interruptor en una sola rama y comprobar cuál se apaga |
| 13. Reto: protegerlo | Diodo contra la pila al revés |

Cada lección cierra con cómo repetirlo en una protoboard real. **Evidencia:** «Mi informe» guarda comprobaciones, medidas, LED quemados y pistas por lección, y se puede copiar como texto.

## Modos de juego

Práctica (sin reloj), contra el bot y duelo 1 contra 1: 5 retos en protoboard por partida.

| Nivel | Retos |
|---|---|
| 1 | Pintar la resistencia, reparar, elegir la pila, **plano** con interruptor, paralelo |
| 2 | Reparar, pintar, **plano** en paralelo, elegir la pila, protección con diodo |
| 3 | Pintar, reparar, protección con diodo, **plano** con interruptor en una rama, protección completa |
| Mixto | Pintar, reparar, elegir la pila, **plano** en serie, protección con diodo |

En un reto de plano se acepta cambiar el orden de las piezas en serie (es el mismo circuito). No se acepta otro circuito aunque encienda, y el juego dice qué falta, qué sobra o qué está al revés.

## Tabla de colores

Está dentro del juego, en filas del color que nombran, con cifra, multiplicador y tolerancia, y un ejemplo de 4 bandas y otro de 5. La resistencia que se pinta es de **4 bandas** (la cuarta fija en plateado, ±10 %).

## Qué se eliminó

El tutorial antiguo y sus lecciones, los tableros de ranuras, la perilla, los fusibles, la averiguación de la pieza dañada, los sabotajes, poderes y mejoras, las oleadas, la trivia entre fallas, la lección «Banco real», las preguntas tipo cuestionario y la predicción «¿Qué hará el LED?» de la práctica.

## Cobertura frente a las fuentes

Fuentes: el curso «Electrónica básica» de [areatecnologia.com](https://www.areatecnologia.com/TUTORIALES/ELECTRONICA%20BASICA.htm) y el índice de capítulos del video [Curso de electrónica para principiantes, parte 1](https://youtu.be/TgdMs3-hFpQ) (Shakmuria). Del video se revisaron los capítulos, no las 3 h 53 min.

| Tema | En el juego |
|---|---|
| Resistencia fija y código de colores | Sí: pintar la resistencia y tabla de colores |
| Diodo y LED: polaridad, resistencia en serie, polarización inversa | Sí |
| Protoboard, interruptor, LED en serie y en paralelo | Sí |
| Medir voltaje, caídas de tensión y reparto en serie | Sí |
| Cálculo de la resistencia de un LED (ley de Ohm) | Sí: pintar y elegir la pila |
| Cortocircuito | Parcial: el juego lo detecta y avisa; no hay reto propio |
| Símbolos y esquemas | **Sí (nuevo):** armar desde un plano |
| Medir corriente y medir resistencia con el multímetro | **Sí (nuevo):** botones AMP y Ω en la Ruta y en las partidas |
| Potencia y ley de Watt | **No** |
| Kirchhoff de corrientes y circuitos serie-paralelo con cálculo | **No** |
| Potenciómetro, LDR, termistor, condensador, transistor | **No** |
| Relé, optoacoplador, zener, LED RGB, varistor | No; se propone dejarlos fuera del alcance básico |

**Siguiente paso propuesto:** un sensor de luz o temperatura con transistor.

## Verificación

- Pruebas automáticas: cliente 282 de 282; motor y árbitro 380 correctas y 1 omitida (en la última corrida completa falló 1 por el texto de un rechazo; se corrigió y se repitió ese archivo). Compilación sin errores.
- Corriente y resistencia, en tamaño móvil: lección 5 hasta la lectura de 14,9 mA, lección 6 completa, mapa de 13 lecciones, informe y el aviso de corto en una partida de práctica.
- Navegador en tamaño móvil (360×640): pintar la resistencia en práctica y en la lección 3 (incluido el LED quemado), elegir la pila en práctica, lección 5 hasta el segundo paso, tabla de colores, mapa de la ruta e informe. Sin la predicción: pintar y comprobar en práctica. Plano: reto 4 de la práctica (mensaje cuando falta el interruptor y acierto) y lección 10 (arrastrar una pieza, comprobar y volver a ver el plano).

## Lo que falta

- **No hay todavía datos de aprendizaje con estudiantes reales.** Sin preguntas antes y después, la evidencia es el desempeño; si el tutor exige una medida de aprendizaje, hay que acordar cuál.
- Sin probar: duelo 1v1 en navegador, una partida completa hasta la carrera y el podio, todas las lecciones de principio a fin en pantalla y un teléfono real.
- No está publicado: la versión en internet sigue siendo la anterior.
- El docente debe confirmar los voltajes de cada color de LED.
- Sin resistencia, la lectura de corriente sale irreal (varios amperios) porque la pila del modelo es casi ideal.
- El panel docente recibe un solo tipo de circuito («protoboard»); hay que acordar con Mauro cómo detallar «Qué repasar».

## Guion de demostración (5 minutos)

1. APRENDER → RUTA PROTOBOARD → lección 3: pintar 100 Ω, ver el LED quemarse y corregir los colores.
2. Lección 12: leer el plano, armarlo y abrir el interruptor.
3. Lección 5: medir mal la corriente, leer el aviso, abrir el circuito y medirla bien.
4. Lección 8: buscar el corte con continuidad.
5. JUGAR SOLO: un reto contra el bot.
6. Armar en una protoboard física: pila de 9 V, 470 Ω y LED rojo, y medir 7 V y 2 V.
