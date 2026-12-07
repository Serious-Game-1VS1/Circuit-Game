# Informe del director: estado real (12-nov-2026)

Base: árbol de trabajo sobre `aca7bff` (rama `audio`). **Nada está commiteado ni desplegado**: 63 archivos modificados (+1 765/−860) y 28 rutas sin seguimiento, entre ellas el código nuevo `cliente/src/{ayuda,config,pestanas,pixeles}.ts`, `spike/src/engine/diagnostico.ts`, `spike/src/docente/enviar.ts`, `spike/src/vigilar.ts`, `spike/docente-supabase/` y 4 tests nuevos. No usé el navegador ni edité el juego. **Hay un agente editando `cliente/` ahora mismo**, así que las cifras del cliente son una foto del momento.

Producción: cliente v16 y árbitro v16 (`aca7bff`). En el árbitro de producción la medida competitiva cuesta **3 s** (`git show aca7bff:spike/src/arbiter/arbiter.ts:16` → `MEDIR_COMPETITIVO_MS = 3000`), no 2 s ni 1 s.

## Pruebas ejecutadas ahora (12-nov)

| Comando | Resultado | Antes (supervisor final, 11-nov) |
|---|---|---|
| cliente `npx tsc --noEmit` | exit 0 | exit 0 |
| cliente `npx vitest run` | **454/454**, 35 archivos | 439/439, 34 |
| spike `npx tsc --noEmit` | exit 0 | exit 0 |
| spike `npx vitest run` | **316 OK + 1 omitida**, 26 archivos | 289 + 1, 24 |

Las «9 pruebas rotas» y los errores de tipos que tenía el agente de cliente **están en verde en esta foto**. Puede volver a romperse mientras sigue editando. No ejecuté lint, build ni pruebas en el navegador.

---

## 1. Tablero de estado

Estados: HV = hecho y verificado · HSV = hecho sin verificar · PAR = parcial · CUR = en curso · PEN = pendiente · NO = no hecho. Modelos: H = Haiku, S = Sonnet, O = Opus, F = Fable.

### Lista A (tutor, 11-nov)

| # | Ítem | Estado | Evidencia | Qué falta | Riesgo 14-nov | Modelo |
|---|---|---|---|---|---|---|
| A1 | Intro solo con Chispa, sin «1 vs 1» ni VS | HV | intro.ts:57-81; SF §E [01] | Viñetas 1-4 sin captura; la burbuja de la viñeta 1 es pequeña | Bajo | — |
| A2 | Multímetro más fácil; pod de arriba más pequeño | HSV | Aguja por veredicto (SF §E); `SUBE = 84, SUBE_POD = 72` (taller.ts:57, antes 56/44); `GY=196`, `FILA_HUECO=110` (taller.ts:39-41) | **Con SUBE=84 los hit-tests no se han vuelto a probar** (el SF los probó con 56); falta captura a 360×800 | **Alto**: un arrastre que no cae en el hueco, en vivo | O (QA visual) |
| A3/A7 | 4.ª mecánica real + trivia | PAR | Diagnóstico: motor en spike (engine/diagnostico.ts, test diagnostico.test.ts) y pantalla en el cliente (taller.ts:1204, vista.ts:44, config.ts:6 `DIAGNOSTICO_CLIENTE = true`). **Trivia: solo en papel** (pptx) | Diagnóstico sin probar en pantalla; trivia sin implementar (correcto: no implementarla antes del 14) | Medio: pantalla nueva sin QA que sale en el pod 4/5 de cada partida en solitario | O |
| A4 | Menos texto | PAR | OMITIR GUÍA/ENTENDIDO (taller.ts:1297); siguen 3-4 textos a la vez (Dir §1.4) | Regla «1 instrucción visible» sin aplicar | Medio | S |
| A5 | Sentir que compites | PAR | HUD TÚ/RIVAL, cartel, humo; sabotaje a los 2 limpios en Jugar solo (contraBot.ts:91-92 `mejorasDuelo: true`) | Aviso «rival reparó» semitransparente la 1.ª vez (T1-ALTO 1); bot Medio en la demo | Bajo | S |
| A6 | J1/J2 claro | PAR | TÚ/RIVAL; podio «1. TÚ / 2. RIVAL» (SF §E) | 3 nombres para el mismo modo (Dir §1.6); podio en 3.ª persona: «Ganó {alias}» (podio.ts:11-16) | Bajo | H (textos) |
| A8 | Seguir jugando tras el tutorial; basta el CHECK | HV | SF §E: Primeros pasos → partida; el CHECK despacha en < 2 s | «PRÁCTICA 6» poco claro | Bajo | — |
| A9 | Las 2 primeras mecánicas eran iguales | PAR | Fusible con valor en grande (taller.ts:955) y regla NORMAL/FALLA (taller.ts:366) | Sigue la misma plantilla «arrastra 1 de 3 al hueco» | Medio (el comité lo verá) | O (después del 14) |
| A10 | Aguja verde si bien, ámbar/rojo si mal | HV | SF §E (rojo 3 A, ámbar 0,5 A, verde) | El fusible 3 A en tensión sigue gris («no se sabe midiendo»), que es así por diseño | Bajo | — |
| A11 | Pestañas de zona inútiles | HSV | pestanas.ts:16-34 + test; 2 zonas verificadas (SF §E) | 3 zonas y letras A/B/C no se vieron en pantalla | Bajo | S (QA) |
| A12 | Texto de la plataforma ilegible | PAR | Rótulo de consumo más grande (SF §D) | Pegado al borde y sobre el cable (SF §F); filas A-D ilegibles | Bajo | S |
| A13 | Multímetro más rápido | HSV | `MEDIR_COMPETITIVO_MS = 1000` (arbiter.ts:17); en solitario lo usa el árbitro del navegador | **El duelo en producción mide a 3 s** hasta redesplegar | **Alto** si hay duelo en línea | S (despliegue) |
| A14 | Variar cada mecánica y quitar los números 1/2 | PAR | Números de piezas y pestañas quitados | La práctica que sigue al tutorial es idéntica al tutorial (Dir §1.14) | Bajo | S |
| A15 | Fusibles incomprensibles | HSV | Regla visual NORMAL/FALLA (taller.ts:366); valor a 24 px (taller.ts:955) | Ver en pantalla; F/T del fusible de motor no se puede deducir (T2-M3); «F: se funde al instante» es engañoso (T2-M4) | Medio | S |
| A16 | Diseño de componentes (motor, interruptor) | PAR | Sprites de motor, motor quemado y batería de 12 V (pixeles.ts:40; SF §E) | El interruptor sigue siendo un botón rojo (Dir §1.16, sin verificar ahora) | Bajo | S |
| A17 | Nombres de pantallas (los cambia el usuario) | PEN (usuario) | — | Decisión del usuario | Bajo | — |

### Lista B (usuario, 12-nov)

| # | Ítem | Estado | Evidencia | Qué falta | Riesgo | Modelo |
|---|---|---|---|---|---|---|
| B1 | Arriba aún alto, abajo apretado | HSV | taller.ts:57 (SUBE 84), :39, :41 | Captura y prueba de toque en todos los tipos de pod | **Alto** (hit-tests) | O (QA) |
| B2 | Multímetro a 1 s en todos los modos | HSV | arbiter.ts:16-17 (1000/1000); spike y cliente en verde | Redesplegar el árbitro (producción: 3 s); revisar si sigue el ×1,25/×1,5 por repetir medida | Alto en el duelo | S |
| B3 | Fusible: no se sabe cuál es el correcto | HSV | taller.ts:366 (regla con franja sombreada) | Verlo en pantalla; texto del fallo con el número («3 A no corta 2,5 A») | Medio | S |
| B4 | Diagnóstico en práctica, solo y multijugador | PAR | Práctica: practica.ts:25 `diagnostico: DIAGNOS…`; solo: contraBot.ts:92; multijugador: depende de `CIRCUITSYNC_DIAGNOSTICO=1` en la VM (apagado; `DIAGNOSTICO_POR_DEFECTO = false`, generador.ts:60) | QA en pantalla; activarlo en el duelo exige redesplegar el árbitro **y** el cliente | Medio | O |
| B5 | La fuente de Logros no encaja | HSV | recompensas.ts:85-86 (fuente pixel con iconos) | Captura | Bajo | S (QA) |
| B6 | Pieza muerta dibujada dañada tras medirla | HSV | sprites.ts:136 («se dibuja dañada en su sitio») | Captura | Bajo | S (QA) |
| B7 | Cables «como conectados» (primero ideas) | PAR | Ideas en IDEAS-PLACA (A1-A5); A1 empezado: botón ✕ del cable seleccionado (placa.ts:132) | Validar A1 en la placa de nivel 1 y en Placa EXP; A2-A4 después del 14 | Medio (la placa es lo más difícil, T2-M8) | O |
| B8 | Colocar 2 resistencias (ideas) | HV (solo ideas) | IDEAS-PLACA §B (B1-B3) | Decisión del tutor (§Dudas); implementar después del 14 | Nulo | — |
| B9 | «Jugar otra vez» en solo y en multijugador (misma sala) | PAR | Solo: carrera.ts:221-226 `net.otraVez()` (net.ts:125); práctica: main.ts:57. Árbitro: revancha hecha y apagada (README §Revancha; test duelo-mejoras-revancha). **Cliente en línea: NO** (`TODO(revancha)`, carrera.ts:223; «REVANCHA» lleva al menú) | Pantalla de revancha en el cliente (enviar `revancha`, pintar `revancha-estado`) + redespliegue con `CIRCUITSYNC_REVANCHA_S` | Bajo si sigue apagada | O |
| B10 | Mejoras y desventajas en solo y multijugador | HSV / PAR | Solo: contraBot.ts:91-92. Duelo: árbitro (apagado) + cliente: net.ts:259-282 y taller.ts:1076-1077 (oferta) | Prueba E2E contra un árbitro local con `CIRCUITSYNC_MEJORAS_DUELO=1`; en producción sigue apagado | Medio: cambia el ritmo del Plan A sin QA | O |
| B11 | Preguntas de la práctica menos explícitas | HSV | puerta.ts (+35 líneas) y puerta.test.ts | Revisión de un docente; «=» se sigue dibujando como «:» (vista.ts:96 `aPixel`), T1-M4/T2-M9 | Bajo | S |
| B12 | Práctica infinita hasta perder (3 vidas = 3 quemadas) | HSV | inicio.ts:339 (oleadas); taller.ts:146, 406, 841-842 (corazones) | Jugar hasta perder y comprobar el fin y el «OTRA VEZ» | Medio | S (QA) |

### Lista C

| Ítem | Estado | Evidencia | Qué falta | Riesgo | Modelo |
|---|---|---|---|---|---|
| Usabilidad general | PAR | Ver A4, A12, T1 y T2 | Bahía saturada, SALIR/SÍ pequeño, alias heredado en localStorage | Medio | S |
| Ayuda de Chispa por niveles (solo práctica y solo, nunca en duelo) | HV (código) / HSV (Diagnóstico) | ayuda.ts:4, :60-61 (`enLinea` o `tutorial` → null); SF §E (2.º y 4.º fallo); ayuda.ts:36, 51 para Diagnóstico | Ver la ayuda de Diagnóstico en pantalla | Bajo | — |
| Datos al API (Supabase) | HSV | enviar.ts (formato `supabase-rpc`, cabecera `apikey`), esquema.sql y probar.mjs; enviar.test.ts; apagado sin `DOCENTE_API_URL` | Correr `esquema.sql`, `probar.mjs` y poner las variables en la VM (nunca probado contra un proyecto real); aviso de privacidad antes de `completo` | Nulo si sigue apagado | S |
| Clave secreta expuesta en el chat | **PEN (usuario)** | README:63 lo pide; busqué en el repo patrones `sb_secret_`/`sb_publishable_`/JWT: 0 resultados | **El usuario debe regenerarla en Supabase** | Alto (seguridad), aunque no afecta a la demo | — |

Recuento: 5 HV, 21 HSV/PAR, 2 PEN del usuario y 1 NO (revancha en el cliente en línea). **Casi todo lo nuevo del 12-nov está hecho, pero nadie lo ha visto en pantalla.**

---

## 2. Los cinco mayores riesgos para el 14-nov

| # | Riesgo | Qué puede salir mal en vivo | Recomendación |
|---|---|---|---|
| 1 | **Código sin commit** (63 modificados y ~15 archivos de código nuevo sin seguimiento, en OneDrive, con un agente editando) | Se pierde o se mezcla todo si hay un `checkout`, un conflicto de OneDrive o un agente que sobrescribe. El CI rompe si falta uno de los archivos nuevos que se importan | Hoy: commit en 3-4 lotes (plan SF §G, ampliado con diagnostico.ts, vigilar.ts, config.ts, docente-supabase/ y los tests nuevos) **en cuanto el cliente quede en verde**. Nunca `git add -A` (scripts-arena/partidas lleva soluciones; `tutorial.test.ts` y `pods.ts` en la raíz son basura) |
| 2 | **Hit-tests y layout tras SUBE=84** sin verificar | Una pieza no cae en el hueco o el CHECK queda tapado delante del comité | QA de toque a 360×800 y 375×812 en LED, fusible, cadena, divisor, placa, Placa EXP y Diagnóstico **antes** de desplegar |
| 3 | **Producción ≠ local** | En el sitio se ve v16 (medida de 3 s, sin Diagnóstico ni vidas). Si solo se despliega el cliente, en solitario se mide a 1 s y en el duelo a 3 s | Desplegar cliente y árbitro juntos el 13 o hacer la demo con Plan A desde el sitio redesplegado. Un redespliegue sin tiempo de QA es peor que v16 |
| 4 | **Funciones nuevas encendidas sin QA en Jugar solo**: Diagnóstico (`DIAGNOSTICO_CLIENTE = true`) y mejoras/sabotaje a los 2 limpios (`mejorasDuelo: true`) | Pantalla nueva con un error en el pod 4/5 justo en la demo; ofertas de mejora que interrumpen el guion | Si la QA no está terminada el 13 a mediodía: `DIAGNOSTICO_CLIENTE = false` (config.ts:6) y enseñar Diagnóstico desde Práctica. **Dejar APAGADO** en el árbitro: `CIRCUITSYNC_MEJORAS_DUELO`, `CIRCUITSYNC_REVANCHA_S` (el cliente no tiene la pantalla) y `CIRCUITSYNC_DIAGNOSTICO` (salvo duelo ensayado) |
| 5 | **Guion de demo desactualizado** (GUION-DEMO-14NOV dice «Diagnóstico solo en diseño, nada implementado» y «2 s») | Se contradice delante del comité | Reescribir: 1 s, Diagnóstico jugable en Práctica/Jugar solo, práctica con 3 vidas, trivia solo en diapositiva |

Pruebas: de las 9 rotas y los errores de tipos del agente de cliente, ahora hay **0 rotas** (454/454 y tsc limpio). El spike ganó 27 pruebas (diagnóstico, mejoras/revancha, enviar) y todas pasan. Riesgo de seguridad aparte: la clave secreta de Supabase, que hay que regenerar.

---

## 3. Corrección de rumbo (lo que aún no cumple el feedback, por impacto)

1. **Bahía del pod saturada** (Dir §3.1, T1-M7): objetivo + Chispa + pie + texto del multímetro. SUBE=84 da aire, pero no quita textos. → Una sola instrucción visible y ocultar el pie cuando habla Chispa. *(S)*
2. **El ciclo ámbar → cambio → verde de Primeros pasos** (Dir §3.2, T1-ALTO 3): la lectura desaparece al avanzar. No encontré un cambio que lo cierre (tutorial.ts +224 líneas, sin verificar). → Verificar y mantener la lectura hasta el siguiente toque. *(O, por los temporizadores del tutorial)*
3. **Fusible frente a resistencia** (A9): la regla visual ayuda, pero es la misma plantilla. Para el 14 basta con decirlo y enseñar Diagnóstico como el verbo nuevo. Después, el amperímetro.
4. **Aviso «el rival reparó»** semitransparente la primera vez (T1-ALTO 1) → estilo sólido siempre. *(S, trivial)*
5. **Quiz de colores/divisor sin esquema y «CASI» aunque falles** (T1-ALTO 2, T2-B5); «=» como «:» (vista.ts:96) → en `aPixel` usar «igual a» en lugar de «: ». *(S)*
6. **Progresión/XP incoherente** (T2-ALTO 2: Maestro en 14 min, insignia «Gana un duelo» contra el bot) → no se ve en 5 min: después del 14, salvo la insignia. *(S)*
7. **Podio redundante en 3.ª persona** (podio.ts:11-16) → «Ganaste: despachaste tus 5 pods primero». *(H)*
8. **Placa: quitar un cable es opaco** (T2-M8) → A1 está empezado (placa.ts:132); terminarlo y no tocar A2-A4 antes del 14. *(O)*

---

## 4. Plan de trabajo restante

Archivos compartidos (un solo dueño a la vez): **taller.ts** (agente de cliente), **net.ts** (cliente), **protocol.ts** y **arbiter.ts** (congelados hasta después del 14, salvo un error bloqueante).

| Orden | Tarea | Depende de | En paralelo con | Modelo |
|---|---|---|---|---|
| 1 | Agente de cliente: terminar el lote en curso (Diagnóstico, vidas, «Otra vez», mejoras en solo, cable ✕) y dejar tsc y vitest en verde. **No empezar la revancha en línea** | — | 2, 3 | O (en curso) |
| 2 | Reescribir GUION-DEMO-14NOV con el estado real | — | 1, 3 | S |
| 3 | Actualizar las cifras de los documentos (README «99 pruebas» → 316, documentacion-comite) | — | 1, 2 | H |
| 4 | Commit en lotes (spike medir · spike Diagnóstico + mejoras + revancha · envío docente + Supabase · UI cliente · documentos), con el visto bueno del usuario | 1 | — | S |
| 5 | QA visual y de toque a 360×800 (B1, A2, A11, A15, B5, B6, B12, Diagnóstico, cable ✕) **con el árbol congelado** | 1 | 6 | O |
| 6 | Arreglos pequeños de texto: podio, «=», aviso del rival sólido | 1 (taller.ts) | 5, si no toca taller.ts | H/S |
| 7 | Supervisor final (sección 6) | 4, 5, 6 | — | O |
| 8 | Despliegue conjunto de árbitro y cliente (flags apagados, `spike.bak-v17`) y humo | 7 + sí del usuario | — | S |
| 9 | Ensayo de la demo cronometrado en producción | 8 | — | S |
| Después del 14 | Revancha en el cliente, mejoras en duelo encendidas, B1 dos resistencias, A2-A4, trivia, XP | — | — | O |

No hace falta Fable: no hay ninguna tarea de dificultad excepcional. El motor y el árbitro ya están hechos y probados.

---

## 5. Decisiones que necesito del usuario

1. **¿Diagnóstico encendido en Jugar solo para la demo** (`DIAGNOSTICO_CLIENTE = true`) o solo en Práctica? Recomiendo encendido solo si la QA (tarea 5) pasa el 13 a mediodía.
2. **¿Se redespliega el 13** (cliente y árbitro juntos) o se presenta v16 + local? Recomiendo redesplegar solo si pasa el supervisor final.
3. **Autorización de commit** en lotes hoy (regla: avisar antes de cualquier acción de git).
4. **¿Se deja la revancha en línea para después del 14?** Recomiendo que sí (el cliente no la tiene).
5. **Regenerar la clave secreta de Supabase** (pendiente tuyo) y decidir si el envío al API se enciende antes del 14 (recomiendo que no).
6. **Nombres de pantallas (A17):** pásalos y entran en la tarea 6.

---

## 6. Pruebas y comandos para el supervisor final

```
cd cliente; npx tsc --noEmit; npx vitest run          # 454+ pruebas, 0 fallos
cd spike;   npx tsc --noEmit; npx eslint .; npx vitest run   # 316 + 1 omitida
cd spike;   npm run validar:sorteos                   # sin y con Diagnóstico
cd spike;   npm run sim:duel
npm --prefix cliente run build   (VITE_TRANSPORT=local)  y  (VITE_TRANSPORT=photon VITE_PHOTON_APP_ID=ci-dummy)
git status --short    # comprobar que los nuevos importados están en el commit: ayuda, config, pestanas, pixeles, diagnostico, enviar, vigilar
```
Manual a 360×800 (local): intro → Jugar solo Fácil + Medio → 5 pods (un fusible fallado, cadena con la pieza muerta dibujada dañada, Diagnóstico en el pod 4/5, oferta de mejora) → podio → OTRA VEZ. Práctica sin fin hasta las 3 quemadas → fin → OTRA VEZ. Placa: seleccionar un cable y quitarlo con ✕. Logros. Duelo local con `serve` y luego con `CIRCUITSYNC_MEJORAS_DUELO=1 CIRCUITSYNC_DIAGNOSTICO=1`: oferta, elegir, medir a 1 s y marcar. Comprobar que con los flags apagados el duelo es igual que en v16. Tras desplegar: `version.json` y `"protocolo":2`; el journal dice «envío al API docente: apagado»; un duelo real con la medida de ~1 s.

No verificado por mí: nada en pantalla (no usé el navegador), ni lint, ni build, ni el duelo en línea.
