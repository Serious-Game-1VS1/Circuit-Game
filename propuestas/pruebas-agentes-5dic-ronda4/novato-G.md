# Informe del jugador novato G (5-dic, ronda 4)

Pantalla 375x812, juego local. Jugué como un estudiante de 18 años sin electrónica. Soy un modelo con conocimiento previo: donde ese conocimiento pudo ayudar, lo marco.

## 1. Veredicto: aprendí PARCIALMENTE

El juego me enseñó cosas concretas y visibles: cómo une los agujeros la protoboard, que la resistencia frena la corriente, que más voltaje empuja más corriente, que con poca resistencia el LED se quema, cómo se leen tres bandas de color, y serie contra paralelo. Las pantallas "LO QUE APRENDISTE" son cortas y claras.

No me quedó claro qué es el voltaje o la corriente (nunca vi una definición), qué pasa con el LED al revés, medir amperios u ohmios, ni cómo se reparte el voltaje en serie. Muchos pasos se aprueban siguiendo la instrucción al pie de la letra.

La subida del test (0 a 5) exagera lo aprendido: solo puedo atribuir con claridad al juego 2 de las 6 preguntas (4 y 5).

## 2. Test antes y después

Los datos salieron de la pantalla final "Copiar resultados": pre = 0, post = 5, diferencia = 5. El juego no muestra la nota de otra forma ni dice cuáles acerté. La correspondencia por pregunta la deduzco: 5 puntos con 5 respondidas.

Antes dejé las 6 en blanco (el texto dice "elige la que creas o déjala en blanco"). Esto infla la diferencia: las preguntas 1 (trae la fórmula) y 3 (trae la definición) se podían intentar sin jugar. Antes del test ya había visto en pantalla "Un LED sin resistencia se quema" y las frases de carga (circuito abierto, multímetro, fusible).

| # | Antes (pregunta / mi respuesta) | Después (pregunta / mi respuesta) | Resultado | Origen del acierto |
|---|---|---|---|---|
| 1 | 9 V, 1000 Ω, corriente (I = V ÷ R) / blanco | 4,5 V, 100 Ω / 45 mA | acierto | La fórmula venía en el enunciado. Pasar 0,045 A a mA fue conocimiento propio. La lección 3 ayudó algo: "(9 - 2) V / 100 Ω da 70 mA". |
| 2 | LED al revés / blanco | LED con ánodo hacia el - / "no enciende ni se quema" | acierto | Adivinado y conocimiento propio. Solo vi que el LED tiene + y -. Nunca vi uno al revés (no hice la lección 2). "Ánodo" no lo vi explicado. Además la opción correcta es la más detallada. |
| 3 | Fusible para 0,4 A / 1,2 A / blanco | Motor 1,5 A / 4 A / 2 A | acierto | Razonado con el enunciado. El juego solo me dio la frase de carga "Un fusible se funde para salvar el circuito". |
| 4 | Continuidad "Pasa" y TENSIÓN / blanco | "No pasa" y TENSIÓN / cortado; mide cuánta batería cae en la pieza | acierto | Del juego en buena parte: lección 8 "Si un cable no pita, está cortado"; lección 7, medir tensión en la resistencia (9,99 V). La frase "cae en la pieza" no la vi explicada; ayudó descartar opciones. |
| 5 | Resistencia para LED con 3,7 V / blanco | LED con 4,5 V / 220 Ω | acierto | Del juego: lección 3, "R es (V pila - V del LED) / corriente". La conversión de mA fue en parte propia. |
| 6 | Voltios en R2 en serie / blanco | 15 V, 100 y 200 Ω / blanco | sin respuesta | No lo aprendí. |

Opinión que envié: utilidad 4, claridad 3, ganas 4 (texto vacío, no puedo escribir).

## 3. Solo con lo que me enseñó el juego

a) **Resistencia:** "Resistencia: frena la corriente. No tiene polaridad." (al tocar una resistencia, lección 7). Con menos resistencia pasa más corriente: "Poca corriente (5 mA y 5 mA). Baja la resistencia." (lección 10).

b) **LED sin resistencia:** se quema. "Un LED sin resistencia se quema: protégelo." (menú) y "Nunca un LED directo a la pila" (final de lección 3). Lo que vi quemarse fue con 100 Ω: "¡Puff! Pasan 70 mA. Se quema sobre 30 mA." No lo probé sin ninguna resistencia.

c) **Sentido del LED:** tiene dos patas distintas: "pata doblada es la larga (+), lado plano, la -". Qué pasa si se pone al revés: **no lo aprendí**.

d) **Colores:** "Banda 1 y 2: cifras. Banda 3: ceros." Pintor de la lección 3: marrón 1, rojo 2, naranja 3, amarillo 4, verde 5, azul 6, violeta 7, gris 8, blanco 9; en la tercera banda negro x1, marrón x10, rojo x100, naranja x1K. Que negro vale 0 en la segunda lo deduzco de "100 Ω (marrón-negro-marrón)". La cuarta banda: **no la aprendí**.

e) **Voltaje y corriente:** solo en parte. "Más voltaje empuja más corriente." (final de lección 7). El voltaje sale en V y la corriente en mA. En serie "la misma corriente pasa por todo"; en paralelo cada rama "recibe los 9 V". Una definición de cada uno: no la vi.

f) **Multímetro:** pestaña MEDIR, elegir modo y tocar dos puntos. Continuidad: "Pita, hay camino" / "No pita (cortado o con ohmios)", con la pila quitada. Tensión: tocar a los dos lados de la pieza ("Voltímetro: 9,99 V"). Amperios y ohmios: **no lo aprendí** (no hice 5 ni 6).

g) **Serie y paralelo:** "En serie hay un solo camino: la misma corriente pasa por todo y si falta una pieza se apaga todo." "En paralelo cada rama (R + LED) tiene su camino, recibe los 9 V y no depende de la otra."

h) **Protoboard:** "Cada fila de 5 agujeros es un mismo punto. El canal del centro la corta. Las barras + y - recorren todo el borde."

i) **Por lección:**
- 1, La protoboard: filas, canal central y armar + , resistencia, LED, - (14,9 mA).
- 7, Cambiar la pila: 9 V = 15 mA, 6 V = 9 mA, 4,5 V = 5 mA, 12 V = 21 mA; al subir la pila hay que cambiar la resistencia.
- 10, En serie: dos LED en un camino; al quitar uno se apaga el otro.
- 11, En paralelo: dos ramas (14,9 y 14,4 mA); el LED verde "pide un poco más de voltaje".
- 8, Buscar la falla: apagar, usar continuidad, arreglar el cable cortado o mal puesto.
- 3, Pintar la R: código de colores, 100 Ω quema (70 mA), 2,2 kΩ deja tenue (3 mA), 470 Ω va bien (15 mA).

## Aprendizaje

"Antes" es lo que creía antes de las lecciones (todo en blanco en el test).

| Concepto | Antes | Después | Aprendido | Pantalla o texto que lo enseñó | Lo que aprobé sin entender |
|---|---|---|---|---|---|
| Protoboard | no sabía | filas de 5 unidas, canal corta, barras largas | sí | L1 pasos 1-2 y resumen | Los pasos 1-2 dicen exactamente qué tocar |
| Qué hace la resistencia | no sabía | frena la corriente | sí | aviso al tocarla (L7); error de L10 | En L10 elegí una al azar y cambié a la otra |
| LED sin resistencia | "se quema" (aviso del menú) | con poca R pasan demasiados mA y se quema | sí | menú; "¡Puff!" en L3 | La quema de L3 la dicta la instrucción |
| Sentido del LED | no sabía | tiene + y - | parcial | texto al tocar el LED | En todas las lecciones quedó bien orientado solo; nunca tuve que girarlo |
| Colores | no sabía | 2 cifras y ceros | parcial a sí | pintor y resumen de L3 | Pasos 1-2 dictan los colores; el 470 (amarillo-violeta-marrón) ya lo había visto |
| Voltaje contra corriente | no sabía | más voltaje, más corriente | parcial | L7 | L7 pide solo pulsar PILA y mirar |
| Calcular la resistencia | no sabía | (pila - LED) / corriente | parcial | L3 aviso rojo, pintor, resumen | I, VF y mA nunca se explican; el color de los mA (verde) confirma si está bien |
| Continuidad | no sabía | pita = hay camino | sí | L1 y L8 | En L8 me dicen qué dos puntos tocar y "arregla ese cable" |
| Medir tensión | no sabía | tocar a los dos lados de la pieza | parcial | L7 paso 2 | "Le llega demasiado": no entendí qué era lo excesivo |
| Medir corriente y ohmios | no sabía | no sé | no | no hice 5 ni 6 | nada |
| Serie | no sabía | un camino, misma corriente | sí | L10 y resumen | Armar copiando la estructura de L1; resistencia por prueba y error |
| Reparto de voltaje en serie | no sabía | no sé | no | no apareció en lo jugado | nada (pregunta 6 en blanco) |
| Paralelo | no sabía | ramas independientes, 9 V cada una | sí | L11 y resumen | Copié la rama que ya estaba puesta. Que cada rama tiene 9 V lo leí, no lo medí |
| Buscar fallas | no sabía | seguir de + a -, apagado | parcial | L8 y resumen | La lección se aprueba sin buscar nada: cada paso dice qué hacer, y el cable mal puesto se ve a simple vista |
| Fusible | frase de carga | igual | no (por el juego) | pantalla de carga | La pregunta 3 se resuelve con su enunciado |

## 4. Logrado solo haciendo caso, sin entender

- L1 paso 3: armar el circuito. La instrucción no menciona cables ni que cada pata va en fila distinta. Mi primer LED quedó al lado de la resistencia y lo quité sin comprobar (pudo pesar conocimiento propio).
- L7 paso 3: "Va forzado: quita la R vieja, pon otra". Solo había otra; nunca supe cuánto valía.
- L8 completa.
- L3 pasos 1 y 2: colores dictados. Paso 3: apliqué la fórmula de forma mecánica.
- L10: la primera resistencia fue al azar; el mensaje "Baja la resistencia" y la única alternativa resolvieron.

## 5. Atascos y confusiones

- Test: "Escribe un alias." No puedo escribir (límite de mi herramienta), pero JUGAR en solitario sí deja entrar sin alias. Tras entrar al solitario y SALIR, el campo apareció relleno con "Aprendiz" y pude seguir.
- L3: "Toca ? Ω, píntala de 100 Ω". No se ve ningún "? Ω" hasta tocar la resistencia de la bandeja.
- L3 paso 2: "Pon un LED nuevo y repinta la R en 2200 Ω". Hice las cosas en ese orden y el LED nuevo se quemó al instante porque la R seguía en 100 Ω ("LED quemados 2").
- L3: el panel de colores tapa la instrucción; hay que cerrarlo con X para leer el paso siguiente.
- L3: "I sale de (V - VF) / R". No se dice qué son I ni VF.
- L7: "Voltímetro: 9,99 V. Le llega demasiado." y "Va forzado". No queda claro a qué pieza.
- "Arrastra piezas y cables": no dice que también se puede tocar la pieza y luego la placa; lo descubrí en la lección 3.

## 6. Posibles bugs

Probables del juego:
1. APRENDER: "Voltaje, resistencias, reparar y armar" se monta sobre los iconos de naves. En JUGAR > Solitario el mismo texto se monta sobre "Rival".
2. Test: "Quedan 1 en blanco" (concordancia). Repetir: dejar una sola sin contestar y pulsar Terminar.
3. L8 al abrir muestra "Esa pieza ya está en la placa. Para quitarla, tócala." sin haber tocado nada (abierta desde la Ruta después de L11; visto una vez).
4. Test: el solitario acepta alias vacío y rellena "Aprendiz", el test no. Incoherencia.
5. Test: tras la primera parte, al volver a entrar se puede pulsar "Ya jugué: hacer la segunda parte" sin comprobación visible (yo sí había jugado, no probé sin jugar).
6. L3, LED repuesto a 3 mA: seguía dibujado algo oscuro encima, como humo de la quema. Poca seguridad; puede ser una animación.
7. Resumen de L7: el esquema tiene un interruptor y la lección no usó ninguno; menciona 330 Ω con 6 V, que no se hizo.

Dudosos o de mi herramienta:
- En mi primer arrastre de L1 la página volvió a "Cargando taller" y la lección se reinició. Una sola vez; puede ser la herramienta o el servidor de desarrollo.
- "Ir a jugar" (tras el test) volvió a la intro; parece recarga de página.
- Cada arrastre tardó unos 100 segundos y la orden llegaba a vencer. Casi seguro la herramienta.
- En el test, arrastrar seleccionaba texto en vez de desplazar; tuve que tocar la barra de desplazamiento. Herramienta (ratón, no dedo).
- La herramienta no registró errores (`/errores` devolvió lista vacía).

## 7. Tres mejoras para un principiante

1. Antes de la lección 1, una pantalla que diga qué son pila, voltaje (V), corriente (mA), resistencia (Ω) y LED, y explicar I y VF donde salen. Incluir ahí el LED al revés, porque quien salte la lección 2 puede no verlo.
2. Menos dictado: en L8 que yo elija dónde medir y qué cable está mal; en L7 y L10 que prediga qué resistencia sirve y por qué.
3. L3: cambiar el orden a "primero repinta, después pon el LED nuevo", señalar dónde está "? Ω", que el panel no tape la instrucción, y decir desde L1 "toca la pieza y luego la placa".

Aparte, para medir mejor: las preguntas 1 y 3 se contestan casi solo con su enunciado; conviene que el test no regale la respuesta y dé una opción "No lo sé".

## 8. Alcance

- Hechas: lecciones 1, 7, 10, 11, 8 y 3 (el menú dijo "Ya llevas 6 de 13"). Test antes y después, con opinión guardada.
- No hechas: 5 (estaba en el recorrido; me quedé sin presupuesto), 2, 4, 6, 9, 12, 13. No usé PISTA ni TABLA, no miré Mi informe, Logros ni Práctica sin reloj. No toqué multijugador.
- Solitario contra bot: solo vi el inicio del "Pod 1 de 5" y salí.
- Marqué "Acepto participar" y respondí el perfil (no / a veces) para poder hacer el test; se guarda en el navegador de prueba.
- Usé unas 280 órdenes, unas 20 por encima del presupuesto.
