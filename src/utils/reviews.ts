import {
  REVIEW_EDIT_WINDOW_DAYS,
  REVIEW_MAX_ATTACHMENTS,
  REVIEW_MAX_EDITS,
  REVIEW_MAX_IMAGE_BYTES,
  type Order,
  type Review,
  type ReviewSortBy,
  type ReviewTargetType,
  type Store,
  type UserProfile,
} from '../types/marketplace';

export const ALLOWED_REVIEW_IMAGE_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);

export interface FileValidationResult {
  valid: boolean;
  errorCode?: 'invalid_type' | 'too_large';
}

export const validateReviewImageFile = (file: {
  type: string;
  size: number;
}): FileValidationResult => {
  if (!ALLOWED_REVIEW_IMAGE_TYPES.has((file.type || '').toLowerCase())) {
    return { valid: false, errorCode: 'invalid_type' };
  }
  if (file.size <= 0 || file.size > REVIEW_MAX_IMAGE_BYTES) {
    return { valid: false, errorCode: 'too_large' };
  }
  return { valid: true };
};

export interface ReviewFormValidation {
  valid: boolean;
  errorCode?: 'invalid_rating' | 'comment_too_short' | 'too_many_photos';
}

export const validateReviewForm = (
  rating: number,
  comment: string,
  attachmentCount: number
): ReviewFormValidation => {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return { valid: false, errorCode: 'invalid_rating' };
  }
  if (comment.trim().length < 3) {
    return { valid: false, errorCode: 'comment_too_short' };
  }
  if (attachmentCount > REVIEW_MAX_ATTACHMENTS) {
    return { valid: false, errorCode: 'too_many_photos' };
  }
  return { valid: true };
};

export const canEditReview = (
  review: Review,
  userId: string | null | undefined,
  nowMs: number = Date.now()
): { allowed: boolean; reason?: 'not_author' | 'not_published' | 'max_edits' | 'window_expired' } => {
  if (!userId || review.authorId !== userId) {
    return { allowed: false, reason: 'not_author' };
  }
  if (review.status !== 'published') {
    return { allowed: false, reason: 'not_published' };
  }
  if (review.editCount >= REVIEW_MAX_EDITS) {
    return { allowed: false, reason: 'max_edits' };
  }
  const createdMs = new Date(review.createdAt).getTime();
  const maxAgeMs = REVIEW_EDIT_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  if (!Number.isFinite(createdMs) || nowMs - createdMs > maxAgeMs) {
    return { allowed: false, reason: 'window_expired' };
  }
  return { allowed: true };
};

export const getEditRemainingDays = (review: Review, nowMs: number = Date.now()): number => {
  const createdMs = new Date(review.createdAt).getTime();
  if (!Number.isFinite(createdMs)) return 0;
  const expiresMs = createdMs + REVIEW_EDIT_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const diff = expiresMs - nowMs;
  if (diff <= 0) return 0;
  return Math.ceil(diff / (24 * 60 * 60 * 1000));
};

export type EligibilityReason =
  | 'auth_required'
  | 'self_store'
  | 'eligible'
  | 'already_reviewed'
  | 'pending_delivery'
  | 'no_purchase';

export interface TargetEligibility {
  canReview: boolean;
  reason: EligibilityReason;
  unreviewedDeliveredOrders: Order[];
  pendingOrders: Order[];
  existingReviews: Review[];
}

export const getTargetEligibility = ({
  targetType,
  listingId,
  storeId,
  store,
  currentUser,
  orders,
  reviews,
}: {
  targetType: ReviewTargetType;
  listingId?: string;
  storeId: string;
  store?: Store;
  currentUser: UserProfile | null;
  orders: Order[];
  reviews: Review[];
}): TargetEligibility => {
  if (!currentUser) {
    return {
      canReview: false,
      reason: 'auth_required',
      unreviewedDeliveredOrders: [],
      pendingOrders: [],
      existingReviews: [],
    };
  }

  if (store && store.ownerId === currentUser.id) {
    return {
      canReview: false,
      reason: 'self_store',
      unreviewedDeliveredOrders: [],
      pendingOrders: [],
      existingReviews: [],
    };
  }

  const matchingOrders = orders.filter((order) => {
    if (order.customerId !== currentUser.id) return false;
    return order.items.some((item) => {
      if (targetType === 'store') {
        return item.storeId === storeId;
      }
      return item.storeId === storeId && item.listingId === listingId;
    });
  });

  const deliveredOrders = matchingOrders.filter((order) => order.status === 'delivered');
  const pendingOrders = matchingOrders.filter(
    (order) => order.status !== 'delivered' && order.status !== 'cancelled'
  );

  const existingReviews = reviews.filter((review) => {
    if (review.authorId !== currentUser.id) return false;
    if (review.itemType !== targetType) return false;
    if (targetType === 'store') {
      return review.storeId === storeId;
    }
    return review.listingId === listingId;
  });

  const reviewedOrderIds = new Set(
    existingReviews.map((review) => review.orderId).filter((id): id is string => Boolean(id))
  );

  const unreviewedDeliveredOrders = deliveredOrders.filter(
    (order) => !reviewedOrderIds.has(order.id)
  );

  if (unreviewedDeliveredOrders.length > 0) {
    return {
      canReview: true,
      reason: 'eligible',
      unreviewedDeliveredOrders,
      pendingOrders,
      existingReviews,
    };
  }

  if (deliveredOrders.length > 0 && existingReviews.length > 0) {
    return {
      canReview: false,
      reason: 'already_reviewed',
      unreviewedDeliveredOrders: [],
      pendingOrders,
      existingReviews,
    };
  }

  if (pendingOrders.length > 0) {
    return {
      canReview: false,
      reason: 'pending_delivery',
      unreviewedDeliveredOrders: [],
      pendingOrders,
      existingReviews,
    };
  }

  return {
    canReview: false,
    reason: 'no_purchase',
    unreviewedDeliveredOrders: [],
    pendingOrders: [],
    existingReviews,
  };
};

export const sortAndFilterReviews = (
  reviews: Review[],
  sortBy: ReviewSortBy,
  options?: {
    onlyWithPhotos?: boolean;
    includeHiddenForUserId?: string | null;
    isAdmin?: boolean;
  }
): Review[] => {
  const { onlyWithPhotos = false, includeHiddenForUserId = null, isAdmin = false } = options ?? {};

  const visible = reviews.filter((review) => {
    const canSee =
      review.status === 'published' ||
      isAdmin ||
      (includeHiddenForUserId != null && review.authorId === includeHiddenForUserId);
    if (!canSee) return false;
    if (onlyWithPhotos && review.attachmentUrls.length === 0) return false;
    return true;
  });

  return [...visible].sort((a, b) => {
    if (sortBy === 'highest') {
      if (b.rating !== a.rating) return b.rating - a.rating;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    if (sortBy === 'lowest') {
      if (a.rating !== b.rating) return a.rating - b.rating;
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    }
    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
  });
};

export interface ReviewSummary {
  average: number;
  total: number;
  distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  withPhotosCount: number;
}

export const computeReviewSummary = (reviews: Review[]): ReviewSummary => {
  const published = reviews.filter((review) => review.status === 'published');
  const distribution: Record<1 | 2 | 3 | 4 | 5, number> = {
    1: 0,
    2: 0,
    3: 0,
    4: 0,
    5: 0,
  };

  let sum = 0;
  let withPhotosCount = 0;

  for (const review of published) {
    const clamped = Math.min(5, Math.max(1, Math.round(review.rating))) as 1 | 2 | 3 | 4 | 5;
    distribution[clamped] += 1;
    sum += review.rating;
    if (review.attachmentUrls.length > 0) {
      withPhotosCount += 1;
    }
  }

  const total = published.length;
  const average = total > 0 ? Math.round((sum / total) * 10) / 10 : 0;

  return {
    average,
    total,
    distribution,
    withPhotosCount,
  };
};
