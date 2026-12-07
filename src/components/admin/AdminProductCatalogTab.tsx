import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link2, Package, RefreshCw, Save, Unlink } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { getLocalizedText } from '../../i18n/translations';
import {
  fetchProductComparisonCatalog,
  sbAdminLinkProductToCatalogItem,
  sbAdminUnlinkProductFromCatalog,
  sbAdminUpsertComparisonCatalogItem,
} from '../../services/supabaseMarketplace';
import type { ProductComparisonCatalog } from '../../types/marketplace';

const EMPTY_CATALOG: ProductComparisonCatalog = { items: [], links: [] };

export const AdminProductCatalogTab: React.FC = () => {
  const { language, listings, stores } = useMarketplace();
  const [catalog, setCatalog] = useState<ProductComparisonCatalog>(EMPTY_CATALOG);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState('');
  const [editingId, setEditingId] = useState<string | undefined>();
  const [nameAr, setNameAr] = useState('');
  const [nameEn, setNameEn] = useState('');
  const [brand, setBrand] = useState('');
  const [unitLabel, setUnitLabel] = useState('');
  const [barcode, setBarcode] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [productId, setProductId] = useState('');

  const text = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);
  const products = useMemo(
    () => listings.filter((listing) => listing.type === 'product'),
    [listings]
  );
  const selectedItem = catalog.items.find((item) => item.id === selectedId);
  const linkedProducts = catalog.links
    .filter((link) => link.catalogItemId === selectedId)
    .map((link) => products.find((product) => product.id === link.productId))
    .filter((product) => product !== undefined);
  const linkableProducts = products.filter(
    (product) =>
      !catalog.links.some(
        (link) => link.productId === product.id && link.catalogItemId !== selectedId
      )
  );

  const loadCatalog = useCallback(async (): Promise<boolean> => {
    setLoading(true);
    setError(null);
    try {
      setCatalog(await fetchProductComparisonCatalog());
      return true;
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : 'Unable to load the verified product catalog.'
      );
      return false;
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCatalog();
  }, [loadCatalog]);

  const resetForm = () => {
    setEditingId(undefined);
    setNameAr('');
    setNameEn('');
    setBrand('');
    setUnitLabel('');
    setBarcode('');
    setIsActive(true);
  };

  const editItem = (itemId: string) => {
    const item = catalog.items.find((candidate) => candidate.id === itemId);
    if (!item) return;
    setSelectedId(item.id);
    setEditingId(item.id);
    setNameAr(item.nameAr);
    setNameEn(item.nameEn);
    setBrand(item.brand);
    setUnitLabel(item.unitLabel);
    setBarcode(item.barcode ?? '');
    setIsActive(item.isActive);
    setNotice(null);
  };

  const saveItem = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await sbAdminUpsertComparisonCatalogItem({
        id: editingId,
        nameAr,
        nameEn,
        brand,
        unitLabel,
        barcode,
        isActive,
      });
      if (!(await loadCatalog())) return;
      setNotice(text('تم حفظ عنصر الكتالوج.', 'Catalog item saved.', 'Élément du catalogue enregistré.'));
      resetForm();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Unable to save the catalog item.');
    } finally {
      setSaving(false);
    }
  };

  const linkProduct = async () => {
    if (!selectedId || !productId) return;
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await sbAdminLinkProductToCatalogItem(productId, selectedId);
      setProductId('');
      if (!(await loadCatalog())) return;
      setNotice(text('تم اعتماد مطابقة المنتج.', 'Product match verified.', 'Correspondance vérifiée.'));
    } catch (linkError) {
      setError(linkError instanceof Error ? linkError.message : 'Unable to verify this product match.');
    } finally {
      setSaving(false);
    }
  };

  const unlinkProduct = async (id: string) => {
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      await sbAdminUnlinkProductFromCatalog(id);
      await loadCatalog();
    } catch (unlinkError) {
      setError(unlinkError instanceof Error ? unlinkError.message : 'Unable to remove this product match.');
    } finally {
      setSaving(false);
    }
  };

  const productLabel = (listingId: string): string => {
    const product = products.find((candidate) => candidate.id === listingId);
    if (!product) return listingId;
    const store = stores.find((candidate) => candidate.id === product.storeId);
    const title = language === 'ar' ? product.titleAr : product.titleEn;
    const storeName = store ? (language === 'ar' ? store.nameAr : store.nameEn) : '';
    return storeName ? `${title} · ${storeName}` : title;
  };

  return (
    <section className="space-y-5">
      <header className="rounded-2xl border border-[#E2E7E4] bg-white p-5">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-[#EAF4EF] p-3 text-[#0B3B2C]">
            <Package size={22} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#132019]">
              {text('كتالوج HANOUTI SAVER الموحّد', 'HANOUTI SAVER verified catalog', 'Catalogue vérifié HANOUTI SAVER')}
            </h2>
            <p className="mt-1 text-sm text-gray-600">
              {text(
                'أنشئ عناصر موحّدة واربط بها المنتجات المتطابقة يدوياً بعد التحقق. لا تُجرى المطابقة تلقائياً.',
                'Create canonical items and manually verify matching store products. Matching is never inferred automatically.',
                'Créez des articles canoniques et vérifiez manuellement les produits correspondants.'
              )}
            </p>
          </div>
        </div>
      </header>

      {error && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {notice}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <form onSubmit={saveItem} className="space-y-4 rounded-2xl border border-[#E2E7E4] bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-bold text-[#132019]">
              {editingId
                ? text('تعديل عنصر موحّد', 'Edit catalog item', 'Modifier l’article')
                : text('إضافة عنصر موحّد', 'Add catalog item', 'Ajouter un article')}
            </h3>
            {editingId && (
              <button type="button" onClick={resetForm} className="text-sm font-semibold text-[#0B3B2C]">
                {text('إلغاء التعديل', 'Cancel edit', 'Annuler')}
              </button>
            )}
          </div>
          <label className="block text-sm font-medium text-gray-700">
            {text('الاسم بالعربية', 'Arabic name', 'Nom en arabe')}
            <input required value={nameAr} onChange={(event) => setNameAr(event.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 p-2.5" />
          </label>
          <label className="block text-sm font-medium text-gray-700">
            {text('الاسم بالإنجليزية', 'English name', 'Nom en anglais')}
            <input required value={nameEn} onChange={(event) => setNameEn(event.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 p-2.5" />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm font-medium text-gray-700">
              {text('العلامة التجارية', 'Brand', 'Marque')}
              <input value={brand} onChange={(event) => setBrand(event.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 p-2.5" />
            </label>
            <label className="block text-sm font-medium text-gray-700">
              {text('الوحدة / الحجم', 'Unit / size', 'Unité / taille')}
              <input value={unitLabel} onChange={(event) => setUnitLabel(event.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 p-2.5" />
            </label>
          </div>
          <label className="block text-sm font-medium text-gray-700">
            {text('الباركود (اختياري)', 'Barcode (optional)', 'Code-barres (facultatif)')}
            <input value={barcode} onChange={(event) => setBarcode(event.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 p-2.5" />
          </label>
          <label className="flex items-center gap-2 text-sm text-gray-700">
            <input type="checkbox" checked={isActive} onChange={(event) => setIsActive(event.target.checked)} />
            {text('إظهار العنصر في SAVER', 'Show item in SAVER', 'Afficher dans SAVER')}
          </label>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-[#0B3B2C] px-4 py-2.5 font-semibold text-white disabled:opacity-60">
            <Save size={16} />
            {saving ? text('جارٍ الحفظ…', 'Saving…', 'Enregistrement…') : text('حفظ', 'Save', 'Enregistrer')}
          </button>
        </form>

        <div className="space-y-4 rounded-2xl border border-[#E2E7E4] bg-white p-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-bold text-[#132019]">
              {text('العناصر والمنتجات المرتبطة', 'Catalog items and linked products', 'Articles et produits liés')}
            </h3>
            <button type="button" onClick={() => void loadCatalog()} disabled={loading} aria-label={text('تحديث', 'Refresh', 'Actualiser')} className="rounded-lg p-2 text-[#0B3B2C] hover:bg-gray-100 disabled:opacity-50">
              <RefreshCw size={17} className={loading ? 'animate-spin' : ''} />
            </button>
          </div>

          <label className="block text-sm font-medium text-gray-700">
            {text('اختر عنصر الكتالوج', 'Choose a catalog item', 'Choisir un article')}
            <select value={selectedId} onChange={(event) => setSelectedId(event.target.value)} className="mt-1 w-full rounded-lg border border-gray-300 p-2.5">
              <option value="">{text('اختر…', 'Select…', 'Choisir…')}</option>
              {catalog.items.map((item) => (
                <option key={item.id} value={item.id}>
                  {language === 'ar' ? item.nameAr : item.nameEn}{item.isActive ? '' : ` · ${text('مخفي', 'Hidden', 'Masqué')}`}
                </option>
              ))}
            </select>
          </label>

          {selectedItem && (
            <div className="rounded-xl bg-[#F7FAF8] p-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-semibold text-[#132019]">{language === 'ar' ? selectedItem.nameAr : selectedItem.nameEn}</p>
                  <p className="text-xs text-gray-500">{[selectedItem.brand, selectedItem.unitLabel, selectedItem.barcode].filter(Boolean).join(' · ') || text('لا توجد تفاصيل إضافية', 'No additional details', 'Aucun détail supplémentaire')}</p>
                </div>
                <button type="button" onClick={() => editItem(selectedId)} className="rounded-lg border border-[#D4DED8] px-3 py-1.5 text-sm font-semibold text-[#0B3B2C]">
                  {text('تعديل', 'Edit', 'Modifier')}
                </button>
              </div>
            </div>
          )}

          {selectedId && (
            <>
              <div className="flex flex-col gap-2 sm:flex-row">
                <select value={productId} onChange={(event) => setProductId(event.target.value)} className="min-w-0 flex-1 rounded-lg border border-gray-300 p-2.5">
                  <option value="">{text('اختر منتجاً للتحقق من مطابقته', 'Select a product to verify', 'Choisir un produit à vérifier')}</option>
                  {linkableProducts.map((product) => (
                    <option key={product.id} value={product.id}>{productLabel(product.id)}</option>
                  ))}
                </select>
                <button type="button" onClick={() => void linkProduct()} disabled={!productId || saving} className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0B3B2C] px-4 py-2.5 font-semibold text-white disabled:opacity-50">
                  <Link2 size={16} />
                  {text('اعتماد المطابقة', 'Verify match', 'Vérifier')}
                </button>
              </div>
              <div className="space-y-2">
                <p className="text-sm font-semibold text-gray-700">
                  {text('المنتجات المرتبطة المعتمدة', 'Verified linked products', 'Produits liés vérifiés')} ({linkedProducts.length})
                </p>
                {linkedProducts.length === 0 ? (
                  <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-500">
                    {text('لا توجد مطابقات معتمدة لهذا العنصر بعد.', 'No verified matches for this item yet.', 'Aucune correspondance vérifiée pour cet article.')}
                  </p>
                ) : (
                  linkedProducts.map((product) => (
                    <div key={product.id} className="flex items-center justify-between gap-3 rounded-lg border border-gray-100 p-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-gray-800">{productLabel(product.id)}</p>
                        <p className="text-xs text-gray-500">{product.priceDzd.toLocaleString()} DZD</p>
                      </div>
                      <button type="button" onClick={() => void unlinkProduct(product.id)} disabled={saving} className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-sm text-red-700 hover:bg-red-50 disabled:opacity-50">
                        <Unlink size={15} />
                        {text('فك الربط', 'Unlink', 'Délier')}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </>
          )}
          {loading && catalog.items.length === 0 && (
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <RefreshCw size={15} className="animate-spin" />
              {text('جارٍ تحميل الكتالوج…', 'Loading catalog…', 'Chargement du catalogue…')}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
