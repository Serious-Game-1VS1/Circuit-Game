-- =====================================================================================
-- NO EJECUTADO: lo revisa Mauro, dueño del proyecto de Supabase.
-- Nadie ha corrido este archivo contra la base real. Es una PROPUESTA para revisar y ejecutar a mano
-- (Supabase → SQL Editor). El árbitro NO lo necesita para seguir funcionando: sin esta migración y sin
-- DOCENTE_API_V2=1 todo sigue exactamente como hoy.
-- =====================================================================================
-- CircuitSync · migración v2 de los datos docentes
--
-- Qué añade (datos que el árbitro ya calcula y la base aún no guarda):
--   * partida_jugadores.enojados  smallint not null default 0
--       cuántos pods perdió el jugador porque se agotó la cuenta atrás del pod («se fue enojado»).
--       OJO: esos pods SÍ cuentan en `despachados` y en `pod_ms`; pods buenos = despachados - enojados.
--   * partida_jugadores.repasar   jsonb (null en las filas anteriores)
--       «Qué repasar» del podio: [{ "zona": "radar", "circuito": "led", "fallos": 2, "quemadas": 1, "pods": [1, 4] }, ...]
--       El árbitro YA manda esta clave hoy (la función actual la ignora).
--
-- Compatibilidad: el payload actual ({ p: { partida, jugadores, intentos } }) se sigue aceptando tal cual;
-- las claves nuevas se leen con coalesce (si no vienen: enojados = 0, repasar = null).
--
-- Por qué NO se reescribe el cuerpo de registrar_partida: su texto real solo vive en Supabase y no está en este
-- repositorio. Copiarlo «de memoria» arriesga romper casts o columnas. Por eso la función actual se conserva
-- intacta con otro nombre (registrar_partida_v1) y la nueva registrar_partida(p jsonb) la llama y después
-- completa las dos columnas nuevas, todo en la misma transacción. Misma URL, mismo nombre, mismo argumento.
--
-- Antes de ejecutar, comprobar (solo lectura):
--   select pg_get_functiondef('public.registrar_partida(jsonb)'::regprocedure);   -- firma (p jsonb), devuelve void, security definer
--   select proacl from pg_proc where oid = 'public.registrar_partida(jsonb)'::regprocedure;  -- quién puede ejecutarla hoy
--   select column_name, data_type from information_schema.columns where table_name = 'partida_jugadores';
--   \d+ v_fallos  (o pg_get_viewdef) — las vistas v_fallos* dependen de `intentos`, que aquí NO se toca.
-- Orden: 1) ejecutar este archivo; 2) probar con el bloque «Prueba» del final; 3) solo entonces poner
-- DOCENTE_API_V2=1 en /etc/circuitsync/arbitro.env y reiniciar el árbitro (ver propuestas/DESPLIEGUE-V18.md).
-- =====================================================================================

begin;

-- ---------- 1. Columnas nuevas (idempotente) ----------
alter table public.partida_jugadores add column if not exists enojados smallint not null default 0;
alter table public.partida_jugadores add column if not exists repasar  jsonb;

-- ---------- 2. La función actual pasa a llamarse registrar_partida_v1 (una sola vez) ----------
do $$
begin
  if to_regprocedure('public.registrar_partida_v1(jsonb)') is null then
    alter function public.registrar_partida(jsonb) rename to registrar_partida_v1;
  end if;
end $$;

-- ---------- 3. Nueva registrar_partida: misma firma, llama a la v1 y completa las columnas nuevas ----------
create or replace function public.registrar_partida(p jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id text := p -> 'partida' ->> 'id';
begin
  -- Reenvío de una partida ya registrada: no se toca nada (igual que hoy; una partida guardada no se puede reescribir).
  if exists (select 1 from public.partidas where id = v_id) then
    return;
  end if;

  perform public.registrar_partida_v1(p);   -- inserta partidas, partida_jugadores e intentos como hasta ahora

  update public.partida_jugadores pj
     set enojados = coalesce((j ->> 'enojados')::smallint, 0),
         repasar  = case when jsonb_typeof(j -> 'repasar') = 'array' then j -> 'repasar' else null end
    from jsonb_array_elements(coalesce(p -> 'jugadores', '[]'::jsonb)) as j
   where pj.partida_id = v_id
     and pj.estacion   = j ->> 'estacion';
end $$;

-- Permisos: los mismos roles que hoy llaman a la función (el árbitro usa la clave publicable = rol anon).
-- La v1 queda solo para la función nueva (que corre como su dueño).
revoke all on function public.registrar_partida(jsonb) from public;
grant execute on function public.registrar_partida(jsonb) to anon;
revoke all on function public.registrar_partida_v1(jsonb) from public, anon, authenticated;

commit;

notify pgrst, 'reload schema';   -- que PostgREST vea la función nueva (si no, la RPC puede responder 404 un momento)

-- ---------- Prueba (a mano, con datos claramente ficticios; se borra al final) ----------
-- select public.registrar_partida('{
--   "partida":   { "id": "prueba-migracion-v2", "sala": "PRUEBA", "sesion_codigo": null, "nivel": "mixto", "demo": true,
--                  "inicio": "2026-11-14T15:00:00Z", "fin": "2026-11-14T15:05:00Z", "fase": "fin", "ganador": "A", "motivo": "tiempo" },
--   "jugadores": [ { "estacion": "A", "alias": "prueba-a", "alumno_id": null, "despachados": 3, "quemadas": 0, "pod_ms": [1000, 2000, 3000], "abandono": false,
--                    "enojados": 1, "repasar": [ { "zona": "radar", "circuito": "led", "fallos": 1, "quemadas": 0, "pods": [1] } ] },
--                  { "estacion": "B", "alias": "prueba-b", "alumno_id": null, "despachados": 1, "quemadas": 0, "pod_ms": [4000], "abandono": false } ],
--   "intentos":  []
-- }'::jsonb);
-- select estacion, despachados, enojados, repasar from public.partida_jugadores where partida_id = 'prueba-migracion-v2';
--   -- esperado: A → enojados 1 y repasar con 1 elemento; B (payload «viejo», sin claves nuevas) → enojados 0 y repasar null
-- delete from public.partidas where id = 'prueba-migracion-v2';   -- si partida_jugadores no borra en cascada, bórrala antes

-- ---------- Alternativa (si Mauro prefiere editar su función en vez de envolverla) ----------
-- En el insert de partida_jugadores de la función real, añadir las dos columnas y sus valores:
--     ..., enojados, repasar)
--     ..., coalesce((j ->> 'enojados')::smallint, 0),
--          case when jsonb_typeof(j -> 'repasar') = 'array' then j -> 'repasar' end
-- (donde `j` es el elemento de p -> 'jugadores' que ya recorre). En ese caso saltar los pasos 2 y 3.

-- ---------- Revertir ----------
-- begin;
--   drop function public.registrar_partida(jsonb);
--   alter function public.registrar_partida_v1(jsonb) rename to registrar_partida;
--   grant execute on function public.registrar_partida(jsonb) to anon;
-- commit;
-- notify pgrst, 'reload schema';
-- Las columnas pueden quedarse (no molestan). Para quitarlas:
--   alter table public.partida_jugadores drop column if exists enojados, drop column if exists repasar;
-- y quitar DOCENTE_API_V2 de arbitro.env (con la función v1 la clave `enojados` se ignora igual).
