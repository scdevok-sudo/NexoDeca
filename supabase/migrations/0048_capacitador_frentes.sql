-- 0048_capacitador_frentes.sql
-- Módulo: Auditorías operativas (reunión 29/12). Depende de 0041.
--
-- PERMISOS: el Capacitador pasa a VER las auditorías de frentes de trabajo (lista, detalle e ítems). No ve las visitas
--   gerenciales y no carga ni anula: create_field_audit y void_field_audit siguen siendo de Gerente y Resp. SyH
--   (reunión 20/11: la auditoría de control operativo la hace el técnico de Seg. e Higiene).
-- TODO(consultar a Santi): ¿el Capacitador también tiene que cargarlas?

drop policy audit_items_select on public.audit_items;
create policy audit_items_select on public.audit_items
  for select to authenticated using (
    public.auth_role()::text in ('gerente', 'responsable_sht', 'supervisor')
    or (public.auth_role()::text = 'capacitador' and formulario = 'frente')
  );

drop policy field_audits_select on public.field_audits;
create policy field_audits_select on public.field_audits
  for select to authenticated using (
    public.audit_visible(supervisor_id) or (public.auth_role()::text = 'capacitador' and formulario = 'frente')
  );

drop policy field_audit_answers_select on public.field_audit_answers;
create policy field_audit_answers_select on public.field_audit_answers
  for select to authenticated using (
    exists (
      select 1 from public.field_audits a
      where a.id = audit_id
        and (public.audit_visible(a.supervisor_id) or (public.auth_role()::text = 'capacitador' and a.formulario = 'frente'))
    )
  );
