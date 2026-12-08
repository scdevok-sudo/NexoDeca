-- 0033_ops.sql
-- Módulo: F8 · Observaciones Preventivas de Seguridad. Depende de 0031 y 0032.
--
-- REGLA DE NEGOCIO (reunión 08/12): carga una OPS todo rol con gente a cargo (Gerente, Resp. de Seg. e Higiene,
--   Supervisor, Capacitador). El número es correlativo, sin huecos, y lo pone el sistema.
-- REGLA DE NEGOCIO: el contenido de una OPS no se edita; cambia el estado, se firma o se anula. Nunca se borra.
-- PERMISOS: Gerente y Resp. de Seg. e Higiene ven todas; Supervisor y Capacitador, las que cargaron.
--   No hay grants de escritura: todo pasa por las RPC de abajo, que validan rol y datos.

create table public.op_behavior_groups (
  id     uuid primary key default gen_random_uuid(),
  nombre text not null unique,
  orden  integer not null default 0,
  activo boolean not null default true
);
create table public.op_behaviors (
  id       uuid primary key default gen_random_uuid(),
  group_id uuid not null references public.op_behavior_groups (id) on delete restrict,
  nombre   text not null,
  orden    integer not null default 0,
  activo   boolean not null default true,
  unique (group_id, nombre)
);

-- Numeración sin huecos: la fila queda bloqueada hasta que termina el alta.
create table public.ops_counter (
  id     boolean primary key default true check (id),
  ultimo bigint not null default 0
);
insert into public.ops_counter default values;

create table public.ops (
  id                 uuid primary key default gen_random_uuid(),
  numero             bigint not null unique,
  fecha              date not null check (fecha >= date '2020-01-01'),
  tipo               text not null check (tipo in ('positiva', 'negativa')),
  autor_id           uuid not null references auth.users (id) on delete restrict,
  -- Nombres copiados al momento del alta: quien carga no necesita leer la nómina y el registro no cambia.
  autor_nombre       text not null,
  observado_id       uuid not null references public.personnel (id) on delete restrict,
  observado_nombre   text not null,
  supervisor_id      uuid references public.personnel (id) on delete restrict,
  supervisor_nombre  text,
  responsable_id     uuid references public.personnel (id) on delete restrict,
  responsable_nombre text,
  obra               text not null check (char_length(obra) between 1 and 200),
  tarea              text not null check (char_length(tarea) between 1 and 200),
  observacion        text not null check (char_length(observacion) between 1 and 2000),
  accion_inmediata   text check (char_length(accion_inmediata) <= 2000),
  accion_correctiva  text check (char_length(accion_correctiva) <= 2000),
  medida_preventiva  text check (char_length(medida_preventiva) <= 2000),
  plazo              date check (plazo is null or plazo >= fecha),
  estado             text not null default 'abierta' check (estado in ('abierta', 'en_seguimiento', 'cerrada')),
  firmado_at         timestamptz,
  anulada_at         timestamptz,
  anulada_motivo     text,
  created_at         timestamptz not null default now()
);
create index ops_fecha_idx on public.ops (fecha);
create index ops_observado_idx on public.ops (observado_id);
create index ops_autor_idx on public.ops (autor_id);

create table public.op_selected_behaviors (
  op_id       uuid not null references public.ops (id) on delete restrict,
  behavior_id uuid not null references public.op_behaviors (id) on delete restrict,
  primary key (op_id, behavior_id)
);

-- Firma dibujada del observado (PNG como data URL). Una por OPS e inmutable.
create table public.op_signatures (
  op_id          uuid primary key references public.ops (id) on delete restrict,
  png            text not null check (png like 'data:image/png;base64,%' and char_length(png) <= 300000),
  registrada_por uuid not null references auth.users (id) on delete restrict,
  firmado_at     timestamptz not null default now()
);

-- ============================================================
-- RLS: solo lectura
-- ============================================================
create or replace function public.op_visible(p_autor uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(public.auth_role()::text in ('gerente', 'responsable_sht')
    or (public.auth_role() is not null and p_autor = auth.uid()), false)
$$;
revoke all on function public.op_visible(uuid) from public, anon;
grant execute on function public.op_visible(uuid) to authenticated;

alter table public.op_behavior_groups    enable row level security;
alter table public.op_behaviors          enable row level security;
alter table public.ops_counter           enable row level security;
alter table public.ops                   enable row level security;
alter table public.op_selected_behaviors enable row level security;
alter table public.op_signatures         enable row level security;
revoke all on public.op_behavior_groups, public.op_behaviors, public.ops_counter, public.ops,
  public.op_selected_behaviors, public.op_signatures from anon, authenticated;
grant select on public.op_behavior_groups, public.op_behaviors, public.ops,
  public.op_selected_behaviors, public.op_signatures to authenticated;

create policy op_behavior_groups_select on public.op_behavior_groups
  for select to authenticated using (public.auth_role() is not null);
create policy op_behaviors_select on public.op_behaviors
  for select to authenticated using (public.auth_role() is not null);
create policy ops_select on public.ops
  for select to authenticated using (public.op_visible(autor_id));
-- El exists corre con la RLS de ops: se ve solo lo de las OPS visibles.
create policy op_selected_behaviors_select on public.op_selected_behaviors
  for select to authenticated using (exists (select 1 from public.ops o where o.id = op_id));
create policy op_signatures_select on public.op_signatures
  for select to authenticated using (exists (select 1 from public.ops o where o.id = op_id));

-- ============================================================
-- RPC
-- ============================================================
-- Nombres para los desplegables del formulario, sin exponer DNI ni el resto de la nómina.
create or replace function public.op_personnel_options()
returns table (id uuid, nombre text)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.apellido || ', ' || p.nombre
  from public.personnel p
  where p.activo and public.auth_role() is not null
  order by 2
$$;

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
begin
  if public.auth_role() is null then
    raise exception 'No tenés permiso para cargar una OPS' using errcode = '42501';
  end if;
  if v_fecha is null or v_fecha > (now() at time zone 'America/Argentina/Buenos_Aires')::date then
    raise exception 'La fecha no puede ser futura';
  end if;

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
  select apellido || ', ' || nombre into v_responsable
    from public.personnel where personnel.id = nullif(p ->> 'responsable_id', '')::uuid;

  update public.ops_counter set ultimo = ultimo + 1 returning ultimo into v_numero;

  insert into public.ops (
    numero, fecha, tipo, autor_id, autor_nombre, observado_id, observado_nombre,
    supervisor_id, supervisor_nombre, responsable_id, responsable_nombre,
    obra, tarea, observacion, accion_inmediata, accion_correctiva, medida_preventiva, plazo
  ) values (
    v_numero, v_fecha, p ->> 'tipo', auth.uid(), v_autor, (p ->> 'observado_id')::uuid, v_observado,
    nullif(p ->> 'supervisor_id', '')::uuid, v_supervisor, nullif(p ->> 'responsable_id', '')::uuid, v_responsable,
    btrim(p ->> 'obra'), btrim(p ->> 'tarea'), btrim(p ->> 'observacion'),
    nullif(btrim(p ->> 'accion_inmediata'), ''), nullif(btrim(p ->> 'accion_correctiva'), ''),
    nullif(btrim(p ->> 'medida_preventiva'), ''), nullif(p ->> 'plazo', '')::date
  ) returning ops.id into v_id;

  insert into public.op_selected_behaviors (op_id, behavior_id) select v_id, unnest(v_conductas);
  return v_id;
end;
$$;

create or replace function public.set_op_status(p_id uuid, p_estado text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.ops set estado = p_estado
   where id = p_id and anulada_at is null and public.op_visible(autor_id);
  if not found then
    raise exception 'No se puede cambiar el estado de esta OPS';
  end if;
end;
$$;

-- La persona observada firma en el dispositivo de quien cargó (o del Gerente / Resp. de Seg. e Higiene).
create or replace function public.sign_op(p_id uuid, p_png text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.ops set firmado_at = now()
   where id = p_id and firmado_at is null and anulada_at is null and public.op_visible(autor_id);
  if not found then
    raise exception 'Esta OPS no se puede firmar (ya está firmada o anulada)';
  end if;
  insert into public.op_signatures (op_id, png, registrada_por) values (p_id, p_png, auth.uid());
end;
$$;

create or replace function public.void_op(p_id uuid, p_motivo text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(public.auth_role()::text, '') not in ('gerente', 'responsable_sht') then
    raise exception 'No tenés permiso para anular una OPS' using errcode = '42501';
  end if;
  if coalesce(btrim(p_motivo), '') = '' then
    raise exception 'Indicá el motivo de la anulación';
  end if;
  update public.ops set anulada_at = now(), anulada_motivo = left(btrim(p_motivo), 500)
   where id = p_id and anulada_at is null;
  if not found then
    raise exception 'La OPS no existe o ya está anulada';
  end if;
end;
$$;

revoke all on function public.op_personnel_options(), public.create_op(jsonb), public.set_op_status(uuid, text),
  public.sign_op(uuid, text), public.void_op(uuid, text) from public, anon;
grant execute on function public.op_personnel_options(), public.create_op(jsonb), public.set_op_status(uuid, text),
  public.sign_op(uuid, text), public.void_op(uuid, text) to authenticated;

-- ============================================================
-- Reportes en PDF (los genera la Edge Function ops-report; bucket privado sin policies)
-- ============================================================
insert into storage.buckets (id, name, public) values ('reportes-ops', 'reportes-ops', false)
on conflict (id) do nothing;

-- ============================================================
-- Conductas DE EJEMPLO
-- ============================================================
-- TODO(consultar a Santi): la lista real de conductas y grupos la tiene que mandar Juan (decisión D5 del anexo).
-- Cuando llegue: migración nueva que ponga activo = false a estas y cargue las definitivas (hasta 12 en 4 grupos).
with g as (
  insert into public.op_behavior_groups (nombre, orden) values
    ('Protección personal (ejemplo)', 1), ('Herramientas y equipos (ejemplo)', 2),
    ('Orden y entorno (ejemplo)', 3), ('Procedimientos (ejemplo)', 4)
  returning id, orden
)
insert into public.op_behaviors (group_id, nombre, orden)
select g.id, b.nombre, b.orden
from g
join (values
  (1, 'Uso de casco, calzado y anteojos', 1), (1, 'Uso de guantes adecuados', 2), (1, 'Protección contra caídas', 3),
  (2, 'Herramientas en buen estado', 1), (2, 'Uso correcto del equipo', 2), (2, 'Inspección previa al uso', 3),
  (3, 'Orden y limpieza del puesto', 1), (3, 'Señalización y delimitación', 2), (3, 'Manejo de residuos', 3),
  (4, 'Análisis de riesgo antes de empezar', 1), (4, 'Permiso de trabajo vigente', 2), (4, 'Bloqueo de energías', 3)
) as b (grupo, nombre, orden) on b.grupo = g.orden;
