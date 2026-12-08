-- 0037_cursos_online.sql
-- Módulo: F13 · Capacitaciones online (autoservicio). Depende de 0012, 0019, 0023, 0032, 0033 y 0036.
--
-- REGLA DE NEGOCIO: al aprobar se registra una capacitación común (un asistente, el que aprobó). Así Vencimientos,
--   Reporte Mensual, certificados y consulta por DNI funcionan igual que con una presencial, sin tocarlos.
--   Cada aprobación consume un número de registro.
-- REGLA DE NEGOCIO: un curso que alguien ya rindió no se edita: se hace una versión nueva.
-- REGLA DE NEGOCIO (D12 sin definir): valores por defecto ajustables por curso → 60 % para aprobar, 3 intentos,
--   se rinden todas las preguntas (tope 50 por curso).
-- PERMISOS: arman y asignan Gerente y Capacitador; el tablero lo ve además el Resp. de Seg. e Higiene; cada persona
--   ve solo lo suyo. Las respuestas correctas nunca viajan a quien rinde.

create table public.courses (
  id               uuid primary key default gen_random_uuid(),
  titulo           text not null check (char_length(btrim(titulo)) between 1 and 160 and titulo !~ '^[=+\-@[:space:]]'),
  descripcion      text check (char_length(descripcion) <= 2000),
  categoria        text check (char_length(categoria) <= 60),
  topic_id         uuid not null references public.training_topics (id) on delete restrict,
  duracion_horas   numeric(5,2) not null check (duracion_horas > 0),
  puntaje_minimo   integer not null default 60 check (puntaje_minimo between 1 and 100),
  intentos_max     integer not null default 3 check (intentos_max between 1 and 20),
  autoasignable    boolean not null default false,
  estado           text not null default 'borrador' check (estado in ('borrador', 'publicado', 'archivado')),
  nota_revision    text check (char_length(nota_revision) <= 500),
  version          integer not null default 1,
  version_anterior uuid references public.courses (id) on delete restrict,
  material_url     text check (material_url is null or (material_url ~ '^https://[^\s]+$' and char_length(material_url) <= 1000)),
  material_path    text,
  material_nombre  text check (char_length(material_nombre) <= 200),
  created_by       uuid not null references public.profiles (id) on delete restrict,
  created_at       timestamptz not null default now()
);

create table public.course_questions (
  id         uuid primary key default gen_random_uuid(),
  course_id  uuid not null references public.courses (id) on delete cascade,
  orden      integer not null,
  enunciado  text not null check (char_length(btrim(enunciado)) between 1 and 500),
  opciones   jsonb not null check (jsonb_typeof(opciones) = 'array' and jsonb_array_length(opciones) between 2 and 6),
  correcta   integer not null check (correcta >= 0),
  unique (course_id, orden)
);

create table public.course_assignments (
  id                uuid primary key default gen_random_uuid(),
  course_id         uuid not null references public.courses (id) on delete restrict,
  person_id         uuid not null references public.personnel (id) on delete restrict,
  asignado_por      uuid references public.profiles (id) on delete set null,
  asignado_at       timestamptz not null default now(),
  fecha_limite      date,
  material_leido_at timestamptz,
  intentos          integer not null default 0,
  puntaje           integer,
  aprobado_el       date,
  training_id       uuid references public.trainings (id) on delete restrict,
  unique (course_id, person_id)
);
create index course_assignments_person_idx on public.course_assignments (person_id);

create table public.course_attempts (
  id            bigint generated always as identity primary key,
  assignment_id uuid not null references public.course_assignments (id) on delete restrict,
  respuestas    jsonb not null,
  puntaje       integer not null,
  aprobado      boolean not null,
  created_at    timestamptz not null default now()
);

create trigger course_assignments_forbid_delete before delete on public.course_assignments
  for each row execute function public.forbid_delete();
create trigger course_attempts_forbid_delete before delete on public.course_attempts
  for each row execute function public.forbid_delete();

-- ============================================================
-- Helpers
-- ============================================================
create or replace function public.gestiona_cursos()
returns boolean language sql stable security definer set search_path = ''
as $$ select coalesce(public.auth_role()::text in ('gerente', 'capacitador'), false) $$;

-- Persona de la nómina vinculada a la sesión (null si no hay, o si auth_role() no habilita).
create or replace function public.mi_persona()
returns uuid language sql stable security definer set search_path = ''
as $$ select p.personnel_id from public.profiles p where p.id = auth.uid() and public.auth_role() is not null $$;

create or replace function public.hoy_ar()
returns date language sql stable set search_path = ''
as $$ select (pg_catalog.now() at time zone 'America/Argentina/Buenos_Aires')::date $$;

-- aprobado | vencido | sin_intentos | pendiente. La vigencia sale del tema, igual que en Vencimientos (0021).
create or replace function public.estado_asignacion(a public.course_assignments, p_intentos_max integer, p_meses integer)
returns text language sql stable set search_path = ''
as $$
  select case
    when a.aprobado_el is not null then
      case when p_meses is not null and (a.aprobado_el + pg_catalog.make_interval(months => p_meses))::date < public.hoy_ar()
           then 'vencido' else 'aprobado' end
    when a.fecha_limite is not null and a.fecha_limite < public.hoy_ar() then 'vencido'
    when a.intentos >= p_intentos_max then 'sin_intentos'
    else 'pendiente'
  end
$$;

create or replace function public.puede_ver_material(p_course_id uuid)
returns boolean language sql stable security definer set search_path = ''
as $$
  select public.gestiona_cursos() or exists (
    select 1 from public.course_assignments a
    join public.courses c on c.id = a.course_id
    where a.course_id = p_course_id and a.person_id = public.mi_persona() and c.estado <> 'borrador'
  )
$$;

-- ============================================================
-- RLS: solo lectura directa para quien gestiona; el resto pasa por las funciones de abajo
-- ============================================================
alter table public.courses            enable row level security;
alter table public.course_questions   enable row level security;
alter table public.course_assignments enable row level security;
alter table public.course_attempts    enable row level security;
revoke all on public.courses, public.course_questions, public.course_assignments, public.course_attempts
  from anon, authenticated;
grant select on public.courses, public.course_questions to authenticated;
create policy courses_select on public.courses for select to authenticated using (public.gestiona_cursos());
create policy course_questions_select on public.course_questions
  for select to authenticated using (public.gestiona_cursos());

-- ============================================================
-- Armado del curso
-- ============================================================
create or replace function public.save_course(p_id uuid, p jsonb)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid := p_id;
  v_topic uuid := nullif(p->>'topic_id', '')::uuid;
  v_titulo text := pg_catalog.btrim(p->>'titulo');
  v_horas numeric := (p->>'duracion_horas')::numeric;
  v_preguntas jsonb := coalesce(p->'preguntas', '[]'::jsonb);
  v_q jsonb;
  v_i integer := 0;
begin
  if not public.gestiona_cursos() then
    raise exception 'No tenés permiso para armar cursos' using errcode = '42501';
  end if;
  if v_id is not null then
    perform 1 from public.courses c where c.id = v_id for update;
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

  -- Sin tema elegido, se crea uno en el Catálogo con la vigencia y la duración del curso.
  if v_topic is null then
    select t.id into v_topic from public.training_topics t where pg_catalog.lower(pg_catalog.btrim(t.nombre)) = pg_catalog.lower(v_titulo);
    if v_topic is null then
      -- PERMISOS: el Catálogo de temas lo administra el Gerente (0012); el Capacitador elige uno existente.
      if public.auth_role() <> 'gerente' then
        raise exception 'Elegí un tema del Catálogo (los temas nuevos los crea el Gerente)' using errcode = 'P0001';
      end if;
      insert into public.training_topics (nombre, tipo, periodicidad_meses, duracion_horas)
      values (v_titulo, 'electivo', nullif(p->>'vigencia_meses', '')::integer, v_horas)
      returning id into v_topic;
    end if;
  end if;

  if v_id is null then
    insert into public.courses (titulo, topic_id, duracion_horas, created_by)
    values (v_titulo, v_topic, v_horas, auth.uid()) returning id into v_id;
  end if;
  -- Editar devuelve el curso a borrador: hay que volver a revisarlo y publicarlo.
  update public.courses set
    titulo = v_titulo,
    descripcion = nullif(pg_catalog.btrim(p->>'descripcion'), ''),
    categoria = nullif(pg_catalog.btrim(p->>'categoria'), ''),
    topic_id = v_topic,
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

create or replace function public.set_course_status(p_id uuid, p_estado text, p_respuestas_revisadas boolean default false)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v public.courses;
begin
  if not public.gestiona_cursos() then
    raise exception 'No tenés permiso para publicar cursos' using errcode = '42501';
  end if;
  select * into v from public.courses c where c.id = p_id for update;
  if not found then
    raise exception 'El curso no existe' using errcode = 'P0001', hint = '404';
  end if;
  if p_estado = 'publicado' then
    if not coalesce(p_respuestas_revisadas, false) then
      raise exception 'Confirmá que revisaste las respuestas correctas' using errcode = 'P0001';
    end if;
    if v.material_url is null and v.material_path is null then
      raise exception 'Cargá el material del curso (archivo o enlace)' using errcode = 'P0001';
    end if;
    if not exists (select 1 from public.course_questions q where q.course_id = p_id) then
      raise exception 'Cargá al menos una pregunta' using errcode = 'P0001';
    end if;
    update public.courses set estado = 'archivado' where id = v.version_anterior;
    update public.courses set estado = 'publicado', nota_revision = null where id = p_id;
  elsif p_estado in ('borrador', 'archivado') then
    update public.courses set estado = p_estado where id = p_id;
  else
    raise exception 'Estado inválido' using errcode = 'P0001';
  end if;
end;
$$;

create or replace function public.new_course_version(p_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_id uuid;
begin
  if not public.gestiona_cursos() then
    raise exception 'No tenés permiso para armar cursos' using errcode = '42501';
  end if;
  insert into public.courses (titulo, descripcion, categoria, topic_id, duracion_horas, puntaje_minimo, intentos_max,
    autoasignable, version, version_anterior, material_url, material_path, material_nombre, created_by)
  select titulo, descripcion, categoria, topic_id, duracion_horas, puntaje_minimo, intentos_max,
    autoasignable, version + 1, id, material_url, material_path, material_nombre, auth.uid()
  from public.courses where id = p_id
  returning id into v_id;
  if v_id is null then
    raise exception 'El curso no existe' using errcode = 'P0001', hint = '404';
  end if;
  insert into public.course_questions (course_id, orden, enunciado, opciones, correcta)
  select v_id, orden, enunciado, opciones, correcta from public.course_questions where course_id = p_id;
  return v_id;
end;
$$;

-- ============================================================
-- Asignación
-- ============================================================
-- Nómina activa con el estado de cada persona en este curso (para la pantalla de asignar).
create or replace function public.course_people(p_course_id uuid)
returns table (person_id uuid, nombre text, dni text, puesto text, tiene_acceso boolean, estado text, intentos integer, puntaje integer)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.apellido || ', ' || p.nombre, p.dni, pos.nombre,
         exists (select 1 from public.profiles pr where pr.personnel_id = p.id),
         case when a.id is null then null else public.estado_asignacion(a, c.intentos_max, t.periodicidad_meses) end,
         a.intentos, a.puntaje
  from public.courses c
  join public.training_topics t on t.id = c.topic_id
  cross join public.personnel p
  left join public.positions pos on pos.id = p.position_id
  left join public.course_assignments a on a.course_id = c.id and a.person_id = p.id
  where c.id = p_course_id and p.activo and public.gestiona_cursos()
  order by p.apellido, p.nombre
$$;

-- Reasignar a quien no aprobó (o ya se le venció) le abre un ciclo nuevo: material por leer e intentos en cero.
create or replace function public.assign_course(p_course_id uuid, p_person_ids uuid[], p_fecha_limite date default null)
returns integer
language plpgsql security definer set search_path = ''
as $$
declare
  v_curso public.courses;
  v_meses integer;
  v_n integer;
begin
  if not public.gestiona_cursos() then
    raise exception 'No tenés permiso para asignar cursos' using errcode = '42501';
  end if;
  select * into v_curso from public.courses c where c.id = p_course_id;
  if not found or v_curso.estado <> 'publicado' then
    raise exception 'Solo se puede asignar un curso publicado' using errcode = 'P0001', hint = '409';
  end if;
  select t.periodicidad_meses into v_meses from public.training_topics t where t.id = v_curso.topic_id;

  insert into public.course_assignments as a (course_id, person_id, asignado_por, fecha_limite)
  select p_course_id, p.id, auth.uid(), p_fecha_limite
  from public.personnel p where p.id = any (p_person_ids) and p.activo
  on conflict (course_id, person_id) do update
    set asignado_por = auth.uid(), asignado_at = pg_catalog.now(), fecha_limite = excluded.fecha_limite,
        material_leido_at = null, intentos = 0, puntaje = null, aprobado_el = null, training_id = null
    where public.estado_asignacion(a, v_curso.intentos_max, v_meses) <> 'aprobado';
  get diagnostics v_n = row_count;
  return v_n;
end;
$$;

-- Tablero: qué cursos tiene cada persona y en qué estado.
create or replace function public.course_board()
returns table (person_id uuid, nombre text, dni text, course_id uuid, curso text, categoria text, estado text,
               fecha_limite date, aprobado_el date, vence_el date, puntaje integer, intentos integer)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.apellido || ', ' || p.nombre, p.dni, c.id, c.titulo, c.categoria,
         public.estado_asignacion(a, c.intentos_max, t.periodicidad_meses),
         a.fecha_limite, a.aprobado_el,
         (a.aprobado_el + pg_catalog.make_interval(months => t.periodicidad_meses))::date,
         a.puntaje, a.intentos
  from public.course_assignments a
  join public.courses c on c.id = a.course_id
  join public.training_topics t on t.id = c.topic_id
  join public.personnel p on p.id = a.person_id
  where p.activo and coalesce(public.auth_role()::text in ('gerente', 'capacitador', 'responsable_sht'), false)
  order by p.apellido, p.nombre, c.titulo
$$;

-- ============================================================
-- Lo que ve y hace quien rinde
-- ============================================================
create or replace function public.my_courses()
returns table (assignment_id uuid, course_id uuid, titulo text, descripcion text, categoria text, duracion_horas numeric,
               puntaje_minimo integer, intentos_max integer, intentos integer, puntaje integer, estado text,
               fecha_limite date, aprobado_el date, vence_el date, material_url text, material_path text,
               material_nombre text, material_leido boolean, disponible boolean)
language sql stable security definer set search_path = ''
as $$
  select a.id, c.id, c.titulo, c.descripcion, c.categoria, c.duracion_horas, c.puntaje_minimo, c.intentos_max,
         a.intentos, a.puntaje, public.estado_asignacion(a, c.intentos_max, t.periodicidad_meses),
         a.fecha_limite, a.aprobado_el,
         (a.aprobado_el + pg_catalog.make_interval(months => t.periodicidad_meses))::date,
         c.material_url, c.material_path, c.material_nombre, a.material_leido_at is not null, c.estado = 'publicado'
  from public.course_assignments a
  join public.courses c on c.id = a.course_id
  join public.training_topics t on t.id = c.topic_id
  where a.person_id = public.mi_persona() and (c.estado = 'publicado' or a.aprobado_el is not null)
  order by a.asignado_at desc
$$;

-- Entrada por QR: devuelve la asignación; si el curso es de acceso libre para quien tiene cuenta, la crea.
create or replace function public.open_course(p_course_id uuid)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v_persona uuid := public.mi_persona();
  v_id uuid;
begin
  if v_persona is null then
    return null;
  end if;
  insert into public.course_assignments (course_id, person_id)
  select c.id, v_persona from public.courses c
  where c.id = p_course_id and c.estado = 'publicado' and c.autoasignable
  on conflict (course_id, person_id) do nothing;
  select a.id into v_id from public.course_assignments a where a.course_id = p_course_id and a.person_id = v_persona;
  return v_id;
end;
$$;

create or replace function public.confirm_reading(p_assignment_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  update public.course_assignments a set material_leido_at = coalesce(a.material_leido_at, pg_catalog.now())
  from public.courses c
  where a.id = p_assignment_id and c.id = a.course_id and c.estado = 'publicado' and a.person_id = public.mi_persona();
  if not found then
    raise exception 'El curso no está disponible' using errcode = 'P0001', hint = '404';
  end if;
end;
$$;

-- Valida que la asignación sea de la sesión y se pueda rendir. La deja bloqueada hasta el fin de la transacción.
create or replace function public.asignacion_rendible(p_assignment_id uuid)
returns public.course_assignments
language plpgsql security definer set search_path = ''
as $$
declare
  a public.course_assignments;
  c public.courses;
  v_estado text;
  v_meses integer;
begin
  select * into a from public.course_assignments x
   where x.id = p_assignment_id and x.person_id = public.mi_persona() for update;
  if not found then
    raise exception 'No tenés ese curso asignado' using errcode = 'P0001', hint = '404';
  end if;
  select * into c from public.courses x where x.id = a.course_id;
  if c.estado <> 'publicado' then
    raise exception 'El curso no está disponible' using errcode = 'P0001', hint = '409';
  end if;
  if a.material_leido_at is null then
    raise exception 'Primero confirmá que leíste el material' using errcode = 'P0001', hint = '409';
  end if;
  select t.periodicidad_meses into v_meses from public.training_topics t where t.id = c.topic_id;
  v_estado := public.estado_asignacion(a, c.intentos_max, v_meses);
  if v_estado <> 'pendiente' then
    raise exception '%', case v_estado
      when 'aprobado' then 'Ya aprobaste este curso'
      when 'sin_intentos' then 'Usaste todos los intentos: pedí que te lo asignen de nuevo'
      else 'El plazo venció: pedí que te lo asignen de nuevo' end using errcode = 'P0001', hint = '409';
  end if;
  return a;
end;
$$;

create or replace function public.exam_questions(p_assignment_id uuid)
returns table (id uuid, orden integer, enunciado text, opciones jsonb)
language plpgsql security definer set search_path = ''
as $$
#variable_conflict use_column
declare
  a public.course_assignments := public.asignacion_rendible(p_assignment_id);
begin
  return query select q.id, q.orden, q.enunciado, q.opciones
  from public.course_questions q where q.course_id = a.course_id order by q.orden;
end;
$$;

-- p_respuestas: { "<id de pregunta>": <índice elegido> }. Se corrige acá, nunca en el navegador.
create or replace function public.submit_exam(p_assignment_id uuid, p_respuestas jsonb)
returns jsonb
language plpgsql security definer set search_path = ''
as $$
declare
  a public.course_assignments := public.asignacion_rendible(p_assignment_id);
  c public.courses;
  v_total integer;
  v_bien integer;
  v_puntaje integer;
  v_ok boolean;
  v_training uuid;
begin
  select * into c from public.courses x where x.id = a.course_id;
  select count(*), count(*) filter (where p_respuestas->>q.id::text = q.correcta::text)
    into v_total, v_bien
  from public.course_questions q where q.course_id = a.course_id;
  v_puntaje := pg_catalog.floor(v_bien * 100.0 / v_total);
  v_ok := v_puntaje >= c.puntaje_minimo;

  insert into public.course_attempts (assignment_id, respuestas, puntaje, aprobado)
  values (a.id, coalesce(p_respuestas, '{}'::jsonb), v_puntaje, v_ok);

  if v_ok then
    insert into public.trainings (topic_id, fecha_dictado, capacitador_id, duracion_real, temario)
    values (c.topic_id, public.hoy_ar(), c.created_by, c.duracion_horas,
            'Curso online: ' || c.titulo || ' (versión ' || c.version || ')')
    returning id into v_training;
    insert into public.training_attendees (training_id, person_id, resultado, puesto_id_snapshot, correspondencia)
    values (v_training, a.person_id, 'aprobado', null, null);
  end if;

  update public.course_assignments set
    intentos = intentos + 1,
    puntaje = v_puntaje,
    aprobado_el = case when v_ok then public.hoy_ar() end,
    training_id = v_training
  where id = a.id;

  return pg_catalog.jsonb_build_object(
    'puntaje', v_puntaje, 'aprobado', v_ok, 'intentos_restantes', c.intentos_max - a.intentos - 1);
end;
$$;

revoke all on function public.gestiona_cursos(), public.mi_persona(), public.puede_ver_material(uuid),
  public.save_course(uuid, jsonb), public.set_course_status(uuid, text, boolean), public.new_course_version(uuid),
  public.course_people(uuid), public.assign_course(uuid, uuid[], date), public.course_board(), public.my_courses(),
  public.open_course(uuid), public.confirm_reading(uuid), public.asignacion_rendible(uuid),
  public.exam_questions(uuid), public.submit_exam(uuid, jsonb),
  public.estado_asignacion(public.course_assignments, integer, integer), public.hoy_ar()
  from public, anon, authenticated;
grant execute on function public.gestiona_cursos(), public.puede_ver_material(uuid), public.save_course(uuid, jsonb),
  public.set_course_status(uuid, text, boolean), public.new_course_version(uuid), public.course_people(uuid),
  public.assign_course(uuid, uuid[], date), public.course_board(), public.my_courses(), public.open_course(uuid),
  public.confirm_reading(uuid), public.exam_questions(uuid), public.submit_exam(uuid, jsonb) to authenticated;

-- ============================================================
-- Material del curso (archivo privado)
-- ============================================================
-- Ruta: <course_id>/<uuid>/<nombre>. Sin update ni delete: una versión publicada conserva su archivo.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cursos-material', 'cursos-material', false, 52428800, array[
  'application/pdf', 'image/png', 'image/jpeg', 'video/mp4',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint', 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
])
on conflict (id) do nothing;

create policy cursos_material_insert on storage.objects
  for insert to authenticated with check (bucket_id = 'cursos-material' and public.gestiona_cursos());
create policy cursos_material_select on storage.objects
  for select to authenticated
  using (bucket_id = 'cursos-material' and public.puede_ver_material(((storage.foldername(name))[1])::uuid));

-- ============================================================
-- PERMISOS: el Operario no carga OPS ni ve la nómina
-- ============================================================
-- 0033 admitía "cualquier rol con sesión"; con el rol nuevo eso incluiría al Operario.
create or replace function public.puede_cargar_ops()
returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce(public.auth_role()::text in ('gerente', 'capacitador', 'supervisor', 'responsable_sht'), false)
$$;
revoke all on function public.puede_cargar_ops() from public, anon;
grant execute on function public.puede_cargar_ops() to authenticated;

create or replace function public.op_personnel_options()
returns table (id uuid, nombre text)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.apellido || ', ' || p.nombre
  from public.personnel p
  where p.activo and public.puede_cargar_ops()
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
  if not public.puede_cargar_ops() then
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

  -- El WHERE es obligatorio: Supabase rechaza un UPDATE sin él en las llamadas por API (pg-safeupdate).
  update public.ops_counter set ultimo = ultimo + 1 where id returning ultimo into v_numero;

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
