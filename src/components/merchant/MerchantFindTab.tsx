import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, RefreshCw, Search } from 'lucide-react';
import { getHanoutiFindCopy } from '../../i18n/hanoutiFind';
import { getLocalizedText } from '../../i18n/translations';
import {
  fetchMerchantHanoutiFindRequests,
  submitHanoutiFindOffer,
  withdrawHanoutiFindOffer,
} from '../../services/hanoutiFind';
import type { HanoutiFindAvailability, HanoutiFindRequest } from '../../types/hanoutiFind';
import type { Language, Store } from '../../types/marketplace';

interface MerchantFindTabProps {
  language: Language;
  store: Store;
  showToast: (message: string) => void;
}

interface OfferDraft {
  productName: string;
  details: string;
  priceDzd: string;
  availability: HanoutiFindAvailability;
  preparationHours: string;
}

const emptyDraft = (): OfferDraft => ({
  productName: '',
  details: '',
  priceDzd: '',
  availability: 'in_stock',
  preparationHours: '0',
});

export const MerchantFindTab: React.FC<MerchantFindTabProps> = ({
  language,
  store,
  showToast,
}) => {
  const c = getHanoutiFindCopy(language);
  const [requests, setRequests] = useState<HanoutiFindRequest[]>([]);
  const [drafts, setDrafts] = useState<Record<string, OfferDraft>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const results = await fetchMerchantHanoutiFindRequests({
        categoryId: store.categoryId,
        wilaya: store.wilaya,
        commune: store.commune,
        storeId: store.id,
      });
      setRequests(results);
      setDrafts((previous) => {
        const next = { ...previous };
        for (const request of results) {
          const ownOffer = request.offers.find((offer) => offer.storeId === store.id);
          if (ownOffer && !next[request.id]) {
            next[request.id] = {
              productName: ownOffer.productName,
              details: ownOffer.details,
              priceDzd: String(ownOffer.priceDzd),
              availability: ownOffer.availability,
              preparationHours: String(ownOffer.preparationHours),
            };
          } else if (!next[request.id]) {
            next[request.id] = emptyDraft();
          }
        }
        return next;
      });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : c.loadingError);
    } finally {
      setLoading(false);
    }
  }, [store, c.loadingError]);

  useEffect(() => {
    void load();
  }, [load]);

  const updateDraft = (requestId: string, patch: Partial<OfferDraft>) => {
    setDrafts((previous) => ({
      ...previous,
      [requestId]: { ...(previous[requestId] ?? emptyDraft()), ...patch },
    }));
  };

  const saveOffer = async (request: HanoutiFindRequest) => {
    const draft = drafts[request.id] ?? emptyDraft();
    const price = Number(draft.priceDzd);
    const preparationHours = Number(draft.preparationHours);
    if (
      draft.productName.trim().length < 2 ||
      !Number.isSafeInteger(price) ||
      price <= 0 ||
      !Number.isInteger(preparationHours) ||
      preparationHours < 0 ||
      preparationHours > 720
    ) {
      showToast(c.error);
      return;
    }
    setBusyId(request.id);
    try {
      const hasActiveOffer = request.offers.some(
        (offer) => offer.storeId === store.id && offer.status === 'active'
      );
      await submitHanoutiFindOffer({
        requestId: request.id,
        storeId: store.id,
        productName: draft.productName.trim(),
        details: draft.details.trim(),
        priceDzd: price,
        availability: draft.availability,
        preparationHours,
      });
      showToast(hasActiveOffer ? c.offerUpdated : c.offerSubmitted);
      await load();
    } catch (saveError) {
      showToast(saveError instanceof Error ? saveError.message : c.error);
    } finally {
      setBusyId(null);
    }
  };

  const withdrawOffer = async (request: HanoutiFindRequest, offerId: string) => {
    setBusyId(request.id);
    try {
      await withdrawHanoutiFindOffer(offerId);
      showToast(c.offerWithdrawn);
      await load();
    } catch (withdrawError) {
      showToast(withdrawError instanceof Error ? withdrawError.message : c.error);
    } finally {
      setBusyId(null);
    }
  };

  const dateLocale = language === 'ar' ? 'ar-DZ' : language === 'fr' ? 'fr-DZ' : 'en-GB';
  const requestStatusLabel = (request: HanoutiFindRequest): string => {
    switch (request.status) {
      case 'offers_received':
        return c.statusOffers;
      case 'accepted':
        return c.statusAccepted;
      case 'closed':
        return c.statusClosed;
      case 'cancelled':
        return c.statusCancelled;
      case 'expired':
        return c.statusExpired;
      default:
        return c.statusOpen;
    }
  };

  return (
    <section className="space-y-5">
      <header className="flex flex-col gap-3 rounded-2xl border border-[#E2E7E4] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-bold text-[#111C17]">
            <Search className="h-5 w-5 text-[#C59B38]" />
            {c.matchingRequests}
          </h2>
          <p className="mt-1 text-xs text-[#52635B]">
            {getLocalizedText(language, store.nameAr, store.nameEn, store.nameEn)}
          </p>
        </div>
        <button
          type="button"
          disabled={loading}
          onClick={() => void load()}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#E2E7E4] px-3 py-2 text-xs font-semibold text-[#52635B] disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          {c.retry}
        </button>
      </header>

      {loading ? (
        <div role="status" aria-busy="true" className="rounded-2xl border border-[#E2E7E4] bg-white p-8 text-center text-sm text-[#52635B]">
          {c.loading}
        </div>
      ) : error ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-white p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-red-800">
            <AlertCircle className="h-4 w-4" /> {c.loadingError}
          </p>
          <p className="mt-2 break-words text-xs text-red-700">{error}</p>
          <button type="button" onClick={() => void load()} className="mt-4 rounded-lg bg-[#0B3B2C] px-4 py-2 text-xs font-semibold text-white">{c.retry}</button>
        </div>
      ) : requests.length === 0 ? (
        <div className="rounded-2xl border border-[#E2E7E4] bg-white p-8 text-center text-sm text-[#52635B]">
          {c.noMatchingRequests}
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((request) => {
            const draft = drafts[request.id] ?? emptyDraft();
            const ownOffer = request.offers.find((offer) => offer.storeId === store.id);
            const editable = !ownOffer || ownOffer.status === 'active';
            return (
              <article key={request.id} className="grid gap-5 rounded-2xl border border-[#E2E7E4] bg-white p-4 sm:p-6 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.9fr)]">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-bold text-[#111C17]">{request.title}</h3>
                    <span className="rounded-full bg-[#EBF3EF] px-2.5 py-1 text-[11px] font-semibold text-[#0B3B2C]">
                      {requestStatusLabel(request)}
                    </span>
                  </div>
                  <p className="text-xs text-[#52635B]">
                    {request.wilaya ? `${request.commune}, ${request.wilaya}` : store.wilaya}
                    {' · '}
                    {new Date(request.expiresAt).toLocaleDateString(dateLocale)}
                  </p>
                  {request.description && <p className="whitespace-pre-wrap text-sm text-[#52635B]">{request.description}</p>}
                  {request.imageUrl && <img src={request.imageUrl} alt={request.title} className="max-h-56 w-full rounded-xl object-cover sm:max-w-sm" />}
                  {(request.budgetMinDzd !== undefined || request.budgetMaxDzd !== undefined) && (
                    <p className="text-xs text-[#52635B]">
                      {c.price}: {request.budgetMinDzd ?? '—'} – {request.budgetMaxDzd ?? '—'} DZD
                    </p>
                  )}
                  {ownOffer && (
                    <p className="rounded-lg bg-[#FAFBF9] p-3 text-xs text-[#52635B]">
                      {c.compareOffers}: {ownOffer.status === 'active' ? c.statusActive : ownOffer.status === 'accepted' ? c.statusAccepted : ownOffer.status === 'rejected' ? c.statusRejected : ownOffer.status === 'withdrawn' ? c.statusWithdrawn : c.statusExpiredOffer}
                    </p>
                  )}
                </div>

                {editable ? (
                  <div className="space-y-3 rounded-xl bg-[#FAFBF9] p-4">
                    <label className="block space-y-1 text-xs font-semibold text-[#52635B]">
                      {c.productName}
                      <input value={draft.productName} maxLength={120} onChange={(e) => updateDraft(request.id, { productName: e.target.value })} className="w-full rounded-lg border border-[#D5DDD8] bg-white px-3 py-2.5 text-sm text-[#111C17]" />
                    </label>
                    <label className="block space-y-1 text-xs font-semibold text-[#52635B]">
                      {c.offerDetails}
                      <textarea value={draft.details} maxLength={1500} rows={2} onChange={(e) => updateDraft(request.id, { details: e.target.value })} className="w-full rounded-lg border border-[#D5DDD8] bg-white px-3 py-2.5 text-sm text-[#111C17]" />
                    </label>
                    <div className="grid grid-cols-2 gap-3">
                      <label className="space-y-1 text-xs font-semibold text-[#52635B]">
                        {c.priceDzd}
                        <input type="number" min="1" step="1" value={draft.priceDzd} onChange={(e) => updateDraft(request.id, { priceDzd: e.target.value })} className="w-full rounded-lg border border-[#D5DDD8] bg-white px-3 py-2.5 text-sm text-[#111C17]" />
                      </label>
                      <label className="space-y-1 text-xs font-semibold text-[#52635B]">
                        {c.preparationHours}
                        <input type="number" min="0" max="720" step="1" value={draft.preparationHours} onChange={(e) => updateDraft(request.id, { preparationHours: e.target.value })} className="w-full rounded-lg border border-[#D5DDD8] bg-white px-3 py-2.5 text-sm text-[#111C17]" />
                      </label>
                    </div>
                    <label className="block space-y-1 text-xs font-semibold text-[#52635B]">
                      {c.availability}
                      <select value={draft.availability} onChange={(e) => updateDraft(request.id, { availability: e.target.value as HanoutiFindAvailability })} className="w-full rounded-lg border border-[#D5DDD8] bg-white px-3 py-2.5 text-sm text-[#111C17]">
                        <option value="in_stock">{c.availableNow}</option>
                        <option value="available_to_order">{c.availableToOrder}</option>
                      </select>
                    </label>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" disabled={busyId === request.id} onClick={() => void saveOffer(request)} className="rounded-lg bg-[#0B3B2C] px-3.5 py-2.5 text-xs font-semibold text-white disabled:opacity-50">
                        {busyId === request.id ? c.loading : ownOffer ? c.updateOffer : c.sendOffer}
                      </button>
                      {ownOffer?.status === 'active' && (
                        <button type="button" disabled={busyId === request.id} onClick={() => void withdrawOffer(request, ownOffer.id)} className="rounded-lg border border-red-200 px-3.5 py-2.5 text-xs font-semibold text-red-700 disabled:opacity-50">
                          {c.withdrawOffer}
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#FAFBF9] p-4 text-sm text-[#52635B]">
                    {ownOffer?.status === 'accepted' ? c.statusAccepted : c.statusRejected}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
