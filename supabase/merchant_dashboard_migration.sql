-- ============================================================================
-- HANOUTI – حانوتي | Incremental Merchant Dashboard & Storage Migration
-- Safe to run on an existing Supabase database without deleting any data.
-- ============================================================================

-- 1. Ensure stores.is_active exists
alter table public.stores
  add column if not exists is_active boolean not null default true;

-- 2. Protect privileged store columns from non-admin modification
create or replace function public.protect_store_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    new.owner_id := old.owner_id;
    new.is_verified := old.is_verified;
    new.is_popular := old.is_popular;
    new.rating := old.rating;
    new.review_count := old.review_count;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_store_privileged_columns on public.stores;
create trigger trg_protect_store_privileged_columns
  before update on public.stores
  for each row execute function public.protect_store_privileged_columns();

-- 3. Strengthen WITH CHECK clauses on merchant-owned tables
drop policy if exists "stores_update_owner_or_admin" on public.stores;
create policy "stores_update_owner_or_admin" on public.stores
  for update using (auth.uid() = owner_id or public.is_admin())
  with check (auth.uid() = owner_id or public.is_admin());

drop policy if exists "products_update_owner_or_admin" on public.products;
create policy "products_update_owner_or_admin" on public.products
  for update using (public.owns_store(store_id) or public.is_admin())
  with check (public.owns_store(store_id) or public.is_admin());

drop policy if exists "services_update_owner_or_admin" on public.services;
create policy "services_update_owner_or_admin" on public.services
  for update using (public.owns_store(store_id) or public.is_admin())
  with check (public.owns_store(store_id) or public.is_admin());

drop policy if exists "orders_update_merchant_or_admin" on public.orders;
create policy "orders_update_merchant_or_admin" on public.orders
  for update using (public.merchant_has_order(id) or public.is_admin())
  with check (public.merchant_has_order(id) or public.is_admin());

-- 4. Create Supabase Storage bucket & RLS policies for product/store images
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'hanouti-products',
  'hanouti-products',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

drop policy if exists "hanouti_products_public_read" on storage.objects;
create policy "hanouti_products_public_read" on storage.objects
  for select using (bucket_id = 'hanouti-products');

drop policy if exists "hanouti_products_merchant_insert" on storage.objects;
create policy "hanouti_products_merchant_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'hanouti-products'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (select 1 from public.stores s where s.owner_id = auth.uid())
  );

drop policy if exists "hanouti_products_merchant_update" on storage.objects;
create policy "hanouti_products_merchant_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'hanouti-products'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'hanouti-products'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "hanouti_products_merchant_delete" on storage.objects;
create policy "hanouti_products_merchant_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'hanouti-products'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
