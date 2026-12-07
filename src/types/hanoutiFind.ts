export type HanoutiFindRequestStatus =
  | 'open'
  | 'offers_received'
  | 'accepted'
  | 'closed'
  | 'cancelled'
  | 'expired';

export type HanoutiFindOfferStatus =
  | 'active'
  | 'accepted'
  | 'rejected'
  | 'withdrawn'
  | 'expired';

export type HanoutiFindAvailability = 'in_stock' | 'available_to_order';
export type HanoutiFindReportTarget = 'request' | 'offer';
export type HanoutiFindReportReason = 'spam' | 'offensive' | 'fraud' | 'other';
export type HanoutiFindReportStatus = 'pending' | 'action_taken' | 'dismissed';

export interface HanoutiFindOffer {
  id: string;
  requestId: string;
  storeId: string;
  storeNameAr: string;
  storeNameEn: string;
  storeWilaya: string;
  storeCommune: string;
  productName: string;
  details: string;
  priceDzd: number;
  availability: HanoutiFindAvailability;
  preparationHours: number;
  status: HanoutiFindOfferStatus;
  isHidden: boolean;
  expiresAt: string;
  orderId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HanoutiFindRequest {
  id: string;
  customerId: string;
  title: string;
  description: string;
  categoryId: string;
  budgetMinDzd?: number;
  budgetMaxDzd?: number;
  wilaya?: string;
  commune?: string;
  imagePath?: string;
  imageUrl?: string;
  status: HanoutiFindRequestStatus;
  isHidden: boolean;
  acceptedOfferId?: string;
  orderId?: string;
  expiresAt: string;
  createdAt: string;
  offers: HanoutiFindOffer[];
}

export interface HanoutiFindReport {
  id: string;
  targetType: HanoutiFindReportTarget;
  targetId: string;
  reporterId: string;
  reason: HanoutiFindReportReason;
  details: string;
  status: HanoutiFindReportStatus;
  adminNote?: string;
  createdAt: string;
}

export interface HanoutiFindCategoryStat {
  categoryId: string;
  requestCount: number;
  offerCount: number;
}

export interface HanoutiFindStats {
  totalRequests: number;
  activeRequests: number;
  offersSubmitted: number;
  requestsWithoutOffers: number;
  topProducts: Array<{ title: string; requestCount: number }>;
  lowSupplyCategories: HanoutiFindCategoryStat[];
}
