# TESTER 2 - Experto en electronica (juega poco)

Fecha: 11-nov-2026. Prototipo local `http://localhost:5173/` (transport local), alias `Tester2`, localStorage borrado al empezar. Desktop (~800x862) y movil 360x800 (restaurado a desktop). Capturas en `C:\Users\holaq\AppData\Local\Temp\claude\b8b9ce33a979b314\2c4da654-2a4d-4811-97d0-c0bccd5bfc47\scratchpad\tester2\` (30 archivos numerados, citados como [NN]). No edite archivos, ni git, ni despliegue, ni graphify.

Metodo: jugue por la interfaz (Practica Normal y Experto; Jugar solo Progresivo+Suave y Experto+Duro; movil en Experto) y ademas verifique la correccion tecnica **en masa** importando el motor del arbitro en la pagina (`generador.ts`, `pods.ts`, `medir.ts`): calcule yo con V=I*R, LED 2 V, diodo 0,7 V, 10-20 mA, divisor 4-5 V, y compare con la solucion del juego. Lei el codigo solo para localizar textos y reglas; los datos de abajo son medidos, no supuestos.

## 1. Resultado global de correccion tecnica

El motor es muy solido. **No encontre ningun pod con solucion ambigua ni con respuesta distinta a la mia** en 13 044 zonas generadas (niveles 1, 2, 3 y mixto x 400 semillas). Detalle:

| Verificacion | Muestra | Resultado |
|---|---|---|
| LED / cabina (2 LED en paralelo) / protegido: mi calculo con bateria ideal vs `solucion` | 5 104 zonas | 0 diferencias, 1 sola opcion valida |
| Divisor (4-5 V en R2) | 485 | 0 diferencias |
| Combinar (R unica / serie 440 / paralelo 110) | 324 | 0 diferencias |
| Fusible nivel 2 (consumo 0,7 A, falla 2,5 A) | 1 398 | siempre 1 A; 0,5 A corta con consumo normal; 3 A no corta la falla |
| Fusible nivel 3 (consumo, falla = 1,3x, F/T) | 2 358 | siempre el menor calibre >= consumo (T si es motor): unico |
| Cadena (continuidad, pieza muerta) | 1 496 | 1 sola jugada correcta (la validacion interna lo impone) |
| Aguja verde/ambar/roja vs veredicto de CHECK | 19 759 lecturas | 0 discrepancias (2 534 sin color: fusibles 1 A y 3 A, por diseno) |
| Lectura numerica vs ley de Ohm | 7 614 lecturas | diferencia <= 0,06 V (<= 0,5 %) |

Unica "no cuadra" con papel y lapiz: el motor modela una **resistencia interna oculta de 0,5 ohm en la bateria** (circuit.ts). Resultado: bateria de 9 V mide 8,9 V sobre 2 lamparas, 8,65 V sobre el calefactor, y 15 V con 100 ohm da 12,94 V en R. Un estudiante que mide y espera 9 V se pregunta por que (ver Bajo B3).

## 2. Pods y mecanicas jugados: respuesta esperada vs juego

| # | Contexto | Pod (V, opciones) | Mi respuesta (calculo) | Juego | |
|---|---|---|---|---|---|
| 1 | Practica Normal | Cabina, 2 LED en paralelo, 4,5 V; 220/100/470 | 100 ohm: (4,5-2)/100/2 = 12,5 mA c/u; 220 da 5,7 mA (poco) | 100 correcto; 220 = "poca luz"; R mide 2,49 V | coincide |
| 2 | Normal | Radar LED 3,7 V; 1000/470/100 | 100: 17 mA | 100; 470 = ambar "frena demasiado" | coincide |
| 3 | Normal | Fusible N2 9 V, "Consumo 0.7 A - En falla 2.5 A"; 1/0.5/3 A | 1 A | 1 A. 0,5 A mide 9 V (abierto), "corta con el consumo normal"; 1 A y 3 A leen ~0 V ("?" sin color) | coincide |
| 4a | Normal | Cadena 15 V: LED, cable, 1000 ohm; repuestos LED/cable/1000/220 | Medir continuidad; R=(15-2)/13 mA = 1000 | LED muerto ("No pasa"), cable y R "Pasa" (R lee 1000 ohm); cambiar LED = correcto | coincide |
| 4b | Normal | Divisor 9 V, R1 470; 220/100/470 | R2=470: 4,5 V | 470, mide 4,5 V "Salida correcta para el Arduino" | coincide |
| 5a | Normal | Combinar 9 V (2x220) | serie 440: 15,9 mA | serie; mide 2 V, "LED correcto" | coincide |
| 5b | Normal | Luces (breadboard con cables) | paralelo | paralelo, 8,9 V por luz. Serie: 4,5 V "poca bateria" + CHECK "brillan debil". Corto: medidor dice entre que puntos | coincide |
| 5c | Normal | Motor + interruptor | serie | serie, motor 8,9 V, interruptor 0 V | coincide |
| 6 | Experto (practica) | Cabina 15 V; bandas | 470 (amarillo-violeta-marron): 13,8 mA c/u | 470; R mide 13 V | coincide |
| 7 | Experto | LED 9 V; 470/100/220 por bandas | 470 | 470 | coincide |
| 8 | Experto | Fusible N3 12 V "Consumo 18 A - En falla 23,4 A"; F20/T0,5/T10 | 18 <= x < 23,4 -> F20 | F20; T10 "corta con el consumo normal" | coincide |
| 9 | Experto | 4 zonas: LED 15 V, 2 LED 15 V, LED 9 V, LED 9 V | 1000, 470, 470, 470 (por bandas) | aceptado | coincide |
| 10 | Experto | Placa exp. 5 V "Enciende el LED sin quemarlo": R220 + LED + 3 cables | R=(5-2)/220=13,6 mA | aceptada; R mide 3 V | coincide |
| 11 | Solo Progresivo+Suave | fusible N1, cadena 15 V (R1000 muerta), LED 3,7 V, fusible N2, luces+divisor (R1 1000) | 1 A / cambiar R1000 / 100 / 1 A / paralelo + R2=1000 (4,5 V) | todo coincide | coincide |
| 12 | Solo Experto+Duro | cabina 9 V, LED 3,7 V, **fusible motor 13,5 A / falla 17,6 A (F15, T15, cuchilla beige)**, LED 4,5 V, LED 3,7 V, placa "con dos resistencias" | 220 / 100 / **T15** (arranque) / 220 / 100 / 2x220 en serie | F15 = "Corta sin falla: es muy fino o muy rapido"; T15 correcto; el CHECK de la placa no llego a validarse (el Duro termino antes) | coincide (placa sin confirmar) |
| 13 | Movil Experto (via motor) | Protegido 9 V, fusible motor 4,5 A/5,9 A, placa "Protege el LED de la polaridad invertida" 12 V | 470 (13,4 mA); T5; diodo en serie + R560 (16,6 mA; R1000 daria 9,3 mA = poco) | el motor coincide en los dos primeros; la placa solo en el motor (no la arme por UI) | coincide |

Tutoriales (Aprender > Mecanicas): verifique con el motor que cada afirmacion de sus textos es cierta con su semilla (1000 ohm = ambar, 100 ohm = rojo, "3 A no corta la falla", "7,5 A no corta los 2,3 A", "F2 se funde al arrancar", "a R le quedan 3,3 V", "R2=R1 reparte por igual", "en paralelo al motor haria corto"): **todas correctas**. Tabla de colores [29]: cifras y multiplicadores correctos (oro +/-5 %); cuchillas [30]: 5 beige, 7,5 marron, 10 rojo, 15 azul claro, 20 amarillo, 25 blanco, 30 verde = correcto.

## 3. Problemas priorizados

### ALTO
1. **Pestanas de zona "LED 1 / 2 LED / LED 2 / LED 3"** (Experto, pods de 3-4 zonas) [13]. Conviven "2 LED" (la cabina con dos LED) y "LED 2" (el segundo LED suelto). Un tecnico lo lee dos veces. Ademas "COMBINAR" y "DIODO" son jerga/pieza, no zona. Fix: usar el nombre de zona del pod (Radar, Cabina, Turbina, Reactor) o un icono, nunca numerar.
2. **Progresion/recompensas incoherentes con lo jugado** [09][10][16][19][22]: en 3 sesiones (~14 min) el alias paso de Aprendiz a **Maestro (2 010 XP, "rango maximo")**; una practica de 5 pods da +500/+600 XP; **perder** (3/5 pods) da +340 XP; tras jugar **Progresivo** sale "!FACIL COMPLETO!" y la insignia "Facil completo / Termina el nivel Facil" sin haber jugado Facil (Progresivo solo llega a nivel 2); la insignia "Ganador: Gana un duelo" tras ganar a un bot. Rango y nave pierden valor motivador y los datos (insignias 5/7 a los 14 min) no dicen nada de lo aprendido.

### MEDIO
3. **Regla F vs T del fusible de motor no deducible** [21][12]. El multimetro lee igual F15 y T15 ("? 0 V - Pasa con consumo normal. Mide ohm"); el enunciado dice solo "Aguanta lo normal y corta la falla" y el unico dato es el rotulo "Motor 13,5 A - En falla 17,6 A". Solo tras fallar aparece "es muy fino o muy rapido". El jugador acierta por azar la primera vez (1 de 2). Sugerencia: icono de arranque junto a "Motor" o una linea "Arranca con picos" en el rotulo.
4. **"F: rapido (se funde al instante)"** [30] es enganoso: un F bien dimensionado NO se funde al instante con la corriente normal; solo reacciona rapido a la sobrecarga. Y "Elige el valor justo sobre el consumo" = 1,11x en el juego; la practica real es 125-150 % (para 13,5 A un tecnico elegiria 20 A, el juego exige 15 A). No es ambiguo porque el pod muestra "En falla 1,3x" (con esa cifra 20 A no corta), pero la tabla deberia decirlo ("entre el consumo y la falla").
5. **Tarjeta "!SE QUEMO! Los cables se tocaron: cortocircuito"** [18]: el corto del ejemplo era + y - unidos por cables, no "cables que se tocan". El medidor lo explica bien ("Corto entre el punto inferior (luz izquierda) y el superior (luz derecha). Tocalo", [17]); la tarjeta deberia decir "un camino directo entre + y - sin carga".
6. **"Toda la bateria: corto solo"** [05] (fusible 0,5 A): "corto" se lee cortocircuito; es "corto/se abrio solo" (fusible abierto = toda la tension en sus bornes).
7. **Solapes y texto cortado**: HUD izquierdo "BONO" sobre "ENFR/ESC" ilegible [26]; la flecha amarilla del pod tapa "VERDE: LISTA" de la leyenda [08][13]; "Habilidades: ...FUSIBLE POR TAMANO 1/3" cortado por la caja [22]; en la protoboard "Arrastra de una tira a otra." sale **duplicado** [15]; cables azul y verde superpuestos sobre la misma recta (no se distingue cual une que) [15]; en la protoboard el objetivo queda truncado con "..." bajo el multimetro [14].
8. **Quitar un cable de la placa es opaco**: tocar el cable selecciona la pieza ("Pulsa QUITAR para devolverla"); el medidor dice "Tocalo" pero tocar mide. Tuve que quitar una lampara y rearmar para arreglar un corto. Con la fuente "=" caida (ver 9) y las 5-6 gavetas la protoboard es lo mas dificil de aprender solo.
9. **"=" dibujado como ":"** [06]: la fuente no tiene "="; `aPixel` lo cambia por ": " -> "Divisor con R1: R2 y 6 V", "Divisor con 6 V y R2 el doble de R1". Ambiguo (parece razon). Usar "iguales" / "R1 igual a R2".
10. **Dificultad**: rival Suave (Progresivo): 3 pods en 2:49 (~56 s/pod), batible. **Duro en Experto**: 5/5 pods en 1:43 (~21 s/pod, 4 limpios, 0 quemados) mientras yo leia bandas [23]. Para quien lee color a color es imbatible: Duro/Experto no deberia ofrecerse sin aviso, o el bot Duro deberia leer mas lento en Experto. Progresivo = pods 1-3 nivel 1, 4-5 nivel 2 (no llega a Experto): curva razonable, "Empieza facil y sube de dificultad" es correcto pero solo sube un escalon.
11. **Medidas de 2 s en Jugar solo: verificadas** (2000 ms la 1.a, 2500 la 2.a, 3000 la 3.a en la misma zona; practica 1000 ms). Coherente con la ayuda "cada medida en la misma zona tarda mas".

### BAJO
- B1. Prefijo "!" / "?" en la lectura ("! 2 V", "? 8,7 V") [03]: es el marcador de color para daltonismo (ambar / gris) pero sin leyenda parece un error o un factorial.
- B2. La lectura del LED es siempre 2 V sin importar la corriente (poco/correcto/quema): el veredicto sale solo de la aguja y no se puede deducir con ley de Ohm midiendo el LED; midiendo la R si (2,49 V -> 12,5 mA) [03][11]. Sugerir que la ayuda diga "mide en la resistencia".
- B3. Resistencia interna oculta 0,5 ohm: bateria 9 V lee 8,9 V (luces) y 8,65 V (calefactor). Explicarlo una vez ("la bateria tambien se cansa").
- B4. Decimales mezclados: "0.7 A", "2.5 A", "0.5 A", "4.5 V" con punto frente a "23,4 A", "T0,5", "3,7 V" con coma [04][12].
- B5. "CASI" tras cualquier respuesta equivocada de la puerta (incluso 440 ohm por 110). Cabecera "PASO 1" fija. Pregunta de 2x220 despues de resolver un LED de 100 ohm (sin relacion) [06]. La misma variante ("6 V y R2 el doble de R1") se repite a dos pods de distancia.
- B6. "Igual que antes (antes 2 V). LED correcto: brillan bien." mezcla singular/plural; al medir el interruptor sigue el texto viejo "El motor recibe lo que necesita".
- B7. Tabla de fusibles titulada "TABLA DE COLORES" [30] y "5x20 / 6,3x32" sin "mm".
- B8. "Divisor: poco < 4 V": un Arduino de 5 V ya lee HIGH desde ~3 V; "al Arduino le llega poca tension" con 3,5 V seria falso (en los pods generados las distractoras dan <3 V, asi que no se manifiesta).
- B9. Rotulos "Frena poco/algo/medio/mucho" (100/220/470/1000): "algo" vs "medio" no ordenan. Etiquetas de gaveta "REGIST." (Resist.) [14].
- B10. Aprender: el nivel de practica vuelve a Facil tras recargar. "Primer record" aparece tambien en la 2.a practica (otro nivel).
- B11. "corta la falla" (pista de fusible) = "se funde ante la falla"; "frena" por "limita": aceptable para novatos, con la salvedad anterior.

## 4. Puntos del tutor del 11-nov

| Punto | Veredicto | Evidencia |
|---|---|---|
| Menos texto | PARCIAL | Pods mayormente con 1 frase, pero rotulos pequenos/cortados (Consumo/En falla, "Habilidades") y tarjetas de 4 lineas [22]; el hint de la protoboard duplicado [15]. |
| Mecanicas que se sienten distintas | CUMPLIDO | Arrastrar R (LED), fusible por consumo, continuidad en cadena, divisor, luces/motor con cables, protoboard con gavetas, colores por bandas: 7 gestos distintos. |
| Fusibles comprensibles | PARCIAL | Nivel 2 CUMPLIDO ("Consumo 0.7 A - En falla 2.5 A", 0,5 A mide 9 V y avisa, 3 A no corta). Nivel 3: bien con "En falla"; F vs T de motor no deducible (Problema 3). |
| Componentes reconocibles (motor, interruptor, LED quemado) | PARCIAL | Motor = disco "M" con eje y boton rojo de interruptor se entienden en contexto [26]; calefactor = rejilla; lamparas se apagan/oscurecen tras el corto; diodo y LED con simbolo correcto [27]. No distingue bien "LED / LED giro" (cadena). |
| Pestanas de zona | CUMPLIDO con matiz | Leyenda rojo/verde/cian, auto-salto a la siguiente zona tras CHECK, check verde. El matiz es la numeracion (Problema 1). |
| Tras el tutorial sigue la partida | CUMPLIDO | Al saltar Primeros pasos el juego entro directo en la partida (sin pasar por el menu, con "AVERIA!"). No jugue los mini-tutoriales completos (ya los hizo Tester 1). |

## 5. Datos de fin de partida

- **Progresivo/Suave (gane)** [20]: Tu 570 puntos, tiempo 3:23, pods 5/5, **limpios 4, quemados 1** (el 1 fue mi corto en luces: coincide). Rival Bot: 320 pts, 3/5, limpios 1, quemados 0. "Que repasar: Luces en paralelo (un camino cada una). Tu pod mas lento fue el 5 (2:24)": **coherente** con mi fallo (serie y corto) y con la duracion real.
- **Experto/Duro (perdi)** [23]: Bot 580 pts, 1:43, 5/5, limpios 4, quemados 0. Yo 340 pts, 3/5, limpios 2, quemados 0, tiempo 0:52. "Que repasar: Elegir el fusible por tamano y color. Pod mas lento 3 (0:27)": **coherente** (mi unico fallo fue F15 en el motor). Matiz: "0:52" es la suma de mis 3 pods, no la duracion de la partida (1:43).
- Habilidades: "Frenar corriente LED 2/3, Fusible por tamano 1/3": consistentes con mis intentos (3 pods de fusible N3, 2 aciertos = 67 %).
- Carrera final: "Cada llama es un pod despachado sin quemar piezas" consistente con 4 limpios. Redundancia ya reportada por Tester 1 ("!GANASTE!" + "Gano Tester2...").
- Lo que falla es el valor de las recompensas (Problema 2), no el conteo.

## 6. Consola y movil (360x800)

- Movil: Experto completo (LED, fusible con motor, 3 zonas con "Diodo", protoboard) cabe sin scroll horizontal; botones al alcance del pulgar [24]-[28]. Unico: HUD izquierdo solapado (Problema 7) y "MOTOR 4,5 A - EN FALLA 5,9 A" pegado al borde derecho [25].
- Consola, errores: (a) `File failed ... bitmapfont titulo xml/image` en cada recarga (el titulo se dibuja igual); (b) `WebSocket ws://localhost:8787 failed` x4 (esperado sin arbitro); (c) un `TypeError: Cannot read properties of undefined (reading 'lectura')` en `ContraBotTransport.delBot` (contraBot.ts): **lo provoque yo** llamando `net.jugarSolo(alias, 1, "suave")` por JS con una dificultad que no existe (`perfil` undefined); desde la interfaz las dificultades son validas y no ocurre. Sin errores durante el juego normal por la UI.

## 7. Lo que NO pude probar

- **Duelo en linea contra una persona** (no hay arbitro local): latencia, "el rival reparo" con humano, desconexion, salas.
- Rival **Medio** (lo hizo Tester 1), Oleadas, audio/musica.
- La validacion por UI de la placa "con dos resistencias" (el Duro cerro la partida antes) y de la placa "Protege la polaridad invertida" (solo motor y vista movil).
- Los 14 mini-tutoriales completos paso a paso (verifique sus textos y semillas con el motor, no la animacion de la mano).
- Practicar en **Progresivo**: no existe (Aprender solo ofrece Facil/Normal/Experto).

Notas de ejecucion: use un `setInterval` de `loop.step` para que el lienzo no fuera un fotograma tarde (borrado al terminar); alias/estado de otros testers se borro con `localStorage.clear()` (el juego volvio a poner mi alias); la pagina quedo en el menu/solo en desktop.
