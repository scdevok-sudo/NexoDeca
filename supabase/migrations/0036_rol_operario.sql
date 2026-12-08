-- 0036_rol_operario.sql
-- Módulo: F13 · Capacitaciones online.
-- REGLA DE NEGOCIO (reunión 08/12): el Operario pasa a tener cuenta (DNI + contraseña) para rendir sus cursos.
--   La consulta pública de certificados por DNI sigue funcionando sin sesión.
-- Va sola en su archivo: Postgres no deja usar un valor de enum en la misma transacción que lo crea.
alter type public.user_role add value if not exists 'operario';
