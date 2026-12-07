# Ideas: cables de la placa y pod de dos resistencias

11-nov-2026 · tras la reunión con el tutor (12-nov) · demo 14-nov · **solo ideas, nada implementado**

Prototipo jugable de la idea A recomendada: `propuestas/prototipos/cables-placa.html` (se abre con doble clic, sin red).

---

## Lo que hay hoy (resumen del código)

**Placa nivel 1 (Cabina/Turbina)** — `cliente/src/tablero.ts` + lógica pura en `cliente/src/placa.ts`
- El cable une **bornes de pieza o rieles** (`Cable {a, b}` con puntos `"f,c"`, `"+"`, `"-"`). Se dibuja recto con codos de 90° (`rutas()` elige la ruta que menos cruza).
- Para crearlo se arrastra (con imán de 36 px, `destinoSoltar`) o se toca origen y luego destino. Ya hay vista previa (`dibujarPrevia`).
- **Quitar:** un toque corto sobre el cable lo borra **al instante** (`soltar` → `quitarCable`). Pero cerca de una casilla (< 18 px) manda la casilla y a < 26 px de cada extremo el cable no se puede tocar (`cableEn`). En la captura 23 los cables pasan pegados a las luces, así que el toque cae en la pieza y la **selecciona**. Por eso no se ve cómo quitar un cable.
- Una pieza puesta no se puede arrastrar. Con «Quitar» vuelve a la gaveta y **pierde sus cables** (`quitarPieza`).

**Placa EXP nivel 3** — `cliente/src/tablero3.ts` + `cliente/src/placa3.ts`
- El cable une **agujeros de tiras** (como un protoboard real). Las piezas sí se arrastran a otra ranura, pero los cables se quedan en sus agujeros, igual que en la vida real.
- Tocar un cable también lo borra al instante (línea ~245), salvo encima de un agujero libre.

**Ninguna de las ideas de cables toca el árbitro ni el protocolo:** el cliente sigue mandando la misma lista de cables o el mismo montaje.

---

## A. Ideas para que los cables se muevan mejor

### A1. Tocar un cable lo selecciona: resaltado, dos asas y botón ✕

```
  (+)━━━━━━━━━━━●(asa)        Toque 1 en el cable: brillo cian,
   ┃            ╲               asas blancas en los extremos y ✕ rojo
   ┃         [ ✕ ]              en el centro.
   ┃                           Toque 2 en ✕: se quita.
                               Toque fuera: se deselecciona.
```
- **Para el jugador:** nunca borra un cable sin querer y ve con claridad cómo quitarlo. El aviso dice «Arrastra un asa o pulsa ✕».
- **Cliente:** `tablero.ts` (estado `selCable`, dibujar el resalte y el ✕ en `marcar()`, cambiar `soltar()` para que el toque seleccione en vez de borrar). En `placa.ts`, ampliar `cableEn` para que el cable también se pueda tocar cerca de sus extremos. Lo mismo en `tablero3.ts` para la Placa EXP. Ajustar los tests de `placa.test.ts` y `tablero3` que esperan el borrado al tocar.
- **Árbitro/protocolo:** no.
- **Esfuerzo:** 0,5 día en nivel 1 y +0,3 día en la Placa EXP.
- **Riesgo antes del 14:** bajo y localizado. Cambia un gesto que conoce el tutorial: revisar los textos de `tutorial.ts` y `vista.ts` («Tócalo para quitarlo» → «Tócalo y pulsa ✕»).

### A2. Arrastrar un asa para reconectar el cable (y soltarla fuera para quitarlo)

```
  antes:  (+)━━━━━━━━━●[L1+]           después:  (+)━━━━━━━━━━━━━━━●[L2+]
                       ↑ asa arrastrada →→→ hoyo imán (aro verde) ↗
          soltar fuera de la placa = cable quitado
          soltar en un sitio que no sirve = el cable vuelve (con aviso)
```
- **Para el jugador:** corrige un cable sin borrarlo ni rehacerlo, como se mueve la punta de un cable dupont. Reutiliza el imán y los destinos verdes que ya existen.
- **Cliente:** `placa.ts` añade `moverExtremo(cables, i, "a"|"b", nuevo)`, que valida con `destinoValido` y rechaza duplicados. `tablero.ts` añade un nuevo tipo de arrastre `extremo` en `bajar/mover/soltar` y reutiliza `dibujarPrevia`. Las asas solo se ven con el cable seleccionado (A1), así no chocan con «arrastrar desde un borne crea un cable». En nivel 3, igual con `hoyoLibre`.
- **Árbitro/protocolo:** no (sale el mismo `ev.cambio(cables)`).
- **Esfuerzo:** 0,5–1 día, contando A1.
- **Riesgo antes del 14:** medio-bajo. Añade un estado más al arrastre, que hoy tiene muchos casos (pieza de la gaveta, toque-toque, multímetro).

### A3. Al mover una pieza, sus cables la siguen (solo nivel 1)

```
   (+)━━━━━┓               (+)━━━━━━━━━━━━┓
           [L1]   ──arrastre──►            [L1]   los dos cables siguen
   (−)━━━━━┛                (−)━━━━━━━━━━━━┛      unidos a sus bornes
```
- **Para el jugador:** reacomoda la placa sin perder lo cableado. Hoy solo puede «Quitar», y entonces pierde los cables.
- **Cliente:** `placa.ts` añade `moverPieza(puestas, cables, carga, nuevaRanura)`, que pasa cada extremo del borne viejo al nuevo (unas 6 líneas; está probada en el prototipo). `tablero.ts`: hoy el arrastre de una pieza puesta no existe (`d.pieza` solo selecciona). Hay que añadirlo con un fantasma, que ya existe en `arrastrable`.
- **Nivel 3:** **no** se recomienda. Allí los cables van en agujeros, como en un protoboard real, y mover la pieza **debe** dejarlos (eso también enseña).
- **Árbitro/protocolo:** no.
- **Esfuerzo:** 1 día.
- **Riesgo antes del 14:** medio. Compite con el toque que selecciona la pieza y con la medición (multímetro activo + tocar una pieza = medir).

### A4. Cables que cuelgan y se balancean («física simple»)

```
   (+)●                    ●[L1]     curva cuadrática que cae por su peso;
       ╲__              __╱          el punto de control es una masa con
          ‾‾‾‾‾‾‾‾‾‾‾‾‾‾             muelle: al soltar o mover, se mece un poco
```
- **Para el jugador:** parecen cables de verdad. Es lo que más se nota en la demo.
- **Cliente:** cambiar `rutas()/candidatas()` en el dibujo por una curva (o curvar solo los tramos), cambiar `cableEn` para que toque sobre la curva (muestras de la curva) y animar en `update`. Hoy la placa solo se repinta en `pintar()`, sin bucle por fotograma.
- **Riesgo:** con curvas se pierde la regla actual de que el cable no tape las piezas (`pinesTocados`). En el 4×4, con 4–6 cables, las curvas se cruzan sobre las luces y tocar se vuelve ambiguo. Hay que retocar los tests de rutas.
- **Árbitro/protocolo:** no.
- **Esfuerzo:** 1,5–2 días. **Riesgo antes del 14:** alto (visual + toque).
- **Variante barata (0,3 día, riesgo bajo):** curvar **solo la vista previa** mientras se arrastra (cuelga del dedo) y dejar rectos los cables puestos.

### A5. (Ya existe casi todo) Hoyo imán, vista previa y colores por rol
El imán (`RADIO_ENGANCHE = 36`), los destinos en verde, la muesca cian en el riel y los colores rojo, azul y amarillo (`colorCable`) **ya están**. Mejora menor: un pequeño «clic» visual (escala 1→1,2→1) y el sonido de `audio.ts` al enganchar. Son 0,2 días con riesgo muy bajo.

### Tabla A

| Idea | Qué gana el jugador | Archivos | Árbitro | Días | Riesgo antes del 14 |
|---|---|---|---|---|---|
| A1 Tocar = seleccionar + ✕ | Quitar claro, sin borrados accidentales | tablero.ts, placa.ts, (tablero3.ts), tests, textos | No | 0,5 (+0,3 N3) | **Bajo** |
| A2 Asas para reconectar | Corregir sin rehacer | placa.ts, tablero.ts, (tablero3.ts) | No | 0,5–1 | Medio-bajo |
| A3 La pieza arrastra sus cables | Reacomodar sin perder cables | placa.ts, tablero.ts | No | 1 | Medio |
| A4 Cables curvos con muelle | «Parecen cables» | placa.ts (rutas/cableEn), tablero.ts, tablero3.ts | No | 1,5–2 | **Alto** |
| A4' Solo la previa curva | Arrastre más vivo | tablero.ts (`dibujarPrevia`) | No | 0,3 | Bajo |
| A5 «Clic» al enganchar | Respuesta al soltar | tablero.ts, audio.ts | No | 0,2 | Muy bajo |

El prototipo `cables-placa.html` junta A1 + A2 + A3 + A4 para que el usuario y el tutor **prueben la sensación** antes de decidir.

---

## B. Pod nuevo: colocar DOS resistencias

### Qué existe ya (para no repetir)
- **`combinar`** (nivel 2): LED con dos resistencias de 220 Ω. El jugador **elige un montaje** («Una sola / En serie / En paralelo»); no coloca piezas.
- **`divisor`** (nivel 2, Reactor, captura 24): R1 viene **fija e impresa**, el jugador elige solo R2 y la salida va a un pin de Arduino (correcto entre 4,0 y 5,0 V; más de 5,5 V se quema).
- **`protegido`**: R + diodo + LED, con una sola R a elegir.
- **Placa EXP nivel 3: la plantilla `dosR` ya existe** («Con dos resistencias, enciende el LED», `spike/src/engine/placa3.ts` ~l.261). Se resuelve en la placa libre, en serie o en paralelo, con valores E12. Es la versión experta; lo nuevo sería la versión **guiada de nivel 2** con dos huecos.

### Modelo de cálculo (el del árbitro, `circuit.ts`)
Batería con 0,5 Ω internos, LED rojo con caída de 2 V. Resultado: poco < 10 mA ≤ **correcto ≤ 20 mA** < demasiado ≤ 30 mA < se quema.
I = (V − 2) / (R_eq + 0,5). Serie: R_eq = R1 + R2. Paralelo: R_eq = R1·R2/(R1+R2).
Todas las cifras están **calculadas dos veces**, a mano y con un script que replica el modelo, y se comprobaron con la batería al ±5 % (`MARGEN` del generador). Cada gaveta tiene **una sola** combinación correcta.

### B1. «Una sola no alcanza»: dos resistencias en serie con el LED
Batería **12 V**. Gaveta: **100 Ω, 470 Ω, 1000 Ω** (cada pieza se usa una vez).

| Par en serie | R_eq | I (11,4 / 12 / 12,6 V) | Resultado |
|---|---|---|---|
| **100 + 470** | 570 Ω | 16,5 / **17,5** / 18,6 mA | **correcto** |
| 100 + 1000 | 1100 Ω | 8,5 / 9,1 / 9,6 mA | poco |
| 470 + 1000 | 1470 Ω | 6,4 / 6,8 / 7,2 mA | poco |

Lo que enseña: con 470 Ω sola el LED recibiría (12−2)/470,5 = **21,3 mA, demasiado**. Sumar 100 Ω en serie lo baja a 17,5 mA. **En serie las resistencias se suman.**

```
  [12V]──┤ HUECO 1 ├──┤ HUECO 2 ├──▶|── LED ──┐
     └───────────────────────────────────────┘
  Gaveta:  [100 Ω]  [470 Ω]  [1000 Ω]
  Medidor: tensión en R1, en R2 y en el LED; dial en el LED
```
Multímetro: en serie V_R1 + V_R2 = 12 − 2 ≈ **10 V**. Con 100 + 470 Ω: V_100 = 0,0175·100 = **1,75 V** y V_470 = 0,0175·470 = **8,24 V**. El dial del LED marca verde, ámbar o rojo, como en el resto de familias.

### B2. «Dos caminos dejan pasar más»: dos resistencias en paralelo
Batería **6 V**. Gaveta: **220 Ω, 470 Ω, 1000 Ω**.

| Par en paralelo | R_eq | I (5,7 / 6 / 6,3 V) | Resultado |
|---|---|---|---|
| 220 ∥ 470 | 149,9 Ω | 24,6 / 26,6 / 28,6 mA | demasiado |
| 220 ∥ 1000 | 180,3 Ω | 20,5 / 22,1 / 23,8 mA | demasiado (por poco) |
| **470 ∥ 1000** | 319,7 Ω | 11,6 / **12,5** / 13,4 mA | **correcto** |

Lo que enseña: 470 Ω sola da (6−2)/470,5 = **8,5 mA, poco**. Al poner 1000 Ω al lado se abre un segundo camino y la corriente sube a 12,5 mA. **En paralelo la resistencia total baja y es menor que la menor de las dos.** Con el multímetro las dos resistencias marcan **la misma tensión (≈ 3,99 V)**: I_470 ≈ 8,5 mA e I_1000 ≈ 4,0 mA, que suman 12,5 mA.

```
          ┌──┤ HUECO 1 ├──┐
  [6V]────┤               ├──▶|── LED ──┐
          └──┤ HUECO 2 ├──┘             │
     └──────────────────────────────────┘
  Gaveta:  [220 Ω]  [470 Ω]  [1000 Ω]
```
Nota: 220 ∥ 1000 da 20,5 mA con la batería baja, justo por encima del límite. Es válido para el generador, pero es el caso más ajustado.

### B3. Divisor con los dos huecos: «iguales = mitad»
Batería **9 V**, salida al pin del Arduino (como el Reactor): correcto entre 4,0 y 5,0 V. Gaveta: **220 Ω, 470 Ω, 470 Ω, 1000 Ω**. Aquí **importa el orden**: R1 va arriba y R2 abajo, y se mide la tensión en R2.

V_out = 9 · R2 / (R1 + R2 + 0,5)

| R1 → R2 | V_out (9 V) | Resultado |
|---|---|---|
| **470 → 470** | **4,50 V** (4,27–4,72 con ±5 %) | **correcto** |
| 220 → 470 | 6,13 V | se quema |
| 470 → 220 | 2,87 V | poco |
| 1000 → 470 | 2,88 V | poco |
| 470 → 1000 | 6,12 V | se quema |
| 220 → 1000 | 7,37 V | se quema |
| 1000 → 220 | 1,62 V | poco |

Lo que enseña: dos resistencias iguales parten la tensión a la mitad, y la de abajo «se queda» con su parte. Corriente con la correcta: 9/940,5 = 9,6 mA.

```
  [9V]──┤ HUECO R1 ├──●──┤ HUECO R2 ├──┐
                      │                │
                 (al pin del Arduino)  ┴ masa
  Gaveta:  [220 Ω]  [470 Ω]  [470 Ω]  [1000 Ω]
```
Diferencia con `divisor`: allí R1 está fija y solo se elige R2. Aquí se eligen las dos y el orden cuenta. Se parece más al Reactor actual, así que **es la variante menos novedosa** de las tres.

### ¿Cómo sabe el jugador si va bien?
Como en las demás familias: dial verde, ámbar o rojo de la pieza medida (`Medida.dial`) y los voltios entre bornes (`Medida.voltios`), sin dar nunca la corriente ni la solución. Los puntos de medida serían `r1`, `r2` y `carga1` (LED), siguiendo el patrón `t1..tn` de la cadena. Con **un hueco vacío** se puede medir la otra resistencia sola: en B1, «470 sola → dial rojo» es la pista.

### ¿Cabe en el protocolo 2?
- `ZonaView` ya tiene `opciones` (gaveta), `fija` (texto impreso), `cadena` y `enunciado`. **No hay campo «dos huecos»**, y `TestMsg.pieza` es **un solo string**.
- **Propuesta aditiva, sin subir `PROTOCOL_VERSION`,** como se hizo con `abandonar` y `detalle`:
  1. Nuevo valor del tipo `Circuito`: `"dosR"`.
  2. Nuevo campo opcional `ZonaView.montaje2?: "serie" | "paralelo" | "divisor"`. Otra opción es tres valores de `Circuito`, que es más explícito pero toca más `switch`.
  3. Jugada: `pieza = "100+470"` («R1+R2»). `piezaValida` la decodifica y comprueba que **las dos piezas** salen de `opciones`, contando las repetidas (B3 trae dos de 470). Es el mismo patrón de decodificar que la cadena (`"2:led"`) y la placa 3.
- Un cliente viejo no sabría dibujar `dosR`, pero cliente y árbitro se publican juntos (Azure), así que no hay problema.

### Cambios necesarios (todas las variantes)
- **Árbitro (`spike/`):** `protocol.ts` (tipo + campo), `engine/pods.ts` (`PIEZAS`, `piezaValida`, `jugadas` con los pares, `montar` y `evaluar`, que reutilizan `resistor` y `led` del solver), `engine/medir.ts` (puntos r1/r2), `engine/generador.ts` (`sortearZona` + gavetas con solución única, `validarZona`, perfiles y cobertura de nivel 2), `docente` (nombre de la familia en la analítica) y tests nuevos (unicidad con ±5 %).
- **Cliente:** `taller.ts`, que hoy pinta **un** hueco por zona (`conHueco`, `eleccion`, `probarZona`). Haría falta pintar dos huecos y saber qué pieza va en cada uno. Se puede **reutilizar el dibujo de la cadena** (`pintarCadena`: piezas en fila con un hueco rojo) para B1 y B3; B2 necesita dibujar dos ramas. También `vista.ts` (`textoOpcion`, `GAVETA`, textos), `contraBot.ts` (el bot debe probar pares), `tutorial.ts` y `progreso.ts`, y los sprites de las resistencias (ya existen).
- **Esfuerzo:** B1 ≈ 3 días (árbitro 1, cliente 1,5, pruebas 0,5). Añadir B2 suma +1 día (dibujo de las ramas). B3 suma +0,5 día.
- **Riesgo antes del 14:** **alto**. Toca el generador, que reparte los pods de la demo, el protocolo y la pantalla principal del taller.

### Tabla B

| Variante | Batería / gaveta | Solución | Qué enseña | Novedad frente a lo existente | Días | Riesgo 14-nov |
|---|---|---|---|---|---|---|
| **B1 Serie** | 12 V · 100, 470, 1000 | 100 + 470 → 17,5 mA | Las R en serie se suman | Alta (colocar 2 piezas) | ~3 | Alto |
| B2 Paralelo | 6 V · 220, 470, 1000 | 470 ∥ 1000 → 12,5 mA | En paralelo la R baja | Alta, pero el dibujo es más difícil | +1 | Alto |
| B3 Divisor | 9 V · 220, 470, 470, 1000 | 470 → 470 → 4,50 V | Iguales = mitad; el orden importa | Media (parecido al Reactor) | +0,5 | Alto |
| (ya existe) Placa EXP `dosR` | 9/12 V, E12 | serie o paralelo libres | Igual, en modo experto | — | 0 | Ninguno |

---

## Recomendación

**Antes del 14-nov (seguro, solo cliente, sin tocar árbitro, protocolo ni generador):**
1. **A1** en nivel 1 y en la Placa EXP: tocar un cable lo selecciona (resalte + ✕) en vez de borrarlo. Resuelve la queja principal («quitar no es obvio»). Medio día, más los tests y textos del tutorial.
2. **A2** (asas para reconectar), **solo si A1 queda listo el 12** y con tiempo para una pasada de QA el 13.
3. Opcional y barato: **A4'** (la previa cuelga como un cable) y **A5** («clic» al enganchar). Dan sensación de «cable» sin tocar el toque.
4. Para enseñar las «dos resistencias» al comité: **mostrar la plantilla `dosR` que ya existe en la Placa EXP (nivel 3)**, si se puede forzar en práctica (sin verificar).

**Después del 14-nov:**
- **B1** (serie, 12 V, 100/470/1000) como nueva familia de nivel 2 `dosR`. Después **B2** reutilizando la misma infraestructura. B3 solo si el tutor quiere más divisor.
- **A3** (la pieza arrastra sus cables, solo nivel 1).
- **A4** completa (todos los cables curvos con muelle), probando antes con el prototipo si el tutor la quiere, porque es la de más riesgo visual y de toque.

## Dudas abiertas
- ¿El tutor quiere «dos resistencias» como **pod guiado de nivel 2** (B1/B2) o le basta con la `dosR` de la Placa EXP? Cambia 3 días de trabajo.
- B2 con 220 ∥ 1000 da 20,5 mA (justo por encima de 20). ¿Se acepta ese distractor «por poco» o se cambia la gaveta?
- ¿Se puede forzar la plantilla `dosR` de nivel 3 en práctica o en la demo? No se revisó cómo elige plantilla el generador de la demo.
- En nivel 3, ¿mover una pieza debe dejar los cables (realista) o llevárselos (más cómodo)? Se propone dejarlos.
