# Auditoría de conocimiento de electrónica básica, ronda 2 (4-dic)

Revisor: profesor de electrónica básica (agente). Código revisado: `cliente/src/lab.ts` (lecciones 1 a 13, con más detalle de la 8 a la 13), `porque.ts`, `testAprendizaje.ts`, `retos/empuje.ts`, `retos/freno.ts` («Pinta y aguanta»), `retos/reparar.ts`, `retos/linterna.ts`, `retos/armar.ts`, `retos/dibujo.ts`, `mesaTextos.ts`, `ui.ts`, `colores.ts`, `piezasReales.ts`, `plano.ts`, `labEscena.ts` (los dibujos de las tarjetas), `intro.ts`, y en el motor `spike/src/engine/ejercicios.ts`, `sorteoEjercicios.ts` y `placa3.ts` (medidas).
Método: leer el código, calcular a mano y hacer 3 capturas en el navegador (tarjetas de las lecciones 11 y 13).
«CONFIRMADO» significa que lo ejecuté, lo calculé o lo vi en una captura. «Código» significa que salió de leer el código sin ejecutarlo. «Opinión» es criterio docente.

---

## 1. Estado de los hallazgos de la ronda 1

| # | Hallazgo anterior | Estado |
|---|---|---|
| 1 | La continuidad pita a través de 470 Ω y de un LED (`placa3.ts:543`, umbral de 1 µA) | Sigue: `PASA_A = 1e-6`, `placa3.ts:544,604` |
| 2 | La continuidad no pide quitar la pila (`placa3.ts:601-604`) | Sigue: quita la pila sin avisar (`n.parts.slice(1)`) |
| 3 | LED sin resistencia: «Pasan 14 A» | Sigue (`porque.ts:103`; `R_INTERNA` sin cambios) |
| 4 | «Dos luces» acepta una resistencia compartida | Sigue (`ejercicios.ts:71,107`) |
| 5 | «Arma tu luz» acepta de 5 a 30 mA | Sigue (`ejercicios.ts:89`) |
| 6 | Fusible de 16 mA con 14,9 mA: «se fundió enseguida» | Sigue (`ejercicios.ts:143`, `empuje.ts:200`) |
| 7 | Pregunta 3 del postest: motor sin hablar del arranque | Sigue (`testAprendizaje.ts:32`) |
| 8 | El LED se quema al pasar de 30 mA durante 0,7 a 1,2 s | Sigue |
| 9 | «Energía» usada por «corriente» | Sigue (`porque.ts:60,61,64`). También aparece en `vista.ts:156`: «Llega demasiada energía» |
| 10 | «Las cargas (mA)» | Sigue (`taller.ts:31`) |
| 11 | LED al revés con 9 a 15 V | Sigue y **sube a media**: ahora contradice el propio modelo (hallazgo N2) |
| 12 | Barras partidas por la mitad | Sigue (`lab.ts:87`) |
| 13 | Volver la punta roja a V después de medir corriente | Sigue (`lab.ts:128`) |
| Linterna | 47 o 68 Ω a 9 o 12 V no queman el LED | Sigue. Cálculo: (9 − 2)/47 = 149 mA y (12 − 2)/68 = 147 mA. `ejercicios.ts:176` solo responde «mal» y `linterna.ts:90` dice «esa no es», sin quemado |
| Empuje | Con el amperímetro sobre la luz, la fuente marca 0 A | Sigue: `empuje.ts:74` muestra `m.i`, la corriente del LED, y no la de la fuente. Con `sinLuz` la fuente entrega v/R (`empuje.ts:30`) |

Corrección a la ronda 1: el punto C decía «Interruptor abierto: lee unos 9 V», correcto. Lo es en el modelo ideal, pero un multímetro real lee menos (ver N5).

---

## 2. Errores reales nuevos (por gravedad)

### N1. MEDIA: en «Repara la luz», un interruptor dibujado ABIERTO deja pasar la corriente y quema el LED
- **Dónde:** `cliente/src/retos/reparar.ts:16` (`circuito`) junto con `:40` (`cerrado: false`) y `:101-104`.
- **Conducta:** si el alumno pone el interruptor en la ranura «?», `circuito()` solo mira el interruptor de la ranura `r2`. El de `r1` cuenta como un cable: `n = 0` da `i = 99` y el LED se quema. Pero se dibuja con `interruptor(x, y, s.cerrado)` y `s.cerrado` vale `false`, así que se ve con la palanca abierta. El texto dice «¡Se quemó! El interruptor solo no frena las cargas».
- **Por qué está mal:** un interruptor abierto no conduce, así que el LED no puede quemarse. El alumno ve un circuito abierto que «quema». La idea del texto (un interruptor no limita la corriente) es correcta, pero solo con el interruptor cerrado.
- **Corrección:** dibujarlo cerrado en `r1`, o que en `r1` cuente su estado (abierto = apagada) y que se queme al cerrarlo.
- **Estado:** código (lectura de las líneas indicadas). No lo reproduje en pantalla.

### N2. MEDIA: el juego se contradice sobre el LED al revés con más de 5 V
- **Dónde:** el modelo, en `spike/src/engine/placa3.ts:16-17,24` (`LED_INVERSA_MAX = 5`: «LED dañado si soporta > 5 V en inversa»), y la lección 13 (`lab.ts:202-207`: el diodo protege «si la pila se pone al revés»). Frente a ellos, la lección 2 (`lab.ts:91-96`: LED al revés a 9 V, «se queda con los 9 V y no enciende»), la linterna con la falla `al_reves` a 9 o 12 V (`sorteoEjercicios.ts:63`) y la pregunta del pretest (`testAprendizaje.ts`, 4,5 V, que sí está bien).
- **Por qué está mal:** la lección 13 enseña que un LED al revés con 9 V se daña, y por eso hace falta el diodo. Pero las lecciones 2, la linterna y reparar lo dejan al revés con 9 a 12 V sin daño y dicen que no pasa nada. Un alumno atento preguntará cuál de las dos es verdad. En la realidad, con 470 Ω en serie el LED casi nunca se destruye, porque la corriente de fuga es pequeña, pero su hoja de datos solo garantiza 5 V.
- **Corrección:** en la lección 2 cambiar a «Al revés no enciende. Ojo: su hoja de datos solo garantiza 5 V al revés; no lo dejes así». También se puede bajar a 4,5 V la pila de las fallas `al_reves`, o explicar en la lección 13 que el riesgo es para la vida del LED, no un «puff».
- **Estado:** CONFIRMADO (código y texto). La conducta real es opinión apoyada en hojas de datos.

### N3. MEDIA: los dibujos de las tarjetas «Lo que aprendiste» ponen el LED y el diodo al revés y sin cerrar el circuito
- **Dónde:** `cliente/src/labEscena.ts:259-265` (dibujo con `simbolo(g, 62, y, "pila")`) y `piezasReales.ts:56` (símbolo de la pila: placa larga y «+» a la IZQUIERDA). Se ve en las tarjetas de las lecciones «Interruptor», «En serie», «En paralelo» y «Reto: protegerlo».
- **Conducta (vista en captura, lecciones 11 y 13):** el + de la pila queda a la izquierda y la cadena de piezas sale por la derecha, desde el −. Los triángulos del diodo y del LED apuntan hacia la derecha, es decir, alejándose del −. No hay ningún cable de vuelta. En «En paralelo», las dos ramas flotan: no se unen a la pila ni entre sí.
- **Por qué está mal:** si se cierra el lazo, la corriente convencional sale del + y entra a la cadena por la derecha, así que el diodo y el LED quedan en inversa. Justo en la tarjeta del reto, que trata de polaridad, el plano muestra el diodo bloqueando. El de paralelo no muestra lo esencial (dos nodos comunes), que es justo lo que ningún novato aprendió en la ronda 1. El plano de las partidas (`plano.ts`, con + a la izquierda y la cadena desde el +) y el de armar (`armar.ts:25-29`) sí están bien.
- **Corrección:** reutilizar `dibujarPlano` (ya se usa para «plano»), con la cadena saliendo del + y con retorno, y en paralelo dibujar las ramas unidas por nudos.
- **Estado:** CONFIRMADO (capturas `jugador-9313/fotos/006.png` y `008.png` del scratchpad, primera sesión del navegador).

### N4. BAJA: «la luz se calienta y suelta chispas» con 21 a 30 mA
- **Dónde:** `retos/empuje.ts:122,195` y `retos/freno.ts:122` (chispas en la zona «mucha»).
- **Por qué:** un LED no echa chispas. Además, de 20 a 30 mA todavía está dentro de su máximo continuo típico (30 mA): pierde vida, no chispea. Al quemarse por sobrecorriente, se calienta, se oscurece o se abre, a veces con humo u olor.
- **Corrección:** «Se calienta y se gasta» en la zona de 20 a 30 mA. Para el quemado, humo sin chispas.
- **Estado:** opinión, apoyada en hojas de datos.

### N5. BAJA: un voltímetro real no lee «toda la pila» en un corte si hay un LED en el camino
- **Dónde:** `lab.ts:169-171` (lección del interruptor: «la tensión de la pila aparece entre sus patas»), `retos/linterna.ts:94-95` («todo el voltaje de la pila aparece justo en la pieza cortada… Si marca el voltaje de la pila, ésa corta») y `ejercicios.ts:42`.
- **Por qué:** el modelo trata el LED como ideal: sin corriente no se queda con nada. Con un multímetro real (10 MΩ), por el LED pasa menos de 1 µA, y un LED rojo a esa corriente se queda con unos 1,4 a 1,6 V. Con una pila de 9 V se leen unos 7,5 V en el interruptor abierto, en el fusible fundido o en el cable cortado. En la protoboard real, un alumno buscará «9 V» y no los encontrará. El juego acepta más de 6 V en la lección, así que el umbral está bien.
- **Corrección:** decir «casi toda la pila (unos 7 a 9 V)» en el texto y en la pista de la linterna.
- **Estado:** opinión, apoyada en el comportamiento típico de un LED a microamperios.

### N6. BAJA: fórmula sin unidades en la pista de «Pinta y aguanta»
- **Dónde:** `retos/freno.ts:135`, «Verde es (voltios − 2) ÷ ohmios entre 10 y 20 mA».
- **Por qué:** (V − 2)/Ω da amperios. Con 9 V y 470 Ω sale 0,0149, no «15». Las demás pistas sí lo hacen bien: empuje («× 1000 mA», `empuje.ts:205`) y reparar («÷ 0,015», `reparar.ts:174`).
- **Corrección:** «(voltios − 2) ÷ ohmios × 1000 debe dar entre 10 y 20 mA».
- **Estado:** CONFIRMADO (calculado).

### N7. BAJA: «En paralelo… todas reciben los 9 V»
- **Dónde:** `lab.ts:189`.
- **Por qué:** los 9 V los recibe cada RAMA (resistencia + LED), no cada pieza. El LED se queda con 2 V y la resistencia con 7. Un novato puede entender que el LED recibe 9 V.
- **Corrección:** «cada camino (resistencia + LED) recibe los 9 V de la pila».
- **Estado:** opinión.

### N8. BAJA: un postest con «No pasa = cortada» refuerza el error de la continuidad
- **Dónde:** `testAprendizaje.ts:33-37` (postest P4; la clave D dice «No pasa: … está cortada por dentro»).
- **Por qué:** es la otra cara del hallazgo 1. En un multímetro real, una resistencia sana de 470 Ω, un LED o un capacitor tampoco «pitan». La clave es correcta para un cable o un fusible, que es lo que sugiere «una pieza quitada», pero no para cualquier pieza.
- **Corrección:** decir «un cable (o un fusible) quitado del circuito».
- **Estado:** opinión. La clave no está mal marcada dentro de la lógica del juego.

### N9. BAJA: un fusible de 25 a 32 mA no protege el LED de 30 a 40 mA
- **Dónde:** `empuje.ts:40` («¡Protegido! … se funde si algo falla»).
- **Por qué:** un fusible aguanta su valor sin fundirse y, a 1,35 veces su valor, tarda hasta una hora en fundirse (IEC 60127). Protege contra un corto, no contra la sobrecorriente moderada que quema un LED.
- **Corrección:** «…se funde si hay un corto».
- **Estado:** opinión, apoyada en la norma.

---

## 3. Verificado y correcto en esta ronda
- **Lecciones 8 a 13:** serie, 2 LED rojos con 330 Ω: (9 − 4)/330 = 15,2 mA. Paralelo con el verde: (9 − 2,2)/470 = 14,5 mA. Plano: el interruptor solo en la rama roja. Reto: (9 − 0,7 − 2)/470 = 13,4 mA. El modelo de la pila invertida (fuga de 1 MΩ en el LED y de 100 MΩ en el diodo) deja casi toda la tensión en el diodo, que es lo razonable. El 1N4007 con franja de cátodo es correcto.
- **Test:** vuelvo a comprobar las 12 claves y son correctas. Además, los LED invertidos del test están a menos de 5 V (4,5 y 3,7 V), coherente con N2.
- **Empuje:** los niveles 1 y 2 siempre tienen solución con pasos de 0,5 V. Ejemplo: 220 Ω y 12 a 15 mA se cumplen con 5 V (13,6 mA). Fusibles: 14,9 mA da 25. 12,5 mA da 16 o 25. 10,3 mA da 16. 17,9 mA da 25 o 32. 12,2 mA da 16. El amperímetro puesto en paralelo con la luz y con el puente puesto se calcula bien (v/R).
- **Reparar:** una segunda resistencia en serie «brilla menos», y el capacitor da un destello y luego bloquea (100 µF × cientos de Ω ≈ 20 a 100 ms). Ambos son correctos.
- **Linterna:** las tensiones de cada falla son correctas en el modelo ideal (ver N5).
- **Armar:** el plano de `armar.ts` tiene el + en la placa larga y el LED en directa. Los valores ofrecidos dan 14,9, 10,3 y de 10,1 a 12,7 mA.
- **Dibujos realistas:** pila de 9 V con el + en el broche pequeño (macho) y el − en el grande. El LED tiene la pata larga en el ánodo, el lado plano y el electrodo grande en el cátodo. La tabla de colores IEC (`ui.ts`) y los ejemplos de 4 y 5 bandas de 470 Ω están bien.

## 4. Qué no revisé
- La práctica de nivel 3 en pantalla (fusibles de vidrio y cuchilla, `fusible3`): solo leí los textos de `porque.ts` y `vista.ts`.
- `pistaPlaca.ts` completo, `arte.ts`, `inicio.ts` más allá de los textos y la intro jugada, porque solo tiene una frase sin contenido técnico.
- No reproduje N1 en el navegador. No ejecuté el motor en esta ronda: las cifras están calculadas a mano.
