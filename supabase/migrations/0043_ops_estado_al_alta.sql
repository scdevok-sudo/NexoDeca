-- 0043_ops_estado_al_alta.sql
-- Módulo: F8 · OPS. Depende de 0033 y 0037 (create_op parte de la versión de 0037).
-- REGLA DE NEGOCIO (planteo de Juan): al cargar una OPS se define si queda abierta o cerrada. Responsable y plazo de
--   seguimiento solo existen si queda abierta. Sin "estado" en el pedido se asume abierta.
-- La misma regla al revés: al reabrir una OPS cerrada (set_op_status) se le puede asignar responsable y plazo.
--   Entre abierta y en seguimiento, o al cerrar, esos datos no se tocan.
-- Aplicar ANTES de publicar el frontend: la create_op anterior ignora el estado y la guardaría abierta.

create or replace function public.create_op(p jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
  v_numero bigint;
  v_autor text;
  v_observado text;
  v_supervisor text;
  v_responsable text;
  v_conductas uuid[];
  v_fecha date := (p ->> 'fecha')::date;
  v_estado text := coalesce(p ->> 'estado', 'abierta');
  v_cerrada boolean;
begin
  if not public.puede_cargar_ops() then
    raise exception 'No tenés permiso para cargar una OPS' using errcode = '42501';
  end if;
  if v_fecha is null or v_fecha > (now() at time zone 'America/Argentina/Buenos_Aires')::date then
    raise exception 'La fecha no puede ser futura';
  end if;

  if v_estado not in ('abierta', 'cerrada') then
    raise exception 'Indicá si la OPS queda abierta o cerrada';
  end if;
  v_cerrada := v_estado = 'cerrada';

  select array_agg(distinct b.id) into v_conductas
  from jsonb_array_elements_text(coalesce(p -> 'conductas', '[]'::jsonb)) x
  join public.op_behaviors b on b.id = x::uuid and b.activo;
  if v_conductas is null then
    raise exception 'Marcá al menos una conducta observada';
  end if;

  select nombre into v_autor from public.profiles where profiles.id = auth.uid();
  select apellido || ', ' || nombre into v_observado
    from public.personnel where personnel.id = (p ->> 'observado_id')::uuid and activo;
  if v_observado is null then
    raise exception 'Elegí la persona observada';
  end if;
  select apellido || ', ' || nombre into v_supervisor
    from public.personnel where personnel.id = nullif(p ->> 'supervisor_id', '')::uuid;
  if not v_cerrada then
    select apellido || ', ' || nombre into v_responsable
      from public.personnel where personnel.id = nullif(p ->> 'responsable_id', '')::uuid;
  end if;

  -- El WHERE es obligatorio: Supabase rechaza un UPDATE sin él en las llamadas por API (pg-safeupdate).
  update public.ops_counter set ultimo = ultimo + 1 where id returning ultimo into v_numero;

  insert into public.ops (
    numero, fecha, tipo, autor_id, autor_nombre, observado_id, observado_nombre,
    supervisor_id, supervisor_nombre, responsable_id, responsable_nombre,
    obra, tarea, observacion, accion_inmediata, accion_correctiva, medida_preventiva, plazo, estado
  ) values (
    v_numero, v_fecha, p ->> 'tipo', auth.uid(), v_autor, (p ->> 'observado_id')::uuid, v_observado,
    nullif(p ->> 'supervisor_id', '')::uuid, v_supervisor, case when not v_cerrada then nullif(p ->> 'responsable_id', '')::uuid end, v_responsable,
    btrim(p ->> 'obra'), btrim(p ->> 'tarea'), btrim(p ->> 'observacion'),
    nullif(btrim(p ->> 'accion_inmediata'), ''), nullif(btrim(p ->> 'accion_correctiva'), ''),
    nullif(btrim(p ->> 'medida_preventiva'), ''), case when not v_cerrada then nullif(p ->> 'plazo', '')::date end, v_estado
  ) returning ops.id into v_id;

  insert into public.op_selected_behaviors (op_id, behavior_id) select v_id, unnest(v_conductas);
  return v_id;
end;
$$;

-- Cambia la firma: hay que borrar la anterior para que no queden dos versiones con el mismo nombre.
drop function public.set_op_status(uuid, text);

create function public.set_op_status(p_id uuid, p_estado text, p_responsable uuid default null, p_plazo date default null)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v_op public.ops%rowtype;
  v_responsable text;
begin
  select * into v_op from public.ops
   where id = p_id and anulada_at is null and public.op_visible(autor_id)
   for update;
  if not found then
    raise exception 'No se puede cambiar el estado de esta OPS';
  end if;

  if v_op.estado <> 'cerrada' or p_estado = 'cerrada' then
    update public.ops set estado = p_estado where id = p_id;
    return;
  end if;

  if p_plazo < v_op.fecha then
    raise exception 'El plazo no puede ser anterior a la fecha';
  end if;
  if p_responsable is not null then
    select apellido || ', ' || nombre into v_responsable from public.personnel where personnel.id = p_responsable;
    if v_responsable is null then
      raise exception 'El responsable elegido no existe';
    end if;
  end if;
  update public.ops
     set estado = p_estado, responsable_id = p_responsable, responsable_nombre = v_responsable, plazo = p_plazo
   where id = p_id;
end;
$$;
revoke all on function public.set_op_status(uuid, text, uuid, date) from public, anon;
grant execute on function public.set_op_status(uuid, text, uuid, date) to authenticated;
