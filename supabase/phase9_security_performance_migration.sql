-- ============================================================================
-- HANOUTI – حانوتي | Phase 9 Security, RLS & Performance Hardening Migration
-- Idempotent upgrade script for existing Supabase deployments.
-- ============================================================================

-- 1. PERFORMANCE COMPOSITE INDEXES
create index if not exists idx_orders_status_created
  on public.orders(status, created_at desc);

create index if not exists idx_complaints_user_created
  on public.complaints(user_id, created_at desc);

-- 2. HARDEN HELPER SECURITY FUNCTIONS
create or replace function public.can_submit_hanouti_review(
  p_item_type text,
  p_product_id uuid,
  p_service_id uuid,
  p_store_id uuid,
  p_order_id text
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select
    auth.uid() is not null
    and public.is_account_active()
    and p_order_id is not null
    and length(trim(p_order_id)) > 0
    and p_store_id is not null
    and not public.owns_store(p_store_id)
    and exists (
      select 1
      from public.orders o
      where o.id = p_order_id
        and o.customer_id = auth.uid()
        and o.status = 'delivered'
    )
    and (
      (
        p_item_type = 'product'
        and p_product_id is not null
        and p_service_id is null
        and exists (
          select 1
          from public.order_items oi
          where oi.order_id = p_order_id
            and oi.store_id = p_store_id
            and oi.item_type = 'product'
            and oi.product_id = p_product_id
        )
      )
      or
      (
        p_item_type = 'service'
        and p_service_id is not null
        and p_product_id is null
        and exists (
          select 1
          from public.order_items oi
          where oi.order_id = p_order_id
            and oi.store_id = p_store_id
            and oi.item_type = 'service'
            and oi.service_id = p_service_id
        )
      )
      or
      (
        p_item_type = 'store'
        and p_product_id is null
        and p_service_id is null
        and exists (
          select 1
          from public.order_items oi
          where oi.order_id = p_order_id
            and oi.store_id = p_store_id
        )
      )
    );
$$;

-- 3. HARDEN REVIEW TRIGGERS & URL VALIDATION
create or replace function public.prepare_review_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_author_name text;
  v_url text;
begin
  if v_caller is null then
    raise exception 'Authentication required to submit a review';
  end if;

  if not public.is_account_active() then
    raise exception 'Suspended accounts cannot submit reviews';
  end if;

  if not public.can_submit_hanouti_review(new.item_type, new.product_id, new.service_id, new.store_id, new.order_id) then
    raise exception 'Only customers with a delivered order containing this item or store may submit a verified review';
  end if;

  if new.rating < 1 or new.rating > 5 then
    raise exception 'Rating must be between 1 and 5 stars';
  end if;

  new.comment := trim(coalesce(new.comment, ''));
  if length(new.comment) < 3 then
    raise exception 'Review comment must contain at least 3 characters';
  end if;

  select full_name into v_author_name
  from public.profiles
  where id = v_caller;

  new.author_id := v_caller;
  new.author_name := coalesce(nullif(trim(v_author_name), ''), nullif(trim(new.author_name), ''), 'زبون حانوتي');
  new.is_verified_purchase := true;
  new.status := 'published';
  new.edit_count := 0;
  new.edited_at := null;
  new.moderation_note := null;
  new.moderated_by := null;
  new.moderated_at := null;
  new.updated_at := now();
  new.attachment_urls := coalesce(new.attachment_urls, '{}');

  if coalesce(array_length(new.attachment_urls, 1), 0) > 3 then
    raise exception 'Maximum 3 photos allowed per review';
  end if;

  foreach v_url in array new.attachment_urls loop
    if v_url is null or v_url !~* '^https?://' then
      raise exception 'Review photo URLs must use http(s) protocol';
    end if;
  end loop;

  return new;
end;
$$;

create or replace function public.protect_review_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_url text;
begin
  if public.is_admin() then
    new.id := old.id;
    new.item_type := old.item_type;
    new.product_id := old.product_id;
    new.service_id := old.service_id;
    new.store_id := old.store_id;
    new.order_id := old.order_id;
    new.author_id := old.author_id;
    new.author_name := old.author_name;
    new.rating := old.rating;
    new.comment := old.comment;
    new.attachment_urls := old.attachment_urls;
    new.is_verified_purchase := old.is_verified_purchase;
    new.edit_count := old.edit_count;
    new.edited_at := old.edited_at;
    new.created_at := old.created_at;
    new.updated_at := now();
    if new.status is distinct from old.status then
      new.moderated_by := auth.uid();
      new.moderated_at := now();
    end if;
    return new;
  end if;

  if auth.uid() is null or auth.uid() <> old.author_id then
    raise exception 'You are not authorized to edit this review';
  end if;

  if not public.is_account_active() then
    raise exception 'Suspended accounts cannot edit reviews';
  end if;

  if old.status <> 'published' then
    raise exception 'Moderated or hidden reviews cannot be edited';
  end if;

  if old.edit_count >= 3 then
    raise exception 'Maximum edit limit (3 edits) reached for this review';
  end if;

  if now() > (old.created_at + interval '7 days') then
    raise exception 'The 7-day edit window for this review has expired';
  end if;

  if new.rating < 1 or new.rating > 5 then
    raise exception 'Rating must be between 1 and 5 stars';
  end if;

  new.comment := trim(coalesce(new.comment, ''));
  if length(new.comment) < 3 then
    raise exception 'Review comment must contain at least 3 characters';
  end if;

  new.attachment_urls := coalesce(new.attachment_urls, '{}');
  if coalesce(array_length(new.attachment_urls, 1), 0) > 3 then
    raise exception 'Maximum 3 photos allowed per review';
  end if;

  foreach v_url in array new.attachment_urls loop
    if v_url is null or v_url !~* '^https?://' then
      raise exception 'Review photo URLs must use http(s) protocol';
    end if;
  end loop;

  new.id := old.id;
  new.item_type := old.item_type;
  new.product_id := old.product_id;
  new.service_id := old.service_id;
  new.store_id := old.store_id;
  new.order_id := old.order_id;
  new.author_id := old.author_id;
  new.author_name := old.author_name;
  new.is_verified_purchase := old.is_verified_purchase;
  new.status := old.status;
  new.moderation_note := old.moderation_note;
  new.moderated_by := old.moderated_by;
  new.moderated_at := old.moderated_at;
  new.created_at := old.created_at;
  new.edit_count := old.edit_count + 1;
  new.edited_at := now();
  new.updated_at := now();

  return new;
end;
$$;

create or replace function public.report_hanouti_review(
  p_review_id uuid,
  p_reason text,
  p_details text default ''
)
returns public.review_reports
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_review public.reviews;
  v_reporter_name text;
  v_report public.review_reports;
begin
  if v_caller is null then
    raise exception 'Authentication required to report a review';
  end if;

  if not public.is_account_active() then
    raise exception 'Suspended accounts cannot report reviews';
  end if;

  select * into v_review from public.reviews where id = p_review_id;
  if not found then
    raise exception 'Review not found';
  end if;

  if v_review.author_id = v_caller then
    raise exception 'You cannot report your own review';
  end if;

  if v_review.status <> 'published' then
    raise exception 'This review is already moderated';
  end if;

  if p_reason not in ('fake', 'spam', 'offensive', 'irrelevant', 'other') then
    raise exception 'Invalid report reason';
  end if;

  select full_name into v_reporter_name from public.profiles where id = v_caller;

  insert into public.review_reports (
    review_id, reporter_id, reporter_name, reason, details, status
  )
  values (
    p_review_id,
    v_caller,
    coalesce(nullif(trim(v_reporter_name), ''), 'مستخدم حانوتي'),
    p_reason,
    trim(coalesce(p_details, '')),
    'pending'
  )
  returning * into v_report;

  return v_report;
end;
$$;

-- 4. HARDEN COURIER LOOKUP, ASSIGNMENT, CANCELLATION & ORDER STATE MACHINE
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

  if not public.is_account_active() then
    raise exception 'Account is suspended';
  end if;

  if not (
    public.is_admin()
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'merchant')
  ) then
    raise exception 'Merchant or admin privileges required';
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
    and p.account_status = 'active'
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
  v_old_courier uuid;
begin
  if v_caller is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_account_active() then
    raise exception 'Suspended accounts cannot assign couriers';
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

  v_old_courier := v_order.courier_id;

  select p.id, p.full_name, p.phone
  into v_courier
  from public.profiles p
  where p.id = p_courier_id and p.role = 'courier' and p.account_status = 'active';

  if not found then
    raise exception 'Selected user is not an active registered courier';
  end if;

  perform set_config('hanouti.privileged_order_op', '1', true);

  update public.orders
  set
    courier_id = v_courier.id,
    courier_name = v_courier.full_name,
    courier_phone = v_courier.phone,
    assigned_by = v_caller,
    assigned_at = now()
  where id = p_order_id
  returning * into v_order;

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

  if public.is_admin() then
    perform public.log_admin_action(
      'assign_order_courier',
      'order',
      p_order_id,
      'إسناد الطلب ' || p_order_id || ' إلى المندوب ' || v_courier.full_name,
      'Assigned order ' || p_order_id || ' to courier ' || v_courier.full_name,
      null,
      jsonb_build_object('courier_id', v_old_courier),
      jsonb_build_object('courier_id', v_courier.id, 'courier_name', v_courier.full_name)
    );
  end if;

  return v_order;
end;
$$;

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

  if not public.is_account_active() then
    raise exception 'Suspended accounts cannot cancel orders directly';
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

  perform set_config('hanouti.privileged_order_op', '1', true);

  update public.orders
  set status = 'cancelled'
  where id = p_order_id
  returning * into v_order;

  return v_order;
end;
$$;

create or replace function public.protect_order_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_privileged_op text := coalesce(current_setting('hanouti.privileged_order_op', true), '');
begin
  if public.is_admin() or v_privileged_op = '1' then
    if new.status = 'shipped' and old.status is distinct from 'shipped' and new.picked_up_at is null then
      new.picked_up_at := now();
    end if;
    if new.status = 'delivered' and old.status is distinct from 'delivered' and new.delivered_at is null then
      new.delivered_at := now();
    end if;
    return new;
  end if;

  if not public.is_account_active() then
    raise exception 'Suspended accounts cannot modify orders';
  end if;

  if old.status in ('cancelled', 'delivered') and new.status is distinct from old.status then
    raise exception 'Completed or cancelled orders cannot be reopened';
  end if;

  -- Lock all immutable identity, financial, customer delivery, and courier assignment columns
  new.id := old.id;
  new.customer_id := old.customer_id;
  new.customer_name := old.customer_name;
  new.customer_phone := old.customer_phone;
  new.wilaya := old.wilaya;
  new.commune := old.commune;
  new.delivery_address := old.delivery_address;
  new.delivery_latitude := old.delivery_latitude;
  new.delivery_longitude := old.delivery_longitude;
  new.notes := old.notes;
  new.subtotal_dzd := old.subtotal_dzd;
  new.delivery_fee_dzd := old.delivery_fee_dzd;
  new.total_dzd := old.total_dzd;
  new.payment_method := old.payment_method;
  new.created_at := old.created_at;
  new.courier_id := old.courier_id;
  new.courier_name := old.courier_name;
  new.courier_phone := old.courier_phone;
  new.assigned_by := old.assigned_by;
  new.assigned_at := old.assigned_at;

  if auth.uid() = old.courier_id and not public.merchant_has_order(old.id) then
    if new.status not in ('shipped', 'delivered') then
      raise exception 'Couriers may only update orders to Out for Delivery or Delivered';
    end if;
    if new.status = 'shipped' and old.status not in ('confirmed', 'preparing', 'ready', 'shipped') then
      raise exception 'Order must be confirmed or ready before pickup';
    end if;
    if new.status = 'delivered' and old.status not in ('ready', 'shipped', 'delivered') then
      raise exception 'Order must be ready or out for delivery before marking delivered';
    end if;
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

-- 5. HARDEN COMPLAINT TRACKING LOOKUP (BLOCK TRIVIAL GUESSING)
create or replace function public.track_complaint(p_code text)
returns table (
  tracking_code text,
  category text,
  subject text,
  details text,
  status text,
  admin_note text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select tracking_code, category, subject, details, status, admin_note, created_at
  from public.complaints
  where length(trim(coalesce(p_code, ''))) >= 8
    and lower(complaints.tracking_code) = lower(trim(p_code))
  limit 1;
$$;

-- 6. HARDEN STORE & LISTING INSERT TRIGGERS (BLOCK RATING/VERIFICATION SPOOFING)
create or replace function public.protect_store_insert_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    new.is_verified := false;
    new.is_popular := false;
    new.rating := 0.0;
    new.review_count := 0;
    new.approval_status := 'approved';
    new.decision_reason := null;
    new.reviewed_by := null;
    new.reviewed_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_store_insert_columns on public.stores;
create trigger trg_protect_store_insert_columns
  before insert on public.stores
  for each row execute function public.protect_store_insert_columns();

create or replace function public.protect_listing_insert_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.price_dzd is null or new.price_dzd <= 0 then
    raise exception 'Listing price must be greater than zero';
  end if;
  if not public.is_admin() then
    new.rating := 0.0;
    new.review_count := 0;
    new.is_featured := false;
    new.moderation_status := 'approved';
    new.moderation_reason := null;
    new.moderated_by := null;
    new.moderated_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_product_insert_columns on public.products;
create trigger trg_protect_product_insert_columns
  before insert on public.products
  for each row execute function public.protect_listing_insert_columns();

drop trigger if exists trg_protect_service_insert_columns on public.services;
create trigger trg_protect_service_insert_columns
  before insert on public.services
  for each row execute function public.protect_listing_insert_columns();

-- 7. HARDEN PROFILE ISOLATION & RLS POLICIES FOR ACTIVE ACCOUNTS
create or replace function public.protect_profile_role_and_status()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_privileged_op text := coalesce(current_setting('hanouti.privileged_profile_op', true), '');
  v_super_count integer;
begin
  if v_privileged_op = '1' then
    return new;
  end if;

  if auth.uid() = old.id and not public.is_account_active() and not public.is_admin() then
    raise exception 'Suspended accounts cannot modify profile settings';
  end if;

  if old.role in ('admin', 'super_admin')
     and auth.uid() is distinct from old.id
     and not public.is_super_admin() then
    raise exception 'Only an active Super Admin can modify another administrator account';
  end if;

  new.id := old.id;
  new.email := old.email;
  new.created_at := old.created_at;

  if new.role is distinct from old.role then
    if not public.is_super_admin() then
      raise exception 'Only an active Super Admin can change account roles';
    end if;
    if old.role = 'super_admin' and new.role <> 'super_admin' then
      select count(*) into v_super_count
      from public.profiles
      where role = 'super_admin' and account_status = 'active' and id <> old.id;
      if v_super_count = 0 then
        raise exception 'Cannot demote the last active Super Admin';
      end if;
    end if;
  end if;

  if new.account_status is distinct from old.account_status
     or new.suspension_reason is distinct from old.suspension_reason
     or new.suspended_at is distinct from old.suspended_at
     or new.suspended_by is distinct from old.suspended_by then
    if not public.is_admin() then
      raise exception 'Administrator privileges required to modify account status';
    end if;
    if old.role in ('admin', 'super_admin') and not public.is_super_admin() then
      raise exception 'Only a Super Admin can modify administrator account status';
    end if;
    if old.role = 'super_admin' and new.account_status = 'suspended' then
      select count(*) into v_super_count
      from public.profiles
      where role = 'super_admin' and account_status = 'active' and id <> old.id;
      if v_super_count = 0 then
        raise exception 'Cannot suspend the last active Super Admin';
      end if;
    end if;
  end if;

  return new;
end;
$$;

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
  for update using (
    (auth.uid() = id and public.is_account_active())
    or public.is_admin()
  )
  with check (
    public.is_super_admin()
    or (auth.uid() = id and public.is_account_active() and role = public.current_user_role())
    or public.is_admin()
  );

drop policy if exists "customers_insert_own" on public.customers;
create policy "customers_insert_own" on public.customers
  for insert with check (auth.uid() = id and public.is_account_active());

drop policy if exists "customers_update_own" on public.customers;
create policy "customers_update_own" on public.customers
  for update using (auth.uid() = id and public.is_account_active())
  with check (auth.uid() = id and public.is_account_active());

drop policy if exists "merchants_insert_own" on public.merchants;
create policy "merchants_insert_own" on public.merchants
  for insert with check (
    auth.uid() = id
    and public.current_user_role() = 'merchant'
    and public.is_account_active()
  );

drop policy if exists "merchants_update_own_or_admin" on public.merchants;
create policy "merchants_update_own_or_admin" on public.merchants
  for update using ((auth.uid() = id and public.is_account_active()) or public.is_admin())
  with check ((auth.uid() = id and public.is_account_active()) or public.is_admin());

drop policy if exists "couriers_insert_own" on public.couriers;
create policy "couriers_insert_own" on public.couriers
  for insert with check (
    auth.uid() = id
    and public.current_user_role() = 'courier'
    and public.is_account_active()
  );

drop policy if exists "couriers_update_own_or_admin" on public.couriers;
create policy "couriers_update_own_or_admin" on public.couriers
  for update using ((auth.uid() = id and public.is_account_active()) or public.is_admin())
  with check ((auth.uid() = id and public.is_account_active()) or public.is_admin());

drop policy if exists "stores_insert_owner" on public.stores;
create policy "stores_insert_owner" on public.stores
  for insert with check (
    auth.uid() = owner_id
    and public.current_user_role() = 'merchant'
    and public.is_account_active()
  );

drop policy if exists "stores_update_owner_or_admin" on public.stores;
create policy "stores_update_owner_or_admin" on public.stores
  for update using ((auth.uid() = owner_id and public.is_account_active()) or public.is_admin())
  with check ((auth.uid() = owner_id and public.is_account_active()) or public.is_admin());

drop policy if exists "products_insert_owner" on public.products;
create policy "products_insert_owner" on public.products
  for insert with check (public.owns_store(store_id) and public.is_account_active());

drop policy if exists "products_update_owner_or_admin" on public.products;
create policy "products_update_owner_or_admin" on public.products
  for update using ((public.owns_store(store_id) and public.is_account_active()) or public.is_admin())
  with check ((public.owns_store(store_id) and public.is_account_active()) or public.is_admin());

drop policy if exists "products_delete_owner_or_admin" on public.products;
create policy "products_delete_owner_or_admin" on public.products
  for delete using ((public.owns_store(store_id) and public.is_account_active()) or public.is_admin());

drop policy if exists "services_insert_owner" on public.services;
create policy "services_insert_owner" on public.services
  for insert with check (public.owns_store(store_id) and public.is_account_active());

drop policy if exists "services_update_owner_or_admin" on public.services;
create policy "services_update_owner_or_admin" on public.services
  for update using ((public.owns_store(store_id) and public.is_account_active()) or public.is_admin())
  with check ((public.owns_store(store_id) and public.is_account_active()) or public.is_admin());

drop policy if exists "services_delete_owner_or_admin" on public.services;
create policy "services_delete_owner_or_admin" on public.services
  for delete using ((public.owns_store(store_id) and public.is_account_active()) or public.is_admin());

drop policy if exists "orders_update_authorized_roles" on public.orders;
create policy "orders_update_authorized_roles" on public.orders
  for update using (
    ((public.merchant_has_order(id) or auth.uid() = courier_id) and public.is_account_active())
    or public.is_admin()
  )
  with check (
    ((public.merchant_has_order(id) or auth.uid() = courier_id) and public.is_account_active())
    or public.is_admin()
  );

drop policy if exists "reviews_insert_verified_buyer" on public.reviews;
create policy "reviews_insert_verified_buyer" on public.reviews
  for insert to authenticated
  with check (
    auth.uid() = author_id
    and public.is_account_active()
    and public.can_submit_hanouti_review(item_type, product_id, service_id, store_id, order_id)
  );

drop policy if exists "reviews_update_author_or_admin" on public.reviews;
create policy "reviews_update_author_or_admin" on public.reviews
  for update to authenticated
  using (
    (auth.uid() = author_id and status = 'published' and public.is_account_active())
    or public.is_admin()
  )
  with check (
    (auth.uid() = author_id and status = 'published' and public.is_account_active())
    or public.is_admin()
  );

drop policy if exists "review_reports_insert_authenticated" on public.review_reports;
create policy "review_reports_insert_authenticated" on public.review_reports
  for insert to authenticated
  with check (
    auth.uid() = reporter_id
    and public.is_account_active()
    and exists (
      select 1 from public.reviews r
      where r.id = review_id
        and r.author_id <> auth.uid()
        and r.status = 'published'
    )
  );

-- 8. HARDEN MESSAGING RPCs FOR ACTIVE ACCOUNTS
create or replace function public.open_hanouti_thread(
  p_store_id uuid,
  p_subject text default '',
  p_listing_type text default null,
  p_listing_id uuid default null,
  p_order_id text default null,
  p_customer_id uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_store record;
  v_customer_id uuid;
  v_customer_name text;
  v_listing_type text := nullif(trim(coalesce(p_listing_type, '')), '');
  v_listing_title_ar text := null;
  v_listing_title_en text := null;
  v_order_id text := nullif(trim(coalesce(p_order_id, '')), '');
  v_subject text := trim(coalesce(p_subject, ''));
  v_thread_id uuid;
begin
  if v_caller is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_account_active() then
    raise exception 'Suspended accounts cannot open conversations';
  end if;

  select id, owner_id, name_ar, name_en
  into v_store
  from public.stores
  where id = p_store_id;

  if not found then
    raise exception 'Store not found';
  end if;

  if v_store.owner_id = v_caller and p_customer_id is not null and p_customer_id <> v_caller then
    v_customer_id := p_customer_id;

    if v_order_id is not null then
      if not exists (
        select 1
        from public.orders o
        join public.order_items oi on oi.order_id = o.id
        where o.id = v_order_id
          and o.customer_id = v_customer_id
          and oi.store_id = p_store_id
      ) then
        raise exception 'Order does not connect this customer and store';
      end if;
    elsif not exists (
      select 1
      from public.message_threads th
      where th.customer_id = v_customer_id and th.store_id = p_store_id
    ) then
      raise exception 'Merchants can initiate threads with customers who have an order or existing conversation';
    end if;
  else
    if v_store.owner_id = v_caller then
      raise exception 'Cannot start a customer chat thread with your own store';
    end if;
    v_customer_id := v_caller;
  end if;

  select full_name into v_customer_name
  from public.profiles
  where id = v_customer_id;

  if v_customer_name is null or trim(v_customer_name) = '' then
    v_customer_name := 'زبون حانوتي';
  end if;

  if v_order_id is not null then
    if not exists (
      select 1
      from public.orders o
      join public.order_items oi on oi.order_id = o.id
      where o.id = v_order_id
        and o.customer_id = v_customer_id
        and oi.store_id = p_store_id
    ) then
      raise exception 'Invalid order reference for this conversation';
    end if;
    if v_subject = '' then
      v_subject := 'بخصوص الطلب ' || v_order_id;
    end if;
  end if;

  if p_listing_id is not null and v_order_id is null then
    if v_listing_type not in ('product', 'service') then
      raise exception 'Invalid listing type';
    end if;

    if v_listing_type = 'product' then
      select title_ar, title_en
      into v_listing_title_ar, v_listing_title_en
      from public.products
      where id = p_listing_id and store_id = p_store_id;
    else
      select title_ar, title_en
      into v_listing_title_ar, v_listing_title_en
      from public.services
      where id = p_listing_id and store_id = p_store_id;
    end if;

    if not found then
      raise exception 'Referenced product or service does not belong to this store';
    end if;

    if v_subject = '' then
      v_subject := v_listing_title_ar;
    end if;
  else
    v_listing_type := null;
  end if;

  if v_subject = '' then
    v_subject := 'استفسار مباشر — ' || v_store.name_ar;
  end if;

  if v_order_id is not null then
    select id into v_thread_id
    from public.message_threads
    where customer_id = v_customer_id
      and store_id = p_store_id
      and order_id = v_order_id
    limit 1;
  elsif p_listing_id is not null then
    select id into v_thread_id
    from public.message_threads
    where customer_id = v_customer_id
      and store_id = p_store_id
      and listing_id = p_listing_id
      and order_id is null
    limit 1;
  else
    select id into v_thread_id
    from public.message_threads
    where customer_id = v_customer_id
      and store_id = p_store_id
      and listing_id is null
      and order_id is null
    limit 1;
  end if;

  if v_thread_id is not null then
    return v_thread_id;
  end if;

  insert into public.message_threads (
    customer_id,
    customer_name,
    store_id,
    subject,
    listing_type,
    listing_id,
    listing_title_ar,
    listing_title_en,
    order_id
  )
  values (
    v_customer_id,
    v_customer_name,
    p_store_id,
    v_subject,
    v_listing_type,
    case when v_order_id is null then p_listing_id else null end,
    v_listing_title_ar,
    v_listing_title_en,
    v_order_id
  )
  returning id into v_thread_id;

  return v_thread_id;
end;
$$;

create or replace function public.mark_thread_messages_read(p_thread_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_updated integer := 0;
begin
  if v_caller is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_account_active() then
    raise exception 'Suspended accounts cannot modify message state';
  end if;

  if not public.can_access_thread(p_thread_id) then
    raise exception 'Not authorized to access this conversation';
  end if;

  update public.messages
  set is_read = true,
      read_at = coalesce(read_at, now())
  where thread_id = p_thread_id
    and sender_id <> v_caller
    and is_read = false;

  get diagnostics v_updated = row_count;

  update public.notifications
  set is_read = true
  where user_id = v_caller
    and type = 'message'
    and reference_id = p_thread_id::text
    and is_read = false;

  return v_updated;
end;
$$;

-- 9. HARDEN STORAGE BUCKET RLS POLICIES (ACTIVE ACCOUNTS + MERCHANT ROLE)
drop policy if exists "hanouti_products_merchant_insert" on storage.objects;
create policy "hanouti_products_merchant_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'hanouti-products'
    and public.is_account_active()
    and public.current_user_role() = 'merchant'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (select 1 from public.stores s where s.owner_id = auth.uid())
  );

drop policy if exists "hanouti_products_merchant_update" on storage.objects;
create policy "hanouti_products_merchant_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'hanouti-products'
    and public.is_account_active()
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'hanouti-products'
    and public.is_account_active()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "hanouti_products_merchant_delete" on storage.objects;
create policy "hanouti_products_merchant_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'hanouti-products'
    and public.is_account_active()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "hanouti_chat_attachments_insert_participant" on storage.objects;
create policy "hanouti_chat_attachments_insert_participant" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'hanouti-chat-attachments'
    and public.is_account_active()
    and (storage.foldername(name))[2] = auth.uid()::text
    and exists (
      select 1 from public.message_threads th
      where th.id::text = (storage.foldername(name))[1]
        and (th.customer_id = auth.uid() or public.owns_store(th.store_id))
    )
  );

drop policy if exists "hanouti_reviews_verified_buyer_insert" on storage.objects;
create policy "hanouti_reviews_verified_buyer_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'hanouti-reviews'
    and public.is_account_active()
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.orders o
      where o.customer_id = auth.uid()
        and o.status = 'delivered'
    )
  );

-- 10. REVOKE DIRECT RPC ACCESS TO INTERNAL AUDIT/RATING/TRIGGER FUNCTIONS
revoke all on function public.log_admin_action(text, text, text, text, text, text, jsonb, jsonb, uuid, text, text) from public, anon, authenticated;
revoke all on function public.recalculate_target_ratings(text, uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.sync_review_ratings() from public, anon, authenticated;
revoke all on function public.prepare_review_insert() from public, anon, authenticated;
revoke all on function public.protect_review_updates() from public, anon, authenticated;
revoke all on function public.protect_order_updates() from public, anon, authenticated;
revoke all on function public.restore_inventory_on_order_cancel() from public, anon, authenticated;
revoke all on function public.protect_store_privileged_columns() from public, anon, authenticated;
revoke all on function public.protect_store_insert_columns() from public, anon, authenticated;
revoke all on function public.protect_listing_insert_columns() from public, anon, authenticated;
revoke all on function public.protect_message_columns() from public, anon, authenticated;
revoke all on function public.on_message_inserted_notify() from public, anon, authenticated;
revoke all on function public.protect_profile_role_and_status() from public, anon, authenticated;
revoke all on function public.protect_listing_moderation_columns() from public, anon, authenticated;
