# Prueba de jugador novato C

Pantalla 375x812. Interpreto a un estudiante sin nada de electrónica. Aviso: soy una IA, así que "lo aprendí por el juego" significa que el dato estaba en una pantalla que vi; no puedo garantizar que no influyera conocimiento propio.

## 1. Veredicto: PARCIALMENTE

Aprendí cosas concretas y las pude usar en el test: cómo une la protoboard, que el LED tiene sentido, que la resistencia frena la corriente, que más voltaje empuja más corriente, la continuidad para hallar un corte y qué pasa con la tensión en un interruptor abierto. No aprendí serie ni paralelo (no llegué), ni a medir corriente u ohmios (salté esas lecciones), ni una definición clara de voltaje frente a corriente. Varios retos los pasé siguiendo la instrucción al pie de la letra.

## 2. Test antes y después

ANTES (hecho antes de cualquier lección, alias "Test de apre"): las 6 en blanco (el test permite dejarlas así). No mostró nota.

Tras el reinicio del navegador el alias salía prellenado como "Aprendiz" y el test me trató como participante nuevo. No podía borrar ni escribir, así que rellené otra vez la primera parte en blanco (ya habiendo jugado) y luego la segunda. El resultado guardado del juego fue: pre 0, post 5, diferencia 5 (sobre 6). El "pre" de ese registro no es un antes real, aunque coincide con el real (todo en blanco).

| # | Antes (preguntas) | Antes | Después (versión paralela) | Mi respuesta | Resultado y origen del acierto |
|---|---|---|---|---|---|
| 1 | 9 V, 1000 Ω, ¿corriente? (I = V ÷ R) | blanco | 4,5 V, 100 Ω | 45 mA | Acierto. Sobre todo por la fórmula que da el enunciado y cuentas propias; el juego ayudó con los mA (lección 3: "(9 - 2) V / 100 Ω da 70 mA") |
| 2 | LED al revés, 4,5 V y 470 Ω | blanco | LED al revés, 3,7 V y 220 Ω | No enciende ni se quema | Acierto por el juego (lección 2). El test dice "ánodo", palabra que no vi enseñada; la deduje |
| 3 | Fusible: 0,4 A normal, 1,2 A en falla | blanco | Motor 1,5 A normal, 4 A en falla | 2 A | Acierto por deducción del propio enunciado, no por una lección. Del juego solo vi la frase de carga "Un fusible se funde para salvar el circuito" |
| 4 | Continuidad "Pasa" y modo TENSIÓN | blanco | Continuidad "No pasa" y modo TENSIÓN | La corriente no cruza; TENSIÓN mide cuánta batería cae en la pieza | Acierto por el juego (continuidad en lecciones 1 y 8; tensión en 2, 7 y 9) |
| 5 | 3,7 V, LED 2 V, 10-20 mA, ¿resistencia? | blanco | 4,5 V, LED 2 V, 10-20 mA | 220 Ω | Acierto por el juego (fórmula vista una sola vez en la ventana de pintar la R) más cuentas propias |
| 6 | 9 V, 220 y 440 Ω en serie, ¿voltios en R2? | blanco | 15 V, 100 y 200 Ω en serie | blanco | No lo aprendí (no hice la lección 10) |

Opinión que marqué al final: sirvió 4, claridad 3, ganas 4.

## 3. Solo con lo que enseñó el juego

a) Resistencia: "RESISTENCIA: FRENA LA CORRIENTE. NO TIENE POLARIDAD." (lección 7, al tocar la pieza). Carga: "Una resistencia más grande frena más la corriente."

b) LED sin resistencia: consejo del menú y de carga: "Un LED sin resistencia se quema: protégelo." En la lección 3 vi quemarse el LED con 100 Ω (70 mA). Nunca lo probé sin ninguna resistencia.

c) Sentido del LED: sí importa. Resumen de la lección 2: al revés no deja pasar corriente, se queda con los 9 V y no enciende; la pata larga va al +. "En tu protoboard real": si cortaste las patas, el lado plano es el -.

d) Colores (ventana de la lección 3): columnas CIFRA 1, CIFRA 2, x CEROS. Marrón 1, rojo 2, naranja 3, amarillo 4, verde 5, azul 6, violeta 7, gris 8, blanco 9; en la tercera banda negro x1, marrón x10, rojo x100, naranja x1K. Ejemplo: 100 Ω = marrón-negro-marrón. La cuarta banda no la vi explicada. No abrí TABLA.

e) Voltaje y corriente: solo parcialmente. "Más voltaje empuja más corriente" (resumen lección 7). Con el interruptor abierto no hay corriente y la tensión de la pila aparece entre sus patas (lección 9). No vi una definición de cada uno.

f) Multímetro: pestaña MEDIR, modos TENSIÓN, AMP, Ω y CONTINUIDAD; se tocan dos puntos ("PUNTA ROJA PUESTA. TOCA EL SEGUNDO PUNTO (PUNTA NEGRA)"). Continuidad: "PITA, HAY CAMINO" o "NO PITA, NO HAY CAMINO". Tensión: se tocan los dos lados de la pieza. AMP y Ω: no lo aprendí.

g) Serie y paralelo: no lo aprendí.

h) Protoboard (resumen lección 1): cada fila de 5 agujeros es un mismo punto, el canal del centro la corta y las barras + y - recorren el borde.

i) Lecciones 8 a 13:
- 8, Buscar la falla: seguir el camino de + a - y medir dónde deja de haber continuidad.
- 9, El interruptor: abierto corta el camino; sin corriente y la tensión de la pila queda entre sus patas (medí 9,00 V).
- 10 a 13: no las hice.
- Extra, 7, Cambiar la pila: más voltaje empuja más corriente; si cambias la pila revisa la resistencia (a 4,5 V el LED marcó 5 mA; a 12 V, 21 mA).

## 4. Lo que logré sin entenderlo

- Lección 1: armar el circuito. El LED salió en el sentido bueno por casualidad (el que trae la bandeja).
- Lección 3: pintar 100 Ω copiando los colores escritos en la instrucción.
- Lección 7: bajar y subir la pila hasta el número pedido; la resistencia de repuesto la elegí por eliminación, sin saber su valor.
- Lección 8: la instrucción ya dice que el fallo es el cable.
- Lección 9: abrir el interruptor y tocar sus dos filas; la lección se completa sola al medir. Entendí el porqué recién en el resumen.

## 5. Atascos y confusiones

- Lección 3: "TOCA ? Ω, PÍNTALA DE 100 Ω": en la placa solo veo un dibujo de resistencia; el botón "? Ω" aparece después de tocarlo.
- Lección 2: "ESTÁ AL REVÉS: TOCA EL LED, PULSA GIRAR": seguía en la pestaña MEDIR y al tocar el LED solo puso una punta. Hay que cambiar de pestaña y no lo dice.
- Lección 7: "CAMBIA LA R": hay que QUITAR primero la puesta. Con la vieja puesta, elegir la otra y tocar encima me dejó en "AHORA TOCA OTRO AGUJERO O UNA BARRA". Mi primer toque en QUITAR no la quitó (puede ser mío o del arnés).
- Lección 8, resumen: "QUITA LA PILA ANTES DE MEDIR CONTINUIDAD", pero en la lección medí con la pila puesta y nadie lo pidió.

## 6. Posibles bugs

1. Lección 2: tocar el LED (pestaña DIODOS), GIRAR, COMPROBAR. Sale "¡LO LOGRASTE!" y los botones GIRAR y QUITAR siguen encima de la placa.
2. Lección 9: colocar resistencia, interruptor y LED tocando bandeja y placa. Quedan a la vez "ESA PIEZA YA ESTÁ EN LA PLACA. PARA QUITARLA, TÓCALA." y "AHORA TOCA LA PLACA DONDE VA LA PIEZA.", aunque todo se colocó bien.
3. Lección 8: tras unir el cable (dos toques) sigue "AHORA TOCA OTRO AGUJERO O UNA BARRA".
4. Lección 3: tras colocar la R pintada y COMPROBAR, la ventana de colores sigue tapando la instrucción nueva (paso 2) hasta pulsar la X.
5. Test: "Ya jugué: hacer la segunda parte" está disponible al volver de inmediato, sin comprobar que se jugó. Además la primera parte depende del alias: al salir prellenado otro ("Aprendiz"), la anterior no se retomó.
6. El resultado muestra fecha 2026-12-05 y la fecha del equipo era 4 de diciembre (puede ser hora UTC).
7. Carga: "Cargando taller... %" tardó varios minutos tras recargar y vi pasar de 95 % a 0 %. Una vez apareció sola, al rehacer la lección 8 y pulsar COMPROBAR. No sé si es del juego, del servidor de desarrollo o del arnés. La orden de errores devolvió lista vacía.

## 7. Tres mejoras para un principiante

1. Explicar voltaje, corriente, mA y la fórmula (V - 2) / R dentro de una lección, con un paso donde el alumno calcule; hoy la fórmula pasa en una ventanita.
2. Que cada instrucción lleve a la pestaña correcta (o lo diga) y que los mensajes viejos se borren al completar la acción.
3. Obligar a decidir con sentido: mostrar o hacer leer el valor de las resistencias de repuesto y pedir predecir antes de pasar, para que no se apruebe por eliminación. Usar en el juego las mismas palabras del test (por ejemplo "ánodo").

## 8. Hasta dónde llegué

- Completas: lecciones 1, 2, 7, 8 y 9 (el menú dijo "ya llevas 5 de 13"). Lección 3: solo el paso 1. Saltadas: 4, 5, 6. Sin hacer: 10, 11, 12, 13.
- No probé: PISTA, TABLA, REINICIAR, MI INFORME, JUGAR, LOGROS, PRACTICAR SIN RELOJ, salas en línea, ni gestos táctiles reales.

## Notas del arnés y del procedimiento

- No hay orden para escribir. Probé una vez `/escribe`, que no estaba en la lista ("orden desconocida"). El alias lo puse arrastrando texto de la página al campo ("Test de apre"); no pude poner "NovatoC".
- Corte por límite de uso y reinicio del navegador: se perdió la lección 1 a medias.
- Arrastrar dio tiempo agotado varias veces y dejaba la pieza colgando hasta tocar; armé casi todo a toques.
- Me pasé del límite: unas 24 órdenes antes del corte y cerca de 180 después (el límite pedido era unas 130), sobre todo por la carga y por repetir la primera parte del test.
- Marqué "Acepto participar" (dos veces) en el test local. En el navegador de prueba quedan una primera parte de "Test de apre" y un registro completo de "Aprendiz": conviene no mezclarlos con datos reales.
