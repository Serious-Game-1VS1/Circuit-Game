# Sección A. Qué es el juego y todo lo que hace (funcionalidad)

Estado descrito: código del repositorio al 9-nov-2026, rama `audio` (protocolo 2). Las rutas entre paréntesis son relativas a la carpeta del proyecto; «cliente» = `cliente/src`, «motor» = `spike/src/engine`, «árbitro» = `spike/src/arbiter`. Lo que no existe o está pendiente se marca «No implementado» o «Pendiente».

## A.1 Propósito pedagógico y público

**Qué es.** CircuitSync es un *serious game* de navegador (móvil o escritorio, lienzo vertical de 360×640) en el que dos estudiantes compiten 1 contra 1 como mecánicos de un taller espacial: llegan pods averiados y gana quien despacha antes sus 5 pods reparados. Cada pod trae una o varias fallas eléctricas reales (por ejemplo, un LED que se quemaría sin resistencia) que se resuelven eligiendo, arrastrando y midiendo piezas; no hay que escribir fórmulas, el motor de circuitos las resuelve por detrás (memoria del proyecto: giro 1v1 del 15-oct; `cliente/DEMO-GUION.md`).

**Público objetivo.** Estudiantes de la asignatura Computación Ubicua (ISWZ2401, UDLA), cuyo sílabo trata «Electrónica Básica» en la semana 7. El propio guion de la demo aclara con honestidad que el sílabo no nombra resistencias ni ley de Ohm; el juego cubre un tema de apoyo (código de colores, serie y paralelo, protoboard, multímetro) (`cliente/DEMO-GUION.md` §2; memoria «Fuentes de electrónica básica»).

**Objetivos de aprendizaje** (frases del guion; conceptos del podio en `cliente/src/podio.ts`, `CONCEPTO`):

| Tema | Qué debe entender el estudiante | Dónde se practica |
|---|---|---|
| Resistencia y LED | Una resistencia limita la corriente del LED: ni lo quema ni lo deja apagado | Radar, Cabina, Protegido, Combinar |
| Ley de Ohm (sin cálculo) | El valor justo depende de la batería y del LED (corriente de 10 a 20 mA); serie suma, paralelo reparte | Radar, Combinar, Divisor, Protegido |
| Fusible | Aguanta el consumo normal y corta la falla; en Experto se elige por tamaño, marca (F rápido, T lento) y color | Reactor |
| Continuidad | Con la pieza fuera y sin tensión, el multímetro dice si la corriente pasa; sirve para hallar la pieza muerta | Pieza muerta (cadena) |
| Tensión | Cuánta batería cae en cada pieza; el divisor reparte la tensión | Multímetro, Divisor, Protegido |
| Serie y paralelo | Dos luces en paralelo: si una falla, la otra sigue; el interruptor va en serie con la carga | Cabina (luces), Turbina (interruptor) |

**Por qué un serious game 1v1.** (a) El tutor avaló el 1 contra 1 como paso simple antes de complicarlo (Teams, 14-oct-2026). (b) El taller virtual quita el riesgo y el costo del hardware: «quemar» una pieza solo cuesta tiempo, sin vidas ni energía (`spike/src/arbiter/penalties.ts`). (c) La competencia con rival humano o bot motiva la repetición. (d) El árbitro es autoritativo, de modo que la solución nunca viaja al cliente y no se puede hacer trampa declarando victoria (`cliente/DEMO-GUION.md` §3). Fuentes: memorias «Giro 1v1», «Aval del tutor», `DEMO-GUION.md`.

## A.2 Flujo completo del jugador

1. **Abrir el enlace** (`https://juego.circuitsyncjuego.com`). Sin registro ni contraseña.
2. **Intro** de unos 21 s: 6 viñetas de 3,5 s («Un pod se averió», «Llega al taller», «Eres el mecánico»…). Un toque avanza, SALTAR va al menú; `?intro=0` la omite y desde el menú se vuelve a ver con INTRO (`cliente/src/intro.ts`).
3. **Menú «Hangar de reparación».** Título, la mejor nave desbloqueada, placa de perfil (rango, barra de XP, insignias), botones JUGAR, APRENDER, LOGROS, enlaces PRIVACIDAD e INTRO, botón de silencio y la mascota Chispa con consejos rotativos cada 6 s (`cliente/src/inicio.ts`).
4. **JUGAR.** Se escribe el **alias** (1 a 12 caracteres; se recuerda en el dispositivo) y se elige **JUGAR SOLITARIO** o **JUGAR MULTIJUGADOR**.
5. **Solitario.** Se elige NIVEL (FÁCIL, NORMAL, PROGRESIVO, EXPERTO) y RIVAL (SUAVE, MEDIO, DURO) y se pulsa JUGAR SOLO. La primera vez por alias se ofrece antes «Primeros pasos» (saltable).
6. **Multijugador.** Se escribe el **código de sala** de 6 caracteres y ENTRAR, o se pulsa PARTIDA RÁPIDA (entra a la sala «esperando» más llena, con filtro de nivel), o se toca una de las tarjetas de la lista de salas abiertas (se actualiza cada 4 s; 3 por página). Un enlace `?sala=CODIGO` abre multijugador con el código puesto. Con dos jugadores en la sala y ambos «Listo», empieza la **cuenta atrás de 3 s** (`COUNTDOWN_MS`).
7. **Taller.** Cada pod se revisa por **zonas** (pestañas Radar, Cabina, Turbina, Reactor; de 1 a 4 según el pod). En cada zona el jugador arrastra una pieza al hueco rojo, puede medir con el multímetro y pulsa **CHECK** (valida con luz verde, ámbar o rojo). Cuando todas las zonas del pod están reparadas, el pod se despacha y entra el siguiente. El HUD muestra «Pod n/5», casillas de progreso, llamas de racha, reloj, estado del rival y el botón Salir (`cliente/src/taller.ts`, `vista.ts`, `progreso.ts`).
8. **Fin de partida.** Al despachar 5 pods o al acabarse el tiempo (A.7). En duelo y en Jugar solo sigue la **carrera final**: las naves corren hasta la meta; el ganador ya está decidido por el árbitro, la carrera solo celebra y el azar solo elige qué pod luce (`cliente/src/carrera.ts`; el texto de pantalla lo dice: «La carrera solo celebra»). Pulsar la pantalla la salta.
9. **Recompensas.** Panel con XP ganada, rango, barra y una tarjeta por novedad (nave nueva, habilidades, insignias); respeta movimiento reducido (`cliente/src/recompensas.ts`).
10. **Podio.** Muestra a los dos jugadores (ganador primero) con puntos, tiempo total, pods, llamas y quemados, el motivo del resultado y **«Qué repasar»**: hasta 2 conceptos de electrónica ligados a las zonas donde más se falló, más «+N más» si hay más, y el pod más lento (`cliente/src/podio.ts`, `podio()`). Desde ahí se puede volver a jugar.

Fuentes: `cliente/src/inicio.ts`, `intro.ts`, `net.ts`, `podio.ts`, `recompensas.ts`, `cliente/DEMO-GUION.md`.

## A.3 Modos de juego

| Modo | Dónde corre el árbitro | Reglas principales |
|---|---|---|
| **Multijugador 1v1** | Servidor Node en Azure; transporte Photon | 5 pods, reloj de 12 min, sabotajes, carrera y podio. El nivel de la sala lo fija el árbitro (por defecto «mixto» = PROGRESIVO) y no el perfil del jugador |
| **Solitario contra bot** | En el navegador, mismo código que el duelo (`ContraBotTransport`) | Mismo juego, pods y fallas que el duelo; el bot ocupa el asiento B; sin sala ni CSV |
| **Aprender > Práctica** | En el navegador (`PracticaTransport`) | Sin rival, sin límite de tiempo, sin carrera de duelo; selector FÁCIL/NORMAL/EXPERTO; «Puertas» y «Mejoras» (abajo) |
| **Aprender > Mecánicas** | En el navegador | 13 mini-tutoriales y una tabla de colores (A.8) |

**Rival bot.** Solo ve lo que ve un jugador y resuelve con el mismo motor; en la pieza muerta mide continuidad antes de reparar. Perfiles (`cliente/src/contraBot.ts`, `PERFILES_BOT`):

| Rival | Lectura inicial por pod | Espera entre acciones | Prob. de error | De los errores, prob. de quemar |
|---|---|---|---|---|
| SUAVE (facil) | 12 s | 7 a 13 s | 30 % | 30 % |
| MEDIO (normal) | 8 s | 5 a 9 s | 15 % | 20 % |
| DURO (dificil) | 5 s | 3,2 a 6 s | 5 % | 10 % |

Cada pod escala esos tiempos por un factor al azar de 0,8 a 1,25 y las familias complejas (placa, divisor, combinar…) aumentan tiempo y error, de modo que ni DURO es imbatible. Por defecto un perfil nuevo arranca en nivel FÁCIL con rival SUAVE.

**Práctica.** Selector de nivel FÁCIL/NORMAL/EXPERTO (no ofrece PROGRESIVO). Extras exclusivos de la práctica: (a) **Puertas**: entre pod y pod, una pregunta de 1 toque (leer una resistencia por sus bandas, qué marca el multímetro, serie y paralelo de 220 Ω, divisor), saltable y sin penalización; solo en práctica normal de nivel FÁCIL/NORMAL (`cliente/src/puerta.ts`, `taller.ts`); muestra «+10 · racha n» (no se verificó que sume XP); (b) **Mejoras** tras un pod limpio: se ofrecen hasta 3 al azar y se elige 1: Enfriamiento corto (esperas la mitad), Multímetro rápido (medir tarda la mitad), Escudo (salva la próxima pieza quemada) y Doble puntos (`cliente/src/mejoras.ts`); (c) al terminar una práctica de 5 pods, **carrera contra tu récord** (tiempo total frente a tu mejor marca por nivel) y medallas por pod: oro si igualas o mejoras tu marca, plata hasta 1,25× y bronce hasta 1,5× (`cliente/src/perfil.ts`, `UMBRALES_MEDALLA`).

**Modo Oleadas** (práctica sin fin, termina con 3 piezas quemadas): existe en el motor y en el cliente (`generarOleada`, `QUEMADAS_OLEADAS`), pero **ningún botón del menú lo abre** (las llamadas a `practicar` del menú pasan `oleadas = false`); solo reaparece como «Otra» si ya se estaba en él. Estado: implementado, sin acceso desde el menú.

Fuentes: `inicio.ts`, `contraBot.ts`, `practica.ts`, `mejoras.ts`, `puerta.ts`, `perfil.ts`, `cliente/DEMO-GUION.md`.

## A.4 Niveles

Cada partida tiene **5 pods**: los pods 1 a 3 tienen una sola zona y no piden cables; los pods 4 y 5 tienen de 1 a 4 zonas y usan cables/placa donde la familia lo pide. Cada zona se valida con el motor al generarse: debe haber **una única solución correcta que siga siéndolo con la batería ±5 %**. En duelo, el segundo jugador recibe pods equivalentes (mismo número de zonas y presupuesto de dificultad) pero con otras zonas, familias y valores para que nadie copie al rival (`podsRival`). Fuentes: `motor/generador.ts`, `motor/familias.json`, `arbiter.ts` (línea de `podsB`).

| Nivel (menú) | Pods 1 a 3 (una zona, sin cables) | Pods 4 y 5 (con cables) | Qué lo distingue |
|---|---|---|---|
| **FÁCIL** (nivel 1) | Tres mecánicas distintas entre Resistencia LED, Cabina, Pieza muerta y Fusible | Luces (paralelo) e Interruptor, de 1 a 3 zonas; ambas deben aparecer | Pods sencillos, pocas piezas |
| **NORMAL** (nivel 2) | Resistencia LED, Cabina, Fusible | Resistencia LED, Pieza muerta, Combinar, Luces, Interruptor, Protegido, Fusible, Divisor, de 1 a 4 zonas; deben aparecer Luces, Fusible y Pieza muerta | Más piezas y fallas |
| **PROGRESIVO** (el del duelo por defecto) | Como FÁCIL | Como NORMAL (al menos 3 familias de NORMAL distintas entre los dos pods) | Empieza fácil y sube |
| **EXPERTO** (nivel 3) | Resistencia LED, Cabina, Fusible por tamaño | Radar, Cabina o Placa EXP., Protegido, Fusible por tamaño; Placa EXP. y Fusible por tamaño son obligatorios | Valores de resistencia solo por bandas de color; fusible por tamaño/marca/color |

Presupuesto de dificultad por pod (1 punto por resistencia/pieza muerta, 2 por cableado, fusible, divisor o protegido): tope de 2 en los pods 1 a 3 y de 7 en los pods 4 y 5 (`validarPartida`). Voltajes de batería sorteados: 3,7, 4,5, 9 y 15 V (resistencias), 6, 9 y 15 V (Protegido), 9 V fijos en luces, interruptor, fusible y divisor, 12 V en fusible por tamaño. **Todos los niveles están abiertos desde el inicio** (`textoNivel`, `inicio.ts`: «TODOS LOS NIVELES ABIERTOS»); la antigua regla «terminar FÁCIL para abrir NORMAL» solo alimenta la insignia «Fácil completo» y los avisos de «Fácil/Normal completo» (A.9). Esto contradice la nota de `DEMO-GUION.md` §0.2, que habla de desbloquear EXPERTO por perfil: el código actual ya no lo exige.

Fuentes: `motor/familias.json`, `motor/generador.ts`, `cliente/src/perfil.ts`, `inicio.ts`.

## A.5 Catálogo de mecánicas (familias de pods)

Las cuatro zonas del taller son Radar, Cabina, Turbina y Reactor. Veredictos posibles: correcto, poco, demasiado, «se quema» y cortocircuito. La validación la hace siempre el árbitro con el motor (`evaluar` en `motor/pods.ts`); el cliente solo pinta la luz.

| Mecánica (id) | Qué ve el jugador | Qué debe hacer | Cómo se valida |
|---|---|---|---|
| **Resistencia LED** (`led`, Radar) | Batería, LED apagado y hueco rojo; gaveta con 3 de las resistencias 100, 220, 470 y 1000 Ω | Arrastrar la resistencia justa al hueco y pulsar CHECK | Corriente del LED en la zona de 10 a 20 mA: correcto; menos, «poco»; más, «demasiado»; mucho más, «se quema» |
| **2 LED** (`cabina`, nivel 1 y 2) | Resistencia común y dos LED en paralelo | Igual, para ambos LED | Igual con el peor LED; el 1000 Ω no se ofrece (no puede ser correcto) |
| **Pieza muerta / cadena** (`cadena`) | Cadena de 3 o 4 piezas en serie (cable, LED, resistencia, a veces otro cable) con UNA abierta por dentro | Medir con Continuidad cada pieza («No pasa» = muerta, queda en rojo con «?»), y arrastrar el repuesto equivalente a ese hueco; la gaveta lleva 4 repuestos (los tipos de la cadena y un distractor: LED girado u otra resistencia) | Jugada «hueco:repuesto»; correcto si el LED enciende en 10 a 20 mA. En FÁCIL en solitario solo deja medir continuidad |
| **Fusible** (`fusible`, Reactor) | Calefactor con fusible; opciones 0,5, 1 y 3 A | Elegir el que aguanta lo normal y corta la falla | Consumo normal 0,7 A; la falla pasa 2,5 A. 0,5 A corta con consumo normal («poco»); 3 A no corta la falla y se quema el calefactor; 1 A correcto |
| **Luces / interruptor de luces** (`luces`, Cabina) | Placa con dos luces; montajes serie, paralelo o puente | Arrastrar las piezas a la placa y unirlas con cables a los carriles + y − | Meta: paralelo (cada luz tiene su camino). Serie da «poco»; puente da cortocircuito |
| **Interruptor** (`interruptor`, Turbina) | Placa con motor e interruptor | Cablear carril +, interruptor, motor y carril − en fila | Serie: el motor recibe al menos el 90 % de su corriente. En paralelo, cortocircuito |
| **Combinar** (`combinar`) | LED con dos resistencias de 220 Ω | Elegir «Una sola» (220 Ω), «En serie» (440 Ω) o «En paralelo» (110 Ω) | Corriente del LED de 10 a 20 mA (sin solución con 15 V; usa 3,7, 4,5 o 9 V) |
| **Divisor** (`divisor`) | R1 impresa (220, 470 o 1000 Ω) y R2 por elegir; la salida va a un Arduino | Elegir R2 para que el nodo medio quede entre 4 y 5 V (se mide con Tensión) | Menos de 4 V «poco»; de 4 a 5 V correcto; hasta 5,5 V «demasiado»; más se quema el pin |
| **Protegido** (`protegido`) | Resistencia, diodo (0,7 V) y LED en serie | Elegir la resistencia que deja al LED su corriente | Corriente de 10 a 20 mA; con 6, 9 o 15 V |
| **Colores** (EXPERTO, `led`, `cabina`, `protegido`, `divisor`) | Resistencias **sin valor escrito**; solo bandas | Leer las 4 bandas (cifra, cifra, ceros, tolerancia dorada ±5 %) con la tabla de Aprender | Igual que su familia; en el multímetro tampoco se lee el valor en Ω |
| **Fusible por tamaño** (`fusible3`, EXPERTO) | Fusible de vidrio 5×20 o 6,3×32 (F rápido, T lento) o de cuchilla (el color da los amperios); consumo impreso (0,9 × el nominal correcto) | Elegir el valor justo sobre el consumo; con un motor (arranque) solo sirve un T | Corta la falla y aguanta lo normal; el F con motor se funde al arrancar |
| **Placa de pruebas «Placa EXP.»** (`placa3`, EXPERTO, Cabina en pods 4 y 5) | Protoboard de 4 filas × 10 columnas con rieles; tres gavetas con resistencias, LED rojo/verde/amarillo, diodo 1N4007, interruptor o pulsador y capacitor de 100 µF, con sobrantes | Resolver un enunciado usando solo las piezas necesarias; 7 plantillas: encender un LED, con interruptor, con dos resistencias, dos LED en serie, dos LED en paralelo, proteger de polaridad invertida, apagar solo el LED rojo | Vale cualquier montaje que cumpla el objetivo (la referencia cumple y las «trampas» no); si no, «Mal conectado» (ámbar) sin decir qué conexión falla |

Familias presentes en el motor pero **no sorteadas** en partidas ni con tutorial: LED invertido (`invertido`) y circuito abierto (`abierto`) (`familias.json`, nota). Fuentes: `motor/pods.ts`, `motor/generador.ts`, `motor/placa3.ts`, `motor/familias.json`, `cliente/src/vista.ts`, `tutorial.ts`.

## A.6 El multímetro

**Dos modos.** TENSIÓN: cuánta batería cae en la pieza tocada; muestra la cifra en voltios, una aguja y un estado con palabras («Nada», «Parte», «Toda»). CONTINUIDAD: sin tensión y con la pieza quitada, dice «Cerrado» o «Abierto» (el probador interno es de 3 V con 1 kΩ, no funde fusibles). El multímetro nunca muestra corrientes ni la respuesta; la luz de color sale del mismo criterio físico que CHECK (verde correcto, ámbar poco, rojo demasiado, gris si la medición no distingue, por ejemplo dos fusibles que leen igual) y también se indica con símbolos ✓ ! ✗ ? (`motor/medir.ts`, `cliente/src/multimetro.ts`).

**Reglas de uso:**

| Regla | Detalle |
|---|---|
| Tensión | Se puede medir en cualquier punto del circuito montado con la pieza puesta |
| Continuidad | Hay que **quitar la pieza** (tocarla) y tocar el hueco; excepciones: luces, interruptor y placa EXP., que se miden con el montaje puesto, y la cadena, donde cada pieza se mide aislada |
| Pieza muerta en FÁCIL en solitario | Solo continuidad (en multijugador o NORMAL/EXPERTO deja medir también tensión) |
| Costo | No cuenta como «Probar» ni como fallo, pero **toma tiempo**: **1 s en todos los modos** (tutorial, práctica, Oleadas, 1v1 y contra bot), sin escala por zona; el freno a medirlo todo es el CHECK fallido (2, 4, 8 s) |
| Ayuda de primera vez | Se ofrece las 3 primeras veces por alias y la puede repetir Chispa |

Fuentes: `spike/src/arbiter/arbiter.ts` (`MEDIR_MS`, `MEDIR_COMPETITIVO_MS`, `ESCALA_COSTE_MEDIR`), `motor/medir.ts`, `cliente/src/multimetro.ts`.

## A.7 Reglas del duelo: penalizaciones, tiempo y victoria

Números tomados del código (`spike/src/arbiter/penalties.ts` y `arbiter.ts`):

| Regla | Valor |
|---|---|
| CHECK sin cambiar la pieza | Rechazado («sin cambios»): hay que cambiar algo antes de volver a probar |
| Enfriamiento por fallo (por zona) | 1.er fallo 2 s, 2.º 4 s, 3.º y siguientes 8 s; vuelve a 2 s en cada pod nuevo |
| Pieza quemada o cortocircuito | Bloquea CHECK 4 s en todo el pod, tarjeta visible al menos 3 s, pierde la racha y el bono; cuenta como «quemada» para el desempate |
| Racha y bono | Tras 3 zonas despachadas seguidas sin fallar, el siguiente fallo espera la mitad (8→4, 4→2, 2→1; mínimo 1 s); un solo bono, se gasta o se pierde al fallar |
| Pod limpio («llama») | Pod despachado sin ningún fallo; +20 puntos |
| Sabotaje | Al 3.er pod limpio seguido se aplica UN sabotaje al rival: humo 6 s, enfriamiento largo (el próximo fallo suma +2 s; armado 8 s) o sin pista 8 s; tipo al azar del árbitro. Máx. 1 por pod y 3 por partida recibidos, inmunidad de 20 s, y nada si el rival va 2 o más pods atrás o está penalizado. No existe en la práctica |
| Enfriamiento final | Siempre acotado entre 1 s y 10 s |
| Reloj | **12 min** por partida (`MATCH_LIMIT_MS`; en el código figura como «supuesto pendiente de confirmar con el tutor»). El árbitro puede fijar de 1 a 30 min con `LIMITE_MIN` (la demo usa 5). La práctica no tiene límite; Jugar solo usa 12 min |
| Victoria | El primero en **despachar los 5 pods**. Al acabarse el tiempo: más pods; si empatan, menos piezas quemadas; si no, empate |
| Abandono | Quien abandona pierde; el rival gana con motivo «abandono» |
| Reconexión | El árbitro guarda el asiento 5 min (`RECONNECT_MS = 300000`); el README y el guion dicen 30 s: discrepancia no resuelta |
| Sala inactiva | Caduca a los 120 s sin actividad |
| Puntaje | 100 por pod + 20 por pod limpio − 10 por quemada, mínimo 0 (`cliente/src/progreso.ts`) |

Fuentes: `penalties.ts`, `arbiter.ts`, `progreso.ts`, `cliente/DEMO-GUION.md`.

## A.8 Tutorial y guías

**«Primeros pasos»** (11 pasos, primera vez por alias en Jugar solo; también en Aprender): mirar el LED apagado, ver el hueco, arrastrar 1000 Ω, tocar TENSIÓN y medir, CONTINUIDAD con la pieza fuera, medir el hueco vacío, arrastrar 470 Ω, CHECK y despachar. **Mecánicas** (Aprender): 13 mini-tutoriales de ~1 minuto, cada uno sobre un pod fijo de una sola zona: Primeros pasos, Resistencia, Multímetro, Fusible, Pieza muerta, Placa, Interruptor, Combinar, Divisor, Protegido, Colores, Fusibles y Placa exp., más la **Tabla de colores** (resistencias y fusibles). Cada paso pide UNA acción y solo avanza cuando el estado del juego la confirma, con tiempo mínimo visible de 1,4 s; «Saltar» siempre disponible; los marcados con ✓ quedan registrados en el perfil (`cliente/src/tutorial.ts`).

**Apoyos visuales.** El **velo** oscurece todo el lienzo salvo el elemento enfocado y absorbe los toques fuera del foco (`velo.ts`). La **mano** (pixel art por código) muestra los gestos «tocar» y «arrastrar» y lleva la pieza fantasma; con movimiento reducido queda quieta señalando (`mano.ts`). **Chispa**, el mecánico-robot, es la mascota y guía con 4 expresiones (normal, feliz, preocupada, señalando), da consejos de electrónica en el menú y frases cortas en los tutoriales (`chispa.ts`).

**Guía en partida.** La primera vez que el jugador ve una mecánica (y la medida que estrena) aparece un aviso corto no bloqueante que explica cómo funciona, nunca la respuesta; completar el tutorial equivalente lo da por visto. **No hay guía en el duelo 1v1 en línea** (el reloj no se pausa); sí en práctica y Jugar solo.

## A.9 Progresión

| Elemento | Detalle (fuente: `cliente/src/perfil.ts`, `dominio.ts`, `logros.ts`) |
|---|---|
| XP | Igual al puntaje de la partida (A.7); se guarda por alias en el navegador (`localStorage`), sin cuentas |
| Rangos (provisionales) | Aprendiz 0 XP, Técnico 300, Experto 800, Maestro 1500 |
| Insignias (7) | Primer pod, Sin quemadas, Racha limpia (3 pods limpios), Ganador, Constante (5 partidas), Dominio (3 estrellas en un concepto), Fácil completo |
| Habilidades | 12 conceptos con 0 a 3 estrellas; puntúan con al menos 3 intentos: 60 % de aciertos = 1★, 80 % = 2★, 95 % con al menos 5 intentos = 3★ |
| Naves (5) | Cometa (inicio), Burbuja (rango Técnico), Aguijón (Experto), Yunque (Maestro), Raya (todas las insignias) |
| Niveles | Todos abiertos; completar FÁCIL y NORMAL solo emite los avisos «Fácil/Normal completo» y la insignia (A.4) |
| Records | Mejor tiempo por pod, mejor total de práctica y mejor racha de Oleadas |

Los rangos, puntos e insignias están marcados «PROVISIONAL: se afinarán con el tutor» en el código.

## A.10 Accesibilidad y diseño

- **Estilo.** Pixel art (kit propio de sprites, fuente bitmap pixel) con un tema de taller espacial; los sprites actuales son provisionales (decisión del 22-oct: se reemplazarán por propios) (`cliente/src/arte.ts`).
- **Legibilidad.** Textos cortos de una a dos líneas en el lienzo de 360×640, tamaños mínimos ajustados a la fuente pixel (los textos largos, como el aviso de privacidad, usan fuente monoespaciada de 12 px), zonas táctiles de al menos 44 px, campos de formulario con `aria-label`.
- **Color no es el único canal.** La luz del multímetro suma símbolos (✓ ! ✗ ?) y texto; las pestañas de zona indican «Rojo: falla, Verde: lista, Cian: aquí» con ✔ en las reparadas (`vista.ts`).
- **Movimiento reducido.** Respetan `prefers-reduced-motion` la intro, el menú, Chispa, la mano, las puertas, las recompensas y el taller (`grep` en `cliente/src`).
- **Audio.** Efectos sintetizados con Web Audio, sin archivos (acierto ascendente, fallo descendente o con ruido); música en 4 escenas (menú 96, taller 118, carrera 150 BPM, podio sin música); botón de silencio ♪/× en el menú (`audio.ts`, `musica.ts`).
- **Privacidad.** Aviso de 4 páginas dentro del juego (LOPDP de Ecuador): se tratan alias y resultados; consentimiento; terceros Photon y Azure; retención de 12 meses (`inicio.ts`, `TEXTO_PRIVACIDAD`).
- **No verificado / Pendiente:** auditoría formal de accesibilidad (contraste medido, lector de pantalla sobre el lienzo, teclado) y pruebas con usuarios ajenos al proyecto (`cliente/TEST-USUARIOS.md` está listo, sin ejecutar).

## A.11 Resumen de la demo del 14-nov-2026 y lo que no está

**Incluido en la demo** (`cliente/DEMO-GUION.md`; demo de 5 min con `LIMITE_MIN=5`, no de 10 a 12 min como dice la tabla del guion):

1. Intro, alias sin registro, menú con Chispa, HUD de música y perfil (rango, XP, insignias).
2. Aprender: 13 mini-tutoriales y tabla de colores; Practicar con puertas, mejoras y carrera contra tu récord.
3. Jugar solo contra bot (SUAVE, MEDIO, DURO) en FÁCIL, NORMAL, PROGRESIVO y EXPERTO.
4. Duelo 1v1 con código de sala, lista de salas y partida rápida; sabotajes, racha y bono, pieza muerta con continuidad, multímetro (1 s por medida), reloj controlado por el árbitro.
5. Las 12 mecánicas jugables de A.5, incluida Placa EXP. y colores/fusibles de EXPERTO.
6. Carrera final, recompensas, logros (insignias, habilidades, naves) y podio con «Qué repasar».
7. Árbitro autoritativo en Azure, cliente estático, Photon como transporte.

**No implementado o pendiente** (Lote 2 y siguientes; `cronograma/CRONOGRAMA-2026-11-09.md`, `handoff.md`, `cliente/DEMO-GUION.md`):

| Elemento | Estado |
|---|---|
| Lote 2: Normal/Experto más difíciles, Placa EXP. pulida, «pod perdido», PROTOCOL_VERSION 3 | Pendiente (R2, 11-dic-2026) |
| Panel docente con analítica (D2/D3) y su autenticación | No implementado: hay CSV por partida y código en `spike/src/docente/`, pero no hay servidor HTTP |
| Nombre del alumno desde la base de datos (`?alumno=`) | No implementado en el cliente: el módulo `cliente/src/alumno.ts` existe pero `inicio.ts`, `net.ts` y `main.ts` no lo usan |
| Supabase operativo | Pendiente (R2) |
| Modo Oleadas | Implementado sin botón de acceso |
| LED invertido y circuito abierto como fallas de partida | En el motor, no sorteados |
| Turbo e interferencia | Recortados de la demo (memoria del 22-oct); «turbo (solo visual)» figura para enero |
| Validación con estudiantes (rondas 1 y 2) | Pendiente (22 y 29-ene-2027) |
| Duelos de más de 2 jugadores, equipos | No implementado (decisión del giro 1v1) |
