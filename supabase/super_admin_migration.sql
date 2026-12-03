-- ============================================================================
-- HANOUTI – حانوتي | Phase 8: Central Super Admin Dashboard, RBAC & Audit Logs
-- Non-destructive idempotent migration preserving Phases 1–7
-- ============================================================================

-- 1. EXTEND PROFILES WITH SUPER_ADMIN ROLE & ACCOUNT SUSPENSION STATUS
alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('customer', 'merchant', 'courier', 'admin', 'super_admin'));

alter table public.profiles
  add column if not exists account_status text not null default 'active';

alter table public.profiles
  drop constraint if exists profiles_account_status_check;

alter table public.profiles
  add constraint profiles_account_status_check
  check (account_status in ('active', 'suspended'));

alter table public.profiles
  add column if not exists suspension_reason text,
  add column if not exists suspended_at timestamptz,
  add column if not exists suspended_by uuid references public.profiles(id) on delete set null;

create index if not exists idx_profiles_role_status
  on public.profiles(role, account_status, created_at desc);

-- 2. EXTEND MERCHANTS & STORES WITH APPROVAL & DECISION REASON WORKFLOW
alter table public.merchants
  add column if not exists approval_status text not null default 'approved',
  add column if not exists decision_reason text,
  add column if not exists reviewed_by uuid references public.profiles(id) on delete set null,
  add column if not exists reviewed_at timestamptz;

alter table public.merchants
  drop constraint if exists merchants_approval_status_check;

alter table public.merchants
  add constraint merchants_approval_status_check
  check (approval_status in ('pending', 'approved', 'rejected', 'suspended'));

alter table public.stores
  add column if not exists approval_status text not null default 'approved',
  add column if not exists decision_reason text,
  add column if not exists reviewed_by uuid references public.profiles(id) on delete set null,
  add column if not exists reviewed_at timestamptz;

alter table public.stores
  drop constraint if exists stores_approval_status_check;

alter table public.stores
  add constraint stores_approval_status_check
  check (approval_status in ('pending', 'approved', 'rejected', 'suspended'));

create index if not exists idx_stores_approval_status
  on public.stores(approval_status, is_active, created_at desc);

-- 3. EXTEND PRODUCTS & SERVICES WITH LISTING MODERATION WORKFLOW
alter table public.products
  add column if not exists moderation_status text not null default 'approved',
  add column if not exists moderation_reason text,
  add column if not exists moderated_by uuid references public.profiles(id) on delete set null,
  add column if not exists moderated_at timestamptz;

alter table public.products
  drop constraint if exists products_moderation_status_check;

alter table public.products
  add constraint products_moderation_status_check
  check (moderation_status in ('pending', 'approved', 'hidden', 'rejected'));

create index if not exists idx_products_moderation_status
  on public.products(moderation_status, is_active, created_at desc);

alter table public.services
  add column if not exists moderation_status text not null default 'approved',
  add column if not exists moderation_reason text,
  add column if not exists moderated_by uuid references public.profiles(id) on delete set null,
  add column if not exists moderated_at timestamptz;

alter table public.services
  drop constraint if exists services_moderation_status_check;

alter table public.services
  add constraint services_moderation_status_check
  check (moderation_status in ('pending', 'approved', 'hidden', 'rejected'));

create index if not exists idx_services_moderation_status
  on public.services(moderation_status, is_active, created_at desc);

-- 4. CATEGORIES MANAGEMENT TABLE (Real DB-backed Marketplace Sections)
create table if not exists public.categories (
  id text primary key,
  name_ar text not null,
  name_fr text not null default '',
  name_en text not null,
  scope text not null default 'all' check (scope in ('all', 'product', 'service')),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_categories_sort
  on public.categories(is_active, sort_order asc, id asc);

insert into public.categories (id, name_ar, name_fr, name_en, scope, is_active, sort_order)
values
  ('produce', 'المنتجات المحلية والغذائية', 'Produits locaux & Alimentation', 'Local Produce & Food', 'product', true, 1),
  ('crafts', 'الحرف والمنزل', 'Artisanat & Maison', 'Artisan & Home', 'product', true, 2),
  ('tech', 'الإلكترونيات والتقنية', 'Électronique & Tech', 'Electronics & Tech', 'product', true, 3),
  ('fashion', 'الألبسة والأناقة', 'Mode & Vêtements', 'Fashion & Apparel', 'product', true, 4),
  ('beauty', 'العطور والعناية', 'Parfums & Soins', 'Fragrance & Care', 'product', true, 5),
  ('services', 'الخدمات المحلية', 'Services locaux', 'Local Services', 'service', true, 6),
  ('home-maintenance', 'الصيانة والتصليح', 'Maintenance & Réparation', 'Maintenance & Repair', 'service', true, 7),
  ('delivery-transport', 'التوصيل والنقل', 'Livraison & Transport', 'Delivery & Transport', 'service', true, 8)
on conflict (id) do nothing;

-- 5. IMMUTABLE ADMIN AUDIT LOGS
create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text not null,
  actor_role text not null,
  action text not null,
  entity_type text not null check (
    entity_type in (
      'user',
      'store',
      'product',
      'service',
      'order',
      'review',
      'review_report',
      'category',
      'complaint',
      'system'
    )
  ),
  entity_id text not null,
  summary_ar text not null,
  summary_en text not null,
  reason text,
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_admin_audit_logs_created
  on public.admin_audit_logs(created_at desc);

create index if not exists idx_admin_audit_logs_entity
  on public.admin_audit_logs(entity_type, entity_id, created_at desc);

-- 6. STRICT SECURITY HELPER FUNCTIONS (DB-ENFORCED RBAC)
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('admin', 'super_admin')
      and account_status = 'active'
  );
$$;

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role = 'super_admin'
      and account_status = 'active'
  );
$$;

create or replace function public.is_account_active()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and account_status = 'active'
  );
$$;

create or replace function public.log_admin_action(
  p_action text,
  p_entity_type text,
  p_entity_id text,
  p_summary_ar text,
  p_summary_en text,
  p_reason text default null,
  p_before jsonb default null,
  p_after jsonb default null,
  p_actor_id uuid default null,
  p_actor_name text default null,
  p_actor_role text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := coalesce(p_actor_id, auth.uid());
  v_actor_name text := p_actor_name;
  v_actor_role text := p_actor_role;
begin
  if v_actor_id is not null and (v_actor_name is null or v_actor_role is null) then
    select full_name, role
    into v_actor_name, v_actor_role
    from public.profiles
    where id = v_actor_id;
  end if;

  insert into public.admin_audit_logs (
    actor_id,
    actor_name,
    actor_role,
    action,
    entity_type,
    entity_id,
    summary_ar,
    summary_en,
    reason,
    before_state,
    after_state
  )
  values (
    v_actor_id,
    coalesce(nullif(trim(v_actor_name), ''), 'System Owner'),
    coalesce(nullif(trim(v_actor_role), ''), 'system'),
    p_action,
    p_entity_type,
    p_entity_id,
    p_summary_ar,
    p_summary_en,
    nullif(trim(coalesce(p_reason, '')), ''),
    p_before,
    p_after
  );
end;
$$;

-- 7. HARDEN PROFILES & PRIVILEGED COLUMN PROTECTION TRIGGERS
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

  -- Block direct tampering of immutable columns
  new.id := old.id;
  new.email := old.email;
  new.created_at := old.created_at;

  -- Role changes are strictly restricted to active super_admin (or bootstrap RPC)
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

  -- Account suspension changes are restricted to admins (and only super_admin can touch admin/super_admin)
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

drop trigger if exists trg_protect_profile_role_and_status on public.profiles;
create trigger trg_protect_profile_role_and_status
  before update on public.profiles
  for each row execute function public.protect_profile_role_and_status();

-- Ensure handle_new_user strictly clamps signup roles to public roles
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

  insert into public.profiles (id, role, account_status, full_name, email, phone, wilaya, commune, preferred_language)
  values (new.id, v_role, 'active', v_full_name, new.email, v_phone, v_wilaya, v_commune, v_lang)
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

-- Protect store privileged moderation fields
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
    new.approval_status := old.approval_status;
    new.decision_reason := old.decision_reason;
    new.reviewed_by := old.reviewed_by;
    new.reviewed_at := old.reviewed_at;
    if old.approval_status in ('rejected', 'suspended') then
      new.is_active := false;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_store_privileged_columns on public.stores;
create trigger trg_protect_store_privileged_columns
  before update on public.stores
  for each row execute function public.protect_store_privileged_columns();

-- Protect product/service moderation columns so merchants cannot override admin hide/reject
create or replace function public.protect_listing_moderation_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    new.store_id := old.store_id;
    new.rating := old.rating;
    new.review_count := old.review_count;
    new.moderation_status := old.moderation_status;
    new.moderation_reason := old.moderation_reason;
    new.moderated_by := old.moderated_by;
    new.moderated_at := old.moderated_at;
    if old.moderation_status in ('hidden', 'rejected') then
      new.is_active := false;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_product_moderation_columns on public.products;
create trigger trg_protect_product_moderation_columns
  before update on public.products
  for each row execute function public.protect_listing_moderation_columns();

drop trigger if exists trg_protect_service_moderation_columns on public.services;
create trigger trg_protect_service_moderation_columns
  before update on public.services
  for each row execute function public.protect_listing_moderation_columns();

-- 8. TRUSTED OUT-OF-BAND FIRST SUPER ADMIN BOOTSTRAP
-- Can ONLY be executed by Supabase SQL Editor (postgres) or server service_role.
-- Revoked from PUBLIC, anon, and authenticated so no web user can ever invoke it.
-- Automatically locks once any super_admin exists.
create or replace function public.bootstrap_first_super_admin(p_target_email text)
returns public.profiles
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_clean_email text := lower(trim(coalesce(p_target_email, '')));
  v_auth_user record;
  v_profile public.profiles;
  v_existing_super integer;
begin
  if v_clean_email = '' then
    raise exception 'Target email is required';
  end if;

  select count(*) into v_existing_super
  from public.profiles
  where role = 'super_admin';

  if v_existing_super > 0 then
    raise exception 'Bootstrap locked: a super_admin account already exists';
  end if;

  select id, email, raw_user_meta_data
  into v_auth_user
  from auth.users
  where lower(email) = v_clean_email
  limit 1;

  if not found then
    raise exception 'No registered auth user found for email: %', v_clean_email;
  end if;

  perform set_config('hanouti.privileged_profile_op', '1', true);

  insert into public.profiles (
    id, role, account_status, full_name, email, phone, wilaya, commune, preferred_language
  )
  values (
    v_auth_user.id,
    'super_admin',
    'active',
    coalesce(nullif(trim(v_auth_user.raw_user_meta_data->>'full_name'), ''), split_part(v_clean_email, '@', 1)),
    v_clean_email,
    coalesce(v_auth_user.raw_user_meta_data->>'phone', ''),
    coalesce(nullif(v_auth_user.raw_user_meta_data->>'wilaya', ''), '02 - الشلف'),
    coalesce(nullif(v_auth_user.raw_user_meta_data->>'commune', ''), 'الشلف وسط'),
    'ar'
  )
  on conflict (id) do update
  set
    role = 'super_admin',
    account_status = 'active',
    suspension_reason = null,
    suspended_at = null,
    suspended_by = null
  returning * into v_profile;

  perform public.log_admin_action(
    'bootstrap_super_admin',
    'user',
    v_profile.id::text,
    'تفعيل أول حساب مدير عام للمنصة (' || v_profile.email || ')',
    'Bootstrapped first platform Super Admin (' || v_profile.email || ')',
    'Initial out-of-band Supabase owner setup',
    null,
    jsonb_build_object('role', 'super_admin', 'email', v_profile.email),
    v_profile.id,
    v_profile.full_name,
    'super_admin'
  );

  return v_profile;
end;
$$;

revoke all on function public.bootstrap_first_super_admin(text) from public;
revoke all on function public.bootstrap_first_super_admin(text) from anon;
revoke all on function public.bootstrap_first_super_admin(text) from authenticated;

-- 9. AUDITED SUPER ADMIN & ADMIN MANAGEMENT RPCs
create or replace function public.admin_get_platform_stats(
  p_from timestamptz default null,
  p_to timestamptz default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;

  select jsonb_build_object(
    'customersTotal', (select count(*) from public.profiles where role = 'customer' and (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)),
    'customersSuspended', (select count(*) from public.profiles where role = 'customer' and account_status = 'suspended'),
    'merchantsTotal', (select count(*) from public.profiles where role = 'merchant' and (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)),
    'couriersTotal', (select count(*) from public.profiles where role = 'courier' and (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)),
    'adminsTotal', (select count(*) from public.profiles where role in ('admin', 'super_admin')),
    'storesTotal', (select count(*) from public.stores where (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)),
    'storesPending', (select count(*) from public.stores where approval_status = 'pending'),
    'storesApproved', (select count(*) from public.stores where approval_status = 'approved' and is_active = true),
    'storesSuspendedOrRejected', (select count(*) from public.stores where approval_status in ('suspended', 'rejected')),
    'productsTotal', (select count(*) from public.products where (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)),
    'servicesTotal', (select count(*) from public.services where (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)),
    'listingsHiddenOrRejected', (
      (select count(*) from public.products where moderation_status in ('hidden', 'rejected')) +
      (select count(*) from public.services where moderation_status in ('hidden', 'rejected'))
    ),
    'ordersTotal', (select count(*) from public.orders where (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)),
    'ordersDelivered', (select count(*) from public.orders where status = 'delivered' and (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)),
    'ordersCancelled', (select count(*) from public.orders where status = 'cancelled' and (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)),
    'ordersActive', (select count(*) from public.orders where status not in ('delivered', 'cancelled') and (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)),
    'grossSalesDzd', coalesce((select sum(total_dzd) from public.orders where status <> 'cancelled' and (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)), 0),
    'deliveredSalesDzd', coalesce((select sum(total_dzd) from public.orders where status = 'delivered' and (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)), 0),
    'pendingReviewReports', (select count(*) from public.review_reports where status = 'pending'),
    'openComplaints', (select count(*) from public.complaints where status <> 'resolved'),
    'categoriesActive', (select count(*) from public.categories where is_active = true)
  ) into v_result;

  return v_result;
end;
$$;

create or replace function public.admin_set_user_status(
  p_user_id uuid,
  p_status text,
  p_reason text default ''
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_target public.profiles;
  v_updated public.profiles;
  v_reason text := trim(coalesce(p_reason, ''));
  v_super_count integer;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;

  if p_status not in ('active', 'suspended') then
    raise exception 'Invalid account status';
  end if;

  if p_status = 'suspended' and length(v_reason) < 3 then
    raise exception 'A clear reason (min 3 characters) is required when suspending an account';
  end if;

  select * into v_target from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'User profile not found';
  end if;

  if v_target.id = v_caller and p_status = 'suspended' then
    raise exception 'You cannot suspend your own administrator account';
  end if;

  if v_target.role in ('admin', 'super_admin') and not public.is_super_admin() then
    raise exception 'Only a Super Admin can manage administrator accounts';
  end if;

  if v_target.role = 'super_admin' and p_status = 'suspended' then
    select count(*) into v_super_count
    from public.profiles
    where role = 'super_admin' and account_status = 'active' and id <> v_target.id;
    if v_super_count = 0 then
      raise exception 'Cannot suspend the last active Super Admin';
    end if;
  end if;

  perform set_config('hanouti.privileged_profile_op', '1', true);

  update public.profiles
  set
    account_status = p_status,
    suspension_reason = case when p_status = 'suspended' then v_reason else null end,
    suspended_at = case when p_status = 'suspended' then now() else null end,
    suspended_by = case when p_status = 'suspended' then v_caller else null end
  where id = p_user_id
  returning * into v_updated;

  -- If merchant suspended/reactivated, sync store visibility appropriately
  if v_target.role = 'merchant' then
    if p_status = 'suspended' then
      update public.stores
      set
        approval_status = 'suspended',
        is_active = false,
        decision_reason = v_reason,
        reviewed_by = v_caller,
        reviewed_at = now()
      where owner_id = p_user_id;
    end if;
  end if;

  insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
  values (
    p_user_id,
    case when p_status = 'suspended' then 'تم تعليق حسابك مؤقتاً' else 'تم إعادة تفعيل حسابك' end,
    case when p_status = 'suspended' then 'Account Suspended' else 'Account Reactivated' end,
    case when p_status = 'suspended'
      then 'تم تعطيل الحساب من طرف الإدارة. السبب: ' || v_reason
      else 'تمت إعادة تفعيل حسابك في منصة حانوتي بنجاح.'
    end,
    case when p_status = 'suspended'
      then 'Your account was suspended by administration. Reason: ' || v_reason
      else 'Your HANOUTI account has been reactivated.'
    end,
    'system',
    p_user_id::text
  );

  perform public.log_admin_action(
    case when p_status = 'suspended' then 'suspend_user' else 'reactivate_user' end,
    'user',
    p_user_id::text,
    case when p_status = 'suspended'
      then 'تعليق حساب ' || v_target.full_name || ' (' || v_target.email || ')'
      else 'إعادة تفعيل حساب ' || v_target.full_name || ' (' || v_target.email || ')'
    end,
    case when p_status = 'suspended'
      then 'Suspended user ' || v_target.full_name || ' (' || v_target.email || ')'
      else 'Reactivated user ' || v_target.full_name || ' (' || v_target.email || ')'
    end,
    v_reason,
    jsonb_build_object('account_status', v_target.account_status),
    jsonb_build_object('account_status', v_updated.account_status)
  );

  return v_updated;
end;
$$;

create or replace function public.admin_set_user_role(
  p_user_id uuid,
  p_new_role text,
  p_reason text default ''
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_target public.profiles;
  v_updated public.profiles;
  v_reason text := trim(coalesce(p_reason, ''));
  v_super_count integer;
begin
  if not public.is_super_admin() then
    raise exception 'Super Admin privileges required to change user roles';
  end if;

  if p_new_role not in ('customer', 'merchant', 'courier', 'admin', 'super_admin') then
    raise exception 'Invalid target role';
  end if;

  select * into v_target from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'User profile not found';
  end if;

  if v_target.role = 'super_admin' and p_new_role <> 'super_admin' then
    select count(*) into v_super_count
    from public.profiles
    where role = 'super_admin' and account_status = 'active' and id <> v_target.id;
    if v_super_count = 0 then
      raise exception 'Cannot demote the last active Super Admin';
    end if;
  end if;

  perform set_config('hanouti.privileged_profile_op', '1', true);

  update public.profiles
  set role = p_new_role
  where id = p_user_id
  returning * into v_updated;

  if p_new_role = 'customer' then
    insert into public.customers (id, default_wilaya, default_commune)
    values (p_user_id, v_target.wilaya, v_target.commune)
    on conflict (id) do nothing;
  elsif p_new_role = 'courier' then
    insert into public.couriers (id, wilaya, commune, is_available)
    values (p_user_id, v_target.wilaya, v_target.commune, true)
    on conflict (id) do nothing;
  elsif p_new_role = 'merchant' then
    insert into public.merchants (id, business_phone)
    values (p_user_id, v_target.phone)
    on conflict (id) do nothing;
  end if;

  insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
  values (
    p_user_id,
    'تحديث صلاحيات الحساب',
    'Account Role Updated',
    'تم تحديث دور حسابك في حانوتي إلى: ' || p_new_role,
    'Your HANOUTI account role has been updated to: ' || p_new_role,
    'system',
    p_user_id::text
  );

  perform public.log_admin_action(
    'change_user_role',
    'user',
    p_user_id::text,
    'تغيير صلاحية ' || v_target.full_name || ' من ' || v_target.role || ' إلى ' || p_new_role,
    'Changed role for ' || v_target.full_name || ' from ' || v_target.role || ' to ' || p_new_role,
    coalesce(nullif(v_reason, ''), 'Super Admin RBAC update'),
    jsonb_build_object('role', v_target.role),
    jsonb_build_object('role', p_new_role)
  );

  return v_updated;
end;
$$;

create or replace function public.admin_review_store(
  p_store_id uuid,
  p_decision text,
  p_reason text default ''
)
returns public.stores
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_store public.stores;
  v_updated public.stores;
  v_reason text := trim(coalesce(p_reason, ''));
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;

  if p_decision not in ('pending', 'approved', 'rejected', 'suspended') then
    raise exception 'Invalid store approval decision';
  end if;

  if p_decision in ('rejected', 'suspended') and length(v_reason) < 3 then
    raise exception 'A clear decision reason (min 3 characters) is required when rejecting or suspending a store';
  end if;

  select * into v_store from public.stores where id = p_store_id for update;
  if not found then
    raise exception 'Store not found';
  end if;

  update public.stores
  set
    approval_status = p_decision,
    is_verified = case when p_decision = 'approved' then true when p_decision in ('rejected', 'suspended') then false else is_verified end,
    is_active = (p_decision = 'approved'),
    decision_reason = nullif(v_reason, ''),
    reviewed_by = v_caller,
    reviewed_at = now()
  where id = p_store_id
  returning * into v_updated;

  update public.merchants
  set
    approval_status = p_decision,
    is_approved = (p_decision = 'approved'),
    decision_reason = nullif(v_reason, ''),
    reviewed_by = v_caller,
    reviewed_at = now()
  where id = v_store.owner_id;

  insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
  values (
    v_store.owner_id,
    case p_decision
      when 'approved' then 'تم اعتماد متجرك: ' || v_store.name_ar
      when 'rejected' then 'تم رفض طلب اعتماد متجرك: ' || v_store.name_ar
      when 'suspended' then 'تم تعليق متجرك مؤقتاً: ' || v_store.name_ar
      else 'متجرك قيد المراجعة: ' || v_store.name_ar
    end,
    case p_decision
      when 'approved' then 'Store Approved: ' || coalesce(nullif(v_store.name_en, ''), v_store.name_ar)
      when 'rejected' then 'Store Rejected: ' || coalesce(nullif(v_store.name_en, ''), v_store.name_ar)
      when 'suspended' then 'Store Suspended: ' || coalesce(nullif(v_store.name_en, ''), v_store.name_ar)
      else 'Store Under Review: ' || coalesce(nullif(v_store.name_en, ''), v_store.name_ar)
    end,
    case
      when v_reason <> '' then 'قرار الإدارة: ' || v_reason
      when p_decision = 'approved' then 'أصبح متجرك معتمداً ونشطاً في سوق حانوتي الشلف.'
      else 'تم تحديث حالة مراجعة المتجر من طرف الإدارة.'
    end,
    case
      when v_reason <> '' then 'Admin note: ' || v_reason
      when p_decision = 'approved' then 'Your store is now verified and active on HANOUTI Chlef.'
      else 'Store review status updated by platform administration.'
    end,
    'system',
    v_store.id::text
  );

  perform public.log_admin_action(
    'review_store_' || p_decision,
    'store',
    p_store_id::text,
    'مراجعة متجر "' || v_store.name_ar || '" -> ' || p_decision,
    'Reviewed store "' || coalesce(nullif(v_store.name_en, ''), v_store.name_ar) || '" -> ' || p_decision,
    v_reason,
    jsonb_build_object('approval_status', v_store.approval_status, 'is_verified', v_store.is_verified, 'is_active', v_store.is_active),
    jsonb_build_object('approval_status', v_updated.approval_status, 'is_verified', v_updated.is_verified, 'is_active', v_updated.is_active)
  );

  return v_updated;
end;
$$;

create or replace function public.admin_moderate_listing(
  p_item_type text,
  p_item_id uuid,
  p_status text,
  p_reason text default ''
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_reason text := trim(coalesce(p_reason, ''));
  v_store_id uuid;
  v_owner_id uuid;
  v_title_ar text;
  v_title_en text;
  v_old_status text;
  v_old_active boolean;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;

  if p_item_type not in ('product', 'service') then
    raise exception 'Invalid listing type';
  end if;

  if p_status not in ('approved', 'hidden', 'rejected') then
    raise exception 'Invalid moderation status';
  end if;

  if p_status in ('hidden', 'rejected') and length(v_reason) < 3 then
    raise exception 'Please provide a clear moderation reason (min 3 characters)';
  end if;

  if p_item_type = 'product' then
    select p.store_id, s.owner_id, p.title_ar, p.title_en, p.moderation_status, p.is_active
    into v_store_id, v_owner_id, v_title_ar, v_title_en, v_old_status, v_old_active
    from public.products p
    join public.stores s on s.id = p.store_id
    where p.id = p_item_id
    for update;

    if not found then
      raise exception 'Product not found';
    end if;

    update public.products
    set
      moderation_status = p_status,
      moderation_reason = nullif(v_reason, ''),
      moderated_by = v_caller,
      moderated_at = now(),
      is_active = (p_status = 'approved')
    where id = p_item_id;
  else
    select sv.store_id, s.owner_id, sv.title_ar, sv.title_en, sv.moderation_status, sv.is_active
    into v_store_id, v_owner_id, v_title_ar, v_title_en, v_old_status, v_old_active
    from public.services sv
    join public.stores s on s.id = sv.store_id
    where sv.id = p_item_id
    for update;

    if not found then
      raise exception 'Service not found';
    end if;

    update public.services
    set
      moderation_status = p_status,
      moderation_reason = nullif(v_reason, ''),
      moderated_by = v_caller,
      moderated_at = now(),
      is_active = (p_status = 'approved')
    where id = p_item_id;
  end if;

  if v_owner_id is not null then
    insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
    values (
      v_owner_id,
      case p_status
        when 'approved' then 'تمت الموافقة على نشر: ' || v_title_ar
        when 'hidden' then 'تم إخفاء إدراج مخالف: ' || v_title_ar
        else 'تم رفض إدراج: ' || v_title_ar
      end,
      case p_status
        when 'approved' then 'Listing Approved: ' || v_title_en
        when 'hidden' then 'Listing Hidden: ' || v_title_en
        else 'Listing Rejected: ' || v_title_en
      end,
      case when v_reason <> '' then 'ملاحظة الإدارة: ' || v_reason else 'تم تحديث حالة الإدراج من الإدارة.' end,
      case when v_reason <> '' then 'Admin note: ' || v_reason else 'Listing moderation status updated.' end,
      'system',
      p_item_id::text
    );
  end if;

  perform public.log_admin_action(
    'moderate_' || p_item_type || '_' || p_status,
    p_item_type,
    p_item_id::text,
    'مراجعة ' || case when p_item_type = 'product' then 'المنتج' else 'الخدمة' end || ' "' || v_title_ar || '" -> ' || p_status,
    'Moderated ' || p_item_type || ' "' || v_title_en || '" -> ' || p_status,
    v_reason,
    jsonb_build_object('moderation_status', v_old_status, 'is_active', v_old_active),
    jsonb_build_object('moderation_status', p_status, 'is_active', (p_status = 'approved'))
  );
end;
$$;

create or replace function public.admin_upsert_category(
  p_id text,
  p_name_ar text,
  p_name_fr text,
  p_name_en text,
  p_scope text,
  p_is_active boolean default true,
  p_sort_order integer default 0
)
returns public.categories
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean_id text := lower(regexp_replace(trim(coalesce(p_id, '')), '[^a-zA-Z0-9_-]+', '-', 'g'));
  v_existing public.categories;
  v_saved public.categories;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;

  if v_clean_id = '' or v_clean_id = 'all' then
    raise exception 'Valid non-reserved category slug ID is required';
  end if;

  if length(trim(coalesce(p_name_ar, ''))) < 2 then
    raise exception 'Arabic category name is required';
  end if;

  if p_scope not in ('all', 'product', 'service') then
    raise exception 'Invalid category scope';
  end if;

  select * into v_existing from public.categories where id = v_clean_id;

  insert into public.categories (id, name_ar, name_fr, name_en, scope, is_active, sort_order, updated_at)
  values (
    v_clean_id,
    trim(p_name_ar),
    coalesce(nullif(trim(p_name_fr), ''), nullif(trim(p_name_en), ''), trim(p_name_ar)),
    coalesce(nullif(trim(p_name_en), ''), trim(p_name_ar)),
    p_scope,
    coalesce(p_is_active, true),
    coalesce(p_sort_order, 0),
    now()
  )
  on conflict (id) do update
  set
    name_ar = excluded.name_ar,
    name_fr = excluded.name_fr,
    name_en = excluded.name_en,
    scope = excluded.scope,
    is_active = excluded.is_active,
    sort_order = excluded.sort_order,
    updated_at = now()
  returning * into v_saved;

  perform public.log_admin_action(
    case when v_existing.id is null then 'create_category' else 'update_category' end,
    'category',
    v_saved.id,
    case when v_existing.id is null
      then 'إضافة تصنيف جديد: ' || v_saved.name_ar
      else 'تعديل تصنيف: ' || v_saved.name_ar
    end,
    case when v_existing.id is null
      then 'Created category: ' || v_saved.name_en
      else 'Updated category: ' || v_saved.name_en
    end,
    null,
    case when v_existing.id is null then null else to_jsonb(v_existing) end,
    to_jsonb(v_saved)
  );

  return v_saved;
end;
$$;

create or replace function public.admin_delete_category(p_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.categories;
  v_usage_count integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;

  select * into v_existing from public.categories where id = p_id;
  if not found then
    raise exception 'Category not found';
  end if;

  select
    (select count(*) from public.products where category_id = p_id) +
    (select count(*) from public.services where category_id = p_id) +
    (select count(*) from public.stores where category_id = p_id)
  into v_usage_count;

  if v_usage_count > 0 then
    raise exception 'Category is referenced by % existing stores or listings. Deactivate it instead of deleting.', v_usage_count;
  end if;

  delete from public.categories where id = p_id;

  perform public.log_admin_action(
    'delete_category',
    'category',
    p_id,
    'حذف التصنيف: ' || v_existing.name_ar,
    'Deleted category: ' || v_existing.name_en,
    null,
    to_jsonb(v_existing),
    null
  );
end;
$$;

create or replace function public.admin_update_order_status(
  p_order_id text,
  p_status text,
  p_reason text default ''
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old public.orders;
  v_updated public.orders;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;

  select * into v_old from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found';
  end if;

  update public.orders
  set status = p_status
  where id = p_order_id
  returning * into v_updated;

  perform public.log_admin_action(
    'admin_update_order_status',
    'order',
    p_order_id,
    'تحديث حالة الطلب ' || p_order_id || ' من ' || v_old.status || ' إلى ' || p_status,
    'Updated order ' || p_order_id || ' status from ' || v_old.status || ' to ' || p_status,
    p_reason,
    jsonb_build_object('status', v_old.status),
    jsonb_build_object('status', v_updated.status)
  );

  return v_updated;
end;
$$;

create or replace function public.admin_resolve_complaint(
  p_tracking_code text,
  p_status text,
  p_admin_note text default ''
)
returns public.complaints
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old public.complaints;
  v_updated public.complaints;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;

  if p_status not in ('submitted', 'under_review', 'resolved') then
    raise exception 'Invalid complaint status';
  end if;

  select * into v_old from public.complaints where tracking_code = p_tracking_code for update;
  if not found then
    raise exception 'Complaint not found';
  end if;

  update public.complaints
  set
    status = p_status,
    admin_note = nullif(trim(coalesce(p_admin_note, '')), '')
  where tracking_code = p_tracking_code
  returning * into v_updated;

  if v_old.user_id is not null then
    insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
    values (
      v_old.user_id,
      'تحديث الشكوى رقم ' || p_tracking_code,
      'Complaint Updated: ' || p_tracking_code,
      coalesce(nullif(trim(p_admin_note), ''), 'أصبحت حالة شكواك: ' || p_status),
      coalesce(nullif(trim(p_admin_note), ''), 'Your complaint status is now: ' || p_status),
      'complaint',
      p_tracking_code
    );
  end if;

  perform public.log_admin_action(
    'update_complaint_' || p_status,
    'complaint',
    p_tracking_code,
    'تحديث الشكوى ' || p_tracking_code || ' -> ' || p_status,
    'Updated complaint ' || p_tracking_code || ' -> ' || p_status,
    p_admin_note,
    jsonb_build_object('status', v_old.status, 'admin_note', v_old.admin_note),
    jsonb_build_object('status', v_updated.status, 'admin_note', v_updated.admin_note)
  );

  return v_updated;
end;
$$;

-- Add audit trail inside moderate_hanouti_review
create or replace function public.moderate_hanouti_review(
  p_review_id uuid,
  p_status text,
  p_moderation_note text default null,
  p_report_id uuid default null,
  p_report_status text default null
)
returns public.reviews
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_old_status text;
  v_review public.reviews;
  v_target_report_status text;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;

  if p_status not in ('published', 'hidden', 'removed') then
    raise exception 'Invalid moderation status';
  end if;

  select status into v_old_status from public.reviews where id = p_review_id;

  update public.reviews
  set
    status = p_status,
    moderation_note = nullif(trim(coalesce(p_moderation_note, '')), ''),
    moderated_by = v_caller,
    moderated_at = now()
  where id = p_review_id
  returning * into v_review;

  if not found then
    raise exception 'Review not found';
  end if;

  v_target_report_status := coalesce(
    p_report_status,
    case when p_status in ('hidden', 'removed') then 'action_taken' else 'reviewed' end
  );

  if p_report_id is not null then
    update public.review_reports
    set
      status = v_target_report_status,
      admin_note = coalesce(nullif(trim(coalesce(p_moderation_note, '')), ''), admin_note),
      resolved_by = v_caller,
      resolved_at = now()
    where id = p_report_id;
  elsif p_status in ('hidden', 'removed') then
    update public.review_reports
    set
      status = 'action_taken',
      admin_note = coalesce(nullif(trim(coalesce(p_moderation_note, '')), ''), admin_note),
      resolved_by = v_caller,
      resolved_at = now()
    where review_id = p_review_id and status = 'pending';
  end if;

  perform public.log_admin_action(
    'moderate_review_' || p_status,
    'review',
    p_review_id::text,
    'مراجعة تقييم -> ' || p_status,
    'Moderated review -> ' || p_status,
    p_moderation_note,
    jsonb_build_object('status', v_old_status),
    jsonb_build_object('status', p_status)
  );

  return v_review;
end;
$$;

-- Notify both admin & super_admin on new review reports
create or replace function public.on_review_report_inserted_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_admin record;
begin
  for v_admin in
    select id from public.profiles
    where role in ('admin', 'super_admin')
      and account_status = 'active'
  loop
    insert into public.notifications (
      user_id, title_ar, title_en, body_ar, body_en, type, reference_id, source_key
    )
    values (
      v_admin.id,
      'بلاغ جديد عن تقييم (' || new.reason || ')',
      'New Review Report (' || new.reason || ')',
      'أبلغ ' || coalesce(nullif(trim(new.reporter_name), ''), 'مستخدم') || ' عن تقييم للمراجعة الإدارية.',
      coalesce(nullif(trim(new.reporter_name), ''), 'A user') || ' flagged a review for moderation.',
      'complaint',
      new.review_id::text,
      'revrep:' || new.id::text
    )
    on conflict (user_id, source_key) where source_key is not null do nothing;
  end loop;

  return new;
end;
$$;

-- 10. UPDATE RLS POLICIES FOR STRICT PUBLIC VISIBILITY, CATEGORIES, AUDIT LOGS & SUSPENDED BLOCKING
alter table public.categories enable row level security;
alter table public.admin_audit_logs enable row level security;

drop policy if exists "categories_public_read" on public.categories;
create policy "categories_public_read" on public.categories
  for select using (is_active = true or public.is_admin());

drop policy if exists "categories_admin_insert" on public.categories;
create policy "categories_admin_insert" on public.categories
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists "categories_admin_update" on public.categories;
create policy "categories_admin_update" on public.categories
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "categories_admin_delete" on public.categories;
create policy "categories_admin_delete" on public.categories
  for delete to authenticated
  using (public.is_admin());

drop policy if exists "audit_logs_admin_select" on public.admin_audit_logs;
create policy "audit_logs_admin_select" on public.admin_audit_logs
  for select to authenticated
  using (public.is_admin());

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self" on public.profiles
  for insert with check (
    auth.uid() = id
    and role in ('customer', 'merchant', 'courier')
    and account_status = 'active'
  );

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
  for update using (auth.uid() = id or public.is_admin())
  with check (
    public.is_super_admin()
    or (
      auth.uid() = id
      and role = public.current_user_role()
    )
    or public.is_admin()
  );

-- Public visibility strictly excludes suspended/rejected stores and hidden/rejected items
drop policy if exists "stores_public_read" on public.stores;
create policy "stores_public_read" on public.stores
  for select using (
    (is_active = true and approval_status = 'approved')
    or auth.uid() = owner_id
    or public.is_admin()
  );

drop policy if exists "products_public_read" on public.products;
create policy "products_public_read" on public.products
  for select using (
    (
      is_active = true
      and moderation_status = 'approved'
      and exists (
        select 1 from public.stores s
        where s.id = store_id and s.is_active = true and s.approval_status = 'approved'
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
      and moderation_status = 'approved'
      and exists (
        select 1 from public.stores s
        where s.id = store_id and s.is_active = true and s.approval_status = 'approved'
      )
    )
    or public.owns_store(store_id)
    or public.is_admin()
  );

-- Block suspended accounts at RLS level for orders & messages
drop policy if exists "orders_insert_customer" on public.orders;
create policy "orders_insert_customer" on public.orders
  for insert with check (auth.uid() = customer_id and public.is_account_active());

drop policy if exists "messages_insert_participant" on public.messages;
create policy "messages_insert_participant" on public.messages
  for insert with check (
    auth.uid() = sender_id
    and public.is_account_active()
    and public.can_access_thread(thread_id)
    and (
      (
        sender_role = 'customer'
        and exists (
          select 1 from public.message_threads th
          where th.id = thread_id and th.customer_id = auth.uid()
        )
      )
      or
      (
        sender_role = 'merchant'
        and exists (
          select 1 from public.message_threads th
          where th.id = thread_id and public.owns_store(th.store_id)
        )
      )
    )
  );

-- 11. HARDEN SECURITY DEFINER RPCs AGAINST SUSPENDED USERS & UNAPPROVED STORES/LISTINGS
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

  if not public.is_account_active() then
    raise exception 'Suspended accounts cannot place orders';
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
        and p.moderation_status = 'approved'
        and s.is_active = true
        and s.approval_status = 'approved'
      for update of p;

      if not found then
        raise exception 'Product not found, hidden, or store is currently unavailable';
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
        and sv.moderation_status = 'approved'
        and s.is_active = true
        and s.approval_status = 'approved'
      for update of sv;

      if not found then
        raise exception 'Service not found, hidden, or store is currently unavailable';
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

-- Log courier assignments initiated by admins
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
