# Pruebas con agentes, ronda 4 (5-dic): ¿el juego enseña?

Juego en `prototipo-v2`, commit `4e2b649`, pantalla 375×812 en navegador sin ventana. Informes completos: [novato G](novato-G.md), [novato H](novato-H.md), [experto en conocimiento](experto-conocimiento.md), [experto en bugs](experto-bugs.md). Ronda anterior: [3](../pruebas-agentes-4dic-ronda3/INFORME.md).

## Respuesta corta

**Enseña en parte.** Los dos novatos terminaron con «aprendí parcialmente». Llegan las ideas que se ven (la resistencia frena, el LED se quema, la protoboard). No llegan las definiciones ni lo que se puede pasar copiando la instrucción.

## Límites

- Los «novatos» son un modelo de IA actuando como principiante y ya sabe electrónica. **No prueba que un alumno aprenda.** Sirve para ver qué no se explica, dónde se atasca alguien y qué se aprueba sin saber.
- La herramienta fue muy lenta (arrastres de hasta 100 s, una recarga en cada novato). Los dos se pasaron del presupuesto.
- Nadie jugó las lecciones 2, 4, 5, 6, 9, 12 y 13 como novato.

## Novato G: test, lecciones 1, 7, 10, 11, 8 y 3, test

Test: **0/6 antes, 5/6 después**. La subida exagera: dejó el «antes» en blanco aunque dos preguntas se contestan con su enunciado.

| Pregunta | Después | ¿De dónde salió el acierto? |
|---|---|---|
| 1. Corriente (I = V ÷ R) | acierto | La fórmula venía en el enunciado |
| 2. LED al revés | acierto | Adivinada y conocimiento propio |
| 3. Fusible | acierto | Se razona con el enunciado |
| 4. Continuidad y tensión | acierto | **Del juego** (lecciones 8 y 7), con ayuda propia |
| 5. Resistencia para un LED | acierto | **Del juego** (lección 3) |
| 6. Voltaje en serie | en blanco | No lo aprendió |

El puntaje por pregunta es deducido: el juego solo da el total.

## Novato H: sin tutorial, práctica Fácil y partida contra el bot

Completó el pod 1 y llegó al final de «aguantar» en el pod 2. Perdió contra el bot 0 a 5; la lentitud de la herramienta hace que eso no mida habilidad. No hizo test.

## Por concepto

| Concepto | G (lecciones) | H (retos) | Enseñado por |
|---|---|---|---|
| La resistencia frena la corriente | sí | sí | Ficha de la pieza, «sobra / falta resistencia» |
| LED sin resistencia se quema | sí | sí | Menú, pantalla de carga, chispazo |
| Protoboard | sí | no (no llegó) | Lección 1 |
| Serie | sí | parcial, sin el nombre | Lección 10, pod 2 |
| Paralelo | sí | no (no llegó) | Lección 11 |
| Código de colores | parcial a sí | parcial | Lección 3, PISTA y TABLA |
| Más voltaje, más corriente | parcial | parcial | Lección 7, pod 1 |
| Medir tensión | parcial | sí | Lección 7, pod 1 |
| Medir corriente | no (no llegó) | parcial | Pod 1 |
| Continuidad y buscar fallas | sí / parcial | no (no llegó) | Lecciones 1 y 8 |
| Sentido del LED | parcial (sabe que hay + y -) | no | La lección 2 no se jugó |
| Reparto de voltaje en serie | no | parcial | |
| Qué es voltaje, corriente, I, VF, mA | no hay definición | solo «empuje» y «cargas» | |
| Medir ohmios | no (no llegó) | no (no llegó) | |

## Qué se aprueba sin entender

- La lección 8 está dictada paso a paso: dice qué tocar y qué cable arreglar.
- Lección 7, paso 3: solo hay otra resistencia para elegir.
- Lección 3, pasos 1 y 2: los colores vienen dados.
- Lecciones 10 y 11: prueba y error, o copiar la rama ya puesta.
- Perilla: girar hasta el número pedido.
- «Pinta y aguanta»: cambiar resistencias hasta ver «Justa».
- Medir corriente se aprueba con las puntas al revés.

## Dónde estorba el aprendizaje

| Gravedad | Hallazgo | Quién | Comprobación |
|---|---|---|---|
| Media | **La lección 7 se atasca** si se pone la de 680 Ω antes del paso 2 (`lab.ts:147` exige la de 470) | Experto bugs | Reproducido; confirmado en código |
| Media | El amperímetro dice «Falta una resistencia» con una de 10 a 33 Ω puesta (`placa3.ts:576`). **Lo introduje en `4e2b649`.** | Experto conocimiento | Ejecutado; confirmado en código |
| Media | Dos LED en serie, uno al revés: la pista señala siempre el primero (`pistaPlaca.ts`) | Experto conocimiento | Confirmado en código |
| Media | Pod 1, corriente: seguir la instrucción con las puntas aún en la luz la quema | H | Reportado |
| Media | Lección 3, paso 2: «pon un LED nuevo y repinta» en ese orden quema otro LED | G | Texto confirmado (`lab.ts`) |
| Baja | «Poner luz nueva» pone el voltaje en 0 y la instrucción sigue en «Corriente a 9 V» | H | Reportado |
| Baja | Contra el bot, un pod caducado suma en «TÚ x/5» y parece avance | H | Confirmado en código (`arbiter.ts:654`) |
| Baja | La TABLA dice «multiplicador», la pista dice «ceros» | H | Reportado |

**Arreglado después (5-dic):** la lección 7 acepta medir sobre la de 680 Ω; el aviso del amperímetro dice «Falta una resistencia o es muy pequeña»; con una pieza al revés la pista señala cuál (también el diodo); la lección 3 pide repintar la resistencia puesta (eso ya repone el LED) y el reto de corriente pide apartar las puntas primero. El resto de la tabla sigue abierto.

## Comparación con la ronda 3

- Test: E pasó de 0/6 a 3/6 y G de 0/6 a 5/6. En los dos casos solo **2 aciertos** se pueden atribuir con claridad al juego.
- G llegó a serie, paralelo y colores, que E no alcanzó.
- F (ronda 3, sin tutorial) completó 5 pods y aprendió el sentido del LED; H solo 1. Con la lentitud de esta ronda no se puede concluir que el juego empeorara.
- Aguantan los arreglos de la linterna, quitar piezas en «armar», el fusible chico y la perilla. La lección 7 quedó a medias.

## Otros hallazgos de los expertos (no son de aprendizaje)

- PROGRESIVO contra el bot da la insignia «Fácil completo» (`arbiter.ts:788`, confirmado en código).
- TABLA y PISTA dejan pasar el Tab; Enter en mA hace corto; recargar a mitad de partida la pierde sin aviso.
- Fusible «muy justo»: dibuja el chispazo como si se hubiera fundido.
- Textos montados en SOLITARIO, APRENDER, podio y lección 13.
- Pendientes menores de antes: ver los informes de los expertos.

## Qué haría para que enseñe más

1. Arreglar lo que bloquea o confunde: lección 7, texto del amperímetro, pista de los dos LED, orden en la lección 3 y en el pod 1.
2. Definir voltaje, corriente, resistencia, mA, I y VF antes de usarlos, con una sola palabra por cosa.
3. Dictar menos en las lecciones 7, 8 y 10: que el alumno prediga o elija, con más de una alternativa.
4. Asegurar que todos pasen por la lección 2 (LED al revés).
5. Test: preguntas que no se contesten con el enunciado y una opción «No lo sé». **Consultar antes con el tutor**: cambia la comparación entre resultados.

## No probado

Personas reales, teléfono real, juego en línea y reconexión, lecciones 10, 11 y 13 por el experto en bugs, el aviso de 200 mA en pantalla.

Los novatos marcaron datos de prueba (alias, «Acepto participar») en navegadores temporales; no deben mezclarse con datos reales.
