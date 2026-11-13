# Cambios en Jira — 2026-11-09 (proyecto SCRUM, para poder revertir)

Estados: "Por hacer" = "Tareas por hacer"; "Listo" = "Finalizada" (transición id 41).
Ningún cambio borra incidencias. La etiqueta "descartada" que aparece en 45, 61, 62, 64, 48, 84, 95, 110, 111, 113, 114, 154, 52, 4 y 112 NO se tocó.

## Ediciones

| Clave | Campo | Antes → Después | Acción |
|---|---|---|---|
| SCRUM-45 | descripción | "Diferencia de mediana ≤30 % entre jugadores con 10 000 sorteos." → "Ambos jugadores reciben los mismos 5 pods con la misma suma de dificultad (diferencia de presupuesto = 0 entre jugadores); el árbitro genera una sola partida para los dos." | editar (D1) |
| SCRUM-59 | descripción | "...en PostgreSQL..." y "SCRUM-64 Guardar eventos en PostgreSQL" → "...en Supabase..." y "SCRUM-64 Guardar eventos en Supabase" | editar (D2) |
| SCRUM-64 | descripción | (ya decía Supabase) + añadido: "Estado actual: hoy el árbitro escribe JSON/CSV (vivo/ cada 5 s); Supabase es la migración posterior." | editar (D2) |
| SCRUM-61 | descripción | "API Express + PostgreSQL: login del docente con cuenta precargada y creación de sesiones con nivel y código. Sprint: Sem 3 o Sem 11 (decisión pendiente del usuario)." → "API Express + Supabase (solo base de datos): login del docente con cuenta precargada en la API y creación de sesiones con nivel y código. Estado: hoy no existe endpoint docente; post-demo." | editar |
| SCRUM-61 | fecha límite | 2026-11-13 → 2026-12-04 | editar |
| SCRUM-62 | descripción | "...Sprint: Sem 3 o Sem 11 (decisión pendiente del usuario)." → "...Post-demo (sprint del 4-dic-2026)." | editar (ambigüedad Sem 3/Sem 11) |
| SCRUM-62 | fecha límite | 2026-11-13 → 2026-12-04 | editar |
| SCRUM-58 | fecha límite | 2026-11-20 → 2026-12-18 | editar |
| SCRUM-48 | resumen | "Release R2: nivel 1 completo, generador y reconexión" → "Release R2: Lote 2, Supabase operativo y panel docente D2" | editar (D3) |
| SCRUM-48 | descripción | "Hito vie 11-dic-2026: nivel 1 en las 4 zonas, penalizaciones, placa y multímetro; pods generados y validados; reconexión; decisión sobre las historias «Debería». Al cumplirlo, marcar la versión R2 como publicada.\n\nSprint: Sem 8 (7–11 dic)." → "Hito vie 11-dic-2026 (R2 redefinido): Lote 2 (nivel Normal/Experto más difícil, Placa EXP pulida, pod perdido, PROTOCOL_VERSION 3) + Supabase operativo + panel docente D2. El alcance anterior (nivel 1 en 4 zonas, placa, multímetro, pods generados, reconexión) ya está hecho. Al cumplirlo, marcar la versión R2 como publicada.\n\nSprint: Sem 8 (7–11 dic)." (fecha 11-dic sin cambio) | editar |
| SCRUM-155 | resumen | "Nivel 3 (continuidad, corto oculto, combinaciones)" → "Nivel 3 = EXPERTO (colores, fusibles por tipo, Placa EXP.): niveles FÁCIL / NORMAL / EXPERTO (+PROGRESIVO en solitario)" | editar |
| SCRUM-155 | descripción | "**Objetivo:** agregar el nivel 3 con fallas de continuidad, corto oculto y combinaciones de fallas." → "**Objetivo:** agregar el nivel 3 = EXPERTO con fallas de continuidad, corto oculto y combinaciones de fallas.\n\nEstado: la Placa EXP. ya es jugable." (fecha y asignación sin cambio) | editar |
| SCRUM-42 | resumen | "HU-13 · Reparar fallas del nivel 1 (resistencia y LED)" → "...nivel FÁCIL..." | editar |
| SCRUM-42 | descripción | "fallas del nivel 1" → "fallas del nivel FÁCIL" | editar |
| SCRUM-42 | fecha límite | 2026-11-20 → 2026-11-09 (Finalizada) | editar |
| SCRUM-49 | resumen | "HU-18 · Reparar fallas del nivel 2" → "...nivel NORMAL" | editar (ver conflicto en informe) |
| SCRUM-49 | descripción | "fallas del nivel 2" → "fallas del nivel NORMAL" | editar |
| SCRUM-150 | resumen | "Generador de pods por semilla y niveles 1 y 2 calibrados (...)" → "Generador de pods por semilla y niveles FÁCIL y NORMAL calibrados (...)" | editar |
| SCRUM-150 | descripción | "niveles 1 y 2", "Fallas nivel 1", "familias nivel 2", "Fallas nivel 2" → "niveles FÁCIL y NORMAL", "Fallas nivel FÁCIL", "familias nivel NORMAL", "Fallas nivel NORMAL" | editar |
| SCRUM-46 | resumen | "Circuito abierto, LED invertido y familias del nivel 2" → "...del nivel NORMAL" | editar (ver conflicto en informe) |
| SCRUM-46 | descripción | "...y del nivel 2 en las 4 zonas..." → "...y del nivel NORMAL en las 4 zonas..." | editar |
| SCRUM-36 | — | sin menciones de nivel 1/2 en la UI | sin cambio |
| SCRUM-154 | descripción | "Tarea relacionada: SCRUM-52 (turbo e interferencia en el árbitro). Se decide en la Sem 8 (R2)." → "Incidencia única de turbo/interferencia (solo visual): unifica SCRUM-52 y SCRUM-153, cerradas como duplicadas. Se decide en la Sem 8 (R2)." | editar (D4) |
| SCRUM-160 | descripción | línea "- [ ] SCRUM-112 (descartada)" eliminada; añadido "Nota: la fórmula del regulador (SCRUM-112, descartada) queda cubierta por SCRUM-161 + SCRUM-162." | editar (no cerrada) |
| SCRUM-144 | descripción | quitada la sección "**Incluye:** - [ ] SCRUM-133 Prueba de claridad" | editar |
| SCRUM-144 | fecha límite | 2027-01-01 → 2026-11-04 | editar |
| SCRUM-151 | fecha límite | 2027-01-01 → 2026-11-05 | editar |
| SCRUM-37 | fecha límite | 2026-12-04 → 2026-11-09 (Finalizada) | editar |
| SCRUM-44 | fecha límite | 2026-12-11 → 2026-11-09 (Finalizada) | editar |
| SCRUM-55 | fecha límite | 2026-12-18 → 2026-11-09 (Finalizada) | editar |
| SCRUM-57 | fecha límite | 2026-12-11 → 2026-11-09 (Finalizada) | editar |
| SCRUM-149 | fecha límite | 2026-12-04 → 2026-11-09 (Finalizada) | editar |
| SCRUM-47 | fecha límite | 2026-11-20 → 2026-11-09 (Finalizada) | editar |
| SCRUM-167 | resumen | "Revision de resultados y errores" → "Revisión de resultados y errores" | editar |
| SCRUM-167 | descripción | "Segun la DEMO arreglariamos fallos/bugs o mejorariamos mecanicas" → "**Criterios de aceptación:** revisión posterior a la demo del feedback del comité y de los errores observados durante la demo; se entrega una lista priorizada de cambios." | editar |
| SCRUM-167 | fecha límite | (vacía) → 2026-11-16 | editar |
| SCRUM-168 | descripción | (vacía) → "**Criterios de aceptación:** documento del Vertical Slice con evidencias: video, capturas, métricas de latencia, enlace al juego y al repositorio." | editar |
| SCRUM-168 | fecha límite | (vacía) → 2026-11-13 | editar |
| SCRUM-95 | fecha límite | 2026-10-30 → 2026-11-20 | editar |
| SCRUM-84 | fecha límite | 2026-11-06 → 2026-11-20 | editar |
| SCRUM-110 | fecha límite | 2026-10-23 → 2026-11-27 | editar + comentario |
| SCRUM-111 | fecha límite | 2026-10-23 → 2026-11-27 | editar + comentario |
| SCRUM-113 | fecha límite | 2026-10-30 → 2026-11-27 | editar + comentario |
| SCRUM-114 | fecha límite | 2026-10-30 → 2026-11-27 | editar + comentario |
| SCRUM-156 | descripción | objetivo sin latencia → añadido "; incluye medición de latencia desde la UDLA (RNF-02 150/250 ms; árbitro en Virginia p95≈100 ms desde casa)" | editar |

## Transiciones (a Finalizada/Listo, id 41) y comentarios

| Clave | Estado antes → después | Comentario |
|---|---|---|
| SCRUM-52 | Por hacer → Finalizada | "Duplicada de SCRUM-154" |
| SCRUM-153 | Por hacer → Finalizada | "Duplicada de SCRUM-154" |
| SCRUM-4 | Por hacer → Finalizada | "Descartada" |
| SCRUM-112 | Por hacer → Finalizada | "Descartada" |
| SCRUM-110/111/113/114 | sin cambio de estado | "Reprogramada tras la demo del 14-nov" |

Para revertir transiciones: transición a "Por hacer" (id 11). Los comentarios (ids 10081-10088) se borran a mano.

## No aplicado / sin cambio

- SCRUM-16 y SCRUM-17: no mencionan PostgreSQL (nada que cambiar).
- SCRUM-37 y 149: el texto "Responsable: Mauro" NO se cambió (asignación sin decidir; no consta que Ricardo lo hiciera). SCRUM-144 no decía Mauro.
- SCRUM-49: su fecha límite era 2026-11-13 (no 4-dic) y está en la lista NO TOCAR; no se cambió la fecha.
- Épicas e hitos (98..102, 32, 48, 66, 74): fechas sin cambio (no contradicen D3).

## Incidencias creadas

Finalizadas (Tarea, asignadas a Ricardo, fecha 2026-11-09, sin épica):

- SCRUM-170 Cadena de piezas: continuidad guiada y estado por tramo
- SCRUM-171 Pieza muerta o quemada con causa visible y reposición
- SCRUM-172 Tensión y continuidad libres en niveles Normal/Experto y multijugador
- SCRUM-173 Fusibles distinguibles y consumo medible del calefactor
- SCRUM-174 Placa EXP.: tutorial sin bloqueo y tabla más grande
- SCRUM-175 Niveles renombrados FÁCIL / NORMAL / EXPERTO (+PROGRESIVO) con descripciones
- SCRUM-176 Texto legible y podio sin desborde

Por hacer:

- SCRUM-177 Migración de datos del panel a Supabase (esquema desde EXPORTACION-DATOS, RLS, retención 12 meses): Ricardo, 2026-12-11, épica SCRUM-100
- SCRUM-178 Ensayo cronometrado y congelación de versión para la demo: Ricardo, 2026-11-10, épica SCRUM-99
- SCRUM-179 Medición de latencia RNF-02 desde la UDLA: Ricardo, 2026-11-13, épica SCRUM-99
- SCRUM-180 Documentar en la tesis el cambio PostgreSQL → Supabase y el CSV como analítica provisional: Ricardo, 2026-12-18, épica SCRUM-100
- SCRUM-181 Panel docente D2/D3: lector de vivo/ y resultados: sin asignar, 2027-01-08, épica SCRUM-100

Para revertir las 12: no se pueden eliminar con las herramientas autorizadas; borrarlas a mano en Jira.

## Etiquetas descartada retiradas

Autorizado por el dueño. En las 12 incidencias la marca estaba solo en las labels (resumen y descripción estaban limpios). Resumen, descripción, estado, fechas y responsable no se tocaron.

| Clave | Dónde estaba | Antes → después |
|---|---|---|
| SCRUM-45 | labels | ["descartada"] → [] |
| SCRUM-48 | labels | ["descartada"] → [] |
| SCRUM-61 | labels | ["descartada"] → [] |
| SCRUM-62 | labels | ["descartada"] → [] |
| SCRUM-64 | labels | ["descartada"] → [] |
| SCRUM-84 | labels | ["descartada"] → [] |
| SCRUM-95 | labels | ["descartada"] → [] |
| SCRUM-110 | labels | ["descartada"] → [] |
| SCRUM-111 | labels | ["descartada"] → [] |
| SCRUM-113 | labels | ["descartada"] → [] |
| SCRUM-114 | labels | ["descartada"] → [] |
| SCRUM-154 | labels | ["descartada"] → [] |

Otras incidencias NO terminadas con la etiqueta «descartada» (detectadas por JQL, sin modificar): SCRUM-162, 161, 152, 142 (En curso), 135, 116, 109, 96, 73, 69, 66, 65, 63.
