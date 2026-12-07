import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Coins,
  Crosshair,
  Database,
  ExternalLink,
  LayoutGrid,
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
  WILAYAS,
  getWilayaLabel,
} from '../i18n/translations';
import type { CatalogSortBy, PriceRangeFilter } from '../types/marketplace';
import { fetchPublicBestSellerIds } from '../services/supabaseMarketplace';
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
import { isListingOfferActive } from '../utils/offers';
import { useOfferClock } from '../hooks/useOfferClock';

const HeroCartIllustration: React.FC = () => (
  <svg
    viewBox="0 0 440 340"
    className="absolute inset-0 m-auto h-[82%] w-[92%] max-w-[390px] drop-shadow-2xl"
    aria-hidden="true"
  >
    <circle cx="226" cy="170" r="145" fill="#FFFFFF" fillOpacity="0.08" />
    <path
      d="M64 54h38l31 166h180l35-112H119"
      fill="none"
      stroke="#F5F7F5"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="14"
    />
    <path
      d="M133 124h196l-22 75H147z"
      fill="#FBF6E9"
      stroke="#D4AF37"
      strokeLinejoin="round"
      strokeWidth="5"
    />
    <path d="M180 126l8 69M230 126v69M279 126l-8 69" stroke="#D9C98E" strokeWidth="4" />
    <path d="M178 123c-5-17 1-28 15-35 7 15 3 27-9 36" fill="#6BA27A" />
    <circle cx="183" cy="136" r="17" fill="#D95C4B" />
    <circle cx="221" cy="143" r="18" fill="#E8B94F" />
    <path d="M220 125c-5-11 0-19 10-24 5 10 2 17-6 23" fill="#6BA27A" />
    <circle cx="264" cy="136" r="17" fill="#82A76B" />
    <path d="M259 120c-2-12 5-18 16-21 2 11-2 17-12 21" fill="#BCD18F" />
    <circle cx="169" cy="257" r="20" fill="#D4AF37" stroke="#FBF6E9" strokeWidth="7" />
    <circle cx="300" cy="257" r="20" fill="#D4AF37" stroke="#FBF6E9" strokeWidth="7" />
    <path d="M153 221h191" stroke="#F5F7F5" strokeLinecap="round" strokeWidth="10" />
  </svg>
);

export const HomePage: React.FC = () => {
  const {
    language,
    t,
    supabaseStatus,
    isLoadingData,
    catalogError,
    catalogWarnings,
    recheckSupabaseConnection,
    searchQuery,
    setSearchQuery,
    activeCategory,
    setActiveCategory,
    typeFilter,
    setTypeFilter,
    wilayaFilter,
    setWilayaFilter,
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
    reviews,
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
  const [showSearchSuggestions, setShowSearchSuggestions] = useState(false);
  const autoLocateAttemptedRef = useRef(false);
  const [serviceSectionCategory, setServiceSectionCategory] = useState<string>('all');
  const [bestSellerIds, setBestSellerIds] = useState<string[]>([]);
  const [bestSellersStatus, setBestSellersStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const resultsSectionRef = useRef<HTMLDivElement | null>(null);

  const DirectionalArrow = language === 'ar' ? ArrowLeft : ArrowRight;
  const offerNow = useOfferClock(activeListings);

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

  const bestSellerProducts = useMemo(() => {
    const productsById = new Map(allProducts.map((product) => [product.id, product]));
    return bestSellerIds.flatMap((id) => {
      const product = productsById.get(id);
      return product ? [product] : [];
    });
  }, [allProducts, bestSellerIds]);

  const allServices = useMemo(
    () => activeListings.filter((l) => l.type === 'service'),
    [activeListings]
  );

  const popularProducts = useMemo(
    () =>
      [...allProducts]
        .filter((listing) => listing.isFeatured || listing.reviewCount > 0)
        .sort(
          (a, b) =>
            Number(b.isFeatured) - Number(a.isFeatured) ||
            b.reviewCount - a.reviewCount ||
            b.rating - a.rating ||
            new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        )
        .slice(0, 6),
    [allProducts]
  );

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
    () => activeListings.filter((listing) => isListingOfferActive(listing, offerNow)).slice(0, 3),
    [activeListings, offerNow]
  );

  const popularStores = useMemo(() => {
    return activeStores.filter((store) => store.isPopular).slice(0, 4);
  }, [activeStores]);

  const recentlyAddedProducts = useMemo(
    () =>
      [...allProducts]
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 3),
    [allProducts]
  );

  const searchSuggestions = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (query.length < 2) return [];
    const storesById = new Map(activeStores.map((store) => [store.id, store]));

    const listingSuggestions = activeListings
      .filter((listing) => {
        const store = storesById.get(listing.storeId);
        return [
          listing.titleAr,
          listing.titleEn,
          listing.descriptionAr,
          listing.descriptionEn,
          store?.nameAr ?? '',
          store?.nameEn ?? '',
        ]
          .join(' ')
          .toLowerCase()
          .includes(query);
      })
      .slice(0, 4)
      .map((listing) => {
        const store = storesById.get(listing.storeId);
        const category = categories.find((item) => item.id === listing.categoryId);
        return {
          id: `listing-${listing.id}`,
          title: language === 'ar' ? listing.titleAr : listing.titleEn || listing.titleAr,
          detail: store
            ? language === 'ar'
              ? store.nameAr
              : store.nameEn || store.nameAr
            : category
              ? getCategoryLabel(category, language)
              : getLocalizedText(
                  language,
                  listing.type === 'product' ? 'منتج' : 'خدمة',
                  listing.type === 'product' ? 'Product' : 'Service',
                  listing.type === 'product' ? 'Produit' : 'Service'
                ),
          query: language === 'ar' ? listing.titleAr : listing.titleEn || listing.titleAr,
        };
      });

    const storeSuggestions = activeStores
      .filter((store) =>
        [store.nameAr, store.nameEn].join(' ').toLowerCase().includes(query)
      )
      .slice(0, 3)
      .map((store) => ({
        id: `store-${store.id}`,
        title: language === 'ar' ? store.nameAr : store.nameEn || store.nameAr,
        detail: getCommuneLabel(store.commune, language),
        query: language === 'ar' ? store.nameAr : store.nameEn || store.nameAr,
      }));

    return [...listingSuggestions, ...storeSuggestions].slice(0, 6);
  }, [activeListings, activeStores, categories, language, searchQuery]);

  const fiveStarReviews = useMemo(
    () =>
      reviews
        .filter((review) => review.status === 'published' && review.rating === 5)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 3),
    [reviews]
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSearchSuggestions(false);
    resultsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleCategorySelect = (
    categoryId: string,
    scope: 'all' | 'product' | 'service'
  ) => {
    setActiveCategory(categoryId);
    setTypeFilter(scope);
    window.setTimeout(() => {
      resultsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 0);
  };

  const handleUseCurrentLocation = useCallback(async () => {
    autoLocateAttemptedRef.current = true;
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
  }, [language, setCustomerReferenceCoords]);

  useEffect(() => {
    if (
      activeStores.length === 0 ||
      isValidCoordinates(customerReferenceCoords) ||
      autoLocateAttemptedRef.current ||
      typeof navigator === 'undefined' ||
      !navigator.permissions
    ) {
      return;
    }

    let cancelled = false;
    void navigator.permissions
      .query({ name: 'geolocation' })
      .then((permission) => {
        if (cancelled) return;
        if (permission.state === 'granted') {
          autoLocateAttemptedRef.current = true;
          void handleUseCurrentLocation();
        } else if (permission.state === 'denied') {
          autoLocateAttemptedRef.current = true;
          setNearbyGpsError(
            getLocalizedText(
              language,
              'إذن الموقع مرفوض من المتصفح. فعّله من إعدادات الموقع أو اختر النقطة يدوياً على الخريطة.',
              'Location access is blocked by your browser. Enable it in site settings or choose a point manually on the map.',
              'L’accès à la position est bloqué par le navigateur. Autorisez-le dans les paramètres du site ou choisissez un point sur la carte.'
            )
          );
          setShowManualPinPicker(true);
        }
      })
      .catch(() => {
        if (cancelled) return;
        autoLocateAttemptedRef.current = true;
        setNearbyGpsError(
          getLocalizedText(
            language,
            'تعذر التحقق من إذن الموقع تلقائياً. اضغط «تحديد موقعي الحالي» أو اختر النقطة يدوياً.',
            'Could not check location permission automatically. Select “Use My Location” or choose a point manually.',
            'Impossible de vérifier automatiquement l’autorisation. Cliquez sur « Utiliser ma position » ou choisissez un point sur la carte.'
          )
        );
      });

    return () => {
      cancelled = true;
    };
  }, [
    activeStores.length,
    customerReferenceCoords,
    handleUseCurrentLocation,
    language,
  ]);

  useEffect(() => {
    if (!supabaseStatus.checked) return;
    if (!supabaseStatus.connected) {
      setBestSellersStatus('error');
      return;
    }

    let cancelled = false;
    setBestSellersStatus('loading');
    void fetchPublicBestSellerIds(30, 6)
      .then((ids) => {
        if (cancelled) return;
        setBestSellerIds(ids);
        setBestSellersStatus('ready');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.error('Failed to load homepage best sellers.', error);
        setBestSellerIds([]);
        setBestSellersStatus('error');
      });

    return () => {
      cancelled = true;
    };
  }, [supabaseStatus.checked, supabaseStatus.connected]);

  return (
    <main className="pb-16">
      <section id="home-hero" className="px-3 pt-3 sm:px-6 sm:pt-5">
        <div className="mx-auto max-w-7xl overflow-hidden rounded-[1.75rem] border border-[#082D21] bg-[#0B3B2C] px-4 py-6 text-white shadow-xl shadow-[#0B3B2C]/10 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
            <div className="lg:col-span-7 flex flex-col justify-center gap-5">
              <p className="text-xs sm:text-sm font-medium text-[#D4AF37]">
                {t.originTag}
              </p>

              <div className="space-y-2.5">
                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold leading-tight text-balance text-white">
                  {t.heroTitle}
                </h1>
                <p className="text-base sm:text-lg font-semibold text-[#D4AF37]">
                  {t.slogan}
                </p>
                <p className="text-sm sm:text-base text-white/85 max-w-2xl leading-relaxed">
                  {t.heroSubtitle}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  resetCatalogFilters();
                  resultsSectionRef.current?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="inline-flex min-h-11 w-fit items-center gap-2 rounded-xl bg-[#C59B38] px-5 py-2.5 text-sm font-bold text-[#111C17] transition-colors hover:bg-[#AD862A] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {t.shopNow}
                <DirectionalArrow className="h-4 w-4" />
              </button>

              <form
                onSubmit={handleSearchSubmit}
                className="mt-1 flex flex-col sm:flex-row gap-2.5 bg-white p-2 rounded-2xl border border-white/20 shadow-xl shadow-black/10"
              >
                <div className="relative flex-1 min-w-0">
                  <div className="flex items-center gap-2.5 px-2.5">
                    <Search className="w-5 h-5 text-[#52635B] shrink-0" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => {
                        setSearchQuery(e.target.value);
                        setShowSearchSuggestions(true);
                      }}
                      onFocus={() => setShowSearchSuggestions(true)}
                      onBlur={() => window.setTimeout(() => setShowSearchSuggestions(false), 120)}
                      onKeyDown={(e) => {
                        if (e.key === 'Escape') setShowSearchSuggestions(false);
                      }}
                      placeholder={t.searchPlaceholder}
                      aria-label={t.searchPlaceholder}
                      aria-autocomplete="list"
                      aria-expanded={showSearchSuggestions && searchSuggestions.length > 0}
                      aria-controls="home-search-suggestions"
                      className="w-full py-2.5 text-sm sm:text-base text-[#111C17] placeholder:text-[#52635B] bg-transparent focus:outline-none"
                    />
                    {searchQuery.trim().length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setShowSearchSuggestions(false);
                        }}
                        aria-label={getLocalizedText(language, 'مسح البحث', 'Clear search', 'Effacer la recherche')}
                        className="p-1 text-[#52635B] hover:text-[#111C17] cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  {showSearchSuggestions && searchSuggestions.length > 0 && (
                    <div
                      id="home-search-suggestions"
                      role="listbox"
                      aria-label={getLocalizedText(
                        language,
                        'اقتراحات البحث',
                        'Search suggestions',
                        'Suggestions de recherche'
                      )}
                      className="absolute z-30 top-full inset-x-0 mt-2 p-1.5 rounded-xl border border-[#E2E7E4] bg-white shadow-xl text-[#111C17]"
                    >
                      {searchSuggestions.map((suggestion) => (
                        <button
                          key={suggestion.id}
                          type="button"
                          role="option"
                          aria-selected="false"
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => {
                            setSearchQuery(suggestion.query);
                            setShowSearchSuggestions(false);
                            resultsSectionRef.current?.scrollIntoView({
                              behavior: 'smooth',
                              block: 'start',
                            });
                          }}
                          className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg text-start hover:bg-[#EBF3EF] focus-visible:bg-[#EBF3EF] focus-visible:outline-none"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold">
                              {suggestion.title}
                            </span>
                            <span className="block truncate text-xs text-[#52635B]">
                              {suggestion.detail}
                            </span>
                          </span>
                          <Search className="w-4 h-4 shrink-0 text-[#0B3B2C]" />
                        </button>
                      ))}
                    </div>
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
              <div className="relative h-48 sm:h-56 lg:h-[320px] rounded-2xl overflow-hidden border border-white/15">
                <img
                  src={HERO_IMAGE}
                  alt=""
                  aria-hidden="true"
                  loading="eager"
                  decoding="async"
                  fetchPriority="high"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover opacity-45"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0B3B2C]/90 via-[#0B3B2C]/45 to-[#0B3B2C]/20" />
                <HeroCartIllustration />
                <div className="absolute bottom-4 start-4 end-4 z-10 flex items-center justify-between gap-3 text-white">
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
                    {getLocalizedText(language, 'متجر نشط', 'Active stores', 'Boutiques actives')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section
        aria-label={getLocalizedText(language, 'مزايا حانوتي', 'HANOUTI benefits', 'Les avantages HANOUTI')}
        className="mx-auto grid max-w-7xl grid-cols-2 gap-3 px-4 py-5 sm:px-6 lg:grid-cols-4 lg:px-8"
      >
        {[
          { icon: StoreIcon, label: t.benefitLocal },
          { icon: Package, label: t.benefitCatalog },
          { icon: Coins, label: t.benefitDzd },
          { icon: Star, label: t.benefitFeedback },
        ].map(({ icon: Icon, label }) => (
          <div
            key={label}
            className="flex items-center gap-3 rounded-2xl border border-[#E2E7E4] bg-white px-3 py-3.5 shadow-sm sm:px-4"
          >
            <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EBF3EF] text-[#0B3B2C]">
              <Icon className="h-5 w-5" />
            </span>
            <span className="text-xs font-semibold leading-snug text-[#111C17] sm:text-sm">{label}</span>
          </div>
        ))}
      </section>

      <section id="home-categories" className="scroll-mt-24 border-y border-[#E2E7E4] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#FBF6E9] text-[#8E6B16]">
              <LayoutGrid className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-lg sm:text-xl font-bold text-[#111C17]">
                {getLocalizedText(language, 'تسوق حسب التصنيف', 'Shop by category', 'Acheter par catégorie')}
              </h2>
              <p className="text-xs text-[#52635B]">
                {getLocalizedText(
                  language,
                  'منتجات وخدمات من المتاجر المحلية',
                  'Discover products and services from local stores',
                  'Découvrez les produits et services des commerces locaux'
                )}
              </p>
            </div>
          </div>

          {isLoadingData ? (
            <div role="status" aria-label={getLocalizedText(language, 'تحميل التصنيفات', 'Loading categories', 'Chargement des catégories')} className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <span className="h-24 rounded-2xl bg-[#E2E7E4] animate-pulse" />
              <span className="h-24 rounded-2xl bg-[#E2E7E4]/70 animate-pulse" />
              <span className="hidden h-24 rounded-2xl bg-[#E2E7E4]/70 animate-pulse sm:block" />
            </div>
          ) : catalogWarnings.some((warning) => warning.source === 'categories') ? (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
              {getLocalizedText(
                language,
                'تعذر تحميل التصنيفات. أعد المحاولة من قسم الكتالوج.',
                'Categories could not be loaded. Retry from the catalog notice.',
                'Impossible de charger les catégories. Réessayez depuis l’avis du catalogue.'
              )}
            </p>
          ) : categories.length === 0 ? (
            <p className="rounded-lg bg-[#FAFBF9] px-4 py-3 text-xs text-[#52635B]">
              {getLocalizedText(
                language,
                'لا توجد تصنيفات منشورة حالياً.',
                'No categories are available right now.',
                'Aucune catégorie n’est disponible pour le moment.'
              )}
            </p>
          ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            <button
              type="button"
              onClick={() => handleCategorySelect('all', 'all')}
              aria-pressed={activeCategory === 'all'}
              className={`flex min-h-24 flex-col items-start justify-between gap-3 rounded-2xl border p-4 text-start transition-all hover:-translate-y-0.5 cursor-pointer ${
                activeCategory === 'all'
                  ? 'border-[#0B3B2C] bg-[#EBF3EF] text-[#0B3B2C] shadow-sm'
                  : 'border-[#E2E7E4] bg-[#FAFBF9] text-[#52635B] hover:border-[#0B3B2C]/40 hover:text-[#111C17]'
              }`}
            >
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white text-[#0B3B2C]">
                <LayoutGrid className="h-4 w-4" />
              </span>
              <span className="text-sm font-bold">{getLocalizedText(language, 'كل التصنيفات', 'All categories', 'Toutes les catégories')}</span>
            </button>

            {[...productCategories, ...serviceCategories].map((cat) => {
              const active = activeCategory === cat.id;
              const isServiceCategory = cat.scope === 'service';
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => handleCategorySelect(cat.id, cat.scope)}
                  aria-pressed={active}
                  className={`flex min-h-24 flex-col items-start justify-between gap-3 rounded-2xl border p-4 text-start transition-all hover:-translate-y-0.5 cursor-pointer ${
                    isServiceCategory
                      ? active
                        ? 'border-[#C59B38] bg-[#FBF6E9] text-[#8E6B16] shadow-sm'
                        : 'border-[#C59B38]/30 bg-[#FBF6E9]/50 text-[#8E6B16] hover:border-[#C59B38]'
                      : active
                        ? 'border-[#0B3B2C] bg-[#EBF3EF] text-[#0B3B2C] shadow-sm'
                        : 'border-[#E2E7E4] bg-[#FAFBF9] text-[#52635B] hover:border-[#0B3B2C]/40 hover:text-[#111C17]'
                  }`}
                >
                  <span className={`inline-flex h-9 w-9 items-center justify-center rounded-xl bg-white ${
                    isServiceCategory ? 'text-[#8E6B16]' : 'text-[#0B3B2C]'
                  }`}>
                    {isServiceCategory ? <Wrench className="h-4 w-4" /> : <Package className="h-4 w-4" />}
                  </span>
                  <span className="text-start text-sm font-bold leading-snug">{getCategoryLabel(cat, language)}</span>
                </button>
              );
            })}
          </div>
          )}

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
                value={wilayaFilter}
                onChange={(e) => {
                  setWilayaFilter(e.target.value);
                  setCommuneFilter('all');
                }}
                aria-label={t.wilaya}
                className="h-9 px-3 rounded-lg border border-[#E2E7E4] bg-white text-xs sm:text-sm text-[#111C17] focus:outline-none focus:border-[#0B3B2C]"
              >
                <option value="all">{t.allWilayas}</option>
                {WILAYAS.map((wilaya) => (
                  <option key={wilaya.id} value={wilaya.nameAr}>
                    {getWilayaLabel(wilaya.nameAr, language)}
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
                {(wilayaFilter === 'all' || wilayaFilter === '02 - الشلف') && CHLEF_COMMUNES.map((c) => (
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

      <section id="hanouti-tools" className="mx-auto max-w-7xl px-4 pt-3 sm:px-6 lg:px-8">
        <div className="grid gap-4 lg:grid-cols-2">
          <article className="flex flex-col gap-5 overflow-hidden rounded-3xl border border-[#C59B38]/40 bg-[#FBF6E9] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div className="flex items-start gap-4">
              <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0B3B2C] text-[#D4AF37]">
                <Search className="h-6 w-6" />
              </span>
              <div>
                <h2 className="text-lg font-bold text-[#111C17] sm:text-xl">{t.findPromoTitle}</h2>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#52635B]">
                  {t.findPromoSubtitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('find')}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#0B3B2C] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#082D21] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B38]"
            >
              {t.findPromoCta}
              <DirectionalArrow className="h-4 w-4" />
            </button>
          </article>
          <article className="flex flex-col gap-5 overflow-hidden rounded-3xl border border-[#C59B38]/45 bg-gradient-to-br from-white to-[#FBF6E9] p-5 sm:flex-row sm:items-center sm:justify-between sm:p-7">
            <div className="flex items-start gap-4">
              <span className="inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[#0B3B2C] text-[#D4AF37]">
                <Coins className="h-6 w-6" />
              </span>
              <div>
                <h2 className="text-lg font-extrabold tracking-wide text-[#0B3B2C] sm:text-xl">
                  HANOUTI SAVER
                </h2>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#52635B]">
                  {t.saverPromoSubtitle}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigateTo('saver')}
              className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-[#0B3B2C] px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#082D21] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B38] sm:self-center"
            >
              {t.saverComingSoon}
              <DirectionalArrow className="h-4 w-4" />
            </button>
          </article>
        </div>
      </section>

      <div
        ref={resultsSectionRef}
        id="catalog-results"
        className="mx-auto mt-10 max-w-7xl scroll-mt-24 space-y-14 px-4 sm:px-6 lg:px-8"
      >
        {catalogWarnings.length > 0 && !isLoadingData && !catalogError && (
          <section
            role="alert"
            className="rounded-xl border border-amber-200 bg-[#FBF6E9] p-4 sm:p-5 space-y-2"
          >
            <p className="text-sm font-semibold text-[#8E6B16]">
              {getLocalizedText(
                language,
                'تعذر تحميل بعض الأقسام الاختيارية.',
                'Some optional sections could not be loaded.',
                'Certaines sections facultatives n’ont pas pu être chargées.'
              )}
            </p>
            <details className="text-xs text-[#8E6B16]">
              <summary className="cursor-pointer font-semibold">
                {getLocalizedText(language, 'تفاصيل الخطأ', 'Error details', 'Détails de l’erreur')}
              </summary>
              <ul className="mt-2 space-y-1">
                {catalogWarnings.map((warning) => (
                  <li key={warning.source}>{warning.message}</li>
                ))}
              </ul>
            </details>
            <button
              type="button"
              disabled={isLoadingData}
              onClick={() => void recheckSupabaseConnection()}
              className="text-xs font-semibold underline underline-offset-2 disabled:opacity-60"
            >
              {getLocalizedText(language, 'إعادة المحاولة', 'Retry', 'Réessayer')}
            </button>
          </section>
        )}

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
        ) : catalogError ? (
          <section
            role="alert"
            className="bg-white border border-red-200 rounded-2xl p-8 sm:p-10 space-y-4"
          >
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-red-50 text-red-700 inline-flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-2 flex-1">
                <h2 className="text-xl font-bold text-[#111C17]">
                  {getLocalizedText(
                    language,
                    'تعذر تحميل بيانات السوق',
                    'Could not load marketplace data',
                    'Impossible de charger les données du marché'
                  )}
                </h2>
                <p className="text-sm text-[#52635B] leading-relaxed">
                  {getLocalizedText(
                    language,
                    'تحقق من الاتصال ثم أعد المحاولة. لم نعرض هذه الحالة كأنها قائمة فارغة.',
                    'Check the connection and retry. This failure is not being presented as an empty catalog.',
                    'Vérifiez la connexion puis réessayez. Cette erreur n’est pas présentée comme un catalogue vide.'
                  )}
                </p>
                <details className="text-xs text-[#52635B]">
                  <summary className="cursor-pointer font-semibold">
                    {getLocalizedText(language, 'تفاصيل الخطأ', 'Error details', 'Détails de l’erreur')}
                  </summary>
                  <p className="mt-2 break-words">{catalogError}</p>
                </details>
                <button
                  type="button"
                  disabled={isLoadingData}
                  onClick={() => void recheckSupabaseConnection()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B3B2C] text-white text-sm font-semibold disabled:opacity-60 cursor-pointer"
                >
                  {getLocalizedText(language, 'إعادة المحاولة', 'Retry', 'Réessayer')}
                </button>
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
                <section id="best-sellers" className="scroll-mt-24 space-y-6">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#8E6B16]">
                        <Star className="h-4 w-4 text-[#C59B38]" />
                        <span>{t.bestSellersEyebrow}</span>
                      </div>
                      <h2 className="mt-1 text-xl font-bold text-[#111C17] sm:text-2xl">
                        {t.bestSellersTitle}
                      </h2>
                      <p className="mt-1 text-sm text-[#52635B]">{t.bestSellersSubtitle}</p>
                    </div>
                  </div>

                  {bestSellersStatus === 'loading' ? (
                    <div
                      role="status"
                      aria-label={t.bestSellersLoading}
                      className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3"
                    >
                      {[0, 1, 2].map((item) => (
                        <div
                          key={item}
                          className="h-72 animate-pulse rounded-2xl border border-[#E2E7E4] bg-white"
                        />
                      ))}
                    </div>
                  ) : bestSellersStatus === 'error' ? (
                    <p
                      role="alert"
                      className="rounded-2xl border border-amber-200 bg-[#FBF6E9] p-6 text-sm text-[#8E6B16]"
                    >
                      {t.bestSellersUnavailable}
                    </p>
                  ) : bestSellerProducts.length === 0 ? (
                    <p className="rounded-2xl border border-[#E2E7E4] bg-white p-6 text-sm text-[#52635B]">
                      {t.bestSellersEmpty}
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
                      {bestSellerProducts.map((listing) => (
                        <ProductCard key={listing.id} listing={listing} />
                      ))}
                    </div>
                  )}
                </section>

                {/* Featured Products Section (Strictly Products) */}
                <section id="featured-products" className="scroll-mt-24 space-y-6">
                  <div className="flex flex-wrap items-end justify-between gap-4">
                    <div>
                      <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B3B2C]">
                        <Package className="w-4 h-4 text-[#C59B38]" />
                        <span>{t.productCategoriesLabel}</span>
                      </div>
                      <h2 className="text-xl sm:text-2xl font-bold text-[#111C17] mt-1">
                        {getLocalizedText(
                          language,
                        'منتجات مختارة من المتاجر',
                        'Merchant picks and rated products',
                        'Sélection des boutiques et produits notés'
                        )}
                      </h2>
                      <p className="text-sm text-[#52635B] mt-1">
                        {getLocalizedText(
                          language,
                          'اختيارات المتاجر وتقييمات الزبائن، دون ترتيب افتراضي وهمي.',
                          'Based on merchant highlights and real customer ratings.',
                          'Selon les sélections des commerçants et les avis clients réels.'
                        )}
                      </p>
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

                  {popularProducts.length === 0 ? (
                    <div className="bg-white border border-[#E2E7E4] rounded-xl p-8 text-center text-sm text-[#52635B]">
                      {t.noProductsYet}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                      {popularProducts.map((listing) => (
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
                  <section id="special-offers" className="scroll-mt-24 rounded-2xl border border-[#E2E7E4] bg-[#FAFBF9] p-6 sm:p-8">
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
                      value={wilayaFilter}
                      onChange={(e) => {
                        setWilayaFilter(e.target.value);
                        setCommuneFilter('all');
                      }}
                      aria-label={t.wilaya}
                      className="h-9 px-3 rounded-lg border border-[#E2E7E4] bg-white text-xs sm:text-sm text-[#111C17] focus:outline-none focus:border-[#0B3B2C]"
                    >
                      <option value="all">{t.allWilayas}</option>
                      {WILAYAS.map((wilaya) => (
                        <option key={wilaya.id} value={wilaya.nameAr}>
                          {getWilayaLabel(wilaya.nameAr, language)}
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
                      {(wilayaFilter === 'all' || wilayaFilter === '02 - الشلف') && CHLEF_COMMUNES.map((c) => (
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
            {!isFiltering && (
              <section id="featured-stores" className="scroll-mt-24">
                <div className="flex items-end justify-between gap-4 mb-6">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-bold text-[#111C17]">
                      {getLocalizedText(
                        language,
                        'متاجر مميزة من التجار المحليين',
                        'Featured Local Stores',
                        'Boutiques locales à la une'
                      )}
                    </h2>
                    <p className="text-sm text-[#52635B] mt-1">
                      {getLocalizedText(
                        language,
                        'استكشف المتاجر التي اختيرت للظهور في الصفحة الرئيسية.',
                        'Explore stores selected to appear on the homepage.',
                        'Découvrez les boutiques sélectionnées pour la page d’accueil.'
                      )}
                    </p>
                  </div>
                </div>
                {popularStores.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#E2E7E4] bg-white p-7 text-center text-sm text-[#52635B]">
                    {getLocalizedText(
                      language,
                      'لا توجد متاجر مميزة حالياً.',
                      'No featured stores are available yet.',
                      'Aucune boutique mise en avant pour le moment.'
                    )}
                  </div>
                ) : (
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
                )}
              </section>
            )}

            {/* Recently Added Products */}
            {!isFiltering && (
              <section id="new-arrivals" className="scroll-mt-24">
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
                {recentlyAddedProducts.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#E2E7E4] bg-white p-7 text-center text-sm text-[#52635B]">
                    {getLocalizedText(
                      language,
                      'لا توجد منتجات جديدة منشورة حالياً.',
                      'No newly published products are available yet.',
                      'Aucun nouveau produit publié pour le moment.'
                    )}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                    {recentlyAddedProducts.map((listing) => (
                      <ProductCard key={listing.id} listing={listing} />
                    ))}
                  </div>
                )}
              </section>
            )}

            {!isFiltering && fiveStarReviews.length > 0 && (
              <section className="space-y-6">
                <div>
                  <h2 className="text-xl sm:text-2xl font-bold text-[#111C17]">
                    {getLocalizedText(language, 'آراء الزبائن', 'Customer Reviews', 'Avis clients')}
                  </h2>
                  <p className="text-sm text-[#52635B] mt-1">
                    {getLocalizedText(
                      language,
                      'تقييمات بخمس نجوم من زبائن حانوتي',
                      'Five-star reviews from HANOUTI customers',
                      'Avis cinq étoiles des clients HANOUTI'
                    )}
                  </p>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                  {fiveStarReviews.map((review) => (
                    <article
                      key={review.id}
                      className="bg-white border border-[#E2E7E4] rounded-xl p-5 space-y-3"
                    >
                      <div
                        className="flex items-center gap-1"
                        role="img"
                        aria-label={getLocalizedText(
                          language,
                          '5 من 5 نجوم',
                          '5 out of 5 stars',
                          '5 étoiles sur 5'
                        )}
                      >
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            aria-hidden="true"
                            className="w-4 h-4 fill-[#C59B38] text-[#C59B38]"
                          />
                        ))}
                      </div>
                      <p className="text-sm leading-relaxed text-[#52635B]">
                        “{review.comment}”
                      </p>
                      <div className="flex items-center gap-2 pt-2 border-t border-[#E2E7E4]">
                        <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#EBF3EF] text-[#0B3B2C] text-sm font-bold">
                          {review.authorName.trim().charAt(0)}
                        </span>
                        <span className="text-sm font-semibold text-[#111C17]">
                          {review.authorName}
                        </span>
                        {review.isVerifiedPurchase && (
                          <ShieldCheck
                            aria-label={getLocalizedText(
                              language,
                              'شراء موثق',
                              'Verified purchase',
                              'Achat vérifié'
                            )}
                            className="w-4 h-4 text-[#0B3B2C]"
                          />
                        )}
                      </div>
                    </article>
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
