-- =====================================================================================
-- CircuitSync · catálogo de conceptos y familias (seed) para la base de Supabase del docente.
-- Qué es: carga `conceptos` (8 conceptos de electrónica básica) y `familias` (las 15 familias de
--   circuito del juego, spike/src/engine/familias.json) con su concepto y dificultad.
-- Por qué: `intentos.familia` es FOREIGN KEY a familias(familia); sin este catálogo los intentos fallan.
-- Orden de ejecución: 1) conceptos  2) familias (depende de conceptos). Es idempotente (on conflict do nothing).
-- Quién/dónde: lo ejecuta el dueño del proyecto Supabase, pegándolo en el SQL Editor → Run.
-- Mapa familia → concepto: según CONCEPTO/FRASE de cliente/src/podio.ts. `-- revisar` = asignación dudosa.
-- =====================================================================================

insert into conceptos (id, nombre, tema) values
  ('ley_ohm',          'Resistencia y corriente (Ley de Ohm)', 'Resistencias'),
  ('polaridad_led',    'Polaridad del LED',                    'Semiconductores'),
  ('serie_paralelo',   'Serie y paralelo',                     'Circuitos'),
  ('divisor_tension',  'Divisor y caída de tensión',           'Tensión'),
  ('proteccion_fusible','Protección con fusible',              'Protección'),
  ('continuidad',      'Continuidad y circuito abierto',       'Continuidad'),
  ('diagnostico',      'Diagnóstico midiendo',                 'Medición'),
  ('protoboard',       'Conexión en protoboard',               'Montaje')
on conflict do nothing;

insert into familias (familia, concepto_id, dificultad) values
  ('led',         'ley_ohm',            1),
  ('cabina',      'ley_ohm',            1),
  ('luces',       'serie_paralelo',     2),
  ('interruptor', 'serie_paralelo',     2), -- revisar: podría ser un concepto propio (circuito cerrado/control)
  ('fusible',     'proteccion_fusible', 2),
  ('perilla',     'ley_ohm',            2),
  ('invertido',   'polaridad_led',      1),
  ('abierto',     'continuidad',        1),
  ('cadena',      'continuidad',        1),
  ('combinar',    'serie_paralelo',     1),
  ('divisor',     'divisor_tension',    2),
  ('protegido',   'divisor_tension',    2), -- revisar: "cada componente en serie se come tensión"; podría ser serie_paralelo o protección
  ('fusible3',    'proteccion_fusible', 2),
  ('placa3',      'protoboard',         2), -- revisar: concepto de montaje, no de teoría
  ('diagnostico', 'diagnostico',        2),
  ('compuerta',   'serie_paralelo',     2), -- revisar
  ('reparacion',  'diagnostico',        2), -- revisar
  ('voltaje',     'ley_ohm',            2), -- revisar
  ('placa',       'protoboard',         2)  -- revisar
on conflict do nothing;

-- Verificación (descomentar):
-- select f.familia, c.nombre from familias f join conceptos c on c.id=f.concepto_id order by 1;
