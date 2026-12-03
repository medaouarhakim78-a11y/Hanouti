-- ============================================================================
-- HANOUTI – حانوتي | Phase 7 Migration: Reviews, Verified Buyers & Moderation
-- Idempotent migration (safe to run multiple times in Supabase SQL Editor)
-- ============================================================================

-- 1. Drop legacy item_type check constraint on public.reviews so we can support 'store' too
do $$
declare
  v_con record;
begin
  for v_con in
    select conname
    from pg_constraint
    where conrelid = 'public.reviews'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%item_type%'
  loop
    execute format('alter table public.reviews drop constraint if exists %I', v_con.conname);
  end loop;
end $$;

-- 2. Extend existing public.reviews table cleanly (no duplicate review tables)
alter table public.reviews
  add column if not exists order_id text references public.orders(id) on delete cascade,
  add column if not exists is_verified_purchase boolean not null default false,
  add column if not exists attachment_urls text[] not null default '{}',
  add column if not exists status text not null default 'published',
  add column if not exists edit_count integer not null default 0,
  add column if not exists edited_at timestamptz,
  add column if not exists moderation_note text,
  add column if not exists moderated_by uuid references public.profiles(id) on delete set null,
  add column if not exists moderated_at timestamptz,
  add column if not exists updated_at timestamptz not null default now();

alter table public.reviews
  drop constraint if exists reviews_item_type_check,
  add constraint reviews_item_type_check check (item_type in ('product', 'service', 'store'));

alter table public.reviews
  drop constraint if exists reviews_status_check,
  add constraint reviews_status_check check (status in ('published', 'hidden', 'removed'));

alter table public.reviews
  drop constraint if exists reviews_target_consistency_check,
  add constraint reviews_target_consistency_check check (
    (item_type = 'product' and product_id is not null and service_id is null)
    or (item_type = 'service' and service_id is not null and product_id is null)
    or (item_type = 'store' and product_id is null and service_id is null)
  );

alter table public.reviews
  drop constraint if exists reviews_max_attachments_check,
  add constraint reviews_max_attachments_check check (
    coalesce(array_length(attachment_urls, 1), 0) <= 3
  );

-- Update default ratings on stores/products/services from 5.0 to 0.0 when no reviews exist
alter table public.stores alter column rating set default 0.0;
alter table public.products alter column rating set default 0.0;
alter table public.services alter column rating set default 0.0;

-- Prevent duplicate reviews for the same item or store within the same delivered order
create unique index if not exists idx_reviews_unique_product_per_order
  on public.reviews(author_id, order_id, product_id)
  where item_type = 'product' and order_id is not null and product_id is not null;

create unique index if not exists idx_reviews_unique_service_per_order
  on public.reviews(author_id, order_id, service_id)
  where item_type = 'service' and order_id is not null and service_id is not null;

create unique index if not exists idx_reviews_unique_store_per_order
  on public.reviews(author_id, order_id, store_id)
  where item_type = 'store' and order_id is not null;

create index if not exists idx_reviews_store_status
  on public.reviews(store_id, status, created_at desc);

create index if not exists idx_reviews_author
  on public.reviews(author_id, created_at desc);

-- 3. Create review_reports table for reporting fake/abusive reviews & admin moderation
create table if not exists public.review_reports (
  id uuid primary key default gen_random_uuid(),
  review_id uuid not null references public.reviews(id) on delete cascade,
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  reporter_name text not null default '',
  reason text not null check (reason in ('fake', 'spam', 'offensive', 'irrelevant', 'other')),
  details text not null default '',
  status text not null default 'pending' check (status in ('pending', 'reviewed', 'dismissed', 'action_taken')),
  admin_note text,
  resolved_by uuid references public.profiles(id) on delete set null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  constraint review_reports_unique_reporter_per_review unique (review_id, reporter_id)
);

create index if not exists idx_review_reports_status
  on public.review_reports(status, created_at desc);

create index if not exists idx_review_reports_review
  on public.review_reports(review_id);

-- 4. Server-side eligibility verification helper (blocks fake reviews & self-reviews)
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

-- 5. Review rating aggregation helper & trigger (handles INSERT, UPDATE, DELETE and published-only filtering)
create or replace function public.recalculate_target_ratings(
  p_item_type text,
  p_product_id uuid,
  p_service_id uuid,
  p_store_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if p_item_type = 'product' and p_product_id is not null then
    update public.products
    set
      rating = coalesce(
        (
          select round(avg(rating)::numeric, 1)
          from public.reviews
          where product_id = p_product_id and status = 'published'
        ),
        0.0
      ),
      review_count = (
        select count(*)
        from public.reviews
        where product_id = p_product_id and status = 'published'
      )
    where id = p_product_id;
  elsif p_item_type = 'service' and p_service_id is not null then
    update public.services
    set
      rating = coalesce(
        (
          select round(avg(rating)::numeric, 1)
          from public.reviews
          where service_id = p_service_id and status = 'published'
        ),
        0.0
      ),
      review_count = (
        select count(*)
        from public.reviews
        where service_id = p_service_id and status = 'published'
      )
    where id = p_service_id;
  end if;

  if p_store_id is not null then
    update public.stores
    set
      rating = coalesce(
        (
          select round(avg(rating)::numeric, 1)
          from public.reviews
          where store_id = p_store_id and status = 'published'
        ),
        0.0
      ),
      review_count = (
        select count(*)
        from public.reviews
        where store_id = p_store_id and status = 'published'
      )
    where id = p_store_id;
  end if;
end;
$$;

create or replace function public.sync_review_ratings()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op = 'DELETE' then
    perform public.recalculate_target_ratings(old.item_type, old.product_id, old.service_id, old.store_id);
    return old;
  end if;

  perform public.recalculate_target_ratings(new.item_type, new.product_id, new.service_id, new.store_id);
  return new;
end;
$$;

drop trigger if exists on_review_inserted on public.reviews;
drop trigger if exists on_review_changed on public.reviews;
create trigger on_review_changed
  after insert or update or delete on public.reviews
  for each row execute function public.sync_review_ratings();

-- 6. Insert / Update tamper-protection triggers on public.reviews
create or replace function public.prepare_review_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_author_name text;
begin
  if v_caller is null then
    raise exception 'Authentication required to submit a review';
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

  return new;
end;
$$;

drop trigger if exists trg_prepare_review_insert on public.reviews;
create trigger trg_prepare_review_insert
  before insert on public.reviews
  for each row execute function public.prepare_review_insert();

create or replace function public.protect_review_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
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

drop trigger if exists trg_protect_review_updates on public.reviews;
create trigger trg_protect_review_updates
  before update on public.reviews
  for each row execute function public.protect_review_updates();

-- 7. Dedicated RPCs for Review Submission, Editing, Reporting & Admin Moderation
create or replace function public.submit_hanouti_review(
  p_item_type text,
  p_listing_id uuid,
  p_store_id uuid,
  p_order_id text,
  p_rating integer,
  p_comment text,
  p_attachment_urls text[] default '{}'
)
returns public.reviews
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_product_id uuid := case when p_item_type = 'product' then p_listing_id else null end;
  v_service_id uuid := case when p_item_type = 'service' then p_listing_id else null end;
  v_author_name text;
  v_review public.reviews;
begin
  if v_caller is null then
    raise exception 'Authentication required';
  end if;

  if p_item_type not in ('product', 'service', 'store') then
    raise exception 'Invalid review target type';
  end if;

  if not public.can_submit_hanouti_review(p_item_type, v_product_id, v_service_id, p_store_id, p_order_id) then
    raise exception 'Review allowed only after delivery of an eligible order containing this product or store';
  end if;

  select full_name into v_author_name from public.profiles where id = v_caller;

  insert into public.reviews (
    item_type,
    product_id,
    service_id,
    store_id,
    order_id,
    author_id,
    author_name,
    rating,
    comment,
    attachment_urls,
    is_verified_purchase,
    status
  )
  values (
    p_item_type,
    v_product_id,
    v_service_id,
    p_store_id,
    p_order_id,
    v_caller,
    coalesce(nullif(trim(v_author_name), ''), 'زبون حانوتي'),
    p_rating,
    trim(coalesce(p_comment, '')),
    coalesce(p_attachment_urls, '{}'),
    true,
    'published'
  )
  returning * into v_review;

  return v_review;
end;
$$;

create or replace function public.update_hanouti_review(
  p_review_id uuid,
  p_rating integer,
  p_comment text,
  p_attachment_urls text[] default '{}'
)
returns public.reviews
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_review public.reviews;
begin
  if v_caller is null then
    raise exception 'Authentication required';
  end if;

  update public.reviews
  set
    rating = p_rating,
    comment = trim(coalesce(p_comment, '')),
    attachment_urls = coalesce(p_attachment_urls, '{}')
  where id = p_review_id
    and author_id = v_caller
  returning * into v_review;

  if not found then
    raise exception 'Review not found or not owned by caller';
  end if;

  return v_review;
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
    review_id,
    reporter_id,
    reporter_name,
    reason,
    details,
    status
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
  v_review public.reviews;
  v_target_report_status text;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;

  if p_status not in ('published', 'hidden', 'removed') then
    raise exception 'Invalid moderation status';
  end if;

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

  return v_review;
end;
$$;

-- 8. Notifications for New Verified Reviews & New Review Reports
create or replace function public.on_review_inserted_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_store record;
begin
  select owner_id, name_ar, name_en
  into v_store
  from public.stores
  where id = new.store_id;

  if not found or v_store.owner_id is null or v_store.owner_id = new.author_id then
    return new;
  end if;

  insert into public.notifications (
    user_id,
    title_ar,
    title_en,
    body_ar,
    body_en,
    type,
    reference_id,
    source_key
  )
  values (
    v_store.owner_id,
    'تقييم موثّق جديد (' || new.rating || '/5)',
    'New Verified Review (' || new.rating || '/5)',
    'نشر ' || new.author_name || ' تقييماً جديداً على متجر ' || v_store.name_ar,
    new.author_name || ' posted a new review on ' || coalesce(nullif(v_store.name_en, ''), v_store.name_ar),
    'system',
    coalesce(new.product_id::text, new.service_id::text, new.store_id::text),
    'revnew:' || new.id::text
  )
  on conflict (user_id, source_key) where source_key is not null do nothing;

  return new;
end;
$$;

drop trigger if exists trg_on_review_inserted_notify on public.reviews;
create trigger trg_on_review_inserted_notify
  after insert on public.reviews
  for each row execute function public.on_review_inserted_notify();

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
    select id from public.profiles where role = 'admin'
  loop
    insert into public.notifications (
      user_id,
      title_ar,
      title_en,
      body_ar,
      body_en,
      type,
      reference_id,
      source_key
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

drop trigger if exists trg_on_review_report_inserted_notify on public.review_reports;
create trigger trg_on_review_report_inserted_notify
  after insert on public.review_reports
  for each row execute function public.on_review_report_inserted_notify();

-- 9. Strict Row-Level Security (RLS) on public.reviews & public.review_reports
alter table public.reviews enable row level security;
alter table public.review_reports enable row level security;

drop policy if exists "reviews_public_read" on public.reviews;
create policy "reviews_public_read" on public.reviews
  for select using (
    status = 'published'
    or auth.uid() = author_id
    or public.is_admin()
  );

drop policy if exists "reviews_insert_authenticated" on public.reviews;
drop policy if exists "reviews_insert_verified_buyer" on public.reviews;
create policy "reviews_insert_verified_buyer" on public.reviews
  for insert to authenticated
  with check (
    auth.uid() = author_id
    and public.can_submit_hanouti_review(item_type, product_id, service_id, store_id, order_id)
  );

drop policy if exists "reviews_update_author_or_admin" on public.reviews;
create policy "reviews_update_author_or_admin" on public.reviews
  for update to authenticated
  using (
    (auth.uid() = author_id and status = 'published')
    or public.is_admin()
  )
  with check (
    (auth.uid() = author_id and status = 'published')
    or public.is_admin()
  );

drop policy if exists "reviews_delete_admin" on public.reviews;
create policy "reviews_delete_admin" on public.reviews
  for delete to authenticated
  using (public.is_admin());

drop policy if exists "review_reports_select_own_or_admin" on public.review_reports;
create policy "review_reports_select_own_or_admin" on public.review_reports
  for select to authenticated
  using (auth.uid() = reporter_id or public.is_admin());

drop policy if exists "review_reports_insert_authenticated" on public.review_reports;
create policy "review_reports_insert_authenticated" on public.review_reports
  for insert to authenticated
  with check (
    auth.uid() = reporter_id
    and exists (
      select 1 from public.reviews r
      where r.id = review_id
        and r.author_id <> auth.uid()
        and r.status = 'published'
    )
  );

drop policy if exists "review_reports_update_admin" on public.review_reports;
create policy "review_reports_update_admin" on public.review_reports
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "review_reports_delete_admin" on public.review_reports;
create policy "review_reports_delete_admin" on public.review_reports
  for delete to authenticated
  using (public.is_admin());

-- 10. Storage Bucket & Policies for Real Review Photos ('hanouti-reviews')
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'hanouti-reviews',
  'hanouti-reviews',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

drop policy if exists "hanouti_reviews_public_read" on storage.objects;
create policy "hanouti_reviews_public_read" on storage.objects
  for select using (bucket_id = 'hanouti-reviews');

drop policy if exists "hanouti_reviews_verified_buyer_insert" on storage.objects;
create policy "hanouti_reviews_verified_buyer_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'hanouti-reviews'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.orders o
      where o.customer_id = auth.uid()
        and o.status = 'delivered'
    )
  );

drop policy if exists "hanouti_reviews_owner_or_admin_delete" on storage.objects;
create policy "hanouti_reviews_owner_or_admin_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'hanouti-reviews'
    and ((storage.foldername(name))[1] = auth.uid()::text or public.is_admin())
  );

-- 11. Backfill / Synchronize existing products, services, and stores from real published reviews
update public.products p
set
  rating = coalesce((select round(avg(r.rating)::numeric, 1) from public.reviews r where r.product_id = p.id and r.status = 'published'), 0.0),
  review_count = (select count(*) from public.reviews r where r.product_id = p.id and r.status = 'published');

update public.services sv
set
  rating = coalesce((select round(avg(r.rating)::numeric, 1) from public.reviews r where r.service_id = sv.id and r.status = 'published'), 0.0),
  review_count = (select count(*) from public.reviews r where r.service_id = sv.id and r.status = 'published');

update public.stores s
set
  rating = coalesce((select round(avg(r.rating)::numeric, 1) from public.reviews r where r.store_id = s.id and r.status = 'published'), 0.0),
  review_count = (select count(*) from public.reviews r where r.store_id = s.id and r.status = 'published');

-- 12. Realtime Publication for Live Reviews & Admin Reports
alter table public.reviews replica identity full;
alter table public.review_reports replica identity full;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'reviews'
    ) then
      alter publication supabase_realtime add table public.reviews;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'review_reports'
    ) then
      alter publication supabase_realtime add table public.review_reports;
    end if;
  end if;
end $$;
