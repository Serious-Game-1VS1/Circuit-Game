# Mini-piloto de validación de aprendizaje: pretest y postest de CircuitSync

> Borrador para revisar con el tutor. Todo el contenido se limita a lo que el juego enseña (multímetro, resistencia de LED, fusible, serie/paralelo, divisor, polaridad del LED).

## 1. Propósito y alcance

- Obtener un **indicio exploratorio** de si una sesión corta de CircuitSync (una partida) se acompaña de mejor desempeño en 6 preguntas de electrónica básica.
- Se aplica a 5 a 8 personas, una sola vez: pretest, una partida, postest equivalente y una escala breve de percepción.
- **Advertencia honesta:** n pequeño, una sola dosis, sin grupo de comparación. No demuestra efecto causal ni retención (el postest es inmediato; la mejora puede deberse a repetir una prueba parecida). Sirve para describir y decidir si vale la pena un estudio mayor.
- Con n < 10 no se hace prueba de significancia: se reportan números brutos (sección 7).

Convenciones de los enunciados: se ignora la resistencia interna de la batería; el LED cae 2 V cuando conduce y trabaja bien entre 10 y 20 mA (valores del motor del juego, `LED_VF = 2`). En las preguntas de LED al revés (P2, Post-2) se usan baterías de 4,5 V o menos para que la tensión inversa quede por debajo de la que aguanta un LED típico (unos 5 V): con 9 V el LED sí podría dañarse en la realidad y la clave sería discutible.

---

## 2. PRETEST (5 min, 6 preguntas, una sola respuesta correcta)

**P1. Ley de Ohm.** Una batería de 9 V alimenta una resistencia de 1000 Ω. ¿Qué corriente pasa? (I = V ÷ R)
- A) 111 mA
- B) 9 mA
- C) 9 A
- D) 9 000 mA

**P2. Polaridad del LED.** Montas una batería de 4,5 V, una resistencia de 470 Ω y un LED, pero el LED queda **al revés** (el ánodo mira hacia el − de la batería). ¿Qué ocurre?
- A) El LED se quema porque recibe la corriente al revés.
- B) El LED enciende, pero más tenue.
- C) El LED enciende normal: en un LED la polaridad no importa.
- D) El LED no enciende ni se quema: solo deja pasar la corriente en un sentido, y así no pasa.

**P3. Fusible.** Un fusible se funde y abre el circuito cuando pasa más corriente de la que aguanta. Un aparato consume normalmente 0,4 A y, si falla, pasa 1,2 A. ¿Qué fusible conviene?
- A) 0,25 A
- B) 0,5 A
- C) 2 A
- D) 5 A

**P4. Multímetro.** Sacas una pieza de un circuito sin batería y, con el multímetro en CONTINUIDAD, la pantalla dice «Pasa». ¿Qué significa y qué mide el modo TENSIÓN?
- A) «Pasa»: la corriente puede cruzar la pieza (está sana). TENSIÓN mide cuánta batería cae en la pieza que tocas.
- B) «Pasa»: la pieza está cortada por dentro. TENSIÓN mide cuánta batería cae en la pieza que tocas.
- C) «Pasa»: la corriente puede cruzar la pieza. TENSIÓN mide la corriente en amperios que circula.
- D) «Pasa»: hay una batería conectada a la pieza. TENSIÓN dice si la pieza deja pasar la corriente.

**P5. Resistencia para un LED.** Batería de 3,7 V, una resistencia y un LED (cae 2 V; funciona bien entre 10 y 20 mA). ¿Qué resistencia eliges?
- A) 220 Ω
- B) 1000 Ω
- C) 100 Ω
- D) 470 Ω

**P6. Divisor de tensión.** Una batería de 9 V alimenta dos resistencias en serie: R1 = 220 Ω y R2 = 440 Ω. ¿Cuántos voltios caen en R2?
- A) 3 V
- B) 4,5 V
- C) 9 V
- D) 6 V

---

## 3. POSTEST (5 min): preguntas equivalentes

Mismo concepto y dificultad, otros números y enunciados, opciones en otro orden.

| Pregunta | Concepto | Pareja |
|---|---|---|
| Post-1 | Ley de Ohm: corriente | Pre-1 (9 V y 1000 Ω → 4,5 V y 100 Ω) |
| Post-2 | LED al revés | Pre-2 (4,5 V y 470 Ω → 3,7 V y 220 Ω) |
| Post-3 | Elegir fusible | Pre-3 (0,4 A y 1,2 A → 1,5 A y 4 A) |
| Post-4 | Multímetro: continuidad y tensión | Pre-4 («Pasa» → «No pasa») |
| Post-5 | Resistencia para un LED | Pre-5 (3,7 V → 4,5 V) |
| Post-6 | Divisor de tensión, R2 = 2 × R1 | Pre-6 (9 V, 220/440 Ω → 15 V, 100/200 Ω) |

**Post-1. Ley de Ohm.** Una batería de 4,5 V alimenta una resistencia de 100 Ω. ¿Qué corriente pasa? (I = V ÷ R)
- A) 22 mA
- B) 45 A
- C) 45 mA
- D) 450 mA

**Post-2. Polaridad del LED.** Un compañero monta una batería de 3,7 V, una resistencia de 220 Ω y un LED con el **ánodo hacia el − de la batería**. ¿Qué ocurre?
- A) El LED no enciende ni se quema: solo deja pasar la corriente en un sentido, y así no pasa.
- B) El LED se quema por la corriente invertida.
- C) El LED enciende tenue.
- D) El LED enciende normal: la polaridad del LED no importa.

**Post-3. Fusible.** Un fusible se funde y abre el circuito cuando pasa más corriente de la que aguanta. Un motor consume normalmente 1,5 A y, si falla, pasa 4 A. ¿Qué fusible conviene?
- A) 1 A
- B) 10 A
- C) 5 A
- D) 2 A

**Post-4. Multímetro.** Sin batería, mides una pieza quitada del circuito con el multímetro en CONTINUIDAD y la pantalla dice «No pasa». ¿Qué significa y qué mide el modo TENSIÓN?
- A) «No pasa»: la pieza está sana. TENSIÓN mide cuánta batería cae en la pieza que tocas.
- B) «No pasa»: la pieza está cortada por dentro. TENSIÓN mide la corriente en amperios que circula.
- C) «No pasa»: no hay batería conectada. TENSIÓN dice si la pieza deja pasar la corriente.
- D) «No pasa»: la corriente no puede cruzar la pieza (está cortada por dentro). TENSIÓN mide cuánta batería cae en la pieza que tocas.

**Post-5. Resistencia para un LED.** Batería de 4,5 V, una resistencia y un LED (cae 2 V; funciona bien entre 10 y 20 mA). ¿Qué resistencia eliges?
- A) 1000 Ω
- B) 220 Ω
- C) 100 Ω
- D) 470 Ω

**Post-6. Divisor de tensión.** Una batería de 15 V alimenta dos resistencias en serie: R1 = 100 Ω y R2 = 200 Ω. ¿Cuántos voltios caen en R2?
- A) 7,5 V
- B) 10 V
- C) 5 V
- D) 15 V

---

## 4. CLAVE DE RESPUESTAS

Correctas: **Pre** = P1 B, P2 D, P3 B, P4 A, P5 C, P6 D. **Post** = 1 C, 2 A, 3 D, 4 D, 5 B, 6 B. Un punto por acierto (0 a 6).

### Pretest

| P | Justificación (una línea) | Distractores y error típico |
|---|---|---|
| P1 **B** | I = 9 V ÷ 1000 Ω = 0,009 A = 9 mA. | A) 111 mA: dividió al revés (1000 ÷ 9 = 111). C) 9 A: error de unidades (leyó 9 mA como 9 A, ×1000). D) 9 000 mA: multiplicó V × R. |
| P2 **D** | El LED conduce solo en un sentido; al revés no pasa corriente. Con 4,5 V queda por debajo de la tensión inversa que aguanta un LED típico (unos 5 V), así que tampoco se daña. | A) Cree que «al revés» quema. B) Cree que conduce a medias. C) Cree que el LED no tiene polaridad. |
| P3 **B** | Debe aguantar 0,4 A (< 0,5 A) y cortar 1,2 A (> 0,5 A). | A) 0,25 A: se funde con el consumo normal. C) 2 A y D) 5 A: «más grande es más seguro», pero no cortan 1,2 A. |
| P4 **A** | Continuidad (sin batería, pieza fuera) dice si la corriente cruza; Tensión, cuánta batería cae en la pieza. | B) Invierte el sentido de «pasa». C) Cree que Tensión mide corriente (el juego nunca muestra corrientes). D) Confunde ambos modos. |
| P5 **C** | R = (3,7 − 2) ÷ I; con 100 Ω: 1,7 ÷ 100 = 17 mA, dentro de 10 a 20 mA. Con 220 Ω: 7,7 mA; 470 Ω: 3,6 mA; 1000 Ω: 1,7 mA. | A) 220 Ω: olvidó restar los 2 V del LED (3,7 ÷ 220 ≈ 17 mA parece bien). B) 1000 Ω: «más resistencia, más seguro» (casi no brilla). D) 470 Ω: repite el valor «bueno» del tutorial sin calcular (3,6 mA, poco). |
| P6 **D** | I = 9 ÷ 660 = 13,6 mA; V en R2 = 13,6 mA × 440 Ω = 6 V (= 9 × 440 ÷ 660). | A) 3 V: tensión de R1, confundió cuál es cuál. B) 4,5 V: asumió que se reparte por la mitad. C) 9 V: toda la batería en una sola. |

### Postest

| P | Justificación (una línea) | Distractores y error típico |
|---|---|---|
| 1 **C** | I = 4,5 ÷ 100 = 0,045 A = 45 mA. | A) 22 mA: dividió al revés (100 ÷ 4,5 = 22). B) 45 A: error de unidades ×1000. D) 450 mA: multiplicó V × R. |
| 2 **A** | Mismo principio: el LED al revés no conduce, y 3,7 V no supera su tensión inversa típica (unos 5 V). | B) «Al revés quema». C) «Conduce a medias». D) «El LED no tiene polaridad». |
| 3 **D** | Debe aguantar 1,5 A (< 2 A) y cortar 4 A (> 2 A). | A) 1 A: se funde con el consumo normal. B) 10 A y C) 5 A: no cortan 4 A. |
| 4 **D** | «No pasa» = pieza abierta por dentro; Tensión = cuánta batería cae en la pieza. | A) Invierte «No pasa» (cree que está sana). B) Tensión como corriente. C) Confunde ambos modos. |
| 5 **B** | Con 220 Ω: (4,5 − 2) ÷ 220 = 11,4 mA, dentro del rango. Con 100 Ω: 25 mA (se pasa); 470 Ω: 5,3 mA; 1000 Ω: 2,5 mA. | C) 100 Ω: «menos resistencia, más brillo» (25 mA: demasiado, fuera de 10 a 20 mA). D) 470 Ω: repite el valor «de siempre» sin calcular (5,3 mA, poco; incluso sin restar los 2 V daría 9,6 mA, aún bajo 10 mA). A) 1000 Ω: «más resistencia, más seguro» (casi no brilla). |
| 6 **B** | I = 15 ÷ 300 = 50 mA; V en R2 = 50 mA × 200 Ω = 10 V. | A) 7,5 V: asumió mitad. C) 5 V: tensión de R1. D) 15 V: toda la batería. |

Verificación numérica (hecha dos veces; P2 y Post-2 no requieren cálculo, solo que 4,5 V y 3,7 V sean menores que unos 5 V): 9 ÷ 1000 = 0,009; 4,5 ÷ 100 = 0,045; 1,7 ÷ 100 = 0,017; 1,7 ÷ 220 = 0,0077; 1,7 ÷ 470 = 0,0036; 2,5 ÷ 100 = 0,025; 2,5 ÷ 220 = 0,01136; 2,5 ÷ 470 = 0,0053; 9 × 440 ÷ 660 = 6; 15 × 200 ÷ 300 = 10. Con los 0,5 Ω de la batería del motor, las corrientes de P5 y Post-5 cambian menos de 0,2 mA y el veredicto no cambia.

Limitación conocida: en Post-5 quien olvida los 2 V del LED y calcula 4,5 ÷ 220 ≈ 20,5 mA puede elegir también 220 Ω por el motivo equivocado; el ítem no separa del todo ese error, a diferencia de P5.

---

## 5. Percepción y perfil (después del postest)

**Escala (1 = nada de acuerdo, 5 = totalmente de acuerdo):**

| Ítem | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| P1. El juego me sirvió para aprender. | | | | | |
| P2. Las instrucciones del juego fueron claras. | | | | | |
| P3. Tengo ganas de seguir practicando con el juego. | | | | | |

**Abierta:** ¿Qué fue lo más confuso?

**Perfil (antes del pretest):**
- ¿Ya sabías electrónica básica? sí / algo / no
- ¿Juegas videojuegos con frecuencia? sí / a veces / no

---

## 6. Protocolo del piloto (5 a 8 personas, unos 25 min en total)

**Orden:** consentimiento breve (1 min) → perfil → pretest (5 min) → sesión (12 min) → postest (5 min) → percepción (2 min).

**Sesión:** una partida en nivel FÁCIL o NORMAL. Ver el aviso de la sección 8 sobre qué modo deja datos.

**Qué NO decirles:**
- Que el postest es parecido al pretest, ni las respuestas, ni «esto es lo que vas a ver en el juego».
- Nada de electrónica ni del multímetro durante la partida; solo ayuda técnica (cómo abrir el juego).
- Qué se espera que mejoren. Decir que se evalúa el juego, no a la persona.
- No dejar ver el pretest durante la sesión ni el postest antes de terminarla; sin internet. Calculadora: permitirla en ambas pruebas o en ninguna.

**Alias:** cada persona usa un alias del juego (sin datos personales). El observador anota en la hoja: alias, hora de inicio y fin de la partida, nivel, modo y, si es duelo, código de sala y estación (A o B). La hoja de captura usa solo el alias.

**Privacidad:** no pedir nombre real, correo, edad ni cédula. Los papeles se identifican solo por alias; no se guarda ninguna lista que una alias con nombre.

### Consentimiento informado (BORRADOR a revisar con el tutor)

> Estás invitado/a a probar «CircuitSync», un juego de electrónica básica de un proyecto de tesis de la UDLA. Harás un cuestionario corto, jugarás una partida de unos 12 minutos y contestarás otro cuestionario y unas preguntas de opinión; en total, unos 25 minutos.
> No se evalúa tu desempeño personal ni afecta ninguna nota: se evalúa el juego.
> Usaremos solo un alias; no se pedirán ni guardarán tu nombre ni otros datos personales. Los resultados se reportarán de forma agregada, para fines académicos.
> Tu participación es voluntaria: puedes no responder cualquier pregunta o retirarte en cualquier momento sin consecuencia.
> Los resultados son un indicio exploratorio con pocas personas y no prueban por sí solos que el juego enseñe.
> Si aceptas, marca con una X: [ ] Acepto participar.   Alias: ________   Fecha: ________

---

## 7. Hoja de captura de resultados

| Alias | Perfil electrónica | Perfil juegos | Pre (0-6) | Post (0-6) | Diferencia | P1 utilidad | P2 claridad | P3 ganas |
|---|---|---|---|---|---|---|---|---|
| | | | | | | | | |
| | | | | | | | | |
| | | | | | | | | |
| | | | | | | | | |
| | | | | | | | | |
| | | | | | | | | |
| | | | | | | | | |
| | | | | | | | | |

**Cálculos:**
- Diferencia por persona = Post − Pre.
- Diferencia media = (suma de las diferencias) ÷ n.
- Mejoraron = personas con diferencia > 0; igual = diferencia 0; empeoraron = diferencia < 0.
- Opcional: aciertos por pregunta en pre y en post (las 6 parejas), solo como conteo.

**Cómo reportar con n pequeño:**
- Dar los números brutos (cada Pre y Post, o la tabla completa), la diferencia media y el conteo mejoraron/igual/empeoraron.
- No usar valores p ni la palabra «significativo»; no generalizar. Si hay efecto techo (Pre de 5 o 6), decirlo.
- Aclarar que el postest es equivalente pero no idéntico y no está validado psicométricamente (6 ítems, sin análisis de confiabilidad).
- Reportar la percepción como media y distribución (1 a 5) y citar tal cual las respuestas de «lo más confuso».

**Frase modelo para el comité:** «En un piloto exploratorio con n = __ participantes, una sesión de 12 minutos con CircuitSync se acompañó de una diferencia media de __ puntos (de 6) entre el pretest y el postest equivalente: __ mejoraron, __ quedaron igual y __ empeoraron. Por el tamaño de la muestra, la ausencia de grupo de comparación y una sola dosis, esto es un indicio y no demuestra efecto causal ni retención.»

---

## 8. Anexo: cómo cruzar con el juego

**Aviso importante (verificado en `DOCUMENTO-COMITE.md` 1.3 y 5.2).** El CSV de intentos lo escribe el árbitro del **duelo 1v1 en línea**. El modo solitario contra bot («sin sala ni CSV») y la Práctica corren en el navegador y **no generan CSV**. Además, la columna `jugador` es la **estación A o B, no el alias**; el alias está en `partidas/*.json`. Para cruzar hay dos opciones:

- **Opción A (si se quiere el cruce):** hacer la sesión como **duelo 1v1 entre dos participantes del piloto** (misma sala, FÁCIL o NORMAL; el duelo usa por defecto PROGRESIVO, así que fijar el nivel si se puede). El observador anota hora, código de sala y quién es A y quién B. Con eso se une la estación del CSV con el alias de la hoja; el JSON de la partida (`spike/data/docente/partidas/<id>.json`) confirma el alias.
- **Opción B (Jugar solo o Práctica):** no hay CSV. La curva intra-juego se limita a lo que anote el observador (fallos y aciertos por pod, cronómetro) o al resumen del podio. Declararlo así.

Cabecera real (12 columnas): `jugador;intento;zona;piezas;resultado;tiempo_ms;quemada;pod;tiempo_pod_ms;nivel;zona_nombre;pieza_correcta`

**Columnas útiles para la curva intra-juego:**

| Para mostrar | Columnas | Cómo |
|---|---|---|
| Errores por pod | `jugador`, `pod`, `resultado`, `quemada` | Contar filas `fallo` por jugador y pod; `quemada = si` separa «se quema» del simple fallo |
| Tiempo por pod | `jugador`, `pod`, `tiempo_pod_ms` | Solo en las filas `despacho`: duración del pod |
| Intentos hasta acertar | `jugador`, `pod`, `intento`, `resultado` | Intentos hasta el primer `ok` de cada pod |
| Tipo de zona | `zona_nombre`, `nivel` | Agrupar por zona (Radar, Cabina, Turbina, Reactor); no hay columna de familia |
| Tiempo en partida | `tiempo_ms` | Desde el inicio de la partida (no desde el inicio de cada pod) |

Si el aprendizaje ocurre dentro del juego, se esperaría (sin garantía) menos fallos y menos tiempo en los últimos pods que en los primeros; pero los pods 4 y 5 son más difíciles, así que comparar solo como curva descriptiva por jugador.

No mostrar `pieza_correcta` ni `piezas` a los participantes (es la solución). Medir con el multímetro no entra al CSV.

---

## 9. Nota de alineación con el juego (para revisar con el tutor)

- **P1/Post-1 (I = V ÷ R):** el juego solo lo nombra en la ayuda del fusible («I = V ÷ Ω»); no hay tutorial específico de la ley de Ohm. Es la que menos cubre.
- **P2/Post-2 (LED al revés):** (en el juego el LED al revés no conduce con cualquier batería; el enunciado usa ≤ 4,5 V para que la respuesta también sea cierta en la realidad.) El juego lo trata con textos del multímetro («el LED solo deja pasar la corriente en un sentido») y como repuesto girado de la «Pieza muerta»; la familia `invertido` existe en el motor pero no se sortea ni tiene tutorial.
- **P5/Post-5:** el juego enseña que el valor justo «depende de la batería y del LED» y la caída del LED (2 V) solo en el tutorial «Protegido»; por eso el enunciado da el dato.
- **P6/Post-6:** el divisor se enseña con «R2 = R1 → mitad»; R2 = 2 × R1 es una variante del mismo reparto. Las resistencias de 100, 200 y 440 Ω aparecen solo como números del enunciado.
