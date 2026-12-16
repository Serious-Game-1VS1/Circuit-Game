# Contrato de datos del panel docente (D1)

Para Mauro (API Express D2 y panel D3). También es el «modelo de datos» de SCRUM-17. Sin PostgreSQL: solo archivos JSON.
Los tipos están en `src/docente/types.ts`; el almacén (lectura/escritura) en `src/docente/almacen.ts`; la analítica en `src/docente/analitica.ts`.

## Modelo de datos

- **Sesion** `{ codigo, nivel: 1|2, creada (ISO), estado: "abierta"|"cerrada" }`. La crea el docente (D2).
- **Partida** (la escribe el árbitro al terminar o anularse):
  `{ id, sala, sesion?, nivel, semilla, demo, inicio, fin (ISO UTC), fase: "fin"|"anulada", ganador: "A"|"B"|null, motivo, jugadores[] }`
  - `sesion` (opcional, `string|null`): código de clase que el alumno manda en `Hello.sesion` (validado con `codigoSesion`). Regla: si solo un jugador trae clase (o los dos la misma), es esa; si ninguno trae, `null`; si A y B traen clases **distintas**, `null` y el árbitro registra un aviso (`console.warn`) para no atribuir mal la partida. **Nunca** es el código de sala (antes lo era). Partidas viejas no lo traen. En `registrar_partida` va como `sesion_codigo: null`.
  - `jugadores[].alumnoId` (opcional): id que el alumno manda en `Hello.alumnoId` al elegir su nombre de la lista del docente. Validado `^[A-Za-z0-9_-]{1,16}$` (`idAlumno` en `protocol.ts`); un `hello` con `alumnoId` presente pero inválido se **rechaza** (`full`, «alumno no válido»). Sobrevive a la revancha. Al enviar: solo en modo `completo` (`alumnoId` / `alumno_id` en `partida_jugadores` y en cada `intentos` de esa estación); en `agregado` no sale (null).
  - `id` = `AAAAMMDDTHHMMSS-<sala>` (único, apto para nombre de archivo).
  - `demo`: `false | "cableado" | "radar"`. `ganador` null = empate o anulada.
  - jugador: `{ estacion: "A"|"B", alias, despachados, quemadas, repasar[], podMs[] }`.
  - `repasar[]`: `{ zona: "radar"|"cabina"|"turbina"|"reactor", circuito, fallos, quemadas }`, más fallos primero; vacío si no falló o si se anuló.
  - `podMs[]`: duración (ms) de cada pod despachado.
- **Intento**: una fila del CSV (`partidas/<id>.csv`, la copia exacta del CSV del árbitro; UTF-8 con BOM, separador `;`):
  `jugador;intento;zona;piezas;resultado;tiempo_ms;quemada;pod;tiempo_pod_ms;nivel;zona_nombre;pieza_correcta`.
  Las 3 últimas son nuevas (al final, retrocompatible): `nivel` = nivel real del pod (1/2; en «mixto» el pod 5 es 2; también en filas despacho), `zona_nombre` = radar|cabina|turbina|reactor (`zona` sigue siendo el índice numérico) y `pieza_correcta` = la solución del pod según el motor (en la encadenada, la de la segunda falla). Solo se escribe en CSV/JSON del servidor; nunca va por el protocolo al cliente. En filas despacho `zona_nombre` y `pieza_correcta` van vacías.
  Mecánica Diagnóstico: `piezas` = `diagnostico=marcar:k` (la pieza que marcó, 1..n desde el +) y `pieza_correcta` = `marcar:k` de la averiada; en «Qué repasar» y la analítica la familia es `diagnostico`. Sin columnas nuevas.
  `jugador` es la estación (A/B), `resultado` es `ok|fallo|despacho`; en las filas «despacho» `intento`, `zona` y `piezas` van vacíos.
- **EstadoVivo**: `{ sala, fase, restanteMs, jugadores: [{ alias, despachados, estado }], actualizado (ISO) }`.
  `fase`: `esperando|listo|cuenta|jugando|fin|anulada`; `estado`: `reparando|penalizado|sin-conexion`.
  No lleva piezas, soluciones ni semilla.

## Archivos (`DOCENTE_DATA`, por defecto `spike/data/docente/`, ignorado por git)

```
sesiones.json            Sesion[]
partidas/<id>.json       Partida
partidas/<id>.csv        copia del CSV del árbitro (el mismo que va a bench-out/)
vivo/<sala>.json         EstadoVivo
```

Quién escribe: el **árbitro** (`serve.ts`) escribe `partidas/` y `vivo/`; la **API** escribe solo `sesiones.json`. Dos procesos, cada uno dueño de sus archivos.

### Cuándo escribe el árbitro
- `vivo/<sala>.json`: en cada cambio de fase (incluye `fin`/`anulada`) y cada 5 s mientras la fase es `jugando`. Se borra cuando la sala se cierra (30 s tras el fin para dar tiempo a reconectar; 1 s si se anuló).
- `partidas/<id>.json` y `.csv`: al llegar a `fin` o `anulada`.
- Modo práctica (`arbiter.practica`): no escribe nada. Hoy `serve.ts` no abre salas de práctica (la corre el cliente).
- Si el disco falla, el árbitro solo avisa en consola: el juego sigue.
- Funciona igual con el relé local y con Photon (el hook está en `vigilar()`, que usan ambos).

### Reglas de escritura segura
- Escribir siempre con `escribirAtomico`/`escribirJsonAtomico`: archivo temporal `<destino>.<pid>.tmp` y `rename`. El lector nunca ve JSON a medias.
- Leer con `leerJson` (si falta o está dañado devuelve el valor por defecto). Ignorar archivos `*.tmp`.
- Un `vivo` con `actualizado` de más de ~15 s es viejo (el árbitro pudo caerse sin borrarlo): no mostrarlo como en juego.
- `leerPartida(id)` solo acepta ids `[\w-]+` (evita `../`). Úsalo también para `/csv`.

## API propuesta (D2, Express)
Todo bajo `/api`, JSON salvo el CSV. Salvo `login`, exige `Authorization: Bearer <token>`; sin token válido, 401.

| Método y ruta | Respuesta |
|---|---|
| `POST /api/login` `{usuario, clave}` | `{token}` (200) o 401 |
| `GET /api/sesiones` | `Sesion[]` (`leerSesiones`) |
| `POST /api/sesiones` `{nivel, codigo?}` | `Sesion` creada (201); código aleatorio si no viene; 409 si ya existe; 400 si nivel no es 1 o 2 |
| `GET /api/partidas` | `Partida[]` más recientes primero (`listarPartidas`), con alias |
| `GET /api/partidas/:id` | `Partida` o 404 |
| `GET /api/partidas/:id/csv` | `text/csv; charset=utf-8`, `Content-Disposition: attachment; filename="<id>.csv"` (stream de `rutaCsv(id)`), o 404 |
| `GET /api/vivo` | `EstadoVivo[]` (`listarVivo`, sin los viejos); el panel hace polling cada ≈5 s |
| `GET /api/analitica/fallos` | `FilaFallos[]` = `{zona, circuito, fallos, quemadas, jugadores}` (`fallosPorZona(listarPartidas())`) |

Analítica: ignora las partidas demo; `jugadores` = cuántos jugadores fallaron ahí al menos una vez.

## Autenticación mínima
- Variables de entorno `DOCENTE_USER` y `DOCENTE_PASS_HASH` (hash, p. ej. `scrypt` de `node:crypto` con sal; nunca la clave en claro). Nunca en el repo: solo los nombres están en `spike/.env.example`.
- `POST /api/login` compara usuario y `scryptSync(clave)` con `timingSafeEqual`; genera un token aleatorio (`randomBytes(24)`) guardado en un `Set` en memoria (se pierde al reiniciar, es aceptable).
- Sin registro de cuentas: una sola cuenta precargada. El panel usa HTTPS en producción.

## Cómo llega una sesión al árbitro (trabajo de D2/D3, no de D1)
Propuesta simple: el árbitro lee `sesiones.json` (por ejemplo cada pocos segundos) y, por cada sesión `abierta` sin sala, abre una sala con ese `codigo` y `nivel` (`crearConCodigo` + `hostRoom` ya existen en `serve.ts`; hoy el nivel es global por proceso). Al cerrar la sala, la API marca la sesión `cerrada`. Hoy no está implementado: D1 solo deja el contrato.

## Decisiones a confirmar
1. **Privacidad**: el CSV no lleva alias (columna `jugador` = estación A/B). El panel mostraría alias solo en la lista de partidas y en el detalle, no en el CSV ni en la tabla de fallos. Confirmar con el tutor/usuario.
2. La analítica excluye partidas demo (son ensayos). ¿Se prefiere incluirlas?
3. Las partidas anuladas se guardan (`fase: "anulada"`). ¿Se muestran en la lista?
4. Retención: no hay borrado automático de `partidas/`; con 2 equipos por aula el volumen es pequeño.
5. Vincular partida con sesión (qué `Sesion` la originó): hoy se enlazan solo por `sala` = `codigo`.

## Alumnos (nombre desde la base)
Feedback del tutor: «agregar nombre jugador que jale de la DB». **Sin cuentas ni contraseñas**: el alias sigue siendo local (perfil del dispositivo); si el docente cargó una lista de alumnos, el cliente puede **prellenar** el alias a partir de un id opaco.

- **Archivo** `alumnos.json` en `DOCENTE_DATA`: `Alumno[]` = `{ id, nombre, alias?, curso?, sesion? }` (tipo `Alumno` en `types.ts`). Lo escribe/mantiene **el panel docente (API)** con `escribirJsonAtomico`; el árbitro y el endpoint solo lo leen. `id` opaco `[A-Za-z0-9_-]{1,40}` (sin datos personales dentro; p. ej. aleatorio). `alias` opcional (si falta se usa el primer nombre, máx. 12). `curso`/`sesion` son para el panel y **no** salen por el endpoint.
- **Endpoint de solo lectura para el cliente**: `GET /alumno/:id` → `200 {id, nombre, alias}` (`AlumnoPublico`) o `404`. Nada de correos, notas, curso ni otros alumnos; no hay listado ni búsqueda por nombre.
  - Validar `:id` con `idAlumnoValido` (alfanumérico, `-`, `_`, ≤40); inválido o inexistente → 404 (mismo cuerpo, sin pistas).
  - Lógica lista: `buscarAlumno(dir, id)` en `src/docente/alumnos.ts` (pura, lee `alumnos.json` en cada llamada, tolera archivo ausente o dañado → null).
  - **CORS controlado**: `Access-Control-Allow-Origin` solo con el origen del juego (variable `CLIENTE_ORIGEN`, p. ej. `https://juego.ejemplo`; en desarrollo `http://localhost:5173`), solo `GET`, sin credenciales. Nunca `*` si hay datos reales.
  - **Rate-limit simple**: contador en memoria por IP (p. ej. 30 peticiones/minuto; 429 al pasarse) para que nadie enumere ids. Con ids aleatorios de ≥ 8 caracteres enumerar es inviable.
  - **Estado: PENDIENTE del lado del compañero.** Hoy no hay servidor HTTP del docente (`serve.ts` solo abre el relé y el árbitro); este endpoint debe colgar del mismo Express de la API (`/api/*`), pero **fuera** de `/api` y **sin** token (lo consulta el jugador, que no tiene cuenta). Es una línea sobre `buscarAlumno(dirDatos(), req.params.id)`.
- **Privacidad**: el enlace/QR que da el docente lleva `?alumno=<id>`; la URL no contiene nombre, correo ni nada personal. El cliente guarda solo `alumnoId` y el alias en su `localStorage`. El nombre completo se pide al servidor y solo se usa para proponer el alias (el jugador lo puede cambiar); no se muestra al rival. Si el servidor no responde (3 s), el juego sigue con el alias local.
- **Cliente** (`cliente/src/alumno.ts`): `leerAlumnoDeUrl(location.search)` → id o null; `resolverAlumno(id)` llama a `${VITE_DOCENTE_URL}/alumno/:id` (sin la variable → null).
- **Vínculo con la partida**: `JugadorPartida.alumnoId?: string` (opcional; los JSON viejos no lo traen y siguen siendo válidos). El panel une `partida.jugadores[].alumnoId` con `alumnos.json` para mostrar el nombre en la lista/detalle (el CSV sigue sin alias ni id). El cliente manda `alumnoId` en el `hello` (campo opcional `Hello.alumnoId`, validado con `idAlumno`: máx. 16, más estricto que `idAlumnoValido`), el árbitro lo guarda junto al alias de cada estación y `partidaDe` (`registro.ts`) lo copia a `jugadores[]`.
