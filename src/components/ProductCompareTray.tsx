import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, Store as StoreIcon, X } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  formatDzd,
  getLocalizedText,
  getServiceModeLabel,
} from '../i18n/translations';
import type { Listing } from '../types/marketplace';

export const ProductCompareTray: React.FC = () => {
  const {
    language,
    listings,
    stores,
    compareListingIds,
    toggleCompareListing,
    clearComparedListings,
    navigateTo,
  } = useMarketplace();
  const [isOpen, setIsOpen] = useState(false);

  const comparedListings = compareListingIds
    .map((id) => listings.find((listing) => listing.id === id))
    .filter((listing): listing is Listing => Boolean(listing));

  useEffect(() => {
    if (comparedListings.length < 2) setIsOpen(false);
  }, [comparedListings.length]);

  useEffect(() => {
    if (!isOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [isOpen]);

  if (comparedListings.length === 0) return null;

  const text = (ar: string, en: string, fr: string) =>
    getLocalizedText(language, ar, en, fr);
  const lowestPrice = Math.min(...comparedListings.map((listing) => listing.priceDzd));
  const getTitle = (listing: Listing) =>
    language === 'ar' ? listing.titleAr : listing.titleEn || listing.titleAr;
  const getStore = (listing: Listing) => stores.find((store) => store.id === listing.storeId);
  const getStoreName = (listing: Listing) => {
    const store = getStore(listing);
    if (!store) return '—';
    return language === 'ar' ? store.nameAr : store.nameEn || store.nameAr;
  };
  const getTypeLabel = (listing: Listing) =>
    listing.type === 'service'
      ? text('خدمة', 'Service', 'Service')
      : text('منتج', 'Product', 'Produit');
  const getAvailabilityLabel = (listing: Listing) => {
    if (!listing.isActive) return text('غير منشور', 'Not published', 'Non publié');
    if (listing.stock <= 0) return text('غير متوفر', 'Unavailable', 'Indisponible');
    return text(
      `متوفر (${listing.stock})`,
      `Available (${listing.stock})`,
      `Disponible (${listing.stock})`
    );
  };

  const closeAndOpenListing = (listingId: string) => {
    setIsOpen(false);
    navigateTo('product', { listingId });
  };

  const closeAndOpenStore = (storeId: string) => {
    setIsOpen(false);
    navigateTo('storefront', { storeId });
  };

  return (
    <>
      <div className="fixed bottom-20 start-1/2 z-30 flex w-[calc(100%-2rem)] max-w-xl -translate-x-1/2 items-center justify-between gap-3 rounded-2xl border border-[#C59B38]/40 bg-white p-3 shadow-xl rtl:translate-x-1/2">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FBF6E9] text-[#8E6B16]">
            <ArrowLeftRight className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-xs font-bold text-[#111C17]">
              {text('مقارنة المنتجات والخدمات', 'Compare listings', 'Comparer les articles')}
            </p>
            <p className="text-[11px] text-[#52635B]">
              {text(
                `${comparedListings.length} من 3 — اختر عناصر من النوع نفسه`,
                `${comparedListings.length} of 3 — choose the same type`,
                `${comparedListings.length} sur 3 — choisissez le même type`
              )}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={clearComparedListings}
            className="px-2 py-2 text-[11px] font-semibold text-[#52635B] hover:text-red-700 cursor-pointer"
          >
            {text('مسح', 'Clear', 'Effacer')}
          </button>
          <button
            type="button"
            disabled={comparedListings.length < 2}
            onClick={() => setIsOpen(true)}
            className="rounded-lg bg-[#0B3B2C] px-3.5 py-2 text-xs font-bold text-white transition-colors hover:bg-[#082D21] disabled:cursor-not-allowed disabled:bg-[#E2E7E4] disabled:text-[#52635B] cursor-pointer"
          >
            {text('قارن الآن', 'Compare', 'Comparer')}
          </button>
        </div>
      </div>

      {isOpen && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#111C17]/55 p-3 sm:p-6"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="listing-compare-title"
            className="w-full max-w-5xl max-h-[88vh] overflow-hidden rounded-2xl border border-[#E2E7E4] bg-[#FAFBF9] shadow-2xl"
          >
            <header className="flex items-center justify-between gap-3 border-b border-[#E2E7E4] bg-white p-4 sm:p-5">
              <div>
                <h2 id="listing-compare-title" className="text-base sm:text-lg font-bold text-[#111C17]">
                  {text('قارن خياراتك قبل الشراء', 'Compare before you choose', 'Comparez avant de choisir')}
                </h2>
                <p className="mt-1 text-xs text-[#52635B]">
                  {text(
                    'الأسعار والتقييمات والتوفر في جدول واحد.',
                    'Prices, ratings, and availability at a glance.',
                    'Prix, avis et disponibilité en un coup d’œil.'
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label={text('إغلاق المقارنة', 'Close comparison', 'Fermer la comparaison')}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[#E2E7E4] text-[#52635B] hover:bg-[#FAFBF9] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <div className="max-h-[calc(88vh-5rem)] overflow-auto p-3 sm:p-5">
              <table className="w-full min-w-[680px] border-separate border-spacing-0 text-start text-xs sm:text-sm">
                <thead>
                  <tr>
                    <th className="sticky start-0 z-10 w-32 bg-[#FAFBF9] p-3 text-start text-[#52635B]">
                      {text('المواصفات', 'Details', 'Détails')}
                    </th>
                    {comparedListings.map((listing) => (
                      <th
                        key={listing.id}
                        className="min-w-40 border-b border-[#E2E7E4] bg-white p-3 text-start align-top"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => closeAndOpenListing(listing.id)}
                            className="text-start font-bold text-[#0B3B2C] hover:underline cursor-pointer"
                          >
                            {getTitle(listing)}
                          </button>
                          <button
                            type="button"
                            onClick={() => toggleCompareListing(listing.id)}
                            aria-label={text('إزالة من المقارنة', 'Remove from comparison', 'Retirer de la comparaison')}
                            className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-[#52635B] hover:bg-red-50 hover:text-red-700 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <th className="sticky start-0 bg-[#FAFBF9] p-3 text-start font-semibold text-[#52635B]">
                      {text('النوع', 'Type', 'Type')}
                    </th>
                    {comparedListings.map((listing) => (
                      <td key={listing.id} className="border-b border-[#E2E7E4] bg-white p-3">
                        {getTypeLabel(listing)}
                        {listing.type === 'service' && listing.serviceMode && (
                          <span className="mt-1 block text-[11px] text-[#52635B]">
                            {getServiceModeLabel(listing.serviceMode, language)}
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th className="sticky start-0 bg-[#FAFBF9] p-3 text-start font-semibold text-[#52635B]">
                      {text('السعر', 'Price', 'Prix')}
                    </th>
                    {comparedListings.map((listing) => (
                      <td
                        key={listing.id}
                        className={`border-b border-[#E2E7E4] bg-white p-3 font-bold tabular-nums ${
                          listing.priceDzd === lowestPrice ? 'text-[#0B3B2C]' : 'text-[#111C17]'
                        }`}
                      >
                        {formatDzd(listing.priceDzd, language)}
                        {listing.priceDzd === lowestPrice && (
                          <span className="ms-2 inline-flex rounded-full bg-[#EBF3EF] px-2 py-0.5 text-[10px] font-bold text-[#0B3B2C]">
                            {text('الأقل', 'Lowest', 'Le moins cher')}
                          </span>
                        )}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th className="sticky start-0 bg-[#FAFBF9] p-3 text-start font-semibold text-[#52635B]">
                      {text('التوفر', 'Availability', 'Disponibilité')}
                    </th>
                    {comparedListings.map((listing) => (
                      <td key={listing.id} className="border-b border-[#E2E7E4] bg-white p-3">
                        {getAvailabilityLabel(listing)}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th className="sticky start-0 bg-[#FAFBF9] p-3 text-start font-semibold text-[#52635B]">
                      {text('التقييم', 'Rating', 'Évaluation')}
                    </th>
                    {comparedListings.map((listing) => (
                      <td key={listing.id} className="border-b border-[#E2E7E4] bg-white p-3">
                        {listing.rating.toFixed(1)} ({listing.reviewCount})
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th className="sticky start-0 bg-[#FAFBF9] p-3 text-start font-semibold text-[#52635B]">
                      {text('المتجر', 'Store', 'Boutique')}
                    </th>
                    {comparedListings.map((listing) => {
                      const store = getStore(listing);
                      return (
                        <td key={listing.id} className="border-b border-[#E2E7E4] bg-white p-3">
                          {store ? (
                            <button
                              type="button"
                              onClick={() => closeAndOpenStore(store.id)}
                              className="inline-flex items-center gap-1.5 text-start font-semibold text-[#0B3B2C] hover:underline cursor-pointer"
                            >
                              <StoreIcon className="h-3.5 w-3.5 shrink-0" />
                              <span>{getStoreName(listing)}</span>
                            </button>
                          ) : (
                            '—'
                          )}
                        </td>
                      );
                    })}
                  </tr>
                  <tr>
                    <th className="sticky start-0 bg-[#FAFBF9] p-3 text-start font-semibold text-[#52635B]">
                      {text('الموقع', 'Location', 'Emplacement')}
                    </th>
                    {comparedListings.map((listing) => (
                      <td key={listing.id} className="border-b border-[#E2E7E4] bg-white p-3">
                        {listing.commune}
                      </td>
                    ))}
                  </tr>
                  <tr>
                    <th className="sticky start-0 bg-[#FAFBF9] p-3" />
                    {comparedListings.map((listing) => (
                      <td key={listing.id} className="bg-white p-3">
                        <button
                          type="button"
                          onClick={() => closeAndOpenListing(listing.id)}
                          className="w-full rounded-lg bg-[#0B3B2C] px-3 py-2 text-xs font-semibold text-white hover:bg-[#082D21] cursor-pointer"
                        >
                          {text('عرض التفاصيل', 'View details', 'Voir les détails')}
                        </button>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </>
  );
};
