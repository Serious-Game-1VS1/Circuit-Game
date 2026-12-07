# Propuesta: una mecánica de verdad nueva y un modo trivia

> Respuesta al feedback del tutor del 11-nov-2026. Documento de diseño: nada de esto está implementado. Fecha: 11-nov-2026.
>
> **Actualización (11-nov, tarde):** la recomendación de la Opción A (Diagnóstico) se mantiene y se detalla en `PROPUESTA-MECANICAS-V2.md`, que además rediseña la mecánica de resistencia (con variación real), la de fusibles (el jugador ve o mide la corriente), las pestañas de zona y los dibujos de las piezas. Prototipo jugable: `prototipos/mecanicas-v2.html`. La trivia (sección 3) no cambia.

---

## 1. Diagnóstico: cuántas mecánicas hay de verdad

1. **Montar una pieza:** arrastrar una pieza de la gaveta al hueco rojo y pulsar CHECK. Es lo mismo en Resistencia LED, 2 LED, Fusible, Fusible por tamaño, Combinar, Divisor, Protegido, Colores y Pieza muerta; solo cambian los datos (Ω, A, colores).
2. **Cablear una placa:** colocar piezas y unirlas con cables en la protoboard (Luces, Interruptor, Placa EXP.).
3. El **multímetro** es solo una herramienta: nunca es el objetivo. Incluso en Pieza muerta, medir sirve para luego arrastrar un repuesto.
4. Las **Puertas** de Práctica ya son una trivia embrionaria: 1 pregunta generada entre pods, 3 opciones, saltable, solo en Práctica FÁCIL/NORMAL y con la respuesta en el navegador (`puerta.ts`).
5. Por eso el tutor ve 2: el verbo del jugador (arrastrar o cablear), la pantalla y la forma de ganar (CHECK sobre una pieza) son siempre los mismos; las 13 «familias» son variantes de contenido, no de juego.
6. Conclusión: hace falta un verbo distinto («medir para encontrar», «ajustar», «predecir», «responder»), no otra familia de arrastre.

---

## 2. Mecánica nueva: 3 opciones

Reglas del duelo que se reutilizan en las tres: enfriamiento por fallo (2, 4 y 8 s), medir cuesta tiempo (3 s, 3,75 s, 4,5 s en competitivo), sabotajes (humo, enfriamiento largo, sin pista) y el árbitro decide siempre.

### Opción A. «Diagnóstico» (la que sugirió el tutor)

- **Qué hace el jugador:** **medir y señalar**. No se arma nada. Llega un circuito ya montado de 5 o 6 piezas en serie (batería, interruptor, resistencias, LED, cable, fusible) que no funciona. El jugador mide con el multímetro (TENSIÓN entre puntos o en cada pieza; CONTINUIDAD con la pieza quitada) y toca la pieza averiada para **marcarla**.
- **Tipos de avería** (cada una con su «huella» en el multímetro):
  - Pieza abierta (cortada por dentro): **toda** la batería cae en ella; en las demás, 0 V.
  - LED al revés: misma huella que abierta; se distingue mirando la marca del LED o con continuidad.
  - Pieza en corto: 0 V en ella y el LED brilla demasiado o se quema.
  - Resistencia de valor equivocado (nivel 2): cae «parte» pero no lo esperado; se compara con el código de colores.
- **Cómo se gana / falla:** marcar la pieza correcta repara la zona. Marcar una sana es un fallo (enfriamiento 2/4/8 s) y suma «pieza sana cambiada» al podio. Presupuesto de mediciones: en Práctica y Jugar solo, 4 medidas por circuito (al gastar las 4, «Chispa» sugiere dónde medir y el pod no cuenta como limpio); en el duelo el presupuesto es el **tiempo** (cada medida cuesta más que la anterior).
- **Contra el azar:** con 6 piezas, adivinar cuesta hasta 5 fallos (2+4+8+8+8 = 30 s de espera); medir con cabeza (partir el circuito por la mitad) encuentra la falla en 3 medidas (3 + 3,75 + 4,5 = 11,25 s). Medir siempre conviene más que adivinar.
- **Qué enseña:** la ley de tensiones en serie sin fórmulas (en un circuito abierto, la tensión «aparece» entera en el corte), uso real del multímetro, continuidad, polaridad del LED y procedimiento de diagnóstico: el trabajo real de un técnico.
- **En el duelo:** es una zona más del pod (p. ej. la Turbina). Ambos reciben circuitos equivalentes (mismo número de piezas y tipo de avería, distinta posición). El sabotaje «sin pista» oculta la aguja del multímetro y deja solo el número; «humo» tapa el circuito 6 s.

```
+----------------------------------+
| Pod 3/5   02:41   Rival: 2/5     |
| [Radar][Cabina][TURBINA][Reactor]|
|                                  |
|   (+)9V --[SW]--[R 220]--+       |
|                          |       |
|   (-)----[FUS 1A]--[LED]-+       |
|                                  |
|   El LED no enciende. Encuentra  |
|   la pieza averiada.             |
|                                  |
|  MULTIMETRO  [TENSION][CONTIN.]  |
|   R 220: 0,0 V   LED: 9,0 V      |
|   Medidas: ##.. (2 de 4)         |
|                                  |
|  [ MARCAR PIEZA ]   (toca una)   |
+----------------------------------+
```

- **Coste:** cliente 3 a 4 días (pantalla del circuito fijo, modo «marcar», contador de medidas, tutorial de 1 min); árbitro/motor 2 a 3 días (generador de averías con las familias `abierto` e `invertido` que ya existen en el motor y no se sortean; validar que cada avería tenga una sola respuesta; contar medidas por zona, que ya se cuentan para el coste); bot 1 día (que mida antes de marcar, como ya hace en Pieza muerta).
- **Protocolo:** cabe en la versión 2 de forma aditiva, igual que se añadieron `fusible3` y `placa3`: nueva familia `diagnostico`; las piezas viajan en `ZonaView.cadena` (ya existe); se mide con `MedirMsg` y puntos `t1..tn` (ya existe en Pieza muerta); se marca con `TestMsg.pieza = "marcar:3"`. **No necesita PROTOCOL_VERSION 3**; sí hay que publicar cliente y árbitro juntos (un cliente viejo no sabría dibujar la familia nueva).
- **Riesgo:** bajo-medio. El motor ya calcula las tensiones; lo nuevo es la pantalla y el generador.
- **¿Primero solo en Práctica y Jugar solo?** Sí. Ambos corren el código del árbitro en el navegador, así que se prueba entero sin tocar la VM de Azure.

### Opción B. «Calibrar» (perilla / potenciómetro)

- **Qué hace el jugador:** **girar una perilla** (potenciómetro de 0 a 1 kΩ, pasos de 10 Ω) hasta que el LED quede en su punto o la salida del divisor quede entre 4 y 5 V. No hay gaveta ni piezas.
- **Cómo se gana / falla:** CHECK dentro de la ventana = correcto; fuera, «poco», «demasiado» o «se quema» con su enfriamiento. Puede medir tensión mientras gira (con el coste habitual).
- **Qué enseña:** la relación continua entre resistencia, corriente y tensión; qué es un potenciómetro y que es un divisor ajustable.
- **En el duelo:** zona Reactor o Radar; ventanas iguales para los dos con otra batería. Sabotaje «humo» tapa la perilla.

```
+----------------------------------+
|  Ajusta el LED: ni apagado ni    |
|  quemado.         Bateria 9 V    |
|                                  |
|      (+)--[ POT ]--[LED]--(-)    |
|                                  |
|           .-'''-.                |
|          /   |   \   470 ohm     |
|          \       /               |
|           '-...-'                |
|      [ - ]  ======o====  [ + ]   |
|                                  |
|  [MEDIR TENSION]       [CHECK]   |
+----------------------------------+
```

- **Coste:** cliente 2 a 3 días (control de perilla accesible: arrastre + botones − / +); árbitro 1 día (el motor ya evalúa ohmios arbitrarios; validar que la ventana tenga margen con la batería ±5 %); protocolo aditivo (`TestMsg.pieza = "pot:470"`), sin versión 3.
- **Riesgo:** pedagógico. Para un tutor puede seguir pareciendo «elegir una resistencia», solo que con perilla. Es la más barata.
- **¿Primero en Práctica y Jugar solo?** Sí.

### Opción C. «Pronóstico» (predecir antes de medir)

- **Qué hace el jugador:** **predecir**. El circuito está montado y una punta del multímetro está puesta en un punto marcado. Antes de ver la lectura, el jugador elige qué marcará: «Nada», «Parte» o «Toda» la batería (nivel 2: uno de 4 valores en voltios). Luego el multímetro lo confirma.
- **Cómo se gana / falla:** 3 aciertos seguidos en el mismo circuito (3 puntos distintos) reparan la zona; un fallo muestra la lectura real con una línea de explicación, aplica enfriamiento y cambia el punto.
- **Qué enseña:** razonar el circuito antes de tocarlo (serie, paralelo, divisor, circuito abierto); justo lo que el multímetro del juego enseña hoy, pero como objetivo.
- **En el duelo:** zona corta (unos 20 s). Con 3 opciones el azar acierta 1 de 3; pedir 3 aciertos seguidos lo baja a 1 de 27.

```
+----------------------------------+
|   (+)9V --[R1 470]--o--[R2 470]--|
|                     ^            |
|              punta roja aqui     |
|                                  |
|   Que marcara el multimetro      |
|   entre o y (-)?                 |
|                                  |
|   [ NADA ]  [ PARTE ]  [ TODA ]  |
|                                  |
|   Aciertos: * * .                |
+----------------------------------+
```

- **Coste:** cliente 2 días; árbitro 1 a 2 días (el tramo ya lo calcula `medir.ts`); protocolo aditivo (`TestMsg.pieza = "pred:parte"`), sin versión 3.
- **Riesgo:** se parece mucho a la trivia; el comité podría verlo como «preguntas con dibujo».
- **¿Primero en Práctica y Jugar solo?** Sí.

### Comparación

| | A. Diagnóstico | B. Calibrar | C. Pronóstico |
|---|---|---|---|
| Verbo nuevo | Medir y señalar | Girar | Predecir |
| ¿Distinta de verdad del arrastre? | Sí, clara | Dudosa | Sí, pero roza la trivia |
| Esfuerzo total | 6 a 8 días | 3 a 4 días | 3 a 4 días |
| PROTOCOL_VERSION 3 | No | No | No |
| Riesgo | Bajo-medio | Pedagógico | De solaparse con la trivia |
| Encaja con lo que pidió el tutor | Sí (sus palabras: «solo medir el circuito») | Parcial | Parcial |

---

## 3. Trivia: dos formas de integrarla

### (a) «Pod de pregunta» dentro del duelo

- **Flujo:** una zona del pod (la «Consola») trae una pregunta con 4 opciones. El jugador toca una y pulsa CHECK. Acierto: zona reparada y se ve la explicación de 1 línea (2 s). Fallo: enfriamiento 2/4/8 s y **llega otra pregunta del mismo tema** (no la misma con una opción menos, para que descartar no sirva).
- **Tiempo:** 15 a 30 s por pregunta (la misma regla que ya usan las Puertas: 12 s + 80 ms por carácter).
- **Puntuación:** la del pod (100 por pod, +20 si es limpio). Una pregunta fallada rompe el «pod limpio», como cualquier fallo.
- **Anti-trampa:** el árbitro guarda el banco con las claves (archivo solo en el servidor, nunca en el paquete del cliente). Al cliente viaja solo `{ enunciado, opciones }`, con las opciones **barajadas por jugador**, de modo que «la opción 2» no significa lo mismo para los dos. El cliente responde con el texto de la opción elegida; el árbitro compara y devuelve el veredicto y la explicación solo **después** de responder. Cada jugador recibe una pregunta distinta del mismo tema y nivel (como `podsRival` con los pods), para que no se dicten la respuesta.
- **Protocolo:** cabe en la versión 2 sin mensajes nuevos: familia `pregunta`; el enunciado viaja en `ZonaView.enunciado` y las opciones en `ZonaView.opciones` (ambos ya existen); la respuesta va en `TestMsg.pieza`. Sin PROTOCOL_VERSION 3.
- **Límite honesto:** en Jugar solo y Práctica el árbitro corre en el navegador, así que ahí el banco viaja con sus claves (igual que hoy las soluciones de los pods en esos modos). No importa porque no hay rival.

### (b) «Desafío rápido» entre pods (Práctica y Jugar solo)

- **Flujo:** es la evolución de las Puertas actuales: mientras entra el siguiente pod sale 1 pregunta del banco (en vez de las 7 plantillas fijas de hoy), con 4 opciones y explicación. Saltable. Además, en Aprender, un botón «Desafío de 10 preguntas» con barra de tiempo.
- **Tiempo:** 15 a 30 s por pregunta; el desafío de 10, unos 3 min.
- **Puntuación:** +10 XP por acierto, racha de aciertos y estrellas de «dominio» por tema (ya existen 12 conceptos con estrellas en el perfil). Sin penalización: es refuerzo.
- **Anti-trampa:** no hace falta (no hay rival); todo en el cliente.
- **Ventaja:** cero cambios de árbitro ni de protocolo; reutiliza `puerta.ts`.

### Formato de las preguntas (JSON)

```json
{
  "id": "OHM-02",
  "tema": "ohm",
  "nivel": 1,
  "enunciado": "Una batería de 6 V alimenta una resistencia de 300 Ω. ¿Qué corriente pasa?",
  "opciones": ["20 mA", "2 mA", "50 mA", "1800 mA"],
  "correcta": 0,
  "explicacion": "I = V ÷ R = 6 ÷ 300 = 0,02 A = 20 mA.",
  "fuente": "sílabo ISWZ2401 sem. 7; areatecnologia (ley de Ohm)",
  "revisada": false
}
```

`correcta` es el índice en el archivo; el juego baraja al mostrar. `revisada` pasa a `true` cuando el tutor la aprueba. En el duelo, lo que viaja al cliente es solo `{ "enunciado": …, "opciones": [ …barajadas… ] }`.

### Relación con el pretest y el postest

El banco **no debe contener** las 12 preguntas de `documentacion-comite/validacion-aprendizaje/PRETEST-POSTEST.md` **ni sus gemelas numéricas** (9 V con 1000 Ω, 4,5 V con 100 Ω, LED con 3,7 o 4,5 V, fusibles 0,4/1,2 A y 1,5/4 A, divisor 220/440 Ω a 9 V y 100/200 Ω a 15 V, «Pasa»/«No pasa» en continuidad). El mismo concepto se puede practicar con otros números y otra pregunta. Además, durante las sesiones del piloto conviene **desactivar la trivia** (o jugar el duelo sin pod de pregunta), para que el postest mida lo que enseña el juego y no un ensayo de la prueba.

### Banco inicial: 30 preguntas (tema y nivel)

Para empezar bastan **30** (unas 5 por tema): con 5 pods por partida y 1 pregunta por pod, un jugador tarda unas 6 partidas en repetir. Para el duelo con pregunta distinta por jugador, conviene llegar a 60.

| # | Tema | Nivel | # | Tema | Nivel | # | Tema | Nivel |
|---|---|---|---|---|---|---|---|---|
| 1 | Código de colores (4,7 kΩ) | 1 | 11 | Ley de Ohm: corriente | 1 | 21 | Fusible: elegir valor | 2 |
| 2 | Código de colores (1 kΩ) | 1 | 12 | Ley de Ohm: qué R da X mA | 2 | 22 | Fusible F (rápido) vs T (lento) | 3 |
| 3 | Banda dorada = tolerancia | 1 | 13 | Más R, menos corriente | 1 | 23 | Fusible de cuchilla: color = A | 3 |
| 4 | Leer valor desde bandas (Experto) | 3 | 14 | LED: para qué la resistencia | 1 | 24 | Por qué no un fusible «grande» | 2 |
| 5 | Serie: suma | 1 | 15 | LED: elegir R (9 V) | 2 | 25 | Continuidad: por qué sin batería | 1 |
| 6 | Paralelo: dos iguales | 1 | 16 | LED: ánodo y cátodo | 1 | 26 | Tensión: dónde poner las puntas | 1 |
| 7 | Serie y paralelo (470 Ω) | 2 | 17 | Diodo: un sentido, 0,7 V | 2 | 27 | Diagnóstico: toda la V en el corte | 2 |
| 8 | Focos en paralelo: uno se quema | 1 | 18 | Diodo de protección | 2 | 28 | Diagnóstico: pieza en corto | 2 |
| 9 | Interruptor en serie con la carga | 1 | 19 | Divisor: elegir R2 | 2 | 29 | Protoboard: filas conectadas | 1 |
| 10 | Cortocircuito: qué es | 1 | 20 | Divisor: R1 = R2 da la mitad | 1 | 30 | Capacitor: guarda carga (Placa EXP.) | 3 |

### 10 preguntas de muestra (verificadas)

Convenciones del juego: el LED cae 2 V y trabaja bien entre 10 y 20 mA; el diodo de silicio cae 0,7 V; se ignora la resistencia interna de la batería.

**1. Código de colores (nivel 1).** Una resistencia tiene bandas amarillo, violeta, rojo y dorado. ¿Cuánto vale?
A) 47 Ω · B) 470 Ω · **C) 4,7 kΩ** · D) 47 kΩ
*Explicación:* amarillo 4, violeta 7, rojo = ×100: 47 × 100 = 4700 Ω = 4,7 kΩ (dorado = ±5 %).

**2. Ley de Ohm (nivel 1).** Una batería de 6 V alimenta una resistencia de 300 Ω. ¿Qué corriente pasa?
**A) 20 mA** · B) 2 mA · C) 50 mA · D) 1800 mA
*Explicación:* I = 6 ÷ 300 = 0,02 A = 20 mA (50 sale de dividir al revés; 1800, de multiplicar).

**3. Serie y paralelo (nivel 2).** Tienes dos resistencias de 470 Ω. ¿Cuánto dan en serie y cuánto en paralelo?
**A) 940 Ω y 235 Ω** · B) 470 Ω y 940 Ω · C) 235 Ω y 940 Ω · D) 940 Ω y 470 Ω
*Explicación:* en serie se suman (470 + 470 = 940); dos iguales en paralelo dan la mitad (470 ÷ 2 = 235).

**4. Divisor de tensión (nivel 2).** Con 9 V y R1 = 470 Ω quieres unos 4,5 V en el punto medio para un Arduino. ¿Qué R2 pones?
A) 100 Ω · B) 220 Ω · **C) 470 Ω** · D) 1000 Ω
*Explicación:* R2 = R1 reparte la batería a la mitad: 9 × 470 ÷ 940 = 4,5 V (100 Ω da 1,6 V; 220 Ω, 2,9 V; 1000 Ω, 6,1 V).

**5. Resistencia para un LED (nivel 2).** Batería de 9 V y un LED (cae 2 V). Quieres unos 15 mA. ¿Qué resistencia se acerca más?
A) 100 Ω · B) 220 Ω · **C) 470 Ω** · D) 1000 Ω
*Explicación:* a la resistencia le quedan 9 − 2 = 7 V; 7 ÷ 470 = 14,9 mA (100 Ω da 70 mA y lo quema; 220 Ω, 32 mA; 1000 Ω, 7 mA, casi apagado).

**6. Fusible (nivel 2).** Un aparato consume normalmente 2 A y, si falla, pasa 6 A. ¿Qué fusible pones?
A) 1 A · **B) 3 A** · C) 10 A · D) 15 A
*Explicación:* debe aguantar lo normal (2 A < 3 A) y cortar la falla (6 A > 3 A); 1 A se funde siempre y 10 o 15 A nunca cortan.

**7. Continuidad (nivel 1).** ¿Por qué se mide continuidad con la batería quitada?
**A) Porque el multímetro usa su propia pila pequeña para probar; la del circuito falsearía la lectura y podría dañarlo.** · B) Para que la pieza se enfríe. · C) Porque continuidad mide los amperios de la batería. · D) No hace falta: da igual.
*Explicación:* en continuidad el aparato inyecta su propia tensión pequeña y mira si vuelve; otra fuente conectada confunde la medida.

**8. Diagnóstico con tensión (nivel 2).** Circuito en serie: batería de 9 V, interruptor cerrado, resistencia y LED. El LED no enciende. Mides: resistencia 0 V, LED 9 V. ¿Qué pasa?
A) La resistencia está cortada. · **B) El LED está abierto por dentro o puesto al revés.** · C) La batería está descargada. · D) El LED está en cortocircuito.
*Explicación:* si un tramo en serie está abierto no pasa corriente; la resistencia no tiene caída (0 V) y toda la batería aparece en el corte (9 V en el LED).

**9. Diodo (nivel 2).** ¿Qué hace un diodo de protección (1N4007) en serie con el circuito?
**A) Deja pasar la corriente en un solo sentido y le resta unos 0,7 V.** · B) Deja pasar la corriente en los dos sentidos. · C) Solo conduce con más de 12 V. · D) Nunca conduce: es un aislante.
*Explicación:* el diodo de silicio conduce en un sentido con una caída de unos 0,7 V; si la batería se pone al revés, bloquea y protege.

**10. Paralelo (nivel 1).** Dos focos están en paralelo con la batería y uno se quema (queda abierto). ¿Qué pasa con el otro?
**A) Sigue encendido igual: tiene su propio camino.** · B) Se apaga también. · C) Brilla el doble y se quema. · D) Hay un cortocircuito.
*Explicación:* en paralelo cada foco tiene su camino a la batería; si uno se abre, el otro sigue recibiendo la misma tensión.

*Verificación de los cálculos (hecha dos veces):* 47 × 100 = 4700; 6 ÷ 300 = 0,020; 470 + 470 = 940 y 470 ÷ 2 = 235; 9 × 470 ÷ 940 = 4,50, 9 × 100 ÷ 570 = 1,58, 9 × 220 ÷ 690 = 2,87, 9 × 1000 ÷ 1470 = 6,12; 7 ÷ 100 = 0,070, 7 ÷ 220 = 0,0318, 7 ÷ 470 = 0,0149, 7 ÷ 1000 = 0,007; 2 < 3 < 6. Ninguna repite los números del pretest ni del postest (se comprobó contra la sección 3 de aquel documento).

---

## 4. Recomendación y plan

**Mecánica 4: Opción A, Diagnóstico.** Es la que nombró el tutor, tiene un verbo claramente nuevo (medir y señalar, sin arrastrar), convierte el multímetro en protagonista y reutiliza el motor y la Pieza muerta. B queda como reserva barata; C se descarta porque se pisa con la trivia.

**Trivia: primero (b) «Desafío rápido», después (a) «Pod de pregunta».** (b) no toca el árbitro y se apoya en las Puertas; (a) lleva la trivia al duelo cuando el banco ya esté revisado.

Con esto el juego tiene **cuatro verbos**: montar (arrastrar), cablear (placa), diagnosticar (medir) y responder (trivia).

| Fase | Qué | Dónde | Días | Cuándo |
|---|---|---|---|---|
| 0 | Este documento + maqueta en Figma/ASCII de Diagnóstico y del Desafío rápido + las 10 preguntas en una diapositiva | Solo papel/Figma | 1 a 1,5 | **Antes del 14-nov** |
| 1 | Banco de 30 preguntas revisado por el tutor; Desafío rápido en Práctica y Jugar solo | Solo cliente | 3 a 4 | Semana del 16-nov |
| 2 | Diagnóstico en Práctica y Jugar solo, con tutorial de 1 min y bot que mide antes de marcar | Cliente + motor compartido (no se publica la VM) | 5 a 6 | 23-nov a 30-nov |
| 3 | Diagnóstico en el duelo (generador, conteo de medidas, columna en el CSV), despliegue v-siguiente | Árbitro + cliente juntos | 3 a 4 | 1 a 5-dic |
| 4 | Pod de pregunta en el duelo (banco en el servidor, opciones barajadas por jugador), banco a 60 | Árbitro + cliente juntos | 3 a 4 | Antes del R2 del 11-dic, si hay margen; si no, enero |

Total: **15 a 19 días** de trabajo. Antes del 14-nov **no se cambia el árbitro ni lo publicado**; como mucho, un prototipo local de Diagnóstico en Práctica que no se despliega.

---

## 5. Qué mostrar al comité el 14-nov

1. Reconocer el feedback: hoy hay 2 mecánicas reales (montar y cablear); el multímetro era solo herramienta.
2. Mostrar la maqueta de **Diagnóstico**: «no armas nada, mides y encuentras la avería», con el ejemplo del LED que marca 9 V.
3. Mostrar el **Desafío rápido** como evolución de las Puertas que ya funcionan en Práctica, con 2 o 3 de las 10 preguntas.
4. Explicar el anti-trampa en una frase: la respuesta de la trivia y la avería del Diagnóstico solo las conoce el árbitro.
5. Plan por fases (tabla de la sección 4) con fechas hasta el R2 del 11-dic.

---

## 6. Riesgos y preguntas para el tutor

1. **¿Cuenta la trivia como «cuarta mecánica» o como modo aparte?** Si solo cuenta Diagnóstico, serían 3 y haría falta Calibrar (Opción B) como cuarta.
2. **Fuentes de las preguntas:** el único sílabo encontrado es el de ISWZ2401 (Computación Ubicua), que trata Electrónica Básica solo en la semana 7 y no nombra resistencias ni ley de Ohm. ¿Hay un sílabo específico o se aceptan areatecnologia y tallerelectronica como fuente?
3. **Revisión del banco:** ¿el tutor (o un docente de electrónica) puede aprobar las 30 preguntas antes de la fase 1? Sin esa revisión, la trivia podría enseñar algo mal.
4. **Riesgo de plazo:** las fases 3 y 4 tocan el árbitro a pocas semanas del R2 y de la validación con estudiantes (enero); si se aprietan, se dejan en Práctica y Jugar solo.
5. **Piloto:** ¿se desactiva la trivia durante el pretest/postest para no mezclar el efecto del juego con el de «ensayar preguntas»?
