import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Bike,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  MapPin,
  Navigation,
  Package,
  Phone,
  ShieldCheck,
  Store as StoreIcon,
  Truck,
  XCircle,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  CHLEF_COMMUNES,
  formatDzd,
  getCommuneLabel,
  getLocalizedText,
  getOrderStatusLabel,
  getVehicleTypeLabel,
  getWilayaLabel,
  WILAYAS,
} from '../i18n/translations';
import type { OrderStatus, Store, VehicleType } from '../types/marketplace';
import { isActiveAccount } from '../utils/admin';
import {
  buildOpenStreetMapDirectionsUrl,
  formatCoordPair,
  getCommuneFallbackCoords,
  requestCurrentPosition,
} from '../utils/geo';
import { DeliveryRouteMap } from './maps/LazyMaps';
import { RegistrationReviewNotice } from './RegistrationReviewNotice';

type CourierOrderFilter = 'all' | 'pickup' | 'shipped' | 'delivered';

export const CourierDashboard: React.FC = () => {
  const {
    language,
    t,
    currentUser,
    orders,
    stores,
    notifications,
    markNotificationRead,
    updateOrderStatus,
    updateCourierAvailabilityAndLocation,
    navigateTo,
    showToast,
  } = useMarketplace();

  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);
  const isAr = language === 'ar';
  const BackIcon = isAr ? ArrowRight : ArrowLeft;
  const dateLocale = isAr ? 'ar-DZ' : language === 'fr' ? 'fr-DZ' : 'en-GB';

  const [orderFilter, setOrderFilter] = useState<CourierOrderFilter>('all');
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);
  const [updatingAvailability, setUpdatingAvailability] = useState(false);
  const [locatingGps, setLocatingGps] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const [vehicleType, setVehicleType] = useState<VehicleType>(
    currentUser?.vehicleType ?? 'motorcycle'
  );
  const [wilaya, setWilaya] = useState(currentUser?.wilaya ?? '02 - الشلف');
  const [commune, setCommune] = useState(currentUser?.commune ?? 'الشلف وسط');
  const [savingSettings, setSavingSettings] = useState(false);

  const assignedOrders = useMemo(() => {
    if (!currentUser) return [];
    return orders
      .filter((o) => o.courierId === currentUser.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [orders, currentUser]);

  const metrics = useMemo(() => {
    const pickupOrders = assignedOrders.filter((o) =>
      ['new', 'pending', 'confirmed', 'preparing', 'ready'].includes(o.status)
    );
    const shippedOrders = assignedOrders.filter((o) => o.status === 'shipped');
    const deliveredOrders = assignedOrders.filter((o) => o.status === 'delivered');
    const deliveryFeesEarned = deliveredOrders.reduce((s, o) => s + o.deliveryFeeDzd, 0);
    const codToCollect = [...pickupOrders, ...shippedOrders].reduce((s, o) => s + o.totalDzd, 0);

    return {
      total: assignedOrders.length,
      pickupCount: pickupOrders.length,
      shippedCount: shippedOrders.length,
      deliveredCount: deliveredOrders.length,
      deliveryFeesEarned,
      codToCollect,
    };
  }, [assignedOrders]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') return assignedOrders;
    if (orderFilter === 'pickup') {
      return assignedOrders.filter((o) =>
        ['new', 'pending', 'confirmed', 'preparing', 'ready'].includes(o.status)
      );
    }
    if (orderFilter === 'shipped') {
      return assignedOrders.filter((o) => o.status === 'shipped');
    }
    return assignedOrders.filter((o) => o.status === 'delivered');
  }, [assignedOrders, orderFilter]);

  const unreadNotifs = useMemo(
    () => notifications.filter((n) => !n.isRead),
    [notifications]
  );

  if (!currentUser || currentUser.role !== 'courier') {
    return (
      <main className="max-w-3xl mx-auto px-4 py-12 text-center space-y-4">
        <p className="text-base font-medium text-[#111C17]">
          {txt(
            'يرجى تسجيل الدخول بحساب عامل توصيل للوصول إلى هذه البوابة.',
            'Please sign in with a courier account to access the Courier Portal.',
            'Veuillez vous connecter avec un compte livreur.'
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

  const handleToggleAvailability = async () => {
    setUpdatingAvailability(true);
    try {
      await updateCourierAvailabilityAndLocation({
        isAvailable: !(currentUser.isAvailable ?? true),
      });
    } finally {
      setUpdatingAvailability(false);
    }
  };

  const handleSavePreferences = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await updateCourierAvailabilityAndLocation({
        vehicleType,
        wilaya,
        commune,
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleShareExplicitGps = async () => {
    setGpsError(null);
    setLocatingGps(true);
    try {
      const result = await requestCurrentPosition();
      if (!result.ok) {
        setGpsError(isAr ? result.messageAr : result.messageEn);
        return;
      }
      await updateCourierAvailabilityAndLocation({
        latitude: result.coords.lat,
        longitude: result.coords.lng,
        consentExplicit: true,
      });
    } finally {
      setLocatingGps(false);
    }
  };

  const handleClearGps = async () => {
    setGpsError(null);
    setLocatingGps(true);
    try {
      await updateCourierAvailabilityAndLocation({
        latitude: null,
        longitude: null,
      });
    } finally {
      setLocatingGps(false);
    }
  };

  const handleCourierStatusUpdate = async (orderId: string, nextStatus: OrderStatus) => {
    if (nextStatus !== 'shipped' && nextStatus !== 'delivered') {
      showToast(txt('إجراء غير مسموح للمندوب', 'Action not permitted', 'Action non autorisée'));
      return;
    }
    setUpdatingOrderId(orderId);
    try {
      await updateOrderStatus(orderId, nextStatus);
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const isAvailable = currentUser.isAvailable ?? true;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
      {!isActiveAccount(currentUser) && (
        <div
          role="alert"
          className="bg-red-50 border border-red-200 rounded-2xl p-4 sm:p-5 text-red-900 space-y-1"
        >
          <div className="text-sm font-bold">
            {txt(
              'تم تعليق حساب عامل التوصيل مؤقتاً من طرف الإدارة',
              'Your courier account is currently suspended',
              'Votre compte livreur est actuellement suspendu'
            )}
          </div>
          {currentUser.suspensionReason && (
            <p className="text-xs text-red-800">{currentUser.suspensionReason}</p>
          )}
        </div>
      )}

      {/* Header */}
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

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-[#111C17]">
              {txt(
                `بوابة عامل التوصيل — ${currentUser.fullName}`,
                `Courier Portal — ${currentUser.fullName}`,
                `Espace livreur — ${currentUser.fullName}`
              )}
            </h1>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                isAvailable
                  ? 'bg-[#EBF3EF] text-[#0B3B2C]'
                  : 'bg-[#F3F5F2] text-[#52635B]'
              }`}
            >
              {isAvailable
                ? txt('متاح للتوصيل', 'Available', 'Disponible')
                : txt('غير متاح حالياً', 'Unavailable', 'Indisponible')}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm text-[#52635B]">
            <span className="inline-flex items-center gap-1 text-[#0B3B2C] font-medium">
              <Bike className="w-4 h-4" />
              {getVehicleTypeLabel(currentUser.vehicleType, language)}
            </span>
            <span aria-hidden="true">·</span>
            <span>
              {getCommuneLabel(currentUser.commune, language)}،{' '}
              {getWilayaLabel(currentUser.wilaya, language)}
            </span>
            {currentUser.phone && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">{currentUser.phone}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => navigateTo('notifications')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] bg-white text-xs sm:text-sm font-semibold text-[#111C17] cursor-pointer"
          >
            <Bell className="w-4 h-4 text-[#0B3B2C]" />
            <span>{t.notificationsCenter}</span>
            {unreadNotifs.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#C59B38] text-[#111C17] text-[11px] font-bold tabular-nums">
                {unreadNotifs.length}
              </span>
            )}
          </button>

          <button
            type="button"
            disabled={updatingAvailability}
            onClick={() => void handleToggleAvailability()}
            className={`px-4 py-2.5 rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
              isAvailable
                ? 'border border-[#E2E7E4] bg-white hover:bg-[#FAFBF9] text-[#111C17]'
                : 'bg-[#0B3B2C] hover:bg-[#082D21] text-white'
            }`}
          >
            {isAvailable
              ? txt('تعيين كغير متاح', 'Set Unavailable', 'Passer indisponible')
              : txt('تفعيل التوفر للاستلام', 'Go Available', 'Passer disponible')}
          </button>
        </div>
      </header>

      {/* KPI Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E2E7E4] rounded-xl p-5 space-y-1">
          <div className="text-xs text-[#52635B]">
            {txt('الطلبات المسندة إليك', 'Assigned Orders', 'Commandes assignées')}
          </div>
          <div className="text-2xl font-bold text-[#111C17] tabular-nums">{metrics.total}</div>
          <div className="text-xs text-[#52635B] tabular-nums">
            {txt(
              `${metrics.pickupCount} للاستلام · ${metrics.shippedCount} في الطريق`,
              `${metrics.pickupCount} pickup · ${metrics.shippedCount} active`,
              `${metrics.pickupCount} à récupérer · ${metrics.shippedCount} en cours`
            )}
          </div>
        </div>

        <div className="bg-white border border-[#E2E7E4] rounded-xl p-5 space-y-1">
          <div className="text-xs text-[#52635B]">
            {txt('تم تسليمها بنجاح', 'Delivered Orders', 'Commandes livrées')}
          </div>
          <div className="text-2xl font-bold text-[#0B3B2C] tabular-nums">
            {metrics.deliveredCount}
          </div>
        </div>

        <div className="bg-white border border-[#E2E7E4] rounded-xl p-5 space-y-1">
          <div className="text-xs text-[#52635B]">
            {txt('مبالغ التحصيل (COD)', 'Active COD to Collect', 'Montants COD à encaisser')}
          </div>
          <div className="text-xl sm:text-2xl font-bold text-[#8E6B16] tabular-nums">
            {formatDzd(metrics.codToCollect, language)}
          </div>
        </div>

        <div className="bg-white border border-[#E2E7E4] rounded-xl p-5 space-y-1">
          <div className="text-xs text-[#52635B]">
            {txt('إجمالي رسوم التوصيل المكتملة', 'Delivery Fees Earned', 'Frais de livraison livrés')}
          </div>
          <div className="text-xl sm:text-2xl font-bold text-[#0B3B2C] tabular-nums">
            {formatDzd(metrics.deliveryFeesEarned, language)}
          </div>
        </div>
      </section>

      {/* Unread Notifications Quick Strip */}
      {unreadNotifs.length > 0 && (
        <section className="bg-white border border-[#C59B38]/40 rounded-2xl p-5 space-y-3">
          <div className="flex items-center gap-2 text-sm font-bold text-[#111C17]">
            <Bell className="w-4 h-4 text-[#C59B38]" />
            <span>
              {txt(
                `إشعارات جديدة (${unreadNotifs.length})`,
                `Unread Alerts (${unreadNotifs.length})`,
                `Nouvelles notifications (${unreadNotifs.length})`
              )}
            </span>
          </div>
          <div className="divide-y divide-[#E2E7E4]">
            {unreadNotifs.slice(0, 4).map((n) => (
              <div key={n.id} className="py-2.5 flex items-start justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs sm:text-sm font-bold text-[#111C17]">
                    {isAr ? n.titleAr : n.titleEn}
                  </div>
                  <p className="text-xs text-[#52635B]">{isAr ? n.bodyAr : n.bodyEn}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void markNotificationRead(n.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#E2E7E4] text-xs font-medium text-[#0B3B2C] shrink-0 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>{txt('مقروء', 'Read', 'Lu')}</span>
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Opt-in GPS + Work Zone Card */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <form
          onSubmit={(e) => void handleSavePreferences(e)}
          className="lg:col-span-6 bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <Truck className="w-4 h-4 text-[#0B3B2C]" />
            <h2 className="text-base font-bold text-[#111C17]">
              {txt('منطقة العمل ووسيلة التوصيل', 'Work Zone & Vehicle', 'Zone et véhicule')}
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.vehicleType}</label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                className="w-full h-10 px-3 rounded-lg border border-[#E2E7E4] text-xs sm:text-sm bg-white"
              >
                {(['motorcycle', 'car', 'van', 'bicycle'] as const).map((vt) => (
                  <option key={vt} value={vt}>
                    {getVehicleTypeLabel(vt, language)}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.wilaya}</label>
              <select
                value={wilaya}
                onChange={(e) => setWilaya(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E2E7E4] text-xs sm:text-sm bg-white"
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
                value={commune}
                onChange={(e) => setCommune(e.target.value)}
                className="w-full h-10 px-3 rounded-lg border border-[#E2E7E4] text-xs sm:text-sm bg-white"
              >
                {CHLEF_COMMUNES.map((c) => (
                  <option key={c.id} value={c.nameAr}>
                    {getCommuneLabel(c.nameAr, language)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="submit"
            disabled={savingSettings}
            className="px-4 py-2 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            {savingSettings
              ? txt('جاري الحفظ...', 'Saving...', 'Enregistrement...')
              : txt('حفظ منطقة التوصيل', 'Save Work Zone', 'Enregistrer la zone')}
          </button>
        </form>

        <div className="lg:col-span-6 bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Navigation className="w-4 h-4 text-[#0B3B2C]" />
              <h2 className="text-base font-bold text-[#111C17]">
                {txt('تحديث الموقع الاختياري (GPS)', 'Optional GPS Check-in', 'Position GPS optionnelle')}
              </h2>
            </div>
            {typeof currentUser.savedLatitude === 'number' &&
              typeof currentUser.savedLongitude === 'number' && (
                <span className="font-mono-tabular text-xs font-semibold text-[#0B3B2C]">
                  {formatCoordPair(currentUser.savedLatitude, currentUser.savedLongitude)}
                </span>
              )}
          </div>

          <p className="text-xs text-[#52635B] flex items-start gap-1.5 leading-relaxed">
            <ShieldCheck className="w-4 h-4 text-[#C59B38] shrink-0 mt-0.5" />
            <span>
              {txt(
                'الخصوصية أولاً: لا يتم تتبع موقعك في الخلفية إطلاقاً. يُحدّث موقعك فقط عند ضغطك يدوياً على زر تحديد الموقع.',
                'Privacy-first: zero background GPS tracking. Coordinates update only when you explicitly click the button below.',
                'Confidentialité : aucun suivi en arrière-plan. Votre position n’est enregistrée que sur action manuelle.'
              )}
            </span>
          </p>

          {gpsError && (
            <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
              {gpsError}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={locatingGps}
              onClick={() => void handleShareExplicitGps()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <MapPin className="w-4 h-4 text-[#D4AF37]" />
              <span>
                {locatingGps
                  ? txt('جاري التحديد...', 'Locating...', 'Localisation...')
                  : txt(
                      'تحديث موقعي الحالي بموافقتي',
                      'Update My Current GPS',
                      'Mettre à jour ma position GPS'
                    )}
              </span>
            </button>

            {typeof currentUser.savedLatitude === 'number' && (
              <button
                type="button"
                disabled={locatingGps}
                onClick={() => void handleClearGps()}
                className="px-3.5 py-2 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
              >
                {txt('حذف الموقع', 'Clear GPS', 'Effacer GPS')}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Assigned Orders List */}
      <section className="space-y-4">
        <div className="bg-white border border-[#E2E7E4] rounded-2xl p-3 flex items-center gap-1.5 overflow-x-auto">
          {(
            [
              ['all', txt('كل الطلبات المسندة', 'All Assigned', 'Toutes'), metrics.total],
              ['pickup', txt('جاهز / قيد التحضير للاستلام', 'To Pick Up', 'À récupérer'), metrics.pickupCount],
              ['shipped', txt('خرج للتوصيل', 'Out for Delivery', 'En cours'), metrics.shippedCount],
              ['delivered', txt('تم التسليم', 'Delivered', 'Livrées'), metrics.deliveredCount],
            ] as const
          ).map(([key, label, count]) => (
            <button
              key={key}
              type="button"
              onClick={() => setOrderFilter(key)}
              className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                orderFilter === key
                  ? 'bg-[#0B3B2C] text-white'
                  : 'text-[#52635B] hover:bg-[#FAFBF9] hover:text-[#111C17]'
              }`}
            >
              {label} <span className="tabular-nums opacity-80">({count})</span>
            </button>
          ))}
        </div>

        {filteredOrders.length === 0 ? (
          <div className="bg-white border border-[#E2E7E4] rounded-2xl p-10 text-center space-y-2">
            <Package className="w-8 h-8 mx-auto text-[#52635B]" />
            <p className="text-sm font-medium text-[#111C17]">
              {txt(
                'لا توجد طلبات مسندة إليك في هذا التصنيف حالياً.',
                'No assigned delivery orders in this view yet.',
                'Aucune commande assignée dans cette catégorie.'
              )}
            </p>
            <p className="text-xs text-[#52635B]">
              {txt(
                'عندما يُسند التاجر أو الإدارة طلباً إليك، سيظهر هنا مع عنوان الزبون وخريطة التوصيل.',
                'When a merchant assigns an order to you, it will appear here with store & customer coordinates.',
                'Lorsqu’un commerçant vous assigne une commande, elle apparaîtra ici.'
              )}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredOrders.map((order) => {
              const storeIds = Array.from(new Set(order.items.map((i) => i.storeId)));
              const orderStores = storeIds
                .map((sid) => stores.find((s) => s.id === sid))
                .filter((s): s is Store => Boolean(s));
              const primaryStore = orderStores[0];
              const storeCoords =
                primaryStore &&
                typeof primaryStore.latitude === 'number' &&
                typeof primaryStore.longitude === 'number'
                  ? { lat: primaryStore.latitude, lng: primaryStore.longitude }
                  : null;
              const deliveryCoords =
                typeof order.deliveryLatitude === 'number' &&
                typeof order.deliveryLongitude === 'number'
                  ? { lat: order.deliveryLatitude, lng: order.deliveryLongitude }
                  : null;

              const canStartDelivery = ['new', 'pending', 'confirmed', 'preparing', 'ready'].includes(
                order.status
              );
              const canCompleteDelivery = order.status === 'shipped';

              return (
                <article
                  key={order.id}
                  className="bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-4"
                >
                  {/* Order Top Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E7E4]">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono-tabular font-bold text-sm sm:text-base text-[#0B3B2C]">
                        {order.id}
                      </span>
                      <span aria-hidden="true" className="text-[#E2E7E4]">
                        |
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111C17]">
                        {order.status === 'delivered' ? (
                          <CheckCircle2 className="w-4 h-4 text-[#0B3B2C]" />
                        ) : order.status === 'cancelled' ? (
                          <XCircle className="w-4 h-4 text-red-700" />
                        ) : (
                          <Clock className="w-4 h-4 text-[#C59B38]" />
                        )}
                        {getOrderStatusLabel(order.status, language)}
                      </span>
                      <span aria-hidden="true" className="text-[#E2E7E4]">
                        |
                      </span>
                      <span className="text-xs text-[#52635B]">
                        {new Date(order.createdAt).toLocaleString(dateLocale, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>

                    <div className="text-start sm:text-end">
                      <div className="text-xs text-[#52635B]">
                        {txt('المبلغ المطلوب عند التسليم (COD)', 'Cash to Collect (COD)', 'Montant COD à encaisser')}
                      </div>
                      <div className="text-base sm:text-lg font-bold text-[#0B3B2C] tabular-nums">
                        {formatDzd(order.totalDzd, language)}
                      </div>
                    </div>
                  </div>

                  {/* Store Pickup & Customer Delivery Grid */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                    {/* Pickup Stores */}
                    <div className="lg:col-span-5 space-y-2.5 bg-[#FAFBF9] border border-[#E2E7E4] rounded-xl p-4 text-xs sm:text-sm">
                      <div className="flex items-center gap-1.5 font-bold text-[#0B3B2C]">
                        <StoreIcon className="w-4 h-4" />
                        <span>
                          {txt('نقطة الاستلام من التاجر', 'Store Pickup Details', 'Point de retrait boutique')}
                        </span>
                      </div>
                      {orderStores.map((st) => (
                        <div key={st.id} className="space-y-1">
                          <div className="font-bold text-[#111C17]">
                            {getLocalizedText(language, st.nameAr, st.nameEn, st.nameEn)}
                          </div>
                          <div className="text-[#52635B]">
                            {getCommuneLabel(st.commune, language)}، {getWilayaLabel(st.wilaya, language)}
                            {st.address ? ` — ${st.address}` : ''}
                          </div>
                          {st.phone && (
                            <a
                              href={`tel:${st.phone}`}
                              className="inline-flex items-center gap-1.5 font-mono-tabular font-semibold text-[#0B3B2C] hover:underline"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              <span>{st.phone}</span>
                            </a>
                          )}
                        </div>
                      ))}

                      <div className="pt-2 border-t border-[#E2E7E4] space-y-1 text-xs">
                        {order.items.map((item, idx) => (
                          <div key={`${item.listingId}-${idx}`} className="flex justify-between gap-2">
                            <span className="text-[#111C17]">
                              {getLocalizedText(language, item.titleAr, item.titleEn, item.titleEn)} ×
                              {item.quantity}
                            </span>
                            <span className="tabular-nums text-[#52635B]">
                              {formatDzd(item.unitPriceDzd * item.quantity, language)}
                            </span>
                          </div>
                        ))}
                        <div className="flex justify-between text-[#8E6B16] font-semibold pt-1">
                          <span>{txt('تكلفة التوصيل', 'Delivery Fee', 'Frais de livraison')}</span>
                          <span className="tabular-nums">
                            {order.deliveryFeeDzd === 0
                              ? t.free
                              : formatDzd(order.deliveryFeeDzd, language)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Customer Delivery Info */}
                    <div className="lg:col-span-7 space-y-3">
                      <div className="bg-[#FAFBF9] border border-[#E2E7E4] rounded-xl p-4 space-y-2 text-xs sm:text-sm">
                        <div className="font-bold text-[#111C17]">
                          {txt('معلومات التسليم للزبون', 'Customer Delivery Info', 'Destinataire & Adresse')}
                        </div>
                        <div className="font-semibold text-[#0B3B2C]">{order.customerName}</div>
                        <a
                          href={`tel:${order.customerPhone}`}
                          className="inline-flex items-center gap-1.5 font-mono-tabular font-semibold text-[#0B3B2C] hover:underline"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          <span>{order.customerPhone}</span>
                        </a>
                        <div className="flex items-start gap-1.5 text-[#52635B]">
                          <MapPin className="w-4 h-4 text-[#0B3B2C] shrink-0 mt-0.5" />
                          <span>
                            {getCommuneLabel(order.commune, language)}،{' '}
                            {getWilayaLabel(order.wilaya, language)} — {order.deliveryAddress}
                          </span>
                        </div>
                        {order.notes && (
                          <p className="text-xs text-[#8E6B16] pt-1">
                            {txt(
                              `ملاحظة الزبون: ${order.notes}`,
                              `Customer Note: ${order.notes}`,
                              `Note client : ${order.notes}`
                            )}
                          </p>
                        )}
                      </div>

                      {storeCoords || deliveryCoords ? (
                        <DeliveryRouteMap
                          language={language}
                          storeName={
                            primaryStore
                              ? getLocalizedText(
                                  language,
                                  primaryStore.nameAr,
                                  primaryStore.nameEn,
                                  primaryStore.nameEn
                                )
                              : txt('المتجر', 'Store', 'Boutique')
                          }
                          storeCoords={storeCoords}
                          deliveryLabel={`${order.customerName} — ${getCommuneLabel(
                            order.commune,
                            language
                          )}`}
                          deliveryCoords={deliveryCoords}
                        />
                      ) : (
                        <div className="p-3.5 rounded-xl border border-dashed border-[#E2E7E4] flex flex-wrap items-center justify-between gap-2 text-xs text-[#52635B]">
                          <span>
                            {txt(
                              'لم يحدد الزبون نقطة GPS دقيقة؛ يمكنك فتح مركز البلدية على الخريطة أو الاتصال بالزبون.',
                              'Exact customer GPS was not attached. You can open the commune center or call the customer.',
                              'Position GPS exacte non fournie. Ouvrez le centre de la commune ou appelez le client.'
                            )}
                          </span>
                          <a
                            href={buildOpenStreetMapDirectionsUrl(
                              getCommuneFallbackCoords(order.commune)
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-semibold text-[#0B3B2C] hover:underline"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>{getCommuneLabel(order.commune, language)}</span>
                          </a>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Action Footer */}
                  <div className="pt-3 border-t border-[#E2E7E4] flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-[#52635B] space-x-3 rtl:space-x-reverse">
                      {order.pickedUpAt && (
                        <span>
                          {txt('استُلم في:', 'Picked up:', 'Récupéré :')}{' '}
                          {new Date(order.pickedUpAt).toLocaleTimeString(dateLocale, {
                            timeStyle: 'short',
                          })}
                        </span>
                      )}
                      {order.deliveredAt && (
                        <span className="text-[#0B3B2C] font-semibold">
                          {txt('سُلّم في:', 'Delivered:', 'Livré :')}{' '}
                          {new Date(order.deliveredAt).toLocaleTimeString(dateLocale, {
                            timeStyle: 'short',
                          })}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {canStartDelivery && (
                        <button
                          type="button"
                          disabled={updatingOrderId === order.id}
                          onClick={() => void handleCourierStatusUpdate(order.id, 'shipped')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#C59B38] hover:bg-[#AD862A] disabled:opacity-60 text-[#111C17] text-xs sm:text-sm font-bold cursor-pointer"
                        >
                          <Truck className="w-4 h-4" />
                          <span>
                            {txt(
                              'استلمت الطلب — خرج للتوصيل',
                              'Picked Up — Out for Delivery',
                              'Colis récupéré — En livraison'
                            )}
                          </span>
                        </button>
                      )}

                      {canCompleteDelivery && (
                        <button
                          type="button"
                          disabled={updatingOrderId === order.id}
                          onClick={() => void handleCourierStatusUpdate(order.id, 'delivered')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4 text-[#D4AF37]" />
                          <span>
                            {txt(
                              'تأكيد تسليم الطلب للزبون',
                              'Mark Delivered',
                              'Confirmer la livraison'
                            )}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
};
