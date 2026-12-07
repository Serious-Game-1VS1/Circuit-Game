# Plan partida v3 (protocolo 4)

Fuentes: `BOCETO-CARRERA-v3.html`, `MEZCLA-MECANICAS.md`. Decisiones del usuario: 5 pods en orden fijo; protoboard real pixel-art; SIN fusibles en la partida; USB 5 V arrastrable; pintar R en pantalla aparte con tabla de colores; capacitor electrolítico con polaridad; LED quemable/reemplazable; física como en la vida real; todos los modos a la vez; Ruta a pixel-art en fase 2.

## Hallazgos
- Práctica y bot corren el árbitro dentro del bundle del cliente (practica.ts, contraBot.ts). Solo el 1v1 en línea puede mezclar versiones.
- El bot (contraBot.ts) usa `candidatos(EjercicioVisto)` y `evaluarEjercicio`; en la linterna hace trampa (`veredictoEj` siempre "correcto"): rehacer.
- `FAMILIAS_VALIDAS` (docente/enviar.ts) no incluye los ejercicios; ya se omiten del POST. `repasar[].circuito` es texto libre.
- «fusible» en ejercicios.ts sale. En placa3.ts/labEscena.ts/lab.ts/pods.ts (familias legacy) pertenece a la Ruta: NO tocar en esta fase.
- `evalua()` tiene `mA(9, …)` fijo: parametrizar la tensión (USB = 5 V).
- `Result.hayMas` ya existe: sirve para PROBAR por ola del pod 5.

## Contrato protocolo 4
- `PROTOCOL_VERSION = 4`; `Hello.version?: number`. Sin version o <4 → `Full{reason:"cliente antiguo: recarga la página"}`. Cliente v4: `Welcome.version !== 4` bloquea en 1v1.
- `Verdict` NO cambia. La causa fina la explica el cliente con su estado. Aditivos: `ZonaView.progreso?: number`; `Medida.pasa` también para ejercicios (modo "continuidad").
- `FamiliaEjercicio = "reparar" | "medir" | "voltaje" | "armar" | "freno"` (se eliminan empuje, linterna; «freno» = id interno del pod 5, rótulo «Pinta y aguanta»).
- Jugada: texto corto con `#n` al final; todo parseo devuelve null si no encaja.

Pods (lo secreto no viaja):
1. `reparar {nivel 0-2, v:5, dado?:ohm, cap?:boolean}`. Nivel 0 trae `dado`; 1 calcula R; 2 suma capacitor y colores. Jugada `p:<ohm|0>:<flags>[:c<µF>]`, flags `u` USB conectado, `s` interruptor cerrado, `i` LED invertido, `k` capacitor invertido. "mal": sin u, sin s, con i, con k, ohm=0. I>30 mA → "se quema". Si no, `zonaLuz(mA(5,R))` (justa=correcto; poca/mucha → "poco"/"demasiado"). Reemplazos son estado del cliente.
2. `medir {nivel, v, cadena:string[] (rótulos desde +: "pila","sw","r220","led","cable"), falla:"interruptor"|"cable" (secreta)}`. Puntos `a~b`. Medida: tensión da voltios; continuidad da `pasa`. Interruptor abierto muestra todo el voltaje entre sus patas; cable roto da OL. Presupuesto `PRESUPUESTO_MEDIDAS` (3). Jugada `x:sw|x:cable`.
3. `voltaje {nivel, vmax:12, led}`. Jugada `v:<0..12 paso 0.5>:p:<ohm>`. "correcto": 10≤I(V)≤20 mA y I(12 V)≤30 mA (R≥~334 Ω). I(V)>30 → "se quema". Poca/mucha → "poco"/"demasiado". I(V) bien pero I(12)>30 → "mal". El sorteo garantiza solución.
4. `armar {nivel 0-2, ramas:1|2, ledAlReves?}`. Gramática `m:` de la protoboard (partes w/r/l/s); fuente USB 5 V; `o` de R libre (la pintó el jugador); `u` si hay que marcar USB. Con `ramas:2`, R propia por rama. Sin nivel 3 con `plano`. Primer LED al revés en nivel 1.
5. `freno {nivel, pedido:[r1,r2,r3], olas:[4.5,9,12], dur, aviso}`. Jugada por ola `w:<k>:<mask 1..7>:<r1>,<r2>,<r3>`; el árbitro verifica pintado==pedido y que mask deje la luz justa en la ola k. `olasOk` por zona (Seat); al completar 3 se repara; mientras, `hayMas:true` y `ZonaView.progreso`. Se elimina `ok:..:%` y `VERDE_MIN`.

Compatibilidad: sin modo mixto; árbitro v4 y cliente v4 a la vez. localStorage: conservar claves viejas, solo agregar nuevas.

## Tareas
- T0 (serial): partir `spike/src/engine/ejercicios.ts` en `ejercicios/{reparar,medir,voltaje,armar,freno,comun}.ts` + index que re-exporta (misma ruta de import); congelar tipos del contrato; `PROTOCOL_VERSION`; firmas con `throw`; extender `Mesa` (retos/dibujo.ts) con `medir(punto, modo)`.
- T1a-e (paralelas, tras T0, una por pod): `evaluar`, `candidatos`, `sortear` + test del pod. T1f (serial): `sorteoEjercicios.ts` (RUTA_EJERCICIOS 3 niveles + mixto, 5 pods en orden fijo, rival con otros valores), `generarEjercicios`, `validar-sorteos.ts`.
- T2 (árbitro, paralela a T1): `arbiter.ts`, `pods.ts`: gate de versión, `medirEjercicio` con continuidad, `olasOk`/`hayMas`/`progreso`.
- T3 (marco cliente): `taller.ts`, `retos/marco.ts` (nuevo), `retos.css`, arte SVG/CSS: reloj cuenta atrás, carrera TÚ/rival, nave en bahía, globo de pista, reto a todo el alto sin scroll, `NOMBRE`/`logro`/`crear` con los 5 tipos.
- T4 (compartidos): `retos/pintor.ts` (pintar R + tabla de colores), `retos/usb.ts` (arrastrar cable PC→módulo), `spike/src/engine/fisica.ts` (VF=2, IBURN=30, RC=100, LED, capacitor, RC) usado por ambos lados.
- T5 (vistas, 5 en paralelo): `reparar.ts`, `medir.ts` (reemplaza linterna.ts), `voltaje.ts` (reemplaza empuje.ts), `armar.ts`+`protoboard.ts`, `freno.ts`.
- T6 (elegir nave): `inicio.ts` (hangar ya existe), `carrera.ts`, `perfil.ts`. Nave del rival derivada del alias/semilla (sin mensaje nuevo).
- T7 (bot/analítica): `contraBot.ts` (COMPLEJIDAD, quitar hack linterna, medir en pod 2, `hayMas` en pod 5), `podio.ts`, `dominio.ts`, `spike/src/docente/analitica.ts` (claves nuevas; viejas siguen leyendo). `FAMILIAS_VALIDAS` solo si Supabase tiene las familias.
- T8 (limpieza, serial): quitar fusibles de ejercicios.ts, borrar empuje.ts/linterna.ts, actualizar comentario de protocolo, registrar sprites nuevos en `cliente/scripts/copiar-arte.mjs` (`USADOS`).

Tests a reescribir: spike/test/ejercicios.test.ts, arbiter.test.ts, ronda-correcciones.test.ts, sim/duel.ts; cliente/test reparar, empuje (borrar), contraBot, practica, pantalla, mesaTextos. No tocar: placa3 (spike y cliente) y lab.test.ts (Ruta). Nuevos: física, gate de versión, olas del pod 5, continuidad del pod 2.

## Hecho
T0 compila (tsc spike y cliente). T1: tests por pod en verde, 2000 sorteos resolubles y deterministas. T2: práctica y duelo con bot completos en test; hello sin versión → Full; reconexión conserva progreso. T3: sin scroll a 375×640, captura comparada con el boceto. T5: se resuelve y falla a mano en el navegador; jugada exacta del contrato. T7: el bot completa los 5 pods en las 3 dificultades. T8: grep de `fusible|FUSIBLES|empuje|linterna` en ejercicios*, retos y taller.ts = 0; `npm test` verde; humano juega práctica y 1v1.

## Pendiente
Pod 5 sin boceto propio; Ruta aún con fusible (fase 2); desplegar solo con permiso (cliente + árbitro juntos).
