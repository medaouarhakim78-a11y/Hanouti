import React, { Suspense, lazy } from 'react';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import { MarketplaceProvider, useMarketplace } from './context/MarketplaceContext';

const AdminDashboard = lazy(() =>
  import('./components/AdminDashboard').then((m) => ({ default: m.AdminDashboard }))
);
const AuthAndAccountView = lazy(() =>
  import('./components/AuthAndAccountView').then((m) => ({ default: m.AuthAndAccountView }))
);
const CheckoutView = lazy(() =>
  import('./components/CheckoutView').then((m) => ({ default: m.CheckoutView }))
);
const ComplaintCenterView = lazy(() =>
  import('./components/ComplaintCenterView').then((m) => ({ default: m.ComplaintCenterView }))
);
const CourierDashboard = lazy(() =>
  import('./components/CourierDashboard').then((m) => ({ default: m.CourierDashboard }))
);
const MerchantDashboard = lazy(() =>
  import('./components/MerchantDashboard').then((m) => ({ default: m.MerchantDashboard }))
);
const MessagingView = lazy(() =>
  import('./components/MessagingView').then((m) => ({ default: m.MessagingView }))
);
const NotificationsView = lazy(() =>
  import('./components/NotificationsView').then((m) => ({ default: m.NotificationsView }))
);
const ProductDetailView = lazy(() =>
  import('./components/ProductDetailView').then((m) => ({ default: m.ProductDetailView }))
);
const SettingsView = lazy(() =>
  import('./components/SettingsView').then((m) => ({ default: m.SettingsView }))
);
const StorefrontView = lazy(() =>
  import('./components/StorefrontView').then((m) => ({ default: m.StorefrontView }))
);

const PageSuspenseFallback: React.FC = () => (
  <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6" aria-busy="true">
    <div className="h-7 w-48 rounded-lg bg-[#E2E7E4] animate-pulse" />
    <div className="h-44 rounded-2xl bg-[#E2E7E4]/70 animate-pulse" />
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
      <div className="h-56 rounded-xl bg-[#E2E7E4]/60 animate-pulse" />
      <div className="h-56 rounded-xl bg-[#E2E7E4]/60 animate-pulse" />
      <div className="h-56 rounded-xl bg-[#E2E7E4]/60 animate-pulse hidden lg:block" />
    </div>
  </div>
);

const MarketplaceShell: React.FC = () => {
  const { activePage, toastMessage } = useMarketplace();

  const renderPage = () => {
    switch (activePage) {
      case 'product':
        return <ProductDetailView />;
      case 'storefront':
        return <StorefrontView />;
      case 'checkout':
        return <CheckoutView />;
      case 'account':
        return <AuthAndAccountView />;
      case 'merchant-dashboard':
        return <MerchantDashboard />;
      case 'courier-dashboard':
        return <CourierDashboard />;
      case 'messages':
        return <MessagingView />;
      case 'notifications':
        return <NotificationsView />;
      case 'complaints':
        return <ComplaintCenterView />;
      case 'settings':
        return <SettingsView />;
      case 'admin':
        return <AdminDashboard />;
      case 'home':
      default:
        return <HomePage />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#FAFBF9] text-[#111C17]">
      <Header />
      <div className="flex-1">
        <Suspense fallback={<PageSuspenseFallback />}>{renderPage()}</Suspense>
      </div>
      <Footer />
      <CartDrawer />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 start-1/2 -translate-x-1/2 rtl:translate-x-1/2 z-50 px-5 py-3 rounded-xl bg-[#0B3B2C] text-white text-xs sm:text-sm font-semibold border border-[#C59B38]/40 shadow-lg"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <MarketplaceProvider>
      <MarketplaceShell />
    </MarketplaceProvider>
  );
}
