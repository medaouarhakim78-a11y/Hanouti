import React, { useEffect, useState } from 'react';
import { ExternalLink, ImagePlus } from 'lucide-react';
import {
  CHLEF_COMMUNES,
  getCategoryLabel,
  getCommuneLabel,
  getLocalizedText,
  getWilayaLabel,
  WILAYAS,
} from '../../i18n/translations';
import type { ActivePage, GeoCoordinates, Language, Store } from '../../types/marketplace';
import { type ActionResult, type UpdateStoreInput, useMarketplace } from '../../context/MarketplaceContext';
import { formatCoordPair, getCommuneFallbackCoords, isValidCoordinates } from '../../utils/geo';
import { LeafletLocationPicker } from '../maps/LazyMaps';
import { ProductVisual } from '../ProductVisual';

interface MerchantStoreTabProps {
  language: Language;
  store: Store;
  storeStatusLabel: string;
  verificationLabel: string;
  labels: {
    storeNameAr: string;
    storeNameEn: string;
    storeCategory: string;
    phone: string;
    wilaya: string;
    commune: string;
    address: string;
  };
  uploadProductImage: (file: File) => Promise<{ url?: string; error?: string }>;
  updateMerchantStore: (input: UpdateStoreInput) => Promise<ActionResult>;
  navigateTo: (page: ActivePage, options?: { storeId?: string }) => void;
}

export const MerchantStoreTab: React.FC<MerchantStoreTabProps> = ({
  language,
  store,
  storeStatusLabel,
  verificationLabel,
  labels,
  uploadProductImage,
  updateMerchantStore,
  navigateTo,
}) => {
  const { categories } = useMarketplace();
  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);

  const [storeNameAr, setStoreNameAr] = useState(store.nameAr);
  const [storeNameEn, setStoreNameEn] = useState(store.nameEn);
  const [storeCategoryId, setStoreCategoryId] = useState(store.categoryId || 'produce');
  const [storePhone, setStorePhone] = useState(store.phone || '');
  const [storeWilaya, setStoreWilaya] = useState(store.wilaya || '02 - الشلف');
  const [storeCommune, setStoreCommune] = useState(store.commune || 'الشلف وسط');
  const [storeAddress, setStoreAddress] = useState(store.address || '');
  const [storeDescAr, setStoreDescAr] = useState(store.descriptionAr || '');
  const [storeDescEn, setStoreDescEn] = useState(store.descriptionEn || '');
  const [storeIsActive, setStoreIsActive] = useState(store.isActive !== false);
  const [storeCoverImage, setStoreCoverImage] = useState(store.coverImage || '');
  const [storeCoords, setStoreCoords] = useState<GeoCoordinates | null>(
    typeof store.latitude === 'number' && typeof store.longitude === 'number'
      ? { lat: store.latitude, lng: store.longitude }
      : null
  );
  const [uploadingCover, setUploadingCover] = useState(false);
  const [storeFormMsg, setStoreFormMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const [savingStore, setSavingStore] = useState(false);

  useEffect(() => {
    setStoreNameAr(store.nameAr);
    setStoreNameEn(store.nameEn);
    setStoreCategoryId(store.categoryId || 'produce');
    setStorePhone(store.phone || '');
    setStoreWilaya(store.wilaya || '02 - الشلف');
    setStoreCommune(store.commune || 'الشلف وسط');
    setStoreAddress(store.address || '');
    setStoreDescAr(store.descriptionAr || '');
    setStoreDescEn(store.descriptionEn || '');
    setStoreIsActive(store.isActive !== false);
    setStoreCoverImage(store.coverImage || '');
    if (typeof store.latitude === 'number' && typeof store.longitude === 'number') {
      setStoreCoords({ lat: store.latitude, lng: store.longitude });
    } else {
      setStoreCoords(null);
    }
  }, [store]);

  const handleCoverFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setStoreFormMsg(null);
    setUploadingCover(true);
    try {
      const res = await uploadProductImage(file);
      if (res.url) {
        setStoreCoverImage(res.url);
      } else {
        setStoreFormMsg({
          type: 'err',
          text:
            res.error ||
            txt(
              'تعذر رفع صورة المتجر.',
              'Failed to upload store cover image.',
              'Échec du téléchargement de la couverture.'
            ),
        });
      }
    } finally {
      setUploadingCover(false);
    }
  };

  const handleStoreSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStoreFormMsg(null);
    if (!storeNameAr.trim()) {
      setStoreFormMsg({
        type: 'err',
        text: txt(
          'اسم المتجر بالعربية مطلوب.',
          'Arabic store name is required.',
          'Le nom arabe de la boutique est requis.'
        ),
      });
      return;
    }

    setSavingStore(true);
    try {
      const res = await updateMerchantStore({
        nameAr: storeNameAr,
        nameEn: storeNameEn || storeNameAr,
        descriptionAr: storeDescAr,
        descriptionEn: storeDescEn || storeDescAr,
        categoryId: storeCategoryId,
        wilaya: storeWilaya,
        commune: storeCommune,
        address: storeAddress,
        phone: storePhone,
        isActive: storeIsActive,
        coverImage: storeCoverImage,
        latitude: storeCoords?.lat ?? null,
        longitude: storeCoords?.lng ?? null,
      });

      if (res.ok) {
        setStoreFormMsg({
          type: 'ok',
          text: txt(
            'تم حفظ إعدادات المتجر وموقع GPS في Supabase بنجاح.',
            'Store settings and GPS location saved to Supabase.',
            'Paramètres et position GPS enregistrés dans Supabase.'
          ),
        });
      } else {
        setStoreFormMsg({
          type: 'err',
          text:
            res.error ||
            txt('تعذر تحديث المتجر.', 'Failed to update store.', 'Échec de la mise à jour.'),
        });
      }
    } finally {
      setSavingStore(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Store Status Card */}
      <section className="bg-white border border-[#E2E7E4] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="text-xs font-semibold text-[#8E6B16]">
            {txt('حالة المتجر الحالية', 'Current Store Status', 'Statut de la boutique')}
          </div>
          <div className="text-lg font-bold text-[#111C17]">
            {storeStatusLabel} · {verificationLabel}
          </div>
          <div className="text-xs sm:text-sm text-[#52635B] tabular-nums">
            {store.reviewCount > 0
              ? txt(
                  `التقييم العام: ${store.rating.toFixed(1)} / 5.0 (${store.reviewCount} تقييم) · ${getCommuneLabel(
                    store.commune,
                    language
                  )}`,
                  `Rating: ${store.rating.toFixed(1)} / 5.0 (${store.reviewCount} reviews)`,
                  `Note : ${store.rating.toFixed(1)} / 5.0 (${store.reviewCount} avis)`
                )
              : txt(
                  `لا توجد تقييمات بعد · ${getCommuneLabel(store.commune, language)}`,
                  'No reviews yet',
                  'Aucun avis pour le moment'
                )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigateTo('storefront', { storeId: store.id })}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] text-xs sm:text-sm font-semibold text-[#0B3B2C] shrink-0 cursor-pointer"
        >
          <ExternalLink className="w-4 h-4" />
          <span>{txt('معاينة واجهة المتجر', 'Preview Storefront', 'Voir la boutique')}</span>
        </button>
      </section>

      {/* Store Settings Form */}
      <form
        onSubmit={(e) => void handleStoreSubmit(e)}
        className="bg-white border border-[#E2E7E4] rounded-2xl p-6 sm:p-8 space-y-5"
      >
        <h2 className="text-lg font-bold text-[#111C17]">
          {txt(
            'إعدادات المتجر ومعلومات الاتصال والموقع',
            'Store Profile, Contact & GPS Details',
            'Profil, contact et localisation GPS'
          )}
        </h2>

        {storeFormMsg && (
          <div
            className={`p-3.5 rounded-xl border text-xs sm:text-sm ${
              storeFormMsg.type === 'ok'
                ? 'bg-[#EBF3EF] border-[#0B3B2C]/25 text-[#0B3B2C]'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {storeFormMsg.text}
          </div>
        )}

        {/* Store Cover Upload */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-[#111C17]">
            {txt('صورة واجهة المتجر', 'Storefront Cover Image', 'Image de couverture')}
          </label>
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="w-36 aspect-[4/3] rounded-xl overflow-hidden border border-[#E2E7E4] bg-[#F3F5F2] shrink-0">
              <ProductVisual imageUrl={storeCoverImage || undefined} alt={storeNameAr} />
            </div>
            <div className="space-y-2">
              <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#0B3B2C] text-[#0B3B2C] hover:bg-[#EBF3EF] text-xs sm:text-sm font-semibold cursor-pointer">
                <ImagePlus className="w-4 h-4" />
                <span>
                  {uploadingCover
                    ? txt('جاري الرفع...', 'Uploading...', 'Téléchargement...')
                    : txt('تغيير صورة المتجر', 'Change Store Cover', 'Changer l’image')}
                </span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  disabled={uploadingCover}
                  onChange={(e) => void handleCoverFileSelect(e)}
                  className="sr-only"
                />
              </label>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">{labels.storeNameAr}</label>
            <input
              type="text"
              required
              value={storeNameAr}
              onChange={(e) => setStoreNameAr(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">{labels.storeNameEn}</label>
            <input
              type="text"
              value={storeNameEn}
              onChange={(e) => setStoreNameEn(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">{labels.storeCategory}</label>
            <select
              value={storeCategoryId}
              onChange={(e) => setStoreCategoryId(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm bg-white"
            >
              {categories.filter((c) => c.id !== 'all').map((c) => (
                <option key={c.id} value={c.id}>
                  {getCategoryLabel(c, language)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">{labels.phone}</label>
            <input
              type="tel"
              required
              value={storePhone}
              onChange={(e) => setStorePhone(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm font-mono-tabular"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">{labels.wilaya}</label>
            <select
              value={storeWilaya}
              onChange={(e) => setStoreWilaya(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm bg-white"
            >
              {WILAYAS.map((w) => (
                <option key={w.id} value={w.nameAr}>
                  {getWilayaLabel(w.nameAr, language)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">{labels.commune}</label>
            <select
              value={storeCommune}
              onChange={(e) => setStoreCommune(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm bg-white"
            >
              {CHLEF_COMMUNES.map((c) => (
                <option key={c.id} value={c.nameAr}>
                  {getCommuneLabel(c.nameAr, language)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">{labels.address}</label>
            <input
              type="text"
              required
              value={storeAddress}
              onChange={(e) => setStoreAddress(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
            />
          </div>
        </div>

        {/* Store GPS Location Section */}
        <div className="p-4 sm:p-5 rounded-xl bg-[#FAFBF9] border border-[#E2E7E4] space-y-4">
          <LeafletLocationPicker
            language={language}
            value={storeCoords}
            onChange={(coords) => setStoreCoords(coords)}
            onClear={() => setStoreCoords(null)}
            fallbackCenter={getCommuneFallbackCoords(storeCommune)}
            pinKind="store"
            pinLabel={storeNameAr || store.nameAr}
            heightClass="h-64 sm:h-72"
            title={txt(
              'موقع متجري على الخريطة (GPS)',
              'My Store Location (GPS)',
              'Position de ma boutique (GPS)'
            )}
            subtitle={txt(
              'حدّد موقع محلك لكي يظهر في قسم "قريب منك" ويحسب المسافة للزبائن بدقة.',
              'Set your store pin so nearby Chlef customers can discover you and calculate distance.',
              'Placez le repère de votre boutique pour les clients proches à Chlef.'
            )}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="bg-white border border-[#E2E7E4] rounded-lg px-3 py-2 flex items-center justify-between">
              <span className="text-[#52635B]">{txt('خط العرض (Latitude)', 'Latitude', 'Latitude')}</span>
              <span className="font-mono-tabular font-semibold text-[#111C17]">
                {isValidCoordinates(storeCoords) ? storeCoords.lat.toFixed(6) : '—'}
              </span>
            </div>
            <div className="bg-white border border-[#E2E7E4] rounded-lg px-3 py-2 flex items-center justify-between">
              <span className="text-[#52635B]">{txt('خط الطول (Longitude)', 'Longitude', 'Longitude')}</span>
              <span className="font-mono-tabular font-semibold text-[#111C17]">
                {isValidCoordinates(storeCoords) ? storeCoords.lng.toFixed(6) : '—'}
              </span>
            </div>
          </div>

          {isValidCoordinates(storeCoords) && (
            <p className="text-[11px] font-mono-tabular text-[#0B3B2C]">
              {txt(
                'الإحداثيات الجاهزة للحفظ: ',
                'Coordinates ready to save: ',
                'Coordonnées prêtes : '
              )}
              {formatCoordPair(storeCoords.lat, storeCoords.lng)}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {txt('وصف المتجر (بالعربية)', 'Store Description (Arabic)', 'Description (Arabe)')}
            </label>
            <textarea
              rows={3}
              value={storeDescAr}
              onChange={(e) => setStoreDescAr(e.target.value)}
              className="w-full p-3 rounded-lg border border-[#E2E7E4] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {txt(
                'وصف المتجر (بالفرنسية / الإنجليزية)',
                'Store Description (English / French)',
                'Description (Français / Anglais)'
              )}
            </label>
            <textarea
              rows={3}
              value={storeDescEn}
              onChange={(e) => setStoreDescEn(e.target.value)}
              className="w-full p-3 rounded-lg border border-[#E2E7E4] text-sm"
            />
          </div>
        </div>

        <div className="p-4 rounded-xl bg-[#FAFBF9] border border-[#E2E7E4] flex items-center justify-between gap-4">
          <div className="space-y-0.5">
            <div className="text-sm font-semibold text-[#111C17]">
              {txt('حالة نشاط المتجر', 'Store Availability', 'Disponibilité de la boutique')}
            </div>
            <p className="text-xs text-[#52635B]">
              {storeIsActive
                ? txt(
                    'المتجر نشط ويظهر للزبائن في السوق.',
                    'Your store is open and visible to customers.',
                    'Votre boutique est ouverte et visible pour les clients.'
                  )
                : txt(
                    'المتجر متوقف مؤقتاً ولن يظهر في الصفحة الرئيسية.',
                    'Your store is paused and hidden from homepage listings.',
                    'Votre boutique est en pause et masquée sur la page d’accueil.'
                  )}
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#0B3B2C] cursor-pointer shrink-0">
            <input
              type="checkbox"
              checked={storeIsActive}
              onChange={(e) => setStoreIsActive(e.target.checked)}
              className="w-4 h-4 accent-[#0B3B2C]"
            />
            <span>{txt('متجر نشط', 'Active', 'Active')}</span>
          </label>
        </div>

        <button
          type="submit"
          disabled={savingStore || uploadingCover}
          className="px-6 py-3 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
        >
          {savingStore
            ? txt('جاري الحفظ...', 'Saving...', 'Enregistrement...')
            : txt('حفظ إعدادات المتجر', 'Save Store Settings', 'Enregistrer la boutique')}
        </button>
      </form>
    </div>
  );
};
