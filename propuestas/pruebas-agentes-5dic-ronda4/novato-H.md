# Jugador de prueba H: novato de 17 años (5-dic, ronda 4)

Pantalla 375x812. Sin tutorial. Solo lo visto en el juego.

## 1. Veredicto: aprendí PARCIALMENTE

Con un pod y medio de práctica entendí que la resistencia frena la corriente, que sin ella la luz se quema, cómo poner el multímetro en V y en mA y cómo leer tres franjas de color (con PISTA y TABLA). No aprendí el sentido del LED, paralelo ni protoboard. Solo completé 1 de 5 pods de práctica, y en la partida no reparé ninguno.

## Diario
1. Carga muy lenta (varios minutos). Los consejos de carga ya enseñan algo: "Un LED sin resistencia se quema: protégelo", "Una resistencia más grande frena más la corriente".
2. SALTAR la intro, APRENDER, "Practicar sin reloj" (Fácil).
3. Pod 1 "El empuje": conecté las puntas a la fuente y giré la perilla. A mitad del pod una orden se colgó y la página volvió a "Cargando taller... 14 %" (progreso perdido; probablemente mi herramienta o el servidor). La segunda carga tardó más de 10 minutos.
4. Pod 1 otra vez: me pidió 9 V, medí la luz (2,00 V), quité el puente, elegí mA y llevé la punta roja al hueco. Chispazo: la luz se quemó porque la negra seguía debajo de la luz. "Poner luz nueva" lo reinició todo. Repetí y pasé, con lectura -14,9 ("las puntas están cambiadas"), y salió "¡POD REPARADO!".
5. Pod 2 "Pinta y aguanta": abrí PISTA. Pinté bien 180 y 220. En la de 470 puse amarillo, violeta, negro (error típico de principiante: una franja por cada dígito; lo simulé a propósito).
6. Aguantar: metí y saqué resistencias mirando Poca/Justa/Demasiada. A 12 V, con las tres puestas, seguía "Demasiada" y no sabía por qué. Al final: "mide 47 Ω" con una X y "Aguantaste, pero una resistencia no mide lo pedido: vuelve a pintarla". Volví a la pintura, abrí TABLA y salí.
7. Partida contra el bot (Fácil, Suave): perdí.

## 2. Qué me enseñó el juego
- a) Resistencia: frena la corriente. Carga: "Una resistencia más grande frena más la corriente". Pod 2: "Poca luz: sobra resistencia", "Se calienta: falta resistencia".
- b) LED sin resistencia: se quema. Carga y menú: "Un LED sin resistencia se quema". Pod 1: "saltaste la resistencia y la luz se quemó". El pod 1 la llama "luz", no LED.
- c) Sentido del LED: no lo aprendí.
- d) Colores: PISTA del pod 2: "Las dos primeras franjas son cifras; la tercera dice cuántos ceros se agregan". La cuarta franja dorada no la vi explicada.
- e) Voltaje y corriente: "Más empuje: más cargas por segundo y más luz" y "El multímetro mide voltios (V, el empuje) y miliamperios (mA, la corriente)". No entendí A frente a mA (la fuente dice "0,023 A" y el aviso "pasa de 20 mA").
- f) Multímetro: en V, una punta a cada lado; en mA, quitar el puente y poner las puntas en el hueco ("En mA las cargas deben pasar por dentro"; "En mA el multímetro es un cable").
- g) Serie y paralelo: vi que al meter resistencias "En el camino: 180 + 220 + 470 Ω" bajan los mA. La palabra "serie" solo la vi al perder ("practica resistencias en serie"). Paralelo: no lo aprendí.
- h) Protoboard: no lo aprendí. El pod 3 de la partida mostraba una placa con agujeros, pero no llegué a jugarlo.

## 3. Resuelto por prueba y error o copiando
- Perilla: girar hasta que el número coincida.
- Medir la luz: copiar la instrucción y soltar las puntas en sus dos lados.
- Corriente: seguir la instrucción; aprobó incluso con las puntas al revés. La segunda vez no me quemé porque el reinicio había soltado las puntas, no porque aplicara "vuelve a V".
- 9 V tras "Poner luz nueva": puse la perilla de memoria.
- Aguantar: tocar resistencias hasta que se ilumine "Justa". No hace falta leer números.
- Pintar: copiar la PISTA y buscar en la tabla.
- Honestidad: quien juega es un modelo que sabe electrónica. Intenté decidir solo con el texto, pero no puedo garantizar que un humano deduzca igual de rápido la regla de los ceros.

## 4. Atascos y confusiones
- "Corriente a 9 V: quita el puente, elige mA y pon las puntas en el hueco": seguido al pie de la letra, con las puntas aún en la luz, quema la luz al mover la primera. El aviso "Antes de mover las puntas, vuelve a V" llega tarde y parece contradecir la instrucción.
- Pod 2: "Sabrás si quedaron bien cuando las uses". Durante toda la prueba las etiquetas dicen "470 Ω" aunque la pintada vale 47; me enteré al final y el botón "Volver a pintar" me llevó otra vez a pintar, antes de un nuevo "¡A aguantar!".
- TABLA dice "Franja 3: multiplicador", la pista y la resistencia dicen "ceros", y la columna muestra "×100 k", "×1 G". Para mí eso son tres idiomas distintos.
- No entendí el límite de tiempo por pod en la partida: solo hay una barra sin número.

## 5. Partida contra el bot
- Marcador arriba: "TÚ x/5" y "BOT SUAVE x/5", más un reloj (empezó cerca de 12:00).
- Mi herramienta fue muy lenta (dos arrastres consumieron unos 3 minutos de reloj), así que la derrota no mide habilidad.
- Los pods 1 y 2 caducaron ("Se acabó el tiempo del pod anterior"). Aun así mi marcador subió a "TÚ 2/5": creí que iba reparando cosas y no había reparado ninguna.
- Pinté 220, 390 y 560 en el pod 2, pero caducó sin darme resultado.
- Al terminar salió primero "RECOMPENSAS +0 XP", sin decir quién ganó. Tras CONTINUAR: "PERDISTE. Tu rival reparó sus 5 pods primero", la regla de victoria (clara), podio (bot 570 puntos, 5:20, 4 pods limpios; yo 0, 2 perdidos) y "Qué repasar". Entonces sí entendí por qué terminó.

## 6. Posibles bugs
Del juego (probables):
1. "Poner luz nueva" (pod 1, paso de corriente) reinicia perilla a 0, puente y puntas, pero la instrucción sigue en "Corriente a 9 V: ..." sin decir que hay que volver a subir el voltaje. Repetir: en ese paso, elegir mA, llevar solo la punta roja al hueco con la negra aún en la luz, tocar "Poner luz nueva".
2. El marcador "TÚ x/5" cuenta pods caducados como avance. Repetir: dejar caducar un pod contra el bot.
3. Texto encimado: en SOLITARIO, "Voltaje, resistencias, reparar y armar" pisa "RIVAL"; en APRENDER queda pegado a los iconos de naves.
4. Por verificar: la barra CALOR del pod 2 se veía vacía aun varios segundos en "Demasiada" (25 mA).
5. Por verificar: en RECOMPENSAS parece leerse "SIM NOVEDADES" (puede ser la fuente de píxeles).
6. Por verificar: en la intro, el botón SALTAR se veía cruzado por una línea diagonal.

Probablemente de mi herramienta:
- El cartel "POD n DE 5" queda mucho rato tapando perilla, puntas e instrucciones, y se mezcla con la ventana PISTA.
- El reloj de "aguantar" solo avanzaba al hacer capturas (unos 0,2 s por captura), mientras el reloj de la partida sí corría en tiempo real.
- Recarga espontánea, cargas de muchos minutos y órdenes colgadas.
- /errores devolvió una lista vacía al final (y tras la recarga).

## 7. Tres mejoras para un principiante
1. En el paso de mA, soltar las puntas solo (o avisar antes de quemar la primera vez) y escribir el orden completo: puntas fuera, quitar puente, mA, puntas al hueco. Tras "Poner luz nueva", restaurar el estado o decir "sube otra vez a 9 V".
2. En "Pinta y aguanta", avisar al pintar (o en la primera prueba) cuál no mide lo pedido, o dejar repintar sin repetir toda la resistencia al cambio de pila. Usar una sola palabra para la tercera franja, con un ejemplo: "47 y un cero = 470".
3. En la partida, mostrar en rojo los pods perdidos, un contador numérico por pod y el ganador en la primera pantalla final. Explicar "LED = esta luz", "0,020 A = 20 mA" y "serie" antes de usarlos.

## Aprendizaje

| Concepto | Qué creía antes | Qué creo después | Aprendido | Pantalla o texto | Qué pude aprobar sin entenderlo |
|---|---|---|---|---|---|
| Resistencia | Nada | Frena la corriente; más resistencia, menos luz | Sí | Carga; pod 2 "sobra / falta resistencia" | "Aguantar" mirando Poca/Justa/Demasiada |
| LED sin resistencia | Nada | Se quema | Sí | Menú; chispazo del pod 1 | No aplica (fallé y ahí lo vi) |
| Sentido del LED | Nada | Nada | No | Ninguna | No aplica |
| Colores | Adorno | 2 cifras y la 3a son ceros | Parcial (180 y 220 medidas bien; 470 mal, y no llegué a corregirla) | PISTA, TABLA, "mide 47 Ω" | Copiar pista y tabla |
| Voltaje y corriente | Nada | Voltios = empuje; mA = cargas por segundo | Parcial | Pod 1, textos bajo el circuito y "¡POD REPARADO!" | Girar hasta el número pedido |
| Medir voltaje | Nada | Una punta a cada lado | Sí | Pod 1 | Soltar puntas donde dice el texto |
| Medir corriente | Nada | Abrir el camino y meter el multímetro en el hueco; mal puesto quema | Parcial | Pod 1, hueco del puente y chispazo | Aprobé con puntas al revés y 9 V de memoria |
| Circuito abierto | Nada | Si falta un trozo no pasa nada | Sí | "Sin el puente el camino está abierto" | Tocar el puente porque lo pedía |
| Reparto de voltaje | Nada | La luz "se queda" unos 2 V | Parcial (no sé para qué sirve) | Pod 1 | Medir sin interpretar |
| Serie | Nada | Resistencias en el mismo camino se suman y bajan los mA | Parcial, sin el nombre | Pod 2 "En el camino"; "Qué repasar" | Tocar hasta verde |
| Paralelo | Nada | Nada | No | Ninguna | No aplica |
| Protoboard | Nada | Nada | No | Solo vi la placa del pod 3 | No aplica |

## 8. Hasta dónde llegué y qué no probé
- Práctica Fácil: pod 1 completo; pod 2 hasta el final de "aguantar" (rechazado por la resistencia mal pintada); no repetí.
- Partida contra el bot completa hasta el resultado (perdida).
- No probé: pods 3 a 5, práctica nivel 2 (Normal), Experto, Ruta protoboard, test de aprendizaje, logros, multijugador, tutorial.
- Presupuesto: pasé las 190 órdenes (unas 250 capturas), casi todo capturas repetidas para que avanzara el reloj de "aguantar". Por eso corté al terminar la partida.
