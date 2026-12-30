-- 0046_personal_area.sql
-- Módulo: M2 · Personal (reunión 29/12). Depende de 0010.
--
-- REGLA DE NEGOCIO: cada persona tiene un Área (además del puesto), de una lista de siete. Toda persona nueva, a mano o
--   importada, arranca en "Operaciones". Las que ya estaban quedan también en "Operaciones".
-- Espejo: AREAS en src/lib/constants.ts (la usan Personal y Consultas).
-- PERMISOS: sin cambios, las policies de personnel cubren la fila completa.

alter table public.personnel
  add column area text not null default 'Operaciones',
  add constraint personnel_area_valida check (area in
    ('Dirección', 'Operaciones', 'Seguridad', 'Administración', 'Recursos Humanos', 'Calidad', 'General'));
