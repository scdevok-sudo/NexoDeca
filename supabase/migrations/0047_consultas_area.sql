-- 0047_consultas_area.sql
-- Módulo: F12 · Consultas (reunión 29/12). Depende de 0039.
--
-- REGLA DE NEGOCIO: cada consulta va dirigida a un Área (las mismas siete de Personal, 0046). Sirve para filtrar el
--   listado; NO cambia quién la ve.
-- PERMISOS: sin cambios respecto de 0039. TODO(consultar a Santi): ¿cada área tiene que ver solo las suyas?
-- Las consultas anteriores quedan en "General".

alter table public.consultas
  add column area text not null default 'General',
  add constraint consultas_area_valida check (area in
    ('Dirección', 'Operaciones', 'Seguridad', 'Administración', 'Recursos Humanos', 'Calidad', 'General'));

-- Cambian las firmas: se borran las anteriores. El default de p_area deja andar al frontend viejo hasta que se publique.
drop function public.create_consulta(text, text);
create function public.create_consulta(p_tipo text, p_texto text, p_area text default 'General')
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  if public.auth_role() is null then
    raise exception 'No tenés permiso para cargar una consulta' using errcode = '42501';
  end if;
  insert into public.consultas (tipo, texto, area, autor_id)
  values (p_tipo, pg_catalog.btrim(p_texto), p_area, auth.uid())
  returning id into v_id;
  return v_id;
end;
$$;

drop function public.my_consultas();
create function public.my_consultas()
returns table (id uuid, tipo text, area text, texto text, estado text, respuesta text, created_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.tipo, c.area, c.texto, c.estado, c.respuesta, c.created_at
  from public.consultas c
  where c.autor_id = auth.uid() and public.auth_role() is not null
  order by c.created_at desc
$$;

drop function public.consultas_ingresos();
create function public.consultas_ingresos()
returns table (id uuid, tipo text, area text, texto text, estado text, respuesta text, created_at timestamptz,
               autor_nombre text, derivacion text, responsable_id uuid, responsable_nombre text)
language sql stable security definer set search_path = ''
as $$
  select c.id, c.tipo, c.area, c.texto, c.estado, c.respuesta, c.created_at,
         a.nombre, c.derivacion, c.responsable_id, p.apellido || ', ' || p.nombre
  from public.consultas c
  join public.profiles a on a.id = c.autor_id
  left join public.personnel p on p.id = c.responsable_id
  where public.gestiona_consultas()
  order by c.created_at desc
$$;

revoke all on function public.create_consulta(text, text, text), public.my_consultas(), public.consultas_ingresos()
  from public, anon;
grant execute on function public.create_consulta(text, text, text), public.my_consultas(), public.consultas_ingresos()
  to authenticated;
