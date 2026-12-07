import React, { useMemo, useState } from 'react';
import {
  Check,
  Clock,
  Eye,
  EyeOff,
  ImagePlus,
  Minus,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  Upload,
  Wrench,
  X,
} from 'lucide-react';
import {
  formatDzd,
  getCategoryLabel,
  getLocalizedText,
  getServiceModeLabel,
  SERVICE_MODES,
} from '../../i18n/translations';
import type {
  ActivePage,
  Language,
  Listing,
  ListingType,
  ServiceMode,
  Store,
} from '../../types/marketplace';
import { type ActionResult, type NewListingInput, useMarketplace } from '../../context/MarketplaceContext';
import { ProductVisual } from '../ProductVisual';

type StockFilter = 'all' | 'low' | 'out' | 'hidden';

const toDateTimeInputValue = (value?: string): string => {
  if (!value) return '';
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000)
    .toISOString()
    .slice(0, 16);
};

interface MerchantCatalogTabProps {
  language: Language;
  store: Store;
  storeListings: Listing[];
  productsCount: number;
  servicesCount: number;
  formVisible: boolean;
  editingListing: Listing | null;
  initialFormType: ListingType;
  onOpenAdd: (type: ListingType) => void;
  onOpenEdit: (item: Listing) => void;
  onCloseForm: () => void;
  uploadProductImage: (file: File) => Promise<{ url?: string; error?: string }>;
  addMerchantListing: (input: NewListingInput) => Promise<boolean>;
  updateMerchantListing: (
    listingId: string,
    input: NewListingInput
  ) => Promise<ActionResult>;
  deleteMerchantListing: (listingId: string) => Promise<void>;
  navigateTo: (page: ActivePage, options?: { listingId?: string }) => void;
  labels: {
    allTypes: string;
    productsOnly: string;
    servicesOnly: string;
    listingType: string;
    storeCategory: string;
    titleAr: string;
    titleEn: string;
    priceDzd: string;
    originalPriceDzd: string;
    stockQty: string;
    specialOfferFlag: string;
    saveListing: string;
    inStock: string;
    outOfStock: string;
    serviceAvailable: string;
    deleteLabel: string;
  };
}

export const MerchantCatalogTab: React.FC<MerchantCatalogTabProps> = ({
  language,
  store,
  storeListings,
  productsCount,
  servicesCount,
  formVisible,
  editingListing,
  initialFormType,
  onOpenAdd,
  onOpenEdit,
  onCloseForm,
  uploadProductImage,
  addMerchantListing,
  updateMerchantListing,
  deleteMerchantListing,
  navigateTo,
  labels,
}) => {
  const { categories } = useMarketplace();
  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);

  // Filters
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | ListingType>('all');
  const [stockFilter, setStockFilter] = useState<StockFilter>('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Inline quick price/stock editor state
  const [quickEditId, setQuickEditId] = useState<string | null>(null);
  const [quickPrice, setQuickPrice] = useState('');
  const [quickOrigPrice, setQuickOrigPrice] = useState('');
  const [quickStock, setQuickStock] = useState('');
  const [quickSavingId, setQuickSavingId] = useState<string | null>(null);

  // Full Add / Edit Form state synchronized with parent's selected item/type
  const [formType, setFormType] = useState<ListingType>(
    editingListing ? editingListing.type : initialFormType
  );
  const [titleAr, setTitleAr] = useState(editingListing?.titleAr ?? '');
  const [titleEn, setTitleEn] = useState(editingListing?.titleEn ?? '');
  const [descriptionAr, setDescriptionAr] = useState(editingListing?.descriptionAr ?? '');
  const [descriptionEn, setDescriptionEn] = useState(editingListing?.descriptionEn ?? '');
  const [categoryId, setCategoryId] = useState(
    editingListing?.categoryId ??
      (initialFormType === 'service' ? 'services' : store.categoryId || 'produce')
  );
  const [priceDzd, setPriceDzd] = useState(
    editingListing ? String(editingListing.priceDzd) : ''
  );
  const [originalPriceDzd, setOriginalPriceDzd] = useState(
    editingListing?.originalPriceDzd ? String(editingListing.originalPriceDzd) : ''
  );
  const [stock, setStock] = useState(editingListing ? String(editingListing.stock) : '10');
  const [serviceMode, setServiceMode] = useState<ServiceMode>(
    editingListing?.serviceMode ?? 'on_site'
  );
  const [durationLabel, setDurationLabel] = useState(editingListing?.durationLabel ?? '');
  const [isSpecialOffer, setIsSpecialOffer] = useState(editingListing?.isSpecialOffer ?? false);
  const [offerStartsAt, setOfferStartsAt] = useState(
    toDateTimeInputValue(editingListing?.offerStartsAt)
  );
  const [offerEndsAt, setOfferEndsAt] = useState(
    toDateTimeInputValue(editingListing?.offerEndsAt)
  );
  const [isListingActive, setIsListingActive] = useState(editingListing?.isActive ?? true);
  const [imageUrl, setImageUrl] = useState(editingListing?.imageUrl ?? '');
  const [uploadingImage, setUploadingImage] = useState(false);
  const [imageUploadError, setImageUploadError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Re-sync local form state whenever form opens for a different listing or mode
  const formSyncKey = `${formVisible}-${editingListing?.id ?? 'new'}-${initialFormType}`;
  const [lastSyncKey, setLastSyncKey] = useState(formSyncKey);
  if (formSyncKey !== lastSyncKey) {
    setLastSyncKey(formSyncKey);
    const nextType = editingListing ? editingListing.type : initialFormType;
    setFormType(nextType);
    setTitleAr(editingListing?.titleAr ?? '');
    setTitleEn(editingListing?.titleEn ?? '');
    setDescriptionAr(editingListing?.descriptionAr ?? '');
    setDescriptionEn(editingListing?.descriptionEn ?? '');
    if (editingListing) {
      setCategoryId(editingListing.categoryId);
    } else if (nextType === 'service') {
      const storeCat = categories.find((c) => c.id === store.categoryId);
      setCategoryId(storeCat?.scope === 'service' ? store.categoryId : 'services');
    } else {
      const storeCat = categories.find((c) => c.id === store.categoryId);
      setCategoryId(storeCat?.scope === 'product' ? store.categoryId : 'produce');
    }
    setPriceDzd(editingListing ? String(editingListing.priceDzd) : '');
    setOriginalPriceDzd(
      editingListing?.originalPriceDzd ? String(editingListing.originalPriceDzd) : ''
    );
    setStock(editingListing ? String(editingListing.stock) : nextType === 'service' ? '5' : '10');
    setServiceMode(editingListing?.serviceMode ?? 'on_site');
    setDurationLabel(editingListing?.durationLabel ?? '');
    setIsSpecialOffer(editingListing?.isSpecialOffer ?? false);
    setOfferStartsAt(toDateTimeInputValue(editingListing?.offerStartsAt));
    setOfferEndsAt(toDateTimeInputValue(editingListing?.offerEndsAt));
    setIsListingActive(editingListing?.isActive ?? true);
    setImageUrl(editingListing?.imageUrl ?? '');
    setImageUploadError(null);
    setFormError(null);
  }

  const handleFormTypeChange = (nextType: ListingType) => {
    if (editingListing) return;
    setFormType(nextType);
    const currentCat = categories.find((c) => c.id === categoryId);
    if (nextType === 'service' && currentCat?.scope !== 'service') {
      setCategoryId('services');
    } else if (nextType === 'product' && currentCat?.scope !== 'product') {
      const storeCat = categories.find((c) => c.id === store.categoryId);
      setCategoryId(storeCat?.scope === 'product' ? store.categoryId : 'produce');
    }
  };

  const availableFormCategories = useMemo(() => {
    const scoped = categories.filter((c) => c.id !== 'all' && c.scope === formType);
    return scoped.length > 0 ? scoped : categories.filter((c) => c.id !== 'all');
  }, [categories, formType]);

  const filteredListings = useMemo(() => {
    const q = search.trim().toLowerCase();
    return storeListings.filter((item) => {
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && item.categoryId !== categoryFilter) return false;
      if (stockFilter === 'low' && (item.stock <= 0 || item.stock > 5)) return false;
      if (stockFilter === 'out' && item.stock > 0) return false;
      if (stockFilter === 'hidden' && item.isActive) return false;
      if (!q) return true;
      return (
        item.titleAr.toLowerCase().includes(q) ||
        item.titleEn.toLowerCase().includes(q) ||
        item.descriptionAr.toLowerCase().includes(q) ||
        item.descriptionEn.toLowerCase().includes(q)
      );
    });
  }, [storeListings, typeFilter, categoryFilter, stockFilter, search]);

  const handleImageFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImageUploadError(null);
    setUploadingImage(true);
    try {
      const res = await uploadProductImage(file);
      if (res.url) {
        setImageUrl(res.url);
      } else {
        setImageUploadError(
          res.error ||
            txt(
              'تعذر رفع الصورة. تأكد من إنشاء حزمة Storage باسم hanouti-products.',
              'Image upload failed. Ensure the hanouti-products Storage bucket is configured.',
              'Échec du téléchargement. Vérifiez le bucket hanouti-products.'
            )
        );
      }
    } finally {
      setUploadingImage(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const parsedPrice = Number(priceDzd);
    const parsedOrig = originalPriceDzd ? Number(originalPriceDzd) : undefined;
    const parsedStock = Math.max(0, Math.floor(Number(stock) || 0));

    if (!titleAr.trim()) {
      setFormError(
        formType === 'service'
          ? txt(
              'يرجى إدخال اسم الخدمة بالعربية.',
              'Arabic service title is required.',
              'Le titre du service en arabe est requis.'
            )
          : txt(
              'يرجى إدخال اسم المنتج بالعربية.',
              'Arabic product title is required.',
              'Le nom du produit en arabe est requis.'
            )
      );
      return;
    }

    if (Number.isNaN(parsedPrice) || parsedPrice <= 0) {
      setFormError(
        txt(
          'يرجى إدخال سعر صحيح بالدينار الجزائري (DZD).',
          'Please enter a valid DZD price.',
          'Veuillez saisir un prix valide en DZD.'
        )
      );
      return;
    }

    const startsAtMs = offerStartsAt ? new Date(offerStartsAt).getTime() : null;
    const endsAtMs = offerEndsAt ? new Date(offerEndsAt).getTime() : null;
    if (
      isSpecialOffer &&
      ((startsAtMs === null) !== (endsAtMs === null) ||
        (startsAtMs !== null &&
          endsAtMs !== null &&
          (!Number.isFinite(startsAtMs) ||
            !Number.isFinite(endsAtMs) ||
            startsAtMs >= endsAtMs)))
    ) {
      setFormError(
        txt(
          'أدخل تاريخي بداية ونهاية صحيحين، ويجب أن تكون النهاية بعد البداية.',
          'Enter both valid offer dates; the end must be after the start.',
          'Saisissez les deux dates valides ; la fin doit être après le début.'
        )
      );
      return;
    }

    setSubmitting(true);
    try {
      const payload: NewListingInput = {
        type: formType,
        titleAr: titleAr.trim(),
        titleEn: titleEn.trim() || titleAr.trim(),
        descriptionAr: descriptionAr.trim(),
        descriptionEn: descriptionEn.trim() || descriptionAr.trim(),
        categoryId,
        priceDzd: parsedPrice,
        originalPriceDzd: parsedOrig,
        stock: parsedStock,
        isSpecialOffer,
        offerStartsAt:
          isSpecialOffer && offerStartsAt ? new Date(offerStartsAt).toISOString() : null,
        offerEndsAt:
          isSpecialOffer && offerEndsAt ? new Date(offerEndsAt).toISOString() : null,
        imageUrl: imageUrl.trim() || undefined,
        isActive: isListingActive,
        ...(formType === 'service'
          ? {
              serviceMode,
              durationLabel: durationLabel.trim(),
            }
          : {}),
      };

      if (editingListing) {
        const res = await updateMerchantListing(editingListing.id, payload);
        if (!res.ok) {
          setFormError(res.error || 'Update failed');
          return;
        }
      } else {
        const ok = await addMerchantListing(payload);
        if (!ok) {
          setFormError(
            txt(
              'تعذر حفظ الإدراج في قاعدة البيانات.',
              'Could not publish listing.',
              'Impossible de publier l’annonce.'
            )
          );
          return;
        }
      }

      onCloseForm();
    } finally {
      setSubmitting(false);
    }
  };

  // Inline patch helper (for fast price/stock/visibility updates saved immediately to Supabase)
  const patchListing = async (
    item: Listing,
    patch: Partial<{
      priceDzd: number;
      originalPriceDzd: number | undefined;
      stock: number;
      isActive: boolean;
    }>
  ) => {
    setQuickSavingId(item.id);
    try {
      await updateMerchantListing(item.id, {
        type: item.type,
        titleAr: item.titleAr,
        titleEn: item.titleEn,
        descriptionAr: item.descriptionAr,
        descriptionEn: item.descriptionEn,
        categoryId: item.categoryId,
        priceDzd: patch.priceDzd ?? item.priceDzd,
        originalPriceDzd:
          'originalPriceDzd' in patch ? patch.originalPriceDzd : item.originalPriceDzd,
        stock: patch.stock ?? item.stock,
        isSpecialOffer: item.isSpecialOffer,
        imageUrl: item.imageUrl,
        isActive: patch.isActive ?? item.isActive,
        ...(item.type === 'service'
          ? {
              serviceMode: item.serviceMode ?? 'on_site',
              durationLabel: item.durationLabel ?? '',
            }
          : {}),
      });
    } finally {
      setQuickSavingId(null);
    }
  };

  const startQuickEdit = (item: Listing) => {
    setQuickEditId(item.id);
    setQuickPrice(String(item.priceDzd));
    setQuickOrigPrice(item.originalPriceDzd ? String(item.originalPriceDzd) : '');
    setQuickStock(String(item.stock));
  };

  const saveQuickEdit = async (item: Listing) => {
    const parsedPrice = Number(quickPrice);
    const parsedOrig = quickOrigPrice.trim() ? Number(quickOrigPrice) : undefined;
    const parsedStock = Math.max(0, Math.floor(Number(quickStock) || 0));
    if (Number.isNaN(parsedPrice) || parsedPrice <= 0) return;

    await patchListing(item, {
      priceDzd: parsedPrice,
      originalPriceDzd: parsedOrig && parsedOrig > parsedPrice ? parsedOrig : undefined,
      stock: parsedStock,
    });
    setQuickEditId(null);
  };

  const isServiceForm = formType === 'service';

  return (
    <div className="space-y-5">
      {/* Header & Type Tabs + Separate Product / Service Add Buttons */}
      <div className="bg-white border border-[#E2E7E4] rounded-2xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                ['all', labels.allTypes, storeListings.length],
                ['product', labels.productsOnly, productsCount],
                ['service', labels.servicesOnly, servicesCount],
              ] as const
            ).map(([key, label, count]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTypeFilter(key)}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  typeFilter === key
                    ? 'bg-[#0B3B2C] text-white'
                    : 'bg-[#FAFBF9] border border-[#E2E7E4] text-[#52635B] hover:text-[#111C17]'
                }`}
              >
                {label} <span className="tabular-nums opacity-80">({count})</span>
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAdd('product')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] text-white text-xs sm:text-sm font-semibold whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{txt('إضافة منتج', 'Add Product', 'Ajouter un produit')}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenAdd('service')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-[#C59B38] hover:bg-[#AD862A] text-[#111C17] text-xs sm:text-sm font-bold whitespace-nowrap cursor-pointer"
            >
              <Wrench className="w-4 h-4" />
              <span>{txt('إضافة خدمة', 'Add Service', 'Ajouter un service')}</span>
            </button>
          </div>
        </div>

        {/* Search, Category & Stock Filters */}
        <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-[#E2E7E4]">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-4 h-4 text-[#52635B] absolute top-1/2 -translate-y-1/2 start-3" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={txt(
                'ابحث في منتجات وخدمات متجرك...',
                'Search your products and services...',
                'Rechercher vos produits et services...'
              )}
              className="w-full h-10 ps-9 pe-3 rounded-lg border border-[#E2E7E4] text-sm focus:outline-none focus:border-[#0B3B2C]"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-10 px-3 rounded-lg border border-[#E2E7E4] bg-white text-xs sm:text-sm"
          >
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {getCategoryLabel(c, language)}
              </option>
            ))}
          </select>

          <select
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value as StockFilter)}
            className="h-10 px-3 rounded-lg border border-[#E2E7E4] bg-white text-xs sm:text-sm"
          >
            <option value="all">
              {txt('كل حالات المخزون', 'All Stock States', 'Tous les stocks')}
            </option>
            <option value="low">
              {txt('كمية منخفضة (≤ 5)', 'Low Stock (≤ 5)', 'Stock faible (≤ 5)')}
            </option>
            <option value="out">{labels.outOfStock}</option>
            <option value="hidden">{txt('مخفي من السوق', 'Hidden', 'Masqués')}</option>
          </select>
        </div>
      </div>

      {/* Add / Edit Product or Service Form */}
      {formVisible && (
        <form
          onSubmit={(e) => void handleFormSubmit(e)}
          className="bg-white border border-[#0B3B2C]/30 rounded-2xl p-6 sm:p-7 space-y-5 shadow-sm"
        >
          <div className="flex items-center justify-between gap-3 border-b border-[#E2E7E4] pb-4">
            <div className="flex items-center gap-2.5">
              {isServiceForm ? (
                <Wrench className="w-5 h-5 text-[#8E6B16]" />
              ) : (
                <Package className="w-5 h-5 text-[#0B3B2C]" />
              )}
              <h2 className="text-lg font-bold text-[#111C17]">
                {editingListing
                  ? isServiceForm
                    ? txt('تعديل بيانات الخدمة', 'Edit Service', 'Modifier le service')
                    : txt('تعديل بيانات المنتج', 'Edit Product', 'Modifier le produit')
                  : isServiceForm
                    ? txt(
                        'إضافة خدمة جديدة لمتجرك',
                        'Add New Service to Your Store',
                        'Ajouter un nouveau service'
                      )
                    : txt(
                        'إضافة منتج جديد لمتجرك',
                        'Add New Product to Your Store',
                        'Ajouter un nouveau produit'
                      )}
              </h2>
            </div>

            <button
              type="button"
              onClick={onCloseForm}
              className="p-1.5 rounded-lg text-[#52635B] hover:bg-[#FAFBF9] cursor-pointer"
              aria-label={txt('إغلاق', 'Close', 'Fermer')}
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {formError && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800">
              {formError}
            </div>
          )}

          {/* Image Upload via Supabase Storage */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-[#111C17]">
              {isServiceForm
                ? txt(
                    'صورة الخدمة (رفع عبر Supabase Storage)',
                    'Service Image (Supabase Storage)',
                    'Image du service (Supabase Storage)'
                  )
                : txt(
                    'صورة المنتج (رفع عبر Supabase Storage)',
                    'Product Image (Supabase Storage)',
                    'Image du produit (Supabase Storage)'
                  )}
            </label>
            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="w-32 aspect-[4/3] rounded-xl overflow-hidden border border-[#E2E7E4] bg-[#F3F5F2] shrink-0">
                <ProductVisual
                  imageUrl={imageUrl || undefined}
                  illustrationKey={isServiceForm ? 'solar' : 'textile'}
                  alt={titleAr || store.nameAr}
                />
              </div>

              <div className="space-y-2 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#0B3B2C] text-[#0B3B2C] hover:bg-[#EBF3EF] text-xs sm:text-sm font-semibold cursor-pointer">
                    {uploadingImage ? (
                      <Upload className="w-4 h-4 animate-bounce" />
                    ) : (
                      <ImagePlus className="w-4 h-4" />
                    )}
                    <span>
                      {uploadingImage
                        ? txt('جاري رفع الصورة...', 'Uploading...', 'Téléchargement...')
                        : txt('اختر صورة من جهازك', 'Upload Image', 'Choisir une image')}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      disabled={uploadingImage}
                      onChange={(e) => void handleImageFileSelect(e)}
                      className="sr-only"
                    />
                  </label>

                  {imageUrl && (
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="px-3 py-2 rounded-lg border border-[#E2E7E4] text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                    >
                      {txt('إزالة الصورة', 'Remove Image', 'Supprimer l’image')}
                    </button>
                  )}
                </div>
                <p className="text-xs text-[#52635B]">
                  {txt(
                    'يدعم JPG, PNG, WEBP بحد أقصى 5 ميغابايت. تُحفظ الصور في حزمة hanouti-products.',
                    'Supports JPG, PNG, WEBP up to 5 MB stored in hanouti-products.',
                    'Formats JPG, PNG, WEBP (max 5 Mo) enregistrés dans hanouti-products.'
                  )}
                </p>
                {imageUploadError && (
                  <p className="text-xs text-red-700 font-medium">{imageUploadError}</p>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">{labels.listingType}</label>
              <select
                value={formType}
                disabled={Boolean(editingListing)}
                onChange={(e) => handleFormTypeChange(e.target.value as ListingType)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm bg-white disabled:opacity-60"
              >
                <option value="product">{labels.productsOnly}</option>
                <option value="service">{labels.servicesOnly}</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">{labels.storeCategory}</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm bg-white"
              >
                {availableFormCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {getCategoryLabel(c, language)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {isServiceForm
                  ? txt(
                      'اسم الخدمة (بالعربية)',
                      'Service Title (Arabic)',
                      'Nom du service (Arabe)'
                    )
                  : labels.titleAr}
              </label>
              <input
                type="text"
                required
                value={titleAr}
                onChange={(e) => setTitleAr(e.target.value)}
                placeholder={
                  isServiceForm
                    ? txt(
                        'مثال: صيانة المكيفات والتبريد المنزلي',
                        'e.g. Home AC Maintenance',
                        'Ex : Entretien climatisation'
                      )
                    : txt(
                        'مثال: زيت زيتون بكر ممتاز الشلف',
                        'e.g. Chlef Extra Virgin Olive Oil',
                        'Ex : Huile d’olive vierge de Chlef'
                      )
                }
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {labels.titleEn} ({txt('اختياري', 'optional', 'optionnel')})
              </label>
              <input
                type="text"
                value={titleEn}
                onChange={(e) => setTitleEn(e.target.value)}
                placeholder={
                  isServiceForm ? 'Nom du service / Service title' : 'Nom du produit / Product title'
                }
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>
          </div>

          {/* Pricing in DZD + Stock / Available Slots */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {isServiceForm
                  ? txt('سعر الخدمة (دج)', 'Service Price (DZD)', 'Tarif du service (DZD)')
                  : labels.priceDzd}
              </label>
              <input
                type="number"
                required
                min={1}
                value={priceDzd}
                onChange={(e) => setPriceDzd(e.target.value)}
                placeholder="2500"
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {labels.originalPriceDzd}
              </label>
              <input
                type="number"
                min={0}
                value={originalPriceDzd}
                onChange={(e) => setOriginalPriceDzd(e.target.value)}
                placeholder="3000"
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm font-mono-tabular"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {isServiceForm
                  ? txt(
                      'المواعيد / الحجوزات المتاحة',
                      'Available Booking Slots',
                      'Créneaux disponibles'
                    )
                  : labels.stockQty}
              </label>
              <input
                type="number"
                required
                min={0}
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm font-mono-tabular"
              />
            </div>
          </div>

          {/* Service-specific fields: Service Mode & Duration */}
          {isServiceForm && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-[#FAFBF9] border border-[#E2E7E4]">
              <div>
                <label className="block text-xs font-semibold mb-1.5 text-[#0B3B2C]">
                  {txt('طريقة تقديم الخدمة', 'Service Delivery Mode', 'Mode de prestation')}
                </label>
                <select
                  value={serviceMode}
                  onChange={(e) => setServiceMode(e.target.value as ServiceMode)}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm bg-white"
                >
                  {SERVICE_MODES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {getLocalizedText(language, m.nameAr, m.nameEn, m.nameFr)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5 text-[#0B3B2C]">
                  {txt(
                    'المدة التقديرية للخدمة',
                    'Estimated Duration',
                    'Durée estimée (optionnel)'
                  )}
                </label>
                <input
                  type="text"
                  value={durationLabel}
                  onChange={(e) => setDurationLabel(e.target.value)}
                  placeholder={txt(
                    'مثال: ساعتان · نفس اليوم',
                    'e.g. 2 hours · Same day',
                    'Ex : 2 heures · Même jour'
                  )}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm bg-white"
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {isServiceForm
                  ? txt('وصف الخدمة (بالعربية)', 'Service Description (Arabic)', 'Description (Arabe)')
                  : txt('وصف المنتج (بالعربية)', 'Product Description (Arabic)', 'Description (Arabe)')}
              </label>
              <textarea
                rows={3}
                required
                value={descriptionAr}
                onChange={(e) => setDescriptionAr(e.target.value)}
                className="w-full p-3 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                {txt(
                  'الوصف (بالفرنسية / الإنجليزية - اختياري)',
                  'Description (French / English - optional)',
                  'Description (Français / Anglais - optionnel)'
                )}
              </label>
              <textarea
                rows={3}
                value={descriptionEn}
                onChange={(e) => setDescriptionEn(e.target.value)}
                className="w-full p-3 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6">
            <label className="inline-flex items-center gap-2 text-sm font-medium text-[#111C17] cursor-pointer">
              <input
                type="checkbox"
                checked={isSpecialOffer}
                onChange={(e) => setIsSpecialOffer(e.target.checked)}
                className="w-4 h-4 accent-[#0B3B2C]"
              />
              <span>{labels.specialOfferFlag}</span>
            </label>

            <label className="inline-flex items-center gap-2 text-sm font-medium text-[#111C17] cursor-pointer">
              <input
                type="checkbox"
                checked={isListingActive}
                onChange={(e) => setIsListingActive(e.target.checked)}
                className="w-4 h-4 accent-[#0B3B2C]"
              />
              <span>
                {txt(
                  'متاح للعرض في السوق',
                  'Active & visible in marketplace',
                  'Actif et visible sur le marché'
                )}
              </span>
            </label>
          </div>

          {isSpecialOffer && (
            <div className="space-y-3 rounded-xl border border-[#E2E7E4] bg-[#FAFBF9] p-4">
              <p className="text-sm text-[#52635B]">
                {txt(
                  'يمكن ترك التاريخين فارغين لعرض العرض دون موعد. الجدولة تتحكم بظهور العرض فقط ولا تغيّر السعر تلقائياً.',
                  'Leave both dates empty for an ongoing offer. Scheduling controls offer visibility only and never changes the price automatically.',
                  'Laissez les deux dates vides pour une offre continue. La programmation contrôle uniquement sa visibilité, sans modifier le prix.'
                )}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block text-xs font-semibold">
                  {txt('بداية العرض', 'Offer starts', 'Début de l’offre')}
                  <input
                    type="datetime-local"
                    value={offerStartsAt}
                    onChange={(event) => setOfferStartsAt(event.target.value)}
                    className="mt-1 h-11 w-full rounded-lg border border-[#E2E7E4] px-3 text-sm"
                  />
                </label>
                <label className="block text-xs font-semibold">
                  {txt('نهاية العرض', 'Offer ends', 'Fin de l’offre')}
                  <input
                    type="datetime-local"
                    value={offerEndsAt}
                    min={offerStartsAt || undefined}
                    onChange={(event) => setOfferEndsAt(event.target.value)}
                    className="mt-1 h-11 w-full rounded-lg border border-[#E2E7E4] px-3 text-sm"
                  />
                </label>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center gap-3 pt-2">
            <button
              type="submit"
              disabled={submitting || uploadingImage}
              className="px-6 py-2.5 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {submitting
                ? txt('جاري الحفظ...', 'Saving...', 'Enregistrement...')
                : editingListing
                  ? txt('حفظ التعديلات', 'Save Changes', 'Enregistrer')
                  : labels.saveListing}
            </button>
            <button
              type="button"
              onClick={onCloseForm}
              className="px-5 py-2.5 rounded-lg border border-[#E2E7E4] text-sm font-medium text-[#52635B] hover:text-[#111C17] cursor-pointer"
            >
              {txt('إلغاء', 'Cancel', 'Annuler')}
            </button>
          </div>
        </form>
      )}

      {/* Listings Table / Cards with Inline Price & Stock Controls */}
      <div className="bg-white border border-[#E2E7E4] rounded-2xl overflow-hidden">
        {filteredListings.length === 0 ? (
          <div className="p-10 text-center space-y-3">
            <p className="text-sm text-[#52635B]">
              {storeListings.length === 0
                ? txt(
                    'لا توجد منتجات أو خدمات في متجرك بعد.',
                    'No products or services published in your store yet.',
                    'Aucun produit ou service publié dans votre boutique.'
                  )
                : txt(
                    'لا توجد عناصر تطابق معايير البحث الحالية.',
                    'No items match the current search or filter.',
                    'Aucun élément ne correspond aux filtres actuels.'
                  )}
            </p>
            {storeListings.length === 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => onOpenAdd('product')}
                  className="px-4 py-2 rounded-lg bg-[#0B3B2C] text-white text-xs font-semibold cursor-pointer"
                >
                  {txt('أضف أول منتج', 'Add First Product', 'Ajouter un produit')}
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAdd('service')}
                  className="px-4 py-2 rounded-lg bg-[#C59B38] text-[#111C17] text-xs font-bold cursor-pointer"
                >
                  {txt('أضف أول خدمة', 'Add First Service', 'Ajouter un service')}
                </button>
              </div>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[#E2E7E4]">
            {filteredListings.map((item) => {
              const category = categories.find((c) => c.id === item.categoryId);
              const isConfirming = confirmDeleteId === item.id;
              const isQuickEditing = quickEditId === item.id;
              const isBusy = quickSavingId === item.id;
              const isService = item.type === 'service';

              return (
                <div
                  key={item.id}
                  className="p-4 sm:p-5 space-y-3 hover:bg-[#FAFBF9]/60 transition-colors"
                >
                  <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {/* Left: Thumbnail + Metadata */}
                    <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                      <div className="w-20 aspect-[4/3] rounded-lg overflow-hidden border border-[#E2E7E4] bg-[#F3F5F2] shrink-0">
                        <ProductVisual
                          imageUrl={item.imageUrl}
                          illustrationKey={item.illustrationKey}
                          alt={getLocalizedText(language, item.titleAr, item.titleEn, item.titleEn)}
                        />
                      </div>

                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-[#52635B]">
                          <span
                            className={`font-semibold ${
                              isService ? 'text-[#8E6B16]' : 'text-[#0B3B2C]'
                            }`}
                          >
                            {isService ? labels.servicesOnly : labels.productsOnly}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{category ? getCategoryLabel(category, language) : item.categoryId}</span>
                          {isService && item.serviceMode && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span>{getServiceModeLabel(item.serviceMode, language)}</span>
                            </>
                          )}
                          {isService && item.durationLabel && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3" />
                                {item.durationLabel}
                              </span>
                            </>
                          )}
                          {!item.isActive && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="text-[#8E6B16] font-semibold">
                                {txt('مخفي', 'Hidden', 'Masqué')}
                              </span>
                            </>
                          )}
                        </div>

                        <button
                          type="button"
                          onClick={() => navigateTo('product', { listingId: item.id })}
                          className="text-sm sm:text-base font-semibold text-[#111C17] hover:text-[#0B3B2C] text-start truncate block max-w-full cursor-pointer"
                        >
                          {getLocalizedText(language, item.titleAr, item.titleEn, item.titleEn)}
                        </button>
                      </div>
                    </div>

                    {/* Right: DZD Price, Stock Stepper, Visibility & Edit/Delete */}
                    <div className="flex flex-wrap items-center justify-between lg:justify-end gap-3 shrink-0">
                      {/* Quick Stock Stepper */}
                      <div className="inline-flex items-center gap-1.5 border border-[#E2E7E4] rounded-lg px-2 py-1 bg-white">
                        <button
                          type="button"
                          disabled={isBusy || item.stock <= 0}
                          onClick={() =>
                            void patchListing(item, { stock: Math.max(0, item.stock - 1) })
                          }
                          aria-label={txt('إنقاص الكمية', 'Decrease stock', 'Réduire le stock')}
                          className="p-1 rounded hover:bg-[#FAFBF9] disabled:opacity-40 text-[#52635B] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>

                        <span
                          className={`text-xs font-semibold tabular-nums px-1.5 ${
                            item.stock === 0
                              ? 'text-red-700'
                              : item.stock <= 5
                                ? 'text-[#8E6B16]'
                                : 'text-[#0B3B2C]'
                          }`}
                        >
                          {item.stock === 0
                            ? labels.outOfStock
                            : isService
                              ? `${item.stock} ${txt('مواعيد', 'slots', 'créneaux')}`
                              : `${item.stock} ${labels.inStock}`}
                        </span>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void patchListing(item, { stock: item.stock + 1 })}
                          aria-label={txt('زيادة الكمية', 'Increase stock', 'Augmenter le stock')}
                          className="p-1 rounded hover:bg-[#FAFBF9] disabled:opacity-40 text-[#0B3B2C] cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Price Display */}
                      <div className="text-end min-w-[90px]">
                        <div className="font-bold text-sm sm:text-base text-[#0B3B2C] tabular-nums">
                          {formatDzd(item.priceDzd, language)}
                        </div>
                        {item.originalPriceDzd && item.originalPriceDzd > item.priceDzd && (
                          <div className="text-xs text-[#52635B] line-through tabular-nums">
                            {formatDzd(item.originalPriceDzd, language)}
                          </div>
                        )}
                      </div>

                      {isConfirming ? (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              void deleteMerchantListing(item.id);
                              setConfirmDeleteId(null);
                            }}
                            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
                          >
                            {txt('تأكيد الحذف', 'Confirm', 'Confirmer')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#E2E7E4] text-xs font-medium text-[#52635B] cursor-pointer"
                          >
                            {txt('إلغاء', 'Cancel', 'Annuler')}
                          </button>
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void patchListing(item, { isActive: !item.isActive })}
                            title={
                              item.isActive
                                ? txt('إخفاء من السوق', 'Hide from market', 'Masquer')
                                : txt('إظهار في السوق', 'Show in market', 'Afficher')
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] text-xs font-medium text-[#52635B] hover:text-[#0B3B2C] cursor-pointer"
                          >
                            {item.isActive ? (
                              <Eye className="w-3.5 h-3.5 text-[#0B3B2C]" />
                            ) : (
                              <EyeOff className="w-3.5 h-3.5 text-[#8E6B16]" />
                            )}
                            <span>
                              {item.isActive
                                ? txt('ظاهر', 'Visible', 'Visible')
                                : txt('مخفي', 'Hidden', 'Masqué')}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              isQuickEditing ? setQuickEditId(null) : startQuickEdit(item)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E7E4] hover:border-[#C59B38] text-xs font-semibold text-[#8E6B16] cursor-pointer"
                          >
                            <span>{txt('سعر/مخزون', 'Price/Stock', 'Prix/Stock')}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenEdit(item)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] text-xs font-semibold text-[#0B3B2C] cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                            <span>{txt('تعديل', 'Edit', 'Modifier')}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E2E7E4] hover:bg-red-50 text-xs font-semibold text-red-700 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>{labels.deleteLabel}</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Inline Quick Price (DZD) & Stock Editor Row */}
                  {isQuickEditing && (
                    <div className="p-3.5 rounded-xl bg-[#FAFBF9] border border-[#C59B38]/40 flex flex-wrap items-end gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-[#52635B] mb-1">
                          {labels.priceDzd}
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={quickPrice}
                          onChange={(e) => setQuickPrice(e.target.value)}
                          className="w-32 h-9 px-2.5 rounded-lg border border-[#E2E7E4] bg-white text-xs font-mono-tabular"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[#52635B] mb-1">
                          {labels.originalPriceDzd}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={quickOrigPrice}
                          onChange={(e) => setQuickOrigPrice(e.target.value)}
                          placeholder="—"
                          className="w-32 h-9 px-2.5 rounded-lg border border-[#E2E7E4] bg-white text-xs font-mono-tabular"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-semibold text-[#52635B] mb-1">
                          {isService
                            ? txt('المواعيد المتاحة', 'Slots', 'Créneaux')
                            : labels.stockQty}
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={quickStock}
                          onChange={(e) => setQuickStock(e.target.value)}
                          className="w-28 h-9 px-2.5 rounded-lg border border-[#E2E7E4] bg-white text-xs font-mono-tabular"
                        />
                      </div>

                      <div className="flex items-center gap-2 ms-auto">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void saveQuickEdit(item)}
                          className="inline-flex items-center gap-1 px-3.5 h-9 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-60 text-white text-xs font-semibold cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>{txt('حفظ السريع', 'Quick Save', 'Enregistrer')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setQuickEditId(null)}
                          className="px-3 h-9 rounded-lg border border-[#E2E7E4] bg-white text-xs font-medium text-[#52635B] cursor-pointer"
                        >
                          {txt('إلغاء', 'Cancel', 'Annuler')}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
