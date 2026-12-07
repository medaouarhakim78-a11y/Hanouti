import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, CheckCircle2, Lock, ShieldCheck, Truck } from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import {
  calculateDeliveryFeeDzd,
  CHLEF_COMMUNES,
  formatDzd,
  getCommuneLabel,
  getLocalizedText,
  getWilayaLabel,
  WILAYAS,
} from '../i18n/translations';
import type { GeoCoordinates, Order } from '../types/marketplace';
import { fetchHanoutiFindCheckoutOffer } from '../services/hanoutiFind';
import type { HanoutiFindOffer, HanoutiFindRequest } from '../types/hanoutiFind';
import { getCommuneFallbackCoords } from '../utils/geo';
import { LeafletLocationPicker } from './maps/LazyMaps';

export const CheckoutView: React.FC = () => {
  const {
    language,
    t,
    currentUser,
    settings,
    cart,
    listings,
    cartSubtotalDzd,
    placeOrder,
    placeFindOfferOrder,
    selectedFindOfferId,
    navigateTo,
  } = useMarketplace();

  const [fullName, setFullName] = useState(currentUser?.fullName ?? '');
  const [phone, setPhone] = useState(currentUser?.phone ?? '');
  const [wilaya, setWilaya] = useState(currentUser?.wilaya ?? settings.defaultWilaya);
  const [commune, setCommune] = useState(currentUser?.commune ?? settings.defaultCommune);
  const [address, setAddress] = useState(currentUser?.savedAddress ?? '');
  const [deliveryCoords, setDeliveryCoords] = useState<GeoCoordinates | null>(
    typeof currentUser?.savedLatitude === 'number' &&
      typeof currentUser?.savedLongitude === 'number'
      ? { lat: currentUser.savedLatitude, lng: currentUser.savedLongitude }
      : null
  );
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);
  const submitLockRef = useRef(false);
  const [findCheckout, setFindCheckout] = useState<{
    offer: HanoutiFindOffer;
    request: HanoutiFindRequest;
  } | null>(null);
  const [findCheckoutLoading, setFindCheckoutLoading] = useState(Boolean(selectedFindOfferId));
  const [findCheckoutError, setFindCheckoutError] = useState<string | null>(null);
  const [findCheckoutAttempt, setFindCheckoutAttempt] = useState(0);

  useEffect(() => {
    if (!currentUser) return;
    setFullName((prev) => prev || currentUser.fullName);
    setPhone((prev) => prev || currentUser.phone);
    if (currentUser.wilaya) setWilaya(currentUser.wilaya);
    if (currentUser.commune) setCommune(currentUser.commune);
    if (currentUser.savedAddress) {
      setAddress((prev) => prev || currentUser.savedAddress || '');
    }
    if (
      typeof currentUser.savedLatitude === 'number' &&
      typeof currentUser.savedLongitude === 'number'
    ) {
      setDeliveryCoords((prev) =>
        prev ?? { lat: currentUser.savedLatitude!, lng: currentUser.savedLongitude! }
      );
    }
  }, [currentUser]);

  useEffect(() => {
    if (!selectedFindOfferId) {
      setFindCheckout(null);
      setFindCheckoutError(null);
      setFindCheckoutLoading(false);
      return;
    }
    let disposed = false;
    setFindCheckout(null);
    setFindCheckoutLoading(true);
    setFindCheckoutError(null);
    void fetchHanoutiFindCheckoutOffer(selectedFindOfferId)
      .then((result) => {
        if (!disposed) setFindCheckout(result);
      })
      .catch((error: unknown) => {
        if (!disposed) {
          setFindCheckoutError(
            error instanceof Error ? error.message : 'Unable to load the accepted offer.'
          );
        }
      })
      .finally(() => {
        if (!disposed) setFindCheckoutLoading(false);
      });
    return () => {
      disposed = true;
    };
  }, [selectedFindOfferId, findCheckoutAttempt]);

  const BackIcon = language === 'ar' ? ArrowRight : ArrowLeft;
  const hasPhysicalProduct = Boolean(selectedFindOfferId && findCheckout) || cart.some((c) => {
    const l = listings.find((item) => item.id === c.listingId);
    return l?.type === 'product';
  });
  const checkoutSubtotalDzd = findCheckout?.offer.priceDzd ?? cartSubtotalDzd;
  const checkoutDeliveryFeeDzd = calculateDeliveryFeeDzd(
    wilaya,
    commune,
    checkoutSubtotalDzd,
    hasPhysicalProduct
  );
  const totalDzd = checkoutSubtotalDzd + checkoutDeliveryFeeDzd;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLockRef.current) return;
    submitLockRef.current = true;
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const payload = {
        customerName: fullName.trim(),
        customerPhone: phone.trim(),
        wilaya,
        commune,
        deliveryAddress: address.trim(),
        deliveryLatitude: deliveryCoords?.lat,
        deliveryLongitude: deliveryCoords?.lng,
        notes: notes.trim(),
      };
      const res = selectedFindOfferId
        ? await placeFindOfferOrder(selectedFindOfferId, payload)
        : await placeOrder(payload);
      if (res.error) {
        setErrorMsg(res.error);
        return;
      }
      if (res.order) {
        setConfirmedOrder(res.order);
      }
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : getLocalizedText(
              language,
              'تعذر إتمام الطلب بسبب خطأ غير متوقع.',
              'The order could not be completed because of an unexpected error.',
              'La commande n’a pas pu être finalisée en raison d’une erreur inattendue.'
            )
      );
    } finally {
      submitLockRef.current = false;
      setSubmitting(false);
    }
  };

  if (confirmedOrder) {
    return (
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
        <section className="bg-white border border-[#E2E7E4] rounded-2xl p-8 text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-full bg-[#EBF3EF] text-[#0B3B2C] inline-flex items-center justify-center">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <h1 className="text-2xl font-bold text-[#111C17]">{t.orderConfirmedTitle}</h1>
          <p className="text-sm text-[#52635B]">
            {t.orderConfirmedSubtitle}{' '}
            <span className="font-mono-tabular font-bold text-[#0B3B2C]">
              {confirmedOrder.id}
            </span>
          </p>

          <div className="bg-[#FAFBF9] border border-[#E2E7E4] rounded-xl p-4 text-start space-y-2 text-sm">
            <div className="flex justify-between">
              <span className="text-[#52635B]">{t.fullName}</span>
              <span className="font-medium text-[#111C17]">{confirmedOrder.customerName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#52635B]">{t.commune}</span>
              <span className="font-medium text-[#111C17]">
                {getCommuneLabel(confirmedOrder.commune, language)} ·{' '}
                {getWilayaLabel(confirmedOrder.wilaya, language)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#52635B]">{t.subtotal}</span>
              <span className="tabular-nums text-[#111C17]">
                {formatDzd(confirmedOrder.subtotalDzd, language)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#52635B]">{t.deliveryFee}</span>
              <span className="tabular-nums text-[#111C17]">
                {confirmedOrder.deliveryFeeDzd === 0
                  ? t.free
                  : formatDzd(confirmedOrder.deliveryFeeDzd, language)}
              </span>
            </div>
            <div className="flex justify-between pt-2 border-t border-[#E2E7E4]">
              <span className="font-semibold text-[#111C17]">{t.total}</span>
              <span className="font-bold text-[#0B3B2C] tabular-nums">
                {formatDzd(confirmedOrder.totalDzd, language)}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => navigateTo('account')}
              className="px-5 py-2.5 rounded-lg bg-[#0B3B2C] text-white text-sm font-semibold cursor-pointer"
            >
              {t.viewOrders}
            </button>
            <button
              type="button"
              onClick={() => navigateTo(selectedFindOfferId ? 'find' : 'home')}
              className="px-5 py-2.5 rounded-lg border border-[#E2E7E4] text-[#111C17] text-sm font-semibold cursor-pointer"
            >
              {t.backToHome}
            </button>
          </div>
        </section>
      </main>
    );
  }

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      <button
        type="button"
        onClick={() => navigateTo(selectedFindOfferId ? 'find' : 'home')}
        className="inline-flex items-center gap-2 text-sm font-medium text-[#52635B] hover:text-[#0B3B2C] cursor-pointer"
      >
        <BackIcon className="w-4 h-4" />
        <span>{t.backToHome}</span>
      </button>

      <h1 className="text-2xl sm:text-3xl font-bold text-[#111C17]">{t.checkoutTitle}</h1>

      {selectedFindOfferId && findCheckoutLoading ? (
        <div role="status" aria-busy="true" className="rounded-2xl border border-[#E2E7E4] bg-white p-10 text-center text-sm text-[#52635B]">
          {getLocalizedText(language, 'جارٍ تحميل العرض المقبول...', 'Loading accepted offer...', 'Chargement de l’offre acceptée...')}
        </div>
      ) : selectedFindOfferId && findCheckoutError ? (
        <div role="alert" className="rounded-2xl border border-red-200 bg-white p-6 text-sm text-red-800">
          <p>{findCheckoutError}</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" onClick={() => setFindCheckoutAttempt((attempt) => attempt + 1)} className="rounded-lg bg-[#0B3B2C] px-4 py-2 text-xs font-semibold text-white">
              {getLocalizedText(language, 'إعادة المحاولة', 'Retry', 'Réessayer')}
            </button>
            <button type="button" onClick={() => navigateTo('find')} className="rounded-lg border border-[#E2E7E4] px-4 py-2 text-xs font-semibold text-[#52635B]">
              {getLocalizedText(language, 'العودة إلى HANOUTI FIND', 'Return to HANOUTI FIND', 'Retour à HANOUTI FIND')}
            </button>
          </div>
        </div>
      ) : selectedFindOfferId && !findCheckout ? (
        <div role="status" aria-busy="true" className="rounded-2xl border border-[#E2E7E4] bg-white p-10 text-center text-sm text-[#52635B]">
          {getLocalizedText(language, 'جارٍ تحميل العرض المقبول...', 'Loading accepted offer...', 'Chargement de l’offre acceptée...')}
        </div>
      ) : !selectedFindOfferId && cart.length === 0 ? (
        <div className="bg-white border border-[#E2E7E4] rounded-xl p-10 text-center space-y-4">
          <p className="text-base font-medium text-[#111C17]">{t.cartEmpty}</p>
          <button
            type="button"
            onClick={() => navigateTo('home')}
            className="px-5 py-2.5 rounded-lg bg-[#0B3B2C] text-white text-sm font-semibold cursor-pointer"
          >
            {t.backToHome}
          </button>
        </div>
      ) : !currentUser ? (
        <div className="bg-white border border-[#E2E7E4] rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-xl bg-[#EBF3EF] text-[#0B3B2C] inline-flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h2 className="text-lg font-bold text-[#111C17]">
            {language === 'ar'
              ? 'يرجى تسجيل الدخول لإتمام الطلب'
              : 'Sign in required to place an order'}
          </h2>
          <p className="text-sm text-[#52635B] max-w-md mx-auto">
            {language === 'ar'
              ? 'يتم حفظ الطلبات في قاعدة بيانات Supabase وربطها بحسابك المحمي بسياسات RLS.'
              : 'Orders are stored securely in Supabase and linked to your authenticated account.'}
          </p>
          <button
            type="button"
            onClick={() => navigateTo('account')}
            className="px-6 py-2.5 rounded-lg bg-[#0B3B2C] text-white text-sm font-semibold cursor-pointer"
          >
            {t.signIn}
          </button>
        </div>
      ) : currentUser.role !== 'customer' ? (
        <div className="rounded-2xl border border-amber-200 bg-[#FBF6E9] p-6 text-center text-sm text-[#6A5118]">
          {getLocalizedText(
            language,
            'إتمام هذا الطلب متاح لحسابات العملاء فقط.',
            'Only customer accounts can place this order.',
            'Seuls les comptes clients peuvent passer cette commande.'
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="lg:col-span-7 bg-white border border-[#E2E7E4] rounded-2xl p-6 sm:p-8 space-y-5"
          >
            <div className="flex items-start gap-3 p-4 rounded-xl bg-[#FBF6E9] border border-[#C59B38]/30 text-xs sm:text-sm text-[#111C17]">
              <Truck className="w-5 h-5 text-[#8E6B16] shrink-0 mt-0.5" />
              <p>{t.checkoutNotice}</p>
            </div>

            {errorMsg && (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs sm:text-sm text-red-800">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#111C17] mb-1.5">
                  {t.fullName}
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm focus:outline-none focus:border-[#0B3B2C]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111C17] mb-1.5">
                  {t.phone}
                </label>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="0550 00 00 00"
                  className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm font-mono-tabular focus:outline-none focus:border-[#0B3B2C]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#111C17] mb-1.5">
                  {t.wilaya}
                </label>
                <select
                  value={wilaya}
                  onChange={(e) => setWilaya(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm bg-white focus:outline-none focus:border-[#0B3B2C]"
                >
                  {WILAYAS.map((w) => (
                    <option key={w.id} value={w.nameAr}>
                      {getLocalizedText(language, w.nameAr, w.nameEn, w.nameFr)}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#111C17] mb-1.5">
                  {t.commune}
                </label>
                <select
                  value={commune}
                  onChange={(e) => setCommune(e.target.value)}
                  className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm bg-white focus:outline-none focus:border-[#0B3B2C]"
                >
                  {CHLEF_COMMUNES.map((c) => (
                    <option key={c.id} value={c.nameAr}>
                      {getLocalizedText(language, c.nameAr, c.nameEn, c.nameFr)}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111C17] mb-1.5">
                {t.address}
              </label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder={getLocalizedText(
                  language,
                  'اكتب العنوان التفصيلي (الحي، الشارع، رقم الباب)...',
                  'Enter street, neighborhood, and building...',
                  'Indiquez le quartier, la rue et le numéro...'
                )}
                className="w-full h-11 px-3.5 rounded-lg border border-[#E2E7E4] text-sm focus:outline-none focus:border-[#0B3B2C]"
              />
            </div>

            {/* Delivery GPS Pin Section */}
            <div className="p-4 rounded-xl bg-[#FAFBF9] border border-[#E2E7E4] space-y-3">
              <LeafletLocationPicker
                language={language}
                value={deliveryCoords}
                onChange={(coords) => setDeliveryCoords(coords)}
                onClear={() => setDeliveryCoords(null)}
                fallbackCenter={getCommuneFallbackCoords(commune)}
                pinKind="customer"
                pinLabel={fullName || getLocalizedText(language, 'نقطة التسليم', 'Delivery Point', 'Point de livraison')}
                heightClass="h-56 sm:h-64"
                title={getLocalizedText(
                  language,
                  'تحديد موقع التسليم على الخريطة (اختياري)',
                  'Pin Delivery Location on Map (Optional)',
                  'Indiquer le lieu de livraison sur la carte (optionnel)'
                )}
                subtitle={getLocalizedText(
                  language,
                  'اضغط لتحديد موقعك الحالي أو انقر على الخريطة لتسهيل وصول الموزع، مع بقاء الإدخال اليدوي متاحاً.',
                  'Locate yourself or tap on the map for accurate delivery. Manual address always works if GPS is declined.',
                  'Localisez-vous ou cliquez sur la carte. La saisie manuelle reste toujours disponible.'
                )}
              />
              <p className="text-[11px] text-[#52635B] flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#0B3B2C] shrink-0" />
                <span>
                  {getLocalizedText(
                    language,
                    'خصوصيتك محمية: إحداثيات التوصيل تظهر فقط للتاجر المعني بهذا الطلب ولا تُشارك مع أي طرف آخر.',
                    'Privacy protected: delivery coordinates are shared strictly with merchants fulfilling this order.',
                    'Confidentialité protégée : vos coordonnées ne sont visibles que par le commerçant de cette commande.'
                  )}
                </span>
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111C17] mb-1.5">
                {t.notes}
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full p-3.5 rounded-lg border border-[#E2E7E4] text-sm focus:outline-none focus:border-[#0B3B2C]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-12 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-60 text-white text-sm font-bold transition-colors cursor-pointer"
            >
              {submitting
                ? getLocalizedText(
                    language,
                    'جاري تسجيل الطلب...',
                    'Submitting order...',
                    'Enregistrement de la commande...'
                  )
                : t.placeOrder}
            </button>
          </form>

          <aside className="lg:col-span-5 bg-white border border-[#E2E7E4] rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-bold text-[#111C17]">{t.cartTitle}</h2>
            <div className="space-y-3 divide-y divide-[#E2E7E4]/70">
              {findCheckout ? (
                <div className="pt-3 first:pt-0 flex justify-between gap-3 text-sm">
                  <span className="text-[#111C17]">
                    {findCheckout.offer.productName}{' '}
                    <span className="text-[#52635B]">· {getLocalizedText(language, findCheckout.offer.storeNameAr, findCheckout.offer.storeNameEn, findCheckout.offer.storeNameEn)}</span>
                  </span>
                  <span className="font-semibold text-[#0B3B2C] tabular-nums shrink-0">
                    {formatDzd(findCheckout.offer.priceDzd, language)}
                  </span>
                </div>
              ) : cart.map((c) => {
                const l = listings.find((item) => item.id === c.listingId);
                if (!l) return null;
                return (
                  <div key={c.listingId} className="pt-3 first:pt-0 flex justify-between gap-3 text-sm">
                    <span className="text-[#111C17]">
                      {language === 'ar' ? l.titleAr : l.titleEn}{' '}
                      <span className="text-[#52635B] font-mono-tabular">×{c.quantity}</span>
                    </span>
                    <span className="font-semibold text-[#0B3B2C] tabular-nums shrink-0">
                      {formatDzd(l.priceDzd * c.quantity, language)}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="pt-4 border-t border-[#E2E7E4] space-y-2 text-sm">
              <div className="flex justify-between text-[#52635B]">
                <span>{t.subtotal}</span>
                <span className="tabular-nums">{formatDzd(checkoutSubtotalDzd, language)}</span>
              </div>
              <div className="flex justify-between text-[#52635B]">
                <span>
                  {t.deliveryFee} ({getCommuneLabel(commune, language)})
                </span>
                <span className="tabular-nums">
                  {checkoutDeliveryFeeDzd === 0
                    ? t.free
                    : formatDzd(checkoutDeliveryFeeDzd, language)}
                </span>
              </div>
              <p className="text-[11px] text-[#0B3B2C] font-medium">{t.freeDeliveryNote}</p>
              <div className="flex justify-between text-base font-bold text-[#111C17] pt-2 border-t border-[#E2E7E4]">
                <span>{t.total}</span>
                <span className="text-[#0B3B2C] tabular-nums">{formatDzd(totalDzd, language)}</span>
              </div>
            </div>
          </aside>
        </div>
      )}
    </main>
  );
};
