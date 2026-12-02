-- Identificación: personas, marcas y opiniones firmadas.
-- Ejecutar una sola vez, en el SQL Editor, después del SQL de la fase 1.
-- No crea parentesco ni árbol. No modifica los bytes de ninguna foto.
--
-- Una marca de clase «foto» nombra la foto entera.
-- Una marca de clase «punto» guarda un punto: x e y son fracciones (0–1)
-- del ancho y del alto con los que la familia ve la foto, en vertical.
-- Esos son ancho_px y alto_px. El archivo original no se reescribe.

-- ---------------------------------------------------------------------------
-- Personas. El nombre basta para reutilizarla. El resto queda vacío.
-- ---------------------------------------------------------------------------

create table public.personas (
  id uuid primary key default gen_random_uuid(),
  nombre text,
  apellidos text,
  nombre_familiar text,
  sexo text,
  anio_nacimiento integer,
  mes_nacimiento integer,
  dia_nacimiento integer,
  anio_fallecimiento integer,
  mes_fallecimiento integer,
  dia_fallecimiento integer,
  lugar_nacimiento text,
  lugar_fallecimiento text,
  biografia text,
  provisional boolean not null default true,
  fusionada_en_id uuid,
  creada_por uuid not null references public.miembros (id) on delete restrict,
  actualizada_por uuid not null references public.miembros (id) on delete restrict,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint personas_sexo check (
    sexo is null or sexo in ('mujer', 'hombre', 'otro', 'desconocido')
  ),
  constraint personas_nacimiento check (
    public.fecha_parcial_valida(anio_nacimiento, mes_nacimiento, dia_nacimiento)
  ),
  constraint personas_fallecimiento check (
    public.fecha_parcial_valida(anio_fallecimiento, mes_fallecimiento, dia_fallecimiento)
  ),
  constraint personas_nombre check (
    char_length(btrim(coalesce(nombre, ''))) between 1 and 80
    or char_length(btrim(coalesce(apellidos, ''))) between 1 and 80
    or char_length(btrim(coalesce(nombre_familiar, ''))) between 1 and 80
  ),
  constraint personas_biografia check (
    biografia is null or char_length(biografia) between 1 and 8000
  ),
  constraint personas_no_se_fusiona_consigo check (fusionada_en_id is distinct from id)
);

alter table public.personas
  add constraint personas_fusionada_en_id_fkey
  foreign key (fusionada_en_id) references public.personas (id) on delete restrict;

comment on table public.personas is
  'Ficha de quien sale en las fotos. No es una cuenta de acceso.';
comment on column public.personas.provisional is
  'Verdadero cuando la ficha nació desde una foto y todavía solo tiene nombre.';

create index personas_nombre_idx on public.personas (lower(nombre));

-- ---------------------------------------------------------------------------
-- Marcas. El sitio en la foto, todavía sin nombre.
-- ---------------------------------------------------------------------------

create table public.recuadros (
  id uuid primary key default gen_random_uuid(),
  foto_id uuid not null references public.fotos (id) on delete cascade,
  clase text not null,
  x numeric(7, 6) not null,
  y numeric(7, 6) not null,
  ancho numeric(7, 6) not null,
  alto numeric(7, 6) not null,
  etiqueta text,
  origen text not null default 'manual',
  confianza numeric(7, 6),
  estado text not null default 'activo',
  creada_por uuid references public.miembros (id) on delete restrict,
  creado_en timestamptz not null default now(),
  constraint recuadros_clase check (clase in ('foto', 'punto')),
  constraint recuadros_origen check (origen in ('manual', 'detector')),
  constraint recuadros_estado check (estado in ('activo', 'descartado')),
  constraint recuadros_fracciones check (
    x >= 0 and y >= 0 and ancho >= 0 and alto >= 0
    and x <= 1 and y <= 1 and ancho <= 1 and alto <= 1
    and x + ancho <= 1 and y + alto <= 1
  ),
  constraint recuadros_forma check (
    (clase = 'foto' and x = 0 and y = 0 and ancho = 1 and alto = 1)
    or (clase = 'punto' and ancho = 0 and alto = 0)
  ),
  constraint recuadros_etiqueta check (
    etiqueta is null or char_length(btrim(etiqueta)) between 1 and 80
  ),
  constraint recuadros_confianza check (
    confianza is null or (confianza >= 0 and confianza <= 1)
  ),
  constraint recuadros_autor check (
    (origen = 'manual' and creada_por is not null)
    or (origen = 'detector' and confianza is not null)
  )
);

comment on column public.recuadros.x is
  'Fracción horizontal del marco en vertical, de 0 a 1. En un punto, es la coordenada.';
comment on column public.recuadros.y is
  'Fracción vertical del mismo marco. El origen es la esquina superior izquierda.';
comment on column public.recuadros.clase is
  'foto: nombra la imagen entera. punto: una persona concreta, sin recortar el archivo.';

create unique index recuadros_una_foto_entera
  on public.recuadros (foto_id)
  where clase = 'foto' and estado = 'activo';

create index recuadros_foto_idx on public.recuadros (foto_id);

-- ---------------------------------------------------------------------------
-- Opiniones. Cada una queda firmada. No se borra: se descarta.
-- ---------------------------------------------------------------------------

create table public.identificaciones (
  id uuid primary key default gen_random_uuid(),
  recuadro_id uuid not null references public.recuadros (id) on delete cascade,
  persona_id uuid not null references public.personas (id) on delete restrict,
  estado text not null,
  nota text,
  propuesta_por uuid not null references public.miembros (id) on delete restrict,
  resuelta_por uuid references public.miembros (id) on delete restrict,
  resuelta_en timestamptz,
  creado_en timestamptz not null default now(),
  constraint identificaciones_estado check (estado in ('provisional', 'aceptada', 'descartada')),
  constraint identificaciones_nota check (nota is null or char_length(nota) between 1 and 500),
  constraint identificaciones_resolucion check (
    (estado = 'provisional' and resuelta_por is null and resuelta_en is null)
    or (estado <> 'provisional' and resuelta_por is not null and resuelta_en is not null)
  )
);

comment on column public.identificaciones.propuesta_por is
  'Quien afirmó este nombre. No se cambia aunque luego se descarte.';

create unique index identificaciones_una_aceptada
  on public.identificaciones (recuadro_id)
  where estado = 'aceptada';

create index identificaciones_recuadro_idx on public.identificaciones (recuadro_id);
create index identificaciones_persona_idx on public.identificaciones (persona_id);

-- ---------------------------------------------------------------------------
-- La firma es de la sesión. El sitio de un punto no se mueve.
-- ---------------------------------------------------------------------------

create or replace function public.recuadros_antes_de_escribir()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.creada_por := auth.uid();
    end if;
    return new;
  end if;

  if new.foto_id is distinct from old.foto_id
     or new.clase is distinct from old.clase
     or new.x is distinct from old.x
     or new.y is distinct from old.y
     or new.ancho is distinct from old.ancho
     or new.alto is distinct from old.alto
     or new.origen is distinct from old.origen
     or new.creada_por is distinct from old.creada_por
     or new.creado_en is distinct from old.creado_en
  then
    raise exception 'El sitio de la marca no se mueve. Descártala y marca otra vez.';
  end if;

  return new;
end;
$$;

create trigger recuadros_proteger_sitio
  before insert or update on public.recuadros
  for each row
  execute function public.recuadros_antes_de_escribir();

create or replace function public.identificaciones_antes_de_escribir()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.propuesta_por := auth.uid();
    end if;
    return new;
  end if;

  if new.propuesta_por is distinct from old.propuesta_por
     or new.persona_id is distinct from old.persona_id
     or new.recuadro_id is distinct from old.recuadro_id
     or new.creado_en is distinct from old.creado_en
  then
    raise exception 'La identificación ya firmada no se reescribe';
  end if;

  return new;
end;
$$;

create trigger identificaciones_proteger_firma
  before insert or update on public.identificaciones
  for each row
  execute function public.identificaciones_antes_de_escribir();

create or replace function public.personas_antes_de_escribir()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if auth.uid() is not null then
      new.creada_por := auth.uid();
      new.actualizada_por := auth.uid();
    end if;
    return new;
  end if;

  if auth.uid() is not null then
    new.actualizada_por := auth.uid();
  end if;
  new.actualizado_en := now();
  return new;
end;
$$;

create trigger personas_firmar
  before insert or update on public.personas
  for each row
  execute function public.personas_antes_de_escribir();

-- ---------------------------------------------------------------------------
-- Alta de una opinión en una sola transacción, para no dejar dos aceptadas.
-- ---------------------------------------------------------------------------

create or replace function public.anotar_opinion(
  p_recuadro uuid,
  p_persona uuid,
  p_estado text,
  p_quien uuid
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  marca public.recuadros;
  existente uuid;
  estado_existente text;
  nueva uuid;
begin
  if p_quien is null or not exists (select 1 from public.miembros where id = p_quien) then
    raise exception 'No encontramos a quien firma';
  end if;
  if auth.uid() is not null and auth.uid() is distinct from p_quien then
    raise exception 'No puedes firmar por otra persona';
  end if;
  if p_estado not in ('provisional', 'aceptada') then
    raise exception 'Ese estado no vale';
  end if;
  if not exists (
    select 1 from public.personas
    where id = p_persona and fusionada_en_id is null
  ) then
    raise exception 'No encontramos a esa persona';
  end if;

  select * into marca from public.recuadros where id = p_recuadro for update;
  if not found or marca.estado <> 'activo' then
    raise exception 'Esa marca ya no está en la foto';
  end if;

  select id, estado into existente, estado_existente
  from public.identificaciones
  where recuadro_id = p_recuadro
    and persona_id = p_persona
    and estado <> 'descartada'
  limit 1;

  if existente is not null and not (p_estado = 'aceptada' and estado_existente = 'provisional') then
    return existente;
  end if;

  if p_estado = 'aceptada' then
    update public.identificaciones
    set estado = 'descartada',
        resuelta_por = p_quien,
        resuelta_en = now()
    where recuadro_id = p_recuadro
      and estado = 'aceptada'
      and id is distinct from existente;
  end if;

  if existente is not null then
    update public.identificaciones
    set estado = 'aceptada',
        resuelta_por = p_quien,
        resuelta_en = now()
    where id = existente;
    return existente;
  end if;

  insert into public.identificaciones (
    recuadro_id,
    persona_id,
    estado,
    propuesta_por,
    resuelta_por,
    resuelta_en
  ) values (
    p_recuadro,
    p_persona,
    p_estado,
    p_quien,
    case when p_estado = 'aceptada' then p_quien else null end,
    case when p_estado = 'aceptada' then now() else null end
  )
  returning id into nueva;

  return nueva;
end;
$$;

create or replace function public.marcar_en_foto(
  p_foto uuid,
  p_clase text,
  p_x numeric,
  p_y numeric,
  p_persona uuid,
  p_estado text,
  p_quien uuid
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  recuadro uuid;
  x numeric(7, 6);
  y numeric(7, 6);
begin
  if not exists (select 1 from public.fotos where id = p_foto) then
    raise exception 'No encontramos esa foto';
  end if;

  if p_clase = 'foto' then
    select id into recuadro
    from public.recuadros
    where foto_id = p_foto and clase = 'foto' and estado = 'activo'
    limit 1;
    if recuadro is null then
      insert into public.recuadros (foto_id, clase, x, y, ancho, alto, origen, estado, creada_por)
      values (p_foto, 'foto', 0, 0, 1, 1, 'manual', 'activo', p_quien)
      returning id into recuadro;
    end if;
  elsif p_clase = 'punto' then
    if p_x is null or p_y is null or p_x < 0 or p_x > 1 or p_y < 0 or p_y > 1 then
      raise exception 'El punto tiene que caer dentro de la foto';
    end if;
    x := round(p_x, 6);
    y := round(p_y, 6);
    insert into public.recuadros (foto_id, clase, x, y, ancho, alto, origen, estado, creada_por)
    values (p_foto, 'punto', x, y, 0, 0, 'manual', 'activo', p_quien)
    returning id into recuadro;
  else
    raise exception 'Esa marca no vale';
  end if;

  perform public.anotar_opinion(recuadro, p_persona, p_estado, p_quien);
  return recuadro;
end;
$$;

create or replace function public.aceptar_identificacion(
  p_identificacion uuid,
  p_quien uuid
) returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  fila public.identificaciones;
begin
  if p_quien is null or not exists (select 1 from public.miembros where id = p_quien) then
    raise exception 'No encontramos a quien firma';
  end if;
  if auth.uid() is not null and auth.uid() is distinct from p_quien then
    raise exception 'No puedes firmar por otra persona';
  end if;

  select * into fila from public.identificaciones where id = p_identificacion for update;
  if not found then
    raise exception 'No encontramos esa opinión';
  end if;
  if fila.estado = 'descartada' then
    raise exception 'Esa opinión ya está cerrada';
  end if;
  if not exists (
    select 1 from public.recuadros
    where id = fila.recuadro_id and estado = 'activo'
  ) then
    raise exception 'Esa marca ya no está en la foto';
  end if;

  update public.identificaciones
  set estado = 'descartada',
      resuelta_por = p_quien,
      resuelta_en = now()
  where recuadro_id = fila.recuadro_id
    and estado = 'aceptada'
    and id <> fila.id;

  update public.identificaciones
  set estado = 'aceptada',
      resuelta_por = p_quien,
      resuelta_en = now()
  where id = fila.id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Acceso. Quien está invitado ve y propone. Nadie firma por otro.
-- ---------------------------------------------------------------------------

alter table public.personas enable row level security;
alter table public.recuadros enable row level security;
alter table public.identificaciones enable row level security;

create policy personas_lectura
  on public.personas
  for select
  to authenticated
  using (public.es_miembro());

create policy personas_alta
  on public.personas
  for insert
  to authenticated
  with check (public.es_miembro() and creada_por = auth.uid() and actualizada_por = auth.uid());

create policy personas_editar
  on public.personas
  for update
  to authenticated
  using (public.es_miembro())
  with check (public.es_miembro() and actualizada_por = auth.uid());

create policy recuadros_lectura
  on public.recuadros
  for select
  to authenticated
  using (public.es_miembro());

create policy recuadros_alta
  on public.recuadros
  for insert
  to authenticated
  with check (public.es_miembro() and creada_por = auth.uid());

create policy recuadros_estado
  on public.recuadros
  for update
  to authenticated
  using (public.es_miembro())
  with check (public.es_miembro());

create policy identificaciones_lectura
  on public.identificaciones
  for select
  to authenticated
  using (public.es_miembro());

create policy identificaciones_alta
  on public.identificaciones
  for insert
  to authenticated
  with check (public.es_miembro() and propuesta_por = auth.uid());

create policy identificaciones_resolver
  on public.identificaciones
  for update
  to authenticated
  using (public.es_miembro())
  with check (public.es_miembro());

revoke all on public.personas from anon, authenticated;
revoke all on public.recuadros from anon, authenticated;
revoke all on public.identificaciones from anon, authenticated;

grant select, insert, update on public.personas to authenticated;
grant select, insert, update on public.recuadros to authenticated;
grant select, insert, update on public.identificaciones to authenticated;

revoke all on function public.recuadros_antes_de_escribir() from public;
revoke all on function public.identificaciones_antes_de_escribir() from public;
revoke all on function public.personas_antes_de_escribir() from public;
revoke all on function public.anotar_opinion(uuid, uuid, text, uuid) from public;
revoke all on function public.marcar_en_foto(uuid, text, numeric, numeric, uuid, text, uuid) from public;
revoke all on function public.aceptar_identificacion(uuid, uuid) from public;

grant execute on function public.recuadros_antes_de_escribir() to authenticated;
grant execute on function public.identificaciones_antes_de_escribir() to authenticated;
grant execute on function public.personas_antes_de_escribir() to authenticated;
grant execute on function public.anotar_opinion(uuid, uuid, text, uuid) to authenticated, service_role;
grant execute on function public.marcar_en_foto(uuid, text, numeric, numeric, uuid, text, uuid) to authenticated, service_role;
grant execute on function public.aceptar_identificacion(uuid, uuid) to authenticated, service_role;
