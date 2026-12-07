# Evaluación como tribunal de Computación Ubicua: CircuitSync (commit 51a6b78)

Probado en Edge sin ventana a 375x812, 360x640, 640x360 y 812x375, con transporte local. Ratón emulado, no un teléfono real.
Marcas: **[V]** visto en la prueba, **[C]** confirmado en código, **[O]** opinión.

## Veredicto

**Aprobable como serious game móvil; débil como computación ubicua.** La interacción táctil y la retroalimentación del circuito son buenas. Hoy es, en lo esencial, una web adaptada a móvil: no funciona sin red, no reanuda una partida, no usa el contexto ni casi nada del dispositivo, y los datos que el docente recibe no cubren el aprendizaje individual. Con los cambios 1 a 4 de abajo la defensa mejora mucho sin salir del alcance de un proyecto de titulación.

Nota orientativa [O]: 7/10.

## Fortalezas

- [V] Manipulación directa real: se arrastran las puntas del multímetro a los bornes, la consigna cambia sola y los cables siguen a las puntas.
- [V] Retroalimentación inmediata y explicativa ("Continuidad: pita, hay camino"; "Con tan poco empuje no pasan cargas").
- [V] 360x640 y 375x812: la mesa del multímetro y la protoboard caben sin desplazamiento.
- [C] En horizontal en un teléfono táctil sale el aviso "Gira el teléfono" (`cliente/index.html`).
- [V] Modos para distintos momentos: Ruta por lecciones, práctica sin reloj, bot, multijugador. "Mi informe" con "Copiar informe" y la lista "Para armarlo de verdad" (puente con el mundo físico).
- [C] Social: código de 6 caracteres, enlace `?sala=`, `navigator.share` y portapapeles, reintentos de reconexión en el duelo.
- [V] Test de aprendizaje en texto del sistema, legible, con casilla de aceptación, participación voluntaria y límites declarados con honestidad.
- [V] Aviso de privacidad con finalidad, terceros, conservación, derechos y contacto.

## Hallazgos por gravedad

| # | Gravedad | Hallazgo | Evidencia |
|---|----------|----------|-----------|
| 1 | Alta | Recargar a mitad de una partida en solitario la pierde sin aviso y vuelve al menú. En el móvil esto pasa solo (llamada, cambio de app, el navegador descarta la pestaña). | [V] recarga; [C] la sala vive en memoria (`net.ts`) |
| 2 | Alta | Sin red no abre: página de error del navegador al recargar. No hay manifest ni service worker, así que tampoco se instala. Ruta, práctica y bot no necesitan servidor y podrían funcionar sin conexión. | [V] modo sin conexión; [C] búsqueda sin resultados |
| 3 | Alta | El docente solo recibe duelos. Ruta, solitario y práctica no envían nada; el test queda en el `localStorage` del alumno y alguien presente tiene que copiarlo. Justo lo que mide aprendizaje no llega solo. | [C] `testAprendizaje.ts`, `propuestas/NOTA-MAURO-PANEL.md`; la pantalla final dice "Avisa a quien te acompaña para que guarde tus resultados" (`testPantalla.ts`) |
| 4 | Alta | Identificación del alumno frágil: alias libre; `?alumno=<id>` pide `GET /alumno/:id`, pero en `spike/src` `buscarAlumno` no se llama desde ninguna ruta, y la nota al compañero dice que `alumno_id` llega siempre NULL. Además el id en la URL permite hacerse pasar por otro. | [C] |
| 5 | Alta | Consentimiento: el aviso dice "Al jugar lo aceptas", está detrás de un botón pequeño y JUGAR no lo muestra ni pide aceptación. Para la LOPDP un consentimiento implícito es discutible, y se menciona a menores sin ningún control. | [V] |
| 6 | Alta | Dos textos que no cuadran: el consentimiento del test dice que no se guardan datos personales y que las respuestas quedan en el navegador; el aviso general dice que los duelos van a Supabase fuera del país y que con el código del docente "sabrá que eres tú". El test pide jugar una partida y no avisa de ese envío. | [V]/[C] |
| 7 | Media | No hay manejo de `visibilitychange`/`pagehide`: sin pausa al interrumpirse. La partida de unos 12 minutos es larga para un uso "en cualquier momento". | [C]; efecto del reloj en segundo plano no medido |
| 8 | Media | La Ruta guarda contadores y lecciones, pero al recargar la lección vuelve al paso 1/3. | [V] |
| 9 | Media | Zonas táctiles: SALIR, PISTA, TABLA y sonido miden 36 px de alto; las filas de la Ruta unos 33 px; INTRO y PRIVACIDAD unos 20 px; los agujeros de la protoboard son cuadros de unos 8 px separados unos 26 px. Referencia habitual: 44 a 48 px. | [V] medido; falta probar el área real de toque con dedo |
| 10 | Media | Una mano: PISTA, TABLA y SALIR quedan arriba; a 375x812 sobran unos 270 px vacíos abajo en la partida, la zona del pulgar. | [V]/[O] |
| 11 | Media | Accesibilidad: casi todo el juego es canvas Phaser, sin alternativa para lector de pantalla; ningún `aria-live`; sin `prefers-reduced-motion`; fuente pixel pequeña y en mayúsculas; el horizontal está bloqueado (WCAG 1.3.4), problema para un teléfono en soporte fijo. | [C]/[V] |
| 12 | Media | Capacidades del dispositivo sin usar: sin vibración al quemar el LED o pitar continuidad, sin wake lock en partida, sin cámara/QR dentro del juego. El único contexto aprovechado es el enlace. | [C] |
| 13 | Baja | El progreso se ata al alias escrito (`circuitsync.ruta.profeu`): un error al teclear parece pérdida de todo; no pasa a otro dispositivo. | [V] |
| 14 | Baja | Multijugador sin servidor: "No se pudo conectar. Juega solitario o reintenta" sin botón Reintentar explícito. Buen mensaje, falta la acción. | [V] |
| 15 | Baja | En la lista de la Ruta las 13 lecciones se ven igual salvo la actual; no se distingue hecha, disponible o pendiente en un perfil nuevo. | [V]/[O] |
| 16 | Baja | A 375x812 el menú deja franjas oscuras de unos 72 px arriba y abajo; el campo alias activa el corrector ortográfico (subrayado rojo). | [V] |

## Cuánto tiene de ubicuo

| Rasgo | Estado |
|-------|--------|
| Acceso desde cualquier dispositivo sin instalar | Sí |
| Continuidad (interrumpir y retomar) | Parcial: solo progreso de Ruta y perfil |
| Funcionamiento con red mala o sin red | No |
| Sensibilidad al contexto (lugar, momento, tiempo disponible) | No |
| Capacidades del dispositivo | Táctil, audio, compartir |
| Interacción con el entorno físico | Solo la lista "Para armarlo de verdad" |
| Colaboración | Competencia 1v1; no hay cooperación |
| Datos entre alumno y docente | Solo duelos, sin alumno identificado |

## 5 preguntas para la defensa

1. ¿Qué hace de esto un sistema ubicuo y no una página web adaptada? Nombre el contexto que percibe y qué cambia con él.
2. Un estudiante recibe una llamada en el pod 4 y el navegador recarga. ¿Qué pierde y qué ve el docente?
3. ¿Cómo sabe el docente que "G1-01" es esa persona y no un compañero? ¿Qué datos de la Ruta y del test le llegan sin que nadie los copie?
4. ¿En qué momento se obtiene el consentimiento antes de enviar datos a Supabase y Azure? ¿Qué pasa con un menor? ¿Verificó que las reglas RLS impidan leer las tablas con la clave publicable?
5. ¿Con qué evidencia afirma que funciona bien con el dedo, en gama baja y con la red de la universidad? ¿En cuántos teléfonos reales y con cuántos usuarios?

## Top 5 cambios viables (por prioridad)

1. **Consentimiento antes del primer duelo** (casilla, "Jugar sin enviar datos", menores) y unificar el texto con el del test. Poco código.
2. **PWA mínima**: manifest y service worker que cachee los archivos del juego; Ruta, práctica y bot sin red.
3. **Reanudar**: guardar paso de lección y estado de la partida en solitario en `localStorage`; al ocultar la página, pausar el reloj en solitario; al volver a un duelo, ofrecer "Volver a la sala XXXXXX".
4. **Dato al docente identificado**: un código de clase y de alumno (aunque sea `G1-01`) y envío de test e informe de la Ruta, con cola local si no hay red. Si no hay tiempo: declararlo como limitación y mostrar el flujo manual.
5. **Ergonomía y dispositivo**: botones de 44 px como mínimo, PISTA/TABLA abajo, `navigator.vibrate` en fallo y acierto (respetando el silencio; iOS no lo soporta).

## Qué no probé

Teléfono físico, iOS/Safari, dedo real y multitáctil; el aviso de girar en táctil (solo leído); duelo entre dos jugadores, caída de red durante un duelo y reconexión (el multijugador no conectó con este transporte); partida completa de 5 pods y pantalla final; lecciones 2 a 13; test completo y postest; lector de pantalla, contraste medido y zoom; rendimiento y consumo; Supabase, Azure y panel docente (no escribí en servicios externos). No leí informes de rondas anteriores.
