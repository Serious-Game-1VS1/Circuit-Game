# Sección B. Arquitectura del sistema y el cliente

Documento técnico para el comité de tesis (demo del 14-nov-2026). Todo lo afirmado se verificó en el repositorio el 9-nov-2026; lo que no existe o no se pudo comprobar está marcado «Pendiente» o «No implementado». Las rutas entre paréntesis son archivos fuente.

## B.1 Visión de arquitectura de alto nivel

CircuitSync es un duelo 1 contra 1 de reparación de circuitos de electrónica básica. La arquitectura tiene tres piezas que se ejecutan: el **cliente** (navegador, Phaser), el **árbitro autoritativo** (Node, en una VM de Azure) y el **transporte** (Photon Realtime, que solo reenvía mensajes). Alrededor hay infraestructura de publicación (Azure Static Web Apps, GitHub Actions) y un almacenamiento docente en archivos.

```mermaid
flowchart LR
  subgraph NAV["Navegador del alumno (cliente/)"]
    C["Phaser 4 + TypeScript<br/>escenas, Net, reducir()"]
    LS[("localStorage<br/>perfil por alias")]
    PR["Práctica / tutorial / bot:<br/>árbitro local en el navegador"]
    C --- LS
    C --- PR
  end
  CDN["Azure Static Web Apps<br/>(cliente/dist, HTTPS, CSP)"] -->|"descarga HTML/JS/arte"| C
  C <-->|"WSS 443<br/>mensajes JSON"| PH["Photon Realtime<br/>(solo transporte)"]
  PH <-->|"WSS 443 saliente"| A
  subgraph VM["VM Azure arbitro-vm (spike/)"]
    A["Árbitro autoritativo Node<br/>genera pods por semilla, valida,<br/>cronometra, decide al ganador"]
    D[("Almacén docente<br/>JSON por partida + CSV")]
    A --> D
  end
  GH["GitHub Actions<br/>tsc, vitest, build, lint"] -. "verifica cada push" .-> CDN
  SB[("Supabase / BD relacional<br/>Pendiente: No implementado")]
  D -. "futuro: API docente" .-> SB
```

Equivalente en texto:

```
 [GitHub Actions] --CI--> repositorio --build manual--> [Azure Static Web Apps] --descarga--> [Navegador]
                                                                                              |  Phaser, Net, perfil
                                                                                              |  (localStorage)
                                                                                              v  WSS:443, JSON
                                                                                       [Photon Realtime]  (transporte, sin lógica)
                                                                                              ^  WSS:443 saliente
                                                                                              |
                                                                              [Árbitro Node en VM Azure "arbitro-vm"]
                                                                                              |  escribe
                                                                                              v
                                                                      [spike/data/docente: JSON por partida + CSV]   ..->  [Supabase: Pendiente]
```

### Estado real de cada componente

| Componente | Estado | Evidencia |
|---|---|---|
| Cliente Phaser en el navegador | Implementado | `cliente/src/main.ts` |
| Photon Realtime (transporte) | Implementado; el árbitro está en la región `us` | `spike/src/transport/photon.ts`, `spike/deploy/PUBLICAR.md` |
| Relé WebSocket local (desarrollo y CI) | Implementado | `spike/src/transport/local.ts`, `ws-client.ts` |
| Árbitro Node en VM Azure | Implementado (VM `arbitro-vm`, servicio systemd) | `spike/deploy/azure/arbitro.service`, `GUIA-AZURE.md` |
| Almacenamiento docente (JSON/CSV) | Implementado en archivos, directorio `DOCENTE_DATA` (por defecto `spike/data/docente/`, ignorado por git) | `spike/src/docente/almacen.ts`, `spike/DOCENTE-CONTRATO.md` |
| Supabase (BD) | **No implementado.** En `spike/` y `cliente/` no hay código ni configuración de Supabase; el README del árbitro dice «No hay API ni PostgreSQL: los resultados quedan en CSV locales». El contrato docente propone tablas como diseño futuro. | `spike/README.md` línea 124 |
| API/panel docente (Express) | **Pendiente** (el contrato está escrito, la API no) | `spike/DOCENTE-CONTRATO.md` |
| Azure Static Web Apps (CDN) | Implementado; cabeceras de seguridad en `cliente/public/staticwebapp.config.json` | ver B.6 |
| GitHub Actions | Implementado: CI de cliente y de árbitro (`.github/workflows/ci.yml`). El despliegue **no** es automático: se hace a mano con la guía `spike/deploy/PUBLICAR.md`. | |

### Flujo de un mensaje de juego de extremo a extremo (duelo en línea)

Ejemplo: el jugador toca «Probar» en una zona del taller.

1. El Taller llama a `net.probar(zona, pieza)` (`cliente/src/net.ts`), que arma un mensaje `{t:"test", seq, t0, zone, pieza}` con el reloj de juego (`relojJuego.ts`).
2. `Net.enviar()` lo pasa al `Transport` activo: `PhotonTransport` envía el JSON por WSS a Photon, que lo reenvía al anfitrión de la sala (el árbitro).
3. El árbitro (`spike/src/arbiter/arbiter.ts`) comprueba que el mensaje sea válido y respete el límite de 30 mensajes por segundo (`LIMITE_MSG_POR_S`), evalúa el montaje contra la solución que **solo él** conoce (motor `spike/src/engine/`), aplica penalizaciones (`penalties.ts`) y responde.
4. La respuesta (`result` con veredicto, o `medida`, `pod`, `end`…) vuelve por Photon al cliente. El árbitro envía a cada jugador solo su vista (`PodView`, `RivalView`).
5. `Net.onMessage()` pasa el mensaje por `reducir(estado, mensaje, ahora)` (`pantalla.ts`), una función pura que produce un objeto `Pantalla` nuevo; `onCambio` en `main.ts` repinta la escena (o cambia de escena) y dispara sonidos y perfil.

## B.2 Decisiones de arquitectura y justificación

| Decisión | Justificación | Dónde se ve |
|---|---|---|
| **Autoridad en el servidor.** El árbitro genera los pods, conoce la solución, cronometra y decide. | Evita trampas y hace el resultado verificable. En el duelo en línea la solución nunca viaja en un mensaje al cliente: el cliente manda su montaje y recibe un veredicto. | `cliente/src/placa.ts` («El cliente no decide si está bien: traduce los cables al montaje que entiende el árbitro»), `vista.ts` |
| **Photon solo transporta.** | Photon Realtime reenvía mensajes entre dos clientes y un anfitrión; no ejecuta lógica de juego. Se evita escribir y operar un servidor WebSocket propio y se aprovechan salas y lista de salas. El árbitro solo hace conexiones salientes (WSS:443): no hay puertos de juego abiertos en la VM. | `spike/src/transport/transport.ts`; `PUBLICAR.md` §2 |
| **TypeScript compartido cliente-árbitro.** | El protocolo (`spike/src/protocol.ts`), el motor de circuitos y el generador se escriben una vez y los importan ambos lados (el cliente importa `../../spike/src/...`). Un cambio de protocolo rompe la compilación en los dos sitios. | `cliente/src/net.ts` líneas 1-8 |
| **Sin React.** | El juego es un lienzo Phaser con escenas; no hay formularios ni árboles de componentes que justifiquen React. Menos dependencias y un solo modelo de render. | `cliente/package.json` (única dependencia: `phaser`) |
| **Sin cuentas de alumno.** | Menos fricción y menos datos personales: el jugador elige un alias (1 a 12 caracteres) y el perfil vive en su dispositivo. Un enlace con `?alumno=<id>` permite, opcionalmente, resolver el nombre desde la base docente. | `perfil.ts`, `alumno.ts` |
| **Determinismo por semilla.** | Los dos jugadores reciben la misma secuencia de pods; una partida se puede regenerar y auditar con su semilla. Un validador comprueba 10 000 sorteos por nivel. | `spike/src/engine/generador.ts`, `npm run validar:sorteos` |
| **Lógica pura separada del dibujo.** | Casi cada módulo del cliente tiene una parte pura (sin Phaser) con prueba unitaria y otra que solo dibuja. | encabezados de `pantalla.ts`, `vista.ts`, `multimetro.ts`, `placa3.ts` |

**Limitación que conviene declarar.** En **práctica, tutorial y duelo contra bot** el árbitro corre dentro del navegador (`practica.ts` y `contraBot.ts` importan `Arbiter` y `generar`), por lo que el motor y el generador viajan en el paquete JS. Allí no hay rival humano ni ranking en juego; el principio «la solución no viaja» se aplica de forma estricta al **duelo en línea**, donde el árbitro es el de la VM.

### Alternativas descartadas

| Alternativa | Motivo del descarte |
|---|---|
| **Arduino / hardware físico** | Exige material por alumno y complica la demo; el objetivo educativo se cumple con circuitos simulados. Decisión registrada: «Sin Arduino» (`handoff.md` línea 86). |
| **React (con NestJS, Socket.IO y Redis)** | Fue el stack del borrador inicial (decisión A6 en `decisiones-circuitsync.md`, 11/10/2026, que decía «No se adoptan Phaser ni Photon salvo que el tutor lo pida»); se reemplazó por Phaser + Photon al validarlo con el tutor. |
| **Dos equipos reales (por equipos)** | Se sustituyó por un duelo individual 1v1, que el tutor avaló: menos coordinación y partidas más cortas, con cada pod trabajando una mecánica. |

(Fechas y aval provienen de los documentos de decisiones del proyecto; no se contrastaron con otra fuente.)

## B.3 Estructura de carpetas del repositorio

| Carpeta / archivo | Contenido |
|---|---|
| `cliente/` | Cliente web (Phaser 4 + TypeScript + Vite). `src/` código, `test/` pruebas Vitest, `public/` arte, música y `staticwebapp.config.json`, `scripts/` (copiar arte, generar fuente), `dist/` resultado del build, documentos de demo (`DEMO-GUION.md`, `DEMO-PLAN-B.md`, `ENSAYO-DEMO.md`) y carpetas `capturas-*` (evidencia de pruebas visuales). |
| `spike/` | Lado Node: `src/protocol.ts` (contrato de mensajes), `src/arbiter/` (árbitro y penalizaciones), `src/engine/` (motor de circuitos DC, generador de pods, medición, placa del nivel 3), `src/transport/` (Photon y relé local), `src/docente/` (almacén JSON/CSV, analítica, retención), `src/sim/` (bot y duelos simulados), `src/bench/` (latencia), `test/`, `deploy/` (guía de Azure y servicio systemd), `seguridad/` (postura y escaneos), `DOCENTE-CONTRATO.md`, `MEDIR-LATENCIA.md`. |
| `arte/` | Kit de arte pixel (generador, atlas, piezas, pods, placas, UI). El cliente lo copia a `cliente/public/arte` con `npm run arte`. |
| `diseno-taller/` | Prototipos y diseño del taller (Figma v4; los textos del prototipo v3 se reutilizan en el cliente). |
| `propuestas/` | Propuestas de arte, música y objetos, con ficha y recomendaciones. |
| `exportacion-datos/` | Descripción de la exportación de datos del juego (`EXPORTACION-DATOS.md`). |
| `documentacion-comite/` | Esta documentación para el comité. |
| `cronograma/`, `Musica/` | Cronograma del proyecto y música fuente. |
| `juego/` | Material del diseño anterior (histórico; no es el cliente actual). |
| `.github/workflows/ci.yml` | Integración continua. |
| `decisiones-circuitsync.md`, `handoff*.md`, `Anteproyecto_*.docx`, `Documento-Diseno-Videojuego.docx` | Decisiones, notas de traspaso y documentos académicos. |
| `graphify-out/` | Grafo de conocimiento del código (herramienta de apoyo; no es parte del producto). |

## B.4 El cliente

### Tecnologías y versiones (`cliente/package.json`)

| Elemento | Versión declarada |
|---|---|
| Phaser (motor de juego 2D) | ^4.2.1 (única dependencia de ejecución) |
| TypeScript | ^7.0.2 |
| Vite (empaquetador y servidor de desarrollo) | ^8.3.4 |
| Vitest (pruebas) | ^5.0.5 (ejecutado: v5.0.5) |
| Node en CI | 22 |
| `photon-realtime` | 4.4.0 según el README del árbitro; se instala desde `spike/` y el cliente lo usa a través de `spike/src/transport/photon.ts` |

Scripts: `dev`, `build` (`tsc --noEmit && vite build`), `preview`, `test` (`vitest run`), `typecheck`, `arte`.

### Patrón de escenas Phaser

Hay **una sola fuente de verdad en pantalla**: el objeto `Pantalla` que produce `reducir()` (`pantalla.ts`) a partir de los mensajes del árbitro. Cada escena es una subclase de `Base` con un método `pintar(Pantalla)`. Cuando cambia la fase (`entrar, sala, cuenta, taller, carrera, podio, fin`), `main.ts` busca la escena asociada (`ESCENA`) y la inicia; si ya está activa, solo la repinta. La red decide cuándo se cambia de escena; las escenas no toman decisiones de juego.

| Escena (fase) | Archivo | Función |
|---|---|---|
| Intro | `intro.ts` | Intro de unos 21 s en seis viñetas; se puede omitir. |
| Entrar (menú «Hangar de reparación») | `main.ts` + `inicio.ts` | Alias, lista de salas, duelo, práctica, aprender, logros. |
| Sala | `main.ts` | Código de sala, compartir, botón «Listo»; precarga el arte del Taller. |
| Cuenta | `main.ts` | Cuenta regresiva 3-2-1. |
| Taller | `taller.ts` (+ tableros) | Pantalla principal de juego: cuatro zonas, multímetro, cola de pods. |
| Carrera | `carrera.ts` | Carrera final que solo celebra un resultado ya decidido. |
| Podio | `carrera.ts` + `podio.ts` | Podio y «qué repasar». |
| Fin | `main.ts` | Pantalla de fin simple (por ejemplo, abandono). |
| Aprender / tutoriales | `tutorial.ts` sobre el Taller | Mini-tutoriales guiados, uno por mecánica. |

### Tabla «archivo → qué hace» (todos los archivos de `cliente/src/`)

`cliente/src/` contiene 38 archivos TypeScript y `atlas.json`. Las carpetas `scenes/` y `assets/` existen pero están vacías.

**Arranque y estado**

| Archivo | Qué hace |
|---|---|
| `main.ts` | Punto de entrada: configura Phaser (360×640 lógico, escalado FIT), define las escenas Entrar, Sala, Cuenta y Fin y enlaza `Net.onCambio` con escenas, sonido, música y perfil. |
| `pantalla.ts` | Lógica pura: tipo `Pantalla`, `reducir()` (mensajes del árbitro a estado), validación de alias y código de sala. |
| `vista.ts` | Lógica pura de una zona: textos, aguja y consejos a partir de `ZonaView` y veredicto; sin cifras eléctricas. |
| `relojJuego.ts` | Reloj de partida pausable (ver más abajo). |

**Red y transporte**

| Archivo | Qué hace |
|---|---|
| `net.ts` | Clase `Net`: envía mensajes, mantiene el estado, reconecta, elige transporte (`crearTransporte`), arranca práctica, bot y tutorial y traduce errores de unión a avisos. |
| `practica.ts` | `PracticaTransport`: transporte que aloja un árbitro local para práctica y tutorial. |
| `contraBot.ts` | `ContraBotTransport`: árbitro local más un bot rival (dificultad configurable) para «jugar solo». |
| *(de `spike/src/transport/`)* | `PhotonTransport` (Photon Cloud), `LocalTransport` (relé WebSocket) e interfaz `Transport`. |

**Pantallas y escenas**

| Archivo | Qué hace |
|---|---|
| `inicio.ts` | Menú «Hangar de reparación»: perfil, salas abiertas, selección de nivel y dificultad del bot. |
| `intro.ts` | Escena de intro en viñetas. |
| `taller.ts` | Escena Taller (la más grande, 1554 líneas): pod, pestañas de zonas, humo, cola, HUD, multímetro, guías y mejoras. |
| `carrera.ts` | Escenas Carrera y Podio. |
| `podio.ts` | Lógica pura del podio y de la carrera: textos y datos a partir del `End`. |
| `puerta.ts` | Mini-pantalla entre pods con una pregunta de un toque (resistencia o tensión); saltable y sin penalización. |
| `recompensas.ts` | Paneles de «Recompensas» e «Insignias» dibujados sobre la escena. |

**Taller, tableros y piezas**

| Archivo | Qué hace |
|---|---|
| `tablero.ts` | Placa 4×4 en Phaser (Cabina y Turbina): piezas arrastrables y cables rectos. |
| `placa.ts` | Lógica pura de la placa 4×4 y traducción de cables al montaje que entiende el árbitro. |
| `tablero3.ts` | Protoboard del nivel 3 «Experto» en Phaser: gavetas por tipo, giro y movimiento de piezas, medición con multímetro. |
| `placa3.ts` | Lógica pura y geometría de la protoboard del nivel 3. |
| `arrastre.ts` | Arrastrar y soltar piezas con «fantasma»; lee eventos de `window`; el toque corto sigue funcionando. |
| `colores.ts` | Código de colores de resistencias y marcado de fusibles (nivel 3). |
| `mejoras.ts` | Catálogo de mejoras que se eligen entre pods (solo en práctica). |
| `sabotaje.ts` | Textos, estado vigente y humo de los sabotajes; el árbitro concede y aplica, el cliente muestra. |

**Multímetro**

| Archivo | Qué hace |
|---|---|
| `multimetro.ts` | Textos y aguja a partir de la `Medida` del árbitro; tiempo de medir; ayuda de primera vez. |
| `puntas.ts` | Animación de las dos puntas (rojo = positivo, negro = común) en función del tiempo. |

**Tutorial y guías**

| Archivo | Qué hace |
|---|---|
| `tutorial.ts` | Mini-tutoriales: cada paso pide una acción y avanza solo cuando el estado del juego la confirma. |
| `velo.ts` | Calcula las franjas que oscurecen la pantalla salvo el foco del tutorial. |
| `mano.ts` | Mano animada pixel (gestos tocar y arrastrar) que señala qué hacer. |
| `chispa.ts` | Mascota-guía «Chispa» (pixel art por código, cuatro expresiones) y mensajes del menú. |

**Perfil y progresión**

| Archivo | Qué hace |
|---|---|
| `perfil.ts` | Perfil local por alias: XP, rango, nivel desbloqueado, insignias, récords; lectura y guardado en `localStorage`. |
| `logros.ts` | Presentación de logros (no cambia datos). |
| `progreso.ts` | Fases del tutor (acción, progreso, recompensa) y puntuación; mapeo PROVISIONAL según su encabezado. |
| `dominio.ts` | Aciertos y fallos por concepto del podio y estrellas por concepto. |
| `alumno.ts` | Resolución opcional del alumno desde la base docente (`?alumno=<id>`). |

**Audio**

| Archivo | Qué hace |
|---|---|
| `audio.ts` | Efectos sintetizados con Web Audio (sin archivos), mudo y volumen. |
| `musica.ts` | Música por escena (sintetizada con un planificador) y turbina de la carrera. |

**Arte y sprites**

| Archivo | Qué hace |
|---|---|
| `arte.ts` | Carga del kit de arte (PNG sueltos, fuente pixel) y atajos de dibujo (`img`, `marco`, `letras`). |
| `sprites.ts` | Decide qué sprite pinta cada cosa del Taller a partir de las claves de `atlas.json`. |
| `atlas.json` | Tabla de sprites generada por `npm run arte`. |

### Motor de render del circuito en el cliente

No existe un simulador eléctrico en el cliente para el duelo: **el cliente no calcula tensiones ni corrientes**. El circuito se dibuja con sprites (`sprites.ts`, `arte.ts`) y el comportamiento lo determina el árbitro (`spike/src/engine/circuit.ts`, motor de circuitos DC). La vista solo muestra etiquetas impresas en las piezas y la aguja del multímetro a partir de la `Medida`. Las excepciones son práctica, tutorial y bot, donde el mismo motor se ejecuta localmente (ver la limitación en B.2).

### Cómo el cliente representa el estado sin conocer la solución

- El protocolo envía al cliente `PodView` (circuito visible de cada zona, sin solución) y `RivalView`; `reducir()` los transforma en `Pantalla` (`pantalla.ts`).
- Lo que el jugador manda es su **montaje**; lo que recibe es un **veredicto** (`correcto` u otros) o una `Medida`. `vista.ts` los convierte en texto y aguja sin cifras eléctricas (amperios, voltios medidos).
- La carrera final y el podio «solo celebran»: el ganador ya viene decidido en el mensaje `end` del árbitro (`carrera.ts`, `podio.ts`).
- El dominio por concepto cuenta mensajes del árbitro en el cliente (`dominio.ts`): +1 acierto por cada zona de un pod despachado y +1 fallo por cada veredicto distinto de «correcto».

(No se auditó línea por línea que `PodView` carezca de todo dato de la solución; la afirmación se apoya en los encabezados del código y en el diseño del protocolo. Pendiente: revisión de seguridad del contenido de cada mensaje, ver `spike/SEGURIDAD-AUDITORIA.md`.)

### Reloj de juego pausable (`relojJuego.ts`)

`ahoraJuego()` es como `Date.now()` pero resta el tiempo acumulado en pausa. `pausarJuego(true)` se activa mientras está abierta la guía «NUEVO». **Solo funciona en solitario**: en el duelo en línea el reloj nunca se pausa (`Net.enLinea`), y el árbitro de la VM lleva su propio cronómetro de 12 minutos (`MATCH_LIMIT_MS`). `Net` usa este reloj para sellar `t0` en cada mensaje.

### Persistencia local (`localStorage`)

Todo el acceso está dentro de `try/catch`; si el navegador no deja escribir (modo privado, cuota), se usa solo memoria de la página.

| Clave | Qué guarda | Archivo |
|---|---|---|
| `circuitsync.perfil.<alias>` | Perfil en JSON: XP, partidas, ganadas, pods, limpios, nivel desbloqueado, insignias, tutoriales vistos, dominio por concepto, récords, oleadas, totales, último fin y `alumnoId` | `perfil.ts` |
| `circuitsync.alias` | Último alias usado en el dispositivo | `perfil.ts` |
| `circuitsync-mudo`, `circuitsync-volumen` | Silencio y volumen del audio | `audio.ts` |
| `circuitsync.nivelbot`, `circuitsync.dificultad` | Nivel y dificultad elegidos para jugar contra el bot | `inicio.ts` |
| `circuitsync.ayudaMultimetro.<alias>` | Cuántas veces se ofreció la ayuda del multímetro | `multimetro.ts` |
| `circuitsync.primerosPasos.<alias>` | Si el alumno ya vio el tutorial básico | `tutorial.ts` |

`cargarPerfil` valida lo leído y descarta valores no válidos. El perfil **no contiene datos personales** salvo el alias y, si se usó el enlace docente, un identificador de alumno de hasta 40 caracteres. Límite conocido: el perfil vive en un solo dispositivo y se pierde si se borra el almacenamiento del navegador.

### Manejo de errores y reconexión

- **Reconexión** (`Net.reconectar`, `net.ts`): si se cae el transporte durante una sala, muestra «Conexión perdida: reconectando…» y reintenta entrar a la misma sala con el mismo alias hasta 60 veces, una cada 5 s (5 min, igual que `RECONNECT_MS` del árbitro). Al volver envía de nuevo `hello` y el árbitro responde con el estado. Si se agotan los intentos, regresa al menú con «No se pudo reconectar a la sala».
- **Errores al entrar** (`avisoDeJoin`): sala inexistente o llena, sala cerrada, App ID o región inválidos y falla de conexión se traducen a mensajes comprensibles sin exponer valores de configuración.
- **Lista de salas**: la consulta tiene tiempo límite de 5 s y nunca rechaza; en falla muestra un aviso y libera la conexión del lobby.
- **Sin transporte válido** (por ejemplo, Photon sin App ID): `main.ts` instala un transporte nulo; la práctica sigue funcionando y entrar al duelo avisa que no hay sala.
- **Abandono**: `abandonar()` avisa al árbitro (el rival gana) y cierra limpio; `salir()` cierra y vuelve al menú.
- **Recarga de página**: si se recarga en plena partida se pierde el conteo de dominio acumulado hasta ese momento (límite declarado en `dominio.ts`). Pendiente de verificar: si tras una recarga en un duelo en línea se puede volver a la sala; el cliente no guarda la sala en disco, solo reconecta dentro de la misma carga de página.

## B.5 Pruebas del cliente

- **Framework:** Vitest 5.0.5 (`npm test` = `vitest run`).
- **Resultado real**, ejecutado el 9-nov-2026 con `npx vitest run` en `cliente/`: **31 archivos de prueba, 414 pruebas, todas pasan** (unos 8 s).
- **Qué cubren** (`cliente/test/`): red y transporte (`net`, `medirCosteTransport`), lógica de pantalla y vista (`pantalla`, `vista`, `progreso`, `podio`), placas y tableros (`placa`, `placa3`, `nivel3`, `arrastre`), multímetro (`multimetro`, `puntas`), tutorial y guías (`tutorial`, `guia`, `velo`, `mano`, `chispa`, `puerta`, `puertaDibujo`, `intro`), práctica y bot (`practica`, `contraBot`, `mejoras`, `sabotaje`), perfil y progresión (`perfil`, `dominio`, `logros`, `alumno`), audio, sprites y reloj de juego.
- **Qué no cubren:** el dibujo real de Phaser en un navegador (salvo `puertaDibujo.test.ts`); la validación visual se hizo con capturas manuales (carpetas `cliente/capturas-*`). El CI no hace pruebas de extremo a extremo contra Photon Cloud: usa un App ID ficticio solo para comprobar que el build de producción compila.
- **Integración continua** (`.github/workflows/ci.yml`): en cada push a `audio` o `main` y en cada pull request a `main`, el job «Cliente» ejecuta `tsc --noEmit`, `npm test` y dos builds (transporte local y transporte Photon con App ID ficticio). El job «Spike» ejecuta lint, `tsc` y las pruebas del árbitro. (Las pruebas del árbitro no se ejecutaron para esta sección; el README de `spike/` cita 99 pasadas y 1 omitida.)

## B.6 Configuración y variables de entorno del cliente

`cliente/.env.example` define tres variables, que se copian a `cliente/.env.local` (ignorado por git):

| Variable | Significado | ¿Público o secreto? |
|---|---|---|
| `VITE_PHOTON_APP_ID` | App ID de Photon Realtime | **Público por diseño**: viaja dentro del JS del cliente, pero no se versiona. En el árbitro (`PHOTON_APP_ID`) se trata como dato de configuración protegido. Debe ser el mismo en ambos lados. |
| `VITE_PHOTON_REGION` | Región de Photon (vacío = `us`) | Público; debe coincidir con `PHOTON_REGION` del árbitro. |
| `VITE_TRANSPORT` | `photon` o `local`; vacío = Photon si hay App ID, si no relé local | Público. |

El código lee además `VITE_DOCENTE_URL` (`alumno.ts`), que **no figura en `.env.example`**: base opcional para resolver `?alumno=<id>`; si falta o falla se usa el alias local.

Todo lo que empieza por `VITE_` queda incrustado en el paquete, de modo que **ningún secreto** (claves SSH, tokens de despliegue, `arbitro.env`) debe usar ese prefijo; esos viven solo en la VM o en el portal de Azure.

Cabeceras de producción (`cliente/public/staticwebapp.config.json`): política CSP restrictiva (`default-src 'self'`; `connect-src` limitado a dominios WSS de Photon), `X-Frame-Options: DENY`, HSTS, `Permissions-Policy` que deshabilita cámara, micrófono y geolocalización, y caché inmutable de un año para `/assets/*`. Cada build escribe `dist/version.json` con commit, fecha y versión de protocolo (`protocolo: 2`).

## B.7 Rendimiento y límites conocidos

**Tamaño del build** (medido en `cliente/dist`, generado el 9-nov-2026, commit `40f50dd` según `version.json`; 253 archivos):

| Recurso | Tamaño |
|---|---|
| JavaScript único (`dist/assets/index-*.js`) | 1 767 541 bytes (unos 1,69 MiB); **469 167 bytes (unos 458 KiB) comprimido con gzip** |
| Arte (`dist/arte`, PNG sueltos) | unos 508 KB |
| Música (`dist/musica`) | unos 3,1 MB |

El JS incluye Phaser, `photon-realtime`, el motor y el árbitro local de práctica; no hay división en trozos. El arte del Taller (unos 244 PNG) se precarga en la escena Sala antes de «Listo», para que la cuenta regresiva no arranque con el cliente aún cargando (`main.ts`).

**Resolución:** el lienzo lógico es de **360×640** (`W`, `H` en `main.ts`) con `Scale.FIT` y centrado, de modo que se ajusta a cualquier pantalla. Los comentarios de `taller.ts` y los documentos de diseño hablan de móvil **360×800** y escritorio 1440×900, mientras que el código de arranque vigente declara 640 de alto. Esta diferencia queda **por conciliar**: confirmar con el equipo la cifra oficial antes de citarla ante el comité.

**Límites conocidos**
- Latencia: el árbitro en Virginia redujo el p95 de unos 199 ms a unos 100 ms (según las notas del proyecto); el requisito formal RNF-02 es 150/250 ms. No se volvió a medir para esta sección.
- Capacidad: `MAX_SALAS` = 6 salas simultáneas por defecto; cada sala consume 3 CCU de Photon (árbitro y dos jugadores).
- Un único árbitro en una VM: no hay alta disponibilidad; si cae, se pierden las salas en curso.
- Los datos docentes están en archivos de la VM; no hay base de datos, API ni panel (Supabase: **No implementado**).
- Perfil y progreso solo en el navegador del alumno (se pierden al borrar datos o cambiar de dispositivo).
- Audio sintetizado marcado PROVISIONAL; rangos, insignias y fases del tutor marcados PROVISIONAL en `perfil.ts` y `progreso.ts`.
- Paquete JS de unos 458 KiB comprimido más unos 3,6 MB de música y arte: aceptable con WiFi; no se midió con una red móvil limitada.
