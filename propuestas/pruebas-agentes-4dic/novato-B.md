# Prueba de jugador novato B (4-dic)

Perfil: 17 años, impaciente, sin saber electrónica, sin tutorial. Pantalla 375x812.
Aviso de honestidad: soy un agente de IA interpretando al novato. Mis toques son lentos (varios segundos) y en algún momento pude acertar por conocimiento previo; lo marco donde pasó. Usé unas 190 órdenes, más que el presupuesto de 150.

## 1. Veredicto: PARCIALMENTE
Completé los 5 retos de Práctica fácil (+450 XP, rango Técnico, tiempo mostrado 17:08, inflado por mi lentitud). Aprendí cosas concretas porque los mensajes de error explican qué pasó. Las palabras (mA, bornes, corto) y el porqué quedan flojos, y de paralelo no vi nada.

## Diario
- Carga: leí "Un LED sin resistencia se quema: protégelo."
- Intro saltada. No pude escribir "NovatoB" (mi herramienta no teclea); la práctica no pidió nombre.
- La práctica está en APRENDER > FÁCIL > PRACTICAR SIN RELOJ. JUGAR lleva a bot o multijugador.
- Pod 1 (fuente y multímetro): puntas en la fuente, girar perilla, medir la luz (2,00 V). Al pasar a mA moví una punta antes que la otra: chispazo, FUSE, luz quemada. "Poner luz nueva" reinició el pod entero. Segunda vez: "Sale negativo", cambié las puntas; "la fuente tiene que quedar en 9 V", moví la perilla y pasé.
- Pod 2 (pintar 220, 390, 560 y aguantar): pintadas a la primera con la tabla. La ronda la fallé 5 veces (23 %, 4 % y tres luces quemadas). Pasé con 64 % dejando 220 y luego 220+390, con toques cronometrados por script.
- Pod 3 (luz de arranque): resistencia sin color, pintar 180, cable suelto al +, interruptor. Sin fallos.
- Pod 4 (protoboard): usé PISTA y pasó a la primera. Elegí la 470 porque la recordaba del pod 1.
- Pod 5 (con interruptor): cogí una resistencia sin leerla (era marrón-negro-marrón) y puse la luz al revés a propósito, como error de novato. Mensaje "está al revés"; al corregir se quemó. Cambié a azul-gris-marrón y funcionó.
- Final: carrera, "Lo que practicaste", "Recompensas".

## 2. Lo que me enseñó el juego
- a) Resistencia: protege la luz y frena las cargas. "Poca luz: sobra resistencia" y "¡Se quemó! Muy poca resistencia para ese voltaje." (pod 2); "agrega una resistencia que proteja la luz." (pod 5). Con más resistencia vi menos mA.
- b) LED sin resistencia: se quema, según la pantalla de carga. No lo probé sin ninguna; sí vi quemarse con poca ("Esa luz quedó con muy poca resistencia en su camino", pod 5).
- c) Sentido del LED: sí importa. "La pata larga (+) es donde empiezas a estirar", "tiene lado +", "No enciende: una luz está al revés."
- d) Colores: la tabla del pod 2 con franjas "cifra, cifra, ceros". Negro 0, marrón 1, rojo 2... blanco 9. Lo de "ceros" frente a "x10" lo deduje, quizá ayudado por conocimiento propio. La franja dorada: no lo aprendí.
- e) Voltaje y corriente: a medias. El voltaje es el "empuje" ("Más empuje: más cargas por segundo y más luz") y mA son "cargas por segundo". La palabra "Corriente" sale en el paso del puente.
- f) Multímetro: en V, una punta a cada lado ("La luz se queda con unos 2 V de los de la fuente"). En mA hay que abrir el camino ("las cargas deben pasar por dentro: usa el hueco del puente"); "En mA el multímetro es un cable: ahí hizo un corto"; "Sale negativo: las puntas están cambiadas."
- g) Serie: "En serie, las resistencias se suman." (final del pod 2). Paralelo: no lo aprendí.
- h) Protoboard: "Los 5 huecos de una columna están unidos. El camino es: línea + -> resistencia -> luz -> línea -." (PISTA del pod 4). Las líneas de arriba y abajo las entendí por el color.

## 3. Resuelto por prueba y error sin entenderlo
- Qué resistencias meter en cada voltaje del pod 2: probé hasta ver verde; no sabría calcularlo.
- Qué resistencia elegir en pods 4 y 5: por memoria o descarte, sin criterio.
- El ajuste fino de la perilla en el pod 1.

## 4. Atascos y confusiones
- "PRACTICAR SIN RELOJ", pero el pod 2 es una ronda contra el tiempo.
- Pod 1: "bornes", "mA", "DC V", "COM", "FUSE", "corto" sin explicación. Perder todo el pod por un chispazo desanima.
- Pod 2: la pila cambia muy rápido ("En 5 s: 12 V"), "Repetir la ronda" arranca de inmediato sin tiempo para preparar, y hace falta fallar para saber qué combinación sirve. Mi lentitud agrava esto; no sé cuánto le costaría a una persona.
- La suma en serie se explica solo después de ganar.

## 5. Posibles bugs
1. Texto encimado en SOLITARIO: JUGAR > JUGAR EN SOLITARIO, "VOLTAJE, RESISTENCIAS, REPARAR Y ARMAR" se monta sobre "RIVAL".
2. Igual en APRENDER: "Y ARMAR" queda tapado en parte por los botones de naves.
3. Pod 1, 9 V incoherente: girar la perilla en un solo arrastre hasta 9,50 V (el paso avanza), medir la luz, quitar puente, mA, puntas en el hueco: "Estás midiendo a otro voltaje: la fuente tiene que quedar en 9 V." Probablemente avanzó al pasar por 9 durante el giro (suposición).
4. Pod 1, trampa en mA (bug o diseño): medir la luz, quitar puente, elegir mA (puntas aún en la luz) y arrastrar solo la roja al contacto superior del hueco: chispazo antes de poder mover la negra, siguiendo el orden de la instrucción. "Poner luz nueva" reinicia desde el primer paso.
5. Menor: al ganar el pod 2, el cartel "¡POD REPARADO!" se encima con "Repetir la ronda".

Errores técnicos (/errores): ninguno (lista vacía).

## 6. Tres mejoras para un principiante
1. En el paso de mA, no castigar el estado intermedio (evaluar con las dos puntas puestas o devolverlas al elegir mA) y, tras quemar, volver al paso actual.
2. Pod 2: primera ronda pausada (que la pila espere), botón para preparar antes de repetir, y explicar "en serie se suman" antes de la ronda.
3. Explicar en una línea cada palabra cuando aparece (resistencia, mA, bornes, corto), tocable.

## 7. Hasta dónde llegué y qué no probé
Llegué: Práctica fácil 5/5, resumen y recompensas (nave Burbuja, insignias "Primer pod" y "Fácil completo").
No probé: nivel Normal/Experto, bot, multijugador, tutorial, Ruta protoboard, test de aprendizaje, botón TABLA (usé la tabla integrada al pintar), cajón Capacitores, escribir alias, Logros.
