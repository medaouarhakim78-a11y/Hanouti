import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  ExternalLink,
  ImagePlus,
  Lock,
  MessageSquare,
  Package,
  Radio,
  Send,
  ShoppingBag,
  Store as StoreIcon,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { getLocalizedText } from '../i18n/translations';
import { sanitizeImageUrl } from '../utils/security';
import type { ChatMessage } from '../types/marketplace';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
]);
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export const MessagingView: React.FC = () => {
  const {
    language,
    t,
    threads,
    selectedThreadId,
    unreadMessagesCount,
    unreadNotificationsCount,
    realtimeConnected,
    sendMessage,
    markThreadRead,
    currentUser,
    navigateTo,
    showToast,
  } = useMarketplace();

  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);
  const BackIcon = language === 'ar' ? ArrowRight : ArrowLeft;
  const dateLocale = language === 'ar' ? 'ar-DZ' : language === 'fr' ? 'fr-DZ' : 'en-GB';

  const [activeId, setActiveId] = useState<string>(
    selectedThreadId ?? threads[0]?.id ?? ''
  );
  const [mobileShowChat, setMobileShowChat] = useState<boolean>(Boolean(selectedThreadId));
  const [draft, setDraft] = useState('');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [pendingPreviewUrl, setPendingPreviewUrl] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [lightboxImageUrl, setLightboxImageUrl] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (selectedThreadId) {
      setActiveId(selectedThreadId);
      setMobileShowChat(true);
    }
  }, [selectedThreadId]);

  const activeThread = useMemo(
    () => threads.find((th) => th.id === activeId) ?? threads[0] ?? null,
    [threads, activeId]
  );

  // Clean up local object URL when preview changes/unmounts
  useEffect(() => {
    return () => {
      if (pendingPreviewUrl) {
        URL.revokeObjectURL(pendingPreviewUrl);
      }
    };
  }, [pendingPreviewUrl]);

  // Automatically mark unread incoming messages as read when opening/viewing a thread
  const unreadIncomingCount = useMemo(() => {
    if (!activeThread || !currentUser) return 0;
    return activeThread.messages.filter(
      (m) => m.senderId !== currentUser.id && !m.isRead
    ).length;
  }, [activeThread, currentUser]);

  useEffect(() => {
    if (!activeThread || !currentUser) return;
    if (unreadIncomingCount > 0) {
      void markThreadRead(activeThread.id);
    }
  }, [activeThread, currentUser, unreadIncomingCount, markThreadRead]);

  // Auto-scroll chronologically to newest message
  useEffect(() => {
    if (!activeThread) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [activeThread?.id, activeThread?.messages.length]);

  const clearPendingImage = () => {
    if (pendingPreviewUrl) {
      URL.revokeObjectURL(pendingPreviewUrl);
    }
    setPendingFile(null);
    setPendingPreviewUrl(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSelectImage = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!ALLOWED_MIME_TYPES.has(file.type.toLowerCase())) {
      showToast(
        txt(
          'صيغة الصورة غير مدعومة. استخدم JPG أو PNG أو WEBP أو GIF.',
          'Unsupported image format. Use JPG, PNG, WEBP, or GIF.',
          'Format d’image non pris en charge (JPG, PNG, WEBP, GIF).'
        )
      );
      e.target.value = '';
      return;
    }

    if (file.size > MAX_IMAGE_BYTES) {
      showToast(
        txt(
          'حجم الصورة يتجاوز الحد الأقصى المسموح (5 ميغابايت).',
          'Image size must not exceed 5 MB.',
          'La taille de l’image ne doit pas dépasser 5 Mo.'
        )
      );
      e.target.value = '';
      return;
    }

    if (pendingPreviewUrl) {
      URL.revokeObjectURL(pendingPreviewUrl);
    }
    setPendingFile(file);
    setPendingPreviewUrl(URL.createObjectURL(file));
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeThread || sending) return;
    if (!draft.trim() && !pendingFile) return;

    setSending(true);
    const textToSend = draft;
    const fileToSend = pendingFile ?? undefined;

    try {
      const res = await sendMessage(activeThread.id, textToSend, fileToSend);
      if (res.ok) {
        setDraft('');
        clearPendingImage();
      }
    } finally {
      setSending(false);
    }
  };

  if (!currentUser) {
    return (
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
        <section className="bg-white border border-[#E2E7E4] rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-xl bg-[#EBF3EF] text-[#0B3B2C] inline-flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold text-[#111C17]">{t.messagesTitle}</h1>
          <p className="text-sm text-[#52635B]">
            {txt(
              'يرجى تسجيل الدخول لعرض محادثاتك الفورية مع التجار والزبائن.',
              'Please sign in to view and send real-time messages.',
              'Veuillez vous connecter pour accéder à votre messagerie.'
            )}
          </p>
          <button
            type="button"
            onClick={() => navigateTo('account')}
            className="px-6 py-2.5 rounded-lg bg-[#0B3B2C] text-white text-sm font-semibold cursor-pointer"
          >
            {t.signIn}
          </button>
        </section>
      </main>
    );
  }

  const getThreadUnread = (msgs: ChatMessage[]) =>
    msgs.filter((m) => m.senderId !== currentUser.id && !m.isRead).length;

  return (
    <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-5">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() =>
              navigateTo(
                currentUser.role === 'merchant'
                  ? 'merchant-dashboard'
                  : currentUser.role === 'courier'
                    ? 'courier-dashboard'
                    : 'account'
              )
            }
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#52635B] hover:text-[#0B3B2C] cursor-pointer"
          >
            <BackIcon className="w-4 h-4" />
            <span>{t.back}</span>
          </button>
          <h1 className="text-xl sm:text-2xl font-bold text-[#111C17]">{t.messagesTitle}</h1>
          {unreadMessagesCount > 0 && (
            <span className="px-2.5 py-0.5 rounded-full bg-[#C59B38] text-[#111C17] text-xs font-bold tabular-nums">
              {unreadMessagesCount} {t.unreadMessages}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <span
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
              realtimeConnected
                ? 'bg-[#EBF3EF] text-[#0B3B2C]'
                : 'bg-[#F3F5F2] text-[#52635B]'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>
              {realtimeConnected
                ? t.realtimeConnected
                : txt('اتصال قياسي', 'Standard Sync', 'Synchro standard')}
            </span>
          </span>

          <button
            type="button"
            onClick={() => navigateTo('notifications')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] bg-white text-xs font-semibold text-[#111C17] cursor-pointer"
          >
            <Bell className="w-3.5 h-3.5 text-[#0B3B2C]" />
            <span>{t.notificationsCenter}</span>
            {unreadNotificationsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#C59B38] text-[#111C17] text-[10px] font-bold tabular-nums">
                {unreadNotificationsCount}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Inbox + Conversation Split View */}
      <div className="bg-white border border-[#E2E7E4] rounded-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[540px]">
        {/* Threads List */}
        <aside
          className={`md:col-span-4 border-b md:border-b-0 md:border-e border-[#E2E7E4] divide-y divide-[#E2E7E4]/70 max-h-[580px] overflow-y-auto ${
            mobileShowChat && activeThread ? 'hidden md:block' : 'block'
          }`}
        >
          {threads.length === 0 ? (
            <div className="p-8 text-center space-y-2 text-sm text-[#52635B]">
              <MessageSquare className="w-7 h-7 mx-auto text-[#0B3B2C]/40" />
              <p>{t.selectThread}</p>
            </div>
          ) : (
            threads.map((th) => {
              const selected = activeThread?.id === th.id;
              const lastMsg = th.messages[th.messages.length - 1];
              const unreadCount = getThreadUnread(th.messages);
              const isMerchantPartner = currentUser.id !== th.customerId;
              const partnerName = isMerchantPartner
                ? th.customerName
                : language === 'ar'
                  ? th.storeNameAr
                  : th.storeNameEn;

              const linkedListingTitle =
                language === 'ar'
                  ? th.listingTitleAr
                  : th.listingTitleEn || th.listingTitleAr;

              return (
                <button
                  key={th.id}
                  type="button"
                  onClick={() => {
                    setActiveId(th.id);
                    setMobileShowChat(true);
                  }}
                  className={`w-full text-start p-4 transition-colors cursor-pointer space-y-1.5 ${
                    selected ? 'bg-[#EBF3EF]' : 'hover:bg-[#FAFBF9]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#111C17] truncate">
                      {partnerName}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {unreadCount > 0 && (
                        <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#C59B38] text-[#111C17] text-[11px] font-bold inline-flex items-center justify-center tabular-nums">
                          {unreadCount}
                        </span>
                      )}
                      <span className="text-[11px] text-[#52635B] tabular-nums">
                        {new Date(th.updatedAt).toLocaleTimeString(dateLocale, {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </div>

                  {/* Linked Context Chip */}
                  {(th.orderId || linkedListingTitle) && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      {th.orderId && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FBF6E9] border border-[#C59B38]/30 text-[11px] font-semibold text-[#8E6B16]">
                          <ShoppingBag className="w-3 h-3" />
                          <span className="font-mono-tabular">{th.orderId}</span>
                        </span>
                      )}
                      {linkedListingTitle && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-[#E2E7E4] text-[11px] font-medium text-[#0B3B2C] max-w-full truncate">
                          <Package className="w-3 h-3 shrink-0" />
                          <span className="truncate">{linkedListingTitle}</span>
                        </span>
                      )}
                    </div>
                  )}

                  {!th.orderId && !linkedListingTitle && th.subject && (
                    <div className="text-xs text-[#0B3B2C] truncate">{th.subject}</div>
                  )}

                  {lastMsg && (
                    <div
                      className={`text-xs truncate ${
                        unreadCount > 0 ? 'font-bold text-[#111C17]' : 'text-[#52635B]'
                      }`}
                    >
                      {lastMsg.body.trim()
                        ? lastMsg.body
                        : txt('📷 صورة مرفقة', '📷 Image attachment', '📷 Image jointe')}
                    </div>
                  )}
                </button>
              );
            })
          )}
        </aside>

        {/* Active Conversation Panel */}
        <section
          className={`md:col-span-8 flex flex-col min-h-[540px] max-h-[640px] ${
            !mobileShowChat && activeThread ? 'hidden md:flex' : 'flex'
          }`}
        >
          {!activeThread ? (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-[#52635B] space-y-2">
              <MessageSquare className="w-8 h-8 text-[#0B3B2C]/50" />
              <p className="text-sm">{t.selectThread}</p>
            </div>
          ) : (
            <>
              {/* Active Thread Header */}
              <div className="px-4 sm:px-6 py-4 border-b border-[#E2E7E4] bg-[#FAFBF9] flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    type="button"
                    onClick={() => setMobileShowChat(false)}
                    className="md:hidden p-1.5 rounded-lg border border-[#E2E7E4] bg-white text-[#111C17] cursor-pointer"
                    aria-label={t.back}
                  >
                    <BackIcon className="w-4 h-4" />
                  </button>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm sm:text-base font-bold text-[#111C17] truncate">
                        {currentUser.id !== activeThread.customerId
                          ? activeThread.customerName
                          : language === 'ar'
                            ? activeThread.storeNameAr
                            : activeThread.storeNameEn}
                      </h2>
                      <button
                        type="button"
                        onClick={() =>
                          navigateTo('storefront', { storeId: activeThread.storeId })
                        }
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0B3B2C] hover:underline shrink-0 cursor-pointer"
                      >
                        <StoreIcon className="w-3 h-3" />
                        <span>{t.visitStore}</span>
                      </button>
                    </div>
                    <p className="text-xs text-[#52635B] truncate mt-0.5">
                      {activeThread.subject}
                    </p>
                  </div>
                </div>

                {/* Linked Order / Product Context Quick Jump */}
                <div className="flex flex-wrap items-center gap-2">
                  {activeThread.listingId && (
                    <button
                      type="button"
                      onClick={() =>
                        navigateTo('product', { listingId: activeThread.listingId })
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-[#E2E7E4] hover:border-[#0B3B2C] text-xs font-semibold text-[#0B3B2C] cursor-pointer"
                    >
                      <Package className="w-3.5 h-3.5" />
                      <span className="max-w-[160px] truncate">
                        {language === 'ar'
                          ? activeThread.listingTitleAr
                          : activeThread.listingTitleEn || activeThread.listingTitleAr}
                      </span>
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}

                  {activeThread.orderId && (
                    <button
                      type="button"
                      onClick={() =>
                        navigateTo(
                          currentUser.role === 'merchant' ? 'merchant-dashboard' : 'account'
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[#FBF6E9] border border-[#C59B38]/40 text-xs font-bold text-[#8E6B16] cursor-pointer"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span className="font-mono-tabular">{activeThread.orderId}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Chronological Messages Area */}
              <div className="flex-1 p-4 sm:p-6 space-y-3 overflow-y-auto bg-[#FAFBF9]/40">
                {activeThread.messages.length === 0 ? (
                  <p className="text-sm text-[#52635B] text-center py-8">
                    {txt(
                      'ابدأ المحادثة الآن بإرسال رسالة نصية أو صورة.',
                      'Start the conversation by sending a message or image.',
                      'Démarrez la conversation en envoyant un message ou une image.'
                    )}
                  </p>
                ) : (
                  activeThread.messages.map((m) => {
                    const isMine = m.senderId === currentUser.id;
                    return (
                      <div
                        key={m.id}
                        className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[82%] sm:max-w-[72%] rounded-2xl px-4 py-2.5 text-sm space-y-2 ${
                            isMine
                              ? 'bg-[#0B3B2C] text-white'
                              : 'bg-white border border-[#E2E7E4] text-[#111C17]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-3 text-[11px] opacity-80">
                            <span className="font-semibold">{m.senderName}</span>
                            <span className="tabular-nums">
                              {new Date(m.createdAt).toLocaleTimeString(dateLocale, {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>

                          {(() => {
                            const safeAttachmentUrl = sanitizeImageUrl(m.attachmentUrl);
                            if (!safeAttachmentUrl) return null;
                            return (
                              <button
                                type="button"
                                onClick={() => setLightboxImageUrl(safeAttachmentUrl)}
                                className="block rounded-xl overflow-hidden border border-black/10 cursor-zoom-in"
                              >
                                <img
                                  src={safeAttachmentUrl}
                                  alt={txt('صورة مرفقة في المحادثة', 'Chat attachment', 'Image jointe')}
                                  loading="lazy"
                                  decoding="async"
                                  referrerPolicy="no-referrer"
                                  className="max-h-60 w-auto object-cover"
                                />
                              </button>
                            );
                          })()}

                          {m.body.trim().length > 0 && (
                            <p className="leading-relaxed whitespace-pre-wrap break-words">
                              {m.body}
                            </p>
                          )}

                          {isMine && (
                            <div
                              className={`flex items-center justify-end gap-1 text-[10px] ${
                                m.isRead ? 'text-[#D4AF37]' : 'text-white/70'
                              }`}
                            >
                              {m.isRead ? (
                                <CheckCheck className="w-3.5 h-3.5" />
                              ) : (
                                <Check className="w-3.5 h-3.5" />
                              )}
                              <span>{m.isRead ? t.seenLabel : t.sentLabel}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={messagesEndRef} />
              </div>

              {/* Pending Image Preview + Composer */}
              <form
                onSubmit={(e) => void handleSend(e)}
                className="p-3 sm:p-4 border-t border-[#E2E7E4] bg-white space-y-2.5"
              >
                {pendingPreviewUrl && (
                  <div className="flex items-center gap-3 p-2 rounded-xl bg-[#FAFBF9] border border-[#E2E7E4]">
                    <img
                      src={pendingPreviewUrl}
                      alt="Preview"
                      className="w-14 h-14 rounded-lg object-cover border border-[#E2E7E4]"
                    />
                    <div className="flex-1 min-w-0 text-xs text-[#52635B] truncate">
                      {pendingFile?.name}
                    </div>
                    <button
                      type="button"
                      onClick={clearPendingImage}
                      className="p-1.5 rounded-lg hover:bg-red-50 text-red-700 cursor-pointer"
                      aria-label={t.delete}
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}

                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    onChange={handleSelectImage}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => fileInputRef.current?.click()}
                    title={t.attachImage}
                    aria-label={t.attachImage}
                    className="h-11 w-11 shrink-0 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] bg-[#FAFBF9] text-[#0B3B2C] inline-flex items-center justify-center cursor-pointer disabled:opacity-60"
                  >
                    <ImagePlus className="w-5 h-5" />
                  </button>

                  <input
                    type="text"
                    value={draft}
                    disabled={sending}
                    onChange={(e) => setDraft(e.target.value)}
                    placeholder={t.typeMessage}
                    className="flex-1 h-11 px-4 rounded-lg border border-[#E2E7E4] text-sm focus:outline-none focus:border-[#0B3B2C]"
                  />

                  <button
                    type="submit"
                    disabled={sending || (!draft.trim() && !pendingFile)}
                    className="h-11 px-4 sm:px-5 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-50 text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">
                      {sending
                        ? txt('جاري الإرسال...', 'Sending...', 'Envoi...')
                        : t.send}
                    </span>
                  </button>
                </div>
              </form>
            </>
          )}
        </section>
      </div>

      {/* Signed Image Lightbox Modal */}
      {lightboxImageUrl && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxImageUrl(null)}
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-3xl max-h-[85vh] bg-white rounded-2xl p-2 shadow-xl"
          >
            <button
              type="button"
              onClick={() => setLightboxImageUrl(null)}
              aria-label="Close preview"
              className="absolute -top-3 -end-3 w-8 h-8 rounded-full bg-[#0B3B2C] text-white inline-flex items-center justify-center shadow cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={sanitizeImageUrl(lightboxImageUrl) ?? ''}
              alt={txt('معاينة الصورة المرفقة', 'Attachment preview', 'Aperçu de la pièce jointe')}
              decoding="async"
              referrerPolicy="no-referrer"
              className="max-h-[80vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </main>
  );
};
