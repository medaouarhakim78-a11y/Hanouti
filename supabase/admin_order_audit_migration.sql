-- Apply only after reviewing the target Supabase schema and deployment plan.
-- This updates the audited admin RPC only; it does not change RLS policies.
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

  if p_status is null or p_status not in ('new', 'pending', 'confirmed', 'preparing', 'ready', 'shipped', 'delivered', 'cancelled') then
    raise exception 'Invalid order status';
  end if;

  if v_old.status = p_status then
    raise exception 'Order already has the requested status';
  end if;

  if not (
    (v_old.status in ('new', 'pending') and p_status in ('confirmed', 'cancelled'))
    or (v_old.status = 'confirmed' and p_status in ('preparing', 'ready'))
    or (v_old.status = 'preparing' and p_status = 'ready')
    or (v_old.status = 'ready' and p_status = 'shipped')
    or (v_old.status = 'shipped' and p_status = 'delivered')
  ) and length(trim(coalesce(p_reason, ''))) < 3 then
    raise exception 'A reason of at least 3 characters is required for this order status override';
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
