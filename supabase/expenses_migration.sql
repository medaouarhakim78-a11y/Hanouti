-- HANOUTI Merchant Expenses
create table if not exists public.expenses (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  amount integer not null check (amount >= 0),
  description text,
  category text not null check (category in ('store', 'delivery', 'equipment', 'other')),
  date date not null default current_date,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.expenses enable row level security;

drop policy if exists "expenses_owner_or_admin_select" on public.expenses;
create policy "expenses_owner_or_admin_select"
  on public.expenses
  for select
  to authenticated
  using (created_by = auth.uid() or public.is_admin());

drop policy if exists "expenses_owner_or_admin_insert" on public.expenses;
create policy "expenses_owner_or_admin_insert"
  on public.expenses
  for insert
  to authenticated
  with check (created_by = auth.uid() or public.is_admin());

drop policy if exists "expenses_owner_or_admin_update" on public.expenses;
create policy "expenses_owner_or_admin_update"
  on public.expenses
  for update
  to authenticated
  using (created_by = auth.uid() or public.is_admin())
  with check (created_by = auth.uid() or public.is_admin());

drop policy if exists "expenses_owner_or_admin_delete" on public.expenses;
create policy "expenses_owner_or_admin_delete"
  on public.expenses
  for delete
  to authenticated
  using (created_by = auth.uid() or public.is_admin());
