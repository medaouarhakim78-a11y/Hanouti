export type Language = 'ar' | 'fr' | 'en';
export type UserRole = 'customer' | 'merchant' | 'courier' | 'admin' | 'super_admin';
export type AccountStatus = 'active' | 'suspended';
export type StoreApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type ListingModerationStatus = 'pending' | 'approved' | 'hidden' | 'rejected';
export type ListingType = 'product' | 'service';
export type CategoryScope = 'all' | 'product' | 'service';
export type ServiceMode = 'on_site' | 'in_store' | 'remote';
export type CatalogSortBy = 'newest' | 'price_asc' | 'price_desc' | 'rating';
export type PriceRangeFilter = 'all' | 'under_2000' | '2000_10000' | 'over_10000' | 'custom';
export type AdminTimeRange = 'all' | 'today' | '7d' | '30d' | '90d';
export type OrderStatus =
  | 'new'
  | 'pending'
  | 'confirmed'
  | 'preparing'
  | 'ready'
  | 'shipped'
  | 'delivered'
  | 'cancelled';
export type ComplaintStatus = 'submitted' | 'under_review' | 'resolved';
export type VehicleType = 'motorcycle' | 'car' | 'van' | 'bicycle';

export type ActivePage =
  | 'home'
  | 'product'
  | 'storefront'
  | 'checkout'
  | 'account'
  | 'merchant-dashboard'
  | 'courier-dashboard'
  | 'messages'
  | 'notifications'
  | 'complaints'
  | 'settings'
  | 'admin';

export interface GeoCoordinates {
  lat: number;
  lng: number;
}

export interface UserProfile {
  id: string;
  role: UserRole;
  accountStatus?: AccountStatus;
  suspensionReason?: string;
  suspendedAt?: string;
  suspendedBy?: string;
  fullName: string;
  email: string;
  password?: string;
  phone: string;
  wilaya: string;
  commune: string;
  storeId?: string;
  vehicleType?: VehicleType;
  isAvailable?: boolean;
  savedLatitude?: number;
  savedLongitude?: number;
  savedAddress?: string;
  locationConsentAt?: string;
  createdAt: string;
}

export interface CategoryRecord {
  id: string;
  nameAr: string;
  nameFr: string;
  nameEn: string;
  scope: CategoryScope;
  isActive: boolean;
  sortOrder: number;
  createdAt?: string;
  updatedAt?: string;
}

export type AuditEntityType =
  | 'user'
  | 'store'
  | 'product'
  | 'service'
  | 'order'
  | 'review'
  | 'review_report'
  | 'category'
  | 'complaint'
  | 'system';

export interface AdminAuditLog {
  id: string;
  actorId?: string;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: AuditEntityType;
  entityId: string;
  summaryAr: string;
  summaryEn: string;
  reason?: string;
  beforeState?: Record<string, unknown> | null;
  afterState?: Record<string, unknown> | null;
  createdAt: string;
}

export interface AdminPlatformStats {
  customersTotal: number;
  customersSuspended: number;
  merchantsTotal: number;
  couriersTotal: number;
  adminsTotal: number;
  storesTotal: number;
  storesPending: number;
  storesApproved: number;
  storesSuspendedOrRejected: number;
  productsTotal: number;
  servicesTotal: number;
  listingsHiddenOrRejected: number;
  ordersTotal: number;
  ordersDelivered: number;
  ordersCancelled: number;
  ordersActive: number;
  grossSalesDzd: number;
  deliveredSalesDzd: number;
  pendingReviewReports: number;
  openComplaints: number;
  categoriesActive: number;
}

export interface CourierSummary {
  id: string;
  fullName: string;
  phone: string;
  wilaya: string;
  commune: string;
  vehicleType: VehicleType;
  isAvailable: boolean;
}

export interface Store {
  id: string;
  ownerId: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  categoryId: string;
  wilaya: string;
  commune: string;
  address: string;
  phone: string;
  latitude?: number;
  longitude?: number;
  locationUpdatedAt?: string;
  coverImage: string;
  rating: number;
  reviewCount: number;
  isVerified: boolean;
  isPopular: boolean;
  isActive: boolean;
  approvalStatus?: StoreApprovalStatus;
  decisionReason?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface NearbyStoreResult {
  store: Store;
  distanceKm: number;
}

export type IllustrationKey =
  | 'honey'
  | 'dates'
  | 'solar'
  | 'tailoring'
  | 'textile'
  | 'courier';

export interface Listing {
  id: string;
  storeId: string;
  type: ListingType;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  categoryId: string;
  priceDzd: number;
  originalPriceDzd?: number;
  stock: number;
  imageUrl?: string;
  illustrationKey?: IllustrationKey;
  serviceMode?: ServiceMode;
  durationLabel?: string;
  wilaya: string;
  commune: string;
  rating: number;
  reviewCount: number;
  isFeatured: boolean;
  isSpecialOffer: boolean;
  isActive: boolean;
  moderationStatus?: ListingModerationStatus;
  moderationReason?: string;
  moderatedBy?: string;
  moderatedAt?: string;
  createdAt: string;
}

export interface ListingFilters {
  searchQuery: string;
  categoryId: string;
  type: 'all' | ListingType;
  wilaya: string;
  commune: string;
  sortBy: CatalogSortBy;
}

export interface CartItem {
  listingId: string;
  quantity: number;
}

export interface OrderItem {
  listingId: string;
  storeId: string;
  titleAr: string;
  titleEn: string;
  unitPriceDzd: number;
  quantity: number;
}

export interface Order {
  id: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  wilaya: string;
  commune: string;
  deliveryAddress: string;
  deliveryLatitude?: number;
  deliveryLongitude?: number;
  notes?: string;
  items: OrderItem[];
  subtotalDzd: number;
  deliveryFeeDzd: number;
  totalDzd: number;
  paymentMethod: 'cash_on_delivery';
  status: OrderStatus;
  courierId?: string;
  courierName?: string;
  courierPhone?: string;
  assignedBy?: string;
  assignedAt?: string;
  pickedUpAt?: string;
  deliveredAt?: string;
  createdAt: string;
}

export type ReviewTargetType = ListingType | 'store';
export type ReviewStatus = 'published' | 'hidden' | 'removed';
export type ReviewSortBy = 'newest' | 'highest' | 'lowest';
export type ReviewReportReason = 'fake' | 'spam' | 'offensive' | 'irrelevant' | 'other';
export type ReviewReportStatus = 'pending' | 'reviewed' | 'dismissed' | 'action_taken';

export const REVIEW_EDIT_WINDOW_DAYS = 7;
export const REVIEW_MAX_EDITS = 3;
export const REVIEW_MAX_ATTACHMENTS = 3;
export const REVIEW_MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export interface Review {
  id: string;
  itemType: ReviewTargetType;
  listingId?: string;
  storeId: string;
  orderId?: string;
  authorId: string;
  authorName: string;
  rating: number;
  comment: string;
  isVerifiedPurchase: boolean;
  attachmentUrls: string[];
  status: ReviewStatus;
  editCount: number;
  editedAt?: string;
  moderationNote?: string;
  moderatedBy?: string;
  moderatedAt?: string;
  createdAt: string;
  updatedAt?: string;
}

export interface ReviewReport {
  id: string;
  reviewId: string;
  reporterId: string;
  reporterName: string;
  reason: ReviewReportReason;
  details: string;
  status: ReviewReportStatus;
  adminNote?: string;
  resolvedBy?: string;
  resolvedAt?: string;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  threadId?: string;
  senderId: string;
  senderRole: 'customer' | 'merchant';
  senderName: string;
  body: string;
  attachmentPath?: string;
  attachmentUrl?: string;
  attachmentMime?: string;
  attachmentSize?: number;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
}

export interface MessageThread {
  id: string;
  customerId: string;
  customerName: string;
  storeId: string;
  storeNameAr: string;
  storeNameEn: string;
  subject: string;
  listingType?: ListingType;
  listingId?: string;
  listingTitleAr?: string;
  listingTitleEn?: string;
  orderId?: string;
  messages: ChatMessage[];
  updatedAt: string;
}

export interface Complaint {
  trackingCode: string;
  userId?: string;
  reporterName: string;
  reporterEmail: string;
  orderId?: string;
  category: 'order' | 'merchant' | 'product' | 'service' | 'platform';
  subject: string;
  details: string;
  status: ComplaintStatus;
  adminNote?: string;
  createdAt: string;
}

export interface UserSettings {
  defaultWilaya: string;
  defaultCommune: string;
  orderUpdatesAlerts: boolean;
  merchantMessageAlerts: boolean;
  compactPrices: boolean;
}

export interface NotificationItem {
  id: string;
  userId: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  type: 'order' | 'message' | 'complaint' | 'system';
  referenceId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface SupabaseConnectionStatus {
  checked: boolean;
  configured: boolean;
  reachable: boolean;
  schemaReady: boolean;
  connected: boolean;
  urlHost?: string;
  error?: string;
}

