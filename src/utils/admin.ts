import type {
  AccountStatus,
  AdminAuditLog,
  AdminPlatformStats,
  AdminTimeRange,
  CategoryRecord,
  CategoryScope,
  Complaint,
  CourierApprovalStatus,
  Listing,
  ListingModerationStatus,
  Order,
  OrderStatus,
  ReviewReport,
  Store,
  StoreApprovalStatus,
  UserProfile,
  UserRole,
} from '../types/marketplace';

const NORMAL_ADMIN_ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  new: ['confirmed', 'cancelled'],
  pending: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'ready'],
  preparing: ['ready'],
  ready: ['shipped'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

export const isNormalAdminOrderTransition = (
  currentStatus: OrderStatus,
  nextStatus: OrderStatus
): boolean => NORMAL_ADMIN_ORDER_TRANSITIONS[currentStatus].includes(nextStatus);

export const validateAdminOrderStatusChange = (
  currentStatus: OrderStatus,
  nextStatus: OrderStatus,
  reason: string
): { valid: boolean; errorCode?: 'reason_required' | 'unchanged' } => {
  if (currentStatus === nextStatus) {
    return { valid: false, errorCode: 'unchanged' };
  }
  if (!isNormalAdminOrderTransition(currentStatus, nextStatus) && reason.trim().length < 3) {
    return { valid: false, errorCode: 'reason_required' };
  }
  return { valid: true };
};

export const isAdminRole = (role?: string | null): boolean =>
  role === 'admin' || role === 'super_admin';

export const isSuperAdminRole = (role?: string | null): boolean => role === 'super_admin';

export const isContentModeratorRole = (role?: string | null): boolean => role === 'moderator';

export const isActiveAccount = (
  user?: Pick<UserProfile, 'accountStatus'> | null
): boolean => (user?.accountStatus ?? 'active') === 'active';

export const canAccessAdminDashboard = (
  user?: Pick<UserProfile, 'role' | 'accountStatus'> | null
): boolean => Boolean(user && isAdminRole(user.role) && isActiveAccount(user));

export const canAccessModerationDashboard = (
  user?: Pick<UserProfile, 'role' | 'accountStatus'> | null
): boolean =>
  Boolean(
    user &&
      (isAdminRole(user.role) || isContentModeratorRole(user.role)) &&
      isActiveAccount(user)
  );

export const canManageTargetAccountStatus = (
  actor: Pick<UserProfile, 'id' | 'role' | 'accountStatus'> | null | undefined,
  target: Pick<UserProfile, 'id' | 'role'> | null | undefined,
  nextStatus: AccountStatus
): {
  allowed: boolean;
  errorCode?: 'not_admin' | 'self_suspend' | 'requires_super_admin' | 'missing_target';
} => {
  if (!canAccessAdminDashboard(actor)) {
    return { allowed: false, errorCode: 'not_admin' };
  }
  if (!target) {
    return { allowed: false, errorCode: 'missing_target' };
  }
  if (actor!.id === target.id && nextStatus === 'suspended') {
    return { allowed: false, errorCode: 'self_suspend' };
  }
  if (isAdminRole(target.role) && !isSuperAdminRole(actor!.role)) {
    return { allowed: false, errorCode: 'requires_super_admin' };
  }
  return { allowed: true };
};

export const canChangeTargetRole = (
  actor: Pick<UserProfile, 'id' | 'role' | 'accountStatus'> | null | undefined,
  target: Pick<UserProfile, 'id' | 'role'> | null | undefined,
  nextRole: UserRole,
  activeSuperAdminCount: number
): {
  allowed: boolean;
  errorCode?: 'requires_super_admin' | 'last_super_admin' | 'missing_target';
} => {
  if (!actor || !isSuperAdminRole(actor.role) || !isActiveAccount(actor)) {
    return { allowed: false, errorCode: 'requires_super_admin' };
  }
  if (!target) {
    return { allowed: false, errorCode: 'missing_target' };
  }
  if (
    target.role === 'super_admin' &&
    nextRole !== 'super_admin' &&
    activeSuperAdminCount <= 1
  ) {
    return { allowed: false, errorCode: 'last_super_admin' };
  }
  return { allowed: true };
};

export const validateStoreDecision = (
  decision: StoreApprovalStatus,
  reason: string
): { valid: boolean; errorCode?: 'reason_required' } => {
  if ((decision === 'rejected' || decision === 'suspended') && reason.trim().length < 3) {
    return { valid: false, errorCode: 'reason_required' };
  }
  return { valid: true };
};

export const validateCourierDecision = (
  decision: CourierApprovalStatus,
  reason: string
): { valid: boolean; errorCode?: 'reason_required' } => {
  if (decision === 'rejected' && reason.trim().length < 3) {
    return { valid: false, errorCode: 'reason_required' };
  }
  return { valid: true };
};

export const filterAdminCouriers = (
  profiles: UserProfile[],
  query: string,
  status: 'all' | CourierApprovalStatus
): UserProfile[] => {
  const normalizedQuery = query.trim().toLowerCase();
  return profiles.filter((profile) => {
    if (profile.role !== 'courier') return false;
    if (
      status !== 'all' &&
      (profile.registrationStatus === 'suspended'
        ? false
        : (profile.registrationStatus ?? 'approved') !== status)
    ) {
      return false;
    }
    if (!normalizedQuery) return true;
    return [
      profile.fullName,
      profile.email,
      profile.phone,
      profile.wilaya,
      profile.commune,
    ]
      .join(' ')
      .toLowerCase()
      .includes(normalizedQuery);
  });
};

export const validateListingModeration = (
  status: ListingModerationStatus,
  reason: string
): { valid: boolean; errorCode?: 'reason_required' } => {
  if ((status === 'hidden' || status === 'rejected') && reason.trim().length < 3) {
    return { valid: false, errorCode: 'reason_required' };
  }
  return { valid: true };
};

export const normalizeCategorySlug = (raw: string): string =>
  raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '');

export const validateCategoryInput = (input: {
  id: string;
  nameAr: string;
  nameEn: string;
  scope: CategoryScope;
}): {
  valid: boolean;
  slug: string;
  errorCode?: 'invalid_slug' | 'reserved_slug' | 'missing_name_ar';
} => {
  const slug = normalizeCategorySlug(input.id);
  if (!slug || slug.length < 2) {
    return { valid: false, slug, errorCode: 'invalid_slug' };
  }
  if (slug === 'all') {
    return { valid: false, slug, errorCode: 'reserved_slug' };
  }
  if (input.nameAr.trim().length < 2) {
    return { valid: false, slug, errorCode: 'missing_name_ar' };
  }
  return { valid: true, slug };
};

export const getTimeframeBounds = (
  range: AdminTimeRange,
  now: Date = new Date()
): { fromMs: number | null; toMs: number | null; fromIso: string | null; toIso: string | null } => {
  if (range === 'all') {
    return { fromMs: null, toMs: null, fromIso: null, toIso: null };
  }

  const end = now.getTime();
  let startDate = new Date(now);
  if (range === 'today') {
    startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
  } else if (range === '7d') {
    startDate = new Date(end - 7 * 24 * 60 * 60 * 1000);
  } else if (range === '30d') {
    startDate = new Date(end - 30 * 24 * 60 * 60 * 1000);
  } else if (range === '90d') {
    startDate = new Date(end - 90 * 24 * 60 * 60 * 1000);
  }

  return {
    fromMs: startDate.getTime(),
    toMs: end,
    fromIso: startDate.toISOString(),
    toIso: new Date(end).toISOString(),
  };
};

const isWithinBounds = (
  isoDate: string | undefined,
  fromMs: number | null,
  toMs: number | null
): boolean => {
  if (fromMs === null && toMs === null) return true;
  if (!isoDate) return false;
  const ts = new Date(isoDate).getTime();
  if (Number.isNaN(ts)) return false;
  if (fromMs !== null && ts < fromMs) return false;
  if (toMs !== null && ts > toMs) return false;
  return true;
};

export const computeAdminPlatformStats = (params: {
  profiles: UserProfile[];
  stores: Store[];
  listings: Listing[];
  orders: Order[];
  reviewReports: ReviewReport[];
  complaints: Complaint[];
  categories: CategoryRecord[];
  range: AdminTimeRange;
  now?: Date;
}): AdminPlatformStats => {
  const { fromMs, toMs } = getTimeframeBounds(params.range, params.now);

  const scopedProfiles = params.profiles.filter((p) =>
    isWithinBounds(p.createdAt, fromMs, toMs)
  );
  const scopedStores = params.stores.filter((s) =>
    isWithinBounds(s.createdAt, fromMs, toMs)
  );
  const scopedListings = params.listings.filter((l) =>
    isWithinBounds(l.createdAt, fromMs, toMs)
  );
  const scopedOrders = params.orders.filter((o) =>
    isWithinBounds(o.createdAt, fromMs, toMs)
  );

  return {
    customersTotal: scopedProfiles.filter((p) => p.role === 'customer').length,
    customersSuspended: params.profiles.filter(
      (p) => p.role === 'customer' && (p.accountStatus ?? 'active') === 'suspended'
    ).length,
    merchantsTotal: scopedProfiles.filter((p) => p.role === 'merchant').length,
    couriersTotal: scopedProfiles.filter((p) => p.role === 'courier').length,
    adminsTotal: params.profiles.filter((p) => isAdminRole(p.role)).length,
    storesTotal: scopedStores.length,
    storesPending: params.stores.filter((s) => (s.approvalStatus ?? 'approved') === 'pending')
      .length,
    storesApproved: params.stores.filter(
      (s) => (s.approvalStatus ?? 'approved') === 'approved' && s.isActive
    ).length,
    storesSuspendedOrRejected: params.stores.filter((s) =>
      ['suspended', 'rejected'].includes(s.approvalStatus ?? 'approved')
    ).length,
    productsTotal: scopedListings.filter((l) => l.type === 'product').length,
    servicesTotal: scopedListings.filter((l) => l.type === 'service').length,
    listingsHiddenOrRejected: params.listings.filter((l) =>
      ['hidden', 'rejected'].includes(l.moderationStatus ?? 'approved')
    ).length,
    ordersTotal: scopedOrders.length,
    ordersDelivered: scopedOrders.filter((o) => o.status === 'delivered').length,
    ordersCancelled: scopedOrders.filter((o) => o.status === 'cancelled').length,
    ordersActive: scopedOrders.filter(
      (o) => o.status !== 'delivered' && o.status !== 'cancelled'
    ).length,
    grossSalesDzd: scopedOrders
      .filter((o) => o.status !== 'cancelled')
      .reduce((sum, o) => sum + o.totalDzd, 0),
    deliveredSalesDzd: scopedOrders
      .filter((o) => o.status === 'delivered')
      .reduce((sum, o) => sum + o.totalDzd, 0),
    pendingReviewReports: params.reviewReports.filter((r) => r.status === 'pending').length,
    openComplaints: params.complaints.filter((c) => c.status !== 'resolved').length,
    categoriesActive: params.categories.filter((c) => c.id !== 'all' && c.isActive).length,
  };
};

export const filterAdminUsers = (
  profiles: UserProfile[],
  query: string,
  roleFilter: 'all' | UserRole,
  statusFilter: 'all' | AccountStatus
): UserProfile[] => {
  const q = query.trim().toLowerCase();
  return profiles.filter((u) => {
    if (roleFilter !== 'all' && u.role !== roleFilter) return false;
    if (statusFilter !== 'all' && (u.accountStatus ?? 'active') !== statusFilter) {
      return false;
    }
    if (!q) return true;
    return [u.fullName, u.email, u.phone, u.commune, u.wilaya]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });
};

export const filterAdminStores = (
  stores: Store[],
  query: string,
  statusFilter: 'all' | StoreApprovalStatus
): Store[] => {
  const q = query.trim().toLowerCase();
  return stores.filter((s) => {
    const status = s.approvalStatus ?? 'approved';
    if (statusFilter !== 'all' && status !== statusFilter) return false;
    if (!q) return true;
    return [s.nameAr, s.nameEn, s.commune, s.wilaya, s.phone, s.address]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });
};

export const filterAdminListings = (
  listings: Listing[],
  stores: Store[],
  query: string,
  typeFilter: 'all' | 'product' | 'service',
  moderationFilter: 'all' | ListingModerationStatus
): Listing[] => {
  const q = query.trim().toLowerCase();
  return listings.filter((l) => {
    if (typeFilter !== 'all' && l.type !== typeFilter) return false;
    const mod = l.moderationStatus ?? (l.isActive ? 'approved' : 'hidden');
    if (moderationFilter !== 'all' && mod !== moderationFilter) return false;
    if (!q) return true;
    const store = stores.find((s) => s.id === l.storeId);
    return [
      l.titleAr,
      l.titleEn,
      l.commune,
      l.categoryId,
      store?.nameAr ?? '',
      store?.nameEn ?? '',
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });
};

export const filterAuditLogs = (
  logs: AdminAuditLog[],
  query: string,
  entityFilter: string
): AdminAuditLog[] => {
  const q = query.trim().toLowerCase();
  return logs.filter((log) => {
    if (entityFilter !== 'all' && log.entityType !== entityFilter) return false;
    if (!q) return true;
    return [
      log.actorName,
      log.action,
      log.entityType,
      log.entityId,
      log.summaryAr,
      log.summaryEn,
      log.reason ?? '',
    ]
      .join(' ')
      .toLowerCase()
      .includes(q);
  });
};
