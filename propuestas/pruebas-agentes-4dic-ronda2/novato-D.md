# Prueba de jugador novato D (17 años, impaciente, sin saber electrónica, sin tutorial)

Pantalla 375x812. Unas 100 órdenes en dos sesiones (corte por límite de uso y reinicio del navegador).

## Aviso sobre el arnés
- No pude escribir "NovatoD": no tenía orden para teclear. El juego puso "Aprendiz".
- Con el reinicio se perdió lo avanzado en práctica (cosa del arnés).
- Tras el reinicio el navegador iba lentísimo: órdenes de 4 a más de 60 s, arrastres que caducaban o avanzaban a cámara lenta. La derrota contra el bot NO mide la dificultad real.

## 1. Veredicto: parcialmente
Entendí que el voltaje es un "empuje", que la luz se queda con una parte, cómo poner el multímetro para medir voltios y cómo se leen las franjas. No sé qué es en sí una resistencia, ni nada de serie, paralelo, sentido del LED o protoboard. No completé ningún pod.

## 2. Respuestas solo con lo que enseñó el juego
- a) Qué hace una resistencia: solo que protege al LED (consejo de Chispa en el menú: "Un LED sin resistencia se quema: protégelo."). No aprendí cómo lo hace.
- b) LED sin resistencia: se quema (mismo consejo del menú; no lo vi pasar).
- c) Sentido del LED: no lo aprendí.
- d) Colores: PISTA en el pod 2: las dos primeras franjas son cifras y la tercera dice cuántos ceros se agregan. TABLA: "Franja 1 y 2: cifras. Franja 3: multiplicador." La franja dorada no la entendí. No llegué a comprobar mis resistencias.
- e) Voltaje y corriente: a medias. Pod 1 "EL EMPUJE": "Con tan poco empuje no pasan cargas", "Pasan pocas cargas: la luz brilla poco". Deduzco voltaje = empuje y corriente = cargas que pasan. El "0,009 A" de la fuente no se me explicó.
- f) Multímetro: en V, roja en el + y negra en el - de lo que quiero medir (PISTA, pod 1); "Sale negativo: las puntas están cambiadas"; en mA "las cargas deben pasar por dentro: usa el hueco del puente" y "En mA el multímetro es un cable". No completé la medida de corriente.
- g) Serie y paralelo: no lo aprendí (solo vi "resistencias en serie" en QUÉ REPASAR).
- h) Protoboard: no lo aprendí (vi el tablero del pod 4 "ARMA TU LUZ" justo antes de acabar la partida).

## 3. Resuelto por prueba y error sin entenderlo
- Girar la perilla hasta que saliera 6,00.
- Cuál punta iba arriba en el hueco: lo supe porque salió -6,00.
- Pintar 150 ohmios: puse marrón, verde, negro (error de principiante); con la PISTA cambié la tercera a marrón. 180 y 390 los pinté copiando la regla.

## 4. Dónde me atasqué o confundí
- Pod 1, "Corriente: quita el puente, elige mA y pon las puntas en el hueco". Seguí el orden, moví las puntas de una en una y reventó la luz. Había que mover las puntas antes de elegir mA (o algo así; no llegué a confirmarlo).
- "bornes", "puente", "mA", "DC V", "FUSE", "COM": nadie me los explicó en práctica.
- La práctica dice "la luz" y el menú dice "LED": no sabía que eran lo mismo.
- Pod 2, "Pinta las tres resistencias del pedido": sin la PISTA habría tratado la tercera franja como una cifra. "Sabrás si quedaron bien cuando las uses" no deja corregir a tiempo.
- La TABLA habla de "multiplicador" (x100 k, x1 G) y la PISTA de "ceros"; para mí la PISTA es mucho más clara.

## 5. Partida contra el bot (Fácil, rival Suave)
- Arriba se ve el reloj (12:00), "TÚ n/5" y "BOT SUAVE n/5", y una barra de tiempo del pod.
- Confuso: "TÚ" subió a 1/5, 2/5 y 3/5 sin que yo reparara nada; subía cuando se me acababa el tiempo ("Se acabó el tiempo del pod anterior"). Parecía que iba casi empatando.
- Terminó de golpe: toqué un cajón del pod 4 y salió RECOMPENSAS (+0 XP) sin decir antes quién ganó. Tras CONTINUAR: "PERDISTE. Tu rival reparó sus 5 pods primero. Gana quien repare primero sus 5 pods. Si se pierden pods, gana quien repare más." Esa explicación sí se entiende. Bot: 470 puntos, 7:05, 1 pod limpio. Yo: 0 puntos, 3 perdidos.

## 6. Posibles bugs
1. Corto en el estado intermedio (visto una vez): práctica pod 1, quitar puente, elegir mA con las puntas todavía en la luz (solo avisa), arrastrar la roja al extremo de arriba del hueco. Chispazo antes de poder mover la negra, espera de 4 s y "Poner luz nueva" devuelve el pod al primer paso.
2. JUGAR EN SOLITARIO: "VOLTAJE, RESISTENCIAS, REPARAR Y ARMAR" se monta sobre "RIVAL".
3. APRENDER: ese mismo texto se monta sobre los iconos de naves.
4. PERDISTE: la tercera línea de "QUÉ REPASAR" se sale del recuadro.
5. "TÚ n/5" cuenta los pods perdidos como avance.
6. El cartel "POD n DE 5" se quedó fijo más de un minuto tapando franjas, perilla y puntas, tanto en partida como en práctica. Solo tras el reinicio; en la primera sesión se iba en unos 3 s. Probablemente arnés; conviene verificar que el cartel no dependa solo de una animación.
7. Menor: el podio de un 1 contra 1 muestra un tercer escalón vacío.

/errores devolvió lista vacía (consultado tras recargar; no cubre necesariamente la primera sesión).

## 7. Tres mejoras para un principiante
1. En el paso de mA, no quemar mientras se está moviendo la primera punta (o soltar las puntas al cambiar de modo, o decir "primero pon las puntas, luego elige mA"), y reintentar desde ese paso, no desde cero.
2. Explicar cada palabra la primera vez con una línea: luz = LED, resistencia = qué hace, borne, puente, V y mA.
3. En el pod de pintar, mostrar un ejemplo resuelto (por ejemplo, la de 470 que ya se vio en el pod 1) y la regla de la tercera franja sin tener que pedir PISTA; y separar en el marcador "reparados" de "perdidos".

Lo que funcionó bien: los mensajes bajo el circuito reaccionan a lo que hago ("Sin el puente el camino está abierto", "Sale negativo..."), y las PISTAS son cortas y útiles.

## 8. Hasta dónde llegué
- Práctica fácil: solo pod 1, hasta el paso de corriente (dos veces); no completado. Usé PISTA y TABLA.
- Una partida completa contra el bot: perdida. Vi pods 1 a 4; pinté resistencias en el 2 sin llegar a "¡A aguantar!"; en el 3 intenté arrastrar la resistencia sin color.
- No probé: tutorial, práctica nivel 2, pod 5, RUTA PROTOBOARD, TEST DE APRENDIZAJE, TABLA desde APRENDER, LOGROS, multijugador, OTRA VEZ.
