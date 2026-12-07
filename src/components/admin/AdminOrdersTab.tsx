import React, { useMemo, useState } from 'react';
import { Bike, ExternalLink, Eye, MapPin, Search, X } from 'lucide-react';
import { useMarketplace } from '../../context/MarketplaceContext';
import { formatDzd, getLocalizedText, getOrderStatusLabel } from '../../i18n/translations';
import type { Order, OrderStatus } from '../../types/marketplace';
import { isNormalAdminOrderTransition } from '../../utils/admin';

const ALL_STATUSES: OrderStatus[] = [
  'new',
  'pending',
  'confirmed',
  'preparing',
  'ready',
  'shipped',
  'delivered',
  'cancelled',
];

export const AdminOrdersTab: React.FC = () => {
  const {
    language,
    orders,
    availableCouriers,
    assignOrderCourier,
    adminUpdateOrderStatus,
  } = useMarketplace();
  const txt = (ar: string, en: string, fr: string) => getLocalizedText(language, ar, en, fr);

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderStatus>('all');
  const [courierFilter, setCourierFilter] = useState<'all' | 'unassigned' | 'assigned'>('all');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [statusNote, setStatusNote] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.status !== statusFilter) return false;
      if (courierFilter === 'unassigned' && o.courierId) return false;
      if (courierFilter === 'assigned' && !o.courierId) return false;
      if (!q) return true;
      return [
        o.id,
        o.customerName,
        o.customerPhone,
        o.commune,
        o.wilaya,
        o.courierName ?? '',
      ]
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [orders, query, statusFilter, courierFilter]);

  const activeOrder = selectedOrder
    ? orders.find((o) => o.id === selectedOrder.id) ?? selectedOrder
    : null;

  const handleStatusChange = async (order: Order, nextStatus: OrderStatus) => {
    if (order.status === nextStatus) return;

    const normalTransition = isNormalAdminOrderTransition(order.status, nextStatus);
    const sensitiveChange =
      !normalTransition ||
      nextStatus === 'cancelled' ||
      nextStatus === 'shipped' ||
      nextStatus === 'delivered';
    const confirmation = txt(
      `هل تؤكد تغيير حالة الطلب ${order.id} إلى ${getOrderStatusLabel(nextStatus, language)}؟`,
      `Confirm changing order ${order.id} to ${getOrderStatusLabel(nextStatus, language)}?`,
      `Confirmer le changement de la commande ${order.id} vers ${getOrderStatusLabel(nextStatus, language)} ?`
    );
    if (sensitiveChange && !window.confirm(confirmation)) return;

    let reason = statusNote.trim();
    if (!normalTransition && reason.length < 3) {
      const promptedReason = window.prompt(
        txt(
          'اكتب سبباً إدارياً واضحاً للتجاوز (3 أحرف على الأقل):',
          'Enter a clear administrative reason for this override (at least 3 characters):',
          'Saisissez un motif administratif clair pour cette exception (au moins 3 caractères) :'
        ),
        reason
      );
      if (promptedReason === null) return;
      reason = promptedReason.trim();
    }

    setBusyId(order.id);
    try {
      const result = await adminUpdateOrderStatus(order.id, nextStatus, reason);
      if (result.ok && activeOrder?.id === order.id) setStatusNote(reason);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Search + Filters */}
      <div className="bg-white border border-[#E2E7E4] rounded-xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-3">
        <div className="sm:col-span-6 relative">
          <Search className="w-4 h-4 text-[#52635B] absolute top-3 start-3" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={txt(
              'ابحث برقم الطلب، العميل، الهاتف، البلدية، أو المندوب...',
              'Search order ID, customer, phone, commune, courier...',
              'Rechercher une commande...'
            )}
            className="w-full h-10 ps-9 pe-3 rounded-lg border border-[#E2E7E4] text-sm bg-[#FAFBF9]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | OrderStatus)}
          className="sm:col-span-3 h-10 px-3 rounded-lg border border-[#E2E7E4] text-xs sm:text-sm font-semibold bg-[#FAFBF9]"
        >
          <option value="all">{txt('كل حالات الطلبات', 'All Statuses', 'Tous statuts')}</option>
          {ALL_STATUSES.map((st) => (
            <option key={st} value={st}>
              {getOrderStatusLabel(st, language)}
            </option>
          ))}
        </select>

        <select
          value={courierFilter}
          onChange={(e) => setCourierFilter(e.target.value as 'all' | 'unassigned' | 'assigned')}
          className="sm:col-span-3 h-10 px-3 rounded-lg border border-[#E2E7E4] text-xs sm:text-sm font-semibold bg-[#FAFBF9]"
        >
          <option value="all">{txt('كل التوصيلات', 'All Deliveries', 'Toutes livraisons')}</option>
          <option value="unassigned">{txt('بدون عامل توصيل', 'Unassigned Courier', 'Sans livreur')}</option>
          <option value="assigned">{txt('مسند لمندوب', 'Assigned Courier', 'Livreur assigné')}</option>
        </select>
      </div>

      {filteredOrders.length === 0 ? (
        <div className="bg-white border border-[#E2E7E4] rounded-xl p-8 text-center text-sm text-[#52635B]">
          {txt(
            'لا توجد طلبات مطابقة.',
            'No orders match your filters.',
            'Aucune commande trouvée.'
          )}
        </div>
      ) : (
        <div className="bg-white border border-[#E2E7E4] rounded-xl divide-y divide-[#E2E7E4]">
          {filteredOrders.map((order) => (
            <div
              key={order.id}
              className="p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono-tabular text-sm font-bold text-[#0B3B2C]">
                    {order.id}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[#EBF3EF] text-[#0B3B2C] text-[11px] font-bold">
                    {getOrderStatusLabel(order.status, language)}
                  </span>
                  {order.courierName ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#0B3B2C]">
                      <Bike className="w-3.5 h-3.5 text-[#C59B38]" />
                      {order.courierName}
                    </span>
                  ) : (
                    order.status !== 'cancelled' &&
                    order.status !== 'delivered' && (
                      <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded">
                        {txt('بانتظار تعيين مندوب', 'No courier assigned', 'Sans livreur')}
                      </span>
                    )
                  )}
                </div>

                <div className="text-xs text-[#52635B] flex flex-wrap gap-x-3 gap-y-1">
                  <strong className="text-[#111C17]">{order.customerName}</strong>
                  <span className="font-mono-tabular">{order.customerPhone}</span>
                  <span>
                    {order.commune}، {order.wilaya}
                  </span>
                  <span>
                    {order.items.length} {txt('عناصر', 'items', 'articles')}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <span className="font-bold text-sm text-[#111C17] tabular-nums">
                  {formatDzd(order.totalDzd, language)}
                </span>

                <select
                  value={order.status}
                  disabled={busyId === order.id}
                  onChange={async (e) => {
                    await handleStatusChange(order, e.target.value as OrderStatus);
                  }}
                  className="h-9 px-2.5 rounded-lg border border-[#E2E7E4] text-xs font-semibold bg-[#FAFBF9]"
                >
                  {ALL_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {getOrderStatusLabel(st, language)}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setSelectedOrder(order);
                    setStatusNote('');
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-[#E2E7E4] hover:border-[#0B3B2C] text-xs font-semibold text-[#111C17] cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>{txt('التفاصيل والتوصيل', 'Inspect & Assign', 'Détails')}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Order Detail & Courier Reassignment Modal */}
      {activeOrder && (
        <div className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4">
          <div className="bg-white border border-[#E2E7E4] rounded-2xl max-w-2xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#E2E7E4] pb-3">
              <div>
                <h3 className="font-mono-tabular text-base font-bold text-[#0B3B2C]">
                  {activeOrder.id}
                </h3>
                <p className="text-xs text-[#52635B]">
                  {activeOrder.customerName} · {activeOrder.customerPhone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                className="p-1 text-[#52635B] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Delivery Info + GPS */}
            <div className="bg-[#FAFBF9] border border-[#E2E7E4] rounded-xl p-4 space-y-2 text-xs">
              <div>
                <strong className="text-[#111C17]">
                  {txt('عنوان التسليم:', 'Delivery Address:', 'Adresse :')}
                </strong>{' '}
                {activeOrder.deliveryAddress} — {activeOrder.commune}، {activeOrder.wilaya}
              </div>
              {activeOrder.notes && (
                <div>
                  <strong className="text-[#111C17]">{txt('ملاحظات:', 'Notes:', 'Notes :')}</strong>{' '}
                  {activeOrder.notes}
                </div>
              )}
              {activeOrder.deliveryLatitude != null && activeOrder.deliveryLongitude != null && (
                <a
                  href={`https://www.openstreetmap.org/?mlat=${activeOrder.deliveryLatitude}&mlon=${activeOrder.deliveryLongitude}#map=16/${activeOrder.deliveryLatitude}/${activeOrder.deliveryLongitude}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-[#0B3B2C] font-semibold hover:underline"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{txt('فتح موقع التسليم على الخريطة', 'Open GPS Location on Map', 'Voir sur la carte')}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>

            {/* Items */}
            <div className="border border-[#E2E7E4] rounded-xl divide-y divide-[#E2E7E4]">
              {activeOrder.items.map((item, idx) => (
                <div key={`${activeOrder.id}-it-${idx}`} className="p-3 flex items-center justify-between text-xs">
                  <div>
                    <div className="font-semibold text-[#111C17]">
                      {language === 'ar' ? item.titleAr : item.titleEn}
                    </div>
                    <div className="text-[#52635B]">
                      {item.quantity} × {formatDzd(item.unitPriceDzd, language)}
                    </div>
                  </div>
                  <div className="font-bold tabular-nums text-[#111C17]">
                    {formatDzd(item.unitPriceDzd * item.quantity, language)}
                  </div>
                </div>
              ))}
              <div className="p-3 bg-[#FAFBF9] flex flex-wrap items-center justify-between gap-2 text-xs">
                <span>
                  {txt('رسوم التوصيل:', 'Delivery Fee:', 'Livraison :')}{' '}
                  <strong className="tabular-nums">
                    {formatDzd(activeOrder.deliveryFeeDzd, language)}
                  </strong>
                </span>
                <span className="text-sm font-bold text-[#0B3B2C] tabular-nums">
                  {txt('الإجمالي COD:', 'Total COD:', 'Total COD :')}{' '}
                  {formatDzd(activeOrder.totalDzd, language)}
                </span>
              </div>
            </div>

            {/* Assign / Reassign Courier */}
            {activeOrder.status !== 'cancelled' && activeOrder.status !== 'delivered' && (
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#111C17]">
                  {txt('تعيين / تغيير عامل التوصيل', 'Assign / Reassign Courier', 'Assigner un livreur')}
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={activeOrder.courierId ?? ''}
                    disabled={busyId === activeOrder.id}
                    onChange={async (e) => {
                      const cid = e.target.value;
                      if (!cid) return;
                      setBusyId(activeOrder.id);
                      await assignOrderCourier(activeOrder.id, cid);
                      setBusyId(null);
                    }}
                    className="flex-1 h-10 px-3 rounded-lg border border-[#E2E7E4] text-xs sm:text-sm bg-[#FAFBF9]"
                  >
                    <option value="">
                      {availableCouriers.length === 0
                        ? txt('لا يوجد عمال توصيل متاحون حالياً', 'No couriers available', 'Aucun livreur disponible')
                        : txt('اختر عامل توصيل...', 'Select a courier...', 'Choisir un livreur...')}
                    </option>
                    {availableCouriers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.fullName} — {c.commune} ({c.isAvailable ? txt('متاح', 'Online', 'Dispo') : txt('غير متاح', 'Offline', 'Hors ligne')})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}

            {/* Audited Status Override */}
            <div className="space-y-2 pt-1 border-t border-[#E2E7E4]">
              <label className="block text-xs font-bold text-[#111C17]">
                {txt('تحديث الحالة مع تسجيل ملاحظة التدقيق', 'Update Status with Audit Note', 'Mettre à jour avec note')}
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder={txt(
                    'السبب مطلوب عند تجاوز المسار المعتاد...',
                    'A reason is required for exceptional transitions...',
                    'Un motif est requis pour les transitions exceptionnelles...'
                  )}
                  className="flex-1 h-10 px-3 rounded-lg border border-[#E2E7E4] text-xs sm:text-sm"
                />
                <select
                  value={activeOrder.status}
                  disabled={busyId === activeOrder.id}
                  onChange={async (e) => {
                    await handleStatusChange(activeOrder, e.target.value as OrderStatus);
                  }}
                  className="h-10 px-3 rounded-lg bg-[#0B3B2C] text-white text-xs font-semibold"
                >
                  {ALL_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {getOrderStatusLabel(st, language)}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
