# Plan de desarrollo — Demo pre-defensa (v4)

Base: auditoría del Figma (36 pantallas, versión v3) + auditoría jugando el juego real + feedback del tutor (11-nov) y el pedido de "volver al diseño en Figma".
Estado: BORRADOR para aprobar. No se toca el código del juego ni lo desplegado hasta aprobar el diseño.

## 1. Diagnóstico (qué está mal hoy)

Figma v3 (desfasado del juego):
- No hay intro solo con Chispa; el tutorial son 10 pasos casi repetidos.
- Demasiado texto (3 instrucciones juntas en el circuito, tarjetas con 3 líneas).
- Pestañas de zona (Radar/Cabina/Turbina/Reactor) en todas las pantallas aunque no hagan nada.
- Marcadores con apodos en vez de TÚ vs RIVAL; HUD con Turbo/Nivel (recortados de la demo).
- Incluye turbo/interferencia, nivel 3, panel docente y menú con botones de simulación.
- Cada zona usa la misma estructura (gaveta + "Probar"), no se sienten mecánicas distintas.
- No existen Diagnóstico, mejoras ni "Qué repasar" tal como están en el juego.

Juego real (jugado en localhost):
- Dos capas de mensaje al inicio de cada pod (bocadillo de Chispa + tarjeta de objetivo) que tapan la nave.
- Texto de "Elige una mejora" diminuto y gris.
- Pods 1 y 3 se aciertan probando valores sin ver V/I: el multímetro no es obligatorio, no se aprende por qué.
- Placa 4x4: sin etiquetas +/-, no dice que hay que arrastrar cables, el interruptor no se prueba.
- Diagnóstico: colores sin explicar; el CHECK final hay que pulsarlo dos veces.
- Podio con 6 líneas de datos; "Qué repasar" sin concepto.
- Bugs: carga ~20 s en dev, la intro se repite con perfil, error rojo residual, un toque tras la intro abre Logros, el alias se pierde, Multijugador sin forma de crear sala.
- Sin verificar: 1v1 real, veredicto rojo/quemado, 360x640 en juego, panel docente.

## 2. Flujo de la demo (13 pantallas, 5 min)

| # | Pantalla | Regla de diseño |
|---|----------|-----------------|
| 1 | Entrada | Apodo + JUGAR (vs rival) / SOLO / ¿Cómo se juega?. Sin párrafos de ayuda. |
| 2 | Intro Chispa | UNA pantalla, una frase, "Saltar" siempre visible. Se omite si hay perfil. |
| 3 | Sala | TÚ vs RIVAL, un botón "Listo". |
| 4 | Cuenta 3-2-1 | Sin HUD extra. |
| 5 | Bahía | Pod pequeño, SIN pestañas de zona, UNA sola capa de mensaje (Chispa o objetivo). |
| 6 | Mecánica 1 · Circuito | Resistencia+LED; el multímetro es el camino natural; aguja verde/ámbar/roja; el fallo ámbar explica el porqué en una frase. |
| 7 | Mecánica 2 · Placa 4x4 | Rieles +/- etiquetados; paso guiado "arrastra de + al motor"; el interruptor se prueba en vivo. |
| 8 | Mecánica 3 · Perilla del potenciómetro (decisión usuario) | Gira/desliza una perilla para llevar la aguja a la zona verde (poca luz / verde / demasiado); enseña resistencia↔corriente; se cierra al sostener verde ~1 s. El fusible sale de la demo (variante opcional). |
| 8b | Cuenta atrás por pod (decisión usuario) | Barra que se agota (verde→ámbar→roja) en el HUD; si llega a cero el pod NO explota: se va enojado y cuenta contra ti. |
| 9 | Mecánica 4 · Diagnóstico | Leyenda con icono de ayuda (rojo=falla, cian=aquí); CHECK que cierra solo. |
| 10 | Veredicto | Una tarjeta, una frase de causa (verde / ámbar / rojo-quemado). |
| 11 | Despacho | CHECK verde que avanza solo + ¡REPARADO!. |
| 12 | Ganador / carrera final | TÚ vs RIVAL. |
| 13 | Podio | 3 datos (puntos, tiempo, limpios) + "Qué repasar" con una frase conceptual. |

Fuera de la demo: turbo/interferencia, nivel 3, panel docente, menú de simulación, desconexiones (se dejan como estados, no como pantallas).

## 3. Tareas de implementación (tras aprobar el diseño)

Independientes entre sí salvo que se indique. Modelo sugerido entre paréntesis.

- T1 (Sonnet) Build + preview para la demo y saltar la intro si hay perfil.
- T2 (Sonnet) Una sola capa de mensaje por pod; "Entendido" que no tape la nave.
- T3 (Haiku/Sonnet) Contraste y tamaño de "Elige una mejora", efecto en una línea.
- T4 (Sonnet) Placa 4x4: etiquetas +/-, paso guiado, interruptor probable en vivo.
- T5 (Sonnet) Diagnóstico: leyenda explicada y cierre automático (quitar segundo CHECK).
- T6 (Sonnet) Multímetro como vía natural tras el primer fallo ámbar; aguja tricolor.
- T7 (Sonnet) Podio de 3 datos + "Qué repasar" conceptual.
- T8 (Sonnet) Bugs: error rojo residual, toque que abre Logros, alias perdido.
- T9 (Sonnet) Multijugador: "Crear sala" o mensaje claro; relay --demo (puerto 8797) con dos pestañas.
- T10 (Sonnet) Probar veredicto rojo/quemado y 360x640 en juego.
- T12 (Sonnet/Opus) Nueva mecánica 3: perilla del potenciómetro (gesto de giro/deslizar continuo, aguja en zona verde, cierre al sostener ~1 s). Reemplaza al fusible en la demo.
- T13 (Sonnet) Cuenta atrás por pod: barra en el HUD y animación del pod que se va enojado al llegar a cero (cuenta contra ti, sin explosión).
- T11 (tú + Sonnet) Ensayo final de 5 min en móvil y escritorio. Depende de T1-T10.

## 4. Riesgos

- Límite de llamadas del conector de Figma en plan Starter.
- 1v1 en vivo sin verificar: llevar plan B en Solitario con bot.
- Despliegue actual (v17) queda intacto como respaldo hasta aprobar.

## 5. Cómo arrancar la demo

Rápido y sin recargas lentas: `cd cliente && npm run build && npx vite preview --port 4173 --host` y abrir http://localhost:4173 (el árbitro local sigue en el puerto 8787; con alias guardado la intro se salta sola, `?intro=0` también la omite). El dev server (5173) carga ~250 PNG por recarga y es lento con varias personas editando.
