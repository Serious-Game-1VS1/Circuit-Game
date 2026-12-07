# Pruebas con agentes, ronda 2 (4-dic)

Juego en `prototipo-v2`, commit `963d8fe`, pantalla 375×812 en navegador sin ventana. Informes completos: [novato C](novato-C.md), [novato D](novato-D.md), [experto en conocimiento](experto-conocimiento.md), [experto en bugs](experto-bugs.md). Ronda anterior: [informe](../pruebas-agentes-4dic/INFORME.md).

**Arreglado después de las pruebas:** (commit `ab16842`) «Pinta y aguanta» sortea las olas en cualquier orden y pide 60 % en verde. El mejor plan memorizado bajó de 96,5 / 69,6 / 80,2 % a 14,2 / 21,1 / 8,4 % (niveles 1 a 3). Además, aún sin commit: el interruptor en «?», los dibujos de «Lo que aprendiste», los dos huecos de teclado y la continuidad de la protoboard (pide apagar y pita solo bajo 50 Ω), y «Dos luces», que ya no acepta una resistencia compartida y explica por qué. El resto del informe describe el juego antes de los arreglos.

## Límites de esta ronda

- Los «novatos» son un modelo de IA actuando como principiante; ya sabe electrónica. No prueba que un alumno aprenda.
- La ronda se cortó por el límite de uso y los navegadores se reiniciaron. Después respondían muy lento (hasta más de 60 s por orden), así que los resultados de reloj y la partida de D contra el bot no sirven como medida.
- El experto en bugs avanzó el juego a mano y usó toques y teclas sintéticos.

## Lo más importante

**El arreglo de «Pinta y aguanta» (`6c4aab4`) no basta.** Cerró lo de dejar las resistencias quietas, pero una secuencia memorizada por número de ola aprueba sin mirar voltios ni ohmios. Simulación propia (mejor plan buscado en 300 sorteos, medido en otros 3000):

| Nivel | Cambiando justo a tiempo | Cambiando 0,5 s tarde |
|---|---|---|
| 1 | 96,5 % | 64,2 % |
| 2 | 69,6 % | 69,6 % |
| 3 | 80,2 % | 37,1 % |

El experto midió 64 %, 72 % y 30 % con toques simulados, y lo aprobó dos veces en el juego. Causas: la ola 1 es siempre el voltaje mínimo y la 2 el máximo (`sorteoEjercicios.ts:47`) y basta con la mitad del tiempo en verde (`ejercicios.ts:158`). Propuesta: barajar las olas y descartar los sorteos que apruebe algún plan por ola, o subir el umbral.

## Los otros dos arreglos

| Arreglo | Resultado |
|---|---|
| «El empuje» se juzga al soltar | Con el dedo aguanta. Con las flechas del teclado todavía aprueba al pasar por el valor (`empuje.ts:178`; confirmado en código) |
| PISTA, TABLA y SALIR pausan | Funciona y no da ventaja. Con teclado se pueden mover resistencias en pausa (`freno.ts:80`, `taller.ts:105-113`) |

## ¿Aprendieron?

Los dos: **parcialmente**.

- **C (Ruta y test):** completó las lecciones 1, 2, 7, 8 y 9. Test: 6 en blanco antes, 5 de 6 después. De los cinco aciertos, dos los atribuye al juego, uno a la fórmula vista una vez más cuentas propias y dos sobre todo al enunciado. El registro guardado («pre 0, post 5») se rellenó tras el reinicio, ya habiendo jugado. No aprendió serie, paralelo ni a medir corriente u ohmios (no llegó o saltó esas lecciones).
- **D (sin tutorial):** no reparó ningún pod en práctica y perdió contra el bot (0 a 470 puntos, contaminado por la lentitud). Aprendió que el LED sin resistencia se quema, cómo se ponen las puntas y a leer colores con la pista.

## Errores de electrónica nuevos

| Gravedad | Hallazgo | Dónde | Comprobación |
|---|---|---|---|
| Media | «Repara la luz»: un interruptor en la ranura «?» se trata como cable y quema la luz, aunque se dibuja abierto | `reparar.ts:16` | Confirmado en código |
| Media | Dibujos de «Lo que aprendiste» (serie, paralelo, diodo, interruptor): piezas del lado − de la pila y sin cable de vuelta; diodo y LED quedan al revés | `labEscena.ts:259-265` | Confirmado en código; el experto lo vio en pantalla |
| Media | LED al revés con 9 a 12 V no se daña en la lección 2, linterna y reparar; el motor y la lección 13 dicen que sobre 5 V sí | `placa3.ts:16,24`, `lab.ts:91-96` | Revisado en código por el experto |
| Baja | «La luz suelta chispas» entre 20 y 30 mA | `empuje.ts:122` | Revisado en código |
| Baja | «Toda la pila aparece en el corte»: con un LED en el camino se leerían unos 7,5 V | `lab.ts:171`, `linterna.ts:94` | Cálculo del experto |
| Baja | Fórmula de la pista sin «× 1000» | `freno.ts:135` | Revisado en código por el experto |
| Baja | «Todas reciben los 9 V» (es cada rama); fusible «protegido» promete de más | `lab.ts:189`, `empuje.ts:40` | Opinión del experto |

Según el experto, las 12 claves del test, las cifras de las lecciones 8 a 13 y los valores sorteados del empuje son correctos.

## Bugs y textos nuevos

| Gravedad | Hallazgo | Comprobación |
|---|---|---|
| Baja | Tras la lección 3, la ventana de colores tapa la instrucción del paso 2 | Reportado por C |
| Baja | Mensajes viejos o contradictorios en las lecciones 8 y 9; «TOCA ? Ω» y «PULSA GIRAR» no dicen cómo llegar | Reportado por C |
| Baja | La segunda parte del test se abre sin comprobar que se jugó | Reportado por C |
| Baja | El test guarda la fecha en UTC (de noche marca el día siguiente) | Confirmado en código: `testPantalla.ts:11` |
| Baja | «Pods limpios 5» y «todo salió a la primera» aunque se pidió pista (puede ser intencional) | Reportado |
| Baja | «TÚ n/5» sube con pods perdidos por tiempo; «QUÉ REPASAR» se sale del recuadro; títulos montados | Reportado por D |
| Baja | Recargar a mitad de partida la pierde sin aviso | Reportado |
| Por confirmar | La partida saltó a RECOMPENSAS sin decir quién ganó (visto una vez, navegador lento) | No reproducido |
| Por confirmar | Carga muy lenta que volvió de 95 % a 0 % | Puede ser del navegador de prueba |

## Siguen de la ronda 1

- Los 13 errores de conocimiento (continuidad que pita a través de 470 Ω y LED, paralelo con una sola resistencia, 14 A, rango 5 a 30 mA, etc.).
- Bugs: mover las puntas en mA quema la luz (D lo repitió), quemar la luz reinicia el empuje de nivel 1, la fuente ya muestra los amperios, la pista de «Pinta y aguanta» no mira el momento. El interruptor fuera del circuito, la linterna, la pantalla de pintar y los textos no se revisaron; su código no cambió.

## Qué arreglar primero

1. «Pinta y aguanta»: que ningún plan memorizado apruebe.
2. Interruptor en «?» de «Repara la luz» y dibujos de «Lo que aprendiste».
3. Continuidad: pitar solo bajo unos 50 Ω, sin pasar por LED, y pedir la pila fuera.
4. Paralelo: una resistencia por LED, y explicarlo.
5. Mensaje al mover las puntas en mA y explicar cada término al aparecer.

## No probado

Duelo entre dos equipos, teléfono real, personas, lecciones 10 a 13 por novatos, lecciones 8 a 13 jugadas por el experto en bugs, nivel 3 y mixto jugados a mano.

El novato C marcó «Acepto participar» en el test dentro de su navegador temporal; esos registros no deben mezclarse con datos reales.
