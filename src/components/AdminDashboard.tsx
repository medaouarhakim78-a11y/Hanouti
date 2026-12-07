import React, { useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  Flag,
  FolderTree,
  LayoutDashboard,
  MessageSquareWarning,
  Package,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Star,
  Store as StoreIcon,
  Trash2,
  Truck,
  Users,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  getComplaintStatusLabel,
  getLocalizedText,
  getRoleLabel,
} from '../i18n/translations';
import { canAccessModerationDashboard } from '../utils/admin';
import { sanitizeImageUrl } from '../utils/security';
import { AdminAccessDenied } from './admin/AdminAccessDenied';
import { AdminCategoriesTab } from './admin/AdminCategoriesTab';
import { AdminListingsTab } from './admin/AdminListingsTab';
import { AdminMerchantsTab } from './admin/AdminMerchantsTab';
import { AdminCouriersTab } from './admin/AdminCouriersTab';
import { AdminOrdersTab } from './admin/AdminOrdersTab';
import { AdminOverviewTab, type AdminSectionKey } from './admin/AdminOverviewTab';
import { AdminRolesAuditTab } from './admin/AdminRolesAuditTab';
import { AdminUsersTab } from './admin/AdminUsersTab';
import { AdminFindTab } from './admin/AdminFindTab';
import { AdminProductCatalogTab } from './admin/AdminProductCatalogTab';
import type { ComplaintStatus, ReviewReportReason } from '../types/marketplace';

export const AdminDashboard: React.FC = () => {
  const {
    language,
    t,
    currentUser,
    adminProfiles,
    stores,
    complaints,
    reviews,
    reviewReports,
    listings,
    isLoadingData,
    adminDataStatus,
    adminDataErrors,
    adminDataHasLoaded,
    refreshData,
    updateComplaintStatus,
    moderateReview,
    dismissReviewReport,
    deleteReview,
  } = useMarketplace();

  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);
  const isContentModerator = currentUser?.role === 'moderator';

  const [section, setSection] = useState<AdminSectionKey>('overview');
  const [noteMap, setNoteMap] = useState<Record<string, string>>({});
  const [modNoteMap, setModNoteMap] = useState<Record<string, string>>({});
  const [complaintQuery, setComplaintQuery] = useState('');
  const [complaintStatusFilter, setComplaintStatusFilter] = useState<'all' | ComplaintStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const filteredComplaints = useMemo(() => {
    const q = complaintQuery.trim().toLowerCase();
    return complaints.filter((c) => {
      if (complaintStatusFilter !== 'all' && c.status !== complaintStatusFilter) return false;
      if (!q) return true;
      return [c.trackingCode, c.reporterName, c.reporterEmail, c.subject, c.details]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [complaints, complaintQuery, complaintStatusFilter]);

  if (!canAccessModerationDashboard(currentUser)) {
    return <AdminAccessDenied />;
  }

  const activeSection: AdminSectionKey = isContentModerator ? 'reviews' : section;
  const visibleReports = isContentModerator
    ? reviewReports.filter((report) => report.status === 'pending')
    : reviewReports;
  const pendingStoresCount = stores.filter(
    (s) => (s.approvalStatus ?? 'approved') === 'pending'
  ).length;
  const pendingCouriersCount = adminProfiles.filter(
    (profile) => profile.role === 'courier' && profile.registrationStatus === 'pending'
  ).length;
  const openComplaintsCount = complaints.filter((c) => c.status !== 'resolved').length;
  const pendingReportsCount = reviewReports.filter((r) => r.status === 'pending').length;

  const navItems: Array<{
    key: AdminSectionKey;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    {
      key: 'overview',
      label: txt('الإحصائيات العامة', 'Overview & Stats', 'Vue générale'),
      icon: LayoutDashboard,
    },
    {
      key: 'customers',
      label: txt('العملاء والحسابات', 'Customers & Users', 'Clients & Comptes'),
      icon: Users,
    },
    {
      key: 'merchants',
      label: txt('التجار والمتاجر', 'Merchants & Stores', 'Commerçants'),
      icon: StoreIcon,
      badge: pendingStoresCount,
    },
    {
      key: 'couriers',
      label: txt('عمال التوصيل', 'Delivery Workers', 'Livreurs'),
      icon: Truck,
      badge: pendingCouriersCount,
    },
    {
      key: 'listings',
      label: txt('المنتجات والخدمات', 'Products & Services', 'Produits & Services'),
      icon: Package,
    },
    {
      key: 'catalog',
      label: txt('كتالوج SAVER', 'SAVER Catalog', 'Catalogue SAVER'),
      icon: Package,
    },
    {
      key: 'orders',
      label: txt('الطلبات والتوصيل', 'Orders & Delivery', 'Commandes'),
      icon: ShoppingBag,
    },
    {
      key: 'find',
      label: txt('HANOUTI FIND', 'HANOUTI FIND', 'HANOUTI FIND'),
      icon: Search,
    },
    {
      key: 'reviews',
      label: t.reviewsModerationTab,
      icon: Star,
      badge: pendingReportsCount,
    },
    {
      key: 'categories',
      label: txt('التصنيفات والأقسام', 'Categories', 'Catégories'),
      icon: FolderTree,
    },
    {
      key: 'complaints',
      label: t.complaintsQueue,
      icon: MessageSquareWarning,
      badge: openComplaintsCount,
    },
    {
      key: 'roles-audit',
      label: txt('المشرفون وسجل التدقيق', 'Admins & Audit Log', 'Admins & Audit'),
      icon: ShieldCheck,
    },
  ];

  const visibleNavItems = isContentModerator
    ? navItems.filter((item) => item.key === 'reviews')
    : navItems;

  const getReportReasonLabel = (reason: ReviewReportReason): string => {
    if (reason === 'fake') return t.reportReasonFake;
    if (reason === 'spam') return t.reportReasonSpam;
    if (reason === 'offensive') return t.reportReasonOffensive;
    if (reason === 'irrelevant') return t.reportReasonIrrelevant;
    return t.reportReasonOther;
  };

  const activeNav = visibleNavItems.find((n) => n.key === activeSection) ?? visibleNavItems[0];

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Desktop Sidebar (256px) */}
        <aside className="hidden lg:block w-64 shrink-0 bg-white border border-[#E2E7E4] rounded-2xl p-3 space-y-1 sticky top-20">
          <div className="px-3 py-2.5 border-b border-[#E2E7E4] mb-2 space-y-1">
            <div className="text-[11px] font-bold uppercase tracking-wide text-[#8E6B16]">
              {getRoleLabel(currentUser!.role, language)}
            </div>
            <div className="text-sm font-bold text-[#111C17] truncate">
              {currentUser!.fullName}
            </div>
          </div>

          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.key;
            return (
              <button
                key={item.key}
                type="button"
                onClick={() => setSection(item.key)}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#0B3B2C] text-white'
                    : 'text-[#52635B] hover:bg-[#FAFBF9] hover:text-[#111C17]'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                </span>
                {item.badge !== undefined && item.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                      active ? 'bg-[#C59B38] text-[#111C17]' : 'bg-red-100 text-red-800'
                    }`}
                  >
                    {item.badge}
                  </span>
                )}
              </button>
            );
          })}
        </aside>

        {/* Main Workspace */}
        <div className="flex-1 min-w-0 w-full space-y-5">
          {/* Top Bar */}
          <header className="bg-white border border-[#E2E7E4] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="text-xs font-semibold text-[#8E6B16]">
                {t.adminDashTitle} · {activeNav.label}
              </div>
              <h1 className="text-lg sm:text-2xl font-bold text-[#111C17]">{activeNav.label}</h1>
            </div>

            <div className="flex items-center gap-2.5">
              <span className="px-3 py-1.5 rounded-lg bg-[#EBF3EF] text-[#0B3B2C] text-xs font-bold">
                {getRoleLabel(currentUser!.role, language)}
              </span>
              <button
                type="button"
                disabled={refreshing || isLoadingData || adminDataStatus === 'loading'}
                onClick={async () => {
                  setRefreshing(true);
                  try {
                    await refreshData();
                  } finally {
                    setRefreshing(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] text-xs font-semibold text-[#111C17] cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing || isLoadingData || adminDataStatus === 'loading' ? 'animate-spin' : ''}`} />
                <span>{txt('تحديث', 'Refresh', 'Actualiser')}</span>
              </button>
            </div>
          </header>

          {/* Mobile Section Navigation */}
          <nav className="lg:hidden flex gap-2 overflow-x-auto pb-1">
            {visibleNavItems.map((item) => {
              const active = activeSection === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => setSection(item.key)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#0B3B2C] text-white'
                      : 'bg-white border border-[#E2E7E4] text-[#52635B]'
                  }`}
                >
                  <span>{item.label}</span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold tabular-nums ${
                        active ? 'bg-[#C59B38] text-[#111C17]' : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {adminDataStatus === 'error' ||
          (adminDataStatus === 'loading' && !adminDataHasLoaded) ? (
            <section
              role={adminDataStatus === 'error' ? 'alert' : 'status'}
              aria-live="polite"
              className="bg-white border border-[#E2E7E4] rounded-xl p-6 space-y-3"
            >
              <p className="text-sm font-semibold text-[#111C17]">
                {adminDataStatus === 'loading'
                  ? txt('جارٍ تحميل بيانات الإدارة...', 'Loading administration data...', 'Chargement des données administratives...')
                  : txt('تعذر تحميل بيانات الإدارة.', 'Administration data could not be loaded.', 'Impossible de charger les données administratives.')}
              </p>
              {adminDataErrors.map((error) => (
                <p key={error} className="text-sm text-red-700">{error}</p>
              ))}
              {adminDataStatus === 'error' && (
                <button
                  type="button"
                  disabled={refreshing || isLoadingData}
                  onClick={async () => {
                    setRefreshing(true);
                    try {
                      await refreshData();
                    } finally {
                      setRefreshing(false);
                    }
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B3B2C] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                  <span>{txt('إعادة المحاولة', 'Retry', 'Réessayer')}</span>
                </button>
              )}
            </section>
          ) : (
            <>
              {adminDataStatus === 'loading' && (
                <p role="status" aria-live="polite" className="text-xs text-[#52635B]">
                  {txt('جارٍ تحديث بيانات الإدارة...', 'Refreshing administration data...', 'Mise à jour des données administratives...')}
                </p>
              )}
              <div
                aria-busy={adminDataStatus === 'loading'}
                className={adminDataStatus === 'loading' ? 'pointer-events-none opacity-60' : ''}
              >
          {/* Active Section Body */}
          {activeSection === 'overview' && <AdminOverviewTab onSelectSection={setSection} />}
          {activeSection === 'customers' && <AdminUsersTab />}
          {activeSection === 'merchants' && <AdminMerchantsTab />}
          {activeSection === 'couriers' && <AdminCouriersTab />}
          {activeSection === 'listings' && <AdminListingsTab />}
          {activeSection === 'catalog' && <AdminProductCatalogTab />}
          {activeSection === 'orders' && <AdminOrdersTab />}
          {activeSection === 'find' && <AdminFindTab />}
          {activeSection === 'categories' && <AdminCategoriesTab />}
          {activeSection === 'roles-audit' && <AdminRolesAuditTab />}

          {/* Reviews & Reports Moderation */}
          {activeSection === 'reviews' && (
            <div className="space-y-6">
              <section className="space-y-4">
                <div className="flex items-center gap-2">
                  <Flag className="w-5 h-5 text-red-700" />
                  <h2 className="text-base sm:text-lg font-bold text-[#111C17]">
                    {t.reportedReviewsSection} ({visibleReports.length})
                  </h2>
                </div>

                {visibleReports.length === 0 ? (
                  <div className="bg-white border border-[#E2E7E4] rounded-xl p-6 text-sm text-[#52635B]">
                    {txt(
                      'لا توجد بلاغات عن التقييمات حالياً.',
                      'No review reports submitted yet.',
                      'Aucun signalement d’avis pour le moment.'
                    )}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {visibleReports.map((rep) => {
                      const targetReview = reviews.find((r) => r.id === rep.reviewId);
                      const targetStore = targetReview
                        ? stores.find((s) => s.id === targetReview.storeId)
                        : undefined;
                      const noteVal = modNoteMap[rep.id] ?? rep.adminNote ?? '';

                      return (
                        <article
                          key={rep.id}
                          className={`bg-white border rounded-2xl p-5 space-y-4 ${
                            rep.status === 'pending'
                              ? 'border-red-200'
                              : 'border-[#E2E7E4] opacity-85'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="px-2.5 py-1 rounded-md bg-red-50 text-red-800 text-xs font-bold">
                                {getReportReasonLabel(rep.reason)}
                              </span>
                              <span className="text-xs text-[#52635B]">
                                {txt('المُبلّغ:', 'Reporter:', 'Signalé par :')}{' '}
                                <strong className="text-[#111C17]">{rep.reporterName}</strong>
                              </span>
                            </div>
                            <span className="text-xs font-semibold text-[#8E6B16]">
                              {rep.status}
                            </span>
                          </div>

                          {rep.details && (
                            <p className="text-xs sm:text-sm text-[#111C17] bg-[#FAFBF9] border border-[#E2E7E4] rounded-lg p-3">
                              {rep.details}
                            </p>
                          )}

                          {targetReview ? (
                            <div className="p-4 rounded-xl bg-[#FAFBF9] border border-[#E2E7E4] space-y-2">
                              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span className="font-bold text-[#111C17]">
                                  {targetReview.authorName} ·{' '}
                                  {targetStore
                                    ? language === 'ar'
                                      ? targetStore.nameAr
                                      : targetStore.nameEn
                                    : ''}
                                </span>
                                <span className="inline-flex items-center gap-1 font-bold text-[#111C17]">
                                  <Star className="w-3.5 h-3.5 fill-[#C59B38] text-[#C59B38]" />
                                  {targetReview.rating}.0 ({targetReview.status})
                                </span>
                              </div>
                              <p className="text-sm text-[#52635B]">{targetReview.comment}</p>
                              {targetReview.attachmentUrls.length > 0 && (
                                <div className="flex flex-wrap gap-2 pt-1">
                                  {targetReview.attachmentUrls
                                    .map((url) => sanitizeImageUrl(url))
                                    .filter((url): url is string => Boolean(url))
                                    .map((safeUrl, idx) => (
                                      <img
                                        key={`${rep.id}-att-${idx}`}
                                        src={safeUrl}
                                        alt=""
                                        loading="lazy"
                                        decoding="async"
                                        referrerPolicy="no-referrer"
                                        className="w-16 h-16 rounded-lg object-cover border border-[#E2E7E4]"
                                      />
                                    ))}
                                </div>
                              )}
                            </div>
                          ) : (
                            <p className="text-xs text-[#52635B]">
                              {txt(
                                'التقييم المرتبط غير موجود أو تم حذفه.',
                                'Target review removed.',
                                'Avis supprimé.'
                              )}
                            </p>
                          )}

                          <div className="flex flex-col sm:flex-row gap-2.5">
                            <input
                              type="text"
                              value={noteVal}
                              onChange={(e) =>
                                setModNoteMap((prev) => ({ ...prev, [rep.id]: e.target.value }))
                              }
                              placeholder={t.moderationNotePlaceholder}
                              className="flex-1 h-10 px-3 rounded-lg border border-[#E2E7E4] text-xs sm:text-sm"
                            />

                            {targetReview && targetReview.status === 'published' && (
                              <button
                                type="button"
                                disabled={busyId === rep.id}
                                onClick={async () => {
                                  setBusyId(rep.id);
                                  await moderateReview({
                                    reviewId: targetReview.id,
                                    status: 'hidden',
                                    moderationNote: noteVal,
                                    reportId: rep.id,
                                  });
                                  setBusyId(null);
                                }}
                                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#8E6B16] text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                              >
                                <EyeOff className="w-3.5 h-3.5" />
                                <span>{t.hideReviewBtn}</span>
                              </button>
                            )}

                            {rep.status === 'pending' && (
                              <button
                                type="button"
                                disabled={busyId === rep.id}
                                onClick={async () => {
                                  setBusyId(rep.id);
                                  await dismissReviewReport(rep.id, noteVal);
                                  setBusyId(null);
                                }}
                                className="px-3.5 py-2 rounded-lg border border-[#E2E7E4] text-xs font-semibold text-[#111C17] cursor-pointer disabled:opacity-60"
                              >
                                {t.dismissReportBtn}
                              </button>
                            )}

                            {targetReview && !isContentModerator && (
                              <button
                                type="button"
                                disabled={busyId === rep.id}
                                onClick={async () => {
                                  setBusyId(rep.id);
                                  await deleteReview(targetReview.id);
                                  setBusyId(null);
                                }}
                                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer disabled:opacity-60"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{t.deleteReviewBtn}</span>
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              {!isContentModerator && (
                <section className="space-y-4">
                  <h2 className="text-base sm:text-lg font-bold text-[#111C17]">
                    {t.allReviewsSection} ({reviews.length})
                  </h2>

                {reviews.length === 0 ? (
                  <div className="bg-white border border-[#E2E7E4] rounded-xl p-6 text-sm text-[#52635B]">
                    {t.noReviewsYet}
                  </div>
                ) : (
                  <div className="bg-white border border-[#E2E7E4] rounded-xl divide-y divide-[#E2E7E4]">
                    {reviews.map((rev) => {
                      const st = stores.find((s) => s.id === rev.storeId);
                      const lst = rev.listingId
                        ? listings.find((l) => l.id === rev.listingId)
                        : undefined;
                      const targetLabel = lst
                        ? language === 'ar'
                          ? lst.titleAr
                          : lst.titleEn
                        : st
                          ? language === 'ar'
                            ? st.nameAr
                            : st.nameEn
                          : rev.storeId;

                      return (
                        <div
                          key={rev.id}
                          className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                        >
                          <div className="space-y-1.5 flex-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-bold text-sm text-[#111C17]">
                                {rev.authorName}
                              </span>
                              <span className="inline-flex items-center gap-1 font-bold text-[#111C17]">
                                <Star className="w-3.5 h-3.5 fill-[#C59B38] text-[#C59B38]" />
                                {rev.rating}.0
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md font-semibold ${
                                  rev.status === 'published'
                                    ? 'bg-[#EBF3EF] text-[#0B3B2C]'
                                    : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {rev.status}
                              </span>
                              {rev.isVerifiedPurchase && (
                                <span className="text-[#0B3B2C] font-semibold">
                                  · {t.verifiedBuyerBadge}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-[#52635B]">{targetLabel}</div>
                            <p className="text-sm text-[#111C17]">{rev.comment}</p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            {rev.status === 'published' ? (
                              <button
                                type="button"
                                disabled={busyId === rev.id}
                                onClick={async () => {
                                  setBusyId(rev.id);
                                  await moderateReview({ reviewId: rev.id, status: 'hidden' });
                                  setBusyId(null);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E7E4] text-xs font-semibold text-[#8E6B16] cursor-pointer"
                              >
                                <EyeOff className="w-3.5 h-3.5" />
                                <span>{t.hideReviewBtn}</span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={busyId === rev.id}
                                onClick={async () => {
                                  setBusyId(rev.id);
                                  await moderateReview({ reviewId: rev.id, status: 'published' });
                                  setBusyId(null);
                                }}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B3B2C] text-white text-xs font-semibold cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5" />
                                <span>{t.restoreReviewBtn}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busyId === rev.id}
                              onClick={async () => {
                                setBusyId(rev.id);
                                await deleteReview(rev.id);
                                setBusyId(null);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>{t.deleteReviewBtn}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                </section>
              )}
            </div>
          )}

          {/* Complaints & Support */}
          {activeSection === 'complaints' && (
            <div className="space-y-4">
              <div className="bg-white border border-[#E2E7E4] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-8 relative">
                  <Search className="w-4 h-4 text-[#52635B] absolute top-3 start-3" />
                  <input
                    type="text"
                    value={complaintQuery}
                    onChange={(e) => setComplaintQuery(e.target.value)}
                    placeholder={txt(
                      'ابحث برمز التتبع أو المبلغ أو الموضوع...',
                      'Search tracking code, reporter, or subject...',
                      'Rechercher une réclamation...'
                    )}
                    className="w-full h-10 ps-9 pe-3 rounded-lg border border-[#E2E7E4] text-sm bg-[#FAFBF9]"
                  />
                </div>
                <select
                  value={complaintStatusFilter}
                  onChange={(e) => setComplaintStatusFilter(e.target.value as 'all' | ComplaintStatus)}
                  className="sm:col-span-4 h-10 px-3 rounded-lg border border-[#E2E7E4] text-xs sm:text-sm font-semibold bg-[#FAFBF9]"
                >
                  <option value="all">{txt('كل الحالات', 'All Statuses', 'Tous statuts')}</option>
                  <option value="submitted">{getComplaintStatusLabel('submitted', language)}</option>
                  <option value="under_review">{getComplaintStatusLabel('under_review', language)}</option>
                  <option value="resolved">{getComplaintStatusLabel('resolved', language)}</option>
                </select>
              </div>

              {filteredComplaints.length === 0 ? (
                <div className="bg-white border border-[#E2E7E4] rounded-xl p-8 text-center text-sm text-[#52635B]">
                  {txt('لا توجد شكاوى مطابقة.', 'No matching complaints.', 'Aucune réclamation trouvée.')}
                </div>
              ) : (
                filteredComplaints.map((c) => (
                  <article
                    key={c.trackingCode}
                    className="bg-white border border-[#E2E7E4] rounded-xl p-5 space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-tabular text-sm font-bold text-[#0B3B2C]">
                        {c.trackingCode} · {c.reporterName}
                      </span>
                      <span className="text-xs font-semibold text-[#8E6B16]">
                        {getComplaintStatusLabel(c.status, language)}
                      </span>
                    </div>
                    <h3 className="text-base font-bold text-[#111C17]">{c.subject}</h3>
                    <p className="text-sm text-[#52635B]">{c.details}</p>

                    <div className="flex flex-col sm:flex-row gap-2.5 pt-2">
                      <input
                        type="text"
                        value={noteMap[c.trackingCode] ?? c.adminNote ?? ''}
                        onChange={(e) =>
                          setNoteMap((prev) => ({ ...prev, [c.trackingCode]: e.target.value }))
                        }
                        placeholder={t.adminNotePlaceholder}
                        className="flex-1 h-10 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          void updateComplaintStatus(
                            c.trackingCode,
                            'under_review',
                            noteMap[c.trackingCode] ?? c.adminNote
                          )
                        }
                        className="px-3.5 py-2 rounded-lg border border-[#E2E7E4] text-xs font-semibold text-[#111C17] cursor-pointer"
                      >
                        {t.markUnderReview}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void updateComplaintStatus(
                            c.trackingCode,
                            'resolved',
                            noteMap[c.trackingCode] ?? c.adminNote
                          )
                        }
                        className="px-4 py-2 rounded-lg bg-[#0B3B2C] text-white text-xs font-semibold cursor-pointer"
                      >
                        {t.markResolved}
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
          )}
              </div>
            </>
          )}
        </div>
      </div>
    </main>
  );
};
