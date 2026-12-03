import React from 'react';
import {
  MapPin,
  Package,
  Phone,
  Plus,
  ShieldCheck,
  Store as StoreIcon,
  TrendingUp,
  Wrench,
} from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import {
  formatDzd,
  getCategoryLabel,
  getCommuneLabel,
  getLocalizedText,
  getOrderStatusLabel,
  getWilayaLabel,
} from '../../i18n/translations';
import type { Language, Listing, ListingType, Store, UserProfile } from '../../types/marketplace';
import { formatCoordPair, getCommuneFallbackCoords, isValidCoordinates } from '../../utils/geo';
import { LeafletLocationPicker } from '../maps/LazyMaps';
import type {
  DashboardTab,
  MerchantMetrics,
  OrderActionHandler,
  StoreScopedOrder,
} from './merchantTypes';

interface MerchantOverviewTabProps {
  language: Language;
  currentUser: UserProfile;
  store: Store;
  storeListings: Listing[];
  storeOrders: StoreScopedOrder[];
  metrics: MerchantMetrics;
  updatingOrderId: string | null;
  outOfStockLabel: string;
  onSelectTab: (tab: DashboardTab) => void;
  onAddListing: (type: ListingType) => void;
  onEditListing: (item: Listing) => void;
  onOrderAction: OrderActionHandler;
}

export const MerchantOverviewTab: React.FC<MerchantOverviewTabProps> = ({
  language,
  currentUser,
  store,
  storeListings,
  storeOrders,
  metrics,
  updatingOrderId,
  outOfStockLabel,
  onSelectTab,
  onAddListing,
  onEditListing,
  onOrderAction,
}) => {
  const { categories } = useMarketplace();
  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);
  const storeCategory = categories.find((c) => c.id === store.categoryId);
  const hasSavedGps =
    typeof store.latitude === 'number' &&
    typeof store.longitude === 'number' &&
    isValidCoordinates({ lat: store.latitude, lng: store.longitude });

  const savedCoords = hasSavedGps
    ? { lat: store.latitude as number, lng: store.longitude as number }
    : null;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <section className="bg-[#0B3B2C] text-white rounded-2xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#D4AF37]">
            {txt(
              'مركز إدارة متجرك — ولاية الشلف',
              'Store Operations — Chlef, Algeria',
              'Gestion de votre boutique — Wilaya de Chlef'
            )}
          </p>
          <h2 className="text-xl sm:text-2xl font-bold">
            {txt(
              `مرحباً بك مجدداً، ${currentUser.fullName}`,
              `Welcome back, ${currentUser.fullName}`,
              `Bienvenue, ${currentUser.fullName}`
            )}
          </h2>
          <p className="text-xs sm:text-sm text-white/80">
            {txt(
              `متجر "${store.nameAr}" · يمكنك متابعة المنتجات والخدمات والطلبات والمبيعات من هنا.`,
              `Managing "${store.nameEn}" · Track products, services, live orders, and sales.`,
              `Boutique « ${store.nameEn} » · Suivez vos produits, services, commandes et ventes.`
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onAddListing('product')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4 text-[#D4AF37]" />
            <span>{txt('إضافة منتج', 'Add Product', 'Ajouter produit')}</span>
          </button>

          <button
            type="button"
            onClick={() => onAddListing('service')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer"
          >
            <Wrench className="w-4 h-4 text-[#D4AF37]" />
            <span>{txt('إضافة خدمة', 'Add Service', 'Ajouter service')}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectTab('orders')}
            className="px-4 py-2.5 rounded-lg bg-[#C59B38] hover:bg-[#AD862A] text-[#111C17] text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer"
          >
            {txt(
              `مراجعة الطلبات (${metrics.pendingCount})`,
              `Review Orders (${metrics.pendingCount})`,
              `Voir les commandes (${metrics.pendingCount})`
            )}
          </button>
        </div>
      </section>

      {/* 5 KPI Cards: Products, Services, Orders, Sales, Realized Earnings */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
        <button
          type="button"
          onClick={() => onSelectTab('products')}
          className="text-start bg-white border border-[#E2E7E4] hover:border-[#0B3B2C] rounded-xl p-5 space-y-1.5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#52635B]">
            <span>{txt('عدد المنتجات', 'Products', 'Produits')}</span>
            <Package className="w-4 h-4 text-[#0B3B2C]" />
          </div>
          <div className="text-2xl font-bold text-[#111C17] tabular-nums">
            {metrics.productsCount}
          </div>
          <div className="text-xs text-[#52635B] tabular-nums">
            {txt(
              `${metrics.activeProductsCount} نشط · ${metrics.outOfStockCount} نفد`,
              `${metrics.activeProductsCount} active · ${metrics.outOfStockCount} out`,
              `${metrics.activeProductsCount} actifs · ${metrics.outOfStockCount} épuisés`
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('products')}
          className="text-start bg-white border border-[#E2E7E4] hover:border-[#0B3B2C] rounded-xl p-5 space-y-1.5 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-xs font-medium text-[#52635B]">
            <span>{txt('عدد الخدمات', 'Services', 'Services')}</span>
            <Wrench className="w-4 h-4 text-[#8E6B16]" />
          </div>
          <div className="text-2xl font-bold text-[#111C17] tabular-nums">
            {metrics.servicesCount}
          </div>
          <div className="text-xs text-[#52635B] tabular-nums">
            {txt(
              `${metrics.activeServicesCount} خدمة نشطة`,
              `${metrics.activeServicesCount} active services`,
              `${metrics.activeServicesCount} services actifs`
            )}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('orders')}
          className="text-start bg-white border border-[#E2E7E4] hover:border-[#0B3B2C] rounded-xl p-5 space-y-1.5 transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-[#52635B]">
            {txt('عدد الطلبات', 'Total Orders', 'Commandes')}
          </div>
          <div className="text-2xl font-bold text-[#111C17] tabular-nums">
            {storeOrders.length}
          </div>
          <div className="text-xs text-[#52635B] tabular-nums">
            {txt(
              `${metrics.pendingCount} جديد · ${metrics.deliveredCount} مكتمل`,
              `${metrics.pendingCount} pending · ${metrics.deliveredCount} delivered`,
              `${metrics.pendingCount} en attente · ${metrics.deliveredCount} livrées`
            )}
          </div>
        </button>

        <div className="bg-white border border-[#E2E7E4] rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#52635B]">
            {txt('إجمالي المبيعات', 'Gross Sales', 'Ventes totales')}
          </div>
          <div className="text-xl sm:text-2xl font-bold text-[#0B3B2C] tabular-nums">
            {formatDzd(metrics.grossSalesDzd, language)}
          </div>
          <div className="text-xs text-[#52635B] tabular-nums">
            {txt(
              `${metrics.totalUnitsSold} وحدة / حجز`,
              `${metrics.totalUnitsSold} units ordered`,
              `${metrics.totalUnitsSold} unités commandées`
            )}
          </div>
        </div>

        <div className="bg-white border border-[#E2E7E4] rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#52635B]">
            {txt('الأرباح المحققة', 'Realized Earnings', 'Revenus livrés')}
          </div>
          <div className="text-xl sm:text-2xl font-bold text-[#8E6B16] tabular-nums">
            {formatDzd(metrics.deliveredRevenueDzd, language)}
          </div>
          <div className="text-xs text-[#52635B] tabular-nums">
            {txt(
              `قيد التحصيل: ${formatDzd(metrics.inProgressRevenueDzd, language)}`,
              `In progress: ${formatDzd(metrics.inProgressRevenueDzd, language)}`,
              `En cours : ${formatDzd(metrics.inProgressRevenueDzd, language)}`
            )}
          </div>
        </div>
      </section>

      {/* Store Info & Saved GPS Location Card */}
      <section className="bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#E2E7E4] pb-4">
          <div className="flex items-center gap-2.5">
            <StoreIcon className="w-5 h-5 text-[#0B3B2C]" />
            <div>
              <h3 className="text-base font-bold text-[#111C17]">
                {txt(
                  'بيانات المتجر وموقعه المحفوظ (GPS)',
                  'Store Profile & Saved GPS Location',
                  'Profil de la boutique et position GPS'
                )}
              </h3>
              <p className="text-xs text-[#52635B]">
                {txt(
                  'بيانات متجرك الظاهرة للزبائن في الشلف وإحداثيات خريطة التوصيل',
                  'Store identity and saved GPS pin used for nearby discovery in Chlef',
                  'Coordonnées de votre boutique visibles pour les clients à Chlef'
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => onSelectTab('store')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#0B3B2C] text-[#0B3B2C] hover:bg-[#EBF3EF] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer"
          >
            <MapPin className="w-3.5 h-3.5" />
            <span>
              {hasSavedGps
                ? txt('تعديل المتجر والموقع', 'Edit Store & GPS', 'Modifier boutique & GPS')
                : txt('تحديد موقع المتجر الآن', 'Set Store GPS Now', 'Définir le GPS')}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          <dl className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
            <div className="p-3 rounded-xl bg-[#FAFBF9] border border-[#E2E7E4]">
              <dt className="text-[#52635B] text-xs">{txt('اسم المتجر', 'Store Name', 'Boutique')}</dt>
              <dd className="font-bold text-[#111C17] mt-0.5">
                {getLocalizedText(language, store.nameAr, store.nameEn, store.nameEn)}
              </dd>
            </div>

            <div className="p-3 rounded-xl bg-[#FAFBF9] border border-[#E2E7E4]">
              <dt className="text-[#52635B] text-xs">{txt('النشاط', 'Category', 'Catégorie')}</dt>
              <dd className="font-semibold text-[#111C17] mt-0.5">
                {storeCategory ? getCategoryLabel(storeCategory, language) : store.categoryId}
              </dd>
            </div>

            <div className="p-3 rounded-xl bg-[#FAFBF9] border border-[#E2E7E4]">
              <dt className="text-[#52635B] text-xs">{txt('البلدية والولاية', 'Location', 'Localisation')}</dt>
              <dd className="font-semibold text-[#111C17] mt-0.5">
                {getCommuneLabel(store.commune, language)}، {getWilayaLabel(store.wilaya, language)}
              </dd>
            </div>

            <div className="p-3 rounded-xl bg-[#FAFBF9] border border-[#E2E7E4]">
              <dt className="text-[#52635B] text-xs">{txt('رقم الهاتف', 'Phone', 'Téléphone')}</dt>
              <dd className="font-mono-tabular font-semibold text-[#111C17] mt-0.5 flex items-center gap-1.5">
                <Phone className="w-3.5 h-3.5 text-[#0B3B2C]" />
                <span>{store.phone || '—'}</span>
              </dd>
            </div>

            <div className="sm:col-span-2 p-3 rounded-xl bg-[#FAFBF9] border border-[#E2E7E4]">
              <dt className="text-[#52635B] text-xs">{txt('العنوان التفصيلي', 'Address', 'Adresse')}</dt>
              <dd className="font-medium text-[#111C17] mt-0.5">{store.address || '—'}</dd>
            </div>

            <div className="sm:col-span-2 p-3 rounded-xl bg-[#FAFBF9] border border-[#E2E7E4] flex flex-wrap items-center justify-between gap-2">
              <div>
                <dt className="text-[#52635B] text-xs">
                  {txt('إحداثيات GPS المحفوظة', 'Saved GPS Coordinates', 'Coordonnées GPS')}
                </dt>
                <dd className="font-mono-tabular font-semibold text-[#0B3B2C] mt-0.5">
                  {savedCoords
                    ? formatCoordPair(savedCoords.lat, savedCoords.lng)
                    : txt('غير محددة بعد', 'Not pinned yet', 'Non définie')}
                </dd>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#52635B]">
                <ShieldCheck
                  className={`w-4 h-4 ${store.isVerified ? 'text-[#C59B38]' : 'text-[#52635B]'}`}
                />
                {store.isVerified
                  ? txt('متجر معتمد', 'Verified', 'Vérifiée')
                  : txt('قيد المراجعة', 'Pending', 'En attente')}
              </span>
            </div>
          </dl>

          <div className="lg:col-span-6">
            {savedCoords ? (
              <LeafletLocationPicker
                language={language}
                value={savedCoords}
                readOnly
                showDirectionsLink
                fallbackCenter={getCommuneFallbackCoords(store.commune)}
                pinKind="store"
                pinLabel={getLocalizedText(language, store.nameAr, store.nameEn, store.nameEn)}
                heightClass="h-48 sm:h-56"
              />
            ) : (
              <div className="h-48 sm:h-56 rounded-xl border border-dashed border-[#E2E7E4] bg-[#FAFBF9] flex flex-col items-center justify-center p-5 text-center space-y-2.5">
                <MapPin className="w-7 h-7 text-[#C59B38]" />
                <p className="text-xs sm:text-sm font-medium text-[#111C17]">
                  {txt(
                    'لم تقم بحفظ موقع متجرك على الخريطة بعد.',
                    'Your store GPS coordinates are not saved yet.',
                    'La position GPS de votre boutique n’est pas encore enregistrée.'
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => onSelectTab('store')}
                  className="px-4 py-2 rounded-lg bg-[#0B3B2C] text-white text-xs font-semibold cursor-pointer"
                >
                  {txt('فتح خريطة المتجر (GPS)', 'Open Store GPS Map', 'Ouvrir la carte GPS')}
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Recent Orders + Profit Summary / Low Stock */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <section className="xl:col-span-7 bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-bold text-[#111C17]">
              {txt('أحدث طلبات الزبائن', 'Latest Customer Orders', 'Dernières commandes clients')}
            </h3>
            <button
              type="button"
              onClick={() => onSelectTab('orders')}
              className="text-xs font-semibold text-[#0B3B2C] hover:underline cursor-pointer"
            >
              {txt('عرض كل الطلبات', 'View all orders', 'Voir toutes les commandes')}
            </button>
          </div>

          {storeOrders.length === 0 ? (
            <div className="py-8 text-center space-y-2">
              <p className="text-sm text-[#52635B]">
                {txt(
                  'لم يستقبل متجرك أي طلبات بعد.',
                  'Your store has not received any orders yet.',
                  'Votre boutique n’a pas encore reçu de commandes.'
                )}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#E2E7E4]">
              {storeOrders.slice(0, 5).map((order) => (
                <div
                  key={order.id}
                  className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2 text-xs text-[#52635B]">
                      <span className="font-mono-tabular font-bold text-[#0B3B2C]">{order.id}</span>
                      <span aria-hidden="true">·</span>
                      <span>{getOrderStatusLabel(order.status, language)}</span>
                    </div>
                    <div className="text-sm font-semibold text-[#111C17]">
                      {order.customerName} · {getCommuneLabel(order.commune, language)}
                    </div>
                    <div className="text-xs text-[#52635B]">
                      {order.myItems
                        .map(
                          (i) =>
                            `${getLocalizedText(language, i.titleAr, i.titleEn, i.titleEn)} (×${
                              i.quantity
                            })`
                        )
                        .join('، ')}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-sm font-bold text-[#111C17] tabular-nums">
                      {formatDzd(order.storeSubtotal, language)}
                    </span>
                    {(order.status === 'new' || order.status === 'pending') && (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={updatingOrderId === order.id}
                          onClick={() => void onOrderAction(order.id, 'confirmed')}
                          className="px-2.5 py-1.5 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] text-white text-xs font-semibold cursor-pointer"
                        >
                          {txt('قبول', 'Accept', 'Accepter')}
                        </button>
                        <button
                          type="button"
                          disabled={updatingOrderId === order.id}
                          onClick={() => void onOrderAction(order.id, 'cancelled')}
                          className="px-2.5 py-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
                        >
                          {txt('رفض', 'Reject', 'Refuser')}
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="xl:col-span-5 space-y-6">
          {/* Earnings Breakdown */}
          <div className="bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#0B3B2C]" />
              <h3 className="text-base font-bold text-[#111C17]">
                {txt('ملخص الأرباح والعوائد', 'Earnings Summary', 'Résumé des revenus')}
              </h3>
            </div>

            <dl className="divide-y divide-[#E2E7E4] text-sm">
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-[#52635B]">
                  {txt('أرباح مكتملة (تم التوصيل)', 'Delivered Earnings', 'Revenus livrés')}
                </dt>
                <dd className="font-bold text-[#0B3B2C] tabular-nums">
                  {formatDzd(metrics.deliveredRevenueDzd, language)}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-[#52635B]">
                  {txt('مبيعات قيد التجهيز والتوصيل', 'In-Progress Orders', 'Commandes en cours')}
                </dt>
                <dd className="font-semibold text-[#8E6B16] tabular-nums">
                  {formatDzd(metrics.inProgressRevenueDzd, language)}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-[#52635B]">
                  {txt('الطلبات الملغاة', 'Cancelled Value', 'Commandes annulées')}
                </dt>
                <dd className="font-medium text-red-700 tabular-nums">
                  {formatDzd(metrics.cancelledValueDzd, language)}
                </dd>
              </div>
              <div className="py-2.5 flex items-center justify-between gap-2">
                <dt className="text-[#52635B]">
                  {txt('متوسط قيمة الطلب', 'Average Order Value', 'Panier moyen')}
                </dt>
                <dd className="font-semibold text-[#111C17] tabular-nums">
                  {formatDzd(metrics.avgOrderDzd, language)}
                </dd>
              </div>
            </dl>
          </div>

          {/* Low Stock Alerts */}
          <div className="bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-bold text-[#111C17]">
                {txt('حالة المخزون والتوافر', 'Stock & Availability', 'État du stock')}
              </h3>
              <button
                type="button"
                onClick={() => onSelectTab('products')}
                className="text-xs font-semibold text-[#0B3B2C] hover:underline cursor-pointer"
              >
                {txt('إدارة الكل', 'Manage', 'Gérer')}
              </button>
            </div>

            {metrics.lowStockListings.length === 0 ? (
              <p className="text-xs sm:text-sm text-[#52635B]">
                {storeListings.length === 0
                  ? txt(
                      'أضف أول منتج أو خدمة لمتجرك لتبدأ البيع.',
                      'Add your first product or service to start selling.',
                      'Ajoutez votre premier produit ou service pour commencer.'
                    )
                  : txt(
                      'جميع المنتجات والخدمات متوفرة بكميات جيدة.',
                      'All products and services are well stocked.',
                      'Tous vos produits et services ont un stock suffisant.'
                    )}
              </p>
            ) : (
              <div className="divide-y divide-[#E2E7E4]">
                {metrics.lowStockListings.slice(0, 4).map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-2 text-xs sm:text-sm"
                  >
                    <span className="truncate font-medium text-[#111C17]">
                      {getLocalizedText(language, item.titleAr, item.titleEn, item.titleEn)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEditListing(item)}
                      className={`shrink-0 font-semibold tabular-nums hover:underline cursor-pointer ${
                        item.stock === 0 ? 'text-red-700' : 'text-[#8E6B16]'
                      }`}
                    >
                      {item.stock === 0
                        ? outOfStockLabel
                        : txt(`المتبقي: ${item.stock}`, `Left: ${item.stock}`, `Reste : ${item.stock}`)}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
};
