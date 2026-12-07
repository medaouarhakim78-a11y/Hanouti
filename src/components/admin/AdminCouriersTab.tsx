import React, { useMemo, useState } from 'react';
import { Bike, CheckCircle2, MapPin, Phone, Search, XCircle } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import {
  getLocalizedText,
  getVehicleTypeLabel,
} from '../../i18n/translations';
import type { CourierApprovalStatus, UserProfile } from '../../types/marketplace';
import { filterAdminCouriers } from '../../utils/admin';

type CourierStatusFilter = 'all' | CourierApprovalStatus;

export const AdminCouriersTab: React.FC = () => {
  const { language, adminProfiles, adminReviewCourier } = useMarketplace();
  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<CourierStatusFilter>('pending');
  const [decisionTarget, setDecisionTarget] = useState<UserProfile | null>(null);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const couriers = useMemo(
    () => filterAdminCouriers(adminProfiles, query, statusFilter),
    [adminProfiles, query, statusFilter]
  );

  const statusLabel = (status: CourierApprovalStatus) => {
    if (status === 'approved') return txt('معتمد', 'Approved', 'Approuvé');
    if (status === 'rejected') return txt('مرفوض', 'Rejected', 'Refusé');
    return txt('بانتظار المراجعة', 'Pending review', 'En attente');
  };

  const statusClass = (status: CourierApprovalStatus) =>
    status === 'approved'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : status === 'rejected'
        ? 'bg-red-50 text-red-700 border-red-200'
        : 'bg-amber-50 text-amber-800 border-amber-200';

  const submitDecision = async (
    courier: UserProfile,
    decision: CourierApprovalStatus,
    decisionReason = ''
  ) => {
    setBusyId(courier.id);
    setError(null);
    const result = await adminReviewCourier(courier.id, decision, decisionReason);
    setBusyId(null);
    if (!result.ok) {
      setError(result.error ?? txt('تعذر حفظ القرار.', 'Could not save the decision.', 'Impossible d’enregistrer la décision.'));
      return;
    }
    setDecisionTarget(null);
    setReason('');
  };

  const submitRejection = (event: React.FormEvent) => {
    event.preventDefault();
    if (!decisionTarget) return;
    void submitDecision(decisionTarget, 'rejected', reason.trim());
  };

  return (
    <section className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
        <label className="relative">
          <Search className="absolute start-3 top-3 h-4 w-4 text-[#52635B]" aria-hidden="true" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={txt(
              'ابحث بالاسم أو البريد أو الهاتف أو البلدية...',
              'Search name, email, phone, or commune...',
              'Rechercher par nom, e-mail, téléphone ou commune...'
            )}
            className="h-10 w-full rounded-lg border border-[#E2E7E4] bg-white ps-9 pe-3 text-sm"
          />
        </label>
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as CourierStatusFilter)}
          className="h-10 rounded-lg border border-[#E2E7E4] bg-white px-3 text-sm"
          aria-label={txt('تصفية حسب الحالة', 'Filter by status', 'Filtrer par statut')}
        >
          <option value="pending">{txt('بانتظار المراجعة', 'Pending review', 'En attente')}</option>
          <option value="approved">{txt('معتمد', 'Approved', 'Approuvé')}</option>
          <option value="rejected">{txt('مرفوض', 'Rejected', 'Refusé')}</option>
          <option value="all">{txt('كل الطلبات', 'All applications', 'Toutes les demandes')}</option>
        </select>
      </div>

      {error && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}

      {couriers.length === 0 ? (
        <div className="rounded-xl border border-[#E2E7E4] bg-white p-8 text-center text-sm text-[#52635B]">
          {txt('لا توجد طلبات مطابقة.', 'No matching courier applications.', 'Aucune demande correspondante.')}
        </div>
      ) : (
        <div className="grid gap-3">
          {couriers.map((courier) => {
            const status: CourierApprovalStatus =
              courier.registrationStatus === 'approved' ||
              courier.registrationStatus === 'rejected' ||
              courier.registrationStatus === 'pending'
                ? courier.registrationStatus
                : 'pending';
            return (
              <article
                key={courier.id}
                className="rounded-xl border border-[#E2E7E4] bg-white p-4 sm:p-5"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-bold text-[#111C17]">{courier.fullName}</h3>
                      <span className={`rounded-md border px-2 py-0.5 text-[11px] font-bold ${statusClass(status)}`}>
                        {statusLabel(status)}
                      </span>
                    </div>
                    <p className="break-all text-sm text-[#52635B]">{courier.email}</p>
                    <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-[#52635B]">
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                        {courier.phone || txt('غير متوفر', 'Not provided', 'Non renseigné')}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                        {courier.commune} · {courier.wilaya}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Bike className="h-3.5 w-3.5" aria-hidden="true" />
                        {courier.vehicleType
                          ? getVehicleTypeLabel(courier.vehicleType, language)
                          : txt('غير محدد', 'Not specified', 'Non précisé')}
                      </span>
                    </div>
                    {status === 'rejected' && courier.registrationDecisionReason && (
                      <p className="text-xs text-red-700">
                        {txt('سبب الرفض:', 'Rejection reason:', 'Motif du refus:')}{' '}
                        {courier.registrationDecisionReason}
                      </p>
                    )}
                  </div>
                  {status !== 'approved' && (
                    <div className="flex shrink-0 gap-2">
                      <button
                        type="button"
                        disabled={busyId === courier.id}
                        onClick={() => void submitDecision(courier, 'approved')}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B3B2C] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        {txt('اعتماد', 'Approve', 'Approuver')}
                      </button>
                      <button
                        type="button"
                        disabled={busyId === courier.id}
                        onClick={() => {
                          setError(null);
                          setDecisionTarget(courier);
                          setReason('');
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-700 disabled:opacity-50"
                      >
                        <XCircle className="h-4 w-4" aria-hidden="true" />
                        {txt('رفض', 'Reject', 'Refuser')}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {decisionTarget && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/40 p-4">
          <form
            onSubmit={submitRejection}
            className="w-full max-w-md space-y-4 rounded-xl bg-white p-5 shadow-xl"
          >
            <h3 className="font-bold text-[#111C17]">
              {txt('رفض طلب عامل التوصيل', 'Reject courier application', 'Refuser la demande du livreur')}
            </h3>
            <p className="text-sm text-[#52635B]">{decisionTarget.fullName}</p>
            <label className="block space-y-1.5 text-sm font-medium text-[#111C17]">
              <span>{txt('سبب الرفض (مطلوب)', 'Rejection reason (required)', 'Motif du refus (obligatoire)')}</span>
              <textarea
                autoFocus
                required
                minLength={3}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className="min-h-24 w-full rounded-lg border border-[#E2E7E4] p-3"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDecisionTarget(null)}
                className="rounded-lg border border-[#E2E7E4] px-4 py-2 text-sm"
              >
                {txt('إلغاء', 'Cancel', 'Annuler')}
              </button>
              <button
                type="submit"
                disabled={busyId === decisionTarget.id || reason.trim().length < 3}
                className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
              >
                {txt('تأكيد الرفض', 'Confirm rejection', 'Confirmer le refus')}
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
};
