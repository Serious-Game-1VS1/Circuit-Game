# Revisión docente, ronda 5 (5-dic)

Revisor: docente de electrónica básica universitaria (agente). Rama `prototipo-v2`, commit `ae4d316`. Navegador sin ventana de 375x812.

**Método**
- Jugué en pantalla la intro, el menú APRENDER y las lecciones 1, 3 y 5 (completa la 3).
- En la práctica de nivel 1 jugué el pod 1 (perilla, V, mA y un chispazo provocado) y miré el pod 2. De los niveles 2 y 3 saqué los retos con `net.practicar` y verifiqué sus cifras con cálculo.
- Ejecuté con `tsx` la pista nueva de `pistaPlaca` (serie y diodo).
- Leí completos `lab.ts`, `testAprendizaje.ts` y el diff de `ae4d316`. Del resto de retos, leí los textos por grep.

**Marcas:** CONFIRMADO = lo vi en pantalla, lo ejecuté o lo calculé. Código = lo leí. Opinión = criterio docente.

## Veredicto: **lo usaría CON CAMBIOS**

- **Como práctica guiada de laboratorio** (la Ruta Protoboard), sí. La física es correcta: todas las cifras que comprobé cuadran con la ley de Ohm. El simulador se comporta como uno real en los casos difíciles: el amperímetro en paralelo con el LED lo puentea, y el chispazo aparece al saltarse la resistencia. Cada lección termina con «cómo hacerlo de verdad» y con valores reales.
- **Como herramienta para enseñar conceptos**, no la usaría todavía:
  - Nunca define voltaje, corriente, resistencia, I, VF ni mA. Usa tres palabras para cada magnitud: tensión / voltaje / empuje, y corriente / cargas / energía.
  - Las cifras salen en mayúsculas («15 MA», «2,2 KΩ»).
  - Casi todos los pasos de «calcula» se aprueban leyendo el resultado en vivo o la primera pista.
- **Para evaluar**, solo como indicio: el test tiene 6 preguntas y dos se contestan con el enunciado.

---

## 1. ¿Enseña? (en pantalla)

| Grav. | Dónde | Conducta exacta | Por qué no enseña | Corrección | Estado |
|---|---|---|---|---|---|
| **Alta** | Intro (`intro.ts:48`), menú, lecciones | La intro es una sola frase: «Soy Chispa. Arreglemos naves antes que tu rival.». En la lección 3, el pintor muestra «I sale de (V − VF) / R» sin haber dicho qué son I, V ni VF. | Se usan los términos antes de definirlos. Un alumno de primer semestre no sabe qué es VF. | Antes de la lección 1, una pantalla con 4 tarjetas: **voltaje (V)** = diferencia de potencial, el «empuje», en voltios; **corriente (I)** = carga por segundo, en amperios, y 1 mA = 0,001 A; **resistencia (R)** = oposición, en ohmios; **VF** = tensión que «se queda» el LED encendido (≈2 V el rojo). Después, usar siempre la misma palabra. | CONFIRMADO (pantalla y grep: no hay ninguna definición en `cliente/src`) |
| **Media** | Textos de los retos (`empuje.ts:122-127`, `freno.ts:64`, `reparar.ts:70-80`, `pistaPlaca.ts:93-122`) | Los retos dicen «empuje», «cargas», «cargas por segundo», «energía» y «luz». La Ruta dice «tensión», «corriente» y «LED». | El alumno no sabe que «empuje», «tensión» y «voltaje» son lo mismo. «Energía» por «corriente» es conceptualmente falso. Es lo «infantil» que señaló el docente. | La metáfora puede quedar, pero solo como glosa la primera vez: «voltaje (el empuje)». Cambiar «energía» por «corriente» y «luz» por «LED». | CONFIRMADO (pantalla del pod 1 y código) |
| **Media** | Lección 3, paso 3 (`lab.ts:106`), y pintor | El pintor escribe en vivo «(9 − 2) V / 470 Ω da 15 mA: BIEN» antes de pulsar COMPROBAR. La pista dice «Unos 470 Ω». | «Calcula» se aprueba probando colores hasta leer BIEN. El cálculo no hace falta. | En el paso de calcular, ocultar los mA y el veredicto hasta COMPROBAR. Pedir antes el valor en un teclado numérico y después pintarlo. La primera pista debe dar la fórmula, no el valor. | CONFIRMADO (pantalla) |
| **Media** | Primera pista de las lecciones 3, 7, 10 y 13 (`lab.ts:106, 148, 180, 207`) | «Unos 470 Ω», «prueba 680 Ω», «Prueba 330 Ω», «R de 470 Ω (amarillo-violeta-marrón)». | Es la primera pista y regala la respuesta (observación del tribunal). | Pista 1: la fórmula con los datos. Pista 2: el resultado redondeado. Pista 3: el color. | Código |
| Media | Lección 3, pasos 1 y 2 | Los colores vienen dictados («marrón-negro-marrón», «rojo-rojo-rojo»). La paleta muestra la cifra y el multiplicador sobre cada color. El valor se ve solo («2,2 kΩ») en cuanto el circuito se cierra. | No se practica leer el código, solo copiarlo. | Dar el valor y pedir los colores sin la cifra impresa (que la TABLA sea la ayuda), o dar los colores y pedir el valor. | CONFIRMADO (pantalla) |
| Media | Lección 1, paso 1 | Cada tira de 5 agujeros ya está dibujada con una línea que los une. | Lo que el paso quiere que el alumno descubra con la continuidad ya está dibujado. | Quitar la línea hasta terminar el paso 2. | CONFIRMADO (pantalla) |
| Media | Lecciones 3 y 5 (paso 1) | La lección 3 pide quemar un LED a propósito con 100 Ω. La 5 pide medir corriente con las puntas sobre la resistencia. | En el simulador sirve, pero en una protoboard real eso quema el LED (y quizá el fusible del multímetro). El texto `real` no lo advierte. | Añadir al `real` de la lección 3: «No repitas el paso 1 en la placa real». Al de la 5: «En la placa real, el paso 1 quema el LED». | Código y pantalla |
| Baja | Lección 3, paso 1 | «filas 1 y 2», pero la placa no tiene números de fila. | El alumno no sabe a qué filas se refiere. | Numerar las filas 1 a 4 en el borde, como en las protoboards reales. | CONFIRMADO (pantalla) |
| Baja | `armar.ts:210` frente a `lab.ts:89` | Armar dice «Los 5 huecos de una **columna** están unidos». La Ruta dice «Cada **fila** de 5 agujeros». | Lo mismo se llama de dos maneras opuestas. | Usar «tira de 5» en los dos. | Código |
| Baja | Pintor | La cabecera dice «× CEROS», pero los colores dicen «×10», «×1K». | Dos ideas para una sola banda. | Escribir «multiplicador (×10 = 1 cero)». | CONFIRMADO (pantalla) |
| Baja | Menú APRENDER | El texto «Y ARMAR» queda tapado por los iconos de las naves. | Defecto visual. | Ajustar la posición. | CONFIRMADO (pantalla) |
| Baja | Pintor abierto | El panel del pintor tapa el texto del paso («repíntala en 2200 Ω»). | Hay que cerrarlo para leer qué se pide. | Mover el panel o repetir el paso dentro de él. | CONFIRMADO (pantalla) |

### ¿Se puede repetir en una protoboard real?
**Sí, en lo esencial.**
- Los `real` de cada lección dan piezas y valores correctos (470 Ω a 9 V, 330 Ω a 6 V, escala de 20 V y de 200 mA, 1N4007 con la franja hacia el −).
- Al final, el informe lista los materiales.
- Faltan cuatro cosas:
  - el modo diodo del multímetro (ver sección 2);
  - la numeración de las filas;
  - advertir los dos pasos destructivos;
  - una placa de 4 filas es más pequeña que una real, pero eso es aceptable.

### ¿El test mide lo que el juego enseña? (`testAprendizaje.ts`)
- **Las claves son correctas.** Comprobé las 12 por cálculo:
  - 9/1000 = 9 mA y 4,5/100 = 45 mA.
  - (3,7 − 2)/100 = 17 mA y (4,5 − 2)/220 = 11,4 mA.
  - 9·440/660 = 6 V y 15·200/300 = 10 V.
  - Fusibles: 0,5 A = 1,25 × 0,4 A, y 2 A = 1,33 × 1,5 A, que se funde con 4 A.
  - Los LED al revés están a 4,5 y 3,7 V, por debajo de los 5 V de su ficha.
- **Media, la pregunta 1 trae la fórmula en el enunciado** («I = V ÷ R»): se contesta sin el juego. CONFIRMADO.
- **Media, la pregunta 6 (divisor de tensión proporcional) no se enseña.** La lección 4 solo enseña que las tensiones se suman, nunca el reparto proporcional entre dos R. Explica el «en blanco» de G en la ronda 4. Hay que añadir esa medida a la lección 10 o cambiar la pregunta. Código.
- **Baja, la pregunta 2 usa «ánodo»**, y el juego nunca dice esa palabra: dice «pata larga (+)». Decir «la pata larga (ánodo)» en el juego o en la pregunta. Hallado con grep.
- **Baja, la pregunta 4 dice «TENSIÓN mide cuánta batería cae en la pieza»**: es impreciso. Mejor: «cuántos voltios caen en la pieza».
- No hay opción «No lo sé», y con 6 preguntas a 4 opciones el azar da 1,5 aciertos. Consultarlo con el tutor, como ya se dijo.
- El fusible solo se practica en el nivel 3 de la práctica, no en la Ruta. Quien solo haga la Ruta no lo ha visto.

---

## 2. Errores de electrónica

### Errores reales
| Grav. | Dónde | Texto o conducta | Por qué está mal | Corrección | Estado |
|---|---|---|---|---|---|
| **Media** | Toda la placa Phaser (fuente pixel en mayúsculas): «15 MA», «70 MA», «3 MA», «2,2 KΩ», «×1K» | Los símbolos del SI distinguen mayúsculas: MA = megaamperio y K = kelvin. | Un docente lo marca como error. Contradice el pedido de «más técnico». | Usar una fuente con minúsculas para unidades, o escribir «mA» y «kΩ» como texto aparte. | CONFIRMADO (capturas de las lecciones 3 y 5) |
| Media | Lección 6, `lab.ts:138-140` | «En el LED marca OL: no puede medirlo». | En un multímetro real, el LED se prueba con el **modo diodo**: marca ≈1,8 V en directa y OL en inversa. Así se identifican el + y el −, que es lo que pidió el docente. En Ω, algunos medidores lo hacen brillar débilmente. | Añadir el modo diodo (▶\|) al multímetro de la Ruta, con una tarea: «identifica el ánodo con el modo diodo». | Código y conocimiento |
| Baja | Amperímetro, `placa3.ts:576` | El arreglo dice «… salta el fusible … Falta una resistencia o es muy pequeña». | El texto ya es cierto. Queda «salta»: el mismo aparato dice «se funde» en `placa3.ts:563`, y el término correcto es «se funde». Por encima de 200 mA un multímetro real marca fuera de escala; el fusible no siempre se funde a 209 mA. | «Más de 200 mA: fuera de escala (puede fundirse su fusible). …». | Código |
| Baja | `lab.ts:175` | «En el pulsador, usa dos patas opuestas». | En el pulsador de 4 patas, dos patas «opuestas» por el lado largo están unidas siempre. Las que conmutan seguro son las de la **diagonal**. | «usa dos patas en diagonal». | Conocimiento |
| Baja | `plano.ts:43` (N4 de la ronda 4) | Los puntos de unión del plano están en las esquinas, no en las T. | Va contra la convención del esquema. | Ponerlos en `filas[1]`. | Código, sigue igual |
| Baja | `empuje.ts:204` (N3 de la ronda 4) | El fusible «muy justo» dibuja el chispazo. «Se fundió enseguida» sale también con 1,07 veces el consumo. | El dibujo contradice el texto. | Ver la ronda 4. | Código, sigue igual |
| Baja | `circuit.ts:14` | `LED_VF_COLOR` lleva el comentario «PROVISIONAL … el docente debe confirmarlas». | Los valores son razonables: rojo 2,0, amarillo 2,1, verde 2,2, azul 3,1 y blanco 3,2 V. Ojo: un verde «puro» (InGaN) cae unos 3 V; 2,2 V es el verde clásico (GaP). | Confirmarlo con el tutor y decir en la ficha «verde (clásico) ≈ 2,2 V». | Código |

### Simplificaciones aceptables (no son errores)
- El LED se modela con VF fija y «se quema» por encima de 30 mA. En la realidad, 70 mA lo degradan rápido aunque no siempre al instante. Es aceptable para el nivel.
- La pila tiene una resistencia interna de 0,5 Ω (una de 9 V real tiene unos 1 a 2 Ω). La diferencia no se nota en las cifras.
- La continuidad pita por debajo de 50 Ω, como en un multímetro real.
- El interruptor abierto marca 9,00 V, y el texto dice «casi toda».
- Los fusibles de 8 y 16 mA no existen en el comercio, pero el reto enseña bien la regla de 1,25 a 2 veces.

### Verificado y correcto (cálculo)
- **Lecciones:**
  - Lección 3: 7/100 = 70 mA (quema), 7/2200 = 3,2 mA (tenue) y 7/470 = 14,9 mA. Son las cifras que vi en pantalla.
  - Lección 4: 7 + 2 = 9 V.
  - Lección 7: 4,5 V da 5,3 mA; 12 V con 470 Ω da 21,3 mA (demasiado); 12 V con 680 Ω da 14,7 mA. La R cae unos 10 V con las dos.
  - Lección 10: 5/330 = 15,2 mA. Lección 11: 6,8/470 = 14,5 mA. Lección 13: 6,3/470 = 13,4 mA.
- **Práctica, nivel 1, pod 1:** a 6 V, 4/470,5 = 8,5 mA. La fuente marcó 0,009 A y el LED 2,00 V. Con las puntas en mA sobre el LED marcó 12,8 mA, que da 6/470,5 = 12,75 mA, y el LED se apagó: correcto, porque el aparato lo puentea. CONFIRMADO (pantalla).
- **Práctica, nivel 2:**
  - Empuje: 330 Ω entre 16 y 19 mA; 8 V da 18,2 mA y 7 V da 15,2 mA, así que la única respuesta es 8 V.
  - Freno (180, 220 y 330 Ω, olas de 9, 7, 5, 12 y 15 V): toda ola tiene alguna combinación en serie dentro de 10 a 20 mA.
  - Reparar: 4/220 = 18,2 mA.
  - Paralelo: 12,5 y 14,9 mA.
- **Práctica, nivel 3:**
  - Fusible: 10/820 = 12,2 mA; 1,25 veces son 15,2 mA, así que el de 16 mA es el único justo.
  - Freno (180, 330 y 470 Ω, olas de 6, 12, 4 y 10 V): todas las olas tienen solución.
  - Plano: 7/690 = 10,1 mA, en el límite pero correcto.
- **Código de colores:** del pintor y del pod 2, con el negro deshabilitado como primera cifra. Correcto.

---

## 3. Lo que pidió el docente real

| Punto | Estado | Por qué |
|---|---|---|
| Más realista y técnico, menos infantil, menos distracción | **A medias** | La Ruta usa una protoboard, TENSIÓN/AMP/Ω y valores reales. Pero siguen las naves, Chispa, XP, insignias, «luz», «empuje», «cargas», «energía» y las unidades en mayúsculas («MA»). |
| Voltaje de batería ajustable | **Hecho** | Lección 7 (PILA ± entre 3 y 12 V) y la perilla de la fuente en la práctica. |
| Símbolos esquemáticos | **A medias** | Plano de la lección 12 y «armar» del nivel 3. Las piezas de la gaveta y de la placa son dibujos, sin su símbolo. Los puntos de unión siguen mal. |
| Cada LED con su voltaje | **A medias** | Está en el motor (`LED_VF_COLOR`), pero la ficha del LED (`tablero3.ts:75`) no lo dice. Solo aparece en el «porqué» de la perilla y como «−2» en las cuentas. |
| Identificar + y − | **Hecho** | Pata doblada (+), lado plano (−), barras + y −, bornes de la fuente y franja del diodo. Falta el modo diodo del multímetro. |
| Tocar una pieza para ver información | **A medias** | Sale una línea («Resistencia: frena la corriente. No tiene polaridad.»). No da valores, VF, corriente máxima ni símbolo. |
| Retos por fases con frases guía | **Hecho** | «Lección n/13 · paso k/3» con su instrucción, y las metas por paso en los pods. |
| Trivia | **No** | `lab.ts:3` dice «sin preguntas». El parámetro `puertas` no existe en el código. |
| Elegir colores de la resistencia y otros componentes | **A medias** | El pintor de resistencias está bien. El color del LED y otros componentes no se eligen: vienen dados. |
| Que sirva para evaluar qué sabe el alumno | **A medias** | «Mi informe» cuenta comprobaciones, medidas, quemados y pistas, pero solo en el navegador y para copiar y pegar. El test pre/post tiene 6 ítems, 2 débiles. Nada llega al docente desde la Ruta. |
| Que lo armado funcione en la vida real | **Hecho, con matices** | Los valores son reales y correctos y hay un texto `real` por lección. Faltan el aviso de los pasos destructivos (lecciones 3 y 5) y la numeración de filas. |

---

## 4. Ronda 4: arreglos de `ae4d316` y lo que sigue abierto

### Los cuatro arreglos
1. **Lección 7 (`lab.ts:147-148`): correcto.**
   - El paso 2 acepta medir sobre la de 470 o la de 680 Ω: a 12 V, cualquiera de las dos sola cae unos 10 V.
   - El paso 3 ahora dice «Deja una sola R que no fuerce al LED».
   - Caso raro, nuevo pero menor: con 470 y 680 Ω en serie, ninguna cae entre 9,5 y 10,5 V (4,1 y 5,9 V) y el paso 2 no avanza hasta quitar una. Es poco probable.
   - Lo comprobé con código y cálculo.
2. **Amperímetro (`placa3.ts:576`): correcto.** «Falta una resistencia o es muy pequeña» ya es cierto. Queda el «salta» frente a «se funde» (baja). Código.
3. **Pista del LED o diodo al revés (`pistaPlaca.ts:86-104`): correcto.** Lo ejecuté:
   - Serie con el primero girado: «El LED de más arriba está al revés».
   - Con el segundo girado: «El LED de más abajo…».
   - Diodo girado: «El diodo está al revés».
   - LED girado: «El LED está al revés».
   - Con los dos LED girados vuelve al texto genérico, que dice «el LED» en singular y «Tócalo» (baja).
   - **Efecto pedagógico (opinión, media-baja):** la pista ahora dice exactamente qué pieza girar, y eso regala el diagnóstico. Mejor: primero «Mide la tensión en cada LED: el que se queda con casi toda la pila es el que está al revés», y nombrarlo solo en la 2.ª pista (`veces ≥ 2`).
4. **Orden en la lección 3 y en el pod 1: correcto.**
   - Lección 3: repintar repone el LED; lo vi en pantalla (3 mA tenue, «¡Paso logrado!»).
   - Pod 1: «aparta las puntas, quita el puente, elige mA y ponlas en el hueco» es el orden seguro. En pantalla, al poner mA antes de mover las puntas y llevarlas una a una al hueco, saltó el chispazo con «saltaste la resistencia», que es físicamente correcto: con una punta ya en el hueco y la otra en el LED se salta la resistencia.
   - No introduce fallos nuevos.

### Lo demás de la ronda 4 (una línea por punto)
- «Poner luz nueva» pone el voltaje en 0 y la meta sigue en «Corriente a 6 V»: no lo comprobé de nuevo. No hay cambios en ese código, así que lo supongo **sigue**.
- Contra el bot, un pod caducado suma en «TÚ x/5»: **sigue** (no hubo cambios).
- La TABLA dice «multiplicador» y la pista «ceros»: **sigue**. El pintor mezcla los dos («× CEROS» con «×10»).
- PROGRESIVO contra el bot da la insignia «Fácil completo»: **sigue**.
- TABLA y PISTA dejan pasar el Tab; Enter en mA hace corto; recargar pierde la partida: **sigue**, sin revisar.
- Fusible «muy justo» con chispazo (N3): **sigue** (`empuje.ts:204`).
- Puntos del plano (N4): **sigue** (`plano.ts:43`).
- Chispas dibujadas entre 20 y 30 mA (`empuje.ts:199`): **sigue**.
- «Energía» por «corriente» en `pistaPlaca` (N6): **sigue**.
- «Patas opuestas» del pulsador (N10): **sigue**.
- Definir V, I, R, mA y VF: **sigue** (lo más importante).
- Dictar menos en las lecciones 7, 8 y 10: **sigue**.
- Asegurar que todos pasen por la lección 2: **sigue**; no es obligatoria.
- Test sin «No lo sé» y con la pregunta 1 autocontestada: **sigue**.

---

## Las 5 cosas que arreglaría primero
1. **Definir V, I, R, mA y VF** en una pantalla antes de la lección 1, y usar una sola palabra por magnitud en todo el juego: fuera «energía», y «empuje» y «luz» solo como glosa.
2. **Unidades bien escritas** (mA, kΩ) en la placa y el pintor: es lo primero que ve un docente.
3. **Que «calcula» exija calcular:** ocultar los mA y el BIEN en vivo en el paso de COMPROBAR de las lecciones 3, 7 y 10, y escalonar las pistas (fórmula, luego valor, luego color).
4. **Test:** quitar la fórmula de la pregunta 1, decir «ánodo» en el juego, y enseñar el reparto de tensión en serie (lección 10) o cambiar la pregunta 6. Añadir «No lo sé» tras consultarlo con el tutor.
5. **Realismo de taller:**
   - el modo diodo en el multímetro, para identificar + y −;
   - el VF en la ficha del LED;
   - numerar las filas;
   - advertir en el `real` de las lecciones 3 y 5 que el paso 1 quema el LED en una placa real;
   - pulsador «en diagonal».

## Lo que no revisé
- **En pantalla:**
  - las lecciones 2, 4, 6 a 13;
  - los pods 3 a 5 del nivel 1;
  - todos los pods de los niveles 2 y 3 (sus cifras las calculé);
  - la pantalla del test (no acepté el consentimiento, para no dejar datos de prueba; las preguntas las revisé en el código);
  - «Mi informe» (solo leí el código).
- **No revisé:** el juego en línea, la carrera, el podio, las recompensas, el teléfono real ni la suite de pruebas.
