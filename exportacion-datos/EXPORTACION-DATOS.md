# Qué datos exporta hoy CircuitSync (para diseñar la base de datos del panel docente)

Fecha: 2026-11-05. Informe de solo lectura sobre el código; no se modificó nada.
Leyenda: **[V]** verificado leyendo el código o archivos reales de `spike/data/docente/`; **[S]** supuesto o deducido.

## 0. Resumen

1. El **árbitro** (proceso Node en la VM, `spike/src/serve.ts`) es el único que escribe datos para el docente. El cliente (navegador) **no envía nada** al servidor; su perfil vive solo en el `localStorage` del dispositivo. [V]
2. Al terminar cada partida **no práctica** escribe 2 archivos en `DOCENTE_DATA` (por defecto `spike/data/docente/`): `partidas/<id>.json` (resumen) y `partidas/<id>.csv` (un intento por fila). [V]
3. Mientras se juega escribe `vivo/<sala>.json` cada 5 s (estado en directo). [V]
4. Además guarda un CSV duplicado en `bench-out/intentos-<sala>[-demo]-nivel<N>-semilla<S>.csv`. [V]
5. `sesiones.json` y `alumnos.json` **los debe escribir el panel/API del compañero**; hoy no existen en `spike/data/docente/`. [V]
6. **No existe ningún endpoint HTTP del docente** en el repo: `serve.ts` solo abre el relé y el árbitro. Las funciones `listarPartidas`, `fallosPorZona`, `buscarAlumno`, etc. existen, pero nadie las llama fuera de los tests (grep en `spike/src` y `cliente/src`). [V]
7. El protocolo no lleva `alumnoId`: `Hello = { t:"hello", alias }` (`spike/src/protocol.ts:81`; `arbiter.ts:294`). El árbitro no sabe qué alumno es. [V]
8. Lo más valioso para el docente (qué pieza eligió, en qué zona y pod, tiempos) **sí está** en el CSV; **no** están el circuito/familia ni el concepto por intento. Solo hay un agregado por circuito en `repasar`. [V]
9. Retención: 12 meses (`RETENCION_MESES`), purga al arrancar y cada 24 h. [V]
10. El JSON de partida **incluye la `semilla`**, que permite reproducir las soluciones; el CSV incluye `pieza_correcta`. Ambos son solo-docente y nunca viajan al cliente. [V]

## 1. Exportaciones, una por una

### 1.1 `partidas/<id>.json` (resumen de partida)

- **Se genera:** `partidaDe()` en `spike/src/docente/registro.ts:5` (el objeto se arma en L5-18). Se guarda con `guardarPartida()` en `spike/src/docente/almacen.ts:243` (escritura atómica: temporal + renombrar). La llama `vigilar()` en `spike/src/serve.ts:88`. [V]
- **Cuándo:** una vez, hasta 200 ms después de que la fase pasa a `fin` o `anulada`. **No** se escribe en práctica ni en salas ociosas (`serve.ts:78`). Sí en modo demo y en partidas anuladas. [V]
- **Formato:** JSON indentado a 2 espacios, UTF-8. Nombre `<id>.json` con `id = AAAAMMDDTHHMMSS-<sala>` (UTC del inicio). [V]
- **Tipo:** `Partida` en `spike/src/docente/types.ts:20`.

| Campo | Tipo | Valores / unidad | Notas |
|---|---|---|---|
| `id` | string | `20261026T080715-TGJ445` | Único; clave natural. |
| `sala` | string | 6 caracteres alfanuméricos | |
| `sesion` | string o null (opcional) | hoy = `sala` | Partidas viejas no lo traen. No hay sesión real del docente aún. |
| `nivel` | number o "mixto" | `1`, `2`, `3`, `"mixto"` | "mixto" = pods 1-3 de nivel 1 y 4-5 de nivel 2 (`generador.ts:107`). |
| `semilla` | number | entero 0..2^32-1 | **Sensible**: reproduce pods y soluciones. Recomendado no subirla a la nube. |
| `demo` | false, "cableado" o "radar" | | `generador.ts:95`. La analítica actual excluye demos. |
| `inicio`, `fin` | string ISO 8601 UTC | | |
| `fase` | "fin" o "anulada" | | |
| `ganador` | "A", "B" o null | | null = empate o anulada. |
| `motivo` | string | ver abajo | Texto libre, no enum cerrado. |
| `jugadores[]` | `JugadorPartida` | hasta 2 (A y B) | |

`JugadorPartida` (`types.ts:7`):

| Campo | Tipo | Notas |
|---|---|---|
| `estacion` | "A" o "B" | |
| `alias` | string, 1-12 caracteres | **Dato personal potencial** (texto libre). |
| `alumnoId` | string opcional `[A-Za-z0-9_-]{1,40}` | **Hoy nunca se rellena**: `partidaDe` no lo copia porque el árbitro no lo recibe. [V] |
| `despachados` | number | Pods completados (0-5; en Oleadas puede pasar de 5). |
| `quemadas` | number | Piezas quemadas totales. |
| `repasar` | `Repaso[]` | Solo en `fin`. Un elemento por **circuito** con fallos: `{ zona, circuito, fallos, quemadas }`, de más a menos fallos. `zona` en `radar, cabina, turbina, reactor`; `circuito` en `led, cabina, luces, interruptor, fusible, invertido, abierto, combinar, divisor, protegido, cadena, fusible3, placa3` (`protocol.ts:72-73`). |
| `podMs` | number[] | Duración de cada pod despachado, en **milisegundos**. |

**Razones de fin (`motivo`)** [V, `arbiter.ts`]:
- `"5 pods despachados"` (fin; gana quien lo logra).
- `"tiempo"` (fin; límite 12 min por defecto; desempate por pods y quemadas).
- `"abandono"` (fin; gana el que sigue conectado).
- `"N piezas quemadas"` (solo Oleadas).
- `"ambos sin conexión 30 s"` (anulada; el número depende de `reconnectMs`).
- `"sala inactiva"` (anulada; **no se guarda**).

**Ejemplo (anonimizado)**. La estructura y los valores de `podMs` salen de `spike/data/docente/partidas/20261026T080715-TGJ445.json`; alias y sala están cambiados y el `repasar` del jugador A se rellenó con el formato real de `Repaso` para ilustrar (en ese archivo estaba vacío):

```json
{
  "id": "20261026T080715-ABC123",
  "sala": "ABC123",
  "sesion": "ABC123",
  "nivel": "mixto",
  "semilla": 1092808134,
  "demo": false,
  "inicio": "2026-10-26T08:07:15.275Z",
  "fin": "2026-10-26T08:08:12.032Z",
  "fase": "fin",
  "ganador": "A",
  "motivo": "5 pods despachados",
  "jugadores": [
    { "estacion": "A", "alias": "Alfa", "despachados": 5, "quemadas": 1,
      "repasar": [ { "zona": "reactor", "circuito": "fusible", "fallos": 2, "quemadas": 1 } ],
      "podMs": [23754, 1904, 1902, 2305, 26833] },
    { "estacion": "B", "alias": "Beta", "despachados": 0, "quemadas": 0, "repasar": [], "podMs": [] }
  ]
}
```

### 1.2 `partidas/<id>.csv` y copia en `bench-out/` (un intento por fila)

- **Se genera:** `Arbiter.toCsv()` en `spike/src/arbiter/arbiter.ts:267`; cabecera `CSV_HEADER` en `arbiter.ts:43`. Se escribe en `serve.ts:87` (copia en `bench-out/`, con la semilla en el nombre) y en `almacen.ts:244` (`partidas/<id>.csv`, mismo contenido). [V]
- **Cuándo:** al terminar la partida (igual que el JSON). En práctica solo queda la cabecera y no se guarda en `partidas/`.
- **Formato:** CSV UTF-8 **con BOM**, separador **`;`**, fin de línea `\r\n`, comillas solo si hacen falta. **Sin alias**: `jugador` es la estación.
- **Dos tipos de fila:** *intento* (el jugador pulsó «probar») y *despacho* (pod completado; intento, zona y piezas vacíos).
- **Tipo TS:** `Intento` en `types.ts:40`.

| Columna | Tipo | Valores / unidad |
|---|---|---|
| `jugador` | "A" o "B" | estación |
| `intento` | entero >= 1 o vacío | numeración por jugador; vacío en `despacho` |
| `zona` | entero 0-3 o vacío | 0 radar, 1 cabina, 2 turbina, 3 reactor |
| `piezas` | texto o vacío | pieza elegida como `clave=valor`; varias unidas con `\|`. Vistos en datos reales: `R=470`, `fusible=3`, `luces=paralelo`, `abierto=empalmar`, `interruptor=serie`, `invertido=inversa`, `R2=1000`. Formato de cadena y placa3 no verificado [S]. |
| `resultado` | "ok", "fallo" o "despacho" | |
| `tiempo_ms` | entero | ms **desde el inicio de la partida** (no del pod) |
| `quemada` | "si" o "no" | |
| `pod` | 1-5 | |
| `tiempo_pod_ms` | entero o vacío | solo en `despacho`: duración del pod, ms |
| `nivel` | 1, 2 o 3 | nivel **real del pod** (en "mixto" los pods 4-5 son 2) |
| `zona_nombre` | radar, cabina, turbina, reactor, o vacío | vacío en `despacho` |
| `pieza_correcta` | texto o vacío | solución del motor. **Solo docente.** |

- **Compatibilidad:** los CSV antiguos solo tienen las 9 primeras columnas; en `spike/data/docente` solo 8 CSV tienen `zona_nombre`. Un importador debe tolerar cabeceras cortas. [V]
- **No trae:** circuito/familia por intento (el árbitro lo tiene en memoria en `intentoZona[i].circuito`, `arbiter.ts:400`, pero no lo imprime), modo y punto de las medidas con multímetro, el veredicto fino (poco, demasiado, se quema, corto), ni alias. [V]

**Ejemplo real** (primeras filas de `20261028T141716-ZE9F8D.csv`; el CSV no contiene datos personales):

```
jugador;intento;zona;piezas;resultado;tiempo_ms;quemada;pod;tiempo_pod_ms;nivel;zona_nombre;pieza_correcta
A;1;0;R=100;ok;203582;no;1;;2;radar;100
A;;;;despacho;205639;no;1;205639;2;;
A;2;3;fusible=3;fallo;210474;si;2;;2;reactor;1
A;3;3;fusible=1;ok;216753;no;2;;2;reactor;1
A;;;;despacho;217276;no;2;11637;2;;
A;4;1;R=220;fallo;220545;no;3;;2;cabina;100
A;5;1;R=100;ok;222933;no;3;;2;cabina;100
```

### 1.3 `vivo/<sala>.json` (estado en directo)

- **Se genera:** `vivoDe()` en `registro.ts:20`; guarda `guardarVivo()` (`almacen.ts:252`); lo llama `vigilar()` en `serve.ts:66`. Se borra con `borrarVivo` (`almacen.ts:253`) 30 s tras el fin (1 s si hubo abandono o sala ociosa) o si el árbitro pierde Photon. [V]
- **Cuándo:** en cada cambio de fase y cada 5 s (`VIVO_MS`) mientras se juega. No en práctica. [V]
- **Tipo:** `EstadoVivo` (`types.ts:58`). El comentario dice que el lector descarta vivos de más de ~15 s, pero `listarVivo` (`almacen.ts:254`) **no filtra**: devuelve todo lo que haya (en `spike/data/docente/vivo/` hay 7 archivos viejos). El consumidor debe filtrar por `actualizado`. [V]

| Campo | Tipo | Valores |
|---|---|---|
| `sala` | string | código |
| `fase` | string | `esperando`, `listo`, `cuenta`, `jugando`, `fin`, `anulada` |
| `restanteMs` | number | ms restantes (0 si no está jugando) |
| `jugadores[]` | `{alias, despachados, estado}` | `estado`: `reparando`, `penalizado`, `sin-conexion` |
| `actualizado` | ISO 8601 UTC | |

Ejemplo real (`spike/data/docente/vivo/9QN3XJ.json`):

```json
{ "sala": "9QN3XJ", "fase": "jugando", "restanteMs": 684366,
  "jugadores": [ { "alias": "QA1", "despachados": 0, "estado": "sin-conexion" },
                 { "alias": "QB2", "despachados": 0, "estado": "reparando" } ],
  "actualizado": "2026-11-03T19:51:06.962Z" }
```

No lleva `alumnoId`, ni piezas, ni soluciones.

### 1.4 `sesiones.json` y `alumnos.json` (los escribe el panel, no el juego)

- `sesiones.json`: `Sesion[]` = `{ codigo, nivel, creada (ISO), estado: "abierta"|"cerrada" }` (`types.ts:5`). Lo lee `leerSesiones` y lo escribe `guardarSesiones` (`almacen.ts:256-257`). **No existe aún** y el árbitro no abre salas por sesión (pendiente, `spike/DOCENTE-CONTRATO.md` L71). [V]
- `alumnos.json`: `Alumno[]` = `{ id, nombre, alias?, curso?, sesion? }` (`types.ts:70`). `id` opaco. **Aquí vive el nombre real** y el `curso`. Lo lee `buscarAlumno()` (`alumnos.ts:204`), que devuelve solo `{id, nombre, alias}` (alias = primer nombre recortado a 12 si falta). **No existe el archivo ni el endpoint `GET /alumno/:id`**; el cliente ya está preparado (`cliente/src/alumno.ts`: `?alumno=<id>` en la URL y variable `VITE_DOCENTE_URL`). [V]

### 1.5 Funciones de lectura y analítica (sin endpoint)

| Función | Archivo:línea | Qué hace |
|---|---|---|
| `listarPartidas()` | `almacen.ts:248` | `Partida[]` de `partidas/*.json`, recientes primero |
| `leerPartida(id)` | `almacen.ts:249` | una `Partida` o null |
| `rutaCsv(id)` | `almacen.ts:250` | ruta del CSV, para servirlo |
| `listarVivo()` | `almacen.ts:254` | todos los `vivo/*.json`, sin filtrar |
| `fallosPorZona(partidas)` | `analitica.ts:7` | `FilaFallos[]` = `{zona, circuito, fallos, quemadas, jugadores}`; ignora demos; `jugadores` = cuántos jugadores fallaron al menos una vez ahí; orden por fallos desc. Es **global**: sin filtro por alumno, sesión, nivel ni pieza. |
| `buscarAlumno(dir, id)` | `alumnos.ts:204` | `{id, nombre, alias}` o null |
| `purgarVencidos(dir, ahora, meses)` | `retencion.ts:137` | borra partidas (json y csv) y sesiones de más de 12 meses |
| `purgarBench(dir, ...)` | `retencion.ts:157` | borra `bench-out/intentos-*.csv` por fecha de modificación |
| `eliminarDatosDeAlumno(dir, id)` | `retencion.ts:173` | borra la **partida entera** donde `alumnoId === id` (el rival también pierde el registro). Hoy no borra nada real porque `alumnoId` no se guarda. |
| `iniciarRetencion()` | `retencion.ts:184` | al arrancar y cada 24 h; solo registra el número eliminado |

Salida de `fallosPorZona` (forma real por el tipo `FilaFallos`; valores ilustrativos [S]): `{ "zona": "reactor", "circuito": "fusible", "fallos": 7, "quemadas": 3, "jugadores": 4 }`

### 1.6 Mensajes del protocolo que llevan estos datos (árbitro y cliente)

- Solo el mensaje final `End` (`protocol.ts:140`) trae resultados, y lo reciben **ambos jugadores**: `score = { A: {alias, despachados, quemadas}, B: {...} }` y, solo en `fin`, `carrera` por estación `{ pod, llamas, podMs[], repasar[] }`. Es la misma información de `repasar` y `podMs` del JSON (de ahí sale `partidaDe`). [V]
- `pieza_correcta` **nunca** viaja al cliente: `podView` copia campo a campo sin `solucion` (`arbiter.ts` ~L510). [V]
- `Hello` = `{ t:"hello", alias }`: sin `alumnoId`. `Medida` (multímetro) lleva `modo` (`continuidad`|`tension`) y `punto`, pero el árbitro no los guarda. [V]
- Ningún proceso del repo expone HTTP para el docente. [V]

### 1.7 Perfil del alumno en el cliente (`cliente/src/perfil.ts`)

- **Dónde:** `localStorage`, clave `circuitsync.perfil.<alias en minúsculas>` (`perfil.ts:189`); si falla, memoria. **No se envía a ningún servidor.** Otras claves: `circuitsync.alias`, `circuitsync.dificultad`, `circuitsync.nivelbot`. [V]
- **Cuándo:** al terminar cada partida (`aplicarPartida`; práctica, duelo y «Jugar solo»).
- **Campos de `Perfil` (`perfil.ts:25`):**

| Campo | Tipo | Notas |
|---|---|---|
| `alias` | string | |
| `alumnoId` | string opcional | si entró con `?alumno=` |
| `xp` | number | rangos provisionales: Aprendiz 0, Técnico 300, Experto 800, Maestro 1500 |
| `partidas`, `ganadas`, `pods`, `limpios` | number | acumulados |
| `nivelDesbloqueado` | 1, 2 o 3 | |
| `insignias` | string[] | `primer-pod, sin-quemadas, racha-limpia, ganador, constante, dominio, nivel-2` |
| `tutoriales` | string[] | ids completados |
| `dominio` | `Record<claveConcepto, {aciertos, fallos}>` | El dato por concepto más cercano a lo que pide el docente, pero **solo en el dispositivo** y mezcla práctica, bot y duelo (`cliente/src/dominio.ts`) |
| `records` | `Record<"nivel-pod", ms>` | mejor tiempo por pod |
| `oleadas` | `Record<nivel, pods>` | |
| `totales` | `Record<nivel, ms>` | mejor tiempo total de práctica |
| `ultimoEnd` | string opcional | firma anti doble conteo |

- **Concepto:** `CONCEPTO` en `cliente/src/podio.ts:39` mapea 13 circuitos a 12 textos (`led` y `cabina` comparten). El árbitro y los archivos exportados no conocen este catálogo. [V]
- Ejemplo de `dominio` (formato real, valores ilustrativos): `{ "led": {"aciertos": 9, "fallos": 3}, "luces": {"aciertos": 4, "fallos": 1} }`; la clave es el primer circuito que usa ese concepto.

## 2. Identidad y datos personales

| Dato | Dónde existe hoy | Personal | Notas |
|---|---|---|---|
| `alias` (1-12 car.) | `partidas/*.json`, `vivo/*.json`, perfil local, `End.score` | **Potencialmente sí** (texto libre) | El CSV no lo lleva. El log del servidor tampoco (`serve.ts:89`). |
| `alumnoId` | Tipo y perfil local listos; **no llega al árbitro ni al JSON** | Seudónimo (id opaco del docente) | Falta `Hello.alumnoId?`, guardarlo en el asiento y copiarlo en `partidaDe`. |
| `nombre` real | Solo `alumnos.json` (panel) y `GET /alumno/:id` (inexistente) | **Sí** | No mezclar con intentos fuera de la API. |
| `curso` | `Alumno.curso?` en `alumnos.json`; no sale por `GET /alumno` | Agrupación | **No existe en partidas ni en `Sesion`**; decidir si va en `estudiantes`. |
| `sesion` / sala | `Partida.sesion` (= sala), `Alumno.sesion?` | No | La sesión real del docente aún no está conectada. |
| IP, user-agent | No se guardan | | [V] no aparecen en el código del docente |
| `semilla` | JSON y nombre del CSV de `bench-out` | No, pero revela soluciones | |
| `pieza_correcta` | CSV | No | Solo docente |

**Retención:** 12 meses (`retencionMeses()`, `retencion.ts:123`, variable `RETENCION_MESES`). `purgarVencidos` mira `inicio` de la partida o `creada` de la sesión; un JSON ilegible o sin fecha se conserva; `alumnos.json` nunca se toca. `purgarBench` mira la fecha de modificación. Supresión: `eliminarDatosDeAlumno` borra partidas completas. Según el borrador `TELEMETRIA-SUPABASE.md`, el aviso de privacidad (`TEXTO_PRIVACIDAD`, `cliente/src/inicio.ts`) habla de 12 meses y servidor en Azure EE. UU. y no menciona Supabase [S: no se releyó `inicio.ts`]. Nada de esto alcanza a una base externa: hay que replicarlo allí.

## 3. Brechas: lo que el docente necesita y hoy NO se exporta

Necesidad: fallos por concepto, zona, nivel y pieza, por estudiante y por sesión.

| Necesidad | Estado hoy | Qué falta |
|---|---|---|
| Fallos por **zona** | Sí: `repasar[].zona` (agregado) y CSV `zona_nombre` (por intento) | Nada. |
| Fallos por **nivel** | Parcial: `Partida.nivel` ("mixto" confunde) y CSV `nivel` por intento (real) | Usar el `nivel` del CSV, no el de la partida. |
| Fallos por **pieza** elegida | Sí en CSV (`piezas` frente a `pieza_correcta`) | `piezas` es texto `clave=valor`: hay que partirlo. Formato de cadena y placa3 sin verificar [S]. |
| Fallos por **familia/circuito** por intento | **No** en CSV; solo agregado en `repasar` | Añadir columna `circuito` al CSV (el árbitro ya lo tiene en `intentoZona[i].circuito`). |
| Fallos por **concepto** | **No** en datos del servidor; el mapeo vive solo en el cliente (`CONCEPTO`) | Catálogo compartido `familias`/`conceptos` en datos; acordar los 12 textos (los «C1..C12» del handoff son un supuesto). |
| Por **estudiante** | **No**: `alumnoId` no se guarda; solo alias (puede repetirse o cambiar) | Cablear `Hello.alumnoId` al asiento y a `JugadorPartida.alumnoId`. Sin eso no hay forma fiable de unir partidas por persona. |
| Por **sesión** | Débil: `sesion = sala`, sin sesión real ni `curso` | Conectar `sesiones` con el árbitro. |
| **Tasa de fallo** | Calculable con el CSV (intentos por zona), pero `fallosPorZona` solo cuenta fallos | Calcularla en la base desde `intentos`, no desde `repasar`. |
| Alias o alumno por intento | El CSV solo tiene A/B | Unir con `jugadores[]` por `estacion`. |
| Medidas con multímetro (modo, punto) | **No**: solo se cuenta por zona y se borra al despachar (`arbiter.ts:431`, `447`) | Registrar medidas previas por intento si se quiere. |
| Dirección del error (poco, demasiado, se quema, corto) | No: solo ok/fallo | Derivable comparando `piezas` con `pieza_correcta`, o añadir columna `veredicto`. |
| Quién abandonó | Deducible (`ganador` es el otro); sin campo | Opcional. |
| Prácticas y «Jugar solo» | **No se exportan** (práctica no registra; el bot corre en el cliente) | Decidir si el docente las necesita; hoy solo están en `perfil.dominio` local. |
| Perfil entre dispositivos | Solo `localStorage` | Subir un resumen o aceptar la limitación. |
| Endpoint HTTP | **No existe** | Lo construye el compañero (API Express descrita en `spike/DOCENTE-CONTRATO.md`). |
| Vivos caducados | Archivos viejos persisten | Filtrar por `actualizado` en el consumidor. |

## 4. Propuesta orientativa de tablas (mínimas)

Coherente con lo exportado y con `supabase-schema.sql` / `TELEMETRIA-SUPABASE.md` del scratchpad (mismas tablas: `conceptos`, `familias`, `sesiones`, `estudiantes`, `partidas`, `partida_jugadores`, `intentos`, `vivo` y vistas de fallos). Aquí se indica de dónde sale cada columna.

- **`sesiones`** (escribe el panel): `codigo` text PK, `nivel` text ('1','2','3','mixto'), `estado` text ('abierta','cerrada'), `creada` timestamptz. Origen: `Sesion`.
- **`estudiantes`** (escribe el panel; único lugar con nombre real): `id` text PK (opaco), `nombre`, `alias`, `curso` null, `sesion_codigo` null. Origen: `Alumno`.
- **`partidas`** (escribe el árbitro): `id` text PK (el `id` del JSON), `sala`, `sesion_codigo` null, `nivel` text, `demo` text null, `inicio`, `fin` timestamptz, `fase` ('fin','anulada'), `ganador` ('A','B') null, `motivo` text, `creada` timestamptz default now() (para purga). Sin `semilla`.
- **`partida_jugadores`**: `partida_id` FK, `estacion` ('A','B'), `alias`, `alumno_id` null (sin FK), `despachados` int, `quemadas` int, `pod_ms` int[]. PK (`partida_id`, `estacion`). Origen: `JugadorPartida`.
- **`intentos`** (una fila por fila `intento` del CSV; las filas `despacho` ya quedan resumidas en `pod_ms`): `partida_id`, `estacion`, `n` int, `pod` int 1-5, `nivel` int 1-3, `zona` int 0-3, `zona_nombre`, `circuito` null (**dato nuevo**, hoy no exportado), `piezas` text, `pieza_correcta` text, `resultado` ('ok','fallo'), `quemada` bool, `tiempo_ms` int. PK (`partida_id`, `estacion`, `n`). Opcional: `alumno_id` desnormalizado.
- **`familias`** (13 valores de `Circuito`) y **`conceptos`** (id, texto, tema): catálogo estático; texto de partida en `cliente/src/podio.ts:39`.
- **`vivo`** (opcional, fase 2): `sala` PK, `fase`, `restante_ms`, `jugadores` jsonb, `actualizado`. Alternativa: seguir leyendo los archivos.

Fallos por concepto, zona, nivel y pieza = `intentos` unido a `familias` y `conceptos`, filtrando `resultado='fallo'`, por `alumno_id` (estudiante) o por `sesion_codigo` vía `partidas`.

Retención: la base debe borrar a 12 meses (`partidas.creada` o `inicio`) y permitir supresión por `alumno_id` (hoy el sistema de archivos borra la partida entera).

## 5. Verificado frente a supuesto

**Verificado (código y archivos reales):** campos y tipos de `Partida`, `JugadorPartida`, `EstadoVivo`, `Intento`, `Alumno`; cabecera y construcción del CSV; cuándo se escribe cada archivo en `serve.ts`; enums de zonas, circuitos, fases, estados y modos de medir; retención y supresión; que `alumnoId` no llega al árbitro; que no hay endpoints; estructura de `Perfil` y `Dominio`.

**Supuesto o no comprobado:** formato de `piezas` para cadena y placa3; valores de los ejemplos de `fallosPorZona` y `dominio`; texto actual del aviso de privacidad; el ejemplo de partida de 1.1 es una composición (estructura real, alias, sala y `repasar` ajustados). No se ejecutó el juego ni los tests.

Archivos clave: `spike/src/docente/{types,registro,analitica,retencion,alumnos,almacen}.ts`, `spike/src/serve.ts`, `spike/src/arbiter/arbiter.ts`, `spike/src/protocol.ts`, `cliente/src/{perfil,dominio,podio,alumno}.ts`, `spike/DOCENTE-CONTRATO.md`.
