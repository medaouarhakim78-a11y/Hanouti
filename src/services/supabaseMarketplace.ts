import { getSupabaseClient } from '../lib/supabase';
import { generateSecureComplaintCode, sanitizeImageUrl } from '../utils/security';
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
  CourierSummary,
  IllustrationKey,
  Listing,
  ListingModerationStatus,
  ListingType,
  MessageThread,
  NotificationItem,
  Order,
  OrderStatus,
  Review,
  ReviewReport,
  ReviewReportReason,
  ReviewReportStatus,
  ReviewStatus,
  ReviewTargetType,
  ServiceMode,
  Store,
  StoreApprovalStatus,
  UserProfile,
  UserRole,
  VehicleType,
} from '../types/marketplace';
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
  title_ar: string;
  title_en: string;
  description_ar: string;
  description_en: string;
  category_id: string;
  price_dzd: number;
  original_price_dzd: number | null;
  stock: number;
  image_url: string | null;
  illustration_key: string | null;
  wilaya: string;
  commune: string;
  rating: number;
  review_count: number;
  is_featured: boolean;
  is_special_offer: boolean;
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
  titleAr: row.title_ar,
  titleEn: row.title_en,
  descriptionAr: row.description_ar,
  descriptionEn: row.description_en,
  categoryId: row.category_id,
  priceDzd: row.price_dzd,
  originalPriceDzd: row.original_price_dzd ?? undefined,
  stock: row.stock,
  imageUrl: row.image_url ?? undefined,
  illustrationKey: (row.illustration_key as IllustrationKey | null) ?? undefined,
  wilaya: row.wilaya,
  commune: row.commune,
  rating: Number(row.rating ?? 0),
  reviewCount: row.review_count ?? 0,
  isFeatured: row.is_featured,
  isSpecialOffer: row.is_special_offer,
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
  if (reviewsRes.error) throw new Error(reviewsRes.error.message);

  const stores = (storesRes.data as DbStoreRow[]).map(mapStore);
  const products = (productsRes.data as DbProductRow[]).map(mapProduct);
  const services = (servicesRes.data as DbServiceRow[]).map(mapService);
  const categories = categoriesRes.error
    ? []
    : ((categoriesRes.data ?? []) as DbCategoryRow[]).map(mapCategory);

  const reviews: Review[] = (reviewsRes.data ?? []).map((r: {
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

  return {
    stores,
    listings: [...products, ...services].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    ),
    reviews,
    categories,
  };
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
  const metaRole: UserRole =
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
            is_available: true,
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
          });
        }
      }
    }
  }

  const effectiveRole: UserRole =
    profile?.role === 'super_admin' ||
    profile?.role === 'admin' ||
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

  if (effectiveRole === 'merchant') {
    const { data: storeRows } = await client
      .from('stores')
      .select('id')
      .eq('owner_id', userId)
      .order('created_at', { ascending: true })
      .limit(1);
    storeId = storeRows?.[0]?.id;
  } else if (effectiveRole === 'courier') {
    const { data: courierRow } = await client
      .from('couriers')
      .select(
        'vehicle_type, wilaya, commune, is_available, current_latitude, current_longitude, location_consent_at'
      )
      .eq('id', userId)
      .maybeSingle();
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
    return { orders: [], threads: [], complaints: [], notifications: [], reviewReports: [] };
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
    title_en: string;
    body_ar: string;
    body_en: string;
    type: NotificationItem['type'];
    reference_id: string | null;
    is_read: boolean;
    created_at: string;
  }) => ({
    id: n.id,
    userId: n.user_id,
    titleAr: n.title_ar,
    titleEn: n.title_en,
    bodyAr: n.body_ar,
    bodyEn: n.body_en,
    type: n.type,
    referenceId: n.reference_id ?? undefined,
    isRead: n.is_read,
    createdAt: n.created_at,
  }));

  const reviewReports: ReviewReport[] = reportsRes.error
    ? []
    : (reportsRes.data ?? []).map((rep: {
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

export const sbSignUpCustomer = async (payload: {
  fullName: string;
  email: string;
  password: string;
  phone: string;
  wilaya: string;
  commune: string;
  preferredLanguage: 'ar' | 'en';
}) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const { data, error } = await client.auth.signUp({
    email: payload.email.trim().toLowerCase(),
    password: payload.password,
    options: {
      data: {
        role: 'customer',
        full_name: payload.fullName.trim(),
        phone: payload.phone.trim(),
        wilaya: payload.wilaya,
        commune: payload.commune,
        preferred_language: payload.preferredLanguage,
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
  vehicleType: VehicleType;
  preferredLanguage: 'ar' | 'en';
}) => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');

  const { data, error } = await client.auth.signUp({
    email: payload.email.trim().toLowerCase(),
    password: payload.password,
    options: {
      data: {
        role: 'courier',
        full_name: payload.fullName.trim(),
        phone: payload.phone.trim(),
        wilaya: payload.wilaya,
        commune: payload.commune,
        vehicle_type: payload.vehicleType,
        preferred_language: payload.preferredLanguage,
      },
    },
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
  const redirectTo =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : undefined;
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
      msg.includes('location_updated_at')
    ) {
      const {
        is_active: _omitActive,
        latitude: _omitLat,
        longitude: _omitLng,
        location_updated_at: _omitLocAt,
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
  const { error } = await client
    .from('review_reports')
    .update({
      status: 'dismissed',
      admin_note: adminNote?.trim() || null,
      resolved_at: new Date().toISOString(),
    })
    .eq('id', reportId);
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
  stats: AdminPlatformStats | null;
  categories: CategoryRecord[];
}> => {
  const client = getSupabaseClient();
  if (!client) {
    return { profiles: [], auditLogs: [], stats: null, categories: [] };
  }

  const { fromIso, toIso } = getTimeframeBounds(range);

  const [profilesRes, logsRes, statsRes, categoriesRes] = await Promise.all([
    client.from('profiles').select('*').order('created_at', { ascending: false }),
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

  const profiles: UserProfile[] = profilesRes.error
    ? []
    : (profilesRes.data ?? []).map((p: {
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
      }) => ({
        id: p.id,
        role: p.role,
        accountStatus: p.account_status === 'suspended' ? 'suspended' : 'active',
        suspensionReason: p.suspension_reason ?? undefined,
        suspendedAt: p.suspended_at ?? undefined,
        suspendedBy: p.suspended_by ?? undefined,
        fullName: p.full_name,
        email: p.email,
        phone: p.phone ?? '',
        wilaya: p.wilaya,
        commune: p.commune,
        createdAt: p.created_at,
      }));

  const auditLogs: AdminAuditLog[] = logsRes.error
    ? []
    : (logsRes.data ?? []).map((l: {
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

  const stats: AdminPlatformStats | null =
    !statsRes.error && statsRes.data ? (statsRes.data as AdminPlatformStats) : null;

  const categories: CategoryRecord[] = categoriesRes.error
    ? []
    : ((categoriesRes.data ?? []) as DbCategoryRow[]).map(mapCategory);

  return { profiles, auditLogs, stats, categories };
};

export const sbFetchAdminStats = async (
  range: AdminTimeRange
): Promise<AdminPlatformStats | null> => {
  const client = getSupabaseClient();
  if (!client) return null;
  const { fromIso, toIso } = getTimeframeBounds(range);
  const { data, error } = await client.rpc('admin_get_platform_stats', {
    p_from: fromIso,
    p_to: toIso,
  });
  if (error || !data) return null;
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
  if (error) {
    // Graceful fallback if pre-migration
    if (error.message.toLowerCase().includes('admin_update_order_status')) {
      await sbUpdateOrderStatus(orderId, status);
      return;
    }
    throw new Error(error.message);
  }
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
