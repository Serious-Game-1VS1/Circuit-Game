# Mapa de contenidos de electrónica básica del serious game (prototipo-v2)

Estado: borrador para validación docente. Fecha: 1-dic-2026.

**Aviso de origen.** No existe un sílabo propio de «Electrónica Básica» en el proyecto. El único sílabo disponible es el de ISWZ2401 Computación Ubicua (2026-10), que trata el tema solo en la semana 7 de la Unidad 1 (lectura, videos y foro; bibliografía: Ruiz Robredo, *Electrónica básica para ingenieros*, 2020) y no nombra Ley de Ohm, resistencias, protoboard ni multímetro. Por eso este mapa está **propuesto a partir de fuentes públicas y del contenido ya implementado, pendiente de contraste con el programa del docente.**

---

## 1. Propósito y cómo revisarlo

Este documento lista los conceptos que el juego enseña o debería enseñar, con qué se evalúan y qué dato técnico los respalda. Sirve para que el docente **corrija, quite o añada** conceptos, y es la base de una rúbrica (sección 3) y de un banco de preguntas (cada concepto tiene su evidencia y su error típico, que son el enunciado y los distractores de una pregunta).

Cómo revisar: lea la tabla de la sección 2 y, en cada fila, marque la conformidad o escriba el cambio al margen. Después responda la hoja de la sección 5.

Leyenda de estado (según el código de `prototipo-v2/src` a 1-dic-2026, que hoy es un laboratorio batería, resistencia y LED con ficha técnica y panel de Ley de Ohm):

- ✔ el contenido ya está en el prototipo (se muestra y se calcula);
- ◐ parcial: aparece, pero incompleto o sin que el alumno lo practique;
- ○ por crear.

Dos advertencias. (1) El ciclo predecir, probar, explicar y trivia y la evaluación por concepto **no estaban en ese código al redactar**; los nombres de los retos de la columna «Fase · reto» son **provisionales** (reparto previsto, sin numeración definitiva). (2) Los datos de referencia llevan su fuente entre corchetes (lista en la sección 6); «n/v» significa no verificado en esta revisión.

Convenciones del motor del juego: batería ideal, LED como caída fija Vf cuando conduce, corriente de trabajo de 10 a 20 mA, daño sobre 30 mA, resistencia de 1/4 W, serie E12 de 47 Ω a 10 kΩ.

---

## 2. Tabla de conceptos (25)

### A. Magnitudes y Ley de Ohm

| ID | Concepto | Objetivo medible (el alumno podrá…) | Nivel | Prereq. | Estado · fase · reto | Evidencia | Error o idea previa típica | Dato de referencia |
|---|---|---|---|---|---|---|---|---|
| C01 | Magnitudes y unidades | Identificar tensión (V), corriente (A) y resistencia (Ω) y convertir mA↔A y kΩ↔Ω | Básico | — | ✔ F1 · lectura de valores del panel | Convierte 20 mA a 0,020 A sin ayuda | Confunde tensión con corriente («los voltios son lo que pasa»); error ×1000 al convertir | V, A, Ω son unidades SI [S7]; 1 kΩ = 1000 Ω |
| C02 | Ley de Ohm | Calcular I, V o R despejando V = I·R | Básico | C01 | ✔ F1 · predecir la corriente antes de probar | Predice 20 mA para 6 V y 300 Ω | Divide al revés (R÷V); multiplica en vez de dividir | V = R·I; I = V/R; R = V/I [S7]. 6 ÷ 300 = 0,020 A |

### B. Fuentes y baterías

| ID | Concepto | Objetivo medible | Nivel | Prereq. | Estado · fase · reto | Evidencia | Error típico | Dato de referencia |
|---|---|---|---|---|---|---|---|---|
| C03 | Batería: fuente de tensión continua y polaridad | Señalar el borne + y el − y la dirección convencional de la corriente (de + a −) | Básico | C01 | ✔ F2 · ficha de la batería y sentido de la corriente | Rotula + y − en un esquema | Cree que la batería «da corriente fija» en lugar de tensión | Símbolo: barra larga +, corta − [S1] |
| C04 | Tensión nominal, pilas en serie y batería real | Calcular la tensión de n pilas en serie y explicar por qué la real difiere de la nominal | Intermedio | C03 | ◐ F2 · ficha menciona 1,5/3/9/12 V; falta practicar | Dice que 3 pilas AA dan 4,5 V | Cree que pilas en serie suman corriente o que la tensión es exacta | 9 V (PP3) = seis celdas de 1,5 V; el valor real varía de 7,2 a 9,6 V [S13]; resistencia interna: n/v |

### C. LED y diodos

| ID | Concepto | Objetivo medible | Nivel | Prereq. | Estado · fase · reto | Evidencia | Error típico | Dato de referencia |
|---|---|---|---|---|---|---|---|---|
| C05 | Diodo: conduce en un solo sentido | Predecir si un LED conduce según su orientación | Básico | C03 | ✔ F1 · «¿Enciende?» con LED invertido | Predice «no enciende» con el LED al revés | «Al revés enciende tenue» o «al revés se quema siempre» | LED conduce en directo y no en inverso [S5]; tensión inversa soportada típica ≈ 5 V, varía por modelo [S12] |
| C06 | LED: ánodo y cátodo | Identificar ánodo y cátodo en el LED real y en el símbolo | Básico | C05 | ✔ F1 · ficha del LED y rótulos A/K | Marca A y K en una foto | Confunde pata larga con cátodo | Pata larga = ánodo [S1]; lado plano = cátodo (habitual, n/v) |
| C07 | Vf por color y condición de encendido | Decidir si un LED enciende comparando la tensión de la fuente con su Vf | Básico | C05 | ✔ F1 y F2 · «¿Enciende?» cambiando color y batería | Predice «no enciende» con 3 V y LED azul | Cree que todos los LED tienen el mismo Vf | Rojo 1,8–2,2 V, ámbar 2,0, amarillo 2,0–2,2, verde 2,0–3,5, azul 2,6–4,0, blanco 3,0–4,0 según material y fabricante [S5][S6][S11]. Motor: 1,9 / 2,0 / 2,1 / 3,1 / 3,2 V |
| C08 | Corriente de trabajo del LED | Clasificar una corriente como baja, correcta o excesiva | Básico | C02, C07 | ✔ F1 · clasificar el brillo (bajo/correcto/excesivo) | Dice «32 mA es demasiado» | Cree que más corriente es solo más brillo | Nominal 10–30 mA, lo más común 12–20 mA [S5]. El límite de 30 mA del juego como «absoluto típico» es n/v |
| C09 | Resistencia limitadora | Calcular R = (Vs − Vf)/I y elegir el valor normalizado más cercano | Intermedio | C02, C07, C08, C13 | ✔ F1 y F3 · elegir la resistencia que protege al LED | Elige 470 Ω para 9 V, LED rojo y ≈15 mA | Olvida restar Vf; «más resistencia es más seguro»; «el LED no necesita resistencia» | R = (Vs − Vf)/I [S5]. 9 V, 1,9 V, 470 Ω → 15,1 mA; con 220 Ω → 32,3 mA |
| C10 | Diodo de silicio y protección de polaridad | Explicar cómo un diodo en serie evita daño con la batería invertida | Intermedio | C05, C09 | ○ F2 · batería al revés con y sin diodo | Coloca el diodo con el cátodo hacia la carga | Cree que el diodo no resta tensión | Caída ≈ 0,7 V (n/v en esta revisión). Una resistencia sola limita corriente pero no bloquea tensión inversa [S12] |

### D. Resistencias y código de colores

| ID | Concepto | Objetivo medible | Nivel | Prereq. | Estado · fase · reto | Evidencia | Error típico | Dato de referencia |
|---|---|---|---|---|---|---|---|---|
| C11 | Código de 4 bandas | Leer valor y tolerancia de una resistencia de 4 bandas | Básico | C01 | ◐ F3 · el juego muestra las bandas; falta el reto de leerlas | Lee amarillo-violeta-rojo-dorado = 4,7 kΩ ±5 % | Lee la 3.ª banda como cifra; confunde dorado/plata con marrón/rojo; lee de derecha a izquierda | Cifra, cifra, multiplicador, tolerancia; amarillo 4, violeta 7, rojo ×100 = 4700 Ω [S4]; dorado ±5 %, plata ±10 %, sin banda ±20 % [S4] |
| C12 | Código de 5 bandas y tolerancia | Leer una resistencia de 5 bandas y relacionar tolerancia con precisión | Intermedio | C11 | ○ F3 · leer resistencias de 5 bandas | Lee rojo-rojo-negro-negro-marrón = 220 Ω ±1 % | Trata la 3.ª banda como multiplicador | Cifra, cifra, cifra, multiplicador, tolerancia; marrón ±1 %, rojo ±2 % [S4]; las de 5 bandas suelen ser de precisión 1–2 % [S4] |
| C13 | Serie E12 y valores normalizados | Elegir de la serie E12 el valor comercial más cercano al calculado | Intermedio | C11 | ◐ F3 · el selector usa E12; no se explica qué es | Para 300 Ω elige 330 Ω | Espera encontrar cualquier valor (300 Ω) | E12 (±10 %): 1,0 1,2 1,5 1,8 2,2 2,7 3,3 3,9 4,7 5,6 6,8 8,2 × 10ⁿ [S4]. **Incoherencia a revisar:** el juego rotula «E12, ±5 %»; E12 es ±10 %, y ±5 % corresponde a E24 [S4] |

### E. Potencia y seguridad

| ID | Concepto | Objetivo medible | Nivel | Prereq. | Estado · fase · reto | Evidencia | Error típico | Dato de referencia |
|---|---|---|---|---|---|---|---|---|
| C14 | Potencia disipada y potencia nominal | Calcular P = I²·R y compararla con la nominal de 1/4 W | Intermedio | C02 | ✔ F3 · aviso de sobrepotencia de la resistencia | Predice que 12 V, 47 Ω y LED rojo disipan ≈ 2,2 W y superan 1/4 W | Cree que la resistencia «no se calienta» o que solo el LED se daña | P = V·I = I²·R = V²/R [S7]; 1/4 W como tamaño habitual en resistencias de carbón o película [S4]. 12 V, 1,9 V, 47 Ω → 215 mA, 2,17 W |
| C15 | Sobrecorriente y fusible | Elegir un fusible que aguante la corriente normal y corte la de falla | Intermedio | C02, C14 | ◐ F3 · LED dañado sobre 30 mA; fusible no existe en v2 | Con 0,4 A normal y 1,2 A de falla elige 0,5 A | «Más grande es más seguro» | Valores y tipos F/T: n/v en esta revisión (solo en notas previas del proyecto). **Concepto opcional: el docente decide si se mantiene** |

### F. Circuitos serie y paralelo

| ID | Concepto | Objetivo medible | Nivel | Prereq. | Estado · fase · reto | Evidencia | Error típico | Dato de referencia |
|---|---|---|---|---|---|---|---|---|
| C16 | Circuito serie | Afirmar que la corriente es la misma y que las tensiones suman la de la fuente | Básico | C02 | ◐ F2 · el panel muestra V en R y V en el LED, sin pedir la relación | Verifica que V_R + V_LED = V fuente | Cree que la corriente se «gasta» al pasar por cada pieza | I igual en todos; V total = suma; R total = suma [S10] |
| C17 | Resistencia equivalente | Calcular R equivalente en serie y en paralelo | Intermedio | C16 | ○ F3 · combinar resistencias para llegar a un valor | 470 Ω + 470 Ω = 940 Ω; 470 Ω ∥ 470 Ω = 235 Ω | En paralelo también suma | Serie: suma [S10]. Paralelo: 1/Req = 1/R1 + 1/R2 (fórmula estándar; la fuente abierta solo confirma serie) |
| C18 | Circuito paralelo | Afirmar que la tensión es la misma en cada rama y que las corrientes suman | Intermedio | C16 | ○ F3 · dos LED en paralelo; si uno se abre, el otro sigue | Predice que el otro foco sigue encendido | Cree que si uno falla se apaga todo | «Se calcula de forma inversa a la serie» [S10]; detalle: n/v |
| C19 | Divisor de tensión | Calcular la tensión en R2 de dos resistencias en serie | Intermedio | C16, C02 | ○ F3 · obtener la mitad de la batería | 9 V, 220 y 440 Ω → 6 V en R2 | Supone que se reparte por mitades | V2 = V·R2/(R1+R2); 9 × 440 ÷ 660 = 6 V (cálculo propio; la fuente S1 describe la suma de tensiones) |
| C20 | Circuito abierto y cortocircuito | Distinguir ambos y predecir la corriente en cada uno | Básico | C02, C16 | ◐ F2 · abierto (LED invertido o dañado); falta el cortocircuito | Predice I = 0 con un corte y «mucha corriente» con un corto | Cree que en un corte «no hay tensión» en ningún punto | En un interruptor abierto en serie no hay corriente [S10]; en el corte aparece la tensión completa (cálculo propio) |

### G. Instrumentos de medida y multímetro

| ID | Concepto | Objetivo medible | Nivel | Prereq. | Estado · fase · reto | Evidencia | Error típico | Dato de referencia |
|---|---|---|---|---|---|---|---|---|
| C21 | Multímetro: tensión | Colocar las puntas en paralelo con la pieza y leer el valor | Básico | C01 | ○ F2 · medir la tensión de la batería y del LED | Mide 9 V en la batería y ≈1,9 V en el LED rojo | Lo conecta en serie | Tensión: en paralelo [S8] |
| C22 | Multímetro: corriente | Intercalar el multímetro en serie para medir corriente | Intermedio | C21 | ○ F3 · medir la corriente de un LED | Abre el circuito e intercala el aparato | Lo conecta en paralelo y causa corto | Corriente: en serie; en paralelo puede dañarlo o fundir su fusible [S8] |
| C23 | Multímetro: resistencia y continuidad | Medir resistencia con el circuito sin energía y usar continuidad para hallar un corte | Intermedio | C21 | ○ F3 · diagnosticar la pieza abierta | Retira la pieza y mide continuidad | Mide con la batería conectada | El óhmetro usa pila interna [S8]; empezar por la escala mayor [S8]; modo continuidad y «sin energía»: n/v en fuente abierta |

### H. Montaje en protoboard y lectura de esquemas

| ID | Concepto | Objetivo medible | Nivel | Prereq. | Estado · fase · reto | Evidencia | Error típico | Dato de referencia |
|---|---|---|---|---|---|---|---|---|
| C24 | Protoboard | Indicar qué orificios están conectados y evitar un cortocircuito | Intermedio | C16 | ○ F3 · montar el circuito en la placa | Coloca las dos patas en tiras distintas | Pone la resistencia con ambas patas en la misma tira | Conexión interna por tiras; el canal central aísla ambas mitades; los buses de alimentación corren por los bordes [S9]. Cinco orificios por tira: habitual, n/v |
| C25 | Esquemas y símbolos | Relacionar el símbolo con la pieza y seguir el camino de la corriente | Básico | C03 | ◐ F1 · esquema con batería, resistencia y LED y «vista física» | Empareja símbolo y pieza | No distingue el símbolo del LED del de un diodo | Resistencia: zigzag; batería: barras; LED: diodo con flechas (convención general, n/v) |

---

## 3. Rúbrica de dominio (ejemplo con 5 conceptos clave)

El juego mide cuatro señales por concepto: **predicción** (¿acertó antes de probar?), **intentos** hasta el acierto, **pistas** usadas y **tiempo**. Los umbrales son **propuestos** y deben calibrarse con el docente y con datos de uso.

| Concepto | No logrado | En proceso | Logrado |
|---|---|---|---|
| **C02 Ley de Ohm** | Predicción incorrecta y 3 o más intentos, o usó pista de la fórmula | Predicción incorrecta pero acierta en 2 intentos, o acierta con 1 pista | Predicción correcta (valor dentro de ±10 %) a la primera, sin pistas |
| **C05 Polaridad del LED** | Cree que el LED al revés enciende o se quema; 2 o más fallos | Predice bien «no enciende» pero no explica por qué (falla la explicación) | Predice y explica «solo conduce en un sentido» |
| **C09 Resistencia limitadora** | Elige un valor que deja el LED fuera de 10–20 mA y repite el error | Acierta en el 2.º intento, o con 1 pista (p. ej., recordar restar Vf) | Elige un valor que da 10–20 mA al primer intento y justifica el cálculo |
| **C11 Código de colores** | Lee mal el multiplicador o la tolerancia en 2 o más resistencias | Lee bien cifras y multiplicador, falla la tolerancia, o necesita la tabla de colores | Lee valor y tolerancia de 3 resistencias seguidas sin tabla |
| **C14 Potencia nominal** | No relaciona la potencia con el calentamiento; ignora el aviso | Calcula P pero no compara con 1/4 W, o necesita pista | Calcula P = I²R, compara con 1/4 W y decide si la resistencia aguanta |

Tiempo: solo se usa para distinguir «logrado» de «logrado con dificultad»; no debe penalizar a quien piensa despacio. La nota por concepto se acumula en varios retos, no en uno.

---

## 4. Orden de aprendizaje sugerido y reparto por fases

Orden lógico (cada concepto depende de los anteriores): C01 → C02 → C03 → C25 → C05 → C06 → C07 → C08 → C09 → C13 → C11 → C12 → C14 → C16 → C20 → C21 → C04 → C10 → C17 → C18 → C19 → C22 → C23 → C24 → C15.

| Fase | Idea central | Conceptos que se evalúan | Estado |
|---|---|---|---|
| **1. Luces y diodos** | Un LED necesita sentido correcto, tensión suficiente y una corriente limitada | C01, C02, C05, C06, C07, C08, C09, C25 | casi todo ✔ |
| **2. Batería** | La fuente fija la tensión, su polaridad importa y hay que medirla | C03, C04, C07 (con distintas baterías), C10, C16, C20, C21 | mezcla ✔ ◐ ○ |
| **3. Resistencia y placas** | Elegir, leer y combinar resistencias sin pasarse de potencia y montarlas | C09 (consolidación), C11, C12, C13, C14, C15, C17, C18, C19, C22, C23, C24 | sobre todo ○ |

Observación: la Fase 3 concentra la mayor carga (12 conceptos) y casi todo lo que falta; el docente puede decidir mover C17–C19 a una cuarta fase o dejarlos como extensión.

---

## 5. Hoja de validación para el docente

Responda con SÍ, NO o un cambio concreto. Puede tachar filas enteras de la sección 2.

1. ¿Falta algún concepto que su curso considere imprescindible (p. ej., capacitor, interruptor, pulsador, potenciómetro, Ley de Kirchhoff de corrientes)? Respuesta: ______________________
2. ¿Sobra algún concepto o está fuera del programa (p. ej., C10 diodo de protección, C15 fusible, C12 cinco bandas)? Respuesta: ______________________
3. ¿El nivel (básico / intermedio) de cada fila es el adecuado para sus alumnos? Indique los IDs que cambiaría: ______________________
4. ¿Qué valores de Vf por color usa su curso? (el juego usa rojo 1,9 / amarillo 2,0 / verde 2,1 / azul 3,1 / blanco 3,2 V). Respuesta: ______________________
5. ¿Qué corriente de trabajo y qué límite máximo del LED enseña? (el juego usa 10–20 mA y daño sobre 30 mA). Respuesta: ______________________
6. ¿Prefiere serie E12 (±10 %) o E24 (±5 %) para el laboratorio? ¿Debe el juego decir «E12, ±5 %» o corregirlo? Respuesta: ______________________
7. ¿Enseña la potencia nominal de 1/4 W como valor de referencia y el cálculo P = I²R? Respuesta: ______________________
8. ¿Cómo enseña el multímetro: modo continuidad, resistencia, corriente en serie? ¿Con qué precauciones? Respuesta: ______________________
9. ¿Qué errores comunes ve en sus alumnos que no aparecen en la columna «Error típico»? Respuesta: ______________________
10. ¿Los umbrales de la rúbrica (intentos, pistas, tolerancia ±10 % en predicciones) le parecen razonables? ¿Qué cambiaría? Respuesta: ______________________
11. (Opcional) ¿Puede facilitar el programa o la guía de laboratorio de su curso para contrastar este mapa? Respuesta: ______________________

Validado por: ______________________  Fecha: ____________  Firma: ____________

---

## 6. Fuentes consultadas y datos no verificados

**Abiertas y leídas en esta revisión**

- [S1] areatecnologia.com, Electrónica básica: https://www.areatecnologia.com/TUTORIALES/ELECTRONICA%20BASICA.htm (código de colores solo en parte; LED con pata larga = ánodo; afirma que los LED «funcionan con tensiones menores de 2 V», lo que contradice las fichas técnicas de la sección C)
- [S2] tallerelectronica.com, curso básico (solo índice de lecciones: Ohm y serie 4–5, colores 3 y 71, paralelo 6, protoboard 13, LED 12): https://tallerelectronica.com/curso-basico-de-electronica-desde-cero/
- [S3] Coursera, Electrónica básica y circuitos integrados lineales (Tec de Monterrey; semiconductores, fuentes, transistor, amplificador operacional; no cubre este nivel): https://www.coursera.org/learn/electrnica-bsica-y-circuitos-integrados-lineales
- [S4] Electronics Tutorials, código de colores, E12 y tolerancias: https://www.electronics-tutorials.ws/resistor/res_2.html
- [S5] Electronics Tutorials, LED (Vf por color, 10–30 mA, fórmula de la resistencia): https://www.electronics-tutorials.ws/diode/diode_8.html
- [S6] Vishay, LED estándar de 5 mm (rojo 1,8–1,9 V típ.; amarillo 2,0 V): https://www.vishay.com/en/leds/standards/
- [S7] Wikipedia, Ley de Ohm: https://es.wikipedia.org/wiki/Ley_de_Ohm
- [S8] Wikipedia, Multímetro: https://es.wikipedia.org/wiki/Multímetro
- [S9] Wikipedia, Protoboard: https://es.wikipedia.org/wiki/Protoboard
- [S10] Wikipedia, Circuito en serie: https://es.wikipedia.org/wiki/Circuito_en_serie

**Solo por resúmenes de búsqueda (páginas no abiertas)**

- [S11] Hojas de datos Avago HLMP-HD55 (rojo 2,2 / verde 3,3 / azul 3,2 V), Elm Electronics (azul 4,0 / verde 2,2 / amarillo 2,1 V) y Beckhoff (rojo ≈1,6 / azul ≈2,6 V), localizadas con buscador.
- [S12] Tensión inversa de un LED ≈ 5 V (varias fuentes y foros, con desacuerdo): https://www.digikey.com/en/articles/leds-need-special-protection y https://www.learningaboutelectronics.com/Articles/LED-specifications-reverse-voltage
- [S13] Batería de 9 V: seis celdas de 1,5 V, tensión real de 7,2 a 9,6 V: https://en.wikipedia.org/wiki/Nine-volt_battery

**Fuentes internas**

- Sílabo ISWZ2401 Computación Ubicua 2026-10 (fuera del repositorio: `Marktidown\markitdown\Syllabus_ISWZ2401_202610.pdf`), semana 7 de la Unidad 1.
- Código de `prototipo-v2/src` (engine.ts, ui/info.ts, ui/panel.ts, ui/esquema.ts) y pretest/postest del proyecto (`documentacion-comite/validacion-aprendizaje/PRETEST-POSTEST.md`, versión en git).

**No se pudo verificar (marcar con el docente)**

1. El sílabo real de Electrónica Básica y los temas oficiales del curso.
2. Vf del juego (1,9 / 2,0 / 2,1 / 3,1 / 3,2 V): están dentro de los rangos publicados, pero las fuentes difieren mucho en verde, azul y blanco (verde 2,0–3,5; blanco hasta 4,0 V).
3. El límite de 30 mA como «absoluto típico» del LED (la fuente solo da 10–30 mA nominal).
4. Caída de 0,7 V del diodo de silicio; fusibles (valores y tipos F/T); resistencia interna de pilas.
5. Fórmula de resistencia en paralelo en fuente abierta (es la fórmula estándar), modo continuidad del multímetro y «sin energía», y cinco orificios por tira de protoboard.
6. Estado ✔ ◐ ○ de la evaluación por concepto: no se encontró en el código; solo se evaluó el contenido mostrado y calculado.

**Resumen del estado:** ✔ 9 conceptos (C01, C02, C03, C05, C06, C07, C08, C09, C14) · ◐ 7 (C04, C11, C13, C15, C16, C20, C25) · ○ 9 (C10, C12, C17, C18, C19, C21, C22, C23, C24).
