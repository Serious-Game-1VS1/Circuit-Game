# Verificación en vivo del feedback del tutor (13-nov-2026)

Rama `audio` sin commit (árbol de trabajo actual). Cliente en http://localhost:5173 (`VITE_TRANSPORT=local`). Para el duelo usé un árbitro local con `CIRCUITSYNC_REVANCHA_S=60 CIRCUITSYNC_MEJORAS_DUELO=1 CIRCUITSYNC_DIAGNOSTICO=1 npm run serve -- --nivel 2 --limite-min 3` (sala F9TNPX). Usé el navegador integrado a 360×800 con dos pestañas (QaBeto y QaAna).

**Método.** El panel del navegador estaba oculto y sus capturas salían recortadas y viejas. Por eso las capturas se sacaron del propio lienzo de Phaser (`renderer.snapshot`) y se guardaron en `C:\Users\holaq\AppData\Local\Temp\claude\b8b9ce33a979b314\2c4da654-2a4d-4811-97d0-c0bccd5bfc47\scratchpad\qa\v-*.jpg` (39 archivos). Los toques y arrastres son eventos de ratón y de puntero enviados al lienzo, así que pasan por el input real del juego. Los tiempos de medida salen del estado `midiendo` del Taller. El solucionador `qa\solver.mts` solo se usó para no perder tiempo. Solo en el pod 4 del segundo duelo resolví 3 zonas con `net.probar()` para llegar al Diagnóstico antes de que acabara el tiempo. Los demás pods se jugaron con arrastre, multímetro y CHECK/MARCAR.

Leyenda: **VIVO** = verificado en vivo · **PARCIAL** · **FALLA** · **NO IMPL.** = no implementado · **PROPUESTA** = solo propuesta.

## Lista del 12-nov

| # | Punto | Veredicto | Evidencia |
|---|---|---|---|
| 1 | Arriba demasiado alto, abajo apretado | **VIVO** | A 360×800 el pod ocupa y≈100–330, el hueco está en y≈380, la gaveta en y≈540, el multímetro en y≈600–690 y el CHECK en y=734 con margen debajo (`v-03`, `v-19`). Las piezas caen en el hueco en LED, cabina, fusible, divisor (hueco en 316,408), cadena (pieza muerta), Diagnóstico y placa |
| 2 | Multímetro igual de rápido en todos los modos (1 s) | **VIVO** (local) | Del toque a la lectura: Jugar solo ≤1,1 s (`v-04`), Práctica 1,07 s, duelo con árbitro 1,04 s, y con la mejora MULT 0,49 s. **Producción sigue a 3 s** hasta redesplegar el árbitro |
| 3 | Fusible poco claro | **VIVO**, con matiz | Regla NORMAL 0,7 A / FALLA 2,5 A con franja y el texto «Elige uno MAYOR que normal y MENOR que la falla» (`v-07`). 3 A quema el calefactor (aguja roja y tarjeta «¡SE QUEMÓ!», `v-22`). 0,5 A da aguja ámbar y «Corta sin falla: es demasiado fino», sin quemar (`v-09`). Matiz: el texto del fallo no da números, y el mismo fusible (9 V, 0,7/2,5 A, 3/0,5/1 A) salió en 5 de 6 pods de fusible |
| 4 | Diagnóstico con el multímetro como protagonista (solo, práctica y duelo) | **VIVO** | **Solo**: pod 4/5 «El LED brilla demasiado», tensión 0 V / 2 V / 13 V, marcar mal → «Esa pieza está sana» sin quemar, marcar bien → despacha (`v-15`, `v-16`). **Práctica**: Aprender › Diagnóstico con continuidad Pasa / No pasa / Pasa y MARCAR (`v-28`). **Duelo**: pod 5 con pestaña «Diagnóst.», 4,5 V / 0 V / 2,5 V / 2 V; al marcar queda reparado (`v-37`). En producción el duelo lo tiene apagado |
| 5 | Fuente de Logros | **VIVO** | Pixel con iconos de check, igual que el resto del juego (`v-38`). Las pestañas INSIGNIAS / HABILIDADES / NAVES tienen letra muy pequeña |
| 6 | Pieza muerta dibujada dañada | **VIVO** | 220 Ω agrietada con marco rojo y «Dañada. Cámbiala por una igual.» tras medirla (`v-12`). Calefactor quemado tras un fusible de 3 A (`v-22`) |
| 7 | Mover cables / cables seleccionables | **PARCIAL** | En la placa (Aprender › Placa) tendí un cable riel→tira. Al tocarlo se resalta en cian y sale «Quitar» con «Pulsa Quitar o arrástralo fuera» (`v-33`); Quitar lo borra (`v-34`). **Mover un extremo no existe**: arrastrarlo dentro de la placa lo devuelve a su sitio (tablero3.ts:280-281). No probé en vivo la X del cable de la placa de nivel 1 |
| 8 | Idea de colocar 2 resistencias | **PROPUESTA** | Existe `propuestas/IDEAS-PLACA-Y-DOS-RESISTENCIAS.md` (§B). No hay nada en el juego |
| 9 | «Jugar otra vez», incluido el duelo en la misma sala | **VIVO** | Solo: OTRA VEZ → pod 1 nuevo con el contador a 0. Práctica: OTRA VEZ tras perder las vidas → práctica nueva con 3 vidas. Duelo: REVANCHA en las dos pestañas → «TÚ: SÍ · Esperando al rival… · RIVAL: NO» → partida nueva en la **misma sala F9TNPX** con pods nuevos (`v-36`). Matiz: al llegar al podio quedaban 49 s de los 60. Producción: apagado |
| 10 | Mejoras / desventajas en solo y multijugador | **VIVO** (con bug) | Solo: «ELIGE UNA MEJORA» tras pod limpio; elegí Multímetro rápido → etiqueta MULT y medida a 0,49 s; también Escudo y «Bono usado» en Diagnóstico. Duelo: oferta tras el pod 1 y etiqueta MULT (`v-35`). Práctica: también ofrece. **Bug nuevo 1** (ver abajo, `v-07`). No vi un sabotaje en vivo esta vez (la QA del 12/13-nov sí) |
| 11 | Preguntas de práctica menos explícitas | **VIVO** | «¿Qué valor tiene esta resistencia?» con solo las bandas (amarillo-violeta-marrón) y 3 valores; al acertar explica «amarillo-violeta-marrón es 470 Ω» (`v-20`, `v-21`) |
| 12 | Práctica infinita hasta perder (3 vidas = 3 quemadas) | **VIVO** | 3 corazones (`v-19`). Cada quemada quita uno (`v-22`); «corta sin falla» no quita. A la 3.ª quemada: Recompensas + «Práctica terminada» + OTRA VEZ / MENÚ (`v-23`). OTRA VEZ reinicia con 3 vidas. El texto «¡buen trabajo!» tras quemar todo suena raro |

## Extras

| Punto | Veredicto | Evidencia |
|---|---|---|
| Ayuda escalada de Chispa al fallar | **VIVO** (2.º nivel) | En el 2.º fallo del fusible el globo pasa a «Pista: ese fusible corta sin falla.» (`v-09`). Repetir la misma pieza no cuenta («Ya validaste esa. Cambia la pieza.»). No llegué al 4.º fallo. En el duelo no vi pistas |
| Usabilidad | **PARCIAL** | Siguen varios textos a la vez: globo + objetivo + texto del medidor + leyenda «Rojo: falla…» (`v-12`). Detalles en «Bugs nuevos» |
| Código que envía datos al API / BD | **IMPLEMENTADO, no probado en real** (solo lectura) | `spike/src/docente/enviar.ts`: apagado sin `DOCENTE_API_URL` (el árbitro local lo registró: «envío al API docente: apagado»). Modo `agregado` por defecto (sin alias; HMAC si hay sal). Nunca envía semilla ni `pieza_correcta`. Cola persistente con reintentos; 401/403 detiene el envío. `npx vitest run test/enviar.test.ts`: **17/17 OK**. No envié nada. Pendiente: probar contra Supabase real y regenerar la clave expuesta |

## Lista del 11-nov (17 puntos)

| # | Punto | Veredicto | Evidencia |
|---|---|---|---|
| A1 | Intro solo con Chispa, sin «1 vs 1» | **VIVO** | 5 viñetas de Chispa («Soy Chispa. Aquí reparamos naves.» … «¡Vamos, mecánico!»), sin VS |
| A2 | Multímetro más fácil, pod más pequeño | **VIVO** | La aguja da veredicto y la bahía del pod es más baja (ver 12-nov, punto 1) |
| A3 | 4.ª mecánica real | **VIVO** | Diagnóstico (12-nov, punto 4) |
| A4 | Menos texto | **PARCIAL** | Se puede omitir la guía, pero siguen 3-4 textos a la vez |
| A5 | Sentir que compites | **VIVO** | HUD TÚ / BOT MEDIO con barras de pods y cartel «BOT MEDIO reparó el pod 2». El bot Medio ganó 2 de 2 partidas (3:17 y 2:31) |
| A6 | J1/J2 claro (TÚ / RIVAL) | **VIVO** | Sala «TÚ: QaAna / RIVAL: …». Podio en 2.ª persona: «Tu rival despachó sus 5 pods primero», «Despachaste más pods al acabarse el tiempo» |
| A7 | Modo trivia | **NO IMPL.** | Solo en propuestas (PROPUESTA-MECANICA-4-Y-TRIVIA.md) |
| A8 | Seguir tras el tutorial; el CHECK verde avanza solo | **VIVO** | Tras Aprender › Pieza muerta y Diagnóstico sigue una práctica de 5 pods. CHECK correcto → pod siguiente en < 2,5 s |
| A9 | Mecánicas que se sientan distintas | **PARCIAL** | Diagnóstico (medir y marcar), cadena y placa sí son distintas. LED, fusible, divisor y protegido siguen la plantilla «arrastra 1 de 3 al hueco» |
| A10 | Aguja verde/ámbar/roja | **VIVO** | Roja con LED quemado (`v-04`), ámbar con fusible demasiado fino (`v-09`), «ABIERTO» en continuidad (`v-12`). La verde no quedó en captura |
| A11 | Pestañas de zona útiles | **VIVO** | Pestañas con icono y nombre (Cadena / Fusible; Cadena A / Luces / Cadena B / Diagnóst.) y check verde en la zona reparada (`v-12`, `v-25`) |
| A12 | Texto de la plataforma legible | **VIVO** | «Rojo: falla  Verde: lista  Cian: aquí» legible a 360 px (`v-12`) |
| A13 | Multímetro más rápido | **VIVO** (local) | 1 s en todos los modos. Producción a 3 s |
| A14 | Variar cada mecánica; quitar números 1/2 | **PARCIAL** | Ya no hay números en piezas ni pestañas. Poca variedad: el mismo fusible se repite (bug 3) |
| A15 | Fusibles incomprensibles | **VIVO**, con matiz | 12-nov, punto 3 |
| A16 | Diseño de motor / interruptor | **PARCIAL** | El interruptor de la placa es un sprite pequeño, poco legible como interruptor (`v-30`). No me salió ningún pod con motor |
| A17 | Nombres de pantallas | **PENDIENTE (usuario)** | — |

## Bugs nuevos

1. **Medio: el cartel del rival tapa la oferta de mejora (Jugar solo).** Pasos: Jugar solo › Normal › Medio. Despacha el pod 1 limpio mientras el bot repara un pod. Sale «ELIGE UNA MEJORA» y, a la vez, el cartel rosa semitransparente «BOT MEDIO reparó el pod 3» encima de la 2.ª opción: no se lee «Multímetro rápido» (`v-07`). El arreglo del 13-nov (callar textos mientras está el cartel) no cubre el panel de mejora.
2. **Bajo: objetivo abreviado.** «Objetivo: repara Diagnóst.. Mide y toca la pieza averiada» (pod de Diagnóstico en Jugar solo): se usa el rótulo corto de la pestaña dentro de la frase.
3. **Bajo/Medio (diseño): fusible repetido.** En 3 partidas salió 5 veces el mismo fusible: reactor, 9 V, NORMAL 0,7 A, FALLA 2,5 A, opciones 3 / 0,5 / 1 A (solo cambia el orden). Se memoriza en vez de razonar, y el tutor ya pidió variar (A14).
4. **Bajo: XP / rango incoherente.** Con el perfil QaBeto, tras dos derrotas contra el bot, el rango pasó de Experto 380 XP a «¡NUEVO RANGO: Maestro!» con 1 940 XP (Recompensas tras perder). Además, la insignia «Ganador» ya estaba ganada contra el bot. Ya estaba en T2-ALTO 2; se repite.
5. **Bajo: Recompensas de práctica.** La caja «Qué repasar» corta la última línea, y la pastilla «Práctica terminada: ¡buen trabajo!» pisa el borde de OTRA VEZ / MENÚ (`v-23`).
6. **Bajo: placa.** Tras tender un cable se queda el aviso «Toca otra tira o un riel.» (`v-31`).
7. **Bajo: pregunta de práctica.** Una línea vertical fina cruza todo el panel por el centro (`v-20`).
8. **Bajo: ventana de revancha.** Sigue abierto: al llegar al podio quedaban 49 de 60 s. Recomendación ya conocida: `CIRCUITSYNC_REVANCHA_S=90`.

No confirmados (pueden venir de mis eventos sintéticos): a veces el primer toque tras cambiar de escena no hacía nada (REVANCHA, SALTAR, LOGROS, Continuidad), y el 2.º sí. La QA anterior, con toques reales, no lo vio. Conviene probarlo con el dedo en un móvil.

## Veredicto final: ¿listo para desplegar?

**Sí, con condiciones.** No encontré ningún error bloqueante. Todo lo del 12-nov está en pantalla y funciona, salvo dos cosas: mover cables (solo seleccionar/quitar) y la idea de 2 resistencias (es solo una propuesta). Diagnóstico, revancha y mejoras funcionan también en el duelo con el árbitro real. Condiciones:

1. **Commit antes de desplegar.** Nada está commiteado: es la condición básica.
2. **Desplegar árbitro y cliente juntos.** Producción mide a 3 s y no tiene Diagnóstico, vidas, mejoras ni revancha en duelo.
3. Flags en la VM: `CIRCUITSYNC_DIAGNOSTICO=1`, `CIRCUITSYNC_MEJORAS_DUELO=1` y `CIRCUITSYNC_REVANCHA_S=90`. Si no da tiempo de ensayar el duelo, dejarlos apagados: el duelo queda como v16, pero con medida a 1 s.
4. Antes de la demo, idealmente, arreglar el bug 1 (cartel encima de la oferta; es visible y fácil de reproducir en Jugar solo).
5. El envío al API docente debe seguir **apagado** (sin `DOCENTE_API_URL`) hasta probarlo contra Supabase real y regenerar la clave expuesta.

Procesos: paré el árbitro local (8787) y el receptor de capturas (8799). El dev server 5173 sigue en marcha. El viewport de las dos pestañas volvió a escritorio.
