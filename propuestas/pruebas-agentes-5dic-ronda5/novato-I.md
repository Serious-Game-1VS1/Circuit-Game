# Jugador de prueba Novato I (5-dic, ronda 5)

Perfil: 18 años, nunca estudió electrónica. Pantalla 375x812, unas 310 órdenes. Aviso de honestidad: quien interpreta es un agente de IA que sí sabe electrónica; intenté decidir solo con lo visto, pero los aciertos de cálculo pueden estar contaminados.

## 1. Veredicto: PARCIALMENTE (más que antes)

Test 1/6 antes y 6/6 después (el CSV final dice pre=1, post=6, diferencia 5). Aprendí reglas útiles: la resistencia frena la corriente, el LED tiene sentido, I = (pila - LED) / R, en serie las tensiones se suman, cómo conectar las puntas del multímetro. No aprendí con palabras claras qué son voltaje y corriente, y muchas lecciones se pasan copiando la instrucción. El 6/6 exagera: una pregunta (fusible) no la enseñó nada que yo viera y otra (voltaje en R2) la completé por inferencia.

## 2. Test antes y después

El juego no mostró nota tras el "antes" ("Primera parte lista").

| # | Antes (respuesta) | Resultado | Después (respuesta) | Resultado y origen del acierto |
|---|---|---|---|---|
| 1 Corriente con V y R | 9 V/1000 Ω: "111 mA" (adivinado) | mal | 4,5 V/100 Ω: "45 mA" | bien. Fórmula en el enunciado; los mA y la división los vi en la lección 3 |
| 2 LED al revés | "se quema" (adivinado) | mal | "no enciende ni se quema" | bien por el juego (lección 2). "Ánodo" lo deduje: el juego dice "pata larga" y solo nombra "cátodo" en la 13 |
| 3 Fusible | "0,5 A" (razonado del enunciado) | bien (el único) | motor 1,5/4 A: "2 A" | bien por el enunciado, no por el juego |
| 4 Continuidad y tensión | "pasa; TENSIÓN mide amperios" (adivinado) | mal | "No pasa: cortado; TENSIÓN mide cuánta batería cae en la pieza" | bien por el juego (lecciones 4, 5 y 8) |
| 5 Elegir R | 3,7 V: "470 Ω" (adivinado) | mal | 4,5 V: "220 Ω" | bien por el juego (fórmula de la lección 3) |
| 6 Serie, V en R2 | "4,5 V" (adivinado) | mal | 15 V, 100 y 200: "10 V" | bien: la lección 4 enseñó que las tensiones se suman y la 3 la fórmula; el reparto proporcional (V = I x R) no vi que se explicara, lo inferí o es conocimiento propio |

## 3. Solo con lo que enseñó el juego

- a) Resistencia: "frena la corriente. No tiene polaridad" (al tocar la R puesta, lección 3). Más ohmios, menos mA (100 Ω quema, 2200 Ω tenue, 470 Ω bien).
- b) LED sin resistencia: se quema (consejo del menú "Un LED sin resistencia se quema: protégelo"; resumen 3 "Nunca un LED directo a la pila"). Con 100 Ω vi 70 mA y "se quema sobre 30 mA".
- c) Sentido: sí. Al revés no pasa corriente y no enciende; pata larga al +, lado plano al - (lección 2).
- d) Colores: bandas 1 y 2 cifras, banda 3 ceros (resumen 3). En el panel: marrón 1, rojo 2, naranja 3, amarillo 4, verde 5, azul 6, violeta 7, gris 8, blanco 9; multiplicador negro x1, marrón x10, rojo x100, naranja x1K. La cuarta banda no la aprendí.
- e) Voltaje y corriente: no aprendí una definición. Solo "Más voltaje empuja más corriente" (resumen 7), voltaje en V y corriente en mA.
- f) Medir: tensión con una punta a cada lado de la pieza, pila puesta (4); corriente abriendo el camino y poniendo el multímetro en el hueco, nunca sobre la pila (5); ohmios apagado, en el LED marca OL (6); continuidad apagado, pita en un cable y no en R ni LED (8).
- g) Serie: un solo camino, misma corriente, si falta una pieza se apaga todo (10); tensiones y ohmios se suman (4 y 6). Paralelo: cada rama su camino, recibe los 9 V y no depende de la otra (11).
- h) Protoboard: cada fila de 5 agujeros es un mismo punto, el canal central la corta, las barras + y - recorren el borde (1).
- i) Por lección: 1 protoboard; 2 sentido del LED; 3 pintar R y calcularla; 4 voltaje y suma en serie; 5 corriente en serie; 6 ohmios apagado, suma 470 + 1000 = 1470; 7 más pila exige revisar la R; 8 buscar una falla con continuidad; 9 el interruptor abierto corta y le aparecen los 9 V; 10 serie; 11 paralelo; 12 en un plano cada símbolo es una pieza y cada línea una unión; 13 el diodo deja pasar en un sentido, se queda unos 0,7 V y protege de la pila al revés.

## 4. Logrado solo obedeciendo, sin entender

- Lección 2: medí 9 V sin saber qué significaba hasta leer el resumen.
- Lecciones 4, 5, 6 y 9 (paso 3): puse las puntas donde decía el texto y el paso se completó solo.
- Lección 3, paso 3: pulsé PISTA y me dio "Unos 470 Ω"; además el panel de pintar muestra en vivo "15 mA: bien".
- Lección 8: una sola medida indicada y ya decía qué cable arreglar.
- Lección 12: armé las dos ramas por parecido con la 9 y la 11.
- Lección 13: pasó a la primera porque el diodo ya venía en el sentido correcto; no tuve que decidirlo ni probé la pila al revés.

## 5. Atascos y confusiones

- Lección 2: "Mide su tensión (voltios) a los dos lados" y luego "Está al revés: toca el LED, pulsa girar". En la pestaña MEDIR tocar el LED pone la punta roja; hay que cambiar a DIODOS.
- Resumen 2: "Ojo: su ficha solo garantiza 5 V al revés", justo tras decir que se queda con 9 V. No entendí si se daña.
- Lección 3: "Toca ? Ω, píntala..." (no hay nada llamado "? Ω" hasta tocar la resistencia). El panel tapa la instrucción y parte de la placa.
- Lección 3: "I sale de (V - VF) / R": VF no está definido.
- Lecciones 4 y 5: "Voltímetro: 6,99 V. En su punto." ¿Qué está en su punto?
- Resumen 5: "En paralelo puentea la pieza": "puentear" no se explica.
- Resumen 6: "OL (o un 1) es abierto o fuera de escala".
- Resumen 8: "Si un cable no pita, está cortado", pero en la lección el cable estaba conectado en la fila equivocada.
- mA, Ω, V se usan sin explicar qué son.

## 6. Posibles bugs

Del juego (probables):
1. Lección 12, paso 2: dice "¿Qué LED se apaga? Compruébalo en el plano", pero el plano ya no está en pantalla (lo reemplaza ABRIR INTERRUPTOR). Repetir: armar el plano y pulsar COMPROBAR.
2. Lección 3: el resumen dice "LED quemados 3" y yo solo provoqué la quema pedida. Al repintar de 100 a 2200 banda por banda se pasa por 200 y 220 Ω, que parecen contar como quemados. Repetir: quemar con 100, pintar banda 1 roja, 2 roja, 3 roja.
3. Lecciones 6 y 8: al abrirlas (desde SIGUIENTE LECCIÓN) ya aparece "Esa pieza ya está en la placa. Para quitarla, tócala." sin haber hecho nada. También salió tras colocar bien la primera resistencia en la lección 1.
4. Test: tras recargar, el campo de alias venía con "Aprendiz" y no con "NovatoI". Repetir: hacer el "antes", recargar con ?intro=0, APRENDER, TEST.
5. Test: tras completar las 13 lecciones aún dice "Ahora juega"; hay que pulsar "Ya jugué" (puede ser a propósito).

Menores: lección 5, con el amperímetro cerrando el hueco (14,9 mA) el LED se ve apagado; el menú GIRAR/QUITAR sigue abierto después de "Lo lograste" (lección 2); el resumen 7 dibuja un interruptor que la lección no tenía.

Posiblemente de mi herramienta: arrastrar en el test selecciona texto en vez de desplazar (usé la barra lateral); al escribir sobre el alias precargado quedó "ANovaprendiz"; en la lección 7 un QUITAR seguido de inmediato por un arrastre no surtió efecto; en la 11 un toque doble inició un cable en vez de quitar el LED.

Errores técnicos (/errores): lista vacía.

## 7. Tres mejoras para un principiante

1. Antes de la lección 2, definir en una frase y con dibujo voltaje, corriente, resistencia y sus unidades (V, mA, Ω); quitar o explicar VF, OL, "puentear", y usar "ánodo/cátodo" en las lecciones si el test los usa.
2. Que no baste con obedecer: pedir predecir o interpretar antes del resumen ("marca 9 V: ¿qué crees que pasa?"), y que la primera PISTA explique cómo calcular sin dar "470 Ω".
3. Lecciones 3 y 12: panel de colores que no tape la instrucción y que no cuente quemas mientras se pinta; dejar el plano visible mientras se pregunte por él.

## 8. Alcance

Hecho: intro, test antes, Ruta Protoboard completa (lecciones 1 a 13, en orden, sin saltos), test después con encuesta (útil 4, claridad 3, ganas 4) y revisión de errores. El juego no pidió nombre en la intro; solo el alias del test.

No probado: Práctica sin reloj, JUGAR (bot o en línea), Tabla de colores, Logros, Mi informe, sonido, pila al revés en la lección 13.
