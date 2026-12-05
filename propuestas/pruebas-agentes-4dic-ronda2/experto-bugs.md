# Pruebas de bugs, ronda 2 (experto) — 4-dic-2026

Commit probado: `963d8fe` (rama `prototipo-v2`). Navegador propio a 375x812 en `localhost:5173/?intro=0&puertas=0`.

**Cómo se probó.** El navegador del arnés casi no dibujaba cuadros: la barra de la ronda avanzó 0,4 s en 40 s reales, y un arrastre colgó el arnés. Por eso las pruebas de la partida se hicieron así:
- Avancé el bucle de Phaser a mano con `game.loop.step(t)`, en pasos de 50 ms.
- Toqué, arrastré y pulsé teclas con eventos sintéticos (`PointerEvent` y `KeyboardEvent`) sobre los mismos elementos que toca el jugador.
- La lógica del juego corre igual. Solo cambian el ritmo de los cuadros y el dedo.
- Las simulaciones del sorteo usan el código real de `spike/src/engine`, ejecutado con `npx --no-install tsx`. Scripts en `C:\Users\holaq\AppData\Local\Temp\claude\s\359661157019\scratchpad\sim\`.

---

## Resultado de los tres arreglos de 6c4aab4

| Arreglo | ¿Aguanta? | Resumen |
|---|---|---|
| a) «El empuje» se juzga al soltar | **Sí con el dedo; no con el teclado** | Barrer la perilla con el dedo ya no aprueba. Con las flechas sí. |
| b) «Pinta y aguanta» sin posición fija | **No basta** | Ninguna posición fija aprueba. Un plan memorizado por número de ola, sin mirar, aprueba 64-72 % de las rondas en niveles 1-2. |
| c) PISTA, TABLA y SALIR pausan | **Sí, con un hueco** | La ronda se congela y el reloj del pod sigue (sin ventaja contra el bot). Con el teclado se puede mover resistencias en pausa. |

### a) «El empuje»: CONFIRMADO que el arreglo funciona con el dedo
- Práctica nivel 2, pod 1 (470 Ω, 12-15 mA, es decir 8-9 V). Puente fuera, mA, puntas en el hueco. Giré la perilla en un solo arrastre de 3 V a 12 V, pasando por 8, 8,5 y 9 V.
- Resultado: no se aprueba. La lectura queda en 21,3 mA con «Cuidado: la luz se calienta…». Correcto.

### b) «Pinta y aguanta»: el arreglo NO basta. ALTA. CONFIRMADO (simulado y jugado)
- Lo arreglado funciona: ninguna posición fija aprueba (0 de 600 sorteos por nivel).
- Pero un **plan memorizado que no mira voltios ni ohmios** aprueba la mayoría. El plan solo usa el orden de las tres resistencias del pedido (chica, mediana, grande); el número es la máscara de cuáles están puestas:

| Nivel | Plan | Qué hace |
|---|---|---|
| 0 | `1,7,2,2` | Ola 1 solo la chica; ola 2 las tres; olas 3-4 solo la mediana |
| 1 | `1,7,3,5,5` | Chica; las tres; chica + mediana; chica + grande hasta el final |
| 2 | `1,7,4,5,5,5` | Chica; las tres; grande; chica + grande hasta el final |

- Medida en 3000 sorteos nuevos por nivel. El jugador simulado toca de una en una (0,3 s por toque) y reacciona 0,5 s tras cada cambio de ola:

| Nivel | Aprueba |
|---|---|
| 0 | 64 % |
| 1 | 72 % |
| 2 | 30 % |

- En partidas completas (`generarEjercicios`, 2000 semillas): ruta 1 64 %, ruta 2 70 %, ruta 3 30 %, mixto 64 %.
- **Jugado en el juego:**
  - Práctica nivel 2: pod 2 (150/180/560; olas 5, 15, 7, 5, 9) con el plan `1,7,3,5,5`, sin mirar. Resultado: aprobado y despachado.
  - Contra el bot, nivel 1: pod 2 (150/270/390; olas 4,5, 12, 6, 4,5) con `1,7,2,2`. Resultado: aprobado.
- Causa:
  - `spike/src/engine/sorteoEjercicios.ts:47`: la ola 1 es **siempre el mínimo** y la ola 2 **siempre el máximo**. Así las dos primeras olas tienen respuesta fija: «la menor sola» y «las tres».
  - Con el umbral del 50 % (`spike/src/engine/ejercicios.ts:158`), dos olas de cuatro ya bastan en nivel 0.
  - `aguantaQuieto` (`sorteoEjercicios.ts:36-40`) solo descarta planes de una posición.
- Qué debería pasar: barajar el orden de las olas (o al menos no fijar mín/máx en las posiciones 1 y 2). Además, descartar sorteos que apruebe algún plan por número de ola: son 7^n planes, unos 118 000 en nivel 2, y cuesta milisegundos. O exigir más del 50 %.
- **Probar y repetir:** las olas no cambian al repetir la ronda. Una ronda observada basta para memorizar qué toques hacen falta en cada momento. Es menos grave (requiere mirar una vez), pero conviene saberlo.
- **¿Todas las rondas se pueden ganar a tiempo? Sí.** Supuse un jugador ideal: 0,5 s de reacción con aviso, 1 s sin aviso (nivel 2) y 0,35 s por toque.
  - El 100 % de los sorteos se puede ganar.
  - El peor caso deja 87 %, 84 % y 71 % del tiempo en verde (niveles 0, 1 y 2).
  - En todos los sorteos hay al menos un cambio de ola en que la posición verde anterior quema. El jugador tiene 1,2 s de calor para reaccionar: es exigente en nivel 2 sin aviso, pero posible.

### c) Pausa con PISTA, TABLA y SALIR: funciona. CONFIRMADO, con un hueco de teclado
- Contra el bot, nivel 1, en la freno: «¡Empezar!», 3 s de ronda y PISTA.
  - Con 5 s más de bucle, la barra de la ronda siguió en 3,0 s. La ronda se congela.
  - La barra del tiempo del pod siguió bajando (87,75 % a 87,72 %), y el bot sigue jugando, porque `pausarJuego` (`cliente/src/relojJuego.ts:4`) no se llama desde el taller.
  - Conclusión: la pausa **no da ventaja contra el bot ni contra el reloj**; cuesta tiempo de pod. Me parece correcto.
- Se acaba el tiempo del pod con la PISTA abierta (`?podMs=8000`): la ventana se cierra sola y entra el pod 2 con «Se acabó el tiempo del pod anterior». No queda nada trabado. CONFIRMADO.
- Volví a correr la ronda tras CERRAR: continúa donde estaba y termina bien. CONFIRMADO.
- **Hueco: con el teclado se mueven las resistencias mientras está en pausa.** BAJA. CONFIRMADO (evento sintético).
  - Pasos: freno en marcha, abrir PISTA y mandar Enter sobre una resistencia del tubo.
  - Qué pasa: cambia de «en el camino» a «fuera» con la ronda congelada.
  - La ventana no tiene `aria-modal` y `#hudCuerpo` no está `inert`, así que con Tab el foco puede volver al tubo. SOSPECHA: no probé el Tab real.
  - Efecto: quien use teclado puede pausar en cada cambio de ola, reacomodar las resistencias sin gastar tiempo de ronda ni de calor, y cerrar. Elimina la reacción.
  - Causa: `cliente/src/retos/freno.ts:80` (`onkeydown` no mira la pausa) y `cliente/src/taller.ts:105-113` (la ventana no bloquea el foco).
  - Qué debería pasar: poner `inert` en `#hudCuerpo` mientras `#hudCapa` está visible.
- Arrastre a medias: si el jugador agarra la perilla del empuje y, con otro dedo, abre PISTA, al soltar se juzga igual (el `pointerup` capturado llega aunque haya ventana). El calor no sube mientras tanto. SOSPECHA (solo leyendo código), BAJA.
- Doble toque en PISTA: la ventana tapa toda la pantalla, cabecera incluida (`retos.css:75`, `inset:0`), así que el segundo toque no llega a PISTA. Sin bug (por código).

---

## Bugs nuevos

### 1. ALTA. «Pinta y aguanta» se aprueba con un plan memorizado sin mirar. CONFIRMADO
Ver el arreglo b) arriba.

### 2. MEDIA. «El empuje» con teclado: se aprueba pasando por el valor. CONFIRMADO (eventos de teclado sintéticos)
- Pasos: práctica nivel 2, pod 1 (470 Ω, 12-15 mA). Montar en serie en mA y subir la perilla a 12 V. Con el foco en la perilla, mantener la flecha abajo (14 pulsaciones de 0,5 V, de 12 V a 5 V).
- Qué pasa: al pasar por 9 V se envía `v:9` y el pod queda **aprobado y despachado**, aunque la perilla terminó en 5 V (6,4 mA, «Pasan pocas cargas»). Es el mismo bug de la ronda 1, por otra vía: mantener una flecha repite la tecla y equivale a barrer.
- Qué debería pasar: con teclado, juzgar al soltar la tecla (`keyup`) o tras una pausa corta sin cambios, igual que con `pointerup`.
- Causa: `cliente/src/retos/empuje.ts:178` llama a `revisa()` en cada `keydown`, y en esa vía `tomado` es `null`, así que no aplica la condición de `:102`.

### 3. BAJA. «Pods limpios» y «Qué repasar» no cuentan la PISTA. SOSPECHA (de diseño)
- Pasos: contra el bot, abrí PISTA en la freno y el pod 1 lo resolví con `net.probar` (arnés).
- Qué pasa: el podio dice «PODS LIMPIOS 5» y «Qué repasar: NADA: TODO SALIÓ A LA PRIMERA», aunque pedí una pista.
- Puede ser intencional (`anotarPista` solo alimenta `dominio`, `taller.ts:99`). Pero «todo salió a la primera» después de pedir ayuda confunde. Decidir si la pista resta.

---

## Regresiones de 3905d5d (COMPROBAR fuera de turno en la Ruta)
- Por código (`cliente/src/lab.ts` `avanzar`, `cliente/src/labEscena.ts:160-169`) el arreglo es coherente:
  - Las tareas de comprobar solo cuentan en su turno.
  - Un COMPROBAR correcto fuera de turno dice «El circuito funciona, pero falta el paso de arriba».
  - Al terminar la lección, el botón COMPROBAR se quita (`labEscena.ts:188`), así que no puede salir ese aviso tras acabar.
- No vi regresión. No lo jugué en pantalla: lecciones 8 a 13 sin probar (ver abajo).
- Detalle BAJA (por código): en las lecciones 9 a 12, la tarea 1 es de comprobar y las siguientes no. Si se pulsa COMPROBAR otra vez en el paso 2, el aviso sale en ámbar con el sonido de rechazo, aunque el circuito esté bien. Puede hacer pensar al alumno que rompió algo.

## Otros resultados
- **Contra el bot hasta el podio:** CONFIRMADO, sin errores del juego. Partida nivel 1, normal. Pods 1, 3, 4 y 5 saltados con `net.probar`; la freno, jugada con el plan ciego. Siguieron la carrera, las recompensas (+600 XP, «Técnico», cinco insignias) y «¡GANASTE!». «OTRA VEZ» arranca una partida nueva con otra semilla. «MENÚ» no lo probé.
- **Práctica nivel 3 y mixto:** abrí cada uno de los 5 pods (empuje 2, freno 2 sin aviso, linterna, armar 2, armar 3; mixto: empuje 0, freno 0, reparar 1, linterna, armar 3). Todos se dibujan y aceptan su solución sin errores. No los jugué a mano.
- **Recargar a mitad de un reto:** vuelve a la pantalla de entrada y la partida contra el bot se pierde sin aviso. Es esperable en solitario, pero el alumno no recibe ningún mensaje. BAJA.

## Errores de consola
- `NotFoundError: setPointerCapture`: **del arnés** (mis `PointerEvent` sintéticos no tienen un puntero real).
- `TypeError … BitmapText … reading 'data'` en `Sala.create` y `Cuenta.create`: **muy probablemente del arnés**. Llamé a `net.jugarSolo` desde la consola pocos segundos después de recargar, con el navegador sin dibujar cuadros, antes de que cargara la fuente bitmap. Un jugador no puede pulsar antes de que exista el menú. Si se quiere blindar: `letras` (`cliente/src/arte.ts`) podría comprobar que la fuente existe. SOSPECHA.

## Estado de los bugs de la ronda 1 (una línea cada uno)
1. «Pinta y aguanta» se aprueba sin tocar: **arreglado** para posiciones fijas; **sigue** con un plan memorizado (bug 1 de arriba).
2. «El empuje» de un tirón: **arreglado** con el dedo; **sigue** con teclado (bug 2 de arriba).
3. PISTA y TABLA no pausan: **arreglado** (queda el hueco del teclado).
4. Quemar la luz en el empuje nivel 0 vuelve al paso 1: **sigue** (`empuje.ts:184`, por código).
5. Mover las puntas en mA provoca chispazo sin explicar la resistencia: **sigue** (`empuje.ts:117`, por código).
6. La fuente muestra los amperios: **sigue** (`empuje.ts:74`, por código).
7. El interruptor fuera del circuito cuenta sus toques: no lo revisé; el commit no tocó `armar.ts`, así que seguirá.
8. Linterna: tocar la luz cuenta como fallo: no revisado; el commit no tocó `linterna.ts`.
9. Sin salida en la pantalla de pintar de «Repara la luz»: no revisado; sin cambios en `reparar.ts`.
10. La PISTA no tiene en cuenta el momento: **sigue** en la freno (`freno.ts:133-135`, por código).
11. Textos que no cuadran («Repetir la ronda» tras reparar, etc.): no revisado.

Errores de electrónica de la ronda 1: no los revisé de nuevo; el commit no tocó esos archivos.

## Lo que no probé
- Lecciones 8 a 13 de la Ruta jugadas en pantalla (solo revisé el código de 3905d5d).
- Tab real del teclado hasta el tubo con la PISTA abierta (lo probé con un evento sintético).
- Arrastre a medias con dos dedos y la ventana abierta.
- «MENÚ» tras el podio.
- La práctica nivel 3 y mixto jugada a mano (solo cargué cada pod y su solución).
- El juego en línea (prohibido), la reconexión y un teléfono real.
