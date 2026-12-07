import React from 'react';
import {
  AlertTriangle,
  Banknote,
  Clock,
  Flag,
  Package,
  ShoppingBag,
  Store as StoreIcon,
  Users,
} from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { formatDzd, getLocalizedText, getOrderStatusLabel } from '../../i18n/translations';
import { computeAdminPlatformStats } from '../../utils/admin';
import type { AdminTimeRange, OrderStatus } from '../../types/marketplace';

export type AdminSectionKey =
  | 'overview'
  | 'customers'
  | 'merchants'
  | 'couriers'
  | 'listings'
  | 'catalog'
  | 'orders'
  | 'reviews'
  | 'find'
  | 'categories'
  | 'complaints'
  | 'roles-audit';

interface AdminOverviewTabProps {
  onSelectSection: (section: AdminSectionKey) => void;
}

const ORDER_STATUSES: OrderStatus[] = [
  'new',
  'pending',
  'confirmed',
  'preparing',
  'ready',
  'shipped',
  'delivered',
  'cancelled',
];

export const AdminOverviewTab: React.FC<AdminOverviewTabProps> = ({ onSelectSection }) => {
  const {
    language,
    adminProfiles,
    stores,
    listings,
    orders,
    reviewReports,
    complaints,
    categoryRecords,
    adminStats,
    adminTimeRange,
    setAdminTimeRange,
    adminAuditLogs,
  } = useMarketplace();

  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);

  const stats =
    adminStats ??
    computeAdminPlatformStats({
      profiles: adminProfiles,
      stores,
      listings,
      orders,
      reviewReports,
      complaints,
      categories: categoryRecords,
      range: adminTimeRange,
    });

  const timeframeOptions: Array<{ key: AdminTimeRange; label: string }> = [
    { key: 'today', label: txt('اليوم', 'Today', "Aujourd'hui") },
    { key: '7d', label: txt('7 أيام', '7 Days', '7 jours') },
    { key: '30d', label: txt('30 يوماً', '30 Days', '30 jours') },
    { key: '90d', label: txt('90 يوماً', '90 Days', '90 jours') },
    { key: 'all', label: txt('كل الوقت', 'All Time', 'Tout') },
  ];

  const kpis = [
    {
      label: txt('إجمالي المبيعات (DZD)', 'Gross Sales (DZD)', 'Ventes brutes (DZD)'),
      value: formatDzd(stats.grossSalesDzd, language),
      sub: `${txt('تم تسليمها:', 'Delivered:', 'Livrées :')} ${formatDzd(stats.deliveredSalesDzd, language)}`,
      icon: Banknote,
      accent: 'text-[#0B3B2C]',
    },
    {
      label: txt('الطلبات في الفترة', 'Orders in Period', 'Commandes'),
      value: String(stats.ordersTotal),
      sub: `${stats.ordersActive} ${txt('نشطة', 'active', 'actives')} · ${stats.ordersDelivered} ${txt('مسلمة', 'delivered', 'livrées')} · ${stats.ordersCancelled} ${txt('ملغاة', 'cancelled', 'annulées')}`,
      icon: ShoppingBag,
      accent: 'text-[#111C17]',
    },
    {
      label: txt('الحسابات المسجلة حسب النوع', 'Registered Accounts by Type', 'Comptes inscrits par type'),
      value: String(stats.customersTotal + stats.merchantsTotal + stats.couriersTotal),
      sub: `${stats.customersTotal} ${txt('عميل', 'customers', 'clients')} · ${stats.merchantsTotal} ${txt('تاجر', 'merchants', 'commerçants')} · ${stats.couriersTotal} ${txt('عامل توصيل', 'couriers', 'livreurs')} · ${stats.customersSuspended} ${txt('عميل معطل', 'suspended customers', 'clients suspendus')}`,
      icon: Users,
      accent: 'text-[#111C17]',
    },
    {
      label: txt('المتاجر المسجلة', 'Registered Stores', 'Boutiques'),
      value: String(stats.storesTotal),
      sub: `${stats.storesApproved} ${txt('معتمد', 'approved', 'approuvées')} · ${stats.storesPending} ${txt('قيد المراجعة', 'pending', 'en attente')} · ${stats.storesSuspendedOrRejected} ${txt('موقوف', 'blocked', 'bloquées')}`,
      icon: StoreIcon,
      accent: 'text-[#0B3B2C]',
    },
    {
      label: txt('المنتجات والخدمات', 'Products & Services', 'Produits & Services'),
      value: String(stats.productsTotal + stats.servicesTotal),
      sub: `${stats.productsTotal} ${txt('منتج', 'products', 'produits')} · ${stats.servicesTotal} ${txt('خدمة', 'services', 'services')} · ${stats.listingsHiddenOrRejected} ${txt('مخفي/مرفوض', 'hidden', 'masquées')}`,
      icon: Package,
      accent: 'text-[#111C17]',
    },
    {
      label: txt('قوائم المراجعة والشكاوى', 'Moderation & Support', 'Modération & Support'),
      value: String(stats.openComplaints + stats.pendingReviewReports + stats.storesPending),
      sub: `${stats.pendingReviewReports} ${txt('بلاغ تقييم', 'reports', 'signalements')} · ${stats.openComplaints} ${txt('شكوى مفتوحة', 'complaints', 'réclamations')}`,
      icon: Flag,
      accent: 'text-amber-700',
    },
  ];

  const totalOrdersCount = Math.max(1, orders.length);

  return (
    <div className="space-y-6">
      {/* Timeframe Filter Header */}
      <div className="bg-white border border-[#E2E7E4] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="text-base font-bold text-[#111C17]">
            {txt('مؤشرات الأداء الفورية من قاعدة البيانات', 'Live Platform Statistics', 'Statistiques en direct')}
          </h2>
          <p className="text-xs text-[#52635B]">
            {txt(
              'يتم احتساب الإحصائيات مباشرة من Supabase بدون أي بيانات تجريبية.',
              'Computed directly from Supabase records across wilaya of Chlef.',
              'Calculées directement depuis Supabase.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {timeframeOptions.map((opt) => (
            <button
              key={opt.key}
              type="button"
              onClick={() => setAdminTimeRange(opt.key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                adminTimeRange === opt.key
                  ? 'bg-[#0B3B2C] text-white'
                  : 'bg-[#FAFBF9] border border-[#E2E7E4] text-[#52635B] hover:border-[#0B3B2C]'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.label}
              className="bg-white border border-[#E2E7E4] rounded-xl p-5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#52635B]">{item.label}</span>
                <Icon className="w-4 h-4 text-[#8E6B16]" />
              </div>
              <div className={`text-2xl font-bold tabular-nums ${item.accent}`}>{item.value}</div>
              <div className="text-xs text-[#52635B] leading-relaxed">{item.sub}</div>
            </div>
          );
        })}
      </section>

      {/* Split Lower Workspace: Order Distribution + Action Queues */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#E2E7E4] rounded-xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#111C17]">
              {txt('توزيع حالات الطلبات الحالية', 'Order Status Breakdown', 'Répartition des commandes')}
            </h3>
            <button
              type="button"
              onClick={() => onSelectSection('orders')}
              className="text-xs font-semibold text-[#0B3B2C] hover:underline cursor-pointer"
            >
              {txt('إدارة الطلبات ←', 'Manage Orders →', 'Voir commandes →')}
            </button>
          </div>

          <div className="space-y-2.5">
            {ORDER_STATUSES.map((st) => {
              const count = orders.filter((o) => o.status === st).length;
              const pct = orders.length > 0 ? Math.round((count / totalOrdersCount) * 100) : 0;
              return (
                <div key={st} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#111C17]">
                      {getOrderStatusLabel(st, language)}
                    </span>
                    <span className="text-[#52635B] tabular-nums">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-[#FAFBF9] border border-[#E2E7E4] overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        st === 'cancelled'
                          ? 'bg-red-500'
                          : st === 'delivered'
                            ? 'bg-[#0B3B2C]'
                            : 'bg-[#C59B38]'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#E2E7E4] rounded-xl p-5 space-y-4">
          <h3 className="text-sm font-bold text-[#111C17]">
            {txt('مهام تتطلب مراجعة إدارية', 'Items Requiring Attention', 'Actions requises')}
          </h3>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onSelectSection('merchants')}
              className="w-full p-3.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] bg-[#FAFBF9] flex items-center justify-between text-start cursor-pointer"
            >
              <span className="text-xs sm:text-sm font-semibold text-[#111C17]">
                {txt('طلبات اعتماد متاجر جديدة', 'Pending Store Approvals', 'Boutiques en attente')}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-xs font-bold tabular-nums">
                {stats.storesPending}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectSection('reviews')}
              className="w-full p-3.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] bg-[#FAFBF9] flex items-center justify-between text-start cursor-pointer"
            >
              <span className="text-xs sm:text-sm font-semibold text-[#111C17]">
                {txt('بلاغات التقييمات المعلقة', 'Pending Review Reports', 'Signalements en attente')}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-red-100 text-red-800 text-xs font-bold tabular-nums">
                {stats.pendingReviewReports}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectSection('complaints')}
              className="w-full p-3.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] bg-[#FAFBF9] flex items-center justify-between text-start cursor-pointer"
            >
              <span className="text-xs sm:text-sm font-semibold text-[#111C17]">
                {txt('شكاوى وبلاغات العملاء المفتوحة', 'Open Support Complaints', 'Réclamations ouvertes')}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-xs font-bold tabular-nums">
                {stats.openComplaints}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectSection('categories')}
              className="w-full p-3.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] bg-[#FAFBF9] flex items-center justify-between text-start cursor-pointer"
            >
              <span className="text-xs sm:text-sm font-semibold text-[#111C17]">
                {txt('التصنيفات النشطة في السوق', 'Active Marketplace Categories', 'Catégories actives')}
              </span>
              <span className="px-2 py-0.5 rounded-md bg-[#EBF3EF] text-[#0B3B2C] text-xs font-bold tabular-nums">
                {stats.categoriesActive}
              </span>
            </button>
          </div>
        </div>
      </section>

      {/* Latest Audit Log Preview */}
      <section className="bg-white border border-[#E2E7E4] rounded-xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#0B3B2C]" />
            <h3 className="text-sm font-bold text-[#111C17]">
              {txt('آخر الإجراءات الإدارية المسجلة', 'Recent Admin Audit Entries', 'Dernières actions d’audit')}
            </h3>
          </div>
          <button
            type="button"
            onClick={() => onSelectSection('roles-audit')}
            className="text-xs font-semibold text-[#0B3B2C] hover:underline cursor-pointer"
          >
            {txt('فتح السجل الكامل', 'View Full Log', 'Voir tout')}
          </button>
        </div>

        {adminAuditLogs.length === 0 ? (
          <div className="p-4 rounded-lg bg-[#FAFBF9] border border-[#E2E7E4] text-xs text-[#52635B] flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#8E6B16]" />
            <span>
              {txt(
                'لم تُسجل أي إجراءات إدارية بعد.',
                'No admin audit entries recorded yet.',
                'Aucune entrée dans le journal d’audit.'
              )}
            </span>
          </div>
        ) : (
          <div className="divide-y divide-[#E2E7E4]">
            {adminAuditLogs.slice(0, 6).map((log) => (
              <div
                key={log.id}
                className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-[#111C17]">
                    {language === 'ar' ? log.summaryAr : log.summaryEn}
                  </div>
                  <div className="text-[#52635B]">
                    {log.actorName} ({log.actorRole}) · {log.entityType}:{log.entityId}
                    {log.reason ? ` · ${log.reason}` : ''}
                  </div>
                </div>
                <span className="font-mono-tabular text-[11px] text-[#52635B] shrink-0">
                  {new Date(log.createdAt).toLocaleString(
                    language === 'ar' ? 'ar-DZ' : language === 'fr' ? 'fr-FR' : 'en-GB'
                  )}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
