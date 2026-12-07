import React, { useEffect, useState } from 'react';
import {
  Bell,
  Bike,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  ExternalLink,
  LayoutDashboard,
  LogIn,
  LogOut,
  MapPin,
  MessageSquare,
  Package,
  Phone,
  Shield,
  ShieldCheck,
  Star,
  Store as StoreIcon,
  Trash2,
  Truck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  CHLEF_COMMUNES,
  formatDzd,
  getCategoryLabel,
  getCommuneLabel,
  getLocalizedText,
  getOrderStatusLabel,
  getRoleLabel,
  getVehicleTypeLabel,
  getWilayaLabel,
  WILAYAS,
} from '../i18n/translations';
import type { GeoCoordinates, OrderStatus, VehicleType } from '../types/marketplace';
import { canAccessModerationDashboard, isActiveAccount } from '../utils/admin';
import {
  buildOpenStreetMapDirectionsUrl,
  formatCoordPair,
  getCommuneFallbackCoords,
  isValidCoordinates,
} from '../utils/geo';
import { LeafletLocationPicker } from './maps/LazyMaps';

const TRACKING_STEPS: Array<{
  key: OrderStatus;
  ar: string;
  en: string;
  fr: string;
}> = [
  { key: 'new', ar: 'جديد', en: 'New', fr: 'Nouvelle' },
  { key: 'confirmed', ar: 'مقبول', en: 'Accepted', fr: 'Acceptée' },
  { key: 'preparing', ar: 'قيد التحضير', en: 'Preparing', fr: 'Préparation' },
  { key: 'ready', ar: 'جاهز', en: 'Ready', fr: 'Prête' },
  { key: 'shipped', ar: 'خرج للتوصيل', en: 'Out for Delivery', fr: 'En livraison' },
  { key: 'delivered', ar: 'تم التسليم', en: 'Delivered', fr: 'Livrée' },
];

const getTrackingStepIndex = (status: OrderStatus): number => {
  if (status === 'new' || status === 'pending') return 0;
  if (status === 'confirmed') return 1;
  if (status === 'preparing') return 2;
  if (status === 'ready') return 3;
  if (status === 'shipped') return 4;
  if (status === 'delivered') return 5;
  return -1;
};

export const AuthAndAccountView: React.FC = () => {
  const {
    language,
    t,
    supabaseStatus,
    currentUser,
    passwordRecoveryMode,
    login,
    signInWithGoogle,
    logout,
    requestPasswordReset,
    resendSignupConfirmation,
    completePasswordRecovery,
    dismissPasswordRecovery,
    registerCustomer,
    registerMerchant,
    registerCourier,
    orders,
    reviews,
    cancelCustomerOrder,
    notifications,
    unreadNotificationsCount,
    unreadMessagesCount,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    startOrOpenThread,
    saveCustomerSavedLocation,
    clearCustomerSavedLocation,
    navigateTo,
    stores,
    categories,
  } = useMarketplace();

  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);
  const [cancellingOrderId, setCancellingOrderId] = useState<string | null>(null);

  const [savedLocWilaya, setSavedLocWilaya] = useState(currentUser?.wilaya ?? '02 - الشلف');
  const [savedLocCommune, setSavedLocCommune] = useState(currentUser?.commune ?? 'الشلف وسط');
  const [savedLocAddress, setSavedLocAddress] = useState(currentUser?.savedAddress ?? '');
  const [savedLocCoords, setSavedLocCoords] = useState<GeoCoordinates | null>(
    typeof currentUser?.savedLatitude === 'number' &&
      typeof currentUser?.savedLongitude === 'number'
      ? { lat: currentUser.savedLatitude, lng: currentUser.savedLongitude }
      : null
  );
  const [savingCustomerLoc, setSavingCustomerLoc] = useState(false);

  useEffect(() => {
    if (!currentUser) return;
    setSavedLocWilaya(currentUser.wilaya || '02 - الشلف');
    setSavedLocCommune(currentUser.commune || 'الشلف وسط');
    setSavedLocAddress(currentUser.savedAddress ?? '');
    if (
      typeof currentUser.savedLatitude === 'number' &&
      typeof currentUser.savedLongitude === 'number'
    ) {
      setSavedLocCoords({ lat: currentUser.savedLatitude, lng: currentUser.savedLongitude });
    } else {
      setSavedLocCoords(null);
    }
  }, [currentUser]);

  const [authTab, setAuthTab] = useState<'login' | 'customer' | 'merchant' | 'courier'>(() => {
    if (typeof window === 'undefined') return 'login';
    const registrationRole = new URLSearchParams(window.location.hash.slice(1)).get('register');
    return registrationRole === 'merchant' || registrationRole === 'courier'
      ? registrationRole
      : 'login';
  });
  useEffect(() => {
    const syncRegistrationTab = () => {
      const registrationRole = new URLSearchParams(window.location.hash.slice(1)).get('register');
      if (registrationRole === 'merchant' || registrationRole === 'courier') {
        setAuthTab(registrationRole);
      }
    };

    window.addEventListener('hashchange', syncRegistrationTab);
    return () => window.removeEventListener('hashchange', syncRegistrationTab);
  }, []);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [showResendConfirmation, setShowResendConfirmation] = useState(false);
  const [resendingConfirmation, setResendingConfirmation] = useState(false);

  // Login & password recovery form
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [newRecoveryPassword, setNewRecoveryPassword] = useState('');
  const [confirmRecoveryPassword, setConfirmRecoveryPassword] = useState('');

  // Shared registration fields
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [phone, setPhone] = useState('');
  const [ageConfirmed, setAgeConfirmed] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [wilaya, setWilaya] = useState('02 - الشلف');
  const [commune, setCommune] = useState('الشلف وسط');
  const [vehicleType, setVehicleType] = useState<VehicleType>('motorcycle');

  // Merchant extra fields
  const [storeNameAr, setStoreNameAr] = useState('');
  const [storeNameEn, setStoreNameEn] = useState('');
  const [storeCategory, setStoreCategory] = useState('produce');
  const [storeAddress, setStoreAddress] = useState('');
  const [storeDescription, setStoreDescription] = useState('');

  const passwordsMatch = () => {
    if (password === confirmPassword) return true;
    setErrorMsg(
      txt(
        'كلمتا المرور غير متطابقتين.',
        'Passwords do not match.',
        'Les mots de passe ne correspondent pas.'
      )
    );
    return false;
  };

  const validateRegistrationConsents = () => {
    if (!ageConfirmed) {
      setErrorMsg(
        txt(
          'يجب تأكيد أن عمرك 19 سنة كاملة على الأقل للتسجيل.',
          'You must confirm that you are at least 19 years old to register.',
          'Vous devez confirmer avoir au moins 19 ans révolus pour vous inscrire.'
        )
      );
      return false;
    }
    if (!termsAccepted) {
      setErrorMsg(
        txt(
          'يجب الموافقة على شروط الاستخدام لإكمال التسجيل.',
          'You must accept the Terms of Use to complete registration.',
          'Vous devez accepter les conditions d’utilisation pour terminer l’inscription.'
        )
      );
      return false;
    }
    return true;
  };

  const registrationConsents = (
    <div className="space-y-3 rounded-xl border border-[#E2E7E4] bg-[#FAFBF9] p-4 text-sm">
      <label className="flex items-start gap-2.5 cursor-pointer">
        <input
          type="checkbox"
          required
          checked={ageConfirmed}
          onChange={(e) => setAgeConfirmed(e.target.checked)}
          className="mt-1 h-4 w-4 shrink-0 accent-[#0B3B2C]"
        />
        <span>
          {txt(
            'أقرّ بأن عمري 19 سنة كاملة على الأقل.',
            'I confirm that I am at least 19 years old.',
            'Je confirme avoir au moins 19 ans révolus.'
          )}
        </span>
      </label>
      <label className="flex items-start gap-2.5 cursor-pointer">
        <input
          type="checkbox"
          required
          checked={termsAccepted}
          onChange={(e) => setTermsAccepted(e.target.checked)}
          className="mt-1 h-4 w-4 shrink-0 accent-[#0B3B2C]"
        />
        <span>
          {txt(
            'أوافق على شروط وأحكام استخدام حانوتي.',
            'I agree to HANOUTI’s Terms of Use.',
            'J’accepte les conditions d’utilisation de HANOUTI.'
          )}
        </span>
      </label>
    </div>
  );

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      const res = await login(loginEmail, loginPassword);
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Error');
      } else {
        setLoginPassword('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      const res = await signInWithGoogle();
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Error');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleRequestPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setSubmitting(true);
    try {
      const res = await requestPasswordReset(resetEmail || loginEmail);
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Error');
      } else {
        setInfoMsg(
          res.info ??
            txt(
              'تم إرسال رابط استعادة كلمة المرور إلى بريدك الإلكتروني.',
              'Password reset email sent.',
              'E-mail de réinitialisation envoyé.'
            )
        );
        setShowForgotPassword(false);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    if (newRecoveryPassword.length < 8) {
      setErrorMsg(
        txt(
          'يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل.',
          'New password must be at least 8 characters long.',
          'Le nouveau mot de passe doit contenir au moins 8 caractères.'
        )
      );
      return;
    }
    if (newRecoveryPassword !== confirmRecoveryPassword) {
      setErrorMsg(
        txt(
          'كلمتا المرور غير متطابقتين.',
          'Passwords do not match.',
          'Les mots de passe ne correspondent pas.'
        )
      );
      return;
    }
    setSubmitting(true);
    try {
      const res = await completePasswordRecovery(newRecoveryPassword);
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Error');
      } else {
        setNewRecoveryPassword('');
        setConfirmRecoveryPassword('');
        setInfoMsg(res.info ?? null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCustomerRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setShowResendConfirmation(false);
    if (!validateRegistrationConsents()) return;
    if (!passwordsMatch()) return;
    setSubmitting(true);
    try {
      const res = await registerCustomer({
        fullName,
        email,
        password,
        phone,
        wilaya,
        commune,
        ageConfirmed,
        termsAccepted,
      });
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Error');
      } else {
        setPassword('');
        setConfirmPassword('');
        if (res.info) {
          setInfoMsg(res.info);
          setShowResendConfirmation(true);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleMerchantRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setShowResendConfirmation(false);
    if (!validateRegistrationConsents()) return;
    if (!passwordsMatch()) return;
    setSubmitting(true);
    try {
      const res = await registerMerchant({
        fullName,
        email,
        password,
        phone,
        wilaya,
        commune,
        ageConfirmed,
        termsAccepted,
        storeNameAr,
        storeNameEn,
        categoryId: storeCategory,
        address: storeAddress,
        description: storeDescription,
      });
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Error');
      } else {
        setPassword('');
        setConfirmPassword('');
        if (res.info) {
          setInfoMsg(res.info);
          setShowResendConfirmation(true);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCourierRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);
    setShowResendConfirmation(false);
    if (!validateRegistrationConsents()) return;
    if (!passwordsMatch()) return;
    setSubmitting(true);
    try {
      const res = await registerCourier({
        fullName,
        email,
        password,
        phone,
        wilaya,
        commune,
        ageConfirmed,
        termsAccepted,
        vehicleType,
      });
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Error');
      } else {
        setPassword('');
        setConfirmPassword('');
        if (res.info) {
          setInfoMsg(res.info);
          setShowResendConfirmation(true);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleResendSignupConfirmation = async () => {
    setErrorMsg(null);
    setInfoMsg(null);
    setResendingConfirmation(true);
    try {
      const res = await resendSignupConfirmation(email);
      if (!res.ok) {
        setErrorMsg(res.error ?? 'Error');
      } else {
        setInfoMsg(
          res.info ??
            txt(
              'تم طلب إعادة إرسال رسالة التأكيد.',
              'A new confirmation email was requested.',
              'Un nouvel e-mail de confirmation a été demandé.'
            )
        );
      }
    } finally {
      setResendingConfirmation(false);
    }
  };

  if (passwordRecoveryMode) {
    return (
      <main className="max-w-lg mx-auto px-4 sm:px-6 py-10 space-y-6">
        <div className="space-y-1.5 text-center">
          <h1 className="text-2xl font-bold text-[#111C17]">
            {txt(
              'تعيين كلمة مرور جديدة',
              'Set a New Password',
              'Définir un nouveau mot de passe'
            )}
          </h1>
          <p className="text-xs sm:text-sm text-[#52635B]">
            {txt(
              'أدخل كلمة مرور قوية مكونة من 8 أحرف على الأقل لحماية حسابك في حانوتي.',
              'Enter a strong password of at least 8 characters to secure your HANOUTI account.',
              'Saisissez un mot de passe d’au moins 8 caractères pour sécuriser votre compte.'
            )}
          </p>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800">
            {errorMsg}
          </div>
        )}

        <form
          onSubmit={(e) => void handleCompleteRecovery(e)}
          className="bg-white border border-[#E2E7E4] rounded-2xl p-6 sm:p-8 space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-[#111C17] mb-1.5">
              {txt('كلمة المرور الجديدة', 'New Password', 'Nouveau mot de passe')}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={newRecoveryPassword}
              onChange={(e) => setNewRecoveryPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm focus:outline-none focus:border-[#0B3B2C]"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#111C17] mb-1.5">
              {txt('تأكيد كلمة المرور الجديدة', 'Confirm New Password', 'Confirmer le mot de passe')}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmRecoveryPassword}
              onChange={(e) => setConfirmRecoveryPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm focus:outline-none focus:border-[#0B3B2C]"
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 h-11 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {submitting
                ? txt('جاري الحفظ...', 'Updating...', 'Mise à jour...')
                : txt('تحديث كلمة المرور', 'Update Password', 'Mettre à jour')}
            </button>
            <button
              type="button"
              onClick={dismissPasswordRecovery}
              className="h-11 px-4 rounded-lg border border-[#E2E7E4] text-xs font-semibold text-[#52635B] hover:text-[#111C17] cursor-pointer"
            >
              {txt('إلغاء', 'Cancel', 'Annuler')}
            </button>
          </div>
        </form>
      </main>
    );
  }

  if (currentUser) {
    const myOrders = orders.filter((o) => o.customerId === currentUser.id);
    const myStore =
      stores.find((s) => s.id === currentUser.storeId || s.ownerId === currentUser.id) ?? null;

    return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
        {/* Suspended account banner if applicable */}
        {!isActiveAccount(currentUser) && (
          <div
            role="alert"
            className="bg-red-50 border border-red-200 rounded-2xl p-4 sm:p-5 text-red-900 space-y-1"
          >
            <div className="text-sm font-bold">
              {txt(
                'تم تعليق هذا الحساب مؤقتاً من طرف الإدارة',
                'Your account is currently suspended',
                'Votre compte est actuellement suspendu'
              )}
            </div>
            {currentUser.suspensionReason && (
              <p className="text-xs sm:text-sm text-red-800">
                {txt('السبب:', 'Reason:', 'Motif :')} {currentUser.suspensionReason}
              </p>
            )}
          </div>
        )}

        {/* Profile Header + Role Portals */}
        <section className="bg-white border border-[#E2E7E4] rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-[#8E6B16]">
              {getRoleLabel(currentUser.role, language)}
            </p>
            <h1 className="text-2xl font-bold text-[#111C17]">{currentUser.fullName}</h1>
            <p className="text-sm text-[#52635B]">
              {currentUser.email} · {getCommuneLabel(currentUser.commune, language)}،{' '}
              {getWilayaLabel(currentUser.wilaya, language)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigateTo('messages')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] text-xs sm:text-sm font-semibold text-[#111C17] cursor-pointer"
            >
              <MessageSquare className="w-4 h-4 text-[#0B3B2C]" />
              <span>{t.openMessages}</span>
              {unreadMessagesCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#C59B38] text-[#111C17] text-[11px] font-bold tabular-nums">
                  {unreadMessagesCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigateTo('notifications')}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] text-xs sm:text-sm font-semibold text-[#111C17] cursor-pointer"
            >
              <Bell className="w-4 h-4 text-[#0B3B2C]" />
              <span>{t.notificationsCenter}</span>
              {unreadNotificationsCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#C59B38] text-[#111C17] text-[11px] font-bold tabular-nums">
                  {unreadNotificationsCount}
                </span>
              )}
            </button>

            {currentUser.role === 'merchant' && (
              <button
                type="button"
                onClick={() => navigateTo('merchant-dashboard')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <LayoutDashboard className="w-4 h-4" />
                <span>{t.openMerchantDashboard}</span>
              </button>
            )}

            {currentUser.role === 'courier' && (
              <button
                type="button"
                onClick={() => navigateTo('courier-dashboard')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <Bike className="w-4 h-4 text-[#D4AF37]" />
                <span>{t.openCourierDashboard}</span>
              </button>
            )}

            {myStore && (
              <button
                type="button"
                onClick={() => navigateTo('storefront', { storeId: myStore.id })}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] text-xs sm:text-sm font-semibold text-[#0B3B2C] cursor-pointer"
              >
                <StoreIcon className="w-4 h-4" />
                <span>{t.visitStore}</span>
              </button>
            )}

            {canAccessModerationDashboard(currentUser) && (
              <button
                type="button"
                onClick={() => navigateTo('admin')}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                <Shield className="w-4 h-4 text-[#D4AF37]" />
                <span>{t.openAdminDashboard}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => void logout()}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-[#E2E7E4] hover:bg-red-50 text-xs sm:text-sm font-semibold text-red-700 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>{t.logout}</span>
            </button>
          </div>
        </section>

        {/* Notifications Preview */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="w-5 h-5 text-[#0B3B2C]" />
              <h2 className="text-xl font-bold text-[#111C17]">
                {t.notificationsCenter} ({unreadNotificationsCount})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {unreadNotificationsCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllNotificationsRead()}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] bg-white text-xs font-semibold text-[#0B3B2C] cursor-pointer"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span>{t.markAllRead}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => navigateTo('notifications')}
                className="px-3 py-1.5 rounded-lg bg-[#EBF3EF] hover:bg-[#DCE9E2] text-xs font-semibold text-[#0B3B2C] cursor-pointer"
              >
                {txt('عرض الكل', 'View All', 'Tout voir')}
              </button>
            </div>
          </div>

          {notifications.length === 0 ? (
            <div className="bg-white border border-[#E2E7E4] rounded-xl p-6 text-sm text-[#52635B]">
              {txt('لا توجد إشعارات جديدة حالياً.', 'No notifications yet.', 'Aucune notification pour le moment.')}
            </div>
          ) : (
            <div className="bg-white border border-[#E2E7E4] rounded-xl divide-y divide-[#E2E7E4]">
              {notifications.slice(0, 6).map((n) => (
                <div
                  key={n.id}
                  className={`p-4 flex items-start justify-between gap-4 ${
                    n.isRead ? 'opacity-80' : 'bg-[#EBF3EF]/35'
                  }`}
                >
                  <div className="space-y-1">
                    <div className="text-sm font-bold text-[#111C17]">
                      {language === 'ar' ? n.titleAr : n.titleEn}
                    </div>
                    <p className="text-xs sm:text-sm text-[#52635B]">
                      {language === 'ar' ? n.bodyAr : n.bodyEn}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!n.isRead && (
                      <button
                        type="button"
                        onClick={() => void markNotificationRead(n.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E2E7E4] bg-white text-xs font-medium text-[#0B3B2C] cursor-pointer"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>{txt('مقروء', 'Mark read', 'Lu')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void deleteNotification(n.id)}
                      aria-label={t.deleteNotification}
                      title={t.deleteNotification}
                      className="p-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Customer Private GPS Location Management */}
        {currentUser.role === 'customer' && (
          <section className="bg-white border border-[#E2E7E4] rounded-2xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[#0B3B2C]" />
                  <h2 className="text-lg sm:text-xl font-bold text-[#111C17]">
                    {language === 'ar'
                      ? 'موقعي المحفوظ للتوصيل (اختياري)'
                      : 'My Saved Delivery Location (Optional)'}
                  </h2>
                </div>
                <p className="text-xs sm:text-sm text-[#52635B] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#C59B38] shrink-0" />
                  <span>
                    {language === 'ar'
                      ? 'يُحفظ موقعك بشكل خاص في حسابك ولا يُنشر للعامة أو للتجار، ولا يتم التتبع في الخلفية.'
                      : 'Your coordinates remain strictly private to your account with no background tracking.'}
                  </span>
                </p>
              </div>
            </div>

            <LeafletLocationPicker
              language={language}
              value={savedLocCoords}
              onChange={(coords) => setSavedLocCoords(coords)}
              onClear={() => {
                setSavedLocCoords(null);
                void clearCustomerSavedLocation();
              }}
              fallbackCenter={getCommuneFallbackCoords(savedLocCommune)}
              pinKind="customer"
              pinLabel={currentUser.fullName}
              heightClass="h-64 sm:h-72"
            />

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div>
                <label className="block text-xs font-semibold mb-1.5">{t.wilaya}</label>
                <select
                  value={savedLocWilaya}
                  onChange={(e) => setSavedLocWilaya(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#E2E7E4] text-sm bg-white"
                >
                  {WILAYAS.map((w) => (
                    <option key={w.id} value={w.nameAr}>
                      {language === 'ar' ? w.nameAr : w.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">{t.commune}</label>
                <select
                  value={savedLocCommune}
                  onChange={(e) => setSavedLocCommune(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg border border-[#E2E7E4] text-sm bg-white"
                >
                  {CHLEF_COMMUNES.map((c) => (
                    <option key={c.id} value={c.nameAr}>
                      {language === 'ar' ? c.nameAr : c.nameEn}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">{t.address}</label>
                <input
                  type="text"
                  value={savedLocAddress}
                  onChange={(e) => setSavedLocAddress(e.target.value)}
                  placeholder={
                    language === 'ar' ? 'الحي، الشارع، رقم العمارة...' : 'Street, building...'
                  }
                  className="w-full h-10 px-3 rounded-lg border border-[#E2E7E4] text-sm"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={savingCustomerLoc}
                onClick={async () => {
                  setSavingCustomerLoc(true);
                  await saveCustomerSavedLocation({
                    wilaya: savedLocWilaya,
                    commune: savedLocCommune,
                    address: savedLocAddress,
                    latitude: savedLocCoords?.lat ?? null,
                    longitude: savedLocCoords?.lng ?? null,
                  });
                  setSavingCustomerLoc(false);
                }}
                className="px-5 py-2.5 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                {savingCustomerLoc
                  ? language === 'ar'
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : language === 'ar'
                    ? 'حفظ موقعي وعنواني'
                    : 'Save My Location'}
              </button>

              {isValidCoordinates(savedLocCoords) && (
                <button
                  type="button"
                  disabled={savingCustomerLoc}
                  onClick={() => void clearCustomerSavedLocation()}
                  className="px-4 py-2.5 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-xs sm:text-sm font-semibold cursor-pointer"
                >
                  {language === 'ar' ? 'حذف الموقع المحفوظ' : 'Delete Saved GPS'}
                </button>
              )}
            </div>
          </section>
        )}

        {/* Customer Order History & Live Tracking */}
        <section id="customer-orders" className="scroll-mt-24 space-y-4">
          <div className="flex items-center gap-2">
            <Package className="w-5 h-5 text-[#0B3B2C]" />
            <h2 className="text-xl font-bold text-[#111C17]">{t.myOrders}</h2>
          </div>

          {myOrders.length === 0 ? (
            <div className="bg-white border border-[#E2E7E4] rounded-xl p-8 text-center space-y-3">
              <p className="text-sm text-[#52635B]">{t.noOrdersYet}</p>
              <button
                type="button"
                onClick={() => navigateTo('home')}
                className="px-4 py-2 rounded-lg bg-[#0B3B2C] text-white text-xs font-semibold cursor-pointer"
              >
                {t.backToHome}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {myOrders.map((order) => {
                const stepIdx = getTrackingStepIndex(order.status);
                const canCustomerCancel = order.status === 'new' || order.status === 'pending';

                return (
                  <article
                    key={order.id}
                    className="bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#E2E7E4]">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span className="font-mono-tabular font-bold text-sm sm:text-base text-[#0B3B2C]">
                          {order.id}
                        </span>
                        <span className="text-xs text-[#52635B]">
                          {new Date(order.createdAt).toLocaleString(
                            language === 'ar' ? 'ar-DZ' : language === 'fr' ? 'fr-DZ' : 'en-GB',
                            { dateStyle: 'medium', timeStyle: 'short' }
                          )}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                            order.status === 'delivered'
                              ? 'bg-[#EBF3EF] text-[#0B3B2C]'
                              : order.status === 'cancelled'
                                ? 'bg-red-50 text-red-700'
                                : 'bg-[#FBF6E9] text-[#8E6B16]'
                          }`}
                        >
                          {order.status === 'delivered' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : order.status === 'cancelled' ? (
                            <XCircle className="w-3.5 h-3.5" />
                          ) : (
                            <Clock className="w-3.5 h-3.5" />
                          )}
                          <span>{getOrderStatusLabel(order.status, language)}</span>
                        </span>
                        <span className="font-bold text-sm sm:text-base text-[#111C17] tabular-nums">
                          {formatDzd(order.totalDzd, language)}
                        </span>
                      </div>
                    </div>

                    {/* Visual Order Progress Timeline */}
                    {order.status !== 'cancelled' && (
                      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 py-1">
                        {TRACKING_STEPS.map((step, idx) => {
                          const completed = stepIdx >= idx;
                          const isCurrent = stepIdx === idx;
                          return (
                            <div
                              key={step.key}
                              className={`p-2 rounded-lg border text-center space-y-1 ${
                                isCurrent
                                  ? 'border-[#0B3B2C] bg-[#EBF3EF]'
                                  : completed
                                    ? 'border-[#0B3B2C]/35 bg-[#FAFBF9]'
                                    : 'border-[#E2E7E4] bg-white opacity-60'
                              }`}
                            >
                              <div
                                className={`w-5 h-5 mx-auto rounded-full text-[11px] font-bold inline-flex items-center justify-center ${
                                  completed
                                    ? 'bg-[#0B3B2C] text-white'
                                    : 'bg-[#E2E7E4] text-[#52635B]'
                                }`}
                              >
                                {idx + 1}
                              </div>
                              <div className="text-[11px] font-semibold text-[#111C17] leading-tight">
                                {txt(step.ar, step.en, step.fr)}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Line Items & DZD Totals */}
                    <div className="space-y-2 text-sm">
                      <ul className="space-y-2">
                        {order.items.map((item, idx) => {
                          const isFindOffer = Boolean(item.findOfferId);
                          const itemReviewed =
                            !isFindOffer &&
                            order.status === 'delivered' &&
                            reviews.some(
                              (r) =>
                                r.authorId === currentUser.id &&
                                r.orderId === order.id &&
                                r.itemType !== 'store' &&
                                r.listingId === item.listingId
                            );
                          return (
                            <li
                              key={`${item.listingId}-${idx}`}
                              className="flex flex-wrap items-center justify-between gap-2"
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                {isFindOffer ? (
                                  <span className="text-[#111C17]">
                                    {getLocalizedText(language, item.titleAr, item.titleEn, item.titleEn)}{' '}
                                    ×{item.quantity}
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => navigateTo('product', { listingId: item.listingId })}
                                    className="text-start text-[#111C17] hover:text-[#0B3B2C] hover:underline cursor-pointer"
                                  >
                                    {getLocalizedText(language, item.titleAr, item.titleEn, item.titleEn)}{' '}
                                    ×{item.quantity}
                                  </button>
                                )}
                                {!isFindOffer && order.status === 'delivered' && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      navigateTo('product', { listingId: item.listingId })
                                    }
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold cursor-pointer ${
                                      itemReviewed
                                        ? 'bg-[#EBF3EF] text-[#0B3B2C]'
                                        : 'bg-[#FBF6E9] border border-[#C59B38]/40 text-[#8E6B16] hover:bg-[#F5EBD0]'
                                    }`}
                                  >
                                    <Star className="w-3 h-3 fill-[#C59B38] text-[#C59B38]" />
                                    <span>
                                      {itemReviewed ? t.reviewedActionDone : t.rateItemAction}
                                    </span>
                                  </button>
                                )}
                              </div>
                              <span className="text-[#52635B] tabular-nums">
                                {formatDzd(item.unitPriceDzd * item.quantity, language)}
                              </span>
                            </li>
                          );
                        })}
                      </ul>

                      <div className="pt-2 border-t border-[#E2E7E4]/70 space-y-1 text-xs text-[#52635B]">
                        <div className="flex justify-between">
                          <span>{t.subtotal}</span>
                          <span className="tabular-nums">{formatDzd(order.subtotalDzd, language)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>{txt('تكلفة التوصيل', 'Delivery Fee', 'Frais de livraison')}</span>
                          <span className="tabular-nums">
                            {order.deliveryFeeDzd === 0
                              ? t.free
                              : formatDzd(order.deliveryFeeDzd, language)}
                          </span>
                        </div>
                        <div className="flex justify-between font-bold text-sm text-[#0B3B2C] pt-1">
                          <span>{t.total}</span>
                          <span className="tabular-nums">{formatDzd(order.totalDzd, language)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Assigned Courier Info */}
                    {order.courierId && (
                      <div className="p-3.5 rounded-xl bg-[#EBF3EF]/60 border border-[#0B3B2C]/20 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                        <div className="flex items-center gap-2 font-semibold text-[#0B3B2C]">
                          <Truck className="w-4 h-4" />
                          <span>
                            {txt('عامل التوصيل:', 'Assigned Courier:', 'Livreur assigné :')}{' '}
                            {order.courierName}
                          </span>
                        </div>
                        {order.courierPhone && (
                          <a
                            href={`tel:${order.courierPhone}`}
                            className="inline-flex items-center gap-1.5 font-mono-tabular font-semibold text-[#0B3B2C] hover:underline"
                          >
                            <Phone className="w-3.5 h-3.5" />
                            <span>{order.courierPhone}</span>
                          </a>
                        )}
                      </div>
                    )}

                    {/* Address, GPS Pin & Safe Pre-confirmation Cancellation */}
                    <div className="pt-2 border-t border-[#E2E7E4]/70 flex flex-wrap items-center justify-between gap-2 text-xs text-[#52635B]">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="inline-flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-[#0B3B2C]" />
                          <span>
                            {getCommuneLabel(order.commune, language)}،{' '}
                            {getWilayaLabel(order.wilaya, language)} — {order.deliveryAddress}
                          </span>
                        </span>
                        {typeof order.deliveryLatitude === 'number' &&
                          typeof order.deliveryLongitude === 'number' && (
                            <a
                              href={buildOpenStreetMapDirectionsUrl({
                                lat: order.deliveryLatitude,
                                lng: order.deliveryLongitude,
                              })}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-[#0B3B2C] hover:underline font-mono-tabular"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>
                                {formatCoordPair(order.deliveryLatitude, order.deliveryLongitude)}
                              </span>
                            </a>
                          )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {order.status === 'delivered' && order.items[0]?.storeId && (
                          <button
                            type="button"
                            onClick={() =>
                              navigateTo('storefront', { storeId: order.items[0].storeId })
                            }
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#FBF6E9] border border-[#C59B38]/40 hover:bg-[#F5EBD0] text-[#8E6B16] font-semibold cursor-pointer"
                          >
                            <Star className="w-3.5 h-3.5 fill-[#C59B38] text-[#C59B38]" />
                            <span>
                              {reviews.some(
                                (r) =>
                                  r.authorId === currentUser.id &&
                                  r.orderId === order.id &&
                                  r.itemType === 'store' &&
                                  r.storeId === order.items[0].storeId
                              )
                                ? t.reviewedActionDone
                                : t.rateStoreAction}
                            </span>
                          </button>
                        )}

                        {order.items[0]?.storeId && (
                          <button
                            type="button"
                            onClick={async () => {
                              const threadId = await startOrOpenThread(order.items[0].storeId, {
                                orderId: order.id,
                                subject: txt(
                                  `استفسار حول الطلب ${order.id}`,
                                  `Order Inquiry ${order.id}`,
                                  `Question sur la commande ${order.id}`
                                ),
                              });
                              if (threadId) {
                                navigateTo('messages', { threadId });
                              }
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] text-[#0B3B2C] font-semibold cursor-pointer"
                          >
                            <MessageSquare className="w-3.5 h-3.5" />
                            <span>
                              {txt('مراسلة التاجر بخصوص الطلب', 'Message Merchant', 'Contacter boutique')}
                            </span>
                          </button>
                        )}

                        {canCustomerCancel && (
                          <button
                            type="button"
                            disabled={cancellingOrderId === order.id}
                            onClick={async () => {
                              setCancellingOrderId(order.id);
                              await cancelCustomerOrder(order.id);
                              setCancellingOrderId(null);
                            }}
                            className="px-3 py-1.5 rounded-lg border border-red-200 hover:bg-red-50 disabled:opacity-60 text-red-700 font-semibold cursor-pointer"
                          >
                            {cancellingOrderId === order.id
                              ? txt('جاري الإلغاء...', 'Cancelling...', 'Annulation...')
                              : txt('إلغاء الطلب', 'Cancel Order', 'Annuler la commande')}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    );
  }

  return (
    <main className="max-w-3xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <div className="text-center space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#111C17]">{t.accountHub}</h1>
        <p className="text-sm text-[#52635B]">{t.slogan}</p>
      </div>

      {!supabaseStatus.connected && (
        <div className="p-4 rounded-xl bg-[#FBF6E9] border border-[#C59B38]/35 text-xs sm:text-sm text-[#111C17] flex items-center justify-between gap-3">
          <span>{supabaseStatus.error}</span>
          <button
            type="button"
            onClick={() => navigateTo('settings')}
            className="px-3 py-1.5 rounded-lg bg-[#0B3B2C] text-white text-xs font-semibold shrink-0 cursor-pointer"
          >
            {t.headerSettings}
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1.5 bg-white border border-[#E2E7E4] rounded-xl">
        {(
          [
            ['login', t.loginTab, LogIn],
            ['customer', t.registerCustomerTab, UserPlus],
            ['merchant', t.registerMerchantTab, StoreIcon],
            ['courier', t.registerCourierTab, Truck],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => {
              setAuthTab(key);
              setErrorMsg(null);
              setInfoMsg(null);
              setShowResendConfirmation(false);
              if (key !== authTab) {
                setAgeConfirmed(false);
                setTermsAccepted(false);
              }
            }}
            className={`group inline-flex min-w-0 items-center justify-center gap-1.5 sm:gap-2 py-2.5 px-1.5 sm:px-3 rounded-lg text-[11px] sm:text-sm font-semibold transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md active:scale-[0.97] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B38] motion-reduce:transform-none motion-reduce:transition-none cursor-pointer ${
              authTab === key
                ? 'bg-[#0B3B2C] text-white'
                : 'text-[#52635B] hover:text-[#111C17]'
            }`}
          >
            <Icon
              aria-hidden="true"
              className="w-4 h-4 shrink-0 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-110 group-active:scale-90 motion-reduce:transform-none motion-reduce:transition-none"
            />
            <span className="leading-tight">{label}</span>
          </button>
        ))}
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800">
          {errorMsg}
        </div>
      )}

      {infoMsg && (
        <div className="p-3.5 rounded-xl bg-[#EBF3EF] border border-[#0B3B2C]/25 text-xs sm:text-sm text-[#0B3B2C]">
          {infoMsg}
          {showResendConfirmation && (
            <button
              type="button"
              onClick={() => void handleResendSignupConfirmation()}
              disabled={resendingConfirmation}
              className="block mt-2 font-semibold underline underline-offset-2 disabled:opacity-60 cursor-pointer"
            >
              {resendingConfirmation
                ? txt('جاري الإرسال...', 'Sending...', 'Envoi...')
                : txt(
                    'إعادة إرسال رسالة التأكيد',
                    'Resend confirmation email',
                    'Renvoyer l’e-mail de confirmation'
                  )}
            </button>
          )}
        </div>
      )}

      {authTab === 'login' && !showForgotPassword && (
        <form
          onSubmit={(e) => void handleLogin(e)}
          className="bg-white border border-[#E2E7E4] rounded-2xl p-6 sm:p-8 space-y-4"
        >
          <div>
            <label className="block text-xs font-semibold text-[#111C17] mb-1.5">{t.email}</label>
            <input
              type="email"
              required
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm focus:outline-none focus:border-[#0B3B2C]"
            />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-xs font-semibold text-[#111C17]">{t.password}</label>
              <button
                type="button"
                onClick={() => {
                  setResetEmail(loginEmail);
                  setErrorMsg(null);
                  setInfoMsg(null);
                  setShowForgotPassword(true);
                }}
                className="text-xs font-semibold text-[#0B3B2C] hover:underline cursor-pointer"
              >
                {txt('نسيت كلمة المرور؟', 'Forgot password?', 'Mot de passe oublié ?')}
              </button>
            </div>
            <input
              type="password"
              required
              value={loginPassword}
              onChange={(e) => setLoginPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm focus:outline-none focus:border-[#0B3B2C]"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="group inline-flex w-full h-11 items-center justify-center gap-2 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] hover:-translate-y-0.5 hover:shadow-md active:scale-[0.98] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B38] disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold transition-all duration-200 motion-reduce:transform-none motion-reduce:transition-none cursor-pointer"
          >
            <LogIn
              aria-hidden="true"
              className="w-4 h-4 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-110 group-active:scale-90 motion-reduce:transform-none motion-reduce:transition-none"
            />
            {t.signIn}
          </button>
          <div className="flex items-center gap-3" aria-hidden="true">
            <div className="h-px flex-1 bg-[#E2E7E4]" />
            <span className="text-[11px] text-[#52635B]">{txt('أو', 'or', 'ou')}</span>
            <div className="h-px flex-1 bg-[#E2E7E4]" />
          </div>
          <button
            type="button"
            onClick={() => void handleGoogleSignIn()}
            disabled={submitting}
            className="inline-flex w-full h-11 items-center justify-center gap-2.5 rounded-lg border border-[#D7DED9] bg-white text-sm font-semibold text-[#111C17] hover:bg-[#F7F9F7] disabled:opacity-60 cursor-pointer"
          >
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full border border-[#D7DED9] text-xs font-bold text-[#4285F4]" aria-hidden="true">
              G
            </span>
            {txt('المتابعة باستخدام Google', 'Continue with Google', 'Continuer avec Google')}
          </button>
        </form>
      )}

      {authTab === 'login' && showForgotPassword && (
        <form
          onSubmit={(e) => void handleRequestPasswordReset(e)}
          className="bg-white border border-[#E2E7E4] rounded-2xl p-6 sm:p-8 space-y-4"
        >
          <div className="space-y-1">
            <h2 className="text-base font-bold text-[#111C17]">
              {txt('استعادة كلمة المرور', 'Reset Your Password', 'Réinitialiser le mot de passe')}
            </h2>
            <p className="text-xs text-[#52635B]">
              {txt(
                'أدخل بريدك الإلكتروني وسنرسل لك رابطاً آمناً لإعادة تعيين كلمة المرور.',
                'Enter your registered email address and we will send you a secure reset link.',
                'Entrez votre e-mail pour recevoir un lien sécurisé de réinitialisation.'
              )}
            </p>
          </div>
          <div>
            <label className="block text-xs font-semibold text-[#111C17] mb-1.5">{t.email}</label>
            <input
              type="email"
              required
              value={resetEmail}
              onChange={(e) => setResetEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm focus:outline-none focus:border-[#0B3B2C]"
            />
          </div>
          {(resetEmail || '').trim().toLowerCase().match(/@(gmail\.com|googlemail\.com)$/) && (
            <div className="rounded-xl border border-[#C59B38]/35 bg-[#FBF6E9] p-3.5 text-xs text-[#52635B] space-y-2">
              <p>
                {txt(
                  'إذا كان حسابك يسجّل الدخول عبر Google، استعد حساب Google أولاً ثم عد إلى HANOUTI.',
                  'If you sign in with Google, recover your Google account first, then return to HANOUTI.',
                  'Si vous vous connectez avec Google, récupérez d’abord votre compte Google puis revenez à HANOUTI.'
                )}
              </p>
              <a
                href="https://accounts.google.com/signin/recovery"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-semibold text-[#0B3B2C] hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                {txt('استعادة حساب Google', 'Recover Google account', 'Récupérer le compte Google')}
              </a>
            </div>
          )}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 h-11 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
            >
              {submitting
                ? txt('جاري الإرسال...', 'Sending...', 'Envoi...')
                : txt('إرسال رابط الاستعادة', 'Send Reset Link', 'Envoyer le lien')}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowForgotPassword(false);
                setErrorMsg(null);
              }}
              className="h-11 px-4 rounded-lg border border-[#E2E7E4] text-xs font-semibold text-[#52635B] hover:text-[#111C17] cursor-pointer"
            >
              {txt('العودة لتسجيل الدخول', 'Back to Sign In', 'Retour')}
            </button>
          </div>
        </form>
      )}

      {authTab === 'customer' && (
        <form
          onSubmit={(e) => void handleCustomerRegister(e)}
          className="bg-white border border-[#E2E7E4] rounded-2xl p-6 sm:p-8 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.fullName}</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.phone}</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm font-mono-tabular"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.email}</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.password}</label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {txt('تأكيد كلمة المرور', 'Confirm Password', 'Confirmer le mot de passe')}
            </label>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.wilaya}</label>
              <select
                value={wilaya}
                onChange={(e) => setWilaya(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm bg-white"
              >
                {WILAYAS.map((w) => (
                  <option key={w.id} value={w.nameAr}>
                    {language === 'ar' ? w.nameAr : w.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.commune}</label>
              <select
                value={commune}
                onChange={(e) => setCommune(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm bg-white"
              >
                {CHLEF_COMMUNES.map((c) => (
                  <option key={c.id} value={c.nameAr}>
                    {language === 'ar' ? c.nameAr : c.nameEn}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {registrationConsents}
          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
          >
            {t.createCustomerAccount}
          </button>
        </form>
      )}

      {authTab === 'merchant' && (
        <form
          onSubmit={(e) => void handleMerchantRegister(e)}
          className="bg-white border border-[#E2E7E4] rounded-2xl p-6 sm:p-8 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.storeNameAr}</label>
              <input
                type="text"
                required
                value={storeNameAr}
                onChange={(e) => setStoreNameAr(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.storeNameEn}</label>
              <input
                type="text"
                required
                value={storeNameEn}
                onChange={(e) => setStoreNameEn(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.fullName}</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.phone}</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm font-mono-tabular"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.email}</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.password}</label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {txt('تأكيد كلمة المرور', 'Confirm Password', 'Confirmer le mot de passe')}
            </label>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.storeCategory}</label>
              <select
                value={storeCategory}
                onChange={(e) => setStoreCategory(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#E2E7E4] text-sm bg-white"
              >
                {categories.filter((c) => c.id !== 'all').map((c) => (
                  <option key={c.id} value={c.id}>
                    {getCategoryLabel(c, language)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.wilaya}</label>
              <select
                value={wilaya}
                onChange={(e) => setWilaya(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#E2E7E4] text-sm bg-white"
              >
                {WILAYAS.map((w) => (
                  <option key={w.id} value={w.nameAr}>
                    {language === 'ar' ? w.nameAr : w.nameEn}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.commune}</label>
              <select
                value={commune}
                onChange={(e) => setCommune(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#E2E7E4] text-sm bg-white"
              >
                {CHLEF_COMMUNES.map((c) => (
                  <option key={c.id} value={c.nameAr}>
                    {language === 'ar' ? c.nameAr : c.nameEn}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">{t.address}</label>
            <input
              type="text"
              required
              value={storeAddress}
              onChange={(e) => setStoreAddress(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1.5">{t.storeDescription}</label>
            <textarea
              rows={2}
              required
              value={storeDescription}
              onChange={(e) => setStoreDescription(e.target.value)}
              className="w-full p-3 rounded-lg border border-[#E2E7E4] text-sm"
            />
          </div>

          {registrationConsents}
          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
          >
            {t.createMerchantAccount}
          </button>
        </form>
      )}

      {authTab === 'courier' && (
        <form
          onSubmit={(e) => void handleCourierRegister(e)}
          className="bg-white border border-[#E2E7E4] rounded-2xl p-6 sm:p-8 space-y-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.fullName}</label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.phone}</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0550 00 00 00"
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm font-mono-tabular"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.email}</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.password}</label>
              <input
                type="password"
                required
                minLength={8}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {txt('تأكيد كلمة المرور', 'Confirm Password', 'Confirmer le mot de passe')}
            </label>
            <input
              type="password"
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.vehicleType}</label>
              <select
                value={vehicleType}
                onChange={(e) => setVehicleType(e.target.value as VehicleType)}
                className="w-full h-11 px-3 rounded-lg border border-[#E2E7E4] text-sm bg-white"
              >
                {(['motorcycle', 'car', 'van', 'bicycle'] as const).map((vt) => (
                  <option key={vt} value={vt}>
                    {getVehicleTypeLabel(vt, language)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.wilaya}</label>
              <select
                value={wilaya}
                onChange={(e) => setWilaya(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#E2E7E4] text-sm bg-white"
              >
                {WILAYAS.map((w) => (
                  <option key={w.id} value={w.nameAr}>
                    {getWilayaLabel(w.nameAr, language)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">{t.commune}</label>
              <select
                value={commune}
                onChange={(e) => setCommune(e.target.value)}
                className="w-full h-11 px-3 rounded-lg border border-[#E2E7E4] text-sm bg-white"
              >
                {CHLEF_COMMUNES.map((c) => (
                  <option key={c.id} value={c.nameAr}>
                    {getCommuneLabel(c.nameAr, language)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {registrationConsents}
          <button
            type="submit"
            disabled={submitting}
            className="w-full h-11 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-60 text-white text-sm font-semibold cursor-pointer"
          >
            {t.createCourierAccount}
          </button>
        </form>
      )}
    </main>
  );
};
