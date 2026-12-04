# Auditoría de conocimiento de electrónica básica (4-dic)

Revisor: profesor de electrónica básica (agente). Alcance: textos y física de la Ruta Protoboard (`cliente/src/lab.ts`), de las partidas actuales (`cliente/src/retos/*.ts` + `spike/src/engine/ejercicios.ts`, que es lo que usa el árbitro con `ejercicios: true`), del motor (`circuit.ts`, `placa3.ts`, `medir.ts`, `proto.ts`), de `porque.ts`, `mesaTextos.ts`, `colores.ts`, `ui.ts`, `taller.ts` y del test (`testAprendizaje.ts`).

Método: cálculo a mano de todas las cifras y un script (`npx tsx`, en el scratchpad, sin tocar el proyecto) que llama al motor real: `solve`, `medirPlaca3`, `evaluarEjercicio`. «CONFIRMADO» = lo ejecuté o lo calculé. «Opinión» = criterio docente.

---

## A. Errores reales

### 1. ALTA: la CONTINUIDAD «pita» a través de una resistencia de 470 Ω y de un LED en directa
- **Dónde:** `spike/src/engine/placa3.ts:543` (`PROBADOR_V = 3, PROBADOR_OHMS = 1000, PASA_A = 1e-6`) y `:601-604`. Lo mismo en `spike/src/engine/medir.ts:40`.
- **Conducta:** el modo continuidad da «pasa» si circula más de 1 µA con 3 V y 1 kΩ. Eso equivale a cualquier resistencia de menos de unos 3 MΩ. Y como 3 V > 2 V, un LED en directa también «pasa». Resultado ejecutado: `cont R 470: {"pasa":true}` y `cont LED directo: {"pasa":true}`. El texto de la lectura es «CONTINUIDAD: PITA, hay camino.» (`cliente/src/mesaTextos.ts:55`).
- **Por qué está mal:** un multímetro real solo pita por debajo de unos 30 a 70 Ω, según el modelo. Una de 470 Ω no pita. Un LED tampoco pita en continuidad: en ese modo no pasa de su umbral. Lo encendería, débil, el modo diodo. El alumno aprende que «pita = la pieza está sana», también para resistencias. Con un aparato real, una resistencia buena «no pita» y la creerá rota. El pre y post test (P4) refuerza esa misma idea.
- **Corrección:** que pite solo si la resistencia equivalente entre las puntas es < 50 Ω (p. ej. `i > 3/(1000+50)`, o calcular R y comparar). Que el LED y el diodo no pasen en continuidad. Para resistencias, enviar al alumno a Ω.
- **Estado:** CONFIRMADO (ejecutado).

### 2. ALTA: la continuidad se puede medir con la pila conectada, sin aviso (contradice la lección)
- **Dónde:** `spike/src/engine/placa3.ts:601-604`. Quita la batería en silencio (`n.parts.slice(1)`). Compárese con el óhmetro (`:581-582`), que sí exige «Apaga primero».
- **Conducta:** en la lección «Buscar la falla» (`cliente/src/lab.ts:154`) el alumno mide continuidad con el cable + puesto y obtiene una lectura válida. Pero el texto «real» de esa lección (`lab.ts:162`) dice «Quita la pila antes de medir continuidad».
- **Por qué está mal:** el juego enseña con la práctica lo contrario de lo que dice el texto. En un circuito real con tensión, la continuidad da lecturas falsas y puede forzar el aparato.
- **Corrección:** aplicar en continuidad el mismo aviso que en Ω («Apaga primero: quita el cable de la barra +»). Añadir a la lección un paso de quitar el cable +, como ya hace la de ohmios (`lab.ts:133`).
- **Estado:** CONFIRMADO (lectura del código y de la tarea de la lección).

### 3. MEDIA: un LED sin resistencia a 9 V da «¡Puff! Pasan 14 A»
- **Dónde:** `spike/src/engine/circuit.ts:11` (`R_INTERNA = 0.5`) y `:22`/`:70` (el LED encendido es una fuente ideal con 1 µΩ). El texto sale de `cliente/src/porque.ts:103` mediante `tablero3.ts:227`.
- **Cálculo:** (9 − 2) V / 0,5 Ω = 14 A. Ejecutado: `solve` devuelve `amps: 13.99997`.
- **Por qué está mal:** una pila de 9 V alcalina tiene de 1,5 a 2 Ω internos y no entrega 14 A. Un LED de 5 mm tiene de 10 a 25 Ω de resistencia propia por encima de su Vf. Lo real es del orden de 0,2 a 0,5 A durante un instante. Una cifra de 14 A es irreal y le resta credibilidad al simulador ante un profesor. El veredicto («se quema») sí es correcto.
- **Corrección:** subir `R_INTERNA` a 1,5 a 2 Ω y dar al LED una resistencia serie de unos 15 Ω (cambia muy poco las cifras con R de 100 Ω o más). Si no se quiere tocar el motor, mostrar «más de 100 mA» cuando pase de 0,1 A.
- **Estado:** CONFIRMADO (ejecutado).

### 4. MEDIA: «Dos luces» (armar nivel 2) acepta UNA resistencia compartida por dos LED en paralelo
- **Dónde:** `spike/src/engine/ejercicios.ts:71-72` (el propio comentario `shortcut:` lo reconoce) y `:107` (`cumple` evalúa cada luz sola).
- **Conducta:** la jugada `r,+,0,470; l,0,1; l,0,2; w,1,-; w,2,-` sale «correcto» (ejecutado).
- **Por qué está mal:** con 470 Ω compartida pasan (9 − 2)/470 = 14,9 mA en total, unos 7,4 mA por LED (por debajo de los 10 mA que el juego pide). Además, dos LED en paralelo con una sola resistencia reparten mal la corriente: uno acapara. La propia Ruta enseña lo contrario: «Cada LED con su propia resistencia» (`cliente/src/lab.ts:190`).
- **Corrección:** en el nivel 2, exigir que el camino de cada luz tenga su propia resistencia, sin compartir nodo antes del LED. O calcular la corriente repartida y juzgar cada LED con ella.
- **Estado:** CONFIRMADO (ejecutado).

### 5. MEDIA: «armar» acepta de 5 a 30 mA como «encendida», pero el resto del juego enseña de 10 a 20
- **Dónde:** `spike/src/engine/ejercicios.ts:89` (`i > 30 ? "quema" : i < 5 ? "debil" : "encendida"`).
- **Conducta:** con 330 Ω a 9 V pasan 21,2 mA, y `armar` nivel 0 lo da por «correcto» (ejecutado). En la Ruta, en `ledLabel` (`circuit.ts:50-56`) y en `zonaLuz` (`ejercicios.ts:31`), 21 mA es «demasiado».
- **Por qué está mal:** es el mismo LED con dos criterios distintos. El alumno recibe un mensaje contradictorio. Hoy casi no se nota porque los cajones `OFRECE` (`sorteoEjercicios.ts:22`) apenas traen valores en esas franjas. Sí pasa en el nivel 3, que ofrece 330 Ω.
- **Corrección:** usar `zonaLuz` (10 a 20 mA) también en `evalua`.
- **Estado:** CONFIRMADO (ejecutado).

### 6. MEDIA: un fusible de 16 mA con 14,9 mA de consumo «se fundió enseguida»
- **Dónde:** `spike/src/engine/ejercicios.ts:143` (cualquier `n < 1,25·i` es «poco») y el texto de `cliente/src/retos/empuje.ts:200`.
- **Cálculo (ejecutado):** 9 V y 470 Ω dan 14,9 mA, y el fusible de 16 mA sale «poco». Pasa lo mismo con 12 V y 680 Ω (14,7 mA, fusible de 16).
- **Por qué está mal:** 14,9 mA en un fusible de 16 mA (93 % de su valor) no lo funde de inmediato. Sí queda sin margen: con un pico o con el tiempo acabará fundiéndose. «Se fundió enseguida» solo es cierto si el fusible es menor que el consumo (el de 8 mA).
- **Corrección:** con `n < i`, «Se fundió: es menor que el consumo». Con `i ≤ n < 1,25·i`, «Aguanta, pero sin margen: se fundiría con cualquier pico. Usa uno de 1,25 veces o más».
- **Estado:** CONFIRMADO (ejecutado).

### 7. MEDIA: la pregunta 3 del postest usa un motor sin mencionar la corriente de arranque
- **Dónde:** `cliente/src/testAprendizaje.ts:32`. «Un motor consume normalmente 1,5 A y, si falla, pasa 4 A», con respuesta 2 A.
- **Por qué está mal:** la clave (2 A) cumple la regla de 1,25 veces. Pero un motor arranca con varias veces su corriente nominal, y un fusible rápido de 2 A puede fundirse al arrancar. El propio juego enseña eso en otro sitio: «al ser lento (T), también el arranque del motor» (`cliente/src/porque.ts:58`). Un alumno que aprendió bien podría dudar o elegir 5 A.
- **Corrección:** cambiar «motor» por «calefactor» o «lámpara», o escribir «un fusible lento (T) de…». La pregunta del pretest (aparato de 0,4 A) está bien.
- **Estado:** calculado. Es una ambigüedad pedagógica, no una clave mal marcada.

### 8. BAJA: un LED «se quema» con más de 30 mA durante 0,7 a 1,2 s
- **Dónde:** `circuit.ts:50-56`, `porque.ts:103` («Se quema sobre 30 mA»), `retos/freno.ts:100` (1,2 s), `retos/empuje.ts:192` (0,7 s).
- **Por qué:** 30 mA es el máximo absoluto continuo de un LED típico de 5 mm. Entre 30 y unos 60 mA el LED no estalla en un segundo: se calienta y pierde vida. El «puff» inmediato es razonable a partir de unos 100 mA. Es aceptable para un juego, pero conviene matizarlo.
- **Corrección:** decir «Sobre 30 mA se daña» y reservar el «puff» para corrientes muy altas, o alargar el tiempo de calor según la corriente.
- **Estado:** opinión, apoyada en hojas de datos típicas.

### 9. BAJA: «energía» usada como si fuera corriente
- **Dónde:** `cliente/src/porque.ts:60` («deja pasar la energía en un sentido»), `:61` («la energía vuelve a circular»), `:64` («La energía sale del +, pasa por las piezas y vuelve al -») y `cliente/src/pistaPlaca.ts:93` («El LED no recibe energía»).
- **Por qué:** es un error conceptual clásico. Lo que circula y vuelve al − es la carga (la corriente). La energía se entrega a las piezas y no vuelve.
- **Corrección:** decir «corriente» (o «cargas», que es el término de los retos).
- **Estado:** opinión docente.

### 10. BAJA: «El multímetro mide el empuje (V) y las cargas (mA)»
- **Dónde:** `cliente/src/taller.ts:31`.
- **Por qué:** los mA miden cargas por segundo (corriente), no cargas. `freno.ts:64` lo dice bien («cargas por segundo»).
- **Corrección:** «…y las cargas por segundo (mA)».
- **Estado:** opinión.

### 11. BAJA: el LED al revés con 9 a 15 V
- **Dónde:** `lab.ts:96` («se queda con los 9 V y no enciende») y las fallas de LED girado en linterna y reparar (9 a 12 V).
- **Por qué:** la hoja de datos de un LED típico garantiza solo 5 V en inversa. En la práctica suele aguantar más, y con 470 Ω en serie no se destruye, así que no es dañino. Pero el texto da a entender que un LED al revés aguanta cualquier tensión.
- **Corrección:** añadir al texto «real»: «Al revés aguanta poco (unos 5 V según su hoja de datos): no lo dejes así».
- **Estado:** opinión.

### 12. BAJA: «Las barras + y - recorren todo el borde»
- **Dónde:** `lab.ts:87`.
- **Por qué:** en muchas protoboards grandes las barras están cortadas a la mitad. Es un fallo típico del primer montaje.
- **Corrección:** añadir al texto «real»: «En algunas placas la barra se corta a la mitad: compruébalo con continuidad».
- **Estado:** opinión.

### 13. BAJA: falta un consejo de seguridad al medir corriente
- **Dónde:** `lab.ts:128`.
- **Por qué:** dice bien «Punta roja en mA… Nunca midas corriente sobre la pila». Pero falta el consejo clásico: después de medir, devolver la punta roja a V. Si no, la siguiente medida de voltaje hace un corto y funde el fusible del aparato.
- **Corrección:** añadir «Al terminar, vuelve la punta roja a la entrada V».
- **Estado:** opinión.

---

## B. Bugs encontrados (no de conocimiento)
- `cliente/src/colores.ts:23-26` `bandas()`: con menos de 10 Ω, `COLORES[-1]` da undefined y el código se rompe. Hoy no ocurre, porque los valores son de 10 Ω o más.
- `ejercicios.ts:88` `evalua` usa siempre 9 V (`mA(9, …)`). Coincide con «PILA 9 V» de armar, pero si algún día cambia la pila el juez no la sigue.

---

## C. Verificado y correcto (simplificaciones aceptables)
- **Test (`testAprendizaje.ts`):** las 12 claves son correctas.
  - Pre: 9 V/1 kΩ = 9 mA (B). 0,4 A da un fusible de 0,5 A (B). (3,7 − 2)/100 = 17 mA (C; 220 Ω da 7,7). Divisor 9·440/660 = 6 V (D).
  - Post: 4,5/100 = 45 mA (C). Motor: 2 A (D, ver hallazgo 7). (4,5 − 2)/220 = 11,4 mA (B; 100 Ω da 25). 15·200/300 = 10 V (B).
  - Los LED invertidos a 4,5 y 3,7 V no se dañan: la respuesta «no enciende ni se quema» es correcta.
- **Ruta (`lab.ts`):**
  - (9 − 2)/0,015 = 467, unos 470 Ω, y con ellos pasan 14,9 mA. Con 100 Ω pasan 70 mA y se quema. Con 2200 Ω, 3,2 mA.
  - Con 12 V y 470 Ω, 21,3 mA («forzado»). Con 680 Ω, 14,7 mA. Con 4,5 V y 470 Ω, 5,3 mA. Con 6 V y 330 Ω, 12,1 mA.
  - Serie: 2 LED + 330 Ω dan (9 − 4)/330 = 15,2 mA. Paralelo: rojo 14,9 mA y verde (9 − 2,2)/470 = 14,5 mA.
  - Reto con diodo: (9 − 0,7 − 2)/470 = 13,4 mA. Ohmios: 470 + 1000 = 1470 Ω, que cabe en la escala de 2k.
  - Colores: marrón-negro-marrón, rojo-rojo-rojo, amarillo-violeta-marrón, azul-gris-marrón y naranja-naranja-marrón son correctos.
  - Interruptor abierto: lee unos 9 V. 1N4007 con franja de cátodo: correcto.
- **Partidas:** `PARES_PILA` (150/4,5; 330/6; 470/9) y `PARES_PINTAR` (4,5/180; 6/270; 9/470) dejan el LED entre 11 y 17 mA. Empuje nivel 0: 10 V y 470 Ω dan 17 mA. Reparar nivel 0: 4,5 V con 150, 180 o 220 Ω da 16,7, 13,9 o 11,4 mA. Linterna: toda la tensión cae en la pieza abierta, correcto. Capacitor en serie: destello y luego bloqueo en continua, correcto.
- **Amperímetro:** se trata como un cable. En paralelo con la R avisa «puenteas una pieza y el LED se quema», y sobre la pila «se funde su fusible». Ambos correctos.
- **Óhmetro:** exige el circuito apagado y da OL en el LED, correcto.
- **Tablas:** la de colores (`ui.ts:40-44`) da multiplicadores y tolerancias según IEC 60062. Los fusibles de cuchilla (`colores.ts:43-46`) siguen el estándar ATO. Las Vf por color (`circuit.ts:14`: rojo 2, amarillo 2,1, verde 2,2, azul 3,1, blanco 3,2) son razonables; el verde puro InGaN ronda 3 V.
- **Simplificaciones aceptables:** «Banda 3: ceros» (no vale para oro y plata), LED ideal con Vf fija, la convención de que «el LED apagado no se come 2 V» y la regla de fusible de 1,25 a 2 veces.

## D. Qué no revisé
- No usé el navegador ni las capturas: verifiqué con el motor ejecutado.
- No revisé `arte.ts`, intro, inicio, carrera, recompensas, `pistaPlaca.ts` completo (solo grep), las familias antiguas de `vista.ts`, `pods.ts` ni `generador.ts` (que no usa la partida actual), los documentos en `documentacion-comite/` ni `prototipo-v2/`.
