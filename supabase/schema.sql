-- ============================================================================
-- HANOUTI – حانوتي | Production PostgreSQL Schema, RLS Policies & Triggers
-- Starting in Chlef, Algeria · Prepared for Supabase Auth & PostgREST
-- ============================================================================

create extension if not exists "pgcrypto";
create extension if not exists "uuid-ossp";
create extension if not exists "postgis";

-- 1. PROFILES (1:1 with auth.users)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('customer', 'merchant', 'courier', 'moderator', 'admin', 'super_admin')) default 'customer',
  account_status text not null default 'active' check (account_status in ('active', 'suspended')),
  suspension_reason text,
  suspended_at timestamptz,
  suspended_by uuid references public.profiles(id) on delete set null,
  full_name text not null,
  email text not null,
  phone text not null default '',
  wilaya text not null default '02 - الشلف',
  commune text not null default 'الشلف وسط',
  preferred_language text not null check (preferred_language in ('ar', 'en')) default 'ar',
  created_at timestamptz not null default now()
);

-- 2. CUSTOMERS
create table if not exists public.customers (
  id uuid primary key references public.profiles(id) on delete cascade,
  default_wilaya text not null default '02 - الشلف',
  default_commune text not null default 'الشلف وسط',
  default_address text not null default '',
  saved_latitude double precision check (saved_latitude is null or (saved_latitude between -90 and 90)),
  saved_longitude double precision check (saved_longitude is null or (saved_longitude between -180 and 180)),
  location_consent_at timestamptz,
  created_at timestamptz not null default now()
);

-- 3. MERCHANTS
create table if not exists public.merchants (
  id uuid primary key references public.profiles(id) on delete cascade,
  business_phone text not null default '',
  is_approved boolean not null default false,
  approval_status text not null default 'pending' check (approval_status in ('pending', 'approved', 'rejected', 'suspended')),
  decision_reason text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 3B. COURIERS (Delivery Drivers)
create table if not exists public.couriers (
  id uuid primary key references public.profiles(id) on delete cascade,
  vehicle_type text not null default 'motorcycle' check (vehicle_type in ('motorcycle', 'car', 'van', 'bicycle')),
  wilaya text not null default '02 - الشلف',
  commune text not null default 'الشلف وسط',
  is_available boolean not null default false,
  approval_status text not null default 'pending' check (approval_status in ('pending', 'approved', 'rejected')),
  decision_reason text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  current_latitude double precision check (current_latitude is null or (current_latitude between -90 and 90)),
  current_longitude double precision check (current_longitude is null or (current_longitude between -180 and 180)),
  location_consent_at timestamptz,
  created_at timestamptz not null default now()
);

-- 4. STORES
create table if not exists public.stores (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.merchants(id) on delete cascade,
  name_ar text not null,
  name_en text not null,
  description_ar text not null default '',
  description_en text not null default '',
  category_id text not null default 'produce',
  wilaya text not null default '02 - الشلف',
  commune text not null default 'الشلف وسط',
  address text not null default '',
  phone text not null default '',
  latitude double precision check (latitude is null or (latitude between -90 and 90)),
  longitude double precision check (longitude is null or (longitude between -180 and 180)),
  location_updated_at timestamptz,
  cover_image text,
  rating numeric(2,1) not null default 0.0,
  review_count integer not null default 0,
  is_verified boolean not null default false,
  is_popular boolean not null default false,
  is_active boolean not null default false,
  approval_status text not null default 'pending' check (approval_status in ('pending', 'approved', 'rejected', 'suspended')),
  decision_reason text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);

-- 5. PRODUCTS
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  internal_code text unique,
  title_ar text not null,
  title_en text not null,
  description_ar text not null default '',
  description_en text not null default '',
  category_id text not null,
  price_dzd integer not null check (price_dzd > 0),
  original_price_dzd integer check (original_price_dzd is null or original_price_dzd > 0),
  purchase_price_dzd integer check (purchase_price_dzd is null or purchase_price_dzd >= 0),
  unit_label text,
  reorder_level integer not null default 5 check (reorder_level >= 0),
  stock integer not null default 1 check (stock >= 0),
  image_url text,
  illustration_key text,
  wilaya text not null default '02 - الشلف',
  commune text not null default 'الشلف وسط',
  rating numeric(2,1) not null default 0.0,
  review_count integer not null default 0,
  is_featured boolean not null default false,
  is_special_offer boolean not null default false,
  is_active boolean not null default true,
  moderation_status text not null default 'approved' check (moderation_status in ('pending', 'approved', 'hidden', 'rejected')),
  moderation_reason text,
  moderated_by uuid references public.profiles(id) on delete set null,
  moderated_at timestamptz,
  created_at timestamptz not null default now()
);

-- 6. SERVICES
create table if not exists public.services (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  title_ar text not null,
  title_en text not null,
  description_ar text not null default '',
  description_en text not null default '',
  category_id text not null default 'services',
  price_dzd integer not null check (price_dzd > 0),
  original_price_dzd integer check (original_price_dzd is null or original_price_dzd > 0),
  available_slots integer not null default 10 check (available_slots >= 0),
  image_url text,
  illustration_key text,
  service_mode text not null default 'on_site' check (service_mode in ('on_site', 'in_store', 'remote')),
  duration_label text not null default '',
  wilaya text not null default '02 - الشلف',
  commune text not null default 'الشلف وسط',
  rating numeric(2,1) not null default 0.0,
  review_count integer not null default 0,
  is_featured boolean not null default false,
  is_special_offer boolean not null default false,
  is_active boolean not null default true,
  moderation_status text not null default 'approved' check (moderation_status in ('pending', 'approved', 'hidden', 'rejected')),
  moderation_reason text,
  moderated_by uuid references public.profiles(id) on delete set null,
  moderated_at timestamptz,
  created_at timestamptz not null default now()
);

-- 7. ORDERS
create table if not exists public.orders (
  id text primary key,
  customer_id uuid not null references public.profiles(id) on delete restrict,
  customer_name text not null,
  customer_phone text not null,
  wilaya text not null,
  commune text not null,
  delivery_address text not null,
  delivery_latitude double precision check (delivery_latitude is null or (delivery_latitude between -90 and 90)),
  delivery_longitude double precision check (delivery_longitude is null or (delivery_longitude between -180 and 180)),
  notes text,
  subtotal_dzd integer not null check (subtotal_dzd >= 0),
  delivery_fee_dzd integer not null default 400 check (delivery_fee_dzd >= 0),
  total_dzd integer not null check (total_dzd >= 0),
  payment_method text not null default 'cash_on_delivery' check (payment_method in ('cash_on_delivery')),
  status text not null default 'new' check (status in ('new', 'pending', 'confirmed', 'preparing', 'ready', 'shipped', 'delivered', 'cancelled')),
  courier_id uuid references public.profiles(id) on delete set null,
  courier_name text,
  courier_phone text,
  assigned_by uuid references public.profiles(id) on delete set null,
  assigned_at timestamptz,
  picked_up_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now()
);

-- 8. ORDER ITEMS
create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id text not null references public.orders(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete restrict,
  item_type text not null check (item_type in ('product', 'service')),
  product_id uuid references public.products(id) on delete set null,
  service_id uuid references public.services(id) on delete set null,
  title_ar text not null,
  title_en text not null,
  unit_price_dzd integer not null check (unit_price_dzd > 0),
  quantity integer not null check (quantity > 0)
);

-- 9. MESSAGE THREADS & MESSAGES
create table if not exists public.message_threads (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles(id) on delete cascade,
  customer_name text not null,
  store_id uuid not null references public.stores(id) on delete cascade,
  subject text not null default '',
  listing_type text check (listing_type in ('product', 'service')),
  listing_id uuid,
  listing_title_ar text,
  listing_title_en text,
  order_id text references public.orders(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.message_threads(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  sender_role text not null check (sender_role in ('customer', 'merchant')),
  sender_name text not null,
  body text not null default '',
  attachment_path text,
  attachment_mime text,
  attachment_size integer,
  is_read boolean not null default false,
  read_at timestamptz,
  created_at timestamptz not null default now(),
  constraint messages_body_or_attachment_check
    check (length(trim(body)) > 0 or (attachment_path is not null and length(trim(attachment_path)) > 0))
);

-- 10. COMPLAINTS
create table if not exists public.complaints (
  tracking_code text primary key,
  user_id uuid references public.profiles(id) on delete set null,
  reporter_name text not null,
  reporter_email text not null,
  order_id text,
  category text not null check (category in ('order', 'merchant', 'product', 'service', 'platform')),
  subject text not null,
  details text not null,
  status text not null default 'submitted' check (status in ('submitted', 'under_review', 'resolved')),
  admin_note text,
  created_at timestamptz not null default now()
);

-- 11. REVIEWS & REVIEW REPORTS
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  item_type text not null check (item_type in ('product', 'service', 'store')),
  product_id uuid references public.products(id) on delete cascade,
  service_id uuid references public.services(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  order_id text references public.orders(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  author_name text not null,
  rating integer not null check (rating between 1 and 5),
  comment text not null,
  attachment_urls text[] not null default '{}',
  is_verified_purchase boolean not null default false,
  status text not null default 'published' check (status in ('published', 'hidden', 'removed')),
  edit_count integer not null default 0,
  edited_at timestamptz,
  moderation_note text,
  moderated_by uuid references public.profiles(id) on delete set null,
  moderated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reviews_target_consistency_check check (
    (item_type = 'product' and product_id is not null and service_id is null)
    or (item_type = 'service' and service_id is not null and product_id is null)
    or (item_type = 'store' and product_id is null and service_id is null)
  ),
  constraint reviews_max_attachments_check check (
    coalesce(array_length(attachment_urls, 1), 0) <= 3
  )
);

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

-- 12. NOTIFICATIONS
create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title_ar text not null,
  title_en text not null,
  body_ar text not null,
  body_en text not null,
  type text not null default 'system' check (type in ('order', 'message', 'complaint', 'system')),
  reference_id text,
  source_key text,
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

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

create index if not exists idx_expenses_created_by_date
  on public.expenses(created_by, date desc);

-- Helpful Indexes
create index if not exists idx_stores_owner on public.stores(owner_id);
create index if not exists idx_products_store on public.products(store_id);
create index if not exists idx_services_store on public.services(store_id);
create index if not exists idx_orders_customer on public.orders(customer_id);
create index if not exists idx_orders_courier on public.orders(courier_id, status, created_at desc);
create index if not exists idx_order_items_order on public.order_items(order_id);
create index if not exists idx_order_items_store on public.order_items(store_id);
create index if not exists idx_messages_thread on public.messages(thread_id);
create index if not exists idx_messages_thread_created on public.messages(thread_id, created_at asc);
create index if not exists idx_messages_unread on public.messages(thread_id, sender_id, is_read) where is_read = false;
create unique index if not exists idx_threads_unique_general on public.message_threads (customer_id, store_id) where listing_id is null and order_id is null;
create unique index if not exists idx_threads_unique_listing on public.message_threads (customer_id, store_id, listing_id) where listing_id is not null and order_id is null;
create unique index if not exists idx_threads_unique_order on public.message_threads (customer_id, store_id, order_id) where order_id is not null;
create index if not exists idx_threads_customer_updated on public.message_threads (customer_id, updated_at desc);
create index if not exists idx_threads_store_updated on public.message_threads (store_id, updated_at desc);
create index if not exists idx_reviews_product on public.reviews(product_id);
create index if not exists idx_reviews_service on public.reviews(service_id);
create unique index if not exists idx_reviews_unique_product_per_order on public.reviews(author_id, order_id, product_id) where item_type = 'product' and order_id is not null and product_id is not null;
create unique index if not exists idx_reviews_unique_service_per_order on public.reviews(author_id, order_id, service_id) where item_type = 'service' and order_id is not null and service_id is not null;
create unique index if not exists idx_reviews_unique_store_per_order on public.reviews(author_id, order_id, store_id) where item_type = 'store' and order_id is not null;
create index if not exists idx_reviews_store_status on public.reviews(store_id, status, created_at desc);
create index if not exists idx_reviews_author on public.reviews(author_id, created_at desc);
create index if not exists idx_review_reports_status on public.review_reports(status, created_at desc);
create index if not exists idx_review_reports_review on public.review_reports(review_id);
create index if not exists idx_notifications_user on public.notifications(user_id, created_at desc);
create unique index if not exists idx_notifications_user_source_key on public.notifications(user_id, source_key) where source_key is not null;
create index if not exists idx_stores_wilaya_commune_active on public.stores(wilaya, commune, is_active);
create index if not exists idx_stores_active_coords on public.stores(latitude, longitude) where is_active = true and latitude is not null and longitude is not null;
create index if not exists idx_products_category_active on public.products(category_id, is_active, created_at desc);
create index if not exists idx_services_category_active on public.services(category_id, is_active, created_at desc);
create index if not exists idx_orders_status_created on public.orders(status, created_at desc);
create index if not exists idx_complaints_user_created on public.complaints(user_id, created_at desc);

-- 13. CATEGORIES & ADMIN AUDIT LOGS
create table if not exists public.categories (
  id text primary key,
  name_ar text not null,
  name_fr text not null default '',
  name_en text not null,
  scope text not null default 'all' check (scope in ('all', 'product', 'service')),
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

insert into public.categories (id, name_ar, name_fr, name_en, scope, is_active, sort_order)
values
  ('produce', 'المنتجات المحلية والغذائية', 'Produits locaux & Alimentation', 'Local Produce & Food', 'product', true, 1),
  ('crafts', 'الحرف والمنزل', 'Artisanat & Maison', 'Artisan & Home', 'product', true, 2),
  ('tech', 'الإلكترونيات والتقنية', 'Électronique & Tech', 'Electronics & Tech', 'product', true, 3),
  ('fashion', 'الألبسة والأناقة', 'Mode & Vêtements', 'Fashion & Apparel', 'product', true, 4),
  ('beauty', 'العطور والعناية', 'Parfums & Soins', 'Fragrance & Care', 'product', true, 5),
  ('services', 'الخدمات المحلية', 'Services locaux', 'Local Services', 'service', true, 6),
  ('home-maintenance', 'الصيانة والتصليح', 'Maintenance & Réparation', 'Maintenance & Repair', 'service', true, 7),
  ('delivery-transport', 'التوصيل والنقل', 'Livraison & Transport', 'Delivery & Transport', 'service', true, 8)
on conflict (id) do nothing;

create table if not exists public.admin_audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text not null,
  actor_role text not null,
  action text not null,
  entity_type text not null check (
    entity_type in ('user', 'store', 'product', 'service', 'order', 'review', 'review_report', 'category', 'complaint', 'system')
  ),
  entity_id text not null,
  summary_ar text not null,
  summary_en text not null,
  reason text,
  before_state jsonb,
  after_state jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_profiles_role_status on public.profiles(role, account_status, created_at desc);
create index if not exists idx_stores_approval_status on public.stores(approval_status, is_active, created_at desc);
create index if not exists idx_couriers_approval_status on public.couriers(approval_status, created_at desc);
create index if not exists idx_products_moderation_status on public.products(moderation_status, is_active, created_at desc);
create index if not exists idx_services_moderation_status on public.services(moderation_status, is_active, created_at desc);
create index if not exists idx_categories_sort on public.categories(is_active, sort_order asc, id asc);
create index if not exists idx_admin_audit_logs_created on public.admin_audit_logs(created_at desc);
create index if not exists idx_admin_audit_logs_entity on public.admin_audit_logs(entity_type, entity_id, created_at desc);

-- ============================================================================
-- 14. SUPPLIERS (موردون)
-- ============================================================================
create table if not exists public.suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null default '',
  address text not null default '',
  outstanding_amount integer not null default 0 check (outstanding_amount >= 0),
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 14B. PRODUCT-SUPPLIER JUNCTION (المنتجات التي يوفرها كل مورد)
create table if not exists public.product_suppliers (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  supplier_id uuid not null references public.suppliers(id) on delete cascade,
  is_primary boolean not null default false,
  supplier_product_code text,
  created_at timestamptz not null default now(),
  unique(product_id, supplier_id)
);

create index if not exists idx_product_suppliers_product on public.product_suppliers(product_id);
create index if not exists idx_product_suppliers_supplier on public.product_suppliers(supplier_id);

create table if not exists public.purchase_invoices (
  id text primary key,
  supplier_id uuid not null references public.suppliers(id) on delete restrict,
  store_id uuid not null references public.stores(id) on delete restrict,
  invoice_number text not null,
  invoice_date timestamptz not null default now(),
  subtotal_dzd integer not null check (subtotal_dzd >= 0),
  tax_dzd integer not null default 0 check (tax_dzd >= 0),
  total_dzd integer not null check (total_dzd >= 0),
  paid_dzd integer not null default 0 check (paid_dzd >= 0),
  remaining_dzd integer not null check (remaining_dzd >= 0),
  status text not null default 'draft' check (status in ('draft', 'confirmed', 'paid', 'cancelled')),
  notes text,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_purchase_invoices_supplier on public.purchase_invoices(supplier_id);
create index if not exists idx_purchase_invoices_store on public.purchase_invoices(store_id);
create index if not exists idx_purchase_invoices_status on public.purchase_invoices(status);
create index if not exists idx_purchase_invoices_date on public.purchase_invoices(invoice_date desc);
create unique index if not exists idx_purchase_invoices_number on public.purchase_invoices(store_id, invoice_number);

create table if not exists public.purchase_invoice_items (
  id uuid primary key default gen_random_uuid(),
  purchase_invoice_id text not null references public.purchase_invoices(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  unit_price_dzd integer not null check (unit_price_dzd >= 0),
  line_total_dzd integer not null check (line_total_dzd >= 0),
  received_qty integer not null default 0 check (received_qty >= 0),
  created_at timestamptz not null default now()
);

create index if not exists idx_purchase_invoice_items_invoice on public.purchase_invoice_items(purchase_invoice_id);
create index if not exists idx_purchase_invoice_items_product on public.purchase_invoice_items(product_id);

-- 16. STOCK MOVEMENTS (سجل حركة المخزون)
create table if not exists public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products(id) on delete cascade,
  store_id uuid not null references public.stores(id) on delete cascade,
  movement_type text not null check (movement_type in ('in', 'out', 'adjustment', 'return')),
  quantity_delta integer not null,
  previous_stock integer not null check (previous_stock >= 0),
  new_stock integer not null check (new_stock >= 0),
  reference_type text check (reference_type in ('purchase', 'sale', 'return', 'count_adjustment', 'manual')),
  reference_id text,
  reason text,
  recorded_by uuid references public.profiles(id) on delete set null,
  recorded_at timestamptz not null default now()
);

create index if not exists idx_stock_movements_product on public.stock_movements(product_id);
create index if not exists idx_stock_movements_store on public.stock_movements(store_id);
create index if not exists idx_stock_movements_created on public.stock_movements(recorded_at desc);
create index if not exists idx_stock_movements_type on public.stock_movements(movement_type);

-- 17. STOCK COUNTS (جلسات الجرد)
create table if not exists public.stock_counts (
  id uuid primary key default gen_random_uuid(),
  store_id uuid not null references public.stores(id) on delete cascade,
  count_date timestamptz not null default now(),
  status text not null default 'open' check (status in ('open', 'completed', 'cancelled')),
  notes text,
  counted_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_stock_counts_store on public.stock_counts(store_id);
create index if not exists idx_stock_counts_date on public.stock_counts(count_date desc);

-- 17B. STOCK COUNT ITEMS (أصناف الجرد)
create table if not exists public.stock_count_items (
  id uuid primary key default gen_random_uuid(),
  stock_count_id uuid not null references public.stock_counts(id) on delete cascade,
  product_id uuid not null references public.products(id) on delete cascade,
  expected_qty integer not null check (expected_qty >= 0),
  counted_qty integer not null check (counted_qty >= 0),
  difference_qty integer not null,
  variance_reason text,
  adjusted boolean not null default false,
  adjusted_by uuid references public.profiles(id) on delete set null,
  adjusted_at timestamptz,
  created_at timestamptz not null default now(),
  unique(stock_count_id, product_id)
);

create index if not exists idx_stock_count_items_count on public.stock_count_items(stock_count_id);
create index if not exists idx_stock_count_items_product on public.stock_count_items(product_id);

-- Outstanding amount sync function for suppliers
create or replace function public.update_supplier_outstanding(p_supplier_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.suppliers
  set outstanding_amount = coalesce((
    select sum(remaining_dzd)
    from public.purchase_invoices
    where supplier_id = p_supplier_id and status in ('confirmed', 'paid')
  ), 0),
  updated_at = now()
  where id = p_supplier_id;
end;
$$;

-- Safe delete trigger: prevent product deletion if referenced in historical orders
create or replace function public.protect_product_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (select 1 from public.order_items oi where oi.product_id = old.id limit 1) then
    raise exception 'لا يمكن حذف المنتج لأنه مرتبط بطلبات تاريخية. Cette suppression est interdite.';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_protect_product_delete on public.products;
create trigger trg_protect_product_delete
  before delete on public.products
  for each row execute function public.protect_product_delete();

-- Safe delete trigger: prevent category deletion if linked to products
create or replace function public.protect_category_delete()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if exists (select 1 from public.products p where p.category_id = old.id limit 1) then
    raise exception 'لا يمكن حذف التصنيف لأنه مرتبط بمنتجات موجودة. Cette suppression est interdite.';
  end if;
  return old;
end;
$$;

drop trigger if exists trg_protect_category_delete on public.categories;
create trigger trg_protect_category_delete
  before delete on public.categories
  for each row execute function public.protect_category_delete();

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role in ('admin', 'super_admin')
      and account_status = 'active'
  );
$$;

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

create or replace function public.is_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and role = 'super_admin'
      and account_status = 'active'
  );
$$;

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

create or replace function public.owns_store(p_store_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.stores
    where id = p_store_id and owner_id = auth.uid()
  );
$$;

create or replace function public.merchant_has_order(p_order_id text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.order_items oi
    join public.stores s on s.id = oi.store_id
    where oi.order_id = p_order_id and s.owner_id = auth.uid()
  );
$$;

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

-- ============================================================================
-- AUTH SIGNUP TRIGGER (Creates profiles, customers/merchants & store safely)
-- ============================================================================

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
    insert into public.couriers (id, vehicle_type, wilaya, commune, is_available, approval_status)
    values (new.id, v_vehicle, v_wilaya, v_commune, false, 'pending')
    on conflict (id) do nothing;
  elsif v_role = 'merchant' then
    insert into public.merchants (id, business_phone, is_approved, approval_status)
    values (new.id, v_phone, false, 'pending')
    on conflict (id) do nothing;

    if coalesce(trim(new.raw_user_meta_data->>'store_name_ar'), '') <> '' then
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
        trim(new.raw_user_meta_data->>'store_name_ar'),
        coalesce(nullif(trim(new.raw_user_meta_data->>'store_name_en'), ''), trim(new.raw_user_meta_data->>'store_name_ar')),
        coalesce(new.raw_user_meta_data->>'store_description', ''),
        coalesce(new.raw_user_meta_data->>'store_description', ''),
        coalesce(nullif(new.raw_user_meta_data->>'store_category', ''), 'produce'),
        v_wilaya,
        v_commune,
        coalesce(new.raw_user_meta_data->>'store_address', v_commune),
        v_phone,
        false,
        'pending'
      );
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- SECURE CHECKOUT RPC (Server-verified pricing, stock decrement & notifications)
-- ============================================================================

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
begin
  if v_user_id is null then
    raise exception 'Authentication required to place an order';
  end if;

  if not public.is_account_active() then
    raise exception 'Suspended accounts cannot place orders';
  end if;

  if p_items is null or jsonb_array_length(p_items) = 0 then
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

  v_order_id := 'HNT-2026-' || lpad((floor(random() * 9000 + 1000))::int::text, 4, '0');

  -- First pass: compute authoritative totals & validate stock + active store
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_type := v_item->>'item_type';
    v_item_id := (v_item->>'item_id')::uuid;
    v_qty := greatest(1, (v_item->>'quantity')::integer);

    if v_type = 'product' then
      v_has_product := true;
      select p.store_id, p.title_ar, p.title_en, p.price_dzd, p.stock
      into v_store_id, v_title_ar, v_title_en, v_price, v_stock
      from public.products p
      join public.stores s on s.id = p.store_id
      where p.id = v_item_id
        and p.is_active = true
        and p.moderation_status = 'approved'
        and s.is_active = true
        and s.approval_status = 'approved'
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
      where sv.id = v_item_id
        and sv.is_active = true
        and sv.moderation_status = 'approved'
        and s.is_active = true
        and s.approval_status = 'approved'
      for update of sv;

      if not found then
        raise exception 'Service not found, hidden, or store is currently unavailable';
      end if;
      if v_stock < v_qty then
        raise exception 'Insufficient availability for service %', v_title_en;
      end if;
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

  -- Second pass: insert order items & decrement inventory
  for v_item in select * from jsonb_array_elements(p_items) loop
    v_type := v_item->>'item_type';
    v_item_id := (v_item->>'item_id')::uuid;
    v_qty := greatest(1, (v_item->>'quantity')::integer);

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
    else
      select store_id, title_ar, title_en, price_dzd
      into v_store_id, v_title_ar, v_title_en, v_price
      from public.services where id = v_item_id;

      update public.services set available_slots = available_slots - v_qty where id = v_item_id;

      insert into public.order_items (
        order_id, store_id, item_type, service_id, title_ar, title_en, unit_price_dzd, quantity
      ) values (
        v_order_id, v_store_id, 'service', v_item_id, v_title_ar, v_title_en, v_price, v_qty
      );
    end if;
  end loop;

  -- Notify customer
  insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
  values (
    v_user_id,
    'تم تأكيد استلام طلبك',
    'Order Received',
    'تم تسجيل الطلب رقم ' || v_order_id || ' بنجاح بنظام الدفع عند الاستلام.',
    'Order ' || v_order_id || ' has been placed with Cash on Delivery.',
    'order',
    v_order_id
  );

  -- Notify affected merchants
  for v_store_rec in
    select distinct s.owner_id, s.name_ar, s.name_en
    from public.order_items oi
    join public.stores s on s.id = oi.store_id
    where oi.order_id = v_order_id
  loop
    insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
    values (
      v_store_rec.owner_id,
      'طلب جديد لمتجرك: ' || v_store_rec.name_ar,
      'New Store Order: ' || v_store_rec.name_en,
      'وصلك طلب جديد برقم ' || v_order_id || ' من ' || trim(p_customer_name),
      'You received order ' || v_order_id || ' from ' || trim(p_customer_name),
      'order',
      v_order_id
    );
  end loop;

  return v_order;
end;
$$;

-- ============================================================================
-- REVIEW ELIGIBILITY, AGGREGATION, TAMPER PROTECTION & MODERATION
-- ============================================================================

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
    and public.is_account_active()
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

create or replace function public.prepare_review_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_author_name text;
  v_url text;
begin
  if v_caller is null then
    raise exception 'Authentication required to submit a review';
  end if;

  if not public.is_account_active() then
    raise exception 'Suspended accounts cannot submit reviews';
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

  foreach v_url in array new.attachment_urls loop
    if v_url is null or v_url !~* '^https?://' then
      raise exception 'Review photo URLs must use http(s) protocol';
    end if;
  end loop;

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
declare
  v_url text;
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

  if not public.is_account_active() then
    raise exception 'Suspended accounts cannot edit reviews';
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

  foreach v_url in array new.attachment_urls loop
    if v_url is null or v_url !~* '^https?://' then
      raise exception 'Review photo URLs must use http(s) protocol';
    end if;
  end loop;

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
    item_type, product_id, service_id, store_id, order_id,
    author_id, author_name, rating, comment, attachment_urls, is_verified_purchase, status
  )
  values (
    p_item_type, v_product_id, v_service_id, p_store_id, p_order_id,
    v_caller, coalesce(nullif(trim(v_author_name), ''), 'زبون حانوتي'), p_rating,
    trim(coalesce(p_comment, '')), coalesce(p_attachment_urls, '{}'), true, 'published'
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

  if not public.is_account_active() then
    raise exception 'Suspended accounts cannot report reviews';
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
    review_id, reporter_id, reporter_name, reason, details, status
  )
  values (
    p_review_id, v_caller, coalesce(nullif(trim(v_reporter_name), ''), 'مستخدم حانوتي'),
    p_reason, trim(coalesce(p_details, '')), 'pending'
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
    user_id, title_ar, title_en, body_ar, body_en, type, reference_id, source_key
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

drop trigger if exists trg_on_review_report_inserted_notify on public.review_reports;
create trigger trg_on_review_report_inserted_notify
  after insert on public.review_reports
  for each row execute function public.on_review_report_inserted_notify();

create or replace function public.compute_hanouti_delivery_fee_dzd(
  p_wilaya text,
  p_commune text,
  p_subtotal integer,
  p_has_product boolean
)
returns integer
language plpgsql
immutable
as $$
begin
  if not p_has_product or p_subtotal >= 8000 then
    return 0;
  end if;
  if coalesce(trim(p_wilaya), '') <> '02 - الشلف' then
    return 700;
  end if;
  if trim(coalesce(p_commune, '')) in ('الشلف وسط', 'الشطية', 'وادي سلي', 'أولاد فارس', 'أم الدروع', 'أولاد عباس') then
    return 300;
  end if;
  if trim(coalesce(p_commune, '')) in ('تنس', 'بني حواء', 'المرسى', 'أبو الحسن', 'الظهرة', 'تاوقريت', 'تلعصة', 'وادي قوسين', 'سيدي عبد الرحمان', 'سيدي عكاشة', 'الحجاج', 'بريرة', 'مصدق') then
    return 550;
  end if;
  return 400;
end;
$$;

create or replace function public.order_status_label_ar(p_status text)
returns text
language sql
immutable
as $$
  select case p_status
    when 'new' then 'جديد'
    when 'pending' then 'بانتظار تأكيد التاجر'
    when 'confirmed' then 'مقبول'
    when 'preparing' then 'قيد التحضير'
    when 'ready' then 'جاهز'
    when 'shipped' then 'خرج للتوصيل'
    when 'delivered' then 'تم التسليم'
    when 'cancelled' then 'ملغى'
    else p_status
  end;
$$;

create or replace function public.order_status_label_en(p_status text)
returns text
language sql
immutable
as $$
  select case p_status
    when 'new' then 'New'
    when 'pending' then 'Awaiting Merchant Confirmation'
    when 'confirmed' then 'Accepted'
    when 'preparing' then 'Preparing'
    when 'ready' then 'Ready for Pickup'
    when 'shipped' then 'Out for Delivery'
    when 'delivered' then 'Delivered'
    when 'cancelled' then 'Cancelled'
    else p_status
  end;
$$;

create or replace function public.notify_order_status_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_label_ar text;
  v_label_en text;
  v_store_rec record;
begin
  if new.status is distinct from old.status then
    v_label_ar := public.order_status_label_ar(new.status);
    v_label_en := public.order_status_label_en(new.status);

    insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
    values (
      new.customer_id,
      'تحديث حالة الطلب ' || new.id,
      'Order ' || new.id || ' Updated',
      'أصبحت حالة طلبك الآن: ' || v_label_ar,
      'Your order status is now: ' || v_label_en,
      'order',
      new.id
    );

    if new.courier_id is not null and new.status in ('ready', 'cancelled') then
      insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
      values (
        new.courier_id,
        'تحديث التوصيل للطلب ' || new.id,
        'Delivery Update for Order ' || new.id,
        'أصبحت حالة الطلب المسند إليك: ' || v_label_ar,
        'Assigned order status is now: ' || v_label_en,
        'order',
        new.id
      );
    end if;

    if new.status in ('shipped', 'delivered', 'cancelled') then
      for v_store_rec in
        select distinct s.owner_id
        from public.order_items oi
        join public.stores s on s.id = oi.store_id
        where oi.order_id = new.id
          and s.owner_id is distinct from auth.uid()
      loop
        insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
        values (
          v_store_rec.owner_id,
          'تحديث حالة الطلب ' || new.id,
          'Order ' || new.id || ' Status Update',
          'تغيّرت حالة الطلب ' || new.id || ' إلى: ' || v_label_ar,
          'Order ' || new.id || ' status changed to: ' || v_label_en,
          'order',
          new.id
        );
      end loop;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists on_order_status_updated on public.orders;
create trigger on_order_status_updated
  after update on public.orders
  for each row execute function public.notify_order_status_change();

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
    coalesce(c.is_available, true) as is_available
  from public.profiles p
  join public.couriers c on c.id = p.id
  where p.role = 'courier'
    and p.account_status = 'active'
    and c.approval_status = 'approved'
    and (p_wilaya is null or p_wilaya = '' or coalesce(c.wilaya, p.wilaya) = p_wilaya)
  order by c.is_available desc, p.full_name asc;
end;
$$;

create or replace function public.assign_order_courier(
  p_order_id text,
  p_courier_id uuid
)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_order public.orders;
  v_courier record;
  v_old_courier uuid;
begin
  if v_caller is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_account_active() then
    raise exception 'Suspended accounts cannot assign couriers';
  end if;

  if not (public.is_admin() or public.merchant_has_order(p_order_id)) then
    raise exception 'Not authorized to assign a courier to this order';
  end if;

  select * into v_order from public.orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found';
  end if;

  if v_order.status = 'cancelled' or v_order.status = 'delivered' then
    raise exception 'Cannot assign a courier to a cancelled or delivered order';
  end if;

  v_old_courier := v_order.courier_id;

  select p.id, p.full_name, p.phone
  into v_courier
  from public.profiles p
  where p.id = p_courier_id and p.role = 'courier' and p.account_status = 'active';

  if not found then
    raise exception 'Selected user is not an active registered courier';
  end if;

  perform set_config('hanouti.privileged_order_op', '1', true);

  update public.orders
  set
    courier_id = v_courier.id,
    courier_name = v_courier.full_name,
    courier_phone = v_courier.phone,
    assigned_by = v_caller,
    assigned_at = now()
  where id = p_order_id
  returning * into v_order;

  insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
  values (
    v_courier.id,
    'تم إسناد طلب توصيل جديد إليك: ' || p_order_id,
    'New Delivery Assigned: ' || p_order_id,
    'الزبون: ' || v_order.customer_name || ' — ' || v_order.commune || ' (' || v_order.delivery_address || ')',
    'Customer: ' || v_order.customer_name || ' — ' || v_order.commune || ' (' || v_order.delivery_address || ')',
    'order',
    p_order_id
  );

  insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
  values (
    v_order.customer_id,
    'تم تعيين عامل توصيل لطلبك ' || p_order_id,
    'Courier Assigned to Order ' || p_order_id,
    'سيتولى عامل التوصيل ' || v_courier.full_name || ' توصيل طلبك قريباً.',
    'Courier ' || v_courier.full_name || ' has been assigned to deliver your order.',
    'order',
    p_order_id
  );

  if public.is_admin() then
    perform public.log_admin_action(
      'assign_order_courier',
      'order',
      p_order_id,
      'إسناد الطلب ' || p_order_id || ' إلى المندوب ' || v_courier.full_name,
      'Assigned order ' || p_order_id || ' to courier ' || v_courier.full_name,
      null,
      jsonb_build_object('courier_id', v_old_courier),
      jsonb_build_object('courier_id', v_courier.id, 'courier_name', v_courier.full_name)
    );
  end if;

  return v_order;
end;
$$;

create or replace function public.cancel_customer_order(p_order_id text)
returns public.orders
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_order public.orders;
begin
  if v_caller is null then
    raise exception 'Authentication required';
  end if;

  if not public.is_account_active() then
    raise exception 'Suspended accounts cannot cancel orders directly';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id and customer_id = v_caller
  for update;

  if not found then
    raise exception 'Order not found';
  end if;

  if v_order.status not in ('new', 'pending') then
    raise exception 'Order can only be cancelled before merchant confirmation';
  end if;

  perform set_config('hanouti.privileged_order_op', '1', true);

  update public.orders
  set status = 'cancelled'
  where id = p_order_id
  returning * into v_order;

  return v_order;
end;
$$;

create or replace function public.protect_order_updates()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_privileged_op text := coalesce(current_setting('hanouti.privileged_order_op', true), '');
begin
  if public.is_admin() or v_privileged_op = '1' then
    if new.status = 'shipped' and old.status is distinct from 'shipped' and new.picked_up_at is null then
      new.picked_up_at := now();
    end if;
    if new.status = 'delivered' and old.status is distinct from 'delivered' and new.delivered_at is null then
      new.delivered_at := now();
    end if;
    return new;
  end if;

  if not public.is_account_active() then
    raise exception 'Suspended accounts cannot modify orders';
  end if;

  if old.status in ('cancelled', 'delivered') and new.status is distinct from old.status then
    raise exception 'Completed or cancelled orders cannot be reopened';
  end if;

  new.id := old.id;
  new.customer_id := old.customer_id;
  new.customer_name := old.customer_name;
  new.customer_phone := old.customer_phone;
  new.wilaya := old.wilaya;
  new.commune := old.commune;
  new.delivery_address := old.delivery_address;
  new.delivery_latitude := old.delivery_latitude;
  new.delivery_longitude := old.delivery_longitude;
  new.notes := old.notes;
  new.subtotal_dzd := old.subtotal_dzd;
  new.delivery_fee_dzd := old.delivery_fee_dzd;
  new.total_dzd := old.total_dzd;
  new.payment_method := old.payment_method;
  new.created_at := old.created_at;
  new.courier_id := old.courier_id;
  new.courier_name := old.courier_name;
  new.courier_phone := old.courier_phone;
  new.assigned_by := old.assigned_by;
  new.assigned_at := old.assigned_at;

  if auth.uid() = old.courier_id and not public.merchant_has_order(old.id) then
    if new.status not in ('shipped', 'delivered') then
      raise exception 'Couriers may only update orders to Out for Delivery or Delivered';
    end if;
    if new.status = 'shipped' and old.status not in ('confirmed', 'preparing', 'ready', 'shipped') then
      raise exception 'Order must be confirmed or ready before pickup';
    end if;
    if new.status = 'delivered' and old.status not in ('ready', 'shipped', 'delivered') then
      raise exception 'Order must be ready or out for delivery before marking delivered';
    end if;
  end if;

  if new.status = 'shipped' and old.status is distinct from 'shipped' and new.picked_up_at is null then
    new.picked_up_at := now();
  end if;

  if new.status = 'delivered' and old.status is distinct from 'delivered' and new.delivered_at is null then
    new.delivered_at := now();
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_order_updates on public.orders;
create trigger trg_protect_order_updates
  before update on public.orders
  for each row execute function public.protect_order_updates();

create or replace function public.restore_inventory_on_order_cancel()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_item record;
begin
  if old.status is distinct from 'cancelled' and new.status = 'cancelled' then
    for v_item in
      select item_type, product_id, service_id, quantity
      from public.order_items
      where order_id = new.id
    loop
      if v_item.item_type = 'product' and v_item.product_id is not null then
        update public.products
        set stock = stock + v_item.quantity
        where id = v_item.product_id;
      elsif v_item.item_type = 'service' and v_item.service_id is not null then
        update public.services
        set available_slots = available_slots + v_item.quantity
        where id = v_item.service_id;
      end if;
    end loop;
  end if;
  return new;
end;
$$;

drop trigger if exists on_order_cancelled_restore_inventory on public.orders;
create trigger on_order_cancelled_restore_inventory
  after update on public.orders
  for each row execute function public.restore_inventory_on_order_cancel();

create or replace function public.track_complaint(p_code text)
returns table (
  tracking_code text,
  category text,
  subject text,
  details text,
  status text,
  admin_note text,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select tracking_code, category, subject, details, status, admin_note, created_at
  from public.complaints
  where length(trim(coalesce(p_code, ''))) >= 8
    and lower(complaints.tracking_code) = lower(trim(p_code))
  limit 1;
$$;

create or replace function public.find_nearby_stores(
  p_lat double precision,
  p_lng double precision,
  p_radius_km double precision default 50,
  p_category_id text default 'all',
  p_commune text default 'all'
)
returns table (
  store_id uuid,
  distance_km double precision
)
language sql
stable
security invoker
set search_path = public, extensions
as $$
  select
    s.id as store_id,
    round(
      (
        ST_Distance(
          ST_SetSRID(ST_MakePoint(s.longitude, s.latitude), 4326)::geography,
          ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography
        ) / 1000.0
      )::numeric,
      2
    )::double precision as distance_km
  from public.stores s
  where s.is_active = true
    and s.approval_status = 'approved'
    and s.latitude is not null
    and s.longitude is not null
    and (p_category_id = 'all' or s.category_id = p_category_id)
    and (p_commune = 'all' or s.commune = p_commune)
    and (
      p_radius_km <= 0
      or ST_DWithin(
        ST_SetSRID(ST_MakePoint(s.longitude, s.latitude), 4326)::geography,
        ST_SetSRID(ST_MakePoint(p_lng, p_lat), 4326)::geography,
        p_radius_km * 1000.0
      )
    )
  order by distance_km asc;
$$;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) POLICIES
-- ============================================================================

alter table public.profiles enable row level security;
alter table public.customers enable row level security;
alter table public.merchants enable row level security;
alter table public.couriers enable row level security;
alter table public.stores enable row level security;
alter table public.products enable row level security;
alter table public.services enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.message_threads enable row level security;
alter table public.messages enable row level security;
alter table public.complaints enable row level security;
alter table public.reviews enable row level security;
alter table public.review_reports enable row level security;
alter table public.notifications enable row level security;
alter table public.expenses enable row level security;

alter table public.categories enable row level security;
alter table public.admin_audit_logs enable row level security;

-- PROFILES
drop policy if exists "profiles_select_own_or_admin" on public.profiles;
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self" on public.profiles
  for insert with check (
    auth.uid() = id
    and role in ('customer', 'merchant', 'courier')
    and account_status = 'active'
  );

create or replace function public.current_user_role()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select role from public.profiles where id = auth.uid() limit 1;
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

-- CATEGORIES & AUDIT LOGS
drop policy if exists "categories_public_read" on public.categories;
create policy "categories_public_read" on public.categories
  for select using (is_active = true or public.is_admin());

drop policy if exists "categories_admin_insert" on public.categories;
create policy "categories_admin_insert" on public.categories
  for insert to authenticated
  with check (public.is_admin());

drop policy if exists "categories_admin_update" on public.categories;
create policy "categories_admin_update" on public.categories
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "categories_admin_delete" on public.categories;
create policy "categories_admin_delete" on public.categories
  for delete to authenticated
  using (public.is_admin());

drop policy if exists "audit_logs_admin_select" on public.admin_audit_logs;
create policy "audit_logs_admin_select" on public.admin_audit_logs
  for select to authenticated
  using (public.is_admin());

-- CUSTOMERS
drop policy if exists "customers_select_own_or_admin" on public.customers;
create policy "customers_select_own_or_admin" on public.customers
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "customers_insert_own" on public.customers;
create policy "customers_insert_own" on public.customers
  for insert with check (auth.uid() = id and public.is_account_active());

drop policy if exists "customers_update_own" on public.customers;
create policy "customers_update_own" on public.customers
  for update using (auth.uid() = id and public.is_account_active())
  with check (auth.uid() = id and public.is_account_active());

-- MERCHANTS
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

drop policy if exists "merchants_select_own_or_admin" on public.merchants;
create policy "merchants_select_own_or_admin" on public.merchants
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "merchants_insert_own" on public.merchants;
create policy "merchants_insert_own" on public.merchants
  for insert with check (
    auth.uid() = id
    and public.current_user_role() = 'merchant'
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_status = 'active')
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

-- COURIERS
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

drop policy if exists "couriers_select_own_or_admin" on public.couriers;
create policy "couriers_select_own_or_admin" on public.couriers
  for select using (auth.uid() = id or public.is_admin());

drop policy if exists "couriers_insert_own" on public.couriers;
create policy "couriers_insert_own" on public.couriers
  for insert with check (
    auth.uid() = id
    and public.current_user_role() = 'courier'
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_status = 'active')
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

-- STORES
drop policy if exists "stores_public_read" on public.stores;
create policy "stores_public_read" on public.stores
  for select using (
    (is_active = true and approval_status = 'approved')
    or auth.uid() = owner_id
    or public.is_admin()
  );

drop policy if exists "stores_insert_owner" on public.stores;
create policy "stores_insert_owner" on public.stores
  for insert with check (
    auth.uid() = owner_id
    and public.current_user_role() = 'merchant'
    and exists (select 1 from public.profiles p where p.id = auth.uid() and p.account_status = 'active')
  );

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

drop trigger if exists trg_protect_store_insert_columns on public.stores;
create trigger trg_protect_store_insert_columns
  before insert on public.stores
  for each row execute function public.protect_store_insert_columns();

create or replace function public.protect_store_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    new.owner_id := old.owner_id;
    new.is_verified := old.is_verified;
    new.is_popular := old.is_popular;
    new.rating := old.rating;
    new.review_count := old.review_count;
    new.approval_status := old.approval_status;
    new.decision_reason := old.decision_reason;
    new.reviewed_by := old.reviewed_by;
    new.reviewed_at := old.reviewed_at;
    if old.approval_status in ('rejected', 'suspended') then
      new.is_active := false;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_store_privileged_columns on public.stores;
create trigger trg_protect_store_privileged_columns
  before update on public.stores
  for each row execute function public.protect_store_privileged_columns();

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

-- PRODUCTS
drop policy if exists "products_public_read" on public.products;
create policy "products_public_read" on public.products
  for select using (
    (
      is_active = true
      and moderation_status = 'approved'
      and exists (
        select 1 from public.stores s
        where s.id = store_id and s.is_active = true and s.approval_status = 'approved'
      )
    )
    or public.owns_store(store_id)
    or public.is_admin()
  );

drop policy if exists "products_insert_owner" on public.products;
create policy "products_insert_owner" on public.products
  for insert with check (public.owns_store(store_id) and public.is_account_active());

drop policy if exists "products_update_owner_or_admin" on public.products;
create policy "products_update_owner_or_admin" on public.products
  for update using ((public.owns_store(store_id) and public.is_account_active()) or public.is_admin())
  with check ((public.owns_store(store_id) and public.is_account_active()) or public.is_admin());

drop policy if exists "products_delete_owner_or_admin" on public.products;
create policy "products_delete_owner_or_admin" on public.products
  for delete using ((public.owns_store(store_id) and public.is_account_active()) or public.is_admin());

-- SERVICES
drop policy if exists "services_public_read" on public.services;
create policy "services_public_read" on public.services
  for select using (
    (
      is_active = true
      and moderation_status = 'approved'
      and exists (
        select 1 from public.stores s
        where s.id = store_id and s.is_active = true and s.approval_status = 'approved'
      )
    )
    or public.owns_store(store_id)
    or public.is_admin()
  );

drop policy if exists "services_insert_owner" on public.services;
create policy "services_insert_owner" on public.services
  for insert with check (public.owns_store(store_id) and public.is_account_active());

drop policy if exists "services_update_owner_or_admin" on public.services;
create policy "services_update_owner_or_admin" on public.services
  for update using ((public.owns_store(store_id) and public.is_account_active()) or public.is_admin())
  with check ((public.owns_store(store_id) and public.is_account_active()) or public.is_admin());

drop policy if exists "services_delete_owner_or_admin" on public.services;
create policy "services_delete_owner_or_admin" on public.services
  for delete using ((public.owns_store(store_id) and public.is_account_active()) or public.is_admin());

-- ORDERS & COURIER ASSIGNMENT
drop policy if exists "orders_select_participant_or_admin" on public.orders;
create policy "orders_select_participant_or_admin" on public.orders
  for select using (
    auth.uid() = customer_id
    or auth.uid() = courier_id
    or public.merchant_has_order(id)
    or public.is_admin()
  );

drop policy if exists "orders_insert_customer" on public.orders;
create policy "orders_insert_customer" on public.orders
  for insert with check (auth.uid() = customer_id and public.is_account_active());

drop policy if exists "orders_update_merchant_or_admin" on public.orders;
drop policy if exists "orders_update_authorized_roles" on public.orders;
create policy "orders_update_authorized_roles" on public.orders
  for update using (
    ((public.merchant_has_order(id) or auth.uid() = courier_id) and public.is_account_active())
    or public.is_admin()
  )
  with check (
    ((public.merchant_has_order(id) or auth.uid() = courier_id) and public.is_account_active())
    or public.is_admin()
  );

-- ORDER ITEMS
drop policy if exists "order_items_select_participant_or_admin" on public.order_items;
create policy "order_items_select_participant_or_admin" on public.order_items
  for select using (
    exists (
      select 1 from public.orders o
      where o.id = order_id
        and (o.customer_id = auth.uid() or o.courier_id = auth.uid())
    )
    or public.owns_store(store_id)
    or public.is_admin()
  );

drop policy if exists "order_items_insert_customer" on public.order_items;
create policy "order_items_insert_customer" on public.order_items
  for insert with check (
    exists (select 1 from public.orders o where o.id = order_id and o.customer_id = auth.uid())
  );

-- MESSAGE THREADS & MESSAGES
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
    and public.is_account_active()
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

  if not public.is_account_active() then
    raise exception 'Suspended accounts cannot open conversations';
  end if;

  select id, owner_id, name_ar, name_en
  into v_store
  from public.stores
  where id = p_store_id;

  if not found then
    raise exception 'Store not found';
  end if;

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

  if not public.is_account_active() then
    raise exception 'Suspended accounts cannot modify message state';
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

  update public.notifications
  set is_read = true
  where user_id = v_caller
    and type = 'message'
    and reference_id = p_thread_id::text
    and is_read = false;

  return v_updated;
end;
$$;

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

-- COMPLAINTS
drop policy if exists "complaints_select_own_or_admin" on public.complaints;
create policy "complaints_select_own_or_admin" on public.complaints
  for select using (auth.uid() = user_id or public.is_admin());

drop policy if exists "complaints_insert_anyone_auth_or_anon" on public.complaints;
create policy "complaints_insert_anyone_auth_or_anon" on public.complaints
  for insert with check (user_id is null or auth.uid() = user_id);

drop policy if exists "complaints_update_admin" on public.complaints;
create policy "complaints_update_admin" on public.complaints
  for update using (public.is_admin());

-- REVIEWS & REVIEW REPORTS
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

drop policy if exists "reviews_insert_authenticated" on public.reviews;
drop policy if exists "reviews_insert_verified_buyer" on public.reviews;
create policy "reviews_insert_verified_buyer" on public.reviews
  for insert to authenticated
  with check (
    auth.uid() = author_id
    and public.is_account_active()
    and public.can_submit_hanouti_review(item_type, product_id, service_id, store_id, order_id)
  );

drop policy if exists "reviews_update_author_or_admin" on public.reviews;
create policy "reviews_update_author_or_admin" on public.reviews
  for update to authenticated
  using (
    (auth.uid() = author_id and status = 'published' and public.is_account_active())
    or public.is_admin()
  )
  with check (
    (auth.uid() = author_id and status = 'published' and public.is_account_active())
    or public.is_admin()
  );

drop policy if exists "reviews_delete_admin" on public.reviews;
create policy "reviews_delete_admin" on public.reviews
  for delete to authenticated
  using (public.is_admin());

drop policy if exists "review_reports_select_own_or_admin" on public.review_reports;
create policy "review_reports_select_own_or_admin" on public.review_reports
  for select to authenticated
  using (
    auth.uid() = reporter_id
    or public.is_admin()
    or (public.is_content_moderator() and status = 'pending')
  );

drop policy if exists "review_reports_insert_authenticated" on public.review_reports;
create policy "review_reports_insert_authenticated" on public.review_reports
  for insert to authenticated
  with check (
    auth.uid() = reporter_id
    and public.is_account_active()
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

-- NOTIFICATIONS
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

-- EXPENSES
drop policy if exists "expenses_owner_or_admin_select" on public.expenses;
create policy "expenses_owner_or_admin_select" on public.expenses
  for select to authenticated
  using (created_by = auth.uid() or public.is_admin());

drop policy if exists "expenses_owner_or_admin_insert" on public.expenses;
create policy "expenses_owner_or_admin_insert" on public.expenses
  for insert to authenticated
  with check (created_by = auth.uid() or public.is_admin());

drop policy if exists "expenses_owner_or_admin_update" on public.expenses;
create policy "expenses_owner_or_admin_update" on public.expenses
  for update to authenticated
  using (created_by = auth.uid() or public.is_admin())
  with check (created_by = auth.uid() or public.is_admin());

drop policy if exists "expenses_owner_or_admin_delete" on public.expenses;
create policy "expenses_owner_or_admin_delete" on public.expenses
  for delete to authenticated
  using (created_by = auth.uid() or public.is_admin());

-- ============================================================================
-- SUPABASE STORAGE BUCKETS & RLS
-- ============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'hanouti-products',
  'hanouti-products',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
set
  public = true,
  file_size_limit = 5242880,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

drop policy if exists "hanouti_products_public_read" on storage.objects;
create policy "hanouti_products_public_read" on storage.objects
  for select using (bucket_id = 'hanouti-products');

drop policy if exists "hanouti_products_merchant_insert" on storage.objects;
create policy "hanouti_products_merchant_insert" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'hanouti-products'
    and public.is_account_active()
    and public.current_user_role() = 'merchant'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (select 1 from public.stores s where s.owner_id = auth.uid())
  );

drop policy if exists "hanouti_products_merchant_update" on storage.objects;
create policy "hanouti_products_merchant_update" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'hanouti-products'
    and public.is_account_active()
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'hanouti-products'
    and public.is_account_active()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "hanouti_products_merchant_delete" on storage.objects;
create policy "hanouti_products_merchant_delete" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'hanouti-products'
    and public.is_account_active()
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Private Chat Attachments Bucket (Strictly participant-only access via signed URLs)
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
    and public.is_account_active()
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

-- Review Photos Bucket (Verified buyers upload, public read)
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
    and public.is_account_active()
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

-- Supabase Realtime Publication
alter table public.messages replica identity full;
alter table public.notifications replica identity full;
alter table public.reviews replica identity full;
alter table public.review_reports replica identity full;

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

-- ============================================================================
-- PHASE 8: AUDIT LOGGING, PROTECTION TRIGGERS, BOOTSTRAP & ADMIN RPCs
-- ============================================================================

create or replace function public.log_admin_action(
  p_action text,
  p_entity_type text,
  p_entity_id text,
  p_summary_ar text,
  p_summary_en text,
  p_reason text default null,
  p_before jsonb default null,
  p_after jsonb default null,
  p_actor_id uuid default null,
  p_actor_name text default null,
  p_actor_role text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor_id uuid := coalesce(p_actor_id, auth.uid());
  v_actor_name text := p_actor_name;
  v_actor_role text := p_actor_role;
begin
  if v_actor_id is not null and (v_actor_name is null or v_actor_role is null) then
    select full_name, role
    into v_actor_name, v_actor_role
    from public.profiles
    where id = v_actor_id;
  end if;

  insert into public.admin_audit_logs (
    actor_id, actor_name, actor_role, action, entity_type, entity_id,
    summary_ar, summary_en, reason, before_state, after_state
  )
  values (
    v_actor_id,
    coalesce(nullif(trim(v_actor_name), ''), 'System Owner'),
    coalesce(nullif(trim(v_actor_role), ''), 'system'),
    p_action,
    p_entity_type,
    p_entity_id,
    p_summary_ar,
    p_summary_en,
    nullif(trim(coalesce(p_reason, '')), ''),
    p_before,
    p_after
  );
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

drop trigger if exists trg_protect_profile_role_and_status on public.profiles;
create trigger trg_protect_profile_role_and_status
  before update on public.profiles
  for each row execute function public.protect_profile_role_and_status();

create or replace function public.protect_listing_insert_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.price_dzd is null or new.price_dzd <= 0 then
    raise exception 'Listing price must be greater than zero';
  end if;
  if not public.is_admin() then
    new.rating := 0.0;
    new.review_count := 0;
    new.is_featured := false;
    new.moderation_status := 'approved';
    new.moderation_reason := null;
    new.moderated_by := null;
    new.moderated_at := null;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_product_insert_columns on public.products;
create trigger trg_protect_product_insert_columns
  before insert on public.products
  for each row execute function public.protect_listing_insert_columns();

drop trigger if exists trg_protect_service_insert_columns on public.services;
create trigger trg_protect_service_insert_columns
  before insert on public.services
  for each row execute function public.protect_listing_insert_columns();

create or replace function public.protect_listing_moderation_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    new.store_id := old.store_id;
    new.rating := old.rating;
    new.review_count := old.review_count;
    new.moderation_status := old.moderation_status;
    new.moderation_reason := old.moderation_reason;
    new.moderated_by := old.moderated_by;
    new.moderated_at := old.moderated_at;
    if old.moderation_status in ('hidden', 'rejected') then
      new.is_active := false;
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_protect_product_moderation_columns on public.products;
create trigger trg_protect_product_moderation_columns
  before update on public.products
  for each row execute function public.protect_listing_moderation_columns();

drop trigger if exists trg_protect_service_moderation_columns on public.services;
create trigger trg_protect_service_moderation_columns
  before update on public.services
  for each row execute function public.protect_listing_moderation_columns();

create or replace function public.bootstrap_first_super_admin(p_target_email text)
returns public.profiles
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_clean_email text := lower(trim(coalesce(p_target_email, '')));
  v_auth_user record;
  v_profile public.profiles;
  v_existing_super integer;
begin
  if v_clean_email = '' then
    raise exception 'Target email is required';
  end if;

  select count(*) into v_existing_super
  from public.profiles
  where role = 'super_admin';

  if v_existing_super > 0 then
    raise exception 'Bootstrap locked: a super_admin account already exists';
  end if;

  select id, email, raw_user_meta_data
  into v_auth_user
  from auth.users
  where lower(email) = v_clean_email
  limit 1;

  if not found then
    raise exception 'No registered auth user found for email: %', v_clean_email;
  end if;

  perform set_config('hanouti.privileged_profile_op', '1', true);

  insert into public.profiles (
    id, role, account_status, full_name, email, phone, wilaya, commune, preferred_language
  )
  values (
    v_auth_user.id,
    'super_admin',
    'active',
    coalesce(nullif(trim(v_auth_user.raw_user_meta_data->>'full_name'), ''), split_part(v_clean_email, '@', 1)),
    v_clean_email,
    coalesce(v_auth_user.raw_user_meta_data->>'phone', ''),
    coalesce(nullif(v_auth_user.raw_user_meta_data->>'wilaya', ''), '02 - الشلف'),
    coalesce(nullif(v_auth_user.raw_user_meta_data->>'commune', ''), 'الشلف وسط'),
    'ar'
  )
  on conflict (id) do update
  set
    role = 'super_admin',
    account_status = 'active',
    suspension_reason = null,
    suspended_at = null,
    suspended_by = null
  returning * into v_profile;

  perform public.log_admin_action(
    'bootstrap_super_admin',
    'user',
    v_profile.id::text,
    'تفعيل أول حساب مدير عام للمنصة (' || v_profile.email || ')',
    'Bootstrapped first platform Super Admin (' || v_profile.email || ')',
    'Initial out-of-band Supabase owner setup',
    null,
    jsonb_build_object('role', 'super_admin', 'email', v_profile.email),
    v_profile.id,
    v_profile.full_name,
    'super_admin'
  );

  return v_profile;
end;
$$;

revoke all on function public.bootstrap_first_super_admin(text) from public;
revoke all on function public.bootstrap_first_super_admin(text) from anon;
revoke all on function public.bootstrap_first_super_admin(text) from authenticated;

create or replace function public.admin_get_platform_stats(
  p_from timestamptz default null,
  p_to timestamptz default null
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_result jsonb;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;

  select jsonb_build_object(
    'customersTotal', (select count(*) from public.profiles where role = 'customer' and (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)),
    'customersSuspended', (select count(*) from public.profiles where role = 'customer' and account_status = 'suspended'),
    'merchantsTotal', (select count(*) from public.profiles where role = 'merchant' and (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)),
    'couriersTotal', (select count(*) from public.profiles where role = 'courier' and (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)),
    'adminsTotal', (select count(*) from public.profiles where role in ('admin', 'super_admin')),
    'storesTotal', (select count(*) from public.stores where (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)),
    'storesPending', (select count(*) from public.stores where approval_status = 'pending'),
    'storesApproved', (select count(*) from public.stores where approval_status = 'approved' and is_active = true),
    'storesSuspendedOrRejected', (select count(*) from public.stores where approval_status in ('suspended', 'rejected')),
    'productsTotal', (select count(*) from public.products where (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)),
    'servicesTotal', (select count(*) from public.services where (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)),
    'listingsHiddenOrRejected', (
      (select count(*) from public.products where moderation_status in ('hidden', 'rejected')) +
      (select count(*) from public.services where moderation_status in ('hidden', 'rejected'))
    ),
    'ordersTotal', (select count(*) from public.orders where (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)),
    'ordersDelivered', (select count(*) from public.orders where status = 'delivered' and (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)),
    'ordersCancelled', (select count(*) from public.orders where status = 'cancelled' and (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)),
    'ordersActive', (select count(*) from public.orders where status not in ('delivered', 'cancelled') and (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)),
    'grossSalesDzd', coalesce((select sum(total_dzd) from public.orders where status <> 'cancelled' and (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)), 0),
    'deliveredSalesDzd', coalesce((select sum(total_dzd) from public.orders where status = 'delivered' and (p_from is null or created_at >= p_from) and (p_to is null or created_at <= p_to)), 0),
    'pendingReviewReports', (select count(*) from public.review_reports where status = 'pending'),
    'openComplaints', (select count(*) from public.complaints where status <> 'resolved'),
    'categoriesActive', (select count(*) from public.categories where is_active = true)
  ) into v_result;

  return v_result;
end;
$$;

create or replace function public.admin_set_user_status(
  p_user_id uuid,
  p_status text,
  p_reason text default ''
)
returns public.profiles
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_target public.profiles;
  v_updated public.profiles;
  v_reason text := trim(coalesce(p_reason, ''));
  v_super_count integer;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;

  if p_status not in ('active', 'suspended') then
    raise exception 'Invalid account status';
  end if;

  if p_status = 'suspended' and length(v_reason) < 3 then
    raise exception 'A clear reason (min 3 characters) is required when suspending an account';
  end if;

  select * into v_target from public.profiles where id = p_user_id for update;
  if not found then
    raise exception 'User profile not found';
  end if;

  if v_target.id = v_caller and p_status = 'suspended' then
    raise exception 'You cannot suspend your own administrator account';
  end if;

  if v_target.role in ('admin', 'super_admin') and not public.is_super_admin() then
    raise exception 'Only a Super Admin can manage administrator accounts';
  end if;

  if v_target.role = 'super_admin' and p_status = 'suspended' then
    select count(*) into v_super_count
    from public.profiles
    where role = 'super_admin' and account_status = 'active' and id <> v_target.id;
    if v_super_count = 0 then
      raise exception 'Cannot suspend the last active Super Admin';
    end if;
  end if;

  perform set_config('hanouti.privileged_profile_op', '1', true);

  update public.profiles
  set
    account_status = p_status,
    suspension_reason = case when p_status = 'suspended' then v_reason else null end,
    suspended_at = case when p_status = 'suspended' then now() else null end,
    suspended_by = case when p_status = 'suspended' then v_caller else null end
  where id = p_user_id
  returning * into v_updated;

  if v_target.role = 'merchant' and p_status = 'suspended' then
    update public.stores
    set
      approval_status = 'suspended',
      is_active = false,
      decision_reason = v_reason,
      reviewed_by = v_caller,
      reviewed_at = now()
    where owner_id = p_user_id;
  end if;

  insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
  values (
    p_user_id,
    case when p_status = 'suspended' then 'تم تعليق حسابك مؤقتاً' else 'تم إعادة تفعيل حسابك' end,
    case when p_status = 'suspended' then 'Account Suspended' else 'Account Reactivated' end,
    case when p_status = 'suspended'
      then 'تم تعطيل الحساب من طرف الإدارة. السبب: ' || v_reason
      else 'تمت إعادة تفعيل حسابك في منصة حانوتي بنجاح.'
    end,
    case when p_status = 'suspended'
      then 'Your account was suspended by administration. Reason: ' || v_reason
      else 'Your HANOUTI account has been reactivated.'
    end,
    'system',
    p_user_id::text
  );

  perform public.log_admin_action(
    case when p_status = 'suspended' then 'suspend_user' else 'reactivate_user' end,
    'user',
    p_user_id::text,
    case when p_status = 'suspended'
      then 'تعليق حساب ' || v_target.full_name || ' (' || v_target.email || ')'
      else 'إعادة تفعيل حساب ' || v_target.full_name || ' (' || v_target.email || ')'
    end,
    case when p_status = 'suspended'
      then 'Suspended user ' || v_target.full_name || ' (' || v_target.email || ')'
      else 'Reactivated user ' || v_target.full_name || ' (' || v_target.email || ')'
    end,
    v_reason,
    jsonb_build_object('account_status', v_target.account_status),
    jsonb_build_object('account_status', v_updated.account_status)
  );

  return v_updated;
end;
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

create or replace function public.admin_review_store(
  p_store_id uuid,
  p_decision text,
  p_reason text default ''
)
returns public.stores
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_store public.stores;
  v_updated public.stores;
  v_reason text := trim(coalesce(p_reason, ''));
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;

  if p_decision not in ('pending', 'approved', 'rejected', 'suspended') then
    raise exception 'Invalid store approval decision';
  end if;

  if p_decision in ('rejected', 'suspended') and length(v_reason) < 3 then
    raise exception 'A clear decision reason (min 3 characters) is required when rejecting or suspending a store';
  end if;

  select * into v_store from public.stores where id = p_store_id for update;
  if not found then
    raise exception 'Store not found';
  end if;

  update public.stores
  set
    approval_status = p_decision,
    is_verified = case when p_decision = 'approved' then true when p_decision in ('rejected', 'suspended') then false else is_verified end,
    is_active = (p_decision = 'approved'),
    decision_reason = nullif(v_reason, ''),
    reviewed_by = v_caller,
    reviewed_at = now()
  where id = p_store_id
  returning * into v_updated;

  update public.merchants
  set
    approval_status = p_decision,
    is_approved = (p_decision = 'approved'),
    decision_reason = nullif(v_reason, ''),
    reviewed_by = v_caller,
    reviewed_at = now()
  where id = v_store.owner_id;

  insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
  values (
    v_store.owner_id,
    case p_decision
      when 'approved' then 'تم اعتماد متجرك: ' || v_store.name_ar
      when 'rejected' then 'تم رفض طلب اعتماد متجرك: ' || v_store.name_ar
      when 'suspended' then 'تم تعليق متجرك مؤقتاً: ' || v_store.name_ar
      else 'متجرك قيد المراجعة: ' || v_store.name_ar
    end,
    case p_decision
      when 'approved' then 'Store Approved: ' || coalesce(nullif(v_store.name_en, ''), v_store.name_ar)
      when 'rejected' then 'Store Rejected: ' || coalesce(nullif(v_store.name_en, ''), v_store.name_ar)
      when 'suspended' then 'Store Suspended: ' || coalesce(nullif(v_store.name_en, ''), v_store.name_ar)
      else 'Store Under Review: ' || coalesce(nullif(v_store.name_en, ''), v_store.name_ar)
    end,
    case
      when v_reason <> '' then 'قرار الإدارة: ' || v_reason
      when p_decision = 'approved' then 'أصبح متجرك معتمداً ونشطاً في سوق حانوتي الشلف.'
      else 'تم تحديث حالة مراجعة المتجر من طرف الإدارة.'
    end,
    case
      when v_reason <> '' then 'Admin note: ' || v_reason
      when p_decision = 'approved' then 'Your store is now verified and active on HANOUTI Chlef.'
      else 'Store review status updated by platform administration.'
    end,
    'system',
    v_store.id::text
  );

  perform public.log_admin_action(
    'review_store_' || p_decision,
    'store',
    p_store_id::text,
    'مراجعة متجر "' || v_store.name_ar || '" -> ' || p_decision,
    'Reviewed store "' || coalesce(nullif(v_store.name_en, ''), v_store.name_ar) || '" -> ' || p_decision,
    v_reason,
    jsonb_build_object('approval_status', v_store.approval_status, 'is_verified', v_store.is_verified, 'is_active', v_store.is_active),
    jsonb_build_object('approval_status', v_updated.approval_status, 'is_verified', v_updated.is_verified, 'is_active', v_updated.is_active)
  );

  return v_updated;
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

  if p_decision not in ('pending', 'approved', 'rejected') then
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

create or replace function public.admin_moderate_listing(
  p_item_type text,
  p_item_id uuid,
  p_status text,
  p_reason text default ''
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_caller uuid := auth.uid();
  v_reason text := trim(coalesce(p_reason, ''));
  v_store_id uuid;
  v_owner_id uuid;
  v_title_ar text;
  v_title_en text;
  v_old_status text;
  v_old_active boolean;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;

  if p_item_type not in ('product', 'service') then
    raise exception 'Invalid listing type';
  end if;

  if p_status not in ('approved', 'hidden', 'rejected') then
    raise exception 'Invalid moderation status';
  end if;

  if p_status in ('hidden', 'rejected') and length(v_reason) < 3 then
    raise exception 'Please provide a clear moderation reason (min 3 characters)';
  end if;

  if p_item_type = 'product' then
    select p.store_id, s.owner_id, p.title_ar, p.title_en, p.moderation_status, p.is_active
    into v_store_id, v_owner_id, v_title_ar, v_title_en, v_old_status, v_old_active
    from public.products p
    join public.stores s on s.id = p.store_id
    where p.id = p_item_id
    for update;

    if not found then
      raise exception 'Product not found';
    end if;

    update public.products
    set
      moderation_status = p_status,
      moderation_reason = nullif(v_reason, ''),
      moderated_by = v_caller,
      moderated_at = now(),
      is_active = (p_status = 'approved')
    where id = p_item_id;
  else
    select sv.store_id, s.owner_id, sv.title_ar, sv.title_en, sv.moderation_status, sv.is_active
    into v_store_id, v_owner_id, v_title_ar, v_title_en, v_old_status, v_old_active
    from public.services sv
    join public.stores s on s.id = sv.store_id
    where sv.id = p_item_id
    for update;

    if not found then
      raise exception 'Service not found';
    end if;

    update public.services
    set
      moderation_status = p_status,
      moderation_reason = nullif(v_reason, ''),
      moderated_by = v_caller,
      moderated_at = now(),
      is_active = (p_status = 'approved')
    where id = p_item_id;
  end if;

  if v_owner_id is not null then
    insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
    values (
      v_owner_id,
      case p_status
        when 'approved' then 'تمت الموافقة على نشر: ' || v_title_ar
        when 'hidden' then 'تم إخفاء إدراج مخالف: ' || v_title_ar
        else 'تم رفض إدراج: ' || v_title_ar
      end,
      case p_status
        when 'approved' then 'Listing Approved: ' || v_title_en
        when 'hidden' then 'Listing Hidden: ' || v_title_en
        else 'Listing Rejected: ' || v_title_en
      end,
      case when v_reason <> '' then 'ملاحظة الإدارة: ' || v_reason else 'تم تحديث حالة الإدراج من الإدارة.' end,
      case when v_reason <> '' then 'Admin note: ' || v_reason else 'Listing moderation status updated.' end,
      'system',
      p_item_id::text
    );
  end if;

  perform public.log_admin_action(
    'moderate_' || p_item_type || '_' || p_status,
    p_item_type,
    p_item_id::text,
    'مراجعة ' || case when p_item_type = 'product' then 'المنتج' else 'الخدمة' end || ' "' || v_title_ar || '" -> ' || p_status,
    'Moderated ' || p_item_type || ' "' || v_title_en || '" -> ' || p_status,
    v_reason,
    jsonb_build_object('moderation_status', v_old_status, 'is_active', v_old_active),
    jsonb_build_object('moderation_status', p_status, 'is_active', (p_status = 'approved'))
  );
end;
$$;

create or replace function public.admin_upsert_category(
  p_id text,
  p_name_ar text,
  p_name_fr text,
  p_name_en text,
  p_scope text,
  p_is_active boolean default true,
  p_sort_order integer default 0
)
returns public.categories
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clean_id text := lower(regexp_replace(trim(coalesce(p_id, '')), '[^a-zA-Z0-9_-]+', '-', 'g'));
  v_existing public.categories;
  v_saved public.categories;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;

  if v_clean_id = '' or v_clean_id = 'all' then
    raise exception 'Valid non-reserved category slug ID is required';
  end if;

  if length(trim(coalesce(p_name_ar, ''))) < 2 then
    raise exception 'Arabic category name is required';
  end if;

  if p_scope not in ('all', 'product', 'service') then
    raise exception 'Invalid category scope';
  end if;

  select * into v_existing from public.categories where id = v_clean_id;

  insert into public.categories (id, name_ar, name_fr, name_en, scope, is_active, sort_order, updated_at)
  values (
    v_clean_id,
    trim(p_name_ar),
    coalesce(nullif(trim(p_name_fr), ''), nullif(trim(p_name_en), ''), trim(p_name_ar)),
    coalesce(nullif(trim(p_name_en), ''), trim(p_name_ar)),
    p_scope,
    coalesce(p_is_active, true),
    coalesce(p_sort_order, 0),
    now()
  )
  on conflict (id) do update
  set
    name_ar = excluded.name_ar,
    name_fr = excluded.name_fr,
    name_en = excluded.name_en,
    scope = excluded.scope,
    is_active = excluded.is_active,
    sort_order = excluded.sort_order,
    updated_at = now()
  returning * into v_saved;

  perform public.log_admin_action(
    case when v_existing.id is null then 'create_category' else 'update_category' end,
    'category',
    v_saved.id,
    case when v_existing.id is null
      then 'إضافة تصنيف جديد: ' || v_saved.name_ar
      else 'تعديل تصنيف: ' || v_saved.name_ar
    end,
    case when v_existing.id is null
      then 'Created category: ' || v_saved.name_en
      else 'Updated category: ' || v_saved.name_en
    end,
    null,
    case when v_existing.id is null then null else to_jsonb(v_existing) end,
    to_jsonb(v_saved)
  );

  return v_saved;
end;
$$;

create or replace function public.admin_delete_category(p_id text)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_existing public.categories;
  v_usage_count integer := 0;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;

  select * into v_existing from public.categories where id = p_id;
  if not found then
    raise exception 'Category not found';
  end if;

  select
    (select count(*) from public.products where category_id = p_id) +
    (select count(*) from public.services where category_id = p_id) +
    (select count(*) from public.stores where category_id = p_id)
  into v_usage_count;

  if v_usage_count > 0 then
    raise exception 'Category is referenced by % existing stores or listings. Deactivate it instead of deleting.', v_usage_count;
  end if;

  delete from public.categories where id = p_id;

  perform public.log_admin_action(
    'delete_category',
    'category',
    p_id,
    'حذف التصنيف: ' || v_existing.name_ar,
    'Deleted category: ' || v_existing.name_en,
    null,
    to_jsonb(v_existing),
    null
  );
end;
$$;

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

create or replace function public.admin_resolve_complaint(
  p_tracking_code text,
  p_status text,
  p_admin_note text default ''
)
returns public.complaints
language plpgsql
security definer
set search_path = public
as $$
declare
  v_old public.complaints;
  v_updated public.complaints;
begin
  if not public.is_admin() then
    raise exception 'Administrator privileges required';
  end if;

  if p_status not in ('submitted', 'under_review', 'resolved') then
    raise exception 'Invalid complaint status';
  end if;

  select * into v_old from public.complaints where tracking_code = p_tracking_code for update;
  if not found then
    raise exception 'Complaint not found';
  end if;

  update public.complaints
  set
    status = p_status,
    admin_note = nullif(trim(coalesce(p_admin_note, '')), '')
  where tracking_code = p_tracking_code
  returning * into v_updated;

  if v_old.user_id is not null then
    insert into public.notifications (user_id, title_ar, title_en, body_ar, body_en, type, reference_id)
    values (
      v_old.user_id,
      'تحديث الشكوى رقم ' || p_tracking_code,
      'Complaint Updated: ' || p_tracking_code,
      coalesce(nullif(trim(p_admin_note), ''), 'أصبحت حالة شكواك: ' || p_status),
      coalesce(nullif(trim(p_admin_note), ''), 'Your complaint status is now: ' || p_status),
      'complaint',
      p_tracking_code
    );
  end if;

  perform public.log_admin_action(
    'update_complaint_' || p_status,
    'complaint',
    p_tracking_code,
    'تحديث الشكوى ' || p_tracking_code || ' -> ' || p_status,
    'Updated complaint ' || p_tracking_code || ' -> ' || p_status,
    p_admin_note,
    jsonb_build_object('status', v_old.status, 'admin_note', v_old.admin_note),
    jsonb_build_object('status', v_updated.status, 'admin_note', v_updated.admin_note)
  );

  return v_updated;
end;
$$;

-- Revoke direct REST/RPC execution of internal helper, rating, audit, and trigger functions
revoke all on function public.log_admin_action(text, text, text, text, text, text, jsonb, jsonb, uuid, text, text) from public, anon, authenticated;
revoke all on function public.recalculate_target_ratings(text, uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.sync_review_ratings() from public, anon, authenticated;
revoke all on function public.prepare_review_insert() from public, anon, authenticated;
revoke all on function public.protect_review_updates() from public, anon, authenticated;
revoke all on function public.protect_order_updates() from public, anon, authenticated;
revoke all on function public.restore_inventory_on_order_cancel() from public, anon, authenticated;
revoke all on function public.protect_store_privileged_columns() from public, anon, authenticated;
revoke all on function public.protect_store_insert_columns() from public, anon, authenticated;
revoke all on function public.protect_listing_insert_columns() from public, anon, authenticated;
revoke all on function public.protect_message_columns() from public, anon, authenticated;
revoke all on function public.on_message_inserted_notify() from public, anon, authenticated;
revoke all on function public.protect_profile_role_and_status() from public, anon, authenticated;
revoke all on function public.protect_listing_moderation_columns() from public, anon, authenticated;

-- Public catalog reads are further restricted by the RLS policies above.
grant usage on schema public to anon, authenticated;
grant select on table public.stores, public.products, public.services to anon, authenticated;
grant insert on table public.stores to authenticated;
revoke all on function public.is_content_moderator() from public;
grant execute on function public.is_content_moderator() to anon, authenticated;
revoke all on function public.moderate_hanouti_review(uuid, text, text, uuid, text) from public, anon;
grant execute on function public.moderate_hanouti_review(uuid, text, text, uuid, text) to authenticated;
revoke all on function public.dismiss_hanouti_review_report(uuid, text) from public, anon;
grant execute on function public.dismiss_hanouti_review_report(uuid, text) to authenticated;

