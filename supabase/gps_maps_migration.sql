-- ============================================================================
-- HANOUTI – حانوتي | GPS & Interactive Maps Migration (PostGIS + Strict RLS)
-- Idempotent & Non-Destructive: safe to run on an existing Supabase project.
-- ============================================================================

-- 1. Enable PostGIS for accurate spatial distance & radius queries
create extension if not exists postgis;

-- 2. Private Customer Saved Delivery Location (never exposed publicly)
alter table public.customers
  add column if not exists saved_latitude double precision,
  add column if not exists saved_longitude double precision,
  add column if not exists location_consent_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'customers_saved_lat_check' and conrelid = 'public.customers'::regclass
  ) then
    alter table public.customers
      add constraint customers_saved_lat_check
      check (saved_latitude is null or (saved_latitude between -90 and 90));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'customers_saved_lng_check' and conrelid = 'public.customers'::regclass
  ) then
    alter table public.customers
      add constraint customers_saved_lng_check
      check (saved_longitude is null or (saved_longitude between -180 and 180));
  end if;
end;
$$;

-- Tighten customers RLS update policy with explicit with check
drop policy if exists "customers_update_own" on public.customers;
create policy "customers_update_own" on public.customers
  for update using (auth.uid() = id)
  with check (auth.uid() = id);

-- 3. Merchant Store GPS Coordinates (publicly visible only for active stores)
alter table public.stores
  add column if not exists latitude double precision,
  add column if not exists longitude double precision,
  add column if not exists location_updated_at timestamptz;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'stores_lat_check' and conrelid = 'public.stores'::regclass
  ) then
    alter table public.stores
      add constraint stores_lat_check
      check (latitude is null or (latitude between -90 and 90));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'stores_lng_check' and conrelid = 'public.stores'::regclass
  ) then
    alter table public.stores
      add constraint stores_lng_check
      check (longitude is null or (longitude between -180 and 180));
  end if;
end;
$$;

create index if not exists idx_stores_active_coords
  on public.stores (latitude, longitude)
  where is_active = true and latitude is not null and longitude is not null;

-- 4. Order Delivery GPS Coordinates (restricted via orders RLS to customer + order's merchants + admin)
alter table public.orders
  add column if not exists delivery_latitude double precision,
  add column if not exists delivery_longitude double precision;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_delivery_lat_check' and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_delivery_lat_check
      check (delivery_latitude is null or (delivery_latitude between -90 and 90));
  end if;

  if not exists (
    select 1 from pg_constraint
    where conname = 'orders_delivery_lng_check' and conrelid = 'public.orders'::regclass
  ) then
    alter table public.orders
      add constraint orders_delivery_lng_check
      check (delivery_longitude is null or (delivery_longitude between -180 and 180));
  end if;
end;
$$;

-- 5. PostGIS Spatial Search RPC for "Near You / قريب منك" (does not store caller coordinates)
create or replace function public.find_nearby_stores(
  p_lat double precision,
  p_lng double precision,
  p_radius_km double precision default 50,
  p_category_id text default 'all',
  p_commune text default 'all'
)
returns table (
  store_id uuid,
  distance_km double precision
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select
    s.id as store_id,
    round(
      (
        ST_Distance(
          ST_SetSRID(ST_MakePoint(s.longitude, s.latitude), 4326)::geography,
          ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography
        ) / 1000.0
      )::numeric,
      2
    )::double precision as distance_km
  from public.stores s
  where s.is_active = true
    and s.latitude is not null
    and s.longitude is not null
    and (p_category_id = 'all' or s.category_id = p_category_id)
    and (p_commune = 'all' or s.commune = p_commune)
    and (
      p_radius_km <= 0
      or ST_DWithin(
        ST_SetSRID(ST_MakePoint(s.longitude, s.latitude), 4326)::geography,
        ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
        p_radius_km * 1000.0
      )
    )
  order by distance_km asc;
$$;

-- 6. Upgrade place_hanouti_order RPC to store optional verified delivery GPS coordinates
create or replace function public.place_hanouti_order(
  p_customer_name text,
  p_customer_phone text,
  p_wilaya text,
  p_commune text,
  p_delivery_address text,
  p_notes text,
  p_items jsonb,
  p_delivery_latitude double precision default null,
  p_delivery_longitude double precision default null
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_order_id text;
  v_subtotal integer := 0;
  v_fee integer := 400;
  v_total integer := 0;
  v_has_product boolean := false;
  v_item jsonb;
  v_type text;
  v_item_id uuid;
  v_qty integer;
  v_store_id uuid;
  v_title_ar text;
  v_title_en text;
  v_price integer;
  v_stock integer;
  v_order public.orders;
  v_store_rec record;
begin
  if v_user_id is null then
    raise exception 'Authentication required to place an order';
  end if;

  if p_items is null or jsonb_array_length(p_items) = 0 then
    raise exception 'Cart cannot be empty';
  end if;

  if (p_delivery_latitude is null) <> (p_delivery_longitude is null) then
    raise exception 'Both latitude and longitude are required when attaching delivery GPS coordinates';
  end if;

  if p_delivery_latitude is not null and (p_delivery_latitude < -90 or p_delivery_latitude > 90) then
    raise exception 'Invalid delivery latitude';
  end if;

  if p_delivery_longitude is not null and (p_delivery_longitude < -180 or p_delivery_longitude > 180) then
    raise exception 'Invalid delivery longitude';
  end if;

  v_order_id := 'HNT-2026-' || lpad((floor(random() * 9000 + 1000))::int::text, 4, '0');

  -- First pass: compute authoritative totals & validate stock + active store
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_type := v_item->>'item_type';
    v_item_id := (v_item->>'item_id')::uuid;
    v_qty := greatest(1, (v_item->>'quantity')::integer);

    if v_type = 'product' then
      v_has_product := true;
      select p.store_id, p.title_ar, p.title_en, p.price_dzd, p.stock
      into v_store_id, v_title_ar, v_title_en, v_price, v_stock
      from public.products p
      join public.stores s on s.id = p.store_id
      where p.id = v_item_id
        and p.is_active = true
        and s.is_active = true
      for update of p;

      if not found then
        raise exception 'Product not found, inactive, or store is currently paused';
      end if;
      if v_stock < v_qty then
        raise exception 'Insufficient stock for product %', v_title_en;
      end if;
    elsif v_type = 'service' then
      select sv.store_id, sv.title_ar, sv.title_en, sv.price_dzd, sv.available_slots
      into v_store_id, v_title_ar, v_title_en, v_price, v_stock
      from public.services sv
      join public.stores s on s.id = sv.store_id
      where sv.id = v_item_id
        and sv.is_active = true
        and s.is_active = true
      for update of sv;

      if not found then
        raise exception 'Service not found, inactive, or store is currently paused';
      end if;
      if v_stock < v_qty then
        raise exception 'Insufficient availability for service %', v_title_en;
      end if;
    else
      raise exception 'Invalid item_type';
    end if;

    v_subtotal := v_subtotal + (v_price * v_qty);
  end loop;

  if not v_has_product or v_subtotal >= 8000 then
    v_fee := 0;
  end if;
  v_total := v_subtotal + v_fee;

  insert into public.orders (
    id, customer_id, customer_name, customer_phone, wilaya, commune,
    delivery_address, delivery_latitude, delivery_longitude,
    notes, subtotal_dzd, delivery_fee_dzd, total_dzd
  )
  values (
    v_order_id, v_user_id, trim(p_customer_name), trim(p_customer_phone),
    p_wilaya, p_commune, trim(p_delivery_address), p_delivery_latitude, p_delivery_longitude,
    nullif(trim(coalesce(p_notes, '')), ''), v_subtotal, v_fee, v_total
  )
  returning * into v_order;

  -- Second pass: insert order items & decrement inventory
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_type := v_item->>'item_type';
    v_item_id := (v_item->>'item_id')::uuid;
    v_qty := greatest(1, (v_item->>'quantity')::integer);

    if v_type = 'product' then
      select store_id, title_ar, title_en, price_dzd
      into v_store_id, v_title_ar, v_title_en, v_price
      from public.products where id = v_item_id;

      update public.products set stock = stock - v_qty where id = v_item_id;

      insert into public.order_items (
        order_id, store_id, item_type, product_id, title_ar, title_en, unit_price_dzd, quantity
      ) values (
        v_order_id, v_store_id, 'product', v_item_id, v_title_ar, v_title_en, v_price, v_qty
      );
    else
      select store_id, title_ar, title_en, price_dzd
      into v_store_id, v_title_ar, v_title_en, v_price
      from public.services where id = v_item_id;

      update public.services set available_slots = available_slots - v_qty where id = v_item_id;

      insert into public.order_items (
        order_id, store_id, item_type, service_id, title_ar, title_en, unit_price_dzd, quantity
      ) values (
        v_order_id, v_store_id, 'service', v_item_id, v_title_ar, v_title_en, v_price, v_qty
      );
    end if;
  end loop;

  -- Notify customer
  insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
  values (
    v_user_id,
    'تم تأكيد استلام طلبك',
    'Order Received',
    'تم تسجيل الطلب رقم ' || v_order_id || ' بنجاح بنظام الدفع عند الاستلام.',
    'Order ' || v_order_id || ' has been placed with Cash on Delivery.',
    'order',
    v_order_id
  );

  -- Notify affected merchants
  for v_store_rec in
    select distinct s.owner_id, s.name_ar, s.name_en
    from public.order_items oi
    join public.stores s on s.id = oi.store_id
    where oi.order_id = v_order_id
  loop
    insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
    values (
      v_store_rec.owner_id,
      'طلب جديد لمتجرك: ' || v_store_rec.name_ar,
      'New Store Order: ' || v_store_rec.name_en,
      'وصلك طلب جديد برقم ' || v_order_id || ' من ' || trim(p_customer_name),
      'You received order ' || v_order_id || ' from ' || trim(p_customer_name),
      'order',
      v_order_id
    );
  end loop;

  return v_order;
end;
$$;
