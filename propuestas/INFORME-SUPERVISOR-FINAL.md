# Informe del supervisor final (11-nov-2026)

Base: árbol de trabajo sobre `aca7bff` (rama `audio`), sin commit. No se editó código, no hubo git commit/push, despliegue ni `graphify update`.
Capturas: `C:\Users\holaq\AppData\Local\Temp\claude\b8b9ce33a979b314\2c4da654-2a4d-4811-97d0-c0bccd5bfc47\scratchpad\supervisor-final\` (en adelante `sf\`, numeradas 01-33 en orden de toma). Script del recorrido de tutoriales: `sf\tut-recorrido.ts`.

**Veredicto: LISTO CON RESERVAS** para commit y despliegue. No hay bloqueantes de código. Hay dos condiciones de higiene del commit (ver G): incluir los 5 archivos nuevos que el código importa y dejar fuera `spike/scripts-arena/partidas/`.

## A. Alcance

`git diff --stat`: 48 archivos, 807 líneas añadidas y 499 borradas. Archivos sin seguimiento que son del juego: `cliente/src/{ayuda,pestanas,pixeles}.ts`, sus 3 tests, `cliente/public/arte/herramientas/bateria_12v.png` (229 B), `spike/src/docente/enviar.ts` y `spike/test/enviar.test.ts`.

| Área | Archivos | ¿Explicado? |
|---|---|---|
| cliente/src | 28 modificados + 3 nuevos | Sí (puntos 1-9) |
| cliente/test | 15 modificados + 3 nuevos | Sí |
| cliente/scripts, atlas.json, bateria_12v.png | copiar-arte (regex 12v), atlas +20 | Sí (punto 7) |
| spike/src | arbiter.ts (solo la constante y su comentario), docente/retencion.ts (+purgarCola), serve.ts (+encolar/iniciarEnvio), docente/enviar.ts nuevo | Sí (punto 10) |
| spike tests y docs | medirCoste.test.ts, enviar.test.ts, README.md, deploy/PUBLICAR.md | Sí |
| `spike/scripts-arena/` (arena.ts, bot-ejemplo.ts, README, `partidas/` d1-d3, t1) | 34 archivos sin seguimiento | **No** está en la lista de cambios. `partidas/` guarda registros del servidor **con las soluciones** (lo dice su propio README) |
| `tutorial.test.ts` en la raíz (0 bytes), `validar-n3.log` (30-oct) | sueltos | No: es basura local |
| Musica/ (3,1 MB mp3), cliente/capturas-niveles-prod, capturas-qa-b, cronograma/, documentacion-comite/, diseno-taller/, exportacion-datos/, propuestas/, graphify-out/ | sin seguimiento | Documentos y capturas (punto 11), no son código |

Comprobaciones:
- No encontré `.env`, secretos, `public/_hoja.html` ni archivos `_tmp*`, y el repo no tiene scratchpad dentro. Busqué `sk-`, `eyJ` y `password=` en src y scripts-arena: 0 resultados.
- `cliente/public/arte/ui/fuente_titulo.{png,xml}` están presentes y sin cambios en git (fecha 11-nov 13:18). Vite los sirve con 200.
- `PROTOCOL_VERSION = 2` (spike/src/protocol.ts:104), y `protocol.ts` no tiene diff.
- **spike/ queda limitado a lo declarado.** La única excepción es `scripts-arena/`, que está sin seguimiento.

## B. Pruebas (ejecutadas por mí)

| Comando | Resultado |
|---|---|
| cliente `npx tsc --noEmit` | exit 0 |
| cliente `npx vitest run` | **439/439**, 34 archivos |
| spike `npx tsc --noEmit` / `npx eslint .` | exit 0 / exit 0 (el lint también incluye scripts-arena) |
| spike `npx vitest run` | **289 OK + 1 omitida**, 24 archivos (sin cuelgues) |
| `npm --prefix cliente run build` con VITE_TRANSPORT=local | OK, JS de **1 776 582 B** (gzip 477 kB) |
| ídem con `VITE_TRANSPORT=photon VITE_PHOTON_APP_ID=ci-dummy` | OK, JS de **1 776 555 B** |

El bundle creció unos 9 kB (+0,5 %) respecto a 1 767 541. Solo aparece el aviso de siempre de un chunk de más de 500 kB.

CI (.github/workflows/ci.yml): ejecuta los mismos comandos (`npm test`, el build local y el photon con ci-dummy, `npm run lint`) y **seguiría en verde siempre que el commit incluya** ayuda.ts, pestanas.ts, pixeles.ts, enviar.ts y sus tests, además de bateria_12v.png. Si falta alguno, tsc rompe.

## C. Seguridad y honestidad del árbitro y del protocolo

| Afirmación | Verificado | Evidencia | Problema |
|---|---|---|---|
| MEDIR_COMPETITIVO_MS pasa de 3000 a 2000 (×1 / ×1,25 / ×1,5, es decir 2,0 / 2,5 / 3,0 s); la práctica sigue en 1000 | Sí | diff de arbiter.ts:14-16; medirCoste.test.ts y medirCosteTransport.test.ts en verde | — |
| No viaja la solución al cliente por estos cambios | Sí | protocol.ts sin diff. En cliente/src, `semilla` solo aparece en contraBot/practica, donde el árbitro corre en el navegador desde antes (no es nuevo). `solucion` y `pieza_correcta` no aparecen en el código nuevo | — |
| enviar.ts: URL, token, modo y sal solo por entorno | Sí | `configEnvio(process.env)` | — |
| El token nunca aparece en logs ni en la cola | Sí | Solo va en la cabecera `Authorization`. Los logs registran id, estado y `err.cause.code`/`err.name` (nunca la URL ni el cuerpo); la cola guarda solo `payload`. Hay un test: «el token nunca aparece…» | — |
| Timeout y no bloquea el juego | Sí | `AbortSignal.timeout(5000)`. El envío es asíncrono con `setTimeout`/`setInterval` `.unref()`, de uno en uno. En serve.ts va dentro de `docente()`, que atrapa cualquier excepción | Bajo: con una cola grande y el API caído, el barrido tarda N×5 s, aunque en segundo plano |
| Escritura atómica | Sí | `escribirJsonAtomico` (almacen.ts:11-16: mkdir, tmp y rename) | — |
| Purga a 12 meses | Sí | `purgarVencidos` suma `purgarCola`; hay un test | — |
| Modo agregado por defecto y claves prohibidas | Sí | `modo` es «completo» solo si se pide expresamente. La lista blanca de campos quita semilla, `pieza_correcta`, alias y alumnoId en el modo agregado. El id es HMAC-SHA256 con sal. Hay un test de recorrido profundo | Bajo: en modo completo los intentos llevan `piezas` (lo que eligió el alumno), que es aceptable |
| Sin DOCENTE_API_URL no hace nada | Sí | `iniciarEnvio` solo escribe un log y sale (sin timers). `encolarPartida` sale antes de leer o crear la carpeta. `purgarCola` solo lee con try/catch y no crea carpetas | — |
| Id seguro como nombre de archivo | Sí | `/^[\w-]+$/` antes de `ruta(p.id)` | — |
| Contrato del API | Parcial | El propio archivo dice «endpoint y formato por confirmar» | Posterior: sin un API real no se probó de extremo a extremo (solo con fetch simulado en los tests) |

## D. Calidad del cliente

| Afirmación | Verificado | Evidencia | Problema |
|---|---|---|---|
| `avance` (AVANCE_MS 900 / AVANCE_TUT_MS 2500) se cancela al cerrar la escena | Sí | taller.ts:632 (`shutdown` hace `avance.remove()`); `programarAvance` comprueba el número de pod | — |
| Cuenta atrás de «seguir» cancelada | Sí | `timerSalirBasico` (setInterval) se limpia en shutdown (taller.ts:354) y en `cancelarCuenta`. El tick comprueba `sys.isActive()` y el id del tutorial | — |
| Ayuda de Chispa (window.setTimeout) | Sí | Se protege con `chispa.cont.active`, `tut?.activo` y la clave de zona antes de hablar (taller.ts:1380-1381). No queda referencia viva tras cerrar la escena | — |
| Sin doble despacho | Sí (código) | `avanzarPod` quita el `avance` y `despachar()` marca `despachando`. El toque en el verde llama a `avanzarPod` | — |
| Estado entre partidas | Sí | `rachaAyuda`, `senalAyuda` y los contadores se reinician en `create` (taller.ts:614); `despues` se limpia en `salir()` y en el `full` | — |
| El paso CHECK del tutorial puede retener el despacho para siempre | **No ocurre** | `sf\tut-recorrido.ts` con el motor real (13 mecánicas, «Primeros pasos» incluido; son 12 mini-tutoriales + básico, no 13+1). Todas terminan en CHECK y luego ¡Listo! (fin). Si el verde llega en el paso 1, el motor llega solo al CHECK en 4,3-13,2 s (básico 13,2 s) y al fin en ≤ 14,5 s. CHECK nunca queda bloqueado por `permite` | Bajo: un jugador rapidísimo ve «¡Reparado!» hasta unos 13 s antes del despacho en «Primeros pasos» |
| Hit-tests tras SUBE=56 | Parcial | En el navegador: LED (1000/470 Ω), fusible n2 (3/0,5/1 A), fusibles n3 (cuchilla, F2, T2) y placa motor + interruptor colocados con arrastre real (`sf\06`, `24`, `30-33`) | Cadena, divisor, Placa EXP y turbina con cables **no probados** con el ratón (solo pasan sus tests) |
| Texto a 360×800 | Parcial | El rótulo «NORMAL 0,7 A · FALLA 2,5 A» y «MOTOR 1,8 A · FALLA 2,3 A» caben, pero pegados al borde derecho y encima del cable azul (`sf\11`, `29`). El veredicto largo de la fila inferior cabe justo (`sf\13`) | Bajo |
| Error de consola `ContraBotTransport.delBot … 'lectura'` | Dudoso | Apareció en el historial de la pestaña, pero con módulos HMR viejos (`?t=` antiguos). Tras recargar, `jugarSolo` con facil/normal/dificil no da errores y `preferenciasSolo` valida la dificultad (perfil.ts:76) | No reproducible: artefacto de HMR |
| Error de consola «bitmapfont titulo» | Dudoso | Mismo historial viejo. Tras recargar, `cache.bitmapFont.exists('titulo') = true` | — |

## E. Verificación visual (navegador integrado, 360×800, transporte local)

| Afirmación | Verificado | Evidencia | Problema |
|---|---|---|---|
| Intro de 5 viñetas solo con Chispa, sin VS | Parcial | intro.ts:57-81; viñeta final «¡Vamos, mecánico!» y «Toca para empezar» (`sf\01`) | Las viñetas 1-4 no se capturaron (el contenido va en contenedores) |
| Menú | Sí | `sf\02` | — |
| «Primeros pasos» completo: ámbar, cambio, verde, multímetro y despacho; «Seguir 3» y luego la partida | Sí | `sf\05-09` y `sf\10` (HUD «TÚ 0/5», «BOT SUAVE 0/5»). Las guías «OMITIR GUÍA / ENTENDIDO» se ven | — |
| CHECK verde avanza solo | Sí | Por clic, pod 1 a pod 2 en < 2 s (`sf\18-19`). Por script, pods 2-5 en 931-949 ms | — |
| Ayuda por niveles en Jugar solo | Sí | 2.º fallo: «Pista: ese fusible corta sin falla.» (`sf\15`); 4.º: «Compara el consumo con el fusible.» con la flecha al circuito (`sf\17`) | — |
| Aguja por veredicto | Sí | Rojo a la izquierda con 3 A (`sf\13-14`), ámbar con 0,5 A y 1000 Ω (`sf\07`, `16`), verde en el centro (`sf\09`, `18`) | — |
| Pestañas con 2 zonas | Sí | «MOTOR» y «LUCES» con icono, sin números (`sf\21`) | Las 3 zonas y las letras A/B/C (zonas iguales) no se forzaron. El código está en pestanas.ts:16-34 y tiene test |
| Sprites: motor, batería 12 V, motor quemado, fusibles | Sí | `sf\23`, `29-30` | LED quemado no visto en pantalla |
| Tarjeta «¡Se quemó!» semitransparente sobre la bahía | Sí | `sf\13`, `30` | — |
| Aprender: mini-tutorial «Fusibles» n3, luego SIGUIENTE / PRÁCTICA (cuenta 6) / MENÚ, y la práctica arranca sola | Sí | `sf\28-33`; tras 7 s `practica: true`, nivel 3, `tut: null` | — |
| Carrera y podio con TÚ/RIVAL a 360×800 | Sí | «TÚ: SUPFIN» y «RIVAL: BOT» (`sf\25-26`); podio «1. TÚ: SUPFIN · 580», «2. RIVAL: BOT · 50» (`sf\27`) | **Medio (abierto)**: el podio sigue siendo redundante: «¡GANASTE!» + «Ganó SupFin. SupFin despachó sus 5 pods primero.» (tercera persona, podio.ts:11-15) |
| Cartel «Bot reparó el pod N» | No visto | Ocurrió mientras jugaba por script | Verificado por el supervisor anterior |
| Duelo en línea, Photon, sala real | No | Sin árbitro local (ws:8787 cerrado) | — |

## F. Contradicciones y pendientes (respecto al supervisor anterior y a los testers)

| Hallazgo previo | Estado | Clasificación |
|---|---|---|
| Paso CHECK del tutorial visible < 0,9 s | Resuelto: AVANCE_TUT_MS = 2500 y retención hasta el paso CHECK | — |
| placa.ts «la luz 1/la luz 2» | Resuelto (0 coincidencias en placa.ts) | — |
| Rótulos NADA/TODA frente a la aguja por veredicto | Resuelto en tensión (el punto 5 los oculta) | — |
| Práctica que arranca sola a los 6 s | Sigue igual, ahora con la cuenta visible y SALTAR | Se puede desplegar así |
| Pestañas «MOTOR 1/2», «LED 1/2 LED» | Resuelto (nombre por mecánica y letras) | — |
| Podio redundante en tercera persona | Abierto | Se puede desplegar así (cambiar el texto de podio.ts es trivial) |
| Rótulo de consumo pegado al borde y sobre el cable | Abierto (mejoró de tamaño) | Se puede desplegar así |
| Burbuja de Chispa sobre «¡AVERÍA!» (`sf\19`) | Abierto | Posterior |
| Fuente sin «=», quiz de colores/divisor sin esquema, progresión de XP (Tester 2) | Fuera del alcance de esta ronda | Posterior |
| Prototipo de C y pretest P2 a 9 V | Son documentos, no se revisaron de nuevo | Posterior (antes del comité) |
| `scripts-arena/partidas/` con soluciones, sin seguimiento | Nuevo | **Bloqueante solo si se añade al commit**: no hacer `git add -A` |

No encontré contradicciones entre los informes y el código, salvo dos: la lista de cambios no menciona scripts-arena, y el conteo es de «12 mini-tutoriales + Primeros pasos» (13 en total), no 13 + 1.

## G. Veredicto y plan

**LISTO CON RESERVAS.** Pruebas, builds, lint y CI en verde. Ni el protocolo ni la solución cambian. El envío docente está apagado por defecto y es seguro. Hay que añadir los archivos uno a uno (nunca `git add -A` ni `git add .`).

Plan de commits (taller.ts mezcla varios puntos y no se puede partir sin staging interactivo, así que el lote 3 agrupa la UI). Cada commit termina con la línea de coautoría que añade el coordinador:

1. **«Baja a 2 s el coste de medir en partidas competitivas»**: `spike/src/arbiter/arbiter.ts`, `spike/test/medirCoste.test.ts`, `cliente/src/contraBot.ts`, `cliente/test/medirCosteTransport.test.ts`.
2. **«Envía las partidas al API docente, apagado por defecto»**: `spike/src/docente/enviar.ts`, `spike/src/docente/retencion.ts`, `spike/src/serve.ts`, `spike/test/enviar.test.ts`, `spike/README.md`, `spike/deploy/PUBLICAR.md`.
3. **«Aclara la interfaz del taller: intro, HUD, pestañas, sprites, ayuda de Chispa y tutorial»**: el resto de `cliente/src/*` modificados más `cliente/src/{ayuda,pestanas,pixeles}.ts`, `cliente/test/*` modificados más `cliente/test/{ayuda,pestanas,pixeles}.test.ts`, `cliente/src/atlas.json`, `cliente/scripts/copiar-arte.mjs` y `cliente/public/arte/herramientas/bateria_12v.png`.
4. (Opcional, aparte) **«Agrega documentos del comité y propuestas»**: `cronograma/`, `documentacion-comite/`, `propuestas/`, `exportacion-datos/`, `diseno-taller/`.

No commitear: `tutorial.test.ts` (raíz, vacío), `validar-n3.log`, `spike/scripts-arena/partidas/` (conviene añadirlo a .gitignore), `Musica/`, `cliente/capturas-*` nuevas ni `graphify-out/cache`. El código de `scripts-arena` (arena.ts, bot-ejemplo.ts, README) solo debe entrar si el dueño lo confirma. Push a `audio`: el CI corre en push.

Orden de despliegue (cliente y árbitro juntos, sin ejecutar):
1. Esperar el CI verde en el último commit.
2. Árbitro: `git archive` del commit (con LF) y copia a la VM `arbitro-vm` por SSH en el puerto 443. Antes, respaldar el actual como `spike.bak-v17`. Luego `npm ci`, `tsc` y reinicio del servicio. Sin `DOCENTE_API_URL` el log debe decir «envío al API docente: apagado».
3. Cliente: build con `VITE_TRANSPORT=photon` y el App ID real, y publicación en Static Web Apps.
4. Humo: un duelo 1v1 real (medir ≈ 2 s), Jugar solo y un mini-tutorial.

Si hay que volver atrás, se restaura `spike.bak-v17` y el despliegue anterior de Static Web Apps.

## No pude verificar

El duelo en línea y Photon; las pestañas de 3 zonas y las letras A/B/C en pantalla; el arrastre en cadena, divisor, Placa EXP y turbina; el LED quemado en pantalla; las viñetas 1-4 de la intro en captura; el cartel del rival en esta sesión; el envío contra un API real; y que el árbitro v16 de producción ya mande `dial`.
