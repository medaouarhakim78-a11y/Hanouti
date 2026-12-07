export interface ScheduledOffer {
  isSpecialOffer: boolean;
  offerStartsAt?: string;
  offerEndsAt?: string;
}

export const isListingOfferScheduled = (offer: ScheduledOffer): boolean =>
  Boolean(offer.offerStartsAt || offer.offerEndsAt);

export const isListingOfferActive = (
  offer: ScheduledOffer,
  now: number = Date.now()
): boolean => {
  if (!offer.isSpecialOffer) return false;

  const startsAt = offer.offerStartsAt ? Date.parse(offer.offerStartsAt) : undefined;
  const endsAt = offer.offerEndsAt ? Date.parse(offer.offerEndsAt) : undefined;

  if (startsAt !== undefined && (!Number.isFinite(startsAt) || now < startsAt)) return false;
  if (endsAt !== undefined && (!Number.isFinite(endsAt) || now >= endsAt)) return false;
  return true;
};
