-- Homepage images can be uploaded through the admin page into their own public bucket.
insert into storage.buckets (id, name, public)
values ('site-assets', 'site-assets', true)
on conflict (id) do update set public = true;

create policy "public can view homepage images" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'site-assets');

create policy "store admins can upload homepage images" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'site-assets' and public.is_store_admin());

create policy "store admins can update homepage images" on storage.objects
  for update to authenticated
  using (bucket_id = 'site-assets' and public.is_store_admin())
  with check (bucket_id = 'site-assets' and public.is_store_admin());

create policy "store admins can delete homepage images" on storage.objects
  for delete to authenticated
  using (bucket_id = 'site-assets' and public.is_store_admin());
