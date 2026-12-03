-- ============================================================================
-- HANOUTI – حانوتي | Phase 5: Orders, Delivery & Courier System Migration
-- Idempotent & Non-Destructive: safe to run on an existing Supabase database.
-- ============================================================================

-- 1. Extend profiles.role to support 'courier' (عامل توصيل)
do $$
declare
  v_constraint record;
begin
  for v_constraint in
    select conname
    from pg_constraint
    where conrelid = 'public.profiles'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%role%'
  loop
    execute format('alter table public.profiles drop constraint %I', v_constraint.conname);
  end loop;
end;
$$;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('customer', 'merchant', 'courier', 'admin'));

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self" on public.profiles
  for insert with check (auth.uid() = id and role in ('customer', 'merchant', 'courier'));

-- 2. Create couriers table (no duplicate order data; stores courier work profile & opt-in GPS)
create table if not exists public.couriers (
  id uuid primary key references public.profiles(id) on delete cascade,
  vehicle_type text not null default 'motorcycle'
    check (vehicle_type in ('motorcycle', 'car', 'van', 'bicycle')),
  wilaya text not null default '02 - الشلف',
  commune text not null default 'الشلف وسط',
  is_available boolean not null default true,
  current_latitude double precision
    check (current_latitude is null or (current_latitude between -90 and 90)),
  current_longitude double precision
    check (current_longitude is null or (current_longitude between -180 and 180)),
  location_consent_at timestamptz,
  created_at timestamptz not null default now()
);

alter table public.couriers enable row level security;

drop policy if exists "couriers_select_own_or_admin" on public.couriers;
create policy "couriers_select_own_or_admin" on public.couriers
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "couriers_insert_own" on public.couriers;
create policy "couriers_insert_own" on public.couriers
  for insert with check (auth.uid() = id);

drop policy if exists "couriers_update_own_or_admin" on public.couriers;
create policy "couriers_update_own_or_admin" on public.couriers
  for update using (auth.uid() = id or public.is_admin())
  with check (auth.uid() = id or public.is_admin());

-- 3. Update auth signup trigger to provision couriers cleanly
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_role text;
  v_full_name text;
  v_phone text;
  v_wilaya text;
  v_commune text;
  v_lang text;
  v_vehicle text;
begin
  v_role := coalesce(new.raw_user_meta_data->>'role', 'customer');
  if v_role not in ('customer', 'merchant', 'courier') then
    v_role := 'customer';
  end if;

  v_full_name := coalesce(nullif(trim(new.raw_user_meta_data->>'full_name'), ''), split_part(new.email, '@', 1));
  v_phone := coalesce(new.raw_user_meta_data->>'phone', '');
  v_wilaya := coalesce(nullif(new.raw_user_meta_data->>'wilaya', ''), '02 - الشلف');
  v_commune := coalesce(nullif(new.raw_user_meta_data->>'commune', ''), 'الشلف وسط');
  v_lang := coalesce(nullif(new.raw_user_meta_data->>'preferred_language', ''), 'ar');
  if v_lang not in ('ar', 'en') then
    v_lang := 'ar';
  end if;

  insert into public.profiles (id, role, full_name, email, phone, wilaya, commune, preferred_language)
  values (new.id, v_role, v_full_name, new.email, v_phone, v_wilaya, v_commune, v_lang)
  on conflict (id) do nothing;

  if v_role = 'customer' then
    insert into public.customers (id, default_wilaya, default_commune)
    values (new.id, v_wilaya, v_commune)
    on conflict (id) do nothing;
  elsif v_role = 'courier' then
    v_vehicle := coalesce(nullif(new.raw_user_meta_data->>'vehicle_type', ''), 'motorcycle');
    if v_vehicle not in ('motorcycle', 'car', 'van', 'bicycle') then
      v_vehicle := 'motorcycle';
    end if;
    insert into public.couriers (id, vehicle_type, wilaya, commune, is_available)
    values (new.id, v_vehicle, v_wilaya, v_commune, true)
    on conflict (id) do nothing;
  elsif v_role = 'merchant' then
    insert into public.merchants (id, business_phone)
    values (new.id, v_phone)
    on conflict (id) do nothing;

    if coalesce(trim(new.raw_user_meta_data->>'store_name_ar'), '') <> '' then
      insert into public.stores (
        owner_id,
        name_ar,
        name_en,
        description_ar,
        description_en,
        category_id,
        wilaya,
        commune,
        address,
        phone
      )
      values (
        new.id,
        trim(new.raw_user_meta_data->>'store_name_ar'),
        coalesce(nullif(trim(new.raw_user_meta_data->>'store_name_en'), ''), trim(new.raw_user_meta_data->>'store_name_ar')),
        coalesce(new.raw_user_meta_data->>'store_description', ''),
        coalesce(new.raw_user_meta_data->>'store_description', ''),
        coalesce(nullif(new.raw_user_meta_data->>'store_category', ''), 'produce'),
        v_wilaya,
        v_commune,
        coalesce(new.raw_user_meta_data->>'store_address', v_commune),
        v_phone
      );
    end if;
  end if;

  return new;
end;
$$;

-- 4. Expand orders status values (8 clear lifecycle statuses) + courier assignment columns
do $$
declare
  v_constraint record;
begin
  for v_constraint in
    select conname
    from pg_constraint
    where conrelid = 'public.orders'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%status%'
  loop
    execute format('alter table public.orders drop constraint %I', v_constraint.conname);
  end loop;
end;
$$;

alter table public.orders
  alter column status set default 'new',
  add constraint orders_status_check
    check (status in ('new', 'pending', 'confirmed', 'preparing', 'ready', 'shipped', 'delivered', 'cancelled'));

alter table public.orders
  add column if not exists courier_id uuid references public.profiles(id) on delete set null,
  add column if not exists courier_name text,
  add column if not exists courier_phone text,
  add column if not exists assigned_by uuid references public.profiles(id) on delete set null,
  add column if not exists assigned_at timestamptz,
  add column if not exists picked_up_at timestamptz,
  add column if not exists delivered_at timestamptz;

create index if not exists idx_orders_courier on public.orders(courier_id, status, created_at desc);

-- 5. Authoritative DZD Delivery Fee Calculation (Chlef communes & Wilayas)
create or replace function public.compute_hanouti_delivery_fee_dzd(
  p_wilaya text,
  p_commune text,
  p_subtotal integer,
  p_has_product boolean
)
returns integer
language plpgsql
immutable
as $$
begin
  if not p_has_product or p_subtotal >= 8000 then
    return 0;
  end if;

  if coalesce(trim(p_wilaya), '') <> '02 - الشلف' then
    return 700;
  end if;

  if trim(coalesce(p_commune, '')) in (
    'الشلف وسط',
    'الشطية',
    'وادي سلي',
    'أولاد فارس',
    'أم الدروع',
    'أولاد عباس'
  ) then
    return 300;
  end if;

  if trim(coalesce(p_commune, '')) in (
    'تنس',
    'بني حواء',
    'المرسى',
    'أبو الحسن',
    'الظهرة',
    'تاوقريت',
    'تلعصة',
    'وادي قوسين',
    'سيدي عبد الرحمان',
    'سيدي عكاشة',
    'الحجاج',
    'بريرة',
    'مصدق'
  ) then
    return 550;
  end if;

  return 400;
end;
$$;

-- 6. Upgrade place_hanouti_order RPC (starts at 'new', dynamic DZD delivery fee, GPS & notifications)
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

  v_fee := public.compute_hanouti_delivery_fee_dzd(p_wilaya, p_commune, v_subtotal, v_has_product);
  v_total := v_subtotal + v_fee;

  insert into public.orders (
    id, customer_id, customer_name, customer_phone, wilaya, commune,
    delivery_address, delivery_latitude, delivery_longitude,
    notes, subtotal_dzd, delivery_fee_dzd, total_dzd, status
  )
  values (
    v_order_id, v_user_id, trim(p_customer_name), trim(p_customer_phone),
    p_wilaya, p_commune, trim(p_delivery_address), p_delivery_latitude, p_delivery_longitude,
    nullif(trim(coalesce(p_notes, '')), ''), v_subtotal, v_fee, v_total, 'new'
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
    'تم تسجيل طلبك الجديد',
    'New Order Placed',
    'تم تسجيل الطلب رقم ' || v_order_id || ' بنجاح (الدفع عند الاستلام).',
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
      'You received new order ' || v_order_id || ' from ' || trim(p_customer_name),
      'order',
      v_order_id
    );
  end loop;

  return v_order;
end;
$$;

-- 7. Secure Courier Roster & Order Assignment RPCs
create or replace function public.list_available_couriers(p_wilaya text default null)
returns table (
  id uuid,
  full_name text,
  phone text,
  wilaya text,
  commune text,
  vehicle_type text,
  is_available boolean
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required';
  end if;

  if not (
    public.is_admin()
    or exists (select 1 from public.stores s where s.owner_id = auth.uid())
  ) then
    raise exception 'Only merchants and administrators can view available couriers';
  end if;

  return query
  select
    p.id,
    p.full_name,
    p.phone,
    coalesce(c.wilaya, p.wilaya) as wilaya,
    coalesce(c.commune, p.commune) as commune,
    coalesce(c.vehicle_type, 'motorcycle') as vehicle_type,
    coalesce(c.is_available, true) as is_available
  from public.profiles p
  left join public.couriers c on c.id = p.id
  where p.role = 'courier'
    and (p_wilaya is null or p_wilaya = '' or coalesce(c.wilaya, p.wilaya) = p_wilaya)
  order by coalesce(c.is_available, true) desc, p.full_name asc;
end;
$$;

create or replace function public.assign_order_courier(
  p_order_id text,
  p_courier_id uuid
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_order public.orders;
  v_courier record;
begin
  if v_caller is null then
    raise exception 'Authentication required';
  end if;

  if not (public.is_admin() or public.merchant_has_order(p_order_id)) then
    raise exception 'Not authorized to assign a courier to this order';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found';
  end if;

  if v_order.status = 'cancelled' or v_order.status = 'delivered' then
    raise exception 'Cannot assign a courier to a cancelled or delivered order';
  end if;

  select p.id, p.full_name, p.phone
  into v_courier
  from public.profiles p
  where p.id = p_courier_id and p.role = 'courier';

  if not found then
    raise exception 'Selected user is not a registered courier';
  end if;

  update public.orders
  set
    courier_id = v_courier.id,
    courier_name = v_courier.full_name,
    courier_phone = v_courier.phone,
    assigned_by = v_caller,
    assigned_at = now()
  where id = p_order_id
  returning * into v_order;

  -- Notify assigned courier
  insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
  values (
    v_courier.id,
    'تم إسناد طلب توصيل جديد إليك: ' || p_order_id,
    'New Delivery Assigned: ' || p_order_id,
    'الزبون: ' || v_order.customer_name || ' — ' || v_order.commune || ' (' || v_order.delivery_address || ')',
    'Customer: ' || v_order.customer_name || ' — ' || v_order.commune || ' (' || v_order.delivery_address || ')',
    'order',
    p_order_id
  );

  -- Notify customer
  insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
  values (
    v_order.customer_id,
    'تم تعيين عامل توصيل لطلبك ' || p_order_id,
    'Courier Assigned to Order ' || p_order_id,
    'سيتولى عامل التوصيل ' || v_courier.full_name || ' توصيل طلبك قريباً.',
    'Courier ' || v_courier.full_name || ' has been assigned to deliver your order.',
    'order',
    p_order_id
  );

  return v_order;
end;
$$;

-- Safe customer cancellation RPC (only while order is 'new' or 'pending')
create or replace function public.cancel_customer_order(p_order_id text)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_order public.orders;
begin
  if v_caller is null then
    raise exception 'Authentication required';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id and customer_id = v_caller
  for update;

  if not found then
    raise exception 'Order not found';
  end if;

  if v_order.status not in ('new', 'pending') then
    raise exception 'Order can only be cancelled before merchant confirmation';
  end if;

  update public.orders
  set status = 'cancelled'
  where id = p_order_id
  returning * into v_order;

  return v_order;
end;
$$;

-- 8. Protect order integrity on updates & strictly scope courier permissions
create or replace function public.protect_order_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if public.is_admin() then
    return new;
  end if;

  -- Immutable commercial & identity columns for non-admins
  new.id := old.id;
  new.customer_id := old.customer_id;
  new.subtotal_dzd := old.subtotal_dzd;
  new.delivery_fee_dzd := old.delivery_fee_dzd;
  new.total_dzd := old.total_dzd;
  new.payment_method := old.payment_method;
  new.created_at := old.created_at;

  -- If caller is ONLY the assigned courier (not merchant on this order)
  if auth.uid() = old.courier_id and not public.merchant_has_order(old.id) then
    if new.status not in ('shipped', 'delivered') then
      raise exception 'Couriers may only update orders to Out for Delivery or Delivered';
    end if;
    new.courier_id := old.courier_id;
    new.courier_name := old.courier_name;
    new.courier_phone := old.courier_phone;
    new.assigned_by := old.assigned_by;
    new.assigned_at := old.assigned_at;
    new.customer_name := old.customer_name;
    new.customer_phone := old.customer_phone;
    new.wilaya := old.wilaya;
    new.commune := old.commune;
    new.delivery_address := old.delivery_address;
    new.delivery_latitude := old.delivery_latitude;
    new.delivery_longitude := old.delivery_longitude;
    new.notes := old.notes;
  end if;

  if new.status = 'shipped' and old.status is distinct from 'shipped' and new.picked_up_at is null then
    new.picked_up_at := now();
  end if;

  if new.status = 'delivered' and old.status is distinct from 'delivered' and new.delivered_at is null then
    new.delivered_at := now();
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_order_updates on public.orders;
create trigger trg_protect_order_updates
  before update on public.orders
  for each row execute function public.protect_order_updates();

-- 9. Localized Order Status Change Notifications (Customer + Merchant + Courier)
create or replace function public.order_status_label_ar(p_status text)
returns text
language sql
immutable
as $$
  select case p_status
    when 'new' then 'جديد'
    when 'pending' then 'بانتظار تأكيد التاجر'
    when 'confirmed' then 'مقبول'
    when 'preparing' then 'قيد التحضير'
    when 'ready' then 'جاهز'
    when 'shipped' then 'خرج للتوصيل'
    when 'delivered' then 'تم التسليم'
    when 'cancelled' then 'ملغى'
    else p_status
  end;
$$;

create or replace function public.order_status_label_en(p_status text)
returns text
language sql
immutable
as $$
  select case p_status
    when 'new' then 'New'
    when 'pending' then 'Awaiting Merchant Confirmation'
    when 'confirmed' then 'Accepted'
    when 'preparing' then 'Preparing'
    when 'ready' then 'Ready for Pickup'
    when 'shipped' then 'Out for Delivery'
    when 'delivered' then 'Delivered'
    when 'cancelled' then 'Cancelled'
    else p_status
  end;
$$;

create or replace function public.notify_order_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_label_ar text;
  v_label_en text;
  v_store_rec record;
begin
  if new.status is distinct from old.status then
    v_label_ar := public.order_status_label_ar(new.status);
    v_label_en := public.order_status_label_en(new.status);

    -- Notify customer
    insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
    values (
      new.customer_id,
      'تحديث حالة الطلب ' || new.id,
      'Order ' || new.id || ' Updated',
      'أصبحت حالة طلبك الآن: ' || v_label_ar,
      'Your order status is now: ' || v_label_en,
      'order',
      new.id
    );

    -- Notify assigned courier when order becomes ready or cancelled
    if new.courier_id is not null and new.status in ('ready', 'cancelled') then
      insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
      values (
        new.courier_id,
        'تحديث التوصيل للطلب ' || new.id,
        'Delivery Update for Order ' || new.id,
        'أصبحت حالة الطلب المسند إليك: ' || v_label_ar,
        'Assigned order status is now: ' || v_label_en,
        'order',
        new.id
      );
    end if;

    -- Notify merchants when courier marks order shipped/delivered or customer cancels
    if new.status in ('shipped', 'delivered', 'cancelled') then
      for v_store_rec in
        select distinct s.owner_id
        from public.order_items oi
        join public.stores s on s.id = oi.store_id
        where oi.order_id = new.id
          and s.owner_id is distinct from auth.uid()
      loop
        insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
        values (
          v_store_rec.owner_id,
          'تحديث حالة الطلب ' || new.id,
          'Order ' || new.id || ' Status Update',
          'تغيّرت حالة الطلب ' || new.id || ' إلى: ' || v_label_ar,
          'Order ' || new.id || ' status changed to: ' || v_label_en,
          'order',
          new.id
        );
      end loop;
    end if;
  end if;
  return new;
end;
$$;

-- 10. Strict RLS Policies on orders & order_items for Customer / Merchant / Assigned Courier / Admin
drop policy if exists "orders_select_participant_or_admin" on public.orders;
create policy "orders_select_participant_or_admin" on public.orders
  for select using (
    auth.uid() = customer_id
    or auth.uid() = courier_id
    or public.merchant_has_order(id)
    or public.is_admin()
  );

drop policy if exists "orders_update_merchant_or_admin" on public.orders;
drop policy if exists "orders_update_authorized_roles" on public.orders;
create policy "orders_update_authorized_roles" on public.orders
  for update using (
    public.merchant_has_order(id)
    or auth.uid() = courier_id
    or public.is_admin()
  )
  with check (
    public.merchant_has_order(id)
    or auth.uid() = courier_id
    or public.is_admin()
  );

drop policy if exists "order_items_select_participant_or_admin" on public.order_items;
create policy "order_items_select_participant_or_admin" on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (o.customer_id = auth.uid() or o.courier_id = auth.uid())
    )
    or public.owns_store(store_id)
    or public.is_admin()
  );
