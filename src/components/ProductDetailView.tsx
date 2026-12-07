import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Clock,
  MapPin,
  MessageSquare,
  Minus,
  Package,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store as StoreIcon,
  Truck,
  Wrench,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  formatDzd,
  getCategoryLabel,
  getCommuneLabel,
  getLocalizedText,
  getServiceModeLabel,
  getWilayaLabel,
} from '../i18n/translations';
import { formatDistanceKm } from '../utils/geo';
import { ProductCard } from './ProductCard';
import { ProductVisual } from './ProductVisual';
import { ReviewsTrustSection } from './reviews/ReviewsTrustSection';
import { isListingOfferActive, isListingOfferScheduled } from '../utils/offers';
import { useOfferClock } from '../hooks/useOfferClock';

export const ProductDetailView: React.FC = () => {
  const {
    language,
    t,
    isLoadingData,
    listings,
    stores,
    categories,
    selectedListingId,
    navigateTo,
    addToCart,
    startOrOpenThread,
    getStoreDistanceKm,
  } = useMarketplace();

  const [qty, setQty] = useState(1);

  useEffect(() => {
    setQty(1);
  }, [selectedListingId]);

  const listing = selectedListingId
    ? listings.find((l) => l.id === selectedListingId)
    : listings[0];
  const offerNow = useOfferClock(listing ? [listing] : []);
  const showOriginalPrice =
    !listing || !isListingOfferScheduled(listing) || isListingOfferActive(listing, offerNow);

  const relatedListings = useMemo(() => {
    if (!listing) return [];
    return listings
      .filter(
        (item) =>
          item.id !== listing.id &&
          item.isActive &&
          (item.categoryId === listing.categoryId || item.storeId === listing.storeId)
      )
      .slice(0, 3);
  }, [listings, listing]);

  if (isLoadingData && !listing) {
    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8" aria-busy="true">
        <div className="h-5 w-36 rounded bg-[#E2E7E4] animate-pulse" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 aspect-[4/3] rounded-2xl bg-[#E2E7E4]/70 animate-pulse" />
          <div className="lg:col-span-5 bg-white border border-[#E2E7E4] rounded-2xl p-8 space-y-4 animate-pulse">
            <div className="h-4 w-32 bg-[#E2E7E4] rounded" />
            <div className="h-8 w-3/4 bg-[#E2E7E4] rounded" />
            <div className="h-7 w-36 bg-[#E2E7E4] rounded" />
            <div className="h-20 w-full bg-[#E2E7E4]/70 rounded" />
            <div className="h-11 w-full bg-[#E2E7E4] rounded-lg" />
          </div>
        </div>
      </main>
    );
  }

  if (!listing) {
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

  const store = stores.find((s) => s.id === listing.storeId);
  const isStorePaused = store?.isActive === false;
  const isService = listing.type === 'service';
  const category = categories.find((c) => c.id === listing.categoryId);
  const BackIcon = language === 'ar' ? ArrowRight : ArrowLeft;
  const distanceKm = getStoreDistanceKm(listing.storeId);

  const title = language === 'ar' ? listing.titleAr : listing.titleEn || listing.titleAr;
  const description =
    language === 'ar' ? listing.descriptionAr : listing.descriptionEn || listing.descriptionAr;
  const storeName = store
    ? language === 'ar'
      ? store.nameAr
      : store.nameEn || store.nameAr
    : '';
  const categoryName = category ? getCategoryLabel(category, language) : '';
  const communeLabel = getCommuneLabel(listing.commune, language);
  const wilayaLabel = getWilayaLabel(listing.wilaya, language);

  const handleMessageMerchant = async () => {
    if (!store) return;
    const threadId = await startOrOpenThread(store.id, {
      subject: title,
      listingType: listing.type,
      listingId: listing.id,
    });
    if (threadId) {
      navigateTo('messages', { threadId });
    }
  };

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-12">
      <button
        type="button"
        onClick={() => navigateTo('home')}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#52635B] hover:text-[#0B3B2C] cursor-pointer"
      >
        <BackIcon className="w-4 h-4" />
        <span>{t.backToHome}</span>
      </button>

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <div className="lg:col-span-7 bg-white border border-[#E2E7E4] rounded-2xl overflow-hidden aspect-[4/3]">
          <ProductVisual
            imageUrl={listing.imageUrl}
            illustrationKey={listing.illustrationKey}
            alt={title}
          />
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E7E4] rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span
                className={`inline-flex items-center gap-1 font-bold ${
                  isService ? 'text-[#8E6B16]' : 'text-[#0B3B2C]'
                }`}
              >
                {isService ? (
                  <Wrench className="w-3.5 h-3.5" />
                ) : (
                  <Package className="w-3.5 h-3.5" />
                )}
                <span>{isService ? t.serviceBadge : t.productBadge}</span>
              </span>
              <span className="text-[#52635B]" aria-hidden="true">·</span>
              <span className="text-[#52635B]">{categoryName}</span>
              <span className="text-[#52635B]" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#52635B]">
                <MapPin className="w-3.5 h-3.5 text-[#0B3B2C]" />
                {communeLabel}
              </span>
              {distanceKm !== null && (
                <>
                  <span className="text-[#52635B]" aria-hidden="true">·</span>
                  <span className="font-semibold text-[#0B3B2C] tabular-nums">
                    {formatDistanceKm(distanceKm, language)}
                  </span>
                </>
              )}
              <span className="text-[#52635B]" aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 text-[#111C17] font-medium tabular-nums">
                <Star
                  className={`w-3.5 h-3.5 ${
                    listing.reviewCount > 0
                      ? 'fill-[#C59B38] text-[#C59B38]'
                      : 'text-[#C59B38]'
                  }`}
                />
                {listing.reviewCount > 0
                  ? `${listing.rating.toFixed(1)} (${listing.reviewCount})`
                  : t.noReviewsYet}
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-[#111C17] leading-snug text-balance">
              {title}
            </h1>
          </div>

          <div className="flex items-baseline gap-3">
            <span className="text-2xl sm:text-3xl font-bold text-[#0B3B2C] tabular-nums">
              {formatDzd(listing.priceDzd, language)}
            </span>
            {showOriginalPrice &&
              listing.originalPriceDzd &&
              listing.originalPriceDzd > listing.priceDzd && (
              <span className="text-base text-[#52635B] line-through tabular-nums">
                {formatDzd(listing.originalPriceDzd, language)}
              </span>
            )}
          </div>

          <p className="text-sm sm:text-base text-[#52635B] leading-relaxed">
            {description}
          </p>

          {/* Distinct Specs Box: Service Details vs Product Availability & COD */}
          {isService ? (
            <div className="p-4 rounded-xl bg-[#FBF6E9] border border-[#C59B38]/35 space-y-2 text-xs">
              <div className="font-bold text-[#8E6B16]">{t.serviceSpecsTitle}</div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[#111C17]">
                {listing.serviceMode && (
                  <div>
                    <span className="text-[#52635B] block">{t.serviceModeLabel}</span>
                    <span className="font-semibold">
                      {getServiceModeLabel(listing.serviceMode, language)}
                    </span>
                  </div>
                )}
                {listing.durationLabel && (
                  <div>
                    <span className="text-[#52635B] block">{t.durationLabelText}</span>
                    <span className="font-semibold inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#8E6B16]" />
                      {listing.durationLabel}
                    </span>
                  </div>
                )}
                <div className="sm:col-span-2">
                  <span className="text-[#52635B] block">{t.coverageAreaLabel}</span>
                  <span className="font-semibold">
                    {communeLabel} · {wilayaLabel}
                  </span>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-xl bg-[#FAFBF9] border border-[#E2E7E4] space-y-1.5 text-xs text-[#52635B]">
              <div className="flex items-center gap-2 font-semibold text-[#0B3B2C]">
                <Truck className="w-4 h-4 shrink-0" />
                <span>
                  {getLocalizedText(
                    language,
                    'توصيل محلي داخل ولاية الشلف مع الدفع عند الاستلام',
                    'Chlef local delivery with Cash on Delivery',
                    'Livraison locale à Chlef avec paiement à la livraison'
                  )}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#C59B38] shrink-0" />
                <span>
                  {isStorePaused
                    ? getLocalizedText(
                        language,
                        'هذا المتجر متوقف مؤقتاً عن استقبال الطلبات حالياً',
                        'Store is currently paused for new orders',
                        'Cette boutique est temporairement en pause'
                      )
                    : listing.stock > 0
                      ? `${t.inStock} (${listing.stock})`
                      : t.outOfStock}
                </span>
              </div>
            </div>
          )}

          {isService && (
            <div className="text-xs font-medium text-[#0B3B2C]">
              {isStorePaused ? (
                <span className="text-[#8E6B16]">
                  {getLocalizedText(
                    language,
                    'هذا المتجر متوقف مؤقتاً عن استقبال الطلبات حالياً',
                    'Store is currently paused for new orders',
                    'Cette boutique est temporairement en pause'
                  )}
                </span>
              ) : listing.stock > 0 ? (
                <span>{t.serviceAvailable}</span>
              ) : (
                <span className="text-red-700">{t.outOfStock}</span>
              )}
            </div>
          )}

          <div className="flex items-center gap-3 pt-1">
            <div className="inline-flex items-center border border-[#E2E7E4] rounded-lg bg-[#FAFBF9]">
              <button
                type="button"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Decrease quantity"
                className="w-10 h-11 inline-flex items-center justify-center text-[#111C17] hover:bg-[#EBF3EF] cursor-pointer"
              >
                <Minus className="w-4 h-4" />
              </button>
              <span className="w-10 text-center text-sm font-semibold tabular-nums">
                {qty}
              </span>
              <button
                type="button"
                onClick={() => setQty((q) => Math.min(Math.max(1, listing.stock), q + 1))}
                aria-label="Increase quantity"
                className="w-10 h-11 inline-flex items-center justify-center text-[#111C17] hover:bg-[#EBF3EF] cursor-pointer"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              disabled={listing.stock <= 0 || isStorePaused}
              onClick={() => addToCart(listing.id, qty)}
              className={`flex-1 h-11 px-5 rounded-lg disabled:bg-[#E2E7E4] disabled:text-[#52635B] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                isService
                  ? 'bg-[#C59B38] hover:bg-[#AD862A] text-[#111C17]'
                  : 'bg-[#0B3B2C] hover:bg-[#082D21] text-white'
              }`}
            >
              <ShoppingBag className="w-4 h-4" />
              <span>{isService ? t.bookService : t.addToCart}</span>
            </button>
          </div>

          {store && (
            <div className="pt-5 border-t border-[#E2E7E4] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => navigateTo('storefront', { storeId: store.id })}
                className="inline-flex items-center gap-2.5 text-start group cursor-pointer"
              >
                <span className="w-10 h-10 rounded-lg bg-[#EBF3EF] text-[#0B3B2C] inline-flex items-center justify-center shrink-0">
                  <StoreIcon className="w-4 h-4" />
                </span>
                <span>
                  <span className="block text-sm font-bold text-[#111C17] group-hover:text-[#0B3B2C] group-hover:underline">
                    {storeName}
                  </span>
                  <span className="block text-xs text-[#52635B]">
                    {getCommuneLabel(store.commune, language)} · {getWilayaLabel(store.wilaya, language)}
                  </span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleMessageMerchant()}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] text-xs font-semibold text-[#0B3B2C] transition-colors cursor-pointer"
              >
                <MessageSquare className="w-3.5 h-3.5" />
                <span>{t.messageMerchant}</span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Related Products / Services */}
      {relatedListings.length > 0 && (
        <section className="space-y-5 pt-6 border-t border-[#E2E7E4]">
          <h2 className="text-xl font-bold text-[#111C17]">{t.relatedListingsTitle}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {relatedListings.map((item) => (
              <ProductCard key={item.id} listing={item} />
            ))}
          </div>
        </section>
      )}

      {/* Verified Reviews & Trust Section */}
      <ReviewsTrustSection targetType={listing.type} listing={listing} store={store} />
    </main>
  );
};
