import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, ArrowLeft, ArrowRight, CheckCircle2, ImagePlus, Search, ShieldAlert } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { formatDzd, getLocalizedText, CHLEF_COMMUNES, WILAYAS } from '../i18n/translations';
import { getHanoutiFindCopy } from '../i18n/hanoutiFind';
import {
  acceptHanoutiFindOffer,
  closeHanoutiFindRequest,
  createHanoutiFindRequest,
  deleteHanoutiFindImage,
  fetchCustomerHanoutiFindRequests,
  reportHanoutiFindContent,
  uploadHanoutiFindImage,
} from '../services/hanoutiFind';
import type {
  HanoutiFindOffer,
  HanoutiFindReportReason,
  HanoutiFindRequest,
  HanoutiFindRequestStatus,
} from '../types/hanoutiFind';
import { sanitizeImageUrl } from '../utils/security';

type ReportTarget = { type: 'request' | 'offer'; id: string } | null;

export const HanoutiFindView: React.FC = () => {
  const {
    language,
    currentUser,
    categories,
    notifications,
    navigateTo,
    showToast,
  } = useMarketplace();
  const c = getHanoutiFindCopy(language);
  const BackIcon = language === 'ar' ? ArrowRight : ArrowLeft;
  const [requests, setRequests] = useState<HanoutiFindRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [budgetMin, setBudgetMin] = useState('');
  const [budgetMax, setBudgetMax] = useState('');
  const [wilaya, setWilaya] = useState('');
  const [commune, setCommune] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget>(null);
  const [reportReason, setReportReason] = useState<HanoutiFindReportReason>('other');
  const [reportDetails, setReportDetails] = useState('');
  const [reporting, setReporting] = useState(false);
  const lastFindNotificationId = useRef<string | null>(null);

  const copyStatus: Record<HanoutiFindRequestStatus, string> = {
    open: c.statusOpen,
    offers_received: c.statusOffers,
    accepted: c.statusAccepted,
    closed: c.statusClosed,
    cancelled: c.statusCancelled,
    expired: c.statusExpired,
  };
  const sortedCategories = useMemo(
    () => categories.filter((item) => item.id !== 'all' && item.scope !== 'service'),
    [categories]
  );

  const loadRequests = useCallback(async () => {
    if (!currentUser || currentUser.role !== 'customer') {
      setRequests([]);
      setLoading(false);
      setLoadError(null);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      setRequests(await fetchCustomerHanoutiFindRequests(currentUser.id));
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : c.loadingError);
    } finally {
      setLoading(false);
    }
  }, [currentUser, c.loadingError]);

  useEffect(() => {
    void loadRequests();
  }, [loadRequests]);

  const latestFindNotificationId = notifications.find((item) => item.type === 'find')?.id;
  useEffect(() => {
    if (!latestFindNotificationId) return;
    if (lastFindNotificationId.current === null) {
      lastFindNotificationId.current = latestFindNotificationId;
      return;
    }
    if (
      lastFindNotificationId.current !== latestFindNotificationId &&
      currentUser?.role === 'customer'
    ) {
      lastFindNotificationId.current = latestFindNotificationId;
      void loadRequests();
    }
  }, [latestFindNotificationId, currentUser?.role, loadRequests]);

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setCategoryId('');
    setBudgetMin('');
    setBudgetMax('');
    setWilaya('');
    setCommune('');
    setImageFile(null);
    setFormError(null);
  };

  const handleCreateRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!currentUser || currentUser.role !== 'customer') return;
    const minValue = budgetMin.trim() ? Number(budgetMin) : undefined;
    const maxValue = budgetMax.trim() ? Number(budgetMax) : undefined;
    if (title.trim().length < 2) {
      setFormError(c.titleRequired);
      return;
    }
    if (!categoryId) {
      setFormError(c.categoryRequired);
      return;
    }
    if (
      (minValue !== undefined && (!Number.isSafeInteger(minValue) || minValue < 0)) ||
      (maxValue !== undefined && (!Number.isSafeInteger(maxValue) || maxValue <= 0)) ||
      (minValue === undefined && maxValue === undefined) ||
      (minValue !== undefined && maxValue !== undefined && maxValue < minValue)
    ) {
      setFormError(c.budgetInvalid);
      return;
    }
    if (Boolean(wilaya) !== Boolean(commune)) {
      setFormError(c.locationIncomplete);
      return;
    }

    setSubmitting(true);
    setFormError(null);
    let uploadedPath: string | undefined;
    try {
      if (imageFile) uploadedPath = await uploadHanoutiFindImage(currentUser.id, imageFile);
      await createHanoutiFindRequest({
        title: title.trim(),
        description: description.trim(),
        categoryId,
        budgetMinDzd: minValue,
        budgetMaxDzd: maxValue,
        wilaya: wilaya || undefined,
        commune: commune || undefined,
        imagePath: uploadedPath,
      });
      setFormOpen(false);
      resetForm();
      showToast(c.requestSubmitted);
      await loadRequests();
    } catch (error) {
      if (uploadedPath) {
        try {
          await deleteHanoutiFindImage(uploadedPath);
        } catch (cleanupError) {
          console.error('Unable to remove an unlinked HANOUTI FIND image.', cleanupError);
        }
      }
      setFormError(error instanceof Error ? error.message : c.error);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAcceptOffer = async (offer: HanoutiFindOffer) => {
    const confirmed = window.confirm(c.offerAccepted);
    if (!confirmed) return;
    setBusyId(offer.id);
    try {
      await acceptHanoutiFindOffer(offer.id);
      showToast(c.offerAccepted);
      await loadRequests();
    } catch (error) {
      showToast(error instanceof Error ? error.message : c.error);
    } finally {
      setBusyId(null);
    }
  };

  const handleCloseRequest = async (
    request: HanoutiFindRequest,
    status: 'closed' | 'cancelled'
  ) => {
    if (!window.confirm(status === 'closed' ? c.close : c.cancelRequest)) return;
    setBusyId(request.id);
    try {
      await closeHanoutiFindRequest(request.id, status);
      showToast(status === 'closed' ? c.requestClosed : c.requestCancelled);
      await loadRequests();
    } catch (error) {
      showToast(error instanceof Error ? error.message : c.error);
    } finally {
      setBusyId(null);
    }
  };

  const handleReport = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!reportTarget) return;
    setReporting(true);
    try {
      await reportHanoutiFindContent(
        reportTarget.type,
        reportTarget.id,
        reportReason,
        reportDetails.trim()
      );
      showToast(c.reportSent);
      setReportTarget(null);
      setReportDetails('');
    } catch (error) {
      showToast(error instanceof Error ? error.message : c.error);
    } finally {
      setReporting(false);
    }
  };

  const categoryLabel = (id: string) => {
    const category = categories.find((item) => item.id === id);
    return category
      ? getLocalizedText(language, category.nameAr, category.nameEn, category.nameFr)
      : id;
  };

  const renderReportButton = (target: ReportTarget) => (
    <button
      type="button"
      onClick={() => setReportTarget(target)}
      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E2E7E4] px-3 py-2 text-xs font-semibold text-[#52635B] hover:border-amber-300 hover:text-[#8E6B16]"
    >
      <ShieldAlert className="h-3.5 w-3.5" />
      {c.report}
    </button>
  );

  const renderOffer = (request: HanoutiFindRequest, offer: HanoutiFindOffer) => {
    const accepted = request.acceptedOfferId === offer.id;
    const offerStatus = offer.status === 'active'
      ? c.statusActive
      : offer.status === 'accepted'
        ? c.statusAccepted
        : offer.status === 'rejected'
          ? c.statusRejected
          : offer.status === 'withdrawn'
            ? c.statusWithdrawn
            : c.statusExpiredOffer;
    return (
      <article
        key={offer.id}
        className={`rounded-xl border p-4 space-y-3 ${
          accepted ? 'border-[#C59B38] bg-[#FBF6E9]/50' : 'border-[#E2E7E4] bg-white'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h4 className="font-bold text-[#111C17]">{offer.productName}</h4>
            <p className="text-xs text-[#52635B]">
              {c.store}: {getLocalizedText(language, offer.storeNameAr, offer.storeNameEn, offer.storeNameEn)}
            </p>
          </div>
          <span className="rounded-full bg-[#EBF3EF] px-2.5 py-1 text-xs font-semibold text-[#0B3B2C]">
            {offerStatus}
          </span>
        </div>
        {offer.details && <p className="text-sm text-[#52635B]">{offer.details}</p>}
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#52635B]">
          <span>{c.price}: <strong className="text-[#111C17]">{formatDzd(offer.priceDzd, language)}</strong></span>
          <span>{offer.availability === 'in_stock' ? c.availableNow : c.availableToOrder}</span>
          <span>{c.prepTime}: {offer.preparationHours} {c.hours}</span>
        </div>
        <div className="flex flex-wrap gap-2">
          {request.status !== 'accepted' && offer.status === 'active' && (
            <button
              type="button"
              disabled={busyId === offer.id}
              onClick={() => void handleAcceptOffer(offer)}
              className="rounded-lg bg-[#0B3B2C] px-3.5 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {c.acceptOffer}
            </button>
          )}
          {accepted && !request.orderId && (
            <button
              type="button"
              onClick={() => navigateTo('checkout', { findOfferId: offer.id })}
              className="rounded-lg bg-[#C59B38] px-3.5 py-2 text-xs font-semibold text-[#111C17]"
            >
              {c.checkout}
            </button>
          )}
          {renderReportButton({ type: 'offer', id: offer.id })}
        </div>
      </article>
    );
  };

  return (
    <main className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-9 lg:px-8">
      <header className="rounded-2xl border border-[#E2E7E4] bg-white p-5 sm:p-7">
        <button
          type="button"
          onClick={() => navigateTo('home')}
          className="mb-4 inline-flex items-center gap-2 text-xs font-semibold text-[#52635B] hover:text-[#0B3B2C]"
        >
          <BackIcon className="h-4 w-4" />
          {language === 'ar' ? 'الرئيسية' : language === 'fr' ? 'Accueil' : 'Home'}
        </button>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#FBF6E9] px-3 py-1 text-xs font-bold text-[#8E6B16]">
              <Search className="h-3.5 w-3.5" />
              {c.title}
            </div>
            <h1 className="text-xl font-bold text-[#111C17] sm:text-2xl">{c.subtitle}</h1>
          </div>
          {currentUser?.role === 'customer' && (
            <button
              type="button"
              onClick={() => setFormOpen((open) => !open)}
              className="inline-flex shrink-0 items-center justify-center rounded-xl bg-[#0B3B2C] px-4 py-3 text-sm font-bold text-white hover:bg-[#082D21]"
            >
              {c.createRequest}
            </button>
          )}
        </div>
      </header>

      {!currentUser ? (
        <section className="rounded-2xl border border-[#E2E7E4] bg-white p-7 text-center">
          <p className="text-sm text-[#52635B]">{c.loginRequired}</p>
          <button
            type="button"
            onClick={() => navigateTo('account')}
            className="mt-4 rounded-lg bg-[#0B3B2C] px-5 py-2.5 text-sm font-semibold text-white"
          >
            {language === 'ar' ? 'تسجيل الدخول' : language === 'fr' ? 'Connexion' : 'Sign in'}
          </button>
        </section>
      ) : currentUser.role !== 'customer' ? (
        <section className="rounded-2xl border border-amber-200 bg-[#FBF6E9] p-5 text-sm text-[#6A5118]">
          {c.customerOnly}
        </section>
      ) : (
        <>
          {formOpen && (
            <form
              onSubmit={(event) => void handleCreateRequest(event)}
              className="space-y-4 rounded-2xl border border-[#E2E7E4] bg-white p-5 sm:p-7"
            >
              <h2 className="text-lg font-bold text-[#111C17]">{c.createRequest}</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-xs font-semibold text-[#52635B]">
                  {c.requestTitle}
                  <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} required className="w-full rounded-lg border border-[#D5DDD8] px-3 py-2.5 text-sm text-[#111C17]" />
                </label>
                <label className="space-y-1.5 text-xs font-semibold text-[#52635B]">
                  {c.category}
                  <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required className="w-full rounded-lg border border-[#D5DDD8] bg-white px-3 py-2.5 text-sm text-[#111C17]">
                    <option value="">{c.category}</option>
                    {sortedCategories.map((item) => (
                      <option key={item.id} value={item.id}>{getLocalizedText(language, item.nameAr, item.nameEn, item.nameFr)}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block space-y-1.5 text-xs font-semibold text-[#52635B]">
                {c.description}
                <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={3} maxLength={2000} className="w-full resize-y rounded-lg border border-[#D5DDD8] px-3 py-2.5 text-sm text-[#111C17]" />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-xs font-semibold text-[#52635B]">
                  {c.budgetMin}
                  <input type="number" min="0" step="1" value={budgetMin} onChange={(e) => setBudgetMin(e.target.value)} className="w-full rounded-lg border border-[#D5DDD8] px-3 py-2.5 text-sm text-[#111C17]" />
                </label>
                <label className="space-y-1.5 text-xs font-semibold text-[#52635B]">
                  {c.budgetMax}
                  <input type="number" min="1" step="1" value={budgetMax} onChange={(e) => setBudgetMax(e.target.value)} className="w-full rounded-lg border border-[#D5DDD8] px-3 py-2.5 text-sm text-[#111C17]" />
                </label>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="space-y-1.5 text-xs font-semibold text-[#52635B]">
                  {c.wilaya}
                  <select value={wilaya} onChange={(e) => { setWilaya(e.target.value); setCommune(''); }} className="w-full rounded-lg border border-[#D5DDD8] bg-white px-3 py-2.5 text-sm text-[#111C17]">
                    <option value="">{c.wilaya}</option>
                    {WILAYAS.map((item) => (
                      <option key={item.id} value={item.nameAr}>{getLocalizedText(language, item.nameAr, item.nameEn, item.nameFr)}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1.5 text-xs font-semibold text-[#52635B]">
                  {c.commune}
                  <select value={commune} onChange={(e) => setCommune(e.target.value)} disabled={!wilaya} className="w-full rounded-lg border border-[#D5DDD8] bg-white px-3 py-2.5 text-sm text-[#111C17] disabled:opacity-50">
                    <option value="">{c.commune}</option>
                    {CHLEF_COMMUNES.map((item) => (
                      <option key={item.id} value={item.nameAr}>{getLocalizedText(language, item.nameAr, item.nameEn, item.nameFr)}</option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-[#C7D3CC] px-3 py-2.5 text-xs font-semibold text-[#52635B]">
                <ImagePlus className="h-4 w-4 text-[#0B3B2C]" />
                {c.image}
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setImageFile(e.target.files?.[0] ?? null)} className="max-w-[180px] text-xs" />
              </label>
              {imageFile && <p className="text-xs text-[#52635B]">{imageFile.name}</p>}
              {formError && <p role="alert" className="text-sm text-red-700">{formError}</p>}
              <div className="flex flex-wrap gap-2">
                <button disabled={submitting} type="submit" className="rounded-lg bg-[#0B3B2C] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
                  {submitting ? c.loading : c.submit}
                </button>
                <button type="button" onClick={() => { setFormOpen(false); resetForm(); }} className="rounded-lg border border-[#E2E7E4] px-4 py-2.5 text-sm font-semibold text-[#52635B]">
                  {c.cancel}
                </button>
              </div>
            </form>
          )}

          <section className="space-y-4">
            <h2 className="text-lg font-bold text-[#111C17]">{c.myRequests}</h2>
            {loading ? (
              <div role="status" aria-busy="true" className="rounded-2xl border border-[#E2E7E4] bg-white p-8 text-center text-sm text-[#52635B]">{c.loading}</div>
            ) : loadError ? (
              <div role="alert" className="rounded-2xl border border-red-200 bg-white p-6">
                <p className="flex items-center gap-2 text-sm font-semibold text-red-800"><AlertCircle className="h-4 w-4" />{c.loadingError}</p>
                <p className="mt-2 break-words text-xs text-red-700">{loadError}</p>
                <button type="button" onClick={() => void loadRequests()} className="mt-4 rounded-lg bg-[#0B3B2C] px-4 py-2 text-xs font-semibold text-white">{c.retry}</button>
              </div>
            ) : requests.length === 0 ? (
              <div className="rounded-2xl border border-[#E2E7E4] bg-white p-8 text-center text-sm text-[#52635B]">{c.noRequests}</div>
            ) : (
              <div className="space-y-4">
                {requests.map((request) => (
                  <article key={request.id} className="space-y-4 rounded-2xl border border-[#E2E7E4] bg-white p-4 sm:p-6">
                    <div className="flex flex-col gap-4 sm:flex-row">
                      {request.imageUrl && (
                        <img src={sanitizeImageUrl(request.imageUrl)} alt={request.title} className="h-28 w-full rounded-xl object-cover sm:w-36" />
                      )}
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-[#111C17]">{request.title}</h3>
                          <span className="rounded-full bg-[#EBF3EF] px-2.5 py-1 text-[11px] font-semibold text-[#0B3B2C]">{copyStatus[request.status]}</span>
                        </div>
                        <p className="text-xs text-[#52635B]">{categoryLabel(request.categoryId)}{request.wilaya ? ` · ${request.commune}, ${request.wilaya}` : ''}</p>
                        {request.description && <p className="whitespace-pre-wrap text-sm text-[#52635B]">{request.description}</p>}
                        {(request.budgetMinDzd !== undefined || request.budgetMaxDzd !== undefined) && (
                          <p className="text-xs text-[#52635B]">
                            {c.price}: {request.budgetMinDzd !== undefined ? formatDzd(request.budgetMinDzd, language) : '—'} – {request.budgetMaxDzd !== undefined ? formatDzd(request.budgetMaxDzd, language) : '—'}
                          </p>
                        )}
                        <p className="text-[11px] text-[#7A8981]">{c.expires}: {new Date(request.expiresAt).toLocaleDateString(language === 'ar' ? 'ar-DZ' : language === 'fr' ? 'fr-DZ' : 'en-GB')}</p>
                      </div>
                    </div>
                    {['open', 'offers_received'].includes(request.status) && (
                      <div className="flex flex-wrap gap-2">
                        <button type="button" disabled={busyId === request.id} onClick={() => void handleCloseRequest(request, 'closed')} className="rounded-lg border border-[#E2E7E4] px-3 py-2 text-xs font-semibold text-[#52635B] disabled:opacity-50">{c.close}</button>
                        <button type="button" disabled={busyId === request.id} onClick={() => void handleCloseRequest(request, 'cancelled')} className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50">{c.cancelRequest}</button>
                        {renderReportButton({ type: 'request', id: request.id })}
                      </div>
                    )}
                    {request.orderId && (
                      <p className="inline-flex items-center gap-2 text-xs font-semibold text-[#0B3B2C]">
                        <CheckCircle2 className="h-4 w-4" />
                        {c.orderPlaced} · {request.orderId}
                      </p>
                    )}
                    <div className="space-y-3 border-t border-[#E2E7E4] pt-4">
                      <h4 className="text-sm font-bold text-[#111C17]">{c.compareOffers} ({request.offers.length})</h4>
                      {request.offers.length === 0 ? (
                        <p className="text-xs text-[#52635B]">{c.noOffers}</p>
                      ) : (
                        <div className="grid gap-3 lg:grid-cols-2">
                          {request.offers.map((offer) => renderOffer(request, offer))}
                        </div>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {reportTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="presentation">
          <form onSubmit={(event) => void handleReport(event)} className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-xl" role="dialog" aria-modal="true" aria-labelledby="find-report-title">
            <h2 id="find-report-title" className="font-bold text-[#111C17]">{c.report}</h2>
            <select value={reportReason} onChange={(e) => setReportReason(e.target.value as HanoutiFindReportReason)} className="w-full rounded-lg border border-[#D5DDD8] bg-white px-3 py-2.5 text-sm">
              <option value="spam">{language === 'ar' ? 'محتوى مزعج' : language === 'fr' ? 'Spam' : 'Spam'}</option>
              <option value="offensive">{language === 'ar' ? 'محتوى مسيء' : language === 'fr' ? 'Contenu offensant' : 'Offensive content'}</option>
              <option value="fraud">{language === 'ar' ? 'احتيال أو معلومات مضللة' : language === 'fr' ? 'Fraude ou fausses informations' : 'Fraud or misleading information'}</option>
              <option value="other">{language === 'ar' ? 'أخرى' : language === 'fr' ? 'Autre' : 'Other'}</option>
            </select>
            <textarea value={reportDetails} onChange={(e) => setReportDetails(e.target.value)} maxLength={1000} rows={3} placeholder={c.reportDetails} className="w-full rounded-lg border border-[#D5DDD8] px-3 py-2.5 text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReportTarget(null)} className="rounded-lg border border-[#E2E7E4] px-3 py-2 text-xs font-semibold text-[#52635B]">{c.cancel}</button>
              <button disabled={reporting} type="submit" className="rounded-lg bg-[#0B3B2C] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">{c.sendReport}</button>
            </div>
          </form>
        </div>
      )}
    </main>
  );
};
