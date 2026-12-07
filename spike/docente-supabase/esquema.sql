-- =====================================================================================
-- OBSOLETO: NO EJECUTAR ESTE ARCHIVO.
-- La funcion real es la del companero: registrar_partida(p jsonb).
-- Usar DOCENTE_API_FORMATO=supabase-p en el arbitro. Este esquema se conserva solo como historial.
-- =====================================================================================
-- =====================================================================================
-- CircuitSync · datos docentes en Supabase (Postgres + PostgREST)
-- Pegar ENTERO en Supabase → SQL Editor → Run. Es idempotente: se puede volver a ejecutar.
--
-- Diseño (mínimos privilegios):
--   * El árbitro solo usa la clave PUBLICABLE (rol `anon`) y solo puede llamar a la RPC
--     public.registrar_partida(payload jsonb): POST https://<PROJECT_REF>.supabase.co/rest/v1/rpc/registrar_partida
--   * Las tablas tienen RLS activado y NINGUNA política: con la clave publicable nadie lee ni escribe
--     directamente (además se revocan los permisos de tabla a anon/authenticated).
--   * La RPC es `security definer` (corre como el dueño de las tablas), con search_path fijo,
--     valida el payload `circuitsync.partida` v1 y hace un alta idempotente por partida.id.
--   * La clave SECRETA no se usa aquí ni va en el árbitro, el cliente ni el repositorio.
--   * La lectura del panel docente se activará después (Auth con rol docente o Edge Function): ver el final.
-- =====================================================================================

-- ---------- Tablas ----------

create table if not exists public.partidas (
  id              text primary key check (id ~ '^[A-Za-z0-9_-]{1,64}$'),
  sala            text not null check (char_length(sala) between 1 and 16),
  sesion          text check (char_length(sesion) <= 16),            -- código de la sesión docente (hoy = sala); puede ser null
  nivel           text not null check (nivel in ('1', '2', '3', 'mixto')),
  demo            text not null check (demo in ('false', 'true', 'cableado', 'radar')), -- 'false' = partida real
  inicio          timestamptz not null,
  fin             timestamptz not null,
  fase            text not null check (fase in ('fin', 'anulada')),
  ganador         text check (ganador in ('A', 'B')),                 -- null = empate o anulada
  motivo          text not null check (char_length(motivo) <= 40),
  modo            text not null check (modo in ('agregado', 'completo')),
  version_esquema int  not null,
  creada_en       timestamptz not null default now()
);

create table if not exists public.partida_jugadores (
  partida_id  text not null references public.partidas (id) on delete cascade,
  estacion    text not null check (estacion in ('A', 'B')),
  alias       text check (char_length(alias) <= 12),                  -- solo en modo completo
  anonimo     text check (anonimo ~ '^[0-9a-f]{16}$'),                -- HMAC del alias (modo agregado con DOCENTE_SAL)
  despachados int  not null check (despachados between 0 and 100),
  quemadas    int  not null check (quemadas between 0 and 100),
  repasar     jsonb not null default '[]' check (jsonb_typeof(repasar) = 'array' and jsonb_array_length(repasar) <= 50),
  pod_ms      jsonb not null default '[]' check (jsonb_typeof(pod_ms) = 'array' and jsonb_array_length(pod_ms) <= 50),
  primary key (partida_id, estacion)
);

-- Filas del CSV del árbitro (solo modo completo). NO hay columna pieza_correcta: es la solución y nunca se envía.
create table if not exists public.intentos (
  id            bigint generated always as identity primary key,
  partida_id    text not null references public.partidas (id) on delete cascade,
  jugador       text not null check (jugador in ('A', 'B')),
  intento       int,                                                  -- null en filas 'despacho'
  zona          int  check (zona between 0 and 15),
  piezas        text not null default '' check (char_length(piezas) <= 200),
  resultado     text not null check (resultado in ('ok', 'fallo', 'despacho')),
  tiempo_ms     int  not null check (tiempo_ms >= 0),
  quemada       boolean not null,
  pod           int  not null check (pod between 0 and 50),
  tiempo_pod_ms int  check (tiempo_pod_ms >= 0),
  nivel         int  not null check (nivel between 1 and 3),
  zona_nombre   text check (zona_nombre in ('radar', 'cabina', 'turbina', 'reactor'))
);

create index if not exists partidas_inicio_idx        on public.partidas (inicio);
create index if not exists partidas_sala_idx          on public.partidas (sala);
create index if not exists partida_jugadores_anon_idx on public.partida_jugadores (anonimo) where anonimo is not null;
create index if not exists intentos_partida_idx       on public.intentos (partida_id);
create index if not exists intentos_zona_res_idx      on public.intentos (zona_nombre, resultado);

-- ---------- RLS: activado y SIN políticas → anon y authenticated no ven ni tocan filas ----------
alter table public.partidas          enable row level security;
alter table public.partida_jugadores enable row level security;
alter table public.intentos          enable row level security;
revoke all on table public.partidas, public.partida_jugadores, public.intentos from anon, authenticated;
revoke all on sequence public.intentos_id_seq from anon, authenticated;

-- ---------- RPC de alta: la única puerta de entrada del árbitro ----------
-- Errores: `raise ... errcode '22023'` y las violaciones de CHECK/NOT NULL/tipos → PostgREST responde 400
-- (el árbitro lo descarta sin reintentar). Todo va en una transacción: si algo falla no queda nada a medias.
create or replace function public.registrar_partida(payload jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_partida  jsonb;
  v_intentos jsonb;
  v_id       text;
  v_filas    int;
begin
  if payload is null or jsonb_typeof(payload) <> 'object' then
    raise exception 'payload: se esperaba un objeto' using errcode = '22023';
  end if;
  if octet_length(payload::text) > 262144 then                       -- 256 KiB: 500 intentos caben de sobra
    raise exception 'payload: demasiado grande' using errcode = '22023';
  end if;
  if payload ->> 'schema' is distinct from 'circuitsync.partida' or payload -> 'version' is distinct from '1'::jsonb then
    raise exception 'payload: schema/version no soportados' using errcode = '22023';
  end if;
  if coalesce(payload ->> 'modo', '') not in ('agregado', 'completo') then
    raise exception 'payload: modo inválido' using errcode = '22023';
  end if;

  -- Claves prohibidas en cualquier nivel (solución, semilla, datos personales o secretos).
  if exists (
    select 1
    from jsonb_path_query(payload, 'strict $.**') as o(v)
    where jsonb_typeof(o.v) = 'object'
      and exists (select 1 from jsonb_object_keys(o.v) as k(clave)
                  where k.clave ~* '^(solucion|semilla|seed|pieza_correcta|ip|correo|email|password|clave|contrasena|token)$')
  ) then
    raise exception 'payload: contiene claves prohibidas' using errcode = '22023';
  end if;

  v_partida := payload -> 'partida';
  if jsonb_typeof(v_partida) is distinct from 'object' then
    raise exception 'partida: se esperaba un objeto' using errcode = '22023';
  end if;
  v_id := v_partida ->> 'id';
  if v_id is null or v_id !~ '^[A-Za-z0-9_-]{1,64}$' then
    raise exception 'partida.id inválido' using errcode = '22023';
  end if;
  if jsonb_typeof(v_partida -> 'jugadores') is distinct from 'array' then
    raise exception 'partida.jugadores: se esperaba una lista' using errcode = '22023';
  end if;
  if jsonb_array_length(v_partida -> 'jugadores') not between 1 and 2 then
    raise exception 'partida.jugadores: 1 o 2 jugadores' using errcode = '22023';
  end if;

  v_intentos := coalesce(nullif(payload -> 'intentos', 'null'::jsonb), '[]'::jsonb);
  if jsonb_typeof(v_intentos) <> 'array' then
    raise exception 'intentos: se esperaba una lista' using errcode = '22023';
  end if;
  if jsonb_array_length(v_intentos) > 500 then
    raise exception 'intentos: máximo 500' using errcode = '22023';
  end if;

  -- Privacidad: en modo agregado no puede venir ni alias ni intentos.
  if payload ->> 'modo' = 'agregado' and (
       jsonb_array_length(v_intentos) > 0
       or exists (select 1 from jsonb_array_elements(v_partida -> 'jugadores') as e(v) where e.v ? 'alias')) then
    raise exception 'modo agregado: no admite alias ni intentos' using errcode = '22023';
  end if;

  -- Alta idempotente: misma partida.id → no duplica.
  insert into public.partidas (id, sala, sesion, nivel, demo, inicio, fin, fase, ganador, motivo, modo, version_esquema)
  values (v_id, v_partida ->> 'sala', v_partida ->> 'sesion', v_partida ->> 'nivel', coalesce(v_partida ->> 'demo', 'false'),
          (v_partida ->> 'inicio')::timestamptz, (v_partida ->> 'fin')::timestamptz, v_partida ->> 'fase',
          v_partida ->> 'ganador', v_partida ->> 'motivo', payload ->> 'modo', (payload ->> 'version')::int)
  on conflict (id) do nothing;
  get diagnostics v_filas = row_count;
  if v_filas = 0 then
    return jsonb_build_object('estado', 'duplicada', 'id', v_id);
  end if;

  insert into public.partida_jugadores (partida_id, estacion, alias, anonimo, despachados, quemadas, repasar, pod_ms)
  select v_id, e.v ->> 'estacion', e.v ->> 'alias', e.v ->> 'anonimo',
         (e.v ->> 'despachados')::int, (e.v ->> 'quemadas')::int,
         coalesce(e.v -> 'repasar', '[]'::jsonb), coalesce(e.v -> 'podMs', '[]'::jsonb)
  from jsonb_array_elements(v_partida -> 'jugadores') as e(v);

  insert into public.intentos (partida_id, jugador, intento, zona, piezas, resultado, tiempo_ms, quemada, pod,
                               tiempo_pod_ms, nivel, zona_nombre)
  select v_id, e.v ->> 'jugador', nullif(e.v ->> 'intento', '')::int, nullif(e.v ->> 'zona', '')::int,
         coalesce(e.v ->> 'piezas', ''), e.v ->> 'resultado', round((e.v ->> 'tiempo_ms')::numeric)::int,
         case e.v ->> 'quemada' when 'si' then true when 'no' then false end,   -- otro valor → null → error NOT NULL
         (e.v ->> 'pod')::int, round(nullif(e.v ->> 'tiempo_pod_ms', '')::numeric)::int, (e.v ->> 'nivel')::int,
         nullif(e.v ->> 'zona_nombre', '')
  from jsonb_array_elements(v_intentos) as e(v);

  return jsonb_build_object('estado', 'ok', 'id', v_id);
end;
$$;

-- Solo `anon` (la clave publicable) puede ejecutarla. Las funciones nacen ejecutables por PUBLIC: se revoca todo antes.
revoke all on function public.registrar_partida(jsonb) from public, anon, authenticated, service_role;
grant execute on function public.registrar_partida(jsonb) to anon;

-- ---------- Retención: 12 meses (igual que el árbitro) ----------
-- Borra las partidas con inicio anterior a `meses` meses; jugadores e intentos se van en cascada. Devuelve cuántas.
create or replace function public.purgar_vencidos(meses int default 12)
returns int
language sql
security definer
set search_path = ''
as $$
  with borradas as (
    delete from public.partidas where inicio < now() - make_interval(months => meses) returning 1
  )
  select count(*)::int from borradas;
$$;
revoke all on function public.purgar_vencidos(int) from public, anon, authenticated, service_role;

-- Programarla (una vez): Database → Extensions → activar pg_cron, y luego:
--   select cron.schedule('circuitsync-purga', '30 3 * * *', $c$select public.purgar_vencidos(12)$c$);
-- Ver o quitar:  select * from cron.job;   select cron.unschedule('circuitsync-purga');

-- Que PostgREST vea la función nueva sin esperar.
notify pgrst, 'reload schema';

-- =====================================================================================
-- LECTURA DOCENTE (NO ACTIVADA). Cuando exista Supabase Auth con rol docente, descomentar y adaptar:
--
--   -- 1) Políticas de lectura solo para usuarios autenticados con app_metadata.rol = 'docente'
--   --    (app_metadata solo lo cambia el servidor, el alumno no puede ponérselo).
--   grant select on public.partidas, public.partida_jugadores, public.intentos to authenticated;
--   create policy docente_lee_partidas on public.partidas for select to authenticated
--     using ((auth.jwt() -> 'app_metadata' ->> 'rol') = 'docente');
--   create policy docente_lee_jugadores on public.partida_jugadores for select to authenticated
--     using ((auth.jwt() -> 'app_metadata' ->> 'rol') = 'docente');
--   create policy docente_lee_intentos on public.intentos for select to authenticated
--     using ((auth.jwt() -> 'app_metadata' ->> 'rol') = 'docente');
--
--   -- 2) Vista de fallos por zona y circuito (sirve en modo agregado: sale de `repasar`).
--   --    security_invoker = la vista respeta el RLS de quien la consulta.
--   create or replace view public.v_fallos_por_zona with (security_invoker = true) as
--   select r.v ->> 'zona' as zona, r.v ->> 'circuito' as circuito,
--          sum((r.v ->> 'fallos')::int) as fallos, sum((r.v ->> 'quemadas')::int) as quemadas,
--          count(*) as jugadores
--   from public.partida_jugadores pj
--   join public.partidas p on p.id = pj.partida_id and p.demo = 'false'
--   cross join lateral jsonb_array_elements(pj.repasar) as r(v)
--   group by 1, 2 order by fallos desc;
--   revoke all on public.v_fallos_por_zona from anon;
-- =====================================================================================

-- =====================================================================================
-- PRUEBAS MANUALES (datos ficticios). Ejecutar en el SQL Editor una por una:
--
-- 1) Alta → {"estado": "ok", ...}; repetirla → {"estado": "duplicada", ...}
--   select public.registrar_partida('{
--     "schema": "circuitsync.partida", "version": 1, "modo": "agregado",
--     "partida": {"id": "20261111T120000-PRUEBA", "sala": "PRUEBA", "sesion": null, "nivel": 1, "demo": true,
--       "inicio": "2026-11-11T12:00:00Z", "fin": "2026-11-11T12:05:00Z", "fase": "fin", "ganador": "A", "motivo": "prueba",
--       "jugadores": [
--         {"estacion": "A", "despachados": 2, "quemadas": 0, "repasar": [], "podMs": [9000, 12000]},
--         {"estacion": "B", "despachados": 1, "quemadas": 1,
--          "repasar": [{"zona": "radar", "circuito": "led", "fallos": 2, "quemadas": 1}], "podMs": [15000]}]}
--   }'::jsonb);
--
-- 2) Modo completo con un intento → ok
--   select public.registrar_partida('{
--     "schema": "circuitsync.partida", "version": 1, "modo": "completo",
--     "partida": {"id": "20261111T120100-PRUEBA", "sala": "PRUEBA", "nivel": "mixto", "demo": false,
--       "inicio": "2026-11-11T12:01:00Z", "fin": "2026-11-11T12:06:00Z", "fase": "fin", "ganador": null, "motivo": "tiempo",
--       "jugadores": [{"estacion": "A", "alias": "Alfa", "despachados": 0, "quemadas": 1, "repasar": [], "podMs": []}]},
--     "intentos": [{"jugador": "A", "intento": "1", "zona": "0", "piezas": "r=220;led", "resultado": "fallo",
--       "tiempo_ms": 1500, "quemada": "si", "pod": 1, "tiempo_pod_ms": "", "nivel": 1, "zona_nombre": "radar"}]
--   }'::jsonb);
--
-- 3) Deben FALLAR (error, no se guarda nada):
--   select public.registrar_partida('{"schema": "otro", "version": 1}'::jsonb);                 -- schema
--   -- la consulta 2) con "pieza_correcta": "R330" dentro del intento                           -- clave prohibida
--   -- la consulta 1) con "alias": "Alfa" en un jugador (modo agregado)                         -- privacidad
--   -- la consulta 2) con "alias": "NombreMuyLargo123"                                          -- alias > 12
--
-- 4) Ver lo guardado (como postgres, en el SQL Editor):
--   select * from public.partidas order by creada_en desc limit 5;
--   select * from public.partida_jugadores where partida_id like '%-PRUEBA';
--   select * from public.intentos where partida_id like '%-PRUEBA';
--
-- 5) Comprobar que la clave publicable NO lee: debe dar "permission denied"
--   set role anon; select * from public.partidas; reset role;
--
-- 6) Limpiar las pruebas:
--   delete from public.partidas where id like '%-PRUEBA';
-- =====================================================================================
