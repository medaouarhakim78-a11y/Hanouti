import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bell,
  ClipboardList,
  ExternalLink,
  LayoutDashboard,
  MessageSquare,
  Package,
  Plus,
  Search,
  ShieldCheck,
  Store as StoreIcon,
  Wrench,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  CHLEF_COMMUNES,
  getCategoryLabel,
  getCommuneLabel,
  getLocalizedText,
  getWilayaLabel,
  WILAYAS,
} from '../i18n/translations';
import type { Listing, ListingType, OrderStatus } from '../types/marketplace';
import { isActiveAccount } from '../utils/admin';
import { MerchantAnalyticsTab } from './merchant/MerchantAnalyticsTab';
import { MerchantCatalogTab } from './merchant/MerchantCatalogTab';
import { MerchantOrdersTab } from './merchant/MerchantOrdersTab';
import { MerchantOverviewTab } from './merchant/MerchantOverviewTab';
import { MerchantStoreTab } from './merchant/MerchantStoreTab';
import { MerchantFindTab } from './merchant/MerchantFindTab';
import { RegistrationReviewNotice } from './RegistrationReviewNotice';
import type {
  DashboardTab,
  MerchantAnalyticsData,
  MerchantMetrics,
  OrderFilter,
  StoreScopedOrder,
} from './merchant/merchantTypes';

export const MerchantDashboard: React.FC = () => {
  const {
    language,
    t,
    currentUser,
    stores,
    listings,
    categories,
    orders,
    availableCouriers,
    unreadMessagesCount,
    unreadNotificationsCount,
    startOrOpenThread,
    uploadProductImage,
    addMerchantListing,
    updateMerchantListing,
    deleteMerchantListing,
    updateOrderStatus,
    assignOrderCourier,
    createMerchantStore,
    updateMerchantStore,
    navigateTo,
    showToast,
  } = useMarketplace();

  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);
  const isAr = language === 'ar';
  const BackIcon = isAr ? ArrowRight : ArrowLeft;

  const store = useMemo(
    () =>
      stores.find(
        (s) =>
          s.id === currentUser?.storeId ||
          (currentUser?.id ? s.ownerId === currentUser.id : false)
      ),
    [stores, currentUser]
  );

  const [activeTab, setActiveTab] = useState<DashboardTab>('overview');

  // Inline Store Creation fallback state (if merchant has no store row yet)
  const [newStoreNameAr, setNewStoreNameAr] = useState('');
  const [newStoreNameEn, setNewStoreNameEn] = useState('');
  const [newStoreCategory, setNewStoreCategory] = useState('produce');
  const [newStoreWilaya, setNewStoreWilaya] = useState(currentUser?.wilaya || '02 - الشلف');
  const [newStoreCommune, setNewStoreCommune] = useState(currentUser?.commune || 'الشلف وسط');
  const [newStoreAddress, setNewStoreAddress] = useState('');
  const [newStorePhone, setNewStorePhone] = useState(currentUser?.phone || '');
  const [newStoreDesc, setNewStoreDesc] = useState('');
  const [storeSetupError, setStoreSetupError] = useState<string | null>(null);
  const [creatingStore, setCreatingStore] = useState(false);

  // Catalog form state coordinated across overview & catalog tab
  const [catalogFormVisible, setCatalogFormVisible] = useState(false);
  const [editingListing, setEditingListing] = useState<Listing | null>(null);
  const [initialFormType, setInitialFormType] = useState<ListingType>('product');

  // Orders Tab state
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('all');
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [assigningOrderId, setAssigningOrderId] = useState<string | null>(null);

  // Real store-scoped listings & orders
  const storeListings = useMemo(
    () => (store ? listings.filter((l) => l.storeId === store.id) : []),
    [listings, store]
  );

  const storeOrders = useMemo<StoreScopedOrder[]>(() => {
    if (!store) return [];
    return orders
      .map((order) => {
        const myItems = order.items.filter((item) => item.storeId === store.id);
        if (myItems.length === 0) return null;
        const storeSubtotal = myItems.reduce(
          (sum, item) => sum + item.unitPriceDzd * item.quantity,
          0
        );
        return {
          ...order,
          myItems,
          storeSubtotal,
        };
      })
      .filter((x): x is StoreScopedOrder => x !== null)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [orders, store]);

  // Real metrics (zero mock numbers)
  const metrics = useMemo<MerchantMetrics>(() => {
    const productItems = storeListings.filter((l) => l.type === 'product');
    const serviceItems = storeListings.filter((l) => l.type === 'service');

    const productsCount = productItems.length;
    const servicesCount = serviceItems.length;
    const activeProductsCount = productItems.filter((l) => l.isActive).length;
    const activeServicesCount = serviceItems.filter((l) => l.isActive).length;

    const activeListingsCount = storeListings.filter((l) => l.isActive).length;
    const outOfStockCount = storeListings.filter((l) => l.stock <= 0).length;
    const lowStockListings = storeListings.filter((l) => l.stock <= 5);

    const nonCancelledOrders = storeOrders.filter((o) => o.status !== 'cancelled');
    const pendingOrders = storeOrders.filter(
      (o) => o.status === 'new' || o.status === 'pending'
    );
    const inProgressOrders = storeOrders.filter((o) =>
      ['new', 'pending', 'confirmed', 'preparing', 'ready', 'shipped'].includes(o.status)
    );
    const deliveredOrders = storeOrders.filter((o) => o.status === 'delivered');
    const cancelledOrders = storeOrders.filter((o) => o.status === 'cancelled');

    const grossSalesDzd = nonCancelledOrders.reduce((sum, o) => sum + o.storeSubtotal, 0);
    const deliveredRevenueDzd = deliveredOrders.reduce((sum, o) => sum + o.storeSubtotal, 0);
    const inProgressRevenueDzd = inProgressOrders.reduce((sum, o) => sum + o.storeSubtotal, 0);
    const cancelledValueDzd = cancelledOrders.reduce((sum, o) => sum + o.storeSubtotal, 0);

    const totalUnitsSold = nonCancelledOrders.reduce(
      (sum, o) => sum + o.myItems.reduce((s, item) => s + item.quantity, 0),
      0
    );

    const avgOrderDzd =
      nonCancelledOrders.length > 0 ? Math.round(grossSalesDzd / nonCancelledOrders.length) : 0;

    const completionRate =
      storeOrders.length > 0 ? Math.round((deliveredOrders.length / storeOrders.length) * 100) : 0;
    const cancellationRate =
      storeOrders.length > 0 ? Math.round((cancelledOrders.length / storeOrders.length) * 100) : 0;

    return {
      productsCount,
      servicesCount,
      activeProductsCount,
      activeServicesCount,
      activeListingsCount,
      outOfStockCount,
      lowStockListings,
      nonCancelledCount: nonCancelledOrders.length,
      pendingCount: pendingOrders.length,
      inProgressCount: inProgressOrders.length,
      deliveredCount: deliveredOrders.length,
      cancelledCount: cancelledOrders.length,
      grossSalesDzd,
      deliveredRevenueDzd,
      inProgressRevenueDzd,
      cancelledValueDzd,
      totalUnitsSold,
      avgOrderDzd,
      completionRate,
      cancellationRate,
    };
  }, [storeListings, storeOrders]);

  // Daily (last 7 days) & Monthly (last 6 months) sales from real storeOrders
  const analyticsData = useMemo<MerchantAnalyticsData>(() => {
    const validOrders = storeOrders.filter((o) => o.status !== 'cancelled');
    const now = new Date();
    const locale = language === 'ar' ? 'ar-DZ' : language === 'fr' ? 'fr-DZ' : 'en-GB';

    const dailyBuckets: MerchantAnalyticsData['dailyBuckets'] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now);
      d.setDate(now.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate()
      ).padStart(2, '0')}`;
      const label = d.toLocaleDateString(locale, { weekday: 'short', day: 'numeric' });
      dailyBuckets.push({ key, label, salesDzd: 0, count: 0 });
    }

    const monthlyBuckets: MerchantAnalyticsData['monthlyBuckets'] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString(locale, { month: 'short', year: 'numeric' });
      monthlyBuckets.push({ key, label, salesDzd: 0, count: 0 });
    }

    const dailyMap = new Map(dailyBuckets.map((b) => [b.key, b]));
    const monthlyMap = new Map(monthlyBuckets.map((b) => [b.key, b]));

    const productSalesMap = new Map<
      string,
      { listingId: string; titleAr: string; titleEn: string; units: number; revenueDzd: number }
    >();

    for (const order of validOrders) {
      const dt = new Date(order.createdAt);
      const dayKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(
        dt.getDate()
      ).padStart(2, '0')}`;
      const monthKey = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;

      const dBucket = dailyMap.get(dayKey);
      if (dBucket) {
        dBucket.salesDzd += order.storeSubtotal;
        dBucket.count += 1;
      }

      const mBucket = monthlyMap.get(monthKey);
      if (mBucket) {
        mBucket.salesDzd += order.storeSubtotal;
        mBucket.count += 1;
      }

      for (const item of order.myItems) {
        const key = item.listingId || item.titleAr;
        const prev = productSalesMap.get(key) ?? {
          listingId: item.listingId,
          titleAr: item.titleAr,
          titleEn: item.titleEn,
          units: 0,
          revenueDzd: 0,
        };
        prev.units += item.quantity;
        prev.revenueDzd += item.unitPriceDzd * item.quantity;
        productSalesMap.set(key, prev);
      }
    }

    const maxDailySales = Math.max(...dailyBuckets.map((b) => b.salesDzd), 0);
    const maxMonthlySales = Math.max(...monthlyBuckets.map((b) => b.salesDzd), 0);
    const todaySalesDzd = dailyBuckets[dailyBuckets.length - 1]?.salesDzd ?? 0;
    const currentMonthSalesDzd = monthlyBuckets[monthlyBuckets.length - 1]?.salesDzd ?? 0;

    const topProducts = Array.from(productSalesMap.values())
      .sort((a, b) => b.units - a.units || b.revenueDzd - a.revenueDzd)
      .slice(0, 8);

    return {
      dailyBuckets,
      monthlyBuckets,
      maxDailySales,
      maxMonthlySales,
      todaySalesDzd,
      currentMonthSalesDzd,
      topProducts,
    };
  }, [storeOrders, language]);

  const filteredOrders = useMemo(() => {
    return storeOrders.filter((o) => {
      if (orderFilter === 'all') return true;
      if (orderFilter === 'pending') return o.status === 'new' || o.status === 'pending';
      if (orderFilter === 'active') {
        return ['confirmed', 'preparing', 'ready', 'shipped'].includes(o.status);
      }
      if (orderFilter === 'delivered') return o.status === 'delivered';
      if (orderFilter === 'cancelled') return o.status === 'cancelled';
      return true;
    });
  }, [storeOrders, orderFilter]);

  // Guard: not signed in as merchant
  if (!currentUser || currentUser.role !== 'merchant') {
    return (
      <main className="max-w-3xl mx-auto px-4 py-12 text-center space-y-4">
        <p className="text-base font-medium text-[#111C17]">
          {txt(
            'يرجى تسجيل الدخول بحساب تاجر للوصول إلى لوحة التحكم.',
            'Please sign in with a merchant account to access the Merchant Dashboard.',
            'Veuillez vous connecter avec un compte commerçant.'
          )}
        </p>
        <button
          type="button"
          onClick={() => navigateTo('account')}
          className="px-5 py-2.5 rounded-lg bg-[#0B3B2C] text-white text-sm font-semibold cursor-pointer"
        >
          {t.accountHub}
        </button>
      </main>
    );
  }

  // Guard: signed-in merchant has no store yet -> inline store setup
  if (!store) {
    const handleCreateStore = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!newStoreNameAr.trim()) return;
      setStoreSetupError(null);
      setCreatingStore(true);
      try {
        const res = await createMerchantStore({
          nameAr: newStoreNameAr,
          nameEn: newStoreNameEn || newStoreNameAr,
          categoryId: newStoreCategory,
          description: newStoreDesc,
          address: newStoreAddress || newStoreCommune,
          phone: newStorePhone || currentUser.phone,
          wilaya: newStoreWilaya,
          commune: newStoreCommune,
        });
        if (!res.ok) {
          setStoreSetupError(res.error ?? 'Failed to create store');
        }
      } finally {
        setCreatingStore(false);
      }
    };

    return (
      <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => navigateTo('account')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52635B] hover:text-[#0B3B2C] cursor-pointer"
          >
            <BackIcon className="w-3.5 h-3.5" />
            <span>{t.accountHub}</span>
          </button>
          <div className="flex items-center gap-2.5 pt-1">
            <StoreIcon className="w-6 h-6 text-[#0B3B2C]" />
            <h1 className="text-2xl font-bold text-[#111C17]">
              {txt(
                'أكمل إعداد متجرك على حانوتي',
                'Complete Your HANOUTI Store Setup',
                'Complétez la configuration de votre boutique'
              )}
            </h1>
          </div>
          <p className="text-sm text-[#52635B]">
            {txt(
              `مرحباً ${currentUser.fullName}، أنشئ واجهة متجرك الآن للبدء في نشر المنتجات والخدمات واستقبال طلبات زبائن الشلف.`,
              `Welcome ${currentUser.fullName}. Create your storefront below to publish products, services, and manage orders.`,
              `Bienvenue ${currentUser.fullName}. Créez votre boutique pour publier vos produits et services.`
            )}
          </p>
        </div>

        {storeSetupError && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800">
            {storeSetupError}
          </div>
        )}

        <form
          onSubmit={(e) => void handleCreateStore(e)}
          className="bg-white border border-[#E2E7E4] rounded-2xl p-6 sm:p-8 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.storeNameAr}</label>
              <input
                type="text"
                required
                value={newStoreNameAr}
                onChange={(e) => setNewStoreNameAr(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.storeNameEn}</label>
              <input
                type="text"
                value={newStoreNameEn}
                onChange={(e) => setNewStoreNameEn(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.storeCategory}</label>
              <select
                value={newStoreCategory}
                onChange={(e) => setNewStoreCategory(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#E2E7E4] text-sm bg-white"
              >
                {categories.filter((c) => c.id !== 'all').map((c) => (
                  <option key={c.id} value={c.id}>
                    {getCategoryLabel(c, language)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.wilaya}</label>
              <select
                value={newStoreWilaya}
                onChange={(e) => setNewStoreWilaya(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#E2E7E4] text-sm bg-white"
              >
                {WILAYAS.map((w) => (
                  <option key={w.id} value={w.nameAr}>
                    {getWilayaLabel(w.nameAr, language)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.commune}</label>
              <select
                value={newStoreCommune}
                onChange={(e) => setNewStoreCommune(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#E2E7E4] text-sm bg-white"
              >
                {CHLEF_COMMUNES.map((c) => (
                  <option key={c.id} value={c.nameAr}>
                    {getCommuneLabel(c.nameAr, language)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.phone}</label>
              <input
                type="tel"
                required
                value={newStorePhone}
                onChange={(e) => setNewStorePhone(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.address}</label>
              <input
                type="text"
                required
                value={newStoreAddress}
                onChange={(e) => setNewStoreAddress(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">{t.storeDescription}</label>
            <textarea
              rows={2}
              required
              value={newStoreDesc}
              onChange={(e) => setNewStoreDesc(e.target.value)}
              className="w-full p-3 rounded-lg border border-[#E2E7E4] text-sm"
            />
          </div>

          <button
            type="submit"
            disabled={creatingStore}
            className="w-full h-11 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
          >
            {txt(
              'إنشاء المتجر والدخول للوحة التحكم',
              'Create Store & Open Dashboard',
              'Créer la boutique et accéder au tableau de bord'
            )}
          </button>
        </form>
      </main>
    );
  }

  if (
    currentUser.accountStatus !== 'suspended' &&
    currentUser.registrationStatus &&
    currentUser.registrationStatus !== 'approved'
  ) {
    return (
      <RegistrationReviewNotice
        status={currentUser.registrationStatus}
        reason={currentUser.registrationDecisionReason}
        language={language}
      />
    );
  }

  // Handlers linking Overview / Header buttons to Catalog Form
  const handleOpenAddListing = (type: ListingType) => {
    setEditingListing(null);
    setInitialFormType(type);
    setCatalogFormVisible(true);
    setActiveTab('products');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenEditListing = (item: Listing) => {
    setEditingListing(item);
    setInitialFormType(item.type);
    setCatalogFormVisible(true);
    setActiveTab('products');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleCloseListingForm = () => {
    setCatalogFormVisible(false);
    setEditingListing(null);
  };

  const handleOrderAction = async (orderId: string, nextStatus: OrderStatus) => {
    setUpdatingOrderId(orderId);
    try {
      await updateOrderStatus(orderId, nextStatus);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleAssignCourier = async (orderId: string, courierId: string) => {
    setAssigningOrderId(orderId);
    try {
      await assignOrderCourier(orderId, courierId);
    } finally {
      setAssigningOrderId(null);
    }
  };

  const handleMessageCustomer = async (order: StoreScopedOrder) => {
    if (!store) return;
    const threadId = await startOrOpenThread(store.id, {
      orderId: order.id,
      targetCustomerId: order.customerId,
      subject: txt(
        `بخصوص الطلب ${order.id}`,
        `Regarding Order ${order.id}`,
        `Concernant la commande ${order.id}`
      ),
    });
    if (threadId) {
      navigateTo('messages', { threadId });
    }
  };

  const navItems: Array<{
    id: DashboardTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    {
      id: 'overview',
      label: txt('الرئيسية', 'Overview', 'Accueil'),
      icon: LayoutDashboard,
    },
    {
      id: 'products',
      label: txt('المنتجات والخدمات', 'Products & Services', 'Produits & Services'),
      icon: Package,
      count: storeListings.length,
    },
    {
      id: 'orders',
      label: txt('إدارة الطلبات', 'Orders', 'Commandes'),
      icon: ClipboardList,
      count: metrics.pendingCount > 0 ? metrics.pendingCount : storeOrders.length,
    },
    {
      id: 'find',
      label: txt('HANOUTI FIND', 'HANOUTI FIND', 'HANOUTI FIND'),
      icon: Search,
    },
    {
      id: 'store',
      label: txt('إدارة المتجر', 'Store Settings', 'Boutique & GPS'),
      icon: StoreIcon,
    },
    {
      id: 'analytics',
      label: txt('الإحصائيات', 'Analytics', 'Statistiques'),
      icon: BarChart3,
    },
  ];

  const storeStatusLabel =
    store.isActive !== false
      ? txt('متجر نشط', 'Active Store', 'Boutique active')
      : txt('متوقف مؤقتاً', 'Paused', 'En pause');

  const verificationLabel = store.isVerified
    ? txt('معتمد من حانوتي', 'Verified', 'Vérifiée')
    : txt('بانتظار الاعتماد', 'Pending Verification', 'En attente de validation');

  const storeTitle = getLocalizedText(language, store.nameAr, store.nameEn, store.nameEn);

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {!isActiveAccount(currentUser) && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-2xl p-4 sm:p-5 text-red-900 space-y-1"
        >
          <div className="text-sm font-bold">
            {txt(
              'تم تعليق حساب التاجر مؤقتاً من طرف الإدارة',
              'Your merchant account is currently suspended',
              'Votre compte commerçant est actuellement suspendu'
            )}
          </div>
          {currentUser.suspensionReason && (
            <p className="text-xs text-red-800">{currentUser.suspensionReason}</p>
          )}
        </div>
      )}

      {/* Top Workspace Header */}
      <header className="bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => navigateTo('account')}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52635B] hover:text-[#0B3B2C] cursor-pointer"
          >
            <BackIcon className="w-3.5 h-3.5" />
            <span>{t.accountHub}</span>
          </button>

          <h1 className="text-xl sm:text-2xl font-bold text-[#111C17]">
            {txt(
              `لوحة تحكم التاجر — ${storeTitle}`,
              `Merchant Dashboard — ${storeTitle}`,
              `Tableau de bord commerçant — ${storeTitle}`
            )}
          </h1>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-[#52635B]">
            <span className="font-medium text-[#0B3B2C]">
              {txt(
                `مرحباً، ${currentUser.fullName}`,
                `Welcome, ${currentUser.fullName}`,
                `Bonjour, ${currentUser.fullName}`
              )}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {getCommuneLabel(store.commune, language)}، {getWilayaLabel(store.wilaya, language)}
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={
                store.isActive !== false ? 'text-[#0B3B2C] font-medium' : 'text-[#8E6B16] font-medium'
              }
            >
              {storeStatusLabel}
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1">
              <ShieldCheck
                className={`w-3.5 h-3.5 ${store.isVerified ? 'text-[#C59B38]' : 'text-[#52635B]'}`}
              />
              {verificationLabel}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigateTo('messages')}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] bg-white text-xs sm:text-sm font-semibold text-[#111C17] whitespace-nowrap cursor-pointer"
          >
            <MessageSquare className="w-4 h-4 text-[#0B3B2C]" />
            <span>{t.messagesTitle}</span>
            {unreadMessagesCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#C59B38] text-[#111C17] text-[11px] font-bold tabular-nums">
                {unreadMessagesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => navigateTo('notifications')}
            className="inline-flex items-center gap-1.5 px-3 py-2.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] bg-white text-xs sm:text-sm font-semibold text-[#111C17] whitespace-nowrap cursor-pointer"
          >
            <Bell className="w-4 h-4 text-[#0B3B2C]" />
            <span className="hidden sm:inline">{t.notificationsCenter}</span>
            {unreadNotificationsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#C59B38] text-[#111C17] text-[11px] font-bold tabular-nums">
                {unreadNotificationsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => navigateTo('storefront', { storeId: store.id })}
            className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] bg-white text-xs sm:text-sm font-semibold text-[#111C17] whitespace-nowrap cursor-pointer"
          >
            <ExternalLink className="w-4 h-4 text-[#0B3B2C]" />
            <span>{t.visitStore}</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenAddListing('product')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] text-white text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{txt('إضافة منتج', 'Add Product', 'Ajouter produit')}</span>
          </button>

          <button
            type="button"
            onClick={() => handleOpenAddListing('service')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-[#C59B38] hover:bg-[#AD862A] text-[#111C17] text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer"
          >
            <Wrench className="w-4 h-4" />
            <span>{txt('إضافة خدمة', 'Add Service', 'Ajouter service')}</span>
          </button>
        </div>
      </header>

      {/* Mobile / Tablet Navigation Bar */}
      <nav
        aria-label={t.merchantDashTitle}
        className="lg:hidden flex items-center gap-1.5 overflow-x-auto pb-1"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                active
                  ? 'bg-[#0B3B2C] text-white'
                  : 'bg-white border border-[#E2E7E4] text-[#52635B] hover:text-[#111C17]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{item.label}</span>
              {typeof item.count === 'number' && (
                <span className={`tabular-nums text-[11px] ${active ? 'text-[#D4AF37]' : 'text-[#52635B]'}`}>
                  ({item.count})
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Desktop Sidebar + Main Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="hidden lg:block lg:col-span-3 bg-white border border-[#E2E7E4] rounded-2xl p-3 space-y-1 sticky top-24">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0B3B2C] text-white'
                    : 'text-[#52635B] hover:bg-[#FAFBF9] hover:text-[#111C17]'
                }`}
              >
                <span className="flex items-center gap-2.5 whitespace-nowrap">
                  <Icon className={`w-4 h-4 ${active ? 'text-[#D4AF37]' : 'text-[#0B3B2C]'}`} />
                  <span>{item.label}</span>
                </span>
                {typeof item.count === 'number' && (
                  <span
                    className={`text-xs font-mono-tabular ${
                      active ? 'text-[#D4AF37]' : 'text-[#52635B]'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}

          <div className="pt-3 mt-3 border-t border-[#E2E7E4] px-2 space-y-1.5 text-xs text-[#52635B]">
            <div className="flex items-center justify-between">
              <span>{t.storeRating}</span>
              <span className="font-bold text-[#8E6B16] tabular-nums">
                {store.reviewCount > 0
                  ? `${store.rating.toFixed(1)} / 5.0 (${store.reviewCount})`
                  : t.noReviewsYet}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>{txt('المنتجات / الخدمات', 'Products / Services', 'Produits / Services')}</span>
              <span className="font-bold text-[#111C17] tabular-nums">
                {metrics.productsCount} / {metrics.servicesCount}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span>{txt('الطلبات المعلقة', 'Pending Orders', 'Commandes en attente')}</span>
              <span className="font-bold text-[#111C17] tabular-nums">{metrics.pendingCount}</span>
            </div>
          </div>
        </aside>

        <div className="lg:col-span-9 space-y-6">
          {activeTab === 'overview' && (
            <MerchantOverviewTab
              language={language}
              currentUser={currentUser}
              store={store}
              storeListings={storeListings}
              storeOrders={storeOrders}
              metrics={metrics}
              updatingOrderId={updatingOrderId}
              outOfStockLabel={t.outOfStock}
              onSelectTab={setActiveTab}
              onAddListing={handleOpenAddListing}
              onEditListing={handleOpenEditListing}
              onOrderAction={handleOrderAction}
            />
          )}

          {activeTab === 'products' && (
            <MerchantCatalogTab
              language={language}
              store={store}
              storeListings={storeListings}
              productsCount={metrics.productsCount}
              servicesCount={metrics.servicesCount}
              formVisible={catalogFormVisible}
              editingListing={editingListing}
              initialFormType={initialFormType}
              onOpenAdd={handleOpenAddListing}
              onOpenEdit={handleOpenEditListing}
              onCloseForm={handleCloseListingForm}
              uploadProductImage={uploadProductImage}
              addMerchantListing={addMerchantListing}
              updateMerchantListing={updateMerchantListing}
              deleteMerchantListing={deleteMerchantListing}
              navigateTo={navigateTo}
              labels={{
                allTypes: t.allTypes,
                productsOnly: t.productsOnly,
                servicesOnly: t.servicesOnly,
                listingType: t.listingType,
                storeCategory: t.storeCategory,
                titleAr: t.titleAr,
                titleEn: t.titleEn,
                priceDzd: t.priceDzd,
                originalPriceDzd: t.originalPriceDzd,
                stockQty: t.stockQty,
                specialOfferFlag: t.specialOfferFlag,
                saveListing: t.saveListing,
                inStock: t.inStock,
                outOfStock: t.outOfStock,
                serviceAvailable: t.serviceAvailable,
                deleteLabel: t.delete,
              }}
            />
          )}

          {activeTab === 'orders' && (
            <MerchantOrdersTab
              language={language}
              store={store}
              storeOrders={storeOrders}
              filteredOrders={filteredOrders}
              metrics={metrics}
              orderFilter={orderFilter}
              updatingOrderId={updatingOrderId}
              availableCouriers={availableCouriers}
              assigningOrderId={assigningOrderId}
              noOrdersLabel={t.noOrdersYet}
              onFilterChange={setOrderFilter}
              onOrderAction={handleOrderAction}
              onAssignCourier={handleAssignCourier}
              onMessageCustomer={handleMessageCustomer}
            />
          )}

          {activeTab === 'find' && (
            <MerchantFindTab language={language} store={store} showToast={showToast} />
          )}

          {activeTab === 'store' && (
            <MerchantStoreTab
              language={language}
              store={store}
              storeStatusLabel={storeStatusLabel}
              verificationLabel={verificationLabel}
              labels={{
                storeNameAr: t.storeNameAr,
                storeNameEn: t.storeNameEn,
                storeCategory: t.storeCategory,
                phone: t.phone,
                wilaya: t.wilaya,
                commune: t.commune,
                address: t.address,
              }}
              uploadProductImage={uploadProductImage}
              updateMerchantStore={updateMerchantStore}
              navigateTo={navigateTo}
            />
          )}

          {activeTab === 'analytics' && (
            <MerchantAnalyticsTab
              language={language}
              metrics={metrics}
              analyticsData={analyticsData}
              storeListings={storeListings}
              outOfStockLabel={t.outOfStock}
              productBadgeLabel={t.productBadge}
              serviceBadgeLabel={t.serviceBadge}
            />
          )}
        </div>
      </div>
    </main>
  );
};
