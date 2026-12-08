-- 0039_consultas.sql
-- Módulo: F12 · Comunicación, participación y consulta. Depende de 0023 (forbid_delete), 0032 (auth_role) y 0036.
--
-- REGLA DE NEGOCIO: cualquier usuario carga una sugerencia o un reclamo (no hay cargas anónimas). Estados:
--   recibida, en tratamiento y cerrada. La derivación (mejora / no conformidad / RRHH) es solo una etiqueta.
-- PERMISOS (reunión 08/12): los ingresos y quién los cargó los ven SOLO el Gerente y el Resp. de Seg. e Higiene.
--   Quien cargó ve lo suyo: texto, estado y respuesta (no la derivación ni el responsable asignado).
--   El responsable asignado no gana acceso: es un dato del registro.
--   La tabla no tiene grants: todo pasa por las funciones de abajo.

create table public.consultas (
  id                 uuid primary key default gen_random_uuid(),
  tipo               text not null check (tipo in ('sugerencia', 'reclamo')),
  texto              text not null check (char_length(btrim(texto)) between 1 and 2000),
  autor_id           uuid not null references public.profiles (id) on delete restrict,
  estado             text not null default 'recibida' check (estado in ('recibida', 'en_tratamiento', 'cerrada')),
  derivacion         text check (derivacion in ('mejora', 'no_conformidad', 'rrhh')),
  responsable_id     uuid references public.personnel (id) on delete restrict,
  respuesta          text check (char_length(respuesta) <= 2000),
  created_at         timestamptz not null default now(),
  actualizada_at     timestamptz,
  actualizada_por    uuid references public.profiles (id) on delete restrict
);
create index consultas_autor_idx on public.consultas (autor_id);

create trigger consultas_forbid_delete before delete on public.consultas
  for each row execute function public.forbid_delete();

alter table public.consultas enable row level security;
revoke all on public.consultas from anon, authenticated;

create or replace function public.gestiona_consultas()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(public.auth_role()::text in ('gerente', 'responsable_sht'), false) $$;

create or replace function public.create_consulta(p_tipo text, p_texto text)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  if public.auth_role() is null then
    raise exception 'No tenés permiso para cargar una consulta' using errcode = '42501';
  end if;
  insert into public.consultas (tipo, texto, autor_id)
  values (p_tipo, pg_catalog.btrim(p_texto), auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.my_consultas()
returns table (id uuid, tipo text, texto text, estado text, respuesta text, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.tipo, c.texto, c.estado, c.respuesta, c.created_at
  from public.consultas c
  where c.autor_id = auth.uid() and public.auth_role() is not null
  order by c.created_at desc
$$;

create or replace function public.consultas_ingresos()
returns table (id uuid, tipo text, texto text, estado text, respuesta text, created_at timestamptz,
               autor_nombre text, derivacion text, responsable_id uuid, responsable_nombre text)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.tipo, c.texto, c.estado, c.respuesta, c.created_at,
         a.nombre, c.derivacion, c.responsable_id, p.apellido || ', ' || p.nombre
  from public.consultas c
  join public.profiles a on a.id = c.autor_id
  left join public.personnel p on p.id = c.responsable_id
  where public.gestiona_consultas()
  order by c.created_at desc
$$;

create or replace function public.update_consulta(
  p_id uuid, p_estado text, p_derivacion text, p_responsable_id uuid, p_respuesta text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.gestiona_consultas() then
    raise exception 'No tenés permiso para gestionar consultas' using errcode = '42501';
  end if;
  update public.consultas set
    estado = p_estado,
    derivacion = nullif(p_derivacion, ''),
    responsable_id = p_responsable_id,
    respuesta = nullif(pg_catalog.btrim(p_respuesta), ''),
    actualizada_at = pg_catalog.now(),
    actualizada_por = auth.uid()
  where id = p_id;
  if not found then
    raise exception 'La consulta no existe' using errcode = 'P0001', hint = '404';
  end if;
end;
$$;

revoke all on function public.gestiona_consultas(), public.create_consulta(text, text), public.my_consultas(),
  public.consultas_ingresos(), public.update_consulta(uuid, text, text, uuid, text) from public, anon;
grant execute on function public.gestiona_consultas(), public.create_consulta(text, text), public.my_consultas(),
  public.consultas_ingresos(), public.update_consulta(uuid, text, text, uuid, text) to authenticated;
