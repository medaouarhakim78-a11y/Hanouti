import React from 'react';
import { Ban, Lock, LogIn, ShieldAlert } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { getLocalizedText } from '../../i18n/translations';
import { isActiveAccount } from '../../utils/admin';

export const AdminAccessDenied: React.FC = () => {
  const { language, t, currentUser, navigateTo, logout } = useMarketplace();
  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);

  const isSuspended = Boolean(currentUser && !isActiveAccount(currentUser));

  return (
    <main className="max-w-2xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
      <div className="bg-white border border-[#E2E7E4] rounded-2xl p-6 sm:p-10 text-center space-y-5">
        <div className="mx-auto w-14 h-14 rounded-2xl bg-red-50 border border-red-200 flex items-center justify-center text-red-700">
          {isSuspended ? (
            <Ban className="w-7 h-7" />
          ) : currentUser ? (
            <ShieldAlert className="w-7 h-7" />
          ) : (
            <Lock className="w-7 h-7" />
          )}
        </div>

        <div className="space-y-2">
          <div className="text-xs font-bold tracking-wide uppercase text-red-700">
            {txt('403 · وصول محظور', '403 · Access Restricted', '403 · Accès restreint')}
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-[#111C17]">
            {isSuspended
              ? txt(
                  'تم تعليق هذا الحساب مؤقتاً',
                  'This Account Has Been Suspended',
                  'Ce compte a été suspendu'
                )
              : currentUser
                ? txt(
                    'هذه اللوحة مخصصة لإدارة المنصة فقط',
                    'Platform Administration Access Only',
                    'Accès réservé à l’administration'
                  )
                : txt(
                    'تسجيل الدخول بحساب إداري مطلوب',
                    'Administrator Sign-In Required',
                    'Connexion administrateur requise'
                  )}
          </h1>
          <p className="text-sm text-[#52635B] max-w-md mx-auto leading-relaxed">
            {isSuspended
              ? currentUser?.suspensionReason
                ? `${txt('سبب التعليق:', 'Reason:', 'Motif :')} ${currentUser.suspensionReason}`
                : txt(
                    'حسابك غير مفعل حالياً، ولا يمكنك الدخول إلى لوحة الإدارة أو تنفيذ عمليات على المنصة.',
                    'Your account is currently suspended and cannot access administration portals.',
                    'Votre compte est actuellement suspendu.'
                  )
              : currentUser
                ? txt(
                    'صلاحيات حسابك الحالية لا تسمح بالوصول إلى لوحة الإدارة المركزية لحانوتي، حتى عند فتح الرابط مباشرة.',
                    'Your current role does not permit access to HANOUTI Central Administration, even via direct link.',
                    'Votre rôle actuel ne permet pas d’accéder au panneau d’administration.'
                  )
                : txt(
                    'يرجى تسجيل الدخول بحساب يملك صلاحية Super Admin أو Admin مفعّلة في قاعدة البيانات.',
                    'Please sign in with an active Super Admin or Admin account verified in the database.',
                    'Veuillez vous connecter avec un compte Super Admin ou Admin actif.'
                  )}
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          {!currentUser && (
            <button
              type="button"
              onClick={() => navigateTo('account')}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] text-white text-sm font-semibold cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>{t.accountHub}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="px-5 py-2.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] bg-[#FAFBF9] text-sm font-semibold text-[#111C17] cursor-pointer"
          >
            {t.backToHome}
          </button>
          {currentUser && (
            <button
              type="button"
              onClick={() => void logout()}
              className="px-4 py-2.5 rounded-lg border border-red-200 hover:bg-red-50 text-sm font-semibold text-red-700 cursor-pointer"
            >
              {t.logout}
            </button>
          )}
        </div>
      </div>
    </main>
  );
};
