-- 0048_capacitador_frentes.sql
-- Módulo: Auditorías operativas (reunión 29/12). Depende de 0041.
--
-- REGLA DE NEGOCIO (reunión 29/12, Juan): los técnicos de Seg. e Higiene tienen el rol Capacitador en el sistema y son
--   quienes hacen la auditoría de control operativo.
-- PERMISOS: el Capacitador VE y CARGA las auditorías de frentes de trabajo. Las visitas gerenciales siguen siendo solo de
--   Gerente y Resp. de SyH. Anular (void_field_audit) no cambia. El Supervisor sigue solo viendo las suyas.

drop policy audit_items_select on public.audit_items;
create policy audit_items_select on public.audit_items
  for select to authenticated using (
    public.auth_role()::text in ('gerente', 'responsable_sht', 'supervisor')
    or (public.auth_role()::text = 'capacitador' and formulario = 'frente')
  );

drop policy field_audits_select on public.field_audits;
create policy field_audits_select on public.field_audits
  for select to authenticated using (
    public.audit_visible(supervisor_id) or (public.auth_role()::text = 'capacitador' and formulario = 'frente')
  );

drop policy field_audit_answers_select on public.field_audit_answers;
create policy field_audit_answers_select on public.field_audit_answers
  for select to authenticated using (
    exists (
      select 1 from public.field_audits a
      where a.id = audit_id
        and (public.audit_visible(a.supervisor_id) or (public.auth_role()::text = 'capacitador' and a.formulario = 'frente'))
    )
  );

-- Misma función de 0041; solo cambia quién puede cargar.
create or replace function public.create_field_audit(p jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
  v_form text := p ->> 'formulario';
  v_numero bigint;
  v_fecha date := (p ->> 'fecha')::date;
  v_autor text;
  v_n_items integer;
  v_n_resp integer;
  v_sup text;
  v_cap text;
  v_tec text;
begin
  -- PERMISOS (0048): el Capacitador carga solo las de frentes.
  if not coalesce(public.auth_role()::text in ('gerente', 'responsable_sht')
                  or (public.auth_role()::text = 'capacitador' and v_form = 'frente'), false) then
    raise exception 'No tenés permiso para cargar esta auditoría' using errcode = '42501';
  end if;
  if v_form not in ('frente', 'visita') then
    raise exception 'Formulario inválido';
  end if;
  if v_fecha is null or v_fecha > (now() at time zone 'America/Argentina/Buenos_Aires')::date then
    raise exception 'La fecha no puede ser futura';
  end if;
  if coalesce(btrim(p ->> 'lugar'), '') = '' then
    raise exception 'Indicá el lugar';
  end if;
  if coalesce(btrim(p ->> 'realizado_por'), '') = '' then
    raise exception 'Indicá quién realizó la inspección o visita';
  end if;
  if coalesce(p ->> 'firma_png', '') not like 'data:image/png;base64,%' then
    raise exception 'Falta la firma';
  end if;

  -- Tienen que venir respondidos todos los ítems activos del formulario, y solo esos.
  select count(*) into v_n_items from public.audit_items where formulario = v_form and activo;
  select count(distinct (x ->> 'item_id')) into v_n_resp
    from jsonb_array_elements(coalesce(p -> 'respuestas', '[]'::jsonb)) x
    join public.audit_items i on i.id = (x ->> 'item_id')::uuid and i.formulario = v_form and i.activo
   where x ->> 'respuesta' in ('si', 'no', 'na');
  if v_n_resp <> v_n_items or jsonb_array_length(p -> 'respuestas') <> v_n_items then
    raise exception 'Respondé todos los ítems (% de %)', v_n_resp, v_n_items;
  end if;

  select nombre into v_autor from public.profiles where profiles.id = auth.uid();
  select apellido || ', ' || nombre into v_sup from public.personnel where personnel.id = nullif(p ->> 'supervisor_id', '')::uuid;
  select apellido || ', ' || nombre into v_cap from public.personnel where personnel.id = nullif(p ->> 'capataz_id', '')::uuid;
  select apellido || ', ' || nombre into v_tec from public.personnel where personnel.id = nullif(p ->> 'tecnico_id', '')::uuid;

  update public.audit_counters set ultimo = ultimo + 1 where formulario = v_form returning ultimo into v_numero;

  insert into public.field_audits (
    formulario, numero, fecha, autor_id, autor_nombre, lugar,
    supervisor_id, supervisor_nombre, capataz_id, capataz_nombre, tecnico_id, tecnico_nombre,
    contrato, detalle, observaciones, realizado_por, firma_png
  ) values (
    v_form, v_numero, v_fecha, auth.uid(), v_autor, btrim(p ->> 'lugar'),
    nullif(p ->> 'supervisor_id', '')::uuid, v_sup,
    case when v_form = 'frente' then nullif(p ->> 'capataz_id', '')::uuid end, case when v_form = 'frente' then v_cap end,
    nullif(p ->> 'tecnico_id', '')::uuid, v_tec,
    case when v_form = 'frente' then nullif(btrim(p ->> 'contrato'), '') end,
    case when v_form = 'visita' then nullif(btrim(p ->> 'detalle'), '') end,
    case when v_form = 'visita' then nullif(btrim(p ->> 'observaciones'), '') end,
    btrim(p ->> 'realizado_por'), p ->> 'firma_png'
  ) returning field_audits.id into v_id;

  insert into public.field_audit_answers (audit_id, item_id, respuesta, observacion)
  select v_id, (x ->> 'item_id')::uuid, x ->> 'respuesta', nullif(left(btrim(x ->> 'observacion'), 1000), '')
    from jsonb_array_elements(p -> 'respuestas') x;
  return v_id;
end;
$$;
