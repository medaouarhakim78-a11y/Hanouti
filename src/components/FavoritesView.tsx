import React from 'react';
import { Heart, ShoppingBag } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { getLocalizedText } from '../i18n/translations';
import { ProductCard } from './ProductCard';

export const FavoritesView: React.FC = () => {
  const {
    language,
    t,
    isLoadingData,
    catalogError,
    supabaseStatus,
    recheckSupabaseConnection,
    activeListings,
    favoriteListingIds,
    navigateTo,
  } = useMarketplace();

  const favoriteListings = activeListings.filter((listing) =>
    favoriteListingIds.includes(listing.id)
  );

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-12 lg:px-8">
      <header className="mb-8 rounded-3xl border border-[#E2E7E4] bg-white p-6 shadow-sm sm:p-8">
        <div className="flex items-start gap-4">
          <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#FBF6E9] text-[#8E6B16]">
            <Heart className="h-6 w-6" />
          </span>
          <div>
            <h1 className="text-2xl font-bold text-[#111C17] sm:text-3xl">
              {t.favoritesTitle}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#52635B]">
              {t.favoritesSubtitle}
            </p>
          </div>
        </div>
      </header>

      {isLoadingData ? (
        <section
          aria-busy="true"
          aria-label={getLocalizedText(language, 'تحميل المفضلة', 'Loading favorites', 'Chargement des favoris')}
          className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          {[0, 1, 2].map((item) => (
            <div key={item} className="h-80 animate-pulse rounded-2xl bg-[#E2E7E4]/70" />
          ))}
        </section>
      ) : !supabaseStatus.connected || catalogError ? (
        <section role="alert" className="rounded-3xl border border-red-200 bg-white p-8 text-center">
          <h2 className="text-lg font-bold text-[#111C17]">
            {getLocalizedText(language, 'تعذر تحميل المفضلة', 'Could not load favorites', 'Impossible de charger les favoris')}
          </h2>
          <p className="mx-auto mt-2 max-w-xl break-words text-sm text-[#52635B]">
            {catalogError ?? supabaseStatus.error}
          </p>
          <button
            type="button"
            onClick={() => void recheckSupabaseConnection()}
            className="mt-5 min-h-11 rounded-xl bg-[#0B3B2C] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#082D21]"
          >
            {getLocalizedText(language, 'إعادة المحاولة', 'Retry', 'Réessayer')}
          </button>
        </section>
      ) : favoriteListings.length === 0 ? (
        <section className="rounded-3xl border border-dashed border-[#E2E7E4] bg-white px-6 py-14 text-center">
          <span className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EBF3EF] text-[#0B3B2C]">
            <Heart className="h-7 w-7" />
          </span>
          <h2 className="mt-5 text-lg font-bold text-[#111C17]">{t.favoritesEmpty}</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[#52635B]">
            {t.favoritesEmptyHint}
          </p>
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#0B3B2C] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#082D21] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B38]"
          >
            <ShoppingBag className="h-4 w-4" />
            {t.browseAllProducts}
          </button>
        </section>
      ) : (
        <section
          aria-label={t.favoritesTitle}
          className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3"
        >
          {favoriteListings.map((listing) => (
            <ProductCard key={listing.id} listing={listing} />
          ))}
        </section>
      )}
    </main>
  );
};
