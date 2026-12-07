# Recomendaciones de música y objetos (9-nov-2026)

Diagnóstico hecho leyendo `cliente/src/audio.ts`, `musica.ts`, `sprites.ts`, `arte.ts`, `tablero3.ts`, `carrera.ts`, `cliente/public/` y recorriendo el juego en el navegador (servidor dev, `?intro=0`). Capturas en `capturas-actuales/`.
**Límite:** no pude escuchar el audio (sin salida de sonido): el estilo del mp3 no lo juzgué de oído, solo por sus datos.

---

## Parte 1 · Música y sonido

### Cómo suena hoy

| Momento | Qué suena | Detalle |
|---|---|---|
| Menú / sala / entrar | `public/musica/ambiental.mp3` en bucle (×0,8) | Mientras carga (3,2 MB) suena el bucle 8-bit de 96 BPM y luego **salta** al mp3 sin transición |
| Taller (partida, práctica y tutorial) | Bucle 8-bit sintetizado, 118 BPM, La menor pentatónica: bajo triangle + arpegio pulso 25 % + hi-hat de ruido | Sube a ~132 BPM (×1,12) si quedan < 2 min o en Oleadas con 2 quemadas |
| Carrera final | El mismo bucle a 150 BPM + «turbina» (sierra 70 Hz con trémolo) | |
| Podio / fin | Sin música; fanfarria de oro, plata o bronce (≈ 1 s) | |
| Efectos | 27 sonidos sintetizados, sin archivos | Ver tabla de efectos |

Mezcla (`audio.ts`): volumen general 0,15 por defecto, bus de música 0,25 (≈ −12 dB bajo los efectos), compresor −10 dB 4:1, «ducking» de −6 dB durante 0,4 s al quemar, ganar o perder; máx. 6 voces y 3 efectos por segundo.
Botón ♪/× en el menú (`inicio.ts:47`) y en el HUD del taller (`taller.ts:558`, zona 44×44): silencia **todo** (música y efectos). No hay control de volumen ni forma de quitar solo la música: `setVolumen()` existe pero nada lo usa, y `botonSilencio()` de `audio.ts` es código muerto.

### Los archivos

| Archivo | Formato | Duración | Peso | Observaciones |
|---|---|---|---|---|
| `cliente/public/musica/ambiental.mp3` | MP3, 256 kbps CBR, 44,1 kHz, estéreo | 100,75 s | 3,22 MB | Sin etiquetas ID3: **autor y licencia desconocidos**. Pico 0,945; nivel medio −16,4 dBFS (fuerte) |
| `Musica/Backgroud.mp3` (sin versionar) | idéntico byte a byte al anterior | — | 3,22 MB | Copia; se puede borrar cuando decidas |

### Diagnóstico

1. **El bucle del menú no cierra.** El tema termina con un fundido (último segundo con nivel 5 veces menor que el primero) y empieza tras 123 ms de silencio entrando fuerte: cada 100 s se oye «bajón → hueco → arranque». No es un loop, es una canción completa repetida. El MP3 además añade relleno del codificador en los bordes.
2. **Cortes bruscos.** El código arranca y para la pista sin fundido (`pistaOff()` hace `stop()` seco): puede oírse un clic al pasar del menú al taller. Al cambiar de pestaña del navegador la pista se para y vuelve desde 0.
3. **El taller es repetitivo.** El patrón completo dura 8 compases ≈ 16 s a 118 BPM: en una partida de 12:00 se repite unas 44 veces. Para concentrarse funciona el tono (pentatónica menor, sin disonancias), pero el arpegio constante de pulso cansa y compite con los efectos, que usan los mismos timbres.
4. **Tono del menú vs. juego.** El menú tiene una pista «real» y el resto es chiptune sintetizado: dos mundos sonoros distintos. Hay que elegir uno (recomiendo chiptune/synth suave en todo, con instrumentos reales solo si todas las pistas son del mismo autor o pack).
5. **Peso.** 3,2 MB para una sola pista de menú es mucho para web/móvil (es más que todo el arte: `public/arte` pesa 0,5 MB). Cada versión de un mp3 que se sube queda para siempre en el historial de git (el commit `f7998cb` ya lo metió).
6. **Efectos: bien cubiertos, con dos huecos.** Sí hay sonido al soltar pieza («thunk»), cable, quemado (con ducking), fusible, ámbar «poco/demasiado», verde (correcto/reparada), despacho, cuenta atrás, rival, medallas y continuidad que pasa (beep). **Faltan:** CHECK suena como un clic genérico (sin anticipación), y medir en tensión o continuidad que **no** pasa no suena nada. Los efectos son coherentes entre sí (regla «acierto sube, fallo baja»): no recomiendo cambiarlos antes de la demo.

### Recomendación por momento

| Momento | Estilo y sensación | Tempo | Instrumentación | Duración / bucle | Opciones (2-3) |
|---|---|---|---|---|---|
| **Menú** | Acogedor, «taller abierto», curiosidad; nada épico | 85-100 BPM | Synth pad suave + bajo redondo + arpegio lento o Rhodes/chiptune suave | Bucle de 30-60 s cortado en compás | A) chiptune lento (Eric Skiff, *Resistor Anthems*, CC-BY 4.0) · B) lo-fi/synthwave suave sin batería fuerte (Pixabay) · C) mantener la pista actual **solo si** sabes su licencia y se edita a bucle |
| **Taller** (12:00, 1v1) | Concentración con pulso; deja pensar, sin melodía protagonista | 100-120 BPM | Bajo + percusión ligera + pads; melodía escasa y en registro medio-bajo para no pisar los efectos agudos | Bucle de 60-90 s (más largo = menos fatiga), sin intro | A) chiptune «puzzle» de pack CC0 (Juhani Junkala, OpenGameArt) · B) electrónica minimal/«focus» (Pixabay) · C) Kevin MacLeod, temas tranquilos electrónicos (CC-BY 4.0) |
| **Taller tenso** (< 2 min) | Urgencia sin estrés: misma pista con más percusión | +10-15 % | Capa extra de hi-hat/bajo | Versión «stem» del mismo tema o mantener el ×1,12 actual | Lo más barato: dejar el cambio de tempo actual |
| **Carrera final** (≈ 8 s) | Euforia, velocidad | 140-160 BPM | Chiptune rápido, bajo en corcheas, batería | Bucle de 8-16 s (dura poco) | A) chiptune de acción de pack CC0 · B) jingle de carrera de Kenney (CC0) · C) mantener el sintetizado (ya funciona) |
| **Podio** | Celebración breve | — | Fanfarria chiptune | Jingle de 2-4 s, sin bucle | Kenney *Music Jingles* (CC0, trae variantes 8-bit de victoria y derrota) |
| **Tutorial** | Igual que el taller pero más calmado | 90-100 BPM | La pista del menú o la del taller sin percusión | Bucle | Reutilizar la del menú (no hace falta otra pista) |
| **Efectos** (solo si sobra tiempo, después de la demo) | Click mecánico, chispazo eléctrico, «ding» | — | — | 0,05-0,8 s | Kenney *Interface Sounds* / *Digital Audio* / *Impact Sounds* (CC0); Freesound filtrando por CC0 |

### Dónde conseguir música y sonidos con licencia clara

| Fuente | Licencia | ¿Atribución? | Cuidado con |
|---|---|---|---|
| Kenney.nl (packs de audio) | CC0 | No (se agradece) | — |
| OpenGameArt.org | Cada archivo dice la suya: CC0, CC-BY 3.0/4.0, CC-BY-SA, GPL | Sí en CC-BY | Evita CC-BY-SA y GPL (obligan a compartir con la misma licencia) |
| itch.io (game assets, filtro «free») | La que diga cada pack (muchos CC0 o propias) | Según el pack | Leer la página del pack; guardar captura de la licencia |
| Pixabay Music / Sound Effects | Licencia de contenido de Pixabay | No | No se pueden revender sueltas; algunas pistas tienen Content ID en YouTube (afecta a vídeos de la demo) |
| Freesound.org | CC0, CC-BY 4.0, CC-BY-NC | Sí en CC-BY | Evita NC (no comercial) para no limitar la tesis |
| incompetech.com (Kevin MacLeod) | CC-BY 4.0 | **Sí, obligatoria** | Texto exacto abajo |
| Eric Skiff, *Resistor Anthems* | CC-BY 4.0 | Sí | — |

**Cómo se acreditaría:** un archivo `cliente/CREDITOS.md` y una línea en una pantalla «Créditos» del menú (Aprender o Logros). Formato CC-BY:
`«Título» — Autor (enlace) — Licencia CC BY 4.0`. Para Kevin MacLeod, su texto: `"Título" Kevin MacLeod (incompetech.com) Licensed under Creative Commons: By Attribution 4.0 License http://creativecommons.org/licenses/by/4.0/`.

### Criterios de aceptación (música y efectos)

| Criterio | Música en bucle | Jingle | Efecto |
|---|---|---|---|
| Formato | OGG Vorbis (+ MP3 128 kbps de respaldo para Safari antiguo) | OGG | OGG o WAV, mono |
| Peso | ≤ 1 MB (ideal 400-800 KB) | ≤ 150 KB | ≤ 30 KB |
| Frecuencia | 44,1 kHz | 44,1 kHz | 44,1 o 22,05 kHz |
| Longitud | 30-90 s, número entero de compases | 1-4 s | 0,05-0,8 s |
| Bucle | Sin silencio al inicio ni al final (< 5 ms), sin fundido, el último compás enlaza con el primero; sin clic en la unión | No aplica | No aplica |
| Nivel | ≈ −18 LUFS integrados, picos ≤ −1 dBFS; todas las pistas a ±1 dB entre sí | ≈ −16 LUFS | Pico ≤ −3 dBFS |
| Licencia | CC0, CC-BY o Pixabay, con ficha | igual | igual |

---

## Parte 2 · Diseño de objetos

El arte sale de un generador de código (`arte/generar.mjs`, carpeta fuera de git) y se copia con `npm run arte` (`cliente/scripts/copiar-arte.mjs`) a `cliente/public/arte/` + `src/atlas.json`. Algunas piezas se dibujan con código en `arte.ts` (diodo, resistencia por colores, fusibles de nivel 3) y Chispa en `chispa.ts`.
Escala: 1 px de sprite = 4 px de lienzo (taller), 2 px (carrera y Placa EXP). Lienzo 360×800 mostrado a ~0,75, así que **1 px de sprite ≈ 3 px en pantalla** en el taller y ≈ 1,5 px en la Placa EXP.

### Inventario de lo visible

| Objeto | Sprite (px) → en pantalla | Estado actual |
|---|---|---|
| LED rojo (`led_rojo_*`) | 14×14 ×3-4 → ~30-42 px | 5 estados; el **quemado es gris** y se confunde con «apagado» |
| Diodo / LED en la gaveta (código) | 12×11 ×3 | Triángulo + franja ámbar; en el circuito el mismo LED es un sprite rojo distinto (dos lenguajes para la misma pieza) |
| Resistencias 100/220/470/1k | 18×14 ×3 → ~40 px | Bien dibujadas, pero **100 Ω y 1 kΩ casi idénticas** (solo cambia la 3.ª banda de 2 px) |
| Resistencia por colores (N3, código) | 18×8 ×3 | Bandas legibles |
| Fusibles nivel 2 (`fusible_fino/medio/grueso`) | 14×14 ×2-4 | Se distinguen por tamaño; marcas 1/2/3 pequeñas |
| Fusibles nivel 3 vidrio F/T (código) | 18-28×7-9 ×3 | **F y T idénticos salvo 1 px de hilo** (recto vs zigzag); el rótulo «T2/F2» es lo único que los separa |
| Fusible de cuchilla (código) | 14×16 ×2 | Bien: color = amperios |
| Calefactor | 14×14 | **Se usa también para el «MOTOR 1,8 A»** del nivel 3: el rótulo dice motor, el dibujo es una resistencia calefactora y la tarjeta dice «calefactor» |
| Motor | — | No existe sprite (en otros circuitos se usa `icono_turbina` 11×11) |
| Foco | 14×14 | Correcto |
| Interruptor | 14×14 | Solo existe «cerrado» |
| Baterías 4,5/9/18 V | 22×32 | Buenas; **3,7 y 12 V usan un icono genérico verde 11×11** que no parece la misma familia |
| Cables | Líneas de 4 px (código) | Rojo/azul legibles; en la cadena el «cable» es solo una línea gris con rótulo |
| Placa de pruebas (Placa EXP, código) | 346×248 lienzo | Clara; **las piezas encima son diminutas** (×2 → ~12×27 px en pantalla) |
| Multímetro + puntas (código + 15×15) | Dial ~90 px | Funciona; en reposo se ve apagado/gris, puntas de 1-2 px |
| Naves/pods del taller | 96×46 ×4 | Buen detalle, pero en el taller quedan **tapadas por el globo y el texto de Chispa** |
| Naves de carrera | 96×46 ×2 | Bonitas, pero las 5 comparten silueta y colores (blanco + toberas naranjas): **no se distingue la tuya de la del rival** |
| Chispa (código) | ~24 px | Simpático, legible |
| Iconos HUD | 11×11 ×4 | Bien; textos del HUD muy pequeños |
| Pestañas de zona | 22×13 ×4 | Bien |
| Botones (CHECK, menú) | 74×17 / 44×14 nine-slice | Bien; textos de los botones de Mecánicas casi ilegibles |
| Tarjeta «¡Se quemó!» | 110×56 | El dibujo de la pieza quemada es un cuadro oscuro con puntos: poco contraste |
| Humo | 12×12 | Correcto |
| Podio | 72×38 ×3 | La nave encima va a escala **1,25** (no entera: píxeles deformes) y el «3» del escalón se ve roto |
| Fondos (taller, carrera) | 90×200 / 180×200 | Muy buenos |

### Lo que peor se ve, por prioridad

| # | Prioridad | Objeto | Problema | Recomendación concreta | Esfuerzo | Qué entregar |
|---|---|---|---|---|---|---|
| 1 | **Alta** | Motor (nivel 3, «MOTOR 1,8 A») | Dibujado como calefactor; texto y tarjeta dicen otra cosa. Enseña algo falso | Sprite de motor: carcasa cilíndrica con eje y «M» en un círculo (símbolo de motor); quemado = carcasa negra con humo | Medio | `objetos/motor-<apagado|tenue|encendido|brillante|quemado>.png`, 14×14 (girando: hoja de 3 cuadros 14×14) |
| 2 | **Alta** | LED quemado | Gris = parece apagado; el alumno no ve que lo quemó | Cápsula ennegrecida con grieta y un píxel de humo; fondo rojo oscuro, no gris | Bajo | `objetos/led-quemado.png`, 14×14 |
| 3 | **Alta** | Fusibles F vs T (nivel 3) | Solo 1 px de diferencia | Hilo de T como **espiral gruesa** (3 px de alto) o un resorte visible; F con hilo recto de 1 px y la letra grande en la tapa; el T con banda amarilla | Bajo (es código en `arte.ts`, `fusibleGraf`) | Boceto PNG a 1x de ambos (28×9 y 18×7) |
| 4 | **Media** | Resistencias 100 Ω vs 1 kΩ | Casi iguales a ese tamaño | Nada que dibujar: subir la 3.ª banda a 3 px o añadir un píxel de separación entre bandas; mantener el rótulo de valor | Bajo | Opcional: `objetos/resistencia-<valor>.png` 18×14 |
| 5 | **Media** | Piezas sobre la Placa EXP | ~12×27 px: no se reconocen | Dibujar a ×3 en vez de ×2 (cambio en `tablero3.ts` líneas 39-49) si caben en el paso de 58 px; si no, sprites propios de placa más gruesos | Medio | `objetos/placa-<pieza>.png` 8×18 (vertical) |
| 6 | **Media** | Naves de carrera iguales | No se sabe cuál es tuya | Tinte por jugador (tú: cian, rival: magenta) en cabina y llamas, o contorno de color | Bajo en código | Opcional: variantes `objetos/nave-<pod>-carrera-<0|1|2>.png` 96×46 |
| 7 | **Media** | Baterías 3,7 V y 12 V | Icono genérico distinto al resto | Dibujar las dos en la misma familia (22×32) | Bajo | `objetos/bateria-3_7v.png`, `objetos/bateria-12v.png`, 22×32 |
| 8 | **Media** | Tarjeta «¡Se quemó!» | Dibujo oscuro sobre fondo oscuro | Pieza quemada con contorno claro y llama/humo naranja; una tarjeta por carga (LED, calefactor, motor, foco) | Medio | `objetos/tarjeta-quemado-<carga>.png`, 110×56 |
| 9 | **Media** | Pod tapado en el taller | Globo + diálogo de Chispa cubren la nave | Ajuste de posición (código), no arte | Bajo | — |
| 10 | **Baja** | Podio | Nave a escala 1,25 y «3» roto | Escala 1 o 2 entera (`carrera.ts:207`); revisar el sprite `podio` | Bajo | `objetos/podio.png` 72×38 si se rehace |
| 11 | **Baja** | Interruptor | Solo estado cerrado | Añadir «abierto» (palanca levantada) | Bajo | `objetos/interruptor-abierto.png` 14×14 |
| 12 | **Baja** | LED: gaveta (diodo) vs circuito (sprite) | Dos dibujos para la misma pieza | Unificar cuando haya tiempo | Medio | — |

### Cómo producir o conseguir pixel art compatible

- **Hacerlo:** Aseprite (de pago, el mejor), LibreSprite (gratis, fork de Aseprite) o Piskel (web, gratis). Lienzo al tamaño exacto, sin antialias, exportar PNG 1x con transparencia, paleta del juego (`arte/atlas.json → meta.paleta`, contorno `#140f1f`).
- **Conseguir:** Kenney (CC0, estilo más limpio que el nuestro), OpenGameArt (filtrar CC0/CC-BY, buscar «electronics pixel», «resistor sprite»), itch.io (asset packs «electronics», «sci-fi items», «16x16»). Casi nada vendrá a 14×14: habrá que redibujarlo encima, sirve de referencia.
- **Si el tamaño difiere:** con el mismo tamaño solo reemplazo el PNG y su entrada en `src/atlas.json`. Si es mayor (p. ej. 16×16), hay que tocar `ancho/alto/origen` en `atlas.json` y la escala `k` donde se pinta (`sprites.ts` → `montajeOpcion`/`montajeCarga`, `tablero.ts`, `tablero3.ts`) y revisar que no pise los rótulos. Para nombres nuevos (motor, batería 12 V) hay que añadir el patrón en `copiar-arte.mjs → USADOS` y el mapeo en `sprites.ts` (`spriteCarga`, `spriteBateria`, `spriteTarjeta`).
- **Riesgo conocido:** `npm run arte` **borra** `cliente/public/arte/` y lo vuelve a copiar desde `arte/`. Un PNG añadido a mano solo en `public/arte/` desaparece la próxima vez que alguien lo ejecute: lo correcto es dejarlo también en `arte/` (o en el generador).

---

## Cómo revisaré lo que dejes

**Música y efectos**
1. Formato y peso (OGG/MP3, kbps, kHz, canales) con un script de Node que lee la cabecera.
2. Bucle: decodifico en el navegador y mido silencio al inicio y al final (< 5 ms), salto de nivel entre el último y el primer segundo (< 3 dB) y salto de muestra en la unión; lo escuchas tú en bucle 3 veces, yo no tengo salida de audio.
3. Nivel: comparo el nivel medio con las demás pistas (±1 dB) y con los efectos.
4. Licencia: la ficha, el enlace y el texto de atribución.

**Integración de música:** copiar a `cliente/public/musica/`; en `musica.ts` cambiar `PISTA` o añadir una pista por escena (`menu`, `taller`, `carrera`) con fundido de entrada/salida de 0,3 s en `pistaOn/pistaOff`; respaldo al bucle sintetizado si no carga; créditos en `cliente/CREDITOS.md`. Pruebas: `cliente/test/audio.test.ts`.

**Objetos**
1. PNG con transparencia, tamaño exacto a 1x, sin píxeles semitransparentes en los bordes, sin colores fuera de paleta (los aproximo si hace falta).
2. Lo pinto a escala real en el juego (360×800 a 0,75) junto a las piezas vecinas y te mando captura antes/después.
3. Estilo: contorno, número de tonos, peso visual similar al resto.

**Integración de objetos:** copiar a `arte/<carpeta>/` y `cliente/public/arte/<carpeta>/` con el nombre del kit (`motor_apagado.png`…); entrada en `src/atlas.json` (y `USADOS` si es nuevo); mapeo en `sprites.ts`; ajustar `k` si cambia el tamaño; correr las pruebas (`npm test` en `cliente/`) y revisar en el navegador.

---

## 5 cambios que más mejorarían el juego antes de la demo del 14-nov

Todos son de bajo riesgo (arte o una constante), sin tocar la lógica ni el árbitro:

1. **Motor con su propio dibujo** (o, si no da tiempo, rotular «CALEFACTOR» en vez de «MOTOR» para que texto, dibujo y tarjeta coincidan).
2. **LED quemado que se vea quemado** (ennegrecido + humo), no gris.
3. **Fusibles F y T distinguibles** (hilo en espiral visible en el T).
4. **Menú: bucle limpio y ligero** — recortar la pista actual a un bucle sin fundido en OGG < 1 MB, o sustituirla por una con licencia clara; y añadir fundido de 0,3 s al entrar/salir.
5. **Nave del podio a escala entera** (`carrera.ts:207`, 1,25 → 1 o 2) y tinte distinto para tu nave en la carrera.

No recomiendo antes de la demo: cambiar todos los efectos, rehacer naves, nueva música del taller sin probarla en partida completa.
