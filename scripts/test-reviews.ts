import type { Order, Review, Store, UserProfile } from '../src/types/marketplace';
import {
  canEditReview,
  computeReviewSummary,
  getEditRemainingDays,
  getTargetEligibility,
  sortAndFilterReviews,
  validateReviewForm,
  validateReviewImageFile,
} from '../src/utils/reviews';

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

const customer: UserProfile = {
  id: 'cust-1',
  role: 'customer',
  fullName: 'أمين بن علي',
  email: 'amine@chlef.dz',
  phone: '0554000001',
  wilaya: '02 - الشلف',
  commune: 'الشلف وسط',
  createdAt: '2026-11-01T10:00:00Z',
};

const merchant: UserProfile = {
  id: 'merch-1',
  role: 'merchant',
  fullName: 'كريم بوزيان',
  email: 'karim@chlef.dz',
  phone: '0661000002',
  wilaya: '02 - الشلف',
  commune: 'تنس',
  storeId: 'store-1',
  createdAt: '2026-11-01T10:00:00Z',
};

const store: Store = {
  id: 'store-1',
  ownerId: 'merch-1',
  nameAr: 'دار تنس',
  nameEn: 'Dar Tenes',
  descriptionAr: '',
  descriptionEn: '',
  categoryId: 'crafts',
  wilaya: '02 - الشلف',
  commune: 'تنس',
  address: 'تنس',
  phone: '0661000002',
  coverImage: '',
  rating: 0,
  reviewCount: 0,
  isVerified: true,
  isPopular: true,
  isActive: true,
  createdAt: '2026-11-01T10:00:00Z',
};

const deliveredOrder: Order = {
  id: 'HNT-DEL-1',
  customerId: 'cust-1',
  customerName: 'أمين',
  customerPhone: '0554000001',
  wilaya: '02 - الشلف',
  commune: 'الشلف وسط',
  deliveryAddress: 'حي بن سونة',
  items: [
    {
      listingId: 'prod-1',
      storeId: 'store-1',
      titleAr: 'طقم خزف',
      titleEn: 'Ceramic Set',
      unitPriceDzd: 5000,
      quantity: 1,
    },
  ],
  subtotalDzd: 5000,
  deliveryFeeDzd: 300,
  totalDzd: 5300,
  paymentMethod: 'cash_on_delivery',
  status: 'delivered',
  deliveredAt: '2026-11-28T10:00:00Z',
  createdAt: '2026-11-27T10:00:00Z',
};

const secondDeliveredOrder: Order = {
  ...deliveredOrder,
  id: 'HNT-DEL-2',
  createdAt: '2026-12-01T10:00:00Z',
};

const pendingOrder: Order = {
  ...deliveredOrder,
  id: 'HNT-PEND-1',
  status: 'preparing',
};

const otherCustomerOrder: Order = {
  ...deliveredOrder,
  id: 'HNT-OTHER-1',
  customerId: 'cust-999',
};

// 1. Auth required
const authCheck = getTargetEligibility({
  targetType: 'product',
  listingId: 'prod-1',
  storeId: 'store-1',
  store,
  currentUser: null,
  orders: [deliveredOrder],
  reviews: [],
});
assertEqual(authCheck.canReview, false, 'Anonymous user cannot review');
assertEqual(authCheck.reason, 'auth_required', 'Anonymous reason');

// 2. Merchant self-review blocked
const selfCheck = getTargetEligibility({
  targetType: 'store',
  storeId: 'store-1',
  store,
  currentUser: merchant,
  orders: [{ ...deliveredOrder, customerId: 'merch-1' }],
  reviews: [],
});
assertEqual(selfCheck.canReview, false, 'Merchant cannot self-review');
assertEqual(selfCheck.reason, 'self_store', 'Self-store reason');

// 3. Pending (non-delivered) order rejected
const pendingCheck = getTargetEligibility({
  targetType: 'product',
  listingId: 'prod-1',
  storeId: 'store-1',
  store,
  currentUser: customer,
  orders: [pendingOrder, otherCustomerOrder],
  reviews: [],
});
assertEqual(pendingCheck.canReview, false, 'Non-delivered order cannot review');
assertEqual(pendingCheck.reason, 'pending_delivery', 'Pending delivery reason');

// 4. Delivered order belonging to customer allowed (product & store)
const eligibleProduct = getTargetEligibility({
  targetType: 'product',
  listingId: 'prod-1',
  storeId: 'store-1',
  store,
  currentUser: customer,
  orders: [deliveredOrder],
  reviews: [],
});
assertEqual(eligibleProduct.canReview, true, 'Delivered customer order can review product');
assertEqual(eligibleProduct.unreviewedDeliveredOrders.length, 1, 'One unreviewed order');

const eligibleStore = getTargetEligibility({
  targetType: 'store',
  storeId: 'store-1',
  store,
  currentUser: customer,
  orders: [deliveredOrder],
  reviews: [],
});
assertEqual(eligibleStore.canReview, true, 'Delivered customer order can rate store directly');

// 5. Duplicate per delivered order blocked, second delivered order allowed
const nowMs = new Date('2026-12-03T10:00:00Z').getTime();
const existingReview: Review = {
  id: 'rev-1',
  itemType: 'product',
  listingId: 'prod-1',
  storeId: 'store-1',
  orderId: 'HNT-DEL-1',
  authorId: 'cust-1',
  authorName: 'أمين بن علي',
  rating: 5,
  comment: 'منتج ممتاز جداً وتوصيل سريع في الشلف.',
  isVerifiedPurchase: true,
  attachmentUrls: ['https://example.supabase.co/storage/v1/object/public/hanouti-reviews/cust-1/1.jpg'],
  status: 'published',
  editCount: 0,
  createdAt: '2026-12-01T10:00:00Z',
};

const dupBlocked = getTargetEligibility({
  targetType: 'product',
  listingId: 'prod-1',
  storeId: 'store-1',
  store,
  currentUser: customer,
  orders: [deliveredOrder],
  reviews: [existingReview],
});
assertEqual(dupBlocked.canReview, false, 'Duplicate product review on same order blocked');
assertEqual(dupBlocked.reason, 'already_reviewed', 'Already reviewed reason');

const secondOrderAllowed = getTargetEligibility({
  targetType: 'product',
  listingId: 'prod-1',
  storeId: 'store-1',
  store,
  currentUser: customer,
  orders: [deliveredOrder, secondDeliveredOrder],
  reviews: [existingReview],
});
assertEqual(secondOrderAllowed.canReview, true, 'Second delivered order allows another review');
assertEqual(
  secondOrderAllowed.unreviewedDeliveredOrders[0]?.id,
  'HNT-DEL-2',
  'Only unreviewed order returned'
);

// 6. Edit policy: 7 days & max 3 edits
assertEqual(canEditReview(existingReview, 'cust-1', nowMs).allowed, true, 'Author within 7d/<3 edits can edit');
assertEqual(getEditRemainingDays(existingReview, nowMs), 5, 'Remaining edit days computed accurately');
assertEqual(canEditReview(existingReview, 'other-user', nowMs).reason, 'not_author', 'Non-author blocked');
assertEqual(
  canEditReview({ ...existingReview, editCount: 3 }, 'cust-1', nowMs).reason,
  'max_edits',
  'Max 3 edits enforced'
);
assertEqual(
  canEditReview(
    { ...existingReview, createdAt: '2026-11-20T10:00:00Z' },
    'cust-1',
    nowMs
  ).reason,
  'window_expired',
  '7-day window expiration enforced'
);
assertEqual(
  canEditReview({ ...existingReview, status: 'hidden' }, 'cust-1', nowMs).reason,
  'not_published',
  'Hidden review cannot be edited by author'
);

// 7. Image & form validation
assertEqual(validateReviewImageFile({ type: 'image/jpeg', size: 1024 * 1024 }).valid, true, 'JPEG 1MB valid');
assertEqual(validateReviewImageFile({ type: 'application/pdf', size: 1024 }).errorCode, 'invalid_type', 'PDF rejected');
assertEqual(validateReviewImageFile({ type: 'image/png', size: 6 * 1024 * 1024 }).errorCode, 'too_large', '6MB rejected');
assertEqual(validateReviewForm(5, 'ok', 0).errorCode, 'comment_too_short', 'Short comment rejected');
assertEqual(validateReviewForm(6, 'تعليق جيد', 0).errorCode, 'invalid_rating', 'Rating > 5 rejected');
assertEqual(validateReviewForm(4, 'تعليق ممتاز', 4).errorCode, 'too_many_photos', '>3 photos rejected');

// 8. Sorting, photo filtering, hidden moderation, and summary calculation
const rev2: Review = {
  ...existingReview,
  id: 'rev-2',
  rating: 3,
  attachmentUrls: [],
  createdAt: '2026-12-03T09:00:00Z',
};
const revHidden: Review = {
  ...existingReview,
  id: 'rev-hidden',
  rating: 1,
  status: 'hidden',
  createdAt: '2026-12-03T10:00:00Z',
};

const allReviews = [existingReview, rev2, revHidden];
const newestSorted = sortAndFilterReviews(allReviews, 'newest');
assertEqual(newestSorted.length, 2, 'Hidden review excluded for public viewers');
assertEqual(newestSorted[0].id, 'rev-2', 'Newest sorting works');

const highestSorted = sortAndFilterReviews(allReviews, 'highest');
assertEqual(highestSorted[0].id, 'rev-1', 'Highest rating sorting works');

const photosOnly = sortAndFilterReviews(allReviews, 'newest', { onlyWithPhotos: true });
assertEqual(photosOnly.length, 1, 'Photo-only filter works');
assertEqual(photosOnly[0].id, 'rev-1', 'Photo-only returns review with image');

const adminVisible = sortAndFilterReviews(allReviews, 'newest', { isAdmin: true });
assertEqual(adminVisible.length, 3, 'Admin sees hidden reviews for moderation');

const sum = computeReviewSummary(allReviews);
assertEqual(sum.total, 2, 'Summary counts published reviews only');
assertEqual(sum.average, 4.0, 'Summary computes exact published average');
assertEqual(sum.withPhotosCount, 1, 'Summary counts photo reviews');

const emptySum = computeReviewSummary([]);
assertEqual(emptySum.average, 0, 'Empty summary returns 0.0 not 5.0');
assertEqual(emptySum.total, 0, 'Empty summary total is 0');

console.log('ALL PHASE 7 REVIEW & TRUST TESTS PASSED (100%)');
