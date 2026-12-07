import { getSupabaseClient } from '../lib/supabase';
import type {
  HanoutiFindAvailability,
  HanoutiFindOffer,
  HanoutiFindOfferStatus,
  HanoutiFindReport,
  HanoutiFindReportReason,
  HanoutiFindReportTarget,
  HanoutiFindRequest,
  HanoutiFindRequestStatus,
  HanoutiFindStats,
} from '../types/hanoutiFind';

const IMAGE_BUCKET = 'hanouti-find-images';
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);

interface RawStore {
  name_ar?: string | null;
  name_en?: string | null;
  wilaya?: string | null;
  commune?: string | null;
}

interface RawOffer {
  id: string;
  request_id: string;
  store_id: string;
  product_name: string;
  details: string | null;
  price_dzd: number;
  availability: HanoutiFindAvailability;
  preparation_hours: number;
  status: HanoutiFindOfferStatus;
  is_hidden: boolean;
  expires_at: string;
  order_id: string | null;
  created_at: string;
  updated_at: string;
  stores?: RawStore | RawStore[] | null;
}

interface RawRequest {
  id: string;
  customer_id: string;
  title: string;
  description: string;
  category_id: string;
  budget_min_dzd: number | null;
  budget_max_dzd: number | null;
  wilaya: string | null;
  commune: string | null;
  image_path: string | null;
  status: HanoutiFindRequestStatus;
  is_hidden: boolean;
  accepted_offer_id: string | null;
  order_id: string | null;
  expires_at: string;
  created_at: string;
}

interface RawReport {
  id: string;
  target_type: HanoutiFindReportTarget;
  target_id: string;
  reporter_id: string;
  reason: HanoutiFindReportReason;
  details: string;
  status: HanoutiFindReport['status'];
  admin_note: string | null;
  created_at: string;
}

const getClient = () => {
  const client = getSupabaseClient();
  if (!client) throw new Error('Supabase is not configured');
  return client;
};

const throwIfError = (error: { message: string } | null): void => {
  if (error) throw new Error(error.message);
};

const getStore = (store: RawOffer['stores']): RawStore => {
  if (Array.isArray(store)) return store[0] ?? {};
  return store ?? {};
};

const mapOffer = (row: RawOffer): HanoutiFindOffer => {
  const store = getStore(row.stores);
  return {
    id: row.id,
    requestId: row.request_id,
    storeId: row.store_id,
    storeNameAr: store.name_ar ?? '',
    storeNameEn: store.name_en ?? '',
    storeWilaya: store.wilaya ?? '',
    storeCommune: store.commune ?? '',
    productName: row.product_name,
    details: row.details ?? '',
    priceDzd: row.price_dzd,
    availability: row.availability,
    preparationHours: row.preparation_hours,
    status: row.status,
    isHidden: row.is_hidden,
    expiresAt: row.expires_at,
    orderId: row.order_id ?? undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
};

const signRequestImages = async (rows: RawRequest[]): Promise<Map<string, string>> => {
  const client = getClient();
  const imageRows = rows.filter((row) => row.image_path);
  const signed = await Promise.all(
    imageRows.map(async (row) => {
      const { data, error } = await client.storage
        .from(IMAGE_BUCKET)
        .createSignedUrl(row.image_path!, 1800);
      if (error) throw new Error(`Unable to open request image: ${error.message}`);
      return [row.id, data.signedUrl] as const;
    })
  );
  return new Map(signed);
};

const mapRequests = async (
  rows: RawRequest[],
  offers: HanoutiFindOffer[]
): Promise<HanoutiFindRequest[]> => {
  const signedImages = await signRequestImages(rows);
  return rows.map((row) => ({
    id: row.id,
    customerId: row.customer_id,
    title: row.title,
    description: row.description,
    categoryId: row.category_id,
    budgetMinDzd: row.budget_min_dzd ?? undefined,
    budgetMaxDzd: row.budget_max_dzd ?? undefined,
    wilaya: row.wilaya ?? undefined,
    commune: row.commune ?? undefined,
    imagePath: row.image_path ?? undefined,
    imageUrl: signedImages.get(row.id),
    status: row.status,
    isHidden: row.is_hidden,
    acceptedOfferId: row.accepted_offer_id ?? undefined,
    orderId: row.order_id ?? undefined,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
    offers: offers.filter((offer) => offer.requestId === row.id),
  }));
};

const fetchOffersForRequests = async (
  requestIds: string[],
  storeId?: string
): Promise<HanoutiFindOffer[]> => {
  if (requestIds.length === 0) return [];
  let query = getClient()
    .from('hanouti_find_offers')
    .select('*, stores(name_ar,name_en,wilaya,commune)')
    .in('request_id', requestIds)
    .order('created_at', { ascending: false });
  if (storeId) query = query.eq('store_id', storeId);
  const { data, error } = await query;
  throwIfError(error);
  return ((data ?? []) as unknown as RawOffer[]).map(mapOffer);
};

export const uploadHanoutiFindImage = async (
  userId: string,
  file: File
): Promise<string> => {
  if (!ALLOWED_IMAGE_TYPES.has(file.type.toLowerCase())) {
    throw new Error('Use a JPG, PNG, or WEBP image.');
  }
  if (file.size <= 0 || file.size > MAX_IMAGE_BYTES) {
    throw new Error('Image file size must be between 1 byte and 5 MB.');
  }
  const extension = file.type.toLowerCase() === 'image/png'
    ? 'png'
    : file.type.toLowerCase() === 'image/webp'
      ? 'webp'
      : 'jpg';
  const path = `${userId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await getClient().storage.from(IMAGE_BUCKET).upload(path, file, {
    cacheControl: '3600',
    upsert: false,
    contentType: file.type,
  });
  throwIfError(error);
  return path;
};

export const deleteHanoutiFindImage = async (path: string): Promise<void> => {
  const { error } = await getClient().storage.from(IMAGE_BUCKET).remove([path]);
  throwIfError(error);
};

export const createHanoutiFindRequest = async (input: {
  title: string;
  description: string;
  categoryId: string;
  budgetMinDzd?: number;
  budgetMaxDzd?: number;
  wilaya?: string;
  commune?: string;
  imagePath?: string;
}): Promise<void> => {
  const { error } = await getClient().rpc('create_hanouti_find_request', {
    p_title: input.title,
    p_description: input.description,
    p_category_id: input.categoryId,
    p_budget_min_dzd: input.budgetMinDzd ?? null,
    p_budget_max_dzd: input.budgetMaxDzd ?? null,
    p_wilaya: input.wilaya ?? null,
    p_commune: input.commune ?? null,
    p_image_path: input.imagePath ?? null,
  });
  throwIfError(error);
};

export const fetchCustomerHanoutiFindRequests = async (
  customerId: string
): Promise<HanoutiFindRequest[]> => {
  const { data, error } = await getClient()
    .from('hanouti_find_requests')
    .select('*')
    .eq('customer_id', customerId)
    .limit(100)
    .order('created_at', { ascending: false });
  throwIfError(error);
  const rows = (data ?? []) as unknown as RawRequest[];
  const offers = await fetchOffersForRequests(rows.map((row) => row.id));
  return mapRequests(rows, offers);
};

export const fetchMerchantHanoutiFindRequests = async (input: {
  categoryId: string;
  wilaya: string;
  commune: string;
  storeId: string;
}): Promise<HanoutiFindRequest[]> => {
  const client = getClient();
  const now = new Date().toISOString();
  const [matchingRes, ownOffersRes] = await Promise.all([
    client
    .from('hanouti_find_requests')
    .select('*')
    .in('status', ['open', 'offers_received'])
    .gt('expires_at', now)
    .eq('category_id', input.categoryId)
    .or(`wilaya.is.null,wilaya.eq.${input.wilaya}`)
    .or(`commune.is.null,commune.eq.${input.commune}`)
    .limit(100)
    .order('created_at', { ascending: false }),
    client
      .from('hanouti_find_offers')
      .select('request_id')
      .eq('store_id', input.storeId)
      .order('created_at', { ascending: false })
      .limit(100),
  ]);
  throwIfError(matchingRes.error);
  throwIfError(ownOffersRes.error);

  const matchingRows = (matchingRes.data ?? []) as unknown as RawRequest[];
  const ownRequestIds = Array.from(
    new Set(((ownOffersRes.data ?? []) as Array<{ request_id: string }>).map((row) => row.request_id))
  );
  const matchingIds = new Set(matchingRows.map((row) => row.id));
  const historicalIds = ownRequestIds.filter((id) => !matchingIds.has(id));
  let historicalRows: RawRequest[] = [];
  if (historicalIds.length > 0) {
    const { data, error } = await client
      .from('hanouti_find_requests')
      .select('*')
      .in('id', historicalIds)
      .limit(100);
    throwIfError(error);
    historicalRows = (data ?? []) as unknown as RawRequest[];
  }
  const rows = [...matchingRows, ...historicalRows].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  const offers = await fetchOffersForRequests(rows.map((row) => row.id), input.storeId);
  return mapRequests(rows, offers);
};

export const submitHanoutiFindOffer = async (input: {
  requestId: string;
  storeId: string;
  productName: string;
  details: string;
  priceDzd: number;
  availability: HanoutiFindAvailability;
  preparationHours: number;
}): Promise<void> => {
  const { error } = await getClient().rpc('upsert_hanouti_find_offer', {
    p_request_id: input.requestId,
    p_store_id: input.storeId,
    p_product_name: input.productName,
    p_details: input.details,
    p_price_dzd: input.priceDzd,
    p_availability: input.availability,
    p_preparation_hours: input.preparationHours,
  });
  throwIfError(error);
};

export const withdrawHanoutiFindOffer = async (offerId: string): Promise<void> => {
  const { error } = await getClient().rpc('withdraw_hanouti_find_offer', {
    p_offer_id: offerId,
  });
  throwIfError(error);
};

export const acceptHanoutiFindOffer = async (offerId: string): Promise<void> => {
  const { error } = await getClient().rpc('accept_hanouti_find_offer', {
    p_offer_id: offerId,
  });
  throwIfError(error);
};

export const closeHanoutiFindRequest = async (
  requestId: string,
  status: 'closed' | 'cancelled'
): Promise<void> => {
  const { error } = await getClient().rpc('close_hanouti_find_request', {
    p_request_id: requestId,
    p_status: status,
  });
  throwIfError(error);
};

export const reportHanoutiFindContent = async (
  targetType: HanoutiFindReportTarget,
  targetId: string,
  reason: HanoutiFindReportReason,
  details: string
): Promise<void> => {
  const { error } = await getClient().rpc('report_hanouti_find_content', {
    p_target_type: targetType,
    p_target_id: targetId,
    p_reason: reason,
    p_details: details,
  });
  throwIfError(error);
};

export const fetchHanoutiFindCheckoutOffer = async (
  offerId: string
): Promise<{ offer: HanoutiFindOffer; request: HanoutiFindRequest }> => {
  const client = getClient();
  const { data: offerData, error: offerError } = await client
    .from('hanouti_find_offers')
    .select('*, stores(name_ar,name_en,wilaya,commune)')
    .eq('id', offerId)
    .maybeSingle();
  throwIfError(offerError);
  if (!offerData) throw new Error('Accepted offer not found.');
  const offer = mapOffer(offerData as unknown as RawOffer);

  const { data: requestData, error: requestError } = await client
    .from('hanouti_find_requests')
    .select('*')
    .eq('id', offer.requestId)
    .maybeSingle();
  throwIfError(requestError);
  if (!requestData) throw new Error('The request for this offer is unavailable.');
  const request = (await mapRequests(
    [requestData as unknown as RawRequest],
    [offer]
  ))[0];
  if (request.status !== 'accepted' || request.acceptedOfferId !== offer.id) {
    throw new Error('This offer is no longer accepted.');
  }
  return { offer, request };
};

export const createHanoutiFindOrder = async (input: {
  offerId: string;
  customerName: string;
  customerPhone: string;
  wilaya: string;
  commune: string;
  deliveryAddress: string;
  notes?: string;
  deliveryLatitude?: number;
  deliveryLongitude?: number;
}): Promise<string> => {
  const { data, error } = await getClient().rpc('create_hanouti_find_order', {
    p_offer_id: input.offerId,
    p_customer_name: input.customerName,
    p_customer_phone: input.customerPhone,
    p_wilaya: input.wilaya,
    p_commune: input.commune,
    p_delivery_address: input.deliveryAddress,
    p_notes: input.notes ?? '',
    p_delivery_latitude: input.deliveryLatitude ?? null,
    p_delivery_longitude: input.deliveryLongitude ?? null,
  });
  throwIfError(error);
  const result = data as { id?: string } | null;
  if (!result?.id) throw new Error('Order creation returned no order identifier.');
  return result.id;
};

export const fetchAdminHanoutiFindData = async (): Promise<{
  requests: HanoutiFindRequest[];
  reports: HanoutiFindReport[];
  stats: HanoutiFindStats;
}> => {
  const client = getClient();
  const [requestRes, offerRes, reportRes, statsRes] = await Promise.all([
    client.from('hanouti_find_requests').select('*').order('created_at', { ascending: false }).limit(300),
    client
      .from('hanouti_find_offers')
      .select('*, stores(name_ar,name_en,wilaya,commune)')
      .order('created_at', { ascending: false })
      .limit(1000),
    client.from('hanouti_find_reports').select('*').order('created_at', { ascending: false }).limit(300),
    client.rpc('admin_get_hanouti_find_stats'),
  ]);
  throwIfError(requestRes.error);
  throwIfError(offerRes.error);
  throwIfError(reportRes.error);
  throwIfError(statsRes.error);

  const offers = ((offerRes.data ?? []) as unknown as RawOffer[]).map(mapOffer);
  const requests = await mapRequests(
    (requestRes.data ?? []) as unknown as RawRequest[],
    offers
  );
  const reports = ((reportRes.data ?? []) as unknown as RawReport[]).map((row) => ({
    id: row.id,
    targetType: row.target_type,
    targetId: row.target_id,
    reporterId: row.reporter_id,
    reason: row.reason,
    details: row.details,
    status: row.status,
    adminNote: row.admin_note ?? undefined,
    createdAt: row.created_at,
  }));
  const rawStats = statsRes.data as Partial<HanoutiFindStats> | null;
  if (
    !rawStats ||
    typeof rawStats.totalRequests !== 'number' ||
    !Array.isArray(rawStats.topProducts) ||
    !Array.isArray(rawStats.lowSupplyCategories)
  ) {
    throw new Error('HANOUTI FIND statistics returned an invalid response.');
  }
  return {
    requests,
    reports,
    stats: {
      totalRequests: rawStats.totalRequests,
      activeRequests: rawStats.activeRequests ?? 0,
      offersSubmitted: rawStats.offersSubmitted ?? 0,
      requestsWithoutOffers: rawStats.requestsWithoutOffers ?? 0,
      topProducts: rawStats.topProducts,
      lowSupplyCategories: rawStats.lowSupplyCategories,
    },
  };
};

export const moderateHanoutiFindReport = async (
  reportId: string,
  action: 'hide' | 'dismiss',
  note: string
): Promise<void> => {
  const { error } = await getClient().rpc('admin_moderate_hanouti_find_report', {
    p_report_id: reportId,
    p_action: action,
    p_note: note,
  });
  throwIfError(error);
};
