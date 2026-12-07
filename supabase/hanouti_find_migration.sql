-- HANOUTI FIND: customer product requests, merchant offers, moderation and checkout.
-- Review this migration against the target schema before applying it anywhere.

create table if not exists public.hanouti_find_requests (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 2 and 120),
  description text not null default '' check (char_length(description) <= 2000),
  category_id text not null references public.categories(id) on delete restrict,
  budget_min_dzd integer check (budget_min_dzd is null or budget_min_dzd >= 0),
  budget_max_dzd integer check (budget_max_dzd is null or budget_max_dzd > 0),
  wilaya text,
  commune text,
  image_path text,
  status text not null default 'open'
    check (status in ('open', 'offers_received', 'accepted', 'closed', 'cancelled', 'expired')),
  accepted_offer_id uuid,
  order_id text references public.orders(id) on delete set null,
  is_hidden boolean not null default false,
  moderation_note text,
  moderated_by uuid references public.profiles(id) on delete set null,
  moderated_at timestamptz,
  expires_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (budget_min_dzd is null or budget_max_dzd is null or budget_max_dzd >= budget_min_dzd),
  check ((wilaya is null and commune is null) or (wilaya is not null and commune is not null))
);

create table if not exists public.hanouti_find_offers (
  id uuid primary key default gen_random_uuid(),
  request_id uuid not null references public.hanouti_find_requests(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete restrict,
  merchant_id uuid not null references public.profiles(id) on delete restrict,
  product_name text not null check (char_length(btrim(product_name)) between 2 and 120),
  details text not null default '' check (char_length(details) <= 1500),
  price_dzd integer not null check (price_dzd > 0),
  availability text not null check (availability in ('in_stock', 'available_to_order')),
  preparation_hours integer not null default 0 check (preparation_hours between 0 and 720),
  status text not null default 'active'
    check (status in ('active', 'accepted', 'rejected', 'withdrawn', 'expired')),
  order_id text references public.orders(id) on delete set null,
  is_hidden boolean not null default false,
  moderation_note text,
  moderated_by uuid references public.profiles(id) on delete set null,
  moderated_at timestamptz,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (request_id, store_id)
);

alter table public.hanouti_find_requests
  drop constraint if exists hanouti_find_requests_accepted_offer_id_fkey;
alter table public.hanouti_find_requests
  add constraint hanouti_find_requests_accepted_offer_id_fkey
  foreign key (accepted_offer_id) references public.hanouti_find_offers(id) on delete set null;

create table if not exists public.hanouti_find_reports (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('request', 'offer')),
  target_id uuid not null,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reason text not null check (reason in ('spam', 'offensive', 'fraud', 'other')),
  details text not null default '' check (char_length(details) <= 1000),
  status text not null default 'pending'
    check (status in ('pending', 'action_taken', 'dismissed')),
  admin_note text,
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (target_type, target_id, reporter_id)
);

create index if not exists idx_hanouti_find_requests_customer_created
  on public.hanouti_find_requests(customer_id, created_at desc);
create index if not exists idx_hanouti_find_requests_matching
  on public.hanouti_find_requests(status, category_id, wilaya, commune, expires_at)
  where is_hidden = false;
create index if not exists idx_hanouti_find_offers_request_status
  on public.hanouti_find_offers(request_id, status, expires_at);
create index if not exists idx_hanouti_find_offers_merchant
  on public.hanouti_find_offers(merchant_id, created_at desc);
create unique index if not exists idx_hanouti_find_one_accepted_offer
  on public.hanouti_find_offers(request_id)
  where status = 'accepted';
create index if not exists idx_hanouti_find_reports_queue
  on public.hanouti_find_reports(status, created_at desc);

alter table public.order_items
  add column if not exists find_offer_id uuid
  references public.hanouti_find_offers(id) on delete set null;

alter table public.notifications
  add column if not exists title_fr text not null default '',
  add column if not exists body_fr text not null default '';
alter table public.notifications
  drop constraint if exists notifications_type_check;
alter table public.notifications
  add constraint notifications_type_check
  check (type in ('order', 'message', 'complaint', 'find', 'system'));

alter table public.admin_audit_logs
  drop constraint if exists admin_audit_logs_entity_type_check;
alter table public.admin_audit_logs
  add constraint admin_audit_logs_entity_type_check
  check (entity_type in (
    'user', 'store', 'product', 'service', 'order', 'review', 'review_report',
    'category', 'complaint', 'find_request', 'find_offer', 'find_report', 'system'
  ));

create or replace function public.can_access_hanouti_find_request(p_request_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.hanouti_find_requests r
    where r.id = p_request_id
      and (
        public.is_admin() or public.is_content_moderator()
        or r.customer_id = auth.uid()
        or exists (
          select 1
          from public.hanouti_find_offers o
          where o.request_id = r.id and o.merchant_id = auth.uid()
        )
        or (
          public.current_user_role() = 'merchant'
          and public.is_account_active()
          and r.status in ('open', 'offers_received')
          and r.expires_at > now()
          and not r.is_hidden
          and exists (
            select 1
            from public.stores s
            join public.merchants m on m.id = s.owner_id
            join public.profiles p on p.id = s.owner_id
            where s.owner_id = auth.uid()
              and s.is_active = true
              and s.approval_status = 'approved'
              and m.approval_status = 'approved'
              and p.role = 'merchant'
              and p.account_status = 'active'
              and s.category_id = r.category_id
              and (r.wilaya is null or s.wilaya = r.wilaya)
              and (r.commune is null or s.commune = r.commune)
          )
        )
      )
  );
$$;

alter table public.hanouti_find_requests enable row level security;
alter table public.hanouti_find_offers enable row level security;
alter table public.hanouti_find_reports enable row level security;

drop policy if exists "hanouti_find_requests_select_authorized"
  on public.hanouti_find_requests;
create policy "hanouti_find_requests_select_authorized"
  on public.hanouti_find_requests for select to authenticated
  using (
    public.can_access_hanouti_find_request(id)
    and (not is_hidden or public.is_admin() or public.is_content_moderator())
  );

drop policy if exists "hanouti_find_offers_select_participants"
  on public.hanouti_find_offers;
create policy "hanouti_find_offers_select_participants"
  on public.hanouti_find_offers for select to authenticated
  using (
    public.is_admin() or public.is_content_moderator()
    or merchant_id = auth.uid()
    or (
      exists (
        select 1 from public.hanouti_find_requests r
        where r.id = request_id and r.customer_id = auth.uid()
          and (not r.is_hidden or public.is_admin() or public.is_content_moderator())
      )
      and (not is_hidden or public.is_admin() or public.is_content_moderator())
    )
  );

drop policy if exists "hanouti_find_reports_select_reporter_or_admin"
  on public.hanouti_find_reports;
create policy "hanouti_find_reports_select_reporter_or_admin"
  on public.hanouti_find_reports for select to authenticated
  using (reporter_id = auth.uid() or public.is_admin() or public.is_content_moderator());

revoke all on public.hanouti_find_requests from anon, authenticated;
revoke all on public.hanouti_find_offers from anon, authenticated;
revoke all on public.hanouti_find_reports from anon, authenticated;
grant select on public.hanouti_find_requests to authenticated;
grant select on public.hanouti_find_offers to authenticated;
grant select on public.hanouti_find_reports to authenticated;

create or replace function public.create_hanouti_find_request(
  p_title text,
  p_description text,
  p_category_id text,
  p_budget_min_dzd integer,
  p_budget_max_dzd integer,
  p_wilaya text,
  p_commune text,
  p_image_path text
)
returns public.hanouti_find_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_request public.hanouti_find_requests;
begin
  if v_user_id is null or public.current_user_role() <> 'customer' then
    raise exception 'Customer account required';
  end if;
  if not public.is_account_active() then
    raise exception 'Active account required';
  end if;
  if char_length(btrim(coalesce(p_title, ''))) not between 2 and 120 then
    raise exception 'Product name must contain 2 to 120 characters';
  end if;
  if char_length(coalesce(p_description, '')) > 2000 then
    raise exception 'Description must be 2000 characters or fewer';
  end if;
  if p_budget_min_dzd is null and p_budget_max_dzd is null then
    raise exception 'An approximate budget is required';
  end if;
  if p_budget_min_dzd is not null and p_budget_min_dzd < 0 then
    raise exception 'Minimum budget cannot be negative';
  end if;
  if p_budget_max_dzd is not null and p_budget_max_dzd <= 0 then
    raise exception 'Maximum budget must be positive';
  end if;
  if p_budget_min_dzd is not null and p_budget_max_dzd is not null
     and p_budget_max_dzd < p_budget_min_dzd then
    raise exception 'Maximum budget must be at least the minimum budget';
  end if;
  if (nullif(btrim(coalesce(p_wilaya, '')), '') is null)
     <> (nullif(btrim(coalesce(p_commune, '')), '') is null) then
    raise exception 'Wilaya and commune must be provided together';
  end if;
  if not exists (
    select 1 from public.categories c
    where c.id = p_category_id and c.is_active = true and c.scope in ('all', 'product')
  ) then
    raise exception 'Choose an active product category';
  end if;
  if p_image_path is not null
     and (p_image_path not like v_user_id::text || '/%'
          or char_length(p_image_path) > 500) then
    raise exception 'Invalid request image path';
  end if;

  insert into public.hanouti_find_requests (
    customer_id, title, description, category_id, budget_min_dzd,
    budget_max_dzd, wilaya, commune, image_path, expires_at
  )
  values (
    v_user_id, btrim(p_title), btrim(coalesce(p_description, '')), p_category_id,
    p_budget_min_dzd, p_budget_max_dzd,
    nullif(btrim(coalesce(p_wilaya, '')), ''),
    nullif(btrim(coalesce(p_commune, '')), ''),
    p_image_path, now() + interval '7 days'
  )
  returning * into v_request;

  return v_request;
end;
$$;

create or replace function public.upsert_hanouti_find_offer(
  p_request_id uuid,
  p_store_id uuid,
  p_product_name text,
  p_details text,
  p_price_dzd integer,
  p_availability text,
  p_preparation_hours integer
)
returns public.hanouti_find_offers
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_request public.hanouti_find_requests;
  v_store public.stores;
  v_offer public.hanouti_find_offers;
  v_existing boolean := false;
begin
  if v_user_id is null or public.current_user_role() <> 'merchant'
     or not public.is_account_active() then
    raise exception 'Active merchant account required';
  end if;
  if char_length(btrim(coalesce(p_product_name, ''))) not between 2 and 120 then
    raise exception 'Product name must contain 2 to 120 characters';
  end if;
  if char_length(coalesce(p_details, '')) > 1500 then
    raise exception 'Offer details must be 1500 characters or fewer';
  end if;
  if p_price_dzd is null or p_price_dzd <= 0 then
    raise exception 'Offer price must be positive';
  end if;
  if p_availability is null or p_availability not in ('in_stock', 'available_to_order') then
    raise exception 'Invalid availability';
  end if;
  if p_preparation_hours is null or p_preparation_hours not between 0 and 720 then
    raise exception 'Preparation time must be between 0 and 720 hours';
  end if;

  select * into v_request
  from public.hanouti_find_requests
  where id = p_request_id
  for update;
  if not found or v_request.status not in ('open', 'offers_received')
     or v_request.expires_at <= now() or v_request.is_hidden then
    raise exception 'Request is not open for offers';
  end if;

  select * into v_store
  from public.stores
  where id = p_store_id and owner_id = v_user_id
    and is_active = true and approval_status = 'approved'
    and exists (
      select 1
      from public.merchants m
      join public.profiles p on p.id = m.id
      where m.id = v_user_id
        and m.approval_status = 'approved'
        and p.role = 'merchant'
        and p.account_status = 'active'
    )
  for share;
  if not found then
    raise exception 'An active approved store owned by this merchant is required';
  end if;
  if v_store.category_id <> v_request.category_id
     or (v_request.wilaya is not null and v_store.wilaya <> v_request.wilaya)
     or (v_request.commune is not null and v_store.commune <> v_request.commune) then
    raise exception 'This request does not match the store category and location';
  end if;

  select * into v_offer
  from public.hanouti_find_offers
  where request_id = p_request_id and store_id = p_store_id
  for update;
  v_existing := found;
  if v_existing and v_offer.status <> 'active' then
    raise exception 'This store already submitted an offer that cannot be changed';
  end if;

  if v_existing then
    update public.hanouti_find_offers
    set product_name = btrim(p_product_name),
        details = btrim(coalesce(p_details, '')),
        price_dzd = p_price_dzd,
        availability = p_availability,
        preparation_hours = p_preparation_hours,
        expires_at = least(now() + interval '3 days', v_request.expires_at),
        updated_at = now()
    where id = v_offer.id
    returning * into v_offer;
  else
    insert into public.hanouti_find_offers (
      request_id, store_id, merchant_id, product_name, details,
      price_dzd, availability, preparation_hours, expires_at
    )
    values (
      p_request_id, p_store_id, v_user_id, btrim(p_product_name),
      btrim(coalesce(p_details, '')), p_price_dzd, p_availability,
      p_preparation_hours, least(now() + interval '3 days', v_request.expires_at)
    )
    returning * into v_offer;

    insert into public.notifications (
      user_id, title_ar, title_fr, title_en, body_ar, body_fr, body_en,
      type, reference_id
    )
    values (
      v_request.customer_id,
      'عرض جديد على طلبك',
      'Nouvelle offre sur votre demande',
      'A new offer arrived',
      'وصل عرض جديد لمنتج ' || v_request.title,
      'Une nouvelle offre est arrivée pour « ' || v_request.title || ' »',
      'A new offer arrived for ' || v_request.title,
      'find',
      v_request.id::text
    );
  end loop;

  update public.hanouti_find_requests
  set status = 'offers_received', updated_at = now()
  where id = p_request_id and status = 'open';

  return v_offer;
end;
$$;

create or replace function public.withdraw_hanouti_find_offer(p_offer_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_offer public.hanouti_find_offers;
  v_request public.hanouti_find_requests;
begin
  select * into v_offer
  from public.hanouti_find_offers
  where id = p_offer_id and merchant_id = auth.uid();
  if not found then
    raise exception 'Active offer not found';
  end if;

  select * into v_request
  from public.hanouti_find_requests
  where id = v_offer.request_id
  for update;
  if not found then
    raise exception 'Request not found';
  end if;

  select * into v_offer
  from public.hanouti_find_offers
  where id = p_offer_id and merchant_id = auth.uid()
  for update;
  if not found or v_offer.status <> 'active' then
    raise exception 'Active offer not found';
  end if;

  if v_request.status not in ('open', 'offers_received')
     or v_request.expires_at <= now() then
    raise exception 'Request is no longer open';
  end if;

  update public.hanouti_find_offers
  set status = 'withdrawn', updated_at = now()
  where id = p_offer_id;
  if not exists (
    select 1 from public.hanouti_find_offers
    where request_id = v_request.id and status = 'active'
  ) then
    update public.hanouti_find_requests
    set status = 'open', updated_at = now()
    where id = v_request.id and status = 'offers_received';
  end if;
end;
$$;

create or replace function public.accept_hanouti_find_offer(p_offer_id uuid)
returns public.hanouti_find_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.hanouti_find_requests;
  v_offer public.hanouti_find_offers;
  v_other record;
begin
  select r.* into v_request
  from public.hanouti_find_requests r
  join public.hanouti_find_offers o on o.request_id = r.id
  where o.id = p_offer_id and r.customer_id = auth.uid()
  for update of r;
  if not found or v_request.status not in ('open', 'offers_received')
     or v_request.expires_at <= now() or v_request.is_hidden then
    raise exception 'Request is no longer available for acceptance';
  end if;

  select o.* into v_offer
  from public.hanouti_find_offers o
  where o.id = p_offer_id and o.request_id = v_request.id
    and exists (
      select 1
      from public.stores s
      join public.profiles p on p.id = s.owner_id
      join public.merchants m on m.id = s.owner_id
      where s.id = o.store_id
        and s.is_active = true
        and s.approval_status = 'approved'
        and p.role = 'merchant'
        and p.account_status = 'active'
        and m.approval_status = 'approved'
    )
  for update of o;
  if not found or v_offer.status <> 'active' or v_offer.expires_at <= now()
     or v_offer.is_hidden then
    raise exception 'Offer is no longer available';
  end if;

  update public.hanouti_find_requests
  set status = 'accepted',
      accepted_offer_id = p_offer_id,
      updated_at = now()
  where id = v_request.id;
  update public.hanouti_find_offers
  set status = 'accepted', updated_at = now()
  where id = p_offer_id;

  for v_other in
    update public.hanouti_find_offers
    set status = 'rejected', updated_at = now()
    where request_id = v_request.id and id <> p_offer_id and status = 'active'
    returning merchant_id
  loop
    insert into public.notifications (
      user_id, title_ar, title_fr, title_en, body_ar, body_fr, body_en,
      type, reference_id
    )
    values (
      v_other.merchant_id,
      'لم يتم اختيار عرضك',
      'Votre offre n’a pas été retenue',
      'Your offer was not selected',
      'اختار العميل عرضاً آخر لطلب ' || v_request.title,
      'Le client a choisi une autre offre pour « ' || v_request.title || ' »',
      'The customer selected another offer for ' || v_request.title,
      'find',
      v_request.id::text
    );
  end loop;

  insert into public.notifications (
    user_id, title_ar, title_fr, title_en, body_ar, body_fr, body_en,
    type, reference_id
  )
  values (
    v_offer.merchant_id,
    'تم قبول عرضك',
    'Votre offre a été acceptée',
    'Your offer was accepted',
    'قبل العميل عرضك لطلب ' || v_request.title || '. تابع الطلب في HANOUTI FIND.',
    'Le client a accepté votre offre pour « ' || v_request.title || ' ». Suivez-la sur HANOUTI FIND.',
    'The customer accepted your offer for ' || v_request.title || '. Follow it in HANOUTI FIND.',
    'find',
    v_request.id::text
  );

  return v_request;
end;
$$;

create or replace function public.close_hanouti_find_request(
  p_request_id uuid,
  p_status text
)
returns public.hanouti_find_requests
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.hanouti_find_requests;
  v_merchant record;
begin
  if p_status is null or p_status not in ('closed', 'cancelled') then
    raise exception 'Invalid request status';
  end if;

  select * into v_request
  from public.hanouti_find_requests
  where id = p_request_id and customer_id = auth.uid()
  for update;
  if not found or v_request.status not in ('open', 'offers_received') then
    raise exception 'Request cannot be closed or cancelled';
  end if;

  update public.hanouti_find_requests
  set status = p_status, updated_at = now()
  where id = p_request_id
  returning * into v_request;

  for v_merchant in
    update public.hanouti_find_offers
    set status = 'rejected', updated_at = now()
    where request_id = p_request_id and status = 'active'
    returning merchant_id
  loop
    insert into public.notifications (
      user_id, title_ar, title_fr, title_en, body_ar, body_fr, body_en,
      type, reference_id
    )
    values (
      v_merchant.merchant_id,
      'أُغلق طلب البحث',
      'La demande a été fermée',
      'The product request was closed',
      'أغلق العميل طلب ' || v_request.title,
      'Le client a fermé la demande « ' || v_request.title || ' »',
      'The customer closed the request for ' || v_request.title,
      'find',
      p_request_id::text
    );
  end loop;

  return v_request;
end;
$$;

create or replace function public.report_hanouti_find_content(
  p_target_type text,
  p_target_id uuid,
  p_reason text,
  p_details text default ''
)
returns public.hanouti_find_reports
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report public.hanouti_find_reports;
  v_visible boolean := false;
begin
  if auth.uid() is null or not public.is_account_active() then
    raise exception 'Active account required';
  end if;
  if p_target_type is null or p_target_type not in ('request', 'offer')
     or p_reason is null or p_reason not in ('spam', 'offensive', 'fraud', 'other')
     or char_length(coalesce(p_details, '')) > 1000 then
    raise exception 'Invalid report details';
  end if;

  if p_target_type = 'request' then
    select not r.is_hidden and r.customer_id <> auth.uid()
      and public.can_access_hanouti_find_request(r.id)
    into v_visible
    from public.hanouti_find_requests r where r.id = p_target_id;
  else
    select not o.is_hidden and not r.is_hidden and o.merchant_id <> auth.uid()
      and public.can_access_hanouti_find_request(r.id)
    into v_visible
    from public.hanouti_find_offers o
    join public.hanouti_find_requests r on r.id = o.request_id
    where o.id = p_target_id;
  end if;
  if not coalesce(v_visible, false) then
    raise exception 'Content is not available for reporting';
  end if;

  insert into public.hanouti_find_reports (
    target_type, target_id, reporter_id, reason, details
  )
  values (p_target_type, p_target_id, auth.uid(), p_reason, btrim(coalesce(p_details, '')))
  returning * into v_report;
  return v_report;
exception
  when unique_violation then
    raise exception 'You have already reported this content';
end;
$$;

create or replace function public.admin_moderate_hanouti_find_report(
  p_report_id uuid,
  p_action text,
  p_note text default ''
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report public.hanouti_find_reports;
  v_before jsonb;
  v_was_hidden boolean;
begin
  if not (public.is_admin() or public.is_content_moderator()) then
    raise exception 'Administrator privileges required';
  end if;
  if p_action is null or p_action not in ('hide', 'dismiss')
     or char_length(coalesce(p_note, '')) > 1000 then
    raise exception 'Invalid moderation action';
  end if;

  select * into v_report
  from public.hanouti_find_reports
  where id = p_report_id and status = 'pending'
  for update;
  if not found then
    raise exception 'Pending report not found';
  end if;

  if p_action = 'hide' then
    if v_report.target_type = 'request' then
      select is_hidden into v_was_hidden
      from public.hanouti_find_requests
      where id = v_report.target_id
      for update;
      if not found then
        raise exception 'Reported content not found';
      end if;
      v_before := jsonb_build_object('is_hidden', v_was_hidden);
      update public.hanouti_find_requests
      set is_hidden = true, moderation_note = nullif(btrim(p_note), ''),
          moderated_by = auth.uid(), moderated_at = now(), updated_at = now()
      where id = v_report.target_id;
    else
      select is_hidden into v_was_hidden
      from public.hanouti_find_offers
      where id = v_report.target_id
      for update;
      if not found then
        raise exception 'Reported content not found';
      end if;
      v_before := jsonb_build_object('is_hidden', v_was_hidden);
      update public.hanouti_find_offers
      set is_hidden = true, moderation_note = nullif(btrim(p_note), ''),
          moderated_by = auth.uid(), moderated_at = now(), updated_at = now()
      where id = v_report.target_id;
    end if;
  else
    v_before := jsonb_build_object('report_status', 'pending');
  end if;

  update public.hanouti_find_reports
  set status = case when p_action = 'hide' then 'action_taken' else 'dismissed' end,
      admin_note = nullif(btrim(p_note), ''),
      resolved_by = auth.uid(),
      resolved_at = now()
  where id = p_report_id;

  perform public.log_admin_action(
    'moderate_hanouti_find_' || p_action,
    case when v_report.target_type = 'request' then 'find_request' else 'find_offer' end,
    v_report.target_id::text,
    case when p_action = 'hide' then 'تم إخفاء محتوى HANOUTI FIND' else 'تم رفض بلاغ HANOUTI FIND' end,
    case when p_action = 'hide' then 'Hid HANOUTI FIND content' else 'Dismissed HANOUTI FIND report' end,
    p_note,
    v_before,
    jsonb_build_object(
      'action', p_action,
      'report_id', p_report_id,
      'report_status', case when p_action = 'hide' then 'action_taken' else 'dismissed' end,
      'is_hidden', case when p_action = 'hide' then true else null end
    )
  );
end;
$$;

create or replace function public.admin_get_hanouti_find_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if not (public.is_admin() or public.is_content_moderator()) then
    raise exception 'Administrator privileges required';
  end if;

  select jsonb_build_object(
    'totalRequests', (select count(*) from public.hanouti_find_requests),
    'activeRequests', (
      select count(*) from public.hanouti_find_requests
      where status in ('open', 'offers_received') and expires_at > now() and not is_hidden
    ),
    'offersSubmitted', (select count(*) from public.hanouti_find_offers),
    'requestsWithoutOffers', (
      select count(*) from public.hanouti_find_requests r
      where r.status in ('open', 'offers_received')
        and not exists (
          select 1 from public.hanouti_find_offers o
          where o.request_id = r.id and o.status = 'active'
        )
    ),
    'topProducts', coalesce((
      select jsonb_agg(jsonb_build_object('title', q.title, 'requestCount', q.request_count))
      from (
        select min(btrim(title)) as title, count(*) as request_count
        from public.hanouti_find_requests
        group by lower(btrim(title))
        order by count(*) desc, lower(btrim(title))
        limit 10
      ) q
    ), '[]'::jsonb),
    'lowSupplyCategories', coalesce((
      select jsonb_agg(jsonb_build_object(
        'categoryId', q.category_id,
        'requestCount', q.request_count,
        'offerCount', q.offer_count
      ))
      from (
        select r.category_id, count(distinct r.id) as request_count, count(o.id) as offer_count
        from public.hanouti_find_requests r
        left join public.hanouti_find_offers o
          on o.request_id = r.id and o.status in ('active', 'accepted')
        where r.status in ('open', 'offers_received', 'accepted')
        group by r.category_id
        order by count(o.id)::numeric / greatest(count(distinct r.id), 1), count(distinct r.id) desc
        limit 10
      ) q
    ), '[]'::jsonb)
  ) into v_result;
  return v_result;
end;
$$;

create or replace function public.expire_hanouti_find_items()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_request public.hanouti_find_requests;
  v_offer public.hanouti_find_offers;
  v_count integer := 0;
  v_merchant_id uuid;
begin
  for v_request in
    select r.*
    from public.hanouti_find_requests r
    where r.status in ('open', 'offers_received')
      and exists (
        select 1
        from public.hanouti_find_offers o
        where o.request_id = r.id and o.status = 'active' and o.expires_at <= now()
      )
    order by r.id
  loop
    select * into v_request
    from public.hanouti_find_requests
    where id = v_request.id
    for update;

    for v_offer in
      update public.hanouti_find_offers
      set status = 'expired', updated_at = now()
      where request_id = v_request.id
        and status = 'active'
        and expires_at <= now()
      returning *
    loop
      insert into public.notifications (
        user_id, title_ar, title_fr, title_en, body_ar, body_fr, body_en,
        type, reference_id
      )
      values (
        v_offer.merchant_id,
        'انتهت صلاحية عرضك',
        'Votre offre a expiré',
        'Your offer expired',
        'انتهت صلاحية عرضك على أحد طلبات HANOUTI FIND.',
        'Votre offre sur une demande HANOUTI FIND a expiré.',
        'Your offer on a HANOUTI FIND request has expired.',
        'find',
        v_offer.request_id::text
      );

      insert into public.notifications (
        user_id, title_ar, title_fr, title_en, body_ar, body_fr, body_en,
        type, reference_id
      )
      values (
        v_request.customer_id,
        'انتهت صلاحية أحد العروض',
        'Une offre a expiré',
        'An offer expired',
        'انتهت صلاحية عرض على طلب HANOUTI FIND تتابعه.',
        'Une offre sur une demande HANOUTI FIND que vous suivez a expiré.',
        'An offer on a HANOUTI FIND request you follow has expired.',
        'find',
        v_offer.request_id::text
      );
      v_count := v_count + 1;
    end loop;

    update public.hanouti_find_requests
    set status = 'open', updated_at = now()
    where id = v_request.id
      and status = 'offers_received'
      and expires_at > now()
      and not exists (
        select 1 from public.hanouti_find_offers o
        where o.request_id = v_request.id and o.status = 'active'
      );
  end loop;

  for v_request in
    update public.hanouti_find_requests
    set status = 'expired', updated_at = now()
    where status in ('open', 'offers_received') and expires_at <= now()
    returning *
  loop
    for v_merchant_id in
      update public.hanouti_find_offers
      set status = 'expired', updated_at = now()
      where request_id = v_request.id and status = 'active'
      returning merchant_id
    loop
      insert into public.notifications (
        user_id, title_ar, title_fr, title_en, body_ar, body_fr, body_en,
        type, reference_id
      )
      values (
        v_merchant_id,
        'انتهى طلب البحث',
        'La demande a expiré',
        'The product request expired',
        'انتهت صلاحية طلب ' || v_request.title,
        'La demande « ' || v_request.title || ' » a expiré.',
        'The request for ' || v_request.title || ' expired.',
        'find',
        v_request.id::text
      );
    end loop;
    insert into public.notifications (
      user_id, title_ar, title_fr, title_en, body_ar, body_fr, body_en,
      type, reference_id
    )
    values (
      v_request.customer_id,
      'انتهت صلاحية طلب البحث',
      'Votre demande a expiré',
      'Your product request expired',
      'انتهت صلاحية طلب ' || v_request.title,
      'Votre demande « ' || v_request.title || ' » a expiré.',
      'Your request for ' || v_request.title || ' expired.',
      'find',
      v_request.id::text
    );
    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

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
  v_request public.hanouti_find_requests;
  v_offer public.hanouti_find_offers;
begin
  if v_user_id is null or not public.is_account_active() then
    raise exception 'Authentication and an active account are required to place an order';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array'
     or jsonb_array_length(p_items) = 0 then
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
  if exists (
    select 1 from jsonb_array_elements(p_items) e
    where e->>'item_type' = 'find_offer'
  ) and jsonb_array_length(p_items) <> 1 then
    raise exception 'An accepted FIND offer must be ordered separately';
  end if;

  v_order_id := 'HNT-2026-' || lpad((floor(random() * 9000 + 1000))::int::text, 4, '0');

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_type := v_item->>'item_type';
    v_item_id := (v_item->>'item_id')::uuid;
    v_qty := (v_item->>'quantity')::integer;
    if v_qty is null or v_qty < 1 then
      raise exception 'Invalid item quantity';
    end if;

    if v_type = 'product' then
      v_has_product := true;
      select p.store_id, p.title_ar, p.title_en, p.price_dzd, p.stock
      into v_store_id, v_title_ar, v_title_en, v_price, v_stock
      from public.products p
      join public.stores s on s.id = p.store_id
      where p.id = v_item_id and p.is_active = true
        and p.moderation_status = 'approved'
        and s.is_active = true and s.approval_status = 'approved'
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
      where sv.id = v_item_id and sv.is_active = true
        and sv.moderation_status = 'approved'
        and s.is_active = true and s.approval_status = 'approved'
      for update of sv;
      if not found then
        raise exception 'Service not found, hidden, or store is currently unavailable';
      end if;
      if v_stock < v_qty then
        raise exception 'Insufficient availability for service %', v_title_en;
      end if;
    elsif v_type = 'find_offer' then
      if v_qty <> 1 then
        raise exception 'A FIND offer can only be ordered in the offered quantity';
      end if;
      select r, o into v_request, v_offer
      from public.hanouti_find_requests r
      join public.hanouti_find_offers o
        on o.request_id = r.id and r.accepted_offer_id = o.id
      join public.stores s on s.id = o.store_id
      join public.merchants m on m.id = s.owner_id
      join public.profiles p on p.id = s.owner_id
      where o.id = v_item_id
        and r.customer_id = v_user_id
        and r.status = 'accepted'
        and r.order_id is null
        and o.status = 'accepted'
        and not r.is_hidden and not o.is_hidden
        and s.is_active = true and s.approval_status = 'approved'
        and m.approval_status = 'approved'
        and p.role = 'merchant' and p.account_status = 'active'
      for update of r, o;
      if not found then
        raise exception 'Accepted FIND offer is unavailable or already ordered';
      end if;
      v_store_id := v_offer.store_id;
      v_title_ar := v_offer.product_name;
      v_title_en := v_offer.product_name;
      v_price := v_offer.price_dzd;
      v_has_product := true;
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
    v_qty := (v_item->>'quantity')::integer;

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
    elsif v_type = 'service' then
      select store_id, title_ar, title_en, price_dzd
      into v_store_id, v_title_ar, v_title_en, v_price
      from public.services where id = v_item_id;
      update public.services set available_slots = available_slots - v_qty where id = v_item_id;
      insert into public.order_items (
        order_id, store_id, item_type, service_id, title_ar, title_en, unit_price_dzd, quantity
      ) values (
        v_order_id, v_store_id, 'service', v_item_id, v_title_ar, v_title_en, v_price, v_qty
      );
    else
      select * into v_request from public.hanouti_find_requests
      where accepted_offer_id = v_item_id and customer_id = v_user_id
      for update;
      select * into v_offer from public.hanouti_find_offers
      where id = v_item_id and status = 'accepted'
      for update;
      if not found or v_request.order_id is not null then
        raise exception 'Accepted FIND offer is unavailable or already ordered';
      end if;
      v_store_id := v_offer.store_id;
      v_title_ar := v_offer.product_name;
      v_title_en := v_offer.product_name;
      v_price := v_offer.price_dzd;
      insert into public.order_items (
        order_id, store_id, item_type, find_offer_id,
        title_ar, title_en, unit_price_dzd, quantity
      ) values (
        v_order_id, v_store_id, 'product', v_offer.id,
        v_title_ar, v_title_en, v_price, 1
      );
      update public.hanouti_find_requests
      set order_id = v_order_id, updated_at = now()
      where id = v_request.id and order_id is null;
      if not found then
        raise exception 'Accepted FIND offer has already been ordered';
      end if;
      update public.hanouti_find_offers
      set order_id = v_order_id, updated_at = now()
      where id = v_offer.id;
    end if;
  end loop;

  insert into public.notifications (
    user_id, title_ar, title_en, body_ar, body_en, type, reference_id
  )
  values (
    v_user_id, 'تم تأكيد استلام طلبك', 'Order Received',
    'تم تسجيل الطلب رقم ' || v_order_id || ' بنجاح بنظام الدفع عند الاستلام.',
    'Order ' || v_order_id || ' has been placed with Cash on Delivery.',
    'order', v_order_id
  );

  for v_store_rec in
    select distinct s.owner_id, s.name_ar, s.name_en
    from public.order_items oi
    join public.stores s on s.id = oi.store_id
    where oi.order_id = v_order_id
  loop
    insert into public.notifications (
      user_id, title_ar, title_en, body_ar, body_en, type, reference_id
    )
    values (
      v_store_rec.owner_id,
      'طلب جديد لمتجرك: ' || v_store_rec.name_ar,
      'New Store Order: ' || v_store_rec.name_en,
      'وصلك طلب جديد برقم ' || v_order_id || ' من ' || trim(p_customer_name),
      'You received order ' || v_order_id || ' from ' || trim(p_customer_name),
      'order', v_order_id
    );
  end loop;
  return v_order;
end;
$$;

create or replace function public.create_hanouti_find_order(
  p_offer_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_wilaya text,
  p_commune text,
  p_delivery_address text,
  p_notes text default '',
  p_delivery_latitude double precision default null,
  p_delivery_longitude double precision default null
)
returns public.orders
language plpgsql
security invoker
set search_path = public
as $$
begin
  return public.place_hanouti_order(
    p_customer_name, p_customer_phone, p_wilaya, p_commune,
    p_delivery_address, p_notes,
    jsonb_build_array(jsonb_build_object(
      'item_type', 'find_offer', 'item_id', p_offer_id, 'quantity', 1
    )),
    p_delivery_latitude, p_delivery_longitude
  );
end;
$$;

create or replace function public.expire_hanouti_find_items_job()
returns void
language sql
security definer
set search_path = public
as $$
  select public.expire_hanouti_find_items();
$$;

revoke all on function public.create_hanouti_find_request(text, text, text, integer, integer, text, text, text) from public, anon;
revoke all on function public.upsert_hanouti_find_offer(uuid, uuid, text, text, integer, text, integer) from public, anon;
revoke all on function public.withdraw_hanouti_find_offer(uuid) from public, anon;
revoke all on function public.accept_hanouti_find_offer(uuid) from public, anon;
revoke all on function public.close_hanouti_find_request(uuid, text) from public, anon;
revoke all on function public.report_hanouti_find_content(text, uuid, text, text) from public, anon;
revoke all on function public.admin_moderate_hanouti_find_report(uuid, text, text) from public, anon;
revoke all on function public.admin_get_hanouti_find_stats() from public, anon;
revoke all on function public.expire_hanouti_find_items() from public, anon, authenticated;
revoke all on function public.create_hanouti_find_order(uuid, text, text, text, text, text, text, double precision, double precision) from public, anon;
revoke all on function public.expire_hanouti_find_items_job() from public, anon, authenticated;

grant execute on function public.create_hanouti_find_request(text, text, text, integer, integer, text, text, text) to authenticated;
grant execute on function public.upsert_hanouti_find_offer(uuid, uuid, text, text, integer, text, integer) to authenticated;
grant execute on function public.withdraw_hanouti_find_offer(uuid) to authenticated;
grant execute on function public.accept_hanouti_find_offer(uuid) to authenticated;
grant execute on function public.close_hanouti_find_request(uuid, text) to authenticated;
grant execute on function public.report_hanouti_find_content(text, uuid, text, text) to authenticated;
grant execute on function public.admin_moderate_hanouti_find_report(uuid, text, text) to authenticated;
grant execute on function public.admin_get_hanouti_find_stats() to authenticated;
grant execute on function public.create_hanouti_find_order(uuid, text, text, text, text, text, text, double precision, double precision) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'hanouti-find-images',
  'hanouti-find-images',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists "hanouti_find_images_upload_owner" on storage.objects;
create policy "hanouti_find_images_upload_owner" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'hanouti-find-images'
    and public.current_user_role() = 'customer'
    and public.is_account_active()
    and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "hanouti_find_images_read_authorized" on storage.objects;
create policy "hanouti_find_images_read_authorized" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'hanouti-find-images'
    and exists (
      select 1 from public.hanouti_find_requests r
      where r.image_path = name
        and public.can_access_hanouti_find_request(r.id)
        and (not r.is_hidden or public.is_admin() or public.is_content_moderator())
    )
  );
drop policy if exists "hanouti_find_images_delete_owner" on storage.objects;
create policy "hanouti_find_images_delete_owner" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'hanouti-find-images'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

do $$
declare
  v_job_exists boolean;
  v_job_id bigint;
begin
  if exists (select 1 from pg_extension where extname = 'pg_cron')
     and to_regnamespace('cron') is not null then
    execute 'select exists(select 1 from cron.job where jobname = $1)'
      into v_job_exists using 'hanouti-find-expiry';
    if not v_job_exists then
      execute 'select cron.schedule($1, $2, $3)'
        into v_job_id
        using 'hanouti-find-expiry', '*/15 * * * *',
              'select public.expire_hanouti_find_items_job()';
    end if;
  else
    raise notice 'pg_cron is unavailable; schedule expire_hanouti_find_items_job() before production use.';
  end if;
end;
$$;
