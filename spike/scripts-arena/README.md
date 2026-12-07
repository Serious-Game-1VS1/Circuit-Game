# Arena CircuitSync (duelos 1v1 por línea de comandos)

Árbitro y relé reales (los mismos de `npm run serve`), sin navegador. Cada jugador ve lo que vería un estudiante:
zonas dañadas, batería, piezas de la gaveta, multímetro, tiempo, rival y marcador. **No abras la carpeta `partidas/`
durante la partida** (contiene registros del servidor con las soluciones) ni el código fuente.

Todos los comandos se lanzan desde `spike/` con `npx tsx scripts-arena/arena.ts ...` (en adelante `ARENA`).

## Organizador
```
ARENA servidor --nivel 1|2|3|mixto [--semilla N] [--limite-min 12] [--id nombre] [--fondo]
```
Crea relé local + sala 1v1 (puerto libre, semilla aleatoria si no se da). `--fondo` lo deja en segundo plano y
vuelve. Carpeta de la partida: `scripts-arena/partidas/<id>/` (la última queda en `partidas/ultima.txt`; con varias
arenas a la vez pasa `--arena <carpeta>` o la variable `ARENA_DIR`). La sala caduca si en 120 s nadie está listo.

## Jugador
```
ARENA unirse --jugador A --alias Ana        # una vez: conecta y deja un proceso persistente
ARENA listo --jugador A                     # empieza al estar listos los dos (cuenta atrás 3 s)
ARENA estado --jugador A
ARENA medir 1 220 tension pieza --jugador A
ARENA probar 1 220 --jugador A
ARENA despachar --jugador A
ARENA esperar 5 --jugador A
ARENA consola --jugador A                   # modo interactivo: un comando por línea de stdin
```
`--jugador` es solo la etiqueta del proceso (A, B, ana...). Comandos: `estado`, `listo`, `esperar [s]`,
`medir <zona> <pieza|ninguna> <tension|continuidad> [punto] [--fuera]`, `probar <zona> <pieza>`, `despachar`,
`limpiar`, `sabotaje`, `abandonar`, `salir`, `ayuda`. Tras el fin, `estado` muestra el podio durante 10 min.

## Reglas tal como las ve el jugador
- Gana quien despacha antes 5 pods; si se acaba el tiempo (12 min por defecto), quien lleve más.
- Cada pod tiene 1 a 4 zonas dañadas (numeradas). En cada una eliges una pieza de su gaveta con `probar`; el
  veredicto es correcto, poco, demasiado, mal, o «se quema». Con todas reparadas, `despachar`.
- Equivocarse solo cuesta tiempo: esa zona se bloquea 2 s, luego 4 s, luego 8 s por fallos seguidos. Una pieza que se
  quema bloquea 4 s y cuenta como quemada. Repetir la misma pieza sin cambiar nada se rechaza (`sin-cambios`).
- Multímetro (`medir`): `tension` o `continuidad`; punto `pieza` (por defecto), `carga1`, `carga2`; en cadenas `t1..tn`;
  en placas de nivel 3 `h1~h2` (agujeros). Continuidad exige la pieza fuera: usa `ninguna` o `--fuera`. Cada medida
  tarda 1 s (el comando espera), siempre lo mismo. No penaliza.
- Cadenas: la pieza se pone como `hueco:repuesto` (p. ej. `2:led`).
- Racha: 3 despachos sin fallar dan un bono (tu próximo fallo espera la mitad).
- Sabotajes: al despachar 3 pods seguidos sin ningún fallo, el árbitro aplica uno al rival (humo, enfriamiento
  largo o sin pista), con límites de justicia. No se lanzan a mano.
- Cada jugador recibe su propio juego de pods (equivalentes en dificultad).

## Registros (en `partidas/<id>/`)
- `eventos.jsonl`: cada comando de cada jugador (ts, jugador, alias, cmd, salida) y cada mensaje recibido (`rx`).
- `servidor.jsonl`: todo lo que entra y sale del árbitro, con timestamp.
- `intentos.csv` (solo al terminar; incluye `pieza_correcta`) y `resultado.json` (semilla, ganador, marcador, podio).
- `bot-ejemplo.ts`: jugador automático de ensayo y error (`--jugador A [--invertir]`), útil como referencia.
