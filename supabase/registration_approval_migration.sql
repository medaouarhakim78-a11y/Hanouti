begin;

alter table public.merchants
  add column if not exists approval_status text,
  add column if not exists is_approved boolean,
  add column if not exists decision_reason text,
  add column if not exists reviewed_by uuid references public.profiles(id) on delete set null,
  add column if not exists reviewed_at timestamptz;

update public.merchants
set approval_status = case when coalesce(is_approved, false) then 'approved' else 'pending' end
where approval_status is null;

update public.merchants
set is_approved = (approval_status = 'approved')
where is_approved is distinct from (approval_status = 'approved');

alter table public.merchants
  alter column approval_status set default 'pending',
  alter column approval_status set not null,
  alter column is_approved set default false,
  alter column is_approved set not null;

alter table public.merchants
  drop constraint if exists merchants_approval_status_check;

alter table public.merchants
  add constraint merchants_approval_status_check
  check (approval_status in ('pending', 'approved', 'rejected', 'suspended'));

alter table public.stores
  add column if not exists approval_status text,
  add column if not exists decision_reason text,
  add column if not exists reviewed_by uuid references public.profiles(id) on delete set null,
  add column if not exists reviewed_at timestamptz;

update public.stores
set approval_status = case when coalesce(is_active, false) then 'approved' else 'pending' end
where approval_status is null;

update public.stores
set is_active = false
where approval_status <> 'approved' and is_active;

alter table public.stores
  alter column is_active set default false,
  alter column approval_status set default 'pending',
  alter column approval_status set not null;

alter table public.stores
  drop constraint if exists stores_approval_status_check;

alter table public.stores
  add constraint stores_approval_status_check
  check (approval_status in ('pending', 'approved', 'rejected', 'suspended'));

alter table public.couriers
  add column if not exists approval_status text,
  add column if not exists decision_reason text,
  add column if not exists reviewed_by uuid references public.profiles(id) on delete set null,
  add column if not exists reviewed_at timestamptz;

update public.couriers
set approval_status = 'approved'
where approval_status is null;

alter table public.couriers
  alter column approval_status set default 'pending',
  alter column approval_status set not null,
  alter column is_available set default false;

alter table public.couriers
  drop constraint if exists couriers_approval_status_check;

alter table public.couriers
  add constraint couriers_approval_status_check
  check (approval_status in ('pending', 'approved', 'rejected'));

insert into public.couriers (id, wilaya, commune, is_available, approval_status)
select p.id, p.wilaya, p.commune, true, 'approved'
from public.profiles p
where p.role = 'courier'
  and not exists (select 1 from public.couriers c where c.id = p.id);

create index if not exists idx_couriers_approval_status
  on public.couriers(approval_status, created_at desc);

create or replace function public.is_account_active()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.account_status = 'active'
      and (
        (p.role = 'merchant' and exists (
          select 1 from public.merchants m
          where m.id = p.id and m.approval_status = 'approved'
        ))
        or (p.role = 'courier' and exists (
          select 1 from public.couriers c
          where c.id = p.id and c.approval_status = 'approved'
        ))
        or p.role not in ('merchant', 'courier')
      )
  );
$$;

create or replace function public.protect_merchant_registration_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    if tg_op = 'INSERT' then
      new.is_approved := false;
      new.approval_status := 'pending';
      new.decision_reason := null;
      new.reviewed_by := null;
      new.reviewed_at := null;
    else
      new.is_approved := old.is_approved;
      new.approval_status := old.approval_status;
      new.decision_reason := old.decision_reason;
      new.reviewed_by := old.reviewed_by;
      new.reviewed_at := old.reviewed_at;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_merchant_registration_fields on public.merchants;
create trigger trg_protect_merchant_registration_fields
  before insert or update on public.merchants
  for each row execute function public.protect_merchant_registration_fields();

create or replace function public.protect_courier_registration_fields()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    if tg_op = 'INSERT' then
      new.approval_status := 'pending';
      new.is_available := false;
      new.decision_reason := null;
      new.reviewed_by := null;
      new.reviewed_at := null;
    else
      new.approval_status := old.approval_status;
      new.decision_reason := old.decision_reason;
      new.reviewed_by := old.reviewed_by;
      new.reviewed_at := old.reviewed_at;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_courier_registration_fields on public.couriers;
create trigger trg_protect_courier_registration_fields
  before insert or update on public.couriers
  for each row execute function public.protect_courier_registration_fields();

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
    new.is_active := false;
    new.approval_status := 'pending';
    new.decision_reason := null;
    new.reviewed_by := null;
    new.reviewed_at := null;
  end if;
  return new;
end;
$$;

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
  v_store_name_ar text;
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
    insert into public.couriers (
      id, vehicle_type, wilaya, commune, is_available, approval_status
    )
    values (new.id, v_vehicle, v_wilaya, v_commune, false, 'pending')
    on conflict (id) do nothing;
  elsif v_role = 'merchant' then
    insert into public.merchants (id, business_phone, is_approved, approval_status)
    values (new.id, v_phone, false, 'pending')
    on conflict (id) do nothing;

    v_store_name_ar := trim(coalesce(new.raw_user_meta_data->>'store_name_ar', ''));
    if v_store_name_ar <> '' then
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
        phone,
        is_active,
        approval_status
      )
      values (
        new.id,
        v_store_name_ar,
        coalesce(nullif(trim(new.raw_user_meta_data->>'store_name_en'), ''), v_store_name_ar),
        coalesce(new.raw_user_meta_data->>'store_description', ''),
        coalesce(new.raw_user_meta_data->>'store_description', ''),
        coalesce(nullif(trim(new.raw_user_meta_data->>'store_category'), ''), 'produce'),
        v_wilaya,
        v_commune,
        coalesce(nullif(trim(new.raw_user_meta_data->>'store_address'), ''), v_commune),
        v_phone,
        false,
        'pending'
      );
    end if;
  end if;

  return new;
end;
$$;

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

  if auth.uid() = old.id and old.account_status <> 'active' and not public.is_admin() then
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
    (auth.uid() = id and account_status = 'active')
    or public.is_admin()
  )
  with check (
    public.is_super_admin()
    or (auth.uid() = id and account_status = 'active' and role = public.current_user_role())
    or public.is_admin()
  );

drop policy if exists "merchants_insert_own" on public.merchants;
create policy "merchants_insert_own" on public.merchants
  for insert with check (
    auth.uid() = id
    and public.current_user_role() = 'merchant'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.account_status = 'active'
    )
  );

drop policy if exists "merchants_update_own_or_admin" on public.merchants;
create policy "merchants_update_own_or_admin" on public.merchants
  for update using (
    (
      auth.uid() = id
      and public.current_user_role() = 'merchant'
      and exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_status = 'active')
    )
    or public.is_admin()
  )
  with check (
    (
      auth.uid() = id
      and public.current_user_role() = 'merchant'
      and exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_status = 'active')
    )
    or public.is_admin()
  );

drop policy if exists "couriers_insert_own" on public.couriers;
create policy "couriers_insert_own" on public.couriers
  for insert with check (
    auth.uid() = id
    and public.current_user_role() = 'courier'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.account_status = 'active'
    )
  );

drop policy if exists "couriers_update_own_or_admin" on public.couriers;
create policy "couriers_update_own_or_admin" on public.couriers
  for update using (
    (
      auth.uid() = id
      and public.current_user_role() = 'courier'
      and exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_status = 'active')
    )
    or public.is_admin()
  )
  with check (
    (
      auth.uid() = id
      and public.current_user_role() = 'courier'
      and exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_status = 'active')
    )
    or public.is_admin()
  );

drop policy if exists "stores_insert_owner" on public.stores;
create policy "stores_insert_owner" on public.stores
  for insert with check (
    auth.uid() = owner_id
    and public.current_user_role() = 'merchant'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.account_status = 'active'
    )
  );

drop policy if exists "stores_update_owner_or_admin" on public.stores;
create policy "stores_update_owner_or_admin" on public.stores
  for update using (
    (
      auth.uid() = owner_id
      and public.current_user_role() = 'merchant'
      and exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_status = 'active')
    )
    or public.is_admin()
  )
  with check (
    (
      auth.uid() = owner_id
      and public.current_user_role() = 'merchant'
      and exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_status = 'active')
    )
    or public.is_admin()
  );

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
    coalesce(c.is_available, false) as is_available
  from public.profiles p
  join public.couriers c on c.id = p.id
  where p.role = 'courier'
    and p.account_status = 'active'
    and c.approval_status = 'approved'
    and (p_wilaya is null or p_wilaya = '' or coalesce(c.wilaya, p.wilaya) = p_wilaya)
  order by c.is_available desc, p.full_name asc;
end;
$$;

create or replace function public.admin_review_courier(
  p_courier_id uuid,
  p_decision text,
  p_reason text default ''
)
returns public.couriers
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_courier public.couriers;
  v_updated public.couriers;
  v_full_name text;
  v_reason text := trim(coalesce(p_reason, ''));
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;

  if p_decision is null or p_decision not in ('pending', 'approved', 'rejected') then
    raise exception 'Invalid courier registration decision';
  end if;

  if p_decision = 'rejected' and length(v_reason) < 3 then
    raise exception 'A clear reason (min 3 characters) is required when rejecting a courier';
  end if;

  select c, p.full_name
  into v_courier, v_full_name
  from public.couriers c
  join public.profiles p on p.id = c.id
  where c.id = p_courier_id and p.role = 'courier'
  for update of c;

  if not found then
    raise exception 'Courier registration not found';
  end if;

  update public.couriers
  set
    approval_status = p_decision,
    is_available = false,
    decision_reason = nullif(v_reason, ''),
    reviewed_by = v_caller,
    reviewed_at = now()
  where id = p_courier_id
  returning * into v_updated;

  insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
  values (
    p_courier_id,
    case p_decision
      when 'approved' then 'تم اعتماد تسجيلك كعامل توصيل'
      when 'rejected' then 'لم تتم الموافقة على تسجيلك كعامل توصيل'
      else 'تم تحديث حالة تسجيلك كعامل توصيل'
    end,
    case p_decision
      when 'approved' then 'Courier Registration Approved'
      when 'rejected' then 'Courier Registration Not Approved'
      else 'Courier Registration Updated'
    end,
    case
      when v_reason <> '' then 'ملاحظة الإدارة: ' || v_reason
      when p_decision = 'approved' then 'يمكنك الآن فتح بوابة عامل التوصيل وتفعيل حالة التوفر عند الاستعداد.'
      else 'تم تحديث حالة طلب التسجيل من طرف الإدارة.'
    end,
    case
      when v_reason <> '' then 'Admin note: ' || v_reason
      when p_decision = 'approved' then 'You can now open the Courier Portal and turn on availability when ready.'
      else 'Your registration status was updated by platform administration.'
    end,
    'system',
    p_courier_id::text
  );

  perform public.log_admin_action(
    'review_courier_' || p_decision,
    'user',
    p_courier_id::text,
    'مراجعة تسجيل عامل التوصيل "' || coalesce(v_full_name, '') || '" -> ' || p_decision,
    'Reviewed courier registration for "' || coalesce(v_full_name, '') || '" -> ' || p_decision,
    v_reason,
    jsonb_build_object('approval_status', v_courier.approval_status),
    jsonb_build_object('approval_status', v_updated.approval_status)
  );

  return v_updated;
end;
$$;

revoke all on function public.admin_review_courier(uuid, text, text) from public;
grant execute on function public.admin_review_courier(uuid, text, text) to authenticated;

commit;
