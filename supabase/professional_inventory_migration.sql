-- HANOUTI Professional Inventory Migration
-- Add supplier, purchase, stock movement, stock count, and product cost fields.
-- This migration is intentionally not applied automatically.

alter table public.products
  add column if not exists internal_code text,
  add column if not exists purchase_price_dzd integer check (purchase_price_dzd is null or purchase_price_dzd >= 0),
  add column if not exists unit_label text not null default 'piece',
  add column if not exists reorder_level integer not null default 5 check (reorder_level >= 0),
  add column if not exists is_deleted boolean not null default false,
  add column if not exists deleted_at timestamptz,
  add column if not exists deleted_by uuid;

create unique index if not exists idx_products_store_internal_code
  on public.products(store_id, lower(internal_code))
  where internal_code is not null and is_deleted = false;

create index if not exists idx_products_reorder
  on public.products(store_id, is_deleted, reorder_level, stock);

alter table public.order_items
  add column if not exists purchase_cost_dzd integer;

create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  name text not null,
  phone text,
  address text,
  email text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.purchase_invoices (
  id text primary key,
  invoice_number text not null,
  supplier_id uuid not null references public.suppliers(id) on delete restrict,
  store_id uuid not null references public.stores(id) on delete restrict,
  invoice_date timestamptz not null default now(),
  subtotal_dzd integer not null default 0 check (subtotal_dzd >= 0),
  tax_dzd integer not null default 0 check (tax_dzd >= 0),
  total_dzd integer not null check (total_dzd >= 0),
  paid_dzd integer not null default 0 check (paid_dzd >= 0),
  remaining_dzd integer not null check (remaining_dzd >= 0),
  status text not null default 'draft'
    check (status in ('draft', 'confirmed', 'paid', 'cancelled')),
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_purchase_invoices_store_number
  on public.purchase_invoices(store_id, invoice_number);

create table if not exists public.purchase_invoice_items (
  id uuid primary key default gen_random_uuid(),
  purchase_invoice_id text not null references public.purchase_invoices(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  unit_price_dzd integer not null check (unit_price_dzd >= 0),
  line_total_dzd integer not null check (line_total_dzd >= 0),
  received_qty integer not null default 0 check (received_qty >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  movement_type text not null
    check (movement_type in ('sale', 'purchase', 'return', 'count', 'adjustment', 'cancel_purchase')),
  quantity_delta integer not null,
  unit_cost_dzd integer,
  reason text,
  reference_id text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.stock_counts (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  reason text not null,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create table if not exists public.stock_count_items (
  id uuid primary key default gen_random_uuid(),
  count_id uuid not null references public.stock_counts(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  expected_quantity integer not null check (expected_quantity >= 0),
  counted_quantity integer not null check (counted_quantity >= 0),
  difference_quantity integer not null
);

alter table public.suppliers enable row level security;
alter table public.purchase_invoices enable row level security;
alter table public.purchase_invoice_items enable row level security;
alter table public.stock_movements enable row level security;
alter table public.stock_counts enable row level security;
alter table public.stock_count_items enable row level security;

drop policy if exists "suppliers_merchant_owner" on public.suppliers;
create policy "suppliers_merchant_owner" on public.suppliers
  for all
  using (exists (
    select 1 from public.stores s
    where s.id = suppliers.store_id
      and (s.owner_id = auth.uid() or public.is_admin())
  ))
  with check (exists (
    select 1 from public.stores s
    where s.id = suppliers.store_id
      and (s.owner_id = auth.uid() or public.is_admin())
  ));

drop policy if exists "purchase_invoices_merchant_owner" on public.purchase_invoices;
create policy "purchase_invoices_merchant_owner" on public.purchase_invoices
  for all
  using (exists (
    select 1 from public.stores s
    where s.id = purchase_invoices.store_id
      and (s.owner_id = auth.uid() or public.is_admin())
  ))
  with check (exists (
    select 1 from public.stores s
    where s.id = purchase_invoices.store_id
      and (s.owner_id = auth.uid() or public.is_admin())
  ));

drop policy if exists "purchase_items_merchant_owner" on public.purchase_invoice_items;
create policy "purchase_items_merchant_owner" on public.purchase_invoice_items
  for all
  using (exists (
    select 1 from public.purchase_invoices pi
    join public.stores s on s.id = pi.store_id
    where pi.id = purchase_invoice_items.purchase_invoice_id
      and (s.owner_id = auth.uid() or public.is_admin())
  ))
  with check (exists (
    select 1 from public.purchase_invoices pi
    join public.stores s on s.id = pi.store_id
    where pi.id = purchase_invoice_items.purchase_invoice_id
      and (s.owner_id = auth.uid() or public.is_admin())
  ));

drop policy if exists "stock_movements_merchant_owner" on public.stock_movements;
create policy "stock_movements_merchant_owner" on public.stock_movements
  for select
  using (exists (
    select 1 from public.stores s
    where s.id = stock_movements.store_id
      and (s.owner_id = auth.uid() or public.is_admin())
  ));

drop policy if exists "stock_counts_merchant_owner" on public.stock_counts;
create policy "stock_counts_merchant_owner" on public.stock_counts
  for all
  using (exists (
    select 1 from public.stores s
    where s.id = stock_counts.store_id
      and (s.owner_id = auth.uid() or public.is_admin())
  ))
  with check (exists (
    select 1 from public.stores s
    where s.id = stock_counts.store_id
      and (s.owner_id = auth.uid() or public.is_admin())
  ));

drop policy if exists "stock_count_items_merchant_owner" on public.stock_count_items;
create policy "stock_count_items_merchant_owner" on public.stock_count_items
  for all
  using (exists (
    select 1 from public.stock_counts sc
    join public.stores s on s.id = sc.store_id
    where sc.id = stock_count_items.count_id
      and (s.owner_id = auth.uid() or public.is_admin())
  ))
  with check (exists (
    select 1 from public.stock_counts sc
    join public.stores s on s.id = sc.store_id
    where sc.id = stock_count_items.count_id
      and (s.owner_id = auth.uid() or public.is_admin())
  ));

create or replace function public.merchant_create_supplier(
  p_store_id uuid,
  p_name text,
  p_phone text default null,
  p_address text default null,
  p_email text default null
)
returns public.suppliers
language plpgsql
security definer
set search_path = public
as $$
declare
  v_supplier public.suppliers;
begin
  if auth.uid() is null or not public.is_account_active() then
    raise exception 'Active authenticated account required';
  end if;
  if not exists (
    select 1 from public.stores s
    where s.id = p_store_id
      and (s.owner_id = auth.uid() or public.is_admin())
  ) then
    raise exception 'Not authorized for this store';
  end if;
  if length(trim(p_name)) < 2 then
    raise exception 'Supplier name is required';
  end if;

  insert into public.suppliers(store_id, name, phone, address, email)
  values (p_store_id, trim(p_name), nullif(trim(coalesce(p_phone, '')), ''),
          nullif(trim(coalesce(p_address, '')), ''), nullif(trim(coalesce(p_email, '')), ''))
  returning * into v_supplier;

  return v_supplier;
end;
$$;

create or replace function public.merchant_create_purchase(
  p_store_id uuid,
  p_supplier_id uuid,
  p_items jsonb,
  p_paid_dzd integer default 0,
  p_reference text default null
)
returns public.purchase_invoices
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invoice public.purchase_invoices;
  v_item jsonb;
  v_product_id uuid;
  v_quantity integer;
  v_purchase_price integer;
  v_subtotal integer := 0;
  v_line_total integer;
  v_invoice_number text;
  v_invoice_id text;
begin
  if auth.uid() is null or not public.is_account_active() then
    raise exception 'Active authenticated account required';
  end if;
  if not exists (
    select 1 from public.stores s
    where s.id = p_store_id
      and (s.owner_id = auth.uid() or public.is_admin())
  ) then
    raise exception 'Not authorized for this store';
  end if;
  if p_paid_dzd < 0 then
    raise exception 'Paid amount cannot be negative';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Purchase items cannot be empty';
  end if;
  if not exists (
    select 1 from public.suppliers sp
    where sp.id = p_supplier_id and sp.store_id = p_store_id and sp.is_active
  ) then
    raise exception 'Supplier not found for this store';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_product_id := (v_item->>'product_id')::uuid;
    v_quantity := (v_item->>'quantity')::integer;
    v_purchase_price := (v_item->>'purchase_price_dzd')::integer;
    if v_quantity is null or v_quantity <= 0 then
      raise exception 'Purchase quantity must be positive';
    end if;
    if v_purchase_price is null or v_purchase_price < 0 then
      raise exception 'Purchase price cannot be negative';
    end if;
    if not exists (
      select 1 from public.products pr
      where pr.id = v_product_id
        and pr.store_id = p_store_id
        and pr.is_deleted = false
    ) then
      raise exception 'Product not found for this store';
    end if;
    v_subtotal := v_subtotal + (v_purchase_price * v_quantity);
  end loop;

  v_invoice_number := 'PUR-' || to_char(now(), 'YYYYMMDD') || '-' ||
    substr(replace(gen_random_uuid()::text, '-', ''), 1, 8);
  v_invoice_id := 'INV-' || substr(replace(gen_random_uuid()::text, '-', ''), 1, 20);

  insert into public.purchase_invoices(
    id, invoice_number, supplier_id, store_id, invoice_date,
    subtotal_dzd, tax_dzd, total_dzd, paid_dzd, remaining_dzd,
    status, notes, created_by
  )
  values(
    v_invoice_id, v_invoice_number, p_supplier_id, p_store_id, now(),
    v_subtotal, 0, v_subtotal, least(p_paid_dzd, v_subtotal),
    greatest(v_subtotal - p_paid_dzd, 0),
    case when p_paid_dzd >= v_subtotal then 'paid' else 'confirmed' end,
    nullif(trim(coalesce(p_reference, '')), ''), auth.uid()
  )
  returning * into v_invoice;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_product_id := (v_item->>'product_id')::uuid;
    v_quantity := (v_item->>'quantity')::integer;
    v_purchase_price := (v_item->>'purchase_price_dzd')::integer;
    v_line_total := v_purchase_price * v_quantity;

    insert into public.purchase_invoice_items(
      purchase_invoice_id, product_id, quantity, unit_price_dzd, line_total_dzd
    )
    values(v_invoice.id, v_product_id, v_quantity, v_purchase_price, v_line_total);

    update public.products
      set stock = stock + v_quantity,
          purchase_price_dzd = v_purchase_price
      where id = v_product_id;

    insert into public.stock_movements(
      store_id, product_id, movement_type, quantity_delta,
      unit_cost_dzd, reason, reference_id, created_by
    )
    values(
      p_store_id, v_product_id, 'purchase', v_quantity,
      v_purchase_price, 'Approved purchase invoice', v_invoice.id::text, auth.uid()
    );
  end loop;

  return v_invoice;
end;
$$;

create or replace function public.merchant_adjust_stock(
  p_product_id uuid,
  p_quantity_delta integer,
  p_reason text,
  p_movement_type text default 'adjustment'
)
returns public.products
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products;
begin
  if auth.uid() is null or not public.is_account_active() then
    raise exception 'Active authenticated account required';
  end if;
  if p_quantity_delta = 0 then
    raise exception 'Stock adjustment cannot be zero';
  end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'A reason is required';
  end if;
  if p_movement_type not in ('adjustment', 'return', 'count') then
    raise exception 'Invalid stock movement type';
  end if;

  select pr.* into v_product
  from public.products pr
  join public.stores s on s.id = pr.store_id
  where pr.id = p_product_id
    and pr.is_deleted = false
    and (s.owner_id = auth.uid() or public.is_admin());

  if not found then
    raise exception 'Product not found or not authorized';
  end if;
  if v_product.stock + p_quantity_delta < 0 then
    raise exception 'Adjustment would create negative stock';
  end if;

  update public.products
    set stock = stock + p_quantity_delta
    where id = p_product_id
  returning * into v_product;

  insert into public.stock_movements(
    store_id, product_id, movement_type, quantity_delta,
    unit_cost_dzd, reason, created_by
  )
  values(
    v_product.store_id, p_product_id, p_movement_type, p_quantity_delta,
    v_product.purchase_price_dzd, trim(p_reason), auth.uid()
  );

  return v_product;
end;
$$;

create or replace function public.merchant_record_stock_count(
  p_store_id uuid,
  p_items jsonb,
  p_reason text
)
returns public.stock_counts
language plpgsql
security definer
set search_path = public
as $$
declare
  v_count public.stock_counts;
  v_item jsonb;
  v_product_id uuid;
  v_counted integer;
  v_expected integer;
begin
  if auth.uid() is null or not public.is_account_active() then
    raise exception 'Active authenticated account required';
  end if;
  if not exists (
    select 1 from public.stores s
    where s.id = p_store_id
      and (s.owner_id = auth.uid() or public.is_admin())
  ) then
    raise exception 'Not authorized for this store';
  end if;
  if length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'Stock count reason is required';
  end if;
  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Stock count items cannot be empty';
  end if;

  insert into public.stock_counts(store_id, reason, created_by)
  values(p_store_id, trim(p_reason), auth.uid())
  returning * into v_count;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_product_id := (v_item->>'product_id')::uuid;
    v_counted := (v_item->>'counted_quantity')::integer;
    if v_counted is null or v_counted < 0 then
      raise exception 'Counted quantity cannot be negative';
    end if;

    select stock into v_expected
    from public.products
    where id = v_product_id
      and store_id = p_store_id
      and is_deleted = false
    for update;

    if not found then
      raise exception 'Product not found for this store';
    end if;

    insert into public.stock_count_items(
      count_id, product_id, expected_quantity, counted_quantity, difference_quantity
    )
    values(v_count.id, v_product_id, v_expected, v_counted, v_counted - v_expected);

    if v_counted <> v_expected then
      update public.products set stock = v_counted where id = v_product_id;

      insert into public.stock_movements(
        store_id, product_id, movement_type, quantity_delta,
        unit_cost_dzd, reason, reference_id, created_by
      )
      values(
        p_store_id, v_product_id, 'count', v_counted - v_expected,
        (select purchase_price_dzd from public.products where id = v_product_id),
        trim(p_reason), v_count.id::text, auth.uid()
      );
    end if;
  end loop;

  return v_count;
end;
$$;

create or replace function public.merchant_soft_delete_product(p_product_id uuid)
returns public.products
language plpgsql
security definer
set search_path = public
as $$
declare
  v_product public.products;
begin
  if auth.uid() is null or not public.is_account_active() then
    raise exception 'Active authenticated account required';
  end if;

  select pr.* into v_product
  from public.products pr
  join public.stores s on s.id = pr.store_id
  where pr.id = p_product_id
    and pr.is_deleted = false
    and (s.owner_id = auth.uid() or public.is_admin());

  if not found then
    raise exception 'Product not found or not authorized';
  end if;

  update public.products
    set is_deleted = true,
        is_active = false,
        deleted_at = now(),
        deleted_by = auth.uid()
    where id = p_product_id
  returning * into v_product;

  return v_product;
end;
$$;

create or replace function public.set_order_item_purchase_cost()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.item_type = 'product' and new.product_id is not null then
    select purchase_price_dzd into new.purchase_cost_dzd
    from public.products
    where id = new.product_id;

    insert into public.stock_movements(
      store_id, product_id, movement_type, quantity_delta,
      unit_cost_dzd, reason, reference_id, created_by
    )
    values(
      new.store_id, new.product_id, 'sale', -new.quantity,
      new.purchase_cost_dzd, 'Sale', new.order_id,
      (select customer_id from public.orders where id = new.order_id)
    );
  end if;
  return new;
end;
$$;

drop trigger if exists trg_set_order_item_purchase_cost on public.order_items;
create trigger trg_set_order_item_purchase_cost
  before insert on public.order_items
  for each row execute function public.set_order_item_purchase_cost();
