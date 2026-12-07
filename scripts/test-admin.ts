import type {
  AdminAuditLog,
  CategoryRecord,
  Complaint,
  Listing,
  Order,
  ReviewReport,
  Store,
  UserProfile,
} from '../src/types/marketplace';
import {
  canAccessAdminDashboard,
  canChangeTargetRole,
  canManageTargetAccountStatus,
  computeAdminPlatformStats,
  filterAdminListings,
  filterAdminCouriers,
  filterAdminStores,
  filterAdminUsers,
  filterAuditLogs,
  isActiveAccount,
  isAdminRole,
  isSuperAdminRole,
  normalizeCategorySlug,
  validateCategoryInput,
  validateAdminOrderStatusChange,
  validateCourierDecision,
  validateListingModeration,
  validateStoreDecision,
} from '../src/utils/admin';

function assert(condition: boolean, message: string): void {
  if (!condition) {
    throw new Error(`Assertion failed: ${message}`);
  }
}

function assertEqual<T>(actual: T, expected: T, message: string): void {
  if (actual !== expected) {
    throw new Error(`${message} (expected=${String(expected)}, actual=${String(actual)})`);
  }
}

const superAdmin: UserProfile = {
  id: 'sa-1',
  role: 'super_admin',
  accountStatus: 'active',
  fullName: 'مدير المنصة العام',
  email: 'owner@hanouti.test',
  phone: '0550000000',
  wilaya: '02 - الشلف',
  commune: 'الشلف وسط',
  createdAt: '2026-11-01T10:00:00Z',
};

const adminUser: UserProfile = {
  id: 'ad-1',
  role: 'admin',
  accountStatus: 'active',
  fullName: 'مشرف العمليات',
  email: 'ops@hanouti.test',
  phone: '0550000001',
  wilaya: '02 - الشلف',
  commune: 'الشلف وسط',
  createdAt: '2026-11-05T10:00:00Z',
};

const suspendedAdmin: UserProfile = {
  ...adminUser,
  id: 'ad-2',
  accountStatus: 'suspended',
  suspensionReason: 'مخالفة إدارية',
};

const customer: UserProfile = {
  id: 'cu-1',
  role: 'customer',
  accountStatus: 'active',
  fullName: 'أمين الشلفي',
  email: 'amine@hanouti.test',
  phone: '0554000002',
  wilaya: '02 - الشلف',
  commune: 'الشطية',
  createdAt: '2026-12-02T09:00:00Z',
};

const merchant: UserProfile = {
  id: 'me-1',
  role: 'merchant',
  accountStatus: 'active',
  fullName: 'تاجر تنس',
  email: 'merchant@hanouti.test',
  phone: '0661000003',
  wilaya: '02 - الشلف',
  commune: 'تنس',
  storeId: 'st-1',
  createdAt: '2026-12-01T10:00:00Z',
};

const courier: UserProfile = {
  id: 'co-1',
  role: 'courier',
  accountStatus: 'active',
  fullName: 'مندوب وادي سلي',
  email: 'courier@hanouti.test',
  phone: '0770000004',
  wilaya: '02 - الشلف',
  commune: 'وادي سلي',
  createdAt: '2026-12-02T11:00:00Z',
  registrationStatus: 'pending',
};

// 1. RBAC & Dashboard Access Guards
assert(isAdminRole(superAdmin.role), 'super_admin is admin role');
assert(isAdminRole(adminUser.role), 'admin is admin role');
assert(!isAdminRole(customer.role), 'customer is not admin role');
assert(!isAdminRole(merchant.role), 'merchant is not admin role');
assert(!isAdminRole(courier.role), 'courier is not admin role');
assert(isSuperAdminRole(superAdmin.role) && !isSuperAdminRole(adminUser.role), 'strict super_admin check');

assert(canAccessAdminDashboard(superAdmin), 'active super_admin allowed');
assert(canAccessAdminDashboard(adminUser), 'active admin allowed');
assert(!canAccessAdminDashboard(suspendedAdmin), 'suspended admin blocked');
assert(!canAccessAdminDashboard(customer), 'customer blocked');
assert(!canAccessAdminDashboard(merchant), 'merchant blocked');
assert(!canAccessAdminDashboard(courier), 'courier blocked');
assert(!canAccessAdminDashboard(null), 'guest blocked');
assert(!isActiveAccount(suspendedAdmin), 'suspended account inactive');

// 2. Account Suspension & Role Change Protections
const selfSuspend = canManageTargetAccountStatus(adminUser, adminUser, 'suspended');
assert(!selfSuspend.allowed && selfSuspend.errorCode === 'self_suspend', 'block self suspend');

const adminSuspendSuper = canManageTargetAccountStatus(adminUser, superAdmin, 'suspended');
assert(!adminSuspendSuper.allowed && adminSuspendSuper.errorCode === 'requires_super_admin', 'regular admin cannot suspend super_admin');

const adminSuspendCustomer = canManageTargetAccountStatus(adminUser, customer, 'suspended');
assert(adminSuspendCustomer.allowed, 'regular admin can suspend customer');

const adminPromote = canChangeTargetRole(adminUser, customer, 'admin', 1);
assert(!adminPromote.allowed && adminPromote.errorCode === 'requires_super_admin', 'regular admin cannot elevate roles');

const demoteLastSuper = canChangeTargetRole(superAdmin, superAdmin, 'admin', 1);
assert(!demoteLastSuper.allowed && demoteLastSuper.errorCode === 'last_super_admin', 'cannot demote last active super_admin');

const demoteWhenTwoExist = canChangeTargetRole(superAdmin, superAdmin, 'admin', 2);
assert(demoteWhenTwoExist.allowed, 'can demote when >=2 active super_admins exist');

// 3. Decision & Category Validations
assert(!validateStoreDecision('rejected', '  ').valid, 'store rejection requires reason');
assert(validateStoreDecision('rejected', 'وثائق غير مكتملة').valid, 'valid store rejection reason');
assert(validateStoreDecision('approved', '').valid, 'store approval allows optional note');
assert(!validateCourierDecision('rejected', '  ').valid, 'courier rejection requires a reason');
assert(validateCourierDecision('rejected', 'بيانات ناقصة').valid, 'courier rejection accepts a reason');
assert(validateCourierDecision('approved', '').valid, 'courier approval reason is optional');
assert(
  validateAdminOrderStatusChange('new', 'confirmed', '').valid,
  'allow a normal initial order transition without a reason'
);
assert(
  !validateAdminOrderStatusChange('confirmed', 'delivered', '').valid,
  'require a reason for a skipped order transition'
);
assert(
  validateAdminOrderStatusChange('confirmed', 'delivered', 'Customer confirmed receipt').valid,
  'allow an exceptional order transition when a reason is recorded'
);
assert(
  !validateAdminOrderStatusChange('ready', 'ready', '').valid,
  'reject an unchanged order status'
);
assertEqual(
  filterAdminCouriers([customer, courier], 'courier@hanouti.test', 'pending').length,
  1,
  'filter courier applications by email and pending status'
);

assert(!validateListingModeration('hidden', 'ab').valid, 'listing hide requires >= 3 chars');
assert(validateListingModeration('hidden', 'صورة مخالفة').valid, 'valid listing hide reason');

assertEqual(normalizeCategorySlug('  Olive Oil & Honey! '), 'olive-oil-honey', 'slug normalization');
assert(!validateCategoryInput({ id: 'all', nameAr: 'الكل', nameEn: 'All', scope: 'all' }).valid, 'reject reserved all slug');
assert(!validateCategoryInput({ id: 'oil', nameAr: ' ', nameEn: 'Oil', scope: 'product' }).valid, 'require Arabic name');
assert(validateCategoryInput({ id: 'olive-oil', nameAr: 'زيت الزيتون', nameEn: 'Olive Oil', scope: 'product' }).valid, 'valid category input');

// 4. Timeframe Stats & Filters
const sampleStores: Store[] = [
  {
    id: 'st-1',
    ownerId: 'me-1',
    nameAr: 'متجر تنس',
    nameEn: 'Tenes Shop',
    descriptionAr: '',
    descriptionEn: '',
    categoryId: 'produce',
    wilaya: '02 - الشلف',
    commune: 'تنس',
    address: 'الوسط',
    phone: '0661000003',
    coverImage: '',
    rating: 4.8,
    reviewCount: 4,
    isVerified: false,
    isPopular: false,
    isActive: false,
    approvalStatus: 'pending',
    createdAt: '2026-12-01T10:00:00Z',
  },
];

const sampleListings: Listing[] = [
  {
    id: 'ls-1',
    storeId: 'st-1',
    type: 'product',
    titleAr: 'زيت زيتون',
    titleEn: 'Olive Oil',
    descriptionAr: '',
    descriptionEn: '',
    categoryId: 'produce',
    priceDzd: 1800,
    stock: 10,
    commune: 'تنس',
    wilaya: '02 - الشلف',
    imageUrl: '',
    rating: 0,
    reviewCount: 0,
    isFeatured: false,
    isSpecialOffer: false,
    isActive: false,
    moderationStatus: 'hidden',
    createdAt: '2026-12-02T12:00:00Z',
  },
];

const sampleOrders: Order[] = [
  {
    id: 'HNT-2026-1001',
    customerId: 'cu-1',
    customerName: 'أمين الشلفي',
    customerPhone: '0554000002',
    wilaya: '02 - الشلف',
    commune: 'الشطية',
    deliveryAddress: 'حي النصر',
    subtotalDzd: 3600,
    deliveryFeeDzd: 300,
    totalDzd: 3900,
    paymentMethod: 'cash_on_delivery',
    status: 'delivered',
    items: [],
    createdAt: '2026-12-02T14:00:00Z',
  },
  {
    id: 'HNT-2026-1002',
    customerId: 'cu-1',
    customerName: 'أمين الشلفي',
    customerPhone: '0554000002',
    wilaya: '02 - الشلف',
    commune: 'الشطية',
    deliveryAddress: 'حي النصر',
    subtotalDzd: 2000,
    deliveryFeeDzd: 300,
    totalDzd: 2300,
    paymentMethod: 'cash_on_delivery',
    status: 'cancelled',
    items: [],
    createdAt: '2026-11-10T10:00:00Z',
  },
];

const sampleReports: ReviewReport[] = [
  {
    id: 'rep-1',
    reviewId: 'rev-1',
    reporterId: 'cu-1',
    reporterName: 'أمين',
    reason: 'spam',
    details: '',
    status: 'pending',
    createdAt: '2026-12-02T15:00:00Z',
  },
];

const sampleComplaints: Complaint[] = [
  {
    trackingCode: 'CMP-1',
    reporterName: 'أمين',
    reporterEmail: 'amine@hanouti.test',
    category: 'order',
    subject: 'تأخر التسليم',
    details: 'تفاصيل',
    status: 'submitted',
    createdAt: '2026-12-02T16:00:00Z',
  },
];

const sampleCategories: CategoryRecord[] = [
  {
    id: 'produce',
    nameAr: 'منتجات',
    nameFr: 'Produits',
    nameEn: 'Produce',
    scope: 'product',
    isActive: true,
    sortOrder: 1,
  },
];

const stats7d = computeAdminPlatformStats({
  profiles: [superAdmin, adminUser, suspendedAdmin, customer, merchant, courier],
  stores: sampleStores,
  listings: sampleListings,
  orders: sampleOrders,
  reviewReports: sampleReports,
  complaints: sampleComplaints,
  categories: sampleCategories,
  range: '7d',
  now: new Date('2026-12-03T00:00:00Z'),
});

assertEqual(stats7d.ordersTotal, 1, '7d filter includes only Dec 2 order');
assertEqual(stats7d.grossSalesDzd, 3900, '7d gross sales matches non-cancelled order');
assertEqual(stats7d.storesPending, 1, 'pending store counter');
assertEqual(stats7d.listingsHiddenOrRejected, 1, 'hidden listing counter');
assertEqual(stats7d.pendingReviewReports, 1, 'pending reports counter');
assertEqual(stats7d.openComplaints, 1, 'open complaints counter');
assertEqual(stats7d.categoriesActive, 1, 'active categories counter');

const statsAll = computeAdminPlatformStats({
  profiles: [superAdmin, adminUser, suspendedAdmin, customer, merchant, courier],
  stores: sampleStores,
  listings: sampleListings,
  orders: sampleOrders,
  reviewReports: sampleReports,
  complaints: sampleComplaints,
  categories: sampleCategories,
  range: 'all',
});
assertEqual(statsAll.ordersTotal, 2, 'all-time filter includes both orders');
assertEqual(statsAll.ordersCancelled, 1, 'cancelled order count');

// 5. Search Filters
assertEqual(filterAdminUsers([customer, merchant], 'شطية', 'all', 'all').length, 1, 'user commune search');
assertEqual(filterAdminStores(sampleStores, 'تنس', 'pending').length, 1, 'store filter by pending');
assertEqual(filterAdminListings(sampleListings, sampleStores, 'زيت', 'product', 'hidden').length, 1, 'listing filter');

const sampleLogs: AdminAuditLog[] = [
  {
    id: 'log-1',
    actorName: 'مدير المنصة العام',
    actorRole: 'super_admin',
    action: 'review_store_approved',
    entityType: 'store',
    entityId: 'st-1',
    summaryAr: 'اعتماد متجر',
    summaryEn: 'Approved store',
    createdAt: '2026-12-02T12:00:00Z',
  },
];
assertEqual(filterAuditLogs(sampleLogs, 'متجر', 'store').length, 1, 'audit log filter');

console.log('ALL ADMIN RBAC & DASHBOARD UNIT TESTS PASSED');
