import React, { useMemo, useState } from 'react';
import { Ban, CheckCircle2, Eye, Lock, Search, UserCheck, X } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { formatDzd, getLocalizedText, getOrderStatusLabel, getRoleLabel } from '../../i18n/translations';
import {
  canManageTargetAccountStatus,
  filterAdminUsers,
  isAdminRole,
  isSuperAdminRole,
} from '../../utils/admin';
import type { AccountStatus, UserProfile, UserRole } from '../../types/marketplace';

export const AdminUsersTab: React.FC = () => {
  const { language, currentUser, adminProfiles, orders, adminSetUserStatus } = useMarketplace();
  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);

  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('customer');
  const [statusFilter, setStatusFilter] = useState<'all' | AccountStatus>('all');
  const [selectedUser, setSelectedUser] = useState<UserProfile | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<UserProfile | null>(null);
  const [reasonInput, setReasonInput] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const filtered = useMemo(
    () => filterAdminUsers(adminProfiles, query, roleFilter, statusFilter),
    [adminProfiles, query, roleFilter, statusFilter]
  );

  const getUserOrderStats = (userId: string) => {
    const userOrders = orders.filter((o) => o.customerId === userId);
    const totalSpent = userOrders
      .filter((o) => o.status !== 'cancelled')
      .reduce((s, o) => s + o.totalDzd, 0);
    return { count: userOrders.length, totalSpent, userOrders };
  };

  const handleConfirmSuspend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suspendTarget) return;
    if (reasonInput.trim().length < 3) {
      setFormError(
        txt(
          'يرجى إدخال سبب واضح للتعطيل (3 أحرف على الأقل).',
          'Please enter a suspension reason (min 3 chars).',
          'Motif requis (min 3 caractères).'
        )
      );
      return;
    }
    setBusyId(suspendTarget.id);
    setFormError(null);
    const res = await adminSetUserStatus(suspendTarget.id, 'suspended', reasonInput.trim());
    setBusyId(null);
    if (res.ok) {
      setSuspendTarget(null);
      setReasonInput('');
    } else if (res.error) {
      setFormError(res.error);
    }
  };

  return (
    <div className="space-y-5">
      {/* Search & Filters */}
      <div className="bg-white border border-[#E2E7E4] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-6 relative">
          <Search className="w-4 h-4 text-[#52635B] absolute top-3 start-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={txt(
              'ابحث بالاسم، البريد، الهاتف، أو البلدية...',
              'Search by name, email, phone, or commune...',
              'Rechercher par nom, e-mail, téléphone...'
            )}
            className="w-full h-10 ps-9 pe-3 rounded-lg border border-[#E2E7E4] text-sm bg-[#FAFBF9]"
          />
        </div>

        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
          className="sm:col-span-3 h-10 px-3 rounded-lg border border-[#E2E7E4] text-xs sm:text-sm font-semibold bg-[#FAFBF9]"
        >
          <option value="customer">{txt('العملاء فقط', 'Customers Only', 'Clients uniquement')}</option>
          <option value="all">{txt('جميع الأدوار', 'All Roles', 'Tous les rôles')}</option>
          <option value="merchant">{txt('التجار', 'Merchants', 'Commerçants')}</option>
          <option value="courier">{txt('عمال التوصيل', 'Couriers', 'Livreurs')}</option>
          <option value="moderator">{txt('مشرفو المحتوى', 'Content Moderators', 'Modérateurs de contenu')}</option>
          <option value="admin">{txt('المشرفون (Admin)', 'Admins', 'Admins')}</option>
          <option value="super_admin">{txt('المدير العام (Super Admin)', 'Super Admins', 'Super Admins')}</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | AccountStatus)}
          className="sm:col-span-3 h-10 px-3 rounded-lg border border-[#E2E7E4] text-xs sm:text-sm font-semibold bg-[#FAFBF9]"
        >
          <option value="all">{txt('كل الحالات', 'All Statuses', 'Tous statuts')}</option>
          <option value="active">{txt('نشط', 'Active', 'Actif')}</option>
          <option value="suspended">{txt('معطل', 'Suspended', 'Suspendu')}</option>
        </select>
      </div>

      {/* Results List */}
      {filtered.length === 0 ? (
        <div className="bg-white border border-[#E2E7E4] rounded-xl p-8 text-center text-sm text-[#52635B]">
          {txt(
            'لا توجد حسابات مطابقة لمعايير البحث الحالية.',
            'No accounts match your current search filters.',
            'Aucun compte ne correspond aux filtres.'
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#E2E7E4] rounded-xl divide-y divide-[#E2E7E4]">
          {filtered.map((user) => {
            const accStatus: AccountStatus = user.accountStatus ?? 'active';
            const { count, totalSpent } = getUserOrderStats(user.id);
            const nextStatus: AccountStatus = accStatus === 'active' ? 'suspended' : 'active';
            const permCheck = canManageTargetAccountStatus(currentUser, user, nextStatus);

            return (
              <div
                key={user.id}
                className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm sm:text-base font-bold text-[#111C17]">
                      {user.fullName}
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-[#EBF3EF] text-[#0B3B2C] text-[11px] font-bold">
                      {getRoleLabel(user.role, language)}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md text-[11px] font-bold ${
                        accStatus === 'active'
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-red-50 text-red-700 border border-red-200'
                      }`}
                    >
                      {accStatus === 'active'
                        ? txt('نشط', 'Active', 'Actif')
                        : txt('معطل', 'Suspended', 'Suspendu')}
                    </span>
                  </div>

                  <div className="text-xs text-[#52635B] flex flex-wrap gap-x-3 gap-y-1">
                    <span>{user.email}</span>
                    {user.phone && <span className="font-mono-tabular">{user.phone}</span>}
                    <span>
                      {user.commune}، {user.wilaya}
                    </span>
                    <span className="tabular-nums font-medium text-[#111C17]">
                      {count} {txt('طلب', 'orders', 'cmd')} · {formatDzd(totalSpent, language)}
                    </span>
                  </div>

                  {accStatus === 'suspended' && user.suspensionReason && (
                    <div className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-md px-2.5 py-1 inline-block mt-1">
                      {txt('السبب:', 'Reason:', 'Motif :')} {user.suspensionReason}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedUser(user)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] text-xs font-semibold text-[#111C17] cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{txt('تفاصيل', 'Details', 'Détails')}</span>
                  </button>

                  {!permCheck.allowed && isAdminRole(user.role) && !isSuperAdminRole(currentUser?.role) ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-[#FAFBF9] border border-[#E2E7E4] text-[11px] font-semibold text-[#52635B]">
                      <Lock className="w-3.5 h-3.5" />
                      <span>{txt('يتطلب Super Admin', 'Super Admin Only', 'Super Admin requis')}</span>
                    </span>
                  ) : accStatus === 'active' ? (
                    <button
                      type="button"
                      disabled={!permCheck.allowed || busyId === user.id}
                      onClick={() => {
                        setSuspendTarget(user);
                        setReasonInput('');
                        setFormError(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>{txt('تعطيل الحساب', 'Suspend', 'Suspendre')}</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={!permCheck.allowed || busyId === user.id}
                      onClick={async () => {
                        setBusyId(user.id);
                        await adminSetUserStatus(
                          user.id,
                          'active',
                          'إعادة تفعيل الحساب بعد مراجعة الإدارة'
                        );
                        setBusyId(null);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      <span>{txt('إعادة تفعيل', 'Reactivate', 'Réactiver')}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Suspend Reason Modal */}
      {suspendTarget && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E7E4] rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#111C17]">
                {txt('تأكيد تعطيل الحساب', 'Confirm Account Suspension', 'Confirmer la suspension')}
              </h3>
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                className="p-1 text-[#52635B] hover:text-[#111C17] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-[#52635B]">
              {suspendTarget.fullName} ({suspendTarget.email})
            </p>

            <form onSubmit={(e) => void handleConfirmSuspend(e)} className="space-y-3">
              <label className="block space-y-1">
                <span className="text-xs font-semibold text-[#111C17]">
                  {txt('سبب التعطيل (يُحفظ في سجل التدقيق)', 'Suspension Reason (audited)', 'Motif de suspension')}
                </span>
                <textarea
                  rows={3}
                  required
                  value={reasonInput}
                  onChange={(e) => setReasonInput(e.target.value)}
                  placeholder={txt(
                    'مثال: تكرار الطلبات الوهمية أو مخالفة شروط الاستخدام...',
                    'e.g. Repeated abusive orders or policy violation...',
                    'Ex: commandes abusives répétées...'
                  )}
                  className="w-full p-3 rounded-lg border border-[#E2E7E4] text-sm"
                />
              </label>

              {formError && <p className="text-xs font-semibold text-red-700">{formError}</p>}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSuspendTarget(null)}
                  className="px-4 py-2 rounded-lg border border-[#E2E7E4] text-xs font-semibold text-[#52635B] cursor-pointer"
                >
                  {txt('إلغاء', 'Cancel', 'Annuler')}
                </button>
                <button
                  type="submit"
                  disabled={busyId === suspendTarget.id}
                  className="px-4 py-2 rounded-lg bg-red-700 hover:bg-red-800 text-white text-xs font-semibold cursor-pointer disabled:opacity-60"
                >
                  {txt('تأكيد التعطيل', 'Suspend Account', 'Confirmer')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* User Detail Modal */}
      {selectedUser && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E7E4] rounded-2xl max-w-lg w-full max-h-[85vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E7E4] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#111C17]">{selectedUser.fullName}</h3>
                <p className="text-xs text-[#52635B]">{selectedUser.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedUser(null)}
                className="p-1 text-[#52635B] hover:text-[#111C17] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs bg-[#FAFBF9] border border-[#E2E7E4] rounded-xl p-4">
              <div>
                <span className="text-[#52635B] block">{txt('الدور', 'Role', 'Rôle')}</span>
                <strong className="text-[#111C17]">{getRoleLabel(selectedUser.role, language)}</strong>
              </div>
              <div>
                <span className="text-[#52635B] block">{txt('الحالة', 'Status', 'Statut')}</span>
                <strong className="inline-flex items-center gap-1 text-[#111C17]">
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0B3B2C]" />
                  {(selectedUser.accountStatus ?? 'active') === 'active'
                    ? txt('نشط', 'Active', 'Actif')
                    : txt('معطل', 'Suspended', 'Suspendu')}
                </strong>
              </div>
              <div>
                <span className="text-[#52635B] block">{txt('الهاتف', 'Phone', 'Téléphone')}</span>
                <strong className="font-mono-tabular text-[#111C17]">
                  {selectedUser.phone || '—'}
                </strong>
              </div>
              <div>
                <span className="text-[#52635B] block">{txt('البلدية', 'Location', 'Commune')}</span>
                <strong className="text-[#111C17]">
                  {selectedUser.commune}، {selectedUser.wilaya}
                </strong>
              </div>
            </div>

            {(() => {
              const { userOrders, totalSpent } = getUserOrderStats(selectedUser.id);
              return (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-bold text-[#111C17]">
                    <span>
                      {txt('سجل الطلبات', 'Order History', 'Commandes')} ({userOrders.length})
                    </span>
                    <span className="text-[#0B3B2C] tabular-nums">
                      {formatDzd(totalSpent, language)}
                    </span>
                  </div>
                  {userOrders.length === 0 ? (
                    <p className="text-xs text-[#52635B] py-2">
                      {txt('لا توجد طلبات مسجلة لهذا الحساب.', 'No orders placed by this user.', 'Aucune commande.')}
                    </p>
                  ) : (
                    <div className="divide-y divide-[#E2E7E4] border border-[#E2E7E4] rounded-xl">
                      {userOrders.slice(0, 8).map((o) => (
                        <div key={o.id} className="p-3 flex items-center justify-between text-xs">
                          <div>
                            <div className="font-mono-tabular font-bold text-[#0B3B2C]">{o.id}</div>
                            <div className="text-[#52635B]">{getOrderStatusLabel(o.status, language)}</div>
                          </div>
                          <span className="font-bold tabular-nums text-[#111C17]">
                            {formatDzd(o.totalDzd, language)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
