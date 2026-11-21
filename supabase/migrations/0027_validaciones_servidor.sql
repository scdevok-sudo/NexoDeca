-- 0027 — Validaciones de servidor (auditoría de formularios, cierre de Fase 1).
-- Cada límite de acá tiene su espejo en el schema de zod del formulario (cliente) y, donde corresponde, en la
-- Edge Function. REGLA: nunca solo un lado. Los datos existentes ya cumplen todo (verificado antes de aplicar).
--
-- Personal: nombre/apellido máx. 80; fecha de ingreso no futura (hora de Argentina) y no anterior a 1950.
-- Temas: nombre máx. 150 y sin fórmulas de Excel (= + - @); duración máx. 24 h; periodicidad máx. 120 meses.
-- Capacitaciones: duración real máx. 24 h; temario máx. 2000; fecha de dictado desde 2020 (y no futura, ya existía).
-- Plan anual: año actual ± 2 al crear.
-- Firma de certificados: nombre/cargo máx. 120, matrícula máx. 60, sin < ni >.

-- ---------- Personal ----------
alter table public.personnel
  add constraint personnel_nombres_largo
    check (char_length(nombre) <= 80 and char_length(apellido) <= 80),
  add constraint personnel_fecha_ingreso_piso
    check (fecha_ingreso >= date '1950-01-01');

create or replace function public.personnel_validate_fecha()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.fecha_ingreso > (pg_catalog.now() at time zone 'America/Argentina/Buenos_Aires')::date then
    raise exception 'La fecha de ingreso no puede ser futura' using errcode = 'P0001';
  end if;
  if new.fecha_ingreso < date '1950-01-01' then
    raise exception 'La fecha de ingreso no puede ser anterior a 1950' using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.personnel_validate_fecha() from public, anon, authenticated;

-- Solo al insertar o al cambiar la fecha: editar otro dato no re-valida una fecha vieja.
create trigger personnel_validate_fecha
  before insert or update of fecha_ingreso on public.personnel
  for each row execute function public.personnel_validate_fecha();

-- ---------- Temas ----------
alter table public.training_topics
  add constraint training_topics_nombre_largo check (char_length(nombre) <= 150),
  -- El nombre sale al Excel del reporte: no puede empezar con = + - @ (inyección de fórmulas).
  add constraint training_topics_nombre_formato check (nombre !~ '^[=+\-@[:space:]]'),
  add constraint training_topics_duracion_tope check (duracion_horas <= 24),
  add constraint training_topics_periodicidad_tope check (periodicidad_meses is null or periodicidad_meses <= 120);

-- ---------- Capacitaciones ----------
alter table public.trainings
  add constraint trainings_duracion_tope check (duracion_real <= 24),
  add constraint trainings_temario_largo check (temario is null or char_length(temario) <= 2000),
  add constraint trainings_fecha_piso check (fecha_dictado >= date '2020-01-01');

-- Mismo trigger que ya existía (fecha futura, tema activo) + mensajes claros para los límites nuevos.
-- Corre dentro de create_training / update_training y también ante un INSERT/UPDATE directo.
create or replace function public.trainings_validate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.fecha_dictado > (pg_catalog.now() at time zone 'America/Argentina/Buenos_Aires')::date then
    raise exception 'La fecha de dictado no puede ser futura' using errcode = 'P0001';
  end if;
  if new.fecha_dictado < date '2020-01-01' then
    raise exception 'La fecha de dictado no puede ser anterior a 2020' using errcode = 'P0001';
  end if;
  if new.duracion_real > 24 then
    raise exception 'La duración real no puede superar las 24 horas' using errcode = 'P0001';
  end if;
  if new.temario is not null and pg_catalog.char_length(new.temario) > 2000 then
    raise exception 'El temario no puede superar los 2000 caracteres' using errcode = 'P0001';
  end if;
  if tg_op = 'INSERT' or new.topic_id is distinct from old.topic_id then
    if not exists (select 1 from public.training_topics t where t.id = new.topic_id and t.activo) then
      raise exception 'El tema seleccionado no existe o está inactivo' using errcode = 'P0001';
    end if;
  end if;
  return new;
end;
$$;

-- ---------- Plan anual ----------
create or replace function public.training_plans_validate_anio()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_actual integer := extract(year from (pg_catalog.now() at time zone 'America/Argentina/Buenos_Aires'))::integer;
begin
  if new.anio < v_actual - 2 or new.anio > v_actual + 2 then
    raise exception 'El año del plan tiene que estar entre % y %', v_actual - 2, v_actual + 2 using errcode = 'P0001';
  end if;
  return new;
end;
$$;
revoke all on function public.training_plans_validate_anio() from public, anon, authenticated;

-- Solo al crear: los planes de años viejos siguen siendo consultables y editables.
create trigger training_plans_validate_anio
  before insert on public.training_plans
  for each row execute function public.training_plans_validate_anio();

-- ---------- Firma de certificados ----------
-- Los campos son nullable (null pasa los CHECK). Sin < ni >: no hay HTML/scripts en datos que salen al PDF.
alter table public.certificate_signature_settings
  add constraint cert_signature_nombre_valido
    check (char_length(responsable_nombre) <= 120 and responsable_nombre !~ '[<>]'),
  add constraint cert_signature_cargo_valido
    check (char_length(responsable_cargo) <= 120 and responsable_cargo !~ '[<>]'),
  add constraint cert_signature_matricula_valida
    check (char_length(responsable_matricula) <= 60 and responsable_matricula !~ '[<>]');
