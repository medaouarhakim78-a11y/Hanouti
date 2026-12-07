-- HANOUTI LOCAL: local discovery metadata.
-- Intentionally does not change orders, checkout, delivery fee, or payment logic.
-- Apply only after reviewing the target Supabase environment.

alter table public.stores
  add column if not exists supports_delivery boolean not null default true,
  add column if not exists supports_pickup boolean not null default false,
  add column if not exists pickup_instructions text not null default '',
  add column if not exists pickup_lead_time_minutes integer not null default 30
    check (pickup_lead_time_minutes >= 0),
  add column if not exists delivery_radius_km double precision
    check (delivery_radius_km is null or delivery_radius_km > 0),
  add column if not exists opening_hours_text text not null default '';

create index if not exists idx_stores_local_discovery
  on public.stores (is_active, approval_status, commune, category_id)
  where is_active = true and approval_status = 'approved';
