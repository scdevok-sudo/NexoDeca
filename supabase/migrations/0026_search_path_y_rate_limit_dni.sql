-- 0026 — Endurecimiento previo al cierre de Fase 1.
--
-- 1) set_updated_at con search_path fijo (advisor 0011 function_search_path_mutable).
-- 2) Rate limit de la consulta pública por DNI (certificates-by-dni): 5 intentos cada 10 minutos por IP.
--    REGLA DE NEGOCIO: la consulta pública es el punto más sensible de privacidad (spec firmada); el límite evita
--    recorrer DNIs por fuerza bruta. Se guarda un hash de la IP (no la IP) y los registros viejos se purgan solos.
--    PERMISOS: la tabla y la función son solo de service_role (la Edge Function); anon/authenticated no tienen acceso.

alter function public.set_updated_at() set search_path = '';

create table public.dni_lookup_attempts (
  id           bigint generated always as identity primary key,
  ip_hash      text not null,
  attempted_at timestamptz not null default now()
);
comment on table public.dni_lookup_attempts is
  'Intentos de consulta pública por DNI, por hash de IP. Se purga a los 10 minutos. Solo service_role.';
create index dni_lookup_attempts_ip_idx on public.dni_lookup_attempts (ip_hash, attempted_at);

alter table public.dni_lookup_attempts enable row level security;  -- sin policies: nadie salvo service_role
revoke all on table public.dni_lookup_attempts from public, anon, authenticated;

-- Registra un intento y dice si está permitido. Atómico por IP (advisory lock).
create or replace function public.dni_lookup_allow(
  p_ip_hash text,
  p_max     integer  default 5,
  p_window  interval default interval '10 minutes'
)
returns table (allowed boolean, retry_after_seconds integer)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count  integer;
  v_oldest timestamptz;
begin
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_ip_hash, 0));

  delete from public.dni_lookup_attempts where attempted_at < now() - p_window;

  select count(*), min(attempted_at) into v_count, v_oldest
  from public.dni_lookup_attempts
  where ip_hash = p_ip_hash and attempted_at > now() - p_window;

  if v_count >= p_max then
    return query select false, greatest(1, ceil(extract(epoch from (v_oldest + p_window - now())))::integer);
    return;
  end if;

  insert into public.dni_lookup_attempts (ip_hash) values (p_ip_hash);
  return query select true, 0;
end;
$$;
revoke all on function public.dni_lookup_allow(text, integer, interval) from public, anon, authenticated;
grant execute on function public.dni_lookup_allow(text, integer, interval) to service_role;
