-- Public storefront images; only store admins may upload, replace, or remove files.
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do update set public = true;

create policy "public can view product photos" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'product-images');

create policy "store admins can upload product photos" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'product-images' and public.is_store_admin());

create policy "store admins can update product photos" on storage.objects
  for update to authenticated
  using (bucket_id = 'product-images' and public.is_store_admin())
  with check (bucket_id = 'product-images' and public.is_store_admin());

create policy "store admins can delete product photos" on storage.objects
  for delete to authenticated
  using (bucket_id = 'product-images' and public.is_store_admin());
