# Prueba de novato F (17 años, sin saber electrónica, sin tutorial)

Pantalla 375x812. Unas 212 órdenes (me pasé de las 180 para terminar la partida). Errores técnicos según `/errores`: ninguno (`[]`).

## 1. Veredicto: PARCIALMENTE

Aprendí cosas concretas porque el juego las dice justo cuando fallo o acierto: la resistencia protege, el LED tiene lado, los colores son números, V es empuje y mA es corriente, en serie se suma, las columnas de la protoboard están unidas. Pero varias cosas las pasé copiando el gesto, probando o repitiendo, sin saber por qué.

## 2. Lo que me enseñó el juego

- a) Resistencia: protege la luz y frena. Pod 3: "La pila empuja, la resistencia protege y el interruptor controla". Pod 2: "Poca luz: sobra resistencia" y "¡Se quemó! Muy poca resistencia para ese voltaje".
- b) LED sin resistencia: se quema. Consejo del menú: "Un LED sin resistencia se quema: protégelo". Pod 1: "saltaste la resistencia y la luz se quemó".
- c) Sentido del LED: sí importa. Pod 4: "La pata larga (+) es donde empiezas a estirar". Al ponerlo al revés a propósito: "No enciende: una luz está al revés".
- d) Colores: cada color es un número; las dos primeras franjas son cifras y la tercera los ceros (pantalla de pintar, "cifra, cifra, ceros", con la lista de colores). La franja dorada: no lo aprendí.
- e) Voltaje y corriente: "voltios (V, el empuje) y miliamperios (mA, la corriente)" (fin del pod 1). "Más empuje: más cargas por segundo y más luz".
- f) Multímetro: en V, una punta a cada lado de lo que mido; en mA se quita el puente y las puntas van en el hueco ("En mA las cargas deben pasar por dentro"). "En mA el multímetro es un cable... Antes de mover las puntas, vuelve a V". Las entradas COM y V mA: no lo aprendí.
- g) Serie: "En serie, las resistencias se suman" (pod 2). Paralelo: no lo aprendí.
- h) Protoboard: solo lo supe por PISTA (pod 4): "Los 5 huecos de una columna están unidos. El camino es: línea + → resistencia → luz → línea −".

## 3. Prueba y error o sin entender

- Perilla de la fuente: girar hasta que salga el número. En la partida repetí el mismo gesto.
- Pod 2, qué resistencias meter: en práctica miré Poca/Justa/Demasiada y memoricé el orden de las pilas al repetir. Nunca vi cuántos mA son "Justa".
- **Contaminación, con honestidad:** en el pod 2 de la partida calculé las combinaciones con conocimiento propio ((V − 2) / R). Un novato no lo habría hecho. Aun así quemé la luz una vez.
- Pods 4 y 5: cogí siempre la primera resistencia del cajón sin leer sus colores y funcionó las cuatro veces que armé o empecé a armar con ella. El orden de las tarjetas fue el mismo en práctica y partida. Se puede aprobar sin leer colores.
- El LED al revés lo puse adrede para ver qué pasaba.

## 4. Atascos y confusiones

- Alias: con mis órdenes no podía escribir. No pude poner "NovatoF"; jugué como "Aprendiz".
- Pod 1: al mover la primera punta al hueco en mA, con la otra todavía en la luz, quemé la luz. No entendí bien "saltaste la resistencia".
- Pod 1: "Poner luz nueva" reinicia perilla y puntas, pero el objetivo sigue diciendo "Corriente a 6 V: quita el puente, elige mA y pon las puntas en el hueco". No avisa que hay que volver a conectar las puntas a la fuente y poner 6 V.
- Pod 2: entré por "PRACTICAR SIN RELOJ" y la pila cambia cada pocos segundos. Práctica: pasé al tercer intento (17 %, quemado, 63 %). Partida: al segundo. Ojo: yo reacciono más lento que una persona porque juego con capturas.
- Pod 5 de práctica: "No enciende: una luz está al revés. Tócala para quitarla y vuelve a ponerla", y tocarla no la quitaba (muchos toques, toque largo, en las patas; la resistencia tampoco). Salí del paso poniendo otro LED, que reemplazó al anterior. El coordinador avisó después que era un fallo ya corregido; en la partida tocar la resistencia puesta sí la quitó.
- **Interrupción (no error mío):** al último toque del interruptor del pod 5 de práctica aparecí de golpe en el menú. El coordinador indicó que la página pudo recargarse por la corrección. No sé cómo es el final de la práctica.

## 5. Partida contra el bot (Fácil, rival Suave)

Se entendía quién ganaba: arriba "TÚ x/5" y "BOT SUAVE x/5", con reloj desde 12:00. Gané 5 a 3. Primero salió RECOMPENSAS (+570 XP, rango Técnico, nave Burbuja, 4 insignias) y luego "¡GANASTE! Reparaste tus 5 pods primero", con la regla explicada, tiempo 4:06, puntos 570 contra 300, pods limpios 4 contra 2, y "Qué repasar: En serie las resistencias se suman: lee sus colores: repasa el pod 2". Quedó claro por qué terminó.

## 6. Posibles bugs

1. Menú > APRENDER (Fácil): "Voltaje, resistencias, reparar y armar" se monta sobre los iconos de las naves.
2. JUGAR > JUGAR EN SOLITARIO: "Reparar y armar" se monta sobre el rótulo "RIVAL".
3. Pod 1 práctica: pasar a mA con las puntas cambiadas marca -8,5 y arriba dice "¡Listo!" mientras abajo sigue "Sale negativo: las puntas están cambiadas".
4. Pod 5 (práctica y partida): al colocar el interruptor, abierto y con la luz apagada, el texto ya dice "Funciona. Toca el interruptor para apagar y volver a encender".
5. Pod 2 práctica superado: el botón "Repetir la ronda" sigue visible y el cartel "¡POD REPARADO!" lo tapa en parte.
6. Quitar piezas tocándolas (pod 5): fallaba antes de la corrección; ver punto 4.

## 7. Tres mejoras para un principiante

1. Pod 2: en práctica, pila quieta hasta que el jugador pulse "siguiente", y mostrar el rango de mA que es "Justa" y por qué.
2. Primera protoboard: enseñar sin pedir PISTA que cada columna está unida (iluminar la columna al tocar un hueco).
3. Pod 1: avisar antes de pasar a mA o mover puntas en mA ("pon las dos puntas en V y luego cambia"), y tras quemar la luz conservar los 6 V o decir que hay que ponerlos otra vez.

Extra: cambiar al azar el orden de las resistencias en pods 4 y 5 para obligar a leer colores.

## 8. Hasta dónde llegué

Jugado: intro saltada, práctica Fácil pods 1 a 5 (el 5 cortado en el último toque por la recarga), una partida completa contra el bot Suave en Fácil, ganada.
No probado: práctica Normal (nivel 2) ni Experto, botón TABLA (la lista de colores la vi al pintar), Ruta protoboard, test de aprendizaje, logros, privacidad, sonido, multijugador (prohibido), tutorial.
