-- =====================================================================================
-- NO EJECUTADO: propuesta para revisar y correr a mano (Supabase → SQL Editor → Run).
-- Nadie ha corrido este archivo contra la base real. Es IDEMPOTENTE: se puede volver a ejecutar.
-- =====================================================================================
-- CircuitSync · migración v4: partidas de SOLITARIO (contra bot / práctica) al panel docente
--
-- Qué hace:
--   1. partidas.origen ('duelo' | 'solo' | 'practica' | 'bot'); las filas que ya existen quedan 'duelo'.
--   2. public.registrar_partida_solo(p jsonb): la llama el JUEGO (cliente, rol anon) al terminar una partida
--      de solitario cuando el alumno está en una clase del docente. Mismo formato de `p` que cuerpoSupabaseP
--      (spike/src/docente/enviar.ts): { partida, jugadores, intentos }, con un solo jugador (estación A) y
--      además partida.origen y partida.sesion_codigo (obligatorio).
--   3. Permisos y recarga de PostgREST.
--   Al final, comentados: verificación, PRUEBA con la clase PRUEBA2 y cómo revertir.
--
-- No toca registrar_partida (duelos; su SQL real no está en el repo) ni las vistas v_fallos_*.
--
-- Columnas que se SUPONEN (tomadas de panel-docente/src/types/db.ts y de enviar.ts, NO verificadas en la base):
--   partidas          (id text PK, sala, sesion_codigo, nivel '1'|'2'|'3'|'mixto', demo boolean, inicio, fin,
--                      fase 'fin'|'anulada', ganador 'A'|'B'|null, motivo)  — sin otras columnas NOT NULL sin default
--   partida_jugadores (partida_id, estacion, alias, alumno_id, despachados, quemadas, pod_ms int[], abandono)
--                      (+ enojados, repasar solo si ya se corrió migracion-v2.sql; se detecta solo)
--   intentos          (partida_id, estacion, alumno_id, n, pod, nivel_pod, zona, zona_nombre, familia → familias,
--                      pieza_elegida, pieza_correcta, resultado, quemada boolean, t_ms, medidas_previas)
--   sesiones          (codigo, estado 'abierta'|'cerrada'); alumnos_clase (sesion_codigo, alumno_id, nombre)
-- Antes de correrlo, comprobar con el bloque «Verificación» del final.
--
-- LÍMITES Y FALSIFICACIÓN: a diferencia del duelo (lo registra el árbitro, que es autoritativo), el solitario
-- lo manda el navegador del alumno: cualquiera con la clave publicable puede inventar una partida o unos
-- intentos. La función solo limita la FORMA (1 jugador, ≤ 500 intentos, alias ≤ 16, valores de los CHECK)
-- y exige una clase existente y ABIERTA. No impide notas falsas ni el spam mientras la clase esté abierta:
-- para eso, cerrar la clase al terminar y, si hiciera falta, rate limit en la capa API de Supabase.
-- El panel debería mostrar los datos de solitario como «autodeclarados» (origen <> 'duelo').
--
-- OJO VISTAS: v_fallos_sesion / v_fallos_estudiante (su SQL no está en el repo) leen `intentos` y desde ahora
-- también verán los intentos de solitario. Si se quieren separar, hay que filtrarlas por partidas.origen
-- (p. ej. join partidas p on p.id = i.partida_id ... where p.origen = 'duelo'). Este archivo NO las cambia.
-- =====================================================================================

begin;

-- ---------- 1. partidas.origen (idempotente; las filas existentes quedan 'duelo') ----------
alter table public.partidas
  add column if not exists origen text not null default 'duelo'
  constraint partidas_origen_check check (origen in ('duelo', 'solo', 'practica', 'bot'));

-- ---------- 2. registrar_partida_solo ----------
-- Respuestas:
--   {"ok":true,"id":"…","intentos":N,"ignorados":K}   guardada (K = intentos inválidos que se saltaron)
--   {"ok":true,"duplicado":true}                      ya existía una partida con ese id (no se toca)
--   {"ok":false,"error":"<código>"}                   no se escribe nada. Códigos: payload_invalido,
--      id_invalido, sesion_invalida, sesion_inexistente, sesion_cerrada, origen_invalido, jugadores_invalidos,
--      alias_invalido, demasiados_intentos, datos_invalidos (un valor de partida/jugador incumple un tipo o CHECK)
create or replace function public.registrar_partida_solo(p jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_part      jsonb;
  v_j         jsonb;
  v_intentos  jsonb;
  v_i         jsonb;
  v_id        text;
  v_sesion    text;
  v_estado    text;
  v_origen    text;
  v_alias     text;
  v_alumno    text;
  v_ganador   text;
  v_filas     int;
  v_ok        int := 0;
  v_ignorados int := 0;
begin
  -- ----- Validación de forma: nada se escribe hasta pasar todo esto -----
  if p is null or jsonb_typeof(p) <> 'object' or jsonb_typeof(p -> 'partida') is distinct from 'object' then
    return jsonb_build_object('ok', false, 'error', 'payload_invalido');
  end if;
  v_part := p -> 'partida';

  v_id := btrim(coalesce(v_part ->> 'id', ''));
  if char_length(v_id) not between 1 and 64 then
    return jsonb_build_object('ok', false, 'error', 'id_invalido');
  end if;

  -- sesion_codigo y origen van en partida (como en cuerpoSupabaseP); se aceptan también en la raíz de p.
  v_sesion := upper(btrim(coalesce(v_part ->> 'sesion_codigo', p ->> 'sesion_codigo', '')));
  if v_sesion !~ '^[A-Z0-9_-]{3,12}$' then
    return jsonb_build_object('ok', false, 'error', 'sesion_invalida');
  end if;
  select s.estado into v_estado from public.sesiones s where s.codigo = v_sesion;
  if not found then
    return jsonb_build_object('ok', false, 'error', 'sesion_inexistente');
  end if;
  if v_estado is distinct from 'abierta' then
    return jsonb_build_object('ok', false, 'error', 'sesion_cerrada');
  end if;

  v_origen := coalesce(v_part ->> 'origen', p ->> 'origen', '');
  if v_origen not in ('solo', 'practica', 'bot') then
    return jsonb_build_object('ok', false, 'error', 'origen_invalido');
  end if;

  if jsonb_typeof(p -> 'jugadores') is distinct from 'array' or jsonb_array_length(p -> 'jugadores') <> 1
     or jsonb_typeof(p -> 'jugadores' -> 0) is distinct from 'object' or (p -> 'jugadores' -> 0 ->> 'estacion') is distinct from 'A' then
    return jsonb_build_object('ok', false, 'error', 'jugadores_invalidos');
  end if;
  v_j := p -> 'jugadores' -> 0;

  v_alias := btrim(coalesce(v_j ->> 'alias', ''));
  if char_length(v_alias) not between 1 and 16 then
    return jsonb_build_object('ok', false, 'error', 'alias_invalido');
  end if;

  v_intentos := coalesce(nullif(p -> 'intentos', 'null'::jsonb), '[]'::jsonb);
  if jsonb_typeof(v_intentos) <> 'array' or jsonb_array_length(v_intentos) > 500 then
    return jsonb_build_object('ok', false, 'error', 'demasiados_intentos');
  end if;

  -- alumno_id: solo si es de ESTA clase; si no, se guarda null y se conserva el alias (no falla).
  v_alumno := nullif(btrim(coalesce(v_j ->> 'alumno_id', '')), '');
  if v_alumno is not null and not exists (
       select 1 from public.alumnos_clase a where a.sesion_codigo = v_sesion and a.alumno_id = v_alumno) then
    v_alumno := null;
  end if;

  -- Idempotencia (reenvío desde la cola del juego): si ya existe, no se toca.
  if exists (select 1 from public.partidas where id = v_id) then
    return jsonb_build_object('ok', true, 'duplicado', true);
  end if;

  v_ganador := case when v_part ->> 'ganador' in ('A', 'B') then v_part ->> 'ganador' end;   -- B = el bot

  -- ----- Partida y jugador: si un valor incumple tipo/CHECK, se deshace este bloque y no queda nada -----
  begin
    insert into public.partidas (id, sala, sesion_codigo, nivel, demo, inicio, fin, fase, ganador, motivo, origen)
    values (v_id,
            left(coalesce(nullif(btrim(v_part ->> 'sala'), ''), 'SOLO'), 16),
            v_sesion,
            case when v_part ->> 'nivel' in ('1', '2', '3') then v_part ->> 'nivel' else 'mixto' end,
            false,                                   -- demo siempre false: se ignora lo que mande el cliente
            (v_part ->> 'inicio')::timestamptz,
            (v_part ->> 'fin')::timestamptz,
            case when v_part ->> 'fase' = 'anulada' then 'anulada' else 'fin' end,
            v_ganador,
            left(coalesce(v_part ->> 'motivo', ''), 40),
            v_origen)
    on conflict (id) do nothing;                     -- carrera entre dos reenvíos simultáneos
    get diagnostics v_filas = row_count;
    if v_filas = 0 then
      return jsonb_build_object('ok', true, 'duplicado', true);
    end if;

    insert into public.partida_jugadores (partida_id, estacion, alias, alumno_id, despachados, quemadas, pod_ms, abandono)
    values (v_id, 'A', v_alias, v_alumno,
            coalesce(round((v_j ->> 'despachados')::numeric)::int, 0),
            coalesce(round((v_j ->> 'quemadas')::numeric)::int, 0),
            array(select round(x::numeric)::int
                    from jsonb_array_elements_text(case when jsonb_typeof(v_j -> 'pod_ms') = 'array'
                                                        then v_j -> 'pod_ms' else '[]'::jsonb end) as t(x)),
            coalesce((v_j ->> 'abandono')::boolean, false));

    -- enojados / repasar: solo si ya existen (migracion-v2.sql). SQL dinámico para que la función compile sin ellas.
    if exists (select 1 from information_schema.columns
                where table_schema = 'public' and table_name = 'partida_jugadores' and column_name = 'repasar') then
      execute 'update public.partida_jugadores set enojados = $1, repasar = $2 where partida_id = $3 and estacion = ''A'''
        using coalesce(round((v_j ->> 'enojados')::numeric)::smallint, 0::smallint),
              case when jsonb_typeof(v_j -> 'repasar') = 'array' then v_j -> 'repasar' end,
              v_id;
    end if;
  exception when data_exception or integrity_constraint_violation then
    return jsonb_build_object('ok', false, 'error', 'datos_invalidos');
  end;

  -- ----- Intentos: uno inválido (familia desconocida, tipo o CHECK) se salta; no tumba la partida -----
  for v_i in select e from jsonb_array_elements(v_intentos) as t(e) loop
    if jsonb_typeof(v_i) <> 'object'
       or not exists (select 1 from public.familias f where f.familia = v_i ->> 'familia') then
      v_ignorados := v_ignorados + 1;
      continue;
    end if;
    begin
      insert into public.intentos (partida_id, estacion, alumno_id, n, pod, nivel_pod, zona, zona_nombre, familia,
                                   pieza_elegida, pieza_correcta, resultado, quemada, t_ms, medidas_previas)
      values (v_id, 'A', v_alumno,                   -- estación y alumno: los ya validados, no los del intento
              round((v_i ->> 'n')::numeric)::int,
              round((v_i ->> 'pod')::numeric)::int,
              round((v_i ->> 'nivel_pod')::numeric)::int,
              round((v_i ->> 'zona')::numeric)::int,
              v_i ->> 'zona_nombre',
              v_i ->> 'familia',
              left(coalesce(v_i ->> 'pieza_elegida', ''), 200),
              left(coalesce(v_i ->> 'pieza_correcta', ''), 200),
              v_i ->> 'resultado',
              coalesce(v_i ->> 'quemada', 'false') in ('true', 'si'),
              round((v_i ->> 't_ms')::numeric)::int,
              round(nullif(v_i ->> 'medidas_previas', '')::numeric)::int);
      v_ok := v_ok + 1;
    exception when data_exception or integrity_constraint_violation then
      v_ignorados := v_ignorados + 1;
    end;
  end loop;

  return jsonb_build_object('ok', true, 'id', v_id, 'intentos', v_ok, 'ignorados', v_ignorados);
end $$;

-- ---------- 3. Permisos: el juego (anon) y el panel (authenticated) pueden llamarla ----------
revoke all on function public.registrar_partida_solo(jsonb) from public;
grant execute on function public.registrar_partida_solo(jsonb) to anon, authenticated;

commit;

notify pgrst, 'reload schema';   -- que PostgREST vea la RPC nueva (si no, puede responder 404 un momento)

-- ---------- Verificación (solo lectura; correr ANTES y después) ----------
-- Columnas reales (comparar con los supuestos de la cabecera):
-- select table_name, column_name, data_type, is_nullable, column_default from information_schema.columns
--  where table_schema = 'public' and table_name in ('partidas', 'partida_jugadores', 'intentos') order by 1, ordinal_position;
--   -- ojo: partida_jugadores.pod_ms debe ser integer[] («ARRAY»); partidas.demo boolean; partidas.id con PK/unique.
-- Restricciones (FK con o sin «ON DELETE CASCADE», CHECK de nivel/fase/zona…):
-- select conrelid::regclass, conname, pg_get_constraintdef(oid) from pg_constraint
--  where conrelid in ('public.partidas'::regclass, 'public.partida_jugadores'::regclass, 'public.intentos'::regclass);
-- Después de correrlo:
-- select origen, count(*) from public.partidas group by 1;                                   -- todo 'duelo' al principio
-- select proacl from pg_proc where oid = 'public.registrar_partida_solo(jsonb)'::regprocedure;  -- anon y authenticated
-- set role anon; select public.registrar_partida_solo('{}'::jsonb); reset role;               -- {"ok":false,"error":"payload_invalido"}

-- ---------- PRUEBA (a mano; datos ficticios; se borra al final) ----------
-- Necesita la clase PRUEBA2 ABIERTA con A01 = Ana Pérez Gómez (guía de migracion-v3-clases.sql). Si no existe:
-- insert into public.sesiones (codigo, nivel, estado) values ('PRUEBA2', 'mixto', 'abierta') on conflict do nothing;
-- update public.sesiones set estado = 'abierta' where codigo = 'PRUEBA2';
-- insert into public.alumnos_clase (sesion_codigo, alumno_id, nombre) values ('PRUEBA2', 'A01', 'Ana Pérez Gómez') on conflict do nothing;
--
-- select public.registrar_partida_solo('{
--   "partida":   { "id": "prueba-solo-v4", "sala": "SOLO", "sesion_codigo": "prueba2", "nivel": "1", "mecanica": "compuerta",
--                  "modo": "novato", "demo": true, "origen": "bot",
--                  "inicio": "2026-12-16T15:00:00Z", "fin": "2026-12-16T15:04:00Z", "fase": "fin", "ganador": "A", "motivo": "tiempo" },
--   "jugadores": [ { "estacion": "A", "alias": "Ana P.", "alumno_id": "A01", "despachados": 3, "quemadas": 1,
--                    "pod_ms": [41000, 52000, 60500], "abandono": false,
--                    "repasar": [ { "zona": "radar", "circuito": "compuerta", "fallos": 1, "quemadas": 1, "pods": [2] } ] } ],
--   "intentos":  [
--     { "estacion": "A", "alumno_id": "A01", "n": 1, "pod": 1, "nivel_pod": 1, "zona": 0, "zona_nombre": "radar", "familia": "compuerta",
--       "pieza_elegida": "R220", "pieza_correcta": "", "resultado": "ok", "quemada": false, "t_ms": 41000, "medidas_previas": null },
--     { "estacion": "A", "alumno_id": "A01", "n": 1, "pod": 2, "nivel_pod": 1, "zona": 1, "zona_nombre": "cabina", "familia": "compuerta",
--       "pieza_elegida": "R10", "pieza_correcta": "", "resultado": "fallo", "quemada": true, "t_ms": 30000, "medidas_previas": null },
--     { "estacion": "A", "alumno_id": "A01", "n": 1, "pod": 3, "nivel_pod": 1, "zona": 2, "zona_nombre": "turbina", "familia": "no-existe",
--       "pieza_elegida": "R1k", "pieza_correcta": "", "resultado": "ok", "quemada": false, "t_ms": 20000, "medidas_previas": null } ]
-- }'::jsonb);
--   -- esperado: {"ok":true,"id":"prueba-solo-v4","intentos":2,"ignorados":1}  (si «compuerta» está en familias)
--   -- repetir la misma llamada → {"ok":true,"duplicado":true}
-- select id, sesion_codigo, demo, origen from public.partidas where id = 'prueba-solo-v4';            -- PRUEBA2, false, bot
-- select alias, alumno_id, pod_ms from public.partida_jugadores where partida_id = 'prueba-solo-v4';  -- Ana P., A01
-- select count(*) from public.intentos where partida_id = 'prueba-solo-v4';                         -- 2
-- Casos de error (no escriben nada):
-- select public.registrar_partida_solo('{"partida":{"id":"x1","sesion_codigo":"NOEXISTE","origen":"bot"},"jugadores":[]}'::jsonb);
--   -- {"ok":false,"error":"sesion_inexistente"}
-- select public.registrar_partida_solo('{"partida":{"id":"x1","sesion_codigo":"PRUEBA2","origen":"duelo"},"jugadores":[]}'::jsonb);
--   -- {"ok":false,"error":"origen_invalido"}
-- Borrar lo de prueba: SOLO la partida (hijos primero por si las FK no tienen cascada); la sesión PRUEBA2 se queda.
-- delete from public.intentos          where partida_id = 'prueba-solo-v4';
-- delete from public.partida_jugadores where partida_id = 'prueba-solo-v4';
-- delete from public.partidas          where id = 'prueba-solo-v4';

-- ---------- Revertir ----------
-- begin;
--   drop function if exists public.registrar_partida_solo(jsonb);
--   -- Antes de quitar la columna, borrar las partidas de solitario (si no, pasarían a parecer duelos):
--   -- delete from public.intentos where partida_id in (select id from public.partidas where origen <> 'duelo');
--   -- delete from public.partida_jugadores where partida_id in (select id from public.partidas where origen <> 'duelo');
--   -- delete from public.partidas where origen <> 'duelo';
--   alter table public.partidas drop column if exists origen;
-- commit;
-- notify pgrst, 'reload schema';
