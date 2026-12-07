# Auditoría de conocimiento de electrónica básica, ronda 3 (4-dic)

Revisor: profesor de electrónica básica (agente). Revisé el árbol de trabajo actual, con los cambios sin commit (`git diff`).
Código revisado: `lab.ts`, `labEscena.ts` + `piezasReales.ts` (`esquemaCerrado`), `pistaPlaca.ts` completo, `porque.ts`, `mesaTextos.ts`, `testAprendizaje.ts`, `vista.ts`, `arte.ts` (fusibles y pantalla de carga), `colores.ts`, `intro.ts`, `retos/*.ts` y, en el motor, `placa3.ts` (continuidad y óhmetro), `ejercicios.ts`, `sorteoEjercicios.ts`, `pods.ts` y `generador.ts` (fusible3).

Método:
- Ejecuté el motor real con `npx tsx`, con scripts en el scratchpad: `medirPlaca3`, `evaluarPlaca3`, `pistaPlaca`, `evaluar` de fusible3 y `textoLectura`.
- En el navegador (375x812): tarjetas «Lo que aprendiste» (en paralelo y reto), práctica de nivel 3 y armar «Dos luces».

Marcas: **CONFIRMADO** = lo ejecuté, lo vi o lo calculé. **Código** = salió de leer el código. **Opinión** = criterio docente.

---

## 1. Estado de lo reportado en las rondas 1 y 2

| Hallazgo anterior | Estado |
|---|---|
| R1-1 La continuidad pita a través de 470 Ω y de un LED | **Arreglado** (`placa3.ts:545,603-606`: mide como el óhmetro y pita por debajo de 50 Ω). CONFIRMADO: 470 Ω, no pita; LED, no pita; misma fila, pita. Queda `medir.ts:40` con 1 µA, pero solo lo usan familias antiguas que hoy no se juegan |
| R1-2 Continuidad con la pila puesta | **Arreglado**: da el aviso «Apaga primero» y la lección «Buscar la falla» tiene el paso `apagar`. CONFIRMADO. Bug nuevo menor: N7 |
| R1-3 «Pasan 14 A» | **A medias**: `porque.ts:102` ya dice «muchísima corriente», pero el amperímetro sigue marcando «13999,9 mA» (N3) |
| R1-4 «Dos luces» con una R compartida | **Arreglado** (`comparteR`, en el cliente y en el árbitro). El texto «si quitas una luz, cambia la corriente de la otra» es correcto: con 470 Ω compartida pasan 7,4 mA por cada LED y, si quitas uno, 14,9 mA por el otro |
| R1-5 Armar acepta de 5 a 30 mA | **Sigue** (`ejercicios.ts:91`). Con los valores de `OFRECE` no hay ningún caso entre 20 y 30 mA, así que hoy no se nota |
| R1-6 / fusible «se fundió enseguida» | **A medias**: el texto nuevo vale para el de 16 mA, pero no para el de 8 mA (N8) |
| R1-7 Motor y arranque (postest P3) | **Arreglado** con «(no cuentes el arranque)». Clave D (2 A) correcta: 1,5 × 1,33 = 2, y 2 < 4 |
| R1-8 Quemado con >30 mA en 0,7 a 1,2 s | **Sigue** (simplificación aceptable) |
| R1-9 «Energía» por corriente | **A medias**: está arreglado en `porque.ts` y `vista.ts`, pero sigue en `pistaPlaca.ts`, que la Ruta usa (N5) |
| R1-10 «las cargas (mA)» | **Arreglado** (`taller.ts:31`) |
| R1-11 / R2-N2 LED al revés con 9 a 12 V | **A medias**: ver N9 |
| R1-12 Barras partidas por la mitad | **Sigue** (`lab.ts:89`) |
| R1-13 Volver la punta roja a V | **A medias**: está en el chispazo de empuje (`empuje.ts:119`), pero no en la lección «Medir corriente» (`lab.ts:130`) |
| R2-N1 Interruptor abierto que quema | **Arreglado** (`reparar.ts:15,103`: en «?» entra cerrado y así se dibuja). Código revisado; el texto «Cerrado, el interruptor es como un cable» es correcto |
| R2-N3 Dibujos de «Lo que aprendiste» | **Arreglado**. CONFIRMADO en captura: + a la izquierda (placa larga), la cadena sale del +, el diodo y el LED van en directa, el circuito tiene retorno y en paralelo hay nudos |
| R2-N4 «suelta chispas» con 20 a 30 mA | **A medias**: el texto está arreglado, pero el dibujo sigue echando chispas en esa zona (`empuje.ts:198`, `freno.ts:122`) |
| R2-N5 «toda la pila» en un corte | **Arreglado** («casi toda», `lab.ts:174`; `linterna.ts:96`) |
| R2-N6 Fórmula sin ×1000 | **Arreglado** (`freno.ts:135`) |
| R2-N7 «todas reciben los 9 V» | **Arreglado** (`lab.ts:192`) |
| R2-N8 Test con «pieza quitada» | **Arreglado**: ahora dice «cable». Comprobé de nuevo las 12 claves y son correctas |
| R2-N9 Fusible «se funde si algo falla» | **Arreglado** («si hay un corto») |
| R2 Linterna: 47 y 68 Ω no queman | **Arreglado** (`ejercicios.ts:185`). CONFIRMADO con cálculo: (9 − 2)/47 = 149 mA y (12 − 2)/68 = 147 mA, ambos «quema». (9 − 2)/68 = 103 mA, también quema |
| R2 Empuje: la fuente marca 0 A | **Arreglado** (`empuje.ts:32` `salida`) |

Sobre las rondas anteriores: no encuentro ningún hallazgo equivocado. Un matiz al R1-6: un fusible real a 1,25 o 1,3 veces su valor tampoco se funde enseguida (IEC 60127 garantiza que aguanta 1 h a 1,5 veces). La regla «1,25 a 2 veces» es una regla práctica de elección, no lo que hace el fusible.

---

## 2. Errores nuevos, por gravedad

### N1. ALTA (bug que bloquea): en «Arma tu luz» ya no se puede quitar una pieza tocándola
- **Dónde:** `cliente/src/retos/armar.ts:142`.
- **Conducta:** la línea es `if (q.t === "s") { …; if (cumple(…)) toques++; } // solo cuenta si ya manda la luz else { partes.splice(k, 1); probado = false; }`. El `else` quedó dentro del comentario, así que tocar un cable, una resistencia o una luz no hace nada.
- **Por qué importa:**
  - Un cable mal puesto ya no se puede quitar. Por ejemplo, uno de + a − deja un corto permanente.
  - «Cambiar la luz quemada» solo retira las piezas quemadas.
  - Al llegar a 12 piezas, el juego pide «quita alguna», y no se puede.
  - El alumno no puede corregir su montaje, que es justo lo que enseña el reto.
- **Corrección:** sacar el comentario del medio: `if (q.t === "s") { …; if (cumple(…)) toques++; } else { partes.splice(k, 1); probado = false; } // el toque al interruptor solo cuenta si ya manda la luz`.
- **Estado:** CONFIRMADO en el navegador. En «Dos luces» puse un cable y lo toqué, también con Enter sobre `[data-p]`: sigue habiendo 1 pieza.

### N2. MEDIA: en la linterna, 470 Ω a 12 V da 21,3 mA y el juego lo acepta como «arreglada», pero la Ruta enseña que eso va «forzado»
- **Dónde:** `spike/src/engine/sorteoEjercicios.ts:63` (`r` de 470 o 680, con `v` de 9 o 12 sorteados por separado) y `ejercicios.ts:185` (correcto si `x:r === e.r`).
- **Cálculo:** (12 − 2)/470 = 21,3 mA, que cae en la zona «mucha» de `zonaLuz` (más de 20 mA). La lección «Cambiar la pila» (`lab.ts:148`) dice justo de ese caso: «Con 12 V va forzado: cambia la R… Prueba 680 Ω». La regla de empuje y de freno lo llama «demasiado», y el texto nuevo de empuje dice «la luz se calienta y se gasta».
- **Por qué está mal:** la misma luz, con la misma pila y la misma resistencia, es correcta en un reto e incorrecta en otro. Los otros tres casos están bien: 470 Ω a 9 V da 14,9 mA, 680 Ω a 9 V da 10,3 mA y 680 Ω a 12 V da 14,7 mA.
- **Corrección:** sortear el par (pila, R) como en `PARES`: 470 Ω con 9 V y 680 Ω con 12 V. O añadir 9 V a 680 Ω, pero nunca 470 Ω con 12 V.
- **Estado:** CONFIRMADO (calculado).

### N3. MEDIA: el amperímetro de la Ruta marca «13999,9 mA» al cerrar con él el hueco de un LED sin resistencia
- **Dónde:** `placa3.ts:575` (amperímetro) con `R_INTERNA = 0.5` (`circuit.ts`) y `mesaTextos.ts:142`.
- **Conducta:** en la lección «Pintar la R» (montaje `sinResistencia`), poner AMP entre las filas 0 y 1 da `{"amperios":13.99989}` y el texto «AMPERÍMETRO: 13999,9 mA. Le llega demasiado.».
- **Por qué está mal:** es el mismo error R1-3, solo que se arregló en el aviso de quemado y no en el aparato. Una pila de 9 V real no da 14 A (tiene de 1,5 a 2 Ω internos). Además, un multímetro real en la escala de 200 mA funde su fusible. Que se vea una cifra de 14 A en pantalla resta credibilidad ante un docente.
- **Corrección:** en `amperimetro`, si el resultado pasa de 0,2 A, dar el aviso «¡Pasa demasiada! Se funde el fusible del multímetro (escala 200 mA)». O subir `R_INTERNA` a unos 1,5 Ω y dar al LED unos 15 Ω de resistencia propia.
- **Estado:** CONFIRMADO (ejecutado).

### N4. MEDIA (hoy no se juega): en el nivel 3 «fusible3» (vidrio y cuchilla), la «falla» es solo 1,3 veces el consumo, y la regla contradice la de 1,25 a 2 veces
- **Dónde:** `spike/src/engine/generador.ts:227` (consumo = 0,9 × el valor del fusible correcto), `pods.ts:93` (falla = 1,3 × consumo; la carga se quema a 1,15 × consumo) y `vista.ts:139` (rótulo «Normal X A · Falla 1,3X A»).
- **Conducta (ejecutada):** el único correcto es el fusible que vale 1,11 veces el consumo. Todos los mayores salen «se quema».
  - Consumo de 9 A (falla 11,7 A): correctos 10 A (6,3x32 o cuchilla roja). Los de 15 y 20 A salen «se quema», aunque la regla de 1,25 a 2 veces da de 11,3 a 18 A.
  - Consumo de 4,5 A: correcto el de 5 A. La cuchilla de 7,5 A, que cae dentro de la regla (5,6 a 9 A), «quema la carga».
- **Por qué está mal:**
  1. Contradice la regla de 1,25 a 2 veces que enseñan empuje (`empuje.ts:41`) y las preguntas P3 del pre y el postest.
  2. Físicamente, ningún fusible real corta al 117 % de su valor: IEC 60127-2 exige que un 5x20 aguante al menos 1 h a 1,5 veces, e ISO 8820 exige 100 h a 1,1 veces para la cuchilla. Un fusible protege contra un corto, no contra un 30 % de más.
  3. Una carga no «se quema» por recibir un 15 % más.
- **Corrección:** una falla que sea un corto (10 veces el consumo o más), un consumo impreso de unas 0,7 veces el valor (el valor queda en 1,43 veces) y que el más grueso sea «demasiado» («protege tarde»), no «se quema».
- **Estado:** CONFIRMADO (ejecutado). **No se alcanza hoy:** la práctica, «jugar solo» y el servidor crean el árbitro con `ejercicios: true` (`practica.ts:18`, `contraBot.ts:97`, `serve.ts:74`). La práctica de nivel 3 da empuje, freno, linterna y armar. Si se reactiva, hay que arreglarlo antes.

### N5. BAJA-MEDIA: en «Reto: protegerlo», con el DIODO al revés la pista culpa al LED
- **Dónde:** `cliente/src/pistaPlaca.ts:92-93`.
- **Conducta:** `rama([R470, D, LED], 0, [D])` da «mal», y la pista, tanto la primera como la que sale tras dos fallos (`lab.ts:232`), es «El LED no recibe energía: puede estar al revés. Tócalo y pulsa Girar.». Si el alumno obedece, quedan los dos al revés.
- **Por qué está mal:** el diodo invertido bloquea toda la serie. Es justo el concepto de la lección («deja pasar en un solo sentido»).
- **Corrección:** si hay un diodo y no pasa corriente, decir «Mira la franja del diodo y la pata larga del LED: los dos van con su lado − hacia la barra azul».
- **Estado:** CONFIRMADO (ejecutado).

### N6. BAJA: «energía» por «corriente» en las pistas de la Ruta
- **Dónde:** `pistaPlaca.ts:93, 94, 102, 121, 122, 127`. La más clara es la `:121`: «La energía sale del + (rojo), pasa por la pieza y vuelve al − (azul).» Es la misma frase que se corrigió en `porque.ts:64`.
- **Corrección:** «La corriente sale del +…», «no recibe corriente», «le llega demasiada corriente». En la `:102`, «El interruptor y el fusible no frenan la corriente».
- **Estado:** CONFIRMADO (lectura). La Ruta usa `pistaPlaca` (`lab.ts:231,245`).

### N7. BAJA: con continuidad u ohmios entre las barras + y −, el aviso pide quitar un cable que no existe
- **Dónde:** `placa3.ts:583-584`.
- **Conducta:** en la lección 1 (placa vacía), con las puntas en `+0~-0`, sale «Apaga primero: quita el cable de la barra +. Luego mide continuidad.». No hay ningún cable: la pila está fija en las barras.
- **Corrección:** si las dos puntas son las barras, decir «Ahí está la pila: la continuidad y los ohmios no se miden sobre una pila».
- **Estado:** CONFIRMADO (ejecutado).

### N8. BAJA: el fusible de 8 mA recibe el texto de «muy justo»
- **Dónde:** `empuje.ts:203` junto con `ejercicios.ts:151` (todo lo que es menor que 1,25 veces es «poco»).
- **Conducta:** con 9 V y 470 Ω (14,9 mA), el de 8 mA dice «Muy justo: se fundiría con cualquier subida». Pero 8 < 14,9: es menor que el consumo. Además, `fx.salta` dibuja el chispazo como si se hubiera fundido.
- **Corrección:** si `n < i`, «Es menor que el consumo: se funde». Si `i ≤ n < 1,25·i`, el texto actual, sin chispazo.
- **Estado:** CONFIRMADO (calculado).

### N9. BAJA: «solo aguanta unos 5 V al revés» junto a un LED que pasó 9 V al revés sin daño
- **Dónde:** `lab.ts:98`.
- **Por qué:** dicho así, el alumno entiende que su LED acaba de sufrir de más, y luego funciona perfecto. Lo exacto es que la hoja de datos solo garantiza 5 V. En la práctica, un LED rojo con 470 Ω en serie casi siempre aguanta 9 V. La linterna (`al_reves` con 9 o 12 V) y reparar siguen igual.
- **Corrección:** «…no enciende. Su hoja de datos solo garantiza 5 V al revés: no lo dejes así.».
- **Estado:** opinión, apoyada en hojas de datos típicas.

### N10. BAJA: «En el pulsador, usa dos patas opuestas»
- **Dónde:** `lab.ts:175`.
- **Por qué:** en el pulsador táctil de 4 patas, las que quedan enfrentadas a lo largo del cuerpo suelen estar unidas por dentro, así que «opuestas» puede dar un pulsador siempre cerrado. Lo seguro es usar dos patas en diagonal.
- **Corrección:** «En el pulsador, usa dos patas en diagonal».
- **Estado:** opinión, apoyada en hojas de datos de pulsadores de 6x6 mm.

### N11. BAJA (hoy no se ve): el hilo del fusible de 10 A se dibuja más fino que el de 5 A
- **Dónde:** `arte.ts:197` (`GRUESOR`: 5 A da 5 px; 10 A da 3 px; 15 A da 5 px; 20 A da 7 px).
- **Por qué:** el propio comentario dice «más amperios, hilo más grueso». Comparando un 5x20 de 5 A con un 6,3x32 de 10 A, el de 10 A parece más fino.
- **Corrección:** que el grosor crezca con los amperios en todos los tamaños.
- **Estado:** código. Solo aplica a fusible3, que hoy no se juega.

---

## 3. Simplificaciones aceptables (no son errores)
- `lab.ts:164`, «La continuidad pita en un cable, no en una resistencia ni en un LED». Es cierto para las resistencias de la Ruta (100 Ω o más). Una de 10 Ω sí pitaría. Si se quiere precisar: «…ni en una resistencia de cientos de ohmios».
- `pistaPlaca.ts:102`, «El interruptor y el fusible no usan energía». Disipan una cantidad despreciable.
- El LED ideal con 2 V fijos, el modelo de 10 a 20 mA, quemarse con más de 30 mA y la regla del fusible de 1,25 a 2 veces (con el matiz de la sección 1).

## 4. Verificado y correcto en esta ronda
- **Continuidad nueva:** misma fila de la placa vacía, pita. Cruzar el canal, no pita. Barra − de punta a punta, pita. Sobre 470 Ω apagado, no pita (y Ω da 470). Sobre el LED apagado, no pita (y Ω da OL). Con el circuito encendido, avisa. En «Buscar la falla», de la pata de abajo del LED a la barra −, no pita. Todo es coherente con un multímetro real.
- **Tarjetas «Lo que aprendiste»** (capturas de reto y paralelo): el símbolo de la pila es correcto (placa larga = +); el diodo y el LED van en directa; las flechas de luz del LED salen hacia afuera; el lazo está cerrado y el paralelo tiene sus dos nudos.
- **Test (12 claves):**
  - Pre: 9/1000 = 9 mA. Con 4,5 V y LED al revés, no enciende. 0,4 A pide un fusible de 0,5 A. Cable: «Pasa». (3,7 − 2)/100 = 17 mA. 9 × 440/660 = 6 V.
  - Post: 4,5/100 = 45 mA. Con 3,7 V al revés, no enciende. Fusible de 2 A. «No pasa» = cortado. (4,5 − 2)/220 = 11,4 mA. 15 × 200/300 = 10 V.
- **Ruta:**
  - Con 100 Ω pasan 70 mA y se quema; con 2200 Ω, 3,2 mA; marrón-negro-marrón = 100 y rojo-rojo-rojo = 2200.
  - Con 12 V, la R tiene 10 V; (12 − 2)/0,015 = 667, de ahí 680 Ω (azul-gris-marrón). Con 6 V y 330 Ω, 12,1 mA.
  - Serie: (9 − 4)/330 = 15,2 mA. Reto con diodo: (9 − 0,7 − 2)/470 = 13,4 mA. La franja del 1N4007 marca el cátodo.
- **Retos:**
  - Empuje nivel 2: todos los pares tienen un fusible de 1,25 a 2 veces. Con 9 V, 470/560/680 Ω dan 25, 16 o 25, y 16 mA. Con 12 V, 560/680/820 Ω dan 25 o 32, 25 y 16 mA.
  - Empuje nivel 1: los rangos se alcanzan con pasos de 0,5 V. Ejemplo: 220 Ω, de 16 a 19 mA, con 6 V da 18,2 mA.
  - Reparar nivel 1 con 15 V: hacen falta de 650 a 1300 Ω.
  - Armar: los valores de `OFRECE` dan 14,9, 10,3 y 12,5 mA, y los planos 12,7, 10,1 y 10,6 mA.
- **Fusibles de nivel 3 (`colores.ts:43-46`, `arte.ts:212`):**
  - Los colores de la cuchilla siguen ISO 8820 / ATO: 5 beige, 7,5 marrón, 10 rojo, 15 azul claro, 20 amarillo, 25 natural/blanco y 30 verde.
  - La banda de la tapa (F rojo, T azul) coincide con el código de colores de IEC 60127.
  - El hilo recto (F) y el resorte (T) son representativos.
- **Intro y pantalla de carga:** la intro solo tiene la frase «Soy Chispa…». Los 5 `CONSEJOS` (`vista.ts:191`) son correctos.

## 5. Qué no revisé
- `inicio.ts`, `carrera.ts`, `recompensas.ts`, `podio.ts` y `chispa.ts`, salvo los textos encontrados con grep. Tampoco `dibujo.ts` más allá de las chispas.
- Las familias antiguas (cadena, diagnóstico, divisor, combinar), su `medir.ts` y la placa3 de nivel 3 en partida: con `ejercicios: true` no se juegan.
- No jugué en el navegador linterna, freno ni empuje de punta a punta: sus cifras están calculadas. No reproduje N5, N7 ni N3 en pantalla, solo en el motor.
- No ejecuté la suite de pruebas.
