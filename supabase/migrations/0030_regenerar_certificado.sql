-- 0030_regenerar_certificado.sql
-- Módulo: M7 · Certificados (spec §7) / M6 · Capacitaciones
-- Depende de 0015 (certificates: reemplaza_a, estado 'reemplazado'), 0019 (void_training), 0020 (void_training con
--   certificados, estado 'anulado') y 0029 (certificates.signature_id).
-- Convención: no se editan migraciones ya aplicadas; todo cambio va en una nueva.
--
-- Qué cambia (decisión de Santi, 2026-11-26; revierte la de Lucas del 2026-10-17, ver docs/decisiones-pendientes.md fila 7):
--  1. void_training vuelve a NO anular una capacitación con certificados (409), como en 0019.
--  2. regenerate_certificate: el certificado de UN asistente se regenera sin tocar la capacitación. El vigente pasa a
--     'reemplazado' (su PDF queda intacto) y se inserta uno nuevo 'vigente' que apunta al viejo con reemplaza_a.
-- Los certificados que ya estén en 'anulado' (por la 0020) se quedan como están: no se tocan datos.

-- ============================================================
-- 1. Anular con certificados: de nuevo 409
-- ============================================================
-- Mismo cuerpo que 0019 (los grants se conservan con create or replace).
-- PERMISOS: el Capacitador anula las propias; el Gerente, cualquiera.
-- REGLA DE NEGOCIO: nunca DELETE físico (CLAUDE.md regla 6). Una capacitación certificada no se anula ni se edita:
--   si un certificado está mal, se regenera ese certificado (regenerate_certificate).
create or replace function public.void_training(p_id uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
declare
  v public.trainings%rowtype;
begin
  if coalesce(public.auth_role()::text, '') not in ('gerente', 'capacitador') then
    raise exception 'No tenés permiso para anular capacitaciones' using errcode = '42501';
  end if;
  select * into v from public.trainings t where t.id = p_id for update;
  if not found or (public.auth_role() = 'capacitador' and v.capacitador_id <> auth.uid()) then
    raise exception 'La capacitación no existe' using errcode = 'P0001', hint = '404';
  end if;
  if v.estado = 'anulada' then
    raise exception 'La capacitación ya está anulada' using errcode = 'P0001', hint = '409';
  end if;
  if v.tiene_certificados then
    raise exception 'La capacitación ya tiene certificados generados: no se puede anular. Regenerá el certificado que esté mal'
      using errcode = 'P0001', hint = '409';
  end if;
  update public.trainings set estado = 'anulada' where id = p_id;
end;
$$;

-- ============================================================
-- 2. Regenerar el certificado de un asistente
-- ============================================================
-- La llama SOLO la Edge Function regenerate-certificate (service_role), después de subir el PDF nuevo al bucket
--   (siempre a un path nuevo: el PDF viejo no se toca).
-- p_new_id: id del certificado nuevo (la Edge Function lo define antes porque el QR del PDF apunta a él).
-- Devuelve el id del certificado nuevo.
-- REGLA DE NEGOCIO: mismo numero_registro (es el de la capacitación). Un solo 'vigente' por asistente (índice parcial
--   de 0015): por eso primero se marca el viejo como 'reemplazado' y después se inserta el nuevo, en una transacción.
create or replace function public.regenerate_certificate(
  p_attendee_id uuid,
  p_storage_path text,
  p_signature_id uuid default null,
  p_new_id uuid default null
)
returns uuid
language plpgsql security definer set search_path = ''
as $$
declare
  v public.trainings%rowtype;
  a public.training_attendees%rowtype;
  old public.certificates%rowtype;
  new_id uuid := coalesce(p_new_id, gen_random_uuid());
begin
  select * into a from public.training_attendees ta where ta.id = p_attendee_id;
  if not found then
    raise exception 'El asistente no existe' using errcode = 'P0001', hint = '404';
  end if;
  select * into v from public.trainings t where t.id = a.training_id for update;
  if v.estado = 'anulada' then
    raise exception 'La capacitación está anulada: no se regeneran certificados' using errcode = 'P0001', hint = '409';
  end if;
  if not v.tiene_certificados then
    raise exception 'La capacitación todavía no tiene certificados generados' using errcode = 'P0001', hint = '409';
  end if;
  if a.resultado <> 'aprobado' then
    raise exception 'El asistente no aprobó esta capacitación' using errcode = 'P0001', hint = '409';
  end if;
  if p_storage_path is null or btrim(p_storage_path) = '' then
    raise exception 'Falta el archivo del certificado' using errcode = 'P0001';
  end if;

  select * into old from public.certificates c
  where c.training_attendee_id = p_attendee_id and c.estado = 'vigente'
  for update;
  if not found then
    raise exception 'El asistente no tiene un certificado vigente para regenerar' using errcode = 'P0001', hint = '409';
  end if;

  update public.certificates set estado = 'reemplazado' where id = old.id;

  insert into public.certificates (id, training_attendee_id, numero_registro, storage_path, estado, reemplaza_a, signature_id)
  values (new_id, p_attendee_id, old.numero_registro, p_storage_path, 'vigente', old.id, p_signature_id);

  return new_id;
end;
$$;
revoke all on function public.regenerate_certificate(uuid, text, uuid, uuid) from public, anon, authenticated;
grant execute on function public.regenerate_certificate(uuid, text, uuid, uuid) to service_role;

-- TODO(SETUP): sumar al test por rol: void_training con certificados → hint 409 (sin anular nada); regenerate_certificate
--   no ejecutable por authenticated/anon; el viejo queda 'reemplazado', el nuevo 'vigente' con reemplaza_a y el mismo
--   numero_registro; sin certificado vigente / capacitación anulada / asistente no aprobado → 409.
