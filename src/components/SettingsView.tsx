import React, { useEffect, useState } from 'react';
import {
  Bell,
  CheckCircle2,
  Database,
  HelpCircle,
  Info,
  KeyRound,
  LogOut,
  MapPin,
  MessageCircle,
  RefreshCw,
  ShoppingBag,
  Type,
  Store as StoreIcon,
  Truck,
  UserRound,
  XCircle,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { BRAND_NAME, CHLEF_COMMUNES, getLocalizedText, WILAYAS } from '../i18n/translations';

type HelpGuideRole = 'customer' | 'merchant' | 'courier';

export const SettingsView: React.FC = () => {
  const {
    language,
    settings,
    updateSettings,
    currentUser,
    logout,
    orders,
    reviews,
    notifications,
    updateProfile,
    requestPasswordReset,
    navigateTo,
    supabaseStatus,
    recheckSupabaseConnection,
  } = useMarketplace();

  const [fullName, setFullName] = useState(currentUser?.fullName ?? '');
  const [phone, setPhone] = useState(currentUser?.phone ?? '');
  const [testing, setTesting] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [sendingResetLink, setSendingResetLink] = useState(false);
  const [profileResult, setProfileResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [securityResult, setSecurityResult] = useState<{ ok: boolean; message: string } | null>(
    null
  );
  const [dataResult, setDataResult] = useState<{ ok: boolean; message: string } | null>(null);
  const [helpGuideRole, setHelpGuideRole] = useState<HelpGuideRole>(
    currentUser?.role === 'merchant' || currentUser?.role === 'courier'
      ? currentUser.role
      : 'customer'
  );

  useEffect(() => {
    setFullName(currentUser?.fullName ?? '');
    setPhone(currentUser?.phone ?? '');
  }, [currentUser]);

  useEffect(() => {
    if (
      currentUser?.role === 'customer' ||
      currentUser?.role === 'merchant' ||
      currentUser?.role === 'courier'
    ) {
      setHelpGuideRole(currentUser.role);
    }
  }, [currentUser?.role]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileResult(null);
    try {
      const result = await updateProfile({ fullName, phone });
      setProfileResult({
        ok: result.ok,
        message:
          result.ok
            ? getLocalizedText(
                language,
                'تم تحديث بياناتك الشخصية.',
                'Your personal details were updated.',
                'Vos informations personnelles ont été mises à jour.'
              )
            : result.error ??
              getLocalizedText(
                language,
                'تعذر تحديث البيانات الشخصية.',
                'Could not update your personal details.',
                'Impossible de mettre à jour vos informations personnelles.'
              ),
      });
    } catch (error) {
      setProfileResult({
        ok: false,
        message:
          error instanceof Error
            ? error.message
            : getLocalizedText(
                language,
                'تعذر تحديث البيانات الشخصية.',
                'Could not update your personal details.',
                'Impossible de mettre à jour vos informations personnelles.'
              ),
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleVerifyConnection = async () => {
    setTesting(true);
    try {
      await recheckSupabaseConnection();
    } finally {
      setTesting(false);
    }
  };

  const handlePasswordReset = async () => {
    if (!currentUser) return;
    setSendingResetLink(true);
    setSecurityResult(null);
    try {
      const result = await requestPasswordReset(currentUser.email);
      setSecurityResult({
        ok: result.ok,
        message:
          result.ok
            ? getLocalizedText(
                language,
                'أُرسل رابط تغيير كلمة المرور إلى بريدك الإلكتروني.',
                'A password reset link was sent to your email.',
                'Un lien de réinitialisation a été envoyé à votre adresse e-mail.'
              )
            : result.error ??
              getLocalizedText(
                language,
                'تعذر إرسال رابط الاستعادة.',
                'Could not send the reset link.',
                'Impossible d’envoyer le lien de réinitialisation.'
              ),
      });
    } catch (error) {
      setSecurityResult({
        ok: false,
        message:
          error instanceof Error
            ? error.message
            : getLocalizedText(
                language,
                'تعذر إرسال رابط الاستعادة.',
                'Could not send the reset link.',
                'Impossible d’envoyer le lien de réinitialisation.'
              ),
      });
    } finally {
      setSendingResetLink(false);
    }
  };

  const handleExportData = () => {
    if (!currentUser) return;
    const exportData = {
      exportedAt: new Date().toISOString(),
      account: {
        id: currentUser.id,
        role: currentUser.role,
        fullName: currentUser.fullName,
        email: currentUser.email,
        phone: currentUser.phone,
        wilaya: currentUser.wilaya,
        commune: currentUser.commune,
        savedAddress: currentUser.savedAddress,
        savedLatitude: currentUser.savedLatitude,
        savedLongitude: currentUser.savedLongitude,
      },
      preferences: { language, ...settings },
      customerOrders:
        currentUser.role === 'customer'
          ? orders.filter((order) => order.customerId === currentUser.id)
          : [],
      reviews: reviews.filter((review) => review.authorId === currentUser.id),
      notifications,
    };

    try {
      const dataBlob = new Blob([JSON.stringify(exportData, null, 2)], {
        type: 'application/json',
      });
      const downloadUrl = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.download = `hanouti-account-data-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 0);
      setDataResult({
        ok: true,
        message: getLocalizedText(
          language,
          'تم تنزيل نسخة من بيانات حسابك المعروضة في التطبيق.',
          'A copy of the account data currently available in the app was downloaded.',
          'Une copie des données de compte disponibles dans l’application a été téléchargée.'
        ),
      });
    } catch (error) {
      setDataResult({
        ok: false,
        message:
          error instanceof Error
            ? error.message
            : getLocalizedText(
                language,
                'تعذر تصدير البيانات.',
                'Could not export account data.',
                'Impossible d’exporter les données du compte.'
              ),
      });
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      navigateTo('home');
    } catch (error) {
      setDataResult({
        ok: false,
        message:
          error instanceof Error
            ? error.message
            : getLocalizedText(
                language,
                'تعذر تسجيل الخروج.',
                'Could not sign out.',
                'Impossible de se déconnecter.'
              ),
      });
    }
  };

  const openRolePortal = () => {
    if (currentUser?.role === 'merchant') {
      navigateTo('merchant-dashboard');
    } else if (currentUser?.role === 'courier') {
      navigateTo('courier-dashboard');
    } else if (
      currentUser?.role === 'admin' ||
      currentUser?.role === 'super_admin' ||
      currentUser?.role === 'moderator'
    ) {
      navigateTo('admin');
    } else {
      navigateTo('account');
    }
  };

  const statusRow = (label: string, ok: boolean) => (
    <div className="flex items-center justify-between text-xs sm:text-sm py-1.5 border-b border-[#E2E7E4]/70 last:border-b-0">
      <span className="text-[#52635B]">{label}</span>
      <span className={`inline-flex items-center gap-1.5 font-semibold ${ok ? 'text-[#0B3B2C]' : 'text-red-700'}`}>
        {ok ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
        <span>
          {ok
            ? getLocalizedText(language, 'جاهز', 'Verified', 'Vérifié')
            : getLocalizedText(language, 'غير جاهز', 'Not ready', 'Non prêt')}
        </span>
      </span>
    </div>
  );

  const helpGuides: Record<HelpGuideRole, { label: string; steps: string[] }> = {
    customer: {
      label: getLocalizedText(language, 'الزبون', 'Customer', 'Client'),
      steps: [
        getLocalizedText(
          language,
          'تصفّح المنتجات والخدمات، واستعمل البحث والتصنيفات لفتح صفحة المنتج أو المتجر.',
          'Browse products and services, and use search or categories to open a listing or store.',
          'Parcourez les produits et services, puis utilisez la recherche ou les catégories pour ouvrir une fiche ou une boutique.'
        ),
        getLocalizedText(
          language,
          'أضف ما تريد إلى السلة، ثم أدخل عنوان التوصيل ورقم الهاتف وأكّد الطلب. الدفع للطلبات عند الاستلام.',
          'Add items to your cart, enter your delivery address and phone number, then confirm. Orders are paid on delivery.',
          'Ajoutez vos articles au panier, indiquez l’adresse et le téléphone, puis confirmez. Le paiement des commandes se fait à la livraison.'
        ),
        getLocalizedText(
          language,
          'تابع حالة الطلب من حسابك، وتواصل مع المتجر من الرسائل عند الحاجة.',
          'Track your order from your account and contact the store through messages if needed.',
          'Suivez votre commande depuis votre compte et contactez la boutique par messagerie si nécessaire.'
        ),
      ],
    },
    merchant: {
      label: getLocalizedText(language, 'التاجر', 'Merchant', 'Commerçant'),
      steps: [
        getLocalizedText(
          language,
          'أنشئ حساب تاجر، ثم أكمل بيانات المتجر وموقعه. قدّم المتجر للمراجعة قبل ظهوره للزبائن.',
          'Create a merchant account, complete your store details and location, then submit it for review before it appears to customers.',
          'Créez un compte commerçant, renseignez la boutique et son emplacement, puis envoyez-la pour validation avant sa visibilité.'
        ),
        getLocalizedText(
          language,
          'من لوحة التاجر أضف المنتجات أو الخدمات مع السعر والوصف والصورة والمخزون أو التوفر.',
          'From the merchant dashboard, add products or services with their price, description, image, and stock or availability.',
          'Depuis le tableau de bord, ajoutez des produits ou services avec leur prix, description, image et stock ou disponibilité.'
        ),
        getLocalizedText(
          language,
          'راجع الطلبات الواردة، حدّث حالتها، وتواصل مع الزبائن من لوحة الطلبات والرسائل.',
          'Review incoming orders, update their status, and contact customers from the orders and messages sections.',
          'Consultez les commandes, mettez leur statut à jour et contactez les clients depuis les sections commandes et messages.'
        ),
      ],
    },
    courier: {
      label: getLocalizedText(language, 'عامل التوصيل', 'Courier', 'Livreur'),
      steps: [
        getLocalizedText(
          language,
          'أنشئ حساب عامل توصيل، وحدد نوع المركبة وبلديتك. يمكنك مشاركة موقع GPS عند الموافقة لتسهيل التوصيل.',
          'Create a courier account and set your vehicle and commune. You can share your GPS location with your consent to help with delivery.',
          'Créez un compte livreur et renseignez votre véhicule et commune. Vous pouvez partager votre position GPS avec votre accord.'
        ),
        getLocalizedText(
          language,
          'ستظهر الطلبات المسندة إليك في لوحة التوصيل مع تفاصيل الاستلام وعنوان الزبون.',
          'Assigned orders appear in your courier dashboard with pickup details and the customer’s address.',
          'Les commandes qui vous sont assignées apparaissent dans le tableau de bord avec le lieu de retrait et l’adresse du client.'
        ),
        getLocalizedText(
          language,
          'حدّث حالة الطلب عند الاستلام ثم عند التسليم، وتابع مستحقات التوصيل من ملخص اللوحة.',
          'Update the order when it is picked up and delivered, and review delivery earnings in your dashboard summary.',
          'Mettez la commande à jour au retrait puis à la livraison, et consultez vos gains dans le résumé du tableau de bord.'
        ),
      ],
    },
  };

  const helpGuideTabs: Array<{
    role: HelpGuideRole;
    icon: React.ComponentType<{ className?: string }>;
    activeClassName: string;
    hoverClassName: string;
    iconClassName: string;
  }> = [
    {
      role: 'customer',
      icon: UserRound,
      activeClassName: 'bg-gradient-to-br from-[#0B3B2C] to-[#17664A] border-[#0B3B2C] text-white shadow-lg shadow-[#0B3B2C]/20',
      hoverClassName: 'hover:border-[#0B3B2C]/50 hover:bg-[#EBF3EF]',
      iconClassName: 'text-[#0B3B2C]',
    },
    {
      role: 'merchant',
      icon: StoreIcon,
      activeClassName: 'bg-gradient-to-br from-[#8E6B16] to-[#B58A2C] border-[#8E6B16] text-white shadow-lg shadow-[#8E6B16]/20',
      hoverClassName: 'hover:border-[#8E6B16]/50 hover:bg-[#FBF6E9]',
      iconClassName: 'text-[#8E6B16]',
    },
    {
      role: 'courier',
      icon: Truck,
      activeClassName: 'bg-gradient-to-br from-[#1D4E89] to-[#287A9B] border-[#1D4E89] text-white shadow-lg shadow-[#1D4E89]/20',
      hoverClassName: 'hover:border-[#1D4E89]/50 hover:bg-[#EDF5F9]',
      iconClassName: 'text-[#1D4E89]',
    },
  ];

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      <header className="rounded-2xl border border-[#E2E7E4] bg-white p-5 sm:p-7">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#111C17]">
          {getLocalizedText(language, 'الإعدادات', 'Settings', 'Paramètres')}
        </h1>
        <p className="mt-2 text-sm text-[#52635B]">
          {getLocalizedText(
            language,
            'أدر تفضيلاتك وبيانات حسابك من مكان واحد.',
            'Manage your preferences and account details in one place.',
            'Gérez vos préférences et les informations de votre compte au même endroit.'
          )}
        </p>
        <nav
          aria-label={getLocalizedText(language, 'أقسام الإعدادات', 'Settings sections', 'Sections des paramètres')}
          className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4"
        >
          {[
            {
              id: 'settings-personal',
              label: getLocalizedText(language, 'الحساب والملف الشخصي', 'Account & profile', 'Compte et profil'),
              icon: UserRound,
            },
            {
              id: 'settings-security',
              label: getLocalizedText(language, 'الأمان والخصوصية', 'Security & privacy', 'Sécurité et confidentialité'),
              icon: KeyRound,
            },
            {
              id: 'settings-notifications',
              label: getLocalizedText(language, 'الإشعارات', 'Notifications', 'Notifications'),
              icon: Bell,
            },
            {
              id: 'settings-addresses',
              label: getLocalizedText(language, 'عناوين التوصيل', 'Delivery addresses', 'Adresses de livraison'),
              icon: MapPin,
            },
            {
              id: 'settings-preferences',
              label: getLocalizedText(language, 'تفضيلات التسوق', 'Shopping preferences', 'Préférences d’achat'),
              icon: ShoppingBag,
            },
            {
              id: 'settings-help',
              label: getLocalizedText(language, 'المساعدة والدعم', 'Help & support', 'Aide et assistance'),
              icon: HelpCircle,
            },
            {
              id: 'settings-about',
              label: getLocalizedText(language, 'حول HANOUTI', 'About HANOUTI', 'À propos de HANOUTI'),
              icon: Info,
            },
            {
              id: 'settings-data',
              label: getLocalizedText(language, 'إدارة البيانات والخروج', 'Data & sign out', 'Données et déconnexion'),
              icon: Database,
            },
          ].map(({ id, label, icon: Icon }) => (
            <a
              key={id}
              href={`#${id}`}
              className="flex min-h-12 items-center gap-2 rounded-xl border border-[#E2E7E4] bg-[#FAFBF9] px-3 py-2 text-start text-xs font-semibold text-[#0B3B2C] transition-colors hover:border-[#C59B38]/60 hover:bg-[#EBF3EF] sm:text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B38]"
            >
              <Icon className="h-4 w-4 shrink-0 text-[#8E6B16]" aria-hidden="true" />
              <span>{label}</span>
            </a>
          ))}
        </nav>
      </header>

      {/* Role-based help guide */}
      <section
        id="settings-help"
        className="scroll-mt-24 bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex items-start gap-3">
          <HelpCircle className="w-5 h-5 mt-0.5 text-[#0B3B2C] shrink-0" />
          <div>
            <h2 className="text-base font-bold text-[#111C17]">
              {getLocalizedText(
                language,
                'المساعدة وطريقة استخدام الموقع',
                'Help & How the Site Works',
                'Aide et fonctionnement du site'
              )}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#52635B]">
              {getLocalizedText(
                language,
                'اختر نوع الاستخدام لقراءة الخطوات المناسبة. خدمات حانوتي متاحة في ولاية الشلف.',
                'Choose a role to read the relevant steps. HANOUTI currently serves Chlef Province.',
                'Choisissez un profil pour consulter les étapes. HANOUTI est actuellement disponible dans la wilaya de Chlef.'
              )}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {helpGuideTabs.map(({ role, icon: Icon, activeClassName, hoverClassName, iconClassName }) => (
            <button
              key={role}
              type="button"
              onClick={() => setHelpGuideRole(role)}
              aria-pressed={helpGuideRole === role}
              className={`group inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border text-sm font-semibold transition-all duration-200 hover:-translate-y-1 hover:shadow-md active:scale-[0.98] focus-visible:-translate-y-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B38] motion-reduce:transform-none motion-reduce:transition-none cursor-pointer ${
                helpGuideRole === role
                  ? activeClassName
                  : `bg-[#FAFBF9] border-[#E2E7E4] text-[#52635B] ${hoverClassName}`
              }`}
            >
              <Icon
                className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:rotate-6 group-active:scale-90 motion-reduce:transform-none motion-reduce:transition-none ${
                  helpGuideRole === role ? 'text-white' : iconClassName
                }`}
              />
              <span>{helpGuides[role].label}</span>
            </button>
          ))}
        </div>

        <ol className="space-y-3">
          {helpGuides[helpGuideRole].steps.map((step, index) => (
            <li
              key={`${helpGuideRole}-${index}`}
              className="flex items-start gap-3 p-3.5 rounded-xl bg-[#FAFBF9] border border-[#E2E7E4]"
            >
              <span className="w-6 h-6 rounded-full bg-[#EBF3EF] text-[#0B3B2C] text-xs font-bold inline-flex items-center justify-center shrink-0">
                {index + 1}
              </span>
              <p className="text-xs sm:text-sm text-[#111C17] leading-relaxed">{step}</p>
            </li>
          ))}
        </ol>

        <button
          type="button"
          onClick={() => navigateTo('complaints')}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#0B3B2C] hover:underline cursor-pointer"
        >
          <MessageCircle className="w-4 h-4" />
          <span>
            {getLocalizedText(
              language,
              'ما زلت تحتاج إلى مساعدة؟ تواصل معنا عبر الشكاوى',
              'Still need help? Contact us through Complaints',
              'Besoin d’aide ? Contactez-nous via les réclamations'
            )}
          </span>
        </button>
      </section>

      {/* Shopping preferences and accessibility */}
      <section
        id="settings-preferences"
        className="scroll-mt-24 bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <ShoppingBag className="w-5 h-5 text-[#0B3B2C]" />
          <h2 className="text-base font-bold text-[#111C17]">
            {getLocalizedText(language, 'تفضيلات التسوق وإمكانية الوصول', 'Shopping & accessibility preferences', 'Préférences d’achat et accessibilité')}
          </h2>
        </div>
        <fieldset>
          <legend className="inline-flex items-center gap-2 text-sm font-semibold text-[#111C17]">
            <Type className="w-4 h-4 text-[#0B3B2C]" />
            {getLocalizedText(language, 'حجم الخط وإمكانية الوصول', 'Text size & accessibility', 'Taille du texte et accessibilité')}
          </legend>
          <p className="mt-1 text-xs text-[#52635B]">
            {getLocalizedText(
              language,
              'يكبّر هذا الخيار النصوص وعناصر الواجهة على مستوى الموقع.',
              'This setting scales text and interface elements across the site.',
              'Ce réglage agrandit les textes et les éléments de l’interface sur tout le site.'
            )}
          </p>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
            {(
              [
                {
                  value: 'normal',
                  label: getLocalizedText(language, 'عادي', 'Default', 'Normal'),
                },
                {
                  value: 'large',
                  label: getLocalizedText(language, 'كبير', 'Large', 'Grand'),
                },
                {
                  value: 'largest',
                  label: getLocalizedText(language, 'أكبر', 'Largest', 'Très grand'),
                },
              ] as const
            ).map(({ value, label }) => (
              <label
                key={value}
                className="flex items-center gap-2 rounded-xl border border-[#E2E7E4] bg-[#FAFBF9] px-3 py-2.5 text-sm text-[#111C17] cursor-pointer"
              >
                <input
                  type="radio"
                  name="settings-font-size"
                  value={value}
                  checked={settings.fontSize === value}
                  onChange={() => updateSettings({ fontSize: value })}
                  className="h-4 w-4 accent-[#0B3B2C]"
                />
                <span>{label}</span>
              </label>
            ))}
          </div>
        </fieldset>
      </section>

      {/* Default Location */}
      <section className="bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-4">
        <h2 className="text-base font-bold text-[#111C17]">
          {getLocalizedText(language, 'موقع التصفح الافتراضي', 'Default browsing location', 'Emplacement de navigation par défaut')}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {getLocalizedText(language, 'الولاية', 'Province', 'Wilaya')}
            </label>
            <select
              value={settings.defaultWilaya}
              onChange={(e) => updateSettings({ defaultWilaya: e.target.value })}
              className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm bg-white"
            >
              {WILAYAS.map((w) => (
                <option key={w.id} value={w.nameAr}>
                  {getLocalizedText(language, w.nameAr, w.nameEn, w.nameFr)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1.5">
              {getLocalizedText(language, 'البلدية', 'Commune', 'Commune')}
            </label>
            <select
              value={settings.defaultCommune}
              onChange={(e) => updateSettings({ defaultCommune: e.target.value })}
              className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm bg-white"
            >
              {CHLEF_COMMUNES.map((c) => (
                <option key={c.id} value={c.nameAr}>
                  {getLocalizedText(language, c.nameAr, c.nameEn, c.nameFr)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </section>

      {/* Personal information */}
      {currentUser && (
        <form
          id="settings-personal"
          onSubmit={(e) => void handleSaveProfile(e)}
          className="scroll-mt-24 bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div>
            <h2 className="text-base font-bold text-[#111C17]">
              {getLocalizedText(language, 'الحساب والملف الشخصي', 'Account & profile', 'Compte et profil')}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#52635B]">
              {getLocalizedText(
                language,
                'عدّل الاسم ورقم الهاتف المرتبطين بملف حسابك.',
                'Update the name and phone number on your account profile.',
                'Modifiez le nom et le numéro de téléphone associés à votre profil.'
              )}
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="settings-full-name" className="block text-xs font-semibold mb-1.5">
                {getLocalizedText(language, 'الاسم الكامل', 'Full name', 'Nom complet')}
              </label>
              <input
                id="settings-full-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm"
              />
            </div>
            <div>
              <label htmlFor="settings-phone" className="block text-xs font-semibold mb-1.5">
                {getLocalizedText(language, 'رقم الهاتف', 'Phone number', 'Téléphone')}
              </label>
              <input
                id="settings-phone"
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm font-mono-tabular"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="settings-email" className="block text-xs font-semibold mb-1.5">
                {getLocalizedText(language, 'البريد الإلكتروني', 'Email address', 'Adresse e-mail')}
              </label>
              <input
                id="settings-email"
                type="email"
                readOnly
                value={currentUser.email}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] bg-[#FAFBF9] text-sm text-[#52635B]"
              />
              <p className="mt-1 text-xs text-[#52635B]">
                {getLocalizedText(
                  language,
                  'لا يمكن تغيير البريد من هذه الصفحة؛ فهو معرّف تسجيل الدخول.',
                  'The sign-in email cannot be changed from this page.',
                  'L’adresse de connexion ne peut pas être modifiée depuis cette page.'
                )}
              </p>
            </div>
          </div>
          <button
            type="submit"
            disabled={savingProfile}
            className="px-5 py-2.5 rounded-lg bg-[#0B3B2C] text-white text-xs sm:text-sm font-semibold disabled:opacity-60 cursor-pointer"
          >
            {savingProfile
              ? getLocalizedText(language, 'جارٍ الحفظ...', 'Saving...', 'Enregistrement...')
              : getLocalizedText(language, 'حفظ التغييرات', 'Save changes', 'Enregistrer')}
          </button>
          {profileResult && (
            <p
              role={profileResult.ok ? 'status' : 'alert'}
              className={`text-sm ${profileResult.ok ? 'text-[#0B3B2C]' : 'text-red-700'}`}
            >
              {profileResult.message}
            </p>
          )}
        </form>
      )}
      {!currentUser && (
        <section
          id="settings-personal"
          className="scroll-mt-24 bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-3"
        >
          <h2 className="text-base font-bold text-[#111C17]">
            {getLocalizedText(language, 'الحساب والملف الشخصي', 'Account & profile', 'Compte et profil')}
          </h2>
          <p className="text-sm text-[#52635B]">
            {getLocalizedText(language, 'سجّل الدخول لعرض بياناتك الشخصية وتعديلها.', 'Sign in to view and edit your personal details.', 'Connectez-vous pour consulter et modifier vos informations personnelles.')}
          </p>
          <button
            type="button"
            onClick={() => navigateTo('account')}
            className="px-4 py-2.5 rounded-lg bg-[#0B3B2C] text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            {getLocalizedText(language, 'الانتقال إلى الحساب', 'Go to account', 'Accéder au compte')}
          </button>
        </section>
      )}

      {currentUser?.role === 'customer' && (
        <section
          id="settings-addresses"
          className="scroll-mt-24 bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-start gap-3">
            <MapPin className="w-5 h-5 mt-0.5 text-[#0B3B2C] shrink-0" />
            <div className="min-w-0">
              <h2 className="text-base font-bold text-[#111C17]">
                {getLocalizedText(language, 'عنوان التوصيل المحفوظ', 'Saved delivery address', 'Adresse de livraison enregistrée')}
              </h2>
              <p className="mt-1 text-sm text-[#111C17]">
                {currentUser.savedAddress ||
                  getLocalizedText(
                    language,
                    'لم تحفظ عنواناً بعد.',
                    'No saved address yet.',
                    'Aucune adresse enregistrée.'
                  )}
              </p>
              <p className="mt-1 text-xs text-[#52635B]">
                {[currentUser.commune, currentUser.wilaya].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
          <p className="text-xs sm:text-sm text-[#52635B]">
            {getLocalizedText(
              language,
              'يتيح الحساب حالياً موقع توصيل محفوظاً واحداً. إدارة العنوان والخريطة متاحة في صفحة الحساب.',
              'Your account currently supports one saved delivery location. Manage its address and map in your account.',
              'Votre compte permet actuellement un seul lieu de livraison enregistré. Gérez son adresse et sa carte depuis votre compte.'
            )}
          </p>
          <button
            type="button"
            onClick={() => navigateTo('account')}
            className="px-4 py-2.5 rounded-lg border border-[#E2E7E4] bg-[#FAFBF9] text-xs sm:text-sm font-semibold text-[#0B3B2C] hover:bg-[#EBF3EF] cursor-pointer"
          >
            {getLocalizedText(language, 'إدارة العنوان في الحساب', 'Manage address in account', 'Gérer l’adresse dans le compte')}
          </button>
        </section>
      )}
      {currentUser?.role !== 'customer' && (
        <section
          id="settings-addresses"
          className="scroll-mt-24 bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center gap-2">
            <MapPin className="w-5 h-5 text-[#0B3B2C] shrink-0" />
            <h2 className="text-base font-bold text-[#111C17]">
              {getLocalizedText(language, 'عناوين التوصيل', 'Delivery addresses', 'Adresses de livraison')}
            </h2>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[#52635B]">
              {currentUser
                ? getLocalizedText(
                    language,
                    'إعدادات الموقع الخاصة بدورك تُدار من لوحة الحساب المخصصة له.',
                    'Location settings for your role are managed in its dedicated dashboard.',
                    'Les paramètres de localisation de votre rôle se gèrent depuis son tableau de bord.'
                  )
                : getLocalizedText(
                    language,
                    'سجّل الدخول لإدارة موقع التوصيل المحفوظ.',
                    'Sign in to manage a saved delivery address.',
                    'Connectez-vous pour gérer une adresse de livraison.'
                  )}
            </p>
            <button
              type="button"
              onClick={openRolePortal}
              className="px-4 py-2.5 rounded-lg border border-[#E2E7E4] bg-[#FAFBF9] text-xs sm:text-sm font-semibold text-[#0B3B2C] hover:bg-[#EBF3EF] cursor-pointer"
            >
              {getLocalizedText(language, 'فتح الحساب أو اللوحة', 'Open account or dashboard', 'Ouvrir le compte ou le tableau de bord')}
            </button>
          </div>
        </section>
      )}

      {/* Notification preferences */}
      <section
        id="settings-notifications"
        className="scroll-mt-24 bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Bell className="w-5 h-5 text-[#0B3B2C]" />
          <h2 className="text-base font-bold text-[#111C17]">
            {getLocalizedText(language, 'تفضيلات الإشعارات', 'Notification preferences', 'Préférences de notification')}
          </h2>
        </div>
        <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
          <span className="text-sm text-[#111C17]">
            {getLocalizedText(language, 'تنبيهات تحديث حالة الطلبات', 'Order status alerts', 'Alertes de statut des commandes')}
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={settings.orderUpdatesAlerts}
            onChange={(e) => updateSettings({ orderUpdatesAlerts: e.target.checked })}
            aria-label={getLocalizedText(language, 'تنبيهات تحديث حالة الطلبات', 'Order status alerts', 'Alertes de statut des commandes')}
            className="h-5 w-5 accent-[#0B3B2C] shrink-0 cursor-pointer"
          />
        </label>
        <label className="flex items-center justify-between gap-4 py-2 cursor-pointer border-t border-[#E2E7E4]">
          <span className="text-sm text-[#111C17]">
            {getLocalizedText(language, 'تنبيهات رسائل التجار', 'Merchant message alerts', 'Alertes de messages des commerçants')}
          </span>
          <input
            type="checkbox"
            role="switch"
            checked={settings.merchantMessageAlerts}
            onChange={(e) => updateSettings({ merchantMessageAlerts: e.target.checked })}
            aria-label={getLocalizedText(language, 'تنبيهات رسائل التجار', 'Merchant message alerts', 'Alertes de messages des commerçants')}
            className="h-5 w-5 accent-[#0B3B2C] shrink-0 cursor-pointer"
          />
        </label>
        <p className="rounded-xl bg-[#FAFBF9] p-3 text-xs leading-relaxed text-[#52635B]">
          {getLocalizedText(
            language,
          'تتحكم هذه الخيارات في التنبيهات الفورية للطلبات والرسائل؛ تبقى الإشعارات محفوظة في مركز الإشعارات، وتظل تنبيهات النظام والشكاوى كما هي. تُحفظ التفضيلات على هذا الجهاز لكل حساب.',
          'These options control transient order and message alerts; notifications remain in the Notifications center, while system and complaint alerts keep their existing behavior. Preferences are saved on this device for each account.',
          'Ces options contrôlent les alertes temporaires de commandes et de messages ; les notifications restent dans le centre, tandis que les alertes système et de réclamation gardent leur fonctionnement. Les préférences sont enregistrées sur cet appareil pour chaque compte.'
          )}
        </p>
      </section>

      {/* Security and privacy */}
      <section
        id="settings-security"
        className="scroll-mt-24 bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <KeyRound className="w-5 h-5 text-[#0B3B2C]" />
          <h2 className="text-base font-bold text-[#111C17]">
            {getLocalizedText(language, 'الأمان والخصوصية', 'Security & privacy', 'Sécurité et confidentialité')}
          </h2>
        </div>
        {currentUser ? (
          <>
            <p className="text-sm text-[#52635B]">
              {getLocalizedText(
                language,
                'أرسل رابطاً آمناً إلى بريد حسابك لتعيين كلمة مرور جديدة.',
                'Send a secure link to your account email to set a new password.',
                'Recevez un lien sécurisé par e-mail pour définir un nouveau mot de passe.'
              )}
            </p>
            <button
              type="button"
              onClick={() => void handlePasswordReset()}
              disabled={sendingResetLink}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B3B2C] text-white text-xs sm:text-sm font-semibold disabled:opacity-60 cursor-pointer"
            >
              {sendingResetLink
                ? getLocalizedText(language, 'جارٍ الإرسال...', 'Sending...', 'Envoi...')
                : getLocalizedText(language, 'إرسال رابط تغيير كلمة المرور', 'Send password reset link', 'Envoyer le lien de réinitialisation')}
            </button>
            {securityResult && (
              <p
                role={securityResult.ok ? 'status' : 'alert'}
                className={`text-sm ${securityResult.ok ? 'text-[#0B3B2C]' : 'text-red-700'}`}
              >
                {securityResult.message}
              </p>
            )}
          </>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-[#52635B]">
              {getLocalizedText(language, 'سجّل الدخول لإدارة أمان حسابك.', 'Sign in to manage account security.', 'Connectez-vous pour gérer la sécurité du compte.')}
            </p>
            <button
              type="button"
              onClick={() => navigateTo('account')}
              className="px-4 py-2 rounded-lg border border-[#E2E7E4] text-xs sm:text-sm font-semibold text-[#0B3B2C] cursor-pointer"
            >
              {getLocalizedText(language, 'الانتقال إلى الحساب', 'Go to account', 'Accéder au compte')}
            </button>
          </div>
        )}
        <p className="border-t border-[#E2E7E4] pt-3 text-xs leading-relaxed text-[#52635B]">
          {getLocalizedText(
            language,
            'يظل موقع التوصيل المحفوظ خاصاً بحسابك؛ يمكنك مراجعته وإلغاء حفظ إحداثيات GPS من صفحة الحساب.',
            'Your saved delivery location remains private to your account; review it or clear its GPS coordinates from the account page.',
            'Votre lieu de livraison reste privé ; consultez-le ou supprimez ses coordonnées GPS depuis la page du compte.'
          )}
        </p>
      </section>

      <section
        id="settings-about"
        className="scroll-mt-24 overflow-hidden rounded-2xl border border-[#E2E7E4] bg-white"
      >
        <div className="border-b border-[#E2E7E4] bg-gradient-to-r from-[#0B3B2C] to-[#17664A] px-5 py-5 text-white sm:px-6">
          <div className="flex items-center gap-2">
            <Info className="h-5 w-5 text-[#D4AF37]" />
            <h2 className="text-base font-bold">
              {getLocalizedText(language, 'حول HANOUTI', 'About HANOUTI', 'À propos de HANOUTI')}
            </h2>
          </div>
          <p className="mt-3 text-lg font-bold text-[#D4AF37]">{BRAND_NAME}</p>
        </div>
        <div className="space-y-2 p-5 text-sm text-[#52635B] sm:p-6">
          <p>
            {getLocalizedText(
              language,
              'منصة محلية تجمع المتاجر والمنتجات والخدمات وطلبات التوصيل في مكان واحد.',
              'A local platform bringing stores, products, services, and delivery orders together.',
              'Une plateforme locale qui réunit commerces, produits, services et commandes livrées.'
            )}
          </p>
          <p className="text-xs">
            {getLocalizedText(
              language,
              'الخدمة متاحة حالياً في ولاية الشلف، الجزائر.',
              'Currently serving Chlef Province, Algeria.',
              'Service actuellement disponible dans la wilaya de Chlef, Algérie.'
            )}
          </p>
        </div>
      </section>

      <section
        id="settings-data"
        className="scroll-mt-24 bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-4"
      >
        <div className="flex items-center gap-2">
          <Database className="w-5 h-5 text-[#0B3B2C]" />
          <h2 className="text-base font-bold text-[#111C17]">
            {getLocalizedText(language, 'إدارة البيانات وتسجيل الخروج', 'Data management & sign out', 'Gestion des données et déconnexion')}
          </h2>
        </div>
        <p className="text-sm leading-relaxed text-[#52635B]">
          {getLocalizedText(
            language,
            'يمكنك تنزيل نسخة من بيانات حسابك المتاحة في التطبيق أو إدارة بيانات الحساب وموقعك من صفحة الحساب.',
            'Download a copy of the account data available in the app, or manage your profile and saved location from your account.',
            'Téléchargez une copie des données de compte disponibles dans l’application ou gérez votre profil et votre position enregistrée depuis votre compte.'
          )}
        </p>
        <div className="flex flex-wrap gap-2">
          {currentUser ? (
            <>
              <button
                type="button"
                onClick={handleExportData}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0B3B2C] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#082D21] sm:text-sm"
              >
                <Database className="h-4 w-4 text-[#D4AF37]" />
                {getLocalizedText(language, 'تنزيل بيانات الحساب', 'Download account data', 'Télécharger les données')}
              </button>
              <button
                type="button"
                onClick={() => navigateTo('account')}
                className="rounded-lg border border-[#E2E7E4] bg-[#FAFBF9] px-4 py-2.5 text-xs font-semibold text-[#0B3B2C] hover:bg-[#EBF3EF] sm:text-sm"
              >
                {getLocalizedText(language, 'إدارة بيانات الحساب', 'Manage account data', 'Gérer le compte')}
              </button>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-2 rounded-lg border border-red-200 px-4 py-2.5 text-xs font-semibold text-red-700 hover:bg-red-50 sm:text-sm"
              >
                <LogOut className="h-4 w-4" />
                {getLocalizedText(language, 'تسجيل الخروج', 'Sign out', 'Se déconnecter')}
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={() => navigateTo('account')}
              className="rounded-lg bg-[#0B3B2C] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#082D21] sm:text-sm"
            >
              {getLocalizedText(language, 'تسجيل الدخول', 'Sign in', 'Se connecter')}
            </button>
          )}
        </div>
        {dataResult && (
          <p
            role={dataResult.ok ? 'status' : 'alert'}
            className={`text-sm ${dataResult.ok ? 'text-[#0B3B2C]' : 'text-red-700'}`}
          >
            {dataResult.message}
          </p>
        )}
        <p className="border-t border-[#E2E7E4] pt-3 text-xs leading-relaxed text-[#52635B]">
          {getLocalizedText(
            language,
            'ملف التنزيل يضم بيانات الملف الشخصي والتفضيلات والإشعارات والتقييمات والطلبات الشخصية المحمّلة لحساب العميل.',
            'The download contains profile details, preferences, notifications, reviews, and loaded personal orders for customer accounts.',
            'Le fichier contient le profil, les préférences, les notifications, les avis et les commandes personnelles chargées pour les comptes clients.'
          )}
        </p>
      </section>

      {/* Live Supabase Connection Verification */}
      <section className="bg-[#FAFBF9] border border-[#E2E7E4] rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-[#0B3B2C]" />
            <h2 className="text-base font-bold text-[#111C17]">
              {getLocalizedText(language, 'حالة اتصال البيانات', 'Data connection status', 'État de la connexion aux données')}
            </h2>
          </div>
          <button
            type="button"
            disabled={testing}
            onClick={() => void handleVerifyConnection()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E7E4] bg-white hover:bg-[#EBF3EF] text-xs font-semibold text-[#0B3B2C] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
            <span>
              {getLocalizedText(
                language,
                'اختبار الاتصال الآن',
                'Test connection now',
                'Tester la connexion'
              )}
            </span>
          </button>
        </div>

        <div className="bg-white border border-[#E2E7E4] rounded-xl p-4">
          {statusRow(
            getLocalizedText(
              language,
              'متغيرات البيئة (VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY)',
              'Environment variables (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY)',
              'Variables d’environnement (VITE_SUPABASE_URL et VITE_SUPABASE_ANON_KEY)'
            ),
            supabaseStatus.configured
          )}
          {statusRow(
            getLocalizedText(
              language,
              'الوصول إلى خادم Supabase',
              'Supabase API reachable',
              'API Supabase accessible'
            ),
            supabaseStatus.reachable
          )}
          {statusRow(
            getLocalizedText(
              language,
              'جاهزية مخطط PostgreSQL',
              'PostgreSQL schema ready',
              'Schéma PostgreSQL prêt'
            ),
            supabaseStatus.schemaReady
          )}
        </div>

        {supabaseStatus.urlHost && (
          <p className="text-xs font-mono-tabular text-[#52635B]">
            Host: {supabaseStatus.urlHost}
          </p>
        )}

        {supabaseStatus.error && (
          <p className="text-xs sm:text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg p-3">
            {supabaseStatus.error}
          </p>
        )}
      </section>
    </main>
  );
};
