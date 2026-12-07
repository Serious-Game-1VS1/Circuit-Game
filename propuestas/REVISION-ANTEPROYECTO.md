# Revisión del anteproyecto CircuitSync (Anteproyecto_CircuitSync_Formato_v1(1).docx)

Fecha de revisión: 14-nov-2026. Revisión de solo lectura; el .docx no se modificó. Base: texto extraído (~20.500 palabras, 909 párrafos) y verificación puntual de document.xml (22 tablas, 30 imágenes, 1351 campos).

## Resumen ejecutivo

1. El documento está **incompleto**: Resumen y Abstract son texto de plantilla; los capítulos 7 a 9 son instrucciones de la plantilla; y el cuerpo termina en la Figura 24 del Anexo 3. Se citan los Anexos 4 a 9 y las Tablas 22 a 27 (además de la Figura 25), que no existen aunque sí aparecen en los índices.
2. La numeración de figuras no coincide entre el índice, el cuerpo y las referencias cruzadas (Figuras 18 a 25). El índice de tablas también discrepa del cuerpo (Tabla 20).
3. Hay desfases técnicos importantes frente al producto del 14-nov: interacción "por toque, no se arrastra" (hoy se arrastra), API Express + PostgreSQL + Docker (hoy Supabase, VM Azure y Static Web Apps), fusible y nivel 3 como alcance (el fusible salió de la demo), y ausencia de la perilla y de Diagnóstico.
4. Las reglas de tiempo difieren: el documento define un límite de partida de 12 min y un cronómetro por pod "sin límite ni castigo", mientras que el producto usa cuenta atrás de 90 s por pod. Tampoco coincide la mecánica de interferencia y turbo con los poderes cada 2 pods limpios.
5. Los roles de la sección 5.1 asignan al compañero el árbitro y a Ricardo solo el cliente. El panel docente "a cargo de Mauro" es coherente con eso, pero conviene confirmar el reparto real.
6. Hay citas con soporte débil: el valor 68 de SUS se atribuye a Bangor et al. (2008), Albarracin-Acero et al. (2024) se describe como "videojuego" aunque el título es de realidad virtual, y se atribuye a Johnson et al. una advertencia sobre "fuerza bruta".
7. Quedan marcadores de borrador en el texto: "[PENDIENTE DEL USUARIO...]", un fragmento de URL pegado en medio de una palabra, errores tipográficos y entidades HTML (`&quot;`, `&amp;`, `&lt;`).
8. Son correctos los totales aritméticos revisados: matriz 4,40 y 4,30 y sensibilidad 4,35 y 4,40; presupuesto de 2.063 USD; 480 h = 446 + 26 + 8; semana 17 = 8-feb-2027.

## Totales

Crítica: 6 | Alta: 14 | Media: 21 | Baja: 14 | **Total: 55**

## Tabla de hallazgos

(Cita ≤15 palabras. "Corrección" es el texto de reemplazo cuando es redacción; cuando es decisión del autor se indica "DECISIÓN" y se remite a la lista final.)

### Críticos

| ID | Sección / cita | Problema | Corrección propuesta |
|---|---|---|---|
| C-01 | Resumen / Abstract: "[Esta sección incluye una síntesis del trabajo...]" | Texto de plantilla sin reemplazar. Faltan el resumen (≤350 palabras), las palabras clave y el abstract. | Redactar al final, con objetivo, metodología (Design Thinking, Scrumban, 17 sprints), resultados esperados (los reales no existen aún) y 4 a 6 palabras clave: serious game, electrónica básica, multijugador, servidor autoritativo, analítica de aprendizaje. Abstract en inglés equivalente. |
| C-02 | Caps. 7 a 9: "[Esta sección debe incluir de manera general una descripción del diseño...]" | Seis apartados siguen con la instrucción de plantilla (7.1 a 7.5, 8, 9). Para un anteproyecto pueden quedar vacíos, pero deben decir que se completarán en la tesis. | O bien eliminar los capítulos 7 a 9 y sus entradas del TOC, o bien sustituir cada instrucción por: "Este apartado se desarrollará en la fase de tesis (semanas X a Y, sección 5.3)". DECISIÓN D-01. |
| C-03 | Anexos: "Anexo 5", "Anexo 7, Tabla 24", "Anexo 9 (Tabla 26)" | Se citan los Anexos 4 a 9 y las Tablas 22 a 27 (registro de cambios, banco de 38 circuitos, objetivos, catálogo de fallas, backlog, releases). El documento acaba en el Anexo 3 y el TOC solo lista 3 anexos. Los criterios RNF-01, RF-04, 4.1.2 y 5.2 dependen de ellos. | Incorporar los Anexos 4 a 9 o reducir las remisiones. Si no se incluyen, reescribir cada cita (p. ej. "(Anexo 5)" → "(banco de 38 circuitos, a documentar)"). DECISIÓN D-02. |
| C-04 | Índice de figuras: "Figura 18. Plan de sprints semanales con incremento jugable" | El índice enumera Figuras 18 a 25 (18 Plan de sprints, 19 Cronograma, 20 Pipeline, 21 Unity, 22 a 25 wireframes). El cuerpo tiene 18 Cronograma, 19 Pipeline, 20 Encuesta, 21 a 24 wireframes. No hay figuras de "Plan de sprints" ni de "Unity" y falta la Figura 25. | Regenerar el índice con F9 tras corregir las leyendas. Renumerar con SEQ y alinear las remisiones (ver C-05). |
| C-05 | 4.1.2 / 5.4 / Anexo 1: "El flujo de la Figura 20 es el siguiente"; "La Figura 21 muestra la experiencia previa con Unity" | Referencias cruzadas rotas. El pipeline es la Figura 19; la Figura 20 es la encuesta; la Figura 21 es el tutorial y no Unity. En Anexo 3, "Figuras 22 a 25" debería ser "21 a 24". El texto del Anexo 1 apunta a una figura de Unity que no está en el cuerpo. | "El flujo de la Figura 19..."; Anexo 1: "La Figura 20 resume la encuesta ..." y añadir (o eliminar la mención de) la figura de experiencia con Unity; Anexo 3: "las Figuras 21 a 24". Mejor usar referencias cruzadas de Word. |
| C-06 | 4.1.5 / Anexo 3: "75 marcos de pantalla" y "36 móviles... 36 de escritorio... y 3 del panel docente" | 36 + 36 + 3 = 75 es coherente, pero la sección dice "wireframes v3" y el producto actual toma como fuente de verdad el Figma v4 (137:2) y PLAN-DEMO-V4.md. El prototipo descrito ya no representa el producto. | Actualizar el párrafo al Figma v4 (nuevas pantallas, perilla), o aclarar que son wireframes históricos del anteproyecto aprobado. DECISIÓN D-03. |

### Altos (desfases con el producto real y consistencia interna)

| ID | Sección / cita | Problema | Corrección propuesta |
|---|---|---|---|
| A-01 | Tabla 5 y 4.1.2: "No se arrastra: todo se coloca por toque" y "arrastrar y soltar" en Exclusiones | Desfase directo. El producto actual arrastra piezas (y cables en la placa) y la perilla se gira. Contradice a la mecánica 1 (arrastrar pieza con multímetro). | Reescribir en Tabla 5, en 4.1.2 ("Interacción por toque") y en Exclusiones: "Interacción por arrastre y toque. Las piezas se arrastran a su ranura o se seleccionan y se tocan; en la placa se arrastra de un terminal a otro; la perilla se gira". Quitar "arrastrar y soltar" de las exclusiones. DECISIÓN D-04. |
| A-02 | 2.2.1: "API REST (Node.js + Express) y base de datos (PostgreSQL)" | El producto guarda partidas, partida_jugadores, intentos, familias, conceptos y vistas v_fallos en Supabase (PostgreSQL gestionado) y no hay API Express propia. | "Base de datos PostgreSQL gestionada en Supabase, con tablas partidas, partida_jugadores, intentos, familias y conceptos, y vistas analíticas (v_fallos); el servidor árbitro registra los resultados". Ajustar Fig. 4, 5.4, restricciones ("Express para la API") y 6.5. DECISIÓN D-05. |
| A-03 | 5.4 y Tabla 18: "se empaquetan en contenedores Docker y se despliegan en el servidor en la nube" | El producto publica el árbitro en una VM Azure (arbitro-vm, Virginia) y el cliente en Azure Static Web Apps. No hay Docker multi-contenedor ni panel ni API en esa VM. | "El servidor árbitro se ejecuta en una máquina virtual de Azure (región East US) y el cliente se publica en Azure Static Web Apps; el pipeline ... ". Actualizar el costo de "Servidor en la nube" y la descripción. |
| A-04 | Tabla 16 / 5.6: "latencia ... se mide en la Iteración 1"; "p95 mayor que 150 ms" | Hoy la latencia está medida: árbitro en US East reduce el p95 de ~199 a ~100 ms. El requisito sigue en 150/250 ms. | Añadir en el riesgo o en 6.4: "La medición posterior con el árbitro en la región East US de Azure y Photon en la región us arrojó un p95 cercano a 100 ms, dentro del umbral de 150 ms". Citar la medición en un anexo de pruebas antes de afirmarlo. |
| A-05 | Tabla 5 y 4.1.2: fusible ("fusibles fino, medio o grueso"; zona Reactor; "Figura 24 ... fusible del Reactor") | El fusible quedó fuera de la demo y lo reemplaza la perilla. El documento lo presenta como parte del núcleo del nivel 2, del Reactor, del tutorial y de los wireframes. | Si el alcance de tesis lo mantiene: indicar "el fusible se implementa tras la demo". Si no: sustituirlo por la perilla de potenciómetro en Reactor/Radar, en Tablas 4 y 5, 4.1.2 y 4.1.4. DECISIÓN D-06. |
| A-06 | Todo el documento: ausencia de "perilla" y de "Diagnóstico" | Dos de las cuatro mecánicas del producto no existen en el documento. No se enumeran las mecánicas reales (pieza con multímetro, placa 4x4, perilla, Diagnóstico). | Añadir un apartado "Mecánicas de juego" con las cuatro, su concepto del sílabo y su RF asociado; actualizar Tablas 4 y 5. DECISIÓN D-06. |
| A-07 | Tabla 6 y 4.1.2: "Límite de partida de 12 min"; "cronómetro ... sin límite ni castigo" | Contradice la cuenta atrás de 90 s por pod (el pod se va enojado). El límite de 12 min y los criterios de desempate no aparecen en el producto. | Sustituir por la regla vigente: "Cada pod tiene una cuenta atrás de 90 s; si se agota, el pod se va enojado y ...(consecuencia real)". Retirar o confirmar el límite de 12 min. Actualizar Anexo 2 (RF-06, criterio 8), 4.2.2 ("Uso en clase") y Tabla 19. DECISIÓN D-07. |
| A-08 | Tabla 6 y 4.1.2: "Interferencia ... 4 s de estática solo visual"; "Turbo ... Dos despachos limpios seguidos" | El producto aplica poderes cada 2 pods limpios con desventaja al rival y efectos visuales. La interferencia visual de 4 s y la barra de turbo no coinciden y se marcan "Debería" (el producto ya los trae). | Redefinir: "Poderes. Cada 2 pods limpios el jugador obtiene un poder que impone una desventaja al rival (descripción ...)". Pasar de "Debería" a "Debe" si se cumple, y actualizar 4.1.2, RF-06, Anexo 2 (RF-06, 4 y 5) y la Tabla 19. DECISIÓN D-08. |
| A-09 | 4.1.2: "Sin cuentas. El jugador elige resistencias con un nombre fijo..." | Título de viñeta equivocado: describe las resistencias, no las cuentas. | "Piezas identificables. El jugador elige resistencias por un nombre fijo según su valor (...)". |
| A-10 | Tabla 5 / 4.1.2: "cada medición tarda alrededor de 1 s" y flujo del multímetro | El producto tiene un flujo de multímetro + CHECK en la mecánica 1 y puntas arrastrables; el texto describe pestañas por zona, no ese flujo. | Revisar el proceso con PLAN-DEMO-V4.md y describir puntas, modo tensión/continuidad y CHECK. |
| A-11 | Podio: "podio con tiempo, pods limpios, piezas quemadas y 'qué repasar'" (Tabla 6) | El producto muestra 3 datos y "Qué repasar". El texto lista 4 datos. | "podio con tres datos [indicar cuáles] y 'Qué repasar'". |
| A-12 | Tabla 5: "tutorial interactivo ... dura 3 minutos o menos ... 10 pasos" y 5.1 | El producto tiene tutor Chispa y tutorial opcional (demo de 5 min). El documento no menciona a Chispa y el tutorial se describe obligatorio la primera vez. | Incorporar a Chispa como tutor y precisar "tutorial opcional (se ofrece la primera vez)". |
| A-13 | 4.1.2 y 2.1.1: "Docente: ... exporta los datos a CSV" y RF-01/RF-07 completos | El panel docente no existe en este repo (a cargo de Mauro). El documento lo trata como parte del producto con monitoreo cada 5 s, avisos y exportación. No hay evidencia de su estado. | Marcar el estado real del panel o su dependencia: "El panel docente lo desarrolla M. Vera; su estado y alcance se confirman en ...". DECISIÓN D-09. |
| A-14 | 5.1 Roles: "Ricardo ... cliente del juego con Phaser ... Mauro ... servidor árbitro ... y panel docente" | No coincide con el estado reportado (árbitro y registro en Supabase ya existen en este repo; el panel está con Mauro). | Confirmar el reparto real y reescribir; ver D-09. |

### Medios

| ID | Sección / cita | Problema | Corrección propuesta |
|---|---|---|---|
| M-01 | 1.1: "Se mantuvo además una conversación informal ... (Anexo 6)" | Anexo 6 no existe. Citar como "Anexo 6" una conversación sin registro es contradictorio con "no se usa como evidencia". | "Se mantuvo además una conversación informal con el docente, de la que no se conserva registro y que no se usa como evidencia." (sin remisión). |
| M-02 | 1.1: "mejoró la comprensión y el compromiso de estudiantes universitarios (Albarracin-Acero et al., 2024)" | La referencia es "Virtual reality in the classroom: Transforming the teaching of electrical circuits". El documento la llama "un videojuego". En 6.3 se amplía con "mejoras significativas en ... identificación de fallas" sin respaldo visible. | "un entorno de realidad virtual para enseñar circuitos eléctricos mejoró ... (Albarracin-Acero et al., 2024)". En 6.3, ajustar a lo que dice el artículo tras releerlo. |
| M-03 | 1.1: "Fase de Definir: planteamiento de la necesidad A partir de..." | Falta signo de puntuación tras el título y la frase está en párrafo corrido. | "Fase de Definir: planteamiento de la necesidad. A partir de..." (o título aparte). |
| M-04 | FODA: "Alta disponibilidad de plafatormas para ejecucion del software" | Dos faltas ortográficas y la frase queda en estilo Normal, no como viñeta. Se repite en Tabla 20 del Anexo 1. | "Alta disponibilidad de plataformas para la ejecución del software". |
| M-05 | FODA: "Familiaridad con videojuegos (90 % de interés en un videojuego de estudio)" | El 90 % mide interés, no familiaridad; se mezcla fortalezas internas con la oportunidad "Interés alto o muy alto (90 %)" (duplicado). | "Interés alto o muy alto (90 %) en los videojuegos como material de estudio" solo en una de las dos celdas. |
| M-06 | FODA de 1.1 sin número y Tabla 20 del Anexo 1 duplicada | El FODA aparece dos veces; en 1.1 su leyenda no tiene "Tabla n" y en el Anexo 1 es la Tabla 20. El índice de tablas la titula "FODA del contexto de práctica de electrónica básica". | Dejar un solo FODA (en 1.1 como Tabla 1 o en el anexo) y unificar título. Renumerar tablas. |
| M-07 | 1.1: "se aplicó una encuesta ... entre el 18 de noviembre de 2025 y el 21 de enero de 2026" | Con n = 20, 90 % = 18 y 95 % = 19; los porcentajes son enteros múltiplos de 5, bien. Pero el Anexo 1 no incluye la lista de preguntas ni las respuestas, solo el enlace. Un tribunal pedirá el instrumento. | Añadir el cuestionario y la tabla de frecuencias en el Anexo 1. |
| M-08 | Tabla 10: título "(facilidad de aprendizaje y accesibilidad)" vs fila "(facilidad de aprendizaje)" | Inconsistencia entre leyenda y celda. | Unificar: "Capacidad de interacción (facilidad de aprendizaje y accesibilidad)". |
| M-09 | Tabla 9: "entre “Probar &lt;zona&gt;“ y el resultado" | Entidades HTML visibles y comillas de cierre erróneas. | "entre «Probar <zona>» y el resultado en pantalla" (usar un solo tipo de comillas en todo el documento). |
| M-10 | 6.4 / 6.1: "&quot;gasta&quot;", "&quot;frena poco&quot;"; referencias "Taylor &amp; Francis", "Computers &amp; Education" | Entidades HTML literales (comillas y &). Revisar en Word; si aparecen, sustituirlas. | “gasta”, “frena poco”; "Taylor & Francis"; "Computers & Education". |
| M-11 | 6.1: "...identificar coneb8Gx8kV_0ylD2nNCjVzjmbyHBgI/edit?tab=t.0xiones en serie y en paralelo" | Fragmento de URL pegado en medio de la palabra "conexiones". | "...identificar conexiones en serie y en paralelo cuando el diagrama..." |
| M-12 | Cap. 6: "6.1. Dificultades conceptuales..." con numeración manual y estilo Heading3 | El capítulo 6 salta de Heading1 a Heading3 (no hay Heading2) y la numeración está escrita a mano ("6.1.") mientras el resto usa numeración automática. Los viñetas son BodyText en lugar de ListParagraph. | Usar Heading2 con numeración automática y estilo de lista único. |
| M-13 | 6.1: "Sus hallazgos evidencian cuatro errores conceptuales recurrentes" (Engelhardt y Beichner, 2004) | La lista de cuatro errores es una síntesis propia; el artículo cataloga más concepciones. Atribución demasiado fuerte para un tribunal. | "Entre las concepciones que documentan, y que son relevantes para el diseño de CircuitSync, se encuentran:" y verificar cada una con el artículo. |
| M-14 | 6.2: "revela que estas carecen de objetivos estructurados por niveles, mecánicas de progresión, control del ensayo y error..." | Afirmación general sobre PhET, Tinkercad y SPICE sin cita; además PhET sí tiene niveles en algunos módulos. | Atenuar: "en la revisión realizada, estas herramientas no incluyen por defecto...". Citar una fuente o presentarlo como observación del equipo. |
| M-15 | 6.3: "(Johnson et al., 1999; Johnson y Johnson, 2009) advierte que las dinámicas competitivas ... conductas de adivinación por fuerza bruta" | Atribuye a la teoría de interdependencia social una advertencia concreta sobre "fuerza bruta" que no figura ahí. | "La teoría de la interdependencia social distingue los resultados de situaciones cooperativas y competitivas (Johnson y Johnson, 2009); en CircuitSync, para evitar la prueba al azar, el diseño incorpora ..." |
| M-16 | 6.5 y Tabla 10: "68 puntos la media de referencia (Bangor et al., 2008)" | La referencia de 68 proviene de Sauro (2011); Bangor et al. (2008) reportan una media de ~70 y escalas de adjetivos. | "frente a la referencia de 68 puntos (Sauro, 2011)" y añadir la referencia, o "frente a la media de 70,1 puntos de Bangor et al. (2008)". Verificar las cifras antes. |
| M-17 | 6.4: "Phaser 4 sobre HTML5 ... (MDN Web Docs, s. f.)" y 2.2.1 "Phaser Studio, s. f." | Se cita MDN (PWA) para apoyar "cumpliendo con los criterios de flexibilidad y adaptabilidad de ISO/IEC 25010", que no son lo que dice MDN. Las afirmaciones de tamaño ("pocos megabytes" y "decenas de megabytes") no tienen cita ni medida. | Quitar la cita de MDN en esa frase y presentar las cifras como medición propia (ver D-10) o citar la documentación de Unity. |
| M-18 | Tabla 16, Alt. 2: "el 40 % de los encuestados nunca usó Unity y el 60 % solo a nivel básico" | La figura que lo respalda no está en el cuerpo (ver C-05). El 40 % + 60 % = 100 % implica que nadie tiene nivel intermedio o alto; confirmar con los datos. | Incluir la figura/tabla de la encuesta o eliminar la cifra. |
| M-19 | 2.2.1: "Como la nube pública de Photon no permite ejecutar lógica propia en el servidor los plugins solo están..." | Falta coma o raya que separe la oración. | "Como la nube pública de Photon no permite ejecutar lógica propia en el servidor (los plugins solo están disponibles en Enterprise Cloud o en un servidor Photon propio; Photon Engine, s. f.-b), la autoridad se implementa con el servidor árbitro." |
| M-20 | 2.2.1: "dibuja en el navegador el taller completo cola y bahía, pestañas de zona..." | Falta paréntesis o dos puntos antes de la enumeración. | "...el taller completo (cola y bahía, pestañas de zona, circuito, ...) sin un framework..." |
| M-21 | Referencia: "Universidad de Las Américas. (2026). Sílabo ISWZ2401..." | Está en la lista pero nunca se cita en el texto (solo se dice "el sílabo"). Además la restricción "[PENDIENTE DEL USUARIO: cotejar con el sílabo oficial]" sigue en 4.2.1. | Citar "(Universidad de Las Américas, 2026)" en la sección 1.1 y resolver el pendiente de RDA4. |

### Bajos (estilo, formato y detalles)

| ID | Sección / cita | Problema | Corrección propuesta |
|---|---|---|---|
| B-01 | Portada: "16 de octubre del 2026" | Fecha anterior a cambios de producto posteriores; "del 2026" no es la forma habitual. | "16 de octubre de 2026" (o la fecha de entrega vigente). |
| B-02 | Portada: carrera sin grado ni autores en orden de apellido | Sin título académico del tutor coherente ("Ing. Patricio Andrés León") frente al resto del texto ("P. A. León"). | Unificar la forma del nombre. |
| B-03 | 1.1: "Los estudiantes de Computación Ubicua (ISWZ2401) de la UDLA practican de forma insuficiente" | Párrafo muy largo con lista y problema; pregunta de investigación sin encabezado. | Separar "Problema" y "Pregunta orientadora" en párrafos con etiqueta. |
| B-04 | 1.1: "la mediana en los cinco temas fue 2 sobre 5" | Falta aclarar si la mediana es por tema o global; con cinco temas "fue 2" es ambiguo. | "la mediana fue 2 sobre 5 en cada uno de los cinco temas". |
| B-05 | Tabla 5 y otras: uso de ";" encadenado en celdas de "Proceso" (más de 200 palabras) | Párrafos excesivos en celdas que dificultan la lectura. | Convertir "Proceso" en lista numerada. |
| B-06 | Tablas 1 a 7: "podrá", "enviará" (futuro) frente a "debe" (RNF) y "se aplicó" (pasado) | Tiempo verbal mezclado entre futuro, presente y pasado ("se diseñó", "se estudiaron" en cap. 6 frente a "se utilizará" en cap. 5). | Elegir un criterio: futuro en lo por construir (cap. 2 a 5) y pasado solo para lo ya hecho (encuesta, estudios del cap. 6). |
| B-07 | Tabla 3: "(reincorporación en 10 s o menos, RNF-05)" | La regla de 30 s y el objetivo de 10 s se mezclan en la misma frase; aclarar. | "Si el jugador vuelve antes de 30 s recupera su estado (la reincorporación tarda 10 s o menos, RNF-05)". |
| B-08 | Tabla 4: "Error menor que 1 % frente al cálculo analítico (Anexo 5)" | Sin conector con la frase anterior, dentro de la fila "Reglas". | "Criterio de exactitud: error menor que 1 % frente al cálculo analítico (Anexo 5)." |
| B-09 | 4.1.2: "Desconexión... 'sin carrera final'" | El jugador conectado gana "por abandono" sin carrera final, pero RF-06 dice que se muestra la carrera a ambos. | Aclarar en RF-06 "salvo victoria por abandono". |
| B-10 | 4.1.3: "Herramientas de cautín y lupa, arrastrar y soltar" | Mezcla con A-01 (arrastrar). "cautín y lupa" no se explica. | "Herramientas de soldadura (cautín) y de inspección (lupa)". |
| B-11 | 4.1.4: "...con su nivel y la visibilidad de los valores lo que incluye generar el código" | Falta coma antes de "lo que" (aparece también en la Figura 11: "en solo lectura lo que incluye"). | "...visibilidad de los valores, lo que incluye..." |
| B-12 | Nota Figura 16: "a) ¿En qué fallan?”: indicadores" | Comillas de apertura ausentes. | "a) «¿En qué fallan?»: indicadores...". |
| B-13 | 5.1: "  Roles. El tutor..." | Espacios iniciales y negrita inconsistentes con otros párrafos. | Quitar los espacios; aplicar el mismo formato de etiqueta. |
| B-14 | Referencias: "Physical Review Special Topics  Physics Education Research"; "IEC 60127-2:2014. Miniature fuses  Part 2" | Doble espacio donde falta el guion; títulos de libros y revistas sin cursiva (APA 7). | "Physical Review Special Topics - Physics Education Research"; "Miniature fuses - Part 2: Cartridge fuse-links". Verificar cursivas. |

## Verificaciones de consistencia sin hallazgo (confirmadas)

- Cálculos: matriz ponderada (4,40 y 4,30; sensibilidad 4,35 y 4,40); 480 h = 446 + 26 + 8; 2 × 15 × 15 + 2 × 7,5 × 2 = 480 h × 4 USD = 1.920 USD; 1.920 + 95 + 48 = 2.063 USD; 4 meses × 12 USD = 48 USD; semana 1 = 19-oct-2026 y semana 17 = 8-feb-2027 (en el rango 8 a 14 de febrero).
- Fechas del tutor (14 y 16 de octubre de 2026) y de la encuesta consistentes entre el cuerpo y el Anexo 1.
- Citas con referencia: Albarracin-Acero, Anderson, Atlassian, Bangor, Brooke, Brown (T. y S.), Connolly, Engelhardt y Beichner, Finkelstein, IEC, ISO/IEC, Johnson (1999, 2009), Kim, Ladas, Ley Orgánica, McDermott y Shaffer, MDN, Phaser, Photon (a a d), Schwaber, Unity, W3C, Wieman. Solo el sílabo está en la lista sin citarse (M-21).
- Sufijos a, b, c, d de Photon: ordenados alfabéticamente por título y bien usados.
- Phaser 4 coincide con el cliente real (phaser ^4.2.1).
- Los rangos RF-01 a RF-07 y RNF-01 a RNF-07 (Tablas 1 a 14) son consecutivos y se citan correctamente.

## Afirmaciones sin sustento que un tribunal cuestionaría

1. "Phaser ... carga casi instantánea" y "Unity ... decenas de megabytes" (6.4, Tabla 16): sin medición ni cita.
2. "No reemplaza a un simulador como SPICE o Tinkercad" y las limitaciones del cap. 6.2 sobre PhET: sin cita.
3. Precio del plan de 100 usuarios de Photon (USD 95 por 12 meses): depende de la consulta del 14 y 16 de octubre; confirmar vigencia y que la validación siga usando ese plan.
4. "Bangor et al. (2008) sitúan en 68 puntos" (M-16).
5. "Albarracin-Acero et al. (2024) ... mejoras significativas" (M-02).
6. El cumplimiento de la Ley Orgánica de Protección de Datos Personales: "el sistema se adecuó" es una afirmación jurídica; con alias por sesión conviene decir "se diseñó siguiendo los principios de minimización".
7. "Cumplimiento WCAG 2.2 AA": 4.2.1 admite que Phaser dibuja en un lienzo que los lectores de pantalla no leen. Es incompatible con declarar AA; decir "se aplican criterios seleccionados de WCAG 2.2 AA".

## Decisiones que solo el autor puede tomar

- D-01: Mantener o eliminar los capítulos 7 a 9 de la plantilla en el anteproyecto (C-02).
- D-02: Incluir los Anexos 4 a 9 (registro de cambios, banco de circuitos, trazabilidad de OE, catálogo de fallas, backlog, releases) o recortar las remisiones (C-03).
- D-03: Actualizar el prototipo del cap. 4.1.5 a Figma v4 o conservar los wireframes v3 como histórico aprobado (C-06).
- D-04: Cambiar la interacción oficial de "por toque" a "por arrastre" y retirar "arrastrar y soltar" de las exclusiones (A-01). Afecta a RF-05, RNF-03 y a la validación.
- D-05: Declarar Supabase en lugar de API Express y PostgreSQL propios, y retirar Docker del despliegue (A-02, A-03). Implica cambiar restricciones, costos, riesgos y la selección de alternativas (la Alternativa 1 cita Express).
- D-06: Alcance de mecánicas: perilla y Diagnóstico entran como requisitos; el fusible queda como variante, en la demo, o se retira del nivel 2 (A-05, A-06).
- D-07: Regla de tiempo oficial: cuenta atrás de 90 s por pod, límite de 12 min o ambos (A-07).
- D-08: Poderes cada 2 pods limpios en lugar de interferencia y turbo, y su prioridad MoSCoW (A-08).
- D-09: Estado y alcance del panel docente (Mauro) y reparto real de roles (A-13, A-14), antes de comprometerlo como entregable.
- D-10: Si se citan megabytes y latencias, medirlos y registrarlos; en caso contrario presentarlos como supuestos (M-17, A-04).
- D-11: Si se mantiene el nivel 3 ("si está implementado"), definirlo formalmente o moverlo a trabajo futuro.
- D-12: Fecha de entrega y de la portada, y si el documento sigue siendo el anteproyecto o pasa a ser versión actualizada con registro de cambios (Anexo 4).
