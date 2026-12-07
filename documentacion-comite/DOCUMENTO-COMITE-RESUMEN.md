# CircuitSync: hoja de defensa (14-nov-2026)

Corte: 9-nov-2026, rama `audio`, protocolo 2. Detalle y fuentes en `DOCUMENTO-COMITE.md`.

## Arquitectura en 8 líneas

1. Cliente: Phaser 4 + TypeScript, sitio estático en Azure Static Web Apps (`juego.circuitsyncjuego.com`), sin cuentas: alias de 1 a 12 caracteres.
2. Transporte: Photon Realtime por WSS 443; solo reenvía mensajes JSON, sin lógica de juego.
3. Árbitro autoritativo: Node 22 en la VM `arbitro-vm` (Virginia); genera los pods por semilla, conoce la solución, valida, cronometra y decide al ganador.
4. En el duelo en línea la solución y la semilla nunca viajan al cliente; en práctica, tutorial y Jugar solo el árbitro corre en el navegador.
5. Protocolo propio (no REST), versión 2: `hello`, `ready`, `test`, `medir`, `despachar`, `abandonar` → `welcome`, `lobby`, `start`, `result`, `medida`, `despachado`, `reject`, `rival`, `sabotaje`, `end`.
6. Motor de circuitos DC (análisis nodal modificado) compartido por árbitro y cliente; solución única con margen ±5 % por zona.
7. Datos docentes: JSON por partida, CSV por intento (12 columnas) y JSON en vivo en la VM, con retención de 12 meses. **Sin base de datos ni API docente en el repositorio.**
8. CI en GitHub Actions (tipos, pruebas, lint, builds); despliegue **manual** con `PUBLICAR.md`.

## Cifras clave (verificadas)

| | |
|---|---|
| Pruebas | Cliente 414/414 (31 archivos); árbitro 277 + 1 omitida (23 archivos); **691 pasan** |
| CI | 13 de 13 ejecuciones de `ci.yml` exitosas en la muestra; 80–104 s |
| Latencia p95 (RNF-02 ≤ 150/250 ms) | ≈ 199 ms con árbitro en casa → **≈ 105/102 ms** con árbitro en un Codespace de Virginia. **Red de casa, 1 duelo, pocas muestras; UDLA pendiente (SCRUM-179)** |
| Bundle | JS 1 767 541 bytes (≈ 458 KiB gzip); 246 PNG ≈ 508 KB; música ≈ 3,1 MB |
| Desplegado | Cliente **v15** (40f50dd, 9-nov); árbitro **v14** (6996815, 6-nov). f89a7f2 y aca7bff sin desplegar (confirmar) |
| Capacidad | 6 salas = 6 duelos = 12 estudiantes (18 de 20 CCU gratuitos) |
| Reglas | 5 pods; 12 min (5 en la demo); enfriamiento 2/4/8 s; quemada 4 s; medir 2 s ×1/×1,25/×1,5; asiento guardado **5 min** |
| Avance | **≈ 52 % ponderado (47–58 %)**; 59,8 % por incidencias (61/102); 60 % de funcionalidad implementada |

## Hecho / pendiente

**Hecho:** duelo 1v1 en línea (código, lista de salas, partida rápida); Jugar solo contra bot (3 rivales); Práctica y 13 mini-tutoriales; niveles FÁCIL, NORMAL, PROGRESIVO y EXPERTO (todos abiertos); 12 mecánicas; multímetro (tensión y continuidad); penalizaciones, racha, sabotajes; carrera y podio con «Qué repasar»; XP, rangos, insignias y naves; CSV por intento y retención; Azure con dominio, CSP y servicio endurecido; CI.

**Pendiente:** panel docente y API (No implementado; contrato escrito); **Supabase: no está en el repositorio, depende del compañero (confirmar)**; `alumnoId` en el protocolo; Lote 2 y PROTOCOL_VERSION 3 (R2, 11-dic); latencia desde la UDLA; validación con 8 estudiantes (22 y 29-ene); ISO 25010; documento de tesis.

## Las 10 preguntas más probables

1. **¿Cuánto llevan?** El 60 % de las incidencias está cerrado y el 60 % de la funcionalidad implementada; ponderado por entregables, ≈ 52 %, porque lo pendiente (panel, BD, validación, documento) es poco en número pero grande en esfuerzo.
2. **¿Cómo evitan la trampa?** En el duelo, la solución y la semilla solo están en el árbitro; el cliente manda su montaje y recibe un veredicto. Los clientes solo aceptan eventos del anfitrión (`eventoAceptable`).
3. **¿Dónde está la base de datos?** Hoy no hay: JSON y CSV en la VM con escritura atómica y purga a 12 meses. Supabase está planificado (SCRUM-177); su estado depende del compañero (confirmar; no afirmar que existe).
4. **¿Hay API para el docente?** No implementada. Está especificada en `DOCENTE-CONTRATO.md` (login, sesiones, partidas, CSV, vivo) y planificada para diciembre.
5. **¿Cumplen la latencia?** Hay un indicio: p95 ≈ 105 ms con el árbitro en Virginia, medido desde casa con un Codespace y pocas muestras. La medición en la UDLA está pendiente.
6. **¿Por qué Phaser + Photon y no Unity?** Web sin instalación, TypeScript compartido entre cliente y árbitro y salas resueltas por Photon; 4,40 frente a 4,30 en la matriz del anteproyecto.
7. **¿Qué pasa si se cae la conexión o el servidor?** El jugador tiene 5 min para volver con el mismo alias (60 reintentos cada 5 s). systemd reinicia el árbitro, pero una caída del árbitro pierde las salas en curso: no hay alta disponibilidad. Práctica y Jugar solo funcionan sin red.
8. **¿Qué datos personales guardan?** Solo alias y resultados; sin correo, contraseña, IP ni cuentas. Aviso de privacidad (LOPDP) en el juego; no menciona Supabase todavía.
9. **¿Cuántas pruebas tienen?** 691 automáticas en verde (414 cliente, 277 árbitro + 1 omitida que requiere Photon real); no hay pruebas de interfaz de extremo a extremo ni medición de cobertura.
10. **¿Qué evidencia de aprendizaje hay?** Ninguna medida aún (no hacer afirmaciones). Hay necesidad documentada (encuesta n = 20) y registro por intento; la validación es en enero.

**Antes de entrar:** no citar «99 pruebas» ni «30 s de reconexión»; si preguntan por el desbloqueo de niveles, hoy todos están abiertos.
