# Sección C. Backend: árbitro, protocolo (API de juego), motor y módulo docente

Estado verificado el 9-nov-2026 sobre la rama `audio`. Todo el backend vive en `spike/` (Node 22 + TypeScript). Las rutas entre paréntesis son relativas a `spike/`. Lo que no existe se marca «No implementado» o «Pendiente».

## C.1 El árbitro y el ciclo de vida de una sala

**Qué es.** El árbitro (`src/arbiter/arbiter.ts`, clase `Arbiter`) es un proceso Node que decide todo lo que ocurre en un duelo 1 contra 1: valida cada jugada, aplica las penalizaciones, cuenta los pods despachados y declara al ganador. Los clientes (navegador, Phaser) solo envían intenciones («probar esta pieza», «despachar») y reciben veredictos. Es **autoritativo** porque:

- la solución de cada pod y la semilla que lo genera solo existen en el servidor (C.4);
- los tiempos de enfriamiento, las quemadas, la racha y los sabotajes se calculan con el reloj del árbitro, nunca con el del cliente;
- ante dos despachos casi simultáneos gana el que llega primero al árbitro, que procesa en orden de llegada;
- el motor de circuitos que da el veredicto se ejecuta en el servidor (C.5).

La clase no conoce la red: recibe mensajes de un `peer` opaco y responde por un callback `send`. El reloj es inyectable (`now`) y el tiempo avanza con `tick()` (cada 100 ms en producción). Por eso las pruebas son deterministas y no usan temporizadores reales.

**Fases (`Phase`, `src/protocol.ts`).**

| Fase | Cuándo | Salida |
|---|---|---|
| `esperando` | Hay 0 o 1 jugador | `lobby` a todos |
| `listo` | Hay 2 jugadores, falta algún «Listo» | `lobby` |
| `cuenta` | Ambos pulsaron Listo (se recuerda un Listo previo a la llegada del rival) | `countdown` 3-2-1 (`COUNTDOWN_MS` = 3000 ms) |
| `jugando` | Terminó la cuenta | `start` (Snapshot) a cada jugador |
| `fin` | 5 pods despachados, tiempo agotado o abandono | `end` con `carrera` (podio) |
| `anulada` | Sala ociosa o ambos desconectados | `end` con `phase: "anulada"` |

**Estaciones y emparejamiento.** El primero en entrar es la estación A y el segundo la B. Dos jugadores no pueden usar el mismo alias (`alias en uso`); el alias sirve de identidad para reconectar. Un tercero recibe `full: sala completa`.

**Reconexión.** Durante `jugando`, si un jugador se cae, el árbitro conserva su asiento `RECONNECT_MS` = 300 000 ms (5 min). Si vuelve con el mismo alias recibe `welcome` y un `start` con el estado completo (pod actual, zonas ya reparadas, racha, sabotaje activo, coste de la próxima medida). Si ambos están ausentes 5 min, la partida se anula. Tras el `fin`, quien se reconecta recibe el mismo `end` mientras la sala siga abierta: `CIERRE_TRAS_FIN_MS` = 30 s en `src/serve.ts` (1 s si el fin fue por abandono). Antes de jugar, quien se va libera su asiento y la cuenta se cancela.

**Ociosidad.** Una sala en `esperando`/`listo` sin actividad (jugador nuevo, Listo o salida) caduca a los `SALA_OCIOSA_MS` = 120 s: se anula con motivo «sala inactiva», sin registrar partida, y se reabre. Sin esto, conexiones quietas bloquearían las salas.

**Límites de capacidad (`src/serve.ts`).** `MAX_SALAS` = 6 por defecto (variable de entorno). Cada sala Photon consume 3 CCU (árbitro + 2 jugadores) y el plan gratuito admite 20 CCU, de modo que 6 salas usan 18. El árbitro mantiene siempre una sala libre abierta **por nivel** (1, 2, mixto y 3); cuando una se llena abre otra con código nuevo, con pausas de reapertura de 2 s, 4 s… hasta 30 s tras fallos. El código de sala tiene 6 caracteres de un alfabeto sin 0/O/1/I/L (`src/transport/room.ts`). En Photon la sala se crea con `maxPlayers: 3`.

**Parámetros de la partida.**

| Constante | Valor | Fuente |
|---|---|---|
| `PODS_TO_WIN` | 5 pods | `arbiter.ts` |
| `MATCH_LIMIT_MS` | 12 min (supuesto pendiente de confirmar con el tutor; `--limite-min 1..30`, la demo usa 5) | `arbiter.ts`, `serve.ts` |
| `RECONNECT_MS` | 300 000 ms | `arbiter.ts` |
| `SALA_OCIOSA_MS` | 120 000 ms | `arbiter.ts` |
| `LIMITE_MSG_POR_S` | 30 mensajes por jugador por segundo | `arbiter.ts` |

**Fin y desempate.** Gana quien despacha 5 pods primero. Si se agota el tiempo: más pods despachados; luego menos piezas quemadas; si persiste, empate (`winner: null`). Quien manda `abandonar` en juego pierde. La carrera final del podio solo elige al azar un pod por jugador para la animación; **no decide al ganador**.

**Modos.** Competitivo 1v1 (el de las salas), práctica (un jugador, sin rival ni límite, no deja datos), Oleadas (práctica sin fin; termina con 3 piezas quemadas, `QUEMADAS_OLEADAS`) y demos (`--demo`, `--demo radar`).

## C.2 El protocolo como «API de tiempo real»

El juego no usa REST. El contrato entre cliente y árbitro es un conjunto de mensajes JSON con campo `t` (`src/protocol.ts`), transportados sobre Photon Realtime o un relé local (C.6). `PROTOCOL_VERSION = 2`; el árbitro la envía en `welcome.version`. Un árbitro anterior a la v2 no envía el campo.

**Política de compatibilidad.** Los cambios son **aditivos y opcionales** (campos nuevos que un cliente viejo ignora) y no suben la versión. La versión solo sube ante cambios incompatibles; el único incompatible documentado es el despacho explícito (`despachar`), que ya forma parte de la v2. Ejemplos aditivos: `detalle` en `reject`, `abandonar`, `fuera` en `medir`, `racha`/`bono`/`limpios`, `nivel` 3, `placa3`. Los despliegues recientes confirman que `PROTOCOL_VERSION` sigue en 2 (`deploy/PUBLICAR.md`).

### Cliente → árbitro (`ClientMsg`)

| Mensaje | Campos | Cuándo se envía | Validación en el servidor | Respuesta |
|---|---|---|---|---|
| `hello` | `alias` | Al entrar a la sala | `validAlias`: cadena de 1 a 12 caracteres tras `trim` | `welcome`; o `full` con `reason`: «alias de 1 a 12 caracteres», «alias en uso», «sala completa», «partida anulada», «tiempo de reconexión agotado» |
| `ready` | — | Botón Listo | Solo en `esperando`/`listo`; reenviarlo no mantiene viva la sala | `lobby`; con ambos listos, `countdown` |
| `test` | `seq`, `t0`, `zone`, `pieza` (o `ohms` en clientes viejos) | Botón Probar | Fase `jugando`; zona existente y no reparada; `pieza` en la gaveta de esa zona; enfriamiento y bloqueo por quemada; «sin cambios» si repite la misma pieza | `result`, o `reject` |
| `medir` | `seq`, `t0`, `zone`, `pieza`, `modo` (`continuidad`\|`tension`), `punto`, `fuera?` | Usar el multímetro | Pieza válida (o «ninguna» en continuidad con hueco); modo y punto válidos; continuidad con la pieza puesta se rechaza; multímetro libre (tolerancia 250 ms) | `medida`, o `reject` |
| `despachar` | `seq`, `t0` | Botón Despachar | Fase `jugando`; todas las zonas del pod reparadas | `despachado`, o `reject` |
| `abandonar` | — | El jugador se rinde | Solo cuenta en `jugando` y fuera de práctica; gana el rival | `end` a ambos |

`seq` y `t0` los elige el cliente y el árbitro los devuelve sin modificar para correlacionar y medir latencia. Un valor ausente se toma como 0.

### Árbitro → cliente (`ServerMsg`)

| Mensaje | Campos principales | Cuándo se envía |
|---|---|---|
| `welcome` | `station`, `alias`, `version?` | Al aceptar un `hello` (también al reconectar) |
| `full` | `reason` | Rechazo de entrada (ver `hello`) |
| `lobby` | `phase`, `players[{station, alias, ready}]` | Cambia la sala antes de jugar |
| `countdown` | `n` (3, 2, 1) | Durante la cuenta |
| `start` (Snapshot) | `restanteMs`, `despachados`, `total`, `nivel`, `demo`, `pod` (PodView), `rival`, `racha`, `limpios`, `sabotaje?`, `medirBase?`, `proxMedir?`, `practica?`, `oleadas?` | Inicio de partida y reconexión |
| `result` | `seq`, `t0`, `zona`, `veredicto`, `waitMs`, `despachados`, `pod`, `racha`, `bono?`, `limpios?`, `escudo?`, `hayMas?` | Respuesta a `test` |
| `medida` | `zona`, `modo`, `punto`, `medirMs`, `proxMs?`, `pasa?`, `tension?`, `fraccion?`, `voltios?`, `ohmios?`, `dial?` | Respuesta a `medir` |
| `despachado` | `despachados`, `pod` siguiente, `limpios?`, `enviado?` | Despacho aceptado |
| `reject` | `seq`, `t0`, `reason`, `waitMs`, `detalle?` | Cualquier jugada rechazada |
| `rival` | `alias`, `despachados`, `estado` (`reparando`\|`penalizado`\|`sin-conexion`) | Cambia el progreso del rival; solo se envía si cambió |
| `sabotaje` | `tipo` (`humo`\|`enfriamiento`\|`sin-pista`), `ms`, `de` | Al recibir un sabotaje |
| `end` | `phase` (`fin`\|`anulada`), `winner`, `reason`, `score`, `carrera?` | Final de la partida |

Veredictos (`Verdict`): `poco`, `correcto`, `demasiado`, `se quema`, `corto` y `mal` (nivel 3 placa: «mal conectado», penaliza como «poco» sin decir qué conexión falla).

### Rechazos (`reject`)

`reason` es el texto estable (compatibilidad); `detalle` es una frase en español para el estudiante, aditiva y opcional (`test/detalle-rechazo.test.ts`).

| `reason` | Causa | `waitMs` |
|---|---|---|
| `la partida no está en juego` | Mensaje fuera de la fase `jugando` | 0 |
| `zona no válida` | Zona inexistente o ya reparada | 0 |
| `pieza no válida` | Falta la pieza o no está en la gaveta | 0 |
| `sin-cambios` / `enfriamiento` / `quemada` | Penalización vigente (C.3) | Tiempo restante |
| `medida no válida` | Pieza, modo o punto inválido | 0 |
| «Quita la pieza para medir continuidad.» | Continuidad con la pieza puesta (sin coste) | 0 |
| `el multímetro sigue midiendo` | Otra medida antes de terminar la anterior | 0 |
| `faltan zonas por reparar` | `despachar` con zonas pendientes | 0 |

**Límites de tasa y validación de entrada.** Todo dato de red se trata como no confiable (`raw as Record|null`). Cada jugador puede enviar `LIMITE_MSG_POR_S` = 30 mensajes por ventana de 1 s; el exceso se **ignora sin responder**. El alias se limita a 12 caracteres (no se filtran caracteres). Los movimientos se validan contra las opciones de la gaveta de esa zona y contra el estado (fase, zona reparada, enfriamiento). `medir` valida pieza, modo y punto; un punto hostil que haga lanzar al motor se captura (`try/catch`) y se responde como «medida no válida». Los eventos JSON mal formados se descartan en el transporte.

## C.3 Reglas de juego implementadas en el servidor

| Regla | Valor | Fuente |
|---|---|---|
| Enfriamiento por zona tras fallos consecutivos | 2 s, 4 s, 8 s (el 3.º y siguientes quedan en 8 s) | `COOLDOWNS_MS` (`penalties.ts`) |
| Bloqueo por pieza quemada o cortocircuito | 4 s en todo el pod | `BURN_BLOCK_MS` |
| Tarjeta de pieza quemada visible | 3 s (solo visual) | `BURN_CARD_MS` |
| Racha para ganar el bono | 3 despachos seguidos sin fallar | `RACHA_BONO` |
| Efecto del bono | El siguiente fallo espera la mitad (8→4, 4→2, 2→1; mínimo 1 s); se gasta o se pierde al fallar; una quemada lo borra | `registerFailure`/`registerBurn` |
| Sabotaje «enfriamiento largo» | +2 s al siguiente fallo; resultado acotado a 1–10 s | `LARGO_EXTRA_MS` |
| Cambiar la pieza antes de repetir | Repetir la misma pieza se rechaza (`sin-cambios`) | `canTest` |
| Coste de medir (multímetro) | 1 s en todos los modos (práctica, oleadas, tutorial, 1v1 y bot) | `MEDIR_MS`, `MEDIR_COMPETITIVO_MS` |
| Escala de medir por zona | Neutra 1 / 1 / 1 (mecanismo `proxMs`/`medirBase` inactivo, solo se activaría con `medirMs` > 1 s fuera de práctica) | `ESCALA_COSTE_MEDIR` |
| Medir no penaliza | No cuenta como intento ni entra al CSV | `measure` |
| Sabotajes | Al 3.er pod limpio seguido (`SABOTAJE_LIMPIOS`) se aplica uno al rival: `humo` 6 s, `enfriamiento` 8 s, `sin-pista` 8 s | `SABOTAJE_MS` |
| Justicia del sabotaje | Máx. 1 por pod y 3 por partida recibidos (`SABOTAJE_MAX_PARTIDA`); inmunidad de 20 s (`SABOTAJE_INMUNE_MS`); nada si el rival va 2 o más pods por detrás o está penalizado; el tipo sale de la semilla del árbitro | `sabotear()` |
| Pods por partida / límite / reconexión | 5 pods / 12 min / 5 min | C.1 |

Un mensaje «quemada» ocurre cuando el veredicto es `se quema` o `corto`; el contador de quemadas alimenta el desempate y la sección «qué repasar» del podio. La mejora «Escudo» de práctica absorbe una quemada. Ningún mensaje cliente→árbitro puede disparar un sabotaje: solo el árbitro los concede.

## C.4 Anti-trampa y seguridad

**Qué nunca viaja al cliente.** La solución de cada zona (`ZonaPod.solucion`) y la semilla del árbitro (`Arbiter.semilla`). Con ambas, o con la semilla y el generador, se reconstruirían las soluciones. El cliente manda su elección y recibe solo el veredicto.

**`podView` copia campo a campo** (`arbiter.ts`). En lugar de reenviar el objeto del pod, desestructura únicamente `zona, nombre, circuito, volts, opciones, r1, cadena, consumo, arranque, plantilla` y construye una `ZonaView` nueva (copiando también los arreglos). Un campo nuevo añadido a `ZonaPod` **no** sale al cliente salvo que alguien lo agregue a mano. Tampoco viajan las trampas ni el montaje de referencia de la placa experta.

**Qué revela `medir`/`detalle`.**
- `medir` entrega solo lo que mostraría un multímetro real: continuidad (pasa o no), tensión (tramo `nada|parte|toda`, fracción de la batería en décimas, voltios con 2 decimales), ohmios de una resistencia y el `dial` (poco/correcto/demasiado) **de la pieza puesta**. No revela la corriente, ni cuál de las otras piezas es correcta. El dial equivale a lo que daría Probar, pero sin coste y sin identificar la solución. Medir tiene coste en tiempo para que no se resuelva midiendo todo gratis.
- `detalle` solo se compone con datos que el propio cliente envió (p. ej. «Esa pieza no está en la gaveta de esta zona»). El rechazo por continuidad con pieza puesta no depende del estado del circuito, así que no filtra información.

**Validación en servidor.** Fase, existencia y estado de la zona, pieza contra la gaveta, enfriamiento, multímetro ocupado, límite de 30 mensajes/s (C.2). El cliente puede mostrar contadores, pero la sanción real y el ganador son del árbitro.

**Ataques considerados y estado** (fuente: `SEGURIDAD-AUDITORIA.md`, auditoría del 30-oct-2026, y lectura del código el 9-nov).

| Ataque / riesgo | Mitigación o estado |
|---|---|
| Leer la solución o la semilla desde el cliente | No viajan (arriba). |
| Un rival se hace pasar por el árbitro con eventos falsos (S-03) | `eventoAceptable` en `photon.ts`: un cliente solo acepta eventos del anfitrión (el `actorNr` lo pone Photon, no el remitente). Solo habría engañado la pantalla del oponente, nunca el resultado real. |
| Inundar al árbitro con mensajes (S-10) | Límite de 30 mensajes/s por jugador (añadido después de la auditoría). **Riesgo residual:** `hello` se procesa antes del límite y no tiene tope propio; un participante podría enviar `hello` inválidos a alta frecuencia (cada uno cuesta microsegundos y la sala tiene máximo 3 participantes). Pendiente de endurecer. |
| Alias malicioso | Solo se valida el largo (1–12 tras `trim`); **no se sanea** el contenido. El cliente pinta con texto de Phaser (sin `innerHTML`, auditado), el CSV no lleva alias y se escapa con `csvField`; el alias sí se guarda en `partidas/*.json` y `vivo/*.json`. El futuro panel docente deberá escapar al mostrarlo. |
| `rutaCsv(id)` sin validar el id | `leerPartida(id)` valida `^[\w-]+$`, pero `rutaCsv(id)` (`docente/almacen.ts`) no. Hoy no hay quien la llame con entrada externa (no hay API HTTP); la API futura **debe** validar el id antes de usarla. |
| Datos sensibles en archivos docentes | El CSV de la partida incluye `pieza_correcta` y el JSON incluye `semilla`. Es intencional (análisis docente) pero son datos que **no deben salir al estudiante**: viven en `spike/data/docente/` y `bench-out/` del servidor, ignorados por git, y `scripts-arena/README.md` advierte no abrir `partidas/` durante una partida. El log del árbitro ya no imprime alias ni semilla (S-11b). |
| Saturar la capacidad de Photon (S-04) | Riesgo aceptado: el App ID de Photon es público (límite de la arquitectura) y 20 CCU bastan para impedir salas nuevas. Un tercero que ocupe un asiento no ve soluciones ni cambia resultados. |
| Privacidad (S-02, S-11) | Aviso de privacidad pendiente en la auditoría; retención de 12 meses implementada (C.8). |
| Socket fuera de 443 | `Only443` en `photon.ts` impide cualquier socket distinto de WSS:443 (requisito de red de la UDLA). |
| VM del árbitro | Cortafuegos, fail2ban, SSH endurecido y servicio con puntaje 1,3 OK (S-05 a S-08 resueltos). `npm audit --omit=dev`: 0 vulnerabilidades; las de desarrollo están solo en la cadena de `vitest@2`. |

## C.5 El motor de simulación de circuitos

El motor (`src/engine/`) es una biblioteca pura, sin red ni gráficos, compartida por el árbitro y el cliente.

**Qué modela (`circuit.ts`).** Análisis nodal modificado en corriente continua. Cada fuente real se estampa como equivalente de Norton, de modo que la matriz solo tiene incógnitas de nodo y no se vuelve singular con cables en paralelo.

| Elemento | Modelo |
|---|---|
| Batería | Fuente con resistencia interna de 0,5 Ω (`R_INTERNA`); tensiones 3,7, 4,5, 9, 15 (sorteo) y 18 V (nivel 3) |
| Resistencia | 100, 220, 470, 1000 Ω (nivel 3 amplía el catálogo a 100–2200 Ω) |
| LED | Caída fija de 2 V; veredicto por corriente: <10 mA poco, 10–20 mA correcto, 20–30 mA demasiado, >30 mA se quema (20 mA nominal) |
| Diodo | Caída de 0,7 V, sin veredicto propio |
| Focos y motor | 90 Ω (9 V/0,1 A) y 45 Ω |
| Fusible | Cable hasta su corriente nominal (`maxA`); si la supera se abre |
| Calefactor | 12,4 Ω normal, 3,1 Ω en falla; máximo 1,5 A |
| Cadena (nivel 2) | Piezas en serie desde el +; una está «muerta por dentro» y hay que sustituirla desde la gaveta |
| Divisor (nivel 2) | R1 fija + R2 elegida; zonas de tensión 4 V (poco), 5 V (correcto), 5,5 V (quema) |
| Placa de pruebas (nivel 3, `placa3.ts`) | Rejilla por nodos (4 filas, 10 columnas, mitades y rieles) con piezas, cables y polaridad; el montaje se evalúa contra un objetivo estructurado |
| Cortocircuito | Se detecta y se devuelve solo el veredicto `corto`, sin cifras |

Una fuga mínima a tierra evita matrices singulares y el voltímetro simulado tiene 10 MΩ. `medir.ts` calcula lo que mostraría el multímetro (continuidad, tensión, ohmios, `dial`) con criterio físico por familia; `pods.ts` monta cada familia y devuelve el veredicto (`evaluar`).

**Generación determinista por semilla (`generador.ts`).** El PRNG es `mulberry32` (32 bits, misma secuencia en Node y navegador). La misma terna (semilla, nivel, demo) regenera los mismos 5 pods. La partida se construye con una única semilla del árbitro (aleatoria por defecto o fijada con `--semilla`).

**Garantías de justicia.**
- Ambos jugadores reciben **la misma estructura**: igual número de zonas por pod y el mismo presupuesto de dificultad (`presupuesto`: 1 punto por zona de resistencia, LED invertido o circuito abierto; 2 por cableado, fusible, divisor, etc., según `familias.json`). Los pods del segundo jugador (`podsRival`) conservan zonas y presupuesto pero cambian valores y a veces la mecánica de los pods 4–5.
- Presupuesto acotado: ≤2 en los pods 1–3 (una zona) y ≤7 en los pods 4–5 (1–4 zonas).
- Cada zona se valida con el motor al generarse: solución **única** con margen de ±5 % en la batería. `validarPartida` repite la comprobación completa (5 pods, familias permitidas, presupuesto, cobertura).
- Perfil «mixto» (el del duelo por defecto): pods 1–3 de nivel 1 y pods 4–5 de nivel 2.
- Cobertura obligatoria por nivel (de `familias.json`): nivel 1: luces e interruptor; nivel 2: luces, fusible y cadena; nivel 3: led, cabina, fusible3 y placa3.
- Se corrigió un sesgo detectado: el 1000 Ω nunca era la resistencia correcta; ahora las cuatro se reparten ~25 % cada una.

**Niveles y familias.**

| Nivel | Familias de falla |
|---|---|
| 1 | led, cabina (2 LED en paralelo), cadena, fusible; con cables: luces, interruptor |
| 2 | led, cadena, combinar (una/serie/paralelo de dos 220 Ω), luces, interruptor, protegido (R + diodo), fusible, divisor; (invertido y abierto siguen en el motor) |
| 3 «Experto» | led y cabina con bandas de color, fusible3 (forma y tipo F/T: 5x20, 6x32, cuchilla), protegido, placa3 (7 plantillas de problema con trampas) |

## C.6 Transporte

Interfaz común `Transport` (`src/transport/transport.ts`): `create/join`, `send`, `onMessage`, `onLeave`, `publicar`, `listar`.

- **Photon Realtime** (`photon.ts`): SDK oficial `photon-realtime` 4.4.0 sobre WSS:443, región `us` por defecto. Cada participante usa 1 CCU; quien crea la sala es su MasterClient, es decir, el árbitro. Los mensajes viajan como JSON en un evento propio. La sala es visible en el lobby solo con nivel, número de jugadores y estado; nunca con solución ni alias. La sala permanece **abierta** mientras dura la partida porque Photon rechaza `joinRoom` en una sala cerrada y nadie podría reconectarse; quien tenga el código y ocupe un hueco libre recibe «sala completa».
- **`eventoAceptable(yo, anfitrion, de)`**: el árbitro acepta eventos de cualquiera, pero un cliente solo acepta los del anfitrión de la sala. El `actorNr` lo asigna Photon y no puede falsificarse desde el contenido del mensaje.
- **Relé local** (`local.ts`, `ws-client.ts`): servidor WebSocket en `ws://localhost:8787` que imita salas por código, ids por participante y aviso de salida. No contiene lógica de juego. Se usa en desarrollo y en las pruebas.
- **Salas por código y por nivel**: el jugador entra con un código de 6 caracteres o elige una sala del lobby (nivel, jugadores, estado). El árbitro abre una sala libre por nivel.

## C.7 Bot, simulación y medición de latencia

**Bot (`src/sim/bot.ts`).** Jugador simulado que habla el protocolo real sobre cualquier `Transport`. Razona como un estudiante perfecto: solo usa lo que el árbitro le mostró y deduce la respuesta probando con el motor (nunca lee la solución). Lo usan el banco de latencia, las simulaciones de duelo y las pruebas. Con `adivina = true` prueba a ciegas, pues el banco solo necesita los tiempos de ida y vuelta.

**Duelo simulado (`sim/duel.ts`).** Comprueba de extremo a extremo árbitro + dos bots: despacho sin reparar rechazado, un fallo, reconexión de un jugador con su alias, tercer jugador rechazado, cinco despachos y CSV. Se ejecuta con `npm run sim:duel`.

**Herramientas de latencia (`src/bench/`, `scripts-arena/`).**

| Herramienta | Qué mide |
|---|---|
| `bench/session.ts` | Duelos reales árbitro + 2 bots; mide el RTT «Probar → resultado» (decisión del árbitro) y el reflejo «despacho → rival» con un mismo reloj |
| `npm run bench:photon4` | 4 duelos simultáneos (12 CCU) contra Photon Cloud desde tu equipo; ≥300 muestras por indicador |
| `npm run bench:remoto` | Trayecto real con el árbitro en otro lugar (jugador → Photon → árbitro remoto → Photon → jugador) |
| `scripts-arena/arena.ts` | Duelos 1v1 por línea de comandos con el árbitro y el relé reales, sin navegador; se usó para validar niveles y partidas (informe de pruebas, no de latencia) |

**Resultados conocidos.** El requisito formal RNF-02 es p95 ≤ 150 ms para «Probar → resultado» y ≤ 250 ms para «despacho → rival».

| Escenario (23-oct-2026) | Probar → resultado, p95 | Despacho → rival, p95 | Cumple |
|---|---|---|---|
| Árbitro en el PC del desarrollador, región `us`, red de casa | ≈ 197–200 ms | ≈ 198–199 ms | Probar NO, despacho sí |
| Ídem, región `sa` (São Paulo) | ≈ 356 ms | ≈ 356 ms | NO / NO |
| Ídem, región `eu` | ≈ 371 ms | ≈ 371 ms | NO / NO |
| Árbitro en Virginia (Codespace, US East), jugadores en red de casa | mediana de p95 ≈ 105 ms (29 muestras) | ≈ 102 ms (14 muestras) | **Sí / sí** |

El árbitro de producción se aloja en una VM de Azure también en Virginia (`deploy/PUBLICAR.md`). **Limitaciones que deben declararse al comité:** la medición con árbitro en Virginia fue en una sola red (casa, no la UDLA), con un solo duelo y pocas muestras por corrida (el p95 coincide con el máximo; es un indicio, no una cifra estadística) y con bots locales. **Medición desde la red de la UDLA y con 4 duelos y ≥300 muestras: Pendiente.** No hay, en lo revisado, una medición contra la VM de Azure ya desplegada; las cifras de ~100 ms corresponden al Codespace anterior.

## C.8 Módulo docente actual

**Qué guarda el árbitro** (`src/docente/`, escrito desde `serve.ts`). Directorio `DOCENTE_DATA` o, por defecto, `spike/data/docente/` (ignorado por git):

| Archivo | Contenido | Cuándo se escribe |
|---|---|---|
| `partidas/<id>.json` | `Partida`: id (`AAAAMMDDTHHMMSS-<sala>`), sala, nivel, **semilla**, demo, inicio/fin (ISO UTC), fase, ganador, motivo, jugadores (estación, alias, despachados, quemadas, `repasar[]`, `podMs[]`) | Al llegar a `fin` o `anulada` |
| `partidas/<id>.csv` | Copia exacta del CSV del árbitro | Ídem |
| `vivo/<sala>.json` | `EstadoVivo`: fase, `restanteMs`, jugadores (alias, despachados, estado), `actualizado` | En cada cambio de fase y cada 5 s jugando; se borra al cerrar la sala |
| `sesiones.json` | `Sesion[]` (lo debería escribir la API docente) | **No lo escribe nadie hoy** |
| `alumnos.json` | Lista de alumnos (id opaco, nombre, alias) | Lo mantendría el panel; solo hay lectura (`buscarAlumno`) |
| `bench-out/intentos-<sala>-nivel<N>-semilla<S>.csv` | CSV por partida (la semilla en el nombre permite reproducir) | Al terminar la partida |

La práctica no escribe nada. Si el disco falla, el árbitro avisa en consola y el juego continúa (`docente(...)` en `serve.ts`).

**Escritura atómica.** `escribirAtomico` escribe en `<destino>.<pid>.tmp` y hace `rename`; el lector ve el archivo anterior o el nuevo, nunca uno a medias. `leerJson` devuelve un valor por defecto si el archivo falta o está dañado. Un `vivo` con más de ~15 s sin actualizar se considera viejo.

**Retención y purgas (`retencion.ts`).** `RETENCION_MESES` = 12 por defecto (variable de entorno para pruebas). Al arrancar y cada 24 h, `purgarVencidos` borra partidas (json + csv) y sesiones de más de 12 meses; `purgarBench` borra `intentos-*.csv` por fecha de modificación; solo toca esos archivos, nunca `alumnos.json`. Un JSON ilegible o sin fecha se conserva. `eliminarDatosDeAlumno(dir, id)` implementa el derecho de supresión: borra las partidas en las que jugó ese `alumnoId` (el rival también pierde ese registro, pues el CSV no separa por persona). Registra solo el número de registros eliminados.

**CSV de intentos** (`CSV_HEADER` y `toCsv()` en `arbiter.ts`). UTF-8 con BOM, separador `;`, `CRLF`. Columnas reales:

`jugador;intento;zona;piezas;resultado;tiempo_ms;quemada;pod;tiempo_pod_ms;nivel;zona_nombre;pieza_correcta`

`jugador` es la estación (A/B), sin alias. `resultado` es `ok`, `fallo` o `despacho`. Cada despacho añade una fila `despacho` con `tiempo_ms` (desde el inicio) y `tiempo_pod_ms`; `intento`, `zona` y `piezas` quedan vacíos. `pieza_correcta` es la solución según el motor y solo existe en el servidor. Los campos se escapan con `csvField`.

**Analítica (`analitica.ts`).** `fallosPorZona` suma, por zona y circuito, los fallos y quemadas de `repasar[]` y cuántos jugadores fallaron al menos una vez; ignora las partidas demo.

**Qué NO existe aún.**
- **No implementado:** servidor HTTP/Express docente. `package.json` solo depende de `photon-realtime` y `ws`, y `serve.ts` abre únicamente el relé y el árbitro. No hay login, tokens, CRUD de sesiones ni de alumnos, ni panel web docente.
- **No implementado:** el árbitro no lee `sesiones.json`, de modo que una sesión creada por un docente no abre una sala con su código y nivel.
- **Pendiente:** el cliente no envía `alumnoId` en el `hello` (`Hello` solo tiene `alias`), por lo que `JugadorPartida.alumnoId` no se escribe; la supresión por alumno no encuentra partidas hasta que esto exista.
- Las funciones de lectura y analítica existen como biblioteca y con pruebas, pero nada las expone por red.

## C.9 La «API» docente prevista

El contrato está en `DOCENTE-CONTRATO.md` (propuesto para un compañero, D2/D3). Nada de esto está implementado como servicio.

| Endpoint propuesto | Respuesta | Estado |
|---|---|---|
| `POST /api/login` `{usuario, clave}` | `{token}` o 401 (una sola cuenta por variables `DOCENTE_USER`/`DOCENTE_PASS_HASH`, `scrypt` + `timingSafeEqual`) | **Pendiente** |
| `GET /api/sesiones` | `Sesion[]` | Lectura hecha (`leerSesiones`); endpoint pendiente |
| `POST /api/sesiones` `{nivel, codigo?}` | `Sesion` (201), 409 si existe | `guardarSesiones` hecha; endpoint pendiente |
| `GET /api/partidas` | `Partida[]` recientes primero | `listarPartidas` hecha; endpoint pendiente |
| `GET /api/partidas/:id` | `Partida` o 404 | `leerPartida` hecha (valida el id); endpoint pendiente |
| `GET /api/partidas/:id/csv` | `text/csv` descargable | `rutaCsv` hecha **sin validar el id** (ver C.4); endpoint pendiente |
| `GET /api/vivo` | `EstadoVivo[]` (sin los viejos; el panel consulta cada ≈5 s) | `listarVivo` hecha; endpoint pendiente |
| `GET /api/analitica/fallos` | `FilaFallos[]` | `fallosPorZona` hecha; endpoint pendiente |
| `GET /alumno/:id` (público, sin token, CORS controlado, límite ~30 peticiones/min) | `{id, nombre, alias}` o 404 | `buscarAlumno` hecha; endpoint **pendiente** (la lógica y el cliente `cliente/src/alumno.ts` existen) |
| Cómo llega una sesión al árbitro | El árbitro lee `sesiones.json` y abre salas | **No implementado** |

Decisiones abiertas del propio contrato: confirmar con el tutor que el panel muestre alias solo en lista y detalle; si la analítica incluye partidas demo; si se listan las anuladas.

## C.10 Pruebas del backend

Ejecutadas el 9-nov-2026 en `spike/`:

| Comando | Resultado |
|---|---|
| `npx vitest run` | **23 archivos de prueba, todos aprobados; 277 pruebas aprobadas, 1 omitida (278 en total)**. Duración 71,9 s |
| `npm run lint` (`eslint .`) | Sin errores ni advertencias |
| `npx tsc --noEmit` | Sin errores (código de salida 0) |

**Qué cubren** (`test/`): árbitro y reglas (`arbiter`, `penalties`, `sabotaje`, `ronda-correcciones`, `detalle-rechazo`, `medirCoste`), motor (`circuit`, `engine`, `medir`, `dial`, `cadena`, `placa3`), generador y niveles (`generador`, `nivel2-fallas`, `nivel2-nuevas`, `nivel3`), transporte (`transport`, `photon-conexion`) y módulo docente (`docente`, `alumnos`, `retencion`). En `src/bench/` hay además pruebas de estadística (`stats.test.ts`) y de argumentos (`remoto-args.test.ts`).

**Pruebas de estrés y de propiedades.**
- Generador: 500 sorteos por nivel válidos y deterministas en CI (10 000 a mano con `npm run validar:sorteos`, que también revisa el perfil mixto, los dos demos, las 18 primeras oleadas con falla encadenada y la propiedad de la placa experta); 1000 semillas por perfil verifican presupuesto acotado y regeneración idéntica para el otro jugador; demos con 10 000 sorteos; nivel 3 con 3000 semillas (solución única con margen ±5 %, 5 pods, cobertura); oleadas con 300 sorteos de 18 pods por nivel; reparto parejo de la resistencia correcta.
- Placa experta: propiedad «el dial coincide con el veredicto en referencia y trampas» con 300 semillas por plantilla.
- Duelos simulados: un duelo completo con bots sobre el relé local, incluidas desconexión y reconexión, rechazos y CSV (`sim/duel.ts` desde las pruebas de transporte).

**Límites de esta evidencia.** Las pruebas no corren contra Photon real (salvo la prueba de conexión, que usa el transporte local) ni miden latencia. No hay pruebas de un servidor HTTP docente, porque no existe. El resultado de lint y tipos corresponde al árbol de trabajo actual (hay archivos sin seguimiento de git ajenos a `spike/src`).
