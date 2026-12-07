# Sección F. Avance, riesgos y preguntas probables del comité

Fecha de corte: **9-nov-2026** (demo de avance: sábado 14-nov-2026). Fuentes: Jira SCRUM (consulta JQL del 9-nov, solo lectura), `Anteproyecto_CircuitSync_Formato_v1.docx` (RF-01..07 y RNF-01..07), `cronograma/CRONOGRAMA-2026-11-09.md`, `cronograma/CAMBIOS-JIRA-2026-11-09.md`, `spike/`, `cliente/`, `.github/workflows/ci.yml`, `spike/deploy/PUBLICAR.md`, `spike/seguridad/POSTURA-SEGURIDAD.md`, `spike/DOCENTE-CONTRATO.md`, `cliente/DEMO-PLAN-B.md`, `cliente/TEST-USUARIOS.md`, secciones B a E de esta carpeta y la memoria del proyecto.

Convenciones: **(confirmar)** = depende de algo que no se pudo verificar aquí; **(no hacer afirmaciones)** = no existe o no hay evidencia; no se debe presentar como hecho.

---

## F.1 Método de medición del avance

**Resumen en una línea:** el **60 % se cumple solo como «incidencias de Jira cerradas» (61 de 102 = 59,8 %)**. Ponderado por tamaño de entregable, el avance real del proyecto está entre **47 % y 58 %, con punto medio ≈ 52 %**. Al 14-nov no llegará al 60 % ponderado. Lo honesto es decir las dos cifras con su nombre.

### F.1.a Por incidencias de Jira

Consulta: `project = SCRUM ORDER BY key ASC` (2 páginas, 111 incidencias; **SCRUM-178 no existe**: Jira devuelve 404, aunque el cronograma la cita).

| Concepto | Cantidad |
|---|---|
| Incidencias en el proyecto | 111 |
| Épicas (SCRUM-98..102) | 5 (se excluyen del conteo) |
| Descartadas / duplicadas (cerradas como «Finalizada» pero sin trabajo real): SCRUM-4 y 112 (descartadas), 52 y 153 (duplicadas de 154), según `CAMBIOS-JIRA-2026-11-09.md` | 4 (se excluyen) |
| **Incidencias de trabajo contadas** | **102** |
| Finalizadas | **61** |
| En curso | 2 (SCRUM-142 analítica, SCRUM-179 latencia UDLA) |
| Por hacer | 39 |

Por épica:

| Épica | Fechas plan (Jira) | Hechas / total | % |
|---|---|---|---|
| SCRUM-98 Concepto y diseño | 12-oct → 16-oct | 16 / 16 | 100 % (cerrada) |
| SCRUM-99 Vertical Slice | 19-oct → 13-nov | 37 / 45 (+2 en curso) | 82 % |
| SCRUM-100 Producción de contenido | 16-nov → 8-ene | 0 / 12 | 0 % |
| SCRUM-101 Integración y QA | 11-ene → 29-ene | 0 / 9 | 0 % |
| SCRUM-102 Cierre | 1-feb → 12-feb | 0 / 3 | 0 % |
| Sin épica (documentos, tesis, 170–176) | — | 8 / 17 | 47 % |

Resultados:

1. **Conteo simple:** 61 / 102 = **59,8 %** (60,8 % si las 2 «en curso» cuentan media).
2. **Ponderado:** Jira **no tiene puntos de historia ni horas registradas** (solo «Fecha de inicio» y fecha límite), así que no hay estimaciones reales para ponderar. Como aproximación se pondera cada épica por su duración planificada en días: (5·100 % + 26·82 % + 54·0 + 19·0 + 12·0) / 116 = **22,7 %** (25,4 % si se descuentan los 12 días de receso del 21-dic al 1-ene).
3. **Hitos de versión:** R1 (SCRUM-32) cerrada el 9-nov; R2 (SCRUM-48, 11-dic), R3 (SCRUM-66, 8-ene) y R4 (SCRUM-74, 5-feb) por hacer → **1 de 4 = 25 %**.
4. **Calendario consumido:** del 5-oct (primera tarea, SCRUM-14) al 12-feb (entrega, SCRUM-162) hay 130 días; al 9-nov van 35 (**27 %**); al 14-nov, 40 (**31 %**).

**Por qué el conteo da 60 % y el ponderado 23–25 %:** las incidencias del Vertical Slice son pequeñas y muchas (37 cerradas). Lo que queda son pocas incidencias grandes: panel docente, base de datos, validación con estudiantes, ISO 25010 y el documento de tesis. Contar tickets sobrestima el avance; ponderar por días de épica lo subestima (el equipo va adelantado frente al calendario). Ninguna de las dos cifras sola es el «avance del proyecto».

**Inconsistencias de Jira que el comité podría notar** (no se tocaron; solo lectura):
- R1 (SCRUM-32) está cerrada, pero dos tareas de su misma épica con fecha 13-nov siguen abiertas: SCRUM-168 (documento del Vertical Slice) y SCRUM-179 (latencia desde la UDLA).
- La etiqueta «descartada» sigue puesta en incidencias vigentes (SCRUM-63, 65, 66, 69, 73, 96, 109, 116, 135, 142, 152, 161, 162) y en SCRUM-115 (finalizada). Se trataron como **vigentes**, porque su resumen y el cronograma las mantienen.
- SCRUM-160 y SCRUM-161 tienen casi el mismo título (posible duplicado).
- La «fecha de resolución» es cuándo se marcó en Jira, no necesariamente cuándo se terminó el trabajo (p. ej., varias se cerraron en lote el 19-oct y el 7-nov).

### F.1.b Por requisitos (RF/RNF del anteproyecto en formato oficial)

Lista: 7 RF y 7 RNF de `Anteproyecto_CircuitSync_Formato_v1.docx` (Tablas 1–14). Se puntúa de dos maneras: **(b1) implementado** (cuánto existe en el software) y **(b2) verificado con la métrica del anteproyecto** (lo que exige ISO 25010 / criterios de aceptación).

Pruebas corridas hoy (9-nov): `spike` → **277 pasan + 1 omitida** (23 archivos); `cliente` → **414 / 414** (31 archivos).

| Req. | Qué pide (resumen) | Estado | b1 | b2 | Evidencia |
|---|---|---|---|---|---|
| RF-01 | Docente: login, CRUD de sesiones con código, cerrar partida, emparejar | **Pendiente** | 0 | 0 | No hay endpoint ni pantalla docente (`DOCENTE-CONTRATO.md` es la propuesta D2); SCRUM-58, 61, 62, 152 por hacer |
| RF-02 | Entrar con código y alias, emparejar 1v1, Listo, 3-2-1, practicar | **Hecho** (el código lo genera el árbitro, no aún el docente) | 1 | 1 | `arbiter.test.ts`, `transport.test.ts`; SCRUM-21, 22, 151 |
| RF-03 | Árbitro autoritativo, solo progreso público al rival, reconexión 30 s | **Hecho** | 1 | 1 | `arbiter.ts` (`rivalView`), `photon-conexion.test.ts`; SCRUM-23, 44, 89 |
| RF-04 | Motor de circuitos (MNA, LED, focos, motores, abierto, corto) | **Hecho** | 1 | 1 | `circuit.test.ts`, `medir.test.ts`, `cadena.test.ts`; SCRUM-24, 28 |
| RF-05 | Taller: cola de pods, 4 zonas, multímetro, aguja, tutorial | **Hecho** | 1 | 1 | `cliente/src/taller.ts`, `multimetro.ts`, `tutorial.ts`, `dial.test.ts`; SCRUM-33, 145, 149, 144 |
| RF-06 | Generar pods por nivel, penalizar, interferencia, turbo, ganador, carrera | **Parcial** (falta turbo visual SCRUM-154, EXPERTO completo SCRUM-155, calibrar SCRUM-45) | 0,75 | 0,5 | `generador.test.ts`, `penalties.test.ts`, `sabotaje.test.ts`, `nivel3.test.ts`, `validar:sorteos`; SCRUM-150, 43, 55 |
| RF-07 | Monitoreo en vivo, resultados, analítica de fallos, CSV | **Parcial** (datos sí, panel no) | 0,3 | 0 | El árbitro escribe `vivo/` cada 5 s, `partidas/*.json` y CSV (`registro.ts`, `almacen.ts`, `analitica.ts`, `docente.test.ts`); no hay panel ni API; SCRUM-59, 63, 64, 65, 181 por hacer |
| RNF-01 | 100 % criterios de RF «Debe», 38 circuitos < 1 %, 10 000 sorteos | **Parcial** | 0,5 | 0 | Pruebas automáticas y `validar:sorteos`; sin acta de criterios de aceptación; discrepancia 37 vs 38 circuitos sin resolver (handoff) |
| RNF-02 | p95 ≤ 150 / 250 ms en la red del laboratorio, 1 y 4 duelos | **Parcial** | 0,4 | 0 | Indicio: árbitro en Virginia p95 ≈ 100 ms (1 duelo, pocas muestras, red de casa, 23-oct). Falta UDLA (SCRUM-179) y 4 duelos ≥ 300 muestras |
| RNF-03 | 7 de 8 completan el tutorial ≤ 3 min sin ayuda; SUS | **Parcial** (tutorial hecho, sin medir) | 0,25 | 0 | Protocolo en `TEST-USUARIOS.md`; capturas `cliente/capturas-qa-b/`; no hay resultados consolidados |
| RNF-04 | 10 flujos en Chrome/Edge, Android, iOS, 360/1440/1920 px | **Parcial** | 0,5 | 0 | Sitio web en Azure, aviso de girar el teléfono; matriz de 10 flujos no ejecutada (SCRUM-157) |
| RNF-05 | 9 de 10 cortes de 5 s reincorporan en ≤ 10 s | **Parcial** | 0,6 | 0 | Reconexión implementada y probada en unidad; faltan los 10 cortes forzados |
| RNF-06 | Eventos falsos rechazados, solución nunca al cliente, 401/403 del panel, HTTPS/WSS, alias | **Parcial** | 0,6 | 0 | `POSTURA-SEGURIDAD.md` (A+ Observatory, A SSL Labs, 30-oct), filtro `eventoAceptable`; parte del panel (401/403, hash) no aplica aún |
| RNF-07 | Fallas por JSON validado, cobertura motor ≥ 80 %, 10 000 sorteos en el pipeline | **Parcial** | 0,5 | 0 | SCRUM-36 (familias en JSON); `ci.yml` no corre `validar:sorteos` ni mide cobertura |

Resultados:
- **(b1) implementado:** RF 5,05/7 (72 %) + RNF 3,35/7 (48 %) = 8,4/14 = **60 %**.
- **(b2) verificado con métrica:** RF 4,5/7 + RNF 0/7 = 4,5/14 = **32 %**. Ningún RNF tiene aún su verificación formal; eso es exactamente lo que cubren las tareas de enero (SCRUM-156, 157, 96).

### F.1.c Por entregables de la tesis

| Componente | Incluye | Hecho (verificado) | Falta | % estimado |
|---|---|---|---|---|
| **Software de juego** (cliente + árbitro + despliegue) | RF-02..06, despliegue, CI | Duelo 1v1 en línea, 3 niveles + práctica + jugar solo, tutorial, multímetro, carrera/podio, XP/logros, audio, Azure + dominio, CI, 691 pruebas | Lote 2, EXPERTO completo, turbo visual, calibración, carga 4 duelos, compatibilidad, latencia UDLA, ajustes tras validación | **80–90 %** |
| **Backend docente / BD / panel** | RF-01, RF-07 | Contrato de datos D1, escritura atómica de JSON/CSV/vivo, funciones de analítica con pruebas, retención de 12 meses activa | API Express (D2), panel (D3), Supabase (SCRUM-177), login, monitoreo y analítica en pantalla | **15–25 %** |
| **Documento y validación** | Tesis, validación en clase, ISO 25010, SUS | Anteproyecto en formato oficial (secc. 1–5, 10, 11), encuesta n = 20, entrevistas y cuestionario (SCRUM-86, 87), protocolo de pruebas de usuario, documentos del comité | Capítulos 6–9, Resumen/Abstract, Anexos 4–9 y Tablas 22–27, validación con 8 estudiantes (22 y 29-ene), evaluación ISO 25010, defensa | **15–25 %** |

Pesos (supuesto declarado, no medido; Jira no tiene horas): juego 50 %, backend/panel 20 %, documento y validación 30 %.

- Mínimo: 0,5·80 + 0,2·15 + 0,3·15 = **47,5 %**
- Máximo: 0,5·90 + 0,2·25 + 0,3·25 = **57,5 %**
- **Punto medio: ≈ 52 %**

Sensibilidad a los pesos: con 40/25/35 → 41–51 % (medio 46 %); con 60/15/25 → 54–64 % (medio 59 %). Solo se toca el 60 % si el juego pesa 60 % o más **y** se toma el extremo optimista.

### F.1.d Consolidado

| Método | Resultado |
|---|---|
| Jira, conteo simple | 59,8 % |
| Jira, ponderado por días de épica | 22,7–25,4 % |
| Jira, hitos R1..R4 | 25 % |
| Requisitos implementados (b1) | 60 % |
| Requisitos verificados con métrica (b2) | 32 % |
| Entregables ponderados (c) | 47,5–57,5 %, medio ≈ 52 % |

**Rango honesto para presentar: 47–58 %, punto medio ≈ 52 %** (método c; los otros métodos lo acotan por arriba con el 60 % y por abajo con el 23–32 %).

**¿Se llega al 60 %?** No con una ponderación defendible. Se puede afirmar con verdad: «el **60 % de las incidencias** del backlog está cerrado y el **60 % de la funcionalidad** de los requisitos está implementada; el avance ponderado del proyecto completo ronda el 50 %, porque lo pendiente (panel, BD, validación y documento) es poco en número pero grande en esfuerzo». No se recomienda decir «60 % del proyecto» sin esa aclaración.

**Qué tendría que estar hecho para llegar al 60 % ponderado** (≈ +8 puntos sobre el medio):
- Backend/panel de ~20 % a ~50 % (+6 pts): API D2 con login, crear/listar sesiones, leer `vivo/` y partidas (SCRUM-61, 62, 181), y Supabase operativo (SCRUM-177).
- Documento de ~20 % a ~30 % (+3 pts): capítulos de diseño e implementación redactados, Anexos 4–9 y Tablas 22–27 (SCRUM-161), o al menos el documento del Vertical Slice (SCRUM-168).

**Qué es realista del 9 al 14-nov:** SCRUM-179 (latencia desde la UDLA, convierte el indicio de RNF-02 en medición), SCRUM-168 (documento del Vertical Slice con evidencias) y el ensayo de la demo. Eso suma 1–2 puntos: **al 14-nov ≈ 52–54 %**. El panel y Supabase dependen del compañero y están planificados para el 4–18-dic; no es realista ni conveniente forzarlos en 5 días.

---

## F.2 Hitos cumplidos hasta hoy

Fechas de Jira (resolución) o de los documentos y despliegues del repositorio.

| Fecha | Hito | Evidencia |
|---|---|---|
| 5–16 oct | Concepto y diseño cerrados (SCRUM-98): sílabo, encuesta n = 20, entrevistas, cuestionario, RF con criterios, GDD, C4 y modelo de datos, Figma | SCRUM-13..17, 79–87; épica resuelta el 19-oct |
| 14-oct | Aval del tutor al formato 1v1 | Reunión de Teams (handoff) |
| 19-oct | Motor de corriente continua, sincronización 1v1, reloj global/reconexión/desempate en el árbitro | SCRUM-28, 23, 89; `circuit.test.ts`, `arbiter.test.ts` |
| 19–23 oct | Latencia medida con `bench:photon4` (local 3,8 ms; Photon `us` 199 ms; `sa` 355 ms) y árbitro en Virginia p95 ≈ 100 ms | `spike/bench-out/*.md`, `spike/MEDIR-LATENCIA.md` |
| 23-oct | CI en GitHub Actions, modo práctica, entrar con código y alias, registro por intento a CSV, sprites 8 bits (parte 1) | SCRUM-1, 151, 21, 92, 143 |
| 27-oct | Generador de pods por semilla con niveles calibrados; familias de fallas en JSON validado | SCRUM-150, 36; `generador.test.ts`, `validar:sorteos` |
| 29–30 oct | Despliegue en Azure: cliente en Static Web Apps, árbitro en VM B1s (East US), dominio `juego.circuitsyncjuego.com`; escaneos A+/A+/A; retención de 12 meses activa | `PUBLICAR.md`, `POSTURA-SEGURIDAD.md` |
| 31-oct–9-nov | 15 despliegues versionados (v2 … v15) con respaldo y `/version.json` | `PUBLICAR.md` |
| 3-nov | Carrera final, podio y reconexión; multímetro (tensión y continuidad); audio | SCRUM-43, 149, 165 |
| 4-nov | Tutorial interactivo con «Saltar» | SCRUM-144 |
| 7-nov | Salas por código sobre Photon; PoC del árbitro dentro de salas Photon; «Cumplir» (acción, progreso, recompensa: XP, rangos, logros) | SCRUM-88, 2, 166; `cliente/src/perfil.ts`, `logros.ts` |
| 9-nov | R1 «duelo 1v1 en tiempo real con motor probado» cerrada; niveles FÁCIL/NORMAL/EXPERTO (+PROGRESIVO); fusibles distinguibles; v15 desplegada | SCRUM-32, 170–176 |
| — | QA con personas ajenas: protocolo y capturas | `TEST-USUARIOS.md`, `capturas-qa-b/` (16 imágenes). **Número de probadores y resultados: (confirmar)** |

---

## F.3 Lo pendiente y su plan

Del cronograma vigente (`CRONOGRAMA-2026-11-09.md`):

| Semana | Trabajo | Incidencias |
|---|---|---|
| 9–13 nov | Congelar versión, ensayo, latencia desde la UDLA, documento del Vertical Slice | 179, 168 (178 citada pero inexistente en Jira) |
| 14-nov | Demo al comité (5 min) | — |
| 16–20 nov | Revisión del feedback; wireframe del panel; gráficos de necesidades | 167, 84, 95 |
| 23–27 nov | Lote 2; documentos reprogramados (portada/PO, organigrama, costos, porcentajes encuesta) | 110, 111, 113, 114 |
| 30 nov–4 dic | API docente y pantallas de login/sesión | 61, 62 |
| 7–11 dic | **R2**: Lote 2 + Supabase operativo + panel D2; calibrar dificultad | 48, 177, 45, 69 |
| 14–18 dic | Panel docente completo; documentar el paso a Supabase | 58, 180 |
| 21 dic–1 ene | Receso | — |
| 4–8 ene | **R3** núcleo completo: resultados, CSV, monitoreo, analítica | 59, 63, 64, 65, 181, 66 |
| 11–15 ene | Integración, carga (4 duelos), seguridad, compatibilidad | 116, 156, 157 |
| 22-ene | Validación ronda 1 (4 estudiantes, 2 duelos) | 73, 154 |
| 29-ene | Validación ronda 2 (otros 4) e **ISO 25010** de los 7 RNF; EXPERTO completo | 135, 96, 155 |
| 1–5 feb | **R4** Release 1.0; ajustes con datos de la validación | 74, 109, 159, 161 |
| 8–12 feb | Entrega del documento final | 160, 162 |
| por confirmar | Defensa | 163 |

Decisiones abiertas: P4 (PROGRESIVO, ¿nivel o modo?), P6 (convocatoria de los 8 estudiantes), P7 (fecha de defensa), P8 (evidencia de SCRUM-46, 49, 166), P9 (usuario de Jira para Mauro).

---

## F.4 Riesgos

Probabilidad (P) e impacto (I): A = alto, M = medio, B = bajo.

| # | Riesgo | P | I | Mitigación / plan B |
|---|---|---|---|---|
| 1 | **Panel docente y BD dependen del compañero (Mauro)**; hoy no hay código de API ni de Supabase en el repo y las tareas están sin asignar en Jira (P9) | A | A | Contrato de datos D1 ya fijado (`DOCENTE-CONTRATO.md`) y funciones de lectura/analítica probadas. Plan B: panel mínimo de solo lectura sobre los JSON del árbitro + CSV (la «analítica provisional» de SCRUM-180), hecho por Ricardo si el 4-dic no hay API |
| 2 | Tiempo: lo grande queda para dic–ene con receso en medio; 2 personas, 480 h | A | A | Orden de recorte acordado: turbo, interferencia, EXPERTO; **nunca niveles 1 y 2**. Hitos R2/R3 como puntos de control |
| 3 | Validación con estudiantes: convocatoria no confirmada (P6), 8 estudiantes no son una clase | M | A | Fijar fechas con el docente en noviembre; protocolo listo en `TEST-USUARIOS.md`; presentar resultados como descriptivos, no inferenciales |
| 4 | Latencia en la red de la UDLA sin medir (RNF-02) | M | M | SCRUM-179 antes del 13-nov; árbitro ya en East US (cerca de Photon `us`); plan B: relé local en la misma WiFi |
| 5 | Photon caído o límite de 20 CCU del plan gratuito | B–M | A en la demo | `DEMO-PLAN-B.md`: Aprender, Practicar y Jugar solo funcionan sin red; relé local; capturas de duelo |
| 6 | VM única sin alta disponibilidad ni copias de seguridad de resultados | M | M | systemd reinicia en 5 s; reconexión 30 s; para datos reales, Supabase (gestionado) o copia programada (pendiente) |
| 7 | Privacidad / datos de menores; aviso de privacidad no menciona Supabase | M | A | Solo alias; retención 12 meses activa; actualizar el aviso antes de usar Supabase; autorización institucional si hay menores (confirmar) |
| 8 | Despliegue manual (errores humanos al publicar) | M | M | Procedimiento con respaldo por versión y `/version.json`; CD propuesto para después de la demo (sección E) |
| 9 | Deuda documental: `spike/README.md` («Límites conocidos») y `CONTRIBUTING.md` desactualizados; incoherencias de Jira (F.1.a) | A | B–M | Corregir antes de entregar el repo al comité; alinear Jira (sin tocarlo en esta revisión) |
| 10 | Dependencias con avisos de `npm audit` (1 alta y 2 críticas en spike según la memoria del 29-oct) | M | M | Revisar si son solo de desarrollo (confirmar); rutina mensual de `npm audit` |
| 11 | Seguir cambiando el diseño (riesgo de alcance) | M | A | Regla del equipo: «pulir lo acordado», sin ideas nuevas |

---

## F.5 Preguntas probables del comité y respuestas sugeridas

### Arquitectura

1. **¿Cómo está armado el sistema?** Tres piezas: el juego (Phaser + TypeScript) como sitio estático en Azure Static Web Apps; Photon Realtime como red de mensajes por WSS; y un árbitro en Node 22 en una VM de Azure que entra a cada sala como un participante más y decide todo.
2. **¿Por qué Phaser + Photon y no Unity?** En la matriz del anteproyecto Phaser + Photon + árbitro Node sacó 4,40 frente a 4,30 de Unity 6 + Fusion 2. Pesó que es web sin instalación (RNF-04), TypeScript compartido entre cliente y árbitro y que Photon resuelve las salas.
3. **¿Por qué un árbitro y no que los clientes decidan?** Porque gana quien despacha primero: si el cliente decidiera, se podría hacer trampa. El árbitro tiene la única copia válida del estado (RF-03) y al rival solo le envía el progreso público.
4. **¿El árbitro abre puertos?** No. Solo hace conexiones salientes a Photon; en la VM `ufw` solo deja el 443 para SSH (`POSTURA-SEGURIDAD.md`).
5. **¿Qué tan modular es?** Motor, generador, árbitro, transporte y cliente están separados (`spike/src/engine`, `arbiter`, `transport`; `cliente/src`). Las familias de fallas se agregan por JSON validado (SCRUM-36). La cobertura del 80 % del RNF-07 no se ha medido (no hacer afirmaciones).

### API y protocolo

6. **¿Qué mensajes viajan?** Acciones del jugador (piezas, cables, medir, probar, despachar, abandonar) hacia el árbitro, y estado propio + progreso del rival de vuelta. El árbitro rechaza lo inválido con un motivo (`reject` con `detalle`). Versión de protocolo 2, publicada en `/version.json`.
7. **¿Qué pasa si un cliente viejo habla con un árbitro nuevo?** Hay número de versión de protocolo y los cambios han sido aditivos; por eso cliente y árbitro se despliegan juntos cuando cambia el protocolo (`CAMBIOS-PENDIENTES.md`). La versión 3 está planificada para R2.
8. **¿Hay API para el docente?** Todavía no. Está especificada (`DOCENTE-CONTRATO.md`: login, sesiones, partidas, CSV, vivo, con 401 sin token) y planificada para el 4-dic (SCRUM-61, 62). (no hacer afirmaciones de que existe)

### Backend / árbitro

9. **¿Cómo se evita la trampa?** La solución del pod y la semilla nunca llegan al navegador; el árbitro calcula esperas, bloqueos, despachos y ganador; un cliente modificado no puede declarar victoria. Lo único posible es adivinar, y cada error cuesta tiempo.
10. **¿Y si alguien se hace pasar por el árbitro dentro de la sala?** Era el hallazgo S-03 de la auditoría; el filtro `eventoAceptable` (solo se acepta lo que manda el anfitrión) está en el código. Que esté desplegado en la versión pública: (confirmar).
11. **¿Qué pasa si se cae el árbitro?** systemd lo reinicia en unos 5 s, el cliente reconecta solo y el asiento se guarda 30 s. Si cae la VM entera, el duelo no funciona hasta reiniciarla; no hay alta disponibilidad.
12. **¿Qué pasa si cae Photon?** Se pierde el duelo en línea, pero Aprender, Practicar y Jugar solo corren en el navegador sin red (`DEMO-PLAN-B.md`). Para clase sin internet existe un relé local en la misma WiFi.
13. **¿Cuántas salas simultáneas aguanta?** El plan gratuito de Photon da 20 conexiones; cada sala usa 3 (2 jugadores + árbitro), así que hoy el tope es `MAX_SALAS=6`: **6 duelos, 12 estudiantes a la vez**. Para un curso completo hay que escalonar o pagar un plan superior (precio: confirmar). La carga de 4 duelos simultáneos se mide en enero (SCRUM-156).
14. **¿Cómo son justas las partidas?** Ambos jugadores reciben pods con las mismas zonas y la misma dificultad, pero distintas familias y valores (despliegue v10, `podsRival`); el generador se valida con 10 000 sorteos por nivel.

### Base de datos y privacidad

15. **¿Dónde está la base de datos?** Hoy no hay base de datos: el árbitro guarda JSON por partida, CSV por intento y un JSON «en vivo» cada 5 s, con escritura atómica, en la VM. La migración a Supabase está planificada (SCRUM-177, 11-dic). (confirmar el estado del trabajo del compañero)
16. **¿Por qué la BD no está en el repositorio?** Porque todavía no hay código de integración con Supabase en el repo (no hay SQL, driver ni variables). Cuando exista, el esquema irá versionado y las claves fuera de git. (no hacer afirmaciones de que existe)
17. **¿Por qué Supabase y no PostgreSQL propio?** Es PostgreSQL gestionado: sin servidor que instalar, parchear ni respaldar, con RLS para que cada docente vea solo lo suyo. Sigue siendo PostgreSQL estándar, así que se puede migrar. Decisión del equipo por ratificar (sección D.10).
18. **¿Qué datos personales guardan?** Solo alias; el v15 quitó el ID de alumno del aviso de privacidad. No hay cuentas de estudiantes. Hay aviso de privacidad con base legal LOPDP en el juego.
19. **¿Cuánto tiempo guardan los datos?** 12 meses: la purga automática está activa en producción desde el 30-oct (`retencion.ts`, `retencion.test.ts`). En Supabase habrá que replicarla (diseño, no verificado).
20. **¿Hay copias de seguridad?** No de los resultados en la VM. El código está en GitHub. Perder la VM es perder los resultados acumulados; por eso se migra a un servicio gestionado.

### Funcionalidad y pedagogía

21. **¿Qué aprende el estudiante?** Ley de Ohm cualitativa, resistencia limitadora, LED y polaridad, serie y paralelo, circuito abierto, cortocircuito, fusible y uso del multímetro, sin hacer cuentas y con retroalimentación inmediata.
22. **¿Por qué solo 1v1?** El tutor lo avaló el 14-oct («primero vean si pueden sacar 1 v 1»). Reduce el riesgo técnico de la sincronización en un proyecto de 2 personas; las salas están pensadas para crecer después.
23. **¿Por qué el jugador no hace cálculos?** Por el feedback del tutor (rechazó que el jugador opere con cuentas) y porque la encuesta mostró 55 % con base nula o baja. El motor calcula por detrás; el estudiante razona con efectos («frena poco / mucho»).
24. **¿Qué evidencia de aprendizaje hay?** Todavía ninguna medida con estudiantes. Lo que hay: la necesidad (encuesta n = 20: 70 % miedo a dañar material, 60 % poco tiempo de laboratorio) y el registro por intento que permitirá ver errores por concepto. La validación es el 22 y 29-ene. (no hacer afirmaciones de aprendizaje)
25. **¿Cómo sabe el docente en qué fallan?** El árbitro ya registra cada intento con zona, pieza, resultado y la solución correcta, y existen funciones de analítica por zona; el tablero «¿En qué fallan?» del panel está pendiente (SCRUM-59, 142).
26. **¿Cómo se explica el juego solo?** Tutorial interactivo con «Saltar» (SCRUM-144), guía por mecánica, globos de síntoma y tarjetas que explican por qué se quemó algo. Su eficacia (7 de 8 sin ayuda) se mide en la validación.
27. **¿Qué motiva a seguir jugando?** Las tres fases que pidió el tutor: acción (taller), progreso (XP y rangos por alias, niveles que se desbloquean) y recompensa (podio, logros, «qué repasar»). El perfil vive en el navegador del alumno (`localStorage`).

### CI/CD y despliegue

28. **¿Tienen integración continua?** Sí: GitHub Actions (`ci.yml`) en cada push a `audio` y `main` y en PR a `main`. Cliente: tipos, pruebas y dos builds; árbitro: lint, tipos y pruebas. 13 de 13 ejecuciones exitosas según la sección E (confirmar el número al día de la demo).
29. **¿Por qué no hay despliegue continuo automático?** Porque el árbitro está en una VM cuyo SSH solo admite una IP; automatizarlo exige claves dedicadas en secretos y abrir el NSG o un ejecutor propio, y es el paso de más riesgo. Se decidió despliegue manual con respaldo antes de la demo; el CD está diseñado (sección E.2), estimado en 1–2 días.
30. **¿Cómo vuelven atrás si una versión falla?** Cada despliegue guarda respaldo del árbitro en la VM y del cliente anterior; `/version.json` dice qué commit está publicado. Van 15 versiones (v1–v15) documentadas en `PUBLICAR.md`.
31. **¿Cuánto cuesta operar?** Estimado: VM B1s unos USD 8–10 al mes mientras esté encendida; Static Web Apps y Photon en plan gratuito; dominio 10,46 USD al año; crédito Azure for Students. Valores no verificados en la calculadora de Azure (confirmar).

### Seguridad

32. **¿Qué controles de seguridad hay?** HTTPS con HSTS y CSP estricta (MDN Observatory A+, securityheaders A+, SSL Labs A, 30-oct), validación en el servidor, servicio endurecido con systemd (8,7 → 1,3), `ufw`, `fail2ban`, SSH solo con clave y una IP.
33. **¿Hicieron pruebas de penetración?** No. Escaneos públicos automáticos y una auditoría interna de solo lectura (`SEGURIDAD-AUDITORIA.md`). (no hacer afirmaciones de pentest)
34. **¿Hay secretos en el repositorio?** No hay secretos en git ni en el JavaScript; el App ID de Photon es público por diseño. Ojo: el repo es público y contiene claves de Jira en comentarios y el correo institucional del autor en commits viejos (handoff).
35. **¿Cómo protegerán el panel docente?** Según el contrato: login con cuenta precargada, token en cada petición, 401 sin token y 403 con token de otro docente, contraseñas con hash. Nada de eso está implementado aún. (no hacer afirmaciones)

### Pruebas y calidad

36. **¿Cuántas pruebas tienen y qué cubren?** Al 9-nov: 278 en el árbitro (277 pasan, 1 omitida porque requiere Photon real) y 414 en el cliente, todas en verde. Cubren motor, generador, penalizaciones, árbitro, transporte, medición, niveles, retención y analítica.
37. **¿Cómo saben que el motor calcula bien?** Pruebas con valores de referencia (p. ej., 9 V con 100/470/1 kΩ → 69,7/14,9/7,0 mA) y el cotejo del banco de circuitos del Anexo 5. Queda por resolver una discrepancia (fila 14) y si son 37 o 38 circuitos.
38. **¿Probaron con personas ajenas?** Hay protocolo con consentimiento, SUS y ficha de observación (`TEST-USUARIOS.md`) y 16 capturas de una ronda de QA. Cuántos participaron y sus resultados no están consolidados. (confirmar)
39. **¿Probaron en celulares?** Hay aviso de girar el teléfono y capturas de producción por nivel; la matriz formal de navegadores y anchos (RNF-04) se hace en enero (SCRUM-157). (confirmar qué equipos se usaron)

### Validación y evaluación

40. **¿Cómo van a evaluar la calidad?** Con ISO/IEC 25010:2023: cada RNF tiene métrica y umbral (Tablas 8–14). La evaluación formal es SCRUM-96 (29-ene). Hoy ningún RNF tiene verificación formal completa; RNF-02 tiene un indicio (≈ 100 ms con el árbitro en Virginia).
41. **¿Qué instrumentos de usabilidad usan?** SUS como dato descriptivo frente a la referencia de 68 (Bangor et al., 2008), tiempo del tutorial, tareas sin intervención y preguntas de cierre (RNF-03).
42. **¿8 estudiantes son suficientes?** No para conclusiones estadísticas; sí para una validación formativa de usabilidad y para detectar problemas graves. Se reportarán como resultados descriptivos.
43. **¿Midieron la latencia en la UDLA?** Aún no: es SCRUM-179, en curso, con fecha 13-nov. Las mediciones existentes son desde la red de casa. (confirmar antes de la demo)

### Gestión del proyecto

44. **¿Cuánto llevan?** 61 de 102 incidencias cerradas (60 %); ponderando por entregable, alrededor del 50 % (rango 47–58 %), porque lo que queda (panel, BD, validación y documento) es poco en número pero grande en esfuerzo. Ver F.1.
45. **¿Cómo se organizan?** Scrumban con cadencia semanal en Jira: 5 épicas y 4 hitos (R1 13-nov cerrada, R2 11-dic, R3 8-ene, R4 5-feb), entrega 8–12 feb. Plan de 480 h para 2 personas.
46. **¿Cómo se reparte el trabajo entre los dos?** Ricardo: juego, árbitro y despliegue (las incidencias asignadas en Jira son suyas). Mauro: API y panel docente según el contrato D1. Mauro aún no tiene usuario en Jira (P9). (confirmar el reparto y el avance de Mauro)
47. **¿Qué recortan si no llegan?** En este orden: turbo, interferencia y nivel EXPERTO; nunca los niveles FÁCIL y NORMAL.
48. **¿Por qué R1 está cerrada si hay tareas del 13-nov abiertas?** El duelo 1v1 con motor probado está en producción; quedan el documento del Vertical Slice y la latencia desde la UDLA, que vencen el 13-nov. Conviene reconocerlo y no decir que todo el Vertical Slice está cerrado.

### Ética y consentimiento

49. **¿Cómo obtienen el consentimiento?** En las pruebas: frase de consentimiento leída antes de empezar, participación voluntaria, se puede parar en cualquier momento, sin nombre ni video, código P1, P2… En el juego: aviso de privacidad aceptado al jugar. No hay una casilla de consentimiento separada (sección D).
50. **¿Tienen aprobación institucional para estudiar a estudiantes?** No consta en el repositorio. Si participan menores o se usan datos de clase, hace falta la autorización de la UDLA. (confirmar)
51. **¿El juego puede perjudicar la calificación del estudiante?** El diseño es formativo: el monitoreo es de solo lectura, sin pistas ni castigos del docente, y se evalúa el juego, no a la persona (`TEST-USUARIOS.md`). El uso para calificar no está previsto. (confirmar con el docente)

---

## F.6 Guion de 60 segundos (para alguien que no sabe de informática)

> «CircuitSync es un juego que se abre con un enlace, en el celular o la computadora, sin instalar nada. Sirve para practicar electrónica básica antes del laboratorio, sin miedo a quemar piezas reales.
>
> Cada estudiante es un mecánico en un taller de naves de carreras. Le llegan naves averiadas: una luz que no prende, un motor que no gira. Elige la pieza correcta, mide con un multímetro y prueba. Si se equivoca, la pieza se quema en la pantalla y el juego le explica por qué. Nunca hace cuentas: aprende viendo qué pasa.
>
> Juegan dos estudiantes a la vez, cada uno en su dispositivo. Un servidor hace de árbitro: tiene las respuestas, decide quién va ganando y no deja hacer trampa. Al final, las naves reparadas corren una carrera y se muestra el podio con lo que cada uno debe repasar.
>
> Hoy el juego ya funciona en internet. Lo que falta es el panel para que el profesor vea en qué fallan sus alumnos, la base de datos y probarlo con estudiantes en enero.»

---

### Qué no se verificó en esta sección
Estado real de la VM y de la versión pública hoy (no se usó SSH ni Azure); ejecuciones recientes del CI en GitHub; trabajo del compañero sobre Supabase y el panel; resultados de los probadores; medición desde la UDLA; precios del plan pagado de Photon; aprobación institucional para la validación.
