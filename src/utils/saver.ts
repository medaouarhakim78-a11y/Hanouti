import { calculateDeliveryFeeDzd, FREE_DELIVERY_THRESHOLD_DZD } from '../i18n/translations';
import type { Listing } from '../types/marketplace';

export interface SaverBasketRequest {
  catalogItemId: string;
  quantity: number;
  options: Listing[];
}

export interface SaverBasketSelection {
  catalogItemId: string;
  quantity: number;
  listing: Listing;
}

export interface SaverOptimization {
  selections: SaverBasketSelection[];
  subtotalDzd: number;
  deliveryFeeDzd: number;
  totalDzd: number;
  baselineTotalDzd: number;
  savingsDzd: number;
}

interface Candidate {
  subtotalDzd: number;
  listings: Listing[];
}

const candidateKey = (candidate: Candidate): string =>
  candidate.listings.map((listing) => listing.id).join('|');

const isBetterCandidate = (candidate: Candidate, current: Candidate | undefined): boolean =>
  !current ||
  candidate.subtotalDzd < current.subtotalDzd ||
  (candidate.subtotalDzd === current.subtotalDzd &&
    candidateKey(candidate) < candidateKey(current));

export const optimizeSaverBasket = (
  requests: SaverBasketRequest[],
  wilaya: string,
  commune: string,
  fixedCartSubtotalDzd = 0
): SaverOptimization | null => {
  if (requests.length === 0) return null;

  let candidates = new Map<number | 'free-delivery', Candidate>([
    [fixedCartSubtotalDzd, { subtotalDzd: fixedCartSubtotalDzd, listings: [] }],
  ]);
  const availableOptions: Listing[][] = [];

  for (const request of requests) {
    const options = request.options.filter(
      (listing) =>
        listing.type === 'product' &&
        listing.isActive &&
        listing.priceDzd >= 0 &&
        listing.stock >= request.quantity
    );
    if (options.length === 0) return null;
    availableOptions.push(options);

    const nextCandidates = new Map<number | 'free-delivery', Candidate>();
    for (const candidate of candidates.values()) {
      for (const listing of options) {
        const subtotalDzd = candidate.subtotalDzd + listing.priceDzd * request.quantity;
        const key =
          subtotalDzd >= FREE_DELIVERY_THRESHOLD_DZD ? 'free-delivery' : subtotalDzd;
        const nextCandidate = {
          subtotalDzd,
          listings: [...candidate.listings, listing],
        };
        const current = nextCandidates.get(key);
        if (isBetterCandidate(nextCandidate, current)) {
          nextCandidates.set(key, nextCandidate);
        }
      }
    }
    candidates = nextCandidates;
  }

  let best: Candidate | undefined;
  let bestDeliveryFee = 0;
  let bestTotal = Number.POSITIVE_INFINITY;
  for (const candidate of candidates.values()) {
    const deliveryFeeDzd = calculateDeliveryFeeDzd(wilaya, commune, candidate.subtotalDzd, true);
    const totalDzd = candidate.subtotalDzd + deliveryFeeDzd;
    if (
      totalDzd < bestTotal ||
      (totalDzd === bestTotal && candidate.subtotalDzd < (best?.subtotalDzd ?? Infinity)) ||
      (totalDzd === bestTotal &&
        candidate.subtotalDzd === best?.subtotalDzd &&
        candidateKey(candidate) < (best ? candidateKey(best) : ''))
    ) {
      best = candidate;
      bestDeliveryFee = deliveryFeeDzd;
      bestTotal = totalDzd;
    }
  }
  const optimal = best;
  if (!optimal) return null;

  const baselineSubtotal = requests.reduce((sum, request, index) => {
    const highestPrice = Math.max(...availableOptions[index].map((listing) => listing.priceDzd));
    return sum + highestPrice * request.quantity;
  }, fixedCartSubtotalDzd);
  const baselineTotalDzd =
    baselineSubtotal + calculateDeliveryFeeDzd(wilaya, commune, baselineSubtotal, true);
  const selections = requests.map((request, index) => {
    const listing = optimal.listings[index];
    if (!listing) throw new Error('SAVER optimization returned an incomplete basket');
    return { catalogItemId: request.catalogItemId, quantity: request.quantity, listing };
  });

  return {
    selections,
    subtotalDzd: optimal.subtotalDzd,
    deliveryFeeDzd: bestDeliveryFee,
    totalDzd: bestTotal,
    baselineTotalDzd,
    savingsDzd: Math.max(0, baselineTotalDzd - bestTotal),
  };
};
