# CircuitSync · árbitro, motor y pruebas

Lado Node del duelo 1 contra 1: motor de circuitos DC, generador de pods, árbitro (única fuente de verdad) y transportes (Photon Cloud y relé WebSocket local). El cliente de navegador está en `../cliente` (ver su README).

## Requisitos e instalación

Node 20 (el que usa el CI).

```bash
npm ci
```

`photon-realtime` 4.4.0 se instala desde npm; en Node se usa con el paquete `ws`.

## Variables de entorno

Copia `.env.example` a `spike/.env` (ignorado por git; no lo subas):

- `PHOTON_APP_ID`: App ID de una aplicación Photon **Realtime**. Es público por diseño (viaja dentro del cliente), pero no se versiona.
- `PHOTON_REGION`: región de Photon (vacío = `us`).
- `MAX_SALAS` (opcional): salas Photon simultáneas como máximo, por defecto 6. Cada sala usa 3 CCU (árbitro + 2 jugadores).
- `NIVEL`, `SEMILLA` y `DEMO=1` / `DEMO=radar` (opcionales): equivalen a `--nivel`, `--semilla`, `--demo` y `--demo radar` de `serve`.

- `CIRCUITSYNC_DIAGNOSTICO=1` / `CIRCUITSYNC_SIN_DIAGNOSTICO=1` (opcionales): encienden / apagan la mecánica Diagnóstico (ver abajo).
- `CIRCUITSYNC_MEJORAS_DUELO=1` (opcional, apagado por defecto): mejoras y sabotajes más frecuentes en el duelo en línea (ver «Mejoras en duelo»).
- `CIRCUITSYNC_REVANCHA_S=60` (opcional, `0`/vacío = apagado; de 10 a 300): ventana de revancha tras el fin (ver «Revancha»).

`npm test` no lee `.env`: la prueba contra Photon Cloud solo corre si `PHOTON_APP_ID` está en el entorno.

## Envío de datos al API

Al terminar cada partida (donde se guarda `partidas/<id>.json`) el árbitro la envía al API docente (`src/docente/enviar.ts`). El destino previsto es Supabase (ver «Montaje con Supabase» abajo); solo está probado con un API simulado (`test/enviar.test.ts`), no contra un proyecto real.

- `DOCENTE_API_URL`: URL HTTPS que recibe un `POST` JSON por partida. **Sin ella el envío está apagado** y no se escribe ni envía nada.
- `DOCENTE_API_TOKEN`: va como `Authorization: Bearer <token>`. Nunca se imprime ni se guarda en la cola.
- `DOCENTE_API_APIKEY` (opcional): va en la cabecera `apikey` (la que pide Supabase). Nunca se imprime ni se guarda en la cola.
- `DOCENTE_API_FORMATO` (opcional): `directo` (por defecto, el cuerpo es el payload) o `supabase-rpc` (el cuerpo va como `{ "payload": <payload> }`, el argumento de la RPC `registrar_partida`; un 200 que dice `duplicada` cuenta como entregado).
- `DOCENTE_API_MODO`: `agregado` (por defecto) o `completo`. `agregado` = sin alias, sin `alumnoId` y sin intentos (solo totales por jugador, `repasar`, `podMs`). `completo` = con alias y los intentos del CSV. Activa `completo` solo cuando el aviso de privacidad nombre al proveedor del API (hoy nombra solo a Photon y Azure).
- `DOCENTE_SAL` (opcional, solo en `agregado`): con ella cada jugador lleva `anonimo` = HMAC-SHA256(sal, alias) en 16 hex, para unir partidas sin el alias; sin sal no va ningún identificador.
- `DOCENTE_API_COLA_MAX` (opcional): partidas en cola como máximo, 500 por defecto (al pasarse se descarta la más antigua).

Formato (versión 1, propuesto): `{ schema: "circuitsync.partida", version: 1, modo, partida: { id, sala, sesion, nivel, demo, inicio, fin, fase, ganador, motivo, jugadores[] }, intentos? }`. `intentos[]` son las filas del CSV sin `pieza_correcta`. Nunca van la semilla, la solución, IP, correo ni contraseñas.

Comportamiento: cola persistente en `DOCENTE_DATA/envios/<id>.json` (escritura atómica); envío en segundo plano al terminar, al arrancar y cada minuto; tiempo límite de 5 s; reintentos tras 1 s, 5 s, 30 s, 2 min y luego cada hora (5xx, red, 408, 429); 401/403 = error de configuración: una línea en el journal, el envío se detiene sin borrar la cola hasta reiniciar el árbitro (arregla la clave y `systemctl restart arbitro`); otros 4xx se descartan y se registra el código. `partida.id` va también en `Idempotency-Key`: el API debe hacer *upsert* (un 409 cuenta como recibido). La retención de 12 meses también purga la cola. Ningún fallo del envío afecta al duelo.

**Activarlo en la VM** (no se hace en el despliegue por defecto): añadir las variables a `/etc/circuitsync/arbitro.env` (el `EnvironmentFile` de `deploy/azure/arbitro.service`), con permisos `600`, y `sudo systemctl restart arbitro`. El journal debe decir `envío al API docente: encendido · formato … · modo …`.

### Montaje con Supabase (paso a paso)

Archivos: `docente-supabase/esquema.sql` (tablas, RLS, RPC, retención) y `docente-supabase/probar.mjs` (prueba de humo). El árbitro solo usa la clave **publicable** y solo puede llamar a la RPC `registrar_partida`; las tablas tienen RLS sin políticas, así que con esa clave nadie lee nada.

1. **Esquema.** Supabase → SQL Editor → pega `docente-supabase/esquema.sql` entero → Run. Se puede repetir (idempotente). Al final del archivo hay pruebas manuales comentadas (alta, `duplicada`, rechazos, `set role anon` sin lectura).
2. **Variables en la VM** (`sudo nano /etc/circuitsync/arbitro.env`, luego `sudo chmod 600 /etc/circuitsync/arbitro.env`):
   ```
   DOCENTE_API_URL=https://<PROJECT_REF>.supabase.co/rest/v1/rpc/registrar_partida
   DOCENTE_API_APIKEY=<PUBLISHABLE_KEY>
   DOCENTE_API_FORMATO=supabase-rpc
   DOCENTE_API_MODO=agregado        # o completo (ver la nota de privacidad de arriba)
   # DOCENTE_API_TOKEN: déjalo sin poner con las claves nuevas (ver abajo)
   ```
   Cuál clave va en cada cabecera: con las claves **nuevas** (`sb_publishable_…` / `sb_secret_…`) basta `apikey: <PUBLISHABLE_KEY>`; no son JWT, así que no sirven como `Authorization: Bearer` (Supabase solo lo acepta si es idéntico a `apikey`; si pones `DOCENTE_API_TOKEN`, que sea la misma `<PUBLISHABLE_KEY>`). Con las claves **antiguas** (JWT `anon`), `DOCENTE_API_APIKEY` y `DOCENTE_API_TOKEN` llevan las dos el JWT `anon`. Comprueba esta regla en la documentación de API Keys de Supabase de tu versión: no se ha probado contra un proyecto real.
3. **Reiniciar y comprobar.** `sudo systemctl restart arbitro` y `journalctl -u arbitro -n 20`: debe decir `encendido · formato supabase-rpc`. Desde tu PC, antes o después: `cd spike` y (PowerShell) `$env:DOCENTE_API_URL="https://<PROJECT_REF>.supabase.co/rest/v1/rpc/registrar_partida"; $env:DOCENTE_API_APIKEY="<PUBLISHABLE_KEY>"; node docente-supabase/probar.mjs` → `HTTP 200` y `{"estado": "ok", …}` (repetirlo con el mismo id daría `duplicada`). Luego juega una partida y en el SQL Editor: `select id, sala, demo, ganador, creada_en from public.partidas order by creada_en desc limit 5;`. El journal debe decir `envío <id>: enviado (200)`. Si dice `HTTP 401`/`403, error de configuración`: la clave o el `grant execute` están mal; arréglalo y reinicia (la cola no se pierde). Borra las pruebas con `delete from public.partidas where id like '%-PRUEBA';`.
4. **Por qué NO la clave secreta.** La secreta salta el RLS y da acceso total a la base: si se filtra desde la VM, el repositorio o un log, cualquiera lee o borra todo. El árbitro no la necesita: la RPC `security definer` hace el alta con los permisos justos. **La clave secreta se pegó en un chat: regenérala ya** en Supabase → Project Settings → API Keys (crea una nueva y borra la vieja), y no la uses salvo para tareas de administración puntuales.
5. **Lo que falta para el panel docente** (esbozo):
   - Activar Supabase Auth (correo del docente) y marcar a los docentes con `app_metadata.rol = 'docente'` desde el panel o con la clave secreta en una tarea de administración, nunca en el cliente.
   - Descomentar en `esquema.sql` el bloque «LECTURA DOCENTE»: `grant select` a `authenticated` y políticas `for select` que exigen ese rol.
   - Crear la vista `v_fallos_por_zona` (también comentada) con `security_invoker` para que respete el RLS.
   - El panel (web) inicia sesión con la clave publicable + Auth y lee con `supabase-js`; los alumnos no tienen cuenta, así que no ven nada.
   - Alternativa sin Auth: una Edge Function que valide un código de docente y lea con la clave secreta guardada como *secret* de la función (nunca en el panel).
   - Retención: activar pg_cron y programar `purgar_vencidos(12)` (instrucción comentada en `esquema.sql`).
   - Si se activa `DOCENTE_API_MODO=completo`, actualizar antes el aviso de privacidad para nombrar a Supabase.

## Scripts

| Comando | Qué hace |
|---|---|
| `npm test` | Vitest: 99 pruebas pasan y 1 se omite (la de Photon, sin App ID). |
| `npm run lint` | ESLint. |
| `npm run typecheck` | `tsc --noEmit`. |
| `npm run serve` | Relé local en `ws://localhost:8787` (`PORT` lo cambia) + árbitro con una sala; imprime el código. Al terminar la partida reabre la sala con el mismo código ("Volver a jugar" sin reiniciar). |
| `npm run serve:photon` | Árbitro en Photon Cloud (solo WSS:443). Siempre deja una sala libre; al llenarse una abre otra, hasta `MAX_SALAS`. |
| `npm run sim:duel` | Duelo simulado completo con aserciones sobre el relé local (sin red externa). |
| `npm run export:csv` | Lo mismo y guarda el registro de intentos en `bench-out/`. |
| `npm run validar:sorteos` | Valida 10 000 sorteos por nivel y de los dos demos, cableado y Radar (cantidad opcional: `-- 500`; solo los demos: `-- --demo`); sale con código 1 si alguno es inválido o no se regenera igual. |
| `npm run bench:local` | Latencia con 8 jugadores en 4 salas sobre el relé local. |
| `npm run bench:photon4` | 4 duelos simultáneos (12 CCU) en Photon; `-- --region sa` o `-- --local`. |
| `npm run poc:photon` | Prueba de concepto: árbitro y dos clientes en una sala Photon; mide RTT. |

`serve` y `serve:photon` aceptan `--nivel 1|2|mixto` (por defecto `mixto`: pods 1-3 de nivel 1 en rampa LED, LED, Cabina y pods 4-5 de nivel 2 con al menos 3 familias distintas: cables/placa, interruptor, fusible, LED invertido, circuito abierto) y `--semilla N` (entero de 0 a 2^32-1; por defecto aleatoria):

```bash
npm run serve -- --nivel 2 --semilla 42
```

### Demo de 5 minutos (duración de la partida)

Solo para mostrar: `--limite-min N` (o `LIMITE_MIN=N`, de 1 a 30) cambia lo que dura la partida; por defecto son 12 min (el reglamento no cambia). El reloj del cliente y el desempate siguen al árbitro, así que quedan coherentes. Es independiente de `--demo` (que solo elige las mecánicas) y se pueden combinar.

```bash
npm run serve:demo5           # relé local, partida de 5 min
npm run serve:photon:demo5    # Photon, partida de 5 min
npm run serve -- --demo --limite-min 5   # con las mecánicas demo
```

### Modo demo (una sola mecánica, para mostrar)

Dos variantes; mismas reglas, penalizaciones, cola, carrera final y podio; ambos jugadores reciben la misma secuencia. El árbitro avisa al cliente con `demo: true` en el mensaje `start` (nunca la solución ni la semilla; el protocolo no cambió) y el cliente muestra solo las pestañas del pod y oculta el multímetro. Sin `--demo` todo funciona como antes.

- `--demo` (o `DEMO=1`): **cableado + componentes**. Cada pod trae Cabina (2 focos: montaje `luces`, gana paralelo) y/o Turbina (motor + interruptor: montaje `interruptor`, gana serie), batería de 9 V. Pods 1–3: una zona; pods 4–5: una o dos; las dos mecánicas salen en toda partida. El jugador arrastra las piezas a la placa y las une con cables; el cliente traduce eso a serie / paralelo / puente y el árbitro juzga como siempre.
- `--demo radar` (o `DEMO=radar`): el demo anterior. Los 5 pods traen **solo la zona Radar**: LED con resistencia limitadora, las 4 resistencias en la gaveta (100 Ω «frena poco», 220 Ω «frena algo», 470 Ω «frena medio», 1 kΩ «frena mucho») y batería de 4,5 o 9 V.

Dos pestañas de terminal:

```bash
# Pestaña 1 (en spike/): relé local + árbitro en modo demo; imprime el código de sala
npm run serve -- --demo            # cableado (Cabina y Turbina)
npm run serve -- --demo radar      # solo Radar
#   (o en Photon: npm run serve:photon -- --demo   /   -- --demo radar)

# Pestaña 2 (en cliente/): la página del juego contra el relé local
VITE_TRANSPORT=local npm run dev     # PowerShell: $env:VITE_TRANSPORT="local"; npm run dev
#   (con serve:photon basta npm run dev si cliente/.env.local tiene el App ID)
```

Cada jugador abre `http://localhost:5173`, escribe el código y su alias. La lógica está en `generar(semilla, nivel, demo)` de `src/engine/generador.ts` (`demo` = `false` | `"cableado"` | `"radar"`).

**Dónde editar a mano (demo):** zonas y familias del demo de cableado en `ZONAS_CABLEADO` y el bloque `demo === "cableado"` de `generar()` (cuántas zonas por pod) y de `validarPartida()`; voltajes del demo Radar en `VOLTS_DEMO`; cómo se lee la opción en `src/serve.ts` (`demoTxt`).

La semilla se imprime en consola y va en el nombre del CSV, pero nunca se envía a los clientes. Con `--semilla` en Photon todas las salas usan la misma. Todo lo que generan los scripts queda en `bench-out/` (ignorado por git); los bancos nunca escriben el App ID.

## Mecánica Diagnóstico

Familia `diagnostico` (`src/engine/diagnostico.ts`; rótulo provisional «Diagnóstico»): un circuito en serie ya armado (batería → 3 o 4 piezas: 1-3 resistencias, el LED y a veces un cable) con UNA avería: pieza cortada (cualquiera), resistencia en corto o resistencia de otro valor (×10 o ÷10). El jugador ve los rótulos y el síntoma del LED, mide (tensión o continuidad en `t1..tn`, 1 s cada una, **3 medidas por zona y pod**) y marca la pieza con `test` `pieza: "marcar:k"`. Acertar repara la zona; marcar una sana es un fallo normal (2/4/8 s, racha), nunca quema. Qué pieza y qué avería solo las conoce el árbitro.

- **Interruptor:** apagada por defecto (`DIAGNOSTICO_POR_DEFECTO = false` en `generador.ts`, mientras el cliente no tenga la pantalla). Se enciende con `CIRCUITSYNC_DIAGNOSTICO=1`, el argumento `generar(semilla, perfil, demo, true)` o `new Arbiter(send, { diagnostico: true })`; `CIRCUITSYNC_SIN_DIAGNOSTICO=1` la apaga siempre. Apagada, los pods son EXACTAMENTE los de antes (huellas en `test/diagnostico.test.ts`).
- **Sorteo:** encendida, cada partida (todos los perfiles; nunca en demo) trae exactamente UNA zona Diagnóstico en el pod 5 (o el 4), puesta después del sorteo de siempre con un PRNG aparte: en lugar de una zona de dificultad 2 si la cobertura sigue completa; si no, en una zona libre. Los pods 1-3 no cambian. El rival del duelo la recibe en el mismo pod (casi siempre) con las mismas piezas y avería, en otra posición y con otros valores. Oleadas: en los pods 6, 9, 12…
- **Validación:** `npm run validar:sorteos` revisa cada nivel sin y con Diagnóstico y N zonas sueltas (ley de Ohm a mano, pieza deducible con ≤ 3 medidas frente a todas las averías del catálogo con el mismo síntoma, y que el síntoma solo nunca delate la pieza).

## Mejoras en duelo

Apagado por defecto. Se enciende con `CIRCUITSYNC_MEJORAS_DUELO=1` (serve) o `new Arbiter(send, { mejorasDuelo: true })`; en práctica se ignora (allí las mejoras siguen como siempre, en el cliente + `Arbiter.ajustar`). Apagado, el duelo es idéntico al de antes (pruebas de regresión en `test/duelo-mejoras-revancha.test.ts`).

- **Catálogo de duelo** (`MEJORAS_DUELO` en `arbiter.ts`): `enfriamiento` (fallos esperan la mitad), `multimetro` (medir cuesta 0,5 s) y `escudo` (la próxima quemada cuenta como fallo normal). «Doble puntos» queda fuera: son puntos del cliente que el árbitro no puede validar.
- **Cuándo**: al despachar un pod limpio, o con fallos si sigues por detrás del rival (remontada); nunca tras el último pod. El árbitro ofrece 2 de las 3 (azar derivado de la semilla) y eliges 1. Dura **ese pod**: caduca al despachar (el escudo, también al gastarse). Una sola activa; la oferta no elegida caduca al despachar. Solo te alivian a ti: nunca tocan al rival.
- **Sabotajes**: ya existían, pero salían al 3.er pod limpio seguido y nunca en el último pod, así que en 5 pods casi nunca aparecían. Con el interruptor salen a los **2** pods limpios seguidos, con los mismos topes: 1 por pod y 3 por partida recibidos, inmunidad de 20 s, nada si el rival va 2 o más pods por detrás o está penalizado. El `start` trae `sabotajeLimpios: 2` para que el cliente pinte la barra.
- **Mensajes**: árbitro → `{ "t": "mejora-oferta", "opciones": ["escudo", "multimetro"] }`; jugador → `{ "t": "elegir-mejora", "id": "escudo", "seq": 7, "t0": 0 }`; árbitro → `{ "t": "mejora-activa", "id": "escudo" }` y, al gastarse o caducar, `{ "t": "mejora-activa", "id": null }`. Elegir sin oferta, una no ofrecida, dos veces o fuera de juego: `reject` con `reason: "mejora no válida"` y `detalle`. Un árbitro sin el interruptor ignora `elegir-mejora` sin responder.

## Revancha

Apagada por defecto. Se enciende con `CIRCUITSYNC_REVANCHA_S=60` (serve) o `new Arbiter(send, { revanchaMs: 60_000 })`. Tras un `end` con `phase: "fin"` (no por abandono ni anulada) la sala sigue abierta esa ventana y llega `{ "t": "revancha-estado", "aceptan": [], "restanteMs": 60000 }`. Cada jugador manda `{ "t": "revancha" }` (o `{ "t": "revancha", "si": false }` para retirarse); cada cambio reenvía `revancha-estado`. Con los dos conectados aceptando (y al menos 1 s tras el End) el árbitro reinicia la partida en la **misma sala**: mismos alias y estaciones, semilla y pods nuevos (con `--semilla` fija, derivada por ronda), marcador a cero; manda `lobby` (ambos listos), `countdown` 3-2-1 y `start` como siempre, con el reloj completo (vale `LIMITE_MIN`).

- Si nadie (o solo uno) acepta: al agotarse la ventana llega `revancha-estado` con `restanteMs: 0` y la sala se cierra (como antes, a los `max(30 s, ventana)` del fin).
- Si uno se cae o se va: el otro recibe `rival` con `estado: "sin-conexion"` y se borra la aceptación del que se fue; si vuelve con el mismo alias dentro de la ventana recibe `welcome`, el mismo `end` y `revancha-estado`, y puede aceptar. Durante la nueva partida vale la reconexión normal (5 min).
- Cada partida se guarda aparte (CSV de `bench-out/` con su semilla; JSON/CSV del panel y envío al API con id `<fecha>-<código>-r<ronda>`).
- Durante la ventana la sala se publica como `jugando` (no cuenta como sala libre del nivel) y sigue ocupando su cupo de `MAX_SALAS`; un tercero con el código recibe `full`. Un árbitro anterior ignora `revancha`; un cliente anterior ignora `revancha-estado` y sale al menú como siempre.

## Flujo de la partida

Fases del árbitro: `esperando` → `listo` (2 jugadores) → `cuenta` (ambos pulsaron Listo; 3-2-1) → `jugando` → `fin` | `anulada`.

- Ambos jugadores reciben los mismos 5 pods (generados con la semilla y el nivel); cada pod tiene de 1 a 4 zonas dañadas (radar, cabina, turbina, reactor). Gana quien despacha los 5.
- El cliente manda la pieza elegida y recibe solo el veredicto; la solución nunca viaja.
- Reparar la última zona no despacha: el jugador manda `despachar`. El árbitro responde `despachado` (con el pod siguiente) o lo rechaza si faltan zonas. El rival ve el progreso solo tras un despacho aceptado; si dos llegan casi a la vez, gana el primero que llega al árbitro.
- Penalizaciones (solo cuestan tiempo): enfriamiento por zona de 2, 4 y 8 s en fallos seguidos (8 s del tercero en adelante; se reinicia con cada pod). Una pieza quemada bloquea "Probar" 4 s en todo el pod.
- Reloj de 12 min por partida. Si un jugador se desconecta, el árbitro le guarda el asiento 30 s; vuelve con el mismo alias y recupera su progreso.
- Al terminar, `serve` guarda `bench-out/intentos-<código>-nivel<N>-semilla<S>.csv`: UTF-8 con BOM, separador `;`, sin datos personales.

## Estructura

- `src/protocol.ts`: tipos de mensajes cliente↔árbitro y validaciones puras (lo importa también el cliente).
- `src/engine/circuit.ts`: motor DC (análisis nodal modificado), compartido por árbitro y cliente.
- `src/engine/pods.ts`: circuito de cada familia de falla y su veredicto con la pieza elegida.
- `src/engine/generador.ts`: generador determinista de pods por semilla y nivel; `validar-sorteos.ts` es su CLI.
- `src/arbiter/arbiter.ts`: árbitro del duelo, sin red y con reloj inyectable. `penalties.ts`: enfriamientos, bloqueo y CSV.
- `src/transport/`: interfaz `Transport`, `photon.ts` (Photon Cloud, puerto 443 forzado), `local.ts` y `ws-client.ts` (relé local que imita Photon), `room.ts` (códigos de 6 caracteres y sala con árbitro).
- `src/serve.ts`: punto de entrada de `serve` y `serve:photon`.
- `src/sim/`: `bot.ts` (jugador simulado con el protocolo real), `duel.ts` y `cli.ts` (duelo de extremo a extremo).
- `src/bench/`: `latency.ts`, `photon4.ts`, `photon-poc.ts`, `session.ts` y `stats.ts` (percentiles).
- `test/`: circuit, generador, penalties, arbiter y transport; `src/bench/stats.test.ts`.
- Restos del diseño anterior: `src/engine/pod.ts` no lo usa ningún módulo; `test/engine.test.ts` todavía corre, pero solo prueba ese archivo.

## Latencia medida (`bench:photon4`)

4 duelos simultáneos, 8 clientes, al menos 300 muestras por indicador y duelo. Metas: "Probar" → resultado p95 ≤ 150 ms; despacho → rival p95 ≤ 250 ms.

| Transporte | Probar → resultado p95 | Despacho → rival p95 |
|---|---|---|
| Relé local | 3,8 ms | 4,3 ms |
| Photon, región `us` | 199 ms (**incumple**) | 199 ms (cumple) |
| Photon, región `sa` | 355 ms (**incumple**) | 355 ms (**incumple**) |

El árbitro y los 8 clientes corrieron en un solo proceso Node del mismo equipo, no en un servidor cercano ni desde la red de la UDLA.

## Límites conocidos

- No hay voltímetro ni nivel 3; solo niveles 1 y 2.
- No hay API ni PostgreSQL: los resultados quedan en CSV locales.
- El CI solo cubre `spike/` (lint, typecheck y pruebas); no corre `validar:sorteos` ni las pruebas del cliente.
