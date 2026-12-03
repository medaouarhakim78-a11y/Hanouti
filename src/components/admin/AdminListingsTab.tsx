import React, { useMemo, useState } from 'react';
import { CheckCircle2, Eye, EyeOff, Search, X, XCircle } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { formatDzd, getCategoryLabel, getLocalizedText } from '../../i18n/translations';
import { filterAdminListings } from '../../utils/admin';
import type { Listing, ListingModerationStatus } from '../../types/marketplace';
import { ProductVisual } from '../ProductVisual';

export const AdminListingsTab: React.FC = () => {
  const {
    language,
    listings,
    stores,
    categories,
    adminModerateListing,
    navigateTo,
  } = useMarketplace();
  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);

  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'product' | 'service'>('all');
  const [modFilter, setModFilter] = useState<'all' | ListingModerationStatus>('all');
  const [reasonTarget, setReasonTarget] = useState<{
    listing: Listing;
    status: ListingModerationStatus;
  } | null>(null);
  const [reasonInput, setReasonInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filtered = useMemo(
    () => filterAdminListings(listings, stores, query, typeFilter, modFilter),
    [listings, stores, query, typeFilter, modFilter]
  );

  const getCategoryName = (catId: string) => {
    const cat = categories.find((c) => c.id === catId);
    if (!cat) return catId;
    return getCategoryLabel(cat, language);
  };

  const handleConfirmReason = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reasonTarget) return;
    setBusyId(reasonTarget.listing.id);
    setErrorMsg(null);
    const res = await adminModerateListing(
      reasonTarget.listing.type,
      reasonTarget.listing.id,
      reasonTarget.status,
      reasonInput.trim()
    );
    setBusyId(null);
    if (res.ok) {
      setReasonTarget(null);
      setReasonInput('');
    } else if (res.error) {
      setErrorMsg(res.error);
    }
  };

  return (
    <div className="space-y-5">
      {/* Filters */}
      <div className="bg-white border border-[#E2E7E4] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-6 relative">
          <Search className="w-4 h-4 text-[#52635B] absolute top-3 start-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={txt(
              'ابحث باسم المنتج أو الخدمة، المتجر، أو البلدية...',
              'Search listing title, store, or commune...',
              'Rechercher un produit ou service...'
            )}
            className="w-full h-10 ps-9 pe-3 rounded-lg border border-[#E2E7E4] text-sm bg-[#FAFBF9]"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | 'product' | 'service')}
          className="sm:col-span-3 h-10 px-3 rounded-lg border border-[#E2E7E4] text-xs sm:text-sm font-semibold bg-[#FAFBF9]"
        >
          <option value="all">{txt('منتجات وخدمات', 'Products & Services', 'Tout')}</option>
          <option value="product">{txt('المنتجات فقط', 'Products Only', 'Produits')}</option>
          <option value="service">{txt('الخدمات فقط', 'Services Only', 'Services')}</option>
        </select>

        <select
          value={modFilter}
          onChange={(e) => setModFilter(e.target.value as 'all' | ListingModerationStatus)}
          className="sm:col-span-3 h-10 px-3 rounded-lg border border-[#E2E7E4] text-xs sm:text-sm font-semibold bg-[#FAFBF9]"
        >
          <option value="all">{txt('كل الحالات', 'All Moderation States', 'Tous statuts')}</option>
          <option value="approved">{txt('منشور ومعتمد', 'Approved', 'Approuvé')}</option>
          <option value="pending">{txt('بانتظار المراجعة', 'Pending', 'En attente')}</option>
          <option value="hidden">{txt('مخفي', 'Hidden', 'Masqué')}</option>
          <option value="rejected">{txt('مرفوض', 'Rejected', 'Rejeté')}</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E2E7E4] rounded-xl p-8 text-center text-sm text-[#52635B]">
          {txt(
            'لا توجد منتجات أو خدمات مطابقة.',
            'No products or services match your filters.',
            'Aucun résultat trouvé.'
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#E2E7E4] rounded-xl divide-y divide-[#E2E7E4]">
          {filtered.map((item) => {
            const store = stores.find((s) => s.id === item.storeId);
            const mod: ListingModerationStatus =
              item.moderationStatus ?? (item.isActive ? 'approved' : 'hidden');

            return (
              <div
                key={item.id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  <div className="w-16 h-16 rounded-lg overflow-hidden border border-[#E2E7E4] shrink-0 bg-[#FAFBF9]">
                    <ProductVisual
                      imageUrl={item.imageUrl}
                      illustrationKey={item.illustrationKey}
                      alt={language === 'ar' ? item.titleAr : item.titleEn}
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm sm:text-base font-bold text-[#111C17]">
                        {language === 'ar' ? item.titleAr : item.titleEn}
                      </span>
                      <span className="px-2 py-0.5 rounded-md bg-[#FAFBF9] border border-[#E2E7E4] text-[11px] font-semibold text-[#52635B]">
                        {item.type === 'product'
                          ? txt('منتج', 'Product', 'Produit')
                          : txt('خدمة', 'Service', 'Service')}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                          mod === 'approved'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : mod === 'pending'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-red-50 text-red-700 border border-red-200'
                        }`}
                      >
                        {mod}
                      </span>
                    </div>

                    <div className="text-xs text-[#52635B] flex flex-wrap gap-x-3 gap-y-1">
                      <span className="font-semibold text-[#0B3B2C] tabular-nums">
                        {formatDzd(item.priceDzd, language)}
                      </span>
                      <span>
                        {store ? (language === 'ar' ? store.nameAr : store.nameEn) : item.storeId}
                      </span>
                      <span>{getCategoryName(item.categoryId)}</span>
                      <span className="tabular-nums">
                        {txt('المتوفر:', 'Stock/Slots:', 'Stock :')} {item.stock}
                      </span>
                    </div>

                    {item.moderationReason && (
                      <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-2 py-0.5 inline-block">
                        {txt('سبب الإدارة:', 'Reason:', 'Motif :')} {item.moderationReason}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => navigateTo('product', { listingId: item.id })}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] text-xs font-semibold text-[#111C17] cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{txt('عرض', 'View', 'Voir')}</span>
                  </button>

                  {mod !== 'approved' && (
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={async () => {
                        setBusyId(item.id);
                        await adminModerateListing(
                          item.type,
                          item.id,
                          'approved',
                          'إعادة اعتماد ونشر الإدراج'
                        );
                        setBusyId(null);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{txt('نشر واعتماد', 'Approve', 'Approuver')}</span>
                    </button>
                  )}

                  {mod !== 'hidden' && (
                    <button
                      type="button"
                      onClick={() => {
                        setReasonTarget({ listing: item, status: 'hidden' });
                        setReasonInput(item.moderationReason ?? '');
                        setErrorMsg(null);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-300 hover:bg-amber-50 text-amber-900 text-xs font-semibold cursor-pointer"
                    >
                      <EyeOff className="w-3.5 h-3.5" />
                      <span>{txt('إخفاء', 'Hide', 'Masquer')}</span>
                    </button>
                  )}

                  {mod !== 'rejected' && (
                    <button
                      type="button"
                      onClick={() => {
                        setReasonTarget({ listing: item, status: 'rejected' });
                        setReasonInput(item.moderationReason ?? '');
                        setErrorMsg(null);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{txt('رفض', 'Reject', 'Rejeter')}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {reasonTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E7E4] rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#111C17]">
                {reasonTarget.status === 'hidden'
                  ? txt('إخفاء الإدراج المخالف', 'Hide Listing', 'Masquer l’annonce')
                  : txt('رفض الإدراج المخالف', 'Reject Listing', 'Rejeter l’annonce')}
              </h3>
              <button
                type="button"
                onClick={() => setReasonTarget(null)}
                className="p-1 text-[#52635B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs font-semibold text-[#0B3B2C]">
              {language === 'ar' ? reasonTarget.listing.titleAr : reasonTarget.listing.titleEn}
            </p>
            <form onSubmit={(e) => void handleConfirmReason(e)} className="space-y-3">
              <textarea
                rows={3}
                required
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                placeholder={txt(
                  'اذكر سبب المخالفة لإشعار التاجر...',
                  'Enter policy reason to notify merchant...',
                  'Motif de modération...'
                )}
                className="w-full p-3 rounded-lg border border-[#E2E7E4] text-sm"
              />
              {errorMsg && <p className="text-xs font-semibold text-red-700">{errorMsg}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReasonTarget(null)}
                  className="px-4 py-2 rounded-lg border border-[#E2E7E4] text-xs font-semibold cursor-pointer"
                >
                  {txt('إلغاء', 'Cancel', 'Annuler')}
                </button>
                <button
                  type="submit"
                  disabled={busyId === reasonTarget.listing.id}
                  className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold cursor-pointer"
                >
                  {txt('تأكيد', 'Confirm', 'Confirmer')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
