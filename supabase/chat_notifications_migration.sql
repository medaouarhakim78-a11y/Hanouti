-- ============================================================================
-- HANOUTI – حانوتي | Phase 6: Real-Time Messaging, Private Attachments & Notifications
-- Safe, idempotent migration for an existing HANOUTI Supabase database.
-- Run this in Supabase SQL Editor after schema.sql / orders_delivery_migration.sql.
-- ============================================================================

-- 1. Extend message_threads with optional Product/Service and Order context
alter table public.message_threads
  add column if not exists listing_type text check (listing_type in ('product', 'service')),
  add column if not exists listing_id uuid,
  add column if not exists listing_title_ar text,
  add column if not exists listing_title_en text,
  add column if not exists order_id text references public.orders(id) on delete set null;

-- Replace single-thread-per-store constraint with context-aware partial unique indexes
alter table public.message_threads
  drop constraint if exists message_threads_customer_id_store_id_key;

create unique index if not exists idx_threads_unique_general
  on public.message_threads (customer_id, store_id)
  where listing_id is null and order_id is null;

create unique index if not exists idx_threads_unique_listing
  on public.message_threads (customer_id, store_id, listing_id)
  where listing_id is not null and order_id is null;

create unique index if not exists idx_threads_unique_order
  on public.message_threads (customer_id, store_id, order_id)
  where order_id is not null;

create index if not exists idx_threads_customer_updated
  on public.message_threads (customer_id, updated_at desc);

create index if not exists idx_threads_store_updated
  on public.message_threads (store_id, updated_at desc);

-- 2. Extend messages with private image attachment metadata and read receipts
alter table public.messages
  add column if not exists attachment_path text,
  add column if not exists attachment_mime text,
  add column if not exists attachment_size integer,
  add column if not exists is_read boolean not null default false,
  add column if not exists read_at timestamptz;

alter table public.messages
  drop constraint if exists messages_body_or_attachment_check;

alter table public.messages
  add constraint messages_body_or_attachment_check
  check (length(trim(body)) > 0 or (attachment_path is not null and length(trim(attachment_path)) > 0));

create index if not exists idx_messages_thread_created
  on public.messages (thread_id, created_at asc);

create index if not exists idx_messages_unread
  on public.messages (thread_id, sender_id, is_read)
  where is_read = false;

-- 3. Extend notifications with source_key deduplication support
alter table public.notifications
  add column if not exists source_key text;

create unique index if not exists idx_notifications_user_source_key
  on public.notifications (user_id, source_key)
  where source_key is not null;

-- 4. Thread Access Helper & Strict RLS Policies
create or replace function public.can_access_thread(p_thread_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.message_threads th
    where th.id = p_thread_id
      and (th.customer_id = auth.uid() or public.owns_store(th.store_id))
  );
$$;

drop policy if exists "threads_select_participant" on public.message_threads;
create policy "threads_select_participant" on public.message_threads
  for select using (auth.uid() = customer_id or public.owns_store(store_id));

drop policy if exists "threads_insert_customer" on public.message_threads;
drop policy if exists "threads_insert_participant" on public.message_threads;
create policy "threads_insert_participant" on public.message_threads
  for insert with check (
    auth.uid() = customer_id
    or (
      public.owns_store(store_id)
      and order_id is not null
      and exists (
        select 1
        from public.orders o
        join public.order_items oi on oi.order_id = o.id
        where o.id = order_id
          and o.customer_id = customer_id
          and oi.store_id = store_id
      )
    )
  );

drop policy if exists "messages_select_participant" on public.messages;
create policy "messages_select_participant" on public.messages
  for select using (public.can_access_thread(thread_id));

drop policy if exists "messages_insert_participant" on public.messages;
create policy "messages_insert_participant" on public.messages
  for insert with check (
    auth.uid() = sender_id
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

drop policy if exists "messages_update_read_receipt" on public.messages;
create policy "messages_update_read_receipt" on public.messages
  for update using (
    public.can_access_thread(thread_id)
    and sender_id <> auth.uid()
  )
  with check (
    public.can_access_thread(thread_id)
    and sender_id <> auth.uid()
    and is_read = true
  );

-- Prevent modification of immutable message content/metadata during read-receipt updates
create or replace function public.protect_message_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.id := old.id;
  new.thread_id := old.thread_id;
  new.sender_id := old.sender_id;
  new.sender_role := old.sender_role;
  new.sender_name := old.sender_name;
  new.body := old.body;
  new.attachment_path := old.attachment_path;
  new.attachment_mime := old.attachment_mime;
  new.attachment_size := old.attachment_size;
  new.created_at := old.created_at;
  if new.is_read = true and old.read_at is null then
    new.read_at := coalesce(new.read_at, now());
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_message_columns on public.messages;
create trigger trg_protect_message_columns
  before update on public.messages
  for each row execute function public.protect_message_columns();

-- 5. Notifications RLS Policies (Select, Update own, Delete own)
drop policy if exists "notifications_select_own" on public.notifications;
create policy "notifications_select_own" on public.notifications
  for select using (auth.uid() = user_id);

drop policy if exists "notifications_update_own" on public.notifications;
create policy "notifications_update_own" on public.notifications
  for update using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "notifications_delete_own" on public.notifications;
create policy "notifications_delete_own" on public.notifications
  for delete using (auth.uid() = user_id);

-- 6. Secure RPC to open/find context-aware Customer <-> Merchant threads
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

  select id, owner_id, name_ar, name_en
  into v_store
  from public.stores
  where id = p_store_id;

  if not found then
    raise exception 'Store not found';
  end if;

  -- Merchant initiating chat with a customer (e.g. regarding an order)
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

  -- Validate optional order link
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

  -- Validate optional product/service link (only when not scoped to an order)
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

  -- Lookup existing thread matching the exact context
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

-- 7. Secure RPC to mark incoming messages in a thread as read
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

  -- Also clear unread message notifications linked to this thread for the current user
  update public.notifications
  set is_read = true
  where user_id = v_caller
    and type = 'message'
    and reference_id = p_thread_id::text
    and is_read = false;

  return v_updated;
end;
$$;

-- 8. Trigger on messages insert: bump thread updated_at & create deduplicated notification
create or replace function public.on_message_inserted_notify()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_thread record;
  v_recipient_id uuid;
  v_snippet_ar text;
  v_snippet_en text;
  v_title_ar text;
  v_title_en text;
begin
  update public.message_threads
  set updated_at = new.created_at
  where id = new.thread_id;

  select
    th.customer_id,
    th.customer_name,
    th.subject,
    s.owner_id as merchant_id,
    s.name_ar as store_name_ar,
    s.name_en as store_name_en
  into v_thread
  from public.message_threads th
  join public.stores s on s.id = th.store_id
  where th.id = new.thread_id;

  if not found then
    return new;
  end if;

  if new.sender_role = 'customer' then
    v_recipient_id := v_thread.merchant_id;
    v_title_ar := 'رسالة جديدة من ' || new.sender_name;
    v_title_en := 'New message from ' || new.sender_name;
  else
    v_recipient_id := v_thread.customer_id;
    v_title_ar := 'رد جديد من ' || v_thread.store_name_ar;
    v_title_en := 'New reply from ' || coalesce(nullif(v_thread.store_name_en, ''), v_thread.store_name_ar);
  end if;

  if v_recipient_id is null or v_recipient_id = new.sender_id then
    return new;
  end if;

  if length(trim(new.body)) > 0 then
    v_snippet_ar := left(trim(new.body), 120);
    v_snippet_en := left(trim(new.body), 120);
  else
    v_snippet_ar := 'أرسل صورة مرفقة في المحادثة';
    v_snippet_en := 'Sent an image attachment';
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
    v_recipient_id,
    v_title_ar,
    v_title_en,
    v_snippet_ar,
    v_snippet_en,
    'message',
    new.thread_id::text,
    'msg:' || new.id::text
  )
  on conflict (user_id, source_key) where source_key is not null do nothing;

  return new;
end;
$$;

drop trigger if exists trg_on_message_inserted_notify on public.messages;
create trigger trg_on_message_inserted_notify
  after insert on public.messages
  for each row execute function public.on_message_inserted_notify();

-- 9. Private Storage Bucket & Participant-Only RLS for Chat Image Attachments
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'hanouti-chat-attachments',
  'hanouti-chat-attachments',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = false,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

drop policy if exists "hanouti_chat_attachments_select_participant" on storage.objects;
create policy "hanouti_chat_attachments_select_participant" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'hanouti-chat-attachments'
    and exists (
      select 1 from public.message_threads th
      where th.id::text = (storage.foldername(name))[1]
        and (th.customer_id = auth.uid() or public.owns_store(th.store_id))
    )
  );

drop policy if exists "hanouti_chat_attachments_insert_participant" on storage.objects;
create policy "hanouti_chat_attachments_insert_participant" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'hanouti-chat-attachments'
    and (storage.foldername(name))[2] = auth.uid()::text
    and exists (
      select 1 from public.message_threads th
      where th.id::text = (storage.foldername(name))[1]
        and (th.customer_id = auth.uid() or public.owns_store(th.store_id))
    )
  );

drop policy if exists "hanouti_chat_attachments_delete_owner" on storage.objects;
create policy "hanouti_chat_attachments_delete_owner" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'hanouti-chat-attachments'
    and (storage.foldername(name))[2] = auth.uid()::text
  );

-- 10. Enable Supabase Realtime Publication & Replica Identity
alter table public.messages replica identity full;
alter table public.notifications replica identity full;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'message_threads'
    ) then
      alter publication supabase_realtime add table public.message_threads;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages'
    ) then
      alter publication supabase_realtime add table public.messages;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
    ) then
      alter publication supabase_realtime add table public.notifications;
    end if;
  end if;
end $$;
