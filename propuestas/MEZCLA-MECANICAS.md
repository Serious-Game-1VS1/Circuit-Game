# Mezcla de mecánicas (nuevas + desplegado fd8946e)

Criterio: solo se queda lo que enseña electrónica. Decisiones del usuario: orden pedagógico fijo (simple a complejo); solo protoboard real en pixel-art (la placa 4×4 desaparece, se aprovecha su estilo); la Ruta de 13 lecciones pasa a pixel-art en una fase posterior; todos los modos a la vez (práctica, bot, 1v1).

| Mecánica | Origen | Qué enseña | Destino |
|---|---|---|---|
| Reparar (elegir R, LED) | nueva `reparar` | Ley de Ohm, R limita la corriente | Se queda: pod 1 |
| Colores + tabla de resistencias | desplegado `colores`/`freno` pintar | Leer el código de colores | Se une a pod 1 (opcional) y pod 4 (R sin número) |
| Multímetro con puntas + CHECK | desplegado `multimetro` | Medir V y continuidad | Se une con linterna/diagnóstico: pod 2 |
| Linterna / diagnóstico | nueva `linterna` + desplegado `diagnostico` | Aislar la pieza averiada midiendo | Pod 2 (un solo flujo: medir, marcar, CHECK) |
| Perilla (voltaje) | desplegado `perilla` | Más voltaje, más corriente; I = (V − 2) ÷ R; el LED se quema y se reemplaza | Pod 3 «Perilla y voltaje» |
| Fusible (elegir) | nueva `empuje` n3 + desplegado `fusible3` | Protección, corriente nominal | **Eliminado** (decisión 6-dic): la protección la da la resistencia limitadora que el jugador pinta |
| Empuje (fuente sin voltímetro) | nueva `empuje` | Medir tensión con multímetro | Se une a pod 2 (modo voltios) |
| Armar en protoboard | nueva `armar` + desplegado `placa3`/`protoboard` | Camino cerrado, interruptor, polaridad del LED (sin fusible) | Pod 4 (una sola protoboard real, alimentada por USB) |
| Freno (pintar 3 R y aguantar) | nueva `freno` | Elegir R ante cambios de pila | Pod 5 (final) |
| Placa 4×4 (`tablero`/`placa`) | desplegado | (mismo contenido que protoboard) | Se descarta; se aprovecha su arte |
| Cadena de resistencias, divisor | desplegado | Serie, división de tensión | Variante de pod 4 en niveles 2-3 |
| Poderes, sabotaje, humo, mejoras | desplegado | Nada de electrónica | Se descartan |

## 5 pods por partida (orden fijo, 3 niveles como en el desplegado)
1. **Reparar la luz**: elegir R por Ohm (+ leer colores en nivel 2+).
2. **Mide y marca**: multímetro con puntas, voltios/continuidad, marcar la pieza mala y CHECK.
3. **Perilla y voltaje**: fuente DC con perilla y amperímetro con zonas; el jugador pinta la R limitadora; el LED se quema si sube de más y se reemplaza.
4. **Arma en la protoboard**: USB, interruptor, R (pintada) y LED con polaridad (nivel 1: el primer LED sale al revés; después, al azar); en niveles 2-3 dos ramas en paralelo.
5. **Freno / carrera final**: pintar las R y aguantar los cambios de voltaje (integra colores + Ohm).

Niveles: 1 = una luz, pila fija, ayudas; 2 = varias piezas, pilas variables, menos ayuda; 3 = sin valores rotulados, plano, avería con paralelo.

## Realismo y reglas del boceto (6-dic)
- Resistencia: llega «sin color» y se pinta en una pantalla con la tabla de colores (como en el prototipo del 4-dic). Reparar, Arma, Perilla y Pinta y aguanta.
- USB: PC con puerto y cable que el jugador arrastra al módulo (5 V fijos) en Reparar y Arma. Perilla y voltaje usa fuente DC.
- LED rojo Vf = 2 V, I = (V − Vf) ÷ R; más de 30 mA lo quema (humo) y se cambia por uno nuevo. LED y capacitor electrolítico con polaridad: al revés el LED no enciende y el capacitor se hincha (se cambia).
- Capacitor opcional en Reparar: carga por una R de 100 Ω, τ = R·C, y mantiene el LED un momento al abrir el interruptor.
- Sin fusibles en ningún pod (Mide y marca marca un interruptor abierto).

## Reaprovechar del desplegado vs reescribir
- Reaprovechar tal cual (lógica pura): `spike/src/engine` (`circuit.ts`, `pods.ts`, `diagnostico.ts`, `placa3.ts`, `generador.ts`), `multimetro.ts`, `perilla.ts`, `colores.ts`, `protoboard.ts`, `arrastre.ts`, y los sprites de `cliente/public/arte`.
- Reescribir: la vista de cada pod sobre `cliente/src/retos/` (Phaser sale de la ruta de retos; SVG pixel-art como el boceto), y el marco único (reloj, carrera, nave, globo). Unir en un reto el flujo medir-marcar (linterna + diagnóstico). Dibujar la protoboard pixel-art (sin la 4×4).
- Fuentes de contenido: `Downloads\electronica basica.pdf`, el video youtu.be/TgdMs3-hFpQ y `reference_fuentes_electronica_basica` (no se releyeron para este boceto).

## Riesgos
- Falta un boceto del pod 5; el boceto muestra 3 mezclas (pods 2, 3, 4).
- El árbitro valida las jugadas: hay que mapear cada pod a una familia existente (`led`, `cadena`, `perilla`, `placa3`, `diagnostico`); `fusible3` queda fuera.
- El cliente se modifica a mano en `retos/`; no se tocó código aquí.
