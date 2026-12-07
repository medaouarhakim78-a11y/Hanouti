import React, { useMemo, useState } from 'react';
import {
  Clock3,
  Crosshair,
  MapPin,
  Package,
  Search,
  ShoppingBag,
  Store as StoreIcon,
  Truck,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  CHLEF_COMMUNES,
  getCategoryLabel,
  getCommuneLabel,
  getLocalizedText,
} from '../i18n/translations';
import { isValidCoordinates, formatDistanceKm } from '../utils/geo';
import { LeafletLocationPicker, NearbyStoresMap } from './maps/LazyMaps';
import { isListingOfferActive } from '../utils/offers';
import { useOfferClock } from '../hooks/useOfferClock';

export const HanoutiLocalView: React.FC = () => {
  const {
    language,
    activeStores,
    activeListings,
    categories,
    nearbyStores,
    customerReferenceCoords,
    setCustomerReferenceCoords,
    searchRadiusKm,
    setSearchRadiusKm,
    getStoreDistanceKm,
    navigateTo,
    localSearchQuery: query,
    setLocalSearchQuery: setQuery,
  } = useMarketplace();

  const [categoryId, setCategoryId] = useState('all');
  const [communeId, setCommuneId] = useState('all');
  const [pickupOnly, setPickupOnly] = useState(false);
  const [deliveryOnly, setDeliveryOnly] = useState(false);
  const [showPicker, setShowPicker] = useState(false);

  const txt = (ar: string, en: string, fr: string) =>
    getLocalizedText(language, ar, en, fr);
  const hasLocation = isValidCoordinates(customerReferenceCoords);
  const offerNow = useOfferClock(activeListings);

  const listingCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const listing of activeListings) {
      map.set(listing.storeId, (map.get(listing.storeId) ?? 0) + 1);
    }
    return map;
  }, [activeListings]);

  const visibleStores = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const source = hasLocation
      ? nearbyStores.map((item) => item.store)
      : activeStores;

    return source.filter((store) => {
      if (categoryId !== 'all' && store.categoryId !== categoryId) return false;
      if (communeId !== 'all' && store.commune !== communeId) return false;
      if (pickupOnly && !store.supportsPickup) return false;
      if (deliveryOnly && !store.supportsDelivery) return false;
      if (!normalizedQuery) return true;

      return [
        store.nameAr,
        store.nameEn,
        store.descriptionAr,
        store.descriptionEn,
        store.address,
        store.commune,
      ]
        .join(' ')
        .toLowerCase()
        .includes(normalizedQuery);
    });
  }, [
    activeStores,
    categoryId,
    communeId,
    deliveryOnly,
    hasLocation,
    nearbyStores,
    pickupOnly,
    query,
  ]);

  const mapStores = useMemo(
    () =>
      hasLocation
        ? nearbyStores.filter(
            ({ store }) =>
              visibleStores.some((candidate) => candidate.id === store.id)
          )
        : visibleStores
            .filter(
              (store) =>
                typeof store.latitude === 'number' &&
                typeof store.longitude === 'number'
            )
            .map((store) => ({ store, distanceKm: getStoreDistanceKm(store.id) ?? 0 })),
    [getStoreDistanceKm, hasLocation, nearbyStores, visibleStores]
  );

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-7">
      <section className="space-y-2">
        <p className="text-xs font-bold text-[#8E6B16]">
          {txt('اكتشف المتاجر القريبة منك', 'Discover stores near you', 'Découvrez les boutiques proches')}
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-[#111C17]">
          HANOUTI LOCAL
        </h1>
        <p className="max-w-2xl text-sm text-[#52635B]">
          {txt(
            'اعثر على متاجر الشلف القريبة، وتصفح منتجاتها وعروضها، واختر التوصيل أو الاستلام بحسب معلومات المتجر.',
            'Find nearby Chlef stores, browse their listings and offers, and compare delivery or pickup information.',
            'Trouver les boutiques proches de Chlef, leurs produits et offres, ainsi que leurs options de livraison ou retrait.'
          )}
        </p>
      </section>

      <section className="rounded-2xl border border-[#E2E7E4] bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-end gap-3">
          <label id="hanouti-local-search" className="relative flex-1">
            <Search className="absolute start-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#52635B]" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={txt('ابحث عن متجر أو عنوان', 'Search a store or address', 'Rechercher une boutique ou adresse')}
              className="h-11 w-full rounded-lg border border-[#E2E7E4] bg-[#FAFBF9] ps-10 pe-3 text-sm outline-none focus:border-[#0B3B2C]"
            />
          </label>
          <select
            value={categoryId}
            onChange={(event) => setCategoryId(event.target.value)}
            className="h-11 rounded-lg border border-[#E2E7E4] bg-white px-3 text-sm"
          >
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {getCategoryLabel(category, language)}
              </option>
            ))}
          </select>
          <select
            id="hanouti-local-location"
            value={communeId}
            onChange={(event) => setCommuneId(event.target.value)}
            className="h-11 rounded-lg border border-[#E2E7E4] bg-white px-3 text-sm"
          >
            <option value="all">{txt('كل البلديات', 'All communes', 'Toutes les communes')}</option>
            {CHLEF_COMMUNES.map((commune) => (
              <option key={commune.id} value={commune.nameAr}>
                {getCommuneLabel(commune.nameAr, language)}
              </option>
            ))}
          </select>
          <select
            value={searchRadiusKm}
            onChange={(event) => setSearchRadiusKm(Number(event.target.value))}
            className="h-11 rounded-lg border border-[#E2E7E4] bg-white px-3 text-sm"
          >
            {[5, 10, 20, 50, 0].map((radius) => (
              <option key={radius} value={radius}>
                {radius === 0
                  ? txt('كل المسافات', 'Any distance', 'Toutes distances')
                  : txt(`نطاق ${radius} كم`, `Within ${radius} km`, `Rayon ${radius} km`)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPicker((current) => !current)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0B3B2C] px-3.5 text-xs font-bold text-white"
          >
            <Crosshair className="h-3.5 w-3.5" />
            {txt('تحديد موقع البحث', 'Set search location', 'Définir la position')}
          </button>
          {hasLocation && (
            <button
              type="button"
              onClick={() => setCustomerReferenceCoords(null)}
              className="h-9 rounded-lg border border-red-200 px-3 text-xs font-semibold text-red-700"
            >
              {txt('مسح الموقع', 'Clear location', 'Effacer')}
            </button>
          )}
          <button
            type="button"
            aria-pressed={pickupOnly}
            onClick={() => setPickupOnly((current) => !current)}
            className={`h-9 rounded-lg border px-3 text-xs font-bold ${
              pickupOnly
                ? 'border-[#0B3B2C] bg-[#EBF3EF] text-[#0B3B2C]'
                : 'border-[#E2E7E4] text-[#52635B]'
            }`}
          >
            {txt('استلام من المتجر', 'Pickup', 'Retrait')}
          </button>
          <button
            type="button"
            aria-pressed={deliveryOnly}
            onClick={() => setDeliveryOnly((current) => !current)}
            className={`h-9 rounded-lg border px-3 text-xs font-bold ${
              deliveryOnly
                ? 'border-[#0B3B2C] bg-[#EBF3EF] text-[#0B3B2C]'
                : 'border-[#E2E7E4] text-[#52635B]'
            }`}
          >
            {txt('توصيل', 'Delivery', 'Livraison')}
          </button>
        </div>

        {showPicker && (
          <LeafletLocationPicker
            language={language}
            value={customerReferenceCoords}
            onChange={(coords) => setCustomerReferenceCoords(coords)}
            onClear={() => setCustomerReferenceCoords(null)}
            pinKind="customer"
            heightClass="h-64 sm:h-72"
            title={txt('موقع البحث', 'Search location', 'Position de recherche')}
          />
        )}
      </section>

      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div id="hanouti-local-map" className="xl:col-span-7 scroll-mt-24">
          <NearbyStoresMap
            language={language}
            customerCoords={customerReferenceCoords}
            radiusKm={searchRadiusKm}
            nearbyStores={mapStores}
            listingCountsByStore={listingCounts}
            onVisitStore={(storeId) => navigateTo('storefront', { storeId })}
          />
        </div>

        <div id="hanouti-local-stores" className="xl:col-span-5 space-y-3 scroll-mt-24">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-[#111C17]">
              {txt('المتاجر المحلية', 'Local stores', 'Boutiques locales')}
            </h2>
            <span className="text-xs font-bold text-[#52635B]">
              {visibleStores.length}
            </span>
          </div>

          {visibleStores.length === 0 ? (
            <div className="rounded-xl border border-[#E2E7E4] bg-[#FAFBF9] p-6 text-center text-sm text-[#52635B]">
              {txt(
                'لا توجد متاجر مطابقة للفلاتر الحالية.',
                'No stores match the current filters.',
                'Aucune boutique ne correspond aux filtres.'
              )}
            </div>
          ) : (
            <div className="max-h-[520px] space-y-3 overflow-y-auto pe-1">
              {visibleStores.map((store) => {
                const storeName =
                  language === 'ar' ? store.nameAr : store.nameEn || store.nameAr;
                const distance = getStoreDistanceKm(store.id);
                const offerCount = activeListings.filter(
                  (listing) =>
                    listing.storeId === store.id && isListingOfferActive(listing, offerNow)
                ).length;
                const category = categories.find((item) => item.id === store.categoryId);

                return (
                  <article
                    key={store.id}
                    className="rounded-xl border border-[#E2E7E4] bg-white p-4 space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <button
                          type="button"
                          onClick={() => navigateTo('storefront', { storeId: store.id })}
                          className="text-start text-sm font-bold text-[#111C17] hover:text-[#0B3B2C]"
                        >
                          {storeName}
                        </button>
                        <p className="mt-1 flex items-center gap-1 text-xs text-[#52635B]">
                          <MapPin className="h-3.5 w-3.5 text-[#0B3B2C]" />
                          {getCommuneLabel(store.commune, language)}
                          {distance !== null && ` · ${formatDistanceKm(distance, language)}`}
                        </p>
                      </div>
                      {store.isVerified && (
                        <span className="rounded-full bg-[#EBF3EF] px-2 py-1 text-[10px] font-bold text-[#0B3B2C]">
                          {txt('معتمد', 'Verified', 'Vérifiée')}
                        </span>
                      )}
                    </div>

                    {store.openingHoursText && (
                      <p className="flex items-center gap-1.5 text-xs text-[#52635B]">
                        <Clock3 className="h-3.5 w-3.5 text-[#C59B38]" />
                        {store.openingHoursText}
                      </p>
                    )}

                    <div className="flex flex-wrap gap-2 text-[11px] font-semibold">
                      {store.supportsPickup && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF6E9] px-2 py-1 text-[#8E6B16]">
                          <ShoppingBag className="h-3 w-3" />
                          {txt('استلام', 'Pickup', 'Retrait')}
                        </span>
                      )}
                      {store.supportsDelivery && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#EBF3EF] px-2 py-1 text-[#0B3B2C]">
                          <Truck className="h-3 w-3" />
                          {txt('توصيل', 'Delivery', 'Livraison')}
                        </span>
                      )}
                      {offerCount > 0 && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FBF6E9] px-2 py-1 text-[#8E6B16]">
                          <Package className="h-3 w-3" />
                          {txt(`${offerCount} عرض`, `${offerCount} offers`, `${offerCount} offres`)}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center justify-between border-t border-[#E2E7E4] pt-3">
                      <span className="text-xs text-[#52635B]">
                        {category ? getCategoryLabel(category, language) : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => navigateTo('storefront', { storeId: store.id })}
                        className="inline-flex items-center gap-1.5 text-xs font-bold text-[#0B3B2C]"
                      >
                        <StoreIcon className="h-3.5 w-3.5" />
                        {txt('زيارة المتجر', 'Visit store', 'Voir la boutique')}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </main>
  );
};
