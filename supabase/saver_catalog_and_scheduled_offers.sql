alter table public.products
  add column if not exists offer_starts_at timestamptz,
  add column if not exists offer_ends_at timestamptz;

alter table public.services
  add column if not exists offer_starts_at timestamptz,
  add column if not exists offer_ends_at timestamptz;

alter table public.products
  drop constraint if exists products_offer_window_check;
alter table public.products
  add constraint products_offer_window_check
  check (
    (offer_starts_at is null) = (offer_ends_at is null)
    and (offer_starts_at is null or offer_starts_at < offer_ends_at)
  );

alter table public.services
  drop constraint if exists services_offer_window_check;
alter table public.services
  add constraint services_offer_window_check
  check (
    (offer_starts_at is null) = (offer_ends_at is null)
    and (offer_starts_at is null or offer_starts_at < offer_ends_at)
  );

create table if not exists public.comparison_catalog_items (
  id uuid primary key default gen_random_uuid(),
  name_ar text not null,
  name_en text not null,
  brand text not null default '',
  unit_label text not null default '',
  barcode text,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (length(btrim(name_ar)) > 0),
  check (length(btrim(name_en)) > 0)
);

create unique index if not exists idx_comparison_catalog_barcode
  on public.comparison_catalog_items (lower(btrim(barcode)))
  where barcode is not null and length(btrim(barcode)) > 0;

create table if not exists public.product_comparison_links (
  product_id uuid primary key references public.products(id) on delete cascade,
  catalog_item_id uuid not null references public.comparison_catalog_items(id) on delete restrict,
  verified_by uuid not null references public.profiles(id) on delete restrict default auth.uid(),
  verified_at timestamptz not null default now()
);

create index if not exists idx_product_comparison_links_catalog
  on public.product_comparison_links (catalog_item_id, product_id);

alter table public.comparison_catalog_items enable row level security;
alter table public.product_comparison_links enable row level security;

drop policy if exists comparison_catalog_items_public_read
  on public.comparison_catalog_items;
create policy comparison_catalog_items_public_read
  on public.comparison_catalog_items
  for select to anon, authenticated
  using (is_active = true or public.is_admin());

drop policy if exists comparison_catalog_items_admin_insert
  on public.comparison_catalog_items;
create policy comparison_catalog_items_admin_insert
  on public.comparison_catalog_items
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists comparison_catalog_items_admin_update
  on public.comparison_catalog_items;
create policy comparison_catalog_items_admin_update
  on public.comparison_catalog_items
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists comparison_catalog_items_admin_delete
  on public.comparison_catalog_items;
create policy comparison_catalog_items_admin_delete
  on public.comparison_catalog_items
  for delete to authenticated
  using (public.is_admin());

drop policy if exists product_comparison_links_public_read
  on public.product_comparison_links;
create policy product_comparison_links_public_read
  on public.product_comparison_links
  for select to anon, authenticated
  using (
    exists (
      select 1
      from public.products p
      join public.stores s on s.id = p.store_id
      join public.comparison_catalog_items c
        on c.id = product_comparison_links.catalog_item_id
      where p.id = product_comparison_links.product_id
        and p.is_active = true
        and p.moderation_status = 'approved'
        and p.stock > 0
        and s.is_active = true
        and s.approval_status = 'approved'
        and c.is_active = true
    )
  );

drop policy if exists product_comparison_links_admin_all
  on public.product_comparison_links;
create policy product_comparison_links_admin_all
  on public.product_comparison_links
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

grant select on public.comparison_catalog_items to anon, authenticated;
grant insert, update, delete on public.comparison_catalog_items to authenticated;
grant select on public.product_comparison_links to anon, authenticated;
grant insert, update, delete on public.product_comparison_links to authenticated;
