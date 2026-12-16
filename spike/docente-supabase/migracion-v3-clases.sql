-- =====================================================================================
-- NO EJECUTADO: propuesta para revisar y correr a mano (Supabase → SQL Editor → Run).
-- Nadie ha corrido este archivo contra la base real. Es IDEMPOTENTE: se puede volver a ejecutar.
-- =====================================================================================
-- CircuitSync · migración v3: alumnos de la clase + RPC info_clase
--
-- Qué hace:
--   1. Endurece la tabla alumnos_clase, que YA EXISTE (sesion_codigo, alumno_id, nombre):
--      clave única (sesion_codigo, alumno_id), FK con on delete cascade, columnas not null.
--   2. RLS: solo el docente (rol authenticated) lee y escribe la tabla; anon (el juego) no la ve.
--   3. public.info_clase(p_codigo): la única puerta del juego. Devuelve si la clase existe, si está
--      abierta y, solo si está abierta, la lista de alumnos con NOMBRE CORTO («Ana P.»), nunca el completo.
--   4. (Opcional, comentado) columna sesiones.valores_visibles.
--   5. Nota sobre límite de intentos (no va en SQL).
--   6. Prueba y verificación (comentadas) al final.
--
-- No toca registrar_partida (su SQL real no está en el repo) ni las tablas partidas / partida_jugadores / intentos.
-- Supuestos sobre el esquema real: sesiones(codigo text PK o unique, estado text 'abierta'|'cerrada');
-- alumnos_clase vacía, con una FK de sesion_codigo → sesiones(codigo).
-- =====================================================================================

begin;

-- ---------- 1. alumnos_clase: claves y not null (sin romper filas existentes) ----------
do $$
declare
  v_fk   text;
  v_tipo "char";
begin
  -- 1a. Clave única (sesion_codigo, alumno_id), solo si no hay ya una (PK o unique) sobre esas dos columnas.
  if not exists (
    select 1
      from pg_constraint c
     where c.conrelid = 'public.alumnos_clase'::regclass
       and c.contype in ('u', 'p')
       and (select array_agg(a.attname::text order by a.attname)
              from pg_attribute a
             where a.attrelid = c.conrelid and a.attnum = any (c.conkey))
           = array['alumno_id', 'sesion_codigo']
  ) then
    if exists (select 1 from public.alumnos_clase
                group by sesion_codigo, alumno_id having count(*) > 1) then
      raise notice 'alumnos_clase tiene duplicados (sesion_codigo, alumno_id): NO se añade la clave única. Límpialos y vuelve a correr.';
    else
      alter table public.alumnos_clase
        add constraint alumnos_clase_sesion_alumno_key unique (sesion_codigo, alumno_id);
    end if;
  end if;

  -- 1b. FK hacia sesiones con on delete cascade: si existe sin cascade, se recrea con el mismo nombre.
  --     (Borrar una sesión borra su lista de alumnos; las partidas no se tocan.)
  select c.conname, c.confdeltype into v_fk, v_tipo
    from pg_constraint c
   where c.conrelid = 'public.alumnos_clase'::regclass
     and c.contype = 'f'
     and c.confrelid = 'public.sesiones'::regclass
   limit 1;

  if v_fk is null then
    alter table public.alumnos_clase
      add constraint alumnos_clase_sesion_codigo_fkey
      foreign key (sesion_codigo) references public.sesiones (codigo) on delete cascade;
  elsif v_tipo <> 'c' then
    execute format('alter table public.alumnos_clase drop constraint %I', v_fk);
    execute format('alter table public.alumnos_clase add constraint %I foreign key (sesion_codigo) '
                   'references public.sesiones (codigo) on delete cascade', v_fk);
  end if;

  -- 1c. not null en las tres columnas, solo si ninguna fila lo incumple (la tabla está vacía).
  --     sesion_codigo también: con null la clave única dejaría pasar duplicados.
  if exists (select 1 from public.alumnos_clase
              where sesion_codigo is null or alumno_id is null or nombre is null) then
    raise notice 'alumnos_clase tiene filas con nulos: NO se aplica not null. Límpialas y vuelve a correr.';
  else
    alter table public.alumnos_clase
      alter column sesion_codigo set not null,
      alter column alumno_id     set not null,
      alter column nombre        set not null;
  end if;
end $$;

-- ---------- 2. RLS: solo el docente (authenticated); anon no lee nombres completos ----------
-- LIMITACIÓN: el panel entra con email/contraseña (signInWithPassword) y no hay columna de dueño en sesiones
-- ni rol docente en el JWT. Por eso «docente» = cualquier usuario authenticated, y todos los docentes ven
-- todas las clases. Mientras sea así, DESACTIVA el registro abierto (Authentication → Sign In / Providers →
-- «Allow new users to sign up» = off) o cualquiera podría crearse una cuenta y leer nombres.
-- Mejora (coherente con esquema.sql): marcar a los docentes con app_metadata.rol = 'docente' (solo lo pone el
-- servidor) y cambiar cada «using (true)» / «with check (true)» por:
--     ((auth.jwt() -> 'app_metadata' ->> 'rol') = 'docente')
alter table public.alumnos_clase enable row level security;

revoke all on table public.alumnos_clase from anon, public;
grant select, insert, update, delete on table public.alumnos_clase to authenticated;

drop policy if exists docente_lee_alumnos       on public.alumnos_clase;
drop policy if exists docente_crea_alumnos      on public.alumnos_clase;
drop policy if exists docente_edita_alumnos     on public.alumnos_clase;
drop policy if exists docente_borra_alumnos     on public.alumnos_clase;

create policy docente_lee_alumnos   on public.alumnos_clase for select to authenticated using (true);
create policy docente_crea_alumnos  on public.alumnos_clase for insert to authenticated with check (true);
create policy docente_edita_alumnos on public.alumnos_clase for update to authenticated using (true) with check (true);
create policy docente_borra_alumnos on public.alumnos_clase for delete to authenticated using (true);
-- Sin política para anon: con RLS activo, anon no ve ninguna fila aunque tuviera permisos de tabla.

-- ---------- 3a. nombre_corto: «Ana Pérez Gómez» → «Ana P.» (máx. 12 caracteres) ----------
-- Primer nombre en formato Nombre + inicial de la SEGUNDA palabra. Con dos nombres («Ana María Pérez»)
-- sale «Ana M.»: el servidor no sabe dónde empieza el apellido; el docente puede escribir «Ana Pérez».
-- Si no cabe en 12, se recorta el nombre y se conserva la inicial («Maximiliano Ruiz» → «Maximilia R.»).
create or replace function public.nombre_corto(p_nombre text)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  v_partes text[];
  v_nombre text;
begin
  -- Espacios múltiples, tabuladores y espacio duro (U+00A0) cuentan como un solo separador.
  v_partes := regexp_split_to_array(btrim(regexp_replace(coalesce(p_nombre, ''), '[[:space:] ]+', ' ', 'g')), ' ');
  v_nombre := initcap(lower(v_partes[1]));   -- «ANA» / «ana» → «Ana»; respeta acentos (Á, ñ) con UTF-8
  if v_nombre = '' then
    return '';
  end if;
  if coalesce(array_length(v_partes, 1), 1) = 1 then
    return left(v_nombre, 12);
  end if;
  return left(v_nombre, 9) || ' ' || upper(left(v_partes[2], 1)) || '.';
end $$;

revoke all on function public.nombre_corto(text) from public, anon, authenticated;   -- solo la usa info_clase

-- ---------- 3b. info_clase: lo único que el juego (anon) puede preguntar ----------
-- {"existe":false}                                   código inválido o sin sesión
-- {"existe":true,"abierta":false,"alumnos":[]}       sesión cerrada (no se muestra la lista)
-- {"existe":true,"abierta":true,"alumnos":[{"id":"A01","nombre":"Ana P."}, ...]}   ordenado por id
-- Solo lectura: no registra ni escribe nada.
create or replace function public.info_clase(p_codigo text)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_codigo text := upper(btrim(coalesce(p_codigo, '')));
  v_estado text;
begin
  if v_codigo !~ '^[A-Z0-9_-]{3,12}$' then
    return jsonb_build_object('existe', false);
  end if;

  select s.estado into v_estado from public.sesiones s where s.codigo = v_codigo;
  if not found then
    return jsonb_build_object('existe', false);
  end if;

  if v_estado is distinct from 'abierta' then
    return jsonb_build_object('existe', true, 'abierta', false, 'alumnos', '[]'::jsonb);
  end if;

  return jsonb_build_object(
    'existe',  true,
    'abierta', true,
    'alumnos', coalesce(
      (select jsonb_agg(jsonb_build_object('id', a.alumno_id, 'nombre', public.nombre_corto(a.nombre))
                        order by a.alumno_id)
         from public.alumnos_clase a
        where a.sesion_codigo = v_codigo),
      '[]'::jsonb)
  );
end $$;

revoke all on function public.info_clase(text) from public;
grant execute on function public.info_clase(text) to anon, authenticated;

commit;

notify pgrst, 'reload schema';   -- que PostgREST vea la RPC nueva (si no, puede responder 404 un momento)

-- ---------- 4. (OPCIONAL, no activo) sesiones.valores_visibles ----------
-- Solo hace falta si el panel debe GUARDAR el interruptor «valores visibles»; hoy el panel lo lee con
-- `s.valores_visibles ?? false` y la columna no existe, así que siempre sale false al recargar.
-- alter table public.sesiones add column if not exists valores_visibles boolean not null default false;
-- notify pgrst, 'reload schema';

-- ---------- 5. Límite de intentos (NO va en SQL) ----------
-- Recomendación: usar el rate limit de la capa API de Supabase / un proxy delante si hiciera falta; no se
-- necesita captcha. Un código nuevo de 8 caracteres con el alfabeto sin ambiguos (31 símbolos, ~8,5·10^11
-- combinaciones) hace impráctica la enumeración. Los códigos antiguos de 6 caracteres de Math.random (base 36)
-- son mucho más débiles: conviene cerrar esas sesiones (estado <> 'abierta' ya oculta su lista).

-- ---------- 6. PRUEBA (a mano; datos ficticios; se borra al final) ----------
-- Supone que sesiones acepta (codigo, nivel, estado) como hace el panel al crear una sesión.
-- insert into public.sesiones (codigo, nivel, estado) values ('PRUEBA2', 'mixto', 'abierta');
-- insert into public.alumnos_clase (sesion_codigo, alumno_id, nombre) values
--   ('PRUEBA2', 'A01', 'Ana Pérez Gómez'),
--   ('PRUEBA2', 'A02', '  ÁLVARO   núñez  '),
--   ('PRUEBA2', 'A03', 'Maximiliano Ruiz');
-- select public.info_clase('prueba2');
--   -- esperado: {"existe":true,"abierta":true,"alumnos":[{"id":"A01","nombre":"Ana P."},
--   --            {"id":"A02","nombre":"Álvaro N."},{"id":"A03","nombre":"Maximilia R."}]}
-- select public.info_clase('NOEXISTE');          -- esperado: {"existe":false}
-- select public.info_clase('x');                 -- esperado: {"existe":false} (formato inválido)
-- update public.sesiones set estado = 'cerrada' where codigo = 'PRUEBA2';
-- select public.info_clase('PRUEBA2');           -- esperado: {"existe":true,"abierta":false,"alumnos":[]}
-- Borrar lo de prueba (la cascada borra también sus alumnos):
-- delete from public.sesiones where codigo = 'PRUEBA2';

-- ---------- Verificación (solo lectura) ----------
-- Restricciones de la tabla (debe haber unique, FK con «ON DELETE CASCADE»):
-- select conname, pg_get_constraintdef(oid) from pg_constraint where conrelid = 'public.alumnos_clase'::regclass;
-- Columnas not null:
-- select column_name, is_nullable from information_schema.columns where table_name = 'alumnos_clase';
-- RLS activo y políticas:
-- select relrowsecurity from pg_class where oid = 'public.alumnos_clase'::regclass;   -- true
-- select policyname, cmd, roles from pg_policies where tablename = 'alumnos_clase';
-- anon no ve la tabla pero sí la RPC:
-- set role anon; select * from public.alumnos_clase; reset role;           -- esperado: error de permiso
-- set role anon; select public.info_clase('NOEXISTE'); reset role;         -- esperado: {"existe":false}
-- Permisos de la RPC:
-- select proacl from pg_proc where oid = 'public.info_clase(text)'::regprocedure;

-- ---------- Revertir ----------
-- drop function if exists public.info_clase(text);
-- drop function if exists public.nombre_corto(text);
-- (las restricciones y políticas pueden quedarse; no afectan al juego)
