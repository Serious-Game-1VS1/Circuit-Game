# QA del duelo en local: 12/13-nov-2026

Rama `audio`. El cliente corría con `VITE_TRANSPORT=local` en http://localhost:5173 y el árbitro local en `ws://localhost:8787`. Usé el navegador integrado con dos pestañas (A = «QaAna», B = «QaBeto») a 360×800 y con hover antes de cada clic.

Configuraciones de árbitro probadas:

1. `CIRCUITSYNC_REVANCHA_S=60 CIRCUITSYNC_MEJORAS_DUELO=1 CIRCUITSYNC_DIAGNOSTICO=1 npm run serve -- --nivel 2 --limite-min 3` y luego `--limite-min 5` (duelo completo con revancha).
2. Los mismos interruptores con `--nivel 1 --limite-min 1` (revancha que solo acepta uno).
3. Sin interruptores con `--nivel 3 --limite-min 2` (comportamiento anterior).

Las capturas están en `C:\Users\holaq\AppData\Local\Temp\claude\b8b9ce33a979b314\2c4da654-2a4d-4811-97d0-c0bccd5bfc47\scratchpad\qa\`. En la tabla se citan por número de archivo.

> Nota de método: ambas pestañas comparten `localStorage` (mismo origen), así que XP, insignias y rango salen iguales en las dos. Es un artefacto de la prueba, no un bug. Algunos pods se resolvieron con `net.probar()` desde la consola para llegar antes a los pods 4 y 5. El arrastre, el CHECK, el MARCAR, el multímetro, las pestañas y los botones sí se probaron con toque real.

## Tabla de pruebas

| # | Caso | Resultado | Evidencia |
|---|------|-----------|-----------|
| 1.1 | La lista de salas muestra la sala (filtro FÁCIL→NORMAL), se entra desde la lista (A) y con código (B) | OK | qaT «VGVKX4 NORMAL 0/2», `01-sala-B` |
| 1.2 | Ambos «Listo», cuenta atrás 3-2-1 | OK | registro: `96s 3 / 97s 2 / 98s 1` |
| 1.3 | Sala con TÚ (cian) / RIVAL (magenta) invertidos en cada pestaña, sin «jugador 1/2» | OK | `01-sala-B` (TÚ: QaBeto / RIVAL: QaAna) |
| 1.4 | HUD en partida: «TÚ 0/5» cian y «<ALIAS RIVAL> 0/5» magenta en cada pestaña | OK | `02-hud-A`, `03-hud-B` |
| 2.1 | Poner pieza por arrastre y pulsar CHECK | OK | `02`→`05` |
| 2.2 | El CHECK verde avanza solo | OK, ~0,95 s (de clic a pod siguiente) | registro de estado: pod 1→2 en 965 ms |
| 2.3 | Marcador y cartel del rival («QAANA reparó el pod 1», «QAANA 1/5») | OK | registro de B, `04` |
| 2.4 | Fallo: aguja roja, «¡Un LED se quemó!», bloqueo «ESPERA 4…1» | OK | `04-quemado-B-textos` |
| 2.5 | La medición tarda ~1 s (Midiendo… → 2,5 V); con MULT ~0,5 s | OK (1 s / 514 ms) | registro + `08-multimetro-rapido-MULT` |
| 2.6 | Aguja verde/ámbar/roja correcta | OK | `05` (verde), `14` (ámbar), `04` (rojo) |
| 2.7 | Un solo texto visible | **FALLA (Bajo)** | `04`: globo de Chispa + cartel del rival + tarjeta explicativa + aviso a la vez |
| 3.1 | Diagnóstico en duelo (pod 5, ambos lo reciben) | OK | A: cabina «El LED se quema»; B: reactor «El LED brilla demasiado» |
| 3.2 | Medir tensión y continuidad, contador «Medidas N/3» | OK (con matiz: Bajo 6) | `13-diag-medidas` (0 V / 7 V / Pasa) |
| 3.3 | Marcar mal: espera sin quemar | OK (1 s con BONO; quemadas = 0) | `14-diag-marcar-mal` |
| 3.4 | Marcar bien: «Estaba en corto», zona reparada, salta a la zona siguiente | OK | `15-diag-marcar-bien` |
| 3.5 | El rival no ve la solución (no viaja ningún `muerta` en el estado del cliente) | OK | `leak:false` en ambas pestañas |
| 3.6 | «Pod gemelo» del rival | **Revisar** | A y B reciben pods distintos en todo el duelo (voltajes, circuitos y zona del Diagnóstico). Ver bug 5 |
| 3.7 | Consola sin errores durante el duelo | OK | `read_console_messages onlyErrors`: vacío (solo los errores de WS al reiniciar el servidor a propósito) |
| 4.1 | Oferta tras pod limpio, panel compacto con 2 opciones | OK | `05-oferta-mejora` |
| 4.2 | Elegir una mejora → etiqueta ESC / MULT en el HUD | OK | `06-etiqueta-ESC`, `08` (MULT) |
| 4.3 | La oferta no elegida caduca al despachar y la mejora elegida dura solo ese pod | OK | estado `mejoras` a false tras despachar; oferta nueva distinta |
| 4.4 | Sabotaje a los 2 pods limpios: aviso al que lo envía y al que lo recibe | OK | `07-sabotaje-recibido` (enfriamiento largo, «sin pista») |
| 4.5 | Inmunidad / tope de sabotajes | NO PROBADO | no dio tiempo a encadenar 4+ limpios |
| 4.6 | El panel de oferta tapa las pestañas de zona | **FALLA (Medio)** | `10-oferta-tapa-pestanas` |
| 5.1 | Podio con mensaje único en 2.ª persona (gana / pierde / empate / abandono) | OK | «Despachaste más pods…» / «Tu rival despachó más pods…» / «QaAna abandonó la partida.» |
| 5.2 | Rótulo del podio en empate | **FALLA (Medio)** | `16-podio-empate-PARTIDA-ANULADA`: `cartel_empate.png` dice «PARTIDA ANULADA» |
| 5.3 | Botón REVANCHA, franja TÚ/RIVAL con segundos, CANCELAR tras aceptar | OK | qaT «TÚ: SÍ · Esperando al rival… (23 s) · RIVAL: NO» |
| 5.4 | Ambos aceptan → 3-2-1 → partida nueva con estado a cero y pods nuevos | OK | d=0, limpios=0, mejoras=false, pod 1 distinto |
| 5.5 | Sin listeners duplicados tras la revancha | OK | 1 CHECK = 1 `test` + 1 `despachar` enviados; 1 solo cartel en el rival |
| 5.6 | Solo uno acepta → ventana agotada: A al menú con aviso, B con «VOLVER A JUGAR» | OK (aviso poco legible, Bajo 3) | `21-revancha-cerrada-aviso`, `20-perdiste-revancha-37s` |
| 5.7 | La ventana real de revancha es menor de 60 s | **FALLA (Medio)** | al llegar al podio quedan ~37–51 s (`20`): carrera y RECOMPENSAS consumen el resto |
| 5.8 | Salir a mitad (¿Salir? SÍ) → el rival gana por abandono | OK | `17-salir-confirmar`, `19-ganaste-abandono` |
| 5.9 | Cerrar la pestaña B y volver con el mismo alias y código antes de 5 min → reanuda el mismo pod | OK | `18-reconexion-B` (pod 1, 3,7 V, rival 1/5, reloj sigue) |
| 5.10 | Aviso visible de «rival sin conexión» en A mientras B está fuera | **FALLA (Bajo)** | el estado del rival es `sin-conexion`, pero en pantalla no aparece ningún texto |
| 5.11 | Lobby tras la revancha: la sala se reabre con el mismo código 0/2 | OK | qaT «FB6K5H FÁCIL 0/2», registro del servidor |
| 5.12 | Ninguno acepta revancha | NO PROBADO | (solo uno / ambos sí) |
| 6.1 | Árbitro sin interruptores: sin ofertas, sin franja de revancha, «VOLVER A JUGAR» sale al menú | OK | `23-sin-interruptores-volver`, `ofertaDuelo:null` |
| 6.2 | Sin interruptores no hay Diagnóstico | Parcial | en los 2 pods jugados no salió; no se llegó al pod 4 o 5 |
| 6.3 | Nivel 1 y nivel 3 en duelo (tramo) | OK | N1 fusible/cadena; N3 resistencias solo con bandas de color (`22`) |
| 7.1 | Jugar solo (bot): tutorial básico forzado la 1.ª vez, 5 pods con Diagnóstico en el pod 5, carrera, podio, OTRA VEZ | OK | registro: «Despachaste tus 5 pods primero», OTRA VEZ → pod 1 nuevo |
| 7.2 | Práctica sin fin: 3 vidas, Escudo salva una pieza, al perder las vidas «Práctica terminada», OTRA VEZ | OK | `26-practica-fin-otra-vez` |
| 7.3 | La guía «OMITIR GUÍA / ENTENDIDO» pausa el juego y se monta sobre otros paneles | **FALLA (Bajo)** | `24`, `25` (guía encima de «¡SE QUEMÓ!») |
| 7.4 | Texto de la guía que no corresponde a la zona | **FALLA (Bajo)** | `27`: en la zona Cadena Chispa dice «Aguanta lo normal, corta la falla» (fusible) |
| 8.1 | 360×800: CHECK/MARCAR, multímetro, gaveta, rótulos de fusible y regla NORMAL/FALLA alcanzables y legibles | OK | `09-fusible-regla`, `13` |
| 8.2 | 360×800: «BONO» y «ESC» solapados a la izquierda | **FALLA (Bajo)** | `11-BONO-ESC-solapados` |
| 8.3 | 360×800: pestañas de zona tapadas por la oferta | **FALLA (Medio)** | `10` (= 4.6) |
| 9.1 | Errores de consola | OK | solo `WebSocket … failed` al reiniciar el árbitro a propósito |
| 9.2 | Red: solo localhost (sin hosts externos) | OK | `performance` resources: `["localhost:5173"]` + WS a :8787 |
| 9.3 | Memoria / recursos | OK con matiz | 64–69 MB de heap; 250 recursos sin duplicados desde la última recarga. No pude medir 2 revanchas seguidas sin recargar (ver nota) |

## Bugs, por prioridad

### Medio

1. **El empate muestra «PARTIDA ANULADA».** El recurso `cliente/public/arte/ui/cartel_empate.png` lleva escrito «PARTIDA ANULADA». `carrera.ts:199` lo usa para `winner === null`. Pasa también sin interruptores.
   *Pasos:* duelo de 1–2 min; los dos despachan los mismos pods sin quemar; termina por tiempo. El podio dice «PARTIDA ANULADA» y debajo «Empate: mismos pods y mismos quemados.» (`16`).
   *Arreglo:* rehacer el PNG con «EMPATE». En la demo se ve muy mal si hay empate.

2. **La ventana de revancha se consume antes de que se vea el botón.** El árbitro abre los 60 s al terminar, pero el jugador pasa primero por la carrera final y la pantalla RECOMPENSAS (hay que pulsar CONTINUAR). Al ver el podio quedan unos 37–51 s.
   *Pasos:* terminar un duelo con `CIRCUITSYNC_REVANCHA_S=60`, esperar a la carrera, pulsar CONTINUAR: el contador muestra «¿Revancha? (37 s)» (`20`).
   *Sugerencia:* subir a 90 s para la demo o arrancar la cuenta cuando el cliente muestra el podio.

3. **El panel «ELIGE UNA MEJORA» tapa las pestañas de zona** en pods de 3–4 zonas (360×800). Hasta elegir no se puede cambiar de zona. En Jugar solo además se monta con la guía. En la oferta no hay botón «ahora no».
   *Pasos:* duelo con mejoras, pod 3 limpio, pod 4 de 4 zonas: el panel cubre la fila LED / DIAGNÓST. / DIODO / DIVISOR (`10`).

4. **Varios textos superpuestos a la vez** (el requisito pide un texto único). Ocurre tras un fallo justo cuando el rival repara: globo de Chispa + cartel «QAANA reparó el pod 2» + tarjeta «El LED necesita una resistencia…» + aviso inferior (`04`).

5. **Pods distintos para A y B (¿«justos» pero no gemelos?).** En el mismo pod A recibe 4,5 V y B 9 V. En el pod 5 el Diagnóstico de A está en cabina («se quema») y el de B en reactor con otra cadena («brilla demasiado»).
   Si el comité espera «el mismo pod para los dos», hay que confirmarlo con el diseño (memoria «pods aleatorios justos»). Si es intencional, no es un bug, pero conviene tener la explicación preparada para la defensa.

### Bajo

1. «BONO» y «ESC» se dibujan uno encima del otro en la columna izquierda del HUD (`11`).
2. A no ve ningún aviso de «rival sin conexión» cuando B cierra la pestaña: el estado `sin-conexion` no se pinta.
3. El aviso «La revancha se cerró» sale en rojo pequeño, encajado entre APRENDER/LOGROS y el globo de Chispa, y apenas se lee (`21`).
4. La guía (OMITIR GUÍA / ENTENDIDO) pausa la partida en Jugar solo y Práctica. Los toques que se hacen mientras está abierta se pierden; una medida quedó colgada en «Midiendo…» hasta omitir la guía. Además se monta sobre la tarjeta «¡SE QUEMÓ!» (`25`).
5. En la zona Cadena el texto de la guía o de Chispa no corresponde a la zona: «Aguanta lo normal, corta la falla» (fusible) y «Toca CONTINUIDAD, quita la pieza y mide» (en cadena no se quita nada) (`27`).
6. El contador de medidas tiene distinto sentido según la mecánica: en Cadena cuenta las usadas («Medidas: 0/3 → 3/3») y en Diagnóstico las restantes («MEDIDAS 3/3 → 0/3»).
7. La confirmación «¿Salir? SÍ / NO» desaparece sola en ~3 s. Un dedo lento puede pensar que SÍ no responde.
8. El podio por abandono dice «¡GANASTE!» pero «Qué repasar: No despachaste ningún pod…» y +0 XP: el mensaje se contradice.
9. Al perder las 3 vidas en Práctica, el mensaje dice «Práctica terminada: ¡buen trabajo!», que suena raro tras quemar todo.
10. El filtro de salas vuelve siempre a FÁCIL al abrir MULTIJUGADOR. Si la sala es de otro nivel, la lista dice «No hay salas libres».

## Notas

- Al reconectar se reanuda bien, pero el contador del pod vuelve a 0:00 y el pod no cambia. Es correcto.
- En la demo, la ruta de prueba del «VOLVER A JUGAR» (con revancha encendida) lleva al menú, no a la sala. Hay que volver a entrar con el código, que sigue abierto (0/2).
- Memoria: no hay duplicados de recursos y el heap se mantiene en 64–69 MB tras varias partidas. Los reinicios del árbitro me obligaron a recargar las pestañas, así que no hay una medida limpia de «2 revanchas seguidas sin recargar». Solo se hizo una revancha aceptada por ambos en la misma sesión, y sin crecimiento visible.
- Efecto secundario de las pruebas: el árbitro guardó los CSV de las partidas («CSV guardado») en su carpeta de datos, como en cualquier partida local.

## Veredicto

**Apto para la demo con Diagnóstico y revancha ENCENDIDOS**, con dos arreglos recomendados antes del 14-nov:

- Cambiar `cartel_empate.png` («PARTIDA ANULADA» → «EMPATE»).
- Subir `CIRCUITSYNC_REVANCHA_S` a ~90 para compensar carrera + recompensas.

Ninguna prueba encontró atascos, errores de consola ni listeners duplicados. Diagnóstico, mejoras, sabotaje, revancha (ambos / uno), abandono y reconexión funcionan.

Si no da tiempo a tocar nada: dejar encendidos Diagnóstico y revancha. Si en la demo pueden salir pods de 3–4 zonas a 360×800, conviene apagar `CIRCUITSYNC_MEJORAS_DUELO`, porque su panel tapa las pestañas de zona (bug Medio 3).

## Segunda pasada (13-nov)

Árbitro real: `CIRCUITSYNC_REVANCHA_S=60 CIRCUITSYNC_MEJORAS_DUELO=1 CIRCUITSYNC_DIAGNOSTICO=1 npm run serve -- --nivel 2 --limite-min 4`. Dos pestañas a 360×800. Revisa los arreglos que otro agente hizo en `cliente/src/{carrera,taller,inicio}.ts`.

Las capturas son las `p2-*` de la misma carpeta de capturas.

| Caso | Resultado | Evidencia |
|------|-----------|-----------|
| Empate: el podio dibuja «EMPATE» con fuente pixel (ya no sale el PNG «PARTIDA ANULADA») | OK | `p2-07-podio-EMPATE` (partida 0-0 tras la 1.ª revancha) |
| Panel «ELIGE UNA MEJORA» compacto, debajo de las pestañas, con «X» visible y entera a 360 px | OK | `p2-01-oferta-con-X` (X en x≈336 de 360, zona de toque 316–356) |
| La «X» cierra el panel sin elegir; la oferta sigue en la red y no vuelve a abrirse | OK | tras la X: `qaT('MEJORA')` vacío, `ofertaDuelo` sin tocar |
| Pod de 4 zonas con el panel abierto: las pestañas siguen visibles y tocables | OK | `p2-02`: toque en LUCES con el panel abierto → zona 1 |
| La tecla ESC cierra el panel | OK | `p2-03` |
| Cartel del rival a la vez que la tarjeta de quemado o el globo: no se solapan (mientras se ve el cartel se callan el globo, la tarjeta y el aviso) | OK | `p2-04` (tarjeta sola) → `p2-05` (cartel «QAANA reparó el pod 3» solo) |
| «BONO» y «ESC» sin solaparse | OK (forzado) | con escudo + bono a la vez: BONO en x≈8–68 y ESC centrado en x≈105 (marco 450). Lo forcé por JS porque no salieron juntos de forma natural |
| Aviso «Rival sin conexión» en el taller al cerrar la pestaña del rival; desaparece al reconectar | OK | `p2-06`; al volver B con el mismo alias y código se reanuda y el aviso se va |
| Placa de «La revancha se cerró» en el menú | **FALLA → corregido** | ver abajo; `p2-08` antes, `p2-09` después |
| Ninguno acepta la revancha | OK | a los 60 s los dos ven «VOLVER A JUGAR» en el podio (`revancha: null`) |
| Dos revanchas seguidas sin recargar | OK | partidas 1→2→3 en las mismas pestañas. Heap de A: 60 → 62 → 60 MB; objetos de la escena Taller: 43 / 43 / 43. Tras la 2.ª revancha, 1 CHECK = 1 `test` + 1 `despachar` y un solo cartel en el rival (sin listeners duplicados) |
| Consola | OK | sin errores nuevos. Solo quedan los «WebSocket failed» antiguos de los reinicios del árbitro |

### Corregido en esta pasada (`cliente/src/inicio.ts`)

1. **La placa de «La revancha se cerró» pisaba el globo de Chispa.** La placa ocupa y 564–590 y el globo empieza en 581: tapaba unos 9 px del marco y el borde de la primera línea (`p2-08`).
   *Arreglo:* en el menú principal, el globo se oculta mientras haya un aviso de red, sea de una o de más líneas (`p2-09`).
2. **La placa no seguía al texto.** Siempre se ponía en y 564, aunque el aviso cambia de altura al abrir un panel (414 / 340 / 380). Y al abrir otro panel, `abrir()` borraba el texto pero dejaba la placa visible, como una caja vacía.
   *Arreglo:* la placa se coloca en `aviso.y - 4`. En `abrir()` la placa se oculta si ya no hay texto, y al volver al menú el globo reaparece.

Comprobado en el navegador: placa visible y sin solape en el menú → APRENDER (la placa se va) → VOLVER (vuelve el globo). `tsc --noEmit` sin errores; `vitest run`: 35 archivos, 460 pruebas OK. No corrí `graphify update`.

### Sigue abierto

- **Medio 2 (ventana de revancha), sin cambios.** Al llegar al podio tras la carrera y RECOMPENSAS quedan unos 25–48 s de los 60. Recomendación: `CIRCUITSYNC_REVANCHA_S=90` para la demo.
- **Bajo 2, solo en parte.** «Rival sin conexión» ya se ve, pero va en la línea de avisos con la prioridad más baja: si en ese momento hay otro aviso (lectura del multímetro, fallo), no se muestra.
- El resto de bajos de la primera pasada no estaban en el alcance y no se volvieron a probar.

### Veredicto (segunda pasada)

Se mantiene: **apto para la demo con Diagnóstico, mejoras y revancha ENCENDIDOS**. Los arreglos de empate, panel de mejora (X/ESC, pestañas libres), cartel del rival, BONO/ESC y «Rival sin conexión» funcionan con el árbitro real. Ya no hace falta apagar `CIRCUITSYNC_MEJORAS_DUELO`. Lo único recomendado sigue siendo subir `CIRCUITSYNC_REVANCHA_S` a ~90.
