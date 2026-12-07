# Informe del director de juego (11-nov-2026)

Base: jugué en `http://localhost:5173/` (transporte local) a 375×812, con `localStorage` vacío: intro → menú → JUGAR → Solitario Fácil/Suave → Primeros pasos → 4 pods contra el bot (fusible, 2 LED, cadena, placa motor) → Aprender → Mecánicas → tutorial Fusible + práctica → tutorial Placa. También abrí el prototipo `propuestas/prototipos/mecanicas-v2.html`. Leí INFORME-SUPERVISOR, TESTER-1, TESTER-2, PROPUESTA-MECANICAS-V2 y PROPUESTA-MECANICA-4-Y-TRIVIA.
Capturas: `C:\Users\holaq\AppData\Local\Temp\claude\b8b9ce33a979b314\2c4da654-2a4d-4811-97d0-c0bccd5bfc47\scratchpad\director\` (citadas como [NN]; las de los testers, como T1-[NN] y T2-[NN]). No edité código ni hice git.

**Veredicto en una línea:** el juego es correcto (T2: 0 errores en 13 044 zonas) y el bucle «mide → cambia → CHECK → siguiente» engancha. Pero la **zona del pod está saturada de texto** y **las mecánicas se ven iguales**, así que el comité verá lo mismo que vio el tutor: «arrastrar a un hueco» repetido. De los 17 puntos: **5 cumplidos, 8 parciales y 4 no cumplidos** (dos de ellos, la 4.ª mecánica y la trivia, solo existen en papel).

---

## 1. Auditoría de los 17 puntos del tutor

| # | Punto | Estado | Evidencia | Recomendación |
|---|---|---|---|---|
| 1 | Intro: solo habla el robot, sin «duelo 1 vs 1» ni viñeta VS | **CUMPLIDO** | 5 viñetas, solo habla Chispa: «Soy Chispa. Aquí reparamos naves.» → … → logo + «¡Vamos, mecánico!» [01][02]. No sale ni VS ni «duelo». | Detalle: en la viñeta 1, la mitad de abajo es un naranja vacío y la frase queda pequeña [01]. Burbuja más grande. No tocar nada más. |
| 2 | Multímetro más fácil; pod de arriba más pequeño | **PARCIAL** | La aguja de color coincide con el veredicto (T2: 0 discrepancias en 19 759 lecturas). Pero la bahía, aunque más corta, sigue tapada: objetivo + Chispa + tarjeta SALTAR/OK + pestañas + «BONO» + rótulo de la plataforma, todo encima de la nave [13][18]. En la placa la nave no se ve [18]. El dial sigue rotulado NADA/PARTE/TODA, la lectura sale como «!7 V» [08] y en los tutoriales la lectura desaparece enseguida [10][23]. | Quitar la tarjeta SALTAR/OK de los pods (dejarla solo en el primer pod de cada mecánica). Una sola línea de texto en la bahía. Mantener la lectura hasta el siguiente toque. |
| 3 | Una verdadera 4.ª mecánica («solo medir el circuito») | **NO CUMPLIDO** (solo en papel) | En el juego hay **2 verbos**: arrastrar al hueco y cablear. La «Pieza muerta» (medir continuidad y cambiar la pieza) es lo más cercano a «medir» [17], pero termina igual: arrastrando. Diagnóstico existe solo como prototipo HTML [30]. | La propuesta es **sólida**: tiene un verbo nuevo (medir y marcar, sin arrastrar), es la que nombró el tutor, reutiliza `cadena`/`MedirMsg` y las cifras están verificadas. Dos reservas: (a) el prototipo no tiene la estética del juego (HTML plano), así que el 14 hay que presentarlo como maqueta; (b) tiene un código de colores de fusible inventado (supervisor). **El 14:** decir «hoy hay 2 mecánicas, esta es la 3.ª/4.ª», mostrar Diagnóstico nivel 1 en 30 s y enseñar el plan. |
| 4 | Demasiado texto | **PARCIAL** | Cada frase es corta, pero **salen 3-4 textos a la vez**. En el primer pod: objetivo «Enciende el LED sin quemarlo» + Chispa «Este LED no enciende» + pie «Arrastra una resistencia al hueco rojo» + multímetro «Toca tensión o continuidad para encender» [06]. Al fallar: tarjeta «La carga se recalentó» + pie «El fusible no cortó… Espera 3 s» + Chispa «¡Ánimo! Enfriando 4 s» (3 s frente a 4 s en la misma pantalla) [15]. | Regla: **1 instrucción visible**. Fuera el pie de pantalla cuando Chispa habla, y el texto del multímetro en reposo. Tarjeta de fallo de 1 línea con el número clave («3 A > 2,5 A: no corta»). |
| 5 | Que se sienta que compites | **CUMPLIDO** (con matiz) | HUD TÚ (cian) / BOT (magenta) con barras; cartel «BOT SUAVE REPARÓ EL POD 1» [17]; humo de sabotaje (T1); carrera y podio. | Con el bot **Suave**, el rival iba 0/5 cuando yo llevaba 3/5: no hay tensión. Para la demo, usar **Medio**. HUD pequeño: subir el tamaño de TÚ/BOT. |
| 6 | Desorden un jugador/multijugador; no se distingue J1/J2 | **PARCIAL** | Ya no hay «Jugador 1/2»: TÚ/RIVAL. Pero hay **3 nombres** para el mismo modo: «JUGAR SOLITARIO» (botón), «SOLITARIO / CONTRA UN BOT» (título) y «JUGAR SOLO» (confirmar) [04][05]. Los dos botones verdes son idénticos y no tienen subtítulo [04]. El tutorial dentro de Jugar solo se rotula «PRÁCTICA» y «POD 1/1» [06]. El duelo en línea nadie lo probó en local (T1, T2). | Un solo nombre («Contra el bot» / «Contra un compañero»), con un subtítulo de 4 palabras debajo de cada botón. Que el rótulo «PRÁCTICA» no salga dentro de Jugar solo. |
| 7 | Modo trivia | **NO CUMPLIDO** (solo propuesta) | Solo existen las «Puertas» de colores/divisor, que según T1 rompen el ritmo, «CASI» aunque falles y sin esquema. | La propuesta (b) «Desafío rápido» entre pods es buena y barata (solo cliente). Pero el banco **no está revisado** por un docente y existe el riesgo de que contamine el pretest. **El 14:** solo 2 preguntas en una diapositiva, nada en el juego. |
| 8 | Tras el tutorial sigue jugando; basta el CHECK | **CUMPLIDO** | Primeros pasos → «¡Bien! Ya sabes jugar» → partida contra el bot, sin volver al menú [12][13]; el CHECK verde despacha el pod solo [11]. | Pega: al final de un mini-tutorial salen «SIGUIENTE / PRÁCTICA 6 / MENÚ» [25] y la práctica arranca sola a los 6 s. «PRÁCTICA 6» no se entiende → «Practicar fusibles». |
| 9 | Fusible = resistencia, sin diferencia | **NO CUMPLIDO** | Las dos pantallas son la **misma plantilla**: batería, hueco rojo «?», carga, bandeja de 3 tarjetas y CHECK [13][16]. Solo cambian la etiqueta (A/Ω) y el rótulo «Consumo 0.7 A · En falla 2.5 A» (letra diminuta, cortada a la derecha [13]). | Mínimo para el 14: un rótulo grande en la carga «NORMAL 0,7 A / FALLA 2,5 A» y una regla visual (un hueco con forma de cartucho). Lo de fondo es el «amperímetro» de la propuesta, después. |
| 10 | Barra/aguja verde aunque esté mal | **CUMPLIDO en el LED; PARCIAL en el fusible** | LED con 1000 Ω → ámbar «poca luz» [08]; 470 Ω → verde [11]; 0,5 A → ámbar «demasiado fino» [27]. Pero el **fusible de 3 A (incorrecto) mide «?0 V – Pasa con consumo normal. Mide Ω» con la aguja gris neutra** [14]: no avisa de nada y solo el CHECK lo castiga. | Es por diseño (el multímetro no puede saber la falla), pero el alumno lo lee como «bien». Escribir «no se puede saber midiendo: compara con la FALLA». Los rótulos NADA/TODA contradicen el color: quitarlos. |
| 11 | Pestañas de zona no se entienden ni sirven | **NO CUMPLIDO** | «LUCES / MOTOR 1 / MOTOR 2»: abrí MOTOR 1 y MOTOR 2 y son **la misma pantalla y la misma tarea**, con la nave idéntica [19][20]. T2: «LED 1 / 2 LED / LED 2» en Experto. Siguen numeradas. | Opción B de la propuesta antes del 14: un indicador sin navegación (✔ / ! por zona), sin números ni nombres de sección. |
| 12 | Letras de la plataforma ilegibles | **PARCIAL** | «+ (ROJO) · 9 V / − (AZUL)» queda medio tapado por el borde de la protoboard y la tarjeta [18][28]; «CONSUMO…» tiene 6 px y está cortado [13]; ALGO/MEDIO/MUCHO son diminutos; filas A-D y columnas 1-4 ilegibles [28]. | Sacar el texto de la plataforma y pasar «9 V» a la batería (ya está). Tamaño mínimo de fuente para cualquier dato que haga falta para resolver. |
| 13 | Multímetro más rápido | **PARCIAL** | En local, `arbiter.ts:16 MEDIR_COMPETITIVO_MS = 2000` y Jugar solo mide a 2 s (T2: 2,0 / 2,5 / 3,0 s). La espera «PRÓX. 2.5 S» no se explica [14]. **Producción sin redesplegar.** | Si la demo es en línea, redesplegar el árbitro **antes del 13** o hacer la demo en Jugar solo. |
| 14 | Variar cada mecánica (más piezas después); quitar el 1 y 2 | **PARCIAL** | Los números de las piezas se quitaron, pero quedan «MOTOR 1/2», «hueco 2/3», «PRÁCTICA 3/4/6» y «la luz 2» en un texto (supervisor). La práctica de fusibles después del tutorial es **idéntica** al tutorial (mismo 0,7/2,5 A y mismas 3 opciones) [26]. La variedad existe por niveles (T2), pero no se ve en los primeros 5 minutos. | Para la demo, mostrar la progresión LED → 2 LED → cadena (que ya sale). Quitar los números que quedan. |
| 15 | Fusibles: cuál es el correcto, 3.ª mecánica, el fusible caído más grande | **PARCIAL** | El rótulo Consumo/En falla ya existe (pequeño). El 0,5 A fundido se ve negro **en su sitio, del mismo tamaño (~30 px)** [27]. Con 3 A la tarjeta «¡SE QUEMÓ!» tapa el circuito y el calefactor quemado solo se ve en una miniatura [24]. | Animación del fusible fundido a 2× en el centro (0,8 s) **antes** de la tarjeta. La tarjeta debe dejar ver el circuito. |
| 16 | Rediseñar componentes (motor, interruptor…) | **NO CUMPLIDO** | Motor = círculo con «M» y flecha; interruptor = botón rojo [18]; las luces de la placa son de ~20 px [29]; el LED de la bandeja es un símbolo esquemático y el del tablero, un sprite rojo (dos lenguajes para la misma pieza) [17]. | Fase 1 de la propuesta (motor con eje y hélice, palanca del interruptor). Solo sprites, poco riesgo. Si no da tiempo, decir el 14 que están en curso. |
| 17 | Orden de la pantalla Aprender | **PARCIAL** | 14 botones grises en cuadrícula de 2 columnas, sin grupos, sin iconos y sin progreso por grupo [22]. Pares confusos: FUSIBLE/FUSIBLES, PLACA/PLACA EXP., COLORES/TABLA COLORES (una tabla de consulta no es una mecánica). «1 de 13 tutoriales» frente a 14 botones [21]. Lo bueno: el siguiente recomendado sale en verde. | Agrupar en 3-4 bloques por mecánica (Enciende / Protege / Diagnostica / Cablea), con Fácil→Experto dentro de cada uno. Las tablas, aparte, en «Consulta». |

---

## 2. Juicio de director por eje

- **Primer minuto (onboarding):** la intro es buena. Primeros pasos tiene un **orden pedagógico al revés**: obliga a poner 1000 Ω (mal), mide, ve ámbar «poca luz»… y en lugar de dejarte arreglarlo te manda a «Toca continuidad y quita la pieza» y «Mide el hueco vacío» [08][09]. El resultado de esa medida nunca se muestra [10]. Luego dicta «Arrastra 470 Ω» sin decir por qué, y no te deja medir el 470 para ver el **verde** [11]. La lección clave (ámbar → cambio → verde) no se ve.
- **Jerarquía visual:** en el pod, el ojo va primero a la burbuja blanca del objetivo, que tapa la nave. Lo que importa (hueco rojo, CHECK) compite con 3 textos. El menú, en cambio, está bien: JUGAR domina [03].
- **Carga cognitiva:** antes de jugar hay que elegir entre 4 niveles y 3 rivales [05]; en el pod, leer 3-4 textos y además la tarjeta SALTAR/OK.
- **Coherencia:** un mismo modo con tres nombres; el LED dibujado de dos formas; «Espera 3 s» frente a «Enfriando 4 s»; «Toca tensión» frente a «Mide si quieres» en la misma pantalla [07].
- **Retroalimentación:** en el LED, muy buena (la aguja y la frase explican). En el fusible de 3 A no explica la regla con el número (solo «revisa el fusible»).
- **Curva y variedad:** el motor genera bien (T2), pero 3 de los 4 primeros pods son «arrastrar 1 de 3 tarjetas a un hueco rojo».
- **Competir:** funciona en Medio/Duro; en Suave no se siente.
- **Identidad visual:** el pixel art es consistente y atractivo. Las pantallas de transición (taller vacío [12][25]) y el prototipo HTML [30] se salen de ella.

---

## 3. Los 5 problemas que más dañan la comprensión hoy (con solución mínima)

1. **La bahía del pod está tapada por texto** [13][18]: objetivo + Chispa + SALTAR/OK + pestañas + BONO tapan la nave. → Tarjeta SALTAR/OK solo en el primer pod de cada mecánica; ocultar la burbuja de Chispa cuando el objetivo ya está visible. *(cliente, ~2 h)*
2. **Primeros pasos no enseña ámbar → verde** [08][10][11]. → Quitar los pasos de continuidad del tutorial básico (que viven en «Pieza muerta») y añadir «mide de nuevo: ¡verde!» antes del CHECK. *(tutorial.ts, ~1-2 h)*
3. **Fusible y resistencia se ven iguales y el dato clave es diminuto** [13][16]. → Rótulo grande en la carga «NORMAL 0,7 A · FALLA 2,5 A» y texto del fallo con el número («3 A no corta 2,5 A»). *(~2 h)*
4. **Las pestañas MOTOR 1/MOTOR 2 son idénticas** [19][20]. → Indicador sin números ni navegación (opción B), o como mínimo quitar el número y usar el icono de la mecánica. *(~2-3 h)*
5. **Tres textos a la vez y contradictorios** [06][07][15]. → Una sola fuente de instrucción (Chispa), pie de pantalla solo con el estado, tiempos de espera iguales. *(~2 h)*

---

## 4. Las 5 prioridades para el 14-nov (impacto en el comité / riesgo de regresión / esfuerzo)

| # | Qué | Impacto | Riesgo | Esfuerzo |
|---|---|---|---|---|
| 1 | **Guion de demo ensayado + árbitro de producción redesplegado (o demo en Jugar solo)** | Muy alto | Nulo en el código | 2 h |
| 2 | **Despejar la bahía** (problemas 1 y 5): sin SALTAR/OK después del primer pod, un texto visible, tiempos coherentes | Alto (se ve en todas las pantallas) | Bajo (textos y visibilidad) | 3-4 h |
| 3 | **Primeros pasos con el ciclo ámbar → verde** (problema 2) | Alto (es el primer minuto que verá el comité) | Medio (tutorial.ts tiene temporizadores; supervisor) | 2 h + prueba |
| 4 | **Diapositiva/maqueta de Diagnóstico y trivia** con el plan (puntos 3 y 7); NO implementar en el juego | Alto (responde la crítica más dura) | Nulo | 3 h |
| 5 | **Pestañas sin números + rótulo grande de fusible** (problemas 3 y 4) | Medio | Bajo-medio (hit-tests de la bahía) | 4 h |

Si sobra tiempo: sprite del motor y del interruptor (punto 16) y agrupar Aprender (punto 17).

## 5. Qué NO tocar antes de la demo

- El árbitro, el protocolo (v2) y la lógica de pods/validación: son correctos y están probados (416 + 277 pruebas).
- La duración de las medidas y los enfriamientos (salvo el redespliegue de 2 s ya hecho).
- Nada de implementar Diagnóstico ni trivia en el código.
- El layout de la protoboard y sus hit-tests; la intro (ya cumple).
- Progresión, XP e insignias (T2 las ve incoherentes, pero no se ven en 5 minutos): después.

## 6. Guion de demo de 5 minutos

| Min | Pantalla | Qué decir (1 línea) | Evitar |
|---|---|---|---|
| 0:00 | Intro (dejarla correr, 13 s) | «Chispa presenta el taller: reparar naves es reparar circuitos.» | SALTAR |
| 0:20 | Menú → JUGAR → Contra el bot, **Fácil + Medio** | «Un jugador contra un bot, o dos estudiantes en línea.» | Abrir Multijugador si el árbitro no está verificado |
| 0:40 | Primeros pasos, pod LED | «El multímetro es el protagonista: la aguja ámbar dice "poca luz", verde "bien".» | Hablar encima de los pasos de continuidad |
| 1:40 | Partida: fusible (fallar a propósito con 3 A) | «Se equivoca, entiende por qué y espera: el error cuesta tiempo frente al rival.» | Fallar con 0,5 A y 3 A seguidos (8 s muertos) |
| 2:30 | Cadena / pieza muerta | «Aquí se mide antes de cambiar: el procedimiento de un técnico.» | — |
| 3:10 | Cartel «BOT reparó», marcador TÚ/BOT | «Hay presión real: compites.» | Bot Suave |
| 3:30 | Aprender (agrupado si da tiempo) | «Cada mecánica tiene tutorial y práctica.» | Recorrer los 14 botones |
| 3:50 | Diapositiva: Diagnóstico + trivia + plan | «Feedback del tutor: hoy hay 2 verbos; este es el 3.º, y el plan llega al 11-dic.» | Prometer fechas sin margen |
| 4:40 | Cierre con el podio o los datos de la partida | «Cada intento queda en CSV para el docente.» | — |

**Riesgos en vivo:** (1) el árbitro en línea sin redesplegar o el WebSocket caído: llevar Jugar solo como plan A. (2) El botón SÍ de «¿SALIR?» es pequeño: en mi prueba no respondió a los 2 primeros toques (dudoso, no aislé la causa); no salir a mitad de partida. (3) Un error de consola del bitmapfont en la primera carga (T1, T2): cargar la página una vez antes. (4) La práctica arranca sola a los 6 s: hablar mientras tanto. (5) Una placa con un corto: muchos arrastres; no improvisar en la placa. (6) `localStorage` con el alias de otra sesión: limpiarlo antes.

## 7. Notas (1-10)

| Eje | Nota | Por qué |
|---|---|---|
| Claridad de onboarding | **6** | Intro clara; Primeros pasos con desvío de continuidad y sin el momento verde |
| Orden visual | **5** | Bahía saturada; Aprender sin agrupar; buen menú |
| Sensación de competir | **7** | HUD, cartel y humo funcionan; débil en Suave y con el HUD pequeño |
| Variedad de mecánicas | **4** | 2 verbos; fusible = resistencia; pestañas idénticas |
| Legibilidad | **5** | Burbujas bien; rótulos clave (consumo, plataforma, filas) diminutos o tapados |

## 8. Qué falta para que sea un apoyo real al aprendizaje

1. Que el alumno **razone con números** (I = V/R, consumo frente a falla) y no solo con colores: Diagnóstico y el amperímetro son el camino.
2. Una **explicación causal** en cada fallo («3 A > 2,5 A: no corta») y el ciclo ámbar → cambio → verde en el tutorial.
3. **Evidencia**: pretest/postest con el banco separado de la trivia, y que el CSV mida conceptos (no solo pods), revisado por un docente.

---

**No verificado:** el duelo en línea y el árbitro de producción; Experto/Duro (los cubrió T2); el fusible de motor F/T. No completé la placa ni una partida entera (la cubrieron T1 y T2). El fallo del botón SÍ es «dudoso».
