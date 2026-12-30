-- 0045_reporte_vista_previa.sql
-- Módulo: M9 · Reporte mensual (reunión 29/12). Depende de 0014, 0019 y 0031.
--
-- Vista previa del mes en pantalla y filtro por DNI (reclamos tipo ART). No genera ni guarda archivos.
-- REGLA DE NEGOCIO: mismo criterio que el reporte descargable (M9): las anuladas se listan marcadas como tales, sin
--   participantes. Con DNI, solo las capacitaciones no anuladas en las que figura esa persona.
-- PERMISOS: Gerente y Capacitador, y ven lo mismo que sale en el archivo (todo el mes).

create or replace function public.monthly_report_preview(p_anio integer, p_mes integer, p_dni text default null)
returns table (numero_registro bigint, fecha_dictado date, curso text, capacitador text, anulada boolean,
               persona text, dni text, puesto text, resultado text)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  v_desde date;
begin
  if coalesce(public.auth_role()::text, '') not in ('gerente', 'capacitador') then
    raise exception 'No tenés permiso para ver los reportes' using errcode = '42501';
  end if;
  if p_anio is null or p_anio not between 2020 and 2100 or p_mes is null or p_mes not between 1 and 12 then
    raise exception 'Año o mes inválido' using errcode = 'P0001';
  end if;
  if p_dni is not null and p_dni !~ '^\d{7,8}$' then
    raise exception 'El DNI tiene que tener 7 u 8 dígitos' using errcode = 'P0001';
  end if;
  v_desde := pg_catalog.make_date(p_anio, p_mes, 1);

  return query
  select t.numero_registro::bigint, t.fecha_dictado, tt.nombre, pr.nombre, t.estado = 'anulada',
         pe.apellido || ', ' || pe.nombre, pe.dni, pos.nombre, ta.resultado::text
  from public.trainings t
  join public.training_topics tt on tt.id = t.topic_id
  left join public.profiles pr on pr.id = t.capacitador_id
  left join public.training_attendees ta on ta.training_id = t.id and t.estado = 'activa'
  left join public.personnel pe on pe.id = ta.person_id
  left join public.positions pos on pos.id = ta.puesto_id_snapshot
  where t.fecha_dictado >= v_desde and t.fecha_dictado < (v_desde + interval '1 month')::date
    and (p_dni is null or pe.dni = p_dni)
  order by t.fecha_dictado, t.numero_registro, pe.apellido, pe.nombre;
end;
$$;
revoke all on function public.monthly_report_preview(integer, integer, text) from public, anon;
grant execute on function public.monthly_report_preview(integer, integer, text) to authenticated;
