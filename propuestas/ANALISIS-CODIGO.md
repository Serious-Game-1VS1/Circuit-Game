# Análisis de código obsoleto o sin uso (solo lectura)

Fecha: 14-nov-2026. Rama `audio`. Alcance: `cliente/src`, `spike/src`, tests, scripts, assets, dependencias, docs.
Nada se borró ni se editó; este es el único archivo creado.

## Método (reproducible)

| Qué | Cómo | Resultado |
|---|---|---|
| Variables/imports/params sin leer | `npx tsc --noEmit --noUnusedLocals --noUnusedParameters` en `cliente/` y `spike/` | `spike/` limpio; `cliente/` 15 avisos (sección A) |
| Exports sin importadores | script Node propio (no se instaló nada): por cada `export` cuenta referencias en TODO el árbol (src, test, scripts, html) fuera de su archivo | ~250 exports sin uso externo; la mayoría los usa el propio archivo (solo sobra la palabra `export`). Los realmente muertos están en la sección B |
| Archivos sin importadores | script Node: archivos de `src/` que ningún otro `.ts/.mjs/.html` nombra | solo `cliente/src/alumno.ts`, `spike/src/docente/analitica.ts` (solo tests); el resto son entradas CLI de `package.json` |
| Assets | `cliente/src/atlas.json` (lista de sprites y anims) contra `cliente/public/arte` y contra el texto de `src/` (nombre completo, prefijo dinámico `` `${x}_...` ``) | 249 archivos = 245 sprites + 4 de fuente; ningún archivo huérfano fuera del atlas |
| Dinámicos | se revisó por separado: sprites por plantilla, anims `${chasis}_carrera`/`_reparado`, escenas, `familias.json` | ver sección G |
| `graphify query` | se usó al inicio (comunidades: `enviar.ts`, `sprites.ts`, `generador.ts`, `INFORME-MODOS.md`) para ubicar los modos; la comprobación fina fue con grep | |

Clasificaciones: **SEGURO** = SEGURO-ELIMINAR; **ACT** = ACTUALIZAR; **MANT** = MANTENER; **RIES** = RIESGOSO.
Los 5 tipos de riesgo para la demo: **ninguno** / **bajo** / **medio** / **alto**.

Hallazgo estructural importante: `cliente/` importa código de `spike/` (`../../spike/src/...`: protocolo, árbitro, motor, `QUEMADAS_OLEADAS`). Por eso, quitar cualquier cosa de `spike/src/engine`, `protocol.ts` o `arbiter/` rompe el bundle del cliente aunque el árbitro no la use.

Archivos nuevos sin commit (untracked) en el momento del análisis, NO TOCAR: `cliente/src/perilla.ts`, `perillaVista.ts`, `vivo.ts`, `cliente/test/perilla.test.ts`, `vivo.test.ts`, `spike/test/envio-e2e.test.ts`, `registrar-partida-mock.ts`, `spike/docente-supabase/seed-familias.sql`. Además hay 48 archivos modificados sin commit en `cliente/src`, `cliente/test`, `spike/src`, `spike/test`.

---

## A. Avisos de `tsc --noUnusedLocals/--noUnusedParameters` (cliente)

| ID | Ruta:línea | Evidencia | Clase | Qué hacer | Riesgo demo |
|---|---|---|---|---|---|
| A1 | `cliente/src/intro.ts:11` | `const W = 360, H = 640;` `H` nunca se lee | SEGURO | quitar `H` | ninguno |
| A2 | `cliente/src/main.ts:12` | `import type { Nivel }` sin uso | SEGURO | quitar el import | ninguno |
| A3 | `cliente/src/perillaVista.ts:8` | importa `ANG_MIN` y no lo lee (archivo sin commit, mecánica 3 en curso) | RIES | dejarlo al dueño de la perilla | bajo |
| A4 | `cliente/src/taller.ts:13` | import `faltan` de `pantalla.ts` sin uso (solo lo usa `pantalla.ts:208`) | SEGURO | quitar del import de `taller.ts` | ninguno |
| A5 | `cliente/src/taller.ts:38` | imports `RETO` y `textoOpcion` de `vista.ts` sin uso en `taller.ts` (se siguen usando en `progreso.ts:42` y `vista.ts:169`) | SEGURO | quitar del import | ninguno |
| A6 | `cliente/src/pantalla.ts:136` | `nombreRival = (r, bot)`: parámetro `r` nunca leído | ACT | renombrar a `_r` o quitar; ojo con llamadores y test `pantalla.test.ts` | bajo |
| A7 | `cliente/src/tablero.ts:172` | callback `(p, j)` con `p` y `j` sin uso | SEGURO | `_p, _j` o `[puesta?.a,puesta?.b].forEach(() => ...)` | ninguno |
| A8 | `cliente/src/taller.ts:777, 1068, 1332, 1804` | parámetros `v`, `z`, `p`, `E` sin leer | SEGURO | quitar/prefijar `_` | ninguno |
| A9 | `cliente/test/progreso.test.ts:6`, `test/puertaDibujo.test.ts:2` | import `reparadas` y variable `a` sin uso | SEGURO | quitar | ninguno (solo tests) |

## B. Exports y funciones sin ningún uso real

Convención: "0 refs" = ni en `src` ni en tests ni en scripts. "solo test" = solo lo importa un test.

| ID | Ruta | Evidencia (qué busqué / qué encontré) | Clase | Acción | Riesgo demo |
|---|---|---|---|---|---|
| B1 | `spike/src/engine/pod.ts` (106 líneas) + `spike/test/engine.test.ts` | Modelo viejo del pod (cargas `radar/escudo/prop`). `grep "engine/pod"`: solo lo importa `engine.test.ts`. `spike/README.md:180` ya lo declara «resto del diseño anterior». `handoff*.md` lo citan (histórico) | SEGURO (par: archivo + su test) | borrar ambos y actualizar README:180 | ninguno (ningún módulo de producción lo carga; verificar `npm test` después) |
| B2 | `cliente/src/arte.ts` `fusibleGraf` (L131) | export con 2 refs, ambas en `arte.ts` (se usa en L160). Sí se usa | MANT | no tocar (solo sobra `export`) | — |
| B3 | `cliente/src/audio.ts` `botonSilencio` (1 ref = su declaración) | 0 refs en `src`/`test` | SEGURO | borrar la función (verificar que no esté en CSS/HTML: no aparece en `index.html`) | bajo |
| B4 | `cliente/src/colores.ts` `CSS_TU` (1 ref) | 0 refs | SEGURO | borrar | ninguno |
| B5 | `spike/src/arbiter/arbiter.ts` `PODS_TO_WIN` (L, 1 ref) y `REVANCHA_MS` (1 ref) | 0 refs en `src`, `test`, `cliente`. `PODS_TO_WIN` se desfasó (hoy se gana por pods despachados) | SEGURO | borrar ambas constantes | ninguno |
| B6 | `spike/src/engine/circuit.ts` `BATTERY_VOLTS`, `RESISTOR_OHMS` (1 ref cada una) | 0 refs en `src`/`test`/`cliente` (`test/sprites.test.ts` usa otro `BATTERY_VOLTS`, comprobar import antes) | RIES | confirmar con `grep -rn BATTERY_VOLTS cliente spike` antes de borrar | bajo |
| B7 | `spike/src/docente/almacen.ts` `leerPartida` (1 ref) | 0 refs | SEGURO | borrar (o dejarlo para el panel docente: ver C2) | ninguno |
| B8 | `spike/src/engine/placa3.ts` `FILAS`, `polar`, `plantillaDe` (1 ref cada una) | 0 refs en `src`/`test` | SEGURO | borrar, o quitar `export` | ninguno (placa3 es nivel 3, activo: comprobar con `placa3.test.ts`) |
| B9 | exports usados solo dentro de su archivo (≈110): p. ej. `cliente/src/tablero.ts` `TC`, `tablero3.ts` `GAV3`, `Estado3`, `Eventos3`, `dibujoPieza`, `taller.ts` `rectasTaller`, `net.ts` `SIN_CONEXION`, `urlDeSala`, `relayLocal`, `avisoDeJoin`, `pantalla.ts` `avisoVersion`, `ENVIADO_MS`, `perfil.ts` `RANGOS`, `Medalla`, `completoNivel1`, `Almacen`; en `spike`: casi todas las constantes de `arbiter.ts` (`COUNTDOWN_MS`, `SABOTAJE_*`, `MEJORA_*`, `POD_LIMIT_*`), `penalties.ts` (`COOLDOWNS_MS`, `RACHA_BONO`, `LARGO_EXTRA_MS`, `BURN_CARD_MS`), `protocol.ts` (muchos tipos de mensaje) | Referenciados solo en su archivo; el `export` es innecesario pero inofensivo. La lista completa sale de `node ex.mjs <carpeta>` (script en el scratchpad de la sesión; ver Método) | ACT (bajo valor) | quitar `export` si se quiere; no aporta nada a la demo | ninguno (no hacerlo antes de la demo: ruido de diff) |
| B10 | Test-only (la función solo la ejercita un test; en producción nadie la llama): `cliente`: `alumno.ts` (`leerAlumnoDeUrl`, `resolverAlumno`), `perfil.ts` (`aliasDeAlumno`, `aplicarAlumno`, `cambiarNivel`, `completoNivel2`), `audio.ts` (`setVolumen`, `reiniciar`), `relojJuego.ts` (`juegoPausado`), `tutorial.ts` (`esUltimo`, `textoPaso`, `basicoVisto`), `colores.ts` (`ohmiosDe`, `textoOhmios`), `multimetro.ts` (`textoDial`, `anguloTension`), `net.ts` (`sanearCodigo`, `elegirTransporte`) | `grep` solo en `test/` | MANT | las pruebas documentan comportamiento; tocar solo junto con su test | — |
| B11 | `cliente/src/alumno.ts` entero + `test/alumno.test.ts` | Único importador: su test. El v15 (PUBLICAR.md:369) quitó «ID de alumno» del aviso de privacidad; `alumno.ts` ya no se llama. Pero el contrato docente (`spike/DOCENTE-CONTRATO.md`) y `spike/src/docente/alumnos.ts` siguen contemplando `alumnoId` | RIES | decidir con el equipo del panel docente; si no habrá `?alumno=`, borrar `alumno.ts`, su test y `perfil.aliasDeAlumno/aplicarAlumno` | bajo (el flujo de entrada actual no lo usa) |

## C. Modos y variantes cortados o apagados

| ID | Ruta (líneas) | Evidencia | Clase | Qué hacer | Riesgo demo |
|---|---|---|---|---|---|
| C1 | **Fusible como variante** `spike/src/engine/generador.ts:68-73` (`fusiblePorDefecto`, `conFusible`), argumento `fusible` de `familias()` (L48), `familiaDe` (L107), `faltaCobertura` (L142) y `generar(...,fusible)` (L246) | Solo hay UN llamador con `true`: `cliente/src/practica.ts:26` (`generar(semilla, nivel, false, diag, true)` para los tutoriales de Aprender). `CIRCUITSYNC_FUSIBLE` no está en `serve.ts`, `PUBLICAR.md` ni `arbitro.env.example` (solo en `README.md` y el comentario de `generador.ts`). `familias.json` ya no tiene `"fusible"` en ninguna zona (usa `perilla`); `COBERTURA` tampoco | MANT | NO es código muerto: los tutoriales del fusible (mecánica 2) dependen de él. Lo que sí sobra es la lectura de `CIRCUITSYNC_FUSIBLE` (variable de entorno sin uso operativo): ACT = documentarla o quitarla tras la demo | alto si se toca (rompe el tutorial del fusible y las huellas de `diagnostico.test.ts`) |
| C2 | **Oleadas** (`generarOleada`, `oleadaDe`, `ENCADENADAS`, `validarPodOleada`, `QUEMADAS_OLEADAS`, `arbiter.oleadas`) | VIVO: `cliente/src/inicio.ts:356` (botón PRACTICAR llama `net.practicar(..., true)`), `taller.ts:456,906-914`, `main.ts:185`, `validar-sorteos.ts:56`, `penalties.ts` | MANT | no es obsoleto | alto si se toca |
| C3 | **Turbo / interferencia** | `grep -i "turbo\|interferencia"` en `cliente/src` y `spike/src`: `turbo` solo aparece como nombre de la animación visual `llama_turbo_cian` (carrera, inicio, taller) y el comentario de `protocol.ts:155` («llamas de turbo = despachos limpios, solo visual»). Interferencia: 0 coincidencias en código | MANT | no hay modo turbo/interferencia que quitar; el nombre de sprite está vivo | — |
| C4 | **Nivel 3** (`fusible3`, `placa3`, `tablero3.ts`, `placa3.ts`, `colores.ts`) | VIVO: opción «3» en `inicio.ts:253`, `familias.json` nivel 3, tests `nivel3.test.ts` (x2), `placa3.test.ts` (x2), `validar-sorteos` | MANT | **ACT**: `spike/README.md` («Límites conocidos») dice «No hay voltímetro ni nivel 3; solo niveles 1 y 2» y `arbitro.env.example` dice «Nivel de pods: 1, 2 o mixto»; ambos obsoletos | ninguno (solo texto) |
| C5 | **Panel docente / puertos** | `spike/src/docente/{almacen,registro,alumnos,analitica,retencion,enviar,types}.ts` y `vigilar.ts`: la escritura de JSON/CSV por partida y el envío SÍ corren (`serve.ts:3-6,61`). Las funciones de lectura del panel no tienen llamador de producción: `listarPartidas`, `listarVivo`, `leerSesiones`, `guardarSesiones`, `leerPartida`, `rutaCsv`, `fallosPorZona` (`analitica.ts` solo la usa `docente.test.ts`), `buscarAlumno`. No hay servidor HTTP del panel en el repo (es «trabajo de D2/D3» según `DOCENTE-CONTRATO.md`). `DOCENTE_USER`/`DOCENTE_PASS_HASH`: 0 lecturas en `src` (solo `.env.example`, `arbitro.env.example`, docs) | MANT | son el contrato con el panel del compañero y están en la tesis; dejar. ACT: `arbitro.env.example` ya avisa «serve.ts no las lee» | ninguno |
| C6 | **Formato de envío `directo`** (`enviar.ts:28,37,172-175`) | Es el valor por defecto de `configEnvio`; 12+ tests; producción usa `supabase-p` (`PUBLICAR.md:389`, log v17) | MANT | no borrar: es el default y el «agnóstico» del contrato | medio si se borra (cambia el default) |
| C7 | **Formato `supabase-rpc`** (`enviar.ts:21-22,28,37,170,181-182`, tests `enviar.test.ts:40,184-190`, `spike/docente-supabase/probar.mjs`) | Producción NO lo usa. `esquema.sql` (cabecera, L1-5) se declara «OBSOLETO: NO EJECUTAR». `README.md:37,50-62` lo recomienda como camino principal (incoherente con lo real) | RIES | opción A (segura): dejar el código y ACTUALIZAR la doc para que diga `supabase-p`. Opción B (después de la demo): quitar la rama `rpc`, el valor del tipo `Formato`, el bloque de tests y `probar.mjs`, que además envía el cuerpo del formato viejo | medio (toca el camino de envío de datos en producción, aunque sea otra rama) |
| C8 | **Mejoras de duelo / revancha** (`CIRCUITSYNC_MEJORAS_DUELO`, `CIRCUITSYNC_REVANCHA_S`, `serve.ts:54-55`) | Apagadas en producción a propósito (`PUBLICAR.md:392`); el cliente las soporta; test `duelo-mejoras-revancha.test.ts` | MANT | no es muerto; función desactivada por decisión | alto si se toca |
| C9 | **Escenas** (`main.ts:170`: `Intro, Entrar, Sala, Cuenta, Taller, Carrera, Podio, Fin`) | Las 8 se registran y se arrancan por nombre (`"Entrar"`, `"Intro"`, y `pintar(key)` genérico). No hay clases de escena sin registrar. `Cuenta` y `Sala` se llegan por `pintar` según la fase | MANT | nada que quitar | — |
| C10 | `DIAGNOSTICO_CLIENTE = true` (`cliente/src/config.ts`) | Interruptor fijo en `true`, usado por `practica.ts:25` y `contraBot.ts:92` | MANT | es un switch de una línea documentado; la rama `false` solo la usan los tutoriales | alto si se cambia |

## D. Assets (`cliente/public/arte`, música, fuentes)

Todos los PNG de `public/arte` están en el atlas (0 huérfanos) y todo el atlas tiene archivo (0 rotos). Fuentes `ui/fuente_pixel.*` y `ui/fuente_titulo.*` se cargan en `arte.ts:35-36` (vivas; `scripts/generar-fuente.py` las produce).

| ID | Ruta | Evidencia | Clase | Acción | Riesgo demo |
|---|---|---|---|---|---|
| D1 | `public/arte/ui/pestana_{radar,cabina,turbina,reactor}_{activa,inactiva,alerta,reparada}.png` (16 archivos) y sus entradas en `atlas.json`, patrón `pestana_...` de `scripts/copiar-arte.mjs:USADOS` | Únicas referencias a esos nombres: `cliente/test/sprites.test.ts:57`. Las pestañas se dibujan por código (`pestanas.ts`, `taller.ts`). `grep pestana_` en `src/`: 0 | SEGURO con ajuste | borrar los 16 PNG + entradas del atlas + quitar la línea 57 del test y el patrón de `copiar-arte.mjs` (si no, `npm run arte` los vuelve a traer) | bajo (requiere editar test; sin ese cambio el test falla) |
| D2 | `public/arte/**/puesto_cola_{1..5}.png` (5) | solo `sprites.test.ts:62`; `sprites.ts:cola()` devuelve números, no sprites | SEGURO con ajuste | igual que D1 (test L62 y patrón `(puesto_cola|contador_pods)_\d`) | bajo |
| D3 | `public/arte/**/fusible_{fino,medio,grueso}.png` (3) | 0 refs a `fusible_fino/medio/grueso` en `src`/`test`. El juego usa `fusible2_*` dibujado por código (`pixeles.ts:206-207`). Patrón en `copiar-arte.mjs` (`fusible_(fino\|medio\|grueso)`) | SEGURO | borrar PNG + atlas + patrón | ninguno |
| D4 | animación `foco_parpadeo` del atlas (frames `foco_*`) | se crea en `cargarArte` pero ningún `.play("foco_parpadeo")` en `src` (los frames `foco_*` sí se usan) | SEGURO (solo la anim) | quitar la entrada de `animaciones` del atlas | ninguno |
| D5 | Anims `pod{1..5}_*_carrera` y `pod{3,4,5}_*_reparado` | parecen sin uso por el grep literal pero se reproducen con `` `${c}_carrera` `` (`carrera.ts:31,135,221`) y `` `${chasis}_reparado` `` (`inicio.ts:373`) | MANT | no tocar | alto si se borran |
| D6 | Resto de sprites (221): `pod{n}_{id}_{zona}_{estado}`, `bahia_*`, `led_rojo_*`, `foco_*`, `calefactor_*`, `motor_*`, `humo_*`, etc. | se piden por nombre construido (`sprites.ts` `spriteCarga`, `podDe`, template strings) | MANT | no borrar nada por «no aparece el nombre completo» | alto |
| D7 | `cliente/public/musica/ambiental.mp3` (3,2 MB) | usada por `musica.ts:42` (`PISTA`) | MANT | — | — |
| D8 | `Musica/Backgroud.mp3` (raíz, 3,2 MB, sin commit) | mismo tamaño exacto que `ambiental.mp3` (3 224 137 bytes): original duplicado; 0 refs en código/docs vigentes (nombre mal escrito «Backgroud») | SEGURO | borrar o dejar fuera del repo (ya está sin commit) | ninguno |
| D9 | `propuestas/musica/.gitkeep`, `propuestas/objetos/.gitkeep` | carpetas vacías | SEGURO | borrar si no se planean usar | ninguno |
| D10 | `/arte/` y `/juego/` de la raíz | ignorados por `.gitignore` (carpetas de trabajo). `/arte` es la fuente de `npm run arte` (`copiar-arte.mjs` la lee) | MANT | no borrar `arte/`; `juego/` (servidor viejo «circuitpods») solo lo referencian 2 entradas de `.claude/launch.json` | bajo |
| D11 | `.claude/launch.json` entradas `circuitpods-juego`, `circuitsync-juego-3017`, `prototipo-v3`, `arte-vistas` | apuntan a `juego/server/index.js` y a servidores python de prototipos; no son del flujo actual | ACT | podar las entradas que ya no se usan (es configuración local) | ninguno |

## E. Dependencias (`package.json`)

| ID | Paquete | Evidencia | Clase | Nota |
|---|---|---|---|---|
| E1 | cliente: `phaser`, `typescript`, `vite`, `vitest` | todas usadas (`vite.config.ts`, 37 tests, `tsc`, imports de Phaser) | MANT | sin sobrantes |
| E2 | spike: `ws`, `@types/ws` | `ws` solo en `src/transport/local.ts` | MANT | usadas |
| E3 | spike: `photon-realtime` | `transport/photon.ts` + `photon-realtime.d.ts` (tipos propios) | MANT | |
| E4 | spike: `tsx`, `eslint`, `@eslint/js`, `typescript-eslint`, `@types/node`, `vitest` | scripts `serve`, `bench:*`, `lint`; `eslint.config.js` importa `@eslint/js` y `typescript-eslint` | MANT | |
| E5 | Versiones dispares: spike `typescript ^5.6`/`vitest ^2.1` frente a cliente `typescript ^7.0.2`/`vitest ^5.0.5` | cliente importa código de `spike/src` y lo compila con TS 7 | ACT (informativo) | funciona hoy; unificar después de la demo |
| E6 | `node_modules/` en la raíz sin `package.json` | `ls node_modules` raíz existe; no hay `package.json` raíz | RIES | probablemente restos de `graphify`/herramienta; no borrar sin saber quién lo creó | 

Resultado: **0 dependencias sin uso**.

## F. Tests, scripts, prototipos, capturas y documentación

| ID | Ruta | Evidencia | Clase | Acción | Riesgo demo |
|---|---|---|---|---|---|
| F1 | `pods.ts` y `tutorial.test.ts` en la raíz | ambos de 0 bytes, sin commit; `INFORME-SUPERVISOR-FINAL.md:20` ya los marca «basura local» | SEGURO | borrar | ninguno |
| F2 | `validar-n3.log` (raíz, 12 líneas, sin commit) | salida de `npm run validar:sorteos` del 30-oct (10 000/10 000 sorteos en todos los niveles); no referenciado salvo en `INFORME-SUPERVISOR-FINAL.md:20` («basura local») | SEGURO | borrar o mover a `propuestas/` si se quiere conservar la evidencia de la tesis | ninguno |
| F3 | `cliente/capturas-{a1,a2,bloque1,bloque1b,bloque2,bloque3,bloque4,bloque5,coste-medir,fix-niveles,fix-ui,m,n3a,n3b}` (14 carpetas, ~7,5 MB, 119 archivos, todos trackeados) | 0 referencias en código o `.md` salvo `bloque1..5` (1 doc cada una: `CAMBIOS-PENDIENTES.md`/`DEMO-PLAN-B.md`/informes). Son capturas de QA de bloques ya cerrados | SEGURO (a-1, a2, coste-medir, fix-*, m, n3a, n3b: 0 refs); RIES (bloque1-5: verificar doc) | borrar las de 0 refs; para `bloque*` revisar el doc que las cita | ninguno |
| F4 | `cliente/capturas-1v1-prod`, `capturas-qa-b`, `capturas-niveles-prod` | citadas por `QA-DUELO-12NOV.md`, `INFORME-SUPERVISOR-FINAL.md`, `VERIFICACION-FEEDBACK.md` (evidencia de QA); las dos últimas aún sin commit | MANT | conservar hasta cerrar el informe | — |
| F5 | `cliente/capturas/` (143 archivos) | ya borrada en el árbol de trabajo (`git status`: 143 `D`, no commiteada). `cliente/README.md:70` y los informes pueden citar `capturas/NN-...` | ACT | al commitear el borrado, revisar `cliente/README.md:70` y `documentacion-comite/*` por enlaces a esas imágenes | ninguno para la demo |
| F6 | `propuestas/capturas-actuales/` (8 png), `propuestas/prototipos/` (`cables-placa.html`, `mecanicas-v2.html`, 2 jpg) | prototipos HTML de propuestas ya implementadas (cable/placa, mecánicas v2). Entradas de `launch.json` (`prototipo-v3`) los sirven. Documentos `PROPUESTA-MECANICAS-V2.md`, `IDEAS-PLACA...` los citan | MANT | histórico de la tesis; no tocar | ninguno |
| F7 | `spike/bench-out/` (83 CSV, ignorado), `spike/data/` (partidas y `vivo/*.json`, ignorado), `spike/scripts-arena/partidas/` (ignorado, contiene soluciones) | ignorados por git; `bench-out` lo escribe `vigilar.ts` en cada partida y `retencion.ts` (`purgarBench`) lo purga | SEGURO (local) | limpiar a mano si estorba; `spike/data/docente/vivo/*.json` son sesiones vivas viejas | ninguno (¡no limpiar en la VM!) |
| F8 | `spike/seguridad/capturas/` (7 imágenes + 2 JSON `ssllabs-*`) | evidencia de `ESCANEOS.md`/`POSTURA-SEGURIDAD.md`; `ssllabs-api.json` mide 0 bytes | MANT (imágenes), SEGURO (`ssllabs-api.json` vacío) | borrar solo el JSON vacío | ninguno |
| F9 | `spike/scripts-arena/` (`arena.ts`, `bot-ejemplo.ts`, README) | CLI de pruebas 1v1 sin navegador; no está en `package.json` scripts ni en CI, pero tiene README propio y lo usa el equipo de QA | MANT | | ninguno |
| F10 | `spike/src/bench/*` (`latency`, `photon4`, `photon-poc`, `remoto`, `session`, `stats`) y `src/sim/*` | todos con script en `package.json` (`bench:local`, `bench:photon4`, `poc:photon`, `bench:remoto`, `sim:duel`); RNF-02 de la tesis (`DOCUMENTO-COMITE.md:587-593`); `sim/bot.ts` y `sim/duel.ts` los usan tests de transporte | MANT | no es muerto aunque nadie lo importe | — |
| F11 | `spike/docente-supabase/esquema.sql` | cabecera L1-5: «OBSOLETO: NO EJECUTAR… usar `supabase-p`»; define RPC `registrar_partida(payload jsonb)` que NO es la real (`registrar_partida(p jsonb)` del compañero) y tablas distintas. `spike/test/enviar.test.ts:40` lo cita como fuente de la RPC simulada | ACT | ya está marcado; añadir al README que no se usa. Borrar solo si se quita `supabase-rpc` (C7). El `seed-familias.sql` (sin commit) sí es vigente | ninguno |
| F12 | `spike/docente-supabase/probar.mjs` | usa `rpc/registrar_partida` con cuerpo `{payload}` (formato viejo) | RIES | ligado a C7 | ninguno |
| F13 | `spike/README.md` | obsoleto en: L37 (`supabase-rpc` como formato Supabase), L50-70 (instrucciones de `esquema.sql`), L57,62 (`DOCENTE_API_FORMATO=supabase-rpc`, «debe decir formato supabase-rpc»), L89 (`--nivel 1\|2\|mixto`, falta `3`), «Límites conocidos» (sin nivel 3, «No hay API ni PostgreSQL», «El CI solo cubre `spike/`» cuando `ci.yml` corre también `cliente`: build, typecheck y tests), L172-180 (no menciona `docente/`, `vigilar.ts`) y «Latencia medida» (199 ms con árbitro local; hoy ~100 ms con árbitro en US East, según `PUBLICAR.md`) | ACT | reescribir: formato real `supabase-p` + `DOCENTE_API_MODO=agregado` + `DOCENTE_SAL`, nivel 3 existe, API/Supabase existe, CI cubre cliente, medición vigente | ninguno |
| F14 | `spike/deploy/azure/arbitro.env.example` | falta documentar variables en uso en producción: `CIRCUITSYNC_DIAGNOSTICO`, `DOCENTE_API_URL/APIKEY/FORMATO/MODO`, `DOCENTE_SAL`; «Nivel de pods: 1, 2 o mixto» (falta 3); `DOCENTE_USER/PASS_HASH` no las lee `serve.ts` | ACT | añadir variables y corregir el comentario de `NIVEL` | ninguno |
| F15 | `spike/deploy/PUBLICAR.md` | 396 líneas con despliegues v2…v17 acumulados (historial). Vigente sin cambios; nada que quitar. v17 afirma «Siguen apagadas: MEJORAS_DUELO y REVANCHA_S», correcto con `serve.ts` | MANT | opcional: separar el historial a otro archivo | ninguno |
| F16 | Comentario `spike/src/docente/enviar.ts:6-23` | dice «endpoint y formato por confirmar», «Formato PROPUESTO (versión 1)»: el formato ya es el real (`supabase-p` en producción) | ACT | decir «supabase-p en producción; `directo` y `supabase-rpc` históricos» | ninguno |
| F17 | Comentario `enviar.ts:115-117` (`FAMILIAS_VALIDAS`) | dice «familias previas a perilla/diagnóstico» pero la lista YA incluye `perilla` y `diagnostico` | ACT | corregir el comentario: lista de las 15 familias vigentes | ninguno |
| F18 | `spike/src/engine/familias.json` clave `_nota` | menciona «nivel 1: pods 1-3 sortean entre led, cabina, cadena y fusible… invertido/abierto…» pero el JSON usa `led/cadena/perilla`; no es dato, solo texto. OJO: `validarFamilias` y `generador.ts` leen el JSON por clave `zonas/cobertura/dificultad` (no `_nota`) | ACT | reescribir `_nota` (cambia solo texto; no altera la huella del sorteo) | bajo (JSON leído en tiempo de ejecución: validar con `npm test`) |
| F19 | `cliente/INFORME-MODOS.md` (256 l.), `CAMBIOS-PENDIENTES.md` («todavía no publicado», vista previa :4173), `DEMO-CHECKLIST.md`, `DEMO-GUION.md`, `DEMO-PLAN-B.md`, `ENSAYO-DEMO.md`, `TEST-USUARIOS.md`, `CUMPLIR.md` | informes de auditoría y checklists puntuales; `CAMBIOS-PENDIENTES.md` ya está desfasado (v17 publicado el 13-nov) | ACT / MANT | marcar `CAMBIOS-PENDIENTES.md` como publicado (v17) o moverlo a histórico; los guiones de la demo son vigentes | ninguno |
| F20 | `handoff.v4.md`, `handoff.v5.md`, `handoff.v7.md`, `handoff-sprint2.md`, `decisiones-circuitsync.v1/.v2.md` | versiones históricas ignoradas por `.gitignore` (`handoff*.md`, `decisiones-circuitsync*.md`) | MANT | local, no tocar | ninguno |
| F21 | `propuestas/INFORME-*.md` (DIRECTOR, DIRECTOR-ESTADO, SUPERVISOR, SUPERVISOR-FINAL), `PLAN-DEMO-V4.md` (sin commit), `RECOMENDACIONES.md`, `TESTER-1/2` | informes de ciclos pasados; `INFORME-DIRECTOR-ESTADO.md:68` cita `supabase-rpc` y `esquema.sql` como vigentes | ACT | etiquetar como histórico o corregir esa fila | ninguno |
| F22 | `cliente/dist/` | ignorado; build local | SEGURO (regenerable) | no tocar si el preview 4173 sirve esa carpeta | bajo |

## G. Referencias dinámicas comprobadas (por qué NO se marcaron como muertas)

| Mecanismo | Dónde | Cómo se resuelve | Elementos protegidos |
|---|---|---|---|
| Sprites por plantilla | `sprites.ts` `spriteCarga` (`led_rojo_${b}`, `foco_${b}`, `calefactor_${b}`, `motor_${b}`), `podDe(numero)` → `${id}_${zona}_${estado}` | atlas por nombre construido | todos los `pod*_*`, `led_rojo_*`, `foco_*`, `calefactor_*`, `motor_*`, `humo_*`, `bahia_*`, `contador_pods_*` |
| Anims por chasis | `carrera.ts:31,135,221`, `inicio.ts:373` | `` `${chasis}_carrera` ``, `` `${chasis}_reparado` `` | `pod{n}_*_carrera`, `pod{n}_*_reparado` |
| Piezas dibujadas por código | `pixeles.ts` `PIEZAS_CODIGO` registradas en `sprites.ts:15` sin PNG | clave en un `Record` | `fusible2_*`, `motor_*` (cuando es de código), `bateria_3_7v`, `led_quemado`, `interruptor_palanca_*` |
| `familias.json` por clave | `generador.ts:48-49` (`FAMILIAS.zonas[nivel][cables?'conCables':'sinCables'][zona]`), `COBERTURA`, `DIFICULTAD`; `seed-familias.sql` y `enviar.ts` `FAMILIAS_VALIDAS` replican la lista | acceso por `nivel` ("1"/"2"/"3"), por zona | las 15 familias, incluidas `fusible` (solo como variante, ver C1), `invertido` y `abierto` (motor sí, sorteo no) |
| Escenas Phaser | `main.ts:170,197-207` (`pintar(key)`, `game.scene.start(key)`) | por nombre de clase | las 8 escenas |
| Variables de entorno | `serve.ts:49-55`, `generador.ts:72,186` | `process.env[...]`, `envDe(...)` | `CIRCUITSYNC_*`, `NIVEL`, `SEMILLA`, `DEMO`, `MAX_SALAS`, `LIMITE_MIN` |
| Cliente → spike | `import ... from "../../spike/src/..."` (protocolo, árbitro, penalties, circuito) | importación relativa a otro paquete | todo `spike/src/protocol.ts`, `engine/*`, `arbiter/*` |

## H. Duplicados evidentes

| ID | Duplicado | Evidencia | Clase |
|---|---|---|---|
| H1 | `Rect` en `arrastre.ts` y `chispa.ts`; `unir` en `dominio.ts` y `placa3.ts`; `MEDIR_MS` en `arbiter.ts` y `multimetro.ts`; `Topology`/`solve` en `circuit.ts` y `pod.ts` | misma palabra, distinto significado (no son copias): `unir` y `Rect` son helpers locales distintos. `solve` de `pod.ts` es el modelo viejo (B1) | MANT |
| H2 | `Musica/Backgroud.mp3` = `public/musica/ambiental.mp3` | mismo tamaño en bytes | SEGURO (D8) |
| H3 | Pruebas con nombre repetido en `cliente/test` y `spike/test` (`diagnostico.test.ts`, `nivel3.test.ts`, `placa3.test.ts`, `sabotaje.test.ts`) | cada una prueba su paquete (motor vs. UI) | MANT |
| H4 | `import { colorDe } from "./colores"; import { infoFusible } from "./colores";` (`arte.ts:5-6`) | dos imports del mismo módulo | SEGURO (unir en uno) |

---

## Resumen: totales por clasificación

Se cuentan los hallazgos con ID (A1-A9, B1-B11 salvo B2, C1-C10, D1-D11, E1-E6, F1-F22, H1-H4); los que tienen dos clases se cuentan en la primera.

| Clasificación | Total | Notas |
|---|---|---|
| SEGURO-ELIMINAR | 26 | incluye D1/D2 «con ajuste» (tocan un test); contado por fila de tabla |
| ACTUALIZAR | 13 | casi todo texto, comentarios, README y `env.example` |
| MANTENER | 28 | dinámicos, tests, tesis, modos vivos |
| RIESGOSO | 6 | A3, B6, B11, C7, E6, F12 |

(Conteo por filas con ID; filas como B9/B10 agrupan ~110 y ~20 exports.)

## Top 10 eliminaciones seguras por impacto

1. **D8 y H2** `Musica/Backgroud.mp3` (3,2 MB, duplicado exacto; sin commit).
2. **F3** 7 carpetas de capturas de QA sin referencias (`capturas-a1, a2, coste-medir, fix-niveles, fix-ui, m, n3a, n3b`: ~5 MB, 90 archivos trackeados).
3. **B1** `spike/src/engine/pod.ts` + `spike/test/engine.test.ts` (106 + 86 líneas del modelo viejo).
4. **D1** 16 PNG `pestana_*` + entradas del atlas/`copiar-arte.mjs` + 1 línea de test.
5. **D2 y D3** `puesto_cola_1..5` y `fusible_{fino,medio,grueso}` (8 PNG, con su patrón de `copiar-arte.mjs`).
6. **F1** `pods.ts` y `tutorial.test.ts` vacíos en la raíz.
7. **F2** `validar-n3.log` en la raíz.
8. **A1-A9** avisos del compilador (imports, parámetros y variables sin uso) en `taller.ts`, `main.ts`, `intro.ts`, `tablero.ts`, tests.
9. **B3-B8** funciones y constantes sin ningún llamador (`botonSilencio`, `CSS_TU`, `PODS_TO_WIN`, `REVANCHA_MS`, `leerPartida`, `FILAS`, `polar`, `plantillaDe`).
10. **D4, F8, H4** anim `foco_parpadeo`, `ssllabs-api.json` vacío y el import duplicado de `arte.ts`.

Texto a actualizar de inmediato (sin riesgo, alto valor para la defensa): F13 (`spike/README.md`), F14 (`arbitro.env.example`), F16/F17 (comentarios de `enviar.ts`), F18 (`_nota` de `familias.json`), F19 (`CAMBIOS-PENDIENTES.md`).

## NO TOCAR antes de la demo

- Todo `spike/src/engine/generador.ts`, incluida la variante `fusible` y `CIRCUITSYNC_FUSIBLE` (C1), `familias.json` (salvo `_nota`) y `diagnostico.*`: las huellas del sorteo están fijadas en tests y el tutorial del fusible depende de ello.
- Oleadas, nivel 3, Diagnóstico, `DIAGNOSTICO_CLIENTE`, mejoras de duelo y revancha (C2, C4, C8, C10).
- `spike/src/docente/enviar.ts` y los formatos `directo`/`supabase-p`/`supabase-rpc` (C6, C7): es el camino de datos en producción; solo se editan comentarios, y ni eso si no hace falta.
- Todo `cliente/public/arte` salvo D1-D4 (anims y sprites por plantilla: D5, D6, G).
- `cliente/src/perilla.ts`, `perillaVista.ts`, `vivo.ts`, `spike/test/envio-e2e.test.ts`, `registrar-partida-mock.ts`, `seed-familias.sql` (sin commit, trabajo en curso) y los 48 archivos modificados sin commit.
- Imports `../../spike/src/...` del cliente (G): cualquier mover/renombrar en `spike/src` rompe el bundle.
- `cliente/capturas-1v1-prod`, `capturas-qa-b`, `capturas-niveles-prod`, `propuestas/*` y `spike/seguridad/*` (evidencia de la tesis).
- `spike/src/bench/*`, `sim/*`, `scripts-arena/`, `.github/workflows/ci.yml` y `.claude/launch.json` (en uso por QA y documentación del comité).
- Cualquier limpieza en la VM `arbitro-vm` (`bench-out`, `data/docente`).

## Qué no se verificó

- No se ejecutaron tests ni `npm run build` tras las propuestas (solo lectura): cada SEGURO debe validarse con `npm test` en `spike/` y `cliente/` y con `npm run build`.
- `cliente/README.md`, `documentacion-comite/*` y los `.docx`/PDF no se leyeron línea a línea: solo búsquedas por clave (`supabase-rpc`, `esquema.sql`, `capturas*`).
- Los exports «solo dentro de su archivo» (B9) se contaron por coincidencia de nombre, no por análisis de tipos: un nombre repetido en otro archivo ocultaría un export muerto, y un nombre muy corto (`T`, `Rect`) puede dar falsos «con uso».
