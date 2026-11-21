-- 0028 — Tipo de contrato del personal (filtro de Personal pedido por Juan).
-- Lista cerrada de 4 valores, opcional (el personal ya cargado no tiene este dato).
-- Espejo: TIPOS_CONTRATO en src/modules/personnel/types.ts y en supabase/functions/import-personnel.
-- PERMISOS: sin cambios, las policies de personnel (0008/0010) cubren la fila completa.
alter table public.personnel
  add column tipo_contrato text,
  add constraint personnel_tipo_contrato_valido
    check (tipo_contrato is null or tipo_contrato in ('Obras eléctricas 2026', 'Retrofit', 'Ypf Luz', 'Proyecto NSE05'));
comment on column public.personnel.tipo_contrato is
  'Tipo de contrato (lista cerrada de 4 valores). Opcional: el personal anterior a este campo no lo tiene.';
