import React, { useEffect, useRef, useState } from 'react';
import {
  Bell,
  Bike,
  ClipboardList,
  Coins,
  ChevronDown,
  Globe,
  Heart,
  Home,
  LifeBuoy,
  Map,
  Menu,
  MapPin,
  Moon,
  Search,
  Settings,
  ShoppingCart,
  Store,
  Tag,
  Tags,
  Sun,
  User,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { BRAND_NAME, getLocalizedText } from '../i18n/translations';

export const Header: React.FC = () => {
  const {
    language,
    t,
    toggleLanguage,
    activePage,
    navigateTo,
    localSearchQuery,
    setLocalSearchQuery,
    resetCatalogFilters,
    cartCount,
    setIsCartOpen,
    currentUser,
    unreadNotificationsCount,
    unreadMessagesCount,
    favoriteListingIds,
    darkMode,
    setDarkMode,
  } = useMarketplace();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuCloseRef = useRef<HTMLButtonElement>(null);

  const iconBtnClass = (isActive: boolean, colorClass: string) =>
    `relative inline-flex items-center justify-center h-9 min-w-9 px-1.5 sm:h-10 sm:min-w-10 sm:px-2.5 rounded-lg border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B3B2C] cursor-pointer ${
      isActive
        ? 'bg-[#0B3B2C] text-white border-[#0B3B2C]'
        : colorClass
    }`;
  const menuItemClass =
    'hanouti-menu-item w-full inline-flex items-center gap-3 rounded-xl px-3 py-3 text-start text-sm font-semibold text-[#263B32] transition-colors hover:bg-[#EBF3EF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B38]';
  const navigateToHomeSection = (id: string) => {
    setIsMenuOpen(false);
    if (id !== 'home-categories') resetCatalogFilters();
    if (activePage !== 'home') navigateTo('home');
    window.setTimeout(() => {
      const target = document.getElementById(id) ?? document.getElementById('catalog-results');
      target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };
  const navigateToOrders = () => {
    setIsMenuOpen(false);
    navigateTo('account');
    window.setTimeout(() => {
      document.getElementById('customer-orders')?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    }, 100);
  };
  const runMenuAction = (action: () => void) => {
    action();
    setIsMenuOpen(false);
  };
  const scrollToLocalSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  useEffect(() => {
    if (!isMenuOpen) return;
    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMenuOpen(false);
    };

    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', closeOnEscape);
    menuCloseRef.current?.focus();

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', closeOnEscape);
      previousFocus?.focus();
    };
  }, [isMenuOpen]);

  return (
    <>
      <header className="sticky top-0 z-40 px-2 pt-2 sm:px-4 sm:pt-3">
        {activePage === 'local' ? (
          <div className="mx-auto max-w-7xl rounded-2xl border border-[#C59B38]/70 bg-gradient-to-r from-[#062D21] via-[#0B3B2C] to-[#062D21] p-3 shadow-lg shadow-[#0B3B2C]/20 ring-1 ring-[#C59B38]/25 sm:p-4">
            <div className="flex flex-col gap-3 xl:flex-row xl:items-center">
              <div className="flex min-w-0 flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigateTo('local')}
                  className="inline-flex shrink-0 items-center gap-2 rounded-xl text-start text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5D778]"
                  aria-label="HANOUTI LOCAL"
                >
                  <span className="inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-[#F5D778] to-[#C59B38] text-[#0B3B2C] shadow-md">
                    <Store className="h-6 w-6" />
                  </span>
                  <span className="flex flex-col text-sm font-extrabold leading-tight tracking-wide sm:text-base">
                    <span>HANOUTI</span>
                    <span className="text-[#F5D778]">LOCAL</span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => scrollToLocalSection('hanouti-local-location')}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl border border-white/20 px-3 text-sm font-bold text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5D778]"
                  aria-label={getLocalizedText(language, 'بلدية البحث', 'Search commune', 'Commune recherchée')}
                  title={getLocalizedText(language, 'اختر البلدية من الفلاتر', 'Choose a commune in the filters', 'Choisir une commune dans les filtres')}
                >
                  <MapPin className="h-4 w-4 text-[#F5D778]" />
                  <span>{getLocalizedText(language, 'الشلف', 'Chlef', 'Chlef')}</span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-70" />
                </button>

                <form
                  className="relative min-w-[220px] flex-1 basis-full sm:basis-auto"
                  onSubmit={(event) => {
                    event.preventDefault();
                    scrollToLocalSection('hanouti-local-stores');
                  }}
                  role="search"
                >
                  <input
                    type="search"
                    value={localSearchQuery}
                    onChange={(event) => setLocalSearchQuery(event.target.value)}
                    placeholder={getLocalizedText(
                      language,
                      'ابحث عن متجر أو عنوان قريب...',
                      'Search nearby stores or addresses...',
                      'Rechercher des boutiques ou adresses proches...'
                    )}
                    aria-label={getLocalizedText(
                      language,
                      'ابحث عن متجر أو عنوان',
                      'Search stores or addresses',
                      'Rechercher des boutiques ou adresses'
                    )}
                    className="h-11 w-full rounded-full border border-white/30 bg-white px-4 pe-12 text-sm text-[#111C17] outline-none placeholder:text-[#52635B] focus:border-[#F5D778] focus:ring-2 focus:ring-[#C59B38]/40"
                  />
                  <button
                    type="submit"
                    className="absolute inset-y-1 end-1 inline-flex w-9 items-center justify-center rounded-full bg-gradient-to-br from-[#F5D778] to-[#C59B38] text-[#0B3B2C] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5D778]"
                    aria-label={getLocalizedText(language, 'بحث', 'Search', 'Rechercher')}
                  >
                    <Search className="h-4 w-4" />
                  </button>
                </form>
              </div>

              <nav
                aria-label={getLocalizedText(language, 'تنقل LOCAL', 'LOCAL navigation', 'Navigation LOCAL')}
                className="flex flex-wrap items-center justify-between gap-2 border-t border-white/15 pt-3 xl:ml-auto xl:justify-end xl:border-0 xl:pt-0"
              >
                <button
                  type="button"
                  onClick={() => scrollToLocalSection('hanouti-local-map')}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#C59B38]/70 px-3 text-xs font-bold text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5D778] sm:text-sm"
                >
                  <Map className="h-4 w-4 text-[#F5D778]" />
                  <span>{getLocalizedText(language, 'الخريطة', 'Map', 'Carte')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => scrollToLocalSection('hanouti-local-stores')}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl px-2 text-xs font-bold text-white transition-colors hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5D778] sm:px-3 sm:text-sm"
                >
                  <Store className="h-4 w-4 text-[#F5D778]" />
                  <span>{getLocalizedText(language, 'متاجري', 'Stores', 'Boutiques')}</span>
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('favorites')}
                  className={`${iconBtnClass(
                    false,
                    'border-transparent bg-transparent text-white hover:bg-white/10'
                  )} h-10 min-w-10 gap-1 px-2 text-xs sm:text-sm`}
                  aria-label={t.menuFavorites}
                  title={t.menuFavorites}
                >
                  <Heart className="h-4 w-4 text-[#F5D778]" />
                  <span className="hidden sm:inline">{t.menuFavorites}</span>
                  {favoriteListingIds.length > 0 && (
                    <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-[#C59B38] px-1 text-[10px] font-bold text-[#111C17]">
                      {favoriteListingIds.length}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('notifications')}
                  className={`${iconBtnClass(
                    false,
                    'border-transparent bg-transparent text-white hover:bg-white/10'
                  )} relative h-10 min-w-10 gap-1 px-2 text-xs sm:text-sm`}
                  aria-label={t.notificationsCenter}
                  title={t.notificationsCenter}
                >
                  <Bell className="h-4 w-4 text-[#F5D778]" />
                  <span className="hidden sm:inline">{t.notificationsCenter}</span>
                  {unreadNotificationsCount > 0 && (
                    <span className="absolute -end-1 -top-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full border border-[#0B3B2C] bg-red-600 px-1 text-[10px] font-bold text-white">
                      {unreadNotificationsCount}
                    </span>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setIsMenuOpen(true)}
                  className="inline-flex h-10 min-w-10 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-br from-[#F5D778] to-[#C59B38] px-3 text-[#0B3B2C] transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5D778]"
                  aria-label={t.menuOpen}
                  aria-expanded={isMenuOpen}
                  aria-controls="hanouti-navigation-drawer"
                >
                  <Menu className="h-5 w-5" />
                  <span className="hidden text-xs font-bold md:inline">{t.menuOpen}</span>
                </button>
              </nav>
            </div>
          </div>
        ) : (
        <div className="mx-auto flex min-h-16 max-w-7xl flex-col items-stretch justify-between gap-2 rounded-2xl border border-[#E2E7E4] bg-white/95 px-3 py-2 shadow-lg shadow-[#0B3B2C]/5 backdrop-blur-sm sm:flex-row sm:items-center sm:gap-4 sm:px-5">
          <div className="w-full sm:w-auto flex items-center justify-between sm:justify-start gap-3">
            <button
              type="button"
              onClick={() => navigateTo('home')}
              className="inline-flex items-center gap-2.5 text-start whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B3B2C] rounded-lg py-1"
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
                  <path d="M12 26V17H20V26" stroke="#FFFFFF" strokeWidth="2" />
                  <circle cx="16" cy="11.5" r="1.75" fill="currentColor" />
                </svg>
              </span>
              <span
                key={language}
                className={`text-base sm:text-lg font-bold tracking-tight text-[#0B3B2C] whitespace-nowrap shrink-0 ${
                  language === 'ar' ? 'brand-enter-rtl' : 'brand-enter-ltr'
                }`}
              >
                {BRAND_NAME}
              </span>
            </button>
            <button
              type="button"
              onClick={() => navigateTo('account')}
              className={`${iconBtnClass(
                activePage === 'account' ||
                  activePage === 'merchant-dashboard' ||
                  activePage === 'courier-dashboard' ||
                  activePage === 'admin' ||
                  activePage === 'messages',
                'bg-emerald-50 text-emerald-800 border-emerald-200 hover:bg-emerald-100'
              )} group`}
              title={currentUser ? t.headerAccount : t.login}
              aria-label={currentUser ? t.headerAccount : t.login}
            >
              <User className="h-[18px] w-[18px]" />
              <span className="hidden max-w-[110px] truncate text-xs font-semibold sm:inline">
                {currentUser ? currentUser.fullName.split(' ')[0] : t.login}
              </span>
              {unreadMessagesCount > 0 && (
                <span
                  aria-label={`${unreadMessagesCount}`}
                  className="absolute -top-1 -end-1 inline-flex h-4 min-w-4 items-center justify-center rounded-full border border-white bg-[#0B3B2C] px-1 text-[10px] font-bold text-white"
                >
                  {unreadMessagesCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => setIsMenuOpen(true)}
              className={`${iconBtnClass(
                isMenuOpen,
                'bg-[#EBF3EF] text-[#0B3B2C] border-emerald-200 hover:bg-[#DCE9E2]'
              )} shrink-0`}
              aria-label={t.menuOpen}
              aria-expanded={isMenuOpen}
              aria-controls="hanouti-navigation-drawer"
            >
              <Menu className="w-[18px] h-[18px]" />
              <span className="hidden md:inline text-xs font-semibold">{t.menuOpen}</span>
            </button>
          </div>

          {/* Compact icon actions */}
          <nav
            aria-label={
              language === 'ar'
                ? 'أدوات الرأس السريعة'
                : language === 'fr'
                  ? 'Actions rapides'
                  : 'Header Quick Actions'
            }
            className="w-full sm:w-auto flex items-center justify-between sm:justify-end gap-1 sm:gap-2 shrink-0 pt-1 border-t border-[#E2E7E4]/70 sm:pt-0 sm:border-0"
          >
          <button
            type="button"
            onClick={() => setDarkMode(!darkMode)}
            className={`${iconBtnClass(
              false,
              'bg-[#EBF3EF] text-[#0B3B2C] border-emerald-200 hover:bg-[#DCE9E2]'
            )} group`}
            title={getLocalizedText(
              language,
              darkMode ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي',
              darkMode ? 'Switch to light mode' : 'Switch to dark mode',
              darkMode ? 'Activer le mode clair' : 'Activer le mode sombre'
            )}
            aria-label={getLocalizedText(
              language,
              darkMode ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي',
              darkMode ? 'Switch to light mode' : 'Switch to dark mode',
              darkMode ? 'Activer le mode clair' : 'Activer le mode sombre'
            )}
          >
            {darkMode ? <Sun className="w-[18px] h-[18px]" /> : <Moon className="w-[18px] h-[18px]" />}
          </button>

          <button
            type="button"
            onClick={() => navigateTo('find')}
            className={`${iconBtnClass(
              activePage === 'find',
              'bg-[#FBF6E9] text-[#8E6B16] border-amber-200 hover:bg-[#F5E9C8]'
            )} group gap-1.5 sm:px-3`}
            title="HANOUTI FIND"
            aria-label="HANOUTI FIND"
          >
            <Search className="w-[18px] h-[18px]" />
            <span className="hidden text-xs font-bold sm:inline">FIND</span>
          </button>

          {/* 2. Language switch AR / FR */}
          <button
            type="button"
            onClick={toggleLanguage}
            className={`${iconBtnClass(
              false,
              'bg-[#FBF6E9] text-[#8E6B16] border-amber-200 hover:bg-[#F5E9C8]'
            )} group gap-1.5`}
            title={t.headerLang}
            aria-label={t.headerLang}
          >
            <Globe className="w-[18px] h-[18px] transition-transform duration-300 group-hover:rotate-12 group-hover:scale-110 motion-reduce:transition-none" />
            <span className="text-xs font-semibold font-mono-tabular whitespace-nowrap">
              {language === 'ar' ? 'FR' : language === 'fr' ? 'EN' : 'AR'}
            </span>
          </button>

          {/* Account & Portals */}
          {/* 4. Shopping cart */}
          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className={`${iconBtnClass(
              false,
              'bg-[#F5E9C8] text-[#8E6B16] border-amber-200 hover:bg-[#FBF6E9]'
            )} group`}
            title={t.headerCart}
            aria-label={t.headerCart}
          >
            <ShoppingCart className="w-[18px] h-[18px] transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:scale-110 motion-reduce:transition-none" />
            {cartCount > 0 && (
              <span className="ms-1.5 inline-flex items-center justify-center min-w-5 h-5 px-1 rounded-md bg-[#C59B38] text-[#111C17] text-[11px] font-bold font-mono-tabular">
                {cartCount}
              </span>
            )}
          </button>

          </nav>
        </div>
        )}
      </header>
      {isMenuOpen && (
        <div className="fixed inset-0 z-50" dir={language === 'ar' ? 'rtl' : 'ltr'}>
          <button
            type="button"
            className="absolute inset-0 bg-black/40"
            aria-label={t.menuClose}
            onClick={() => setIsMenuOpen(false)}
          />
          <aside
            id="hanouti-navigation-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={t.menuTitle}
            className="absolute inset-y-0 start-0 flex w-[min(22rem,88vw)] flex-col overflow-y-auto bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#E2E7E4] px-5 py-4">
              <div>
                <p className="font-bold text-[#0B3B2C]">{BRAND_NAME}</p>
                <p className="mt-1 text-xs text-[#52635B]">{t.menuTitle}</p>
              </div>
              <button
                ref={menuCloseRef}
                type="button"
                onClick={() => setIsMenuOpen(false)}
                className="hanouti-menu-close inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E2E7E4] text-[#263B32] hover:bg-[#EBF3EF] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#C59B38]"
                aria-label={t.menuClose}
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {activePage === 'local' && (
              <div className="grid grid-cols-2 gap-2 px-4 pt-4">
                <button
                  type="button"
                  onClick={() => setDarkMode(!darkMode)}
                  className={menuItemClass}
                  aria-label={getLocalizedText(
                    language,
                    darkMode ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي',
                    darkMode ? 'Switch to light mode' : 'Switch to dark mode',
                    darkMode ? 'Activer le mode clair' : 'Activer le mode sombre'
                  )}
                >
                  {darkMode ? <Sun className="h-5 w-5 text-[#8E6B16]" /> : <Moon className="h-5 w-5 text-[#8E6B16]" />}
                  <span className="text-xs">
                    {getLocalizedText(
                      language,
                      darkMode ? 'نهاري' : 'ليلي',
                      darkMode ? 'Light' : 'Dark',
                      darkMode ? 'Clair' : 'Sombre'
                    )}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={toggleLanguage}
                  className={menuItemClass}
                  aria-label={t.headerLang}
                >
                  <Globe className="h-5 w-5 text-[#8E6B16]" />
                  <span className="text-xs">
                    {language === 'ar' ? 'FR' : language === 'fr' ? 'EN' : 'AR'}
                  </span>
                </button>
              </div>
            )}
            <nav aria-label={t.menuTitle} className="space-y-1 p-4">
              <button type="button" onClick={() => runMenuAction(() => navigateTo('home'))} className={menuItemClass}>
                <Home className="h-5 w-5 text-[#0B3B2C]" />
                <span>{t.menuHome}</span>
              </button>
              <button type="button" onClick={() => navigateToHomeSection('featured-stores')} className={menuItemClass}>
                <Store className="h-5 w-5 text-[#0B3B2C]" />
                <span>{t.menuStores}</span>
              </button>
              <button type="button" onClick={() => runMenuAction(() => navigateTo('local'))} className={menuItemClass}>
                <MapPin className="h-5 w-5 text-[#0B3B2C]" />
                <span>HANOUTI LOCAL</span>
              </button>
              <button type="button" onClick={() => runMenuAction(() => navigateTo('saver'))} className={menuItemClass}>
                <Coins className="h-5 w-5 text-[#8E6B16]" />
                <span>HANOUTI SAVER</span>
              </button>
              <button type="button" onClick={() => navigateToHomeSection('home-categories')} className={menuItemClass}>
                <Tags className="h-5 w-5 text-[#0B3B2C]" />
                <span>{t.menuCategories}</span>
              </button>
              <button type="button" onClick={() => navigateToHomeSection('special-offers')} className={menuItemClass}>
                <Tag className="h-5 w-5 text-[#8E6B16]" />
                <span>{t.menuOffers}</span>
              </button>
              <button type="button" onClick={navigateToOrders} className={menuItemClass}>
                <ClipboardList className="h-5 w-5 text-[#0B3B2C]" />
                <span>{t.menuOrders}</span>
              </button>
              <button type="button" onClick={() => runMenuAction(() => navigateTo('favorites'))} className={menuItemClass}>
                <Heart className="h-5 w-5 text-[#8E6B16]" />
                <span>{t.menuFavorites}</span>
                {favoriteListingIds.length > 0 && (
                  <span className="ms-auto inline-flex min-w-5 items-center justify-center rounded-full bg-[#FBF6E9] px-1.5 py-0.5 text-[10px] font-bold text-[#8E6B16]">
                    {favoriteListingIds.length}
                  </span>
                )}
              </button>
              <button type="button" onClick={() => runMenuAction(() => navigateTo('find'))} className={menuItemClass}>
                <Search className="h-5 w-5 text-[#8E6B16]" />
                <span>HANOUTI FIND</span>
              </button>
              <button type="button" onClick={() => runMenuAction(() => navigateTo('account'))} className={menuItemClass}>
                <User className="h-5 w-5 text-[#0B3B2C]" />
                <span>{t.headerAccount}</span>
                {unreadMessagesCount > 0 && (
                  <span className="ms-auto inline-flex min-w-5 items-center justify-center rounded-full bg-[#FBF6E9] px-1.5 py-0.5 text-[10px] font-bold text-[#8E6B16]">
                    {unreadMessagesCount}
                  </span>
                )}
              </button>
              <button type="button" onClick={() => runMenuAction(() => navigateTo('notifications'))} className={menuItemClass}>
                <Bell className="h-5 w-5 text-[#8E6B16]" />
                <span>{t.notificationsCenter}</span>
                {unreadNotificationsCount > 0 && (
                  <span className="ms-auto inline-flex min-w-5 items-center justify-center rounded-full bg-[#FBF6E9] px-1.5 py-0.5 text-[10px] font-bold text-[#8E6B16]">
                    {unreadNotificationsCount}
                  </span>
                )}
              </button>
              <button type="button" onClick={() => runMenuAction(() => setIsCartOpen(true))} className={menuItemClass}>
                <ShoppingCart className="h-5 w-5 text-[#8E6B16]" />
                <span>{t.headerCart}</span>
              </button>
              <button type="button" onClick={() => runMenuAction(() => navigateTo('complaints'))} className={menuItemClass}>
                <LifeBuoy className="h-5 w-5 text-[#0B3B2C]" />
                <span>{t.menuSupport}</span>
              </button>
              <button type="button" onClick={() => runMenuAction(() => navigateTo('settings'))} className={menuItemClass}>
                <Settings className="h-5 w-5 text-[#0B3B2C]" />
                <span>{t.headerSettings}</span>
              </button>
            </nav>
            {!currentUser && (
              <section className="mx-4 mb-5 rounded-2xl border border-[#C59B38]/40 bg-[#FBF6E9] p-4">
                <h2 className="mb-3 text-sm font-bold text-[#0B3B2C]">{t.joinHanouti}</h2>
                <button
                  type="button"
                  onClick={() =>
                    runMenuAction(() =>
                      navigateTo('account', { registrationRole: 'merchant' })
                    )
                  }
                  className={`${menuItemClass} bg-white hover:bg-[#EBF3EF]`}
                >
                  <Store className="h-5 w-5 text-[#0B3B2C]" />
                  <span>{t.joinAsMerchant}</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    runMenuAction(() =>
                      navigateTo('account', { registrationRole: 'courier' })
                    )
                  }
                  className={`${menuItemClass} mt-1 bg-white hover:bg-[#EBF3EF]`}
                >
                  <Bike className="h-5 w-5 text-[#8E6B16]" />
                  <span>{t.joinAsCourier}</span>
                </button>
              </section>
            )}
          </aside>
        </div>
      )}
    </>
  );
};
