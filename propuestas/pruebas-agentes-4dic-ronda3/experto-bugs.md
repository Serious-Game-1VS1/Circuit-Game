# Pruebas de bugs, ronda 3 (experto) — 4-dic-2026

Probado: commit `ab16842` más los cambios sin commit del árbol de trabajo (rama `prototipo-v2`), en el navegador propio a 375x812 (`localhost:5173/?intro=0&puertas=0`).

**Cómo se probó.** Esta vez el navegador sí dibujaba en tiempo real. Toqué y arrastré con el ratón del arnés (`/toca`, `/arrastra`). El arnés **no tiene órdenes de teclado**, así que las teclas (flechas, Enter) las mandé como `KeyboardEvent` sintéticos y no pude probar un Tab real. Para saltar pods usé `net.probar` y `net.despachar`. Las simulaciones usan el código real de `spike/src/engine` con `npx --no-install tsx`. Scripts en `C:\Users\holaq\AppData\Local\Temp\claude\s\359661157019\scratchpad\sim\` (`freno3.ts`, `freno3b.ts`, `quema3.ts`, `dosluces.ts`).

---

## 1. Resultado de los arreglos

| Arreglo | ¿Aguanta? | Comprobación |
|---|---|---|
| a) «Pinta y aguanta»: olas en cualquier orden y 60 % en verde | **Sí** contra planes memorizados. Ver la nota de diseño abajo | Simulado |
| b) «El empuje»: se juzga al soltar la flecha | **Sí** | CONFIRMADO (teclas sintéticas) |
| b) La fuente no muestra amperios en el nivel del fusible | **Sí**: marca «- - - A» | CONFIRMADO en pantalla |
| b) Quemar la luz ya no reinicia los pasos | **Sí**, y no encontré forma de saltarse un paso | Revisado en código |
| c) PISTA, TABLA y SALIR ponen el reto en `inert` | **Sí** | CONFIRMADO (sin Tab real) |
| d) «Dos luces» pide una resistencia por luz | **Sí**: sin falsos aprobados ni rechazos en 9 montajes | Ejecutado y jugado |
| e) Continuidad: pide apagar y pita solo bajo 50 Ω | **Sí**. Las lecciones 1 (pasos 1 y 2), 8 y 9 se completan | CONFIRMADO en pantalla |
| f) Interruptor en «?» de «Repara la luz» | **Sí**: se dibuja cerrado y quema con «Cerrado, el interruptor es como un cable» | CONFIRMADO |
| f) «Volver sin ponerla» | **Sí**: vuelve a la placa | CONFIRMADO |
| f) Linterna: hay que tocar la luz dos veces para girarla | **Sí**: el primer toque solo avisa y no cuenta como fallo | CONFIRMADO |
| f) Linterna: 47/68 Ω queman | **Sí**: el árbitro lo registra como quemada (bloqueo de 4 s, sin subir el enfriamiento) | CONFIRMADO |
| f) Interruptor de «armar»: solo cuentan los toques cuando manda la luz | **Sí** (tras el arreglo hecho durante la ronda) | CONFIRMADO |
| g) Ningún arreglo rompió otra cosa | **No**: el de «armar» rompió quitar piezas (bug 1, ya corregido) | CONFIRMADO |

### a) «Pinta y aguanta», simulado (2000 sorteos por nivel)
| Nivel | Mejor plan memorizado por ola | Mirar solo el color y reaccionar (0,5 s; toque 0,3 s) | Tocar al azar hasta ver verde (0,5 s; toque 0,3 s) | Ídem, jugador lento (1 s; toque 0,5 s) | Ganable a tiempo (jugador ideal) |
|---|---|---|---|---|---|
| 1 | 11,7 % | 96,9 % | 79,3 % | 45,4 % | 100 % (peor caso 85 % en verde) |
| 2 | 7,1 % | 97,7 % | 68,0 % | 34,0 % | 100 % (peor 82 %) |
| 3 | 7,5 % | 95,9 % | 64,6 % | 28,0 % | 100 % (peor 68 %) |

- **El plan memorizado ya no funciona: arreglado.**
- **Nota de diseño, MEDIA:** mirar solo la barra Poca/Justa/Demasiada basta para aprobar sin leer voltios ni ohmios:
  - Reaccionar al color (si es «Poca», sacar una resistencia; si es «Demasiada», meter una) aprueba el 96-98 %.
  - Tocar al azar hasta ver verde aprueba el 65-79 % si se toca rápido.
  - Así que la mitad de «aguantar» no exige la ley de Ohm. Pintar los colores sí la exige, porque el árbitro comprueba que las resistencias midan lo pedido.
  - Si se quiere que piensen: quitar o retrasar la barra de zona en nivel 3, o puntuar menos los toques de más.
- Jugador lento (1,5 s de reacción sin aviso y 0,5 s por toque): el 1,1 % de los sorteos de nivel 3 deja de poder ganarse. En el 67-76 % de los sorteos hay un cambio de ola en que la posición verde anterior quema: hay que reaccionar en menos de 1,2 s. Solo en el 0,1 % (nivel 3) hacen falta dos toques en ese tiempo.
- **Jugado a mano:** práctica nivel 3, pod 2 (150/180/330; olas 10, 6, 4, 6, 12, 6; sin aviso). Pinté con toques y jugué un plan con 0,8 s de reacción: aprobado y despachado.
- Sorteo: 8000 partidas generadas en 0,6 s, así que el bucle de `sorteaFreno` no se atasca.

### b) «El empuje»
- Práctica nivel 2, pod 1 (330 Ω, 14-17 mA; el verde es 7 y 7,5 V). Monté en serie en mA, subí a 12 V y bajé a 5 V con la flecha sostenida (14 `keydown` y un solo `keyup`). Resultado: no se aprueba; queda en 9,1 mA. **CONFIRMADO.**
- Luego subí de a un toque (pulsar y soltar): aprueba al soltar en 7 V. Es lo esperado, igual que soltar el dedo en el valor.
- Nivel 3 (práctica nivel 3, pod 1; 820 Ω a 12 V): la fuente marca «- - - A» y el multímetro en serie 12,2 mA. Puse el fusible de 16 mA y aprobó. **CONFIRMADO.**

### d) «Dos luces», ejecutado con `cumple`, `comparteR` y `evaluarEjercicio`
- **Aprueban:**
  - resistencias arriba;
  - resistencias abajo;
  - una arriba y otra abajo;
  - retorno común por cable.
- **Rechazan:**
  - resistencia compartida en el lado + o en el lado −;
  - dos resistencias unidas por un puente entre sus nudos (en la práctica, en paralelo);
  - dos de 470 Ω iguales en paralelo hacia un nudo común.
- **En pantalla** (práctica nivel 2, pod 5): monté una resistencia para las dos luces y salió «Comparten una resistencia… Pon una en cada camino.». Quité una luz, puse la segunda resistencia y la luz otra vez: aprobado. **CONFIRMADO.**

### c) `inert`
- Con el foco en una pieza de «armar», abrí PISTA:
  - el foco pasó a CERRAR;
  - `#hudCuerpo.inert` quedó en `true`;
  - `focus()` sobre la pieza ya no la enfoca.
- Con TABLA pasa lo mismo.
- Al cerrar, `inert` vuelve a `false`. **CONFIRMADO** con eventos; sin Tab real.

---

## 2. Bugs nuevos

### 1. ALTA, CORREGIDO durante la ronda. «Armar»: tocar una pieza puesta no la quitaba. CONFIRMADO
- Causa: `cliente/src/retos/armar.ts:142`. El comentario `// solo cuenta si ya manda la luz` quedó antes del `else { partes.splice… }` y lo anulaba.
- Pasos: práctica nivel 2, pod 4. Puse un cable de la barra + a la columna 0 y lo toqué (con el dedo y con Enter); siguió puesto. Después puse un cable de la barra + a la −: salió «¡Cortocircuito! … Quita lo que lo une», sin forma de quitarlo. El pod quedaba perdido.
- **El coordinador lo corrigió durante la ronda. Vuelto a probar: CONFIRMADO que funciona.**
  - Quitar resistencias y luces funciona.
  - Interruptor: con la resistencia quitada, dos toques no cuentan. Con la resistencia puesta, aprueba al tercer toque, como corresponde.
  - «Dos luces» se aprueba tras corregir.
- Falta un test de `tocaParte` en `cliente/test` que habría atrapado esto.

### 2. BAJA. «El empuje», nivel 3: el texto del fusible pequeño es falso cuando el fusible es menor que el consumo. CONFIRMADO
- Pasos: práctica nivel 3, pod 1 (consumo 12,2 mA). Poner el fusible de 8 mA.
- Qué pasa: dice «Muy justo: se fundiría con cualquier subida. Hace falta 1,25 veces el consumo o más.». Pero con 8 mA < 12,2 mA el fusible se funde al instante, sin necesidad de ninguna subida.
- Causa: `cliente/src/retos/empuje.ts:203`. El árbitro da «poco» tanto si el fusible es menor que el consumo como si está entre el consumo y 1,25 veces el consumo (`spike/src/engine/ejercicios.ts:151`).
- Qué debería pasar: distinguir los dos casos. Para el primero sirve el texto viejo («Se fundió enseguida»).

### 3. BAJA. Lección 2: el texto nuevo contradice lo que se ve. Revisado en código y en el texto
- `cliente/src/lab.ts:98` dice ahora «se queda con los 9 V… (solo aguanta unos 5 V al revés)».
- Pero en la misma lección el LED está al revés a 9 V y no se daña. El alumno lee que aguanta 5 V y ve que aguanta 9 V.
- O se daña en el motor (`placa3.ts`), o el texto aclara que en la vida real se dañaría.

### 4. BAJA. El interruptor abierto marca 9,00 V justos. CONFIRMADO (lección 9)
- La tarjeta dice ahora «casi toda la tensión», pero el voltímetro da 9,00 V.
- Con un LED en serie y un multímetro real (10 MΩ) se leerían unos 7-7,5 V.
- Quedó a medias: el texto se corrigió y el modelo no.

### 5. BAJA. Textos montados a 375x812. CONFIRMADO en pantalla
- Lección 13, tras COMPROBAR con el LED sin poner: la pista roja de 5 líneas («…UNA PATA EN CADA UNA») queda debajo del botón TABLA.
- Podio: la nave tapa en parte «REPARE MÁS».
- APRENDER: «Y ARMAR» toca la fila de naves.
- Lecciones 8 y 9: el cable rojo pasa sobre la etiqueta «9 V». La etiqueta «15 mA» se monta sobre el LED (cosmético).

### 6. BAJA. Al cerrar PISTA o TABLA el foco va a `BODY`, no a donde estaba. CONFIRMADO
- Con teclado, el alumno pierde su sitio en el reto. Conviene devolver el foco al elemento que lo tenía (`taller.ts`, donde se cierra `#hudCapa`).

### 7. BAJA. «El empuje»: `girando` puede quedarse en `true`. SOSPECHA (solo leyendo código)
- Causa: `empuje.ts:187-188`. Si se mantiene una flecha y se suelta con el foco fuera del SVG (por ejemplo, tras un Tab con la flecha pulsada), no llega el `keyup` al SVG.
- Efecto: `girando` queda en `true` y ningún cambio se juzga (tampoco con el dedo) hasta otro `keyup` dentro del SVG.
- Arreglo posible: poner `girando = false` en `onpointerdown` o en `blur`.

### 8. BAJA. Ciclar las puntas con Enter en mA pasa por huecos que hacen corto. SOSPECHA (por código)
- En `empuje.ts:185`, cada Enter mueve la punta al siguiente sitio. Si el dial ya está en mA, de camino pasa por el + y la − de la fuente, y eso salta el fusible.
- Con el dedo no pasa, porque se suelta directamente en el destino.
- Lo evité poniendo el dial en mA al final. Un alumno con teclado puede no saberlo.

---

## 3. Estado de lo reportado antes (una línea cada uno)

**Ronda 2:**
1. «Pinta y aguanta» con plan memorizado: **arreglado** (7-12 %). Queda la nota de diseño del color.
2. «El empuje» con teclado: **arreglado**.
3. Pausa con hueco de teclado: **arreglado** (`inert`).
4. «Pods limpios» y «todo salió a la primera» aunque se pidió pista: **sigue** (código sin cambios; en mi partida no pedí pista).
5. Lecciones 9-12, COMPROBAR repetido sale en ámbar: no revisado.
6. Recargar pierde la partida sin aviso: no revisado.
7. Fecha del test en UTC: **arreglado** (`testPantalla.ts`, hora local).
8. Interruptor en «?»: **arreglado**.
9. Dibujos de «Lo que aprendiste»: **arreglado**. Serie, paralelo, diodo e interruptor salen cerrados, con el + a la izquierda, y diodo y LED a favor de la corriente. Comprobé 2 LED + 330 Ω a 9 V = 15 mA.
10. LED al revés a 9-12 V: **a medias** (bug 3).
11. «Chispas entre 20 y 30 mA»: **arreglado**.
12. «Toda la pila en el corte»: **a medias** (bug 4).
13. Fórmula sin «× 1000»: **arreglado**.
14. Fusible «protegido»: **arreglado** («se funde si hay un corto»).
15. Continuidad que pita a través de 470 Ω y del LED: **arreglado**.
16. Paralelo con una sola resistencia: **arreglado**.

**Ronda 1:**
1. «Pinta y aguanta» sin tocar: **arreglado**.
2. «El empuje» de un tirón: **arreglado**.
3. PISTA y TABLA no pausan: **arreglado**.
4. Quemar reinicia el empuje: **arreglado**.
5. Mover las puntas en mA quema sin explicar: **a medias**. Sigue quemando, pero ahora explica qué se saltó y dice «vuelve a V».
6. La fuente muestra amperios: **arreglado en nivel 3**; en los niveles 1-2 sigue (parece intencional).
7. El interruptor fuera del circuito cuenta toques: **arreglado**.
8. Linterna, tocar la luz cuenta como fallo: **arreglado**.
9. Sin salida en la pantalla de pintar: **arreglado**.
10. La PISTA no mira el momento: **sigue** (`freno.ts:133-135`).
11. Textos que no cuadran: los nuevos, en los bugs 2, 3 y 5.

## 4. Lo NO probado antes y ahora probado
- **Lecciones 10, 11 y 13** completas en pantalla: **OK**. La 13 quema el LED con 100 Ω a 63 mA, lo cual es correcto; con 470 Ω da 13,4 mA y el diodo mide 0,70 V.
- **Lección 12:** solo la abrí; el plano se ve bien. No la armé.
- **Práctica nivel 3, jugada a mano:**
  - empuje 2: OK;
  - freno 2: OK;
  - armar 3: solo vi el plano. La etiqueta «9 V» queda junto a S1 y no junto a la pila (ambiguo, baja, `armar.ts:29`);
  - linterna y armar 2: saltados.
- **Práctica mixta:**
  - «Repara la luz» nivel 1 y linterna jugados a mano;
  - empuje y freno saltados.
- **Contra el bot, nivel 1, hasta el podio:** «¡GANASTE!», recompensas, y «MENÚ» vuelve a la entrada sin errores (`/errores` vacío).
- **Arnés, no juego:** el salto al menú al terminar la lección 8 fue la recarga de la página tras el cambio del coordinador.

## 5. Lo que no probé
- Tab real del teclado: el arnés no manda teclas.
- Lección 1, paso 3 (armar).
- Lección 12 completa.
- Linterna y armar 2 del nivel 3 jugados a mano.
- Teléfono real, juego en línea (prohibido) y reconexión.
- «Volver sin ponerla» tras haber puesto ya una resistencia (fase 2).
