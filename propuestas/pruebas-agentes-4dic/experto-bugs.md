# Pruebas de bugs (tester con conocimientos de electrónica) — 4-dic-2026

Cómo se probó: navegador propio 375x812 en `localhost:5173/?intro=0&puertas=0`, jugando con toques y arrastres.
- Práctica nivel 1 completa (empuje 0, freno 0, reparar 0, armar 0, armar 1).
- Práctica nivel 3: empuje 2 (fusible), freno 2, linterna (falla «valor»), armar 2 y armar 3 (plano).
- Práctica nivel 2: empuje 1, freno 1 y reparar 1. La freno la salté con `net.probar` después de jugarla.
- Contra el bot, mixto y normal, hasta el podio: empuje 0, reparar 1, linterna (falla «cable») y armar 3 jugados a mano. La freno la salté con `net.probar`.
- Consola: `/errores` devolvió `[]` en todas las comprobaciones. No vi ningún error de consola.

Fallos del arnés (no son del juego):
- `toca` tarda unos 1,8 s porque incluye la foto. En la freno no se pueden hacer dos cambios seguidos en menos de 1,2 s, y una vez la luz se quemó por culpa mía (quité una resistencia antes de meter otra).
- Al tocar un cajón que ya estaba abierto, se cierra. Algunos arrastres fallaron por eso.
- La tabla de colores se mueve según cuántas líneas tenga el enunciado. Algunos toques de pintura cayeron entre filas.

---

## Bugs del juego

### 1. ALTA. «Pinta y aguanta»: se aprueba sin tocar nada. CONFIRMADO
- Pasos: práctica nivel 3, pod 2 (freno nivel 2; pedido 150/220/390; olas 4, 16, 10, 6, 16 y 10 V). Pintar bien las tres, «¡A aguantar!», «¡Empezar!» y no tocar ninguna resistencia en toda la ronda.
- Qué pasa: «¡Aguantaste! En verde el 67 % del tiempo». El árbitro da «correcto» y el pod queda reparado. Con las tres puestas (760 Ω), las olas de 16 V y 10 V caen solas en 10-20 mA.
- En la práctica nivel 1 (100+150+270 = 520 Ω; olas 4,5, 12, 9 y 4,5 V) dejarlas todas puestas da justo un 50 % en teoría, que también aprueba (es ≥ 50). Esto lo calculé, no lo jugué.
- Qué debería pasar: aprobar solo si el jugador cambia la configuración. Por ejemplo, que el sorteo de olas garantice que ninguna configuración fija llegue al 50 %, o subir el umbral.
- Causa: `spike/src/engine/ejercicios.ts:158` (umbral del 50 %) más el sorteo de `olas` en `sorteoEjercicios.ts`, que no comprueba las configuraciones fijas.

### 2. MEDIA-ALTA. «El empuje»: se aprueba girando la perilla de un tirón. CONFIRMADO
- Pasos: práctica nivel 2, pod 1 (empuje nivel 1, 330 Ω, 14-17 mA). Quitar el puente, puntas en el hueco, mA, y girar la perilla en un solo arrastre de 0 a 9,5 V.
- Qué pasa: al pasar por 7 V el cliente envía `v:7`. Sale «¡Justo!» y el pod se aprueba aunque la perilla terminó en 9,5 V (22,7 mA y el texto «Cuidado: la luz se calienta y suelta chispas»).
- Qué debería pasar: juzgar el valor donde el jugador suelta la perilla (pointerup), o pedir un botón para confirmar.
- Causa: `cliente/src/retos/empuje.ts:109` (`avanza` dentro de `revisa`, que corre en cada paso de `onpointermove`, `empuje.ts:164`).
- Nivel 0: los pasos 1 y 3 (`empuje.ts:105` y `:107`, `s.v === ej.v`) tienen la misma forma, así que barriendo también se avanzaría. SOSPECHA, no lo probé.

### 3. MEDIA. PISTA y TABLA no pausan la ronda. CONFIRMADO
- Pasos: freno, «¡Empezar!» y abrir PISTA enseguida.
- Qué pasa: con la ventana abierta, la barra de la ronda pasó de 2,4 s a 10,9 s. La ventana tapa el tubo, así que el jugador no puede reaccionar: pierde tiempo en verde o se le quema la luz.
- Qué debería pasar: pausar `paso()` mientras `#hudCapa` está visible, o no dejar abrir la ventana con la ronda en marcha.
- Causa: `cliente/src/taller.ts:201` llama a `vista.cuadro` siempre. En el empuje pasa lo mismo con el calor (`empuje.ts:191`): SOSPECHA.

### 4. MEDIA. El empuje nivel 0 vuelve al paso 1 al quemar la luz. CONFIRMADO
- Pasos: pod 1 de práctica nivel 1. Llegar al paso «Corriente…», quemar la luz y tocar «Poner luz nueva».
- Qué pasa: se pierden los pasos ya hechos (medir la fuente, poner 10 V, medir la luz) y la perilla vuelve a 0. Si solo se funde el fusible del multímetro, no se pierde nada. Es incoherente y castiga mucho.
- Causa: `empuje.ts:184` (`if (ej.nivel === 0 && paso < fin) paso = 0`).

### 5. MEDIA. Mover las puntas en mA provoca un chispazo y una penalización sin aviso. CONFIRMADO
- Pasos: paso 3 del nivel 0, con las puntas en los dos lados de la luz. Elegir mA y llevar las puntas una a una al hueco del puente.
- Qué pasa: al soltar la primera, el aparato queda entre B y J, puenteando la resistencia. Se quema la luz, se funde el fusible y se envía «corto», que cuenta como fallo y espera.
- El texto solo dice «¡Chispazo! En mA el multímetro es un cable: ahí hizo un corto». No menciona que la luz se quemó porque se saltó la resistencia.
- Qué debería pasar: el mensaje debería explicar lo de la resistencia. Para no castigar un estado intermedio obligado (solo se arrastra una punta a la vez), se podría avisar «pasa a V antes de mover las puntas».
- Causa: `empuje.ts:21` y `:94-97`; el orden de los mensajes en `:117`.

### 6. MEDIA. La fuente ya muestra la corriente, y el juego la ignora. CONFIRMADO (visual)
- La pantalla de la FUENTE DC muestra los amperios en vivo (por ejemplo «0,013 A» a 9 V con 560 Ω).
- Nivel 2 (fusible): con ese dato a la vista, al tocar un fusible el juego responde «Primero mide cuánto consume…» (`empuje.ts:132`). Contradice lo que se ve.
- Nivel 1: el jugador puede ajustar la corriente mirando la fuente y poner el multímetro solo al final.
- Nivel 0: el texto dice «La fuente no dice los voltios», pero sí dice la corriente.
- Qué debería pasar: decidir si la fuente muestra amperios. Si los muestra, aceptar ese dato o explicarlo; si no, quitar el display.
- Causa: `empuje.ts:74`.

### 7. BAJA-MEDIA. «Arma tu luz» nivel 1: los toques cuentan aunque el interruptor no esté en el circuito. CONFIRMADO
- Pasos: práctica nivel 1, pod 5. Poner un interruptor suelto en las columnas 7-8 y tocarlo dos veces. Armar + → 680 Ω → luz → interruptor nuevo → −. El interruptor anterior se muda y el nuevo empieza abierto. Tocarlo una vez.
- Qué pasa: «¡El interruptor manda!» y aprobado. Nunca se vio que el interruptor apagara la luz.
- Qué debería pasar: contar solo los toques de un interruptor que esté en el camino, o reiniciar `toques` al mover el interruptor.
- Causa: `cliente/src/retos/armar.ts:99` y `:141` (`toques` es global y no se reinicia en `estira`).

### 8. BAJA-MEDIA. Linterna: tocar la luz para mirarla cuenta como fallo. CONFIRMADO
- Pasos: en la linterna, sin pieza elegida, tocar la luz.
- Qué pasa: se envía `x:giro`. Si la luz no estaba al revés: «La luz ya estaba bien puesta», un fallo y espera de 2 s. Nada avisa de que tocar la luz la gira.
- Causa: `cliente/src/retos/linterna.ts:69`.

### 9. BAJA. En «Repara la luz» no se puede salir de la pantalla de pintar. CONFIRMADO (visual)
- Al soltar una resistencia sin color en «?», se abre la pantalla de pintar. No hay botón para volver: hay que pintar algo y ponerlo, aunque fuera un error.
- Causa: `cliente/src/retos/reparar.ts:33-38` (solo existe `#ponerla`).

### 10. BAJA. La PISTA no tiene en cuenta el momento. CONFIRMADO
- En la freno, en plena ronda, la primera pista habla de pintar franjas.
- En «Repara la luz», ya en la fase de tocar el interruptor, la primera pista repite «conecta la pila, pon una resistencia…».
- Causa: `freno.ts:133-135` y `reparar.ts:172-175` dependen solo de `n`.

### 11. BAJA. Textos que no cuadran con lo que pasa. CONFIRMADO
- Linterna con falla «valor»: el logro dice «Medir primero te dijo qué pieza cambiar», pero se resuelve leyendo la etiqueta y los colores, sin medir (`taller.ts:34`, `linterna.ts:39`).
- Freno: «En el camino: 100 + 150 + 270 Ω» muestra lo pedido, no lo pintado. Si se pintó mal, los mA no cuadran con esa suma. Es intencional («lo sabrás al usarlas»), pero confunde junto a la pista «En serie se suman».
- Freno: tras «¡POD REPARADO!» sigue visible el botón «Repetir la ronda». SOSPECHA de que se pueda iniciar una ronda durante el despacho; no lo probé.

---

## Errores de electrónica

1. **Fuente a 0 A con el amperímetro en paralelo con la luz** (CONFIRMADO, nivel 0 paso 3). En mA y con las puntas en los dos lados de la luz, el multímetro marca 21,3 mA (10 V / 470 Ω), pero la FUENTE muestra 0,000 A. La corriente sale de la fuente igual; debería marcar lo mismo. Causa: `empuje.ts:23` (`i = 0` si `sinLuz`) y `:74`, que pinta `m.i` en la fuente.
2. **Resistencias que deberían quemar la luz y no la queman** (CONFIRMADO). En la linterna, poner 68 Ω a 9 V (≈ 103 mA) solo dice «esa no es». En el resto de mecánicas eso quema el LED. Causa: `ejercicios.ts:174-176`.
3. **Umbrales distintos según la mecánica** (SOSPECHA, por código). Armar da por buena una luz entre 5 y 30 mA (`ejercicios.ts:89`). Freno, reparar y empuje llaman «demasiado» o «se calienta» a todo lo que pasa de 20 mA (`ejercicios.ts:31`). Ejemplo: 270 Ω a 9 V (25,9 mA) aprueba en armar y sería «demasiado» en reparar.
4. **Luces en paralelo con una sola resistencia** (CONFIRMADO). En armar nivel 2, + → 470 Ω → dos LED en paralelo → − aprueba como «cada luz tiene su propio camino». El motor cuenta 14,9 mA en cada luz, pero en realidad se reparten (unos 7,4 mA cada una). Además, compartir una resistencia es mala práctica. Causa: el atajo documentado en `ejercicios.ts:71`.
5. **La ranura «+» vacía conduce como un cable** (CONFIRMADO, visual). En «Repara la luz», fase 2, la luz se enciende con la ranura «+» vacía, mientras que «?» vacía deja el circuito abierto. Además, la ranura «+» está en el cable de vuelta (negativo) y la pista dice «la corriente va de + a −… un interruptor en «+»». Causa: `reparar.ts:15-16`.
6. **Mensaje exagerado para 8,5 mA** (CONFIRMADO). Con 470 Ω a 6 V (8,5 mA, la luz se ve tenue), el texto dice «Casi no pasan cargas». Sería mejor «Pasa poca corriente: brilla poco». Causa: `reparar.ts:79`.
7. **El valor erróneo no se ve al medir** (por código). En la linterna con falla «valor» (6,8 kΩ en lugar de 680 Ω), medir da 7 V en la resistencia y 2 V en la luz, lo mismo que con la pieza buena (`ejercicios.ts:43`). Con 1 mA, el LED se quedaría con unos 1,7-1,8 V. Es aceptable como simplificación, pero entonces medir no ayuda en esta falla.
8. **Detalles menores.**
   - Pila de 15 V en «Repara la luz» (mixto): no es un valor de pila habitual.
   - En el plano, la etiqueta «9 V» está justo bajo «S1» y se lee «S1 9 V» (`armar.ts:29`).

---

## Lo que funcionó bien (verificado)
- Empuje 0: los cuatro pasos, la lectura negativa con las puntas cambiadas, los 2 V de la luz y el corte al quitar el puente.
- Empuje 2: «Primero mide…»; 32 mA se rechaza con «No protege» y 16 mA se acepta.
- Freno: pintar mal se descubre al terminar («mide 1 kΩ ✗») y lleva a «Volver a pintar».
- Reparar: el capacitor en «?» y en «+», la resistencia equivocada (100 Ω con la placa pidiendo 180), el orden pintar → conectar pila y conectar con dos toques.
- Linterna: medidas de 3 en 3; tras un fallo el árbitro devuelve una medida, igual que el cliente. Las lecturas (9 V en el cable cortado) son correctas.
- Armar: 100 Ω quema la luz, el LED al revés da «al revés», el plano rechaza 330+470 y acepta 330+220 en orden inverso (eléctricamente igual).
- Bot: carrera, recompensas y podio («¡GANASTE!») sin errores.

## Lo que no probé
- El empuje nivel 0 barriendo la perilla (bug 2: solo SOSPECHA en ese nivel).
- La freno sin aviso (nivel 2 con `aviso:false`) reaccionando de verdad.
- El tiempo límite por pod contra el bot (`podLimite`, «enojado»).
- La reconexión.
- «OTRA VEZ» y «MENÚ» tras el podio.
- El teclado.
- El doble toque rápido sobre «Ponerla en la placa», «Probar» y «¡Empezar!» (por la latencia del arnés no pude dar dos toques en menos de 1,8 s).
- Armar nivel 2 quitando una luz para comprobar que la otra sigue.
- La práctica en modo mixto.
- El tutorial (lab).
- El juego en línea (prohibido).
