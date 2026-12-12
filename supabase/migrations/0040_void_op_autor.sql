-- 0040_void_op_autor.sql — Quien cargó una OPS puede anular esa OPS (corregir su propio error).
-- PERMISOS: Gerente y Responsable de SyH anulan cualquiera; el resto, solo las que cargó él (autor_id = auth.uid()).
-- No se borra nada: la anulación deja motivo y fecha, como antes.

create or replace function public.void_op(p_id uuid, p_motivo text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.auth_role() is null then
    raise exception 'No tenés permiso para anular una OPS' using errcode = '42501';
  end if;
  if coalesce(btrim(p_motivo), '') = '' then
    raise exception 'Indicá el motivo de la anulación';
  end if;
  update public.ops set anulada_at = now(), anulada_motivo = left(btrim(p_motivo), 500)
   where id = p_id and anulada_at is null
     and (public.auth_role()::text in ('gerente', 'responsable_sht') or autor_id = auth.uid());
  if not found then
    raise exception 'No podés anular esta OPS (no existe, ya está anulada o la cargó otra persona)' using errcode = '42501';
  end if;
end;
$$;

revoke all on function public.void_op(uuid, text) from public, anon;
grant execute on function public.void_op(uuid, text) to authenticated;
