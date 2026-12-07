import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  type CategoryDefinition,
  calculateDeliveryFeeDzd,
  getLocalizedText,
  mergeMarketplaceCategories,
  translations,
} from '../i18n/translations';
import { getSupabaseClient, verifySupabaseConnection } from '../lib/supabase';
import {
  type AuthUserSummary,
  fetchAdminWorkspaceData,
  fetchAuthenticatedWorkspaceData,
  fetchCurrentUserProfile,
  fetchPublicCatalog,
  sbAdminDeleteCategory,
  sbAdminModerateListing,
  sbAdminResolveComplaint,
  sbAdminReviewCourier,
  sbAdminReviewStore,
  sbAdminSetUserRole,
  sbAdminSetUserStatus,
  sbAdminUpdateOrderStatus,
  sbAdminUpsertCategory,
  sbAssignOrderCourier,
  sbCancelCustomerOrder,
  sbClearReadNotifications,
  sbCreateListing,
  sbCreateMerchantStore,
  sbDeleteListing,
  sbDeleteNotification,
  sbDeleteReview,
  sbDismissReviewReport,
  sbFetchAdminStats,
  sbFetchThreadById,
  sbFindNearbyStores,
  sbListAvailableCouriers,
  sbMarkAllNotificationsRead,
  sbMarkNotificationRead,
  sbMarkThreadMessagesRead,
  sbModerateReview,
  sbOpenOrCreateThread,
  sbPlaceOrder,
  sbReportReview,
  sbSaveCustomerLocation,
  sbSendMessage,
  sbSignChatAttachment,
  sbSignIn,
  sbSignInWithGoogle,
  sbSignOut,
  sbRequestPasswordReset,
  sbResendSignupConfirmation,
  sbUpdatePassword,
  sbSignUpCourier,
  sbSignUpCustomer,
  sbSignUpMerchant,
  sbSubmitComplaint,
  sbSubmitReview,
  sbToggleStoreVerified,
  sbTrackComplaintByCode,
  sbUpdateCourierSettings,
  sbUpdateListing,
  sbUpdateOrderStatus,
  sbUpdateProfile,
  sbUpdateReview,
  sbUpdateStore,
  sbUploadChatImage,
  sbUploadProductImage,
  sbUploadReviewImages,
} from '../services/supabaseMarketplace';
import { createHanoutiFindOrder } from '../services/hanoutiFind';
import {
  canAccessAdminDashboard,
  canAccessModerationDashboard,
  canChangeTargetRole,
  canManageTargetAccountStatus,
  isActiveAccount,
  isAdminRole,
  isSuperAdminRole,
  validateCategoryInput,
  validateCourierDecision,
  validateListingModeration,
  validateAdminOrderStatusChange,
  validateStoreDecision,
} from '../utils/admin';
import { calculateDistanceKm, isValidCoordinates } from '../utils/geo';
import { readFavoriteListingIds, saveFavoriteListingIds } from '../utils/favorites';
import {
  isValidDzPhone,
  normalizePositiveInteger,
  sanitizeImageUrl,
  validateOrderCustomerInput,
  validatePasswordStrength,
} from '../utils/security';
import type {
  AccountStatus,
  ActivePage,
  AdminAuditLog,
  AdminPlatformStats,
  AdminTimeRange,
  CartItem,
  CatalogSortBy,
  CategoryRecord,
  CategoryScope,
  ChatMessage,
  Complaint,
  ComplaintStatus,
  CourierApprovalStatus,
  CourierSummary,
  GeoCoordinates,
  Language,
  Listing,
  ListingModerationStatus,
  ListingType,
  MessageThread,
  NearbyStoreResult,
  NotificationItem,
  Order,
  OrderStatus,
  PriceRangeFilter,
  Review,
  ReviewReport,
  ReviewReportReason,
  ReviewStatus,
  ReviewTargetType,
  ServiceMode,
  Store,
  StoreApprovalStatus,
  SupabaseConnectionStatus,
  UserProfile,
  UserRole,
  UserSettings,
  VehicleType,
} from '../types/marketplace';

const DEFAULT_SETTINGS: UserSettings = {
  defaultWilaya: '02 - الشلف',
  defaultCommune: 'الشلف وسط',
  orderUpdatesAlerts: true,
  merchantMessageAlerts: true,
  compactPrices: false,
  fontSize: 'normal',
};

const THEME_STORAGE_KEY = 'hanouti-theme';
const LANGUAGE_STORAGE_KEY = 'hanouti-language';
const USER_SETTINGS_STORAGE_PREFIX = 'hanouti-settings:v1:';

const readLanguagePreference = (): Language => {
  if (typeof window === 'undefined') return 'ar';
  try {
    const storedLanguage = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    return storedLanguage === 'fr' || storedLanguage === 'en' ? storedLanguage : 'ar';
  } catch (error) {
    console.error('Unable to read the saved language preference.', error);
    return 'ar';
  }
};

const readUserSettingsPreference = (userKey: string): UserSettings => {
  if (typeof window === 'undefined') return DEFAULT_SETTINGS;
  try {
    const rawSettings = window.localStorage.getItem(`${USER_SETTINGS_STORAGE_PREFIX}${userKey}`);
    if (!rawSettings) return DEFAULT_SETTINGS;

    const parsed: unknown = JSON.parse(rawSettings);
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      return DEFAULT_SETTINGS;
    }
    const stored = parsed as Record<string, unknown>;
    return {
      defaultWilaya:
        typeof stored.defaultWilaya === 'string'
          ? stored.defaultWilaya
          : DEFAULT_SETTINGS.defaultWilaya,
      defaultCommune:
        typeof stored.defaultCommune === 'string'
          ? stored.defaultCommune
          : DEFAULT_SETTINGS.defaultCommune,
      orderUpdatesAlerts:
        typeof stored.orderUpdatesAlerts === 'boolean'
          ? stored.orderUpdatesAlerts
          : DEFAULT_SETTINGS.orderUpdatesAlerts,
      merchantMessageAlerts:
        typeof stored.merchantMessageAlerts === 'boolean'
          ? stored.merchantMessageAlerts
          : DEFAULT_SETTINGS.merchantMessageAlerts,
      compactPrices:
        typeof stored.compactPrices === 'boolean'
          ? stored.compactPrices
          : DEFAULT_SETTINGS.compactPrices,
      fontSize:
        stored.fontSize === 'large' || stored.fontSize === 'largest'
          ? stored.fontSize
          : 'normal',
    };
  } catch (error) {
    console.error('Unable to read saved HANOUTI settings.', error);
    return DEFAULT_SETTINGS;
  }
};

const readDarkModePreference = (): boolean => {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === 'dark';
  } catch (error) {
    console.error('Unable to read the saved theme preference.', error);
    return false;
  }
};

export interface NewListingInput {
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
  isSpecialOffer: boolean;
  offerStartsAt?: string | null;
  offerEndsAt?: string | null;
  imageUrl?: string;
  isActive?: boolean;
  serviceMode?: ServiceMode;
  durationLabel?: string;
}

export interface UpdateStoreInput {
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

export interface ActionResult {
  ok: boolean;
  error?: string;
  info?: string;
}

interface MarketplaceContextValue {
  language: Language;
  t: (typeof translations)['ar'] | (typeof translations)['en'];
  toggleLanguage: () => void;
  setLanguage: (lang: Language) => void;

  supabaseStatus: SupabaseConnectionStatus;
  isLoadingData: boolean;
  catalogError: string | null;
  catalogWarnings: Array<{ source: 'reviews' | 'categories'; message: string }>;
  recheckSupabaseConnection: () => Promise<SupabaseConnectionStatus>;
  refreshData: () => Promise<void>;

  activePage: ActivePage;
  selectedListingId: string | null;
  selectedStoreId: string | null;
  selectedThreadId: string | null;
  selectedFindOfferId: string | null;
  navigateTo: (
    page: ActivePage,
    options?: {
      listingId?: string;
      storeId?: string;
      threadId?: string;
      findOfferId?: string;
      registrationRole?: 'merchant' | 'courier';
    }
  ) => void;

  searchQuery: string;
  setSearchQuery: (q: string) => void;
  localSearchQuery: string;
  setLocalSearchQuery: (q: string) => void;
  activeCategory: string;
  setActiveCategory: (cat: string) => void;
  typeFilter: 'all' | ListingType;
  setTypeFilter: (t: 'all' | ListingType) => void;
  wilayaFilter: string;
  setWilayaFilter: (w: string) => void;
  communeFilter: string;
  setCommuneFilter: (c: string) => void;
  priceRangeFilter: PriceRangeFilter;
  setPriceRangeFilter: (p: PriceRangeFilter) => void;
  minPriceInput: string;
  setMinPriceInput: (v: string) => void;
  maxPriceInput: string;
  setMaxPriceInput: (v: string) => void;
  sortBy: CatalogSortBy;
  setSortBy: (s: CatalogSortBy) => void;
  resetCatalogFilters: () => void;
  isFiltering: boolean;
  activeStores: Store[];
  activeListings: Listing[];
  filteredListings: Listing[];
  compareListingIds: string[];
  toggleCompareListing: (listingId: string) => void;
  clearComparedListings: () => void;
  favoriteListingIds: string[];
  toggleFavoriteListing: (listingId: string) => void;

  customerReferenceCoords: GeoCoordinates | null;
  setCustomerReferenceCoords: (coords: GeoCoordinates | null) => void;
  searchRadiusKm: number;
  setSearchRadiusKm: (km: number) => void;
  nearbyStores: NearbyStoreResult[];
  getStoreDistanceKm: (storeId: string) => number | null;
  saveCustomerSavedLocation: (payload: {
    wilaya: string;
    commune: string;
    address: string;
    latitude: number | null;
    longitude: number | null;
  }) => Promise<ActionResult>;
  clearCustomerSavedLocation: () => Promise<ActionResult>;

  currentUser: UserProfile | null;
  passwordRecoveryMode: boolean;
  login: (email: string, password: string) => Promise<ActionResult>;
  signInWithGoogle: () => Promise<ActionResult>;
  logout: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<ActionResult>;
  resendSignupConfirmation: (email: string) => Promise<ActionResult>;
  completePasswordRecovery: (newPassword: string) => Promise<ActionResult>;
  dismissPasswordRecovery: () => void;
  registerCustomer: (data: {
    fullName: string;
    email: string;
    password: string;
    phone: string;
    wilaya: string;
    commune: string;
    ageConfirmed: boolean;
    termsAccepted: boolean;
  }) => Promise<ActionResult>;
  registerMerchant: (data: {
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
  }) => Promise<ActionResult>;
  registerCourier: (data: {
    fullName: string;
    email: string;
    password: string;
    phone: string;
    wilaya: string;
    commune: string;
    ageConfirmed: boolean;
    termsAccepted: boolean;
    vehicleType: VehicleType;
  }) => Promise<ActionResult>;
  updateProfile: (
    patch: Partial<Pick<UserProfile, 'fullName' | 'phone' | 'wilaya' | 'commune'>>
  ) => Promise<ActionResult>;
  createMerchantStore: (payload: {
    nameAr: string;
    nameEn: string;
    categoryId: string;
    description: string;
    address: string;
    phone: string;
    wilaya: string;
    commune: string;
  }) => Promise<ActionResult>;

  stores: Store[];
  listings: Listing[];
  categories: CategoryDefinition[];
  categoryRecords: CategoryRecord[];
  cart: CartItem[];
  cartCount: number;
  cartSubtotalDzd: number;
  deliveryFeeDzd: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  addToCart: (listingId: string, qty?: number) => void;
  updateCartQty: (listingId: string, qty: number) => void;
  removeFromCart: (listingId: string) => void;
  clearCart: () => void;

  orders: Order[];
  availableCouriers: CourierSummary[];
  refreshCouriers: () => Promise<void>;
  placeOrder: (payload: {
    customerName: string;
    customerPhone: string;
    wilaya: string;
    commune: string;
    deliveryAddress: string;
    deliveryLatitude?: number;
    deliveryLongitude?: number;
    notes?: string;
  }) => Promise<{ order: Order | null; error?: string }>;
  placeFindOfferOrder: (
    offerId: string,
    payload: {
      customerName: string;
      customerPhone: string;
      wilaya: string;
      commune: string;
      deliveryAddress: string;
      deliveryLatitude?: number;
      deliveryLongitude?: number;
      notes?: string;
    }
  ) => Promise<{ order: Order | null; error?: string }>;
  updateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  assignOrderCourier: (orderId: string, courierId: string) => Promise<ActionResult>;
  cancelCustomerOrder: (orderId: string) => Promise<ActionResult>;
  updateCourierAvailabilityAndLocation: (patch: {
    isAvailable?: boolean;
    vehicleType?: VehicleType;
    wilaya?: string;
    commune?: string;
    latitude?: number | null;
    longitude?: number | null;
    consentExplicit?: boolean;
  }) => Promise<ActionResult>;

  reviews: Review[];
  reviewReports: ReviewReport[];
  uploadReviewImages: (files: File[]) => Promise<{ urls?: string[]; error?: string }>;
  submitReview: (payload: {
    itemType: ReviewTargetType;
    listingId?: string;
    storeId: string;
    orderId: string;
    rating: number;
    comment: string;
    attachmentUrls?: string[];
  }) => Promise<ActionResult>;
  editReview: (payload: {
    reviewId: string;
    rating: number;
    comment: string;
    attachmentUrls?: string[];
  }) => Promise<ActionResult>;
  reportReview: (payload: {
    reviewId: string;
    reason: ReviewReportReason;
    details?: string;
  }) => Promise<ActionResult>;
  moderateReview: (payload: {
    reviewId: string;
    status: ReviewStatus;
    moderationNote?: string;
    reportId?: string;
  }) => Promise<ActionResult>;
  dismissReviewReport: (reportId: string, adminNote?: string) => Promise<ActionResult>;
  deleteReview: (reviewId: string) => Promise<ActionResult>;

  threads: MessageThread[];
  unreadMessagesCount: number;
  realtimeConnected: boolean;
  startOrOpenThread: (
    storeId: string,
    optionsOrSubject?:
      | string
      | {
          subject?: string;
          listingType?: ListingType;
          listingId?: string;
          orderId?: string;
          targetCustomerId?: string;
        }
  ) => Promise<string | null>;
  sendMessage: (threadId: string, body: string, imageFile?: File) => Promise<ActionResult>;
  markThreadRead: (threadId: string) => Promise<void>;

  complaints: Complaint[];
  submitComplaint: (payload: {
    reporterName: string;
    reporterEmail: string;
    orderId?: string;
    category: Complaint['category'];
    subject: string;
    details: string;
  }) => Promise<Complaint | null>;
  trackComplaintByCode: (code: string) => Promise<Complaint | null>;
  updateComplaintStatus: (trackingCode: string, status: ComplaintStatus, adminNote?: string) => Promise<void>;

  notifications: NotificationItem[];
  unreadNotificationsCount: number;
  markNotificationRead: (notificationId: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
  deleteNotification: (notificationId: string) => Promise<void>;
  clearReadNotifications: () => Promise<void>;

  uploadProductImage: (file: File) => Promise<{ url?: string; error?: string }>;
  addMerchantListing: (input: NewListingInput) => Promise<boolean>;
  updateMerchantListing: (listingId: string, input: NewListingInput) => Promise<ActionResult>;
  deleteMerchantListing: (listingId: string) => Promise<void>;
  updateMerchantStore: (input: UpdateStoreInput) => Promise<ActionResult>;
  toggleStoreVerified: (storeId: string) => Promise<void>;

  adminProfiles: UserProfile[];
  adminAuditLogs: AdminAuditLog[];
  adminStats: AdminPlatformStats | null;
  adminDataStatus: 'loading' | 'ready' | 'error';
  adminDataErrors: string[];
  adminDataHasLoaded: boolean;
  adminTimeRange: AdminTimeRange;
  setAdminTimeRange: (range: AdminTimeRange) => void;
  adminSetUserStatus: (userId: string, status: AccountStatus, reason: string) => Promise<ActionResult>;
  adminSetUserRole: (userId: string, newRole: UserRole, reason: string) => Promise<ActionResult>;
  adminReviewStore: (storeId: string, decision: StoreApprovalStatus, reason: string) => Promise<ActionResult>;
  adminReviewCourier: (
    courierId: string,
    decision: CourierApprovalStatus,
    reason: string
  ) => Promise<ActionResult>;
  adminModerateListing: (
    itemType: ListingType,
    itemId: string,
    status: ListingModerationStatus,
    reason: string
  ) => Promise<ActionResult>;
  adminUpsertCategory: (payload: {
    id: string;
    nameAr: string;
    nameFr: string;
    nameEn: string;
    scope: CategoryScope;
    isActive: boolean;
    sortOrder: number;
  }) => Promise<ActionResult>;
  adminDeleteCategory: (categoryId: string) => Promise<ActionResult>;
  adminUpdateOrderStatus: (orderId: string, status: OrderStatus, reason?: string) => Promise<ActionResult>;

  settings: UserSettings;
  updateSettings: (patch: Partial<UserSettings>) => boolean;
  darkMode: boolean;
  setDarkMode: (enabled: boolean) => void;

  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const MarketplaceContext = createContext<MarketplaceContextValue | null>(null);

export const MarketplaceProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(readLanguagePreference);
  const [settings, setSettings] = useState<UserSettings>(() =>
    readUserSettingsPreference('guest')
  );
  const [settingsLoadedKey, setSettingsLoadedKey] = useState('guest');
  const [darkMode, setDarkMode] = useState<boolean>(readDarkModePreference);

  const [supabaseStatus, setSupabaseStatus] = useState<SupabaseConnectionStatus>({
    checked: false,
    configured: false,
    reachable: false,
    schemaReady: false,
    connected: false,
  });
  const [isLoadingData, setIsLoadingData] = useState<boolean>(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [catalogWarnings, setCatalogWarnings] = useState<
    Array<{ source: 'reviews' | 'categories'; message: string }>
  >([]);

  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const currentSettingsKey = currentUser?.id ?? 'guest';
  const [stores, setStores] = useState<Store[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [categoryRecords, setCategoryRecords] = useState<CategoryRecord[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [reviewReports, setReviewReports] = useState<ReviewReport[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [availableCouriers, setAvailableCouriers] = useState<CourierSummary[]>([]);
  const [threads, setThreads] = useState<MessageThread[]>([]);
  const [complaints, setComplaints] = useState<Complaint[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [adminProfiles, setAdminProfiles] = useState<UserProfile[]>([]);
  const [adminAuditLogs, setAdminAuditLogs] = useState<AdminAuditLog[]>([]);
  const [adminStats, setAdminStats] = useState<AdminPlatformStats | null>(null);
  const [adminDataStatus, setAdminDataStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [adminDataErrors, setAdminDataErrors] = useState<string[]>([]);
  const [adminDataHasLoaded, setAdminDataHasLoaded] = useState(false);
  const adminDataUserIdRef = useRef<string | null>(null);
  const [adminTimeRange, setAdminTimeRangeState] = useState<AdminTimeRange>('all');
  const [cart, setCart] = useState<CartItem[]>([]);
  const [compareListingIds, setCompareListingIds] = useState<string[]>([]);
  const [favoriteListingIds, setFavoriteListingIds] = useState<string[]>(readFavoriteListingIds);

  const [activePage, setActivePage] = useState<ActivePage>('home');
  const activePageRef = useRef<ActivePage>(activePage);
  const [selectedListingId, setSelectedListingId] = useState<string | null>(null);
  const [selectedStoreId, setSelectedStoreId] = useState<string | null>(null);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [selectedFindOfferId, setSelectedFindOfferId] = useState<string | null>(null);

  useEffect(() => {
    activePageRef.current = activePage;
  }, [activePage]);

  const [searchQuery, setSearchQuery] = useState('');
  const [localSearchQuery, setLocalSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | ListingType>('all');
  const [wilayaFilter, setWilayaFilter] = useState('all');
  const [communeFilter, setCommuneFilter] = useState('all');
  const [priceRangeFilter, setPriceRangeFilter] = useState<PriceRangeFilter>('all');
  const [minPriceInput, setMinPriceInput] = useState('');
  const [maxPriceInput, setMaxPriceInput] = useState('');
  const [sortBy, setSortBy] = useState<CatalogSortBy>('newest');

  const [customerReferenceCoords, setCustomerReferenceCoords] =
    useState<GeoCoordinates | null>(null);
  const [searchRadiusKm, setSearchRadiusKm] = useState<number>(20);
  const [postgisDistances, setPostgisDistances] = useState<Map<string, number>>(new Map());

  const [isCartOpen, setIsCartOpen] = useState(false);
  const [realtimeConnected, setRealtimeConnected] = useState(false);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const languageRef = useRef<Language>(language);
  const settingsRef = useRef<UserSettings>(settings);
  const threadsRef = useRef<MessageThread[]>(threads);

  useEffect(() => {
    languageRef.current = language;
  }, [language]);

  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  useEffect(() => {
    if (settingsLoadedKey === currentSettingsKey) return;
    const savedSettings = readUserSettingsPreference(currentSettingsKey);
    settingsRef.current = savedSettings;
    setSettings(savedSettings);
    setSettingsLoadedKey(currentSettingsKey);
  }, [currentSettingsKey, settingsLoadedKey]);

  useEffect(() => {
    threadsRef.current = threads;
  }, [threads]);

  useEffect(() => {
    const html = document.documentElement;
    html.lang = language;
    html.dir = language === 'ar' ? 'rtl' : 'ltr';
  }, [language]);

  useEffect(() => {
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light';
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, darkMode ? 'dark' : 'light');
    } catch (error) {
      console.error('Unable to save the theme preference.', error);
    }
  }, [darkMode]);

  useEffect(() => {
    document.documentElement.style.fontSize =
      settings.fontSize === 'largest' ? '20px' : settings.fontSize === 'large' ? '18px' : '';
  }, [settings.fontSize]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const showToast = useCallback((msg: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastMessage(msg);
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3500);
  }, []);

  const t = translations[language];

  const toggleFavoriteListing = useCallback(
    (listingId: string) => {
      const next = favoriteListingIds.includes(listingId)
        ? favoriteListingIds.filter((id) => id !== listingId)
        : [...favoriteListingIds, listingId];
      if (!saveFavoriteListingIds(next)) {
        showToast(
          getLocalizedText(
            language,
            'تعذر حفظ المفضلة على هذا الجهاز.',
            'Favorites could not be saved on this device.',
            'Impossible d’enregistrer les favoris sur cet appareil.'
          )
        );
        return;
      }
      setFavoriteListingIds(next);
    },
    [favoriteListingIds, language, showToast]
  );

  const toggleCompareListing = (listingId: string) => {
    const listing = listings.find((item) => item.id === listingId);
    if (!listing) {
      showToast(
        getLocalizedText(
          language,
          'تعذر العثور على هذا المنتج أو الخدمة للمقارنة.',
          'This product or service is no longer available to compare.',
          'Ce produit ou service n’est plus disponible pour la comparaison.'
        )
      );
      return;
    }

    if (compareListingIds.includes(listingId)) {
      setCompareListingIds((current) => current.filter((id) => id !== listingId));
      return;
    }

    if (compareListingIds.length >= 3) {
      showToast(
        getLocalizedText(
          language,
          'يمكنك مقارنة 3 عناصر كحد أقصى.',
          'You can compare up to 3 items.',
          'Vous pouvez comparer jusqu’à 3 articles.'
        )
      );
      return;
    }

    const firstCompared = compareListingIds
      .map((id) => listings.find((item) => item.id === id))
      .find((item) => item !== undefined);
    if (firstCompared && firstCompared.type !== listing.type) {
      showToast(
        getLocalizedText(
          language,
          'قارن المنتجات مع منتجات، والخدمات مع خدمات.',
          'Compare products with products and services with services.',
          'Comparez les produits entre eux et les services entre eux.'
        )
      );
      return;
    }

    setCompareListingIds((current) => [...current, listingId]);
    showToast(
      getLocalizedText(language, 'أُضيف للمقارنة', 'Added to comparison', 'Ajouté à la comparaison')
    );
  };

  const clearComparedListings = () => {
    setCompareListingIds([]);
  };

  const adminTimeRangeRef = useRef<AdminTimeRange>(adminTimeRange);
  useEffect(() => {
    adminTimeRangeRef.current = adminTimeRange;
  }, [adminTimeRange]);

  const categories = useMemo(
    () => mergeMarketplaceCategories(categoryRecords),
    [categoryRecords]
  );

  const loadWorkspaceAndCatalog = useCallback(
    async (authUser?: AuthUserSummary | null): Promise<UserProfile | null> => {
      let catalogLoadFailed = false;
      let catalogLoadError = '';
      let catalogDataErrors: Array<{ source: 'reviews' | 'categories'; message: string }> = [];
      let workspaceLoadFailed = false;
      let workspaceLoadError = '';
      let courierLoadFailed = false;
      let courierLoadError = '';
      let adminLoadFailed = false;
      let adminLoadError = '';
      const isSameAdminUser =
        Boolean(authUser?.id) && adminDataUserIdRef.current === authUser?.id;
      if (!isSameAdminUser) setAdminDataHasLoaded(false);
      setAdminDataStatus('loading');
      setAdminDataErrors([]);
      setCatalogError(null);
      setCatalogWarnings([]);

      try {
        const catalog = await fetchPublicCatalog();
        catalogDataErrors = catalog.errors;
        setCatalogWarnings(catalog.errors);
        setStores(catalog.stores);
        setListings(catalog.listings);
        setReviews(catalog.reviews);
        setCategoryRecords(catalog.categories);
      } catch (error) {
        catalogLoadFailed = true;
        catalogLoadError = error instanceof Error ? error.message : String(error);
        setCatalogError(catalogLoadError);
        setCatalogWarnings([]);
        console.error('Unable to load the public marketplace catalog.', error);
        showToast(
          getLocalizedText(
            languageRef.current,
            'تعذر تحميل قائمة المتاجر والمنتجات. يمكنك إعادة المحاولة.',
            'Could not load the marketplace catalog. Please try again.',
            'Impossible de charger le catalogue. Veuillez réessayer.'
          )
        );
      }

      if (!authUser?.id) {
        setCurrentUser(null);
        setOrders([]);
        setAvailableCouriers([]);
        setThreads([]);
        setComplaints([]);
        setNotifications([]);
        setReviewReports([]);
        setAdminProfiles([]);
        setAdminAuditLogs([]);
        setAdminStats(null);
        adminDataUserIdRef.current = null;
        setAdminDataHasLoaded(false);
        setAdminDataStatus('ready');
        setAdminDataErrors([]);
        return null;
      }

      let profile: UserProfile | null = null;
      try {
        profile = await fetchCurrentUserProfile(authUser.id, authUser);
      } catch (error) {
        console.error('Unable to load the current user profile.', error);
        profile = null;
      }

      if (!profile) {
        const meta = (authUser.user_metadata ?? {}) as Record<string, unknown>;
        profile = {
          id: authUser.id,
          role:
            meta.role === 'merchant'
              ? 'merchant'
              : meta.role === 'courier'
                ? 'courier'
                : 'customer',
          accountStatus: 'active',
          registrationStatus:
            meta.role === 'merchant' || meta.role === 'courier' ? 'pending' : undefined,
          fullName:
            typeof meta.full_name === 'string' && meta.full_name.trim()
              ? meta.full_name.trim()
              : (authUser.email ?? 'User').split('@')[0],
          email: authUser.email ?? '',
          phone: typeof meta.phone === 'string' ? meta.phone : '',
          wilaya:
            typeof meta.wilaya === 'string' && meta.wilaya.trim()
              ? meta.wilaya.trim()
              : '02 - الشلف',
          commune:
            typeof meta.commune === 'string' && meta.commune.trim()
              ? meta.commune.trim()
              : 'الشلف وسط',
          createdAt: new Date().toISOString(),
        };
      }

      setCurrentUser(profile);
      if (
        typeof profile.savedLatitude === 'number' &&
        typeof profile.savedLongitude === 'number'
      ) {
        setCustomerReferenceCoords((prev) =>
          prev ?? { lat: profile.savedLatitude!, lng: profile.savedLongitude! }
        );
      }

      try {
        const workspace = await fetchAuthenticatedWorkspaceData();
        setOrders(workspace.orders);
        setThreads(workspace.threads);
        setComplaints(workspace.complaints);
        setNotifications(workspace.notifications);
        setReviewReports(workspace.reviewReports);
      } catch (error) {
        workspaceLoadFailed = true;
        workspaceLoadError = error instanceof Error ? error.message : String(error);
        console.error('Unable to load the authenticated workspace.', error);
        setOrders([]);
        setThreads([]);
        setComplaints([]);
        setNotifications([]);
        setReviewReports([]);
      }

      if (profile.role === 'merchant' || isAdminRole(profile.role)) {
        try {
          const couriers = await sbListAvailableCouriers();
          setAvailableCouriers(couriers);
        } catch (error) {
          courierLoadFailed = true;
          courierLoadError = error instanceof Error ? error.message : String(error);
          console.error('Unable to load available couriers.', error);
          setAvailableCouriers([]);
        }
      } else {
        setAvailableCouriers([]);
      }

      if (canAccessAdminDashboard(profile)) {
        try {
          const adminData = await fetchAdminWorkspaceData(adminTimeRangeRef.current);
          setAdminProfiles(adminData.profiles);
          setAdminAuditLogs(adminData.auditLogs);
          setCategoryRecords(adminData.categories);
          setAdminStats(adminData.stats);
        } catch (error) {
          adminLoadFailed = true;
          adminLoadError = error instanceof Error ? error.message : String(error);
          console.error('Unable to load the admin workspace.', error);
          setAdminProfiles([]);
          setAdminAuditLogs([]);
          setAdminStats(null);
        }
      } else {
        setAdminProfiles([]);
        setAdminAuditLogs([]);
        setAdminStats(null);
        adminDataUserIdRef.current = null;
        setAdminDataHasLoaded(false);
      }

      const dashboardErrors: string[] = [];
      if (canAccessModerationDashboard(profile)) {
        const reviewLoadErrors = catalogDataErrors
          .filter((error) => error.source === 'reviews')
          .map((error) => error.message);
        if (catalogLoadFailed || reviewLoadErrors.length > 0) {
          dashboardErrors.push(
            `${getLocalizedText(
              languageRef.current,
              'تعذر تحميل بيانات المتاجر والمنتجات والتقييمات والتصنيفات.',
              'Could not load stores, listings, reviews, or categories.',
              'Impossible de charger les boutiques, annonces, avis ou catégories.'
            )} ${catalogLoadError || reviewLoadErrors.join('; ')}`
          );
        }
        if (workspaceLoadFailed) {
          dashboardErrors.push(
            `${getLocalizedText(
              languageRef.current,
              'تعذر تحميل الطلبات أو الشكاوى أو بلاغات التقييم.',
              'Could not load orders, complaints, or review reports.',
              'Impossible de charger les commandes, réclamations ou signalements.'
            )} ${workspaceLoadError}`
          );
        }
        if (canAccessAdminDashboard(profile) && courierLoadFailed) {
          dashboardErrors.push(
            `${getLocalizedText(
              languageRef.current,
              'تعذر تحميل قائمة عمال التوصيل المتاحين.',
              'Could not load available couriers.',
              'Impossible de charger les livreurs disponibles.'
            )} ${courierLoadError}`
          );
        }
        if (canAccessAdminDashboard(profile) && adminLoadFailed) {
          dashboardErrors.push(
            `${getLocalizedText(
              languageRef.current,
              'تعذر تحميل الحسابات أو سجل التدقيق أو إحصائيات الإدارة.',
              'Could not load admin accounts, audit log, or statistics.',
              'Impossible de charger les comptes admin, le journal ou les statistiques.'
            )} ${adminLoadError}`
          );
        }
      }
      setAdminDataErrors(dashboardErrors);
      setAdminDataStatus(dashboardErrors.length > 0 ? 'error' : 'ready');
      if (canAccessAdminDashboard(profile) && dashboardErrors.length === 0) {
        adminDataUserIdRef.current = profile.id;
        setAdminDataHasLoaded(true);
      }

      return profile;
    },
    []
  );

  const recheckSupabaseConnection = useCallback(async () => {
    setIsLoadingData(true);
    const status = await verifySupabaseConnection();
    setSupabaseStatus(status);

    if (status.connected) {
      const client = getSupabaseClient();
      const sessionRes = client ? await client.auth.getSession() : null;
      await loadWorkspaceAndCatalog(sessionRes?.data.session?.user ?? null);
    } else {
      setStores([]);
      setListings([]);
      setCategoryRecords([]);
      setReviews([]);
      setReviewReports([]);
      setOrders([]);
      setThreads([]);
      setComplaints([]);
      setNotifications([]);
      setAdminProfiles([]);
      setAdminAuditLogs([]);
      setAdminStats(null);
      setCatalogError(null);
      setCatalogWarnings([]);
      adminDataUserIdRef.current = null;
      setAdminDataHasLoaded(false);
      setAdminDataStatus('ready');
      setAdminDataErrors([]);
      setCurrentUser(null);
    }
    setIsLoadingData(false);
    return status;
  }, [loadWorkspaceAndCatalog]);

  const refreshData = useCallback(async () => {
    if (!supabaseStatus.connected) return;
    const client = getSupabaseClient();
    const sessionRes = client ? await client.auth.getSession() : null;
    await loadWorkspaceAndCatalog(sessionRes?.data.session?.user ?? null);
  }, [supabaseStatus.connected, loadWorkspaceAndCatalog]);

  useEffect(() => {
    void recheckSupabaseConnection();

    const client = getSupabaseClient();
    if (!client) return;

    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      const hashParams = new URLSearchParams(url.hash.replace(/^#/, ''));
      const authErrorCode =
        url.searchParams.get('error_code') ??
        hashParams.get('error_code');
      const authErrorDescription =
        url.searchParams.get('error_description') ??
        hashParams.get('error_description');

      if (authErrorCode || authErrorDescription) {
        const message = getLocalizedText(
          languageRef.current,
          'تعذر إكمال الاستعادة أو تسجيل الدخول. افتح رابطاً جديداً من البريد أو حاول الدخول باستخدام Google.',
          'The sign-in or recovery link could not be completed. Request a new email or try Google sign-in.',
          'Le lien de connexion ou de récupération n’a pas pu être utilisé. Demandez un nouveau lien ou utilisez Google.'
        );
        showToast(message);
        window.history.replaceState({}, document.title, `${url.pathname}${url.search ? url.search : ''}`);
      }
    }

    const { data: listener } = client.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryMode(true);
        setActivePage('account');
      }

      if (event === 'SIGNED_OUT' || !session?.user) {
        setPasswordRecoveryMode(false);
        setCurrentUser(null);
        setOrders([]);
        setAvailableCouriers([]);
        setThreads([]);
        setComplaints([]);
        setNotifications([]);
        setReviewReports([]);
        setAdminProfiles([]);
        setAdminAuditLogs([]);
        setAdminStats(null);
        return;
      }

      void loadWorkspaceAndCatalog(session.user).then((profile) => {
        if (event === 'SIGNED_IN' && activePageRef.current === 'account') {
          if (profile?.role === 'merchant') {
            setActivePage('merchant-dashboard');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else if (profile?.role === 'courier') {
            setActivePage('courier-dashboard');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else if (canAccessModerationDashboard(profile)) {
            setActivePage('admin');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }
        }
      });
    });

    return () => {
      listener.subscription.unsubscribe();
    };
  }, [recheckSupabaseConnection, loadWorkspaceAndCatalog]);

  // Real-time Supabase subscriptions for instant chat messages, thread updates, and notifications
  useEffect(() => {
    const client = getSupabaseClient();
    if (!client || !supabaseStatus.connected || !currentUser?.id) {
      setRealtimeConnected(false);
      return;
    }

    const userId = currentUser.id;
    let disposed = false;

    const channel = client
      .channel(`hanouti-realtime-${userId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        (payload) => {
          const row = payload.new as {
            id: string;
            thread_id: string;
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
          };
          if (!row?.id || !row?.thread_id) return;

          const hasThread = threadsRef.current.some((th) => th.id === row.thread_id);
          if (!hasThread) {
            void sbFetchThreadById(row.thread_id).then((fetched) => {
              if (disposed || !fetched) return;
              setThreads((prev) => {
                if (prev.some((th) => th.id === fetched.id)) return prev;
                return [fetched, ...prev].sort(
                  (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
                );
              });
            });
            return;
          }

          void (async () => {
            const signedUrl = row.attachment_path
              ? await sbSignChatAttachment(row.attachment_path)
              : undefined;
            if (disposed) return;

            const mappedMsg: ChatMessage = {
              id: row.id,
              threadId: row.thread_id,
              senderId: row.sender_id,
              senderRole: row.sender_role,
              senderName: row.sender_name,
              body: row.body,
              attachmentPath: row.attachment_path ?? undefined,
              attachmentUrl: signedUrl,
              attachmentMime: row.attachment_mime ?? undefined,
              attachmentSize:
                typeof row.attachment_size === 'number' ? row.attachment_size : undefined,
              isRead: Boolean(row.is_read),
              readAt: row.read_at ?? undefined,
              createdAt: row.created_at,
            };

            setThreads((prev) =>
              prev
                .map((th) => {
                  if (th.id !== row.thread_id) return th;
                  if (th.messages.some((m) => m.id === mappedMsg.id)) {
                    return th;
                  }
                  const nextMessages = [...th.messages, mappedMsg].sort(
                    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()
                  );
                  return {
                    ...th,
                    messages: nextMessages,
                    updatedAt: mappedMsg.createdAt,
                  };
                })
                .sort(
                  (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
                )
            );
          })();
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages' },
        (payload) => {
          const row = payload.new as {
            id: string;
            thread_id: string;
            is_read?: boolean;
            read_at?: string | null;
          };
          if (!row?.id || !row?.thread_id) return;
          setThreads((prev) =>
            prev.map((th) => {
              if (th.id !== row.thread_id) return th;
              return {
                ...th,
                messages: th.messages.map((m) =>
                  m.id === row.id
                    ? {
                        ...m,
                        isRead: Boolean(row.is_read),
                        readAt: row.read_at ?? m.readAt,
                      }
                    : m
                ),
              };
            })
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'message_threads' },
        (payload) => {
          const row = payload.new as { id: string };
          if (!row?.id || threadsRef.current.some((th) => th.id === row.id)) return;
          void sbFetchThreadById(row.id).then((fetched) => {
            if (disposed || !fetched) return;
            setThreads((prev) => {
              if (prev.some((th) => th.id === fetched.id)) return prev;
              return [fetched, ...prev].sort(
                (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
              );
            });
          });
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const row = payload.new as {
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
          };
          if (!row?.id) return;

          const item: NotificationItem = {
            id: row.id,
            userId: row.user_id,
            titleAr: row.title_ar,
            titleFr: row.title_fr ?? '',
            titleEn: row.title_en,
            bodyAr: row.body_ar,
            bodyFr: row.body_fr ?? '',
            bodyEn: row.body_en,
            type: row.type,
            referenceId: row.reference_id ?? undefined,
            isRead: Boolean(row.is_read),
            createdAt: row.created_at,
          };

          setNotifications((prev) => {
            if (prev.some((n) => n.id === item.id)) return prev;
            return [item, ...prev];
          });

          const activePrefs = settingsRef.current;
          const allowToast =
            item.type === 'message'
              ? activePrefs.merchantMessageAlerts
              : item.type === 'order'
                ? activePrefs.orderUpdatesAlerts
                : true;
          if (allowToast) {
            const lang = languageRef.current;
            showToast(
              lang === 'ar'
                ? item.titleAr
                : lang === 'fr'
                  ? item.titleFr || item.titleEn
                  : item.titleEn
            );
          }
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const row = payload.new as { id: string; is_read: boolean };
          if (!row?.id) return;
          setNotifications((prev) =>
            prev.map((n) => (n.id === row.id ? { ...n, isRead: Boolean(row.is_read) } : n))
          );
        }
      )
      .on(
        'postgres_changes',
        {
          event: 'DELETE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          const oldRow = payload.old as { id?: string };
          if (!oldRow?.id) return;
          setNotifications((prev) => prev.filter((n) => n.id !== oldRow.id));
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'reviews' },
        () => {
          void fetchPublicCatalog()
            .then((catalog) => {
              if (disposed) return;
              setStores(catalog.stores);
              setListings(catalog.listings);
              setReviews(catalog.reviews);
            })
            .catch(() => {});
        }
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'review_reports' },
        () => {
          void fetchAuthenticatedWorkspaceData()
            .then((workspace) => {
              if (disposed) return;
              setReviewReports(workspace.reviewReports);
            })
            .catch(() => {});
        }
      )
      .subscribe((status) => {
        if (disposed) return;
        setRealtimeConnected(status === 'SUBSCRIBED');
      });

    return () => {
      disposed = true;
      setRealtimeConnected(false);
      void client.removeChannel(channel);
    };
  }, [supabaseStatus.connected, currentUser?.id, showToast]);

  // Sync independent product/service/storefront/admin pages with URL hash for direct navigation & back button
  useEffect(() => {
    const applyHashRoute = () => {
      const raw = window.location.hash.replace(/^#/, '');
      if (!raw) return;
      const params = new URLSearchParams(raw);
      const page = params.get('page') as ActivePage | null;
      const id = params.get('id');
      if (page === 'product' && id) {
        setSelectedListingId(id);
        setActivePage('product');
      } else if (page === 'storefront' && id) {
        setSelectedStoreId(id);
        setActivePage('storefront');
      } else if (page === 'admin') {
        // AdminDashboard itself enforces strict 403 block for non-admins without fetching admin data
        setActivePage('admin');
      } else if (page === 'home') {
        setActivePage('home');
      } else if (page === 'find') {
        setActivePage('find');
      } else if (page === 'local') {
        setActivePage('local');
      } else if (page === 'saver') {
        setActivePage('saver');
      } else if (page === 'favorites') {
        setActivePage('favorites');
      } else if (
        page === 'account' &&
        (params.get('register') === 'merchant' || params.get('register') === 'courier')
      ) {
        setActivePage('account');
      } else if (page === 'checkout' && params.get('findOfferId')) {
        setSelectedFindOfferId(params.get('findOfferId'));
        setActivePage('checkout');
      }
    };

    applyHashRoute();
    window.addEventListener('hashchange', applyHashRoute);
    return () => window.removeEventListener('hashchange', applyHashRoute);
  }, []);

  const navigateTo = (
    page: ActivePage,
    options?: {
      listingId?: string;
      storeId?: string;
      threadId?: string;
      findOfferId?: string;
      registrationRole?: 'merchant' | 'courier';
    }
  ) => {
    if (options?.listingId !== undefined) setSelectedListingId(options.listingId);
    if (options?.storeId !== undefined) setSelectedStoreId(options.storeId);
    if (options?.threadId !== undefined) setSelectedThreadId(options.threadId);
    if (page === 'checkout') setSelectedFindOfferId(options?.findOfferId ?? null);

    if (page === 'admin' && !canAccessModerationDashboard(currentUser)) {
      setActivePage('admin');
      window.history.replaceState(null, '', '#page=admin');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setActivePage(page);

    if (page === 'product' && (options?.listingId ?? selectedListingId)) {
      const lid = options?.listingId ?? selectedListingId!;
      window.history.replaceState(null, '', `#page=product&id=${encodeURIComponent(lid)}`);
    } else if (page === 'storefront' && (options?.storeId ?? selectedStoreId)) {
      const sid = options?.storeId ?? selectedStoreId!;
      window.history.replaceState(null, '', `#page=storefront&id=${encodeURIComponent(sid)}`);
    } else if (page === 'admin') {
      window.history.replaceState(null, '', '#page=admin');
    } else if (page === 'checkout' && options?.findOfferId) {
      window.history.replaceState(
        null,
        '',
        `#page=checkout&findOfferId=${encodeURIComponent(options.findOfferId)}`
      );
    } else if (page === 'account' && options?.registrationRole) {
      window.location.hash = `page=account&register=${options.registrationRole}`;
    } else if (page === 'checkout') {
      window.history.replaceState(null, '', '#page=checkout');
    } else if (page === 'find') {
      window.history.replaceState(null, '', '#page=find');
    } else if (page === 'local') {
      window.history.replaceState(null, '', '#page=local');
    } else if (page === 'saver') {
      window.history.replaceState(null, '', '#page=saver');
    } else if (page === 'favorites') {
      window.history.replaceState(null, '', '#page=favorites');
    } else if (page === 'home' && window.location.hash) {
      window.history.replaceState(null, '', '#page=home');
    }

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
    } catch (error) {
      console.error('Unable to save the language preference.', error);
    }
  };

  const toggleLanguage = () => {
    setLanguage(language === 'ar' ? 'fr' : language === 'fr' ? 'en' : 'ar');
  };

  const requireConnected = (): string | null => {
    if (!supabaseStatus.connected) {
      return language === 'ar'
        ? 'قاعدة بيانات Supabase غير متصلة بعد. راجع إعدادات الاتصال.'
        : 'Supabase backend is not connected yet. Check Settings for connection status.';
    }
    return null;
  };

  const login = async (email: string, password: string): Promise<ActionResult> => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    try {
      const data = await sbSignIn(email, password);
      const authUser = data.user ?? data.session?.user ?? null;
      if (!authUser) {
        return {
          ok: false,
          error:
            language === 'ar'
              ? 'تعذر استرجاع جلسة المستخدم بعد تسجيل الدخول.'
              : 'Could not retrieve user session after sign in.',
        };
      }

      const profile = await loadWorkspaceAndCatalog(authUser);
      if (!profile) {
        return {
          ok: false,
          error:
            language === 'ar'
              ? 'تعذر تحميل بيانات الحساب.'
              : 'Failed to load account profile.',
        };
      }

      if (!isActiveAccount(profile)) {
        showToast(
          getLocalizedText(
            language,
            'هذا الحساب معلق حالياً من طرف الإدارة',
            'This account is currently suspended',
            'Ce compte est actuellement suspendu'
          )
        );
      } else {
        showToast(language === 'ar' ? 'تم تسجيل الدخول بنجاح' : 'Signed in successfully');
      }

      if (profile.role === 'merchant') {
        navigateTo('merchant-dashboard');
      } else if (profile.role === 'courier') {
        navigateTo('courier-dashboard');
      } else if (canAccessModerationDashboard(profile)) {
        navigateTo('admin');
      }

      return { ok: true };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Authentication failed',
      };
    }
  };

  const signInWithGoogle: MarketplaceContextValue['signInWithGoogle'] = async () => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    try {
      await sbSignInWithGoogle();
      return { ok: true };
    } catch (err) {
      const rawMessage = err instanceof Error ? err.message : '';
      if (
        rawMessage.includes('provider is not enabled') ||
        rawMessage.includes('Unsupported provider')
      ) {
        return {
          ok: false,
          error: getLocalizedText(
            language,
            'تسجيل الدخول عبر Google غير مفعل في مشروع Supabase بعد. فعّل مزوّد Google من Authentication → Providers.',
            'Google sign-in is not enabled in Supabase yet. Enable the Google provider under Authentication → Providers.',
            'La connexion Google n’est pas encore activée dans Supabase. Activez le fournisseur Google sous Authentication → Providers.'
          ),
        };
      }
      return {
        ok: false,
        error:
          err instanceof Error
            ? err.message
            : getLocalizedText(
                language,
                'تعذر تسجيل الدخول باستخدام Google.',
                'Could not sign in with Google.',
                'Impossible de se connecter avec Google.'
              ),
      };
    }
  };

  const logout = async () => {
    await sbSignOut();
    setPasswordRecoveryMode(false);
    setCurrentUser(null);
    setCustomerReferenceCoords(null);
    setPostgisDistances(new Map());
    setOrders([]);
    setAvailableCouriers([]);
    setThreads([]);
    setComplaints([]);
    setNotifications([]);
    setReviewReports([]);
    setAdminProfiles([]);
    setAdminAuditLogs([]);
    setAdminStats(null);
    navigateTo('home');
    showToast(language === 'ar' ? 'تم تسجيل الخروج' : 'Signed out');
  };

  const requestPasswordReset = async (email: string): Promise<ActionResult> => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    try {
      await sbRequestPasswordReset(email);
      const info = getLocalizedText(
        language,
        'تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني إذا كان مسجلاً لدينا.',
        'If an account matches this email, a password reset link has been sent.',
        'Si un compte correspond à cet e-mail, un lien de réinitialisation a été envoyé.'
      );
      showToast(info);
      return { ok: true, info };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Password reset request failed',
      };
    }
  };

  const resendSignupConfirmation = async (email: string): Promise<ActionResult> => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    if (!email.trim() || !email.includes('@')) {
      return {
        ok: false,
        error: getLocalizedText(
          language,
          'يرجى إدخال بريد إلكتروني صالح.',
          'Please enter a valid email address.',
          'Veuillez saisir une adresse e-mail valide.'
        ),
      };
    }

    try {
      await sbResendSignupConfirmation(email);
      return {
        ok: true,
        info: getLocalizedText(
          language,
          'تم طلب إعادة إرسال رسالة التأكيد. تحقق من البريد الوارد والرسائل غير المرغوب فيها.',
          'A new confirmation email was requested. Check your inbox and spam folder.',
          'Un nouvel e-mail de confirmation a été demandé. Vérifiez votre boîte de réception et vos courriers indésirables.'
        ),
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to resend confirmation email',
      };
    }
  };

  const completePasswordRecovery = async (newPassword: string): Promise<ActionResult> => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    const pwCheck = validatePasswordStrength(newPassword);
    if (!pwCheck.valid) {
      return {
        ok: false,
        error: getLocalizedText(
          language,
          'يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل.',
          'New password must be at least 8 characters long.',
          'Le nouveau mot de passe doit contenir au moins 8 caractères.'
        ),
      };
    }
    try {
      await sbUpdatePassword(newPassword);
      setPasswordRecoveryMode(false);
      const info = getLocalizedText(
        language,
        'تم تحديث كلمة المرور بنجاح.',
        'Password updated successfully.',
        'Mot de passe mis à jour avec succès.'
      );
      showToast(info);
      return { ok: true, info };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Failed to update password',
      };
    }
  };

  const dismissPasswordRecovery = () => {
    setPasswordRecoveryMode(false);
  };

  const validateRegistrationInputs = (password: string, phone: string): string | null => {
    const pwCheck = validatePasswordStrength(password);
    if (!pwCheck.valid) {
      return getLocalizedText(
        language,
        'كلمة المرور يجب أن تتكون من 8 أحرف على الأقل.',
        'Password must be at least 8 characters long.',
        'Le mot de passe doit contenir au moins 8 caractères.'
      );
    }
    if (!isValidDzPhone(phone)) {
      return getLocalizedText(
        language,
        'يرجى إدخال رقم هاتف جزائري صالح (مثال: 0550 12 34 56).',
        'Please enter a valid Algerian phone number (e.g., 0550 12 34 56).',
        'Veuillez saisir un numéro de téléphone algérien valide.'
      );
    }
    return null;
  };

  const validateRegistrationConsents = (
    ageConfirmed: boolean,
    termsAccepted: boolean
  ): string | null => {
    if (!ageConfirmed) {
      return getLocalizedText(
        language,
        'يجب تأكيد أن عمرك 19 سنة كاملة على الأقل للتسجيل.',
        'You must confirm that you are at least 19 years old to register.',
        'Vous devez confirmer avoir au moins 19 ans révolus pour vous inscrire.'
      );
    }
    if (!termsAccepted) {
      return getLocalizedText(
        language,
        'يجب الموافقة على شروط الاستخدام لإكمال التسجيل.',
        'You must accept the Terms of Use to complete registration.',
        'Vous devez accepter les conditions d’utilisation pour terminer l’inscription.'
      );
    }
    return null;
  };

  const suspendedErrorMessage = () =>
    getLocalizedText(
      language,
      'حسابك معلق مؤقتاً من طرف الإدارة ولا يمكنك تنفيذ هذا الإجراء.',
      'Your account is suspended and cannot perform this action.',
      'Votre compte est suspendu et ne peut pas effectuer cette action.'
    );

  const registerCustomer: MarketplaceContextValue['registerCustomer'] = async (data) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    const consentErr = validateRegistrationConsents(data.ageConfirmed, data.termsAccepted);
    if (consentErr) return { ok: false, error: consentErr };
    const inputErr = validateRegistrationInputs(data.password, data.phone);
    if (inputErr) return { ok: false, error: inputErr };
    try {
      const res = await sbSignUpCustomer({
        ...data,
        preferredLanguage: language === 'en' ? 'en' : 'ar',
      });
      if (res.session?.user) {
        await loadWorkspaceAndCatalog(res.session.user);
        showToast(language === 'ar' ? 'تم إنشاء حساب الزبون بنجاح' : 'Customer account created');
        return { ok: true };
      }
      return {
        ok: true,
        info:
          language === 'ar'
            ? 'تم إنشاء الحساب. افتح رسالة التأكيد المرسلة إلى بريدك الإلكتروني (وتحقق من الرسائل غير المرغوب فيها)، ثم سجّل الدخول.'
            : 'Account created. Open the confirmation email (check your spam folder too), then sign in.',
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Registration failed',
      };
    }
  };

  const registerMerchant: MarketplaceContextValue['registerMerchant'] = async (data) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    const consentErr = validateRegistrationConsents(data.ageConfirmed, data.termsAccepted);
    if (consentErr) return { ok: false, error: consentErr };
    const inputErr = validateRegistrationInputs(data.password, data.phone);
    if (inputErr) return { ok: false, error: inputErr };
    try {
      const res = await sbSignUpMerchant({
        ...data,
        preferredLanguage: language === 'en' ? 'en' : 'ar',
      });
      if (res.session?.user) {
        const profile = await loadWorkspaceAndCatalog(res.session.user);
        showToast(
          language === 'ar'
            ? 'تم استلام طلب تسجيل متجرك، وسيصبح متاحاً بعد مراجعته واعتماده من الإدارة.'
            : 'Your store registration is under review and will be available after Admin approval.'
        );
        if (profile?.role === 'merchant') {
          navigateTo('merchant-dashboard');
        }
        return { ok: true };
      }
      return {
        ok: true,
        info:
          language === 'ar'
            ? 'تم تسجيل طلب التاجر والمتجر. افتح رسالة التأكيد المرسلة إلى بريدك الإلكتروني، ثم سجّل الدخول وانتظر مراجعة الإدارة.'
            : 'Your merchant and store application was registered. Confirm your email, sign in, and wait for Admin review.',
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Merchant registration failed',
      };
    }
  };

  const registerCourier: MarketplaceContextValue['registerCourier'] = async (data) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    const consentErr = validateRegistrationConsents(data.ageConfirmed, data.termsAccepted);
    if (consentErr) return { ok: false, error: consentErr };
    const inputErr = validateRegistrationInputs(data.password, data.phone);
    if (inputErr) return { ok: false, error: inputErr };
    try {
      const res = await sbSignUpCourier({
        ...data,
        preferredLanguage: language === 'en' ? 'en' : 'ar',
      });
      if (res.session?.user) {
        const profile = await loadWorkspaceAndCatalog(res.session.user);
        showToast(
          getLocalizedText(
            language,
            'تم استلام طلب تسجيلك كعامل توصيل، ويمكنك العمل بعد مراجعته واعتماده من الإدارة.',
            'Your courier registration is under review. You can start working after Admin approval.',
            'Votre inscription comme livreur est en cours de vérification.'
          )
        );
        if (profile?.role === 'courier') {
          navigateTo('courier-dashboard');
        }
        return { ok: true };
      }
      return {
        ok: true,
        info: getLocalizedText(
          language,
          'تم تسجيل طلب عامل التوصيل. افتح رسالة التأكيد المرسلة إلى بريدك الإلكتروني، ثم سجّل الدخول وانتظر مراجعة الإدارة.',
          'Your courier application was registered. Confirm your email, sign in, and wait for Admin review.',
          'Votre demande de livreur est enregistrée. Confirmez votre e-mail, connectez-vous et attendez la validation.'
        ),
      };
    } catch (err) {
      return {
        ok: false,
        error: err instanceof Error ? err.message : 'Courier registration failed',
      };
    }
  };

  const updateProfile: MarketplaceContextValue['updateProfile'] = async (patch) => {
    if (!currentUser) {
      const error = getLocalizedText(
        language,
        'يرجى تسجيل الدخول لتعديل بياناتك.',
        'Sign in to update your profile.',
        'Connectez-vous pour modifier votre profil.'
      );
      return { ok: false, error };
    }
    if (!supabaseStatus.connected) {
      const error = requireConnected() ?? 'Supabase is not connected.';
      return { ok: false, error };
    }
    if (!isActiveAccount(currentUser)) {
      const error = suspendedErrorMessage();
      showToast(error);
      return { ok: false, error };
    }
    const normalizedPatch = {
      ...patch,
      ...(patch.fullName !== undefined ? { fullName: patch.fullName.trim() } : {}),
      ...(patch.phone !== undefined ? { phone: patch.phone.trim() } : {}),
    };
    if (normalizedPatch.fullName === '' || normalizedPatch.phone === '') {
      const error = getLocalizedText(
        language,
        'الاسم ورقم الهاتف مطلوبان.',
        'Name and phone number are required.',
        'Le nom et le numéro de téléphone sont obligatoires.'
      );
      return { ok: false, error };
    }
    try {
      await sbUpdateProfile(currentUser.id, normalizedPatch);
      setCurrentUser((prev) => (prev ? { ...prev, ...normalizedPatch } : prev));
      const message = getLocalizedText(
        language,
        'تم تحديث الملف الشخصي.',
        'Profile updated.',
        'Profil mis à jour.'
      );
      showToast(message);
      return { ok: true };
    } catch (err) {
      const error = err instanceof Error ? err.message : 'Update failed';
      showToast(error);
      return { ok: false, error };
    }
  };

  const createMerchantStore: MarketplaceContextValue['createMerchantStore'] = async (payload) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    if (!currentUser || currentUser.role !== 'merchant') {
      return {
        ok: false,
        error: language === 'ar' ? 'حساب تاجر مطلوب' : 'Merchant account required',
      };
    }
    if (!isActiveAccount(currentUser)) {
      return { ok: false, error: suspendedErrorMessage() };
    }
    try {
      const storeId = await sbCreateMerchantStore(currentUser, payload);
      setCurrentUser((prev) => (prev ? { ...prev, storeId } : prev));
      await refreshData();
      showToast(language === 'ar' ? 'تم إنشاء متجرك بنجاح' : 'Store created successfully');
      return { ok: true };
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create store';
      showToast(message);
      return { ok: false, error: message };
    }
  };

  const activeStores = useMemo(
    () =>
      stores.filter(
        (s) => s.isActive !== false && (s.approvalStatus ?? 'approved') === 'approved'
      ),
    [stores]
  );

  const activeStoreIds = useMemo(
    () => new Set(activeStores.map((s) => s.id)),
    [activeStores]
  );

  const activeListings = useMemo(
    () =>
      listings.filter(
        (l) =>
          l.isActive &&
          (l.moderationStatus ?? 'approved') === 'approved' &&
          activeStoreIds.has(l.storeId)
      ),
    [listings, activeStoreIds]
  );

  const isFiltering =
    searchQuery.trim().length > 0 ||
    activeCategory !== 'all' ||
    typeFilter !== 'all' ||
    wilayaFilter !== 'all' ||
    communeFilter !== 'all' ||
    priceRangeFilter !== 'all' ||
    minPriceInput.trim().length > 0 ||
    maxPriceInput.trim().length > 0 ||
    sortBy !== 'newest';

  const filteredListings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const parsedMin = minPriceInput.trim() ? Number(minPriceInput) : null;
    const parsedMax = maxPriceInput.trim() ? Number(maxPriceInput) : null;

    const matched = activeListings.filter((item) => {
      if (activeCategory !== 'all' && item.categoryId !== activeCategory) return false;
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (wilayaFilter !== 'all' && item.wilaya !== wilayaFilter) return false;
      if (communeFilter !== 'all' && item.commune !== communeFilter) return false;

      if (priceRangeFilter === 'under_2000' && item.priceDzd >= 2000) return false;
      if (
        priceRangeFilter === '2000_10000' &&
        (item.priceDzd < 2000 || item.priceDzd > 10000)
      ) {
        return false;
      }
      if (priceRangeFilter === 'over_10000' && item.priceDzd <= 10000) return false;
      if (priceRangeFilter === 'custom') {
        if (parsedMin !== null && !Number.isNaN(parsedMin) && item.priceDzd < parsedMin) {
          return false;
        }
        if (parsedMax !== null && !Number.isNaN(parsedMax) && item.priceDzd > parsedMax) {
          return false;
        }
      }

      if (!q) return true;

      const store = stores.find((s) => s.id === item.storeId);
      const haystack = [
        item.titleAr,
        item.titleEn,
        item.descriptionAr,
        item.descriptionEn,
        item.commune,
        item.wilaya,
        store?.nameAr ?? '',
        store?.nameEn ?? '',
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(q);
    });

    const sorted = [...matched];
    if (sortBy === 'price_asc') {
      sorted.sort((a, b) => a.priceDzd - b.priceDzd);
    } else if (sortBy === 'price_desc') {
      sorted.sort((a, b) => b.priceDzd - a.priceDzd);
    } else if (sortBy === 'rating') {
      sorted.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
    } else {
      sorted.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }
    return sorted;
  }, [
    activeListings,
    activeCategory,
    typeFilter,
    wilayaFilter,
    communeFilter,
    priceRangeFilter,
    minPriceInput,
    maxPriceInput,
    searchQuery,
    sortBy,
    stores,
  ]);

    // Query PostGIS spatial RPC whenever user sets reference coordinates or filters
  useEffect(() => {
    let cancelled = false;
    if (!supabaseStatus.connected || !isValidCoordinates(customerReferenceCoords)) {
      setPostgisDistances(new Map());
      return;
    }

    void sbFindNearbyStores({
      lat: customerReferenceCoords.lat,
      lng: customerReferenceCoords.lng,
      radiusKm: searchRadiusKm,
      categoryId: activeCategory,
      commune: communeFilter,
    }).then((rows) => {
      if (cancelled) return;
      const next = new Map<string, number>();
      for (const r of rows) {
        next.set(r.storeId, r.distanceKm);
      }
      setPostgisDistances(next);
    });

    return () => {
      cancelled = true;
    };
  }, [
    supabaseStatus.connected,
    customerReferenceCoords,
    searchRadiusKm,
    activeCategory,
    communeFilter,
  ]);

  const nearbyStores = useMemo<NearbyStoreResult[]>(() => {
    const matchedStores = activeStores.filter((s) => {
      if (activeCategory !== 'all' && s.categoryId !== activeCategory) return false;
      if (wilayaFilter !== 'all' && s.wilaya !== wilayaFilter) return false;
      if (communeFilter !== 'all' && s.commune !== communeFilter) return false;
      return typeof s.latitude === 'number' && typeof s.longitude === 'number';
    });

    if (!isValidCoordinates(customerReferenceCoords)) {
      return matchedStores.map((store) => ({ store, distanceKm: 0 }));
    }

    const withDistances: NearbyStoreResult[] = [];
    for (const store of matchedStores) {
      const rpcDistance = postgisDistances.get(store.id);
      const distanceKm =
        typeof rpcDistance === 'number'
          ? rpcDistance
          : calculateDistanceKm(customerReferenceCoords, {
              lat: store.latitude!,
              lng: store.longitude!,
            });
      if (searchRadiusKm <= 0 || distanceKm <= searchRadiusKm) {
        withDistances.push({ store, distanceKm });
      }
    }

    withDistances.sort((a, b) => a.distanceKm - b.distanceKm);
    return withDistances;
  }, [
    activeStores,
    activeCategory,
    wilayaFilter,
    communeFilter,
    customerReferenceCoords,
    postgisDistances,
    searchRadiusKm,
  ]);

  const getStoreDistanceKm = useCallback(
    (storeId: string): number | null => {
      if (!isValidCoordinates(customerReferenceCoords)) return null;
      const rpcDist = postgisDistances.get(storeId);
      if (typeof rpcDist === 'number') return rpcDist;
      const st = stores.find((s) => s.id === storeId);
      if (st && typeof st.latitude === 'number' && typeof st.longitude === 'number') {
        return calculateDistanceKm(customerReferenceCoords, {
          lat: st.latitude,
          lng: st.longitude,
        });
      }
      return null;
    },
    [customerReferenceCoords, postgisDistances, stores]
  );

  const saveCustomerSavedLocation: MarketplaceContextValue['saveCustomerSavedLocation'] =
    async (payload) => {
      const notReady = requireConnected();
      if (notReady) return { ok: false, error: notReady };
      if (!currentUser) {
        return {
          ok: false,
          error:
            language === 'ar'
              ? 'يرجى تسجيل الدخول لحفظ موقعك.'
              : 'Please sign in to save your location.',
        };
      }
      try {
        await sbSaveCustomerLocation(currentUser.id, payload);
        const hasCoords =
          typeof payload.latitude === 'number' && typeof payload.longitude === 'number';
        setCurrentUser((prev) =>
          prev
            ? {
                ...prev,
                wilaya: payload.wilaya,
                commune: payload.commune,
                savedAddress: payload.address.trim(),
                savedLatitude: hasCoords ? payload.latitude! : undefined,
                savedLongitude: hasCoords ? payload.longitude! : undefined,
                locationConsentAt: hasCoords ? new Date().toISOString() : undefined,
              }
            : prev
        );
        if (hasCoords) {
          setCustomerReferenceCoords({ lat: payload.latitude!, lng: payload.longitude! });
        }
        showToast(
          language === 'ar' ? 'تم حفظ موقعك بنجاح' : 'Location saved successfully'
        );
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to save location';
        showToast(msg);
        return { ok: false, error: msg };
      }
    };

  const clearCustomerSavedLocation: MarketplaceContextValue['clearCustomerSavedLocation'] =
    async () => {
      setCustomerReferenceCoords(null);
      if (!currentUser || !supabaseStatus.connected) {
        showToast(language === 'ar' ? 'تم مسح الموقع' : 'Location cleared');
        return { ok: true };
      }
      try {
        await sbSaveCustomerLocation(currentUser.id, {
          wilaya: currentUser.wilaya,
          commune: currentUser.commune,
          address: currentUser.savedAddress ?? '',
          latitude: null,
          longitude: null,
        });
        setCurrentUser((prev) =>
          prev
            ? {
                ...prev,
                savedLatitude: undefined,
                savedLongitude: undefined,
                locationConsentAt: undefined,
              }
            : prev
        );
        showToast(
          language === 'ar' ? 'تم حذف موقعك المحفوظ بنجاح' : 'Saved location deleted'
        );
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to clear location';
        showToast(msg);
        return { ok: false, error: msg };
      }
    };

  const resetCatalogFilters = useCallback(() => {
    setSearchQuery('');
    setActiveCategory('all');
    setTypeFilter('all');
    setWilayaFilter('all');
    setCommuneFilter('all');
    setPriceRangeFilter('all');
    setMinPriceInput('');
    setMaxPriceInput('');
    setSortBy('newest');
  }, []);

  // Keep cart strictly synchronized with live active listings and non-paused stores
  useEffect(() => {
    if (!supabaseStatus.connected || isLoadingData) return;
    setCart((prev) => {
      if (prev.length === 0) return prev;
      let changed = false;
      const next: CartItem[] = [];
      for (const ci of prev) {
        const listing = listings.find((l) => l.id === ci.listingId);
        const storeActive = listing ? activeStoreIds.has(listing.storeId) : false;
        if (!listing || !listing.isActive || !storeActive || listing.stock <= 0) {
          changed = true;
          continue;
        }
        const clampedQty = Math.min(listing.stock, Math.max(1, ci.quantity));
        if (clampedQty !== ci.quantity) {
          changed = true;
        }
        next.push({ listingId: ci.listingId, quantity: clampedQty });
      }
      return changed ? next : prev;
    });
  }, [listings, activeStoreIds, supabaseStatus.connected, isLoadingData]);

  const addToCart = (listingId: string, qty = 1) => {
    const item = listings.find((l) => l.id === listingId);
    if (!item || !item.isActive || item.stock <= 0) return;
    if (!activeStoreIds.has(item.storeId)) {
      showToast(
        language === 'ar'
          ? 'هذا المتجر متوقف مؤقتاً عن استقبال الطلبات حالياً'
          : 'This store is currently paused and not accepting orders'
      );
      return;
    }
    const normalizedQty = normalizePositiveInteger(qty, { maximum: item.stock });

    setCart((prev) => {
      const existing = prev.find((c) => c.listingId === listingId);
      return existing
        ? prev.map((c) =>
            c.listingId === listingId
              ? {
                  ...c,
                  quantity: normalizePositiveInteger(c.quantity + normalizedQty, {
                    maximum: item.stock,
                  }),
                }
              : c
          )
        : [...prev, { listingId, quantity: normalizedQty }];
    });
    showToast(t.addedToCart);
  };

  const updateCartQty = (listingId: string, qty: number) => {
    if (qty <= 0) {
      removeFromCart(listingId);
      return;
    }
    const listing = listings.find((l) => l.id === listingId);
    const maxStock = listing?.stock ?? 99;
    const normalizedQty = normalizePositiveInteger(qty, { maximum: maxStock });
    setCart((prev) =>
      prev.map((c) =>
        c.listingId === listingId ? { ...c, quantity: normalizedQty } : c
      )
    );
  };

  const removeFromCart = (listingId: string) => {
    setCart((prev) => prev.filter((c) => c.listingId !== listingId));
  };

  const clearCart = () => setCart([]);

  const validCartEntries = useMemo(
    () =>
      cart
        .map((item) => {
          const listing = listings.find((l) => l.id === item.listingId);
          if (!listing || !listing.isActive || !activeStoreIds.has(listing.storeId)) {
            return null;
          }
          return { item, listing };
        })
        .filter((x): x is { item: CartItem; listing: Listing } => x !== null),
    [cart, listings, activeStoreIds]
  );

  const cartCount = useMemo(
    () => validCartEntries.reduce((sum, entry) => sum + entry.item.quantity, 0),
    [validCartEntries]
  );

  const cartSubtotalDzd = useMemo(
    () =>
      validCartEntries.reduce(
        (sum, entry) => sum + entry.listing.priceDzd * entry.item.quantity,
        0
      ),
    [validCartEntries]
  );

  const deliveryFeeDzd = useMemo(() => {
    const hasPhysicalProduct = validCartEntries.some(
      (entry) => entry.listing.type === 'product'
    );
    return calculateDeliveryFeeDzd(
      currentUser?.wilaya || settings.defaultWilaya,
      currentUser?.commune || settings.defaultCommune,
      cartSubtotalDzd,
      hasPhysicalProduct
    );
  }, [cartSubtotalDzd, validCartEntries, currentUser, settings]);

  const placeOrder: MarketplaceContextValue['placeOrder'] = async (payload) => {
    const notReady = requireConnected();
    if (notReady) return { order: null, error: notReady };
    if (!currentUser) {
      return {
        order: null,
        error:
          language === 'ar'
            ? 'يرجى تسجيل الدخول لإتمام الطلب.'
            : 'Please sign in before placing an order.',
      };
    }
    if (!isActiveAccount(currentUser)) {
      return {
        order: null,
        error: suspendedErrorMessage(),
      };
    }
    const orderInput = validateOrderCustomerInput({
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      deliveryAddress: payload.deliveryAddress,
    });
    if (!orderInput.valid) {
      const errorMessage =
        orderInput.errorCode === 'name_required'
          ? getLocalizedText(
              language,
              'يرجى إدخال الاسم الكامل (حرفان على الأقل).',
              'Please enter the full name (at least 2 characters).',
              'Veuillez saisir le nom complet (2 caractères minimum).'
            )
          : orderInput.errorCode === 'address_required'
            ? getLocalizedText(
                language,
                'يرجى إدخال عنوان توصيل مفصل.',
                'Please enter a detailed delivery address.',
                'Veuillez saisir une adresse de livraison détaillée.'
              )
            : getLocalizedText(
                language,
                'يرجى إدخال رقم هاتف جزائري صالح لتأكيد التوصيل.',
                'Please enter a valid Algerian phone number for delivery confirmation.',
                'Veuillez saisir un numéro de téléphone algérien valide.'
              );
      return {
        order: null,
        error: errorMessage,
      };
    }
    if (cart.length === 0) return { order: null, error: t.cartEmpty };

    const mapped = cart
      .map((item) => {
        const listing = listings.find((l) => l.id === item.listingId);
        return listing ? { item, type: listing.type } : null;
      })
      .filter((x): x is { item: CartItem; type: ListingType } => x !== null);

    if (
      mapped.length !== cart.length ||
      mapped.some(({ item, type }) => {
        const listing = listings.find((candidate) => candidate.id === item.listingId);
        return (
          !listing ||
          listing.type !== type ||
          !listing.isActive ||
          !Number.isInteger(item.quantity) ||
          item.quantity < 1 ||
          item.quantity > listing.stock
        );
      })
    ) {
      return {
        order: null,
        error: getLocalizedText(
          language,
          'تغيّرت بيانات أحد المنتجات في السلة. يرجى مراجعة السلة وإعادة المحاولة.',
          'One of the cart items changed. Please review the cart and try again.',
          'Un article du panier a changé. Vérifiez le panier et réessayez.'
        ),
      };
    }

    try {
      const created = await sbPlaceOrder({
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        wilaya: payload.wilaya,
        commune: payload.commune,
        deliveryAddress: payload.deliveryAddress,
        deliveryLatitude: payload.deliveryLatitude,
        deliveryLongitude: payload.deliveryLongitude,
        notes: payload.notes,
        cartItems: mapped,
      });

      setCart([]);
      await refreshData();
      const refreshedOrder =
        (await fetchAuthenticatedWorkspaceData()).orders.find((o) => o.id === created.id) ??
        null;
      return { order: refreshedOrder };
    } catch (err) {
      return {
        order: null,
        error: err instanceof Error ? err.message : 'Order failed',
      };
    }
  };

  const placeFindOfferOrder: MarketplaceContextValue['placeFindOfferOrder'] = async (
    offerId,
    payload
  ) => {
    const notReady = requireConnected();
    if (notReady) return { order: null, error: notReady };
    if (!currentUser || currentUser.role !== 'customer') {
      return {
        order: null,
        error: getLocalizedText(
          language,
          'يجب تسجيل الدخول بحساب عميل لإتمام هذا الطلب.',
          'Sign in with a customer account to place this order.',
          'Connectez-vous avec un compte client pour passer cette commande.'
        ),
      };
    }
    if (!isActiveAccount(currentUser)) {
      return { order: null, error: suspendedErrorMessage() };
    }
    const orderInput = validateOrderCustomerInput({
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      deliveryAddress: payload.deliveryAddress,
    });
    if (!orderInput.valid) {
      return {
        order: null,
        error: getLocalizedText(
          language,
          orderInput.errorCode === 'name_required'
            ? 'يرجى إدخال الاسم الكامل (حرفان على الأقل).'
            : orderInput.errorCode === 'address_required'
              ? 'يرجى إدخال عنوان توصيل مفصل.'
              : 'يرجى إدخال رقم هاتف جزائري صالح لتأكيد التوصيل.',
          orderInput.errorCode === 'name_required'
            ? 'Please enter the full name (at least 2 characters).'
            : orderInput.errorCode === 'address_required'
              ? 'Please enter a detailed delivery address.'
              : 'Please enter a valid Algerian phone number for delivery confirmation.',
          orderInput.errorCode === 'name_required'
            ? 'Veuillez saisir le nom complet (2 caractères minimum).'
            : orderInput.errorCode === 'address_required'
              ? 'Veuillez saisir une adresse de livraison détaillée.'
              : 'Veuillez saisir un numéro de téléphone algérien valide.'
        ),
      };
    }

    try {
      const orderId = await createHanoutiFindOrder({
        offerId,
        customerName: payload.customerName,
        customerPhone: payload.customerPhone,
        wilaya: payload.wilaya,
        commune: payload.commune,
        deliveryAddress: payload.deliveryAddress,
        deliveryLatitude: payload.deliveryLatitude,
        deliveryLongitude: payload.deliveryLongitude,
        notes: payload.notes,
      });
      await refreshData();
      const refreshedWorkspace = await fetchAuthenticatedWorkspaceData();
      setOrders(refreshedWorkspace.orders);
      return {
        order: refreshedWorkspace.orders.find((order) => order.id === orderId) ?? null,
        error: refreshedWorkspace.orders.some((order) => order.id === orderId)
          ? undefined
          : getLocalizedText(
              language,
              'تم إنشاء الطلب لكن تعذر تحميل تفاصيله. افتح صفحة الحساب لتحديث الطلبات.',
              'The order was created, but its details could not be loaded. Refresh orders in your account.',
              'La commande est créée, mais ses détails n’ont pas pu être chargés. Actualisez vos commandes.'
            ),
      };
    } catch (error) {
      return {
        order: null,
        error: error instanceof Error ? error.message : 'FIND order creation failed.',
      };
    }
  };

  const refreshCouriers = useCallback(async () => {
    if (!supabaseStatus.connected) return;
    if (currentUser?.role !== 'merchant' && !isAdminRole(currentUser?.role)) return;
    const couriers = await sbListAvailableCouriers();
    setAvailableCouriers(couriers);
  }, [supabaseStatus.connected, currentUser?.role]);

  const updateOrderStatus = async (orderId: string, status: OrderStatus) => {
    if (!supabaseStatus.connected) return;
    if (!isActiveAccount(currentUser)) {
      showToast(suspendedErrorMessage());
      return;
    }
    try {
      await sbUpdateOrderStatus(orderId, status);
      await refreshData();
      showToast(
        getLocalizedText(
          language,
          'تم تحديث حالة الطلب',
          'Order status updated',
          'Statut de la commande mis à jour'
        )
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update status');
    }
  };

  const assignOrderCourier: MarketplaceContextValue['assignOrderCourier'] = async (
    orderId,
    courierId
  ) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    if (!isActiveAccount(currentUser)) {
      const err = suspendedErrorMessage();
      showToast(err);
      return { ok: false, error: err };
    }
    try {
      await sbAssignOrderCourier(orderId, courierId);
      await refreshData();
      showToast(
        getLocalizedText(
          language,
          'تم إسناد الطلب لعامل التوصيل بنجاح',
          'Courier assigned to order',
          'Livreur assigné à la commande'
        )
      );
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to assign courier';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const cancelCustomerOrder: MarketplaceContextValue['cancelCustomerOrder'] = async (orderId) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    if (!isActiveAccount(currentUser)) {
      const err = suspendedErrorMessage();
      showToast(err);
      return { ok: false, error: err };
    }
    try {
      await sbCancelCustomerOrder(orderId);
      await refreshData();
      showToast(
        getLocalizedText(
          language,
          'تم إلغاء الطلب وإعادة المخزون بنجاح',
          'Order cancelled successfully',
          'Commande annulée avec succès'
        )
      );
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to cancel order';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const updateCourierAvailabilityAndLocation: MarketplaceContextValue['updateCourierAvailabilityAndLocation'] =
    async (patch) => {
      const notReady = requireConnected();
      if (notReady) return { ok: false, error: notReady };
      if (!currentUser || currentUser.role !== 'courier') {
        return { ok: false, error: 'Courier account required' };
      }
      if (!isActiveAccount(currentUser)) {
        return { ok: false, error: suspendedErrorMessage() };
      }
      try {
        await sbUpdateCourierSettings(currentUser.id, patch);
        setCurrentUser((prev) => {
          if (!prev) return prev;
          const next = { ...prev };
          if (patch.isAvailable !== undefined) next.isAvailable = patch.isAvailable;
          if (patch.vehicleType !== undefined) next.vehicleType = patch.vehicleType;
          if (patch.wilaya !== undefined) next.wilaya = patch.wilaya;
          if (patch.commune !== undefined) next.commune = patch.commune;
          if (
            patch.consentExplicit &&
            typeof patch.latitude === 'number' &&
            typeof patch.longitude === 'number'
          ) {
            next.savedLatitude = patch.latitude;
            next.savedLongitude = patch.longitude;
            next.locationConsentAt = new Date().toISOString();
          } else if (patch.latitude === null && patch.longitude === null) {
            next.savedLatitude = undefined;
            next.savedLongitude = undefined;
            next.locationConsentAt = undefined;
          }
          return next;
        });
        showToast(
          getLocalizedText(
            language,
            'تم تحديث بيانات المندوب بنجاح',
            'Courier settings updated',
            'Paramètres livreur mis à jour'
          )
        );
        return { ok: true };
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Failed to update courier settings';
        showToast(msg);
        return { ok: false, error: msg };
      }
    };

  const uploadReviewImages: MarketplaceContextValue['uploadReviewImages'] = async (files) => {
    const notReady = requireConnected();
    if (notReady) return { error: notReady };
    if (!currentUser) {
      return {
        error: language === 'ar' ? 'يرجى تسجيل الدخول أولاً.' : 'Please sign in first.',
      };
    }
    if (!isActiveAccount(currentUser)) {
      return { error: suspendedErrorMessage() };
    }
    try {
      const urls = await sbUploadReviewImages(currentUser.id, files);
      return { urls };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Failed to upload review photos',
      };
    }
  };

  const submitReview: MarketplaceContextValue['submitReview'] = async (payload) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    if (!currentUser) {
      return {
        ok: false,
        error: t.loginRequiredReview,
      };
    }
    if (!isActiveAccount(currentUser)) {
      return { ok: false, error: suspendedErrorMessage() };
    }
    try {
      await sbSubmitReview(payload);
      await refreshData();
      showToast(
        getLocalizedText(
          language,
          'تم نشر تقييمك الموثّق بنجاح',
          'Verified review published',
          'Avis vérifié publié avec succès'
        )
      );
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to publish review';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const editReview: MarketplaceContextValue['editReview'] = async (payload) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    if (!currentUser) {
      return { ok: false, error: t.loginRequiredReview };
    }
    if (!isActiveAccount(currentUser)) {
      return { ok: false, error: suspendedErrorMessage() };
    }
    try {
      await sbUpdateReview(payload);
      await refreshData();
      showToast(
        getLocalizedText(
          language,
          'تم تحديث تقييمك بنجاح',
          'Review updated successfully',
          'Avis mis à jour avec succès'
        )
      );
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update review';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const reportReview: MarketplaceContextValue['reportReview'] = async (payload) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    if (!currentUser) {
      return {
        ok: false,
        error: getLocalizedText(
          language,
          'يرجى تسجيل الدخول للإبلاغ عن تقييم.',
          'Please sign in to report a review.',
          'Veuillez vous connecter pour signaler un avis.'
        ),
      };
    }
    if (!isActiveAccount(currentUser)) {
      return { ok: false, error: suspendedErrorMessage() };
    }
    try {
      await sbReportReview(payload);
      await refreshData();
      showToast(
        getLocalizedText(
          language,
          'تم إرسال بلاغك لفريق مراجعة حانوتي',
          'Report submitted for moderation review',
          'Signalement envoyé à l’équipe de modération'
        )
      );
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to report review';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const moderateReview: MarketplaceContextValue['moderateReview'] = async (payload) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    if (!canAccessModerationDashboard(currentUser)) {
      return { ok: false, error: 'Content moderation privileges required' };
    }
    try {
      await sbModerateReview(payload);
      await refreshData();
      showToast(
        getLocalizedText(
          language,
          'تم تنفيذ إجراء المراجعة على التقييم',
          'Review moderation applied',
          'Modération appliquée'
        )
      );
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to moderate review';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const dismissReviewReport: MarketplaceContextValue['dismissReviewReport'] = async (
    reportId,
    adminNote
  ) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    if (!canAccessModerationDashboard(currentUser)) {
      return { ok: false, error: 'Content moderation privileges required' };
    }
    try {
      await sbDismissReviewReport(reportId, adminNote);
      await refreshData();
      showToast(
        getLocalizedText(
          language,
          'تم إغلاق البلاغ',
          'Report dismissed',
          'Signalement rejeté'
        )
      );
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to dismiss report';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const deleteReview: MarketplaceContextValue['deleteReview'] = async (reviewId) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    if (!canAccessAdminDashboard(currentUser)) {
      return { ok: false, error: 'Admin privileges required' };
    }
    try {
      await sbDeleteReview(reviewId);
      await refreshData();
      showToast(
        getLocalizedText(
          language,
          'تم حذف التقييم نهائياً',
          'Review deleted permanently',
          'Avis supprimé définitivement'
        )
      );
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete review';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const startOrOpenThread: MarketplaceContextValue['startOrOpenThread'] = async (
    storeId,
    optionsOrSubject
  ) => {
    if (!supabaseStatus.connected) {
      showToast(requireConnected() ?? '');
      return null;
    }
    if (!currentUser) {
      showToast(
        language === 'ar'
          ? 'يرجى تسجيل الدخول لمراسلة التاجر'
          : 'Please sign in to message this merchant'
      );
      navigateTo('account');
      return null;
    }

    if (!isActiveAccount(currentUser)) {
      showToast(suspendedErrorMessage());
      return null;
    }

    const opts =
      typeof optionsOrSubject === 'string'
        ? { subject: optionsOrSubject }
        : optionsOrSubject ?? {};

    try {
      const threadId = await sbOpenOrCreateThread({
        customerId: currentUser.id,
        customerName: currentUser.fullName,
        storeId,
        subject:
          opts.subject ||
          (language === 'ar' ? 'استفسار مباشر من حانوتي' : 'Direct Marketplace Inquiry'),
        listingType: opts.listingType,
        listingId: opts.listingId,
        orderId: opts.orderId,
        targetCustomerId: opts.targetCustomerId,
      });

      const fetchedThread = await sbFetchThreadById(threadId);
      if (fetchedThread) {
        setThreads((prev) => {
          const filtered = prev.filter((th) => th.id !== fetchedThread.id);
          return [fetchedThread, ...filtered].sort(
            (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
          );
        });
      } else {
        await refreshData();
      }

      return threadId;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not open thread');
      return null;
    }
  };

  const sendMessage: MarketplaceContextValue['sendMessage'] = async (
    threadId,
    body,
    imageFile
  ) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    if (!currentUser) {
      return {
        ok: false,
        error: language === 'ar' ? 'يرجى تسجيل الدخول أولاً.' : 'Please sign in first.',
      };
    }
    if (!isActiveAccount(currentUser)) {
      return { ok: false, error: suspendedErrorMessage() };
    }
    if (!body.trim() && !imageFile) {
      return {
        ok: false,
        error:
          language === 'ar'
            ? 'اكتب رسالة أو أرفق صورة قبل الإرسال.'
            : 'Write a message or attach an image first.',
      };
    }

    const senderRole: 'customer' | 'merchant' =
      currentUser.role === 'merchant' ? 'merchant' : 'customer';

    try {
      let attachment:
        | { path: string; mime: string; size: number; signedUrl?: string }
        | undefined;

      if (imageFile) {
        attachment = await sbUploadChatImage(threadId, currentUser.id, imageFile);
      }

      const inserted = await sbSendMessage({
        threadId,
        senderId: currentUser.id,
        senderRole,
        senderName: currentUser.fullName,
        body,
        attachmentPath: attachment?.path,
        attachmentMime: attachment?.mime,
        attachmentSize: attachment?.size,
      });

      const finalMsg: ChatMessage = {
        ...inserted,
        attachmentUrl: inserted.attachmentUrl ?? attachment?.signedUrl,
      };

      setThreads((prev) =>
        prev
          .map((th) => {
            if (th.id !== threadId) return th;
            if (th.messages.some((m) => m.id === finalMsg.id)) {
              return th;
            }
            return {
              ...th,
              messages: [...th.messages, finalMsg],
              updatedAt: finalMsg.createdAt,
            };
          })
          .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      );

      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Message failed';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const markThreadRead = useCallback(
    async (threadId: string) => {
      if (!currentUser || !supabaseStatus.connected || !threadId) return;

      const targetThread = threadsRef.current.find((th) => th.id === threadId);
      const hasUnreadMsgs = targetThread?.messages.some(
        (m) => m.senderId !== currentUser.id && !m.isRead
      );
      const hasUnreadThreadNotif = notifications.some(
        (n) => !n.isRead && n.type === 'message' && n.referenceId === threadId
      );
      if (!hasUnreadMsgs && !hasUnreadThreadNotif) return;

      const nowIso = new Date().toISOString();
      setThreads((prev) =>
        prev.map((th) =>
          th.id !== threadId
            ? th
            : {
                ...th,
                messages: th.messages.map((m) =>
                  m.senderId !== currentUser.id && !m.isRead
                    ? { ...m, isRead: true, readAt: m.readAt ?? nowIso }
                    : m
                ),
              }
        )
      );
      setNotifications((prev) =>
        prev.map((n) =>
          n.type === 'message' && n.referenceId === threadId ? { ...n, isRead: true } : n
        )
      );

      try {
        await sbMarkThreadMessagesRead(threadId);
      } catch {
        // Optimistic read state already updated locally
      }
    },
    [currentUser, supabaseStatus.connected, notifications]
  );

  const unreadMessagesCount = useMemo(() => {
    if (!currentUser) return 0;
    return threads.reduce(
      (sum, th) =>
        sum +
        th.messages.filter((m) => m.senderId !== currentUser.id && !m.isRead).length,
      0
    );
  }, [threads, currentUser]);

  const submitComplaint: MarketplaceContextValue['submitComplaint'] = async (payload) => {
    const notReady = requireConnected();
    if (notReady) {
      showToast(notReady);
      return null;
    }
    try {
      const created = await sbSubmitComplaint({
        userId: currentUser?.id,
        ...payload,
      });
      await refreshData();
      showToast(
        language === 'ar'
          ? `تم تسجيل الشكوى برمز ${created.trackingCode}`
          : `Complaint submitted: ${created.trackingCode}`
      );
      return created;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not submit complaint');
      return null;
    }
  };

  const trackComplaintByCode = async (code: string) => {
    if (!supabaseStatus.connected || !code.trim()) return null;
    return sbTrackComplaintByCode(code);
  };

  const updateComplaintStatus = async (
    trackingCode: string,
    status: ComplaintStatus,
    adminNote?: string
  ) => {
    if (!supabaseStatus.connected || !canAccessAdminDashboard(currentUser)) return;
    try {
      await sbAdminResolveComplaint(trackingCode, status, adminNote);
      await refreshData();
      showToast(language === 'ar' ? 'تم تحديث حالة الشكوى' : 'Complaint status updated');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const unreadNotificationsCount = useMemo(
    () => notifications.filter((n) => !n.isRead).length,
    [notifications]
  );

  const markNotificationRead = async (notificationId: string) => {
    if (!supabaseStatus.connected) return;
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n))
    );
    try {
      await sbMarkNotificationRead(notificationId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update notification');
    }
  };

  const markAllNotificationsRead = async () => {
    if (!supabaseStatus.connected || !currentUser) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await sbMarkAllNotificationsRead(currentUser.id);
      showToast(
        getLocalizedText(
          language,
          'تم تحديد جميع الإشعارات كمقروءة',
          'All notifications marked as read',
          'Toutes les notifications marquées comme lues'
        )
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to mark notifications read');
    }
  };

  const deleteNotification = async (notificationId: string) => {
    if (!supabaseStatus.connected) return;
    setNotifications((prev) => prev.filter((n) => n.id !== notificationId));
    try {
      await sbDeleteNotification(notificationId);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to delete notification');
    }
  };

  const clearReadNotifications = async () => {
    if (!supabaseStatus.connected || !currentUser) return;
    setNotifications((prev) => prev.filter((n) => !n.isRead));
    try {
      await sbClearReadNotifications(currentUser.id);
      showToast(
        getLocalizedText(
          language,
          'تم حذف الإشعارات المقروءة',
          'Read notifications cleared',
          'Notifications lues supprimées'
        )
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to clear notifications');
    }
  };

  const uploadProductImage: MarketplaceContextValue['uploadProductImage'] = async (file) => {
    const notReady = requireConnected();
    if (notReady) return { error: notReady };
    if (!currentUser) {
      return {
        error: language === 'ar' ? 'يرجى تسجيل الدخول أولاً.' : 'Please sign in first.',
      };
    }
    if (!isActiveAccount(currentUser)) {
      return { error: suspendedErrorMessage() };
    }
    try {
      const url = await sbUploadProductImage(currentUser.id, file);
      return { url };
    } catch (err) {
      return {
        error: err instanceof Error ? err.message : 'Image upload failed',
      };
    }
  };

  const addMerchantListing = async (input: NewListingInput): Promise<boolean> => {
    if (!currentUser || !supabaseStatus.connected) return false;
    if (!isActiveAccount(currentUser)) {
      showToast(suspendedErrorMessage());
      return false;
    }
    if (input.priceDzd <= 0 || input.stock < 0) {
      showToast(
        getLocalizedText(
          language,
          'يرجى إدخال سعر وكمية صالحة.',
          'Please enter valid price and stock values.',
          'Veuillez saisir un prix et un stock valides.'
        )
      );
      return false;
    }
    if (input.imageUrl?.trim() && !sanitizeImageUrl(input.imageUrl, { allowRelativeAsset: true })) {
      showToast(
        getLocalizedText(
          language,
          'رابط الصورة غير صالح أو غير آمن.',
          'Unsafe or invalid image URL.',
          'URL d’image invalide ou non sécurisée.'
        )
      );
      return false;
    }
    const store = stores.find(
      (s) => s.id === currentUser.storeId || s.ownerId === currentUser.id
    );
    if (!store) return false;

    try {
      await sbCreateListing(store, input);
      await refreshData();
      showToast(
        input.type === 'service'
          ? getLocalizedText(
              language,
              'تم نشر الخدمة الجديدة بنجاح',
              'New service published',
              'Nouveau service publié'
            )
          : getLocalizedText(
              language,
              'تم نشر المنتج الجديد بنجاح',
              'New product published',
              'Nouveau produit publié'
            )
      );
      return true;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to publish listing');
      return false;
    }
  };

  const updateMerchantListing: MarketplaceContextValue['updateMerchantListing'] = async (
    listingId,
    input
  ) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    if (!currentUser) return { ok: false, error: 'Authentication required' };
    if (!isActiveAccount(currentUser)) {
      return { ok: false, error: suspendedErrorMessage() };
    }
    if (input.priceDzd <= 0 || input.stock < 0) {
      return {
        ok: false,
        error: getLocalizedText(
          language,
          'يرجى إدخال سعر وكمية صالحة.',
          'Please enter valid price and stock values.',
          'Veuillez saisir un prix et un stock valides.'
        ),
      };
    }

    const store = stores.find(
      (s) => s.id === currentUser.storeId || s.ownerId === currentUser.id
    );
    const existing = listings.find((l) => l.id === listingId && l.storeId === store?.id);
    if (!store || !existing) {
      return {
        ok: false,
        error: getLocalizedText(
          language,
          'تعذر العثور على الإدراج داخل متجرك.',
          'Listing not found in your store.',
          'Annonce introuvable dans votre boutique.'
        ),
      };
    }

    try {
      await sbUpdateListing(listingId, existing.type, store, input);
      await refreshData();
      showToast(
        existing.type === 'service'
          ? getLocalizedText(
              language,
              'تم تحديث بيانات الخدمة بنجاح',
              'Service updated',
              'Service mis à jour'
            )
          : getLocalizedText(
              language,
              'تم تحديث بيانات المنتج بنجاح',
              'Product updated',
              'Produit mis à jour'
            )
      );
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update listing';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const deleteMerchantListing = async (listingId: string) => {
    if (!supabaseStatus.connected || !currentUser) return;
    if (!isActiveAccount(currentUser)) {
      showToast(suspendedErrorMessage());
      return;
    }
    const store = stores.find(
      (s) => s.id === currentUser.storeId || s.ownerId === currentUser.id
    );
    const listing = listings.find((l) => l.id === listingId);
    if (!listing) return;
    if (currentUser.role === 'merchant' && store && listing.storeId !== store.id) {
      return;
    }
    try {
      await sbDeleteListing(
        listingId,
        listing.type,
        currentUser.role === 'merchant' ? store?.id : undefined
      );
      await refreshData();
      showToast(
        listing.type === 'service'
          ? getLocalizedText(
              language,
              'تم حذف الخدمة بنجاح',
              'Service removed',
              'Service supprimé'
            )
          : getLocalizedText(
              language,
              'تم حذف المنتج بنجاح',
              'Product removed',
              'Produit supprimé'
            )
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const updateMerchantStore: MarketplaceContextValue['updateMerchantStore'] = async (input) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    if (!currentUser || currentUser.role !== 'merchant') {
      return {
        ok: false,
        error: getLocalizedText(
          language,
          'حساب تاجر مطلوب',
          'Merchant account required',
          'Compte commerçant requis'
        ),
      };
    }
    if (!isActiveAccount(currentUser)) {
      return { ok: false, error: suspendedErrorMessage() };
    }
    if (input.phone && !isValidDzPhone(input.phone)) {
      return {
        ok: false,
        error: getLocalizedText(
          language,
          'يرجى إدخال رقم هاتف جزائري صالح للمتجر.',
          'Please enter a valid Algerian store phone number.',
          'Veuillez saisir un numéro de téléphone algérien valide.'
        ),
      };
    }
    const store = stores.find(
      (s) => s.id === currentUser.storeId || s.ownerId === currentUser.id
    );
    if (!store) {
      return {
        ok: false,
        error: getLocalizedText(
          language,
          'لم يتم العثور على متجرك',
          'Store not found',
          'Boutique introuvable'
        ),
      };
    }

    try {
      await sbUpdateStore(store.id, currentUser.id, input);
      await refreshData();
      showToast(
        getLocalizedText(
          language,
          'تم تحديث بيانات المتجر بنجاح',
          'Store details updated',
          'Informations de la boutique mises à jour'
        )
      );
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update store';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const toggleStoreVerified = async (storeId: string) => {
    if (!supabaseStatus.connected || !canAccessAdminDashboard(currentUser)) return;
    const store = stores.find((s) => s.id === storeId);
    if (!store) return;
    try {
      await sbToggleStoreVerified(storeId, !store.isVerified);
      await refreshData();
      showToast(
        language === 'ar' ? 'تم تحديث حالة اعتماد المتجر' : 'Store verification updated'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const setAdminTimeRange = useCallback(
    (range: AdminTimeRange) => {
      setAdminTimeRangeState(range);
      if (!canAccessAdminDashboard(currentUser)) return;
      if (supabaseStatus.connected) {
        setAdminDataStatus('loading');
        setAdminDataErrors([]);
        void sbFetchAdminStats(range)
          .then((rpcStats) => {
            setAdminStats(rpcStats);
            setAdminDataStatus('ready');
          })
          .catch((error: unknown) => {
            console.error('Unable to load admin statistics for the selected range.', error);
            setAdminDataErrors([
              getLocalizedText(
                languageRef.current,
                'تعذر تحميل الإحصائيات للفترة المحددة. أعد المحاولة.',
                'Could not load statistics for the selected period. Please retry.',
                'Impossible de charger les statistiques de cette période. Réessayez.'
              ),
            ]);
            setAdminDataStatus('error');
          });
      }
    },
    [currentUser, supabaseStatus.connected]
  );

  const adminSetUserStatus: MarketplaceContextValue['adminSetUserStatus'] = async (
    userId,
    status,
    reason
  ) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    const target = adminProfiles.find((u) => u.id === userId);
    const check = canManageTargetAccountStatus(currentUser, target, status);
    if (!check.allowed) {
      const msg =
        check.errorCode === 'self_suspend'
          ? getLocalizedText(language, 'لا يمكنك تعطيل حسابك الإداري.', 'Cannot suspend your own account.', 'Impossible de suspendre votre propre compte.')
          : check.errorCode === 'requires_super_admin'
            ? getLocalizedText(language, 'يتطلب هذا الإجراء صلاحية المدير العام (Super Admin).', 'Super Admin privileges required.', 'Droits Super Admin requis.')
            : getLocalizedText(language, 'غير مصرح بهذا الإجراء.', 'Unauthorized.', 'Non autorisé.');
      showToast(msg);
      return { ok: false, error: msg };
    }
    if (status === 'suspended' && reason.trim().length < 3) {
      const msg = getLocalizedText(language, 'يرجى كتابة سبب واضح للتعطيل (3 أحرف على الأقل).', 'Please enter a suspension reason (min 3 characters).', 'Veuillez indiquer un motif de suspension.');
      showToast(msg);
      return { ok: false, error: msg };
    }
    try {
      await sbAdminSetUserStatus(userId, status, reason);
      await refreshData();
      showToast(
        status === 'suspended'
          ? getLocalizedText(language, 'تم تعطيل الحساب وتسجيل السبب', 'Account suspended', 'Compte suspendu')
          : getLocalizedText(language, 'تمت إعادة تفعيل الحساب بنجاح', 'Account reactivated', 'Compte réactivé')
      );
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update user status';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const adminSetUserRole: MarketplaceContextValue['adminSetUserRole'] = async (
    userId,
    newRole,
    reason
  ) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    const target = adminProfiles.find((u) => u.id === userId);
    const activeSupers = adminProfiles.filter(
      (u) => isSuperAdminRole(u.role) && isActiveAccount(u)
    ).length;
    const check = canChangeTargetRole(currentUser, target, newRole, activeSupers);
    if (!check.allowed) {
      const msg =
        check.errorCode === 'last_super_admin'
          ? getLocalizedText(language, 'لا يمكن تخفيض آخر مدير عام نشط في المنصة.', 'Cannot demote the last active Super Admin.', 'Impossible de rétrograder le dernier Super Admin.')
          : getLocalizedText(language, 'فقط المدير العام (Super Admin) يملك صلاحية تعديل الأدوار.', 'Only Super Admin can change user roles.', 'Seul le Super Admin peut modifier les rôles.');
      showToast(msg);
      return { ok: false, error: msg };
    }
    try {
      await sbAdminSetUserRole(userId, newRole, reason);
      await refreshData();
      showToast(getLocalizedText(language, 'تم تحديث صلاحية الحساب بنجاح', 'Account role updated', 'Rôle mis à jour'));
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update role';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const adminReviewStore: MarketplaceContextValue['adminReviewStore'] = async (
    storeId,
    decision,
    reason
  ) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    if (!canAccessAdminDashboard(currentUser)) {
      return { ok: false, error: 'Admin privileges required' };
    }
    const validation = validateStoreDecision(decision, reason);
    if (!validation.valid) {
      const msg = getLocalizedText(language, 'يرجى تسجيل سبب واضح للرفض أو التعليق.', 'Please record a clear reason for rejection or suspension.', 'Motif requis pour le rejet ou la suspension.');
      showToast(msg);
      return { ok: false, error: msg };
    }
    try {
      await sbAdminReviewStore(storeId, decision, reason);
      await refreshData();
      showToast(getLocalizedText(language, 'تم حفظ قرار مراجعة المتجر', 'Store decision saved', 'Décision enregistrée'));
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to review store';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const adminReviewCourier: MarketplaceContextValue['adminReviewCourier'] = async (
    courierId,
    decision,
    reason
  ) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    if (!canAccessAdminDashboard(currentUser)) {
      return { ok: false, error: 'Admin privileges required' };
    }
    const validation = validateCourierDecision(decision, reason);
    if (!validation.valid) {
      const msg = getLocalizedText(
        language,
        'يرجى تسجيل سبب واضح لرفض طلب عامل التوصيل.',
        'Please provide a clear reason when rejecting a courier application.',
        'Veuillez indiquer un motif clair pour refuser une demande de livreur.'
      );
      showToast(msg);
      return { ok: false, error: msg };
    }
    try {
      await sbAdminReviewCourier(courierId, decision, reason);
      await refreshData();
      showToast(
        getLocalizedText(
          language,
          'تم حفظ قرار مراجعة طلب عامل التوصيل',
          'Courier application decision saved',
          'Décision sur la demande du livreur enregistrée'
        )
      );
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to review courier application';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const adminModerateListing: MarketplaceContextValue['adminModerateListing'] = async (
    itemType,
    itemId,
    status,
    reason
  ) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    if (!canAccessAdminDashboard(currentUser)) {
      return { ok: false, error: 'Admin privileges required' };
    }
    const validation = validateListingModeration(status, reason);
    if (!validation.valid) {
      const msg = getLocalizedText(language, 'يرجى كتابة سبب الإخفاء أو الرفض.', 'Please specify a moderation reason.', 'Veuillez indiquer un motif.');
      showToast(msg);
      return { ok: false, error: msg };
    }
    try {
      await sbAdminModerateListing(itemType, itemId, status, reason);
      await refreshData();
      showToast(getLocalizedText(language, 'تم تحديث حالة الإدراج بنجاح', 'Listing moderation updated', 'Annonce modérée'));
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to moderate listing';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const adminUpsertCategory: MarketplaceContextValue['adminUpsertCategory'] = async (
    payload
  ) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    if (!canAccessAdminDashboard(currentUser)) {
      return { ok: false, error: 'Admin privileges required' };
    }
    const check = validateCategoryInput(payload);
    if (!check.valid) {
      const msg = getLocalizedText(language, 'يرجى التحقق من معرف التصنيف واسمه العربي.', 'Please check category slug and Arabic name.', 'Vérifiez l’identifiant et le nom.');
      showToast(msg);
      return { ok: false, error: msg };
    }
    try {
      await sbAdminUpsertCategory({ ...payload, id: check.slug });
      await refreshData();
      showToast(getLocalizedText(language, 'تم حفظ التصنيف بنجاح', 'Category saved', 'Catégorie enregistrée'));
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save category';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const adminDeleteCategory: MarketplaceContextValue['adminDeleteCategory'] = async (
    categoryId
  ) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    if (!canAccessAdminDashboard(currentUser)) {
      return { ok: false, error: 'Admin privileges required' };
    }
    try {
      await sbAdminDeleteCategory(categoryId);
      await refreshData();
      showToast(getLocalizedText(language, 'تم حذف التصنيف', 'Category deleted', 'Catégorie supprimée'));
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to delete category';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const adminUpdateOrderStatus: MarketplaceContextValue['adminUpdateOrderStatus'] = async (
    orderId,
    status,
    reason
  ) => {
    const notReady = requireConnected();
    if (notReady) return { ok: false, error: notReady };
    if (!canAccessAdminDashboard(currentUser)) {
      return { ok: false, error: 'Admin privileges required' };
    }
    const order = orders.find((item) => item.id === orderId);
    if (!order) {
      const msg = getLocalizedText(
        language,
        'تعذر العثور على الطلب. حدّث البيانات ثم أعد المحاولة.',
        'Order not found in the current data. Refresh and retry.',
        'Commande introuvable dans les données actuelles. Actualisez puis réessayez.'
      );
      showToast(msg);
      return { ok: false, error: msg };
    }
    const validation = validateAdminOrderStatusChange(order.status, status, reason ?? '');
    if (!validation.valid) {
      const msg = getLocalizedText(
        language,
        validation.errorCode === 'reason_required'
          ? 'يتطلب هذا التجاوز سبباً واضحاً من 3 أحرف على الأقل.'
          : 'الطلب يحمل الحالة المطلوبة بالفعل.',
        validation.errorCode === 'reason_required'
          ? 'This exceptional transition requires a reason of at least 3 characters.'
          : 'The order already has the requested status.',
        validation.errorCode === 'reason_required'
          ? 'Cette transition exceptionnelle exige un motif d’au moins 3 caractères.'
          : 'La commande possède déjà ce statut.'
      );
      showToast(msg);
      return { ok: false, error: msg };
    }
    try {
      await sbAdminUpdateOrderStatus(orderId, status, reason);
      await refreshData();
      showToast(getLocalizedText(language, 'تم تحديث حالة الطلب وتسجيل التدقيق', 'Order status updated & logged', 'Statut mis à jour'));
      return { ok: true };
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to update order';
      showToast(msg);
      return { ok: false, error: msg };
    }
  };

  const updateSettings = (patch: Partial<UserSettings>): boolean => {
    if (settingsLoadedKey !== currentSettingsKey) {
      showToast(
        getLocalizedText(
          language,
          'جارٍ تحميل تفضيلات هذا الحساب. أعد المحاولة بعد لحظة.',
          'Loading this account’s preferences. Please try again in a moment.',
          'Chargement des préférences du compte. Réessayez dans un instant.'
        )
      );
      return false;
    }
    const nextSettings = { ...settingsRef.current, ...patch };
    try {
      window.localStorage.setItem(
        `${USER_SETTINGS_STORAGE_PREFIX}${currentSettingsKey}`,
        JSON.stringify(nextSettings)
      );
    } catch (error) {
      console.error('Unable to save HANOUTI settings.', error);
      showToast(
        getLocalizedText(
          language,
          'تعذر حفظ الإعدادات على هذا الجهاز.',
          'Could not save settings on this device.',
          'Impossible d’enregistrer les paramètres sur cet appareil.'
        )
      );
      return false;
    }
    settingsRef.current = nextSettings;
    setSettings(nextSettings);
    showToast(
      getLocalizedText(language, 'تم حفظ الإعدادات.', 'Settings saved.', 'Paramètres enregistrés.')
    );
    return true;
  };

  return (
    <MarketplaceContext.Provider
      value={{
        language,
        t,
        toggleLanguage,
        setLanguage,
        supabaseStatus,
        isLoadingData,
        catalogError,
        catalogWarnings,
        recheckSupabaseConnection,
        refreshData,
        activePage,
        selectedListingId,
        selectedStoreId,
        selectedThreadId,
        selectedFindOfferId,
        navigateTo,
        searchQuery,
        setSearchQuery,
        localSearchQuery,
        setLocalSearchQuery,
        activeCategory,
        setActiveCategory,
        typeFilter,
        setTypeFilter,
        wilayaFilter,
        setWilayaFilter,
        communeFilter,
        setCommuneFilter,
        priceRangeFilter,
        setPriceRangeFilter,
        minPriceInput,
        setMinPriceInput,
        maxPriceInput,
        setMaxPriceInput,
        sortBy,
        setSortBy,
        resetCatalogFilters,
        isFiltering,
        activeStores,
        activeListings,
        filteredListings,
        compareListingIds,
        toggleCompareListing,
        clearComparedListings,
        favoriteListingIds,
        toggleFavoriteListing,
        customerReferenceCoords,
        setCustomerReferenceCoords,
        searchRadiusKm,
        setSearchRadiusKm,
        nearbyStores,
        getStoreDistanceKm,
        saveCustomerSavedLocation,
        clearCustomerSavedLocation,
        currentUser,
        passwordRecoveryMode,
        login,
        signInWithGoogle,
        logout,
        requestPasswordReset,
        resendSignupConfirmation,
        completePasswordRecovery,
        dismissPasswordRecovery,
        registerCustomer,
        registerMerchant,
        registerCourier,
        updateProfile,
        createMerchantStore,
        stores,
        listings,
        categories,
        categoryRecords,
        cart,
        cartCount,
        cartSubtotalDzd,
        deliveryFeeDzd,
        isCartOpen,
        setIsCartOpen,
        addToCart,
        updateCartQty,
        removeFromCart,
        clearCart,
        orders,
        availableCouriers,
        refreshCouriers,
        placeOrder,
        placeFindOfferOrder,
        updateOrderStatus,
        assignOrderCourier,
        cancelCustomerOrder,
        updateCourierAvailabilityAndLocation,
        reviews,
        reviewReports,
        uploadReviewImages,
        submitReview,
        editReview,
        reportReview,
        moderateReview,
        dismissReviewReport,
        deleteReview,
        threads,
        unreadMessagesCount,
        realtimeConnected,
        startOrOpenThread,
        sendMessage,
        markThreadRead,
        complaints,
        submitComplaint,
        trackComplaintByCode,
        updateComplaintStatus,
        notifications,
        unreadNotificationsCount,
        markNotificationRead,
        markAllNotificationsRead,
        deleteNotification,
        clearReadNotifications,
        uploadProductImage,
        addMerchantListing,
        updateMerchantListing,
        deleteMerchantListing,
        updateMerchantStore,
        toggleStoreVerified,
        adminProfiles,
        adminAuditLogs,
        adminStats,
        adminDataStatus,
        adminDataErrors,
        adminDataHasLoaded,
        adminTimeRange,
        setAdminTimeRange,
        adminSetUserStatus,
        adminSetUserRole,
        adminReviewStore,
        adminReviewCourier,
        adminModerateListing,
        adminUpsertCategory,
        adminDeleteCategory,
        adminUpdateOrderStatus,
        settings,
        updateSettings,
        darkMode,
        setDarkMode,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </MarketplaceContext.Provider>
  );
};

export const useMarketplace = () => {
  const ctx = useContext(MarketplaceContext);
  if (!ctx) {
    throw new Error('useMarketplace must be used inside MarketplaceProvider');
  }
  return ctx;
};
