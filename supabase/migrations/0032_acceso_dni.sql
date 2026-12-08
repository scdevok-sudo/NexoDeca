-- 0032_acceso_dni.sql
-- Módulo: F10 · Acceso por DNI y contraseña (reunión 08/12). Depende de 0031.
--
-- REGLA DE NEGOCIO: la contraseña la maneja Supabase Auth. Acá no se guarda ningún hash.
-- REGLA DE NEGOCIO: quien no tiene email real usa un email interno aleatorio (@sin-email.invalid), que no se muestra.
--   Es aleatorio (no derivado del DNI) para que no se pueda saltear el bloqueo pegándole directo a Auth.
-- PERMISOS: las cuentas se crean y modifican solo desde Edge Functions con service role.

alter table public.personnel
  add column email text,
  add constraint personnel_email_formato
    check (email is null or (char_length(email) <= 254 and email = lower(email) and email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'));
create unique index personnel_email_key on public.personnel (email) where email is not null;

alter table public.profiles
  add column personnel_id uuid references public.personnel (id) on delete restrict,
  add column must_change_password boolean not null default false,
  -- true = el email de la cuenta lo administra el sistema (sale de Personal o es interno). Las cuentas que ya
  -- existían quedan en false: su email de ingreso no se toca nunca.
  add column email_desde_personal boolean not null default false,
  -- Modo desarrollador: se activa a mano desde el SQL Editor, no hay pantalla.
  add column is_developer boolean not null default false;
create unique index profiles_personnel_id_key on public.profiles (personnel_id) where personnel_id is not null;

-- ============================================================
-- auth_role(): único punto por el que pasan las policies y RPC
-- ============================================================
-- PERMISOS: devuelve null (= sin permisos sobre datos) si la contraseña es provisoria o si la persona está dada de
-- baja. Así el cambio obligatorio y la baja se imponen en el servidor, no solo en las pantallas.
create or replace function public.auth_role()
returns public.user_role
language sql stable security definer set search_path = ''
as $$
  select p.rol
  from public.profiles p
  left join public.personnel pe on pe.id = p.personnel_id
  where p.id = auth.uid()
    and not p.must_change_password
    and coalesce(pe.activo, true)
$$;

-- ============================================================
-- Registro de cambios y reseteos de contraseña
-- ============================================================
create table public.password_events (
  id         bigint generated always as identity primary key,
  user_id    uuid not null references auth.users (id) on delete cascade,
  actor_id   uuid references auth.users (id) on delete set null,
  accion     text not null check (accion in ('alta', 'cambio', 'reseteo_gerente', 'recuperacion_email')),
  created_at timestamptz not null default now()
);
comment on table public.password_events is 'Quién cambió o reseteó una contraseña y cuándo. actor = user → autogestionado.';
alter table public.password_events enable row level security;
revoke all on public.password_events from anon, authenticated;
grant select on public.password_events to authenticated;
create policy password_events_select on public.password_events
  for select to authenticated using (public.auth_role() = 'gerente');

-- ============================================================
-- Bloqueo por intentos fallidos
-- ============================================================
create table public.login_attempts (
  clave           text primary key,          -- hash del DNI, email o IP: no se guarda el dato en claro
  intentos        integer not null default 0,
  desde           timestamptz not null default now(),
  bloqueado_hasta timestamptz
);
alter table public.login_attempts enable row level security;
revoke all on public.login_attempts from anon, authenticated;

-- Cuenta el intento ANTES de verificar la contraseña (así una ráfaga en paralelo no se cuela). Si el login sale
-- bien, la Edge Function borra la clave. Devuelve false si está bloqueada.
create or replace function public.login_attempt(p_clave text, p_max integer, p_minutos integer)
returns boolean
language plpgsql security definer set search_path = ''
as $$
declare
  v public.login_attempts;
begin
  insert into public.login_attempts (clave) values (p_clave) on conflict (clave) do nothing;
  select * into v from public.login_attempts where clave = p_clave for update;

  if v.bloqueado_hasta is not null and v.bloqueado_hasta > now() then
    return false;
  end if;
  if v.bloqueado_hasta is not null or v.desde < now() - make_interval(mins => p_minutos) then
    v.intentos := 0;
    v.desde := now();
  end if;

  v.intentos := v.intentos + 1;
  update public.login_attempts
     set intentos = v.intentos,
         desde = v.desde,
         bloqueado_hasta = case when v.intentos >= p_max then now() + make_interval(mins => p_minutos) end
   where clave = p_clave;
  return true;
end;
$$;
revoke all on function public.login_attempt(text, integer, integer) from public, anon, authenticated;
grant execute on function public.login_attempt(text, integer, integer) to service_role;
