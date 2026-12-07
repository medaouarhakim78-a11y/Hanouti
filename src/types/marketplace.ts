export type Language = 'ar' | 'fr' | 'en';
export type UserRole = 'customer' | 'merchant' | 'courier' | 'moderator' | 'admin' | 'super_admin';
export type AccountStatus = 'active' | 'suspended';
export type StoreApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type RegistrationApprovalStatus = 'pending' | 'approved' | 'rejected' | 'suspended';
export type CourierApprovalStatus = Exclude<RegistrationApprovalStatus, 'suspended'>;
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
  | 'local'
  | 'saver'
  | 'find'
  | 'favorites'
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
  registrationStatus?: RegistrationApprovalStatus;
  registrationDecisionReason?: string;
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
  supportsDelivery?: boolean;
  supportsPickup?: boolean;
  pickupInstructions?: string;
  pickupLeadTimeMinutes?: number;
  deliveryRadiusKm?: number;
  openingHoursText?: string;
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
  internalCode?: string;
  titleAr: string;
  titleEn: string;
  descriptionAr: string;
  descriptionEn: string;
  categoryId: string;
  priceDzd: number;
  originalPriceDzd?: number;
  purchasePriceDzd?: number;
  unitLabel?: string;
  reorderLevel?: number;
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
  offerStartsAt?: string;
  offerEndsAt?: string;
  isActive: boolean;
  moderationStatus?: ListingModerationStatus;
  moderationReason?: string;
  moderatedBy?: string;
  moderatedAt?: string;
  createdAt: string;
}

export interface ProductComparisonCatalogItem {
  id: string;
  nameAr: string;
  nameEn: string;
  brand: string;
  unitLabel: string;
  barcode?: string;
  isActive: boolean;
}

export interface ProductComparisonLink {
  productId: string;
  catalogItemId: string;
}

export interface ProductComparisonCatalog {
  items: ProductComparisonCatalogItem[];
  links: ProductComparisonLink[];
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
  findOfferId?: string;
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
  fontSize: 'normal' | 'large' | 'largest';
}

export interface NotificationItem {
  id: string;
  userId: string;
  titleAr: string;
  titleFr: string;
  titleEn: string;
  bodyAr: string;
  bodyFr: string;
  bodyEn: string;
  type: 'order' | 'message' | 'complaint' | 'find' | 'system';
  referenceId?: string;
  isRead: boolean;
  createdAt: string;
}

export interface Customer {
  id: string;
  fullName: string;
  phone: string;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt?: string | null;
}

export interface CustomerWithStats {
  id: string;
  fullName: string;
  phone: string;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
  totalPurchases: number;
  totalSpent: number;
  lastPurchaseDate?: string | null;
  invoiceCount: number;
  createdAt: string;
}

export interface Customer {
  id: string;
  fullName: string;
  phone: string;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt?: string | null;
}

export interface CustomerWithStats {
  id: string;
  fullName: string;
  phone: string;
  email?: string | null;
  address?: string | null;
  notes?: string | null;
  totalPurchases: number;
  totalSpent: number;
  lastPurchaseDate?: string | null;
  invoiceCount: number;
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

export type PurchaseInvoiceStatus = 'draft' | 'confirmed' | 'paid' | 'cancelled';
export type StockMovementType = 'in' | 'out' | 'adjustment' | 'return';
export type StockCountStatus = 'open' | 'completed' | 'cancelled';
export type StockReferenceType =
  | 'purchase'
  | 'sale'
  | 'return'
  | 'count_adjustment'
  | 'manual';

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  address: string;
  outstandingAmount: number;
  notes?: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NewSupplierInput {
  name: string;
  phone: string;
  address: string;
  outstandingAmount?: number;
  notes?: string | null;
  isActive?: boolean;
}

export interface ProductSupplierLink {
  id: string;
  productId: string;
  supplierId: string;
  isPrimary: boolean;
  supplierProductCode?: string | null;
  createdAt: string;
}

export interface PurchaseInvoice {
  id: string;
  supplierId: string;
  storeId: string;
  invoiceNumber: string;
  invoiceDate: string;
  subtotalDzd: number;
  taxDzd: number;
  totalDzd: number;
  paidDzd: number;
  remainingDzd: number;
  status: PurchaseInvoiceStatus;
  notes?: string | null;
  createdBy?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NewPurchaseInvoiceInput {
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
}

export interface PurchaseInvoiceItem {
  id: string;
  purchaseInvoiceId: string;
  productId: string;
  quantity: number;
  unitPriceDzd: number;
  lineTotalDzd: number;
  receivedQty: number;
  createdAt: string;
}

export interface StockMovement {
  id: string;
  productId: string;
  storeId: string;
  movementType: StockMovementType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  referenceType?: StockReferenceType | null;
  referenceId?: string | null;
  reason?: string | null;
  recordedBy?: string | null;
  recordedAt: string;
}

export interface StockMovementInput {
  productId: string;
  storeId: string;
  movementType: StockMovementType;
  quantityDelta: number;
  previousStock: number;
  newStock: number;
  referenceType?: StockReferenceType | null;
  referenceId?: string | null;
  reason?: string | null;
}

export interface StockCount {
  id: string;
  storeId: string;
  countDate: string;
  status: StockCountStatus;
  notes?: string | null;
  countedBy?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StockCountItem {
  id: string;
  stockCountId: string;
  productId: string;
  expectedQty: number;
  countedQty: number;
  differenceQty: number;
  varianceReason?: string | null;
  adjusted: boolean;
  adjustedBy?: string | null;
  adjustedAt?: string | null;
  createdAt: string;
}

export interface NewStockCountInput {
  storeId: string;
  notes?: string | null;
  items: Array<{
    productId: string;
    expectedQty: number;
    countedQty: number;
    varianceReason?: string | null;
  }>;
}

export type StockAlertSeverity = 'low' | 'out';

export interface StockAlert {
  productId: string;
  productTitleAr: string;
  productTitleEn: string;
  storeId: string;
  stock: number;
  reorderLevel: number;
  severity: StockAlertSeverity;
  lastMovementAt?: string | null;
}

