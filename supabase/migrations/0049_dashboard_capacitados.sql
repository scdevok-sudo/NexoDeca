-- 0049_dashboard_capacitados.sql
-- Módulo: F9 · Dashboard (reunión 29/12). Depende de 0014 y 0031.
--
-- Total de personal activo capacitado vs. sin capacitar.
-- REGLA DE NEGOCIO: "capacitado" = tiene al menos un curso aprobado (presencial u online) en una capacitación no anulada.
-- TODO(consultar a Santi): ¿o capacitado es quien tiene al día toda la formación obligatoria de su puesto?
-- PERMISOS: Gerente y Resp. de Seg. e Higiene (los que ven el Dashboard). Devuelve solo los dos totales.

create or replace function public.training_coverage()
returns table (capacitados integer, sin_capacitar integer)
language plpgsql stable security definer set search_path = ''
as $$
#variable_conflict use_column
begin
  if coalesce(public.auth_role()::text, '') not in ('gerente', 'responsable_sht') then
    raise exception 'No tenés permiso para ver este indicador' using errcode = '42501';
  end if;
  return query
  with personas as (
    select exists (
      select 1
      from public.training_attendees ta
      join public.trainings t on t.id = ta.training_id and t.estado = 'activa'
      where ta.person_id = p.id and ta.resultado = 'aprobado'
    ) as capacitada
    from public.personnel p
    where p.activo
  )
  select (count(*) filter (where capacitada))::integer, (count(*) filter (where not capacitada))::integer from personas;
end;
$$;
revoke all on function public.training_coverage() from public, anon;
grant execute on function public.training_coverage() to authenticated;
