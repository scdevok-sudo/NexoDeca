-- 0029_firmas_certificados.sql
-- Módulo: M7 · Certificados (firma del Responsable de Seguridad e Higiene)
-- Depende de 0015 (certificates), 0023 (forbid_delete), 0024 (certificate_signature_settings, bucket firmas-certificados)
--   y 0020/0024 (finalize_certificates). Convención: no se editan migraciones ya aplicadas; todo cambio va en una nueva.
--
-- Qué cambia: la firma deja de ser un registro único (certificate_signature_settings, id = 1) y pasa a ser una LISTA.
--  - Se pueden guardar varias firmas (alta, edición, baja lógica). Nunca se borran (forbid_delete).
--  - Una sola está "en uso" a la vez: es la que firma la próxima tanda de certificados que se genere.
--  - Cada certificado guarda con qué firma se emitió (certificates.signature_id). Los PDF ya emitidos NO cambian
--    si después se cambia la firma en uso (el PDF es inmutable; la firma viaja incrustada en el archivo).
--
-- REGLA DE NEGOCIO (decidido con Santi): es una imagen estática cargada por el Gerente, NO firma digital (Fase 2).
-- PERMISOS: solo el Gerente lee y escribe desde el cliente. La Edge Function usa la service role.

-- ============================================================
-- 1. Tabla de firmas
-- ============================================================
create table public.certificate_signatures (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  cargo text,
  matricula text,
  -- Ruta de la imagen PNG en el bucket firmas-certificados (null = sin imagen: línea en blanco con el nombre debajo).
  firma_path text,
  -- Baja lógica: una firma dada de baja no se puede usar para firmar, pero sigue existiendo (auditoría).
  activo boolean not null default true,
  -- La que firma la próxima tanda. A lo sumo una (índice parcial de abajo) y siempre dentro de las activas.
  en_uso boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  created_by uuid references auth.users(id) on delete set null,
  constraint cert_signatures_nombre_valido
    check (char_length(btrim(nombre)) between 1 and 120 and nombre !~ '[<>]'),
  constraint cert_signatures_cargo_valido
    check (cargo is null or (char_length(cargo) <= 120 and cargo !~ '[<>]')),
  constraint cert_signatures_matricula_valida
    check (matricula is null or (char_length(matricula) <= 60 and matricula !~ '[<>]')),
  constraint cert_signatures_en_uso_activa check (not en_uso or activo)
);

-- Una sola firma en uso a la vez.
create unique index cert_signatures_una_en_uso on public.certificate_signatures (en_uso) where en_uso;

create trigger certificate_signatures_set_updated_at
  before update on public.certificate_signatures
  for each row execute function public.set_updated_at();

-- Al dar de baja la firma en uso, deja de estar en uso (así no choca con el CHECK ni queda una firma de baja firmando).
create or replace function public.certificate_signatures_baja()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if not new.activo then
    new.en_uso := false;
  end if;
  return new;
end;
$$;
revoke all on function public.certificate_signatures_baja() from public, anon, authenticated;
create trigger certificate_signatures_baja
  before update of activo on public.certificate_signatures
  for each row execute function public.certificate_signatures_baja();

-- REGLA DE NEGOCIO (CLAUDE.md regla 6): nunca DELETE físico; se da de baja.
create trigger certificate_signatures_forbid_delete
  before delete on public.certificate_signatures
  for each row execute function public.forbid_delete();

-- ============================================================
-- 2. RLS: solo el Gerente
-- ============================================================
alter table public.certificate_signatures enable row level security;
revoke all on public.certificate_signatures from anon, authenticated;
grant select, insert on public.certificate_signatures to authenticated;
-- "en_uso" NO se puede tocar a mano: solo con set_certificate_signature_en_uso (cambia la anterior y la nueva juntas).
grant update (nombre, cargo, matricula, firma_path, activo) on public.certificate_signatures to authenticated;

create policy cert_signatures_select on public.certificate_signatures
  for select to authenticated using (public.auth_role() = 'gerente');
create policy cert_signatures_insert on public.certificate_signatures
  for insert to authenticated with check (public.auth_role() = 'gerente' and not en_uso);
create policy cert_signatures_update on public.certificate_signatures
  for update to authenticated using (public.auth_role() = 'gerente') with check (public.auth_role() = 'gerente');

-- ============================================================
-- 3. RPC: elegir la firma en uso
-- ============================================================
-- p_id = null deja el sistema sin firma en uso (los certificados salen con la línea en blanco para firmar a mano).
-- Es UNA transacción: sin pasos intermedios con dos firmas en uso (el índice parcial lo impediría) ni con ninguna.
create or replace function public.set_certificate_signature_en_uso(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(public.auth_role()::text, '') <> 'gerente' then
    raise exception 'Solo el Gerente puede elegir la firma de los certificados' using errcode = '42501';
  end if;
  if p_id is not null and not exists (select 1 from public.certificate_signatures s where s.id = p_id and s.activo) then
    raise exception 'La firma no existe o está dada de baja' using errcode = 'P0001';
  end if;
  update public.certificate_signatures set en_uso = false where en_uso and id is distinct from p_id;
  if p_id is not null then
    update public.certificate_signatures set en_uso = true where id = p_id;
  end if;
end;
$$;
revoke all on function public.set_certificate_signature_en_uso(uuid) from public, anon;
grant execute on function public.set_certificate_signature_en_uso(uuid) to authenticated;

-- ============================================================
-- 4. Con qué firma se emitió cada certificado
-- ============================================================
-- Nullable: los certificados anteriores a esta migración no lo tienen (o se emitieron sin firma). on delete restrict:
-- una firma usada no se puede borrar (de todas formas el trigger de arriba ya lo impide).
alter table public.certificates
  add column signature_id uuid references public.certificate_signatures(id) on delete restrict;

-- finalize_certificates (0024) + "signature_id" opcional por ítem. Mismo cuerpo que 0024.
-- p_items: [{ "attendee_id": uuid, "storage_path": text, "id": uuid (opcional), "signature_id": uuid (opcional) }, ...]
create or replace function public.finalize_certificates(p_training_id uuid, p_items jsonb)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v public.trainings%rowtype;
begin
  select * into v from public.trainings t where t.id = p_training_id for update;
  if not found then
    raise exception 'La capacitación no existe' using errcode = 'P0001', hint = '404';
  end if;
  if v.estado = 'anulada' then
    raise exception 'La capacitación está anulada: no se generan certificados' using errcode = 'P0001', hint = '409';
  end if;
  if v.tiene_certificados then
    raise exception 'La capacitación ya tiene certificados generados' using errcode = 'P0001', hint = '409';
  end if;
  if p_items is null or pg_catalog.jsonb_typeof(p_items) <> 'array' or pg_catalog.jsonb_array_length(p_items) = 0 then
    raise exception 'No hay certificados para registrar' using errcode = 'P0001';
  end if;
  -- Solo asistentes aprobados de ESTA capacitación (defensa por si la Edge Function manda algo de más).
  if exists (
    select 1 from pg_catalog.jsonb_array_elements(p_items) i
    where not exists (
      select 1 from public.training_attendees ta
      where ta.id = (i->>'attendee_id')::uuid and ta.training_id = p_training_id and ta.resultado = 'aprobado'
    )
  ) then
    raise exception 'Hay certificados de asistentes que no aprobaron esta capacitación' using errcode = 'P0001';
  end if;

  insert into public.certificates (id, training_attendee_id, numero_registro, storage_path, signature_id)
  select coalesce((i->>'id')::uuid, gen_random_uuid()), (i->>'attendee_id')::uuid, v.numero_registro, i->>'storage_path',
         (i->>'signature_id')::uuid
  from pg_catalog.jsonb_array_elements(p_items) i;

  update public.trainings set tiene_certificados = true where id = p_training_id;
end;
$$;
revoke all on function public.finalize_certificates(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.finalize_certificates(uuid, jsonb) to service_role;

-- ============================================================
-- 5. Migrar la firma que ya estaba cargada
-- ============================================================
-- Si había un Responsable cargado en certificate_signature_settings, pasa a ser la primera firma, en uso, con la
-- misma imagen (mismo path en el bucket: no se mueve ni se pisa ningún archivo).
insert into public.certificate_signatures (nombre, cargo, matricula, firma_path, activo, en_uso)
select btrim(responsable_nombre), nullif(btrim(responsable_cargo), ''), nullif(btrim(responsable_matricula), ''),
       responsable_firma_path, true, true
from public.certificate_signature_settings
where nullif(btrim(responsable_nombre), '') is not null;

comment on table public.certificate_signature_settings is
  'OBSOLETA desde 0029: la firma ahora es una lista (certificate_signatures). Se conserva por historia; nadie la lee.';

-- TODO(SETUP): sumar al test por rol: capacitador no lee ni escribe certificate_signatures; delete → P0001;
--   set_certificate_signature_en_uso deja una sola en uso, rechaza una de baja y con null deja ninguna;
--   dar de baja la que está en uso la saca de uso; update directo de en_uso → 42501 (sin grant de columna).
