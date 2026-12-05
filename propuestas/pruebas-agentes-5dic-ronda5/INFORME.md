# Pruebas con agentes, ronda 5 (5-dic): novato y docente

Juego en `prototipo-v2`, commit `ae4d316`, pantalla 375×812 en navegador sin ventana. Informes completos: [novato I](novato-I.md), [docente](docente.md). Ronda anterior: [4](../pruebas-agentes-5dic-ronda4/INFORME.md).

## Respuesta corta

**Enseña, pero todavía no los conceptos.** El novato terminó con «aprendí parcialmente». El docente lo usaría **con cambios**: como práctica guiada de laboratorio sí; para enseñar conceptos todavía no.

## Límites

- El «novato» es un modelo de IA que ya sabe electrónica. **No prueba que un alumno aprenda.**
- Un solo novato: no se puede comparar con rigor contra la ronda 4.
- Sin probar: práctica como novato, niveles 2 y 3 en pantalla, juego en línea, carrera, teléfono real, personas.
- Cambio en la herramienta: un arrastre bajó de unos 100 s a menos de 2 s. Por eso el novato hizo por primera vez las 13 lecciones.
- El novato marcó «Acepto participar» y llenó la encuesta en un navegador temporal; no mezclar con datos reales.

## Test del novato: 1/6 antes, 6/6 después

| Pregunta | ¿De dónde salió el acierto final? |
|---|---|
| 1. Corriente | Fórmula en el enunciado (más la lección 3) |
| 2. LED al revés | Juego (lección 2) |
| 3. Fusible | Enunciado; ya la acertó antes |
| 4. Continuidad y tensión | Juego (lecciones 4, 5 y 8) |
| 5. Resistencia para un LED | Juego (fórmula de la lección 3) |
| 6. Voltaje en serie | Mitad juego; el reparto lo infirió o ya lo sabía |

Claramente atribuibles al juego: 3 (preguntas 2, 4 y 5). **El 6/6 exagera.**

## En qué coinciden los dos

1. No se definen voltaje, corriente, resistencia, mA, I ni VF, y hay varias palabras para lo mismo (tensión / voltaje / «empuje»; corriente / «cargas»).
2. Se aprueba obedeciendo o probando: en el paso «calcula» de la lección 3 el pintor dice en vivo si el valor queda bien, y la PISTA da «Unos 470 Ω» (`lab.ts:106`).
3. El test no encaja con el juego: la pregunta 1 trae la fórmula, la 6 no se enseña y la 2 dice «ánodo», palabra que el juego casi no usa.

## Errores y fallos

| Gravedad | Hallazgo | Quién | Comprobación |
|---|---|---|---|
| Media | Las unidades se ven en mayúsculas: «MA» (megaamperio) en vez de mA, «KΩ» | Docente | Visto en pantalla; la fuente pixel dibuja mayúsculas |
| Media | El pintor muestra corriente y veredicto antes de COMPROBAR | Docente | Código (`pintada.ts:35-41`) |
| Media | La lección 6 dice que el LED no se puede medir y no menciona el modo diodo | Docente | Texto confirmado (`lab.ts:140`) |
| Media | Los pasos 1 de las lecciones 3 y 5 queman el LED y «cómo hacerlo de verdad» no lo advierte | Docente | Reportado |
| Media | Lección 3: el resumen cuenta 3 LED quemados, al parecer por valores intermedios al repintar banda por banda | Novato | El código lo permite (`tablero3.ts:353`, `labEscena.ts:101`); ya salió en la ronda 1 |
| Baja | Lección 12, paso 2: pide mirar el plano, que está oculto; vuelve al tocar la instrucción y nada lo dice | Novato | Código (`labEscena.ts:105-111`) |
| Baja | Lecciones 6 y 8 abren con «Esa pieza ya está en la placa» sin haber hecho nada | Novato | Código: sale siempre que la gaveta abierta está vacía (`tablero3.ts:319`) |
| Baja | Tras recargar, el alias del test aparece como «Aprendiz» | Novato | Reportado; puede ser de la herramienta |
| Baja | «Patas opuestas» del pulsador (debe ser en diagonal), «salta el fusible», «columna» frente a «fila», filas sin número | Docente | Reportado |

**Arreglado después (5-dic):** unidades (mA, kΩ); el paso de calcular de la lección 3 oculta mA y veredicto hasta COMPROBAR; repintar con el LED quemado ya no suma quemadas (un valor intermedio desde un LED sano aún cuenta una); la lección 12 pide mirar el plano antes de abrir el interruptor; el aviso de gaveta vacía. La pista «Unos 470 Ω» y lo demás siguen igual. La tabla describe el juego antes de estos arreglos.

## Los arreglos de `ae4d316`

El docente da los cuatro por correctos. Quedan detalles: la lección 7 no avanza con 470 y 680 Ω en serie hasta quitar una; con los dos LED al revés la pista vuelve a ser genérica; la pista ahora regala el diagnóstico. Lo demás abierto en la ronda 4 sigue abierto («Poner luz nueva» no se volvió a probar).

## Lo pedido por el docente real

| Estado | Puntos |
|---|---|
| Hecho | Pila ajustable, identificar + y −, retos por fases con frases guía, replicable en la vida real (con matices) |
| A medias | Más técnico y menos infantil, símbolos esquemáticos, voltaje de cada LED, información al tocar, elegir colores (solo resistencias), evaluar al alumno |
| No | Trivia |

## Qué arreglaría primero

1. Escribir bien las unidades (mA, kΩ).
2. Definir V, I, R, mA y VF antes de usarlos, con una sola palabra por magnitud.
3. En los pasos de calcular, ocultar la corriente y el veredicto hasta COMPROBAR, y escalonar las pistas: fórmula, valor, color.
4. No contar como quemados los valores intermedios al pintar.
5. Test: quitar la fórmula de la pregunta 1 y enseñar el reparto en serie y la palabra «ánodo». **Consultar antes con el tutor**: cambia la comparación entre resultados.
