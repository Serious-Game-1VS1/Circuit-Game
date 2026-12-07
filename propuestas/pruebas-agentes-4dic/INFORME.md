# Pruebas con agentes (4-dic)

Juego en `prototipo-v2`, commit `3905d5d`, pantalla 375×812 en navegador sin ventana. Informes completos: [novato A](novato-A.md), [novato B](novato-B.md), [experto en conocimiento](experto-conocimiento.md), [experto en bugs](experto-bugs.md).

**Límite principal:** los «sin conocimientos» son un modelo de IA actuando como principiante; ya sabe electrónica. Sirve para hallar textos confusos y huecos, no prueba que un alumno aprenda.

**Arreglado después de las pruebas:** «El empuje» se juzga al soltar la perilla; «Pinta y aguanta» ya no sortea rondas que una posición fija apruebe; PISTA, TABLA y SALIR pausan el reto. El resto de este informe describe el juego antes de esos arreglos.

## ¿Aprendieron?

Los dos respondieron **parcialmente**.

| Tema | Novato A (intro, lecciones 1-7, parte de un pod) | Novato B (práctica fácil 5/5, sin tutorial) |
|---|---|---|
| Qué hace una resistencia | Frena la corriente | Protege la luz; más ohmios, menos mA |
| LED sin resistencia | Se quema | Se quema (lo leyó en la carga) |
| Sentido del LED | Pata larga al + | Importa |
| Código de colores | Dos cifras y ceros | Dos cifras y ceros, con la tabla |
| Voltaje y corriente | A medias | A medias |
| Multímetro | V a los lados, mA abriendo, Ω apagado | V a los lados, mA abriendo el puente |
| Serie | A medias: se suman | Se suman |
| Paralelo | **No lo aprendió** | **No lo aprendió** |
| Protoboard | Filas de 5, canal, barras | La pista del pod 4 lo explica bien |

- Muchos pasos se superan copiando la orden o por prueba y error (B falló 5 veces las combinaciones del pod 2).
- Términos sin explicar antes de usarse: tensión, mA, VF, I, OL, serie, bornes, FUSE, corto.
- A no sabría calcular una resistencia sin ayuda. A y B reconocen algo de conocimiento previo o copiado.

## Errores de electrónica

| Gravedad | Hallazgo | Dónde | Comprobación |
|---|---|---|---|
| Alta | La continuidad pita a través de 470 Ω y de un LED (pasa con 1 µA, hasta unos 3 MΩ) | `placa3.ts:543,601-604` | Revisado en código |
| Alta | La continuidad no pide quitar la pila, aunque la lección lo recomienda | `placa3.ts:601`, `lab.ts:154,162` | Revisado en código |
| Media | Dos LED en paralelo con una sola resistencia salen «correcto», y no se reparte la corriente | `ejercicios.ts:71,107` | Revisado en código; lo hallaron los dos expertos |
| Media | «Arma tu luz» acepta 5 a 30 mA; el resto enseña 10 a 20 | `ejercicios.ts:89` | Revisado en código |
| Media | LED sin resistencia: «Pasan 14 A» (real: unas décimas de amperio) | `circuit.ts:11` | Ejecutado por el experto |
| Media | Fusible de 16 mA con 14,9 mA de consumo: «se fundió enseguida» | `empuje.ts:200` | Juez revisado en código |
| Media | Linterna: 68 Ω a 9 V (unos 103 mA) no quema | linterna | Reportado |
| Media | En mA sobre la luz el multímetro marca 21 mA y la fuente 0 A | empuje | Reportado |
| Media | Pregunta 3 del test posterior: un motor sin mencionar el arranque | `testAprendizaje.ts:32` | Reportado |
| Baja | «Energía» por «corriente», «cargas (mA)», quemado a 30 mA como inmediato, faltan avisos de seguridad | ver informe | Reportado |

Correcto según el experto: cifras de la Ruta, códigos y tabla de colores, las 12 respuestas del test.

## Bugs

| Gravedad | Bug | Dónde | Comprobación |
|---|---|---|---|
| Alta | «Pinta y aguanta» se aprueba sin reaccionar: dejando las 3 puestas aprueba el 21 % (nivel 1), 16 % (nivel 2) y 29 % (nivel 3) de los sorteos | `ejercicios.ts:158`, `sorteoEjercicios.ts:35` | Simulado: 3000 sorteos por nivel; el experto lo reprodujo |
| Alta | «El empuje» juzga mientras se arrastra: aprueba al pasar por el valor, aunque termine en 9,5 o 10 V. Lo vieron 3 agentes | `empuje.ts:105-110` | Revisado en código |
| Media | PISTA y TABLA no pausan la ronda | `taller.ts:100,201` | Revisado en código; reproducido por el experto |
| Media | Quemar la luz en el empuje nivel 1 de práctica fácil reinicia todos los pasos | `empuje.ts:184` | Revisado en código |
| Media | Mover las puntas una a una en mA quema la luz y solo habla del corto | `empuje.ts:92-99,117` | Reproducido por experto y novatos |
| Media | Lección 3: PISTA dice «Está bien conectado» y COMPROBAR «Poca corriente» | `lab.ts:228` | Revisado en código |
| Media | Pintar la R banda por banda quema el LED con valores intermedios | lección 3 | Reportado |
| Media | En el nivel del fusible la fuente ya muestra la corriente que pide medir | empuje | Reportado |
| Baja | Interruptor fuera del circuito cuenta sus toques | `armar.ts:99,141` | Reproducido por el experto |
| Baja | Linterna: tocar la luz para mirarla cuenta como fallo | `linterna.ts:69` | Reproducido por el experto |
| Baja | Textos montados (SOLITARIO, APRENDER, «POD REPARADO»), menú GIRAR/QUITAR tras terminar, cable sobre la etiqueta de la pila, LED apagado con 14,9 mA, sin salida en la pantalla de pintar | varios | Reportado |

Sin errores de consola en las partidas.

## Qué arreglar primero

1. «El empuje»: juzgar al soltar la perilla.
2. «Pinta y aguanta»: sortear rondas que ninguna posición fija apruebe (hoy se aprueba alguna sin reaccionar en 83 %, 59 % y 74 % de los sorteos) y pausar con PISTA y TABLA.
3. Continuidad: pitar solo bajo unos 50 Ω, sin pasar por LED, y pedir la pila fuera.
4. Paralelo: exigir una resistencia por LED y explicarlo (nadie lo aprendió).
5. Explicar cada término al aparecer y unificar el rango de 10 a 20 mA.

## No probado

Duelo entre dos equipos, teléfono real, personas, doble toque rápido, reconexión. Los novatos no hicieron las lecciones 8-13 ni el test.
