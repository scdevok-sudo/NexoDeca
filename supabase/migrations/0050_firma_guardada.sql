-- 0050_firma_guardada.sql
-- Módulo: F9/F11 · Auditorías operativas. Depende de 0010 (set_updated_at).
--
-- Firma guardada de cada usuario, para no dibujarla en cada auditoría o visita gerencial.
-- No se reusa certificate_signatures (0029): es la lista de firmantes de certificados que administra el Gerente, sin
-- vínculo con usuarios, y una de ellas firma los PDF.
-- REGLA DE NEGOCIO: cada uno ve y usa SOLO la suya. No aplica a la firma del observado en OPS, que es de otra persona.
-- Cada registro firmado sigue guardando su propia copia de la imagen: cambiar la guardada no altera lo ya firmado.

create table public.user_signatures (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  png        text not null check (png like 'data:image/png;base64,%' and char_length(png) <= 300000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger user_signatures_set_updated_at
  before update on public.user_signatures
  for each row execute function public.set_updated_at();

alter table public.user_signatures enable row level security;
revoke all on public.user_signatures from anon, authenticated;
grant select, insert, update on public.user_signatures to authenticated;

-- PERMISOS: solo el dueño. Ni el Gerente lee firmas ajenas.
create policy user_signatures_select on public.user_signatures
  for select to authenticated using (user_id = auth.uid());
create policy user_signatures_insert on public.user_signatures
  for insert to authenticated with check (user_id = auth.uid());
create policy user_signatures_update on public.user_signatures
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
