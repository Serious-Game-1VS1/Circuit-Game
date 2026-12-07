# Jugador de prueba Novato J (5-dic, ronda 6)

Perfil: 18 años, nunca estudió electrónica. Edge sin ventana, 375x812, manejado con ratón simulado.

## 1. Aviso de honestidad

- Quien juega es un agente de IA que sí sabe electrónica. Intenté decidir solo con lo visto, pero los cálculos pueden estar contaminados.
- El "antes" es una simulación: elegí lo que elegiría un novato (adivinar). La mejora 2/6 a 6/6 no es una medida real de aprendizaje.
- Marqué "Acepto participar" en el test local (según la pantalla, se guarda solo en el navegador).
- No leí código del juego ni usé graphify. El informe de la ronda 5 lo abrí al final.

## 2. Veredicto: PARCIALMENTE

Aprendí reglas que sirven (sentido del LED, la resistencia frena, cómo medir, serie y paralelo, colores) y con ellas resolví la práctica Fácil. No aprendí bien qué son voltaje y corriente, la fórmula aparece con "VF" sin definir, y muchos pasos se pasan obedeciendo.

## 3. Test antes y después

CSV final: pre 2, post 6, diferencia 4. Encuesta: utilidad 4, claridad 3, ganas 3.

| # | Antes | Resultado | Después | Origen del acierto |
|---|---|---|---|---|
| 1 Corriente con V y R | "9 mA" (fórmula del enunciado, mA a ojo) | bien | "45 mA" | Enunciado (fórmula). El juego (lección 3) me familiarizó con mA |
| 2 LED al revés | "se quema" (adivinado) | mal | "no enciende ni se quema" | Juego: lección 2. "Ánodo" lo sabe la IA; las lecciones dicen "pata larga" |
| 3 Fusible | "0,5 A" (razonado del enunciado) | bien | "2 A" | Enunciado. La Ruta no enseña fusibles |
| 4 Continuidad y tensión | "pasa; TENSIÓN mide amperios" (adivinado) | mal | "cortado; TENSIÓN mide cuánta batería cae" | Juego: lecciones 1, 4 y 8. El juego dice "pita / no pita", el test "pasa / no pasa" |
| 5 Elegir R | "1000 Ω" (adivinado) | mal | "220 Ω" | Juego: fórmula de la lección 3 |
| 6 Serie, V en R2 | "4,5 V" (adivinado) | mal | "10 V" | Mixto: lección 4 (las tensiones se suman) y 6 (los ohmios se suman). El reparto V = I x R no lo vi explicado: conocimiento de la IA |

## 4. Lo que aprendí, con mis palabras (solo con lo visto)

- Voltaje: "el empuje" de la pila, en voltios (práctica, pod 1). La Ruta solo dice "más voltaje empuja más corriente" (resumen 7).
- Corriente: cargas que pasan por segundo, en mA. La definición clara la vi en la práctica, no en la Ruta.
- Resistencia: frena la corriente, no tiene polaridad. R = (pila - LED) / corriente.
- LED: solo deja pasar en un sentido, pata larga al +; con más de 30 mA se quema.
- Medir: voltaje con una punta a cada lado; corriente abriendo el camino y cerrándolo con el multímetro; ohmios y continuidad sin pila.
- Serie: un solo camino, misma corriente, si falta una pieza se apaga todo; tensiones y ohmios se suman.
- Paralelo: cada rama tiene su camino, recibe los 9 V y no depende de la otra.

### Por lección

| Lección | Aprendí | Atasco o paso por pura obediencia |
|---|---|---|
| 1 Protoboard | Fila de 5 unida, canal central corta, barras | Medidas dictadas. Armar el circuito costó probar cómo caen las piezas |
| 2 Patas del LED | Al revés no enciende y se queda los 9 V | "Está al revés: toca el LED, pulsa girar" es pura orden. En MEDIR, tocar el LED pone una punta; hay que cambiar de pestaña |
| 3 Pintar la R | Bandas, quemado, fórmula | "Toca ? Ω" no se ve hasta tocar la pieza. "VF" sin definir. Repintando 100 a 2200 se pasa por 200 y 220, que también queman. La PISTA da "470 Ω" |
| 4 Voltaje | 7 V + 2 V = 9 V | Tres medidas dictadas; lo entendí en el resumen |
| 5 Corriente | Se mide en serie | El paso 1 se completa con la medida mal hecha (aviso "puenteas", sin consecuencia). El resto, dictado |
| 6 Ohmios | 470 + 1000 = 1,47 kΩ, LED marca OL | Dictado |
| 7 Cambiar la pila | Más pila exige más R | El mejor paso: tuve que elegir la R |
| 8 Buscar la falla | Continuidad | Una sola medida dictada y ya dice que arregle "ese cable" |
| 9 Interruptor | Abierto: aparecen los 9 V en sus patas | Armado propio; el resto dictado |
| 10 En serie | Quitar un LED apaga todo | Elegí 330 Ω calculando |
| 11 En paralelo | La otra rama sigue | Armado por parecido |
| 12 Leer un plano | El interruptor solo apaga su rama | "Qué LED apagará" no pide respuesta: basta pulsar ABRIR INTERRUPTOR |
| 13 Protegerlo | El diodo cae 0,7 V | El diodo no se había presentado; cayó en el sentido correcto sin decidirlo y no probé la pila al revés |

La Ruta completa no sumó XP: el menú seguía en 0/300.

## 5. Práctica nivel 1 (Fácil)

Completé los 5 pods. Resumen final: "Leer los colores y sumar resistencias en serie" REPASAR (3 fallos); el resto LOGRADO.

| Pod | Con la Ruta | Lo que no se explica o cambia |
|---|---|---|
| 1 El empuje | Resuelto con lecciones 4 y 5 | Aquí las puntas se arrastran y en la Ruta se tocan. La perilla se entiende probando |
| 2 Pintar y aguantar | Colores (lección 3 y tabla en pantalla), suma en serie (lección 6), cálculo (fórmula) | Pila que cambia con reloj. No dice cuántos mA son "Justa" antes de empezar; el 60 % en verde se conoce al fallar |
| 3 Repara la luz | Colores e interruptor (lección 9) | Cajones que se deslizan, cable suelto que se arrastra. Da "150 Ω", no hay que calcular |
| 4 Una luz | Circuito de la lección 1 | La placa está girada (columnas, no filas) y las piezas se "estiran" de hueco a hueco |
| 5 Con interruptor | Lecciones 1 y 9 | Igual que el 4 |

Los 3 fallos del pod 2 son en buena parte de mi herramienta (cada toque tarda cerca de 1 s). No midan con ellos la dificultad.

Nivel 2 (Normal): solo vi el pod 1 ("330 Ω, fuente en 0 V, mide en serie y deja la luz entre 12 y 15 mA"). Parece alcanzable con la lección 5. No lo jugué.

## 6. Atascos y confusiones

- "VF" en la fórmula; "puentear"; "OL (o un 1)".
- "Voltímetro: 6,99 V. En su punto." No dice qué está en su punto.
- Resumen 2: "su ficha solo garantiza 5 V al revés" justo después de decir que se queda con 9 V. No entendí si se daña.
- La alerta de la lección 5 dice que el LED "se quema" y no se quema.
- El test, tras 13/13 lecciones, sigue diciendo "Ahora juega".
- Al terminar el "antes" la pantalla dice "juega una partida" sin mencionar la Ruta como recorrido.

## 7. Posibles bugs

### Del juego (observados)

1. GRAVE, reproducido: los toques sobre el test (capa HTML) llegan también al menú que está debajo.
   - Pasos: menú, APRENDER, TEST DE APRENDIZAJE; tocar una zona vacía en (187,568), donde debajo está JUGAR; pulsar Volver. Aparece abierto el panel SOLITARIO.
   - Otra vez: tocar vacío en (187,510), Volver, y apareció LOGROS.
   - En el primer "antes", marcar una respuesta y pulsar Terminar dejó en pantalla una partida contra el bot con el reloj corriendo (11:56); al salir seguía el formulario. Coincide con el mismo fallo (el radio estaba sobre JUGAR).
   - Probado con ratón. Con toque real no pude verificarlo: mi herramienta no logró inyectar toques.
2. LOGROS, HABILIDADES: la lista se sale del recuadro y se encima con el contador y con CONTINUAR. Pasos: menú, LOGROS, HABILIDADES. Visto dos veces.
3. Textos encimados: en APRENDER, la descripción del nivel pisa los iconos de naves (Normal); en SOLITARIO, "reparar y armar" pisa "RIVAL".
4. Test: tras recargar, el alias viene como "Aprendiz", no como el usado en el "antes". Si se pulsa Continuar así, empieza de cero con el consentimiento.
5. Lección 3: tras salir un LED nuevo (1 kΩ, 7 mA "tenue") abajo seguía el rojo "¡Puff! Pasan 63 mA". Visto una vez, repintando en el paso 2.
6. Menores: GIRAR/QUITAR sigue abierto tras "Lo lograste" (lección 2); lección 11, al quitar el LED rojo su cable azul se redibuja cruzando el LED verde; lección 5, con el amperímetro cerrando el hueco (14,9 mA) el LED se ve apagado; el resumen 7 dibuja un interruptor que la lección no tiene.

### De mi herramienta (no contar)

- La rueda y el gesto de desplazar no movían el test; usé la barra lateral.
- No pude seleccionar todo con teclado en el alias; arrastré sobre el texto.
- Un QUITAR seguido de un arrastre en la lección 7: la pieza quitada era la primera de la bandeja y la volví a poner. Error mío.
- Fallos de tiempo en el pod 2.

Errores técnicos (/errores, consultado al final): lista vacía.

## 8. Verificación de arreglos

| | Arreglo | Resultado |
|---|---|---|
| a | "mA" y "kΩ" | CUMPLE en Ruta, test y práctica ("15 mA", "1,47 kΩ", "2,2 kΩ", "×1 k"). Excepción: TABLA DE COLORES muestra "X1K, X10K, X100K" con K mayúscula |
| b | Lección 3, calcular: ni mA ni veredicto antes de COMPROBAR | CUMPLE A MEDIAS. Con 470 y 2,2 kΩ no hay mA y los puntos no cambian de color; el panel dice "Pulsa COMPROBAR para ver los mA". Pero: (1) con 100 Ω salen al instante "70 mA QUEMADO" y "¡Puff!"; (2) la primera PISTA dice "R es (9 V - 2 V) / 0,015 A. Unos 470 Ω"; (3) con 2,2 kΩ la PISTA empezó con "Bien conectado, pero revisa los valores", que es un veredicto |
| c | Repintar con LED quemado no suma quemadas | CUMPLE. Quemé con 100 Ω y repinté pasando por 200 y 220 Ω (seguía quemado): resumen "LED quemados 1" |
| d | Lección 12: mirar el plano antes de abrir | CUMPLE. "Toca aquí, mira el plano y pruébalo": al tocar la instrucción sale el plano, se cierra con X y vuelve ABRIR INTERRUPTOR. Mirarlo es opcional |
| e | Lecciones 6 y 8 sin "Esa pieza ya está en la placa" | CUMPLE la frase literal, pero ambas abren con "Estas piezas ya están en la placa. Para quitar una, tócala." sin haber hecho nada. Si la idea era no mostrar aviso, sigue |

## 9. Comparación con la ronda 5 (Novato I)

- Mejoró: la cuenta de LED quemados (antes 3, ahora 1) y el plano de la lección 12.
- Sigue: alias "Aprendiz" tras recargar, "VF" sin definir, PISTA que regala 470 Ω, lecciones por obediencia, "Ahora juega" tras la Ruta.
- Nuevo respecto a ese informe: toques que atraviesan el test, LOGROS desbordado y práctica nivel 1.

## 10. Tres mejoras

1. Bloquear la entrada del juego mientras haya una capa HTML abierta (test). Arruina la prueba con alumnos.
2. Pedir una predicción o decisión en las lecciones 4, 5, 6 y 8 antes de dar la orden, y que la primera PISTA de la lección 3 explique sin dar 470.
3. Definir voltaje, corriente y "VF" en la lección 1 o 3, y usar en práctica el mismo gesto y orientación de placa que en la Ruta (o presentarlos con una frase).

## 11. No probado

Práctica nivel 2 (solo la primera pantalla) y Experto, JUGAR en línea, partida completa contra bot, Mi informe (copiar y borrar), sonido, táctil real, pila al revés en la lección 13, otros tamaños de pantalla.
