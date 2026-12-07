# Informe del supervisor (11-nov-2026)

Base: `git diff HEAD` (aca7bff) del árbol de trabajo. Capturas en `C:\Users\holaq\AppData\Local\Temp\claude\b8b9ce33a979b314\2c4da654-2a4d-4811-97d0-c0bccd5bfc47\scratchpad\supervisor\` (en adelante `sup\`). No se editó código ni se hizo git/despliegue.

## 0. Alcance y pruebas

- `git diff --stat`: 28 archivos, 272+/175−. **cliente/src** (20) y **cliente/test** (7). **spike/**: solo `spike/deploy/PUBLICAR.md` (+6 líneas, nota del despliegue v16 del árbitro); ningún agente dice haberlo tocado → **sin explicar** (parece de la sesión de despliegue, no de A/B/C). `spike/src` y `PROTOCOL_VERSION = 2` (spike/src/protocol.ts:104) **sin cambios**.
- Sin seguimiento (untracked): `propuestas/` (Agente C), `documentacion-comite/` (pretest), y otras carpetas previas (Musica/, cronograma/, capturas…), no atribuibles a esta ronda.
- Cliente: `npx tsc --noEmit` exit 0; `npx vitest run` → **31 archivos, 416/416 OK**. No hay script de lint en cliente/package.json.
- Spike: `tsc` exit 0; `eslint .` exit 0; `vitest run` → **23 archivos, 277 OK + 1 omitida**.
- Lo que viaja al cliente: `ZonaView` en el navegador solo tiene `zona,nombre,circuito,volts,opciones,reparada` y `Medida` trae `voltios,fraccion,tension,dial` (comprobado por JS en partida). **No viaja la solución** por estos cambios (contra bot el árbitro corre en el navegador desde antes; no es nuevo).

## 1. Agente A (cliente, 4 prototipos + revisión de bugs)

| Afirmación | Verificado | Evidencia | Problema (gravedad, escenario) |
|---|---|---|---|
| Intro de 5 viñetas solo con Chispa, sin «duelo 1 vs 1» ni VS; última = logo | Sí | intro.ts diff (`actual >= 4`, `i < 4`); `sup\01-intro-mosaico.jpg` (5 viñetas, la 5.ª es CIRCUITSYNC y espera toque) | — |
| perfil.ts bienvenida corta; inicio.ts «Contra un bot» | Sí | `sup\02-menu.png` («Bienvenido al taller.»), `sup\03-solitario.png` | Bajo: Chispa del menú aún dice «¡Tu primer pod te espera!» (texto que se quitó de la bienvenida) |
| Menos texto: textoGlobo solo reto, RETO, frases de multímetro y tutorial | Sí | progreso.ts:290, vista.ts:21-33, multimetro.ts:19-45 | — |
| Marcador TÚ (cian) vs BOT (magenta) en HUD | Sí | `sup\07-bot-hud.png` («TÚ 0/5», «BOT MEDIO 0/5»); net.ts `botDificultad`; colores.ts:77 | — |
| Cartel «NOMBRE reparó el pod N» | Sí | `sup\12-aviso-rival-2.png`; texto leído por JS: «BOT MEDIO reparó el pod 2» | — |
| main.ts sala y carrera/podio TÚ/RIVAL | Parcial | Código revisado (main.ts:126-138, carrera.ts:40, 208-214) | No visto en pantalla (no terminé una partida ni abrí sala en línea) |
| CHECK verde avanza solo a los 900 ms; sin SIGUIENTE | Sí | Registro de estado: verde a 67 ms, despacho a 962 ms sin segundo toque; en el tutorial básico igual | Medio (pedagógico): en los tutoriales «placa» y «turbina» el paso CHECK (con esquema paralelo y el texto «en paralelo al motor haría un corto») se ve **< 0,9 s** antes de pasar a ¡Listo! (medido: verde 59 ms → despacho 916 ms en «resistencia») |
| Sin doble despacho (CHECK durante la pausa) | Sí | 3 toques seguidos en CHECK: `net.despachar` llamado **1 vez**, despachados +1 | — |
| Temporizador `avance` cancelado al cerrar escena | Sí (código) | taller.ts:247-248 (`shutdown` → `avance.remove()`); `programarAvance` comprueba el número de pod | Bajo/dudoso: si el jugador toca otra pestaña dentro de los 900 ms, `avanzarPod` lo lleva a la primera zona sin reparar |
| Bugs previos: `full` suelta sala + prueba; reinicios podC/retiradas/zona/chispaHasta/sacudida; musica sin reintentos; tablero3 pointerupoutside; recompensas display; audio `!== "running"` | Sí (código + prueba nueva en net.test.ts «rechazo del árbitro…») | net.ts:78, taller.ts:232,240,297-298, musica.ts:52, tablero3.ts:96, recompensas.ts:39,101, audio.ts:110 | Bajo: musica.ts ya no reintenta nunca en la sesión tras un fallo de red transitorio (queda el bucle 8-bit) |

## 2. Agente B (correcciones de la reunión con el tutor)

| Afirmación | Verificado | Evidencia | Problema |
|---|---|---|---|
| Tras «Primeros pasos» desde JUGAR SOLO sigue a la partida (`despues`) | Sí | Alias nuevo «Superv1»: `net.despues` = function durante el básico; tras el despacho, partida contra bot (`botDificultad: "normal"`) y `despues` = null | — |
| `despues` se limpia en `salir()` | Sí | net.ts:209; `practicar` lo asigna después de `await salir()` | — |
| Mini-tutoriales siguen solos a los 6 s; básico 3 s; SALTAR | Sí (6 s medido; 3 s por código) | «resistencia»: despacho 916 ms → práctica nivel 1 a 7459 ms; taller.ts:1488-1492, 1122 | Medio (UX): a los 6 s se lanza la práctica sola; un alumno lento pierde los botones «Siguiente»/«Menú». Bajo: doble toque en «Seguir» puede lanzar dos `jugarSolo` concurrentes (no hay cerrojo; dudoso, no reproducido) |
| Aguja por `Medida.dial` con ANGULO_LUZ verde 0°, ámbar +45°, rojo −45°; `tintarAguja`; vuelve a voltaje sin `dial` | Sí | multimetro.ts:202-204; JS: rojo → `angle -45`, tinte `ff5a4a`, `TintModes.FILL`; `sup\zoom-18-validar-100-rojo.png` (rojo, arco izquierdo), `sup\zoom-17-…-ambar.png`, `sup\zoom-09-…-verde.png`; prueba nueva en multimetro.test.ts | Bajo/Medio (pedagógico, dudoso): el dial sigue rotulado «NADA … TODA»; 1000 Ω y 100 Ω en el mismo LED leen ambos 7 V, pero la aguja va a la derecha (ámbar) o a la izquierda, junto a «NADA» (rojo). Antes era poco −60 / demasiado +60: no es una «restauración» exacta, sino un mapeo nuevo |
| `dial` ya existía en spike antes de v15 | Sí | `dialDe` aparece en 20dbfa2 y 1a4d749, ambos ancestros de 40f50dd (v15) | — |
| El árbitro de producción v16 ya manda `dial` | No verificado | Solo PUBLICAR.md lo dice; no accedí a la VM | — |
| Bahía 56 px más corta (SUBE=56, SUBE_POD=44, PANEL_Y, HUMO_BAHIA) | Sí | taller.ts:52-53, sabotaje.ts:43; los hit-tests siguen bien: luz soltada en (313,474) cayó en la columna 1 B-C (`sup\14-…png`), drag/drop en LED, cabina, cadena, fusible y validaciones OK | Bajo: comentario viejo «(180, 380)» en taller.ts:1112. Bajo (ya pasaba antes): los botones SALTAR/OK de la guía tapan el aviso de sabotaje (`sup\13-…png`); la burbuja de Chispa tapa el cartel ¡AVERÍA! (`sup\20-tut-fusible.png`) y Chispa pisa la cola de la nave a 360×800 (`sup\15-360x800-placa.png`) |
| Leyenda en caja oscura | Sí | `sup\08-bot-panel-leyenda.png`: «ROJO: FALLA VERDE: LISTA CIAN: AQUÍ» se lee bien | — |
| Quitó los números 1/2 de tablero.ts sin código muerto | Sí | Sin `numeros` ni `.num` en cliente/src; tsc OK | **Medio**: placa.ts:252 y placa.test.ts:149-156 siguen diciendo «la luz 1/la luz 2», y en pantalla sale «FALTA COLOCAR: LA LUZ 2.» sin ningún número visible (`sup\14-…png`). B lo reconoció |
| No cambió la duración del multímetro | Sí | spike sin diff; arbiter.ts:16 `MEDIR_COMPETITIVO_MS = 3000`; contraBot.ts:89 lo usa; medida real `medirMs 3000` contra bot, 1000 en práctica | — |

## 3. Agente C (diseño, solo documentos)

| Afirmación | Verificado | Evidencia | Problema |
|---|---|---|---|
| No tocó cliente/ ni spike/ | Sí | Solo archivos sin seguimiento en propuestas/ | — |
| Prototipo jugable, 6 niveles/ejemplos con solución | Sí | Jugado por JS en http://127.0.0.1:5198: los 3 diagnósticos se resuelven y los 3 fusibles dan [mal, bien, mal]; `window.AUTOCHECK = "ok"`, consola sin errores | — |
| Cifras: 14,9 mA; 7,00/0 V; 0,31/6,69 V; 0,4/2 A; 0,75/3 A; 1,5/4 A | Sí (recalculado) | 7/470 = 14,89 mA; 7/220 = 31,8 mA → R1 7 V; 7/4920 = 1,423 mA → 0,313 y 6,687 V; 6/15 = 0,4; 9/12 = 0,75; 9/3 = 3; 12/8 = 1,5; 12/3 = 4 | Medio: los umbrales de brillo del prototipo (tenue < 8, bien ≤ 20, demasiado ≤ 40 mA) no son los del motor (`ledLabel`: poco < 10, correcto ≤ 20, demasiado ≤ 30, se quema > 30; spike/src/engine/circuit.ts:46-52). El nivel 2 (31,8 mA) dice «demasiado», pero el juego diría «se quema» |
| Pistas sin dar la respuesta | Parcial | — | Bajo: la pista del nivel 3 nombra la pieza («Mira también las bandas de R2…»), así que da la respuesta |
| Colores de fusible | — | Prototipo y propuesta §2.3/§4: verde ≤ 0,5 A, amarillo 1-2 A, naranja 3-5 A, rojo ≥ 10 A | Medio (pedagógico): es un código inventado que choca con el real del propio proyecto (cuchilla: amarillo 20 A, verde 30 A; colores.ts:32-35, REFERENCIAS §B.ii). Está como pregunta abierta 3, pero puede enseñar una asociación falsa |
| Spot-check de afirmaciones sobre el código | Sí (8/8) | `nombre: ZONAS[zona]` (generador.ts:125,135,155); `pestanasArte` (sprites.ts:32); «el kit no trae motor» (sprites.ts:54); texto del tutorial «0,7 A… 2,5 A»; `ZonaView.fija` «Consumo 0,9 A»/«Motor 1,8 A» (protocol.ts:29); REFERENCIAS §B.ii y §B.iv (serie, l.89); costes 1/1,25/1,5 → 3/3,75/4,5 s (arbiter.ts:16-22); `cadena` y `amps` existen | «Cabe en v2» es razonable (cambios aditivos), pero un árbitro viejo no conoce la familia: lo dice el propio documento. «Las pestañas solo abren zonas dañadas» y «arbiter.ts l.543» no los comprobé |
| Sin copia larga de las webs | Sí | Citas de menos de 15 palabras con fuente | — |
| Nota en PROPUESTA-MECANICA-4 y capturas .jpg | Sí | Línea 5 de esa propuesta; están los 2 .jpg | — |

## 4. Pretest / postest (documentacion-comite/validacion-aprendizaje/PRETEST-POSTEST.md)

Recalculadas todas las claves; el motor confirma `LED_VF = 2` y `R_INTERNA = 0,5` (circuit.ts:11-12).

| Ítem | Clave | Recalculo | Equivalencia | Observación |
|---|---|---|---|---|
| P1 / Post-1 | B / C | 9/1000 = 9 mA; 4,5/100 = 45 mA | Sí | Bajo: la justificación del distractor P1-C («ignoró el k de 1000 Ω») no aplica, porque el enunciado no usa «k» |
| P2 / Post-2 | D / A | Modelo del juego: el LED al revés no conduce | **No del todo** | **Medio**: con 9 V al revés se supera la tensión inversa típica de un LED (~5 V) y el LED puede dañarse, así que la clave D («ni se quema») es discutible en la realidad. Con 4,5 V (Post-2) sí vale. Hay que bajar P2 a ≤ 5 V o aclarar «en el juego» |
| P3 / Post-3 | B / D | 0,4 < 0,5 < 1,2; 1,5 < 2 < 4 | Sí | — |
| P4 / Post-4 | A / D | — | Sí | — |
| P5 / Post-5 | C / B | 1,7/100 = 17 mA; 2,5/220 = 11,4 mA | Sí, con la limitación que el propio documento reconoce | Bajo: la justificación de Post-5 D dice que 4,5/470 ≈ 9,6 mA «parece bien», pero queda fuera de 10-20 mA |
| P6 / Post-6 | D / B | 9·440/660 = 6 V; 15·200/300 = 10 V | Sí (misma razón 2:1) | — |

## 5. Contradicciones

- A y B tocaron los mismos archivos (taller.ts, tutorial.ts, net.ts, inicio.ts, multimetro.ts) sin choques de compilación ni de pruebas. El flujo combinado (verde → 900 ms → despacho → ¡Listo! → 3/6 s → seguir) funciona, pero con dos temporizadores seguidos el paso CHECK se ve menos de 1 s.
- No hay constantes duplicadas. ANGULO (−60/+60) se borró y quedó solo ANGULO_LUZ (+45/−45, con el signo invertido respecto al anterior).
- Informe vs. realidad: B habla de «dial anterior restaurado», pero el mapeo es nuevo (ver tabla 2). La ruta de C `REFERENCIAS-ELECTRONICA.md §B.ii` es correcta.
- `spike/deploy/PUBLICAR.md` está modificado y nadie lo explica.

## Veredicto por agente

- **Agente A:** Aprobado con reservas (el paso CHECK de los tutoriales se ve menos de 1 s).
- **Agente B:** Aprobado con reservas (quedan «luz 1/luz 2» sin números visibles; la práctica arranca sola a los 6 s; la aguja contradice la escala NADA/TODA).
- **Agente C:** Aprobado con reservas (umbrales del LED distintos de los del motor; código de colores de fusible inventado; la pista del nivel 3 revela la pieza).
- **Pretest/postest:** Aprobado con reservas (P2 a 9 V).

## Qué debe corregirse antes de mostrarlo al tutor (por gravedad)

1. **Medio**: placa.ts:252 «la luz 1/la luz 2» sin números en la placa (y su prueba) → nombrar por posición (izquierda/derecha) o devolver los números.
2. **Medio**: P2 del pretest con 9 V invertidos → usar ≤ 4,5 V o aclarar «en el modelo del juego».
3. **Medio**: el prototipo de C debe usar los umbrales del motor (10/20/30 mA) o decir que difieren; revisar el texto «LED demasiado brillante» del nivel 2 (en el juego sería «se quema»).
4. **Medio**: el paso CHECK de los tutoriales «placa» y «turbina» (con esquema y concepto) se ve menos de 0,9 s → retrasar el avance en el tutorial o mover el texto/esquema a ¡Listo!.
5. **Medio (UX)**: el salto automático a la práctica a los 6 s tras un mini-tutorial; valorar dejar que el jugador elija.
6. **Medio (pedagógico)**: colores de fusible por clase inventados (verde = 0,5 A frente al verde = 30 A real).
7. **Bajo**: la aguja por veredicto choca con los rótulos NADA/TODA del dial (aclarar o cambiar los rótulos); la pista del nivel 3 de C revela R2; justificaciones P1-C y Post-5-D; comentario taller.ts:1112; Chispa del menú; solapes que ya existían (guía sobre aviso de sabotaje, burbuja sobre ¡AVERÍA!).

## No pude verificar

- Que el árbitro de producción v16 mande `dial` (sin acceso a la VM).
- La sala en línea y la carrera/podio con TÚ/RIVAL (solo código).
- Una placa completa cableada hasta el verde, el divisor, la Placa EXP (placa3) ni las cadenas con repuesto; un pod de fusibles validado hasta el verde (solo la colocación y la pantalla).
- El temporizador de 3 s del básico medido aislado (el flujo básico→partida sí se comprobó).
- La aguja roja en modo Tensión con un LED que se quema (verifiqué el rojo en la validación con CHECK).
- La doble llamada a `jugarSolo` con doble toque en «Seguir» (dudoso, no reproducido).
