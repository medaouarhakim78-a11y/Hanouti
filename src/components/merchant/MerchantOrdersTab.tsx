import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Clock,
  MapPin,
  MessageSquare,
  Phone,
  Truck,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  formatDzd,
  getCommuneLabel,
  getLocalizedText,
  getOrderStatusLabel,
  getVehicleTypeLabel,
  getWilayaLabel,
} from '../../i18n/translations';
import type { CourierSummary, Language, OrderStatus, Store } from '../../types/marketplace';
import { DeliveryRouteMap } from '../maps/LazyMaps';
import type {
  AssignCourierHandler,
  MerchantMetrics,
  MessageCustomerHandler,
  OrderActionHandler,
  OrderFilter,
  StoreScopedOrder,
} from './merchantTypes';

interface MerchantOrdersTabProps {
  language: Language;
  store: Store;
  storeOrders: StoreScopedOrder[];
  filteredOrders: StoreScopedOrder[];
  metrics: MerchantMetrics;
  orderFilter: OrderFilter;
  updatingOrderId: string | null;
  availableCouriers: CourierSummary[];
  assigningOrderId: string | null;
  noOrdersLabel: string;
  onFilterChange: (filter: OrderFilter) => void;
  onOrderAction: OrderActionHandler;
  onAssignCourier: AssignCourierHandler;
  onMessageCustomer: MessageCustomerHandler;
}

const ALL_ORDER_STATUSES: OrderStatus[] = [
  'new',
  'pending',
  'confirmed',
  'preparing',
  'ready',
  'shipped',
  'delivered',
  'cancelled',
];

export const MerchantOrdersTab: React.FC<MerchantOrdersTabProps> = ({
  language,
  store,
  storeOrders,
  filteredOrders,
  metrics,
  orderFilter,
  updatingOrderId,
  availableCouriers,
  assigningOrderId,
  noOrdersLabel,
  onFilterChange,
  onOrderAction,
  onAssignCourier,
  onMessageCustomer,
}) => {
  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);
  const dateLocale = language === 'ar' ? 'ar-DZ' : language === 'fr' ? 'fr-DZ' : 'en-GB';
  const [selectedCouriers, setSelectedCouriers] = useState<Record<string, string>>({});

  return (
    <div className="space-y-5">
      {/* Order Filter Bar */}
      <div className="bg-white border border-[#E2E7E4] rounded-2xl p-3 flex items-center gap-1.5 overflow-x-auto">
        {(
          [
            ['all', txt('الكل', 'All', 'Toutes'), storeOrders.length],
            ['pending', txt('جديد / بانتظار التأكيد', 'New / Pending', 'Nouvelles / En attente'), metrics.pendingCount],
            [
              'active',
              txt('قيد التحضير والتوصيل', 'In Progress', 'En cours'),
              metrics.inProgressCount - metrics.pendingCount,
            ],
            ['delivered', txt('تم التسليم', 'Delivered', 'Livrées'), metrics.deliveredCount],
            ['cancelled', txt('ملغى', 'Cancelled', 'Annulées'), metrics.cancelledCount],
          ] as const
        ).map(([key, label, count]) => (
          <button
            key={key}
            type="button"
            onClick={() => onFilterChange(key)}
            className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              orderFilter === key
                ? 'bg-[#0B3B2C] text-white'
                : 'text-[#52635B] hover:bg-[#FAFBF9] hover:text-[#111C17]'
            }`}
          >
            {label} <span className="tabular-nums opacity-80">({count})</span>
          </button>
        ))}
      </div>

      {filteredOrders.length === 0 ? (
        <div className="bg-white border border-[#E2E7E4] rounded-2xl p-10 text-center text-sm text-[#52635B]">
          {noOrdersLabel}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredOrders.map((order) => {
            const awaitingDecision = order.status === 'new' || order.status === 'pending';
            const canAssignCourier = order.status !== 'cancelled' && order.status !== 'delivered';
            const chosenCourierId =
              selectedCouriers[order.id] ?? order.courierId ?? (availableCouriers[0]?.id || '');

            return (
              <article
                key={order.id}
                className="bg-white border border-[#E2E7E4] rounded-2xl p-5 sm:p-6 space-y-4"
              >
                {/* Order Header */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#E2E7E4]">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono-tabular font-bold text-sm sm:text-base text-[#0B3B2C]">
                        {order.id}
                      </span>
                      <span aria-hidden="true" className="text-[#E2E7E4]">
                        |
                      </span>
                      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111C17]">
                        {order.status === 'delivered' ? (
                          <CheckCircle2 className="w-4 h-4 text-[#0B3B2C]" />
                        ) : order.status === 'cancelled' ? (
                          <XCircle className="w-4 h-4 text-red-700" />
                        ) : (
                          <Clock className="w-4 h-4 text-[#C59B38]" />
                        )}
                        {getOrderStatusLabel(order.status, language)}
                      </span>
                      <span aria-hidden="true" className="text-[#E2E7E4]">
                        |
                      </span>
                      <span className="text-xs text-[#52635B]">
                        {new Date(order.createdAt).toLocaleString(dateLocale, {
                          dateStyle: 'medium',
                          timeStyle: 'short',
                        })}
                      </span>
                    </div>
                  </div>

                  <div className="text-start sm:text-end space-y-0.5">
                    <div className="text-sm sm:text-base font-bold text-[#0B3B2C] tabular-nums">
                      {txt('حصة متجرك: ', 'Store Total: ', 'Total boutique : ')}
                      {formatDzd(order.storeSubtotal, language)}
                    </div>
                    <div className="text-xs text-[#52635B] tabular-nums">
                      {txt('التوصيل: ', 'Delivery: ', 'Livraison : ')}
                      {order.deliveryFeeDzd === 0
                        ? txt('مجاني', 'Free', 'Gratuit')
                        : formatDzd(order.deliveryFeeDzd, language)}
                    </div>
                  </div>
                </div>

                {/* Customer & Items Grid */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5 space-y-2 text-xs sm:text-sm">
                    <div className="text-xs font-semibold text-[#52635B]">
                      {txt(
                        'معلومات الزبون والتوصيل',
                        'Customer & Delivery Info',
                        'Client & Livraison'
                      )}
                    </div>
                    <div className="font-bold text-[#111C17]">{order.customerName}</div>
                    <div className="flex items-center gap-1.5 text-[#52635B] font-mono-tabular">
                      <Phone className="w-3.5 h-3.5 text-[#0B3B2C]" />
                      <span>{order.customerPhone}</span>
                    </div>
                    <div className="flex items-start gap-1.5 text-[#52635B]">
                      <MapPin className="w-3.5 h-3.5 text-[#0B3B2C] shrink-0 mt-0.5" />
                      <span>
                        {getCommuneLabel(order.commune, language)}،{' '}
                        {getWilayaLabel(order.wilaya, language)} — {order.deliveryAddress}
                      </span>
                    </div>
                    {order.notes && (
                      <p className="text-xs text-[#8E6B16] pt-1">
                        {txt(
                          `ملاحظة الزبون: ${order.notes}`,
                          `Note: ${order.notes}`,
                          `Note : ${order.notes}`
                        )}
                      </p>
                    )}
                  </div>

                  <div className="lg:col-span-7 space-y-2">
                    <div className="text-xs font-semibold text-[#52635B]">
                      {txt(
                        'العناصر المطلوبة من متجرك',
                        'Ordered Items from Your Store',
                        'Articles commandés'
                      )}
                    </div>
                    <div className="border border-[#E2E7E4] rounded-xl divide-y divide-[#E2E7E4]">
                      {order.myItems.map((item, idx) => (
                        <div
                          key={`${item.listingId}-${idx}`}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs sm:text-sm"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-[#111C17]">
                              {getLocalizedText(language, item.titleAr, item.titleEn, item.titleEn)}
                            </span>
                            <span className="text-[#52635B] ms-2 tabular-nums">
                              ×{item.quantity} ({formatDzd(item.unitPriceDzd, language)})
                            </span>
                          </div>
                          <span className="font-bold text-[#111C17] tabular-nums shrink-0">
                            {formatDzd(item.unitPriceDzd * item.quantity, language)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Courier Assignment Card */}
                <div className="bg-[#FAFBF9] border border-[#E2E7E4] rounded-xl p-3.5 sm:p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-1.5 text-xs font-bold text-[#111C17]">
                      <Truck className="w-4 h-4 text-[#0B3B2C]" />
                      <span>
                        {txt('التوصيل وعامل التوصيل', 'Delivery & Assigned Courier', 'Livreur assigné')}
                      </span>
                    </div>
                    {order.courierId ? (
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#0B3B2C] font-semibold">
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>{order.courierName}</span>
                        {order.courierPhone && (
                          <span className="font-mono-tabular text-[#52635B]">
                            ({order.courierPhone})
                          </span>
                        )}
                      </div>
                    ) : (
                      <p className="text-xs text-[#52635B]">
                        {txt(
                          'لم يتم تعيين عامل توصيل لهذا الطلب بعد.',
                          'No courier assigned to this order yet.',
                          'Aucun livreur assigné pour le moment.'
                        )}
                      </p>
                    )}
                  </div>

                  {canAssignCourier && (
                    <div className="flex flex-wrap items-center gap-2">
                      {availableCouriers.length === 0 ? (
                        <span className="text-xs text-[#52635B]">
                          {txt(
                            'لا يوجد عمال توصيل مسجلون حالياً',
                            'No registered couriers available',
                            'Aucun livreur enregistré'
                          )}
                        </span>
                      ) : (
                        <>
                          <select
                            value={chosenCourierId}
                            disabled={assigningOrderId === order.id}
                            onChange={(e) =>
                              setSelectedCouriers((prev) => ({
                                ...prev,
                                [order.id]: e.target.value,
                              }))
                            }
                            className="h-9 px-3 rounded-lg border border-[#E2E7E4] bg-white text-xs font-medium text-[#111C17]"
                          >
                            {availableCouriers.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.fullName} — {getCommuneLabel(c.commune, language)} (
                                {getVehicleTypeLabel(c.vehicleType, language)})
                                {!c.isAvailable
                                  ? ` [${txt('غير متاح', 'Busy', 'Indispo')}]`
                                  : ''}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            disabled={!chosenCourierId || assigningOrderId === order.id}
                            onClick={() => void onAssignCourier(order.id, chosenCourierId)}
                            className="h-9 px-3.5 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                          >
                            {assigningOrderId === order.id
                              ? txt('جاري الإسناد...', 'Assigning...', 'Attribution...')
                              : order.courierId
                                ? txt('تغيير المندوب', 'Reassign Courier', 'Changer livreur')
                                : txt('تعيين عامل توصيل', 'Assign Courier', 'Assigner livreur')}
                          </button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                {/* Order Delivery GPS Map */}
                {typeof order.deliveryLatitude === 'number' &&
                  typeof order.deliveryLongitude === 'number' &&
                  order.status !== 'cancelled' && (
                    <DeliveryRouteMap
                      language={language}
                      storeName={getLocalizedText(language, store.nameAr, store.nameEn, store.nameEn)}
                      storeCoords={
                        typeof store.latitude === 'number' && typeof store.longitude === 'number'
                          ? { lat: store.latitude, lng: store.longitude }
                          : null
                      }
                      deliveryLabel={`${order.customerName} — ${getCommuneLabel(
                        order.commune,
                        language
                      )}`}
                      deliveryCoords={{
                        lat: order.deliveryLatitude,
                        lng: order.deliveryLongitude,
                      }}
                    />
                  )}

                {/* Quick Actions + Full Status Selector */}
                <div className="pt-3 border-t border-[#E2E7E4] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {awaitingDecision && (
                      <>
                        <button
                          type="button"
                          disabled={updatingOrderId === order.id}
                          onClick={() => void onOrderAction(order.id, 'confirmed')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#0B3B2C] hover:bg-[#082D21] disabled:opacity-60 text-white text-xs sm:text-sm font-semibold cursor-pointer"
                        >
                          <Check className="w-4 h-4" />
                          <span>{txt('قبول الطلب', 'Accept Order', 'Accepter')}</span>
                        </button>
                        <button
                          type="button"
                          disabled={updatingOrderId === order.id}
                          onClick={() => void onOrderAction(order.id, 'cancelled')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-200 hover:bg-red-50 disabled:opacity-60 text-red-700 text-xs sm:text-sm font-semibold cursor-pointer"
                        >
                          <X className="w-4 h-4" />
                          <span>{txt('رفض الطلب', 'Reject Order', 'Refuser')}</span>
                        </button>
                      </>
                    )}

                    {order.status === 'confirmed' && (
                      <button
                        type="button"
                        disabled={updatingOrderId === order.id}
                        onClick={() => void onOrderAction(order.id, 'preparing')}
                        className="px-3.5 py-2 rounded-lg bg-[#EBF3EF] hover:bg-[#DCE9E2] text-[#0B3B2C] text-xs font-semibold cursor-pointer"
                      >
                        {txt('بدء التحضير', 'Start Preparing', 'En préparation')}
                      </button>
                    )}

                    {(order.status === 'confirmed' || order.status === 'preparing') && (
                      <button
                        type="button"
                        disabled={updatingOrderId === order.id}
                        onClick={() => void onOrderAction(order.id, 'ready')}
                        className="px-3.5 py-2 rounded-lg bg-[#C59B38] hover:bg-[#AD862A] text-[#111C17] text-xs font-bold cursor-pointer"
                      >
                        {txt('تحديد كجاهز للاستلام', 'Mark Ready', 'Marquer prêt')}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => void onMessageCustomer(order)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] bg-white text-[#0B3B2C] text-xs font-semibold cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{txt('مراسلة الزبون', 'Message Customer', 'Contacter client')}</span>
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="text-xs font-medium text-[#52635B]">
                      {txt('تحديث الحالة:', 'Update Status:', 'Statut :')}
                    </label>
                    <select
                      value={order.status}
                      disabled={updatingOrderId === order.id}
                      onChange={(e) => void onOrderAction(order.id, e.target.value as OrderStatus)}
                      className="h-9 px-3 rounded-lg border border-[#E2E7E4] bg-[#FAFBF9] text-xs font-semibold text-[#0B3B2C]"
                    >
                      {ALL_ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {getOrderStatusLabel(st, language)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
