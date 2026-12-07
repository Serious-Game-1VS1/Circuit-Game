# Despliegue v18: que la demo llegue a Supabase

Runbook para publicar el cliente y actualizar el árbitro de modo que cada duelo 1v1 de la demo quede en Supabase **con sus intentos** (hoy el árbitro de la VM corre el motor viejo: manda la partida y los jugadores, pero no los intentos, ni perilla ni cuenta atrás).

Estado al escribirlo (14-nov-2026): **nada de esto está ejecutado**. Lo verificado es local (ver la sección 7). Complementa `spike/deploy/PUBLICAR.md`.

Marcadores: `<IP_VM>`, `<CLAVE_PEM>` (ruta de tu clave SSH), `<SHA>` (commit corto). **Nunca** pegues en este archivo, en git ni en un chat: el token de Static Web Apps, la clave `.pem`, el App ID de Photon, la clave de Supabase ni el contenido de `/etc/circuitsync/arbitro.env`.

## Orden obligatorio

1. **Primero el cliente** (sección 2). El cliente nuevo es compatible con el árbitro viejo (degrada sin romperse; `PROTOCOL_VERSION` sigue en 2).
2. **Luego el árbitro** (sección 3). Un árbitro nuevo con clientes viejos en caché puede fallar en las familias nuevas (perilla, diagnóstico).
3. Prueba de humo con un 1v1 real (sección 4) y consulta en Supabase (sección 5).
4. La migración `spike/docente-supabase/migracion-v2.sql` y `DOCENTE_API_V2=1` son **opcionales y posteriores** (sección 6). No hacen falta para que lleguen partidas, jugadores e intentos.

Hazlo sin partidas en curso: reiniciar el árbitro corta los duelos abiertos.

## 1. Antes de empezar (en tu PC, PowerShell)

```powershell
cd "C:\Users\holaq\OneDrive\Documents\Electronic Basico"
git status --short | Select-String -NotMatch "capturas"     # qué hay sin commitear
git rev-parse --short HEAD                                   # <SHA> que vas a desplegar
```
Hoy hay cambios sin commitear en `cliente/` y `spike/`. Decide antes: lo normal es hacer el commit y desplegar ese `<SHA>`; si despliegas el árbol de trabajo tal cual, usa `<SHA>-local` en `version.json` para que se note.

```powershell
cd spike;   npx tsc --noEmit; npx vitest run     # todo en verde (incluye test/envio-e2e.test.ts)
cd ..\cliente; npm test                          # todo en verde
```
No sigas si algo falla.

## 2. Cliente → Azure Static Web Apps (`circuitsync-juego`)

**2.1 Respaldo del sitio actual** (para poder revertir). Comprueba que tu `dist` local es el publicado y guárdalo fuera del repo:
```powershell
cd "C:\Users\holaq\OneDrive\Documents\Electronic Basico\cliente"
(Invoke-WebRequest https://juego.circuitsyncjuego.com/ -UseBasicParsing).Content | Select-String "assets/index-[\w-]+\.js" | % { $_.Matches.Value }
Select-String -Path dist\index.html -Pattern "assets/index-[\w-]+\.js" | % { $_.Matches.Value }
```
Si las dos líneas dicen el mismo bundle:
```powershell
New-Item -ItemType Directory -Force C:\Users\holaq\circuitsync-respaldo | Out-Null
Copy-Item -Recurse dist C:\Users\holaq\circuitsync-respaldo\dist-v17
```
Si no coinciden, el respaldo es reconstruir desde el commit de v17 (`20748c3`), ver la sección 8.

**2.2 Construir** (usa `cliente\.env.local`, que ya tiene `VITE_TRANSPORT=photon` y los datos de Photon; no lo abras en pantalla compartida):
```powershell
npm ci
npm run build
```

**2.3 Archivos que deben estar en `dist/`:**
```powershell
if (-not (Test-Path dist\staticwebapp.config.json)) { Copy-Item public\staticwebapp.config.json dist\ }   # cabeceras de seguridad y respaldo a index.html
Set-Content -Encoding ascii dist\version.json '{"commit":"<SHA>","protocolo":2}'
Get-Content dist\version.json; Test-Path dist\staticwebapp.config.json; Test-Path dist\index.html         # commit correcto, True, True
```
`dist\` se borra en cada build: repite 2.3 si vuelves a construir.

**2.4 Publicar.** El token va solo en una variable de entorno de esa ventana (cópialo del portal: Static Web App `circuitsync-juego` → Administrar token de implementación):
```powershell
$env:SWA_CLI_DEPLOYMENT_TOKEN = Read-Host "Token de despliegue (no se muestra)" -AsSecureString | % { [System.Net.NetworkCredential]::new("", $_).Password }
npx @azure/static-web-apps-cli deploy ./dist --env production
Remove-Item Env:SWA_CLI_DEPLOYMENT_TOKEN
```

**2.5 Verificar:**
```powershell
(Invoke-WebRequest https://juego.circuitsyncjuego.com/version.json -UseBasicParsing).Content          # {"commit":"<SHA>","protocolo":2}
curl.exe -sI https://juego.circuitsyncjuego.com/ | Select-String "Content-Security-Policy"             # debe aparecer
```
Abre `https://juego.circuitsyncjuego.com` en una ventana privada: carga el menú, «Jugar solo» funciona, y la lista de salas aparece (todavía contra el árbitro viejo). Si algo falla aquí, revierte el cliente (sección 8) y **no** sigas con el árbitro.

## 3. Árbitro → VM `arbitro-vm` (SSH por el puerto 443)

**3.1 Empaquetar y subir** (PowerShell):
```powershell
cd "C:\Users\holaq\OneDrive\Documents\Electronic Basico\spike"
tar -czf $env:TEMP\spike-v18.tgz src deploy package.json package-lock.json tsconfig.json
az vm show -d -g circuitsync-rg -n arbitro-vm --query publicIps -o tsv        # <IP_VM>
scp -P 443 -i <CLAVE_PEM> $env:TEMP\spike-v18.tgz azureuser@<IP_VM>:/tmp/
ssh -p 443 -i <CLAVE_PEM> azureuser@<IP_VM>
```
Si el SSH no entra, tu IP cambió: `az network nsg rule update -g circuitsync-rg --nsg-name arbitro-vm-nsg -n SSH-443 --source-address-prefixes <TU_IP>/32`.

**3.2 En la VM: que no haya partidas en curso y cuántos envíos hay pendientes** (los pendientes no se pierden: se reenvían al arrancar):
```bash
sudo journalctl -u arbitro --since "-15 min" --no-pager | grep -E "fase: (cuenta|jugando)" | tail -5    # vacío = nadie jugando
sudo ls /var/lib/circuitsync/docente/envios 2>/dev/null | wc -l
```

**3.3 Respaldo y código nuevo:**
```bash
sudo rm -rf /opt/circuitsync/spike.bak-v18
sudo cp -a /opt/circuitsync/spike /opt/circuitsync/spike.bak-v18
sudo rm -rf /opt/circuitsync/spike/src /opt/circuitsync/spike/deploy
sudo tar -xzf /tmp/spike-v18.tgz -C /opt/circuitsync/spike
sudo sed -i 's/\r$//' /opt/circuitsync/spike/deploy/azure/*.sh          # por si el tar salió de Windows con CRLF
ls /opt/circuitsync/spike/src/docente/enviar.ts /opt/circuitsync/spike.bak-v18/package.json   # los dos existen
```

**3.4 Variables de entorno: confirmar sin mostrar valores.** Solo nombres:
```bash
sudo sed -E 's/=.*/=<oculto>/' /etc/circuitsync/arbitro.env | grep -v '^#' | grep .
```
Deben estar: `PHOTON_APP_ID`, `PHOTON_REGION`, `MAX_SALAS`, `DOCENTE_DATA`, `DOCENTE_API_URL`, `DOCENTE_API_APIKEY`, `DOCENTE_API_FORMATO`, `DOCENTE_API_MODO`, `DOCENTE_SAL`, `CIRCUITSYNC_DIAGNOSTICO`. Las que no son secretas sí se pueden ver:
```bash
sudo grep -E '^(DOCENTE_API_FORMATO|DOCENTE_API_MODO|DOCENTE_API_V2|DOCENTE_FAMILIAS|PHOTON_REGION|MAX_SALAS|LIMITE_MIN|DEMO|NIVEL|CIRCUITSYNC_[A-Z_]+)=' /etc/circuitsync/arbitro.env
sudo grep -c '^DOCENTE_API_URL=https://.*/rest/v1/rpc/registrar_partida$' /etc/circuitsync/arbitro.env    # debe dar 1
```
Esperado: `DOCENTE_API_FORMATO=supabase-p`, `DOCENTE_API_MODO=agregado`, **sin** `DOCENTE_API_V2` (se enciende solo tras la migración, sección 6) y **sin** `DOCENTE_FAMILIAS` (el código ya trae las 15 familias). Decide ahora si la demo ante el comité usa `DEMO=1` y `LIMITE_MIN=5` (partida de 5 min con el demo de cableado y la perilla en el pod 3): con `DEMO=1` las partidas quedan con `demo = true` en la tabla `partidas`.

**3.5 Instalar y reiniciar** (`instalar.sh` hace `npm ci`, reinstala el servicio y lo reinicia; no pisa `arbitro.env`):
```bash
cd /opt/circuitsync/spike/deploy/azure && sudo bash instalar.sh
systemctl status arbitro --no-pager | head -5                 # active (running)
sudo journalctl -u arbitro --since "-2 min" --no-pager | tail -30
```
Si solo cambiaste `arbitro.env` después: `sudo systemctl restart arbitro`.

**3.6 Líneas que deben aparecer en el log tras arrancar:**
- `envío al API docente: encendido · formato supabase-p · modo agregado`
- `Photon (us) · sala nueva (nivel …), código: XXXXXX · salas abiertas: N` (una por nivel)
- Si había pendientes en la cola: `envío <id>: enviado (204)` por cada uno.

Señales de problema: `envío al API docente: apagado (sin DOCENTE_API_URL)` (falta la variable), `error de configuración` (clave, URL o permisos: los envíos quedan en la cola, no se pierden; corrige `arbitro.env` y reinicia), `Falta PHOTON_APP_ID`.

## 4. Prueba de humo: un 1v1 real

1. Deja abierto en la VM: `sudo journalctl -u arbitro -f`.
2. Dos dispositivos (o dos ventanas privadas) en `https://juego.circuitsyncjuego.com`. La Sala **no** debe mostrar el aviso naranja «Versión distinta del servidor».
3. Los dos entran a la misma sala con alias distintos y pulsan «Listo». Uno falla a propósito al menos una vez; se juega hasta el final (o uno pulsa «Salir» para terminar por abandono).
4. En el log, en este orden:
   - `[XXXXXX] fase: jugando`
   - `[XXXXXX] resultado: fin, ganador A, motivo: … · CSV guardado`
   - `envío <id>: enviado (204)`  ← la partida entró en Supabase con sus intentos
5. Anota el `<id>` (formato `AAAAMMDDTHHMMSS-XXXXXX`).

Si en vez de eso sale `envío <id>: HTTP 400 con intentos, se reintenta sin intentos (degradado)` seguido de `enviado (204)`: la partida y los jugadores entraron, pero **los intentos no** (alguna restricción de la base que no conocemos). Mira qué restricción falló en Supabase → Logs → Postgres, y avisa antes de la demo.

## 5. Comprobación en Supabase (SQL Editor, solo lectura)

```sql
select * from partidas order by created_at desc limit 5;

select estacion, alias, alumno_id, despachados, quemadas, pod_ms, abandono
  from partida_jugadores
 where partida_id = (select id from partidas order by created_at desc limit 1);

select estacion, n, pod, nivel_pod, zona_nombre, familia, pieza_elegida, resultado, quemada, t_ms
  from intentos
 where partida_id = (select id from partidas order by created_at desc limit 1)
 order by estacion, n;

select * from v_fallos limit 20;
```
(Si `partidas` no tiene `created_at`, ordena por `inicio`.) Esperado para la partida de humo:
- `partidas`: el `<id>` del log, `fase = fin`, `ganador` A/B (o null si hubo empate), `nivel` `1|2|3|mixto`, `demo` según `DEMO`, `sesion_codigo` null salvo que exista esa sesión.
- `partida_jugadores`: 2 filas (A y B); `alias` son 16 caracteres hexadecimales (modo agregado, nunca el nombre) y `alumno_id` null; `abandono = true` solo en quien se fue.
- `intentos`: **más de 0 filas** (esto es lo nuevo), con `resultado` ok/fallo, `pieza_correcta` vacía (la solución no sale del árbitro) y familias como `perilla` o `diagnostico` si salieron en la partida.
- `v_fallos`: aparece el fallo hecho a propósito.

## 6. Opcional, después: pods perdidos («enojados») y «Qué repasar»

Solo si Mauro revisa y ejecuta `spike/docente-supabase/migracion-v2.sql` (marcado NO EJECUTADO). Después:
```bash
echo 'DOCENTE_API_V2=1' | sudo tee -a /etc/circuitsync/arbitro.env >/dev/null
sudo systemctl restart arbitro
sudo journalctl -u arbitro --since "-1 min" --no-pager | grep "envío al API docente"     # termina en «· v2 (enojados)»
```
Comprobación: `select estacion, despachados, enojados, repasar from partida_jugadores where partida_id = '<id>';`. Sin la migración, `DOCENTE_API_V2=1` no rompe nada (la función actual ignora las claves de más), pero tampoco guarda nada nuevo.

## 7. Qué está verificado y qué no

Verificado en local (14-nov-2026):
- `spike/test/envio-e2e.test.ts`: árbitro real + relé local + dos jugadores simulados contra un emulador estricto de `registrar_partida` (NOT NULL, enteros, CHECKs y FK a las 15 familias; responde 400 como Supabase). Casos: demo de cableado completo con ganador y perilla, nivel mixto con diagnóstico, empate por tiempo, abandono, partida anulada y pods agotados. Los 6 POST dieron 204 a la primera, con sus intentos.
- El proceso real `serve --demo --limite-min 5` con dos jugadores simulados: `enviado (204)`, 1 partida, 2 jugadores y 8 intentos.

No verificado (no se tocó): el Supabase real, la VM, Photon, el sitio publicado y la migración v2. Tampoco la definición de las vistas `v_fallos*`.

## 8. Revertir

**Árbitro** (vuelve al código de v17; los envíos pendientes siguen en la cola):
```bash
sudo rm -rf /opt/circuitsync/spike && sudo mv /opt/circuitsync/spike.bak-v18 /opt/circuitsync/spike && sudo systemctl restart arbitro
sudo journalctl -u arbitro --since "-1 min" --no-pager | tail -15
```
Si encendiste `DOCENTE_API_V2`, quita esa línea de `arbitro.env` antes de reiniciar.

**Cliente** (publicar el `dist` anterior):
```powershell
cd C:\Users\holaq\circuitsync-respaldo
$env:SWA_CLI_DEPLOYMENT_TOKEN = Read-Host "Token de despliegue (no se muestra)" -AsSecureString | % { [System.Net.NetworkCredential]::new("", $_).Password }
npx @azure/static-web-apps-cli deploy ./dist-v17 --env production
Remove-Item Env:SWA_CLI_DEPLOYMENT_TOKEN
(Invoke-WebRequest https://juego.circuitsyncjuego.com/version.json -UseBasicParsing).Content     # commit de v17
```
Sin respaldo local: reconstruir desde el commit de v17 en una carpeta aparte y publicar ese `dist`:
```powershell
cd "C:\Users\holaq\OneDrive\Documents\Electronic Basico"
git worktree add C:\Users\holaq\circuitsync-respaldo\v17 20748c3
Copy-Item cliente\.env.local C:\Users\holaq\circuitsync-respaldo\v17\cliente\
cd C:\Users\holaq\circuitsync-respaldo\v17\cliente; npm ci; npm run build
Set-Content -Encoding ascii dist\version.json '{"commit":"20748c3","protocolo":2}'
```
y luego el `deploy` de arriba apuntando a ese `dist`. Orden al revertir todo: primero el árbitro, luego el cliente.

**Base de datos:** este despliegue no cambia el esquema. Las partidas de prueba se pueden borrar por `id` en Supabase si molestan en el panel.
