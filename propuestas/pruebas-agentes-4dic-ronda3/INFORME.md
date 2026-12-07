# Pruebas con agentes, ronda 3 (4-dic)

Juego en `prototipo-v2`, commit `ab16842` más los arreglos sin commit del día, pantalla 375×812 en navegador sin ventana. Informes completos: [novato E](novato-E.md), [novato F](novato-F.md), [experto en conocimiento](experto-conocimiento.md), [experto en bugs](experto-bugs.md). Rondas anteriores: [1](../pruebas-agentes-4dic/INFORME.md), [2](../pruebas-agentes-4dic-ronda2/INFORME.md).

## Límites

- Los «novatos» son un modelo de IA actuando como principiante; ya sabe electrónica. No prueba que un alumno aprenda.
- A mitad de ronda corregí un fallo y las páginas se recargaron.
- El novato E gastó unas 270 órdenes (presupuesto 230) y le pedí cerrar. Hizo las lecciones 1, 7 y parte de la 8.

## Fallo que introduje hoy y se encontró en la ronda

En «armar», tocar una pieza no la quitaba: un comentario dejó sin efecto el `else` (`retos/armar.ts`). Un cable en corto dejaba el pod perdido. Corregido durante la ronda y vuelto a probar por el experto en bugs. Ninguna prueba automática cubre esa pantalla (el cliente no tiene pruebas con DOM).

## ¿Aprendieron?

Los dos: **parcialmente**.

- **E (test y Ruta):** 0 de 6 en blanco antes, 3 de 6 después. El «antes» guardado no vale: la página se recargó (probablemente por mi corrección) y lo volvió a llenar ya habiendo jugado. Aprendió protoboard, continuidad, tensión y que más voltaje empuja más corriente. No aprendió colores, serie, paralelo, fusibles ni LED al revés (no llegó a esas lecciones).
- **F (sin tutorial):** completó los 5 pods de práctica fácil y ganó al bot 5 a 3. Aprendió que la resistencia protege, el sentido del LED, las cifras de colores y dónde se ponen las puntas. No aprendió paralelo. Los pods 4 y 5 salieron con la primera resistencia del cajón.

## Los arreglos anteriores

El experto en bugs confirma: el mejor plan memorizado de «Pinta y aguanta» aprueba solo el 7 a 12 % y todas las rondas se ganan a tiempo; el empuje con teclado, la pausa, «Dos luces» (9 montajes, sin falsos), la continuidad, «Repara la luz», la linterna y el interruptor de «armar» funcionan. El experto en conocimiento da los arreglos por correctos.

Corregido al cerrar la ronda: el fusible menor que el consumo decía «muy justo»; la perilla podía quedar sin juzgarse si la flecha se soltaba fuera del dibujo; texto del LED al revés en la lección 2.

## Pendiente

| Gravedad | Hallazgo | Dónde | Comprobación |
|---|---|---|---|
| Media | La linterna aprueba 470 Ω con 12 V (21,3 mA), que la lección 7 llama «forzado» | `sorteoEjercicios.ts:63` | Simulado: 1013 de 4000 linternas pasan de 20 mA |
| Media | El amperímetro marca 13999,9 mA con un LED sin resistencia | `placa3.ts:575`, `mesaTextos.ts` | Ejecutado |
| Media (diseño) | «Pinta y aguanta» se aguanta mirando solo la barra de color: 96 a 98 %; tocando al azar hasta ver verde, 65 a 79 % | `retos/freno.ts` | Simulado por el experto |
| Media | Lección 7 no pide quitar la R vieja; quedan dos y «sube la R» no ayuda | `lab.ts` (pila) | Reportado por E |
| Media, inactivo | Fusibles de vidrio y cuchilla del nivel 3: la regla enseñada sale «se quema» | `generador.ts:227`, `pods.ts:93` | Reportado; hoy no se juega |
| Baja | «Energía» sigue en las pistas de la protoboard; con el diodo al revés la pista culpa al LED | `pistaPlaca.ts` | Reportado |
| Baja | Interruptor abierto marca 9,00 V (real: unos 7 V con LED); «patas opuestas» del pulsador debería ser «en diagonal» | `lab.ts` | Opinión de expertos |
| Baja | Chispas dibujadas entre 20 y 30 mA | `empuje.ts`, `freno.ts` | Revisado en código |
| Baja | «Funciona» con el interruptor abierto tras un solo toque; «¡Listo!» junto a «las puntas están cambiadas» | `armar.ts`, `empuje.ts` | Reportado por F |
| Baja | Textos montados: LOGROS > habilidades, lección 13 bajo TABLA, podio, APRENDER, SOLITARIO, «POD REPARADO», etiqueta 9 V del plano | varios | Reportado |
| Baja | La PISTA de «Pinta y aguanta» no mira el momento; «todo salió a la primera» aunque se pidió pista; «Ya jugué» no comprueba nada | | Siguen de antes |
| Por confirmar | LOGROS se abrió solo tras «Ir a jugar»; «Esa pieza ya está en la placa» tras arrastres correctos; con teclado en mA las puntas pasan por la fuente | | Vistos una vez o solo en código |

**Arreglado después (5-dic):** la linterna ya no sortea 470 Ω con 12 V; el amperímetro, sobre 200 mA, avisa que salta su fusible en vez de dar la cifra; la lección 7 pide quitar la R vieja y su pista dice cómo.

## Qué arreglar primero

1. Linterna: que la pila y la resistencia sorteadas den 10 a 20 mA.
2. Amperímetro: no mostrar miles de mA.
3. Lección 7: pedir quitar la R vieja.
4. Decidir si «Pinta y aguanta» debe exigir calcular (hoy basta mirar el color).

## No probado

Duelo entre dos equipos, teléfono real, personas, Tab con teclado físico, lección 12 completa, lecciones 9 a 13 por novatos.

El novato E marcó «Acepto participar» en el test dentro de su navegador temporal; esos registros no deben mezclarse con datos reales.
