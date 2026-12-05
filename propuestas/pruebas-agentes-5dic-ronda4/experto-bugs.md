# Pruebas de bugs, ronda 4 (experto) — 5-dic-2026

Probado: commit `4e2b649` (rama `prototipo-v2`), en el navegador propio a 375x812 (`localhost:5173/?intro=0&puertas=0`).

**Cómo se probó.**
- Toques y arrastres con el ratón del arnés.
- Teclado real (Tab, Enter, flechas) mandado por CDP con un script propio: `cdp.mjs` (temporal, fuera del repositorio).
- Simulaciones con el motor real (`npx --no-install tsx`): `lint.ts` (temporal, fuera del repositorio).
- Para saltar pods usé `net.probar`.

**Fallos del arnés, no del juego:**
- Al empezar, la página del juego estaba **oculta** (`visibilityState = hidden`): unas pestañas de extensiones del perfil tenían el foco. Phaser no avanzaba, el cartel «POD 1 DE 5» no se iba y `/arrastra` se colgó más de 2 minutos. Lo arreglé con `Page.bringToFront` por CDP.
- Con `rawKeyDown`, las flechas no generan `keydown` en la página. Con `keyDown` sí.

---

## 1. Resultado de los arreglos

| Arreglo | ¿Aguanta? | Comprobación |
|---|---|---|
| a) Tocar una pieza en «armar» la quita | **Sí**. Probé a quitar una resistencia, un cable en corto (+ a −) y el interruptor con dos toques rápidos. Nada se queda pegado al arrastrar fuera de la pantalla | CONFIRMADO en pantalla (práctica 2, pods 4 y 5; práctica 3, pod 4) |
| b) Fusible menor que el consumo en «El empuje» | **Sí**. Con 8 mA y un consumo de 10,3 mA dice «Se fundió enseguida: aguanta menos que el consumo». Con 16 mA aprueba. En los 6 sorteos posibles, 8 mA siempre queda por debajo del consumo y siempre hay un fusible correcto | CONFIRMADO en pantalla y ejecutado |
| c) Perilla soltada fuera del dibujo | **Sí**. Arrastré de 0 a 10,5 V y solté debajo del SVG: aprobó el pod (18,1 mA) | CONFIRMADO en pantalla |
| d) Linterna | **Sí**. En 20 000 sorteos: 0 fuera de 10-20 mA (solo salen 9V/470, 9V/680 y 12V/680), 0 fallas sin arreglo, 0 mal localizadas (la pieza cortada marca la pila). La jugué a mano 2 veces: cable cortado (12 V) y resistencia cortada (9 V); 47 Ω quema con su texto | Ejecutado y CONFIRMADO |
| e) Amperímetro sobre 200 mA | **Sí, según el código** (`placa3.ts:576`). Ninguna lección depende de una lectura que ahora se tapa: `mideA` (lección 5) se usa con 470 Ω a 9 V (14,9 mA), y la lección 5, paso 1, ya esperaba un aviso | SOSPECHA (solo código) |
| f) Lección 7 | **A medias.** Siguiendo el texto y la PISTA se completa, y si no se quita la R vieja el juego lo hace ver. **Si se quita la R vieja antes de tiempo, el paso 2 se atasca** (bug 1) | CONFIRMADO en pantalla |
| g) Nada roto | **Sí**, salvo los textos montados de antes (siguen) y el bug 1 | En pantalla |

**Detalle de f), lección 7:**
- **Sin quitar la R vieja:** puse la de 680 en paralelo con la de 470. El LED se quemó (36 mA) y salió «¡PUF! … sube la R». Para quitar la vieja sirve la PISTA del paso 3: «Toca la R puesta y QUITAR». Después de quitarla, poner un LED nuevo y la de 680, COMPROBAR aprueba con 14,7 mA.
- **Quitándola antes:** ver el bug 1.

---

## 2. Bugs nuevos

### 1. MEDIA. Lección 7: si se cambia la resistencia en el paso 1 o 2, el paso 2 no se puede cumplir. CONFIRMADO
- **Pasos:**
  1. APRENDER → Ruta → 7.
  2. PILA − dos veces.
  3. PILA + hasta 12 V.
  4. Tocar la R, QUITAR, y poner la de 680 Ω.
  5. Medir la TENSIÓN a los dos lados de la R.
- **Qué pasa:**
  - Marca «9,99 V, en su punto», pero el paso 2/3 no avanza.
  - COMPROBAR dice «El circuito funciona, pero falta el paso de arriba».
  - La PISTA repite «PILA + hasta 12 V. Luego Medir…».
  - Solo se sale volviendo a poner la de 470 Ω, cosa que nada sugiere. Un alumno que se adelanta (es lo que pide el paso 3) queda atascado.
- **Causa:** `cliente/src/lab.ts:147`. `mideV(R(470), 9.5, 10.5)` exige la pieza `R:470:1`.
- **Debería:** aceptar la tensión de la resistencia que esté puesta (con 680 Ω también son unos 10 V), o dar por cumplido el paso 2 si ya se cumple el 3.

### 2. BAJA-MEDIA. Una partida PROGRESIVO contra el bot da «Fácil completo». CONFIRMADO
- **Pasos:** alias nuevo «y» → JUGAR → SOLITARIO → PROGRESIVO → terminar los 5 pods.
- **Qué pasa:** las recompensas dan la insignia «FÁCIL COMPLETO: Termina el nivel Fácil» sin haber jugado Fácil. En práctica mixta (lanzada desde el arnés, no accesible desde la interfaz) salió además «¡Fácil completo! Prueba el nivel Normal en Practicar».
- **Causa:**
  - El `start` de un perfil mixto lleva `nivel: nivelDePod("mixto", 0)` = 1 (`spike/src/arbiter/arbiter.ts:786`, `generador.ts:153`).
  - `pantalla.ts:149` lo guarda como nivel de la partida.
  - `completoNivel1` (`perfil.ts:61`) cree que fue Fácil.
- **SOSPECHA:** por la misma vía, los tiempos de PROGRESIVO podrían guardarse como récord de Fácil (`registrarTotal`).
- **Debería:** llevar el perfil «mixto» en el resultado y no contarlo como Fácil.

### 3. BAJA. Con TABLA o PISTA abiertas, el Tab real llega a los botones de detrás. CONFIRMADO con Tab real
- Con TABLA abierta, el Tab recorre BODY → SALIR → Sonido → PISTA → TABLA → los colores → CERRAR.
- Solo se pone `inert` el cuerpo del reto (`#hudCuerpo`), no la barra de arriba.
- En práctica, Enter sobre SALIR sale sin confirmar (`taller.ts:116`); no lo pulsé.
- Escape no cierra la ventana.
- Al cerrar, el foco va a BODY (bug 6 de la ronda 3, sigue).

### 4. BAJA. Dibujo de «Lo que aprendiste» de la lección 7 con un interruptor que no está. CONFIRMADO
- El dibujo «pila» cae en el caso por defecto de `esquemaCerrado` (`cliente/src/piezasReales.ts:71`) y dibuja interruptor + R + LED. La lección 7 no tiene interruptor, y en el dibujo sale abierto (el símbolo normal), así que el LED dibujado no encendería.

### 5. BAJA. «Qué repasar» culpa a la medida cuando el fallo fue el color. CONFIRMADO
- **Pasos:** contra el bot, linterna con la resistencia cortada (9 V, 470 Ω). Medí bien (9 V en la R) y probé la de 47 Ω (amarillo-violeta-negro), que quema.
- **Qué pasa:** el podio dice «Donde aparece todo el voltaje, ahí está cortado el camino: repasa el pod 4». El error fue leer los colores, no medir.

### 6. BAJA. Lección 7: el aviso de quemado dice «sube la R» cuando hay dos en paralelo. CONFIRMADO
- Con la vieja y la nueva en paralelo, el texto del quemado («I es (pila − LED) / R: sube la R») no dice que sobra una. Cuando se pide PISTA, la pista del paso sí lo dice.

---

## 3. Estado de lo reportado antes (una línea cada uno)

**Ronda 3, bugs:**
1. «Armar» no quitaba piezas: **arreglado** (CONFIRMADO).
2. Texto del fusible menor que el consumo: **arreglado** (CONFIRMADO).
3. Lección 2, el LED aguanta 5 V al revés: **arreglado en el texto** («su ficha solo garantiza 5 V al revés»).
4. El interruptor abierto marca 9,00 V: **sigue** (el modelo no cambió; no lo volví a medir).
5. Textos montados:
   - lección 13, pista bajo TABLA: **sigue**, CONFIRMADO;
   - nave del podio sobre «REPARE MÁS»: **sigue**;
   - APRENDER, «Y ARMAR» sobre las naves: **sigue**;
   - SOLITARIO, la descripción del nivel pisa «RIVAL»: **sigue**;
   - etiqueta «9 V» bajo los cables (lecciones 7 y 12): **sigue**.
6. Foco a BODY al cerrar PISTA o TABLA: **sigue** (CONFIRMADO con Tab real).
7. `girando` atascado: **arreglado a medias**. El `pointerdown` lo libera (`empuje.ts:153`). Solo con teclado queda bloqueado hasta otra tecla dentro del dibujo (SOSPECHA).
8. Enter en mA pasa por la fuente: **sigue, CONFIRMADO con teclas reales**. Práctica 3, pod 1, a 9 V en serie (roja en el hueco, negra en el otro lado): un Enter en la roja la lleva a «nada», luego al − y luego al +, y ahí hay corto («¡Chispazo! … uniste el + con el −»). Cuenta como fallo ante el árbitro (`empuje.ts:183`).

**Ronda 3, tabla de pendientes:**
- Linterna con 470 Ω a 12 V: **arreglado**.
- Amperímetro con miles de mA: **arreglado** (código).
- «Pinta y aguanta» se aguanta mirando el color: **sigue** (diseño). Lo jugué a mano en nivel 1, reaccionando a la pila, y aprobó.
- Lección 7 no pedía quitar la R: **a medias** (bug 1).
- Fusibles de vidrio y cuchilla: no revisado (inactivo).
- «Energía» en las pistas: no revisado.
- «Patas opuestas» del pulsador: **sigue** (`lab.ts:175`).
- Chispas entre 20 y 30 mA: **a medias**. El texto cambió, pero las chispas se siguen dibujando sobre 20 mA (`empuje.ts:199`).
- «Funciona» con el interruptor abierto: **sigue**, CONFIRMADO (práctica 2, pod 4). Además, el segundo toque deja «El interruptor está abierto: tócalo» y aprueba al tercero.
- «¡Listo!» junto a «puntas cambiadas»: no probado.
- La PISTA de «Pinta y aguanta» no mira el momento, y «todo salió a la primera» aunque se pidió pista: no revisados (sin cambios en el código).
- «Ya jugué» no comprueba nada: **sigue** (`testPantalla.ts:80`).

**Por confirmar en la ronda 3:**
- LOGROS que se abre solo tras «Ir a jugar»: **no reproducido**. Hice el pretest y pulsé «Ir a jugar» con un toque real: volvió al menú sin abrir LOGROS.
- «Esa pieza ya está en la placa» tras arrastres correctos: **explicado, no es fallo**. Es el texto de la gaveta vacía (`tablero3.ts:320`): sale siempre que el cajón abierto se queda sin piezas, y se queda junto al siguiente mensaje («¡Correcto!…»). Confunde un poco; es cosmético.
- Con teclado en mA, las puntas pasan por la fuente: **CONFIRMADO** (bug 8).

**Ronda 2:** recargar a mitad de partida pierde la partida sin aviso: **sigue**, CONFIRMADO. Contra el bot, tras el pod 1, `location.reload()` volvió al menú sin mensaje; no hay `beforeunload`.

---

## 4. Lo no probado antes y ahora probado

**Práctica nivel 3, a mano:**
- empuje con fusible, con teclado real: OK;
- linterna (cable cortado): OK;
- armar con el plano, a toques: OK, «¡Igual que el plano!»;
- freno y armar 2: saltados.

**Práctica mixta, a mano** (lanzada con `net.practicar('x','mixto')`; la interfaz solo ofrece mixto contra el bot):
- empuje 0, los 4 pasos con arrastres: OK. La fuente sigue mostrando amperios (0,017 A) en el nivel 0, lo cual le quita gracia al paso de medir corriente (ya reportado: parece intencional).
- freno 0, pintar y aguantar: OK.

**Lección 12, completa:**
- Interruptor, 470 + LED rojo y 470 + LED verde en paralelo, con 4 cables: «¡Correcto! LED con 14,9 mA y 14,4 mA».
- ABRIR INTERRUPTOR apaga el rojo: lección terminada.

**Lección 13:** solo el texto montado.

**Contra el bot (PROGRESIVO, duro) hasta el podio:**
- «¡GANASTE!», recompensas, «Qué repasar».
- MENÚ vuelve sin errores (`/errores` vacío).

**Tab real:** recorre bien el HUD y el reto. Los fallos están en los bugs 3 y 8.

**Dos toques rápidos y arrastres fuera de la pantalla:**
- dos toques al interruptor de «armar»: el primero aprueba y el segundo abre (correcto);
- cable arrastrado hasta fuera de la ventana: no crea pieza ni deja nada a medias;
- perilla soltada fuera: se juzga.

## 5. Lo que no probé
- Lecciones 10 y 11 (las completó la ronda 3) y la 13 completa.
- «Repara la luz» nivel 1, «Pinta y aguanta» niveles 2-3 y armar 2 jugados a mano (saltados).
- e) en pantalla: no monté un corto en una lección para ver el aviso de 200 mA.
- Teléfono real, juego en línea (prohibido) y reconexión.
- Pulsar SALIR con Enter detrás de la TABLA.
- Si los tiempos de PROGRESIVO pisan el récord de Fácil (bug 2, SOSPECHA).
