import React from 'react';
import { useMarketplace } from '../context/MarketplaceContext';
import { BRAND_NAME, getLocalizedText } from '../i18n/translations';
import { canAccessModerationDashboard } from '../utils/admin';

export const Footer: React.FC = () => {
  const { language, t, currentUser, navigateTo } = useMarketplace();
  const canOpenAdmin = canAccessModerationDashboard(currentUser);

  return (
    <footer className="bg-[#0B3B2C] text-white border-t border-[#082D21] mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-12 gap-8">
        <div className="md:col-span-6 space-y-3">
          <div className="text-lg font-bold tracking-tight text-white">{BRAND_NAME}</div>
          <p className="text-sm font-semibold text-[#D4AF37]">{t.slogan}</p>
          <p className="text-sm text-white/80 max-w-md leading-relaxed">{t.footerAbout}</p>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h3 className="text-sm font-bold text-[#D4AF37]">{t.footerLinks}</h3>
          <ul className="space-y-2 text-sm text-white/85">
            <li>
              <button
                type="button"
                onClick={() => navigateTo('home')}
                className="hover:text-white hover:underline underline-offset-4 cursor-pointer"
              >
                {t.backToHome}
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigateTo('account')}
                className="hover:text-white hover:underline underline-offset-4 cursor-pointer"
              >
                {t.accountHub}
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigateTo('messages')}
                className="hover:text-white hover:underline underline-offset-4 cursor-pointer"
              >
                {t.openMessages}
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigateTo('find')}
                className="hover:text-white hover:underline underline-offset-4 cursor-pointer"
              >
                HANOUTI FIND
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigateTo('favorites')}
                className="hover:text-white hover:underline underline-offset-4 cursor-pointer"
              >
                {t.menuFavorites}
              </button>
            </li>
          </ul>
        </div>

        <div className="md:col-span-3 space-y-3">
          <h3 className="text-sm font-bold text-[#D4AF37]">{t.footerPortals}</h3>
          <ul className="space-y-2 text-sm text-white/85">
            <li>
              <button
                type="button"
                onClick={() => navigateTo('merchant-dashboard')}
                className="hover:text-white hover:underline underline-offset-4 cursor-pointer"
              >
                {t.openMerchantDashboard}
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigateTo('complaints')}
                className="hover:text-white hover:underline underline-offset-4 cursor-pointer"
              >
                {t.headerComplaint}
              </button>
            </li>
            <li>
              <button
                type="button"
                onClick={() => navigateTo('settings')}
                className="hover:text-white hover:underline underline-offset-4 cursor-pointer"
              >
                {t.headerSettings}
              </button>
            </li>
            {canOpenAdmin && (
              <li>
                <button
                  type="button"
                  onClick={() => navigateTo('admin')}
                  className="hover:text-white hover:underline underline-offset-4 cursor-pointer"
                >
                  {t.openAdminDashboard}
                </button>
              </li>
            )}
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <p className="px-4 pt-4 text-center text-sm font-semibold text-[#D4AF37]">
          {getLocalizedText(
            language,
            'سوق محلي يربط متاجر الشلف بالزبائن. — نسخة تجريبية، سيفتح الموقع قريبًا.',
            'A local marketplace connecting Chlef stores with customers. — Demo version; the website will open soon.',
            'Un marché local reliant les boutiques de Chlef aux clients. — Version de démonstration ; ouverture du site prochainement.'
          )}
        </p>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-white/70">
          <span>{t.copyright}</span>
          <span>
            {language === 'ar'
              ? 'الشلف، الجزائر'
              : language === 'fr'
                ? 'Chlef, Algérie'
                : 'Chlef, Algeria'}
          </span>
        </div>
      </div>
    </footer>
  );
};
