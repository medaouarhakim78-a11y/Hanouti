import React, { Suspense, lazy } from 'react';
import { CartDrawer } from './components/CartDrawer';
import { Footer } from './components/Footer';
import { Header } from './components/Header';
import { HomePage } from './components/HomePage';
import { ProductCompareTray } from './components/ProductCompareTray';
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
const HanoutiFindView = lazy(() =>
  import('./components/HanoutiFindView').then((m) => ({ default: m.HanoutiFindView }))
);
const HanoutiLocalView = lazy(() =>
  import('./components/HanoutiLocalView').then((m) => ({ default: m.HanoutiLocalView }))
);
const HanoutiSaverView = lazy(() =>
  import('./components/HanoutiSaverView').then((m) => ({ default: m.HanoutiSaverView }))
);
const FavoritesView = lazy(() =>
  import('./components/FavoritesView').then((m) => ({ default: m.FavoritesView }))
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

class MarketplaceErrorBoundary extends React.Component<
  React.PropsWithChildren,
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('The marketplace UI encountered an unexpected error.', error, info);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FAFBF9] px-4">
          <section className="max-w-md w-full bg-white border border-[#E2E7E4] rounded-2xl p-8 text-center space-y-4">
            <h1 className="text-xl font-bold text-[#111C17]">تعذر عرض هذه الصفحة</h1>
            <p className="text-sm text-[#52635B]">
              حدث خطأ غير متوقع. يرجى تحديث الصفحة والمحاولة مرة أخرى.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-lg bg-[#0B3B2C] text-white text-sm font-semibold"
            >
              تحديث الصفحة
            </button>
          </section>
        </div>
      );
    }
    return this.props.children;
  }
}

const MarketplaceShell: React.FC = () => {
  const { activePage, toastMessage } = useMarketplace();

  const renderPage = () => {
    switch (activePage) {
      case 'local':
        return <HanoutiLocalView />;
      case 'saver':
        return <HanoutiSaverView />;
      case 'product':
        return <ProductDetailView />;
      case 'storefront':
        return <StorefrontView />;
      case 'checkout':
        return <CheckoutView />;
      case 'find':
        return <HanoutiFindView />;
      case 'favorites':
        return <FavoritesView />;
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
      <ProductCompareTray />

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
    <MarketplaceErrorBoundary>
      <MarketplaceProvider>
        <MarketplaceShell />
      </MarketplaceProvider>
    </MarketplaceErrorBoundary>
  );
}
