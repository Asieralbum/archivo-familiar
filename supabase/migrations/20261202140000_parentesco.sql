-- Parentesco: filiaciones y uniones.
-- Ejecutar una sola vez, en el SQL Editor, después del SQL de identificación.
-- No guarda hermanos: dos fichas son hermanas si comparten un progenitor.
-- No dibuja el árbol.
--
-- El círculo (alguien antepasado de sí mismo) lo rechaza la aplicación al guardar.
-- La base impide el par repetido, ser progenitor de uno mismo y los años imposibles.

-- ---------------------------------------------------------------------------
-- Filiaciones. Un progenitor y un hijo. Sin tope de progenitores.
-- ---------------------------------------------------------------------------

create table public.filiaciones (
  id uuid primary key default gen_random_uuid(),
  progenitor_id uuid not null references public.personas (id) on delete restrict,
  hijo_id uuid not null references public.personas (id) on delete restrict,
  tipo text not null,
  creada_por uuid not null references public.miembros (id) on delete restrict,
  creado_en timestamptz not null default now(),
  constraint filiaciones_tipo check (tipo in ('registrada', 'adoptiva', 'de_crianza')),
  constraint filiaciones_distintas check (progenitor_id <> hijo_id),
  constraint filiaciones_par_unico unique (progenitor_id, hijo_id)
);

comment on table public.filiaciones is
  'Padre, madre o quien crió, hacia un hijo. Los hermanos no tienen tabla.';
comment on column public.filiaciones.tipo is
  'registrada es el caso normal. También adoptiva o de_crianza.';

create index filiaciones_hijo_idx on public.filiaciones (hijo_id);
create index filiaciones_progenitor_idx on public.filiaciones (progenitor_id);

-- ---------------------------------------------------------------------------
-- Uniones. El par no se duplica aunque se anoten al revés.
-- El año de fin deja la separación escrita, sin borrar la fila.
-- ---------------------------------------------------------------------------

create table public.uniones (
  id uuid primary key default gen_random_uuid(),
  persona_a_id uuid not null references public.personas (id) on delete restrict,
  persona_b_id uuid not null references public.personas (id) on delete restrict,
  tipo text not null,
  anio_inicio integer,
  anio_fin integer,
  lugar text,
  nota text,
  creada_por uuid not null references public.miembros (id) on delete restrict,
  creado_en timestamptz not null default now(),
  constraint uniones_tipo check (tipo in ('matrimonio', 'pareja', 'otro')),
  constraint uniones_distintas check (persona_a_id <> persona_b_id),
  constraint uniones_anios check (
    (anio_inicio is null or anio_inicio between 1800 and 2100)
    and (anio_fin is null or anio_fin between 1800 and 2100)
    and (anio_inicio is null or anio_fin is null or anio_fin >= anio_inicio)
  ),
  constraint uniones_lugar check (
    lugar is null or char_length(btrim(lugar)) between 1 and 200
  ),
  constraint uniones_nota check (
    nota is null or char_length(nota) between 1 and 500
  )
);

comment on table public.uniones is
  'Pareja o matrimonio entre dos fichas. Los hijos se enlazan con cada progenitor, no con esta fila.';
comment on column public.uniones.anio_fin is
  'Vacío mientras sigan juntos. Si se rellena, la unión queda y se lee como terminada.';

create unique index uniones_par_unico
  on public.uniones (least(persona_a_id, persona_b_id), greatest(persona_a_id, persona_b_id));

create index uniones_persona_a_idx on public.uniones (persona_a_id);
create index uniones_persona_b_idx on public.uniones (persona_b_id);

-- ---------------------------------------------------------------------------
-- Quién firma. Con sesión, la firma es la de quien está dentro.
-- Sin sesión (la aplicación con la clave de servicio), se respeta la que llega.
-- ---------------------------------------------------------------------------

create or replace function public.filiaciones_antes_de_escribir()
returns trigger
language plpgsql
as $$
begin
  if auth.uid() is not null then
    new.creada_por := auth.uid();
  end if;
  if tg_op = 'UPDATE' then
    if new.progenitor_id is distinct from old.progenitor_id
      or new.hijo_id is distinct from old.hijo_id
      or new.creada_por is distinct from old.creada_por
      or new.creado_en is distinct from old.creado_en
      or new.id is distinct from old.id
    then
      raise exception 'Ese vínculo no se reescribe. Quítalo y anótalo de nuevo.';
    end if;
  end if;
  return new;
end;
$$;

create trigger filiaciones_firmar
  before insert or update on public.filiaciones
  for each row
  execute function public.filiaciones_antes_de_escribir();

create or replace function public.uniones_antes_de_escribir()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'INSERT' and auth.uid() is not null then
    new.creada_por := auth.uid();
  end if;
  if tg_op = 'UPDATE' then
    if new.persona_a_id is distinct from old.persona_a_id
      or new.persona_b_id is distinct from old.persona_b_id
      or new.creada_por is distinct from old.creada_por
      or new.creado_en is distinct from old.creado_en
      or new.id is distinct from old.id
    then
      raise exception 'Las dos personas de la unión no se cambian. Quítala y anótala de nuevo.';
    end if;
  end if;
  return new;
end;
$$;

create trigger uniones_firmar
  before insert or update on public.uniones
  for each row
  execute function public.uniones_antes_de_escribir();

-- ---------------------------------------------------------------------------
-- Acceso. Quien está invitado ve, anota y puede quitar un vínculo mal puesto.
-- Quitar borra la fila. Una separación de pareja se anota con el año de fin.
-- ---------------------------------------------------------------------------

alter table public.filiaciones enable row level security;
alter table public.uniones enable row level security;

create policy filiaciones_lectura
  on public.filiaciones
  for select
  to authenticated
  using (public.es_miembro());

create policy filiaciones_alta
  on public.filiaciones
  for insert
  to authenticated
  with check (public.es_miembro() and creada_por = auth.uid());

create policy filiaciones_quitar
  on public.filiaciones
  for delete
  to authenticated
  using (public.es_miembro());

create policy uniones_lectura
  on public.uniones
  for select
  to authenticated
  using (public.es_miembro());

create policy uniones_alta
  on public.uniones
  for insert
  to authenticated
  with check (public.es_miembro() and creada_por = auth.uid());

create policy uniones_editar
  on public.uniones
  for update
  to authenticated
  using (public.es_miembro())
  with check (public.es_miembro());

create policy uniones_quitar
  on public.uniones
  for delete
  to authenticated
  using (public.es_miembro());

revoke all on public.filiaciones from anon, authenticated;
revoke all on public.uniones from anon, authenticated;

grant select, insert, delete on public.filiaciones to authenticated;
grant select, insert, update, delete on public.uniones to authenticated;

revoke all on function public.filiaciones_antes_de_escribir() from public;
revoke all on function public.uniones_antes_de_escribir() from public;

grant execute on function public.filiaciones_antes_de_escribir() to authenticated;
grant execute on function public.uniones_antes_de_escribir() to authenticated;
