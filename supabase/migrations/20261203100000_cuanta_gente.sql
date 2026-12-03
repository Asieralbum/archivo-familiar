-- Cuánta gente sale en cada foto.
-- Ejecutar una sola vez, en el SQL Editor, después de los SQL anteriores.
-- No se enseña en el álbum. Sirve para saber si falta alguien por nombrar.
-- El archivo original no se reescribe.

alter table public.fotos
  add column if not exists cuanta_gente integer;

alter table public.fotos
  drop constraint if exists fotos_cuanta_gente;

alter table public.fotos
  add constraint fotos_cuanta_gente
  check (cuanta_gente is null or cuanta_gente between 1 and 99);

comment on column public.fotos.cuanta_gente is
  'Cuánta gente sale. Vacío si no se sabe. No se enseña en el álbum.';
