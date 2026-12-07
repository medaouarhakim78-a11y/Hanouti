import { getSupabaseClient } from '../lib/supabase';
import { escapeHtml, generateSecureComplaintCode, sanitizeImageUrl } from '../utils/security';
import type {
  AccountStatus,
  AdminAuditLog,
  AdminPlatformStats,
  AdminTimeRange,
  AuditEntityType,
  CartItem,
  CategoryRecord,
  CategoryScope,
  ChatMessage,
  Complaint,
  ComplaintStatus,
  CourierApprovalStatus,
  CourierSummary,
  IllustrationKey,
  Listing,
  ListingModerationStatus,
  ListingType,
  MessageThread,
  NotificationItem,
  Order,
  OrderStatus,
  ProductComparisonCatalog,
  ProductComparisonCatalogItem,
  PurchaseInvoice,
  PurchaseInvoiceStatus,
  RegistrationApprovalStatus,
  Review,
  ReviewReport,
  ReviewReportReason,
  ReviewReportStatus,
  ReviewStatus,
  ReviewTargetType,
  ServiceMode,
  StockCount,
  StockCountItem,
  StockCountStatus,
  StockMovement,
  StockMovementType,
  StockReferenceType,
  Store,
  StoreApprovalStatus,
  Supplier,
  UserProfile,
  UserRole,
  VehicleType,
  Customer,
  CustomerWithStats,
} from '../types/marketplace';

// Define user permissions enum
export enum UserPermission {
  // Sales permissions
  SALE_MAKE = 'sale_make',
  SALE_VIEW = 'sale_view',
  SALE_CANCEL = 'sale_cancel',

  // Product and inventory permissions
  PRODUCT_VIEW = 'product_view',
  PRODUCT_ADD = 'product_add',
  PRODUCT_EDIT = 'product_edit',
  PRODUCT_DELETE = 'product_delete',
  INVENTORY_VIEW = 'inventory_view',
  INVENTORY_UPDATE = 'inventory_update',

  // Customer permissions
  CUSTOMER_VIEW = 'customer_view',
  CUSTOMER_ADD = 'customer_add',
  CUSTOMER_EDIT = 'customer_edit',
  CUSTOMER_DISABLE = 'customer_disable',

  // Report and profit permissions
  REPORT_VIEW = 'report_view',
  PROFIT_VIEW = 'profit_view',
  EXPENSE_VIEW = 'expense_view',

  // Admin permissions
  USER_MANAGE = 'user_manage',
  PERMISSION_EDIT = 'permission_edit',
  SETTINGS_ACCESS = 'settings_access',
  AUDIT_LOG_VIEW = 'audit_log_view',

  // Full admin access
  FULL_ADMIN = 'full_admin'
}

// Define user role enum
export enum HanoutiUserRole {
  ADMIN = 'admin',
  EMPLOYEE = 'employee',
  SUPER_ADMIN = 'super_admin',
  MERCHANT = 'merchant',
  COURIER = 'courier',
  CUSTOMER = 'customer'
}

// Permission matrix: which permissions each role has
export const rolePermissions: Record<HanoutiUserRole, UserPermission[]> = {
  [HanoutiUserRole.ADMIN]: [
    UserPermission.FULL_ADMIN,
    UserPermission.SALE_MAKE,
    UserPermission.SALE_VIEW,
    UserPermission.SALE_CANCEL,
    UserPermission.PRODUCT_VIEW,
    UserPermission.PRODUCT_ADD,
    UserPermission.PRODUCT_EDIT,
    UserPermission.PRODUCT_DELETE,
    UserPermission.INVENTORY_VIEW,
    UserPermission.INVENTORY_UPDATE,
    UserPermission.CUSTOMER_VIEW,
    UserPermission.CUSTOMER_ADD,
    UserPermission.CUSTOMER_EDIT,
    UserPermission.CUSTOMER_DISABLE,
    UserPermission.REPORT_VIEW,
    UserPermission.PROFIT_VIEW,
    UserPermission.EXPENSE_VIEW,
    UserPermission.USER_MANAGE,
    UserPermission.PERMISSION_EDIT,
    UserPermission.SETTINGS_ACCESS,
    UserPermission.AUDIT_LOG_VIEW
  ],
  [HanoutiUserRole.EMPLOYEE]: [
    // Employee gets only explicitly granted permissions
    // Default: no permissions (empty array)
  ],
  [HanoutiUserRole.SUPER_ADMIN]: [
    UserPermission.FULL_ADMIN,
    ...Object.values(UserPermission).filter(p => p !== UserPermission.FULL_ADMIN)
  ],
  [HanoutiUserRole.MERCHANT]: [
    UserPermission.SALE_MAKE,
    UserPermission.SALE_VIEW,
    UserPermission.PRODUCT_VIEW,
    UserPermission.INVENTORY_VIEW,
    UserPermission.CUSTOMER_VIEW
  ],
  [HanoutiUserRole.COURIER]: [
    UserPermission.SALE_VIEW
  ],
  [HanoutiUserRole.CUSTOMER]: []
};

// Default permissions for new employees - empty, director must grant explicitly
export const defaultEmployeePermissions: UserPermission[] = [];
import { getTimeframeBounds } from '../utils/admin';
import { validateReviewImageFile } from '../utils/reviews';

interface DbStoreRow {
  id: string;
  owner_id: string;
  name_ar: string;
  name_en: string;
  description_ar: string;
  description_en: string;
  category_id: string;
  wilaya: string;
  commune: string;
  address: string;
  phone: string;
  latitude?: number | null;
  longitude?: number | null;
  location_updated_at?: string | null;
  supports_delivery?: boolean | null;
  supports_pickup?: boolean | null;
  pickup_instructions?: string | null;
  pickup_lead_time_minutes?: number | null;
  delivery_radius_km?: number | null;
  opening_hours_text?: string | null;
  cover_image: string | null;
  rating: number;
  review_count: number;
  is_verified: boolean;
  is_popular: boolean;
  is_active?: boolean;
  approval_status?: StoreApprovalStatus | null;
  decision_reason?: string | null;
  reviewed_by?: string | null;
  reviewed_at?: string | null;
  created_at: string;
}

interface DbProductRow {
  id: string;
  store_id: string;
  internal_code?: string | null;
  title_ar: string;
  title_en: string;
  description_ar: string;
  description_en: string;
  category_id: string;
  price_dzd: number;
  original_price_dzd: number | null;
  purchase_price_dzd?: number | null;
  unit_label?: string | null;
  reorder_level?: number | null;
  stock: number;
  image_url: string | null;
  illustration_key: string | null;
  wilaya: string;
  commune: string;
  rating: number;
  review_count: number;
  is_featured: boolean;
  is_special_offer: boolean;
  offer_starts_at?: string | null;
  offer_ends_at?: string | null;
  is_active: boolean;
  moderation_status?: ListingModerationStatus | null;
  moderation_reason?: string | null;
  moderated_by?: string | null;
  moderated_at?: string | null;
  created_at: string;
}

interface DbServiceRow {
  id: string;
  store_id: string;
  title_ar: string;
  title_en: string;
  description_ar: string;
  description_en: string;
  category_id: string;
  price_dzd: number;
  original_price_dzd: number | null;
  available_slots: number;
  image_url: string | null;
  illustration_key: string | null;
  service_mode?: ServiceMode | null;
  duration_label?: string | null;
  wilaya: string;
  commune: string;
  rating: number;
  review_count: number;
  is_featured: boolean;
  is_special_offer: boolean;
  offer_starts_at?: string | null;
  offer_ends_at?: string | null;
  is_active: boolean;
  moderation_status?: ListingModerationStatus | null;
  moderation_reason?: string | null;
  moderated_by?: string | null;
  moderated_at?: string | null;
  created_at: string;
}

const mapStore = (row: DbStoreRow): Store => ({
  id: row.id,
  ownerId: row.owner_id,
  nameAr: row.name_ar,
  nameEn: row.name_en,
  descriptionAr: row.description_ar ?? '',
  descriptionEn: row.description_en ?? '',
  categoryId: row.category_id,
  wilaya: row.wilaya,
  commune: row.commune,
  address: row.address ?? '',
  phone: row.phone ?? '',
  latitude: typeof row.latitude === 'number' ? row.latitude : undefined,
  longitude: typeof row.longitude === 'number' ? row.longitude : undefined,
  locationUpdatedAt: row.location_updated_at ?? undefined,
  supportsDelivery: row.supports_delivery ?? true,
  supportsPickup: row.supports_pickup ?? false,
  pickupInstructions: row.pickup_instructions ?? undefined,
  pickupLeadTimeMinutes: row.pickup_lead_time_minutes ?? 30,
  deliveryRadiusKm: row.delivery_radius_km ?? undefined,
  openingHoursText: row.opening_hours_text ?? undefined,
  coverImage: row.cover_image ?? '/src/assets/images/store_boutique_interior_1796262294301.jpg',
  rating: Number(row.rating ?? 0),
  reviewCount: row.review_count ?? 0,
  isVerified: row.is_verified,
  isPopular: row.is_popular,
  isActive: row.is_active ?? true,
  approvalStatus: row.approval_status ?? (row.is_active === false ? 'suspended' : 'approved'),
  decisionReason: row.decision_reason ?? undefined,
  reviewedBy: row.reviewed_by ?? undefined,
  reviewedAt: row.reviewed_at ?? undefined,
  createdAt: row.created_at,
});

const mapProduct = (row: DbProductRow): Listing => ({
  id: row.id,
  storeId: row.store_id,
  type: 'product',
  internalCode: row.internal_code ?? undefined,
  titleAr: row.title_ar,
  titleEn: row.title_en,
  descriptionAr: row.description_ar,
  descriptionEn: row.description_en,
  categoryId: row.category_id,
  priceDzd: row.price_dzd,
  originalPriceDzd: row.original_price_dzd ?? undefined,
  purchasePriceDzd: row.purchase_price_dzd ?? undefined,
  unitLabel: row.unit_label ?? undefined,
  reorderLevel: row.reorder_level ?? undefined,
  stock: row.stock,
  imageUrl: row.image_url ?? undefined,
  illustrationKey: (row.illustration_key as IllustrationKey | null) ?? undefined,
  wilaya: row.wilaya,
  commune: row.commune,
  rating: Number(row.rating ?? 0),
  reviewCount: row.review_count ?? 0,
  isFeatured: row.is_featured,
  isSpecialOffer: row.is_special_offer,
  offerStartsAt: row.offer_starts_at ?? undefined,
  offerEndsAt: row.offer_ends_at ?? undefined,
  isActive: row.is_active,
  moderationStatus: row.moderation_status ?? (row.is_active ? 'approved' : 'hidden'),
  moderationReason: row.moderation_reason ?? undefined,
  moderatedBy: row.moderated_by ?? undefined,
  moderatedAt: row.moderated_at ?? undefined,
  createdAt: row.created_at,
});

const mapService = (row: DbServiceRow): Listing => ({
  id: row.id,
  storeId: row.store_id,
  type: 'service',
  titleAr: row.title_ar,
  titleEn: row.title_en,
  descriptionAr: row.description_ar,
  descriptionEn: row.description_en,
  categoryId: row.category_id,
  priceDzd: row.price_dzd,
  originalPriceDzd: row.original_price_dzd ?? undefined,
  stock: row.available_slots,
  imageUrl: row.image_url ?? undefined,
  illustrationKey: (row.illustration_key as IllustrationKey | null) ?? undefined,
  serviceMode: row.service_mode ?? undefined,
  durationLabel: row.duration_label ?? undefined,
  wilaya: row.wilaya,
  commune: row.commune,
  rating: Number(row.rating ?? 0),
  reviewCount: row.review_count ?? 0,
  isFeatured: row.is_featured,
  isSpecialOffer: row.is_special_offer,
  offerStartsAt: row.offer_starts_at ?? undefined,
  offerEndsAt: row.offer_ends_at ?? undefined,
  isActive: row.is_active,
  moderationStatus: row.moderation_status ?? (row.is_active ? 'approved' : 'hidden'),
  moderationReason: row.moderation_reason ?? undefined,
  moderatedBy: row.moderated_by ?? undefined,
  moderatedAt: row.moderated_at ?? undefined,
  createdAt: row.created_at,
});

interface DbCategoryRow {
  id: string;
  name_ar: string;
  name_fr: string;
  name_en: string;
  scope: CategoryScope;
  is_active: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

const mapCategory = (row: DbCategoryRow): CategoryRecord => ({
  id: row.id,
  nameAr: row.name_ar,
  nameFr: row.name_fr ?? row.name_en ?? row.name_ar,
  nameEn: row.name_en,
  scope: row.scope ?? 'all',
  isActive: row.is_active ?? true,
  sortOrder: typeof row.sort_order === 'number' ? row.sort_order : 0,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export const fetchPublicCatalog = async (): Promise<{
  stores: Store[];
  listings: Listing[];
  reviews: Review[];
  categories: CategoryRecord[];
  errors: Array<{ source: 'reviews' | 'categories'; message: string }>;
}> => {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured');
  }

  const [storesRes, productsRes, servicesRes, reviewsRes, categoriesRes] = await Promise.all([
    client.from('stores').select('*').order('created_at', { ascending: false }),
    client.from('products').select('*').order('created_at', { ascending: false }),
    client.from('services').select('*').order('created_at', { ascending: false }),
    client.from('reviews').select('*').order('created_at', { ascending: false }),
    client.from('categories').select('*').order('sort_order', { ascending: true }),
  ]);

  if (storesRes.error) throw new Error(storesRes.error.message);
  if (productsRes.error) throw new Error(productsRes.error.message);
  if (servicesRes.error) throw new Error(servicesRes.error.message);

  const stores = (storesRes.data as DbStoreRow[]).map(mapStore);
  const products = (productsRes.data as DbProductRow[]).map(mapProduct);
  const services = (servicesRes.data as DbServiceRow[]).map(mapService);
  const categories = categoriesRes.error ? [] : (categoriesRes.data ?? []).map(mapCategory);

  const reviews: Review[] = (reviewsRes.error ? [] : reviewsRes.data ?? []).map((r: {
    id: string;
    item_type: ReviewTargetType;
    product_id: string | null;
    service_id: string | null;
    store_id: string;
    order_id?: string | null;
    author_id: string;
    author_name: string;
    rating: number;
    comment: string;
    is_verified_purchase?: boolean | null;
    attachment_urls?: string[] | null;
    status?: ReviewStatus | null;
    edit_count?: number | null;
    edited_at?: string | null;
    moderation_note?: string | null;
    moderated_by?: string | null;
    moderated_at?: string | null;
    created_at: string;
    updated_at?: string | null;
  }) => ({
    id: r.id,
    itemType: r.item_type ?? 'product',
    listingId:
      r.item_type === 'product'
        ? (r.product_id ?? undefined)
        : r.item_type === 'service'
          ? (r.service_id ?? undefined)
          : undefined,
    storeId: r.store_id,
    orderId: r.order_id ?? undefined,
    authorId: r.author_id,
    authorName: r.author_name,
    rating: r.rating,
    comment: r.comment,
    isVerifiedPurchase: Boolean(r.is_verified_purchase ?? r.order_id),
    attachmentUrls: Array.isArray(r.attachment_urls) ? r.attachment_urls : [],
    status: (r.status as ReviewStatus | null) ?? 'published',
    editCount: typeof r.edit_count === 'number' ? r.edit_count : 0,
    editedAt: r.edited_at ?? undefined,
    moderationNote: r.moderation_note ?? undefined,
    moderatedBy: r.moderated_by ?? undefined,
    moderatedAt: r.moderated_at ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at ?? undefined,
  }));

  const errors: Array<{ source: 'reviews' | 'categories'; message: string }> = [];
  if (reviewsRes.error) errors.push({ source: 'reviews', message: reviewsRes.error.message });
  if (categoriesRes.error) errors.push({ source: 'categories', message: categoriesRes.error.message });

  return {
    stores,
    listings: [...products, ...services].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    ),
    reviews,
    categories,
    errors,
  };
};

export const fetchProductComparisonCatalog = async (): Promise<ProductComparisonCatalog> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const [itemsResult, linksResult] = await Promise.all([
    client.from('comparison_catalog_items').select('*').order('name_en'),
    client.from('product_comparison_links').select('product_id, catalog_item_id'),
  ]);
  if (itemsResult.error) throw new Error(itemsResult.error.message);
  if (linksResult.error) throw new Error(linksResult.error.message);

  const items = (itemsResult.data ?? []).map(
    (row): ProductComparisonCatalogItem => ({
      id: row.id,
      nameAr: row.name_ar,
      nameEn: row.name_en,
      brand: row.brand ?? '',
      unitLabel: row.unit_label ?? '',
      barcode: row.barcode ?? undefined,
      isActive: row.is_active,
    })
  );
  const links = (linksResult.data ?? []).map((row) => ({
    productId: row.product_id,
    catalogItemId: row.catalog_item_id,
  }));
  return { items, links };
};

export const fetchPublicBestSellerIds = async (
  days = 30,
  limit = 6
): Promise<string[]> => {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured');
  }

  const { data, error } = await client.rpc('get_homepage_best_seller_ids', {
    p_days: days,
    p_limit: limit,
  });
  if (error) {
    throw new Error(`Unable to load public best sellers: ${error.message}`);
  }
  if (!Array.isArray(data)) {
    throw new Error('The best-seller endpoint returned an invalid response.');
  }

  return data.map((row: { product_id?: unknown }) => {
    if (typeof row?.product_id !== 'string') {
      throw new Error('The best-seller endpoint returned an invalid product ID.');
    }
    return row.product_id;
  });
};

export interface AuthUserSummary {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown>;
}

export const fetchCurrentUserProfile = async (
  userId: string,
  authUser?: AuthUserSummary | null
): Promise<UserProfile | null> => {
  const client = getSupabaseClient();
  if (!client) return null;

  const resolvedAuth =
    authUser ??
    (await client.auth.getUser()).data.user ??
    null;

  const meta = (resolvedAuth?.user_metadata ?? {}) as Record<string, unknown>;
  const metaRole =
    meta.role === 'merchant' ? 'merchant' : meta.role === 'courier' ? 'courier' : 'customer';
  const metaFullName =
    typeof meta.full_name === 'string' && meta.full_name.trim()
      ? meta.full_name.trim()
      : (resolvedAuth?.email ?? 'User').split('@')[0];
  const metaPhone = typeof meta.phone === 'string' ? meta.phone.trim() : '';
  const metaWilaya =
    typeof meta.wilaya === 'string' && meta.wilaya.trim()
      ? meta.wilaya.trim()
      : '02 - الشلف';
  const metaCommune =
    typeof meta.commune === 'string' && meta.commune.trim()
      ? meta.commune.trim()
      : 'الشلف وسط';
  const metaVehicle: VehicleType =
    meta.vehicle_type === 'car' || meta.vehicle_type === 'van' || meta.vehicle_type === 'bicycle'
      ? meta.vehicle_type
      : 'motorcycle';

  let { data: profile, error } = await client
    .from('profiles')
    .select('*')
    .eq('id', userId)
    .maybeSingle();

  // If the auth user exists in auth.users but profiles row was not yet created, bootstrap it safely
  if (!profile && !error && resolvedAuth) {
    const email = resolvedAuth.email ?? '';
    const { data: createdProfile } = await client
      .from('profiles')
      .upsert(
        {
          id: userId,
          role: metaRole,
          full_name: metaFullName,
          email,
          phone: metaPhone,
          wilaya: metaWilaya,
          commune: metaCommune,
          preferred_language: meta.preferred_language === 'en' ? 'en' : 'ar',
        },
        { onConflict: 'id' }
      )
      .select('*')
      .maybeSingle();

    if (createdProfile) {
      profile = createdProfile;
    }

    if (metaRole === 'customer') {
      await client
        .from('customers')
        .upsert(
          {
            id: userId,
            default_wilaya: metaWilaya,
            default_commune: metaCommune,
          },
          { onConflict: 'id' }
        );
    } else if (metaRole === 'courier') {
      await client
        .from('couriers')
        .upsert(
          {
            id: userId,
            vehicle_type: metaVehicle,
            wilaya: metaWilaya,
            commune: metaCommune,
            is_available: false,
            approval_status: 'pending',
          },
          { onConflict: 'id' }
        );
    } else if (metaRole === 'merchant') {
      await client
        .from('merchants')
        .upsert(
          {
            id: userId,
            business_phone: metaPhone,
            is_approved: false,
            approval_status: 'pending',
          },
          { onConflict: 'id' }
        );

      const storeNameAr =
        typeof meta.store_name_ar === 'string' ? meta.store_name_ar.trim() : '';
      if (storeNameAr) {
        const { data: existingStores } = await client
          .from('stores')
          .select('id')
          .eq('owner_id', userId)
          .limit(1);

        if (!existingStores || existingStores.length === 0) {
          await client.from('stores').insert({
            owner_id: userId,
            name_ar: storeNameAr,
            name_en:
              typeof meta.store_name_en === 'string' && meta.store_name_en.trim()
                ? meta.store_name_en.trim()
                : storeNameAr,
            description_ar:
              typeof meta.store_description === 'string' ? meta.store_description.trim() : '',
            description_en:
              typeof meta.store_description === 'string' ? meta.store_description.trim() : '',
            category_id:
              typeof meta.store_category === 'string' && meta.store_category.trim()
                ? meta.store_category.trim()
                : 'produce',
            wilaya: metaWilaya,
            commune: metaCommune,
            address:
              typeof meta.store_address === 'string' && meta.store_address.trim()
                ? meta.store_address.trim()
                : metaCommune,
            phone: metaPhone,
            approval_status: 'pending',
            is_active: false,
          });
        }
      }
    }
  }

  const effectiveRole: UserRole =
    profile?.role === 'super_admin' ||
    profile?.role === 'admin' ||
    profile?.role === 'moderator' ||
    profile?.role === 'merchant' ||
    profile?.role === 'courier' ||
    profile?.role === 'customer'
      ? profile.role
      : metaRole;

  let storeId: string | undefined;
  let vehicleType: VehicleType | undefined;
  let isAvailable: boolean | undefined;
  let savedLatitude: number | undefined;
  let savedLongitude: number | undefined;
  let savedAddress: string | undefined;
  let locationConsentAt: string | undefined;
  let registrationStatus: RegistrationApprovalStatus | undefined;
  let registrationDecisionReason: string | undefined;

  if (effectiveRole === 'merchant') {
    const { data: merchantRow, error: merchantError } = await client
      .from('merchants')
      .select('approval_status, decision_reason')
      .eq('id', userId)
      .maybeSingle();
    if (merchantError) throw new Error(merchantError.message);
    registrationStatus =
      merchantRow?.approval_status === 'approved' ||
      merchantRow?.approval_status === 'rejected' ||
      merchantRow?.approval_status === 'pending' ||
      merchantRow?.approval_status === 'suspended'
        ? merchantRow.approval_status
        : 'pending';
    registrationDecisionReason = merchantRow?.decision_reason ?? undefined;

    const { data: storeRows } = await client
      .from('stores')
      .select('id')
      .eq('owner_id', userId)
      .order('created_at', { ascending: true })
      .limit(1);
    storeId = storeRows?.[0]?.id;
  } else if (effectiveRole === 'courier') {
    const { data: courierRow, error: courierError } = await client
      .from('couriers')
      .select(
        'vehicle_type, wilaya, commune, is_available, current_latitude, current_longitude, location_consent_at, approval_status, decision_reason'
      )
      .eq('id', userId)
      .maybeSingle();
    if (courierError) throw new Error(courierError.message);
    registrationStatus =
      courierRow?.approval_status === 'approved' ||
      courierRow?.approval_status === 'rejected' ||
      courierRow?.approval_status === 'pending'
        ? courierRow.approval_status
        : 'pending';
    registrationDecisionReason = courierRow?.decision_reason ?? undefined;
    if (courierRow) {
      vehicleType = courierRow.vehicle_type as VehicleType;
      isAvailable = Boolean(courierRow.is_available);
      savedLatitude =
        typeof courierRow.current_latitude === 'number'
          ? courierRow.current_latitude
          : undefined;
      savedLongitude =
        typeof courierRow.current_longitude === 'number'
          ? courierRow.current_longitude
          : undefined;
      locationConsentAt = courierRow.location_consent_at ?? undefined;
    } else {
      vehicleType = metaVehicle;
      isAvailable = true;
    }
  } else if (effectiveRole === 'customer') {
    const { data: customerRow } = await client
      .from('customers')
      .select('default_address, saved_latitude, saved_longitude, location_consent_at')
      .eq('id', userId)
      .maybeSingle();
    if (customerRow) {
      savedAddress = customerRow.default_address || undefined;
      savedLatitude =
        typeof customerRow.saved_latitude === 'number'
          ? customerRow.saved_latitude
          : undefined;
      savedLongitude =
        typeof customerRow.saved_longitude === 'number'
          ? customerRow.saved_longitude
          : undefined;
      locationConsentAt = customerRow.location_consent_at ?? undefined;
    }
  }

  if (profile) {
    return {
      id: profile.id,
      role: effectiveRole,
      accountStatus: profile.account_status === 'suspended' ? 'suspended' : 'active',
      registrationStatus,
      registrationDecisionReason,
      suspensionReason: profile.suspension_reason ?? undefined,
      suspendedAt: profile.suspended_at ?? undefined,
      suspendedBy: profile.suspended_by ?? undefined,
      fullName: profile.full_name,
      email: profile.email,
      phone: profile.phone ?? '',
      wilaya: profile.wilaya,
      commune: profile.commune,
      storeId,
      vehicleType,
      isAvailable,
      savedLatitude,
      savedLongitude,
      savedAddress,
      locationConsentAt,
      createdAt: profile.created_at,
    };
  }

  // Fallback to authenticated Supabase user metadata so currentUser never stays null after valid auth
  if (resolvedAuth) {
    return {
      id: userId,
      role: effectiveRole,
      registrationStatus:
        effectiveRole === 'merchant' || effectiveRole === 'courier'
          ? registrationStatus ?? 'pending'
          : undefined,
      registrationDecisionReason,
      fullName: metaFullName,
      email: resolvedAuth.email ?? '',
      phone: metaPhone,
      wilaya: metaWilaya,
      commune: metaCommune,
      storeId,
      vehicleType,
      isAvailable,
      savedLatitude,
      savedLongitude,
      savedAddress,
      locationConsentAt,
      createdAt: new Date().toISOString(),
    };
  }

  return null;
};

export const fetchAuthenticatedWorkspaceData = async (): Promise<{
  orders: Order[];
  threads: MessageThread[];
  complaints: Complaint[];
  notifications: NotificationItem[];
  reviewReports: ReviewReport[];
}> => {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured');
  }

  const [ordersRes, threadsRes, complaintsRes, notifRes, reportsRes] = await Promise.all([
    client
      .from('orders')
      .select('*, order_items(*)')
      .order('created_at', { ascending: false }),
    client
      .from('message_threads')
      .select('*, stores(name_ar, name_en), messages(*)')
      .order('updated_at', { ascending: false }),
    client.from('complaints').select('*').order('created_at', { ascending: false }),
    client.from('notifications').select('*').order('created_at', { ascending: false }),
    client.from('review_reports').select('*').order('created_at', { ascending: false }),
  ]);

  if (ordersRes.error) throw new Error(`Unable to load orders: ${ordersRes.error.message}`);
  if (threadsRes.error) throw new Error(`Unable to load conversations: ${threadsRes.error.message}`);
  if (complaintsRes.error) throw new Error(`Unable to load complaints: ${complaintsRes.error.message}`);
  if (notifRes.error) throw new Error(`Unable to load notifications: ${notifRes.error.message}`);
  if (reportsRes.error) throw new Error(`Unable to load review reports: ${reportsRes.error.message}`);

  const orders: Order[] = (ordersRes.data ?? []).map((o: {
    id: string;
    customer_id: string;
    customer_name: string;
    customer_phone: string;
    wilaya: string;
    commune: string;
    delivery_address: string;
    delivery_latitude?: number | null;
    delivery_longitude?: number | null;
    notes: string | null;
    subtotal_dzd: number;
    delivery_fee_dzd: number;
    total_dzd: number;
    payment_method: 'cash_on_delivery';
    status: OrderStatus;
    courier_id?: string | null;
    courier_name?: string | null;
    courier_phone?: string | null;
    assigned_by?: string | null;
    assigned_at?: string | null;
    picked_up_at?: string | null;
    delivered_at?: string | null;
    created_at: string;
    order_items?: Array<{
      product_id: string | null;
      service_id: string | null;
      find_offer_id?: string | null;
      item_type: 'product' | 'service';
      store_id: string;
      title_ar: string;
      title_en: string;
      unit_price_dzd: number;
      quantity: number;
    }>;
  }) => ({
    id: o.id,
    customerId: o.customer_id,
    customerName: o.customer_name,
    customerPhone: o.customer_phone,
    wilaya: o.wilaya,
    commune: o.commune,
    deliveryAddress: o.delivery_address,
    deliveryLatitude:
      typeof o.delivery_latitude === 'number' ? o.delivery_latitude : undefined,
    deliveryLongitude:
      typeof o.delivery_longitude === 'number' ? o.delivery_longitude : undefined,
    notes: o.notes ?? undefined,
    subtotalDzd: o.subtotal_dzd,
    deliveryFeeDzd: o.delivery_fee_dzd,
    totalDzd: o.total_dzd,
    paymentMethod: o.payment_method,
    status: o.status,
    courierId: o.courier_id ?? undefined,
    courierName: o.courier_name ?? undefined,
    courierPhone: o.courier_phone ?? undefined,
    assignedBy: o.assigned_by ?? undefined,
    assignedAt: o.assigned_at ?? undefined,
    pickedUpAt: o.picked_up_at ?? undefined,
    deliveredAt: o.delivered_at ?? undefined,
    createdAt: o.created_at,
    items: (o.order_items ?? []).map((oi) => ({
      listingId: (oi.item_type === 'product' ? oi.product_id : oi.service_id) ?? '',
      storeId: oi.store_id,
      findOfferId: oi.find_offer_id ?? undefined,
      titleAr: oi.title_ar,
      titleEn: oi.title_en,
      unitPriceDzd: oi.unit_price_dzd,
      quantity: oi.quantity,
    })),
  }));

  const rawThreads = (threadsRes.data ?? []) as Array<{
    id: string;
    customer_id: string;
    customer_name: string;
    store_id: string;
    subject: string;
    listing_type?: ListingType | null;
    listing_id?: string | null;
    listing_title_ar?: string | null;
    listing_title_en?: string | null;
    order_id?: string | null;
    updated_at: string;
    stores?: { name_ar: string; name_en: string } | null;
    messages?: Array<{
      id: string;
      thread_id?: string;
      sender_id: string;
      sender_role: 'customer' | 'merchant';
      sender_name: string;
      body: string;
      attachment_path?: string | null;
      attachment_mime?: string | null;
      attachment_size?: number | null;
      is_read?: boolean | null;
      read_at?: string | null;
      created_at: string;
    }>;
  }>;

  const attachmentPaths: string[] = [];
  for (const th of rawThreads) {
    for (const m of th.messages ?? []) {
      if (m.attachment_path) {
        attachmentPaths.push(m.attachment_path);
      }
    }
  }
  const signedMap = await sbSignChatAttachments(attachmentPaths);

  const threads: MessageThread[] = rawThreads.map((th) => ({
    id: th.id,
    customerId: th.customer_id,
    customerName: th.customer_name,
    storeId: th.store_id,
    storeNameAr: th.stores?.name_ar ?? 'متجر',
    storeNameEn: th.stores?.name_en ?? 'Store',
    subject: th.subject,
    listingType: th.listing_type ?? undefined,
    listingId: th.listing_id ?? undefined,
    listingTitleAr: th.listing_title_ar ?? undefined,
    listingTitleEn: th.listing_title_en ?? undefined,
    orderId: th.order_id ?? undefined,
    updatedAt: th.updated_at,
    messages: (th.messages ?? [])
      .slice()
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      .map((m) => ({
        id: m.id,
        threadId: m.thread_id ?? th.id,
        senderId: m.sender_id,
        senderRole: m.sender_role,
        senderName: m.sender_name,
        body: m.body,
        attachmentPath: m.attachment_path ?? undefined,
        attachmentUrl: m.attachment_path ? signedMap.get(m.attachment_path) : undefined,
        attachmentMime: m.attachment_mime ?? undefined,
        attachmentSize: typeof m.attachment_size === 'number' ? m.attachment_size : undefined,
        isRead: Boolean(m.is_read),
        readAt: m.read_at ?? undefined,
        createdAt: m.created_at,
      })),
  }));

  const complaints: Complaint[] = (complaintsRes.data ?? []).map((c: {
    tracking_code: string;
    user_id: string | null;
    reporter_name: string;
    reporter_email: string;
    order_id: string | null;
    category: Complaint['category'];
    subject: string;
    details: string;
    status: ComplaintStatus;
    admin_note: string | null;
    created_at: string;
  }) => ({
    trackingCode: c.tracking_code,
    userId: c.user_id ?? undefined,
    reporterName: c.reporter_name,
    reporterEmail: c.reporter_email,
    orderId: c.order_id ?? undefined,
    category: c.category,
    subject: c.subject,
    details: c.details,
    status: c.status,
    adminNote: c.admin_note ?? undefined,
    createdAt: c.created_at,
  }));

  const notifications: NotificationItem[] = (notifRes.data ?? []).map((n: {
    id: string;
    user_id: string;
    title_ar: string;
    title_fr?: string | null;
    title_en: string;
    body_ar: string;
    body_fr?: string | null;
    body_en: string;
    type: NotificationItem['type'];
    reference_id: string | null;
    is_read: boolean;
    created_at: string;
  }) => ({
    id: n.id,
    userId: n.user_id,
    titleAr: n.title_ar,
    titleFr: n.title_fr ?? '',
    titleEn: n.title_en,
    bodyAr: n.body_ar,
    bodyFr: n.body_fr ?? '',
    bodyEn: n.body_en,
    type: n.type,
    referenceId: n.reference_id ?? undefined,
    isRead: n.is_read,
    createdAt: n.created_at,
  }));

  const reviewReports: ReviewReport[] = (reportsRes.data ?? []).map((rep: {
        id: string;
        review_id: string;
        reporter_id: string;
        reporter_name: string;
        reason: ReviewReportReason;
        details: string;
        status: ReviewReportStatus;
        admin_note: string | null;
        resolved_by: string | null;
        resolved_at: string | null;
        created_at: string;
      }) => ({
        id: rep.id,
        reviewId: rep.review_id,
        reporterId: rep.reporter_id,
        reporterName: rep.reporter_name ?? '',
        reason: rep.reason,
        details: rep.details ?? '',
        status: rep.status,
        adminNote: rep.admin_note ?? undefined,
        resolvedBy: rep.resolved_by ?? undefined,
        resolvedAt: rep.resolved_at ?? undefined,
        createdAt: rep.created_at,
      }));

  return { orders, threads, complaints, notifications, reviewReports };
};

export const sbSignIn = async (email: string, password: string) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw new Error(error.message);
  return data;
};

const getAuthRedirectUrl = (): string | undefined => {
  if (typeof window === 'undefined') return undefined;

  const configuredRedirect = (
    import.meta.env.VITE_AUTH_REDIRECT_URL as string | undefined
  )?.trim();

  if (configuredRedirect) {
    try {
      const url = new URL(configuredRedirect);
      if (url.protocol === 'https:' || url.protocol === 'http:') {
        url.search = '';
        url.hash = '';
        return url.toString();
      }
    } catch {
      return undefined;
    }
  }

  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  return url.origin + url.pathname;
};

export const sbSignInWithGoogle = async (): Promise<void> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const redirectTo = getAuthRedirectUrl();
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: {
        prompt: 'select_account',
      },
    },
  });
  if (error) throw new Error(error.message);
};

const getSignupConsentMetadata = (ageConfirmed: boolean, termsAccepted: boolean) => {
  if (!ageConfirmed || !termsAccepted) {
    throw new Error('Sign-up requires age confirmation and acceptance of the Terms of Use.');
  }
  return {
    age_19_confirmed: ageConfirmed,
    terms_accepted: termsAccepted,
    terms_accepted_at: new Date().toISOString(),
  };
};

export const sbSignUpCustomer = async (payload: {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  wilaya: string;
  commune: string;
  ageConfirmed: boolean;
  termsAccepted: boolean;
  preferredLanguage: 'ar' | 'en';
}) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const { data, error } = await client.auth.signUp({
    email: payload.email.trim().toLowerCase(),
    password: payload.password,
    options: {
      emailRedirectTo: getAuthRedirectUrl(),
      data: {
        role: 'customer',
        full_name: payload.fullName.trim(),
        phone: payload.phone.trim(),
        wilaya: payload.wilaya,
        commune: payload.commune,
        preferred_language: payload.preferredLanguage,
        ...getSignupConsentMetadata(payload.ageConfirmed, payload.termsAccepted),
      },
    },
  });
  if (error) throw new Error(error.message);
  return data;
};

export const sbSignUpMerchant = async (payload: {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  wilaya: string;
  commune: string;
  ageConfirmed: boolean;
  termsAccepted: boolean;
  storeNameAr: string;
  storeNameEn: string;
  categoryId: string;
  description: string;
  address: string;
  preferredLanguage: 'ar' | 'en';
}) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const { data, error } = await client.auth.signUp({
    email: payload.email.trim().toLowerCase(),
    password: payload.password,
    options: {
      emailRedirectTo: getAuthRedirectUrl(),
      data: {
        role: 'merchant',
        full_name: payload.fullName.trim(),
        phone: payload.phone.trim(),
        wilaya: payload.wilaya,
        commune: payload.commune,
        preferred_language: payload.preferredLanguage,
        store_name_ar: payload.storeNameAr.trim(),
        store_name_en: payload.storeNameEn.trim() || payload.storeNameAr.trim(),
        store_category: payload.categoryId,
        store_description: payload.description.trim(),
        store_address: payload.address.trim() || payload.commune,
        ...getSignupConsentMetadata(payload.ageConfirmed, payload.termsAccepted),
      },
    },
  });
  if (error) throw new Error(error.message);
  return data;
};

export const sbSignUpCourier = async (payload: {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  wilaya: string;
  commune: string;
  ageConfirmed: boolean;
  termsAccepted: boolean;
  vehicleType: VehicleType;
  preferredLanguage: 'ar' | 'en';
}) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const { data, error } = await client.auth.signUp({
    email: payload.email.trim().toLowerCase(),
    password: payload.password,
    options: {
      emailRedirectTo: getAuthRedirectUrl(),
      data: {
        role: 'courier',
        full_name: payload.fullName.trim(),
        phone: payload.phone.trim(),
        wilaya: payload.wilaya,
        commune: payload.commune,
        vehicle_type: payload.vehicleType,
        preferred_language: payload.preferredLanguage,
        ...getSignupConsentMetadata(payload.ageConfirmed, payload.termsAccepted),
      },
    },
  });
  if (error) throw new Error(error.message);
  return data;
};

export const sbResendSignupConfirmation = async (email: string) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const { data, error } = await client.auth.resend({
    type: 'signup',
    email: email.trim().toLowerCase(),
    options: { emailRedirectTo: getAuthRedirectUrl() },
  });
  if (error) throw new Error(error.message);
  return data;
};

export const sbSignOut = async () => {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut();
};

export const sbRequestPasswordReset = async (email: string) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const trimmed = email.trim().toLowerCase();
  if (!trimmed || !trimmed.includes('@')) {
    throw new Error('Please provide a valid email address.');
  }
  const redirectTo = getAuthRedirectUrl();
  const { error } = await client.auth.resetPasswordForEmail(
    trimmed,
    redirectTo ? { redirectTo } : undefined
  );
  if (error) throw new Error(error.message);
};

export const sbUpdatePassword = async (newPassword: string) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client.auth.updateUser({ password: newPassword });
  if (error) throw new Error(error.message);
};

export const sbPlaceOrder = async (payload: {
  customerName: string;
  customerPhone: string;
  wilaya: string;
  commune: string;
  deliveryAddress: string;
  deliveryLatitude?: number;
  deliveryLongitude?: number;
  notes?: string;
  cartItems: Array<{ item: CartItem; type: ListingType }>;
}) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const itemsPayload = payload.cartItems.map(({ item, type }) => ({
    item_type: type,
    item_id: item.listingId,
    quantity: item.quantity,
  }));

  const hasCoords =
    typeof payload.deliveryLatitude === 'number' &&
    typeof payload.deliveryLongitude === 'number';

  const baseParams: Record<string, unknown> = {
    p_customer_name: payload.customerName,
    p_customer_phone: payload.customerPhone,
    p_wilaya: payload.wilaya,
    p_commune: payload.commune,
    p_delivery_address: payload.deliveryAddress,
    p_notes: payload.notes ?? '',
    p_items: itemsPayload,
  };

  if (hasCoords) {
    baseParams.p_delivery_latitude = payload.deliveryLatitude;
    baseParams.p_delivery_longitude = payload.deliveryLongitude;
  }

  const { data, error } = await client.rpc('place_hanouti_order', baseParams);

  if (error) {
    // Graceful fallback if gps_maps_migration.sql hasn't been executed yet
    if (
      hasCoords &&
      error.message.toLowerCase().includes('place_hanouti_order')
    ) {
      const { p_delivery_latitude: _a, p_delivery_longitude: _b, ...legacyParams } = baseParams;
      const retry = await client.rpc('place_hanouti_order', legacyParams);
      if (retry.error) throw new Error(retry.error.message);
      return retry.data as { id: string };
    }
    throw new Error(error.message);
  }
  return data as { id: string };
};

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024;
const PRODUCT_IMAGE_BUCKET = 'hanouti-products';
const CHAT_ATTACHMENT_BUCKET = 'hanouti-chat-attachments';
const REVIEW_IMAGE_BUCKET = 'hanouti-reviews';

const sanitizeImageExtension = (file: File): string => {
  const mime = file.type.toLowerCase();
  if (mime === 'image/png') return 'png';
  if (mime === 'image/webp') return 'webp';
  if (mime === 'image/gif') return 'gif';
  return 'jpg';
};

export const sbUploadProductImage = async (userId: string, file: File): Promise<string> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  if (!ALLOWED_IMAGE_MIME_TYPES.has(file.type.toLowerCase())) {
    throw new Error('Unsupported image type. Use JPG, PNG, WEBP, or GIF.');
  }

  if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
    throw new Error('Image file size must be 5 MB or smaller.');
  }

  const ext = sanitizeImageExtension(file);
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  const objectPath = `${userId}/${Date.now()}-${randomSuffix}.${ext}`;

  const { error: uploadError } = await client.storage
    .from(PRODUCT_IMAGE_BUCKET)
    .upload(objectPath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const { data } = client.storage.from(PRODUCT_IMAGE_BUCKET).getPublicUrl(objectPath);
  if (!data?.publicUrl) {
    throw new Error('Failed to generate public URL for uploaded image.');
  }

  return data.publicUrl;
};

export const sbSignChatAttachments = async (
  paths: string[]
): Promise<Map<string, string>> => {
  const result = new Map<string, string>();
  const client = getSupabaseClient();
  if (!client) return result;

  const uniquePaths = Array.from(new Set(paths.filter((p) => Boolean(p && p.trim()))));
  if (uniquePaths.length === 0) return result;

  const { data, error } = await client.storage
    .from(CHAT_ATTACHMENT_BUCKET)
    .createSignedUrls(uniquePaths, 3600);

  if (error || !Array.isArray(data)) {
    return result;
  }

  for (const item of data) {
    if (item.path && item.signedUrl) {
      result.set(item.path, item.signedUrl);
    }
  }
  return result;
};

export const sbFetchSuppliers = async (): Promise<Supplier[]> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { data, error } = await client
    .from('suppliers')
    .select('*')
    .order('name', { ascending: true });
  if (error) throw new Error(error.message);
  return ((data ?? []) as Array<{
    id: string;
    name: string;
    phone: string;
    address: string;
    outstanding_amount: number;
    notes: string | null;
    is_active: boolean;
    created_at: string;
    updated_at: string;
  }>).map((s) => ({
    id: s.id,
    name: s.name,
    phone: s.phone,
    address: s.address,
    outstandingAmount: s.outstanding_amount,
    notes: s.notes,
    isActive: s.is_active,
    createdAt: s.created_at,
    updatedAt: s.updated_at,
  }));
};

export const sbAddExpense = async (input: ExpenseFormInput, userId: string): Promise<Expense> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  if (!ALLOWED_EXPENSE_CATEGORIES.has(input.category)) {
    throw new Error('Category expense غير صحيح');
  }

  const { data, error } = (await client
    .from('expenses')
    .insert({
      name: input.name.trim(),
      amount: input.amount,
      description: input.description?.trim() ?? null,
      category: input.category,
      date: new Date().toISOString().split('T')[0],
      created_by: userId,
    })
    .select('*')
    .single()) as { data: Expense; error: any };

  if (error) throw new Error(error.message);
  return {
    id: data.id,
    name: data.name,
    amount: data.amount,
    description: data.description,
    category: data.category,
    date: data.date,
    created_at: data.created_at,
    created_by: data.created_by,
  };
};

export const sbGetExpenses = async (params: {
  category?: Expense['category'];
  startDate?: string;
  endDate?: string;
}): Promise<Expense[]> => {
  const client = getSupabaseClient();
  if (!client) return [];

  let query = client.from('expenses').select('*').order('date', { ascending: false });

  if (params.category) {
    query = query.eq('category', params.category);
  }
  if (params.startDate) {
    query = query.gte('date', params.startDate);
  }
  if (params.endDate) {
    query = query.lte('date', params.endDate);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []) as Expense[];
};

export const sbUpdateExpense = async (expenseId: string, input: ExpenseFormInput): Promise<Expense> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  if (!ALLOWED_EXPENSE_CATEGORIES.has(input.category)) {
    throw new Error('Category expense غير صحيح');
  }

  const { data, error } = (await client
    .from('expenses')
    .update({
      name: input.name.trim(),
      amount: input.amount,
      description: input.description?.trim() ?? null,
      category: input.category,
    })
    .eq('id', expenseId)
    .select('*')
    .single()) as { data: Expense; error: any };

  if (error) throw new Error(error.message);
  return {
    id: data.id,
    name: data.name,
    amount: data.amount,
    description: data.description,
    category: data.category,
    date: data.date,
    created_at: data.created_at,
    created_by: data.created_by,
  };
};

export const sbDeleteExpense = async (expenseId: string): Promise<void> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client.from('expenses').delete().eq('id', expenseId);
  if (error) throw new Error(error.message);
};

const calculateGrossProfit = (sales: number, cogs: number): number => {
  return sales - cogs;
};

const calculateNetProfit = (grossProfit: number, expenses: number): number => {
  return grossProfit - expenses;
};

const getDateRange = (range: 'today' | 'this-month' | 'this-week' | 'custom' | null, startDate?: string, endDate?: string) => {
  const now = new Date();
  const today = now.toISOString().split('T')[0];

  switch (range) {
    case 'today':
      return { start: today, end: today };
    case 'this-month':
      const firstOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().split('T')[0];
      return { start: firstOfMonth, end: today };
    case 'this-week':
      const day = now.getDay() || 7;
      const monday = new Date(now);
      monday.setDate(now.getDate() - day + 1);
      const mondayStr = monday.toISOString().split('T')[0];
      return { start: mondayStr, end: today };
    case 'custom':
      return { start: startDate ?? '', end: endDate ?? '' };
    default:
      return { start: '', end: '' };
  }
};

export const sbGetDailySalesReport = async (range: 'today' | 'this-month' | 'this-week' | 'custom' = 'today', startDate?: string, endDate?: string): Promise<SalesReport> => {
  const client = getSupabaseClient();
  if (!client) {
    const today = new Date().toISOString().split('T')[0];
    return {
      date: today,
      totalSales: 0,
      totalExpenses: 0,
      netProfit: 0,
      grossProfit: 0,
      transactionCount: 0,
    };
  }

  const { start, end } = getDateRange(range, startDate, endDate);

  // Get sales from orders
  const { data: orders, error: ordersError } = await client
    .from('orders')
    .select('*, order_items(*)')
    .gte('created_at', start)
    .lte('created_at', end);

  if (ordersError) throw new Error(ordersError.message);

  // Calculate total sales from orders
  let totalSales = 0;
  let transactionCount = 0;

  if (orders && orders.length > 0) {
    for (const order of orders) {
      const orderTotal = (order.order_items as Array<{ unit_price_dzd: number; quantity: number }> | null)?.reduce(
        (sum: number, item: { unit_price_dzd: number; quantity: number }) =>
          sum + item.unit_price_dzd * item.quantity,
        0
      ) ?? 0;
      totalSales += orderTotal;
      transactionCount++;
    }
  }

  // Get expenses
  const { data: expenses, error: expensesError } = await client
    .from('expenses')
    .select('*')
    .gte('date', start)
    .lte('date', end);

  if (expensesError) throw new Error(expensesError.message);

  let totalExpenses = 0;
  if (expenses && expenses.length > 0) {
    for (const expense of expenses) {
      totalExpenses += expense.amount;
    }
  }

  const grossProfit = calculateGrossProfit(totalSales, 0);
  const netProfit = calculateNetProfit(grossProfit, totalExpenses);

  return {
    date: start,
    totalSales,
    totalExpenses,
    netProfit,
    grossProfit,
    transactionCount,
  };
};

export const sbGetMonthlySalesReport = async (year: number, month: number): Promise<MonthlySalesReport> => {
  const client = getSupabaseClient();
  if (!client) {
    return {
      month: month.toString(),
      year,
      totalSales: 0,
      totalExpenses: 0,
      netProfit: 0,
      grossProfit: 0,
      transactionCount: 0,
      dailyBreakdown: [],
    };
  }

  const firstOfMonth = new Date(year, month - 1, 1).toISOString().split('T')[0];
  const lastOfMonth = new Date(year, month, 0).toISOString().split('T')[0];

  // Get sales for the month
  const { data: orders, error: ordersError } = await client
    .from('orders')
    .select('*, order_items(*)')
    .gte('created_at', firstOfMonth)
    .lte('created_at', lastOfMonth);

  if (ordersError) throw new Error(ordersError.message);

  let totalSales = 0;
  let totalExpenses = 0;
  let transactionCount = 0;
  const dailyBreakdown: DailySalesRecord[] = [];

  // Get all dates in the month
  const daysInMonth = new Date(year, month, 0).getDate();

  // Initialize daily breakdown
  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, month - 1, day).toISOString().split('T')[0];
    dailyBreakdown.push({
      date,
      totalSales: 0,
      totalExpenses: 0,
      netProfit: 0,
      grossProfit: 0,
      transactionCount: 0,
    });
  }

  // Calculate sales from orders
  if (orders && orders.length > 0) {
    for (const order of orders) {
      const orderDate = order.created_at?.split('T')[0] || '';
      const orderTotal = (order.order_items as Array<{ unit_price_dzd: number; quantity: number }> | null)?.reduce(
        (sum: number, item: { unit_price_dzd: number; quantity: number }) =>
          sum + item.unit_price_dzd * item.quantity,
        0
      ) ?? 0;
      totalSales += orderTotal;
      transactionCount++;

      // Update daily breakdown
      if (orderDate) {
        const dayEntry = dailyBreakdown.find(d => d.date === orderDate);
        if (dayEntry) {
          dayEntry.totalSales += orderTotal;
          dayEntry.transactionCount++;
        }
      }
    }
  }

  // Get expenses for the month
  const { data: expenses, error: expensesError } = await client
    .from('expenses')
    .select('*')
    .gte('created_at', firstOfMonth)
    .lte('created_at', lastOfMonth);

  if (expensesError) throw new Error(expensesError.message);

  if (expenses && expenses.length > 0) {
    for (const expense of expenses) {
      const expenseDate = expense.created_at?.split('T')[0] || firstOfMonth;
      totalExpenses += expense.amount;

      // Update daily breakdown
      const dayIndex = dailyBreakdown.findIndex(d => d.date === expenseDate);
      if (dayIndex !== -1) {
        dailyBreakdown[dayIndex].totalExpenses += expense.amount;
      }
    }
  }

  const grossProfit = calculateGrossProfit(totalSales, 0);
  const netProfit = calculateNetProfit(grossProfit, totalExpenses);

  return {
    month: month.toString(),
    year,
    totalSales,
    totalExpenses,
    netProfit,
    grossProfit,
    transactionCount,
    dailyBreakdown,
  };
};

export const sbGetProductStatistics = async (startDate?: string, endDate?: string): Promise<ProductStats[]> => {
  const client = getSupabaseClient();
  if (!client) return [];

  let invoiceQuery = client
    .from('purchase_invoices')
    .select('id');

  if (startDate) {
    invoiceQuery = invoiceQuery.gte('invoice_date', startDate);
  }
  if (endDate) {
    invoiceQuery = invoiceQuery.lte('invoice_date', endDate);
  }

  const { data: invoices, error: invoiceError } = await invoiceQuery;
  if (invoiceError) throw new Error(invoiceError.message);
  if (!invoices || invoices.length === 0) return [];

  const invoiceIds = invoices.map((invoice) => invoice.id);
  const { data, error } = await client
    .from('purchase_invoice_items')
    .select('product_id, unit_price_dzd, quantity')
    .in('purchase_invoice_id', invoiceIds);
  if (error) throw new Error(error.message);

  // Aggregate product statistics
  const productMap = new Map<string, ProductStats>();

  if (data && data.length > 0) {
    for (const item of data) {
      const productId = item.product_id;
      const price = parseFloat(item.unit_price_dzd?.toString() ?? '0');
      const quantity = parseInt(item.quantity?.toString() ?? '0');

      if (!productMap.has(productId)) {
        // Get product title from products table
        const { data: productData, error: productError } = await client
          .from('products')
          .select('title_ar, title_en')
          .eq('id', productId)
          .maybeSingle();

        if (productError || !productData) continue;

        productMap.set(productId, {
          productId,
          productTitleAr: productData.title_ar,
          productTitleEn: productData.title_en,
          totalQuantitySold: 0,
          totalSalesCount: 0,
          totalRevenue: 0,
        });
      }

      const stats = productMap.get(productId)!;
      stats.totalQuantitySold += quantity;
      stats.totalSalesCount += 1;
      stats.totalRevenue += price * quantity;
    }
  }

  return Array.from(productMap.values());
};

export const sbGetExpenseSummary = async (startDate?: string, endDate?: string): Promise<ExpenseSummary> => {
  const client = getSupabaseClient();
  if (!client) {
    return {
      totalExpenses: 0,
      expensesByCategory: { store: 0, delivery: 0, equipment: 0, other: 0 },
      netProfit: 0,
      grossProfit: 0,
      totalSales: 0,
      cogs: 0,
    };
  }

  let query = client.from('expenses').select('*');

  if (startDate) {
    query = query.gte('date', startDate);
  }
  if (endDate) {
    query = query.lte('date', endDate);
  }

  const { data: expenses, error } = await query;
  if (error) throw new Error(error.message);

  // Calculate expenses by category
  const expensesByCategory: Record<Expense['category'], number> = { store: 0, delivery: 0, equipment: 0, other: 0 };
  let totalExpenses = 0;

  if (expenses && expenses.length > 0) {
    for (const expense of expenses) {
      const category = expense.category as Expense['category'];
      if (ALLOWED_EXPENSE_CATEGORIES.has(category)) {
        expensesByCategory[category] += expense.amount;
        totalExpenses += expense.amount;
      }
    }
  }

  // Get sales report for the same period to calculate profit
  const salesReport = await sbGetDailySalesReport('custom', startDate, endDate);

  const grossProfit = salesReport.grossProfit;
  const netProfit = calculateNetProfit(grossProfit, totalExpenses);

  return {
    totalExpenses,
    expensesByCategory,
    netProfit,
    grossProfit,
    totalSales: salesReport.totalSales,
    cogs: totalExpenses,
  };
};

// PDF Export helper (client-side)
export const exportReportToPDF = (reportData: any, reportType: 'daily' | 'monthly' | 'summary'): boolean => {
  try {
    if (typeof window === 'undefined') return false;
    const printWindow = window.open('', '_blank', 'noopener,noreferrer');
    if (!printWindow) return false;
    const reportName =
      reportType === 'daily' ? 'التقرير اليومي' :
      reportType === 'monthly' ? 'التقرير الشهري' :
      'ملخص التقرير';
    const escapedReport = escapeHtml(JSON.stringify(reportData ?? {}, null, 2));
    printWindow.document.write(`
      <!doctype html>
      <html lang="ar" dir="rtl">
        <head>
          <meta charset="utf-8" />
          <title>${reportName}</title>
          <style>
            body { font-family: Arial, sans-serif; color: #111c17; padding: 32px; }
            h1 { font-size: 22px; }
            pre { white-space: pre-wrap; border: 1px solid #dfe5e1; border-radius: 8px; padding: 16px; }
          </style>
        </head>
        <body>
          <h1>${reportName}</h1>
          <pre>${escapedReport}</pre>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    return true;
  } catch (error) {
    console.error('Error exporting PDF:', error);
    return false;
  }
};

// Chart data generation
export interface SalesChartData {
  labels: string[];
  datasets: {
    label: string;
    data: number[];
    backgroundColor: string | string[];
    borderColor: string | string[];
  }[];
};

export const generateDailySalesChartData = (dailyBreakdown: DailySalesRecord[]): SalesChartData => {
  const labels = dailyBreakdown.map(d => d.date.split('/').reverse().join('/') || d.date);
  const salesData = dailyBreakdown.map(d => d.totalSales);
  const profitData = dailyBreakdown.map(d => d.grossProfit);

  return {
    labels,
    datasets: [
      {
        label: 'المبيعات (DZD)',
        data: salesData,
        backgroundColor: 'rgba(45, 155, 113, 0.5)',
        borderColor: 'rgba(45, 155, 113, 1)',
      },
      {
        label: 'الأرباح (DZD)',
        data: profitData,
        backgroundColor: 'rgba(200, 83, 60, 0.5)',
        borderColor: 'rgba(200, 83, 60, 1)',
      },
    ],
  };
};

export const generateMonthlyProfitChartData = (monthlyReport: MonthlySalesReport): SalesChartData => {
  const labels = ['الأسبوع 1', 'الأسبوع 2', 'الأسبوع 3', 'الأسبوع 4'];
  const profitData = [
    monthlyReport.dailyBreakdown.slice(0, 7).reduce((sum, d) => sum + d.grossProfit, 0),
    monthlyReport.dailyBreakdown.slice(7, 14).reduce((sum, d) => sum + d.grossProfit, 0),
    monthlyReport.dailyBreakdown.slice(14, 21).reduce((sum, d) => sum + d.grossProfit, 0),
    monthlyReport.dailyBreakdown.slice(21).reduce((sum, d) => sum + d.grossProfit, 0),
  ];

  return {
    labels,
    datasets: [
      {
        label: 'الأرباح الشهرية (DZD)',
        data: profitData,
        backgroundColor: 'rgba(45, 155, 113, 0.5)',
        borderColor: 'rgba(45, 155, 113, 1)',
      },
    ],
  };
};

export const generateExpenseDistributionChartData = (expensesByCategory: Record<Expense['category'], number>): SalesChartData => {
  const labels = ['مخزن', 'التوصيل', 'معدات', 'أخرى'];
  const data = [
    expensesByCategory.store || 0,
    expensesByCategory.delivery || 0,
    expensesByCategory.equipment || 0,
    expensesByCategory.other || 0,
  ];

  const colors = [
    'rgba(45, 155, 113, 0.5)',
    'rgba(230, 126, 34, 0.5)',
    'rgba(155, 89, 182, 0.5)',
    'rgba(120, 120, 120, 0.5)',
  ];
  const borderColors = [
    'rgba(45, 155, 113, 1)',
    'rgba(230, 126, 34, 1)',
    'rgba(155, 89, 182, 1)',
    'rgba(120, 120, 120, 1)',
  ];

  return {
    labels,
    datasets: [
      {
        label: 'توزيع المصاريف',
        data,
        backgroundColor: colors,
        borderColor: borderColors,
      },
    ],
  };
};
export const sbSignChatAttachment = async (path: string): Promise<string | undefined> => {
  const client = getSupabaseClient();
  if (!client || !path.trim()) return undefined;
  const { data, error } = await client.storage
    .from(CHAT_ATTACHMENT_BUCKET)
    .createSignedUrl(path, 3600);
  if (error || !data?.signedUrl) return undefined;
  return data.signedUrl;
};

export const sbUploadChatImage = async (
  threadId: string,
  userId: string,
  file: File
): Promise<{ path: string; mime: string; size: number; signedUrl?: string }> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const mime = file.type.toLowerCase();
  if (!ALLOWED_IMAGE_MIME_TYPES.has(mime)) {
    throw new Error('Unsupported image type. Use JPG, PNG, WEBP, or GIF.');
  }

  if (file.size > MAX_PRODUCT_IMAGE_BYTES) {
    throw new Error('Image file size must be 5 MB or smaller.');
  }

  const ext = sanitizeImageExtension(file);
  const randomSuffix = Math.random().toString(36).slice(2, 8);
  const objectPath = `${threadId}/${userId}/${Date.now()}-${randomSuffix}.${ext}`;

  const { error: uploadError } = await client.storage
    .from(CHAT_ATTACHMENT_BUCKET)
    .upload(objectPath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: mime,
    });

  if (uploadError) {
    throw new Error(uploadError.message);
  }

  const signedUrl = await sbSignChatAttachment(objectPath);
  return {
    path: objectPath,
    mime,
    size: file.size,
    signedUrl,
  };
};

export const sbUpsertSupplier = async (input: {
  name: string;
  phone: string;
  address: string;
  outstandingAmount?: number;
  notes?: string | null;
  isActive?: boolean;
}): Promise<Supplier> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { data, error } = await client
    .from('suppliers')
    .upsert({
      name: input.name.trim(),
      phone: input.phone.trim(),
      address: input.address.trim(),
      outstanding_amount: input.outstandingAmount ?? 0,
      notes: input.notes ?? null,
      is_active: input.isActive ?? true,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return {
    id: data.id,
    name: data.name,
    phone: data.phone,
    address: data.address,
    outstandingAmount: data.outstanding_amount,
    notes: data.notes,
    isActive: data.is_active,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
};

export interface Expense {
  id: string;
  name: string;
  amount: number;
  description?: string | null;
  category: 'store' | 'delivery' | 'equipment' | 'other';
  date: string;
  created_at: string;
  created_by?: string | null;
}

export interface ExpenseFormInput {
  name: string;
  amount: number;
  description?: string;
  category: Expense['category'];
}

export interface ExpenseSummary {
  totalExpenses: number;
  expensesByCategory: Record<Expense['category'], number>;
  netProfit: number;
  grossProfit: number;
  totalSales: number;
  cogs: number;
}

export interface SalesReport {
  date: string;
  totalSales: number;
  totalExpenses: number;
  netProfit: number;
  grossProfit: number;
  transactionCount: number;
}

export interface MonthlySalesReport {
  month: string;
  year: number;
  totalSales: number;
  totalExpenses: number;
  netProfit: number;
  grossProfit: number;
  transactionCount: number;
  dailyBreakdown: DailySalesRecord[];
}

export interface DailySalesRecord {
  date: string;
  totalSales: number;
  totalExpenses: number;
  netProfit: number;
  grossProfit: number;
  transactionCount: number;
}

export interface ProductStats {
  productId: string;
  productTitleAr: string;
  productTitleEn: string;
  totalQuantitySold: number;
  totalSalesCount: number;
  totalRevenue: number;
}

export const ALLOWED_EXPENSE_CATEGORIES = new Set(['store', 'delivery', 'equipment', 'other']);

const formatDzd = (amount: number): string => {
  return amount.toLocaleString('ar-DZ', { style: 'currency', currency: 'DZD' });
};

export const sbDeleteSupplier = async (supplierId: string): Promise<void> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client
    .from('suppliers')
    .delete()
    .eq('id', supplierId);
  if (error) throw new Error(error.message);
};

export const sbFetchPurchaseInvoices = async (): Promise<PurchaseInvoice[]> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { data, error } = await client
    .from('purchase_invoices')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw new Error(error.message);
  return ((data ?? []) as Array<{
    id: string;
    supplier_id: string;
    store_id: string;
    invoice_number: string;
    invoice_date: string;
    subtotal_dzd: number;
    tax_dzd: number;
    total_dzd: number;
    paid_dzd: number;
    remaining_dzd: number;
    status: PurchaseInvoiceStatus;
    notes: string | null;
    created_by: string | null;
    created_at: string;
    updated_at: string;
  }>).map((inv) => ({
    id: inv.id,
    supplierId: inv.supplier_id,
    storeId: inv.store_id,
    invoiceNumber: inv.invoice_number,
    invoiceDate: inv.invoice_date,
    subtotalDzd: inv.subtotal_dzd,
    taxDzd: inv.tax_dzd,
    totalDzd: inv.total_dzd,
    paidDzd: inv.paid_dzd,
    remainingDzd: inv.remaining_dzd,
    status: inv.status,
    notes: inv.notes,
    createdBy: inv.created_by,
    createdAt: inv.created_at,
    updatedAt: inv.updated_at,
  }));
};

export const sbConfirmPurchaseInvoice = async (invoiceId: string): Promise<void> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client
    .from('purchase_invoices')
    .update({ status: 'confirmed' as PurchaseInvoiceStatus })
    .eq('id', invoiceId);
  if (error) throw new Error(error.message);
};

export const sbRecordPaymentOnInvoice = async (invoiceId: string, amountPaid: number): Promise<void> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { data: inv, error: fetchError } = await client
    .from('purchase_invoices')
    .select('paid_dzd, remaining_dzd')
    .eq('id', invoiceId)
    .single();
  if (fetchError) throw new Error(fetchError.message);
  const newPaid = inv.paid_dzd + amountPaid;
  const newRemaining = inv.remaining_dzd - amountPaid;
  const { error } = await client
    .from('purchase_invoices')
    .update({
      paid_dzd: newPaid,
      remaining_dzd: newRemaining,
      status: newRemaining <= 0 ? 'paid' : 'partial',
    })
    .eq('id', invoiceId);
  if (error) throw new Error(error.message);
};

export const sbFetchStockMovements = async (productId?: string): Promise<StockMovement[]> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  let query = client.from('stock_movements').select('*').order('recorded_at', { ascending: false });
  if (productId) {
    query = query.eq('product_id', productId);
  }
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return ((data ?? []) as Array<{
    id: string;
    product_id: string;
    store_id: string;
    movement_type: StockMovementType;
    quantity_delta: number;
    previous_stock: number;
    new_stock: number;
    reference_type: StockReferenceType | null;
    reference_id: string | null;
    reason: string | null;
    recorded_by: string | null;
    recorded_at: string;
  }>).map((m) => ({
    id: m.id,
    productId: m.product_id,
    storeId: m.store_id,
    movementType: m.movement_type as StockMovementType,
    quantityDelta: m.quantity_delta,
    previousStock: m.previous_stock,
    newStock: m.new_stock,
    referenceType: m.reference_type,
    referenceId: m.reference_id,
    reason: m.reason,
    recordedBy: m.recorded_by,
    recordedAt: m.recorded_at,
  }));
};

export const sbRecordStockMovement = async (input: {
  productId: string;
  storeId: string;
  movementType: StockMovementType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  referenceType?: StockReferenceType | null;
  referenceId?: string | null;
  reason?: string | null;
}): Promise<StockMovement> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { data, error } = await client
    .from('stock_movements')
    .insert({
      product_id: input.productId,
      store_id: input.storeId,
      movement_type: input.movementType,
      quantity_delta: input.quantityDelta,
      previous_stock: input.previousStock,
      new_stock: input.newStock,
      reference_type: input.referenceType ?? null,
      reference_id: input.referenceId ?? null,
      reason: input.reason ?? null,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return {
    id: data.id,
    productId: data.product_id,
    storeId: data.store_id,
    movementType: data.movement_type as StockMovementType,
    quantityDelta: data.quantity_delta,
    previousStock: data.previous_stock,
    newStock: data.new_stock,
    referenceType: data.reference_type,
    referenceId: data.reference_id,
    reason: data.reason,
    recordedBy: data.recorded_by,
    recordedAt: data.recorded_at,
  };
};

export const sbFetchStockCounts = async (storeId?: string): Promise<StockCount[]> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  let query = client.from('stock_counts').select('*').order('count_date', { ascending: false });
  if (storeId) query = query.eq('store_id', storeId);
  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return ((data ?? []) as Array<{
    id: string;
    store_id: string;
    count_date: string;
    status: StockCountStatus;
    notes: string | null;
    counted_by: string | null;
    created_at: string;
    updated_at: string;
  }>).map((c) => ({
    id: c.id,
    storeId: c.store_id,
    countDate: c.count_date,
    status: c.status as StockCountStatus,
    notes: c.notes,
    countedBy: c.counted_by,
    createdAt: c.created_at,
    updatedAt: c.updated_at,
  }));
};

export const sbCreateStockCount = async (input: {
  storeId: string;
  notes?: string | null;
  items: Array<{
    productId: string;
    expectedQty: number;
    countedQty: number;
    varianceReason?: string | null;
  }>;
}): Promise<StockCount> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const countId = `CNT-${Date.now()}`;
  const { error: countError } = await client.from('stock_counts').insert({
    id: countId,
    store_id: input.storeId,
    status: 'open',
    notes: input.notes ?? null,
    counted_by: input.storeId,
  });
  if (countError) throw new Error(countError.message);

  for (const item of input.items) {
    const diff = item.countedQty - item.expectedQty;
    const { error: itemError } = await client.from('stock_count_items').insert({
      stock_count_id: countId,
      product_id: item.productId,
      expected_qty: item.expectedQty,
      counted_qty: item.countedQty,
      difference_qty: diff,
      variance_reason: item.varianceReason ?? null,
      adjusted: false,
    });
    if (itemError) throw new Error(itemError.message);
  }

  const { data, error } = await client
    .from('stock_counts')
    .select('*')
    .eq('id', countId)
    .single();
  if (error) throw new Error(error.message);
  return {
    id: data.id,
    storeId: data.store_id,
    countDate: data.count_date,
    status: data.status as StockCountStatus,
    notes: data.notes,
    countedBy: data.counted_by,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
};

export const sbCompleteStockCount = async (countId: string): Promise<void> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client
    .from('stock_counts')
    .update({ status: 'completed' as StockCountStatus })
    .eq('id', countId);
  if (error) throw new Error(error.message);
};

export const sbFetchStockCountItems = async (countId: string): Promise<StockCountItem[]> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { data, error } = await client
    .from('stock_count_items')
    .select('*')
    .eq('stock_count_id', countId);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Array<{
    id: string;
    stock_count_id: string;
    product_id: string;
    expected_qty: number;
    counted_qty: number;
    difference_qty: number;
    variance_reason: string | null;
    adjusted: boolean;
    adjusted_by: string | null;
    adjusted_at: string | null;
    created_at: string;
  }>).map((c) => ({
    id: c.id,
    stockCountId: c.stock_count_id,
    productId: c.product_id,
    expectedQty: c.expected_qty,
    countedQty: c.counted_qty,
    differenceQty: c.difference_qty,
    varianceReason: c.variance_reason,
    adjusted: c.adjusted,
    adjustedBy: c.adjusted_by,
    adjustedAt: c.adjusted_at,
    createdAt: c.created_at,
  }));
};

export const sbFetchProductSuppliers = async (productId: string): Promise<Array<{
  id: string;
  productId: string;
  supplierId: string;
  isPrimary: boolean;
  supplierProductCode?: string | null;
  createdAt: string;
}>> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { data, error } = await client
    .from('product_suppliers')
    .select('*')
    .eq('product_id', productId);
  if (error) throw new Error(error.message);
  return ((data ?? []) as Array<{
    id: string;
    product_id: string;
    supplier_id: string;
    is_primary: boolean;
    supplier_product_code: string | null;
    created_at: string;
  }>).map((row) => ({
    id: row.id,
    productId: row.product_id,
    supplierId: row.supplier_id,
    isPrimary: row.is_primary,
    supplierProductCode: row.supplier_product_code ?? undefined,
    createdAt: row.created_at,
  }));
};

export const sbLinkProductToSupplier = async (payload: {
  productId: string;
  supplierId: string;
  isPrimary?: boolean;
  supplierProductCode?: string | null;
}): Promise<void> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client.from('product_suppliers').upsert({
    product_id: payload.productId,
    supplier_id: payload.supplierId,
    is_primary: payload.isPrimary ?? false,
    supplier_product_code: payload.supplierProductCode ?? null,
  });
  if (error) throw new Error(error.message);
};

export const sbUnlinkProductFromSupplier = async (linkId: string): Promise<void> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client.from('product_suppliers').delete().eq('id', linkId);
  if (error) throw new Error(error.message);
};

export const sbCreatePurchaseInvoice = async (input: {
  supplierId: string;
  storeId: string;
  invoiceNumber: string;
  invoiceDate: string;
  subtotalDzd: number;
  taxDzd?: number;
  paidDzd?: number;
  notes?: string | null;
  items: Array<{
    productId: string;
    quantity: number;
    unitPriceDzd: number;
    receivedQty?: number;
  }>;
}): Promise<PurchaseInvoice> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const tax = input.taxDzd ?? 0;
  const paid = input.paidDzd ?? 0;
  const total = input.subtotalDzd + tax;
  const remaining = total - paid;

  const invId = `INV-${Date.now()}`;
  const { error: invError } = await client.from('purchase_invoices').insert({
    id: invId,
    supplier_id: input.supplierId,
    store_id: input.storeId,
    invoice_number: input.invoiceNumber,
    invoice_date: input.invoiceDate,
    subtotal_dzd: input.subtotalDzd,
    tax_dzd: tax,
    total_dzd: total,
    paid_dzd: paid,
    remaining_dzd: remaining,
    status: remaining === 0 ? 'paid' : paid > 0 ? 'partial' : 'draft',
    notes: input.notes ?? null,
    created_by: input.supplierId,
  });
  if (invError) throw new Error(invError.message);

  for (const item of input.items) {
    const lineTotal = item.quantity * item.unitPriceDzd;
    const { error: itemError } = await client.from('purchase_invoice_items').insert({
      purchase_invoice_id: invId,
      product_id: item.productId,
      quantity: item.quantity,
      unit_price_dzd: item.unitPriceDzd,
      line_total_dzd: lineTotal,
      received_qty: item.receivedQty ?? item.quantity,
    });
    if (itemError) throw new Error(itemError.message);
  }

  const { data, error } = await client
    .from('purchase_invoices')
    .select('*')
    .eq('id', invId)
    .single();
  if (error) throw new Error(error.message);
  return {
    id: data.id,
    supplierId: data.supplier_id,
    storeId: data.store_id,
    invoiceNumber: data.invoice_number,
    invoiceDate: data.invoice_date,
    subtotalDzd: data.subtotal_dzd,
    taxDzd: data.tax_dzd,
    totalDzd: data.total_dzd,
    paidDzd: data.paid_dzd,
    remainingDzd: data.remaining_dzd,
    status: data.status as PurchaseInvoiceStatus,
    notes: data.notes,
    createdBy: data.created_by,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
};

export const sbCreateListing = async (
  store: Store,
  input: {
    type: ListingType;
    titleAr: string;
    titleEn: string;
    descriptionAr: string;
    descriptionEn: string;
    categoryId: string;
    priceDzd: number;
    originalPriceDzd?: number;
    stock: number;
    isSpecialOffer: boolean;
    offerStartsAt?: string | null;
    offerEndsAt?: string | null;
    imageUrl?: string;
    isActive?: boolean;
    serviceMode?: ServiceMode;
    durationLabel?: string;
  }
) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const illustrationMap: Record<string, IllustrationKey> = {
    produce: 'honey',
    services: 'solar',
    'home-maintenance': 'solar',
    'delivery-transport': 'courier',
    fashion: 'tailoring',
    crafts: 'textile',
    tech: 'courier',
    beauty: 'honey',
  };

  const rawImg = input.imageUrl?.trim();
  const normalizedImageUrl = rawImg
    ? sanitizeImageUrl(rawImg, { allowRelativeAsset: true }) ?? null
    : null;
  if (rawImg && !normalizedImageUrl) {
    throw new Error('Unsafe or invalid image URL. Please upload an image or use an HTTPS URL.');
  }
  const activeFlag = input.isActive ?? true;

  if (input.type === 'product') {
    const { error } = await client.from('products').insert({
      store_id: store.id,
      title_ar: input.titleAr.trim(),
      title_en: input.titleEn.trim() || input.titleAr.trim(),
      description_ar: input.descriptionAr.trim(),
      description_en: input.descriptionEn.trim() || input.descriptionAr.trim(),
      category_id: input.categoryId,
      price_dzd: input.priceDzd,
      original_price_dzd:
        input.originalPriceDzd && input.originalPriceDzd > input.priceDzd
          ? input.originalPriceDzd
          : null,
      stock: input.stock,
      image_url: normalizedImageUrl,
      illustration_key: illustrationMap[input.categoryId] ?? 'textile',
      wilaya: store.wilaya,
      commune: store.commune,
      is_special_offer: input.isSpecialOffer,
      offer_starts_at: input.isSpecialOffer ? input.offerStartsAt ?? null : null,
      offer_ends_at: input.isSpecialOffer ? input.offerEndsAt ?? null : null,
      is_active: activeFlag,
    });
    if (error) throw new Error(error.message);
  } else {
    const baseServicePayload = {
      store_id: store.id,
      title_ar: input.titleAr.trim(),
      title_en: input.titleEn.trim() || input.titleAr.trim(),
      description_ar: input.descriptionAr.trim(),
      description_en: input.descriptionEn.trim() || input.descriptionAr.trim(),
      category_id: input.categoryId,
      price_dzd: input.priceDzd,
      original_price_dzd:
        input.originalPriceDzd && input.originalPriceDzd > input.priceDzd
          ? input.originalPriceDzd
          : null,
      available_slots: input.stock,
      image_url: normalizedImageUrl,
      illustration_key: illustrationMap[input.categoryId] ?? 'solar',
      wilaya: store.wilaya,
      commune: store.commune,
      is_special_offer: input.isSpecialOffer,
      offer_starts_at: input.isSpecialOffer ? input.offerStartsAt ?? null : null,
      offer_ends_at: input.isSpecialOffer ? input.offerEndsAt ?? null : null,
      is_active: activeFlag,
    };

    const extendedPayload = {
      ...baseServicePayload,
      service_mode: input.serviceMode ?? 'on_site',
      duration_label: input.durationLabel?.trim() ?? '',
    };

    const { error } = await client.from('services').insert(extendedPayload);
    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes('service_mode') || msg.includes('duration_label')) {
        const retry = await client.from('services').insert(baseServicePayload);
        if (retry.error) throw new Error(retry.error.message);
        return;
      }
      throw new Error(error.message);
    }
  }
};

export const sbUpdateListing = async (
  listingId: string,
  currentType: ListingType,
  store: Store,
  input: {
    titleAr: string;
    titleEn: string;
    descriptionAr: string;
    descriptionEn: string;
    categoryId: string;
    priceDzd: number;
    originalPriceDzd?: number;
    stock: number;
    isSpecialOffer: boolean;
    offerStartsAt?: string | null;
    offerEndsAt?: string | null;
    imageUrl?: string;
    isActive?: boolean;
    serviceMode?: ServiceMode;
    durationLabel?: string;
  }
) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const rawImg = input.imageUrl?.trim();
  const normalizedImageUrl = rawImg
    ? sanitizeImageUrl(rawImg, { allowRelativeAsset: true }) ?? null
    : null;
  if (rawImg && !normalizedImageUrl) {
    throw new Error('Unsafe or invalid image URL. Please upload an image or use an HTTPS URL.');
  }
  const commonFields = {
    title_ar: input.titleAr.trim(),
    title_en: input.titleEn.trim() || input.titleAr.trim(),
    description_ar: input.descriptionAr.trim(),
    description_en: input.descriptionEn.trim() || input.descriptionAr.trim(),
    category_id: input.categoryId,
    price_dzd: input.priceDzd,
    original_price_dzd:
      input.originalPriceDzd && input.originalPriceDzd > input.priceDzd
        ? input.originalPriceDzd
        : null,
    image_url: normalizedImageUrl,
    is_special_offer: input.isSpecialOffer,
    is_active: input.isActive ?? true,
    ...(input.offerStartsAt !== undefined || input.offerEndsAt !== undefined
      ? {
          offer_starts_at: input.isSpecialOffer ? input.offerStartsAt ?? null : null,
          offer_ends_at: input.isSpecialOffer ? input.offerEndsAt ?? null : null,
        }
      : {}),
  };

  if (currentType === 'product') {
    const { error } = await client
      .from('products')
      .update({
        ...commonFields,
        stock: input.stock,
      })
      .eq('id', listingId)
      .eq('store_id', store.id);
    if (error) throw new Error(error.message);
  } else {
    const baseUpdate = {
      ...commonFields,
      available_slots: input.stock,
    };
    const extendedUpdate = {
      ...baseUpdate,
      ...(input.serviceMode ? { service_mode: input.serviceMode } : {}),
      ...(input.durationLabel !== undefined
        ? { duration_label: input.durationLabel.trim() }
        : {}),
    };

    const { error } = await client
      .from('services')
      .update(extendedUpdate)
      .eq('id', listingId)
      .eq('store_id', store.id);
    if (error) {
      const msg = error.message.toLowerCase();
      if (msg.includes('service_mode') || msg.includes('duration_label')) {
        const retry = await client
          .from('services')
          .update(baseUpdate)
          .eq('id', listingId)
          .eq('store_id', store.id);
        if (retry.error) throw new Error(retry.error.message);
        return;
      }
      throw new Error(error.message);
    }
  }
};

export const sbDeleteListing = async (
  listingId: string,
  type: ListingType,
  storeId?: string
) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const table = type === 'product' ? 'products' : 'services';
  let query = client.from(table).delete().eq('id', listingId);
  if (storeId) {
    query = query.eq('store_id', storeId);
  }
  const { error } = await query;
  if (error) throw new Error(error.message);
};

export const sbUpdateStore = async (
  storeId: string,
  ownerId: string,
  payload: {
    nameAr: string;
    nameEn: string;
    descriptionAr: string;
    descriptionEn: string;
    categoryId: string;
    wilaya: string;
    commune: string;
    address: string;
    phone: string;
    isActive: boolean;
    coverImage?: string;
    latitude?: number | null;
    longitude?: number | null;
    supportsDelivery?: boolean;
    supportsPickup?: boolean;
    pickupInstructions?: string;
    pickupLeadTimeMinutes?: number;
    deliveryRadiusKm?: number;
    openingHoursText?: string;
  }
) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const baseFields: Record<string, unknown> = {
    name_ar: payload.nameAr.trim(),
    name_en: payload.nameEn.trim() || payload.nameAr.trim(),
    description_ar: payload.descriptionAr.trim(),
    description_en: payload.descriptionEn.trim() || payload.descriptionAr.trim(),
    category_id: payload.categoryId,
    wilaya: payload.wilaya,
    commune: payload.commune,
    address: payload.address.trim(),
    phone: payload.phone.trim(),
    is_active: payload.isActive,
  };

  if (payload.coverImage !== undefined) {
    const rawCover = payload.coverImage.trim();
    if (rawCover) {
      const safeCover = sanitizeImageUrl(rawCover, { allowRelativeAsset: true });
      if (!safeCover) {
        throw new Error('Unsafe or invalid store cover URL. Please upload an image or use HTTPS.');
      }
      baseFields.cover_image = safeCover;
    } else {
      baseFields.cover_image = null;
    }
  }
  if (payload.latitude !== undefined && payload.longitude !== undefined) {
    baseFields.latitude = payload.latitude;
    baseFields.longitude = payload.longitude;
    baseFields.location_updated_at =
      payload.latitude !== null && payload.longitude !== null
        ? new Date().toISOString()
        : null;
  }
  if (payload.supportsDelivery !== undefined) baseFields.supports_delivery = payload.supportsDelivery;
  if (payload.supportsPickup !== undefined) baseFields.supports_pickup = payload.supportsPickup;
  if (payload.pickupInstructions !== undefined) baseFields.pickup_instructions = payload.pickupInstructions.trim();
  if (payload.pickupLeadTimeMinutes !== undefined) baseFields.pickup_lead_time_minutes = payload.pickupLeadTimeMinutes;
  if (payload.deliveryRadiusKm !== undefined) baseFields.delivery_radius_km = payload.deliveryRadiusKm;
  if (payload.openingHoursText !== undefined) baseFields.opening_hours_text = payload.openingHoursText.trim();

  const { error } = await client
    .from('stores')
    .update(baseFields)
    .eq('id', storeId)
    .eq('owner_id', ownerId);

  if (error) {
    const msg = error.message.toLowerCase();
    if (
      msg.includes('is_active') ||
      msg.includes('latitude') ||
      msg.includes('longitude') ||
      msg.includes('location_updated_at') ||
      msg.includes('supports_delivery') ||
      msg.includes('supports_pickup') ||
      msg.includes('pickup_instructions') ||
      msg.includes('pickup_lead_time_minutes') ||
      msg.includes('delivery_radius_km') ||
      msg.includes('opening_hours_text')
    ) {
      const {
        is_active: _omitActive,
        latitude: _omitLat,
        longitude: _omitLng,
        location_updated_at: _omitLocAt,
        supports_delivery: _omitDelivery,
        supports_pickup: _omitPickup,
        pickup_instructions: _omitPickupInstructions,
        pickup_lead_time_minutes: _omitPickupMinutes,
        delivery_radius_km: _omitDeliveryRadius,
        opening_hours_text: _omitOpeningHours,
        ...legacyFields
      } = baseFields;
      const retryRes = await client
        .from('stores')
        .update(legacyFields)
        .eq('id', storeId)
        .eq('owner_id', ownerId);
      if (retryRes.error) throw new Error(retryRes.error.message);
      return;
    }
    throw new Error(error.message);
  }
};

export const sbSaveCustomerLocation = async (
  userId: string,
  payload: {
    wilaya: string;
    commune: string;
    address: string;
    latitude: number | null;
    longitude: number | null;
  }
) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const hasCoords =
    typeof payload.latitude === 'number' && typeof payload.longitude === 'number';

  const { error } = await client
    .from('customers')
    .upsert(
      {
        id: userId,
        default_wilaya: payload.wilaya,
        default_commune: payload.commune,
        default_address: payload.address.trim(),
        saved_latitude: hasCoords ? payload.latitude : null,
        saved_longitude: hasCoords ? payload.longitude : null,
        location_consent_at: hasCoords ? new Date().toISOString() : null,
      },
      { onConflict: 'id' }
    );

  if (error) throw new Error(error.message);
};

// ===== Customer Management Functions =====

export const sbCreateCustomer = async (payload: {
  fullName: string;
  phone: string;
  email?: string;
  address?: string;
  notes?: string;
}): Promise<Customer> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  // Check for existing customer with same phone number to prevent duplicates
  const { data: existingCustomer } = await client
    .from('customers')
    .select('id, full_name, phone')
    .eq('phone', payload.phone.trim())
    .maybeSingle();

  if (existingCustomer) {
    if (existingCustomer.full_name.trim().toLowerCase() === payload.fullName.trim().toLowerCase()) {
      return {
        id: existingCustomer.id,
        fullName: existingCustomer.full_name,
        phone: existingCustomer.phone,
        email: null,
        address: null,
        notes: null,
        createdAt: new Date().toISOString(),
      };
    }
    throw new Error('Customer with this phone number already exists. Please use a different phone number or update the existing customer.');
  }

  const uuid = crypto.randomUUID();
  const { data, error } = await client
    .from('customers')
    .insert({
      id: uuid,
      default_wilaya: '',
      default_commune: '',
      default_address: payload.address ?? '',
    })
    .select()
    .single();

  if (error) throw new Error(error.message);

  await client
    .from('profiles')
    .upsert({
      id: uuid,
      role: 'customer',
      full_name: payload.fullName.trim(),
      phone: payload.phone.trim(),
      wilaya: payload.address ? '' : '02 - الشلف',
      commune: payload.address ? '' : 'الشلف وسط',
      preferred_language: 'ar',
    }, { onConflict: 'id' });

  return {
    id: data.id,
    fullName: payload.fullName.trim(),
    phone: payload.phone.trim(),
    email: payload.email ?? null,
    address: payload.address ?? null,
    notes: payload.notes ?? null,
    createdAt: data.created_at ?? new Date().toISOString(),
  };
};

export const sbUpdateCustomer = async (payload: {
  customerId: string;
  fullName: string;
  phone: string;
  email?: string;
  address?: string;
  notes?: string;
}): Promise<Customer> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  // Check if phone number is already used by another customer
  const { data: otherCustomer } = await client
    .from('customers')
    .select('id, phone')
    .eq('phone', payload.phone.trim())
    .neq('id', payload.customerId)
    .maybeSingle();

  if (otherCustomer) {
    throw new Error('Another customer already exists with this phone number. Please use a different phone number.');
  }

  const { data, error } = await client
    .from('customers')
    .upsert({
      id: payload.customerId,
      default_wilaya: '',
      default_commune: '',
      default_address: payload.address ?? '',
    })
    .select()
    .single();

  if (error) throw new Error(error.message);

  await client
    .from('profiles')
    .upsert({
      id: payload.customerId,
      full_name: payload.fullName.trim(),
      phone: payload.phone.trim(),
    }, { onConflict: 'id' });

  return {
    id: data.id,
    fullName: payload.fullName.trim(),
    phone: payload.phone.trim(),
    email: payload.email ?? null,
    address: payload.address ?? null,
    notes: payload.notes ?? null,
    createdAt: data.updated_at ?? new Date().toISOString(),
  };
};

export const sbDeleteCustomer = async (customerId: string): Promise<{ success: boolean; message: string }> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  // Check for related orders - if exists, disable instead of delete
  const { data: relatedOrders } = await client
    .from('orders')
    .select('id, status')
    .eq('customer_id', customerId)
    .limit(1);

  if (relatedOrders && relatedOrders.length > 0) {
    // Customer has orders - disable instead of delete
    await client
      .from('customers')
      .update({ is_active: false })
      .eq('id', customerId);

    await client
      .from('profiles')
      .update({ is_active: false, full_name: 'عميل (محذوف)' })
      .eq('id', customerId);

    return {
      success: true,
      message: 'Customer disabled due to associated orders. Historical data preserved.',
    };
  }

  // No related orders - safe to delete customer record
  await client.from('customers').delete().eq('id', customerId);
  await client.from('profiles').delete().eq('id', customerId);

  return {
    success: true,
    message: 'Customer removed successfully. Historical invoices preserved.',
  };
};

export const sbGetCustomers = async (params: {
  searchQuery?: string;
  wilaya?: string;
  commune?: string;
  isActive?: boolean;
  page?: number;
  pageSize?: number;
}): Promise<{
  customers: CustomerWithStats[];
  total: number;
  page: number;
  pageSize: number;
}> => {
  const client = getSupabaseClient();
  if (!client) {
    return { customers: [], total: 0, page: 1, pageSize: 10 };
  }

  const pageNum = params.page ?? 1;
  const pageSizeNum = params.pageSize ?? 10;
  const offset = (pageNum - 1) * pageSizeNum;

  let query = client
    .from('customers')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false });

  if (params.wilaya) {
    query = query.eq('default_wilaya', params.wilaya);
  }
  if (params.commune) {
    query = query.eq('default_commune', params.commune);
  }
  if (params.isActive !== undefined) {
    query = query.eq('is_active', params.isActive);
  }
  if (params.searchQuery) {
    const search = params.searchQuery.trim();
    query = query.or(`full_name.ilike.%${search}%,phone.ilike.%${search}%`);
  }

  query = query.range(offset, offset + pageSizeNum - 1);

  const { data, error, count } = await query;

  if (error) throw new Error(error.message);

  const customersWithStats = await Promise.all(
    (data ?? []).map(async (customer: any) => {
      const { data: invoices } = await client
        .from('purchase_invoices')
        .select('*, purchase_invoice_items(*)')
        .eq('store_id', customer.id);

      const totalSpent = invoices?.reduce((sum: number, inv: any) => sum + inv.paid_dzd, 0) ?? 0;
      const invoiceCount = invoices?.length ?? 0;

      const { data: lastInvoice } = await client
        .from('purchase_invoices')
        .select('invoice_date')
        .eq('store_id', customer.id)
        .order('invoice_date', { ascending: false })
        .maybeSingle();

      return {
        id: customer.id,
        fullName: customer.full_name || 'Unknown',
        phone: customer.phone || '',
        email: customer.email,
        address: customer.default_address,
        notes: customer.notes,
        totalPurchases: invoiceCount,
        totalSpent: totalSpent,
        lastPurchaseDate: lastInvoice?.invoice_date ?? null,
        invoiceCount: invoiceCount,
        createdAt: customer.created_at,
      } as CustomerWithStats;
    })
  );

  return {
    customers: customersWithStats,
    total: count ?? 0,
    page: pageNum,
    pageSize: pageSizeNum,
  };
};

export const sbGetCustomerById = async (customerId: string): Promise<CustomerWithStats | null> => {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data, error } = await client
    .from('customers')
    .select('*')
    .eq('id', customerId)
    .maybeSingle();

  if (error || !data) return null;

  const { data: invoices } = await client
    .from('purchase_invoices')
    .select('*, purchase_invoice_items(*)')
    .eq('store_id', data.id);

  const totalSpent = invoices?.reduce((sum: number, inv: any) => sum + (inv.paid_dzd ?? 0), 0) ?? 0;
  const invoiceCount = invoices?.length ?? 0;

  const { data: lastInvoice } = await client
    .from('purchase_invoices')
    .select('invoice_date')
    .eq('store_id', data.id)
    .order('invoice_date', { ascending: false })
    .maybeSingle();

  return {
    id: data.id,
    fullName: data.full_name || 'Unknown',
    phone: data.phone || '',
    email: data.email,
    address: data.default_address,
    notes: data.notes,
    totalPurchases: invoiceCount,
    totalSpent: totalSpent,
    lastPurchaseDate: lastInvoice?.invoice_date ?? null,
    invoiceCount: invoiceCount,
    createdAt: data.created_at,
  } as CustomerWithStats;
};

export const sbGetCustomerPurchaseHistory = async (customerId: string) => {
  const client = getSupabaseClient();
  if (!client) return { invoices: [], total: 0 };

  const { data: invoices, error } = await client
    .from('purchase_invoices')
    .select('*, purchase_invoice_items(*)')
    .eq('store_id', customerId)
    .order('invoice_date', { ascending: false });

  if (error) throw new Error(error.message);

  const totalSpent = invoices?.reduce((sum: number, inv: any) => {
    return sum + (inv.paid_dzd ?? 0);
  }, 0) ?? 0;

  return {
    invoices: invoices ?? [],
    total: totalSpent,
  };
};

export const sbCheckCustomerDuplicate = async (phone: string, excludeId?: string) => {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data, error } = await client
    .from('customers')
    .select('id, phone, full_name')
    .eq('phone', phone.trim());

  if (error) return null;

  const customers = data?.filter((c: any) => c.id !== excludeId) ?? [];

  return customers.length > 0 ? customers[0] : null;
};

export const sbFindCustomerByPhone = async (phone: string): Promise<CustomerWithStats | null> => {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data, error } = await client
    .from('customers')
    .select('*')
    .eq('phone', phone.trim())
    .maybeSingle();

  if (error || !data) return null;

  return {
    id: data.id,
    fullName: data.full_name || 'Unknown',
    phone: data.phone || '',
    email: data.email,
    address: data.default_address,
    notes: data.notes,
    totalPurchases: 0,
    totalSpent: 0,
    lastPurchaseDate: null,
    invoiceCount: 0,
    createdAt: data.created_at,
  } as CustomerWithStats;
};

export const sbFindNearbyStores = async (params: {
  lat: number;
  lng: number;
  radiusKm: number;
  categoryId?: string;
  commune?: string;
}): Promise<Array<{ storeId: string; distanceKm: number }>> => {
  const client = getSupabaseClient();
  if (!client) return [];

  const { data, error } = await client.rpc('find_nearby_stores', {
    p_lat: params.lat,
    p_lng: params.lng,
    p_radius_km: params.radiusKm,
    p_category_id: params.categoryId ?? 'all',
    p_commune: params.commune ?? 'all',
  });

  if (error || !Array.isArray(data)) {
    return [];
  }

  return data.map((row: { store_id: string; distance_km: number }) => ({
    storeId: row.store_id,
    distanceKm: Number(row.distance_km),
  }));
};

export const sbUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client.from('orders').update({ status }).eq('id', orderId);
  if (error) throw new Error(error.message);
};

export const sbListAvailableCouriers = async (
  wilaya?: string
): Promise<CourierSummary[]> => {
  const client = getSupabaseClient();
  if (!client) return [];

  const { data, error } = await client.rpc('list_available_couriers', {
    p_wilaya: wilaya ?? null,
  });

  if (error || !Array.isArray(data)) {
    return [];
  }

  return data.map(
    (row: {
      id: string;
      full_name: string;
      phone: string;
      wilaya: string;
      commune: string;
      vehicle_type: VehicleType;
      is_available: boolean;
    }) => ({
      id: row.id,
      fullName: row.full_name,
      phone: row.phone ?? '',
      wilaya: row.wilaya,
      commune: row.commune,
      vehicleType: row.vehicle_type ?? 'motorcycle',
      isAvailable: Boolean(row.is_available),
    })
  );
};

export const sbAssignOrderCourier = async (orderId: string, courierId: string) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client.rpc('assign_order_courier', {
    p_order_id: orderId,
    p_courier_id: courierId,
  });
  if (error) throw new Error(error.message);
};

export const sbCancelCustomerOrder = async (orderId: string) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client.rpc('cancel_customer_order', {
    p_order_id: orderId,
  });
  if (error) throw new Error(error.message);
};

export const sbUpdateCourierSettings = async (
  userId: string,
  patch: {
    isAvailable?: boolean;
    vehicleType?: VehicleType;
    wilaya?: string;
    commune?: string;
    latitude?: number | null;
    longitude?: number | null;
    consentExplicit?: boolean;
  }
) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const updates: Record<string, unknown> = { id: userId };
  if (patch.isAvailable !== undefined) updates.is_available = patch.isAvailable;
  if (patch.vehicleType !== undefined) updates.vehicle_type = patch.vehicleType;
  if (patch.wilaya !== undefined) updates.wilaya = patch.wilaya;
  if (patch.commune !== undefined) updates.commune = patch.commune;

  if (patch.consentExplicit && typeof patch.latitude === 'number' && typeof patch.longitude === 'number') {
    updates.current_latitude = patch.latitude;
    updates.current_longitude = patch.longitude;
    updates.location_consent_at = new Date().toISOString();
  } else if (patch.latitude === null && patch.longitude === null) {
    updates.current_latitude = null;
    updates.current_longitude = null;
    updates.location_consent_at = null;
  }

  const { error } = await client.from('couriers').upsert(updates, { onConflict: 'id' });
  if (error) throw new Error(error.message);
};

export const sbUploadReviewImages = async (
  userId: string,
  files: File[]
): Promise<string[]> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const urls: string[] = [];
  for (const file of files.slice(0, 3)) {
    const check = validateReviewImageFile(file);
    if (!check.valid) {
      throw new Error(
        check.errorCode === 'invalid_type'
          ? 'Unsupported image type. Use JPG, PNG, WEBP, or GIF.'
          : 'Image file size must be 5 MB or smaller.'
      );
    }

    const ext = sanitizeImageExtension(file);
    const randomSuffix = Math.random().toString(36).slice(2, 8);
    const objectPath = `${userId}/${Date.now()}-${randomSuffix}.${ext}`;

    const { error: uploadError } = await client.storage
      .from(REVIEW_IMAGE_BUCKET)
      .upload(objectPath, file, {
        cacheControl: '3600',
        upsert: false,
        contentType: file.type.toLowerCase(),
      });

    if (uploadError) {
      throw new Error(uploadError.message);
    }

    const { data } = client.storage.from(REVIEW_IMAGE_BUCKET).getPublicUrl(objectPath);
    if (!data?.publicUrl) {
      throw new Error('Failed to generate public URL for review image.');
    }
    urls.push(data.publicUrl);
  }

  return urls;
};

export const sbSubmitReview = async (payload: {
  itemType: ReviewTargetType;
  listingId?: string;
  storeId: string;
  orderId: string;
  rating: number;
  comment: string;
  attachmentUrls?: string[];
}) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const { error } = await client.rpc('submit_hanouti_review', {
    p_item_type: payload.itemType,
    p_listing_id: payload.itemType === 'store' ? null : payload.listingId ?? null,
    p_store_id: payload.storeId,
    p_order_id: payload.orderId,
    p_rating: payload.rating,
    p_comment: payload.comment.trim(),
    p_attachment_urls: payload.attachmentUrls ?? [],
  });
  if (error) throw new Error(error.message);
};

export const sbUpdateReview = async (payload: {
  reviewId: string;
  rating: number;
  comment: string;
  attachmentUrls?: string[];
}) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const { error } = await client.rpc('update_hanouti_review', {
    p_review_id: payload.reviewId,
    p_rating: payload.rating,
    p_comment: payload.comment.trim(),
    p_attachment_urls: payload.attachmentUrls ?? [],
  });
  if (error) throw new Error(error.message);
};

export const sbReportReview = async (payload: {
  reviewId: string;
  reason: ReviewReportReason;
  details?: string;
}) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const { error } = await client.rpc('report_hanouti_review', {
    p_review_id: payload.reviewId,
    p_reason: payload.reason,
    p_details: payload.details?.trim() ?? '',
  });
  if (error) throw new Error(error.message);
};

export const sbModerateReview = async (payload: {
  reviewId: string;
  status: ReviewStatus;
  moderationNote?: string;
  reportId?: string;
  reportStatus?: ReviewReportStatus;
}) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const { error } = await client.rpc('moderate_hanouti_review', {
    p_review_id: payload.reviewId,
    p_status: payload.status,
    p_moderation_note: payload.moderationNote?.trim() || null,
    p_report_id: payload.reportId ?? null,
    p_report_status: payload.reportStatus ?? null,
  });
  if (error) throw new Error(error.message);
};

export const sbDismissReviewReport = async (reportId: string, adminNote?: string) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client.rpc('dismiss_hanouti_review_report', {
    p_report_id: reportId,
    p_admin_note: adminNote?.trim() || null,
  });
  if (error) throw new Error(error.message);
};

export const sbDeleteReview = async (reviewId: string) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client.from('reviews').delete().eq('id', reviewId);
  if (error) throw new Error(error.message);
};

export const sbOpenOrCreateThread = async (payload: {
  customerId: string;
  customerName: string;
  storeId: string;
  subject: string;
  listingType?: ListingType;
  listingId?: string;
  orderId?: string;
  targetCustomerId?: string;
}): Promise<string> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const { data: rpcThreadId, error: rpcError } = await client.rpc('open_hanouti_thread', {
    p_store_id: payload.storeId,
    p_subject: payload.subject,
    p_listing_type: payload.listingType ?? null,
    p_listing_id: payload.listingId ?? null,
    p_order_id: payload.orderId ?? null,
    p_customer_id: payload.targetCustomerId ?? null,
  });

  if (!rpcError && typeof rpcThreadId === 'string') {
    return rpcThreadId;
  }

  // Fallback for pre-migration database schemas
  if (rpcError && !rpcError.message.toLowerCase().includes('open_hanouti_thread')) {
    throw new Error(rpcError.message);
  }

  const { data: existing } = await client
    .from('message_threads')
    .select('id')
    .eq('customer_id', payload.targetCustomerId ?? payload.customerId)
    .eq('store_id', payload.storeId)
    .maybeSingle();

  if (existing?.id) return existing.id;

  const { data, error } = await client
    .from('message_threads')
    .insert({
      customer_id: payload.targetCustomerId ?? payload.customerId,
      customer_name: payload.customerName,
      store_id: payload.storeId,
      subject: payload.subject,
    })
    .select('id')
    .single();

  if (error) throw new Error(error.message);
  return data.id;
};

export const sbFetchThreadById = async (threadId: string): Promise<MessageThread | null> => {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data: th, error } = await client
    .from('message_threads')
    .select('*, stores(name_ar, name_en), messages(*)')
    .eq('id', threadId)
    .maybeSingle();

  if (error || !th) return null;

  const rawMsgs = (th.messages ?? []) as Array<{
    id: string;
    thread_id?: string;
    sender_id: string;
    sender_role: 'customer' | 'merchant';
    sender_name: string;
    body: string;
    attachment_path?: string | null;
    attachment_mime?: string | null;
    attachment_size?: number | null;
    is_read?: boolean | null;
    read_at?: string | null;
    created_at: string;
  }>;

  const signedMap = await sbSignChatAttachments(
    rawMsgs.map((m) => m.attachment_path ?? '').filter(Boolean)
  );

  return {
    id: th.id,
    customerId: th.customer_id,
    customerName: th.customer_name,
    storeId: th.store_id,
    storeNameAr: th.stores?.name_ar ?? 'متجر',
    storeNameEn: th.stores?.name_en ?? 'Store',
    subject: th.subject,
    listingType: th.listing_type ?? undefined,
    listingId: th.listing_id ?? undefined,
    listingTitleAr: th.listing_title_ar ?? undefined,
    listingTitleEn: th.listing_title_en ?? undefined,
    orderId: th.order_id ?? undefined,
    updatedAt: th.updated_at,
    messages: rawMsgs
      .slice()
      .sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime())
      .map((m) => ({
        id: m.id,
        threadId: m.thread_id ?? th.id,
        senderId: m.sender_id,
        senderRole: m.sender_role,
        senderName: m.sender_name,
        body: m.body,
        attachmentPath: m.attachment_path ?? undefined,
        attachmentUrl: m.attachment_path ? signedMap.get(m.attachment_path) : undefined,
        attachmentMime: m.attachment_mime ?? undefined,
        attachmentSize: typeof m.attachment_size === 'number' ? m.attachment_size : undefined,
        isRead: Boolean(m.is_read),
        readAt: m.read_at ?? undefined,
        createdAt: m.created_at,
      })),
  };
};

export const sbSendMessage = async (payload: {
  threadId: string;
  senderId: string;
  senderRole: 'customer' | 'merchant';
  senderName: string;
  body: string;
  attachmentPath?: string;
  attachmentMime?: string;
  attachmentSize?: number;
}): Promise<ChatMessage> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const insertPayload: Record<string, unknown> = {
    thread_id: payload.threadId,
    sender_id: payload.senderId,
    sender_role: payload.senderRole,
    sender_name: payload.senderName,
    body: payload.body.trim(),
  };

  if (payload.attachmentPath) {
    insertPayload.attachment_path = payload.attachmentPath;
    insertPayload.attachment_mime = payload.attachmentMime ?? null;
    insertPayload.attachment_size = payload.attachmentSize ?? null;
  }

  const { data, error } = await client
    .from('messages')
    .insert(insertPayload)
    .select('*')
    .single();

  if (error) throw new Error(error.message);

  const signedUrl = data.attachment_path
    ? await sbSignChatAttachment(data.attachment_path)
    : undefined;

  return {
    id: data.id,
    threadId: data.thread_id,
    senderId: data.sender_id,
    senderRole: data.sender_role,
    senderName: data.sender_name,
    body: data.body,
    attachmentPath: data.attachment_path ?? undefined,
    attachmentUrl: signedUrl,
    attachmentMime: data.attachment_mime ?? undefined,
    attachmentSize: typeof data.attachment_size === 'number' ? data.attachment_size : undefined,
    isRead: Boolean(data.is_read),
    readAt: data.read_at ?? undefined,
    createdAt: data.created_at,
  };
};

export const sbMarkThreadMessagesRead = async (threadId: string): Promise<void> => {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.rpc('mark_thread_messages_read', {
    p_thread_id: threadId,
  });
  if (error && !error.message.toLowerCase().includes('mark_thread_messages_read')) {
    throw new Error(error.message);
  }
};

export const sbSubmitComplaint = async (payload: {
  userId?: string;
  reporterName: string;
  reporterEmail: string;
  orderId?: string;
  category: Complaint['category'];
  subject: string;
  details: string;
}): Promise<Complaint> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const trackingCode = generateSecureComplaintCode();
  const { data, error } = await client
    .from('complaints')
    .insert({
      tracking_code: trackingCode,
      user_id: payload.userId ?? null,
      reporter_name: payload.reporterName.trim(),
      reporter_email: payload.reporterEmail.trim(),
      order_id: payload.orderId?.trim() || null,
      category: payload.category,
      subject: payload.subject.trim(),
      details: payload.details.trim(),
    })
    .select('*')
    .single();

  if (error) throw new Error(error.message);

  return {
    trackingCode: data.tracking_code,
    userId: data.user_id ?? undefined,
    reporterName: data.reporter_name,
    reporterEmail: data.reporter_email,
    orderId: data.order_id ?? undefined,
    category: data.category,
    subject: data.subject,
    details: data.details,
    status: data.status,
    adminNote: data.admin_note ?? undefined,
    createdAt: data.created_at,
  };
};

export const sbTrackComplaintByCode = async (code: string): Promise<Complaint | null> => {
  const client = getSupabaseClient();
  const normalized = code.trim();
  if (!client || normalized.length < 8) return null;
  const { data, error } = await client.rpc('track_complaint', { p_code: normalized });
  if (error || !data || data.length === 0) return null;
  const row = data[0];
  return {
    trackingCode: row.tracking_code,
    reporterName: '',
    reporterEmail: '',
    category: row.category,
    subject: row.subject,
    details: row.details,
    status: row.status,
    adminNote: row.admin_note ?? undefined,
    createdAt: row.created_at,
  };
};

export const sbUpdateComplaintStatus = async (
  trackingCode: string,
  status: ComplaintStatus,
  adminNote?: string
) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client
    .from('complaints')
    .update({ status, admin_note: adminNote?.trim() || null })
    .eq('tracking_code', trackingCode);
  if (error) throw new Error(error.message);
};

export const sbToggleStoreVerified = async (storeId: string, nextVerified: boolean) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client
    .from('stores')
    .update({ is_verified: nextVerified })
    .eq('id', storeId);
  if (error) throw new Error(error.message);
};

export const sbUpdateProfile = async (
  userId: string,
  patch: Partial<Pick<UserProfile, 'fullName' | 'phone' | 'wilaya' | 'commune'>>
) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client
    .from('profiles')
    .update({
      full_name: patch.fullName,
      phone: patch.phone,
      wilaya: patch.wilaya,
      commune: patch.commune,
    })
    .eq('id', userId);
  if (error) throw new Error(error.message);
};

export const sbMarkNotificationRead = async (notificationId: string) => {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId);
  if (error) throw new Error(error.message);
};

export const sbMarkAllNotificationsRead = async (userId: string) => {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);
  if (error) throw new Error(error.message);
};

export const sbDeleteNotification = async (notificationId: string) => {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client.from('notifications').delete().eq('id', notificationId);
  if (error) throw new Error(error.message);
};

export const sbClearReadNotifications = async (userId: string) => {
  const client = getSupabaseClient();
  if (!client) return;
  const { error } = await client
    .from('notifications')
    .delete()
    .eq('user_id', userId)
    .eq('is_read', true);
  if (error) throw new Error(error.message);
};

export const sbCreateMerchantStore = async (
  user: UserProfile,
  payload: {
    nameAr: string;
    nameEn: string;
    categoryId: string;
    description: string;
    address: string;
    phone: string;
    wilaya: string;
    commune: string;
  }
): Promise<string> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  await client
    .from('merchants')
    .upsert({ id: user.id, business_phone: payload.phone.trim() || user.phone }, { onConflict: 'id' });

  const { data, error } = await client
    .from('stores')
    .insert({
      owner_id: user.id,
      name_ar: payload.nameAr.trim(),
      name_en: payload.nameEn.trim() || payload.nameAr.trim(),
      description_ar: payload.description.trim(),
      description_en: payload.description.trim(),
      category_id: payload.categoryId,
      wilaya: payload.wilaya,
      commune: payload.commune,
      address: payload.address.trim() || payload.commune,
      phone: payload.phone.trim() || user.phone,
    })
    .select('id')
    .single();

  if (error) throw new Error(error.message);
  return data.id;
};


// ============================================================================
// PHASE 8: SUPER ADMIN DASHBOARD SERVICES & AUDITED RPCs
// ============================================================================

export const fetchAdminWorkspaceData = async (
  range: AdminTimeRange = 'all'
): Promise<{
  profiles: UserProfile[];
  auditLogs: AdminAuditLog[];
  stats: AdminPlatformStats;
  categories: CategoryRecord[];
}> => {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase is not configured');
  }

  const { fromIso, toIso } = getTimeframeBounds(range);

  const [profilesRes, couriersRes, logsRes, statsRes, categoriesRes] = await Promise.all([
    client.from('profiles').select('*').order('created_at', { ascending: false }),
    client
      .from('couriers')
      .select('id, vehicle_type, approval_status, decision_reason')
      .order('created_at', { ascending: false }),
    client
      .from('admin_audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200),
    client.rpc('admin_get_platform_stats', {
      p_from: fromIso,
      p_to: toIso,
    }),
    client.from('categories').select('*').order('sort_order', { ascending: true }),
  ]);

  if (profilesRes.error) throw new Error(`Unable to load user profiles: ${profilesRes.error.message}`);
  if (couriersRes.error) throw new Error(`Unable to load courier applications: ${couriersRes.error.message}`);
  if (logsRes.error) throw new Error(`Unable to load the admin audit log: ${logsRes.error.message}`);
  if (statsRes.error) throw new Error(`Unable to load platform statistics: ${statsRes.error.message}`);
  if (categoriesRes.error) throw new Error(`Unable to load categories: ${categoriesRes.error.message}`);
  if (!statsRes.data) throw new Error('The platform statistics request returned no data');

  const courierApplications = new Map(
    (couriersRes.data ?? []).map((courier: {
      id: string;
      vehicle_type: string | null;
      approval_status: string | null;
      decision_reason: string | null;
    }) => [courier.id, courier])
  );

  const profiles: UserProfile[] = (profilesRes.data ?? []).map((p: {
        id: string;
        role: UserRole;
        account_status?: AccountStatus | null;
        suspension_reason?: string | null;
        suspended_at?: string | null;
        suspended_by?: string | null;
        full_name: string;
        email: string;
        phone: string;
        wilaya: string;
        commune: string;
        created_at: string;
      }) => {
        const courier = courierApplications.get(p.id);
        const status = courier?.approval_status;
        return {
          id: p.id,
          role: p.role,
          accountStatus: p.account_status === 'suspended' ? 'suspended' : 'active',
          registrationStatus:
            p.role === 'courier'
              ? status === 'approved' || status === 'rejected' || status === 'pending'
                ? status
                : 'pending'
              : undefined,
          registrationDecisionReason: courier?.decision_reason ?? undefined,
          vehicleType:
            courier?.vehicle_type === 'motorcycle' ||
            courier?.vehicle_type === 'car' ||
            courier?.vehicle_type === 'van' ||
            courier?.vehicle_type === 'bicycle'
              ? courier.vehicle_type
              : undefined,
          suspensionReason: p.suspension_reason ?? undefined,
          suspendedAt: p.suspended_at ?? undefined,
          suspendedBy: p.suspended_by ?? undefined,
          fullName: p.full_name,
          email: p.email,
          phone: p.phone ?? '',
          wilaya: p.wilaya,
          commune: p.commune,
          createdAt: p.created_at,
        };
      });

  const auditLogs: AdminAuditLog[] = (logsRes.data ?? []).map((l: {
        id: string;
        actor_id: string | null;
        actor_name: string;
        actor_role: string;
        action: string;
        entity_type: AuditEntityType;
        entity_id: string;
        summary_ar: string;
        summary_en: string;
        reason: string | null;
        before_state: Record<string, unknown> | null;
        after_state: Record<string, unknown> | null;
        created_at: string;
      }) => ({
        id: l.id,
        actorId: l.actor_id ?? undefined,
        actorName: l.actor_name,
        actorRole: l.actor_role,
        action: l.action,
        entityType: l.entity_type,
        entityId: l.entity_id,
        summaryAr: l.summary_ar,
        summaryEn: l.summary_en,
        reason: l.reason ?? undefined,
        beforeState: l.before_state,
        afterState: l.after_state,
        createdAt: l.created_at,
      }));

  const stats = statsRes.data as AdminPlatformStats;

  const categories: CategoryRecord[] = (categoriesRes.data as DbCategoryRow[]).map(mapCategory);

  return { profiles, auditLogs, stats, categories };
};

export const sbFetchAdminStats = async (
  range: AdminTimeRange
): Promise<AdminPlatformStats> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { fromIso, toIso } = getTimeframeBounds(range);
  const { data, error } = await client.rpc('admin_get_platform_stats', {
    p_from: fromIso,
    p_to: toIso,
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error('The platform statistics request returned no data');
  return data as AdminPlatformStats;
};

export const sbAdminSetUserStatus = async (
  userId: string,
  status: AccountStatus,
  reason: string
) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client.rpc('admin_set_user_status', {
    p_user_id: userId,
    p_status: status,
    p_reason: reason.trim(),
  });
  if (error) throw new Error(error.message);
};

export const sbAdminSetUserRole = async (
  userId: string,
  newRole: UserRole,
  reason: string
) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client.rpc('admin_set_user_role', {
    p_user_id: userId,
    p_new_role: newRole,
    p_reason: reason.trim(),
  });
  if (error) throw new Error(error.message);
};

export const sbAdminReviewStore = async (
  storeId: string,
  decision: StoreApprovalStatus,
  reason: string
) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client.rpc('admin_review_store', {
    p_store_id: storeId,
    p_decision: decision,
    p_reason: reason.trim(),
  });
  if (error) throw new Error(error.message);
};

export const sbAdminReviewCourier = async (
  courierId: string,
  decision: CourierApprovalStatus,
  reason: string
) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client.rpc('admin_review_courier', {
    p_courier_id: courierId,
    p_decision: decision,
    p_reason: reason.trim(),
  });
  if (error) throw new Error(error.message);
};

export const sbAdminModerateListing = async (
  itemType: ListingType,
  itemId: string,
  status: ListingModerationStatus,
  reason: string
) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client.rpc('admin_moderate_listing', {
    p_item_type: itemType,
    p_item_id: itemId,
    p_status: status,
    p_reason: reason.trim(),
  });
  if (error) throw new Error(error.message);
};

export const sbAdminUpsertCategory = async (payload: {
  id: string;
  nameAr: string;
  nameFr: string;
  nameEn: string;
  scope: CategoryScope;
  isActive: boolean;
  sortOrder: number;
}) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client.rpc('admin_upsert_category', {
    p_id: payload.id,
    p_name_ar: payload.nameAr.trim(),
    p_name_fr: payload.nameFr.trim(),
    p_name_en: payload.nameEn.trim(),
    p_scope: payload.scope,
    p_is_active: payload.isActive,
    p_sort_order: payload.sortOrder,
  });
  if (error) throw new Error(error.message);
};

export const sbAdminDeleteCategory = async (categoryId: string) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client.rpc('admin_delete_category', {
    p_id: categoryId,
  });
  if (error) throw new Error(error.message);
};

export const sbAdminUpdateOrderStatus = async (
  orderId: string,
  status: OrderStatus,
  reason?: string
) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client.rpc('admin_update_order_status', {
    p_order_id: orderId,
    p_status: status,
    p_reason: reason?.trim() ?? '',
  });
  if (error) throw new Error(error.message);
};

export const sbAdminResolveComplaint = async (
  trackingCode: string,
  status: ComplaintStatus,
  adminNote?: string
) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client.rpc('admin_resolve_complaint', {
    p_tracking_code: trackingCode,
    p_status: status,
    p_admin_note: adminNote?.trim() ?? '',
  });
  if (error) {
    if (error.message.toLowerCase().includes('admin_resolve_complaint')) {
      await sbUpdateComplaintStatus(trackingCode, status, adminNote);
      return;
    }
    throw new Error(error.message);
  }
};

export const sbAdminUpsertComparisonCatalogItem = async (
  item: Partial<ProductComparisonCatalogItem> & {
    nameAr: string;
    nameEn: string;
  }
): Promise<void> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const nameAr = item.nameAr.trim();
  const nameEn = item.nameEn.trim();
  if (!nameAr || !nameEn) {
    throw new Error('Both Arabic and English catalog names are required.');
  }

  const payload = {
    name_ar: nameAr,
    name_en: nameEn,
    brand: item.brand?.trim() ?? '',
    unit_label: item.unitLabel?.trim() ?? '',
    barcode: item.barcode?.trim() || null,
    is_active: item.isActive ?? true,
    updated_at: new Date().toISOString(),
  };
  const result = item.id
    ? await client
        .from('comparison_catalog_items')
        .update(payload)
        .eq('id', item.id)
    : await client.from('comparison_catalog_items').insert(payload);
  if (result.error) throw new Error(result.error.message);
};

export const sbAdminLinkProductToCatalogItem = async (
  productId: string,
  catalogItemId: string
): Promise<void> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { data, error: authError } = await client.auth.getUser();
  if (authError) throw new Error(authError.message);
  if (!data.user) throw new Error('An authenticated admin is required to verify product matches.');

  const { error } = await client.from('product_comparison_links').upsert(
    {
      product_id: productId,
      catalog_item_id: catalogItemId,
      verified_by: data.user.id,
      verified_at: new Date().toISOString(),
    },
    { onConflict: 'product_id' }
  );
  if (error) throw new Error(error.message);
};

export const sbAdminUnlinkProductFromCatalog = async (productId: string): Promise<void> => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  const { error } = await client
    .from('product_comparison_links')
    .delete()
    .eq('product_id', productId);
  if (error) throw new Error(error.message);
};
