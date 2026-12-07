import type { CourierSummary, Listing, Order, OrderItem, OrderStatus } from '../../types/marketplace';

export type DashboardTab = 'overview' | 'products' | 'orders' | 'find' | 'store' | 'analytics';
export type OrderFilter = 'all' | 'pending' | 'active' | 'delivered' | 'cancelled';

export interface StoreScopedOrder extends Order {
  myItems: OrderItem[];
  storeSubtotal: number;
}

export interface MerchantMetrics {
  productsCount: number;
  servicesCount: number;
  activeProductsCount: number;
  activeServicesCount: number;
  activeListingsCount: number;
  outOfStockCount: number;
  lowStockListings: Listing[];
  nonCancelledCount: number;
  pendingCount: number;
  inProgressCount: number;
  deliveredCount: number;
  cancelledCount: number;
  grossSalesDzd: number;
  deliveredRevenueDzd: number;
  inProgressRevenueDzd: number;
  cancelledValueDzd: number;
  totalUnitsSold: number;
  avgOrderDzd: number;
  completionRate: number;
  cancellationRate: number;
}

export interface SalesBucket {
  key: string;
  label: string;
  salesDzd: number;
  count: number;
}

export interface TopSellingItemRow {
  listingId: string;
  titleAr: string;
  titleEn: string;
  units: number;
  revenueDzd: number;
}

export interface MerchantAnalyticsData {
  dailyBuckets: SalesBucket[];
  monthlyBuckets: SalesBucket[];
  maxDailySales: number;
  maxMonthlySales: number;
  todaySalesDzd: number;
  currentMonthSalesDzd: number;
  topProducts: TopSellingItemRow[];
}

export type OrderActionHandler = (orderId: string, nextStatus: OrderStatus) => Promise<void>;
export type AssignCourierHandler = (orderId: string, courierId: string) => Promise<void>;
export type MessageCustomerHandler = (order: StoreScopedOrder) => Promise<void>;
export type CourierList = CourierSummary[];
