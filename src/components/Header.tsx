import React from 'react';
import { Bell, Globe, Mail, Settings, ShoppingCart, User } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { BRAND_NAME } from '../i18n/translations';

export const Header: React.FC = () => {
  const {
    language,
    t,
    toggleLanguage,
    activePage,
    navigateTo,
    cartCount,
    setIsCartOpen,
    currentUser,
    unreadNotificationsCount,
    unreadMessagesCount,
  } = useMarketplace();

  const iconBtnClass = (isActive: boolean) =>
    `relative inline-flex items-center justify-center h-10 min-w-10 px-2.5 rounded-lg border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B3B2C] cursor-pointer ${
      isActive
        ? 'bg-[#0B3B2C] text-white border-[#0B3B2C]'
        : 'bg-white text-[#111C17] border-[#E2E7E4] hover:border-[#0B3B2C]/40 hover:bg-[#EBF3EF]/60'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#E2E7E4]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Brand Logo Zone */}
        <button
          type="button"
          onClick={() => navigateTo('home')}
          className="inline-flex items-center gap-2.5 text-start whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B3B2C] rounded-lg py-1"
          aria-label={BRAND_NAME}
        >
          <span className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[#0B3B2C] text-[#D4AF37] shrink-0">
            <svg
              viewBox="0 0 32 32"
              className="w-5 h-5"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M6 12L16 5L26 12V25C26 25.5523 25.5523 26 25 26H7C6.44772 26 6 25.5523 6 25V12Z"
                stroke="currentColor"
                strokeWidth="2"
              />
              <path
                d="M12 26V17H20V26"
                stroke="#FFFFFF"
                strokeWidth="2"
              />
              <circle cx="16" cy="11.5" r="1.75" fill="currentColor" />
            </svg>
          </span>
          <span className="text-base sm:text-lg font-bold tracking-tight text-[#0B3B2C] whitespace-nowrap shrink-0">
            {BRAND_NAME}
          </span>
        </button>

        {/* Compact Icon Actions Only (Settings, Language AR/FR, Account, Cart, Complaint) */}
        <nav
          aria-label={
            language === 'ar'
              ? 'أدوات الرأس السريعة'
              : language === 'fr'
                ? 'Actions rapides'
                : 'Header Quick Actions'
          }
          className="flex items-center gap-2 shrink-0"
        >
          {/* 1. Settings */}
          <button
            type="button"
            onClick={() => navigateTo('settings')}
            className={iconBtnClass(activePage === 'settings')}
            title={t.headerSettings}
            aria-label={t.headerSettings}
          >
            <Settings className="w-[18px] h-[18px]" />
          </button>

          {/* 2. Language switch AR / FR */}
          <button
            type="button"
            onClick={toggleLanguage}
            className={`${iconBtnClass(false)} gap-1.5`}
            title={t.headerLang}
            aria-label={t.headerLang}
          >
            <Globe className="w-[18px] h-[18px] text-[#0B3B2C]" />
            <span className="text-xs font-semibold font-mono-tabular whitespace-nowrap">
              {language === 'ar' ? 'FR' : 'AR'}
            </span>
          </button>

          {/* Notifications Center */}
          <button
            type="button"
            onClick={() => navigateTo('notifications')}
            className={iconBtnClass(activePage === 'notifications')}
            title={t.notificationsCenter}
            aria-label={t.notificationsCenter}
          >
            <Bell className="w-[18px] h-[18px]" />
            {unreadNotificationsCount > 0 && (
              <span
                aria-label={`${unreadNotificationsCount}`}
                className="absolute -top-1 -end-1 min-w-4 h-4 px-1 rounded-full bg-[#C59B38] text-[#111C17] text-[10px] font-bold font-mono-tabular inline-flex items-center justify-center"
              >
                {unreadNotificationsCount}
              </span>
            )}
          </button>

          {/* Account & Portals */}
          <button
            type="button"
            onClick={() => navigateTo('account')}
            className={iconBtnClass(
              activePage === 'account' ||
                activePage === 'merchant-dashboard' ||
                activePage === 'courier-dashboard' ||
                activePage === 'admin' ||
                activePage === 'messages'
            )}
            title={t.headerAccount}
            aria-label={t.headerAccount}
          >
            <User className="w-[18px] h-[18px]" />
            {currentUser && (
              <span className="hidden sm:inline-block ms-1.5 text-xs font-medium max-w-[90px] truncate">
                {currentUser.fullName.split(' ')[0]}
              </span>
            )}
            {unreadMessagesCount > 0 && (
              <span
                aria-label={`${unreadMessagesCount}`}
                className="absolute -top-1 -end-1 min-w-4 h-4 px-1 rounded-full bg-[#0B3B2C] text-white border border-white text-[10px] font-bold font-mono-tabular inline-flex items-center justify-center"
              >
                {unreadMessagesCount}
              </span>
            )}
          </button>

          {/* 4. Shopping cart */}
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className={iconBtnClass(false)}
            title={t.headerCart}
            aria-label={t.headerCart}
          >
            <ShoppingCart className="w-[18px] h-[18px]" />
            {cartCount > 0 && (
              <span className="ms-1.5 inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-md bg-[#C59B38] text-[#111C17] text-[11px] font-bold font-mono-tabular">
                {cartCount}
              </span>
            )}
          </button>

          {/* 5. Submit a complaint */}
          <button
            type="button"
            onClick={() => navigateTo('complaints')}
            className={iconBtnClass(activePage === 'complaints')}
            title={t.headerComplaint}
            aria-label={t.headerComplaint}
          >
            <Mail className="w-[18px] h-[18px]" />
          </button>
        </nav>
      </div>
    </header>
  );
};
