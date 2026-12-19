-- Flexal Admin RLS Policies & Optional Product Image Storage
-- Run this script once in your Supabase Dashboard -> SQL Editor.
-- Grants full product, inquiry, and order management ONLY to:
--   - angelawest647@gmail.com (requires TOTP Google Authenticator / aal2)
--   - gabriellisa946@gmail.com (password session)

-- Products: Admin can read all (including inactive) and manage catalog
drop policy if exists "Admin can read all products" on public.products;
create policy "Admin can read all products"
  on public.products
  for select
  to authenticated
  using (((lower(coalesce(auth.jwt() ->> 'email', '')) = 'angelawest647@gmail.com' and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2') or lower(coalesce(auth.jwt() ->> 'email', '')) = 'gabriellisa946@gmail.com'));

drop policy if exists "Admin can insert products" on public.products;
create policy "Admin can insert products"
  on public.products
  for insert
  to authenticated
  with check (((lower(coalesce(auth.jwt() ->> 'email', '')) = 'angelawest647@gmail.com' and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2') or lower(coalesce(auth.jwt() ->> 'email', '')) = 'gabriellisa946@gmail.com'));

drop policy if exists "Admin can update products" on public.products;
create policy "Admin can update products"
  on public.products
  for update
  to authenticated
  using (((lower(coalesce(auth.jwt() ->> 'email', '')) = 'angelawest647@gmail.com' and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2') or lower(coalesce(auth.jwt() ->> 'email', '')) = 'gabriellisa946@gmail.com'))
  with check (((lower(coalesce(auth.jwt() ->> 'email', '')) = 'angelawest647@gmail.com' and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2') or lower(coalesce(auth.jwt() ->> 'email', '')) = 'gabriellisa946@gmail.com'));

drop policy if exists "Admin can delete products" on public.products;
create policy "Admin can delete products"
  on public.products
  for delete
  to authenticated
  using (((lower(coalesce(auth.jwt() ->> 'email', '')) = 'angelawest647@gmail.com' and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2') or lower(coalesce(auth.jwt() ->> 'email', '')) = 'gabriellisa946@gmail.com'));

-- Inquiries: Admin can view and update statuses
drop policy if exists "Admin can read inquiries" on public.inquiries;
create policy "Admin can read inquiries"
  on public.inquiries
  for select
  to authenticated
  using (((lower(coalesce(auth.jwt() ->> 'email', '')) = 'angelawest647@gmail.com' and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2') or lower(coalesce(auth.jwt() ->> 'email', '')) = 'gabriellisa946@gmail.com'));

drop policy if exists "Admin can update inquiries" on public.inquiries;
create policy "Admin can update inquiries"
  on public.inquiries
  for update
  to authenticated
  using (((lower(coalesce(auth.jwt() ->> 'email', '')) = 'angelawest647@gmail.com' and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2') or lower(coalesce(auth.jwt() ->> 'email', '')) = 'gabriellisa946@gmail.com'))
  with check (((lower(coalesce(auth.jwt() ->> 'email', '')) = 'angelawest647@gmail.com' and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2') or lower(coalesce(auth.jwt() ->> 'email', '')) = 'gabriellisa946@gmail.com'));

drop policy if exists "Admin can delete inquiries" on public.inquiries;
create policy "Admin can delete inquiries"
  on public.inquiries
  for delete
  to authenticated
  using (((lower(coalesce(auth.jwt() ->> 'email', '')) = 'angelawest647@gmail.com' and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2') or lower(coalesce(auth.jwt() ->> 'email', '')) = 'gabriellisa946@gmail.com'));

-- Orders: Admin can view and update statuses
drop policy if exists "Admin can read orders" on public.orders;
create policy "Admin can read orders"
  on public.orders
  for select
  to authenticated
  using (((lower(coalesce(auth.jwt() ->> 'email', '')) = 'angelawest647@gmail.com' and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2') or lower(coalesce(auth.jwt() ->> 'email', '')) = 'gabriellisa946@gmail.com'));

drop policy if exists "Admin can update orders" on public.orders;
create policy "Admin can update orders"
  on public.orders
  for update
  to authenticated
  using (((lower(coalesce(auth.jwt() ->> 'email', '')) = 'angelawest647@gmail.com' and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2') or lower(coalesce(auth.jwt() ->> 'email', '')) = 'gabriellisa946@gmail.com'))
  with check (((lower(coalesce(auth.jwt() ->> 'email', '')) = 'angelawest647@gmail.com' and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2') or lower(coalesce(auth.jwt() ->> 'email', '')) = 'gabriellisa946@gmail.com'));

drop policy if exists "Admin can delete orders" on public.orders;
create policy "Admin can delete orders"
  on public.orders
  for delete
  to authenticated
  using (((lower(coalesce(auth.jwt() ->> 'email', '')) = 'angelawest647@gmail.com' and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2') or lower(coalesce(auth.jwt() ->> 'email', '')) = 'gabriellisa946@gmail.com'));

-- Optional: Storage bucket for product image uploads
insert into storage.buckets (id, name, public)
values ('product-images', 'product-images', true)
on conflict (id) do nothing;

drop policy if exists "Public can view product images" on storage.objects;
create policy "Public can view product images"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'product-images');

drop policy if exists "Admin can upload product images" on storage.objects;
create policy "Admin can upload product images"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'product-images'
    and ((lower(coalesce(auth.jwt() ->> 'email', '')) = 'angelawest647@gmail.com' and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2') or lower(coalesce(auth.jwt() ->> 'email', '')) = 'gabriellisa946@gmail.com')
  );

drop policy if exists "Admin can update product images" on storage.objects;
create policy "Admin can update product images"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'product-images'
    and ((lower(coalesce(auth.jwt() ->> 'email', '')) = 'angelawest647@gmail.com' and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2') or lower(coalesce(auth.jwt() ->> 'email', '')) = 'gabriellisa946@gmail.com')
  );

drop policy if exists "Admin can delete product images" on storage.objects;
create policy "Admin can delete product images"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'product-images'
    and ((lower(coalesce(auth.jwt() ->> 'email', '')) = 'angelawest647@gmail.com' and coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2') or lower(coalesce(auth.jwt() ->> 'email', '')) = 'gabriellisa946@gmail.com')
  );
