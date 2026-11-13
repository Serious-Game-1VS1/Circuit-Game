# Sección E. CI/CD, infraestructura, despliegue y calidad

Estado a 9-nov-2026. Entre paréntesis se cita el archivo fuente. Lo que no se pudo verificar se marca como (NO VERIFICADO).

## E.1 Integración continua (CI)

El repositorio es `Serious-Game-1VS1/Circuit-Game` en GitHub. Hay un único workflow, `.github/workflows/ci.yml`. El workflow `ci-cd.yml` fue eliminado porque era redundante y estaba roto. Sus últimas ejecuciones (3-nov) aparecen como «CI/CD Pipeline» con estado fallido.

| Aspecto | Configuración (`.github/workflows/ci.yml`) |
|---|---|
| Disparadores | `push` a `audio` y `main`; `pull_request` hacia `main`. No corre en `develop` ni en `feature/*`. |
| Permisos | `contents: read` (mínimo privilegio). |
| Concurrencia | Un grupo por workflow y rama, con `cancel-in-progress`: un push nuevo cancela la ejecución anterior. |
| Máquina y límite | `ubuntu-latest`, `timeout-minutes: 15` por job, Node 22. |
| Caché | `actions/setup-node` con `cache: npm`, indexada por los `package-lock.json` de `cliente/` y `spike/`. |

**Job «Cliente»** (directorio `cliente/`, `VITE_TRANSPORT=local`):
1. `npm ci` en `cliente/` y `npm ci` en `spike/` (el cliente importa `photon-realtime` desde spike).
2. `npx tsc --noEmit` (TypeScript estricto).
3. `npm test` (Vitest).
4. `npm run build` con transporte local.
5. `npm run build` de producción con `VITE_TRANSPORT=photon` y un App ID ficticio (`ci-dummy`). Comprueba que la configuración real de producción compila, sin usar secretos.

**Job «Spike (árbitro)»** (directorio `spike/`): `npm ci`, `npm run lint` (ESLint), `npx tsc --noEmit` y `npm test`. El árbitro no tiene paso de build porque corre con `tsx`. El cliente no tiene paso de lint.

**Resultados reales** (API pública de GitHub, últimas 15 ejecuciones de un total de 46):
- Workflow «CI»: 13 de 13 exitosas (100 %). Las 2 fallidas de la muestra son del workflow eliminado «CI/CD Pipeline» (3-nov), no de «CI».
- Duración típica: 72 a 126 s por ejecución (mediana cercana a 100 s). Las ejecuciones recientes duran 80 a 104 s.
- Último estado: éxito, rama `audio`, 9-nov-2026 23:15 UTC (80 s).

Observación honesta: `spike/CONTRIBUTING.md` describe un flujo «etiqueta `v*` despliega a producción» y «merge a `develop` despliega a pruebas». Eso correspondía al `ci-cd.yml` eliminado y ya no existe. Debe corregirse en ese documento. Antes del despliegue se comprueba el CI del commit exacto con la API de check-runs (`spike/deploy/PUBLICAR.md`, «Antes de desplegar»).

## E.2 Entrega continua: es MANUAL

No existe despliegue automático. Cada publicación la ejecuta una persona desde su PC, siguiendo `spike/deploy/PUBLICAR.md` (con `spike/deploy/azure/GUIA-AZURE.md` para crear la VM). Razones razonables, aunque no están documentadas como decisión formal: el equipo es de dos personas, hay un solo entorno de producción y el despliegue del árbitro requiere SSH a una VM con una sola IP autorizada.

### Procedimiento (orden: primero cliente, luego árbitro)

1. **Comprobación previa.** Árbol de git limpio en `cliente/` y `spike/`. CI verde del commit exacto. App ID y región iguales en cliente y árbitro.
2. **Build del cliente** con `VITE_TRANSPORT=photon`, `VITE_PHOTON_APP_ID` y `VITE_PHOTON_REGION=us` (`npm ci` y `npm run build` en `cliente/`). Las variables `VITE_` se incrustan al compilar.
3. **`dist/version.json`** con el commit desplegado y la versión de protocolo (`PROTOCOL_VERSION`, hoy 2, en `spike/src/protocol.ts`). No se versiona en git. `cliente/public/staticwebapp.config.json` se copia solo a `dist/`.
4. **Publicar el cliente:** `swa deploy ./dist --env production` hacia Azure Static Web Apps, recurso `circuitsync-juego`. El token de despliegue se pasa por variable de entorno y nunca se escribe en git. Comprobar con `curl -sI https://juego.circuitsyncjuego.com/` que aparece `Content-Security-Policy`, y con `/version.json` que el commit es el esperado.
5. **Árbitro en la VM** `arbitro-vm` (grupo `circuitsync-rg`): SSH por el puerto 443 (usuario `azureuser`). Respaldo con `sudo mv /opt/circuitsync/spike /opt/circuitsync/spike.bak-vN`. Se sube el código (`tar` y `scp`, o `git clone` de la rama `audio`) y se ejecuta `sudo bash instalar.sh` desde `/opt/circuitsync/spike/deploy/azure`. El script instala Node 22, el usuario del servicio, `npm ci`, la unidad systemd `arbitro.service` y el drop-in de endurecimiento, sin pisar `arbitro.env`.
6. **Verificación.** `systemctl status arbitro` debe estar activo. En el log debe aparecer «Photon (us) · sala nueva, código: …». Abrir el cliente y comprobar que la Sala no muestra el aviso naranja de «versión distinta».

**Por qué el orden:** cliente nuevo con árbitro viejo degrada sin romperse. Árbitro nuevo con cliente viejo puede fallar en familias de pods desconocidas.

### Rollback
- Árbitro: `sudo rm -rf /opt/circuitsync/spike && sudo mv /opt/circuitsync/spike.bak-vN /opt/circuitsync/spike && sudo systemctl restart arbitro`.
- Cliente: volver a publicar la copia del `dist` anterior (guardada en el directorio temporal de la sesión de trabajo, no en un lugar permanente) o reconstruir desde el commit anterior y repetir `swa deploy`. Es el punto más débil: no hay artefacto versionado permanente.

### Versiones desplegadas (secciones «Despliegue vN» de `PUBLICAR.md`)

| Versión | Fecha | Alcance | Commit | Cambio principal |
|---|---|---|---|---|
| v12 | 6-nov | cliente y árbitro | 5e73266 | Variedad de mecánicas en nivel 1 y mixto; puntas del multímetro |
| v13 | 6-nov | cliente y árbitro | 44775a5 | Corrección del multímetro; el árbitro envía `detalle` del rechazo (aditivo) |
| v14 | 6-nov | cliente y árbitro | 6996815 | Tutorial guiado, intro de ~21 s; árbitro blindado ante fallos de disco, Photon y salas ociosas |
| v15 | 9-nov | solo cliente | 40f50dd | Aviso de privacidad, salida del tutorial, cierre de sala |

Estado documentado: cliente v15 y árbitro v14. Hay 15 despliegues documentados desde el 30-oct. El último commit local (`aca7bff`, nombres de niveles y tutorial de la Placa EXP) no consta como desplegado en `PUBLICAR.md` (NO VERIFICADO si ya se publicó).

### Por qué manual y qué haría falta para automatizar
Propuesta, sin implementar:
1. Un job `deploy` en `ci.yml` que dependa de los dos jobs de prueba y corra solo en `main`.
2. Secretos del repositorio: token de Static Web Apps, `VITE_PHOTON_APP_ID` y `VITE_PHOTON_REGION`. El build de producción pasaría del App ID ficticio al real.
3. Para el árbitro: usuario de despliegue con clave SSH dedicada en secretos y una regla temporal en el NSG o un ejecutor autohospedado, porque el NSG solo admite una IP. Es la parte de mayor riesgo y la razón principal de no haberlo hecho.
4. Un entorno de GitHub con aprobación manual y una etiqueta por versión para hacer rollback desde un artefacto.
Esfuerzo estimado (estimación propia, no medida): 1 a 2 días. No se justifica antes de la demo.

## E.3 Infraestructura

```
 Jugador (navegador, HTTPS)
    |  descarga estática                       |  WSS 443 (juego)
    v                                          v
 juego.circuitsyncjuego.com            Photon Realtime Cloud (región us)
 Azure Static Web Apps `circuitsync-juego`      ^   (plan gratuito, 20 CCU)
 (plan Free, CDN, TLS gestionado,               |  WSS 443 saliente
  CSP en staticwebapp.config.json)              |
                                      Azure VM `arbitro-vm` (East US, Virginia)
                                      Ubuntu 24.04, Standard_B1s, servicio systemd `arbitro`
                                      (solo conexiones salientes; ingreso: SSH 443 desde 1 IP)
```
(`spike/deploy/PUBLICAR.md`, `spike/deploy/azure/GUIA-AZURE.md`.) El tamaño B1s es el de la guía; el real no se verificó.

- **Cliente:** sitio estático en Azure Static Web Apps (plan Free), con dominio propio `juego.circuitsyncjuego.com` (CNAME hacia el recurso) y certificado TLS emitido y renovado por Azure. Respaldo: el hostname `purple-bush-048e9630f.2.azurestaticapps.net` (`cliente/DEMO-PLAN-B.md`).
- **Cabeceras de seguridad** (`cliente/public/staticwebapp.config.json`): `Content-Security-Policy` en modo enforce (`default-src 'self'`, `connect-src` solo el propio sitio y los hosts WSS de Photon, `frame-ancestors 'none'`, `object-src 'none'`), `Strict-Transport-Security` de un año, `X-Frame-Options: DENY`, `Permissions-Policy` restrictiva y `Cross-Origin-Opener-Policy: same-origin`. Caché inmutable de un año en `/assets/*`.
- **Árbitro:** un proceso Node en `arbitro-vm`, con reinicio automático por systemd. Mantiene una sala libre por nivel hasta `MAX_SALAS=6`. No expone puertos de juego: los jugadores llegan por Photon.
- **Por qué Virginia:** el trayecto jugador, Photon, árbitro, Photon, jugador cruza la distancia a Photon una sola vez si el árbitro está en la misma región. Medición (`spike/MEDIR-LATENCIA.md`, 23-oct): con el árbitro en el PC del desarrollador, p95 de «Probar → resultado» ≈ 199 ms; con el árbitro en US East (Boydton, Virginia), mediana de p95 ≈ 105 ms (despacho → rival ≈ 102 ms). El requisito RNF-02 (150 ms y 250 ms) se cumple en esa medición. Aclaración: se hizo desde un GitHub Codespace, no desde la VM de producción (NO VERIFICADO con la VM final). La medición desde la red de la UDLA sigue pendiente (SCRUM-179, 13-nov).
- **Costos** (`PUBLICAR.md`, sección 6; estimaciones no verificadas en la calculadora de Azure): VM B1s unos USD 8 a 10 al mes mientras esté asignada; Static Web Apps Free sin costo; Photon plan gratuito sin costo; dominio: costo anual del registrador (no consta el valor en el repo). Crédito Azure for Students de unos USD 100. Apagar desde el SO no detiene el cobro: se usa `az vm deallocate`.
- **Variables de entorno** del árbitro (`spike/deploy/azure/arbitro.env.example`; el archivo real vive en `/etc/circuitsync/arbitro.env` y no está en git): `PHOTON_APP_ID` (obligatoria), `PHOTON_REGION`, `MAX_SALAS`, `DOCENTE_DATA`; opcionales `LIMITE_MIN`, `NIVEL`, `SEMILLA`, `DEMO`, `DOCENTE_USER`, `DOCENTE_PASS_HASH`. Del cliente (`cliente/.env.example`): `VITE_PHOTON_APP_ID`, `VITE_PHOTON_REGION`, `VITE_TRANSPORT`.
- **Endurecimiento systemd** (`spike/deploy/azure/endurecimiento.conf`): `NoNewPrivileges`, `ProtectSystem=strict` con escritura solo en `/opt/circuitsync` y `/var/lib/circuitsync`, `ProtectHome`, `PrivateTmp`, `PrivateDevices`, protección de kernel, sin capacidades (`CapabilityBoundingSet=` vacío), familias de red limitadas, filtro de llamadas al sistema y `UMask=0077`. El servicio corre con el usuario `arbitro`, sin shell. Puntaje de `systemd-analyze security`: de 8,7 (EXPUESTO) a 1,3 (OK), según `PUBLICAR.md`. Además: `ufw` solo con 443, `fail2ban`, sshd sin contraseña ni root, NSG con una sola IP, actualizaciones automáticas de seguridad y retención del journal de 30 días.

## E.4 Calidad

**Pruebas automáticas, ejecutadas el 9-nov-2026 con `npx vitest run`:**

| Paquete | Archivos | Pruebas | Resultado | Duración |
|---|---|---|---|---|
| `cliente/` | 31 | 414 pasan de 414 | OK | 21 s |
| `spike/` (árbitro) | 23 | 277 pasan, 1 omitida (278) | OK | 68 s |

En total hay 691 pruebas que pasan y 1 omitida. El árbitro cubre motor, circuitos, generador, medición, sabotaje, penalizaciones, retención de datos docentes, transporte y conexión Photon (`spike/test/*.test.ts`).

- **Estrés del generador de pods** (`spike/test/generador.test.ts`): 1000 semillas por perfil de nivel (1, 2 y mixto) verifican que el presupuesto de dificultad por pod esté acotado y que ambos jugadores reciban un reto equivalente (justicia del duelo).
- **Duelos simulados:** un bot y un simulador (`spike/src/sim/`, `spike/scripts-arena/`) juegan partidas completas contra el árbitro.
- **Latencia:** bancos de prueba `bench:local`, `bench:photon4` y `bench:remoto` (`spike/package.json`, `spike/MEDIR-LATENCIA.md`). Los CSV quedan en `spike/bench-out/`, ignorada por git.
- **Análisis estático:** `tsc --noEmit` estricto en ambos paquetes y ESLint en `spike/`, todo dentro del CI.
- **Revisiones de código por agentes** y auditoría de seguridad (`spike/SEGURIDAD-AUDITORIA.md`) con hallazgos S-01 a S-12 y mitigaciones aplicadas.
- **QA con probadores:** `cliente/TEST-USUARIOS.md` define el protocolo (perfiles de probadores, código anónimo P1, P2…, medición SUS). Las capturas de QA están en `cliente/capturas-qa-b/` (16 imágenes) y `cliente/capturas-niveles-prod/`. (NO VERIFICADO: cuántos probadores reales participaron ni los resultados; no consta una carpeta `resultados/`.)
- **Límite honesto:** no hay pruebas de interfaz automatizadas de extremo a extremo en el CI. Las pantallas se validan manualmente con capturas.

## E.5 Seguridad y dependencias

- `npm audit --omit=dev`: **0 vulnerabilidades** en `cliente/` y en `spike/` (ejecutado el 9-nov-2026). Dependencias de ejecución: `phaser` (cliente); `photon-realtime` y `ws` (árbitro).
- Aviso conocido en devDependencies del árbitro: `spike/SEGURIDAD-AUDITORIA.md` (S-09) registra 6 alertas (2 críticas, 1 alta, 3 moderadas) en la cadena `vitest@2`, solo en pruebas y no en producción. Remedio propuesto: subir a `vitest@5`, como ya hace el cliente. No se volvió a ejecutar el `npm audit` completo (NO VERIFICADO si siguen vigentes).
- **Secretos fuera de git:** `.gitignore` excluye `.env*` (salvo `.env.example`), `dist/`, `bench-out/`, `spike/data/` y `.claude/`. El App ID de Photon va en `cliente/.env.local` y `/etc/circuitsync/arbitro.env`; no está en el repositorio. Aunque el App ID viaja en el JS público, no se versiona. Los secretos reales son la clave SSH, `arbitro.env` y el token de Static Web Apps.
- El cliente no usa `innerHTML` ni `eval`, y `localStorage` no guarda datos sensibles (`spike/SEGURIDAD-AUDITORIA.md`). CSP estricta en producción.
- Hardening de la VM: ver E.3.

## E.6 Observabilidad

Hay:
- `journalctl -u arbitro` (en vivo con `-f`): estado del servicio, código de cada sala, fases de partida, errores de Photon, purga de retención. El log no guarda alias ni semilla; el journal se conserva 30 días.
- systemd reinicia el servicio si cae; `systemctl status arbitro` informa del estado.
- Registros de partidas en CSV y JSON (`spike/bench-out/`, `DOCENTE_DATA`), útiles para el análisis docente y para medir intentos.
- UptimeRobot sobre el sitio, con aviso al correo, figura como tarea pendiente del usuario en `cliente/DEMO-CHECKLIST.md` (NO VERIFICADO si ya está configurado).

**No hay:** métricas de CPU, memoria o salas en un panel; alertas sobre el árbitro (un chequeo externo del sitio estático no detecta que el árbitro esté caído); agregación de logs; telemetría de errores del cliente; trazas. Si el árbitro cae, se descubre al fallar una partida. Mitigación: comprobación manual previa a la demo (E.8).

## E.7 Gestión del proyecto

- **Jira**, proyecto SCRUM: 5 épicas (Concepto y diseño, Vertical Slice, Producción de contenido, Integración y QA, Cierre; SCRUM-98 a 102) e hitos de versión R1 a R4: R1 duelo 1v1 (13-nov-2026), R3 núcleo completo (8-ene-2027), R4 Release 1.0 (5-feb-2027); R2 (11-dic-2026) fue redefinido el 9-nov como Lote 2, Supabase y panel docente D2 (`cronograma/CRONOGRAMA-2026-11-09.md`, `cronograma/CAMBIOS-JIRA-2026-11-09.md`). La cifra de unas 181 incidencias es aproximada: la numeración llega a SCRUM-181, pero no se consultó Jira directamente (NO VERIFICADO el conteo exacto).
- **Ramas:** `main` (producción nominal, la más atrasada), `develop` (integración), `audio` (rama de trabajo actual: dispara el CI y de ella se despliega), más `feature/SCRUM`, `medir-latencia` y `mejora-claridad-demo`. El repositorio tiene 92 commits.
- **Convención de commits:** títulos simples e identificativos en español, sin claves de Jira ni fechas, por ejemplo «Documenta el despliegue v15» (`spike/CONTRIBUTING.md`). Los dos commits antiguos que no la cumplen se dejaron. No se hace force push. La política documentada pide PR con una aprobación del otro integrante; el historial reciente muestra trabajo directo en `audio` (NO VERIFICADO si hay protección de ramas en GitHub).
- **Documentos existentes:** `spike/README.md`, `CONTRIBUTING.md`, `DOCENTE-CONTRATO.md`, `SEGURIDAD-AUDITORIA.md`, `MEDIR-LATENCIA.md`, `spike/deploy/PUBLICAR.md`, `spike/deploy/azure/GUIA-AZURE.md`; en `cliente/`: `README.md`, `DEMO-GUION.md`, `DEMO-CHECKLIST.md`, `DEMO-PLAN-B.md`, `ENSAYO-DEMO.md`, `TEST-USUARIOS.md`, `CUMPLIR.md`, `INFORME-MODOS.md`, `REFERENCIAS-ELECTRONICA.md`, `CAMBIOS-PENDIENTES.md`; carpetas `cronograma/` y `propuestas/`; y los documentos locales de decisiones y traspaso (`decisiones-circuitsync.md`, `handoff.md`), excluidos de git por `.gitignore`.

## E.8 Riesgos operativos para la demo (14-nov-2026)

Tomados y ampliados de `cliente/DEMO-PLAN-B.md`.

| Riesgo | Prob. | Impacto | Mitigación y plan B |
|---|---|---|---|
| Red de la UDLA bloquea WSS 443 o cae | Media | Alto (sin duelo) | Hotspot o datos móviles; probar `https://juego.circuitsyncjuego.com/version.json`; ensayo en el lugar. Plan B: Aprender, Practicar y Jugar solo funcionan sin red una vez cargada la página; el duelo se explica con capturas. Relé local (`npm run serve:demo5`) en la misma WiFi, sin Photon ni HTTPS |
| Photon plan gratuito: 20 CCU | Baja | Alto | Cada sala usa 3 CCU; `MAX_SALAS=6` usa 18; pedir a la audiencia ≤ 8 dispositivos; revisar el panel de Photon |
| Árbitro o VM caídos | Baja | Alto | `systemctl restart arbitro`; `az vm start` si está desasignada; nuevo código de sala; SSH abierto antes de empezar. No hay alerta automática (E.6) |
| SSH no entra (cambió la IP) | Media | Medio | Actualizar la regla del NSG con `az network nsg rule update`; verificar a T-1 día y T-1 hora |
| Push accidental a `main` o cambio tardío | Baja | Alto | `main` no despliega: el CI solo prueba, y el sitio publicado no cambia con un push. Congelar la versión desde T-2 días; restaurar con `PUBLICAR.md` |
| Despliegue manual con error (versión equivocada, App ID distinto) | Baja | Alto | Lista de comprobación previa; verificar `version.json` y la ausencia del aviso de versión; el rollback del cliente depende de una copia local del `dist` anterior |
| `LIMITE_MIN=5` olvidado o `DEMO=1` activo | Media/Baja | Medio | Revisar `arbitro.env` en el checklist de T-1 día |
| Certificado o dominio | Muy baja | Alto | Hostname de respaldo `*.azurestaticapps.net` |
| Carga en frío lenta en móvil (~246 PNG) | Media | Medio | Precargar el sitio en los dispositivos antes de la demo |

Nota: el push accidental a `main` tiene bajo impacto técnico precisamente porque la entrega es manual. El riesgo real es publicar sin querer un `dist` equivocado, que cubre el congelamiento de versión.

## E.9 Huecos no verificados
Estado real de la VM y del recurso Azure hoy (no se usó SSH ni `az`); si el commit `aca7bff` ya está desplegado; conteo exacto de Jira; resultados de los probadores; medición desde la red de la UDLA; `npm audit` completo de devDependencies; protección de ramas en GitHub; costos reales de Azure y del dominio.
