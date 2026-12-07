-- HANOUTI: Restrict courier roster exposure to couriers relevant to a
-- merchant's active orders. This migration is not applied automatically.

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
declare
  v_actor uuid := auth.uid();
begin
  if v_actor is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_account_active() then
    raise exception 'Account is suspended';
  end if;

  if not (
    public.is_admin()
    or exists (
      select 1
      from public.profiles p
      where p.id = v_actor
        and p.role = 'merchant'
    )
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
    and (
      public.is_admin()
      or exists (
        select 1
        from public.orders o
        join public.order_items oi on oi.order_id = o.id
        join public.stores s on s.id = oi.store_id
        where s.owner_id = v_actor
          and o.status not in ('delivered', 'cancelled')
      )
    )
  order by
    coalesce(c.is_available, true) desc,
    p.full_name asc;
end;
$$;
