create or replace function public.get_homepage_best_seller_ids(
  p_days integer default 30,
  p_limit integer default 6
)
returns table (product_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select sales.product_id
  from (
    select
      oi.product_id,
      sum(oi.quantity) as units_sold,
      max(coalesce(o.delivered_at, o.created_at)) as last_sold_at
    from public.order_items as oi
    join public.orders as o on o.id = oi.order_id
    join public.products as p on p.id = oi.product_id
    join public.stores as s on s.id = p.store_id
    where oi.item_type = 'product'
      and oi.product_id is not null
      and oi.store_id = p.store_id
      and o.status = 'delivered'
      and coalesce(o.delivered_at, o.created_at) >=
        now() - (least(greatest(coalesce(p_days, 30), 1), 365) * interval '1 day')
      and p.is_active = true
      and p.moderation_status = 'approved'
      and p.stock > 0
      and s.is_active = true
      and s.approval_status = 'approved'
    group by oi.product_id
  ) as sales
  order by sales.units_sold desc, sales.last_sold_at desc, sales.product_id
  limit least(greatest(coalesce(p_limit, 6), 1), 12);
$$;

revoke all on function public.get_homepage_best_seller_ids(integer, integer)
  from public, anon, authenticated;
grant execute on function public.get_homepage_best_seller_ids(integer, integer)
  to anon, authenticated;
