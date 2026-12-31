-- 0051_mi_perfil.sql
-- Módulo: Mi perfil (autogestión). Depende de 0037 (mi_persona) y 0046 (personnel.area).
--
-- 1) my_profile(): los datos del legajo de la sesión, de solo lectura (los carga Personal).
-- 2) Bucket privado "fotos": una foto por persona, en <personnel_id>.jpg. Es la de la credencial de los cursos.

-- PERMISOS: security definer porque Supervisor, Operario y SyH no leen personnel; devuelve solo la fila propia.
create or replace function public.my_profile()
returns table (person_id uuid, dni text, nombre text, apellido text, puesto text, area text)
language sql stable security definer set search_path = ''
as $$
  select p.id, p.dni, p.nombre, p.apellido, pos.nombre, p.area
  from public.personnel p
  left join public.positions pos on pos.id = p.position_id
  where p.id = public.mi_persona()
$$;
revoke all on function public.my_profile() from public, anon;
grant execute on function public.my_profile() to authenticated;
-- Las policies de abajo la evalúan con el rol de quien pide. Solo devuelve el id propio.
grant execute on function public.mi_persona() to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('fotos', 'fotos', false, 1048576, array['image/jpeg'])
on conflict (id) do nothing;

-- PERMISOS: cada uno sube, ve y reemplaza SOLO la suya. Sin delete. La credencial se arma en el servidor (service role).
create policy fotos_select on storage.objects
  for select to authenticated
  using (bucket_id = 'fotos' and name = public.mi_persona()::text || '.jpg');
create policy fotos_insert on storage.objects
  for insert to authenticated
  with check (bucket_id = 'fotos' and name = public.mi_persona()::text || '.jpg');
create policy fotos_update on storage.objects
  for update to authenticated
  using (bucket_id = 'fotos' and name = public.mi_persona()::text || '.jpg')
  with check (bucket_id = 'fotos' and name = public.mi_persona()::text || '.jpg');
