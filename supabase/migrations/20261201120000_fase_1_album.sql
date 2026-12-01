-- Fase 1 del Archivo familiar: miembros, fotos y armario privado.
-- No crea personas, recuadros, identificaciones, parentesco ni álbumes.
-- Ejecutar una vez, en el SQL Editor de Supabase, antes de crear la primera cuenta.
-- El papel de postgres (el del editor) no queda sujeto a RLS, así el alta manual sigue pudiendo hacerse.

-- ---------------------------------------------------------------------------
-- Fechas incompletas: cualquiera de año, mes o día puede faltar.
-- ---------------------------------------------------------------------------

create or replace function public.fecha_parcial_valida(anio integer, mes integer, dia integer)
returns boolean
language plpgsql
immutable
as $$
declare
  dias integer;
begin
  if anio is not null and (anio < 1800 or anio > 2100) then
    return false;
  end if;
  if mes is not null and (mes < 1 or mes > 12) then
    return false;
  end if;
  if dia is not null and (dia < 1 or dia > 31) then
    return false;
  end if;
  if mes is null or dia is null then
    return true;
  end if;
  if mes = 2 then
    if anio is null then
      dias := 29;
    elsif (anio % 4 = 0 and anio % 100 <> 0) or (anio % 400 = 0) then
      dias := 29;
    else
      dias := 28;
    end if;
  elsif mes in (4, 6, 9, 11) then
    dias := 30;
  else
    dias := 31;
  end if;
  return dia <= dias;
end;
$$;

-- ---------------------------------------------------------------------------
-- Cuentas. El id es el de auth.users. persona_id espera a la fase 2.
-- ---------------------------------------------------------------------------

create table public.miembros (
  id uuid primary key references auth.users (id) on delete restrict,
  nombre_visible text not null,
  papel text not null default 'miembro',
  persona_id uuid,
  creado_en timestamptz not null default now(),
  constraint miembros_nombre_visible check (char_length(btrim(nombre_visible)) between 1 and 80),
  constraint miembros_papel check (papel in ('administrador', 'miembro'))
);

comment on column public.miembros.persona_id is
  'Opcional. La clave ajena hacia personas se añade en la fase 2. En esta fase queda vacía.';

create or replace function public.es_miembro()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.miembros
    where id = auth.uid()
  );
$$;

create or replace function public.es_administrador()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.miembros
    where id = auth.uid()
      and papel = 'administrador'
  );
$$;

-- Alta automática al invitar o al crear el usuario en el panel.
-- El primer administrador se marca a mano después, con un update del papel.
create or replace function public.alta_miembro_desde_auth()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.miembros (id, nombre_visible, papel)
  values (
    new.id,
    left(
      coalesce(
        nullif(btrim(new.raw_user_meta_data ->> 'nombre_visible'), ''),
        nullif(btrim(split_part(coalesce(new.email, ''), '@', 1)), ''),
        'Sin nombre'
      ),
      80
    ),
    'miembro'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger alta_miembro_al_crear_usuario
  after insert on auth.users
  for each row
  execute function public.alta_miembro_desde_auth();

alter table public.miembros enable row level security;

create policy miembros_lectura
  on public.miembros
  for select
  to authenticated
  using (public.es_miembro());

-- ---------------------------------------------------------------------------
-- Fotos. El original no se reescribe: la ruta, las medidas y la huella quedan fijas.
-- ---------------------------------------------------------------------------

create table public.fotos (
  id uuid primary key default gen_random_uuid(),
  ruta_original text not null,
  ruta_vista_previa text,
  nombre_archivo text not null,
  tipo text not null,
  tamano_bytes integer not null,
  ancho_px integer not null,
  alto_px integer not null,
  orientacion smallint not null default 0,
  anio_toma integer,
  mes_toma integer,
  dia_toma integer,
  lugar text,
  titulo text,
  descripcion text,
  huella text not null,
  subida_por uuid not null references public.miembros (id) on delete restrict,
  actualizada_por uuid not null references public.miembros (id) on delete restrict,
  creado_en timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint fotos_tipo check (tipo in ('image/jpeg', 'image/png', 'image/webp')),
  constraint fotos_tamano check (tamano_bytes between 1 and 31457280),
  constraint fotos_medidas check (
    ancho_px between 1 and 30000
    and alto_px between 1 and 30000
  ),
  constraint fotos_orientacion check (orientacion in (0, 90, 180, 270)),
  constraint fotos_fecha check (public.fecha_parcial_valida(anio_toma, mes_toma, dia_toma)),
  constraint fotos_huella check (huella ~ '^[0-9a-f]{64}$'),
  constraint fotos_nombre_archivo check (
    char_length(nombre_archivo) between 1 and 255
    and nombre_archivo !~ '[\\/\n\r]'
  ),
  constraint fotos_titulo check (titulo is null or char_length(btrim(titulo)) between 1 and 200),
  constraint fotos_lugar check (lugar is null or char_length(btrim(lugar)) between 1 and 200),
  constraint fotos_descripcion check (descripcion is null or char_length(descripcion) between 1 and 4000),
  constraint fotos_vista_vacia check (ruta_vista_previa is null),
  constraint fotos_ruta_original check (
    ruta_original = subida_por::text || '/' || id::text || '.' ||
      case tipo
        when 'image/jpeg' then 'jpg'
        when 'image/png' then 'png'
        else 'webp'
      end
  )
);

comment on column public.fotos.ancho_px is
  'Ancho de la foto tal como se ve en vertical, no el del archivo si la cámara lo guardó tumbado.';
comment on column public.fotos.alto_px is
  'Alto de la foto tal como se ve en vertical.';
comment on column public.fotos.orientacion is
  'Giro que indicó la cámara: 0, 90, 180 o 270. Es un dato; los bytes no se reescriben.';
comment on column public.fotos.huella is
  'SHA-256 del contenido original. Sirve para avisar de una repetición, no para impedirla.';
comment on column public.fotos.ruta_vista_previa is
  'Vacía en la fase 1. Una copia pequeña, el día que exista, será otro archivo.';

create index fotos_huella_idx on public.fotos (huella);
create index fotos_cronologia_idx on public.fotos (anio_toma, mes_toma, dia_toma, creado_en);
create index fotos_creado_idx on public.fotos (creado_en desc);
create index fotos_subida_por_idx on public.fotos (subida_por);

create or replace function public.fotos_antes_de_escribir()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Hace falta una sesión';
  end if;

  if tg_op = 'INSERT' then
    new.subida_por := auth.uid();
    new.actualizada_por := auth.uid();
    new.ruta_vista_previa := null;
    new.creado_en := now();
    new.actualizado_en := new.creado_en;
    return new;
  end if;

  if new.id is distinct from old.id
     or new.ruta_original is distinct from old.ruta_original
     or new.ruta_vista_previa is distinct from old.ruta_vista_previa
     or new.nombre_archivo is distinct from old.nombre_archivo
     or new.tipo is distinct from old.tipo
     or new.tamano_bytes is distinct from old.tamano_bytes
     or new.ancho_px is distinct from old.ancho_px
     or new.alto_px is distinct from old.alto_px
     or new.orientacion is distinct from old.orientacion
     or new.huella is distinct from old.huella
     or new.subida_por is distinct from old.subida_por
     or new.creado_en is distinct from old.creado_en
  then
    raise exception 'El archivo original no se modifica';
  end if;

  new.actualizada_por := auth.uid();
  new.actualizado_en := now();
  return new;
end;
$$;

create trigger fotos_proteger_original
  before insert or update on public.fotos
  for each row
  execute function public.fotos_antes_de_escribir();

alter table public.fotos enable row level security;

create policy fotos_lectura
  on public.fotos
  for select
  to authenticated
  using (public.es_miembro());

create policy fotos_alta
  on public.fotos
  for insert
  to authenticated
  with check (
    public.es_miembro()
    and subida_por = auth.uid()
    and actualizada_por = auth.uid()
  );

create policy fotos_editar_pie
  on public.fotos
  for update
  to authenticated
  using (public.es_miembro())
  with check (
    public.es_miembro()
    and actualizada_por = auth.uid()
  );

create policy fotos_borrar
  on public.fotos
  for delete
  to authenticated
  using (
    public.es_miembro()
    and (
      subida_por = auth.uid()
      or public.es_administrador()
    )
  );

revoke all on public.miembros from anon, authenticated;
revoke all on public.fotos from anon, authenticated;
grant select on public.miembros to authenticated;
grant select, insert, update, delete on public.fotos to authenticated;

revoke all on function public.fecha_parcial_valida(integer, integer, integer) from public;
revoke all on function public.es_miembro() from public;
revoke all on function public.es_administrador() from public;
revoke all on function public.alta_miembro_desde_auth() from public;
revoke all on function public.fotos_antes_de_escribir() from public;

grant execute on function public.fecha_parcial_valida(integer, integer, integer) to authenticated;
grant execute on function public.es_miembro() to authenticated;
grant execute on function public.es_administrador() to authenticated;
grant execute on function public.fotos_antes_de_escribir() to authenticated;

do $$
begin
  if exists (select 1 from pg_roles where rolname = 'supabase_auth_admin') then
    grant execute on function public.alta_miembro_desde_auth() to supabase_auth_admin;
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- Armario privado. Se añade; no se sobrescribe. Borrar acompaña a la ficha.
-- ---------------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'fotos',
  'fotos',
  false,
  31457280,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

alter table storage.objects enable row level security;

create policy fotos_armario_lectura
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'fotos'
    and public.es_miembro()
  );

create policy fotos_armario_alta
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'fotos'
    and public.es_miembro()
    and (storage.foldername(name))[1] = auth.uid()::text
    and name ~* '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(jpg|png|webp)$'
  );

create policy fotos_armario_borrar
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'fotos'
    and public.es_miembro()
    and (
      (storage.foldername(name))[1] = auth.uid()::text
      or public.es_administrador()
    )
  );
