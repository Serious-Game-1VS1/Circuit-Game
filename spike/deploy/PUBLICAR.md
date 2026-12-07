# Publicar CircuitSync

Guía para que otras personas jueguen por una URL pública: el árbitro corre en una VM de Azure (con Photon Realtime como transporte) y el cliente se sirve como sitio estático por HTTPS. Complementa `azure/GUIA-AZURE.md` (creación de la VM, costos y problemas) con el recorrido completo. Lo marcado (SUPOSICIÓN) no se pudo verificar.

Marcadores: `<tu-app-id>`, `<IP_VM>`, `<TU_IP>`, `<TOKEN>`. Nunca escribas valores reales en este archivo ni en git.

### Antes de desplegar (comprobación)

- [ ] `git status` sin cambios sin commitear en `cliente/` y `spike/`.
- [ ] CI verde del commit exacto: `https://api.github.com/repos/<owner>/Circuit-Game/commits/<sha>/check-runs` (API pública; `gh` no está autenticado).
- [ ] `npm run build` en `cliente/` con `VITE_TRANSPORT=photon`.
- [ ] `dist/version.json` contiene el commit que se despliega (lo genera el build; commitea antes de compilar: el juego usa ese dato para recargar las pestañas viejas).
- [ ] Backup en la VM del `dist` y del `spike` actuales antes de instalar.

## 1. Preparación

| Dato | Dónde | ¿Secreto? |
|---|---|---|
| Photon App ID (GUID, app tipo **Realtime**) | Panel de Photon | En el árbitro (`arbitro.env`): sí. En el cliente queda dentro del JS público (público por diseño), pero no se versiona. No lo pegues en chats. |
| Región de Photon | `us` (árbitro en Virginia) | No |
| `MAX_SALAS` | 6 por defecto | No |
| Clave SSH de la VM (`.pem`) | Tu PC | **Sí** |
| `/etc/circuitsync/arbitro.env` en la VM | VM | **Sí** |
| Token de despliegue de Static Web Apps | Portal | **Sí** |

Regla crítica: el **mismo App ID y la misma región** en el árbitro (`PHOTON_APP_ID`, `PHOTON_REGION`) y en el cliente (`VITE_PHOTON_APP_ID`, `VITE_PHOTON_REGION`). Si difieren, el cliente no encuentra la sala.

En tu PC: Node 22 y npm, Azure CLI (`az`), git, `ssh`, `scp` y `tar` (Windows 11 los trae).

## 2. Árbitro en la VM

El árbitro solo hace conexiones **salientes** WSS por el puerto 443 hacia Photon (Azure las permite por defecto). Del lado de ENTRADA del NSG solo hace falta **SSH (22) desde tu IP**. No abras 80, 443 ni 8787.

**2.1** IP de la VM y tu IP pública (PowerShell). Los nombres `circuitsync-rg`, `arbitro-vm` y `arbitro-vm-nsg` son los reales (verificados en la auditoría del 30-oct). (SUPOSICIÓN: no se verificó el estado real de la VM.)
```powershell
az login
az vm start -g circuitsync-rg -n arbitro-vm        # solo si está desasignada
az vm show -d -g circuitsync-rg -n arbitro-vm --query publicIps -o tsv
(Invoke-RestMethod https://api.ipify.org)
az network nsg rule list -g circuitsync-rg --nsg-name arbitro-vm-nsg -o table
```

**2.2** Entra por SSH:
```powershell
ssh azureuser@<IP_VM>
# si usaste el portal y descargaste un .pem:
ssh -i C:\ruta\clave.pem azureuser@<IP_VM>
```

**2.3** Copia el código. Opción A (git, rama `audio`; ya incluye todos los commits). Bash en la VM:
```bash
sudo apt-get update && sudo apt-get install -y git
git clone --branch audio https://github.com/Serious-Game-1VS1/Circuit-Game.git ~/repo
sudo mkdir -p /opt/circuitsync && sudo cp -r ~/repo/spike /opt/circuitsync/
```
Si el repo es privado el clonado pedirá credenciales (SUPOSICIÓN: no se sabe si es público); usa la opción B.

Opción B (scp desde tu PC):
```powershell
cd "C:\Users\holaq\OneDrive\Documents\Electronic Basico\spike"
tar --exclude=node_modules --exclude=.env --exclude=data --exclude=bench-out -czf $env:TEMP\spike.tgz .
scp $env:TEMP\spike.tgz azureuser@<IP_VM>:/tmp/
```
```bash
# en la VM:
sudo mkdir -p /opt/circuitsync/spike && sudo tar -xzf /tmp/spike.tgz -C /opt/circuitsync/spike
```

**2.4** Instala Node 22, el usuario `arbitro`, `npm ci` y el servicio systemd (repetible; no pisa `arbitro.env`):
```bash
cd /opt/circuitsync/spike/deploy/azure
sudo bash instalar.sh
```

**2.5** Configura el árbitro (formato systemd: sin comillas ni `export`):
```bash
sudo nano /etc/circuitsync/arbitro.env
```
```
PHOTON_APP_ID=<tu-app-id>
PHOTON_REGION=us
MAX_SALAS=6
```
`DOCENTE_DATA=/var/lib/circuitsync/docente` ya viene en la plantilla. Para demo de 5 min descomenta `LIMITE_MIN=5`. Luego:
```bash
sudo systemctl restart arbitro
```

**2.6** Comprueba y obtén el código de sala:
```bash
systemctl status arbitro                       # "active (running)"
journalctl -u arbitro -f                       # en vivo; Ctrl+C sale
journalctl -u arbitro --no-pager | grep "código:" | tail -3
```
Debe aparecer `Photon (us) · sala nueva, código: XXXXXX · salas abiertas: N`. Ese `XXXXXX` es lo que escriben los jugadores; cuando una sala se llena, el árbitro abre otra con código nuevo, así que usa siempre el último.

## 3. Cliente: construir

**3.1** Crea `cliente/.env.local` (ya ignorado por git) a partir de la plantilla:
```powershell
cd "C:\Users\holaq\OneDrive\Documents\Electronic Basico\cliente"
Copy-Item .env.example .env.local
notepad .env.local
```
```
VITE_TRANSPORT=photon
VITE_PHOTON_APP_ID=<tu-app-id>
VITE_PHOTON_REGION=us
```

**3.2** Construye:
```powershell
npm ci
npm run build
```
Sin archivo, solo para esa sesión: `$env:VITE_TRANSPORT="photon"; $env:VITE_PHOTON_APP_ID="<tu-app-id>"; $env:VITE_PHOTON_REGION="us"; npm run build`.

Las variables `VITE_` se incrustan **al compilar**: si cambias App ID o región, reconstruye y vuelve a publicar. **Reconstruye con tu App ID real antes de publicar**; un `dist/` hecho con otro valor no conecta.

**3.3** Contenido de `cliente/dist/` (medido en un build de prueba):

| Contenido | Tamaño |
|---|---|
| `index.html` | 0,41 kB |
| `assets/index-*.js` (Phaser + juego + Photon) | 1.580 KB (gzip 423 KB); Vite avisa de >500 kB, no es error |
| `arte/` (246 archivos: PNG y `fuente_pixel.xml`) | 0,08 MB; el más grande es `fuente_pixel.xml` (10 KB), los PNG pesan 1 a 3 KB |
| **Total** | **1,63 MB, 248 archivos** |

Móvil: el peso no es el problema (descarga real ~0,5 MB con gzip); lo es el número de peticiones (~246 PNG). El build no reduce ese número. Sirve con HTTP/2 o HTTP/3 y compresión, y con caché larga en `assets/` (nombres con hash); Static Web Apps, Netlify y GitHub Pages lo hacen por defecto (SUPOSICIÓN). Los ~35 s de espera en desarrollo vienen de que Vite sirve los módulos sin empaquetar; mide de nuevo con la URL publicada. Un atlas de sprites reduciría las peticiones, pero es un cambio de código fuera de esta guía.

## 4. Hosting del cliente

**HTTPS es obligatorio**: el navegador solo permite el WSS de Photon desde una página HTTPS, y el audio en móviles también lo exige. Los tres servicios siguientes dan HTTPS automático.

### 4a. Azure Static Web Apps (plan Free)
1. Portal de Azure, Crear recurso, "Static Web App". Grupo `circuitsync-rg`, plan **Free**.
2. En "Origen de implementación" elige **Otro** (subida manual).
3. Al crear, copia el token de despliegue (Administrar token de implementación). Es secreto.
```powershell
npm install -g @azure/static-web-apps-cli
cd "C:\Users\holaq\OneDrive\Documents\Electronic Basico\cliente"
swa deploy ./dist --deployment-token <TOKEN> --env production
```
Carpeta a publicar: `cliente/dist`. Dominio: `https://<nombre-aleatorio>.azurestaticapps.net` (en la página del recurso). Con GitHub Actions el build lo haría Actions: habría que poner los `VITE_*` como secretos del repo y escribir el workflow (el CI actual no despliega). Actualizar: `npm run build` y repetir `swa deploy`.

**Cabeceras de seguridad (S-01/S-12).** La config de Static Web Apps vive en `cliente/public/staticwebapp.config.json`: Vite la copia sola a `dist/` en cada `npm run build` (ya no se recrea a mano; `dist/_headers` es de Netlify y SWA lo ignora). Trae caché larga en `/assets/*`, respaldo a `/index.html` y `globalHeaders` (CSP en modo enforce, `X-Frame-Options`, `Permissions-Policy`, COOP). `swa deploy ./dist` la sube con el sitio; comprueba tras publicar con `curl -sI https://juego.circuitsyncjuego.com/` que aparece `Content-Security-Policy`. Si agregas el panel docente (`VITE_DOCENTE_URL`), añade su host a `connect-src` en ese archivo. Hosts permitidos: el propio sitio, `wss://ns.photonengine.io`, `wss://*.photonengine.io` y `wss://*.exitgames.com`.

### 4b. Alternativas
**Netlify (arrastrar):** app.netlify.com, "Add new site", "Deploy manually", arrastra `cliente\dist`. Dominio `https://<nombre>.netlify.app`. Actualizar: arrastra el nuevo `dist/` en "Deploys".

**GitHub Pages:** la URL lleva subruta (`https://serious-game-1vs1.github.io/Circuit-Game/`), así que compila con base:
```powershell
npm run build -- --base=/Circuit-Game/
```
Sube el contenido de `dist/` a una rama `gh-pages` y activa Pages en Settings. Comprueba que los PNG de `arte/` carguen con la subruta (el cliente los pide con la ruta relativa `arte/`; no verificado). Si fallan, usa Netlify o Static Web Apps.

Recomendación: Netlify manual para salir rápido, o Static Web Apps si quieres todo en Azure.

## Dominio propio (ejemplo real)

1. Comprar `<tu-dominio>` en un registrador (por ejemplo Cloudflare Registrar) y activar la auto-renovación.
2. En el DNS del dominio, crear un registro `CNAME` con nombre `juego` y destino `<tu-app>.<id>.azurestaticapps.net`, en modo «DNS only» (sin proxy; en Cloudflare, nube gris).
3. En Azure: Static Web App → Custom domains → Add → `juego.<tu-dominio>`; esperar el estado Ready. Azure emite y renueva el certificado.
4. Opcional: marcar el dominio nuevo como predeterminado y probar `https://juego.<tu-dominio>`.
5. Un futuro panel docente iría en `docente.<tu-dominio>` (registro `A` hacia la IP de la VM); el SSH tendría que salir del puerto 443.

## Orden de despliegue y versión de protocolo

Cuando una actualización toca el protocolo o las familias de pods, el orden es siempre **primero el cliente (sección 4), luego el árbitro (sección 2)**, fuera de horario de clase y avisando de que recarguen la página:

- Cliente nuevo + árbitro viejo: **degrada sin romperse** (rachas, `limpios` y `medirMs` caen a su valor por defecto; la lectura del multímetro sale gris; no llegan sabotajes). La Sala muestra «Versión distinta del servidor: recarga la página».
- Árbitro nuevo + cliente viejo (pestañas abiertas o caché): **puede fallar** en familias que el cliente no conoce (p. ej. `cadena`) y rechaza el multímetro con otro ritmo. Por eso el árbitro va al final.
- El `Welcome` lleva `version` (`PROTOCOL_VERSION` en `spike/src/protocol.ts`, hoy 2). Súbela cuando un cambio sea incompatible con clientes anteriores. Un árbitro anterior a la v2 no la envía, y el cliente lo trata como versión distinta.
- **Tras desplegar, verifica `version`**: abre el cliente nuevo contra el árbitro nuevo, entra a una sala y comprueba que la Sala NO muestra el aviso naranja de versión; si aparece, el árbitro o el cliente publicado no son los esperados.

## 5. Comprobación de punta a punta

1. En la VM, anota el último código: `journalctl -u arbitro --no-pager | grep "código:" | tail -1`.
2. Abre la URL https en dos dispositivos (ideal: uno en WiFi y otro en datos móviles).
3. Cada uno escribe el **mismo código** y un **alias distinto** y pulsa «Listo».
4. Debe arrancar la partida, probar un pod y mostrar el resultado. El log muestra `[código] fase: jugando` y luego el resultado.
5. Opcional: recarga uno a mitad de partida; reconecta solo cada 2 s y el árbitro guarda el asiento 30 s.

| Síntoma | Causa |
|---|---|
| «No hay una sala abierta con ese código» | Código mal escrito, sala llena o terminada, árbitro caído, o región distinta entre cliente y árbitro. Usa el último código del log. |
| «El servidor de juego no está bien configurado. Avisa al docente.» | App ID inválido o de una app que no es Realtime (errores 32767 y 32756), en el build del cliente o en `arbitro.env`. |
| «No se pudo conectar con el servidor de juego. Revisa tu conexión.» | La red del jugador bloquea WSS 443 (prueba datos móviles), la página no es HTTPS, o Photon caído. |
| Se ve la versión vieja | Caché del navegador o del host: Ctrl+F5 o ventana privada. |
| No entra el SSH | Tu IP cambió: `az network nsg rule update -g circuitsync-rg --nsg-name arbitro-vm-nsg -n ssh-mi-ip --source-address-prefixes <TU_IP>/32` |
| `Falta PHOTON_APP_ID` en el log | `arbitro.env` sigue con `<PEGA_AQUI>`; el servicio se reinicia en bucle. |
| `No se pudo abrir sala en Photon... reintento` | App ID o región mal, o CCU agotados (baja `MAX_SALAS`). |

Actualizar después: árbitro, copia el código nuevo (2.3) y repite `sudo bash instalar.sh` (corta las partidas en curso: hazlo entre sesiones). Cliente, `npm run build` y vuelve a publicar `dist/`.

## 6. Costos y riesgos

| Concepto | Detalle |
|---|---|
| VM Standard_B1s encendida | Cobra por hora mientras está **asignada**. Estimado, por verificar en la calculadora de Azure: unos USD 8 a 10 al mes. Azure for Students (~USD 100) alcanza para la demo. |
| Apagar | Apagar desde dentro del SO NO deja de cobrar: `az vm deallocate -g circuitsync-rg -n arbitro-vm`. Volver: `az vm start -g circuitsync-rg -n arbitro-vm` (el servicio arranca solo). |
| IP pública | Dinámica: puede cambiar al reiniciar y cambia tu destino de SSH (los jugadores no la usan; van por Photon). Estática: sigue costando poco con la VM desasignada. Consulta: `az vm show -d -g circuitsync-rg -n arbitro-vm --query publicIps -o tsv`. |
| Borrar todo | `az group delete -n circuitsync-rg --yes` (**irreversible**). |
| Static Web Apps Free, Netlify, GitHub Pages | Gratis (límites de ancho de banda del plan Free de SWA: por verificar). |
| App ID en el cliente | Viaja en el JS: público por diseño en Photon. Los secretos reales son la clave SSH, `arbitro.env` y el token de despliegue. |
| Plan gratis de Photon | 20 CCU. Cada sala usa 3 (árbitro + 2 jugadores): `MAX_SALAS=6` usa 18 y el árbitro siempre deja una sala libre abierta. Sin CCU, las salas nuevas fallan. Baja `MAX_SALAS` si quieres margen. |
| Rama a publicar | Clona la rama `audio` (tiene la música, el Tutorial 2 y los últimos cambios); `main` va atrasada respecto a ella. |
| Panel docente | `DOCENTE_USER` y `DOCENTE_PASS_HASH` están comentados y no hacen falta para jugar; antes de usarlos confirma en `spike/DOCENTE-CONTRATO.md` quién los lee. |

## Lo no verificado
- Estado real de la VM (existencia, encendida o apagada, nombres de grupo y NSG, IP, tamaño).
- Si el repo de GitHub es público (para clonar sin credenciales).
- Que `--base` funcione con los PNG de `arte/` en GitHub Pages.
- Costos exactos y límites del plan Free de Static Web Apps.
- Tiempo de carga real en móvil y comportamiento de caché con la URL publicada.

## Endurecimiento de la VM (30-oct-2026)

Aplicado en `arbitro-vm` (Ubuntu 24.04, sshd solo en 443). Mantén siempre una sesión SSH abierta mientras tocas firewall o NSG y prueba con una conexión nueva antes de cerrar.

**systemd (S-05).** Drop-in `spike/deploy/azure/endurecimiento.conf` (lo instala `instalar.sh` en `/etc/systemd/system/arbitro.service.d/`). Sin `MemoryDenyWriteExecute` (Node lo necesita). Puntaje `systemd-analyze security arbitro`: 8,7 EXPOSED a 1,3 OK.
```bash
sudo mkdir -p /etc/systemd/system/arbitro.service.d
sudo install -m 644 endurecimiento.conf /etc/systemd/system/arbitro.service.d/
sudo systemctl daemon-reload && sudo systemctl restart arbitro
systemd-analyze security arbitro --no-pager | tail -1
```
Antes de reiniciar, mira `sudo journalctl -u arbitro` por partidas en curso. Para revertir, borra el drop-in y haz `daemon-reload` + `restart`.

**ufw (S-06).** Permitir 443 antes de habilitar:
```bash
sudo ufw default deny incoming && sudo ufw default allow outgoing
sudo ufw allow 443/tcp && sudo ufw --force enable
```

**fail2ban (S-06).** `sudo apt-get install -y fail2ban` y `/etc/fail2ban/jail.d/sshd-443.local`:
```
[DEFAULT]
ignoreip = 127.0.0.1/8 ::1 <TU_IP>
bantime = 1h
findtime = 10m
maxretry = 5
[sshd]
enabled = true
port = 443
backend = systemd
```
`sudo systemctl restart fail2ban && sudo fail2ban-client status sshd`.

**NSG (S-08).** Se borró la regla SSH del 22; queda `SSH-443` desde una sola IP: `az network nsg rule delete -g circuitsync-rg --nsg-name arbitro-vm-nsg -n SSH`. Si cambia tu IP, actualiza esa regla y el `ignoreip` de fail2ban.

**sshd (S-07).** `/etc/ssh/sshd_config.d/99-endurecimiento.conf` con `PermitRootLogin no`, `X11Forwarding no`, `PasswordAuthentication no`, `MaxAuthTries 3` (el puerto no se toca; en Ubuntu 24.04 lo gestiona `ssh.socket`). Antes de recargar: `sudo sshd -t`; recarga con `sudo systemctl reload ssh`, comprueba `ss -ltn | grep :443` y abre una sesión nueva antes de cerrar la anterior. Revertir: borrar el archivo y recargar.

**Journal (S-11b).** El log del árbitro no lleva alias ni semilla. `/etc/systemd/journald.conf.d/retencion.conf` con `[Journal]` y `MaxRetentionSec=30day`, luego `sudo systemctl restart systemd-journald` y `sudo journalctl --vacuum-time=30d`.

**Parches.** `unattended-upgrades` activo (seguridad diaria); se aplicó `apt upgrade` el 30-oct sin necesidad de reinicio.

> **Retención (S-11):** `src/docente/retencion.ts` (purga a los 12 meses de partidas y sesiones al arrancar y cada 24 h) está **ACTIVA en producción** desde el 30-oct-2026 (desplegada con el procedimiento 2.3 opción B + `instalar.sh`; el log de arranque muestra «retención: N registros eliminados»; respaldo previo en `/opt/circuitsync/spike.bak-retencion`). Escribe solo en `DOCENTE_DATA` (`/var/lib/circuitsync/docente`), dentro de `ReadWritePaths`.

## Despliegue v2 (30/31-oct-2026, commit d685599)

Publicado en este orden: cliente (SWA `circuitsyncjuego`, bundle `index-BSXHzftr.js`, antes `index-DDwWp4pU.js`; `dist/version.json` con commit y protocolo 2, no se versiona) y luego árbitro (protocolo 2). Al árbitro se subieron `src/`, `deploy/`, `package*.json` y `tsconfig.json` (se reemplazaron `src` y `deploy`) y se corrió `instalar.sh`; el drop-in de endurecimiento sigue activo (1,3 OK) y `/var/lib/circuitsync/docente` es escribible. Verificado: la Sala no muestra el aviso de versión y lista la sala nueva.

Restaurar:
- Árbitro: `sudo rm -rf /opt/circuitsync/spike && sudo mv /opt/circuitsync/spike.bak-v2 /opt/circuitsync/spike && sudo systemctl restart arbitro`.
- Cliente: copia del `index.html` y del bundle anterior en el scratchpad de la sesión (`dist-anterior`; no incluye `arte/`). Alternativa: reconstruir desde el commit anterior (`1ef0fd4` o `eeef2eb`) y `swa deploy`.

## Despliegue v3 (31-oct-2026, commit 79fb2af)

Cliente primero (SWA `circuitsyncjuego`, bundle `index-1op_NFEn.js`, antes `index-BSXHzftr.js`; `dist/version.json` con commit `79fb2af` y protocolo 2) y luego árbitro (`src/` y `deploy/` reemplazados, `instalar.sh` ejecutado; endurecimiento 1,3 OK, `/var/lib/circuitsync/docente` escribible, log con «Photon (us) · sala nueva» y «retención»). Cambios: solapes y selección de piezas en la placa, y la lista de salas muestra el nivel real. CI verde (Spike y Cliente).

Restaurar:
- Árbitro: `sudo rm -rf /opt/circuitsync/spike && sudo mv /opt/circuitsync/spike.bak-v3 /opt/circuitsync/spike && sudo systemctl restart arbitro`.
- Cliente: copia del `index.html` y el bundle anterior en el scratchpad de la sesión (`dist-v2`; sin `arte/`). Alternativa: reconstruir desde `d685599` y `swa deploy`.

## Despliegue v4 (31-oct-2026, commit 8a0621b)

Cliente primero (SWA `circuitsync-juego`, bundle `index-Dt-0JLwn.js`, antes `index-1op_NFEn.js`; `dist/version.json` con commit `8a0621b` y protocolo 2) y luego árbitro (`src/` y `deploy/` reemplazados, `instalar.sh` ejecutado; endurecimiento 1,3 OK, `/var/lib/circuitsync/docente` escribible). Cambio: el coste de medir crece al repetir la zona (escala [1, 1,25, 1,5]; el multímetro muestra «próx. 3,75 s», luego «próx. 4,5 s»). CI verde (Spike y Cliente).

Restaurar:
- Árbitro: `sudo rm -rf /opt/circuitsync/spike && sudo mv /opt/circuitsync/spike.bak-v4 /opt/circuitsync/spike && sudo systemctl restart arbitro`.
- Cliente: copia del `index.html` y el bundle anterior en el scratchpad de la sesión (`dist-v3`; sin `arte/`). Alternativa: reconstruir desde `79fb2af` y `swa deploy`.

Segundo despliegue v4, solo cliente (31-oct-2026, commit `4ad2a17`): la ayuda del multímetro aclara que medir toma tiempo (bundle `index-Bdug4yaC.js`, antes `index-Dt-0JLwn.js`; `version.json` con `4ad2a17`). El árbitro no cambió. Respaldo del cliente anterior en el scratchpad (`dist-v4`, sin `arte/`). Restaurar: reconstruir desde `8a0621b` y `swa deploy`.

## Despliegue v5 (31-oct-2026, commit a8e9ec0)

Cliente primero (SWA `circuitsync-juego`, bundle `index-Qq8fi6jD.js`, antes `index-Bdug4yaC.js`; `dist/version.json` con commit `a8e9ec0` y protocolo 2) y luego árbitro (`src/` y `deploy/` reemplazados, `instalar.sh` ejecutado; endurecimiento 1,3 OK, `/var/lib/circuitsync/docente` escribible, log con «Photon (us) · sala nueva» y «retención»). Cambio: el transporte de Photon (`spike/src/transport/photon.ts`, usado por cliente y árbitro) ya no cierra conexiones que aún se están abriendo, lo que evita los errores 3001/3004 «WebSocket closed before established». CI verde (Spike y Cliente).

Restaurar:
- Árbitro: `sudo rm -rf /opt/circuitsync/spike && sudo mv /opt/circuitsync/spike.bak-v5 /opt/circuitsync/spike && sudo systemctl restart arbitro`.
- Cliente: copia del `index.html` y el bundle anterior en el scratchpad de la sesión (`dist-v5`; sin `arte/`). Alternativa: reconstruir desde `4ad2a17` y `swa deploy`.

## Despliegue v6 (1-nov-2026, commit 1a4d749)

Cliente primero (SWA `circuitsync-juego`, bundle `index-B3uuH4Pz.js`, antes `index-Qq8fi6jD.js`; `dist/version.json` con commit `1a4d749` y protocolo 2) y luego árbitro (`src/` y `deploy/` reemplazados, `package*.json` y `tsconfig.json` copiados, `instalar.sh` ejecutado desde `/opt/circuitsync/spike/deploy/azure`; endurecimiento activo). Cambios: los niveles se abren, medir continuidad exige quitar la pieza y hay guía por mecánica. `PROTOCOL_VERSION` sigue en 2.

El árbitro mantiene una sala libre por nivel (mixto, 1, 2 y 3) hasta `MAX_SALAS=6`; el log muestra «sala nueva (nivel N)» y «salas abiertas». En Photon la variable `NIVEL` ya no limita los niveles (se dejó en `arbitro.env` sin cambios). No se activó `LIMITE_MIN` ni `DEMO`.

Restaurar:
- Árbitro: `sudo rm -rf /opt/circuitsync/spike && sudo mv /opt/circuitsync/spike.bak-v6 /opt/circuitsync/spike && sudo systemctl restart arbitro`.
- Cliente: copia del `index.html` y el bundle anterior en el scratchpad de la sesión (`dist-v6-anterior`; sin `arte/`). Alternativa: reconstruir desde `a8e9ec0` y `swa deploy`.

## Despliegue v7 (1-nov-2026, commit c9ef25c)

Cliente primero (SWA `circuitsync-juego`, bundle `index-DPSJDzzl.js`, antes `index-B3uuH4Pz.js`; `dist/version.json` con commit `c9ef25c` y protocolo 2) y luego árbitro (`src/` y `deploy/` reemplazados, `instalar.sh` ejecutado como en v6; sala libre por nivel mixto, 1, 2 y 3 en Photon us). Cambios: botón «Salir» en el HUD de la partida, pantalla de Logros rediseñada, canvas nítido (`image-rendering`) e insignia «Ganador» que no se otorga por abandono rival.

Protocolo: el mensaje `abandonar` es aditivo (un cliente nuevo lo envía al salir y el árbitro cierra la partida dando la victoria al rival); `PROTOCOL_VERSION` sigue en 2 y un cliente viejo sigue funcionando. No se activó `LIMITE_MIN` ni `DEMO`; `arbitro.env` sin cambios. El SSH por 443 funcionó sin tocar el NSG.

Restaurar:
- Árbitro: `sudo rm -rf /opt/circuitsync/spike && sudo mv /opt/circuitsync/spike.bak-v7 /opt/circuitsync/spike && sudo systemctl restart arbitro`.
- Cliente: copia del `index.html` y el bundle anterior en el scratchpad de la sesión (`dist-v7-anterior`). Alternativa: reconstruir desde `1a4d749`/`20e7eb5` y `swa deploy`.

## Despliegue v8 (solo cliente, 1-nov-2026, commit 5469e89)

Solo cliente (SWA `circuitsync-juego`, bundle `index-CzcuUKZL.js`, antes `index-DPSJDzzl.js`; `dist/version.json` con commit `5469e89` y protocolo 2). El árbitro y la VM no se tocaron. Cambios: texto de abandono más claro y nivel de Partida rápida; el test de fusibles del nivel 3 sube su timeout a 20 s. Mismo procedimiento que v6/v7 (build con `VITE_TRANSPORT=photon`, `staticwebapp.config.json` y `version.json` en `dist/`, `swa deploy` con el token en variable de entorno).

Restaurar: copia del `index.html` y el bundle anterior en el scratchpad de la sesión (`dist-v8-anterior`). Alternativa: reconstruir desde `c108206` y `swa deploy`.

## Despliegue v9 (solo cliente, 3-nov-2026, commit f7998cb)

Solo cliente (SWA `circuitsync-juego`, bundle `index-Bha5lFdx.js`, antes `index-CzcuUKZL.js`; `dist/version.json` con commit `f7998cb` y protocolo 2). El árbitro y la VM no se tocaron. Cambios: JUGAR abre un panel con alias, Jugar solitario y Jugar multijugador (código o salas públicas); música ambiental en el menú (`/musica/ambiental.mp3`, 3,2 MB; el taller y la carrera conservan el 8-bit generado); fuente Pixel Game solo en títulos de panel. Mismo procedimiento que v8.

Restaurar: copia del `dist` anterior en el scratchpad de la sesión (`dist-v9-anterior`). Alternativa: reconstruir desde `bdc516c` y `swa deploy`.

## Despliegue v10 (cliente y árbitro, 3-nov-2026, commit 60940c9)

Cliente en SWA `circuitsync-juego` (bundle `index-C1aeC4UO.js`, antes `index-Bha5lFdx.js`; `dist/version.json` con commit `60940c9`, protocolo 2) y árbitro en `arbitro-vm` (servicio `arbitro` activo tras `instalar.sh`). Cambio: en el duelo cada jugador recibe sus propios pods (`podsRival`): mismas zonas y presupuesto de dificultad, otra familia de circuito donde hay una de igual dificultad y siempre otros valores. Sin cambios de protocolo (`PROTOCOL_VERSION` sigue en 2). Práctica, demo y Oleadas no cambian. Orden seguido: primero el cliente, luego el árbitro (por SSH en el puerto 443, a mano).

Restaurar:
- Árbitro: `sudo rm -rf /opt/circuitsync/spike && sudo mv /opt/circuitsync/spike.bak-v10 /opt/circuitsync/spike && sudo systemctl restart arbitro`.
- Cliente: copia del `dist` anterior en el scratchpad de la sesión (`dist-v10-anterior`). Alternativa: reconstruir desde `c1ae455` y `swa deploy`.

## Despliegue v11 (solo cliente, 3-nov-2026, commit 3fbfc60)

Solo cliente (SWA `circuitsync-juego`, bundle `index-Jrncl0qg.js`, antes `index-BMxLA_Nj.js`; `dist/version.json` con commit `3fbfc60` y protocolo 2). El árbitro y la VM no se tocaron. Cambios: la guía en solitario se pausa con el reloj de juego (`relojJuego.ts`), aviso para girar el teléfono, acento de «PARTIDA RÁPIDA» con texto oscuro, «3 A» sin cortar en el tutorial del fusible, zonas SÍ/NO del aviso de salir separadas (48×44) y un único texto de la insignia del nivel 1 («Termina el nivel 1»). Mismo procedimiento que v8.

Restaurar: copia del `index.html` y el bundle anterior en el scratchpad de la sesión (`dist-v11-anterior`). Alternativa: reconstruir desde `eedfa1b` y `swa deploy`.

## Despliegue v12 (cliente y árbitro, 6-nov-2026, commit 5e73266)

Cliente en SWA `circuitsync-juego` (bundle `index-55wHrpY3.js`, antes `index-Jrncl0qg.js`; `dist/version.json` con commit `5e73266` y protocolo 2) y árbitro en `arbitro-vm` (`src/` y `deploy/` reemplazados, `instalar.sh` ejecutado desde `/opt/circuitsync/spike/deploy/azure`; servicio `arbitro` activo, log con «sala nueva» por nivel). Cambios: puntas del multímetro y fondo lateral del taller; variedad de mecánicas en el nivel 1 y en el modo mixto (`familias.json`, `generador.ts`, bot). Sin cambios de protocolo (`PROTOCOL_VERSION` sigue en 2). Orden seguido: primero el cliente, luego el árbitro (SSH por 443 sin tocar el NSG).

Restaurar:
- Árbitro: `sudo rm -rf /opt/circuitsync/spike && sudo mv /opt/circuitsync/spike.bak-v12 /opt/circuitsync/spike && sudo systemctl restart arbitro`.
- Cliente: copia del `dist` anterior en el scratchpad de la sesión (`dist-v12-anterior`). Alternativa: reconstruir desde `573d173` y `swa deploy`.

## Despliegue v13 (cliente y árbitro, 6-nov-2026, commit 44775a5)

Cliente en SWA `circuitsync-juego` (bundle `index-DSmHvZUi.js`, antes `index-55wHrpY3.js`; `dist/version.json` con commit `44775a5` y protocolo 2) y árbitro en `arbitro-vm` (`src/` y `deploy/` reemplazados, `instalar.sh` ejecutado desde `/opt/circuitsync/spike/deploy/azure`; servicio `arbitro` activo, log con «sala nueva» por nivel). Cambios: se corrige el bloqueo del multímetro tras abrir una guía, textos más claros, y el árbitro envía `detalle` (causa del rechazo en español) que el cliente muestra. `detalle` es aditivo y opcional; `PROTOCOL_VERSION` sigue en 2. CI verde. Orden seguido: primero el cliente, luego el árbitro (SSH por 443).

Restaurar:
- Árbitro: `sudo rm -rf /opt/circuitsync/spike && sudo mv /opt/circuitsync/spike.bak-v13b /opt/circuitsync/spike && sudo systemctl restart arbitro` (ya existía un `spike.bak-v13` previo, se dejó intacto).
- Cliente: copia del `dist` anterior en el scratchpad de la sesión (`dist-v13-anterior`). Alternativa: reconstruir desde `d6d7831` y `swa deploy`.


## Despliegue v14 (solo cliente, 6-nov-2026, commit 6996815)

Cliente en SWA `circuitsync-juego` (bundle `index-DeLgbuJu.js`, antes `index-DSmHvZUi.js`; `dist/version.json` con commit `6996815` y protocolo 2). Cambios: tutorial rediseñado con pasos guiados, velo y mano; intro de ~21 s en 6 viñetas que sale en cada carga y se puede ver de nuevo desde el menú (INTRO); botón CHECK más claro, menos carteles y textos más grandes. CI verde.

**Árbitro v14 instalado (6-nov-2026):** el código de `spike/` del commit `6996815` (blindaje ante fallos de disco, Photon y salas ociosas) YA está en `arbitro-vm`. Backup: `/opt/circuitsync/spike.bak-v14` (código v13). `instalar.sh` ejecutado desde `/opt/circuitsync/spike/deploy/azure` (hubo que quitar los CR de los `.sh` subidos desde Windows: `sed -i 's/$//' *.sh`); servicio `arbitro` activo y 4 salas abiertas en Photon. `arbitro.env` y `LIMITE_MIN` sin cambios.

Desde el `.gitattributes` de la raíz los `.sh` y la config de `spike/deploy/azure/` se extraen siempre con LF: ya no hace falta quitar CR a mano (si subes por `scp` desde un checkout antiguo, haz `git checkout` de nuevo).

Restaurar el árbitro: `sudo rm -rf /opt/circuitsync/spike && sudo mv /opt/circuitsync/spike.bak-v14 /opt/circuitsync/spike && sudo systemctl restart arbitro`.

Restaurar el cliente: copia del `dist` anterior en el scratchpad de la sesión (`dist-v14-anterior`) o reconstruir desde `0a2a697` y `swa deploy`.

## Despliegue v15 (solo cliente, 9-nov-2026, commit 40f50dd)

Cliente en SWA `circuitsync-juego` (bundle `index-BZh_PDu-.js`, antes `index-DeLgbuJu.js`; `dist/version.json` con commit `40f50dd` y protocolo 2). Cambios: aviso de privacidad sin «ID de alumno»; cancelación del timer de salida del tutorial; `salir()` más robusto al cerrar la sala. CI verde (Cliente y Spike), `tsc` y 411 tests OK. El árbitro sigue en v14 (no cambió; sin tocar la VM).

Restaurar el cliente: copia del `dist` anterior en el scratchpad de la sesión (`dist-v15-anterior`) o reconstruir desde `6996815` y `swa deploy`.

## Despliegue v16 (árbitro, 10-nov-2026, commit aca7bff)

Cliente v16 ya estaba en SWA `circuitsync-juego`. Árbitro instalado en `arbitro-vm` desde `git archive aca7bff spike` (`src/` y `deploy/` reemplazados; `instalar.sh` sin CR, ejecutado desde `/opt/circuitsync/spike/deploy/azure`). Servicio `arbitro` activo, journal sin errores y 4 salas abiertas en Photon (mixto, 1, 2, 3). SSH por 443 funcionó (NSG SSH-443 con la IP del usuario, sin tocarlo). Cambios: niveles renombrados, cadena y fusible aclarados, tutorial de la Placa EXP y podio. Smoke test en navegador con dos pestañas no hecho en esta sesión.

Restaurar el árbitro: `sudo rm -rf /opt/circuitsync/spike && sudo mv /opt/circuitsync/spike.bak-v16 /opt/circuitsync/spike && sudo systemctl restart arbitro`.

## Despliegue v17 (cliente y árbitro, 13-nov-2026, commit 20748c3)

Cliente en SWA `circuitsync-juego` (bundle `index-BBkGAdwY.js`, antes `index-CPrGxANT.js`; `dist/version.json` con commit `20748c3` y protocolo 2) y árbitro en `arbitro-vm` (`src/` y `deploy/` reemplazados desde `git archive 20748c3 spike`, `package*.json` y `tsconfig.json` copiados, `instalar.sh` desde `/opt/circuitsync/spike/deploy/azure`). Cambios: mecánica Diagnóstico (3 medidas por zona, en el pod 5 o el 4), medir tarda 1 s, `vigilar.ts`, envío de partidas a Supabase y cliente con ayuda y pestañas. Sin cambios de protocolo (`PROTOCOL_VERSION` sigue en 2). Tests: cliente 460 y spike 317 (1 omitida), `tsc` y lint OK.

Variables nuevas en `/etc/circuitsync/arbitro.env` (valores solo en la VM, no se versionan):
- `CIRCUITSYNC_DIAGNOSTICO=1`: enciende Diagnóstico (demo).
- `DOCENTE_API_URL`: RPC `registrar_partida` del proyecto Supabase.
- `DOCENTE_API_APIKEY`: clave publicable de Supabase.
- `DOCENTE_API_FORMATO=supabase-p` y `DOCENTE_API_MODO=agregado`.
- `DOCENTE_SAL`: sal aleatoria de 32 hex generada en la VM.

Siguen apagadas a propósito: `CIRCUITSYNC_MEJORAS_DUELO` y `CIRCUITSYNC_REVANCHA_S` (el cliente las soporta; el árbitro no las ofrece). `LIMITE_MIN` sin cambios. El log de arranque dice «envío al API docente: encendido · formato supabase-p · modo agregado».

Humo en producción: dos clientes por Photon (protocolo, sin navegador) entran a una sala de nivel 2, arranca la partida, Diagnóstico aparece en el pod 5 con 3 medidas de 1000 ms (la 4.ª se rechaza), un jugador abandona, `end` por abandono y el journal registra «envío …: enviado (204)».

Restaurar el árbitro: `sudo rm -rf /opt/circuitsync/spike && sudo mv /opt/circuitsync/spike.bak-v17 /opt/circuitsync/spike && sudo systemctl restart arbitro`. Para apagar solo lo nuevo, borra esas líneas de `arbitro.env` y reinicia. Restaurar el cliente: reconstruir desde `aca7bff` (o `4da8d19`) y `swa deploy`.
