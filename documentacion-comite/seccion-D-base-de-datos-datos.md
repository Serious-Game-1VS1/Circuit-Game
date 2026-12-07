# Sección D. Base de datos, datos y privacidad

Estado verificado el 9-nov-2026 leyendo el repositorio (solo lectura). Esta sección separa tres cosas para no afirmar más de lo comprobado:

- **(a) Existe y se puede demostrar hoy:** persistencia en archivos JSON y CSV, retención, borrado y exportación.
- **(b) En diseño:** base de datos Supabase (esquema, RLS, RPC `registrar_partida`, retención de 12 meses, minimización) tal como está en los borradores.
- **(c) Pendiente de confirmar con el compañero:** dónde vive la conexión, quién crea las tablas y qué datos suben.

**Aviso de verificación.** En el repositorio no hay código de integración con Supabase: no hay SQL, ni driver, ni variables de base de datos. Una búsqueda de «supabase» y «postgres» en archivos `.ts`, `.json` y `.example` no encontró nada. `spike/README.md` dice textualmente «No hay API ni PostgreSQL: los resultados quedan en CSV locales». Los archivos `supabase-schema.sql` y `TELEMETRIA-SUPABASE.md` citados en los borradores **no se encontraron** en el disco (ni en el repositorio ni en el espacio temporal de esta sesión). Por tanto, el esquema Supabase solo consta en `exportacion-datos/EXPORTACION-DATOS.md` §4, y de RLS, de la RPC `registrar_partida` y de cualquier otro objeto de servidor no hay texto verificable. Si la base «ya está conectada», la hizo el compañero fuera de este repositorio.

---

## D.1 Modelo de datos

### D.1.1 Lo que existe hoy (archivos)

Carpeta `DOCENTE_DATA` (por defecto `spike/data/docente/`, excluida de git):

| Archivo | Tipo (`spike/src/docente/types.ts`) | Quién lo escribe |
|---|---|---|
| `partidas/<id>.json` | `Partida` con `jugadores[]` | el árbitro, al terminar o anularse la partida |
| `partidas/<id>.csv` | un intento por fila | el árbitro (copia en `bench-out/`) |
| `vivo/<sala>.json` | `EstadoVivo` | el árbitro, cada 5 s mientras se juega |
| `sesiones.json` | `Sesion[]` | el panel/API (compañero); hoy no existe |
| `alumnos.json` | `Alumno[]` | el panel/API (compañero); hoy no existe |

Entidades y campos reales (fuente: `types.ts`, `registro.ts`, `EXPORTACION-DATOS.md` §1):

- **Partida:** `id` (`AAAAMMDDTHHMMSS-<sala>`, clave), `sala`, `sesion` (hoy igual a `sala`), `nivel` (1, 2, 3 o «mixto»), `semilla`, `demo`, `inicio`, `fin` (ISO UTC), `fase` (`fin` o `anulada`), `ganador` (A, B o nulo), `motivo` (texto libre), `jugadores[]`.
- **JugadorPartida:** `estacion` (A/B), `alias` (1 a 12 caracteres), `alumnoId` (opcional), `despachados`, `quemadas`, `repasar[]` (`zona`, `circuito`, `fallos`, `quemadas`), `podMs[]` (duración de cada pod en milisegundos).
- **Intento** (una fila del CSV): ver D.2.
- **EstadoVivo:** `sala`, `fase`, `restanteMs`, `jugadores[]` (`alias`, `despachados`, `estado`), `actualizado`.
- **Sesion:** `codigo`, `nivel`, `creada`, `estado` (`abierta` o `cerrada`).
- **Alumno:** `id` (opaco, `[A-Za-z0-9_-]{1,40}`), `nombre`, `alias?`, `curso?`, `sesion?`.

### D.1.2 Diagrama entidad-relación

Corresponde al **diseño propuesto** (tablas de `EXPORTACION-DATOS.md` §4). No está comprobado que exista en ninguna base real.

```mermaid
erDiagram
  sesiones ||--o{ partidas : "agrupa (sesion_codigo)"
  sesiones ||--o{ estudiantes : "inscribe (opcional)"
  partidas ||--|{ partida_jugadores : "tiene 1 o 2"
  partidas ||--o{ intentos : "registra"
  estudiantes ||--o{ partida_jugadores : "alumno_id (sin FK)"
  familias ||--o{ intentos : "circuito (dato nuevo)"
  conceptos ||--o{ familias : "agrupa"

  sesiones { text codigo PK  text nivel  text estado  timestamptz creada }
  estudiantes { text id PK  text nombre  text alias  text curso  text sesion_codigo }
  partidas { text id PK  text sala  text sesion_codigo  text nivel  text demo  timestamptz inicio  timestamptz fin  text fase  text ganador  text motivo  timestamptz creada }
  partida_jugadores { text partida_id PK  text estacion PK  text alias  text alumno_id  int despachados  int quemadas  int_array pod_ms }
  intentos { text partida_id PK  text estacion PK  int n PK  int pod  int nivel  int zona  text zona_nombre  text circuito  text piezas  text pieza_correcta  text resultado  bool quemada  int tiempo_ms }
  familias { text circuito PK  text concepto_id }
  conceptos { text id PK  text texto  text tema }
```

Decisiones de diseño anotadas en el borrador: la tabla `partidas` **no lleva `semilla`**; `alumno_id` no tiene clave foránea para poder borrar al estudiante sin romper partidas; `vivo` es opcional (fase 2); fallos por concepto, zona, nivel y pieza se obtienen uniendo `intentos` con `familias` y `conceptos` y filtrando `resultado = 'fallo'`.

---

## D.2 Qué se registra por partida, intento y evento

### Por partida (`partidas/<id>.json`, construido en `docente/registro.ts`)

Una vez, hasta 200 ms después de que la fase pasa a `fin` o `anulada`. No se guarda en modo práctica ni en salas ociosas. Campos: los de D.1.1. El resultado final trae además, solo en `fin`, el resumen `repasar` (fallos por zona y circuito).

### Por intento (`partidas/<id>.csv`, `Arbiter.toCsv()` en `spike/src/arbiter/arbiter.ts`)

CSV UTF-8 con BOM, separador `;`, fin de línea `\r\n`. Cabecera real (`CSV_HEADER`):

`jugador;intento;zona;piezas;resultado;tiempo_ms;quemada;pod;tiempo_pod_ms;nivel;zona_nombre;pieza_correcta`

| Columna | Significado |
|---|---|
| `jugador` | estación A o B (no el alias) |
| `intento` | número por jugador; vacío en filas de despacho |
| `zona` | índice 0-3 (radar, cabina, turbina, reactor) |
| `piezas` | pieza elegida como `clave=valor`, varias separadas por `\|` |
| `resultado` | `ok`, `fallo` o `despacho` |
| `tiempo_ms` | milisegundos desde el inicio de la partida |
| `quemada` | `si` o `no` |
| `pod` | número de pod (1 a 5) |
| `tiempo_pod_ms` | solo en filas de despacho: duración del pod |
| `nivel` | nivel real del pod (en «mixto», los pods 4 y 5 son de nivel 2) |
| `zona_nombre` | nombre de la zona; vacío en despacho |
| `pieza_correcta` | solución del motor; solo docente |

Hay dos tipos de fila: *intento* (el jugador pulsó «probar») y *despacho* (pod completado).

### Por evento en directo (`vivo/<sala>.json`)

Cambio de fase y cada 5 s. No lleva piezas, soluciones ni semilla. Se borra 30 s después del fin (1 s si hubo abandono).

### Lo que NO se registra (limitaciones conocidas)

- Circuito o familia por intento (solo agregado en `repasar`), concepto por intento, modo y punto de las medidas con multímetro, veredicto fino (poco, demasiado, corto).
- `alumnoId`: el protocolo `Hello` solo lleva `alias`, así que el árbitro no sabe qué alumno es y el campo no se escribe. No hay forma fiable de unir partidas por persona hasta cablearlo.
- Prácticas y «Jugar solo»: no se exportan; el bot corre en el cliente.

---

## D.3 Flujo de datos

```mermaid
flowchart LR
  C[Cliente en navegador] -->|alias y jugadas por Photon| A[Árbitro Node en la VM]
  A -->|JSON y CSV al terminar| F[(Archivos en DOCENTE_DATA y bench-out)]
  A -->|vivo cada 5 s| F
  F -.->|EN DISEÑO: a confirmar quién sube| S[(Supabase)]
  F -.->|PENDIENTE: la API Express no existe| P[Panel docente]
  S -.->|EN DISEÑO| P
```

- **Hoy (verificado):** el cliente no envía nada al servidor aparte del juego; su perfil (xp, insignias, dominio por concepto) vive solo en `localStorage`. El árbitro es el único que escribe datos para el docente.
- **Líneas punteadas:** el paso a Supabase y el panel docente. En el repositorio **no existe ningún endpoint HTTP del docente**: `serve.ts` solo abre el relé y el árbitro, y las funciones de lectura y analítica (`listarPartidas`, `fallosPorZona`, `buscarAlumno`) solo las llaman las pruebas.
- Dónde se ejecuta cada pieza (árbitro en VM de Azure, cliente en Static Web Apps) está en la sección de despliegue; aquí solo importa que los archivos quedan en el disco de la VM.

---

## D.4 Datos personales y sensibles

| Dato | Dónde existe hoy | Clasificación | Observación |
|---|---|---|---|
| `alias` (1-12 car.) | `partidas/*.json`, `vivo/*.json`, perfil local | Potencialmente personal (texto libre) | El aviso pide no usar el nombre real. El CSV no lo lleva. |
| `alumnoId` | Tipo y perfil local; **no llega al JSON** | Seudónimo (id opaco del docente) | Pendiente de cablear en el protocolo. |
| `nombre` real, `curso` | Solo `alumnos.json` previsto (panel) | Personal | No existe aún; no debe mezclarse con intentos fuera de una API. |
| `semilla` | JSON y nombre del CSV en `bench-out/` | No personal, pero **sensible para el juego**: reproduce pods y soluciones | El borrador recomienda no subirla a la nube. |
| `pieza_correcta` | CSV | No personal; solo docente | Nunca viaja al cliente (`podView` copia campo a campo sin `solucion`). |
| IP, user-agent, correo, contraseña | No se guardan (no aparecen en el código del módulo docente) | | El aviso dice que no se piden correo ni pagos. |

---

## D.5 Minimización

Verificado en el código y en los documentos:

- El CSV usa la estación A/B, no el alias; la tabla de fallos del panel no mostraría alias.
- No se guardan IP ni user-agent; no hay cuentas ni contraseñas de alumnos.
- `alumnoId` es un id opaco: la URL con `?alumno=<id>` no contiene nombre ni correo; el nombre completo solo propone el alias y no se muestra al rival.
- El endpoint previsto `GET /alumno/:id` devolvería solo `{id, nombre, alias}`, con CORS limitado al origen del juego y límite de peticiones (descrito en `spike/DOCENTE-CONTRATO.md`; **no implementado**).

En diseño (Supabase): omitir `semilla` de `partidas`; guardar `nombre` y `curso` solo en `estudiantes`.

---

## D.6 Consentimiento y aviso de privacidad

El texto está en `TEXTO_PRIVACIDAD` (`cliente/src/inicio.ts`), cuatro páginas en el menú:

1. **Finalidad y datos:** juego educativo usado para evaluar la tesis (UDLA); se tratan alias (hasta 12 caracteres) y resultados de partidas; no se piden contraseñas, correo ni pagos; no usar el nombre real como alias.
2. **Base legal y terceros:** consentimiento conforme a la Ley Orgánica de Protección de Datos Personales del Ecuador; menores necesitan autorización de su institución o representante; Photon (Exit Games) procesa el tráfico de conexión; el servidor está en Microsoft Azure (EE. UU.); no se vende ni se usa para publicidad.
3. **Conservación:** progreso e insignias solo en el navegador; resultados del servidor como máximo 12 meses, con eliminación automática y antes si se pide por correo.
4. **Derechos:** acceso, rectificación, eliminación y oposición, con responsable y correo de contacto indicados en el texto.

**Brecha a señalar:** el aviso **no menciona Supabase**. Si Supabase almacena datos de jugadores, el aviso debe actualizarse (tercero y ubicación del almacenamiento) antes de recoger datos reales. El consentimiento se acepta «al jugar»; no hay casilla ni registro de aceptación en lo revisado.

---

## D.7 Retención y borrado

Verificado en `spike/src/docente/retencion.ts`:

- `RETENCION_MESES` (variable de entorno, por defecto **12**; `retencionMeses()`).
- `purgarVencidos`: borra `partidas/*.json` y su `.csv`, y las sesiones de más de 12 meses según `inicio` de la partida o `creada` de la sesión. Un JSON ilegible o sin fecha se conserva; `alumnos.json` nunca se toca.
- `purgarBench`: borra `bench-out/intentos-*.csv` por fecha de modificación (esos CSV llevan la semilla en el nombre y la pieza correcta dentro).
- `iniciarRetencion`: se ejecuta al arrancar y cada 24 h; solo registra el número de registros eliminados.
- **Derecho de borrado:** `eliminarDatosDeAlumno(dir, id)` borra la partida completa donde `alumnoId === id` (el rival también pierde ese registro porque el CSV no separa por persona). **Hoy no borra nada real** porque `alumnoId` no se guarda.
- Existen pruebas (`spike/test/retencion.test.ts`).

Nada de esto alcanza a una base externa: en Supabase habría que replicarlo (borrado a 12 meses por `creada` o `inicio`, y supresión por `alumno_id`). Ese mecanismo es **diseño**, no está verificado.

---

## D.8 Seguridad

Verificado:

- `.gitignore` excluye `.env*` (salvo `.env.example`), `node_modules/`, `dist/`, `bench-out/` y `spike/data/`. Los únicos archivos de entorno versionados son `cliente/.env.example` y `spike/.env.example` (más `spike/deploy/azure/arbitro.env.example`), que solo contienen nombres de variables y marcadores. No se copian valores aquí.
- Variables previstas para el panel: `DOCENTE_DATA`, `DOCENTE_USER` y `DOCENTE_PASS_HASH` (hash con `scrypt`, nunca la clave en claro). `serve.ts` no las lee; las usaría el componente del panel (no existe aún).
- El App ID de Photon es público (viaja en el cliente) y no se versiona.
- `pieza_correcta` y `semilla` no viajan al cliente.
- Escritura atómica de archivos (temporal más renombrado) y validación de ids `[\w-]+` contra rutas con `../`.
- El contrato prevé login con una sola cuenta, token en memoria y HTTPS en producción (**no implementado**).

En diseño (no verificable en el repositorio): RLS en las tablas de Supabase y uso de la clave `service_role` **solo en servidor**, nunca en el bundle del cliente ni en git. En el repositorio no hay ninguna variable de Supabase, lo que es coherente con que esa clave no esté en el cliente, pero no demuestra cómo se guarda donde sí se use. **Confirmar con el compañero.**

---

## D.9 Analítica prevista

Existe: `fallosPorZona()` (`spike/src/docente/analitica.ts`) agrega `repasar` por zona y circuito: `{zona, circuito, fallos, quemadas, jugadores}`, ordenado por fallos, ignorando partidas demo. Es global: sin filtro por alumno, sesión, nivel ni pieza. Probada, pero sin endpoint ni panel que la muestre.

Prevista (brechas de `EXPORTACION-DATOS.md` §3):

| Necesidad del docente | Estado |
|---|---|
| Fallos por zona | Sí (agregado y por intento en el CSV) |
| Fallos por nivel | Sí, usando la columna `nivel` del CSV (no `Partida.nivel`) |
| Fallos por pieza | Sí en el CSV (`piezas` frente a `pieza_correcta`); hay que partir el texto |
| Fallos por circuito/familia por intento | No: falta añadir la columna `circuito` al CSV |
| Fallos por concepto | No en el servidor; el mapa `CONCEPTO` vive solo en el cliente y está marcado como supuesto |
| Por estudiante | No hasta cablear `alumnoId` |
| Por sesión | Débil: `sesion = sala` |

---

## D.10 Por qué Supabase y no PostgreSQL propio (decisión del equipo)

Antes se planeaba PostgreSQL; el equipo pasó a Supabase. Justificación razonable, **pendiente de que el equipo la ratifique**:

- Es PostgreSQL gestionado: no hay que instalar, parchear ni respaldar un servidor propio.
- Incluye seguridad por filas (RLS) y una API generada, lo que reduce código de servidor.
- Tiene plan gratuito suficiente para el volumen esperado (dos jugadores por sala, pocas salas).
- Sigue siendo PostgreSQL estándar, por lo que migrar a un servidor propio es posible.

Contrapartida a declarar: los datos pasan a un tercero (ver D.6) y la ubicación geográfica del servicio debe constar en el aviso.

---

## D.11 Exportación de datos

Descrita en `exportacion-datos/EXPORTACION-DATOS.md` (informe de solo lectura del 5-nov, con marcas verificado/supuesto). Resumen:

- Formatos: JSON (resumen de partida), CSV (un intento por fila, UTF-8 con BOM, separador `;`), JSON de estado en vivo.
- El CSV de `partidas/` y el de `bench-out/` son el mismo contenido; el docente podría descargarlo con `GET /api/partidas/:id/csv` (**ruta propuesta, no implementada**).
- Los CSV antiguos solo tienen las primeras 9 columnas; un importador debe tolerar cabeceras cortas.
- El mismo documento propone las tablas mínimas de D.1.2 con el origen de cada columna.

---

## D.12 Resumen: Hecho / En diseño / Pendiente

| Tema | Hecho (verificado en el repositorio) | En diseño (borradores) | Pendiente / confirmar con el compañero |
|---|---|---|---|
| Persistencia | JSON por partida, CSV por intento, JSON en vivo, escritura atómica | Tablas Supabase (D.1.2) | Dónde vive la conexión y quién sube los datos |
| Esquema | Tipos TS en `types.ts` | `sesiones`, `estudiantes`, `partidas`, `partida_jugadores`, `intentos`, `familias`, `conceptos`, `vivo` | Quién crea las tablas; el `.sql` no se encontró |
| RLS y RPC `registrar_partida` | — | Citados en el planteamiento | Sin texto verificable; confirmar que existen y su contenido |
| Retención 12 meses | `purgarVencidos`, `purgarBench`, ciclo de 24 h, pruebas | Misma política en la base | Mecanismo de purga en Supabase |
| Derecho de borrado | `eliminarDatosDeAlumno` (no efectivo sin `alumnoId`) | Borrado por `alumno_id` | Cablear `alumnoId` en el protocolo |
| Minimización | CSV sin alias; sin IP; id opaco; `pieza_correcta` solo servidor | Sin `semilla` en la nube | Confirmar qué campos suben realmente |
| Aviso de privacidad | 4 páginas en `inicio.ts` | — | Actualizar para mencionar Supabase si almacena datos |
| Seguridad de claves | `.env*` ignorado; solo `.env.example` versionado | `service_role` solo en servidor | Verificar dónde se guardan las claves de Supabase |
| Analítica | `fallosPorZona` (global, sin demos) | Fallos por concepto, nivel y pieza vía SQL | Panel y API del docente; columna `circuito` |
| Panel y API docente | Contrato escrito (`DOCENTE-CONTRATO.md`) | API Express propuesta | No existe en el repositorio |
| Exportación | Archivos JSON y CSV documentados | Descarga vía API | Endpoint no implementado |

---

## D.13 Preguntas que el comité podría hacer sobre datos

1. **¿Qué datos personales recoge el juego?** El alias de hasta 12 caracteres (texto libre) y los resultados de la partida. No se piden correo, contraseña ni pago; no se guardan IP ni user-agent en el módulo docente. El nombre real solo existiría en una lista de alumnos del docente, que hoy no existe.
2. **¿Dónde se guardan hoy los datos?** En archivos JSON y CSV en el disco de la VM del árbitro, en una carpeta excluida de git. El progreso del alumno queda en su navegador. *Si preguntan por Supabase: confirmar con el compañero.*
3. **¿Está conectada la base de datos Supabase?** En este repositorio no hay código de integración ni variables de Supabase, por lo que no se puede demostrar desde aquí. *Confirmar con el compañero dónde está la conexión y mostrar la evidencia (tablas y filas de prueba) antes de afirmarlo.*
4. **¿Cuánto tiempo se conservan?** Máximo 12 meses, con purga automática al arrancar el árbitro y cada 24 h (verificado, con pruebas). En la base externa, la purga equivalente es diseño; *confirmar con el compañero*.
5. **¿Puede un alumno pedir que se borren sus datos?** El aviso lo ofrece por correo. Existe la función de borrado por alumno, pero hoy no tiene efecto porque el identificador del alumno no llega a la partida; mientras tanto, el borrado sería manual por alias y sala. Está identificado como trabajo pendiente.
6. **¿Pueden los alumnos ver las soluciones?** No: la pieza correcta y la semilla nunca viajan al cliente; solo están en los archivos del servidor.
7. **¿Quién accede a los datos?** Solo el docente, mediante el panel (login previsto con hash de contraseña). El panel y su API **no están implementados** en el repositorio.
8. **¿Qué pasa con menores de edad?** El aviso exige autorización de la institución o del representante. No hay casilla de aceptación registrada en lo revisado.
9. **¿Por qué Supabase y no PostgreSQL propio?** Decisión del equipo: gestionado, con RLS, API y plan gratuito, y sigue siendo PostgreSQL. *Confirmar con el compañero que esa es la razón.*
10. **¿Las claves están protegidas?** En el repositorio solo hay archivos `.env.example` sin valores y `.gitignore` excluye `.env*`. Que la clave `service_role` de Supabase quede solo en servidor es el diseño; *confirmar con el compañero*.
11. **¿Qué analítica verá el docente?** Fallos por zona y circuito (existe como función, sin panel todavía); por concepto, nivel y pieza está previsto y depende de añadir la columna `circuito` y de identificar al alumno.
12. **¿Se puede exportar la información?** Sí, los CSV y JSON existentes se pueden entregar tal cual; la descarga desde el panel es una ruta propuesta, aún sin implementar.
13. **¿El aviso de privacidad refleja el sistema?** Menciona Photon y Azure (EE. UU.) y 12 meses; no menciona Supabase. Si Supabase guarda datos de jugadores, hay que actualizarlo.
