import React from 'react';
import {
  ArrowLeftRight,
  Clock,
  Heart,
  MapPin,
  Package,
  ShoppingBag,
  Star,
  Store as StoreIcon,
  Wrench,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  formatDzd,
  getCategoryLabel,
  getCommuneLabel,
  getLocalizedText,
  getServiceModeLabel,
} from '../i18n/translations';
import type { Listing } from '../types/marketplace';
import { formatDistanceKm } from '../utils/geo';
import { ProductVisual } from './ProductVisual';
import { isListingOfferActive, isListingOfferScheduled } from '../utils/offers';
import { useOfferClock } from '../hooks/useOfferClock';

interface ProductCardProps {
  listing: Listing;
}

export const ProductCard: React.FC<ProductCardProps> = ({ listing }) => {
  const {
    language,
    t,
    stores,
    categories,
    addToCart,
    navigateTo,
    getStoreDistanceKm,
    compareListingIds,
    toggleCompareListing,
    favoriteListingIds,
    toggleFavoriteListing,
  } = useMarketplace();

  const store = stores.find((s) => s.id === listing.storeId);
  const distanceKm = getStoreDistanceKm(listing.storeId);
  const category = categories.find((c) => c.id === listing.categoryId);

  const title = language === 'ar' ? listing.titleAr : listing.titleEn || listing.titleAr;
  const storeName = store
    ? language === 'ar'
      ? store.nameAr
      : store.nameEn || store.nameAr
    : '';
  const categoryName = category ? getCategoryLabel(category, language) : '';
  const communeLabel = getCommuneLabel(listing.commune, language);

  const isService = listing.type === 'service';
  const isOutOfStock = listing.stock <= 0;
  const isCompared = compareListingIds.includes(listing.id);
  const isFavorite = favoriteListingIds.includes(listing.id);
  const offerNow = useOfferClock([listing]);
  const showOriginalPrice =
    !isListingOfferScheduled(listing) || isListingOfferActive(listing, offerNow);
  const favoriteLabel = isFavorite ? t.favoriteRemove : t.favoriteAdd;
  const compareLabel = isCompared
    ? getLocalizedText(language, 'إزالة من المقارنة', 'Remove from comparison', 'Retirer de la comparaison')
    : getLocalizedText(language, 'أضف للمقارنة', 'Add to comparison', 'Ajouter à la comparaison');

  return (
    <article
      className={`group bg-white border rounded-xl overflow-hidden flex flex-col transition-transform duration-150 hover:-translate-y-0.5 ${
        isService
          ? 'border-[#C59B38]/35 hover:border-[#C59B38]'
          : 'border-[#E2E7E4] hover:border-[#0B3B2C]/35'
      }`}
    >
      {/* 4:3 Image Frame */}
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#F3F5F2]">
        <button
          type="button"
          onClick={() => navigateTo('product', { listingId: listing.id })}
          className="absolute inset-0 h-full w-full text-start cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0B3B2C]"
        >
          <ProductVisual
            imageUrl={listing.imageUrl}
            illustrationKey={listing.illustrationKey}
            alt={title}
            className="transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </button>
        <button
          type="button"
          onClick={() => toggleFavoriteListing(listing.id)}
          aria-label={favoriteLabel}
          aria-pressed={isFavorite}
          title={favoriteLabel}
          className={`absolute top-3 end-3 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border shadow-sm transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B38] ${
            isFavorite
              ? 'border-rose-200 bg-white text-rose-600'
              : 'border-white/80 bg-white/95 text-[#52635B] hover:text-rose-600'
          }`}
        >
          <Heart className={`h-5 w-5 ${isFavorite ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Content */}
      <div className="p-4 sm:p-5 flex flex-col flex-1 gap-2.5">
        {/* Type indicator + Rating */}
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span
            className={`inline-flex items-center gap-1 font-semibold ${
              isService ? 'text-[#8E6B16]' : 'text-[#0B3B2C]'
            }`}
          >
            {isService ? (
              <Wrench className="w-3 h-3 shrink-0" />
            ) : (
              <Package className="w-3 h-3 shrink-0" />
            )}
            <span>{isService ? t.serviceBadge : t.productBadge}</span>
          </span>

          <span className="inline-flex items-center gap-1 text-xs text-[#111C17] font-medium tabular-nums shrink-0">
            <Star
              className={`w-3.5 h-3.5 ${
                listing.reviewCount > 0 ? 'fill-[#C59B38] text-[#C59B38]' : 'text-[#C59B38]'
              }`}
            />
            {listing.reviewCount > 0
              ? `${listing.rating.toFixed(1)} (${listing.reviewCount})`
              : '0.0 (0)'}
          </span>
        </div>

        {/* Category + Chlef Commune + GPS Distance */}
        <div className="flex items-center gap-1.5 text-xs text-[#52635B] truncate">
          <span className="truncate">{categoryName}</span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-0.5 shrink-0">
            <MapPin className="w-3 h-3 text-[#0B3B2C]" />
            {communeLabel}
          </span>
          {distanceKm !== null && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#0B3B2C] font-semibold tabular-nums shrink-0">
                {formatDistanceKm(distanceKm, language)}
              </span>
            </>
          )}
        </div>

        {/* Title */}
        <button
          type="button"
          onClick={() => navigateTo('product', { listingId: listing.id })}
          className="text-start cursor-pointer focus-visible:outline-2 focus-visible:outline-[#0B3B2C] rounded"
        >
          <h3 className="text-[15px] sm:text-base font-semibold text-[#111C17] leading-snug line-clamp-2 group-hover:text-[#0B3B2C] transition-colors">
            {title}
          </h3>
        </button>

        {/* Service specifics when listing is a service */}
        {isService && (listing.serviceMode || listing.durationLabel) && (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#52635B]">
            {listing.serviceMode && (
              <span>{getServiceModeLabel(listing.serviceMode, language)}</span>
            )}
            {listing.durationLabel && (
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3 text-[#C59B38]" />
                {listing.durationLabel}
              </span>
            )}
          </div>
        )}

        {/* Merchant link -> opens StorefrontView */}
        {store && (
          <button
            type="button"
            onClick={() => navigateTo('storefront', { storeId: store.id })}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#52635B] hover:text-[#0B3B2C] underline-offset-4 hover:underline text-start w-fit cursor-pointer"
          >
            <StoreIcon className="w-3.5 h-3.5 text-[#0B3B2C] shrink-0" />
            <span className="truncate">{storeName}</span>
          </button>
        )}

        {/* Price in DZD + Action Row pinned to bottom */}
        <div className="mt-auto pt-3 border-t border-[#E2E7E4]/70 flex items-center justify-between gap-3">
          <div className="flex flex-col">
            <span className="text-base font-bold text-[#0B3B2C] tabular-nums">
              {formatDzd(listing.priceDzd, language)}
            </span>
            {showOriginalPrice &&
              listing.originalPriceDzd &&
              listing.originalPriceDzd > listing.priceDzd && (
              <span className="text-xs text-[#52635B] line-through tabular-nums">
                {formatDzd(listing.originalPriceDzd, language)}
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => toggleCompareListing(listing.id)}
              aria-label={compareLabel}
              aria-pressed={isCompared}
              title={compareLabel}
              className={`w-9 h-9 rounded-lg border inline-flex items-center justify-center transition-all duration-200 hover:-translate-y-0.5 active:scale-95 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B3B2C] ${
                isCompared
                  ? 'bg-[#EBF3EF] border-[#0B3B2C] text-[#0B3B2C]'
                  : 'bg-white border-[#E2E7E4] text-[#52635B] hover:border-[#C59B38] hover:text-[#8E6B16]'
              }`}
            >
              <ArrowLeftRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => addToCart(listing.id, 1)}
              className={`inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap transition-colors duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B3B2C] ${
                isOutOfStock
                  ? 'bg-[#E2E7E4] text-[#52635B] cursor-not-allowed'
                  : isService
                    ? 'bg-[#C59B38] text-[#111C17] hover:bg-[#AD862A]'
                    : 'bg-[#0B3B2C] text-white hover:bg-[#082D21]'
              }`}
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>
                {isOutOfStock
                  ? t.outOfStock
                  : isService
                    ? t.bookService
                    : t.addToCart}
              </span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
};
