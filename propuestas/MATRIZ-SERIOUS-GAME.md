# CircuitSync — Matriz de serious game

Fecha: 3-dic-2026. Estado: **borrador para decidir con el tutor.** No cambia código.

**De dónde salen los requisitos:** anteproyecto revisado (`Anteproyecto_CircuitSync_Formato_v1_revisado.docx`, 20-nov, con control de cambios), observaciones del tribunal (26-nov, T1–T7), comentarios del docente de electrónica (D) y rasgos habituales de un juego serio (G: objetivos, retroalimentación, evaluación, progresión). La lista G es criterio propio: no se contrastó con un modelo publicado (p. ej. MEEGA+).

**Estado:** ✔ está · ◐ parcial · ✖ falta. **Prueba:** *hoy* = visto en el navegador (móvil emulado) o en los tests el 3-dic; *código* = leído en el código; *nota* = registrado en sesiones anteriores, sin volver a comprobar.

**Esfuerzo** (estimación gruesa): S ≤ 1 día · M 2–4 días · L ≥ 1 semana.

## 1. Cuatro choques que hay que decidir antes de construir

| # | Choque | Por qué importa | Propuesta |
|---|---|---|---|
| X1 | El anteproyecto firmado (5-oct) describe equipos de dos; la versión revisada (20-nov), un duelo 1 contra 1; el rediseño quiere ocultar el duelo. | El duelo es objetivo general, OE3 y OE5 de la versión revisada. Quitarlo es cambiar la tesis. | Confirmar con el tutor qué versión está aprobada. No ocultar el duelo sin su sí: que el rediseño mejore el taller, que sirve a práctica y duelo. |
| X2 | Solo el duelo envía datos al docente; RF-07 dice que la práctica no se registra. | Sin duelo, el panel y la analítica de fallos se quedan sin datos. | Si el duelo se oculta, hay que enviar la práctica identificada (cambia RF-07, privacidad y la parte de Mauro). |
| X3 | El anteproyecto dice que el proyecto **no mide aprendizaje**; «serious game» y la evaluación del docente piden saber qué sabe el alumno. | No se puede prometer mejora de aprendizaje. | Evaluación **diagnóstica dentro del juego** (qué concepto falla), compatible con RF-07. Pre/post solo como piloto exploratorio y con consentimiento aprobado. |
| X4 | RF-07 registra alias, no datos personales; T6 pide identificar a cada estudiante. | Afecta consentimiento, base de datos y panel. | Código de alumno entregado por el docente; la lista con nombres se queda con el docente. |

## 2. Matriz de requisitos

| ID | Requisito | Fuente | Estado | Qué hay (prueba) | Qué falta | Esf. | Prioridad |
|---|---|---|---|---|---|---|---|
| R01 | Objetivos de aprendizaje explícitos y medibles | G, OE1 | ◐ | 25 conceptos con objetivo y error típico en `prototipo-v2/MAPA-CONTENIDOS.md` (nota) | Validación docente; el juego no los muestra; el anteproyecto usa C1–C12, sin definición localizada | S | 1 |
| R02 | Cada mecánica enseña un objetivo identificable | G | ✔ | Concepto y frase de repaso por familia (código: `podio.ts`), enlazados a los ID en la sección 3.1 | Que el docente revise el enlace | S | 1 |
| R03 | Retroalimentación inmediata que explica el porqué | RF-05, G | ✔ | «¿Por qué?» al acertar, solución al perder, LED quemado con mA, límite de 30 mA y fórmula (hoy) | — | S | 1 |
| R04 | No regalar la respuesta antes del primer intento | RF-05, T2 | ◐ | Predicción antes de ver el circuito; en partidas las resistencias van por colores (hoy, nota) | Revisar tutoriales y pistas; «VER» salta la tabla | S | 2 |
| R05 | Se explica solo para un novato | RNF-03, T1 | ◐ | Tutoriales, Chispa, pistas, tabla de colores (hoy) | Meta de RNF-03 sin probar con 8 personas | M | 1 |
| R06 | Interfaz simple y legible en móvil | RNF-03, T3, D | ◐ | Nave pequeña con ruta en práctica (hoy) | Hoja de pintar tapa las zonas; revisar legibilidad en un teléfono real (tanda 1: texto de predicción y quemado más grande, CHECK gris sin predecir, práctica sin poderes) | M | 1 |
| R07 | Progresión por temas y dificultad | RF-06, D, G | ◐ | 3 niveles, 5 pods, ruta de fallas (hoy, código) | Fases por tema: un concepto nuevo por sector; hoy la práctica repite mucho la resistencia con LED | M | 2 |
| R08 | Evaluación dentro del juego, por concepto | X3, D, RF-07 | ◐ | Por concepto: aciertos, fallos, pistas y predicciones; al cerrar la práctica, «Lo que practicaste» (repasar / casi / logrado) (tanda 2, tests y navegador) | La predicción solo pregunta por el LED; nada de esto llega al docente | M | 1 |
| R09 | Evidencia de aprendizaje con personas | G, T4 | ✖ | Pre/post de 6 preguntas, solo en desarrollo (código) | Consentimiento aprobado, piloto y límites declarados; no cubre conceptos nuevos | M | 3 |
| R10 | Transferencia: replicar en la vida real | D, objetivo del rediseño | ✖ | Protoboard y multímetro (hoy) | Voltaje ajustable, Vf por color, patas + y −, símbolos, lista de materiales; resistencia interna de 0,5 Ω que da corrientes irreales sin resistencia | L | 2 |
| R11 | Motivación sin distraer | G, D | ◐ | Naves desbloqueables, insignias, puntos (hoy, código) | Probar si poderes y efectos distraen; intro «antes que tu rival» según X1 | S | 3 |
| R12 | Exactitud del modelo eléctrico | RNF-01 | ✔ | Motor con tests; cliente 534/534 (hoy); spike 359 y 1 omitido (nota) | Verificar con el docente Vf y límite de 30 mA | S | 2 |
| R13 | El docente ve en qué fallan | RF-07, T5 | ◐ | Duelos llegan a Supabase (nota 29-nov) | `sesion_codigo` nulo: el panel no los muestra por sesión; sin período ni grupo; práctica no envía | L | según X1, X2 |
| R14 | Identificar al estudiante | T6 | ✖ | Solo alias (nota) | Ver X4 | M | según X4 |
| R15 | Validación del contenido por un docente de Electrónica Básica | T4 | ✖ | Mapa y hoja de validación listos (nota) | La gestiona Ricardo; sin sílabo propio de la materia | — | 1 |
| R16 | Validación de uso: 8 estudiantes, tutorial sin ayuda, SUS | OE5, RNF-03 | ✖ | — | Probar antes con 1 persona sin conocimientos y en un teléfono real | M | 2 |
| R17 | Pruebas e integración continua | T7, OE4 | ◐ | Tests y `ci.yml` (hoy, código) | La rama `prototipo-v2` no tiene remoto: el CI no corre sobre este trabajo | S | 3 |

## 3. Matriz de conceptos

Alcance propuesto: **N** núcleo de la versión 1.0 · **A** ampliar si sobra tiempo · **F** fuera de la 1.0. Los ID son los del mapa de contenidos.

| ID | Concepto | Dónde se practica en el juego actual | Evidencia que deja | Estado | Alcance | Qué hacer |
|---|---|---|---|---|---|---|
| C01 | Magnitudes y unidades | V, mA y Ω en rótulos y mensajes | Ninguna | ◐ | N | Hecho 3-dic: fichas en «Banco real». Falta en nivel 1 y 2 |
| C02 | Ley de Ohm | Elegir resistencia; fórmula al quemar | Intentos; predicción | ◐ | N | Predecir en más circuitos |
| C03 | Batería y polaridad | Batería dibujada; protección de polaridad en placa | Ninguna directa | ◐ | N | 3-dic: la pila dibuja + y − como la real |
| C04 | Pilas en serie y batería real | Voltajes distintos por falla | Ninguna | ✖ | F | — |
| C05 | Diodo: un solo sentido | LED invertido; plantilla «protegido» | Aciertos y fallos | ✔ | N | Pedir predicción |
| C06 | Ánodo y cátodo | «Girar» el LED | Ninguna | ◐ | N | 3-dic: estación de patas, LED con pata larga y lado plano en todo el juego, pregunta rápida. Sin evidencia por alumno |
| C07 | Vf por color | Cada LED cae lo de su color; perilla de voltaje con LED rojo, verde o azul | Intentos de la perilla (mezclados con la de Ω) | ◐ | N | 4-dic: en motor y partidas; valores provisionales; falta evidencia propia |
| C08 | Corriente de trabajo del LED | Aguja, puntos de corriente, quema | Predicción poco/bien/demasiado | ✔ | N | Unificar los umbrales en los textos |
| C09 | Resistencia limitadora | Radar, Cabina, protoboard | Intentos, quemadas, predicción | ✔ | N | 4-dic: voltaje ajustable también en partidas (perilla de voltaje) |
| C10 | Diodo de protección | Plantilla «protegido» (diodo en la gaveta) | Aciertos y fallos | ◐ | A | Explicar su caída |
| C11 | Código de 4 bandas | Tabla, resistencias por colores, pintar | Pregunta rápida | ◐ | N | Reto de lectura; que «VER» cueste puntos |
| C12 | Código de 5 bandas | — | — | ✖ | F | — |
| C13 | Serie E12 | Aviso de valor no comercial al pintar | Ninguna | ◐ | A | Una línea de explicación |
| C14 | Potencia y 1/4 W | No encontrado en `cliente/` | — | ✖ | A | Aviso de calor, si el docente lo pide |
| C15 | Fusible | Familias de fusible; plantilla «proteccion» | Aciertos y fallos | ◐ | A | La versión revisada lo deja fuera de la demo |
| C16 | Circuito serie | «dosR», «serie2», interruptor en serie | Aciertos y fallos | ✔ | N | Mostrar que las tensiones suman |
| C17 | Resistencia equivalente | Familia «combinar» | Aciertos y fallos | ◐ | A | Mostrar la cuenta |
| C18 | Circuito paralelo | «paralelo2», «luces» | Aciertos y fallos | ✔ | N | Fundir un foco y predecir |
| C19 | Divisor de tensión | Familia «divisor»; pre/post P6 | Aciertos y fallos | ◐ | A | — |
| C20 | Abierto y corto | Familia «abierto»; interruptor | Aciertos y fallos | ◐ | N | Mostrar el corto sin dañar la experiencia |
| C21 | Multímetro: tensión | Modo tensión | Medir no se evalúa | ◐ | N | 3-dic: puntas roja y negra en «Banco real» y pregunta rápida. Sin evidencia |
| C22 | Multímetro: corriente | — | — | ✖ | F | — |
| C23 | Continuidad | Modo continuidad; diagnóstico apagado en práctica | Poca desde que se apagó | ◐ | N | 3-dic: continuidad sin pila en «Banco real» y pregunta rápida |
| C24 | Protoboard | Placa de nivel 3 con cables | Aciertos, quemadas, predicción | ✔ | N | Hecho 3-dic: filas iluminadas al arrastrar y estación de protoboard |
| C25 | Esquemas y símbolos | — | — | ◐ | N | 3-dic: símbolos de pila, resistencia y LED en «Banco real». Falta vista esquema en partidas |
| — | Potenciómetro (no está en el mapa) | Perilla | Aciertos y fallos | ✔ | N | Añadirlo al mapa |

Núcleo: 16 conceptos del mapa (C01–C03, C05–C09, C11, C16, C18, C20, C21, C23–C25) más el potenciómetro. De los 16: 6 ✔, 10 ◐, 0 ✖.

### 3.1 Familias del juego y conceptos

Enlace propuesto por el nombre del concepto de cada familia; pendiente de revisión docente.

| Familia (`podio.ts`) | Concepto en el juego | ID |
|---|---|---|
| led, cabina | Frenar la corriente del LED | C02, C08, C09 |
| luces | Luces en paralelo | C18 |
| interruptor | Interruptor en el camino de lo que controla | C16, C20 |
| fusible, fusible3 | Elegir el fusible | C15 |
| perilla | Resistencia variable | Potenciómetro, C02 |
| invertido | Polaridad del LED | C05, C06 |
| abierto | Circuito abierto | C20 |
| combinar | Serie suma, paralelo reparte | C17 |
| divisor | Divisor de tensión | C19 |
| protegido | Cada componente en serie usa tensión | C10, C16 |
| cadena | Pieza abierta con continuidad | C20, C23 |
| placa3 | Protoboard | C24 |
| diagnostico | Medir para hallar la averiada | C21, C23 |

## 4. Orden de trabajo propuesto

| Tanda | Qué | Cubre | Esf. | Necesita al tutor |
|---|---|---|---|---|
| 0 | Decidir X1–X4 y validar la sección 3 | R01, R15 | S | Sí |
| 1 ✔ 3-dic | Hecha: texto de predicción y quemado, CHECK, mensaje de 30 mA, práctica sin poderes. El fallo de la guía de Chispa no existía: lo provocaron los atajos de prueba | R03, R05, R06 | M | No |
| 2 ✔ 3-dic | Hecha: pistas y predicciones por concepto, resumen al cerrar la práctica, familias enlazadas a los ID. De paso: el aviso del menú tapaba los botones de los paneles | R02, R08 | M | No |
| 3 ◐ 3-dic | Lección «Banco real» (Aprender → Tutorial) con las 9 mecánicas; LED y pila redibujados; preguntas rápidas en práctica; dato al tocar una pieza en la protoboard. 4-dic: Vf por color y voltaje ajustable ya en las partidas. **Falta:** confirmar los valores | C01, C06, C07, C09; R10 | L | Valores de Vf |
| 4 ◐ | Hechos: fila de la protoboard, símbolos y materiales (en «Banco real»). Faltan las fases por tema | R07, R10; C24, C25 | L | No |
| 5 | Probar con una persona y un teléfono real; luego 8 estudiantes | R16, R09 | M | Consentimiento |

Las tandas 1 y 2 sirven sea cual sea la respuesta a X1.

## 5. Preguntas para el tutor

1. ¿Qué versión del anteproyecto está aprobada y se mantiene el duelo 1 contra 1?
2. Si el rediseño centra el juego en la práctica, ¿se puede registrar la práctica con un código de alumno?
3. ¿Aprueba evaluar por concepto dentro del juego? ¿Quiere además un pre/post exploratorio?
4. ¿Los 16 conceptos del núcleo son los correctos? ¿Qué Vf por color y qué corriente máxima enseña?
