import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  ExternalLink,
  Eye,
  MapPin,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { formatDzd, getLocalizedText } from '../../i18n/translations';
import { filterAdminStores } from '../../utils/admin';
import type { Store, StoreApprovalStatus } from '../../types/marketplace';

export const AdminMerchantsTab: React.FC = () => {
  const {
    language,
    t,
    stores,
    adminProfiles,
    listings,
    orders,
    adminReviewStore,
    navigateTo,
  } = useMarketplace();
  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | StoreApprovalStatus>('all');
  const [detailStore, setDetailStore] = useState<Store | null>(null);
  const [decisionTarget, setDecisionTarget] = useState<{
    store: Store;
    decision: StoreApprovalStatus;
  } | null>(null);
  const [reasonInput, setReasonInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredStores = useMemo(
    () => filterAdminStores(stores, query, statusFilter),
    [stores, query, statusFilter]
  );

  const getStoreStats = (storeId: string) => {
    const storeListings = listings.filter((l) => l.storeId === storeId);
    const storeOrderIds = new Set(
      orders
        .filter((o) => o.items.some((i) => i.storeId === storeId))
        .map((o) => o.id)
    );
    const storeRevenue = orders
      .filter((o) => storeOrderIds.has(o.id) && o.status !== 'cancelled')
      .reduce(
        (sum, o) =>
          sum +
          o.items
            .filter((i) => i.storeId === storeId)
            .reduce((sub, i) => sub + i.unitPriceDzd * i.quantity, 0),
        0
      );
    return {
      listingsCount: storeListings.length,
      ordersCount: storeOrderIds.size,
      revenueDzd: storeRevenue,
    };
  };

  const getStatusBadge = (st: StoreApprovalStatus) => {
    if (st === 'approved') {
      return (
        <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-800 border border-emerald-200 text-[11px] font-bold">
          {txt('معتمد ونشط', 'Approved', 'Approuvé')}
        </span>
      );
    }
    if (st === 'pending') {
      return (
        <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[11px] font-bold">
          {txt('بانتظار المراجعة', 'Pending Review', 'En attente')}
        </span>
      );
    }
    if (st === 'rejected') {
      return (
        <span className="px-2 py-0.5 rounded-md bg-red-50 text-red-700 border border-red-200 text-[11px] font-bold">
          {txt('مرفوض', 'Rejected', 'Rejeté')}
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-md bg-red-50 text-red-700 border border-red-200 text-[11px] font-bold">
        {txt('معلّق', 'Suspended', 'Suspendu')}
      </span>
    );
  };

  const submitDecision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!decisionTarget) return;
    setBusyId(decisionTarget.store.id);
    setErrorMsg(null);
    const res = await adminReviewStore(
      decisionTarget.store.id,
      decisionTarget.decision,
      reasonInput.trim()
    );
    setBusyId(null);
    if (res.ok) {
      setDecisionTarget(null);
      setReasonInput('');
    } else if (res.error) {
      setErrorMsg(res.error);
    }
  };

  return (
    <div className="space-y-5">
      {/* Search + Approval Status Filter */}
      <div className="bg-white border border-[#E2E7E4] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-8 relative">
          <Search className="w-4 h-4 text-[#52635B] absolute top-3 start-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={txt(
              'ابحث باسم المتجر، البلدية، العنوان، أو رقم الهاتف...',
              'Search store name, commune, address, or phone...',
              'Rechercher une boutique...'
            )}
            className="w-full h-10 ps-9 pe-3 rounded-lg border border-[#E2E7E4] text-sm bg-[#FAFBF9]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | StoreApprovalStatus)}
          className="sm:col-span-4 h-10 px-3 rounded-lg border border-[#E2E7E4] text-xs sm:text-sm font-semibold bg-[#FAFBF9]"
        >
          <option value="all">{txt('كل حالات المتاجر', 'All Store Statuses', 'Tous les statuts')}</option>
          <option value="pending">{txt('بانتظار المراجعة', 'Pending', 'En attente')}</option>
          <option value="approved">{txt('معتمد', 'Approved', 'Approuvé')}</option>
          <option value="rejected">{txt('مرفوض', 'Rejected', 'Rejeté')}</option>
          <option value="suspended">{txt('معلّق', 'Suspended', 'Suspendu')}</option>
        </select>
      </div>

      {filteredStores.length === 0 ? (
        <div className="bg-white border border-[#E2E7E4] rounded-xl p-8 text-center text-sm text-[#52635B]">
          {txt(
            'لا توجد متاجر مطابقة لخيارات البحث.',
            'No stores match your filters.',
            'Aucune boutique trouvée.'
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#E2E7E4] rounded-xl divide-y divide-[#E2E7E4]">
          {filteredStores.map((store) => {
            const stStatus: StoreApprovalStatus = store.approvalStatus ?? 'approved';
            const owner = adminProfiles.find((p) => p.id === store.ownerId);
            const { listingsCount, ordersCount, revenueDzd } = getStoreStats(store.id);

            return (
              <div
                key={store.id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-[#111C17]">
                      {language === 'ar' ? store.nameAr : store.nameEn}
                    </span>
                    {store.isVerified && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B3B2C]">
                        <ShieldCheck className="w-4 h-4 text-[#C59B38]" />
                        {t.verifiedStore}
                      </span>
                    )}
                    {getStatusBadge(stStatus)}
                  </div>

                  <div className="text-xs text-[#52635B] flex flex-wrap gap-x-3 gap-y-1">
                    {owner && (
                      <span>
                        {txt('التاجر:', 'Owner:', 'Propriétaire :')}{' '}
                        <strong className="text-[#111C17]">{owner.fullName}</strong>
                      </span>
                    )}
                    <span>
                      {store.commune}، {store.wilaya}
                    </span>
                    <span className="font-mono-tabular">{store.phone}</span>
                    <span className="tabular-nums">
                      {listingsCount} {txt('إدراج', 'listings', 'annonces')} · {ordersCount}{' '}
                      {txt('طلب', 'orders', 'cmd')} · {formatDzd(revenueDzd, language)}
                    </span>
                  </div>

                  {store.decisionReason && (
                    <div className="text-xs text-[#8E6B16] bg-[#FAFBF9] border border-[#E2E7E4] rounded-md px-2.5 py-1 inline-block">
                      {txt('قرار الإدارة:', 'Decision note:', 'Note :')} {store.decisionReason}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setDetailStore(store)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] text-xs font-semibold text-[#111C17] cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{txt('فحص', 'Inspect', 'Détails')}</span>
                  </button>

                  {stStatus !== 'approved' && (
                    <button
                      type="button"
                      disabled={busyId === store.id}
                      onClick={async () => {
                        setBusyId(store.id);
                        await adminReviewStore(store.id, 'approved', 'اعتماد المتجر وتوثيقه من الإدارة');
                        setBusyId(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{txt('قبول واعتماد', 'Approve', 'Approuver')}</span>
                    </button>
                  )}

                  {stStatus !== 'rejected' && (
                    <button
                      type="button"
                      onClick={() => {
                        setDecisionTarget({ store, decision: 'rejected' });
                        setReasonInput(store.decisionReason ?? '');
                        setErrorMsg(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-amber-300 hover:bg-amber-50 text-amber-900 text-xs font-semibold cursor-pointer"
                    >
                      <XCircle className="w-3.5 h-3.5" />
                      <span>{txt('رفض', 'Reject', 'Rejeter')}</span>
                    </button>
                  )}

                  {stStatus !== 'suspended' && (
                    <button
                      type="button"
                      onClick={() => {
                        setDecisionTarget({ store, decision: 'suspended' });
                        setReasonInput(store.decisionReason ?? '');
                        setErrorMsg(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>{txt('تعليق', 'Suspend', 'Suspendre')}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Decision Reason Modal */}
      {decisionTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E7E4] rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#111C17]">
                {decisionTarget.decision === 'rejected'
                  ? txt('رفض المتجر مع تسجيل السبب', 'Reject Store (Reason Required)', 'Rejeter la boutique')
                  : txt('تعليق المتجر مع تسجيل السبب', 'Suspend Store (Reason Required)', 'Suspendre la boutique')}
              </h3>
              <button
                type="button"
                onClick={() => setDecisionTarget(null)}
                className="p-1 text-[#52635B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs font-semibold text-[#0B3B2C]">
              {language === 'ar' ? decisionTarget.store.nameAr : decisionTarget.store.nameEn}
            </p>

            <form onSubmit={(e) => void submitDecision(e)} className="space-y-3">
              <textarea
                rows={3}
                required
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                placeholder={txt(
                  'اكتب سبب القرار ليتم إشعار التاجر وحفظه في سجل التدقيق...',
                  'Enter decision reason (sent to merchant & logged)...',
                  'Saisissez le motif de la décision...'
                )}
                className="w-full p-3 rounded-lg border border-[#E2E7E4] text-sm"
              />
              {errorMsg && <p className="text-xs font-semibold text-red-700">{errorMsg}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDecisionTarget(null)}
                  className="px-4 py-2 rounded-lg border border-[#E2E7E4] text-xs font-semibold cursor-pointer"
                >
                  {txt('إلغاء', 'Cancel', 'Annuler')}
                </button>
                <button
                  type="submit"
                  disabled={busyId === decisionTarget.store.id}
                  className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {txt('حفظ القرار', 'Save Decision', 'Enregistrer')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Store Detail Modal */}
      {detailStore && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E7E4] rounded-2xl max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E7E4] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#111C17]">
                  {language === 'ar' ? detailStore.nameAr : detailStore.nameEn}
                </h3>
                <p className="text-xs text-[#52635B]">
                  {detailStore.commune}، {detailStore.wilaya} · {detailStore.address}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailStore(null)}
                className="p-1 text-[#52635B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm text-[#52635B] leading-relaxed">
              {language === 'ar' ? detailStore.descriptionAr : detailStore.descriptionEn}
            </p>

            <div className="grid grid-cols-2 gap-3 text-xs bg-[#FAFBF9] border border-[#E2E7E4] rounded-xl p-4">
              <div>
                <span className="text-[#52635B] block">{txt('الهاتف', 'Phone', 'Téléphone')}</span>
                <strong className="font-mono-tabular">{detailStore.phone}</strong>
              </div>
              <div>
                <span className="text-[#52635B] block">{txt('التقييم', 'Rating', 'Note')}</span>
                <strong>
                  {detailStore.reviewCount > 0
                    ? `${detailStore.rating.toFixed(1)}★ (${detailStore.reviewCount})`
                    : t.noReviewsYet}
                </strong>
              </div>
              <div>
                <span className="text-[#52635B] block">{txt('حالة الاعتماد', 'Approval', 'Statut')}</span>
                <strong>{detailStore.approvalStatus ?? 'approved'}</strong>
              </div>
              <div>
                <span className="text-[#52635B] block">{txt('إحداثيات GPS', 'GPS Coordinates', 'GPS')}</span>
                {detailStore.latitude != null && detailStore.longitude != null ? (
                  <a
                    href={`https://www.openstreetmap.org/?mlat=${detailStore.latitude}&mlon=${detailStore.longitude}#map=16/${detailStore.latitude}/${detailStore.longitude}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[#0B3B2C] font-semibold hover:underline"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    <span className="font-mono-tabular">
                      {detailStore.latitude.toFixed(4)}, {detailStore.longitude.toFixed(4)}
                    </span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                ) : (
                  <span>{txt('غير محددة', 'Not set', 'Non défini')}</span>
                )}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const id = detailStore.id;
                  setDetailStore(null);
                  navigateTo('storefront', { storeId: id });
                }}
                className="px-4 py-2 rounded-lg bg-[#0B3B2C] text-white text-xs font-semibold cursor-pointer"
              >
                {t.visitStore}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
