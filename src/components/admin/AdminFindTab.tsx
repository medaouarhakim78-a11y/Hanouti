import React, { useCallback, useEffect, useState } from 'react';
import { AlertCircle, BarChart3, Flag, RefreshCw, Search } from 'lucide-react';
import { getHanoutiFindCopy } from '../../i18n/hanoutiFind';
import { formatDzd, getLocalizedText } from '../../i18n/translations';
import {
  fetchAdminHanoutiFindData,
  moderateHanoutiFindReport,
} from '../../services/hanoutiFind';
import type { HanoutiFindReport, HanoutiFindRequest, HanoutiFindStats } from '../../types/hanoutiFind';
import { useMarketplace } from '../../context/MarketplaceContext';

const EMPTY_STATS: HanoutiFindStats = {
  totalRequests: 0,
  activeRequests: 0,
  offersSubmitted: 0,
  requestsWithoutOffers: 0,
  topProducts: [],
  lowSupplyCategories: [],
};

export const AdminFindTab: React.FC = () => {
  const { language, categories } = useMarketplace();
  const c = getHanoutiFindCopy(language);
  const [requests, setRequests] = useState<HanoutiFindRequest[]>([]);
  const [reports, setReports] = useState<HanoutiFindReport[]>([]);
  const [stats, setStats] = useState<HanoutiFindStats>(EMPTY_STATS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchAdminHanoutiFindData();
      setRequests(result.requests);
      setReports(result.reports);
      setStats(result.stats);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : c.loadingError);
    } finally {
      setLoading(false);
    }
  }, [c.loadingError]);

  useEffect(() => {
    void load();
  }, [load]);

  const moderate = async (report: HanoutiFindReport, action: 'hide' | 'dismiss') => {
    const note = action === 'hide'
      ? window.prompt(c.hideContent)
      : window.prompt(c.dismissReport);
    if (note === null) return;
    setBusyId(report.id);
    try {
      await moderateHanoutiFindReport(report.id, action, note.trim());
      await load();
    } catch (moderationError) {
      setError(moderationError instanceof Error ? moderationError.message : c.error);
    } finally {
      setBusyId(null);
    }
  };

  const findRequest = (report: HanoutiFindReport) =>
    report.targetType === 'request'
      ? requests.find((request) => request.id === report.targetId)
      : requests.find((request) => request.offers.some((offer) => offer.id === report.targetId));

  const getTargetLabel = (report: HanoutiFindReport) => {
    const request = findRequest(report);
    if (report.targetType === 'request') return request?.title ?? report.targetId;
    const offer = request?.offers.find((item) => item.id === report.targetId);
    return offer?.productName ?? report.targetId;
  };

  const categoryLabel = (id: string) => {
    const category = categories.find((item) => item.id === id);
    return category
      ? getLocalizedText(language, category.nameAr, category.nameEn, category.nameFr)
      : id;
  };
  const requestStatusLabel = (status: HanoutiFindRequest['status']) => {
    switch (status) {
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
  const offerStatusLabel = (status: HanoutiFindRequest['offers'][number]['status']) => {
    switch (status) {
      case 'accepted':
        return c.statusAccepted;
      case 'rejected':
        return c.statusRejected;
      case 'withdrawn':
        return c.statusWithdrawn;
      case 'expired':
        return c.statusExpiredOffer;
      default:
        return c.statusActive;
    }
  };
  const reportReasonLabel = (reason: HanoutiFindReport['reason']) => {
    const labels = {
      spam: ['رسائل مزعجة', 'Spam', 'Spam'],
      offensive: ['محتوى مسيء', 'Offensive content', 'Contenu offensant'],
      fraud: ['احتيال', 'Fraud', 'Fraude'],
      other: ['أخرى', 'Other', 'Autre'],
    } as const;
    const [ar, en, fr] = labels[reason];
    return getLocalizedText(language, ar, en, fr);
  };

  const statCards = [
    [c.totalRequests, stats.totalRequests],
    [c.activeRequests, stats.activeRequests],
    [c.offersSubmitted, stats.offersSubmitted],
    [c.noOffersRequests, stats.requestsWithoutOffers],
  ] as const;

  if (loading && requests.length === 0 && !error) {
    return <div role="status" aria-busy="true" className="rounded-2xl border border-[#E2E7E4] bg-white p-8 text-center text-sm text-[#52635B]">{c.loading}</div>;
  }

  return (
    <div className="space-y-6">
      {error && (
        <section role="alert" className="rounded-2xl border border-red-200 bg-white p-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-red-800"><AlertCircle className="h-4 w-4" />{c.loadingError}</p>
          <p className="mt-2 break-words text-xs text-red-700">{error}</p>
          <button type="button" onClick={() => void load()} className="mt-4 rounded-lg bg-[#0B3B2C] px-4 py-2 text-xs font-semibold text-white">{c.retry}</button>
        </section>
      )}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map(([label, value]) => (
          <article key={label} className="rounded-xl border border-[#E2E7E4] bg-white p-4">
            <p className="text-xs font-semibold text-[#52635B]">{label}</p>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[#0B3B2C]">{value}</p>
          </article>
        ))}
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <article className="rounded-2xl border border-[#E2E7E4] bg-white p-5">
          <h2 className="mb-4 flex items-center gap-2 font-bold text-[#111C17]"><BarChart3 className="h-4 w-4 text-[#C59B38]" />{c.topRequested}</h2>
          {stats.topProducts.length === 0 ? (
            <p className="text-sm text-[#52635B]">{c.noStatistics}</p>
          ) : (
            <ol className="space-y-2">
              {stats.topProducts.map((item, index) => (
                <li key={`${item.title}-${index}`} className="flex items-center justify-between gap-3 border-b border-[#E2E7E4] pb-2 text-sm last:border-0">
                  <span className="min-w-0 truncate text-[#111C17]">{item.title}</span>
                  <span className="shrink-0 rounded-full bg-[#FBF6E9] px-2.5 py-1 text-xs font-semibold text-[#8E6B16]">{item.requestCount}</span>
                </li>
              ))}
            </ol>
          )}
        </article>
        <article className="rounded-2xl border border-[#E2E7E4] bg-white p-5">
          <h2 className="mb-4 flex items-center gap-2 font-bold text-[#111C17]"><Search className="h-4 w-4 text-[#C59B38]" />{c.lowSupply}</h2>
          {stats.lowSupplyCategories.length === 0 ? (
            <p className="text-sm text-[#52635B]">{c.noStatistics}</p>
          ) : (
            <ul className="space-y-2">
              {stats.lowSupplyCategories.map((item) => (
                <li key={item.categoryId} className="flex items-center justify-between gap-3 border-b border-[#E2E7E4] pb-2 text-sm last:border-0">
                  <span className="min-w-0 truncate text-[#111C17]">{categoryLabel(item.categoryId)}</span>
                  <span className="shrink-0 text-xs tabular-nums text-[#52635B]">{item.requestCount} / {item.offerCount}</span>
                </li>
              ))}
            </ul>
          )}
        </article>
      </section>

      <section className="space-y-3">
        <h2 className="flex items-center gap-2 text-base font-bold text-[#111C17]"><Flag className="h-4 w-4 text-red-700" />{c.reports} ({reports.filter((report) => report.status === 'pending').length})</h2>
        {reports.filter((report) => report.status === 'pending').length === 0 ? (
          <div className="rounded-2xl border border-[#E2E7E4] bg-white p-6 text-sm text-[#52635B]">{c.noReports}</div>
        ) : (
          reports.filter((report) => report.status === 'pending').map((report) => (
            <article key={report.id} className="space-y-3 rounded-xl border border-[#E2E7E4] bg-white p-4">
              <div>
                <p className="text-sm font-bold text-[#111C17]">{getTargetLabel(report)}</p>
                <p className="mt-1 text-xs text-[#52635B]">
                  {report.targetType === 'request' ? c.request : c.offer}
                  {' · '}{reportReasonLabel(report.reason)}{' · '}{new Date(report.createdAt).toLocaleString(language === 'ar' ? 'ar-DZ' : language === 'fr' ? 'fr-DZ' : 'en-GB')}
                </p>
                {report.details && <p className="mt-2 whitespace-pre-wrap text-sm text-[#52635B]">{report.details}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busyId === report.id} onClick={() => void moderate(report, 'hide')} className="rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{c.hideContent}</button>
                <button type="button" disabled={busyId === report.id} onClick={() => void moderate(report, 'dismiss')} className="rounded-lg border border-[#E2E7E4] px-3 py-2 text-xs font-semibold text-[#52635B] disabled:opacity-50">{c.dismissReport}</button>
              </div>
            </article>
          ))
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-base font-bold text-[#111C17]">{c.requests} ({requests.length})</h2>
        {requests.length === 0 ? (
          <div className="rounded-2xl border border-[#E2E7E4] bg-white p-6 text-sm text-[#52635B]">{c.noStatistics}</div>
        ) : (
          requests.map((request) => (
            <article key={request.id} className="rounded-xl border border-[#E2E7E4] bg-white p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-bold text-[#111C17]">{request.title}</h3>
                  <p className="mt-1 text-xs text-[#52635B]">{categoryLabel(request.categoryId)} · {requestStatusLabel(request.status)} · {request.offers.length} {c.compareOffers.toLowerCase()}</p>
                </div>
                {request.isHidden && <span className="rounded-full bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">{c.hideContent}</span>}
              </div>
              {request.offers.length > 0 && (
                <ul className="mt-3 space-y-1 border-t border-[#E2E7E4] pt-3">
                  {request.offers.map((offer) => (
                    <li key={offer.id} className="flex flex-wrap justify-between gap-2 text-xs text-[#52635B]">
                      <span>{getLocalizedText(language, offer.storeNameAr, offer.storeNameEn, offer.storeNameEn)} · {offer.productName}</span>
                      <span>{formatDzd(offer.priceDzd, language)} · {offerStatusLabel(offer.status)}{offer.isHidden ? ` · ${c.hideContent}` : ''}</span>
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))
        )}
      </section>

      <div className="flex justify-end">
        <button type="button" disabled={loading} onClick={() => void load()} className="inline-flex items-center gap-2 rounded-lg border border-[#E2E7E4] px-3 py-2 text-xs font-semibold text-[#52635B] disabled:opacity-50">
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />{c.retry}
        </button>
      </div>
    </div>
  );
};
