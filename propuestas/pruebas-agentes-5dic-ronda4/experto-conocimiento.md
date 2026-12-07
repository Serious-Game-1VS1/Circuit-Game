# Auditoría de conocimiento de electrónica básica, ronda 4 (5-dic)

Revisor: profesor de electrónica básica (agente). Rama `prototipo-v2`, commit `4e2b649` (incluye `df68820`).
Método:
- Motor real con `npx tsx` (scripts en el scratchpad `r4exp/a1-a3.mts`): `medirPlaca3`, `textoLectura`, `pistaPlaca`, `pista` y `textoVeredicto` de la Ruta, y `evaluarEjercicio` de empuje.
- Navegador (375x812): práctica de nivel 3 (pods 1, 3 y 5) y lección 12.
- Lectura: `git show` de los dos commits, `lab.ts` completo, `pistaPlaca.ts` completo, `placa3.ts` (amperímetro, óhmetro y medir), `plano.ts`, `intro.ts`, `arte.ts` (pantalla de carga), `vista.ts` (CONSEJOS), `ui.ts` (tabla de colores), `chispa.ts` (mensajes) y `ejercicios.ts`/`sorteoEjercicios.ts` (linterna, fusibles y freno).

Marcas: **CONFIRMADO** = lo ejecuté, lo vi o lo calculé. **Código** = lo leí. **Opinión** = criterio docente.

---

## 1. Los arreglos de `df68820` y `4e2b649`, revisados desde la electrónica

| Arreglo | Veredicto |
|---|---|
| Linterna sin 470 Ω a 12 V (`sorteoEjercicios.ts:63`) | **Correcto.** Los tres casos que quedan dan luz «justa»: 470 Ω a 9 V da (9 − 2)/470 = 14,9 mA; 680 Ω a 9 V da 10,3 mA; 680 Ω a 12 V da 14,7 mA. Los repuestos r/10 siguen quemando (149 y 147 mA) y r×10 dan 1,5 mA. CONFIRMADO (calculado) |
| Amperímetro sobre 200 mA (`placa3.ts:576`) | **Correcto en lo esencial, con un texto falso en un caso** (N1 abajo). Lo comprobé en todos los montajes de la Ruta. LED sin R, o diodo y LED sin R: aviso, y el texto es cierto. Con R de 100 Ω o más, en serie o en paralelo: muestra la cifra (máximo 85 mA con 100 ‖ 470 Ω en la lección 12). Si las puntas quedan en paralelo con algo, el aviso de paralelo sale antes, así que el de 200 mA solo aparece cuando el aparato está en serie. CONFIRMADO (ejecutado) |
| Lección 7: quitar la R vieja (`lab.ts:148`) | **Correcto.** Con 12 V: 470 + 680 Ω en serie dan 8,7 mA («poco»); 680 Ω sola da 14,7 mA; (12 − 2)/0,015 = 667, de ahí 680 Ω. La pista de 9 V a 4,5 V («dos veces») coincide con `PILAS` = 3, 4,5, 6, 9 y 12 V. CONFIRMADO |
| Fusible menor que el consumo (`empuje.ts:204`) | **A medias** (N3 abajo): el texto ya distingue los dos casos, pero el caso «muy justo» sigue dibujando el chispazo, y «se fundió enseguida» no es cierto con 1,07 veces |
| LED al revés en la lección 2 (`lab.ts:98`) | **Arreglado.** «Ojo: su ficha solo garantiza 5 V al revés» es exacto |
| Perilla juzgada al soltar (`empuje.ts`, `girando`) | Código revisado; no cambia ningún contenido de electrónica |

## 2. Estado de lo pendiente de las rondas anteriores (una línea cada uno)

- R1-5, armar acepta de 5 a 30 mA (`ejercicios.ts:91`): **sigue**; hoy no se nota con `OFRECE`.
- R1-8, quemado con más de 30 mA: **sigue**; es una simplificación aceptable.
- R1-12, barras partidas por la mitad (`lab.ts:89`): **sigue**.
- R1-13, volver la punta roja a V en la lección «Medir corriente» (`lab.ts:130`): **sigue a medias**.
- R2-N4 / chispas dibujadas entre 20 y 30 mA (`empuje.ts:199`, `freno.ts:122`): **sigue**.
- N4, fusible3 del nivel 3 (`generador.ts:227`, `pods.ts:93`): **sigue**, y sigue sin jugarse.
- N5, con el diodo al revés la pista culpa al LED (`pistaPlaca.ts:93`): **sigue**. CONFIRMADO de nuevo. El mismo fallo aparece en la serie (N2 abajo).
- N6, «energía» por «corriente» (`pistaPlaca.ts:93, 94, 102, 121, 122, 127`): **sigue**.
- N7, «quita el cable de la barra +» midiendo Ω o continuidad sobre las barras (`placa3.ts:585`): **sigue**; el código no cambió.
- N8, fusible de 8 mA: **a medias** (N3 abajo).
- N9: **arreglado**.
- N10, «patas opuestas» del pulsador (`lab.ts:175`): **sigue**.
- N11, el hilo del fusible de 10 A más fino que el de 5 A (`arte.ts:197`): **sigue**; hoy no se ve.
- Interruptor abierto que marca 9,00 V (`lab.ts:172`): **sigue**. Es una simplificación aceptable porque el texto dice «casi toda».

No encuentro errores en los hallazgos de las rondas anteriores. Un matiz al N3 de la ronda 3: proponía «se funde el fusible», y eso solo es seguro muy por encima de 200 mA (ver N1).

---

## 3. Hallazgos nuevos, por gravedad

### N1. MEDIA: el amperímetro dice «Falta una resistencia» aunque hay una
- **Dónde:** `spike/src/engine/placa3.ts:576`.
- **Conducta:** en la lección 3 («Pintar la R») se puede pintar desde 10 Ω (`pintada.ts`: de 10 Ω a 99 kΩ). Con una R pintada de 10, 22 o 33 Ω y las puntas en el hueco del cable rojo (`+0~0,4`), el aparato dice «Pasan más de 200 mA: salta el fusible del amperímetro. Falta una resistencia.».
- **Cálculo:** (9 − 2)/(33 + 0,5) = 209 mA; con 22 Ω salen 311 mA y con 10 Ω, 667 mA. La resistencia está puesta: lo que pasa es que su valor es muy bajo. Con 47 Ω ya muestra la cifra (147,4 mA, «Le llega demasiado»).
- **Por qué está mal:**
  1. Le dice al alumno que falta una pieza que tiene delante, justo en la lección que enseña a elegir el valor.
  2. Matiz físico: un multímetro real en la escala de 200 mA, por encima de 200 mA, marca fuera de escala («1» u «OL»). Su fusible (F 200 a 500 mA) no se funde a 209 mA: las fichas de fusibles rápidos aguantan 1,5 veces su valor durante 1 hora o más. Solo se funde seguro con varias veces su valor, como en el caso del LED sin R (unos 14 A en el modelo).
  3. El mismo aparato dice «se funde su fusible» en `placa3.ts:563` y «salta el fusible» aquí. Conviene un solo término; «se funde» es el correcto para un fusible.
- **Corrección:** «Más de 200 mA: fuera de escala. Falta una resistencia o es muy pequeña (en un multímetro real se puede fundir su fusible).». Otra opción: decir «Falta una resistencia» solo si en el camino no hay ninguna R, y si la hay, «La resistencia es muy pequeña».
- **Estado:** CONFIRMADO (ejecutado, `a1.mts`).

### N2. BAJA-MEDIA: en la lección 10 (en serie), con un LED al revés, la pista no dice cuál de los dos
- **Dónde:** `cliente/src/pistaPlaca.ts:92-93`, que usan `lab.ts:231` y `lab.ts:245`.
- **Conducta:** con R de 330 Ω y dos LED en serie, girando el primer LED o el segundo, la pista, la pista tras dos fallos y el texto de COMPROBAR dicen lo mismo: «El LED no recibe energía: puede estar al revés. Tócalo y pulsa Girar.».
- **Por qué está mal:** en serie, un solo LED invertido apaga los dos, y `energia()` siempre señala el primer LED de la lista. Si el alumno gira el que estaba bien, quedan los dos al revés. Es el mismo fallo de fondo que el N5 (diodo), en otra lección.
- **Corrección:** si nada conduce y hay varias piezas con polaridad, probar a girar cada una con `corrientes3` y nombrar la que arregla el circuito («el segundo LED», «el diodo»). Si no, decir «Uno de los LED (o el diodo) está al revés: mira la pata larga y la franja».
- **Estado:** CONFIRMADO (ejecutado, `a2.mts`).

### N3. BAJA: los textos del fusible en «empuje» nivel 2 todavía no coinciden con lo que hace un fusible
- **Dónde:** `cliente/src/retos/empuje.ts:204`.
- **Conducta 1:** en el caso «muy justo» (fusible entre 1 y 1,25 veces el consumo), el texto dice «se fundiría con cualquier subida», pero `fx.salta(159, 128)` dibuja el chispazo como si se hubiera fundido. Pasa con 9 V y 470 Ω (14,9 mA) con el fusible de 16 mA (1,07 veces), y con 12 V y 680 Ω (14,7 mA) con el de 16 mA (1,09 veces).
- **Conducta 2:** «Se fundió enseguida: aguanta menos que el consumo» sale también con 9 V y 820 Ω (8,54 mA) y el fusible de 8 mA. Eso es solo 1,07 veces su valor, y un fusible real así no se funde enseguida, ni probablemente nunca. Con 680 Ω (10,3 mA) son 1,29 veces.
- **Corrección:** no llamar a `fx.salta` en el caso «muy justo». Cambiar el otro texto por «Es menor que el consumo: no sirve, acabaría fundiéndose».
- **Estado:** CONFIRMADO (`a3.mts`, todos los pares de `FUSIBLES`).

### N4. BAJA: el plano de la lección 12 pone los puntos de unión en las esquinas, no donde se separan los caminos
- **Dónde:** `cliente/src/plano.ts:43`.
- **Conducta:** los puntos se dibujan en `filas[0]`, las esquinas de arriba. En las T de la segunda rama (`filas[1]`), que es donde de verdad se separan los caminos, no hay punto. Visto en la captura de la lección 12.
- **Por qué importa:** por convención, el punto marca la unión de tres o más conductores, y una esquina no lo es. El comentario del código («nudos: ahí se separan los caminos») confirma que el punto quería ir en la T.
- **Corrección:** `fillCircle(IZQ, filas[1]!, 4).fillCircle(DER, filas[1]!, 4)`.
- **Estado:** CONFIRMADO (captura y código).

### N5. BAJA (opinión): los fusibles de 8 y 16 mA para proteger una luz
- **Dónde:** `ejercicios.ts`, `FUSIBLES = [8, 16, 25, 32, 50, 100]` (mA).
- **Por qué:** en el comercio casi no hay fusibles de 5x20 por debajo de 32 a 50 mA. En la práctica no se protege un LED con un fusible (lo protege la resistencia): el fusible protege los cables y la fuente de un corto. El reto enseña bien la regla de 1,25 a 2 veces, así que es una simplificación aceptable. Si se quiere un toque de realismo, una línea en el «¡Protegido!»: «En la vida real el fusible protege los cables; al LED lo protege la resistencia».
- **Estado:** opinión.

### N6. BAJA: «Falta una resistencia» y «salta» frente a «se funde»
Está incluido en N1: es el mismo arreglo.

---

## 4. Simplificaciones aceptables (no son errores)
- En el amperímetro, un umbral único de 200 mA en lugar de un fusible con curva de tiempo. Con el texto de N1 queda bien.
- La linterna con un fusible abierto marca 9,00 V entre los puntos 1 y 2. Con un medidor de 10 MΩ y el LED en serie, uno real marcaría unos 7,5 V. El texto de la pista ya dice «con un medidor real, casi todo» (`linterna.ts:96`).
- Lección 13: un diodo en serie como protección contra la pila al revés es una práctica real, y la franja del 1N4007 marca el cátodo. Ambas son correctas.
- «Un LED sin resistencia se quema» (CONSEJOS, `vista.ts:194`) es cierto con las pilas del juego (3 V o más).

## 5. Verificado y correcto en esta ronda
- **Lecciones 10 a 13** (cifras del motor):
  - Serie: 330 Ω da 15,1 mA por los dos LED, y (9 − 4)/330 = 15,2 mA. Con 1000 Ω da 5 mA, «Baja la resistencia».
  - Paralelo: 14,9 mA el rojo y 14,4 mA el verde, y (9 − 2,2)/470 = 14,5 mA. Con una R compartida no se aprueba.
  - Reto: 470 Ω da 13,4 mA y (9 − 0,7 − 2)/470 = 13,4 mA. Con 100 Ω da 62,7 mA, «se quema».
  - Los textos `aprendiste` y `real` de estas lecciones son correctos.
- **Plano de la lección 12:** el símbolo de la pila es correcto (placa larga y fina = +), los LED van en directa con las flechas hacia fuera, y el interruptor está solo en la rama roja. El único error son los puntos (N4).
- **Plano de «armar» nivel 3** (práctica, pod 5): interruptor, 220 Ω, 330 Ω y LED en serie. (9 − 2)/550 = 12,7 mA, correcto. La resistencia de 560 Ω del pod 1 está bien pintada (verde-azul-marrón).
- **Tabla de colores** (`ui.ts:40-62`): las cifras, los multiplicadores y las tolerancias (marrón 1 %, rojo 2 %, verde 0,5 %, azul 0,25 %, violeta 0,1 %, gris 0,05 %, oro 5 %, plata 10 %) siguen IEC 60062. Los ejemplos de 4 y 5 bandas para 470 Ω son correctos.
- **Intro, pantalla de carga, mensajes de Chispa y descripción de los niveles del menú:** sin errores de contenido.
- **Linterna en pantalla** (pod 3, falla de fusible): entre los puntos 1 y 2 marca 9,00 V. Es coherente: un fusible abierto se queda con toda la tensión.

## 6. Bugs vistos de paso (no son de conocimiento)
- **Por confirmar:** en la práctica, el rótulo «POD n DE 5» se quedó fijo sobre el multímetro de la linterna durante más de 15 s, aun después de tocar. Probablemente las animaciones de Phaser no corren en el navegador sin ventana; conviene mirarlo en un teléfono.
- La pista de la lección 7 dice «QUITAR» en mayúsculas, y el botón dice «Quitar». Es menor.

## 7. Qué no revisé
- `testAprendizaje.ts`, `porque.ts` y `mesaTextos.ts`: no cambiaron desde la ronda 3, donde se comprobaron las 12 claves.
- No jugué en pantalla freno, empuje ni armar de punta a punta: sus cifras están calculadas o vienen de rondas anteriores.
- Lecciones 10, 11 y 13 en el navegador: las revisé solo en el motor. La 12 la vi en pantalla.
- `inicio.ts` solo lo leí por grep. No revisé `carrera.ts`, `podio.ts` ni `recompensas.ts`. No ejecuté la suite.
