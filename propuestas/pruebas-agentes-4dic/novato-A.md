# Prueba de jugador novato A (estudiante sin electrónica)

Pantalla 375x812. Recorrido: intro, APRENDER, Ruta Protoboard (lecciones 1 a 7), Práctica Fácil sin reloj (pod 1, sin terminarlo). Unas 150 órdenes. `/errores` devolvió lista vacía.

## 1. Veredicto: aprendí PARCIALMENTE

Aprendí cosas concretas porque las vi pasar: el LED al revés no enciende, con poca resistencia se quema, las filas de la protoboard están unidas y el canal las corta, y el multímetro se pone distinto según lo que mide. Pero muchos pasos dicen exactamente qué hacer, y palabras como tensión, mA, ohmios, VF, "I", OL o "en serie" aparecen sin explicarse antes. Pasé 7 lecciones, pero no sabría calcular una resistencia por mi cuenta.

Honestidad sobre conocimiento previo:
- Lección 1: mi primer intento dejó el LED en las mismas dos filas que la resistencia. Lo bajé una fila sin probar antes; eso fue conocimiento mío. Un principiante quizá se habría trabado ahí.
- Lección 3, paso 3: no calculé. Copié 470 Ω de la tarjeta de la lección 1.
- Lecciones 4 a 6: elegir los agujeros fue en parte fácil porque ya sé ubicar las patas.
- Lección 7: puse la única otra resistencia disponible sin leer su valor.

## 2. Qué me enseñó el juego

a) Resistencia: "Resistencia: frena la corriente. No tiene polaridad." (lección 3, al tocar la pieza).

b) LED sin resistencia: la tarjeta de la lección 3 dice "Nunca un LED directo a la pila". Con 100 Ω vi "¡Puff! Pasan 70 mA. Se quema sobre 30 mA". Un LED totalmente sin resistencia no lo probé.

c) Sentido del LED: sí importa. "Un LED al revés no deja pasar corriente: se queda con los 9 V y no enciende. La pata larga va al +." También: el lado plano es el -.

d) Colores: "Banda 1 y 2: cifras. Banda 3: ceros". La paleta muestra marrón 1, rojo 2, naranja 3, amarillo 4, verde 5, azul 6, violeta 7, gris 8, blanco 9; en la banda 3: negro x1, marrón x10, rojo x100, naranja x1k. La cuarta banda no la aprendí. No abrí TABLA.

e) Voltaje y corriente: a medias. "Más voltaje empuja más corriente" (lección 7) y "Más empuje: más cargas por segundo y más luz" (práctica). Se miden distinto (V a los lados, mA abriendo el camino). No vi una definición directa de cada uno.

f) Multímetro: voltaje con una punta a cada lado de la pieza; corriente "en serie: abres el camino y el multímetro lo cierra"; ohmios "apagado"; continuidad "pita, hay camino"; OL es "abierto o fuera de escala" (lecciones 1, 4, 5, 6).

g) Serie y paralelo: serie a medias ("En serie las tensiones se suman: 7 V + 2 V = 9 V"; "470 + 1000 es 1470 Ω"). Paralelo: no lo aprendí; solo vi "En paralelo puentea la pieza" (la lección 11 no la hice). "Serie" se usa en las lecciones 4 a 6, antes de la lección 10 "En serie".

h) Protoboard: "Cada fila de 5 agujeros es un mismo punto. El canal del centro la corta. Las barras + y - recorren todo el borde." (lección 1). Es lo que mejor entendí.

## 3. Logrado solo obedeciendo, sin entender

- Lección 2: medí 9,00 V y el propio texto dijo "Está al revés". La razón la entendí recién en la tarjeta final.
- Lección 3, pasos 1 y 2: los colores vienen dictados (marrón-negro-marrón, rojo-rojo-rojo).
- Lección 3, paso 3: la fórmula "(V - VF) / R" no me dijo nada; copié 470.
- Lección 5: quitar el cable y poner las puntas donde decía.
- Lección 7: cambiar a la otra resistencia.
- Práctica: girar la perilla hasta que se encendiera.

## 4. Atascos y confusiones

- Lección 1: "Arma: barra + , resistencia, LED, barra -" no dice cómo encadenar. La pieza cae vertical entre dos filas sin avisar cuáles.
- Lección 2: "toca el LED, pulsa GIRAR". Seguía en MEDIR, así que tocar el LED puso una punta ("Punta roja puesta..."). Hay que cambiar a otra pestaña y no se dice.
- Lección 3: "Toca ? Ω, píntala de 100 Ω". Antes de abrir el panel no hay nada en pantalla que diga "? Ω"; solo un botón con el dibujo de la resistencia.
- Lección 3: "100 Ω: I sale de (V - VF) / R". I y VF no están explicados.
- Lección 3: tras PUFF, "Pon un LED nuevo y repinta". Puse primero el LED y se quemó al instante porque la R seguía en 100.
- Lección 4: "Voltímetro: 6,99 V. En su punto." No sé qué está en su punto.
- Lección 7: al quitar la resistencia puesta, la bandeja cambia de orden (la vieja vuelve a la izquierda) y arrastré otra vez la misma.
- Práctica, corriente: "Corriente: quita el puente, elige mA y pon las puntas en el hueco". Las puntas seguían en el LED. Elegí mA, moví la roja al hueco y hubo "Chispazo" y fusible antes de poder mover la negra. El pod volvió al paso 1, con la fuente en cero y las puntas guardadas. Para un novato es un castigo grande y nadie avisa que primero hay que retirar ambas puntas.

## 5. Posibles bugs

1. PISTA dice que está bien cuando no lo está. Lección 3, llegar al paso 3 con la R en 2,2 kΩ (3 mA), pulsar PISTA: "Está bien conectado. Pulsa comprobar." Pulsar COMPROBAR: "Poca corriente (3,2 mA). Baja la resistencia." Repetí PISTA y dio el mismo texto.
2. Pintar banda por banda quema el LED con valores intermedios. Lección 3, paso 2, LED nuevo con 100 Ω: pintar banda 1 roja (200 Ω, "35 mA quemado"), banda 2 roja (220 Ω, "32 mA quemado"), banda 3 roja (2,2 kΩ): el LED revive solo. La tarjeta final contó "LED quemados 4"; yo puse el valor malo solo en el primer montaje y al reponer el LED.
3. El menú GIRAR/QUITAR sigue sobre la placa después de "¡Lo lograste!" (lección 2; QUITAR igual en lección 3).
4. La etiqueta de la pila ("9 V", "6 V", "4,5 V", "12 V", arriba a la izquierda de la placa) queda tapada por el cable rojo y casi no se lee (lección 7).
5. Lección 5, paso 4: con el amperímetro en el hueco marca 14,9 mA, pero el LED se ve apagado y sin puntos de corriente.
6. Práctica pod 1: pide "Gira hasta que el multímetro marque 9 V" y, tras un solo giro, avanzó mostrando 10,00 V. Puede ser que baste con pasar por 9.
7. Menor: en la tarjeta "Patas del LED" la pata larga del dibujo llega hasta el texto "En tu protoboard real".

## 6. Tres mejoras para un principiante

1. Antes de la lección 1 o dentro de ella, una frase sencilla por palabra (voltaje, corriente, mA, ohmios, resistencia, serie) y quitar o explicar "I", "VF" y "OL".
2. Instrucciones que incluyan la pestaña y el estado: "ve a DIODOS y toca el LED"; "retira las dos puntas antes de elegir mA". Aplicar el quemado al cerrar el panel de colores, no en cada banda.
3. PISTA que revise el objetivo (los mA pedidos), no solo las conexiones, y un paso de "¿por qué?" para que no baste con copiar.

## 7. Hasta dónde llegué y qué no probé

- Hecho: intro (un globo de Chispa y EMPEZAR), lecciones 1 a 7 completas.
- Práctica Fácil sin reloj: pod 1 de 5, hasta el paso de corriente; quemé la luz, puse luz nueva y me detuve al volver al paso 1 por presupuesto.
- El juego nunca me pidió nombre, así que no puse "NovatoA".
- Observación: tras 7 lecciones el menú seguía en 0/300 XP e insignias 0/7.
- No probé: lecciones 8 a 13, Mi informe, Tabla de colores, Test de aprendizaje, JUGAR, Logros, Intro repetida, Privacidad, salas en línea, sonido.
