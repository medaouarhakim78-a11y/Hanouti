import React, { useEffect, useState } from 'react';
import { CheckCircle2, Database, Globe, RefreshCw, XCircle } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { CHLEF_COMMUNES, getLocalizedText, WILAYAS } from '../i18n/translations';

export const SettingsView: React.FC = () => {
  const {
    language,
    setLanguage,
    t,
    settings,
    updateSettings,
    currentUser,
    updateProfile,
    supabaseStatus,
    recheckSupabaseConnection,
  } = useMarketplace();

  const [fullName, setFullName] = useState(currentUser?.fullName ?? '');
  const [phone, setPhone] = useState(currentUser?.phone ?? '');
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    setFullName(currentUser?.fullName ?? '');
    setPhone(currentUser?.phone ?? '');
  }, [currentUser]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateProfile({ fullName, phone });
  };

  const handleVerifyConnection = async () => {
    setTesting(true);
    await recheckSupabaseConnection();
    setTesting(false);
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

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-6">
      <h1 className="text-2xl sm:text-3xl font-bold text-[#111C17]">{t.settingsTitle}</h1>

      {/* Language & Direction */}
      <section className="bg-white border border-[#E2E7E4] rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Globe className="w-5 h-5 text-[#0B3B2C]" />
          <h2 className="text-base font-bold text-[#111C17]">{t.languageSetting}</h2>
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => setLanguage('ar')}
            className={`px-5 py-2.5 rounded-lg text-sm font-semibold border cursor-pointer ${
              language === 'ar'
                ? 'bg-[#0B3B2C] text-white border-[#0B3B2C]'
                : 'bg-[#FAFBF9] text-[#111C17] border-[#E2E7E4]'
            }`}
          >
            العربية (RTL)
          </button>
          <button
            type="button"
            onClick={() => setLanguage('fr')}
            className={`px-5 py-2.5 rounded-lg text-sm font-semibold border cursor-pointer ${
              language === 'fr'
                ? 'bg-[#0B3B2C] text-white border-[#0B3B2C]'
                : 'bg-[#FAFBF9] text-[#111C17] border-[#E2E7E4]'
            }`}
          >
            Français (LTR)
          </button>
          <button
            type="button"
            onClick={() => setLanguage('en')}
            className={`px-5 py-2.5 rounded-lg text-sm font-semibold border cursor-pointer ${
              language === 'en'
                ? 'bg-[#0B3B2C] text-white border-[#0B3B2C]'
                : 'bg-[#FAFBF9] text-[#111C17] border-[#E2E7E4]'
            }`}
          >
            English (LTR)
          </button>
        </div>
      </section>

      {/* Default Location */}
      <section className="bg-white border border-[#E2E7E4] rounded-2xl p-6 space-y-4">
        <h2 className="text-base font-bold text-[#111C17]">{t.defaultLocation}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold mb-1.5">{t.wilaya}</label>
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
            <label className="block text-xs font-semibold mb-1.5">{t.commune}</label>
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

      {/* Profile quick update */}
      {currentUser && (
        <form
          onSubmit={(e) => void handleSaveProfile(e)}
          className="bg-white border border-[#E2E7E4] rounded-2xl p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-[#111C17]">{currentUser.email}</h2>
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
          <button
            type="submit"
            className="px-5 py-2.5 rounded-lg bg-[#0B3B2C] text-white text-xs sm:text-sm font-semibold cursor-pointer"
          >
            {language === 'ar' ? 'حفظ التغييرات' : 'Save Profile'}
          </button>
        </form>
      )}

      {/* Alerts */}
      <section className="bg-white border border-[#E2E7E4] rounded-2xl p-6 space-y-3">
        <h2 className="text-base font-bold text-[#111C17]">{t.notificationsSetting}</h2>
        <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
          <span className="text-sm text-[#111C17]">
            {language === 'ar' ? 'إشعارات تحديث حالة الطلبات' : 'Order status update alerts'}
          </span>
          <input
            type="checkbox"
            checked={settings.orderUpdatesAlerts}
            onChange={(e) => updateSettings({ orderUpdatesAlerts: e.target.checked })}
            className="w-4 h-4 accent-[#0B3B2C]"
          />
        </label>
        <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
          <span className="text-sm text-[#111C17]">
            {language === 'ar' ? 'تنبيهات رسائل التجار المباشرة' : 'Direct merchant message alerts'}
          </span>
          <input
            type="checkbox"
            checked={settings.merchantMessageAlerts}
            onChange={(e) => updateSettings({ merchantMessageAlerts: e.target.checked })}
            className="w-4 h-4 accent-[#0B3B2C]"
          />
        </label>
      </section>

      {/* Live Supabase Connection Verification */}
      <section className="bg-[#FAFBF9] border border-[#E2E7E4] rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-[#0B3B2C]" />
            <h2 className="text-base font-bold text-[#111C17]">{t.dataStorageTitle}</h2>
          </div>
          <button
            type="button"
            disabled={testing}
            onClick={() => void handleVerifyConnection()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E7E4] bg-white hover:bg-[#EBF3EF] text-xs font-semibold text-[#0B3B2C] cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${testing ? 'animate-spin' : ''}`} />
            <span>{language === 'ar' ? 'اختبار الاتصال الآن' : 'Test Supabase Connection'}</span>
          </button>
        </div>

        <div className="bg-white border border-[#E2E7E4] rounded-xl p-4">
          {statusRow(
            language === 'ar'
              ? 'متغيرات البيئة (VITE_SUPABASE_URL و VITE_SUPABASE_ANON_KEY)'
              : 'Environment variables (VITE_SUPABASE_URL & VITE_SUPABASE_ANON_KEY)',
            supabaseStatus.configured
          )}
          {statusRow(
            language === 'ar' ? 'الوصول إلى خادم Supabase' : 'Supabase API Reachable',
            supabaseStatus.reachable
          )}
          {statusRow(
            language === 'ar' ? 'جداول قاعدة البيانات (schema.sql)' : 'PostgreSQL Schema Ready',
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
