# CircuitSync: documento técnico unificado para el comité de tesis

**Proyecto:** CircuitSync, *serious game* 1 contra 1 de electrónica básica (tesis, UDLA).
**Uso:** material de estudio del tesista para responder al comité en la defensa de avance del **sábado 14-nov-2026**.
**Fecha de corte:** 9-nov-2026, rama `audio`, protocolo 2.
**Origen:** unifica las secciones A a F de `documentacion-comite/` (escritas por separado), sin duplicar contenido, con las contradicciones entre ellas resueltas contra el código o marcadas «[Verificar: …]», y con una verificación por muestreo en el código real (Anexo D).

**Convenciones.** «No implementado» = no existe en el repositorio. «Pendiente» = planificado y sin terminar. **(confirmar)** = depende de algo que no se pudo verificar aquí. **(no hacer afirmaciones)** = no existe o no hay evidencia: no presentarlo como hecho. «[Verificar: …]» = contradicción o dato que el código no permite cerrar. Rutas: «cliente» = `cliente/src`, «motor» = `spike/src/engine`, «árbitro» = `spike/src/arbiter`.

---

## Resumen ejecutivo

**Qué es.** CircuitSync es un juego de navegador (móvil o escritorio, sin instalación ni cuentas) en el que dos estudiantes compiten como mecánicos de un taller espacial: reparan 5 pods con fallas eléctricas reales eligiendo, arrastrando y midiendo piezas. Nunca escriben fórmulas: un motor de circuitos de corriente continua calcula por detrás. Público: Computación Ubicua (ISWZ2401, UDLA), tema «Electrónica Básica».

**Cómo funciona.** Tres piezas: el **cliente** (Phaser 4 + TypeScript, sitio estático en Azure Static Web Apps), **Photon Realtime** (solo transporta mensajes por WSS 443) y un **árbitro autoritativo** en Node 22 en una VM de Azure en Virginia, que genera los pods por semilla, conoce la solución, cronometra y decide al ganador. La solución y la semilla nunca viajan al cliente en el duelo en línea. Los datos para el docente se guardan hoy en **archivos JSON y CSV** en la VM.

**Qué está hecho (verificado en el repositorio).** Duelo 1v1 en línea con salas por código, lista de salas y partida rápida; Jugar solo contra bot (3 dificultades); Práctica y 13 mini-tutoriales; 4 niveles de menú (FÁCIL, NORMAL, PROGRESIVO, EXPERTO) y 12 mecánicas jugables; multímetro con tensión y continuidad; penalizaciones, racha, sabotajes, carrera final y podio con «Qué repasar»; XP, rangos, insignias y naves en el navegador; registro por intento en CSV, retención de 12 meses; despliegue en Azure con dominio propio y CI en GitHub Actions.

**Cifras reales (9-nov-2026).**

| Indicador | Valor | Fuente |
|---|---|---|
| Pruebas cliente | 31 archivos, **414 / 414** pasan | `npx vitest run` en `cliente/` |
| Pruebas árbitro | 23 archivos, **277 pasan + 1 omitida** (278) | `npx vitest run` en `spike/` |
| Total | **691 pasan, 1 omitida** (no los «99» del README) | Cap. 6 |
| CI | Workflow `ci.yml`: 13 de 13 ejecuciones exitosas en la muestra de 15; 80–104 s | API pública de GitHub |
| Latencia (RNF-02: p95 ≤ 150 / 250 ms) | p95 ≈ 199 ms con árbitro en el PC del desarrollador; **≈ 105 / 102 ms** con árbitro en un Codespace de Virginia | `MEDIR-LATENCIA.md`, 23-oct. **Medido desde la red de casa, no desde la UDLA; 1 duelo y pocas muestras** |
| Bundle JS | 1 767 541 bytes (≈ 458 KiB con gzip); 246 PNG (≈ 508 KB); música ≈ 3,1 MB | `cliente/dist`, commit 40f50dd |
| Versiones desplegadas | **Cliente v15** (40f50dd, 9-nov); **árbitro v14** (6996815, 6-nov) | `spike/deploy/PUBLICAR.md` |
| Sin desplegar | Commits f89a7f2 y aca7bff (fusibles en la medición del árbitro; nombres de niveles, tutorial Placa EXP., podio) | [Verificar: si ya se publicaron] |
| Capacidad | `MAX_SALAS` = 6 duelos (18 de 20 CCU de Photon gratuito) | `spike/src/serve.ts` |

**Qué falta.** Panel docente y su API (**No implementado**; contrato escrito), base de datos **Supabase** (**no está en el repositorio; depende del compañero**, confirmar), identificación del alumno (`alumnoId`) en el protocolo, Lote 2 (Normal/Experto más difíciles, PROTOCOL_VERSION 3), medición de latencia desde la UDLA (SCRUM-179), validación con 8 estudiantes (22 y 29-ene-2027) y evaluación ISO 25010.

**Avance honesto (método del cap. 7).** Ponderado por entregables (juego 50 %, backend/panel 20 %, documento y validación 30 %): **47–58 %, punto medio ≈ 52 %**; al 14-nov, ≈ 52–54 %. El **60 %** solo se cumple contando **incidencias de Jira cerradas** (61 de 102 = 59,8 %) o **funcionalidad de requisitos implementada** (60 %). Frase recomendada: «el 60 % de las incidencias está cerrado y el 60 % de la funcionalidad implementada; el avance ponderado del proyecto ronda el 50 %, porque lo pendiente es poco en número pero grande en esfuerzo».

---

## Índice

- Resumen ejecutivo
- 1. Visión y funcionalidad del juego
- 2. Arquitectura del sistema
- 3. El cliente
- 4. Backend: árbitro, protocolo (API de juego), motor y API docente prevista
- 5. Datos, base de datos y privacidad
- 6. CI/CD, infraestructura, despliegue y calidad
- 7. Avance, riesgos y plan
- Glosario
- Anexo A. Mapa de archivos
- Anexo B. Preguntas del comité
- Anexo C. Guion de 60 segundos
- Anexo D. Verificación por muestreo
- Anexo E. Contradicciones entre secciones y cómo se resolvieron
- Anexo F. Correcciones pendientes antes de la defensa

(Las secciones originales A–F se distribuyen así: A → cap. 1; B → caps. 2 y 3; C → cap. 4 y parte del 5; D → cap. 5; E → cap. 6; F → cap. 7 y anexos B y C.)

---

## 1. Visión y funcionalidad del juego

### 1.1 Propósito pedagógico y público

**Qué es.** Un *serious game* de navegador en el que dos estudiantes compiten 1 contra 1 como mecánicos de un taller espacial: llegan pods averiados y gana quien despacha antes sus 5 pods reparados. Cada pod trae una o varias fallas eléctricas reales (por ejemplo, un LED que se quemaría sin resistencia) que se resuelven eligiendo, arrastrando y midiendo piezas; no hay que escribir fórmulas, el motor de circuitos las resuelve por detrás (`cliente/DEMO-GUION.md`; decisión del giro 1v1 del 15-oct).

**Público objetivo.** Estudiantes de Computación Ubicua (ISWZ2401, UDLA), cuyo sílabo trata «Electrónica Básica» en la semana 7. El guion de la demo aclara con honestidad que el sílabo no nombra resistencias ni ley de Ohm; el juego cubre un tema de apoyo (código de colores, serie y paralelo, protoboard, multímetro).

**Objetivos de aprendizaje** (frases del guion; conceptos del podio en `cliente/src/podio.ts`, `CONCEPTO`):

| Tema | Qué debe entender el estudiante | Dónde se practica |
|---|---|---|
| Resistencia y LED | Una resistencia limita la corriente del LED: ni lo quema ni lo deja apagado | Radar, Cabina, Protegido, Combinar |
| Ley de Ohm (sin cálculo) | El valor justo depende de la batería y del LED (10 a 20 mA); serie suma, paralelo reparte | Radar, Combinar, Divisor, Protegido |
| Fusible | Aguanta el consumo normal y corta la falla; en Experto se elige por tamaño, marca (F rápido, T lento) y color | Reactor |
| Continuidad | Con la pieza fuera y sin tensión, el multímetro dice si la corriente pasa; sirve para hallar la pieza muerta | Pieza muerta (cadena) |
| Tensión | Cuánta batería cae en cada pieza; el divisor reparte la tensión | Multímetro, Divisor, Protegido |
| Serie y paralelo | Dos luces en paralelo: si una falla, la otra sigue; el interruptor va en serie con la carga | Cabina (luces), Turbina (interruptor) |

**Por qué un serious game 1v1.** (a) El tutor avaló el 1 contra 1 como paso simple antes de complicarlo (Teams, 14-oct-2026). (b) El taller virtual quita el riesgo y el costo del hardware: «quemar» una pieza solo cuesta tiempo, sin vidas ni energía (`penalties.ts`). (c) La competencia con rival humano o bot motiva la repetición. (d) El árbitro es autoritativo: la solución nunca viaja al cliente en el duelo en línea y no se puede hacer trampa declarando victoria (cap. 4.4).

### 1.2 Flujo completo del jugador

1. **Abrir el enlace** (`https://juego.circuitsyncjuego.com`). Sin registro ni contraseña.
2. **Intro** de unos 21 s: 6 viñetas de 3,5 s. Un toque avanza, SALTAR va al menú; `?intro=0` la omite; desde el menú se vuelve a ver con INTRO (`intro.ts`).
3. **Menú «Hangar de reparación».** Título, la mejor nave desbloqueada, placa de perfil (rango, barra de XP, insignias), botones JUGAR, APRENDER, LOGROS, enlaces PRIVACIDAD e INTRO, botón de silencio y la mascota Chispa con consejos cada 6 s (`inicio.ts`).
4. **JUGAR.** Se escribe el **alias** (1 a 12 caracteres; se recuerda en el dispositivo) y se elige JUGAR SOLITARIO o JUGAR MULTIJUGADOR.
5. **Solitario.** Se elige NIVEL (FÁCIL, NORMAL, PROGRESIVO, EXPERTO) y RIVAL (SUAVE, MEDIO, DURO). La primera vez por alias se ofrece «Primeros pasos» (saltable).
6. **Multijugador.** Código de sala de 6 caracteres y ENTRAR; o PARTIDA RÁPIDA (entra a la sala «esperando» más llena, con filtro de nivel); o una tarjeta de la lista de salas abiertas (se actualiza cada 4 s; 3 por página). `?sala=CODIGO` abre multijugador con el código puesto. Con dos jugadores y ambos «Listo» empieza la **cuenta atrás de 3 s** (`COUNTDOWN_MS` = 3000).
7. **Taller.** Cada pod se revisa por **zonas** (pestañas Radar, Cabina, Turbina, Reactor; de 1 a 4 según el pod). En cada zona se arrastra una pieza al hueco rojo, se puede medir con el multímetro y se pulsa **CHECK** (luz verde, ámbar o rojo). Con todas las zonas reparadas, el pod se despacha y entra el siguiente. El HUD muestra «Pod n/5», casillas de progreso, llamas de racha, reloj, estado del rival y Salir (`taller.ts`, `vista.ts`, `progreso.ts`).
8. **Fin de partida.** Al despachar 5 pods o al acabarse el tiempo (1.7). En duelo y Jugar solo sigue la **carrera final**: el ganador ya lo decidió el árbitro; la carrera solo celebra y el azar solo elige qué pod luce (`carrera.ts`). Un toque la salta.
9. **Recompensas.** XP ganada, rango, barra y una tarjeta por novedad (nave, habilidades, insignias); respeta movimiento reducido (`recompensas.ts`).
10. **Podio.** Los dos jugadores (ganador primero) con puntos, tiempo, pods, llamas y quemados, el motivo del resultado y **«Qué repasar»**: hasta 2 conceptos ligados a las zonas con más fallos, «+N más» si hay más, y el pod más lento (`podio.ts`).

### 1.3 Modos de juego

| Modo | Dónde corre el árbitro | Reglas principales |
|---|---|---|
| **Multijugador 1v1** | Servidor Node en Azure; transporte Photon | 5 pods, reloj de 12 min, sabotajes, carrera y podio. El nivel lo fija el árbitro (por defecto «mixto» = PROGRESIVO), no el perfil del jugador |
| **Solitario contra bot** | En el navegador, mismo código del árbitro (`ContraBotTransport`) | Mismo juego, pods y fallas que el duelo; el bot ocupa el asiento B; sin sala ni CSV |
| **Aprender > Práctica** | En el navegador (`PracticaTransport`) | Sin rival ni límite de tiempo; selector FÁCIL/NORMAL/EXPERTO; «Puertas» y «Mejoras» |
| **Aprender > Mecánicas** | En el navegador | 13 mini-tutoriales y tabla de colores (1.8) |

**Rival bot** (`contraBot.ts`, `PERFILES_BOT`). Solo ve lo que ve un jugador y resuelve con el mismo motor; en la pieza muerta mide continuidad antes de reparar.

| Rival | Lectura inicial por pod | Espera entre acciones | Prob. de error | De los errores, prob. de quemar |
|---|---|---|---|---|
| SUAVE (`facil`) | 12 s | 7 a 13 s | 30 % | 30 % |
| MEDIO (`normal`) | 8 s | 5 a 9 s | 15 % | 20 % |
| DURO (`dificil`) | 5 s | 3,2 a 6 s | 5 % | 10 % |

Cada pod escala esos tiempos por un factor al azar de 0,8 a 1,25; las familias complejas (placa, divisor, combinar…) aumentan tiempo y error, de modo que ni DURO es imbatible. Un perfil nuevo arranca en FÁCIL con rival SUAVE.

**Práctica.** Selector FÁCIL/NORMAL/EXPERTO (no ofrece PROGRESIVO). Extras exclusivos: (a) **Puertas**: entre pods, una pregunta de 1 toque (leer una resistencia por bandas, qué marca el multímetro, serie y paralelo de 220 Ω, divisor), saltable y sin penalización; solo en práctica normal FÁCIL/NORMAL (`puerta.ts`); muestra «+10 · racha n» (no se verificó que sume XP). (b) **Mejoras** tras un pod limpio: se ofrecen hasta 3 al azar y se elige 1: Enfriamiento corto, Multímetro rápido, Escudo (salva la próxima quemada) y Doble puntos (`mejoras.ts`). (c) Al terminar una práctica de 5 pods, **carrera contra tu récord** y medallas por pod: oro si igualas o mejoras tu marca, plata hasta 1,25× y bronce hasta 1,5× (`perfil.ts`, `UMBRALES_MEDALLA`).

**Modo Oleadas** (práctica sin fin; termina con 3 quemadas, `QUEMADAS_OLEADAS` = 3): existe en el motor y el cliente, pero **ningún botón del menú lo abre**. Estado: implementado, sin acceso desde el menú.

### 1.4 Niveles

Cada partida tiene **5 pods**: los pods 1 a 3 tienen una sola zona y no piden cables; los pods 4 y 5 tienen de 1 a 4 zonas y usan cables/placa donde la familia lo pide. Cada zona se valida con el motor al generarse: **una única solución correcta que siga siéndolo con la batería ±5 %**. En duelo, el segundo jugador recibe pods equivalentes (mismas zonas y presupuesto de dificultad) con otras familias y valores, para que nadie copie (`podsRival`).

| Nivel (menú) | Interno | Pods 1 a 3 (una zona, sin cables) | Pods 4 y 5 (con cables) | Qué lo distingue |
|---|---|---|---|---|
| **FÁCIL** | 1 | Tres mecánicas distintas entre Resistencia LED, Cabina, Pieza muerta y Fusible | Luces e Interruptor, de 1 a 3 zonas; ambas deben aparecer | Pods sencillos, pocas piezas |
| **NORMAL** | 2 | Resistencia LED, Cabina, Fusible | Resistencia LED, Pieza muerta, Combinar, Luces, Interruptor, Protegido, Fusible, Divisor, de 1 a 4 zonas; deben aparecer Luces, Fusible y Pieza muerta | Más piezas y fallas |
| **PROGRESIVO** (el del duelo por defecto) | `mixto` | Como FÁCIL | Como NORMAL (al menos 3 familias de NORMAL distintas entre los dos pods) | Empieza fácil y sube |
| **EXPERTO** | 3 | Resistencia LED, Cabina, Fusible por tamaño | Radar, Cabina o Placa EXP., Protegido, Fusible por tamaño; Placa EXP. y Fusible por tamaño obligatorios | Resistencias solo por bandas de color; fusible por tamaño/marca/color |

Presupuesto de dificultad por pod (1 punto por resistencia/pieza muerta; 2 por cableado, fusible, divisor o protegido): tope 2 en pods 1–3 y 7 en pods 4–5 (`validarPartida`). Baterías sorteadas: 3,7, 4,5, 9 y 15 V (`VOLTS_SORTEO`), 6, 9 y 15 V en Protegido, 9 V fijos en luces, interruptor, fusible y divisor, 12 V en fusible por tamaño.

**Todos los niveles están abiertos desde el inicio** (`inicio.ts`: «TODOS LOS NIVELES ABIERTOS»); la antigua regla «terminar FÁCIL para abrir NORMAL» solo alimenta la insignia «Fácil completo» y los avisos «Fácil/Normal completo». `DEMO-GUION.md` §0.2 todavía habla de desbloquear EXPERTO por perfil: está desactualizado (Anexo F).

### 1.5 Catálogo de mecánicas (familias de pods)

Zonas: Radar, Cabina, Turbina y Reactor. Veredictos: correcto, poco, demasiado, «se quema», cortocircuito y, en la placa experta, «mal conectado». La validación la hace siempre el árbitro con el motor (`evaluar` en `motor/pods.ts`); el cliente solo pinta la luz.

| Mecánica (id) | Qué ve el jugador | Qué debe hacer | Cómo se valida |
|---|---|---|---|
| **Resistencia LED** (`led`, Radar) | Batería, LED apagado y hueco rojo; gaveta con 3 de 100, 220, 470 y 1000 Ω | Arrastrar la resistencia justa y pulsar CHECK | LED de 10 a 20 mA: correcto; menos «poco»; más «demasiado»; mucho más «se quema» |
| **2 LED** (`cabina`, niveles 1 y 2) | Resistencia común y dos LED en paralelo | Igual, para ambos LED | Igual con el peor LED; el 1000 Ω no se ofrece (no puede ser correcto) |
| **Pieza muerta / cadena** (`cadena`) | Cadena de 3 o 4 piezas en serie con UNA abierta por dentro | Medir con Continuidad cada pieza («No pasa» = muerta) y arrastrar el repuesto equivalente; la gaveta lleva 4 repuestos (con un distractor) | Jugada «hueco:repuesto»; correcto si el LED enciende en 10 a 20 mA. En FÁCIL en solitario solo deja medir continuidad |
| **Fusible** (`fusible`, Reactor) | Calefactor con fusible; opciones 0,5, 1 y 3 A | Elegir el que aguanta lo normal y corta la falla | Consumo normal 0,7 A; la falla pasa 2,5 A. 0,5 A corta lo normal («poco»); 3 A no corta y se quema el calefactor; 1 A correcto |
| **Luces** (`luces`, Cabina) | Placa con dos luces; montajes serie, paralelo o puente | Arrastrar piezas y cablear a los carriles + y − | Meta: paralelo. Serie da «poco»; puente da cortocircuito |
| **Interruptor** (`interruptor`, Turbina) | Placa con motor e interruptor | Cablear +, interruptor, motor y − en fila | Serie: el motor recibe al menos el 90 % de su corriente. En paralelo, cortocircuito |
| **Combinar** (`combinar`) | LED con dos resistencias de 220 Ω | «Una sola» (220), «En serie» (440) o «En paralelo» (110 Ω) | LED de 10 a 20 mA (sin solución con 15 V; usa 3,7, 4,5 o 9 V) |
| **Divisor** (`divisor`) | R1 impresa (220, 470 o 1000 Ω) y R2 por elegir; salida a un Arduino | Elegir R2 para que el nodo medio quede entre 4 y 5 V | < 4 V «poco»; 4–5 V correcto; hasta 5,5 V «demasiado»; más, se quema el pin |
| **Protegido** (`protegido`) | Resistencia, diodo (0,7 V) y LED en serie | Elegir la resistencia | LED de 10 a 20 mA; con 6, 9 o 15 V |
| **Colores** (EXPERTO: `led`, `cabina`, `protegido`, `divisor`) | Resistencias **sin valor escrito**; solo bandas | Leer las 4 bandas con la tabla de Aprender | Igual que su familia; el multímetro tampoco muestra Ω |
| **Fusible por tamaño** (`fusible3`, EXPERTO) | Fusible de vidrio 5×20 o 6,3×32 (F/T) o de cuchilla (color = amperios); consumo impreso (0,9 × nominal correcto) | Elegir el valor justo; con motor (arranque) solo sirve un T | Corta la falla y aguanta lo normal; el F con motor se funde al arrancar |
| **Placa EXP.** (`placa3`, EXPERTO, Cabina en pods 4 y 5) | Protoboard de 4 filas × 10 columnas con rieles; tres gavetas (resistencias, LED rojo/verde/amarillo, diodo 1N4007, interruptor o pulsador, capacitor de 100 µF) con sobrantes | Resolver un enunciado con solo las piezas necesarias; 7 plantillas (encender un LED, con interruptor, dos resistencias, dos LED en serie, en paralelo, polaridad invertida, apagar solo el LED rojo) | Vale cualquier montaje que cumpla el objetivo; si no, «Mal conectado» (ámbar) sin decir qué conexión falla |

Familias presentes en el motor pero **no sorteadas** ni con tutorial: LED invertido (`invertido`) y circuito abierto (`abierto`).

### 1.6 El multímetro

**Dos modos.** TENSIÓN: cuánta batería cae en la pieza tocada (voltios, aguja y estado «Nada», «Parte», «Toda»). CONTINUIDAD: sin tensión y con la pieza quitada, «Cerrado» o «Abierto» (probador interno de 3 V con 1 kΩ, no funde fusibles). Nunca muestra corrientes ni la respuesta; la luz sale del mismo criterio físico que CHECK (verde, ámbar, rojo, gris si la medición no distingue) y lleva símbolos ✓ ! ✗ ? (`motor/medir.ts`, `multimetro.ts`).

| Regla | Detalle |
|---|---|
| Tensión | En cualquier punto del circuito montado, con la pieza puesta |
| Continuidad | Hay que **quitar la pieza** y tocar el hueco; excepciones: luces, interruptor y placa EXP. (con el montaje puesto) y la cadena (cada pieza aislada) |
| Pieza muerta en FÁCIL en solitario | Solo continuidad |
| Costo | No cuenta como intento ni como fallo, pero **toma tiempo**: **1 s en todos los modos**: tutorial, práctica, Oleadas, 1v1 y contra el bot (`MEDIR_MS`, `MEDIR_COMPETITIVO_MS`); sin escala por zona (`ESCALA_COSTE_MEDIR` queda en 1 / 1 / 1); el freno a medirlo todo es el CHECK fallido (2, 4, 8 s) |
| Ayuda de primera vez | Las 3 primeras veces por alias; Chispa la puede repetir |

### 1.7 Reglas del duelo (única tabla de referencia; el cap. 4 enlaza aquí)

Valores de `spike/src/arbiter/penalties.ts`, `arbiter.ts` y `serve.ts`, comprobados en el muestreo (Anexo D).

| Regla | Valor | Constante |
|---|---|---|
| CHECK sin cambiar la pieza | Rechazado («sin-cambios») | `canTest` |
| Enfriamiento por fallo (por zona) | 1.er fallo 2 s, 2.º 4 s, 3.º y siguientes 8 s; vuelve a 2 s en cada pod | `COOLDOWNS_MS` = [2000, 4000, 8000] |
| Pieza quemada o cortocircuito | Bloquea CHECK 4 s en todo el pod; tarjeta visible 3 s; pierde racha y bono; cuenta para el desempate | `BURN_BLOCK_MS` = 4000, `BURN_CARD_MS` = 3000 |
| Racha y bono | Tras 3 despachos seguidos sin fallar, el siguiente fallo espera la mitad (8→4, 4→2, 2→1; mínimo 1 s); un solo bono | `RACHA_BONO` = 3 |
| Pod limpio («llama») | Despachado sin fallos; +20 puntos | — |
| Sabotaje | Al 3.er pod limpio seguido, UNO al rival: humo 6 s, enfriamiento largo (+2 s al próximo fallo; armado 8 s) o sin pista 8 s; tipo al azar del árbitro | `SABOTAJE_LIMPIOS` = 3, `SABOTAJE_MS`, `LARGO_EXTRA_MS` = 2000 |
| Justicia del sabotaje | Máx. 1 por pod y 3 por partida recibidos; inmunidad de 20 s; nada si el rival va 2 o más pods atrás o está penalizado. No existe en la práctica. Ningún mensaje del cliente puede dispararlo | `SABOTAJE_MAX_PARTIDA` = 3, `SABOTAJE_INMUNE_MS` = 20 000 |
| Enfriamiento final | Acotado entre 1 y 10 s | — |
| Reloj | **12 min** («supuesto pendiente de confirmar con el tutor» en el código). El árbitro admite 1 a 30 min con `LIMITE_MIN`; la demo usa 5. Práctica sin límite; Jugar solo, 12 min | `MATCH_LIMIT_MS` |
| Victoria | El primero en despachar 5 pods. Al acabarse el tiempo: más pods; luego menos quemadas; si no, empate (`winner: null`) | `PODS_TO_WIN` = 5 |
| Abandono | Quien abandona pierde | — |
| Reconexión | El árbitro guarda el asiento **5 min**; el cliente reintenta 60 veces, una cada 5 s | `RECONNECT_MS` = 300 000; `REINTENTOS` = 60, `PAUSA_MS` = 5000 (`net.ts`) |
| Sala inactiva | Caduca a los 120 s sin actividad antes de jugar | `SALA_OCIOSA_MS` = 120 000 |
| Puntaje | 100 por pod + 20 por pod limpio − 10 por quemada, mínimo 0 (`progreso.ts`) | — |

**Sobre la reconexión:** el código dice 5 min; `spike/README.md`, `cliente/README.md` y `DEMO-GUION.md` dicen 30 s (y el README del cliente, reintento «cada 2 s»). Se adopta la cifra del código. El RF-03 del anteproyecto pide 30 s; 5 min lo cumple con holgura. Corregir los documentos (Anexo F).

### 1.8 Tutorial y guías

**«Primeros pasos»** (11 pasos; primera vez por alias en Jugar solo; también en Aprender): mirar el LED apagado, ver el hueco, arrastrar 1000 Ω, medir TENSIÓN, CONTINUIDAD con la pieza fuera, medir el hueco vacío, arrastrar 470 Ω, CHECK y despachar. **Mecánicas** (Aprender): 13 mini-tutoriales de ~1 min sobre un pod fijo de una zona: Primeros pasos, Resistencia, Multímetro, Fusible, Pieza muerta, Placa, Interruptor, Combinar, Divisor, Protegido, Colores, Fusibles y Placa exp., más la **Tabla de colores**. Cada paso pide UNA acción y avanza solo cuando el estado del juego la confirma (mínimo visible 1,4 s); «Saltar» siempre disponible; los completados quedan en el perfil (`tutorial.ts`).

**Apoyos visuales.** El **velo** oscurece todo salvo el foco y absorbe toques fuera de él (`velo.ts`). La **mano** pixel muestra «tocar» y «arrastrar»; con movimiento reducido queda quieta (`mano.ts`). **Chispa**, mecánico-robot con 4 expresiones, guía en menú y tutoriales (`chispa.ts`).

**Guía en partida.** La primera vez que se ve una mecánica aparece un aviso corto no bloqueante (cómo funciona, nunca la respuesta). **No hay guía en el duelo en línea** (el reloj no se pausa); sí en práctica y Jugar solo.

### 1.9 Progresión

| Elemento | Detalle (`perfil.ts`, `dominio.ts`, `logros.ts`) |
|---|---|
| XP | Igual al puntaje de la partida; por alias en `localStorage`, sin cuentas |
| Rangos (provisionales) | Aprendiz 0 XP, Técnico 300, Experto 800, Maestro 1500 |
| Insignias (7) | Primer pod, Sin quemadas, Racha limpia, Ganador, Constante (5 partidas), Dominio (3 estrellas en un concepto), Fácil completo |
| Habilidades | 12 conceptos con 0 a 3 estrellas, con al menos 3 intentos: 60 % = 1★, 80 % = 2★, 95 % con ≥ 5 intentos = 3★ |
| Naves (5) | Cometa (inicio), Burbuja (Técnico), Aguijón (Experto), Yunque (Maestro), Raya (todas las insignias) |
| Niveles | Todos abiertos (1.4) |
| Récords | Mejor tiempo por pod, mejor total de práctica, mejor racha de Oleadas |

Rangos, puntos e insignias están marcados «PROVISIONAL: se afinarán con el tutor» en el código.

### 1.10 Accesibilidad y diseño

- **Estilo.** Pixel art propio con fuente bitmap y tema de taller espacial; sprites provisionales (decisión del 22-oct: se reemplazarán) (`arte.ts`).
- **Legibilidad.** Textos de 1 a 2 líneas; zonas táctiles de al menos 44 px; campos con `aria-label`. Lienzo: 360×640 en menú, sala y podio; el Taller cambia a **360×800** (ver 3.8).
- **Color no es el único canal.** Símbolos ✓ ! ✗ ? y texto en el multímetro; pestañas de zona con ✔ en las reparadas.
- **Movimiento reducido.** Respetan `prefers-reduced-motion` la intro, el menú, Chispa, la mano, las puertas, las recompensas y el taller.
- **Audio.** Efectos sintetizados con Web Audio; música por escena (menú 96, taller 118, carrera 150 BPM; podio sin música); botón de silencio (`audio.ts`, `musica.ts`).
- **Privacidad.** Aviso de 4 páginas en el juego (cap. 5.6).
- **No verificado / Pendiente:** auditoría formal de accesibilidad (contraste, lector de pantalla, teclado) y pruebas con usuarios ajenos (`cliente/TEST-USUARIOS.md` listo, sin resultados consolidados).

### 1.11 La demo del 14-nov y lo que no está

**Incluido en la demo** (`cliente/DEMO-GUION.md`): partidas en línea de **5 min** (`LIMITE_MIN=5` en la VM; Jugar solo sigue en 12 min). [Verificar: duración total asignada a la exposición: el cronograma dice «demo al comité (5 min)» y el guion está escrito para 10 a 12 min. Ajustar el guion al tiempo real que dé el comité.]

1. Intro, alias sin registro, menú con Chispa, botón de música y perfil (rango, XP, insignias).
2. Aprender: 13 mini-tutoriales y tabla de colores; Practicar con puertas, mejoras y carrera contra tu récord.
3. Jugar solo contra bot (SUAVE, MEDIO, DURO) en FÁCIL, NORMAL, PROGRESIVO y EXPERTO.
4. Duelo 1v1 con código de sala, lista de salas y partida rápida; sabotajes, racha y bono, pieza muerta con continuidad, multímetro (1 s por medida), reloj del árbitro.
5. Las 12 mecánicas jugables de 1.5.
6. Carrera final, recompensas, logros y podio con «Qué repasar».
7. Árbitro autoritativo en Azure, cliente estático, Photon como transporte.

**No implementado o pendiente:**

| Elemento | Estado |
|---|---|
| Lote 2: Normal/Experto más difíciles, Placa EXP. pulida, «pod perdido», PROTOCOL_VERSION 3 | Pendiente (R2, 11-dic-2026) |
| Panel docente con analítica (D2/D3) y su autenticación | **No implementado**: hay CSV por partida y biblioteca en `spike/src/docente/`, sin servidor HTTP |
| Nombre del alumno desde la base (`?alumno=`) | **No implementado** en el flujo: `cliente/src/alumno.ts` existe pero `inicio.ts`, `net.ts` y `main.ts` no lo usan |
| Supabase operativo | Pendiente (R2); **no está en el repositorio, depende del compañero** (confirmar) |
| Modo Oleadas | Implementado sin botón de acceso |
| LED invertido y circuito abierto como fallas de partida | En el motor, no sorteados |
| Turbo e interferencia | Recortados de la demo; «turbo (solo visual)» para enero |
| Validación con estudiantes (rondas 1 y 2) | Pendiente (22 y 29-ene-2027) |
| Duelos de más de 2 jugadores, equipos | No implementado (decisión del giro 1v1) |

---

## 2. Arquitectura del sistema

### 2.1 Visión de alto nivel

Tres piezas se ejecutan: el **cliente** (navegador, Phaser), el **árbitro autoritativo** (Node, VM de Azure) y el **transporte** (Photon Realtime, que solo reenvía). Alrededor: publicación (Azure Static Web Apps, GitHub Actions) y almacenamiento docente en archivos.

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

(La flecha punteada de GitHub Actions indica verificación, no despliegue: el despliegue es manual, cap. 6.2.)

### 2.2 Estado real de cada componente

| Componente | Estado | Evidencia |
|---|---|---|
| Cliente Phaser | Implementado | `cliente/src/main.ts` |
| Photon Realtime (transporte) | Implementado; región `us` | `spike/src/transport/photon.ts` |
| Relé WebSocket local (desarrollo y CI) | Implementado | `spike/src/transport/local.ts`, `ws-client.ts` |
| Árbitro Node en VM Azure | Implementado (`arbitro-vm`, servicio systemd) | `spike/deploy/azure/arbitro.service` |
| Almacenamiento docente (JSON/CSV) | Implementado en archivos (`DOCENTE_DATA`, por defecto `spike/data/docente/`, ignorado por git) | `spike/src/docente/almacen.ts` |
| Supabase (BD) | **No implementado** en el repositorio; el README del árbitro dice «No hay API ni PostgreSQL: los resultados quedan en CSV locales». Depende del compañero (confirmar) | `spike/README.md` |
| API/panel docente | **Pendiente** (contrato escrito, API no) | `spike/DOCENTE-CONTRATO.md` |
| Azure Static Web Apps | Implementado; cabeceras de seguridad | `cliente/public/staticwebapp.config.json` |
| GitHub Actions | CI implementado; **despliegue manual** | `.github/workflows/ci.yml`, `spike/deploy/PUBLICAR.md` |

### 2.3 Flujo de un mensaje de extremo a extremo (duelo en línea)

Ejemplo: el jugador pulsa CHECK («Probar») en una zona.

1. El Taller llama a `net.probar(zona, pieza)` (`net.ts`), que arma `{t:"test", seq, t0, zone, pieza}` con el reloj de juego (`relojJuego.ts`).
2. `Net.enviar()` lo pasa al `Transport` activo: `PhotonTransport` envía el JSON por WSS a Photon, que lo reenvía al anfitrión de la sala (el árbitro).
3. El árbitro valida el mensaje y el límite de 30 mensajes/s (`LIMITE_MSG_POR_S`), evalúa el montaje contra la solución que **solo él** conoce (motor), aplica penalizaciones y responde.
4. La respuesta (`result`, `medida`, `despachado`, `end`…) vuelve por Photon. A cada jugador se envía solo su vista (`PodView`, `RivalView`).
5. `Net.onMessage()` pasa el mensaje por `reducir(estado, mensaje, ahora)` (`pantalla.ts`), función pura que produce un objeto `Pantalla` nuevo; `onCambio` en `main.ts` repinta o cambia de escena y dispara sonidos y perfil.

### 2.4 Decisiones de arquitectura

| Decisión | Justificación | Dónde se ve |
|---|---|---|
| **Autoridad en el servidor** | Evita trampas y hace el resultado verificable: el cliente manda su montaje y recibe un veredicto | `placa.ts` («El cliente no decide si está bien…»), `arbiter.ts` |
| **Photon solo transporta** | Evita escribir y operar un servidor WebSocket propio; aprovecha salas y lista de salas. El árbitro solo hace conexiones salientes (WSS 443): no hay puertos de juego abiertos | `transport.ts`, `PUBLICAR.md` §2 |
| **TypeScript compartido** | Protocolo, motor y generador se escriben una vez; el cliente importa `../../spike/src/...`. Un cambio de protocolo rompe la compilación en ambos lados | `net.ts` líneas 1–8 |
| **Sin React** | El juego es un lienzo Phaser con escenas; única dependencia de ejecución del cliente: `phaser` | `cliente/package.json` |
| **Sin cuentas de alumno** | Menos fricción y menos datos personales: alias de 1 a 12 caracteres y perfil en el dispositivo | `perfil.ts` |
| **Determinismo por semilla** | Misma secuencia reproducible; una partida se puede regenerar y auditar; validador de 10 000 sorteos por nivel | `generador.ts`, `npm run validar:sorteos` |
| **Lógica pura separada del dibujo** | Cada módulo tiene una parte pura con prueba unitaria y otra que solo dibuja | `pantalla.ts`, `vista.ts`, `multimetro.ts`, `placa3.ts` |

**Limitación que conviene declarar.** En **práctica, tutorial y Jugar solo** el árbitro corre dentro del navegador (`practica.ts` y `contraBot.ts` importan `Arbiter` y `generar`), así que el motor y el generador viajan en el paquete JS y, en esos modos, la semilla y la solución están en memoria del navegador. No hay rival humano ni ranking en juego. El principio «la solución no viaja» se cumple de forma estricta en el **duelo en línea**: tener el motor no basta sin la semilla del árbitro de la VM, que nunca se envía.

**Alternativas descartadas.**

| Alternativa | Motivo |
|---|---|
| Arduino / hardware | Material por alumno y demo más compleja; decisión «Sin Arduino» (`handoff.md`) |
| React + NestJS + Socket.IO + Redis | Stack del borrador inicial (decisión A6, 11-oct-2026); se reemplazó por Phaser + Photon al validarlo con el tutor |
| Dos equipos reales | Sustituido por 1v1 individual, avalado por el tutor |
| Unity 6 + Fusion 2 | En la matriz del anteproyecto, Phaser + Photon + árbitro Node obtuvo 4,40 frente a 4,30 (web sin instalación, TypeScript compartido) |

(Fechas y aval provienen de los documentos de decisiones; no se contrastaron con otra fuente.)

### 2.5 Estructura del repositorio

| Carpeta / archivo | Contenido |
|---|---|
| `cliente/` | Cliente web (Phaser 4 + TypeScript + Vite): `src/`, `test/`, `public/` (arte, música, `staticwebapp.config.json`), `scripts/`, `dist/`, documentos de demo y carpetas `capturas-*` |
| `spike/` | Lado Node: `src/protocol.ts`, `src/arbiter/`, `src/engine/`, `src/transport/`, `src/docente/`, `src/sim/`, `src/bench/`, `test/`, `deploy/`, `seguridad/`, `scripts-arena/`, `DOCENTE-CONTRATO.md`, `MEDIR-LATENCIA.md` |
| `arte/` | Kit de arte pixel; se copia a `cliente/public/arte` con `npm run arte` |
| `diseno-taller/`, `propuestas/` | Prototipos (Figma v4) y propuestas de arte, música y objetos |
| `exportacion-datos/` | `EXPORTACION-DATOS.md` |
| `documentacion-comite/` | Esta documentación |
| `cronograma/`, `Musica/` | Cronograma y música fuente |
| `juego/` | Material del diseño anterior (histórico) |
| `.github/workflows/ci.yml` | Integración continua |
| `decisiones-circuitsync.md`, `handoff*.md`, `Anteproyecto_*.docx`, `Documento-Diseno-Videojuego.docx` | Decisiones, traspaso y documentos académicos |
| `graphify-out/` | Grafo de conocimiento del código (herramienta de apoyo) |

El detalle archivo por archivo está en el **Anexo A**.

---

## 3. El cliente

### 3.1 Tecnologías (`cliente/package.json`)

| Elemento | Versión |
|---|---|
| Phaser | ^4.2.1 (única dependencia de ejecución) |
| TypeScript | ^7.0.2 |
| Vite | ^8.3.4 |
| Vitest | ^5.0.5 |
| Node en CI | 22 |
| `photon-realtime` | 4.4.0 (declarado en `spike/package.json`; el cliente lo usa vía `spike/src/transport/photon.ts`) |

Scripts: `dev`, `build` (`tsc --noEmit && vite build`), `preview`, `test`, `typecheck`, `arte`.

### 3.2 Patrón de escenas

**Una sola fuente de verdad en pantalla**: el objeto `Pantalla` que produce `reducir()` a partir de los mensajes del árbitro. Cada escena es una subclase de `Base` con `pintar(Pantalla)`. Cuando cambia la fase (`entrar, sala, cuenta, taller, carrera, podio, fin`), `main.ts` inicia la escena asociada o la repinta. La red decide cuándo cambia la escena; las escenas no toman decisiones de juego.

| Escena (fase) | Archivo | Función |
|---|---|---|
| Intro | `intro.ts` | Seis viñetas, omitible |
| Entrar (menú) | `main.ts` + `inicio.ts` | Alias, salas, duelo, práctica, aprender, logros |
| Sala | `main.ts` | Código, compartir, «Listo»; precarga el arte del Taller |
| Cuenta | `main.ts` | 3-2-1 |
| Taller | `taller.ts` (+ tableros) | Pantalla principal: zonas, multímetro, cola de pods |
| Carrera / Podio | `carrera.ts` + `podio.ts` | Carrera que solo celebra; podio y «Qué repasar» |
| Fin | `main.ts` | Fin simple (p. ej. abandono) |
| Aprender | `tutorial.ts` sobre el Taller | Mini-tutoriales |

### 3.3 Render del circuito y estado sin conocer la solución

En el duelo, **el cliente no calcula tensiones ni corrientes**: dibuja con sprites (`sprites.ts`, `arte.ts`) y muestra etiquetas impresas y la aguja a partir de la `Medida` del árbitro. El cliente recibe `PodView` (circuito visible, sin solución) y `RivalView`; manda su **montaje** y recibe un **veredicto** o una `Medida`. La carrera y el podio solo celebran el `end` del árbitro. El dominio por concepto se cuenta en el cliente (`dominio.ts`): +1 acierto por zona de un pod despachado, +1 fallo por veredicto distinto de «correcto».

**`PodView` y la solución.** La sección B no auditó el contenido; la sección C sí verificó que `podView` (en `arbiter.ts`, línea 534) copia campo a campo solo `zona, nombre, circuito, volts, opciones, r1, cadena, consumo, arranque, plantilla`, sin `solucion` (comprobado de nuevo en el muestreo). Pendiente solo una revisión de seguridad formal del contenido de cada mensaje (`spike/SEGURIDAD-AUDITORIA.md`).

### 3.4 Reloj de juego pausable (`relojJuego.ts`)

`ahoraJuego()` es `Date.now()` menos el tiempo acumulado en pausa; `pausarJuego(true)` se activa con la guía «NUEVO». **Solo en solitario**: en el duelo en línea nunca se pausa y el árbitro lleva su propio cronómetro. `Net` sella `t0` con este reloj.

### 3.5 Persistencia local (`localStorage`)

Todo acceso va en `try/catch`; si el navegador no deja escribir, se usa solo memoria.

| Clave | Qué guarda | Archivo |
|---|---|---|
| `circuitsync.perfil.<alias>` | XP, partidas, ganadas, pods, limpios, nivel, insignias, tutoriales vistos, dominio, récords, oleadas, totales, último fin, `alumnoId` | `perfil.ts` |
| `circuitsync.alias` | Último alias | `perfil.ts` |
| `circuitsync-mudo`, `circuitsync-volumen` | Audio | `audio.ts` |
| `circuitsync.nivelbot`, `circuitsync.dificultad` | Nivel y rival de Jugar solo | `inicio.ts` |
| `circuitsync.ayudaMultimetro.<alias>` | Veces que se ofreció la ayuda | `multimetro.ts` |
| `circuitsync.primerosPasos.<alias>` | Si vio el tutorial básico | `tutorial.ts` |

`cargarPerfil` valida y descarta valores no válidos. Sin datos personales salvo el alias y, si se usara el enlace docente, un id de alumno de hasta 40 caracteres. Límite: el perfil vive en un solo dispositivo.

### 3.6 Errores y reconexión

- **Reconexión** (`Net.reconectar`): si cae el transporte en una sala, muestra «Conexión perdida: reconectando…» y reintenta hasta 60 veces, una cada 5 s (5 min, igual que `RECONNECT_MS`). Al volver reenvía `hello` y el árbitro responde con el estado. Si se agota, vuelve al menú con «No se pudo reconectar a la sala».
- **Errores al entrar** (`avisoDeJoin`): sala inexistente, llena o cerrada, App ID o región inválidos y falla de conexión se traducen a mensajes comprensibles sin exponer configuración.
- **Lista de salas**: tiempo límite de 5 s; nunca rechaza.
- **Sin transporte válido**: transporte nulo; la práctica sigue funcionando.
- **Abandono**: `abandonar()` avisa al árbitro (gana el rival); `salir()` cierra y vuelve al menú.
- **Recarga**: se pierde el dominio acumulado de esa partida. Pendiente de verificar si tras recargar en un duelo se puede volver a la sala: el cliente no guarda la sala en disco.

### 3.7 Configuración (`cliente/.env.example`)

| Variable | Significado | ¿Público o secreto? |
|---|---|---|
| `VITE_PHOTON_APP_ID` | App ID de Photon | **Público por diseño** (viaja en el JS), pero no se versiona. Debe coincidir con `PHOTON_APP_ID` del árbitro |
| `VITE_PHOTON_REGION` | Región (vacío = `us`) | Público; igual a `PHOTON_REGION` |
| `VITE_TRANSPORT` | `photon` o `local` | Público |

El código lee además `VITE_DOCENTE_URL` (`alumno.ts`), que **no figura en `.env.example`** (Anexo F). Todo lo que empieza por `VITE_` queda incrustado en el paquete: **ningún secreto** debe usar ese prefijo.

Cabeceras de producción y `dist/version.json` (commit, fecha, `protocolo: 2`): ver cap. 6.3.

### 3.8 Rendimiento y límites

**Build** (`cliente/dist`, commit 40f50dd, verificado):

| Recurso | Tamaño |
|---|---|
| JS único (`index-BZh_PDu-.js`) | 1 767 541 bytes; ≈ 458 KiB con gzip |
| Arte (246 PNG) | ≈ 508 KB |
| Música | ≈ 3,1 MB |

El JS incluye Phaser, `photon-realtime`, el motor y el árbitro local; no hay división en trozos. El arte del Taller se precarga en la Sala antes de «Listo».

**Resolución (contradicción resuelta).** `main.ts` declara un lienzo lógico de **360×640** con `Scale.FIT` (menú, sala, cuenta, podio). La escena **Taller** lo cambia a **360×800** al crearse (`taller.ts`, línea 315: `setGameSize(an ? 1440 : 360, an ? 900 : 800)` con `an = false` fijo) y restaura el tamaño al salir. El diseño de escritorio 1440×900 existe en el código pero está **desactivado**. Por tanto ambas cifras son ciertas según la pantalla; ante el comité: «diseño vertical, 360×640 en menús y 360×800 en el taller, escalado a cualquier pantalla».

**Límites conocidos.** Capacidad de 6 salas (cap. 4.1); un solo árbitro sin alta disponibilidad; datos docentes en archivos, sin BD ni panel; perfil solo en el navegador; audio, rangos e insignias PROVISIONAL; ≈ 458 KiB de JS más ≈ 3,6 MB de arte y música, no medido en red móvil limitada.

---

## 4. Backend: árbitro, protocolo (API de juego), motor y API docente prevista

Todo el backend vive en `spike/` (Node 22 + TypeScript).

### 4.1 El árbitro y el ciclo de vida de una sala

El árbitro (`arbiter.ts`, clase `Arbiter`) decide todo en un duelo: valida cada jugada, aplica penalizaciones, cuenta despachos y declara al ganador. Es **autoritativo** porque la solución y la semilla solo existen en el servidor; tiempos, quemadas, racha y sabotajes se calculan con su reloj; ante dos despachos casi simultáneos gana el que llega primero; y el motor que da el veredicto se ejecuta en el servidor.

La clase no conoce la red: recibe mensajes de un `peer` opaco y responde por `send`. El reloj es inyectable (`now`) y avanza con `tick()` (cada 100 ms en producción), por lo que las pruebas son deterministas.

| Fase (`Phase`) | Cuándo | Salida |
|---|---|---|
| `esperando` | 0 o 1 jugador | `lobby` |
| `listo` | 2 jugadores, falta algún «Listo» | `lobby` |
| `cuenta` | Ambos listos | `countdown` 3-2-1 |
| `jugando` | Terminó la cuenta | `start` (Snapshot) |
| `fin` | 5 pods, tiempo agotado o abandono | `end` con `carrera` |
| `anulada` | Sala ociosa o ambos desconectados | `end` con `phase: "anulada"` |

**Estaciones.** El primero es A y el segundo B; no se repite alias (`alias en uso`); el alias es la identidad para reconectar; un tercero recibe `full: sala completa`.

**Reconexión.** En `jugando`, el asiento se conserva `RECONNECT_MS` = 300 000 ms (5 min); al volver con el mismo alias recibe `welcome` y un `start` con el estado completo. Si ambos faltan 5 min, se anula. Tras el fin, quien reconecta recibe el mismo `end` mientras la sala siga abierta: `CIERRE_TRAS_FIN_MS` = 30 s (1 s si fue por abandono, `serve.ts`). Antes de jugar, quien se va libera su asiento.

**Ociosidad.** En `esperando`/`listo` sin actividad durante `SALA_OCIOSA_MS` = 120 s, se anula («sala inactiva»), sin registrar partida, y se reabre.

**Capacidad (`serve.ts`).** `MAX_SALAS` = 6 por defecto. Cada sala usa 3 CCU de Photon (árbitro + 2); el plan gratuito admite 20, así que 6 salas usan 18. El árbitro mantiene una sala libre **por nivel** (1, 2, mixto y 3) y, al llenarse una, abre otra con código nuevo (pausas de reapertura de 2 s, 4 s… hasta 30 s tras fallos). Código de 6 caracteres sin 0/O/1/I/L (`room.ts`); en Photon la sala se crea con `maxPlayers: 3`.

**Parámetros:** ver la tabla única de 1.7 (`PODS_TO_WIN`, `MATCH_LIMIT_MS`, `RECONNECT_MS`, `SALA_OCIOSA_MS`, `LIMITE_MSG_POR_S`).

**Modos del árbitro.** Competitivo 1v1, práctica (sin rival ni límite; no deja datos), Oleadas y demos (`--demo`, `--demo radar`).

### 4.2 El protocolo como «API de tiempo real»

El juego **no usa REST**. El contrato son mensajes JSON con campo `t` (`spike/src/protocol.ts`) sobre Photon o el relé local. `PROTOCOL_VERSION = 2`; el árbitro la envía en `welcome.version`.

**Compatibilidad.** Los cambios son **aditivos y opcionales** y no suben la versión; solo sube ante cambios incompatibles (el único documentado, el despacho explícito `despachar`, ya está en la v2). Ejemplos aditivos: `detalle` en `reject`, `abandonar`, `fuera` en `medir`, `racha`/`bono`/`limpios`, nivel 3, `placa3`. La v3 está planificada para R2.

**Cliente → árbitro (`ClientMsg`)**

| Mensaje | Campos | Cuándo | Validación | Respuesta |
|---|---|---|---|---|
| `hello` | `alias` | Al entrar | 1 a 12 caracteres tras `trim` | `welcome`; o `full` («alias de 1 a 12 caracteres», «alias en uso», «sala completa», «partida anulada», «tiempo de reconexión agotado») |
| `ready` | — | Botón Listo | Solo en `esperando`/`listo` | `lobby`; con ambos, `countdown` |
| `test` | `seq`, `t0`, `zone`, `pieza` (u `ohms` en clientes viejos) | CHECK / Probar | Fase `jugando`; zona existente y no reparada; pieza en la gaveta; enfriamiento; «sin cambios» | `result` o `reject` |
| `medir` | `seq`, `t0`, `zone`, `pieza`, `modo` (`continuidad`\|`tension`), `punto`, `fuera?` | Multímetro | Pieza, modo y punto válidos; continuidad con pieza puesta se rechaza; multímetro libre (tolerancia 250 ms) | `medida` o `reject` |
| `despachar` | `seq`, `t0` | Despachar | Todas las zonas reparadas | `despachado` o `reject` |
| `abandonar` | — | Rendirse | Solo en `jugando` y fuera de práctica | `end` a ambos |

`seq` y `t0` los elige el cliente y el árbitro los devuelve para correlacionar y medir latencia.

**Árbitro → cliente (`ServerMsg`)**

| Mensaje | Campos principales | Cuándo |
|---|---|---|
| `welcome` | `station`, `alias`, `version?` | Al aceptar `hello` (también al reconectar) |
| `full` | `reason` | Rechazo de entrada |
| `lobby` | `phase`, `players[{station, alias, ready}]` | Cambios antes de jugar |
| `countdown` | `n` | Cuenta 3-2-1 |
| `start` (Snapshot) | `restanteMs`, `despachados`, `total`, `nivel`, `demo`, `pod` (PodView), `rival`, `racha`, `limpios`, `sabotaje?`, `medirBase?`, `proxMedir?`, `practica?`, `oleadas?` | Inicio y reconexión |
| `result` | `seq`, `t0`, `zona`, `veredicto`, `waitMs`, `despachados`, `pod`, `racha`, `bono?`, `limpios?`, `escudo?`, `hayMas?` | Respuesta a `test` |
| `medida` | `zona`, `modo`, `punto`, `medirMs`, `proxMs?`, `pasa?`, `tension?`, `fraccion?`, `voltios?`, `ohmios?`, `dial?` | Respuesta a `medir` |
| `despachado` | `despachados`, `pod` siguiente, `limpios?`, `enviado?` | Despacho aceptado |
| `reject` | `seq`, `t0`, `reason`, `waitMs`, `detalle?` | Jugada rechazada |
| `rival` | `alias`, `despachados`, `estado` (`reparando`\|`penalizado`\|`sin-conexion`) | Cambio del rival (solo si cambió) |
| `sabotaje` | `tipo` (`humo`\|`enfriamiento`\|`sin-pista`), `ms`, `de` | Al recibir un sabotaje |
| `end` | `phase` (`fin`\|`anulada`), `winner`, `reason`, `score`, `carrera?` | Final |

Veredictos (`Verdict`): `poco`, `correcto`, `demasiado`, `se quema`, `corto` y `mal` (placa experta: «mal conectado», penaliza como «poco»).

**Rechazos.** `reason` es el texto estable; `detalle` es una frase en español para el estudiante (aditiva).

| `reason` | Causa | `waitMs` |
|---|---|---|
| `la partida no está en juego` | Fuera de `jugando` | 0 |
| `zona no válida` | Inexistente o reparada | 0 |
| `pieza no válida` | No está en la gaveta | 0 |
| `sin-cambios` / `enfriamiento` / `quemada` | Penalización vigente (1.7) | Tiempo restante |
| `medida no válida` | Pieza, modo o punto inválido | 0 |
| «Quita la pieza para medir continuidad.» | Continuidad con pieza puesta (sin coste) | 0 |
| `el multímetro sigue midiendo` | Medida antes de terminar la anterior | 0 |
| `faltan zonas por reparar` | Despacho prematuro | 0 |

**Límites y validación de entrada.** Todo dato de red es no confiable. 30 mensajes por jugador por segundo; el exceso se **ignora sin responder**. El alias solo se limita en largo. Un punto de medida hostil que haga fallar al motor se captura y se responde «medida no válida». JSON mal formado se descarta en el transporte.

### 4.3 Reglas en el servidor

Los valores están en la tabla única de **1.7**. Precisiones solo del servidor: una quemada ocurre con veredicto `se quema` o `corto` y alimenta el desempate y «Qué repasar»; la mejora «Escudo» de práctica absorbe una quemada; medir no cuenta como intento ni entra al CSV; el tipo de sabotaje sale del azar sembrado del árbitro.

### 4.4 Anti-trampa y seguridad

**Qué nunca viaja al cliente (duelo en línea).** La solución de cada zona (`ZonaPod.solucion`) y la semilla del árbitro. `podView` copia campo a campo (3.3): un campo nuevo de `ZonaPod` no sale salvo que se añada a mano. Tampoco viajan las trampas ni el montaje de referencia de la placa experta.

**Qué revela `medir`/`detalle`.** `medir` entrega lo que mostraría un multímetro real (continuidad, tramo de tensión, fracción, voltios con 2 decimales, ohmios, `dial` de la pieza puesta). No revela la corriente ni cuál de las otras piezas es la correcta; tiene coste en tiempo. `detalle` solo usa datos que el propio cliente envió.

**Ataques considerados** (`SEGURIDAD-AUDITORIA.md`, 30-oct, y lectura del código el 9-nov):

| Ataque / riesgo | Mitigación o estado |
|---|---|
| Leer solución o semilla | No viajan en el duelo |
| Rival que se hace pasar por el árbitro (S-03) | `eventoAceptable` en `photon.ts`: un cliente solo acepta eventos del anfitrión (el `actorNr` lo pone Photon). Que esté en la versión pública: (confirmar) |
| Inundar al árbitro (S-10) | Límite de 30 mensajes/s. **Riesgo residual:** `hello` se procesa antes del límite y no tiene tope propio. Pendiente de endurecer |
| Alias malicioso | Solo se valida el largo; no se sanea. El cliente pinta con texto de Phaser (sin `innerHTML`); el CSV no lleva alias y escapa con `csvField`; el alias sí está en `partidas/*.json` y `vivo/*.json`: el futuro panel deberá escaparlo |
| `rutaCsv(id)` sin validar el id | `leerPartida` valida `^[\w-]+$`, `rutaCsv` no. Hoy nadie la llama con entrada externa; la API futura **debe** validarlo |
| Datos sensibles en archivos | CSV con `pieza_correcta` y JSON con `semilla`: intencional para el docente, solo en el servidor e ignorados por git. El log ya no imprime alias ni semilla (S-11b) |
| Saturar Photon (S-04) | Riesgo aceptado: App ID público y 20 CCU. Un intruso no ve soluciones ni cambia resultados |
| Socket fuera de 443 | `Only443` en `photon.ts` (requisito de red de la UDLA) |
| VM | Cortafuegos, fail2ban, SSH endurecido, servicio con puntaje 1,3 (cap. 6.3) |

### 4.5 Motor de simulación de circuitos (`spike/src/engine/`)

Biblioteca pura, compartida por árbitro y cliente. **Análisis nodal modificado en corriente continua** (`circuit.ts`); cada fuente se estampa como equivalente de Norton para evitar matrices singulares con cables en paralelo.

| Elemento | Modelo |
|---|---|
| Batería | Resistencia interna 0,5 Ω (`R_INTERNA`); sorteo 3,7, 4,5, 9 y 15 V (`VOLTS_SORTEO`). [Verificar: la sección C dice «18 V (nivel 3)»; 18 V figura en `BATTERY_VOLTS` de `circuit.ts` y en un comentario marcado «supuesto» del generador, pero el generador no sortea 18 V; el fusible por tamaño usa 12 V] |
| Resistencia | 100, 220, 470, 1000 Ω (nivel 3 amplía a 100–2200 Ω) |
| LED | Caída fija de 2 V; < 10 mA poco, 10–20 correcto, 20–30 demasiado, > 30 se quema |
| Diodo | 0,7 V |
| Focos y motor | 90 Ω y 45 Ω |
| Fusible | Cable hasta `maxA`; si lo supera, se abre |
| Calefactor | 12,4 Ω normal, 3,1 Ω en falla; máximo 1,5 A |
| Cadena | Piezas en serie; una «muerta por dentro» |
| Divisor | R1 fija + R2 elegida; 4 V poco, 5 V correcto, 5,5 V quema |
| Placa experta (`placa3.ts`) | Rejilla 4×10 con rieles, piezas, cables y polaridad; se evalúa contra un objetivo estructurado |
| Cortocircuito | Se devuelve solo `corto`, sin cifras |

Fuga mínima a tierra y voltímetro de 10 MΩ. `medir.ts` calcula lo que mostraría el multímetro; `pods.ts` monta cada familia y da el veredicto.

**Generación por semilla (`generador.ts`).** PRNG `mulberry32` (misma secuencia en Node y navegador). La terna (semilla, nivel, demo) regenera los mismos 5 pods.

**Justicia.** Misma estructura para ambos (zonas por pod y presupuesto); el segundo jugador cambia valores y a veces la mecánica de los pods 4–5 (`podsRival`). Presupuesto ≤ 2 (pods 1–3) y ≤ 7 (pods 4–5). Solución única con margen ±5 %; `validarPartida` repite la comprobación. Cobertura obligatoria: nivel 1 luces e interruptor; nivel 2 luces, fusible y cadena; nivel 3 led, cabina, fusible3 y placa3. Se corrigió un sesgo: el 1000 Ω nunca era correcto; ahora las cuatro resistencias se reparten ≈ 25 % cada una. Familias por nivel: ver 1.4 y 1.5.

### 4.6 Transporte

Interfaz `Transport` (`transport.ts`): `create/join`, `send`, `onMessage`, `onLeave`, `publicar`, `listar`.

- **Photon Realtime** (`photon.ts`): SDK `photon-realtime` 4.4.0 sobre WSS 443, región `us`. Quien crea la sala es su MasterClient, es decir, el árbitro. La sala se anuncia en el lobby solo con nivel, jugadores y estado (nunca solución ni alias). Permanece **abierta** durante la partida porque Photon rechaza `joinRoom` en salas cerradas y nadie podría reconectarse; un tercero recibe «sala completa».
- **`eventoAceptable(yo, anfitrion, de)`**: el árbitro acepta eventos de cualquiera; un cliente solo los del anfitrión.
- **Relé local** (`local.ts`, `ws-client.ts`): WebSocket en `ws://localhost:8787` que imita salas; sin lógica de juego. Desarrollo, pruebas y plan B de la demo.

### 4.7 Bot, simulación y latencia

**Bot (`sim/bot.ts`).** Habla el protocolo real; solo usa lo que el árbitro le muestra y deduce probando con el motor (nunca lee la solución). Lo usan el banco de latencia, las simulaciones y las pruebas. (El rival de Jugar solo es `cliente/src/contraBot.ts`, 1.3.)

**Duelo simulado (`sim/duel.ts`, `npm run sim:duel`).** Árbitro + dos bots: despacho sin reparar rechazado, fallo, reconexión, tercer jugador rechazado, cinco despachos y CSV.

| Herramienta | Qué mide |
|---|---|
| `bench/session.ts` | RTT «Probar → resultado» y reflejo «despacho → rival» con el mismo reloj |
| `npm run bench:photon4` | 4 duelos simultáneos (12 CCU) contra Photon Cloud; ≥ 300 muestras por indicador |
| `npm run bench:remoto` | Trayecto real con el árbitro en otro lugar |
| `scripts-arena/arena.ts` | Duelos 1v1 por línea de comandos, sin navegador (validación de niveles, no latencia) |

**Resultados (23-oct-2026).** Requisito RNF-02: p95 ≤ 150 ms «Probar → resultado» y ≤ 250 ms «despacho → rival».

| Escenario | Probar → resultado, p95 | Despacho → rival, p95 | Cumple |
|---|---|---|---|
| Árbitro en el PC del desarrollador, región `us`, red de casa | ≈ 197–200 ms | ≈ 198–199 ms | Probar NO, despacho sí |
| Ídem, región `sa` | ≈ 356 ms | ≈ 356 ms | NO / NO |
| Ídem, región `eu` | ≈ 371 ms | ≈ 371 ms | NO / NO |
| Árbitro en Virginia (**GitHub Codespace**, US East), jugadores en red de casa | mediana de p95 ≈ 105 ms (29 muestras) | ≈ 102 ms (14 muestras) | **Sí / sí** |

**Limitaciones que deben declararse:** una sola red (casa, **no la UDLA**), un solo duelo, pocas muestras (el p95 coincide con el máximo: es un indicio, no una cifra estadística), bots locales, y **medido contra un Codespace, no contra la VM de producción** (también en Virginia). Medición desde la UDLA y con 4 duelos y ≥ 300 muestras: **Pendiente** (SCRUM-179, 13-nov).

### 4.8 La «API» docente prevista (no implementada)

Contrato en `spike/DOCENTE-CONTRATO.md` (D2/D3, para el compañero). **Nada de esto está implementado como servicio**: `spike/package.json` solo depende de `photon-realtime` y `ws`, y `serve.ts` abre únicamente el relé y el árbitro.

| Endpoint propuesto | Respuesta | Estado |
|---|---|---|
| `POST /api/login` `{usuario, clave}` | `{token}` o 401 (una cuenta por `DOCENTE_USER`/`DOCENTE_PASS_HASH`, `scrypt` + `timingSafeEqual`) | **Pendiente** |
| `GET /api/sesiones` | `Sesion[]` | `leerSesiones` hecha; endpoint pendiente |
| `POST /api/sesiones` `{nivel, codigo?}` | 201 o 409 | `guardarSesiones` hecha; endpoint pendiente |
| `GET /api/partidas` | `Partida[]` | `listarPartidas` hecha; endpoint pendiente |
| `GET /api/partidas/:id` | `Partida` o 404 | `leerPartida` hecha (valida id); endpoint pendiente |
| `GET /api/partidas/:id/csv` | `text/csv` | `rutaCsv` hecha **sin validar el id**; endpoint pendiente |
| `GET /api/vivo` | `EstadoVivo[]` | `listarVivo` hecha; endpoint pendiente |
| `GET /api/analitica/fallos` | `FilaFallos[]` | `fallosPorZona` hecha; endpoint pendiente |
| `GET /alumno/:id` (público, CORS controlado, ~30 peticiones/min) | `{id, nombre, alias}` o 404 | `buscarAlumno` y `cliente/src/alumno.ts` existen; endpoint **pendiente** |
| Sesión del docente → sala del árbitro | El árbitro leería `sesiones.json` | **No implementado** |

Decisiones abiertas del contrato: alias solo en lista y detalle; si la analítica incluye demos; si se listan anuladas.

---

## 5. Datos, base de datos y privacidad

Se separan tres niveles para no afirmar más de lo comprobado:

- **(a) Existe y se puede demostrar hoy:** persistencia en archivos JSON y CSV, retención, borrado y exportación.
- **(b) En diseño:** base de datos Supabase (esquema, RLS, RPC `registrar_partida`, retención, minimización), según borradores.
- **(c) Pendiente de confirmar con el compañero:** dónde vive la conexión, quién crea las tablas y qué datos suben.

**Aviso de verificación (Supabase).** En el repositorio **no hay código de integración con Supabase**: ni SQL, ni driver, ni variables. Una búsqueda de «supabase» y «postgres» en `.ts`, `.json` y `.example` no encontró nada. `spike/README.md` dice «No hay API ni PostgreSQL: los resultados quedan en CSV locales». Los archivos `supabase-schema.sql` y `TELEMETRIA-SUPABASE.md` citados en borradores **no se encontraron**. El esquema solo consta en `exportacion-datos/EXPORTACION-DATOS.md` §4; de RLS y de la RPC `registrar_partida` no hay texto verificable. **Si la base «ya está conectada», la hizo el compañero fuera de este repositorio (confirmar y pedir evidencia).**

### 5.1 Lo que existe hoy: archivos del árbitro

Directorio `DOCENTE_DATA` (por defecto `spike/data/docente/`, excluido de git), escrito desde `serve.ts`:

| Archivo | Contenido | Cuándo se escribe |
|---|---|---|
| `partidas/<id>.json` | `Partida` (abajo) | Hasta 200 ms después de llegar a `fin` o `anulada` |
| `partidas/<id>.csv` | Copia exacta del CSV del árbitro | Ídem |
| `vivo/<sala>.json` | `EstadoVivo` | En cada cambio de fase y cada 5 s jugando; se borra al cerrar la sala (30 s tras el fin, 1 s si hubo abandono) |
| `sesiones.json` | `Sesion[]` | **No lo escribe nadie hoy** (lo haría la API docente) |
| `alumnos.json` | `Alumno[]` | Lo mantendría el panel; hoy solo lectura (`buscarAlumno`) |
| `bench-out/intentos-<sala>-nivel<N>-semilla<S>.csv` | Mismo CSV, con la semilla en el nombre | Al terminar la partida |

La práctica y Jugar solo no escriben nada (el bot corre en el cliente). Las salas ociosas no se registran. Si el disco falla, el árbitro avisa en consola y el juego continúa.

**Entidades** (`spike/src/docente/types.ts`, `registro.ts`):

- **Partida:** `id` (`AAAAMMDDTHHMMSS-<sala>`), `sala`, `sesion` (hoy = `sala`), `nivel` (1, 2, 3 o «mixto»), **`semilla`**, `demo`, `inicio`, `fin` (ISO UTC), `fase`, `ganador` (A, B o nulo), `motivo`, `jugadores[]`.
- **JugadorPartida:** `estacion`, `alias`, `alumnoId?`, `despachados`, `quemadas`, `repasar[]` (`zona`, `circuito`, `fallos`, `quemadas`; solo en `fin`), `podMs[]`.
- **EstadoVivo:** `sala`, `fase`, `restanteMs`, `jugadores[]` (`alias`, `despachados`, `estado`), `actualizado` (sin piezas, soluciones ni semilla; > 15 s sin actualizar = viejo).
- **Sesion:** `codigo`, `nivel`, `creada`, `estado`.
- **Alumno:** `id` opaco (`[A-Za-z0-9_-]{1,40}`), `nombre`, `alias?`, `curso?`, `sesion?`.

**Escritura atómica.** `escribirAtomico` escribe en `<destino>.<pid>.tmp` y hace `rename`: el lector ve el archivo anterior o el nuevo, nunca uno a medias. `leerJson` devuelve un valor por defecto si falta o está dañado.

### 5.2 CSV de intentos (`CSV_HEADER` y `toCsv()` en `arbiter.ts`)

UTF-8 con BOM, separador `;`, fin de línea CRLF. Cabecera real (verificada):

`jugador;intento;zona;piezas;resultado;tiempo_ms;quemada;pod;tiempo_pod_ms;nivel;zona_nombre;pieza_correcta`

| Columna | Significado |
|---|---|
| `jugador` | Estación A o B (no el alias) |
| `intento` | Número por jugador; vacío en filas de despacho |
| `zona` | Índice 0–3 (radar, cabina, turbina, reactor) |
| `piezas` | `clave=valor`, varias separadas por `\|` |
| `resultado` | `ok`, `fallo` o `despacho` |
| `tiempo_ms` | ms desde el inicio de la partida |
| `quemada` | `si` o `no` |
| `pod` | 1 a 5 |
| `tiempo_pod_ms` | Solo en despacho: duración del pod |
| `nivel` | Nivel real del pod (en «mixto», pods 4 y 5 = nivel 2) |
| `zona_nombre` | Vacío en despacho |
| `pieza_correcta` | Solución del motor; **solo docente, nunca al cliente** |

Los campos se escapan con `csvField`. Los CSV antiguos solo tienen las 9 primeras columnas.

**No se registra:** circuito o familia por intento (solo agregado en `repasar`), concepto, medidas del multímetro, veredicto fino (poco/demasiado/corto) y **`alumnoId`** (el `hello` solo lleva `alias`; no hay forma fiable de unir partidas por persona hasta cablearlo).

### 5.3 Flujo de datos

```mermaid
flowchart LR
  C[Cliente en navegador] -->|alias y jugadas por Photon| A[Árbitro Node en la VM]
  A -->|JSON y CSV al terminar| F[(Archivos en DOCENTE_DATA y bench-out)]
  A -->|vivo cada 5 s| F
  F -.->|EN DISEÑO: a confirmar quién sube| S[(Supabase)]
  F -.->|PENDIENTE: la API Express no existe| P[Panel docente]
  S -.->|EN DISEÑO| P
```

Hoy (verificado): el cliente no envía nada aparte del juego; su perfil vive en `localStorage`. El árbitro es el único que escribe datos docentes. Las funciones de lectura y analítica (`listarPartidas`, `fallosPorZona`, `buscarAlumno`) solo las llaman las pruebas.

### 5.4 Modelo propuesto para la base (en diseño, no comprobado en ninguna base real)

Tablas de `EXPORTACION-DATOS.md` §4:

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

Decisiones del borrador: `partidas` **no lleva `semilla`**; `alumno_id` sin clave foránea (para borrar al estudiante sin romper partidas); `vivo` opcional (fase 2); fallos por concepto, zona, nivel y pieza uniendo `intentos` con `familias` y `conceptos`.

### 5.5 Datos personales y minimización

| Dato | Dónde existe hoy | Clasificación | Observación |
|---|---|---|---|
| `alias` (1–12) | `partidas/*.json`, `vivo/*.json`, perfil local | Potencialmente personal (texto libre) | El aviso pide no usar el nombre real; el CSV no lo lleva |
| `alumnoId` | Tipo y perfil local; **no llega al JSON** | Seudónimo | Pendiente de cablear en el protocolo |
| `nombre`, `curso` | Solo en `alumnos.json` previsto | Personal | No existe aún |
| `semilla` | JSON y nombre del CSV en `bench-out/` | No personal, **sensible para el juego** | El borrador recomienda no subirla a la nube |
| `pieza_correcta` | CSV | Solo docente | Nunca viaja al cliente |
| IP, user-agent, correo, contraseña | No se guardan | — | El aviso dice que no se piden correo ni pagos |

Minimización verificada: CSV por estación, no por alias; sin IP ni user-agent; sin cuentas de alumnos; `alumnoId` opaco. En diseño: sin `semilla` en la nube; `nombre` y `curso` solo en `estudiantes`.

### 5.6 Consentimiento y aviso de privacidad

`TEXTO_PRIVACIDAD` (`inicio.ts`), cuatro páginas: (1) finalidad y datos (alias y resultados; sin contraseñas, correo ni pagos); (2) base legal (consentimiento, LOPDP de Ecuador; menores con autorización de su institución o representante; terceros: Photon y Microsoft Azure en EE. UU.; sin publicidad ni venta); (3) conservación (progreso solo en el navegador; resultados del servidor máximo 12 meses); (4) derechos (acceso, rectificación, eliminación, oposición, con contacto).

**Brechas a declarar:** el aviso **no menciona Supabase** (verificado); si Supabase almacena datos de jugadores, hay que actualizarlo antes de recoger datos reales. El consentimiento se acepta «al jugar»: no hay casilla ni registro de aceptación. La v15 quitó «ID de alumno» del aviso.

### 5.7 Retención y borrado (`spike/src/docente/retencion.ts`)

- `RETENCION_MESES` (variable de entorno, por defecto **12**).
- `purgarVencidos`: borra `partidas/*.json` y su `.csv` y las sesiones de más de 12 meses; un JSON ilegible o sin fecha se conserva; `alumnos.json` nunca se toca.
- `purgarBench`: borra `bench-out/intentos-*.csv` por fecha de modificación.
- `iniciarRetencion`: al arrancar y cada 24 h; solo registra el número de registros eliminados. Activa en producción desde el 30-oct (según `PUBLICAR.md`).
- **Derecho de supresión:** `eliminarDatosDeAlumno(dir, id)` borra las partidas con ese `alumnoId` (el rival también pierde el registro). **Hoy no borra nada real** porque `alumnoId` no se guarda; mientras tanto, el borrado sería manual por alias y sala.
- Pruebas: `spike/test/retencion.test.ts`.
- En Supabase habría que replicarlo: **diseño, no verificado**.

### 5.8 Seguridad de los datos

- `.gitignore` excluye `.env*` (salvo `.env.example`), `node_modules/`, `dist/`, `bench-out/`, `spike/data/` y `.claude/`. Versionados solo `cliente/.env.example`, `spike/.env.example` y `spike/deploy/azure/arbitro.env.example`, con nombres de variables y marcadores.
- Variables previstas del panel: `DOCENTE_DATA`, `DOCENTE_USER`, `DOCENTE_PASS_HASH` (hash `scrypt`). `serve.ts` no lee las dos últimas.
- Escritura atómica y validación de ids `[\w-]+` contra rutas con `../` (salvo `rutaCsv`, 4.4).
- En diseño: RLS en Supabase y clave `service_role` **solo en servidor**. Que no haya ninguna variable de Supabase en el repo es coherente con eso, pero no demuestra dónde se guarda. **Confirmar con el compañero.**

### 5.9 Analítica

Existe `fallosPorZona()` (`analitica.ts`): agrega `repasar` por zona y circuito (`{zona, circuito, fallos, quemadas, jugadores}`), ignora demos; es global y no tiene endpoint ni panel.

| Necesidad del docente | Estado |
|---|---|
| Fallos por zona | Sí (agregado y por intento) |
| Fallos por nivel | Sí, con la columna `nivel` del CSV |
| Fallos por pieza | Sí en el CSV (`piezas` vs `pieza_correcta`) |
| Por circuito/familia por intento | No: falta la columna `circuito` |
| Por concepto | No en el servidor; el mapa `CONCEPTO` vive en el cliente y está marcado como supuesto |
| Por estudiante | No hasta cablear `alumnoId` |
| Por sesión | Débil: `sesion = sala` |

### 5.10 Por qué Supabase y no PostgreSQL propio (decisión del equipo, pendiente de ratificar)

PostgreSQL gestionado (sin servidor que instalar, parchear ni respaldar); RLS y API generada; plan gratuito suficiente; sigue siendo PostgreSQL estándar y se puede migrar. Contrapartida: los datos pasan a un tercero, cuya ubicación debe constar en el aviso.

### 5.11 Exportación

`exportacion-datos/EXPORTACION-DATOS.md` (5-nov): JSON por partida, CSV por intento y JSON en vivo. El CSV de `partidas/` y el de `bench-out/` tienen el mismo contenido. Descarga desde el panel (`GET /api/partidas/:id/csv`): **ruta propuesta, no implementada**. Hoy los archivos se pueden entregar tal cual.

### 5.12 Resumen: hecho / en diseño / pendiente

| Tema | Hecho (verificado) | En diseño | Pendiente / confirmar con el compañero |
|---|---|---|---|
| Persistencia | JSON, CSV, vivo, escritura atómica | Tablas Supabase | Dónde vive la conexión y quién sube los datos |
| Esquema | Tipos TS en `types.ts` | 8 tablas (5.4) | Quién crea las tablas; el `.sql` no se encontró |
| RLS y RPC `registrar_partida` | — | Citados | Sin texto verificable |
| Retención 12 meses | `purgarVencidos`, `purgarBench`, ciclo 24 h, pruebas | Igual en la base | Mecanismo en Supabase |
| Supresión | `eliminarDatosDeAlumno` (sin efecto sin `alumnoId`) | Por `alumno_id` | Cablear `alumnoId` |
| Minimización | CSV sin alias; sin IP; id opaco | Sin `semilla` en la nube | Qué campos suben |
| Aviso de privacidad | 4 páginas | — | Mencionar Supabase si almacena datos |
| Claves | `.env*` ignorado | `service_role` solo en servidor | Dónde se guardan |
| Analítica | `fallosPorZona` | Por concepto, nivel y pieza vía SQL | Panel, API, columna `circuito` |
| Panel y API | Contrato escrito | API Express | No existe en el repositorio |

Las 13 preguntas de la sección D sobre datos están en el Anexo B.2.

---

## 6. CI/CD, infraestructura, despliegue y calidad

### 6.1 Integración continua

Repositorio `Serious-Game-1VS1/Circuit-Game` en GitHub. Un único workflow, `.github/workflows/ci.yml` (el antiguo `ci-cd.yml` se eliminó por redundante y roto; sus últimas ejecuciones del 3-nov figuran como «CI/CD Pipeline» fallidas).

| Aspecto | Configuración |
|---|---|
| Disparadores | `push` a `audio` y `main`; `pull_request` hacia `main` (verificado). No corre en `develop` ni `feature/*` |
| Permisos | `contents: read` |
| Concurrencia | Un grupo por workflow y rama con `cancel-in-progress` |
| Máquina | `ubuntu-latest`, 15 min por job, Node 22, caché npm |

**Job «Cliente»** (`VITE_TRANSPORT=local`): `npm ci` en `cliente/` y `spike/`; `npx tsc --noEmit`; `npm test`; `npm run build` local; build de producción con `VITE_TRANSPORT=photon` y App ID ficticio (`ci-dummy`), sin secretos.

**Job «Spike (árbitro)»**: `npm ci`, `npm run lint` (ESLint), `npx tsc --noEmit`, `npm test`. Sin build (corre con `tsx`). El cliente no tiene lint.

**Resultados** (API pública de GitHub, últimas 15 de 46 ejecuciones): «CI» 13 de 13 exitosas; las 2 fallidas son del workflow eliminado. Duración 72–126 s (mediana ≈ 100 s; recientes 80–104 s). Último: éxito, `audio`, 9-nov 23:15 UTC. **El CI no ejecuta `validar:sorteos` ni mide cobertura** (relevante para RNF-07).

### 6.2 Entrega continua: es MANUAL

Cada publicación la ejecuta una persona siguiendo `spike/deploy/PUBLICAR.md` (y `spike/deploy/azure/GUIA-AZURE.md` para crear la VM). Razones (no documentadas como decisión formal): dos personas, un solo entorno, y el árbitro requiere SSH a una VM con una sola IP autorizada.

**Procedimiento (primero cliente, luego árbitro).**

1. **Comprobación previa:** árbol limpio; CI verde del commit exacto (API de check-runs); App ID y región iguales en ambos lados.
2. **Build del cliente** con `VITE_TRANSPORT=photon`, `VITE_PHOTON_APP_ID`, `VITE_PHOTON_REGION=us`.
3. **`dist/version.json`** con commit, fecha y `protocolo: 2`; no se versiona.
4. **Publicar:** `swa deploy ./dist --env production` al recurso `circuitsync-juego`; token por variable de entorno, nunca en git. Comprobar `Content-Security-Policy` con `curl -sI` y el commit en `/version.json`.
5. **Árbitro** en `arbitro-vm` (grupo `circuitsync-rg`): SSH por 443; respaldo `spike.bak-vN`; subir código y ejecutar `sudo bash instalar.sh` (Node 22, usuario de servicio, `npm ci`, unidad systemd y endurecimiento, sin pisar `arbitro.env`).
6. **Verificación:** `systemctl status arbitro` activo; log «Photon (us) · sala nueva, código: …»; la Sala no muestra el aviso naranja de «versión distinta».

**Por qué el orden:** cliente nuevo con árbitro viejo degrada sin romperse; árbitro nuevo con cliente viejo puede fallar en familias desconocidas.

**Rollback.** Árbitro: restaurar `spike.bak-vN` y reiniciar el servicio. Cliente: volver a publicar el `dist` anterior (guardado en un directorio temporal de la sesión, **no permanente**) o reconstruir desde el commit anterior. Es el punto más débil: no hay artefacto versionado permanente.

**Versiones desplegadas recientes** (`PUBLICAR.md`, verificado):

| Versión | Fecha | Alcance | Commit | Cambio principal |
|---|---|---|---|---|
| v12 | 6-nov | Cliente y árbitro | 5e73266 | Variedad de mecánicas en nivel 1 y mixto; puntas del multímetro |
| v13 | 6-nov | Cliente y árbitro | 44775a5 | Corrección del multímetro; `detalle` en el rechazo (aditivo) |
| v14 | 6-nov | Cliente (título «solo cliente») y luego árbitro instalado el mismo día | 6996815 | Tutorial guiado, intro de ~21 s; árbitro blindado ante fallos de disco, Photon y salas ociosas |
| v15 | 9-nov | Solo cliente | 40f50dd | Aviso de privacidad sin «ID de alumno», salida del tutorial, cierre de sala |

**Estado:** cliente v15 y árbitro v14. Despliegues documentados v1–v15 desde el 30-oct. Los commits posteriores **f89a7f2** («Distingue los fusibles en la medición del árbitro») y **aca7bff** (nombres de niveles, cadena y fusible, tutorial de la Placa EXP., podio) **no constan como desplegados**. [Verificar: si ya se publicaron; f89a7f2 afectaría al árbitro y exigiría desplegar también la VM.]

**Qué haría falta para automatizar** (propuesta sin implementar; 1 a 2 días estimados, no medido): job `deploy` dependiente de los de prueba y solo en `main`; secretos (token SWA, App ID y región); para el árbitro, clave SSH dedicada y regla temporal en el NSG o un ejecutor autohospedado (la parte de mayor riesgo); entorno con aprobación manual y etiqueta por versión para rollback desde artefacto. No se justifica antes de la demo.

### 6.3 Infraestructura

```
 Jugador (navegador, HTTPS)
    |  descarga estática                       |  WSS 443 (juego)
    v                                          v
 juego.circuitsyncjuego.com            Photon Realtime Cloud (región us)
 Azure Static Web Apps `circuitsync-juego`      ^   (plan gratuito, 20 CCU)
 (plan Free, CDN, TLS gestionado,               |  WSS 443 saliente
  CSP en staticwebapp.config.json)              |
                                      Azure VM `arbitro-vm` (East US, Virginia)
                                      Ubuntu 24.04, Standard_B1s, servicio systemd `arbitro`
                                      (solo conexiones salientes; ingreso: SSH 443 desde 1 IP)
```

(El tamaño B1s es el de la guía; el real no se verificó.)

- **Cliente:** Static Web Apps (Free) con dominio `juego.circuitsyncjuego.com` (CNAME) y TLS de Azure. Respaldo: `purple-bush-048e9630f.2.azurestaticapps.net` (`DEMO-PLAN-B.md`).
- **Cabeceras** (`staticwebapp.config.json`): CSP en modo enforce (`default-src 'self'`, `connect-src` solo el sitio y los hosts WSS de Photon, `frame-ancestors 'none'`, `object-src 'none'`), HSTS de un año, `X-Frame-Options: DENY`, `Permissions-Policy` restrictiva (sin cámara, micrófono ni geolocalización), `Cross-Origin-Opener-Policy: same-origin`, caché inmutable de un año en `/assets/*`. Escaneos del 30-oct: MDN Observatory A+, securityheaders A+, SSL Labs A (`POSTURA-SEGURIDAD.md`).
- **Árbitro:** un proceso Node en `arbitro-vm` con reinicio automático por systemd; una sala libre por nivel hasta `MAX_SALAS=6`; sin puertos de juego.
- **Por qué Virginia:** el trayecto jugador → Photon → árbitro → Photon → jugador cruza la distancia a Photon una sola vez si el árbitro está en la misma región (cifras y limitaciones en 4.7).
- **Costos** (estimados, no verificados en la calculadora): VM B1s ≈ USD 8–10/mes asignada; SWA Free y Photon gratuito sin costo; dominio: el anexo de preguntas cita 10,46 USD/año (no consta en el repositorio, confirmar); crédito Azure for Students ≈ USD 100. Apagar desde el SO no detiene el cobro: `az vm deallocate`.
- **Variables del árbitro** (`arbitro.env.example`; el real en `/etc/circuitsync/arbitro.env`, fuera de git): `PHOTON_APP_ID` (obligatoria), `PHOTON_REGION`, `MAX_SALAS`, `DOCENTE_DATA`; opcionales `LIMITE_MIN`, `NIVEL`, `SEMILLA`, `DEMO`, `DOCENTE_USER`, `DOCENTE_PASS_HASH`. Del cliente: 3.7.
- **Endurecimiento systemd** (`endurecimiento.conf`): `NoNewPrivileges`, `ProtectSystem=strict` (escritura solo en `/opt/circuitsync` y `/var/lib/circuitsync`), `ProtectHome`, `PrivateTmp`, `PrivateDevices`, protección de kernel, sin capacidades, familias de red limitadas, filtro de llamadas al sistema, `UMask=0077`; usuario `arbitro` sin shell. `systemd-analyze security`: de 8,7 (EXPUESTO) a 1,3 (OK). Además `ufw` solo con 443, `fail2ban`, sshd sin contraseña ni root, NSG con una IP, actualizaciones automáticas y journal de 30 días.

### 6.4 Calidad y pruebas

**Pruebas automáticas ejecutadas el 9-nov-2026** (`npx vitest run`):

| Paquete | Archivos | Pruebas | Duración aprox. |
|---|---|---|---|
| `cliente/` | 31 | **414 / 414** pasan | 8–21 s según la corrida |
| `spike/` (árbitro) | 23 | **277 pasan, 1 omitida** (278) | 68–72 s |
| **Total** | 54 | **691 pasan, 1 omitida** | — |

La omitida es la de conexión a Photon real (requiere App ID). En `spike/`, `npm run lint` y `npx tsc --noEmit` sin errores. **No usar los «99 pasan y 1 se omite» de `spike/README.md`, que están desactualizados** (Anexo F).

**Qué cubren.** Cliente: red y transporte, pantalla y vista, progreso, podio, placas y tableros, multímetro y puntas, tutorial y guías (velo, mano, Chispa, puertas, intro), práctica y bot, mejoras, sabotaje, perfil, dominio, logros, alumno, audio, sprites y reloj. Árbitro: árbitro y reglas (`arbiter`, `penalties`, `sabotaje`, `detalle-rechazo`, `medirCoste`), motor (`circuit`, `engine`, `medir`, `dial`, `cadena`, `placa3`), generador y niveles (`generador`, `nivel2-*`, `nivel3`), transporte (`transport`, `photon-conexion`) y módulo docente (`docente`, `alumnos`, `retencion`); más `stats.test.ts` y `remoto-args.test.ts` en `src/bench/`.

**Estrés y propiedades.** Generador: 500 sorteos por nivel en CI; 10 000 a mano con `npm run validar:sorteos` (incluye mixto, demos, 18 primeras oleadas y la placa experta); 1000 semillas por perfil para presupuesto y regeneración del otro jugador; nivel 3 con 3000 semillas; oleadas con 300 sorteos; reparto parejo de la resistencia correcta. Placa experta: «el dial coincide con el veredicto» con 300 semillas por plantilla. Duelo completo con bots sobre el relé local (desconexión, reconexión, rechazos, CSV).

**Otras prácticas.** `tsc` estricto en ambos paquetes y ESLint en `spike/`, dentro del CI; revisiones de código por agentes; auditoría `SEGURIDAD-AUDITORIA.md` (S-01 a S-12). QA con probadores: protocolo en `TEST-USUARIOS.md` (código P1, P2…, SUS) y capturas en `cliente/capturas-qa-b/` (16 imágenes) y `capturas-niveles-prod/`. **(confirmar)** cuántos probadores participaron y sus resultados.

**Límites honestos.** Sin pruebas de interfaz de extremo a extremo en el CI (validación visual con capturas); sin pruebas contra Photon real; sin medición de cobertura; sin pruebas de un servidor docente porque no existe.

### 6.5 Seguridad de dependencias

- `npm audit --omit=dev`: **0 vulnerabilidades** en `cliente/` y `spike/` (9-nov). Dependencias de ejecución: `phaser`; `photon-realtime` y `ws`.
- DevDependencies del árbitro: S-09 registró 6 alertas (2 críticas, 1 alta, 3 moderadas) en la cadena `vitest@2` (verificado: `spike/package.json` declara `vitest ^2.1.0`), solo en pruebas. Remedio: subir a `vitest@5` como el cliente. No se volvió a ejecutar el `npm audit` completo (confirmar si siguen vigentes).
- Secretos fuera de git: la clave SSH, `arbitro.env` y el token de SWA. El App ID de Photon viaja en el JS público pero no se versiona. El cliente no usa `innerHTML` ni `eval`.
- **Atención (de F, pregunta 34):** el repositorio es público y contiene claves de Jira en comentarios y el correo institucional del autor en commits viejos (según `handoff.md`; confirmar).

### 6.6 Observabilidad

Hay: `journalctl -u arbitro` (estado, códigos de sala, fases, errores de Photon, purga; sin alias ni semilla; 30 días); reinicio automático por systemd; registros CSV/JSON. UptimeRobot figura como tarea pendiente en `DEMO-CHECKLIST.md` (confirmar). **No hay:** métricas de CPU, memoria o salas, alertas sobre el árbitro (un chequeo del sitio estático no detecta que el árbitro esté caído), agregación de logs, telemetría de errores del cliente ni trazas.

### 6.7 Gestión del proyecto

- **Jira**, proyecto SCRUM: 5 épicas (SCRUM-98 a 102) e hitos R1 duelo 1v1 (13-nov-2026, cerrado el 9-nov), R2 Lote 2 + Supabase + panel D2 (11-dic, redefinido el 9-nov), R3 núcleo completo (8-ene-2027), R4 Release 1.0 (5-feb-2027). Conteo verificado por la sección F: 111 incidencias (la numeración llega a SCRUM-181; SCRUM-178 no existe).
- **Ramas:** `main` (producción nominal, la más atrasada), `develop`, `audio` (trabajo actual; dispara el CI y de ella se despliega), más `feature/SCRUM`, `medir-latencia`, `mejora-claridad-demo`.
- **Commits:** títulos simples en español, sin claves de Jira ni fechas; sin force push. La política pide PR con aprobación del otro integrante; el historial reciente muestra trabajo directo en `audio` (confirmar protección de ramas).
- **Documentos:** `spike/README.md`, `CONTRIBUTING.md`, `DOCENTE-CONTRATO.md`, `SEGURIDAD-AUDITORIA.md`, `MEDIR-LATENCIA.md`, `PUBLICAR.md`, `GUIA-AZURE.md`; en `cliente/`: `README.md`, `DEMO-GUION.md`, `DEMO-CHECKLIST.md`, `DEMO-PLAN-B.md`, `ENSAYO-DEMO.md`, `TEST-USUARIOS.md`, `CUMPLIR.md`, `INFORME-MODOS.md`, `REFERENCIAS-ELECTRONICA.md`, `CAMBIOS-PENDIENTES.md`; `cronograma/`, `propuestas/`; `decisiones-circuitsync.md` y `handoff.md` (locales, fuera de git).

### 6.8 Riesgos operativos de la demo (14-nov)

| Riesgo | Prob. | Impacto | Mitigación y plan B |
|---|---|---|---|
| Red de la UDLA bloquea WSS 443 o cae | Media | Alto | Hotspot o datos móviles; probar `/version.json`; ensayo en el lugar. Plan B: Aprender, Practicar y Jugar solo funcionan sin red una vez cargada la página; relé local (`npm run serve:demo5`) en la misma WiFi |
| Photon gratuito: 20 CCU | Baja | Alto | 6 salas = 18 CCU; pedir ≤ 8 dispositivos a la audiencia |
| Árbitro o VM caídos | Baja | Alto | `systemctl restart arbitro`; `az vm start`; SSH abierto antes de empezar; sin alerta automática |
| SSH no entra (cambió la IP) | Media | Medio | `az network nsg rule update`; verificar a T-1 día y T-1 hora |
| Push accidental a `main` | Baja | Alto | `main` no despliega; congelar versión desde T-2 días |
| Despliegue con error | Baja | Alto | Lista de comprobación; `version.json`; rollback del cliente depende de una copia local |
| `LIMITE_MIN=5` olvidado o `DEMO=1` activo | Media/Baja | Medio | Revisar `arbitro.env` a T-1 día |
| Certificado o dominio | Muy baja | Alto | Hostname de respaldo |
| Carga en frío lenta (246 PNG) | Media | Medio | Precargar el sitio en los dispositivos |

**No verificado en esta revisión:** estado real de la VM (sin SSH ni `az`); si aca7bff/f89a7f2 están desplegados; resultados de probadores; medición desde la UDLA; `npm audit` completo; protección de ramas; costos reales.

---

## 7. Avance, riesgos y plan

Fuentes: Jira SCRUM (consulta JQL del 9-nov, solo lectura), `Anteproyecto_CircuitSync_Formato_v1.docx` (RF-01..07, RNF-01..07), `cronograma/CRONOGRAMA-2026-11-09.md`, `cronograma/CAMBIOS-JIRA-2026-11-09.md` y el código.

### 7.1 Método de medición del avance

**En una línea:** el **60 % se cumple solo como «incidencias de Jira cerradas» (61 de 102 = 59,8 %)**. Ponderado por entregable, el avance real está entre **47 % y 58 %, punto medio ≈ 52 %**. Al 14-nov no llegará al 60 % ponderado. Lo honesto es decir las dos cifras con su nombre.

#### 7.1.a Por incidencias de Jira

Consulta `project = SCRUM ORDER BY key ASC` (111 incidencias; **SCRUM-178 no existe**: Jira devuelve 404, aunque el cronograma la cita).

| Concepto | Cantidad |
|---|---|
| Incidencias en el proyecto | 111 |
| Épicas (SCRUM-98..102), excluidas | 5 |
| Descartadas/duplicadas sin trabajo real (SCRUM-4 y 112 descartadas; 52 y 153 duplicadas de 154), excluidas | 4 |
| **Incidencias de trabajo contadas** | **102** |
| Finalizadas | **61** |
| En curso | 2 (SCRUM-142 analítica, SCRUM-179 latencia UDLA) |
| Por hacer | 39 |

| Épica | Fechas plan | Hechas / total | % |
|---|---|---|---|
| SCRUM-98 Concepto y diseño | 12–16 oct | 16 / 16 | 100 % (cerrada) |
| SCRUM-99 Vertical Slice | 19-oct → 13-nov | 37 / 45 (+2 en curso) | 82 % |
| SCRUM-100 Producción de contenido | 16-nov → 8-ene | 0 / 12 | 0 % |
| SCRUM-101 Integración y QA | 11–29 ene | 0 / 9 | 0 % |
| SCRUM-102 Cierre | 1–12 feb | 0 / 3 | 0 % |
| Sin épica (documentos, tesis, 170–176) | — | 8 / 17 | 47 % |

1. **Conteo simple:** 61 / 102 = **59,8 %** (60,8 % si las 2 en curso cuentan media).
2. **Ponderado por días de épica** (Jira no tiene puntos ni horas): (5·100 % + 26·82 % + 54·0 + 19·0 + 12·0) / 116 = **22,7 %** (25,4 % sin los 12 días de receso).
3. **Hitos:** R1 (SCRUM-32) cerrada; R2 (SCRUM-48), R3 (SCRUM-66) y R4 (SCRUM-74) por hacer → **25 %**.
4. **Calendario consumido:** del 5-oct al 12-feb hay 130 días; al 9-nov, 35 (**27 %**); al 14-nov, 40 (**31 %**).

**Por qué difieren:** las incidencias del Vertical Slice son pequeñas y muchas; lo que queda son pocas incidencias grandes (panel, BD, validación, ISO 25010, documento). Contar tickets sobrestima; ponderar por días de épica subestima (el equipo va adelantado frente al calendario).

**Inconsistencias de Jira que el comité podría notar** (no se tocaron):
- R1 (SCRUM-32) cerrada con dos tareas de su épica abiertas al 13-nov: SCRUM-168 (documento del Vertical Slice) y SCRUM-179 (latencia UDLA).
- La etiqueta «descartada» sigue puesta en incidencias vigentes (SCRUM-63, 65, 66, 69, 73, 96, 109, 116, 135, 142, 152, 161, 162) y en SCRUM-115 (finalizada); se trataron como **vigentes**.
- SCRUM-160 y SCRUM-161 tienen casi el mismo título.
- La «fecha de resolución» es cuándo se marcó, no cuándo se terminó (cierres en lote el 19-oct y el 7-nov).

#### 7.1.b Por requisitos del anteproyecto

(b1) **implementado**; (b2) **verificado con la métrica del anteproyecto** (ISO 25010 / criterios de aceptación).

| Req. | Qué pide | Estado | b1 | b2 | Evidencia |
|---|---|---|---|---|---|
| RF-01 | Docente: login, CRUD de sesiones con código, cerrar partida, emparejar | **Pendiente** | 0 | 0 | Sin endpoint ni pantalla (`DOCENTE-CONTRATO.md` es la propuesta); SCRUM-58, 61, 62, 152 |
| RF-02 | Entrar con código y alias, 1v1, Listo, 3-2-1, practicar | **Hecho** (el código lo genera el árbitro, no aún el docente) | 1 | 1 | `arbiter.test.ts`, `transport.test.ts`; SCRUM-21, 22, 151 |
| RF-03 | Árbitro autoritativo, progreso público al rival, reconexión 30 s | **Hecho** (el código guarda el asiento 5 min, más que los 30 s pedidos) | 1 | 1 | `arbiter.ts` (`rivalView`), `photon-conexion.test.ts`; SCRUM-23, 44, 89 |
| RF-04 | Motor de circuitos (MNA, LED, focos, motores, abierto, corto) | **Hecho** | 1 | 1 | `circuit.test.ts`, `medir.test.ts`, `cadena.test.ts`; SCRUM-24, 28 |
| RF-05 | Taller: cola de pods, 4 zonas, multímetro, aguja, tutorial | **Hecho** | 1 | 1 | `taller.ts`, `multimetro.ts`, `tutorial.ts`, `dial.test.ts`; SCRUM-33, 145, 149, 144 |
| RF-06 | Pods por nivel, penalizar, interferencia, turbo, ganador, carrera | **Parcial** (falta turbo visual SCRUM-154, EXPERTO completo SCRUM-155, calibrar SCRUM-45) | 0,75 | 0,5 | `generador.test.ts`, `penalties.test.ts`, `sabotaje.test.ts`, `nivel3.test.ts`; SCRUM-150, 43, 55 |
| RF-07 | Monitoreo en vivo, resultados, analítica de fallos, CSV | **Parcial** (datos sí, panel no) | 0,3 | 0 | `registro.ts`, `almacen.ts`, `analitica.ts`, `docente.test.ts`; SCRUM-59, 63, 64, 65, 181 |
| RNF-01 | 100 % criterios «Debe», 38 circuitos < 1 %, 10 000 sorteos | **Parcial** | 0,5 | 0 | Pruebas y `validar:sorteos`; sin acta; discrepancia 37 vs 38 circuitos sin resolver |
| RNF-02 | p95 ≤ 150 / 250 ms en el laboratorio, 1 y 4 duelos | **Parcial** | 0,4 | 0 | Indicio ≈ 100 ms (Codespace, 1 duelo, red de casa). Falta UDLA (SCRUM-179) y 4 duelos ≥ 300 muestras |
| RNF-03 | 7 de 8 completan el tutorial ≤ 3 min sin ayuda; SUS | **Parcial** (tutorial hecho, sin medir) | 0,25 | 0 | `TEST-USUARIOS.md`; `capturas-qa-b/`; sin resultados |
| RNF-04 | 10 flujos en Chrome/Edge, Android, iOS, 360/1440/1920 px | **Parcial** | 0,5 | 0 | Sitio en Azure, aviso de girar el teléfono; matriz no ejecutada (SCRUM-157) |
| RNF-05 | 9 de 10 cortes de 5 s reincorporan en ≤ 10 s | **Parcial** | 0,6 | 0 | Reconexión implementada y probada en unidad; faltan los 10 cortes |
| RNF-06 | Eventos falsos rechazados, solución nunca al cliente, 401/403, HTTPS/WSS, alias | **Parcial** | 0,6 | 0 | `POSTURA-SEGURIDAD.md`, `eventoAceptable`; panel aún no aplica |
| RNF-07 | Fallas por JSON validado, cobertura ≥ 80 %, 10 000 sorteos en el pipeline | **Parcial** | 0,5 | 0 | SCRUM-36; `ci.yml` no corre `validar:sorteos` ni mide cobertura |

- **(b1):** RF 5,05/7 (72 %) + RNF 3,35/7 (48 %) = 8,4/14 = **60 %**.
- **(b2):** RF 4,5/7 + RNF 0/7 = 4,5/14 = **32 %**. Ningún RNF tiene aún verificación formal (tareas de enero: SCRUM-156, 157, 96).

#### 7.1.c Por entregables de la tesis

| Componente | Hecho (verificado) | Falta | % estimado |
|---|---|---|---|
| **Software de juego** (cliente + árbitro + despliegue) | Duelo 1v1 en línea, niveles, práctica, Jugar solo, tutorial, multímetro, carrera/podio, XP/logros, audio, Azure + dominio, CI, 691 pruebas | Lote 2, EXPERTO completo, turbo visual, calibración, carga de 4 duelos, compatibilidad, latencia UDLA, ajustes tras validación | **80–90 %** |
| **Backend docente / BD / panel** | Contrato D1, escritura atómica JSON/CSV/vivo, analítica con pruebas, retención de 12 meses | API Express (D2), panel (D3), Supabase (SCRUM-177), login, monitoreo y analítica en pantalla | **15–25 %** |
| **Documento y validación** | Anteproyecto (secc. 1–5, 10, 11), encuesta n = 20, entrevistas y cuestionario, protocolo de pruebas, documentos del comité | Capítulos 6–9, Resumen/Abstract, Anexos 4–9 y Tablas 22–27, validación con 8 estudiantes, ISO 25010, defensa | **15–25 %** |

Pesos (supuesto declarado; Jira no tiene horas): juego 50 %, backend/panel 20 %, documento y validación 30 %.
- Mínimo: 0,5·80 + 0,2·15 + 0,3·15 = **47,5 %**; máximo: 0,5·90 + 0,2·25 + 0,3·25 = **57,5 %**; **punto medio ≈ 52 %**.
- Sensibilidad: 40/25/35 → 41–51 % (medio 46 %); 60/15/25 → 54–64 % (medio 59 %). Solo se toca el 60 % si el juego pesa 60 % o más **y** se toma el extremo optimista.

#### 7.1.d Consolidado

| Método | Resultado |
|---|---|
| Jira, conteo simple | 59,8 % |
| Jira, ponderado por días de épica | 22,7–25,4 % |
| Jira, hitos R1..R4 | 25 % |
| Requisitos implementados (b1) | 60 % |
| Requisitos verificados con métrica (b2) | 32 % |
| **Entregables ponderados (c)** | **47,5–57,5 %, medio ≈ 52 %** |

**Rango honesto para presentar: 47–58 %, punto medio ≈ 52 %.** Frase verdadera: «el **60 % de las incidencias** del backlog está cerrado y el **60 % de la funcionalidad** de los requisitos está implementada; el avance ponderado ronda el 50 %, porque lo pendiente (panel, BD, validación y documento) es poco en número pero grande en esfuerzo». No decir «60 % del proyecto» sin esa aclaración.

**Para llegar al 60 % ponderado** (≈ +8 puntos): backend/panel de ~20 % a ~50 % (API D2 con login, sesiones, `vivo/` y partidas: SCRUM-61, 62, 181; Supabase operativo: SCRUM-177) y documento de ~20 % a ~30 % (capítulos de diseño e implementación, Anexos 4–9, Tablas 22–27, SCRUM-161, o al menos SCRUM-168).

**Realista del 9 al 14-nov:** SCRUM-179, SCRUM-168 y el ensayo: **≈ 52–54 % al 14-nov**. Panel y Supabase dependen del compañero (4–18 dic); no conviene forzarlos.

### 7.2 Hitos cumplidos

| Fecha | Hito | Evidencia |
|---|---|---|
| 5–16 oct | Concepto y diseño cerrados (SCRUM-98): sílabo, encuesta n = 20, entrevistas, cuestionario, RF, GDD, C4, modelo de datos, Figma | SCRUM-13..17, 79–87 |
| 14-oct | Aval del tutor al 1v1 | Teams (handoff) |
| 19-oct | Motor DC, sincronización 1v1, reloj/reconexión/desempate | SCRUM-28, 23, 89 |
| 19–23 oct | Latencia: local 3,8 ms; Photon `us` 199 ms; `sa` 355 ms; árbitro en Virginia p95 ≈ 100 ms | `MEDIR-LATENCIA.md` |
| 23-oct | CI, práctica, código y alias, CSV por intento, sprites (parte 1) | SCRUM-1, 151, 21, 92, 143 |
| 27-oct | Generador por semilla con niveles; familias en JSON validado | SCRUM-150, 36 |
| 29–30 oct | Despliegue en Azure, dominio, escaneos A+/A+/A, retención activa | `PUBLICAR.md`, `POSTURA-SEGURIDAD.md` |
| 31-oct–9-nov | Despliegues versionados hasta v15 con respaldo y `/version.json` | `PUBLICAR.md` |
| 3-nov | Carrera, podio, reconexión; multímetro; audio | SCRUM-43, 149, 165 |
| 4-nov | Tutorial interactivo con «Saltar» | SCRUM-144 |
| 7-nov | Salas por código sobre Photon; árbitro en salas Photon; acción-progreso-recompensa | SCRUM-88, 2, 166 |
| 9-nov | R1 cerrada; niveles FÁCIL/NORMAL/EXPERTO (+PROGRESIVO); fusibles distinguibles; v15 desplegada | SCRUM-32, 170–176 |
| — | QA con personas ajenas: protocolo y capturas | **Número de probadores y resultados: (confirmar)** |

(«Fusibles distinguibles» corresponde al commit f89a7f2, que no consta desplegado: [Verificar].)

### 7.3 Lo pendiente y su plan (`CRONOGRAMA-2026-11-09.md`)

| Semana | Trabajo | Incidencias |
|---|---|---|
| 9–13 nov | Congelar versión, ensayo, latencia UDLA, documento del Vertical Slice | 179, 168 (178 citada pero inexistente en Jira) |
| 14-nov | Demo al comité | — |
| 16–20 nov | Feedback; wireframe del panel; gráficos de necesidades | 167, 84, 95 |
| 23–27 nov | Lote 2; documentos reprogramados | 110, 111, 113, 114 |
| 30 nov–4 dic | API docente y login/sesión | 61, 62 |
| 7–11 dic | **R2**: Lote 2 + Supabase + panel D2; calibrar | 48, 177, 45, 69 |
| 14–18 dic | Panel completo; documentar el paso a Supabase | 58, 180 |
| 21 dic–1 ene | Receso | — |
| 4–8 ene | **R3**: resultados, CSV, monitoreo, analítica | 59, 63, 64, 65, 181, 66 |
| 11–15 ene | Integración, carga (4 duelos), seguridad, compatibilidad | 116, 156, 157 |
| 22-ene | Validación ronda 1 (4 estudiantes) | 73, 154 |
| 29-ene | Validación ronda 2 e **ISO 25010**; EXPERTO completo | 135, 96, 155 |
| 1–5 feb | **R4** Release 1.0 | 74, 109, 159, 161 |
| 8–12 feb | Documento final | 160, 162 |
| por confirmar | Defensa | 163 |

Decisiones abiertas: P4 (PROGRESIVO, ¿nivel o modo?), P6 (convocatoria de los 8 estudiantes), P7 (fecha de defensa), P8 (evidencia de SCRUM-46, 49, 166), P9 (usuario de Jira para Mauro).

### 7.4 Riesgos del proyecto

| # | Riesgo | P | I | Mitigación / plan B |
|---|---|---|---|---|
| 1 | **Panel y BD dependen del compañero (Mauro)**; no hay código de API ni de Supabase en el repo; tareas sin asignar (P9) | A | A | Contrato D1 fijado y funciones probadas. Plan B: panel mínimo de solo lectura sobre JSON y CSV (SCRUM-180), hecho por Ricardo si el 4-dic no hay API |
| 2 | Tiempo: lo grande queda para dic–ene con receso; 2 personas, 480 h | A | A | Orden de recorte: turbo, interferencia, EXPERTO; **nunca niveles 1 y 2** |
| 3 | Validación: convocatoria no confirmada (P6); 8 estudiantes no son una clase | M | A | Fijar fechas en noviembre; resultados descriptivos |
| 4 | Latencia en la UDLA sin medir | M | M | SCRUM-179; árbitro ya en East US; relé local |
| 5 | Photon caído o límite de 20 CCU | B–M | A en la demo | `DEMO-PLAN-B.md` |
| 6 | VM única sin alta disponibilidad ni copias de resultados | M | M | systemd reinicia en ≈ 5 s; asiento guardado 5 min; para datos reales, servicio gestionado o copia programada (pendiente) |
| 7 | Privacidad / menores; aviso sin Supabase | M | A | Solo alias; retención activa; actualizar aviso; autorización institucional (confirmar) |
| 8 | Despliegue manual | M | M | Respaldo por versión y `/version.json`; CD después de la demo |
| 9 | Deuda documental (README, CONTRIBUTING, Jira) | A | B–M | Anexo F |
| 10 | Avisos de `npm audit` en devDependencies (cadena `vitest@2`) | M | M | Confirmar; subir a `vitest@5`; rutina mensual |
| 11 | Seguir cambiando el diseño | M | A | Regla «pulir lo acordado» |

(La versión original del riesgo 6 decía «reconexión 30 s»; se corrigió a 5 min según el código.)

---

## Glosario

| Término | Significado en este proyecto |
|---|---|
| **Árbitro autoritativo** | Proceso Node (`spike/src/arbiter/arbiter.ts`) que tiene la única copia válida del estado: genera los pods, conoce la solución, valida cada jugada, cronometra y decide al ganador. Los clientes solo envían intenciones |
| **Semilla** | Número que alimenta el generador pseudoaleatorio `mulberry32`; con la misma semilla, nivel y modo demo se regeneran exactamente los mismos 5 pods. Solo la conoce el árbitro |
| **Pod** | Nave averiada que llega al taller; tiene de 1 a 4 zonas con fallas. Se gana despachando 5 |
| **Zona** | Parte del pod (Radar, Cabina, Turbina, Reactor) con una falla eléctrica que se repara y se valida con CHECK |
| **Familia / mecánica** | Tipo de falla (led, cabina, cadena, fusible, luces, interruptor, combinar, divisor, protegido, fusible3, placa3) |
| **Despachar** | Enviar un pod con todas sus zonas reparadas; lo valida el árbitro |
| **Quemada** | Veredicto «se quema» o cortocircuito; bloquea 4 s y cuenta para el desempate |
| **Llama / pod limpio** | Pod despachado sin fallos |
| **Sabotaje** | Efecto (humo, enfriamiento largo, sin pista) que el árbitro aplica al rival tras 3 pods limpios seguidos |
| **Photon Realtime** | Servicio en la nube de Exit Games que reenvía mensajes entre participantes de una sala; aquí solo es transporte |
| **MasterClient / anfitrión** | Participante que crea la sala Photon; en CircuitSync, el árbitro |
| **CCU** | *Concurrent users*: conexiones simultáneas a Photon. El plan gratuito admite 20; cada sala usa 3 |
| **WSS** | WebSocket seguro (sobre TLS), puerto 443 |
| **Relé local** | Servidor WebSocket propio (`ws://localhost:8787`) que imita a Photon para desarrollo, pruebas y plan B |
| **Protocolo / PROTOCOL_VERSION** | Conjunto de mensajes JSON entre cliente y árbitro (`protocol.ts`); versión actual 2 |
| **PodView / RivalView** | Vistas que el árbitro envía al cliente: el circuito visible sin solución y el progreso público del rival |
| **MNA** | Análisis nodal modificado: método con el que el motor resuelve el circuito de corriente continua |
| **p95** | Percentil 95: el 95 % de las mediciones de latencia está por debajo de ese valor |
| **RTT** | Tiempo de ida y vuelta de un mensaje |
| **SWA** | Azure Static Web Apps: alojamiento del sitio estático del cliente con CDN y TLS |
| **VM / NSG** | Máquina virtual de Azure (`arbitro-vm`) y su grupo de seguridad de red (reglas de entrada) |
| **systemd** | Gestor de servicios de Linux que mantiene vivo al árbitro y aplica el endurecimiento |
| **CSP / HSTS** | Cabeceras de seguridad: política de contenido permitido y obligación de HTTPS |
| **CI / CD** | Integración continua (pruebas automáticas en cada push) / entrega continua (aquí manual) |
| **Supabase** | PostgreSQL gestionado con API y RLS, previsto para la base docente; no está en el repositorio |
| **RLS** | *Row Level Security*: reglas de PostgreSQL que limitan qué filas ve cada usuario |
| **RPC** | Función del servidor de base de datos invocable remotamente (p. ej. la prevista `registrar_partida`) |
| **`service_role`** | Clave de Supabase con todos los privilegios; debe vivir solo en el servidor |
| **LOPDP** | Ley Orgánica de Protección de Datos Personales del Ecuador |
| **SUS** | *System Usability Scale*: cuestionario estándar de usabilidad (referencia 68) |
| **ISO/IEC 25010** | Modelo de calidad de software con el que se evaluarán los RNF |
| **RF / RNF** | Requisitos funcionales / no funcionales del anteproyecto |
| **Vertical Slice** | Versión jugable completa de punta a punta con alcance reducido (épica SCRUM-99) |
| **R1–R4** | Hitos de versión en Jira (R1 duelo 1v1, R2 Lote 2 + BD + panel, R3 núcleo completo, R4 Release 1.0) |
| **Lote 2** | Siguiente paquete de cambios de juego (niveles más difíciles, PROTOCOL_VERSION 3) |
| **PROGRESIVO / mixto** | Nivel cuyos pods 1–3 son de nivel 1 y 4–5 de nivel 2; el del duelo por defecto |

---

## Anexo A. Mapa de archivos

### A.1 Cliente (`cliente/src/`: 38 archivos TypeScript y `atlas.json`; `scenes/` y `assets/` vacías)

| Archivo | Responsabilidad |
|---|---|
| `main.ts` | Entrada: configura Phaser (360×640, FIT), escenas Entrar, Sala, Cuenta y Fin; enlaza `Net.onCambio` con escenas, sonido, música y perfil |
| `pantalla.ts` | Puro: tipo `Pantalla`, `reducir()`, validación de alias y código |
| `vista.ts` | Puro: textos, aguja y consejos de una zona, sin cifras eléctricas |
| `relojJuego.ts` | Reloj pausable (solo solitario) |
| `net.ts` | Clase `Net`: envía, mantiene estado, reconecta, elige transporte, arranca práctica/bot/tutorial |
| `practica.ts` | `PracticaTransport`: árbitro local para práctica y tutorial |
| `contraBot.ts` | `ContraBotTransport`: árbitro local + bot rival (perfiles SUAVE/MEDIO/DURO) |
| `inicio.ts` | Menú «Hangar de reparación», salas, niveles, rival, aviso de privacidad |
| `intro.ts` | Intro en viñetas |
| `taller.ts` | Escena Taller (1554 líneas; cambia el lienzo a 360×800): pod, zonas, humo, cola, HUD, multímetro, guías, mejoras |
| `carrera.ts` | Escenas Carrera y Podio |
| `podio.ts` | Puro: textos del podio y la carrera; mapa `CONCEPTO` |
| `puerta.ts` | Pregunta de un toque entre pods (práctica) |
| `recompensas.ts` | Paneles de recompensas e insignias |
| `tablero.ts` / `placa.ts` | Placa 4×4 (Phaser / lógica pura y traducción al montaje del árbitro) |
| `tablero3.ts` / `placa3.ts` | Protoboard del nivel 3 (Phaser / lógica pura y geometría) |
| `arrastre.ts` | Arrastrar y soltar con «fantasma» |
| `colores.ts` | Código de colores de resistencias y fusibles |
| `mejoras.ts` | Catálogo de mejoras (solo práctica) |
| `sabotaje.ts` | Textos, estado y humo de sabotajes (el árbitro concede) |
| `multimetro.ts` / `puntas.ts` | Textos y aguja de la `Medida`; animación de puntas |
| `tutorial.ts` | Mini-tutoriales por pasos confirmados |
| `velo.ts` / `mano.ts` / `chispa.ts` | Foco del tutorial; mano animada; mascota Chispa |
| `perfil.ts` | Perfil local por alias (XP, rango, insignias, récords) en `localStorage` |
| `logros.ts` | Presentación de logros |
| `progreso.ts` | Fases acción-progreso-recompensa y puntaje (PROVISIONAL) |
| `dominio.ts` | Aciertos/fallos y estrellas por concepto |
| `alumno.ts` | Resolución opcional de `?alumno=<id>` vía `VITE_DOCENTE_URL` (no conectada al flujo) |
| `audio.ts` / `musica.ts` | Efectos Web Audio; música por escena |
| `arte.ts` / `sprites.ts` / `atlas.json` | Carga de arte y fuente; qué sprite pinta cada cosa; tabla de sprites |

### A.2 Backend (`spike/`)

| Archivo | Responsabilidad |
|---|---|
| `src/protocol.ts` | Contrato de mensajes (`ClientMsg`, `ServerMsg`, `Phase`, `Verdict`, `PROTOCOL_VERSION = 2`) |
| `src/arbiter/arbiter.ts` | Clase `Arbiter`: fases, validación, medir, despacho, sabotajes, `podView`, CSV (`CSV_HEADER`, `toCsv`) |
| `src/arbiter/penalties.ts` | Enfriamientos, quemadas, racha y bono |
| `src/serve.ts` | Proceso de producción: abre salas por nivel (`MAX_SALAS`), relé/Photon, escritura docente, cierre tras fin |
| `src/engine/circuit.ts` | Motor MNA de corriente continua |
| `src/engine/pods.ts` | Monta cada familia y da el veredicto (`evaluar`) |
| `src/engine/medir.ts` | Lecturas del multímetro y `dial` |
| `src/engine/generador.ts` | Generación por semilla, `podsRival`, `validarPartida`, oleadas |
| `src/engine/placa3.ts` | Protoboard del nivel 3 y sus plantillas |
| `src/engine/familias.json` | Catálogo de familias por nivel, presupuesto y cobertura |
| `src/transport/transport.ts` | Interfaz `Transport` |
| `src/transport/photon.ts` | `PhotonTransport`, `eventoAceptable`, `Only443` |
| `src/transport/local.ts`, `ws-client.ts` | Relé WebSocket local y su cliente |
| `src/transport/room.ts` | Códigos de sala |
| `src/docente/almacen.ts` | Lectura/escritura atómica de partidas, vivo, sesiones; `rutaCsv` |
| `src/docente/registro.ts` | Construye `Partida` al terminar |
| `src/docente/analitica.ts` | `fallosPorZona` |
| `src/docente/retencion.ts` | Purga a 12 meses y supresión por alumno |
| `src/docente/types.ts` | Tipos de datos docentes |
| `src/sim/bot.ts`, `src/sim/duel.ts` | Bot de protocolo y duelo simulado |
| `src/bench/` | Bancos de latencia (`session.ts`, estadística) |
| `scripts-arena/` | Duelos por línea de comandos |
| `deploy/PUBLICAR.md`, `deploy/azure/` | Guía de despliegue, `instalar.sh`, `arbitro.service`, `endurecimiento.conf`, `arbitro.env.example` |
| `DOCENTE-CONTRATO.md`, `SEGURIDAD-AUDITORIA.md`, `MEDIR-LATENCIA.md`, `seguridad/` | Contrato de la API docente, auditoría, latencia, postura y escaneos |

---

## Anexo B. Preguntas del comité

Las 51 preguntas de la sección F, agrupadas como en el original y con sus marcas conservadas. Donde la respuesta contradice el código, se añade una nota «[Corrección: …]» sin alterar el texto original.

### B.1 Las 51 preguntas

**Arquitectura**

1. **¿Cómo está armado el sistema?** Tres piezas: el juego (Phaser + TypeScript) como sitio estático en Azure Static Web Apps; Photon Realtime como red de mensajes por WSS; y un árbitro en Node 22 en una VM de Azure que entra a cada sala como un participante más y decide todo.
2. **¿Por qué Phaser + Photon y no Unity?** En la matriz del anteproyecto Phaser + Photon + árbitro Node sacó 4,40 frente a 4,30 de Unity 6 + Fusion 2. Pesó que es web sin instalación (RNF-04), TypeScript compartido entre cliente y árbitro y que Photon resuelve las salas.
3. **¿Por qué un árbitro y no que los clientes decidan?** Porque gana quien despacha primero: si el cliente decidiera, se podría hacer trampa. El árbitro tiene la única copia válida del estado (RF-03) y al rival solo le envía el progreso público.
4. **¿El árbitro abre puertos?** No. Solo hace conexiones salientes a Photon; en la VM `ufw` solo deja el 443 para SSH (`POSTURA-SEGURIDAD.md`).
5. **¿Qué tan modular es?** Motor, generador, árbitro, transporte y cliente están separados (`spike/src/engine`, `arbiter`, `transport`; `cliente/src`). Las familias de fallas se agregan por JSON validado (SCRUM-36). La cobertura del 80 % del RNF-07 no se ha medido (no hacer afirmaciones).

**API y protocolo**

6. **¿Qué mensajes viajan?** Acciones del jugador (piezas, cables, medir, probar, despachar, abandonar) hacia el árbitro, y estado propio + progreso del rival de vuelta. El árbitro rechaza lo inválido con un motivo (`reject` con `detalle`). Versión de protocolo 2, publicada en `/version.json`.
7. **¿Qué pasa si un cliente viejo habla con un árbitro nuevo?** Hay número de versión de protocolo y los cambios han sido aditivos; por eso cliente y árbitro se despliegan juntos cuando cambia el protocolo (`CAMBIOS-PENDIENTES.md`). La versión 3 está planificada para R2.
8. **¿Hay API para el docente?** Todavía no. Está especificada (`DOCENTE-CONTRATO.md`: login, sesiones, partidas, CSV, vivo, con 401 sin token) y planificada para el 4-dic (SCRUM-61, 62). (no hacer afirmaciones de que existe)

**Backend / árbitro**

9. **¿Cómo se evita la trampa?** La solución del pod y la semilla nunca llegan al navegador; el árbitro calcula esperas, bloqueos, despachos y ganador; un cliente modificado no puede declarar victoria. Lo único posible es adivinar, y cada error cuesta tiempo. [Precisión: vale para el duelo en línea; en práctica, tutorial y Jugar solo el árbitro corre en el navegador (cap. 2.4).]
10. **¿Y si alguien se hace pasar por el árbitro dentro de la sala?** Era el hallazgo S-03 de la auditoría; el filtro `eventoAceptable` (solo se acepta lo que manda el anfitrión) está en el código. Que esté desplegado en la versión pública: (confirmar).
11. **¿Qué pasa si se cae el árbitro?** systemd lo reinicia en unos 5 s, el cliente reconecta solo y el asiento se guarda 30 s. Si cae la VM entera, el duelo no funciona hasta reiniciarla; no hay alta disponibilidad. [Corrección: el código guarda el asiento **5 min** (`RECONNECT_MS = 300000`) y el cliente reintenta 60 veces cada 5 s. Además, si se reinicia el proceso del árbitro, las salas en memoria se pierden: la reconexión cubre caídas del jugador, no del árbitro. [Verificar: comportamiento real tras reiniciar el servicio en plena partida.]]
12. **¿Qué pasa si cae Photon?** Se pierde el duelo en línea, pero Aprender, Practicar y Jugar solo corren en el navegador sin red (`DEMO-PLAN-B.md`). Para clase sin internet existe un relé local en la misma WiFi.
13. **¿Cuántas salas simultáneas aguanta?** El plan gratuito de Photon da 20 conexiones; cada sala usa 3 (2 jugadores + árbitro), así que hoy el tope es `MAX_SALAS=6`: **6 duelos, 12 estudiantes a la vez**. Para un curso completo hay que escalonar o pagar un plan superior (precio: confirmar). La carga de 4 duelos simultáneos se mide en enero (SCRUM-156).
14. **¿Cómo son justas las partidas?** Ambos jugadores reciben pods con las mismas zonas y la misma dificultad, pero distintas familias y valores (despliegue v10, `podsRival`); el generador se valida con 10 000 sorteos por nivel.

**Base de datos y privacidad**

15. **¿Dónde está la base de datos?** Hoy no hay base de datos: el árbitro guarda JSON por partida, CSV por intento y un JSON «en vivo» cada 5 s, con escritura atómica, en la VM. La migración a Supabase está planificada (SCRUM-177, 11-dic). (confirmar el estado del trabajo del compañero)
16. **¿Por qué la BD no está en el repositorio?** Porque todavía no hay código de integración con Supabase en el repo (no hay SQL, driver ni variables). Cuando exista, el esquema irá versionado y las claves fuera de git. (no hacer afirmaciones de que existe)
17. **¿Por qué Supabase y no PostgreSQL propio?** Es PostgreSQL gestionado: sin servidor que instalar, parchear ni respaldar, con RLS para que cada docente vea solo lo suyo. Sigue siendo PostgreSQL estándar, así que se puede migrar. Decisión del equipo por ratificar (sección D.10).
18. **¿Qué datos personales guardan?** Solo alias; el v15 quitó el ID de alumno del aviso de privacidad. No hay cuentas de estudiantes. Hay aviso de privacidad con base legal LOPDP en el juego.
19. **¿Cuánto tiempo guardan los datos?** 12 meses: la purga automática está activa en producción desde el 30-oct (`retencion.ts`, `retencion.test.ts`). En Supabase habrá que replicarla (diseño, no verificado).
20. **¿Hay copias de seguridad?** No de los resultados en la VM. El código está en GitHub. Perder la VM es perder los resultados acumulados; por eso se migra a un servicio gestionado.

**Funcionalidad y pedagogía**

21. **¿Qué aprende el estudiante?** Ley de Ohm cualitativa, resistencia limitadora, LED y polaridad, serie y paralelo, circuito abierto, cortocircuito, fusible y uso del multímetro, sin hacer cuentas y con retroalimentación inmediata. [Precisión: LED invertido y circuito abierto existen en el motor pero no se sortean en partidas (1.5); polaridad se trabaja en la Placa EXP.]
22. **¿Por qué solo 1v1?** El tutor lo avaló el 14-oct («primero vean si pueden sacar 1 v 1»). Reduce el riesgo técnico de la sincronización en un proyecto de 2 personas; las salas están pensadas para crecer después.
23. **¿Por qué el jugador no hace cálculos?** Por el feedback del tutor (rechazó que el jugador opere con cuentas) y porque la encuesta mostró 55 % con base nula o baja. El motor calcula por detrás; el estudiante razona con efectos («frena poco / mucho»).
24. **¿Qué evidencia de aprendizaje hay?** Todavía ninguna medida con estudiantes. Lo que hay: la necesidad (encuesta n = 20: 70 % miedo a dañar material, 60 % poco tiempo de laboratorio) y el registro por intento que permitirá ver errores por concepto. La validación es el 22 y 29-ene. (no hacer afirmaciones de aprendizaje)
25. **¿Cómo sabe el docente en qué fallan?** El árbitro ya registra cada intento con zona, pieza, resultado y la solución correcta, y existen funciones de analítica por zona; el tablero «¿En qué fallan?» del panel está pendiente (SCRUM-59, 142).
26. **¿Cómo se explica el juego solo?** Tutorial interactivo con «Saltar» (SCRUM-144), guía por mecánica, globos de síntoma y tarjetas que explican por qué se quemó algo. Su eficacia (7 de 8 sin ayuda) se mide en la validación.
27. **¿Qué motiva a seguir jugando?** Las tres fases que pidió el tutor: acción (taller), progreso (XP y rangos por alias, niveles que se desbloquean) y recompensa (podio, logros, «qué repasar»). El perfil vive en el navegador del alumno (`localStorage`). [Corrección: hoy **todos los niveles están abiertos** (`inicio.ts`); lo que se desbloquea son naves, insignias, rangos y estrellas de habilidad.]

**CI/CD y despliegue**

28. **¿Tienen integración continua?** Sí: GitHub Actions (`ci.yml`) en cada push a `audio` y `main` y en PR a `main`. Cliente: tipos, pruebas y dos builds; árbitro: lint, tipos y pruebas. 13 de 13 ejecuciones exitosas según la sección E (confirmar el número al día de la demo).
29. **¿Por qué no hay despliegue continuo automático?** Porque el árbitro está en una VM cuyo SSH solo admite una IP; automatizarlo exige claves dedicadas en secretos y abrir el NSG o un ejecutor propio, y es el paso de más riesgo. Se decidió despliegue manual con respaldo antes de la demo; el CD está diseñado (sección E.2), estimado en 1–2 días.
30. **¿Cómo vuelven atrás si una versión falla?** Cada despliegue guarda respaldo del árbitro en la VM y del cliente anterior; `/version.json` dice qué commit está publicado. Van 15 versiones (v1–v15) documentadas en `PUBLICAR.md`. [Precisión: la copia del cliente anterior está en un directorio temporal, no en un lugar permanente (6.2).]
31. **¿Cuánto cuesta operar?** Estimado: VM B1s unos USD 8–10 al mes mientras esté encendida; Static Web Apps y Photon en plan gratuito; dominio 10,46 USD al año; crédito Azure for Students. Valores no verificados en la calculadora de Azure (confirmar).

**Seguridad**

32. **¿Qué controles de seguridad hay?** HTTPS con HSTS y CSP estricta (MDN Observatory A+, securityheaders A+, SSL Labs A, 30-oct), validación en el servidor, servicio endurecido con systemd (8,7 → 1,3), `ufw`, `fail2ban`, SSH solo con clave y una IP.
33. **¿Hicieron pruebas de penetración?** No. Escaneos públicos automáticos y una auditoría interna de solo lectura (`SEGURIDAD-AUDITORIA.md`). (no hacer afirmaciones de pentest)
34. **¿Hay secretos en el repositorio?** No hay secretos en git ni en el JavaScript; el App ID de Photon es público por diseño. Ojo: el repo es público y contiene claves de Jira en comentarios y el correo institucional del autor en commits viejos (handoff).
35. **¿Cómo protegerán el panel docente?** Según el contrato: login con cuenta precargada, token en cada petición, 401 sin token y 403 con token de otro docente, contraseñas con hash. Nada de eso está implementado aún. (no hacer afirmaciones)

**Pruebas y calidad**

36. **¿Cuántas pruebas tienen y qué cubren?** Al 9-nov: 278 en el árbitro (277 pasan, 1 omitida porque requiere Photon real) y 414 en el cliente, todas en verde. Cubren motor, generador, penalizaciones, árbitro, transporte, medición, niveles, retención y analítica.
37. **¿Cómo saben que el motor calcula bien?** Pruebas con valores de referencia (p. ej., 9 V con 100/470/1 kΩ → 69,7/14,9/7,0 mA) y el cotejo del banco de circuitos del Anexo 5. Queda por resolver una discrepancia (fila 14) y si son 37 o 38 circuitos.
38. **¿Probaron con personas ajenas?** Hay protocolo con consentimiento, SUS y ficha de observación (`TEST-USUARIOS.md`) y 16 capturas de una ronda de QA. Cuántos participaron y sus resultados no están consolidados. (confirmar)
39. **¿Probaron en celulares?** Hay aviso de girar el teléfono y capturas de producción por nivel; la matriz formal de navegadores y anchos (RNF-04) se hace en enero (SCRUM-157). (confirmar qué equipos se usaron)

**Validación y evaluación**

40. **¿Cómo van a evaluar la calidad?** Con ISO/IEC 25010:2023: cada RNF tiene métrica y umbral (Tablas 8–14). La evaluación formal es SCRUM-96 (29-ene). Hoy ningún RNF tiene verificación formal completa; RNF-02 tiene un indicio (≈ 100 ms con el árbitro en Virginia).
41. **¿Qué instrumentos de usabilidad usan?** SUS como dato descriptivo frente a la referencia de 68 (Bangor et al., 2008), tiempo del tutorial, tareas sin intervención y preguntas de cierre (RNF-03).
42. **¿8 estudiantes son suficientes?** No para conclusiones estadísticas; sí para una validación formativa de usabilidad y para detectar problemas graves. Se reportarán como resultados descriptivos.
43. **¿Midieron la latencia en la UDLA?** Aún no: es SCRUM-179, en curso, con fecha 13-nov. Las mediciones existentes son desde la red de casa. (confirmar antes de la demo) [Precisión: además, el árbitro de esa medición era un Codespace en Virginia, no la VM de producción.]

**Gestión del proyecto**

44. **¿Cuánto llevan?** 61 de 102 incidencias cerradas (60 %); ponderando por entregable, alrededor del 50 % (rango 47–58 %), porque lo que queda (panel, BD, validación y documento) es poco en número pero grande en esfuerzo. Ver F.1. [En este documento: cap. 7.1.]
45. **¿Cómo se organizan?** Scrumban con cadencia semanal en Jira: 5 épicas y 4 hitos (R1 13-nov cerrada, R2 11-dic, R3 8-ene, R4 5-feb), entrega 8–12 feb. Plan de 480 h para 2 personas.
46. **¿Cómo se reparte el trabajo entre los dos?** Ricardo: juego, árbitro y despliegue (las incidencias asignadas en Jira son suyas). Mauro: API y panel docente según el contrato D1. Mauro aún no tiene usuario en Jira (P9). (confirmar el reparto y el avance de Mauro)
47. **¿Qué recortan si no llegan?** En este orden: turbo, interferencia y nivel EXPERTO; nunca los niveles FÁCIL y NORMAL.
48. **¿Por qué R1 está cerrada si hay tareas del 13-nov abiertas?** El duelo 1v1 con motor probado está en producción; quedan el documento del Vertical Slice y la latencia desde la UDLA, que vencen el 13-nov. Conviene reconocerlo y no decir que todo el Vertical Slice está cerrado.

**Ética y consentimiento**

49. **¿Cómo obtienen el consentimiento?** En las pruebas: frase de consentimiento leída antes de empezar, participación voluntaria, se puede parar en cualquier momento, sin nombre ni video, código P1, P2… En el juego: aviso de privacidad aceptado al jugar. No hay una casilla de consentimiento separada (sección D).
50. **¿Tienen aprobación institucional para estudiar a estudiantes?** No consta en el repositorio. Si participan menores o se usan datos de clase, hace falta la autorización de la UDLA. (confirmar)
51. **¿El juego puede perjudicar la calificación del estudiante?** El diseño es formativo: el monitoreo es de solo lectura, sin pistas ni castigos del docente, y se evalúa el juego, no a la persona (`TEST-USUARIOS.md`). El uso para calificar no está previsto. (confirmar con el docente)

### B.2 Preguntas complementarias sobre datos (de la sección D; solo las que no repiten las 51)

- **¿Qué datos personales recoge el juego?** El alias de hasta 12 caracteres (texto libre) y los resultados. No se piden correo, contraseña ni pago; no se guardan IP ni user-agent. El nombre real solo existiría en una lista del docente, que hoy no existe.
- **¿Está conectada la base de datos Supabase?** En este repositorio no hay código de integración ni variables de Supabase, por lo que no se puede demostrar desde aquí. *Confirmar con el compañero dónde está la conexión y mostrar evidencia (tablas y filas de prueba) antes de afirmarlo.*
- **¿Puede un alumno pedir que se borren sus datos?** El aviso lo ofrece por correo. La función de borrado por alumno existe pero hoy no tiene efecto porque el identificador no llega a la partida; el borrado sería manual por alias y sala. Trabajo pendiente identificado.
- **¿Pueden los alumnos ver las soluciones?** No en el duelo en línea: la pieza correcta y la semilla solo están en el servidor.
- **¿Quién accede a los datos?** Solo el docente, mediante el panel previsto (login con hash). El panel y su API **no están implementados**.
- **¿Qué pasa con menores de edad?** El aviso exige autorización de la institución o del representante. No hay casilla de aceptación registrada.
- **¿Las claves están protegidas?** En el repositorio solo hay `.env.example` sin valores y `.gitignore` excluye `.env*`. Que `service_role` quede solo en el servidor es el diseño; *confirmar con el compañero*.
- **¿Qué analítica verá el docente?** Fallos por zona y circuito (función existente, sin panel); por concepto, nivel y pieza depende de añadir la columna `circuito` y de identificar al alumno.
- **¿Se puede exportar la información?** Sí, los CSV y JSON se pueden entregar tal cual; la descarga desde el panel es una ruta propuesta, no implementada.
- **¿El aviso de privacidad refleja el sistema?** Menciona Photon y Azure (EE. UU.) y 12 meses; no menciona Supabase. Si Supabase guarda datos de jugadores, hay que actualizarlo.

---

## Anexo C. Guion de 60 segundos (para alguien que no sabe de informática)

> «CircuitSync es un juego que se abre con un enlace, en el celular o la computadora, sin instalar nada. Sirve para practicar electrónica básica antes del laboratorio, sin miedo a quemar piezas reales.
>
> Cada estudiante es un mecánico en un taller de naves de carreras. Le llegan naves averiadas: una luz que no prende, un motor que no gira. Elige la pieza correcta, mide con un multímetro y prueba. Si se equivoca, la pieza se quema en la pantalla y el juego le explica por qué. Nunca hace cuentas: aprende viendo qué pasa.
>
> Juegan dos estudiantes a la vez, cada uno en su dispositivo. Un servidor hace de árbitro: tiene las respuestas, decide quién va ganando y no deja hacer trampa. Al final, las naves reparadas corren una carrera y se muestra el podio con lo que cada uno debe repasar.
>
> Hoy el juego ya funciona en internet. Lo que falta es el panel para que el profesor vea en qué fallan sus alumnos, la base de datos y probarlo con estudiantes en enero.»

---

## Anexo D. Verificación por muestreo

Comprobado el 9-nov-2026 leyendo el código y los archivos del repositorio (solo lectura).

| # | Afirmación | Dónde se comprobó | Resultado |
|---|---|---|---|
| 1 | `RECONNECT_MS` = 300 000 ms (5 min) | `spike/src/arbiter/arbiter.ts` L13 | **Correcto**. README y guion (30 s) están desactualizados |
| 2 | Cliente reintenta 60 veces cada 5 s | `cliente/src/net.ts` L17–18 (`REINTENTOS = 60`, `PAUSA_MS = 5000`) | **Correcto**. `cliente/README.md` dice «cada 2 s»: desactualizado |
| 3 | `PROTOCOL_VERSION` = 2 | `spike/src/protocol.ts` L104; `cliente/dist/version.json` (`protocolo: 2`) | **Correcto** |
| 4 | Enfriamientos 2/4/8 s, quemada 4 s, tarjeta 3 s, bono tras 3, +2 s de enfriamiento largo, Oleadas 3 quemadas | `penalties.ts` L7–19 | **Correcto** |
| 5 | Medir 1 s / 2 s competitivo, escala ×1, ×1,25, ×1,5 | `arbiter.ts` L15–22 | **Correcto**. Se corrigió una errata de la sección C; el competitivo bajó de 3 s a 2 s (2 s, 2,5 s, 3 s) |
| 6 | `PODS_TO_WIN` 5, `MATCH_LIMIT_MS` 12 min, `SALA_OCIOSA_MS` 120 s, `LIMITE_MSG_POR_S` 30, `COUNTDOWN_MS` 3 s | `arbiter.ts` L10–33 | **Correcto** |
| 7 | Sabotajes: humo 6 s, enfriamiento 8 s, sin pista 8 s; 3 limpios; máx. 3; inmunidad 20 s | `arbiter.ts` L39–42 | **Correcto** |
| 8 | `MAX_SALAS` = 6; una sala libre por nivel (1, 2, mixto, 3); `CIERRE_TRAS_FIN_MS` = 30 s | `spike/src/serve.ts` L13, 21, 54 | **Correcto** |
| 9 | Columnas del CSV (12) | `CSV_HEADER`, `arbiter.ts` L44 | **Correcto**, idénticas a las del documento |
| 10 | Nombres de mensajes del protocolo (`hello`, `ready`, `test`, `medir`, `despachar`, `abandonar`; `welcome`, `full`, `lobby`, `countdown`, `start`, `result`, `medida`, `despachado`, `reject`, `rival`, `sabotaje`, `end`) | `protocol.ts` L79–141 | **Correcto** |
| 11 | `podView` copia solo `zona, nombre, circuito, volts, opciones, r1, cadena, consumo, arranque, plantilla` | `arbiter.ts` L534–542 | **Correcto**; cierra la duda de la sección B |
| 12 | Lienzo 360×640 | `main.ts` L20; `taller.ts` L315 | **Parcial**: 360×640 en menús; el Taller cambia a **360×800** (1440×900 desactivado). Ambas cifras eran ciertas; se unificó la explicación |
| 13 | Versiones desplegadas: cliente v15 = 40f50dd, árbitro v14 = 6996815 | `spike/deploy/PUBLICAR.md` L340–373; `dist/version.json` | **Correcto**, con matiz: el título de v14 dice «solo cliente», pero el mismo apartado documenta el árbitro v14 instalado el 6-nov. v15 se publicó con 411 pruebas del cliente (hoy 414) |
| 14 | Bundle 1 767 541 bytes | `cliente/dist/assets/index-BZh_PDu-.js` | **Correcto**; coincide con el bundle de v15 |
| 15 | Número de PNG del arte | `cliente/dist/arte` y `cliente/public/arte` | **Corregido**: 246 (la sección B decía «unos 244»; la E, 246) |
| 16 | Baterías «3,7, 4,5, 9, 15 y 18 V (nivel 3)» | `generador.ts` L13–24; `circuit.ts` L16 | **Corregido / [Verificar]**: el sorteo es 3,7, 4,5, 9 y 15 V; 18 V solo aparece en `BATTERY_VOLTS` y en un comentario «supuesto»; el fusible por tamaño usa 12 V |
| 17 | Niveles del menú FÁCIL/NORMAL/PROGRESIVO/EXPERTO y «TODOS LOS NIVELES ABIERTOS» | `inicio.ts` L168, 234, 354 | **Correcto**; contradice `DEMO-GUION.md` §0.2 y la pregunta 27 |
| 18 | Perfiles del bot (12/8/5 s; 30/15/5 % de error) | `contraBot.ts` L17–19 | **Correcto** |
| 19 | Disparadores del CI: push a `audio` y `main`, PR a `main` | `.github/workflows/ci.yml` L4–7 | **Correcto** |
| 20 | `.env.example` del cliente sin `VITE_DOCENTE_URL` | `cliente/.env.example`; `alumno.ts` L1, 12 | **Correcto** (falta la variable) |
| 21 | Aviso de privacidad no menciona Supabase | `inicio.ts` L28–29 | **Correcto** (menciona Photon, Azure EE. UU. y 12 meses) |
| 22 | `vitest@2` en el árbitro, `vitest@5` en el cliente; `photon-realtime` 4.4.0 | `spike/package.json`, `cliente/package.json` | **Correcto** |
| 23 | README «99 pasan y 1 se omite» | `spike/README.md` L30 | **Desactualizado**: hoy 277 + 1 omitida |
| 24 | `CONTRIBUTING.md` con etiqueta `v*` y `develop` | `spike/CONTRIBUTING.md` L4–12 | **Desactualizado** respecto del CI real |
| 25 | SCRUM-178 citada en el cronograma | `cronograma/CRONOGRAMA-2026-11-09.md` L25 | **Confirmado** que se cita; la sección F informa 404 en Jira |

No se ejecutaron de nuevo las pruebas ni se consultaron Jira, GitHub o Azure en esta unificación; las cifras de pruebas, CI y Jira son las que reportaron las secciones B, C, E y F el 9-nov.

---

## Anexo E. Contradicciones entre secciones y cómo se resolvieron

| Tema | Qué decían las fuentes | Resolución |
|---|---|---|
| Reconexión | Código 5 min; `spike/README.md`, `cliente/README.md`, `DEMO-GUION.md` y F (preguntas 11 y riesgo 6) 30 s; `cliente/README.md` «reintento cada 2 s» | **Resuelta con el código**: 5 min, 60 reintentos cada 5 s. Documentos a corregir (Anexo F) |
| Lienzo | B y A: 360×640; comentarios y diseño: 360×800 y 1440×900 | **Resuelta**: 360×640 en menús, 360×800 en el Taller; 1440×900 desactivado (`an = false`) |
| Conteo de pruebas | README del árbitro: 99 + 1 omitida; B citaba ese README; C, E y F: 277 + 1 | **Resuelta**: 277 + 1 (árbitro) y 414 (cliente), 691 en total |
| Duración de las pruebas del cliente | B: ≈ 8 s; E: 21 s | Sin importancia; se da el rango |
| Duración de la demo | A: 5 min (no 10–12); cronograma: «demo al comité (5 min)»; `DEMO-GUION.md`: 10 a 12 min | **[Verificar]** el tiempo que dará el comité. Lo cierto: las partidas en línea de la demo duran 5 min (`LIMITE_MIN=5`) |
| Niveles | Código: FÁCIL/NORMAL/PROGRESIVO/EXPERTO, todos abiertos; `DEMO-GUION.md` §0.2 y pregunta 27 hablan de desbloqueo | **Resuelta con el código**: todos abiertos; práctica sin PROGRESIVO |
| `PodView` | B: «no se auditó»; C: copia campo a campo | **Resuelta**: verificado en `arbiter.ts` L534–542 |
| Motor en el bundle | B: el árbitro corre en el navegador en práctica/tutorial/bot; F (pregunta 9): «la solución nunca llega al navegador» | **Resuelta**: cierto solo para el duelo en línea; se añadió la precisión en 2.4 y en la pregunta 9 |
| v14 | E: «cliente y árbitro»; `PUBLICAR.md`: título «solo cliente» y luego «Árbitro v14 instalado» | **Resuelta**: ambos se desplegaron el 6-nov |
| Baterías | C: incluye 18 V (nivel 3); A: 12 V en fusible por tamaño | **[Verificar]**: el código no sortea 18 V |
| PNG | B ≈ 244; E 246 | **Resuelta**: 246 |
| `npm audit` | C y E: 0 vulnerabilidades sin dev; S-09: 6 alertas en dev; F riesgo 10: «1 alta y 2 críticas» | Compatibles (dev vs producción); **(confirmar)** si las de dev siguen vigentes |
| Latencia | B: «≈ 100 ms»; C y E: 105/102 ms en Codespace | Se usan 105/102 ms con la aclaración Codespace, red de casa, no UDLA |
| Despliegue del último lote | E: aca7bff no consta; historia de commits: f89a7f2 (árbitro) también posterior a v15 | **[Verificar]**: ninguno de los dos consta en `PUBLICAR.md` |
| Costo del dominio | E: no consta en el repo; F pregunta 31: 10,46 USD/año | (confirmar) |

---

## Anexo F. Correcciones pendientes antes de la defensa

Ordenadas por urgencia. Ninguna se aplicó (revisión de solo lectura).

| # | Archivo | Problema | Acción |
|---|---|---|---|
| 1 | `cliente/DEMO-GUION.md` | Título «10 a 12 min» y tabla de tiempos hasta 10:00, frente a «demo de 5 min» del cronograma; §0.2 explica cómo desbloquear EXPERTO (`nivelDesbloqueado: 3`) aunque todos los niveles están abiertos; tabla de preguntas con «asiento 30 s» | Ajustar el guion a la duración real asignada; quitar §0.2 o reescribirlo («todos los niveles están abiertos»); cambiar 30 s por 5 min |
| 2 | `spike/deploy/PUBLICAR.md` / producción | Commits f89a7f2 (medición de fusibles en el árbitro) y aca7bff (nombres de niveles, tutorial Placa EXP., podio) sin desplegar según la guía | Decidir si se publican antes del congelamiento (cliente y árbitro, en ese orden) y documentar «Despliegue v16»; si no, no mostrarlos en la demo |
| 3 | `spike/README.md` | «99 pruebas pasan y 1 se omite» (L30); «asiento 30 s» (L92); «Límites conocidos» desactualizados | Cambiar a 277 + 1 omitida (y citar 414 del cliente); 5 min; revisar la sección de límites |
| 4 | `cliente/README.md` | «reintenta cada 2 s; el árbitro guarda el asiento 30 s» (L46) | Cambiar a «cada 5 s, hasta 60 veces; el árbitro guarda el asiento 5 min» |
| 5 | Aviso de privacidad (`cliente/src/inicio.ts`, `TEXTO_PRIVACIDAD`) | No menciona Supabase | Si Supabase va a guardar datos de jugadores, añadirlo como tercero con su ubicación antes de recoger datos reales; confirmar con el compañero |
| 6 | `spike/CONTRIBUTING.md` | Describe «etiqueta `v*` despliega a producción» y «merge a `develop` despliega a pruebas» (L4–12), que pertenecían al `ci-cd.yml` eliminado | Reescribir: CI en push a `audio`/`main` y PR a `main`; despliegue manual con `PUBLICAR.md` |
| 7 | `cliente/.env.example` | Falta `VITE_DOCENTE_URL`, que lee `alumno.ts` | Añadir la variable comentada como opcional |
| 8 | Jira (SCRUM) | La etiqueta «descartada» sigue en incidencias vigentes: SCRUM-63, 65, 66, 69, 73, 96, 109, 116, 135, 142, 152, 161, 162 (y SCRUM-115, finalizada) | Quitar la etiqueta en las vigentes (con acuerdo del equipo) |
| 9 | `cronograma/CRONOGRAMA-2026-11-09.md` | Cita SCRUM-178 (10-nov), que Jira no muestra (404) | Sustituir por la incidencia correcta o quitar la referencia |
| 10 | Jira | SCRUM-160 y 161 casi duplicadas; R1 cerrada con SCRUM-168 y 179 abiertas | Unificar o diferenciar; preparar la explicación (pregunta 48) |
| 11 | `cliente/src/taller.ts` y documentos de diseño | Comentario «móvil 360×800, escritorio 1440×900» cuando el escritorio está desactivado | Aclarar en el comentario y en el diseño que el modo ancho está desactivado |
| 12 | `cliente/INFORME-MODOS.md` | Según `DEMO-GUION.md`, dice que no hay sabotaje y que Jugar solo es siempre nivel 1 | Marcar como histórico o actualizar |
| 13 | `spike/package.json` | `vitest ^2.1.0` arrastra alertas S-09 en devDependencies | Subir a `vitest@5` como el cliente (después de la demo) |
| 14 | Repositorio público | Claves de Jira en comentarios y correo institucional en commits viejos (según `handoff.md`) | Confirmar y limpiar los comentarios; no reescribir el historial (sin force push) |
| 15 | Seguridad | `hello` sin tope propio de tasa; `rutaCsv` sin validar el id | Endurecer antes de exponer la API docente |
| 16 | Supabase | Sin evidencia en el repositorio | Pedir al compañero evidencia (tablas, filas de prueba, dónde están las claves) antes de mencionarla como hecha |

**Las 5 más urgentes antes del 14-nov:** (1) DEMO-GUION (tiempos, desbloqueo, 30 s); (2) decidir y documentar el despliegue de f89a7f2/aca7bff o congelar sin ellos; (3) `spike/README.md` (99 pruebas, 30 s); (4) `cliente/README.md` (2 s / 30 s); (5) confirmar con el compañero el estado de Supabase y, si guarda datos, actualizar el aviso de privacidad.
