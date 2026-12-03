import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { formatDzd, getLocalizedText } from '../../i18n/translations';
import type { Language, Listing } from '../../types/marketplace';
import type { MerchantAnalyticsData, MerchantMetrics } from './merchantTypes';

interface MerchantAnalyticsTabProps {
  language: Language;
  metrics: MerchantMetrics;
  analyticsData: MerchantAnalyticsData;
  storeListings: Listing[];
  outOfStockLabel: string;
  productBadgeLabel: string;
  serviceBadgeLabel: string;
}

export const MerchantAnalyticsTab: React.FC<MerchantAnalyticsTabProps> = ({
  language,
  metrics,
  analyticsData,
  storeListings,
  outOfStockLabel,
  productBadgeLabel,
  serviceBadgeLabel,
}) => {
  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);

  return (
    <div className="space-y-6">
      {/* Completed, Active & Cancelled Orders Summary */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-[#E2E7E4] rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#52635B]">
            {txt('الطلبات المكتملة (تم التوصيل)', 'Completed Orders', 'Commandes livrées')}
          </div>
          <div className="text-2xl font-bold text-[#0B3B2C] tabular-nums">
            {metrics.deliveredCount}{' '}
            <span className="text-xs font-medium text-[#52635B]">({metrics.completionRate}%)</span>
          </div>
          <div className="text-xs font-semibold text-[#111C17] tabular-nums">
            {formatDzd(metrics.deliveredRevenueDzd, language)}
          </div>
        </div>

        <div className="bg-white border border-[#E2E7E4] rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#52635B]">
            {txt('الطلبات قيد المعالجة والتوصيل', 'Orders In Progress', 'Commandes en cours')}
          </div>
          <div className="text-2xl font-bold text-[#8E6B16] tabular-nums">
            {metrics.inProgressCount}
          </div>
          <div className="text-xs font-semibold text-[#111C17] tabular-nums">
            {formatDzd(metrics.inProgressRevenueDzd, language)}
          </div>
        </div>

        <div className="bg-white border border-[#E2E7E4] rounded-xl p-5 space-y-1.5">
          <div className="text-xs font-medium text-[#52635B]">
            {txt('الطلبات الملغاة', 'Cancelled Orders', 'Commandes annulées')}
          </div>
          <div className="text-2xl font-bold text-red-700 tabular-nums">
            {metrics.cancelledCount}{' '}
            <span className="text-xs font-medium text-[#52635B]">
              ({metrics.cancellationRate}%)
            </span>
          </div>
          <div className="text-xs font-semibold text-[#52635B] tabular-nums">
            {formatDzd(metrics.cancelledValueDzd, language)}
          </div>
        </div>
      </section>

      {/* Daily & Monthly Sales */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#111C17]">
                {txt('المبيعات اليومية (آخر 7 أيام)', 'Daily Sales (Last 7 Days)', 'Ventes quotidiennes (7 jours)')}
              </h3>
              <p className="text-xs text-[#52635B] mt-0.5 tabular-nums">
                {txt('مبيعات اليوم: ', "Today's sales: ", "Ventes d'aujourd'hui : ")}
                <strong className="text-[#0B3B2C]">
                  {formatDzd(analyticsData.todaySalesDzd, language)}
                </strong>
              </p>
            </div>
            <span className="text-xs font-semibold text-[#52635B]">DZD</span>
          </div>

          {analyticsData.maxDailySales === 0 ? (
            <div className="py-8 text-center text-xs sm:text-sm text-[#52635B]">
              {txt(
                'لا توجد مبيعات مسجلة خلال آخر 7 أيام.',
                'No sales recorded in the last 7 days.',
                'Aucune vente enregistrée au cours des 7 derniers jours.'
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {analyticsData.dailyBuckets.map((day) => {
                const pct =
                  analyticsData.maxDailySales > 0
                    ? Math.round((day.salesDzd / analyticsData.maxDailySales) * 100)
                    : 0;
                return (
                  <div key={day.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#111C17]">{day.label}</span>
                      <span className="tabular-nums text-[#52635B]">
                        {day.count} {txt('طلب', 'orders', 'cmd')} ·{' '}
                        <strong className="text-[#0B3B2C]">
                          {formatDzd(day.salesDzd, language)}
                        </strong>
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#FAFBF9] border border-[#E2E7E4] overflow-hidden">
                      <div
                        className="h-full bg-[#0B3B2C] rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#111C17]">
                {txt('المبيعات الشهرية (آخر 6 أشهر)', 'Monthly Sales (Last 6 Months)', 'Ventes mensuelles (6 mois)')}
              </h3>
              <p className="text-xs text-[#52635B] mt-0.5 tabular-nums">
                {txt('مبيعات هذا الشهر: ', 'This month: ', 'Ce mois-ci : ')}
                <strong className="text-[#8E6B16]">
                  {formatDzd(analyticsData.currentMonthSalesDzd, language)}
                </strong>
              </p>
            </div>
            <span className="text-xs font-semibold text-[#52635B]">DZD</span>
          </div>

          {analyticsData.maxMonthlySales === 0 ? (
            <div className="py-8 text-center text-xs sm:text-sm text-[#52635B]">
              {txt(
                'لا توجد مبيعات شهرية مسجلة حتى الآن.',
                'No monthly sales recorded yet.',
                'Aucune vente mensuelle enregistrée.'
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {analyticsData.monthlyBuckets.map((m) => {
                const pct =
                  analyticsData.maxMonthlySales > 0
                    ? Math.round((m.salesDzd / analyticsData.maxMonthlySales) * 100)
                    : 0;
                return (
                  <div key={m.key} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#111C17]">{m.label}</span>
                      <span className="tabular-nums text-[#52635B]">
                        {m.count} {txt('طلب', 'orders', 'cmd')} ·{' '}
                        <strong className="text-[#8E6B16]">
                          {formatDzd(m.salesDzd, language)}
                        </strong>
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-[#FAFBF9] border border-[#E2E7E4] overflow-hidden">
                      <div
                        className="h-full bg-[#C59B38] rounded-full transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* Top Selling Products & Services */}
      <section className="bg-white border border-[#E2E7E4] rounded-2xl overflow-hidden">
        <div className="p-5 sm:p-6 border-b border-[#E2E7E4] flex items-center justify-between gap-3">
          <h3 className="text-base font-bold text-[#111C17]">
            {txt(
              'المنتجات والخدمات الأكثر مبيعاً',
              'Top Selling Products & Services',
              'Produits et services les plus demandés'
            )}
          </h3>
          <span className="text-xs text-[#52635B]">
            {txt('محسوبة من الطلبات الحقيقية', 'Calculated from live orders', 'Calculé sur les commandes réelles')}
          </span>
        </div>

        {analyticsData.topProducts.length === 0 ? (
          <div className="p-8 text-center text-xs sm:text-sm text-[#52635B]">
            {txt(
              'ستظهر هنا المنتجات والخدمات الأكثر مبيعاً بمجرد استقبال أول طلب.',
              'Top selling items will appear here once your store receives orders.',
              'Vos meilleures ventes apparaîtront ici dès les premières commandes.'
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-start text-xs sm:text-sm">
              <thead className="bg-[#FAFBF9] border-b border-[#E2E7E4] text-[#52635B]">
                <tr>
                  <th className="py-3 px-4 text-start font-semibold">#</th>
                  <th className="py-3 px-4 text-start font-semibold">
                    {txt('العنصر', 'Item', 'Article')}
                  </th>
                  <th className="py-3 px-4 text-end font-semibold">
                    {txt('الكمية المباعة', 'Units Sold', 'Quantité')}
                  </th>
                  <th className="py-3 px-4 text-end font-semibold">
                    {txt('إجمالي المبيعات', 'Revenue', 'Revenus')}
                  </th>
                  <th className="py-3 px-4 text-end font-semibold">
                    {txt('المخزون الحالي', 'Current Stock', 'Stock actuel')}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E7E4]">
                {analyticsData.topProducts.map((row, idx) => {
                  const matched = storeListings.find((l) => l.id === row.listingId);
                  return (
                    <tr key={`${row.listingId}-${idx}`} className="hover:bg-[#FAFBF9]/60">
                      <td className="py-3 px-4 font-mono-tabular text-[#52635B]">{idx + 1}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#111C17]">
                          {getLocalizedText(language, row.titleAr, row.titleEn, row.titleEn)}
                        </div>
                        {matched && (
                          <div className="text-[11px] text-[#52635B]">
                            {matched.type === 'service' ? serviceBadgeLabel : productBadgeLabel}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4 text-end font-bold tabular-nums text-[#111C17]">
                        {row.units}
                      </td>
                      <td className="py-3 px-4 text-end font-bold tabular-nums text-[#0B3B2C]">
                        {formatDzd(row.revenueDzd, language)}
                      </td>
                      <td className="py-3 px-4 text-end tabular-nums text-[#52635B]">
                        {matched ? (
                          matched.stock === 0 ? (
                            <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              {outOfStockLabel}
                            </span>
                          ) : (
                            matched.stock
                          )
                        ) : (
                          '—'
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
