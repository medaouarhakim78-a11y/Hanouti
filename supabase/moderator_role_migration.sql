begin;

alter table public.profiles
  drop constraint if exists profiles_role_check;

alter table public.profiles
  add constraint profiles_role_check
  check (role in ('customer', 'merchant', 'courier', 'moderator', 'admin', 'super_admin'));

create or replace function public.is_content_moderator()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role = 'moderator'
      and account_status = 'active'
  );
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
  v_target public.profiles;
  v_updated public.profiles;
  v_reason text := trim(coalesce(p_reason, ''));
  v_super_count integer;
begin
  if not public.is_super_admin() then
    raise exception 'Super Admin privileges required to change user roles';
  end if;

  if p_new_role not in ('customer', 'merchant', 'courier', 'moderator', 'admin', 'super_admin') then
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
  v_report public.review_reports;
  v_target_report_status text;
begin
  if not public.is_admin() and not public.is_content_moderator() then
    raise exception 'Content moderation privileges required';
  end if;

  if p_status not in ('published', 'hidden', 'removed') then
    raise exception 'Invalid moderation status';
  end if;

  select status into v_old_status
  from public.reviews
  where id = p_review_id
  for update;

  if not found then
    raise exception 'Review not found';
  end if;

  if public.is_content_moderator() and not public.is_admin() then
    if p_report_id is null or p_status not in ('published', 'hidden') then
      raise exception 'Content moderators can only handle reported reviews';
    end if;

    if p_status = 'published' and v_old_status <> 'published' then
      raise exception 'Content moderators cannot restore hidden reviews';
    end if;

    if p_status = 'hidden'
       and p_report_status is not null
       and p_report_status <> 'action_taken' then
      raise exception 'Invalid report resolution for content moderator';
    end if;

    if p_status = 'published'
       and p_report_status is not null
       and p_report_status not in ('dismissed', 'reviewed') then
      raise exception 'Invalid report resolution for content moderator';
    end if;

    select * into v_report
    from public.review_reports
    where id = p_report_id
    for update;

    if not found then
      raise exception 'Pending report not found for this review';
    end if;

    if v_report.review_id <> p_review_id or v_report.status <> 'pending' then
      raise exception 'Pending report not found for this review';
    end if;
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

create or replace function public.dismiss_hanouti_review_report(
  p_report_id uuid,
  p_admin_note text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report public.review_reports;
begin
  if not public.is_admin() and not public.is_content_moderator() then
    raise exception 'Content moderation privileges required';
  end if;

  select * into v_report
  from public.review_reports
  where id = p_report_id
  for update;

  if not found then
    raise exception 'Pending review report not found';
  end if;

  if v_report.status <> 'pending' then
    raise exception 'Pending review report not found';
  end if;

  update public.review_reports
  set
    status = 'dismissed',
    admin_note = nullif(trim(coalesce(p_admin_note, '')), ''),
    resolved_by = auth.uid(),
    resolved_at = now()
  where id = p_report_id;

  perform public.log_admin_action(
    'dismiss_review_report',
    'review_report',
    p_report_id::text,
    'تم رفض بلاغ تقييم',
    'Dismissed review report',
    p_admin_note,
    jsonb_build_object('status', v_report.status),
    jsonb_build_object('status', 'dismissed')
  );
end;
$$;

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
    where role in ('moderator', 'admin', 'super_admin')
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

drop policy if exists "reviews_public_read" on public.reviews;
create policy "reviews_public_read" on public.reviews
  for select using (
    status = 'published'
    or auth.uid() = author_id
    or public.is_admin()
    or (
      public.is_content_moderator()
      and exists (
        select 1 from public.review_reports rr
        where rr.review_id = reviews.id
          and rr.status = 'pending'
      )
    )
  );

drop policy if exists "review_reports_select_own_or_admin" on public.review_reports;
create policy "review_reports_select_own_or_admin" on public.review_reports
  for select to authenticated
  using (
    auth.uid() = reporter_id
    or public.is_admin()
    or (public.is_content_moderator() and status = 'pending')
  );

revoke all on function public.is_content_moderator() from public;
grant execute on function public.is_content_moderator() to anon, authenticated;
revoke all on function public.moderate_hanouti_review(uuid, text, text, uuid, text) from public, anon;
grant execute on function public.moderate_hanouti_review(uuid, text, text, uuid, text) to authenticated;
revoke all on function public.dismiss_hanouti_review_report(uuid, text) from public, anon;
grant execute on function public.dismiss_hanouti_review_report(uuid, text) to authenticated;

commit;
