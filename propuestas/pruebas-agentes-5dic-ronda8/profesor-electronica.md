# Profesor de electrónica, ronda 8 (commit 51a6b78)

Jugué las 13 lecciones de la Ruta protoboard (?ruta=1..13) en 375x812 con el arnés. Recorrí a fondo las lecciones 1, 2, 3, 4, 5, 6 y 7. De la 8 a la 13 las armé hasta el paso final, pero no las agoté. Probé a propósito: cortocircuito, LED al revés, LED sin resistencia, amperímetro en paralelo, amperímetro sobre la pila, óhmetro con la pila puesta, pila al revés y puntas del voltímetro cambiadas. También abrí el pod de práctica nivel Fácil (fuente DC y multímetro) y leí las preguntas del pre y post test en el código.

## Veredicto: lo usaría CON CAMBIOS

Es mejor de lo que esperaba para un juego móvil. La secuencia es sólida: continuidad, polaridad del LED, R = (V pila - V LED) / I, V en serie, A en serie, apagar antes de medir Ω, pila ajustable, falla por corte, interruptor, serie, paralelo, plano, diodo de protección.

Las cifras que comprobé están bien:
- 470 Ω a 9 V da 14,9 mA.
- 100 Ω da 70 mA y quema el LED.
- 2200 Ω da 3 mA.
- A 12 V con 470 Ω pasan 21 mA.
- 470 Ω + 1 kΩ medidos juntos dan 1,47 kΩ, y el reparto 2,2 V / 4,8 V es correcto.
- LED verde con 470 Ω: 14,4 mA, o sea unos 2,2 V. Cada color tiene su Vf.
- Diodo 0,7 V + LED 2 V + 470 Ω da 13,4 mA.

Los cortes realistas están muy bien hechos:
- El corto bloquea la prueba.
- El amperímetro en paralelo quema el LED.
- El amperímetro sobre la pila "funde su fusible".
- El óhmetro y la continuidad exigen quitar la pila ("APAGA PRIMERO").
- Un interruptor abierto mide 9 V entre sus bornes.
- La ficha del LED avisa que solo garantiza 5 V al revés.

Los símbolos esquemáticos del plano de la lección 12 y del resumen de la 13 son correctos: resistencia rectangular IEC, LED con flechas, interruptor abierto y pila con placa larga (+) y corta.

Lo que me frena es el voltímetro, que no muestra signo. Se corrige con poco trabajo.

## Errores por gravedad

Etiquetas: V = visto en pantalla, C = confirmado en código, O = opinión.

| # | Gravedad | Error | Evidencia |
|---|---|---|---|
| 1 | Alta | El voltímetro de la Ruta nunca da signo. Con la punta roja en la fila de menor potencial (lección 4) marca +6,99 V en vez de -6,99 V. Con la roja en la barra - y la negra en la + marca +8,99 V. En el pod de práctica sí marca -14,00 V ("las puntas están cambiadas"), así que el juego es inconsistente. El alumno no aprende qué significa la polaridad de las puntas, y la tarjeta final de la lección 5 dice "punta roja hacia el +" sin que nada lo haya puesto a prueba. | V + C: `cliente/src/mesaTextos.ts` L57 formatea voltios sin signo, y `spike/src/engine/placa3.ts` L612 usa `Math.min(volt, volts)` |
| 2 | Alta | Con la pila al revés (lección 13, paso 3) el juego no deja medir: avisa "PON LA PILA AL DERECHO PARA MEDIR". Es justo el momento en que un voltímetro mostraría -9 V y daría la lección de por qué el diodo protege. Además las barras siguen rotuladas + y - aunque la pila esté invertida. | V |
| 3 | Media | Resumen de la lección 5: "LED QUEMADOS 0", pero el LED se quemó al poner el amperímetro en paralelo (el aviso salió en pantalla). El informe final cuenta 1 solo, el de la lección 3. El informe docente subestima los errores de seguridad. Tampoco registra cortos ni fusibles fundidos. | V |
| 4 | Media | El fusible del amperímetro "se funde", pero el aparato sigue midiendo normal justo después. En el laboratorio queda en 0 mA hasta cambiar el fusible. | V |
| 5 | Media | Una resistencia de 100 Ω a 9 V disipa unos 0,5 W y la de 470 Ω a 12 V unos 0,2 W, pero en toda la Ruta no aparece la potencia ni la capacidad (1/4 W) de la resistencia. El alumno aprende el LED pero no que la resistencia también se quema. | V (no hay mención en las pantallas que recorrí) |
| 6 | Media | Pila de 12 V y niveles de 3 / 4,5 / 6 / 9 / 12 V con un "PILA +/-". No existe una pila de 12 V de 9 V-tipo ni un paso de 1,5 V. Es una fuente de laboratorio, no una pila, y no se dice. Una etiqueta "fuente regulable" evitaría la confusión. | V |
| 7 | Media | No hay modo diodo en el multímetro. Con Ω el LED da OL en un sentido; el método real para hallar ánodo y cátodo de un LED o diodo es el modo diodo, que no se enseña. | V |
| 8 | Baja | La lectura del voltímetro añade "Corriente: demasiada" o "En su punto" (lección 4: "6,99 V. EN SU PUNTO."). Mezcla dos magnitudes y confunde. | V |
| 9 | Baja | El LED quemado sigue mostrando "70 mA" y un símbolo de quemado. Un LED quemado queda abierto, es decir 0 mA. | V |
| 10 | Baja | La resistencia en las tarjetas finales de las lecciones 3 y 4 se dibuja sin bandas de color, justo donde se enseña el código. | V |
| 11 | Baja | Tabla de colores: gris con ±0,05 %. IEC 60062 actual da ±0,01 %; ±0,05 % es la tabla antigua. No afecta a un curso básico. | V |
| 12 | Baja | El juego admitió pintar y comprobar 480 Ω (no existe en la serie E12) como respuesta correcta (14,6 mA, "¡CORRECTO!"). El código tiene un aviso "valor no comercial" (serie E12), pero no lo vi en pantalla. | C (`prototipo-v2/src/main.ts` L291; no visto en pantalla) |
| 13 | Baja | El hint del paso "COMPROBAR" sale del paso final, no del actual (lección 1, paso 2: avisa "PASO 1: toca RESIS."). | V |
| 14 | Baja | Cables: tocar un cable justo bajo el cartel "CORTO" o en el extremo de una barra no lo selecciona, o crea otro cable. Interfaz torpe, no es error de electrónica. | V |
| 15 | Baja | Pantalla del Test de aprendizaje con estilo HTML plano, distinta del resto. | V |

Nota sobre el test: pre y post revisados en `cliente/src/testAprendizaje.ts`. Las cifras son correctas:
- 9 V / 1 kΩ = 9 mA.
- LED con 3,7 V: 100 Ω; con 4,5 V: 220 Ω.
- 6 V y 10 V en R2.
- Fusible 0,5 A para 0,4 A normales y 1,2 A de falla; 2 A para 1,5 A normales y 4 A de falla.

Es opinión mía que el fusible de 2 A para un motor es aceptable solo porque se pide no contar el arranque.

## Réplica segura en un laboratorio real

Sí, con tres salvedades que el juego debería decir en la tarjeta "para armarlo de verdad":
- Un LED a 9 V al revés puede superar su límite de 5 V. La ficha final de la lección 2 lo avisa bien, pero la lección deja el LED invertido a 9 V como si no pasara nada.
- Hace falta una resistencia de 1/4 W como mínimo. Con 100 Ω a 9 V no sería segura.
- El amperímetro nunca se pone sobre la pila. El juego lo enseña bien.

## Pedidos del docente anterior

| Pedido | Estado | Comentario |
|---|---|---|
| Realismo técnico | A medias | Muy bueno en números y fallos. Falla el signo del voltímetro, la potencia de las resistencias y la persistencia del fusible. |
| Voltaje de pila ajustable | Hecho | Lección 7 (3 / 4,5 / 6 / 9 / 12 V) y fuente con perilla en práctica. La fuente no muestra voltios, solo amperios, y obliga a medir. |
| Símbolos esquemáticos | Hecho | Lección 12 y tarjeta de la 13, correctos. Faltan en las demás lecciones. |
| Voltaje de cada LED | A medias | Se ve al medir (2,0 V rojo, 2,2 V verde aprox.), pero tocar un LED solo explica patas, no su Vf. |
| Identificar + y - | Hecho | Marca "+" en la pata larga y ayuda "pata doblada es la larga". Falta la marca en la placa invertida. |
| Información al tocar | A medias | Aparece una frase por pieza ("la resistencia frena la corriente, no tiene polaridad"). Es corta; no da valor, potencia ni Vf. |
| Elegir colores | A medias | Se pintan las bandas de la resistencia (muy buena mecánica). El color del LED viene impuesto por la lección. |
| Trivia | No | No vi trivia. Solo el test pre y post de 6 preguntas con cifras. |
| Evaluar al alumno | A medias | Informe con comprobaciones, medidas, LED quemados y pistas por lección, y test pre y post. No evalúa conceptos ni cuenta cortos, fusibles ni errores de polaridad. |

## Top 5 cambios

1. Voltímetro con signo en la Ruta (-6,99 V con puntas cambiadas) y permitir medir con la pila invertida en la lección 13. Esto convierte el diodo de protección en una lección de verdad.
2. Contar en el informe todos los eventos de riesgo (LED quemado en la lección 5, cortos, fusibles) y mostrar en la tarjeta de cierre cuántos hubo.
3. Mostrar la potencia en W de cada resistencia y la capacidad 1/4 W, con aviso cuando se supera, al menos en 100 Ω / 9 V.
4. Fusible del amperímetro que queda quemado hasta que el alumno lo cambia, y modo diodo en el multímetro.
5. Al tocar un LED o resistencia, mostrar valor, Vf o color, y rotular la pila de 12 V como fuente regulable. Quitar "En su punto / Corriente: demasiada" de la lectura de voltaje.

## Qué no probé

- El test pre y post completo (entré hasta el consentimiento; las preguntas las revisé en el código).
- Los pods de práctica Normal y Experto, y los de Fácil más allá del primer pod.
- Duelos o multijugador.
- Audio.
- Mi 480 Ω no lo vi marcado como no comercial en pantalla.
- Las lecciones 8 a 13 hasta el final con todas las variantes de error.
- El rol de docente y el panel.
- Pantallas de escritorio.
