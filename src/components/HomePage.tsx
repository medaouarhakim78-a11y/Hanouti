import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Crosshair,
  Database,
  ExternalLink,
  MapPin,
  Package,
  Search,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Star,
  Store as StoreIcon,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { HERO_IMAGE } from '../data/seedData';
import {
  CHLEF_COMMUNES,
  formatDzd,
  getCategoryLabel,
  getCommuneLabel,
  getLocalizedText,
  PRICE_RANGE_OPTIONS,
  SORT_OPTIONS,
} from '../i18n/translations';
import type { CatalogSortBy, PriceRangeFilter } from '../types/marketplace';
import {
  buildGoogleMapsDirectionsUrl,
  CHLEF_DEFAULT_CENTER,
  formatDistanceKm,
  getCommuneFallbackCoords,
  isValidCoordinates,
  requestCurrentPosition,
} from '../utils/geo';
import { LeafletLocationPicker, NearbyStoresMap } from './maps/LazyMaps';
import { ProductCard } from './ProductCard';
import { ProductVisual } from './ProductVisual';

export const HomePage: React.FC = () => {
  const {
    language,
    t,
    supabaseStatus,
    isLoadingData,
    searchQuery,
    setSearchQuery,
    activeCategory,
    setActiveCategory,
    typeFilter,
    setTypeFilter,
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
    categories,
    filteredListings,
    customerReferenceCoords,
    setCustomerReferenceCoords,
    searchRadiusKm,
    setSearchRadiusKm,
    nearbyStores,
    navigateTo,
  } = useMarketplace();

  const [locatingNearby, setLocatingNearby] = useState(false);
  const [nearbyGpsError, setNearbyGpsError] = useState<string | null>(null);
  const [showManualPinPicker, setShowManualPinPicker] = useState(false);
  const [serviceSectionCategory, setServiceSectionCategory] = useState<string>('all');
  const resultsSectionRef = useRef<HTMLDivElement | null>(null);

  const DirectionalArrow = language === 'ar' ? ArrowLeft : ArrowRight;

  const listingCountsByStore = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of activeListings) {
      map.set(item.storeId, (map.get(item.storeId) ?? 0) + 1);
    }
    return map;
  }, [activeListings]);

  const productCategories = useMemo(
    () => categories.filter((c) => c.scope === 'product'),
    [categories]
  );
  const serviceCategories = useMemo(
    () => categories.filter((c) => c.scope === 'service'),
    [categories]
  );

  const allProducts = useMemo(
    () => activeListings.filter((l) => l.type === 'product'),
    [activeListings]
  );

  const allServices = useMemo(
    () => activeListings.filter((l) => l.type === 'service'),
    [activeListings]
  );

  const featuredProducts = useMemo(() => {
    const featured = allProducts.filter((l) => l.isFeatured);
    return (featured.length > 0 ? featured : allProducts).slice(0, 6);
  }, [allProducts]);

  const localServicesShowcase = useMemo(() => {
    const scoped =
      serviceSectionCategory === 'all'
        ? allServices
        : allServices.filter((s) => s.categoryId === serviceSectionCategory);
    return scoped.slice(0, 6);
  }, [allServices, serviceSectionCategory]);

  const filteredProducts = useMemo(
    () => filteredListings.filter((l) => l.type === 'product'),
    [filteredListings]
  );

  const filteredServices = useMemo(
    () => filteredListings.filter((l) => l.type === 'service'),
    [filteredListings]
  );

  const specialOffers = useMemo(
    () => activeListings.filter((l) => l.isSpecialOffer).slice(0, 3),
    [activeListings]
  );

  const popularStores = useMemo(() => {
    const popular = activeStores.filter((s) => s.isPopular);
    return (popular.length > 0 ? popular : activeStores).slice(0, 4);
  }, [activeStores]);

  const recentlyAddedProducts = useMemo(
    () =>
      [...allProducts]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 3),
    [allProducts]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    resultsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleUseCurrentLocation = async () => {
    setNearbyGpsError(null);
    setLocatingNearby(true);
    try {
      const res = await requestCurrentPosition();
      if (res.ok) {
        setCustomerReferenceCoords(res.coords);
      } else {
        setNearbyGpsError(language === 'ar' ? res.messageAr : res.messageEn);
        setShowManualPinPicker(true);
      }
    } finally {
      setLocatingNearby(false);
    }
  };

  return (
    <main className="pb-16">
      {/* 1. Architectural Hero + Working Search Bar */}
      <section className="bg-[#0B3B2C] text-white border-b border-[#082D21]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center gap-5">
              <p className="text-xs sm:text-sm font-medium text-[#D4AF37]">
                {t.originTag}
              </p>

              <div className="space-y-2.5">
                <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-bold leading-tight text-balance text-white">
                  {t.heroTitle}
                </h1>
                <p className="text-base sm:text-lg font-semibold text-[#D4AF37]">
                  {t.slogan}
                </p>
                <p className="text-sm sm:text-base text-white/85 max-w-2xl leading-relaxed">
                  {t.heroSubtitle}
                </p>
              </div>

              <form
                onSubmit={handleSearchSubmit}
                className="mt-1 flex flex-col sm:flex-row gap-2.5 bg-white p-2 rounded-xl border border-white/20"
              >
                <div className="flex items-center gap-2.5 flex-1 px-2.5">
                  <Search className="w-5 h-5 text-[#52635B] shrink-0" />
                  <input
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={t.searchPlaceholder}
                    aria-label={t.searchPlaceholder}
                    className="w-full py-2 text-sm sm:text-base text-[#111C17] placeholder:text-[#52635B] bg-transparent focus:outline-none"
                  />
                  {searchQuery.trim().length > 0 && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label={getLocalizedText(language, 'مسح البحث', 'Clear search', 'Effacer la recherche')}
                      className="p-1 text-[#52635B] hover:text-[#111C17] cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-lg bg-[#C59B38] hover:bg-[#AD862A] text-[#111C17] text-sm font-bold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  {t.searchBtn}
                </button>
              </form>

              <div className="flex flex-wrap items-center gap-4 pt-1 text-sm">
                <button
                  type="button"
                  onClick={() => {
                    setTypeFilter('product');
                    resultsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1.5 text-white/90 hover:text-[#D4AF37] font-medium transition-colors cursor-pointer"
                >
                  <Package className="w-4 h-4 text-[#D4AF37]" />
                  <span>{t.browseAllProducts}</span>
                </button>
                <span className="text-white/30" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setTypeFilter('service');
                    resultsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1.5 text-white/90 hover:text-[#D4AF37] font-medium transition-colors cursor-pointer"
                >
                  <Wrench className="w-4 h-4 text-[#D4AF37]" />
                  <span>{t.browseAllServices}</span>
                </button>
                <span className="text-white/30" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={() => navigateTo('account')}
                  className="inline-flex items-center gap-1.5 text-white/90 hover:text-[#D4AF37] font-medium transition-colors cursor-pointer"
                >
                  <span>{t.registerMerchantTab}</span>
                  <DirectionalArrow className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="relative h-64 sm:h-80 lg:h-full min-h-[260px] rounded-xl overflow-hidden border border-white/15">
                <img
                  src={HERO_IMAGE}
                  alt={t.brand}
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B3B2C]/85 via-[#0B3B2C]/20 to-transparent" />
                <div className="absolute bottom-4 start-4 end-4 flex items-center justify-between gap-3 text-white">
                  <div className="text-xs sm:text-sm font-medium">
                    {getLocalizedText(
                      language,
                      'الشلف · سوق المنتجات والخدمات',
                      'Chlef · Goods & Local Services',
                      'Chlef · Produits & Services locaux'
                    )}
                  </div>
                  <div className="text-xs font-mono-tabular text-[#D4AF37]">
                    {activeStores.length}{' '}
                    {getLocalizedText(language, 'متاجر شريكة', 'Verified Stores', 'Boutiques actives')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Categories (Products & Services) & Multi-Criteria Filter Bar */}
      <section className="bg-white border-b border-[#E2E7E4]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 space-y-3.5">
          {/* Categories Row with visual split between Product & Service Categories */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            <button
              type="button"
              onClick={() => setActiveCategory('all')}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeCategory === 'all'
                  ? 'bg-[#0B3B2C] text-white'
                  : 'bg-[#FAFBF9] text-[#52635B] hover:text-[#111C17] hover:bg-[#EBF3EF]'
              }`}
            >
              {getLocalizedText(language, 'الكل', 'All', 'Tout')}
            </button>

            {productCategories.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#0B3B2C] text-white'
                      : 'bg-[#FAFBF9] text-[#52635B] hover:text-[#111C17] hover:bg-[#EBF3EF]'
                  }`}
                >
                  <span>{getCategoryLabel(cat, language)}</span>
                </button>
              );
            })}

            <span className="h-5 w-px bg-[#E2E7E4] mx-1 shrink-0" aria-hidden="true" />

            {serviceCategories.map((cat) => {
              const active = activeCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setActiveCategory(cat.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#C59B38] text-[#111C17] font-semibold'
                      : 'bg-[#FBF6E9] text-[#8E6B16] hover:bg-[#F5E9C8]'
                  }`}
                >
                  <Wrench className="w-3.5 h-3.5 shrink-0" />
                  <span>{getCategoryLabel(cat, language)}</span>
                </button>
              );
            })}
          </div>

          {/* Filter Row: Type (All/Products/Services), Chlef Commune, Price Range (DZD), Sort */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-[#E2E7E4]/70">
            <div className="inline-flex items-center p-1 rounded-lg bg-[#FAFBF9] border border-[#E2E7E4]">
              {(['all', 'product', 'service'] as const).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setTypeFilter(kind)}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                    typeFilter === kind
                      ? kind === 'service'
                        ? 'bg-[#C59B38] text-[#111C17]'
                        : 'bg-[#0B3B2C] text-white'
                      : 'text-[#52635B] hover:text-[#111C17]'
                  }`}
                >
                  {kind === 'all'
                    ? t.allTypes
                    : kind === 'product'
                      ? t.productsOnly
                      : t.servicesOnly}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1.5 text-xs text-[#52635B]">
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#0B3B2C]" />
              </div>

              <select
                value={communeFilter}
                onChange={(e) => setCommuneFilter(e.target.value)}
                aria-label={t.commune}
                className="h-9 px-3 rounded-lg border border-[#E2E7E4] bg-white text-xs sm:text-sm text-[#111C17] focus:outline-none focus:border-[#0B3B2C]"
              >
                <option value="all">{t.allCommunes}</option>
                {CHLEF_COMMUNES.map((c) => (
                  <option key={c.id} value={c.nameAr}>
                    {getLocalizedText(language, c.nameAr, c.nameEn, c.nameFr)}
                  </option>
                ))}
              </select>

              <select
                value={priceRangeFilter}
                onChange={(e) => setPriceRangeFilter(e.target.value as PriceRangeFilter)}
                aria-label={t.priceFilterLabel}
                className="h-9 px-3 rounded-lg border border-[#E2E7E4] bg-white text-xs sm:text-sm text-[#111C17] focus:outline-none focus:border-[#0B3B2C]"
              >
                {PRICE_RANGE_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {getLocalizedText(language, opt.nameAr, opt.nameEn, opt.nameFr)}
                  </option>
                ))}
              </select>

              {priceRangeFilter === 'custom' && (
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min={0}
                    value={minPriceInput}
                    onChange={(e) => setMinPriceInput(e.target.value)}
                    placeholder={t.minPriceLabel}
                    aria-label={t.minPriceLabel}
                    className="w-28 h-9 px-2.5 rounded-lg border border-[#E2E7E4] bg-white text-xs text-[#111C17] font-mono-tabular focus:outline-none focus:border-[#0B3B2C]"
                  />
                  <span className="text-xs text-[#52635B]">–</span>
                  <input
                    type="number"
                    min={0}
                    value={maxPriceInput}
                    onChange={(e) => setMaxPriceInput(e.target.value)}
                    placeholder={t.maxPriceLabel}
                    aria-label={t.maxPriceLabel}
                    className="w-28 h-9 px-2.5 rounded-lg border border-[#E2E7E4] bg-white text-xs text-[#111C17] font-mono-tabular focus:outline-none focus:border-[#0B3B2C]"
                  />
                </div>
              )}

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as CatalogSortBy)}
                aria-label={t.sortByLabel}
                className="h-9 px-3 rounded-lg border border-[#E2E7E4] bg-white text-xs sm:text-sm text-[#111C17] focus:outline-none focus:border-[#0B3B2C]"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {getLocalizedText(language, opt.nameAr, opt.nameEn, opt.nameFr)}
                  </option>
                ))}
              </select>

              {isFiltering && (
                <button
                  type="button"
                  onClick={resetCatalogFilters}
                  className="h-9 px-3 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] bg-[#FAFBF9] text-xs font-semibold text-[#0B3B2C] cursor-pointer"
                >
                  {t.clearFilters}
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <div
        ref={resultsSectionRef}
        id="catalog-results"
        className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-10 space-y-14"
      >
        {/* Loading Skeleton State */}
        {isLoadingData ? (
          <section aria-busy="true" className="space-y-8">
            <div className="flex items-center justify-between">
              <div className="space-y-2">
                <div className="h-6 w-52 rounded-lg bg-[#E2E7E4] animate-pulse" />
                <div className="h-4 w-72 rounded bg-[#E2E7E4]/70 animate-pulse" />
              </div>
              <span className="text-xs font-medium text-[#52635B]">
                {getLocalizedText(
                  language,
                  'جاري تحميل المنتجات والخدمات من Supabase...',
                  'Loading products & services from Supabase...',
                  'Chargement des produits et services depuis Supabase...'
                )}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="bg-white border border-[#E2E7E4] rounded-xl overflow-hidden animate-pulse"
                >
                  <div className="aspect-[4/3] bg-[#E2E7E4]/60" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 w-28 bg-[#E2E7E4]/80 rounded" />
                    <div className="h-4 w-3/4 bg-[#E2E7E4] rounded" />
                    <div className="h-3 w-1/2 bg-[#E2E7E4]/70 rounded" />
                    <div className="pt-3 border-t border-[#E2E7E4]/60 flex justify-between items-center">
                      <div className="h-5 w-20 bg-[#E2E7E4] rounded" />
                      <div className="h-8 w-24 bg-[#E2E7E4] rounded-lg" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ) : !supabaseStatus.connected ? (
          <section className="bg-white border border-[#E2E7E4] rounded-2xl p-8 sm:p-10 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#FBF6E9] text-[#8E6B16] inline-flex items-center justify-center shrink-0">
                <Database className="w-5 h-5" />
              </div>
              <div className="space-y-2 flex-1">
                <h2 className="text-xl font-bold text-[#111C17]">
                  {getLocalizedText(
                    language,
                    'بانتظار ربط قاعدة بيانات Supabase',
                    'Supabase Database Connection Required',
                    'Connexion à la base Supabase requise'
                  )}
                </h2>
                <p className="text-sm text-[#52635B] leading-relaxed">
                  {supabaseStatus.error}
                </p>
                <div className="pt-2 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => navigateTo('settings')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] text-white text-xs sm:text-sm font-semibold cursor-pointer"
                  >
                    <Settings className="w-4 h-4" />
                    <span>
                      {getLocalizedText(
                        language,
                        'فحص حالة الاتصال والإعدادات',
                        'Inspect Connection Status',
                        'Vérifier la connexion'
                      )}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </section>
        ) : activeListings.length === 0 && activeStores.length === 0 ? (
          <section className="bg-white border border-[#E2E7E4] rounded-2xl p-10 text-center space-y-4">
            <h2 className="text-xl font-bold text-[#111C17]">
              {getLocalizedText(
                language,
                'تم الاتصال بقاعدة البيانات — لا توجد منتجات أو خدمات منشورة بعد',
                'Connected to Supabase — No Listings Published Yet',
                'Connecté à Supabase — Aucun produit ni service publié'
              )}
            </h2>
            <p className="text-sm text-[#52635B] max-w-xl mx-auto">
              {getLocalizedText(
                language,
                'سجّل حساب تاجر من بوابة الحساب وأضف أول منتج أو خدمة لتظهر هنا مباشرة.',
                'Register a merchant account and publish your first product or service from the Merchant Dashboard.',
                'Créez un compte commerçant et publiez votre premier produit ou service.'
              )}
            </p>
            <button
              type="button"
              onClick={() => navigateTo('account')}
              className="px-5 py-2.5 rounded-lg bg-[#0B3B2C] text-white text-sm font-semibold cursor-pointer"
            >
              {t.registerMerchantTab}
            </button>
          </section>
        ) : (
          <>
            {isFiltering ? (
              <section className="space-y-8">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="text-2xl font-bold text-[#111C17]">
                      {t.searchResultsTitle}
                    </h2>
                    <p className="text-sm text-[#52635B] mt-1 tabular-nums">
                      {filteredListings.length} {t.productsCount}
                      {communeFilter !== 'all' ? ` · ${getCommuneLabel(communeFilter, language)}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={resetCatalogFilters}
                    className="px-4 py-2 rounded-lg border border-[#E2E7E4] bg-white text-xs sm:text-sm font-medium text-[#0B3B2C] hover:bg-[#EBF3EF] transition-colors cursor-pointer"
                  >
                    {t.clearFilters}
                  </button>
                </div>

                {filteredListings.length === 0 ? (
                  <div className="bg-white border border-[#E2E7E4] rounded-2xl p-10 text-center space-y-4">
                    <div className="w-12 h-12 mx-auto rounded-xl bg-[#FAFBF9] border border-[#E2E7E4] text-[#52635B] inline-flex items-center justify-center">
                      <Search className="w-5 h-5" />
                    </div>
                    <p className="text-base font-semibold text-[#111C17]">{t.noResults}</p>
                    <p className="text-xs sm:text-sm text-[#52635B] max-w-md mx-auto">
                      {getLocalizedText(
                        language,
                        'جرّب تغيير البلدية أو توسيع نطاق السعر أو البحث بكلمات أخرى.',
                        'Try changing the commune, widening the price filter, or clearing search terms.',
                        'Essayez une autre commune, une plage de prix plus large ou réinitialisez les filtres.'
                      )}
                    </p>
                    <button
                      type="button"
                      onClick={resetCatalogFilters}
                      className="px-5 py-2.5 rounded-lg bg-[#0B3B2C] text-white text-sm font-semibold hover:bg-[#082D21] cursor-pointer"
                    >
                      {t.clearFilters}
                    </button>
                  </div>
                ) : (
                  <div className="space-y-10">
                    {(typeFilter === 'all' || typeFilter === 'product') &&
                      filteredProducts.length > 0 && (
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 border-b border-[#E2E7E4] pb-2.5">
                            <Package className="w-5 h-5 text-[#0B3B2C]" />
                            <h3 className="text-lg font-bold text-[#111C17]">
                              {t.productsOnly} ({filteredProducts.length})
                            </h3>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                            {filteredProducts.map((listing) => (
                              <ProductCard key={listing.id} listing={listing} />
                            ))}
                          </div>
                        </div>
                      )}

                    {(typeFilter === 'all' || typeFilter === 'service') &&
                      filteredServices.length > 0 && (
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 border-b border-[#C59B38]/40 pb-2.5">
                            <Wrench className="w-5 h-5 text-[#8E6B16]" />
                            <h3 className="text-lg font-bold text-[#111C17]">
                              {t.servicesSectionTitle} ({filteredServices.length})
                            </h3>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                            {filteredServices.map((listing) => (
                              <ProductCard key={listing.id} listing={listing} />
                            ))}
                          </div>
                        </div>
                      )}
                  </div>
                )}
              </section>
            ) : (
              <>
                {/* Featured Products Section (Strictly Products) */}
                <section className="space-y-6">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B3B2C]">
                        <Package className="w-4 h-4 text-[#C59B38]" />
                        <span>{t.productCategoriesLabel}</span>
                      </div>
                      <h2 className="text-xl sm:text-2xl font-bold text-[#111C17] mt-1">
                        {t.featuredTitle}
                      </h2>
                      <p className="text-sm text-[#52635B] mt-1">{t.featuredSubtitle}</p>
                    </div>
                    {allProducts.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setTypeFilter('product')}
                        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-[#0B3B2C] hover:underline cursor-pointer"
                      >
                        <span>
                          {t.browseAllProducts} ({allProducts.length})
                        </span>
                        <DirectionalArrow className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {featuredProducts.length === 0 ? (
                    <div className="bg-white border border-[#E2E7E4] rounded-xl p-8 text-center text-sm text-[#52635B]">
                      {t.noProductsYet}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                      {featuredProducts.map((listing) => (
                        <ProductCard key={listing.id} listing={listing} />
                      ))}
                    </div>
                  )}
                </section>

                {/* Dedicated Independent Local Services Section (Strictly Services) */}
                <section className="bg-[#FBF6E9]/70 border border-[#C59B38]/35 rounded-2xl p-6 sm:p-8 space-y-6">
                  <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
                    <div>
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8E6B16]">
                        <Wrench className="w-4 h-4 text-[#0B3B2C]" />
                        <span>{t.serviceCategoriesLabel}</span>
                      </div>
                      <h2 className="text-xl sm:text-2xl font-bold text-[#111C17] mt-1">
                        {t.servicesSectionTitle}
                      </h2>
                      <p className="text-sm text-[#52635B] mt-1">{t.servicesSectionSubtitle}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setServiceSectionCategory('all')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          serviceSectionCategory === 'all'
                            ? 'bg-[#0B3B2C] text-white'
                            : 'bg-white border border-[#E2E7E4] text-[#111C17] hover:border-[#0B3B2C]'
                        }`}
                      >
                        {t.allTypes} ({allServices.length})
                      </button>
                      {serviceCategories.map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setServiceSectionCategory(cat.id)}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                            serviceSectionCategory === cat.id
                              ? 'bg-[#0B3B2C] text-white'
                              : 'bg-white border border-[#E2E7E4] text-[#111C17] hover:border-[#0B3B2C]'
                          }`}
                        >
                          {getCategoryLabel(cat, language)}
                        </button>
                      ))}
                    </div>
                  </div>

                  {localServicesShowcase.length === 0 ? (
                    <div className="bg-white border border-[#E2E7E4] rounded-xl p-8 text-center text-sm text-[#52635B]">
                      {t.noServicesYet}
                    </div>
                  ) : (
                    <>
                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                        {localServicesShowcase.map((service) => (
                          <ProductCard key={service.id} listing={service} />
                        ))}
                      </div>
                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            setTypeFilter('service');
                            resultsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] text-white text-xs sm:text-sm font-semibold cursor-pointer"
                        >
                          <span>
                            {t.browseAllServices} ({allServices.length})
                          </span>
                          <DirectionalArrow className="w-4 h-4" />
                        </button>
                      </div>
                    </>
                  )}
                </section>

                {/* Special Offers */}
                {specialOffers.length > 0 && (
                  <section className="bg-[#FAFBF9] border border-[#E2E7E4] rounded-2xl p-6 sm:p-8">
                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 mb-6">
                      <div>
                        <p className="text-xs font-semibold text-[#8E6B16]">
                          {getLocalizedText(
                            language,
                            'تخفيضات الشلف المباشرة',
                            'Direct Chlef Merchant Savings',
                            'Promotions directes à Chlef'
                          )}
                        </p>
                        <h2 className="text-xl sm:text-2xl font-bold text-[#111C17] mt-1">
                          {t.offersTitle}
                        </h2>
                        <p className="text-sm text-[#52635B] mt-1">{t.offersSubtitle}</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      {specialOffers.map((offer) => {
                        const saveAmount =
                          offer.originalPriceDzd && offer.originalPriceDzd > offer.priceDzd
                            ? offer.originalPriceDzd - offer.priceDzd
                            : 0;
                        return (
                          <div key={offer.id} className="space-y-2">
                            {saveAmount > 0 && (
                              <div className="text-xs font-semibold text-[#8E6B16] tabular-nums">
                                {t.savings} {formatDzd(saveAmount, language)}
                              </div>
                            )}
                            <ProductCard listing={offer} />
                          </div>
                        );
                      })}
                    </div>
                  </section>
                )}
              </>
            )}

            {/* Near You / قريب منك — Interactive Map & Distance/Commune/Category Discovery */}
            {activeStores.length > 0 && (
              <section className="bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-8 space-y-6">
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8E6B16]">
                      <MapPin className="w-4 h-4 text-[#0B3B2C]" />
                      <span>
                        {getLocalizedText(
                          language,
                          'اكتشاف المتاجر والخدمات في ولاية الشلف',
                          'Local Chlef Stores & Services Discovery',
                          'Découverte des boutiques et services à Chlef'
                        )}
                      </span>
                    </div>
                    <h2 className="text-xl sm:text-2xl font-bold text-[#111C17]">
                      {getLocalizedText(language, 'قريب منك', 'Near You', 'Près de chez vous')}
                    </h2>
                    <p className="text-xs sm:text-sm text-[#52635B]">
                      {getLocalizedText(
                        language,
                        'حدّد موقعك لحساب المسافة بالكيلومتر وتصفية المتاجر حسب المسافة والبلدية والتصنيف.',
                        'Pin your location to calculate distance in km and filter stores by distance, commune, and category.',
                        'Indiquez votre position pour calculer la distance en km et filtrer par rayon, commune et catégorie.'
                      )}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={locatingNearby}
                      onClick={() => void handleUseCurrentLocation()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                    >
                      <Crosshair className={`w-4 h-4 ${locatingNearby ? 'animate-spin' : ''}`} />
                      <span>
                        {locatingNearby
                          ? getLocalizedText(language, 'جاري التحديد...', 'Locating...', 'Localisation...')
                          : getLocalizedText(
                              language,
                              'تحديد موقعي الحالي',
                              'Use My Location',
                              'Utiliser ma position'
                            )}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowManualPinPicker((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] bg-[#FAFBF9] text-xs sm:text-sm font-semibold text-[#111C17] cursor-pointer"
                    >
                      <MapPin className="w-4 h-4 text-[#0B3B2C]" />
                      <span>
                        {showManualPinPicker
                          ? getLocalizedText(language, 'إخفاء محدد الخريطة', 'Hide Pin Picker', 'Masquer la carte')
                          : getLocalizedText(
                              language,
                              'اختيار الموقع على الخريطة',
                              'Pick on Map',
                              'Choisir sur la carte'
                            )}
                      </span>
                    </button>

                    <select
                      value={searchRadiusKm}
                      onChange={(e) => setSearchRadiusKm(Number(e.target.value))}
                      aria-label={getLocalizedText(language, 'تصفية حسب المسافة', 'Filter by distance', 'Filtrer par distance')}
                      className="h-9 px-3 rounded-lg border border-[#E2E7E4] bg-white text-xs sm:text-sm text-[#111C17] focus:outline-none focus:border-[#0B3B2C]"
                    >
                      {[5, 10, 20, 50, 0].map((km) => (
                        <option key={km} value={km}>
                          {km === 0
                            ? getLocalizedText(language, 'كل المسافات', 'Any distance', 'Toutes distances')
                            : getLocalizedText(
                                language,
                                `نطاق ${km} كم`,
                                `Within ${km} km`,
                                `Rayon ${km} km`
                              )}
                        </option>
                      ))}
                    </select>

                    <select
                      value={communeFilter}
                      onChange={(e) => setCommuneFilter(e.target.value)}
                      aria-label={t.commune}
                      className="h-9 px-3 rounded-lg border border-[#E2E7E4] bg-white text-xs sm:text-sm text-[#111C17] focus:outline-none focus:border-[#0B3B2C]"
                    >
                      <option value="all">{t.allCommunes}</option>
                      {CHLEF_COMMUNES.map((c) => (
                        <option key={c.id} value={c.nameAr}>
                          {getLocalizedText(language, c.nameAr, c.nameEn, c.nameFr)}
                        </option>
                      ))}
                    </select>

                    <select
                      value={activeCategory}
                      onChange={(e) => setActiveCategory(e.target.value)}
                      aria-label={getLocalizedText(language, 'التصنيف', 'Category', 'Catégorie')}
                      className="h-9 px-3 rounded-lg border border-[#E2E7E4] bg-white text-xs sm:text-sm text-[#111C17] focus:outline-none focus:border-[#0B3B2C]"
                    >
                      {categories.map((cat) => (
                        <option key={cat.id} value={cat.id}>
                          {getCategoryLabel(cat, language)}
                        </option>
                      ))}
                    </select>

                    {isValidCoordinates(customerReferenceCoords) && (
                      <button
                        type="button"
                        onClick={() => {
                          setCustomerReferenceCoords(null);
                          setNearbyGpsError(null);
                        }}
                        className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-red-200 hover:bg-red-50 text-xs font-semibold text-red-700 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>{getLocalizedText(language, 'مسح الموقع', 'Clear', 'Effacer')}</span>
                      </button>
                    )}
                  </div>
                </div>

                {nearbyGpsError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-[#FBF6E9] border border-[#C59B38]/45 text-xs text-[#8E6B16] flex items-start gap-2"
                  >
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{nearbyGpsError}</span>
                  </div>
                )}

                {showManualPinPicker && (
                  <div className="p-4 rounded-xl bg-[#FAFBF9] border border-[#E2E7E4]">
                    <LeafletLocationPicker
                      language={language}
                      value={customerReferenceCoords}
                      onChange={(coords) => {
                        setNearbyGpsError(null);
                        setCustomerReferenceCoords(coords);
                      }}
                      onClear={() => setCustomerReferenceCoords(null)}
                      fallbackCenter={
                        communeFilter !== 'all'
                          ? getCommuneFallbackCoords(communeFilter)
                          : CHLEF_DEFAULT_CENTER
                      }
                      pinKind="customer"
                      pinLabel={getLocalizedText(
                        language,
                        'نقطة البحث الحالية',
                        'Search Pin',
                        'Point de recherche'
                      )}
                      heightClass="h-56 sm:h-64"
                      title={getLocalizedText(
                        language,
                        'اسحب أو انقر لتحديد نقطة البحث في الشلف',
                        'Click or drag pin to set search location',
                        'Cliquez ou glissez pour définir votre position à Chlef'
                      )}
                    />
                  </div>
                )}

                <NearbyStoresMap
                  language={language}
                  customerCoords={customerReferenceCoords}
                  radiusKm={searchRadiusKm}
                  nearbyStores={nearbyStores}
                  listingCountsByStore={listingCountsByStore}
                  onVisitStore={(storeId) => navigateTo('storefront', { storeId })}
                />

                {nearbyStores.length === 0 ? (
                  <div className="p-6 rounded-xl bg-[#FAFBF9] border border-[#E2E7E4] text-center text-xs sm:text-sm text-[#52635B]">
                    {isValidCoordinates(customerReferenceCoords)
                      ? getLocalizedText(
                          language,
                          'لا توجد متاجر بإحداثيات GPS ضمن هذا النطاق حالياً. جرّب توسيع نطاق البحث إلى 50 كم أو كل المسافات.',
                          'No geo-tagged stores found within this radius. Try expanding the distance filter.',
                          'Aucune boutique géolocalisée dans ce rayon. Essayez d’élargir la distance.'
                        )
                      : getLocalizedText(
                          language,
                          'لم يقم التجار بتحديد إحداثيات GPS لمتاجرهم بعد، أو أن المتاجر لا تطابق الفلتر الحالي.',
                          'No stores with saved GPS coordinates match your current filters yet.',
                          'Aucune boutique géolocalisée ne correspond aux filtres actuels.'
                        )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                    {nearbyStores.slice(0, 8).map(({ store, distanceKm }) => {
                      const count = listingCountsByStore.get(store.id) ?? 0;
                      const hasCoords =
                        typeof store.latitude === 'number' && typeof store.longitude === 'number';
                      const storeName =
                        language === 'ar' ? store.nameAr : store.nameEn || store.nameAr;
                      return (
                        <article
                          key={store.id}
                          className="bg-[#FAFBF9] border border-[#E2E7E4] rounded-xl p-4 flex flex-col gap-2 hover:border-[#0B3B2C]/40 transition-colors"
                        >
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="inline-flex items-center gap-1 text-[#52635B] truncate">
                              <MapPin className="w-3.5 h-3.5 text-[#0B3B2C] shrink-0" />
                              {getCommuneLabel(store.commune, language)}
                            </span>
                            {isValidCoordinates(customerReferenceCoords) && (
                              <span className="font-bold text-[#0B3B2C] tabular-nums shrink-0">
                                {formatDistanceKm(distanceKm, language)}
                              </span>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => navigateTo('storefront', { storeId: store.id })}
                            className="text-start text-sm font-bold text-[#111C17] hover:text-[#0B3B2C] truncate cursor-pointer"
                          >
                            {storeName}
                          </button>

                          <div className="text-xs text-[#52635B] flex items-center justify-between">
                            <span className="tabular-nums">
                              {count} {t.productsCount}
                            </span>
                            <span className="inline-flex items-center gap-1 font-medium text-[#111C17] tabular-nums">
                              <Star
                                className={`w-3 h-3 ${
                                  store.reviewCount > 0
                                    ? 'fill-[#C59B38] text-[#C59B38]'
                                    : 'text-[#C59B38]'
                                }`}
                              />
                              {store.reviewCount > 0
                                ? `${store.rating.toFixed(1)} (${store.reviewCount})`
                                : '0.0 (0)'}
                            </span>
                          </div>

                          <div className="mt-auto pt-2.5 border-t border-[#E2E7E4] flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => navigateTo('storefront', { storeId: store.id })}
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B3B2C] hover:underline cursor-pointer"
                            >
                              <StoreIcon className="w-3.5 h-3.5" />
                              <span>{t.visitStore}</span>
                            </button>

                            {hasCoords && (
                              <a
                                href={buildGoogleMapsDirectionsUrl(
                                  { lat: store.latitude!, lng: store.longitude! },
                                  customerReferenceCoords
                                )}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-xs font-semibold text-[#52635B] hover:text-[#0B3B2C]"
                              >
                                <ExternalLink className="w-3 h-3" />
                                <span>
                                  {getLocalizedText(language, 'الاتجاهات', 'Route', 'Itinéraire')}
                                </span>
                              </a>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {/* Popular Chlef Stores */}
            {!isFiltering && popularStores.length > 0 && (
              <section>
                <div className="flex items-end justify-between gap-4 mb-6">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-[#111C17]">
                      {t.popularStoresTitle}
                    </h2>
                    <p className="text-sm text-[#52635B] mt-1">{t.popularStoresSubtitle}</p>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {popularStores.map((store) => {
                    const count = activeListings.filter((l) => l.storeId === store.id).length;
                    const storeName =
                      language === 'ar' ? store.nameAr : store.nameEn || store.nameAr;
                    const storeDesc =
                      language === 'ar'
                        ? store.descriptionAr
                        : store.descriptionEn || store.descriptionAr;
                    return (
                      <article
                        key={store.id}
                        className="bg-white border border-[#E2E7E4] rounded-xl overflow-hidden flex flex-col hover:border-[#0B3B2C]/40 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => navigateTo('storefront', { storeId: store.id })}
                          className="aspect-[4/3] bg-[#F3F5F2] overflow-hidden cursor-pointer"
                        >
                          <ProductVisual imageUrl={store.coverImage} alt={storeName} />
                        </button>
                        <div className="p-4 flex flex-col flex-1 gap-2.5">
                          <div className="flex items-center justify-between gap-2 text-xs text-[#52635B]">
                            <span className="inline-flex items-center gap-1 truncate">
                              <MapPin className="w-3.5 h-3.5 text-[#0B3B2C] shrink-0" />
                              {getCommuneLabel(store.commune, language)}
                            </span>
                            <span className="inline-flex items-center gap-1 text-[#111C17] font-medium tabular-nums">
                              <Star
                                className={`w-3.5 h-3.5 ${
                                  store.reviewCount > 0
                                    ? 'fill-[#C59B38] text-[#C59B38]'
                                    : 'text-[#C59B38]'
                                }`}
                              />
                              {store.reviewCount > 0
                                ? `${store.rating.toFixed(1)} (${store.reviewCount})`
                                : '0.0 (0)'}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={() => navigateTo('storefront', { storeId: store.id })}
                            className="text-start cursor-pointer"
                          >
                            <h3 className="text-base font-bold text-[#111C17] hover:text-[#0B3B2C]">
                              {storeName}
                            </h3>
                          </button>

                          <p className="text-xs text-[#52635B] line-clamp-2 leading-relaxed">
                            {storeDesc}
                          </p>

                          <div className="mt-auto pt-3 border-t border-[#E2E7E4]/70 flex items-center justify-between gap-2">
                            <span className="text-xs text-[#52635B] tabular-nums">
                              {count} {t.productsCount}
                            </span>
                            <button
                              type="button"
                              onClick={() => navigateTo('storefront', { storeId: store.id })}
                              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B3B2C] hover:text-[#AD862A] cursor-pointer"
                            >
                              <StoreIcon className="w-3.5 h-3.5" />
                              <span>{t.visitStore}</span>
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Recently Added Products */}
            {!isFiltering && recentlyAddedProducts.length > 0 && (
              <section>
                <div className="flex items-end justify-between gap-4 mb-6">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-[#111C17]">
                      {t.recentTitle}
                    </h2>
                    <p className="text-sm text-[#52635B] mt-1">{t.recentSubtitle}</p>
                  </div>
                  <div className="hidden sm:flex items-center gap-1.5 text-xs text-[#0B3B2C] font-medium">
                    <ShieldCheck className="w-4 h-4 text-[#C59B38]" />
                    <span>
                      {getLocalizedText(
                        language,
                        'تجار محليون معتمدون',
                        'Verified Local Merchants',
                        'Commerçants locaux vérifiés'
                      )}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                  {recentlyAddedProducts.map((listing) => (
                    <ProductCard key={listing.id} listing={listing} />
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
};
