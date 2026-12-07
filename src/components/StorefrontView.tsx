import React from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  ShieldCheck,
  Star,
  Wrench,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  getCategoryLabel,
  getCommuneLabel,
  getLocalizedText,
  getWilayaLabel,
} from '../i18n/translations';
import {
  buildGoogleMapsDirectionsUrl,
  formatDistanceKm,
  getCommuneFallbackCoords,
} from '../utils/geo';
import { LeafletLocationPicker } from './maps/LazyMaps';
import { ProductCard } from './ProductCard';
import { ProductVisual } from './ProductVisual';
import { ReviewsTrustSection } from './reviews/ReviewsTrustSection';

export const StorefrontView: React.FC = () => {
  const {
    language,
    t,
    isLoadingData,
    stores,
    listings,
    categories,
    selectedStoreId,
    navigateTo,
    startOrOpenThread,
    customerReferenceCoords,
    getStoreDistanceKm,
  } = useMarketplace();

  const store = selectedStoreId
    ? stores.find((candidate) => candidate.id === selectedStoreId)
    : stores[0];

  if (isLoadingData && !store) {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8" aria-busy="true">
        <div className="h-5 w-36 rounded bg-[#E2E7E4] animate-pulse" />
        <div className="h-64 rounded-2xl bg-[#E2E7E4]/70 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 3 }).map((_, idx) => (
            <div key={idx} className="h-72 rounded-xl bg-[#E2E7E4]/60 animate-pulse" />
          ))}
        </div>
      </main>
    );
  }

  if (!store) {
    return (
      <main className="max-w-3xl mx-auto px-4 py-12 text-center space-y-4">
        <p className="text-sm text-[#52635B]">{t.noResults}</p>
        <button
          type="button"
          onClick={() => navigateTo('home')}
          className="px-5 py-2.5 rounded-lg bg-[#0B3B2C] text-white text-sm font-semibold cursor-pointer"
        >
          {t.backToHome}
        </button>
      </main>
    );
  }

  const storeListings = listings.filter((l) => l.storeId === store.id && l.isActive);
  const storeProducts = storeListings.filter((l) => l.type === 'product');
  const storeServices = storeListings.filter((l) => l.type === 'service');
  const BackIcon = language === 'ar' ? ArrowRight : ArrowLeft;

  const storeCategory = categories.find((c) => c.id === store.categoryId);
  const storeName = language === 'ar' ? store.nameAr : store.nameEn || store.nameAr;
  const storeDesc =
    language === 'ar' ? store.descriptionAr : store.descriptionEn || store.descriptionAr;
  const communeLabel = getCommuneLabel(store.commune, language);
  const wilayaLabel = getWilayaLabel(store.wilaya, language);
  const hasStoreCoords =
    typeof store.latitude === 'number' && typeof store.longitude === 'number';
  const storeCoords = hasStoreCoords
    ? { lat: store.latitude!, lng: store.longitude! }
    : null;
  const distanceKm = getStoreDistanceKm(store.id);

  const handleMessage = async () => {
    const threadId = await startOrOpenThread(store.id, { subject: storeName });
    if (threadId) {
      navigateTo('messages', { threadId });
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-10">
      <button
        type="button"
        onClick={() => navigateTo('home')}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#52635B] hover:text-[#0B3B2C] cursor-pointer"
      >
        <BackIcon className="w-4 h-4" />
        <span>{t.backToHome}</span>
      </button>

      <section className="bg-white border border-[#E2E7E4] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-5 h-56 lg:h-auto bg-[#F3F5F2]">
          <ProductVisual imageUrl={store.coverImage} alt={storeName} />
        </div>
        <div className="lg:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#52635B]">
              {store.isVerified && (
                <>
                  <span className="inline-flex items-center gap-1 text-[#0B3B2C] font-semibold">
                    <ShieldCheck className="w-4 h-4 text-[#C59B38]" />
                    {t.verifiedStore}
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              {storeCategory && (
                <>
                  <span className="font-medium text-[#111C17]">
                    {getCategoryLabel(storeCategory, language)}
                  </span>
                  <span aria-hidden="true">·</span>
                </>
              )}
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#0B3B2C]" />
                {communeLabel}، {wilayaLabel}
              </span>
              {distanceKm !== null && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold text-[#0B3B2C] tabular-nums">
                    {formatDistanceKm(distanceKm, language)}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#111C17] font-medium tabular-nums">
                <Star
                  className={`w-3.5 h-3.5 ${
                    store.reviewCount > 0 ? 'fill-[#C59B38] text-[#C59B38]' : 'text-[#C59B38]'
                  }`}
                />
                {store.reviewCount > 0
                  ? `${store.rating.toFixed(1)} (${store.reviewCount})`
                  : t.noReviewsYet}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-[#111C17]">{storeName}</h1>
            {store.isActive === false && (
              <p className="text-xs sm:text-sm font-semibold text-[#8E6B16]">
                {getLocalizedText(
                  language,
                  'تنبيه: هذا المتجر متوقف مؤقتاً عن استقبال طلبات جديدة حالياً.',
                  'Notice: This store is currently paused and not accepting new orders.',
                  'Avis : cette boutique est actuellement en pause.'
                )}
              </p>
            )}
            <p className="text-sm sm:text-base text-[#52635B] leading-relaxed">{storeDesc}</p>
            <p className="text-xs text-[#52635B]">
              {store.address}
              <span aria-hidden="true"> · </span>
              <span className="inline-flex items-center gap-1 font-mono-tabular">
                <Phone className="w-3 h-3" />
                {store.phone}
              </span>
            </p>
              {(store.openingHoursText || store.supportsPickup || store.supportsDelivery) && (
                <div className="flex flex-wrap gap-2 text-xs font-semibold">
                  {store.openingHoursText && (
                    <span className="rounded-lg border border-[#C59B38]/35 bg-[#FBF6E9] px-3 py-1.5 text-[#8E6B16]">
                      {store.openingHoursText}
                    </span>
                  )}
                  {store.supportsPickup && (
                    <span className="rounded-lg border border-[#C59B38]/35 bg-[#FBF6E9] px-3 py-1.5 text-[#8E6B16]">
                      {getLocalizedText(
                        language,
                        'الاستلام من المتجر متاح',
                        'Store pickup available',
                        'Retrait en boutique disponible'
                      )}
                    </span>
                  )}
                  {store.supportsDelivery && (
                    <span className="rounded-lg border border-[#0B3B2C]/20 bg-[#EBF3EF] px-3 py-1.5 text-[#0B3B2C]">
                      {getLocalizedText(
                        language,
                        'التوصيل متاح',
                        'Delivery available',
                        'Livraison disponible'
                      )}
                    </span>
                  )}
                </div>
              )}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => void handleMessage()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              <span>{t.messageMerchant}</span>
            </button>

            {storeCoords && (
              <a
                href={buildGoogleMapsDirectionsUrl(storeCoords, customerReferenceCoords)}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] text-[#0B3B2C] text-sm font-semibold transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                <span>
                  {getLocalizedText(
                    language,
                    'الاتجاهات إلى المتجر',
                    'Get Directions',
                    'Itinéraire vers la boutique'
                  )}
                </span>
              </a>
            )}
          </div>
        </div>
      </section>

      {storeCoords && (
        <section className="bg-white border border-[#E2E7E4] rounded-2xl p-6 space-y-3">
          <LeafletLocationPicker
            language={language}
            value={storeCoords}
            fallbackCenter={getCommuneFallbackCoords(store.commune)}
            pinKind="store"
            pinLabel={`${storeName} — ${communeLabel}`}
            readOnly={true}
            showDirectionsLink={true}
            heightClass="h-60 sm:h-72"
            title={getLocalizedText(
              language,
              `موقع المتجر على الخريطة — ${communeLabel}`,
              `Store Location Map — ${communeLabel}`,
              `Localisation de la boutique — ${communeLabel}`
            )}
            subtitle={store.address || `${communeLabel}، ${wilayaLabel}`}
          />
        </section>
      )}

      {/* Store Products & Store Services clearly separated */}
      {storeListings.length === 0 ? (
        <section className="bg-white border border-[#E2E7E4] rounded-xl p-8 text-center text-sm text-[#52635B]">
          {getLocalizedText(
            language,
            'لا توجد منتجات أو خدمات منشورة في هذا المتجر حالياً.',
            'No active listings published yet.',
            'Aucun produit ou service publié actuellement dans cette boutique.'
          )}
        </section>
      ) : (
        <div className="space-y-10">
          {storeProducts.length > 0 && (
            <section className="space-y-5">
              <div className="flex items-center gap-2 border-b border-[#E2E7E4] pb-3">
                <Package className="w-5 h-5 text-[#0B3B2C]" />
                <h2 className="text-xl sm:text-2xl font-bold text-[#111C17]">
                  {t.storeProductsTitle} ({storeProducts.length})
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {storeProducts.map((item) => (
                  <ProductCard key={item.id} listing={item} />
                ))}
              </div>
            </section>
          )}

          {storeServices.length > 0 && (
            <section className="space-y-5 bg-[#FBF6E9]/60 border border-[#C59B38]/30 rounded-2xl p-6">
              <div className="flex items-center gap-2 border-b border-[#C59B38]/35 pb-3">
                <Wrench className="w-5 h-5 text-[#8E6B16]" />
                <h2 className="text-xl sm:text-2xl font-bold text-[#111C17]">
                  {t.storeServicesTitle} ({storeServices.length})
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {storeServices.map((item) => (
                  <ProductCard key={item.id} listing={item} />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* Store Reviews & Trust Section (Direct Store Reviews + Item Reviews) */}
      <ReviewsTrustSection targetType="store" store={store} />
    </main>
  );
};
