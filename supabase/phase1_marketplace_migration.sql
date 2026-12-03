-- ============================================================================
-- HANOUTI – حانوتي | Phase 1: Local Chlef Products & Services Marketplace Migration
-- Idempotent & Non-Destructive: safe to run on an existing Supabase project.
-- Preserves all existing data, users, stores, products, services, and orders.
-- ============================================================================

-- 1. Enrich public.services with local fulfillment mode and duration label
alter table public.services
  add column if not exists service_mode text not null default 'on_site';

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'services_service_mode_check'
      and conrelid = 'public.services'::regclass
  ) then
    alter table public.services
      add constraint services_service_mode_check
      check (service_mode in ('on_site', 'in_store', 'remote'));
  end if;
end;
$$;

alter table public.services
  add column if not exists duration_label text not null default '';

-- 2. Local discovery & commune/category filtering indexes
create index if not exists idx_stores_wilaya_commune_active
  on public.stores (wilaya, commune, is_active);

create index if not exists idx_products_category_active
  on public.products (category_id, is_active, created_at desc);

create index if not exists idx_services_category_active
  on public.services (category_id, is_active, created_at desc);

-- 3. Harden public read RLS policies so paused stores and their items are hidden from public buyers
drop policy if exists "stores_public_read" on public.stores;
create policy "stores_public_read" on public.stores
  for select using (
    is_active = true
    or auth.uid() = owner_id
    or public.is_admin()
  );

drop policy if exists "products_public_read" on public.products;
create policy "products_public_read" on public.products
  for select using (
    (
      is_active = true
      and exists (
        select 1 from public.stores s
        where s.id = store_id and s.is_active = true
      )
    )
    or public.owns_store(store_id)
    or public.is_admin()
  );

drop policy if exists "services_public_read" on public.services;
create policy "services_public_read" on public.services
  for select using (
    (
      is_active = true
      and exists (
        select 1 from public.stores s
        where s.id = store_id and s.is_active = true
      )
    )
    or public.owns_store(store_id)
    or public.is_admin()
  );

-- 4. Update checkout RPC: reject paused stores & waive delivery fee for service-only orders
create or replace function public.place_hanouti_order(
  p_customer_name text,
  p_customer_phone text,
  p_wilaya text,
  p_commune text,
  p_delivery_address text,
  p_notes text,
  p_items jsonb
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
    delivery_address, notes, subtotal_dzd, delivery_fee_dzd, total_dzd
  )
  values (
    v_order_id, v_user_id, trim(p_customer_name), trim(p_customer_phone),
    p_wilaya, p_commune, trim(p_delivery_address), nullif(trim(coalesce(p_notes, '')), ''),
    v_subtotal, v_fee, v_total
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

-- 5. Restore product stock / service slots automatically when an order is cancelled
create or replace function public.restore_inventory_on_order_cancel()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item record;
begin
  if old.status is distinct from 'cancelled' and new.status = 'cancelled' then
    for v_item in
      select item_type, product_id, service_id, quantity
      from public.order_items
      where order_id = new.id
    loop
      if v_item.item_type = 'product' and v_item.product_id is not null then
        update public.products
        set stock = stock + v_item.quantity
        where id = v_item.product_id;
      elsif v_item.item_type = 'service' and v_item.service_id is not null then
        update public.services
        set available_slots = available_slots + v_item.quantity
        where id = v_item.service_id;
      end if;
    end loop;
  end if;
  return new;
end;
$$;

drop trigger if exists on_order_cancelled_restore_inventory on public.orders;
create trigger on_order_cancelled_restore_inventory
  after update on public.orders
  for each row execute function public.restore_inventory_on_order_cancel();
