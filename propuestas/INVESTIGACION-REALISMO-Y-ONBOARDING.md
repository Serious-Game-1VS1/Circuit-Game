# Realismo técnico y onboarding sin tercero para CircuitSync

Estado: borrador de investigación para validación docente. Fecha: 1-dic-2026.
Complementa `prototipo-v2/MAPA-CONTENIDOS.md` (25 conceptos, fuentes S1–S13); no lo repite. Las fuentes nuevas se citan como [R1]…[R27] (lista en la sección 6).

**Cómo leer las marcas.** «Leído» = la página o ficha se abrió y se leyó en esta revisión. «Extracto» = solo se vio un resumen de buscador; hay que abrir la fuente antes de citarla en la tesis. «Inferencia propia» = razonamiento de este documento, no afirmado por una fuente.

---

## 1. Realismo técnico del LED y la resistencia

### 1.1 Por qué se quema un LED sin resistencia

- **Lo que fija el punto de trabajo es la corriente, no la tensión.** Por debajo de un umbral casi no pasa corriente; al superarlo, un aumento pequeño de tensión produce un aumento grande de corriente [R3, leído]. Por eso los LED se polarizan con corriente y sus fichas grafican la intensidad luminosa frente a la corriente [R12, extracto]. El LED no obedece V = I·R con un R fijo: «clava» su tensión cerca de Vf y deja que la fuente entregue lo que pueda.
- **La resistencia en serie «se queda» lo que el LED no usa.** Con 9 V y un LED de 2,2 V, la resistencia absorbe 6,8 V y fija la corriente con I = V/R [R2, leído]. Sin ella, nada limita la corriente salvo la resistencia interna de la fuente [R-foro, extracto]; con una fuente rígida y un voltaje bastante mayor que Vf, el LED puede destruirse casi al instante [R1, leído].
- **Matiz de realismo (importante para el juego).** Hay casos en que un LED sobrevive sin resistencia: pilas de botón de 3 V, que tienen resistencia interna apreciable (un experimento la estima en unos 13 Ω; extracto, no verificado), o fuentes cuya tensión es casi igual a Vf [R-foro, extracto]. La regla pedagógica correcta es «con pila de 9 V o más, nunca sin limitador», no «nunca, en ningún caso».
- **Cómo muere realmente.** Los resúmenes de fiabilidad indican que la sobrecorriente produce sobre todo un LED que queda **apagado** (hilo de conexión interno fundido, circuito abierto) o, menos a menudo, en cortocircuito; no encontré una fuente que describa una «explosión» como modo de falla típico [R12, extracto]. Consecuencia de diseño: mostrar el LED **ennegrecido y sin luz** (con humo o chispa como licencia gráfica) es más fiel que una explosión grande.
- **El orden de armado no importa eléctricamente.** En un lazo en serie la corriente es la misma en todos los elementos, así que «resistencia primero y luego el LED» y «LED primero y luego la resistencia» funcionan igual una vez cerrado el circuito [S10; inferencia propia]. Lo que sí es verdad y realista: **se arma con la pila desconectada y se cierra el circuito al final**. Recomendación: que la regla del juego sea «el camino de la corriente debe pasar por la resistencia antes de cerrar el interruptor», y no «el orden de colocación».
- **Interruptor sin carga.** Cerrar un interruptor entre los dos bornes de una pila, sin resistencia ni LED, es un cortocircuito (inferencia propia). Con LED y sin resistencia, es el caso del LED que se quema. Son dos retos distintos con dos animaciones distintas.

### 1.2 Datos publicados (para fijar las constantes del motor)

| Dato | Valores publicados | Fuente | Estado |
|---|---|---|---|
| Vf a 20 mA, por material | rojo ≈1,8; ámbar 2,0; amarillo 2,2; verde 3,5; azul 3,6; blanco 4,0; infrarrojo 1,2 V | [R1] | leído |
| Vf, familia 5 mm estándar | rojo 1,8–2,2; amarillo 2,0–2,4; verde 1,9–2,4 V (tabla con texto desalineado) | [R9] | leído, a confirmar |
| Vf, LED rojo/amarillo/naranja | 1,85–2,5 V; promedio útil 2,2 V | [R2] | leído |
| Vf, LED RGB de 5 mm a 20 mA | rojo 1,6–2,4 (típ. 2,0); verde y azul 2,8–3,6 (típ. 3,2) V | fichas de RS y Multicomp [R10] | extracto |
| Corriente nominal | 10–30 mA; lo más común 12–20 mA; ≈5 mA para indicador | [R1] | leído |
| Corriente «máxima» | 20 mA [R8, leído]; 25 mA por chip (RGB RS) y 30 mA (Lumimax, Kingbright L-53 rojo) [R10]; 50/35 mA (RGB Futurlec) | varias | **fuentes distintas** |
| Tensión inversa máxima | 5 V en las fichas de 5 mm consultadas | [R10] | extracto |
| Potencia disipada | ≈100–105 mW (Kingbright L-53 súper rojo/verde) | [R10] | extracto |

**Lectura para el juego.**
1. La tabla de Electronics Tutorials [R1] es por **material** (GaAsP, AlGaP, SiC), mientras que las fichas modernas de LED verde, azul y blanco (InGaN) dan ≈3,0–3,2 V [R10]. Los valores del motor (verde 2,1; azul 3,1; blanco 3,2 V) mezclan ambas generaciones: el verde de 2,1 V corresponde a un verde «clásico» (amarillo-verdoso); el verde puro actual ronda 3,2 V. Conviene que el docente decida y que la ficha del LED diga «LED verde clásico».
2. El umbral «30 mA = daño» del motor es defendible (varias fichas lo dan como corriente continua máxima), pero **no es universal** y Tinkercad avisa ya a partir de 20 mA [R18]. Sugerencia: mostrar «zona segura 10–20 mA», «precaución 20–30 mA» y «daño >30 mA»; el 30 sigue marcado como «máximo típico, depende del modelo».
3. El juego puede afirmar que al revés «no enciende». Con una pila de 9 V la tensión inversa supera los 5 V de las fichas consultadas y el LED podría dañarse aunque haya resistencia (inferencia propia, no verificada); por eso conviene no enseñar «al revés es siempre inofensivo».

### 1.3 Identificar ánodo y cátodo

- **Pata larga = ánodo (+); pata corta = cátodo (−)**, en un LED nuevo [R1, R5, R8]. **Lado plano en el borde del plástico = cátodo** [R1, R5, extracto SparkFun].
- **Electrodo interior:** el electrodo grande es el cátodo y el pequeño el ánodo [R8, leído]. Útil cuando las patas están recortadas, caso en que la longitud deja de ser fiable [extracto].
- **Multímetro en modo diodo:** punta roja al ánodo y negra al cátodo; el LED puede encender débilmente y el aparato marca una caída (≈1,6 V en un ejemplo) [R6, leído]. En sentido inverso marca OL [R7, leído]. Se mide **con el circuito sin energía** [R7].
- **Prueba con pila de 3 V y resistencia:** es práctica habitual en cursos, pero **no la encontré en ninguna página leída** (el artículo de Digi-Key que la podría contener no la trata [R5]). Se deja como «a verificar»; con una pila CR2032 y una resistencia de 220 Ω la corriente sería (3 − 2)/220 ≈ 5 mA (cálculo propio).
- En LED de montaje superficial las marcas varían entre fabricantes y hay que mirar la ficha [R5, leído]; no aplica a un juego de piezas de 5 mm.

### 1.4 Cálculo, valor comercial y potencia

- **R = (V − Vf) / I** [R1, R2, R4, leídos]. Ejemplo con los datos del motor: (9 − 1,9) V / 15 mA = 473 Ω; el valor E12 más próximo es **470 Ω**, que da 15,1 mA (coincide con el mapa, C09).
- **Elegir el valor normalizado siguiente por encima** cuando se quiere asegurar la corriente: 300 Ω no existe en E12 y se usa 330 Ω (≈9,1 mA con 5 V y LED ámbar) [R1, leído]; con 100 Ω la corriente sube a ≈30 mA [R1].
- **Potencia de la resistencia:** P = V·I = I²·R. Ejemplo: 290 Ω y 20 mA disipan 0,116 W; basta una de 1/8 W [R4, leído]. En el motor, 470 Ω a 15 mA disipan ≈0,11 W (cálculo propio): muy por debajo de 1/4 W. Con 12 V y 47 Ω, ≈2,2 W (mapa, C14).
- **El valor «1/4 W» es un límite térmico** que depende del tamaño, del material y de la temperatura ambiente; los fabricantes lo dan a 70 °C y con aire libre, y se recomienda dejar margen [R15, extracto].
- **E12 es ±10 %, y ±5 % corresponde a E24**: ya señalado en el mapa (C13); sigue pendiente de corregir en la interfaz.

### 1.5 Errores típicos en la vida real y cómo se ven

| Error | Qué se observa en el banco | Fuente |
|---|---|---|
| LED sin resistencia | Brilla muy fuerte un instante y queda apagado (abierto) o parpadea; a veces se calienta | [R1, R12] |
| LED invertido | No enciende, no pasa corriente; no suele dañarse con tensiones bajas | [R1, R5, R8] |
| Resistencia de valor alto | Brillo tenue o nulo | [R18: «a más resistencia, menos brillo»] |
| Resistencia de valor bajo o potencia insuficiente | La resistencia se calienta; el LED se sobrecarga | [R15] |
| Ambas patas en la misma tira de la protoboard | El componente queda puenteado; no pasa corriente por él | [R26, extracto] |
| Pata mal insertada | Circuito abierto; no enciende | [R26, extracto] |
| Cortocircuito en una pila de 9 V | Calentamiento fuerte del cable y de la pila; riesgo de incendio | [R14] |

### 1.6 Seguridad con baterías

- Un objeto metálico que toca a la vez los dos bornes de una pila de 9 V puede causar un cortocircuito con calor suficiente para iniciar un fuego (ejemplo clásico: lana de acero) [R14, extractos de bomberos y del NPS]. Las pilas «débiles» pueden seguir siendo peligrosas.
- Recomendaciones de almacenamiento: cubrir los bornes con cinta y no guardarlas sueltas junto a monedas, clips u otras pilas [R14, extracto].
- Hábitos que el juego puede premiar: **pila desconectada mientras se arma**, **cerrar el circuito al final**, **no tocar la resistencia si se calentó**, **medir con el circuito sin energía cuando sea resistencia o continuidad** [R7].

### 1.7 «Cómo replicarlo en la vida real» (mini-lista)

Materiales: protoboard, pila de 9 V con clip, 1 LED rojo de 5 mm, 1 resistencia de 470 Ω y 1/4 W (amarillo-violeta-marrón-dorado), 2 cables de conexión, multímetro (opcional).

1. Con la pila **desconectada**, identifica las patas del LED: pata larga = ánodo (+), lado plano = cátodo (−).
2. Inserta la resistencia con una pata en la tira A y la otra en la tira B (nunca ambas en la misma tira).
3. Inserta el LED con el ánodo en la tira B y el cátodo en la tira C.
4. Cable de la tira C al borne − de la pila. Cable del borne + a la tira A.
5. **Conecta la pila al final.** Debe encender con ≈15 mA.
6. Si no enciende: gira el LED, revisa las tiras y mide con el multímetro en paralelo (≈7,1 V en la resistencia y ≈1,9 V en el LED; valores teóricos del motor).

Seguridad: no unir los bornes con un cable ni con un metal; desconectar antes de cambiar piezas.

---

## 2. Qué enseñan bien los simuladores y qué dice la evidencia

### 2.1 Referentes

- **PhET Circuit Construction Kit.** Muestra la corriente con círculos que se mueven; hay un indicador de fuego cuando se supera un valor muy alto (la guía del docente lo describe para más de 15 A) [R16, extracto]. PhET trabaja con entrevistas a estudiantes que no conocen el tema y describe un «andamiaje implícito» (guiar sin que el alumno se sienta guiado) basado en afordancias, restricciones, señales y retroalimentación [R16, extracto]. Un resumen de SERC indica que el aprendizaje conceptual con la simulación es igual o mejor que con equipo real en varios estudios [R16, extracto].
- **Falstad (CircuitJS).** Usa color para la tensión (verde positivo, gris tierra, rojo negativo) y puntos amarillos móviles para la corriente, con velocidad proporcional; al pasar el cursor sobre una pieza muestra una descripción breve y su estado [R17, extracto]. Idea transferible: **el color dice la tensión y el movimiento dice la corriente**.
- **Tinkercad Circuits.** Avisa sobre el LED cuando la corriente supera lo recomendado (el tutorial muestra 30,9 mA frente a 20 mA) y, sin resistencia, advierte que podría quemarse [R18, leído y extracto]; algún material de aula describe una estrella roja sobre el LED [R18, extracto]. No confirmé que muestre una explosión.
- **Juegos de circuitos.** *Kirchhoff's Revenge* (ganancias similares a la instrucción sola, pero inferiores al combinarlo según el extracto), un juego de serie/paralelo con pretest y postest en 14 instituciones y *E&E Electrical Endeavours*, que concluye que la indagación abierta no basta y que hace falta equilibrar juego y guía [R24, extractos]. Ninguno es específico de LED. **Lección:** un juego aislado no garantiza aprendizaje; hay que incluir explicación breve tras el fallo.

### 2.2 Evidencia de aprendizaje

| Principio | Qué dice la evidencia | Aplicación | Fuente |
|---|---|---|---|
| **Fallo productivo** | Resolver y fallar antes de recibir la explicación mejora el aprendizaje conceptual (meta-análisis de 53 estudios: g = 0,36; 0,37–0,58 si se aplica con fidelidad); el efecto se invierte en grados 2–5 y en habilidades generales. Frente a una versión con andamiaje, la diferencia no es significativa (g = −0,08). | Dejar que el LED se queme **sin pista previa** y explicar justo después; no esperar que el fallo solo enseñe | [R19, extractos] |
| **Predecir, observar, explicar** | Estrategia de White y Gunstone (1992). Los estudios sobre su efecto son variados; una versión por computador favoreció las conversaciones de aprendizaje [R20, extractos]. No encontré tamaños de efecto. | Pedir una predicción de un toque antes de probar | [R20] |
| **Ejemplos resueltos** | Reducen la carga extraña en novatos, pero el efecto se invierte con la experiencia; se aconseja desvanecer pasos poco a poco | Primer circuito resuelto a la vista; luego retirar la resistencia y luego el valor | [R22, extractos] |
| **Multimedia (Mayer)** | Coherencia (quitar lo superfluo), señalización, segmentación y preentrenamiento (aprender antes los nombres de las piezas) mejoran el aprendizaje; el texto en pantalla redundante con la narración ayudó solo en 8 de 12 pruebas | Pocas palabras, gráfico señalizado, piezas con nombre desde el inicio | [R21, extractos] |
| **Divulgación progresiva** | Mostrar primero lo importante y el resto bajo demanda; en móvil, diferir lo secundario; ojo: lo oculto puede no encontrarse | Ficha «?» bajo demanda; botón visible | [R23 NN/g, extracto] |
| **Microaprendizaje** | Lecciones de segundos a pocos minutos; la evidencia de eficacia es dispersa y mixta | Retos de 30–60 s; no vender el formato como «probado» | [R25, extractos] |

Límite común: casi toda la evidencia de fallo productivo proviene de matemáticas y ciencias con alumnado de secundaria o superior y no de juegos móviles de electrónica; la transferencia al juego es una hipótesis razonable, no un hecho.

### 2.3 Explicar el «porqué» en una o dos líneas más un gráfico

Fórmula que combina las fuentes: **hecho observable + causa en una frase + gráfico señalizado**. Ejemplo: «Pasaron 180 mA y el LED aguanta 20» (hecho), «sin resistencia nadie frena la corriente» (causa), y una barra de mA que desborda en rojo, con la zona segura sombreada. El gráfico lleva el peso; el texto solo nombra la causa.

---

## 3. Onboarding sin tercero

### 3.1 Patrones respaldados

- **Aprender haciendo, no leer.** Las guías de onboarding de Apple, Roblox y Unity recomiendan que la primera interacción sea la mecánica central, con ayuda ligada al contexto y sin cargar todo al inicio [R23, extractos; fuentes de industria, no estudios controlados].
- **No concentrar la ayuda al inicio** («don't frontload») y entregarla en el momento en que se necesita [R23 Smashing, extracto; es de 2014].
- **Ayuda permanente y de consulta:** un acceso tipo «Cómo se juega» o pistas visibles que prolonguen el tutorial [R23 Apple y Unity, extractos].
- **Móvil:** no hay «hover»; la ayuda se activa con un toque o una pulsación larga y se muestra como panel inferior corto [R23 NN/g, extracto; inferencia propia en la solución concreta].
- Medir dónde abandonan los jugadores (embudo por paso) [R23 Unity, extracto].

### 3.2 Ejemplo de las tres primeras pantallas (propuesta)

1. **Pantalla 1, «Enciende el LED».** Sobre la mesa: una pila de 9 V, un LED y una protoboard; sin párrafos. Una mano animada arrastra el LED a la placa. Texto único: «Arrastra el LED». Al soltarlo aparece el interruptor parpadeando.
2. **Pantalla 2, el fallo seguro.** Al cerrar, el LED se quema (humo, barra de mA desbordada). Panel de dos líneas: «Sin resistencia pasaron 180 mA. El LED aguanta 20.». Botón «Reintentar» y botón de foco «¿Por qué?».
3. **Pantalla 3, la solución descubierta.** El inventario ahora destaca una resistencia con un halo suave. El alumno la arrastra al camino; al cerrar, enciende y la barra queda en verde. Mensaje de una línea: «La resistencia se quedó 7,1 V y limitó la corriente a 15 mA.»

### 3.3 Reglas para pantalla pequeña (inferencia propia, no verificadas en esta revisión)

- Texto máximo de 2 líneas (~90 caracteres); el detalle vive en el «?».
- Objetivos táctiles de al menos 44–48 px (guías de Apple y Material: no abiertas en esta revisión).
- Todo estado crítico (quemado, tenue, correcto) se codifica también con ícono o forma, no solo con color.
- Nada importante bajo el dedo: panel de feedback en la parte inferior, zona de juego arriba.

---

## 4. Recomendaciones concretas para CircuitSync

### 4.1 Secuencia de las primeras 6 acciones del alumno

| # | Acción | Qué ve | Concepto (mapa) |
|---|---|---|---|
| 1 | Arrastra el LED a la placa y cierra el interruptor | LED ennegrecido, humo, barra de mA desbordada | C08, C09 (fallo productivo) |
| 2 | Toca «¿Por qué?» | Dos líneas + barra con zona segura | C08 |
| 3 | Arrastra la resistencia al camino y cierra | Enciende; flecha de corriente; barra en verde | C09 |
| 4 | Toca la resistencia y cambia su valor (4,7 kΩ y luego 470 Ω) | Tenue y luego correcto; la barra sube y baja | C02, C08, C13 |
| 5 | Gira el LED (toque) | No enciende; corriente 0 mA; etiquetas pata larga/plana | C05, C06 |
| 6 | Predice con deslizador y comprueba con el multímetro en la resistencia y en el LED | ≈7,1 V + ≈1,9 V = 9 V | C16, C21 |

Después: ejemplo resuelto a la vista en el nivel 1, resistencia vacía en el nivel 2 y valor a calcular en el nivel 3 (desvanecimiento).

### 4.2 Ocho textos de feedback (≤ 2 líneas, español)

1. **LED sin resistencia, se quema:** «Pasaron 180 mA y el LED aguanta unos 20: sin resistencia nadie frena la corriente. Pon una resistencia en serie.»
2. **LED al revés, no enciende:** «El LED solo deja pasar corriente en un sentido; al revés pasan 0 mA. Gíralo: pata larga (ánodo) hacia el +.»
3. **Corriente baja, poco brillo:** «Pasan solo 3 mA: enciende, pero tenue. Menos resistencia, más corriente; busca entre 10 y 20 mA.»
4. **Correcto:** «Bien: 15 mA, dentro de la zona segura. La resistencia se quedó los 7,1 V que el LED no usa.»
5. **Resistencia que se calienta:** «La resistencia disipa 2,2 W (P = I²·R) y solo aguanta 0,25 W: se recalienta. Sube su valor para bajar la corriente.»
6. **Valor comercial más cercano:** «El cálculo da 473 Ω, pero ese valor no se vende. En la serie E12 el más cercano es 470 Ω (15,1 mA).»
7. **Identificar patas:** «Pata larga = ánodo (+); lado plano = cátodo (−). Con patas recortadas, mira dentro: el electrodo grande es el cátodo.»
8. **Cómo repetirlo en la vida real:** «En la protoboard: pila de 9 V + → resistencia de 470 Ω → LED (pata larga primero) → pila −. Conecta la pila al final.»

(Los números del texto 1 son ilustrativos: en el juego deben salir del motor para la combinación real de pila y LED.)

### 4.3 Visualizaciones, por orden de utilidad

1. **Barra de corriente con zona segura** (sombreada 10–20 mA, precaución 20–30, daño >30) y una marca «máximo del LED». Es la más económica y la más comprensible, y la comparte Tinkercad con su aviso de mA [R18].
2. **Animación de flujo:** puntos que se mueven con velocidad proporcional a la corriente (con tope), como en Falstad y PhET [R16, R17]. Se detiene en el LED invertido: muestra el «solo un sentido» sin texto.
3. **Humo y chispa** en el LED quemado, y LED ennegrecido. Es fiel a la falla real (queda apagado) con efecto reconocible [R12].
4. **Resistencia que se calienta:** cambio de color progresivo, vibración y barra de potencia contra 0,25 W [R15].
5. **Color por tensión** en el multímetro (rojo, verde) y la suma 7,1 + 1,9 = 9 V en una mini-barra apilada.

### 4.4 Cinco errores comunes convertidos en retos

1. **Sin resistencia** (el primero de la secuencia).
2. **LED invertido:** predice si enciende y gira.
3. **Valor equivocado:** leer mal los colores (×10 de diferencia) y comprobar con el multímetro; resistencia demasiado alta (tenue) o baja (sobrecorriente).
4. **Protoboard:** ambas patas en la misma tira, o pata sin insertar (circuito abierto o puenteado).
5. **Cortocircuito o potencia:** un cable que une + y − (pila y cable calientes) y una resistencia de 1/4 W con 12 V y 47 Ω. Opcional como sexto reto: fuente menor que Vf (LED azul con 1,5 V).

---

## 5. Cambios que esta investigación sugiere al diseño

1. Reformular la regla de la primera mecánica: no «el orden», sino **«la corriente debe pasar por la resistencia; cierra el circuito al final»**.
2. Mostrar el LED quemado como **apagado y ennegrecido** y reservar las explosiones para el cortocircuito de la pila.
3. Decidir con el docente el verde (2,1 V «clásico» o ≈3,2 V actual) y el límite de 30 mA (rotular «máximo típico»).
4. Añadir el aviso de 20 mA como zona de precaución.
5. Corregir el rótulo «E12, ±5 %».
6. Evitar prometer «aprende por fallar»: la evidencia respalda fallo + explicación inmediata + andamiaje, no fallo solo.

---

## 6. Fuentes y lo no verificado

### Leídas (página abierta)
- [R1] Electronics Tutorials, LED: https://www.electronics-tutorials.ws/diode/diode_8.html
- [R2] Adafruit, Forward voltage y KVL: https://learn.adafruit.com/all-about-leds/forward-voltage-and-kvl
- [R3] Make, cuándo usar una resistencia con un LED: https://makezine.com/article/technology/when-to-use-a-resistor-with-an-led (el original: https://makezine.com/?p=64851)
- [R4] Digi-Key (foro), elegir la resistencia del LED: https://forum.digikey.com/t/elegir-el-valor-de-resistencia-correcto-para-su-led/4175
- [R5] Digi-Key (foro), polaridad del LED: https://forum.digikey.com/t/como-determinar-la-polaridad-del-led/4368
- [R6] Digi-Key (foro), cómo probar un LED: https://forum.digikey.com/t/how-to-test-an-led/1990
- [R7] Fluke, probar diodos con multímetro: https://www.fluke.com/en-us/learn/blog/digital-multimeters/how-to-test-diodes
- [R8] Página de iearobotics (alojada en el motor, atribuida por error a la UGR en la búsqueda): https://www.ugr.es/~juanki/LED.htm
- [R9] Vishay, LED de 5 mm: https://www.vishay.com/en/leds/t1-3m-34-5/ (sin valores máximos; Vf con tabla desalineada)
- [R18a] Tutorial de Tinkercad (Flavio Copes): https://flaviocopes.com/electronics-first-circuit/
- [R12a] Digi-Key, protección de LED (no da tensión inversa típica): https://www.digikey.com/en/articles/leds-need-special-protection

### Solo por extractos de buscador (abrir antes de citar)
- [R10] Fichas de LED de 5 mm: Lumimax https://mm.digikey.com/Volume0/opasdata/d220001/medias/docus/6822/%5BLumimax%5DLED5PUR.pdf ; RS RGB https://docs.rs-online.com/9f06/A700000013964606.pdf ; Kingbright L-53 https://manualmachine.com/kingbright/l53srce/8449360-user-manual ; Futurlec https://lastlegume.github.io/assets/tests/gullso26_cl/lab_handout.pdf . Los PDF se abrieron pero su texto no se pudo extraer.
- [R12] Fiabilidad de LED: https://web.calce.umd.edu/LED/pof.htm ; https://www.digikey.com/es/articles/understanding-and-preventing-led-failure
- [R14] Seguridad de pilas de 9 V: https://www.nps.gov/articles/fire-prevention-52-smoke-detectors-and-9-volt-battery-safety.htm ; https://csfd.coloradosprings.gov/page/9-volt-battery-fire-safety
- [R15] Potencia nominal y reducción de carga: https://www.digikey.com/en/maker/tutorials/2016/resistor-power-rating-derating-and-temperature-coefficient
- [R16] PhET: https://phet.colorado.edu/en/teaching-resources/teaching-with-phet/philosophy ; https://arxiv.org/pdf/1306.6544 ; guía CCK https://phet.colorado.edu/files/teachers-guide/circuit-construction-kit-dc-html-guide_en.pdf ; https://serc.carleton.edu/sp/library/phet/why.html
- [R17] Falstad: https://falstad.com/circuit/ ; https://www.falstad.com/circuit_ru/directions.html
- [R18] Tinkercad: https://blogs.baruch.cuny.edu/makerhub/?p=5892
- [R19] Fallo productivo: https://ouci.dntb.gov.ua/works/4KnMgZq7 ; https://research-collection.ethz.ch/handle/20.500.11850/492056 ; https://pmc.ncbi.nlm.nih.gov/articles/PMC10185511
- [R20] Predecir, observar, explicar: https://arbs.nzcer.org.nz/node/7187 ; https://link.springer.com/article/10.1007/s11165-004-8795-y
- [R21] Mayer: https://www.unh.edu/teaching-learning-resource-hub/sites/default/files/media/2023-06/itow-research-based-principles-for-designing-multimedia-instruction-mayer.pdf ; https://pmc.ncbi.nlm.nih.gov/articles/PMC7940870
- [R22] Ejemplos resueltos: https://en.wikipedia.org/wiki/Worked-example_effect ; https://link.springer.com/doi/10.1007/s10648-010-9134-7
- [R23] Onboarding: https://developer.apple.com/app-store/onboarding-for-games/ ; https://www.smashingmagazine.com/2014/04/rethinking-mobile-tutorials-which-patterns-really-work/ ; https://create.roblox.com/docs/production/game-design/onboarding-techniques ; https://unity.com/how-to/10-first-time-user-experience-tips-games ; https://nngroup.com/articles/progressive-disclosure/
- [R24] Juegos de circuitos: https://par.nsf.gov/servlets/purl/10342712 ; https://www.scitepress.org/Papers/2014/47932/47932.pdf
- [R25] Microaprendizaje: https://pubmed.ncbi.nlm.nih.gov/39882484/
- [R26] Errores en protoboard: https://www.sciencebuddies.org/science-fair-projects/breadboard-tutorial ; https://www.digikey.com/es/maker/blogs/2025/breadboarding-how-to-go-from-wiring-to-debugging-breadboards
- [R-foro] Hilos sobre LED sin resistencia: https://forum.allaboutcircuits.com/threads/led-circuit-without-a-resistor.115418/page-2 ; https://www.bigmessowires.com/2018/06/01/led-pwm-without-resistors/ ; https://resources.altium.com/p/should-you-omit-a-current-limiting-resistor-for-led-if-youre-using-a-matching-voltage-power-supply
- SparkFun, polaridad de diodos y LED (HTTP 403 al abrir; solo extracto): https://learn.sparkfun.com/tutorials/polarity/diode-and-led-polarity

### No verificado o contradictorio
1. **Corriente máxima del LED:** 20 mA [R8], 25 mA, 30 mA, 35 y 50 mA según modelo [R10]; Electronics Tutorials no da máximo absoluto [R1]. No existe un valor universal.
2. **Vf del verde, azul y blanco:** 3,5/3,6/4,0 V por material [R1] frente a ≈3,2 V en fichas modernas [R10]; el artículo de Digi-Key resumió «≈2,7 V rojo a 4,1 V azul» [R12a], que no coincide con las demás (solo por extracto).
3. **Ninguna ficha de fabricante con la tabla de máximos absolutos se pudo leer completa** (los PDF salen comprimidos); los valores de 5 V inversos y 30 mA vienen de resúmenes de buscador.
4. **Prueba con pila de 3 V y resistencia** y la **lectura de ≈1,6 V del multímetro** (un solo ejemplo de foro): no confirmadas con una fuente técnica; la tensión de prueba del multímetro varía por modelo y puede no encender LED azules o blancos (inferencia, no verificada).
5. **«Explosión» del LED:** no hay fuente que la describa como falla típica; los modos documentados son abierto y cortocircuito [R12, extracto]. La animación de humo es licencia gráfica.
6. **Si Tinkercad muestra una explosión:** no confirmado; solo avisos y estrella roja (extracto).
7. **Resistencia interna de pilas** (un valor de ≈13 Ω para una CR2032 es de un experimento aficionado) y **temperatura del cable con la lana de acero** (≈700 °C de una hoja de aula): órdenes de magnitud, no datos técnicos.
8. **Evidencia educativa:** los tamaños de efecto de fallo productivo salen de resúmenes; las guías de onboarding son prácticas de industria, no estudios controlados; sin datos de eficacia del microaprendizaje; ningún estudio de un juego móvil de LED encontrado.
9. **Orden de armado:** que no importa eléctricamente es una inferencia a partir de la regla de la corriente en serie [S10], no una cita textual de una fuente.
10. **Tamaños táctiles (44–48 px) y texto máximo de 2 líneas:** criterios de diseño propios o de memoria; no leídos en esta revisión.
