-- 0042_f9_f12_f13_ajustes.sql
-- Cierre de F13 (video), F9 (proceso completo de la OPS en el tablero) y F12 (validaciones). Depende de 0033, 0037 y 0039.
--
-- F13: el material puede ser un video subido a Storage (MP4 o WebM, hasta 50 MB, que es el tope del bucket y del plan).
-- F9 · REGLA DE NEGOCIO (reunión 08/12): "derivada a RRHH por apercibimiento" es un hecho de la OPS que el tablero tiene
--   que poder contar. Se marca una vez, con fecha y quién; no se desmarca (si fue un error se anula la OPS).
-- F9 · PERMISOS: la derivan solo Gerente y Resp. de Seg. e Higiene. Quien ve la OPS ve la marca (sin detalle del RRHH).
-- TODO(consultar a Santi): qué implica exactamente la derivación (¿solo un registro, o también un texto del apercibimiento?).
-- F12: update_consulta valida los valores antes de tocar la fila y que el responsable sea alguien de la nómina activa.

-- F13 ----------------------------------------------------------------
update storage.buckets
   set allowed_mime_types = array_append(allowed_mime_types, 'video/webm')
 where id = 'cursos-material' and not ('video/webm' = any (allowed_mime_types));

-- F9 -----------------------------------------------------------------
alter table public.ops
  add column derivada_rrhh_at  timestamptz,
  add column derivada_rrhh_por uuid references auth.users (id) on delete restrict;

create or replace function public.derive_op_rrhh(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(public.auth_role()::text, '') not in ('gerente', 'responsable_sht') then
    raise exception 'No tenés permiso para derivar una OPS a RRHH' using errcode = '42501';
  end if;
  update public.ops set derivada_rrhh_at = now(), derivada_rrhh_por = auth.uid()
   where id = p_id and anulada_at is null and derivada_rrhh_at is null;
  if not found then
    raise exception 'La OPS no existe, está anulada o ya fue derivada a RRHH' using errcode = 'P0001';
  end if;
end;
$$;
revoke all on function public.derive_op_rrhh(uuid) from public, anon;
grant execute on function public.derive_op_rrhh(uuid) to authenticated;

-- F12 ----------------------------------------------------------------
create or replace function public.update_consulta(
  p_id uuid, p_estado text, p_derivacion text, p_responsable_id uuid, p_respuesta text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.gestiona_consultas() then
    raise exception 'No tenés permiso para gestionar consultas' using errcode = '42501';
  end if;
  if p_estado not in ('recibida', 'en_tratamiento', 'cerrada') then
    raise exception 'Estado inválido' using errcode = 'P0001';
  end if;
  if coalesce(p_derivacion, '') not in ('', 'mejora', 'no_conformidad', 'rrhh') then
    raise exception 'Derivación inválida' using errcode = 'P0001';
  end if;
  if p_responsable_id is not null
     and not exists (select 1 from public.personnel pe where pe.id = p_responsable_id and pe.activo) then
    raise exception 'El responsable tiene que ser una persona activa de la nómina' using errcode = 'P0001';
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
