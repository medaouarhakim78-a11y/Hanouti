import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  CheckCheck,
  Lock,
  MessageSquare,
  Package,
  Radio,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { getLocalizedText } from '../i18n/translations';
import type { NotificationItem } from '../types/marketplace';

type NotifFilter = 'all' | 'unread' | 'message' | 'order' | 'find';

export const NotificationsView: React.FC = () => {
  const {
    language,
    t,
    currentUser,
    notifications,
    unreadNotificationsCount,
    unreadMessagesCount,
    realtimeConnected,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
    clearReadNotifications,
    navigateTo,
  } = useMarketplace();

  const [filter, setFilter] = useState<NotifFilter>('all');
  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);
  const BackIcon = language === 'ar' ? ArrowRight : ArrowLeft;
  const dateLocale = language === 'ar' ? 'ar-DZ' : language === 'fr' ? 'fr-DZ' : 'en-GB';

  const filteredNotifications = useMemo(() => {
    return notifications.filter((n) => {
      if (filter === 'unread') return !n.isRead;
      if (filter === 'message') return n.type === 'message';
      if (filter === 'order') return n.type === 'order';
      if (filter === 'find') return n.type === 'find';
      return true;
    });
  }, [notifications, filter]);

  const handleOpenTarget = async (item: NotificationItem) => {
    if (!item.isRead) {
      await markNotificationRead(item.id);
    }
    if (item.type === 'message') {
      navigateTo('messages', item.referenceId ? { threadId: item.referenceId } : undefined);
    } else if (item.type === 'order') {
      if (currentUser?.role === 'merchant') {
        navigateTo('merchant-dashboard');
      } else if (currentUser?.role === 'courier') {
        navigateTo('courier-dashboard');
      } else {
        navigateTo('account');
      }
    } else if (item.type === 'complaint') {
      navigateTo('complaints');
    } else if (item.type === 'find') {
      navigateTo('find');
    }
  };

  if (!currentUser) {
    return (
      <main className="max-w-2xl mx-auto px-4 sm:px-6 py-12">
        <section className="bg-white border border-[#E2E7E4] rounded-2xl p-8 text-center space-y-4">
          <div className="w-12 h-12 mx-auto rounded-xl bg-[#EBF3EF] text-[#0B3B2C] inline-flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <h1 className="text-xl font-bold text-[#111C17]">{t.notificationsCenter}</h1>
          <p className="text-sm text-[#52635B]">
            {txt(
              'يرجى تسجيل الدخول لمتابعة إشعارات الطلبات والرسائل الفورية.',
              'Please sign in to view your real-time order and message notifications.',
              'Veuillez vous connecter pour consulter vos notifications en temps réel.'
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

  const readCount = notifications.filter((n) => n.isRead).length;

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-6">
      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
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
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#52635B] hover:text-[#0B3B2C] cursor-pointer"
          >
            <BackIcon className="w-4 h-4" />
            <span>{t.back}</span>
          </button>

          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-xl sm:text-2xl font-bold text-[#111C17] flex items-center gap-2">
              <Bell className="w-5 h-5 text-[#0B3B2C]" />
              <span>{t.notificationsCenter}</span>
            </h1>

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
                  : txt('جاري المزامنة...', 'Syncing...', 'Synchronisation...')}
              </span>
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigateTo('messages')}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] bg-white text-xs sm:text-sm font-semibold text-[#0B3B2C] cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            <span>{t.messagesTitle}</span>
            {unreadMessagesCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-[#C59B38] text-[#111C17] text-[11px] font-bold tabular-nums">
                {unreadMessagesCount}
              </span>
            )}
          </button>

          {unreadNotificationsCount > 0 && (
            <button
              type="button"
              onClick={() => void markAllNotificationsRead()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <CheckCheck className="w-4 h-4" />
              <span>{t.markAllRead}</span>
            </button>
          )}

          {readCount > 0 && (
            <button
              type="button"
              onClick={() => void clearReadNotifications()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-200 hover:bg-red-50 text-red-700 text-xs sm:text-sm font-semibold cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
              <span>{t.clearReadNotifications}</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="bg-white border border-[#E2E7E4] rounded-2xl p-2.5 flex items-center gap-1.5 overflow-x-auto">
        {(
          [
            ['all', txt('الكل', 'All', 'Toutes'), notifications.length],
            ['unread', txt('غير مقروءة', 'Unread', 'Non lues'), unreadNotificationsCount],
            [
              'message',
              txt('الرسائل', 'Messages', 'Messages'),
              notifications.filter((n) => n.type === 'message').length,
            ],
            [
              'order',
              txt('الطلبات', 'Orders', 'Commandes'),
              notifications.filter((n) => n.type === 'order').length,
            ],
            [
              'find',
              'HANOUTI FIND',
              notifications.filter((n) => n.type === 'find').length,
            ],
          ] as const
        ).map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              filter === key
                ? 'bg-[#0B3B2C] text-white'
                : 'text-[#52635B] hover:bg-[#FAFBF9] hover:text-[#111C17]'
            }`}
          >
            {label} <span className="tabular-nums opacity-80">({count})</span>
          </button>
        ))}
      </div>

      {/* Notifications List */}
      {filteredNotifications.length === 0 ? (
        <section className="bg-white border border-[#E2E7E4] rounded-2xl p-10 text-center space-y-2">
          <Bell className="w-8 h-8 mx-auto text-[#0B3B2C]/40" />
          <p className="text-sm font-semibold text-[#111C17]">
            {txt(
              'لا توجد إشعارات في هذا التصنيف حالياً.',
              'No notifications in this filter yet.',
              'Aucune notification dans cette catégorie.'
            )}
          </p>
          <p className="text-xs text-[#52635B]">
            {txt(
              'ستصلك التنبيهات هنا فوراً عند وصول رسالة جديدة أو طلب أو تحديث حالة الطلب.',
              'Alerts appear here instantly when a new message, order, or status update arrives.',
              'Les alertes apparaissent ici instantanément lors des nouveaux messages ou commandes.'
            )}
          </p>
        </section>
      ) : (
        <section className="bg-white border border-[#E2E7E4] rounded-2xl divide-y divide-[#E2E7E4]">
          {filteredNotifications.map((n) => {
            const Icon =
              n.type === 'message'
                ? MessageSquare
                : n.type === 'order'
                  ? Package
                  : n.type === 'find'
                    ? Search
                  : n.type === 'complaint'
                    ? ShieldAlert
                    : Bell;

            return (
              <article
                key={n.id}
                className={`p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors ${
                  n.isRead ? 'bg-white' : 'bg-[#EBF3EF]/40'
                }`}
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <span
                    className={`w-10 h-10 rounded-xl inline-flex items-center justify-center shrink-0 ${
                      n.isRead
                        ? 'bg-[#FAFBF9] border border-[#E2E7E4] text-[#52635B]'
                        : 'bg-[#0B3B2C] text-[#D4AF37]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </span>

                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      {!n.isRead && (
                        <span
                          className="w-2 h-2 rounded-full bg-[#C59B38] shrink-0"
                          aria-hidden="true"
                        />
                      )}
                      <h2 className="text-sm font-bold text-[#111C17]">
                        {language === 'ar' ? n.titleAr : language === 'fr' ? n.titleFr || n.titleEn : n.titleEn}
                      </h2>
                      <span className="text-[11px] text-[#52635B] tabular-nums">
                        {new Date(n.createdAt).toLocaleString(dateLocale, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm text-[#52635B] leading-relaxed break-words">
                      {language === 'ar' ? n.bodyAr : language === 'fr' ? n.bodyFr || n.bodyEn : n.bodyEn}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {(n.type === 'message' || n.type === 'order' || n.type === 'complaint' || n.type === 'find') && (
                    <button
                      type="button"
                      onClick={() => void handleOpenTarget(n)}
                      className="px-3 py-1.5 rounded-lg border border-[#0B3B2C]/30 bg-white hover:bg-[#EBF3EF] text-xs font-semibold text-[#0B3B2C] cursor-pointer"
                    >
                      {n.type === 'message'
                        ? txt('فتح المحادثة', 'Open Chat', 'Ouvrir')
                        : n.type === 'order'
                          ? txt('عرض الطلب', 'View Order', 'Voir commande')
                          : n.type === 'find'
                            ? 'HANOUTI FIND'
                            : txt('عرض الشكوى', 'View Complaint', 'Voir')}
                    </button>
                  )}

                  {!n.isRead && (
                    <button
                      type="button"
                      onClick={() => void markNotificationRead(n.id)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] bg-white text-xs font-medium text-[#0B3B2C] cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{txt('مقروء', 'Mark read', 'Lu')}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void deleteNotification(n.id)}
                    aria-label={t.deleteNotification}
                    title={t.deleteNotification}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 hover:bg-red-50 text-xs font-medium text-red-700 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span className="sm:hidden">{t.deleteNotification}</span>
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
};
