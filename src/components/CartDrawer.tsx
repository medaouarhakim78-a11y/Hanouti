import React from 'react';
import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { formatDzd } from '../i18n/translations';
import { ProductVisual } from './ProductVisual';

export const CartDrawer: React.FC = () => {
  const {
    language,
    t,
    isCartOpen,
    setIsCartOpen,
    cart,
    listings,
    cartSubtotalDzd,
    deliveryFeeDzd,
    updateCartQty,
    removeFromCart,
    navigateTo,
  } = useMarketplace();

  if (!isCartOpen) return null;

  const totalDzd = cartSubtotalDzd + deliveryFeeDzd;

  const handleProceed = () => {
    setIsCartOpen(false);
    navigateTo('checkout');
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]">
      <div
        className="fixed inset-0"
        onClick={() => setIsCartOpen(false)}
        aria-hidden="true"
      />
      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t.cartTitle}
        className="relative z-10 w-full max-w-md bg-white h-full flex flex-col border-s border-[#E2E7E4]"
      >
        <div className="px-6 py-4 border-b border-[#E2E7E4] flex items-center justify-between">
          <h2 className="text-lg font-bold text-[#111C17]">{t.cartTitle}</h2>
          <button
            type="button"
            onClick={() => setIsCartOpen(false)}
            aria-label="Close cart"
            className="w-9 h-9 rounded-lg border border-[#E2E7E4] inline-flex items-center justify-center text-[#111C17] hover:bg-[#FAFBF9] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-4">
          {cart.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
              <div className="w-14 h-14 rounded-2xl bg-[#EBF3EF] text-[#0B3B2C] inline-flex items-center justify-center">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <p className="text-base font-semibold text-[#111C17]">{t.cartEmpty}</p>
              <p className="text-sm text-[#52635B] max-w-xs">{t.cartEmptyHint}</p>
            </div>
          ) : (
            cart.map((item) => {
              const listing = listings.find((l) => l.id === item.listingId);
              if (!listing) return null;
              const title = language === 'ar' ? listing.titleAr : listing.titleEn;

              return (
                <div
                  key={item.listingId}
                  className="flex gap-3.5 pb-4 border-b border-[#E2E7E4]/70"
                >
                  <div className="w-20 h-16 rounded-lg overflow-hidden bg-[#F3F5F2] shrink-0">
                    <ProductVisual
                      imageUrl={listing.imageUrl}
                      illustrationKey={listing.illustrationKey}
                      alt={title}
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1.5">
                    <h3 className="text-sm font-semibold text-[#111C17] line-clamp-2">
                      {title}
                    </h3>
                    <div className="text-sm font-bold text-[#0B3B2C] tabular-nums">
                      {formatDzd(listing.priceDzd * item.quantity, language)}
                    </div>
                    <div className="flex items-center justify-between pt-1">
                      <div className="inline-flex items-center border border-[#E2E7E4] rounded-md">
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.listingId, item.quantity - 1)}
                          aria-label="Decrease"
                          className="w-7 h-7 inline-flex items-center justify-center hover:bg-[#FAFBF9] cursor-pointer"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-7 text-center text-xs font-semibold tabular-nums">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateCartQty(item.listingId, item.quantity + 1)}
                          aria-label="Increase"
                          className="w-7 h-7 inline-flex items-center justify-center hover:bg-[#FAFBF9] cursor-pointer"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.listingId)}
                        aria-label="Remove item"
                        className="text-[#52635B] hover:text-red-700 p-1 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {cart.length > 0 && (
          <div className="p-6 border-t border-[#E2E7E4] bg-[#FAFBF9] space-y-3">
            <p className="text-xs text-[#0B3B2C] font-medium">{t.freeDeliveryNote}</p>
            <div className="flex items-center justify-between text-sm text-[#52635B]">
              <span>{t.subtotal}</span>
              <span className="font-semibold text-[#111C17] tabular-nums">
                {formatDzd(cartSubtotalDzd, language)}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm text-[#52635B]">
              <span>{t.deliveryFee}</span>
              <span className="font-semibold text-[#111C17] tabular-nums">
                {deliveryFeeDzd === 0 ? t.free : formatDzd(deliveryFeeDzd, language)}
              </span>
            </div>
            <div className="flex items-center justify-between text-base font-bold text-[#111C17] pt-2 border-t border-[#E2E7E4]">
              <span>{t.total}</span>
              <span className="text-[#0B3B2C] tabular-nums">
                {formatDzd(totalDzd, language)}
              </span>
            </div>
            <button
              type="button"
              onClick={handleProceed}
              className="w-full h-11 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {t.proceedCheckout}
            </button>
          </div>
        )}
      </aside>
    </div>
  );
};
