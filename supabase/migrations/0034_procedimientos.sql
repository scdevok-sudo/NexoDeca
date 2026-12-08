-- 0034_procedimientos.sql
-- Módulo: F7 · Consulta de procedimientos. Depende de 0023 (forbid_delete) y 0032 (auth_role).
--
-- REGLA DE NEGOCIO: el documento NO se sube al sistema; se guarda un enlace de salida al directorio de Drive.
-- REGLA DE NEGOCIO: cargar una versión nueva deja la anterior como superada (vigente = false). No se borra nada.
-- PERMISOS: consultan todos los roles con sesión; escribe solo el Gerente.

create table public.procedures (
  id         uuid primary key default gen_random_uuid(),
  codigo     text not null check (char_length(btrim(codigo)) between 1 and 40),
  titulo     text not null check (char_length(btrim(titulo)) between 1 and 200),
  version    text not null check (char_length(btrim(version)) between 1 and 20),
  fecha      date not null,
  -- Solo https: nada de javascript: u otros esquemas en un enlace que se muestra a otros.
  drive_url  text check (drive_url is null or (drive_url ~ '^https://[^\s]+$' and char_length(drive_url) <= 1000)),
  vigente    boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index procedures_vigente_key on public.procedures (lower(codigo)) where vigente;
create unique index procedures_version_key on public.procedures (lower(codigo), lower(version));
create trigger procedures_forbid_delete before delete on public.procedures
  for each row execute function public.forbid_delete();

alter table public.procedures enable row level security;
revoke all on public.procedures from anon, authenticated;
grant select on public.procedures to authenticated;
create policy procedures_select on public.procedures
  for select to authenticated using (public.auth_role() is not null);

-- Alta o versión nueva en una sola transacción.
create or replace function public.publish_procedure(
  p_codigo text, p_titulo text, p_version text, p_fecha date, p_drive_url text
)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if coalesce(public.auth_role()::text, '') <> 'gerente' then
    raise exception 'No tenés permiso para publicar procedimientos' using errcode = '42501';
  end if;
  update public.procedures set vigente = false
   where lower(codigo) = lower(btrim(p_codigo)) and vigente;
  insert into public.procedures (codigo, titulo, version, fecha, drive_url)
  values (btrim(p_codigo), btrim(p_titulo), btrim(p_version), p_fecha, nullif(btrim(p_drive_url), ''));
end;
$$;
revoke all on function public.publish_procedure(text, text, text, date, text) from public, anon;
grant execute on function public.publish_procedure(text, text, text, date, text) to authenticated;
