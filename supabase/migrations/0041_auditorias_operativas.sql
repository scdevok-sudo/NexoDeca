-- 0041_auditorias_operativas.sql
-- Módulo: Auditorías operativas · Auditoría de frentes de trabajo (R-03 PS-04 Rev 00) y Visitas gerenciales a obra
-- (R-01 PO-05 Rev. 1). Los ítems son los de los formularios reales de Deca (docs/plantillas-deca-reales/).
--
-- REGLA DE NEGOCIO: frente = 7 bloques, 30 ítems, SI CUMPLE / NO CUMPLE / NO APLICA + observación por ítem.
--   visita = 9 puntos, SI / NO / N/A + comentario por punto. Se guarda la respuesta cruda ('si' | 'no' | 'na'): en las
--   visitas "SI" no siempre es bueno (p. ej. "Existen superposición de tareas"), así que no se calcula "cumple".
-- REGLA DE NEGOCIO: el contenido no se edita; se firma al cargarlo (Inspeccionó / Visita realizada por + firma dibujada),
--   y después solo se puede anular con motivo. Nunca se borra. El número es correlativo por formulario y sin huecos.
-- REGLA DE NEGOCIO (reunión 20/11): la visita gerencial la hace Dirección y la auditoría de control operativo la hace
--   el técnico de Seg. e Higiene. El Supervisor es el observado, no el observador, en los dos formularios.
-- PERMISOS: cargan y anulan solo Gerente y Resp. de Seg. e Higiene. Ellos ven todo; el Supervisor solo ve las que se
--   hicieron sobre su frente (supervisor_id = su persona de la nómina) y no carga ninguna. Sin grants de escritura: todo por RPC.
--
-- ⚠ POLARIDAD INVERTIDA — Visitas gerenciales, punto 1 "Existe superposición de tareas": acá un SI es lo MALO (en los
--   otros ocho, SI es lo bueno). Las respuestas se guardan crudas ('si'/'no'/'na') justamente para no interpretarlas.
--   Si algún día se arma un resumen o un conteo de "problemas encontrados", ese ítem se cuenta al revés.

create table public.audit_items (
  id            uuid primary key default gen_random_uuid(),
  formulario    text not null check (formulario in ('frente', 'visita')),
  bloque_orden  integer not null,
  bloque        text,               -- null en las visitas (lista plana)
  codigo        text,               -- '1.1', '3.10'… null en las visitas
  orden         integer not null,
  texto         text not null,
  activo        boolean not null default true,
  unique (formulario, bloque_orden, orden)
);

create table public.audit_counters (
  formulario text primary key check (formulario in ('frente', 'visita')),
  ultimo     bigint not null default 0
);
insert into public.audit_counters (formulario) values ('frente'), ('visita');

create table public.field_audits (
  id               uuid primary key default gen_random_uuid(),
  formulario       text not null check (formulario in ('frente', 'visita')),
  numero           bigint not null,
  fecha            date not null check (fecha >= date '2020-01-01'),
  autor_id         uuid not null references auth.users (id) on delete restrict,
  autor_nombre     text not null,
  lugar            text not null check (char_length(lugar) between 1 and 200),
  supervisor_id    uuid references public.personnel (id) on delete restrict,
  supervisor_nombre text,
  capataz_id       uuid references public.personnel (id) on delete restrict,   -- solo frentes
  capataz_nombre   text,
  tecnico_id       uuid references public.personnel (id) on delete restrict,
  tecnico_nombre   text,
  contrato         text check (char_length(contrato) <= 200),                  -- solo frentes
  detalle          text check (char_length(detalle) <= 2000),                  -- solo visitas: detalle de la actividad
  observaciones    text check (char_length(observaciones) <= 2000),            -- solo visitas
  realizado_por    text not null check (char_length(realizado_por) between 1 and 200), -- Inspeccionó / Visita realizada por
  firma_png        text not null check (firma_png like 'data:image/png;base64,%' and char_length(firma_png) <= 300000),
  anulada_at       timestamptz,
  anulada_motivo   text,
  created_at       timestamptz not null default now(),
  unique (formulario, numero)
);
create index field_audits_fecha_idx on public.field_audits (fecha);
create index field_audits_autor_idx on public.field_audits (autor_id);
create index field_audits_supervisor_idx on public.field_audits (supervisor_id);

create table public.field_audit_answers (
  audit_id    uuid not null references public.field_audits (id) on delete restrict,
  item_id     uuid not null references public.audit_items (id) on delete restrict,
  respuesta   text not null check (respuesta in ('si', 'no', 'na')),
  observacion text check (char_length(observacion) <= 1000),
  primary key (audit_id, item_id)
);

-- ============================================================
-- RLS: solo lectura
-- ============================================================
create or replace function public.audit_visible(p_supervisor uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(public.auth_role()::text in ('gerente', 'responsable_sht')
    or (public.auth_role()::text = 'supervisor' and p_supervisor is not null and p_supervisor = public.mi_persona()), false)
$$;
revoke all on function public.audit_visible(uuid) from public, anon;
grant execute on function public.audit_visible(uuid) to authenticated;

alter table public.audit_items          enable row level security;
alter table public.audit_counters       enable row level security;
alter table public.field_audits         enable row level security;
alter table public.field_audit_answers  enable row level security;
revoke all on public.audit_items, public.audit_counters, public.field_audits, public.field_audit_answers from anon, authenticated;
grant select on public.audit_items, public.field_audits, public.field_audit_answers to authenticated;

create policy audit_items_select on public.audit_items
  for select to authenticated using (public.auth_role()::text in ('gerente', 'responsable_sht', 'supervisor'));
create policy field_audits_select on public.field_audits
  for select to authenticated using (public.audit_visible(supervisor_id));
create policy field_audit_answers_select on public.field_audit_answers
  for select to authenticated using (
    exists (select 1 from public.field_audits a where a.id = audit_id and public.audit_visible(a.supervisor_id))
  );

-- ============================================================
-- RPC
-- ============================================================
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
  if coalesce(public.auth_role()::text, '') not in ('gerente', 'responsable_sht') then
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

create or replace function public.void_field_audit(p_id uuid, p_motivo text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(public.auth_role()::text, '') not in ('gerente', 'responsable_sht') then
    raise exception 'No tenés permiso para anular esta auditoría' using errcode = '42501';
  end if;
  if coalesce(btrim(p_motivo), '') = '' then
    raise exception 'Indicá el motivo de la anulación';
  end if;
  update public.field_audits set anulada_at = now(), anulada_motivo = left(btrim(p_motivo), 500)
   where id = p_id and anulada_at is null;
  if not found then
    raise exception 'La auditoría no existe o ya está anulada';
  end if;
end;
$$;

revoke all on function public.create_field_audit(jsonb), public.void_field_audit(uuid, text) from public, anon;
grant execute on function public.create_field_audit(jsonb), public.void_field_audit(uuid, text) to authenticated;

-- ============================================================
-- Ítems reales (ortografía corregida; el sentido es el del formulario)
-- ============================================================
-- Auditoría de control operativo · R-03 PS-04 Rev 00 (30 ítems)
insert into public.audit_items (formulario, bloque_orden, bloque, codigo, orden, texto) values
  ('frente', 1, 'Documentación principal', '1.1', 1, '¿El permiso de trabajo es acorde a las tareas que se realizan?'),
  ('frente', 1, 'Documentación principal', '1.2', 2, '¿Responsable de ejecución presente en el frente de trabajo?'),
  ('frente', 1, 'Documentación principal', '1.3', 3, '¿Se encuentran todos los campos completos en el PT?'),
  ('frente', 1, 'Documentación principal', '1.4', 4, '¿Se ha realizado el ATS y se ha completado correctamente?'),
  ('frente', 2, 'Procedimiento específico y/o genérico', '2.1', 1, '¿Se realiza el trabajo de acuerdo a lo descripto en el procedimiento?'),
  ('frente', 2, 'Procedimiento específico y/o genérico', '2.2', 2, '¿Se difundió el mismo y cuenta con registro de capacitación?'),
  ('frente', 3, 'Condiciones generales de trabajo', '3.1', 1, 'Uso de EPP básicos y específicos'),
  ('frente', 3, 'Condiciones generales de trabajo', '3.2', 2, '¿Correcto posicionamiento de trabajo?'),
  ('frente', 3, 'Condiciones generales de trabajo', '3.3', 3, '¿Andamios y/o pasarelas de acceso habilitadas?'),
  ('frente', 3, 'Condiciones generales de trabajo', '3.4', 4, '¿Matafuego de prevención de incendio en el lugar?'),
  ('frente', 3, 'Condiciones generales de trabajo', '3.5', 5, '¿El tendido eléctrico es adecuado?'),
  ('frente', 3, 'Condiciones generales de trabajo', '3.6', 6, '¿El tablero eléctrico se encuentra habilitado y con la P.A.T. colocada?'),
  ('frente', 3, 'Condiciones generales de trabajo', '3.7', 7, '¿Las herramientas se encuentran habilitadas?'),
  ('frente', 3, 'Condiciones generales de trabajo', '3.8', 8, '¿Se encuentra en orden y limpieza el sector de trabajo?'),
  ('frente', 3, 'Condiciones generales de trabajo', '3.9', 9, 'Vallado y señalización adecuados a la tarea'),
  ('frente', 3, 'Condiciones generales de trabajo', '3.10', 10, '¿La señalización de acopio de materiales es correcta?'),
  ('frente', 3, 'Condiciones generales de trabajo', '3.11', 11, '¿Adecuada segregación de residuos en el sector?'),
  ('frente', 4, 'Tareas con uso de amoladora y máquinas', '4.1', 1, '¿El personal se encuentra dentro del listado de habilitados para el uso?'),
  ('frente', 4, 'Tareas con uso de amoladora y máquinas', '4.2', 2, '¿Se encuentra realizado el check list?'),
  ('frente', 4, 'Tareas con uso de amoladora y máquinas', '4.3', 3, '¿Los cerramientos con lonas ignífugas (blancas) del perímetro son adecuados?'),
  ('frente', 4, 'Tareas con uso de amoladora y máquinas', '4.4', 4, '¿Se encuentran tapados los drenajes y purgas en un radio de 7 m?'),
  ('frente', 5, 'Tareas con corte de calzada', '5.1', 1, 'Correo de solicitud y aprobación de corte de calle'),
  ('frente', 5, 'Tareas con corte de calzada', '5.2', 2, '¿Se encuentra debidamente señalizado?'),
  ('frente', 5, 'Tareas con corte de calzada', '5.3', 3, '¿Se encuentra el señalero debidamente identificado al pie del equipo?'),
  ('frente', 6, 'Tareas en espacios confinados', '6.1', 1, '¿Elementos de rescate y cartelería adecuada en el ingreso del EC?'),
  ('frente', 6, 'Tareas en espacios confinados', '6.2', 2, '¿Plan de contingencia y credenciales en el ingreso al EC?'),
  ('frente', 6, 'Tareas en espacios confinados', '6.3', 3, '¿Se encuentra el vigía al ingreso del EC?'),
  ('frente', 7, 'Tareas de izaje', '7.1', 1, '¿Se ha realizado la planilla de carga?'),
  ('frente', 7, 'Tareas de izaje', '7.2', 2, 'Elementos de izaje certificados'),
  ('frente', 7, 'Tareas de izaje', '7.3', 3, '¿El posicionamiento de la grúa es adecuado?');

-- Visitas gerenciales a obra · R-01 PO-05 Rev. 1 (9 puntos)
-- ⚠ El punto 1 (superposición de tareas) tiene polaridad invertida: SI = problema. Ver el encabezado.
insert into public.audit_items (formulario, bloque_orden, orden, texto) values
  ('visita', 1, 1, 'Existe superposición de tareas.'),
  ('visita', 1, 2, 'Se encuentra demarcada y señalizada el área de trabajo.'),
  ('visita', 1, 3, 'El personal se encuentra con los EPP obligatorios para la tarea.'),
  ('visita', 1, 4, 'Orden y limpieza.'),
  ('visita', 1, 5, 'Permisos de trabajo completos.'),
  ('visita', 1, 6, 'Se ejecutan las tareas de acuerdo a procedimientos.'),
  ('visita', 1, 7, 'Se encuentran bien identificados los materiales / rezagos de la obra.'),
  ('visita', 1, 8, 'Ingeniería apto para construcción.'),
  ('visita', 1, 9, 'Planificación de las tareas a realizar.');
