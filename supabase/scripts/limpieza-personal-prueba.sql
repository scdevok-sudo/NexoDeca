-- limpieza-personal-prueba.sql — Diagnóstico previo a borrar el personal de la prueba (reunión 29/12).
-- SOLO LEE. Correr en el SQL Editor de Supabase antes de importar la planilla real, y revisar qué filas son de prueba.
-- El borrado no está acá a propósito: es destructivo (hay un trigger que impide borrar personas) y se escribe recién
-- cuando esté confirmado qué filas son.

select
  p.id,
  p.created_at,
  p.dni,
  p.apellido || ', ' || p.nombre as persona,
  pos.nombre as puesto,
  p.fecha_ingreso,
  p.tipo_contrato,
  p.email is not null as tiene_email,
  p.activo,
  (select pr.rol::text from public.profiles pr where pr.personnel_id = p.id) as acceso,
  (select count(*) from public.training_attendees x where x.person_id = p.id) as capacitaciones,
  (select count(*) from public.course_assignments x where x.person_id = p.id) as cursos_asignados,
  (select count(*) from public.ops x where p.id in (x.observado_id, x.supervisor_id, x.responsable_id)) as ops
from public.personnel p
left join public.positions pos on pos.id = p.position_id
order by p.created_at, p.apellido, p.nombre;
