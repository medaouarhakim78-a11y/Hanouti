import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Coins, MapPin, Package, RefreshCw, ShoppingCart, Store, Trash2 } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { formatDzd, getCommuneLabel, getLocalizedText, getWilayaLabel } from '../i18n/translations';
import { fetchProductComparisonCatalog } from '../services/supabaseMarketplace';
import type { ProductComparisonCatalog } from '../types/marketplace';
import { optimizeSaverBasket } from '../utils/saver';

interface SelectedSaverItem {
  catalogItemId: string;
  quantity: number;
}

const EMPTY_CATALOG: ProductComparisonCatalog = { items: [], links: [] };

export const HanoutiSaverView: React.FC = () => {
  const {
    language,
    currentUser,
    settings,
    activeListings,
    stores,
    cart,
    cartSubtotalDzd,
    addToCart,
    setIsCartOpen,
  } = useMarketplace();
  const [catalog, setCatalog] = useState<ProductComparisonCatalog>(EMPTY_CATALOG);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCatalogId, setSelectedCatalogId] = useState('');
  const [selectedItems, setSelectedItems] = useState<SelectedSaverItem[]>([]);

  const text = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);
  const wilaya = currentUser?.wilaya || settings.defaultWilaya;
  const commune = currentUser?.commune || settings.defaultCommune;

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setCatalog(await fetchProductComparisonCatalog());
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : 'Unable to load the verified comparison catalog.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const availableProducts = useMemo(
    () =>
      new Map(
        activeListings
          .filter((listing) => listing.type === 'product' && listing.stock > 0)
          .map((listing) => [listing.id, listing])
      ),
    [activeListings]
  );

  const optionsByCatalogItem = useMemo(() => {
    const options = new Map<string, typeof activeListings>();
    for (const link of catalog.links) {
      const listing = availableProducts.get(link.productId);
      if (!listing) continue;
      const current = options.get(link.catalogItemId) ?? [];
      current.push(listing);
      options.set(link.catalogItemId, current);
    }
    for (const listingsForItem of options.values()) {
      listingsForItem.sort((first, second) => first.priceDzd - second.priceDzd);
    }
    return options;
  }, [availableProducts, catalog.links]);

  const availableCatalogItems = useMemo(
    () =>
      catalog.items.filter(
        (item) => item.isActive && (optionsByCatalogItem.get(item.id)?.length ?? 0) > 0
      ),
    [catalog.items, optionsByCatalogItem]
  );

  const requests = useMemo(
    () =>
      selectedItems.map((item) => ({
        ...item,
        options: optionsByCatalogItem.get(item.catalogItemId) ?? [],
      })),
    [selectedItems, optionsByCatalogItem]
  );
  const optimization = useMemo(
    () => optimizeSaverBasket(requests, wilaya, commune, cartSubtotalDzd),
    [requests, wilaya, commune, cartSubtotalDzd]
  );
  const missingSaverSchema = Boolean(
    error &&
      /comparison_catalog_items|product_comparison_links|schema cache|relation .* does not exist/i.test(
        error
      )
  );
  const visibleError = missingSaverSchema
    ? text(
        'إعداد قاعدة SAVER غير مكتمل. يجب تطبيق ترحيل supabase/saver_catalog_and_scheduled_offers.sql أولاً.',
        'SAVER database setup is incomplete. Apply supabase/saver_catalog_and_scheduled_offers.sql first.',
        'La base SAVER n’est pas configurée. Appliquez d’abord la migration SQL SAVER.'
      )
    : error;

  const addSelectedItem = () => {
    if (
      !selectedCatalogId ||
      selectedItems.some((item) => item.catalogItemId === selectedCatalogId)
    ) {
      return;
    }
    setSelectedItems((items) => [...items, { catalogItemId: selectedCatalogId, quantity: 1 }]);
  };

  const updateQuantity = (catalogItemId: string, quantity: number) => {
    setSelectedItems((items) =>
      items.map((item) =>
        item.catalogItemId === catalogItemId ? { ...item, quantity } : item
      )
    );
  };

  const storeNameFor = (storeId: string) => {
    const store = stores.find((candidate) => candidate.id === storeId);
    return store
      ? language === 'ar'
        ? store.nameAr
        : store.nameEn || store.nameAr
      : text('متجر', 'Store', 'Boutique');
  };

  const addOptimizedBasketToCart = () => {
    if (!optimization) return;
    optimization.selections.forEach(({ listing, quantity }) => addToCart(listing.id, quantity));
    setIsCartOpen(true);
  };

  const nameFor = (itemId: string) => {
    const item = catalog.items.find((candidate) => candidate.id === itemId);
    return item
      ? language === 'ar'
        ? item.nameAr
        : item.nameEn
      : itemId;
  };

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <header className="overflow-hidden rounded-3xl bg-gradient-to-br from-[#0B3B2C] to-[#145B42] p-6 text-white shadow-lg sm:p-9">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="max-w-3xl">
            <p className="text-sm font-bold tracking-[0.16em] text-[#E4C96D]">HANOUTI</p>
            <h1 className="mt-2 text-3xl font-extrabold sm:text-4xl">HANOUTI SAVER</h1>
            <p className="mt-3 text-sm leading-6 text-white/85 sm:text-base">
              {text(
                'قارن المنتجات المتطابقة التي اعتمدها المشرفون، واحسب أقل تكلفة مع رسوم التوصيل الفعلية.',
                'Compare products manually verified by admins and find the lowest basket total, including the current delivery fee.',
                'Comparez les produits vérifiés manuellement et trouvez le panier le moins cher, livraison comprise.'
              )}
            </p>
          </div>
          <span className="inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#E4C96D]/40 bg-white/10 text-[#E4C96D]">
            <Coins size={34} />
          </span>
        </div>
      </header>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          text('مطابقة معتمدة فقط', 'Verified matches only', 'Correspondances vérifiées'),
          text('بيانات أسعار حقيقية', 'Real store prices', 'Prix réels des boutiques'),
          text('التوصيل محسوب من منطقتك', 'Delivery based on your area', 'Livraison selon votre zone'),
        ].map((label, index) => (
          <div key={label} className="flex items-center gap-3 rounded-xl border border-[#E2E7E4] bg-white p-4">
            <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#EAF4EF] text-[#0B3B2C]">
              {index === 0 ? <Package size={18} /> : index === 1 ? <Store size={18} /> : <MapPin size={18} />}
            </span>
            <span className="text-sm font-semibold text-[#25372E]">{label}</span>
          </div>
        ))}
      </section>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <p className="font-semibold">{text('تعذر تحميل بيانات SAVER.', 'SAVER data could not be loaded.', 'Impossible de charger les données SAVER.')}</p>
          <p className="mt-1">{visibleError}</p>
        </div>
      )}

      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(320px,0.85fr)]">
        <div className="space-y-5 rounded-2xl border border-[#E2E7E4] bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-[#132019]">
                {text('أنشئ سلة للمقارنة', 'Build a basket to compare', 'Composez un panier à comparer')}
              </h2>
              <p className="mt-1 text-sm text-gray-600">
                {text('نقارن المنتجات المربوطة يدوياً فقط، ولا نخمّن تطابق الأسماء.', 'Only manually linked products are compared; names are never treated as proof of a match.', 'Seuls les produits liés manuellement sont comparés.')}
              </p>
            </div>
            <button type="button" onClick={() => void loadCatalog()} disabled={loading} aria-label={text('تحديث الكتالوج', 'Refresh catalog', 'Actualiser le catalogue')} className="rounded-lg p-2 text-[#0B3B2C] hover:bg-gray-100 disabled:opacity-50">
              <RefreshCw size={18} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>

          <div className="flex flex-col gap-2 sm:flex-row">
            <select
              value={selectedCatalogId}
              onChange={(event) => setSelectedCatalogId(event.target.value)}
              disabled={loading || availableCatalogItems.length === 0}
              className="min-w-0 flex-1 rounded-lg border border-gray-300 p-3 text-sm"
            >
              <option value="">{text('اختر منتجاً موحّداً', 'Choose a catalog product', 'Choisir un produit')}</option>
              {availableCatalogItems.map((item) => (
                <option key={item.id} value={item.id}>
                  {language === 'ar' ? item.nameAr : item.nameEn}
                  {item.brand ? ` · ${item.brand}` : ''}
                  {item.unitLabel ? ` · ${item.unitLabel}` : ''}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={addSelectedItem}
              disabled={!selectedCatalogId || selectedItems.some((item) => item.catalogItemId === selectedCatalogId)}
              className="rounded-lg bg-[#0B3B2C] px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
            >
              {text('إضافة للسلة', 'Add item', 'Ajouter')}
            </button>
          </div>

          {!loading && !error && availableCatalogItems.length === 0 && (
            <div className="rounded-xl border border-dashed border-[#C9D7CF] bg-[#F7FAF8] p-5 text-center text-sm text-[#52635B]">
              {text(
                'لا توجد منتجات متطابقة ومعتمدة ومتاحة حالياً. سيظهر هنا ما يضيفه المشرفون بعد التحقق من المنتجات الحقيقية.',
                'No verified, available product matches yet. Admin-approved matches for real listings will appear here.',
                'Aucune correspondance vérifiée et disponible pour le moment.'
              )}
            </div>
          )}

          <div className="space-y-3">
            {selectedItems.map((item) => {
              const options = optionsByCatalogItem.get(item.catalogItemId) ?? [];
              const maxStock = Math.max(0, ...options.map((listing) => listing.stock));
              const selectedOption = optimization?.selections.find(
                (selection) => selection.catalogItemId === item.catalogItemId
              );
              return (
                <article key={item.catalogItemId} className="rounded-xl border border-[#E2E7E4] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="font-bold text-[#132019]">{nameFor(item.catalogItemId)}</h3>
                      {selectedOption ? (
                        <p className="mt-1 text-sm text-[#52635B]">
                          {storeNameFor(selectedOption.listing.storeId)} · {formatDzd(selectedOption.listing.priceDzd, language)}
                        </p>
                      ) : (
                        <p className="mt-1 text-sm text-amber-700">
                          {text('الكمية المطلوبة غير متاحة في المتاجر المرتبطة.', 'Requested quantity is unavailable at linked stores.', 'Quantité demandée indisponible.')}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedItems((items) => items.filter((entry) => entry.catalogItemId !== item.catalogItemId))}
                      aria-label={text('إزالة المنتج', 'Remove item', 'Retirer l’article')}
                      className="rounded-lg p-2 text-red-700 hover:bg-red-50"
                    >
                      <Trash2 size={17} />
                    </button>
                  </div>
                  <label className="mt-3 flex items-center gap-2 text-sm text-gray-600">
                    {text('الكمية', 'Quantity', 'Quantité')}
                    <input
                      type="number"
                      min={1}
                      max={Math.max(1, maxStock)}
                      value={item.quantity}
                      onChange={(event) => {
                        const nextQuantity = Number(event.target.value);
                        if (Number.isInteger(nextQuantity) && nextQuantity >= 1 && nextQuantity <= maxStock) {
                          updateQuantity(item.catalogItemId, nextQuantity);
                        }
                      }}
                      className="w-20 rounded-lg border border-gray-300 p-2 text-center"
                    />
                  </label>
                </article>
              );
            })}
          </div>
        </div>

        <aside className="h-fit space-y-4 rounded-2xl border border-[#C59B38]/40 bg-gradient-to-br from-white to-[#FBF6E9] p-5 sm:p-6">
          <div>
            <h2 className="text-xl font-bold text-[#0B3B2C]">
              {text('أفضل سلة متاحة', 'Lowest available basket', 'Panier disponible le moins cher')}
            </h2>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-[#52635B]">
              <MapPin size={15} />
              {getWilayaLabel(wilaya, language)} · {getCommuneLabel(commune, language)}
            </p>
          </div>

          {cart.length > 0 && (
            <p className="rounded-lg bg-white/80 p-3 text-xs leading-5 text-[#52635B]">
              {text(
                `الحساب يشمل سلتك الحالية (${formatDzd(cartSubtotalDzd, language)}) ثم المنتجات المقترحة.`,
                `The estimate includes your current cart (${formatDzd(cartSubtotalDzd, language)}) plus the recommended items.`,
                `L’estimation inclut votre panier actuel (${formatDzd(cartSubtotalDzd, language)}) et les articles proposés.`
              )}
            </p>
          )}

          {optimization ? (
            <>
              <div className="space-y-2 border-y border-[#D8C88C]/50 py-4 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-gray-600">{text('المجموع بعد الإضافة', 'Subtotal after adding', 'Sous-total après ajout')}</span>
                  <strong>{formatDzd(optimization.subtotalDzd, language)}</strong>
                </div>
                <div className="flex justify-between gap-3">
                  <span className="text-gray-600">{text('التوصيل', 'Delivery', 'Livraison')}</span>
                  <strong>{formatDzd(optimization.deliveryFeeDzd, language)}</strong>
                </div>
                <div className="flex justify-between gap-3 pt-1 text-base font-extrabold text-[#0B3B2C]">
                  <span>{text('الإجمالي المتوقع', 'Estimated total', 'Total estimé')}</span>
                  <span>{formatDzd(optimization.totalDzd, language)}</span>
                </div>
              </div>
              {optimization.savingsDzd > 0 ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
                  <span>{text('توفير محتمل مقارنة بأغلى العروض المطابقة المتاحة:', 'Potential saving vs the highest-priced available matches:', 'Économie possible face aux offres correspondantes les plus chères :')}</span>
                  <strong className="ms-1">{formatDzd(optimization.savingsDzd, language)}</strong>
                </div>
              ) : (
                <p className="rounded-xl bg-white/80 p-3 text-xs text-[#52635B]">
                  {text('لا يوجد فرق سعر يمكن إثباته بين العروض المتاحة لهذه السلة.', 'No verifiable price difference exists between available matches for this basket.', 'Aucune différence de prix vérifiable pour ce panier.')}
                </p>
              )}
              <button type="button" onClick={addOptimizedBasketToCart} className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#0B3B2C] px-4 py-3 font-bold text-white hover:bg-[#082D21]">
                <ShoppingCart size={18} />
                {text('أضف السلة المقترحة إلى السلة الحالية', 'Add recommendation to cart', 'Ajouter la recommandation au panier')}
              </button>
            </>
          ) : (
            <div className="rounded-xl bg-white/80 p-4 text-sm leading-6 text-[#52635B]">
              {loading
                ? text('جارٍ تحميل المطابقات المعتمدة…', 'Loading verified matches…', 'Chargement des correspondances…')
                : error
                  ? text('تعذر حساب السلة قبل حل مشكلة تحميل البيانات.', 'The basket cannot be calculated until the data issue is resolved.', 'Impossible de calculer le panier avant de résoudre le problème de données.')
                : selectedItems.length === 0
                  ? text('اختر منتجاً واحداً أو أكثر لبدء المقارنة.', 'Choose one or more products to start comparing.', 'Choisissez des produits pour commencer.')
                  : text('لا توجد كمية متاحة لكل العناصر المختارة. عدّل الكمية أو أزل العنصر غير المتاح.', 'The selected quantities are not all available. Adjust a quantity or remove an unavailable item.', 'Les quantités choisies ne sont pas toutes disponibles.')}
            </div>
          )}
        </aside>
      </section>
    </main>
  );
};
