import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Edit3,
  Flag,
  Image as ImageIcon,
  Lock,
  ShieldCheck,
  Star,
  X,
} from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { getLocalizedText } from '../../i18n/translations';
import {
  REVIEW_MAX_ATTACHMENTS,
  REVIEW_MAX_EDITS,
  type Listing,
  type Review,
  type ReviewReportReason,
  type ReviewSortBy,
  type ReviewTargetType,
  type Store,
} from '../../types/marketplace';
import { isAdminRole } from '../../utils/admin';
import {
  canEditReview,
  computeReviewSummary,
  getEditRemainingDays,
  getTargetEligibility,
  sortAndFilterReviews,
  validateReviewForm,
  validateReviewImageFile,
} from '../../utils/reviews';
import { sanitizeImageUrl } from '../../utils/security';

interface ReviewsTrustSectionProps {
  targetType: ReviewTargetType;
  listing?: Listing;
  store?: Store;
}

export const ReviewsTrustSection: React.FC<ReviewsTrustSectionProps> = ({
  targetType,
  listing,
  store,
}) => {
  const {
    language,
    t,
    currentUser,
    orders,
    reviews,
    reviewReports,
    listings,
    uploadReviewImages,
    submitReview,
    editReview,
    reportReview,
    navigateTo,
  } = useMarketplace();

  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);
  const storeId = store?.id ?? listing?.storeId ?? '';

  // Sort & Filter state
  const [sortBy, setSortBy] = useState<ReviewSortBy>('newest');
  const [onlyWithPhotos, setOnlyWithPhotos] = useState(false);
  const [storeScopeTab, setStoreScopeTab] = useState<'direct' | 'all'>('all');

  // New review form state
  const [selectedOrderId, setSelectedOrderId] = useState('');
  const [ratingInput, setRatingInput] = useState(5);
  const [commentInput, setCommentInput] = useState('');
  const [pendingFiles, setPendingFiles] = useState<Array<{ file: File; previewUrl: string }>>([]);
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Edit review inline state
  const [editingReviewId, setEditingReviewId] = useState<string | null>(null);
  const [editRating, setEditRating] = useState(5);
  const [editComment, setEditComment] = useState('');
  const [editExistingUrls, setEditExistingUrls] = useState<string[]>([]);
  const [editNewFiles, setEditNewFiles] = useState<Array<{ file: File; previewUrl: string }>>([]);
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  // Report review state
  const [reportingReviewId, setReportingReviewId] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState<ReviewReportReason>('fake');
  const [reportDetails, setReportDetails] = useState('');
  const [reportError, setReportError] = useState<string | null>(null);
  const [submittingReport, setSubmittingReport] = useState(false);

  // Lightbox image preview
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  const isAdmin = isAdminRole(currentUser?.role);

  // Reviews relevant to this view
  const scopedReviews = useMemo(() => {
    if (targetType === 'store') {
      if (storeScopeTab === 'direct') {
        return reviews.filter((r) => r.storeId === storeId && r.itemType === 'store');
      }
      return reviews.filter((r) => r.storeId === storeId);
    }
    return reviews.filter(
      (r) => r.itemType === targetType && r.listingId === listing?.id
    );
  }, [reviews, targetType, storeScopeTab, storeId, listing?.id]);

  const summary = useMemo(() => computeReviewSummary(scopedReviews), [scopedReviews]);

  const displayedReviews = useMemo(
    () =>
      sortAndFilterReviews(scopedReviews, sortBy, {
        onlyWithPhotos,
        includeHiddenForUserId: currentUser?.id,
        isAdmin,
      }),
    [scopedReviews, sortBy, onlyWithPhotos, currentUser?.id, isAdmin]
  );

  const eligibility = useMemo(
    () =>
      getTargetEligibility({
        targetType,
        listingId: listing?.id,
        storeId,
        store,
        currentUser,
        orders,
        reviews,
      }),
    [targetType, listing?.id, storeId, store, currentUser, orders, reviews]
  );

  const effectiveOrderId =
    eligibility.unreviewedDeliveredOrders.some((o) => o.id === selectedOrderId)
      ? selectedOrderId
      : eligibility.unreviewedDeliveredOrders[0]?.id ?? '';

  const myReportedReviewIds = useMemo(() => {
    if (!currentUser) return new Set<string>();
    return new Set(
      reviewReports
        .filter((rep) => rep.reporterId === currentUser.id)
        .map((rep) => rep.reviewId)
    );
  }, [reviewReports, currentUser]);

  const handleSelectNewFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    setFormError(null);
    const availableSlots = REVIEW_MAX_ATTACHMENTS - pendingFiles.length;
    if (availableSlots <= 0) {
      setFormError(
        txt(
          `الحد الأقصى هو ${REVIEW_MAX_ATTACHMENTS} صور لكل تقييم.`,
          `Maximum ${REVIEW_MAX_ATTACHMENTS} photos allowed per review.`,
          `Maximum ${REVIEW_MAX_ATTACHMENTS} photos autorisées par avis.`
        )
      );
      return;
    }

    const accepted: Array<{ file: File; previewUrl: string }> = [];
    for (const file of files.slice(0, availableSlots)) {
      const check = validateReviewImageFile(file);
      if (!check.valid) {
        setFormError(
          check.errorCode === 'invalid_type'
            ? txt(
                'صيغة الصورة غير مدعومة. استخدم JPG أو PNG أو WEBP أو GIF.',
                'Unsupported image format. Use JPG, PNG, WEBP, or GIF.',
                'Format non pris en charge (JPG, PNG, WEBP, GIF uniquement).'
              )
            : txt(
                'حجم الصورة يتجاوز الحد الأقصى (5 ميغابايت).',
                'Image exceeds the 5 MB size limit.',
                'La photo dépasse la limite de 5 Mo.'
              )
        );
        continue;
      }
      accepted.push({ file, previewUrl: URL.createObjectURL(file) });
    }
    if (accepted.length > 0) {
      setPendingFiles((prev) => [...prev, ...accepted]);
    }
  };

  const handleRemovePendingFile = (idx: number) => {
    setPendingFiles((prev) => {
      const target = prev[idx];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== idx);
    });
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!effectiveOrderId) {
      setFormError(t.reviewEligibilityOnlyDelivered);
      return;
    }

    const formCheck = validateReviewForm(ratingInput, commentInput, pendingFiles.length);
    if (!formCheck.valid) {
      setFormError(
        formCheck.errorCode === 'comment_too_short'
          ? txt(
              'يرجى كتابة تعليق لا يقل عن 3 أحرف.',
              'Please write a comment of at least 3 characters.',
              'Veuillez écrire un commentaire d’au moins 3 caractères.'
            )
          : formCheck.errorCode === 'too_many_photos'
            ? txt(
                'الحد الأقصى هو 3 صور فقط.',
                'Maximum 3 photos allowed.',
                'Maximum 3 photos autorisées.'
              )
            : txt(
                'يرجى اختيار تقييم من 1 إلى 5 نجوم.',
                'Please select a rating between 1 and 5 stars.',
                'Veuillez sélectionner une note entre 1 et 5 étoiles.'
              )
      );
      return;
    }

    setSubmitting(true);
    try {
      let attachmentUrls: string[] = [];
      if (pendingFiles.length > 0) {
        const uploaded = await uploadReviewImages(pendingFiles.map((p) => p.file));
        if (uploaded.error) {
          setFormError(uploaded.error);
          return;
        }
        attachmentUrls = uploaded.urls ?? [];
      }

      const res = await submitReview({
        itemType: targetType,
        listingId: targetType === 'store' ? undefined : listing?.id,
        storeId,
        orderId: effectiveOrderId,
        rating: ratingInput,
        comment: commentInput.trim(),
        attachmentUrls,
      });

      if (!res.ok) {
        setFormError(res.error ?? 'Failed to publish review');
        return;
      }

      for (const item of pendingFiles) {
        URL.revokeObjectURL(item.previewUrl);
      }
      setPendingFiles([]);
      setCommentInput('');
      setRatingInput(5);
    } finally {
      setSubmitting(false);
    }
  };

  const startEditing = (rev: Review) => {
    setEditingReviewId(rev.id);
    setEditRating(rev.rating);
    setEditComment(rev.comment);
    setEditExistingUrls(rev.attachmentUrls);
    setEditNewFiles([]);
    setEditError(null);
  };

  const cancelEditing = () => {
    for (const item of editNewFiles) {
      URL.revokeObjectURL(item.previewUrl);
    }
    setEditingReviewId(null);
    setEditNewFiles([]);
    setEditError(null);
  };

  const handleSelectEditFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;

    setEditError(null);
    const totalNow = editExistingUrls.length + editNewFiles.length;
    const slots = REVIEW_MAX_ATTACHMENTS - totalNow;
    if (slots <= 0) {
      setEditError(
        txt(
          `الحد الأقصى هو ${REVIEW_MAX_ATTACHMENTS} صور لكل تقييم.`,
          `Maximum ${REVIEW_MAX_ATTACHMENTS} photos allowed.`,
          `Maximum ${REVIEW_MAX_ATTACHMENTS} photos autorisées.`
        )
      );
      return;
    }

    const accepted: Array<{ file: File; previewUrl: string }> = [];
    for (const file of files.slice(0, slots)) {
      const check = validateReviewImageFile(file);
      if (!check.valid) {
        setEditError(
          check.errorCode === 'invalid_type'
            ? txt(
                'صيغة الصورة غير مدعومة.',
                'Unsupported image format.',
                'Format d’image non pris en charge.'
              )
            : txt('حجم الصورة يتجاوز 5 ميغابايت.', 'Image exceeds 5 MB.', 'Image > 5 Mo.')
        );
        continue;
      }
      accepted.push({ file, previewUrl: URL.createObjectURL(file) });
    }
    if (accepted.length > 0) {
      setEditNewFiles((prev) => [...prev, ...accepted]);
    }
  };

  const handleSaveEdit = async (reviewId: string) => {
    setEditError(null);
    const totalPhotos = editExistingUrls.length + editNewFiles.length;
    const check = validateReviewForm(editRating, editComment, totalPhotos);
    if (!check.valid) {
      setEditError(
        check.errorCode === 'comment_too_short'
          ? txt(
              'يرجى كتابة تعليق لا يقل عن 3 أحرف.',
              'Comment must be at least 3 characters.',
              'Le commentaire doit contenir au moins 3 caractères.'
            )
          : txt('تحقق من التقييم والصور.', 'Please check rating and photos.', 'Vérifiez la note et les photos.')
      );
      return;
    }

    setSavingEdit(true);
    try {
      let uploadedUrls: string[] = [];
      if (editNewFiles.length > 0) {
        const up = await uploadReviewImages(editNewFiles.map((p) => p.file));
        if (up.error) {
          setEditError(up.error);
          return;
        }
        uploadedUrls = up.urls ?? [];
      }

      const res = await editReview({
        reviewId,
        rating: editRating,
        comment: editComment.trim(),
        attachmentUrls: [...editExistingUrls, ...uploadedUrls].slice(0, REVIEW_MAX_ATTACHMENTS),
      });

      if (!res.ok) {
        setEditError(res.error ?? 'Update failed');
        return;
      }
      cancelEditing();
    } finally {
      setSavingEdit(false);
    }
  };

  const handleReportSubmit = async (e: React.FormEvent, reviewId: string) => {
    e.preventDefault();
    setReportError(null);
    setSubmittingReport(true);
    try {
      const res = await reportReview({
        reviewId,
        reason: reportReason,
        details: reportDetails.trim(),
      });
      if (!res.ok) {
        setReportError(res.error ?? 'Failed to submit report');
        return;
      }
      setReportingReviewId(null);
      setReportDetails('');
      setReportReason('fake');
    } finally {
      setSubmittingReport(false);
    }
  };

  const getListingTitleForReview = (rev: Review): string | null => {
    if (!rev.listingId) return null;
    const found = listings.find((l) => l.id === rev.listingId);
    if (!found) return null;
    return language === 'ar' ? found.titleAr : found.titleEn || found.titleAr;
  };

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(
      language === 'ar' ? 'ar-DZ' : language === 'fr' ? 'fr-DZ' : 'en-GB',
      { year: 'numeric', month: 'short', day: 'numeric' }
    );

  return (
    <section className="space-y-8 pt-6 border-t border-[#E2E7E4]">
      {/* Section Header + Store Scope Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0B3B2C]" />
            <h2 className="text-xl sm:text-2xl font-bold text-[#111C17]">
              {t.reviewsTitle}
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#52635B]">
            {txt(
              'جميع التقييمات المنشورة موثّقة ومرتبطة بطلبات مكتملة التسليم لضمان الثقة والشفافية.',
              'Published reviews are verified against delivered orders to protect marketplace trust.',
              'Les avis publiés sont vérifiés par rapport aux commandes livrées.'
            )}
          </p>
        </div>

        {targetType === 'store' && (
          <div className="inline-flex rounded-xl border border-[#E2E7E4] bg-white p-1 self-start">
            <button
              type="button"
              onClick={() => setStoreScopeTab('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                storeScopeTab === 'all'
                  ? 'bg-[#0B3B2C] text-white'
                  : 'text-[#52635B] hover:text-[#111C17]'
              }`}
            >
              {t.allStoreReviewsTab}
            </button>
            <button
              type="button"
              onClick={() => setStoreScopeTab('direct')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                storeScopeTab === 'direct'
                  ? 'bg-[#0B3B2C] text-white'
                  : 'text-[#52635B] hover:text-[#111C17]'
              }`}
            >
              {t.storeReviewsTab}
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Rating Summary + Verified Submission Gate */}
        <div className="lg:col-span-5 space-y-5">
          {/* Rating Summary Card */}
          <div className="bg-white border border-[#E2E7E4] rounded-2xl p-6 space-y-5">
            <div className="flex items-center gap-5">
              <div className="text-center shrink-0 min-w-[84px]">
                <div className="text-4xl font-bold text-[#0B3B2C] tabular-nums">
                  {summary.total > 0 ? summary.average.toFixed(1) : '0.0'}
                </div>
                <div className="flex items-center justify-center gap-0.5 mt-1">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Star
                      key={star}
                      className={`w-4 h-4 ${
                        summary.total > 0 && star <= Math.round(summary.average)
                          ? 'fill-[#C59B38] text-[#C59B38]'
                          : 'text-[#E2E7E4]'
                      }`}
                    />
                  ))}
                </div>
                <div className="text-xs text-[#52635B] mt-1 tabular-nums">
                  {summary.total > 0
                    ? `${summary.total} ${t.reviewCountLabel}`
                    : t.noReviewsYet}
                </div>
              </div>

              <div className="flex-1 space-y-1.5">
                {([5, 4, 3, 2, 1] as const).map((starLevel) => {
                  const count = summary.distribution[starLevel];
                  const pct = summary.total > 0 ? Math.round((count / summary.total) * 100) : 0;
                  return (
                    <div key={starLevel} className="flex items-center gap-2 text-xs">
                      <span className="w-7 text-[#111C17] font-semibold tabular-nums flex items-center gap-0.5">
                        {starLevel}
                        <Star className="w-3 h-3 fill-[#C59B38] text-[#C59B38]" />
                      </span>
                      <div className="flex-1 h-2 rounded-full bg-[#F3F5F2] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#C59B38] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-7 text-end text-[#52635B] tabular-nums">{count}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Write Review Card (Strictly gated by delivered purchase) */}
          <div className="bg-white border border-[#E2E7E4] rounded-2xl p-6 space-y-4">
            <h3 className="text-lg font-bold text-[#111C17]">
              {targetType === 'store'
                ? txt('تقييم المتجر والتاجر', 'Rate Store & Merchant', 'Évaluer la boutique')
                : t.writeReview}
            </h3>

            {eligibility.reason === 'auth_required' && (
              <div className="p-4 rounded-xl bg-[#FAFBF9] border border-[#E2E7E4] space-y-3">
                <div className="flex items-start gap-2.5 text-sm text-[#52635B]">
                  <Lock className="w-4 h-4 text-[#0B3B2C] shrink-0 mt-0.5" />
                  <span>{t.loginRequiredReview}</span>
                </div>
                <button
                  type="button"
                  onClick={() => navigateTo('account')}
                  className="px-4 py-2 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] text-white text-xs font-semibold cursor-pointer"
                >
                  {t.signIn}
                </button>
              </div>
            )}

            {eligibility.reason === 'self_store' && (
              <div className="p-4 rounded-xl bg-[#FBF6E9] border border-[#C59B38]/35 text-xs sm:text-sm text-[#8E6B16] flex items-start gap-2">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{t.reviewEligibilitySelfStore}</span>
              </div>
            )}

            {eligibility.reason === 'no_purchase' && (
              <div className="p-4 rounded-xl bg-[#FAFBF9] border border-[#E2E7E4] text-xs sm:text-sm text-[#52635B] flex items-start gap-2.5">
                <Lock className="w-4 h-4 text-[#0B3B2C] shrink-0 mt-0.5" />
                <span>{t.reviewEligibilityOnlyDelivered}</span>
              </div>
            )}

            {eligibility.reason === 'pending_delivery' && (
              <div className="p-4 rounded-xl bg-[#FBF6E9] border border-[#C59B38]/35 text-xs sm:text-sm text-[#8E6B16] flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{t.reviewEligibilityPendingDelivery}</span>
              </div>
            )}

            {eligibility.reason === 'already_reviewed' && (
              <div className="p-4 rounded-xl bg-[#EBF3EF] border border-[#0B3B2C]/25 text-xs sm:text-sm text-[#0B3B2C] flex items-start gap-2.5">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{t.reviewEligibilityAlreadyReviewed}</span>
              </div>
            )}

            {eligibility.canReview && (
              <form onSubmit={(e) => void handleReviewSubmit(e)} className="space-y-4">
                <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#EBF3EF] text-[#0B3B2C] text-xs font-semibold">
                  <ShieldCheck className="w-4 h-4" />
                  <span>{t.verifiedBuyerBadge}</span>
                </div>

                {eligibility.unreviewedDeliveredOrders.length > 1 ? (
                  <div>
                    <label className="block text-xs font-semibold text-[#111C17] mb-1.5">
                      {t.reviewOrderSelectLabel}
                    </label>
                    <select
                      value={effectiveOrderId}
                      onChange={(e) => setSelectedOrderId(e.target.value)}
                      className="w-full h-10 px-3 rounded-lg border border-[#E2E7E4] text-xs sm:text-sm bg-white font-mono-tabular"
                    >
                      {eligibility.unreviewedDeliveredOrders.map((ord) => (
                        <option key={ord.id} value={ord.id}>
                          {ord.id} — {formatDate(ord.deliveredAt ?? ord.createdAt)}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <p className="text-xs text-[#52635B] font-mono-tabular">
                    {txt('الطلب المؤكد:', 'Verified Order:', 'Commande vérifiée :')}{' '}
                    <span className="font-bold text-[#0B3B2C]">{effectiveOrderId}</span>
                  </p>
                )}

                <div>
                  <label className="block text-xs font-semibold text-[#111C17] mb-1.5">
                    {t.ratingLabel}
                  </label>
                  <div className="flex items-center gap-1.5">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        onClick={() => setRatingInput(star)}
                        className="p-1 cursor-pointer"
                        aria-label={`${star} stars`}
                      >
                        <Star
                          className={`w-6 h-6 transition-colors ${
                            star <= ratingInput
                              ? 'fill-[#C59B38] text-[#C59B38]'
                              : 'text-[#E2E7E4]'
                          }`}
                        />
                      </button>
                    ))}
                    <span className="text-xs font-bold text-[#111C17] ms-2 tabular-nums">
                      {ratingInput} / 5
                    </span>
                  </div>
                </div>

                <div>
                  <textarea
                    rows={3}
                    required
                    minLength={3}
                    value={commentInput}
                    onChange={(e) => setCommentInput(e.target.value)}
                    placeholder={t.commentPlaceholder}
                    className="w-full p-3 rounded-lg border border-[#E2E7E4] text-sm focus:outline-none focus:border-[#0B3B2C]"
                  />
                </div>

                {/* Real Photo Attachments (Supabase Storage) */}
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] text-xs font-semibold text-[#0B3B2C] cursor-pointer">
                      <Camera className="w-4 h-4" />
                      <span>{t.uploadReviewPhotosBtn}</span>
                      <input
                        type="file"
                        multiple
                        accept="image/jpeg,image/png,image/webp,image/gif"
                        disabled={pendingFiles.length >= REVIEW_MAX_ATTACHMENTS || submitting}
                        onChange={handleSelectNewFiles}
                        className="sr-only"
                      />
                    </label>
                    <span className="text-[11px] text-[#52635B]">{t.uploadReviewPhotosHint}</span>
                  </div>

                  {pendingFiles.length > 0 && (
                    <div className="flex flex-wrap gap-2.5">
                      {pendingFiles.map((item, idx) => (
                        <div
                          key={item.previewUrl}
                          className="relative w-20 h-20 rounded-xl overflow-hidden border border-[#E2E7E4]"
                        >
                          <img
                            src={item.previewUrl}
                            alt=""
                            className="w-full h-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemovePendingFile(idx)}
                            aria-label="Remove photo"
                            className="absolute top-1 end-1 w-5 h-5 rounded-full bg-[#111C17]/80 text-white inline-flex items-center justify-center cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {formError && (
                  <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                    {formError}
                  </div>
                )}

                <div className="space-y-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full h-11 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
                  >
                    {submitting
                      ? txt('جاري النشر...', 'Publishing...', 'Publication...')
                      : t.submitReview}
                  </button>
                  <p className="text-[11px] text-[#52635B]">{t.editPolicyNotice}</p>
                </div>
              </form>
            )}
          </div>
        </div>

        {/* Right Column: Review Controls + Verified Review Cards */}
        <div className="lg:col-span-7 space-y-4">
          <div className="bg-white border border-[#E2E7E4] rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  ['newest', t.sortReviewsNewest],
                  ['highest', t.sortReviewsHighest],
                  ['lowest', t.sortReviewsLowest],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSortBy(key)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                    sortBy === key
                      ? 'bg-[#0B3B2C] text-white'
                      : 'bg-[#FAFBF9] border border-[#E2E7E4] text-[#52635B] hover:text-[#111C17]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setOnlyWithPhotos((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border transition-colors ${
                onlyWithPhotos
                  ? 'border-[#C59B38] bg-[#FBF6E9] text-[#8E6B16]'
                  : 'border-[#E2E7E4] bg-white text-[#52635B] hover:text-[#111C17]'
              }`}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>
                {t.filterWithPhotos} ({summary.withPhotosCount})
              </span>
            </button>
          </div>

          {displayedReviews.length === 0 ? (
            <div className="bg-white border border-[#E2E7E4] rounded-2xl p-8 text-center text-sm text-[#52635B]">
              {onlyWithPhotos
                ? txt(
                    'لا توجد تقييمات مرفقة بصور حالياً.',
                    'No reviews with photos yet.',
                    'Aucun avis avec photo pour le moment.'
                  )
                : txt(
                    'لا توجد تقييمات منشورة بعد. سيظهر هنا رأي أول مشتري موثّق.',
                    'No published reviews yet. Verified customer reviews will appear here.',
                    'Aucun avis publié pour le moment.'
                  )}
            </div>
          ) : (
            <div className="space-y-4">
              {displayedReviews.map((rev) => {
                const editStatus = canEditReview(rev, currentUser?.id);
                const isEditing = editingReviewId === rev.id;
                const isReporting = reportingReviewId === rev.id;
                const alreadyReported = myReportedReviewIds.has(rev.id);
                const linkedItemTitle =
                  targetType === 'store' ? getListingTitleForReview(rev) : null;
                const editsLeft = Math.max(0, REVIEW_MAX_EDITS - rev.editCount);
                const daysLeft = getEditRemainingDays(rev);

                return (
                  <article
                    key={rev.id}
                    className={`bg-white border rounded-2xl p-5 space-y-3.5 ${
                      rev.status !== 'published'
                        ? 'border-amber-300 bg-amber-50/40'
                        : 'border-[#E2E7E4]'
                    }`}
                  >
                    {/* Header Row */}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-[#111C17]">
                            {rev.authorName}
                          </span>
                          {rev.isVerifiedPurchase && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#EBF3EF] text-[#0B3B2C] text-[11px] font-semibold">
                              <ShieldCheck className="w-3 h-3 text-[#0B3B2C]" />
                              {t.verifiedBuyerBadge}
                            </span>
                          )}
                          {rev.editCount > 0 && (
                            <span className="text-[11px] text-[#52635B] bg-[#FAFBF9] border border-[#E2E7E4] px-2 py-0.5 rounded-md">
                              {t.editedReviewBadge}
                            </span>
                          )}
                          {rev.status !== 'published' && (
                            <span className="text-[11px] font-semibold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-md">
                              {rev.status === 'hidden'
                                ? txt('مخفي للمراجعة', 'Hidden', 'Masqué')
                                : txt('محذوف', 'Removed', 'Supprimé')}
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#52635B] flex flex-wrap items-center gap-2">
                          <span>{formatDate(rev.createdAt)}</span>
                          {linkedItemTitle && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-medium text-[#0B3B2C]">{linkedItemTitle}</span>
                            </>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1 tabular-nums">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <Star
                            key={star}
                            className={`w-4 h-4 ${
                              star <= rev.rating
                                ? 'fill-[#C59B38] text-[#C59B38]'
                                : 'text-[#E2E7E4]'
                            }`}
                          />
                        ))}
                        <span className="text-xs font-bold text-[#111C17] ms-1">
                          {rev.rating}.0
                        </span>
                      </div>
                    </div>

                    {rev.moderationNote && rev.status !== 'published' && (
                      <div className="p-2.5 rounded-lg bg-amber-100/70 text-xs text-amber-900">
                        {rev.moderationNote}
                      </div>
                    )}

                    {/* Inline Edit Mode vs Display Mode */}
                    {isEditing ? (
                      <div className="p-4 rounded-xl bg-[#FAFBF9] border border-[#E2E7E4] space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#52635B]">
                          <span>{t.editPolicyNotice}</span>
                          <span className="font-semibold text-[#0B3B2C] tabular-nums">
                            {editsLeft} {t.editsRemainingLabel} · {daysLeft}{' '}
                            {txt('أيام متبقية', 'days left', 'jours restants')}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() => setEditRating(star)}
                              className="p-0.5 cursor-pointer"
                            >
                              <Star
                                className={`w-5 h-5 ${
                                  star <= editRating
                                    ? 'fill-[#C59B38] text-[#C59B38]'
                                    : 'text-[#E2E7E4]'
                                }`}
                              />
                            </button>
                          ))}
                        </div>

                        <textarea
                          rows={3}
                          value={editComment}
                          onChange={(e) => setEditComment(e.target.value)}
                          className="w-full p-3 rounded-lg border border-[#E2E7E4] bg-white text-sm"
                        />

                        <div className="space-y-2">
                          <div className="flex flex-wrap gap-2">
                            {editExistingUrls.map((url, idx) => {
                              const safeUrl = sanitizeImageUrl(url);
                              if (!safeUrl) return null;
                              return (
                                <div
                                  key={safeUrl}
                                  className="relative w-16 h-16 rounded-lg overflow-hidden border border-[#E2E7E4]"
                                >
                                  <img
                                    src={safeUrl}
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditExistingUrls((prev) =>
                                      prev.filter((_, i) => i !== idx)
                                    )
                                  }
                                  className="absolute top-0.5 end-0.5 w-4 h-4 rounded-full bg-[#111C17]/80 text-white inline-flex items-center justify-center cursor-pointer"
                                >
                                  <X className="w-2.5 h-2.5" />
                                </button>
                              </div>
                              );
                            })}
                            {editNewFiles.map((item, idx) => (
                              <div
                                key={item.previewUrl}
                                className="relative w-16 h-16 rounded-lg overflow-hidden border border-[#0B3B2C]"
                              >
                                <img
                                  src={item.previewUrl}
                                  alt=""
                                  className="w-full h-full object-cover"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    URL.revokeObjectURL(item.previewUrl);
                                    setEditNewFiles((prev) => prev.filter((_, i) => i !== idx));
                                  }}
                                  className="absolute top-0.5 end-0.5 w-4 h-4 rounded-full bg-[#111C17]/80 text-white inline-flex items-center justify-center cursor-pointer"
                                >
                                  <X className="w-2.5 h-2.5" />
                                </button>
                              </div>
                            ))}
                          </div>

                          {editExistingUrls.length + editNewFiles.length <
                            REVIEW_MAX_ATTACHMENTS && (
                            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E7E4] bg-white text-xs font-semibold text-[#0B3B2C] cursor-pointer">
                              <Camera className="w-3.5 h-3.5" />
                              <span>{t.uploadReviewPhotosBtn}</span>
                              <input
                                type="file"
                                multiple
                                accept="image/jpeg,image/png,image/webp,image/gif"
                                onChange={handleSelectEditFiles}
                                className="sr-only"
                              />
                            </label>
                          )}
                        </div>

                        {editError && (
                          <p className="text-xs text-red-700">{editError}</p>
                        )}

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={savingEdit}
                            onClick={() => void handleSaveEdit(rev.id)}
                            className="px-4 py-2 rounded-lg bg-[#0B3B2C] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                          >
                            {savingEdit
                              ? txt('جاري الحفظ...', 'Saving...', 'Enregistrement...')
                              : t.saveReviewEditBtn}
                          </button>
                          <button
                            type="button"
                            onClick={cancelEditing}
                            className="px-3.5 py-2 rounded-lg border border-[#E2E7E4] bg-white text-xs font-semibold text-[#52635B] cursor-pointer"
                          >
                            {t.cancelEditBtn}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <p className="text-sm text-[#111C17] leading-relaxed whitespace-pre-line">
                          {rev.comment}
                        </p>

                        {rev.attachmentUrls.length > 0 && (
                          <div className="flex flex-wrap gap-2.5 pt-1">
                            {rev.attachmentUrls
                              .map((url) => sanitizeImageUrl(url))
                              .filter((url): url is string => Boolean(url))
                              .map((safeUrl, idx) => (
                                <button
                                  key={`${rev.id}-img-${idx}`}
                                  type="button"
                                  onClick={() => setLightboxUrl(safeUrl)}
                                  className="w-20 h-20 rounded-xl overflow-hidden border border-[#E2E7E4] hover:border-[#0B3B2C] cursor-pointer transition-colors"
                                >
                                  <img
                                    src={safeUrl}
                                    alt=""
                                    loading="lazy"
                                    decoding="async"
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                              ))}
                          </div>
                        )}
                      </>
                    )}

                    {/* Card Footer Actions: Author Edit / User Report */}
                    <div className="pt-2 border-t border-[#E2E7E4]/70 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-3">
                        {currentUser?.id === rev.authorId && !isEditing && (
                          editStatus.allowed ? (
                            <button
                              type="button"
                              onClick={() => startEditing(rev)}
                              className="inline-flex items-center gap-1.5 text-[#0B3B2C] hover:underline font-semibold cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>
                                {t.editReviewBtn} ({editsLeft}/{REVIEW_MAX_EDITS})
                              </span>
                            </button>
                          ) : (
                            <span className="text-[11px] text-[#52635B]">
                              {editStatus.reason === 'max_edits'
                                ? txt(
                                    'تم بلوغ الحد الأقصى للتعديلات (3)',
                                    'Maximum 3 edits reached',
                                    'Limite de 3 modifications atteinte'
                                  )
                                : editStatus.reason === 'window_expired'
                                  ? txt(
                                      'انتهت مدة التعديل المسموحة (7 أيام)',
                                      '7-day edit window expired',
                                      'Délai de 7 jours expiré'
                                    )
                                  : ''}
                            </span>
                          )
                        )}
                      </div>

                      {currentUser &&
                        currentUser.id !== rev.authorId &&
                        rev.status === 'published' && (
                          alreadyReported ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8E6B16]">
                              <Flag className="w-3 h-3" />
                              <span>{t.alreadyReportedLabel}</span>
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                setReportingReviewId(isReporting ? null : rev.id);
                                setReportError(null);
                              }}
                              className="inline-flex items-center gap-1 text-[#52635B] hover:text-red-700 font-medium cursor-pointer"
                            >
                              <Flag className="w-3.5 h-3.5" />
                              <span>{t.reportReviewBtn}</span>
                            </button>
                          )
                        )}
                    </div>

                    {/* Inline Report Form */}
                    {isReporting && (
                      <form
                        onSubmit={(e) => void handleReportSubmit(e, rev.id)}
                        className="p-4 rounded-xl bg-red-50/50 border border-red-200 space-y-3"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-red-900">
                            {t.reportReviewTitle}
                          </span>
                          <button
                            type="button"
                            onClick={() => setReportingReviewId(null)}
                            className="text-red-700 cursor-pointer"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>

                        <select
                          value={reportReason}
                          onChange={(e) => setReportReason(e.target.value as ReviewReportReason)}
                          className="w-full h-9 px-3 rounded-lg border border-red-200 bg-white text-xs font-semibold"
                        >
                          <option value="fake">{t.reportReasonFake}</option>
                          <option value="spam">{t.reportReasonSpam}</option>
                          <option value="offensive">{t.reportReasonOffensive}</option>
                          <option value="irrelevant">{t.reportReasonIrrelevant}</option>
                          <option value="other">{t.reportReasonOther}</option>
                        </select>

                        <textarea
                          rows={2}
                          value={reportDetails}
                          onChange={(e) => setReportDetails(e.target.value)}
                          placeholder={t.reportDetailsPlaceholder}
                          className="w-full p-2.5 rounded-lg border border-red-200 bg-white text-xs"
                        />

                        {reportError && (
                          <p className="text-xs text-red-700">{reportError}</p>
                        )}

                        <button
                          type="submit"
                          disabled={submittingReport}
                          className="px-4 py-1.5 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                        >
                          {submittingReport
                            ? txt('جاري الإرسال...', 'Sending...', 'Envoi...')
                            : t.submitReportBtn}
                        </button>
                      </form>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Photo Lightbox Modal */}
      {lightboxUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxUrl(null)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-2xl w-full bg-white rounded-2xl overflow-hidden border border-[#E2E7E4]"
          >
            <button
              type="button"
              onClick={() => setLightboxUrl(null)}
              aria-label="Close preview"
              className="absolute top-3 end-3 w-9 h-9 rounded-full bg-[#111C17]/80 text-white inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <img
              src={sanitizeImageUrl(lightboxUrl) ?? ''}
              alt=""
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-full max-h-[80vh] object-contain bg-[#111C17]"
            />
          </div>
        </div>
      )}
    </section>
  );
};
