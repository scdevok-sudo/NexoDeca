-- 0038_ops_comportamientos.sql
-- Módulo: F8 · OPS. Depende de 0033.
-- REGLA DE NEGOCIO (confirmado por Santi, 2026-12-08): la lista de conductas es la tabla de 29 comportamientos del
--   procedimiento PS-04 Rev.5 de Deca (reemplaza a las de ejemplo; supera el tope de 12 del anexo a propósito).
-- Las de ejemplo no se borran: las OPS que las marcaron las siguen mostrando.

update public.op_behaviors set activo = false
 where group_id in (select g.id from public.op_behavior_groups g where g.nombre like '%(ejemplo)');
update public.op_behavior_groups set activo = false where nombre like '%(ejemplo)';

with g as (
  insert into public.op_behavior_groups (nombre, orden) values ('Comportamientos (PS-04)', 1) returning id
)
insert into public.op_behaviors (group_id, nombre, orden)
select g.id, b.nombre, b.orden
from g
cross join unnest(array[
  'Todo en condiciones', 'Aislamiento de equipos', 'Amoladoras', 'Andamios', 'Celular', 'Cerramientos',
  'Condiciones de entrega', 'Conducción', 'Conducción con celular', 'Desplazamiento', 'Documentación',
  'EPP específicos', 'EPP obligatorios', 'Equipos eléctricos', 'Espacio confinado', 'Excavaciones', 'Extintores',
  'Herramientas', 'Operaciones de izado', 'Orden y limpieza', 'Otros', 'Pérdidas / fugas', 'Permisos de trabajo',
  'Procedimientos', 'Sellado de drenajes', 'Soportería', 'Trabajos en altura', 'Traslado de materiales',
  'Vallado y señalización'
]) with ordinality as b (nombre, orden);
