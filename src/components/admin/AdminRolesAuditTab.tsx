import React, { useMemo, useState } from 'react';
import { History, KeyRound, Lock, Search, Shield, X } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { getLocalizedText, getRoleLabel } from '../../i18n/translations';
import {
  canChangeTargetRole,
  filterAuditLogs,
  isActiveAccount,
  isAdminRole,
  isContentModeratorRole,
  isSuperAdminRole,
} from '../../utils/admin';
import type { AdminAuditLog, UserRole } from '../../types/marketplace';

const ROLE_OPTIONS: UserRole[] = [
  'customer',
  'merchant',
  'courier',
  'moderator',
  'admin',
  'super_admin',
];

export const AdminRolesAuditTab: React.FC = () => {
  const {
    language,
    currentUser,
    adminProfiles,
    adminAuditLogs,
    adminSetUserRole,
  } = useMarketplace();
  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);

  const isSuper = isSuperAdminRole(currentUser?.role);
  const activeSuperCount = adminProfiles.filter(
    (u) => isSuperAdminRole(u.role) && isActiveAccount(u)
  ).length;

  const [userQuery, setUserQuery] = useState('');
  const [roleDrafts, setRoleDrafts] = useState<Record<string, UserRole>>({});
  const [reasonDrafts, setReasonDrafts] = useState<Record<string, string>>({});
  const [busyUserId, setBusyUserId] = useState<string | null>(null);

  const [auditQuery, setAuditQuery] = useState('');
  const [entityFilter, setEntityFilter] = useState('all');
  const [selectedLog, setSelectedLog] = useState<AdminAuditLog | null>(null);

  const matchingAccounts = useMemo(() => {
    const q = userQuery.trim().toLowerCase();
    const list = q
      ? adminProfiles.filter((u) =>
          [u.fullName, u.email, u.phone, u.role].join(' ').toLowerCase().includes(q)
        )
      : adminProfiles.filter(
          (u) => isAdminRole(u.role) || isContentModeratorRole(u.role)
        );
    return list.slice(0, 25);
  }, [adminProfiles, userQuery]);

  const filteredLogs = useMemo(
    () => filterAuditLogs(adminAuditLogs, auditQuery, entityFilter),
    [adminAuditLogs, auditQuery, entityFilter]
  );

  return (
    <div className="space-y-8">
      {/* RBAC & Role Assignment Section */}
      <section className="bg-white border border-[#E2E7E4] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#E2E7E4] pb-3">
          <div className="flex items-center gap-2">
            <Shield className="w-5 h-5 text-[#0B3B2C]" />
            <div>
              <h2 className="text-base font-bold text-[#111C17]">
                {txt('إدارة المشرفين وصلاحيات الوصول (RBAC)', 'Admins & Role Permissions (RBAC)', 'Gestion des rôles (RBAC)')}
              </h2>
              <p className="text-xs text-[#52635B]">
                {txt(
                  'مشرف المحتوى يراجع بلاغات التقييمات فقط. صلاحيات Admin و Super Admin محمية في قاعدة البيانات.',
                  'Content moderators handle review reports only. Admin and Super Admin access is enforced in Supabase.',
                  'Les modérateurs traitent uniquement les signalements d’avis. Les rôles administratifs sont protégés.'
                )}
              </p>
            </div>
          </div>

          <span className="px-2.5 py-1 rounded-md bg-[#EBF3EF] text-[#0B3B2C] text-xs font-bold self-start sm:self-center">
            {isSuper
              ? txt('صلاحية Super Admin مفعلة', 'Super Admin Active', 'Super Admin actif')
              : txt('وضع القراءة فقط (Admin)', 'Read-Only (Admin)', 'Lecture seule (Admin)')}
          </span>
        </div>

        {!isSuper && (
          <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-center gap-2">
            <Lock className="w-4 h-4 shrink-0" />
            <span>
              {txt(
                'فقط المدير العام (Super Admin) يمكنه ترقية المستخدمين إلى أدوار إدارية أو تعديل صلاحيات المشرفين.',
                'Only an active Super Admin can promote users or change administrator roles.',
                'Seul le Super Admin peut modifier les rôles.'
              )}
            </span>
          </div>
        )}

        <div className="relative">
          <Search className="w-4 h-4 text-[#52635B] absolute top-3 start-3" />
          <input
            type="text"
            value={userQuery}
            onChange={(e) => setUserQuery(e.target.value)}
            placeholder={txt(
              'ابحث بالبريد الإلكتروني أو الاسم لتعيين صلاحية إدارية...',
              'Search any account by email or name to manage its role...',
              'Rechercher un compte par e-mail ou nom...'
            )}
            className="w-full h-10 ps-9 pe-3 rounded-lg border border-[#E2E7E4] text-sm bg-[#FAFBF9]"
          />
        </div>

        <div className="divide-y divide-[#E2E7E4] border border-[#E2E7E4] rounded-xl">
          {matchingAccounts.length === 0 ? (
            <div className="p-5 text-xs text-[#52635B] text-center">
              {txt('لا توجد حسابات مطابقة.', 'No matching accounts.', 'Aucun compte trouvé.')}
            </div>
          ) : (
            matchingAccounts.map((acc) => {
              const selectedRole = roleDrafts[acc.id] ?? acc.role;
              const check = canChangeTargetRole(currentUser, acc, selectedRole, activeSuperCount);
              return (
                <div
                  key={acc.id}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-[#111C17]">{acc.fullName}</span>
                      <span className="px-2 py-0.5 rounded bg-[#EBF3EF] text-[#0B3B2C] text-[11px] font-bold">
                        {getRoleLabel(acc.role, language)}
                      </span>
                    </div>
                    <div className="text-xs text-[#52635B]">{acc.email}</div>
                  </div>

                  {isSuper && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={reasonDrafts[acc.id] ?? ''}
                        onChange={(e) =>
                          setReasonDrafts((prev) => ({ ...prev, [acc.id]: e.target.value }))
                        }
                        placeholder={txt('سبب التعديل (اختياري)', 'Reason (optional)', 'Motif')}
                        className="h-9 px-2.5 rounded-lg border border-[#E2E7E4] text-xs w-44"
                      />
                      <select
                        value={selectedRole}
                        onChange={(e) =>
                          setRoleDrafts((prev) => ({
                            ...prev,
                            [acc.id]: e.target.value as UserRole,
                          }))
                        }
                        className="h-9 px-2.5 rounded-lg border border-[#E2E7E4] text-xs font-semibold bg-[#FAFBF9]"
                      >
                        {ROLE_OPTIONS.map((r) => (
                          <option key={r} value={r}>
                            {getRoleLabel(r, language)}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={
                          selectedRole === acc.role || !check.allowed || busyUserId === acc.id
                        }
                        onClick={async () => {
                          setBusyUserId(acc.id);
                          await adminSetUserRole(
                            acc.id,
                            selectedRole,
                            reasonDrafts[acc.id] ?? ''
                          );
                          setBusyUserId(null);
                        }}
                        className="px-3.5 py-2 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] text-white text-xs font-semibold cursor-pointer disabled:opacity-40"
                      >
                        {txt('حفظ الدور', 'Apply Role', 'Appliquer')}
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Out-of-band bootstrap reminder */}
        <div className="p-3.5 rounded-lg bg-[#FAFBF9] border border-[#E2E7E4] text-xs text-[#52635B] flex items-start gap-2">
          <KeyRound className="w-4 h-4 text-[#8E6B16] shrink-0 mt-0.5" />
          <div className="space-y-1">
            <span className="font-semibold text-[#111C17] block">
              {txt(
                'تفعيل أول مدير عام (Out-of-Band Bootstrap)',
                'First Super Admin Bootstrap (Out-of-Band)',
                'Initialisation du premier Super Admin'
              )}
            </span>
            <span className="font-mono-tabular text-[11px] block">
              SELECT public.bootstrap_first_super_admin('owner@example.com');
            </span>
          </div>
        </div>
      </section>

      {/* Immutable Audit Log Section */}
      <section className="bg-white border border-[#E2E7E4] rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-[#0B3B2C]" />
            <h2 className="text-base font-bold text-[#111C17]">
              {txt('سجل التدقيق الإداري غير القابل للتعديل', 'Immutable Admin Audit Log', 'Journal d’audit immuable')}{' '}
              ({filteredLogs.length})
            </h2>
          </div>

          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={auditQuery}
              onChange={(e) => setAuditQuery(e.target.value)}
              placeholder={txt('بحث في السجل...', 'Search logs...', 'Rechercher...')}
              className="h-9 px-3 rounded-lg border border-[#E2E7E4] text-xs bg-[#FAFBF9]"
            />
            <select
              value={entityFilter}
              onChange={(e) => setEntityFilter(e.target.value)}
              className="h-9 px-2.5 rounded-lg border border-[#E2E7E4] text-xs font-semibold bg-[#FAFBF9]"
            >
              <option value="all">{txt('كل الكيانات', 'All Entities', 'Toutes entités')}</option>
              <option value="user">{txt('الحسابات', 'Users', 'Utilisateurs')}</option>
              <option value="store">{txt('المتاجر', 'Stores', 'Boutiques')}</option>
              <option value="product">{txt('المنتجات', 'Products', 'Produits')}</option>
              <option value="service">{txt('الخدمات', 'Services', 'Services')}</option>
              <option value="order">{txt('الطلبات', 'Orders', 'Commandes')}</option>
              <option value="review">{txt('التقييمات', 'Reviews', 'Avis')}</option>
              <option value="category">{txt('التصنيفات', 'Categories', 'Catégories')}</option>
              <option value="complaint">{txt('الشكاوى', 'Complaints', 'Réclamations')}</option>
            </select>
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <div className="p-6 text-center text-xs sm:text-sm text-[#52635B] bg-[#FAFBF9] rounded-xl border border-[#E2E7E4]">
            {txt('لا توجد سجلات مطابقة.', 'No audit entries match your search.', 'Aucune entrée trouvée.')}
          </div>
        ) : (
          <div className="divide-y divide-[#E2E7E4] border border-[#E2E7E4] rounded-xl">
            {filteredLogs.map((log) => (
              <div
                key={log.id}
                className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#111C17]">
                      {language === 'ar' ? log.summaryAr : log.summaryEn}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#FAFBF9] border border-[#E2E7E4] font-mono-tabular text-[11px]">
                      {log.action}
                    </span>
                  </div>
                  <div className="text-[#52635B] flex flex-wrap gap-x-2">
                    <span>
                      {log.actorName} ({log.actorRole})
                    </span>
                    <span>
                      · {log.entityType}:{log.entityId}
                    </span>
                    {log.reason && <span className="text-[#8E6B16]">· {log.reason}</span>}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono-tabular text-[11px] text-[#52635B]">
                    {new Date(log.createdAt).toLocaleString(
                      language === 'ar' ? 'ar-DZ' : language === 'fr' ? 'fr-FR' : 'en-GB'
                    )}
                  </span>
                  {(log.beforeState || log.afterState) && (
                    <button
                      type="button"
                      onClick={() => setSelectedLog(log)}
                      className="px-2.5 py-1 rounded-md border border-[#E2E7E4] hover:border-[#0B3B2C] text-[11px] font-semibold text-[#0B3B2C] cursor-pointer"
                    >
                      {txt('التغييرات', 'Diff', 'Diff')}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Audit Diff Modal */}
      {selectedLog && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E7E4] rounded-2xl max-w-xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E7E4] pb-3">
              <h3 className="text-sm sm:text-base font-bold text-[#111C17]">
                {language === 'ar' ? selectedLog.summaryAr : selectedLog.summaryEn}
              </h3>
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="p-1 text-[#52635B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="space-y-1">
                <div className="font-bold text-[#52635B]">{txt('الحالة السابقة', 'Before', 'Avant')}</div>
                <pre className="p-3 rounded-lg bg-[#FAFBF9] border border-[#E2E7E4] overflow-x-auto text-[11px]">
                  {JSON.stringify(selectedLog.beforeState ?? {}, null, 2)}
                </pre>
              </div>
              <div className="space-y-1">
                <div className="font-bold text-[#0B3B2C]">{txt('الحالة الجديدة', 'After', 'Après')}</div>
                <pre className="p-3 rounded-lg bg-[#FAFBF9] border border-[#E2E7E4] overflow-x-auto text-[11px]">
                  {JSON.stringify(selectedLog.afterState ?? {}, null, 2)}
                </pre>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
