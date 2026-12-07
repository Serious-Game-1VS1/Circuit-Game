# Propuestas de música y objetos

Deja aquí archivos que te gusten. Yo los reviso; si nos convencen a los dos, los integro al juego.
Nada de esta carpeta entra al juego por sí solo. Lee `RECOMENDACIONES.md` para saber qué buscar.

## Dónde va cada cosa

| Tipo | Carpeta | Formato | Peso máximo |
|---|---|---|---|
| Música en bucle (menú, taller, carrera) | `musica/` | **OGG** (Vorbis, 44,1 kHz, estéreo). Si puedes, también el mismo tema en MP3 128 kbps | 1 MB por pista (ideal 400-800 KB) |
| Fanfarria o jingle corto (podio, ganaste, perdiste) | `musica/` | OGG (o WAV y lo convierto) | 150 KB |
| Efecto de sonido (pieza, quemado, CHECK, medir…) | `musica/` | OGG o WAV, mono | 30 KB |
| Objeto del juego (pieza, icono, nave…) | `objetos/` | **PNG con fondo transparente**, a 1x, sin suavizado ni sombras difusas | — |
| Captura o boceto de referencia (si solo es una idea) | `objetos/` | PNG o JPG | — |

## Nombres

- Música: `musica/<momento>-<nombre>.ogg` → `musica/taller-circuito-nocturno.ogg`
  Momentos: `menu`, `taller`, `taller-tenso`, `carrera`, `podio`, `ganaste`, `perdiste`, `tutorial`.
- Efectos: `musica/sfx-<accion>-<nombre>.ogg` → `musica/sfx-quemado-chispazo.ogg`
  Acciones: `pieza`, `cable`, `check`, `verde`, `ambar`, `quemado`, `fusible`, `medir`, `pasa`, `no-pasa`, `despacho`, `clic`.
- Objetos: `objetos/<objeto>-<estado>.png` → `objetos/led-quemado.png`, `objetos/fusible-vidrio-t2-sano.png`
  Si es una hoja de sprites (varios cuadros): `objetos/<objeto>-hoja-<ancho>x<alto>.png` (ancho y alto de **un** cuadro).

## Tamaños exactos de los objetos (px del dibujo a 1x)

El juego dibuja cada píxel ×4 (×2 en la carrera y en la Placa EXP). Mismo tamaño = cambio sin tocar código.

| Objeto | Tamaño | Estados que hacen falta |
|---|---|---|
| LED, foco, calefactor, motor, interruptor, fusible nivel 2 | 14×14 | apagado, tenue, encendido, brillante, quemado (el interruptor: abierto y cerrado) |
| Resistencia | 18×14 | una por valor: 100, 220, 470, 1k (bandas de 2 px) |
| Batería | 22×32 | una por voltaje: 3,7 · 4,5 · 9 · 12 · 18 V |
| Icono pequeño (HUD) | 11×11 | — |
| Nave del taller | 96×46 | por zona: sano, averiado, quemado, reparado |
| Nave de carrera | 96×46 | 3 cuadros de animación |
| Tarjeta «¡Se quemó!» | 110×56 | una por tipo de carga |

Reglas de estilo: contorno `#140f1f` de 1 px, colores planos (máximo 4 tonos por color), sin degradados, sin texto pequeño dentro del dibujo.

## Por cada propuesta

Copia `FICHA.md`, llénala y déjala junto al archivo con el mismo nombre (`taller-circuito-nocturno.md`). **Sin la licencia no lo puedo integrar.**

Nota: esta carpeta no está en git ni en `.gitignore`; `git status` la muestra como «sin seguimiento». No la subas al repo hasta que decidamos.
