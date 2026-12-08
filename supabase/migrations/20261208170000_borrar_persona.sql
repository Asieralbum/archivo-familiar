-- Borrar una ficha de persona.
-- Ejecutar una sola vez, en el SQL Editor, después del SQL de parentesco.
-- Quita la persona, sus padres, hijos y parejas, y las marcas que solo eran suyas.
-- No borra fotos. Una marca compartida con otra persona se queda, sin este nombre.

create or replace function public.borrar_persona(p_persona uuid, p_quien uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  marcas uuid[];
begin
  if p_quien is null or not exists (select 1 from public.miembros where id = p_quien) then
    raise exception 'No encontramos a quien borra';
  end if;
  if auth.uid() is not null and auth.uid() is distinct from p_quien then
    raise exception 'No puedes borrar por otra persona';
  end if;

  perform 1 from public.personas where id = p_persona for update;
  if not found then
    raise exception 'No encontramos a esa persona';
  end if;

  select coalesce(array_agg(distinct recuadro_id), '{}')
    into marcas
  from public.identificaciones
  where persona_id = p_persona;

  delete from public.filiaciones
  where progenitor_id = p_persona or hijo_id = p_persona;

  delete from public.uniones
  where persona_a_id = p_persona or persona_b_id = p_persona;

  delete from public.identificaciones
  where persona_id = p_persona;

  delete from public.recuadros as marca
  where marca.id = any(marcas)
    and not exists (
      select 1 from public.identificaciones as opinion
      where opinion.recuadro_id = marca.id
    );

  update public.personas
  set fusionada_en_id = null
  where fusionada_en_id = p_persona;

  delete from public.personas where id = p_persona;
end;
$$;

revoke all on function public.borrar_persona(uuid, uuid) from public;
grant execute on function public.borrar_persona(uuid, uuid) to authenticated, service_role;
