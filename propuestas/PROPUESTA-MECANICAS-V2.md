# Propuesta de mecánicas v2: cuatro verbos distintos

> Respuesta a la conversación con el tutor del 11-nov-2026 (defensa de avance: 14-nov). Documento de diseño: **nada está implementado**. Parte de `PROPUESTA-MECANICA-4-Y-TRIVIA.md` (misma carpeta) y la actualiza: allí se eligió «Diagnóstico» como mecánica 4; aquí se rediseñan además las mecánicas 1 y 3 (fusibles), las pestañas de zona y los dibujos.
> Prototipo jugable: `propuestas/prototipos/mecanicas-v2.html` (doble clic; sin internet). Capturas en la misma carpeta.
> **Los nombres de las mecánicas son provisionales: los decide el usuario.**

**Cómo se interpretó «además no está esa tercera mecánica».** Lectura elegida: la **mecánica de fusibles / consumo** no existe como mecánica propia; en pantalla es la misma que la de la resistencia (arrastrar una pieza al hueco rojo), y el dato que la haría distinta (cuánta corriente consume la carga) no aparece en el nivel 2: solo está en el texto del tutorial (`tutorial.ts`: «aguanta 0,7 A normales y corta los 2,5 A de la falla»). Otras lecturas posibles: (b) la «Pieza muerta» (medir continuidad y cambiar la pieza), que es la tercera del nivel FÁCIL y puede no salir en una partida porque se sortean 3 de 4 familias; (c) la mecánica de **medir** que se acordó el 28-oct («multímetro + check» como flujo de la mecánica 1), que hoy es solo herramienta. La propuesta cubre las tres: (a) en la mecánica 3, (b) y (c) dentro de la mecánica 4.

---

## 1. Diagnóstico (8 líneas)

1. Verbos reales hoy: **arrastrar una pieza al hueco** (Resistencia LED, 2 LED, Fusible, Fusible por tamaño, Combinar, Divisor, Protegido, Colores, Pieza muerta) y **cablear la protoboard** (Luces, Interruptor, Placa EXP.). Medir existe, pero nunca es el objetivo.
2. Resistencia y fusible comparten pantalla, gaveta de 3 tarjetas, hueco rojo, CHECK y luz: solo cambia la etiqueta (Ω o A). Por eso el usuario ve «la misma mecánica».
3. En el fusible de nivel 2 el jugador ve «9 V» y tres fusibles en **amperios**: no hay ningún dato en amperios con qué compararlos (el multímetro mide voltios y continuidad; la corriente solo está en el tutorial). Se adivina.
4. El multímetro da la pista con palabras («Nada / Parte / Toda»), no enseña a razonar V = I·R.
5. Las 4 pestañas de zona (Radar, Cabina, Turbina, Reactor) son decorativas: el nombre sale del número de zona (`generador.ts`, `nombre: ZONAS[zona]`), no de la mecánica; por eso en «Turbina» puede salir «Enciende el LED».
6. Las pestañas no dejan explorar: solo las zonas dañadas se abren, así que llevan directo al problema (`sprites.ts`, `pestanasArte`).
7. Varias piezas no se reconocen: el motor es el ícono de turbina (`sprites.ts`: «el kit no trae motor»), el interruptor es una cajita, las baterías de 3,7 y 12 V usan un ícono genérico, el calefactor parece una rejilla.
8. Conclusión: hacen falta **verbos distintos** y que cada mecánica muestre el dato que se necesita para razonar.

---

## 2. Cuatro mecánicas con verbos distintos

Progresión para un novato (orden de aparición en una partida y en Aprender):

| # | Nombre provisional | Verbo | Concepto | Nivel FÁCIL → NORMAL → EXPERTO |
|---|---|---|---|---|
| 1 | **Enciende** | Elegir y **combinar** resistencias | Ley de Ohm, serie | 1 R → 2 R en serie → código de colores |
| 2 | **Placa** | **Cablear** | Circuito cerrado, serie/paralelo, protoboard | Luces → Motor + interruptor → Placa EXP. |
| 3 | **Protege** | **Medir corriente** y elegir el fusible | Corriente, consumo, fusible F/T | Rótulo → amperímetro → motor con arranque |
| 4 | **Diagnóstico** | **Medir y señalar** la pieza averiada | V = I·R, serie, abierto/corto | Abierta → en corto → valor equivocado |

Reglas del duelo comunes (sin cambios): enfriamiento 2/4/8 s, medir cuesta 3 / 3,75 / 4,5 s en competitivo, sabotajes, el árbitro decide.

### 2.1 Mecánica 1 «Enciende» (la actual, con variación real)

- **Verbo:** elegir resistencias y **combinarlas** para llegar a una corriente; la diferencia visible con el fusible es que aquí el LED **cambia de brillo en vivo** al soltar la pieza y hay **más de un hueco** desde el nivel 2.
- **Qué ve y hace:** FÁCIL: batería, un hueco, un LED y una **barra de brillo** (poco · correcto · demasiado · se quema) que se mueve al soltar la pieza (el árbitro ya devuelve la aguja; hoy solo se ve tras CHECK). NORMAL: dos huecos en serie y piezas de 100, 220 y 470 Ω; hay que **sumar** (220 + 220 = 440 Ω) para quedar en 10-20 mA. Variante «dos LED en serie» (a la resistencia le quedan V − 4 V). EXPERTO: lo mismo, con resistencias solo por bandas.
- **Enseña** ([AT]): el LED trabaja con unos 2 V y, con una pila de más tensión, necesita una resistencia en serie; «a mayor resistencia, menor intensidad»; el código de colores (1.ª y 2.ª banda = cifras, 3.ª = ceros: rojo-rojo-rojo = 2200 Ω). Ohm y serie: [TE] lecciones 4-5.
- **Gana / falla:** igual que hoy, con los umbrales del motor (`ledLabel`, `circuit.ts`): menos de 10 mA «poco», 10-20 mA «correcto», 20-30 mA «demasiado», más de 30 mA «se quema».
- **Duelo:** igual; el rival recibe otra batería.
- **Cambios:** cliente: barra de brillo previa (con el veredicto que ya trae el árbitro al probar; sin revelar nada antes) y dibujo de 2 huecos. Árbitro: familia nueva `serie2` (dos huecos; jugada «220+220»), muy parecida a `combinar`, que ya existe. Protocolo: aditivo (`TestMsg.pieza = "220+220"`), **cabe en v2**.

```
+--------------------------------+
| ENCIENDE EL LED (10 a 20 mA)   |
|  [9V]--[ 220 ]--[  ?  ]--(LED) |
|  brillo: [poco|CORRECTO|dem|X]  |
|          ^ ahora: poco          |
|  gaveta: [100] [220] [470]     |
|                    [CHECK]     |
+--------------------------------+
```

### 2.2 Mecánica 2 «Placa» (cablear; se mantiene)

- **Verbo:** colocar piezas y **unir con cables** en la protoboard.
- **Qué cambia:** solo legibilidad: motor e interruptor reconocibles (sección 4), rótulos de fila/columna claros y un enunciado con la meta («si una luz se funde, la otra sigue»). La Placa EXP. queda como nivel EXPERTO.
- **Enseña:** circuito cerrado, serie y paralelo, protoboard ([TE] lecciones 4, 6 y 13: filas conectadas, rieles + y −).
- **Cambios:** solo cliente (sprites y textos). **Cabe en v2** sin tocar nada del árbitro.

### 2.3 Mecánica 3 «Protege» (fusibles rediseñados)

**Problema que resuelve:** hoy el jugador compara amperios del fusible con voltios de la batería. Solución: **el jugador siempre ve o mide la corriente de la carga**, en amperios, antes de elegir.

- **Verbo:** **medir la corriente** (amperímetro en serie, en el hueco del fusible) y elegir el fusible que **aguanta lo normal y corta la falla**. Es lo que el multímetro real exige: la corriente se mide abriendo el circuito y poniendo el medidor en serie (`REFERENCIAS-ELECTRONICA.md` §B.iv; [TE] lección 5).
- **Qué ve y hace, por nivel** (los 3 ejemplos del prototipo):
  1. FÁCIL «Lee el rótulo»: foco de 6 V con placa de datos `Consumo 0,4 A · En corto 2 A`. Fusibles 0,25 A, 0,5 A y 3 A. Correcto 0,5 A (0,25 se funde al encender; 3 A no corta los 2 A).
  2. NORMAL «Mide la corriente»: calefactor de 12 Ω a 9 V **sin rótulo**. El jugador arrastra el **amperímetro** al hueco: lee **0,75 A** y ve la cuenta «9 V ÷ 12 Ω = 0,75 A». Luego «Probar la falla» (el cable se pela y la resistencia baja a 3 Ω): lee **3,0 A**. Fusibles 0,5, 1 y 5 A. Correcto 1 A.
  3. EXPERTO «Motor que arranca»: motor de 12 V, gira con **1,5 A**; al arrancar (rotor quieto) pasa **4 A** durante 0,3 s; trabado, los 4 A no bajan. Fusibles **2 A F**, **2 A T** y **10 A T**. Correcto 2 A T (el F se funde al arrancar; el de 10 A no corta el motor trabado).
- **Cómo se identifica cada fusible (dibujo distinguible, sin leer texto pequeño):** cartucho de vidrio con **tapas grises** (como los cartuchos de vidrio que ya dibuja el nivel 3: `arte.ts`, `fusibleGraf`) y **filamento de grosor creciente** con los amperios (≤ 0,5 A hilo de 1 px; 1-2 A 2 px; 3-5 A 3 px; ≥ 10 A 4 px; **propuesta de dibujo**: hoy el nivel 2 solo distingue fino/medio/grueso para 0,5/1/3 A). **No hay código de color por amperaje en los cartuchos de vidrio reales**: solo en los fusibles de cuchilla de coche (beige 5 A, rojo 10 A, azul 15 A, amarillo 20 A, verde 30 A…; `colores.ts`, `REFERENCIAS-ELECTRONICA.md` §B.ii), cuyos amperajes no coinciden con los de estos ejemplos (0,25 a 10 A), así que aquí no se usa color. El fusible **T** lleva el hilo en **espiral** y una «T» grande al lado; el **F**, hilo recto. El valor («0,5 A») va siempre en texto grande **debajo** de la pieza.
- **Enseña:** qué es el consumo (corriente), I = V ÷ R, que el fusible es el punto débil a propósito, F rápido frente a T lento ([AT] no trata fusibles; datos de fusibles: `REFERENCIAS-ELECTRONICA.md` §B.ii, fuentes RS Components y uelectronics).
- **Gana / falla:** fusible ≤ consumo → «se funde al encender» (poco); fusible ≥ falla → «no protege: se quema la carga»; F con arranque → «se funde al arrancar». Igual que el motor actual (`pods.ts`, `evaluar` de `fusible`/`fusible3`).
- **Duelo:** medir corriente cuesta lo mismo que medir hoy (3 s en competitivo). Sabotaje «sin pista» oculta la cuenta y deja solo el número.
- **Cambios:**
  - **Antes del 14-nov, solo cliente:** en `fusible` (nivel 2) pintar el rótulo `Consumo 0,7 A · En falla 2,5 A` (son constantes públicas: ya están en el tutorial) y los fusibles con tapas de color y grosor. En `fusible3` el rótulo ya llega del árbitro (`ZonaView.fija`: «Consumo 0,9 A», «Motor 1,8 A»).
  - **Después:** modo **CORRIENTE** del multímetro: `ModoMedir` pasa a admitir `"corriente"` y `Medida` trae `amperios`. Es aditivo (**cabe en v2**), pero un árbitro viejo rechaza el modo: cliente y árbitro se publican juntos. El motor ya calcula la corriente (`solve` devuelve `amps`).

```
+--------------------------------+
| PROTEGE EL CALEFACTOR          |
|  [9V]--[ hueco ]--[CALEF 12 ]  |
|           ^ arrastra aqui el   |
|           AMPERIMETRO          |
|  Normal: 0,75 A  (9 V / 12 Ω)  |
|  Falla:  3,00 A  (9 V / 3 Ω)   |
|  [=-=]0,5A [=-=]1A  [=-=]5A    |
|  hilo fino  medio   grueso     |
|                     [PROBAR]   |
+--------------------------------+
```

### 2.4 Mecánica 4 «Diagnóstico» (recomendada: la nombró el tutor)

- **Verbo:** **medir y señalar**. No se arrastra nada: el circuito ya está montado y no funciona bien.
- **Qué ve y hace:** un circuito en serie de 3 a 5 piezas (batería, interruptor, resistencias, LED). Modo **MEDIR**: toca una pieza y el multímetro da los **voltios** que caen en ella (en números, con aguja). Modo **MARCAR**: toca la pieza averiada. Presupuesto de medidas (práctica) o tiempo (duelo).
- **Niveles** (los 3 del prototipo, con V = I·R exacto; el LED cae 2 V por convención del juego):
  1. FÁCIL «Pieza cortada»: 9 V, interruptor, R 470 Ω, LED. La R está abierta: no pasa corriente y **toda la batería (9 V) aparece en ella**; las demás marcan 0 V. Sana daría 14,9 mA (R 7,0 V).
  2. NORMAL «Pieza en corto»: 9 V, R1 220, R2 470, LED. R2 en corto: I = 7 ÷ 220 = 31,8 mA (LED **se quema**: más de 30 mA); R1 7,0 V; **R2 0 V**. Sano: 10,1 mA, R1 2,2 V, R2 4,8 V.
  3. EXPERTO «Valor equivocado»: igual, pero R2 rotulada 470 es de **4,7 kΩ** (bandas amarillo-violeta-**rojo**). I = 7 ÷ 4920 = 1,42 mA (LED «poco», menos de 10 mA); R1 0,31 V; R2 6,69 V. Hay que calcular lo esperado (2,2 y 4,8 V) y ver que R2 se lleva de más; confirmar con las bandas.
- **Enseña:** ley de Ohm aplicada (V = I·R en cada pieza), suma de tensiones en serie (las caídas suman la batería), qué es un circuito abierto y un corto, procedimiento de un técnico (medir antes de cambiar). Absorbe la «Pieza muerta» (continuidad) como caso FÁCIL alternativo.
- **Gana / falla:** marcar la averiada repara; marcar una sana = fallo (enfriamiento 2/4/8 s y «pieza sana cambiada» en el podio). Adivinar entre 4 piezas cuesta hasta 3 fallos (2 + 4 + 8 = 14 s); medir 2 veces cuesta 6,75 s: medir conviene.
- **Duelo:** ambos reciben circuitos equivalentes (mismo número de piezas y tipo de avería, distinta posición y valores).
- **Cambios:** cliente 3-4 días (pantalla de circuito fijo, modo marcar, contador); árbitro 2-3 días (generador de averías: `abierto` ya existe; añadir `corto` y `valor`; validar una sola respuesta); bot 1 día. Protocolo: familia `diagnostico`, piezas en `ZonaView.cadena` (existe), medir con `MedirMsg` y puntos `t1..tn` (existe en Pieza muerta), marcar con `TestMsg.pieza = "marcar:3"`. **Cabe en v2**; cliente y árbitro se publican juntos.

```
+--------------------------------+
| DIAGNOSTICO  Nivel 2  Medidas 2|
|  (+)9V--[R1 220]--[R2 470]--+  |
|  (-)---------------(LED)****+  |
|   LED SE QUEMA (31,8 mA)       |
|  [ MEDIR ]  [ MARCAR ]         |
|  R1: 7,00 V    R2: 0,00 V      |
|  Pista: sana, R2 marcaria      |
|  I x R = 10,1 mA x 470 = 4,8 V |
+--------------------------------+
```

---

## 3. Las 4 pestañas de zona

| Opción | Qué es | Pro | Contra |
|---|---|---|---|
| A. Quitarlas | Una sola vista por pod | Cero confusión; menos UI | Se pierde la idea de «nave con secciones» (pods 4-5 con varias zonas necesitan otro selector) |
| B. Indicador sin navegar | Fila de 4 luces (✔ / ! / gris) con el **ícono de la mecánica** (LED, placa, fusible, lupa), no de la sección; se pasa sola a la siguiente zona al reparar | Solo cliente; quita la mentira «estás en el motor» | Sigue sin decisión del jugador |
| C. Cada pestaña = un subcircuito real | Radar = luces (Enciende), Turbina = motor (Placa), Reactor = calefactor (Protege), Cabina = Diagnóstico; el nombre sale de la mecánica | La sección y lo que se ve coinciden | Requiere árbitro (asignar zona por familia) |
| D. Fusionar con Diagnóstico | En pods 4-5 la nave «no arranca»: el jugador mide en los bornes de cada sección para hallar cuál falla, y solo entonces entra a repararla | Da sentido a las pestañas y a buscar el problema (lo que pidió el usuario) | Es la más cara; depende de que la mecánica 4 funcione |

**Recomendación: B ahora, C + D después.** Antes del 14-nov, B es solo cliente y quita la confusión (el ícono dice qué mecánica es; el nombre «Turbina» deja de prometer un motor). Después, C asigna cada mecánica a su sección (2 h de árbitro: `nombre` por familia en `generador.ts`) y D, si Diagnóstico funciona, convierte las pestañas en el primer paso de buscar la avería. Así las pestañas pasan de decorado a decisión.

---

## 4. Diseño de componentes

Tamaños del kit (`propuestas/LEEME.md`; se dibuja ×4): cargas 14×14, resistencia 18×14, batería 22×32, ícono HUD 11×11. Contorno `#140f1f` de 1 px, colores planos, sin texto pequeño dentro (el valor va en el rótulo de abajo).

| Pieza | Tamaño | Cómo debe verse (rasgos que la distinguen) | Símbolo esquemático (para Aprender) | Estados |
|---|---|---|---|---|
| **Motor** | 14×14 | Lata cilíndrica gris vista de lado (10×8), **eje** de 3 px saliendo a la derecha con una **hélice/bandera** de 2 colores, dos bornes abajo (punto rojo + y negro −) | Círculo con «M» | quieto, gira (3 cuadros de la hélice), trabado (humo), quemado |
| **Interruptor** | 14×14 | Base negra, **palanca** metálica con perilla roja; abierto: palanca a 30° con hueco visible entre contactos; cerrado: palanca plana tocando el contacto | Línea con un tramo levantado (abierto) o recto (cerrado) | abierto, cerrado |
| **Pulsador** | 14×14 | Botón redondo rojo sobre base cuadrada con 2 patas | Línea con «T» invertida sobre el hueco | suelto, pulsado |
| **Calefactor** | 14×14 | **Espiral** (resistencia en zigzag de 3 vueltas) dentro de un marco; el hilo pasa de gris a naranja y amarillo; 2 ondas de calor arriba al encender | Rectángulo (resistencia) con flecha de calor | frío, tibio, caliente, rojo vivo, quemado (hilo cortado y humo) |
| **Foco** | 14×14 | Bombilla redonda de vidrio con **rosca** abajo y **filamento** en «M»; nada de patas | Círculo con una «X» dentro | apagado, tenue, encendido, brillante, fundido (filamento roto) |
| **LED** | 14×14 | Cúpula con **lado plano** (cátodo) y **dos patas, la larga** = ánodo (+); color del LED en la cúpula | Triángulo con barra y 2 flechas salientes | apagado, poco, correcto, demasiado (los umbrales del motor) |
| **LED quemado** | 14×14 | Cúpula **gris oscura** con grieta negra de 1 px, punta ennegrecida y una voluta de humo de 2 px; patas iguales que el LED | El mismo con una «X» | quemado |
| **Fusible nivel 2** | 14×14 (cartucho 12×6 centrado) | Vidrio claro, **tapas grises** y **hilo de grosor creciente con los amperios** (propuesta: ≤ 0,5 A 1 px; 1-2 A 2 px; 3-5 A 3 px; ≥ 10 A 4 px); fundido = hilo cortado y vidrio ahumado | Rectángulo con una línea que lo atraviesa | sano, fundido |
| **Fusible F / T** | 14×14 (5×20) o 22×14 (6,3×32) | F: hilo **recto**; T: hilo en **espiral** (3 vueltas) y «T» grande en el rótulo | Igual que el fusible | sano, fundido |
| **Batería 3,7 V** | 22×32 | Pila **cilíndrica 18650** vertical, envoltura verde, polo + saliente arriba | Dos rayas (larga +, corta −) | una |
| **Batería 4,5 V** | 22×32 | Petaca plana con **dos láminas** de latón arriba (una larga, una corta) | Igual | una |
| **Batería 9 V** | 22×32 | Rectangular con **broche** de dos bornes (hexágono y círculo) arriba | Igual | una |
| **Batería 12 V** | 22×32 (o 30×24) | **Caja** de batería de plomo, más ancha que alta, dos bornes gruesos rojo y negro, asa | Varias celdas (3 pares de rayas) | una |

```
 Motor         Interruptor (abierto / cerrado)   Calefactor     Foco         Fusible T
 .-----.==o>        o   /                          |/\/\/|       .-.        [==@@@==]
 |  M  |           =o  o=     =o----o=              |\/\/\|      ( M )       T 2 A
 '-+-+-'                                            ~ ~ ~        |=|
   + -                                                           '-'
```

---

## 5. Plan por fases

| Fase | Qué | Dónde | Días | Cuándo |
|---|---|---|---|---|
| 0 | Este documento y el prototipo HTML; mostrarlo al comité | Papel | hecho | **Antes del 14-nov** |
| 1 | Rótulo de consumo en el fusible de nivel 2 + fusibles con color y grosor; pestañas como indicador (opción B) con ícono de mecánica; sprites de motor e interruptor | **Solo cliente** | 1,5 a 2 | **Antes del 14-nov, solo si hay margen** (sin árbitro, sin protocolo) |
| 2 | Resto de sprites (calefactor, foco, baterías 3,7 y 12 V, LED quemado); barra de brillo previa en Enciende | Solo cliente | 2 | 16-20 nov |
| 3 | Diagnóstico en Práctica y Jugar solo (motor compartido, sin publicar la VM), con tutorial de 1 min | Cliente + motor | 5 a 6 | 23-30 nov |
| 4 | Modo CORRIENTE (Protege nivel 2-3), `serie2` en Enciende, zonas por familia (opción C) | Árbitro + cliente juntos | 3 a 4 | 1-5 dic |
| 5 | Diagnóstico en el duelo y pestañas como búsqueda (opción D); despliegue | Árbitro + cliente juntos | 3 a 4 | Antes del R2 (11-dic) si hay margen; si no, enero |

**Total:** 15 a 18 días. Antes del 14-nov **no se toca el árbitro, el protocolo ni lo publicado**.

**Riesgos:** (1) fases 4-5 tocan el árbitro cerca del R2 y del piloto con estudiantes; si se aprietan, quedan en Práctica y Jugar solo. (2) El rótulo «En falla 2,5 A» hace el fusible de nivel 2 casi directo; es intencional en FÁCIL/NORMAL (se aprende la regla), la dificultad sube con medir y con el arranque. (3) Diagnóstico con números exige cálculo mental; si el piloto muestra que frustra, el nivel 1 se queda en «Nada / Parte / Toda». (4) Cambiar sprites rompe capturas del documento del comité. (5) Otro agente edita `cliente/src` en paralelo: la fase 1 debe coordinarse.

**Preguntas abiertas (tutor y usuario):**
1. ¿Diagnóstico cuenta como la cuarta mecánica, o el tutor espera también la trivia como mecánica aparte?
2. ¿Se acepta mostrar números (voltios y amperios con decimales) a un principiante, o solo en NORMAL y EXPERTO?
3. Fusibles: ¿bastan los cartuchos de vidrio (tapas grises, amperaje impreso y hilo más grueso a más amperios, propuesta de dibujo), o el tutor prefiere los de cuchilla de auto, donde el color sí es el amperaje real (pero sus valores empiezan en 3-5 A)?
4. Pestañas: ¿opción B para la defensa y C/D después, o quitarlas del todo (A)?
5. Nombres de las cuatro mecánicas (los provisionales son Enciende, Placa, Protege y Diagnóstico) y de las zonas de la nave.

---

## 6. Fuentes consultadas

- [AT] areatecnologia, «Electrónica básica»: https://www.areatecnologia.com/TUTORIALES/ELECTRONICA%20BASICA.htm — útil para un novato: resistencias fijas y «a mayor resistencia, menor intensidad»; código de colores (1.ª y 2.ª banda cifras, 3.ª ceros; rojo-rojo-rojo = 2200 Ω); LED: un solo sentido, patilla larga al +, trabaja con menos de 2 V y con una pila mayor necesita resistencia en serie; potenciómetro y divisor de tensión. No trata fusibles, multímetro ni serie/paralelo. Se descartó para principiantes: transistor, relé, Darlington, NTC/LDR, temporizador RC.
- [TE] tallerelectronica, «Curso básico de electrónica desde cero»: https://tallerelectronica.com/curso-basico-de-electronica-desde-cero/ — es un índice de 93 videos; útil el orden: código de colores (3), Ohm + serie + protoboard + multímetro (4-5), paralelo (6), mixto (7-8), condensadores y LED (12), planos en protoboard (13), potencia (34). La página no trae explicaciones ni números; no menciona fusibles ni continuidad.
- Datos de fusibles (F/T, 5×20 y 6,3×32, colores de cuchilla) y uso del multímetro (corriente en serie, continuidad sin energía): `cliente/REFERENCIAS-ELECTRONICA.md` §B.ii y §B.iv (búsquedas previas: RS Components, uelectronics, elaborate.uca.es, libretexts).
- Código leído: `spike/src/engine/pods.ts`, `generador.ts`, `protocol.ts`, `arbiter.ts` (l. 543), `cliente/src/vista.ts`, `sprites.ts`, `multimetro.ts`, `tutorial.ts`; `documentacion-comite/DOCUMENTO-COMITE.md` §1.3-1.6.

*Veredictos del LED con los umbrales del motor (`ledLabel`):* 14,9 mA y 10,1 mA → correcto; 31,8 mA → se quema (> 30 mA); 1,42 mA → poco (< 10 mA). En el prototipo el LED quemado no cambia el reparto de tensiones (el motor tampoco lo modela: solo lo etiqueta).

*Cálculos verificados dos veces:* 7 ÷ 470 = 14,9 mA; 7 ÷ 690 = 10,14 mA → 2,23 V y 4,77 V; 7 ÷ 220 = 31,8 mA → 7,0 V; 7 ÷ 4920 = 1,423 mA → 0,313 V y 6,687 V (suman 7,0 V + 2 V del LED = 9 V); 6 ÷ 15 = 0,4 A y 6 ÷ 3 = 2 A; 9 ÷ 12 = 0,75 A y 9 ÷ 3 = 3 A; 12 ÷ 8 = 1,5 A y 12 ÷ 3 = 4 A.
