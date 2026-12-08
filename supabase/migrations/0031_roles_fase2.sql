-- 0031_roles_fase2.sql
-- Módulo: F10 · Acceso (Fase 2). Suma los roles Supervisor y Responsable de Seguridad e Higiene.
-- Va SOLA a propósito: Postgres no deja usar un valor de enum nuevo en la misma transacción que lo agrega.

alter type public.user_role add value if not exists 'supervisor';
alter type public.user_role add value if not exists 'responsable_sht';
