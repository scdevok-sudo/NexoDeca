-- 0044_formacion_cursos.sql
-- Módulo: Formación (reunión 29/12). Depende de 0012, 0019, 0035 y 0037.
--
-- REGLA DE NEGOCIO: el "Catálogo de temas" deja de ser una pantalla. El tipo de capacitación y el alcance por puesto se
--   cargan en el curso. La tabla training_topics SIGUE: es la identidad del curso a la que apuntan las capacitaciones
--   dictadas, el plan anual, los vencimientos y los certificados. Cada curso tiene la suya (las versiones la comparten).
-- REGLA DE NEGOCIO: el tipo de capacitación es una lista que se amplía con un INSERT en training_types. Lo único que el
--   sistema mira de un tipo es `obligatorio`: si cuenta para Vencimientos y para "le correspondía".
-- TODO(consultar a Santi): Juan manda las categorías reales por WhatsApp. Confirmar nombres y cuáles son obligatorias
--   (hoy solo "Obligatoria").

create table public.training_types (
  codigo      text primary key check (codigo ~ '^[a-z][a-z0-9_]{1,39}$'),
  nombre      text not null check (char_length(btrim(nombre)) between 1 and 60),
  obligatorio boolean not null default false,
  orden       integer not null default 100,
  activo      boolean not null default true
);
insert into public.training_types (codigo, nombre, obligatorio, orden) values
  ('obligatorio', 'Obligatoria', true, 10),
  ('planificada', 'Planificada', false, 20),
  ('adicional', 'Adicional', false, 30),
  ('especifica', 'Específica', false, 40),
  ('electivo', 'Electiva', false, 50);

alter table public.training_types enable row level security;
revoke all on public.training_types from anon, authenticated;
grant select on public.training_types to authenticated;
create policy training_types_select on public.training_types
  for select to authenticated using (public.auth_role() is not null);

alter table public.training_topics alter column tipo type text using tipo::text;
alter table public.training_topics
  add constraint training_topics_tipo_fkey foreign key (tipo) references public.training_types (codigo);
drop type public.topic_type;

-- ============================================================
-- "Le correspondía" y Vencimientos pasan a mirar training_types.obligatorio
-- ============================================================
-- attendee_relevance sigue igual (obligatorio / electivo / no_correspondia): cualquier tipo no obligatorio es "electivo".
create or replace function public.training_relevance(p_topic_id uuid, p_position_id uuid)
returns public.attendee_relevance
language sql stable security definer set search_path = ''
as $$
  select case
    when not exists (
      select 1 from public.training_topic_positions tp
      where tp.topic_id = p_topic_id and tp.position_id = p_position_id
    ) then 'no_correspondia'::public.attendee_relevance
    when exists (
      select 1 from public.training_topics t join public.training_types ty on ty.codigo = t.tipo
      where t.id = p_topic_id and ty.obligatorio
    ) then 'obligatorio'::public.attendee_relevance
    else 'electivo'::public.attendee_relevance
  end
$$;
revoke all on function public.training_relevance(uuid, uuid) from public, anon, authenticated;

-- La función de 0035 sin otros cambios que el join con training_types.
create or replace function public.compliance_upcoming(
  p_dias integer default 15,
  p_position_id uuid default null,
  p_topic_id uuid default null
)
returns table (
  person_id uuid,
  dni text,
  nombre text,
  apellido text,
  position_id uuid,
  puesto_nombre text,
  topic_id uuid,
  tema_nombre text,
  periodicidad_meses integer,
  ultimo_aprobado date,
  vence_el date,
  estado text,          -- 'nunca' | 'vencida' | 'por_vencer'
  dias_restantes integer -- negativo si ya venció; null si nunca lo aprobó
)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  v_hoy date := (pg_catalog.now() at time zone 'America/Argentina/Buenos_Aires')::date;
begin
  -- PERMISOS: Gerente y Capacitador (spec §8) y Responsable de Seg. e Higiene (F9). security definer: se chequea a mano.
  if coalesce(public.auth_role()::text, '') not in ('gerente', 'capacitador', 'responsable_sht') then
    raise exception 'No tenés permiso para ver los vencimientos' using errcode = '42501';
  end if;
  if p_dias is null or p_dias < 0 or p_dias > 365 then
    raise exception 'El rango de días tiene que estar entre 0 y 365' using errcode = 'P0001';
  end if;

  return query
  with requeridos as (
    select p.id as person_id, p.dni, p.nombre, p.apellido, p.position_id, pos.nombre as puesto_nombre,
           t.id as topic_id, t.nombre as tema_nombre, t.periodicidad_meses
    from public.personnel p
    join public.positions pos on pos.id = p.position_id
    join public.training_topic_positions tp on tp.position_id = p.position_id
    join public.training_topics t on t.id = tp.topic_id
    join public.training_types ty on ty.codigo = t.tipo
    where p.activo
      and t.activo
      and ty.obligatorio
      and t.periodicidad_meses is not null
      and (p_position_id is null or p.position_id = p_position_id)
      and (p_topic_id is null or t.id = p_topic_id)
  ),
  ultimos as (
    -- Cuenta cualquier capacitación aprobada del tema, le correspondiera o no en ese momento.
    select ta.person_id, tr.topic_id, max(tr.fecha_dictado) as ultimo
    from public.training_attendees ta
    join public.trainings tr on tr.id = ta.training_id
    where ta.resultado = 'aprobado' and tr.estado = 'activa'
    group by ta.person_id, tr.topic_id
  ),
  calculado as (
    select r.*, u.ultimo,
           (u.ultimo + pg_catalog.make_interval(months => r.periodicidad_meses))::date as vence
    from requeridos r
    left join ultimos u on u.person_id = r.person_id and u.topic_id = r.topic_id
  )
  select c.person_id, c.dni, c.nombre, c.apellido, c.position_id, c.puesto_nombre,
         c.topic_id, c.tema_nombre, c.periodicidad_meses,
         c.ultimo, c.vence,
         case
           when c.ultimo is null then 'nunca'
           when c.vence < v_hoy then 'vencida'
           else 'por_vencer'
         end,
         (c.vence - v_hoy)
  from calculado c
  where c.ultimo is null or c.vence <= v_hoy + p_dias
  order by c.tema_nombre, c.vence nulls first, c.apellido, c.nombre;
end;
$$;
revoke all on function public.compliance_upcoming(integer, uuid, uuid) from public, anon;
grant execute on function public.compliance_upcoming(integer, uuid, uuid) to authenticated;

-- ============================================================
-- save_course: ahora trae tipo de capacitación y alcance por puesto
-- ============================================================
-- PERMISOS: Gerente y Capacitador. Antes el Capacitador no podía crear temas (eran del Catálogo); como el Catálogo pasó a
--   ser parte del curso, quien arma el curso define también su tipo y a qué puestos aplica.
create or replace function public.save_course(p_id uuid, p jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid := p_id;
  v_topic uuid;
  v_titulo text := pg_catalog.btrim(p->>'titulo');
  v_horas numeric := (p->>'duracion_horas')::numeric;
  v_tipo text := p->>'tipo';
  v_vigencia integer := nullif(p->>'vigencia_meses', '')::integer;
  v_puestos uuid[];
  v_preguntas jsonb := coalesce(p->'preguntas', '[]'::jsonb);
  v_q jsonb;
  v_i integer := 0;
begin
  if not public.gestiona_cursos() then
    raise exception 'No tenés permiso para armar cursos' using errcode = '42501';
  end if;
  if v_id is not null then
    select c.topic_id into v_topic from public.courses c where c.id = v_id for update;
    if not found then
      raise exception 'El curso no existe' using errcode = 'P0001', hint = '404';
    end if;
    if exists (select 1 from public.course_attempts t join public.course_assignments a on a.id = t.assignment_id
               where a.course_id = v_id) then
      raise exception 'Alguien ya rindió este curso: creá una versión nueva' using errcode = 'P0001', hint = '409';
    end if;
  end if;
  if pg_catalog.jsonb_typeof(v_preguntas) <> 'array' or pg_catalog.jsonb_array_length(v_preguntas) > 50 then
    raise exception 'Un curso admite hasta 50 preguntas' using errcode = 'P0001';
  end if;
  if not exists (select 1 from public.training_types ty where ty.codigo = v_tipo and ty.activo) then
    raise exception 'Elegí el tipo de capacitación' using errcode = 'P0001';
  end if;
  select pg_catalog.array_agg(distinct x::uuid) into v_puestos
  from pg_catalog.jsonb_array_elements_text(coalesce(p->'puesto_ids', '[]'::jsonb)) x;
  if v_puestos is null then
    raise exception 'Elegí al menos un puesto al que aplique el curso' using errcode = 'P0001';
  end if;

  if v_topic is null then
    -- Curso nuevo: si ya hay un curso dictado con ese nombre (del Catálogo viejo), se continúa su historial.
    select t.id into v_topic from public.training_topics t
     where pg_catalog.lower(pg_catalog.btrim(t.nombre)) = pg_catalog.lower(v_titulo);
    if v_topic is null then
      insert into public.training_topics (nombre, tipo, periodicidad_meses, duracion_horas)
      values (v_titulo, v_tipo, v_vigencia, v_horas)
      returning id into v_topic;
    elsif not (select t.activo from public.training_topics t where t.id = v_topic) then
      raise exception 'Hay un curso inactivo con ese nombre: reactivalo en Historial de cursos' using errcode = 'P0001', hint = '409';
    end if;
  else
    -- El nombre solo se actualiza si todavía no hay nada dictado: lo ya certificado conserva el nombre con el que se dictó.
    update public.training_topics t set nombre = v_titulo
     where t.id = v_topic
       and not exists (select 1 from public.trainings tr where tr.topic_id = v_topic)
       and not exists (select 1 from public.training_topics o where o.id <> v_topic
                        and pg_catalog.lower(pg_catalog.btrim(o.nombre)) = pg_catalog.lower(v_titulo));
  end if;

  update public.training_topics set tipo = v_tipo, periodicidad_meses = v_vigencia, duracion_horas = v_horas
   where id = v_topic;

  -- Solo se tocan los puestos que cambiaron: uno inactivo que ya estaba asignado se conserva.
  delete from public.training_topic_positions tp where tp.topic_id = v_topic and not (tp.position_id = any (v_puestos));
  insert into public.training_topic_positions (topic_id, position_id)
  select v_topic, x from pg_catalog.unnest(v_puestos) x
  where not exists (select 1 from public.training_topic_positions tp where tp.topic_id = v_topic and tp.position_id = x);

  if v_id is null then
    insert into public.courses (titulo, topic_id, duracion_horas, created_by)
    values (v_titulo, v_topic, v_horas, auth.uid()) returning id into v_id;
  end if;
  -- Editar devuelve el curso a borrador: hay que volver a revisarlo y publicarlo.
  update public.courses set
    titulo = v_titulo,
    descripcion = nullif(pg_catalog.btrim(p->>'descripcion'), ''),
    categoria = nullif(pg_catalog.btrim(p->>'categoria'), ''),
    duracion_horas = v_horas,
    puntaje_minimo = coalesce((p->>'puntaje_minimo')::integer, 60),
    intentos_max = coalesce((p->>'intentos_max')::integer, 3),
    autoasignable = coalesce((p->>'autoasignable')::boolean, false),
    material_url = nullif(pg_catalog.btrim(p->>'material_url'), ''),
    material_path = nullif(p->>'material_path', ''),
    material_nombre = nullif(p->>'material_nombre', ''),
    nota_revision = nullif(pg_catalog.btrim(p->>'nota_revision'), ''),
    estado = 'borrador'
  where id = v_id;

  delete from public.course_questions q where q.course_id = v_id;
  for v_q in select * from pg_catalog.jsonb_array_elements(v_preguntas) loop
    v_i := v_i + 1;
    if (v_q->>'correcta')::integer is null
       or (v_q->>'correcta')::integer >= pg_catalog.jsonb_array_length(v_q->'opciones') then
      raise exception 'La pregunta % no tiene marcada una respuesta correcta', v_i using errcode = 'P0001';
    end if;
    insert into public.course_questions (course_id, orden, enunciado, opciones, correcta)
    values (v_id, v_i, pg_catalog.btrim(v_q->>'enunciado'), v_q->'opciones', (v_q->>'correcta')::integer);
  end loop;
  return v_id;
end;
$$;

-- ============================================================
-- Historial de cursos: todo lo dictado (presencial y online), activo o inactivo
-- ============================================================
-- Las online se reconocen por el temario que escribe submit_exam (0037): "Curso online: ...".
-- PERMISOS: Gerente y Capacitador ven; activar y desactivar, solo el Gerente (como el Catálogo, 0012).
create or replace function public.course_history()
returns table (topic_id uuid, nombre text, tipo text, activo boolean, puestos integer, presenciales integer,
               online integer, participantes integer, ultima_fecha date, course_id uuid)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  if not public.gestiona_cursos() then
    raise exception 'No tenés permiso para ver el historial de cursos' using errcode = '42501';
  end if;
  return query
  select t.id, t.nombre, ty.nombre, t.activo,
         (select count(*)::integer from public.training_topic_positions tp where tp.topic_id = t.id),
         (select count(*)::integer from public.trainings tr
           where tr.topic_id = t.id and tr.estado = 'activa' and coalesce(tr.temario, '') not like 'Curso online:%'),
         (select count(*)::integer from public.trainings tr
           where tr.topic_id = t.id and tr.estado = 'activa' and tr.temario like 'Curso online:%'),
         (select count(distinct ta.person_id)::integer from public.training_attendees ta
            join public.trainings tr on tr.id = ta.training_id where tr.topic_id = t.id and tr.estado = 'activa'),
         (select max(tr.fecha_dictado) from public.trainings tr where tr.topic_id = t.id and tr.estado = 'activa'),
         (select c.id from public.courses c where c.topic_id = t.id order by c.version desc, c.created_at desc limit 1)
  from public.training_topics t
  join public.training_types ty on ty.codigo = t.tipo
  order by t.nombre;
end;
$$;

-- Desactivar también archiva sus cursos publicados: si quedaran disponibles, el examen fallaría al registrar la
-- capacitación (no se dicta un curso inactivo). Reactivar no los vuelve a publicar.
create or replace function public.set_topic_active(p_topic_id uuid, p_activo boolean)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(public.auth_role()::text, '') <> 'gerente' then
    raise exception 'Solo el Gerente puede activar o desactivar cursos' using errcode = '42501';
  end if;
  update public.training_topics set activo = p_activo where id = p_topic_id;
  if not found then
    raise exception 'El curso no existe' using errcode = 'P0001', hint = '404';
  end if;
  if not p_activo then
    update public.courses set estado = 'archivado' where topic_id = p_topic_id and estado = 'publicado';
  end if;
end;
$$;

revoke all on function public.course_history(), public.set_topic_active(uuid, boolean) from public, anon;
grant execute on function public.course_history(), public.set_topic_active(uuid, boolean) to authenticated;

-- No se publica un curso inactivo (por lo mismo: el examen no podría registrar la capacitación).
create or replace function public.courses_ensure_topic_active()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if new.estado = 'publicado'
     and not exists (select 1 from public.training_topics t where t.id = new.topic_id and t.activo) then
    raise exception 'El curso está inactivo: reactivalo en Historial de cursos' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.courses_ensure_topic_active() from public, anon, authenticated;
create trigger courses_ensure_topic_active
  before insert or update of estado on public.courses
  for each row execute function public.courses_ensure_topic_active();
